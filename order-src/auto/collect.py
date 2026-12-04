#!/usr/bin/env python3
# 자동 수집: 어제까지의 실제 매출(Gross)·날짜별 메뉴 판매가 시트에 없으면 매장 PC(크롬 확장)에 "받아 와 달라"고 요청하고 결과를 확인
#  - 이 스크립트는 GW·MIS에 직접 들어가지 않음(비밀번호도 모름). 시트의 salesPush 칸에 요청을 적으면
#    매장 PC의 확장이 PC에 저장된 로그인으로 GW·MIS를 열어 받아 옴 = 앱의 [Gross 불러오기]·[메뉴 판매 불러오기] 버튼과 같은 길
#  - 시트에 쓰는 것은 salesPush 요청과 수집 기록(collectLog) 둘뿐. 쓰기 전 salesPush 값은 --backup 폴더에 남김(저장소 밖)
#  - 수집 기록(11/15 KM "진행", 기획안 7번 "스스로 고치는 수집" 시작): 돌 때마다 결과·원인 한 줄을 collectLog(최근 60개)에 남김
#    r: ok 받음 · fresh 최신 · skip 미룸 · fail 못 받음 / why: ok · fresh · tried · busy · ordering · ordertime · pc_off · no_reply · login · screen · sum · other
#    미룸·PC 응답 없음은 다음 차례(10:23·15:23)가 다시 받음. 로그인·MIS 화면·합계는 사람이 봐야 함 → 앱 상황판 빨강 → 폰 알림(alert.mjs)
#    시트가 비정상(끝 코드 3)이면 기록도 안 씀. --dry도 안 씀
#    12/3 되돌려 보기(25번 중 못 받음 12): 못 받은 줄에는 더 잘게 나눈 원인 cause 를 곁들임(why는 앱이 아는 값 그대로)
#      cause: nopick PC가 안 집어 감 · closed 창·탭이 닫힘 · net GW·MIS에 연결 안 됨 · login_limit 로그인 2번 실패 · login_rest 예전 확장이 로그인을 쉬는 중 · timeout 시간 초과
#      ext: 매장 PC 확장 판이 저장소(gw-agent/manifest.json)보다 낮을 때 그 판 (PC가 1.17.7인데 1.17.8~10이 2주 동안 안 깔린 것을 아무도 몰랐음)
#  - --linecheck (12/3): 매출·메뉴 대신 오늘 라인체크만 부탁(앱 [지금 확인]과 같은 요청 salesPush kind linecheck). 상시 수집이 꺼져 있어도 하루 한 번 받게 하려는 것
#    마지막 확인 시각(시트 lineCheckCfg.time, 기본 20:00) 뒤이고 오늘 기록이 없을 때만. 알림을 보낼지는 PC의 mis-sales.js가 lineCheckCfg대로 정함. 이때는 수집 기록(collectLog)을 안 건드림
#  - 요청하지 않는 때: 받을 게 없음 / 오늘 이미 받아 봄 / PC가 꺼져 있음 / 발주 전송 중 / 발주 시간대(12:30~14:45, 11/12 실제 전송 14:28) / 다른 요청이 도는 중 / 시트가 비정상
# 사용: python3 order-src/auto/collect.py [--dry] [--wait 420] [--days 7] [--force-time] [--backup DIR] [--linecheck]
# 끝 코드: 0 최신이거나 받음 · 2 이번엔 건너뜀(나중에 다시) · 3 시트 비정상(아무것도 안 씀) · 4 요청했지만 못 받음
import argparse, datetime, json, os, re, sys, time, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
API = os.environ.get("ORDER_API_TEST") or re.search(r'DEFAULT_API = "([^"]+)"', open(os.path.join(HERE, "..", "app.js"), encoding="utf-8").read()).group(1)  # ORDER_API_TEST: 시험에서 가짜 서버 주소
KST = datetime.timezone(datetime.timedelta(hours=9))
try:  # 더 받아 올 것 목록 (확장과 같이 봄). 없거나 깨졌으면 매출·메뉴만. ORDER_PLAN_TEST로 시험에서 바꿔 끼움
    PLAN = json.loads(os.environ["ORDER_PLAN_TEST"]) if os.environ.get("ORDER_PLAN_TEST") else json.load(open(os.path.join(HERE, "..", "..", "gw-plan.json"), encoding="utf-8"))
    PLAN = PLAN if isinstance(PLAN, list) else []
except Exception:
    PLAN = []
MIN = 60e3
OFF = 0.0  # 시험에서 시계를 옮길 때(--now)


def nowms():
    return time.time() * 1000 + OFF


def get(q="", tries=3):
    last = None
    for i in range(tries):
        try:
            with urllib.request.urlopen(API + "?api=1" + q + "&t=%d" % (time.time() * 1000), timeout=60) as r:
                j = json.load(r)
            if j.get("ok"):
                return j
            last = j.get("error")
        except Exception as e:  # 네트워크·시간 초과
            last = e
        time.sleep(2 + 3 * i)
    raise SystemExit("시트를 못 읽음: %s" % last)


def post(body):
    req = urllib.request.Request(API, data=json.dumps(body, ensure_ascii=False).encode("utf-8"), headers={"Content-Type": "text/plain;charset=utf-8"})
    with urllib.request.urlopen(req, timeout=90) as r:
        j = json.load(r)
    if not j.get("ok"):
        raise RuntimeError(j.get("error") or "저장 실패")
    return j


LOG_KEY, LOG_MAX = "collectLog", 60
WHY_KO = {"no_reply": "PC 응답 없음", "login": "로그인 풀림 → 매장 PC에서 GW 다시 로그인", "screen": "MIS 화면 바뀜 → 총괄 GW 채팅에서 확인", "sum": "합계 다름 → MIS 화면 확인", "other": "기타"}


def classify(text, picked=True):
    """PC가 남긴 결과 글로 못 받은 원인을 나눔. picked=False: PC가 요청을 집어 가지도 않음"""
    t = text or ""
    if not picked:
        return "no_reply"
    if re.search(r"로그인|비밀번호|세션이 (끝|만료)|login", t, re.I):
        return "login"
    if re.search(r"합계가 달라|합계 다름|합계와 다름", t):
        return "sum"
    if re.search(r"화면|못 찾|찾지 못|표를|열 이름|프레임|버튼을", t):
        return "screen"
    if not t.strip() or re.search(r"응답 없음|시간 초과|멈춤|창이 닫힘", t):
        return "no_reply"
    return "other"


def cause_of(text, picked=True):
    """못 받은 원인을 더 잘게 나눔(되돌려 볼 때 세기 쉽게). why(앱이 아는 값)는 그대로 두고 수집 기록에 곁들임. 모르면 None"""
    t = text or ""
    if not picked:
        return "nopick"
    if re.search(r"로그인 2번 실패", t):
        return "login_limit"
    if re.search(r"탭이 닫힘|창이 닫힘", t):
        return "closed"
    if re.search(r"연결 안 됨", t):
        return "net"
    if not t.strip() or re.search(r"시간 초과|응답 없음", t):
        return "timeout"
    return None


def ver_t(v):
    """'1.17.7' → (1, 17, 7). 모양이 다르면 None"""
    return tuple(int(x) for x in str(v).split(".")) if re.fullmatch(r"\d+(\.\d+){1,3}", str(v or "")) else None


def ext_behind(ag):
    """매장 PC 확장 판(misAgent.ver)이 저장소 판(gw-agent/manifest.json)보다 낮으면 (PC 판, 저장소 판), 아니면 None"""
    try:
        repo = json.load(open(os.path.join(HERE, "..", "..", "gw-agent", "manifest.json"), encoding="utf-8")).get("version")
    except Exception:
        return None
    a, b = ver_t((ag or {}).get("ver")), ver_t(repo)
    return (str(ag.get("ver")), str(repo)) if a and b and a < b else None


def login_rest(text, ag, before, now):
    """확장 1.17.10까지는 '성공한' GW 로그인도 30분에 2번 제한에 셌음(12/2 KM: 수불 10월·11월을 2분 간격으로 받은 뒤 세 번째가 '로그인 2번 실패').
    예전 확장이고 직전 30분 안에 PC가 받아 온 것이 있으면 비밀번호 문제가 아니라 쉬는 중 → 사람을 부르지 않고 다음 차례에 다시"""
    v = ver_t((ag or {}).get("ver"))
    if not re.search(r"로그인 2번 실패", text or "") or not v or v >= (1, 17, 11):
        return False
    sp, mp = before.get("salesPush") or {}, before.get("misPush") or {}
    done = [x.get("doneAt") or 0 for x in list((sp.get("parts") or {}).values()) + [sp] if isinstance(x, dict) and x.get("status") == "done"]
    if mp.get("status") == "done":
        done.append(mp.get("doneAt") or mp.get("at") or 0)
    return any(0 <= now - t < 30 * MIN for t in done)


def clog(dry, data, kst, r, why, txt="", **extra):
    """수집 기록 한 줄 (최근 LOG_MAX개만 남김). 기록이 실패해도 수집 결과(끝 코드)는 그대로"""
    if dry:
        return
    try:
        cur = data.get(LOG_KEY)
        arr = [x for x in cur if isinstance(x, dict)] if isinstance(cur, list) else []
        e = {"t": kst.strftime("%Y-%m-%d %H:%M"), "r": r, "why": why}
        if txt:
            e["txt"] = str(txt)[:80]
        e.update({k: v for k, v in extra.items() if v is not None})
        post({"action": "set", "key": LOG_KEY, "value": (arr + [e])[-LOG_MAX:]})
    except Exception as ex:  # 기록 칸 쓰기 실패는 수집 실패가 아님
        print("(수집 기록을 못 남김: %s)" % ex)


def day(d, n=0):
    return (datetime.date.fromisoformat(d) + datetime.timedelta(days=n)).isoformat()


def md(d):
    return "%d/%d" % (int(d[5:7]), int(d[8:10]))


TRANSIENT = re.compile(r"탭이 닫힘|창이 닫힘|다시 눌러|응답 없음|멈춤")


def quick_stop(p):
    """PC가 집어 갔다가 2분 안에 멈춘 것(다시 누르면 되는 일)인가. 로그인(사람이 볼 일)과, 확장(1.17.11)이 이미 한 번 다시 열어 본 것은 아님(창을 더 띄우지 않음)"""
    t = str(p.get("text") or "")
    return p.get("status") == "error" and bool(TRANSIENT.search(t)) and not re.search(r"로그인|비밀번호|다시 열어도", t) and (p.get("doneAt") or 0) - (p.get("startAt") or p.get("at") or 0) < 120e3


def line_check(a, d, now, kst):
    """--linecheck: 오늘 라인체크를 매장 PC에 부탁(앱 [지금 확인]과 같은 요청). 시트에 쓰는 것은 salesPush 요청 하나뿐"""
    T, hm = kst.date().isoformat(), kst.strftime("%H:%M")
    c = d.get("lineCheckCfg") if isinstance(d.get("lineCheckCfg"), dict) else {}
    hhmm = lambda v, dflt: v if re.fullmatch(r"\d\d:\d\d", str(v or "")) else dflt
    tm, lu = hhmm(c.get("time"), "20:00"), hhmm(c.get("lunch"), "")
    rec = d.get("lineCheck." + T) if isinstance(d.get("lineCheck." + T), dict) else None
    sp, ag, mp = d.get("salesPush") or {}, d.get("misAgent") or {}, d.get("misPush") or {}
    parts, kind = sp.get("parts") or {}, sp.get("kind") or "gross"
    if c.get("on") == 0:
        print("라인체크 알림이 꺼져 있음(lineCheckCfg.on 0) → 요청 안 함")
        return 0
    if c.get("skipSun") == 1 and kst.weekday() == 6:
        print("일요일 쉬기를 켠 일요일 → 요청 안 함")
        return 0
    if hm >= tm:
        since, need = tm, not rec or rec.get("phase") == "lunch"
    elif lu and hm >= lu:
        since, need = lu, not rec
    else:
        print("아직 확인 시각 전(마지막 확인 %s%s · 지금 %s) → 요청 안 함" % (tm, " · 런치 먼저 " + lu if lu else "", hm))
        return 0
    if not need:
        print("오늘 라인체크는 이미 확인함(%s)" % (rec.get("phase") or "기록 있음"))
        return 0
    t_since = datetime.datetime.combine(kst.date(), datetime.time(int(since[:2]), int(since[3:])), KST).timestamp() * 1000
    po = parts.get("linecheck") or ({"status": sp.get("status"), "doneAt": sp.get("doneAt")} if kind == "linecheck" and not parts else None)
    if po and po.get("status") in ("done", "error") and (po.get("doneAt") or 0) > t_since:
        print("오늘 %s 뒤에 이미 해 봄(%s) → 다시 안 함" % (since, po.get("status")))
        return 0
    alive = bool(ag.get("at")) and now - ag["at"] < (20 * MIN if ag.get("mode") == "ondemand" else 3 * MIN)
    age = now - (sp.get("at") or 0)
    if sp.get("status") == "running" and now - (sp.get("startAt") or sp.get("at") or 0) < 14 * MIN or sp.get("status") == "pending" and age < (6 * MIN if alive else 18 * 60 * MIN):
        print("건너뜀: 다른 매출 요청이 도는 중(%s, %d분 전)" % (sp.get("status"), age / MIN))
        return 2
    if mp.get("status") in ("pending", "running") and now - (mp.get("at") or 0) < 20 * MIN or ag.get("job") and now - (ag.get("at") or 0) < 3 * MIN:
        print("건너뜀: PC가 발주 전송 중")
        return 2
    if 12 * 60 + 30 <= kst.hour * 60 + kst.minute <= 14 * 60 + 45 and not a.force_time:
        print("건너뜀: 발주 시간대(12:30~14:45)에는 PC 창을 띄우지 않음")
        return 2
    if not alive:
        print("건너뜀: 매장 PC가 꺼져 있음(마지막 신호 %s)" % ("%d분 전" % ((now - ag["at"]) / MIN) if ag.get("at") else "없음"))
        return 2
    keep = {k: v for k, v in parts.items() if k != "linecheck" and isinstance(v, dict) and v.get("doneAt") and now - v["doneAt"] < 12 * 60 * MIN}

    def make(re_n=0):
        t = int(nowms())
        r = {"id": t, "at": t, "status": "pending", "kind": "linecheck", "to": T, "src": "auto"}
        if re_n:
            r["re"] = re_n
        if keep:
            r["parts"] = keep
        return r

    req = make()
    print("요청: 라인체크 %s (마지막 확인 %s%s)" % (md(T), tm, "" if hm >= tm else " 전 · 런치 먼저 확인"))
    if a.dry:
        print("(--dry: 시트에 쓰지 않음)")
        return 0
    os.makedirs(a.backup, exist_ok=True)
    json.dump(sp, open(os.path.join(a.backup, "salesPush_%s.json" % kst.strftime("%Y%m%d_%H%M%S")), "w"), ensure_ascii=False)
    post({"action": "set", "key": "salesPush", "value": req})
    p, picked = wait_result(a, req, make)
    if quick_stop(p):
        print("PC가 금방 멈춤(%s) → 90초 뒤 한 번 다시 요청" % str(p.get("text"))[:60])
        time.sleep(a.retry_wait)
        req = make(2)
        post({"action": "set", "key": "salesPush", "value": req})
        p, picked = wait_result(a, req, make)
    f = get()["data"]
    p = f.get("salesPush") or {}
    lc = (p.get("parts") or {}).get("linecheck") or {}
    st = lc.get("status") or (p.get("status") if (p.get("kind") or "") == "linecheck" else None)
    txt = lc.get("text") or p.get("text") or "PC 응답 없음"
    if st == "done":
        print("라인체크 확인함: %s" % txt)
        return 0
    print("라인체크 못 받음: %s" % txt)
    return 4


def wait_result(a, req, make):
    """요청 뒤 PC 결과를 기다림. PC가 2분 반 안에 움직임이 없으면 한 번만 다시 보냄(11/12 실제: 켜져 있는데 요청을 놓친 적 있음). (마지막 salesPush, PC가 집어 갔는지)"""
    t0, resent, p = time.time(), False, {}
    while time.time() - t0 < a.wait:
        time.sleep(a.poll)
        try:
            s = get("&status=1", tries=1).get("status") or {}
        except SystemExit:
            continue
        p = s.get("salesPush") or {}
        if (p.get("at") or 0) < req["at"]:
            continue  # 옛 서버는 쓰는 순간 칸이 잠깐 안 보임
        if p.get("status") in ("done", "error"):
            break
        if p.get("status") == "pending" and not resent and time.time() - t0 > a.resend:
            f = get()["data"]
            pa, fa = f.get("salesPush") or {}, f.get("misAgent") or {}
            working = (fa.get("stepAt") or 0) > (pa.get("at") or 0) - 5000 or bool(fa.get("job")) and (fa.get("at") or 0) > (pa.get("at") or 0)
            if pa.get("status") == "pending" and not working and not pa.get("re"):
                post({"action": "set", "key": "salesPush", "value": make(1)})
                print("PC가 못 받아 한 번 다시 보냄")
            resent = True
    return p, p.get("status") not in ("pending", None) or bool(p.get("startAt"))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry", action="store_true", help="시트에 쓰지 않고 무엇을 할지만 보여 줌")
    ap.add_argument("--wait", type=int, default=420, help="요청 뒤 기다리는 시간(초)")
    ap.add_argument("--days", type=int, default=7, help="며칠 전까지 빈 날을 볼지")
    ap.add_argument("--force-time", action="store_true", help="발주 시간대에도 요청")
    ap.add_argument("--now", help="시험용: 지금 시각을 이 값(한국 시각, 2026-11-13T10:23)으로 봄")
    ap.add_argument("--poll", type=float, default=10, help="결과를 다시 보는 간격(초)")
    ap.add_argument("--resend", type=float, default=150, help="PC가 조용하면 다시 보내기까지(초)")
    ap.add_argument("--retry-wait", type=float, default=90, help="PC가 금방 멈췄을 때 다시 요청하기 전 쉬는 시간(초)")
    ap.add_argument("--backup", default=os.path.join(os.path.expanduser("~"), ".cache", "order-auto"))
    ap.add_argument("--linecheck", action="store_true", help="매출·메뉴 대신 오늘 라인체크만 부탁(마지막 확인 시각 뒤 · 하루 한 번)")
    a = ap.parse_args()

    global OFF
    if a.now:
        OFF = datetime.datetime.fromisoformat(a.now).replace(tzinfo=KST).timestamp() * 1000 - time.time() * 1000
    d = get()["data"]
    now = nowms()
    kst = datetime.datetime.fromtimestamp(now / 1000, KST)
    T = kst.date().isoformat()
    Y = day(T, -1)

    # 시트가 비었거나 다른 시트로 바뀐 것 같으면 아무것도 안 함 (11/8·11/9 사고: 빈 새 시트에 쓰기)
    fc = d.get("forecast") or {}
    rows = ((d.get("master.order") or {}).get("rows")) or []
    if len(rows) < 50 or len(fc) < 30 or len(d) < 30:
        print("시트 비정상: 품목 %d · Forecast %d일 · 칸 %d개 → 아무것도 쓰지 않음" % (len(rows), len(fc), len(d)))
        return 3

    behind = ext_behind(d.get("misAgent"))
    if behind:
        print("매장 PC 확장 %s < %s(저장소) → 매장 PC에서 gw-agent.zip 덮어쓰기 + 확장 새로고침 필요(KM)" % behind)
    ext = behind[0] if behind else None
    if a.linecheck:
        return line_check(a, d, now, kst)

    span = [day(T, -i) for i in range(a.days, 0, -1)]
    has_act = lambda x: str((fc.get(x) or {}).get("act") or "").strip() not in ("", "0")
    miss_g = [x for x in span if not has_act(x)]
    # 1.18.0 마감 수집: 밤에 읽은 날(closeDay, 아직 확정값과 안 견줌)은 아침에 Gross를 한 번 더 읽음 → mis-sales.js가 확정값과 견줘 closeChk에 적고, 다르면 메뉴·Set도 다시 읽음
    #  계획의 close 항목이 verify: 0이면 안 함. gw-agent/auto.js와 같은 규칙
    close_j = next((j for j in PLAN if isinstance(j, dict) and j.get("kind") == "close" and j.get("off") != 1), None)
    cd = d.get("closeDay") or {}
    if close_j and close_j.get("verify", 1) != 0 and isinstance(cd, dict) and cd.get("day") in span and not cd.get("ok") and cd["day"] not in miss_g:
        miss_g = sorted(miss_g + [cd["day"]])
        print("밤에 받은 %s Gross를 확정값과 견주려고 다시 읽음" % md(cd["day"]))
    # 11/18 새 POS: 메뉴명 칸이 있는데 소분류(분류 이름)를 메뉴로 읽은 날은 빈 날로 봄 (확장 mis-sales.js 도 같은 규칙으로 다시 받음)
    #  11/16은 머리글 기록(h) 전에 받아 h가 없음 → 11/16부터 h 없는 날도 같음 (고친 뒤 받은 날은 h.menu = 메뉴명(S))
    bad_m = lambda v, x: isinstance(v, dict) and (v["h"].get("menu") == "소분류" and any(re.search(r"메뉴\s*명", str(c)) for c in (v["h"].get("cols") or [])) if isinstance(v.get("h"), dict) else x >= "2026-11-16")
    miss_m = [x for x in span if ("menuDay." + x) not in d or bad_m(d.get("menuDay." + x), x)]
    print("기준 %s %s · 어제 %s · 매출 빈 날 %s · 메뉴 빈 날 %s" % (T, kst.strftime("%H:%M"), md(Y), ", ".join(map(md, miss_g)) or "없음", ", ".join(map(md, miss_m)) or "없음"))
    sp = d.get("salesPush") or {}
    ag = d.get("misAgent") or {}
    mp = d.get("misPush") or {}
    parts = sp.get("parts") or {}
    kind = sp.get("kind") or "gross"
    alive = bool(ag.get("at")) and now - ag["at"] < (20 * MIN if ag.get("mode") == "ondemand" else 3 * MIN)

    # 오늘(05시 뒤) 어제까지를 이미 받아 봤으면 다시 안 함: 남은 빈 날은 휴무이거나 MIS에 아직 없는 것
    def tried(k):
        p = parts.get(k) or ({"status": sp.get("status"), "doneAt": sp.get("doneAt")} if kind == k and not parts else None)
        rng = sp if kind == k else (sp.get("also") or {}).get(k) or sp  # 끝난 기록에는 also가 안 남음 → 같은 요청의 to로 봄
        t5 = datetime.datetime.combine(kst.date(), datetime.time(5), KST).timestamp() * 1000
        return bool(p and p.get("status") == "done" and (p.get("doneAt") or 0) > t5 and (rng.get("to") or "") >= Y)

    def tried_any(k):  # 계획에 있는 일은 되든 안 되든 하루 한 번만 해 봄
        p = parts.get(k) or ({"status": sp.get("status"), "doneAt": sp.get("doneAt")} if kind == k and not parts else None)
        t5 = datetime.datetime.combine(kst.date(), datetime.time(5), KST).timestamp() * 1000
        return bool(p and p.get("status") in ("done", "error") and (p.get("doneAt") or 0) > t5)

    # 계획에 있는 일: 결과 칸(key)이 아직 없고 오늘 안 해 본 것 (gw-agent/auto.js와 같은 규칙)
    jobs, seen = [], set()
    for j in PLAN:
        k = (j or {}).get("kind") or "" if isinstance(j, dict) else ""
        if not re.fullmatch(r"[a-z]{2,12}", k) or k in ("gross", "menu", "now") or k in seen or not j.get("key"):
            continue
        PM = (datetime.date.fromisoformat(T).replace(day=1) - datetime.timedelta(days=1)).isoformat()[:7]  # 지난달 (비교수불부)
        have = d.get(str(j["key"]).replace("{Y}", Y).replace("{PM}", PM))
        due = have is None or (j.get("freshDays") and (now - (datetime.datetime.fromisoformat(have["to"]).replace(tzinfo=datetime.timezone.utc).timestamp() * 1000 if isinstance(have, dict) and have.get("to") else (have.get("at", 0) if isinstance(have, dict) else 0))) > j["freshDays"] * 86400e3)
        if not due or tried_any(k):
            continue
        seen.add(k)
        jobs.append(dict(j, args=dict(j.get("args") or {}, ym=PM)) if k == "ledger" else j)

    # 당일 발주 (11/16 KM "내가 쉬면 발주 얼마나 한지 모르잖아, 오후 3~4시 발주현황 조회해서 입고 데이터에 포함"):
    #  15시 뒤(발주 마감 14:45 뒤) 오늘 주문현황을 아직 안 읽었으면 한 번 읽음 → misOrder.오늘 → 앱이 들어올 양에 넣음(앱 발주 칸이 빈 품목만)
    #  하루 수집(어제까지 15일)이 같이 할 차례면 그 요청의 끝을 오늘로 늘림. 오늘 15시 뒤에 해 봤으면(되든 안 되든) 다시 안 함
    hm0 = kst.hour * 60 + kst.minute
    t1445 = datetime.datetime.combine(kst.date(), datetime.time(14, 45), KST).timestamp() * 1000
    osc = d.get("misOrderScan") or {}
    po = parts.get("orders") or ({"status": sp.get("status"), "doneAt": sp.get("doneAt")} if kind == "orders" and not parts else None)
    tried_o = bool(po and po.get("status") in ("done", "error") and (po.get("doneAt") or 0) > t1445)
    if hm0 >= 15 * 60 and not (osc.get("to") == T and (osc.get("at") or 0) > t1445) and not tried_o:
        daily = next((j for j in jobs if j.get("kind") == "orders"), None)
        jobs = [j for j in jobs if j.get("kind") != "orders"]
        seen.add("orders")
        jobs.append({"kind": "orders", "label": "오늘 주문현황" + (" + 지난 15일" if daily else ""), "args": {"from": day(T, -14 if daily else -2), "to": T}})

    want_g = bool(miss_g) and not tried("gross")
    want_m = bool(miss_m) and not tried("menu")
    if not want_g and not want_m and not jobs:
        print("오늘 이미 받아 봄: 남은 빈 날은 휴무이거나 MIS에 없는 날" if miss_g or miss_m else "최신: 받을 것 없음")
        clog(a.dry, d, kst, "fresh", "tried" if miss_g or miss_m else "fresh", ext=ext)
        return 0

    age = now - (sp.get("at") or 0)
    live = sp.get("status") == "running" and now - (sp.get("startAt") or sp.get("at") or 0) < 14 * MIN or sp.get("status") == "pending" and age < (6 * MIN if alive else 18 * 60 * MIN)
    if live:
        print("건너뜀: 다른 매출 요청이 도는 중(%s, %d분 전)" % (sp.get("status"), age / MIN))
        clog(a.dry, d, kst, "skip", "busy", "%s %d분 전" % (sp.get("status"), age / MIN), ext=ext)
        return 2
    if mp.get("status") in ("pending", "running") and now - (mp.get("at") or 0) < 20 * MIN or ag.get("job") and now - (ag.get("at") or 0) < 3 * MIN:
        print("건너뜀: PC가 발주 전송 중")
        clog(a.dry, d, kst, "skip", "ordering", ext=ext)
        return 2
    hm = kst.hour * 60 + kst.minute
    if 12 * 60 + 30 <= hm <= 14 * 60 + 45 and not a.force_time:
        print("건너뜀: 발주 시간대(12:30~14:45)에는 PC 창을 띄우지 않음")
        clog(a.dry, d, kst, "skip", "ordertime", ext=ext)
        return 2
    if not alive:
        last = "%d분 전" % ((now - ag["at"]) / MIN) if ag.get("at") else "없음"
        print("건너뜀: 매장 PC가 꺼져 있음(마지막 신호 %s)" % last)
        clog(a.dry, d, kst, "skip", "pc_off", "마지막 신호 " + last, ext=ext)
        return 2

    # 요청 만들기 (앱의 salesFresh와 같은 모양). 매출은 이번 주 월요일~어제(빈 날이 더 앞이면 거기부터), 메뉴는 빈 날부터 어제까지(PC가 이미 있는 날은 건너뜀)
    mon = day(Y, -datetime.date.fromisoformat(Y).weekday())
    g = {"from": min([mon] + miss_g), "to": Y}
    m = {"from": min(miss_m), "to": Y} if miss_m else None
    keep = {k: v for k, v in parts.items() if v and v.get("doneAt") and now - v["doneAt"] < 12 * 60 * MIN and not (k == "gross" and want_g) and not (k == "menu" and want_m) and k not in seen}

    def make(re_n=0):
        t = int(nowms())
        r = {"id": t, "at": t, "status": "pending", "src": "auto"}  # src: 누가 요청했나 (by는 PC가 받을 때 자기 표시로 바꿈)
        also, rest = {}, list(jobs)
        if want_g:
            r.update(g)
            if want_m:
                also["menu"] = dict(m, at=t)
        elif want_m:
            r.update(m, kind="menu")
        else:
            j = rest.pop(0)
            r.update(j.get("args") or {}, kind=j["kind"])
        for j in rest:
            also[j["kind"]] = dict(j.get("args") or {}, at=t)
        if also:
            r["also"] = also
        if re_n:
            r["re"] = re_n
        if keep:
            r["parts"] = keep
        return r

    req = make()
    print("요청: " + " + ".join((["매출 %s~%s" % (md(g["from"]), md(g["to"]))] if want_g else []) + (["메뉴 %s~%s" % (md(m["from"]), md(m["to"]))] if want_m else []) + [j.get("label") or j["kind"] for j in jobs]))
    if a.dry:
        print("(--dry: 시트에 쓰지 않음)")
        return 0
    os.makedirs(a.backup, exist_ok=True)
    json.dump(sp, open(os.path.join(a.backup, "salesPush_%s.json" % kst.strftime("%Y%m%d_%H%M%S")), "w"), ensure_ascii=False)
    post({"action": "set", "key": "salesPush", "value": req})
    t0 = time.time()
    p, picked = wait_result(a, req, make)
    # 12/1 되돌려 보기(collectLog 11/16~12/1, 20번 중 못 받음 12): PC가 집어 갔다가 몇 초 만에 "GW 탭이 닫힘 · 자동 창이 닫힘 · 다시 눌러 주세요"로 멈춘 것이 3번
    #  (11/26 10:23·15:23, 11/29 15:23) — 다시 누르면 되는 일인데 다음 차례(5시간 뒤)까지 기다렸음 → 90초 쉬고 한 번만 다시 요청. 로그인·화면·합계(사람이 볼 일)는 다시 안 함
    #  확장은 GW 로그인을 30분에 2번까지만 하므로 다시 요청은 한 번만
    #  12/3: 확장 1.17.11은 읽기 전에 닫힌 창을 스스로 한 번 다시 엶 → 그 뒤에도 닫혔으면("다시 열어도 닫힘") 여기서 창을 더 띄우지 않음 (quick_stop)
    if quick_stop(p):
        print("PC가 금방 멈춤(%s) → 90초 뒤 한 번 다시 요청" % str(p.get("text"))[:60])
        time.sleep(a.retry_wait)
        req = make(2)
        post({"action": "set", "key": "salesPush", "value": req})
        p, picked = wait_result(a, req, make)

    f = get()["data"]
    p = f.get("salesPush") or {}
    fc2 = f.get("forecast") or {}
    got_g = [x for x in miss_g if str((fc2.get(x) or {}).get("act") or "").strip() not in ("", "0")]
    got_m = [x for x in miss_m if ("menuDay." + x) in f and not bad_m(f.get("menuDay." + x), x)]
    ps = p.get("parts") or {}
    for k, name in [("gross", "매출"), ("menu", "메뉴")] + [(j["kind"], j.get("label") or j["kind"]) for j in jobs]:
        if ps.get(k):
            print("%s: %s · %s" % (name, ps[k].get("status"), ps[k].get("text") or ""))
    print("결과(%s, %d초): 매출 받은 날 %s · 메뉴 받은 날 %s" % (p.get("status"), time.time() - t0, ", ".join(map(md, got_g)) or "없음", ", ".join(map(md, got_m)) or "없음"))
    ok_g = not want_g or (ps.get("gross") or {}).get("status") == "done" or (not ps and p.get("status") == "done")
    ok_m = not want_m or (ps.get("menu") or {}).get("status") == "done" or (not ps and p.get("status") == "done" and not want_g)
    # 계획에 있는 일이 안 됐어도 매출·메뉴가 됐으면 성공으로 봄 (내일 다시 해 봄). 그것만 요청했는데 안 됐으면 못 받음
    picked = p.get("status") not in ("pending", None) or bool(p.get("startAt"))

    def fail(txt, **kw):
        if login_rest(txt, f.get("misAgent") or ag, d, now):
            print("미룸: 매장 PC가 GW 로그인을 쉬는 중(확장 1.17.10까지는 성공한 로그인도 30분에 2번으로 셈 · 방금 받아 온 것이 있어 비밀번호 문제는 아님) → 다음 차례에 다시")
            clog(a.dry, f, kst, "skip", "busy", "GW 로그인 쉬는 중(30분에 2번) · 다음 차례에 다시", cause="login_rest", ext=ext)
            return 2
        why = classify(txt, picked)
        print("못 받음(%s): %s" % (WHY_KO[why], txt))
        clog(a.dry, f, kst, "fail", why, txt, cause=cause_of(txt, picked), ext=ext, **kw)
        return 4

    if not want_g and not want_m and not any((ps.get(j["kind"]) or {}).get("status") == "done" for j in jobs) and p.get("status") != "done":
        return fail(p.get("text") or "PC 응답 없음")
    if (want_g or want_m) and (p.get("status") not in ("done", "error") or not ok_g or not ok_m):
        bad = [x.get("text") for k, x in ps.items() if isinstance(x, dict) and x.get("status") == "error" and x.get("text")]
        return fail(" / ".join(bad) or p.get("text") or "PC 응답 없음", g=len(got_g), m=len(got_m))
    clog(a.dry, f, kst, "ok", "ok", g=len(got_g), m=len(got_m), ext=ext)
    return 0


if __name__ == "__main__":
    sys.exit(main())
