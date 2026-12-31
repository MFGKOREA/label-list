// 거짓 빈 결과 시험 (UP-01 · GA-03): 조회가 실패했는데 '읽음 0줄 성공'으로 적히지 않는가. 12/31 아침 주문·입고·이동이 0줄인데 '잘 읽음'으로 적힌 일을 가짜 화면으로 되살림
//  S1~S14 는 감사(maps/fm_collect.md)에서 실제로 재현한 고장. 모두 '지난 자료는 그대로 · 까닭 코드가 붙은 실패 · 다시 읽으면 채워짐'이어야 함
// 사용: node order-src/test/gw/collect-fail.mjs [S1 S4 …]   (가짜 세상: mock/world.mjs — 진짜 시트·MIS 에는 닿지 않음)
import { open, AJAX_FAIL, FIRST, EMPTY, FAIL500, MUTE, ALLMENU, G } from "./mock/world.mjs";
const W = await open(), ok = W.ok, test = W.test;
const ALL = { "today-menu.html": ALLMENU }, FAST = { test: { settle: 300, emptyWait: 1200 } };
const ORD7 = [{ code: "340001970", name: "가지", qty: 2, unit: "PK", deliv: "2026-11-09" }, { code: "340002106", name: "냉동_등심270g_10개단위 발주", qty: 20, unit: "EA", deliv: "2026-11-09" }];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const OSCAN = { at: 5, from: "2026-10-27", to: "2026-11-10", days: 3, all: 1 }, RSCAN = { at: 5, from: "2026-10-12", to: "2026-11-10", days: 9, all: 1 }, XSCAN = { at: 5, from: "2026-10-17", to: "2026-11-16", days: 3, n: 5, all: 1 }, SSCAN = { at: 5, from: "2026-10-17", to: "2026-11-13", days: 20, empty: 2, left: 0, rule: 2 };
const ORD = { kind: "orders", from: "2026-10-28", to: "2026-11-11", src: "auto" }, seedOrd = (w) => { w.put("misOrderScan", OSCAN); w.put("misOrder.2026-11-07", { at: 1, rows: ORD7 }); };
const code = (r, k) => (r.P[k] || {}).code || "";

// ---------- 12/31 09:23 그대로: 세 화면이 모두 0줄(오류 표시도 없음) ----------
const D31 = "2026-12-30", J31 = { kind: "orders", from: "2026-12-16", to: D31, src: "auto", also: { recv: { from: "2026-12-01", to: D31, at: 1 }, xfer: { from: "2026-12-01", to: "2026-12-31", at: 1 } } };
const B31 = G.days("2026-12-16", "2026-12-29").map((d, i) => ({ d, o: i % 6 === 5 ? null : { code: "34000" + i, name: "지어낸 품목", qty: 1 + i, unit: "PK", deliv: G.addDay(d, 2) }, r: i % 6 === 3 ? null : { code: "34000" + i, name: "지어낸 품목", qty: 1 + i, unit: "PK" } })); // 시트에도 화면에도 있는 지난 두 주
const seed31 = (w) => {
  w.put("misOrderScan", { at: 5, from: "2026-12-15", to: "2026-12-29", days: 11, all: 1 }); w.put("misRecvScan", { at: 5, from: "2026-11-29", to: "2026-12-29", days: 24, all: 1 }); w.put("misXferScan", { at: 5, from: "2026-11-29", to: "2026-12-29", days: 4, n: 6, all: 1 });
  B31.forEach((x) => { w.put("misOrder." + x.d, { at: 1, rows: x.o ? [x.o] : [] }); w.put("misRecv." + x.d, { at: 1, rows: x.r ? [x.r] : [] }); });
  w.put("misXfer.2026-12-20", { at: 1, rows: [{ code: "340009", name: "지어낸 품목", qty: 2, dir: "in" }] });
};
const YEAR = (rows) => (s) => s.replace(/var all = \[/, `var all = [${rows.map((r) => JSON.stringify(r)).join(", ")}, `); // 12월 줄을 끼움
const REAL = { "orderreport.html": YEAR(B31.filter((x) => x.o).map((x) => [x.d, x.o.deliv, x.o.code, x.o.name, x.o.unit, x.o.qty]).concat([["2026-12-30", "2027-01-01", "340002", "지어낸 품목 2", "BOX", 7]])), "recvreport.html": YEAR(B31.filter((x) => x.r).map((x) => [x.d, x.d, G.addDay(x.d, -2), x.r.code, x.r.name, x.r.unit, x.r.qty, x.r.qty]).concat([["2026-12-30", "2026-12-30", "2026-12-28", "340003", "지어낸 품목 3", "PK", 2, 2]])), "xferreport.html": YEAR([["1345083", "340009", "지어낸 품목", 2, "2026-12-20", "1345090", 2, "2026-12-20"]]) };
const ch = (f, g) => (s) => g(f(s));
test("Z1", async () => {
  const w = await W.world({ ...ALL, "orderreport.html": FIRST(99, EMPTY), "recvreport.html": FIRST(99, EMPTY), "xferreport.html": FIRST(99, EMPTY) }, { at: Date.parse("2026-12-31T09:23:00+09:00"), ...FAST }); seed31(w); const a = w.kv();
  const r = await w.run(J31);
  ok(r.st === "error" && ["orders", "recv", "xfer"].every((k) => (r.P[k] || {}).status === "error"), `Z1 12/31 되살림(세 화면 0줄): 셋 다 실패로 적힘 (${r.sec.toFixed(0)}초)`, r.P);
  ok(["orders", "recv", "xfer"].every((k) => code(r, k) === "empty"), "Z1 까닭 코드 empty (조회가 실패해 빈 표가 나옴)", Object.fromEntries(Object.entries(r.P).map(([k, v]) => [k, v.code])));
  ok(["misOrderScan", "misRecvScan", "misXferScan"].every((k) => same(a[k], r.d[k])), "Z1 '읽음' 도장 셋 다 앞당겨지지 않음 (다음에 다시 읽음)", [r.d.misOrderScan, r.d.misRecvScan, r.d.misXferScan]);
  ok(Object.keys(a).filter((k) => /^mis(Order|Recv|Xfer)\.\d/.test(k)).every((k) => same(a[k], r.d[k])), "Z1 지난 날 자료는 그대로");
  ok(["주문현황", "입고현황", "매장간재고이동"].every((t) => (r.q[t] || 0) >= 2), "Z1 같은 창에서 한 번 더 읽어 봄", r.q);
  await w.close();
});
test("Z2", async () => {
  const w = await W.world({ ...ALL, "orderreport.html": ch(REAL["orderreport.html"], FIRST(1, EMPTY)), "recvreport.html": ch(REAL["recvreport.html"], FIRST(1, EMPTY)), "xferreport.html": ch(REAL["xferreport.html"], FIRST(1, EMPTY)) }, { at: Date.parse("2026-12-31T09:23:00+09:00"), ...FAST }); seed31(w);
  const r = await w.run(J31), d = r.d;
  ok(r.st === "done" && ["orders", "recv", "xfer"].every((k) => (r.P[k] || {}).status === "done"), `Z2 첫 조회만 0줄이면 같은 창에서 다시 읽어 채움 (${r.sec.toFixed(0)}초)`, r.P);
  ok((d.misOrderScan || {}).to === D31 && (d.misRecvScan || {}).to === D31 && (d.misXferScan || {}).to === "2026-12-31" && d.misOrderScan.at > 5, "Z2 도장은 정말 읽은 끝날까지", [d.misOrderScan, d.misRecvScan, d.misXferScan]);
  ok(((d["misOrder.2026-12-30"] || {}).rows || []).length === 1 && d["misOrder.2026-12-30"].rows[0].deliv === "2027-01-01" && ((d["misRecv.2026-12-30"] || {}).rows || []).length === 1, "Z2 12/30 발주·입고가 들어옴 (해를 넘는 입고예정일도)", d["misOrder.2026-12-30"]);
  ok(B31.every((x) => ((d["misOrder." + x.d] || {}).rows || []).length === (x.o ? 1 : 0) && ((d["misRecv." + x.d] || {}).rows || []).length === (x.r ? 1 : 0)), "Z2 지난 두 주 자료는 그대로");
  await w.close();
});

// ---------- S1~S14 ----------
test("S1", async () => {
  const w = await W.world({ ...ALL, "orderreport.html": AJAX_FAIL }, FAST); seedOrd(w); const r = await w.run(ORD);
  ok(r.st === "error" && (r.P.orders || {}).status === "error" && code(r, "orders") === "session", `S1 주문현황 조회가 서버 오류 → 실패 · session (${r.sec.toFixed(0)}초)`, r.P);
  ok(same(r.d.misOrderScan, OSCAN) && r.d["misOrder.2026-11-07"].at === 1 && !r.d["misOrder.2026-11-10"], "S1 도장·지난 자료 그대로, 빈 날도 안 적음", r.d.misOrderScan); ok((r.q["주문현황"] || 0) >= 2, "S1 같은 창에서 한 번 더", r.q);
  await w.close();
});
test("S2", async () => {
  const w = await W.world({ ...ALL, "xferreport.html": AJAX_FAIL }, FAST); w.put("misXferScan", XSCAN); w.put("misXfer.2026-11-10", { at: 1, rows: [{ code: "340001462", qty: 20 }] });
  const r = await w.run({ kind: "xfer", from: "2026-11-01", to: "2026-11-17", src: "auto" });
  ok(r.st === "error" && code(r, "xfer") === "session" && same(r.d.misXferScan, XSCAN) && r.d["misXfer.2026-11-10"].at === 1, `S2 이동현황 서버 오류 → 실패 · 도장 그대로 (${r.sec.toFixed(0)}초)`, [r.P, r.d.misXferScan]);
  await w.close();
});
test("S3", async () => { // 쪽 나눔 표: '한 쪽에 다 보이게'도 쪽 넘기기도 안 먹힘 → 첫 쪽만
  const w = await W.world({ ...ALL, "orderreport.html": (s) => s.replace("var PG = { size: 2 };", "var PG = { size: 1 };").replace('if (a === "select") setTimeout(function () { PG.size = PG.next || PG.size; window.__paged = (window.__paged || 0) + 1; }, 300);', "") }, FAST);
  seedOrd(w); w.put("misOrder.2026-11-10", { at: 1, rows: [{ code: "340001980", name: "간마늘(냉장)", qty: 3, unit: "PK", deliv: "2026-11-12" }] });
  const r = await w.run(ORD), m = r.d["misOrder.2026-11-07"];
  ok(r.st === "error" && code(r, "orders") === "partial", `S3 첫 쪽만 읽힘 → 실패 · partial (${r.sec.toFixed(0)}초)`, r.P); ok(m.at === 1 && m.rows.length === 2 && r.d["misOrder.2026-11-10"].at === 1 && same(r.d.misOrderScan, OSCAN), "S3 있던 2줄이 1줄로 줄지 않음 · 도장 그대로", [m, r.d.misOrderScan]);
  await w.close();
});
test("S3b", async () => { // 쪽 크기는 못 바꾸지만 쪽 넘기기는 되는 표 → 쪽마다 읽어 모두 모음
  const w = await W.world({ ...ALL, "orderreport.html": (s) => s.replace("st.rows = st.all.slice(0, PG.size);", "st.rows = st.all.slice(((st.pg || 1) - 1) * PG.size, (st.pg || 1) * PG.size);").replace(/if \(cmd === "getPager"\)[^\n]*/, 'if (cmd === "getPager") return { pagination: function (a, n) { if (a === "options") return { pageSize: 2, pageNumber: st.pg || 1, total: st.all.length }; if (a === "select") setTimeout(function () { st.pg = n || 1; st.size = 0; window.__paged = (window.__paged || 0) + 1; }, 200); } }; };') }, FAST);
  seedOrd(w); const r = await w.run(ORD), d = r.d;
  ok(r.st === "done" && ((d["misOrder.2026-11-10"] || {}).rows || []).length === 1 && ((d["misOrder.2026-11-11"] || {}).rows || []).length === 1 && d["misOrder.2026-11-07"].rows.length === 2 && d.misOrderScan.to === "2026-11-11", `S3b 쪽을 넘기며 다 읽음 (${r.sec.toFixed(0)}초)`, [r.P, d.misOrderScan]);
  await w.close();
});
test("S4", async () => { // 시작 날짜 칸에 값이 안 들어감 → 뒤쪽 날만
  const w = await W.world({ ...ALL, "orderreport.html": (s) => s.replace('<input id="sDate" class="easyui-datebox" value="2026-11-13">', '<input id="sDate" class="easyui-datebox" value="2026-11-10">').replace('if (cmd === "setValue") { this.val(v); return this; }', 'if (cmd === "setValue") { if (this.attr("id") !== "sDate") this.val(v); return this; }') }, FAST);
  seedOrd(w); const r = await w.run(ORD);
  ok(r.st === "error" && code(r, "orders") === "date", `S4 시작 날짜가 안 먹힘 → 실패 · date (${r.sec.toFixed(0)}초)`, r.P); ok(r.d["misOrder.2026-11-07"].at === 1 && r.d["misOrder.2026-11-07"].rows.length === 2 && same(r.d.misOrderScan, OSCAN), "S4 11/7 발주가 빈 날로 안 바뀜 · 도장 그대로", r.d["misOrder.2026-11-07"]);
  await w.close();
});
const LY = (first) => (s) => s.replace('{ field: "AM_GROSS", title: "Gross Sales" }', first ? '{ field: "AM_GROSS_LY", title: "Gross Sales(전년)" }, { field: "AM_GROSS", title: "Gross Sales" }' : '{ field: "AM_G1", title: "Gross Sales(전년)" }, { field: "AM_G2", title: "Gross Sales(금년)" }')
  .replace("AM_GROSS: all[d].toLocaleString(),", first ? "AM_GROSS: all[d].toLocaleString(), AM_GROSS_LY: Math.round(all[d] * 0.8).toLocaleString()," : "AM_G2: all[d].toLocaleString(), AM_G1: Math.round(all[d] * 0.8).toLocaleString(),")
  .replace('rows.push({ DT_SALE: "합 계", AM_GROSS: (s === "2026-10-21" ? sum + 1000000 : sum).toLocaleString() });', first ? 'rows.push({ DT_SALE: "합 계", AM_GROSS: sum.toLocaleString(), AM_GROSS_LY: Math.round(sum * 0.8).toLocaleString() });' : 'rows.push({ DT_SALE: "합 계" });');
const FC = { "2026-10-22": { fc: "4000000", act: "4089000" }, "2026-10-23": { fc: "9000000", act: "" } }, GR = { from: "2026-10-20", to: "2026-10-24", src: "auto" };
test("S5", async () => {
  const w = await W.world({ ...ALL, "report.html": LY(1) }, FAST); w.put("forecast", FC); const r = await w.run(GR), f = r.d.forecast;
  ok(r.st === "done" && String(f["2026-10-22"].act) === "4089000" && String(f["2026-10-23"].act) === "10120000", `S5 'Gross Sales(전년)' 칸이 앞에 생겨도 'Gross Sales'를 읽음 (${r.sec.toFixed(0)}초)`, [r.text, f]);
  await w.close();
});
test("S5b", async () => {
  const w = await W.world({ ...ALL, "report.html": LY(0) }, FAST); w.put("forecast", FC); const r = await w.run(GR), f = r.d.forecast;
  ok(r.st === "error" && code(r, "gross") === "screen" && /Gross Sales\(전년\)/.test(r.text) && /Gross Sales\(금년\)/.test(r.text), `S5b 어느 칸인지 애매하면 넣지 않고 후보를 적음 (${r.sec.toFixed(0)}초)`, r.text); ok(same(f, FC), "S5b forecast 는 그대로", f);
  await w.close();
});
test("S6", async () => {
  const w = await W.world({ ...ALL, "setsreport.html": AJAX_FAIL }, FAST); w.put("misSetScan", SSCAN); w.put("setDay.2026-11-13", { at: 1, cust: 100, tot: 5, rows: [] });
  const r = await w.run({ kind: "sets", from: "2026-11-13", to: "2026-11-13", force: 1, src: "auto" });
  ok(r.st === "error" && code(r, "sets") === "session" && same(r.d.misSetScan, SSCAN) && r.d["setDay.2026-11-13"].at === 1, `S6 Set 하루 다시 읽기가 서버 오류 → 실패 · 도장 그대로(to:null 로 안 바뀜) (${r.sec.toFixed(0)}초)`, [r.P, r.d.misSetScan]);
  await w.close();
});
test("S6b", async () => { // 표는 왔는데 이 매장 줄이 없음(11/12 = 다른 매장 줄만)
  const w = await W.world(ALL, FAST); w.put("misSetScan", SSCAN); w.put("forecast", { "2026-11-12": { fc: "", act: "4000000" } });
  const r = await w.run({ kind: "sets", from: "2026-11-12", to: "2026-11-12", redo: ["2026-11-12"], src: "auto" });
  ok(r.st === "error" && code(r, "sets") === "store" && (r.d.misSetScan || {}).to === SSCAN.to && !r.d["setDay.2026-11-12"], `S6b 매출이 있던 날인데 우리 매장 줄이 없음 → 실패 · store (${r.sec.toFixed(0)}초)`, [r.P, r.d.misSetScan]);
  await w.close();
  const v = await W.world(ALL, FAST); v.put("misSetScan", SSCAN); const q = await v.run({ kind: "sets", from: "2026-11-12", to: "2026-11-12", redo: ["2026-11-12"], src: "auto" });
  ok(q.st === "done" && ((q.P.sets || {}).none || []).includes("2026-11-12") && (q.d.misSetScan || {}).to === SSCAN.to, "S6b 매출도 없던 날(휴무)이면 '자료 없음' 확인으로 (도장은 뒤로 안 감)", [q.P, q.d.misSetScan]);
  await v.close();
});
const M002 = { __alias: { "menureport.html": "menureport-newpos-002.html" } };
test("S7", async () => { // 이틀 가운데 둘째 날부터 서버 오류 → 표에는 첫날 줄이 그대로
  // at = 셈을 어디에 두나: window.top 이면 화면을 새로 열어도 계속 고장, window 면 화면을 새로 열면 나음
  const M7 = (at) => ({ ...ALL, ...M002, "menureport.html": (s) => s.replace("function fn_Search() {", `function fn_Search() { ${at}.__n = (${at}.__n || 0) + 1; if (${at}.__n >= 2) { if (!window.event) throw new Error('no event'); ${FAIL500} return; } return fn_Search_orig(); }\nfunction fn_Search_orig() {`) }), J7 = { kind: "menu", from: "2026-11-18", to: "2026-11-19", force: 1, src: "auto" };
  const v = await W.world(M7("window"), FAST), q = await v.run(J7);
  ok(q.st === "done" && ["2026-11-18", "2026-11-19"].every((d) => ((q.d["menuDay." + d] || {}).rows || []).length > 0) && !same(q.d["menuDay.2026-11-18"].rows, []) && same((q.P.menu || {}).days2, ["2026-11-18", "2026-11-19"]) && !(q.P.menu || {}).code, `S7 화면을 새로 열면 낫는 고장은 같은 창에서 못 읽은 날만 다시 읽어 채움 (${q.sec.toFixed(0)}초)`, q.P.menu); await v.close();
  const w = await W.world(M7("window.top"), FAST), r = await w.run(J7);
  ok(((r.d["menuDay.2026-11-18"] || {}).rows || []).length > 0 && !r.d["menuDay.2026-11-19"], `S7 앞 날 줄이 다음 날로 안 들어감 (${r.sec.toFixed(0)}초)`, Object.keys(r.d)); ok(r.st === "error" && code(r, "menu") === "session" && same((r.P.menu || {}).days2, ["2026-11-18"]) && same((r.P.menu || {}).left, ["2026-11-19"]), "S7 읽은 날·못 읽은 날을 따로 적음", r.P.menu);
  await w.close();
});
test("S7b", async () => {
  const w = await W.world({ ...ALL, ...M002, "menureport.html": AJAX_FAIL }, FAST); w.put("menuDay.2026-11-19", { at: 1, rows: [{ m: "밤 값", q: 1 }], h: { q: "002" } });
  const r = await w.run({ kind: "menu", from: "2026-11-19", to: "2026-11-19", force: 1, src: "auto" });
  ok(r.st === "error" && code(r, "menu") === "session" && r.d["menuDay.2026-11-19"].at === 1, `S7b 메뉴 하루 다시 읽기 실패 → 밤 값 그대로 (${r.sec.toFixed(0)}초)`, r.P);
  await w.close();
});
test("S8", async () => {
  const w = await W.world(ALL, FAST), today = G.kst().day, r = await w.run({ kind: "now", from: today, to: today, src: "auto" });
  ok(r.st === "error" && !r.d.nowSales && (r.P.now || {}).code === "nodata" && /아직/.test(r.text), `S8 영업 전 '지금 Gross' → 아직 없다고 말함 · nowSales 안 적음 (${r.sec.toFixed(0)}초)`, [r.text, r.P.now]);
  await w.close();
});
const DUP = (s) => s.replace('["2026-11-10", "2026-11-12", "340001980", "간마늘(냉장)", "PK", 3],', '["2026-11-10", "2026-11-12", "340001980", "간마늘(냉장)", "PK", 3], ["2026-11-10", "2026-11-12", "340001980", "간마늘(냉장)", "PK", 3],');
test("S9", async () => {
  const w = await W.world({ ...ALL, "orderreport.html": DUP }, FAST), r = await w.run(ORD), m = r.d["misOrder.2026-11-10"] || {};
  ok(r.st === "done" && (m.rows || []).length === 1 && m.rows[0].qty === 3 && (r.P.orders || {}).dup === 1, `S9 똑같은 줄이 두 번 나오면 한 번만 셈 (${r.sec.toFixed(0)}초)`, [m, r.P.orders]);
  await w.close();
});
test("S10", async () => {
  const w = await W.world({ ...ALL, "orderreport.html": (s) => s.replace('var COLS = [[{ field: "ORD_DT", title: "주문일자" },', 'var COLS = [[{ field: "CD_STORE", title: "매장코드" }, { field: "ORD_DT", title: "주문일자" },').replace('["2026-11-10", "2026-11-12", "340001980", "간마늘(냉장)", "PK", 3],', '["2026-11-10", "2026-11-12", "340001980", "간마늘(냉장)", "PK", 3], ["2026-11-10", "2026-11-12", "340009999", "다른매장 품목", "BOX", 50, "1111111"],').replace("return { ORD_DT: r[0],", "return { CD_STORE: r[6] || '1345090', ORD_DT: r[0],") }, FAST), r = await w.run(ORD), m = r.d["misOrder.2026-11-10"] || {};
  ok(r.st === "done" && same((m.rows || []).map((x) => x.code), ["340001980"]) && (r.P.orders || {}).other === 1, `S10 다른 매장 줄은 빼고 셈 (${r.sec.toFixed(0)}초)`, [m, r.P.orders]);
  await w.close();
});
// 아침 묶음 (Gross 대조 + 주문·입고·이동): 하나가 막혀도 나머지는 그대로
const D = "2026-11-28", DG = 7654321;
const BASE = { ...ALL, "report.html": (s) => s.replace("var all = {", `var all = { "${D}": ${DG},`), "setsreport.html": (s) => s.replace("function fn_Search() {", `DAY["${D}"] = [300, 4, 3, 2, 0];\nfunction fn_Search() {`) };
const morning = async (id, label, extra, bad) => {
  const w = await W.world({ ...BASE, ...extra }, FAST), t = Date.now();
  w.put("closeDay", { day: D, at: Date.parse(D + "T21:11:00+09:00"), gross: DG - 60727, ok: 0 }); w.put("menuDay." + D, { at: 1, rows: [{ m: "밤 값", q: 1 }], h: { q: "002", menu: "메뉴명(S)" } }); w.put("setDay." + D, { at: 1, cust: 1, tot: 1, rows: [] });
  const r = await w.run({ from: D, to: D, src: "auto", also: { orders: { from: "2026-10-28", to: "2026-11-11", at: t }, recv: { from: "2026-10-28", to: "2026-11-11", at: t }, xfer: { from: "2026-11-01", to: "2026-11-17", at: t } } }, "today-main.html", 240);
  const ks = ["gross", "orders", "recv", "xfer", "menu", "sets"], stOf = Object.fromEntries(ks.map((k) => [k, (r.P[k] || {}).status || "없음"])), badK = Object.keys(bad || {});
  ok(ks.every((k) => stOf[k] === (badK.includes(k) ? "error" : "done")) && r.st === (badK.length ? "error" : "done"), `${id} ${label} (${r.sec.toFixed(0)}초)`, stOf);
  if (badK.length) ok(badK.every((k) => code(r, k) === bad[k]), `${id} 까닭 코드 ${JSON.stringify(bad)}`, badK.map((k) => code(r, k)));
  ok(r.d.closeDay.ok === 1 && r.d.closeDay.diff === 60727, `${id} 밤 Gross 를 확정값과 견줌`, r.d.closeDay); ok((bad || {}).menu ? r.d["menuDay." + D].at === 1 : r.d["menuDay." + D].rows[0].m !== "밤 값", `${id} 메뉴 ${(bad || {}).menu ? "못 읽었으면 밤 값 그대로" : "다시 읽힘"}`); ok((bad || {}).sets ? r.d["setDay." + D].at === 1 : r.d["setDay." + D].tot === 9, `${id} Set ${(bad || {}).sets ? "못 읽었으면 밤 값 그대로" : "다시 읽힘"}`);
  await w.close();
};
test("S11", () => morning("S11", "아침 묶음 모두 정상"));
test("S12", () => morning("S12", "이동현황만 서버 오류", { "xferreport.html": AJAX_FAIL }, { xfer: "session" }));
test("S13", () => morning("S13", "메뉴 다시 읽기만 서버 오류", { "menureport.html": AJAX_FAIL }, { menu: "session" }));
test("S14", () => morning("S14", "Set 다시 읽기만 서버 오류", { "setsreport.html": (s) => AJAX_FAIL(BASE["setsreport.html"](s)) }, { sets: "session" }));
// 답은 왔는데 화면이 표를 안 바꿈 (오류 표시도 없음): 앞 줄이 남은 표를 이번 결과로 읽으면 안 됨
const SECOND = (body) => (s) => s.replace("function fn_Search() {", `function fn_Search() { var W = window.top; W.__n2 = (W.__n2 || 0) + 1; if (W.__n2 >= 2) { if (!window.event) throw new Error('no event'); ${body} return; } return fn_Search_orig(); }\nfunction fn_Search_orig() {`), J2 = { kind: "menu", from: "2026-11-18", to: "2026-11-19", force: 1, src: "auto" };
test("S15", async () => {
  const w = await W.world({ ...ALL, "orderreport.html": FIRST(99, MUTE) }, FAST); seedOrd(w); const r = await w.run(ORD);
  ok(r.st === "error" && code(r, "orders") === "empty" && /표가 그대로/.test(r.text) && same(r.d.misOrderScan, OSCAN) && same(r.d["misOrder.2026-11-07"].rows, ORD7), `S15 조회했는데 표가 그대로(오류 표시 없음) → 실패 · empty, 도장·지난 자료 그대로 (${r.sec.toFixed(0)}초)`, [r.text, r.d.misOrderScan]); await w.close();
  const v = await W.world({ ...ALL, ...M002, "menureport.html": SECOND(MUTE) }, FAST), q = await v.run(J2);
  ok(q.st === "error" && code(q, "menu") === "empty" && ((q.d["menuDay.2026-11-18"] || {}).rows || []).length > 0 && !q.d["menuDay.2026-11-19"] && same((q.P.menu || {}).left, ["2026-11-19"]), `S15 둘째 날 조회에 표가 그대로면 첫날 줄을 둘째 날로 안 적음 (${q.sec.toFixed(0)}초)`, q.P.menu); await v.close();
});
// 화면이 글로 알려 줌 (alert): '자료가 없습니다' 는 없음 확인, '오류' 는 실패
test("S16", async () => {
  const w = await W.world({ ...ALL, "orderreport.html": FIRST(99, "alert('조회 중 오류가 발생하였습니다. 관리자에게 문의하세요.');") }, FAST); seedOrd(w); const r = await w.run(ORD);
  ok(r.st === "error" && code(r, "orders") === "session" && /오류가 발생하였습니다/.test(r.text) && same(r.d.misOrderScan, OSCAN), `S16 화면이 오류를 알리면 그 글을 붙여 실패로 (${r.sec.toFixed(0)}초)`, r.text); await w.close();
  const v = await W.world({ ...ALL, ...M002, "menureport.html": SECOND("alert('조회된 자료가 없습니다.');") }, FAST), q = await v.run(J2);
  ok(q.st === "done" && ((q.d["menuDay.2026-11-18"] || {}).rows || []).length > 0 && !q.d["menuDay.2026-11-19"] && same((q.P.menu || {}).none, ["2026-11-19"]), `S16 '자료가 없습니다' 는 매출 없던 날이면 없음으로 확인 (${q.sec.toFixed(0)}초)`, q.P.menu);
  v.put("forecast", { "2026-11-19": { fc: "", act: "5000000" } }); const y = await v.run(J2); ok(y.st === "error" && code(y, "menu") === "empty" && !y.d["menuDay.2026-11-19"], "S16 그런데 그날 매출이 있었으면 실패로 (조회가 덜 된 것)", y.P.menu); await v.close();
});
// 로그인 화면이 섞여 옴 (조회 답이 로그인 화면 HTML)
test("L1", async () => {
  const w = await W.world({ ...ALL, "orderreport.html": FIRST(99, "$.ajax({ url: 'https://mis.test/login', dataType: 'json' });"), "recvreport.html": FIRST(99, "$.ajax({ url: 'https://mis.test/login', dataType: 'json' });") }, FAST); seedOrd(w);
  const r = await w.run({ ...ORD, also: { recv: { from: "2026-10-28", to: "2026-11-11", at: 1 } } });
  ok(r.st === "error" && code(r, "orders") === "session" && /로그인/.test(r.P.orders.text) && same(r.d.misOrderScan, OSCAN), `L1 조회 답이 로그인 화면 → session · 로그인이 풀렸다고 말함 (${r.sec.toFixed(0)}초)`, r.P); ok(!(r.q["입고현황"] > 0) && !r.P.recv && same(r.sp.left, ["recv"]) && /입고현황/.test(r.text), "L1 로그인이 풀렸으면 뒤 화면을 두드리지 않고 남은 종류로 적음", [r.q, r.P, r.sp.left]);
  await w.close();
});
await W.done("거짓 빈 결과");
