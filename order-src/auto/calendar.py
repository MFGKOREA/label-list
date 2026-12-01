#!/usr/bin/env python3
# 행사 달력 자동 수집 (12/1 KM "GW 상황판은 너 스스로 계속 데이터를 수집해야 해, 내가 넣어 주는 방식이 아닌")
#  - 졸업식·입학식: 나이스(NEIS) 공개 학사일정(open.neis.go.kr, 인증키 없이 = 한 번에 5줄까지라 기간을 잘게 나눠 읽음)
#    시트 schoolEv.schools(학교 이름·나이스 코드·매장에서 직선 거리 km)의 3km 안 학교만. 결과는 schoolEv.days[날짜] = [{k:"졸업식"|"입학식", n, full, lv, st, km, area}]
#    지난 날(읽은 기간 밖)의 기록은 그대로 둠(앱이 지난 가족 행사일로 배움). 일주일에 한 번(--force 면 바로)
#  - 프로모션: 매드포갈릭 공식 이벤트 목록(madforgarlic.com/event)의 제목·기간 → promoEv.items (src "site", seq = eventSeq)
#    사람이 넣은 항목(src 없음)은 그대로 두고, 같은 seq 가 있으면 짧은 이름(n)·대상(who)·메모(note)는 사람이 넣은 것을 씀. 안내·대관·상품권 같은 글은 뺌. 하루 한 번
#  - 시트에 쓰는 칸: schoolEv, promoEv 두 개뿐. 시트가 비정상이면(collect.py와 같은 기준) 아무것도 안 씀. 읽은 학교가 80% 미만이면 schoolEv 를 안 바꿈
# 사용: python3 order-src/auto/calendar.py [--dry] [--force] [--only schools|promos] [--check 엑셀대조.json]
# 끝 코드: 0 됨(또는 할 일 없음) · 3 시트 비정상 · 4 읽기 실패(바꾸지 않음)
import argparse, concurrent.futures, datetime, html, json, os, re, sys, threading, time, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from collect import get, post, KST  # noqa: E402  (같은 시트 주소·읽기 규칙)

NEIS = os.environ.get("NEIS_TEST") or "https://open.neis.go.kr/hub/SchoolSchedule"
EVENT_URL = os.environ.get("MFG_EVENT_TEST") or "https://www.madforgarlic.com/event"
FAMILY = ("졸업식", "입학식")
NEAR_KM = 3.0


def fetch(url, timeout=25):
    req = urllib.request.Request(url, headers={"User-Agent": "order-app-calendar/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", "replace")


LOCK = threading.Lock()


def neis(code, a, b, calls):
    """한 학교의 a~b(YYYYMMDD) 학사일정. 인증키가 없으면 5줄까지만 와서, 전체 수가 5를 넘으면 기간을 반으로 나눠 다시 읽음"""
    q = urllib.parse.urlencode({"Type": "json", "pIndex": 1, "pSize": 5, "ATPT_OFCDC_SC_CODE": "J10", "SD_SCHUL_CODE": code, "AA_FROM_YMD": a, "AA_TO_YMD": b})
    for t in range(3):
        try:
            with LOCK:
                calls[0] += 1
            j = json.loads(fetch(NEIS + "?" + q))
            break
        except Exception:
            if t == 2:
                raise
            time.sleep(1 + 2 * t)
    if "SchoolSchedule" not in j:
        if (j.get("RESULT") or {}).get("CODE") == "INFO-200":
            return []  # 그 기간 일정 없음
        raise RuntimeError("나이스 응답 이상: %s" % str(j)[:120])
    head, rows = j["SchoolSchedule"][0]["head"], j["SchoolSchedule"][1]["row"]
    total = head[0].get("list_total_count", len(rows))
    if total <= len(rows) or a == b:
        return rows
    da, db_ = datetime.date(int(a[:4]), int(a[4:6]), int(a[6:])), datetime.date(int(b[:4]), int(b[4:6]), int(b[6:]))
    mid = da + (db_ - da) // 2
    f = lambda x: x.strftime("%Y%m%d")
    return neis(code, a, f(mid), calls) + neis(code, f(mid + datetime.timedelta(1)), b, calls)


def schools_refresh(data, today, force, dry, check):
    cur = data.get("schoolEv") or {}
    schools = cur.get("schools") or []
    if not schools:
        print("학교 목록(schoolEv.schools)이 없어 건너뜀")
        return None
    at = cur.get("autoAt") or 0
    if not force and time.time() * 1000 - at < 6 * 86400e3:
        print("학사일정: %d일 전에 읽음 → 이번엔 건너뜀" % ((time.time() * 1000 - at) / 86400e3))
        return None
    a, b = today - datetime.timedelta(14), today + datetime.timedelta(150)
    near = [s for s in schools if s.get("code") and ((s.get("km") is not None and s["km"] <= NEAR_KM) or (s.get("km") is None and s.get("area") == "광교권"))]
    calls, ok, got, t0 = [0], 0, {}, time.time()

    def one(s):  # 2주씩 (토요휴업일이 매주 있어 한 달이면 거의 늘 5줄을 넘음). 12/1 처음 돌려 보니 한 줄씩 38곳 1,516번 20분 → 학교 6곳씩 함께
        rows, x = [], a
        while x <= b:
            y = min(b, x + datetime.timedelta(13))
            rows += neis(s["code"], x.strftime("%Y%m%d"), y.strftime("%Y%m%d"), calls)
            x = y + datetime.timedelta(1)
        return rows

    with concurrent.futures.ThreadPoolExecutor(6) as ex:
        futs = {ex.submit(one, s): s for s in near}
    for fu, s in futs.items():
        try:
            rows = fu.result()
            ok += 1
            for r in rows:
                k = next((f for f in FAMILY if f in str(r.get("EVENT_NM") or "")), None)
                if not k:
                    continue
                d = "%s-%s-%s" % (r["AA_YMD"][:4], r["AA_YMD"][4:6], r["AA_YMD"][6:])
                e = {"k": k, "n": s["n"], "full": s["full"], "lv": s.get("lv")}
                for f in ("st", "km", "area"):
                    if s.get(f) is not None:
                        e[f] = s[f]
                if not any(x2["full"] == e["full"] and x2["k"] == k for x2 in got.get(d, [])):
                    got.setdefault(d, []).append(e)
        except Exception as ex:
            print("  못 읽음: %s (%s)" % (s["full"], ex))
    print("학사일정: 3km 안 %d곳 중 %d곳 읽음 · 나이스 %d번 · %d초 · 가족 행사 날 %d일" % (len(near), ok, calls[0], time.time() - t0, len(got)))
    if check:
        mism, ref = [], json.load(open(check, encoding="utf-8"))
        for full, dref in ref.items():
            if not any(x["full"] == full for x in near):
                continue
            mine = sorted(d for d, es in got.items() if any(x["full"] == full and x["k"] == "졸업식" for x in es))
            if dref and dref not in mine:
                mism.append("%s 엑셀 %s · 나이스 %s" % (full, dref, ",".join(mine) or "없음"))
        print("엑셀 대조: 3km 안 학교 졸업식 %d곳 중 다름 %d" % (sum(1 for f in ref if any(x["full"] == f for x in near) and ref[f]), len(mism)))
        for m in mism:
            print("  " + m)
    if ok < 0.8 * len(near):
        print("읽은 학교가 80%% 미만(%d/%d)이라 schoolEv 를 바꾸지 않음" % (ok, len(near)))
        return False
    A, B = a.isoformat(), b.isoformat()
    days = {}
    for d, es in (cur.get("days") or {}).items():  # 읽은 기간 밖(지난 날)과 3km 밖 학교의 기록은 그대로
        keep = [e for e in es if not (A <= d <= B and any(e.get("full") == s["full"] for s in near))]
        if keep:
            days[d] = keep
    for d, es in got.items():
        days.setdefault(d, [])
        days[d] = [e for e in days[d] if not any(e.get("full") == x["full"] and e.get("k", "졸업식") == x["k"] for x in es)] + es
    for d in days:
        days[d].sort(key=lambda e: (e.get("km") if e.get("km") is not None else 99))
    val = dict(cur, days=dict(sorted(days.items())), autoAt=int(time.time() * 1000), at=int(time.time() * 1000), auto="NEIS 학사일정 (매주 자동, 3km 안 학교)", **{"from": min(days) if days else A, "to": max(days) if days else B})
    if dry:
        print("(--dry: schoolEv 안 씀)")
        return True
    post({"action": "set", "key": "schoolEv", "value": val})
    return True


SKIP = re.compile(r"안내|대관|기프트|상품권|총정리|교환권|등록|채용")


def classify(t):
    if re.search(r"전\s*메뉴|모든\s*메뉴", t) and re.search(r"\d+\s*%", t):
        return "전체할인"
    if re.search(r"FREE|무료|0원|증정", t, re.I):
        return "증정"
    if re.search(r"런치", t):
        return "런치"
    if re.search(r"\d+\s*%|할인", t):
        return "할인"
    return "정보"


def short(t):
    t = re.sub(r"[^\w\s%,.~()·+\-/&]", " ", t)  # 이모지·기호
    t = re.sub(r"\s+", " ", t).strip()
    return t if len(t) <= 22 else t[:21] + "…"


def promos_refresh(data, today, dry):
    cur = data.get("promoEv") or {}
    page = fetch(EVENT_URL)
    found = []
    for m in re.finditer(r'<h2 class="tit">\s*(.*?)</h2>\s*<p class="date">\s*(\d{4}-\d\d-\d\d)\s*~\s*(\d{4}-\d\d-\d\d)\s*</p>\s*<a[^>]*eventSeq=(\d+)', page, re.S):
        title = html.unescape(re.sub(r"<[^>]+>", "", m.group(1))).strip()
        if SKIP.search(title):
            continue
        found.append({"seq": m.group(4), "title": title, "from": m.group(2), "to": m.group(3)})
    if not found and "eventSeq=" not in page:
        raise RuntimeError("이벤트 목록 모양이 바뀜(eventSeq 없음)")
    items = list(cur.get("items") or [])
    bySeq = {str(i.get("seq")): i for i in items if i.get("seq")}
    added = changed = 0
    for f in found:
        old = bySeq.get(f["seq"])
        if old:  # 사람이 붙인 이름·메모는 두고 기간·제목만 새로
            if (old.get("from"), old.get("to"), old.get("title")) != (f["from"], f["to"], f["title"]):
                old.update({"from": f["from"], "to": f["to"], "title": f["title"]}); changed += 1
            continue
        items.append({"from": f["from"], "to": f["to"], "n": short(f["title"]), "title": f["title"], "k": classify(f["title"]), "src": "site", "seq": f["seq"]}); added += 1
    print("프로모션: 공식 목록 %d개 (새로 %d · 기간 바뀜 %d)" % (len(found), added, changed))
    val = dict(cur, items=items, siteAt=int(time.time() * 1000), at=int(time.time() * 1000), site=EVENT_URL)
    if dry:
        print("(--dry: promoEv 안 씀)")
        return True
    post({"action": "set", "key": "promoEv", "value": val})
    return True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry", action="store_true")
    ap.add_argument("--force", action="store_true", help="학사일정을 일주일이 안 됐어도 다시 읽음")
    ap.add_argument("--only", choices=["schools", "promos"])
    ap.add_argument("--check", help="학교 정식 이름 → 엑셀 졸업식 날짜 json (나이스와 대조)")
    a = ap.parse_args()
    d = get()["data"]
    rows = ((d.get("master.order") or {}).get("rows")) or []
    if len(rows) < 50 or len(d.get("forecast") or {}) < 30 or len(d) < 30:
        print("시트 비정상 → 아무것도 쓰지 않음")
        return 3
    today = datetime.datetime.now(KST).date()
    bad = False
    if a.only in (None, "promos"):
        try:
            promos_refresh(d, today, a.dry)
        except Exception as e:
            print("프로모션 못 읽음: %s" % e); bad = True
    if a.only in (None, "schools"):
        try:
            if schools_refresh(d, today, a.force, a.dry, a.check) is False:
                bad = True
        except Exception as e:
            print("학사일정 못 읽음: %s" % e); bad = True
    return 4 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
