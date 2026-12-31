#!/usr/bin/env python3
"""확장(gw-agent/)의 도장과 gw-agent.zip 을 만든다. 확장 파일을 고쳤으면 마지막에 꼭 돌린다.

만드는 것
  gw-agent/kit/         지금 저장소의 mis.js · mis-agent.js · mis-sales.js 를 베낌 (Pages 도 지난 정상본도 없을 때 쓰는 판)
  gw-agent/build.js     도는 판의 도장 BUILD = { v, h } → 확장이 신호(misAgent.bld)에 실음
  gw-agent/build.json   파일마다 지문 → 확장(rel.js diskBuild)과 지킴이(gw-watch.ps1)가 '새 파일이 다 놓였나'를 봄
  gw-agent.zip          위 폴더를 그대로 (파일이 같으면 언제 만들어도 같은 지문)
  gw-ext.json           Pages 에 올라가는 새 판 알림 { v, h, sha256, size, auto }. 지킴이는 auto 가 1 일 때만 스스로 바꿈 (KM 이 정함, 기본 0)
사용: python3 tools/gw_zip.py             모두 만들기
      python3 tools/gw_zip.py --check     어긋난 것이 있으면 끝값 1 (kit 이 저장소보다 옛것인 것은 알려만 줌: 솜씨는 Pages 에서 받으므로)
      python3 tools/gw_zip.py --auto 1    스스로 바꾸기 켬/끔 (KM 이 정한 뒤에만)
      python3 tools/gw_zip.py --root 폴더 다른 폴더에서 (시험용)
"""
import hashlib
import json
import sys
import zipfile
from pathlib import Path

ROOT = Path(sys.argv[sys.argv.index("--root") + 1]).resolve() if "--root" in sys.argv else Path(__file__).resolve().parent.parent
EXT, ZIP, REL = ROOT / "gw-agent", ROOT / "gw-agent.zip", ROOT / "gw-ext.json"
KIT = ["mis-agent.js", "mis-sales.js", "mis.js"]
STAMP = {"build.js", "build.json"}  # 도장 파일은 도장 셈에서 뺌
DOC = {"설치.txt"}  # 글뿐인 파일: 고쳐도 새 판으로 치지 않음
SKIP = (".log", ".bak", ".tmp")


def sha(b):
    return hashlib.sha256(b).hexdigest()


def files():
    out = {str(p.relative_to(EXT)).replace("\\", "/"): p for p in EXT.rglob("*") if p.is_file() and not p.name.startswith(".") and not p.name.endswith(SKIP)}
    return {k: out[k] for k in sorted(out)}


def stamp():
    """도장 = 도장·글 파일을 뺀 모든 파일의 '이름 지문'을 이어 붙인 것의 지문 앞 16자"""
    each = {k: sha(p.read_bytes()) for k, p in files().items() if k not in STAMP | DOC}
    h = sha("\n".join(f"{k} {v}" for k, v in each.items()).encode())[:16]
    v = json.loads((EXT / "manifest.json").read_text(encoding="utf-8"))["version"]
    js = f'// 자동으로 넣은 도장 (python3 tools/gw_zip.py). 직접 고치지 말 것\nconst BUILD = {{ v: "{v}", h: "{h}" }};\n'
    each["build.js"] = sha(js.encode())
    return v, h, js, json.dumps({"v": v, "h": h, "files": {k: each[k] for k in sorted(each)}}, indent=1) + "\n"


def pack():
    with zipfile.ZipFile(ZIP, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for k, p in files().items():
            i = zipfile.ZipInfo(k, (2026, 1, 1, 0, 0, 0))
            i.compress_type, i.external_attr, i.create_system = zipfile.ZIP_DEFLATED, 0o644 << 16, 3
            z.writestr(i, p.read_bytes())


def main():
    old = json.loads(REL.read_text(encoding="utf-8")) if REL.exists() else {}
    if "--check" in sys.argv:
        bad, (v, h, js, meta) = [], stamp()
        if (EXT / "build.js").read_text(encoding="utf-8") != js or (EXT / "build.json").read_text(encoding="utf-8") != meta:
            bad.append("도장이 파일과 다름")
        with zipfile.ZipFile(ZIP) as z:
            if {i.filename: sha(z.read(i)) for i in z.infolist()} != {k: sha(p.read_bytes()) for k, p in files().items()}:
                bad.append("gw-agent.zip 이 폴더와 다름")
        b = ZIP.read_bytes()
        if (old.get("v"), old.get("h"), old.get("sha256"), old.get("size")) != (v, h, sha(b), len(b)):
            bad.append("gw-ext.json 이 zip 과 다름")
        for k in KIT:
            if (EXT / "kit" / k).read_bytes() != (ROOT / k).read_bytes():
                print(f"  참고: kit/{k} 이 저장소의 {k} 보다 옛것 (Pages 가 안 될 때만 쓰는 판)")
        print(f"  확장 {v} · 도장 {h} · zip {len(b):,}바이트 {sha(b)[:16]}… · " + ("어긋남: " + " · ".join(bad) if bad else "맞음"))
        return 1 if bad else 0
    (EXT / "kit").mkdir(exist_ok=True)
    for k in KIT:
        (EXT / "kit" / k).write_bytes((ROOT / k).read_bytes())
    v, h, js, meta = stamp()
    (EXT / "build.js").write_text(js, encoding="utf-8")
    (EXT / "build.json").write_text(meta, encoding="utf-8")
    pack()
    b, auto = ZIP.read_bytes(), int(sys.argv[sys.argv.index("--auto") + 1]) if "--auto" in sys.argv else int(old.get("auto", 0))
    REL.write_text(json.dumps({"v": v, "h": h, "sha256": sha(b), "size": len(b), "auto": auto}, indent=1) + "\n", encoding="utf-8")
    print(f"  확장 {v} · 도장 {h} · 파일 {len(files())}개 · zip {len(b):,}바이트 {sha(b)}\n  스스로 바꾸기: {'켬' if auto else '끔'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
