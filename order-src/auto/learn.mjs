// 매일 채점: 시트 자료로 앱을 열어 어제 예측이 얼마나 맞았는지 재고, 학습 기록(learnlog)에 한 줄 남김
//  - 읽기만 함. --log를 줄 때만 시트 learnlog에 하루 한 번 덧붙임(append). 같은 날 기록이 이미 있으면 안 씀
//  - 화면에 찍는 숫자는 매장 자료이므로 저장소·커밋에 옮기지 않음
// 사용: node order-src/auto/learn.mjs [--log] [--final] [--dry] [--kv 파일]
//   --final: 오늘 마지막 차례. 어제 매출이 아직 없어도 "못 받음"으로 기록
//   --dry:   기록할 내용을 보여 주기만 함
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import { openApp } from "../test/bt/asof.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const API = process.env.ORDER_API_TEST || /DEFAULT_API = "([^"]+)"/.exec(fs.readFileSync(path.join(HERE, "../app.js"), "utf8"))[1];
const arg = (n) => process.argv.includes(n), val = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const get = async () => { let last; for (let i = 0; i < 3; i++) { try { const j = await (await fetch(API + "?api=1&t=" + Date.now())).json(); if (j && j.ok) return j; last = j && j.error; } catch (e) { last = e.message; } await new Promise((r) => setTimeout(r, 2000 + 3000 * i)); } throw new Error("시트를 못 읽음: " + last); };
let kvPath = val("--kv");
if (!kvPath) { const dir = path.join(os.tmpdir(), "order-auto"); fs.mkdirSync(dir, { recursive: true }); kvPath = path.join(dir, "kv.json"); fs.writeFileSync(kvPath, JSON.stringify(await get())); }
const raw = JSON.parse(fs.readFileSync(kvPath, "utf8")), D = raw.data || raw;
// 시트가 비었거나 바뀐 것 같으면 멈춤 (collect.py와 같은 기준)
const nRows = (((D["master.order"] || {}).rows) || []).length, nFc = Object.keys(D.forecast || {}).length;
if (nRows < 50 || nFc < 30 || Object.keys(D).length < 30) { console.log(`시트 비정상: 품목 ${nRows} · Forecast ${nFc}일 → 채점·기록 안 함`); process.exit(3); }
const { page, close, errs } = await openApp({ kvPath });
const r = await page.evaluate(() => {
  const C = window.__orderCalc, M = C.model(), db = C.db(), T = C.TODAY, fc = db.forecast || {};
  const add = (d, n) => { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const Y = add(T, -1), n = (v) => +String(v == null ? "" : v).replace(/,/g, "");
  const ratio = (d) => { const f = n((fc[d] || {}).fc), a = n((fc[d] || {}).act); return f > 0 && a > 0 ? a / f : null; };
  const mape = (from, to) => { const e = []; for (let d = from; d <= to; d = add(d, 1)) { const x = ratio(d); if (x != null) e.push(Math.abs(x - 1)); } return e.length ? { n: e.length, v: e.reduce((s, x) => s + x, 0) / e.length * 100 } : null; };
  // 앱 리포트의 "예상 재고 적중 · WAPE"와 같은 식
  const hitOf = (l) => { const z = l.filter((x) => x.pF != null && isFinite(x.actual) && isFinite(x.e)); if (!z.length) return null; const hit = z.filter((x) => Math.abs(x.pF - x.actual) <= Math.max(x.u || 1, 0.1 * Math.abs(x.e))).length, ae = z.reduce((t, x) => t + Math.abs(x.pF - x.actual), 0), se = z.reduce((t, x) => t + Math.abs(x.e), 0); return { n: z.length, hit: hit / z.length * 100, wape: se ? ae / se * 100 : null }; };
  const sc = (M.scores || []).filter((s) => !s.src), rng = (a, b) => sc.filter((s) => s.end > a && s.end <= b);
  // 살펴볼 품목: 최근 14일에 3번 넘게 채점됐고 오차가 한쪽으로만 쏠린 것 (주간 점검이 원인을 봄)
  const by = {}; rng(add(T, -14), T).forEach((s) => { if (s.pF == null || !isFinite(s.actual)) return; const o = (by[s.key] = by[s.key] || { key: s.key, name: s.name, n: 0, bias: 0, abs: 0, e: 0 }); o.n++; o.bias += s.pF - s.actual; o.abs += Math.abs(s.pF - s.actual); o.e += Math.abs(s.e || 0); });
  const watch = Object.values(by).filter((o) => o.n >= 3 && o.abs > 0 && Math.abs(o.bias) / o.abs >= 0.8 && o.abs / Math.max(o.e, 1) > 0.25).sort((a, b) => b.abs / Math.max(b.e, 1) - a.abs / Math.max(a.e, 1)).slice(0, 6).map((o) => ({ name: o.name, n: o.n, dir: o.bias > 0 ? "예상 사용이 실제보다 많음" : "예상 사용이 실제보다 적음", rel: Math.round(o.abs / Math.max(o.e, 1) * 100), key: o.key, over: o.bias > 0 }));
  // 12/6 KM "한쪽으로 쏠린다 싶으면 판매량 추이를 봐" · "1주일 단위로 끊어야 해, 주말엔 로컬테이블을 안 해서 파스타 판매량이 크게 다름":
  //  쏠린 품목마다 그 품목을 쓰는 메뉴 판매(메뉴 × 레시피)를 7일 묶음 4주로 봄(요일 구성이 매주 같게). 마지막 주 = 메뉴 판매가 들어온 마지막 날까지.
  //  메뉴가 빈 날이 있는 주는 '빠짐'으로 표시하고 판정에서 뺌. 판정 = 마지막 주 ÷ 앞 주들 평균(Gross 100만원당). 많이 쓰는 레시피 3개(DPF·쿠폰·20% 이름 변형 합침)의 주별 판매 수
  let anc = null; for (let k = 1; k <= 7 && !anc; k++) if (C.dayRowsOf("menuDay." + add(T, -k)).length) anc = add(T, -k);
  const sell = !anc ? [] : watch.map((w) => {
    const it = M.items.find((i) => i.key === w.key); if (!it) return null;
    const wk = [0, 1, 2, 3].map(() => ({ u: 0, g: 0, nd: 0 })), per = new Map();
    for (let k = 0; k < 28; k++) {
      const d = add(anc, -k), h = 3 - Math.floor(k / 7), rows = C.dayRowsOf("menuDay." + d); if (!rows.length) continue;
      wk[h].nd++; wk[h].g += C.dayGross(d, true).v;
      rows.forEach((x) => { const z = M.resolveMenu(x.m, x.c); if (!z || z.skip || !z.recipe) return; const v = (M.perMenu(z.recipe, d).acc.get(it.key) || 0) * n(x.q) * (z.mult || 1); if (!v) return;
        wk[h].u += v; const rk = z.recipe.name || x.m, o = per.get(rk) || { u: 0, q: [0, 0, 0, 0] }; o.u += v; o.q[h] += n(x.q) * (z.mult || 1); per.set(rk, o); });
    }
    const full = wk.map((x) => x.nd === 7);
    if (!(wk.reduce((t, x) => t + x.u, 0) > 0)) return { name: w.name, none: true };
    const p1m = wk.map((x) => (x.g > 0 ? x.u / (x.g / 1e6) : null)), prev = p1m.slice(0, 3).filter((v, i) => full[i] && v != null);
    const kg = full[3] && prev.length && p1m[3] != null ? p1m[3] / (prev.reduce((t, v) => t + v, 0) / prev.length) : null;
    const top = [...per].sort((a, b) => b[1].u - a[1].u).slice(0, 3).map(([m, o]) => ({ m, q: o.q.map((v, i) => (full[i] ? Math.round(v) : null)) }));
    const up = kg != null && kg >= 1.15, dn = kg != null && kg <= 0.87;
    const why = kg == null ? "지난주 메뉴 자료가 빠져 판정 못 함" : w.over ? (dn ? "판매 줄어 설명됨" : "판매는 " + (up ? "늘었는데도" : "그대로인데") + " 많이 잡힘 → 레시피·로스·세기 확인") : (up ? "판매 늘어 설명됨" : "판매는 " + (dn ? "줄었는데도" : "그대로인데") + " 모자람 → 레시피·로스·세기 확인");
    return { name: w.name, unit: it.pk.stock || "", use: wk.map((x, i) => (full[i] ? x.u : null)), kg, top, why };
  }).filter(Boolean);
  const cnt = (o) => ({ s: Object.values(o || {}).filter((v) => v && v.s !== "" && v.s != null && !v.est).length, o: Object.values(o || {}).filter((v) => v && +v.o > 0).length });
  const noFc = []; for (let i = 0; i < 7; i++) { const d = add(T, i); if (!(n((fc[d] || {}).fc) > 0)) noFc.push(d); }
  const ag = db.misAgent || {};
  // 오늘 86 위험 (11/15 KM: 일요일·쉬는 날엔 재고를 안 셀 수 있음 → 아침 보고로도 알림). 센 품목은 센 값, 안 센 품목은 최근 3일 센 값 → 예상 재고
  const inpT = db["input." + T] || {}, r86 = C.risk1 ? M.items.filter((i) => !i.ledgerOnly).map((it) => { const k = C.risk1(it, inpT[it.key]); return k ? { name: it.name, est: !!k.est, night: !!k.night, when: k.when, at: k.at, have: k.have, short: k.shortS != null ? k.shortS : Math.max(0.1, k.use - k.have), unit: it.pk.stock || "", p: Math.round(k.p * 100) } : null; }).filter(Boolean).sort((a, b) => a.at - b.at || b.p - a.p) : [];
  // 메뉴 추세 (11/15 KM "메뉴 판매량이 바뀌면 레시피 대비 계산해서 트렌드 파악"): 최근 28일 메뉴×레시피 ÷ A가 쓴 달들 (τ, 앱은 A에 반만 반영). 하루 0.3단위 넘게 쓰는 품목만
  const g1 = C.dayGross ? C.dayGross(T, false).v / 1e6 : 0, trend = M.items.filter((it) => !it.ledgerOnly && it.trendTau && it.trendTau !== 1 && (it.rateA0 || it.rateA || 0) * g1 >= 0.3).map((it) => ({ name: it.name, tau: it.trendTau }));
  const up = trend.filter((x) => x.tau >= 1.2).sort((a, b) => b.tau - a.tau).slice(0, 5), down = trend.filter((x) => x.tau <= 0.8).sort((a, b) => a.tau - b.tau).slice(0, 5);
  return { T, Y, r86, up, down, dowY: new Date(Y + "T00:00:00Z").getUTCDay(), ratioY: ratio(Y), hasFcY: n((fc[Y] || {}).fc) > 0, menuY: !!db["menuDay." + Y], menuDays: Object.keys(db).filter((k) => /^menuDay\.\d/.test(k)).length,
    mape7: mape(add(T, -7), Y), mape7p: mape(add(T, -14), add(T, -8)), hit7: hitOf(rng(add(T, -7), T)), hit7p: hitOf(rng(add(T, -14), add(T, -7))), hit28: hitOf(rng(add(T, -28), T)),
    watch, sell, anc, cntY: cnt(db["input." + Y]), cntT: cnt(db["input." + T]), noFc, bias: C.fcBias().label, pcAgoMin: ag.at ? Math.round((Date.now() - ag.at) / 60000) : null, pcVer: ag.ver || null, logIds: (db.learnlog || []).map((e) => e.id) };
});
await close();
const DOW = "일월화수목금토", md = (d) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`, pc = (x) => (x == null ? "–" : Math.round(x) + "%");
console.log(`기준 ${r.T} · 화면 오류 ${errs.length}`);
console.log(`어제 ${md(r.Y)}(${DOW[r.dowY]}): 실제 매출 ${r.ratioY != null ? "있음 · Forecast의 " + pc(r.ratioY * 100) : r.hasFcY ? "없음" : "Forecast 없음"} · 메뉴 판매 ${r.menuY ? "있음" : "없음"}(모두 ${r.menuDays}일) · 센 품목 ${r.cntY.s} · 발주 ${r.cntY.o}`);
console.log(`Forecast 오차(하루 평균): 최근 7일 ${r.mape7 ? pc(r.mape7.v) + " (" + r.mape7.n + "일)" : "–"} · 그 전 7일 ${r.mape7p ? pc(r.mape7p.v) : "–"} · 지금 요일 보정 "${r.bias || "없음"}"`);
console.log(`예상 재고 적중 / WAPE: 최근 7일 ${r.hit7 ? pc(r.hit7.hit) + " / " + pc(r.hit7.wape) + " (" + r.hit7.n + "쌍)" : "–"} · 그 전 7일 ${r.hit7p ? pc(r.hit7p.hit) + " / " + pc(r.hit7p.wape) + " (" + r.hit7p.n + "쌍)" : "–"} · 28일 ${r.hit28 ? pc(r.hit28.hit) + " / " + pc(r.hit28.wape) + " (" + r.hit28.n + "쌍)" : "–"}`);
console.log(`살펴볼 품목(한쪽으로 쏠린 오차): ${r.watch.length ? r.watch.map((w) => `${w.name}(${w.n}번, ${w.dir}, 재고 대비 ${w.rel}%)`).join(" · ") : "없음"}`);
const q1 = (x) => (Math.round(x * 10) / 10).toString();
const wq = (a, f) => a.map((v) => (v == null ? "빠짐" : f(v))).join("→");
if (r.sell.length) console.log(`쏠린 품목 판매 추이(7일씩 4주, 마지막 주 = 메뉴 판매 마지막 날 ${r.anc ? md(r.anc) : "–"}까지): ${r.sell.map((x) => x.none ? `${x.name} 메뉴 연결 없음(판매로 못 봄 → 세기·다른 품목 따라 쓰는지 확인)` : `${x.name} 주별 사용 ${wq(x.use, q1)}${x.unit}(지난주 Gross당 ×${x.kg != null ? x.kg.toFixed(2) : "–"}; ${x.top.map((t) => `${t.m} ${wq(t.q, String)}개`).join(", ")}) → ${x.why}`).join(" · ")}`);
console.log(`${r.r86.some((x) => x.night) ? "내일" : "오늘"} 86 위험(센 값·예상 포함): ${r.r86.length ? r.r86.length + "개 · " + r.r86.slice(0, 8).map((x) => `${x.name} ${x.when}(${x.est ? "예상 " : ""}재고 ${q1(x.have)}${x.unit}·${q1(x.short)} 부족)`).join(" · ") : "없음"}`);
console.log(`메뉴 추세(최근 28일 ÷ 지난 수불 달, 앱엔 반만 반영): 늘어남 ${r.up.length ? r.up.map((x) => `${x.name} ×${x.tau.toFixed(2)}`).join(" · ") : "없음"} / 줄어듦 ${r.down.length ? r.down.map((x) => `${x.name} ×${x.tau.toFixed(2)}`).join(" · ") : "없음"}`);
console.log(`Forecast 빈 날(오늘부터 7일): ${r.noFc.length ? r.noFc.map(md).join(", ") : "없음"} · PC 마지막 신호 ${r.pcAgoMin == null ? "없음" : r.pcAgoMin + "분 전"} · 확장 ${r.pcVer || "?"}`);
// 학습 기록 한 줄 (하루 한 번)
const id = "collect-" + r.T, notes = [];
if (r.ratioY != null) notes.push(["learn", `${md(r.Y)}(${DOW[r.dowY]}) 실제 매출 반영 · Forecast의 ${pc(r.ratioY * 100)}${r.menuY ? " · 메뉴 판매도 반영" : ""}`]);
else if (arg("--final") && r.hasFcY) notes.push(["err", `${md(r.Y)}(${DOW[r.dowY]}) 실제 매출을 못 받음 · 매장 PC가 꺼져 있었거나 MIS에 아직 없음`]);
if (r.ratioY != null && !r.menuY && arg("--final")) notes.push(["err", `${md(r.Y)} 메뉴 판매를 못 받음`]);
if (notes.length && r.hit7 && r.hit7.n >= 30) { const dw = r.hit7p && r.hit7p.n >= 30 && r.hit7.wape != null && r.hit7p.wape != null ? r.hit7.wape - r.hit7p.wape : 0; notes.push([dw <= -1 ? "down" : dw >= 1 ? "up" : "learn", `예상 재고 적중 최근 7일 ${pc(r.hit7.hit)} · 오차 ${pc(r.hit7.wape)}${r.hit7p && r.hit7p.n >= 30 ? ` (그 전 7일 ${pc(r.hit7p.hit)} · ${pc(r.hit7p.wape)})` : ""}`]); }
if (notes.length && r.watch.length) notes.push(["learn", `살펴볼 품목: ${r.watch.slice(0, 3).map((w) => w.name).join(", ")}`]);
if (!arg("--log") && !arg("--dry")) process.exit(0);
if (!notes.length) { console.log("기록할 것 없음(어제 매출이 아직 없음)"); process.exit(0); }
if (r.logIds.includes(id)) { console.log("오늘 기록은 이미 있음 → 안 씀"); process.exit(0); }
const k = new Date(Date.now() + 9 * 3600e3).toISOString(), entry = { id, t: k.slice(0, 10) + " " + k.slice(11, 16), by: "자동 수집", notes };
console.log("기록: " + JSON.stringify(entry));
if (arg("--dry")) process.exit(0);
const res = await (await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "append", key: "learnlog", item: entry }) })).json();
console.log(res && res.ok ? "학습 기록에 남김" : "기록 실패: " + (res && res.error));
process.exit(res && res.ok ? 0 : 4);
