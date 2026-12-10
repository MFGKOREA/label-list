# 쿠리 학습 자료에 PDF(매뉴얼·레시피북·POS 안내·시험 정리)를 조각으로 더하기 — 12/10 KM "쿠리 학습"(PDF 10개)
# 자료는 공개 저장소에 두지 않습니다. 이 스크립트에는 자료가 없고, KM이 준 PDF를 읽어 tools/oder_kb.py 가 만든 kb.json 에 docs(시트 kb.docs)로 붙입니다.
# 사용: python3 tools/kuri_docs.py --kb kb.json --out kb2.json --doc "manual|쿠리 매뉴얼 지식|a.pdf" --doc "recipe|라인 레시피 11/27|b.pdf" ...
#  종류: manual = 두 단 편집 정리 문서(1쪽 목차의 'N 제목' 줄로 단원을 나눔) · recipe = 레시피북(한 쪽 = 한 레시피, 표 모양 유지)
#        pages = 그 밖(쪽 단위, 길면 줄 단위로 나눔)
#  조각 = {t: 제목, k: 찾는 말(띄어쓰기·기호 뺀 소문자, | 로 이음), x: 본문}. 본문은 1,400자 안팎으로 자름(질문마다 10,000자까지 골라 보냄).
#  '작성자' 같은 사람 이름 줄은 뺌.
import argparse, json, re, subprocess

ap = argparse.ArgumentParser()
ap.add_argument("--kb", required=True); ap.add_argument("--out", required=True)
ap.add_argument("--doc", action="append", required=True)
ap.add_argument("--max", type=int, default=1400)
A = ap.parse_args()
norm = lambda s: re.sub(r"[^0-9a-z가-힣]", "", str(s or "").lower())
SKIP = re.compile(r"(작성자|승인자|작성부서)\s")

def pdf_pages(path, layout):
    n = int(re.search(r"Pages:\s+(\d+)", subprocess.run(["pdfinfo", path], capture_output=True, text=True).stdout).group(1))
    out = []
    for i in range(1, n + 1):
        args = ["pdftotext", "-f", str(i), "-l", str(i)] + (["-layout"] if layout else []) + [path, "-"]
        out.append(subprocess.run(args, capture_output=True, text=True).stdout)
    return out

def tight(s):  # 줄 앞뒤·여러 칸 공백 정리, 빈 줄 하나로
    lines = [re.sub(r"[ \t ]+", " ", l).strip() for l in s.split("\n")]
    lines = [l for l in lines if l and not SKIP.search(l)]
    return "\n".join(lines)

def words(s):
    return [w for w in (norm(x) for x in re.split(r"[\s,.?!·()\/\[\]\"'~:;|<>]+", s)) if len(w) >= 2 and not w.isdigit()]

chunks_out = []
def add(t, keys, x):
    seen, ks, extra = set(), [], []
    for k in keys:
        n = norm(k)
        if len(n) >= 2 and n not in seen and not re.fullmatch(r"\d+(tb|tsp|oz|cup|cc|g|kg|ea|ml|분|초|일|회|개)?", n):
            seen.add(n); ks.append(n)
    # 붙여 쓴 이름도 찾게: '매드 오일(Mad Oil)' → 매드오일, 앞부분 한글 두 낱말 이어 붙임
    head = x[:400]
    for m in re.finditer(r"([가-힣][가-힣 ]{1,24}[가-힣])\s*\(", x): extra.append(m.group(1))
    hw = re.findall(r"[가-힣]{1,8}", head)
    extra.extend(a + b for a, b in zip(hw, hw[1:]))
    for e in extra:
        n = norm(e)
        if len(n) >= 3 and n not in seen: seen.add(n); ks.append(n)
    if "변경" in t: ks.extend(["바뀐", "바뀌었", "바뀜", "달라진", "개정", "변경점", "새로"])
    chunks_out.append({"t": t, "k": "|".join(ks)[:4000], "x": x})

def split_long(body, mx):  # 줄 단위로 mx 안쪽 덩어리
    parts, cur = [], ""
    for l in body.split("\n"):
        while len(l) > mx:
            parts.append((cur + "\n" + l[:mx]).strip()) if cur else parts.append(l[:mx]); cur = ""; l = l[mx:]
        if len(cur) + len(l) + 1 > mx and cur: parts.append(cur); cur = l
        else: cur = (cur + "\n" + l) if cur else l
    if cur: parts.append(cur)
    return parts

def col_pages(path):  # 두 단 편집: 글자 좌표로 왼쪽 단 → 오른쪽 단 순서, 같은 높이 낱말은 한 줄(표의 품목 ↔ 값 짝 유지), 줄 사이가 넓으면 빈 줄
    import logging, pdfplumber
    logging.getLogger("pdfminer").setLevel(logging.ERROR)
    out = []
    with pdfplumber.open(path) as pdf:
        for pg in pdf.pages:
            mid, ws, txt = pg.width / 2, pg.extract_words(x_tolerance=1.5), []
            ws = [w for w in ws if w["top"] < pg.height - 28]  # 쪽 아래 머리글('… · N / 45') 뺌
            for side in (0, 1):
                lines = []
                for w in sorted((w for w in ws if (w["x0"] < mid - 2) == (side == 0)), key=lambda w: (w["top"], w["x0"])):
                    if lines and abs(w["top"] - lines[-1][0]) <= 3: lines[-1][1].append(w)
                    else: lines.append([w["top"], [w], w["bottom"] - w["top"]])
                prev = None
                for top, l, h in lines:
                    if prev is not None and top - prev > h * 1.9: txt.append("")
                    txt.append(" ".join(w["text"] for w in sorted(l, key=lambda w: w["x0"]))); prev = top
                txt.append("")
            out.append("\n".join(txt))
    return out

def do_manual(label, path):
    pages = col_pages(path)
    toc = [m.group(1, 2) for m in re.finditer(r"^(\d{1,2}) (.+)$", pages[0], re.M)]
    heads = {n: t.strip() for n, t in toc}
    foot = re.compile(r"^" + re.escape(label.split()[0][:4]) + r".*\d+ / \d+$")
    sec, buf, secs = "머리말", [], []
    body = [l for p in pages[1:] for l in p.split("\n") if not foot.match(l.strip())]
    for l in body:
        m = re.match(r"^(\d{1,2}) (.+)$", l.strip())
        if m and m.group(1) in heads and norm(m.group(2))[:6] == norm(heads[m.group(1)])[:6]:
            if buf: secs.append((sec, buf))
            sec, buf = f"{m.group(1)} {heads[m.group(1)]}", []
            continue
        buf.append(l)
    if buf: secs.append((sec, buf))
    for sec, lines in secs:
        text = "\n".join(lines)
        blocks = [tight(b) for b in re.split(r"\n\s*\n", text) if tight(b)]
        cur = []
        def flush():
            if not cur: return
            x = "\n".join(cur)
            for part in split_long(x, A.max):
                first = part.split("\n")[0][:60]
                t = f"{label} · {sec} · {first}"
                add(t, [sec, first, *re.findall(r"\(([^()]{2,40})\)", part[:200]), *words(part)], f"[{t}]\n{part}")
        n = 0
        for b in blocks:
            starts_item = bool(re.search(r"\[\d+-\d+\]$|^\S.*\(.+\)\s*\[\d", b.split("\n")[0]))
            if cur and (n + len(b) > A.max or starts_item):
                flush(); cur, n = [], 0
            cur.append(b); n += len(b) + 1
        flush()

def do_recipe(label, path):
    for i, p in enumerate(pdf_pages(path, True), 1):
        body = tight(p)
        if len(body) < 40: continue
        lines = body.split("\n")
        name = short = code = ""
        m = re.search(r"Recipe Name:\s*(.+)", body); name = m.group(1).strip() if m else ""
        m = re.search(r"Short Name:\s*(.+)", body); short = m.group(1).strip() if m else ""
        for l in reversed(lines[-4:]):
            m = re.match(r"^(.*?)\s+(\d{1,2}-\d{1,2})$", l)
            if m: code = m.group(2); name = name or m.group(1).strip(); break
        if not name: name = lines[0][:50]
        name = re.sub(r"\s*(Short Name:.*|WEIGHT.*)$", "", name).strip()
        ings = []
        for l in lines:
            m = re.match(r"^(?:[\d./]+\s?(?:g|kg|cc|ml|ea|TB|tsp|cup|oz|L|portion|Portion|바퀴|회|scoop)\b.*?|As needed)\s+(.+)$", l)
            if m: ings.append(re.sub(r"\s*\(.*$", "", m.group(1)))
        body = "\n".join(l for l in lines if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", l))
        t = f"{label} {code} {short or name}{' / ' + name if short and name != short else ''}".replace("  ", " ")
        for j, part in enumerate(split_long(body, A.max * 2)):  # 레시피는 한 쪽을 통째로(길면 둘로)
            add(t + (f" ({j + 1})" if j else ""), [name, short, code, *ings, *([] if j else words(part)[:80])], f"[{t}]\n{part}")

def do_pages(label, path):
    pages = [tight(p) for p in pdf_pages(path, True)]
    foot = re.compile(r".{0,40}\b\d+ / \d+$|^\d+$")
    cur, start = "", 1
    for i, p in enumerate(pages, 1):
        p = "\n".join(l for l in p.split("\n") if not foot.fullmatch(l))
        if not p.strip(): continue
        for part in split_long(p, A.max):
            first = next((l for l in part.split("\n") if len(norm(l)) >= 3), part[:40])[:60]
            t = f"{label} · {i}쪽 · {first}"
            add(t, [label, first, *words(part)], f"[{t}]\n{part}")

kb = json.load(open(A.kb, encoding="utf-8"))
before = len(kb["chunks"])
for d in A.doc:
    kind, label, path = d.split("|", 2)
    n0 = len(chunks_out)
    {"manual": do_manual, "recipe": do_recipe, "pages": do_pages}[kind](label, path)
    print(f"{label}: 조각 {len(chunks_out) - n0}개 · {sum(len(c['x']) for c in chunks_out[n0:]):,}자")
# 영어 이름만 있는 조각(프렙 11/27 'Mad Oil' 등)에 한글 이름: 자료 안 '매드 오일(Mad Oil)' 짝을 모아 붙임
alias = {}
for c in kb["chunks"] + chunks_out:
    for m in re.finditer(r"([가-힣][가-힣 ]{0,20}[가-힣])\s*\(([A-Za-z][A-Za-z &'.\-]{2,40})\)", c["x"]):
        e = norm(m.group(2))
        if len(e) >= 4: alias.setdefault(e, set()).add(norm(m.group(1)))
for c in chunks_out:
    m = re.search(r"(?:\d+-\d+ |· )([A-Za-z][A-Za-z &'.\-]+?)(?: \[\d+-\d+\]\]?)?$", c["t"])
    if m and norm(m.group(1)) in alias and not re.search(r"[가-힣]", m.group(1)):
        ko = sorted(alias[norm(m.group(1))])[0]
        c["t"] += f" ({ko})"; c["x"] = c["x"].replace("]\n", f" ({ko})]\n", 1); c["k"] += "|" + ko
    head = norm(c["t"]) + norm(c["x"][:200])
    add_k = [k for e, ko in alias.items() if e in head for k in ko if k not in c["k"]]
    if add_k: c["k"] = (c["k"] + "|" + "|".join(sorted(set(add_k))))[:4500]
print("한글·영어 이름 짝", len(alias))
kb["docs"] = chunks_out  # 시트 kb.docs (서버: 지식 열쇠를 정했으면 열쇠 맞는 폰만) · kb.chunks 는 그대로
json.dump(kb, open(A.out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("kb.chunks", before, "개 그대로 · kb.docs", len(chunks_out), "개 ·", f"{len(json.dumps(chunks_out, ensure_ascii=False)):,}자")
