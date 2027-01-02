// GW 공통 규칙 · 보낼 목록 만들기와 지난 전송과 견주기 (폰 화면과 서버의 14:20 자동 전송이 같은 목록을 만들게 74 에서 떼어 냄, 1/2)

// ---------- 품목표 ----------
// 오늘 쓰는 품목코드: 임시 대체(swap)는 그날부터 대체 코드로 (mis.js 의 codeNow 와 같은 규칙)
const appCode = (r, d) => { const s = (r && r.swap) || {}; return str(s.code && s.at && d >= s.at ? s.code : r && r.code).trim(); };
const appCodes = (r) => [...new Set([str(r && r.code)].concat(arr(r && r.old).map(str), str(((r && r.swap) || {}).code)).map((c) => c.trim()).filter(Boolean))];
// rows(같은 이름이면 뒤의 것) → { by: { 이름: 줄 }, name: { 어느 코드든: 이름 }, alt: { 지금 코드: [같은 품목의 다른 코드] } }
function appTable(rows, d) {
  const by = {}, name = {}, alt = {}; arr(rows).forEach((r) => { if (isObj(r) && r.name) by[r.name] = r; });
  Object.keys(by).forEach((n) => {
    const c = appCode(by[n], d), all = appCodes(by[n]); all.forEach((k) => { if (!name[k] || k === c) name[k] = n; });
    if (c) alt[c] = [...new Set(arr(alt[c]).concat(all.filter((k) => k !== c)))];
  });
  return { by: by, name: name, alt: alt };
}
// 품목별 평소 수량(지난 60일): MIS 주문현황이 있는 날은 그것, 없는 날은 앱 발주 칸. 코드가 바뀐 품목은 지금 코드로 셈
function appRanges(D, T, d) {
  const list = {}, from = addDay(d, -60), now_ = (c) => { const n = T.name[c]; return (n && appCode(T.by[n], d)) || str(c); }, mis = (x) => arr((D["misOrder." + x] || {}).rows);
  Object.keys(D || {}).forEach((k) => {
    const m = /^(misOrder|input)\.(\d{4}-\d\d-\d\d)$/.exec(k), x = m && m[2]; if (!m || x < from || x >= d) return;
    if (mis(x).length) list[x] = mis(x).map((r) => ({ code: now_(r && r.code), qty: r && r.qty }));
    else if (m[1] === "input" && isObj(D[k])) list[x] = Object.keys(D[k]).filter((n) => T.by[n]).map((n) => ({ code: appCode(T.by[n], d), qty: (D[k][n] || {}).o }));
  });
  return ranges(list, d);
}

// ---------- 보낼 목록 ----------
// 오늘 발주 칸(input) → 보낼 것과 걸리는 것. o = { known: misKnown, rg: 평소 수량 }
//  lines 보낼 줄(코드 하나에 한 줄) · nocode 코드가 없어 못 넣는 줄(예전엔 말없이 빠졌음) · join 코드가 같아 합친 줄 · zero MIS에서 0으로 지울 줄 · stop 보낼 수 없는 수량 · warn 숫자를 다시 볼 줄
function appPlan(T, inp, d, o) {
  const x = o || {}, k = x.known || {}, lines = [], nocode = [], join = [], one = {}, items = {}, raw = [];
  Object.keys(inp || {}).forEach((n) => {
    const v = inp[n], q = isObj(v) && n !== "_at" ? num(v.o) : { ok: true }; if (q.ok && !q.v) return; /* 빈칸·0 */
    const r = T.by[n] || {}, c = appCode(r, d), rec = num(v.r), l = { code: c, name: n, q: q.ok ? q.v : str(v.o), r: rec.ok && rec.v != null ? rec.v : null, vendor: str(r.vendor), unit: str(r.unit) };
    if (!c) { nocode.push(l); return; } raw.push(Object.assign({}, l));
    const a = one[c]; if (!a) { one[c] = l; lines.push(l); return; }
    if (!q.ok || typeof a.q !== "number") { a.q = str(v.o); return; } /* 못 읽는 수량이 하나라도 있으면 그 줄은 멈춤 */
    a.also = arr(a.also).concat(n); a.q += l.q; if (join.indexOf(a) < 0) join.push(a); /* 같은 코드의 품목이 둘이면 더해서 한 줄로 (예전엔 뒤의 것만 들어갔음) */
  });
  lines.forEach((l) => { items[l.code] = l.q; });
  const mine = (c) => { const n = T.name[c]; return !!n && !appCodes(T.by[n]).some((z) => n0(items[z]) > 0); }; /* 앱 품목이고, 그 품목이 다른 코드로 이미 가고 있지 않을 때만 */
  const zero = zeroOf(k, d, items, mine).map((c) => ({ code: c, name: T.name[c], q: n0((k.p || {})[c]) || n0((k.q || {})[c]) })), ck = check(lines, { ranges: x.rg }), bad = raw.length > lines.length ? check(raw, {}).stop.filter((b) => b.k !== "dup") : []; /* 못 보낼 수량은 합치기 전 칸마다 봄 (-3 과 5 를 더해 2 로 넘어가지 않게) */
  return { lines: lines, nocode: nocode, join: join, zero: zero, stop: bad.length ? bad : ck.stop, warn: ck.warn, n: ck.n, sum: ck.sum };
}
// 확인한 목록 → 요청에 붙일 '보낸 그대로'. rg 는 보낸 품목만 · okd 사람이 보고도 그대로 보내기로 한 코드 · names 코드 → 이름
function appReq(pl, d, rg, okd) {
  const r = req(d, pl.lines.concat(pl.nocode), pl.zero.map((z) => z.code)), g = {}, nm = {};
  pl.lines.forEach((l) => { nm[l.code] = l.name; if ((rg || {})[l.code]) g[l.code] = rg[l.code]; }); pl.zero.forEach((z) => { nm[z.code] = z.name; });
  return Object.assign(r, { rg: g, names: nm }, arr(okd).length ? { okd: okd } : {});
}
// 대조만 한 요청(mode check)이면 그 앞의 진짜 전송을, 아니면 그대로
const appBase = (p) => (p && p.mode === "check" && isObj(p.prev) ? Object.assign({ date: p.date, req: p.req, at: p.prev.doneAt }, p.prev) : p);
// 오늘 마지막으로 끝까지 넣은 전송의 목록 → { items, names, zero, at } | null
function appLast(D, d) {
  const p = appBase(D.misPush) || {}, h = D["gwPush." + d] || {}, e = arr(h.list).filter((z) => z && z.st === "done" && !z.mode).pop();
  if (p.date === d && p.status === "done" && isObj(p.req) && isObj(p.req.items)) return { items: p.req.items, names: p.req.names || {}, zero: arr(p.req.zero), at: +p.doneAt || +p.at };
  return isObj(h.items) && e ? { items: h.items, names: h.names || {}, zero: [], at: +e.doneAt || +e.at } : null;
}
// 그 목록과 지금 보낼 목록의 차이 → { n 바뀐 품목 수, names, at, ms 끝난 뒤 지난 시간 } | null
function appDiff(last, r, now) {
  if (!last) return null; const a = last.items, b = r.items, nm = Object.assign({}, last.names, r.names), all = [...new Set(Object.keys(a).concat(Object.keys(b)))];
  const ch = all.filter((c) => n0(a[c]) !== n0(b[c])).concat(arr(r.zero).filter((c) => !(c in a) && last.zero.indexOf(c) < 0));
  return { n: ch.length, names: ch.map((c) => nm[c] || c), at: last.at, ms: now - last.at };
}
