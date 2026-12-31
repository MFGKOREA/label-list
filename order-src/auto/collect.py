#!/usr/bin/env python3
# 자동 수집: 어제까지의 자료(입고·주문현황·매장간 이동·Gross·메뉴 판매·Set)가 시트에 정말 있는지 보고, 없는 것만 매장 PC(크롬 확장)에 "받아 와 달라"고 부탁
#  - 이 스크립트는 GW·MIS에 직접 들어가지 않음(비밀번호도 모름). 시트의 salesPush 칸에 요청을 적으면
#    매장 PC의 확장이 PC에 저장된 로그인으로 GW·MIS를 열어 받아 옴 = 앱의 [Gross 불러오기]·[메뉴 판매 불러오기] 버튼과 같은 길
#  - 무엇이 빠졌고 지금 매장 창을 열어도 되는지는 앱·서버와 같은 공통 규칙(order-src/gw/core)이 정함 → gw.mjs 에 물음(brain). '오늘 해 봤다'는 표시나 읽은 때 도장이 아니라 자료가 있는 날로 봄
#    (12/31 09:23 세 조회가 0줄인데 성공으로 적혀 09:33·10:13 이 모두 '최신'이라며 지나감 → 입고·주문이 발주 뒤에 채워짐)
#  - 새 서버(GW 2.0, ?api=1&gw=1 에 heal 이 있음)면 빠진 것은 서버가 스스로 부탁함 → 여기서는 겹쳐 부탁하지 않고 끝나는 것만 보고, 계획의 나머지 일(지난달 비교수불부·시간대 비율·메뉴 살펴보기)만 부탁
#  - 한 창에 3종까지, 많아야 창 두 번(12/31 감사: 넷 넘게 몰린 창은 빠짐없이 끝난 날 37.5%, 나뉜 날 81.2%). 시간이 모자라면 남은 것은 다음 차례
#  - 시트에 쓰는 것은 salesPush 요청과 수집 기록(collectLog) 둘뿐. 본 뒤에 요청 칸이 바뀌었으면 덮지 않음. 쓰기 전 salesPush 값은 --backup 폴더에 남김(저장소 밖)
#  - 수집 기록(11/15 KM "진행", 기획안 7번 "스스로 고치는 수집" 시작): 돌 때마다 결과·원인 한 줄을 collectLog(최근 60개)에 남김
#    r: ok 받음 · fresh 최신 · skip 미룸 · fail 못 받음 / why: ok · fresh · tried · busy · ordering · ordertime · pc_off · no_reply · login · screen · sum · other
#    미룸·PC 응답 없음은 다음 차례(09:33·10:13)가 다시 받음. 로그인·MIS 화면·합계는 사람이 봐야 함 → 앱 상황판 빨강 → 폰 알림(alert.mjs)
#    시트가 비정상(끝 코드 3)이면 기록도 안 씀. --dry도 안 씀
#    12/3 되돌려 보기(25번 중 못 받음 12): 못 받은 줄에는 더 잘게 나눈 원인 cause 를 곁들임(why는 앱이 아는 값 그대로)
#      cause: nopick PC가 안 집어 감 · closed 창·탭이 닫힘 · net GW·MIS에 연결 안 됨 · login_limit 로그인 2번 실패 · login_rest 예전 확장이 로그인을 쉬는 중 · timeout 시간 초과 · empty 조회했는데 빈 표 · 그 밖은 공통 원인 표(10_codes.js)의 코드
#      ext: 매장 PC 확장 판이 최소판(gw-ver.json minVer)보다 낮을 때 그 판 (PC가 1.17.7인데 1.17.8~10이 2주 동안 안 깔린 것을 아무도 몰랐음)
#  - --linecheck (12/3): 매출·메뉴 대신 오늘 라인체크만 부탁(앱 [지금 확인]과 같은 요청 salesPush kind linecheck). 상시 수집이 꺼져 있어도 하루 한 번 받게 하려는 것
#    마지막 확인 시각(시트 lineCheckCfg.time, 기본 20:00) 뒤이고 오늘 기록이 없을 때만. 알림을 보낼지는 PC의 mis-sales.js가 lineCheckCfg대로 정함. 이때는 수집 기록(collectLog)을 안 건드림
#  - 부탁하지 않는 때: 빠진 것이 없음 / PC가 꺼져 있음 / 발주 전송·입력 중 / 발주·마감·밤 시간(12:15~14:50, 20:45~06:00) / 다른 요청이 도는 중 / 로그인·연결이 막혀 쉬는 중 / 시트가 비정상
# 사용: python3 order-src/auto/collect.py [--dry] [--wait 420] [--days 7] [--force-time] [--backup DIR] [--linecheck]
# 끝 코드: 0 최신이거나 받음 · 2 이번엔 건너뜀(나중에 다시) · 3 시트 비정상(아무것도 안 씀) · 4 못 받음(부탁했지만 안 됨 · 오늘 이미 막혀 있음)
import argparse, datetime, json, os, re, subprocess, sys, time, urllib.request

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
            with urllib.request.urlopen(API + "?api=1&w=cloud" + q + "&t=%d" % (time.time() * 1000), timeout=60) as r:  # w: 누가 묻나 (새 서버가 매장 PC의 물음과 가림)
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
SIX = ("recv", "orders", "xfer", "gross", "menu", "sets")  # 날마다 어제 것이 있어야 하는 자료 (gw/core KINDS)
WHY_OF = {c: w for w, cs in {"login": "gwlock gwlogin gwpw mislogin popup", "screen": "screen menu gwmenu kind", "sum": "sum range store date", "no_reply": "vpn hang nowin closed slow short session script sheet pcoff"}.items() for c in cs.split()}  # 공통 원인 코드 → 앱이 아는 why (없으면 other)
HOLD_WHY = (("시간이라", "ordertime"), ("발주", "ordering"), ("신호", "pc_off"), ("", "busy"))  # 지금 창을 안 여는 까닭(공통 규칙 holdOf 의 글) → 앱이 아는 why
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
    """매장 PC 확장 판(misAgent.ver)이 최소판(gw-ver.json minVer, 앱의 '새 판' 표시와 같은 값)보다 낮으면 (PC 판, 최소판), 아니면 None. 저장소에 새 판이 먼저 올라와도 KM이 깔기로 하기 전에는 재촉하지 않음"""
    try:
        repo = json.load(open(os.path.join(HERE, "..", "..", "gw-ver.json"), encoding="utf-8")).get("minVer")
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
    req = dict({"status": "pending", "kind": "linecheck", "to": T, "src": "auto"}, **({"parts": keep} if keep else {}))
    print("요청: 라인체크 %s (마지막 확인 %s%s)" % (md(T), tm, "" if hm >= tm else " 전 · 런치 먼저 확인"))
    if a.dry:
        print("(--dry: 시트에 쓰지 않음)")
        return 0
    p, _ = send(a, req, sp, a.wait)
    if p is None:
        print("건너뜀: 그새 다른 요청이 들어옴")
        return 2
    p = get()["data"].get("salesPush") or {}
    lc = (p.get("parts") or {}).get("linecheck") or {}
    st = lc.get("status") or (p.get("status") if (p.get("kind") or "") == "linecheck" else None)
    txt = lc.get("text") or p.get("text") or "PC 응답 없음"
    if st == "done":
        print("라인체크 확인함: %s" % txt)
        return 0
    print("라인체크 못 받음: %s" % txt)
    return 4


def patch_of(was, req):
    """was 를 req 로 통째로 바꾸는 합치기 조각. 서버는 안쪽 칸까지 합치므로(다시 읽을 종류의 앞 결과 ✓가 남아 버림) 앞에만 있던 칸은 안쪽까지 None(지움)으로"""
    return dict({k: None for k in was if k not in req}, **{k: patch_of(was[k], v) if isinstance(v, dict) and isinstance(was.get(k), dict) else v for k, v in req.items()})


def put_req(req, was):
    """요청을 적음. 내가 본 뒤에 요청 칸이 바뀌었으면(폰·확장·서버가 그새 낸 것) 덮지 않고 False"""
    was = was if isinstance(was, dict) else {}
    if was.get("id") is None:
        r = post({"action": "set", "key": "salesPush", "value": req})
    else:
        r = post({"action": "merge", "key": "salesPush", "patch": patch_of(was, req), "if": {k: was[k] for k in ("id", "status") if k in was}})
    return not (r.get("skipped") or r.get("kept") or r.get("joined"))


def now_req():
    """지금 요청 칸과 PC 신호 (옛 서버는 keys를 몰라 전체를 줌 → 둘 다 그대로 씀)"""
    d = get("&keys=salesPush,misAgent")["data"]
    return d.get("salesPush") or {}, d.get("misAgent") or {}


def send(a, base, was, limit):
    """요청 하나를 적고 끝나기를 기다림 → (마지막 salesPush, PC가 집어 갔는지). 그새 다른 요청이 들어왔으면 (None, False)"""
    os.makedirs(a.backup, exist_ok=True)
    json.dump(was, open(os.path.join(a.backup, "salesPush_%s.json" % datetime.datetime.fromtimestamp(nowms() / 1000, KST).strftime("%Y%m%d_%H%M%S")), "w"), ensure_ascii=False)

    def make(re_n=0):
        t = int(nowms())
        r = dict(base, id=t, at=t)
        if r.get("also"):
            r["also"] = {k: dict(v, at=t) for k, v in r["also"].items()}
        return dict(r, re=re_n) if re_n else r

    t0, req = time.time(), make()
    if not put_req(req, was):
        return None, False
    p, picked = wait_result(a, req, make, limit)
    # 12/1 되돌려 보기(collectLog 11/16~12/1, 20번 중 못 받음 12): PC가 집어 갔다가 몇 초 만에 "GW 탭이 닫힘 · 자동 창이 닫힘 · 다시 눌러 주세요"로 멈춘 것이 3번
    #  (11/26 10:23·15:23, 11/29 15:23) — 다시 누르면 되는 일인데 다음 차례(5시간 뒤)까지 기다렸음 → 90초 쉬고 한 번만 다시 요청. 로그인·화면·합계(사람이 볼 일)는 다시 안 함
    #  확장은 GW 로그인을 30분에 2번까지만 하므로 다시 요청은 한 번만
    #  12/3: 확장 1.17.11은 읽기 전에 닫힌 창을 스스로 한 번 다시 엶 → 그 뒤에도 닫혔으면("다시 열어도 닫힘") 여기서 창을 더 띄우지 않음 (quick_stop)
    if quick_stop(p):
        print("PC가 금방 멈춤(%s) → 90초 뒤 한 번 다시 요청" % str(p.get("text"))[:60])
        time.sleep(a.retry_wait)
        req = make(2)
        if put_req(req, now_req()[0]):
            p, picked = wait_result(a, req, make, max(limit - (time.time() - t0), limit / 2))
    return p, picked


def wait_result(a, req, make, limit):
    """요청 뒤 PC 결과를 기다림. PC가 2분 반 안에 움직임이 없으면 한 번만 다시 보냄(11/12 실제: 켜져 있는데 요청을 놓친 적 있음). (마지막 salesPush, PC가 집어 갔는지)"""
    t0, resent, p = time.time(), False, {}
    while time.time() - t0 < limit:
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
            pa, fa = now_req()
            working = (fa.get("stepAt") or 0) > (pa.get("at") or 0) - 5000 or bool(fa.get("job")) and (fa.get("at") or 0) > (pa.get("at") or 0)
            if pa.get("status") == "pending" and not working and not pa.get("re") and put_req(make(1), pa):
                print("PC가 못 받아 한 번 다시 보냄")
            resent = True
    return p, p.get("status") not in ("pending", None) or bool(p.get("startAt"))


def brain(d, **kw):
    """공통 규칙(GWC)에 물음: 무엇이 빠졌고, 지금 매장 창을 하나 더 열어도 되나 → gw.mjs ask() 의 답. 못 물으면 None"""
    p = None
    try:
        p = subprocess.run(["node", os.path.join(HERE, "gw.mjs")], input=json.dumps(dict(kw, data=d, now=int(nowms()), plan=PLAN)), capture_output=True, text=True, timeout=90)
        return json.loads(p.stdout)
    except Exception as e:
        print("공통 규칙을 못 돌림(gw.mjs): %s %s" % (type(e).__name__, (p.stderr if p else str(e))[-300:]))
        return None


def plan_jobs(d, now, kst):
    """여섯 종류 밖의 계획 일(gw-plan.json): 결과 칸(key)이 없거나 오래됐고(freshDays) 오늘 안 해 본 것 (gw-agent/auto.js와 같은 규칙) + 15시 뒤 오늘 주문현황"""
    T, Y = kst.date().isoformat(), day(kst.date().isoformat(), -1)
    sp = d.get("salesPush") or {}
    parts, kind = sp.get("parts") or {}, sp.get("kind") or "gross"
    at = lambda h, m: datetime.datetime.combine(kst.date(), datetime.time(h, m), KST).timestamp() * 1000

    def tried(k, since):  # 계획에 있는 일은 되든 안 되든 하루 한 번만 해 봄
        p = parts.get(k) or ({"status": sp.get("status"), "doneAt": sp.get("doneAt")} if kind == k and not parts else None)
        return bool(p and p.get("status") in ("done", "error") and (p.get("doneAt") or 0) > since)

    jobs = []
    for j in PLAN:
        k = (j or {}).get("kind") or "" if isinstance(j, dict) else ""
        if not re.fullmatch(r"[a-z]{2,12}", k) or k in SIX + ("now",) or any(x["kind"] == k for x in jobs) or not j.get("key"):
            continue
        PM = (kst.date().replace(day=1) - datetime.timedelta(days=1)).isoformat()[:7]  # 지난달 (비교수불부)
        have = d.get(str(j["key"]).replace("{Y}", Y).replace("{PM}", PM))
        due = have is None or (j.get("freshDays") and (now - (datetime.datetime.fromisoformat(have["to"]).replace(tzinfo=datetime.timezone.utc).timestamp() * 1000 if isinstance(have, dict) and have.get("to") else (have.get("at", 0) if isinstance(have, dict) else 0))) > j["freshDays"] * 86400e3)
        if due and not tried(k, at(5, 0)):
            jobs.append(dict(j, args=dict(j.get("args") or {}, ym=PM)) if k == "ledger" else j)
    # 당일 발주 (11/16 KM "내가 쉬면 발주 얼마나 한지 모르잖아, 오후 3~4시 발주현황 조회해서 입고 데이터에 포함"):
    #  15시 뒤(발주 마감 14:45 뒤) 오늘 주문현황을 아직 안 읽었으면 한 번 읽음 → misOrder.오늘 → 앱이 들어올 양에 넣음(앱 발주 칸이 빈 품목만)
    #  어제까지 15일이 같이 할 차례면 그 요청의 끝을 오늘로 늘림(gw.mjs). 오늘 마감 뒤에 해 봤으면(되든 안 되든) 다시 안 함
    osc = d.get("misOrderScan") or {}
    if kst.hour >= 15 and not (osc.get("to") == T and (osc.get("at") or 0) > at(14, 45)) and not tried("orders", at(14, 45)):
        jobs.append({"kind": "orders", "label": "오늘 주문현황", "args": {"from": day(T, -2), "to": T}})
    return jobs


def names(b, ks):
    return "·".join(b["t"].get(k, k) for k in ks)


def held(b):
    """창을 안 여는 까닭(공통 규칙의 글) → 수집 기록 (r, why, cause). 로그인·연결이 막혀 쉬는 중이면 미룸이 아니라 못 받음 (예전처럼 사람에게 보임)"""
    h, c = b["hold"], (b.get("down") or {}).get("c") or ""
    if c and re.search(r"다시 들어가 봄|사람이 확인", h):
        return ("fail", WHY_OF.get(c, "other"), c)
    return ("skip", next(w for s, w in HOLD_WHY if s in h), None)


def idle(a, d, kst, ext, b, jobs, got=False):
    """부탁할 것이 없거나 지금은 못 부탁함 → 한 줄 적고 끝 코드. 빠진 것이 남아 있으면 '최신'이라고 적지 않음"""
    ago = "%d분 전" % ((nowms() - (d.get("misAgent") or {}).get("at", 0)) / MIN) if (d.get("misAgent") or {}).get("at") else "없음"
    if b["tasks"] or jobs:
        r, why, cause = held(b)
        txt = b["hold"] + (" · 마지막 신호 " + ago if why == "pc_off" else "")
        if b["tasks"]:
            txt = "%s · 빠진 것 %s" % (txt, names(b, b["tasks"]))
    else:
        off = b["stuck"] + b["wait"]
        if not off:
            tried = b["none"] and not got
            print("오늘 이미 받아 봄: 남은 빈 날은 휴무이거나 MIS에 없는 날" if tried else "서버가 스스로 채움: 받을 것 없음" if got else "최신: 받을 것 없음")
            clog(a.dry, d, kst, "ok" if got else "fresh", "ok" if got else "tried" if tried else "fresh", "서버가 스스로 채움" if got else "", ext=ext)
            return 0
        main_ = [x for x in off if x["k"] != "xfer"]  # 매장간 이동은 발주에 바로 안 쓰임 → 그것만 남았으면 사람을 부르지 않음
        stop = [x for x in b["stuck"] if x["k"] != "xfer"]
        c = (stop or main_ or off)[0]["c"]
        r, why, cause = ("fail", WHY_OF.get(c, "other") if stop else "other", c) if main_ else ("skip", "busy", c)
        txt = " / ".join("%s: %s%s" % (b["t"].get(x["k"], x.get("t") or x["k"]), b.get("ct", {}).get(x["c"], x["c"]), datetime.datetime.fromtimestamp(x["at"] / 1000, KST).strftime(" (%H:%M 뒤에 다시)") if x.get("at") else "") for x in off)
    print("%s: %s" % ("건너뜀" if r == "skip" else "못 받음(%s)" % WHY_KO[why], txt))
    clog(a.dry, d, kst, r, why, txt, cause=cause, ext=ext)
    return 2 if r == "skip" else 4


def ask_pc(a, d, kst, ext, jobs, six=True):
    """빠진 것을 매장 PC에 부탁하고 결과를 봄. six=False: 여섯 종류는 서버가 스스로 하므로 계획의 나머지 일만"""
    t0, f, asked, n = time.time(), d, [], 0
    cfg = dict({"backDays": a.days}, **({"slots": [[0, 1440]]} if a.force_time else {}))
    look = lambda: brain(f, cfg=dict(cfg, gapMin=0 if n else 2), jobs=jobs, six=six, skip=[x["k"] for x in asked])  # 내가 연 창 바로 뒤에는 쉬지 않고 남은 종류를 이어서
    b = look()
    if b is None:
        clog(a.dry, d, kst, "skip", "other", "공통 규칙을 못 돌림", ext=ext)
        return 2
    print("기준 %s · 어제 %s · 빠진 것 %s" % (kst.strftime("%Y-%m-%d %H:%M"), md(day(kst.date().isoformat(), -1)), " · ".join([b["t"][k] for k in b["tasks"]] + [j.get("label") or j["kind"] for j in jobs]) or "없음"))
    if not b["req"]:
        return idle(a, d, kst, ext, b, jobs)
    if any(x["k"] == "gross" for x in b["pick"]) and b["st"]["gross"] == "night":
        print("밤에 받은 %s Gross를 확정값과 견주려고 다시 읽음" % md(b["pick"][[x["k"] for x in b["pick"]].index("gross")]["to"]))
    p, picked = {}, False
    while b["req"]:
        print("요청: " + " + ".join(x["t"] + (" %s~%s" % (md(x["from"]), md(x["to"])) if x.get("from") and x.get("to") else "") for x in b["pick"]))
        if a.dry:
            print("(--dry: 시트에 쓰지 않음)")
            return 0
        got, picked = send(a, b["req"], f.get("salesPush"), a.wait - (time.time() - t0))
        if got is None:
            print("그새 다른 요청이 들어와 부탁하지 않음")
            if not n:
                clog(a.dry, d, kst, "skip", "busy", "그새 다른 요청이 들어옴", ext=ext)
                return 2
            break
        n, asked, f = n + 1, asked + b["pick"], get()["data"]
        p = f.get("salesPush") or {}
        picked = p.get("status") not in ("pending", None) or bool(p.get("startAt"))
        for x in asked[-len(b["pick"]):]:
            r = (p.get("parts") or {}).get(x["k"])
            if r:
                print("%s: %s · %s" % (x["t"], r.get("status"), r.get("text") or ""))
        b = look() or {"req": None, "st": {k: "final" if ((p.get("parts") or {}).get(k) or {}).get("status") == "done" else "none" for k in SIX}, "t": {}, "tasks": []}  # 규칙을 못 돌리면 적힌 결과로만
        # 두 번째 창(남은 종류)은 앞 창이 잘 끝났고 시간이 남았을 때만. 아니면 다음 차례(10:13)나 확장이 이어서
        if n >= 2 or p.get("status") != "done" or a.wait - (time.time() - t0) < a.resend:
            break
    return settle(a, d, f, kst, ext, asked, picked, b, time.time() - t0)


def settle(a, d, f, kst, ext, asked, picked, b, sec):
    """끝난 뒤 시트에 정말 들어왔는지 보고 기록 한 줄. '읽음'이라고 적혀 있어도 그 자료가 없으면 못 받음(빈 결과)"""
    p, T = f.get("salesPush") or {}, kst.date().isoformat()
    ps = {x["k"]: (p.get("parts") or {}).get(x["k"]) or {} for x in asked}
    act = lambda q, x: str(((q.get("forecast") or {}).get(x) or {}).get("act") or "").strip() not in ("", "0")
    span = [day(T, -i) for i in range(a.days, 0, -1)]
    g, m = sum(act(f, x) and not act(d, x) for x in span), sum("menuDay." + x in f and "menuDay." + x not in d for x in span)
    six = [x["k"] for x in asked if x["k"] in SIX]
    miss = [k for k in six if b["st"][k] != "final"]
    rest = b["tasks"]  # 아직 부탁하지 않은 종류
    print("결과(%s, %d초): 받은 것 %s%s%s" % (p.get("status"), sec, " · ".join(x["t"] for x in asked if x["k"] not in miss and (x["k"] in SIX or ps[x["k"]].get("status") == "done")) or "없음", " · 아직 없음 " + names(b, miss) if miss else "", " · 다음 차례에 " + names(b, rest) if rest else ""))
    need = [k for k in miss if k != "xfer"]  # 매장간 이동만 못 읽은 것은 다음 차례에 (발주에 바로 안 쓰임)
    if not need and (six or any(x.get("status") == "done" for x in ps.values()) or (p.get("status") == "done" and not p.get("parts"))):
        clog(a.dry, f, kst, "ok", "ok", "남은 것 " + names(b, miss + rest) if miss + rest else "", g=g, m=m, ext=ext)
        return 0
    bad = [x for x in ps.values() if x.get("status") == "error"]
    code = next((x["code"] for x in bad if x.get("code")), None) or (p.get("code") if p.get("status") == "error" else None)
    txt = " / ".join(x["text"] for x in bad if x.get("text")) or (p.get("text") if p.get("status") != "done" else "") or ("PC 응답 없음" if p.get("status") != "done" else "")
    if login_rest(txt, f.get("misAgent"), d, nowms()):
        print("미룸: 매장 PC가 GW 로그인을 쉬는 중(확장 1.17.10까지는 성공한 로그인도 30분에 2번으로 셈 · 방금 받아 온 것이 있어 비밀번호 문제는 아님) → 다음 차례에 다시")
        clog(a.dry, f, kst, "skip", "busy", "GW 로그인 쉬는 중(30분에 2번) · 다음 차례에 다시", cause="login_rest", ext=ext)
        return 2
    if not txt:  # 끝났다고 하는데 자료가 없음 (12/31 09:23: 세 조회가 모두 0줄인데 '성공')
        why, cause, txt = "other", "empty", "조회가 비어 있음: " + names(b, need)
    else:
        why, cause = WHY_OF.get(code) or classify(txt, picked), cause_of(txt, picked) or code or (b.get("code") if b.get("code") != "unknown" else None) or None
    print("못 받음(%s): %s" % (WHY_KO[why], txt))
    clog(a.dry, f, kst, "fail", why, txt, cause=cause, ext=ext, g=g, m=m)
    return 4


def by_server(a, d, g, kst, ext, jobs):
    """새 서버(GW 2.0)가 빠진 것을 스스로 부탁함 → 겹쳐 부탁하지 않고 끝나는 것만 봄. 서버는 상태를 물을 때 일하므로 물으며 기다림"""
    t0, h, had, sp = time.time(), g["heal"], bool(g["heal"].get("tasks")), d.get("salesPush") or {}
    s0 = (sp.get("id"), sp.get("status"))
    while h.get("tasks") and re.search(r"^$|읽는 중|기다리는 중", h.get("hold") or "") and time.time() - t0 < a.wait and not a.dry:
        t1, s1 = time.time(), s0
        while s1 == s0 and time.time() - t1 < min(60, a.wait):  # 요청이 움직였거나 1분이 지나면 다시 물음 (서버 답은 60초 캐시)
            time.sleep(a.poll)
            try:
                sp = (get("&status=1", tries=1).get("status") or {}).get("salesPush") or {}
                s1 = (sp.get("id"), sp.get("status"))
            except SystemExit:
                pass
        s0 = s1
        h = get("&gw=1").get("heal") or h
    if had:
        d = get()["data"]
    tasks = [x["k"] for x in h.get("tasks") or []]
    b = brain(d) or {"t": {}, "none": False, "down": {}}
    b.update(tasks=tasks, stuck=h.get("stuck") or [], wait=h.get("wait") or [])  # 무엇이 빠졌나는 서버 말 그대로
    if not tasks and not b["stuck"] and not b["wait"] and jobs:
        a.wait = max(a.wait - (time.time() - t0), a.resend * 1.5)
        return ask_pc(a, d, kst, ext, jobs, six=False)
    if tasks:
        b["hold"] = h.get("hold") or "서버가 이어서 읽음"
    print("기준 %s · 새 서버가 스스로 채움 · 빠진 것 %s" % (kst.strftime("%Y-%m-%d %H:%M"), names(b, tasks + [x["k"] for x in b["stuck"] + b["wait"]]) or "없음"))
    return idle(a, d, kst, ext, b, [], got=had)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry", action="store_true", help="시트에 쓰지 않고 무엇을 할지만 보여 줌")
    ap.add_argument("--wait", type=int, default=420, help="기다리는 시간을 모두 합쳐 많아야(초)")
    ap.add_argument("--days", type=int, default=7, help="며칠 전까지 빈 날을 볼지")
    ap.add_argument("--force-time", action="store_true", help="발주 시간대에도 요청")
    ap.add_argument("--now", help="시험용: 지금 시각을 이 값(한국 시각, 2026-11-13T10:23)으로 봄")
    ap.add_argument("--poll", type=float, default=10, help="결과를 다시 보는 간격(초)")
    ap.add_argument("--resend", type=float, default=150, help="PC가 조용하면 다시 보내기까지(초). 남은 시간이 이보다 짧으면 두 번째 창을 안 엶")
    ap.add_argument("--retry-wait", type=float, default=90, help="PC가 금방 멈췄을 때 다시 요청하기 전 쉬는 시간(초)")
    ap.add_argument("--backup", default=os.path.join(os.path.expanduser("~"), ".cache", "order-auto"))
    ap.add_argument("--linecheck", action="store_true", help="매출·메뉴 대신 오늘 라인체크만 부탁(마지막 확인 시각 뒤 · 하루 한 번)")
    a = ap.parse_args()

    global OFF
    if a.now:
        OFF = datetime.datetime.fromisoformat(a.now).replace(tzinfo=KST).timestamp() * 1000 - time.time() * 1000
    gw = {} if a.linecheck else get("&gw=1")  # 새 서버는 건강·스스로 채우기 답(heal), 옛 서버는 gw를 몰라 시트 전체
    d = gw["data"] if isinstance(gw.get("data"), dict) else get()["data"]
    now = nowms()
    kst = datetime.datetime.fromtimestamp(now / 1000, KST)

    # 시트가 비었거나 다른 시트로 바뀐 것 같으면 아무것도 안 함 (11/8·11/9 사고: 빈 새 시트에 쓰기)
    fc = d.get("forecast") or {}
    rows = ((d.get("master.order") or {}).get("rows")) or []
    if len(rows) < 50 or len(fc) < 30 or len(d) < 30:
        print("시트 비정상: 품목 %d · Forecast %d일 · 칸 %d개 → 아무것도 쓰지 않음" % (len(rows), len(fc), len(d)))
        return 3

    behind = ext_behind(d.get("misAgent"))
    if behind:
        print("매장 PC 확장 %s < %s(최소판) → 매장 PC에서 gw-agent.zip 덮어쓰기 + 확장 새로고침 필요(KM)" % behind)
    ext = behind[0] if behind else None
    if a.linecheck:
        return line_check(a, d, now, kst)
    jobs = plan_jobs(d, now, kst)
    if isinstance(gw.get("heal"), dict) and gw["heal"].get("mode", "on") == "on":  # GW_HEAL 이 off·shadow 면 서버가 안 하므로 여기서 함
        return by_server(a, d, gw, kst, ext, jobs)
    return ask_pc(a, d, kst, ext, jobs)


if __name__ == "__main__":
    sys.exit(main())
