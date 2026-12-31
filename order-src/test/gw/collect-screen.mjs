// 화면이 바뀌었을 때 (UP-23 · GA-18 · GA-08): 칸 이름 · 칸 코드 · 차례 · 표 이름 · 조회 단추를 하나씩 바꿔 보고, 엉뚱한 칸을 읽지 않는지와 바뀐 것을 알아채는지 봄
//  앞부분(순수): 화면 일곱 가지 × 변형 서른 가지 — 고른 칸이 처음 그 칸(같은 값이 든 칸)이거나 '못 찾음'이어야 함
//  뒷부분(가짜 MIS): 없어진 칸 · 옆에 생긴 비슷한 칸 · 머리글이 옮겨 붙은 칸 · 단추 이름 · 숫자와 날짜의 꼴 · 화면 모양을 배운 것(parts.learn.prints)
// 사용: node order-src/test/gw/collect-screen.mjs [P B1 …]
import { load } from "./core/_gwc.mjs";
import { open, ALLMENU, G as G0 } from "./mock/world.mjs";
import { real, REAL } from "./mock/heads.mjs";
const G = load("00", "10", "30", "73"), W = await open(), ok = W.ok, test = W.test, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---------- P. 화면 모양 바꿔 보기 (순수) ----------
const NOW = { gross: real("gross"), orders: real("orders"), recv: real("recv", "dataGrid3"), xfer: real("xfer", "dataGrid1"), sets: real("sets"), hour: real("hour", "dg"), menu: real("menu") }; // 실제 화면의 칸 이름 그대로 (mock/heads.mjs, 칸 이름뿐)
const ID = { gross: "dg", orders: "dataGrid1", recv: "dataGrid3", xfer: "dataGrid1", sets: "tg", hour: "dg", menu: "dg" };
const at = (cs, f) => cs.findIndex((c) => c.field === f), name = (f, t) => (s) => { s.cols[at(s.cols, f)].title = t; }, code = (f, t) => (s) => { s.cols[at(s.cols, f)].field = t; }, drop = (f) => (s) => { s.cols.splice(at(s.cols, f), 1); };
const add = (f, x, t) => (s) => { s.cols.splice(at(s.cols, f), 0, { field: x, title: t, i: -1 }); }, move = (a, b) => (s) => { const i = at(s.cols, a), c = s.cols.splice(i, 1)[0]; s.cols.splice(at(s.cols, b) + (i <= at(s.cols, b) ? 1 : 0), 0, c); }; // add: 앞에 새 칸 · move: 그 칸 자리로
const swap = (a, b) => (s) => { const A = s.cols[at(s.cols, a)], B = s.cols[at(s.cols, b)], t = A.title; A.title = B.title; B.title = t; };
const both = (...fs) => (s) => fs.forEach((f) => f(s)), first = (f) => (s) => { s.cols.unshift(s.cols.splice(at(s.cols, f), 1)[0]); };
const ALT = [ // [종류, 무엇이 바뀌었나, 바꾸기]
  ["gross", "'Gross Sales(전년)' 칸이 앞에 새로 생김", add("gross_sales", "gross_prv", "Gross Sales(전년)")], ["gross", "'Gross Sales 누적' 칸이 앞에 새로 생김", add("gross_sales", "gross_acc", "Gross Sales 누적")], ["gross", "Gross 머리글이 '총매출액'으로", name("gross_sales", "총매출액")],
  ["gross", "Gross 칸이 없어짐", drop("gross_sales")], ["gross", "Gross 칸이 맨 뒤로", move("gross_sales", "dc_etc_amt")], ["gross", "Gross 칸 코드가 바뀜", code("gross_sales", "grs_amt")], ["gross", "Gross 와 Total 머리글이 서로 바뀜", swap("gross_sales", "total_sales")],
  ["gross", "같은 이름 칸이 하나 더", add("gross_sales", "am_x", "Gross Sales")], ["gross", "날짜 머리글이 '구분'으로", both(name("sales_dt", "구분"), code("sales_dt", "gb"))],
  ["orders", "'취소수량' 칸이 앞에 새로 생김", add("QT_ORDER", "QT_CNL", "취소수량")], ["orders", "주문수량 머리글이 '수량(발주)'로", name("QT_ORDER", "수량(발주)")], ["orders", "주문일자와 입고예정일 자리가 바뀜", move("DT_ORDER", "DT_GI")], ["orders", "품목코드 칸이 없어짐", drop("CD_ITEM")],
  ["orders", "표 이름이 바뀜", (s) => { s.id = "dataGrid9"; }], ["orders", "조회 단추가 '검색'으로", (s) => { s.btn = "검색"; }], ["orders", "주문수량이 없어지고 '입고수량'이 생김", both(name("QT_ORDER", "입고수량"), code("QT_ORDER", "QT_IN"))], ["orders", "거래처명 칸이 없어짐 (거래처 코드만 남음)", drop("NM_CUST")],
  ["recv", "'입고예정수량' 칸이 앞에 새로 생김", add("QT_ENTER", "QT_GI", "입고예정수량")], ["recv", "입고수량 칸이 없어짐 (주문수량만 남음)", both(add("QT_ENTER", "QT_ORDER", "주문수량"), drop("QT_ENTER"))], ["recv", "납품일자 칸이 없어짐 (발주일자·클레임일자만 남음)", drop("DT_SI")], ["recv", "입고수량과 품목단가 머리글이 서로 바뀜", swap("QT_ENTER", "UP_PRICE")], ["recv", "'클레임일자' 칸이 맨 앞으로", first("DT_CLAIM_CONF")],
  ["xfer", "발송수량과 발송금액 자리가 바뀜", move("FR_QTY", "FR_AMT")], ["xfer", "수신수량 머리글이 '인수수량'으로 (칸 코드는 그대로)", name("TO_QTY", "인수수량")], ["xfer", "수령일자 칸이 없어짐", drop("TO_DT")], ["xfer", "수신매장코드 칸 이름과 코드가 다 바뀜", both(name("TO_STORE", "인수점"), code("TO_STORE", "RCV"))],
  ["sets", "새 세트 칸이 생김", add("MTDB_CNT", "NEWSET_CNT", "수량")], ["sets", "세트 합계 칸이 없어짐", drop("TOT_CNT")], ["sets", "매장고객수 머리글이 '객수'로", name("CUST_CNT", "객수")],
  ["hour", "날짜 머리글이 '일자'로", name("SALES_DT", "일자")], ["hour", "시간 칸이 다섯 개 없어짐", (s) => { s.cols = s.cols.filter((c) => !/AM_1[1-5]/.test(c.field)); }],
  ["menu", "메뉴명(S) 칸이 없어짐", drop("nm_type4")], ["menu", "수량과 금액 자리가 바뀜", move("Inquiry_Qty", "Inquiry_Total")],
];
test("P", async () => {
  const look = (k, s) => { const p = k === "menu" ? { ok: true, use: {} } : G.pickCols(k, s.cols, s.last); return { ...p, h: G.shot(s.cols, s.id, s.btn).h, cols: G.shot(s.cols, s.id, s.btn).cols }; };
  const base = {}; Object.keys(NOW).forEach((k) => { const s = { cols: NOW[k].map((c) => ({ ...c })), id: ID[k], btn: "조회" }, b = look(k, s); base[k] = { ...b, last: Object.fromEntries(Object.entries(b.use).map(([r, c]) => [r, c.field])) }; });
  ok(Object.keys(NOW).every((k) => base[k].ok), "P 지금 화면 일곱 가지는 모두 읽힘", Object.keys(NOW).filter((k) => !base[k].ok));
  ok(Object.keys(NOW).every((k) => { const s = { cols: NOW[k].map((c) => ({ ...c, width: 120 + c.i, hidden: c.i === 2 })), id: ID[k], btn: " 조회 ", last: base[k].last }, b = look(k, s); return b.ok && b.h === base[k].h && Object.keys(b.use).every((r) => b.use[r].i === base[k].use[r].i); }), "P 칸 너비·숨김만 다른 지금 화면은 '바뀜'으로 안 봄 (헛경보 0)");
  let seen = 0; const wrong = [], miss = [];
  ALT.forEach(([k, t, f]) => {
    const s = { cols: NOW[k].map((c) => ({ ...c })), id: ID[k], btn: "조회", last: base[k].last }; f(s); const b = look(k, s), B = base[k];
    if (!b.ok || b.h !== B.h) seen++; else miss.push(t);
    // 엉뚱한 칸 = 처음과 다른 값이 든 칸을 골랐는데, 지난번에 쓴 칸 코드와 같다고 보는 것 (다르면 시트에 있던 값과 맞춰 보고 씀 → 아래 B3·B4)
    Object.keys(b.ok ? b.use : {}).forEach((r) => { if (B.use[r] && b.use[r].i !== B.use[r].i && b.use[r].field === B.last[r]) wrong.push(`${t}: ${r}`); if (B.use[r] && b.use[r].i !== B.use[r].i && b.use[r].field !== B.last[r]) s.moved = 1; });
    if (/서로 바뀜/.test(t) && !s.moved) wrong.push(t + " (옮겨 붙은 것을 모름)");
  });
  ok(ALT.length >= 30 && seen === ALT.length, `P 바뀐 화면 ${ALT.length}가지 가운데 ${seen}가지를 알아챔 (목표 95% 위)`, miss); ok(!wrong.length, "P 엉뚱한 칸을 고른 것 0", wrong);
  const stop = (k, t) => { const a = ALT.find((x) => x[0] === k && x[1].includes(t)), s = { cols: NOW[k].map((c) => ({ ...c })), id: ID[k], btn: "조회", last: base[k].last }; a[2](s); return look(k, s); };
  ok(!stop("gross", "없어짐").ok && !stop("recv", "입고수량 칸이 없어짐").ok && !stop("recv", "납품일자 칸이 없어짐").ok && !stop("orders", "'입고수량'이 생김").ok && !stop("sets", "합계 칸이 없어짐").ok && !stop("hour", "다섯 개").ok && !stop("xfer", "다 바뀜").ok, "P 꼭 있어야 할 칸이 없으면 비슷한 칸으로 대신하지 않고 멈춤");
  ok(!stop("orders", "거래처명").use.cust, "P 거래처명이 없어지면 업체 이름 칸만 비움 (거래처 코드를 이름으로 안 씀)");
  { const a = stop("gross", "전년"), t = G.printDiff({ cols: base.gross.cols }, { cols: a.cols }); ok(/새 칸 Gross Sales\(전년\)/.test(t) && !/없어진/.test(t), "P 무엇이 바뀌었는지 글로", t); }
});

// ---------- B. 가짜 MIS ----------
const ALL = { "today-menu.html": ALLMENU }, FAST = { test: { settle: 300, emptyWait: 1200, again: 400 } }, GR = { from: "2026-10-20", to: "2026-10-24", src: "auto" }, ACT = { "2026-10-20": 3432000, "2026-10-21": 3538000, "2026-10-22": 4089000, "2026-10-23": 10120000, "2026-10-24": 16366000 };
const GC = '{ field: "AM_GROSS", title: "Gross Sales" }', TC = '{ field: "AM_TOTAL", title: "Total Sales" }', act = (r) => Object.keys(ACT).map((d) => +((r.d.forecast || {})[d] || {}).act || 0), RIGHT = Object.values(ACT);
const seedG = (w) => { w.put("forecast", Object.fromEntries(Object.entries(ACT).map(([d, v]) => [d, { fc: "", act: d === "2026-10-24" ? "" : String(v) }]))); w.put("closeDay", { day: "2026-10-24", at: 5, gross: 1, ok: 1, use: { day: "DT_SALE", gross: "AM_GROSS" } }); };
const pc = (r, k) => (r.P[k] || {}).code || "", rowsAt = (d, k) => (d[k] || {}).rows || [];
test("B1", async () => { // 입고수량 칸이 없어진 입고현황
  const w = await W.world({ ...ALL, "recvreport.html": (s) => s.replace('{ field: "QT_IN", title: "입고수량" }, ', "") }, FAST), old = { at: 5, from: "2026-10-12", to: "2026-11-10", days: 9, all: 1 }, day = { at: 1, rows: [{ code: "340001970", name: "가지", qty: 2, unit: "PK" }] }; w.put("misRecvScan", old); w.put("misRecv.2026-11-09", day);
  const r = await w.run({ kind: "recv", from: "2026-10-14", to: "2026-11-13", src: "auto" });
  ok(r.st === "error" && pc(r, "recv") === "screen" && /화면 모양이 바뀜/.test(r.text) && /입고수량/.test(r.text) && /주문수량/.test(r.text), `B1 입고수량 칸이 없어지면 '화면이 바뀜'으로 멈추고 무엇이 없는지·후보를 적음 (${r.sec.toFixed(0)}초)`, r.text);
  ok(same(r.d["misRecv.2026-11-09"], day) && same(r.d.misRecvScan, old), "B1 주문수량을 입고로 적지 않음 · 도장 그대로", r.d["misRecv.2026-11-09"]); await w.close();
});
test("B2", async () => { // 앞에 비슷한 칸
  const w = await W.world({ ...ALL, "report.html": (s) => s.replace(GC, '{ field: "AM_PRV", title: "Gross Sales(전년)" }, ' + GC).replace("rows.push({ DT_SALE: d,", "rows.push({ AM_PRV: '2,900,000', DT_SALE: d,") }, FAST); seedG(w); const r = await w.run(GR);
  ok(r.st === "done" && same(act(r), RIGHT) && (r.P.gross.use || {}).gross === "AM_GROSS", `B2 'Gross Sales(전년)' 칸이 앞에 생겨도 제 칸을 읽음 (${r.sec.toFixed(0)}초)`, [r.text, act(r)]); await w.close();
});
test("B3", async () => { // Gross 와 Total 머리글이 서로 바뀜 / 칸 코드만 바뀜
  const swap = (s) => s.replace(GC, '{ field: "AM_GROSS", title: "Total Sales" }').replace(TC, '{ field: "AM_TOTAL", title: "Gross Sales" }'), sumT = (s) => s.replace('rows.push({ DT_SALE: "합 계", ', 'rows.push({ DT_SALE: "합 계", AM_TOTAL: (sum + 500000 * rows.length).toLocaleString(), ');
  const inj = { ...ALL, "report.html": (s) => sumT(swap(s)) }, w = await W.world(inj, FAST); seedG(w); const a = w.kv().forecast, r = await w.run(GR);
  ok(r.st === "error" && pc(r, "gross") === "screen" && /하나도 안 같아/.test(r.text) && same(r.d.forecast, a), `B3 머리글이 옆 칸으로 옮겨 붙으면 지난 날 값과 견줘 멈춤 (합계 줄은 맞음, ${r.sec.toFixed(0)}초)`, [r.text, act(r)]);
  inj["report.html"] = swap; const y = await w.run(GR); ok(y.st === "error" && pc(y, "gross") === "screen" && /맞춰 볼 합계 줄도 없어/.test(y.text) && same(y.d.forecast, a), "B3 옮겨 붙은 칸에 합계 줄 값도 없으면 멈춤", [y.text, act(y)]);
  inj["report.html"] = (s) => s.split("AM_GROSS").join("GRS_AMT"); const q = await w.run(GR);
  ok(q.st === "done" && same(act(q), RIGHT) && ((q.P.gross || {}).use || {}).gross === "GRS_AMT", "B3 칸 코드만 바뀌고 값이 지난 날과 같으면 그대로 읽음", [q.text, act(q)]); await w.close();
});
test("B4", async () => { // 입고수량 ↔ 주문수량 머리글
  const more = [["2026-11-03", "340011", 4, 2], ["2026-11-04", "340012", 6, 3], ["2026-11-05", "340013", 9, 8], ["2026-11-06", "340014", 5, 1]].map(([d, c, o, q]) => JSON.stringify([d, d, "2026-11-01", c, "지어낸 품목", "PK", o, q])).join(", ") + ", ", base = (s) => s.replace("var all = [", "var all = [" + more);
  const inj = { ...ALL, "recvreport.html": base }, w = await W.world(inj, FAST), J = { kind: "recv", from: "2026-10-14", to: "2026-11-13", src: "auto" }, r = await w.run(J), a = w.kv();
  ok(r.st === "done" && ((r.d.misRecvScan || {}).cols || {}).qty === "QT_IN" && (rowsAt(r.d, "misRecv.2026-11-03")[0] || {}).qty === 2, "B4 지금 화면: 받은 양과 쓴 칸을 도장에 남김", r.d.misRecvScan);
  inj["recvreport.html"] = (s) => base(s).replace('field: "QT_ORDER", title: "주문수량"', 'field: "QT_ORDER", title: "입고수량"').replace('field: "QT_IN", title: "입고수량"', 'field: "QT_IN", title: "주문수량"'); const q = await w.run(J);
  ok(q.st === "error" && pc(q, "recv") === "screen" && /머리글이 다른 칸에/.test(q.text) && Object.keys(a).filter((k) => /^misRecv/.test(k)).every((k) => same(a[k], q.d[k])), "B4 입고수량과 주문수량 머리글이 바뀌면 시트에 있던 줄과 견줘 멈춤", [q.text, q.d["misRecv.2026-11-03"]]); await w.close();
});
test("B5", async () => { // 일곱 화면을 두 번: 헛경보 0, 배운 모양 · 셋째는 바뀐 화면
  const inj = { ...ALL, "menureport.html": undefined, __alias: { "menureport.html": "menureport-newpos-002.html" } }; delete inj["menureport.html"]; const w = await W.world(inj, { ...FAST, srv: "new" });
  const A = (from, to) => ({ from, to, at: 1 }), J = { kind: "gross", from: "2026-10-20", to: "2026-10-24", src: "auto", also: { menu: { ...A("2026-11-18", "2026-11-19"), force: 1 }, sets: { ...A("2026-11-13", "2026-11-14"), force: 1 }, orders: A("2026-10-28", "2026-11-11"), recv: A("2026-10-14", "2026-11-13"), xfer: A("2026-10-17", "2026-11-16"), hour: { to: "2026-11-13", at: 1 } } };
  const r = await w.run(J), K = ["gross", "menu", "sets", "orders", "recv", "xfer", "hour"], pr = (x) => K.map((k) => (((x.P[k] || {}).learn || {}).prints || {})[k] || {});
  ok(r.st === "done" && K.every((k) => (r.P[k] || {}).status === "done"), `B5 지금 화면 일곱 가지가 한 창에서 모두 읽힘 (${r.sec.toFixed(0)}초)`, Object.fromEntries(K.map((k) => [k, (r.P[k] || {}).text])));
  ok(pr(r).every((p) => p.h && p.cols.length > 5 && /^#표=표 ./.test(p.cols[0]) && /^#단추=단추 조\s?회$/.test(p.cols[1])), "B5 처음 본 화면은 모양을 다 실어 보냄 (표·단추·칸)", pr(r).map((p) => (p.cols || []).slice(0, 4)));
  const q = await w.run(J); ok(q.st === "done" && pr(q).every((p, i) => p.h === pr(r)[i].h && !p.cols), "B5 같은 화면이면 지문만 (헛경보 0)", pr(q));
  inj["orderreport.html"] = (s) => s.replace('{ field: "ORD_QTY", title: "주문수량" }', '{ field: "CNL_QTY", title: "취소수량" }, { field: "ORD_QTY", title: "주문수량" }'); const x = await w.run({ kind: "orders", from: "2026-10-28", to: "2026-11-11", src: "auto" }), p = (((x.P.orders || {}).learn || {}).prints || {}).orders || {};
  ok(x.st === "done" && p.h !== pr(r)[3].h && (p.cols || []).includes("CNL_QTY=취소수량") && x.P.orders.use.qty === "ORD_QTY" && /새 칸 취소수량/.test(G0.printDiff(pr(r)[3], p)), "B5 새 칸이 생기면 바뀐 모양을 실어 보내고 제 칸을 읽음", [x.text, p]); await w.close();
});
test("B6", async () => { // 조회 단추가 없어짐
  const w = await W.world({ ...ALL, "orderreport.html": (s) => s.replace('<span class="l-btn-text">조회</span>', '<span class="l-btn-text">검색</span>') }, FAST), r = await w.run({ kind: "orders", from: "2026-10-28", to: "2026-11-11", src: "auto" });
  ok(r.st === "error" && pc(r, "orders") === "screen" && /조회 버튼을 못 찾았어요/.test(r.text) && !r.d.misOrderScan, `B6 조회 단추가 바뀌면 다른 단추를 누르지 않고 멈춤 (${r.sec.toFixed(0)}초)`, r.text); await w.close();
});
test("B7", async () => { // 숫자와 날짜의 꼴 (GWC.num · GWC.day)
  const rows = [["2026/11/09", "340021", "(3)"], ["20261110", "340022", "1,200 EA"], ["2026년 11월 11일", "340023", "△2"], ["26-11-12", "340024", "4개"], ["2026.11.12 00:00:00", "340025", "2.5"], ["2026-11-12", "340026", "12%"]];
  const w = await W.world({ ...ALL, "recvreport.html": (s) => s.replace(/var all = \[[\s\S]*?\]\];/, "var all = " + JSON.stringify(rows.map(([d, c, q]) => [d, d, "2026-11-01", c, "지어낸 품목", "EA", 1, q])) + ";").replace("return r[0] >= s && r[0] <= e;", "return true;").replace("(r[7] * 5800)", "(5800)") }, FAST), r = await w.run({ kind: "recv", from: "2026-11-05", to: "2026-11-13", src: "auto" });
  const q = (d, c) => ((((r.d["misRecv." + d] || {}).rows || []).find((x) => x.code === c)) || {}).qty; ok(r.st === "done" && q("2026-11-09", "340021") === -3 && q("2026-11-10", "340022") === 1200 && q("2026-11-11", "340023") === -2 && q("2026-11-12", "340024") === 4 && q("2026-11-12", "340025") === 2.5, `B7 괄호·△ 음수, 쉼표·단위가 붙은 수, 여러 날짜 꼴 (${r.sec.toFixed(0)}초)`, [r.text, rows.map(([, c]) => ["09", "10", "11", "12"].map((d) => q("2026-11-" + d, c)).find((x) => x != null))]);
  ok(q("2026-11-12", "340026") === undefined && /못 읽은 1줄/.test(r.text), "B7 '12%'는 수량이 아니라 못 읽은 줄로 알림", r.text); await w.close();
});
test("B8", async () => { // 실제 화면의 칸 이름·표 이름 그대로 (입고현황은 요약 표 둘이 먼저 채워짐)
  const inj = { ...ALL, ...REAL, __alias: { "menureport.html": "menureport-newpos-002.html" } }, w = await W.world(inj, FAST), A = (from, to) => ({ from, to, at: 1 });
  const r = await w.run({ ...GR, also: { menu: A("2026-11-18", "2026-11-18"), sets: A("2026-11-14", "2026-11-14"), orders: A("2026-10-28", "2026-11-11"), recv: A("2026-10-14", "2026-11-13"), xfer: A("2026-10-17", "2026-11-16"), hour: { to: "2026-11-13", at: 1 } } }), d = r.d, K = ["gross", "menu", "sets", "orders", "recv", "xfer", "hour"];
  ok(r.st === "done" && K.every((k) => (r.P[k] || {}).status === "done") && same(act(r), RIGHT) && Object.keys(ACT).every((x) => +d.forecast[x].total === Math.round(ACT[x] * 0.93) && +d.forecast[x].net === Math.round(ACT[x] * 0.85)), `B8 실제 칸 이름의 일곱 화면이 모두 읽힘 (${r.sec.toFixed(0)}초)`, Object.fromEntries(K.map((k) => [k, (r.P[k] || {}).text])));
  ok(same(rowsAt(d, "misOrder.2026-11-07")[0], { code: "340001970", name: "가지", qty: 2, unit: "PK", deliv: "2026-11-09", v: "지어낸상사" }), "B8 주문현황: 업체 이름(거래처명)까지 남김 — '거래처'(코드) 칸이 같이 있어도", rowsAt(d, "misOrder.2026-11-07"));
  ok(rowsAt(d, "misRecv.2026-11-09").length === 2 && rowsAt(d, "misRecv.2026-11-09")[1].qty === 10 && rowsAt(d, "misRecv.2026-11-12").some((x) => x.qty === -1 && x.ret === 1), "B8 입고현황: 요약 표가 아니라 품목 표에서 받은 양을 읽음", d["misRecv.2026-11-09"]);
  ok(rowsAt(d, "misXfer.2026-11-15").length === 2 && (rowsAt(d, "misXfer.2026-11-06")[0] || {}).qty === -1, "B8 매장간재고이동: 받음 +, 보냄 −", d["misXfer.2026-11-15"]); await w.close();
});
await W.done("화면이 바뀌었을 때");
