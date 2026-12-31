// ---- 쿠리 두뇌 · 메뉴 판매 (하루 줄 고르기 · 이름 합치기 · 기간 합계 · 두 기간 비교) ----
// 미트카운트(55_meat.js)도 여기 하루 줄(k2MenuDay_)과 이름 규칙(k2MenuBase_ · k2MenuKey_)을 쓴다.
const K2_MENU_MAX = 92; // 한 번에 보는 날 수. 더 길면 최근 쪽만 보고 그렇게 적는다

// 같은 메뉴에 붙는 꼬리([DPF] · [+패밀리] · _영화 · 20% · 무료 이용권)를 뗀다. 이름 칸이 짧아 닫는 괄호가 잘린 것도
//  "달빛 스테이크[+패밀리]" → { b: "달빛 스테이크", t: "+패밀리" }
function k2MenuBase_(m) {
  let b = String(m == null ? "" : m); const t = [];
  [/\[([^\]]*)(?:\]|$)/g, /\s(무료\s*이용권)\s*$/, /_(영화|T ?Day|티데이|신규매장|스크래치|생일|쿠폰|패밀리)\s*$/i, /(\d+\s*%)\s*$/].forEach((re) => { b = b.replace(re, (x, a) => { if (a.trim()) t.push(a.trim()); return " "; }); });
  b = b.replace(/\s+/g, " ").trim();
  return { b: b || String(m), t: t.join(" ") };
}
// 견줄 때 쓰는 이름: 꼬리 · 띄어쓰기 · 기호를 뺀 것. 메뉴판이 바뀌며 RED ↔ 레드처럼 적히는 것도 같게
const k2MenuKey_ = (m) => k2N_(k2MenuBase_(m).b).replace(/red/g, "레드").replace(/white/g, "화이트") || String(m);

// 줄의 종류. 세트 이름 줄 · 이용권 줄은 그 안의 메뉴가 한 줄씩 따로 더 찍히므로 메뉴와 같이 더하면 두 번 셈이 된다
function k2MenuKind_(m, c, s) {
  const b = k2MenuBase_(m).b;
  if (/>Image$|^Product>/i.test(c) || /배달료|조정용|봉투|가이드$|요청$|구성코드|^OPEN[_ ]|^기타$/i.test(b)) return "기타";
  if (/세트|그룹$|\d인$/.test(b) && !/이용권|식사권/.test(b)) return "세트";
  if (/Set Group$|^쿠폰$/i.test(c) || /이용권|식사권|바우처|쿠폰/.test(b)) return "쿠폰";
  return /펫|댕댕|^Pet /i.test(c + " " + m + " " + s) ? "펫" : "메뉴";
}
// 먹는 것의 갈래: 이름의 마지막 음식 낱말("달빛 스테이크 파스타" = 파스타). 이름으로 모르면 POS 분류로
const K2_MENU_G = [["스테이크", "스테이크|휠렛", "steak"], ["립", "갈립|폭립|립(?![가-힣])", "ribs"], ["파스타", "파스타|스파게티|까르보나라|올리오|라자냐|리가토니", "pasta"], ["피자", "피자", "pizza"], ["라이스", "라이스|리조또|볶음밥", "rice|risotto"], ["샐러드", "샐러드", "salad"],
  ["스프", "수프|스프", "soup"], ["보울", "보울", "bowl"], ["사이드", "프라이|포테이토|프리또|깜빠뉴|라페", "side|appetizer|starter"], ["디저트", "티라미수|아이스크림|파르페|케이크", "dessert"], ["음료", "에이드|펩시|콜라|사이다|커피|아메리카노|녹차|주스|쥬스|쥬시|탐스|생수|라떼|음료|리필", "beverage|drink|음료"],
  ["주류", "맥주|와인|글라스|콜키지", "^lbw|beer|wine|주류"], ["도시락", "도시락|박스", "lunch box|도시락"], ["브런치", "브런치|플레이트|파니니|베네딕트|브리오슈", "brunch|plates"], ["키즈", "키즈", "kid"]].map((g) => ({ g: g[0], n: new RegExp(g[1], "gi"), c: new RegExp(g[2], "i") }));
function k2MenuGrp_(m, c) {
  const h = k2MenuBase_(m).b.split(/\swith\s/i)[0].replace(/스트립/g, "스트"); if (/스테이크\s*&/.test(h)) return "스테이크"; // "바삭 스테이크 & 립"은 스테이크
  let g = "", at = -1, x;
  K2_MENU_G.forEach((k) => { k.n.lastIndex = 0; while ((x = k.n.exec(h))) if (x.index > at) { at = x.index; g = k.g; } });
  if (!g) { const f = K2_MENU_G.find((k) => k.c.test(c)); if (f) g = f.g; }
  return g;
}

// 예전 POS 자료는 분류마다 첫 줄이 소계(이름 = 분류)라 그대로 더하면 두 배가 된다 → 소계만 뺀다
//  이름이 분류와 같은 진짜 메뉴도 있어서(소계와 메뉴, 같은 줄이 두 번) 소계의 남은 수를 줄여 가며 가른다
function k2MenuClean_(rows) {
  const out = []; let cur = null, left = 0;
  rows.forEach((r, i) => {
    const c = String(r.c || ""), m = String(r.m || "").trim(), q = k2V_(r.q), nx = rows[i + 1]; if (!m || !q || !isFinite(q)) return;
    if (c !== cur) { cur = c; left = 0; }
    if (m === c && left <= 0 && nx && String(nx.c || "") === c) { left = q; return; }
    left -= q; out.push({ m: m, c: c, s: String(r.s || "").trim(), q: q });
  });
  return out;
}

// 시트의 메뉴 줄 → 소계 뺀 줄 [{ m, b(꼬리 뗀 이름), t(꼬리), k(견줄 이름), kind, c, s, q }]. 세트 · 이용권은 앞 괄호까지가 이름이라 뒤 꼬리만 뗀다
function k2MenuLines_(E, raw) {
  const nm = k2Once_(E, "menuNm", () => new Map());
  return k2MenuClean_(raw.filter((r) => r && typeof r === "object").map((r) => (Array.isArray(r) ? { m: r[0], c: r[1], q: r[2] } : r))).map((r) => {
    const id = r.c + "|" + r.m + "|" + r.s; let y = nm.get(id);
    if (!y) { const kind = k2MenuKind_(r.m, r.c, r.s), eat = kind === "메뉴" || kind === "펫", z = eat ? k2MenuBase_(r.m) : { b: r.m.replace(/\s*\[[^\]]*\]?\s*$/, "") || r.m, t: "" }; nm.set(id, (y = { b: z.b, t: z.t, k: eat ? k2MenuKey_(r.m) : k2N_(z.b) || r.m, kind: kind })); }
    return { m: r.m, b: y.b, t: y.t, k: y.k, kind: y.kind, c: r.c, s: r.s, q: r.q };
  });
}

// 기간의 메뉴 자료에 필요한 시트 키. 마감 자료가 없는 날만 그날 밤 사본(daySnap)을 부른다
const k2MenuKeys_ = (E, days) => ["forecast", "closeDay", "nowSales", "menuNow"].concat(days.map((d) => (E.kv.has("menuDay." + d) ? "menuDay." : "daySnap.") + d));
// 하루 메뉴 줄 (키를 먼저 불러온 뒤에 부른다) → { ok, d, at, src, part: 마감 전 중간값, old: 예전 POS, gross: 같은 때의 Gross, rows:[{ m, b, t, k, kind, c, s, q }] }
//  마감 자료(menuDay)와 영업 중 자료(menuNow) 가운데 늦게 받은 쪽. 마감 뒤에도 menuNow 는 그대로 남아 있어 시각으로 골라야 한다
function k2MenuDay_(E, d) {
  return k2Once_(E, "menuDay|" + d, () => {
    const cand = [], has = E.kv.has("menuDay." + d), N = k2Obj_(E, "menuNow"), S = has ? {} : k2Obj_(E, "daySnap." + d), F = k2Obj_(E, "forecast")[d] || {}, C = k2Obj_(E, "closeDay"), G = k2Obj_(E, "nowSales");
    const add = (x, rows) => { if (Array.isArray(rows) && rows.length) cand.push({ t: k2At_(x.at), rows: rows }); };
    if (has) add(k2Obj_(E, "menuDay." + d), k2Rows_(E, "menuDay." + d));
    if (N.day === d) add(N, N.rows);
    if (!cand.length && S.menu && S.menu.day === d) add(S.menu, S.menu.rows);
    const x = cand.sort((p, q) => q.t - p.t)[0]; if (!x) return { ok: false, d: d };
    const day = x.t ? k2Ymd_(x.t) : "", part = day === d && k2Hr_(x.t) < 21;
    const g = part ? [G, S.sales || {}].filter((y) => y.day === d && Math.abs(k2At_(y.at) - x.t) < 18e5).map((y) => k2V_(y.gross))[0] : k2V_(F.act) > 0 ? k2V_(F.act) : C.day === d ? k2V_(C.final || C.gross) : NaN; // 중간값이면 30분 안에 받은 매출만 짝이 맞다
    const rows = k2MenuLines_(E, x.rows);
    return { ok: rows.length > 0, d: d, at: x.t, part: part, old: !rows.some((r) => r.c.indexOf(">") > 0), gross: g > 0 ? g : 0, rows: rows,
      src: !x.t ? "수집 시각 모름" : day === d ? k2Hm_(x.t) + (part ? " 중간값" : " 마감 수집") : Number(day.slice(5, 7)) + "/" + Number(day.slice(8)) + " " + k2Hm_(x.t) + " 다시 받음" };
  });
}

// 이름으로 합친 판매. opt.names: 메뉴 이름 · 낱말("파스타") · 이름 찾기 결과(HIT) → 그것만 따로 셈(sel) · opt.top: 글에 보일 줄 수(k2MenuTxt_ 가 씀, 0 = 전부)
//  → { ok, from, to, days(자료 있는 날 수), n(메뉴 가짓수), q(메뉴 합), avg(하루 · 마감된 날 full 로만), per(100만원당), gross, src, part:[중간값인 날], miss:[자료 없는 날],
//      rows:[{ m, names, g(갈래), c, q, avg, per, by:{날짜: 수}, vars:[{t, q}] }] (메뉴만, 많은 순), etc:{ 세트, 쿠폰, 펫, 기타 } (같은 모양), cat:{ 런치 · 배달: [모두, 음료 뺀 것] }, day:[{ d, q, gross, per, src }], sel, notes }
function k2Menu_(E, from, to, opt) {
  let a = from, b = to || from; if (!k2IsDay_(a) || !k2IsDay_(b)) return { ok: false, why: "날짜를 모름" };
  if (a > b) { const t = a; a = b; b = t; }
  if (a > E.today) return { ok: false, why: k2Md_(a) + "은 아직 오지 않은 날" };
  if (b > E.today) b = E.today;
  const notes = []; if (k2Diff_(a, b) >= K2_MENU_MAX) { a = k2Add_(b, 1 - K2_MENU_MAX); notes.push("기간이 길어 최근 " + K2_MENU_MAX + "일(" + k2Md_(a) + "부터)만 셈"); }
  const days = k2Range_(a, b); E.kv.need(k2MenuKeys_(E, days));
  const all = days.map((d) => k2MenuDay_(E, d)), got = all.filter((x) => x.ok), miss = all.filter((x) => !x.ok).map((x) => x.d);
  if (!got.length) { const ks = E.kv.list("menuDay.").map((k) => k.slice(8)).filter((d) => d <= E.today && (d < a || d > b)), last = ks[ks.length - 1]; return { ok: false, why: (a === b ? k2Md_(a) : k2Md_(a) + "~" + k2Md_(b)) + " 메뉴 판매 자료가 없음" + (last ? "(가장 최근 자료 " + k2Md_(last) + ")" : "") }; }
  const by = new Map(), inc = (M, k, q) => M.set(k, (M.get(k) || 0) + q), top = (M) => Array.from(M.entries()).sort((p, q) => q[1] - p[1]);
  got.forEach((x) => x.rows.forEach((r) => {
    const id = r.kind + "|" + r.k; let w = by.get(id); if (!w) by.set(id, (w = { kind: r.kind, q: 0, by: {}, nm: new Map(), vt: new Map(), cs: new Map(), ss: new Set() }));
    w.q += r.q; w.by[x.d] = (w.by[x.d] || 0) + r.q; inc(w.nm, r.b, r.q); inc(w.vt, r.t, r.q); inc(w.cs, r.c, r.q); if (r.s) w.ss.add(r.s);
  }));
  // 이름만 바뀐 같은 POS 단추(예: 콜라 제로 ↔ 제로 콜라)는 한 메뉴로. 세트 이름 줄은 안의 메뉴와 단추 이름이 같을 때가 있어 메뉴끼리만
  const own = new Map(), ws = [];
  Array.from(by.values()).sort((p, q) => q.q - p.q).forEach((w) => {
    const h = w.kind === "메뉴" ? Array.from(w.ss).map((s) => own.get(s)).find(Boolean) : null;
    if (h) { const n = top(w.nm)[0][0]; h.q += w.q; Object.keys(w.by).forEach((d) => { h.by[d] = (h.by[d] || 0) + w.by[d]; }); w.nm.forEach((q, k) => inc(h.nm, k, q)); w.vt.forEach((q, k) => inc(h.vt, k ? n + " " + k : n, q)); w.cs.forEach((q, k) => inc(h.cs, k, q)); }
    else ws.push(w);
    if (w.kind === "메뉴") w.ss.forEach((s) => { if (!own.has(s)) own.set(s, h || w); });
  });
  const done = got.filter((x) => !x.part).map((x) => x.d), full = done.length ? done : got.map((x) => x.d), avg = (m) => k2Sum_(full.map((d) => m[d] || 0)) / full.length; // 영업 중인 날이 하루 평균을 깎지 않게
  const gd = new Set(got.filter((x) => x.gross).map((x) => x.d)), gross = k2Sum_(got.map((x) => x.gross)), rate = (m) => (gross ? (k2Sum_(Object.keys(m).filter((d) => gd.has(d)).map((d) => m[d])) / gross) * 1e6 : null);
  const cat = {}; K2_MENU_C.forEach((x) => { cat[x[2]] = [0, 0]; }); // 찍힌 분류마다 [모두, 음료 뺀 것]
  const rows = ws.sort((p, q) => q.q - p.q).map((w) => { const c = top(w.cs)[0][0], m = top(w.nm)[0][0], g = k2MenuGrp_(m, c); if (w.kind === "메뉴") w.cs.forEach((q, k) => K2_MENU_C.forEach((x) => { if (x[1].test(k)) { cat[x[2]][0] += q; if (g !== "음료") cat[x[2]][1] += q; } })); return { m: m, names: top(w.nm).map((x) => x[0]), kind: w.kind, g: g, c: c, q: w.q, avg: avg(w.by), per: rate(w.by), by: w.by, vars: top(w.vt).map((x) => ({ t: x[0] || "일반", q: x[1] })) }; });
  const main = rows.filter((r) => r.kind === "메뉴"), etc = {}; ["세트", "쿠폰", "펫", "기타"].forEach((k) => { etc[k] = rows.filter((r) => r.kind === k); });
  const day = got.map((x) => { const q = k2Sum_(x.rows.filter((r) => r.kind === "메뉴").map((r) => r.q)); return { d: x.d, q: q, gross: x.gross, per: x.gross ? (q / x.gross) * 1e6 : null, src: x.src, part: x.part }; });
  const q = k2Sum_(main.map((r) => r.q)), part = got.filter((x) => x.part), old = got.filter((x) => x.old), tot = {}; day.forEach((x) => { tot[x.d] = x.q; });
  part.forEach((x) => notes.push(k2Md_(x.d) + "은 " + x.src + (x.d === E.today ? "(영업 중)" : "까지만 있음(마감 자료 없음)")));
  if (part.length && done.length) notes.push("하루 평균은 마감된 " + done.length + "일로 냄");
  if (miss.length) notes.push("자료 없는 날 " + miss.length + "일: " + miss.slice(0, 6).map(k2Md_).join(", ") + (miss.length > 6 ? " …" : ""));
  if (old.length) notes.push(k2Md_(old[old.length - 1].d) + "까지는 예전 POS 자료: 음료 · 사이드는 묶음으로만 있고 메뉴 이름도 달라서 그 뒤 날과 이름이 안 이어질 수 있음");
  if (gd.size < got.length) notes.push(gd.size ? "매출을 모르는 날 " + (got.length - gd.size) + "일은 100만원당 셈에서 뺌" : "같은 때의 매출을 몰라 100만원당 수는 못 냄");
  const r = { ok: true, from: a, to: b, days: got.length, n: main.length, q: q, avg: avg(tot), full: full, per: rate(tot), gross: gross, src: got[got.length - 1].src, last: got[got.length - 1].d, part: part.map((x) => x.d), miss: miss, old: old.length, rows: main, etc: etc, cat: cat, day: day, notes: notes, top: opt && opt.top != null ? opt.top : 15 };
  const names = opt && opt.names ? (Array.isArray(opt.names) ? opt.names : [opt.names]) : []; if (names.length) r.sel = names.map((x) => k2MenuSel_(r, x, { got: got, avg: avg, rate: rate }));
  if (r.sel && r.sel.some((s) => !s.rows.length)) { // 못 찾은 말: 메뉴 목록에 있는 이름이면 0개, 아니면 이름을 모르는 것
    E.kv.need(["map"]); const M = Object.keys(k2Obj_(E, "map").menu || {}).map((n) => ({ names: [n] })); r.sel.forEach((s) => { if (!s.rows.length) s.known = s.ts.length > 0 && M.some((y) => k2MenuHas_(y, s.ts)); });
  }
  return r;
}
const K2_MENU_W = Object.assign(Object.create(null), { 수프: "스프", 음료수: "음료", 드링크: "음료", 술: "주류", 후식: "디저트", 사이드메뉴: "사이드" });
// 이름에 그대로 안 적히는 말: 콜라(펩시로 찍힘) · 커피(아메리카노) · 와인(병마다 이름이 다름). 예전 POS 는 "커피" 한 줄로 묶여 있어 같은 이름보다 이것을 먼저 본다
const K2_MENU_AS = Object.assign(Object.create(null), { 콜라: (y) => /콜라|펩시/.test(y.m), 제로콜라: (y) => /제로/.test(y.m) && /콜라|펩시/.test(y.m), 커피: (y) => /커피|아메리카노|에스프레소|카푸치노/.test(y.names.join("|")), 맥주: (y) => /맥주/.test(y.m), 와인: (y) => y.g === "주류" && !/맥주|콜키지|코르크|소주|하이볼/.test(y.m) });
// 이름이 아니라 찍힌 POS 분류로 세는 말. "런치"를 이름에서 찾으면 "브런치"가 걸린다
const K2_MENU_C = [[/^(런치|점심)(메뉴|세트)?$/, /^lunch(?! ?box)/i, "런치"], [/^배달(메뉴)?$/, /^(delivery|배달)/i, "배달"]];
// 메뉴 하나가 아니라 묶음을 뜻하는 말인가("스테이크" · "런치" · "와인" · "세트"): 이름 하나로 좁히지 말고 이 말 그대로 names 에 넣으면 묶음 전체를 센다
const k2MenuWord_ = (w) => { const n = k2N_(w); return !!(K2_MENU_AS[n] || K2_MENU_W[n] || K2_MENU_G.some((k) => k.g === n) || K2_MENU_C.some((c) => c[0].test(n)) || /^(세트|쿠폰|이용권|식사권|펫)$/.test(n)); };
const K2_MENU_IN = { 립: /스트립/g, 런치: /브런치/g }; // 다른 낱말 속에 든 것은 그 낱말이 아니다
const k2MenuHas_ = (y, ts) => y.names.some((n) => { const k = k2MenuKey_(n); return ts.every((t) => (K2_MENU_IN[t] ? k.replace(K2_MENU_IN[t], "") : k).indexOf(t) >= 0); });
// 고른 말 하나 → { w, how:"같음"|"갈래"|"분류"|"낱말"|"없음", rows, also, q, avg, per, by }. 같은 이름이 있으면 그것만, 없으면 갈래("파스타" 전체), 그것도 아니면 낱말이 모두 든 메뉴
//  also = 그 낱말이 들었지만 이름이 더 긴 것 · 다른 갈래 · 세트 이름 줄 · 이용권 · 펫: 합계에 넣지 않고 따로 보인다 · known: 못 찾았을 때 메뉴 목록에는 있는 이름인가
function k2MenuSel_(r, x, f) {
  const hit = x && typeof x === "object" ? x : null, w = hit ? (hit.kind === "menu" && hit.id ? String(hit.id).replace(/^menu:/, "") : String(hit.name || "")) : String(x || "").trim(), nw = k2N_(w);
  const pool = r.rows.concat(r.etc.세트, r.etc.쿠폰, r.etc.펫, r.etc.기타), ks = (hit && hit.kind === "line" && hit.obj ? [w].concat(hit.obj.kos || [], hit.obj.short || []) : [w]).map(k2MenuKey_), as = K2_MENU_AS[nw], pc = K2_MENU_C.find((c) => c[0].test(nw));
  let ts = k2Toks_(w).map((t) => t.b).filter(Boolean), how = "같음", rows = nw && !as && !pc ? pool.filter((y) => y.names.some((n) => ks.indexOf(k2MenuKey_(n)) >= 0)) : [], also = [];
  const has = () => (ts.length ? pool.filter((y) => k2MenuHas_(y, ts)) : []), two = /^([가-힣]{2,})(와인|파스타|피자|스테이크|샐러드|라이스|리조또|수프|스프|에이드|플레이트)$/.exec(nw);
  if (pc) { rows = k2MenuIn_(r, f, pc[1]); how = "분류"; }
  else if (rows.length) also = has().filter((y) => y.kind === "메뉴" && rows.indexOf(y) < 0);
  else if (nw) {
    const kind = /^세트/.test(nw) ? "세트" : /^(쿠폰|이용권|식사권|바우처)/.test(nw) ? "쿠폰" : /^펫/.test(nw) ? "펫" : "", g = K2_MENU_W[nw] || (K2_MENU_G.some((k) => k.g === nw) ? nw : "");
    let near = has(); if (!near.length && ts.length === 1 && two) { ts = [two[1], two[2]]; near = has(); } // 붙여 쓴 말: "레드와인" → 레드 + 와인
    rows = as ? r.rows.filter(as) : kind ? r.etc[kind] : g ? r.rows.filter((y) => y.g === g) : near.filter((y) => y.kind === "메뉴"); how = (g || as) && rows.length ? "갈래" : "낱말";
    also = near.filter((y) => rows.indexOf(y) < 0); if (!rows.length) { rows = also; also = []; }
  }
  const by = {}; rows.forEach((y) => Object.keys(y.by).forEach((d) => { by[d] = (by[d] || 0) + y.by[d]; }));
  return { w: w, ts: ts, how: rows.length ? how : "없음", rows: rows, also: also, q: k2Sum_(rows.map((y) => y.q)), avg: f.avg(by), per: f.rate(by), by: by };
}
// POS 분류가 re 인 줄만으로 다시 합친 메뉴 줄(많은 순)
function k2MenuIn_(r, f, re) {
  const own = new Map(), M = new Map(); r.rows.forEach((y) => y.names.forEach((n) => own.set(k2MenuKey_(n), y)));
  f.got.forEach((x) => x.rows.forEach((l) => { const y = l.kind === "메뉴" && re.test(l.c) ? own.get(l.k) : null; if (!y) return; let z = M.get(y); if (!z) M.set(y, (z = { q: 0, by: {}, vt: {} })); z.q += l.q; z.by[x.d] = (z.by[x.d] || 0) + l.q; z.vt[l.t || "일반"] = (z.vt[l.t || "일반"] || 0) + l.q; }));
  return Array.from(M.entries()).map((e) => { const y = e[0], z = e[1]; return { m: y.m, names: y.names, kind: y.kind, g: y.g, c: y.c, q: z.q, avg: f.avg(z.by), per: f.rate(z.by), by: z.by, vars: Object.keys(z.vt).map((t) => ({ t: t, q: z.vt[t] })).sort((p, q) => q.q - p.q) }; }).sort((p, q) => q.q - p.q);
}

const k2MenuSpan_ = (r) => (r.from === r.to ? k2Md_(r.from) : k2Md_(r.from) + "~" + k2Md_(r.to) + " " + (r.miss.length ? "가운데 자료 있는 " : "") + r.days + "일");
const k2MenuVars_ = (x) => (x.vars.length > 1 ? " (" + x.vars.map((v) => v.t + " " + k2Q_(v.q)).join(" · ") + ")" : "");
// 날마다(14일까지) 또는 주마다(그보다 길면 월요일부터) 한 줄
function k2MenuBy_(r, by) {
  if (r.day.length < 2) return ""; const d = r.day.map((x) => x.d); if (d.length <= 14) return "날마다: " + d.map((x) => k2Md_(x) + " " + k2Q_(by[x] || 0)).join(" · ");
  const w = new Map(); d.forEach((x) => { const m = k2Mon_(x); w.set(m, (w.get(m) || 0) + (by[x] || 0)); }); return "주마다(월요일부터): " + Array.from(w.entries()).map((x) => k2Md_(x[0]).replace(/\(.*/, "") + "~ " + k2Q_(x[1])).join(" · ");
}
// opt: { top: 줄 수(없으면 k2Menu_ 에 준 값 · 0 = 전부), low: 적게 팔린 것 N줄, day: 1 이면 날마다 합계 }
function k2MenuTxt_(E, r, opt) {
  if (!r || !r.ok) return "메뉴 판매: " + ((r && r.why) || "자료 없음");
  const o = opt || {}, multi = r.days > 1, span = k2MenuSpan_(r), src = "POS 메뉴 판매 · " + (multi ? "마지막 자료 " + k2Md_(r.last) + " " : "") + r.src, out = [];
  const rate = (x) => (multi ? " · 하루 " + k2Num_(x.avg, 1) + "개" : "") + (x.per != null ? " · 매출 100만원당 " + k2Num_(x.per, 2) + "개" : ""), line = (x) => "- " + x.m + " " + k2Q_(x.q) + "개" + (multi ? " · 하루 " + k2Num_(x.avg, 1) : "");
  if (r.sel) {
    r.sel.forEach((s) => {
      if (!s.rows.length) { out.push("**" + s.w + "** " + span + (s.known ? " 판매 기록 없음(0개)" : " 그 이름이 든 판매 줄이 없음(안 팔렸거나 POS 에 찍히는 이름이 다름 · 0개라고 단정 못 함)")); return; }
      if (s.rows.length === 1) out.push("**" + s.rows[0].m + "** " + span + " **" + k2Q_(s.q) + "개**" + rate(s) + k2MenuVars_(s.rows[0]) + (s.rows[0].kind === "메뉴" ? "" : " [" + s.rows[0].kind + " 줄]"));
      else { out.push("**" + s.w + "** " + (s.how === "갈래" ? "종류 " : s.how === "분류" ? "POS 분류로 찍힌 메뉴 " : "들어간 메뉴 ") + s.rows.length + "가지 · " + span + " 합계 **" + k2Q_(s.q) + "개**" + rate(s)); s.rows.forEach((x) => out.push(line(x) + k2MenuVars_(x))); }
      if (multi) out.push(k2MenuBy_(r, s.by));
      if (s.also.length) out.push("이름에 '" + s.w + "'가 들었지만 위 합계에 안 넣은 것: " + s.also.slice(0, 12).map((x) => x.m + " " + k2Q_(x.q) + (x.kind === "메뉴" ? "" : "[" + x.kind + "]")).join(", ") + (s.also.length > 12 ? " 외 " + (s.also.length - 12) + "가지" : ""));
    });
    out.push("(" + src + ")");
  } else {
    const top = o.top != null ? o.top : r.top, list = o.low ? r.rows.slice(-o.low).reverse() : r.rows.slice(0, top || r.rows.length), g = {}; r.rows.forEach((x) => { g[x.g || "그 밖"] = (g[x.g || "그 밖"] || 0) + x.q; });
    out.push("메뉴 판매 " + span + " · 메뉴 " + r.n + "가지 합계 **" + k2Q_(r.q) + "개**" + rate(r) + (r.gross && multi ? " · Gross " + k2Man_(r.gross) : "") + " (" + src + ")");
    if (o.low) out.push("적게 팔린 차례"); list.forEach((x) => out.push(line(x)));
    if (list.length < r.rows.length) out.push("- 그 밖에 " + (r.rows.length - list.length) + "가지 " + k2Q_(r.q - k2Sum_(list.map((x) => x.q))) + "개");
    out.push("갈래마다: " + Object.keys(g).sort((p, q) => g[q] - g[p]).map((k) => k + " " + k2Q_(g[k])).join(" · "));
    const cs = Object.keys(r.cat).filter((k) => r.cat[k][0]).map((k) => k + "로 찍힌 것 " + k2Q_(r.cat[k][0]) + "개" + (r.cat[k][1] < r.cat[k][0] ? "(음료 빼면 " + k2Q_(r.cat[k][1]) + "개)" : "")); if (cs.length) out.push("위 합계 가운데 POS 분류가 " + cs.join(" · "));
    const e = ["세트", "쿠폰", "펫", "기타"].filter((k) => r.etc[k].length).map((k) => ({ 세트: "세트 이름 줄", 쿠폰: "이용권 · 식사권 줄", 펫: "펫 메뉴", 기타: "배달료 · 안내 등" })[k] + " " + k2Q_(k2Sum_(r.etc[k].map((x) => x.q))) + "개"); if (e.length) out.push("위 합계에 안 넣은 줄: " + e.join(" · ") + " (세트 · 이용권은 안의 메뉴가 따로 찍혀 이미 셈)");
  }
  if (o.day && multi) r.day.forEach((x) => out.push("- " + k2Md_(x.d) + " " + k2Q_(x.q) + "개" + (x.gross ? " · Gross " + k2Man_(x.gross) + " · 100만원당 " + k2Num_(x.per, 1) + "개" : "")));
  r.notes.forEach((n) => out.push("참고: " + n));
  return out.join("\n");
}

// 두 기간 견주기: A(보려는 기간) ↔ B(견줄 기간). 매출이 다르면 개수도 달라지므로 Gross 100만원당으로 본다
//  → { ok, A, B(k2Menu_ 결과), unit, up:[…], down:[…], few(말하기 어려운 가짓수), rows:[{ m, g, a, b(개수), pa, pb(100만원당), pct, z, few, isNew, gone }], sum: 고른 말마다 합 [{ …같은 모양, n: 가짓수 }], notes }
//  z = 두 기간이 사실 같을 때 우연히 갈릴 폭의 몇 배로 갈렸나. 하루하루 흔들림(단체 · 세트)이 커서, 무작위로 나눈 두 묶음도 3 을 8%, 4 를 3% 넘는다 → 4 부터 '뚜렷'
const K2_MENU_Z = 4;
function k2MenuCmp_(E, A, B, opt) {
  const p = (x) => (typeof x === "string" ? [x, x] : Array.isArray(x) ? x : [x.from, x.to || x.from]), a = k2Menu_(E, p(A)[0], p(A)[1], opt), b = k2Menu_(E, p(B)[0], p(B)[1], opt);
  if (!a.ok || !b.ok) return { ok: false, why: (a.ok ? b : a).why };
  const byG = a.gross > 0 && b.gross > 0, wa = byG ? a.gross / 1e6 : a.full.length, wb = byG ? b.gross / 1e6 : b.full.length, share = wa / (wa + wb), kb = new Map(), used = new Set(), rows = [], notes = [];
  const pick = (r) => (r.sel ? Array.from(new Set(r.sel.reduce((o, s) => o.concat(s.rows), []))) : r.rows), rb = pick(b); rb.forEach((y) => y.names.forEach((n) => kb.set(y.kind + k2MenuKey_(n), y)));
  const mk = (m, x, y) => { // 비율은 매출을 아는 날만으로 낸 것(per)을 쓴다
    const of = (r) => (!r ? 0 : byG ? r.per || 0 : r.avg), pa = of(x), pb = of(y), na = pa * wa, t = na + pb * wb, z = t ? (na - t * share) / Math.sqrt(t * share * (1 - share)) : 0, qa = x ? x.q : 0, qb = y ? y.q : 0;
    return { m: m, g: (x || y).g || "", a: qa, b: qb, pa: pa, pb: pb, pct: pb ? (pa / pb - 1) * 100 : null, z: z, few: t < 10 || Math.abs(z) < K2_MENU_Z, isNew: !qb, gone: !qa };
  };
  pick(a).forEach((x) => { const y = x.names.map((n) => kb.get(x.kind + k2MenuKey_(n))).find((v) => v && !used.has(v)); if (y) used.add(y); rows.push(mk(x.m, x, y)); });
  rb.forEach((y) => { if (!used.has(y)) rows.push(mk(y.m, null, y)); });
  const sum = (a.sel || []).map((x, i) => Object.assign(mk(x.w, x, b.sel[i]), { n: Math.max(x.rows.length, b.sel[i].rows.length), known: x.known || b.sel[i].known }));
  const we = (r) => r.day.filter((x) => k2Dow_(x.d) % 6 === 0).length / r.days; if (Math.abs(we(a) - we(b)) > 0.15) notes.push("주말(토 · 일) 비중이 " + Math.round(we(a) * 100) + "% ↔ " + Math.round(we(b) * 100) + "% 로 달라 요일 차이가 섞여 있음");
  if (!!a.old !== !!b.old || (a.old && a.old < a.days)) notes.push("한쪽이 예전 POS 자료라 이름이 달라진 메뉴는 새로 생기거나 없어진 것처럼 보임");
  a.notes.concat(b.notes).forEach((n) => { if (notes.indexOf(n) < 0) notes.push(n); });
  const up = rows.filter((x) => !x.few && x.z > 0).sort((x, y) => y.z - x.z), down = rows.filter((x) => !x.few && x.z < 0).sort((x, y) => x.z - y.z);
  return { ok: true, A: a, B: b, unit: byG ? "매출 100만원당" : "하루", ta: byG ? a.per : a.avg, tb: byG ? b.per : b.avg, sum: sum, up: up, down: down, few: rows.length - up.length - down.length, rows: rows, named: !!a.sel, notes: notes };
}
function k2MenuCmpTxt_(E, r, opt) {
  if (!r || !r.ok) return "메뉴 비교: " + ((r && r.why) || "자료 없음");
  const n = (opt && opt.top) || 8, f = (v) => k2Num_(v, 2), line = (x) => "- " + x.m + " " + r.unit + " " + f(x.pb) + " → " + f(x.pa) + "개" + (x.isNew ? " (앞 기간엔 0개)" : x.gone ? " (이번 기간엔 0개)" : " (" + k2Pct_(x.pa, x.pb, 0) + ")") + " · 개수 " + k2Q_(x.b) + " → " + k2Q_(x.a) + (r.named && x.few ? " · 차이가 작거나 표본이 적어 우연일 수 있음" : "");
  const out = ["메뉴 변화 · " + k2MenuSpan_(r.B) + " → " + k2MenuSpan_(r.A) + " · " + r.unit + " 개수로 견줌(POS 메뉴 판매)", "전체 " + r.unit + " " + k2Num_(r.tb, 1) + " → " + k2Num_(r.ta, 1) + "개 (" + k2Pct_(r.ta, r.tb) + ")" + (r.A.gross && r.B.gross ? " · Gross " + k2Man_(r.B.gross) + " → " + k2Man_(r.A.gross) : "")];
  if (r.named) {
    r.sum.forEach((x) => { if (!x.n) out.push("- " + x.m + ": 두 기간 모두 판매 기록 없음" + (x.known ? "" : "(POS 에 찍히는 이름이 다를 수 있음)")); else if (x.n > 1) out.push(line(Object.assign({}, x, { m: "**" + x.m + "** " + x.n + "가지 합계" }))); });
    r.rows.slice().sort((x, y) => y.a + y.b - x.a - x.b).forEach((x) => out.push(line(x)));
  }
  else {
    [["오른 메뉴", r.up], ["내린 메뉴", r.down]].forEach((g) => { out.push(g[1].length ? "**" + g[0] + "** " + g[1].length + "가지(뚜렷한 차례)" + (g[1].length > n ? " · 앞 " + n + "가지" : "") : "**" + g[0] + "** 뚜렷한 것 없음"); g[1].slice(0, n).forEach((x) => out.push(line(x))); });
    out.push("그 밖 " + r.few + "가지는 차이가 작거나 표본이 적어 올랐다 · 내렸다고 말하기 어려움");
  }
  r.notes.forEach((x) => out.push("참고: " + x));
  return out.join("\n");
}
