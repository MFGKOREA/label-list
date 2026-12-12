#!/usr/bin/env python3
"""쿠리용 발주앱 안내(order-src/kuri/app-guide.md) → apps-script/order/Code.gs 의 APP_MAP · APP_KB.

  python3 tools/kuri_appkb.py          안내 글을 읽어 Code.gs 의 표시 사이를 다시 씀
  python3 tools/kuri_appkb.py --check  Code.gs 가 안내 글과 같은지만 봄(다르면 끝값 1)

안내 글 모양: '## [지도]' = 늘 보내는 지도, 그 밖의 '## 제목' = 조각(첫 줄 '찾는 말: a, b, c').
조각 {t 제목, k 찾는 말(제목 낱말 + 찾는 말, 글자·숫자만 남겨 | 로 이음), x 쿠리에게 보내는 글}.
매장 숫자는 여기 들어가지 않는다(안내 글에 쓰지 않음 · 이 저장소는 공개).
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "order-src/kuri/app-guide.md"
DST = ROOT / "apps-script/order/Code.gs"
A, B = "// <APP_KB>", "// </APP_KB>"
MAX_CHUNK = 1100  # 한 조각 글자 수 위(넘으면 나눠 쓰라고 알림)
MAX_MAP = 2200


def norm(s):
    return re.sub(r"[^0-9a-z가-힣]", "", s.lower())


def parse(text):
    parts = re.split(r"^## +", text, flags=re.M)[1:]
    amap, chunks, errs = "", [], []
    for part in parts:
        title, _, body = part.partition("\n")
        title, body = title.strip(), body.strip("\n")
        if title == "[지도]":
            amap = body.strip()
            continue
        first, _, rest = body.partition("\n")
        m = re.match(r"찾는 말\s*:\s*(.+)$", first.strip())
        if not m:
            errs.append(f"'{title}': 첫 줄에 '찾는 말:' 이 없음")
            continue
        keys = [norm(w) for w in re.split(r"[,·/\s]+", title) + m.group(1).split(",")]
        keys = [k for i, k in enumerate(keys) if len(k) >= 2 and k not in keys[:i]]
        x = f"■ {title}\n{rest.strip()}"
        if len(x) > MAX_CHUNK:
            errs.append(f"'{title}': {len(x)}자 (위 {MAX_CHUNK}자) — 칸을 나눠 주세요")
        chunks.append({"t": title, "k": "|".join(keys), "x": x})
    if not amap:
        errs.append("'## [지도]' 칸이 없음")
    if len(amap) > MAX_MAP:
        errs.append(f"[지도] {len(amap)}자 (위 {MAX_MAP}자)")
    if len({c["t"] for c in chunks}) != len(chunks):
        errs.append("제목이 같은 칸이 있음")
    return amap, chunks, errs


def render(amap, chunks):
    js = lambda v: json.dumps(v, ensure_ascii=False)
    rows = ",\n".join("  " + js(c) for c in chunks)
    return (f"{A} tools/kuri_appkb.py 가 order-src/kuri/app-guide.md 로 만든 것 · 여기를 손으로 고치지 않음\n"
            f"const APP_MAP = {js(amap)};\n"
            f"const APP_KB = [\n{rows}\n];\n{B}")


def main():
    amap, chunks, errs = parse(SRC.read_text(encoding="utf-8"))
    if errs:
        print("안내 글을 고쳐 주세요:\n- " + "\n- ".join(errs))
        return 2
    gs = DST.read_text(encoding="utf-8")
    if gs.count(A) != 1 or gs.count(B) != 1:
        print(f"Code.gs 에 표시({A} … {B})가 한 번씩 있어야 함")
        return 2
    i, j = gs.index(A), gs.index(B) + len(B)
    new = gs[:i] + render(amap, chunks) + gs[j:]
    total = sum(len(c["x"]) for c in chunks)
    if "--check" in sys.argv:
        if new != gs:
            print("Code.gs 의 APP_MAP · APP_KB 가 안내 글과 다름 → python3 tools/kuri_appkb.py")
            return 1
        print(f"같음 · 지도 {len(amap)}자 · 조각 {len(chunks)}개 {total}자")
        return 0
    if new != gs:
        DST.write_text(new, encoding="utf-8")
    print(f"{'바꿈' if new != gs else '그대로'} · 지도 {len(amap)}자 · 조각 {len(chunks)}개 {total}자 (가장 긴 조각 {max(len(c['x']) for c in chunks)}자)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
