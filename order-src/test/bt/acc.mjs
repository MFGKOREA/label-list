// 정확도 재기 (12/11 KM "정확도 개선, 예상 재고, 예상 사용량"): 두 앱(예전 html · 새 html)을 센 날마다 "그날을 오늘로" 열어 같은 참값과 견줌. 시트에 안 씀
//  ① 예상 재고 — 그날 센 시각의 예상(estAt) ↔ 센 값
//  ② 앞날 사용량 — 그날 앱의 calc 에 '실제 Gross 로 만든 구간 창'을 넣은 사용량 ↔ 실제 사용(센 값 + 입고 − 다음 센 값). 매출 예상 오차는 빼고 사용량 식만 봄
//  ③ ± 범위 — 1.65 × σ × 사용량 ÷ √날수 안에 실제가 들어온 비율, σ 평균
// 사용: node order-src/test/bt/acc.mjs <kv.json> <예전.html> [새.html=order.html] [--std] [--from 2026-10-21] [--split 2026-11-16] [--par 2] [--truth old] [--oldcache 파일] [--dump 파일]
//  기본(그날 기준): 달 자료(수불·매출)는 올라온 날(month.*.ledger.at · sales.at)이 그날 뒤면 뺌 → est.mjs 의 '달 자료 누수'가 없음. --std 는 est.mjs 처럼 지금 자료 전부
//  참값의 입고는 새 앱 규칙으로 계산(--truth old 면 예전 앱). kv.json 은 시트 사본(매장 자료라 저장소에 안 넣음), 결과 숫자도 저장소에 넣지 않음(요약만 AGENT.md)
//  찍는 것: 전체·앞 절반·뒤 절반·최근 10일, 매출 구간별(낮은·중간·높은 날) 사용량, 고기·묶음·나머지
//  걸리는 시간: 센 날 38일 × 두 앱 ≈ 10분(par 2)
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import { openApp } from "./asof.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), pos = [], opt = { from: "2026-10-21", split: "2026-11-16", par: "2" };
for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a === "--std") opt.std = true; else if (/^--(from|split|par|truth|dump|oldcache)$/.test(a)) opt[a.slice(2)] = argv[++i]; else pos.push(a); }
const [KV, OLD, NEW = path.resolve(HERE, "../../../order.html")] = pos;
if (!KV || !OLD) { console.log("사용: node order-src/test/bt/acc.mjs <kv.json> <예전.html> [새.html] [--std] [--from 날짜] [--split 날짜] [--par 2] [--truth old]"); process.exit(1); }
const raw = JSON.parse(fs.readFileSync(KV, "utf8")); const data = raw.data || raw;
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "order-acc-"));
/* 앱 계산 함수 몇 개를 더 내보낸 사본 */
const withNames = (html, names, tag) => { const s = fs.readFileSync(html, "utf8");
  const have = names.filter((n) => new RegExp("(const|let|function)\\s+" + n + "\\b").test(s) && !new RegExp("__orderCalc = \\{[^;]*\\b" + n + "\\b").test(s));
  const out = path.join(TMP, tag + ".html"); fs.writeFileSync(out, s.replace("window.__orderCalc = { ", "window.__orderCalc = { " + have.join(", ") + ", ")); return out; };
const lastDay = Object.keys(data).filter((k) => /^input\.\d{4}-\d\d-\d\d$/.test(k)).map((k) => k.slice(6)).sort().pop();
const addD = (d, n) => { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

/* 1) 참값: 품목마다 센 날 쌍(x → y, 1~9일)의 실제 사용과 그 구간 창. 전체 자료로 한 번 */
async function truth(html) {
  const H = withNames(html, ["countStepOf", "famSum", "orderWindow", "calc", "pieceStep"], "truth");
  const { page, close } = await openApp({ kvPath: KV, html: H, asOf: addD(lastDay, 1), hour: 11, today: "all" });
  const r = await page.evaluate((FROM) => {
    const C = window.__orderCalc, M = C.model(), db = C.db(), rows = [], items = {};
    const ds = Object.keys(db).filter((k) => /^input\.\d{4}-\d\d-\d\d$/.test(k) && k.slice(6) >= FROM).map((k) => k.slice(6)).sort();
    const gap = (a, b) => Math.round((C.parseISO(b) - C.parseISO(a)) / 864e5);
    M.items.forEach((it) => {
      if (it.ledgerOnly || it.hidden) return;
      const cd = ds.filter((d) => C.counted((db["input." + d] || {})[it.key]) && C.logOn(it, d));
      if (!cd.length) return;
      items[it.key] = { name: it.name, step: (C.wholeStep && C.wholeStep(it)) || it.box || 1, cstep: C.countStepOf ? C.countStepOf(it) || 0 : 0, box: it.box || 0 };
      cd.forEach((x, i) => { for (let j = i + 1; j < cd.length; j++) { const y = cd[j], k = gap(x, y); if (k > 9) break;
        if (C.unknownArr(it, x, y)) continue;
        const ly = C.logOn(it, y), eh = C.hourOf(ly.t), pre = C.meatOn(it, y); let e; try { e = C.estWin(it, x, y, null, pre, eh); } catch (err) { e = null; }
        if (!e) continue;
        const left = e.left, gross = e.days.reduce((t, z) => t + z.w, 0), gEnd = e.days.length && e.days[e.days.length - 1].d === y ? e.days[e.days.length - 1].w : 0;
        const weGross = (C.isWE(x) ? left * C.dayGross(x, true).v : 0) + C.weSum(C.addDays(x, 1), y, true) + (C.isWE(y) ? gEnd : 0);
        const done = gEnd > 0 ? gEnd / Math.max(1, C.dayGross(y, true).v) : 0;
        rows.push({ key: it.key, x, y, k, base: e.base, a: C.stockOf(it, db["input." + y][it.key]), days: Math.max(done > 0 ? 0.25 : 1, k - 1 + left + done), gross, weGross, famGross: C.famSum ? C.famSum(x, y, true, left) : 0 });
      } });
    });
    return { items, rows };
  }, opt.from);
  await close(); return r;
}

/* 2) 그날 앱으로: 센 시각 예상 재고 + 앞 구간 사용량 */
const atOf = (v) => (v == null ? "" : typeof v === "number" ? new Date(v + 9 * 3600e3).toISOString().slice(0, 10) : String(v).slice(0, 10));
const honest = (asOf) => (d) => { Object.keys(d).forEach((k) => { if (!/^month\.\d{4}-\d\d$/.test(k)) return; const m = d[k]; ["ledger", "sales"].forEach((f) => { if (m[f] && atOf(m[f].at) > asOf) delete m[f]; }); }); return d; };
async function evalApp(html, tag, T) {
  const H = withNames(html, ["orderWindow", "calc"], tag);
  const days = Object.keys(data).filter((k) => /^input\.\d{4}-\d\d-\d\d$/.test(k) && k.slice(6) >= opt.from).map((k) => k.slice(6))
    .filter((d) => Object.values(data["input." + d] || {}).filter((v) => v && !v.est && v.s !== "" && v.s != null).length >= 10).sort();
  const byX = new Map(); T.rows.forEach((r) => { if (!byX.has(r.x)) byX.set(r.x, []); byX.get(r.x).push(r); });
  const res = {}; let idx = 0, errN = 0;
  const one = async (d) => {
    const { page, close, errs } = await openApp({ kvPath: KV, html: H, asOf: d, hour: 11, mutate: opt.std ? null : honest(d) });
    const r = await page.evaluate(({ d, pairs }) => {
      const C = window.__orderCalc, M = C.model(), db = C.db(), est = [], fwd = [];
      const by = new Map(M.items.map((it) => [it.key, it]));
      M.items.forEach((it) => { if (it.ledgerOnly || it.hidden) return; const v = (db["input." + d] || {})[it.key]; if (!C.counted(v)) return;
        const e = C.estAt ? C.estAt(it, d) : null; if (e) est.push({ key: it.key, e: e.v, a: C.stockOf(it, v), w: e.menuW || 0 }); });
      const ow = C.orderWindow(d);
      pairs.forEach((p) => { const it = by.get(p.key); if (!it || it.ledgerOnly || it.hidden) return;
        let c; try { c = C.calc(it, { ...ow, days: p.days, gross: p.gross, weGross: p.weGross, famGross: p.famGross, fcVar: null, nEff: p.days }, 0, 0); } catch (e) { return; }
        if (c && !c.none) fwd.push({ key: p.key, y: p.y, use: c.use, avg: c.useAvg, sigma: c.sigma }); });
      return { est, fwd };
    }, { d, pairs: byX.get(d) || [] });
    await close(); errN += errs.length; res[d] = r;
  };
  const worker = async () => { while (idx < days.length) { const d = days[idx++]; try { await one(d); } catch (e) { console.log(tag, d, "실패", String(e.message).slice(0, 160)); } } };
  await Promise.all(Array.from({ length: +opt.par }, worker));
  return { res, errN, days };
}

/* 3) 채점 */
const STEAK = ["등심", "부채살", "안심", "채끝", "우대갈비", "폭립", "핑거립"];
function score(R, T, f, t, cls) {
  const IT = T.items, TR = new Map(T.rows.map((r) => [r.key + "|" + r.x + "|" + r.y, r]));
  const clsOf = (key) => { const m = IT[key]; return STEAK.some((s) => m.name.includes(s)) ? "고기" : m.box ? "묶음" : "나머지"; };
  const ok = (d, key) => (!f || d >= f) && (!t || d <= t) && IT[key] && (!cls || clsOf(key) === cls);
  let n = 0, ae = 0, hit = 0, risk = 0, over = 0;
  Object.keys(R).forEach((d) => R[d].est.forEach((e) => { if (!ok(d, e.key)) return; const h = 0.5 * IT[e.key].step, x = e.e - e.a; n++; ae += Math.abs(x); if (Math.abs(x) <= h + 1e-9) hit++; if (x > h + 1e-9) risk++; if (x < -h - 1e-9) over++; }));
  const out = { n, mae: n ? ae / n : 0, hit: n ? hit / n * 100 : 0, risk, over, f: {} };
  [1, 3, 6].forEach((H) => { /* 품목·시작일마다 H일 이상 H+2일 안에서 가장 이른 끝 날 하나 */
    let m = 0, e1 = 0, su = 0, b = 0, cov = 0, covn = 0, sg = 0;
    Object.keys(R).forEach((d) => { const best = new Map();
      R[d].fwd.forEach((p) => { if (!ok(d, p.key)) return; const tr = TR.get(p.key + "|" + d + "|" + p.y); if (!tr || tr.k < H || tr.k > H + 2) return; const c = best.get(p.key); if (!c || tr.k < c.tr.k) best.set(p.key, { p, tr }); });
      best.forEach(({ p, tr }) => { const U = Math.max(0, tr.base - tr.a), stp = IT[p.key].cstep || IT[p.key].step; m++; e1 += Math.abs(p.use - U); su += U; b += p.use - U;
        if (p.sigma == null || p.avg == null) return; const band = 1.65 * p.sigma * p.avg / Math.sqrt(Math.max(1, tr.days)); covn++; sg += p.sigma; if (Math.abs(p.use - U) <= band + 0.5 * stp) cov++; }); });
    out.f[H] = { n: m, wape: su > 0 ? e1 / su * 100 : 0, bias: su > 0 ? b / su * 100 : 0, cov: covn ? cov / covn * 100 : 0, sig: covn ? sg / covn * 100 : 0 };
  });
  return out;
}
/* 매출 구간별: 그 구간의 하루 매출(Gross ÷ 날수)을 낮은·중간·높은 날 셋으로 나눠(경계는 예전 앱 쌍 기준) 사용량 오차·치우침·'1단위 넘게 모자람/남음' 건수.
   평균 오차만 보면 한쪽 날로 위험이 옮겨 간 것을 놓침(12/11 월 수불 고정량을 껐을 때 한가한 날 모자람이 늘었음) */
function fwdRows(R, T, H, f, t) {
  const IT = T.items, TR = new Map(T.rows.map((r) => [r.key + "|" + r.x + "|" + r.y, r])), out = [];
  Object.keys(R).forEach((d) => { if ((f && d < f) || (t && d > t)) return; const best = new Map();
    R[d].fwd.forEach((p) => { if (!IT[p.key]) return; const tr = TR.get(p.key + "|" + d + "|" + p.y); if (!tr || tr.k < H || tr.k > H + 2) return; const c = best.get(p.key); if (!c || tr.k < c.tr.k) best.set(p.key, { p, tr }); });
    best.forEach(({ p, tr }) => out.push({ use: p.use, U: Math.max(0, tr.base - tr.a), U0: tr.base - tr.a, stp: IT[p.key].cstep || IT[p.key].step, gpd: tr.gross / Math.max(0.25, tr.days) })); });
  return out;
}
function showTerc(title, RA, RB, T, f, t) {
  /* 12/13 Gauge: 실제 사용은 0에서 잘라(U) 짧은 구간·한가한 날에 실제가 부풀어 '낮게 잡음'으로 잘못 읽힘 → 자르지 않은 치우침(U0 합 기준)도 같이 찍음 */
  const m = (rows) => { let e = 0, su = 0, b = 0, un = 0, ov = 0, su0 = 0, b0 = 0; rows.forEach((r) => { e += Math.abs(r.use - r.U); su += r.U; b += r.use - r.U; su0 += r.U0; b0 += r.use - r.U0; if (r.use < r.U - r.stp) un++; if (r.use > r.U + r.stp) ov++; });
    return su > 0 ? `오차 ${(e / su * 100).toFixed(1)}% · 치우침 ${b >= 0 ? "+" : ""}${(b / su * 100).toFixed(1)}%(안 자르면 ${su0 > 0 ? (b0 >= 0 ? "+" : "") + (b0 / su0 * 100).toFixed(1) + "%" : "-"}) · 모자람 ${un} · 남음 ${ov}` : "-"; };
  const lines = [];
  [[1, "1~3일"], [3, "3~5일"], [6, "6~8일"]].forEach(([H, lab]) => { const A = fwdRows(RA, T, H, f, t), B = fwdRows(RB, T, H, f, t); if (A.length < 30) return;
    const g = A.map((r) => r.gpd).sort((x, y) => x - y), q1 = g[Math.floor(g.length / 3)], q2 = g[Math.floor(2 * g.length / 3)];
    [["낮은 날", 0, q1], ["중간 날", q1, q2], ["높은 날", q2, Infinity]].forEach(([nm, lo, hi]) => { const inb = (r) => r.gpd >= lo && r.gpd < hi;
      lines.push(`  ${lab} ${nm}: 예전 ${m(A.filter(inb))}  →  새 ${m(B.filter(inb))}`); }); });
  if (lines.length) { console.log(`\n[매출 구간별 사용량 · ${title}] (모자람·남음 = 1단위 넘게 틀린 구간 수)`); lines.forEach((l) => console.log(l)); }
}
const pct = (a, b) => (a > 0 ? ((b - a) / a * 100).toFixed(1) + "%" : "-");
function show(title, A, B) {
  console.log(`\n[${title}]`);
  const line = (nm, s) => `  ${nm}: 예상 재고 ${s.n}건 · 평균 오차 ${s.mae.toFixed(3)} · 반 단위 안 ${s.hit.toFixed(1)}% · 덜 시킬 위험 ${s.risk} · 더 시킬 쪽 ${s.over} | 사용량 오차 1~3일 ${s.f[1].wape.toFixed(1)}% · 3~5일 ${s.f[3].wape.toFixed(1)}% · 6~8일 ${s.f[6].wape.toFixed(1)}% | 치우침 3~5일 ${s.f[3].bias >= 0 ? "+" : ""}${s.f[3].bias.toFixed(1)}% | ± 범위 안 3~5일 ${s.f[3].cov.toFixed(1)}% · σ ${s.f[3].sig.toFixed(1)}%`;
  console.log(line("예전", A)); console.log(line("새  ", B));
  console.log(`  바뀜: 평균 오차 ${pct(A.mae, B.mae)} · 덜 시킬 위험 ${pct(A.risk, B.risk)} · 사용량 오차 1~3일 ${(B.f[1].wape - A.f[1].wape).toFixed(1)}%p · 3~5일 ${(B.f[3].wape - A.f[3].wape).toFixed(1)}%p · 6~8일 ${(B.f[6].wape - A.f[6].wape).toFixed(1)}%p`);
}

const T = await truth(opt.truth === "old" ? OLD : NEW);
console.log(`참값: 품목 ${Object.keys(T.items).length} · 센 날 쌍 ${T.rows.length} (입고는 ${opt.truth === "old" ? "예전" : "새"} 앱 규칙) · ${opt.std ? "지금 자료 전부(--std)" : "그날까지 올라온 달 자료만"}`);
/* --oldcache 파일: 예전 앱 결과를 파일에 두고 다시 씀(같은 kv · 같은 예전 html · --truth old 일 때만 맞음 — 후보를 여럿 견줄 때 시간이 반). --dump 파일: 참값과 두 앱의 줄별 결과를 JSON 으로(매장 자료라 저장소 밖에) */
const oldCached = opt.oldcache && fs.existsSync(opt.oldcache) ? JSON.parse(fs.readFileSync(opt.oldcache, "utf8")) : null;
const [a, b] = await Promise.all([oldCached || evalApp(OLD, "old", T), evalApp(NEW, "new", T)]);
if (opt.oldcache && !oldCached) fs.writeFileSync(opt.oldcache, JSON.stringify(a));
if (opt.dump) fs.writeFileSync(opt.dump, JSON.stringify({ T, old: a.res, new: b.res, days: a.days }));
console.log(`센 날 ${a.days.length}일 (${a.days[0]}~${a.days[a.days.length - 1]}) · 화면 오류 ${a.errN + b.errN}`);
const recent = addD(a.days[a.days.length - 1], -9), pre = addD(opt.split, -1);
[["전체", null, null], [`앞 절반(~${pre})`, null, pre], [`뒤 절반(${opt.split}~)`, opt.split, null], [`최근 10일(${recent}~)`, recent, null]].forEach(([nm, f, t]) => show(nm, score(a.res, T, f, t), score(b.res, T, f, t)));
showTerc("전체", a.res, b.res, T, null, null); showTerc(`최근 10일(${recent}~)`, a.res, b.res, T, recent, null);
["고기", "묶음", "나머지"].forEach((c) => { show(c + " · 전체", score(a.res, T, null, null, c), score(b.res, T, null, null, c)); show(c + ` · 최근 10일`, score(a.res, T, recent, null, c), score(b.res, T, recent, null, c)); });
fs.rmSync(TMP, { recursive: true, force: true });
