// Set판매현황이 1/1~1/2 매번 실패한 두 모양 (새 수집 스크립트 2.0.0)
//  S1 화면이 뜬 뒤 안 끝나는 요청이 하나 떠 있음 → 조회를 누르지도 않고 45초씩 기다리다 '느림' · S2 다시 할 때 화면 다시 불러오기가 안 먹힘 → '화면이 안 뜸'
//  S3 첫 자동 조회가 정말 도는 중이면 끝날 때까지 기다림 (앞 날짜 줄이 섞이지 않게)
// 사용: node order-src/test/gw/collect-set.mjs [S1 …]
import { open, ALLMENU } from "./mock/world.mjs";
const W = await open(), ok = W.ok, test = W.test, FAST = { test: { settle: 300, emptyWait: 1200, again: 400, q: 9000, stuck: [1500, 6000] } }, JOB = { kind: "sets", from: "2026-11-13", to: "2026-11-14", src: "pc" };
const OTHER = `[{ CD_STORE: "1345090", NM_STORE: "가", CUST_CNT: 999, TOT_CNT: 0 }]`, late = (js) => (s) => s.replace("function fn_Search() {", js + "\nfunction fn_Search() {");
const STUCK = late(`setTimeout(function () { $.active = 1; }, 1100); setTimeout(function () { ST.data = ${OTHER}; }, 1300);`); /* 표는 왔는데 요청 수가 안 내려감 */
const good = (d) => (d["setDay.2026-11-13"] || {}).cust === 180 && (d["setDay.2026-11-14"] || {}).cust === 420;
test("S1", async () => {
  for (const srv of ["old", "new"]) { const w = await W.world({ "today-menu.html": ALLMENU, "setsreport.html": STUCK }, { ...FAST, srv }), r = await w.run(JOB); ok(r.st === "done" && good(r.d), `S1 요청 하나가 계속 떠 있어도 이틀 다 제 날짜 값으로 읽음 (${srv} 서버, ${r.sec.toFixed(0)}초)`, [r.text, r.d["setDay.2026-11-13"], r.d["setDay.2026-11-14"], r.d.setProbe && r.d.setProbe.diag]); await w.close(); }
});
test("S2", async () => { // 첫 조회들이 답 없이 끝남(표 그대로) → 화면을 새로 열려 해도 옛 화면이 그대로
  let n = 0; const w = await W.world({ "today-menu.html": ALLMENU, "setsreport.html": (s) => (n++ ? { status: 204, body: "" } : s.replace("function fn_Search() {", "function fn_Search() { if ((window.__k = (window.__k || 0) + 1) < 9) { $.active = 1; setTimeout(function () { $.active = 0; }, 400); return; } return fn_S2(); }\nfunction fn_S2() {")) }, FAST), r = await w.run(JOB, "today-main.html", 90);
  ok(n > 1 && r.st === "done" && good(r.d) && /새로 열어 다시/.test(r.text), `S2 다시 불러오기가 안 먹히면 열려 있던 화면으로 다시 조회 (${r.sec.toFixed(0)}초)`, [n, r.text, r.d.setProbe && r.d.setProbe.log]); await w.close();
});
test("S3", async () => {
  const w = await W.world({ "today-menu.html": ALLMENU, "setsreport.html": late(`setTimeout(function () { $.active = 1; }, 1100); setTimeout(function () { $.active = 0; ST.data = ${OTHER}; }, 4500);`) }, FAST), r = await w.run(JOB);
  ok(r.st === "done" && good(r.d), `S3 첫 자동 조회가 끝난 뒤에 눌러 앞 결과가 안 섞임 (${r.sec.toFixed(0)}초)`, [r.text, r.d["setDay.2026-11-13"], r.d["setDay.2026-11-14"]]); await w.close();
});
const SAME = (s) => s.replace("setTimeout(function () { ST.data = [tot];", "$.active = 1; setTimeout(function () { $.active = 0; tot.__gwq = 1; var a = ST.data; if (!a.length) a = ST.data = [{ CD_STORE: '', NM_STORE: '합계', children: [] }]; a[0].children = kids;"); // 같은 목록·같은 첫 줄을 고쳐 쓰는 화면: 새것인지 겉으로는 모름
test("S4", async () => {
  const w = await W.world({ "today-menu.html": ALLMENU, "setsreport.html": SAME }, FAST); w.put("forecast", { "2026-11-13": { act: "9000000" }, "2026-11-14": { act: "9000000" } }); const r = await w.run(JOB);
  ok(r.st === "done" && good(r.d), `S4 표가 새것인지 못 가려도 그날 Gross 와 맞으면 읽음 (${r.sec.toFixed(0)}초)`, [r.text, r.d.setProbe && r.d.setProbe.log]); await w.close();
  const v = await W.world({ "today-menu.html": ALLMENU, "setsreport.html": SAME }, FAST); v.put("forecast", { "2026-11-13": { act: "7000000" }, "2026-11-14": { act: "8000000" } }); const q = await v.run(JOB), d13 = q.d["setDay.2026-11-13"];
  ok(/새로 열어 다시/.test(q.text) && (!d13 || d13.cust === 180), `S4 Gross 가 다르면 그 줄을 안 믿고 화면을 새로 열어 다시 읽음 (${q.sec.toFixed(0)}초)`, [q.text, d13, q.d.setProbe && q.d.setProbe.log]); await v.close();
});
await W.done("Set판매현황 막힘");
