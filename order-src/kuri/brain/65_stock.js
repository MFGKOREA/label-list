// ---- 쿠리 두뇌 · 재고 · 모자람 · 발주 점검 (폰이 보낸 계산 값 E.app + 시트 기록) ----
// 앱과 같은 뜻으로 읽는다: du[k] = 그날 하루에 쓸 양, am[k] = 그날 아침 예상 재고(이미 시킨 입고까지 · 오늘 넣을 발주는 뺌), k = 폰이 계산한 날(app.day)부터 며칠째.
// 오늘은 남은 시간만큼만 뺀다(센 시각부터). 이번 발주는 입고일(해동 품목은 해동이 끝난 날)부터 쓸 수 있으니 그 전에 바닥나는 것은 발주로 못 막는다.
const K2_STK = { open: 10.5, close: 20.5, cut: 14.5, tol: 0.05 + 1e-9 }; // 영업 시작 · 끝, 발주 마감 14:30, 이만큼 넘게 모자라야 모자람(앱과 같은 값 · 끝의 1e-9 는 소수 셈 오차)

// ---------- 수량 글자 ----------
const k2StkQ_ = (i, q) => k2Q_(q) + i.u + (i.box > 0 && Math.abs(q) > 1e-9 ? "(" + k2Q_(q / i.box) + (i.bl || "BOX") + ")" : ""); // 12PK(2BOX): 박스로 세는 품목은 박스 수도
const k2StkE_ = (i, q) => k2Num_(q, 1) + i.u + (i.box > 0 && q >= 0.05 ? "(" + k2Num_(q / i.box, 1) + (i.bl || "BOX") + ")" : ""); // 예상 값은 소수 한 자리
const k2StkU_ = (i, u) => (u > 0 && u < 0.095 ? k2Q_(u) + i.u : k2StkE_(i, u)); // 하루 쓸 양: 아주 적으면 둘째 자리까지(0 으로 보이지 않게)
const k2StkO_ = (i, q) => (i.ou === i.u ? k2StkQ_(i, q) : k2Q_(q) + i.ou); // 발주 단위
const k2StkS_ = (i, o) => (i.ou !== i.u && i.mult > 1 ? o * i.mult : o); // 발주 수량 → 재고 단위(단위가 다른 품목만 묶음 수를 곱함)
const k2StkNm_ = (i) => i.dn + (i.vn ? "(" + i.vn + ")" : "");
// 모자란 양 → 발주 수량(묶음 올림)
function k2StkUp_(i, q) { if (!(q > 1e-9)) return 0; if (i.ou !== i.u && i.mult > 1) return Math.ceil(q / i.mult - 1e-9); return i.mult > 1 ? Math.ceil(q / i.mult - 1e-9) * i.mult : Math.ceil(q - 1e-9); }

// ---------- 폰 자료 ----------
function k2StkNorm_(x) {
  const n = (v) => { const y = k2V_(v); return y === y ? y : 0; }, st = k2V_(x.st), known = x.sk ? x.sk !== "unk" : st === st;
  const i = Object.assign({}, x, { ok: true, n: String(x.n), dn: String(x.dn || k2Short0_(x.n)), c: String(x.c || ""), v: String(x.v || ""), vn: k2Vn_(x.v), u: String(x.su || x.ou || ""), ou: String(x.ou || x.su || ""), sk: x.sk || (known ? "est" : "unk"), st: known ? (st === st ? st : 0) : NaN,
    mult: Math.max(1, n(x.mult)), arr: (Array.isArray(x.arr) ? x.arr : []).filter((a) => a && k2IsDay_(a[0]) && n(a[1])).map((a) => [a[0], n(a[1])]), du: (Array.isArray(x.du) ? x.du : []).map(n), am: (Array.isArray(x.am) ? x.am : []).map(n) });
  ["box", "g", "ml", "ea", "thaw", "shelf", "gap", "at", "pre", "post", "ss", "sp", "need", "min", "us", "wip", "rec", "o", "oi", "wk4", "ua", "ub", "wa"].forEach((k) => { i[k] = n(x[k]); });
  i.ao = Array.isArray(x.ao) && k2IsDay_(x.ao[0]) && n(x.ao[1]) > 0 ? [x.ao[0], n(x.ao[1])] : null;
  i.nx = Array.isArray(x.nx) && k2IsDay_(x.nx[0]) ? { d: x.nx[0], q: n(x.nx[1]), dl: k2IsDay_(x.nx[2]) ? x.nx[2] : "" } : null; i.rs = k2V_(x.rs); // 다음 발주일 추천(사전발주 화면 값) · 화면 카드의 추천이 다를 때 그 값
  i.calc = i.du.length > 0; i.flow = i.calc && known; // calc = 쓸 양을 앎, flow = 날마다 재고 흐름까지 앎
  return i;
}
function k2App_(E) {
  return k2Once_(E, "stk.app", () => {
    const a = E.app; if (!a || typeof a !== "object" || !Array.isArray(a.items) || !a.items.length) return { ok: false, why: "앱 자료 없음 · 재고 예상과 추천 발주는 발주 앱에서 물을 때만 같이 옴" };
    const day = k2IsDay_(a.day) ? a.day : k2At_(a.at) ? k2Ymd_(k2At_(a.at)) : E.today, lag = k2Diff_(day, E.today);
    if (lag > 5) return { ok: false, why: "폰이 보낸 재고 계산이 " + k2Md_(day) + " 것이라 지금 재고로 볼 수 없음 · 앱을 새로 열면 다시 셈함" };
    const items = a.items.filter((x) => x && x.n).map(k2StkNorm_), by = new Map(), days = new Map(); items.forEach((i) => { if (!by.has(i.n)) by.set(i.n, i); });
    (Array.isArray(a.days) ? a.days : []).forEach((x) => { if (x && k2IsDay_(x.d)) days.set(x.d, x); });
    const far = Math.max.apply(null, [0].concat(items.map((i) => (i.am.length ? Math.min(i.du.length, i.am.length + 1) : i.du.length)))), T = lag < 0 ? day : E.today, hm = /^\d\d:\d\d$/.test(a.hm) ? a.hm : k2At_(a.at) ? k2Hm_(k2At_(a.at)) : E.hm;
    return { ok: true, day: day, T: T, lag: Math.max(0, lag), k0: Math.max(0, lag), hm: hm, stamp: "앱 " + (lag > 0 ? k2Md_(day) + " " : "") + hm + (lag > 0 ? " 화면(오늘 다시 안 연 것)" : ""), items: items, by: by, days: days, win: a.win || null, end: k2Add_(day, Math.max(0, far - 1)),
      notes: (Array.isArray(a.notes) ? a.notes : []).map((x) => String((x && x.t) || (typeof x === "string" ? x : "")).trim()).filter(Boolean), memo: String(a.memo || ""), gw: String(a.gw || ""), prep: Array.isArray(a.prep) ? a.prep : [], sec: a.sec && typeof a.sec === "object" ? a.sec : {}, pre: a.pre ? "지금 보는 사전발주 화면(" + (k2IsDay_(a.preDay) ? k2Md_(a.preDay) + " 발주" : "다음 발주") + ")이 아니라 오늘 발주 기준 숫자" : "" };
  });
}
// 시트의 품목(이름 · 통합그룹 · 묶인 이름 · 코드 · 화면 이름 아무거나)
function k2StkRow_(E, name) { const k = String(name == null ? "" : name).replace(/^item:/, ""), q = k2N_(k), L = k2Items_(E); return (k && (L.filter((x) => x.name === k || x.key === k || x.names.indexOf(k) >= 0 || x.codes.indexOf(k) >= 0)[0] || (q && L.filter((x) => k2N_(x.dn) === q || k2N_(x.name) === q)[0]))) || null; }
function k2Item_(E, name) {
  const A = k2App_(E); if (!A.ok) return A;
  const k = String(name == null ? "" : name).replace(/^item:/, ""), s = k2StkRow_(E, k), hit = A.by.get(k) || (s && (A.by.get(s.key) || A.by.get(s.name) || A.items.filter((i) => i.c && s.codes.indexOf(i.c) >= 0)[0])) || (k && A.items.filter((i) => i.dn === k || i.c === k || k2N_(i.dn) === k2N_(k))[0]);
  return hit || { ok: false, why: "'" + k.slice(0, 40) + "' 은(는) 폰이 보낸 발주 품목에 없음" };
}
// 이 모듈이 쓰는 시트 키를 한 번에 불러온다: 센 시각(input) · 시간대 비율 · 업체 규칙 · 오늘 주문과 앞선 주문 · 전송 기록
function k2StkLoad_(E) {
  return k2Once_(E, "stk.load", () => { const A = k2App_(E), T = A.ok ? A.day : E.today; E.kv.need(["hourShare", "vendorCfg", "itemCfg", "misPush", "input." + T].concat(k2Range_(k2Add_(T, -10), T, 11).map((d) => "misOrder." + d))); return true; });
}

// ---------- 시간대 비율 (시트 hourShare · 없으면 영업시간에 비례) ----------
function k2StkProf_(E, d) { k2StkLoad_(E); const w = k2Dow_(d), g = k2Obj_(E, "hourShare")[w === 0 ? "sun" : w === 6 ? "sat" : "wd"]; return g && Array.isArray(g.ends) && Array.isArray(g.cum) && g.ends.length && g.ends.length === g.cum.length ? g : null; }
// 그날 매출 가운데 hh시까지 팔린 비율(0~1)
function k2StkCum_(E, d, hh) {
  const g = k2StkProf_(E, d); if (!g) return Math.min(1, Math.max(0, (hh - K2_STK.open) / (K2_STK.close - K2_STK.open)));
  let p = 0, pe = K2_STK.open; for (let k = 0; k < g.ends.length; k++) { const e = Number(g.ends[k]), c = Number(g.cum[k]); if (hh <= e) return p + (c - p) * Math.max(0, hh - pe) / Math.max(0.01, e - pe); p = c; pe = e; } return 1;
}
// 거꾸로: 누적 비율 f 에 닿는 시각
function k2StkAt_(E, d, f) {
  const g = k2StkProf_(E, d); if (!g) return K2_STK.open + f * (K2_STK.close - K2_STK.open);
  let p = 0, pe = K2_STK.open; for (let k = 0; k < g.ends.length; k++) { const e = Number(g.ends[k]), c = Number(g.cum[k]); if (f <= c) return c > p ? pe + (e - pe) * (f - p) / (c - p) : pe; p = c; pe = e; } return K2_STK.close;
}
const k2StkHh_ = (t) => { const m = /(\d{1,2}):(\d\d)\s*$/.exec(String(t || "")); return m ? Number(m[1]) + Number(m[2]) / 60 : NaN; };
// 오늘 센 시각(폰의 ct · 없으면 시트 input 의 t). 안 셌거나 모르면 NaN
function k2StkT_(E, A, i) { const c = k2StkHh_(i.ct); if (c === c) return c; k2StkLoad_(E); const r = k2Obj_(E, "input." + A.day)[i.n]; return r && !r.est && String(r.t || "").indexOf(A.day) === 0 ? k2StkHh_(r.t) : NaN; }
// 폰이 계산한 날(day)에 st 뒤로 남은 영업 비율: 센 값이면 센 시각부터, 예상이면 하루 전체. 센 시각을 모르면 앱의 내일 아침 값에서 거꾸로 셈
function k2StkLeft_(E, A, i) {
  if (i.sk !== "cnt") return 1; const t = k2StkT_(E, A, i); if (t === t) return t <= K2_STK.open ? 1 : 1 - k2StkCum_(E, A.day, t);
  const d1 = k2Add_(A.day, 1), in1 = k2Sum_(i.arr.filter((a) => a[0] === d1).map((a) => a[1])); return i.du[0] > 0 && i.am[0] > in1 + 0.01 ? Math.min(1, Math.max(0, (i.st - i.wip + (i.ain ? 0 : i.at) + in1 - i.am[0]) / i.du[0])) : 1;
}

// ---------- 발주 달력 (40_arrive 가 있으면 그것 · 없으면 시트 vendorCfg 규칙) ----------
const k2StkCfg_ = (E, v) => { k2StkLoad_(E); return k2Obj_(E, "vendorCfg")[v] || {}; };
const k2StkOff_ = (E, v) => { const o = k2StkCfg_(E, v).off; return Array.isArray(o) ? o : []; };
function k2StkIsO_(E, v, d) {
  const c = k2StkCfg_(E, v), ds = Array.isArray(c.days) && c.days.length ? c.days.map(Number) : null; if (k2Dow_(d) === 0 && !(ds && ds.indexOf(0) >= 0)) return false; // 요일을 안 정한 업체도 일요일에는 발주가 없음
  return typeof k2IsOrd_ === "function" ? !!k2IsOrd_(E, v, d) : k2StkOff_(E, v).indexOf(d) < 0 && (!ds || ds.indexOf(k2Dow_(d)) >= 0);
}
function k2StkDl_(E, v, d) { if (typeof k2Deliv_ === "function") return k2Deliv_(E, v, d); let x = d; for (let n = Number(k2StkCfg_(E, v).lead) || 2; n > 0;) { x = k2Add_(x, 1); if (k2Dow_(x) !== 0) n--; } return x; }
function k2StkNext_(E, v, d) { let x = d; for (let k = 0; k < 28 && !k2StkIsO_(E, v, x); k++) x = k2Add_(x, 1); return x; }
// 지금부터 넣을 수 있는 가장 이른 발주: { now 오늘 넣을 수 있나, od 발주일, dl 입고일, nd 그다음 입고일, why 오늘 못 넣는 까닭 }. 일요일 · 휴무 · 마감 뒤에는 다음 발주일 기준
function k2StkOrd_(E, v) {
  return k2Once_(E, "stk.ord|" + v, () => {
    const T = E.today, is = k2StkIsO_(E, v, T), why = !is ? (k2Dow_(T) === 0 ? "일요일은 발주 없음" : k2StkOff_(E, v).indexOf(T) >= 0 ? "오늘은 휴무로 발주 없음" : "오늘은 발주 요일이 아님") : E.hr >= K2_STK.cut ? "오늘 발주 마감(14:30)이 지남" : "";
    const od = why ? k2StkNext_(E, v, k2Add_(T, 1)) : T; return { now: !why, od: od, dl: k2StkDl_(E, v, od), nd: k2StkDl_(E, v, k2StkNext_(E, v, k2Add_(od, 1))), why: why };
  });
}
// 이번 발주의 입고일과 그다음 입고일(폰이 안 보냈으면 달력으로)
function k2StkWin_(E, A, i) { if (k2IsDay_(i.dl) && k2IsDay_(i.nd)) return { dl: i.dl, nd: i.nd }; const od = k2StkNext_(E, i.v, A.day); return { dl: k2StkDl_(E, i.v, od), nd: k2StkDl_(E, i.v, k2StkNext_(E, i.v, k2Add_(od, 1))) }; }
// 앱에 넣은 발주 가운데 아직 '올 것'에 안 들어간 양(재고 단위): { q, dl 입고일, in 이미 '올 것'에 든 오늘 주문, lost, off }.
//  14:33 뒤에는 오늘 주문이 MIS 에서 들어와 '올 것'에 있으므로 두 번 세지 않는다. 마감 뒤 MIS 주문에 없거나(lost) 오늘 발주를 안 받는 업체에 넣은 것(off)은 온다고 보지 않는다
function k2StkPend_(E, A, i) {
  const dl = k2StkWin_(E, A, i).dl, r = (x) => Object.assign({ q: 0, dl: dl, in: 0, lost: false, off: false }, x); if (i.oi > 0) return r({ in: i.oi }); if (!(i.o > 0)) return r({}); if (!k2StkIsO_(E, i.v, A.day)) return r({ off: true }); if (i.ao) return r({ q: i.ao[1], dl: i.ao[0] });
  const row = k2StkRow_(E, i.n), cs = row ? row.codes : [i.c], m = k2Obj_(E, "misOrder." + A.day); // 폰이 oi · ao 를 안 보냈으면 시트의 MIS 주문으로 가름
  const of = (d) => k2StkS_(i, k2Sum_(k2Rows_(E, "misOrder." + d).filter((x) => cs.indexOf(String(x.code)) >= 0 && String(x.deliv || "").slice(0, 10) === dl).map((x) => k2V_(x.qty) || 0))), at = k2Sum_(i.arr.filter((a) => a[0] === dl).map((a) => a[1]));
  const own = at - k2Sum_(k2Range_(k2Add_(A.day, -10), k2Add_(A.day, -1), 10).map(of)); if (own > 0.01) return r({ in: own });
  return Array.isArray(m.rows) && k2At_(m.at) >= k2At_(A.day + " 14:30") && !(of(A.day) > 0) ? r({ lost: true }) : r({ q: k2StkS_(i, i.o) });
}
// 오늘 주문한 양(발주 단위). MIS 에 들어간 주문이 있으면 그 값: GW 에서 고쳤거나 GW 에서만 넣은 주문은 발주 칸(i.o)과 다르다
const k2StkGot_ = (i, pd) => (pd.in > 0 ? Math.round((i.ou !== i.u && i.mult > 1 ? pd.in / i.mult : pd.in) * 100) / 100 : i.o);
const k2StkOdd_ = (i, pd) => Math.abs(k2StkGot_(i, pd) - i.o) > 0.02;
// 앱이 오늘 발주로 추천한 양. 폰이 oi 를 보냈으면 추천은 오늘 주문을 빼기 전 값이다. 예전 폰은 오늘 주문이 '올 것'에 든 뒤 추천이 '더 시킬 것'만 남으므로 발주할 때 시트에 같이 적힌 추천(input 의 r)을 쓴다
function k2StkRec_(E, A, i, pd) { if (!(pd.in > 0) || i.oi > 0) return i.rec; k2StkLoad_(E); const r = k2V_((k2Obj_(E, "input." + A.day)[i.n] || {}).r); return r === r ? r : i.rec > 0 ? i.o + i.rec : NaN; }

// ---------- 날마다 재고 흐름 ----------
// [{ d, k, m 쓸 수 있는 재고(첫날은 센 값이나 아침 예상 + 아직 안 넣은 오늘 입고), u 그날(남은) 쓸 양, e 끝 재고, miss 모자라는 양, h 바닥 시각 }]
//  o.add = [[날짜, 양]] 더 들어올 것(이번 발주), o.use(k) = 바뀐 하루 사용, o.dry = 이미 시킨 것도 뺀 흐름(지금 있는 것만)
//  날마다 들어오는 양은 앱의 아침 값(am)에서 거꾸로 뽑는다 → 입고와 반올림이 앱과 어긋나지 않는다
//  오늘 재고에는 꺼내 두고 쓰는 것(wip)이 더해져 있지만 앱의 내일부터 아침 값은 밀봉한 것만이라 내일로 넘어갈 때 뺀다. o.wip = 안 빼고 그것까지 쓴다고 볼 때
function k2StkRun_(E, A, i, o) {
  if (!i.flow) return []; const p = o || {}, left = k2StkLeft_(E, A, i), out = [], b = [i.st + (i.ain ? 0 : i.at)], u = (k) => i.du[k] * (k ? 1 : left), due = (d) => k2Sum_(i.arr.filter((a) => a[0] === d).map((a) => a[1])), open = (k) => (k === 1 ? i.wip : 0), base = (k) => Math.max(0, b[k - 1] - open(k) - u(k - 1));
  for (let k = 1; k < i.du.length; k++) b.push(i.am.length ? i.am[k - 1] : base(k) + due(k2Add_(A.day, k))); // 앱의 아침 값이 없으면 올 것으로 직접 이어 봄
  const last = i.am.length ? Math.min(i.du.length, i.am.length + 1) : i.du.length, add = (d) => k2Sum_((p.add || []).filter((a) => a[0] === d).map((a) => a[1])); let m = p.dry && !A.k0 ? i.st : b[A.k0];
  for (let k = A.k0; k < last; k++) {
    const d = k2Add_(A.day, k), w = p.use ? p.use(k) * (k ? 1 : left) : u(k), c0 = k ? 0 : 1 - left; // 첫날은 센 시각까지 이미 팔린 몫을 뺀 자리부터
    if (k > A.k0) m = Math.max(0, Math.max(0, out[out.length - 1].e - (p.wip ? 0 : open(k))) + (p.dry ? 0 : b[k] - base(k))); m += add(d);
    const miss = w - m > K2_STK.tol ? w - m : 0;
    out.push({ d: d, k: k, m: m, u: w, e: Math.max(0, m - w), miss: miss, h: miss ? Math.min(K2_STK.close, Math.max(K2_STK.open, k2StkAt_(E, d, c0 + (m / w) * (1 - c0)))) : 0 });
  }
  return out;
}
const k2StkFirst_ = (run, a, b) => run.filter((x) => x.miss > 0 && x.d >= a && x.d <= b)[0] || null;
const k2StkMiss_ = (run, a, b) => k2Sum_(run.filter((x) => x.d >= a && x.d <= b).map((x) => x.miss));
const k2StkAdd_ = (i, run, a, b) => k2StkUp_(i, k2StkMiss_(run, a, b) - K2_STK.tol); // a~b 에 안 모자라려면 적어도 얼마를 더 시켜야 하나(발주 단위)
const k2StkHr_ = (h) => (h >= 20 ? "마감 무렵" : Math.round(h) + "시쯤");
// 바닥나는 때: "3/12(금) 16시쯤 바닥" · 그 시각이 이미 지났으면 "이미 바닥났을 수 있음" · 그날 처음부터 없으면 "이미 없음"(오늘) · "아침부터 없음"
const k2StkWhen_ = (E, x) => k2Md_(x.d) + " " + (x.m < K2_STK.tol ? (x.k && x.d !== E.today ? "아침부터 없음" : "이미 없음") : k2StkHr_(x.h) + (x.d === E.today && x.h < E.hr - 0.5 ? " 이미 바닥났을 수 있음" : " 바닥"));
// 해동 품목: 앱의 아침 값에는 그날 들어온 언 것도 들어 있다. 해동이 안 끝난 것을 빼면 모자라는 첫날 { d, q 모자라는 양, inn 해동 중인 양, use 쓸 수 있는 날 }
function k2StkThaw_(A, i, run, a, b) {
  if (!i.thaw) return null; const come = i.arr.concat(i.at && !i.ain ? [[A.day, i.at]] : []);
  for (let k = 0; k < run.length; k++) { const x = run[k], ice = come.filter((y) => y[0] <= x.d && k2StkUse_(i, y[0]) > x.d), q = k2Sum_(ice.map((y) => y[1])); if (x.d >= a && x.d <= b && q > 0 && !x.miss && x.u - (x.m - q) > K2_STK.tol) return { d: x.d, q: x.u - Math.max(0, x.m - q), inn: q, use: k2StkUse_(i, ice[ice.length - 1][0]) }; }
  return null;
}
// 이번 발주를 쓸 수 있는 첫날(해동 품목은 해동이 끝난 날)
const k2StkUse_ = (i, dl) => k2Add_(dl, i.thaw);
const k2StkIce_ = (i, x) => "들어온 " + k2J_(k2StkQ_(i, x.inn), "은는") + " " + k2Md_(x.use) + "부터 쓸 수 있어 " + k2Md_(x.d) + "에는 약 " + k2StkE_(i, x.q) + " 모자랄 수 있음";

// 오늘 GW 전송: { on 오늘 저장까지 끝났나, n, txt 한마디 }
function k2StkGw_(E) {
  k2StkLoad_(E); const p = k2Obj_(E, "misPush"), day = p.date || (k2At_(p.at) ? k2Ymd_(k2At_(p.at)) : ""); if (!p.status || day !== E.today) return { on: false, n: 0, txt: "오늘 GW 전송 기록 없음" };
  const t = k2When_(E, p.doneAt || p.at); if (p.status === "done") return { on: true, n: Number(p.saved || p.n) || 0, txt: "GW 전송 " + t + (p.total ? " " + p.saved + "/" + p.total + "개 저장" : p.n ? " " + p.n + "개" : " 끝남") };
  return { on: false, n: 0, txt: /err|fail/.test(p.status) ? "GW 전송 실패 " + t + " · " + String(p.text || "").replace(/\s+/g, " ").trim().slice(0, 60) : "GW 전송 아직 안 끝남(" + p.status + ")" };
}

// ---------- 모자랄 품목 ----------
// 카드의 86 표시("86 위험 오늘 디너 18:00") → { d, h }: 모자람 목록이 화면과 같은 시각을 말하게
function k2StkRk_(rk, T) {
  const m = /(오늘|내일|[일월화수목금토])\s*(?:런치|디너)?\s*(\d{1,2})(?::\d\d|시)/.exec(String(rk || "")); if (!m) return null; if (m[1] === "오늘" || m[1] === "내일") return { d: m[1] === "오늘" ? T : k2Add_(T, 1), h: Number(m[2]) };
  for (let k = 1; k <= 7; k++) if (k2W_(k2Add_(T, k)) === m[1]) return { d: k2Add_(T, k), h: Number(m[2]) }; return null;
}
// until 까지 모자랄 품목. opt { from, vendor, loc, names }
//  rows 의 wf = 꺼내 두고 쓰는 것까지 넣으면 처음 모자라는 날(null 안 모자람 · undefined 해당 없음), fix: "ord" 이미 넣은 발주로 풀림 · "can" od.od 발주에 넣으면 막힘 · "late" 그 입고 전에 바닥(발주로 못 막음) · "later" 그다음 발주 때 넣어도 됨. sure = 오래 안 센 품목이 아님
function k2Short_(E, until, opt) {
  const A = k2App_(E), o = opt || {}; if (!A.ok) return A; if (!k2IsDay_(until)) return { ok: false, why: "언제까지인지 날짜를 모름" };
  if (until < A.T) return { ok: false, why: k2Md_(until) + "은 지난 날이라 앞으로의 모자람으로 볼 수 없음 · 지난 기록은 품목별 기록에서 봄" }; k2StkLoad_(E);
  const day1 = E.hr >= K2_STK.close && until > A.T ? k2Add_(A.T, 1) : A.T, from = k2IsDay_(o.from) && o.from > day1 ? o.from : day1, to = until > A.end ? A.end : until; // 영업이 끝났으면 내일부터 본다
  if (from > to) return { ok: false, why: "앱 예상은 " + k2Md_(A.end) + "까지만 있음" };
  const rows = [], rk = [], unk = [], ice = [], name = o.vendor ? k2Vn_(o.vendor) : o.loc || "", items = A.items.filter((i) => !i.hid && (!o.vendor || i.v === o.vendor || i.vn === k2Vn_(o.vendor)) && (!o.loc || String(i.loc || "").indexOf(o.loc) >= 0) && (!o.names || o.names.indexOf(i.n) >= 0 || o.names.indexOf(i.dn) >= 0)); let n = 0, plain = 0;
  if (!items.length) return { ok: false, why: (name ? "'" + name + "' " : "") + "품목이 폰이 보낸 발주 품목에 없음" };
  items.forEach((i) => {
    if (!i.calc) { plain++; return; } if (!i.flow) { unk.push(i); return; } n++;
    const run = k2StkRun_(E, A, i), first = k2StkFirst_(run, from, to), rk1 = i.rk && !A.lag ? i.rk : "", th = k2StkThaw_(A, i, run, from, first ? k2Add_(first.d, -1) : to); if (th) ice.push({ i: i, x: th }); if (!first) { if (rk1) rk.push(i); return; }
    const pd = k2StkPend_(E, A, i), more = pd.q > 0 ? [[k2StkUse_(i, pd.dl), pd.q]] : [], run2 = pd.q > 0 ? k2StkRun_(E, A, i, { add: more }) : run, f2 = pd.q > 0 ? k2StkFirst_(run2, from, to) : first, od = k2StkOrd_(E, i.v), use = k2StkUse_(i, od.dl), nx = k2StkUse_(i, od.nd), f = f2 || first, c = k2StkRk_(rk1, A.T);
    rows.push({ n: i.n, dn: i.dn, c: i.c, v: i.v, vn: i.vn, i: i, d: f.d, k: f.k, m: f.m, h: c && c.d === f.d ? c.h : f.h, q: f.miss, sum: k2StkMiss_(f2 ? run2 : run, from, to), d0: first.d, fix: !f2 ? "ord" : f2.d < use ? "late" : f2.d < nx ? "can" : "later", od: od, use: use, add: f2 ? k2StkAdd_(i, run2, use, to < nx ? to : k2Add_(nx, -1)) : 0,
      wf: f2 && f2.k > 0 && i.wip > 0 && !A.k0 ? k2StkFirst_(k2StkRun_(E, A, i, { add: more, wip: 1 }), from, to) : undefined, st: i.st, sk: i.sk, sure: i.sk !== "old", o: k2StkGot_(i, pd), pend: pd.q, pd: pd, rec: k2StkRec_(E, A, i, pd), rk: rk1, rkSame: !!(c && c.d === f.d), next: i.arr.filter((a) => a[0] > f.d)[0] || null });
  });
  const G = { can: 0, late: 1, later: 2, ord: 3 }; rows.sort((a, b) => G[a.fix] - G[b.fix] || (a.sure === b.sure ? 0 : a.sure ? -1 : 1) || (a.d < b.d ? -1 : a.d > b.d ? 1 : a.h - b.h) || b.q / (b.i.du[0] || 1) - a.q / (a.i.du[0] || 1));
  const bad = rows.filter((r) => r.fix !== "ord"), sure = bad.filter((r) => r.sure), cnt = (k) => sure.filter((r) => r.fix === k).length;
  return { ok: true, from: from, until: to, asked: until, over: until > A.end, stamp: A.stamp, T: A.T, n: sure.length, can: cnt("can"), late: cnt("late"), later: cnt("later"), old: bad.length - sure.length, ord: rows.length - bad.length, rows: rows, byV: k2StkCnt_(sure.map((r) => r.i)), rk: rk, ice: ice, unk: unk, plain: plain, checked: n, gw: k2StkGw_(E),
    sales: k2Range_(from, to, 8).map((d) => ({ d: d, v: k2StkV_(A, d) })), filter: name };
}
// 품목들의 업체별 개수(많은 순) [{ v, vn, n }] 과 그 글 " (한빛물류 5 · 푸른농산 4)"
function k2StkCnt_(a) { const m = new Map(); a.forEach((i) => { const x = m.get(i.v) || { v: i.v, vn: i.vn, n: 0 }; x.n++; m.set(i.v, x); }); return Array.from(m.values()).sort((x, y) => y.n - x.n); }
const k2StkByV_ = (a) => (a.length ? " (" + a.map((v) => v.vn + " " + v.n + "개").join(" · ") + ")" : "");
// 앱이 그날 쓸 양 계산에 쓴 매출
const k2StkV_ = (A, d) => { const v = A.days.has(d) ? k2V_(A.days.get(d).v) : NaN; return v > 0 ? v : 0; };
// 글 묶음: 머리에 개수, 아래에 한 줄에 한 품목(개수 = 줄 수 · 답 검산이 줄 첫머리를 품목 이름으로 읽음). f 는 "- " 를 뺀 한 줄
const k2StkSec_ = (L, t, a, f, tail) => { if (a.length) L.push(["■ " + t + " " + a.length + "개" + (tail || "")].concat(a.map((x) => "- " + f(x))).join("\n")); };
// 재고 한마디: "18EA(셈)" · "12.4EA(예상)" · "7EA(예상 · 3/1(월)에 센 뒤 9일째 안 셈)"
function k2StkSt_(i) {
  if (!(i.st === i.st)) return "모름"; if (i.sk === "cnt") return k2StkQ_(i, i.st - i.wip) + "(셈)" + (i.wip > 0 ? " + 꺼내 두고 쓰는 것 약 " + k2StkE_(i, i.wip) : ""); const md = k2IsDay_(i.cd) ? k2Md_(i.cd) + "에 센 뒤 " : "";
  return k2StkE_(i, i.st) + (i.sk === "fill" ? "(예상으로 채운 값)" : i.sk === "old" ? "(예상 · " + md + (i.gap ? i.gap + "일째 안 셈" : "오래 안 셈") + ")" : "(예상" + (i.gap > 1 ? " · " + i.gap + "일 전 셈" : "") + ")");
}
const k2StkIn_ = (i, a, b) => i.arr.filter((x) => x[0] > a && (!b || x[0] <= b)).map((x) => k2Md_(x[0]) + " " + k2StkQ_(i, x[1])).join(" · ");
// 안 온다고 본 발주(k2StkPend_ 의 lost · off)를 넣은 양과 함께 말한다
const k2StkBad_ = (i, pd) => (pd.off ? "넣은 " + k2J_(k2StkO_(i, i.o), "은는") + " 오늘 발주를 안 받는 업체라 온다고 안 봄" : pd.lost ? "넣은 " + k2J_(k2StkO_(i, i.o), "이가") + " MIS 주문에 없음" : "");
// 얼마나 시키면 되나: 오늘 넣을 수 있으면 앱 추천(그날까지 버티는 최소도), 오늘 못 넣으면 다음 발주일에 최소
function k2StkAct_(r) {
  const q = (x) => k2StkO_(r.i, x), o = r.o, more = r.pend > 0 ? " 더" : ""; if (!(r.add > 0)) return ""; if (!r.od.now) return k2Md_(r.od.od) + " 발주에 " + (r.i.nx && r.i.nx.d === r.od.od && r.i.nx.q > r.add ? "추천 " + q(r.i.nx.q) + " 넣기(적어도 " + q(r.add) + more + ")" : "적어도 " + q(r.add) + more);
  return r.rec > o ? (o > 0 ? "오늘 발주를 추천 " + q(r.rec) + "까지 늘리기(지금 넣은 것 " + q(o) + " · " : "오늘 추천 " + q(r.rec) + " 넣기(") + "적어도 " + q(r.add) + more + ")" : "오늘 적어도 " + q(r.add) + more + " 넣기";
}
function k2ShortRow_(E, r, T, to) {
  const i = r.i, come = k2StkIn_(i, T, r.d), todo = k2StkAct_(r);
  const act = r.fix === "can" ? todo : r.fix === "late" ? "발주해도 " + k2Md_(r.use) + "부터 씀" + (r.next && r.next[0] < r.use ? " · 그 전에 " + k2Md_(r.next[0]) + " " + k2StkQ_(i, r.next[1]) + " 들어옴" : "") + (todo ? " · 그 뒤 쓸 것은 " + todo : "") : "";
  return k2StkNm_(i) + " " + k2StkWhen_(E, r) + " · 그날 " + k2StkE_(i, r.q) + " 모자람" + (r.sum > r.q + 0.1 ? "(" + k2Md_(to) + "까지 모두 " + k2StkE_(i, r.sum) + ")" : "") + " · 재고 " + k2StkSt_(i) + (r.wf === undefined || (r.wf && r.wf.d === r.d) ? "" : "(이것까지 쓰면 " + (r.wf ? k2StkWhen_(E, r.wf) : k2Md_(to) + "까지 안 모자람") + ")") + (i.at && !i.ain ? " + 오늘 입고 " + k2StkQ_(i, i.at) + "(재고에 아직 안 넣음)" : "") + (come ? " + 올 것 " + come : "") + (r.pend > 0 ? " + 넣은 발주 " + k2StkO_(i, i.o) + "(" + k2Md_(r.pd.dl) + " 입고)" : k2StkBad_(i, r.pd) ? " · " + k2StkBad_(i, r.pd) : "") + (act ? " → " + act : "") + (r.rk ? (r.rkSame ? " · 카드에 86 표시" : " · 카드 표시 '" + r.rk + "'") : "");
}
function k2ShortTxt_(E, r) {
  if (!r || !r.ok) return (r && r.why) || ""; const L = [], g = (k) => r.rows.filter((x) => x.fix === k && x.sure), sec = (t, a, tail) => k2StkSec_(L, t, a, (x) => k2ShortRow_(E, x, r.T, r.until), tail), span = (r.from === E.today ? "오늘 " : "") + k2Md_(r.from) + (r.until > r.from ? "부터 " + k2Md_(r.until) + "까지" : " 하루");
  L.push("[" + (r.filter ? r.filter + " " : "") + "모자랄 품목 · " + span + " · " + r.stamp + " 기준] " + (r.n ? r.n + "개" + (r.byV.length > 1 ? k2StkByV_(r.byV) : "") : r.checked ? "없음" : "판정할 수 있는 품목이 없음") + (r.old ? " · 오래 안 세서 확실하지 않은 것 " + r.old + "개" : "") + (r.ord ? " · 이미 넣은 발주로 풀리는 것 " + r.ord + "개" : "") + (r.checked ? " · " + r.checked + "개를 날마다 '아침 재고 − 그날 쓸 양'으로 셈" : ""));
  if (r.over) L.push("- 앱 예상은 " + k2Md_(r.until) + "까지만 있어 " + k2Md_(r.asked) + "까지는 못 봄");
  if (r.sales.some((x) => x.v > 0)) L.push("- 계산에 쓴 매출: " + r.sales.map((x) => k2Md_(x.d) + " " + k2Man_(x.v)).join(" · "));
  if (E.hr >= K2_STK.cut && !r.gw.on && r.rows.some((x) => x.pend > 0)) L.push("- 주의: 발주 마감이 지났는데 " + r.gw.txt + " → 앱에 넣은 발주가 안 들어올 수 있음");
  const od = new Map(); g("can").forEach((x) => { const k = x.od.now ? "" : x.od.od; od.set(k, (od.get(k) || []).concat([x])); });
  Array.from(od.keys()).sort().forEach((k) => { const a = od.get(k); sec(k === "" ? "오늘 14:30까지 넣으면 막는 것" : "다음 발주 " + k2Md_(k) + "에 넣으면 막는 것", a, k === "" ? "" : " (" + a[0].od.why + ")"); });
  sec("다음 발주가 들어오기 전에 바닥나는 것(발주로 못 막음)", g("late")); sec("그다음 발주 때 넣어도 되는 것", g("later")); sec("오래 안 센 품목이라 세어 봐야 아는 것", r.rows.filter((x) => x.fix !== "ord" && !x.sure));
  k2StkSec_(L, "앱에 이미 넣은 발주가 들어오면 풀리는 것", r.rows.filter((x) => x.fix === "ord"), (x) => x.dn + " " + k2StkO_(x.i, x.o) + " · " + k2Md_(x.pd.dl) + " 입고 · 안 넣었으면 " + k2Md_(x.d0) + "부터 모자람");
  k2StkSec_(L, "날마다 셈으로는 안 모자라지만 카드에 86 표시가 뜬 것", r.rk, (i) => i.dn + " '" + i.rk + "'", "(여유가 적음)"); k2StkSec_(L, "해동 때문에 하루 모자랄 수 있는 것", r.ice, (x) => k2StkNm_(x.i) + " " + k2StkIce_(x.i, x.x));
  if (r.unk.length || r.plain) L.push("■ 판정에서 빠진 것"); if (r.unk.length) L.push("- 재고를 몰라 판정 못 한 것 " + r.unk.length + "개: " + r.unk.slice(0, 25).map((i) => i.dn).join(", ") + (r.unk.length > 25 ? " 외 " + (r.unk.length - 25) + "개" : ""));
  if (r.plain) L.push("- 쓸 양을 계산하지 않는 품목(재고 · 발주 칸만) " + r.plain + "개");
  return L.join("\n");
}

// ---------- 추천 발주의 까닭 ----------
// 앱의 발주 올림: 묶음이면 가까운 묶음으로 하되 쓸 양만큼은 늘 채움, 아니면 올림. min = 최소 발주 묶음 수. 돌려주는 값은 발주 단위
function k2StkRound_(i, short, floor) { if (!(short > 1e-9)) return 0; const m = i.mult, k = m > 1 ? Math.max(Math.round(short / m), Math.ceil(floor / m - 1e-9), 0) : Math.ceil(short - 1e-9), p = k > 0 ? Math.max(k, i.min || 0) : 0; return i.ou !== i.u ? p : p * m; }
// 추천 = 입고 전에 쓸 양 + 입고 뒤 다음 입고까지 쓸 양 + 여유 − 재고 − 올 것. 입고 전에 이미 바닥나는 몫은 이번 발주로 못 메우니 '입고 뒤 쓸 양 + 그 절반까지의 여유'를 넘지 않는다(앱 규칙)
//  한 번에 통째로 쓰는 품목(us: 기름 교체처럼)은 쓸 횟수만큼은 있어야 하고, 유통기한이 짧은 품목은 그동안 쓸 만큼만(need = 폰이 보낸 필요량)
//  x = { pre, post, ss }: 바뀐 값으로 다시 셈할 때. q = 이 식으로 나온 추천
function k2StkCalc_(i, inc, x) {
  const p = x || i, use = p.pre + p.post, lump = (u) => (i.us > 0 && u > 1e-9 ? Math.ceil(u / i.us - 1e-9) * i.us : 0), need = i.need > 0 && !x ? i.need : i.us > 0 ? Math.max(use + p.ss, lump(use)) : i.need > 0 ? i.need * use / (i.pre + i.post) : use + p.ss;
  const short = need - i.st - inc, floor = use - i.st - inc, cap = Math.max(p.post + (i.sp > 0 ? i.sp * (i.ss > 0 ? p.ss / i.ss : 1) : Math.min(p.ss, 0.5 * p.post)), lump(p.post)), cut = p.post > 0 && short > cap;
  return { use: use, need: need, short: short, floor: floor, cap: cap, cut: cut, q: k2StkRound_(i, cut ? cap : short, cut ? Math.min(floor, p.post) : floor), full: k2StkRound_(i, short, floor) };
}
// how: "full" 식 그대로 · "cap" 입고 뒤 몫까지만 잡은 식 · "none" 추천 0 · "other" 이 식으로는 앱 추천이 안 나옴(여유를 거꾸로 셈해 보여 줌)
function k2StkWhy_(E, A, i, pd) {
  if (!i.flow || !(i.post > 0 || i.pre > 0)) return null; const rec = k2StkRec_(E, A, i, pd); if (!(rec === rec)) return null;
  const inc = Math.max(0, k2Sum_(i.arr.map((a) => a[1])) - pd.in) + (i.ain ? 0 : i.at), c = k2StkCalc_(i, inc), near = (f) => [0, -0.02, 0.02].some((e) => k2StkRound_(i, (f ? c.short : Math.min(c.short, c.cap)) + e, (f ? c.floor : Math.min(c.floor, i.post)) + e) === rec); // 폰이 소수 둘째 자리로 줄여 보내므로 끝자리 차이는 봐줌
  return Object.assign(c, { how: rec > 0 ? (c.cut && near(false) ? "cap" : near(true) ? "full" : near(false) ? "cap" : "other") : near(true) || near(false) ? "none" : "other", inc: inc, rec: rec, est: Math.max(0, k2StkS_(i, rec) - (i.mult > 1 ? i.mult / 2 : 0.5) - c.floor) });
}
// 보이는 수끼리 더해도 맞고 그 수로 셈해도 같은 추천이 나오게 자릿수를 고른다(소수 한 자리, 안 맞으면 두 자리)
function k2StkWhyTxt_(i, w) {
  if (!w) return ""; const odd = Math.abs(w.need - w.use - i.ss) > 0.05, n = (x, g) => Number(x.toFixed(g)), tot = (g) => k2Sum_((odd ? [w.need] : [i.pre, i.post, i.ss]).concat([-i.st, -w.inc]).map((x) => n(x, g))), low = (g) => tot(g) - n(w.need - w.use, g), cap = (g) => n(i.post, g) + n(w.cap - i.post, g), isCap = w.how === "cap";
  const g = w.how === "other" || k2StkRound_(i, isCap ? cap(1) : tot(1), isCap ? Math.min(low(1), n(i.post, 1)) : low(1)) === w.rec ? 1 : 2, f = (x) => k2Num_(x, g) + i.u, t = tot(g), rec = k2StkO_(i, w.rec), up = (x) => (Math.abs(k2StkS_(i, w.rec) - x) < 1e-6 ? "" : i.mult > 1 ? k2Q_(i.mult) + (i.ou !== i.u ? i.u : i.ou) + " 묶음으로 맞춰 " : "올림해 ") + rec;
  const sum = "입고 전까지 쓸 " + f(i.pre) + " + 입고 뒤 다음 입고까지 쓸 " + f(i.post) + (!odd ? " + 여유 " + f(i.ss) : i.us > 0 ? " = " + f(w.use) + "이지만 한 번에 " + k2Q_(i.us) + i.u + "씩 쓰는 품목이라 " + f(w.need) + " 필요" : " + 여유 " + f(i.ss) + "이지만 유통기한" + (i.shelf ? " " + i.shelf + "일" : "") + " 안에 쓸 만큼인 " + f(w.need) + "까지만") + " − 재고 " + f(i.st) + " − 올 것 " + f(w.inc);
  if (w.how === "none") return "추천 0인 까닭: " + sum + (t > 0.05 ? " = " + f(t) + " → " + k2Q_(i.mult) + i.u + " 묶음의 절반이 안 됨" : " → 여유까지 채우고 " + f(Math.max(0, -t)) + " 남음");
  if (w.how === "full") return "추천 까닭: " + sum + " = " + f(t) + " → " + up(t);
  if (isCap) return "추천 까닭: " + sum + " = " + f(t) + "이지만 " + (i.pre > i.st + w.inc + 0.05 ? "입고 전에 바닥나는 몫은 이번 발주로 못 메워서" : "이번 발주는 입고 뒤 몫까지만 시키는 앱 규칙이라") + ", 입고 뒤 " + (i.us > 0 && w.cap > 1.5 * i.post + 0.01 ? "한 번 쓸 " + f(w.cap) : "쓸 " + f(i.post) + " + 그 여유 " + f(w.cap - i.post) + " = " + f(cap(g))) + "까지만 → " + up(cap(g));
  return "추천 까닭: 쓸 양 " + f(w.use) + "(입고 전 " + f(i.pre) + " + 입고 뒤 " + f(i.post) + ") − 재고 " + f(i.st) + " − 올 것 " + f(w.inc) + " = " + f(w.floor) + " · 앱 추천 " + rec + (w.rec > 0 ? "에는 여유가 약 " + f(w.est) + " 들어 있음" : "") + "(여유 " + f(i.ss) + "로 셈하면 " + k2StkO_(i, w.q) + "이라 딱 맞지 않음)";
}

// ---------- 품목 하나 ----------
// 지금쯤 남은 양: 센 시각(예상이면 문 열 때)부터 지금까지 팔린 비율만큼 뺀 어림
function k2StkNow_(E, A, i, run) { const x = run[0]; if (!x) return NaN; const c0 = A.k0 ? 0 : 1 - k2StkLeft_(E, A, i); return Math.max(0, x.m - i.du[A.k0] * Math.max(0, k2StkCum_(E, A.T, E.hr) - c0)); }
// 며칠 가나 { n 지금부터 며칠치, d 바닥나는 날, h, sure, left 범위 끝에 남는 양 }. 범위 안에서 안 떨어지면 남은 양 ÷ 하루 평균을 더한 어림
function k2StkDays_(E, A, run) {
  let n = 0; const c = k2StkCum_(E, A.T, E.hr), l = run[run.length - 1], a = k2Avg_(run.slice(1).map((x) => x.u)); if (!l) return null;
  for (let k = 0; k < run.length; k++) { const x = run[k]; if (x.miss) return { n: n + (k ? x.m / x.u : Math.max(0, k2StkCum_(E, x.d, x.h) - c)), d: x.d, k: x.k, m: x.m, h: x.h, sure: true }; n += k ? 1 : 1 - c; }
  return { n: n + (a > 0 ? l.e / a : 0), d: "", h: 0, sure: false, left: l.e, to: l.d };
}
// 품목 하나의 모든 것. rec = 오늘 발주 추천. 오늘 발주가 없는 날(shut: 일요일 · 휴무)에는 rec 이 화면에 안 나오는 값이라 다음 발주일 추천 nx.q(사전발주 화면 값)를 앞세운다
function k2ItemCard_(E, name) {
  const A = k2App_(E); if (!A.ok) return A; const i = k2Item_(E, name); if (!i.ok) return i; k2StkLoad_(E);
  const od = k2StkOrd_(E, i.v), pd = k2StkPend_(E, A, i), row = k2StkRow_(E, i.n), nx = A.k0 ? null : i.nx, r = { ok: true, nx: nx, shut: !!nx && nx.d === od.od && !k2StkIsO_(E, i.v, E.today), n: i.n, dn: i.dn, c: i.c, v: i.v, vn: i.vn, i: i, stamp: A.stamp, T: A.T, k0: A.k0, pre: A.pre, today: A.day === E.today, od: od, pd: pd, rec: i.flow && !A.k0 ? k2StkRec_(E, A, i, pd) : NaN, spec: row ? row.spec : "" };
  if (i.flow) { r.run = k2StkRun_(E, A, i); r.life = k2StkDays_(E, A, r.run); r.dry = k2StkDays_(E, A, k2StkRun_(E, A, i, { dry: 1 })); r.life2 = pd.q > 0 ? k2StkDays_(E, A, k2StkRun_(E, A, i, { add: [[k2StkUse_(i, pd.dl), pd.q]] })) : null; if (i.wip > 0 && !A.k0) { r.lifeW = k2StkDays_(E, A, k2StkRun_(E, A, i, { wip: 1 })); r.dryW = k2StkDays_(E, A, k2StkRun_(E, A, i, { wip: 1, dry: 1 })); } r.now = k2StkNow_(E, A, i, r.run); r.ice = k2StkThaw_(A, i, r.run, A.T, r.life.d || A.end); r.t = i.sk === "cnt" ? k2StkT_(E, A, i) : NaN; r.why = A.k0 ? null : k2StkWhy_(E, A, i, pd); }
  if (!i.flow || i.sk === "old") r.seen = k2StkSeen_(E, i.n);
  return r;
}
const k2StkClk_ = (h) => { const m = Math.round(h * 60); return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
const k2StkLife_ = (E, i, x) => (x.sure ? k2StkWhen_(E, x) : k2Md_(x.to) + "까지 안 모자람(앱 예상 범위 끝 · 그때 " + k2StkE_(i, x.left) + " 남음)");
function k2ItemCardTxt_(E, r) {
  if (!r || !r.ok) return (r && r.why) || ""; const i = r.i, od = r.od, T = r.T, L = ["[" + i.dn + " · " + [i.vn, i.loc, i.foh ? "FOH" : "", r.stamp + " 기준"].filter(Boolean).join(" · ") + "]"], thaw = (d) => (i.thaw ? "(해동 " + i.thaw + "일 → " + k2Md_(k2StkUse_(i, d)) + "부터 씀)" : "");
  if (r.pre) L.push("- " + r.pre); if (i.hid) L.push("- 발주 화면에서 숨긴 품목(추천 · 86 표시 안 함)");
  const came = i.at > 0 && !r.k0 ? " · 오늘 입고 " + k2StkQ_(i, i.at) + (!(i.st === i.st) ? "" : i.ain ? " 들어 있음" : " 아직 안 넣은 값") : "";
  if (i.flow) L.push("- 재고 " + (r.k0 ? k2StkE_(i, r.run[0].m) + "(예상 · 예전 화면에서 이어 봄)" : i.sk === "cnt" ? k2StkQ_(i, i.st - i.wip) + "(오늘" + (r.t === r.t ? " " + k2StkClk_(r.t) : "") + " 셈)" + (i.wip > 0 ? " + 꺼내 두고 쓰는 것 약 " + k2StkE_(i, i.wip) + "(앱 셈에는 넣음)" : "") : k2StkSt_(i)) + came + (r.run[0].m - r.now >= 0.1 ? " · 지금(" + E.hm + ")쯤 약 " + k2StkE_(i, r.now) + "(그 뒤 팔린 몫을 뺀 어림)" : ""));
  else L.push("- 재고 " + (i.st === i.st ? k2StkSt_(i) : "모름(오늘 안 셌고 앱 예상도 없음)") + came);
  if (r.seen) {
    const s = r.seen.s, q = r.seen.in.slice(-6).map((x) => k2Md_(x.d) + " " + k2StkQ_(i, x.q)).join(" · "); if (!s) L.push("- 최근 " + r.seen.days + "일 동안 센 기록 없음" + (q ? " · 입고 " + q : ""));
    else if (i.sk !== "cnt") L.push("- 마지막으로 센 값: " + k2Md_(s.d) + " " + k2StkQ_(i, s.q) + "(" + k2Diff_(s.d, E.today) + "일 전)" + (q ? " · 그 뒤 입고 " + q : " · 그 뒤 입고 기록 없음"));
  }
  const come = k2StkIn_(i, T); if (come || i.calc) L.push("- 이미 시켜서 올 것: " + (come || "없음") + (come && i.thaw ? "(해동 " + i.thaw + "일 뒤부터 씀)" : "") + (r.pd.in > 0 && come ? "(이 안에 오늘 발주 " + k2StkQ_(i, r.pd.in) + "도 들어 있음)" : ""));
  if (i.flow) {
    const a = r.life, b = r.life2, c = r.dry, w = r.lifeW, wip = w ? "꺼내 둔 약 " + k2StkE_(i, i.wip) : ""; L.push("- 언제까지 가나: " + k2StkLife_(E, i, a) + (come ? "(올 것까지 넣은 셈" + (c.sure && (c.d !== a.d || !a.sure) ? " · 지금 있는 것만이면 " + k2StkWhen_(E, c) : "") + ")" : "") + (w && a.sure && !(w.sure && w.d === a.d) ? " · " + wip + "까지 쓰면 " + k2StkLife_(E, i, w) : "") + " · 지금 있는 재고는 " + E.hm + "부터 약 " + k2Num_(c.n, 1) + "일치" + (w ? "(꺼내 둔 것까지 쓰면 약 " + k2Num_(r.dryW.n, 1) + "일치)" : "") + (b ? " · 앱에 넣은 발주 " + k2StkO_(i, i.o) + "(" + k2Md_(r.pd.dl) + " 입고)" + (b.sure && b.d === a.d ? "는 그 뒤에 와서 못 막음" : "까지 들어오면 " + k2StkLife_(E, i, b)) : ""));
    L.push("- 날마다(그날 쓸 수 있는 재고→그날 쓸 양): " + r.run.map((x, k) => { const u = k2StkU_(i, x.u), all = k2StkU_(i, i.du[x.k]); return k2Md_(x.d) + " 재고 " + k2Num_(x.m, 1) + i.u + "→쓸 양 " + u + (k === 0 && u !== all ? "(센 뒤 남은 몫 · 하루 전체는 " + all + ")" : ""); }).join(" · ") + (w ? " · " + k2J_(wip, "은는") + " " + k2Md_(k2Add_(T, 1)) + "부터 뺌(앱은 내일 아침을 밀봉한 것만으로 봄)" : ""));
    if (r.ice) L.push("- 해동: " + k2StkIce_(i, r.ice));
  } else if (i.calc) L.push("- 하루 쓸 양 예상: " + i.du.slice(r.k0).map((u, k) => k2Md_(k2Add_(T, k)) + " " + k2StkU_(i, u)).join(" · "));
  const rec = r.rec, nx = r.nx, q = (x) => k2StkO_(i, x), odd = r.shut && rec === rec && rec !== nx.q, got = k2StkGot_(i, r.pd), off = k2StkOdd_(i, r.pd), cmp = r.shut || !(rec === rec) || !(got > 0) ? "" : got === rec ? "(추천대로)" : got < rec ? "(추천보다 " + q(rec - got) + " 적음)" : rec > 0 ? "(추천보다 " + q(got - rec) + " 많음)" : "(추천은 0)";
  // 화면 카드에 보이는 추천(rs 가 오면 그 값)이 여기서 말하는 추천과 다르면 까닭도 말한다
  const card = i.rs === i.rs ? i.rs : rec, cardWhy = !(i.rs === i.rs) ? "오늘 재고로 바로 셈한 값" : r.pd.in > 0 ? "오늘 주문이 이미 들어간 뒤 더 시킬 것" : k2Dow_(E.today) === 0 ? "일요일도 발주하는 날로 본 값" : i.sk === "fill" ? "예상 재고를 채울 때의 값으로 셈한 것" : "", also = (v) => (card === card && card !== v ? "화면 카드에는 " + q(card) + (cardWhy ? " · " + cardWhy : "") : "");
  L.push("- 발주: " + (r.shut ? od.why + " · 다음 발주 " + k2Md_(nx.d) + " 추천 " + q(nx.q) + "(사전발주 화면 값" + (also(nx.q) ? " · 오늘 " + also(nx.q) : "") + ") · " : rec === rec ? "추천 " + q(rec) + (also(rec) ? "(" + also(rec) + ")" : "") + (rec > 0 && !(got > 0) && !od.now && r.today ? "(오늘은 못 넣음)" : "") + " · " : "") + (got > 0 ? (i.o > 0 ? "넣은 값 " + q(i.o) : "발주 칸은 비었음") + (off ? " · MIS 주문은 " + q(got) : "") + cmp + (k2StkBad_(i, r.pd) ? " · " + k2StkBad_(i, r.pd) : (r.pd.in > 0 && !off ? " · MIS 주문에 들어감" : "") + " → " + k2Md_(r.pd.dl) + " 입고" + thaw(r.pd.dl)) : "넣은 값 없음"));
  L.push("- 발주일: " + (od.now ? "오늘 14:30까지 넣으면 " : (r.shut ? "" : od.why + " → 다음 발주 ") + k2Md_(od.od) + "에 넣으면 ") + k2Md_(od.dl) + " 입고" + thaw(od.dl) + " · 그다음 입고 " + k2Md_(od.nd) + (nx && !r.shut ? " · " + k2Md_(nx.d) + " 발주 추천은 " + q(nx.q) + "(사전발주 화면 값)" : ""));
  if (r.why) L.push("- " + (odd ? "오늘 재고로 바로 셈하면 " + q(rec) + "(사전발주 화면은 " + k2Md_(nx.d) + " 아침 예상 재고로 셈해 " + q(nx.q) + ") · " : "") + k2StkWhyTxt_(i, r.why));
  if (i.last && k2IsDay_(i.last[0])) L.push("- 지난 발주 " + k2Md_(i.last[0]) + " " + k2StkO_(i, i.last[1]) + (i.wk4 ? " · 최근 4주 " + i.wk4 + "번" : ""));
  const w = [i.g ? k2Num_(i.g) + "g" : "", i.ml ? k2Num_(i.ml) + "ml" : "", i.ea && !(i.ea === 1 && /^(ea|개)$/i.test(i.u)) ? k2Q_(i.ea) + "개" : ""].filter(Boolean), un = [w.length ? "1" + i.u + " = " + w.join(" · ") : "", i.box >= 1 ? "1" + (i.bl || "BOX") + " = " + k2Q_(i.box) + i.u : i.box > 0 ? "1" + i.u + " = " + k2Q_(1 / i.box) + (i.bl || "PK") : "", i.mult > 1 ? "발주는 " + k2Q_(i.mult) + i.u + " 묶음" : "", r.spec ? "규격 " + r.spec : "", i.shelf ? "유통 " + i.shelf + "일" : ""].filter(Boolean); if (un.length) L.push("- 단위: " + un.join(" · "));
  if (i.ua || i.ub) L.push("- 매출 100만원당 사용: " + [i.ua ? "수불 기준 " + k2Q_(i.ua) + i.u : "", i.ub ? "레시피 기준 " + k2Q_(i.ub) + i.u : ""].filter(Boolean).join(" · ") + (i.ua && i.ub && i.wa ? " (앱은 수불 " + Math.round(i.wa * 100) + "%로 섞음)" : ""));
  if (i.rk && !r.k0) L.push("- 카드 표시: " + i.rk); if (i.plain && !i.calc) L.push("- 재고 · 발주 칸만 있는 품목(쓸 양 계산 안 함)");
  return L.join("\n");
}

// ---------- 시트 기록: 센 값 · 발주 · 입고 ----------
// 한 품목의 지난 days 일: { it, u, rows:[{ d, s:{q,ts}, est, o, r, mis, in:[{q, src}], q 그날 입고 합, unk }], spans:[{ a, b, q0, q1, inn, use, eq 며칠치 영업, g 매출, bad, unk }] }
//  센 값 = 사람이 센 것만(예상으로 채운 est 는 아님). 입고 = MIS 입고(어제까지) → 없으면 그날 오기로 한 주문 + 매장 이동 + 손으로 적은 입고. 앱의 규칙(app.js stockOf · arrivalsOf · isMeat · addRowsOf)과 같다
function k2StkLog_(E, name, days) {
  const it = k2StkRow_(E, name); if (!it) return null; const T = E.today, a = k2Add_(T, -days), back = k2Add_(a, -7), keys = ["itemCfg", "vendorCfg", "forecast", "closeDay", "misPush", "hourShare"]; // 7일 앞부터: 창 안에 들어온 것을 시킨 날까지
  k2Range_(back, T, 90).forEach((d) => ["input.", "misOrder.", "misRecv.", "recvAdd."].forEach((p) => keys.push(p + d))); k2Range_(k2Add_(back, -5), k2Add_(T, 5), 110).forEach((d) => keys.push("misXfer." + d)); E.kv.need(keys);
  const nm = [it.key].concat(it.names), C = k2Obj_(E, "itemCfg"), c = C[it.key] || C[it.name] || {}, pack = Number(c.pack) > 1 ? Number(c.pack) : 0, box = Number(c.box) > 0 ? Number(c.box) : pack ? 1 / pack : 0, thaw = Number(c.thaw) || 0, mine = (r) => it.codes.indexOf(String(r.code)) >= 0, num = (v) => { const x = k2V_(v); return x === x ? x : 0; };
  const inp = (d) => { const m = k2Obj_(E, "input." + d); for (let k = 0; k < nm.length; k++) if (m[nm[k]]) return m[nm[k]]; return null; };
  // 박스로 세는 품목 칸에 팩 수를 적은 것(7 이상이고 박스 수로 나누어떨어짐)은 박스로 고쳐 읽는다
  const stock = (v) => { let b = k2V_(v.s); if (box > 1 && b >= 7 && Math.abs(b / box - Math.round(b / box)) < 1e-9) b = b / box; return b * (box || 1); }, cnt = (d) => { const r = inp(d); if (!r || r.est || !(k2V_(r.s) === k2V_(r.s))) return null; const h = String(r.t || "").indexOf(d) === 0 ? k2StkHh_(r.t) : NaN; return { d: d, q: stock(r), h: h === h ? h : 10, ts: h === h ? String(r.t).slice(-5) : "" }; };
  const has = (k) => Array.isArray(k2Obj_(E, k).rows), mo = (x) => k2Rows_(E, "misOrder." + x).filter((r) => mine(r) && num(r.qty) > 0), push = k2Obj_(E, "misPush"), typed = (x) => { const r = inp(x); return r ? num(r.o) : 0; };
  const fin = (x) => { const m = k2Obj_(E, "misOrder." + x), at = k2At_(m.at); return has("misOrder." + x) && (at >= k2At_(x + " 14:30") || (push.date === x && push.status === "done" && at > k2At_(push.doneAt))); }, known = (x) => has("misOrder." + x) || Object.keys(k2Obj_(E, "input." + x)).filter((k) => num((k2Obj_(E, "input." + x)[k] || {}).o) > 0).length >= 3;
  const ords = k2Once_(E, "stk.ords|" + it.key + "|" + days, () => { const o = new Map(); k2Range_(back, T, 90).forEach((x) => { const m = mo(x), t = typed(x), l = []; if (m.length && (fin(x) || !(t > 0))) m.forEach((r) => { const y = String(r.deliv || "").slice(0, 10); l.push({ d: k2IsDay_(y) && y > x ? y : k2StkDl_(E, it.vendor, x), q: num(r.qty), x: x }); }); else if (t > 0 && !fin(x)) l.push({ d: k2StkDl_(E, it.vendor, x), q: t, x: x }); o.set(x, l); }); return o; });
  const all = []; ords.forEach((l) => l.forEach((y) => all.push(y))); const cap = 5 * Math.max.apply(null, [0].concat(all.map((x) => x.q))), rv = (y) => k2Rows_(E, "misRecv." + y).filter((r) => mine(r) && num(r.qty) !== 0), recvOn = (y) => y < T && has("misRecv." + y) && !(cap > 0 && rv(y).some((r) => Math.abs(num(r.qty)) > cap));
  // 매장 이동: 손으로 적은 '사내이송'과 MIS 이동이 앞뒤 5일 안에 같은 방향 · 같은 양이면 한 건
  const xf = (x) => k2Rows_(E, "misXfer." + x).filter((r) => mine(r) && num(r.qty) !== 0), hand = (x) => k2Rows_(E, "recvAdd." + x).filter((r) => nm.indexOf(r.key) >= 0 && num(r.q) !== 0), dup = new Set();
  k2Range_(back, T, 90).forEach((x) => hand(x).forEach((r) => { if (!/^사내이송/.test(r.note || "") || xf(x).length) return; const q = num(r.q), near = []; for (let j = -5; j <= 5; j++) if (j) xf(k2Add_(x, j)).forEach((m) => { if (num(m.qty) * q > 0 && !dup.has(m)) near.push(m); }); const one = near.filter((m) => Math.abs(num(m.qty) - q) < 1e-6)[0]; if (one) dup.add(one); else if (near.length && Math.abs(k2Sum_(near.map((m) => num(m.qty))) - q) < 1e-6) near.forEach((m) => dup.add(m)); }));
  const ins = (y) => (recvOn(y) ? rv(y).map((r) => ({ q: num(r.qty), src: "MIS 입고" })) : all.filter((o) => o.d === y).map((o) => ({ q: o.q, src: y > T ? "예정" : "주문 기준" })))
    .concat(hand(y).filter((r) => !(/^사내이송/.test(r.note || "") && xf(y).length) && !(recvOn(y) && rv(y).some((m) => Math.abs(num(m.qty) - num(r.q)) < 1e-6))).map((r) => ({ q: num(r.q), src: String(r.note || "손으로 적은 입고").slice(0, 30) })), xf(y).filter((r) => !dup.has(r)).map((r) => ({ q: num(r.qty), src: "매장 이동" })));
  const inn = new Map(k2Range_(k2Add_(a, -1), T, 90).map((y) => [y, ins(y)])), sum = (y) => k2Sum_((inn.get(y) || []).map((x) => x.q)), lost = (y) => !recvOn(y) && y <= T && k2Range_(k2Add_(y, -7), k2Add_(y, -1), 7).some((x) => k2StkIsO_(E, it.vendor, x) && k2StkDl_(E, it.vendor, x) === y && !known(x));
  const cs = k2Range_(a, T, 90).map(cnt).filter(Boolean);
  // 그날 입고 전에 센 값인가: 해동 품목은 10시 전, 그 밖은 새벽 4~9시. 단 앞 셈 + 그 사이 입고보다 많으면 입고까지 센 것
  cs.forEach((x, k) => { x.pre = (x.h < 10 && thaw > 0) || (x.h >= 4 && x.h < 9); if (!x.pre || !(sum(x.d) > 0)) return; const p = cs[k - 1]; if (!p || k2Diff_(p.d, x.d) > 7) return; let q = p.q; k2Range_(p.d, x.d, 9).forEach((y) => { if (y < x.d && (p.pre ? y >= p.d : y > p.d)) q += sum(y); }); if (x.q > q + Math.max(0.5, 0.3 * sum(x.d))) x.pre = false; });
  const F = k2Obj_(E, "forecast"), CD = k2Obj_(E, "closeDay"), G = (d) => { const f = F[d] || {}; return num(f.act) || (CD.day === d ? num(CD.final) || num(CD.gross) : 0) || num(f.fc); }, left = (x) => (x.h <= K2_STK.open ? 1 : 1 - k2StkCum_(E, x.d, x.h)), spans = [];
  for (let k = 1; k < cs.length; k++) {
    const p = cs[k - 1], x = cs[k], ys = k2Range_(p.d, x.d, 90).filter((y) => (p.pre ? y >= p.d : y > p.d) && (x.pre ? y < x.d : y <= x.d)), q = k2Sum_(ys.map(sum)), mid = k2Range_(p.d, x.d, 90).slice(1, -1), gs = [G(p.d)].concat(mid.map(G), [G(x.d)]), use = p.q + q - x.q, eq = left(p) + mid.length + 1 - left(x);
    spans.push({ a: p.d, b: x.d, q0: p.q, q1: x.q, inn: q, use: use, eq: eq, last: x.pre ? 0 : sum(x.d), g: gs.every((v) => v > 0) ? left(p) * gs[0] + k2Sum_(gs.slice(1, -1)) + (1 - left(x)) * gs[gs.length - 1] : 0, bad: use < -0.3, unk: ys.some(lost) });
  }
  const rows = k2Range_(a, T, 90).map((d) => { const r = inp(d), m = mo(d), i = inn.get(d) || []; return { d: d, s: cs.filter((x) => x.d === d)[0] || null, est: r && r.est && k2V_(r.s) === k2V_(r.s) ? stock(r) : null, o: typed(d), r: r ? num(r.r) : 0, mis: m.length ? k2Sum_(m.map((x) => num(x.qty))) : has("misOrder." + d) ? 0 : null, in: i, q: k2Sum_(i.map((x) => x.q)), unk: lost(d) }; });
  return { it: it, u: it.unit, box: box, bl: pack ? c.packLabel || "PK" : "BOX", a: a, T: T, rows: rows, spans: spans };
}
// 마지막으로 센 값과 그 뒤 입고(재고를 모르는 품목 카드용): 3주에서 못 찾으면 두 달까지
function k2StkSeen_(E, name) {
  let g = null, c = [], days = 21; for (; days <= 60; days += 39) { g = k2StkLog_(E, name, days); if (!g) return null; c = g.rows.filter((r) => r.s); if (c.length || days === 60) break; }
  const s = c[c.length - 1]; return { days: days, s: s ? { d: s.d, q: s.s.q } : null, in: g.rows.filter((r) => r.q !== 0 && (!s || (s.s.pre ? r.d >= s.d : r.d > s.d))).map((r) => ({ d: r.d, q: r.q })) };
}
// 지난 기록과 센 값 사이 하루 사용. 맞지 않는 구간(음수 · 입고를 모르는 구간)은 평균에서 뺀다
function k2ItemHist_(E, name, days) {
  const n = Math.min(60, Math.max(3, Math.round(Number(days) || 14))), g = k2StkLog_(E, name, n); if (!g) return { ok: false, why: "'" + String(name).slice(0, 40) + "' 은(는) 발주 품목에 없음" };
  const rows = g.rows.filter((r) => r.s || r.est != null || r.o > 0 || r.mis > 0 || r.in.length); if (!rows.length) return { ok: false, why: g.it.dn + " · 최근 " + n + "일 센 값 · 발주 · 입고 기록이 없음" };
  const A = k2App_(E), i = A.ok ? k2Item_(E, g.it.name) : {}, u = { u: i.u || g.u, ou: i.ou || g.u, box: g.box, bl: g.bl, mult: i.mult || 1 }, good = g.spans.filter((x) => !x.bad && !x.unk && x.eq > 0.2), use = k2Sum_(good.map((x) => Math.max(0, x.use))), eq = k2Sum_(good.map((x) => x.eq)), gg = good.filter((x) => x.g > 0);
  const p100 = gg.length ? k2Sum_(gg.map((x) => Math.max(0, x.use))) / (k2Sum_(gg.map((x) => x.g)) / 1e6) : NaN; g.spans.forEach((x) => { x.per = x.eq > 0.2 ? x.use / x.eq : NaN; x.p100 = x.g > 0 ? x.use / (x.g / 1e6) : NaN; const usual = p100 * x.g / 1e6; x.odd = gg.length >= 4 && !x.bad && !x.unk && x.eq >= 0.5 && usual > 0 && Math.abs(x.use / usual - 1) >= 0.5 && Math.abs(x.use - usual) >= Math.max(2, 0.5 * use / eq) ? x.use / usual : 0; x.late = x.odd > 1 && x.last > 0 && x.use >= x.last && Math.abs(x.use - x.last - usual) < Math.abs(x.use - usual) ? x.use - x.last : NaN; });
  return { ok: true, n: g.it.name, dn: i.dn || g.it.dn, vn: g.it.vn, unit: u, days: n, from: g.a, to: g.T, cnt: g.rows.filter((r) => r.s).length, rows: rows, spans: g.spans, good: good.length, use: use, avg: eq > 0 ? use / eq : NaN, p100: p100, recv: k2Sum_(g.rows.map((r) => r.q)), appAvg: i.calc ? k2Avg_(i.du) : NaN };
}
function k2ItemHistTxt_(E, r) {
  if (!r || !r.ok) return (r && r.why) || ""; const u = r.unit, Q = (q) => k2StkQ_(u, q), sp = new Map(r.spans.map((x) => [x.b, x])), f = (x) => k2Num_(x, 1);
  const L = ["[" + r.dn + (r.vn ? "(" + r.vn + ")" : "") + " 지난 " + r.days + "일 기록 · " + k2Md_(r.from) + "~" + k2Md_(r.to) + " · 앱에 넣은 재고 · 발주와 MIS 주문 · 입고] 센 날 " + r.cnt + "번 · 입고 합 " + Q(r.recv) + (r.good ? " · 센 값 사이에 쓴 양 하루 평균 " + f(r.avg) + u.u + (r.p100 === r.p100 ? " · 매출 100만원당 " + k2Q_(r.p100) + u.u : "") + " (맞는 구간 " + r.good + "개 · 모두 " + f(r.use) + u.u + ")" : " · 하루 사용은 셈할 구간 없음") + (r.appAvg === r.appAvg ? " · 앱이 보는 앞으로 하루 평균 " + f(r.appAvg) + u.u : "")];
  r.rows.slice().reverse().slice(0, 30).forEach((d) => {
    const x = d.s && sp.get(d.d), b = []; if (d.s) b.push("셈 " + Q(d.s.q) + (d.s.ts ? "(" + d.s.ts + (d.s.pre && d.q ? " · 입고 전" : "") + ")" : "")); else if (d.est != null) b.push("예상으로 채움 " + Q(d.est) + "(센 값 아님)");
    if (d.o > 0) b.push("발주 " + k2StkO_(u, d.o) + (d.r > 0 && d.r !== d.o ? "(추천 " + k2StkO_(u, d.r) + ")" : "") + (d.mis != null && d.mis !== d.o ? " · MIS 주문은 " + (d.mis ? k2StkO_(u, d.mis) : "없음") : "")); else if (d.mis > 0) b.push("MIS 주문 " + k2StkO_(u, d.mis));
    if (d.in.length) b.push("입고 " + Q(d.q) + (d.in.some((y) => y.src !== "MIS 입고") ? "(" + Array.from(new Set(d.in.map((y) => y.src))).join(" + ") + ")" : ""));
    if (x) b.push(x.unk ? k2Md_(x.a) + " 셈부터는 입고 기록이 빠져 사용을 모름" : x.bad ? k2Md_(x.a) + " 셈 + 입고보다 " + f(-x.use) + u.u + " 많음(입고가 빠졌거나 잘못 센 값)" : k2Md_(x.a) + " 셈부터 " + f(Math.max(0, x.use)) + u.u + " 씀" + (x.per === x.per && Math.abs(x.eq - 1) > 0.15 ? "(하루 " + f(Math.max(0, x.per)) + u.u + ")" : "") + (x.odd ? "(매출에 견줘 평소의 " + f(x.odd) + "배" + (x.late === x.late ? " · 그날 입고 " + Q(x.last) + "를 아직 안 넣고 센 값이면 " + f(x.late) + u.u : "") + ")" : ""));
    if (d.unk) b.push("그날 입고 기록 없음"); L.push("- " + k2Md_(d.d) + " " + b.join(" · "));
  });
  if (r.rows.length > 30) L.push("- 그 앞 " + (r.rows.length - 30) + "일 기록은 줄임"); return L.join("\n");
}

// ---------- 오늘 발주 점검 ----------
// { d 발주일, n 추천이나 넣은 값이 있는 품목 수, same, less, none, more, extra(추천 0인데 넣음), free(추천 계산이 없는데 넣음), off(그날 발주가 없는 업체), typed 넣은 품목 수 · typedV 업체별, inn MIS 주문에 든 품목 수, mis(발주 칸과 MIS 주문이 다른 것), gw, open, next }
//  줄 = { i, rec, o 발주 칸, e 오늘 주문한 양(MIS 주문이 있으면 그 값 · 없으면 o), diff = e − rec, days 차이가 며칠치인가, odd 묶음 단위가 안 맞음, f 넣은 대로면 그다음 입고 전에 처음 모자라는 날 }
function k2OrderChk_(E) {
  const A = k2App_(E); if (!A.ok) return A; if (A.lag) return { ok: false, why: "폰 화면이 " + k2Md_(A.day) + " 것이라 오늘 발주 칸을 볼 수 없음 · 앱을 새로 열면 됨" }; k2StkLoad_(E);
  const D = A.day, G = { same: [], less: [], none: [], more: [], extra: [] }, free = [], off = [], mis = []; let inn = 0;
  A.items.filter((i) => !i.hid).forEach((i) => {
    const pd = k2StkPend_(E, A, i), e = k2StkGot_(i, pd), rec = i.flow ? k2StkRec_(E, A, i, pd) : NaN; if (pd.in > 0) inn++; if (k2StkOdd_(i, pd)) mis.push({ i: i, o: i.o, e: e }); if (!(e > 0) && !(rec > 0)) return; if (!k2StkIsO_(E, i.v, D)) { off.push({ i: i, rec: rec, o: i.o, e: e }); return; } if (!(rec === rec)) { free.push({ i: i, o: i.o, e: e }); return; }
    const w = k2StkWin_(E, A, i), use = k2StkUse_(i, w.dl), diff = e - rec, avg = k2Avg_(i.du), f = k2StkFirst_(k2StkRun_(E, A, i, pd.q > 0 ? { add: [[k2StkUse_(i, pd.dl), pd.q]] } : null), use, k2Add_(k2StkUse_(i, w.nd), -1));
    G[Math.abs(diff) < 0.02 ? "same" : !(e > 0) ? "none" : diff < 0 ? "less" : rec > 0 ? "more" : "extra"].push({ i: i, rec: rec, o: i.o, e: e, diff: diff, days: avg > 0 ? Math.abs(k2StkS_(i, diff)) / avg : 0, odd: e > 0 && i.mult > 1 && i.ou === i.u && Math.abs(e / i.mult - Math.round(e / i.mult)) > 1e-6, f: f, pd: pd });
  });
  // 그대로 두면 다음 입고 전에 모자라는 것부터, 그다음 차이가 큰 것(며칠치)부터
  Object.keys(G).forEach((k) => G[k].sort((a, b) => (a.f ? 0 : 1) - (b.f ? 0 : 1) || (a.f && b.f && a.f.d !== b.f.d ? (a.f.d < b.f.d ? -1 : 1) : 0) || b.days - a.days));
  return Object.assign({ ok: true, d: D, today: D === E.today, stamp: A.stamp, pre: A.pre, open: D > E.today || E.hr < K2_STK.cut, n: k2Sum_(Object.keys(G).map((k) => G[k].length)), typed: A.items.filter((i) => i.o > 0).length, typedV: k2StkCnt_(A.items.filter((i) => i.o > 0)), est: k2Sum_(Object.keys(G).map((k) => G[k].filter((x) => x.rec > 0 && x.i.sk !== "cnt").length)), free: free, off: off, inn: inn, mis: mis, gw: k2StkGw_(E), sun: k2Dow_(D) === 0, next: k2OrderNext_(E) }, G);
}
// 다음 발주일 추천(폰이 보낸 사전발주 화면 값): { ok, stamp, days:[{ d, n, rows:[{ i, q, dl }], byV }] }. 14:30 뒤나 일요일의 '뭐 시켜야 해?'
function k2OrderNext_(E) {
  const A = k2App_(E); if (!A.ok) return A; if (A.lag) return { ok: false, why: "폰 화면이 " + k2Md_(A.day) + " 것이라 다음 발주 추천을 볼 수 없음 · 앱을 새로 열면 됨" };
  const by = new Map(); A.items.filter((i) => !i.hid && i.nx).forEach((i) => { const a = by.get(i.nx.d) || []; by.set(i.nx.d, a); if (i.nx.q > 0) a.push({ i: i, q: i.nx.q, dl: i.nx.dl }); }); if (!by.size) return { ok: false, why: "다음 발주일 추천은 이 폰 자료에 없음" };
  const days = Array.from(by.keys()).sort().map((d) => { const byV = k2StkCnt_(by.get(d).map((r) => r.i)), at = (r) => byV.findIndex((x) => x.v === r.i.v), avg = (r) => k2StkS_(r.i, r.q) / (k2Avg_(r.i.du) || 1);
    return { d: d, n: by.get(d).length, byV: byV, rows: by.get(d).sort((a, b) => at(a) - at(b) || avg(b) - avg(a)) }; });
  return { ok: true, stamp: A.stamp, day: A.day, open: k2StkOrd_(E, "-").now, days: days };
}
function k2OrderNextTxt_(E, r) {
  if (!r || !r.ok) return (r && r.why) || ""; const st = (i, d) => { const m = i.am[k2Diff_(r.day, d) - 1]; return m == null ? k2StkSt_(i) : k2StkE_(i, m); }, L = ["[다음 발주 추천 · 사전발주 화면 값 · " + r.stamp + " 기준] " + r.days.map((x) => k2Md_(x.d) + " 발주 " + x.n + "개").join(" · "), (k2Dow_(r.day) ? "- 오늘 발주는 넣은 값대로" + (r.open ? ", 아직 안 넣은 것은 추천대로 넣는다고" : "") + " 보고 셈한 값 · " : "- ") + "재고는 그 발주일 아침 예상 값(그날 들어올 것까지)"];
  r.days.forEach((x) => k2StkSec_(L, k2Md_(x.d) + " 발주", x.rows, (y) => k2StkNm_(y.i) + " 추천 " + k2StkO_(y.i, y.q) + (y.dl ? " → " + k2Md_(y.dl) + " 입고" : "") + " · 재고 " + st(y.i, x.d), k2StkByV_(x.byV)));
  return L.join("\n");
}
function k2OrderChkTxt_(E, r) {
  if (!r || !r.ok) return (r && r.why) || ""; const L = [], q = (x, v) => k2StkO_(x.i, v), day = (r.today ? "오늘 " : "") + k2Md_(r.d), late = r.open || r.sun ? "" : " · 발주 마감(14:30)이 지나 더 넣으려면 다음 발주일에";
  const mis = (x) => Math.abs(x.e - x.o) > 0.02, gap = (x) => [x.e > 0 ? q(x, Math.abs(x.diff)) + (x.diff < 0 ? " 적음" : " 많음") : "", x.days >= 0.05 ? "약 " + k2Num_(x.days, 1) + "일치" : ""].filter(Boolean).join(" · ");
  const line = (x) => k2StkNm_(x.i) + " 추천 " + q(x, x.rec) + " · " + (x.o > 0 ? "넣음 " + q(x, x.o) : x.e > 0 ? "발주 칸은 비었음" : "안 넣음") + (mis(x) ? " · MIS 주문은 " + q(x, x.e) : "") + (gap(x) ? "(" + gap(x) + ")" : "") + (x.odd ? " · " + k2Q_(x.i.mult) + x.i.u + " 묶음이 아님" : "") + (x.pd.lost ? " · MIS 주문에 없음" : "") + " · 재고 " + k2StkSt_(x.i) + (x.f && x.diff < 0 ? " → 그대로면 " + k2StkWhen_(E, x.f) : "");
  const sec = (t, a, f, tail) => k2StkSec_(L, t, a, f || line, tail);
  L.push("[발주 점검 · " + day + " 발주 · " + r.stamp + " 기준] " + (r.n ? "추천이나 넣은 값이 있는 품목 " + r.n + "개: 추천대로 " + r.same.length + "개 · 적게 " + r.less.length + "개 · 안 넣음 " + r.none.length + "개 · 많이 " + r.more.length + "개 · 추천 0인데 넣음 " + r.extra.length + "개" : r.sun ? "일요일은 발주 없음" : "추천도 넣은 값도 없음") + (r.typed || !r.sun ? " · 발주 칸에 넣은 품목 모두 " + r.typed + "개" + k2StkByV_(r.typedV) : "") + (r.inn ? " · MIS 주문에 든 것 " + r.inn + "개" : "") + (r.est ? " · 추천 가운데 " + r.est + "개는 오늘 안 세서 예상 재고로 낸 값" : "") + (r.today && !r.sun ? " · " + r.gw.txt : "") + late);
  if (r.pre) L.push("- " + r.pre); const bad = r.less.concat(r.none), hot = bad.filter((x) => x.f), odd = r.same.concat(r.more, r.extra).filter((x) => x.odd);
  if (r.n) L.push(bad.length ? "- 그대로면 다음 입고 전에 모자랄 것 " + hot.length + "개" + (hot.length ? ": " + hot.map((x) => x.i.dn).join(", ") : "") : "- 추천보다 적게 넣거나 빠진 것 없음");
  if (r.mis.length) L.push("- 발주 칸에 넣은 값과 MIS 주문이 다른 것 " + r.mis.length + "개 · 실제 주문은 MIS 쪽이라 개수를 그 값으로 셈");
  sec("추천보다 적게 넣은 것", r.less); sec("추천이 있는데 안 넣은 것", r.none); sec("추천보다 많이 넣은 것", r.more); sec("추천은 0인데 넣은 것", r.extra);
  sec("추천대로 넣은 것", r.same, (x) => k2StkNm_(x.i) + " " + q(x, x.e) + (mis(x) ? "(MIS 주문 · 발주 칸은 " + (x.o > 0 ? q(x, x.o) : "비었음") + ")" : "") + (x.pd.lost ? " · MIS 주문에 없음" : ""));
  sec("묶음 단위가 안 맞는 것", odd, (x) => x.i.dn + " " + q(x, x.e) + "(" + k2Q_(x.i.mult) + x.i.u + " 묶음)"); sec("추천 계산이 없는데 넣은 것", r.free, (x) => x.i.dn + " " + q(x, x.e));
  sec("MIS 주문이 발주 칸과 다른 것", r.mis, (x) => x.i.dn + " 발주 칸 " + (x.o > 0 ? q(x, x.o) : "비었음") + " → MIS 주문 " + q(x, x.e));
  const rest = [], vs = new Map(); r.off.forEach((x) => vs.set(x.i.v, (vs.get(x.i.v) || []).concat([x])));
  vs.forEach((a, v) => { const od = k2StkNext_(E, v, k2Add_(r.d, 1)), put = a.filter((x) => x.e > 0); if (r.sun && !put.length) return; rest.push("- " + k2Vn_(v) + " " + k2Md_(r.d) + " 발주 없음 · 다음 발주 " + k2Md_(od) + " → " + k2Md_(k2StkDl_(E, v, od)) + " 입고: " + (put.length ? "그런데 넣은 것 " + put.map((x) => x.i.dn + " " + q(x, x.e)).join(", ") + " · " : "") + "그때 추천 " + a.filter((x) => (x.i.nx ? x.i.nx.q : x.rec) > 0).length + "개"); });
  if (rest.length) L.push("■ 발주 안 받는 업체 " + rest.length + "곳", ...rest); if ((!r.open || r.sun) && r.next.ok) r.next.days.forEach((x) => sec("다음 발주 " + k2Md_(x.d) + " 추천", x.rows, (y) => y.i.dn + " " + k2StkO_(y.i, y.q), "(사전발주 화면 값)"));
  return L.join("\n");
}

// ---------- 매출이 바뀌면 (어림) ----------
// 하루 사용과 매출의 직선(평일 예상 값들에서): 매출이 는 만큼 다 느는 품목이 아니라 날마다 비슷하게 나가는 몫이 있는 품목도 있다. 공휴일처럼 혼자 벗어난 날은 빼고 맞춘다
function k2StkFit_(A, i) {
  const p = []; i.du.forEach((u, k) => { const d = k2Add_(A.day, k), v = k2StkV_(A, d) / 1e6; if (v > 0 && k2Dow_(d) % 6) p.push([v, u]); });
  const fit = (q) => { const mx = k2Avg_(q.map((x) => x[0])), my = k2Avg_(q.map((x) => x[1])), sxx = k2Sum_(q.map((x) => Math.pow(x[0] - mx, 2))), b = k2Sum_(q.map((x) => (x[0] - mx) * (x[1] - my))) / sxx, a = my - b * mx; return { a: a, b: b, e: k2Sum_(q.map((x) => Math.pow(x[1] - a - b * x[0], 2))), ok: sxx > 0.01 * mx * mx, my: my }; };
  if (p.length < 3) return null; let f = fit(p); if (p.length > 3 && Math.sqrt(f.e / p.length) > 0.02 * f.my) p.map((_, k) => fit(p.filter((x, j) => j !== k))).forEach((g) => { if (g.ok && g.e < f.e) f = g; });
  return f.ok && f.b > 0 && Math.sqrt(f.e / p.length) < 0.1 * f.my ? f : null;
}
// spec { d, gross } 그날 매출이 gross 일 때 · { pct, d } 모든 날(또는 그날) 매출이 pct% 바뀔 때, until 까지 모자람을 봄. 앱 추천은 그대로 두고 매출이 바뀐 몫만 다시 셈한 어림
//  up = 추천이 느는 것 { i, rec, rec1, more 넣은 값에서 더 넣을 양 } · down = 줄여도 되는 것 · late = 다음 발주가 오기 전에 새로 바닥나는 것 · next = 다음 발주에 넣으면 되는 것 · same = 매출이 그대로여도 모자라는 것
function k2WhatIf_(E, spec) {
  const A = k2App_(E), p = spec || {}; if (!A.ok) return A; k2StkLoad_(E); const g = k2V_(p.gross), pct = k2V_(p.pct), d = k2IsDay_(p.d) ? p.d : "", day1 = E.hr >= K2_STK.close ? k2Add_(A.T, 1) : A.T;
  if (g > 0 && !d) return { ok: false, why: "어느 날 매출인지 모름" }; if (!(g > 0) && !(pct === pct && pct >= -100)) return { ok: false, why: "매출이 얼마로 바뀌는지 모름" };
  if (d && (d < A.T || d > A.end)) return { ok: false, why: k2Md_(d) + "은 앱이 하루 사용을 내다보는 날(" + k2Md_(A.T) + "~" + k2Md_(A.end) + ")이 아님" }; if (g > 0 && !k2StkV_(A, d)) return { ok: false, why: k2Md_(d) + " 매출 예상이 앱에 없어 견줄 수 없음" };
  const mul = (x) => (d && x !== d ? 1 : g > 0 ? g / k2StkV_(A, x) : 1 + pct / 100), ask = k2IsDay_(p.until) && p.until >= A.T ? p.until : d || k2Add_(A.T, 3), to = ask > A.end ? A.end : ask, from = to > A.T ? day1 : A.T, R = { up: [], down: [], late: [], next: [], same: [] }; let n = 0, fits = 0;
  A.items.filter((i) => !i.hid && i.flow).forEach((i) => {
    n++; const f = k2StkFit_(A, i), v = (x) => k2StkV_(A, x) / 1e6, u1 = (k) => { const x = k2Add_(A.day, k), m = mul(x), s = !f ? 0.9 : Math.min(1, Math.max(0, f.b * v(x) / (f.a + f.b * v(x)))); return i.du[k] * Math.max(0, 1 + s * (m - 1)); }; if (f) fits++;
    const pd = k2StkPend_(E, A, i), od = k2StkOrd_(E, i.v), use = k2StkUse_(i, od.dl), nx = k2StkUse_(i, od.nd), add = pd.q > 0 ? [[k2StkUse_(i, pd.dl), pd.q]] : [], f0 = k2StkFirst_(k2StkRun_(E, A, i, { add: add }), from, to), run = k2StkRun_(E, A, i, { add: add, use: u1 }), f1 = k2StkFirst_(run, from, to);
    const x = { i: i, o: k2StkGot_(i, pd), thin: k2StkFirst_(run, use, to < nx ? to : k2Add_(nx, -1)), u0: d ? i.du[k2Diff_(A.day, d)] : 0, u1: d ? u1(k2Diff_(A.day, d)) : 0, f: f1, od: od, use: use };
    if (od.now && od.od === A.day && !A.k0 && i.post > 0) { // 오늘 발주를 아직 넣을 수 있을 때: 두 기간에 쓸 양을 바뀐 비율로 늘려 같은 식으로
      const w = k2StkWin_(E, A, i), a = k2StkUse_(i, w.dl), b = k2StkUse_(i, w.nd), rate = (s, e) => { const ks = i.du.map((_, k) => k).filter((k) => k2Add_(A.day, k) >= s && k2Add_(A.day, k) < e), o = k2Sum_(ks.map((k) => i.du[k])); return o > 0 ? k2Sum_(ks.map(u1)) / o : 1; }, pre = i.pre * rate(A.day, a), post = i.post * rate(a, b), inc = Math.max(0, k2Sum_(i.arr.map((y) => y[1])) - pd.in) + (i.ain ? 0 : i.at);
      x.rec = k2StkRec_(E, A, i, pd); x.rec1 = Math.max(0, x.rec + k2StkCalc_(i, inc, { pre: pre, post: post, ss: i.ss * (pre + post) / (i.pre + i.post) }).q - k2StkCalc_(i, inc).q); x.more = Math.max(0, x.rec1 - x.o);
      if (x.rec1 > x.rec) R.up.push(x); else if (x.rec1 < x.rec) R.down.push(x);
    }
    if (f0 && f1) R.same.push(x); else if (f1 && f1.d < use) R.late.push(x); else if (f1 && !(od.now && x.rec1 > x.rec)) { x.add = k2StkAdd_(i, run, use, to < nx ? to : k2Add_(nx, -1)); R.next.push(x); }
  });
  const near = (a, b) => (a.f && b.f ? (a.f.d < b.f.d ? -1 : a.f.d > b.f.d ? 1 : a.f.h - b.f.h) : a.f ? -1 : b.f ? 1 : 0), gap = (x) => k2StkS_(x.i, Math.abs(x.rec1 - x.rec)) / (k2Avg_(x.i.du) || 1);
  R.up.sort((a, b) => (b.more > 0 ? 1 : 0) - (a.more > 0 ? 1 : 0) || near(a, b) || gap(b) - gap(a)); R.down.sort((a, b) => gap(b) - gap(a)); R.late.sort(near); R.next.sort(near); R.same.sort(near);
  const w = k2StkOrd_(E, "-"); return Object.assign({ ok: true, d: d, pct: g > 0 ? (g / k2StkV_(A, d) - 1) * 100 : pct, days: (d ? [d] : k2Range_(A.T, to, 8)).map((x) => ({ d: x, v0: k2StkV_(A, x), v1: k2StkV_(A, x) * mul(x) })), until: to, stamp: A.stamp, n: n, fits: fits, now: w.now, win: w, est: true }, R);
}
function k2WhatIfTxt_(E, r) {
  if (!r || !r.ok) return (r && r.why) || ""; const L = [], q = (x, v) => k2StkO_(x.i, v), up = r.up.filter((x) => x.more > 0), done = r.up.filter((x) => !(x.more > 0)), use = (x) => (r.d ? " · " + k2Md_(r.d) + " 쓸 양 " + k2StkU_(x.i, x.u0) + "→" + k2StkU_(x.i, x.u1) : ""), end = (x) => (x.f ? k2StkWhen_(E, x.f) : "");
  const sg = (r.pct > 0 ? "+" : "") + k2Num_(r.pct, 1) + "%", days = r.days.filter((x) => x.v0 > 0);
  L.push("[매출이 바뀌면 · 어림 · " + (r.d ? k2Md_(r.d) + " " : "날마다 ") + sg + (days.length ? ": " + days.map((x) => (r.d ? "" : k2Md_(x.d) + " ") + k2Man_(x.v0) + "→" + k2Man_(x.v1)).join(" · ") : "") + " · " + r.stamp + " 기준] 재고를 아는 품목 " + r.n + "개를 " + k2Md_(r.until) + "까지 다시 셈 · 하루 쓸 양은 품목마다 매출에 따라 느는 몫만 바꿈");
  if (r.now) L.push("- 오늘 추천이 느는 것 " + r.up.length + "개(그 가운데 더 넣어야 할 것 " + up.length + "개) · 줄여도 되는 것 " + r.down.length + "개" + (r.d && r.d >= r.win.nd ? " · " + k2Md_(r.d) + "은 " + k2Md_(r.win.nd) + "에 올 다음 발주가 맡는 날이라 오늘 발주에는 거의 안 걸림" : ""));
  else L.push("- 오늘은 더 넣을 수 없음(" + r.win.why + ") · 다음 발주 " + k2Md_(r.win.od) + " → " + k2Md_(r.win.dl) + " 입고");
  if (!up.length && !r.late.length && !r.next.length) L.push("- 새로 모자라거나 더 넣어야 할 것 없음"); const sec = (t, a, f) => k2StkSec_(L, t, a, f), chg = (x) => x.i.dn + " 추천 " + q(x, x.rec) + "→" + q(x, x.rec1) + (x.o > 0 ? " · 넣음 " + q(x, x.o) : "");
  sec("더 넣어야 할 것", up, (x) => k2StkNm_(x.i) + " 추천 " + q(x, x.rec) + "→" + q(x, x.rec1) + " · " + (x.o > 0 ? "넣음 " + q(x, x.o) + " → " + q(x, x.more) + " 더" : "아직 안 넣음") + use(x) + (x.thin ? " · 안 늘리면 " + end({ f: x.thin }) : ""));
  sec("다음 발주가 오기 전에 새로 바닥나는 것(발주로 못 막음)", r.late, (x) => k2StkNm_(x.i) + " " + end(x) + "(발주는 " + k2Md_(x.use) + "부터 씀) · 재고 " + k2StkSt_(x.i) + use(x));
  sec("새로 모자라지만 " + (r.now ? "" : "다음 ") + "발주로 막는 것", r.next, (x) => k2StkNm_(x.i) + " " + end(x) + " → " + k2Md_(x.od.od) + " 발주에 " + q(x, x.add) + use(x));
  sec("추천은 늘지만 이미 넣은 값으로 되는 것", done, chg); sec("줄여도 되는 것", r.down, chg); sec("매출이 그대로여도 모자라는 것", r.same, (x) => x.i.dn + " " + end(x)); return L.join("\n");
}

// ---------- 앱의 다른 화면 칸 ----------
// 칸 id(app.sec 의 이름)나 화면 이름 · 낱말로 찾는다: { ok, id, t 머리글, l 줄들, text }. 화면 이름에 맞는 것이 먼저, 똑같이 맞으면 두 칸까지
const K2_STK_SYN = { "포캐스트": "forecast", "전송": "상황판", "월재고": "인벤토리", "유통기한": "사용기한", "링크": "연결", "bar": "foh", "채점": "정확도" }; // 화면 이름과 다르게 부르는 말
// 오늘 센 품목과 안 센 품목(쓸 양을 계산하는 품목만 · 안 센 것은 앱 예상 재고로 봄): 폰이 칸으로 보내지 않아 여기서 만든다
function k2StkCntd_(A) {
  const all = A.items.filter((i) => !i.hid && i.calc), no = all.filter((i) => i.sk !== "cnt").sort((a, b) => b.gap - a.gap), by = new Map(); no.forEach((i) => by.set(i.loc || "기타", (by.get(i.loc || "기타") || []).concat([i])));
  return { n: all.length, cnt: all.length - no.length, t: "오늘 재고 셈과 안 센 품목(발주 탭)", l: ["쓸 양을 계산하는 품목 " + all.length + "개 가운데 오늘 센 것 " + (all.length - no.length) + "개 · 안 센 것 " + no.length + "개(재고는 앱 예상 값)"].concat(Array.from(by).map((x) => x[0] + " " + x[1].length + "개: " + x[1].map((i) => i.dn + (i.sk === "unk" ? "(재고 모름)" : i.gap ? "(" + i.gap + "일 전 셈)" : "")).join(", "))) };
}
function k2Sec_(E, id) {
  const A = k2App_(E); if (!A.ok) return A; const S = Object.assign(A.lag ? {} : { count: k2StkCntd_(A) }, A.sec), ks = Object.keys(S).filter((k) => S[k] && Array.isArray(S[k].l) && S[k].l.length), q = String(id || "").trim(), all = k2N_(q), t = (k) => String(S[k].t || k), nm = (k) => ((/^([^(]*)\(설정 ›/.exec(t(k)) || [])[1] || t(k).split(/ · |\(/)[0]).trim(), none = " · 있는 칸: " + ks.map(nm).join(", ");
  if (!ks.length) return { ok: false, why: "폰이 보낸 다른 화면 자료가 없음" }; if (!all) return { ok: false, why: "어느 화면인지 모름" + none };
  const ws = k2Toks_(q).map((w) => K2_STK_SYN[w.b] || w.b).filter((w) => w && !/^(화면|탭|칸|메뉴|설정|보여|알려|값|앱|지금)$/.test(w));
  const sc = ks.map((k) => { const a = k2N_(nm(k)), p = k2N_((/\(([^)]*)\)/.exec(t(k)) || [])[1]), h = k2N_(t(k)), b = k2N_(S[k].l.join(" ")); return { k: k, s: k === q ? 1e3 : !ws.length ? (/앱 상태/.test(nm(k)) && /설정|앱|지금/.test(q) ? 1 : 0) : (a.indexOf(all) >= 0 ? 100 : 0) + k2Sum_(ws.map((w) => (a.indexOf(w) >= 0 ? (a.indexOf(w) ? 30 : 35) : p.indexOf(w) >= 0 ? 8 : h.indexOf(w) >= 0 ? 4 : b.indexOf(w) >= 0 ? 1 : 0))) }; }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
  if (!sc.length) return { ok: false, why: "'" + q.slice(0, 30) + "' 에 맞는 앱 화면 자료가 없음" + none }; const pick = sc.filter((x) => x.s === sc[0].s).slice(0, 2), x = S[pick[0].k];
  return { ok: true, id: pick[0].k, t: t(pick[0].k), l: x.l, stamp: A.stamp, text: pick.map((p) => "[" + t(p.k) + " · " + A.stamp + "]\n" + k2StkCut_(S[p.k].l, 5000)).join("\n\n") };
}
const k2SecTxt_ = (E, r) => (r && r.ok ? r.text : (r && r.why) || "");
// 줄을 max 글자까지만: 넘으면 몇 줄이 더 있는지 말한다
function k2StkCut_(l, max) { let n = 0, k = 0; while (k < l.length && n + String(l[k]).length < max) { n += String(l[k]).length + 1; k++; } return l.slice(0, k).join("\n") + (k < l.length ? "\n(길어서 뒤 " + (l.length - k) + "줄은 줄임 · 모두 " + l.length + "줄)" : ""); }

// ---------- 오늘 한눈 (모델이 늘 보는 요약 · 1,500자 안) ----------
// 그날 매출 한마디: 60_sales 의 k2Day_ 가 있으면 그것, 없으면 시트에서 바로. 밤 마감 때 모은 값은 다음 날 아침 확정에서 몇 % 더 커지므로 확정이라고 하지 않는다
function k2StkSale_(E, d) {
  const put = (v, kind) => (v > 0 ? (d === E.today ? "오늘 " : "어제 ") + k2Man_(v) + "(" + kind + (/^중간값/.test(kind) ? " · 하루 전체 아님" : "") + ")" : ""); const c = k2Obj_(E, "closeDay"), night = c.day === d && !(k2V_(c.final) > 0) && !(k2V_((k2Obj_(E, "forecast")[d] || {}).net) > 0);
  if (typeof k2Day_ === "function") { const r = k2Day_(E, d); return put(r.gross, night && r.kind === "확정" ? "마감 수집 · 확정 전" : r.kind); }
  const n = k2Obj_(E, "nowSales"), f = k2V_((k2Obj_(E, "forecast")[d] || {}).act); if (c.day === d) return k2V_(c.final) > 0 ? put(k2V_(c.final), "확정") : put(k2V_(c.gross), "마감 수집");
  return n.day === d ? put(k2V_(n.gross), "중간값 " + k2When_(E, n.at)) : put(f, "확정");
}
// 급한 것부터: 시각 · 매출 · 모자람 · 발주 · 입고 · 쉬는 업체 · 메모 · 앱 알림 · 행사. 길면 뒤엣것부터 뺀다. 폰 자료가 없으면 시트로 아는 것만
function k2Brief_(E) {
  E.kv.need(["forecast", "nowSales", "closeDay", "boardMemo", "vendorCfg", "misPush"]); const T = E.today, N = k2Add_(T, 1), A = k2App_(E), F = k2Obj_(E, "forecast"), fc = (d) => k2V_((F[d] || {}).fc), L = [], cut = (s, n) => (s.length > n ? s.slice(0, n - 1).replace(/[ ·,/]+$/, "") + "…" : s), some = (a, n) => a.slice(0, n).join(", ") + (a.length > n ? " 외 " + (a.length - n) + "개" : "");
  const left = Math.round((K2_STK.cut - E.hr) * 60), sun = k2Dow_(T) === 0;
  L.push("[오늘 한눈 · " + k2Md_(T) + " " + E.hm + "] " + (E.hr < 5 ? "새벽 · 문 열기 전" : E.hr < K2_STK.open ? "영업 전(10:30 시작)" : E.hr < K2_STK.close ? "영업 중(20:30까지)" : "영업 끝") + (sun ? " · 일요일이라 발주 없음" : left > 0 ? " · 발주 마감 14:30까지 " + (left >= 60 ? Math.floor(left / 60) + "시간" : "") + (left % 60 ? (left >= 60 ? " " : "") + (left % 60) + "분" : "") : " · 오늘 발주 마감(14:30) 지남"));
  const sv = A.ok ? k2StkV_(A, T) : 0, m = [k2StkSale_(E, T), fc(T) > 0 ? "오늘 포캐스트 " + k2Man_(fc(T)) + (sv && Math.abs(sv / fc(T) - 1) > 0.02 ? "(앱 계산에는 " + k2Man_(sv) + ")" : "") : "", k2StkSale_(E, k2Add_(T, -1)), fc(N) > 0 ? "내일 포캐스트 " + k2Man_(fc(N)) : ""].filter(Boolean); if (m.length) L.push("- 매출: " + m.join(" · "));
  if (A.ok) {
    const s = k2Short_(E, k2Add_(T, 2)), by = new Map(); if (s.ok) {
      const b = s.rows.filter((r) => r.fix !== "ord" && r.sure).sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : x.h - y.h)), est = b.filter((r) => r.sk !== "cnt").length; b.slice(0, 10).forEach((r) => by.set(r.d, (by.get(r.d) || []).concat([r.dn + " " + k2StkWhen_(E, r).slice(k2Md_(r.d).length + 1)])));
      L.push("- " + k2Md_(s.until) + "까지 모자랄 품목(" + s.stamp + " 기준): " + (b.length ? b.length + "개" + (est ? "(" + (est < b.length ? "그 가운데 " + est + "개는" : "모두") + " 오늘 안 세서 예상 재고 기준)" : "") + " · " + Array.from(by).map((x) => k2Md_(x[0]) + " " + x[1].join(", ")).join(" / ") + (b.length > 10 ? " 외 " + (b.length - 10) + "개" : "") + (s.late ? (s.late === b.length ? " · " + (b.length > 1 ? "모두 " : "") : " · 이 가운데 " + s.late + "개는 ") + "발주해도 그 전에 안 들어옴" : "") : "없음") + (s.old ? " · 오래 안 세서 세어 봐야 아는 것 " + s.old + "개" : "") + (s.rk.length ? " · 여유가 적어 86 표시만 뜬 것 " + s.rk.length + "개" : ""));
    }
    const c = k2StkCntd_(A); if (!A.lag && c.n) L.push("- 재고: 쓸 양을 계산하는 " + c.n + "개 가운데 오늘 " + (c.cnt ? c.cnt + "개 셈" + (c.cnt < c.n ? " · 나머지는 앱 예상 값" : "") : "센 것 없음(모두 앱 예상 값)"));
    const o = k2OrderChk_(E); if (o.ok && (o.n || o.typed)) { const b = o.less.concat(o.none), h = b.filter((x) => x.f).map((x) => x.i.dn); if (!o.sun) L.push("- 오늘 발주: 넣은 품목 " + o.typed + "개" + (o.inn ? " · MIS 주문에 든 것 " + o.inn + "개" + (o.mis.length ? "(발주 칸과 다른 것 " + o.mis.length + "개)" : "") : "") + " · 추천이 있는데 안 넣음 " + o.none.length + "개 · 추천보다 적게 " + o.less.length + "개" + (h.length ? " · 그대로면 다음 입고 전에 모자랄 것 " + some(h, 6) : "") + " · " + o.gw.txt); }
    if (o.ok && (!o.open || o.sun) && o.next.ok) L.push("- 다음 발주 추천(사전발주 화면): " + o.next.days.map((x) => k2Md_(x.d) + " " + x.n + "개" + k2StkByV_(x.byV)).join(" · "));
  } else L.push("- 재고 · 추천 발주: " + A.why + " · " + k2StkGw_(E).txt);
  const arr = (d) => { if (typeof k2Arr_ === "function") { const a = k2Arr_(E, d); return a.ok ? k2Md_(d) + " " + (a.n ? a.n + "개(" + (a.byV || []).map((v) => v.vn + " " + v.n + "개").join(" · ") + ")" : "없음") : ""; } if (!A.ok) return ""; const n = A.items.filter((i) => (d === A.day ? i.at > 0 : i.arr.some((x) => x[0] === d))).length; return k2Md_(d) + " " + (n ? n + "개" : "없음"); }, got = [arr(T), arr(N)].filter(Boolean); if (got.length) L.push("- 입고: " + got.join(" · "));
  const V = k2Obj_(E, "vendorCfg"), rest = k2Range_(T, k2Add_(T, 2), 3).map((d) => { const v = Object.keys(V).filter((x) => k2StkOff_(E, x).indexOf(d) >= 0); return v.length ? k2Md_(d) + " " + v.map(k2Vn_).join(" · ") : ""; }).filter(Boolean); if (rest.length) L.push("- 발주 쉬는 업체: " + rest.join(" / "));
  const b = k2Obj_(E, "boardMemo"), t0 = k2At_(b.at), memo = String(b.text || "").replace(/\s*\n\s*/g, " / ").trim(); if (memo && !(t0 && E.now - t0 > 14 * 864e5)) L.push("- 매장 메모: " + cut(memo, 260)); // 앱처럼 2주 지난 메모는 뺌
  if (A.ok && A.notes.length) L.push("- 앱 알림: " + cut(A.notes.map((x) => x.split(" (")[0]).join(" / "), 260)); // 뒤에 붙는 긴 설명은 뺌
  if (typeof k2Around_ === "function") { const es = k2Around_(E, T, N).days.filter((x) => x.ev.length).map((x) => k2Md_(x.d) + " " + cut(x.ev.slice(0, 3).join(", "), 70) + (x.ev.length > 3 ? " 외 " + (x.ev.length - 3) + "개" : "")); if (es.length) L.push("- 컨벤션 행사: " + es.join(" / ")); }
  let t = L.join("\n"); while (t.length > 1500 && L.length > 2) { L.pop(); t = L.join("\n"); } return { ok: true, text: cut(t, 1500), lines: L };
}
const k2BriefTxt_ = (E, r) => (r && r.text) || "";
