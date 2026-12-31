#!/usr/bin/env python3
"""매장 PC 가 받아 가는 스크립트의 판 목록(gw-rel.json)을 만들고, 어긋남을 찾고, 앞 판으로 되돌린다.

왜: 확장은 Pages 에 올라온 mis.js·mis-agent.js·mis-sales.js 를 그때그때 받아 돌린다. 받다 끊기거나 반만 올라간 글이 그대로 발주에 쓰이지 않게,
    판 목록에 적힌 지문(sha256)과 같은 글만 돌리고 아니면 지난 정상본을 쓴다(확장 2.0.0 rel.js · mis-agent.js).
    → 스크립트를 한 글자라도 고쳤으면 올리기 전에 꼭 이 도구를 돌린다. 안 돌리면 새 글이 '지문이 다름'으로 안 쓰인다.
gw-rel.json = { v 판, at 만든 때, files: { 파일: 지문 }, prev: { v, at, 파일: 지문 } }
사용: python3 tools/gw_release.py                 새 판 (바뀐 것이 있으면 끝 숫자를 하나 올리고 스크립트의 GWV 도 같은 판으로)
      python3 tools/gw_release.py --v 2.1.0       판 이름을 정해서
      python3 tools/gw_release.py --check         목록과 파일이 어긋나면 끝값 1 (test_all 이 씀)
      python3 tools/gw_release.py --rollback [판] 바로 앞 판(또는 적은 판)의 파일을 git 기록에서 그대로 되살림
      python3 tools/gw_release.py --list          지난 판들
발주(12:30~14:45)·마감(21:00~21:40)에는 새 판을 만들지 않는다(--force 로 파일만 만들 수 있음 · 올리는 것은 시간 밖에). 되돌리기는 아무 때나 된다.
"""
import datetime
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gw_core  # noqa: E402  (묶음이 원본과 같은지 볼 때)

ROOT, REL = gw_core.ROOT, "gw-rel.json"
JS = ["mis.js", "mis-agent.js", "mis-sales.js"]
FILES = JS + ["gw-plan.json"]
GWV = re.compile(r'(\bvar GWV = ")([^"]*)(")')
QUIET = [(12 * 60 + 30, 14 * 60 + 45), (21 * 60, 21 * 60 + 40)]
sha = lambda b: hashlib.sha256(b).hexdigest()
num = lambda v: tuple(int(x) for x in v.split(".")) if re.fullmatch(r"\d+(\.\d+){1,3}", str(v or "")) else (0,)


def git(*a):
    return subprocess.run(["git", "-C", str(ROOT), *a], capture_output=True)


def load():
    try:
        r = json.loads((ROOT / REL).read_text(encoding="utf-8"))
        return r if isinstance(r.get("files"), dict) else None
    except (OSError, ValueError, AttributeError):
        return None


def read(files=FILES):
    gone = [f for f in files if not (ROOT / f).exists()]
    if gone:
        sys.exit("✗ 파일이 없음: " + ", ".join(gone))
    return {f: (ROOT / f).read_bytes() for f in files}


def inside(data):
    """스크립트에 적힌 판 { 파일: 판 }. 하나도 없으면(2.0 앞) 빈 것, 몇 개만 있으면 잘못"""
    has = {f: m.group(2) for f in JS for m in [GWV.search(data[f].decode("utf-8"))] if m}
    if has and len(has) < len(JS):
        sys.exit("✗ var GWV 가 없는 스크립트: " + ", ".join(f for f in JS if f not in has))
    return has


def check():
    rel = load()
    if not rel:
        print(f"✗ {REL} 이 없거나 깨짐 → python3 tools/gw_release.py")
        return 1
    data = read()
    bad = [f for f in FILES if rel["files"].get(f) != sha(data[f])]
    odd = [f"{f} {v}" for f, v in inside(data).items() if v != rel["v"]]
    if bad:
        print("✗ 판 목록과 지문이 다름: " + ", ".join(bad) + " → python3 tools/gw_release.py")
    if odd:
        print(f"✗ 스크립트의 판이 목록({rel['v']})과 다름: " + ", ".join(odd))
    if not bad and not odd:
        print(f"✓ 판 {rel['v']} ({rel['at']}) · 파일 {len(FILES)}개 지문이 같음" + ("" if inside(data) else " · 스크립트에 GWV 가 아직 없음"))
    return 1 if bad or odd else 0


def write(v, at, data, prev):
    out = {"v": v, "at": at, "files": {f: sha(data[f]) for f in FILES}, "prev": prev}
    (ROOT / REL).write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def flat(rel):
    return {"v": rel["v"], "at": rel["at"], **rel["files"]} if rel else {}


def history():
    """git 기록에 있는 판 목록들, 새것부터 [(커밋, 목록)] (같은 판은 가장 새 것 하나)"""
    seen, out = set(), []
    for c in git("log", "--format=%H", "--", REL).stdout.decode().split():
        try:
            r = json.loads(git("show", f"{c}:{REL}").stdout)
        except ValueError:
            continue
        if r.get("v") not in seen:
            seen.add(r.get("v"))
            out.append((c, r))
    return out


def rollback(to, at):
    cur = load() or {}
    to = to or (cur.get("prev") or {}).get("v")
    if not to:
        sys.exit("✗ 되돌릴 앞 판이 목록에 없음 (--list 로 지난 판을 보고 판 이름을 적어 주세요)")
    hit = next(((c, r) for c, r in history() if r["v"] == to), None)
    if not hit:
        sys.exit(f"✗ 판 {to} 을 git 기록에서 못 찾음 (얕게 받은 사본이면 git fetch --unshallow)")
    data = {f: git("show", f"{hit[0]}:{f}").stdout for f in FILES}
    off = [f for f in FILES if sha(data[f]) != hit[1]["files"].get(f)]
    if off:
        sys.exit(f"✗ {to} 때의 파일이 그때 지문과 다름: " + ", ".join(off))
    for f in FILES:
        (ROOT / f).write_bytes(data[f])
    write(to, at, data, flat(cur))
    print(f"✓ {cur.get('v')} → {to} 로 되돌림 (파일 {len(FILES)}개, 그때 매장에서 돌던 글 그대로인 것을 지문으로 확인). --check 가 ✓ 면 바로 커밋·푸시 → 다음 실행부터 앞 판이 돎")
    print("  새 판의 시험과 gw_core.py --check 는 앞 판과 어긋나는 것이 정상(새 동작을 보는 시험이라). 까닭을 고친 뒤 새 판을 낼 때 모두 통과시킬 것")
    return 0


def main():
    a = sys.argv[1:]
    val = lambda k: a[a.index(k) + 1] if k in a and a.index(k) + 1 < len(a) and not a[a.index(k) + 1].startswith("--") else None
    # 잘못 친 말(--chek)이 '새 판 만들기'로 돌지 않게: 아는 말만 받음
    used = {k for k in ("--check", "--list", "--rollback", "--force", "--v", "--now") if k in a}
    odd = [x for i, x in enumerate(a) if x not in used and not (i and a[i - 1] in ("--v", "--now", "--rollback"))] + [k for k in ("--v", "--now") if k in a and not val(k)]
    if odd:
        print(__doc__.strip())
        return 0 if set(odd) <= {"-h", "--help"} else print("\n✗ 모르는 말이거나 값이 없음: " + " ".join(odd)) or 2
    now = datetime.datetime.fromisoformat(val("--now")) if val("--now") else datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9)))
    at, hm = now.strftime("%Y-%m-%d %H:%M"), now.hour * 60 + now.minute
    if "--check" in a:
        return check()
    if "--list" in a:
        for c, r in history():
            print(f"{r['v']}  {r['at']}  {c[:7]}")
        return 0
    if "--rollback" in a:
        return rollback(val("--rollback"), at)

    data, rel = read(), load()
    json.loads(data["gw-plan.json"])  # 깨진 계획은 여기서 멈춤
    for f in JS:
        text = data[f].decode("utf-8")
        if gw_core.MARK.search(text) and gw_core.MARK.sub(lambda m: gw_core.block(m.group(1).split()), text) != text:
            sys.exit(f"✗ {f} 의 공통 규칙이 원본과 다름 → 먼저 python3 tools/gw_core.py")
    has, top, past = inside(data), (rel or {}).get("v") or "0", history()
    # 아직 커밋하지 않은 목록(올리기 전에 또 고쳐서 다시 돌림): 매장에 나간 적 없는 판이므로 이름을 이어 쓰고, 앞 판은 마지막으로 커밋한 것 (안 그러면 prev 가 아무 데도 없는 판이라 --rollback 이 못 찾음)
    draft = bool(rel) and git("rev-parse", "--git-dir").returncode == 0 and top not in {r.get("v") for _, r in past}
    base = (past[0][1] if past else None) if draft else rel
    same = rel and all(rel["files"].get(f) == sha(data[f]) for f in FILES) and all(v == top for v in has.values())
    if same and not val("--v"):
        print(f"바뀐 것이 없음 (판 {top})")
        return 0
    if any(s <= hm < e for s, e in QUIET) and "--force" not in a:
        print("✗ 지금은 발주(12:30~14:45)·마감(21:00~21:40) 시간이라 판을 바꾸지 않음. 파일만 만들려면 --force (올리는 것은 시간 밖에). 급히 되돌리기는 --rollback")
        return 2
    # 되돌린 뒤에 고쳐 내는 판이 예전에 쓴 이름(탈이 났던 판)을 다시 쓰지 않게: 지금까지 나온 가장 큰 판에서 하나 올림
    last = max(["0", *([] if draft else [top]), str(((base or {}).get("prev") or {}).get("v") or "0"), *(r["v"] for _, r in past)], key=num)
    wrote = max([*has.values(), top if draft else "0"], key=num)
    v = val("--v") or (wrote if num(wrote) > num(last) else ".".join([*last.split(".")[:-1], str(int(last.split(".")[-1]) + 1)]) if num(last) > (0,) else "1.0.0")
    if num(v) <= num(last):
        sys.exit(f"✗ 판은 지금까지 낸 판({last})보다 큰 숫자여야 함: {v}")
    if has:
        for f in JS:
            data[f] = GWV.sub(lambda m: m.group(1) + v + m.group(3), data[f].decode("utf-8"), count=1).encode("utf-8")
            (ROOT / f).write_bytes(data[f])
    write(v, at, data, flat(base))
    print(f"✓ 판 {v} ({at})" + (f" · 앞 판 {base['v']}" if base else "") + (" · 스크립트 셋의 GWV 도 맞춤" if has else " · 스크립트에 GWV 가 없어 목록만 만듦"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
