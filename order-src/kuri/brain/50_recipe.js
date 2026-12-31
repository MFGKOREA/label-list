// ---- 쿠리 두뇌 · 레시피 보기 · 배수 계량 · 메뉴 N개에 드는 프랩 (분량 글을 읽어 코드가 셈) ----
// 말: 1X = 레시피 한 번 = 매장 말로 '한 타임'.
// 갈래가 다른 양(무게 · 부피 · 개수)은 레시피나 매장 설정에 근거가 있을 때만 바꾸고, 근거가 없으면 어림(est)이라고 남긴다.

// ---------- 분량 글 읽기 ----------
// 단위 낱말 → [보일 단위, 갈래, 바탕 단위로 몇]. 갈래: g 무게 · ml 부피 · n 낱개 · portion 오더 · x 타임 · 나머지는 같은 말끼리만.
// '큰_술'의 _ 는 띄어 써도 되는 자리. 온스는 주방 국자 눈금(부피)으로 본다
const K2_QTY_U = {}, K2_QTY_W = [];
[
  ["kg ㎏ 킬로그램 키로그램 킬로 키로", "kg", "g", 1000], ["g gr gram grams 그램 그람", "g", "g", 1], ["mg 밀리그램", "mg", "g", 0.001],
  ["ml ㎖ 밀리리터 밀리 미리", "ml", "ml", 1], ["cc 시시 씨씨", "cc", "ml", 1], ["l ℓ ltr liter liters 리터", "L", "ml", 1000],
  ["tb tbsp tbs 테이블_스푼 큰_술", "TB", "ml", 15], ["tsp 티_스푼 작은_술", "tsp", "ml", 5], ["cup cups 컵", "cup", "ml", 240], ["oz 온스", "oz", "ml", 30],
  ["scoop scoops 스쿱 스쿠프", "scoop", "scoop", 1], ["portion portions order orders oder 포션 오더 인분 명분", "portion", "portion", 1], ["x 타임 배치 배합 회분 배", "X", "x", 1],
  ["ea 개 구 입 알", "ea", "n", 1], ["piece pieces pc pcs 조각 피스 쪽", "piece", "n", 1], ["slice slices 장", "장", "n", 1], ["마리", "마리", "n", 1],
  ["pk pks pac pack packs 팩 봉지 봉", "pk", "pk", 1], ["can cans 캔", "can", "can", 1], ["btl bottle bottles 병", "병", "btl", 1], ["box boxes bx 박스 상자", "box", "box", 1],
  ["통", "통", "통", 1], ["단 묶음", "단", "단", 1], ["판", "판", "판", 1], ["줄기", "줄기", "줄기", 1], ["잎", "잎", "잎", 1], ["꼬집", "꼬집", "꼬집", 1], ["바퀴", "바퀴", "바퀴", 1], ["회", "회", "회", 1],
].forEach((x) => x[0].split(" ").forEach((w) => { K2_QTY_U[w.replace("_", "")] = x.slice(1); K2_QTY_W.push(w.replace("_", "\\s*")); }));
const K2_QTY_N = "(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?|\\.\\d+)";
const K2_QTY_RE = new RegExp("(약|대략|about|≈)?\\s*(" + K2_QTY_N + ")(?:\\s*[~∼～〜–-]\\s*(" + K2_QTY_N + "))?\\s*(" + K2_QTY_W.concat("t").sort((a, b) => b.length - a.length).join("|") + ")", "gi");
const K2_QTY_FR = { "½": "1/2", "¼": "1/4", "¾": "3/4", "⅓": "1/3", "⅔": "2/3", "⅛": "1/8" };
// 한글 단위 바로 뒤에 붙어도 되는 말. '3개월' · '2통마늘' 처럼 다른 말이 이어지면 단위가 아니다
const K2_QTY_AFT = /^(분|씩|을|를|에|로|으로|은|는|이|가|만|의|당|짜리|정도|쯤|기준|까지|면|이면|과|와|랑|이랑|이상|이하|넘|해|하|계량|있|없|남|밖에|뿐|도|인데|였|반|입|어치|치(?![가-힣]))/;
const k2QtyPre_ = (t) => String(t == null ? "" : t).replace(/[½¼¾⅓⅔⅛]/g, (c) => " " + K2_QTY_FR[c]).replace(/(\d)\s*\/\s*(\d)/g, "$1/$2").replace(/\s+/g, " ").trim();
function k2QtyNum_(t) {
  const one = (x) => { const a = x.split("/"); return a.length > 1 ? Number(a[0]) / Number(a[1]) : Number(x.replace(/,/g, "")); };
  return k2Sum_(String(t).trim().split(/\s+/).map(one)); // "1 1/2" = 1.5
}
// 단위 글 → { u, k, f }. 모르는 말이면 null. 홀로 쓴 T 는 큰술, t 는 작은술
function k2QtyUnit_(u) {
  const s = String(u == null ? "" : u).replace(/\s/g, ""), x = s === "T" ? K2_QTY_U.tb : s === "t" ? K2_QTY_U.tsp : K2_QTY_U[s.toLowerCase()];
  return x ? { u: x[0], k: x[1], f: x[2] } : null;
}
// 글 속의 분량 모두: [{ n, hi(범위의 큰 값), u, k, b(바탕 단위 값), hb, no(스쿱 번호), ap(약), per(50g 포션처럼 한 개 크기), s, e, ns, ne(숫자 자리) }]. 자리는 k2QtyPre_ 한 글 기준
function k2QtyAll_(text) {
  const s = k2QtyPre_(text), out = []; let m; K2_QTY_RE.lastIndex = 0;
  while ((m = K2_QTY_RE.exec(s))) {
    const e = m.index + m[0].length, rest = s.slice(e), ns = m.index + m[0].search(/[\d.]/), U = k2QtyUnit_(m[4]), n = k2QtyNum_(m[2]), hi = m[3] ? k2QtyNum_(m[3]) : null;
    if (/[\d.,\/#]/.test(s[ns - 1] || "") || !isFinite(n) || (hi != null && !(hi > n))) continue; // 숫자 한가운데 · 스쿱 번호 · 코드(9-3)
    if (/[a-z]$/i.test(m[4]) ? /^[a-z]/i.test(rest) : /^[가-힣]/.test(rest) && !K2_QTY_AFT.test(rest)) continue;
    if (U.k === "x" && /^\s*\d/.test(rest)) continue; // 10x10 은 크기
    const q = { n: n, u: U.u, k: U.k, b: n * U.f, s: m.index, e: e, ns: ns, ne: ns + s.slice(ns, e - m[4].length).replace(/\s+$/, "").length };
    if (hi != null) { q.hi = hi; q.hb = hi * U.f; }
    if (m[1]) q.ap = 1;
    if (U.u === "scoop") { // 스쿱 #N = 1쿼트(946ml)를 N번 뜨는 크기
      const no = /^\s*\(?\s*#\s*(\d+)\s*\)?/.exec(rest);
      if (no) { q.no = Number(no[1]); q.k = "ml"; q.b = (n * 946) / q.no; if (hi != null) q.hb = (hi * 946) / q.no; }
    }
    if (U.k === "g" && /^\s*(포션|portion)/i.test(rest)) q.per = 1;
    out.push(q);
  }
  return out;
}
// 칸 하나의 분량. 무게가 있으면 무게가 먼저, 다른 말로 함께 적힌 양은 alt. '적당량' · 두 가지 중 고르기는 null
function k2QtyOne_(t) {
  const s = k2QtyPre_(t); if (!/\d/.test(s)) return null;
  const all = k2QtyAll_(s).filter((q) => q.n > 0);
  if (!all.length) { const m = new RegExp("^(약)?\\s*(" + K2_QTY_N + ")$").exec(s), n = m ? k2QtyNum_(m[2]) : 0; return n > 0 && isFinite(n) ? { n: n, u: "", k: "", b: n } : null; }
  if (all.length > 1 && /\bor\b|또는|혹은/i.test(s)) return null;
  const q = Object.assign({}, all.filter((x) => x.k === "g")[0] || all[0]), alt = all.filter((x) => x.k !== q.k)[0];
  const mul = /^\s*[x×*]\s*(\d+)/i.exec(s.slice(q.e)) || /(?:^|\s)(\d+)\s*[x×*]\s*$/i.exec(s.slice(0, q.ns)); // 40g*3 · 3 x 40g
  if (mul) { const k = Number(mul[1]); q.n *= k; q.b *= k; if (q.hi != null) { q.hi *= k; q.hb *= k; } } else if (alt) q.alt = alt;
  return q;
}
// 레시피 한 줄의 분량(무게 칸 w · 부피/개수 칸 v): { n, u, k, b … , alt } | null
function k2Qty_(w, v) {
  const a = k2QtyOne_(w), b = k2QtyOne_(v), q = a && (a.k === "g" || !b || b.k !== "g") ? a : b, o = q === a ? b : a;
  return q && o && o.k !== q.k ? Object.assign({}, q, { alt: o }) : q;
}
// 그 갈래로 적힌 양(범위면 큰 쪽 · 준비 양을 셀 때 모자라지 않게)
const k2QtyOf_ = (q, k) => (!q ? null : q.k === k ? (q.hb != null ? q.hb : q.b) : q.alt && q.alt.k === k ? (q.alt.hb != null ? q.alt.hb : q.alt.b) : null);
// 숫자 글: 소수 둘째 자리까지, 0.1 보다 작으면 유효숫자 두 자리. 배수는 셋째 자리까지(받아 적고 다시 곱해도 맞게)
const k2RecN_ = (x) => (Math.abs(x) > 0 && Math.abs(x) < 0.1 ? String(Number(x.toPrecision(2))) : k2Q_(x));
const k2RecF_ = (f) => k2Num_(f, Math.abs(f) < 0.1 ? 5 : 3) + "배";
// 분량 글의 숫자만 f 배로: "약 5~6 ea" × 2 → "약 10~12 ea", "1 scoop(#18)" → "2 scoop(#18)". 숫자가 없으면 ""
function k2ScaleStr_(t, f) {
  const s = k2QtyPre_(t), qs = k2QtyAll_(s).filter((q) => !q.per); let o = "", p = 0;
  if (!qs.length) return new RegExp("^(약\\s*)?" + K2_QTY_N + "$").test(s) ? s.replace(new RegExp(K2_QTY_N), (x) => k2RecN_(k2QtyNum_(x) * f)) : "";
  qs.forEach((q) => { o += s.slice(p, q.ns) + k2RecN_(q.n * f) + (q.hi != null ? "~" + k2RecN_(q.hi * f) : ""); p = q.ne; });
  return o + s.slice(p);
}
// 분량을 한 줄 글로: "40g (1 portion)" · 숫자가 아니면 적힌 그대로
function k2RecAmt_(x) {
  const cm = (t) => String(t || "").trim().replace(/(^|[^\d.,])(\d{4,})(?![\d,])/g, (m, a, d) => a + k2Num_(d)), w = cm(x.w), v = cm(x.v);
  return w && v ? (/\d/.test(v) || !/\d/.test(w) ? w + " (" + v + ")" : w) : w || v || "양 안 적힘";
}
const k2RecTimes_ = (x, f) => k2RecAmt_({ w: k2ScaleStr_(x.w, f), v: k2ScaleStr_(x.v, f) });

// ---------- 재료 이름 → 프랩 · 발주 품목 ----------
// 앱의 재료 연결과 같은 차례: 매장이 정한 연결(map.ing) → 이름이 가장 비슷한 발주 품목 · 프랩.
// 프랩 레시피 이름은 영어라 흔한 음식 낱말만 한글로 바꿔 견준다(앱이 쓰는 낱말표와 같음)
const K2_REC_KO = {};
(
  "acai:아사이 bacon:베이컨 batter:배터 beef:비프 bell: black:블랙 blade:부채살 block:블록 blueberry:블루베리 boiled:삶은 bouillon:브이용 brioche:브리오슈 broccoli:브로콜리 brussels:방울양배추 butter:버터 cake: " +
  "calamari:깔라마리 carrot:당근 cheese:치즈 cherry:방울 chicken:치킨 chop:찹 chunk: clam:조개살 coating:코팅 cooked:구운 cream:크림 crumble:크럼블 cut: cutting:커팅 deep:딥 dice:다이스 dressing:드레싱 " +
  "egg:에그 eggplant:가지 finger:핑거 fish:어묵 fried:튀긴 fritto:프리또 frozen:냉동 garlic:갈릭 gorgonzola:고르곤졸라 grain:그레인 grana:그라나 grape:포도 green:그린 grilled:구운 herb:허브 honey:허니 " +
  "jalapeno:할라피뇨 juice:주스 lasagna:라자냐 leek:대파 lemon:레몬 luxe:럭스 mad:매드 mandarine:만다린 mashed:매쉬 meat: mix:믹스 mushroom:머쉬룸 mushrooms:버섯 mustard:머스타드 myeongran:명란 oil:오일 " +
  "olive:올리브 onion:양파 oyster:느타리 padano:파다노 pan:팬 panini:파니니 paste:페이스트 pepper:파프리카 pickle:피클 pineapple:파인애플 pizza:피자 portion:포션 potato:포테이토 prep: ragu:라구 rape:라페 " +
  "rapee:라페 ready: red:레드 ribs:립 rice:떡 rigatoni:리가토니 roasted:로스트 rosemary:로즈마리 rucola:루꼴라 sauce:소스 saute: scapes:마늘종 seafood:해산물 seasoning:시즈닝 shrimp:새우 sizzling:시즐링 " +
  "slice:슬라이스 sorbet:샤베트 sprout: stock:스톡 sweet:스위트 thawing: tomato:토마토 trimming: tteokbokki:떡볶이 white:화이트 whole:홀"
).split(" ").forEach((x) => { const p = x.split(":"); K2_REC_KO[p[0]] = p[1]; });
const K2_REC_KO2 = {
  "fried garlic": "튀긴 통마늘", "fried oyster mushrooms portion": "튀긴 새송이 포션", "garlic onion crumble": "갈릭 어니언 크럼블", "seafood mix portion thawing": "뉴 해산물 포션",
  "mushroom mix portion": "버섯 믹스 포션", "grilled leek portion": "그릴드 대파 포션", "boiled garlic": "보일드 갈릭",
};
const k2RecNz_ = (s) => String(s || "").toLowerCase().replace(/\(.*?\)|\[.*?\]/g, "").replace(/사용중단|단위\s*발주|단위발주|발주|단발성|냉장|냉동|통합|_+/g, " ")
  .replace(/[\d.,]+\s*(kg|g|ml|l|ea|개|pk|미)?/g, " ").replace(/[^a-z가-힣]/g, "").replace(/수프/g, "스프").replace(/쉬/g, "시").replace(/컬/g, "콜");
const k2RecBg_ = (s) => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const k = s.slice(i, i + 2); m.set(k, (m.get(k) || 0) + 1); } return m; };
// 이 모듈이 읽는 시트 키를 한 번에 불러온다(서버는 여러 번 여는 것이 느림)
const k2RecKv_ = (E) => k2Once_(E, "rec|kv", () => {
  const ms = E.kv.list("month.").filter((k) => /^month\.\d{4}-\d\d$/.test(k)).reverse().slice(0, 2);
  E.kv.need(["customRecipes", "prepMap", "map", "master.order", "master.foh", "hide", "itemCfg", "prepCfg", "recipePoint", "recipeTime", "menuSwap"].concat(ms)); return 1;
});
// 견줄 이름들: 발주 품목 이름 · 프랩 이름(영어 · 한글로 바꾼 것 · 한글 이름). post = 두 글자 묶음 → 그 묶음이 든 이름들
function k2RecKeys_(E) {
  return k2Once_(E, "rec|keys", () => {
    const keys = [], post = new Map();
    const put = (kind, id, obj, names) => names.forEach((n) => {
      const s = k2RecNz_(n), i = keys.length; if (!s) return; keys.push({ kind: kind, id: id, obj: obj, s: s });
      k2RecBg_(s).forEach((c, g) => { if (!post.has(g)) post.set(g, []); post.get(g).push([i, c]); });
    });
    const ko = (n) => n.toLowerCase().replace(/[a-z]+/g, (w) => (w in K2_REC_KO ? K2_REC_KO[w] : w));
    k2Items_(E).forEach((i) => put("item", i.name, i, [i.name].concat(i.names)));
    k2Recs_(E).filter((r) => r.kind === "prep").forEach((r) => put("prep", r.name, r, [r.name, ko(r.name), K2_REC_KO2[r.name.toLowerCase()] || "", r.short]));
    return { keys: keys, post: post };
  });
}
// 이름이 가장 비슷한 것: 두 글자 묶음이 겹치는 비율(똑같으면 1, 한쪽이 다른 쪽을 품으면 0.75 이상). 0.6 아래면 없음. 한 글자 이름은 똑같을 때만
function k2RecNear_(E, name) {
  const K = k2RecKeys_(E), a = k2RecNz_(name), inter = new Map(); let top = -1, sc = 0; if (!a) return null;
  const see = (i, v) => { if (v > sc || (v === sc && i < top)) { sc = v; top = i; } };
  if (a.length < 2) K.keys.forEach((k, i) => see(i, k.s === a ? 1 : 0));
  k2RecBg_(a).forEach((c, g) => (K.post.get(g) || []).forEach((p) => inter.set(p[0], (inter.get(p[0]) || 0) + Math.min(c, p[1]))));
  inter.forEach((n, i) => { const s = K.keys[i].s; see(i, s === a ? 1 : Math.max((2 * n) / (a.length + s.length - 2), a.indexOf(s) >= 0 || s.indexOf(a) >= 0 ? 0.75 : 0)); });
  return top >= 0 && sc >= 0.6 ? Object.assign({ sc: sc }, K.keys[top]) : null;
}
// 품목 이름(시트 이름 · 묶음 이름) → 품목. 프랩 이름 → 프랩 레시피
function k2RecItem_(E, n) {
  const m = k2Once_(E, "rec|items", () => { const t = new Map(); k2Items_(E).forEach((i) => [i.key, i.name].concat(i.names).forEach((x) => { if (!t.has(x)) t.set(x, i); })); return t; });
  return (n && m.get(String(n))) || null;
}
const k2RecPrep_ = (E, n) => k2Once_(E, "rec|preps", () => new Map(k2Recs_(E).filter((r) => r.kind === "prep").map((r) => [r.name, r]))).get(n) || null;
// 재료 이름 하나 → { kind:"item"|"prep"|"skip"|"", id, obj, auto(이름이 비슷해 이은 것), sc }
function k2RecLink_(E, n) {
  return k2Once_(E, "rec|link|" + n, () => {
    const f = (k2Obj_(E, "map").ing || {})[n], x = typeof f === "string" ? f.trim() : "";
    if (x === "skip") return { kind: "skip", id: "", obj: null };
    if (x.indexOf("prep:") === 0) { const p = k2RecPrep_(E, x.slice(5)); if (p) return { kind: "prep", id: p.name, obj: p }; } // 없어진 프랩으로 이어 둔 것은 아래에서 다시 찾는다
    else if (x) { const id = x.replace(/^item:/, ""), i = k2RecItem_(E, id); return { kind: "item", id: i ? i.name : id, obj: i }; } // 발주 시트에서 빠진 품목이어도 이름은 남긴다
    const b = k2RecNear_(E, n); return b ? { kind: b.kind, id: b.id, obj: b.obj, auto: 1, sc: b.sc } : { kind: "", id: "", obj: null };
  });
}
// 부피 · 개수를 무게로 바꾸는 근거: 같은 재료를 g 과 함께 적은 다른 줄들. 열쇠 → [{ u, g1(그 단위 하나의 g), ml1(1cc 의 g), from }]
const k2RecKey_ = (l, n) => (l.kind === "prep" || l.kind === "item" ? l.kind + ":" + l.id : "n:" + k2N_(n));
const k2QtyTag_ = (q) => q.u + (q.no ? "#" + q.no : "");
function k2RecDen_(E) {
  return k2Once_(E, "rec|den", () => {
    const m = new Map();
    k2Recs_(E).forEach((r) => r.ing.forEach((x) => {
      const q = k2Qty_(x.w, x.v), a = q && q.alt; if (!q || q.k !== "g" || !a || a.hi != null || q.hi != null) return;
      const k = k2RecKey_(k2RecLink_(E, x.n), x.n); if (!m.has(k)) m.set(k, []);
      m.get(k).push({ u: k2QtyTag_(a), g1: q.b / a.n, ml1: a.k === "ml" ? q.b / a.b : 0, from: r.name });
    }));
    return m;
  });
}
// 분량 → g: { g, how, est }. 근거 차례: 적힌 무게 → 같은 단위로 적은 다른 줄 → 매장 설정의 1큰술 무게(cfg.tbG) → 다른 부피로 적은 줄 → 물 → 1cc = 1g 어림(est).
// 개수는 근거가 없으면 null
function k2RecG_(E, key, q, cfg) {
  const w = k2QtyOf_(q, "g"), tb = cfg ? k2RecNum_(cfg.tbG) : 0; if (w != null) return { g: w, how: "", est: 0 }; if (!q) return null;
  const c = q.k === "ml" ? q : q.alt && q.alt.k === "ml" ? q.alt : q, n = c.hi != null ? c.hi : c.n, b = c.hb != null ? c.hb : c.b;
  const ev = k2RecDen_(E).get(key) || [], same = ev.filter((x) => x.u === k2QtyTag_(c)), vol = ev.filter((x) => x.ml1 > 0), from = "g (다른 레시피에 함께 적힌 무게)";
  if (same.length) { const g1 = k2Med_(same.map((x) => x.g1)); return { g: n * g1, how: "1" + c.u + " = " + k2RecN_(g1) + from, est: 0 }; }
  if (c.k !== "ml") return null;
  if (tb) return { g: (b / 15) * tb, how: "1TB = " + k2RecN_(tb) + (cfg.tbGEst ? "g (매장 설정의 어림 무게)" : "g (매장에서 잰 값)"), est: cfg.tbGEst ? 1 : 0 };
  if (vol.length) { const g1 = k2Med_(vol.map((x) => x.ml1)); return { g: b * g1, how: "1cc = " + k2RecN_(g1) + from, est: 0 }; }
  if (/^n:(물|정수|얼음물)$/.test(key)) return { g: b, how: "물 1cc = 1g", est: 0 };
  return { g: b, how: "1cc = 1g 으로 본 어림", est: 1 };
}

// ---------- 레시피 하나의 속 ----------
const K2_REC_KEY = (s) => String(s || "").replace(/&amp;/g, "&").replace(/½/g, "1/2").toLowerCase().replace(/[^0-9a-z가-힣/]/g, ""); // recipePoint · recipeTime 의 열쇠
const k2RecNum_ = (v) => { const n = k2V_(v); return n > 0 ? n : 0; };
// 시트에 있는 매장 레시피 원본(목록에는 없는 메모 · 시간 · 치수 칸을 읽으려고)
function k2RecRaw_(E, r) {
  const a = r.store ? (k2Obj_(E, "customRecipes")[r.kind] || []).filter((x) => x && x.name === r.name && !x.months && !x.until) : [];
  return a[a.length - 1] || {};
}
// 완성량: "3,300g (22 portions)" → { n, u, g, ml, ea, orders, og(한 오더 무게), ap } · "As needed" · 두 가지 중 고르기 → null
function k2RecYq_(t) {
  const s = k2QtyPre_(t), qs = k2QtyAll_(s).filter((q) => q.n > 0); if (!qs.length || /\bor\b|또는|혹은/i.test(s)) return null;
  const f = (k) => qs.filter((q) => q.k === k && !q.per)[0] || null, g = f("g"), ml = f("ml"), o = f("portion"), n = f("n"), per = qs.filter((q) => q.per)[0];
  const y = { n: qs[0].n, u: qs[0].u, orders: o ? o.n : per && n ? n.n : null, g: g ? g.b : null, ml: ml ? ml.b : null, ea: n && (o || !per) ? n.n : null }; // "50g 포션 약 40개" 의 40개는 포션 수
  if (per) y.og = per.b; if (qs[0].ap || (o && o.ap)) y.ap = 1;
  return y;
}
// 매장 메모: "1X = 별채 2팩 = 10오더 · 그믐 스테이크 1개 = 1오더" → 같다고 적힌 것끼리 묶어 읽는다
//  { o: 1X 가 몇 오더, og: 1오더 무게(g), menu:[{label, o}], raw:[{label, n(1X 에 몇 팩)}], pan:{size, n(1X 에 몇 팬)} }
function k2RecMemo_(list) {
  const f = { o: 0, oT: "", og: 0, ogT: "", menu: [], raw: [], pan: null };
  const parts = list.flatMap((t) => k2QtyPre_(String(t).replace(/\([^)]*\)/g, " ")).split(/\s*[·;\n]\s*|,\s+|\.\s+/));
  parts.forEach((st) => {
    const pn = /(\d+(?:\.\d+)?)\s*(?:X|타임)\s*=\s*(\d\/\d)\s*팬\s*(?:(\d+(?:\.\d+)?)\s*개|(절반|반))/i.exec(st);
    if (pn && !f.pan) f.pan = { size: pn[2], n: (pn[3] ? Number(pn[3]) : 0.5) / Number(pn[1]) };
    const all = st.split(/\s*(?:=|≈|→|->|⇒)\s*/).map((x) => { const qs = k2QtyAll_(x); return { qs: qs, label: qs.length ? x.slice(0, qs[0].s).trim() : "" }; }).filter((x) => x.qs.length);
    if (all.length < 2) return;
    const side = (k) => all.filter((x) => x.qs[0].k === k)[0], x = side("x"), o = side("portion"), g = side("g"), n = side("n");
    if (x && o && !f.o) { f.o = o.qs[0].n / x.qs[0].n; f.oT = st.trim(); }
    if (!x && o && g && !g.label && !o.label && !f.og) { f.og = g.qs[0].b / o.qs[0].n; f.ogT = st.trim(); }
    if (!x && o && n && n.label && !o.label && all.indexOf(n) < all.indexOf(o)) f.menu.push({ label: n.label, o: o.qs[0].n / n.qs[0].n, t: st.trim() });
    if (x) all.filter((s) => s.qs[0].k === "pk" && s.label && !f.raw.some((y) => y.label === s.label)).forEach((s) => f.raw.push({ label: s.label, n: s.qs[0].n / x.qs[0].n }));
  });
  return f;
}
// 화면에 보일 메모: 매장에서 적은 사실만(계산 방식을 적은 개발 메모 · 누가 언제 적었는지 꼬리표는 뺌), 같은 말은 한 번
const k2RecTag_ = (m) => String(m || "").replace(/\(\s*KM(?:\s*실측)?\s*(?:\(?\d+\/\d+\)?)?\s*\)/g, "").replace(/[,·]?\s*KM(?:\s*실측)?\s*(?:\(\d+\/\d+\)|\d+\/\d+)?\s*:?/g, " ")
  .replace(/\(\s+/g, "(").replace(/\s+\)/g, ")").replace(/\(\)/g, "").replace(/\s+/g, " ").trim();
function k2RecMemos_(cfg, raw) {
  const out = [];
  [cfg.memo, cfg.hot, /[=≈→]/.test(cfg.note || "") ? cfg.note : "", raw.memo].forEach((m) => {
    if (/POS|수불|비율|계산용|바뀌기 전|검증/.test(m || "")) return;
    const t = k2RecTag_(m); if (t && !out.some((o) => k2N_(o).indexOf(k2N_(t)) >= 0)) out.push(t);
  });
  return out;
}
// 1X 가 얼마나 나오는지: { kind, o(몇 오더), oT(근거), g · ml · ea(완성량), og · ogT(1오더 무게와 근거), sumG(재료 무게 합), m(메모에서 읽은 것) }
//  kind: batch 한 번에 여러 개분 · portion 한 번이 1포션 · pass 손질 · 해동 · 소분(타임으로 세지 않음) · none 재료가 안 적힘
function k2RecOut_(r, cfg, ing, m, yq, notes) {
  const amt = ing.filter((x) => x.q), gs = amt.filter((x) => x.q.k === "g"), sumG = k2Sum_(gs.map((x) => x.q.b)), Y = yq || {};
  const y = { kind: "batch", o: 0, oT: "", g: Y.g || 0, ml: Y.ml || 0, ea: Y.ea || 0, og: 0, ogT: "", sumG: sumG, m: m };
  if (m.o) {
    y.o = m.o; y.oT = "매장 메모 '" + m.oT + "'";
    if (Y.orders && Math.abs(Y.orders / m.o - 1) > 0.01) notes.push("1타임 오더 수가 다름: 매장 메모 " + k2RecN_(m.o) + "오더 · 레시피 완성량 " + r.yield + " → 매장 메모로 계산");
  } else if (Y.orders) { y.o = Y.orders; y.oT = "레시피 완성량 '" + r.yield.trim() + "'"; }
  if (r.kind === "prep") {
    const one = y.o === 1 || (!y.o && y.ea === 1);
    if (!ing.length) y.kind = "none";
    else if (!y.o && (!amt.length || (!yq && !ing[0].q))) y.kind = "pass"; // 주재료가 '적당량'인 손질 프랩
    else if ((!yq && !y.o) || (!y.g && !y.ml && one) || (y.o === 1 && y.g)) { y.kind = "portion"; y.o = 1; y.oT = y.oT || "레시피 한 번이 1포션"; }
    else if (amt.length === 1 && gs.length === 1 && y.g && Math.abs(sumG / y.g - 1) < 0.011) y.kind = "pass"; // 넣은 만큼 그대로 나오는 소분 · 해동
  }
  const og = (v, t) => { y.og = v; y.ogT = t; };
  if (y.kind === "portion" && !y.g && sumG) og(sumG, "1포션 재료 무게");
  else if (m.og) og(m.og, "매장 메모 '" + m.ogT + "'");
  else if (k2RecNum_(cfg.eaG)) og(k2RecNum_(cfg.eaG), "매장 설정 1개 무게");
  else if (Y.og) og(Y.og, "레시피 완성량");
  else if (y.g && y.o) og(y.g / y.o, "완성량 ÷ 오더 수");
  return y;
}
// 재료마다 분량 · 이어진 프랩/품목 + 1X 가 얼마나 나오는지(y)
function k2RecCore_(E, r) {
  return k2Once_(E, "rec|core|" + r.id, () => {
    const pc = k2Obj_(E, "prepCfg")[r.name], cfg = r.kind === "prep" && pc && typeof pc === "object" ? pc : {}, raw = k2RecRaw_(E, r), tell = [], notes = [], ing = [];
    r.ing.forEach((x) => {
      const q = k2Qty_(x.w, x.v), l = k2RecLink_(E, x.n), t = (x.w + " " + x.v).trim();
      const self = l.kind === "prep" && l.id === r.name && r.kind === "prep"; // 자기 이름을 재료로 적은 손질 프랩은 매장 설정의 원재료로
      if (!q && !/\d/.test(t) && t.replace(/[^가-힣]/g, "").length >= 6 && !/적당|약간|필요|기호|취향/.test(t)) { tell.push(x.n + " " + t); return; } // 재료가 아니라 설명을 적은 줄
      const it = self ? k2RecItem_(E, cfg.raw) : l.kind === "item" ? l.obj : null;
      ing.push({ n: x.n, w: x.w, v: x.v, q: q, prep: l.kind === "prep" && !self ? "prep:" + l.id : "", item: it ? it.name : l.kind === "item" ? l.id : "", odd: !q && /\d/.test(t), skip: l.kind === "skip" ? 1 : 0, key: k2RecKey_(l, x.n) });
    });
    const yq = k2RecYq_(r.yield), m = k2RecMemo_([cfg.memo, cfg.hot, cfg.note, raw.memo].filter(Boolean).map(k2RecTag_)), y = k2RecOut_(r, cfg, ing, m, yq, notes);
    const part = ing.filter((x) => !x.q || x.q.k !== "g").map((x) => (x.n + " " + (x.v || x.w)).trim());
    return { r: r, id: r.id, title: k2RecName_(r), cfg: cfg, raw: raw, ing: ing, tell: tell, notes: notes, memo: k2RecMemos_(cfg, raw), y: y, yq: yq, sum: { g: y.sumG, part: part } };
  });
}
// 재료 열쇠 → 그것을 쓰는 레시피 줄들 [{ r, x }]
function k2RecRev_(E) {
  return k2Once_(E, "rec|rev", () => {
    const m = new Map();
    k2Recs_(E).forEach((r) => k2RecCore_(E, r).ing.forEach((x) => { if (r.kind === "prep" && x.key === "prep:" + r.name) return; if (!m.has(x.key)) m.set(x.key, []); m.get(x.key).push({ r: r, x: x }); }));
    return m;
  });
}
// 다른 레시피의 재료 칸에 적힌 이 프랩의 이름들(많이 쓰인 차례). 영어 이름뿐인 프랩도 이것으로 한글 이름을 안다
function k2RecAlias_(E, name) {
  const n = new Map(); (k2RecRev_(E).get("prep:" + name) || []).forEach((u) => { const t = u.x.n.replace(/\s*\([^)]*\)\s*$/, "").trim(); n.set(t, (n.get(t) || 0) + 1); });
  return Array.from(n.keys()).sort((a, b) => n.get(b) - n.get(a));
}
// 레시피 고르기: "prep:이름" · "line:이름" · "menu:POS 메뉴 이름"(매장이 이어 둔 라인 레시피) · 그냥 이름이나 번호(9-3) → { r } | { why, near }
function k2RecGet_(E, id) {
  const all = k2Recs_(E), s = String(id == null ? "" : id).trim(), m = /^(prep|line|menu):([\s\S]*)$/.exec(s), nm = m ? m[2].trim() : s, kind = m ? (m[1] === "menu" ? "line" : m[1]) : "";
  const q = k2N_(nm), pool = kind ? all.filter((r) => r.kind === kind) : all; if (!q) return { why: "레시피 이름이 없음", near: [] };
  if (m && m[1] === "menu") {
    const t = (k2Obj_(E, "map").menu || {})[nm], l = typeof t === "string" ? pool.filter((r) => r.name === t)[0] : null;
    if (t === "skip") return { why: "'" + nm + "' 은 레시피가 없는 메뉴(세트 · 이용권 같은 줄)", near: [] }; if (l) return { r: l };
  }
  let hit = pool.filter((r) => r.name === nm);
  if (!hit.length) hit = pool.filter((r) => [r.name, r.short, r.ko].concat(r.kos).some((x) => k2N_(x) === q));
  if (!hit.length && /\d-\d/.test(nm)) hit = pool.filter((r) => r.code.replace(/\s/g, "") === nm.replace(/\s/g, ""));
  if (!hit.length && kind !== "line") hit = pool.filter((r) => r.kind === "prep" && k2RecAlias_(E, r.name).some((x) => k2N_(x) === q));
  const preps = hit.filter((r) => r.kind === "prep"); if (hit.length > 1 && preps.length === 1 && k2N_(hit[0].name) === k2N_(hit[1].name)) hit = preps; // 프랩과 라인에 같은 이름이 있으면 양이 적힌 프랩
  if (hit.length === 1) return { r: hit[0] }; if (hit.length) return { why: "'" + nm + "' 에 맞는 레시피가 여럿", near: hit.map(k2RecName_) };
  const a = k2RecNz_(nm), g = k2RecBg_(a), like = (x) => { const b = k2RecNz_(x); let n = 0; if (b.length < 2 || a.length < 2) return 0; k2RecBg_(b).forEach((c, k) => { n += Math.min(c, g.get(k) || 0); }); return (2 * n) / (a.length + b.length - 2); };
  const near = pool.map((r) => ({ r: r, s: Math.max.apply(null, [r.name, r.short].concat(r.kos).map(like)) })).filter((x) => x.s >= 0.4).sort((x, y) => y.s - x.s).slice(0, 5);
  return { why: "레시피 목록에 " + k2J_("'" + nm + "'", "이가") + " 없음", near: near.map((x) => k2RecName_(x.r)) };
}
// 끝난 메뉴인가(매장이 적어 둔 메뉴 교체 · 삭제) → { from, to } | null
function k2RecGone_(E, name) {
  const w = k2Obj_(E, "menuSwap")[name];
  return w && typeof w === "object" && (!w.from || w.from <= E.today) ? { from: k2IsDay_(w.from) ? w.from : "", to: w.to ? String(w.to) : "" } : null;
}
// 재료 열쇠의 이름: "prep:…" → 레시피 제목 · "item:…" → 품목 이름 · 나머지는 재료 칸에 적힌 이름
const k2RecKeyT_ = (E, key, n) => { const v = key.replace(/^\w+:/, ""); if (key.indexOf("prep:") === 0) return k2RecName_(k2RecPrep_(E, v)); const i = key.indexOf("item:") === 0 ? k2RecItem_(E, v) : null; return i ? i.dn : key.indexOf("item:") === 0 ? v : n; };
// 이 프랩 · 재료가 들어가는 레시피. id: "prep:…" · "item:…" · 부르는 이름(여러 재료에 맞으면 고르지 않고 후보만)
//  → { ok, id, nm, title, guess(비슷한 이름으로 찾았으면 물은 말), menus:[{ id, kind, name, nm, title, amt, gone }], preps:[… + via(그 프랩을 쓰는 메뉴들)] }
function k2UsedBy_(E, id) {
  k2RecKv_(E); const s = String(id || "").trim(), m = /^(prep|item|line|menu):([\s\S]*)$/.exec(s), no = (why, near) => ({ ok: false, why: why, near: near || [] }); let key = "", n = s, guess = ""; if (!k2N_(m ? m[2] : s)) return no("이름이 없음");
  if (m && (m[1] === "line" || m[1] === "menu")) { const g = k2RecGet_(E, s); return no(g.r ? k2J_(k2RecName_(g.r), "은는") + " 라인 메뉴라 다른 레시피에 들어가는 재료가 아님" : g.why, g.near); }
  if (m && m[1] === "item") { const i = k2RecItem_(E, m[2]); n = m[2]; key = "item:" + (i ? i.name : n); }
  else {
    const g = k2RecGet_(E, m ? s : "prep:" + s); if (!g.r && m) return no(g.why, g.near);
    if (g.r) key = "prep:" + g.r.name;
    else { // 재료 칸에 적힌 이름과 똑같은 것 → 그 말이 든 것 → 이름이 가장 비슷한 품목 · 프랩
      const q = k2RecSyn_(k2N_(s)), all = Array.from(k2RecRev_(E)).flatMap((e) => Array.from(new Set(e[1].map((u) => u.x.n))).map((x) => ({ n: x, key: e[0], q: k2RecSyn_(k2N_(x.replace(/\([^)]*\)/g, ""))) })));
      const same = all.filter((x) => x.q === q), hit = same.length ? same : q.length > 1 ? all.filter((x) => x.q.indexOf(q) >= 0) : [], keys = Array.from(new Set(hit.map((x) => x.key))); if (keys.length > 1) return no("'" + s + "' 에 맞는 재료가 여럿 · 어느 것인지 필요", keys.slice(0, 12).map((k) => k2RecKeyT_(E, k, hit.filter((x) => x.key === k)[0].n)));
      if (keys.length) { key = keys[0]; n = hit[0].n; } else { const l = k2RecLink_(E, s); key = k2RecKey_(l, s); if (l.auto && l.sc < 1) guess = s; }
    }
  }
  const title = k2RecKeyT_(E, key, n), nm = key.indexOf("prep:") === 0 ? k2RecNm_(k2RecPrep_(E, key.slice(5))) : title;
  const rows = (k) => { const by = new Map(); (k2RecRev_(E).get(k) || []).forEach((u) => { if (!by.has(u.r.id)) by.set(u.r.id, { r: u.r, a: [] }); by.get(u.r.id).a.push(k2RecAmt_(u.x)); }); return Array.from(by.values()); };
  const row = (u) => ({ id: u.r.id, kind: u.r.kind, name: u.r.name, nm: k2RecNm_(u.r), title: k2RecName_(u.r), amt: u.a.join(" + "), gone: u.r.kind === "line" ? k2RecGone_(E, u.r.name) : null });
  const via = (n, d, seen) => (seen[n] || d > 3 ? [] : ((seen[n] = 1), rows("prep:" + n).flatMap((u) => (u.r.kind === "prep" ? via(u.r.name, d + 1, seen) : k2RecGone_(E, u.r.name) ? [] : [k2RecNm_(u.r)]))));
  const all = rows(key).map(row), menus = all.filter((u) => u.kind === "line"), preps = all.filter((u) => u.kind === "prep"); if (!all.length) return no(k2J_("'" + title + "'", "이가") + " 들어가는 레시피를 못 찾음");
  preps.forEach((u) => { u.via = Array.from(new Set(via(u.name, 0, {}))); });
  return { ok: true, id: key, nm: nm, title: title, guess: guess, menus: menus, preps: preps };
}
// 짧게 부르는 이름: 한글 이름 → 짧은 이름 → 레시피 이름
const k2RecNm_ = (r) => r.ko || r.short || r.name;
// 제목 글에서 이름만: "별채 절임 (Star Pickle · Prep 9-3)" → "별채 절임". 이름에 든 괄호("(순한 맛)")는 남긴다
function k2RecSt_(t) {
  const s = String(t); let d = 0, i = s.length - 1; if (s[i] !== ")") return s;
  for (; i > 0; i--) { d += s[i] === ")" ? 1 : s[i] === "(" ? -1 : 0; if (!d) break; }
  return /[A-Za-z]|매장 레시피/.test(s.slice(i)) && s.slice(0, i).trim() ? s.slice(0, i).trim() : s;
}
// 치수 · 주의 · 시간 · 만드는 순서: 매장 레시피에 적힌 것이 먼저, 없으면 본사 레시피에서 모아 둔 것(앱 레시피 화면과 같음)
const K2_REC_DIM = /(\d+(?:\.\d+)?\s*(?:cm|mm|㎝|㎜)(?:\s*[*x×]\s*\d+(?:\.\d+)?\s*(?:cm|mm|㎝|㎜))?|\d+\s*등분)/i;
function k2RecPts_(E, r, raw) {
  const key = K2_REC_KEY(r.name), at = (k) => (k2Obj_(E, k)[r.kind] || {})[key] || {}, st = at("recipePoint"), tm = at("recipeTime"), arr = (a, b) => (Array.isArray(a) ? a : Array.isArray(b) ? b : []);
  const cl = (t) => String(t).replace(/\(\s*\d+\s*[˚°]?\s*[F℉]\s*\)\s*˚?/g, "").replace(/˚/g, "").replace(/\s+/g, " ").trim();
  const cut = (t) => cl(cl(t).replace(/^\[?\s*\d+\s*\.(?!\d)\s*/, "").replace(/^\[(.*)\]$/, "$1")), uniq = (a) => a.map(cut).filter((t, i, x) => t && x.indexOf(t) === i);
  const size = uniq(arr(raw.size, st.s)).filter((t) => K2_REC_DIM.test(t)), ccp = uniq(arr(raw.ccp, st.c)).filter((t) => !/^모든 재료가 잘 보일 수 있도록 플레이팅\s*한다\.?$/.test(t) && size.indexOf(t) < 0);
  return { points: { size: size, ccp: ccp }, time: uniq(raw.time && raw.time.length ? arr(raw.time) : arr(tm)), steps: (raw.steps && raw.steps.length ? arr(raw.steps) : arr(st.p)).map(cl).filter(Boolean), plate: String(raw.plate || st.pl || "").trim() };
}
// 레시피 한 장. 더한 칸: nm(짧게 부르는 이름) · orders(1X 가 몇 오더) · ordersWhy · eaGWhy · alias(다른 레시피에 적힌 이름) · tell(재료 칸에 적힌 설명) · steps · plate · inPrep(이 프랩이 들어가는 프랩) · gone · notes
function k2Rec_(E, id) {
  k2RecKv_(E); const g = k2RecGet_(E, id); if (!g.r) return { ok: false, why: g.why, near: g.near };
  return k2Once_(E, "rec|full|" + g.r.id, () => {
    const r = g.r, c = k2RecCore_(E, r), p = k2RecPts_(E, r, c.raw), prep = r.kind === "prep", u = prep ? k2UsedBy_(E, r.id) : null, y = c.y, Y = c.yq, o = y.kind === "batch" || y.kind === "portion" ? y.o : 0;
    const yq = Y ? { n: Y.n, u: Y.u, orders: y.o || Y.orders, g: Y.g, ml: Y.ml, ea: Y.ea } : o && y.kind === "batch" ? { n: o, u: "portion", orders: o, g: null, ml: null, ea: null } : null;
    const nms = [r.name, r.short].concat(r.kos).map(k2N_), alias = prep ? k2RecAlias_(E, r.name).filter((n) => nms.indexOf(k2N_(n)) < 0) : [];
    return { ok: true, id: r.id, kind: r.kind, name: r.name, nm: k2RecNm_(r), title: c.title, code: r.code, ing: c.ing, sum: c.sum, yield: r.yield, yq: yq, orders: o, ordersWhy: y.oT, shelf: r.shelf, memo: c.memo, eaG: y.og, eaGWhy: y.ogT,
      points: p.points, time: p.time, steps: p.steps, plate: p.plate, usedBy: u && u.ok ? u.menus : [], inPrep: u && u.ok ? u.preps : [], gone: prep ? null : k2RecGone_(E, r.name),
      alias: alias, tell: c.tell, notes: c.notes, store: r.store, src: r.store ? "매장 레시피(앱에서 고친 것)" : "본사 레시피 " + r.file };
  });
}

// ---------- 발주 품목 몇 팩 ----------
const K2_REC_UT = { pk: "팩", ea: "개", box: "박스", btl: "병", can: "캔", kg: "kg", portion: "오더" }, k2RecUu_ = (u) => K2_REC_UT[u] || u;
// 품목 1단위(1팩 · 1개)에 든 양: 규격 "1kg*10pk/box" 와 매장 설정(itemCfg)으로. 앱의 용량 읽기와 같음 → { g, ml, ea, u }
function k2RecPack_(E, it) {
  return k2Once_(E, "rec|pack|" + it.key, () => {
    const cf = k2Obj_(E, "itemCfg"), c = cf[it.key] || cf[it.name] || {}, U = String(it.unit || "").trim(), u = U.toLowerCase(), sp = String(it.spec || ""), o = { g: 0, ml: 0, ea: 0, u: "" }; let m;
    const put = (v, w, k) => { const x = k2QtyUnit_(w); o[x.k] = Number(v) * x.f * (k || 1); }, name = () => { const n = /([\d.]+)\s*(kg|g|ml|l)\b/i.exec(it.name); if (n) put(n[1], n[2]); };
    if (!sp && !/구매|EA|PK|BOX/i.test(U)) { // 규격이 없으면 단위 칸 · 이름에서
      m = /\/\s*([\d.,]+)\s*([a-z가-힣]+)/i.exec(U);
      if (m && /^(kg|g|l|ml|cc)$/i.test(m[2])) put(m[1].replace(/,/g, ""), m[2]); else { name(); if (m || /개|ea/i.test(U)) o.ea = 1; }
      if (u === "kg") o.g = 1000;
    } else if (u === "kg") o.g = 1000;
    else if ((m = /([\d.]+)\s*(kg|g|ml|l)\s*\*\s*([\d.]+)\s*([a-z]+)\s*\/\s*([a-z]+)/i.exec(sp))) put(m[1], m[2], m[4].toLowerCase() !== u && m[5].toLowerCase() === u ? Number(m[3]) : 1);
    else if ((m = /([\d.]+)\s*(kg|g|ml|l)\s*\/\s*[a-z]+/i.exec(sp)) || (m = /([\d.]+)\s*(kg|g|ml|l)\b/i.exec(sp))) put(m[1], m[2]);
    else if ((m = /^([\d.]+)\s*(구|개|ea|입)(?![a-z])/i.exec(sp))) o.ea = Number(m[1]);
    else o.ea = 1;
    if (k2RecNum_(c.ea)) o.ea = k2RecNum_(c.ea); if (k2RecNum_(c.g)) o.g = k2RecNum_(c.g);
    const lb = String(c.label || U).replace(/\/.*$/, "").trim(); o.u = K2_REC_UT[lb.toLowerCase()] || lb || "개"; return o;
  });
}
// 재료 양 q 의 times 배 = 그 품목 몇 단위: { n, u, est, how(부피를 무게로 바꾼 근거) } | null. 무게로만 파는 품목에 부피를 적은 것 등은 1cc = 1g 어림(est)
function k2RecUnits_(E, it, q, times, key) {
  if (!it || !q) return null;
  const p = k2RecPack_(E, it), v = (k) => { const b = k2QtyOf_(q, k); return b == null ? 0 : b * times; }, r = (n, est, u) => ({ n: n, u: u || p.u, est: est ? 1 : 0 });
  if (q.k === "pk") return r(v("pk"), 0, "팩"); if (v("g") && p.g) return r(v("g") / p.g); if (v("ml") && p.ml) return r(v("ml") / p.ml);
  if (v("n") && (p.ea || (!p.g && !p.ml) || (p.u === "개" && (p.g || p.ml) <= 500))) return r(v("n") / (p.ea || 1));
  if (v("g") && p.ml) return r(v("g") / p.ml, 1);
  if (v("ml") && p.g) { const g = k2RecG_(E, key, q, k2Obj_(E, "itemCfg")[it.key]); return Object.assign(r((g.g * times) / p.g, g.est), { how: g.how }); }
  return null;
}
const k2RecUp_ = (x) => Math.ceil(x - 1e-6);
// "13팩" · 딱 안 떨어지면 "12.5 → 13팩" · kg 은 올리지 않음. x = 올린 타임이 아니라 딱 필요한 만큼일 때
function k2RecUnT_(p) {
  const whole = p.u === "kg" || Math.abs(p.n - Math.round(p.n)) < 1e-6, less = p.x && p.u !== "kg" && k2RecUp_(p.x) < k2RecUp_(p.n);
  return (p.est ? "약 " : "") + k2RecN_(p.n) + (whole ? "" : " → " + k2Q_(k2RecUp_(p.n))) + p.u + (less ? "(딱 필요한 만큼이면 " + k2RecUp_(p.x) + p.u + ")" : "");
}
const k2RecW_ = (v, k) => (v >= 10000 ? k2Num_(v / 1000, 3) + (k === "g" ? "kg" : "L") : k2RecN_(v) + (k === "g" ? "g" : "ml"));

// ---------- 배수 계량 ----------
// 같은 재료를 부르는 다른 말(k2N_ 을 거친 글자로 견줌)
const K2_REC_SYN = [["어니언", "양파"], ["레드양파", "적양파"], ["갈릭", "마늘"], ["마늘쫑", "마늘종"], ["머시룸", "버섯"], ["시림프", "새우"], ["포테이토", "감자"], ["비네거", "식초"], ["비니거", "식초"], ["비네가", "식초"], ["슈가", "설탕"], ["솔트", "소금"], ["허니", "꿀"], ["캐롯", "당근"], ["밀크", "우유"], ["올리브유", "올리브오일"], ["오일", "기름"], ["머스터드", "머스타드"], ["스모키", "스모크"], ["훈제", "스모크"], ["달걀", "계란"], ["케첩", "케찹"]];
const k2RecSyn_ = (s) => K2_REC_SYN.reduce((t, p) => t.split(p[0]).join(p[1]), s);
// 로마자 줄임말을 소리로 읽은 이름("Z.B.Z 소스" → "지비지 소스"). 줄임말이 없으면 ""
const K2_REC_ABC = {}; "에이 비 씨 디 이 에프 지 에이치 아이 제이 케이 엘 엠 엔 오 피 큐 알 에스 티 유 브이 더블유 엑스 와이 지".split(" ").forEach((w, i) => { K2_REC_ABC[String.fromCharCode(65 + i)] = w; });
const k2RecAbc_ = (n) => { const t = String(n || ""), r = t.replace(/(?:[A-Z]\.)+[A-Z]\.?|(?:^|[^A-Za-z])[A-Z]{2,4}(?![A-Za-z])/g, (w) => w.replace(/[A-Z]\.?/g, (c) => K2_REC_ABC[c[0]])); return r === t ? "" : r; };
// 재료 이름이 아닌 묻는 말. 짧은 말은 똑같을 때만('또' 는 되고 '또띠아' 는 안 됨)
const K2_REC_STOP = new RegExp("^(?:기준|계량|계산|레시피|배합|배치|배수|타임|만들|만드|조금|감사|부터|까지|그림|정도|분량|재료|대충|보통|원래|실제|각각|따로|올라|얹|뿌리|섞|완성|완제품|결과|최종|합계|총량|전체|전부|모두|다해|오늘|내일|어제|모레|이번|얼마|해줘|알려|필요|이거|이걸|그거|그걸|저거|요거|여기|그럼|그러면|그냥|다시|지금|현재|한번|대략|최소|최대|단체|예약|손님|점심|저녁|아침|주말|평일|제가|혹시|만약|일단|근데|그런데|그리고|무게|중량|용량|바꿔|맞춰|줄여|늘려|남은|있는|함량|사용|투입|쿠리"
  + "|하면|해서|하고|되면|나오|나와|나올|있으면|있어|없어|정확히|넣|들어|인데|이고|이랑|으로|밖에|남았|남고|이면|에서|절반|(?:또|더|딱|약|각|총|합|몇|양|반|합쳐서|우리|매장|재고|메뉴|소스|프랩|오더|인분|개|팩|번|때|걸|거|것)(?:가|이|는|은|를|을|도|만|로|으로)?$)");
// 갈래 이름("면 몇 그램" · "고기 얼마"): 레시피에 그 갈래가 하나뿐일 때만
const K2_REC_KIND = [[/^(?:면|파스타|파스타면|누들)$/, /스파게티|리가토니|링귀|페투치|펜네|푸실리|라자냐(?:생)?면|파스타면/], [/^(?:밥|라이스)$/, /(?:^|[^슬])라이스$|볶음밥$/], [/^고기$/, /안심|등심|채끝|부채살|비프|갈비|가슴살|치킨|립$|스테이크$/]];
// 숫자 칸: 640 · "1,500" · "640g" · "1/2" → { n, u }
function k2RecVal_(v) { const n = k2V_(v); if (n === n) return { n: n, u: "" }; const q = k2QtyOne_(v); return q ? { n: q.n, u: q.u } : { n: NaN, u: "" }; }
// 낱말이 이 레시피의 어느 재료인가 → { xs:[줄], n } | { near:[이름], amb }. 여러 가지가 맞으면 고르지 않고 후보만
function k2RecIng_(E, R, text) {
  const by = new Map(); R.ing.forEach((x) => { if (!by.has(x.n)) by.set(x.n, []); by.get(x.n).push(x); });
  const names = Array.from(by.keys()), w = String(text || "").trim(), qs = Array.from(new Set([k2N_(w), k2N_(k2Josa_(w))])).filter(Boolean), long = qs.filter((q) => q.length > 1); if (!qs.length) return { near: names };
  const out = (hit, kind) => (new Set(hit.map((n) => by.get(n)[0].key)).size === 1 ? { xs: hit.flatMap((n) => by.get(n)), n: hit[0], kind: kind } : { near: hit, amb: 1 });
  const cl = (o, q) => ["슬라이스", "아이스크림"].reduce((t, w) => (q.indexOf(w) < 0 ? t.split(w).join("/") : t), o), tail = (o, q) => cl(o, q).slice(-q.length) === q; // "라이스" 는 "슬라이스" 가 아니다
  const bare = (t) => String(t).replace(/\([^)]*\)/g, " "), own = (n) => [k2N_(n), k2N_(bare(n)), k2N_(bare(k2RecAbc_(n)))].filter(Boolean), syn = long.map(k2RecSyn_).filter((q) => q.length > 1);
  const link = (n) => { const x = by.get(n)[0], it = k2RecItem_(E, x.item), p = x.prep ? k2RecPrep_(E, x.prep.slice(5)) : null; return [it ? [it.dn, it.name] : [], p ? [p.name, p.short].concat(p.kos) : []].map((a) => a.filter(Boolean)); };
  const end = (t) => k2RecSyn_(k2N_(bare(t).replace(/[\s_]*\d[\d.\-]*\s*(?:kg|g|ml|l|ea|pk)?(?:\/\S+)?\s*$/i, "")).replace(/(?:슬라이스|다이스|포션|찹|컷|홀)$/, ""));
  let kn = null; const known = () => (kn == null ? (kn = syn.some((q) => k2RecKnown_(E).has(q))) : kn); // 매장이 다른 재료로도 쓰는 이름("별빛 와인")이면 비슷한 이름("별빛 와인 식초")으로 넘겨짚지 않는다
  const kind = K2_REC_KIND.filter((k) => qs.some((q) => k[0].test(q)))[0], tailH = (t) => [2, 3, 4].some((k) => K2_REC_HEAD.test(t.slice(-k))), made = (n) => tailH(end(n)); // 이름이 소스 · 시즈닝 같은 말로 끝나는 줄
  // 믿을 만한 차례: 적힌 이름 그대로 → 이어진 품목 · 프랩 이름 그대로 → 이름 끝이 같음("양파" = "보라 어니언") → 갈래 이름("면") → 이름 속에 듦 → 이어진 이름의 한 부분
  const steps = [
    (n) => qs.some((q) => own(n).indexOf(q) >= 0 || (q.length === 2 && /[이가은는을를도만와과랑]$/.test(q) && own(n).indexOf(q[0]) >= 0)), // 한 글자 이름은 조사까지("무가")
    (n) => qs.some((q) => own(n).some((o) => k2RecSyn_(o) === k2RecSyn_(q))) || long.some((q) => link(n).some((a) => a.some((t) => k2N_(t) === q))), // 뜻이 같은 말("허니" = "꿀") · 이어진 이름
    (n) => syn.some((q) => own(n).some((o) => tail(k2RecSyn_(o), q))),
    (n) => !!kind && !made(n) && kind[1].test(end(n)),
    (n) => syn.some((q) => own(n).some((o) => { const s = cl(k2RecSyn_(o), q), i = s.indexOf(q); return i >= 0 && !tailH(s.slice(i + q.length)); })), // "마늘" 은 "마늘 시즈닝" 보다 "구운 마늘 찹"
    (n) => syn.some((q) => own(n).some((o) => { const s = cl(k2RecSyn_(o), q); return s.indexOf(q) >= 0 ? !K2_REC_HEAD.test(q) && !known() : s.length > 1 && q.indexOf(s) >= 0 && !known(); })),
    // 품목 이름은 어디에 들든("초롱" = "초롱씨앗유"), 소스 · 크림 같은 말과 프랩 이름은 끝이 같을 때만("크림" 은 "달감자크림스프" 가 아니다). 페이스트로 적힌 줄은 품목 이름이 소스여도 "소스" 가 아님
    (n) => { const L = link(n); return syn.some((q) => !/^[a-z]{1,3}$/.test(q) && !(K2_REC_HEAD.test(q) && made(n)) && (L[0].some((t) => (K2_REC_HEAD.test(q) ? tail(end(t), q) : cl(end(t), q).indexOf(q) >= 0 || (/\(([^)]*)\)/.test(t) && tail(k2RecSyn_(k2N_(RegExp.$1)), q)))) || L[1].some((t) => tail(end(t), q)))) && !known(); },
  ];
  for (let i = 0; i < steps.length; i++) { const hit = names.filter(steps[i]); if (hit.length) return out(hit, i === 3 ? 1 : 0); }
  const near1 = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) { const d = k2Ed_(k2Jamo_(a[i]), k2Jamo_(b[i])); if (d > 1) return 9; n += d; } return n; }; // 글자마다 자모 하나까지만 다른 오타. '별' 과 '달' 은 다른 말
  const typo = K2_REC_STOP.test(qs[0]) || known() ? [] : names.filter((n) => long.some((q) => own(n).some((o) => o.length === q.length && near1(o, q) <= (q.length > 3 ? 2 : 1))));
  return typo.length ? out(typo) : { near: names };
}
// 재료 줄 하나를 부르는 이름들(적힌 이름 · 이어진 품목 · 프랩 이름) · 말 w 가 통째로 그 이름(이나 그 오타)인 줄들. 꾸밈말이 더 붙었거나 매장의 다른 재료 이름이면 null
const k2RecCall_ = (E, x) => { const it = k2RecItem_(E, x.item), p = x.prep ? k2RecPrep_(E, x.prep.slice(5)) : null; return [x.n, x.n.replace(/\([^)]*\)/g, "")].concat(it ? [it.dn, it.name] : [], p ? [p.name, p.short].concat(p.kos) : []).filter(Boolean).map((n) => k2RecSyn_(k2N_(n))); };
const k2RecForms_ = (w) => Array.from(new Set([w, k2Josa_(w)].map((t) => k2RecSyn_(k2N_(t))))).filter(Boolean);
function k2RecFull_(E, R, w) {
  const h = k2RecIng_(E, R, w), qs = k2RecForms_(w); if (!h.xs || h.kind) return h.xs || null;
  return h.xs.some((x) => k2RecCall_(E, x).some((n) => qs.some((q) => n.indexOf(q) >= 0)) || (/\s/.test(w) && qs.some((q) => q.length === k2N_(x.n).length))) ? h.xs : null;
}
// 그 재료를 물은 단위로 재면 원래 얼마인가: { b, how } | { why }
function k2RecBase_(E, R, hit, U, labs) {
  const x = hit.xs[0], amt = hit.xs.map(k2RecAmt_).join(" + "), own = x.q ? x.q.u || "" : "";
  if (hit.xs.some((y) => !y.q)) return { why: k2J_("'" + hit.n + "'", "은는") + " 레시피에 양이 숫자로 없어(" + amt + ") 기준으로 쓸 수 없음" };
  const lab = U.k === "pk" ? labs.filter((p) => k2N_(p.label) === k2N_(hit.n))[0] : null; if (lab) return { b: lab.n, how: "1타임 = " + lab.label + " " + k2Q_(lab.n) + "팩(매장 메모)" };
  const mid = (q, k) => { const c = q.k === k ? q : q.alt && q.alt.k === k ? q.alt : null; return c ? (c.hb != null ? (c.b + c.hb) / 2 : c.b) : null; }; // 범위는 가운데 값
  const sum = (k) => { const a = hit.xs.map((y) => mid(y.q, k)); return a.some((v) => v == null) ? null : k2Sum_(a); }, b = sum(U.k);
  if (b) return { b: b, how: hit.xs.some((y) => y.q.hi != null) ? "레시피가 " + amt + " 라 가운데 값으로 셈" : "" };
  const it = k2RecItem_(E, x.item), pack = it ? k2RecPack_(E, it) : null, cfg = (it ? k2Obj_(E, "itemCfg")[it.key] : x.prep ? k2Obj_(E, "prepCfg")[x.prep.slice(5)] : null) || {};
  if (U.k === "g") { const gs = hit.xs.map((y) => k2RecG_(E, y.key, y.q, cfg)); if (gs.every((g) => g && !g.est)) return { b: k2Sum_(gs.map((g) => g.g)), how: gs[0].how }; }
  if (U.k === "ml" && sum("g")) { const d = k2RecG_(E, x.key, { n: 1, u: "ml", k: "ml", b: 1 }, cfg); if (d && !d.est) return { b: sum("g") / d.g, how: d.how }; }
  if (/^(pk|n|box|can|btl|통|단)$/.test(U.k)) { // 팩 · 박스 · 개로 말하면 발주 품목 규격으로
    const fit = pack && (U.k === "box" || (U.k === "n" ? pack.u === "개" : pack.u !== "kg")), k = fit && pack.g && sum("g") ? "g" : fit && pack.ml && sum("ml") ? "ml" : "", mul = U.k === "box" && pack && pack.u !== "박스" ? it.per : 1;
    if (k && mul) return { b: sum(k) / (pack[k] * mul), how: "1" + k2RecUu_(U.u) + " = " + k2RecW_(pack[k] * mul, k) + " (" + it.dn + " 규격)" };
  }
  return { why: k2J_("'" + hit.n + "'", "은는") + " 레시피에 '" + amt + "' 라고만 있어 " + k2RecUu_(U.u) + " 단위로 바꿀 근거가 없음" + (own ? " · " + k2RecUu_(own) + " 단위로 주면 계산됨" : "") };
}
// 배수 찾기 → { f, why, notes, up(완성량 · 오더로 맞춘 것) } | { no, near }
function k2RecFac_(E, R, c, B) {
  const y = c.y, notes = [], no = (why, near) => ({ no: why, near: near || [] }), done = (f, why, up) => ({ f: f, why: why, notes: notes, up: up ? 1 : 0 }), one = R.kind === "line" ? "메뉴 1개" : "1타임";
  if (B.only) { const h = k2RecIng_(E, R, B.only), f = k2RecVal_(B.factor).n; return no("'" + (h.n || B.only) + "'만 바꾸는 것이라 레시피 전체 계량이 아님" + (h.xs && f > 0 ? " · " + h.n + " " + h.xs.map((x) => k2RecAmt_(x) + (x.q ? " → " + k2RecTimes_(x, f) : "")).join(", ") + " · 나머지 재료는 그대로" : "")); }
  if (B.factor != null) { const f = k2RecVal_(B.factor).n; return f > 0 ? done(f, one + "의 " + k2RecF_(f)) : no("배수를 못 읽음: " + B.factor); }
  if (B.ing) {
    const w = String(B.ing), A = k2RecVal_(B.amount), a = A.n, ut = B.u || A.u, U = k2QtyUnit_(ut), lab = y.m.raw.filter((p) => [k2N_(w), k2N_(k2Josa_(w))].indexOf(k2N_(p.label)) >= 0)[0], hit = k2RecIng_(E, R, w);
    if (!(a > 0)) return no(k2J_("'" + w + "'", "을를") + " 얼마로 할지 숫자가 없음"); if (ut && !U) return no("단위를 못 읽음: " + ut);
    if (!hit.xs && lab && U && U.k === "pk") { notes.push("1타임 = " + lab.label + " " + k2Q_(lab.n) + "팩(매장 메모)"); return done(a / lab.n, "기준 " + lab.label + " " + k2Q_(lab.n) + "팩 → " + k2RecN_(a) + "팩 = " + k2RecF_(a / lab.n)); }
    if (!hit.xs) return hit.amb ? no("'" + w + "' 에 맞는 재료가 여럿 · 어느 것 기준인지 필요: " + hit.near.join(", "), hit.near) : no(k2J_("'" + w + "'", "은는") + " 이 레시피 재료에 없음 · 재료: " + hit.near.join(", "), hit.near);
    const on = hit.xs.filter((x) => x.q); if (on.length && on.length < hit.xs.length) { notes.push(k2J_(hit.n, "은는") + " 양이 숫자로 적힌 줄(" + on.map(k2RecAmt_).join(" + ") + ")만 기준으로 셈"); hit.xs = on; }
    const q = hit.xs[0].q, V = U || (q ? { u: q.u, k: q.k, f: q.k ? q.b / q.n : 1 } : { u: "", k: "g", f: 1 }), base = k2RecBase_(E, R, hit, V, y.m.raw); if (base.why) return no(base.why);
    const f = (a * V.f) / base.b; if (base.how) notes.push(base.how); if (hit.xs.length > 1) notes.push(k2J_(hit.n, "이가") + " " + hit.xs.length + "줄이라 합으로 셈"); if (!U) notes.push("단위를 안 적어 레시피 단위(" + (k2RecUu_(V.u) || "숫자") + ")로 봄");
    return done(f, "기준 " + hit.n + " " + k2RecN_(base.b / V.f) + k2RecUu_(V.u) + " → " + k2RecN_(a) + k2RecUu_(V.u) + " = " + k2RecF_(f));
  }
  if (B.orders == null && B.total == null && B.yield == null) return no("얼마로 계량할지(배수 · 기준 재료의 양 · 오더 수 · 완성량) 없음");
  const T = k2RecVal_(B.orders != null ? B.orders : B.total != null ? B.total : B.yield), ut = B.orders != null ? "오더" : B.u || T.u || (c.yq ? c.yq.u : "g"), U = k2QtyUnit_(ut); if (!U || !(T.n > 0)) return no("완성량을 못 읽음: " + (B.orders != null ? B.orders : B.total != null ? B.total : B.yield) + " " + ut);
  const n = T.n * U.f, t = k2RecN_(T.n) + k2RecUu_(U.u), set = (base, txt, note) => { if (note) notes.push(note); return done(n / base, one + " " + txt + " → " + t + " = " + k2RecF_(n / base), 1); };
  if (U.k === "x") return done(n, one + "의 " + k2RecF_(n)); if (R.kind === "line") return U.k === "portion" || U.k === "n" ? done(n, "메뉴 " + k2RecN_(n) + "개분") : no("라인 메뉴는 몇 개분인지(오더)로 계량함");
  if (U.k === "portion") return y.o ? set(y.o, k2RecN_(y.o) + "오더", y.oT) : no("1타임이 몇 오더인지 레시피 · 매장 메모에 없음 · 완성 무게나 배수로 주면 계산됨");
  const og = y.g || (y.o && y.og ? y.o * y.og : 0), d = k2RecG_(E, "prep:" + R.name, { n: 1, u: "ml", k: "ml", b: 1 }, c.cfg), den = d && !d.est ? d : null;
  if (U.k === "g" && og) return set(og, k2RecW_(og, "g"), y.g ? "" : "1오더 " + k2RecN_(y.og) + "g × " + k2RecN_(y.o) + "오더로 셈");
  if (U.k === "ml" && y.ml) return set(y.ml, k2RecW_(y.ml, "ml"));
  if (U.k === "ml" && og && den) return set(og / den.g, k2RecW_(og / den.g, "ml"), den.how);
  if (U.k === "g" && y.ml && den) return set(y.ml * den.g, k2RecW_(y.ml * den.g, "g"), den.how);
  if (U.k === "n" && y.ea) return set(y.ea, k2RecN_(y.ea) + k2RecUu_(U.u));
  if (U.k === "g" && !y.ml && c.sum.g && !c.sum.part.length) return set(c.sum.g, "재료 합 " + k2RecW_(c.sum.g, "g"), "완성 무게가 레시피에 없어 재료 무게 합으로 셈");
  return no("이 레시피 완성량은 '" + (R.yield || "안 적힘") + "' 이라 " + k2RecUu_(U.u) + " 로는 못 맞춤(바꿀 근거 없음)");
}
// 배수로 다시 계량. rec = k2Rec_ 결과나 id. by: { factor } | { ing, amount, u } | { orders } | { yield, u } | { total, u }(완성량) | { only, factor }(재료 하나만 → ok:false 와 그 재료의 새 양)
//  → { ok, id, nm, title, kind, factor, why, rows:[{ n, base, out, v(숫자), u, asis(양이 숫자가 아니라 그대로) }], sum:{g}, part(무게를 모르는 재료가 있음), yield, yieldOut, orders, shelf, notes, care } | { ok:false, why, near }
function k2Scale_(E, rec, by) {
  k2RecKv_(E); const R = typeof rec === "string" ? k2Rec_(E, rec) : rec, no = (why, near) => ({ ok: false, why: why, near: near || [] }); if (!R || !R.ok) return no((R && R.why) || "레시피가 없음", R && R.near);
  if (!R.ing.length) return no("레시피에 재료가 안 적혀 있어 계량할 수 없음");
  const c = k2RecCore_(E, k2Recs_(E).filter((r) => r.id === R.id)[0]), y = c.y, F = k2RecFac_(E, R, c, by || {}), f = F.f, notes = F.notes; if (F.no) return no(F.no, F.near); if (!(f > 0) || !isFinite(f)) return no("배수를 못 구함");
  y.m.raw.forEach((l) => { if (!notes.some((t) => t.indexOf(l.label) >= 0)) notes.push(l.label + " " + k2RecN_(l.n * f) + "팩(매장 메모 1타임 = " + k2Q_(l.n) + "팩)"); }); // "3타임이면 별채 몇 팩"
  if (f > 50 || f < 0.02) notes.push("원래의 " + k2RecF_(f) + "라 단위가 맞는지 다시 볼 것");
  const rows = R.ing.map((x) => {
    const w = k2ScaleStr_(x.w, f), v = k2ScaleStr_(x.v, f), as = !w && !v;
    return { n: x.n, base: k2RecAmt_(x), out: as ? k2RecAmt_(x) : k2RecAmt_({ w: w || x.w, v: v || x.v }), v: x.q ? Number((x.q.n * f).toFixed(4)) : null, u: x.q ? x.q.u : "", asis: as ? 1 : 0 };
  });
  if (R.kind === "prep" && y.kind === "batch") {
    const cap = k2RecCap_(R), up = k2RecUp_(f); if (F.up && Math.abs(f - up) > 1e-6) notes.push("타임으로 맞추면 " + k2Q_(up) + "타임");
    if (cap && f > cap) notes.push("한 번에 최대 " + cap + "X 라고 적혀 있어 " + Math.ceil(f / cap - 1e-6) + "번에 나눠 만듦");
  }
  return { ok: true, id: R.id, nm: R.nm, title: R.title, kind: R.kind, factor: f, why: F.why, rows: rows, sum: { g: c.sum.g * f }, part: c.sum.part.length ? 1 : 0, yield: R.yield, yieldOut: k2ScaleStr_(R.yield, f), orders: y.kind === "batch" && y.o ? y.o * f : 0, shelf: R.shelf, notes: notes, care: k2RecCare_(R) };
}
// 주의 줄 가운데 한 번에 만들 양을 정한 것 · 거기 적힌 최대 배수
const k2RecCare_ = (R) => (R.points ? R.points.ccp : []).filter((t) => /최대\s*\d|\d\s*(X|x|타임)(?![a-z])/.test(t));
const k2RecCap_ = (R) => { const m = k2RecCare_(R).map((t) => /최대\s*(\d+)\s*(?:X|x|타임)/.exec(t)).filter(Boolean)[0]; return m ? Number(m[1]) : 0; };

// 한글로 쓴 수: "열두" 12 · "육백사십" 640 (단위가 바로 뒤에 올 때만 바꿈)
const K2_REC_HAN = "한1 두2 세3 네4 다섯5 여섯6 일곱7 여덟8 아홉9 열10 스무20 스물20 서른30 마흔40 쉰50 예순60 일흔70 여든80 아흔90 일1 이2 삼3 사4 오5 육6 칠7 팔8 구9".split(" ").reduce((o, x) => { o[x.replace(/\d+/, "")] = Number(x.replace(/\D+/, "")); return o; }, {});
const K2_REC_ONE = "한|두|세|네|다섯|여섯|일곱|여덟|아홉", K2_REC_TEN = "열|스무|스물|서른|마흔|쉰|예순|일흔|여든|아흔", K2_REC_SINO = "일이삼사오육칠팔구";
function k2RecHan_(t) {
  if (!/[백천십]/.test(t) && t.length === 1) return K2_REC_HAN[t]; const u = { "천": 1000, "백": 100, "십": 10 }; let n = 0, d = 0;
  if (/^[일이삼사오육칠팔구십백천]+$/.test(t) && !/^일곱/.test(t)) { t.split("").forEach((c) => { if (u[c]) { n += (d || 1) * u[c]; d = 0; } else d = K2_REC_HAN[c]; }); return n + d; }
  const m = new RegExp("^(" + K2_REC_TEN + ")?(" + K2_REC_ONE + ")?$").exec(t); return m ? (K2_REC_HAN[m[1]] || 0) + (K2_REC_HAN[m[2]] || 0) : 0;
}
// 묻는 글을 읽기 좋게: 붙여 쓴 것은 띄우고, 한글 수 · 반 · 분수 · %는 숫자로. "양파640그램밖에" → "양파 640그램 밖에" · "한 타임 반" → "1.5타임" · "3분의 1" → "1/3" · "20% 늘려" → "1.2배"
const k2ScalePre_ = (t) => k2QtyPre_(t).replace(/(?:더블|따블|갑절|곱절)(?=$|[^가-힣]|로|으로|배|계량|만|이)/g, "2배")
  .replace(/(\d[\d,.]*)\s*(kg|키로|킬로|g|그램|그람|cc|ml|l|리터)\s*[x×*]\s*(\d+)\s*(?:개|팩|봉|통|병)?(?![\d.])/gi, (m, n, u, k) => k2V_(n) * Number(k) + u + " ") // 500g x 2 = 1,000g
  .replace(/(^|[^a-z가-힣\d])[x×*]\s*(\d+(?:\.\d+)?)(?![\d.]|\s*(?:g|kg|cc|ml|cm|mm))/gi, "$1$2배 ").replace(/([가-힣)])(?=\d)/g, "$1 ")
  .replace(/(\d+(?:\.\d+)?)\s*(?:%|퍼센트|프로)\s*(?:정도\s*|만\s*|씩\s*)?(늘|더|추가|증량|많|크게)?(줄|덜|감량|빼|적|작)?/g, (m, n, up, dn) => k2Num_(up ? 1 + n / 100 : dn ? 1 - n / 100 : n / 100, 4) + "배 ")
  .replace(/(\d+)\s*분의\s*(\d+)/g, "$2/$1").replace(/(\d+)\s*(?:과|와|하고)\s*(?=\d+\/\d)/g, "$1 ")
  .replace(new RegExp("(^|[^가-힣])((?:" + K2_REC_TEN + ")?(?:" + K2_REC_ONE + ")|(?:" + K2_REC_TEN + ")|[" + K2_REC_SINO + "십백천]*[십백천][" + K2_REC_SINO + "십백천]*)\\s*(?=(?:배|타임|팩|봉|개|통|장|오더|인분|명분|마리|캔|병|박스|컵|번|큰\\s*술|작은\\s*술|그램|그람|키로|킬로|리터|kg|g|cc|ml)(?![가-힣]*\\d))", "g"), (m, a, h) => a + k2RecHan_(h) + " ")
  .replace(new RegExp("([가-힣])((?:열|스물|서른)?(?:두|세|네|다섯|여섯|일곱|여덟|아홉)|열|스무)(?=(?:배|타임|오더|인분))", "g"), (m, a, h) => a + " " + k2RecHan_(h)) // "양파두배로"
  .replace(/(^|[^가-힣])반\s*(?=(?:키로|킬로|kg|리터|컵|팩|통|봉|개|박스|큰\s*술))/gi, "$1 0.5") // 반 키로
  .replace(/(\d+(?:\.\d+)?)\s*(?:kg|키로|킬로)(?:그램|그람)?\s*(\d{3})(?:\s*(?:g(?![a-z])|그램|그람)|(?=\s*(?:$|있|남|밖에|기준|으로|정도|이면)))/gi, (m, kg, g) => Number(kg) + Number(g) / 1000 + "kg ") // 1키로 200 = 1.2kg
  .replace(/(\d\s*(?:킬로그램|키로그램|밀리리터|그램|그람|키로|킬로|리터|밀리|미리|kg|ml|cc|g|l))(?=[가-힣])/gi, "$1 ")
  .replace(/(\d+)\s*(배|타임|배치|배합|X|kg|키로|킬로|L|리터|컵|팩|통)\s*반(?=$|[^가-힣]|으로|만|정도|이면|쯤|을)/gi, (m, n, u) => Number(n) + 0.5 + u + " ")
  .replace(/(\d+)\s*(?:번|회)(?=\s*(?:만들|분량|할\s*(?:때|거|건|양)|하려))/g, "$1배") // "두 번 만들 거"
  .replace(/\d[\d,.\/]*\s*[a-z가-힣]{0,3}\s*(?:말고|대신|아니고|아니라)/gi, " "); // "3타임 말고 2타임"
// 재료 이름이 아닌 낱말: 숫자 · 묻는 말 · "애매하게" "남았는데" 같은 꾸밈말
const k2ScaleSkip_ = (t) => /\d/.test(t.t) || K2_REC_STOP.test(t.n) || (/(?:게|히|서|고|며|데|지만|아요|어요|.에|에는|에도)$/.test(t.n) && !/(?:망고|[꽃대멍]게)$/.test(t.n));
// 질문 글 → 계량 기준: "양파 640그램 기준" { ing, amount, u } · "2배합" "반 배치" { factor } · "2리터만" { total, u } · "30오더" { orders }
//  · "설탕만 두 배로" { only, factor }(재료 하나만 바꾸는 것 → k2Scale_ 이 까닭과 함께 ok:false). 못 찾으면 null
//  skip = 이미 다른 뜻으로 쓴 자리(레시피 이름 등) [{ s, e }]
function k2ScaleAsk_(E, rec, text, skip) {
  k2RecKv_(E); const R = typeof rec === "string" ? k2Rec_(E, rec) : rec; if (!R || !R.ok) return null;
  const src = String(text || ""), me = k2RecMine_(E, R), r = me.r, mine = me.names, y = k2RecCore_(E, r).y;
  const has = (t) => mine.some((n) => k2N_(n).indexOf(k2N_(k2Josa_(t))) >= 0), lab = (t) => y.m.raw.some((p) => k2N_(p.label) === k2N_(k2Josa_(t)));
  const bare = (t) => { const j = k2Josa_(t), any = (h) => h.xs || h.amb; return j === t || R.ing.some((x) => k2N_(x.n) === k2N_(t)) || (!any(k2RecIng_(E, R, j)) && any(k2RecIng_(E, R, t))) ? t : j; }; // "비네가" 의 가는 조사가 아님
  const cut = (skip || []).map((k) => { // 이름으로 잡힌 자리의 끝 낱말이 재료면 남긴다: "절임 양파 640그램 기준" 의 양파
    const m = /\s(\S+)$/.exec(src.slice(k.s, k.e)), aft = src.slice(k.e); return m && /^\s*\d/.test(aft) && !/^\s*[\d.,]+\s*\S{0,4}\s*(?:만들|만드|나오|나와)/.test(aft) && !has(m[1]) && ((h) => h.xs || h.amb)(k2RecIng_(E, R, m[1])) ? { s: k.s, e: k.e - m[1].length } : k;
  });
  const s = k2ScalePre_(k2RecCut_(r.code, mine, src, cut)), qs = k2QtyAll_(s).filter((q) => q.n > 0), toks = k2RecToks_(s), W = k2RecSaid_(E, R, s, toks).ws, before = (i) => toks.filter((t) => t.e <= i).reverse(), at = []; for (let i = s.indexOf("§"); i >= 0; i = s.indexOf("§", i + 1)) at.push(i);
  const far = (q) => Math.min.apply(null, [1e9].concat(at.map((i) => (i < q.s ? q.s - i : i - q.e + 0.5)))); // 레시피 둘을 함께 물으면("달무침 3타임, 별채 절임 2타임") 이름에 가까운 수
  const xs = qs.filter((q) => q.k === "x"), many = xs.filter((q) => q.n !== 1).sort((a, b) => far(a) - far(b)), x = (/했는데|였는데|에서/.test(s) ? many.slice().sort((a, b) => b.s - a.s)[0] : many[0]) || xs[0];
  const solo = (i) => { const t = before(i)[0], v = t && W.filter((x) => x.e === t.e)[0]; return v && (/만$/.test(t.t) || /^\)만(?![가-힣])/.test(s.slice(t.e)) || /넣|덜|빼|%|퍼센트|프로/.test(src)) ? bare(v.w) : ""; }, scale = (f, i) => (solo(i) ? { only: solo(i), factor: f } : { factor: f });
  if (x && x.n !== 1 && !/기준|맞춰|맞추|밖에/.test(s)) return s.slice(x.ne, x.e).trim() === "배" ? scale(x.n, x.s) : { factor: x.n };
  const h = /절반|(?:^|[^가-힣])반(?=으로|만|\s*(?:타임|배치|배합|배|(?:분량|양)(?=$|[^가-힣]|으로|만|을|이)))/.exec(s); if (h) return scale(0.5, h.index + 1);
  const fr = /(?:^|[\s§])((?:\d+ )?(\d+)\/(\d+))\s*(?:만(?![가-힣])|로(?![가-힣])|정도|분량)/.exec(s); if (fr && Number(fr[2]) < Number(fr[3]) && Number(fr[3]) <= 10) return { factor: k2QtyNum_(fr[1]) }; // "12/25 만들 것" 은 날짜
  const found = [], rest = [];
  const pts = (q) => q.k === "portion" && W.some((v) => v.xs && v.xs.some((x) => k2QtyOf_(x.q, "portion")) && /^\s*$/.test(s.slice(v.e, q.s))); // "양념 고기 5포션 기준": 재료를 포션으로 적은 레시피면 그 재료의 양
  qs.filter((q) => q.k !== "x" && (q.k !== "portion" || pts(q))).forEach((q) => {
    // 숫자가 레시피 이름 바로 뒤면 만들 양. 아니면 숫자 앞의 낱말을 가까운 것부터 넷까지. '몇 · 얼마' 앞의 재료는 묻는 것("양파 몇 그램 넣어야 5kg 나와"), 모르는 말이 나오면 거기서 멈춤
    const B = /§[\s)]*$/.test(s.slice(0, q.s)) ? [] : before(q.s), end = B.map((t) => /^(몇|얼마)/.test(t.n) || !(k2ScaleSkip_(t) || has(t.t))).indexOf(true), near = B.slice(0, end < 0 ? 4 : Math.min(/^(몇|얼마)/.test(B[end].n) ? end : end + 1, 4)), w = B[0], last = found[found.length - 1];
    const p = q.e + /^\s*(?:(?:정도의?|쯤의?|짜리|만큼의?|의)(?![가-힣])\s*)?/.exec(s.slice(q.e))[0].length, aft = toks.filter((t) => t.s >= p)[0]; // 뒤의 재료는 바로 붙은 것만("640그램 양파 기준"). "640g이면 양파 얼마" 의 양파는 묻는 것
    const pre = W.filter((v) => near.some((t) => t.e === v.e) && !/^\s*(?:빼고|빼면|빼서|제외|말고|없이)/.test(s.slice(v.e))).pop(), l = q.k === "pk" ? near.filter((t) => lab(t.t))[0] : null, num = R.ing.filter((x) => /\d/.test(x.n) && k2N_(s.slice(p)).indexOf(k2N_(x.n)) === 0)[0]; // "2kg 16-20 별새우 기준" 처럼 숫자가 든 이름
    if (R.kind === "line" && q.u === "ea" && pre && pre.xs && !pre.xs.some((x) => k2QtyOf_(x.q, "n"))) { rest.push({ by: { orders: q.n }, d: far(q) }); return; } // "소스는 100개면 얼마" 의 100개는 메뉴 수: 낱개로 세지 않는 재료
    const hit = pre && (pre.xs || pre.amb) ? pre.w : l ? l.t : pre ? "" : num ? num.n : (W.filter((v) => v.s === p && (v.xs || v.amb))[0] || {}).w;
    if (hit && last && last.k === q.k && last.ing === bare(hit)) { last.amount = q.n; last.u = q.u; } // "양파 1kg인데 700g밖에 없어" → 뒤의 양
    else if (hit) found.push({ ing: bare(hit), amount: q.n, u: q.u, k: q.k });
    else { // 레시피에 없는 재료를 말한 것이면 완성량으로 넘겨짚지 않는다. 아니면 만들 양
      let k = 1; while (w && k < 3 && B[k] && !k2ScaleSkip_(B[k]) && !has(B[k].t) && /^\s+$/.test(s.slice(B[k].e, B[k - 1].s))) k++;
      const no = pre ? pre.w : w && !k2ScaleSkip_(w) && !has(w.t) ? s.slice(B[k - 1].s, w.e) : aft && aft.s === p && !k2ScaleSkip_(aft) && !has(aft.t) && /^[^§\d]{0,12}기준/.test(s.slice(aft.e)) ? s.slice(p).split(/\s*기준/)[0] : "";
      const by = no ? { ing: k2Josa_(no), amount: q.n, u: q.u } : /^(g|ml)$/.test(q.k) ? { total: q.n, u: q.u } : q.k === "n" ? (R.kind === "line" || !y.ea ? { orders: q.n } : { total: q.n, u: q.u }) : q.k === "pk" && y.m.raw.length === 1 ? { ing: y.m.raw[0].label, amount: q.n, u: q.u } : null;
      if (by) rest.push({ by: by, d: far(q) });
    }
  });
  if (found.length) { // 있는 재료를 여럿 말했으면 가장 모자란 것에 맞춘다
    const f = (b) => { const z = k2Scale_(E, R, b); return z.ok ? z.factor : Infinity; }, by = found.map((v) => ({ ing: v.ing, amount: v.amount, u: v.u })); return by.length > 1 && /있|남|밖에/.test(s) ? by.sort((a, b) => f(a) - f(b))[0] : by[0];
  }
  if (rest.length) return rest.sort((a, b) => a.d - b.d)[0].by; if (x) return { factor: x.n }; const o = qs.filter((q) => q.k === "portion").sort((a, b) => far(a) - far(b))[0]; if (o) return { orders: o.n };
  const m = /([가-힣A-Za-z]+)\s*(\d[\d,.]*)(?=$|[^가-힣a-z\d\/-]|으로|로|만|을|이면|정도|밖에|기준)/i.exec(s), v = m ? k2V_(m[2].replace(/[,.]$/, "")) : 0, u = m ? W.filter((x) => (x.xs || x.amb) && x.e === m.index + m[1].length)[0] : null; if (v > 0 && u) return { ing: bare(u.w), amount: v, u: "" }; // "양파를 640으로" 처럼 단위 없이
  return /원래(?:대로|\s*양)|기본\s*(?:으로|대로|배합)|정량/.test(s) ? { factor: 1 } : null;
}
// 글에서 이 레시피의 이름 · 번호를 지우고 자리만 § 로 남긴 것(그 속의 숫자 · 낱말은 기준이 아님)
function k2RecCut_(code, names, text, skip) {
  let s = String(text || "").replace(/§/g, " "); const esc = (t) => t.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&");
  (skip || []).filter((k) => k && k.e > k.s).sort((a, b) => b.s - a.s).forEach((k) => { s = s.slice(0, k.s) + " § " + s.slice(k.e); });
  names.concat(code).map((n) => String(n || "").replace(/\s+/g, "")).filter((n) => n.length > 1).sort((a, b) => b.length - a.length).forEach((n) => { s = s.replace(new RegExp(n.split("").map(esc).join("\\s*"), "gi"), " § "); });
  return s.replace(/§[\s)]*(?:을|를|이|가|은|는|도|만|의|로|으로|이랑|랑|엔|에(?:는|도|다|다가|서|서는)?)(?![가-힣])/g, "§ "); // 이름을 지우고 남은 조사("절임을 5kg" 의 을)
}
// 앞말이 다르면 다른 것이 되는 이름: "달 드레싱" 은 "별 드레싱" 이 아니다
const K2_REC_HEAD = /^(?:소스|드레싱|오일|기름|치즈|크림|파우더|분말|가루|페이스트|시즈닝|스톡|버터|주스|시럽|피클|식초)(?:은|는|이|가|을|를|도|만|로|으로)?$/;
const K2_REC_SELF = /^(?:소스|드레싱|프랩|반죽|육수|스톡|절임|피클|스프|포션|라구)$/; // '소스 2키로' 의 소스는 묻는 레시피
const K2_REC_STATE = /^(?:냉동|냉장|해동|자숙|수비드|보일드|구운|튀긴|삶은|데친|다진|슬라이스|다이스|포션|라마킨|엑스포|레드|블랙|화이트|그린)$/; // 홀로는 재료가 아닌 꾸밈말
// 매장이 아는 이름 모두(재료 · 프랩 · 발주 품목): 이 레시피에 없는 다른 재료를 비슷한 것으로 넘겨짚지 않으려고
const k2RecKnown_ = (E) => k2Once_(E, "rec|known", () => new Set(k2Recs_(E).flatMap((r) => r.ing.map((x) => x.n).concat(r.name, r.short, r.kos)).concat(k2Items_(E).flatMap((i) => [i.name, i.dn])).filter(Boolean).flatMap((n) => [n, n.replace(/\([^)]*\)/g, "")]).map((n) => k2RecSyn_(k2N_(n)))));
// 글의 낱말들(분량으로 읽은 자리와, 괄호 뒤에 홀로 남은 조사는 뺌: "별가루 (홀)가" 의 가)
const k2RecToks_ = (s) => { const qs = k2QtyAll_(s).filter((q) => q.n > 0); return k2Toks_(s).filter((t) => !qs.some((q) => t.s < q.e && t.e > q.ns) && !(s.charAt(t.s - 1) === ")" && /^(?:을|를|이|가|은|는|도|만|의|로|으로|이랑|랑)$/.test(t.t))); };
// 소스 같은 재료가 하나뿐인 메뉴인가("소스 얼마나 들어가" 에 답할 수 있는가)
const k2RecSauce_ = (E, R) => new Set(R.ing.filter((x) => { const it = k2RecItem_(E, x.item); return [x.n, it ? it.dn : ""].some((n) => /(?:소스|드레싱|베이스|[^스]크림)$/.test(k2N_(n.replace(/\([^)]*\)/g, "")))); }).map((x) => x.key)).size === 1;
// 낱말들 T 에서 말한 재료 → { ws: [{ w(말한 이름), xs(이 레시피의 재료 줄들), amb(여러 재료에 맞음), s, e }] (xs 도 amb 도 없으면 이 레시피에 없는 재료), xs(모두), left: 무엇인지 못 정한 재료 같은 말이 남음 }
function k2RecSaid_(E, R, s, toks, ask) {
  const T = toks.filter((t) => !/\d/.test(t.t)), names = k2RecMine_(E, R).names, ws = [], used = {}, gap = (i, re) => i >= 0 && !!T[i + 1] && re.test(s.slice(T[i].e, T[i + 1].s)), next = (i) => gap(i, /^\s*$/), head = (t) => K2_REC_HEAD.test(t.t);
  const own = (w) => names.some((n) => k2N_(n).indexOf(k2N_(k2Josa_(w))) >= 0), one = ask && R.kind === "line" && k2RecSauce_(E, R);
  const stop = (t) => (K2_REC_STOP.test(t.n) && !(one && /^소스(?!류)/.test(t.n))) || (K2_REC_SELF.test(k2N_(k2Josa_(t.t))) && own(t.t)), put = (i, k, o) => ws.push(Object.assign({ w: s.slice(T[i].s, T[i + k - 1].e), s: T[i].s, e: T[i + k - 1].e }, o));
  const mod = (i) => next(i) && !k2ScaleSkip_(T[i + 1]) && k2Josa_(T[i].t) === T[i].t && !k2RecIng_(E, R, T[i + 1].t).xs; // 뒤에 모르는 말이 바로 붙었으면 이 말은 꾸미는 말("냉동 별열매" 의 냉동)
  for (let i = 0; i < T.length; i++) {
    let k = 1; while (k < 5 && gap(i + k - 1, /^[\s().&]*$/)) k++; // 띄어 쓴 이름은 긴 것부터: 그 말이 통째로 재료 이름에 들 때만
    for (; k > 0; k--) {
      if (k === 1 && head(T[i]) && next(i - 1) && !stop(T[i - 1]) && !k2ScaleSkip_(T[i - 1]) && !used[i - 1]) { put(i - 1, 2, {}); break; } // "달 드레싱" 은 "별 드레싱" 이 아니다
      if (k === 1 && (stop(T[i]) || K2_REC_STATE.test(T[i].t) || mod(i) || (next(i) && head(T[i + 1])))) continue;
      const w = s.slice(T[i].s, T[i + k - 1].e), xs = k2RecFull_(E, R, w), other = !xs && !own(w) && k2RecForms_(w).some((q) => k2RecKnown_(E).has(q)), h = xs || other || k > 1 ? {} : k2RecIng_(E, R, w); if (!xs && !other && !h.xs && !h.amb) continue;
      put(i, k, xs || h.xs ? { xs: xs || h.xs } : h.amb ? { amb: 1 } : {}); for (let j = 0; j < k; j++) used[i + j] = xs || h.xs ? 1 : k > 1 ? 2 : 0; i += k - 1; break; // 매장의 다른 재료 이름이면 그 낱말들은 건너뜀
    }
  }
  const all = Array.from(new Set(ws.flatMap((v) => v.xs || []))), got = all.map((x) => x.n), more = (t) => { const h = k2RecIng_(E, R, t); return h.xs ? all.indexOf(h.xs[0]) < 0 : !!h.amb && !h.near.some((n) => got.indexOf(n) >= 0); };
  const list = (i) => used[i] && T[i + 1] && !used[i + 1] && !stop(T[i + 1]) && ((/(?:랑|하고|과|와)$/.test(T[i].t) && k2Josa_(T[i].t) !== T[i].t) || /[,·&+]/.test(s.slice(T[i].e, T[i + 1].s))); // "설탕이랑 모르는것" 처럼 둘을 물음
  return { ws: ws, xs: all, left: T.some((t, i) => used[i] === 2 || list(i) || (!used[i] && !stop(t) && !K2_REC_STATE.test(t.t) && more(t.t))) ? 1 : 0 };
}
const k2RecMine_ = (E, R) => { const r = k2Recs_(E).filter((x) => x.id === R.id)[0], a = [r.name, r.short, r.ko].concat(r.kos, R.alias); return { r: r, names: a.concat(a.map(k2RecAbc_)).filter(Boolean) }; };
// 글에서 말한 이 레시피의 재료 줄들("절임에 양파 몇 그램 들어가?"). 재료를 안 말했거나 어느 것인지 모르면 []
function k2RecPick_(E, R, text, skip) { k2RecKv_(E); if (!R || !R.ok) return []; const m = k2RecMine_(E, R); const s = k2ScalePre_(k2RecCut_(m.r.code, m.names, text, skip)); return k2RecSaid_(E, R, s, k2RecToks_(s), 1).xs; }

// ---------- 메뉴 N개에 드는 프랩 ----------
// 라인 메뉴들이 이 프랩을 낱개로 적은 가장 큰 수(완성량이 '몇 오더'로만 적힌 프랩에서 1오더가 몇 개인지 짐작하는 근거)
const k2RecMaxN_ = (E, key) => Math.max.apply(null, [0].concat((k2RecRev_(E).get(key) || []).filter((u) => u.r.kind === "line" && u.x.q).map((u) => k2QtyOf_(u.x.q, "n") || 0)));
// 메뉴 1개에 쓰는 양 q 가 1타임의 몇 분의 몇인가: 근거마다 [{ f, base(1타임이 얼마), use(1개에 얼마 · 1오더면 ""), how(바꾼 근거), est, memo(매장 메모가 이 메뉴를 콕 집어 적음) }]. 앞의 것이 더 믿을 만함
function k2NeedFrac_(E, c, q, line, one) {
  const y = c.y, out = [], key = "prep:" + c.r.name, po = k2QtyOf_(q, "portion"), g = k2QtyOf_(q, "g"), ml = k2QtyOf_(q, "ml"), n = k2QtyOf_(q, "n");
  const put = (f, base, use, how, est, memo) => { if (f > 0 && isFinite(f)) out.push({ f: f, base: base, use: use, how: how || "", est: est ? 1 : 0, memo: memo ? 1 : 0 }); };
  const oT = y.kind === "portion" ? "1포션씩 만드는 프랩" : "1타임 = " + k2RecN_(y.o) + "오더(" + y.oT + ")", made = (v, k) => "1타임 완성 " + k2RecW_(v, k), G = g ? { g: g, how: "", est: 0 } : k2RecG_(E, key, q, c.cfg), gT = G ? k2RecN_(G.g) + "g" : "";
  if (one && line && y.o) { // 메모의 "그믐 스테이크 1개 = 1오더" 가 이 메뉴를 가리키는가: 낱말이 모두 메뉴 이름에 들어야
    const nm = [line.name, line.short].concat(line.kos).map(k2N_), lab = y.m.menu.filter((x) => { const w = k2Toks_(x.label).map((t) => t.n); return w.length && nm.some((z) => w.every((v) => z.indexOf(v) >= 0)); })[0];
    if (lab) put(lab.o / y.o, oT + " · " + lab.t, "", "", 0, 1);
  }
  if (po && y.o) put(po / y.o, oT, po === 1 ? "" : k2RecN_(po) + "오더");
  if (g && y.g) put(g / y.g, made(y.g, "g"), gT);
  if (ml && y.ml) put(ml / y.ml, made(y.ml, "ml"), k2RecN_(ml) + "cc");
  if (n && y.ea) put(n / y.ea, "1타임 완성 " + k2RecN_(y.ea) + "개", k2RecN_(n) + "개");
  if (n && y.o === 1) put(n, "1포션씩 만드는 프랩(1개 = 1포션)", n === 1 ? "" : k2RecN_(n) + "개");
  else if (n && y.o && !y.ea && !po) { const mx = Math.max(k2RecMaxN_(E, key), n); put(n / (mx * y.o), oT, k2RecN_(n) + "개", "1오더 = " + k2RecN_(mx) + "개로 봄" + (mx > 1 ? " · 메뉴들이 쓰는 가장 큰 수로 짐작" : ""), mx > 1); }
  if (G && !g && y.g) put(G.g / y.g, made(y.g, "g"), gT, G.how, G.est);
  if (G && y.o && y.og && !y.g) put(G.g / (y.o * y.og), oT + " · 1오더 " + k2RecN_(y.og) + "g(" + y.ogT + ")", gT, G.how, G.est);
  if (G && !ml && y.ml && !y.g) { const d = k2RecG_(E, key, { n: 1, u: "ml", k: "ml", b: 1 }, c.cfg); put(G.g / d.g / y.ml, made(y.ml, "ml"), gT, d.how, d.est); }
  if (G && !y.g && !y.ml && !y.o && !y.ea && y.sumG) put(G.g / y.sumG, "완성 무게가 없어 1타임을 재료 합 " + k2RecW_(y.sumG, "g") + "로 봄", gT, G.how, 1);
  return out;
}
// 손질 프랩의 원재료 품목: 매장 설정(raw) → 첫 재료 품목 → 첫 재료가 프랩이면 그 프랩의 원재료
function k2NeedRaw1_(E, c, d) {
  const it = k2RecItem_(E, c.cfg.raw || c.cfg.item); if (it) return it;
  for (let i = 0; i < c.ing.length; i++) { const x = c.ing[i], y = k2RecItem_(E, x.item), p = x.prep && d < 3 ? k2RecPrep_(E, x.prep.slice(5)) : null; if (y) return y; if (p) return k2NeedRaw1_(E, k2RecCore_(E, p), d + 1); }
  return null;
}
// 프랩 T타임에 드는 원재료: 매장 메모에 '1X = 별채 2팩' 이 있으면 그것, 아니면 품목 규격으로 몇 팩. exact = 올리지 않은 타임 수
function k2NeedRaws_(E, c, T, exact) {
  const labs = c.y.m.raw.slice(), out = [];
  c.ing.forEach((x) => {
    if (!x.q || x.prep || x.skip) return;
    const it = k2RecItem_(E, x.item), L = labs.filter((l) => [x.n, it && it.dn].some((a) => a && k2N_(a).indexOf(k2N_(l.label)) >= 0))[0], u = L ? { n: L.n * T, u: "팩", est: 0 } : k2RecUnits_(E, it, x.q, T, x.key);
    if (L) labs.splice(labs.indexOf(L), 1); if (u) u.x = (u.n / T) * exact;
    out.push({ n: x.n, item: x.item, dn: it ? it.dn : x.item || x.n, need: k2RecTimes_(x, T), packs: u });
  });
  labs.reverse().forEach((l) => out.unshift({ n: l.label, item: "", dn: l.label, need: "", packs: { n: l.n * T, u: "팩", est: 0, x: l.n * exact } })); // 재료 이름과 다르게 부르는 것은 따로
  return out;
}
// 메뉴가 두 번 쓰는 재료는 단위가 같으면 더해서 한 번에: "80 TB + 80 TB" → "160 TB"
function k2NeedTot_(us) {
  if (!us.length) return []; const a = us[0].x, same = us.every((u) => u.x.w === a.w && u.x.v === a.v), one = us.every((u) => !(u.x.w && u.x.v) && u.x.q && u.x.q.u === a.q.u && u.x.q.hi == null && !u.x.q.no);
  if (same) return [k2RecTimes_(a, k2Sum_(us.map((u) => u.k)))]; if (one) return [k2RecTimes_(a, k2Sum_(us.map((u) => u.x.q.n * u.k)) / a.q.n)];
  const each = us.map((u) => k2RecTimes_(u.x, u.k)), sum = k2NeedSum_(each); return sum ? [sum] : each;
}
// 프랩 하나에 드는 양. parts = 쓰는 곳마다 { x: 재료 줄, k: 몇 번(메뉴 수 · 바깥 프랩의 타임 수), of: 바깥 프랩 이름(메뉴가 바로 쓰면 "") }
//  o: { line(라인 레시피), times(쓰는 곳 없이 그 프랩을 N타임 만들 때), asked(그 프랩을 몇 오더로 물음) }
function k2NeedRow_(E, p, parts, o) {
  const c = k2RecCore_(E, p), y = c.y, us = parts.filter((u) => !u.of), nest = parts.filter((u) => u.of), notes = c.notes.slice(), ko = /[가-힣]/, R0 = { points: k2RecPts_(E, p, c.raw).points }, cap = k2RecCap_(R0);
  const alias = us[0] && ko.test(us[0].x.n) && us[0].x.n !== c.title ? us[0].x.n.replace(/\s*\([^)]*\)\s*$/, "") : "", nm = p.ko || (ko.test(p.short) ? p.short : "") || alias || k2RecAlias_(E, p.name).filter((n) => ko.test(n))[0] || p.name;
  const row = { prep: p.id, name: p.name, title: c.title, nm: nm, as: alias && k2N_(c.title + nm).indexOf(k2N_(alias)) < 0 ? alias : "", kind: y.kind, per: us.map((u) => k2RecAmt_(u.x)).join(" + "), total: k2NeedTot_(us).concat(nest.map((u) => k2RecTimes_(u.x, u.k))).join(" + "),
    nest: nest.map((u) => ({ of: u.of, per: k2RecAmt_(u.x), total: k2RecTimes_(u.x, u.k), x: null })), of: nest.map((u) => u.of).join(", "), sum: y.sumG, part: c.sum.part.length ? 1 : 0, orders: y.kind === "batch" ? y.o : 0,
    menus: 0, exact: null, batches: null, x2: null, unit: "", raw: [], pans: null, why: "", est: 0, notes: notes, care: k2RecCare_(R0) };
  const all = parts.map((u) => ({ u: u, f: k2NeedFrac_(E, c, u.x.q, u.of ? null : o.line, us.length === 1 && !u.of) })), fs = all.filter((a) => a.f.length || !a.u.of), miss = all.filter((a) => fs.indexOf(a) < 0);
  if (o.times || (fs.length && fs.every((a) => a.f.length) && y.kind !== "pass" && y.kind !== "none")) {
    const uniq = (k) => Array.from(new Set(fs.map((a) => a.f[0][k]).filter(Boolean))), F = k2Sum_(fs.filter((a) => !a.u.of).map((a) => a.f[0].f));
    row.menus = F ? 1 / F : 0; row.exact = o.times || k2Sum_(fs.map((a) => a.u.k * a.f[0].f)); row.batches = o.times || k2RecUp_(row.exact); row.unit = y.kind === "portion" ? "포션" : "타임"; row.est = fs.some((a) => a.f[0].est) ? 1 : 0;
    fs.filter((a) => a.u.of).forEach((a) => { row.nest[nest.indexOf(a.u)].x = a.u.k * a.f[0].f; }); miss.forEach((a) => notes.push(a.u.of + "에 드는 " + k2RecTimes_(a.u.x, a.u.k) + "는 단위가 달라 못 더함"));
    if (fs.length) { // 1타임 = 8오더 … · 1타임 900g 에 메뉴 1개 30g 이면 1타임 = 30개분
      const use = fs.filter((a) => !a.u.of).map((a) => a.f[0].use), each = y.kind === "batch" && use.length && (use.length > 1 || use[0]) ? ["메뉴 1개에 " + use.map((t) => t || "1오더").join(" + ") + " → 1타임 = " + k2RecN_(row.menus) + "개분"] : [];
      row.why = [uniq("base").join(" + ")].concat(each, uniq("how"), us.length ? row.nest.filter((x) => x.x != null).map((x) => "여기에 " + x.of + "에 드는 " + x.total + "(" + k2RecN_(x.x) + row.unit + ")을 더함") : []).join(" · ");
    }
    const f0 = fs.length === 1 ? fs[0].f : [], alt = f0.length && !f0[0].memo && !o.asked ? f0.slice(1).filter((a) => !a.est && Math.abs(a.f / f0[0].f - 1) > 0.15)[0] : null;
    if (alt) notes.push("다른 근거로 셈하면 " + k2RecN_(fs[0].u.k * alt.f) + row.unit + "(" + alt.base + (alt.use ? " · 1개에 " + alt.use : "") + (alt.how ? " · " + alt.how : "") + ")");
    if (row.unit === "타임") {
      const T = row.batches; if (cap === 1 && T > 1) notes.push("한 번에 최대 1X 라고 적혀 있어 1X 씩 " + k2RecUp_(T) + "번"); else if (T > 1 && T % 1 === 0) row.x2 = { two: Math.floor(T / 2), one: T % 2, n: Math.ceil(T / 2) };
      if (y.m.pan) row.pans = { size: y.m.pan.size, n: y.m.pan.n * T };
    }
    row.raw = k2NeedRaws_(E, c, row.batches, row.exact); return row;
  }
  if (y.kind === "none") { row.why = "이 프랩은 재료가 안 적혀 있어 양만 셈"; return row; }
  const it = c.cfg.split ? null : k2NeedRaw1_(E, c, 0), qs = parts.map((u) => { // 이 프랩에서 잰 무게로 먼저 g 을 구한 뒤 품목 규격으로
    const q = u.x.q, G = q.k === "pk" || (q.k === "n" && !k2QtyOf_(q, "g")) ? null : k2RecG_(E, u.x.key, q, c.cfg), v = k2RecUnits_(E, it, G ? { n: G.g, u: "g", k: "g", b: G.g } : q, u.k, u.x.key); return v && G && G.est ? Object.assign(v, { est: 1 }) : v;
  });
  if (it) row.raw.push({ n: it.dn, item: it.name, dn: it.dn, need: row.total, packs: qs.every(Boolean) ? { n: k2Sum_(qs.map((q) => q.n)), u: qs[0].u, est: qs.some((q) => q.est) ? 1 : 0 } : null });
  if (c.cfg.split) notes.push("다른 고기를 자르고 남는 조각으로 만드는 프랩이라 원재료 수는 안 셈");
  row.why = y.kind === "pass" ? "손질 · 해동해 두는 프랩이라 타임으로 세지 않음(손질하며 버리는 몫은 안 넣음)" : "1타임이 몇 오더인지 레시피 · 매장 메모에 없고 완성량('" + (p.yield || "안 적힘") + "')과 단위가 달라 타임으로 못 바꿈";
  return row;
}
// 메뉴가 바로 쓰는 프랩(first: 프랩 id → parts)과 그 프랩 속의 프랩까지. 바깥 것부터 차례로, 바깥 프랩은 올린 타임만큼 만드는 것으로 셈.
// 같은 프랩이 메뉴에도 다른 프랩 속에도 들어가면 한 줄에 합친다(따로 올리면 더 많이 만들게 됨)
function k2NeedAll_(E, out, first, o) {
  const kids = (id) => k2RecCore_(E, k2RecPrep_(E, id.slice(5))).ing.filter((x) => x.prep && x.q), order = [], seen = {}, add = new Map(), rows = new Map();
  const walk = (id) => { if (seen[id]) return; seen[id] = 1; kids(id).slice().reverse().forEach((x) => walk(x.prep)); order.unshift(id); }; Array.from(first.keys()).reverse().forEach(walk);
  order.forEach((id) => {
    const parts = (first.get(id) || []).concat(add.get(id) || []); if (!parts.length && !(o.times && first.has(id))) return;
    const w = k2NeedRow_(E, k2RecPrep_(E, id.slice(5)), parts, first.has(id) ? o : {}); if (first.has(id)) rows.set(id, w); else out.sub.push(w);
    if (w.batches != null) kids(id).forEach((x) => { if (!add.has(x.prep)) add.set(x.prep, []); add.get(x.prep).push({ x: x, k: w.batches, of: w.nm + " " + k2Q_(w.batches) + w.unit }); });
  });
  first.forEach((v, id) => out.rows.push(rows.get(id)));
}
// 메뉴(또는 프랩) N개분에 드는 프랩. opt.ing = 그 가운데 하나만(프랩 이름 · 품목 이름 · 그 프랩 속 원재료 이름) · opt.u = "타임" 이면 프랩을 N타임 만들 때
//  → { ok, id, kind, nm, title, orders, u(개 · 오더 · 타임), rows:[프랩], items:[바로 쓰는 재료], sub:[프랩 안에 들어가는 프랩], skip:[양이 숫자로 없는 재료], rawOnly:[물은 재료 { dn, packs, need, of(어디에 드는 몫인지) }], notes, gone, src }
function k2Need_(E, id, orders, opt) {
  k2RecKv_(E); const o = opt || {}, V = k2RecVal_(orders), N = V.n, g = k2RecGet_(E, id), no = (why, near) => ({ ok: false, why: why, near: near || [] });
  if (!g.r) return no(g.why, g.near); if (!(N > 0)) return no("몇 개분인지 숫자가 없음");
  const r = g.r, c = k2RecCore_(E, r), y = c.y, prep = r.kind === "prep", U = k2QtyUnit_(o.u || V.u), use = new Map(), put = (k, x) => { if (!use.has(k)) use.set(k, []); use.get(k).push({ x: x, k: N, of: "" }); };
  const out = { ok: true, id: r.id, kind: r.kind, nm: k2RecNm_(r), title: c.title, orders: N, u: prep ? "오더" : "개", rows: [], items: [], sub: [], skip: [], notes: [], gone: prep ? null : k2RecGone_(E, r.name), src: r.store ? "매장 레시피" : "본사 레시피 " + r.file };
  if (!prep) {
    c.ing.forEach((x) => {
      if (!x.q) { const t = x.n + (/^as needed$/i.test(k2RecAmt_(x)) ? "" : " " + k2RecAmt_(x)); if (out.skip.indexOf(t) < 0) out.skip.push(t); return; }
      if (x.prep) { put(x.prep, x); return; }
      const it = k2RecItem_(E, x.item); if (!x.skip) out.items.push({ n: x.n, item: x.item, dn: it ? it.dn : x.item || x.n, per: k2RecAmt_(x), total: k2RecTimes_(x, N), packs: k2RecUnits_(E, it, x.q, N, x.key) });
    });
    k2NeedAll_(E, out, use, { line: r });
  } else if (y.kind === "none") return no(k2J_(c.title, "은는") + " 레시피에 재료가 안 적혀 있음");
  else if (U && U.k === "x") { out.u = "타임"; use.set(r.id, []); k2NeedAll_(E, out, use, { times: N }); }
  else if (y.o) { put(r.id, { n: c.title, w: "", v: "1 portion", q: k2Qty_("", "1 portion") }); k2NeedAll_(E, out, use, { asked: 1 }); }
  else { // 1타임이 몇 오더인지 없으면: 메뉴마다 쓰는 양으로. 지금 파는 메뉴에 없으면 끝난 메뉴의 양으로
    const lines = (k2RecRev_(E).get(r.id) || []).filter((u) => u.r.kind === "line" && u.x.q), live = lines.filter((u) => !k2RecGone_(E, u.r.name)), by = new Map();
    (live.length ? live : lines).forEach((u) => { const k = k2RecAmt_(u.x); if (!by.has(k)) by.set(k, { x: u.x, m: [] }); by.get(k).m.push(k2RecNm_(u.r)); });
    by.forEach((u) => { // 15cc · 1TB 처럼 다르게 적었어도 같은 양이면 한 줄로
      const w = k2NeedRow_(E, r, [{ x: u.x, k: N, of: "" }], {}), p = out.rows.filter((v) => w.exact != null && v.exact != null && v.est === w.est && Math.abs(v.exact - w.exact) < 1e-9)[0];
      if (p) { p.menusOf = p.menusOf.concat(u.m); p.per += " / " + w.per; p.total += " / " + w.total; } else { w.menusOf = u.m; out.rows.push(w); }
    });
    out.rows.forEach((w) => { w.menusOf = Array.from(new Set(w.menusOf)); });
    if (!out.rows.length) return no(k2J_(c.title, "은는") + " 1타임이 몇 오더인지 레시피 · 매장 메모에 없고, 양을 적은 메뉴도 없음");
    out.u = "개"; out.notes.push("1타임이 몇 오더인지 안 적혀 있어, 메뉴 1개에 쓰는 양" + (out.rows.length > 1 ? "마다 따로 셈" : "으로 셈") + (live.length ? "" : " · 지금은 끝난 메뉴의 양"));
  }
  if (o.ing) {
    const pick = k2NeedPick_(E, out, String(o.ing)), have = out.rows.map((w) => w.title);
    if (!pick) return no(k2J_("'" + k2RecIdNm_(E, o.ing) + "'", "은는") + " " + c.title + "에 들어가지 않음 · 들어가는 프랩: " + (have.join(", ") || "없음") + (out.items.length ? " · 재료: " + Array.from(new Set(out.items.map((x) => x.dn))).join(", ") : ""), have);
    out.rows = pick.rows; out.items = []; out.sub = pick.sub; out.skip = []; if (pick.raw.length) out.rawOnly = pick.raw;
  } else if (!prep) k2NeedGroup_(k2NeedUses_(out, () => true)).filter((x) => x.parts.length > 1 && x.packs && x.packs.n >= 0.95).forEach((x) => out.notes.push(k2J_(x.dn, "은는") + " 여러 곳에 들어 모두 " + k2RecUnT_(x.packs) + " = " + x.of));
  if (!out.rows.length && !out.items.length && !out.sub.length && !out.rawOnly) return no(c.title + "에 양이 숫자로 적힌 프랩 · 재료가 없음");
  return out;
}
// 안쪽 열쇠("prep:…" · "item:…")를 화면 이름으로. 그냥 이름이면 그대로
function k2RecIdNm_(E, t) {
  const s = String(t), r = /^(?:prep|line):/.test(s) ? k2Recs_(E).filter((x) => x.id === s)[0] : null, i = s.indexOf("item:") === 0 ? k2RecItem_(E, s.slice(5)) : null;
  return r ? k2RecNm_(r) : i ? i.dn : s.replace(/^(?:prep|line|item):/, "");
}
// 재료 하나가 쓰이는 자리들: 메뉴가 바로 쓰는 양(of "") + 프랩 속에 드는 양
const k2NeedUses_ = (out, is) => out.items.filter(is).map((x) => ({ n: x.n, item: x.item, dn: x.dn, need: x.total, packs: x.packs, of: "" }))
  .concat(out.rows.concat(out.sub).flatMap((w) => w.raw.filter(is).map((x) => ({ n: x.n, item: x.item, dn: x.dn, need: x.need, packs: x.packs, of: w.nm + " " + k2NeedAmt_(w), w: w }))));
// 여러 곳에 드는 양을 더한 글: "200g" + "150g (30 tsp)" → "350g". 단위가 다르거나 범위 · 어림이면 ""
function k2NeedSum_(ts) {
  if (ts.length < 2) return ts[0] || ""; const q = ts.map(k2QtyOne_), a = q[0];
  return a && a.u && q.every((x) => x && x.u === a.u && x.hi == null && !x.ap && !x.no) ? k2ScaleStr_(ts[0].replace(/\s*\([^)]*\)\s*$/, ""), k2Sum_(q.map((x) => x.n)) / a.n) : "";
}
// 같은 품목끼리 합침 → [{ n, dn, item, need(합 · 단위가 달라 못 더하면 ""), packs(합), parts:[{ of, need, packs }], of(글: 어디에 드는 몫인지) }]
function k2NeedGroup_(uses) {
  const g = new Map(); uses.forEach((r) => { const k = r.item || "n:" + k2N_(r.n); if (!g.has(k)) g.set(k, []); g.get(k).push(r); });
  return Array.from(g.values()).map((a) => {
    const p = a[0].packs, ok = a.every((r) => r.packs && p && r.packs.u === p.u), tot = (f) => k2Sum_(a.map((r) => f(r.packs))), many = a.length > 1;
    return { n: a[0].n, dn: a[0].dn, item: a[0].item, need: k2NeedSum_(a.map((r) => r.need)), packs: ok ? { n: tot((q) => q.n), u: p.u, est: a.some((r) => r.packs.est) ? 1 : 0, x: tot((q) => (q.x == null ? q.n : q.x)) } : null, parts: a.map((r) => ({ of: r.of, need: r.need, packs: r.packs })),
      of: a.map((r) => (r.of ? r.of + " 분량" : "메뉴가 바로 쓰는 양") + (many ? " " + r.need + (r.packs ? "(" + k2RecN_(r.packs.n) + r.packs.u + ")" : "") : "")).join(" + ") };
  });
}
// 필요한 것들 가운데 물은 하나: 프랩이면 그 줄, 재료면 쓰이는 자리를 모두 모아 합친 것 → { rows, sub, raw } | null
function k2NeedPick_(E, out, text) {
  const m = /^(prep|item):([\s\S]*)$/.exec(text), t = m ? m[2] : text, all = out.rows.concat(out.sub), alts = out.rows.length > 1 && !!out.rows[0].menusOf; // 메뉴 1개에 쓰는 양마다 따로 센 줄들은 '이 양이면 · 저 양이면' 이라 더하면 안 된다
  const sum = (uses) => (alts ? out.rows.flatMap((w) => k2NeedGroup_(uses.filter((u) => u.w === w)).map((x) => Object.assign(x, { of: k2NeedOf_(w) + x.of }))) : k2NeedGroup_(uses));
  const z = (ws, uses) => { const on = ws.concat(uses.map((u) => u.w)); return { rows: out.rows.filter((w) => on.indexOf(w) >= 0), sub: out.sub.filter((w) => on.indexOf(w) >= 0), raw: sum(uses) }; };
  const P = m && m[1] === "item" ? null : k2RecPrep_(E, t) || k2RecGet_(E, "prep:" + t).r || null, own = P ? all.filter((w) => w.name === P.name) : []; if (own.length) return z(own, []);
  const qs = Array.from(new Set([t, k2Josa_(t)].map((x) => k2RecSyn_(k2N_(x))))).filter(Boolean), has = (n, k) => k.length > 1 && (n.indexOf(k) >= 0 || (n.length > 1 && k.indexOf(n) >= 0)), norm = (a) => a.filter(Boolean).map((n) => k2RecSyn_(k2N_(n)));
  const hit = [(ns) => ns.some((n) => qs.indexOf(n) >= 0), (ns) => ns.some((n) => qs.some((k) => has(n, k)))]; // 이름이 똑같은 것부터, 없으면 이름 속에 든 것
  const called = (w) => { const p = k2RecPrep_(E, w.name); return norm([w.title, w.name, w.nm, w.as].concat(p ? p.kos : [], k2RecAlias_(E, w.name))); }, names = (x) => { const it = k2RecItem_(E, x.item); return norm([x.n, x.dn, x.item].concat(it ? it.names : [])); };
  for (let i = 0; i < 2 && qs.length; i++) { const ws = m && m[1] === "item" ? [] : all.filter((w) => hit[i](called(w))), uses = k2NeedUses_(out, (x) => hit[i](names(x))); if (ws.length || uses.length) return z(ws, uses); }
  return null;
}

// 레시피에 적힌 재료 하나의 양을 물었으면 그 재료 줄만 셈한 것. 아니면 null
//  "3타임이면 별채 몇 팩" · "2배합이면 설탕 몇 그램" · "80오더면 별채 몇 팩" · "양파 2키로면 소금 얼마" · "설탕 몇 그램 들어가"
//  → { ok, id, kind, nm, title, n(물은 수), u(타임 · 오더 · 개), T(곱한 수), of(오더로 물었을 때 몇 타임 분량인지), name(재료), dn(발주 품목 이름), need(양), packs(몇 팩), per(1타임 · 메뉴 1개에 드는 양),
//      pk(팩 · 개로 물음), big(kg · L 로 물음), why(다른 재료 · 완성량이 기준일 때 배수의 까닭), notes }
function k2NeedAsk_(E, rec, text, skip) {
  k2RecKv_(E); const R = typeof rec === "string" ? k2Rec_(E, rec) : rec; if (!R || !R.ok) return null;
  const me = k2RecMine_(E, R), labs = k2RecCore_(E, me.r).y.m.raw, src = String(text || ""), own = (w) => me.names.some((n) => k2N_(n).indexOf(k2N_(k2Josa_(w))) >= 0);
  const cut = (skip || []).map((k) => { const w = /\s(\S+)$/.exec(src.slice(k.s, k.e)); return w && /^(?:은|는|이|가|을|를)?\s*(?:몇|얼마)/.test(src.slice(k.e)) && !own(w[1]) && k2RecIng_(E, R, w[1]).xs ? { s: k.s, e: k.e - w[1].length } : k; }), s = k2ScalePre_(k2RecCut_(me.r.code, me.names, src, cut)).replace(/([가-힣)])(양|분량|함량|사용량|투입량)(?=(?:이|은|을|만)?\s*(?:좀\s*)?(?:얼마|몇|알려|어떻게|어떤|뭐|말해))/g, "$1 $2"); // 메뉴 이름으로 잡힌 자리의 끝 낱말이 묻는 재료일 때 · "설탕양"
  const Q = /(?:몇\s*(팩|봉지|봉|개|캔|병|박스|상자|통|장|마리|조각|줄|알|쪽|kg|g|그램|그람|키로|킬로|리터|l|ml|cc|컵|tbsp|tbs|tb|tsp|티\s*스푼|테이블\s*스푼|테이블|스푼|숟갈|숟가락|큰\s*술|작은\s*술|스쿱|국자|꼬집|바퀴|포션)(?![a-z])|얼마|(?:^|\s)(?:양|분량|함량|사용량|투입량)(?:이|은|을|만)?\s*(?:좀\s*)?(?=알려|어떻게|어떤|뭐|말해))(?!(?:이?나)?\s*(?:만들|만드|나와|나오|할))/i, m = Q.exec(s); if (!m || Q.test(s.slice(m.index + m[0].length)) || /가격|단가|비용|원가|값/.test(s)) return null; // 묻는 것이 둘이면 하나만 답하지 않는다
  const line = R.kind === "line", said = k2RecSaid_(E, R, s, k2RecToks_(s).filter((t) => t.e <= m.index), 1), ks = Array.from(new Set(said.xs.map((x) => x.key))); let by = k2ScaleAsk_(E, R, src, cut), off = by && by.ing ? (k2RecIng_(E, R, by.ing).xs || []).map((x) => x.key) : [];
  if (line && off.length && by.u === "ea" && ks.length === 1 && off.indexOf(ks[0]) >= 0 && !/기준|밖에|있|없|남/.test(s)) { by = { orders: by.amount }; off = []; } // "곶감은 100개면 몇 개" 의 100개는 메뉴 수
  const z = by && by.factor == null && by.orders == null ? k2Scale_(E, R, by) : null; if (by ? by.only || (z && !z.ok) : k2QtyAll_(s).length || /재고|남[았은아]|있[어나니었]|없|시[켜킬]|주문|발주|입고|들어[와온왔]/.test(s)) return null; // 뜻을 못 찾은 수("0타임")가 있으면 1타임으로 넘겨짚지 않는다. 재고 · 발주를 묻는 말도 아님
  if (new Set(k2QtyAll_(s).filter((q) => (q.k === "x" && q.n !== 1) || q.k === "portion").map((q) => q.b)).size > 1) return null; // "2타임이랑 3타임이면" 은 답이 둘
  // 기준으로 준 재료("양파 2키로면")는 묻는 것이 아님. 남은 것이 꼭 하나일 때만
  const keys = ks.filter((k) => off.indexOf(k) < 0), xs = said.xs.filter((x) => x.key === keys[0]), words = k2Toks_(s.slice(0, m.index)).map((t) => k2N_(k2Josa_(t.t)));
  const it = xs[0] ? k2RecItem_(E, xs[0].item) : null, L = labs.filter((l) => (xs[0] ? [xs[0].n, it && it.dn].some((a) => a && k2N_(a).indexOf(k2N_(l.label)) >= 0) : words.indexOf(k2N_(l.label)) >= 0 && (!by || k2N_(by.ing) !== k2N_(l.label))))[0];
  if (said.left || keys.length > 1 || (!xs.length && !L) || xs.some((x) => !x.q)) return null;
  const o = { ok: true, id: R.id, kind: R.kind, nm: R.nm, title: R.title, n: !by ? 1 : z ? z.factor : by.factor != null ? by.factor : by.orders, u: line ? "개" : "타임", T: 0, of: "", name: xs[0] ? xs[0].n : L.label, dn: it ? it.dn : "", need: "", packs: null, per: "", pk: 0, big: "", why: z ? z.why : "", notes: z ? z.notes.slice() : [] };
  o.T = o.n; let x = null;
  if (by && by.orders != null && !line) { // 오더로 물으면 몇 타임 만드는지부터. 메뉴마다 쓰는 양이 달라 갈리면 답을 하나로 못 냄
    const w = (k2Need_(E, R.id, by.orders).rows || []), v = w[0]; if (w.length !== 1 || v.batches == null) return null;
    o.u = "오더"; o.T = v.batches; x = v.exact; o.of = k2Q_(v.batches) + v.unit + " 분량" + (k2NeedUp_(v) ? "(정확히 " + k2RecN_(v.exact) + k2J_(v.unit, ["이라", "라"]) + " 올림)" : "") + (v.why ? " · " + v.why : "");
  }
  const amt = (a) => k2NeedSum_(a) || a.join(" + "), us = xs.map((y) => k2RecUnits_(E, it, y.q, o.T, y.key)), u = String(m[1] || "").toLowerCase();
  const all = xs[0] ? R.ing.filter((y) => y.key === xs[0].key) : [], plain = (t) => t.replace(/\s*\([^)]*\)/g, ""), rest = all.filter((y) => xs.indexOf(y) < 0);
  if (xs.length > 1) { if (new Set(xs.map((y) => plain(y.n))).size === 1) o.name = plain(o.name); o.notes.push("레시피에 " + xs.length + "줄로 적힌 것을 더함: " + xs.map((y) => y.n + " " + k2RecAmt_(y)).join(" + ")); }
  if (rest.length) o.notes.push("같은 재료가 다른 줄에도 있음: " + rest.map((y) => y.n + " " + k2RecAmt_(y)).join(", "));
  o.need = amt(xs.map((y) => k2RecTimes_(y, o.T))); o.per = amt(xs.map(k2RecAmt_)) || k2RecN_(L.n) + "팩";
  o.packs = L ? { n: L.n * o.T, u: "팩", est: 0 } : us.length && us.every((v) => v && v.u === us[0].u) ? { n: k2Sum_(us.map((v) => v.n)), u: us[0].u, est: us.some((v) => v.est) ? 1 : 0 } : null; if (o.packs && x) o.packs.x = (o.packs.n / o.T) * x;
  o.pk = /^(팩|봉|개|캔|병|박스|상자|통)/.test(u) ? 1 : 0; o.big = /^(kg|키로|킬로)$/.test(u) ? "kg" : /^(l|리터)$/.test(u) ? "L" : "";
  if (o.pk && !o.packs && !/\d\s*(?:pk|ea|개|팩|장|마리)/i.test(o.need)) o.notes.push("한 " + (m[1] || "팩") + "에 얼마나 드는지 자료에 없어 양으로만 셈");
  if (it) { const q = k2Need_(E, R.id, o.T, Object.assign({ ing: "item:" + it.name }, line ? {} : { u: "타임" })), in_ = q.ok && q.rawOnly ? q.rawOnly.flatMap((g) => g.parts).filter((g) => g.of && !(q.rows[0] && !line && g.of === q.rows[0].nm + " " + k2NeedAmt_(q.rows[0]))) : []; if (in_.length) o.notes.push(k2J_(it.dn, "은는") + " 프랩 속에도 들어감: " + in_.map((g) => g.of + " 분량 " + g.need).join(", ")); }
  return o;
}

// ---------- 글로 ----------
// 자료 줄(모델이 읽고 답 검산이 견주는 글). 한 줄에 한 가지
const k2RecNo_ = (x, t) => "(" + ((x && x.why) || t) + (x && x.near && x.near.length && x.why.indexOf(x.near[0]) < 0 ? " · 가까운 이름: " + x.near.join(", ") : "") + ")";
const k2RecGoneT_ = (g) => (g ? "끝난 메뉴" + (g.from ? " · " + k2Md_(g.from) + "부터 안 팖" : "") + (g.to ? " · 지금은 " + g.to : "") : "");
const k2RecMade_ = (x) => x.yield.trim() + (x.orders > 1 && !/portion|order|oder|포션|오더/i.test(x.yield) ? (x.yield.trim() ? " · " : "") + k2RecN_(x.orders) + "오더" : ""); // 완성량에 오더 수가 없으면 매장 메모의 오더 수를 붙임
// 레시피 한 장: 재료 → 완성 · 유통 → 메모 → 주의 · 치수 · 시간 · 순서 → 쓰는 메뉴
function k2RecTxt_(E, x) {
  if (!x || !x.ok) return k2RecNo_(x, "레시피가 없음");
  const prep = x.kind === "prep", o = [], put = (label, t) => { if (t) o.push(label + ": " + t); }, amt = (u) => u.nm + " " + u.amt;
  const seen = (t) => x.steps.some((p) => k2N_(p).indexOf(k2N_(t)) >= 0), fresh = (a) => a.filter((t) => !seen(t)).join(" / "); // 순서에 이미 있는 치수 · 시간은 한 번만
  o.push("**" + x.title + "** · " + (prep ? "1타임(1X) 기준" : "메뉴 1개 기준") + " · 재료 " + new Set(x.ing.map((i) => i.n)).size + "가지"
    + (x.sum.g ? " · " + (x.sum.part.length ? "무게가 적힌 것만 합 " : "합 ") + k2RecN_(x.sum.g) + "g" : "") + (x.gone ? " · " + k2RecGoneT_(x.gone) : "") + " (" + x.src + ")");
  put("다른 레시피에 적힌 이름", x.alias.join(", "));
  x.ing.forEach((i) => o.push("- " + i.n + " " + k2RecAmt_(i) + (i.prep ? " · 프랩" : ""))); x.tell.forEach((t) => o.push("- " + t));
  if (prep) put("완성량", (x.yield.trim() || "안 적혀 있음") + (x.orders > 1 ? " · 1타임 = " + k2RecN_(x.orders) + "오더" : "") + (x.eaG ? " · 1오더 약 " + k2RecN_(x.eaG) + "g(" + x.eaGWhy + ")" : ""));
  if (prep || x.shelf) put("유통기한", x.shelf ? x.shelf + "일" : "레시피에 안 적혀 있음");
  put("매장 메모", x.memo.join(" · ")); put("참고", x.notes.join(" · ")); put("주의", x.points.ccp.join(" / ")); put("치수", fresh(x.points.size)); put("시간", fresh(x.time));
  put("순서", k2RecSteps_(x).join(" ")); put("그릇", x.plate);
  if (prep) {
    const on = x.usedBy.filter((u) => !u.gone), off = x.usedBy.filter((u) => u.gone);
    o.push("쓰는 메뉴 " + on.length + "개" + (on.length ? ": " + on.map(amt).join(", ") : "") + (off.length ? " · 끝난 메뉴: " + off.map(amt).join(", ") : "")); put("이 프랩이 들어가는 프랩", x.inPrep.map(amt).join(", "));
  }
  return o.join("\n");
}
// 만드는 순서에 번호를 붙임. 레시피마다 되풀이되는 손 씻기 줄은 뺌
const k2RecSteps_ = (x) => x.steps.filter((t) => !/^\W*\d*\W*(?:손|위생).{0,12}(?:세척|장갑|착용)/.test(t)).map((t, i) => (/^\W*\d+[.)]/.test(t) ? "" : i + 1 + ") ") + t);
function k2ScaleTxt_(E, s) {
  if (!s || !s.ok) return k2RecNo_(s, "계량할 수 없음");
  const as = s.rows.filter((x) => x.asis), one = s.kind === "line" ? "1개 " : "1타임 ", made = k2RecMade_({ yield: s.yieldOut, orders: s.orders }), o = ["**" + s.title + " 계량 · " + k2RecF_(s.factor) + "** (" + s.why + ")"];
  s.rows.filter((x) => !x.asis).forEach((x) => o.push("- " + x.n + " **" + x.out + "** (" + one + x.base + ")"));
  if (as.length) o.push("양이 숫자로 안 적힌 재료(그대로): " + as.map((x) => x.n + " " + x.out).join(", "));
  if (s.sum.g) o.push((s.part ? "무게가 적힌 재료만 합: " : "재료 합: ") + k2RecN_(s.sum.g) + "g"); if (made) o.push("완성량: " + made + (s.yield.trim() ? " (1타임 " + s.yield.trim() + ")" : ""));
  if (s.shelf) o.push("유통기한: " + s.shelf + "일"); if (s.notes.length) o.push("참고: " + s.notes.join(" · ")); if (s.care.length) o.push("주의: " + s.care.join(" / "));
  return o.join("\n");
}
// 프랩 한 줄. full = 원재료를 빠짐없이(하나만 물었을 때), 아니면 1팩쯤은 드는 것만
function k2NeedLine_(w, full) {
  const raw = full ? w.raw : k2NeedBig_(w), left = w.raw.length - raw.length, x = w.x2, b = [];
  b.push("**" + w.nm + " " + k2NeedAmt_(w) + "**" + (w.as ? " (메뉴 레시피에는 '" + w.as + "')" : "") + (k2NeedUp_(w) ? " (정확히 " + k2RecN_(w.exact) + k2J_(w.unit, ["이라", "라"]) + " 올림)" : ""));
  if (w.per) b.push("1개에 " + w.per + " → 모두 " + w.total); else if (w.nest.length) b.push(w.nest.map((x) => x.of + "에 " + x.total + "(1번에 " + x.per + ")").join(" + ")); if (w.why) b.push(w.why);
  if (full && w.batches != null && w.sum) b.push("1" + w.unit + (w.part ? "에 무게가 적힌 재료만 합 " : " 재료 합 ") + k2RecN_(w.sum) + "g");
  if (x) b.push("2X로 하면 " + (x.one ? "2X " + x.two + "번 + 1X " + x.one + "번 = " : "") + x.n + "번"); if (w.pans) b.push(w.pans.size + "팬 " + k2RecN_(w.pans.n) + "개");
  if (raw.length) b.push("원재료 " + raw.map((r) => k2NeedRawT_(r, full)).join(", ") + (left > 0 ? " · 조금 드는 재료 " + left + "가지는 뺌" : ""));
  return b.concat(w.notes).join(" · ");
}
const k2NeedAmt_ = (w) => (w.batches != null ? (w.est ? "약 " : "") + k2Q_(w.batches) + w.unit : w.total || "양 모름"), k2NeedUp_ = (w) => w.batches != null && Math.abs(w.exact - w.batches) > 0.005;
const k2NeedBig_ = (w) => w.raw.filter((r) => r.packs && r.packs.n >= 0.95), k2NeedRawT_ = (r, need) => r.dn + " " + (r.packs ? k2RecUnT_(r.packs) + (need && r.need ? "(" + r.need + ")" : "") : r.need);
const k2NeedOf_ = (w) => (w.menusOf ? "[" + w.menusOf.slice(0, 4).join(", ") + (w.menusOf.length > 4 ? " 등 " + w.menusOf.length + "개 메뉴" : "") + "] " : "");
function k2NeedTxt_(E, n) {
  if (!n || !n.ok) return k2RecNo_(n, "셀 수 없음");
  const one = n.rows.length + n.items.length + n.sub.length <= 1, by = n.rows.length && n.rows[0].menusOf, cnt = [];
  if (n.rows.length) cnt.push((by ? "메뉴 1개에 쓰는 양 " : "프랩 ") + n.rows.length + "가지"); if (n.items.length) cnt.push("바로 쓰는 재료 " + n.items.length + "가지"); if (n.sub.length) cnt.push("프랩 속 프랩 " + n.sub.length + "가지"); if (n.gone) cnt.push(k2RecGoneT_(n.gone));
  const o = ["**" + n.title + " " + k2RecN_(n.orders) + n.u + (n.u === "타임" ? "" : "분") + "에 필요한 양** · " + cnt.join(" · ") + " (지금 있는 재고는 안 뺀 값 · " + n.src + ")"];
  (n.rawOnly || []).forEach((x) => o.push("- **" + k2NeedRawT_(x) + "**" + (x.packs && x.need ? " (" + x.need + ")" : "") + " · " + x.of));
  n.rows.forEach((w) => { o.push("- " + k2NeedOf_(w) + k2NeedLine_(w, one)); if (one && w.care.length) o.push("  주의: " + w.care.join(" / ")); });
  if (n.items.length) { o.push("바로 쓰는 재료:"); n.items.forEach((x) => o.push("- " + x.dn + " " + x.total + (x.packs ? " = " + k2RecUnT_(x.packs) + (x.packs.how && x.packs.n >= 0.95 ? " · " + x.packs.how : "") : "") + (x.dn !== x.n ? " (레시피 이름 " + x.n + ")" : ""))); }
  if (n.sub.length) { o.push("프랩 안에 들어가는 프랩:"); n.sub.forEach((w) => o.push("- " + k2NeedLine_(w, one))); }
  if (n.skip.length) o.push("양이 숫자로 안 적힌 재료: " + n.skip.join(", ")); n.notes.forEach((t) => o.push("참고: " + t));
  return o.join("\n");
}
function k2UsedByTxt_(E, u) {
  if (!u || !u.ok) return k2RecNo_(u, "못 찾음");
  const on = u.menus.filter((x) => !x.gone), off = u.menus.filter((x) => x.gone), o = [];
  o.push("**" + k2J_(u.title, "이가") + " 들어가는 곳** · 메뉴 " + on.length + "개" + (u.preps.length ? " · 프랩 " + u.preps.length + "개" : "") + (off.length ? " · 끝난 메뉴 " + off.length + "개" : "") + (u.guess ? " (" + k2J_("'" + u.guess + "'", "과와") + " 이름이 가장 비슷한 것으로 찾음)" : ""));
  on.forEach((x) => o.push("- " + x.title + " · " + x.amt));
  if (u.preps.length) { o.push("프랩:"); u.preps.forEach((x) => o.push("- " + x.title + " · 1타임에 " + x.amt + (x.via.length ? " → 이 프랩을 쓰는 메뉴: " + x.via.join(", ") : ""))); }
  if (off.length) { o.push("끝난 메뉴:"); off.forEach((x) => o.push("- " + x.title + " · " + x.amt + " · " + k2RecGoneT_(x.gone))); }
  return o.join("\n");
}

// 바로 내는 답(존댓말): 재료 하나의 양(k2NeedAsk_ 결과). 물은 단위의 숫자가 먼저, 다른 단위 · 1타임 양 · 근거는 아래에
function k2NeedAskSay_(E, a) {
  if (!a || !a.ok) return "";
  const nb = (t) => t.replace(/(\d) +(?=(?:g|kg|ml|cc|L)(?![a-z]))/gi, "$1"), need = nb(a.need), pk = a.packs ? k2RecUnT_(a.packs) : "", v = a.big && new RegExp(a.big === "kg" ? "^([\\d.,]+)\\s*g(?![a-z])" : "^([\\d.,]+)\\s*(?:ml|cc)", "i").exec(need);
  const sp = need.indexOf(" + ") < 0 ? /^(.*\S)\s+\(([^()]+)\)$/.exec(need) : null, big = v ? k2RecN_(k2V_(v[1]) / 1000) + a.big : "", main = (a.pk && pk) || big || (sp ? sp[1] : need) || pk; if (!main) return ""; // "10g (2 tsp)" 은 10g 이 답, 나머지는 괄호로
  const cnt = sp && a.packs && /^[\d,.]+ *(?:pk|ea)$/i.test(sp[2]) && Math.abs(k2V_(sp[2].replace(/[^\d.,]/g, "")) - a.packs.n) < 1e-6, side = main === pk || big ? (cnt ? sp[1] : need) : sp && !cnt ? sp[2] : "";
  const rest = [[main, main.replace(/개$/, " ea")].indexOf(side) < 0 ? side : "", main !== pk && a.packs && a.packs.n >= 0.95 && a.packs.u !== "kg" ? pk : ""].filter(Boolean), one = a.kind === "prep" ? "1타임" : "메뉴 1개", solo = a.n === 1 && a.u !== "오더" && !a.why;
  const L = ["**" + a.nm + " " + (a.why ? one + "의 " + k2RecF_(a.T) + "면 " : solo ? one + "에 " : k2RecN_(a.n) + k2J_(a.u, ["이면", "면"]) + " ") + (main === pk && a.dn ? a.dn : a.name) + " " + (solo ? main + " 들어가요" : k2J_(main, ["이에요", "예요"])) + ".**" + (rest.length ? " (" + rest.join(" · ") + ")" : "")];
  if (a.why) L.push("- " + a.why); if (!solo) L.push("- " + one + "에 " + nb(a.per)); if (a.of) L.push("- " + a.of);
  return L.concat(a.notes.map((t) => "- 참고: " + t)).join("\n");
}
// 바로 내는 답(존댓말): '이 소스 어디 어디 들어가'. 레시피 · 계량 · 몇 타임의 바로 내는 답은 76_say.js
function k2UsedBySay_(E, u) {
  if (!u || !u.ok) return "";
  const on = u.menus.filter((x) => !x.gone);
  return ["**" + k2J_(u.nm, "은는") + " 메뉴 " + on.length + "개" + (u.preps.length ? ", 프랩 " + u.preps.length + "개" : "") + "에 들어가요.**"].concat(on.map((x) => "- " + x.nm + " · " + x.amt), u.preps.map((x) => "- (프랩) " + x.nm + " · 1타임에 " + x.amt + (x.via.length ? " → " + x.via.join(", ") : ""))).join("\n");
}
