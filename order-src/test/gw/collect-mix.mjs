// 옛것과 섞였을 때 · 평소와 맞춰 보기: 확장(gw-agent/auto.js·periodic.js)의 판단 함수와 폰이 보내는 요청 모양을 그대로 써서, 새 수집 스크립트가 남긴 결과를 보고 '다시 받을 것'을 바르게 고르는지 봄
//  X1 낮 되풀이 뒤에도 어제 메뉴를 받음 · X2 되풀이가 도는 중에 폰이 메뉴를 누름 · X3 화요일 아침에 일요일 밤 값까지 · X4 실패한 조회는 '받음'으로 안 보임 · X5 옛 모양 요청 · P1~P4 평소와 맞춰 보기
// 사용: node order-src/test/gw/collect-mix.mjs [X1 P1 …]
import fs from "fs";
import vm from "vm";
import { open, ALLMENU, REPO, FIRST, EMPTY, G } from "./mock/world.mjs";
["auto", "periodic"].forEach((f) => vm.runInThisContext(fs.readFileSync(`${REPO}/gw-agent/${f}.js`, "utf8"))); /* global autoPlan, periodBundle, closeBundle */
const PLAN = (() => { const p = JSON.parse(fs.readFileSync(REPO + "/gw-plan.json", "utf8")); return Array.isArray(p) ? p : p.jobs || []; })();
const W = await open(), ok = W.ok, test = W.test, same = (a, b) => JSON.stringify(a) === JSON.stringify(b), ms = (s) => Date.parse(s + ":00+09:00");
const ALL = { "today-menu.html": ALLMENU }, FAST = { test: { settle: 300, emptyWait: 1200, again: 400 } };
// 확장이 볼 시트: 다 받아 둔 상태(지어낸 것) 위에 over 를 얹음 → 무엇을 요청하나
const asks = (now, over) => {
  const T = G.kst(now).day, Y = G.addDay(T, -1), PM = G.addDay(T.slice(0, 8) + "01", -1).slice(0, 7), d = { "master.order": { rows: Array.from({ length: 120 }, (_, i) => [i]) }, forecast: {}, gwScout: { at: 1 }, ["ledgerMis." + PM]: { at: 1, rows: [1], ok: true }, misAgent: { at: now - 6e4, mode: "ondemand", ver: "1.19.2" } };
  for (let i = 1; i < 60; i++) { d.forecast[G.addDay(T, -i)] = { fc: "100", act: "5000000" }; if (i <= 40) d["menuDay." + G.addDay(T, -i)] = { at: 1, rows: [{ m: "a", q: 1 }] }; }
  ["hourShare", "misOrderScan", "misRecvScan", "misXferScan", "misSetScan"].forEach((k) => { d[k] = { at: now - 36e5, to: k === "misXferScan" ? T : Y }; }); Object.assign(d, over); Object.keys(d).forEach((k) => { if (d[k] == null) delete d[k]; });
  const r = autoPlan(d, now, PLAN, { pc: 1 }), q = r.make ? r.make() : null; return q ? [q.kind || "gross", ...Object.keys(q.also || {})].sort() : [];
};
const M002 = { __alias: { "menureport.html": "menureport-newpos-002.html" } }, T = "2026-11-13", Y = "2026-11-12", NOON = { ...ALL, ...M002, "report.html": (s) => s.replace("var all = {", `var all = { "${T}": 3000000,`) };
const HOUR = (now) => periodBundle(now, [{ kind: "now" }, { kind: "setsToday" }, { kind: "menuToday" }], "pc-hour");

// ---------- X. 확장 1.19.2 · 폰 · 두 서버 ----------
for (const srv of ["old", "new"]) test("X1", async () => {
  const at = ms(T + "T12:05"), w = await W.world(NOON, { ...FAST, at, srv }), r = await w.run(HOUR(at)), P = r.P;
  ok(r.st === "done" && P.now.status === "done" && P.menuToday.status === "done" && P.setsToday.status === "done" && !P.menu && !P.sets && r.d.nowSales.gross === 3000000 && r.d.menuNow.partial === 1 && r.d.setNow.day === T && !r.d["menuDay." + T] && !r.d["setDay." + T], `X1 낮 되풀이의 오늘 값은 다른 이름(menuToday·setsToday)으로 · 완결된 하루 기록에 안 섞임 (${srv} 서버, ${r.sec.toFixed(0)}초)`, [r.text, Object.keys(P)]);
  const later = ms(T + "T15:00"), sp = r.d.salesPush; ok(same(asks(later, { salesPush: sp, ["menuDay." + Y]: null }), ["menu"]) && asks(later, { salesPush: sp, misSetScan: { at: 1, to: "2026-11-02" } }).includes("sets") && !asks(later, { salesPush: sp }).length, "X1 어제 메뉴가 비었거나 Set 훑기가 밀렸으면 확장이 그날 다시 받음 (예전엔 '오늘 이미 받아 봄')", [asks(later, { salesPush: sp, ["menuDay." + Y]: null }), asks(later, { salesPush: sp })]);
  ok(!Object.keys(r.sp.also || {}).filter((k) => r.sp.also[k]).length, "X1 다 한 '오늘' 요청은 덧붙은 칸에서 지움 (서버가 못 한 일로 보고 또 시키지 않게)", r.sp.also); await w.close();
});
for (const [srv, when] of [["old", "report.html"], ["new", "menureport.html"]]) test("X2", async () => { // 폰: also.menu 에 기간만 얹어 합침 → 확장이 넣은 today·force 가 남음
  const at = ms(T + "T12:05"), w = await W.world(NOON, { ...FAST, at, srv }); G.days(G.addDay(T, -28), Y).forEach((d) => { if (d < "2026-11-11") w.put("menuDay." + d, { at: 1, rows: [{ c: "x", m: "가", q: 1 }], h: { q: "002" } }); });
  const r = await w.run(HOUR(at), "today-main.html", 90, async (p) => { for (let i = 0; i < 300 && !w.opened.includes(when); i++) await p.waitForTimeout(50); w.gas.post({ action: "merge", key: "salesPush", patch: { also: { menu: { from: G.addDay(T, -28), to: Y, at: w.now() } } } }); });
  ok(r.st === "done" && (r.P.menuToday || {}).status === "done" && (r.P.menu || {}).status === "done" && same(r.P.menu.days2, ["2026-11-11", Y]) && r.d["menuDay." + Y].rows.length === 6 && r.d["menuDay.2026-11-01"].at === 1, `X2 되풀이 도는 중 폰이 '메뉴 판매 불러오기'를 누르면 빠진 날만 이어 받음 (${srv} 서버, ${when === "report.html" ? "메뉴 읽기 전" : "메뉴 읽는 중"}에 누름, ${r.sec.toFixed(0)}초)`, [r.text, r.P.menu, r.sp.also]); await w.close();
});
test("X3", async () => { // 일요일 밤 값을 월요일에 못 견준 채 화요일 아침
  const SUN = "2026-10-25", MON = "2026-10-26", w = await W.world({ ...ALL, "report.html": (s) => s.replace("var all = {", `var all = { "${SUN}": 12345678, "${MON}": 3456789,`), "setsreport.html": (s) => s.replace("function fn_Search() {", `DAY["${SUN}"] = [300, 4, 3, 2, 0];\nfunction fn_Search() {`) }, { ...FAST, at: ms("2026-10-27T08:30") }); w.put("closeDay", { day: SUN, at: ms(SUN + "T21:12"), gross: 12300000, ok: 0 }); w.put("forecast", { [SUN]: { fc: "11000000", act: "12300000" } });
  const r = await w.run({ from: MON, to: MON, src: "pc" }), f = r.d.forecast; ok(f[SUN].act === "12345678" && f[SUN].fc === "11000000" && f[MON].act === "3456789" && r.d.closeDay.ok === 1 && r.d.closeDay.diff === 45678 && r.d.closeChk.length === 1 && ["menu", "sets"].every((k) => (r.P[k] || {}).status === "done"), `X3 화요일 아침 요청이 월요일부터여도 못 견준 일요일 밤 값까지 확정으로 (${r.sec.toFixed(0)}초)`, [r.text, f, r.d.closeDay]); await w.close();
});
test("X4", async () => { // 12/31 처럼 세 화면이 빈 표 → 도장이 안 움직이고, 확장과 공통 규칙(heal)이 다시 받을 것으로 봄
  const at = ms("2026-12-31T09:23"), bad = FIRST(99, EMPTY), w = await W.world({ ...ALL, "orderreport.html": bad, "recvreport.html": bad, "xferreport.html": bad }, { ...FAST, at }), S = (to) => ({ at: 5, from: "2026-12-01", to, days: 9, all: 1 }); w.put("misOrderScan", S("2026-12-29")); w.put("misRecvScan", S("2026-12-29")); w.put("misXferScan", { ...S("2026-12-30"), n: 6 }); w.put("misOrder.2026-12-28", { at: 1, rows: [{ code: "340001", qty: 1 }] }); w.put("misRecv.2026-12-28", { at: 1, rows: [{ code: "340001", qty: 1 }] }); w.put("misXfer.2026-12-20", { at: 1, rows: [{ code: "340009", qty: 2 }] });
  const r = await w.run({ kind: "orders", from: "2026-12-16", to: "2026-12-30", src: "auto", also: { recv: { from: "2026-12-01", to: "2026-12-30", at: 1 }, xfer: { from: "2026-12-01", to: "2026-12-31", at: 1 } } }), next = ms("2027-01-01T09:05"), over = { salesPush: r.d.salesPush, misOrderScan: r.d.misOrderScan, misRecvScan: r.d.misRecvScan, misXferScan: r.d.misXferScan };
  ok(r.st === "error" && ["orders", "recv", "xfer"].every((k) => asks(next, over).includes(k)), `X4 빈 표로 끝난 세 화면을 다음 날 확장이 다시 받음 (${r.sec.toFixed(0)}초)`, asks(next, over));
  const h = G.heal({ ...r.d, gwRuns: null, forecast: { "2026-12-30": { act: "5000000" } } }, ms("2026-12-31T10:00")), ks = h.tasks.concat(h.wait || []).map((x) => x.k); ok(["orders", "recv"].every((k) => ks.includes(k)), "X4 서버의 스스로 채우기 규칙도 같은 날 다시 시킴", h); await w.close();
});
test("X5", async () => { // 아주 옛 모양 (kind·src·also 없음) — 옛 폰의 'Gross 불러오기' · 새 칸은 더해질 뿐 옛 칸은 그대로
  for (const srv of ["old", "new"]) { const w = await W.world(ALL, { ...FAST, srv }), r = await w.run({ from: "2026-10-19", to: "2026-10-24" }), sp = r.sp, p = r.P.gross; ok(r.st === "done" && r.d.forecast["2026-10-23"].act === "10120000" && sp.text === p.text && sp.col === "Gross Sales" && sp.totalCol === "Total Sales" && sp.days === 5 && sp.chk.ok === true && p.days === 5 && p.doneAt > 0 && sp.cur == null && sp.prog == null && !sp.code && !sp.left, `X5 옛 폰 요청 · ${srv} 서버: 옛 화면이 읽는 칸(text·col·days·chk·parts)이 그대로`, sp); await w.close(); }
});

// ---------- P. 평소와 맞춰 보기 ----------
const D = "2026-10-24", hist = (w, twist) => { // 지어낸 45일: 손님 1명당 5만 원 안팎 · 메뉴 수량 = 손님 × 1.4
  const fc = {}; G.days(G.addDay(D, -46), D).forEach((d, i) => {
    const real = { "2026-10-20": 3432000, "2026-10-21": 3538000, "2026-10-22": 4089000, "2026-10-23": 10120000, "2026-10-24": 16366000 }[d], wk = [0, 6].includes(G.dow(d)), g = real || Math.round((wk ? 11e6 : 4.2e6) * (0.9 + ((i * 37) % 21) / 100)), c = Math.round((g / 50000) * (0.95 + ((i * 53) % 11) / 100)), x = twist && twist(d, c);
    fc[d] = { fc: "", act: real ? "" : String(g), total: String(Math.round(g * 0.93)) }; w.put("setDay." + d, { at: 1, cust: x || c, tot: Math.round(c * 0.2), rows: [{ s: "MGGGR", q: Math.round(c * 0.2) }] }); w.put("menuDay." + d, { at: 1, rows: Array.from({ length: 30 }, (_, k) => ({ c: "x", m: "메뉴" + k, q: Math.max(1, Math.round((c * 1.4) / 30) + ((k * 7 + i * i) % 4) + (k === i % 30 ? 1 : 0)) })), h: { q: "002" } });
  }); w.put("forecast", fc);
}, GR = { from: "2026-10-20", to: D, src: "auto" }, REAL = { ...ALL, "report.html": (s) => s.replace("AM_TOTAL: (all[d] + 500000)", "AM_TOTAL: Math.round(all[d] * 0.93)") }; // 실제로는 Total Sales 가 Gross 보다 늘 작음
test("P1", async () => {
  const w = await W.world(REAL, FAST); hist(w); const r = await w.run(GR), L = ((r.P.gross || {}).learn || {}).rel || {}; ok(r.st === "done" && !r.P.gross.odd && Object.keys(L).length >= 3, `P1 평소 같은 날이면 표시 없음 · 배운 평소 범위를 parts.gross.learn.rel 로 (${r.sec.toFixed(0)}초)`, [r.text, r.P.gross.odd, L]); await w.close();
  const v = await W.world(REAL, { ...FAST, srv: "new" }); hist(v, (d, c) => (d === D ? Math.round(c / 5) : 0)); const q = await v.run(GR), odd = ["gross", "menu", "sets"].map((k) => ((q.P[k] || {}).odd || {})[D]).find(Boolean); ok(q.st === "done" && !!odd && q.d.forecast[D].act === "16366000", "P1 손님 수에 비해 매출이 튀는 날은 표시만 (저장은 그대로)", [q.P.gross, q.text]);
  ok(!!((q.d.gwLearn || {}).rel), "P1 새 서버가 배운 범위를 기억", q.d.gwLearn); await v.close();
});
test("P2", async () => { // 기록 읽기가 멈추거나 오류여도 결과는 그대로
  for (const [t, a] of [["멈춤", { hang: 60e3 }], ["오류", { status: 500 }]]) { const w = await W.world(ALL, { ...FAST, net: (b, u) => (!b && /setDay\.2026-09/.test(decodeURIComponent(u)) ? a : null) }); hist(w); const r = await w.run(GR), end = r.sp.doneAt - r.P.gross.doneAt; ok(r.st === "done" && !r.P.gross.odd && r.d.forecast[D].act === "16366000" && end < 9000, `P2 지난 기록 읽기가 ${t}이면 5초만 기다리고 그냥 끝냄 (${(end / 1000).toFixed(1)}초)`, [r.text, end]); await w.close(); }
});
test("P3", async () => { // 폰에서 누른 것은 기다리게 하지 않음
  const w = await W.world(ALL, FAST); hist(w); const r = await w.run({ from: "2026-10-20", to: D }); ok(r.st === "done" && !((r.P.gross.learn || {}).rel) && !w.posts.some((b) => b.patch && b.patch.parts && b.patch.status), "P3 폰에서 누른 수집은 맞춰 보기를 안 함", r.P.gross.learn); await w.close();
});
test("P4", async () => { // 입고 ↔ 주문: 11/10 에 시킨 열 품목이 11/12 에 다 들어온 날과, 셋만 들어온 것으로 읽힌 날
  const ten = Array.from({ length: 10 }, (_, i) => "35000" + i), o10 = ten.map((c) => `["2026-11-10", "2026-11-12", "${c}", "지어낸 품목", "PK", 2]`).join(", "), rec = (n) => (s) => s.replace("var all = [", `var all = [${ten.slice(0, n).map((c) => `["2026-11-12", "2026-11-12", "2026-11-10", "${c}", "지어낸 품목", "PK", 2, 2]`).join(", ")}, `);
  for (const [n, srv] of [[10, "old"], [3, "new"]]) {
    const w = await W.world({ ...ALL, "orderreport.html": (s) => s.replace("var all = [", `var all = [${o10}, `), "recvreport.html": rec(n) }, { ...FAST, srv }), r = await w.run({ kind: "orders", from: "2026-10-31", to: "2026-11-14", src: "auto", also: { recv: { from: "2026-10-31", to: "2026-11-14", at: 1 } } }), o = r.P.recv.odd;
    ok(r.st === "done" && r.P.recv.status === "done" && r.d["misRecv.2026-11-12"].rows.filter((x) => /^3500/.test(x.code)).length === n && (n === 10 ? !o : same(Object.keys(o), ["2026-11-12"]) && /11품목 가운데 7품목이 입고에 안 보임/.test(o["2026-11-12"][0])), `P4 오기로 한 품목이 ${n === 10 ? "다 온 날은 표시 없음" : "안 보이는 날은 저장은 하고 '평소와 다름'으로"} (${r.sec.toFixed(0)}초)`, [r.text, o, r.d["misRecv.2026-11-12"]]);
    if (srv === "new") ok(((((r.d.gwDays || {}).days || {})["2026-11-12"] || {}).recv || {}).odd, "P4 새 서버가 그날 칸(gwDays)에 남김", (r.d.gwDays || {}).days); await w.close();
  }
});
await W.done("옛것과 섞임 · 평소와 맞춰 보기");
