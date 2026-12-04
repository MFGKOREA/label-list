#!/usr/bin/env python3
# collect.py 시험: 가짜 시트 서버 + 가짜 PC로 상황별 끝 코드·요청 모양을 확인 (실제 시트·GW에 닿지 않음)
# 사용: python3 order-src/auto/test_collect.py
import datetime, json, os, subprocess, sys, tempfile, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

HERE = os.path.dirname(os.path.abspath(__file__))
KST = datetime.timezone(datetime.timedelta(hours=9))
ms = lambda s: int(datetime.datetime.fromisoformat(s).replace(tzinfo=KST).timestamp() * 1000)


def base(now, miss_g=(), miss_m=(), pc_ago=60, scout=True, **over):
    T = datetime.datetime.fromtimestamp(now / 1000, KST).date()
    days = [(T - datetime.timedelta(days=i)).isoformat() for i in range(1, 60)]
    d = {"master.order": {"rows": [[i] for i in range(120)]}, "forecast": {x: {"fc": "100", "act": "" if x in miss_g else "90"} for x in days}}
    for x in days[:40]:
        if x not in miss_m:
            d["menuDay." + x] = {"at": 1, "rows": [{"m": "a", "q": 1}]}
    for i in range(30):
        d["pad%d" % i] = 1
    d["misAgent"] = {"at": now - pc_ago * 1000, "mode": "ondemand", "ver": "1.7.0"}
    d["misPush"] = {"date": T.isoformat(), "status": "done", "at": now - 3600e3}
    if scout:
        d["gwScout"] = {"at": 1, "menus": []}
    d.update(over)
    return d


class Sheet:
    def __init__(self, data, pc):
        self.d, self.pc, self.posts, self.lock = data, pc, [], threading.Lock()


def serve(sheet):
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def out(self, o):
            b = json.dumps(o).encode()
            self.send_response(200); self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)

        def do_GET(self):
            q = parse_qs(urlparse(self.path).query)
            with sheet.lock:
                if "status" in q:
                    self.out({"ok": True, "status": {k: sheet.d.get(k) for k in ("salesPush", "misPush", "misAgent")}})
                else:
                    self.out({"ok": True, "data": sheet.d})

        def do_POST(self):
            b = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            with sheet.lock:
                sheet.posts.append(json.loads(json.dumps(b)))  # 가짜 PC가 고치기 전 모양을 남김
                if b["action"] == "set":
                    sheet.d[b["key"]] = b["value"]
            if b["key"] == "salesPush" and sheet.pc:
                threading.Thread(target=sheet.pc, args=(sheet, b["value"]), daemon=True).start()
            self.out({"ok": True, "data": {}})

    s = ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


# PC가 집어 갔다가 멈췄을 때 남기는 글(실제 collectLog 11/17~11/29와 확장 login.js·bg.js 글 그대로) → (글, 걸린 ms)
STOP = {
    "tab": ("PC가 5초 만에 멈춤 · 멈춘 곳: GW 탭이 닫힘", 5000),
    "closed2": ("PC가 12초 만에 멈춤 · 멈춘 곳: 자동 창이 닫힘 (다시 열어도 닫힘) · 다시 눌러 주세요", 12000),  # 확장 1.17.11: 스스로 한 번 다시 열어 본 뒤
    "net": ("PC가 46초 만에 멈춤 · 멈춘 곳: GW에 연결 안 됨 (매장 인터넷 확인 · 2번 다시 불러옴)", 46000),
    "rest_old": ("PC가 0초 만에 멈춤 · 멈춘 곳: GW 로그인 2번 실패 · 30분 쉬고 다시 (비밀번호 확인)", 300),  # 확장 1.17.10까지의 글
    "rest_new": ("PC가 0초 만에 멈춤 · 멈춘 곳: GW 로그인 2번 실패 · 23분 쉬고 다시 (아이디·비밀번호 확인 · 계정 잠김 방지)", 300),  # 1.17.11부터
}


# 가짜 PC: 요청을 받아 0.6초 뒤 끝냄(빈 날을 채움). mode: ok | error | login(로그인 풀림 오류) | ignore_first | never | closed(휴무: 끝났지만 그날은 비어 있음)
def pc(mode):
    seen = []

    def run(sheet, req):
        seen.append(req)
        if mode == "never" or (mode == "ignore_first" and len(seen) == 1):
            return
        time.sleep(0.6)
        if mode == "closed_always" or (mode == "closed_first" and len(seen) == 1) or mode in STOP:  # 12/1: PC가 집어 갔다가 몇 초 만에 탭이 닫혀 멈춤 · 12/3: 다른 멈춘 글도(STOP)
            txt, took = STOP.get(mode, STOP["tab"])
            with sheet.lock:
                p = sheet.d["salesPush"]
                if p["id"] == req["id"]:
                    p.update(status="error", startAt=p["at"] + 100, doneAt=p["at"] + took, text=txt)
            return
        m0 = "ok" if mode == "closed_first" else mode
        with sheet.lock:
            p = sheet.d["salesPush"]
            if p["id"] != req["id"]:
                return
            kinds = [p.get("kind") or "gross"] + list((p.get("also") or {}).keys())
            t = p["at"] + 600
            p.setdefault("parts", {})
            for k in kinds:
                rng = p if (p.get("kind") or "gross") == k else p["also"][k]
                p["parts"][k] = {"status": "error" if m0 in ("error", "login") else "done", "doneAt": t, "text": "GW 로그인이 풀려 MIS를 못 열었어요" if m0 == "login" else "가짜"}
                if m0 in ("ok", "ignore_first") and k == "scout":
                    sheet.d["gwScout"] = {"at": t, "menus": [{"d": 0, "t": "가"}]}
                elif m0 in ("ok", "ignore_first") and k == "linecheck":
                    sheet.d["lineCheck." + rng["to"]] = {"at": t, "phase": "full", "status": {"FOH 런치": "O"}}
                elif m0 in ("ok", "ignore_first"):
                    x = rng["from"]
                    while x <= rng["to"]:
                        if k == "gross":
                            sheet.d["forecast"].setdefault(x, {})["act"] = "88"
                        elif k == "menu":
                            sheet.d.setdefault("menuDay." + x, {"at": t, "rows": [{"m": "a", "q": 1}]})
                        x = (datetime.date.fromisoformat(x) + datetime.timedelta(days=1)).isoformat()
            p.update(status="error" if m0 in ("error", "login") else "done", doneAt=t, text="GW 로그인이 풀려 MIS를 못 열었어요" if m0 == "login" else "가짜", startAt=p["at"] + 100)

    return run


def case(name, now_s, data_kw, mode, want_code, check=None, extra=(), log=None, logx=None, plan=None):
    # log: 마지막 수집 기록 (r, why) 기대값. "none" = 기록을 쓰면 안 됨 · logx: 마지막 기록 한 줄을 더 들여다봄(cause·ext 등)
    now = ms(now_s)
    sheet = Sheet(base(now, **data_kw), pc(mode) if mode else None)
    srv = serve(sheet)
    with tempfile.TemporaryDirectory() as bk:
        r = subprocess.run([sys.executable, os.path.join(HERE, "collect.py"), "--now", now_s, "--poll", "0.3", "--resend", "1.5", "--wait", "5", "--backup", bk, *extra],
                           env=dict(os.environ, ORDER_API_TEST="http://127.0.0.1:%d/x" % srv.server_address[1], ORDER_PLAN_TEST=plan or '[{"id":"scout-1","kind":"scout","key":"gwScout","label":"MIS 메뉴 살펴보기"}]'), capture_output=True, text=True)
    srv.shutdown()
    reqs = [p["value"] for p in sheet.posts if p.get("key") == "salesPush"]
    bad = [p for p in sheet.posts if p.get("key") not in ("salesPush", "collectLog") or p.get("action") != "set"]
    logs = [p["value"] for p in sheet.posts if p.get("key") == "collectLog"]
    last = logs[-1][-1] if logs and logs[-1] else None
    log_ok = (not logs) if log == "none" else (log is None or (last is not None and (last.get("r"), last.get("why")) == log and len(logs[-1]) <= 60))
    log_ok = log_ok and (logx is None or (last is not None and bool(logx(last))))
    ok = r.returncode == want_code and not bad and log_ok and (check is None or check(reqs, r.stdout))
    print(("통과  " if ok else "실패  ") + name + ("" if ok else "\n   code=%s posts=%s log=%s\n   %s" % (r.returncode, json.dumps(reqs, ensure_ascii=False)[:400], json.dumps(last, ensure_ascii=False), (r.stdout + r.stderr).strip().replace("\n", "\n   "))))
    return ok


CLOSE_PLAN = '[{"id":"scout-1","kind":"scout","key":"gwScout","label":"MIS 메뉴 살펴보기"},{"id":"close-1","kind":"close","at":"21:10","verify":1}]'
EXT = json.load(open(os.path.join(HERE, "..", "..", "gw-agent", "manifest.json"), encoding="utf-8"))["version"]  # 저장소의 확장 판


def main():
    N = "2026-11-13T10:23"  # 금요일. 어제 = 11/12(목), 그 주 월요일 = 11/9
    Y = "2026-11-12"
    done_today = lambda **k: {"salesPush": dict({"id": 1, "at": ms("2026-11-13T09:00"), "status": "done", "from": "2026-11-09", "to": Y, "doneAt": ms("2026-11-13T09:01")}, **k)}
    R = [
        case("A 받을 것 없음 → 쓰지 않음(기록만 fresh)", N, {}, None, 0, lambda q, o: not q, log=("fresh", "fresh")),
        case("B 어제 매출·메뉴 없음 + PC 켜짐 → 한 번 요청해 받음", N, {"miss_g": [Y], "miss_m": [Y]}, "ok", 0,
             lambda q, o: len(q) == 1 and q[0]["from"] == "2026-11-09" and q[0]["to"] == Y and q[0]["status"] == "pending" and q[0]["also"]["menu"]["from"] == Y and "kind" not in q[0] and q[0]["src"] == "auto", log=("ok", "ok")),
        case("C PC 꺼짐 → 요청 안 함(기록 pc_off)", N, {"miss_g": [Y], "pc_ago": 3600}, "ok", 2, lambda q, o: not q, log=("skip", "pc_off")),
        case("D 시트가 빔 → 아무것도 안 씀(기록도 안 씀)", N, {"miss_g": [Y], "forecast": {}}, "ok", 3, lambda q, o: not q, log="none"),
        case("E PC가 첫 요청을 놓침 → 한 번 다시 보내 받음", N, {"miss_g": [Y]}, "ignore_first", 0, lambda q, o: len(q) == 2 and q[1].get("re") == 1 and q[1]["id"] != q[0]["id"]),
        case("F PC가 끝내 안 받음 → 두 번까지만 보내고 못 받음으로 끝(기록 no_reply)", N, {"miss_g": [Y]}, "never", 4, lambda q, o: len(q) == 2, log=("fail", "no_reply")),
        case("G 오늘 이미 받아 봤는데 그날이 비어 있음(휴무) → 다시 안 함", N, dict({"miss_g": ["2026-11-10"]}, **done_today(parts={"gross": {"status": "done", "doneAt": ms("2026-11-13T09:01")}})), "ok", 0, lambda q, o: not q),
        case("G2 오늘 매출·메뉴를 같이 받아 봤고(기록에 also 없음) 메뉴 하루가 빔(휴무) → 다시 안 함", N, dict({"miss_m": ["2026-11-10"]}, **done_today(parts={"gross": {"status": "done", "doneAt": ms("2026-11-13T09:01")}, "menu": {"status": "done", "doneAt": ms("2026-11-13T09:02")}})), "ok", 0, lambda q, o: not q),
        case("G3 어제 밤에 받은 기록(오늘 05시 전)은 오늘 받은 걸로 안 침 → 새로 요청", N, dict({"miss_g": [Y]}, salesPush={"id": 1, "at": ms("2026-11-12T22:00"), "status": "done", "from": "2026-11-09", "to": "2026-11-11", "doneAt": ms("2026-11-12T22:01"), "parts": {"gross": {"status": "done", "doneAt": ms("2026-11-12T22:01")}}}), "ok", 0, lambda q, o: len(q) == 1),
        case("H2 14:40도 발주 시간대 → 미룸", "2026-11-13T14:40", {"miss_g": [Y]}, "ok", 2, lambda q, o: not q),
        case("H3 15:23은 요청", "2026-11-13T15:23", {"miss_g": [Y]}, "ok", 0, lambda q, o: len(q) == 1),
        case("H 발주 시간대(13:00) → 미룸(기록 ordertime)", "2026-11-13T13:00", {"miss_g": [Y]}, "ok", 2, lambda q, o: not q, log=("skip", "ordertime")),
        case("I 다른 매출 요청이 도는 중 → 덮지 않음", N, {"miss_g": [Y], "salesPush": {"id": 5, "at": ms(N) - 60e3, "status": "running", "startAt": ms(N) - 50e3}}, "ok", 2, lambda q, o: not q, log=("skip", "busy")),
        case("J 발주 전송 중 → 미룸", N, {"miss_g": [Y], "misPush": {"date": "2026-11-13", "status": "pending", "at": ms(N) - 30e3}}, "ok", 2, lambda q, o: not q, log=("skip", "ordering")),
        case("K3 PC가 집어 갔다가 몇 초 만에 탭이 닫혀 멈춤 → 쉬었다 한 번 다시 요청해 받음(기록 ok)", N, {"miss_g": [Y]}, "closed_first", 0, lambda q, o: len(q) == 2 and q[1].get("re") == 2 and "다시 요청" in o, extra=("--retry-wait", "0.3"), log=("ok", "ok")),
        case("K4 다시 요청해도 또 탭이 닫힘 → 두 번까지만, 못 받음(기록 no_reply)", N, {"miss_g": [Y]}, "closed_always", 4, lambda q, o: len(q) == 2, extra=("--retry-wait", "0.3"), log=("fail", "no_reply")),
        case("K PC가 오류로 끝냄 → 못 받음(기록 other)", N, {"miss_g": [Y]}, "error", 4, lambda q, o: len(q) == 1, log=("fail", "other")),
        case("K2 로그인이 풀려 못 받음 → 기록 login(사람이 봐야 함)", N, {"miss_g": [Y]}, "login", 4, lambda q, o: len(q) == 1 and "로그인 풀림" in o, log=("fail", "login")),
        case("K3 기록이 이미 60개 → 60개로 유지, 맨 끝이 새 기록", N, {"collectLog": [{"t": "2026-11-01 10:23", "r": "ok", "why": "ok"}] * 60}, None, 0, lambda q, o: not q, log=("fresh", "fresh")),
        case("L 메뉴만 빔 → 메뉴 요청만", N, {"miss_m": ["2026-11-11", Y]}, "ok", 0, lambda q, o: len(q) == 1 and q[0].get("kind") == "menu" and q[0]["from"] == "2026-11-11" and "also" not in q[0]),
        case("M 지난주 일요일 매출이 빔 → 그날부터 요청", N, {"miss_g": ["2026-11-08", Y]}, "ok", 0, lambda q, o: q and q[0]["from"] == "2026-11-08"),
        case("N 휴무로 끝남(받았지만 그날은 빈 채) → 성공으로 봄", N, {"miss_g": [Y]}, "closed", 0, lambda q, o: len(q) == 1),
        case("O 오늘 받은 다른 버튼의 ✓는 들고 감", N, dict({"miss_m": [Y]}, **done_today(parts={"gross": {"status": "done", "doneAt": ms("2026-11-13T09:01"), "text": "g"}})), "ok", 0,
             lambda q, o: len(q) == 1 and q[0]["parts"]["gross"]["text"] == "g" and q[0]["kind"] == "menu"),
        # 1.18.0 마감 수집: 밤에 읽은 어제(closeDay, 아직 안 견줌) → 아침에 Gross를 한 번 더 (gw-agent/auto.js V1~V4와 같은 상황)
        case("V1 어제를 밤에 받아 둠(아직 안 견줌) + 계획에 마감 수집 → 아침에 어제까지 Gross 다시 요청", N, {"closeDay": {"day": Y, "gross": 90, "ok": 0}}, "ok", 0,
             lambda q, o: len(q) == 1 and q[0]["to"] == Y and "kind" not in q[0] and "menu" not in (q[0].get("also") or {}) and "밤에 받은" in o, plan=CLOSE_PLAN, log=("ok", "ok")),
        case("V2 이미 견줌(ok 1) → 요청 없음", N, {"closeDay": {"day": Y, "gross": 90, "ok": 1}}, None, 0, lambda q, o: not q, plan=CLOSE_PLAN, log=("fresh", "fresh")),
        case("V3 계획에 verify 0 → 견주지 않음", N, {"closeDay": {"day": Y, "gross": 90, "ok": 0}}, None, 0, lambda q, o: not q, plan='[{"kind":"scout","key":"gwScout"},{"kind":"close","verify":0}]'),
        case("V4 계획에 마감 수집이 없음 → 예전과 같음(요청 없음)", N, {"closeDay": {"day": Y, "gross": 90, "ok": 0}}, None, 0, lambda q, o: not q),
        case("V5 close 항목은 할 일로 안 집음(key 없음) → 받을 것 없으면 요청 없음", N, {}, None, 0, lambda q, o: not q, plan=CLOSE_PLAN, log=("fresh", "fresh")),
        case("S1 계획: MIS 메뉴 살펴보기가 아직 없음 → 그것만 요청해 받음", N, {"scout": False}, "ok", 0, lambda q, o: len(q) == 1 and q[0].get("kind") == "scout" and "from" not in q[0] and "also" not in q[0]),
        case("S2 계획 + 어제 매출 → 매출이 먼저, 살펴보기는 덧붙임", N, {"scout": False, "miss_g": [Y]}, "ok", 0, lambda q, o: len(q) == 1 and "kind" not in q[0] and "scout" in q[0]["also"] and "menu" not in q[0]["also"]),
        case("S3 살펴보기를 오늘 해 봤는데 실패 → 오늘은 다시 안 함", N, dict({"scout": False}, **done_today(parts={"scout": {"status": "error", "doneAt": ms("2026-11-13T09:05")}})), "ok", 0, lambda q, o: not q),
        case("S4 살펴보기만 요청했는데 PC가 오류 → 못 받음", N, {"scout": False}, "error", 4, lambda q, o: len(q) == 1),
        case("T1 15:23 오늘 주문현황을 안 읽음 → 오늘까지 읽어 달라고 요청", "2026-11-13T15:23", {}, "ok", 0, lambda q, o: len(q) == 1 and q[0].get("kind") == "orders" and q[0]["to"] == "2026-11-13" and q[0]["from"] == "2026-11-11"),
        case("T2 15:23 오늘 15시 뒤에 이미 읽음 → 안 함", "2026-11-13T15:23", {"misOrderScan": {"at": ms("2026-11-13T15:05"), "to": "2026-11-13"}}, None, 0, lambda q, o: not q),
        case("T3 10:23(오전)엔 오늘 주문현황을 안 읽음", N, {}, None, 0, lambda q, o: not q),
        case("T4 15:23 오늘 읽어 봤는데 실패 → 오늘은 다시 안 함", "2026-11-13T15:23", {"salesPush": {"id": 1, "at": ms("2026-11-13T15:00"), "status": "error", "kind": "orders", "doneAt": ms("2026-11-13T15:02")}}, None, 0, lambda q, o: not q),
        case("T5 15:23 어제 매출도 빔 → 매출이 먼저, 오늘 주문현황은 덧붙임", "2026-11-13T15:23", {"miss_g": [Y]}, "ok", 0, lambda q, o: len(q) == 1 and "kind" not in q[0] and q[0]["also"]["orders"]["to"] == "2026-11-13"),
        case("P --dry → 쓰지 않음(기록도)", N, {"miss_g": [Y]}, "ok", 0, lambda q, o: not q and "요청" in o, extra=["--dry"], log="none"),
        # ---- 12/3 되돌려 보기(collectLog 11/16~12/3 25번 중 못 받음 12): 원인을 더 잘게 적고(cause), 다시 요청할 것·말 것을 가림 ----
        case("U1 탭이 닫혀 못 받음 → 기록에 cause closed (why는 앱이 아는 no_reply 그대로)", N, {"miss_g": [Y]}, "closed_always", 4, lambda q, o: len(q) == 2, extra=("--retry-wait", "0.3"), log=("fail", "no_reply"), logx=lambda e: e.get("cause") == "closed"),
        case("U2 GW에 연결 안 됨(11/17·11/18 네 번) → 한 번 다시 요청, 그래도 안 되면 cause net", N, {"miss_g": [Y]}, "net", 4, lambda q, o: len(q) == 2 and q[1].get("re") == 2, extra=("--retry-wait", "0.3"), log=("fail", "no_reply"), logx=lambda e: e.get("cause") == "net"),
        case("U3 PC가 끝내 안 집어 감 → cause nopick", N, {"miss_g": [Y]}, "never", 4, lambda q, o: len(q) == 2, log=("fail", "no_reply"), logx=lambda e: e.get("cause") == "nopick"),
        case("U4 확장이 이미 한 번 다시 열어 봤는데 또 닫힘 → 창을 더 띄우지 않음(다시 요청 안 함)", N, {"miss_g": [Y]}, "closed2", 4, lambda q, o: len(q) == 1 and "다시 요청" not in o, extra=("--retry-wait", "0.3"), log=("fail", "no_reply"), logx=lambda e: e.get("cause") == "closed"),
        case("U5 예전 확장(1.17.7) + 방금(10분 전) 받아 온 것이 있는데 '로그인 2번 실패' → 비밀번호 문제가 아님: 미룸(기록 busy · cause login_rest), 사람 부르지 않음", N,
             {"miss_g": [Y], "misAgent": {"at": ms(N) - 60e3, "mode": "ondemand", "ver": "1.17.7"}, "salesPush": {"id": 1, "at": ms(N) - 11 * 60e3, "status": "done", "kind": "ledger", "doneAt": ms(N) - 10 * 60e3, "parts": {"ledger": {"status": "done", "doneAt": ms(N) - 10 * 60e3}}}},
             "rest_old", 2, lambda q, o: len(q) == 1 and "로그인 풀림" not in o and "쉬는 중" in o, log=("skip", "busy"), logx=lambda e: e.get("cause") == "login_rest"),
        case("U6 예전 확장인데 최근 30분 안에 받아 온 것이 없음 → 로그인 문제로 봄(기록 login · cause login_limit)", N, {"miss_g": [Y], "misAgent": {"at": ms(N) - 60e3, "mode": "ondemand", "ver": "1.17.7"}}, "rest_old", 4,
             lambda q, o: len(q) == 1 and "로그인 풀림" in o, log=("fail", "login"), logx=lambda e: e.get("cause") == "login_limit"),
        case("U7 새 확장(1.17.11: 성공한 로그인은 안 셈)의 '로그인 2번 실패'는 방금 받아 온 것이 있어도 로그인 문제(기록 login)", N,
             {"miss_g": [Y], "misAgent": {"at": ms(N) - 60e3, "mode": "ondemand", "ver": "1.17.11"}, "salesPush": {"id": 1, "at": ms(N) - 11 * 60e3, "status": "done", "kind": "ledger", "doneAt": ms(N) - 10 * 60e3, "parts": {"ledger": {"status": "done", "doneAt": ms(N) - 10 * 60e3}}}},
             "rest_new", 4, lambda q, o: len(q) == 1 and "로그인 풀림" in o, log=("fail", "login"), logx=lambda e: e.get("cause") == "login_limit"),
        case("U8 매장 PC 확장이 저장소 판보다 낮음(1.17.7 < %s) → 결과 글과 기록(ext)에 남김" % EXT, N, {"miss_g": [Y], "misAgent": {"at": ms(N) - 60e3, "mode": "ondemand", "ver": "1.17.7"}}, "ok", 0,
             lambda q, o: len(q) == 1 and ("1.17.7 < " + EXT) in o, log=("ok", "ok"), logx=lambda e: e.get("ext") == "1.17.7"),
        case("U9 확장이 저장소 판과 같으면 ext를 적지 않음", N, {"miss_g": [Y], "misAgent": {"at": ms(N) - 60e3, "mode": "ondemand", "ver": EXT}}, "ok", 0, lambda q, o: len(q) == 1 and (" < " + EXT) not in o, log=("ok", "ok"), logx=lambda e: "ext" not in e),
        # ---- --linecheck (12/3): 상시 수집이 꺼져 있어도(11/28~12/3 lineCheck 기록 없음) 하루 한 번 라인체크를 받게. 앱 [지금 확인]과 같은 요청. 수집 기록은 안 건드림 ----
        case("V1 --linecheck 20:10 오늘 기록 없음 → 라인체크 요청(kind linecheck · to 오늘)해 받음, 다른 버튼의 ✓는 들고 감, 수집 기록은 안 씀", "2026-11-13T20:10",
             done_today(parts={"gross": {"status": "done", "doneAt": ms("2026-11-13T15:25"), "text": "g"}}), "ok", 0,
             lambda q, o: len(q) == 1 and q[0].get("kind") == "linecheck" and q[0]["to"] == "2026-11-13" and q[0]["status"] == "pending" and q[0]["src"] == "auto" and "from" not in q[0] and "also" not in q[0] and q[0]["parts"]["gross"]["text"] == "g", extra=["--linecheck"], log="none"),
        case("V2 --linecheck 19:50(마지막 확인 시각 20:00 전) → 요청 안 함", "2026-11-13T19:50", {}, "ok", 0, lambda q, o: not q, extra=["--linecheck"], log="none"),
        case("V3 --linecheck 오늘 마지막 확인이 이미 있음 → 요청 안 함", "2026-11-13T20:10", {"lineCheck.2026-11-13": {"at": ms("2026-11-13T20:01"), "phase": "full", "status": {}}}, "ok", 0, lambda q, o: not q, extra=["--linecheck"], log="none"),
        case("V4 --linecheck 오늘 런치 확인만 있음 → 마지막 확인을 요청", "2026-11-13T20:10", {"lineCheck.2026-11-13": {"at": ms("2026-11-13T15:30"), "phase": "lunch", "status": {}}}, "ok", 0, lambda q, o: len(q) == 1 and q[0].get("kind") == "linecheck", extra=["--linecheck"], log="none"),
        case("V5 --linecheck 설정 시각이 21:00이면 20:10엔 요청 안 함", "2026-11-13T20:10", {"lineCheckCfg": {"time": "21:00"}}, "ok", 0, lambda q, o: not q, extra=["--linecheck"], log="none"),
        case("V6 --linecheck 알림을 꺼 둠(on 0) → 창을 띄우지 않음", "2026-11-13T20:10", {"lineCheckCfg": {"on": 0}}, "ok", 0, lambda q, o: not q, extra=["--linecheck"], log="none"),
        case("V7 --linecheck 일요일 쉬기를 켠 일요일 → 요청 안 함", "2026-11-15T20:10", {"lineCheckCfg": {"skipSun": 1}}, "ok", 0, lambda q, o: not q, extra=["--linecheck"], log="none"),
        case("V8 --linecheck 일요일 쉬기를 안 켰으면 일요일도 요청(수원은 일요일 영업)", "2026-11-15T20:10", {}, "ok", 0, lambda q, o: len(q) == 1 and q[0]["to"] == "2026-11-15", extra=["--linecheck"], log="none"),
        case("V9 --linecheck PC 꺼짐 → 요청 안 함(끝 코드 2)", "2026-11-13T20:10", {"pc_ago": 3600}, "ok", 2, lambda q, o: not q and "꺼져" in o, extra=["--linecheck"], log="none"),
        case("V10 --linecheck 다른 매출 요청이 도는 중 → 덮지 않음", "2026-11-13T20:10", {"salesPush": {"id": 5, "at": ms("2026-11-13T20:09"), "status": "running", "startAt": ms("2026-11-13T20:09")}}, "ok", 2, lambda q, o: not q and "도는 중" in o, extra=["--linecheck"], log="none"),
        case("V11 --linecheck 오늘 마지막 확인 시각 뒤에 해 봤는데 실패 → 오늘은 다시 안 함", "2026-11-13T20:40", done_today(parts={"linecheck": {"status": "error", "doneAt": ms("2026-11-13T20:12"), "text": "LineCheck현황 메뉴를 못 열었어요"}}), "ok", 0, lambda q, o: not q, extra=["--linecheck"], log="none"),
        case("V12 --linecheck '런치 먼저 확인' 15:00을 켰으면 15:23에도 요청", "2026-11-13T15:23", {"lineCheckCfg": {"lunch": "15:00"}}, "ok", 0, lambda q, o: len(q) == 1 and q[0].get("kind") == "linecheck", extra=["--linecheck"], log="none"),
        case("V13 --linecheck PC가 오류로 끝냄 → 못 받음(끝 코드 4)", "2026-11-13T20:10", {}, "error", 4, lambda q, o: len(q) == 1, extra=["--linecheck"], log="none"),
        case("V14 --linecheck --dry → 쓰지 않음", "2026-11-13T20:10", {}, "ok", 0, lambda q, o: not q and "요청" in o, extra=["--linecheck", "--dry"], log="none"),
        case("V15 --linecheck 없이 20:10 → 예전 그대로(라인체크 요청 없음)", "2026-11-13T20:10", {"misOrderScan": {"at": ms("2026-11-13T15:25"), "to": "2026-11-13"}}, "ok", 0, lambda q, o: not q),
    ]
    print("%d/%d 통과" % (sum(R), len(R)))
    return 0 if all(R) else 1


if __name__ == "__main__":
    sys.exit(main())
