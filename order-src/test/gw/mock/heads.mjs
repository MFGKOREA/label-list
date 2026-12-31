// 실제 MIS 화면 일곱 가지의 표 이름과 칸(칸 코드=머리글). 12/31 아침에 막힌 화면이 시트(salesDiag)에 남긴 기록에서 옮김 — 칸 이름뿐이고 매장 자료는 없음
//  가짜 화면(mock/*.html)은 만들 때 칸 이름을 짐작한 것이 많아, 칸 고르기는 이 목록으로도 봄 (12/31: 거래처(코드)와 거래처명이 나란히 있는 주문현황에서 업체 이름을 놓치던 것을 이 목록으로 찾음)
export const HEADS = {
 "gross": [
  ["dg", "sales_dt=일자|cd_store=코드|nm_store=매장|cust_cnt=고객수|entree_cnt=entree|appetizer_cnt=appetizer|ppa=Net객단가|dc_ppa=Total 객단가|seat_b=테이블수|seat_c=좌석수|turnover_rate=회전율|table_size=테이블사이즈|bill_tot=전체빌수|bill_size=빌사이즈|DELIVERY_AMT=배달매출|DELIVERY_CNT=배달건수|lunch_amt=런치매출|lunch_cust=런치고객수|lunch_bill=런치 빌수|swing_amt=스윙매출|swing_cust=스윙고객수|swing_bill=스윙 빌수|dinner_amt=디너매출|dinner_cust=디너고객수|dinner_bill=디너 빌수|gross_sales=Gross Sales|net_sales=Net Sales|rebate=Rebate|total_sales=Total Sales|total_ab_sales=Total 전년대비|discount_sum=할인계|discount_rate=할인율계|dc_pp_coupon_amt=P식사권|dc_pp_dc_amt=P할인권|dc_mkt_coupon_amt=식사권|dc_reward_coupon_amt=리워드|DC_CRM_COUPON_AMT=M클럽쿠폰|dc_telecom_amt=통신사|dc_etc_amt=기타"]
 ],
 "hour": [
  ["tg", "NM_STORE=매장|NM_GUBUN=구분|AM_TOT=합계|AM_11=~11시|AM_12=12시|AM_13=13시|AM_14=14시|AM_15=15시|AM_TOT_L=소계|AM_16=16시|AM_17=17시|AM_TOT_S=소계|AM_18=18시|AM_19=19시|AM_20=20시|AM_21=21시|AM_22=22시|AM_23=23시|AM_24=24시|AM_TOT_D=소계"],
  ["dg", "CD_STORE=매장코드|NM_STORE_EX=매장|SALES_DT=기간|NM_GUBUN=구분|AM_TOT=합계|AM_11=~11시|AM_12=12시|AM_13=13시|AM_14=14시|AM_15=15시|AM_TOT_L=소계|AM_16=16시|AM_17=17시|AM_TOT_S=소계|AM_18=18시|AM_19=19시|AM_20=20시|AM_21=21시|AM_22=22시|AM_23=23시|AM_24=24시|AM_TOT_D=소계"]
 ],
 "orders": [
  ["dataGrid1", "CD_STORE=매장코드|NM_STORE=매장명|CD_CUST=거래처|NM_CUST=거래처명|TP_ORDER=주문타입|DT_ORDER=주문일자|DT_GI=입고예정일|CD_ITEM=품목코드|NM_ITEM=품목명칭|TX_SPEC=규격|NM_UNIT=단위|UP_PRICE=단가|QT_ORDER=주문수량|AM_GONG=공급가|AM_VAT=부가세|AM_TOT=합계|NM_USER=주문자|DT_INSDATE=주문시각"]
 ],
 "recv": [
  ["dataGrid1", "DT_SI=입고일자|NM_CUST=거래처|NM_STORE=매장|AM_TOT=합계"],
  ["dataGrid2", "NM_CUST=거래처|NM_STORE=매장|DT_SI=입고일자|AM_TOT=합계"],
  ["dataGrid3", "CD_ITEM=품목코드|NM_ITEM=품목명|TX_SPEC=규격|CD_CUST=거래처코드|NM_CUST=거래처명|CD_STORE=매장코드|NM_STORE=매장명|DT_ORDER=발주일자|DT_SI=납품일자|DT_CLAIM_CONF=클레임일자|OP_ENTER_GUBUN=입고구분|TP_ORDER=주문타입|NM_LCODE=대분류|NM_MCODE=중분류|NM_SCODE=소분류|QT_ENTER=입고수량|NM_UNIT=품목단위|UP_PRICE=품목단가|AM_GONG=공급가|AM_VAT=부가세|AM_TOT=금액합계"]
 ],
 "xfer": [
  ["dataGrid1", "RN=No.|SEQ=SEQ|CD_HOLDCP=법인코드|CD_CORP=회사코드|FR_STORE=발송매장코드|TO_STORE=수신매장코드|DRINK_YN=주류여부|MOVE_STATE_NM=진행상태|FR_STORE_NM=등록매장|FR_ITEM_CODE=품목코드|FR_ITEM_NM=품목명|FR_QTY=발송수량|FR_AMT=발송금액|FR_DT=발송일|FR_USER_NM=등록자|TO_STORE_NM=수신매장|TO_QTY=수신수량|TO_DT=수령일자|TO_USER_NM=수신자|CHK=체크"],
  ["dataGrid2", "CD_STORE=발송매장코드|FR_STORE_NM=발송매장명|TO_STORE=수신매장코드|TO_STORE_NM=수신매장명|FR_DT=이동일자|CD_ITEM=품목코드|NM_ITEM=품목명|FR_QTY=수량|TX_REASON=사유"]
 ],
 "menu": [
  ["dg", "nm_type1=대분류|nm_type2=중분류|nm_type3=소분류|cd_menu=메뉴코드|nm_type4=메뉴명(S)|Inquiry_Qty=수량|Inquiry_Total=금액|Inquiry_ShareRate=점유율|PreMonth_Qty=수량|PreMonth_Total=금액|PreMonth_ShareRate=점유율|PreYear_Qty=수량|PreYear_Total=금액|PreYear_ShareRate=점유율"]
 ],
 "sets": [
  ["tg", "CD_STORE=매장코드|NM_STORE=매장명|GROSS_SALES=Gross Sales|TOTAL_SALES=Total Sales|RESTAURANT_SALES=RESTAURANT Sales|DELIVERY_SALES=DELIVERY Sales|CUST_CNT=매장고객수|TOTAL_PPA=TOTAL PPA|TOT_CNT=수량|TOT_AMT=금액|TOT_PER=%|ROANDPRE_CNT=수량|ROANDPRE_AMT=금액|ROANDPRE_PER=%|ROMANTIC_CNT=수량|ROMANTIC_AMT=금액|ROMANTIC_PER=%|ROMANTIC_SL_CNT=수량|ROMANTIC_SL_AMT=금액|ROMANTIC_SL_PER=%|PREMIUM_CNT=수량|PREMIUM_AMT=금액|PREMIUM_PER=%|ROMANTIC_CK_CNT=수량|ROMANTIC_CK_AMT=금액|ROMANTIC_CK_PER=%|MGGGR_CNT=수량|MGGGR_AMT=금액|MGGGR_PER=%|MTDB_CNT=수량|MTDB_AMT=금액|MTDB_PER=%|WINESET_CNT=수량|WINESET_AMT=금액|WINESET_PER=%|WINE_CNT=수량|WINE_AMT=금액|WINE_PER=%"]
 ]
};
export const colsOf = (s) => s.split("|").map((x, i) => { const p = x.indexOf("="); return { field: x.slice(0, p), title: x.slice(p + 1), i }; });
export const real = (kind, id) => colsOf(HEADS[kind].find((g) => !id || g[0] === id)[1]);
// 가짜 화면을 실제 칸 이름·표 이름으로 바꿔 끼우는 법 (world 의 inject 로). 입고현황은 표가 셋(날짜별·거래처별 요약이 먼저, 품목 표가 나중)
const cols = (k, id) => JSON.stringify([real(k, id).map(({ field, title }) => ({ field, title }))]), S9 = 'CD_STORE: "1345090", NM_STORE: "가짜매장"', PAY = 'AM_GONG: "1", AM_VAT: "1", AM_TOT: "1"';
const must = (s, a, b) => { const t = s.replace(a, () => b); if (t === s) throw new Error("가짜 화면이 바뀌어 못 끼움: " + a); return t; }, subs = (...ps) => (s) => ps.reduce((x, [a, b]) => must(x, a, b), s);
const TAB = (old, ids) => [[`<table id="${old}"></table>`, ids.map((x) => `<table id="${x}"></table>`).join("")], [`$("#${old}").data("datagrid", 1);`, `$("${ids.map((x) => "#" + x).join(",")}").data("datagrid", 1);`]], HEAD = /var COLS = \[\[[\s\S]*?\]\];/, OPT = /return \{ columns: COLS, pagination: true, pageList: (\[[\d, ]+\]) \};/;
const many = (k, ids, main) => [[HEAD, `var HEAD = { ${ids.map((x) => `${x}: ${cols(k, x)}`).join(", ")} };`], [OPT, `return { columns: HEAD[this.attr("id")], pagination: this.attr("id") === "${main}", pageList: [2, 3, 10] };`]];
export const REAL = {
  "report.html": subs(...TAB("dataGrid1", ["dg"]), [/columns: \[\[[\s\S]*?\]\]/, "columns: " + cols("gross")], ['rows.push({ DT_SALE: d, AM_NET: Math.round(all[d] / 1.1), AM_GROSS: all[d].toLocaleString(), AM_TOTAL: (all[d] + 500000).toLocaleString() });', 'rows.push({ sales_dt: d, cd_store: "MG", nm_store: "가짜매장", cust_cnt: 100, gross_sales: all[d].toLocaleString(), net_sales: Math.round(all[d] * 0.85), rebate: 0, total_sales: Math.round(all[d] * 0.93).toLocaleString() });'], ["all[r.DT_SALE]", "all[r.sales_dt]"], ['rows.push({ DT_SALE: "합 계", AM_GROSS:', 'rows.push({ sales_dt: "합 계", gross_sales:'], ['rows = [{ DT_SALE: "합계", AM_GROSS: "1" }]', 'rows = [{ sales_dt: "합계", gross_sales: "1" }]'], ['$("#dataGrid1").data("dg", { rows', '$("#dg").data("dg", { rows']),
  "orderreport.html": subs(...TAB("oGrid", ["dataGrid1"]), [HEAD, `var COLS = ${cols("orders")};`], [/return \{ ORD_DT: r\[0\][\s\S]*?\}; \}\);/, `return { ${S9}, CD_CUST: "9001", NM_CUST: "지어낸상사", TP_ORDER: "일반", DT_ORDER: r[0], DT_GI: r[1], CD_ITEM: r[2], NM_ITEM: r[3], TX_SPEC: "", NM_UNIT: r[4], UP_PRICE: "5,800", QT_ORDER: r[5], ${PAY}, NM_USER: "홍길동", DT_INSDATE: r[0] + " 10:00" }; });`], ['rows.push({ ORD_DT: "합 계", ORD_QTY: 99 });', ""], ['$("#oGrid").data("dg"', '$("#dataGrid1").data("dg"']),
  "recvreport.html": subs(...TAB("rGrid", ["dataGrid1", "dataGrid2", "dataGrid3"]), ...many("recv", ["dataGrid1", "dataGrid2", "dataGrid3"], "dataGrid3"), ["setTimeout(function () { var rows = all", 'setTimeout(function () { $("#dataGrid1,#dataGrid2").each(function () { $(this).data("dg", { all: [{ DT_SI: s, NM_CUST: "지어낸상사", NM_STORE: "가짜매장", AM_TOT: "1" }] }); }); }, 60);\n  setTimeout(function () { var rows = all'], [/return \{ DT_IN: r\[0\][\s\S]*?\}; \}\);/, `return { CD_ITEM: r[3], NM_ITEM: r[4], TX_SPEC: "", CD_CUST: "9001", NM_CUST: "지어낸상사", ${S9}, DT_ORDER: r[2], DT_SI: r[0], DT_CLAIM_CONF: "", OP_ENTER_GUBUN: "입고", TP_ORDER: "일반", QT_ENTER: r[7], NM_UNIT: r[5], UP_PRICE: "5,800", ${PAY} }; });`], ['rows.push({ DT_IN: "합 계", QT_IN: 99 });', ""], ['$("#rGrid").data("dg"', '$("#dataGrid3").data("dg"']),
  "xferreport.html": subs(...TAB("xGrid", ["dataGrid1", "dataGrid2"]), ...many("xfer", ["dataGrid1", "dataGrid2"], "dataGrid1"), [/return \{ NO: i \+ 1[\s\S]*?\}; \}\);/, 'return { RN: i + 1, SEQ: i + 1, FR_STORE: r[0], TO_STORE: r[5], DRINK_YN: "N", FR_STORE_NM: "가짜매장", FR_ITEM_CODE: r[1], FR_ITEM_NM: r[2], FR_QTY: r[3], FR_AMT: "1", FR_DT: r[4], FR_USER_NM: "홍길동", TO_STORE_NM: "가짜매장", TO_QTY: r[6], TO_DT: r[7], TO_USER_NM: "김영희", CHK: "" }; });'], ['$("#xGrid").data("dg"', '$("#dataGrid1").data("dg"']),
  "hourreport.html": subs(...TAB("hGrid", ["tg", "dg"]), [/var COLS = \[\[[\s\S]*?\)\];/, `var HEAD = { tg: ${cols("hour", "tg")}, dg: ${cols("hour", "dg")} };`], ["return { columns: COLS };", 'return { columns: HEAD[this.attr("id")] };'], ['$("#hGrid").data("dg"', '$("#dg").data("dg"']),
};
