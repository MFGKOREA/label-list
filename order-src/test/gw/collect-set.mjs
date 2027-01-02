// Set판매현황이 1/1~1/2 매번 실패한 두 모양 (새 수집 스크립트 2.0.0)
//  S1 화면이 뜬 뒤 안 끝나는 요청이 하나 떠 있음 → 조회를 누르지도 않고 45초씩 기다리다 '느림' · S2 다시 할 때 화면 다시 불러오기가 안 먹힘 → '화면이 안 뜸'
//  S3 첫 자동 조회가 정말 도는 중이면 끝날 때까지 기다림 (앞 날짜 줄이 섞이지 않게)
// 사용: node order-src/test/gw/collect-set.mjs [S1 …]
import { open, ALLMENU } from "./mock/world.mjs";
const W = await open(), W0 = W.world; /* 오후 2:30 뒤에 돌려도 같은 결과: 오늘 주문현황은 이미 읽은 것으로 (안 그러면 그 일이 덧붙음) */
W.world = async (...a) => { const w = await W0(...a); w.put("misOrderToday", { day: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), at: Date.now() }); return w; };
const ok = W.ok, test = W.test, FAST = { test: { settle: 300, emptyWait: 1200, again: 400, q: 9000, stuck: [1500, 6000] } }, JOB = { kind: "sets", from: "2026-11-13", to: "2026-11-14", src: "pc" };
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
  // 표가 정말 안 바뀜(앞서 떠 있던 줄 그대로): Gross 가 맞는 날만 받고 다른 날로는 안 넣음
  const KEEP = (x) => AUTO(TREE(0)(x)).replace('GROSS_SALES: "1"', 'GROSS_SALES: "7,000,000"').replace("function fn_Search() {", "function fn_Search() { $.active = 1; setTimeout(function () { $.active = 0; }, 300); return; }\nfunction fn_No() {");
  const v = await W.world({ "today-menu.html": ALLMENU, "setsreport.html": KEEP }, FAST); v.put("forecast", { "2026-11-13": { act: "7000000" }, "2026-11-14": { act: "8000000" } }); const q = await v.run(JOB, "today-main.html", 90);
  ok(q.st === "error" && (q.d["setDay.2026-11-13"] || {}).cust === 999 && !q.d["setDay.2026-11-14"], `S4 안 바뀐 표는 Gross 가 맞는 날에만 넣음 (${q.sec.toFixed(0)}초)`, [q.text, q.d["setDay.2026-11-13"], q.d["setDay.2026-11-14"]]); const lw = ((q.d.setProbe || {}).log || []).find((x) => x.day === "2026-11-14" && x.why); ok(lw && lw.why.m === 1 && lw.why.pct === 87.5 && Array.isArray(lw.net.res), "S4 못 읽은 조회는 까닭(매장 줄 수·Gross 비율)을 남김", lw); await v.close();
});
// 실제(1/2 12:08 기록: how same · 3줄): 묶음 줄 아래에 매장 줄이 달린 표. 묶음 줄은 늘 같고 매장 줄만 바뀜 · 줄이 차면 표 안에도 .tree-title 이 생겨 왼쪽 메뉴로 보임
const TREE = (copy) => (s) => s.replace("setTimeout(function () { ST.data = [tot];", `$.active = 1; setTimeout(function () { $.active = 0; var box = document.querySelector(".datagrid-view") || document.body.appendChild(Object.assign(document.createElement("div"), { className: "datagrid-view" })); box.innerHTML = '<span class="tree-title">전체</span>';
  if (!window.__root) window.__root = { CD_STORE: "", NM_STORE: "전체", children: [] }; window.__root.children = kids; ST.data = ST.data.length ? ST.data : [window.__root];`).replace('if (cmd === "getData") return ST.data;', `if (cmd === "getData") return ${copy ? "JSON.parse(JSON.stringify(ST.data))" : "ST.data"};`);
const AUTO = (s) => s.replace("</script></body>", 'setTimeout(function () { window.__root = { CD_STORE: "", NM_STORE: "전체", children: [{ CD_STORE: "1345090", NM_STORE: "가", GROSS_SALES: "1", CUST_CNT: 999, TOT_CNT: 0 }] }; ST.data = [window.__root]; var b = document.body.appendChild(Object.assign(document.createElement("div"), { className: "datagrid-view" })); b.innerHTML = \'<span class="tree-title">전체</span>\'; }, 300);</script></body>');
for (const copy of [0, 1]) test("S5", async () => {
  const w = await W.world({ "today-menu.html": ALLMENU, "setsreport.html": (s) => AUTO(TREE(copy)(s)) }, FAST), r = await w.run(JOB);
  ok(r.st === "done" && good(r.d) && !/새로 열어/.test(r.text), `S5 묶음 줄은 그대로고 매장 줄만 바뀌는 표도 첫 조회에 읽음 (${copy ? "베낀 목록" : "같은 목록"}, ${r.sec.toFixed(0)}초)`, [r.text, r.d.setProbe && r.d.setProbe.log]); await w.close();
});
test("S6", async () => { // 첫 조회들이 답 없이 끝난 뒤에도, 줄이 차 있는 화면을 메뉴로 잘못 보지 않고 다시 엶
  const w = await W.world({ "today-menu.html": ALLMENU, "setsreport.html": (s) => AUTO(TREE(0)(s)).replace("function fn_Search() {", "function fn_Search() { var W = window.top; if ((W.__k6 = (W.__k6 || 0) + 1) < 9) { $.active = 1; setTimeout(function () { $.active = 0; }, 300); return; } return fn_S6(); }\nfunction fn_S6() {") }, FAST), r = await w.run(JOB, "today-main.html", 90);
  ok(r.st === "done" && good(r.d) && /새로 열어 다시/.test(r.text), `S6 줄이 찬 나무 표 화면도 다시 열어 읽음 (${r.sec.toFixed(0)}초)`, [r.text, r.d.setProbe && r.d.setProbe.log]); await w.close();
});
// 실제(1/2 21:13 기록): 합계 1줄 + 이 매장 코드가 둘(매장 줄과 그 아래 줄) · 새것인지 못 가려 same 으로 끝남 · 첫 줄 Gross 는 그날 값과 100%
test("S7", async () => {
  const KEEP2 = (x) => AUTO(TREE(0)(x)).replace(/window\.__root = \{ CD_STORE: "", NM_STORE: "전체", children: \[\{[^}]*\}\] \}/, 'window.__root = { CD_STORE: "", NM_STORE: "합계", children: [{ CD_STORE: "1345090", NM_STORE: "가", GROSS_SALES: "7,000,000", CUST_CNT: 77, TOT_CNT: 0, children: [{ CD_STORE: "1345090", NM_STORE: "가", GROSS_SALES: "7,000,000", CUST_CNT: 77, TOT_CNT: 0 }] }] }').replace("function fn_Search() {", "function fn_Search() { $.active = 1; setTimeout(function () { $.active = 0; }, 300); return; }\nfunction fn_No() {");
  const w = await W.world({ "today-menu.html": ALLMENU, "setsreport.html": KEEP2 }, FAST); w.put("forecast", { "2026-11-13": { act: "7000000" }, "2026-11-14": { act: "8000000" } }); const r = await w.run(JOB, "today-main.html", 90), g = ((r.d.setProbe || {}).log || []).find((x) => x.day === "2026-11-14" && x.why);
  ok((r.d["setDay.2026-11-13"] || {}).cust === 77 && !r.d["setDay.2026-11-14"] && g && g.why.m === 2, `S7 이 매장 코드 줄이 둘이어도 Gross 가 맞는 날은 읽고 안 맞는 날은 안 넣음 (${r.sec.toFixed(0)}초)`, [r.text, r.d["setDay.2026-11-13"], r.d["setDay.2026-11-14"], g]); await w.close();
});
await W.done("Set판매현황 막힘");
