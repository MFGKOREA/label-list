// ---- 쿠리 두뇌 · 입고와 발주 달력 (그날 무엇이 오고 안 오는지, 언제까지 시켜야 오는지) ----
// 입고일은 MIS 주문현황에 적힌 날(deliv)이 먼저다. 아직 안 시킨 것만 달력(업체 발주 요일 · 영업일 · 지난 기록)으로 셈한다.
// 확정과 확정 전을 섞지 않는다: 줄마다 src 가 "MIS"(주문현황 · 입고현황) 또는 "발주칸"(그 발주일의 주문현황이 아직 없을 때만 앱 발주칸에서 가져온 것).
const K2_ARR_CUT = "14:30", K2_ARR_BACK = 15; // 발주 마감 · 그날 입고를 찾을 때 며칠 전 주문까지 볼지
const K2_ARR_LOC = { frz: "프리저", walk: "워크인", dry: "드라이", bar: "BAR", expo: "EXPO", sup: "소모품" }, K2_ARR_LOCS = ["프리저", "워크인", "드라이", "BAR", "EXPO", "소모품"], K2_ARR_CATS = ["식자재", "주류·음료", "소모품", "세제"];

const k2ArrOk_ = (d) => k2IsDay_(d) && k2Add_(d, 0) === d; // 2/30 처럼 없는 날짜를 거름
const k2ArrIso_ = (x) => { const m = /^(\d{4})[-./]?(\d\d)[-./]?(\d\d)/.exec(String(x == null ? "" : x)), d = m ? m[1] + "-" + m[2] + "-" + m[3] : ""; return k2ArrOk_(d) ? d : ""; };
const k2ArrDates_ = (E, p) => k2Once_(E, "arrDates|" + p, () => E.kv.list(p).map((k) => k.slice(p.length)).filter(k2ArrOk_)); // 그 앞글자 키의 날짜들(차례대로)
// 시트 값은 한 번에 불러온다. 이번 질문에서 이미 부른 키는 다시 부르지 않음(서버에서 부를 때마다 0.1~1초)
function k2ArrNeed_(E, keys) {
  const got = k2Once_(E, "arrAsked", () => new Set()), last = (p) => k2ArrDates_(E, p).slice(-1).map((d) => p + d);
  const ks = Array.from(new Set(["master.order", "master.foh", "hide", "itemCfg", "vendorCfg", "misPush", "misKnown", "misOrder." + E.today].concat(last("misOrder."), last("misRecv."), keys || []))).filter((k) => !got.has(k));
  if (ks.length) { ks.forEach((k) => got.add(k)); E.kv.need(ks); }
}

// ---------- 주문현황 · 지난 기록 ----------
// 주문현황 하루치: [{ code, name, qty, unit, v: MIS 업체, d: 적힌 입고일(없으면 "") }]
function k2ArrOrd_(E, x) {
  return k2Once_(E, "arrOrd|" + x, () => k2Rows_(E, "misOrder." + x).map((r) => { const d = k2ArrIso_(r.deliv); return { code: String(r.code == null ? "" : r.code).trim(), name: String(r.name || "").trim(), qty: k2V_(r.qty), unit: String(r.unit || "").trim(), v: String(r.v || "").trim(), d: d > x ? d : "" }; }).filter((r) => (r.code || r.name) && r.qty));
}
// 그날 주문현황이 최종인가: 마감(14:30) 뒤에 받았거나 GW 전송이 끝난 뒤 받은 것(앱 misFinal 과 같은 규칙)
function k2ArrFin_(E, x) {
  const m = k2Obj_(E, "misOrder." + x), at = k2At_(m.at), p = k2Obj_(E, "misPush"), done = p.date === x && p.status === "done" ? k2At_(p.doneAt) : 0;
  return Array.isArray(m.rows) && (at > 0 ? at >= Date.parse(x + "T" + K2_ARR_CUT + ":00+09:00") || (done > 0 && at > done) : x < E.today);
}
// 지난 기록에서 배운 것(세 시간 두고 씀): wd 품목표 업체 → 요일마다 시킨 날 수 · of 품목표 업체 → MIS 업체 · gap MIS 업체 → 요일마다 [횟수, 마지막과 이어서 같은 횟수, 마지막에 며칠 뒤 왔나, 그 전에 세 번 넘게 이어지던 며칠] ·
//  code 품목코드 → [MIS 업체 번호, 마지막 발주일, 4주 발주 횟수, 단위] · got 품목코드 → 최근 받은 것 3번 [[날짜, 양, 단위]] · xf 매장끼리 받은 것 3번
const k2ArrRec_ = (E) => k2Once_(E, "arrRec", () => k2ArrRec0_(E));
function k2ArrRec0_(E) {
  const ds = (p) => k2ArrDates_(E, p).slice(-120), od = ds("misOrder."), rd = ds("misRecv."), xd = ds("misXfer."), end = (p, a) => { const d = a[a.length - 1]; return d ? d + "@" + k2At_(k2Obj_(E, p + d).at) : ""; };
  k2ArrNeed_(E); // 마지막 날을 다시 받으면(수집 시각이 바뀌면) 새로 셈
  return k2Cached_(E, "k2arr1|" + [E.today, end("misOrder.", od), end("misRecv.", rd), od.length, rd.length, xd.length].join("|"), 10800, () => {
    k2ArrNeed_(E, od.map((x) => "misOrder." + x).concat(rd.map((x) => "misRecv." + x), xd.map((x) => "misXfer." + x)));
    const R = { vs: [], wd: {}, of: {}, gap: {}, code: {}, got: {}, xf: {} }, ven = new Map(), since = k2Add_(E.today, -28);
    k2Rows_(E, "master.order").forEach((r) => { if (r.code && r.vendor) ven.set(String(r.code), r.vendor); });
    k2Rows_(E, "master.foh").forEach((r) => { if (r.code && r.vendor && !ven.has(String(r.code))) ven.set(String(r.code), r.vendor); });
    od.forEach((x) => {
      const w = k2Dow_(x), seen = new Set(), days = {};
      k2ArrOrd_(E, x).forEach((r) => {
        const mv = ven.get(r.code) || ""; let i = R.vs.indexOf(r.v); if (i < 0 && r.v) i = R.vs.push(r.v) - 1;
        if (mv && r.qty > 0 && !seen.has(mv)) { seen.add(mv); (R.wd[mv] = R.wd[mv] || [0, 0, 0, 0, 0, 0, 0])[w]++; }
        if (mv && r.v) { const o = R.of[mv] = R.of[mv] || {}; o[r.v] = (o[r.v] || 0) + 1; }
        if (r.v && r.d) { const o = days[r.v] = days[r.v] || {}; o[r.d] = (o[r.d] || 0) + 1; }
        if (r.code) { const c = R.code[r.code] = R.code[r.code] || [i, "", 0, ""]; if (c[1] !== x && x >= since) c[2]++; c[0] = i; c[1] = x; c[3] = r.unit; }
      });
      Object.keys(days).forEach((v) => {
        const o = days[v], n = k2Diff_(x, Object.keys(o).sort((a, b) => o[b] - o[a])[0]), g = R.gap[v] = R.gap[v] || {}, p = g[w];
        g[w] = !p ? [1, 1, n, 0] : n === p[2] ? [p[0] + 1, p[1] + 1, n, p[3]] : [p[0] + 1, 1, n, p[1] >= 3 ? p[2] : p[3]];
      });
    });
    const take = (p, days, out) => days.forEach((d) => {
      const s = {}; k2Rows_(E, p + d).forEach((r) => { const c = String(r.code || ""), q = k2V_(r.qty); if (c && q) s[c] = [d, (s[c] ? s[c][1] : 0) + q, String(r.unit || "")]; });
      Object.keys(s).forEach((c) => { if (s[c][1] > 0) { const L = out[c] = out[c] || []; L.unshift(s[c]); if (L.length > 3) L.pop(); } });
    });
    take("misRecv.", rd, R.got); take("misXfer.", xd, R.xf); return R;
  });
}

// ---------- 업체 달력 ----------
const k2ArrBiz_ = (d, n) => { let x = d; while (n > 0) { x = k2Add_(x, 1); if (k2Dow_(x) !== 0) n--; } return x; }; // n 영업일 뒤(일요일은 영업일이 아님)
// 발주 요일을 안 정한 업체는 지난 주문현황에서 짐작(앱 inferSched 와 같은 규칙): 6일 넘게 시켰고, 시키는 요일이 다섯보다 적고, 세 번 넘고 가장 잦은 요일의 60% 넘는 요일
function k2ArrInfer_(wd) { if (!wd) return []; const mx = Math.max.apply(null, wd); return k2Sum_(wd) >= 6 && wd.filter((c) => c >= 2).length < 5 ? wd.map((c, i) => (c >= 3 && c >= mx * 0.6 ? i : -1)).filter((i) => i >= 0) : []; }
// 업체 모두(앱 품목표 · vendorCfg 의 업체, 그 뒤에 MIS 에만 있는 업체 only:true). mis = MIS 에서 쓰는 이름, via = 다른 업체 차에 실려 오는 분류면 그 업체
function k2ArrVens_(E) {
  return k2Once_(E, "arrVens", () => {
    const R = k2ArrRec_(E); k2ArrNeed_(E);
    const cfg = k2Obj_(E, "vendorCfg"), vs = []; k2Items_(E).map((i) => i.vendor).concat(Object.keys(cfg).filter((v) => v.charAt(0) !== "_")).forEach((v) => { if (v && vs.indexOf(v) < 0) vs.push(v); });
    const only = R.vs.filter((v) => vs.indexOf(v) < 0), used = new Set();
    const out = vs.map((v) => {
      const raw = k2ArrObj_(cfg[v]), of = R.of[v] || {}, ns = Object.keys(of).sort((a, b) => of[b] - of[a]), own = R.vs.indexOf(v) >= 0, al = own ? [] : ns.filter((n) => only.indexOf(n) >= 0);
      const set = Array.isArray(raw.days) && raw.days.length ? raw.days.map(Number) : null, inf = set ? [] : k2ArrInfer_(R.wd[v]); al.forEach((n) => used.add(n));
      return { v: v, vn: k2Vn_(v), days: set || (inf.length ? inf : null), lead: Number(raw.lead) || 2, off: (Array.isArray(raw.off) ? raw.off : []).filter(k2ArrOk_).sort(), memo: k2ArrMemo_(E, String(raw.note || "").trim()), how: set ? "정함" : inf.length ? "기록" : "매일", lead0: Number(raw.lead) || 0, mis: own ? [v] : al, via: own || al.length ? "" : ns[0] || "", only: false };
    }).concat(only.filter((v) => !used.has(v)).map((v) => ({ v: v, vn: k2Vn_(v), days: null, lead: 2, off: [], memo: "", how: "기록", lead0: 0, mis: [v], via: "", only: true })));
    out.forEach((c) => { c.gap = {}; (c.via ? [c.via] : c.mis).forEach((n) => { const g = R.gap[n] || {}; Object.keys(g).forEach((w) => { if (!c.gap[w] || c.gap[w][0] < g[w][0]) c.gap[w] = g[w]; }); }); });
    return out;
  });
}
// 안내 글에 적힌 날짜가 모두 지났으면 낡은 글이라 뺌(공지한 날이 아니라 적힌 휴무일이 지날 때까지 보여 준다)
function k2ArrMemo_(E, t) {
  const re = /(\d{1,2})\/(\d{1,2})(?!\d)/g, y = Number(E.today.slice(0, 4)); let m, last = "";
  while ((m = re.exec(t))) { const d = [y - 1, y, y + 1].map((z) => z + "-" + ("0" + m[1]).slice(-2) + "-" + ("0" + m[2]).slice(-2)).filter(k2ArrOk_).sort((a, b) => Math.abs(k2Diff_(a, E.today)) - Math.abs(k2Diff_(b, E.today)))[0]; if (d && d > last) last = d; }
  return last && last < E.today ? "" : t;
}
const k2ArrObj_ = (x) => (x && typeof x === "object" && !Array.isArray(x) ? x : {});
// 업체 이름(품목표 이름 · MIS 이름 · 짧은 이름) → 업체. 모르는 이름이면 기본 규칙(매일 발주 · 2영업일 뒤)
function k2ArrVen_(E, v) {
  const M = k2Once_(E, "arrVen", () => { const m = new Map(), L = k2ArrVens_(E), put = (n, c) => { const k = k2N_(n); if (k && !m.has(k)) m.set(k, c); }; L.forEach((c) => put(c.v, c)); L.forEach((c) => c.mis.forEach((n) => put(n, c))); L.forEach((c) => put(c.vn, c)); return { by: m, raw: new Map() }; }), t = String(v || "");
  if (!M.raw.has(t)) M.raw.set(t, M.by.get(k2N_(t)) || { v: t, vn: k2Vn_(t), days: null, lead: 2, off: [], memo: "", how: "매일", lead0: 0, mis: [], via: "", only: true, gap: {}, none: true });
  return M.raw.get(t);
}
// 업체별 달력 [{ v, vn, days: 발주 요일(null = 일요일 빼고 매일), lead: 영업일 수, off: 발주 안 되는 날, note, how:"정함"|"기록"|"매일", mis, via, real:[{ w: 시킨 요일, to: 온 요일, gap, n, rule: 앱 규칙이면 오는 요일 }] }]
function k2Cal_(E) {
  return k2Once_(E, "arrCal", () => k2ArrVens_(E).filter((c) => !c.only).map((c) => {
    const real = k2ArrMap_(c), df = real.filter((m) => m.n && m.to !== m.rule);
    return { v: c.v, vn: c.vn, days: c.days, lead: c.lead, off: c.off, how: c.how, mis: c.mis, via: c.via, real: real, memo: c.memo,
      note: [c.memo, df.length ? "실제 입고는 " + df.map((m) => K2_W[m.w] + " 발주 → " + K2_W[m.to] + "(MIS 기록 " + m.n + "번)").join(", ") : ""].filter(Boolean).join(" · ") };
  }));
}
// 발주 요일마다 오는 요일(기준 주 아무 때나 같음: 2023-01-01 은 일요일)
function k2ArrMap_(c) {
  return (c.days || [1, 2, 3, 4, 5, 6]).map((w) => { const x = k2Add_("2023-01-01", w), r = k2ArrReal_(c, x); return { w: w, to: k2Dow_(r.d), gap: k2Diff_(x, r.d), n: r.n, rule: k2Dow_(r.rule) }; });
}
// 앱 규칙 그대로(app.js deliveryOf · isOrderDay · nextOrderDay · orderWindowBase). 요일을 안 정한 업체는 일요일에 발주하지 않음
const k2Deliv_ = (E, v, x) => k2ArrBiz_(x, k2ArrVen_(E, v).lead);
const k2IsOrd_ = (E, v, x) => { const c = k2ArrVen_(E, v); return c.off.indexOf(x) < 0 && (!c.days || c.days.indexOf(k2Dow_(x)) >= 0); };
function k2NextOrd_(E, v, d) { const free = !k2ArrVen_(E, v).days; let x = d; for (let k = 0; k < 10 && (!k2IsOrd_(E, v, x) || (free && k2Dow_(x) === 0)); k++) x = k2Add_(x, 1); return x; }
function k2ArrWin_(E, v, t) {
  const c = k2ArrVen_(E, v); if (!c.days && !c.lead0 && !c.off.some((o) => o >= t && o <= k2Add_(t, 9))) return { order: t, deliv: k2ArrBiz_(t, 2), next: k2ArrBiz_(k2ArrBiz_(t, 1), 2), can: true };
  const a = k2NextOrd_(E, v, t), b = k2NextOrd_(E, v, k2Add_(a, 1)); return { order: a, deliv: k2Deliv_(E, v, a), next: k2Deliv_(E, v, b), can: a === t };
}
// 실제로 오는 날: 같은 요일에 시킨 지난 기록이 이어서 같으면(두 번 넘게, 또는 기록이 하나뿐) 그대로, 연휴 등으로 한 번 달랐으면 그 전까지 이어지던 대로, 그것도 없으면 앱 규칙.
//  토요일에 안 오는 업체가 있어 앱 규칙(토요일도 영업일)만으로는 하루이틀 어긋난다
function k2ArrReal_(c, x) { const g = c.gap[k2Dow_(x)], rule = k2ArrBiz_(x, c.lead), run = g && (g[1] > 1 || g[0] === 1), u = g && (run ? g[2] : g[3]); return { d: u ? k2Add_(x, u) : rule, rule: rule, n: u ? (run ? g[1] : 3) : 0 }; }
const k2ArrDay_ = (E, v, x) => k2ArrReal_(k2ArrVen_(E, v), x).d;
const k2ArrOpen_ = (E, x) => x > E.today || (x === E.today && E.hm < K2_ARR_CUT); // 아직 시킬 수 있는 날인가
const k2ArrCan_ = (E, v, x) => k2IsOrd_(E, v, x) && !(k2Dow_(x) === 0 && !k2ArrVen_(E, v).days);
// 지금부터 시키면: { order: 다음 발주일, deliv: 그 입고일, after: 그다음 발주분 입고일, can: 오늘 시킬 수 있으면 true }. 열흘 안에 발주할 날이 없으면 null
function k2ArrNext_(E, v) {
  return k2Once_(E, "arrNext|" + v, () => {
    const o = k2NextOrd_(E, v, k2ArrOpen_(E, E.today) ? E.today : k2Add_(E.today, 1)); if (!k2ArrCan_(E, v, o)) return null;
    const b = k2NextOrd_(E, v, k2Add_(o, 1)); return { order: o, deliv: k2ArrDay_(E, v, o), after: k2ArrCan_(E, v, b) ? k2ArrDay_(E, v, b) : "", can: o === E.today };
  });
}
// d 에 들어오려면 업체에 언제 시키나: ok = 발주할 수 있는 날, off = 요일은 맞지만 발주 휴무인 날
function k2ArrFeed_(E, v, d) {
  const c = k2ArrVen_(E, v), ok = [], off = [];
  for (let k = 9; k >= 1; k--) { const x = k2Add_(d, -k), w = k2Dow_(x); if ((c.days ? c.days.indexOf(w) < 0 : w === 0) || k2ArrReal_(c, x).d !== d) continue; (c.off.indexOf(x) >= 0 ? off : ok).push(x); }
  return { ok: ok, off: off };
}

// ---------- 줄 꾸미기 ----------
const k2ArrApp_ = (E) => k2Once_(E, "arrApp", () => { const m = new Map(); (E.app && Array.isArray(E.app.items) ? E.app.items : []).forEach((i) => { if (i && i.n) m.set(i.n, i); }); return m; });
// [보관 위치, 종류]. 위치 = 정한 값(itemCfg.loc) → 폰이 보낸 값 → 이름의 흔한 낱말로 짐작. 종류는 앱 분류와 같은 뜻
const K2_ARR_DET = /세제|락스|기름제거제|세정제|클리너|린스|소독제|핸드솝|살균|퐁(?!듀)/, K2_ARR_SUP = /장갑|호일|유니랩|랩\(|봉투|행주|티슈|냅킨|타올|타월|포션백|유산지|쌀포대|수세미|여과지|테이프|앞치마|각솔|트레이|측정지|필터|쇼핑백|용기|스트로우|빨대|피자박스|컵\(/;
const K2_ARR_BEV = /사이다|콜라|녹차|그린티|커피|쉐이크|에이드|쥬스|주스|탄산|시럽|생수|와인/, K2_ARR_FRZ = /냉동|새우|폭립|갈비|바지락|홍합|오징어|날치알|소시지|튀김|어묵|아이스|부채살|채끝|안심|등심|닭가슴살|생면|케이크|케익|라이스/, K2_ARR_WALK = /샐러드|치즈|크림|우유|버터|수란|명란|하몽|드레싱|피클|라구|마요|주스/;
function k2ArrPut_(E, it, name, v) {
  const foh = !!(it && it.foh), vs = (it ? it.vendor : "") + " " + v, cfg = k2Obj_(E, "itemCfg"), set = it ? k2ArrObj_(cfg[it.key]).loc || "" : "", app = it && !set ? k2ArrApp_(E).get(it.name) : null;
  const det = /세제/.test(vs) || K2_ARR_DET.test(name), sup = /소모품/.test(vs) || K2_ARR_SUP.test(name), bev = /주류|음료/.test(vs) || (!/레몬주스|라임주스|식초/.test(name) && K2_ARR_BEV.test(name));
  const k = set || (det || sup ? "sup" : foh && bev ? "bar" : K2_ARR_FRZ.test(name) ? "frz" : /농산|청과|야채|채소/.test(vs) || K2_ARR_WALK.test(name) ? "walk" : "dry"), loc = app && app.loc ? app.loc : k === "dry" && foh ? "EXPO" : K2_ARR_LOC[k] || "드라이";
  return [loc, det ? "세제" : sup || loc === "소모품" ? "소모품" : bev || loc === "BAR" ? "주류·음료" : "식자재"];
}
const k2ArrLast_ = (E, it) => it.codes.map((c) => k2ArrRec_(E).code[c]).filter(Boolean).sort((a, b) => (a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : 0))[0] || []; // 이 품목을 마지막으로 시킨 기록
const k2ArrUnit_ = (E, it) => k2ArrLast_(E, it)[3] || it.unit; // 발주 단위: 품목표와 MIS 가 다른 품목이 있어 MIS 에 적힌 것이 먼저
// 이 품목을 실제로 가져오는 업체: 마지막으로 시킨 기록의 MIS 업체, 기록이 없으면 품목표의 업체
function k2ArrVof_(E, it) { const i = k2ArrLast_(E, it)[0], c = k2ArrVen_(E, i >= 0 ? k2ArrRec_(E).vs[i] : it.vendor); return c.via ? k2ArrVen_(E, c.via) : c; }
// { code, name, unit, v } → 줄. vendor = 앱이 부르는 업체, mv = 품목표의 분류(소모품 등), mis = MIS 에 적힌 이름
function k2ArrRow_(E, r) {
  const it = k2ByCode_(E).get(r.code) || null, c = r.v ? k2ArrVen_(E, r.v) : it ? k2ArrVof_(E, it) : null, v = c ? c.v : "", nm = r.name || (it ? it.name : r.code), p = k2ArrPut_(E, it, nm, v);
  return { code: r.code, key: it ? it.key : "", name: it ? it.name : nm, dn: it && it.code === r.code ? it.dn : k2Short0_(nm), mis: nm, vendor: v, vn: !v ? "업체 모름" : r.v && c.v !== r.v && !c.none ? c.vn + "(" + k2Vn_(r.v) + ")" : c.vn, mv: it ? it.vendor : "", foh: !!(it && it.foh), qty: r.qty, unit: r.unit, loc: p[0], cat: p[1], got: null, state: "", src: "MIS", ord: [] };
}

// ---------- 확정 전 발주(앱 발주칸) ----------
// x 날 앱 발주칸에 넣은 것 가운데 주문현황에 없는 것: [{ code, name, qty, unit, v, d: 들어올 날("" = 발주 못 하는 날에 넣은 것), x, gw, o: 발주칸 값 }]
//  GW 로 보낸 뒤 MIS 에서 되읽은 수량(misKnown)이 있으면 그 값이 먼저(MIS 에서 직접 고치거나 더한 것까지 담김). gw: true = MIS 에서 확인, false = MIS 에 아직 없음, null = 모름
function k2ArrCell_(E, x) {
  return k2Once_(E, "arrCell|" + x, () => {
    k2ArrNeed_(E, ["input." + x, "misOrder." + x]);
    const R = k2ArrRec_(E), inp = k2Obj_(E, "input." + x), mk = k2Obj_(E, "misKnown"), q = mk.date === x ? k2ArrObj_(mk.q) : {}, have = new Set(k2ArrOrd_(E, x).map((r) => r.code)), out = [];
    const put = (r, v, m, o) => { const c = k2ArrVen_(E, v), n = m > 0 ? m : o; if (n > 0) out.push(Object.assign(r, { qty: n, v: c.mis[0] || c.v, d: k2ArrCan_(E, c.v, x) ? k2ArrDay_(E, c.v, x) : "", x: x, gw: isNaN(m) ? null : m === n, o: o > 0 ? o : 0 })); };
    k2Items_(E).forEach((it) => {
      if (it.codes.some((c) => have.has(c))) return; const ks = it.codes.map((c) => k2V_(q[c])).filter((n) => n >= 0);
      put({ code: it.code, name: it.name, unit: k2ArrUnit_(E, it) }, k2ArrVof_(E, it).v, ks.length ? k2Sum_(ks) : NaN, k2V_(k2ArrObj_(inp[it.key] || inp[it.name]).o));
    });
    Object.keys(q).forEach((c) => { const h = R.code[c] || []; if (!k2ByCode_(E).has(c) && !have.has(c)) put({ code: c, name: "품목코드 " + c, unit: h[3] || "" }, R.vs[h[0]] || "", k2V_(q[c]), NaN); }); // 앱 품목표에 없는 것을 MIS 에서 직접 시켰을 때
    return out;
  });
}
// 발주칸을 봐야 하는 날: 주문현황이 아직 없거나 마감 전에 받은 날(지난 이레, 일요일 빼고)과 미리 넣어 둔 앞날
const k2ArrWeek_ = (E) => k2Range_(k2Add_(E.today, -7), E.today).filter((x) => k2Dow_(x) !== 0);
const k2ArrLate_ = (E) => k2ArrWeek_(E).filter((x) => x >= k2Add_(E.today, -4)); // 시킨 것이 오늘이나 그 뒤에 올 수 있는 발주일(며칠 뒤 오나: 1~4일)
const k2ArrInps_ = (E) => k2ArrWeek_(E).filter((x) => x >= k2Add_(E.today, -4) || !E.kv.has("misOrder." + x)).concat(k2ArrDates_(E, "input.").filter((x) => x > E.today)).map((x) => "input." + x);
function k2ArrLack_(E) { return k2Once_(E, "arrLack", () => { k2ArrNeed_(E, k2ArrWeek_(E).map((x) => "misOrder." + x)); return k2ArrWeek_(E).filter((x) => !k2ArrFin_(E, x)).concat(k2ArrDates_(E, "input.").filter((x) => x > E.today)); }); }
// 앱 발주칸에는 있는데 최종 주문현황에 없는 것 가운데 아직 올 날이 안 지난 것(시킨 줄 알지만 안 들어올 수 있음): [발주칸 줄]
const k2ArrLost_ = (E) => k2Once_(E, "arrLost", () => { k2ArrNeed_(E, k2ArrInps_(E).concat(k2ArrWeek_(E).map((x) => "misOrder." + x))); return [].concat.apply([], k2ArrLate_(E).filter((x) => k2ArrFin_(E, x)).map((x) => k2ArrCell_(E, x))).filter((r) => r.d >= E.today); });
// 지난 발주일인데 주문현황이 없거나(수집 실패) 마감 전에 받은 채로 남은 날
const k2ArrGone_ = (E, x) => x < E.today && (!E.kv.has("misOrder." + x) || (x >= k2Add_(E.today, -7) && !k2ArrFin_(E, x)));
const k2ArrMiss_ = (E, x) => k2ArrGone_(E, x) || (x === E.today && !k2ArrFin_(E, x)); // 그날 시킨 것을 아직 다 모르는 날
// 오늘 주문현황을 아직 못 받았으면 한마디(받았거나 발주가 없는 날이면 ""). 앱을 거치지 않고 MIS 에서 바로 시키는 업체가 있어 발주칸만으로는 다 안 보인다
const k2ArrKnown_ = (E) => { const k = k2Obj_(E, "misKnown"); return k.date === E.today ? k2When_(E, k.at) : ""; };
const k2ArrSoft_ = (E) => (k2Dow_(E.today) === 0 || k2ArrFin_(E, E.today) ? "" : "오늘 MIS 주문현황은 아직 못 받음 · 오늘 시킨 것은 앱 발주칸" + (k2ArrKnown_(E) ? "과 " + k2ArrKnown_(E) + "에 되읽은 MIS 수량" : "") + "까지만 봄");
// 앱 발주를 GW 로 보냈는지 한마디
function k2ArrGw_(E, x) {
  const p = k2Obj_(E, "misPush"), t = k2When_(E, p.doneAt || p.at); if (p.date !== x) return x < E.today ? "GW 전송 기록 없음" : "GW 전송 전";
  return p.status === "done" ? "GW 저장" + (k2V_(p.total) >= 0 ? " " + k2Num_(p.saved || 0) + "/" + k2Num_(p.total) : "") + (t ? " · " + t : "") : p.status === "error" ? "GW 전송 실패" : "GW 전송 중";
}

// ---------- 그날 입고 ----------
// { ok, d, when:"지난"|"오늘"|"예정", src(수집 시각까지), at, n, rows:[줄], byV:[{ v, vn, n }], miss:[시켰는데 안 온 것 · 돌려보낸 것], cmp: 실제 입고와 견줬으면 true, live: 그날 낮에 받은 입고현황이라 안 온 것을 아직 모르면 true, open: 아직 늘 수 있으면 true, xfer, add, notes:[글], ns:[{ t: 글, f, r, v, … }] }
//  줄 = { code, name, dn, vendor, vn, qty(시킨 양), unit, loc, cat, got(온 양 · 모르면 null), state, src:"MIS"|"발주칸", ord:[발주일] }. state: 왔음 · 덜 옴 · 더 옴 · 안 시킨 것 · 시킨 기록 모름(그 발주일의 주문현황이 없음) · 안 옴 · 반품(miss 에만)
//  n 은 실제로 온(올) 품목 수이고 rows · 목록 줄 수 · 업체별 개수의 합과 늘 같다
function k2Arr_(E, d, opt) { const a = k2Once_(E, "arr|" + d, () => k2Arr0_(E, String(d || ""))); return opt && a.ok ? k2ArrPick_(E, a, opt) : a; }
const k2ArrXs_ = (E, d) => k2ArrDates_(E, "misOrder.").filter((x) => x >= k2Add_(d < E.today ? d : E.today, -K2_ARR_BACK) && x < d); // d 에 들어올 것이 적혀 있을 수 있는 주문현황 날들
const k2ArrKeys_ = (E, d) => k2ArrXs_(E, d).map((x) => "misOrder." + x).concat(["misRecv." + d, "misXfer." + d, "recvAdd." + d], k2ArrInps_(E), k2ArrSameK_(E, d));
function k2Arr0_(E, d) {
  if (!k2ArrOk_(d)) return { ok: false, why: "날짜를 못 읽음: " + (d.slice(0, 20) || "빈칸") };
  const T = E.today, od = k2ArrDates_(E, "misOrder."), rd = k2ArrDates_(E, "misRecv."); if (!od.length && !rd.length) return { ok: false, why: "MIS 주문현황이 시트에 없음" };
  if (d < T && rd.indexOf(d) < 0 && d <= (od[0] || T)) return { ok: false, why: k2Md_(d) + " 입고 기록이 시트에 없음" + (od.length ? " · 주문현황은 " + k2Md_(od[0]) + "부터 있음" : "") };
  const xs = k2ArrXs_(E, d); k2ArrNeed_(E, k2ArrKeys_(E, d));
  // 알릴 것 하나 = f(얽힌 줄 r, 얽힌 업체 v) → 글. 업체 · 품목 · 위치를 고르면 k2ArrPick_ 이 고른 줄로 다시 적어 글 속 개수도 고른 것과 맞는다. z: 줄이 없어도 말함 · m: 매장 이동과 손 기록
  const by = new Map(), ns = [], note = (f, o) => ns.push(Object.assign({ f: typeof f === "string" ? () => f : f, r: null, v: null, z: false, m: false }, o)), rv = k2Obj_(E, "misRecv." + d), rr = k2Rows_(E, "misRecv." + d); let ats = 0;
  xs.forEach((x) => k2ArrOrd_(E, x).forEach((r) => {
    if ((r.d || k2ArrDay_(E, r.v || k2ArrRow_(E, r).vendor, x)) !== d) return;
    const id = r.code || r.name, p = by.get(id) || Object.assign(k2ArrRow_(E, r), { qty: 0, us: [] }); by.set(id, p);
    p.qty += r.qty; p.us.push([r.qty, r.unit]); p.unit = r.unit; if (p.ord.indexOf(x) < 0) p.ord.push(x); ats = Math.max(ats, k2At_(k2Obj_(E, "misOrder." + x).at));
  }));
  // 이날 들어오려면 언제 시켜야 했나 → 주문현황이 빠진 날 · 아직 시킬 수 있는 날
  const vens = k2ArrVens_(E), feed = {}; vens.forEach((c) => { if (!c.only && !c.via) k2ArrFeed_(E, c.v, d).ok.forEach((x) => { (feed[x] = feed[x] || []).push(c); }); });
  const days = Object.keys(feed).sort(), who = (V) => V.map((c) => c.vn).join(" · "), lost = days.filter((x) => k2ArrGone_(E, x)), open = days.filter((x) => k2ArrOpen_(E, x) && d > T);
  const cmp = d <= T && Array.isArray(rv.rows) && (rr.length > 0 || !by.size), full = !lost.length && !!od.length && od[0] < k2Add_(d, -4), miss = [];
  const live = cmp && (d === T || (k2At_(rv.at) > 0 && k2At_(rv.at) < Date.parse(d + "T18:00:00+09:00"))); // 그날 낮에 받은 입고현황: 그 뒤에 온 것은 아직 모름
  if (cmp) {
    const got = new Map();
    rr.forEach((r) => { const code = String(r.code == null ? "" : r.code).trim(), id = code || String(r.name || ""), q = k2V_(r.qty); if (!id || !q) return; const g = got.get(id) || { q: 0, back: 0, r: { code: code, name: String(r.name || "").trim(), unit: String(r.unit || "").trim(), v: "", qty: 0 } }; g.q += q; if (q < 0) g.back -= q; got.set(id, g); });
    got.forEach((g, id) => { const p = by.get(id) || k2ArrRow_(E, g.r); by.set(id, p); p.got = g.q; if (g.back) p.back = g.back; if (g.r.unit && g.r.unit !== p.unit) { p.ou = p.unit; p.unit = g.r.unit; } });
    by.forEach((p, id) => {
      const g = p.got || 0; if (!(p.qty > 0) && !g && !p.back) { by.delete(id); return; } if (live && !(g > 0) && !p.back) return;
      p.got = g; p.state = g <= 0 ? (p.back ? "반품" : "안 옴") : !(p.qty > 0) ? (full ? "안 시킨 것" : "시킨 기록 모름") : Math.abs(g - p.qty) < 1e-6 ? "왔음" : g < p.qty ? "덜 옴" : "더 옴"; if (g <= 0) { miss.push(p); by.delete(id); }
    });
  }
  const cm = new Map(), off = [], more = []; if (!cmp || live) k2ArrLack_(E).filter((x) => x < d).forEach((x) => k2ArrCell_(E, x).forEach((r) => {
    if (r.d !== d) { if (!r.d && days.indexOf(x) >= 0) off.push(r); return; } if (by.has(r.code)) { more.push(r); return; }
    const p = cm.get(r.code); if (p) { p.qty += r.qty; p.ord.push(x); if (!r.gw) p.gw = r.gw; } else cm.set(r.code, Object.assign(k2ArrRow_(E, r), { ord: [x], src: "발주칸", gw: r.gw }));
  })); const cells = Array.from(cm.values());
  const idx = k2Once_(E, "arrIdx", () => new Map(k2Items_(E).map((i, k) => [i.key, k]))), pos = (r) => (idx.has(r.key) ? idx.get(r.key) : 9999), rows = Array.from(by.values()).filter((p) => p.qty > 0 || p.got > 0).concat(cells), cnt = {};
  rows.concat(miss).forEach((r) => { cnt[r.dn] = (cnt[r.dn] || 0) + 1; }); rows.concat(miss).forEach((r) => { if (cnt[r.dn] > 1) r.dn = r.mis; }); // 짧은 이름이 겹치면 온 이름
  const byV = k2ArrByV_(rows), rank = new Map(byV.map((x, i) => [x.v, i])); rows.sort((a, b) => rank.get(a.vendor) - rank.get(b.vendor) || (a.src === b.src ? 0 : a.src === "MIS" ? -1 : 1) || pos(a) - pos(b) || (a.dn < b.dn ? -1 : 1));
  // ---- 알릴 것(빠질 수 있는 것 · 어긋난 것)
  const say = (L) => L.map((r) => k2ArrLine_(r).slice(2)).join(", "), amt = (L) => L.map((r) => r.dn + " " + k2Q_(r.qty) + r.unit).join(", "), some = (L, f, o) => { if (L.length) note(f, Object.assign({ r: L }, o)); }, st = (L, re) => L.filter((r) => re.test(r.state)), at = (x) => cells.filter((r) => r.ord.indexOf(x) >= 0), ofd = (x) => k2When_(E, k2Obj_(E, "misOrder." + x).at);
  if (cmp && !live) {
    const df = st(rows, /덜 옴|더 옴|안 시킨 것/), unk = st(rows, /모름/);
    some(st(miss, /안 옴/), (L) => "시켰는데 안 온 것 " + L.length + "개: " + say(L)); some(st(miss, /반품/), (L) => "왔다가 돌려보낸 것 " + L.length + "개: " + say(L)); some(df, (L) => "시킨 것과 수량이 다른 것 " + L.length + "개: " + say(L));
    if (unk.length) some(unk, "그 발주일의 주문현황이 없어 시킨 것과는 못 견줌"); else if (!miss.length && !df.length) some(rows, "시킨 것 그대로 옴");
  } else if (!cmp && d < T) { const last = rd.filter((x) => x < T && x !== d).slice(-1)[0]; note((Array.isArray(rv.rows) ? "그날 입고현황이 비어 있어" : "실제로 온 기록(입고현황)을 아직 못 받아") + " 시킨 것 기준으로 적음" + (last ? " · 입고현황은 " + k2Md_(last) + "까지 있음" : "")); }
  if (!cmp) lost.forEach((x) => note((L, V) => k2Md_(x) + (od.indexOf(x) >= 0 ? " 주문현황은 마감 전(" + ofd(x) + ")에 받은 것" : " 주문현황을 못 받음") + " · 그날 시킨 것(" + who(V) + ")이 빠져 있을 수 있음" + (L.length ? " · 앱 발주칸의 " + L.length + "개는 넣어 적음(" + k2ArrGw_(E, x) + ")" : ""), { r: at(x), v: feed[x], z: true }));
  if (live) note((L) => { const g = L.filter((r) => r.got != null).length; return g < L.length ? "이 가운데 입고현황에 잡힌 것은 " + g + "개 · " + (d === T ? "나머지는 아직 오는 중일 수 있음" : "입고현황을 그날 " + k2Hm_(k2At_(rv.at)) + "에 받아 그 뒤에 온 것은 모름") : ""; }, { r: rows });
  some(more.map((r) => k2ArrRow_(E, r)), (L) => "이미 잡힌 품목인데 앱 발주칸에서 더 시킨 것(위 수량에 안 더함 · MIS 확정 전): " + amt(L));
  if (d > T && feed[T] && !k2ArrFin_(E, T)) note((L, V) => {
    const un = L.filter((r) => r.gw === false).length, late = E.hm >= K2_ARR_CUT, has = k2ArrOrd_(E, T).length > 0;
    return [has ? "오늘 발주분은 " + ofd(T) + "에 받은 주문현황 기준(마감 전)" : "", L.length ? "오늘 앱 발주칸에 넣은 " + L.length + "개는 MIS 확정 전(" + (k2ArrCell_(E, T).length > L.length ? "오늘 발주 전체 " : "") + k2ArrGw_(E, T) + (un ? " · " + un + "개는 MIS 에 아직 없음" : "") + ")" : has ? "" : (at(T).length ? "고른 것 가운데 " : "") + "오늘 앱 발주칸에 넣은 것이 " + (late ? "" : "아직 ") + "없음", k2ArrKnown_(E) ? "" : "MIS 에서 바로 시킨 것은 안 보임",
      late ? "발주 마감은 지났고 마감 뒤 주문현황은 아직 못 받음" : K2_ARR_CUT + "까지 더 시키면 늘어남(" + who(V) + ")"].filter(Boolean).join(" · ");
  }, { r: at(T), v: feed[T], z: true });
  else if (open.indexOf(T) >= 0) note((L, V) => "오늘 " + K2_ARR_CUT + "까지 더 시키면 늘어남(" + who(V) + ")", { v: feed[T] });
  const gone = d < T ? [] : k2ArrLost_(E).filter((r) => r.d === d && !by.has(r.code)); Array.from(new Set(gone.map((r) => r.x))).forEach((x) => some(gone.filter((r) => r.x === x).map((r) => k2ArrRow_(E, r)), (L) => (x === T ? "오늘" : k2Md_(x)) + " 앱 발주칸에는 있는데 MIS 주문현황에 없는 것 " + L.length + "개(안 들어올 수 있음): " + amt(L)));
  open.filter((x) => x > T).forEach((x) => note((L, V) => k2Md_(x) + " " + K2_ARR_CUT + "까지 시키는 것(" + who(V) + ")이 이날 들어옴" + (L.length ? " · 미리 넣어 둔 발주 " + L.length + "개는 넣어 적음(확정 전)" : ""), { r: at(x), v: feed[x], z: true }));
  Array.from(new Set(off.map((r) => r.x))).forEach((x) => { const O = off.filter((r) => r.x === x).map((r) => k2ArrRow_(E, r)); k2ArrByV_(O).forEach((v) => some(O.filter((r) => r.vendor === v.v), (L) => v.vn + " " + L.length + "개는 " + k2Md_(x) + " 발주를 안 받는 날에 넣은 것이라 뺌")); });
  if (d >= T) vens.forEach((c) => { const w = k2ArrWarn_(c, d); if (w) some(rows.filter((r) => r.vendor === c.v), (L) => c.vn + " 안내에는 '" + w + "'인데 MIS 에는 이날 입고 " + L.length + "개가 잡혀 있음"); });
  // 매장끼리 옮긴 것(+ 받음 · − 보냄)과 손으로 적은 입고는 위 개수에 넣지 않고 따로 알린다
  const same = k2ArrSame_(E, d), xf = k2Rows_(E, "misXfer." + d).map((r) => { const it = k2ByCode_(E).get(String(r.code)), h = it && same.filter((x) => x.key === it.key && x.ds.indexOf(d) >= 0)[0]; return { code: String(r.code || ""), key: it ? it.key : "", name: String(r.name || ""), dn: it ? it.dn : k2Short0_(r.name || r.code), qty: k2V_(r.qty), unit: r.unit || (it ? k2ArrUnit_(E, it) : (k2ArrRec_(E).code[r.code] || [])[3] || ""), other: String(r.other || ""), hand: h ? h.x : "" }; }).filter((r) => r.qty && (r.code || r.name));
  const add = k2Rows_(E, "recvAdd." + d).filter((r) => r.key && k2V_(r.q) && !(k2ArrMove_(r) && xf.some((x) => x.key === r.key || x.name === r.key)) && !rows.some((x) => x.key === r.key && x.got === k2V_(r.q))).map((r) => {
    const it = k2Items_(E).filter((i) => i.key === r.key)[0], a = k2ArrApp_(E).get(r.key), h = same.filter((x) => x.key === r.key && x.x === d)[0]; // 손으로 적은 양은 재고 단위라 박스로 시키는 품목은 폰 자료가 있어야 단위를 안다
    return { code: it ? it.code : "", key: String(r.key || ""), name: String(r.key || ""), dn: it ? it.dn : k2Short0_(r.key || ""), qty: k2V_(r.q), unit: a && a.su ? a.su : it && !k2ArrObj_(k2Obj_(E, "itemCfg")[r.key]).box ? k2ArrUnit_(E, it) : "", note: String(r.note || ""), move: k2ArrMove_(r), mis: h ? h.ds : [] };
  });
  const mv = (L) => L.map((r) => r.dn + " " + k2Q_(Math.abs(r.qty)) + r.unit + (r.qty > 0 ? " 받음" : " 보냄")).join(", "), grp = (L, f) => { const m = new Map(); L.forEach((r) => { const k = f(r); if (k) m.set(k, (m.get(k) || []).concat(r)); }); return Array.from(m).map((x) => " · " + (x[1].length === L.length ? "모두 " : x[1].map((r) => r.dn).join(", ") + " 건은 ") + x[0]).join(""); };
  some(xf, (L) => "매장끼리 옮긴 것(위 개수에 안 넣음): " + mv(L) + grp(L, (r) => (r.hand ? k2Md_(r.hand) + "에 손으로 적은 것과 같은 건" : "")), { m: true });
  some(add.filter((r) => r.move), (L) => "손으로 적은 매장 이동(위 개수에 안 넣음): " + mv(L) + grp(L, (r) => (r.mis.length ? "MIS 의 " + r.mis.map(k2Md_).join(" · ") + " 이동과 같은 건" : "")), { m: true });
  some(add.filter((r) => !r.move), (L) => "손으로 고친 입고(위 개수에 안 넣음): " + L.map((r) => r.dn + " " + (r.qty > 0 ? "+" : "") + k2Q_(r.qty) + r.unit + (r.note ? "(" + r.note.slice(0, 40) + ")" : "")).join(", "), { m: true });
  const two = rows.concat(miss).filter((r) => r.us && r.us.length > 1); two.forEach((r) => { r.sum = r.us.map((u) => k2Q_(u[0]) + u[1]).join(" + "); if (r.us.some((u) => u[1] !== r.us[0][1])) r.mix = r.sum; }); rows.concat(miss).forEach((r) => { delete r.us; }); some(two, (L) => "MIS 에 두 줄로 나뉜 품목은 합쳐 셈: " + L.map((r) => r.dn + " " + r.sum).join(", "));
  if (!rows.length) { if (k2Dow_(d) === 0) note("일요일은 입고가 없는 날"); else if (d >= T && !days.length) note("이날 들어오는 업체가 없음"); }
  if (!cmp && !ats) ats = Math.max.apply(null, [0].concat(xs.slice(-2).map((x) => k2At_(k2Obj_(E, "misOrder." + x).at))));
  const got = cmp ? k2At_(rv.at) : ats, ts = got ? " " + k2When_(E, got) + " 수집" : "", all = cells.length && cells.length === rows.length;
  return Object.assign({ ok: true, d: d, when: d < T ? "지난" : d === T ? "오늘" : "예정", src: cmp ? "MIS 입고현황" + ts : all ? "앱 발주칸 · MIS 확정 전" : "MIS 주문현황" + ts + (cells.length ? " + 앱 발주칸" : ""), at: got, n: rows.length, rows: rows, byV: byV, miss: miss, cmp: cmp, live: live, open: open.length > 0, xfer: xf, add: add }, k2ArrNotes_(ns, () => true, () => true, null));
}
// 알릴 것들을 고른 줄 · 업체로 다시 적음 → { notes:[글], ns }. hit 줄 고르기, mv 매장 이동 · 손 기록 고르기, ven 고른 업체(null = 전부)
function k2ArrNotes_(ns, hit, mv, ven) {
  const out = ns.map((x) => { const v = x.v && ven ? x.v.filter((c) => ven.has(c.v)) : x.v, r = x.r && x.r.filter(x.m ? mv : hit); if ((x.v && !v.length) || (x.r && !r.length && !x.z)) return null; return Object.assign({}, x, { r: r, v: v, t: x.f(r, v) }); }).filter((x) => x && x.t);
  return { notes: out.map((x) => x.t), ns: out };
}
const k2ArrMove_ = (r) => /^사내이송/.test(String(r.note || "")); // 손으로 적은 매장 이동인가(앱이 적는 머리말)
// 손으로 적은 매장 이동이 앞뒤 닷새 안의 MIS 이동과 같은 품목 · 같은 양(하루치 또는 여러 날 합)이면 한 건: [{ x: 손으로 적은 날, key, ds: [MIS 에 오른 날] }] (앱 xferDupOf 와 같은 규칙)
const k2ArrHand_ = (E, d) => k2ArrDates_(E, "recvAdd.").filter((x) => Math.abs(k2Diff_(x, d)) <= 5), k2ArrNear_ = (E, x) => k2ArrDates_(E, "misXfer.").filter((y) => Math.abs(k2Diff_(x, y)) <= 5);
const k2ArrSameK_ = (E, d) => [].concat.apply([], k2ArrHand_(E, d).map((x) => ["recvAdd." + x].concat(k2ArrNear_(E, x).map((y) => "misXfer." + y))));
function k2ArrSame_(E, d) {
  const out = [], q = (y, key) => k2Sum_(k2Rows_(E, "misXfer." + y).filter((r) => (k2ByCode_(E).get(String(r.code)) || {}).key === key).map((r) => k2V_(r.qty) || 0));
  k2ArrHand_(E, d).forEach((x) => k2Rows_(E, "recvAdd." + x).filter(k2ArrMove_).forEach((r) => {
    const h = k2V_(r.q), L = k2ArrNear_(E, x).map((y) => [y, q(y, r.key)]); if (!h || L.some((a) => a[0] === x && a[1])) return; // 같은 날 MIS 에도 있으면 손 기록은 이미 뺐음
    const C = L.filter((a) => a[1] * h > 0), one = C.filter((a) => a[1] === h)[0]; if (one || (C.length && k2Sum_(C.map((a) => a[1])) === h)) out.push({ x: x, key: r.key, ds: (one ? [one] : C).map((a) => a[0]) });
  }));
  return out;
}
const k2ArrByV_ = (rows) => { const m = new Map(); rows.forEach((r) => { const p = m.get(r.vendor) || { v: r.vendor, vn: r.vn, n: 0 }; p.n++; m.set(r.vendor, p); }); return Array.from(m.values()).sort((a, b) => b.n - a.n); };
// 업체 안내 글(vendorCfg.note)에 이날 입고가 없다고 적혀 있으면 그 대목. '발주 불가'만 적힌 대목은 입고와 상관없음
function k2ArrWarn_(c, d) {
  const md = d.slice(5), two = (a, b) => ("0" + a).slice(-2) + "-" + ("0" + b).slice(-2);
  return c.memo.replace(/\([^)]*\)/g, "").split(/[,;:→]|\.\s/).map((s) => s.trim()).filter((s) => {
    if (!/없음|휴무|안 옴/.test(s) || (/발주/.test(s) && !/입고/.test(s))) return false;
    const re = /(\d{1,2})\/(\d{1,2})(?:\s*[~-]\s*(\d{1,2})\/(\d{1,2}))?/g; let m; while ((m = re.exec(s))) { const a = two(m[1], m[2]), b = m[3] ? two(m[3], m[4]) : a; if (a <= b ? md >= a && md <= b : md >= a || md <= b) return true; } return false;
  })[0] || "";
}

// ---------- 고르기 · 글 ----------
const k2ArrNm_ = (E, d) => (({ "-1": "어제 ", 0: "오늘 ", 1: "내일 ", 2: "모레 " })[k2Diff_(E.today, d)] || "") + k2Md_(d);
const k2ArrTo_ = (E, x) => (x === E.today ? "오늘 " : "") + k2Md_(x) + " " + K2_ARR_CUT + "까지"; // "1/4(월) 14:30까지"
const k2ArrTit_ = (h) => (typeof h === "string" ? h : (h && h.name) || "");
// 말한 업체 이름(줄임말도) → 업체들
function k2ArrVfind_(E, t) { const c = k2ArrVen_(E, t), n = k2N_(t); return !c.none ? [c] : n.length < 2 ? [] : k2ArrVens_(E).filter((x) => [x.v, x.vn].concat(x.mis).some((y) => k2N_(y).indexOf(n) >= 0) || (k2N_(x.vn).length > 1 && n.indexOf(k2N_(x.vn)) === 0)); }
// 말한 품목(품목 · HIT · 이름 · 코드) → 품목들
function k2ArrItems_(E, h) {
  if (h && h.codes) return [h]; if (h && h.obj && h.obj.codes) return [h.obj];
  const s = k2ArrTit_(h).trim(), t = k2N_(s), L = k2Items_(E), same = !t ? [] : L.filter((i) => i.codes.indexOf(s) >= 0 || [i.key, i.name, i.dn].some((x) => k2N_(x) === t)); if (same.length || t.length < 2) return same;
  const part = L.filter((i) => i.names.concat(i.dn).some((x) => k2N_(x).indexOf(t) >= 0)); return part.length || typeof k2Find_ !== "function" ? part : k2Find_(E, s, { kinds: ["item"], max: 5 }).hits.map((x) => x.obj).filter((i) => i && i.codes);
}
// opt { vendor: 업체, names: [품목], loc: 보관 위치, foh: true 홀 · false 주방 } 에 맞는 것만(이름 · HIT · 품목 모두 됨, 여럿 됨). of = 고르기 전 개수, pick = 고른 말
function k2ArrPick_(E, a, opt) {
  const o = opt || {}, vs = [].concat(o.vendor || []).map(k2ArrTit_).filter(Boolean), ns = [].concat(o.names || []).filter(Boolean), loc = String(o.loc || ""); if (!vs.length && !ns.length && !loc && o.foh == null) return a;
  const vc = vs.map((v) => k2ArrVfind_(E, v)), it = ns.map((h) => k2ArrItems_(E, h)), ts = ns.map((h) => k2N_(k2ArrTit_(h))), vAll = [].concat.apply([], vc), iAll = [].concat.apply([], it), codes = new Set([].concat.apply([], iAll.map((i) => i.codes)));
  const hit = (r) => (!vs.length || vAll.some((c) => k2ArrIn_(c, r))) && (!ns.length || codes.has(r.code) || ts.some((t, i) => (!r.key || !it[i].length) && t.length > 1 && [r.dn, r.name, r.mis].some((x) => k2N_(x).indexOf(t) >= 0))) && (!loc || r.loc.indexOf(loc) >= 0) && (o.foh == null || r.foh === !!o.foh);
  const rows = a.rows.filter(hit), miss = a.miss.filter(hit), ven = new Set(vAll.map((c) => c.via || c.v).concat(vs.length ? [] : iAll.map((i) => k2ArrVof_(E, i).v))), in_ = new Set(rows.concat(miss).map((r) => r.code));
  return Object.assign({}, a, { rows: rows, miss: miss, n: rows.length, byV: k2ArrByV_(rows), of: a.n, vc: vAll, its: iAll,
    pick: vs.map((v, i) => (vc[i].length === 1 ? vc[i][0].vn : v)).concat(ns.map((h, i) => (it[i].length === 1 ? it[i][0].dn : k2ArrTit_(h))), loc || [], o.foh == null ? [] : o.foh ? "홀" : "주방").join(" · ") }, k2ArrNotes_(a.ns, hit, (r) => codes.has(r.code) || in_.has(r.code), ven.size ? ven : null));
}
// 품목 한 줄: 온 양을 알면 온 양을 쓰고 시킨 것과 다르면 괄호에
function k2ArrLine_(r) {
  const w = r.mix || k2Q_(r.qty) + (r.ou || r.unit), g = k2Q_(r.got) + r.unit, df = k2Q_(Math.abs((r.got || 0) - r.qty)), st = r.state, bk = r.back ? ["반품 " + k2Q_(r.back) + r.unit] : [];
  const p = st === "안 옴" ? ["안 옴", "시킨 것 " + w] : st === "반품" ? ["반품 " + k2Q_(r.back) + r.unit, r.qty > 0 ? "시킨 것 " + w : "시킨 기록 없음"] : st === "덜 옴" || st === "더 옴" ? [g, "시킨 것 " + w + " · " + df + " " + st] : st === "안 시킨 것" ? [g, "시킨 기록 없음"] : [r.got != null ? g : w];
  const ex = p.slice(1).concat(st === "반품" ? [] : bk); return "- " + r.dn + " " + p[0] + (ex.length ? " (" + ex.join(" · ") + ")" : "");
}
// 묶음별 목록(묶음 머리에 개수, 품목마다 한 줄). by: "vendor" 업체 · "loc" 보관 위치 · "kind" 종류
function k2ArrList_(rows, by) {
  const both = rows.some((r) => r.src === "MIS") && rows.some((r) => r.src !== "MIS"), m = new Map(), ord = by === "loc" ? K2_ARR_LOCS : by === "kind" ? K2_ARR_CATS : null;
  rows.forEach((r) => { const t = by === "loc" ? r.loc : by === "kind" ? r.cat : r.vn, x = both && r.src !== "MIS" ? " · 발주칸(확정 전)" : ""; if (!m.has(t + x)) m.set(t + x, { t: t, x: x, rows: [] }); m.get(t + x).rows.push(r); });
  const L = Array.from(m.values()); if (ord) L.sort((a, b) => ord.indexOf(a.t) - ord.indexOf(b.t) || (a.x < b.x ? -1 : 1));
  return L.map((g) => "**" + g.t + " " + g.rows.length + "개" + g.x + "**\n" + g.rows.map(k2ArrLine_).join("\n")).join("\n");
}
// 고른 업체(품목이면 그 품목의 업체)가 모두 그날 안 오는 것이 분명한가: 그러면 '아직'이 아니라 '없음'
function k2ArrShut_(E, p) { const V = p.vc.length ? p.vc.map((c) => c.via || c.v) : p.its.map((i) => k2ArrVof_(E, i).v), s = k2Sched_(E, p.d); return V.length > 0 && V.every((v) => s.none.some((x) => x.v === v && !x.unk)); }
const k2ArrVn2_ = (byV) => byV.map((x) => x.vn + " " + x.n).join(" · ");
// 글. opt = { by, vendor, names, loc, foh, part: "all"(머리 · 알릴 것 · 목록) | "head"(목록 빼고) | "list"(목록만) }. 목록의 품목 줄 수는 늘 n
//  part 를 안 주면 by 가 있을 때는 목록만(꾸러미가 머리와 알릴 것을 따로 씀), 없을 때는 all
function k2ArrTxt_(E, a, opt) {
  if (!a || !a.ok) return (a && a.why) || ""; const o = opt || {}, part = o.part || (o.by ? "list" : "all"), p = k2ArrPick_(E, a, o), L = [];
  if (part !== "list") {
    if (p.pick && o.vendor && !p.vc.length) return "업체 이름을 못 찾음: " + p.pick;
    const what = p.n ? (p.cmp || p.when === "오늘" ? "입고 " : p.when === "지난" ? "입고 예정이던 것 " : "입고 예정 ") + p.n + "개" : p.when !== "예정" || k2Dow_(p.d) === 0 || (p.pick && k2ArrShut_(E, p)) ? "입고 없음" : "입고로 잡힌 것이 아직 없음";
    L.push(k2ArrNm_(E, p.d) + " " + (p.pick ? p.pick + " " : "") + what + (p.byV.length > 1 ? " · " + k2ArrVn2_(p.byV) : p.n && !p.pick ? " · 모두 " + p.byV[0].vn : "") + (p.pick ? " · 그날 전체 " + p.of + "개" : "") + " (" + p.src + ")");
    if (!p.n && p.pick && p.vc.length) k2ArrVlines_(E, k2Sched_(E, p.d), p.vc).forEach((x) => L.push(x.replace(/^- /, "※ "))); // 업체를 물었는데 없으면 까닭과 다음에 오는 날
    if (!p.n && p.pick && p.its.length) p.its.slice(0, 5).forEach((i) => L.push("※ " + k2ArrItHead_(E, k2ArrIt_(E, i))));
    p.notes.forEach((n) => L.push("※ " + n));
  }
  if (part !== "head" && p.n) L.push(k2ArrList_(p.rows, o.by));
  return L.join("\n");
}

// ---------- 그날 오는 업체 · 안 오는 업체 ----------
// 이미 시킨 것 가운데 오늘부터 들어올 것(지난 이레에 왔어야 하는데 입고현황이 아직 없는 날 것도): [줄 + d: 들어올 날, x: 발주일]
function k2ArrUp_(E) {
  return k2Once_(E, "arrUp", () => {
    const T = E.today, xs = k2ArrDates_(E, "misOrder.").filter((x) => x >= k2Add_(T, -K2_ARR_BACK) && x <= T), ok = (d) => d >= T || (d >= k2Add_(T, -7) && !E.kv.has("misRecv." + d)), out = [], put = (r, d, x, src) => { if (r.qty > 0 && d && ok(d)) out.push(Object.assign(k2ArrRow_(E, r), { d: d, x: x, src: src })); }; k2ArrNeed_(E, xs.map((x) => "misOrder." + x).concat(k2ArrInps_(E)));
    xs.forEach((x) => k2ArrOrd_(E, x).forEach((r) => put(r, r.d || k2ArrDay_(E, r.v || k2ArrRow_(E, r).vendor, x), x, "MIS")));
    k2ArrLack_(E).forEach((x) => k2ArrCell_(E, x).forEach((r) => put(r, r.d, x, "발주칸")));
    return out.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  });
}
const k2ArrUpC_ = (E) => k2Once_(E, "arrUpC", () => { const m = new Map(); k2ArrUp_(E).forEach((r) => { if (!m.has(r.code)) m.set(r.code, []); m.get(r.code).push(r); }); return m; });
// 업체의 줄인가. 소모품 · 세제처럼 분류이기도 한 이름은 다른 업체가 가져오는 그 분류까지 봄
const k2ArrIn_ = (c, r) => r.vendor === c.v || ((!!c.via || K2_ARR_CATS.indexOf(c.v) >= 0) && (r.mv === c.v || r.cat === c.v || r.loc === c.v)), k2ArrMine_ = (c, r) => (c.via ? k2ArrIn_(c, r) : r.vendor === c.v);
// 이미 시킨 것 가운데 f 에 맞는 것을 날마다: [[날짜, 품목 수, 줄들], …]
const k2ArrUpBy_ = (E, f) => { const m = new Map(); k2ArrUp_(E).filter(f).forEach((r) => { const p = m.get(r.d) || new Map(); m.set(r.d, p); p.set(r.code || r.mis, r); }); return Array.from(m).map((x) => [x[0], x[1].size, Array.from(x[1].values())]); };
// 업체가 실제로 온 가장 늦은 세 날 [[날짜, 품목 수], …](입고현황). 품목마다 최근 3번만 남겨 두어도 가장 늦은 세 날의 개수는 빠지지 않는다
function k2ArrGotV_(E, c) {
  const R = k2ArrRec_(E), t = {}; Object.keys(R.got).forEach((k) => { const h = R.code[k]; if (k2ArrMine_(c, k2ArrRow_(E, { code: k, v: h && h[0] >= 0 ? R.vs[h[0]] : "" }))) R.got[k].forEach((g) => { t[g[0]] = (t[g[0]] || 0) + 1; }); });
  return Object.keys(t).sort().reverse().slice(0, 3).map((d) => [d, t[d]]);
}
// "오늘 12/31(목) 22개 · 1/2(토) 2개(이름 양, 이름 양)": 셋까지는 이름, 여러 업체가 섞이면 업체별 개수
const k2ArrUpTxt_ = (E, up) => up.map((u) => { const L = u[2] || [], v = k2ArrByV_(L); return (u[0] === E.today ? "오늘 " : "") + k2Md_(u[0]) + " " + u[1] + "개" + (!L.length ? "" : L.length <= 3 ? "(" + L.map((r) => r.dn + " " + k2Q_(r.qty) + r.unit).join(", ") + ")" : v.length > 1 ? "(" + k2ArrVn2_(v) + ")" : ""); }).join(" · ");
// { ok, d, come:[{ v, vn, n: 지금까지 잡힌 개수, orders:[발주일], open: 아직 시킬 수 있는 발주일("" = 끝남) }],
//   none:[{ v, vn, why, nextOrder, nextDeliv, after: 그다음 발주분 입고일, up:[[날짜, 개수]] 이미 시킨 것, unk: 주문현황을 못 받아 모르면 true }] }
function k2Sched_(E, d) {
  return k2Once_(E, "sched|" + d, () => {
    const a = k2Arr_(E, d); if (!a.ok) return { ok: false, why: a.why, d: d, come: [], none: [] }; const come = [], none = [], T = E.today;
    k2ArrVens_(E).filter((c) => !c.via).forEach((c) => {
      const f = k2ArrFeed_(E, c.v, d), mine = a.rows.filter((r) => r.vendor === c.v), open = d > T ? f.ok.filter((x) => k2ArrOpen_(E, x)) : [];
      if (mine.length || (open.length && !c.only)) { come.push({ v: c.v, vn: c.vn, n: mine.length, orders: Array.from(new Set([].concat.apply([], mine.map((r) => r.ord)).concat(mine.length ? [] : open))).sort(), open: open[open.length - 1] || "" }); return; }
      if (c.only) return; // MIS 에만 있는 업체는 가끔 시키는 곳이라 '안 온다'고 적지 않음
      const nx = k2ArrNext_(E, c.v), lost = a.cmp ? [] : f.ok.filter((x) => k2ArrMiss_(E, x)), md = (L) => L.map(k2Md_).join(" · ");
      none.push({ v: c.v, vn: c.vn, unk: lost.length > 0, why: k2Dow_(d) === 0 ? "일요일은 입고 없음" : lost.length ? (lost.indexOf(T) >= 0 ? "오늘 " : "") + md(lost) + " 주문현황을 " + (lost.indexOf(T) >= 0 ? "아직 " : "") + "못 받음 · 앱 발주칸에는 없음" : f.ok.length ? md(f.ok) + "에 시킨 것 없음" : f.off.length ? md(f.off) + " 발주 휴무" : "오는 요일이 아님(" + k2ArrMapTxt_(c) + ")",
        nextOrder: nx ? nx.order : "", nextDeliv: nx ? nx.deliv : "", after: nx ? nx.after : "", up: k2ArrUpBy_(E, (r) => r.vendor === c.v && r.d >= T && r.d !== d) });
    });
    come.sort((x, y) => y.n - x.n); return { ok: true, d: d, come: come, none: none };
  });
}
const k2ArrMapTxt_ = (c) => k2ArrMap_(c).map((m) => K2_W[m.w] + "→" + K2_W[m.to]).join(" · "); // 발주 요일 → 오는 요일: "월→수 · 목→월"
const k2ArrNew_ = (E, nx) => (nx && nx.order ? "새로 시키면 " + k2ArrTo_(E, nx.order) + " → " + k2Md_(nx.deliv) + " 입고" : "");
const k2ArrNone_ = (E, x, past) => "- " + [x.vn + (x.unk ? " 모름" : " 안 옴"), x.why, x.up.length ? "이미 시킨 것은 " + k2ArrUpTxt_(E, x.up) : "", past ? "" : k2ArrNew_(E, { order: x.nextOrder, deliv: x.nextDeliv })].filter(Boolean).join(" · ");
const k2ArrCome_ = (E, x) => "- " + x.vn + (x.n ? " 옴 · " + x.n + "개(" + x.orders.map(k2Md_).join(" · ") + " 발주분)" + (x.open ? " · " + k2ArrTo_(E, x.open) + " 더 시킬 수 있음" : "") : " 올 수 있음 · " + (x.open === E.today ? "앱 발주칸에는 아직 없음" : "아직 시킨 것 없음") + " · " + k2ArrTo_(E, x.open) + " 시키면 이날 옴");
const k2ArrVlines_ = (E, s, vc) => { const hit = (x) => !vc || vc.some((c) => c.v === x.v || c.via === x.v); return s.come.filter(hit).map((x) => k2ArrCome_(E, x)).concat(s.none.filter(hit).map((x) => k2ArrNone_(E, x, s.d < E.today))); };
function k2SchedTxt_(E, s, opt) {
  if (!s || !s.ok) return (s && s.why) || ""; const v = opt && opt.vendor ? k2ArrTit_(opt.vendor) : "", vc = v ? k2ArrVfind_(E, v) : null; if (vc && !vc.length) return "업체 이름을 못 찾음: " + v;
  return [k2ArrNm_(E, s.d) + (v ? "" : " 오는 업체 " + s.come.length + "곳 · 안 오는 업체 " + s.none.length + "곳")].concat(k2ArrVlines_(E, s, vc)).join("\n");
}
// 업체별 발주 요일 · 입고 요일 · 휴무 · 다음 발주일. opt.vendor 로 한 곳만
function k2CalTxt_(E, cal, opt) {
  const v = opt && opt.vendor ? k2ArrTit_(opt.vendor) : "", vf = v ? k2ArrVfind_(E, v).map((c) => c.v) : null; if (vf && !vf.length) return "업체 이름을 못 찾음: " + v;
  return ["업체별 발주 요일 → 입고 요일 (발주 마감 " + K2_ARR_CUT + " · 일요일은 발주도 입고도 없음)"].concat((cal || k2Cal_(E)).filter((c) => !vf || vf.indexOf(c.v) >= 0).map((c) => {
    if (c.via) return "- " + c.vn + " · " + k2Vn_(c.via) + " 주문에 함께 들어옴";
    const nx = k2ArrNext_(E, c.v), off = c.off.filter((x) => x >= E.today), df = c.real.filter((m) => m.n && m.to !== m.rule);
    return "- " + [c.vn, c.days ? c.days.map((w) => K2_W[w]).join("·") + " 발주" : "매일 발주", c.real.map((m) => K2_W[m.w] + "→" + K2_W[m.to]).join(" ") + (df.length ? "(" + df.map((m) => K2_W[m.w]).join("·") + " 발주분은 MIS 기록대로 · 앱 규칙은 " + df.map((m) => K2_W[m.w] + "→" + K2_W[m.rule]).join(" ") + ")" : ""), off.length ? "발주 휴무 " + off.map(k2Md_).join(" · ") : "", nx ? "다음 발주 " + k2ArrTo_(E, nx.order) + " → " + k2Md_(nx.deliv) + " 입고" : "", c.memo ? "안내: " + c.memo : ""].filter(Boolean).join(" · ");
  })).join("\n");
}

// ---------- 그날 안 오는 것 ----------
// 품목 하나: { key, name, dn, vendor, vn, unit, n4: 4주 발주 횟수, up:[{ d, q, unit, src, x }] 이미 시킨 것, due: 왔어야 하는데 입고현황이 아직 없는 것, last:[{ d, q, unit, how:"입고"|"매장 이동" }] 최근 받은 것 3번, next: 새로 시키면, lost: 앱 발주칸에는 있는데 MIS 에 없는 것 [{ x, d, q, unit }], sh: 폰이 셈한 처음 모자라는 날 }
function k2ArrIt_(E, it) {
  const R = k2ArrRec_(E), c = k2ArrVof_(E, it), a = k2ArrApp_(E).get(it.name), day = (f) => { const m = new Map(); it.codes.forEach((c2) => (k2ArrUpC_(E).get(c2) || []).forEach((r) => { if (!f(r.d)) return; const k = r.d + r.src, p = m.get(k); if (p) p.q += r.qty; else m.set(k, { d: r.d, q: r.qty, unit: r.unit, src: r.src, x: r.x }); })); return Array.from(m.values()).sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : 0)); };
  const rec = (o, how) => { const m = new Map(); it.codes.forEach((k) => (o[k] || []).forEach((g) => { const p = m.get(g[0]); if (p) p.q += g[1]; else m.set(g[0], { d: g[0], q: g[1], unit: g[2] || k2ArrUnit_(E, it), how: how }); })); return Array.from(m.values()); };
  return { key: it.key, name: it.name, dn: it.dn, vendor: c.v, vn: c.vn, unit: k2ArrUnit_(E, it), n4: k2Sum_(it.codes.map((k) => (R.code[k] || [0, 0, 0])[2])), up: day((d) => d >= E.today), due: day((d) => d < E.today), last: rec(R.got, "입고").concat(rec(R.xf, "매장 이동")).sort((x, y) => (x.d < y.d ? 1 : x.d > y.d ? -1 : 0)).slice(0, 3), next: k2ArrNext_(E, c.v), lost: k2ArrLost_(E).filter((r) => it.codes.indexOf(r.code) >= 0).map((r) => ({ x: r.x, d: r.d, q: r.qty, unit: r.unit })), sh: (a && a.sh) || "" };
}
// { ok, d, when, n: 그날 오는 개수, byV, src, at, miss, come:[{ …k2Sched_ come, items: 요즘 시키는데 이날 안 오는 품목, rare: 4주 넘게 안 시킨 품목 }], none:[{ …k2Sched_ none, items, rare }], notes }
//  아직 하나도 안 시켰고 발주할 날이 남은 업체는 품목을 늘어놓지 않는다(items 없음)
function k2NotArr_(E, d, opt) {
  const a = k2Arr_(E, d), o = opt || {}; if (!a.ok) return a; const s = k2Sched_(E, d), have = new Set(a.rows.map((r) => r.key).filter(Boolean)), by = new Map(), vc = o.vendor ? k2ArrVfind_(E, k2ArrTit_(o.vendor)) : null; if (vc && !vc.length) return { ok: false, why: "업체 이름을 못 찾음: " + k2ArrTit_(o.vendor) };
  const mine = (it) => { const v = k2ArrVof_(E, it).v, p = k2ArrPut_(E, it, it.name, v), r = { vendor: v, mv: it.vendor, loc: p[0], cat: p[1] }; return vc.some((c) => k2ArrIn_(c, r)); };
  k2Items_(E).forEach((it) => { if (it.hid || have.has(it.key) || /사용중단|단종|사입/.test(it.name) || (vc && !mine(it))) return; const r = k2ArrIt_(E, it); if (!by.has(r.vendor)) by.set(r.vendor, []); by.get(r.vendor).push(r); });
  by.forEach((L) => { const i = new Map(L.map((r, k) => [r, k])); L.sort((x, y) => (x.sh || "9") < (y.sh || "9") ? -1 : (x.sh || "9") > (y.sh || "9") ? 1 : y.n4 - x.n4 || i.get(x) - i.get(y)); });
  const hit = (x) => !vc || by.has(x.v) || vc.some((c) => c.v === x.v || c.via === x.v), of = (x, f) => (by.get(x.v) || []).filter(f);
  return { ok: true, d: d, when: a.when, n: a.n, byV: a.byV, src: a.src, at: a.at, cmp: a.cmp, miss: a.miss, notes: vc ? k2ArrPick_(E, a, { vendor: o.vendor }).notes : a.notes, one: vc ? vc.map((c) => c.vn).join(" · ") : "",
    come: s.come.filter(hit).map((x) => Object.assign({}, x, x.n ? { items: of(x, (r) => r.n4 > 0), rare: of(x, (r) => !(r.n4 > 0)) } : {})), none: s.none.filter(hit).map((x) => Object.assign({}, x, { items: of(x, (r) => r.n4 > 0), rare: of(x, (r) => !(r.n4 > 0)) })) };
}
const k2ArrSh_ = (r) => (r.sh ? k2Md_(r.sh) + "부터 모자랄 수 있음" : ""), k2ArrNms_ = (L, f) => L.map((i) => (i.dn.indexOf(",") < 0 ? i.dn : "'" + i.dn + "'") + (f && f(i) ? "(" + f(i) + ")" : "")).join(", "); // 이름에 쉼표가 든 품목은 따옴표로 묶어 개수가 헷갈리지 않게
function k2NotArrTxt_(E, r) {
  if (!r || !r.ok) return (r && r.why) || ""; const L = [], past = r.when === "지난", names = (a) => k2ArrNms_(a, k2ArrSh_), ups = (i) => i.up.map((u) => (u.d === E.today ? "오늘 " : "") + k2Md_(u.d) + " " + k2Q_(u.q) + u.unit).join(" · ");
  L.push(k2ArrNm_(E, r.d) + (r.one ? " " + r.one : "") + (past ? " 안 들어온 것 · 그날 들어온 것은 모두 " : " 안 들어오는 것 · 그날 들어오는 것은 모두 ") + r.n + "개" + (r.byV.length ? "(" + k2ArrVn2_(r.byV) + ")" : "") + " (" + r.src + ")"); r.notes.forEach((n) => L.push("※ " + n));
  if (r.none.length) { L.push("**업체째로 안 오는 곳 " + r.none.length + "곳**"); r.none.forEach((x) => { L.push(k2ArrNone_(E, x, past)); if (x.items.length && k2Dow_(r.d) !== 0) L.push("  요즘 시키는 품목 " + x.items.length + "개" + (x.rare.length ? "(4주 넘게 안 시킨 " + x.rare.length + "개는 뺌)" : "") + ": " + names(x.items)); }); }
  r.come.forEach((x) => {
    if (x.items && !x.items.length && !x.rare.length) return; if (!x.items) { L.push("**" + x.vn + " · 아직 발주 전**"); L.push("- " + k2ArrTo_(E, x.open) + " 시키면 이날 옴"); return; }
    const nx = k2ArrNext_(E, x.v), c = k2ArrFeed_(E, x.v, r.d).ok, soft = !r.cmp && c.some((y) => k2ArrMiss_(E, y));
    L.push("**" + x.vn + "에서 " + (x.open ? "아직 " : "") + (soft ? "앱 발주칸에 없는 것 " : "안 시킨 것 ") + x.items.length + "개** (" + x.n + "개는 옴 · " + (x.open ? k2ArrTo_(E, x.open) + " 시키면 이날 옴" : "이날 것은 " + (c.length ? c.map(k2Md_).join(" · ") + " 발주로 " : "") + "끝남" + (past || !nx ? "" : " · " + k2ArrNew_(E, nx))) + ")");
    if (past) { if (x.items.length) L.push("- " + names(x.items)); return; }
    const risk = x.items.filter((i) => i.sh), other = x.items.filter((i) => !i.sh && i.up.length), rest = x.items.filter((i) => !i.sh && !i.up.length); // 모자랄 수 있는 것은 한 줄씩, 나머지는 묶어서
    risk.forEach((i) => L.push("- " + [i.dn, k2ArrSh_(i), i.up.length ? "이미 시킨 것이 " + ups(i) + " 옴" : "시켜 둔 것 없음", i.last.length ? "마지막 입고 " + k2Md_(i.last[0].d) + " " + k2Q_(i.last[0].q) + i.last[0].unit : ""].filter(Boolean).join(" · ")));
    if (other.length) L.push("- 다른 날 들어오는 것 " + other.length + "개: " + k2ArrNms_(other, ups)); if (rest.length) L.push("- 시켜 둔 것 없음 " + rest.length + "개: " + k2ArrNms_(rest));
    if (x.rare.length) L.push("- 4주 넘게 안 시킨 것 " + x.rare.length + "개: " + names(x.rare));
  });
  if (!L.some((t) => t.charAt(0) === "*")) L.push("※ 안 들어오는 것으로 잡힌 품목이 없음"); return L.join("\n");
}

// ---------- 언제 오나 ----------
// x = 품목(이름 · HIT · 품목, 여럿 됨) 또는 업체. opt.d = 물은 날(그날 오는지 먼저 적음)
// 품목 { ok, kind:"item", rows:[k2ArrIt_ 모양 …], d, at } · 업체 { ok, kind:"vendor", rows:[{ v, vn, via: 실려 오는 업체, up:[[날짜, 개수, 줄들]], due: 왔어야 하는데 입고현황이 아직 없는 것, etc: 같은 분류인데 다른 업체가 가져오는 것, last:[[날짜, 개수]], next, cal: k2Cal_ 줄 }], d, at } · 둘 다 soft: 오늘 주문현황을 아직 못 받았으면 그 말("" = 받았거나 상관없음)
function k2ItemArr_(E, x, opt) { const r = k2ArrItem0_(E, x, opt); if (r.ok && r.soft == null) r.soft = r.rows.some((y) => !(y.cal === null && y.next === null) && k2ArrCan_(E, y.via || y.v || y.vendor, E.today)) ? k2ArrSoft_(E) : ""; return r; }
function k2ArrItem0_(E, x, opt) {
  const L = [].concat(x || []).filter(Boolean), d = opt && k2ArrOk_(opt.d) ? opt.d : ""; if (!L.length) return { ok: false, why: "어느 품목 · 업체인지 모름" };
  const od = k2ArrDates_(E, "misOrder."); if (!od.length) return { ok: false, why: "MIS 주문현황이 시트에 없음" }; k2ArrUp_(E); const at = k2At_(k2Obj_(E, "misOrder." + od.filter((y) => y <= E.today).slice(-1)[0]).at);
  const isV = (h) => (h && h.kind ? h.kind === "vendor" : !(h && h.codes) && !k2ArrVen_(E, k2ArrTit_(h)).none), vs = [].concat.apply([], L.filter(isV).map((h) => k2ArrVfind_(E, k2ArrTit_(h))));
  if (vs.length) return { ok: true, kind: "vendor", d: d, at: at, rows: Array.from(new Set(vs)).map((c) => ({ v: c.v, vn: c.vn, via: c.via, up: k2ArrUpBy_(E, (r) => k2ArrMine_(c, r) && r.d >= E.today), due: k2ArrUpBy_(E, (r) => k2ArrMine_(c, r) && r.d < E.today), etc: k2ArrUpBy_(E, (r) => !k2ArrMine_(c, r) && k2ArrIn_(c, r) && r.d >= E.today), last: k2ArrGotV_(E, c), next: c.only ? null : k2ArrNext_(E, c.via || c.v), cal: k2Cal_(E).filter((y) => y.v === (c.via || c.v))[0] || null })) };
  const its = Array.from(new Set([].concat.apply([], L.map((h) => k2ArrItems_(E, h))))); if (its.length) return { ok: true, kind: "item", d: d, at: at, rows: its.slice(0, 12).map((i) => k2ArrIt_(E, i)), more: its.slice(12).map((i) => i.dn) };
  const v2 = [].concat.apply([], L.map((h) => k2ArrVfind_(E, k2ArrTit_(h)))); return v2.length ? k2ItemArr_(E, v2.map((c) => c.v), opt) : { ok: false, why: "품목표에 없는 이름: " + L.map(k2ArrTit_).join(", ") };
}
const k2ArrU_ = (E, u) => k2ArrNm_(E, u.d) + " " + k2Q_(u.q) + u.unit + (u.src === "MIS" ? "(" + k2Md_(u.x) + " 발주)" : "(" + (u.x === E.today ? "오늘" : k2Md_(u.x)) + " 앱 발주칸 · MIS 확정 전)");
// 품목 결론 한 줄: "달빛등심270g · 한빛물류 · 오늘 3/10(수) 10EA(3/8(월) 발주) · 다음 입고 3/12(금) 5EA(3/10(수) 발주)"
function k2ArrItHead_(E, r) {
  const now = r.up.filter((u) => u.d === E.today), nx = r.up.filter((u) => u.d > E.today)[0];
  return [r.dn, r.vn].concat(now.length ? now.map((u) => k2ArrU_(E, u)).join(" + ") : [], nx ? "다음 입고 " + k2ArrU_(E, nx) : (now.length ? "그 뒤로 시켜 둔 것 없음" : "지금 시켜 둔 것 없음"), nx || !r.next ? [] : k2ArrNew_(E, r.next)).join(" · ");
}
function k2ItemArrTxt_(E, r) {
  if (!r || !r.ok) return (r && r.why) || ""; const L = [], nx = (n) => (n ? "- " + k2ArrNew_(E, n) + (n.after ? " · 그다음 발주분은 " + k2Md_(n.after) + " 입고" : "") : "- 열흘 안에 발주할 수 있는 날이 없음");
  const a = r.d ? k2Arr_(E, r.d) : null; if (a && !a.ok) L.push(a.why);
  if (r.kind === "vendor") r.rows.forEach((x) => {
    const c = k2ArrVen_(E, x.via || x.v), off = c.off.filter((y) => y >= E.today); if (a && a.ok) L.push(k2ArrTxt_(E, a, { vendor: x.v, part: "head" }));
    L.push(x.vn + (x.via ? " · 주로 " + c.vn + " 주문에 함께 들어옴" : "") + " · " + (x.up.length ? "이미 시킨 것 " + k2ArrUpTxt_(E, x.up) : "지금 시켜 둔 것 없음"), c.only ? "- 앱 발주 품목에 없는 업체라 발주 요일은 모름" : nx(x.next)); if (x.due.length) L.push("- 왔어야 하는데 입고현황을 아직 못 받은 것: " + k2ArrUpTxt_(E, x.due));
    if (!c.only) L.push("- 발주 요일 → 입고 요일: " + k2ArrMapTxt_(c) + (off.length ? " · 발주 휴무 " + off.map(k2Md_).join(" · ") : "")); if (x.etc.length) L.push("- 다른 업체로 오는 " + x.vn + " 품목: " + k2ArrUpTxt_(E, x.etc)); if (x.last.length) L.push("- 최근 온 날(입고현황): " + k2ArrUpTxt_(E, x.last)); if (c.memo) L.push("- 안내: " + c.memo);
  });
  else r.rows.forEach((x) => {
    if (a && a.ok) { const on = a.rows.concat(a.miss).filter((y) => y.key === x.key); L.push(k2ArrNm_(E, r.d) + " " + (on.length ? on.map((y) => k2ArrLine_(y).slice(2)).join(" · ") + (r.d < E.today ? "" : " 들어옴") : x.dn + " 입고 없음")); }
    const ft = x.up.filter((u) => u.d > E.today); L.push(k2ArrItHead_(E, x)); if (ft.length > 1) L.push("- 그다음: " + ft.slice(1).map((u) => k2ArrU_(E, u)).join(" · ")); if (x.due.length) L.push("- 왔어야 하는데 입고현황을 아직 못 받은 것: " + x.due.map((u) => k2ArrU_(E, u)).join(" · "));
    L.push(x.last.length ? "- 최근 받은 것: " + x.last.map((g) => k2Md_(g.d) + " " + k2Q_(g.q) + g.unit + (g.how === "입고" ? "" : "(" + g.how + ")")).join(" · ") : "- 최근 받은 기록 없음"); if (ft.length || !x.next) L.push(nx(x.next)); else if (x.next.after) L.push("- 그다음 발주분은 " + k2Md_(x.next.after) + " 입고"); if (x.lost.length) L.push("- 앱 발주칸에는 있는데 MIS 주문현황에 없는 것: " + x.lost.map((u) => (u.x === E.today ? "오늘 " : "") + k2Md_(u.x) + " " + k2Q_(u.q) + u.unit).join(" · ") + "(안 들어올 수 있음)"); if (x.sh) L.push("- 폰 예상으로는 " + k2ArrSh_(x));
  });
  if (r.more && r.more.length) L.push("(이름이 맞는 품목이 더 있음: " + r.more.join(", ") + ")");
  if (r.soft) L.push("※ " + r.soft); return L.join("\n");
}

// ---------- 그날 시킨 것 · 시킨 것과 온 것의 차이 · 재고에 안 넣은 입고 ----------
// 시킨 줄들이 들어오는 날마다: [{ d, n, st: "예정"|"오늘"|"모름"(입고현황을 아직 못 받음)|"왔음"|"다름", df:[시킨 것과 다르게 온 줄] }]
function k2ArrDue_(E, L) {
  return Array.from(new Set(L.map((r) => r.to))).sort().map((to) => {
    const R = L.filter((r) => r.to === to), a = to && to < E.today ? k2Arr_(E, to) : null, o = { d: to, n: R.length, st: !to ? "모름" : to > E.today ? "예정" : to === E.today ? "오늘" : "모름", df: [] }; if (!a || !a.ok || !a.cmp || a.live) return o;
    const m = new Map(a.rows.concat(a.miss).map((p) => [p.code || p.mis, p]));
    o.df = R.map((r) => { const p = m.get(r.code || r.mis), g = (p && p.got) || 0; if (p && (p.ord.length > 1 || p.back)) return p.state === "왔음" ? null : p; return Math.abs(g - r.qty) < 1e-6 ? null : Object.assign({}, r, { got: g, state: g <= 0 ? "안 옴" : g < r.qty ? "덜 옴" : "더 옴" }); }).filter(Boolean); // 두 발주일 것이 같은 날 오거나 돌려보낸 것이 있으면 그날 입고 줄 그대로
    o.st = o.df.length ? "다름" : "왔음"; return o;
  });
}
const k2ArrDueTxt_ = (E, due) => due.map((u) => (u.d ? k2ArrNm_(E, u.d) : "입고일 모름") + " " + u.n + "개" + ({ "예정": " 들어올 예정(아직 안 옴)", "오늘": " 들어오는 날(실제로 왔는지는 다음 날 아침 입고현황에서 확인됨)", "왔음": " 그대로 옴" }[u.st] || (u.st === "다름" ? " 가운데 " + (u.n - u.df.length) + "개 그대로 옴 · 다른 것 " + u.df.length + "개: " + u.df.map((r) => k2ArrLine_(r).slice(2)).join(", ") : u.d ? " 들어올 날이었음(입고현황을 아직 못 받아 왔는지 모름)" : ""))).join(" / ");
// { ok, d: 발주일, n, rows:[줄 + to: 들어올 날, cell: 앱 발주칸 값(MIS 와 다를 때)], byV, src, at, fin: 주문현황이 최종이면 true, lost: 발주칸에는 있는데 MIS 에 없는 것, due: k2ArrDue_, notes }
function k2Ordered_(E, x) {
  const T = E.today, key = "misOrder." + x; if (!k2ArrOk_(x)) return { ok: false, why: "날짜를 못 읽음: " + String(x || "빈칸").slice(0, 20) };
  k2ArrNeed_(E, [key, "input." + x].concat([].concat.apply([], [1, 2, 3, 4].map((k) => k2Add_(x, k)).filter((d) => d < T && E.kv.has("misRecv." + d)).map((d) => k2ArrKeys_(E, d))))); const has = Array.isArray(k2Obj_(E, key).rows), fin = k2ArrFin_(E, x), cells = k2ArrCell_(E, x), inp = k2Obj_(E, "input." + x), by = new Map(), notes = [], sun = k2Dow_(x) === 0;
  if (!has && !cells.length && x < T && !sun) return { ok: false, why: k2Md_(x) + " 주문현황이 시트에 없음" };
  const row = (r) => { const p = k2ArrRow_(E, r); return Object.assign(p, { ord: [x], to: r.d || k2ArrDay_(E, p.vendor, x) }); };
  k2ArrOrd_(E, x).forEach((r) => { const id = (r.code || r.name) + "|" + r.d, p = by.get(id); if (p) p.qty += r.qty; else by.set(id, row(r)); }); const rows = Array.from(by.values()).filter((r) => r.qty > 0);
  rows.forEach((r) => { const o = r.key ? k2V_(k2ArrObj_(inp[r.key] || inp[r.name]).o) : NaN, all = k2Sum_(rows.filter((y) => y.key === r.key).map((y) => y.qty)); if (o > 0 && Math.abs(o - all) > 1e-6) r.cell = o; });
  const wait = fin ? [] : cells.map((r) => Object.assign(row(r), { src: "발주칸", gw: r.gw, to: r.d }, r.o && r.o !== r.qty ? { cell: r.o } : {})), lost = fin ? cells.map(row) : [], all = rows.concat(wait), df = all.filter((r) => r.cell).length, at = k2At_(k2Obj_(E, key).at), due = k2ArrDue_(E, all);
  if (all.length) notes.push("들어오는 날: " + k2ArrDueTxt_(E, due));
  if (wait.length) notes.push((rows.length ? wait.length + "개는 " : "") + "앱 발주칸에 넣은 것 · " + (x < T ? "그날 마감 뒤 주문현황을 못 받아 실제로 시킨 것과 다를 수 있음(" : "MIS 확정 전(") + k2ArrGw_(E, x) + ")"); if (x === T && k2ArrOpen_(E, x) && !sun) notes.push(K2_ARR_CUT + "까지 더 시킬 수 있음"); if (!all.length) notes.push(sun ? "일요일은 발주가 없는 날" : x < T ? "그날 시킨 것 없음" : "아직 시킨 것 없음");
  if (df) notes.push("앱 발주칸과 수량이 다른 것 " + df + "개(MIS 수량으로 적음)"); if (lost.length) notes.push("앱 발주칸에는 있는데 MIS 에 없는 것 " + lost.length + "개: " + lost.map((r) => r.dn + " " + k2Q_(r.qty) + r.unit).join(", "));
  return { ok: true, d: x, n: all.length, rows: all, byV: k2ArrByV_(all), src: rows.length || has ? "MIS 주문현황" + (at ? " " + k2When_(E, at) + " 수집" : "") + (wait.length ? " + 앱 발주칸" : "") : "앱 발주칸", at: at, fin: fin, lost: lost, due: due, notes: notes };
}
// opt.part: "all" | "head" | "list". 안 주면 목록만(꾸러미가 머리와 알릴 것을 따로 씀)
function k2OrderedTxt_(E, r, opt) {
  if (!r || !r.ok) return (r && r.why) || ""; const part = (opt && opt.part) || "list", L = [], m = new Map(); if (part !== "list") { L.push(k2ArrNm_(E, r.d) + "에 시킨 것 " + r.n + "개" + (r.byV.length ? " · " + k2ArrVn2_(r.byV) : "") + " (" + r.src + ")"); r.notes.forEach((n) => L.push("※ " + n)); }
  if (part !== "head") { r.byV.forEach((v) => r.rows.filter((y) => y.vendor === v.v).forEach((y) => { const k = y.vn + "|" + y.to; if (!m.has(k)) m.set(k, []); m.get(k).push(y); })); m.forEach((a, k) => { const to = k.split("|")[1]; L.push("**" + a[0].vn + " " + a.length + "개 · " + (to ? k2Md_(to) + " 입고" : "발주를 안 받는 날이라 입고일 모름") + "**"); a.forEach((y) => L.push(k2ArrLine_(y) + (y.cell ? " (앱 발주칸은 " + k2Q_(y.cell) + y.unit + ")" : ""))); }); }
  return L.join("\n");
}
// 그날 들어온 것을 시킨 것과 견줌(날짜를 안 주면 입고현황이 있는 마지막 날). { ok, d, n: 다른 것 수, same: 그대로 온 것 수, rows:[줄 + later: 그 뒤에 받은 것 [[날짜, 양]]], src, at }
function k2OrdDiff_(E, d0) {
  const last = k2ArrDates_(E, "misRecv.").filter((x) => x < E.today).slice(-1)[0] || "", d = d0 || last, a = k2Arr_(E, d); if (!a.ok) return a;
  if (!a.cmp) { const b = last && last !== d ? k2OrdDiff_(E, last) : null; return { ok: false, why: k2Md_(d) + (d >= E.today ? " 입고는 다음 날 아침에 확인됨" : " 입고현황을 아직 못 받아 시킨 것과 못 견줌") + (b && b.ok ? " · 마지막으로 견줄 수 있는 " + k2Md_(last) + "은 " + (b.n ? "다른 것 " + b.n + "개(" + b.rows.map((r) => k2ArrLine_(r).slice(2)).join(", ") + ")" : "시킨 " + b.same + "개가 그대로 옴") : "") }; }
  const R = k2ArrRec_(E), rows = a.miss.concat(a.rows.filter((r) => /덜 옴|더 옴|안 시킨 것/.test(r.state))).map((r) => Object.assign({}, r, { later: (R.got[r.code] || []).filter((g) => g[0] > d && g[0] <= k2Add_(d, 5)).reverse() }));
  return { ok: true, d: d, n: rows.length, same: a.rows.filter((r) => r.state === "왔음").length, unk: a.rows.filter((r) => /모름/.test(r.state)).length, wait: a.rows.filter((r) => !r.state).length, rows: rows, src: a.src, at: a.at };
}
function k2OrdDiffTxt_(E, r) {
  if (!r || !r.ok) return (r && r.why) || "";
  const c = [r.n ? "다른 것 " + r.n + "개" : r.same ? "다른 것 없음" : r.unk || r.wait ? "" : "그날 들어온 것 없음", r.same ? "그대로 온 것 " + r.same + "개" : "", r.unk ? "그 발주일의 주문현황이 없어 못 견준 것 " + r.unk + "개" : "", r.wait ? "아직 입고현황에 안 잡힌 것 " + r.wait + "개" : ""].filter(Boolean).join(" · ");
  return [k2ArrNm_(E, r.d) + " 시킨 것과 온 것 · " + c + " (" + r.src + ")"].concat(r.rows.map((x) => k2ArrLine_(x) + (x.later.length ? " · 그 뒤 받은 것 " + x.later.map((g) => k2Md_(g[0]) + " " + k2Q_(g[1]) + x.unit).join(" · ") : ""))).join("\n");
}
// 오늘 입고 가운데 재고에 아직 안 더한 것(폰 화면 값). of 폰이 아는 오늘 입고 · mis MIS 목록의 개수(앱 품목표에 없는 것이 있으면 다름) · est = 입고는 예상 재고에 더해져 있지만 오늘 직접 세지는 않은 것
function k2Unset_(E, d) {
  const p = E.app; if (!p || !Array.isArray(p.items)) return { ok: false, why: "앱 자료 없음(폰에서 물어야 재고에 넣었는지 알 수 있음)" }; if (d && p.day && d !== p.day) return { ok: false, why: "재고에 넣었는지는 오늘(" + k2Md_(p.day) + ") 입고만 알 수 있음" }; if (p.pre) return { ok: false, why: "사전발주 화면이라 오늘 입고가 재고에 들어갔는지 모름" };
  const all = p.items.filter((i) => i && k2V_(i.at) > 0).map((i) => ({ code: String(i.c || ""), name: i.n, dn: i.dn || i.n, vendor: i.v || "", qty: k2V_(i.at), unit: i.su || i.ou || "", in: !!i.ain, cnt: i.sk === "cnt" })), rows = all.filter((r) => !r.in), a = k2Arr_(E, p.day || E.today), mis = a.ok ? a.n : null;
  if (!all.length && mis) return { ok: false, why: "폰 자료에 오늘 입고가 안 담겨 있어 재고에 넣었는지 모름(MIS 로는 오늘 입고 " + mis + "개)" };
  return { ok: true, d: p.day || E.today, n: rows.length, of: all.length, mis: mis, rows: rows, est: all.filter((r) => r.in && !r.cnt), src: "폰 화면" + (p.hm ? " " + p.hm : "") };
}
function k2UnsetTxt_(E, r) {
  if (!r || !r.ok) return (r && r.why) || ""; const q = (x) => x.dn + " " + k2Q_(x.qty) + x.unit;
  return ["오늘 입고 " + r.of + "개 가운데 재고에 아직 안 더한 것 " + r.n + "개 (" + r.src + (r.mis != null && r.mis !== r.of ? " · MIS 입고 목록은 " + r.mis + "개" : "") + ")"].concat(r.rows.map((x) => "- " + q(x)), r.est.length ? ["- 입고는 예상 재고에 더해져 있고 오늘 직접 세지는 않은 것 " + r.est.length + "개: " + r.est.map(q).join(", ")] : []).join("\n");
}
