# 쿠리(앱 안 Claude 채팅, 12/10 이름 오더 → 쿠리) 학습 자료 묶기 — 12/10 KM "이거 다 오더 학습자료로 넣어줘"
# 매장 자료(레시피·프랩·품목 단가·프로모션·운영 규칙)는 공개 저장소에 두지 않습니다. 이 스크립트에는 자료가 없고,
# KM이 준 파일을 읽어 시트 키 kb.core(늘 보내는 규칙 글) · kb.chunks(질문마다 골라 보내는 조각)에 넣을 JSON을 만듭니다.
# 사용: python3 tools/oder_kb.py --core core.txt --rag mfg_knowledge_rag.json --inv live_inventory_cache.json --promo store_promotions.json --out kb.json
#  조각 = {t: 제목, k: 찾는 말(띄어쓰기·기호 뺀 소문자, | 로 이음), x: 본문}. 군산점 자료(gunsan_*)는 우리 매장 것이 아니라 넣지 않음.
#  품목 캐시의 재고(stock)는 그 날짜 값이라 넣지 않음(지금 재고는 앱 계산을 씀). 단가는 '(자료 날짜) 기준'으로 붙임.
import argparse, json, re

ap = argparse.ArgumentParser()
for a in ("core", "rag", "inv", "promo", "out"): ap.add_argument("--" + a, required=a in ("core", "rag", "out"))
A = ap.parse_args()
norm = lambda s: re.sub(r"[^0-9a-z가-힣]", "", str(s or "").lower())
clip = lambda s, n: s if len(s) <= n else s[: n - 1] + "…"
rag = json.load(open(A.rag, encoding="utf-8"))
alias = {}
for k, ids in (rag.get("idx") or {}).items():
    if len(k) < 2 or k.isdigit(): continue
    for i in str(ids).split("|"): alias.setdefault(i, set()).add(k)
chunks = []
def add(t, keys, x):
    ks = sorted({n for n in (norm(k) for k in keys) if len(n) >= 2 and not re.fullmatch(r"\d+(tb|tsp|oz|cup|cc|g|kg|ea|ml|portion|바퀴|회)?|asneeded", n)})  # 숫자·분량만인 말은 뺌
    chunks.append({"t": t, "k": "|".join(ks), "x": x})

def ing_line(ing):
    out = []
    for r in ing or []:
        r = [str(v).strip() for v in (r if isinstance(r, list) else [r]) if str(v).strip()]
        if r: out.append(" ".join(r))
    return " · ".join(out)

def menu(m, kind):
    name, ko, code = m.get("name", ""), m.get("ko", ""), m.get("code", "")
    head = f"[{kind} {code} {ko or name}{' / ' + name if ko and name and ko != name else ''}{' · ' + m['cat'] if m.get('cat') else ''}]"
    x = head + " 재료: " + ing_line(m.get("ing"))
    if m.get("yield"): x += f" | 수율 {m['yield']}"
    if m.get("shelf"): x += f" | 유통 {m['shelf']}"
    if m.get("plate"): x += f" | 그릇 {m['plate']}"
    if m.get("steps"): x += " | 만드는 법: " + clip(" ".join(f"{i + 1}) {s}" for i, s in enumerate(m["steps"])), 900)
    if m.get("ccp"): x += " | 주의: " + clip(" ".join(m["ccp"]), 300)
    ings = [r[0] for r in (m.get("ing") or []) if isinstance(r, list) and r]
    add(head.strip("[]"), [name, ko, code, *(alias.get(m.get("id"), ())), *ings], x)

for m in rag.get("menus", []): menu(m, "라인 레시피")
for m in rag.get("nov", []): menu(m, "11월 신메뉴·프로모션 레시피")
for m in rag.get("custom", []): menu(m, "매장 레시피")
for p in rag.get("prep", []):
    bits = [f"구역 {p['sec']}" if p.get("sec") else "", f"팬 {p['pan']}" if p.get("pan") else "", f"단위 {p['unit']}" if p.get("unit") else "",
            f"원재료 {p['raw']}" if p.get("raw") else "", f"포션 {p['portion_g']}g" if p.get("portion_g") else "", p.get("memo") or "", "11월 바뀜" if p.get("nov") else ""]
    t = f"프랩 {p.get('code', '')} {p.get('name', '')}" + (f" ({p['en']})" if p.get("en") else "")
    add(t, [p.get("name"), p.get("en"), p.get("code")], f"[{t}] " + " · ".join(b for b in bits if b))
for l in rag.get("lunch", []):
    t = f"런치 스페셜 라인체크 {l.get('ko') or l.get('name')}"
    bits = [f"구역 {l['zone']}" if l.get("zone") else "", f"포션 {l['portion']}" if l.get("portion") else "", f"보관 {l['shelf']}" if l.get("shelf") else "",
            f"온도 {l['temp']}" if l.get("temp") else "", f"품질 {l['quality']}" if l.get("quality") else ""]
    add(t, [l.get("name"), l.get("ko"), "런치", "라인체크"], f"[{t}] " + " · ".join(b for b in bits if b))
if A.inv:
    inv = json.load(open(A.inv, encoding="utf-8"))
    for n, v in inv.items():
        if not re.fullmatch(r"\d{6,}", str(v.get("code") or "")): continue  # 표 머리·메모 줄은 뺌
        pr = f" · 단가 {int(v['price']):,}원({v.get('date') or '자료'} 기준)" if isinstance(v.get("price"), (int, float)) else ""
        add(f"품목 {n}", [n, v.get("code"), v.get("vendor")], f"[품목 {n}] 코드 {v['code']} · 발주 단위 {v.get('unit') or '-'} · 규격 {v.get('spec') or '-'} · 업체 {v.get('vendor') or '-'}{pr}")
if A.promo:
    pm = json.load(open(A.promo, encoding="utf-8"))
    x = f"[전국 프로모션 · {pm.get('month', '')} 자료, 지난 것일 수 있음 — 지금 것은 매장 자료의 '본사 프로모션'을 먼저] " + " · ".join(f"{p['title']} ({p['period']}): {p['detail']}" for p in pm.get("nationwide", []))
    add("프로모션", ["프로모션", "할인", "쿠폰", "이벤트", "행사", *[p["title"] for p in pm.get("nationwide", [])]], x)
core = open(A.core, encoding="utf-8").read().strip()
json.dump({"core": core, "chunks": chunks}, open(A.out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("핵심 글", len(core), "자 · 조각", len(chunks), "개 ·", len(json.dumps(chunks, ensure_ascii=False)), "자")
