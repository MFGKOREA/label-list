// GW 공통 규칙 · 발주 넣기(mis.js · mis-agent.js 가 같이 씀): 시트 답 가리기 · 이 전송의 목록 · 넣을 줄 만들기 · 주문그룹 하나에서 할 일 · 지난 대조값 · 매장 · 줄 견주기 · 결과 글 줄이기
//  순수 함수만. 화면·시트·저장소는 부르는 쪽이 움직임. 시험: order-src/test/gw/push-rules.mjs

// 시트 답 → "" 제대로 된 답 · "auth" 가게 키 · "lock" 등록 안 된 기기 · "old" 이 요청을 모르는 옛 서버 · "err" 그 밖의 오류
//  예전엔 오류 답도 {} 로 봐서 '요청 없음'·'발주수량 없음'과 같았음 (12/31 GA-24 · UP-33)
function sheetAns(j) {
  if (!isObj(j)) return "err"; if (j.auth) return "auth"; if (j.lock === true) return "lock";
  if (j.ok === false) return /알 수 없는 요청/.test(str(j.error)) ? "old" : "err"; return "";
}

// 이 전송에 실린 목록 → { req, mode, old }. req 가 null 이면 옛 폰(시트의 오늘 발주칸을 씀) · old = 앞 전송이 남긴 목록이라 안 쓴 까닭 · mode "?" = 대조인지 전송인지 모름
//  옛 폰은 바뀐 칸만 써서, 새 폰이 앞서 보낸 req·mode 가 남은 채 번호만 바뀔 수 있음 → 목록 안의 번호(req.id)가 같거나, 번호가 없으면 품목 수(n)가 같을 때만 믿음
//  폰이 칸마다 찍은 도장(_at)은 뺌: items 안에 섞이면 품목 수와 지문이 어긋나 멀쩡한 목록을 '깨짐'으로 봄
const noAt = (v) => { if (!isObj(v)) return v; const o = {}; Object.keys(v).forEach((k) => { if (k !== "_at") o[k] = noAt(v[k]); }); return o; };
function reqOf(p) {
  const x = isObj(p) ? p : {}, r = isObj(x.req) ? noAt(x.req) : null, own = !!r && r.id != null, a = isObj(x._at) ? x._at : {}, mode = str(x.mode);
  const old = !r ? "" : own ? (+r.id === +x.id ? "" : "앞 전송의 목록이 남아 있음") : x.n != null && r.n != null && +x.n !== +r.n ? "품목 수가 목록과 다름" : "";
  if (old) return { req: null, mode: "", old: old };
  return { req: r, mode: mode && (!r || (!own && a.id != null && !(a.mode >= a.id))) ? "?" : mode, old: "" };
}

// 품목이 오늘 쓰는 코드와, MIS에 그 코드가 없을 때 대신 볼 같은 품목의 다른 코드 (12/5 구매팀 공지: swap = { at: 날짜, code })
const itemCode = (m, day_) => (m && m.swap && m.swap.code && m.swap.at && day_ >= m.swap.at ? str(m.swap.code) : str(m && m.code));
const itemAlts = (m, day_) => [...new Set([str(m.code)].concat(arr(m.old).map(str), m.swap && m.swap.code ? [str(m.swap.code)] : []))].filter((c) => c && c !== itemCode(m, day_));

// 넣을 목록. o = { req(없으면 옛 폰·북마크), inp: 시트의 오늘 칸, master: 품목표 줄, day, known: 지난 대조값 }
//  → { K: 지난 대조값(아래 led 까지), led, raw: 넣기 전에 확인할 줄(적힌 그대로), lines: 넣을 줄 [{ code, name, q, v 업체, alt, z }], nocode, late, lateBy, by: 오늘 코드 → 품목, row: 어느 코드든 → 품목, who: 코드 → 앱 칸 이름들, look: 더 열어 볼 업체, n: 옛 폰이 세는 품목 수 }
//  지우기(z)는 폰이 보낸 zero 만. 옛 폰은 앱에 '지운 흔적'이 있을 때만 — 칸이 비었거나, 칸째 지운 도장(_at)이 남은 것. 흔적도 없이 사라진 칸은 MIS를 그대로 두고 알림 (UP-29)
//  led { 코드: 수량 } = MIS를 따라간 뒤 사람이 앱에서 안 건드린 칸(수량과 따라간 표시 mis 의 도장이 같음) → 그 값이 앱과 MIS가 마지막으로 맞았던 값. 따라간 뒤 창이 죽어 대조값을 못 남겼어도 알고, 따라가기 전에 만든 목록(req)의 옛 수량으로 사람이 MIS에서 고친 값을 덮지 않음
function pushList(o) {
  const inp = isObj(o.inp) ? o.inp : {}, at = isObj(inp._at) ? inp._at : {}, rq = o.req || null, D = o.day, one = {}, by = {}, row = {}, cur = {}, who = {}, raw = {}, nocode = [], late = [], lateBy = {}, led = {}, hand = {}, K0 = isObj(o.known) && o.known.date === D ? o.known : {}; let n = 0;
  arr(o.master).forEach((m) => { if (isObj(m) && m.name) one[m.name] = m; }); /* 같은 이름이면 뒤의 것 (앱과 같음) */
  Object.keys(one).forEach((k) => itemAlts(one[k], D).forEach((c) => { row[c] = one[k]; })); Object.keys(one).forEach((k) => { const c = itemCode(one[k], D); if (c) by[c] = row[c] = one[k]; });
  Object.keys(inp).forEach((k) => {
    if (k === "_at" || !isObj(inp[k])) return; const t = str(inp[k].o).trim(), q = num(t), c = one[k] ? itemCode(one[k], D) : "", a = inp[k]._at;
    if (c && inp[k].mis && isObj(a) && a.mis != null && a.mis === a.o) led[c] = (led[c] || 0) + n0(t); else if (c && t) hand[c] = 1;
    if (!t || (q.ok && !q.v)) return;
    if (!c) { nocode.push(`${k} ${t}`); return; }
    n++; who[c] = arr(who[c]).concat(k); cur[c] = (cur[c] || 0) + n0(t); const w = num(raw[c]); raw[c] = !(c in raw) ? t : w.ok && q.ok ? w.v + q.v : q.ok ? raw[c] : t; /* 같은 코드의 품목이 둘이면 더함 (앱과 같음) */
  });
  Object.keys(hand).forEach((c) => { delete led[c]; }); const own = (x) => { const r = {}; Object.keys(x || {}).forEach((c) => { if (!(c in led)) r[c] = x[c]; }); return r; };
  const K = { ...K0, date: D, q: { ...K0.q, ...led }, p: own(K0.p), u: own(K0.u), s: own(K0.s) };
  const nm = (c) => str(rq && isObj(rq.names) ? rq.names[c] : "") || str(row[c] && row[c].name) || c, item = (c) => (row[c] ? "=" + row[c].name : c);
  const line = (c, q, z) => { const m = row[c]; return { code: c, name: nm(c), q: q, v: str(m && m.vendor), alt: m ? itemAlts(m, D).concat(itemCode(m, D)).filter((x) => x && x !== c) : [], ...(z ? { z: 1 } : {}) }; };
  if (rq) {
    const a = {}, b = {}; Object.keys(rq.items).forEach((c) => { a[item(c)] = (a[item(c)] || 0) + n0(rq.items[c]); }); Object.keys(cur).forEach((c) => { b[item(c)] = (b[item(c)] || 0) + cur[c]; }); /* 품목으로 견줌: 폰과 여기의 코드가 달라도(임시 대체) 같은 품목이면 같은 것 */
    if (isObj(o.inp)) [...new Set(Object.keys(rq.items).concat(Object.keys(cur)))].forEach((c) => { const i = item(c), x = a[i] || 0, y = b[i] || 0; if (x === y) return; lateBy[c] = 1; const t = `${nm(c)} ${x}→${y}`; if (!(c in led) && late.indexOf(t) < 0) late.push(t); });
    Object.keys(raw).forEach((c) => { delete raw[c]; }); Object.keys(rq.items).forEach((c) => { raw[c] = rq.items[c]; });
  }
  const tried = { ...(K.p || {}) }; Object.keys(K.u || {}).forEach((c) => { if (!(c in tried)) tried[c] = 1; });
  const zero = rq ? arr(rq.zero).map(str) : zeroOf({ date: K.date, q: K.q, p: tried }, D, cur, (c) => { const m = row[c]; return !!m && !cur[itemCode(m, D)] && (isObj(inp[m.name]) || at[m.name] != null); });
  const lines = Object.keys(raw).map((c) => line(c, n0(raw[c]))).concat(zero.filter((c) => c && !(c in raw)).map((c) => line(c, 0, 1))), has = {}; lines.forEach((l) => { has[l.code] = 1; l.alt.forEach((c) => { has[c] = 1; }); });
  const look = [...new Set(Object.keys(K.q || {}).filter((c) => K.q[c] > 0 && row[c] && !has[c]).map((c) => str(row[c].vendor)).filter(Boolean))];
  return { K: K, led: led, raw: Object.keys(raw).map((c) => ({ code: c, name: nm(c), q: raw[c] })), lines: lines, nocode: rq ? arr(rq.nocode).map(str) : nocode, late: late, lateBy: lateBy, by: by, row: row, who: who, look: look, n: n };
}

// 지난 대조값: 시트 것 + 이 PC에 남긴 것 → 품목마다 하나를 고름. 보통은 나중 것, 한쪽에만 있으면 그것 (안 연 그룹의 값을 지우고 적는 옛 스크립트 · N2). 오늘 것이 아니면 버림
//  PC가 결과를 못 적고 꺼지면 서버가 나중에 일지만으로 적음 → 시트 것이 더 늦어 보여도 이 PC가 더 앎. 그래서 이 PC 것을 쓰는 두 가지:
//   · 시트가 그 품목에 대해 이 PC가 넣기 시작할 때 본 그대로임(b = 그때의 시트 것) → 새 소식이 없음  · 시트는 '눌렀으나 모름'(p)인데 이 PC는 같은 수량이 저장된 것을 봄(q)
//  s { 코드: 수량 } = MIS에서 읽었으나 앱이 그 값을 따라갔는지 아직 못 본 것 (pushSeen)
function pushKnown(sheet, local, day_) {
  const own = (x) => { const o = { ...x }; delete o.b; return o; }, a = isObj(sheet) && sheet.date === day_ ? sheet : null, b = isObj(local) && local.date === day_ && isObj(local.q) ? local : null; if (!a || !b) return a || (b && own(b));
  const K = ["q", "p", "u", "s"], v = (x, k, c) => (isObj(x) && isObj(x[k]) ? x[k][c] : undefined), has = (x, c) => K.some((k) => v(x, k, c) !== undefined), late = n0(b.at) > n0(a.at), out = { date: day_, at: late ? b.at : a.at, q: {} }, all = {};
  [a, b].forEach((x) => K.forEach((k) => Object.keys(isObj(x[k]) ? x[k] : {}).forEach((c) => { all[c] = 1; })));
  Object.keys(all).forEach((c) => {
    const old = isObj(b.b) && ["q", "p", "u"].every((k) => v(a, k, c) === v(b.b, k, c)), sure = v(b, "q", c) !== undefined && v(a, "p", c) === v(b, "q", c) && v(b, "p", c) === undefined;
    const x = late || old || sure ? b : a, y = has(x, c) ? x : x === a ? b : a; K.forEach((k) => { if (v(y, k, c) !== undefined) (out[k] = out[k] || {})[c] = y[k][c]; });
  });
  return out;
}
// 이번 전송 뒤의 대조값(GWC.knownNext) + s. fol = MIS를 따라가려고 읽은 칸 [{ code, m }] · got 에 들어온 것(앱 칸이 바뀐 것을 봄)과 누른 것은 뺌
//  따라간 것을 보기 전에 PC가 꺼지면 '맞춰진 값'을 못 남김 → 그 뒤 사람이 MIS를 또 고쳐도(지난번 값이나 0으로) 안 고친 것처럼 보여 앱 값을 넣었음. 읽은 수량은 남아 있어 알 수 있음
function pushSeen(K, day_, got, pend, fol, now) {
  const out = knownNext(K, day_, got, pend, now), s = {}; [isObj(K) && K.date === day_ && isObj(K.s) ? K.s : {}, Object.fromEntries(arr(fol).map((x) => [x.code, x.m]))].forEach((x) => Object.keys(x).forEach((c) => { if (!(c in got) && !(c in pend)) s[c] = x[c]; }));
  return Object.keys(s).length ? { ...out, s: s } : out;
}

// MIS 표의 줄 → 코드마다 { i: 고칠 줄 번호, q: 수량 합, all: [[줄 번호, 수량]], r: 그 줄 }. 같은 코드가 여러 줄이면 합쳐서 봄 (고칠 줄 = 수량이 든 첫 줄, 없으면 첫 줄)
const misCode = (r) => { const c = str(r && r.CD_ITEM).trim(); return /^(null|undefined)$/.test(c) ? "" : c; };
const misQ = (v) => { const x = num(v); return x.ok ? x.v || 0 : parseFloat(str(v).replace(/,/g, "")) || 0; }; /* "5 EA" 처럼 글이 붙은 칸을 0으로 보지 않음 */
function misSum(rows) {
  const o = {}; arr(rows).forEach((r, i) => { const c = misCode(r), q = misQ(r && r.QT_ORDER); if (!c) return; const x = o[c] || (o[c] = { i: i, q: 0, all: [], r: r }); if (q > 0 && !x.q) { x.i = i; x.r = r; } x.q += q; x.all.push([i, q]); }); return o;
}

// 주문그룹 하나에서 할 일. o = { rows: MIS 줄, g: 그룹 이름, S: pushList 결과, wait: { 코드: 아직 못 찾은 줄 }, seen: { 코드: 이미 다룬 그룹 }, later: 줄 → 그 업체의 그룹을 곧 열면 참 }
//  → { sum, here: 여기서 찾은 줄(at = 실제로 넣을 코드), put: 제 업체 그룹에서 넣으려고 미룬 줄, todo: 넣을 칸 [{ code, name, q, m, set: [[줄 번호, 넣을 수]], z }], follow, clash: 앱도 MIS도 그새 바뀐 칸, keep, left, twin: 두 번째로 보이는 같은 품목, mine: 앱과 견준 코드, mark: 다른 그룹에서 또 보여도 안 건드릴 코드 }
//  읽어 둔 수량(K.s)이 지금 MIS 와 다르면 그 뒤에 사람이 또 고친 것 → 그 수량을 '마지막으로 본 값'으로 넘겨 따라가게 함
//  칸마다 정하는 것은 GWC.cell 하나. 코드 하나는 한 번만 다룸: 같은 코드가 두 그룹에 있거나 같은 품목의 옛 코드에 수량이 남아 있으면 안 건드리고 알림 (예전엔 두 곳에 다 넣어 두 번 주문됨)
function pushGroup(o) {
  const S = o.S, K = S.K || {}, kq = K.q || {}, kp = K.p || {}, ku = K.u || {}, ks = K.s || {}, wait = o.wait || {}, seen = o.seen || {}, sum = misSum(o.rows), hit = {}, free = (c) => !!sum[c] && !hit[c] && !seen[c];
  const out = { sum: sum, here: [], put: [], todo: [], follow: [], clash: [], keep: [], left: [], twin: [], mine: [], mark: [] };
  Object.keys(wait).forEach((k) => {
    const l = wait[k], c = free(k) ? k : l.alt.filter((x) => free(x) && !wait[x])[0]; if (!c) return;
    hit[c] = { ...l, at: c, m: sum[c].q }; (o.later && o.later(l) ? out.put : out.here).push(hit[c]);
  });
  Object.keys(sum).forEach((c) => {
    const x = sum[c], e = hit[c]; if (e && out.here.indexOf(e) < 0) return;
    const m = S.by[c] || (S.row[c] && (c in kq || c in kp) ? S.row[c] : null), d = { code: c, name: e ? e.name : str(m ? m.name : x.r.NM_ITEM || x.r.ITEM_NM || x.r.NM_GOODS || (S.row[c] || {}).name) || c, m: x.q };
    if (seen[c]) { if (seen[c] !== o.g && x.q > 0) out.twin.push({ ...d, t: `${seen[c]} 말고 ${o.g}에도 ${x.q}개` }); return; }
    if (!e && S.lines.some((l) => l.code !== c && l.alt.indexOf(c) >= 0)) { if (x.q > 0) out.twin.push({ ...d, t: `다른 품목코드로도 ${x.q}개` }); return; }
    if (!e && !m) { if (x.q > 0) out.keep.push(d); return; }
    if (e || x.q > 0) out.mark.push(c);
    const v = cell({ app: 1, q: e && !e.z ? e.q : null, z: e && e.z ? 1 : 0, m: x.q, k: c in ks && x.q !== ks[c] ? ks[c] : kq[c], p: kp[c], u: ku[c] }), line_ = e ? e.code : "", late = S.lateBy[c] || S.lateBy[line_], led = c in S.led || line_ in S.led;
    if (late && led && v.act !== "same") v.act = "follow"; /* 목록을 만든 뒤에 앱 칸이 MIS를 따라감 → 목록의 옛 수량은 안 넣음 */
    if (v.act === "follow" && late && !led) { out.clash.push({ ...d, q: e ? e.q : null, line: line_ }); return; }
    out.mine.push(c);
    if (v.act === "set") out.todo.push({ ...d, q: v.q, i: x.i, set: x.all.filter((a) => a[0] === x.i || a[1]).map((a) => [a[0], a[0] === x.i ? v.q : 0]), z: v.q ? 0 : 1, line: line_ });
    else if (v.act === "follow") out.follow.push({ ...d, q: e ? e.q : null, line: line_ });
    else if (v.act === "left") out.left.push(d);
  });
  return out;
}

// 저장이 안 된 그룹에서 MIS가 띄운 글 → 결과 맨 위에 쓸 까닭 (모르면 "")
function pushWhy(texts) {
  const f = (re) => arr(texts).filter((t) => re.test(t))[0], a = f(/로그인|세션/), b = f(/마감|시간이 (지|아)|주문 ?가능/);
  return a ? `MIS 로그인이 풀린 것 같아요 (${tidy(a, 60)})` : b ? `MIS가 주문 마감이라고 알려 줌 (${tidy(b, 60)})` : "";
}

// MIS를 따라온 앱 칸 { 품목: 수량 } → 시트에 합칠 값. 도장은 '우리가 읽은 칸'보다 하나만 뒤 → 그 뒤에 사람이 앱에서 고친 칸은 안 덮음 (빈칸·도장 없는 옛 칸은 1: 그새 사람이 처음 적은 것도 안 덮게)
function adoptPatch(adopt, inp) {
  const out = {}; Object.keys(adopt || {}).forEach((k) => {
    const c = isObj(inp) && isObj(inp[k]) ? inp[k] : null, s = c && isObj(c._at) ? n0(c._at.o) : 0, gone = !c && isObj(inp) && isObj(inp._at) ? n0(inp._at[k]) : 0, q = n0(adopt[k]);
    out[k] = { o: q > 0 ? str(q) : "", mis: 1, _at: { o: s + 1, mis: s + 1 } }; if (gone) { out._at = out._at || {}; out._at[k] = gone + 1; }
  }); return out;
}

// 화면에서 읽은 매장 → "" 우리 매장이거나 모름 · 다른 매장이면 그 글. vals = [{ f: 칸 이름, v: 값 }]
//  우리 매장 표시가 하나라도 보이면 괜찮음. 칸 이름이 딱 매장코드·매장명일 때만 다른 매장이라고 봄 (본사·창고 코드에 속아 전송을 막지 않게)
function pushStore(vals, code_, name_) {
  const a = arr(vals).map((x) => ({ f: str(x.f), v: str(x.v).trim() })).filter((x) => x.v); if (a.some((x) => x.v.indexOf(code_) >= 0 || x.v.indexOf(name_) >= 0)) return "";
  const o = a.filter((x) => (/(^|_)CD_?(STORE|SHOP)$/i.test(x.f) ? /^\d{7}$/.test(x.v) : /(^|_)NM_?(STORE|SHOP)$/i.test(x.f) && /점$/.test(x.v)))[0]; return o ? o.v : "";
}
// 화면 위쪽의 주문일 칸이 오늘이 아니면 그 날짜 (칸이 둘이면 조회 기간일 수 있어 모름으로 봄)
function pushDate(vals, today) {
  const a = arr(vals).filter((x) => /^(\w{1,6}_)?(DT_?(ORDER|ORD|PO)|(ORDER|ORD|PO)_?(DT|DATE|YMD))$/i.test(str(x.f)) && str(x.v).trim()), d = a.length === 1 ? day(a[0].v, addDay(today, -60), addDay(today, 60)) : "";
  return d && d !== today ? d : "";
}

// 표에서 단위·입고일 칸 찾기. cols = [{ field, title }]. 진짜 주문등록 표의 칸 이름을 몰라 제목 → 칸 이름 무늬 차례로 찾고, 못 찾으면 "" (모르는 것을 '같다'고 하지 않음)
function pushCols(cols) {
  const f = (t, k) => { const a = arr(cols), x = a.filter((c) => t.test(str(c.title)) && !/단가|금액|가격|수량/.test(str(c.title)))[0] || a.filter((c) => k.test(str(c.field)))[0]; return x ? str(x.field) : ""; };
  return { unit: f(/단위/, /^((NM|CD|TX|TP)_)?((ORDER|LOGISTICS|ITEM|PO)_)?(UNIT|UOM)(_(NM|CD|NAME))?$/i), come: f(/(입고|납품|도착|배송).{0,4}일/, /^(DT_(GI|IN|SI|DELIVERY|DLV|ARRIVAL|REQ|RCV|GR)|(GI|IN|DLV|DELIVERY|ARRIVAL)_?(DT|DATE|YMD))$/i) };
}
// 저장 누르기 직전의 줄과 다시 불러온 줄에서 단위·입고일이 달라졌나 → 글들. 한쪽이 비면 말하지 않음 (GA-21)
function rowDiff(was, now, today, F) {
  const v = (r, f) => (f && r ? str(r[f]).trim() : ""), d = (s) => day(s, today, addDay(today, 60)) || s, t = (s) => (isDay(d(s)) ? md(d(s)) : s), u0 = v(was, F.unit), u1 = v(now, F.unit), c0 = v(was, F.come), c1 = v(now, F.come);
  return [u0 && u1 && u0 !== u1 ? `단위 ${u0}→${u1}` : "", c0 && c1 && d(c0) !== d(c1) ? `입고일 ${t(c0)}→${t(c1)}` : ""].filter(Boolean);
}

// 결과 글 줄이기: 칸마다 40개 · 60자 (CONTRACT §3). 빈 칸도 [] 로 보냄 → 앞 전송의 글이 시트에 남지 않게
const RES_K = ["miss", "adopt", "zero", "keep", "left", "nocode", "warn", "dlg", "late"];
function resCut(r) { const out = {}; RES_K.forEach((k) => { out[k] = [...new Set(arr(r && r[k]).map((t) => tidy(t, 60)).filter(Boolean))].slice(0, 40); }); return out; }
