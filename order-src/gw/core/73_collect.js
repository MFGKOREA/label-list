// GW 공통 규칙 · 수집 스크립트(mis-sales.js)의 판단: 어느 칸을 읽나 · 합계 줄 · 우리 매장 줄 · 똑같은 줄 · 화면이 띄운 글 · 날마다 쓸지 말지 · 자료끼리 맞춰 볼 재료
//  화면을 만지는 일은 mis-sales.js, 여기는 값만 받아 정하는 순수 함수 → node 로 시험(test/gw/core/collect73.mjs)
const MONEY_NOT = /전년|전월|전주|전일|작년|지난|대비|누적|누계|평균|목표|예상|예산|비율|율$|%|건수|수량|객수|고객|할인|취소|반품|qty|cnt|count/i;
// 화면마다 읽을 칸. t 머리글 전체가 같음(차례대로) · f 칸 코드(field) 전체가 같음 · like 비슷한 이름 · not 쓰면 안 되는 이름 · must 1 이면 t·f 로만 고름(비슷한 이름은 후보로만 적음)
//  칸 이름은 실제 화면(sales·order·recv·xferProbe 머리글, 11/13~12/31)에서 본 것 + 예전 화면 이름
const SCOLS = {
  gross: {
    day: { must: 1, n: "날짜", t: [/^(영업|매출|판매)?\s*일자$/, /^날짜$/, /^영업일$/], f: /^(sales?_?dt|dt_?sales?|yyyymmdd|date)$/i, like: /일자|날짜|date|영업일/i },
    gross: { must: 1, n: "Gross", t: [/^gross\s*sales$/i, /^gross$/i, /^총\s*매출(액)?$/, /^매출\s*합계$/], f: /^(am_)?gross(_sales)?$/i, like: /gross|총\s*매출|매출\s*합계|매출액/i, not: MONEY_NOT },
    total: { n: "Total Sales", t: [/^total\s*sales$/i, /^토탈\s*세일즈$/], f: /^(am_)?total_sales$/i, not: MONEY_NOT },
    net: { n: "순매출", t: [/^net\s*sales$/i, /^순\s*매출(액)?$/], f: /^(am_)?net_sales$/i, not: MONEY_NOT },
  },
  orders: {
    code: { must: 1, n: "품목코드", t: [/^품목\s*코드$/, /^상품\s*코드$/], f: /^(cd_?item|item_?cd|cd_?goods|goods_?cd|prod_?cd)$/i, like: /코드|_?cd$|^cd_?/i },
    qty: { must: 1, n: "주문수량", t: [/^주문\s*수량$/, /^발주\s*수량$/, /^수량$/], f: /^(qt_?order|qt_?ord|ord_?qty|qty_?ord|qty)$/i, like: /수량|qty|qt_/i, not: /단가|금액|합계|입고|취소|반품/ },
    od: { n: "주문일자", t: [/^주문\s*일자?$/, /^발주\s*일자?$/], f: /^(dt_?order|ord_?dt|dt_?ord)$/i, like: /주문\s*일|발주\s*일/, not: /입고|납품|배송|예정|시각/ },
    dd: { n: "입고예정일", t: [/^입고\s*예정\s*일자?$/, /^납품\s*(예정\s*)?일자?$/, /^입고\s*일자?$/, /^배송\s*(예정\s*)?일자?$/], f: /^(dt_?gi|dlv_?dt|dt_?dlv|in_?dt)$/i, like: /(입고|납품|배송)[^가-힣]*(예정)?\s*일/ },
    name: { n: "품목명", t: [/^품목\s*명$/, /^상품\s*명$/], f: /^(nm_?item|item_?nm|nm_?goods|goods_?nm)$/i, like: /품목\s*명|상품\s*명/ },
    unit: { n: "단위", t: [/^(주문|발주|입고)?\s*단위$/], f: /^(nm_?unit|unit(_?nm)?|cd_?unit)$/i, like: /단위|unit/i, not: /단가|price/i },
    cust: { n: "거래처명", t: [/^거래처\s*명$/, /^업체\s*명$/], f: /^nm_?cust$/i, like: /거래처\s*명/ }, /* 11/16 KM "유한락스는 온세물류" — 업체(거래처명)도 남김(직원 이름 아님). '거래처'만 있는 칸은 코드라 안 씀 */
  },
  recv: {
    code: { must: 1, n: "품목코드", t: [/^품목\s*코드$/, /^상품\s*코드$/], f: /^(cd_?item|item_?cd|cd_?goods|goods_?cd|prod_?cd)$/i, like: /코드|_?cd$|^cd_?/i },
    qty: { must: 1, n: "입고수량", t: [/^입고\s*수량$/, /^입고량$/], f: /^(qt_?enter|qt_?in|in_?qty|qty_?in|qt_?gr|gr_?qty|qt_?rcv|rcv_?qty)$/i, like: /수량|qty|qt_/i, not: /주문|발주|ord|단가|금액|합계|예정/i },
    dt: { must: 1, n: "입고일자", t: [/^입고\s*일자?$/, /^납품\s*일자?$/], f: /^(dt_?si|dt_?in|in_?dt|dt_?gr|gr_?dt|dt_?rcv|rcv_?dt|dt_?enter)$/i, like: /일자|날짜/, not: /예정|주문|발주|클레임|등록|수정/ },
    name: { n: "품목명", t: [/^품목\s*명$/, /^상품\s*명$/], f: /^(nm_?item|item_?nm|nm_?goods|goods_?nm)$/i, like: /품목\s*명|상품\s*명/ },
    unit: { n: "단위", t: [/^(입고|주문|발주)?\s*단위$/], f: /^(nm_?unit|unit(_?nm)?|cd_?unit)$/i, like: /단위|unit/i, not: /단가|price/i },
  },
  xfer: {
    code: { must: 1, n: "품목코드", t: [/^(발송\s*)?품목\s*코드$/], f: /^(fr_)?(item_code|cd_item)$/i, like: /품목\s*코드/ },
    sFrom: { must: 1, n: "발송매장코드", t: [/^발송\s*매장\s*코드$/], f: /^(fr_store|cd_store_s)$/i, like: /발송.*매장/ },
    sQty: { must: 1, n: "발송수량", t: [/^발송\s*수량$/], f: /^(fr_qty|qt_s)$/i, like: /발송.*수량/ },
    sDt: { must: 1, n: "발송일", t: [/^발송\s*일자?$/], f: /^(fr_dt|dt_s)$/i, like: /발송.*일/ },
    rTo: { must: 1, n: "수신매장코드", t: [/^수신\s*매장\s*코드$/], f: /^(to_store|cd_store_r)$/i, like: /수신.*매장/ },
    rQty: { must: 1, n: "수신수량", t: [/^수신\s*수량$/, /^수령\s*수량$/], f: /^(to_qty|qt_r)$/i, like: /(수신|수령).*수량/ },
    rDt: { must: 1, n: "수령일자", t: [/^수령\s*일자?$/, /^수신\s*일자?$/], f: /^(to_dt|dt_r)$/i, like: /(수신|수령).*일/ },
    name: { n: "품목명", t: [/^(발송\s*)?품목\s*명$/], f: /^(fr_)?(item_nm|nm_item)$/i, like: /품목\s*명/ },
  },
  sets: {
    store: { must: 1, n: "매장코드", t: [/^매장\s*코드$/], f: /^(cd_?store|store_?cd|cd_?str|cd_?shop)$/i, like: /매장/ },
    tot: { must: 1, n: "세트 합계 수량", f: /^tot_cnt$/i, like: /합계|tot/i },
    cust: { must: 1, n: "매장고객수", t: [/^매장\s*고객\s*수$/, /^고객\s*수$/], f: /^cust_cnt$/i, like: /고객/ },
  },
  hour: {
    day: { must: 1, n: "날짜", t: [/^기간$/, /^(영업|매출|판매)?\s*일자$/, /^날짜$/], f: /^sales?_dt$/i, like: /일자|날짜|기간|date/i },
    gub: { n: "구분", t: [/^구분$/], f: /^(nm_)?gubun$/i, like: /구분/ },
  },
};
const colT = (c) => str(c && c.title).replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
// 칸 하나 고르기: 이름이 비슷한 첫 칸이 아니라 ① 머리글 전체가 같은 칸 ② 칸 코드가 같은 칸이 '딱 하나'일 때만. 둘 넘게 남으면 지난번에 쓴 칸(last = 칸 코드)이 그 안에 있을 때만 그것
//  → { c: 칸|null, how: "t"|"f"|"like"|"last"|"", cand: [후보 머리글] }   (GA-08: 'Gross Sales(전년)' 이 앞에 새로 생겨도 엉뚱한 칸을 읽지 않게)
function colPick(cols, w, last) {
  const cs = arr(cols).filter((c) => c && c.field), nm = (c) => colT(c) || str(c.field), okC = (c) => !(w.not && (w.not.test(colT(c)) || (!colT(c) && w.not.test(str(c.field)))));
  const one = (list, how) => { if (list.length === 1) return { c: list[0], how: how, cand: [] }; if (list.length > 1) { const l = last ? list.filter((c) => str(c.field) === last) : []; return l.length === 1 ? { c: l[0], how: "last", cand: [] } : { c: null, how: "", cand: list.map(nm).slice(0, 6) }; } return null; };
  for (let i = 0; i < arr(w.t).length; i++) { const r = one(cs.filter((c) => w.t[i].test(colT(c)) && okC(c)), "t"); if (r) return r; }
  const f = w.f ? one(cs.filter((c) => w.f.test(str(c.field)) && okC(c)), "f") : null; if (f) return f;
  const lk = w.like ? cs.filter((c) => w.like.test(colT(c)) || w.like.test(str(c.field))) : [];
  if (!w.must) { const l = lk.filter(okC); if (l.length === 1) return { c: l[0], how: "like", cand: [] }; }
  return { c: null, how: "", cand: lk.map(nm).slice(0, 6) };
}
// 화면 하나의 칸을 다 고름 → { ok, use: { 역할: 칸 }, how: { 역할: 무엇으로 골랐나 }, miss: [못 찾은 칸 이름], cand: { 칸 이름: [후보] }, why: 글 }. last = { 역할: 지난번 칸 코드 }
function pickCols(kind, cols, last) {
  const S = SCOLS[kind] || {}, out = { ok: true, use: {}, how: {}, miss: [], cand: {}, why: "" };
  Object.keys(S).forEach((k) => { const r = colPick(cols, S[k], last && last[k]); if (r.c) { out.use[k] = r.c; out.how[k] = r.how; } else { if (r.cand.length) out.cand[S[k].n] = r.cand; if (S[k].must) out.miss.push(S[k].n); } });
  if (kind === "orders" && !out.use.od && !out.use.dd) out.miss.push(S.od.n);
  if (kind === "hour" && arr(cols).filter((c) => /^AM_\d\d$/.test(str(c.field))).length < 10) out.miss.push("시간 칸");
  if (kind === "sets" && !arr(cols).some((c) => /_CNT$/i.test(str(c.field)) && !/^(CUST|TOT)_CNT$/i.test(str(c.field)))) out.miss.push("세트 수량 칸");
  out.ok = !out.miss.length;
  if (!out.ok) out.why = `${out.miss.join(" · ")} 칸을 못 찾았어요 (${out.miss.map((m) => (out.cand[m] ? `${m} 후보: ${out.cand[m].join(", ")}` : "")).filter(Boolean).concat(`머리글: ${arr(cols).map(colT).filter(Boolean).join(", ").slice(0, 200)}`).join(" · ")})`;
  return out;
}

// 화면 하나의 지문: 읽은 표의 이름 · 조회 단추 글 · 칸 코드와 머리글, 그리고 그 차례 (UP-23). print 는 차례를 안 보므로 여기서 차례까지 넣어 해시
function shot(cols, id, btn) {
  const p = print([{ field: "#표", title: "표 " + str(id) }, { field: "#단추", title: "단추 " + str(btn).trim() }].concat(arr(cols).map((c) => ({ field: c.field, title: colT(c) }))));
  return { h: hash(p.cols.join("|")), cols: p.cols };
}

// 합계 줄: 어느 칸이든 '합계·총계·계·total' (소계는 아님)
const grandRow = (r) => { const vs = Object.keys(r || {}).map((k) => str(r[k]).trim()); return vs.some((v) => /합\s*계|총\s*계|^계$|^total$|grand\s*total/i.test(v)) && !vs.some((v) => /소\s*계/.test(v)); };
// 읽은 줄을 더한 값 = 화면의 합계 줄(또는 바닥 줄)? 합계 줄이 없으면 null (11/15 KM "합계는 한 번 더 맞춰 본다"). val(줄) = 숫자 또는 NaN
function sumCheck(rows, foot, val, isData) {
  const tots = arr(rows).filter(grandRow).concat(arr(foot).filter(isObj)).map(val).filter((v) => isFinite(v)); if (!tots.length) return null;
  const t = tots.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a)); /* 합계·평균 줄이 같이 있으면 큰 쪽이 합계 */
  const s = arr(rows).filter(isData).reduce((a, r) => { const v = val(r); return isFinite(v) ? a + v : a; }, 0);
  return { ok: Math.abs(s - t) <= Math.max(1, Math.abs(t) * 1e-3), table: Math.round(t), rows: Math.round(s) };
}
// 우리 매장 줄만. 매장코드 칸은 표에 안 보여도 줄에 들어 있는 일이 많음(CD_STORE) → { rows, other: 뺀 다른 매장 줄 수, mine: 우리 줄 수, f: 쓴 칸 }. 코드가 빈 줄(합계 등)은 남김
function storeRows(rows, store, f) {
  const a = arr(rows).filter(isObj), key = f || a.map((r) => Object.keys(r).filter((k) => /^(cd_?store|store_?cd|cd_?str|cd_?shop)$/i.test(k))[0]).filter(Boolean)[0]; if (!key) return { rows: a, other: 0, mine: 0, f: "" };
  const cd = (r) => str(r[key]).trim(); if (!a.some((r) => /^\d{4,}$/.test(cd(r)))) return { rows: a, other: 0, mine: 0, f: "" }; /* 코드가 아니라 이름이 든 칸이면 못 가림 */
  const out = a.filter((r) => !cd(r) || cd(r).replace(/^0+/, "") === store); return { rows: out, other: a.length - out.length, mine: out.filter((r) => cd(r)).length, f: key };
}
// 똑같은 줄: 화면이 준 모든 칸(안 보이는 칸까지)이 같을 때만 한 번으로 셈. 줄 번호·주문시각이 다르면 따로 넣은 발주
//  같은 품목을 정말 두 번 시킨 날이 실제로 있어(입고도 두 배로 옴) keep(줄) 이 1 이면(근거가 있으면) 그대로 둠 → { rows, dup }
function sameRows(rows, keep) {
  const seen = {}, out = []; let dup = 0;
  arr(rows).forEach((r) => { const k = Object.keys(r).filter((x) => x !== "children" && (r[x] == null || typeof r[x] !== "object")).sort().map((x) => x + "\u0001" + str(r[x])).join("\u0002"); if (seen[k] && !(keep && keep(r))) { dup++; return; } seen[k] = 1; out.push(r); });
  return { rows: out, dup: dup };
}
// 화면이 띄운 알림 글 · 조회 답의 종류
const noticeOf = (t) => { const s = str(t); return /로그인|세션|session|인증이? ?(만료|필요)/i.test(s) ? "login" : /(조회|검색)된?\s*(자료|데이터|내역|결과|건)[^\n]{0,8}(없|0건)|(데이터|자료|내역)가?\s*(없|존재하지)|no\s*data/i.test(s) ? "none" : /오류|에러|실패|error|exception|관리자에게|timeout/i.test(s) ? "error" : ""; };
const loginHtml = (t) => { const s = str(t).slice(0, 20000); return /<(html|form|input|script|title)/i.test(s) && (/type\s*=\s*["']?password/i.test(s) || /로그인\s*(화면|페이지)|세션이?\s*(만료|종료|끊)/.test(s)); };

// 그날 값이 굳는 때(ms): 발주는 그날 마감(14:33) 뒤, 매출·메뉴·Set 은 다음 날 05시 뒤, 입고·이동은 다음 날 0시 뒤. 그 전에 읽은 것은 '마감 직후 값(ng)'
const finAt = (k, d) => (k === "orders" || k === "ordtoday" ? atK(d, 14 * 60 + 33) : atK(addDay(d, 1), /^(gross|menu|sets)$/.test(k) ? 5 * 60 : 0));
const nightDays = (k, ds, now) => arr(ds).filter((d) => now < finAt(k, d));
// 기간 하나를 읽은 뒤 날마다 할 일. o = { kind, days: [볼 날], by: { 날: 줄 }, prev: { 날: 시트에 있는 값 }, cells: { 날: gwDays 의 그 종류 칸 }, f: [같은지 볼 칸], now, sure: 1 이면 줄어든 날도 바꿈(한 번 더 읽어 같았음) }
//  → { write: [쓸 날], same: [그대로인 날], hold: { 날: 지문 }, why: { 날: 글 }, lost: 안 보이는 줄 수 }
//  같은 값이면 안 씀(아침마다 77칸을 다시 쓰던 것) — 단, 값이 굳기 전에 읽은 것을 굳은 뒤에 다시 본 날은 시각(at)을 고치려고 씀
function dayPlan(o) {
  const out = { write: [], same: [], hold: {}, why: {}, lost: 0 };
  arr(o.days).forEach((d) => {
    const v = (o.prev || {})[d], next = (o.by || {})[d] || [], pr = v ? arr(v.rows) : [], sig = rowsSig(next, o.f), ps = v ? rowsSig(pr, o.f) : "", c = (o.cells || {})[d] || {};
    if (v && sig === ps && Array.isArray(v.rows)) { if ((+v.at || 0) < finAt(o.kind, d) && o.now >= finAt(o.kind, d)) out.write.push(d); else out.same.push(d); return; }
    const g = guardDay(pr, next, { id: o.id || "code", sig: sig, prevSig: ps, hold: o.sure ? sig : c.hold });
    if (g.act === "hold") { out.hold[d] = sig; out.why[d] = g.why; out.lost += g.lost.length; } else out.write.push(d);
  });
  return out;
}
// 자료끼리 맞춰 볼 재료 (GWC.rel·learnRel·odd 가 쓰는 모양). fc = forecast, menu·sets = { 날: 값 }
function histOf(ds, fc, menu, sets) {
  const h = {};
  arr(ds).forEach((d) => {
    const f = (fc || {})[d] || {}, m = (menu || {})[d], s = (sets || {})[d], rows = m ? arr(m.rows) : [], v = { gross: n0(f.act), total: n0(f.total), net: n0(f.net), fc: n0(f.fc), cust: s ? +s.cust || 0 : 0, menuQ: rows.reduce((a, r) => a + (+r.q || 0), 0), menuN: rows.length };
    if (rows.length) v.msig = rowsSig(rows, ["c", "m", "q"]); if (v.gross > 0 || rows.length || v.cust > 0) h[d] = v;
  });
  return h;
}
const ODD_K = { gc: "sets", qc: "menu", gq: "menu", menuN: "menu" }; /* 어느 자료 쪽 문제로 적을까 (나머지는 Gross) */
const oddKind = (o) => ODD_K[o.k] || (o.k === "same" && /메뉴/.test(o.say) ? "menu" : "gross");
// 입고 ↔ 주문 (UP-03): 그날 오기로 한 주문(주문 줄의 deliv)과 그날 들어온 품목을 견줌. 실제 사본 60일에서 서로 98% 넘게 같았음 → 세 품목, 열에 하나 넘게 다르면 한쪽이 덜 읽힌 것일 수 있음
//  ords·recv = { 날: 줄 } (읽은 적 있는 날만) → { 날: [글] }. 앞 나흘 주문을 다 안 읽은 날은 '주문에 없는 입고'를 안 따짐
function recvOdd(ds, ords, recv) {
  const need = {}, out = {}, O = ords || {}, codes = (rows) => { const s = {}; arr(rows).forEach((r) => { if (isObj(r) && r.qty > 0) s[str(r.code)] = 1; }); return s; }, big = (n, all) => n >= 3 && n > all * 0.1;
  Object.keys(O).forEach((o) => arr(O[o]).forEach((r) => { if (isObj(r) && isDay(r.deliv) && r.qty > 0) (need[r.deliv] = need[r.deliv] || {})[str(r.code)] = 1; }));
  arr(ds).forEach((d) => {
    const n = need[d] || {}, g = codes((recv || {})[d]), nk = Object.keys(n), gk = Object.keys(g), a = nk.filter((c) => !g[c]).length, b = gk.filter((c) => !n[c]).length, say = [];
    if (big(a, nk.length)) say.push(`오기로 한 ${nk.length}품목 가운데 ${a}품목이 입고에 안 보임 (덜 읽혔거나 안 온 것)`);
    if (big(b, gk.length) && [1, 2, 3, 4].every((i) => O[addDay(d, -i)])) say.push(`들어온 ${gk.length}품목 가운데 ${b}품목이 주문현황에 없음 (주문이 덜 읽혔을 수 있음)`);
    if (say.length) out[d] = say;
  });
  return out;
}
