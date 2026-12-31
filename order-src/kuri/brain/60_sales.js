// ---- 쿠리 두뇌 · 매출 (하루 · 기간 · 기간 비교 · 객수 · 지난 기록에서 배운 것) ----
// 매출 값에는 단계가 있다: 영업 중 중간값 → 21:10 마감 수집 → 다음 날 아침 확정. 마감 값도 확정이 아니므로 값마다 단계와 받은 시각을 붙인다.

// 공휴일: 앱(app.js 의 HOLI)과 같은 날. 더 넣을 날은 시트 holidays(날짜 배열)
const K2_SAL_HOLI = {};
[["신정", "2026-01-01 2027-01-01"], ["설 연휴", "2026-02-16 2026-02-17 2026-02-18 2027-02-06 2027-02-07 2027-02-08"], ["삼일절", "2026-03-01 2027-03-01"], ["어린이날", "2026-05-05 2027-05-05"],
  ["부처님오신날", "2026-05-24 2027-05-13"], ["지방선거", "2026-06-03"], ["현충일", "2026-06-06 2027-06-06"], ["광복절", "2026-08-15 2027-08-15"], ["추석 연휴", "2026-09-24 2026-09-25 2026-09-26 2027-09-14 2027-09-15 2027-09-16"],
  ["개천절", "2026-10-03 2027-10-03"], ["한글날", "2026-10-09 2027-10-09"], ["성탄절", "2026-12-25 2027-12-25"], ["대체공휴일", "2026-03-02 2026-05-25 2026-08-17 2026-10-05 2027-02-09 2027-08-16 2027-10-04 2027-10-11 2027-12-27"],
].forEach((x) => x[1].split(" ").forEach((d) => { K2_SAL_HOLI[d] = x[0]; }));
function k2SalHol_(E, d) {
  const add = k2Once_(E, "k2SalHol", () => { if (!E.kv.has("holidays")) return []; E.kv.need(["holidays"]); const a = E.kv.get("holidays"); return Array.isArray(a) ? a : []; });
  return K2_SAL_HOLI[d] || (add.indexOf(d) >= 0 ? "공휴일" : "");
}

// ---------- 하루 값 고르기 ----------
const K2_SAL_MAX = 400, K2_SAL_CUST = 130; // 한 번에 보는 날 수 · 객수까지 읽는 날 수(객수는 날마다 다른 칸이라 많으면 느림)
const k2SalPos_ = (v) => { const n = k2V_(v); return n > 0 ? n : null; }; // 빈칸 · 0 · 이상한 글자 = 없는 값
const k2SalNight_ = (t) => !t || k2Hr_(t) >= 21; // 21시 뒤에 받은 값은 하루가 끝난 값. 시각을 모르면 그렇게 봄
const k2SalSeen_ = (E, t) => k2At_(t) <= E.now + 6e5; // 지금보다 뒤에 받은 값은 없는 것으로(지난 시각으로 다시 볼 때). 10분은 시계 차이
const k2SalObj_ = (E, k) => (E.kv.has(k) ? k2Obj_(E, k) : {});
function k2SalNeed_(E, ds, more) { E.kv.need(["forecast", "closeDay", "closeChk", "nowSales", "setNow", "holidays"].concat(ds.map((d) => "setDay." + d), more || []).filter((k) => E.kv.has(k))); }
// 밤 마감 값을 다음 날 다시 읽은 기록: 날 → { night, final, fAt } (최근 30번만 남음)
const k2SalChk_ = (E) => k2Once_(E, "k2SalChk", () => {
  const m = new Map(); if (E.kv.has("closeChk")) k2Rows_(E, "closeChk").forEach((r) => { if (k2IsDay_(r.day) && r.day < E.today && k2SalSeen_(E, r.fAt)) m.set(r.day, r); });
  return { m: m, first: Array.from(m.keys()).sort()[0] || "" };
});
// 하루 한 줄. 오늘 = 더 늦게 받은 쪽(마감 수집 ↔ 중간 수집) · 지난 날 = Forecast 실제 칸. k2SalNeed_ 뒤에 부른다. lite: 객수(setDay) 없이
function k2SalRow_(E, d, lite) {
  const f = k2SalObj_(E, "forecast")[d] || {}, sd = lite ? {} : k2SalObj_(E, "setDay." + d), chk = k2SalChk_(E), cc = chk.m.get(d), past = d < E.today, notes = [];
  const on = (k) => { const v = k2SalObj_(E, k); return v.day === d && k2SalSeen_(E, v.at) ? v : null; };
  const cd = on("closeDay"), ns = on("nowSales"), sn = on("setNow"), cg = cd ? k2SalPos_(cd.gross) : null, sAt = k2At_(sd.at), nAt = ns ? k2At_(ns.at) : 0, fc = k2SalPos_(f.fc);
  const cdOk = !!cd && !!cd.ok && k2SalSeen_(E, cd.fAt), act = cd && cd.ok && !cdOk ? cg : k2SalPos_(f.act), fin = cc || (cdOk ? cd : null), finG = fin ? k2SalPos_(fin.final) : null;
  let g = null, kind = "없음", at = 0, done = false;
  if (past && (act || finG || cg)) {
    // 확정이라고 할 근거 = 다음 날 다시 읽은 기록 또는 다음 날 뒤에 받은 객수. 확인 기록이 남기 시작한 뒤인데 둘 다 없으면 확정이라고 하지 않는다(다음 날 GW 로그인이 안 됐던 날)
    const open = cd ? !cdOk : !cc && !lite && !!chk.first && d > chk.first && k2Ymd_(sAt) <= d, eve = sAt && k2SalNight_(sAt);
    g = act || finG || cg; done = true; kind = !open ? "확정" : cd || eve ? "마감 수집" : "실제 칸"; at = !open ? (fin ? k2At_(fin.fAt) : 0) : cd ? k2At_(cd.at) : eve ? sAt : 0;
    if (!act) notes.push("Forecast 실제 칸이 비었거나 0이라 마감 기록의 값을 씀");
    else if ((finG || cg) && act !== (finG || cg)) notes.push("Forecast 실제 칸 " + k2SalWon_(act) + " ↔ MIS " + (finG ? "확정 " : "마감 수집 ") + k2SalWon_(finG || cg) + " · 서로 다름");
  } else if (past && ns && k2SalPos_(ns.gross)) {
    g = k2SalPos_(ns.gross); at = nAt; kind = "중간값 " + (nAt ? k2Hm_(nAt) : "시각 모름"); notes.push("마감 · 확정 값을 못 받음 · 하루 전체가 아님");
  } else if (d === E.today) {
    const cl = cg || act || 0, clAt = cg ? k2At_(cd.at) : 0, nG = ns ? k2SalPos_(ns.gross) || 0 : 0;
    if (cl && (!ns || !nG || (clAt ? clAt >= nAt : cl >= nG))) {
      g = cl; at = clAt; kind = cg ? "마감 수집" : "실제 칸"; done = cg ? k2SalNight_(clAt) : E.hr >= 21;
      if (cg && act && act !== cg) notes.push("Forecast 실제 칸은 " + k2SalWon_(act));
    } else if (ns) { g = nG; at = nAt; kind = (k2SalNight_(nAt) ? "수집 " : "중간값 ") + (nAt ? k2Hm_(nAt) : "시각 모름"); done = !!cg && k2SalNight_(nAt); }
  }
  if (past && g == null && k2V_(f.act) === 0) notes.push("실제 칸에 0원으로 적혀 있음(쉰 날이거나 빠진 값)");
  // 객수: 하루 합계(setDay)와 중간 집계(setNow) 가운데 더 늦게 받은 쪽. cEnd = 하루가 끝난 객수
  const sc = k2SalSeen_(E, sAt) ? k2SalPos_(sd.cust) : null, whole = !!sc && (past || !sn || sAt >= k2At_(sn.at)), nc = sn && k2V_(sn.cust) >= 0 ? k2V_(sn.cust) : null;
  const cust = whole ? sc : nc, cAt = cust == null ? 0 : whole ? sAt : k2At_(sn.at), cEnd = whole && (k2SalNight_(sAt) || k2Ymd_(sAt) > d);
  // 객단가는 하루가 끝난 값끼리만. 영업 중(aovMid · 30분 안에 같이 받은 값끼리)에는 계산 전 손님까지 객수에 들어 있어 마감보다 늘 낮게 나온다
  const aov = done && cEnd && g > 0 ? g / cust : null, mid = !done && g > 0 && cust > 0 && Math.abs(cAt - at) < 18e5 ? g / cust : null, night = fin ? k2SalPos_(cc ? cc.night : cd.gross) : null;
  const two = (k) => (done ? (past ? k2SalPos_(f[k]) : null) || (cd ? k2SalPos_(cd[k]) : null) || k2SalPos_(f[k]) : null);
  if (done && cEnd && night && finG && finG !== night && sAt < k2At_(fin.fAt)) notes.push("객수는 " + k2When_(E, sAt) + " 수집이라 그 뒤 계산한 손님은 빠졌을 수 있음");
  return { d: d, w: k2W_(d), hol: k2SalHol_(E, d), gross: g, kind: kind, at: at, done: done, fc: fc, pct: done && g && fc ? g / fc - 1 : null,
    net: two("net"), total: two("total"), cust: cust, custAt: cAt, custEnd: cEnd, aov: aov, aovMid: mid, night: night, notes: notes };
}
// 끝난 날들의 합 · 평균 · 포캐스트 대비 · 객수 (R = done 인 줄)
function k2SalStat_(R) {
  const col = (a, k) => (a.length ? { n: a.length, sum: k2Sum_(a.map((r) => r[k])), avg: k2Avg_(a.map((r) => r[k])) } : null), C = R.filter((r) => r.aov), F = R.filter((r) => r.pct != null);
  const g = col(R, "gross") || { n: 0, sum: 0, avg: null }, top = R.slice().sort((a, b) => b.gross - a.gross), far = F.slice().sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct))[0], fs = k2Sum_(F.map((r) => r.fc)), fa = k2Sum_(F.map((r) => r.gross));
  return { n: g.n, sum: g.sum, avg: g.avg, max: top[0] || null, min: top[top.length - 1] || null, net: col(R.filter((r) => r.net), "net"), total: col(R.filter((r) => r.total), "total"), cust: col(R.filter((r) => r.custEnd), "cust"),
    aov: C.length ? k2Sum_(C.map((r) => r.gross)) / k2Sum_(C.map((r) => r.cust)) : null, aovN: C.length,
    fc: F.length ? { n: F.length, sum: fs, act: fa, pct: fa / fs - 1, mae: k2Avg_(F.map((r) => Math.abs(r.pct))), up: F.filter((r) => r.pct > 0).length, down: F.filter((r) => r.pct < 0).length, far: far } : null };
}
const K2_SAL_W = Array.from("월화수목금토일");
// 요일마다: 평균 · 공휴일 뺀 평균(x) · 객수 평균(c) · 포캐스트 대비(합 ÷ 합 − 1, 부호 있음)
const k2SalByW_ = (R) => K2_SAL_W.map((w) => { const a = R.filter((r) => r.w === w), x = k2SalStat_(a.filter((r) => !r.hol)), s = k2SalStat_(a), c = s.cust || { n: 0, avg: null }; return { w: w, n: s.n, avg: s.avg, nx: x.n, avgx: x.avg, nc: c.n, avgc: c.avg, fc: s.fc ? { n: s.fc.n, pct: s.fc.pct, mae: s.fc.mae } : null }; }).filter((x) => x.n);
// 매출표(forecast)에 값이 하나라도 적힌 날들의 처음과 끝
const k2SalRec_ = (E) => k2Once_(E, "k2SalRec", () => { const F = k2SalObj_(E, "forecast"), a = Object.keys(F).filter((d) => k2IsDay_(d) && F[d] && (k2SalPos_(F[d].act) || k2SalPos_(F[d].fc))).sort(); return { from: a[0] || "", to: a[a.length - 1] || "" }; });
// 지난 공휴일이 같은 요일 평소(앞뒤 4주 · 공휴일 뺌)의 몇 배였나
const k2SalHolX_ = (E) => k2Once_(E, "k2SalHolX", () => {
  const a = k2SalRec_(E).from, end = k2Add_(E.today, -1); if (!a || a > end) return [];
  return k2Range_(k2Diff_(a, end) >= K2_SAL_MAX ? k2Add_(end, 1 - K2_SAL_MAX) : a, end).filter((d) => k2SalHol_(E, d)).map((d) => {
    const r = k2SalRow_(E, d, true), b = [-28, -21, -14, -7, 7, 14, 21, 28].map((k) => k2Add_(d, k)).filter((x) => x <= end && !k2SalHol_(E, x)).map((x) => k2SalRow_(E, x, true)).filter((x) => x.done);
    return r.done && b.length >= 2 ? { d: d, hol: r.hol, x: r.gross / k2Avg_(b.map((x) => x.gross)) } : null;
  }).filter(Boolean);
});

// ---------- 글자 ----------
const k2SalWon_ = (v) => k2Num_(v) + "원", k2SalN_ = (v) => k2Num_(v) + "명";
const k2SalPc_ = (x, dg) => k2Pct_(1 + x, 1, dg); // 0.123 → "+12.3%"
const k2SalCut_ = (x, dg) => k2Num_(x * 100, dg == null ? 1 : dg) + "%"; // 0.123 → "12.3%"
const k2SalD_ = (E, d) => (Math.abs(k2Diff_(d, E.today)) > 300 ? d.slice(0, 4) + "년 " : "") + k2Md_(d);
// 날짜 이름: "12/25(금·성탄절)" · 앞에 오늘 / 어제 / 방금 마감한 / 내일
const k2SalMd_ = (r) => (r.hol ? k2Md_(r.d).slice(0, -1) + "·" + r.hol + ")" : k2Md_(r.d));
const k2SalMds_ = (a, max) => a.slice(0, max).map(k2SalMd_).join(" · ") + (a.length > max ? " 외 " + (a.length - max) + "일" : "");
const k2SalLab_ = (E, r) => (r.d === E.today ? "오늘 " : r.d === k2Add_(E.today, -1) ? (E.night ? "방금 마감한 " : "어제 ") : r.d === k2Add_(E.today, 1) && !E.night ? "내일 " : "") + k2SalMd_(r); // 새벽의 '내일'은 달력 오늘일 수 있어 안 붙임
// 받은 시각: 지난 날 값을 오늘 받았으면 '오늘 09:20'
const k2SalAt_ = (E, r, t) => (r.d !== E.today && k2Ymd_(t) === E.today ? "오늘 " : "") + k2When_(E, t);
// 값의 단계를 사람이 읽는 말로. 확정이 아니면 꼭 몇 시에 받은 값인지 붙는다
function k2SalKind_(E, r) {
  const t = r.at ? k2SalAt_(E, r, r.at) + " " : "";
  if (r.kind === "확정") return "확정" + (t ? " · " + t + "다시 확인" : "");
  if (r.kind === "마감 수집") return t + "마감 수집 · " + (r.d === E.today ? "확정은 내일 아침" : r.d === k2Add_(E.today, -1) && E.hr < 10.5 ? "확정은 아침 수집 뒤" : "확정 확인 기록 없음 · 조금 더 클 수 있음");
  if (r.kind === "실제 칸") return "Forecast 실제 칸에 넣은 값 · " + (r.d < E.today ? "확정 확인 기록 없음" : E.hr < 21 ? "하루가 안 끝나 확정 아님" : "받은 시각 모름");
  return (t || "시각 모름 ") + (/^중간값/.test(r.kind) ? "중간값" + (r.d < E.today ? "" : E.hr < 20.5 ? " · 영업 중" : " · 마감 수집 전") : "수집" + (r.done ? "" : " · 마감 수집 전"));
}
const k2SalCu_ = (E, r) => (r.cust == null ? "" : "객수 " + k2SalN_(r.cust) + "(" + (r.custAt ? k2SalAt_(E, r, r.custAt) : "시각 모름") + (r.custEnd ? " 수집)" : " 중간 집계)") + (r.aov ? " · 객단가 " + k2SalWon_(r.aov) : r.aovMid ? (r.d === E.today ? " · 지금까지 객단가 " : " · 그때까지 객단가 ") + k2SalWon_(r.aovMid) + "(계산 전 손님도 객수에 들어 있어 마감보다 낮게 나옴)" : ""));

// ---------- 하루 ----------
// { ok, why, d, w, hol, gross, kind:"확정"|"마감 수집"|"중간값 HH:mm"|"수집 HH:mm"(21시 뒤 중간 수집)|"실제 칸"(손으로 넣은 오늘 값)|"없음", at, done, fc, pct, net, total, cust, custAt, custEnd, aov, aovMid(끝나기 전 중간값끼리), night, notes,
//   usual:{ w, r4:{n,gross,cust,aov}, all } 평소 같은 요일(공휴일 뺌), prev: 지난주(한 주 넘게 뒤의 앞날이면 가장 최근) 같은 요일 줄, 기록이 없으면 null, last: 값이 없을 때 가장 최근에 끝난 날, holx: 오늘 뒤 공휴일이면 지난 공휴일들의 배수, est: 오늘 20시 무렵 중간값으로 어림한 하루 매출 { v, med, n, err }(k2SalEst_) }
function k2Day_(E, d) {
  if (!k2IsDay_(d)) return { ok: false, why: "날짜를 못 읽음", d: "", gross: null };
  const back = d === E.today ? k2Range_(k2Add_(d, -7), k2Add_(d, -1)).reverse() : [], skip = d > E.today ? Math.ceil((k2Diff_(E.today, d) + 1) / 7) : 1, same = [];
  for (let i = 0; i < 10; i++) same.push(k2Add_(d, -7 * (skip + i)));
  k2SalNeed_(E, [d].concat(same, back));
  const r = k2SalRow_(E, d), W = same.map((x) => k2SalRow_(E, x)).filter((x) => x.done), S = W.filter((x) => !x.hol).slice(0, 8), av = (a) => { const s = k2SalStat_(a), full = !!s.cust && s.cust.n === s.n; return { n: s.n, gross: s.avg, cust: full ? s.cust.avg : null, aov: full ? s.aov : null }; }; // 객수가 며칠 빠졌으면 객수 평균은 안 냄
  r.usual = S.length >= 4 ? { w: r.w, r4: av(S.slice(0, 4)), all: av(S) } : null; r.prev = W[0] && W[0].d === same[0] ? W[0] : null; r.last = null; r.why = ""; r.holx = r.hol && d >= E.today ? k2SalHolX_(E) : [];
  if (r.gross == null) {
    const one = k2SalRec_(E).from;
    r.why = d > E.today ? "아직 안 온 날" : d === E.today ? (E.night ? "새벽이라 영업 전" : E.hr < 10.5 ? "영업 전" : "오늘 수집한 기록이 없음") : one && d < one ? "앱 매출 기록은 " + k2SalD_(E, one) + "부터" : "매출표에 그날 값이 빠져 있음";
    r.last = back.map((x) => k2SalRow_(E, x)).filter((x) => x.done)[0] || null;
  }
  r.ok = r.gross != null || r.fc != null || !!r.last; r.est = d === E.today ? k2SalEst_(E, r) : null;
  return r;
}
// opt.cust: 객수를 물은 질문이면 객수부터
function k2DayTxt_(E, r, opt) {
  if (!r.d) return "[매출] " + r.why;
  const L = [], g = r.gross, lab = k2SalLab_(E, r), cu = k2SalCu_(E, r), gr = g == null ? (r.d < E.today ? "기록 없음 · " : "아직 값 없음 · ") + r.why : "Gross " + k2SalWon_(g) + " · " + k2SalKind_(E, r), day = r.done && g > 0, one = (a) => k2Man_(a.gross) + (a.cust ? " · 객수 " + k2SalN_(a.cust) : "");
  if (opt && opt.cust) L.push("[" + lab + " 객수] " + (cu ? cu.slice(3) : "기록 없음"), "- " + gr); else L.push("[" + lab + " 매출] " + gr);
  if (r.fc) L.push("- 포캐스트 " + k2SalWon_(r.fc) + (day ? "보다 " + k2SalPc_(r.pct) + " (" + (g > r.fc ? "+" : "") + k2SalWon_(g - r.fc) + ")" : g > 0 ? "의 " + k2SalCut_(g / r.fc) + "까지 옴" + (r.d === E.today ? "(" + k2SalLeft_(r, " 남음", " 넘음") + ")" : "") : ""));
  else if (r.d <= E.today) L.push("- 이날은 넣은 포캐스트가 없음");
  if (r.est) L.push("- 이 중간값으로 어림한 하루 매출 약 " + k2Man_(r.est.v) + "(20시 중간값은 보통 그날 확정의 " + k2SalCut_(r.est.med, 0) + " · " + r.est.n + "일 · 이렇게 어림하면 오차 평균 " + k2SalCut_(r.est.err, 0) + ")");
  if (r.net || r.total) L.push("- " + k2SalNet_(r)); else if (r.d === E.today && g != null) L.push("- 순매출 · Total Sales 는 밤 마감 수집 뒤에 나옴");
  if (cu && !(opt && opt.cust)) L.push("- " + cu);
  if (r.night && r.kind === "확정" && r.night !== g) L.push("- 밤 마감 수집 값 " + k2SalWon_(r.night) + "에서 확정까지 " + (g > r.night ? "+" : "") + k2SalWon_(g - r.night));
  const vs = (x) => (day ? " → 이날은 " + k2SalPc_(g / x - 1) : r.fc && r.d >= E.today ? " → 포캐스트가 " + k2SalPc_(r.fc / x - 1) : "");
  if (r.prev) L.push("- " + (k2Diff_(r.prev.d, r.d) === 7 ? "지난주 같은 요일 " : "가장 최근 " + r.w + "요일 ") + k2SalMd_(r.prev) + " " + k2Man_(r.prev.gross) + (r.prev.custEnd ? " · 객수 " + k2SalN_(r.prev.cust) : "") + vs(r.prev.gross));
  if (r.usual) L.push("- 평소 " + r.w + "요일(공휴일 뺌): 최근 4번 평균 " + one(r.usual.r4) + vs(r.usual.r4.gross) + (r.usual.all.n > 4 ? " / " + r.usual.all.n + "번 평균 " + one(r.usual.all) : ""));
  if (r.usual && r.aov && r.usual.r4.aov) L.push("- 이날 객수는 그 최근 4번보다 " + k2SalPc_(r.cust / r.usual.r4.cust - 1) + " · 객단가는 " + k2SalWon_(r.usual.r4.aov) + "보다 " + k2SalPc_(r.aov / r.usual.r4.aov - 1));
  if (r.holx.length) L.push("- 공휴일이라 평소와 다를 수 있음. 지난 공휴일은 같은 요일 평소의: " + k2SalHolTxt_(r.holx));
  if (r.last) L.push("- 가장 최근에 끝난 날: " + k2SalMd_(r.last) + " Gross " + k2SalWon_(r.last.gross) + " · " + k2SalKind_(E, r.last) + (r.last.custEnd ? " · 객수 " + k2SalN_(r.last.cust) : ""));
  return L.concat(r.notes.map((n) => "- " + n)).join("\n");
}
const k2SalHolTxt_ = (H) => H.slice(-8).map((h) => k2SalMd_(h) + " " + k2Num_(h.x, 1) + "배").join(" · ");
const k2SalLeft_ = (r, a, b) => k2SalWon_(Math.abs(r.fc - r.gross)) + (r.gross < r.fc ? a : b); // 오늘 포캐스트까지 얼마 남았나 / 넘었나
const k2SalNet_ = (r) => [r.net ? "순매출 " + k2SalWon_(r.net) : "", r.total ? "Total Sales " + k2SalWon_(r.total) : ""].filter(Boolean).join(" · ");
// 하루를 물은 말에 모델 없이 바로 내는 답. q = 질문 글: 물은 것(객단가 · 객수 · 순매출 · Total Sales · 포캐스트 · 포캐스트와 견줌)이 첫 줄에 오고, 그 값이 없으면 첫 줄에서 없다고 한다.
// q 를 안 주면 Gross 와 순매출 · Total Sales. 하루 값으로 답이 안 되는 질문(평균 · 추세 · 얼마나 나올까)이거나 값이 없는 날이면 ""(포캐스트를 물은 앞날은 답함)
function k2DaySay_(E, r, q) {
  const t = String(q || ""), won = k2SalWon_, past = r.done || r.d < E.today, day = r.done && r.gross > 0, aov = r.aov || r.aovMid, u = r.usual && r.usual.r4, now = r.done ? "" : r.d === E.today ? "지금까지 " : (r.at ? k2Hm_(r.at) : "중간") + "까지 ", lab = k2SalLab_(E, r) + " ";
  const k = /객단가|인당/.test(t) ? "객단가" : /객수|손님|고객|몇\s?(명|분)/.test(t) ? "객수" : /순\s?매출/.test(t) ? "순매출" : /total|토탈/i.test(t) ? "Total Sales" : !/포캐|포케|forecast|목표|예상/i.test(t) ? "Gross" : r.fc && /대비|비해|비교|보다|차이|달성|남|넘|맞|틀/.test(t) ? "견줌" : "포캐스트";
  if (/평균|평소|보통|마다|별로|추세|흐름|나올|될까|될\s?것|예측|전망/.test(t) || (/예상/.test(t) && k !== "견줌") || (r.gross == null && !(k === "포캐스트" && r.fc))) return "";
  const gap = (x, same, hi, lo) => { const s = k2SalCut_(Math.abs(x)); return s === "0%" ? same + " 거의 같아요" : "보다 " + s + " " + (x > 0 ? hi || "높아요" : lo || "낮아요"); }, usual = "평소 " + r.w + "요일(최근 4번 ";
  if (r.gross == null) return ["**" + lab + "포캐스트는 " + won(r.fc) + "이에요.**"].concat(u ? "- " + usual + "평균 " + k2Man_(u.gross) + ")" + gap(r.fc / u.gross - 1, "과") : [], r.holx.length ? "- 지난 공휴일 매출은 같은 요일 평소의: " + k2SalHolTxt_(r.holx) : []).join("\n");
  const kind = k2SalKind_(E, r), cw = (r.custAt ? k2SalAt_(E, r, r.custAt) : "시각 모름") + (r.custEnd ? " 수집" : " 중간 집계"), low = r.aovMid ? " · 마감 뒤에는 보통 더 높아요" : "", off = past ? "기록이 없어요" : "밤 마감 수집 뒤에 나와요", rate = (same) => (day ? gap(r.pct, same) : "의 " + k2SalCut_(r.gross / r.fc) + "예요");
  // 물은 것 → [값, 값의 단계, 값이 없을 때 할 말]
  const A = { "객단가": [aov && won(aov), cw + low, r.cust == null ? "객수 기록이 없어 못 구해요" : past ? "객수가 하루 전체가 아니라 못 구해요" : "매출과 객수를 받은 때가 달라 아직 못 구해요"], "객수": [r.cust != null && k2SalN_(r.cust), cw, past ? "기록이 없어요" : "아직 받은 것이 없어요"],
    "순매출": [r.net && won(r.net), kind, off], "Total Sales": [r.total && won(r.total), kind, off], "포캐스트": [r.fc && won(r.fc), "", "넣은 것이 없어요"], Gross: [won(r.gross), kind, ""] }[k];
  const L = ["**" + lab + (!A ? now + "Gross는 포캐스트" + rate("와") : A[0] ? (k === "포캐스트" ? "" : now) + k2J_(k, "은는") + " " + A[0] + "이에요" : k2J_(k, "은는") + " " + A[2]) + ".**" + (A && A[0] && A[1] ? " (" + A[1] + ")" : "")];
  if (k === "Gross") { if (r.fc) L.push("- 포캐스트 " + won(r.fc) + rate("과")); }
  else L.push("- " + now + "Gross " + won(r.gross) + "(" + kind + ")" + (!r.fc ? "" : !A ? " · 포캐스트 " + won(r.fc) + (day ? " · 차이 " + (r.gross > r.fc ? "+" : "") + won(r.gross - r.fc) : r.d === E.today ? " · " + k2SalLeft_(r, " 남았어요", " 넘었어요") : "") : k === "포캐스트" ? " · 포캐스트" + rate("와") : " · 포캐스트 " + won(r.fc) + rate("과")));
  if (k === "객수" ? aov : r.cust != null) L.push("- " + (k === "객수" ? "" : "객수 " + k2SalN_(r.cust) + (k === "객단가" || r.custEnd === r.done ? "" : r.custEnd ? "(하루 전체)" : "(" + cw + ")")) + (k === "객단가" || !aov ? "" : (k === "객수" ? "" : " · ") + (r.aov ? "" : now) + "객단가 " + won(aov) + (k === "객수" ? low : "")));
  if (q == null && (r.net || r.total)) L.push("- " + k2SalNet_(r));
  // 평소와 견줌: 객수를 물었으면 객수끼리, 객단가면 객단가끼리
  if (day && u) L.push("- " + (k === "객수" && r.custEnd && u.cust ? usual + "평균 " + k2SalN_(u.cust) + ")" + gap(r.cust / u.cust - 1, "과", "많아요", "적어요") : k === "객단가" && r.aov && u.aov ? usual + won(u.aov) + ")" + gap(r.aov / u.aov - 1, "과") : (k === "Gross" ? "" : "Gross는 ") + usual + "평균 " + k2Man_(u.gross) + ")" + gap(r.gross / u.gross - 1, "과")));
  return L.concat(r.notes.filter((n) => /서로 다름|못 받음/.test(n)).map((n) => "- " + n)).join("\n");
}

// ---------- 기간 ----------
// { ok, why, from, to(기록이 있는 만큼 줄인 기간), asked, first, cut, days:[하루 줄], n, sum, avg, max, min, net, total, cust, aov, fc:{n,sum,act,pct,mae,up,down,far}, byW:[{w,n,avg,nx,avgx,nc,avgc,fc}], hol:[공휴일 줄], x:{공휴일 뺀 n · avg},
//   miss:[기록 없는 지난 날], part:[중간값만 있는 날 · 합계에 안 넣음], soft:[확정으로 확인 안 된 마감 값], ahead:{n,fc,from,to}(오늘 뒤 포캐스트), blank: 물은 앞날 가운데 포캐스트도 없는 날 수 }  opt.dow: [5,6] 이면 그 요일만(0 = 일)
function k2Sales_(E, from, to, opt) {
  const o = opt || {}, bad = !k2IsDay_(from) || !k2IsDay_(to), a = bad || from <= to ? from : to, b = bad || from <= to ? to : from, none = { n: 0, days: [], miss: [], part: [], soft: [], hol: [], byW: [] };
  if (bad) return Object.assign({ ok: false, why: "날짜를 못 읽음", from: "", to: "", asked: { from: a, to: b } }, none);
  const cf = k2Add_(b < E.today ? b : E.today, 1 - K2_SAL_CUST); k2SalNeed_(E, E.kv.list("setDay.").map((k) => k.slice(7)).filter((d) => d >= a && d >= cf && d <= b));
  // 기록이 있는 만큼만 봄. 400일이 넘으면 최근 쪽을 남김(옛날 쪽만 남기고 말없이 자르던 것)
  const rec = k2SalRec_(E), one = rec.from, end = rec.to > E.today ? rec.to : E.today, hi = b > end ? end : b, lo0 = one && a < one ? one : a, cut = lo0 <= hi && k2Diff_(lo0, hi) >= K2_SAL_MAX, lo = cut ? k2Add_(hi, 1 - K2_SAL_MAX) : lo0;
  const rows = lo <= hi ? k2Range_(lo, hi, K2_SAL_MAX).filter((d) => !o.dow || o.dow.indexOf(k2Dow_(d)) >= 0).map((d) => k2SalRow_(E, d, d < cf)) : [], ok = rows.some((r) => r.gross != null || r.fc);
  const R = rows.filter((r) => r.done && r.gross), fut = b < E.today ? 0 : k2Range_(a > E.today ? a : E.today, b).filter((d) => !o.dow || o.dow.indexOf(k2Dow_(d)) >= 0).length, hol = R.filter((r) => r.hol), X = R.filter((r) => !r.hol), next = rows.filter((r) => !r.done && r.d >= E.today && r.fc);
  return Object.assign({ ok: ok, why: ok ? "" : !one ? "앱에 매출 기록이 없음" : rows.length ? "이 기간에 받은 값이 없음" : b < one ? "앱 매출 기록은 " + k2SalD_(E, one) + "부터" : "포캐스트는 " + k2SalD_(E, end) + "까지만 있음", from: rows.length ? lo : a, to: rows.length ? hi : b, asked: { from: a, to: b }, first: one, cut: cut, dow: o.dow || null, days: rows }, k2SalStat_(R), {
    byW: k2SalByW_(R), hol: hol, x: hol.length && X.length ? { n: X.length, avg: k2Avg_(X.map((r) => r.gross)) } : null, miss: rows.filter((r) => r.gross == null && r.d < E.today), part: rows.filter((r) => !r.done && r.gross != null),
    soft: R.filter((r) => r.kind !== "확정"), ahead: next.length ? { n: next.length, fc: k2Sum_(next.map((r) => r.fc)), from: next[0].d, to: next[next.length - 1].d } : null, blank: fut - rows.filter((r) => r.d >= E.today && (r.done || r.fc)).length });
}
const k2SalSpan_ = (E, r) => (r.from === r.to ? k2SalD_(E, r.from) : k2SalD_(E, r.from) + "~" + k2SalD_(E, r.to)) + (r.dow ? " " + K2_SAL_W.filter((w) => r.dow.indexOf(K2_W.indexOf(w)) >= 0).join("·") + "요일만" : "");
// 하루 한 줄. 35일이 넘으면 주마다, 26주가 넘으면 달마다 한 줄
function k2SalLines_(E, r, cust) {
  const day = (x) => "- " + k2SalMd_(x) + " " + (x.gross == null ? (x.d < E.today ? "기록 없음" : "아직") + (x.fc ? " · 포캐스트 " + k2Man_(x.fc) : "") : (cust ? (x.cust == null ? "객수 기록 없음" : k2SalN_(x.cust) + (x.done && !x.custEnd ? "(중간 집계)" : "") + (x.aov ? " · 객단가 " + k2SalWon_(x.aov) : "")) + " · " : "") + k2Man_(x.gross) + (x.done ? (x.fc ? " · 포캐스트 " + k2Man_(x.fc) + "(" + k2SalPc_(x.pct) + ")" : "") : " (" + k2SalKind_(E, x) + ")") + (!cust && x.custEnd ? " · " + k2SalN_(x.cust) : ""));
  if (r.days.length <= 35) return r.days.map(day);
  const m = new Map(), week = r.days.length <= 182; r.days.filter((x) => x.done).forEach((x) => { const k = week ? k2Mon_(x.d) : x.d.slice(0, 7); if (!m.has(k)) m.set(k, []); m.get(k).push(x); });
  return Array.from(m.values()).map((a) => { const s = k2SalStat_(a); return "- " + (week ? k2Md_(a[0].d) + "~" + k2Md_(a[a.length - 1].d) : a[0].d.slice(0, 7)) + " " + s.n + "일 합계 " + k2SalWon_(s.sum) + " · 하루 평균 " + k2Man_(s.avg) + (s.fc ? " · 포캐스트 대비 " + k2SalPc_(s.fc.pct) : "") + (s.cust ? " · 객수 " + k2SalN_(s.cust.sum) : ""); });
}
// opt.brief: 날마다 줄 없이 · opt.cust: 객수부터. 하루만 물었으면 하루 글로
function k2SalesTxt_(E, r, opt) {
  const o = opt || {}; if (r.asked.from === r.asked.to) return k2DayTxt_(E, k2Day_(E, r.asked.from), o);
  const h = "[" + (o.cust ? "객수 " : "매출 ") + (r.from ? k2SalSpan_(E, r) : "") + "] "; if (!r.ok) return h + "기록 없음 · " + r.why;
  const L = [], c = r.cust, cu = c ? "객수 합계 " + k2SalN_(c.sum) + " · 하루 평균 " + k2SalN_(c.avg) + "(" + (c.n < r.n ? "객수 기록이 있는 " : "") + c.n + "일)" + (r.aov ? " · 객단가 " + k2SalWon_(r.aov) : "") : "", gr = r.n ? "Gross 합계 " + k2SalWon_(r.sum) + "(" + r.n + "일) · 하루 평균 " + k2SalWon_(r.avg) : "끝난 날의 실적 없음", f = r.fc;
  L.push(h + (o.cust ? cu || "객수 기록 없음" : gr)); if (o.cust && r.n) L.push("- " + gr);
  if (f) L.push("- 포캐스트 합 " + k2SalWon_(f.sum) + "보다 " + k2SalPc_(f.pct) + (f.n < r.n ? "(포캐스트가 있는 " + f.n + "일끼리)" : "") + " · 하루 오차 평균 " + k2SalCut_(f.mae) + " · 실제가 위 " + f.up + "일, 아래 " + f.down + "일 · 가장 벗어난 날 " + k2SalMd_(f.far) + " " + k2SalPc_(f.far.pct));
  if (r.n > 1) L.push("- 가장 큰 날 " + k2SalMd_(r.max) + " " + k2SalWon_(r.max.gross) + " · 가장 작은 날 " + k2SalMd_(r.min) + " " + k2SalWon_(r.min.gross));
  if (r.byW.length > 1 && r.n > r.byW.length) {
    L.push("- 요일별 하루 평균: " + r.byW.map((x) => x.w + " " + k2Man_(x.avg) + "(" + x.n + "일)").join(" · "));
    if (f) L.push("- 요일별 포캐스트 대비: " + r.byW.filter((x) => x.fc).map((x) => x.w + " " + k2SalPc_(x.fc.pct)).join(" · "));
  }
  if (r.x) L.push("- 공휴일 " + k2SalMds_(r.hol, 8) + " 빼면 하루 평균 " + k2Man_(r.x.avg) + "(" + r.x.n + "일)" + r.byW.filter((x) => x.nx && x.nx < x.n).map((x) => " · " + x.w + " " + k2Man_(x.avgx) + "(" + x.nx + "일)").join(""));
  if (cu && !o.cust) L.push("- " + cu);
  if (r.net || r.total) L.push("- " + [r.net ? "순매출 합계 " + k2SalWon_(r.net.sum) + "(" + r.net.n + "일)" : "", r.total ? "Total Sales 합계 " + k2SalWon_(r.total.sum) + "(" + r.total.n + "일)" : ""].filter(Boolean).join(" · "));
  r.part.forEach((x) => L.push("- " + k2SalLab_(E, x) + " " + k2SalWon_(x.gross) + " · " + k2SalKind_(E, x) + " (합계에 안 넣음)"));
  if (r.ahead) L.push("- 남은 날 포캐스트 " + (r.ahead.n === 1 ? k2Md_(r.ahead.from) + " " : k2Md_(r.ahead.from) + "~" + k2Md_(r.ahead.to) + " " + r.ahead.n + "일 합 ") + k2SalWon_(r.ahead.fc) + (r.n ? " · 끝난 날 합계와 더하면 " + k2SalWon_(r.sum + r.ahead.fc) : "") + (r.blank ? " · 포캐스트가 아직 없는 " + r.blank + "일은 빠져 있음" : ""));
  else if (r.blank) L.push("- 남은 " + r.blank + "일은 포캐스트가 아직 없음");
  if (r.soft.length) L.push("- 확정으로 확인되지 않은 마감 값: " + k2SalMds_(r.soft, 8));
  if (r.miss.length) L.push("- 매출 기록이 없는 날 " + r.miss.length + "일: " + k2SalMds_(r.miss, 10));
  if (r.asked.from < r.from) L.push("- " + (r.cut ? "기간이 길어 최근 " + K2_SAL_MAX + "일만 셈" : "앱 매출 기록은 " + k2SalD_(E, r.first) + "부터라 그 앞은 없음"));
  return (o.brief ? L : L.concat(k2SalLines_(E, r, o.cust))).join("\n");
}

// ---------- 두 기간 견주기 ----------
// 견줄 앞 기간: 하루 · 한 주는 지난주 같은 요일, 달은 지난달 같은 날까지, 그 밖은 바로 앞의 같은 길이(요일이 맞게 7일씩 물림). last: 기간이 아직 안 끝났을 때 마지막으로 끝난 날
function k2SalBase_(a, last) {
  const n = k2Diff_(a.from, a.to) + 1, k = 7 * Math.ceil(n / 7), to = last && last < a.to ? last : a.to, end = k2Add_(a.from, -1), t = end.slice(0, 8) + to.slice(8);
  if (a.from.slice(8) === "01" && n > 7 && a.from.slice(0, 7) === a.to.slice(0, 7)) return { from: end.slice(0, 8) + "01", to: k2Add_(to, 1).slice(8) === "01" || t > end ? end : t };
  return { from: k2Add_(a.from, -k), to: k2Add_(to, -k) };
}
const k2SalLast_ = (r) => r.days.filter((x) => x.done).map((x) => x.d).slice(-1)[0] || "";
// 물은 기간 A 가 견줄 기간 B 보다 몇 % 인가. A · B = [첫날, 끝날] 또는 { from, to }, B 가 없으면 k2SalBase_.
// { ok, why, a, b, sum, avg, dow(같은 요일끼리 맞춘 값), dowx(공휴일도 뺌), mix(요일 구성이 다른 정도 0~1), mid:{x,ref,w,n}(A 에 오늘 중간값뿐일 때 B 의 같은 요일 하루의 몇 배), cust, custDow, aov, byW:[{w,a,b,pct}] } — 비율은 A ÷ B − 1
function k2SalesCmp_(E, A, B) {
  const two = (x) => (Array.isArray(x) ? { from: x[0], to: x[1] || x[0] } : { from: x.from, to: x.to || x.from }), a0 = two(A || {}), a = k2Sales_(E, a0.from, a0.to), b0 = B ? two(B) : a.from ? k2SalBase_(a.asked, k2SalLast_(a)) : a0, b = k2Sales_(E, b0.from, b0.to);
  const part = !a.n && a.part.length === 1 ? a.part[0] : null, r = { ok: b.n > 0 && (a.n > 0 || !!part), why: "", a: a, b: b, sum: null, avg: null, dow: null, dowx: null, mix: 0, mid: null, cust: null, custDow: null, aov: null, byW: [] };
  if (!r.ok) { const s = a.n || part ? b : a; r.why = s.from > E.today ? k2J_(k2SalSpan_(E, s), "은는") + " 아직 안 온 날" : s.from ? k2SalSpan_(E, s) + "에 하루가 끝난 매출 기록이 없음" + (s.first && s.asked.from < s.first ? " · 앱 매출 기록은 " + k2SalD_(E, s.first) + "부터" : "") : s.why; return r; }
  const rel = (x, y) => (x > 0 && y > 0 ? x / y - 1 : null), of = (s, w) => s.byW.filter((x) => x.w === w)[0];
  if (part) { const q = of(b, part.w), ref = q ? q.avg : b.avg; r.mid = { x: part.gross / ref, ref: ref, w: q ? q.w : "", n: q ? q.n : b.n }; return r; }
  // 요일 맞춤: B 의 요일 평균이 A 의 요일 구성대로 있었다면
  const fit = (n, av) => { let x = 0, y = 0; K2_SAL_W.forEach((w) => { const p = of(a, w), q = of(b, w); if (p && q && p[n] && q[n]) { x += p[n] * p[av]; y += p[n] * q[av]; } }); return rel(x, y); };
  r.sum = rel(a.sum, b.sum); r.avg = rel(a.avg, b.avg); r.dow = fit("n", "avg"); r.mix = k2Sum_(K2_SAL_W.map((w) => { const p = of(a, w), q = of(b, w); return Math.abs((p ? p.n : 0) / a.n - (q ? q.n : 0) / b.n) / 2; }));
  r.dowx = a.hol.length + b.hol.length ? fit("nx", "avgx") : null; r.cust = a.cust && b.cust ? rel(a.cust.avg, b.cust.avg) : null; r.custDow = fit("nc", "avgc"); r.aov = rel(a.aov, b.aov);
  r.byW = a.byW.map((p) => { const q = of(b, p.w) || null; return { w: p.w, a: p, b: q, pct: q ? rel(p.avg, q.avg) : null }; });
  return r;
}
function k2SalesCmpTxt_(E, r) {
  const a = r.a, b = r.b; if (!r.ok) return "[매출 비교] 견줄 수 없음 · " + r.why;
  const span = (s) => k2SalSpan_(E, { from: s.from, to: k2SalLast_(s) || s.to, dow: s.dow }), L = ["[매출 비교] " + span(a) + " ↔ " + span(b)], pc = (x) => (x == null ? "" : " → " + k2SalPc_(x)), nd = (s) => (s.n > 1 ? "(" + s.n + "일)" : ""), eq = a.n === b.n, one = a.n === 1 && b.n === 1, mix = r.mix > 1e-9 && r.dow != null, far = mix && r.mix > 0.1, thin = far || [a, b].some((s) => s.cust && s.cust.n < s.n), cu = (s) => k2SalN_(s.cust.avg) + (s.cust.n < s.n ? "(객수 기록이 있는 " + s.cust.n + "일)" : ""); // thin: 요일 구성이 다르거나 객수가 며칠치뿐이면 평균끼리 바로 견주지 않음
  if (r.mid) L.push("- 지금까지 " + k2SalWon_(a.part[0].gross) + "은 견준 " + (b.n === 1 ? "날 하루 전체 " : "기간의 " + (r.mid.w ? r.mid.w + "요일" : "하루") + (r.mid.n > 1 ? " 평균(" + r.mid.n + "일) " : " 하루 전체 ")) + k2SalWon_(r.mid.ref) + "의 " + k2SalCut_(r.mid.x));
  else {
    L.push("- Gross" + (one ? "" : " 합계") + " " + k2SalWon_(a.sum) + nd(a) + " ↔ " + k2SalWon_(b.sum) + nd(b) + (eq ? pc(r.sum) : " · 날 수가 달라 합계끼리는 못 견줌"));
    if (!eq) L.push("- 하루 평균 " + k2Man_(a.avg) + " ↔ " + k2Man_(b.avg) + (far ? "" : pc(r.avg)));
    if (mix) L.push("- 요일 구성이 달라 같은 요일끼리 맞추면 " + k2SalPc_(r.dow));
    if (r.dowx != null && Math.abs(r.dowx - r.dow) > 5e-4) L.push("- 공휴일(" + k2SalMds_(a.hol.concat(b.hol), 6) + ")을 빼고 같은 요일끼리 견주면 " + k2SalPc_(r.dowx));
    if (r.cust != null) L.push("- " + (one ? "객수 " : "하루 평균 객수 ") + cu(a) + " ↔ " + cu(b) + (thin && r.custDow != null ? " · 같은 요일끼리 맞추면 " + k2SalPc_(r.custDow) : pc(r.cust)) + (r.aov == null ? "" : " · 객단가 " + k2SalWon_(a.aov) + " ↔ " + k2SalWon_(b.aov) + (thin ? "" : pc(r.aov))));
    if (a.fc && b.fc) L.push("- 포캐스트 대비 " + k2SalPc_(a.fc.pct) + " ↔ " + k2SalPc_(b.fc.pct));
    if (!one) r.byW.forEach((x) => L.push("- " + x.w + " " + k2Man_(x.a.avg) + (x.a.n > 1 ? "(" + x.a.n + "일 평균)" : "") + " ↔ " + (x.b ? k2Man_(x.b.avg) + (x.b.n > 1 ? "(" + x.b.n + "일 평균)" : "") + pc(x.pct) : "없음")));
  }
  [a, b].forEach((s) => { s.part.forEach((x) => L.push("- " + k2J_(k2SalLab_(E, x), "은는") + " " + k2SalWon_(x.gross) + " · " + k2SalKind_(E, x) + (r.mid && s === a ? "" : " (견줌에 안 넣음)"))); if (s.miss.length) L.push("- 매출 기록이 없는 날: " + k2SalMds_(s.miss, 6)); if (s.asked.from < s.from) L.push("- 앱 매출 기록은 " + k2SalD_(E, s.first) + "부터라 그 앞은 없음"); });
  const soft = a.soft.concat(b.soft); if (soft.length) L.push("- 확정으로 확인되지 않은 마감 값: " + k2SalMds_(soft, 6));
  return L.join("\n");
}

// ---------- 지난 기록에서 배운 것 ----------
// 우연을 사실로 말하지 않기 위해: 앞 절반에서 보인 쏠림이 뒤 절반에서도 같은 쪽으로 min 넘게 있고, 전체로도 흔들림의 2.5배(t)를 넘을 때만 keep(한 번에 열 가지 넘게 보므로 2 보다 높게).
// always = keep 이면서 뒤 절반 날의 2/3 이상이 그쪽(하루 이틀이 끌고 간 평균은 '늘 그렇다'가 아님). a = 시간 차례의 로그 비율, min = 말할 만한 크기, v0 = 견준 쪽 평균이 흔들리는 몫(분산)
const K2_SAL_T = 2.5, k2SalSide_ = (a, s) => a.filter((x) => x * s > 0).length * 3 >= a.length * 2;
function k2SalHalf_(a, min, v0) {
  const h = Math.floor(a.length / 2), p = k2Avg_(a.slice(0, h)), q = k2Avg_(a.slice(h)), m = k2Avg_(a), se = Math.sqrt(k2SalVar_(a, m) / a.length + (v0 || 0)), seen = a.length >= 6 && Math.abs(p) >= min, keep = seen && p * q > 0 && Math.abs(q) >= min && Math.abs(m) >= K2_SAL_T * se;
  return { n: a.length, up: a.filter((x) => x > 0).length, x: Math.exp(m) - 1, a: Math.exp(p) - 1, b: Math.exp(q) - 1, seen: seen, keep: keep, always: keep && k2SalSide_(a.slice(h), p) };
}
const k2SalVar_ = (a, m) => k2Sum_(a.map((x) => (x - m) * (x - m))) / Math.max(1, a.length - 1);
// 요즘(now)이 그 앞(was)과 다른가: 같은 요일끼리 견줌. was 는 요즘의 요일 구성에 맞춘 앞 기간 평균
function k2SalMove_(now, was, min) {
  const ref = {}, lg = (r) => Math.log(r.gross) - ref[r.w].l; K2_SAL_W.forEach((w) => { const a = was.filter((r) => r.w === w).map((r) => r.gross); if (a.length) ref[w] = { l: k2Avg_(a.map(Math.log)), v: k2Avg_(a) }; });
  const A = now.filter((r) => ref[r.w]); if (A.length < 10 || was.length < 20) return null;
  const x = k2Avg_(A.map((r) => r.gross)), y = k2Avg_(A.map((r) => ref[r.w].v));
  return Object.assign(k2SalHalf_(A.map(lg), min, k2SalVar_(was.map(lg), 0) / was.length), { now: x, was: y, pct: x / y - 1, nWas: was.length });
}
// 객단가는 손님 수로 무게를 둔다(손님 적은 날이 똑같은 몫으로 흔들지 않게)
function k2SalAov_(now, was, min) {
  const ok = (a) => a.filter((r) => r.aov), A = ok(now), B = ok(was); if (A.length < 6 || B.length < 6) return null;
  const v = (a) => k2SalStat_(a).aov, h = Math.floor(A.length / 2), y = v(B), p = v(A.slice(0, h)) / y - 1, q = v(A.slice(h)) / y - 1, m = v(A) / y - 1, va = (a, k) => k2Sum_(a.map((r) => Math.pow(r.cust * (r.aov / y - 1 - k), 2))) / Math.pow(k2Sum_(a.map((r) => r.cust)), 2);
  return { now: v(A), was: y, n: A.length, nWas: B.length, pct: m, a: p, b: q, keep: Math.abs(p) >= min && p * q > 0 && Math.abs(q) >= min && k2SalSide_(A.slice(h).map((r) => r.aov / y - 1), p) && Math.abs(m) >= K2_SAL_T * Math.sqrt(va(A, m) + va(B, 0)) };
}
const K2_SAL_SPAN = 70; // 배우는 기간: 요일마다 10번
const k2SalSlot_ = (E) => E.today + "|" + (E.hr < 10.5 ? 0 : 1); // 아침 확정이 들어온 뒤에 한 번 더 배움
// 매출 · 포캐스트 · 객수 · 마감 · 공휴일 · 행사
function k2SalLearnD_(E) {
  return k2Cached_(E, "k2SalD|" + k2SalSlot_(E), 21600, () => {
    const end = k2Add_(E.today, -1), from = k2Add_(end, 1 - K2_SAL_SPAN), avg = k2Avg_, lg = Math.log;
    k2SalNeed_(E, E.kv.list("setDay.").map((k) => k.slice(7)).filter((d) => d >= from && d <= end), ["events"]);
    const rec = k2SalRec_(E).from, all = rec && rec <= end ? k2Range_(k2Diff_(rec, end) >= K2_SAL_MAX ? k2Add_(end, 1 - K2_SAL_MAX) : rec, end).map((d) => k2SalRow_(E, d, d < from)).filter((r) => r.done && r.gross) : [], at = {}; all.forEach((r) => { at[r.d] = r; });
    const R = all.filter((r) => r.d >= from), N = R.filter((r) => !r.hol), we = (r) => r.w === "토" || r.w === "일", wd = (r) => !we(r), seg = (a, b) => N.filter((r) => r.d > k2Add_(end, -b) && r.d <= k2Add_(end, -a)), half = (a, i) => avg(i ? a.slice(Math.floor(a.length / 2)) : a.slice(0, Math.floor(a.length / 2)));
    if (N.length < 28) return { ok: false, why: "끝난 날 기록이 " + N.length + "일뿐이라 배우기에 모자람" };
    // 요일별: 6번 넘게 있는 요일만
    const dow = K2_SAL_W.map((w) => { const a = N.filter((r) => r.w === w), s = k2SalStat_(a), F = a.filter((r) => r.pct != null); return a.length < 6 ? null : { w: w, n: s.n, gross: Math.round(s.avg), cust: s.cust && s.cust.n >= 6 ? Math.round(s.cust.avg) : null, aov: s.aovN >= 6 ? Math.round(s.aov) : null,
      fc: F.length >= 6 ? { n: F.length, pct: s.fc.pct, up: s.fc.up, mae: s.fc.mae, half: k2SalHalf_(F.map((r) => lg(1 + r.pct)), lg(1.05)) } : null }; }).filter(Boolean);
    const S = k2SalStat_(N), er = (l) => l.filter((r) => r.pct != null).map((r) => Math.abs(r.pct)), e1 = er(N.filter(wd)), e2 = er(N.filter(we)), g0 = half(e1, 0) / half(e2, 0), g1 = half(e1, 1) / half(e2, 1), two = e1.length >= 6 && e2.length >= 6;
    const fc = S.fc && S.fc.n >= 6 ? { n: S.fc.n, pct: S.fc.pct, mae: S.fc.mae, up: S.fc.up, all: k2SalHalf_(N.filter((r) => r.pct != null).map((r) => lg(1 + r.pct)), lg(1.05)), wd: two ? avg(e1) : null, we: two ? avg(e2) : null, gap: two && (Math.min(g0, g1) >= 1.3 || Math.max(g0, g1) <= 1 / 1.3) } : null;
    // Gross 가운데 Total Sales 로 잡히는 몫
    const sh = (f) => { const a = N.filter((r) => r.total && f(r)).map((r) => r.total / r.gross); return a.length >= 6 ? { n: a.length, x: k2Med_(a) } : null; };
    // 마감 수집 값 → 다음 날 확정
    const C = Array.from(k2SalChk_(E).m.values()).filter((r) => k2SalPos_(r.final) && k2SalPos_(r.night)).map((r) => ({ d: r.day, x: k2V_(r.final) / k2V_(r.night) - 1 })).sort((a, b) => (a.d < b.d ? -1 : 1)), cx = C.map((r) => r.x);
    const close = C.length >= 6 ? { n: C.length, from: C[0].d, to: C[C.length - 1].d, up: cx.filter((x) => x > 0).length, down: cx.filter((x) => x < 0).length, avg: avg(cx), max: C.slice().sort((a, b) => b.x - a.x)[0] } : null;
    const H = k2SalHolX_(E), hx = H.map((h) => h.x), hol = H.length >= 6 ? { n: H.length, avg: avg(hx), up: hx.filter((x) => x > 1).length, half: k2SalHalf_(hx.map(lg), lg(1.1)), list: H.slice(-8) } : null;
    // 컨벤션 행사: 같은 요일의 앞뒤 4주와 견줌. 앞과 뒤 양쪽에 견줄 날이 있는 날만(매출이 오르는 때에 앞하고만 견주면 행사 덕으로 잘못 봄)
    const ev = k2SalObj_(E, "events").days || {}, ex = (d) => Number((ev[d] || {}).exh) > 0, any = (d) => Number((ev[d] || {}).n) > 0;
    const evt = (on, skip) => {
      const X = all.filter((r) => !r.hol && on(r.d)).map((r) => { const b = [-28, -21, -14, -7, 7, 14, 21, 28].map((k) => at[k2Add_(r.d, k)]).filter((y) => y && !y.hol && !skip(y.d)); return b.some((y) => y.d < r.d) && b.some((y) => y.d > r.d) ? { d: r.d, l: lg(r.gross) - avg(b.map((y) => lg(y.gross))) } : null; }).filter(Boolean);
      return X.length >= 6 ? Object.assign(k2SalHalf_(X.map((y) => y.l), lg(1.05)), { from: X[0].d, to: X[X.length - 1].d }) : null;
    };
    const aov = (f) => k2SalAov_(seg(0, 28).filter(f), seg(28, 56).filter(f), 0.03);
    return { ok: true, from: R[0].d, to: R[R.length - 1].d, n: R.length, dow: dow, fc: fc, total: { wd: sh(wd), we: sh(we) }, flow: k2SalMove_(seg(0, 14), seg(14, 42), lg(1.05)), aov: { all: aov(() => true), wd: aov(wd), we: aov(we) }, close: close, hol: hol, exh: evt(ex, ex), conf: evt((d) => any(d) && !ex(d), any) };
  });
}
// 20시 중간값이 하루의 얼마쯤인가. 앞 절반의 가운데값으로 뒤 절반을 맞혀 보고, 포캐스트보다 잘 맞을 때만 keep
function k2SalEve_(E) {
  return k2Cached_(E, "k2SalV|" + k2SalSlot_(E), 21600, () => {
    const ks = E.kv.list("daySnap.").filter((k) => k2IsDay_(k.slice(8)) && k.slice(8) < E.today).slice(-30); k2SalNeed_(E, ks.map((k) => k.slice(8)), ks);
    const V = ks.map((k) => { const d = k.slice(8), s = k2SalObj_(E, k).sales || {}, t = k2At_(s.at), g = k2SalPos_(s.gross), r = k2SalRow_(E, d); return s.day === d && g && t && k2Ymd_(t) === d && k2SalEveOn_(t) && r.kind === "확정" ? { d: d, x: g / r.gross, f: r.fc ? Math.abs(r.fc / r.gross - 1) : null } : null; }).filter(Boolean);
    const x = V.map((v) => v.x), h = Math.floor(V.length / 2), m = k2Med_(x.slice(0, h)), f = V.slice(h).filter((v) => v.f != null).map((v) => v.f); if (V.length < 6) return { ok: false, why: "20시 값과 확정 값이 함께 있는 날이 " + V.length + "일뿐임" };
    const err = k2Avg_(x.slice(h).map((y) => Math.abs(y / m - 1))), fe = f.length ? k2Avg_(f) : null;
    return { ok: true, n: V.length, from: V[0].d, to: V[V.length - 1].d, med: k2Med_(x), lo: Math.min.apply(null, x), hi: Math.max.apply(null, x), err: err, fcErr: fe, keep: fe == null || err < fe };
  });
}
const k2SalEveOn_ = (t) => k2Hr_(t) >= 19.5 && k2Hr_(t) < 20.75;
// 오늘 값이 20시 무렵 중간값이면 그 비율로 어림한 하루 매출
function k2SalEst_(E, r) { const v = r.gross > 0 && r.at && k2SalEveOn_(r.at) ? k2SalEve_(E) : null; return v && v.ok && v.keep ? { v: r.gross / v.med, med: v.med, n: v.n, err: v.err } : null; }
// 두 묶음(A · B = 날 번호들)에서 메뉴 100개당 판매 견주기. 주말·공휴일과 평일을 따로 셈해 요일 구성이 달라도 맞고, 날마다 들쭉날쭉한 메뉴는 그만큼 z 를 깎는다. flat: 주말과 평일을 견줄 때
function k2SalPer_(q, D, A, B, flat) {
  const G = (I) => k2Sum_(I.map((i) => D[i].g)), N = (I) => k2Sum_(I.map((i) => q[i])), kind = (i) => (flat ? 0 : D[i].s), rate = [0, 0], all = A.concat(B); let want = 0, got = 0, ga = 0, v = 0;
  [0, 1].forEach((s) => {
    const a = A.filter((i) => kind(i) === s), b = B.filter((i) => kind(i) === s), c = a.concat(b); if (!c.length) return;
    rate[s] = N(c) / G(c); if (!a.length || !b.length) return;
    const k = G(a) / G(b); want += N(b) * k; got += N(a); ga += G(a); v += rate[s] * G(a) * (1 + k); // want = B 의 비율대로였다면 A 에서 나갔을 개수
  });
  const chi = k2Sum_(all.map((i) => { const e = rate[kind(i)] * D[i].g; return e > 0 ? (q[i] - e) * (q[i] - e) / e : 0; })), phi = Math.max(1, chi / Math.max(1, all.length - 2));
  return { n: N(all), ra: ga ? got / ga : 0, rb: ga ? want / ga : 0, x: want > 0 ? got / want : got > 0 ? 99 : 1, z: v > 0 ? (got - want) / Math.sqrt(phi * v) : 0 };
}
const K2_SAL_SKIP = /리필|설문|추가|생수|^물$/; // 손님이 고른 음식이 아닌 단추
// 메뉴: 많이 나간 것 · 요즘 오르내린 것 · 주말과 평일의 차이. 이름 합치기 · 소계 빼기 · 하루 수량은 62_menu 의 k2Menu_ 그대로라 메뉴 답과 숫자가 같다
function k2SalLearnM_(E) {
  return k2Cached_(E, "k2SalM|" + k2SalSlot_(E), 21600, () => {
    if (typeof k2Menu_ !== "function") return { ok: false, why: "메뉴 판매를 읽는 부분이 없음" };
    const end = k2Add_(E.today, -1), ks = E.kv.list("menuDay.").map((k) => k.slice(8)).filter((d) => k2IsDay_(d) && d <= end).slice(-56); k2SalNeed_(E, []); E.kv.need(k2MenuKeys_(E, ks));
    // 예전 POS 날은 메뉴 이름이 달라서, 마감까지 안 받은 날은 수량이 모자라서 뺀다
    const D = ks.filter((d) => { const x = k2MenuDay_(E, d), r = k2SalRow_(E, d, true); return x.ok && !x.old && !x.part && r.done && r.gross; }).map((d) => ({ d: d, s: k2Dow_(d) % 6 === 0 || k2SalHol_(E, d) ? 1 : 0, g: 0 }));
    if (D.length < 14) return { ok: false, why: "메뉴 판매 기록이 " + D.length + "일뿐이라 배우기에 모자람" };
    const main = (r) => !/^Master/.test(r.c) && !K2_SAL_SKIP.test(r.m), M = k2Menu_(E, D[0].d, end), Q = M.rows.concat(M.etc.세트).filter((r) => !K2_SAL_SKIP.test(r.m)).map((r) => ({ m: r.m, q: D.map((x) => r.by[x.d] || 0) })); // Master = 세트에 딸린 수프 · 음료
    M.rows.filter(main).forEach((r) => D.forEach((x) => { x.g += (r.by[x.d] || 0) / 100; }));
    const idx = (f) => D.map((x, i) => i).filter((i) => f(D[i])), ago = (a, b) => idx((x) => x.d > k2Add_(end, -b) && x.d <= k2Add_(end, -a)), cut = (I, k) => (k ? I.slice(Math.floor(I.length / 2)) : I.slice(0, Math.floor(I.length / 2)));
    // 전체로 뚜렷하고(z · 배수 · 수량), 두 토막이 따로따로도 같은 쪽으로 뚜렷한(z 1.64 · 15%) 것만. 메뉴가 100개쯤이라 전체 z 만 보면 우연히 튄 것이 여럿 섞인다
    const pick = (A, B, parts, o) => {
      let seen = 0; const out = [];
      Q.forEach((v) => {
        const r = k2SalPer_(v.q, D, A, B, o.flat); if (r.n < o.n || Math.abs(r.z) < o.z || (r.x < o.x && r.x > 1 / o.x)) return; seen++;
        const up = r.x > 1; if (parts.every((p) => { const y = k2SalPer_(v.q, D, p[0], p[1], o.flat); return up ? y.x >= 1.15 && y.z >= 1.64 : y.x <= 1 / 1.15 && y.z <= -1.64; })) out.push({ m: v.m, up: up, ra: r.ra, rb: r.rb, q: r.n });
      });
      out.sort((a, b) => Math.abs(b.ra - b.rb) - Math.abs(a.ra - a.rb)); const l = (u) => out.filter((r) => r.up === u).slice(0, 6);
      return { nA: A.length, nB: B.length, seen: seen, kept: out.length, up: l(true), down: l(false) };
    };
    const W1 = ago(7, 14), W2 = ago(0, 7), P = ago(14, 42), we = idx((x) => x.s === 1), wd = idx((x) => x.s === 0), T = k2Menu_(E, k2Add_(end, -27), end);
    return { ok: true, n: D.length, from: D[0].d, to: D[D.length - 1].d, top: T.ok && T.days >= 6 ? { n: T.days, from: T.from, to: T.to, list: T.rows.filter(main).slice(0, 10).map((r) => ({ m: r.m, q: r.q, day: r.avg, per: r.per })) } : null,
      move: W1.length >= 5 && W2.length >= 5 && P.length >= 20 ? pick(W1.concat(W2), P, [[W1, P], [W2, P]], { n: 30, z: 2, x: 1.25 }) : null,
      week: we.length >= 6 && wd.length >= 12 ? pick(we, wd, [[cut(we, 0), cut(wd, 0)], [cut(we, 1), cut(wd, 1)]], { n: 40, z: 3, x: 1.3, flat: true }) : null };
  });
}
// { ok, why, day: 매출·포캐스트·객수·마감·공휴일·행사, eve: 20시 중간값, menu: 메뉴 }. keep(always) 이 아닌 것은 사실로 말하지 않는다
function k2Learn_(E) { const d = k2SalLearnD_(E), v = k2SalEve_(E), m = k2SalLearnM_(E), ok = d.ok || m.ok; return { ok: ok, why: ok ? "" : d.why, day: d, eve: v, menu: m }; }
// 주제: 요일 · 흐름 · 포캐스트 · 객단가 · 마감 · 행사 · 메뉴 (빈 글이나 모르는 말 = 모두)
function k2LearnTxt_(E, topic) {
  const t = String(topic || ""), ks = [["menu", /메뉴|판매/], ["fc", /포캐|포케|예상|예측|fc/i], ["cust", /객수|객단가|손님/], ["close", /마감|중간|20시|저녁/], ["hol", /공휴일|명절|행사|전시|컨벤션/], ["dow", /요일|매출|흐름|추세|주말|평일/]].filter((x) => x[1].test(t)).map((x) => x[0]), on = (k) => !ks.length || ks.indexOf(k) >= 0;
  const L = [], sp = (a, b) => k2Md_(a) + "~" + k2Md_(b), D = !ks.length || ks.some((k) => k !== "menu") ? k2SalLearnD_(E) : null, M = on("menu") ? k2SalLearnM_(E) : null;
  const V = on("close") ? k2SalEve_(E) : null;
  if (D && !D.ok) L.push("[지난 매출 기록] " + D.why);
  if (D && D.ok) {
    const f = D.fc, c = on("cust") || on("dow"), p = on("fc") || on("dow"), both = (h) => "앞 절반 " + k2SalPc_(h.a, 0) + ", 뒤 절반 " + k2SalPc_(h.b, 0);
    L.push("[지난 매출 기록에서 배운 것 · " + sp(D.from, D.to) + " " + D.n + "일 · 기간을 반으로 나눠 양쪽에서 같은 쪽인지까지 확인함]");
    if (on("dow") || on("fc") || on("cust")) D.dow.forEach((x) => L.push("- " + x.w + " " + x.n + "번(공휴일 뺌): 평균 Gross " + k2Man_(x.gross) + (x.cust && c ? " · 객수 " + k2SalN_(x.cust) : "") + (x.aov && c ? " · 객단가 " + k2SalWon_(x.aov) : "") + (x.fc && p ? " · 포캐스트 대비 " + k2SalPc_(x.fc.pct) + "(실제가 위 " + x.fc.up + "/" + x.fc.n + "번) · 오차 평균 " + k2SalCut_(x.fc.mae) : "")));
    if (on("dow") && D.flow) L.push("- 요즘 흐름: 최근 2주 하루 평균 " + k2Man_(D.flow.now) + " ↔ 그 앞 4주 " + k2Man_(D.flow.was) + "(공휴일 빼고 요일 맞춤) → " + k2SalPc_(D.flow.pct) + (D.flow.always ? " · 두 주 모두 같은 쪽" : " · 한 주만 그렇거나 평소 흔들림 안이라 흐름이라고 하기 어려움"));
    if (on("dow") && D.total.wd && D.total.we) L.push("- Total Sales 는 Gross 의 평일 " + k2SalCut_(D.total.wd.x, 0) + " · 주말 " + k2SalCut_(D.total.we.x, 0) + "쯤(가운데값 · 평일 " + D.total.wd.n + "일, 주말 " + D.total.we.n + "일)");
    if (on("fc") && f) {
      const b = D.dow.filter((x) => x.fc && x.fc.half.always), s = D.dow.filter((x) => x.fc && x.fc.half.seen).length;
      L.push("- 포캐스트 하루 오차 평균 " + k2SalCut_(f.mae) + "(" + f.n + "일 · 실제가 위 " + f.up + "일)" + (f.wd != null ? " · 평일 " + k2SalCut_(f.wd) + ", 주말 " + k2SalCut_(f.we) + (f.gap ? "(앞뒤 절반 모두 " + (f.wd > f.we ? "평일" : "주말") + " 오차가 큼)" : "") : ""));
      if (f.all.always) L.push("- 포캐스트가 전체로 늘 " + (f.all.x > 0 ? "낮음(실제가 " : "높음(실제가 ") + k2SalPc_(f.all.x, 0) + " · " + both(f.all) + ")");
      L.push(b.length ? "- 포캐스트가 늘 한쪽인 요일: " + b.map((x) => x.w + "요일 실제가 " + k2SalPc_(x.fc.half.x, 0) + "(" + both(x.fc.half) + " · " + x.fc.n + "번)").join(" · ") : "- 포캐스트가 늘 높거나 낮은 요일은 없음(앞 절반에서 쏠려 보인 요일 " + s + "개 가운데 뒤 절반까지 뚜렷하게 이어진 것 0개)");
    }
    if (on("cust")) [["all", "객단가"], ["wd", "평일 객단가"], ["we", "주말 객단가"]].forEach((z) => { const a = D.aov[z[0]]; if (a) L.push("- " + z[1] + ": 최근 4주 " + k2SalWon_(a.now) + " ↔ 그 앞 4주 " + k2SalWon_(a.was) + " → " + k2SalPc_(a.pct) + (a.keep ? "(두 토막 모두 같은 쪽)" : "(뚜렷한 변화는 아님)") + " · " + a.n + "일 ↔ " + a.nWas + "일, 공휴일 뺌"); });
    if (on("close") && D.close) L.push("- 밤 마감 수집 값은 다음 날 확정에서 " + D.close.n + "일 중 " + D.close.up + "일 늘고 " + (D.close.n - D.close.up - D.close.down) + "일 같음" + (D.close.down ? ", " + D.close.down + "일 줄어듦" : "") + " · 평균 " + k2SalPc_(D.close.avg) + " · 가장 크게 " + k2Md_(D.close.max.d) + " " + k2SalPc_(D.close.max.x));
    if (on("hol") && D.hol) L.push("- 공휴일은 같은 요일 평소(앞뒤 4주)의 평균 " + k2Num_(D.hol.avg, 1) + "배 · " + D.hol.n + "일 중 " + D.hol.up + "일이 평소보다 높음" + (D.hol.half.keep ? "" : " · 들쭉날쭉해 늘 그렇다고 하기 어려움") + ": " + k2SalHolTxt_(D.hol.list));
    if (on("hol") && D.exh) L.push("- 컨벤션 전시 · 박람회 날은 같은 요일 평소보다 " + k2SalPc_(D.exh.x, 0) + "(" + D.exh.n + "일 가운데 " + D.exh.up + "일이 높음 · " + both(D.exh) + ")" + (D.exh.keep ? "" : " · 앞뒤가 어긋나거나 흔들림 안이라 효과라고 하기 어려움"));
    if (on("hol") && D.conf) L.push("- 전시 없이 학회 · 세미나 · 공연만 있는 날은 " + (D.conf.keep ? "같은 요일 평소보다 " + k2SalPc_(D.conf.x, 0) : "뚜렷한 차이 없음") + "(" + D.conf.n + "일)");
  }
  if (V && V.ok && V.keep) L.push("- 20시 중간값은 그날 확정의 " + k2SalCut_(V.med, 0) + "쯤(가운데값 · " + sp(V.from, V.to) + " " + V.n + "일 · " + k2SalCut_(V.lo, 0) + "~" + k2SalCut_(V.hi, 0) + "). 이 비율로 어림하면 하루 매출 오차 평균 " + k2SalCut_(V.err, 0) + (V.fcErr != null ? "(같은 날 포캐스트는 " + k2SalCut_(V.fcErr, 0) + ")" : ""));
  if (M && !M.ok) L.push("[메뉴 판매 기록] " + M.why);
  if (M && M.ok) {
    const per = (v) => k2Num_(v, 2), two = (p, a, b, sub) => [[p.up, a], [p.down, b]].forEach((z) => { if (z[0].length) { L.push("[" + z[1] + " · 메뉴 100개 팔릴 때 · " + sub + "]"); z[0].forEach((x) => L.push("- " + x.m + " " + per(x.rb) + " → " + per(x.ra) + "개" + (x.rb ? " (" + k2SalPc_(x.ra / x.rb - 1, 0) + ")" : ""))); } });
    if (M.top) { L.push("[많이 나간 메뉴 · " + sp(M.top.from, M.top.to) + (M.top.n < k2Diff_(M.top.from, M.top.to) + 1 ? " 가운데 자료 있는 " : " ") + M.top.n + "일 · 세트에 딸린 수프 · 음료는 뺌]"); M.top.list.forEach((x) => L.push("- " + x.m + " " + k2Num_(x.q) + "개 · 하루 " + k2Num_(x.day, 1) + "개" + (x.per != null ? " · 매출 100만원당 " + per(x.per) + "개" : ""))); }
    if (M.move) { two(M.move, "요즘 더 나가는 메뉴", "요즘 덜 나가는 메뉴", "그 앞 4주 → 최근 2주 · 두 주 모두 같은 쪽인 것만"); L.push(M.move.kept ? "- 최근 2주에 달라 보인 메뉴 " + M.move.seen + "개 가운데 두 주 모두 같은 쪽인 것 " + M.move.kept + "개(많이 바뀐 것부터 6개씩)" : "- 최근 2주에 뚜렷하게 오르내린 메뉴 없음" + (M.move.seen ? "(달라 보인 " + M.move.seen + "개는 한 주만 그랬음)" : "")); } else L.push("- 요즘 오르내린 메뉴는 견줄 앞 4주 기록이 모자라 안 냄");
    if (M.week) { two(M.week, "주말 · 공휴일에 더 나가는 메뉴", "평일에 더 나가는 메뉴", "평일 " + M.week.nB + "일 → 주말 · 공휴일 " + M.week.nA + "일"); L.push("- 요일 하나하나의 메뉴 차이는 날이 모자라 우연과 못 가름(주말 · 공휴일과 평일로만 견줌)"); }
  }
  return L.join("\n");
}
