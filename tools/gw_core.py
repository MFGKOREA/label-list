#!/usr/bin/env python3
"""GW 공통 규칙(order-src/gw/core/*.js)을 쓰는 파일마다 같은 글로 넣는다.

왜: 같은 규칙(원인 표·상태 지키기·빈 결과 가리기 …)이 여섯 곳에 따로 있어 서로 어긋났다.
쓰는 곳에는 아래 두 줄 사이에만 들어간다(직접 고치지 말고 원본을 고친 뒤 이 스크립트를 돌린다).
    /* <GW_CORE 00 10 20> 자동으로 넣은 글 … */
    /* </GW_CORE> */
사용: python3 tools/gw_core.py          넣기
      python3 tools/gw_core.py --check  어긋난 파일이 있으면 끝값 1 (시험용)
      python3 tools/gw_core.py --js 00 10 20   묶은 글을 화면에 (시험 도구가 씀)
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "order-src" / "gw" / "core"
TARGETS = ["mis.js", "mis-agent.js", "mis-sales.js", "order-src/app.js", "apps-script/order/Code.gs", "gw-agent/gwc.js"]
MARK = re.compile(r"/\* <GW_CORE ([\d ]+)>.*?\*/.*?/\* </GW_CORE> \*/", re.S)
NAME = re.compile(r"^(?:const|let|var|function)\s+([A-Za-z_$][\w$]*)", re.M)


def bundle(parts):
    files = {p.name[:2]: p for p in sorted(SRC.glob("[0-9][0-9]_*.js"))}
    out, names = [], []
    for k in parts:
        if k not in files:
            sys.exit(f"없는 묶음: {k} ({SRC})")
        text = files[k].read_text(encoding="utf-8")
        names += NAME.findall(text)
        # 한 줄 전체가 주석인 줄과 빈 줄은 뺀다(올라가는 글을 줄이려고). 코드 줄은 글자 하나도 안 바꾼다
        out += [ln.rstrip() for ln in text.split("\n") if ln.strip() and not ln.lstrip().startswith("//")]
    dup = {n for n in names if names.count(n) > 1}
    if dup:
        sys.exit("이름이 겹침: " + ", ".join(sorted(dup)))
    body = "\n".join(out)
    if "</GW_CORE>" in body:
        sys.exit("묶음 안에 표시 글자가 있음")
    return "var GWC = (function () {\n" + body + "\nreturn { " + ", ".join(names) + " };\n})();"


def block(parts):
    return (f"/* <GW_CORE {' '.join(parts)}> 자동으로 넣은 글: order-src/gw/core 를 고치고 python3 tools/gw_core.py (직접 고치지 말 것) */\n"
            + bundle(parts) + "\n/* </GW_CORE> */")


def main():
    if "--js" in sys.argv:
        print(bundle(sys.argv[sys.argv.index("--js") + 1:]))
        return 0
    check, bad, used = "--check" in sys.argv, [], 0
    for name in TARGETS:
        f = ROOT / name
        text = f.read_text(encoding="utf-8")
        if not MARK.search(text):
            print(f"  {name}: 표시 없음 (건너뜀)")
            continue
        used += 1
        new = MARK.sub(lambda m: block(m.group(1).split()), text)
        if new == text:
            print(f"  {name}: 같음")
        elif check:
            bad.append(name)
            print(f"  {name}: 어긋남")
        else:
            f.write_text(new, encoding="utf-8")
            print(f"  {name}: 넣음 ({len(new) - len(text):+,}자)")
    if check and (bad or not used):
        print("python3 tools/gw_core.py 를 돌려 주세요")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
