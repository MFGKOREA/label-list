// ---- 쿠리 두뇌 · 바로 내는 답: 레시피 · 계량 · 몇 타임 ----
// 모델을 안 거치고 그대로 보내는 글. 첫 줄 = 답(굵게), 그 아래 근거 몇 줄. 양이 안 적힌 것은 '적당량', 어림이면 '약'.
const k2SayG_ = (t) => String(t == null ? "" : t).replace(/\d[\d,]*\.\d{2,}(?=\s*(?:g|ml|cc)(?![a-z]))/gi, (m) => { const v = k2V_(m); return k2Num_(v, v < 1 ? 2 : 1); }).replace(/(\d)\s+(?=(?:g|ml|cc|kg|L)(?![a-z]))/g, "$1"); // 12.34g → 12.3g
const k2SayAmt_ = (t) => { const s = k2SayG_(t).trim(); return !s || /^as needed$/i.test(s) ? "적당량" : s.replace(/(\d)\s*(?:orders?|portions?|pcs|ptn)(?![a-z])/gi, "$1오더").replace(/(\d)\s*ea(?![a-z])/gi, "$1개"); };
// 완성량 한 토막: "약 6오더" · "1,000g(10오더)". 적힌 것이 없으면 ""
const k2SayYield_ = (t, orders) => { const s = k2SayAmt_(t).replace(/\s*\(\s*/g, "(").replace(/\s*\)/g, ")"), o = orders > 1 ? k2Num_(orders, 1) + "오더" : ""; return s === "적당량" ? (o ? (Math.abs(orders - Math.round(orders)) > 0.05 ? "약 " : "") + o : "") : o && s.indexOf("오더") < 0 ? s + "(" + o + ")" : s; };
const k2SayNo_ = (r) => { const m = /\(.*?((?:Prep|Line)\s*[^)·]+)\)\s*$/.exec(String(r.title)); return m ? m[1].trim() : ""; }; // "달빛 소스 (Moon Sauce · Prep 9-1)" → "Prep 9-1"
const K2_SAY_W = /몇\s*(?:그램|그람|g(?![a-z])|키로|킬로|kg|리터|ml|밀리)|무게|총량|몇\s*오더|몇\s*(?:인분|개)\s*(?:나|분)|얼마나\s*나/i, K2_SAY_HOW = /만드는|만들어|어떻게|방법|순서|조리|공정|굽|삶|튀기|몇\s*분|시간|온도/, K2_SAY_LIFE = /유통|쉘프|며칠|몇\s*일|언제까지|기한|보관/, K2_SAY_USE = /어디(?:에)?\s*(?:써|쓰|들어)|무슨\s*메뉴|어떤\s*메뉴|들어가는\s*메뉴/;

// 주의 글에서 한 번에 만들 양을 정한 문장만: "작은 팬을 쓴다. *4타임 이상은 권장하지 않는다." → 뒤 문장
const k2SayCare_ = (a) => { const S = [].concat.apply([], (a || []).map((t) => String(t).replace(/다\.\s+/g, "다.\n").split(/\s*\*\s*|\n/))).map((t) => t.trim()).filter(Boolean), m = S.filter((t) => /이상|최대|권장|금지|이하/.test(t)); return (m.length ? m : S).join(" / "); };
// 레시피 한 장. q = 질문 글: 무게 · 유통기한 · 만드는 법을 물었으면 그것부터
function k2RecSay_(E, r, q) {
  if (!r || !r.ok || !r.ing.length) return "";
  const t = String(q || ""), nm = k2RecSt_(r.title), no = k2SayNo_(r), prep = r.kind === "prep", yd = prep ? k2SayYield_(r.yield, r.orders) : "", one = prep && r.eaG && r.orders > 1 ? "1오더 약 " + k2Num_(r.eaG, 1) + "g" : "", g = r.yq && r.yq.g, L = [], src = no ? " (" + no + ")" : "";
  const gone = r.gone ? ["- 지금은 안 파는 메뉴예요" + (r.gone.from ? "(" + k2Md_(r.gone.from) + "부터" + (r.gone.to ? " " + r.gone.to + "로 바뀜" : "") + ")" : "")] : [];
  if (prep && K2_SAY_LIFE.test(t) && !/레시피|재료|뭐\s*들|계량/.test(t)) return r.shelf ? "**" + k2J_(nm, "은는") + " 유통기한이 " + r.shelf + "일이에요.**" + src : "**" + nm + " 레시피에는 유통기한이 안 적혀 있어요.**" + src;
  if (prep && K2_SAY_W.test(t) && (g || r.sum.g || r.orders > 1)) {
    const main = r.ing.filter((x) => x.q)[0], part = r.sum.part.length;
    L.push("**" + nm + " 1타임은 " + (/오더|인분/.test(t) && r.orders > 1 ? k2Num_(r.orders, 1) + "오더" : g ? "완성 " + k2Num_(g, 1) + "g" : r.sum.g ? (part ? "무게가 적힌 재료만 합 " : "재료 합 ") + k2Num_(r.sum.g, 1) + "g" : k2Num_(r.orders, 1) + "오더") + "이에요.**" + (main ? " (" + main.n + " " + k2SayAmt_(k2RecAmt_(main)) + " 기준)" : ""));
    const b = [r.orders > 1 ? k2Num_(r.orders, 1) + "오더" : "", one, g && r.sum.g && Math.abs(r.sum.g / g - 1) > 0.01 ? "재료 합 " + k2Num_(r.sum.g, 1) + "g" : ""].filter(Boolean); if (b.length) L.push("- " + b.join(" · ")); return L.join("\n");
  }
  const how = K2_SAY_HOW.test(t), use = K2_SAY_USE.test(t);
  L.push("**" + nm + " 레시피예요.** " + (prep ? "1타임(1X) 기준" : "메뉴 1개 기준") + src);
  r.ing.forEach((x) => L.push("- " + x.n + " " + k2SayAmt_(k2RecAmt_(x)))); r.tell.forEach((x) => L.push("- " + x));
  const tail = [yd ? "완성 " + yd : "", one, r.shelf ? "유통기한 " + r.shelf + "일" : ""].filter(Boolean); if (tail.length) L.push(tail.join(" · "));
  if (r.memo.length) L.push("매장 메모: " + r.memo.join(" · "));
  if (how && r.steps.length) { L.push("만드는 법"); r.steps.forEach((s, i) => L.push((/^\W*\d+[.)]/.test(s) ? "" : i + 1 + ". ") + s)); } if (how && r.time.length && !r.steps.length) L.push("시간: " + r.time.join(" / "));
  if (r.points.ccp.length) L.push("주의: " + r.points.ccp.slice(0, 3).join(" / "));
  if (use && prep) { const on = r.usedBy.filter((u) => !u.gone); L.push("쓰는 메뉴 " + on.length + "개" + (on.length ? ": " + on.map((u) => k2RecSt_(u.title)).join(", ") : "")); }
  return L.concat(gone).join("\n");
}
// 다시 계량한 값 전부. by = 무엇으로 맞췄나(첫 줄 말)
function k2ScaleSay_(E, r, s, by) {
  if (!r || !r.ok || !s || !s.ok) return "";
  const b = by || {}, nm = k2RecSt_(s.title), no = k2SayNo_(s), one = s.kind === "line" ? "레시피" : "1타임", x = k2RecF_(s.factor), w = /^기준 (.+?) [\d.,]+\S* → (\S+) = /.exec(s.why || "");
  const head = b.ing != null && w ? nm + ", " + w[1] + " " + w[2] + " 기준 계량이에요.** (" + one + "의 " + x + ")" : b.orders != null ? nm + " " + k2Num_(k2V_(b.orders), 1) + (s.kind === "line" ? "개분" : "오더") + " 계량이에요.** (" + one + "의 " + x + ")" : b.total != null ? nm + ", 완성 " + k2Num_(k2V_(b.total), 2) + (b.u || "") + " 기준 계량이에요.** (" + one + "의 " + x + ")" : nm + " " + k2Num_(s.factor, 3) + "배합 계량이에요.**";
  const L = ["**" + head]; s.rows.forEach((v) => L.push("- " + v.n + " " + k2SayAmt_(v.out)));
  const yd = s.kind === "line" ? "" : k2SayYield_(s.yieldOut, s.orders).replace(/(\d+\.\d+)(?=오더)/, (m) => k2Num_(Number(m), 1)), tail = [yd ? "완성 " + yd : "", s.shelf ? "유통기한 " + s.shelf + "일" : ""].filter(Boolean); if (tail.length || no) L.push(tail.join(" · ") + (no ? (tail.length ? " " : "") + "(" + no + ")" : ""));
  s.notes.filter((n) => !/^레시피 완성량/.test(n)).forEach((n) => L.push("- 참고: " + n)); if (s.care.length) L.push("- 주의: " + k2SayCare_(s.care)); return L.join("\n");
}
// 메뉴 N개면 몇 타임 · 몇 팩. brief = 되묻기에 한 줄로
function k2NeedSay_(E, n, brief) {
  if (!n || !n.ok) return "";
  const what = k2RecSt_(n.title) + " " + k2Num_(n.orders, 1) + n.u, x2 = (w) => (w.x2 ? "2X로 하면 " + w.x2.n + "번" + (w.x2.one && w.x2.two ? "(2X " + w.x2.two + "번 + 1X " + w.x2.one + "번)" : "") : ""), q = (w) => (w.batches != null ? (w.est ? "약 " : "") + k2Q_(w.batches) + w.unit : k2SayAmt_(w.total)), up = (w) => (w.batches != null && Math.abs(w.exact - w.batches) > 0.005 ? "정확히 " + k2Num_(w.exact, 2) + w.unit + "이라 올림" : "");
  const pk = (x) => (x.packs ? k2RecUnT_(x.packs) : k2SayAmt_(x.total || x.need)), same = n.kind === "prep", L = [], why = (w) => { if (w.why) L.push("- " + w.why); if (x2(w)) L.push("- " + x2(w)); if (w.care && w.care.length && !(w.batches < 3)) L.push("- 주의: " + k2SayCare_(w.care)); };
  const gone = n.gone ? "\n- 지금은 안 파는 메뉴예요" : "";
  if (n.rawOnly && n.rawOnly.length) { // 원재료 하나를 물음: 몇 팩인지가 답
    const x = n.rawOnly[0], w = n.rows[0]; L.push("**" + what + "면 " + n.rawOnly.map((y) => y.dn + " " + pk(y)).join(", ") + (/[팩박개장봉통병캔]$/.test(pk(x)) ? "이에요.**" : "예요.**")); if (brief) return L[0] + gone;
    L.push("- " + n.rawOnly.map((y) => y.of).join(", ") + (w && up(w) ? "(" + up(w) + ")" : "")); if (w && w.why) L.push("- " + w.why); return L.join("\n") + gone;
  }
  const all = n.rows.length + n.items.length + n.sub.length;
  if (all === 1 && n.rows.length && !n.rows[0].menusOf) { const w = n.rows[0]; if (brief) return "**" + w.nm + " " + q(w) + "이에요.**" + (w.x2 ? " 2X로 하면 " + w.x2.n + "번이에요." : "") + gone; L.push("**" + (same && n.u === "타임" ? k2RecSt_(n.title) + " " + q(w) : what + (same ? "면 " : "면 " + w.nm + " ") + q(w)) + "이에요.**" + (up(w) ? " (" + up(w) + ")" : "")); why(w); if (same && n.u === "타임") w.raw.forEach((x) => L.push("- " + x.dn + " " + (x.need ? k2SayAmt_(x.need) : pk(x)) + (x.need && x.packs ? "(" + pk(x) + ")" : ""))); return L.join("\n") + gone; }
  if (all === 1 && n.items.length) { const x = n.items[0]; return "**" + what + "면 " + x.dn + " " + k2SayAmt_(x.total) + (x.packs && pk(x) !== k2SayAmt_(x.total) ? "(" + pk(x) + ")" : "") + " 필요해요.**" + gone; }
  L.push("**" + what + (n.u === "타임" ? "" : "분") + " 준비량이에요.** (지금 재고는 안 뺀 값)");
  n.rows.forEach((w) => L.push("- " + (w.menusOf ? "[" + w.menusOf.slice(0, 3).join(", ") + (w.menusOf.length > 3 ? " 등 " + w.menusOf.length + "개 메뉴" : "") + "] " : "") + w.nm + " " + q(w) + (w.batches != null && w.total && !/오더$/.test(k2SayAmt_(w.total)) ? "(" + k2SayAmt_(w.total) + ")" : "")));
  if (n.items.length) { L.push("바로 쓰는 재료"); n.items.forEach((x) => L.push("- " + x.dn + " " + k2SayAmt_(x.total) + (x.packs && !/^약/.test(pk(x)) && pk(x) !== k2SayAmt_(x.total) ? "(" + pk(x) + ")" : ""))); }
  if (n.sub.length) { L.push("프랩 안에 들어가는 프랩"); n.sub.forEach((w) => L.push("- " + w.nm + " " + q(w) + " (" + w.of + "에 들어감)")); }
  if (n.skip.length) L.push("양이 숫자로 안 적힌 재료: " + n.skip.join(", ")); n.notes.forEach((x) => L.push("- 참고: " + x)); return L.join("\n") + gone;
}

// ---- 바로 내는 답: 입고 · 발주 달력 ----
const k2SayQ_ = (x) => x.dn + " " + k2Q_(x.qty) + (x.unit || ""), k2SayV_ = (byV) => byV.map((x) => x.vn + " " + x.n).join(" · ");
const k2SayTo_ = (E, d) => (d === E.today ? "오늘 " : "") + k2Md_(d) + " " + K2_ARR_CUT + "까지";
// 앞날 재고가 모자랄 수 있는 것 먼저, 나머지는 이름만
const k2SayNames_ = (L) => L.map((i) => i.dn + (i.sh ? "(" + k2Md_(i.sh) + "부터 모자랄 수 있음)" : "")).join(" · ");
// 그날 안 들어오는 것: 식자재는 이름까지 전부, 주류 · 음료 · 소모품 · 세제는 개수로 묶음(물었거나 모자랄 것은 이름까지)
function k2NotArrSay_(E, r, q) {
  if (!r || !r.ok || r.when === "지난") return ""; const nm = k2DayName_(E, r.d), its = new Map(k2Items_(E).map((i) => [i.key, i])), sup = /소모품|세제|비품|음료|주류|와인|전부|다\s?(?:보여|알려|말해)/.test(String(q || "")), L = [], foot = new Map(), add = (vn, o, d) => { const k = k2SayTo_(E, o) + " → " + k2Md_(d); if (!foot.has(k)) foot.set(k, []); if (foot.get(k).indexOf(vn) < 0) foot.get(k).push(vn); };
  const cat = (i) => { const it = its.get(i.key); return it ? k2ArrPut_(E, it, it.name, i.vendor)[1] : "식자재"; }, V = r.none.map((x) => ({ x: x, items: x.items || [], none: true })).concat(r.come.map((x) => ({ x: x, items: (x.items || []).concat(x.rare || []) })));
  const all = k2Sum_(V.map((v) => v.items.length)); if (!all && !r.none.length) return "";
  L.push("**" + nm + "에 안 들어오는 품목은 " + all + "개예요.**" + (r.n ? " 들어오는 것은 " + r.n + "개(" + k2SayV_(r.byV) + ")예요." : " 그날 들어오기로 잡힌 것은 아직 없어요."));
  const etc = { "주류·음료": [], 소모품: [], 세제: [] }, food = V.map((v) => { const keep = []; v.items.forEach((i) => { const c = cat(i); if (!sup && etc[c] && !i.sh) etc[c].push(i); else keep.push(i); }); return { x: v.x, none: v.none, items: keep, of: v.items.length }; }).sort((a, b) => b.items.length - a.items.length);
  food.forEach((v) => {
    if (v.none && !v.items.length && v.of) return; // 모두 '그 밖에'로 묶은 소모품 · 세제 업체
    if (v.none) { L.push("**" + v.x.vn + " · 이날 안 와요**" + (v.items.length ? " " + v.items.length + "개" : "") + " · " + v.x.why); if (v.items.length) { L.push(k2SayNames_(v.items)); if (v.x.nextOrder) add(v.x.vn, v.x.nextOrder, v.x.nextDeliv); } return; }
    if (!v.x.items) { L.push("**" + v.x.vn + " · 아직 발주 전이에요** " + k2SayTo_(E, v.x.open) + " 넣으면 이날 와요"); return; }
    if (!v.items.length) return; L.push("**" + v.x.vn + " " + v.items.length + "개**\n" + k2SayNames_(v.items)); const nx = k2ArrNext_(E, v.x.v); if (nx) add(v.x.vn, nx.order, nx.deliv);
  });
  const e = Object.keys(etc).filter((k) => etc[k].length).map((k) => k + " " + etc[k].length + "개"); if (e.length) L.push("그 밖에 안 오는 것: " + e.join(" · "));
  const f = Array.from(foot).map((x) => "- " + x[1].join(" · ") + ": " + x[0] + " 입고"); if (f.length) L.push("지금 시키면"); return L.concat(f).join("\n");
}
// 품목 · 업체가 언제 오나. r.d = 물은 날(그날 오는지가 답)
function k2ItemArrSay_(E, r, q) {
  if (!r || !r.ok || !r.rows.length || (r.kind === "item" && r.rows.length > 3)) return ""; const yes = /뭐|무엇|뭘|언제|몇|얼마|목록|알려|보여/.test(String(q || "")) ? "" : "네, ", T = E.today, a = r.d ? k2Arr_(E, r.d) : null, out = []; if (a && !a.ok) return "";
  const u1 = (u) => (u.d === T ? "오늘 " : "") + k2Md_(u.d) + " " + k2Q_(u.q) + u.unit + (u.src === "MIS" ? "" : "(앱 발주칸 · MIS 확정 전)"), nxt = (n) => (n && n.order ? "지금 시키면 " + k2SayTo_(E, n.order) + " → " + k2Md_(n.deliv) + "에 들어와요" : "");
  if (r.kind === "vendor") r.rows.forEach((x) => {
    const L = []; if (a) { const p = k2ArrPick_(E, a, { vendor: x.v }); L.push(p.n ? "**" + yes + k2DayName_(E, r.d) + "에 " + x.vn + " " + p.n + "개 " + (r.d < T ? "들어왔어요" : "들어와요") + ".**\n" + p.rows.map(k2ArrLine_).join("\n") : "**" + k2DayName_(E, r.d) + "에는 " + x.vn + " 입고가 없어요.**"); if (!p.n) { const s = k2Sched_(E, r.d), z = s.ok ? s.none.filter((y) => y.v === (x.via || x.v))[0] : null; if (z && z.why) L.push("- " + z.why); } p.notes.forEach((n) => L.push("- " + n)); if (p.n) { out.push(L.join("\n")); return; } }
    const f = x.up.filter((u) => u[0] >= T); if (!a) L.push(f.length ? "**" + x.vn + " 다음 입고는 " + (f[0][0] === T ? "오늘 " : "") + k2Md_(f[0][0]) + " " + f[0][1] + "개예요.**" : "**" + x.vn + "에서 지금 들어올 것으로 잡힌 게 없어요.**"); const rest = a ? f : f.slice(1);
    if (rest.length) L.push("- " + (a ? "다음 입고: " : "그다음: ") + k2ArrUpTxt_(E, rest)); if (nxt(x.next)) L.push("- " + nxt(x.next)); if (x.due.length) L.push("- 왔어야 하는데 입고현황을 아직 못 받은 것: " + k2ArrUpTxt_(E, x.due)); const c = k2ArrVen_(E, x.via || x.v); if (c.memo) L.push("- 안내: " + c.memo); out.push(L.join("\n"));
  });
  else r.rows.forEach((x) => {
    const L = [], fut = x.up.filter((u) => u.d > T), now = x.up.filter((u) => u.d === T), hit = a ? a.rows.filter((y) => y.key === x.key) : [];
    if (a && r.d !== T) L.push(hit.length ? "**" + yes + k2J_(x.dn, "은는") + " " + k2DayName_(E, r.d) + "에 " + hit.map((y) => k2Q_(y.got != null ? y.got : y.qty) + y.unit).join(" + ") + " " + (r.d < T ? "들어왔어요" : "들어와요") + ".**" + (hit.some((y) => y.src !== "MIS") ? " (앱 발주칸 · MIS 확정 전)" : "") : "**" + k2DayName_(E, r.d) + "에는 " + x.dn + (r.d < T ? "가 안 들어왔어요.**" : "가 안 들어와요.**").replace(/^가/, k2J_(x.dn, "이가").slice(x.dn.length)));
    else L.push(now.length ? "**" + k2J_(x.dn, "은는") + " 오늘 " + now.map((u) => k2Q_(u.q) + u.unit).join(" + ") + " 들어와요.**" : fut.length ? "**" + k2J_(x.dn, "은는") + " " + k2DayName_(E, fut[0].d) + "에 " + k2Q_(fut[0].q) + fut[0].unit + " 들어와요.**" + (fut[0].src === "MIS" ? "" : " (앱 발주칸 · MIS 확정 전)") : "**" + k2J_(x.dn, "은는") + " 지금 시켜 둔 것이 없어요.**");
    const rest = (now.length && !(a && r.d !== T) ? fut : a && r.d !== T ? x.up.filter((u) => u.d !== r.d) : fut.slice(1)); if (rest.length) L.push("- " + (now.length && !(a && r.d !== T) ? "다음: " : a && r.d !== T ? "이미 시킨 것: " : "그다음: ") + rest.map(u1).join(" · "));
    if (!fut.length && nxt(x.next)) L.push("- " + nxt(x.next)); if (x.due.length) L.push("- 왔어야 하는데 입고현황을 아직 못 받은 것: " + x.due.map(u1).join(" · "));
    if (x.last.length) L.push("- 마지막 입고 " + k2Md_(x.last[0].d) + " " + k2Q_(x.last[0].q) + x.last[0].unit + (x.last[0].how === "입고" ? "" : "(" + x.last[0].how + ")")); if (x.sh) L.push("- 폰 예상으로는 " + k2Md_(x.sh) + "부터 모자랄 수 있어요"); out.push(L.join("\n"));
  });
  return out.join("\n\n");
}
// 오늘 들어온 것 가운데 재고에 아직 안 넣은 것
function k2UnsetSay_(E, r) {
  if (!r || !r.ok) return ""; if (!r.of) return "**오늘 들어오기로 잡힌 입고가 없어요.** (" + r.src + ")"; if (!r.n) return "**오늘 입고 " + r.of + "개는 재고에 다 들어가 있어요.** (" + r.src + ")" + (r.est.length ? "\n- 직접 세지는 않고 예상 재고에 더해진 것: " + r.est.map(k2SayQ_).join(" · ") : "");
  return "**오늘 입고 " + r.of + "개 가운데 재고에 아직 안 넣은 것은 " + r.n + "개예요.** (" + r.src + ")\n" + r.rows.map((x) => "- " + k2SayQ_(x)).join("\n");
}
// 시킨 것과 온 것
function k2OrdDiffSay_(E, r) {
  if (!r || !r.ok) return ""; const d = k2DayName_(E, r.d); if (!r.n && !r.same) return ""; const tail = [r.same ? "그대로 온 것 " + r.same + "개" : "", r.unk ? "그날 주문 기록이 없어 못 견준 것 " + r.unk + "개" : ""].filter(Boolean).join(" · ");
  if (!r.n) return "**" + d + " 입고는 시킨 것 " + r.same + "개가 그대로 왔어요.** (" + r.src + ")" + (r.unk ? "\n- " + tail : "");
  return "**" + d + " 입고에서 시킨 것과 다른 게 " + r.n + "개예요.** (" + r.src + ")\n" + r.rows.map((x) => k2ArrLine_(x) + (x.later.length ? " · 그 뒤 " + x.later.map((g) => k2Md_(g[0]) + " " + k2Q_(g[1]) + x.unit).join(" · ") + " 받음" : "")).join("\n") + (tail ? "\n" + tail : "");
}
// 업체 휴무 · 발주 요일(업체를 말했을 때)
function k2CalSay_(E, v) {
  const c = k2ArrVfind_(E, v || "")[0]; if (!v || !c) return ""; const m = c.via ? k2ArrVen_(E, c.via) : c, nx = k2ArrNext_(E, m.v), off = m.off.filter((x) => x >= E.today), L = [];
  L.push(off.length ? "**" + k2J_(c.vn, "은는") + " " + off.map(k2Md_).join(" · ") + "에 발주를 안 받아요.**" : "**" + k2J_(c.vn, "은는") + " 앞으로 잡힌 휴무가 없어요.**"); if (c.via) L.push("- " + m.vn + " 주문에 함께 들어와요");
  if (m.memo) L.push("- 안내: " + m.memo); L.push("- 발주 요일 → 입고 요일: " + k2ArrMapTxt_(m)); if (nx) L.push("- 다음 발주 " + k2SayTo_(E, nx.order) + " → " + k2Md_(nx.deliv) + " 입고" + (nx.after ? ", 그다음 발주분은 " + k2Md_(nx.after) : "")); return L.join("\n");
}

// ---- 바로 내는 답: 기간 매출 · 비교 · 메뉴 판매 ----
const k2SayPc_ = (x) => { const s = k2SalCut_(Math.abs(x)); return s === "0%" ? "거의 같아요" : s + (x > 0 ? " 높아요" : " 낮아요"); }, k2SayPcd_ = (x) => { const s = k2SalCut_(Math.abs(x)); return s === "0%" ? "거의 같았어요" : s + (x > 0 ? " 높았어요" : " 낮았어요"); };
// 기간 매출: 합계(또는 포캐스트 대비) → 가장 벗어난 날 → 날마다(2주까지)
function k2SalesSay_(E, r, q) {
  if (!r || !r.ok || !r.n || r.asked.from === r.asked.to) return ""; const t = String(q || ""), f = r.fc, cu = /객수|손님|고객|몇\s?명/.test(t), aov = /객단가|인당/.test(t), fc = /포캐스트|포케스트|forecast|예상|목표|대비/i.test(t) && f, sp = k2SalSpan_(E, { from: r.from, to: k2SalLast_(r) || r.to, dow: r.dow }), L = [], day = r.days.filter((x) => x.done);
  if ((cu && !r.cust) || (aov && !r.aov)) return "";
  if (aov) L.push("**" + sp + " 객단가는 " + k2SalWon_(r.aov) + "이에요.**");
  else if (cu) L.push("**" + sp + " 객수는 모두 " + k2SalN_(r.cust.sum) + "이에요.** 하루 평균 " + k2SalN_(r.cust.avg) + (r.cust.n < r.n ? "(객수 기록이 있는 " + r.cust.n + "일)" : ""));
  else if (fc) L.push("**" + sp + " Gross는 포캐스트보다 " + k2SayPcd_(f.pct) + ".**", "- 실제 " + k2SalWon_(f.act) + " · 포캐스트 " + k2SalWon_(f.sum) + (f.n < r.n ? " (포캐스트가 있는 " + f.n + "일끼리)" : ""));
  else L.push("**" + sp + " Gross 합계는 " + k2SalWon_(r.sum) + "이에요.** 하루 평균 " + k2Man_(r.avg));
  if (fc) L.push("- 가장 벗어난 날은 " + k2SalMd_(f.far) + " " + k2SalPc_(f.far.pct) + "(실제 " + k2Man_(f.far.gross) + " · 포캐스트 " + k2Man_(f.far.fc) + ") · 실제가 위였던 날 " + f.up + "일, 아래 " + f.down + "일");
  else if (cu || aov) L.push("- Gross 합계 " + k2SalWon_(r.sum));
  else { if (f) L.push("- 포캐스트 합 " + k2SalWon_(f.sum) + "보다 " + k2SayPcd_(f.pct) + (f.n < r.n ? "(포캐스트가 있는 " + f.n + "일끼리)" : "")); L.push("- 가장 큰 날 " + k2SalMd_(r.max) + " " + k2SalWon_(r.max.gross) + " · 가장 작은 날 " + k2SalMd_(r.min) + " " + k2SalWon_(r.min.gross)); }
  if (day.length > 1 && day.length <= 14) L.push("- 날마다: " + day.map((x) => k2SalMd_(x) + " " + (cu ? (x.cust == null ? "기록 없음" : k2SalN_(x.cust)) : aov ? (x.aov ? k2SalWon_(x.aov) : "모름") : fc ? (x.fc ? k2SalPc_(x.pct) : "포캐스트 없음") : k2Man_(x.gross))).join(" · "));
  r.part.forEach((x) => L.push("- " + k2SalLab_(E, x) + "은 " + k2SalWon_(x.gross) + "(" + k2SalKind_(E, x) + ")라 넣지 않았어요")); if (r.miss.length) L.push("- 매출 기록이 없는 날 " + r.miss.length + "일: " + k2SalMds_(r.miss, 6)); if (r.asked.from < r.from) L.push("- 앱 매출 기록은 " + k2SalD_(E, r.first) + "부터예요");
  if (r.soft.length && r.soft.length <= 3) L.push("- " + k2SalMds_(r.soft, 3) + "은 마감 수집 값이라 확정 전이에요"); return L.join("\n");
}
// 오늘 값을 아직 못 받았을 때: 언제 받는지와 어제 값
function k2NoSaleSay_(E, d, y, q) {
  const next = [12, 16, 20].filter((h) => h > E.hr)[0], w = E.hr < 11 ? "아직 영업 전이라 오늘 매출이 없어요." : "오늘 매출은 아직 받은 값이 없어요.", L = ["**" + w + "** 다음 수집은 " + (next ? next + "시" : "마감 뒤 21:10") + "예요."];
  if (d.fc) L.push("- 오늘 포캐스트 " + k2SalWon_(d.fc)); const s = y && y.gross > 0 ? k2DaySay_(E, y, q) : ""; return L.join("\n") + (s ? "\n\n" + s : "");
}
// 두 기간 비교
function k2SalesCmpSay_(E, r) {
  if (!r || !r.ok || r.mid) return ""; const a = r.a, b = r.b, sp = (s) => k2SalSpan_(E, { from: s.from, to: k2SalLast_(s) || s.to, dow: s.dow }), one = a.n === 1 && b.n === 1, eq = a.n === b.n, far = r.mix > 0.1 && r.dow != null, x = far ? r.dow : eq ? r.sum : r.avg; if (x == null) return "";
  const L = ["**" + sp(a) + " Gross는 " + sp(b) + "보다 " + (far ? "같은 요일끼리 맞춰 " : eq ? "" : "하루 평균으로 ") + k2SayPcd_(x) + ".**", "- " + (one ? "" : eq ? "합계 " : "하루 평균 ") + (eq ? k2SalWon_(a.sum) + " ↔ " + k2SalWon_(b.sum) : k2Man_(a.avg) + "(" + a.n + "일) ↔ " + k2Man_(b.avg) + "(" + b.n + "일)")];
  if (r.dowx != null && Math.abs(r.dowx - (r.dow == null ? x : r.dow)) > 5e-3) L.push("- 공휴일(" + k2SalMds_(a.hol.concat(b.hol), 4) + ")을 빼고 같은 요일끼리 보면 " + k2SalPc_(r.dowx));
  if (r.cust != null) L.push("- " + (one ? "객수 " : "하루 평균 객수 ") + k2SalN_(a.cust.avg) + " ↔ " + k2SalN_(b.cust.avg) + (r.aov == null ? "" : " · 객단가 " + k2SalWon_(a.aov) + " ↔ " + k2SalWon_(b.aov)));
  if (!one) { const w = r.byW.filter((y) => y.pct != null); if (w.length > 1) L.push("- 요일마다: " + w.map((y) => y.w + " " + k2SalPc_(y.pct)).join(" · ")); }
  [a, b].forEach((s) => { s.part.forEach((y) => L.push("- " + k2SalLab_(E, y) + "은 " + k2SalKind_(E, y) + "라 넣지 않았어요")); if (s.miss.length) L.push("- 매출 기록이 없는 날: " + k2SalMds_(s.miss, 6)); }); return L.join("\n");
}
// 메뉴 판매: 물은 메뉴 몇 개 또는 많이 팔린 차례
function k2MenuSay_(E, r, q) {
  if (!r || !r.ok) return ""; const t = String(q || ""), multi = r.days > 1, d = r.from === r.to ? k2DayName_(E, r.from) : k2Md_(r.from) + "~" + k2Md_(r.to), part = r.part.indexOf(r.to) >= 0, src = "(" + (multi ? "마지막 자료 " + k2Md_(r.last) + " " : "") + r.src + ")", L = [], v = (x) => k2MenuVars_(x), avg = (x) => (multi ? " · 하루 " + k2Num_(x.avg, 1) + "개" : "");
  if (r.sel && r.sel.length) {
    r.sel.slice(0, 4).forEach((s) => {
      const n = s.rows.length === 1 ? s.rows[0].m : s.w; if (!s.rows.length) { L.push("**" + d + "에 " + k2J_("'" + n + "'", "은는") + " 팔린 기록이 없어요.**"); return; }
      L.push("**" + d + (part && !multi ? " 지금까지 " : " ") + k2J_(n, "은는") + " " + k2Q_(s.q) + "개 팔렸어요.**" + avg(s) + (s.rows.length === 1 ? v(s.rows[0]) : "")); if (s.rows.length > 1) s.rows.slice(0, 12).forEach((x) => L.push("- " + x.m + " " + k2Q_(x.q) + "개" + v(x)));
      if (multi && r.days <= 14) L.push("- " + k2MenuBy_(r, s.by)); if (s.also.length) L.push("- 이름은 비슷하지만 뺀 것: " + s.also.slice(0, 6).map((x) => x.m + " " + k2Q_(x.q)).join(", "));
    });
  } else {
    const low = /적게|안\s?팔|꼴찌|최저|저조|덜\s?팔/.test(t), all = /전부|전체|다\s|모두|리스트|목록/.test(t), n = all ? r.rows.length : Number((/(?:top|톱|상위|베스트)\s?(\d+)|(\d+)\s?(?:위|개|가지)/i.exec(t) || []).slice(1).filter(Boolean)[0]) || 10, list = (low ? r.rows.slice().reverse() : r.rows).slice(0, Math.min(60, n));
    L.push("**" + d + (part && !multi ? " 지금까지" : "") + " 메뉴 " + r.n + "가지 " + k2Q_(r.q) + "개가 팔렸어요.** " + (low ? "적게 팔린 차례" : all ? "많은 차례" : "많이 팔린 " + list.length + "가지")); list.forEach((x, i) => L.push((i + 1) + ". " + x.m + " " + k2Q_(x.q) + "개" + (multi ? " · 하루 " + k2Num_(x.avg, 1) : "")));
  }
  if (r.miss.length) L.push("- 자료 없는 날: " + r.miss.slice(0, 5).map(k2Md_).join(", ") + (r.miss.length > 5 ? " 외 " + (r.miss.length - 5) + "일" : "")); L.push(src + (part ? " 영업이 끝나면 더 늘어요." : "")); return L.join("\n");
}

// ---- 바로 내는 답: 모자랄 품목 · 품목 하나 ----
// 모자랄 품목: 막을 수 있는 것(무엇을 얼마나 넣나) → 발주로 못 막는 것 → 세어 봐야 아는 것 → 이미 넣은 발주로 풀리는 것
function k2ShortSay_(E, r, by) {
  if (!r || !r.ok || !r.checked) return ""; const nm = (x) => x.dn + (r.byV.length > 1 && !r.filter ? "(" + x.vn + ")" : ""), g = (k) => r.rows.filter((x) => x.fix === k && x.sure), L = [], till = (r.from === r.until ? k2DayName_(E, r.until) + "에" : k2Md_(r.until) + "까지"), when = (x) => (x.d === E.today && x.m >= K2_STK.tol && x.h < E.hr - 0.5 ? "이미 바닥났을 수 있음" : k2StkWhen_(E, x)), can = g("can"), late = g("late"), later = g("later"), old = r.rows.filter((x) => x.fix !== "ord" && !x.sure), ord = r.rows.filter((x) => x.fix === "ord");
  L.push("**" + till + " " + (r.filter ? r.filter + " " : "") + "모자랄 품목은 " + (r.n ? r.n + "개예요.**" + (r.byV.length > 1 ? k2StkByV_(r.byV) : "") : "없어요.**") + (r.over ? " 앱 예상이 " + k2Md_(r.until) + "까지만 있어 거기까지 봤어요." : ""));
  if (by === "vendor" && r.byV.length > 1) { // "업체별로": 업체마다 묶고, 줄마다 지금 할 일을 적는다
    const todo = (x) => (x.fix === "late" ? "다음 입고 전에 바닥 · " + k2StkE_(x.i, x.sum > x.q ? x.sum : x.q) + " 모자람 · 지금 시키면 " + k2Md_(x.use) + "부터 써요" : x.fix === "later" ? k2Md_(x.d) + "부터 모자람 · 그다음 발주 때 넣으면 돼요" : when(x) + (k2StkAct_(x) ? " → " + k2StkAct_(x) : ""));
    r.byV.forEach((v) => { const a = r.rows.filter((x) => x.sure && x.fix !== "ord" && x.vn === v.vn); if (a.length) L.push("**" + v.vn + " " + a.length + "개**", ...a.map((x) => "- " + x.dn + " · " + todo(x))); }); can.length = late.length = later.length = 0;
  }
  if (can.length) { const now = can.filter((x) => x.od.now), next = can.filter((x) => !x.od.now); [[now, "오늘 14:30까지 넣으면 막는 것"], [next, "다음 발주 때 넣으면 막는 것"]].forEach((p) => { if (p[0].length) L.push("**" + p[1] + " " + p[0].length + "개**", ...p[0].map((x) => "- " + nm(x) + " · " + when(x) + (k2StkAct_(x) ? " → " + k2StkAct_(x) : ""))); }); }
  if (late.length) L.push("**발주로는 못 막는 것 " + late.length + "개**(다음 입고 전에 바닥)", ...late.map((x) => "- " + nm(x) + " · " + when(x) + " · " + k2StkE_(x.i, x.sum > x.q ? x.sum : x.q) + " 모자람 · " + (x.next && x.next[0] < x.use ? k2Md_(x.next[0]) + " " + k2StkQ_(x.i, x.next[1]) + " 들어오고, " : "") + "지금 시키면 " + k2Md_(x.use) + "부터 써요"));
  if (later.length) L.push("그다음 발주 때 넣어도 되는 것 " + later.length + "개: " + later.map((x) => x.dn + "(" + k2Md_(x.d) + ")").join(" · "));
  if (old.length) L.push("오래 안 세서 세어 봐야 아는 것 " + old.length + "개: " + old.map((x) => x.dn + "(" + k2Md_(x.d) + "부터 모자랄 수 있음)").join(" · ")); if (ord.length) L.push("이미 넣은 발주로 풀리는 것 " + ord.length + "개: " + ord.map((x) => x.dn + " " + k2StkO_(x.i, x.o)).join(" · "));
  if (r.ice.length) L.push("해동 때문에 하루 모자랄 수 있는 것: " + r.ice.map((x) => x.i.dn + "(" + k2Md_(x.x.d) + ")").join(" · ")); if (r.unk.length) L.push("재고를 몰라 못 본 것 " + r.unk.length + "개: " + r.unk.slice(0, 12).map((i) => i.dn).join(", ") + (r.unk.length > 12 ? " 외 " + (r.unk.length - 12) + "개" : ""));
  const est = r.rows.filter((x) => x.sure && x.sk !== "cnt").length; L.push("(" + r.stamp + " · 예상 매출 " + r.sales.filter((x) => x.v > 0).slice(0, 4).map((x) => k2Md_(x.d) + " " + k2Man_(x.v)).join(" · ") + (est ? " · 오늘 안 센 품목은 예상 재고로 봄" : "") + ")");
  if (E.hr >= K2_STK.cut && !r.gw.on && r.rows.some((x) => x.pend > 0)) L.push("- 주의: 발주 마감이 지났는데 " + r.gw.txt + " → 앱에 넣은 발주가 안 들어올 수 있어요"); return L.join("\n");
}
// 품목 하나: 물은 것(재고 · 언제까지 · 추천 발주 · 하루 사용)을 첫 줄에, 나머지는 한 줄씩
function k2ItemSay_(E, c, q) {
  if (!c || !c.ok || c.k0 || !c.i.flow) return ""; const i = c.i, t = String(q || ""), L = [], a = c.life, b = c.life2, come = k2StkIn_(i, c.T), rec = c.rec, cnt = i.sk === "cnt", od = c.od, est = (x) => k2StkE_(i, x);
  const want = /언제까지|며칠|몇\s?일|버티|버텨|충분|바닥|떨어|모자/.test(t) ? "life" : /발주|시켜|시킬|시키|주문|추천|넣/.test(t) ? "ord" : /하루|사용|쓰|써|소비|나가/.test(t) ? "use" : "st", life = (x) => (x.sure ? (x.m < K2_STK.tol ? k2Md_(x.d) + (x.k ? "에는 없어요" : " 지금 이미 없어요") : k2Md_(x.d) + " " + k2StkHr_(x.h) + " 바닥나요") : k2Md_(x.to) + "까지는 안 모자라요(그때 " + est(x.left) + " 남음)");
  const stock = cnt ? k2StkQ_(i, i.st - i.wip) + "(오늘" + (c.t === c.t ? " " + k2StkClk_(c.t) : "") + " 셈)" : k2StkSt_(i), now = c.run[0].m - c.now >= 0.1 ? " · 지금(" + E.hm + ")쯤 약 " + est(c.now) : "", inn = i.at > 0 && !i.ain ? " · 오늘 입고 " + k2StkQ_(i, i.at) + "은 아직 안 넣은 값" : "";
  const more = !b ? "" : b.sure && b.d === a.d ? "넣은 발주 " + k2J_(k2StkO_(i, i.o), "은는") + " " + k2Md_(c.pd.dl) + "에 와서 그 전에는 못 막아요" : "넣은 발주 " + k2StkO_(i, i.o) + "까지 오면 " + life(b);
  const S = { st: "재고 " + stock + now + inn, life: "언제까지: " + life(a) + (b ? " · " + more : ""), in: "들어올 것: " + (come || "없음"), ord: rec === rec ? "오늘 추천 발주 " + k2StkO_(i, rec) + (i.o > 0 ? " · 넣은 값 " + k2StkO_(i, i.o) : "") + (od.now ? " (14:30까지 넣으면 " + k2Md_(od.dl) + " 입고)" : " · " + od.why + " → 다음 발주 " + k2Md_(od.od)) : "", use: "하루 쓸 양: " + c.run.slice(0, 5).map((x) => k2Md_(x.d) + " " + k2Num_(i.du[x.k], 1)).join(" · ") + " " + i.u };
  if (want === "ord" && !(rec === rec)) return ""; const n = k2J_(i.dn, "은는");
  L.push(want === "st" ? "**" + i.dn + " 재고는 " + stock + "예요.**" + now + inn : want === "life" ? "**" + n + " " + life(a) + ".**" : want === "ord" ? "**오늘 " + i.dn + " 추천 발주는 " + k2StkO_(i, rec) + "예요.**" + (i.o > 0 ? " 지금 넣은 값은 " + k2StkO_(i, i.o) + "예요." : "") : "**" + n + " 오늘 하루 약 " + est(i.du[0]) + " 써요.**");
  ["st", "life", "in", "ord", "use"].forEach((k) => { if (k !== want && S[k] && !(k === "use" && want !== "life")) L.push("- " + S[k]); }); if (want === "life" && b) L.push("- " + more); if (want === "ord" && c.why) L.push("- " + k2StkWhyTxt_(i, c.why)); if (c.ice) L.push("- 해동: " + k2StkIce_(i, c.ice)); return L.join("\n");
}

// ---- 프랩 ----
// 오늘 프랩: 재고를 넣은 것은 만들 양, 안 넣은 것은 필요한 양. 이름을 말하면 그 프랩만. { text, tok(목록 표시) }
function k2PrepSay_(E, P, names) {
  const a = k2PrepAll_(E), at = "(앱 프랩 화면 " + ((E.app || {}).hm || "") + " 기준)"; if (!a.length) return { text: "", tok: "" };
  if (names.length) {
    const own = a.filter((p) => names.indexOf(p.id) >= 0 || names.indexOf(p.name) >= 0); if (!own.length) return { text: "", tok: "" };
    return { tok: "", text: own.map((p) => p.have != null
      ? "**" + k2J_(p.name, "은는") + " " + (p.mk > 0 ? k2PrepQ_(p.mk, p.unit, true) + " 만들면 돼요.**" : "지금 있는 것으로 충분해요.**") + "\n- 센 재고 " + k2PrepQ_(p.have, p.unit) + " · 목표 " + k2PrepQ_(p.need, p.unit, true) + " · 오늘 하루 쓸 양 " + k2PrepQ_(p.use, p.unit)
      : "**" + k2J_(p.name, "은는") + " " + k2PrepQ_(p.need, p.unit, true) + "까지 채워 두면 돼요.** 재고를 아직 안 넣어서, 지금 있는 만큼 빼고 만들면 돼요.\n- 오늘 하루 쓸 양 " + k2PrepQ_(p.use, p.unit) + (p.shelf > 1 ? " · 유통기한 " + p.shelf + "일치 " + k2PrepQ_(p.exp, p.unit) : "")).join("\n\n") + "\n" + at };
  }
  const cnt = a.filter((p) => p.have != null), mk = cnt.filter((p) => p.mk > 0), un = a.filter((p) => p.have == null), secs = []; a.forEach((p) => { if (secs.indexOf(p.sec || "") < 0) secs.push(p.sec || ""); });
  const by = (rows, f) => secs.map((s) => { const r = rows.filter((p) => (p.sec || "") === s); return r.length ? "**" + (s || "그 밖") + " " + r.length + "개**\n" + r.map((p) => "- " + (p.code ? p.code + " " : "") + p.name + " " + f(p)).join("\n") : ""; }).filter(Boolean).join("\n");
  if (!cnt.length) { const t = k2ListPut_(P, a.length, "오늘 프랩 " + a.length + "개와 채울 양", by(a, (p) => k2PrepQ_(p.need, p.unit, true) + " (오늘 " + k2PrepQ_(p.use, p.unit) + ")")); return { tok: t, text: "**오늘 프랩은 " + a.length + "개예요.** 재고를 아직 안 넣어서, 아래 양에서 지금 있는 만큼 빼고 만들면 돼요.\n" + t + "\n(채울 양, 괄호는 오늘 하루 쓸 양 · 앱 프랩 화면 " + (E.app.hm || "") + " 기준)" }; }
  const t = mk.length ? k2ListPut_(P, mk.length, "오늘 만들 프랩 " + mk.length + "개", by(mk, (p) => k2PrepQ_(p.mk, p.unit, true) + " (재고 " + k2PrepQ_(p.have, p.unit) + ")")) : "";
  return { tok: t, text: (mk.length ? "**지금 만들 프랩은 " + mk.length + "개예요.**\n" + t : "**재고를 넣은 프랩은 모두 충분해요.**") + (cnt.length > mk.length ? "\n- 충분한 것 " + (cnt.length - mk.length) + "개" : "") + (un.length ? "\n- 아직 재고를 안 넣은 것 " + un.length + "개: " + un.map((p) => p.name).join(", ") : "") + "\n" + at };
}

// ---- 인사 · 메모: 정해진 답 ----
// 인사에는 오늘 알아 둘 것만 두세 줄: 매출(포캐스트), 발주 마감과 모자랄 품목
function k2HelloSay_(E) {
  E.kv.need(["forecast", "nowSales", "closeDay"]); const T = E.today, fc = k2V_((k2Obj_(E, "forecast")[T] || {}).fc), d = k2Day_(E, T), L = [], sun = k2Dow_(T) === 0, left = Math.round((K2_STK.cut - E.hr) * 60), open = !sun && left > 0;
  L.push("안녕하세요. **오늘은 " + k2Md_(T) + (fc > 0 ? ", 포캐스트 " + k2Man_(fc) + "이에요.**" : "이에요.**") + (d.gross > 0 ? " 지금까지 매출 " + k2Man_(d.gross) : ""));
  const s = E.app ? k2Short_(E, k2Add_(T, 2)) : null, b = s && s.ok ? s.rows.filter((x) => x.sure && x.fix !== "ord") : [];
  if (b.length) L.push("- " + k2Md_(s.until) + "까지 모자랄 품목 " + b.length + "개: " + b.slice(0, 5).map((x) => x.dn).join(" · ") + (b.length > 5 ? " 외 " + (b.length - 5) + "개" : "")); else if (s && s.ok && s.checked) L.push("- " + k2Md_(s.until) + "까지 모자랄 품목은 없어요");
  L.push(sun ? "- 오늘은 일요일이라 발주가 없어요" : open ? "- 발주 마감 14:30까지 " + (left >= 60 ? Math.floor(left / 60) + "시간 " : "") + (left % 60 ? (left % 60) + "분 " : "") + "남았어요" : "- 오늘 발주 마감(14:30)은 지났어요"); return L.join("\n");
}
function k2MemoSay_(E) { const m = k2MemoTxt_(E), h = /^\[매장 메모(?: · ([^\]]+))?\]\n([\s\S]+)$/.exec(m || ""); return h ? "**매장 메모예요.**" + (h[1] ? " (" + h[1] + ")" : "") + "\n" + h[2].trim().split(/\n+/).map((x) => "- " + x.trim()).join("\n") : m ? "" : "적어 둔 매장 메모가 없어요."; }
