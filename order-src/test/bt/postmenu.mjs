// 메뉴 바뀐 뒤 판매 반영(rollPost, 11/29) 되돌려 보기: 바뀐 뒤 날마다 "그날 아침"으로 돌아가(그 전날까지 자료만) 예전 계산과 새 계산이 그날부터의 사용을 얼마나 맞히는지
//  ① 레시피 기준: 그 뒤 실제 판매 × 레시피(나갔어야 할 양) ↔ 앱의 레시피 사용 비율(B ÷ 로스) × 그 날들 실제 Gross
//  ② 앱 사용량 ÷ 로스 ↔ 같은 것(A만 쓰는 품목까지)   ③ 센 값: 재고 + 입고 − 재고 ↔ 앱 사용량 × 그 날들 실제 Gross
// 사용: node order-src/test/bt/postmenu.mjs <kv.json> <예전 order.html> [새 order.html] [바뀐 날=2026-11-25]
//   kv.json·예전 order.html은 매장 자료/옛 빌드라 저장소에 넣지 않음 (예전 빌드: git show <커밋>:order.html > 파일)
import fs from "fs";
import { openApp } from "./asof.mjs";
const [kvPath, oldHtml, newHtml0, chg0] = process.argv.slice(2);
if (!kvPath || !oldHtml) { console.log("사용: node postmenu.mjs <kv.json> <예전 order.html> [새 order.html] [바뀐 날]"); process.exit(2); }
const newHtml = newHtml0 && newHtml0 !== "-" ? newHtml0 : undefined, CHG = chg0 || "2026-11-25";
const D = JSON.parse(fs.readFileSync(kvPath, "utf8")).data, num = (v) => { const n = parseFloat(String(v ?? "").replace(/,/g, "")); return isFinite(n) ? n : 0; };
const mdays = Object.keys(D).filter((k) => /^menuDay\.\d{4}-\d\d-\d\d$/.test(k) && Array.isArray(D[k].rows) && num((D.forecast[k.slice(8)] || {}).act) > 0).map((k) => k.slice(8)).filter((d) => d >= CHG).sort();
const LAST = mdays[mdays.length - 1], asOfs = mdays.slice(1); // 바뀐 첫날 아침에는 바뀐 뒤 판매가 없어 두 계산이 같음
// 실제(지금 자료 전체로): 날짜별 레시피 사용 · 센 값
const full = await openApp({ kvPath, html: newHtml });
const truth = await full.page.evaluate(({ CHG }) => { const C = window.__orderCalc, M = C.model(), db = C.db(), num = C.num, fc = db.forecast || {};
  const theo = {}; Object.keys(db).filter((k) => /^menuDay\.\d{4}-\d\d-\d\d$/.test(k) && k.slice(8) >= CHG && Array.isArray(db[k].rows)).forEach((k) => { const d = k.slice(8), u = {}; (C.dayRowsOf ? C.dayRowsOf(k) : db[k].rows).forEach((x) => { const z = M.resolveMenu(x.m, x.c); if (!z || z.skip || !z.recipe) return; const q = num(x.q) * (z.mult || 1); M.perMenu(z.recipe, d).acc.forEach((v, key) => { if (v) u[key] = (u[key] || 0) + v * q; }); }); theo[d] = u; });
  const gross = {}; Object.keys(fc).forEach((d) => { if (d >= CHG && num(fc[d].act) > 0) gross[d] = num(fc[d].act); });
  const cnt = {}, recv = {}; M.items.forEach((it) => { if (it.ledgerOnly || it.foh) return; const o = {}; Object.keys(db).forEach((k) => { const m = /^input\.(\d{4}-\d\d-\d\d)$/.exec(k); if (m && m[1] >= CHG && C.counted((db[k] || {})[it.key])) o[m[1]] = num(db[k][it.key].s); }); cnt[it.key] = o;
    const r = {}; Object.keys(db).forEach((k) => { const m = /^misRecv\.(\d{4}-\d\d-\d\d)$/.exec(k); if (!m || m[1] < CHG) return; (db[k].rows || []).forEach((x) => { if ((it.codes || []).includes(String(x.code))) r[m[1]] = (r[m[1]] || 0) + C.ordToStock(it, num(x.qty)); }); }); recv[it.key] = r; });
  return { theo, gross, cnt, recv, names: Object.fromEntries(M.items.map((i) => [i.key, i.name])), today: C.TODAY }; }, { CHG });
await full.close();
const snap = async (html, asOf) => { const a = await openApp({ kvPath, html, asOf, hour: 9 }); const r = await a.page.evaluate(() => { const C = window.__orderCalc, M = C.model(), T = C.TODAY, o = {};
    M.items.forEach((it) => { if (it.ledgerOnly || it.foh || it.hidden) return; let eff = null; try { const w = C.orderWindowFor(it, T), c = C.calc(it, w, 0, 0); if (!c.none && w.gross > 0) eff = c.use / (w.gross / 1e6); } catch (e) {} o[it.key] = { B: it.rateB, loss: it.loss || 1, eff }; });
    return { o, post: M.rollPost ? { g: M.rollPost.g, aW: M.rollPost.aW, aD: M.rollPost.aD } : null }; }); if (a.errs.length) console.log("화면 오류", asOf, a.errs.join(" / ")); await a.close(); return r; };
const addDays = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const score = (pairs) => { const v = pairs.filter((x) => x.act > 0 && x.pred != null); if (!v.length) return null; const abs = v.reduce((s, x) => s + Math.abs(x.pred - x.act), 0), tot = v.reduce((s, x) => s + x.act, 0), lg = v.filter((x) => x.pred > 0).map((x) => Math.abs(Math.log(x.pred / x.act))).sort((a, b) => a - b);
  return { n: v.length, wape: abs / tot, medLog: lg.length ? lg[lg.length >> 1] : null, band: v.filter((x) => x.pred / x.act >= 0.67 && x.pred / x.act <= 1.5).length }; };
const fmt = (s) => (s ? `${s.n}품목 · 오차 합÷실제 합 ${(s.wape * 100).toFixed(1)}% · 가운데 로그 오차 ${s.medLog == null ? "-" : s.medLog.toFixed(3)} · 0.67~1.5배 안 ${s.band}` : "자료 없음");
const all = { r: { o: [], n: [] }, e: { o: [], n: [] }, c: { o: [], n: [] } }, perItem = {};
for (const d of asOfs) {
  const days = mdays.filter((x) => x >= d), G = days.reduce((s, x) => s + (truth.gross[x] || 0), 0) / 1e6;
  const O = await snap(oldHtml, d), N = await snap(newHtml, d);
  console.log(`\n== ${d} 아침 기준 (그 전날까지 자료) → ${days[0].slice(5)}~${days[days.length - 1].slice(5)} ${days.length}일 · 실제 Gross ${G.toFixed(1)}백만 · 새 계산의 바뀐 뒤 값: ${N.post ? `매출 ${(N.post.g / 1e6).toFixed(1)}백만 · 믿는 몫 주말 ${(N.post.aW * 100).toFixed(0)}% 평일 ${(N.post.aD * 100).toFixed(0)}%` : "아직 없음(예전 방식)"}`);
  const R = { o: [], n: [] }, E = { o: [], n: [] }, Cn = { o: [], n: [] };
  Object.keys(N.o).forEach((k) => { const o = O.o[k], n = N.o[k]; if (!o) return; const th = days.reduce((s, x) => s + ((truth.theo[x] || {})[k] || 0), 0);
    if (o.B != null && n.B != null) { R.o.push({ k, act: th, pred: (o.B / o.loss) * G }); R.n.push({ k, act: th, pred: (n.B / n.loss) * G }); }
    if (o.eff != null && n.eff != null) { E.o.push({ k, act: th, pred: (o.eff / o.loss) * G }); E.n.push({ k, act: th, pred: (n.eff / n.loss) * G }); }
    const cs = Object.keys(truth.cnt[k] || {}).filter((x) => x >= d).sort(); if (cs.length >= 2 && o.eff != null && n.eff != null) { const d0 = cs[0], d1 = cs[cs.length - 1]; let rc = 0, g = 0; Object.entries(truth.recv[k] || {}).forEach(([x, q]) => { if (x > d0 && x <= d1) rc += q; }); for (let x = d0; x < d1; x = addDays(x, 1)) g += truth.gross[x] || 0;
      const act = truth.cnt[k][d0] + rc - truth.cnt[k][d1]; if (g > 0 && act > 0) { Cn.o.push({ k, act, pred: o.eff * g / 1e6 }); Cn.n.push({ k, act, pred: n.eff * g / 1e6 }); } }
    if (d === asOfs[asOfs.length - 1] || !perItem[k]) perItem[k] = perItem[k] || {}; (perItem[k][d] = { th, G, oB: o.B == null ? null : o.B / o.loss, nB: n.B == null ? null : n.B / n.loss, oE: o.eff, nE: n.eff, loss: n.loss }); });
  console.log("  ① 레시피 기준(B 있는 품목)  예전:", fmt(score(R.o))); console.log("                              새:  ", fmt(score(R.n)));
  console.log("  ② 앱 사용량÷로스 ↔ 레시피   예전:", fmt(score(E.o))); console.log("                              새:  ", fmt(score(E.n)));
  console.log("  ③ 센 값(재고+입고−재고)     예전:", fmt(score(Cn.o))); console.log("                              새:  ", fmt(score(Cn.n)));
  ["o", "n"].forEach((s) => { all.r[s].push(...R[s]); all.e[s].push(...E[s]); all.c[s].push(...Cn[s]); });
}
console.log(`\n== 합쳐서 (${asOfs.length}개 기준일)`);
console.log("  ① 예전:", fmt(score(all.r.o)), "\n     새:  ", fmt(score(all.r.n))); console.log("  ② 예전:", fmt(score(all.e.o)), "\n     새:  ", fmt(score(all.e.n))); console.log("  ③ 예전:", fmt(score(all.c.o)), "\n     새:  ", fmt(score(all.c.n)));
// 품목별: 마지막 기준일에서 새 계산이 더 나빠진 것 · 나아진 것 (② 기준)
const lastD = asOfs[asOfs.length - 1], rows = Object.entries(perItem).map(([k, v]) => ({ k, n: truth.names[k], ...v[lastD] })).filter((x) => x && x.th > 0 && x.oE != null && x.nE != null).map((x) => ({ ...x, act: x.th / x.G, o: x.oE / x.loss, nn: x.nE / x.loss })).map((x) => ({ ...x, eo: Math.abs(Math.log(Math.max(x.o, 1e-9) / x.act)), en: Math.abs(Math.log(Math.max(x.nn, 1e-9) / x.act)) }));
const show = (x) => `   ${x.n}: 실제(레시피) ${x.act.toFixed(4)} · 예전 ${x.o.toFixed(4)} · 새 ${x.nn.toFixed(4)} (100만원당, 로스 전)`;
console.log(`\n[${lastD} 기준] 새 계산이 더 멀어진 품목 (로그 오차 0.1 넘게)`); rows.filter((x) => x.en > x.eo + 0.1).sort((a, b) => (b.en - b.eo) - (a.en - a.eo)).slice(0, 15).forEach((x) => console.log(show(x)));
console.log(`[${lastD} 기준] 새 계산이 더 가까워진 품목 (로그 오차 0.1 넘게)`); rows.filter((x) => x.eo > x.en + 0.1).sort((a, b) => (b.eo - b.en) - (a.eo - a.en)).slice(0, 15).forEach((x) => console.log(show(x)));
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify({ perItem, names: truth.names }));
