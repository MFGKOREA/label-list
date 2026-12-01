#!/usr/bin/env python3
# calendar.py 시험: 가짜 시트 + 가짜 나이스(인증키 없이 5줄까지만) + 가짜 이벤트 목록 (실제 시트·나이스·홈페이지에 닿지 않음)
# 사용: python3 order-src/auto/test_calendar.py
import datetime, json, os, subprocess, sys, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from test_collect import Sheet, serve  # noqa: E402

TODAY = datetime.date.today()
iso = lambda d: d.isoformat()
ymd = lambda d: d.strftime("%Y%m%d")
G1 = TODAY + datetime.timedelta(20)  # 가까운초 졸업식 (같은 날 종업식·방학 줄도 있음 → 5줄 넘는 기간을 나눠 읽어야 찾음)
G2 = TODAY + datetime.timedelta(40)


def neis_rows(code):
    rows = []
    d = TODAY - datetime.timedelta(20)
    while d <= TODAY + datetime.timedelta(160):
        if d.weekday() == 5:
            rows.append({"AA_YMD": ymd(d), "EVENT_NM": "토요휴업일"})
        if code == "A" and G1 <= d <= G1 + datetime.timedelta(6):
            rows.append({"AA_YMD": ymd(d), "EVENT_NM": "겨울방학"})
        d += datetime.timedelta(1)
    if code == "A":
        rows += [{"AA_YMD": ymd(G1), "EVENT_NM": "종업식"}, {"AA_YMD": ymd(G1), "EVENT_NM": "졸업식"}]
    if code == "B":
        rows += [{"AA_YMD": ymd(G2), "EVENT_NM": "제54회 졸업식"}]
    return sorted(rows, key=lambda r: r["AA_YMD"])


def fake_web(mode):
    calls = {"neis": 0}

    class H(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def do_GET(self):
            u = urlparse(self.path)
            if u.path.startswith("/neis"):
                calls["neis"] += 1
                q = {k: v[0] for k, v in parse_qs(u.query).items()}
                if mode == "neis_down" and q["SD_SCHUL_CODE"] == "A":
                    self.send_response(500); self.end_headers(); return
                rs = [r for r in neis_rows(q["SD_SCHUL_CODE"]) if q["AA_FROM_YMD"] <= r["AA_YMD"] <= q["AA_TO_YMD"]]
                body = {"SchoolSchedule": [{"head": [{"list_total_count": len(rs)}, {"RESULT": {"CODE": "INFO-000"}}]}, {"row": rs[:5]}]} if rs else {"RESULT": {"CODE": "INFO-200", "MESSAGE": "해당하는 데이터가 없습니다."}}
                b = json.dumps(body).encode()
            else:
                items = [("🎊수능 끝🎊 이제 30% 할인‼️", "2026-11-19", "2026-12-06", "21085"), ("매드포갈릭 대관 안내", "2026-01-01", "2026-12-31", "18966"), ("주말엔 전 메뉴 40% 할인!", "2026-12-18", "2026-12-20", "99999")]
                b = "".join('<h2 class="tit">\n%s</h2>\n<p class="date">\n%s ~ %s</p>\n<a class="btn" href="/event/ingview?eventSeq=%s">자세히</a>' % x for x in items).encode() if mode != "page_changed" else b"<html>new layout</html>"
            self.send_response(200); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)

    s = ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s, calls


def sheet_data(**over):
    d = {"master.order": {"rows": [[i] for i in range(120)]}, "forecast": {iso(TODAY - datetime.timedelta(i)): {"fc": "1"} for i in range(40)}}
    for i in range(30):
        d["k%d" % i] = 1
    d["schoolEv"] = {"src": "엑셀", "schools": [
        {"n": "가까운초", "full": "가까운초등학교", "code": "A", "lv": "초", "st": 900, "km": 0.6},
        {"n": "중간중", "full": "중간중학교", "code": "B", "lv": "중", "km": 2.4},
        {"n": "먼초", "full": "먼초등학교", "code": "C", "lv": "초", "km": 5.2}],
        "days": {"2026-09-01": [{"k": "졸업식", "n": "옛초", "full": "옛초등학교", "km": 1}], iso(G1): [{"k": "졸업식", "n": "가까운초", "full": "가까운초등학교", "km": 0.6}], iso(TODAY + datetime.timedelta(60)): [{"k": "졸업식", "n": "먼초", "full": "먼초등학교", "km": 5.2}]}}
    d["promoEv"] = {"items": [{"from": "2026-11-19", "to": "2026-12-06", "n": "수능 30%", "who": "수험표", "seq": "21085"}, {"from": "2026-11-13", "to": "2026-11-15", "n": "블프 전 메뉴 40%"}]}
    d.update(over)
    return d


def run(name, mode, data, want, check, extra=()):
    sheet = Sheet(data, None)
    srv = serve(sheet)
    web, calls = fake_web(mode)
    p = web.server_address[1]
    r = subprocess.run([sys.executable, os.path.join(HERE, "calendar.py"), *extra], capture_output=True, text=True, timeout=120,
                       env=dict(os.environ, ORDER_API_TEST="http://127.0.0.1:%d/x" % srv.server_address[1], NEIS_TEST="http://127.0.0.1:%d/neis" % p, MFG_EVENT_TEST="http://127.0.0.1:%d/event" % p))
    srv.shutdown(); web.shutdown()
    posts = {x["key"]: x for x in sheet.posts}
    try:
        good = r.returncode == want and check(sheet.d, posts, r.stdout, calls)
    except Exception as e:
        good = False; r.stdout += "\n검사 오류 %s" % e
    print(("통과 " if good else "실패 ") + name)
    if not good:
        print("   끝 코드 %d (기대 %d)\n   %s" % (r.returncode, want, (r.stdout + r.stderr).strip().replace("\n", "\n   ")))
    return good


def main():
    days = lambda d: d["schoolEv"]["days"]
    res = [
        run("A 나이스: 5줄 넘는 기간을 나눠 읽어 졸업식을 찾음(같은 날 종업식·방학 줄 사이), 3km 안 학교만, 지난 날·먼 학교 기록은 그대로", "ok", sheet_data(), 0,
            lambda d, p, o, c: [e["n"] for e in days(d)[iso(G1)]] == ["가까운초"] and days(d)[iso(G2)][0]["n"] == "중간중" and days(d)[iso(G2)][0]["k"] == "졸업식"
            and "2026-09-01" in days(d) and iso(TODAY + datetime.timedelta(60)) in days(d) and not any(e["n"] == "먼초" for es in days(d).values() for e in es if es is not days(d).get(iso(TODAY + datetime.timedelta(60))))
            and d["schoolEv"]["autoAt"] > 0 and d["schoolEv"]["schools"][0]["code"] == "A" and c["neis"] > 20),
        run("B 이벤트 목록: 새 이벤트는 더하고(전 메뉴 40% → 전체할인), 안내·대관은 뺌, 같은 seq 는 사람이 붙인 이름을 둠, 사람이 넣은 다른 항목은 그대로", "ok", sheet_data(), 0,
            lambda d, p, o, c: [i["n"] for i in d["promoEv"]["items"]] == ["수능 30%", "블프 전 메뉴 40%", "주말엔 전 메뉴 40% 할인"] and d["promoEv"]["items"][2]["k"] == "전체할인"
            and d["promoEv"]["items"][2]["seq"] == "99999" and d["promoEv"]["items"][0]["title"].startswith("🎊") and d["promoEv"]["siteAt"] > 0),
        run("C 일주일 안에 읽었으면 학사일정은 건너뜀(프로모션만)", "ok", sheet_data(schoolEv=dict(sheet_data()["schoolEv"], autoAt=int(datetime.datetime.now().timestamp() * 1000) - 86400e3)), 0,
            lambda d, p, o, c: "schoolEv" not in p and "promoEv" in p and c["neis"] == 0 and "건너뜀" in o),
        run("D 나이스가 3km 안 2곳 중 1곳을 못 읽으면(80% 미만) schoolEv 를 안 바꿈 · 끝 코드 4", "neis_down", sheet_data(), 4,
            lambda d, p, o, c: "schoolEv" not in p and "80%" in o),
        run("E 이벤트 목록 모양이 바뀌면 promoEv 를 안 바꿈 · 끝 코드 4 (학사일정은 그대로 함)", "page_changed", sheet_data(), 4,
            lambda d, p, o, c: "promoEv" not in p and "schoolEv" in p),
        run("F 시트가 비정상이면 아무것도 안 씀 · 끝 코드 3", "ok", {"forecast": {}}, 3, lambda d, p, o, c: not p),
        run("G --dry 면 안 씀", "ok", sheet_data(), 0, lambda d, p, o, c: not p, extra=("--dry", "--force")),
    ]
    print("%d/%d 통과" % (sum(res), len(res)))
    return 0 if all(res) else 1


if __name__ == "__main__":
    sys.exit(main())
