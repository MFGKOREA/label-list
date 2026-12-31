// GW 공통 규칙 · 자료 읽기: 빈 결과 가리기 · 덮어쓰기 지키기 · 겹친 줄 · 자료끼리 맞춰 보기 · 평소 범위 · 화면 모양 · 마감 값이 굳는 때
const KIND_T = { gross: "Gross", menu: "메뉴 판매", sets: "Set판매현황", orders: "주문현황", recv: "입고현황", xfer: "매장간재고이동", now: "오늘 Gross", menuToday: "오늘 메뉴", setsToday: "오늘 Set", hour: "시간대별매출", linecheck: "라인체크", ordtoday: "오늘 주문현황", stock: "월 수불", scout: "MIS 메뉴", push: "발주 전송", check: "MIS 발주 대조", hr: "HR 읽기", snap: "마감 스냅샷" };
const kindT = (k) => KIND_T[k] || str(k);

// 조회 한 번의 결과가 믿을 만한가. how = 표가 끝난 모양: rows 새 줄이 옴 · none 새로 불러왔고 정말 0줄 · same 요청은 끝났는데 표가 그대로 · timeout 끝을 못 봄 · error 요청이 오류로 끝남 · login 로그인 화면이 섞임
//  prev = 시트에 이미 있는 그 기간의 줄 수 · span = 조회한 날 수 → { ok, code, none }
function verdict(how, n, o) {
  const x = o || {}, prev = x.prev || 0, span = x.span || 1;
  if (how === "login") return { ok: false, code: "session" };
  if (how === "error") return { ok: false, code: "session" };
  if (how === "timeout") return { ok: false, code: "slow" };
  if (how === "same") return { ok: false, code: "empty" };
  if (n > 0) return { ok: true, code: "" };
  if (prev > 0) return { ok: false, code: "empty" };          /* 있던 자료가 0줄이 될 수 없음 */
  if (span >= (x.sure || 5)) return { ok: false, code: "empty" }; /* 닷새 넘게 한 줄도 없을 수 없는 자료 */
  return { ok: true, code: "nodata", none: 1 };
}
// 같은 줄 두 번 빼기. fields 가 모두 같은 줄만 같은 줄로 봄 → { rows, dup }
function dedupe(rows, fields) {
  const seen = {}, out = []; let dup = 0;
  arr(rows).forEach((r) => { const k = fields.map((f) => str(r[f])).join("\u0001"); if (seen[k]) { dup++; return; } seen[k] = 1; out.push(r); });
  return { rows: out, dup: dup };
}
const rowsSig = (rows, fields) => hash(arr(rows).map((r) => fields.map((f) => str(r[f])).join("\u0001")).sort().join("\u0002"));
// 날짜 하나치를 덮어쓰기 전: 줄이 크게 줄면 바로 덮지 않고 '한 번 더 같은 결과'가 나올 때만 덮음
//  prev·next = [{ [id], [qty] }] · o = { id: "code", hold: 지난번에 붙들어 둔 지문, sig: 이번 지문, drop: 0.25 } → { act: write|hold|same, why, lost: [] }
function guardDay(prev, next, o) {
  const x = o || {}, id = x.id || "code", key = (r) => str(r[id]), P = {}, N = {};
  arr(prev).forEach((r) => { P[key(r)] = 1; }); arr(next).forEach((r) => { N[key(r)] = 1; });
  const pk = Object.keys(P), lost = pk.filter((k) => !N[k]);
  if (!pk.length) return { act: "write", why: "", lost: [] };
  if (x.sig && x.prevSig && x.sig === x.prevSig) return { act: "same", why: "바뀐 것 없음", lost: [] };
  const big = !Object.keys(N).length || (lost.length >= 3 && lost.length / pk.length > (x.drop || 0.25));
  if (big && !(x.sig && x.hold === x.sig)) return { act: "hold", why: `있던 ${pk.length}줄 가운데 ${lost.length}줄이 안 보임 · 한 번 더 읽어 같으면 바꿈`, lost: lost };
  return { act: "write", why: big ? "두 번 읽어 같은 결과라 바꿈" : "", lost: lost };
}
// 조회 기간이 정말 먹었나: 받은 날짜들이 요청 범위 안인지, 처음 며칠이 통째로 비었는지
function covers(from, to, gotDays) {
  const g = arr(gotDays).filter(isDay).sort(); if (!g.length) return { ok: true, why: "" };
  const out = g.filter((d) => d < from || d > to); if (out.length) return { ok: false, code: "date", why: `요청(${md(from)}~${md(to)}) 밖 날짜가 섞임: ${out.slice(0, 3).map(md).join(", ")}` };
  const lead = diffDay(from, g[0]), span = diffDay(from, to) + 1;
  if (span >= 10 && lead >= Math.max(5, span * 0.4)) return { ok: false, code: "date", why: `앞 ${lead}일이 통째로 없음 (${md(g[0])}부터만 나옴) · 조회 시작 날짜가 안 먹힌 것 같음` };
  return { ok: true, why: "" };
}

// 평소 범위 배우기 (비율로 봄: 두 배와 절반을 같은 크기의 벗어남으로). vals = 날짜 차례의 숫자 · o = { need, lo: 가장 좁은 폭(배수, 1.3 = 30%) } → [아래, 가운데, 위, 개수] 또는 null
//  8개가 될 때까지는 배우는 중이라 넓게(두 배) 봄
function band(vals, o) {
  const x = o || {}, a = arr(vals).filter((v) => v > 0).map(Math.log), n = a.length; if (n < (x.need || 5)) return null;
  const m = med(a), w = Math.max((mad(a) || 0) * 1.4826 * 4, Math.log(x.lo || 1.3), n < 8 ? Math.LN2 : 0);
  return [Math.exp(m - w), Math.exp(m), Math.exp(m + w), n];
}
// 날짜 차례로 보며 지금 쓰는 기준만 남김: 같은 쪽으로 사흘 이어 벗어나면 '기준이 바뀜'으로 보고 그날부터 새로 배움(새 POS·가격 바뀜 뒤에 헛경보가 이어지지 않게) → { win, out: 지금 이어진 벗어남 수, shift: 기준이 바뀐 번 수 }
function track(vals, o) {
  let win = [], out = [], shift = 0;
  arr(vals).forEach((v) => {
    if (!(v > 0)) return; const b = band(win, o), side = !b ? 0 : v > b[2] ? 1 : v < b[0] ? -1 : 0;
    if (!side) { win.push(v); out = []; if (win.length > 35) win.shift(); return; }
    if (out.length && out[0][1] !== side) out = [];
    out.push([v, side]); if (out.length >= 3) { win = out.map((e) => e[0]); out = []; shift++; }
  });
  return { win: win, out: out.length, shift: shift };
}
// 하루 자료끼리의 관계. v = { gross, total, net, cust, menuQ, menuN, fc: 점장 예상 } → 비율들
function rel(v) {
  const o = {}, x = v || {}, d = (a, b) => (a > 0 && b > 0 ? a / b : null);
  o.tg = d(x.total, x.gross); o.nt = d(x.net, x.total); o.gc = d(x.gross, x.cust); o.qc = d(x.menuQ, x.cust); o.gq = d(x.gross, x.menuQ); o.menuN = x.menuN > 0 ? x.menuN : null; o.gf = d(x.gross, x.fc);
  return o;
}
const REL_T = { tg: "Total Sales ÷ Gross", nt: "순매출 ÷ Total Sales", gc: "객단가(Gross ÷ 객수)", qc: "손님 한 명당 메뉴 수", gq: "메뉴 하나당 Gross", menuN: "메뉴 가짓수", gf: "Gross ÷ Forecast", gross: "Gross", same: "다른 날과 똑같음", over: "Total Sales 가 Gross 만큼 큼" };
const REL_LO = { tg: 1.3, nt: 1.18, gc: 1.75, qc: 1.45, gq: 1.9, menuN: 2.4, gf: 2.8 };
// 지난 날들로 관계의 평소 범위를 배움. hist = { day: v } (upTo 앞의 날만) → { [관계]: [아래, 가운데, 위, 개수], g: { 요일: … }, shift }
function learnRel(hist, upTo) {
  const ds = Object.keys(hist || {}).sort().filter((d) => !upTo || d < upTo).slice(-90), by = {}, out = { g: {}, shift: {} }, g = {};
  ds.forEach((d) => { const r = rel(hist[d]); Object.keys(r).forEach((k) => { if (r[k] != null) (by[k] = by[k] || []).push(r[k]); }); if (hist[d].gross > 0) (g[dow(d)] = g[dow(d)] || []).push(hist[d].gross); });
  Object.keys(by).forEach((k) => { const o = { lo: REL_LO[k] }, t = track(by[k], o), b = band(t.win, o); if (b) out[k] = b.map((x) => +x.toPrecision(5)); if (t.shift) out.shift[k] = t.shift; });
  Object.keys(g).forEach((w) => { const b = band(g[w].slice(-10), { need: 4, lo: 3.2 }); if (b) out.g[w] = b.map((x) => Math.round(x)); });
  return out;
}
// 배운 범위로 하루를 봄 → [{ k, t, v, lo, hi, say }] (비면 이상 없음). prev = { day: v } 최근 며칠(똑같은 날이 있는지)
function odd(d, v, lr, prev) {
  const L = lr || {}, x = v || {}, r = rel(x), out = [];
  const f = (k, y) => (/^(tg|nt|gf)$/.test(k) ? pct(y, 0) : k === "gc" || k === "gq" ? comma(y) + "원" : String(Math.round(y * 10) / 10));
  if (x.gross > 0 && x.total >= x.gross * 0.9995) out.push({ k: "over", t: REL_T.over, v: x.total, lo: 0, hi: x.gross, say: `Total Sales ${man(x.total)} · Gross ${man(x.gross)}: Total Sales 는 늘 더 작아야 함 (칸이 밀렸을 수 있음)` });
  Object.keys(r).forEach((k) => { const b = L[k]; if (r[k] == null || !b) return; if (r[k] < b[0] || r[k] > b[2]) out.push({ k: k, t: REL_T[k], v: r[k], lo: b[0], hi: b[2], say: `${REL_T[k]} ${f(k, r[k])} (평소 ${f(k, b[0])}~${f(k, b[2])})` }); });
  const g = L.g && isDay(d) ? L.g[dow(d)] : null, nearFc = r.gf != null && r.gf > 0.35 && r.gf < 2.8; /* 점장이 큰 날로 예상했으면(연휴·행사) 요일 평소와 달라도 정상 */
  if (g && x.gross > 0 && !nearFc && (x.gross < g[0] || x.gross > g[2])) out.push({ k: "gross", t: REL_T.gross, v: x.gross, lo: g[0], hi: g[2], say: `Gross ${man(x.gross)} (${DOW[dow(d)]}요일 평소 ${man(g[1])})` });
  Object.keys(prev || {}).some((p) => { const y = prev[p]; if (p === d || !y) return false; const s = x.gross > 0 && x.gross === y.gross ? "Gross" : x.msig && x.msig === y.msig ? "메뉴 판매" : ""; if (s) out.push({ k: "same", t: REL_T.same, v: 0, lo: 0, hi: 0, say: `${josa(s, "이", "가")} ${mdw(p)}과 똑같음 (앞 날 자료가 들어온 것일 수 있음)` }); return !!s; });
  return out;
}

// 화면 모양 지문: 칸 = [{ field, title }] · 꼭 있어야 할 것 need = { 이름: /무늬/ } → { h, cols, miss }
function print(cols, need) {
  const c = arr(cols).map((x) => `${str(x.field)}=${tidy(x.title, 30)}`).filter((s) => s !== "="), miss = [];
  Object.keys(need || {}).forEach((k) => { if (!arr(cols).some((x) => need[k].test(str(x.title)) || need[k].test(str(x.field)))) miss.push(k); });
  return { h: hash(c.slice().sort().join("|")), cols: c.slice(0, 60), miss: miss };
}
function printDiff(a, b) {
  const A = arr(a && a.cols), B = arr(b && b.cols), t = (s) => str(s).split("=").slice(1).join("=") || str(s).split("=")[0];
  const gone = A.filter((x) => B.indexOf(x) < 0).map(t), add = B.filter((x) => A.indexOf(x) < 0).map(t);
  return gone.length || add.length ? [gone.length ? `없어진 칸 ${gone.slice(0, 5).join(", ")}` : "", add.length ? `새 칸 ${add.slice(0, 5).join(", ")}` : ""].filter(Boolean).join(" · ") : "";
}

// 밤에 읽은 값이 언제 굳는지 배우기. chk = [{ day, night, final, nAt, reads?: [[ms, 값], …] }]
//  → { n, late: 확정보다 낮았던 비율, avg: 낮을 때 평균 차이, dow: { 요일: [낮은 밤, 밤 수] }, at: 이 시각에 읽으면 9할이 확정값과 같음("HH:MM", 모르면 ""), try: 다음에 읽어 볼 시각 }
function settle(chk) {
  const a = arr(chk).filter((e) => e && e.final > 0 && e.night > 0), lateA = a.filter((e) => Math.abs(e.final - e.night) >= 1), by = {}, slot = {};
  a.forEach((e) => { const w = dow(e.day); by[w] = by[w] || [0, 0]; by[w][1]++; if (e.night !== e.final) by[w][0]++;
    arr(e.reads).concat(e.nAt ? [[e.nAt, e.night]] : []).forEach((r) => { const k = kst(r[0]), m = k.day === e.day ? k.hm : k.hm + 1440, s = Math.floor(m / 20) * 20; slot[s] = slot[s] || [0, 0]; slot[s][1]++; if (r[1] === e.final) slot[s][0]++; }); });
  const ks = Object.keys(slot).map(Number).sort((x, y) => x - y), good = ks.filter((s) => slot[s][1] >= 8 && slot[s][0] / slot[s][1] >= 0.9)[0];
  const tried = ks.length ? ks[ks.length - 1] : null;
  return { n: a.length, late: a.length ? lateA.length / a.length : null, avg: lateA.length ? lateA.reduce((x, e) => x + (e.final - e.night) / e.final, 0) / lateA.length : 0, dow: by, slot: slot, at: good == null ? "" : minT(good % 1440), try: good != null ? "" : minT(Math.min(23 * 60 + 10, Math.max(22 * 60 + 20, (tried == null ? 0 : tried) + 30))) };
}
