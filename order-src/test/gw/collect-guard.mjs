// 덮어쓰기 지킴이 · 확정까지 다시 읽기 (UP-02 · UP-08 · UP-18 · GA-01 · GA-09 · GA-10 · GA-14): 덜 읽힌 표가 멀쩡한 날을 지우지 않는가, 창이 도중에 닫혀도 다음 창이 이어서 확정값까지 채우는가
//  H 줄이 크게 준 날은 두 번 같을 때만 바꿈 · T 다른 매장 줄·기간 밖 날짜·두 번 나온 줄 · C 밤 마감 → 다음 날 확정 · O 오늘 주문현황 · Z 읽음 도장
// 사용: node order-src/test/gw/collect-guard.mjs [H1 C2 …]
import { open, AJAX_FAIL, FIRST, EMPTY, ALLMENU, G } from "./mock/world.mjs";
const GWV = JSON.parse((await import("fs")).readFileSync(new URL("../../../gw-rel.json", import.meta.url), "utf8")).v; // 지금 판
const W = await open(), ok = W.ok, test = W.test, same = (a, b) => JSON.stringify(a) === JSON.stringify(b), code = (r, k) => (r.P[k] || {}).code || "";
const ALL = { "today-menu.html": ALLMENU }, FAST = { test: { settle: 300, emptyWait: 1200, again: 400 } }, NEW = { ...FAST, srv: "new" }, N002 = { __alias: { "menureport.html": "menureport-newpos-002.html" } };
const ORD = { kind: "orders", from: "2026-10-28", to: "2026-11-11", src: "auto" }, OSCAN = { at: 5, from: "2026-10-27", to: "2026-11-10", days: 3, all: 1 }, it = (code, qty) => ({ code, name: "지어낸 품목", qty, unit: "PK", deliv: "2026-11-09" });
const D7 = "misOrder.2026-11-07", OLD7 = { at: 1, rows: [it("340001970", 2), it("340002106", 20), ...[1, 2, 3, 4, 5, 6].map((i) => it("34001" + i, i))] };
const ORDX = (js) => (s) => s.replace('$("#oGrid").data("dg", { all: rows });', js + ' $("#oGrid").data("dg", { all: rows });'); // 줄이 표에 들어가기 직전에 손댐
const MORE7 = [1, 2, 3, 4, 5, 6].map((i) => `{ ORD_DT: "2026-11-07", DLV_DT: "2026-11-09", ITEM_CD: "34001${i}", ITEM_NM: "지어낸 품목", UNIT: "PK", ORD_QTY: ${i} }`).join(", ");

// ---------- H. 줄이 크게 준 날 ----------
test("H1", async () => { // 새 서버: 지문을 gwDays 가 기억 → 다음 창에서 같으면 바꿈
  const w = await W.world(ALL, NEW); w.put(D7, OLD7); w.put("misOrderScan", OSCAN); const r = await w.run(ORD), h = ((r.P.orders || {}).hold || {})["2026-11-07"];
  ok(r.st === "error" && code(r, "orders") === "partial" && same(r.d[D7], OLD7) && !!h, `H1 있던 8줄이 2줄로 줄면 바로 안 바꾸고 붙들어 둠 (${r.sec.toFixed(0)}초)`, r.P.orders); ok(/줄이 크게 줄어든 날은 그대로 둠: 11\/07/.test(r.text) && same(r.d.misOrderScan, OSCAN) && r.d["misOrder.2026-11-10"].rows.length === 1, "H1 무엇이 그런지 말하고 도장은 그대로 · 멀쩡한 날은 저장", [r.text, r.d.misOrderScan]);
  ok(w.opened.filter((x) => x === "orderreport.html").length === 1 && (((r.d.gwDays || {}).days || {})["2026-11-07"] || {}).orders.hold === h, "H1 같은 창에서 또 두드리지 않고 지문을 서버가 기억", [w.opened, (r.d.gwDays || {}).days]);
  const q = await w.run(ORD); ok(q.st === "done" && q.d[D7].rows.length === 2 && q.d.misOrderScan.to === "2026-11-11" && !(((q.d.gwDays || {}).days || {})["2026-11-07"].orders || {}).hold, "H1 다음 창에서도 같은 결과면 바꿈", [q.text, q.d[D7]]); await w.close();
});
test("H1b", async () => { // 다음 창에서는 다 나옴 → 그대로
  const inj = { ...ALL }, w = await W.world(inj, NEW); w.put(D7, OLD7); await w.run(ORD); inj["orderreport.html"] = ORDX(`rows.splice(2, 0, ${MORE7});`); const q = await w.run(ORD);
  ok(q.st === "done" && q.d[D7].rows.length === 8, "H1b 다음 창에서 다 나오면 8줄 그대로", [q.text, q.d[D7]]); await w.close();
});
test("H2", async () => { // 옛 서버: 기억할 곳이 없으니 이번 창에서 한 번 더
  const w = await W.world(ALL, FAST); w.put(D7, OLD7); w.put("misOrderScan", OSCAN); const r = await w.run(ORD); ok(r.st === "done" && r.d[D7].rows.length === 2 && w.opened.filter((x) => x === "orderreport.html").length >= 2 && /다시 읽음/.test(r.text), `H2 옛 서버면 화면을 새로 열어 한 번 더 읽고 같으면 바꿈 (${r.sec.toFixed(0)}초)`, [r.text, w.opened]); await w.close();
  const v = await W.world({ ...ALL, "orderreport.html": ORDX(`rows.splice(2, 0, ${MORE7}); window.top.__cut = (window.top.__cut || 0) + 1; if (window.top.__cut === 1) rows = rows.filter(function (r) { return !/^34001\\d$/.test(r.ITEM_CD); });`) }, FAST); v.put(D7, OLD7); const q = await v.run(ORD);
  ok(q.st === "done" && q.d[D7].rows.length === 8 && !(q.P.orders || {}).hold, "H2 처음만 덜 나왔으면 8줄 그대로", [q.text, q.d[D7]]); await v.close();
});
test("H3", async () => { // 메뉴 하루 · Set 하루
  const w = await W.world({ ...ALL, ...N002 }, NEW), M = "menuDay.2026-11-18", S = "setDay.2026-11-13"; const oldM = { at: 1, rows: ["포레스트 스트립 스테이크", "갈릭 명란 파스타[DPF]", "매드갈릭 골고루 커플 세트", "머시룸 수프", "M_CLUB 4인 식사권", "가", "나", "다", "라", "마", "바"].map((m) => ({ c: "x", m, q: 3 })), h: { q: "002" } }, oldS = { at: 1, cust: 300, tot: 12, rows: [{ s: "MGGGR", q: 8 }, { s: "MTDB", q: 4 }] }; w.put(M, oldM); w.put(S, oldS);
  const J = { kind: "menu", from: "2026-11-18", to: "2026-11-18", redo: ["2026-11-18"], src: "auto", also: { sets: { from: "2026-11-13", to: "2026-11-13", redo: ["2026-11-13"], at: 1 } } }, r = await w.run(J);
  ok(r.st === "error" && ["menu", "sets"].every((k) => code(r, k) === "partial" && Object.keys(r.P[k].hold || {}).length === 1) && same(r.d[M], oldM) && same(r.d[S], oldS), `H3 메뉴가 절반만 나오거나 손님이 1/4 넘게 줄면 붙들어 둠 (${r.sec.toFixed(0)}초)`, [r.P.menu, r.P.sets]);
  const q = await w.run(J); ok(q.st === "done" && q.d[M].rows.length === 6 && q.d[S].cust === 180, "H3 다음 창에서도 같으면 바꿈", [q.text, q.d[M], q.d[S]]); await w.close();
});

// ---------- T. 섞인 줄 ----------
const none = (d) => !Object.keys(d).some((k) => /^misOrder\.\d/.test(k)) && !d.misOrderScan;
test("T1", async () => {
  const CD = (v) => (s) => s.replace('var COLS = [[{ field: "ORD_DT"', 'var COLS = [[{ field: "CD_STORE", title: "매장코드" }, { field: "ORD_DT"').replace("return { ORD_DT: r[0],", `return { CD_STORE: ${v}, ORD_DT: r[0],`);
  const w = await W.world({ ...ALL, "orderreport.html": CD("'1111111'") }, FAST), r = await w.run(ORD); ok(r.st === "error" && code(r, "orders") === "store" && none(r.d), `T1 다른 매장 줄뿐이면 저장 0 (${r.sec.toFixed(0)}초)`, [r.text, Object.keys(r.d)]); await w.close();
});
test("T2", async () => {
  const FAR = (n) => ORDX(`for (var z = 0; z < ${n}; z++) rows.push({ ORD_DT: "2026-11-20", DLV_DT: "2026-11-22", ITEM_CD: "34099" + z, ITEM_NM: "다른 날 것", UNIT: "PK", ORD_QTY: 1 });`);
  const w = await W.world({ ...ALL, "orderreport.html": FAR(1) }, FAST), r = await w.run(ORD); ok(r.st === "done" && !r.d["misOrder.2026-11-20"] && r.P.orders.far === 1 && /기간 밖 1줄 뺌/.test(r.text) && r.d["misOrder.2026-11-10"].rows.length === 1, `T2 기간 밖 날짜 한 줄은 빼고 알림 (${r.sec.toFixed(0)}초)`, r.text); await w.close();
  const v = await W.world({ ...ALL, "orderreport.html": FAR(5) }, FAST), q = await v.run(ORD); ok(q.st === "error" && code(q, "orders") === "date" && none(q.d), "T2 기간 밖 날짜가 여러 줄이면 조회일이 안 먹힌 것 → 저장 0", [q.text, Object.keys(q.d)]); await v.close();
});
test("T3", async () => { // 정말 두 번 시킨 날 (시트에도 두 줄)
  const DUP = (s) => s.replace('["2026-11-10", "2026-11-12", "340001980", "간마늘(냉장)", "PK", 3],', '["2026-11-10", "2026-11-12", "340001980", "간마늘(냉장)", "PK", 3], ["2026-11-10", "2026-11-12", "340001980", "간마늘(냉장)", "PK", 3],'), two = it("340001980", 3);
  const w = await W.world({ ...ALL, "orderreport.html": DUP }, FAST); w.put("misOrder.2026-11-10", { at: 1, rows: [two, two] }); const r = await w.run(ORD); ok(r.st === "done" && r.d["misOrder.2026-11-10"].rows.length === 2 && !r.P.orders.dup, `T3 시트에도 두 줄이던 날은 정말 두 번 시킨 것 → 두 줄 그대로 (${r.sec.toFixed(0)}초)`, r.d["misOrder.2026-11-10"]); await w.close();
});

// ---------- C. 밤 마감 → 다음 날 아침 확정 ----------
const D = "2026-11-28", DG = 7654321, NIGHT = Date.parse(D + "T21:12:00+09:00"), MORN = Date.parse("2026-11-29T09:25:00+09:00");
const DAY = (g, sets, m) => ({ ...ALL, "report.html": (s) => s.replace("var all = {", `var all = { "${D}": ${g},`), "setsreport.html": (s) => s.replace("function fn_Search() {", `DAY["${D}"] = [${sets.join(", ")}];\nfunction fn_Search() {`), "menureport.html": (s) => s.replace("치킨 플래터\", 40]", `치킨 플래터", ${m}]`) });
const CLOSE = () => { const a = { from: D, to: D, force: 1, at: NIGHT }; return { kind: "gross", from: D, to: D, close: 1, src: "pc-close", also: { menu: a, sets: a } }; };
const carry = (from, w) => Object.entries(from).forEach(([k, v]) => w.put(k, v)), cellOf = (d, k) => (((d.gwDays || {}).days || {})[D] || {})[k] || {},
  verOf = (d, k) => cellOf(d, k).v || (((d.gwRuns || {}).list || []).find((x) => x.id === cellOf(d, k).run && x.k === k) || {}).v; // 읽은 스크립트 판: 그날 칸에 바로, 또는 실행 번호(run)로 장부에서
let nightP = null; const doNight = async () => { // 21:12 마감 묶음
  const w = await W.world({ ...DAY(DG - 60727, [290, 4, 3, 1, 0], 38), "orderreport.html": ORDX(`rows.unshift({ ORD_DT: "${D}", DLV_DT: "2026-11-30", ITEM_CD: "340051", ITEM_NM: "지어낸 품목", UNIT: "PK", ORD_QTY: 4 });`) }, { ...NEW, at: NIGHT }); w.put("nowSales", { at: NIGHT - 72e5, day: D, gross: 5000000, by: "gw-agent" }); w.put("menuNow", { at: NIGHT - 72e5, day: D, partial: 1, rows: [{ c: "", m: "20시 값", q: 1 }] }); w.put("setNow", { at: NIGHT - 72e5, day: D, partial: 1, cust: 1, tot: 1, rows: [] }); w.put("misSetScan", { at: 5, from: "2026-10-27", to: "2026-11-25", days: 28, empty: 0, left: 0, rule: 2 });
  const r = await w.run(CLOSE()); r.opened = w.opened.slice(); await w.close(); return r;
}, theNight = () => (nightP = nightP || doNight()); // C1~C4 가 같은 밤을 씀 (한 번만 돌림)
test("C1", async () => {
  const r = await theNight(), d = r.d;
  ok(r.st === "done" && d.nowSales.gross === DG - 60727 && d.nowSales.close === 1 && d.menuNow.close === 1 && same(d.menuNow.rows, d["menuDay." + D].rows) && d.setNow.close === 1 && d.setNow.cust === 290, `C1 마감 묶음 뒤 nowSales·menuNow·setNow 도 마감 값 (21:20 사본이 20시 값을 안 담게) (${r.sec.toFixed(0)}초)`, [r.text, d.nowSales, d.menuNow, d.setNow]);
  ok(same(r.opened, ["report.html", "menureport.html", "setsreport.html", "orderreport.html"]) && d.misOrderToday.day === D && d.misOrderToday.n === 1, "C1 낮에 못 읽은 오늘 주문현황은 마감 묶음 맨 뒤에 (메뉴·Set 이 21:20 사본보다 먼저)", [r.opened, d.misOrderToday]);
  ok(["gross", "menu", "sets"].every((k) => same(r.P[k].days2, [D]) && same(r.P[k].ng, [D]) && cellOf(d, k).ng === 1 && cellOf(d, k).at > 0 && cellOf(d, k).src === "pc-close" && verOf(d, k) === GWV), "C1 새로 쓴 날마다 언제·누가·마감 직후 값인지 (parts → gwDays)", [r.P, (d.gwDays || {}).days]);
  ok(d.misSetScan.to === "2026-11-25" && d.misSetScan.at === 5, "Z1 사이가 빈 하루치 Set 으로는 '읽음' 도장을 앞당기지 않음 (4주 훑기가 빠진 날을 메움)", d.misSetScan);
});
const MJ = { from: D, to: D, src: "auto" };
test("C2", async () => { // 아침: 확정값이 다름 → Gross 를 고친 뒤 창이 닫힘 → 다음 창이 메뉴·Set 을 이어서
  const night = (await theNight()).d, w = await W.world(DAY(DG, [300, 4, 3, 2, 0], 40), { ...NEW, at: MORN }); carry(night, w); w.put("salesPush", { id: w.now(), at: w.now(), status: "pending", ...MJ });
  const p = await w.page("today-main.html"); await w.go(p); for (let i = 0; i < 240 && ((w.kv().salesPush.parts || {}).gross || {}).status !== "done"; i++) await p.waitForTimeout(100); await p.close(); const a = w.kv();
  ok(a.forecast[D].act === String(DG) && a.closeDay.ok === 1 && a.closeDay.diff === 60727 && same(a.closeDay.redo, { [D]: { menu: 1, sets: 1 } }) && a["menuDay." + D].at === night["menuDay." + D].at, "C2 Gross 가 밤 값과 달라 고쳤고 창이 닫힘 → 다시 읽을 날이 시트(closeDay.redo)에 남음", [a.closeDay, a.salesPush]);
  w.put("salesPush", { ...a.salesPush, status: "error", doneAt: w.now(), text: "창이 닫힘" });
  const r = await w.run({ kind: "recv", from: "2026-10-30", to: "2026-11-28", src: "auto" }), d = r.d;
  ok(["recv", "menu", "sets"].every((k) => (r.P[k] || {}).status === "done") && same(r.P.menu.days2, [D]) && d["menuDay." + D].rows[0].q === 40 && d["setDay." + D].cust === 300, `C2 다음 창(입고현황)이 그날 메뉴·Set 을 이어서 다시 읽음 (${r.sec.toFixed(0)}초)`, [r.text, r.P.menu, r.P.sets]);
  ok(!d.closeDay.redo && d.closeDay.ok === 1 && same(r.P.menu.ng, []) && same(r.P.sets.ng, []) && !cellOf(d, "menu").ng && !cellOf(d, "sets").ng, "C2 다 읽으면 목록이 비고 확정값으로 적힘", [d.closeDay, r.P.menu, (d.gwDays || {}).days]); await w.close();
});
test("C3", async () => { // Set 화면이 두 창 내리 실패하고 세 번째 창에서 됨 (GA-01)
  const inj = DAY(DG, [300, 4, 3, 2, 0], 40), good = inj["setsreport.html"], night = (await theNight()).d, w = await W.world(inj, { ...NEW, at: MORN }); carry(night, w); inj["setsreport.html"] = (s) => AJAX_FAIL(good(s));
  const r = await w.run(MJ); ok(code(r, "sets") === "session" && r.P.menu.status === "done" && r.d["setDay." + D].cust === 290 && same(r.d.closeDay.redo, { [D]: { sets: 1 } }) && r.sp.left == null, `C3 첫 창: Set 만 실패 → 밤 값 그대로 · 목록에 Set 만 남음 (${r.sec.toFixed(0)}초)`, [r.P, r.d.closeDay]);
  const J2 = { kind: "recv", from: "2026-10-30", to: "2026-11-28", src: "auto" }, q = await w.run(J2); ok(code(q, "sets") === "session" && !q.P.menu && same(q.d.closeDay.redo, { [D]: { sets: 1 } }) && q.d["setDay." + D].cust === 290, "C3 둘째 창: 또 실패 → 목록 그대로 (메뉴는 다시 안 읽음)", [q.P, q.d.closeDay]);
  inj["setsreport.html"] = good; const x = await w.run(J2); ok(x.st === "done" && x.d["setDay." + D].cust === 300 && !x.d.closeDay.redo && !cellOf(x.d, "sets").ng, "C3 셋째 창: 채워지고 목록이 빔", [x.st, x.sp.code, cellOf(x.d, "sets"), x.P.sets, x.d.closeDay]); await w.close();
});
test("C4", async () => { // 시간이 모자람 → 남은 날을 적고 다음 창이 이어서
  const night = (await theNight()).d, w = await W.world(DAY(DG, [300, 4, 3, 2, 0], 40), { ...NEW, at: MORN, test: { ...FAST.test, budget: 6000, total: 6000, q: 2500, reserve: 5000 } }); carry(night, w); const r = await w.run(MJ);
  ok(r.P.gross.status === "done" && code(r, "menu") === "short" && code(r, "sets") === "short" && same(r.P.menu.left, [D]) && same(r.P.sets.left, [D]) && same(r.sp.left, ["menu", "sets"]) && same(r.d.closeDay.redo, { [D]: { menu: 1, sets: 1 } }), `C4 시간이 모자라면 남은 종류·날을 적음 (${r.sec.toFixed(0)}초)`, [r.sp.left, r.P, r.d.closeDay]);
  const v = await W.world(DAY(DG, [300, 4, 3, 2, 0], 40), { ...NEW, at: MORN + 36e5 }); carry(r.d, v); const q = await v.run({ kind: "recv", from: "2026-10-30", to: "2026-11-28", src: "srv-heal" }); ok(q.st === "done" && q.d["setDay." + D].cust === 300 && !q.d.closeDay.redo, "C4 다음 창이 이어서 채움", [q.text, q.d.closeDay]); await v.close(); await w.close();
});
test("C5", async () => { // 마감 묶음인데 오늘 줄은 아직 없고, 못 견준 어제 것만 나옴 → 성공으로 적지 않음 (어제는 확정으로)
  const E = "2026-11-27", inj = { ...ALL, "report.html": (s) => s.replace("var all = {", `var all = { "${E}": 5060000,`), "setsreport.html": (s) => s.replace("function fn_Search() {", `DAY["${E}"] = [280, 4, 3, 1, 0];\nfunction fn_Search() {`) };
  const w = await W.world(inj, { ...NEW, at: NIGHT }); w.put("closeDay", { day: E, at: NIGHT - 864e5, gross: 5000000, ok: 0 }); w.put("nowSales", { at: NIGHT - 72e5, day: D, gross: 4900000, by: "gw-agent" }); w.put("setDay." + E, { at: NIGHT - 864e5, cust: 1, tot: 1, rows: [] });
  const r = await w.run(CLOSE()), d = r.d; ok(r.st === "error" && code(r, "gross") === "nodata" && /11\/28 매출이 아직 없어요/.test(r.P.gross.text) && !(d.forecast[D] || {}).act && !d.nowSales.close, `C5 오늘 줄이 없으면 마감 묶음을 '받음'으로 안 적음 (${r.sec.toFixed(0)}초)`, [r.text, d.forecast, d.nowSales]);
  ok(d.forecast[E].act === "5060000" && d.closeDay.day === E && d.closeDay.ok === 1 && d.closeDay.diff === 60000 && !d.closeDay.redo && d["setDay." + E].cust === 280 && (r.P.sets.days2 || []).includes(E), "C5 어제 것은 확정값으로 고치고, 달랐으니 그날 메뉴·Set 도 다시 읽음", [d.closeDay, r.P.sets, d["setDay." + E]]); await w.close();
});
test("C6", async () => { // 마감 묶음에서 Gross 가 막히고 오늘 메뉴·Set 이 0줄 → 아직 안 끝난 날이라 '없음'으로 못 박지 않음 (못 박으면 다시 안 읽음)
  const E = "2026-11-27", inj = { ...ALL, "report.html": AJAX_FAIL, "menureport.html": FIRST(99, EMPTY), "setsreport.html": (s) => s.replace("function fn_Search() {", `DAY["${E}"] = [280, 4, 3, 1, 0];\nfunction fn_Search() {`) };
  const w = await W.world(inj, { ...NEW, at: NIGHT }), J = CLOSE(), r = await w.run({ ...J, also: { menu: J.also.menu, sets: { ...J.also.sets, from: E } } }), d = r.d;
  ok(r.st === "error" && d["setDay." + E].cust === 280 && !d["setDay." + D] && !d["menuDay." + D] && ["menu", "sets"].every((k) => same(r.P[k].none, []) && same(r.P[k].left, [D]) && !cellOf(d, k).none), `C6 오늘 밤의 0줄은 '없음 확인'이 아니라 남은 날로 (${r.sec.toFixed(0)}초)`, [r.text, r.P.menu, r.P.sets, d["setDay." + D]]); await w.close();
});
test("Z2", async () => { // 도장: 이어지면 넓히고, 옛날 하루를 다시 읽어도 뒤로 안 감
  const w = await W.world(ALL, FAST), S = (to) => w.put("misSetScan", { at: 5, from: "2026-10-20", to, days: 20, rule: 2 }), J = (d) => ({ kind: "sets", from: d, to: d, redo: [d], force: 1, src: "auto" });
  S("2026-11-13"); const a = await w.run(J("2026-11-14")), x = a.d.misSetScan; S("2026-11-20"); const b = await w.run(J("2026-11-13")), y = b.d.misSetScan; ok(x.to === "2026-11-14" && x.from === "2026-10-20" && x.at > 5 && y.to === "2026-11-20" && y.from === "2026-10-20", "Z2 바로 다음 날이면 도장을 하루 넓히고, 옛날 하루를 다시 읽어도 뒤로 안 감", [x, y]); await w.close();
});

// ---------- O. 오늘 주문현황 (마감 뒤) ----------
test("O1", async () => {
  const T = "2026-11-13", at = (hm) => ({ ...FAST, at: Date.parse(`${T}T${hm}:00+09:00`) }), J = { kind: "ordtoday", from: T, to: T, src: "srv-ordtoday" }, TD = (cd) => ORDX(`[["340051", 4, "1345090"], ["340052", 9, "${cd}"]].forEach(function (r) { rows.unshift({ CD_STORE: r[2], ORD_DT: "${T}", DLV_DT: "2026-11-15", ITEM_CD: r[0], ITEM_NM: "지어낸 품목", UNIT: "PK", ORD_QTY: r[1] }); });`);
  const w = await W.world({ ...ALL, "orderreport.html": TD("1111111") }, at("14:36")), r = await w.run(J), m = r.d["misOrder." + T] || {}; ok(r.st === "done" && same((m.rows || []).map((x) => x.code), ["340051"]) && r.d.misOrderToday.fin === 1 && r.d.misOrderToday.n === 1 && r.P.ordtoday.other === 1 && !r.d.misOrderScan && Object.keys(r.d).filter((k) => /^misOrder\.\d/.test(k)).length === 1, `O1 마감 뒤: 오늘 · 이 매장 줄만 (${r.sec.toFixed(0)}초)`, [r.text, m, r.d.misOrderToday]); await w.close();
  const v = await W.world(ALL, at("14:36")); v.put("misPush", { id: 1, date: T, status: "done", saved: 12 }); const q = await v.run(J); ok(q.st === "error" && code(q, "ordtoday") === "empty" && /12품목이 안 보임/.test(q.text) && !q.d["misOrder." + T] && !q.d.misOrderToday, "O1 오늘 앱이 발주를 넣었는데 화면이 비었으면 '발주 없음'으로 안 적음", [q.text, q.d.misOrderToday]); await v.close();
  const u = await W.world(ALL, at("13:10")), x = await u.run(J); ok(x.st === "done" && !x.d["misOrder." + T] && x.d.misOrderToday.fin === 0 && !(x.P.ordtoday.none || []).length, "O1 마감 전이면 비어 있어도 '없음'으로 안 남김", [x.text, x.d.misOrderToday]); await u.close();
});
await W.done("덮어쓰기 지킴이 · 확정까지");
