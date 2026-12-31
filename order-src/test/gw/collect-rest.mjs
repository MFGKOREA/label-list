// 시험이 없던 종류들: 수불부(ledger) · 라인체크 화면이 이상할 때(linecheck) · 실사재고 넣기(stockreg — MIS에 쓰는 하나뿐인 종류)
//  G1~G3 수불부: 저장되는 줄이 예전과 같은가, 모자라게 읽은 것·못 찾은 칸을 분명히 말하는가 · H1~H3 라인체크: 못 읽은 것을 '표시 없음'으로 덮지 않는가
//  R1~R6 실사재고: 넣기를 시작한 요청은 어떤 까닭으로도 저절로 다시 넣지 않는가 (넣는 규칙 자체는 stockreg.mjs)
// 사용: node order-src/test/gw/collect-rest.mjs [G1 R2 …]
import { open, ALLMENU } from "./mock/world.mjs";
const W = await open(), ok = W.ok, test = W.test, same = (a, b) => JSON.stringify(a) === JSON.stringify(b), FAST = { test: { settle: 300, emptyWait: 1200, again: 400, q: 4000 } };

// ---------- G. 수불부 ----------
const LEAF = '{ t: "8.실사재고조회", page: "streg.html" }', CMP = '{ t: "5.비교수불부(월)", page: "ledger.html" }', STK = '{ t: "3.수불현황", page: "ledger.html?stk" }', YM = "2026-11", LG = { kind: "ledger", ym: YM, src: "auto" };
const menu = (...a) => ({ "st-menu.html": (s) => s.replace(LEAF, [LEAF, ...a].join(", ")) }), end = (w, f) => async (p) => { for (let i = 0; i < 320 && /pending|running/.test((w.kv().salesPush || {}).status); i++) await p.waitForTimeout(250); await p.evaluate(f || (() => 0)).then((v) => { w.seen = v; }); };
test("G1", async () => {
  const w = await W.world(menu(CMP, STK), FAST), r = await w.run(LG, "st-main.html", 100, end(w, () => [window.__lgWrite || 0, window.__lgYm])), m = r.d["ledgerMis." + YM] || {}, s = r.d["ledgerStock." + YM] || {};
  ok(r.st === "done" && same(m.rows, [1, 2, 3].map((i) => ({ name: "지어낸품목" + i, code: String(3400 + i), spec: i + "kg", unit: "PK", usage: 1000 * i, theo: 990 * i }))) && m.ratio === 1.01 && m.ok === true && m.confirmed === 3, `G1 비교수불부: 품목 탭을 골라 다시 조회해 사용량을 읽음 (${r.sec.toFixed(0)}초)`, [r.text, m]);
  ok(same((s.rows || []).map((x) => [x.code, x.beg, x.rcv, x.tin, x.end]), [1, 2, 3, 4, 5].map((i) => [String(3400 + i), i, 10, 0, i + 0.5])) && s.rows.every((x) => Math.abs(x.used) === 1.5), "G1 수불현황: 두 쪽을 다 모아 월말 재고까지", s.rows);
  ok(same(w.seen, [0, YM]) && !/가짜이름/.test(JSON.stringify(r.d)) && r.P.ledger.ledgerN === 3 && r.P.ledger.stockN === 5, "G1 그 달로 조회만 하고 사람 이름은 안 남김", [w.seen, r.P.ledger]); await w.close();
});
test("G2", async () => { // 둘째 쪽이 안 넘어감 → 모자란 재고를 저장하지 않음
  const w = await W.world({ ...menu(CMP, STK), "st-main.html": (s) => s.replace("window.__opened = [];", "window.__opened = []; window.__lgLost = 1;") }, FAST); w.put("ledgerStock." + YM, { at: 1, rows: [{ code: "앞것" }] }); const r = await w.run(LG, "st-main.html", 100);
  ok(r.st === "done" && (r.d["ledgerMis." + YM] || { rows: [] }).rows.length === 3 && r.d["ledgerStock." + YM].at === 1 && /일부만 읽힘 \(5줄 가운데 3줄\)/.test(JSON.stringify(r.d.ledgerProbe || {})), `G2 5줄 가운데 3줄만 읽혔으면 앞의 재고를 덮지 않고 까닭을 남김 (${r.sec.toFixed(0)}초)`, [r.text, r.d["ledgerStock." + YM], (r.d.ledgerProbe || {}).screens]); await w.close();
});
test("G3", async () => { // 까닭 가리기: 메뉴 없음 · 칸 이름이 바뀜
  const w = await W.world({}, FAST), r = await w.run(LG, "st-main.html", 100); ok(r.st === "error" && r.P.ledger.code === "menu" && !r.d["ledgerMis." + YM], "G3 메뉴가 없으면 menu", [r.text, r.P.ledger]); await w.close();
  const v = await W.world({ ...menu(CMP), "ledger.html": (s) => s.replace('{ field: "OUT_QTY_S", title: "실사출고수량" }', '{ field: "QX", title: "실출고" }') }, FAST), q = await v.run(LG, "st-main.html", 100); ok(q.st === "error" && q.P.ledger.code === "screen" && /사용량 ×/.test(q.text) && !q.d["ledgerMis." + YM], "G3 사용량 칸이 없으면 screen(화면이 바뀜), 저장 안 함", [q.text, q.P.ledger]); await v.close();
});

// ---------- H. 라인체크 ----------
const DAY = "2026-11-26", LC = { kind: "linecheck", to: DAY, src: "auto" }, HAD = { at: 1, phase: "full", status: { "FOH 런치": "O" }, marks: ["FOH 런치=O"], sent: "" };
test("H1", async () => { // 구역 칸(FOH·BOH) 이름이 통째로 바뀜
  const w = await W.world({ "lcreport.html": (s) => s.replace(/field: "(FOH|BOH2?)_/g, 'field: "ZONE_') }, FAST); w.put("lineCheck." + DAY, HAD); const r = await w.run(LC, "lc-main.html");
  ok(r.st === "error" && r.P.linecheck.code === "screen" && /FOH·BOH 칸을 못 찾았어요/.test(r.text) && same(r.d["lineCheck." + DAY], HAD) && !w.pushed.length, `H1 구역 칸이 없으면 '화면이 바뀜'으로 적고 앞 기록·알림에 손대지 않음 (${r.sec.toFixed(0)}초)`, [r.text, r.d["lineCheck." + DAY], w.pushed]); await w.close();
});
test("H2", async () => { // 아까는 있던 ○△X 가 하나도 안 읽힘
  const NO = { "lcreport.html": (s) => s.replace(/(_LUNCH|_DINNER): "[XO○△]"/g, '$1: ""') }, w = await W.world(NO, FAST); w.put("lineCheck." + DAY, HAD); const r = await w.run(LC, "lc-main.html");
  ok(r.st === "error" && r.P.linecheck.code === "screen" && same(r.d["lineCheck." + DAY], HAD), `H2 있던 표시가 하나도 안 읽히면 앞 기록을 그대로 둠 (${r.sec.toFixed(0)}초)`, [r.text, r.d["lineCheck." + DAY]]); await w.close();
  const v = await W.world(NO, FAST), q = await v.run(LC, "lc-main.html"); ok(q.st === "done" && same((q.d["lineCheck." + DAY] || {}).marks, []) && !v.pushed.length, "H2 처음 보는 날에 아직 표시가 없으면 그대로 '없음'", [q.text, q.d["lineCheck." + DAY]]); await v.close();
});
test("H3", async () => { // 지금 화면: 읽은 것과 화면 모양(지문)
  const w = await W.world({}, FAST), r = await w.run(LC, "lc-main.html"), p = ((r.P.linecheck.learn || {}).prints || {}).linecheck || {}; ok(r.st === "done" && same(r.d["lineCheck." + DAY].status, { "FOH 런치": "O", "FOH 디너": "O", "BOH2 런치": "△", "BOH2 디너": "△" }) && p.h && p.cols.includes("FOH_LUNCH=LUNCH"), `H3 지금 화면은 그대로 읽고 모양을 배움 (${r.sec.toFixed(0)}초)`, [r.d["lineCheck." + DAY], p]); await w.close();
});

// ---------- R. 실사재고 넣기 (MIS에 씀) ----------
// 가짜 MIS의 재고는 창을 닫아도 남고(localStorage), 저장을 누른 수도 셈
const REG = (mode) => ({ __alias: { "streg.html": "stockreg.html" }, "streg.html": (s) => s.replace('mode: "" }', `mode: "${mode || ""}" }`).replace('var month = "2026-11"', 'try { DB = JSON.parse(localStorage.getItem("regdb")) || DB; } catch (e) {}\nvar month = "2026-11"').replace("$.active = 1; T.saves.push(", '$.active = 1; localStorage.setItem("regn", +(localStorage.getItem("regn") || 0) + 1); T.saves.push(').replace("T.db = DB[month];", 'T.db = DB[month]; localStorage.setItem("regdb", JSON.stringify(DB)); localStorage.setItem("regok", +(localStorage.getItem("regok") || 0) + 1);') });
const ROWS = [["1001", 0.4, "PK", "가짜치즈"], ["1002", 2, "EA", "가짜소스"], ["1003", 3.25, "PK", "가짜감자"], ["1005", 6, "EA", "가짜포크"]], QT = (w) => w.regdb && w.regdb.map((x) => x[3]);
const ask = (w, id) => { const at = id || w.now(); w.put("invPush", { id: at, at, ym: "2026-12", rows: ROWS }); return { id: at, at, kind: "stockreg", ym: "2026-12", to: "2026-12-31" }; };
const mis = async (p, w) => Object.assign(w, await p.evaluate(() => ({ regn: +(localStorage.getItem("regn") || 0), regok: +(localStorage.getItem("regok") || 0), regdb: (JSON.parse(localStorage.getItem("regdb") || "{}"))["2026-12"] || null })));
const reg = (w, job, main = "st-main.html") => w.run(job, main, 100, async (p) => { for (let i = 0; i < 400 && /pending|running/.test((w.kv().salesPush || {}).status); i++) await p.waitForTimeout(250); await mis(p, w); });
const cut = async (w) => { // 첫 품목이 저장된 뒤 창이 사라지고, 확장이 같은 요청을 다시 열려고 '기다림'으로 되돌려 놓음 (gw-agent/bg.js)
  const p = await w.page("st-main.html"); await w.go(p); for (let i = 0; i < 300; i++) { await p.waitForTimeout(100); await mis(p, w); if (w.regok >= 1) break; } await p.close();
  w.gas.post({ action: "merge", key: "salesPush", patch: { status: "pending", by: null, startAt: null, cur: null, prog: null }, if: { id: w.kv().salesPush.id } });
};
test("R1", async () => { // 첫 품목 저장이 거절됨 → 한 번만 눌러 보고 끝 (못 읽은 종류처럼 화면을 새로 열어 다시 하지 않음)
  const w = await W.world(REG("closed"), FAST), r = await reg(w, ask(w)); ok(r.st === "error" && w.regn === 1 && r.P.stockreg.code === "mismatch" && r.d.invPushRes.saved === 1 && /첫 품목이 MIS에 저장되지 않아/.test(r.text), `R1 저장이 거절되면 저장은 한 번만 눌러 보고 멈춤 · 까닭 코드 (${r.sec.toFixed(0)}초)`, [w.regn, r.text, r.P.stockreg]); await w.close();
});
test("R2", async () => { // 넣던 창이 닫힘 → 다시 열린 창은 대조만. 사람이 다시 누르면 나머지를 넣음
  const w = await W.world(REG(), FAST); w.put("salesPush", { status: "pending", ...ask(w) }); await cut(w); const n = w.regn, r = await reg(w, null); ok(n === 1 && w.regn === 1 && r.st === "error" && /넣던 창이 도중에 닫혀/.test(r.text) && same(r.d.invPushRes.bad.map((x) => x[0]), ["1003", "1005"]) && r.d.invPushRes.saved === 2 && same(QT(w), [0.4, 2, 5, 0, 7, null, null]), `R2 넣던 창이 닫힌 뒤 다시 열려도 저장을 또 누르지 않고, 들어간 것과 안 들어간 것을 알림 (${r.sec.toFixed(0)}초)`, [n, w.regn, r.text, r.d.invPushRes, QT(w)]);
  ok(same(r.d.invPushRes.prev, [["1001", null], ["1003", 5], ["1005", 7]]), "R2 넣기 전 값(되돌릴 때 쓰는 것)은 처음 창에서 본 것으로 남음", r.d.invPushRes.prev);
  await new Promise((x) => setTimeout(x, 20)); const q = await reg(w, ask(w)); ok(q.st === "done" && w.regn > 1 && same(QT(w), [0.4, 2, 3.25, 0, 6, null, null]) && q.d.invPushRes.saved === 4 && !q.d.invPushRes.go, "R2 사람이 [MIS 전송]을 다시 누르면 나머지를 넣음", [q.text, QT(w), q.d.invPushRes]); await w.close();
});
test("R3", async () => { // 끝난 요청이 되살아나거나(같은 번호), 번호가 다른 요청(서버가 이어서 시킨 것)이 옴
  const w = await W.world(REG(), FAST), j = ask(w), r = await reg(w, j), n = w.regn; ok(r.st === "done" && n === 2 && same(QT(w), [0.4, 2, 3.25, 0, 6, null, null]), `R3 한 품목 먼저, 나머지는 한 번에 (저장 두 번 · ${r.sec.toFixed(0)}초)`, [n, r.text, QT(w)]);
  w.put("invPush", { id: j.id, at: j.at, ym: "2026-12", rows: ROWS.map((x) => [x[0], 9, x[2], x[3]]) }); const q = await reg(w, j); ok(q.st === "error" && w.regn === n && /다시 확인했어요/.test(q.text), "R3 이미 넣은 번호의 요청이 되살아나도 대조만 함", [w.regn, q.text]);
  const s = await reg(w, { ...j, id: w.now(), at: w.now(), src: "srv-next" }); ok(s.st === "error" && s.P.stockreg.code === "badreq" && w.regn === n, "R3 폰이 누른 번호와 다른 요청이면 넣지 않음", [w.regn, s.text, s.P.stockreg]); await w.close();
});
test("R4", async () => { // 두 창이 같이 뜸 — 새 서버(claim)·옛 서버 모두 한 창만 넣음
  for (const srv of ["new", "old"]) {
    const w = await W.world(REG(), { ...FAST, srv }); w.put("salesPush", { status: "pending", ...ask(w) }); const p = await Promise.all([w.page("st-main.html"), w.page("st-main.html")]); await Promise.all(p.map((x) => w.go(x)));
    for (let i = 0; i < 400 && /pending|running/.test((w.kv().salesPush || {}).status); i++) await p[0].waitForTimeout(250); await p[0].waitForTimeout(1500); await mis(p[0], w); const s = w.kv().salesPush; ok(s.status === "done" && w.regn === 2 && s.parts.stockreg.n === 4, `R4 두 창이 같이 떠도 한 창만 넣음 (${srv === "new" ? "새" : "옛"} 서버)`, [w.regn, s.text]); await w.close();
  }
});
test("R5", async () => { // 다른 것을 읽는 중에 눌러 덧붙은 요청 (번호 = 폰이 누른 시각)
  const MENU = (s) => ALLMENU(s).replace('{ t: "주문정보관리",', '{ t: "재고마감관리", c: [{ t: "1.실사재고등록", page: "streg.html" }, { t: "2.재고마감", page: "stclose.html" }] },\n  { t: "주문정보관리",'), w = await W.world({ ...REG(), "today-menu.html": MENU }, FAST), j = ask(w, w.now() - 5000);
  const r = await reg(w, { kind: "orders", from: "2026-10-28", to: "2026-11-11", src: "auto", also: { stockreg: { ym: j.ym, to: j.to, at: j.at, was: 0 } } }, "today-main.html"); ok(r.st === "done" && r.P.orders.status === "done" && r.P.stockreg.status === "done" && w.regn === 2 && same(QT(w), [0.4, 2, 3.25, 0, 6, null, null]), `R5 다른 자료를 읽는 창에 덧붙은 요청도 한 번만 넣음 (${r.sec.toFixed(0)}초)`, [w.regn, r.text, QT(w)]); await w.close();
});
test("R6", async () => { // 넣기 직전에 폰이 요청을 거둠
  const w = await W.world(REG(), FAST), j = ask(w); const r = await w.run(j, "st-main.html", 60, async (p) => { for (let i = 0; i < 200 && !/조회/.test((w.kv().salesPush || {}).prog || ""); i++) await p.waitForTimeout(50); w.gas.post({ action: "merge", key: "salesPush", patch: { status: "cancel" }, if: { id: j.id } }); await p.waitForTimeout(6000); await mis(p, w); }); ok(r.st === "cancel" && w.regn === 0 && !r.d.invPushRes, "R6 넣기 전에 거둔 요청은 저장을 누르지 않음", [w.regn, r.st, r.text]); await w.close();
});
await W.done("남은 종류");
