#!/usr/bin/env python3
"""쿠리 두뇌(order-src/kuri/brain/NN_이름.js) → apps-script/order/kuri-brain.js (Pages) + Code.gs 의 KURI_BRAIN 칸(불러오는 함수와 지문).

  python3 tools/kuri_brain.py          두뇌 파일을 번호 차례로 이어 Code.gs 의 표시 사이를 다시 씀
  python3 tools/kuri_brain.py --check  Code.gs 가 두뇌 파일과 같은지만 봄(다르면 끝값 1)

두뇌(약 0.9MB)를 Code.gs 안에 넣었더니 폰 · 매장 PC 의 모든 요청이 1.1초 → 2.2초로 늘었다(12/31). 그래서 두뇌는 따로 두고,
채팅이 처음 부를 때만 Pages 에서 받아(6시간 캐시) 지문(SHA-256)이 Code.gs 에 적힌 것과 같을 때만 돌린다. 다르거나 못 받으면 예전 쿠리가 답한다.
  --flat  두뇌를 Code.gs 안에 감싸지 않고 그대로(시험에서 함수를 갈아 끼울 때) · --src 폴더 · --dst 파일 로 다른 자리를 쓸 수 있다(시험용)
"""
import hashlib
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
A, B = "// <KURI_BRAIN>", "// </KURI_BRAIN>"
# Apps Script 에서 안 도는 문법 · 두뇌 코드가 스스로 부르면 안 되는 것(서버 파일 90_ 은 뺌)
BAD = [(r"\?\.(?!\d)", "?."), (r"\?\?", "??"), (r"\.matchAll\(", "matchAll"), (r"\.replaceAll\(", "replaceAll"), (r"\.at\(-?\d", ".at()"), (r"^\s*(?:import|export)\s", "import/export")]
PURE = [(r"\b(?:SpreadsheetApp|UrlFetchApp|CacheService|PropertiesService|LockService|Utilities)\b", "구글 서비스"), (r"\bDate\.now\(", "Date.now()"), (r"\bMath\.random\(", "Math.random()")]


LOADER = """const K2_SRC = "https://mfgkorea.github.io/label-list/apps-script/order/kuri-brain.js", K2_SHA = "@SHA@";
function k2Brain_() {
  if (k2Brain_.on) return k2Brain_.on;
  const c = CacheService.getScriptCache(), k = "k2b_" + K2_SHA.slice(0, 16) + "_", hex = (t) => Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t, Utilities.Charset.UTF_8).map((x) => ("0" + (x & 255).toString(16)).slice(-2)).join("");
  let t = "";
  try { const n = Number(c.get(k + "n")) || 0; if (n) { const ks = []; for (let i = 0; i < n; i++) ks.push(k + i); const g = c.getAll(ks); if (ks.every((x) => g[x])) t = Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(ks.map((x) => g[x]).join("")), "application/x-gzip")).getDataAsString("UTF-8"); } } catch (e) { t = ""; }
  if (!t || hex(t) !== K2_SHA) {
    const r = UrlFetchApp.fetch(K2_SRC + "?h=" + K2_SHA.slice(0, 16), { muteHttpExceptions: true }); t = r.getResponseCode() === 200 ? r.getContentText("UTF-8") : "";
    if (hex(t) !== K2_SHA) throw new Error("쿠리 두뇌를 못 받음(" + r.getResponseCode() + ")");
    try { const z = Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(t, "text/plain", "b.js")).getBytes()), o = {}; let n = 0; for (let i = 0; i < z.length; i += 90000) o[k + n++] = z.slice(i, i + 90000); o[k + "n"] = String(n); c.putAll(o, 21600); } catch (e) { console.error(e); }
  }
  return (k2Brain_.on = eval(t)); /* 지문이 같은 우리 두뇌 파일만. eval 이라야 Code.gs 의 함수들을 그대로 쓴다 */
}
"""


def arg(name, dflt):
    return Path(sys.argv[sys.argv.index(name) + 1]) if name in sys.argv else dflt


RX = r"/(?![/*])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n\[])+/[a-z]*"  # 정규식 하나
TOK = re.compile(r"\"(?:\\.|[^\"\\\n])*\"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`|/\*.*?\*/|//[^\n]*|(?<=[(,=:\[!&|?{};+\n])(\s*)" + RX + r"|(?<=return)(\s*)" + RX + r"|(?<==>)(\s*)" + RX, re.S)


def strip(js):
    """글자열 · 정규식 · 주석을 비운 코드(문법 검사용). 줄 수는 그대로"""
    return TOK.sub(lambda m: "\n" * m.group(0).count("\n") + (" " if m.group(0)[:2] in ("//", "/*") else '""'), js)


def slim(js):
    """주석뿐인 줄과 빈 줄을 뺀다. 여러 줄 글자열(`…`) 안의 줄은 건드리지 않는다"""
    keep, inside = [], False
    for ln in js.split("\n"):
        if inside or not re.match(r"\s*(?://|$)", ln):
            keep.append(ln)
            # 이 줄에서 열리고 안 닫힌 ` 가 있는지: 따옴표 글 · 정규식 · 줄 끝 주석을 비우고 센다
            t = re.sub(r"\\.", "", ln)
            t = t if inside else re.sub(r"\"[^\"\n]*\"|'[^'\n]*'", "", t)
            if t.count("`") % 2:
                inside = not inside
    return "\n".join(keep)


def main():
    src, dst = arg("--src", ROOT / "order-src/kuri/brain"), arg("--dst", ROOT / "apps-script/order/Code.gs")
    files = sorted(p for p in src.iterdir() if re.fullmatch(r"\d\d_\w+\.js", p.name))
    if not files:
        print(f"두뇌 파일이 없음: {src}")
        return 2
    errs, names, out = [], {}, []
    for p in files:
        js = p.read_text(encoding="utf-8").rstrip("\n")
        code = strip(js)
        for rx, nm in BAD + ([] if p.name.startswith("90_") else PURE):
            for m in re.finditer(rx, code, flags=re.M):
                errs.append(f"{p.name}:{code[:m.start()].count(chr(10)) + 1} {nm}")
        for m in re.finditer(r"^(?:async )?(?:function|const|let|var|class) +([A-Za-z_$][\w$]*)", js, flags=re.M):
            n = m.group(1)
            if not re.fullmatch(r"k2\w*_|K2_\w+", n):
                errs.append(f"{p.name}: 이름 {n} 은 k2…_ 나 K2_… 꼴이어야 함")
            if n in names:
                errs.append(f"{p.name}: 이름 {n} 이 {names[n]} 에도 있음")
            names[n] = p.name
        out.append(f"// ==== {p.name}\n" + (js if "--flat" in sys.argv else slim(js)))
    if errs:
        print("두뇌 파일을 고쳐 주세요:\n- " + "\n- ".join(errs[:40]))
        return 2
    gs, js_out = dst.read_text(encoding="utf-8"), dst.parent / "kuri-brain.js"
    if gs.count(A) != 1 or gs.count(B) != 1:
        print(f"Code.gs 에 표시({A} … {B})가 한 번씩 있어야 함")
        return 2
    i, j = gs.index(A), gs.index(B) + len(B)
    head = f"{A} tools/kuri_brain.py 가 order-src/kuri/brain/*.js 로 만든 것 · 여기를 손으로 고치지 않음\n"
    if "--flat" in sys.argv:
        body = head + "\n".join(out) + "\nfunction k2Brain_() { return { chat: k2Chat_ }; }\n" + B
    else:
        brain = "(function () {\n" + "\n".join(out) + "\nreturn { chat: k2Chat_ };\n})()\n"
        body = head + LOADER.replace("@SHA@", hashlib.sha256(brain.encode()).hexdigest()) + B
    new = gs[:i] + body + gs[j:]
    outside = gs[:i] + gs[j:]
    clash = [n for n in names if re.search(rf"^(?:function|const|let|var) +{re.escape(n)}\b", outside, flags=re.M)]
    if clash:
        print("Code.gs 의 다른 자리와 이름이 겹침: " + ", ".join(clash))
        return 2
    if "--check" in sys.argv:
        if new != gs or ("--flat" not in sys.argv and (not js_out.exists() or js_out.read_text(encoding="utf-8") != brain)):
            print("Code.gs 의 두뇌가 파일과 다름 → python3 tools/kuri_brain.py")
            return 1
        print(f"두뇌 {len(files)}파일 · {len(body):,}자 · 같음")
        return 0
    dst.write_text(new, encoding="utf-8")
    if "--flat" not in sys.argv:
        js_out.write_text(brain, encoding="utf-8")
    print(f"두뇌 {len(files)}파일 · 이름 {len(names)}개 · {len(body):,}자 → {dst.name} ({len(new):,}자)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
