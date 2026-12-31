// GW 공통 규칙 · 수집 스크립트의 판단(73_collect.js) 시험: 칸 고르기 · 합계 줄 · 매장 줄 · 똑같은 줄 · 알림 글 · 날마다 쓸지 말지. 자료는 모두 지어낸 것
import { load, ok, eq, done, at } from "./_gwc.mjs";
import { HEADS, colsOf, real } from "../mock/heads.mjs";
const G = load("00", "10", "30", "73"), C = (...a) => a.map((s) => { const i = s.indexOf("="); return { field: s.slice(0, i), title: s.slice(i + 1) }; });

// ---------- 칸 고르기 (GA-08): 이름이 비슷한 첫 칸이 아니라 머리글 전체가 같은 칸 ----------
const NOW = C("DT_SALE=일자", "AM_NET=Net Sales", "AM_GROSS=Gross Sales", "AM_TOTAL=Total Sales", "RT_X=전년대비");
const pk = (cols, last, k) => { const p = G.pickCols(k || "gross", cols, last); return p.ok ? p.use.gross ? p.use.gross.field : "ok" : "✗"; };
eq("지금 화면의 Gross 칸", pk(NOW), "AM_GROSS");
eq("Total·순매출 칸도 제 이름으로", (({ use: u }) => [u.day.field, u.total.field, u.net.field])(G.pickCols("gross", NOW)), ["DT_SALE", "AM_TOTAL", "AM_NET"]);
eq("앞에 'Gross Sales(전년)'이 새로 생겨도 제 칸", pk(C("DT_SALE=일자", "AM_PRV=Gross Sales(전년)", "AM_GROSS=Gross Sales")), "AM_GROSS");
eq("'전년 Gross Sales'만 있으면 안 고름", pk(C("DT_SALE=일자", "AM_PRV=전년 Gross Sales", "AM_NET=Net Sales")), "✗");
eq("'Gross 비율(%)' 칸은 금액이 아님", pk(C("DT_SALE=일자", "AM_G=Gross 비율(%)")), "✗");
eq("같은 이름 칸이 둘이면 안 고름", pk(C("DT_SALE=일자", "AM_A=Gross Sales", "AM_B=Gross Sales")), "✗");
eq("둘이어도 지난번에 쓴 칸이 그 안에 있으면 그것", pk(C("DT_SALE=일자", "AM_A=Gross Sales", "AM_B=Gross Sales"), { gross: "AM_B" }), "AM_B");
eq("지난번 칸이 그 안에 없으면 안 고름", pk(C("DT_SALE=일자", "AM_A=Gross Sales", "AM_B=Gross Sales"), { gross: "AM_Z" }), "✗");
eq("머리글이 비어 있고 칸 코드만 있어도 하나면 고름", pk(C("DT_SALE=", "AM_GROSS=")), "AM_GROSS");
eq("머리글에 꾸밈 글자(HTML·줄바꿈)가 있어도", pk(C("DT_SALE=<b>일자</b>", "AM_G=<span>Gross<br> Sales</span>")), "AM_G");
{ const p = G.pickCols("gross", C("DT_SALE=일자", "AM_A=Gross Sales", "AM_B=Gross Sales", "AM_NET=Net Sales")); ok("못 고르면 후보와 머리글을 글로 남김", !p.ok && /Gross 칸을 못 찾았어요/.test(p.why) && /후보: Gross Sales, Gross Sales/.test(p.why) && /Net Sales/.test(p.why), p.why); }
{ const p = G.pickCols("gross", C("AM_GROSS=Gross Sales", "AM_NET=Net Sales")); ok("날짜 칸이 없으면 '날짜'가 없다고", !p.ok && p.miss.join() === "날짜", p.miss); }
{ const p = G.pickCols("gross", NOW); eq("무엇으로 골랐나", [p.how.gross, G.pickCols("gross", C("DT_SALE=일자", "AM_GROSS=G")).how.gross], ["t", "f"]); }
// 주문·입고·이동·세트·시간대별
const ORD = C("DT_ORDER=주문일자", "DT_GI=입고예정일", "CD_ITEM=품목코드", "NM_ITEM=품목명", "NM_UNIT=단위", "QT_ORDER=주문수량", "UM=단가", "NM_CUST=거래처명"), REC = C("DT_SI=입고일자", "CD_ITEM=품목코드", "NM_ITEM=품목명", "NM_UNIT=단위", "QT_ORDER=주문수량", "QT_ENTER=입고수량", "DT_CLM=클레임일자");
eq("주문현황 칸", (({ ok: o, use: u }) => [o, u.code.field, u.qty.field, u.od.field, u.dd.field, u.unit.field, u.cust.field])(G.pickCols("orders", ORD)), [true, "CD_ITEM", "QT_ORDER", "DT_ORDER", "DT_GI", "NM_UNIT", "NM_CUST"]);
eq("입고현황은 주문수량이 아니라 입고수량, 클레임일자가 아니라 입고일자", (({ ok: o, use: u }) => [o, u.qty.field, u.dt.field])(G.pickCols("recv", REC)), [true, "QT_ENTER", "DT_SI"]);
ok("입고수량 칸이 없어지면 주문수량으로 대신하지 않음", !G.pickCols("recv", REC.filter((c) => c.field !== "QT_ENTER")).ok);
ok("주문·입고 어느 날짜도 없으면 못 읽음", !G.pickCols("orders", ORD.filter((c) => !/^DT_/.test(c.field))).ok);
ok("입고예정일만 있으면 읽되 주문일 칸은 없다고", (({ ok: o, use: u }) => o && !u.od && !!u.dd)(G.pickCols("orders", ORD.filter((c) => c.field !== "DT_ORDER"))));
const XF = C("CD_ITEM=발송품목코드", "FR_STORE=발송매장코드", "FR_QTY=발송수량", "FR_DT=발송일", "TO_STORE=수신매장코드", "TO_QTY=수령수량", "TO_DT=수령일자", "NM_ITEM=품목명"); ok("재고이동 칸", G.pickCols("xfer", XF).ok); ok("재고이동: 수령일자가 없으면 못 읽음", !G.pickCols("xfer", XF.filter((c) => c.field !== "TO_DT")).ok);
const ST = C("CD_STORE=매장코드", "CUST_CNT=매장고객수", "TOT_CNT=수량", "ROMANTIC_CNT=수량"); ok("세트 칸", G.pickCols("sets", ST).ok); ok("세트 수량 칸이 하나도 없으면 못 읽음", !G.pickCols("sets", ST.slice(0, 3)).ok);
const HR = C("SALE_DT=기간", ...["11", "12", "13", "14", "15", "16", "17", "18", "19", "20", "21", "22", "23"].map((h) => `AM_${h}=${h}시`)); ok("시간대별 칸", G.pickCols("hour", HR).ok); ok("시간 칸이 모자라면 못 읽음", !G.pickCols("hour", HR.slice(0, 6)).ok);

// 실제 화면 일곱 가지의 칸 이름 그대로 (mock/heads.mjs · 12/31 화면 기록) → 읽을 칸이 하나도 안 빠지고 제 칸인지
const useR = (k, id) => { const p = G.pickCols(k, real(k, id)); return p.ok ? Object.fromEntries(Object.entries(p.use).map(([r, c]) => [r, c.field])) : p.why; }, REAL = {
  gross: ["dg", { day: "sales_dt", gross: "gross_sales", total: "total_sales", net: "net_sales" }], hour: ["dg", { day: "SALES_DT", gub: "NM_GUBUN" }],
  orders: ["dataGrid1", { code: "CD_ITEM", qty: "QT_ORDER", od: "DT_ORDER", dd: "DT_GI", name: "NM_ITEM", unit: "NM_UNIT", cust: "NM_CUST" }], recv: ["dataGrid3", { code: "CD_ITEM", qty: "QT_ENTER", dt: "DT_SI", name: "NM_ITEM", unit: "NM_UNIT" }],
  xfer: ["dataGrid1", { code: "FR_ITEM_CODE", sFrom: "FR_STORE", sQty: "FR_QTY", sDt: "FR_DT", rTo: "TO_STORE", rQty: "TO_QTY", rDt: "TO_DT", name: "FR_ITEM_NM" }], sets: ["tg", { store: "CD_STORE", tot: "TOT_CNT", cust: "CUST_CNT" }],
};
Object.keys(REAL).forEach((k) => eq(`실제 화면 ${k} 칸`, useR(k, REAL[k][0]), REAL[k][1]));
ok("같은 화면의 다른 표(요약 표)는 안 고름", !G.pickCols("recv", real("recv", "dataGrid1")).ok && !G.pickCols("recv", real("recv", "dataGrid2")).ok && !G.pickCols("xfer", real("xfer", "dataGrid2")).ok && !G.pickCols("hour", real("hour", "tg")).ok);
ok("화면마다 제 표 하나만 맞음", Object.keys(REAL).every((k) => Object.keys(HEADS).every((h) => HEADS[h].every(([id, s]) => (h === k && id === REAL[k][0]) === G.pickCols(k, colsOf(s)).ok))));
ok("거래처명 칸이 없으면 거래처(코드)를 업체 이름으로 쓰지 않음", !G.pickCols("orders", real("orders").filter((c) => c.field !== "NM_CUST")).use.cust);

// ---------- 화면 지문 (UP-23): 표 이름 · 조회 단추 · 칸 코드·머리글과 그 차례 ----------
{ const s = G.shot(NOW, "dataGrid1", "조회"), h = (cols, id, btn) => G.shot(cols || NOW, id || "dataGrid1", btn || "조회").h;
  ok("지문과 칸 목록", !!s.h && s.cols.length === NOW.length + 2 && s.cols[0] === "#표=표 dataGrid1" && s.cols[1] === "#단추=단추 조회" && s.cols[2] === "DT_SALE=일자", s);
  eq("너비·꾸밈 글자·단추 옆 빈칸은 안 봄", h(NOW.map((c) => ({ ...c, width: 90, title: `<b>${c.title}</b>` })), "dataGrid1", " 조회\n"), s.h);
  ok("차례 · 이름 · 칸 코드 · 없어진 칸 · 새 칸 · 표 이름 · 단추 가운데 하나만 바뀌어도 다름", [h([NOW[1], NOW[0], ...NOW.slice(2)]), h(NOW.map((c, i) => (i === 2 ? { ...c, title: "총매출" } : c))), h(NOW.map((c, i) => (i === 2 ? { ...c, field: "GRS" } : c))), h(NOW.slice(1)), h(NOW.concat(C("X=새 칸"))), h(NOW, "tg"), h(NOW, "", "검색")].every((x) => x !== s.h)); }

// ---------- 합계 줄 ----------
const D = (d, g) => ({ dt: d, g }), val = (r) => { const v = G.num(r.g); return v.ok ? v.v : NaN; }, isD = (r) => /^\d{4}/.test(r.dt);
eq("합계 줄과 같음", G.sumCheck([D("2026-11-01", 100000), D("2026-11-02", 200000), D("합계", 300000)], [], val, isD), { ok: true, table: 300000, rows: 300000 });
eq("합계 줄과 다름(한 줄이 빠짐)", G.sumCheck([D("2026-11-01", 100000), D("합 계", 300000)], [], val, isD).ok, false);
eq("합계 줄이 없으면 모름", G.sumCheck([D("2026-11-01", 100000)], [], val, isD), null);
eq("바닥 줄(footer)도 합계로 봄", G.sumCheck([D("2026-11-01", 100000)], [{ dt: "", g: "100,000" }], val, isD).ok, true);
eq("평균 줄이 같이 있으면 큰 쪽이 합계", G.sumCheck([D("2026-11-01", 100000), D("2026-11-02", 200000)], [{ g: 150000 }, { g: 300000 }], val, isD).ok, true);
ok("소계는 합계 줄이 아님", !G.grandRow({ a: "소계", b: 1 }) && G.grandRow({ a: "Total", b: 1 }) && !G.grandRow({ a: "Total Sales 안내", b: 1 }));

// ---------- 이 매장 줄 ----------
const R = (s, n) => ({ CD_STORE: s, n });
eq("다른 매장 줄은 뺌", G.storeRows([R("1345090", 1), R("1300001", 2), R("", 9)], "1345090"), { rows: [R("1345090", 1), R("", 9)], other: 1, mine: 1, f: "CD_STORE" });
eq("앞에 0이 붙은 코드도 우리 것", G.storeRows([R("01345090", 1)], "1345090").mine, 1);
eq("매장 칸이 코드가 아니라 이름이면 못 가림(그대로 둠)", G.storeRows([R("수원점", 1), R("다른점", 2)], "1345090"), { rows: [R("수원점", 1), R("다른점", 2)], other: 0, mine: 0, f: "" });
eq("매장 칸이 없으면 그대로", G.storeRows([{ n: 1 }], "1345090").other, 0);
eq("다른 매장 줄만", (({ mine, other }) => [mine, other])(G.storeRows([R("1300001", 1), R("1300002", 1)], "1345090")), [0, 2]);

// ---------- 똑같은 줄 ----------
const same = [{ c: "A", q: 1, no: 1 }, { c: "A", q: 1, no: 1 }, { c: "A", q: 1, no: 2 }];
eq("모든 칸이 같은 줄만 한 번으로 (줄 번호가 다르면 다른 줄)", G.sameRows(same), { rows: [same[0], same[2]], dup: 1 });
eq("근거가 있으면 두 줄 그대로", G.sameRows(same, () => true).dup, 0);

// ---------- 화면이 띄운 글 · 로그인 화면 ----------
eq("알림 글의 종류", ["조회된 데이터가 없습니다.", "검색 결과가 없습니다", "세션이 만료되었습니다. 다시 로그인하세요", "오류가 발생하였습니다. 관리자에게 문의", "저장하시겠습니까?"].map(G.noticeOf), ["none", "none", "login", "error", ""]);
ok("로그인 화면이 대신 온 답", G.loginHtml('<html><form><input name="id"><input type="password" name="pw"></form></html>') && G.loginHtml("<html><title>로그인 페이지</title></html>"));
ok("자료 답(JSON)은 로그인 화면이 아님", !G.loginHtml('{"rows":[{"nm":"로그인 없음"}]}') && !G.loginHtml(""));

// ---------- 값이 굳는 때 ----------
const D0 = "2026-11-10", nx = "2026-11-11";
eq("Gross 는 다음 날 05시 뒤", [G.nightDays("gross", [D0], at(D0, "21:12")), G.nightDays("gross", [D0], at(nx, "04:00")), G.nightDays("gross", [D0], at(nx, "05:30"))], [[D0], [D0], []]);
eq("주문은 그날 마감(14:33) 뒤", [G.nightDays("orders", [D0], at(D0, "14:10")), G.nightDays("orders", [D0], at(D0, "14:40"))], [[D0], []]);
eq("입고는 다음 날 0시 뒤", [G.nightDays("recv", [D0], at(D0, "23:00")), G.nightDays("recv", [D0], at(nx, "00:10"))], [[D0], []]);

// ---------- 날마다 쓸지 말지 (UP-08 · GA-14) ----------
const rw = (n, m) => Array.from({ length: n }, (_, i) => ({ code: "3400" + (100 + i), qty: (i % 5) + 1 + (m || 0) })), F = ["code", "qty"], late = at("2026-11-12", "10:00");
const plan = (prev, by, o) => G.dayPlan({ kind: "orders", days: [D0], prev: prev ? { [D0]: prev } : {}, by: by ? { [D0]: by } : {}, f: F, now: late, ...o });
eq("처음 보는 날은 씀", plan(null, rw(10)).write, [D0]);
eq("같은 값이면 안 씀(아침마다 다시 쓰던 것)", (({ write, same }) => [write, same])(plan({ at: at(nx, "09:00"), rows: rw(10) }, rw(10))), [[], [D0]]);
eq("값은 같아도 마감 앞에 읽은 것이면 읽은 시각을 고치려고 씀", plan({ at: at(D0, "13:00"), rows: rw(10) }, rw(10)).write, [D0]);
{ const p = plan({ at: at(nx, "09:00"), rows: rw(10) }, rw(4)); ok("줄이 10 → 4 로 줄면 그대로 두고 지문을 남김", !p.write.length && !!p.hold[D0] && p.lost === 6 && /10줄 가운데 6줄/.test(p.why[D0]), p);
  eq("다음에 또 같은 4줄이면 받아들임", plan({ at: 1, rows: rw(10) }, rw(4), { cells: { [D0]: { hold: p.hold[D0] } } }).write, [D0]);
  ok("다음에 다른 줄(3줄)이면 또 기다림", !!plan({ at: 1, rows: rw(10) }, rw(3), { cells: { [D0]: { hold: p.hold[D0] } } }).hold[D0]);
  eq("같은 창에서 한 번 더 읽어 같았으면(sure) 바로", plan({ at: 1, rows: rw(10) }, rw(4), { sure: 1 }).write, [D0]); }
ok("있던 날이 0줄로 오면 기다림", !!plan({ at: 1, rows: rw(2) }, null).hold[D0]);
eq("원래 0줄이던 날이 또 0줄이면 그대로", plan({ at: at(nx, "09:00"), rows: [] }, null).same, [D0]);
eq("한두 줄 빠지거나 수량이 바뀐 것은 정상(취소·고침) → 씀", [plan({ at: 1, rows: rw(10) }, rw(9)).write, plan({ at: 1, rows: rw(10) }, rw(10, 1)).write], [[D0], [D0]]);
// 자료끼리 맞춰 볼 재료
{ const h = G.histOf(["2026-11-01", "2026-11-02", "2026-11-03"], { "2026-11-01": { act: "5,000,000", total: "4100000", net: "3700000", fc: "4800000" } }, { "2026-11-01": { rows: [{ c: "a", m: "x", q: 3 }, { c: "a", m: "y", q: 4 }] } }, { "2026-11-01": { cust: 120 }, "2026-11-03": { cust: null, rows: [] } });
  eq("날마다의 재료", [Object.keys(h), h["2026-11-01"].gross, h["2026-11-01"].menuQ, h["2026-11-01"].menuN, h["2026-11-01"].cust, !!h["2026-11-01"].msig], [["2026-11-01"], 5000000, 7, 2, 120, true]); }
eq("어느 자료 쪽 문제인가", ["gc", "qc", "gq", "menuN", "tg", "gross", "over"].map((k) => G.oddKind({ k, say: "" })).concat(G.oddKind({ k: "same", say: "메뉴 판매가 12/1과 똑같음" }), G.oddKind({ k: "same", say: "Gross가 12/1과 똑같음" })), ["sets", "menu", "menu", "menu", "gross", "gross", "gross", "menu", "gross"]);

// ---------- 입고 ↔ 주문 (UP-03) ----------
{ let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), days = G.days("2026-09-01", "2026-10-30"), O = {}, R = {}, row = (code, qty, deliv) => ({ code: "34" + code, name: "지어낸 품목", qty, ...(deliv ? { deliv } : {}) });
  days.forEach((d) => { O[d] = O[d] || []; R[d] = R[d] || []; }); // 지어낸 60일: 날마다 20~60품목을 1~4일 뒤로 주문, 열흘에 한 번쯤 한 품목이 안 옴, 이레에 하루는 주문 없음
  days.forEach((d, i) => { if (i % 7 === 6) return; const n = 20 + Math.floor(rnd() * 40), to = G.addDay(d, 1 + Math.floor(rnd() * 4)); for (let k = 0; k < n; k++) { const c = 100 + Math.floor(rnd() * 300); O[d].push(row(c, 1 + k % 5, to)); if (R[to] && !(k === 0 && i % 10 === 3)) R[to].push(row(c, 1 + k % 5)); } });
  const ds = days.slice(5), full = ds.filter((d) => R[d].length), clone = (o) => ({ ...o }), hitR = (d, rows) => !!G.recvOdd([d], O, { ...R, [d]: rows })[d];
  eq("지어낸 60일의 멀쩡한 날은 표시 없음", G.recvOdd(ds, O, R), {});
  const cut = [["절반만 옴", (r) => r.slice(0, r.length >> 1)], ["0줄", () => []], ["앞 날 줄이 들어옴", (r, d) => R[G.addDay(d, -1)]], ["뒤쪽 셋이 잘림", (r) => r.slice(0, Math.floor(r.length * 0.7))]], all = cut.flatMap(([t, f]) => full.map((d) => [t, d, hitR(d, f(R[d], d))])), miss = all.filter((x) => !x[2]);
  ok(`입고가 덜 읽힌 날을 잡음 (${all.length - miss.length}/${all.length})`, miss.length / all.length < 0.05, miss.slice(0, 5));
  const od = full.filter((d) => { const P = clone(O); Object.keys(P).forEach((o) => { if (P[o].some((r) => r.deliv === d)) P[o] = P[o].slice(0, P[o].length >> 1); }); return !!G.recvOdd([d], P, R)[d]; }); ok(`주문이 덜 읽혀도 잡음 (${od.length}/${full.length})`, od.length / full.length > 0.95);
  const lost = clone(O); delete lost[G.addDay(full[9], -1)]; ok("앞 나흘 주문을 다 안 읽었으면 '주문에 없는 입고'는 안 따짐", !((G.recvOdd([full[9]], { ...lost, [G.addDay(full[9], -2)]: [], [G.addDay(full[9], -3)]: [], [G.addDay(full[9], -4)]: [] }, R)[full[9]] || []).some((t) => /주문현황에 없음/.test(t))));
  ok("한두 품목이 안 온 날(품절)과 반품만 있는 날은 표시 없음", !hitR(full[3], R[full[3]].slice(2)) && !G.recvOdd(["2026-10-05"], { "2026-10-01": [], "2026-10-02": [], "2026-10-03": [], "2026-10-04": [] }, { "2026-10-05": [1, 2, 3, 4].map((c) => row(c, -1)) })["2026-10-05"]); }
done("수집 판단 규칙(73)");
