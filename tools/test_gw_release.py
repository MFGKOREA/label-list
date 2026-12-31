#!/usr/bin/env python3
"""tools/gw_release.py 시험: 지어낸 스크립트를 담은 임시 git 저장소에서 새 판·어긋남·되돌리기를 하고, 가짜 Pages 서버에서 매장 PC 처럼 지문을 견줘 받아 본다.
사용: python3 tools/test_gw_release.py"""
import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
R = []


def ok(name, cond, more=""):
    R.append(bool(cond))
    print(("✓ " if cond else "✗ ") + name + ("" if cond else "\n    " + str(more)[:700]))


def main():
    tmp = Path(tempfile.mkdtemp())
    d = tmp / "repo"
    (d / "tools").mkdir(parents=True)
    (d / "order-src/gw/core").mkdir(parents=True)
    for f in ("gw_release.py", "gw_core.py"):
        shutil.copy(HERE / f, d / "tools" / f)
    (d / "order-src/gw/core/00_base.js").write_text("const ONE = 1;\n", encoding="utf-8")
    git = lambda *a: subprocess.run(["git", "-C", str(d), "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", *a], capture_output=True, text=True)
    git("init", "-q")
    put = lambda f, t: (d / f).write_text(t, encoding="utf-8")
    got = lambda f: (d / f).read_text(encoding="utf-8")
    rel = lambda: json.loads(got("gw-rel.json"))
    sha = lambda f: hashlib.sha256((d / f).read_bytes()).hexdigest()

    def run(*a, now="2026-12-31T10:00"):
        r = subprocess.run([sys.executable, str(d / "tools/gw_release.py"), "--now", now, *a], capture_output=True, text=True)
        return r.returncode, r.stdout + r.stderr

    def save(m):
        git("add", "-A")
        git("commit", "-qm", m)

    # ---- 2.0 앞: 스크립트에 GWV 가 없음
    for f in ("mis.js", "mis-agent.js", "mis-sales.js"):
        put(f, f"/* {f} 옛 판 */\n")
    put("gw-plan.json", '[{"id":"a","kind":"scout"}]\n')
    c, o = run("--check")
    ok("목록이 없으면 --check 는 끝값 1", c == 1 and "없거나" in o, o)
    c, o = run()
    ok("첫 목록: GWV 가 없어도 1.0.0 으로 만들어짐, 앞 판은 빔", c == 0 and rel()["v"] == "1.0.0" and rel()["prev"] == {} and rel()["files"] == {f: sha(f) for f in ("mis.js", "mis-agent.js", "mis-sales.js", "gw-plan.json")}, o)
    put("gw-plan.json", '[{"id":"a","kind":"scout","off":1}]\n')
    c, o = run()
    ok("첫 목록을 커밋하기 전에 또 고쳐도 1.0.0 그대로", c == 0 and rel()["v"] == "1.0.0" and rel()["prev"] == {} and run("--check")[0] == 0, o)
    save("1.0.0")
    first = {f: got(f) for f in ("mis.js", "mis-agent.js", "mis-sales.js", "gw-plan.json")}

    # ---- 2.0: 스크립트가 GWV 를 달고 들어옴
    for f in ("mis.js", "mis-agent.js", "mis-sales.js"):
        put(f, f'/* {f} 새 판 */\nvar GWV = "2.0.0";\n/* <GW_CORE 00> x */\n/* </GW_CORE> */\n')
    c, o = run()
    ok("묶음을 안 넣은 채로는 판을 안 냄 (먼저 gw_core.py)", c == 1 and "gw_core.py" in o and rel()["v"] == "1.0.0", o)
    subprocess.run([sys.executable, str(d / "tools/gw_core.py")], capture_output=True)
    c, o = run("--check")
    ok("스크립트를 고치고 목록을 안 만들면 --check 가 잡음", c == 1 and "지문이 다름" in o, o)
    for hm in ("12:30", "13:20", "14:44", "21:00", "21:39"):
        c, o = run(now=f"2026-12-31T{hm}")
        if c != 2:
            break
    ok("발주·마감 시간에는 새 판을 안 만듦", c == 2 and rel()["v"] == "1.0.0", (hm, o))
    c, o = run(now="2026-12-31T14:45")
    ok("시간 밖이면 스크립트에 적힌 2.0.0 으로, 앞 판의 판·지문이 prev 에 남음", c == 0 and rel()["v"] == "2.0.0" and rel()["prev"]["v"] == "1.0.0" and rel()["prev"]["mis.js"] == hashlib.sha256(first["mis.js"].encode()).hexdigest(), o)
    save("2.0.0")
    two = {f: got(f) for f in first}
    c, o = run()
    ok("바뀐 것이 없으면 판을 안 올림", c == 0 and "바뀐 것이 없음" in o and rel()["v"] == "2.0.0", o)
    put("mis-sales.js", got("mis-sales.js").replace("새 판", "새 판 · 고침"))
    c, o = run()
    ok("하나만 고쳐도 2.0.1 이 되고 스크립트 셋의 GWV 가 모두 같아짐", c == 0 and rel()["v"] == "2.0.1" and all('GWV = "2.0.1"' in got(f) for f in ("mis.js", "mis-agent.js", "mis-sales.js")) and run("--check")[0] == 0, o)
    put("mis.js", got("mis.js") + "/* 올리기 전에 한 번 더 */\n")
    c, o = run()
    ok("커밋하기 전에 또 고쳐 돌려도 판이 건너뛰지 않고(2.0.1), 앞 판은 마지막으로 커밋한 2.0.0 (되돌릴 수 있는 판)", c == 0 and rel()["v"] == "2.0.1" and rel()["prev"]["v"] == "2.0.0" and run("--check")[0] == 0, o)
    save("2.0.1")
    put("mis-sales.js", got("mis-sales.js") + "/* 아직 판을 안 낸 고침 */\n")
    was = got("gw-rel.json")
    outs = [run(*a) for a in (("--chek",), ("--help",), ("2.0.5",), ("--v",), ("--rollbak",))]
    ok("모르는 말·빠진 값이면 쓰는 법만 보이고 아무것도 안 바꿈 (--check 를 잘못 쳐도 새 판이 안 나감)", got("gw-rel.json") == was and [c for c, _ in outs] == [2, 0, 2, 2, 2] and all("--rollback" in o for _, o in outs), outs)
    git("checkout", "-q", "--", "mis-sales.js", "gw-rel.json", "mis.js", "mis-agent.js")
    put("mis.js", got("mis.js").replace('"2.0.1"', '"2.0.0"'))
    c, o = run("--check")
    ok("스크립트의 판이 서로 다르면 --check 가 잡음", c == 1 and "판이 목록" in o, o)
    git("checkout", "-q", "--", "mis.js")
    put("mis.js", got("mis.js").replace("var GWV", "var XXX"))
    c, o = run()
    ok("GWV 가 하나만 빠져도 멈춤", c == 1 and "mis.js" in o, o)
    git("checkout", "-q", "--", "mis.js")
    c, o = run("--v", "1.9.9")
    ok("앞 판보다 작은 판 이름은 안 받음", c == 1 and rel()["v"] == "2.0.1", o)
    put("gw-plan.json", "{깨짐")
    c, o = run()
    ok("깨진 계획 파일로는 판을 안 냄", c != 0 and rel()["v"] == "2.0.1", o)
    (d / "gw-plan.json").unlink()
    c, o = run("--check")
    ok("파일이 없으면 --check 가 잡음", c == 1 and "gw-plan.json" in o, o)
    git("checkout", "-q", "--", "gw-plan.json")

    # ---- 가짜 Pages + 매장 PC(지문이 맞는 글만 돌리고 아니면 지난 정상본)
    site = tmp / "site"
    shutil.copytree(d, site, ignore=shutil.ignore_patterns(".git"))
    Quiet = type("Quiet", (SimpleHTTPRequestHandler,), {"log_message": lambda *a: None})
    s = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(site)))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    good = {}

    def fetch(f):
        try:
            return urllib.request.urlopen(f"http://127.0.0.1:{s.server_address[1]}/{f}").read()
        except OSError:
            return b""

    def pc(f="mis.js"):
        r = json.loads(fetch("gw-rel.json") or b"{}")
        b = fetch(f)
        h, want, old = hashlib.sha256(b).hexdigest(), (r.get("files") or {}).get(f), (r.get("prev") or {}).get(f)
        if want and h == want:
            good[f] = b
        return b if want and h in (want, old) else good.get(f, b"")

    up = lambda *fs: [shutil.copy(d / f, site / f) for f in (fs or ("mis.js", "mis-agent.js", "mis-sales.js", "gw-plan.json", "gw-rel.json"))]
    ok("올라간 판을 그대로 돌림", b"2.0.1" in pc())
    put("mis.js", got("mis.js") + "/* 더 새 것 */\n")
    run()
    save("2.0.2")
    up("gw-rel.json")
    ok("목록만 먼저 올라간 몇 초: 앞 판의 지문(prev)이라 그대로 돌림", b"2.0.1" in pc())
    up()
    ok("다 올라가면 새 판", b"2.0.2" in pc())
    (site / "mis.js").write_bytes((site / "mis.js").read_bytes()[:40])
    ok("받다 끊긴 글 → 지난 정상본", b"2.0.2" in pc() and "더 새 것".encode() in pc())
    (site / "mis.js").unlink()
    ok("파일이 없음(404) → 지난 정상본", b"2.0.2" in pc())
    up()
    t = time.time()
    c, o = run("--rollback", now="2026-12-31T13:00")
    sec = time.time() - t
    ok(f"되돌리기: 발주 시간에도 되고 파일 넷이 앞 판(2.0.1)과 글자까지 같음 ({sec:.1f}초)", c == 0 and rel()["v"] == "2.0.1" and rel()["prev"]["v"] == "2.0.2" and "더 새 것" not in got("mis.js") and run("--check")[0] == 0, o)
    up()
    ok("되돌린 뒤 다음 실행부터 앞 판", b"2.0.1" in pc() and "더 새 것".encode() not in pc())
    c, o = run("--rollback", "2.0.0")
    ok("판 이름을 적어 더 앞으로도 되돌림", c == 0 and all(got(f) == two[f] for f in two), o)
    c, o = run("--rollback", "1.0.0")
    ok("GWV 가 없던 2.0 앞 판으로도 되돌림", c == 0 and all(got(f) == first[f] for f in first) and run("--check")[0] == 0, o)
    c, o = run("--rollback", "9.9.9")
    ok("기록에 없는 판은 아무것도 안 바꾸고 멈춤", c == 1 and "못 찾음" in o and all(got(f) == first[f] for f in first), o)
    c, o = run("--list")
    ok("--list 는 지난 판을 새것부터", c == 0 and [x.split()[0] for x in o.strip().splitlines()] == ["2.0.2", "2.0.1", "2.0.0", "1.0.0"], o)
    save("되돌림")
    for f in two:
        put(f, two[f])
    put("mis.js", got("mis.js") + "/* 고친 판 */\n")
    c, o = run()
    ok("되돌린 뒤 고쳐 낸 판은 탈이 났던 판 이름(2.0.2)을 다시 쓰지 않음", c == 0 and rel()["v"] == "2.0.3" and rel()["prev"]["v"] == "1.0.0" and run("--check")[0] == 0, o)
    s.shutdown()
    shutil.rmtree(tmp, ignore_errors=True)
    print(f"{sum(R)}/{len(R)} 통과")
    return 0 if all(R) else 1


if __name__ == "__main__":
    sys.exit(main())
