// GW 공통 규칙 · 폰 화면의 판단(그리기는 app.js): 보낼 목록 · 지난 전송과 견주기 · 오래 걸리나 · 카드 첫 줄 · 결과 창 글 · 지난 전송
//  앱에만 들어감. 이름은 모두 app… (다른 묶음과 안 겹치게)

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

// ---------- 지금 상태 ----------
// 평소보다 오래 걸리나 → null | { t: "평소 21초, 지금 1분 35초째", w: "1분 35초", stuck: 소식도 끊겼으면 1 }
//  바닥 90초, 14:15 뒤에는 60초(마감이 가까우면 빨리 알림). 지난 걸린 시간의 큰 쪽 5%는 안 봄(가끔 6분 걸린 날이 섞이면 알림이 늦어짐)
function appSlow(p, D, st, now) {
  if (!p || !/^(pending|running)$/.test(str(p.status))) return null;
  const at = +p.at || now, ag = D.misAgent || {}, lim = kst(now).hm >= 14 * 60 + 15 ? 60e3 : 90e3, t0 = +p.startAt - at > 60e3 ? +p.startAt : at; /* PC가 늦게 켜져 맡은 전송은 맡은 때부터 셈 */
  const t = slow(now - t0, st && st.med ? { med: Math.min(st.med, 60e3) } : null, { floor: lim, med: 21e3 }), news = Math.max(at, +p.startAt || 0, +p.progAt || 0, +ag.stepAt > at ? +ag.stepAt : 0);
  return t ? { t: t, w: dur(now - t0), stuck: now - news >= lim ? 1 : 0 } : null;
}
// 끝난 전송에서 알릴 것: MIS 값을 따라간 수 · 0으로 지운 수 · 그 밖 (앱에 없는 품목을 그대로 둔 것은 늘 있어 안 셈) → { n 모두, a: 짧은 글들 }
function appNote(p) {
  const r = (p && p.res) || {}, n = (k) => arr(r[k]).length, etc = n("left") + n("nocode") + n("warn") + n("dlg") + n("late");
  return { n: n("adopt") + n("zero") + etc, a: [n("adopt") ? `MIS 값 따름 ${n("adopt")}` : "", n("zero") ? `0으로 ${n("zero")}` : "", etc ? `알릴 것 ${etc}` : ""].filter(Boolean) };
}
// 마감 뒤 최종 대조: 서버가 적은 것(fin)이 있으면 그것, 없으면(옛 서버) 14:30 뒤에 읽은 MIS 주문현황으로 앱이 견줌. items = 보낸 목록이 없는 옛 전송일 때 쓸 지금 목록
function appFin(D, p0, T, d, items, now) { /* 마감 뒤이면서 이 전송이 끝난 뒤에 읽은 주문만 */
  const p = appBase(p0); if (!p || p.status !== "done") return null; const f = (p0 && p0.fin) || p.fin; if (isObj(f) && f.n > 0) return f;
  const m = D["misOrder." + d], its = isObj(p.req) && isObj(p.req.items) ? p.req.items : items; if (!m || !arr(m.rows).length || !(+m.at >= Math.max(atK(d, DEADLINE), +p.doneAt || 0)) || (now && m.at > now + 10 * 60e3) || !isObj(its)) return null;
  const nm = Object.assign({}, (p.req || {}).names); Object.keys(its).forEach((c) => { if (!nm[c] && T.name[c]) nm[c] = T.name[c]; });
  const r = match(its, m.rows, { names: nm, alt: T.alt }); return r.n ? Object.assign({ at: +m.at }, r) : null;
}
const appBad = (m) => arr(m && m.diff).length + arr(m && m.miss).length;
// 보낸 뒤 앱에서 바꾼 수량(MIS에는 안 들어감) → [{ code, name, app, mis }]. 견줄 값 = 다시 읽어 확인한 MIS 수량(misKnown.q). 보낸 목록에 없던 품목을 새로 넣은 것도 봄
function appAfter(T, inp, known, p0, d) {
  const p = appBase(p0), k = known || {}, q = isObj(k.q) ? k.q : {}, sent = p && isObj(p.req) && isObj(p.req.items) ? p.req.items : null, sum = {}, nm = {}, out = [];
  if (!p || p.status !== "done" || p.date !== d || k.date !== d || !(p0.mode === "check" || k.at >= (p.at || 0))) return out;
  Object.keys(T.by).forEach((n) => { const c = appCode(T.by[n], d), v = n0(((inp || {})[n] || {}).o); if (!c) return; sum[c] = (sum[c] || 0) + v; if (!nm[c] || v > 0) nm[c] = n; });
  Object.keys(sum).forEach((c) => {
    const has = c in q, mis = has ? n0(q[c]) : 0; if (!has && !(sent && !(c in sent) && sum[c] > 0)) return; /* 보냈는데 MIS에서 못 찾은 코드는 결과 글이 따로 말함 */
    if (Math.abs(sum[c] - mis) > 1e-9) out.push({ code: c, name: nm[c], app: sum[c], mis: mis });
  });
  return out;
}

// ---------- 카드 첫 줄 ----------
// 두 줄이 되면 카드가 커지므로(KM은 작은 카드를 좋아함) 자세한 글부터 대어 보고 자리에 들어가는 첫 글을 씀. 자리(px)와 글 폭은 앱이 재서 줌 · 못 재면 어림(12px 글씨)
const appW = (s) => str(s).split("").reduce((a, c) => a + (/[가-힣]/.test(c) ? 11.6 : /\d/.test(c) ? 7.3 : /[ :·/.,()I]/.test(c) ? 3.3 : /[MW⚠⏹✓]/.test(c) ? 10.8 : 8), 0);
const appFit = (room, wide, a) => a.find((s) => s && (wide || appW)(s) <= room) || a[a.length - 1];
// 원인 이름이 길어 한 줄에 안 들어가는 것만 짧게
const APP_C = { gwpw: "GW 비밀번호 없음", gwbad: "GW 비밀번호가 다름", gwchg: "GW 비밀번호 변경 필요", gwdup: "GW 중복 로그인", pair: "PC 등록 안 됨", gwlock: "GW 로그인 쉬는 중", gwmenu: "경영정보를 못 찾음", nogroup: "MIS에 없는 품목", nocode: "품목코드 없음", mismatch: "저장 수량이 다름", unsure: "저장 확인 못 함", stale: "MIS 화면이 안 바뀜", sheet: "시트 연결 안 됨", script: "프로그램 못 받음", slow: "시간 안에 못 끝냄", empty: "MIS가 빈 표를 줌", yield: "순서를 비켜 줌", session: "MIS 연결 끊김", busy: "다른 입력 도는 중", dialog: "처음 보는 확인창", save: "시트 저장 못 함", deadline: "주문 시간 지남", unknown: "까닭 모를 멈춤" };
//  o = { ms: 앱의 misState(), after: appAfter 결과, fin, slow: appSlow, prog: 지금 단계 글, H: health 결과, seen: '확인했어요'를 누른 전송 번호, minVer, room: 한 줄 자리(px), wide: 글 → 폭(px) }
//  → { k 무엇, st 글, cls "" | ok | bad | run, tap 1이면 눌러서 봄 }. 평소에는 글 없음(11/13 KM)
const appLn = (k, st, cls, tap) => ({ k: k, st: st, cls: cls || "", tap: tap ? 1 : 0 });
const appAgo = (t) => t.replace(/(\d+)시간(?: \d+분)? 전/g, (m, h) => (h >= 48 ? `${Math.floor(h / 24)}일 전` : `${h}시간 전`)).replace(/(\d+분) \d+초 전/g, "$1 전"); /* 폰에서는 짧게: '11시간 20분 전' → '11시간 전', '3분 12초 전' → '3분 전', 이틀이 넘으면 'N일 전' */
const appSig = (D, now) => { const at = pcAt(D); return at ? appAgo(ago(now - at)) : "없음"; };
const appOn = (D, now) => now - pcAt(D) < 20 * 60e3;
function appLine(D, now, o) {
  const x = o || {}, ms = x.ms || {}, p = ms.p, t = kst(now), L = appLn, F = (...a) => appFit(x.room || 150, x.wide, a); if (!p) return appIdle(D, now, x, F);
  const hm = hhmm(p.doneAt || now), sv = +p.saved || 0, tot = +p.total || 0, cnt = tot ? `${sv}/${tot}개` : p.saved == null ? "" : `${sv}개`, chk = p.mode === "check", k = str(p.code) || code(p.text), sig = appSig(D, now);
  if (ms.st === "run" || ms.st === "wait") {
    if (p.status === "cancel") return L("cancel", F("취소하는 중 · 넣던 그룹까지만", "취소하는 중"), "run");
    if (ms.st === "wait") return L("off", F(`PC 켜면 자동 입력 · 마지막 신호 ${sig}`, "PC 켜면 자동 입력"), "run", 1);
    if (x.slow) { const w = x.slow.stuck ? "멈춘 것 같아요" : "오래 걸려요"; return L(x.slow.stuck ? "stuck" : "slow", F(`${w} · ${x.slow.t}`, `${w} · ${x.slow.w}째`, w), x.slow.stuck ? "bad" : "run", 1); }
    if (p.status === "pending" && !x.prog) return now - p.at > 30e3 ? L("late", F(`PC가 아직 안 가져감 · 마지막 신호 ${sig}`, `PC가 아직 안 가져감 · ${dur(now - p.at)}째`, "PC가 아직 안 가져감"), "run", 1) : L("send", "매장 PC로 보내는 중", "run");
    const m = /전체\s*(\d+)\s*\/\s*(\d+)/.exec(str(x.prog)); return L("run", chk ? "MIS와 대조하는 중" : m ? `입력중 ${m[1]}/${m[2]}개` : "입력중", "run");
  }
  if (ms.st === "ok" || (chk && ms.st === "bad" && isObj(p.chk))) { /* 대조가 끝났으면 done 이든 error(다른 것이 있음)든 견준 결과를 말함 */
    const c = p.chk || {}, n = arr(x.after).length, over = t.hm >= DEADLINE;
    if (chk) return appBad(c) ? L("chk", F(`⚠ ${hm} MIS와 ${appBad(c)}개 다름`, `⚠ MIS와 ${appBad(c)}개 다름`), "bad", 1) : L("chk", c.n ? F(`✓ ${hm} MIS와 ${c.n}개 모두 같음`, `✓ MIS와 ${c.n}개 모두 같음`) : `✓ ${hm} MIS와 대조함`, "ok", 1);
    if (n && !(x.fin && over)) return L("after", over ? F(`⚠ 전송 뒤 바꾼 수량 ${n}개 · MIS엔 안 들어감`, `⚠ MIS에 안 들어간 수량 ${n}개`, `⚠ MIS에 안 들어감 ${n}개`) : F(`⚠ 전송 뒤 바꾼 수량 ${n}개 · 다시 전송`, `⚠ 전송 뒤 바꾼 수량 ${n}개`), "bad", 1);
    if (x.fin) return appBad(x.fin) ? L("fin", F(`⚠ MIS 최종 주문과 ${appBad(x.fin)}개 다름`, `⚠ MIS 최종 ${appBad(x.fin)}개 다름`), "bad", 1) : L("fin", F(`✓ MIS 최종 주문과 ${x.fin.n}개 모두 같음`, "✓ MIS 최종 주문과 모두 같음", "✓ MIS 최종 주문과 같음"), "ok", 1);
    const m = appNote(p), one = `✓ ${hm} 저장 완료 ${cnt}`.trim(); return L("ok", m.n ? F([one].concat(m.a.slice(0, 2)).join(" · "), `✓ ${hm} 저장 완료 · 알릴 것 ${m.n}개`, `✓ 저장 완료 · 알릴 것 ${m.n}개`) : F(p.doneAt > p.at ? `${one} · ${dur(p.doneAt - p.at)}` : "", one, `✓ 저장 완료 ${cnt}`.trim()), "ok", 1);
  }
  if (ms.cancelled || (p.status === "error" && k === "cancel")) return L("stop", sv ? F(`⏹ ${hm} 전송 취소 · ${sv}개는 들어감`, `⏹ 전송 취소 · ${sv}개는 들어감`) : F(appNil(p) ? `⏹ ${hm} 전송 취소 · MIS는 그대로` : "", `⏹ ${hm} 전송 취소`), "", 1);
  if (p.status !== "error") return ms.st === "bad" ? L("stale", F(appOn(D, now) ? "" : `⚠ PC 응답 없음 · 신호 ${sig}`, "⚠ PC 응답 없음 · 눌러서 보기", "⚠ PC 응답 없음"), "bad", 1) : L("", "");
  if (chk) return L("bad", F(`${hm} MIS와 대조 못 함 · ${codeOf(k).t}`, `${hm} MIS와 대조 못 함`), "", 1); /* 앞 전송 결과는 그대로라 빨강 아님 */
  if (p.unsure) return L("bad", sv && sv < tot && k === "unsure" ? F(`⚠ ${hm} ${cnt} 저장 · ${tot - sv}개는 확인 못 함`, `⚠ ${cnt} 저장 · ${tot - sv}개는 모름`) : sv ? F(`⚠ ${hm} ${cnt}까지 넣고 끊김 · 확인 필요`, `⚠ ${hm} ${cnt}까지 넣고 끊김`, `⚠ ${cnt}까지 넣고 끊김`) : F(`⚠ ${hm} 어디까지 들어갔는지 모름`, "⚠ 어디까지 들어갔는지 모름"), "bad", 1);
  if (sv) return L("bad", sv < tot ? F(`⚠ ${hm} ${cnt}만 저장 · 확인 필요 ${tot - sv}개`, `⚠ ${cnt}만 저장 · 확인 ${tot - sv}개`, `⚠ ${cnt}만 저장`) : F(`⚠ ${hm} ${cnt} 저장 · 확인할 것 있음`, `⚠ ${cnt} 저장 · 확인할 것 있음`, `⚠ ${cnt} 저장 · 확인`), "bad", 1);
  return L("bad", F(`⚠ ${hm} 확인 필요 · ${codeOf(k).t}`, `⚠ ${hm} ${codeOf(k).t}`, `⚠ ${hm} ${APP_C[k] || codeOf(k).t}`, `⚠ ${codeOf(k).t}`, `⚠ ${APP_C[k] || codeOf(k).t}`), "bad", 1);
}
const appNil = (p) => p.saved === 0 || /시작하기 전|아무것도/.test(str(p.text)); /* 아무것도 안 넣고 멈춤 */
// 지난 발주일(4일 안) 전송이 실패로 끝났거나 끝을 못 낸 채인가 → null | { p, day, end }
function appPast(D, now, seen) {
  const p = D.misPush || {}, T = kst(now).day, st = str(p.status); if (!isDay(p.date) || p.date >= T || diffDay(p.date, T) > 4 || p.id === seen || p.mode === "check" || !/^(error|pending|running|cancel)$/.test(st)) return null;
  return st === "error" && !p.unsure && codeOf(str(p.code) || code(p.text)).lv === 0 ? null : { p: p, day: diffDay(p.date, T) === 1 ? "어제" : mdw(p.date), end: st === "error" };
}
// 오늘 전송이 없을 때는 급한 것 하나만: ① 지난 발주일 전송이 실패로 끝난 채 ② 발주 보낼 준비가 안 됨(09:00~14:30) ③ 마감 매출·어제 자료를 못 읽음 ④ 확장이 옛 판
const APP_S = { recv: "입고", orders: "주문현황", gross: "매출", menu: "메뉴 판매", sets: "세트 판매", xfer: "이동" };
const appData = (H) => H.rows.filter((r) => KINDS[r.k] && (r.s === "bad" || (r.s === "warn" && r.k !== "xfer"))).sort((a, b) => (a.s === b.s ? b.w - a.w : a.s === "bad" ? -1 : 1));
function appIdle(D, now, o, F) {
  const x = o || {}, t = kst(now), pa = appPast(D, now, x.seen), v = { minVer: x.minVer }, L = appLn;
  if (pa) { const w = pa.end ? "실패로 끝남" : "끝나지 않음"; return L("past", F(`⚠ ${pa.day} ${hhmm(pa.p.doneAt || pa.p.at)} 전송이 ${w}`, `⚠ ${pa.day} 전송이 ${w}`, `⚠ ${md(pa.p.date)} 전송이 ${w}`), "bad", 1); }
  const H = x.H || health(D, now, v), rs = appData(H), nm = rs.map((r) => APP_S[r.k]).join("·"), all = rs.length > 1 ? `자료 ${rs.length}가지` : nm, gone = (w) => F(w ? `⚠ 어제 ${nm} 못 읽음 · ${w}` : "", `⚠ 어제 ${nm} 못 읽음`, `⚠ 어제 ${all} 못 읽음`, "⚠ 어제 자료 못 읽음");
  if (t.dow !== 0 && t.hm >= 9 * 60 && t.hm < DEADLINE) {
    const c = precheck(D, now, v), at = pcAt(D); if (!c.ok && c.k === "pcoff") return L("pcoff", F(at ? `매장 PC 신호 없음 · 마지막 ${appSig(D, now)}` : "", at ? `매장 PC 신호 없음 · ${appSig(D, now)}` : "", "매장 PC 신호 없음"), now - at > 3600e3 || c.left < 90 ? "bad" : "", 1);
    if (!c.ok && c.k !== "ver") return L("pre", rs.length && c.left > 150 && /^(hang|nowin)$/.test(c.k) ? gone(c.text) : F(`⚠ 보낼 준비 안 됨 · ${c.text}`, `⚠ ${c.text}`, `⚠ ${APP_C[c.k] || "보낼 준비 안 됨"}`), "bad", 1); /* 아침에 창이 한 번 멈춘 것은 '무엇이 안 됐나'(어제 매출)부터 */
  }
  if (H.rows.some((r) => r.k === "close" && r.s === "bad")) return L("close", "⚠ 오늘 마감 매출 못 읽음", "bad", 1);
  if (rs.length) return rs.some((r) => r.s === "bad") ? L("data", gone(), "bad", 1) : L("data", F(`어제 ${nm} 아직 안 들어옴`, `어제 ${all} 안 들어옴`, "어제 자료 안 들어옴"), "", 1);
  return H.rows.some((r) => r.k === "pc" && r.s === "warn" && /확장/.test(r.why)) ? L("ver", "매장 PC 확장이 옛 판", "", 1) : L("", "");
}

// ---------- 눌러서 보는 창 ----------
// 공통 표의 할 일은 알림·확장에서도 쓰려고 짧게 끝남('…[저장]', '…직접 넣기') → 폰에서는 문장마다 존댓말로
const appPol = (s) => str(s).split(/\.\s+/).map((x) => (/\]$/.test(x) ? josa(x, "을", "를") + " 눌러 주세요" : x.replace(/넣기$/, "넣어 주세요").replace(/켜기$/, "켜 주세요").replace(/(끊긴|느린) 것$/, "$1 것 같아요").replace(/(확인|허용|저장)$/, "$1해 주세요").replace(/프로그램을 고쳐야 해요$/, "$&. 이 화면을 찍어 보내 주세요"))).join(". ");
// 다음에 할 일 한 줄. MIS 자체가 안 열리는데 'MIS에 직접 넣기'라고 하지 않음
const appDo = (k, left) => { const s = advice(k, { kind: "order", left: left }); return /^(vpn|mislogin)$/.test(k) ? s.replace(/급하면 MIS에 직접 넣기$/, "다른 PC에서 MIS가 열리면 목록을 복사해 직접 넣기").replace(/기다리지 말고 MIS에 직접 넣는 것이 안전해요$/, "다른 PC에서 MIS가 열리면 목록을 복사해 직접 넣고, 안 열리면 업체나 구매팀에 전화로 넣어 주세요") : s; };
const APP_TEL = "주문 마감이 지났어요. 다른 품목은 업체나 구매팀에 전화로 확인해 주세요";
const appBtn = (s) => s.replace(/다시 \[GW 전송\]/g, "[GW 전송]").replace(/\[GW 전송\]을/g, "[다시 보내기]를").replace(/\[GW 전송\]/g, "[다시 보내기]"); /* 이 창의 단추 이름으로 */
const appNo = (r) => arr(r.miss).length > 0 && arr(r.dlg).some((t) => /할 수 없|불가|중지|단종|품절|부족|아닙니다|초과|넘(었|습)/.test(t)); /* MIS가 안 받은 품목: 다시 보내도 같음 */
const appList = (a, f, n) => a.slice(0, n || 12).map(f).join("\n") + (a.length > (n || 12) ? `\n외 ${a.length - (n || 12)}개` : "");
// "안 들어간 품목 2개: 가, 나" → { t: "안 들어간 품목 2개", x: "가⏎나" } (세어 보고 개수가 맞을 때만 한 줄에 하나씩 — 이름에 쉼표가 있을 수 있음)
const appSplit = (s) => {
  const i = s.indexOf(": "); if (!(i > 0 && i < 40)) return { t: "", x: s };
  const t = s.slice(0, i), x = s.slice(i + 2).replace(" · 지우려면", "\n지우려면"), a = x.split(", "); return { t: t, x: a.length > 1 && +(/(\d+)개$/.exec(t) || [])[1] === a.length ? a.join("\n") : x };
};
// 옛 스크립트(res 없음)의 결과 글에서 안 들어간 품목: "[그룹] 품목 앱 3 / MIS 2"
const appMiss = (text) => str(text).split("\n").map((s) => { const m = /^\s*(?:\[[^\]]*\]\s*)?(.+?)\s+앱\s+(\S+)\s*\/\s*MIS\s+(\S+)/.exec(s); return m ? `${m[1]} (앱 ${m[2]} · MIS ${/^\d|없음/.test(m[3]) ? m[3] : "확인 못 함"})` : ""; }).filter(Boolean);
// 아직 안 들어간 줄만(목록 복사용): 다시 읽어 확인한 MIS 수량과 같은 것은 뺌
const appRemain = (lines, known, p, d) => { const q = known && known.date === d && isObj(known.q) && p && known.at >= (p.at || 0) ? known.q : null; return q ? lines.filter((l) => !(l.code in q) || n0(q[l.code]) !== n0(l.q)) : lines; };
const appPairs = (m, put) => {
  if (arr(m.miss).length) put(`MIS에 없는 품목 ${m.miss.length}개`, appList(m.miss, (r) => `${r.name} ${r.app}`));
  if (arr(m.diff).length) put(`수량이 다른 품목 ${m.diff.length}개`, appList(m.diff, (r) => `${r.name} 앱 ${r.app} · MIS ${r.mis}`));
  if (arr(m.extra).length) put(`MIS에만 있는 품목 ${m.extra.length}개`, appList(m.extra, (r) => `${r.name} ${r.mis}`));
};
// → { k, head 첫 줄, lv 0 보통·2 빨강, left 마감까지 분(상관없는 일이면 null), do 할 일, rows: [{ t, x }], raw MIS·PC가 적은 글, code 원인, 단추: again 다시 보내기 · copy 목록 복사 · seen 확인했어요 }
const appSheet = (D, now, o) => { const s = appSheet0(D, now, o); s.do = appPol(s.do); return s; };
function appSheet0(D, now, o) {
  const x = o || {}, ms = x.ms || {}, ln = appLine(D, now, x), k = ln.k, left = leftMin(now), rows = [], put = (t, s) => { if (s) rows.push({ t: t, x: s }); }, pa = k === "past" ? appPast(D, now, x.seen) : null, p = pa ? pa.p : ms.p;
  const out = { k: k, head: "", lv: ln.cls === "bad" ? 2 : 0, left: null, do: "", rows: rows, raw: "", code: "", again: 0, copy: 0, seen: 0 }, v = { minVer: x.minVer }, at = pcAt(D);
  const sig = () => put("매장 PC 마지막 신호", at ? `${kst(at).day === kst(now).day ? "" : mdw(kst(at).day) + " "}${hhmm(at)} (${appAgo(ago(now - at))})` : "받은 적 없음");
  /* 전송이 없을 때의 알림 */
  if (k === "pcoff" || k === "pre") { const c = precheck(D, now, v); put("까닭", c.why); put("아직 안 들어온 자료", appData(x.H || health(D, now, v)).map((r) => APP_T[r.k] || r.t).join(" · ")); return Object.assign(out, { head: c.text, do: left > 150 ? appDo(c.k, left).replace(/\. (급하면|다른 PC에서) [^.]*$/, "") : appDo(c.k, left), left: left, copy: 1 }); } /* 이른 아침에는 고칠 틈이 있음 */
  if (/^(data|close|ver)$/.test(k)) {
    const H = x.H || health(D, now, v), rs = k === "data" ? appData(H) : H.rows.filter((r) => r.k === (k === "ver" ? "pc" : "close")); rs.forEach((r) => put(`${APP_T[r.k] || r.t} · ${r.v}`, r.why)); if (k === "data") put("발주 추천", "들어온 날까지의 자료로 계산해요");
    const g = k === "close" ? runStat(D.gwRuns, now).gross : null; if (g && g.c && kst(g.lastBad).day === kst(now).day) put("까닭", `${hhmm(g.lastBad)} ${codeOf(g.c).t}`);
    return Object.assign(out, { head: k === "ver" ? "매장 PC 확장이 옛 판이에요" : k === "close" ? "오늘 마감 매출을 아직 못 읽었어요" : `아직 안 들어온 자료가 ${rs.length}가지예요`, do: (rs[0] || {}).do || "" });
  }
  if (!p) return out;
  const say = pushSay(p, { now: now, left: left }), sv = +p.saved || 0, tot = +p.total || 0, r = isObj(p.res) ? p.res : {}, wait = dur(Math.max(0, now - (+p.at || now))), err = p.status === "error", gd = D.gwDiag || {};
  out.raw = str(p.text).trim(); if (gd.diagMsg && gd.at >= (p.at || 0) && err && say.code !== "cancel") out.raw += `${out.raw ? "\n\n" : ""}매장 PC 진단: ${gd.diagMsg}`;
  if (err) out.code = say.code;
  say.lines.forEach((s) => { const l = appSplit(s); if (/저장 확인 못 함/.test(l.x)) l.t = l.t.replace("안 들어간", "확인할"); rows.push(l); }); /* 들어갔을 수도 있는 품목을 '안 들어감'이라고 하지 않음 */ if (arr(r.late).length) put(`보내는 사이 앱에서 바뀌어 안 넣은 품목 ${r.late.length}개`, appList(r.late, str));
  if (err && !p.res && say.code !== "cancel") { const m = appMiss(p.text); if (m.length) put(`확인할 품목 ${m.length}개`, appList(m, str)); }
  if (pa) return Object.assign(out, { head: pa.end ? `${pa.day} ${hhmm(p.doneAt || p.at)} 전송 · ${codeOf(say.code).t}${tot ? ` · ${tot}개 중 ${sv}개 저장` : ""}` : `${pa.day} ${hhmm(p.at)} 전송이 끝나지 않았어요`, do: "그날 주문이 다 들어갔는지 MIS 주문현황에서 확인해 주세요", seen: 1 });
  if (k === "off" || (k === "stale" && !appOn(D, now))) { sig(); put("보낸 때", `${hhmm(p.at)} (${appAgo(ago(now - p.at))})`); if (left > 12) put("켜지면", "14:30까지는 스스로 이어서 넣어요"); return Object.assign(out, { head: "매장 PC가 꺼져 있는 것 같아요", do: appDo("pcoff", left), left: left, copy: 1 }); }
  if (/^(send|late|slow|stuck|run|stale|cancel)$/.test(k)) {
    sig(); put(x.slow && x.slow.stuck ? "마지막으로 하던 일" : "지금 하는 일", str(x.prog)); const why = /^(late|stuck|stale)$/.test(k);
    return Object.assign(out, { head: k === "late" ? `매장 PC가 아직 안 가져갔어요 · ${wait}째` : k === "stale" ? `매장 PC가 ${wait}째 끝을 못 냈어요` : x.slow ? `${x.slow.stuck ? "멈춘 것 같아요" : "평소보다 오래 걸려요"} · ${x.slow.t}` : say.head, left: why || x.slow ? left : null, copy: why || x.slow ? 1 : 0, again: k === "stale" ? 1 : 0,
      do: !why ? (x.slow ? "아직 넣는 중이에요. 끝나면 여기에 결과가 떠요" : "") : left <= 12 ? appDo("hang", left) : "매장 PC 화면을 봐 주세요. 알림창이 떠 있으면 [확인]을 누르고, 크롬이 닫혀 있으면 켜 주세요. 급하면 MIS에 직접 넣기" });
  }
  const f = isObj(x.fin) ? x.fin : null, c = isObj(p.chk) ? p.chk : null, fin = () => { if (!f) return; put("MIS 최종 주문과 대조", `${f.at ? hhmm(f.at) + " · " : ""}${f.n}개 ${appBad(f) ? `중 ${appBad(f)}개 다름` : "모두 같음"}`); appPairs(f, put); };
  if (k === "chk") { const n = appBad(c); if (c) appPairs(c, put); return Object.assign(out, { head: c && c.n ? (n ? `MIS와 다른 품목 ${n}개` : `MIS와 ${c.n}개 모두 같아요`) : ln.st, do: !n ? "" : left > 0 ? "앱 수량이 맞으면 [다시 보내기], MIS 값이 맞으면 그대로 두면 돼요" : APP_TEL, again: n && left > 0 ? 1 : 0, left: n ? left : null }); }
  if (k === "after") { rows.unshift({ t: "MIS에는 안 들어감", x: appList(arr(x.after), (a) => `${a.name} 앱 ${a.app} · MIS ${a.mis}`, 20) }); return Object.assign(out, { head: `전송 뒤 앱에서 바꾼 수량이 ${arr(x.after).length}개 있어요`, do: left > 0 ? "[다시 보내기]를 누르면 MIS가 앱 수량으로 맞춰져요" : "주문 마감이 지났어요. 꼭 바꿔야 하면 업체나 구매팀에 전화로 말해 주세요", again: left > 0 ? 1 : 0, left: left }); }
  if (k === "stop") { /* 취소: 이미 들어간 품목을 이름과 함께 (다시 읽어 확인한 MIS 수량이 보낸 수량과 같은 것) */
    const q = (D.misKnown || {}).date === p.date && D.misKnown.at >= (p.at || 0) ? D.misKnown.q || {} : {}, its = (p.req || {}).items || {}, nm = (p.req || {}).names || {}, inn = Object.keys(its).filter((c) => n0(its[c]) > 0 && n0(q[c]) === n0(its[c]));
    if (sv && inn.length) rows.unshift({ t: `MIS에 이미 들어간 품목 ${inn.length}개`, x: appList(inn, (c) => `${nm[c] || c} ${its[c]}`) });
    return Object.assign(out, { head: `${p.doneAt ? hhmm(p.doneAt) + " " : ""}전송을 취소했어요${sv ? ` · ${tot ? tot + "개 중 " : ""}${sv}개는 MIS에 들어감` : appNil(p) ? " · MIS는 그대로" : ""}`, lv: 0, do: left <= 0 ? codeOf("deadline").d : sv ? "다시 보내면 이미 들어간 품목은 건너뛰고 남은 것만 넣어요" : "필요하면 [다시 보내기]를 눌러 주세요", again: left > 0 ? 1 : 0, left: left });
  }
  if (err && p.mode === "check") { const b = appBase(p); put("앞 전송", `${b.doneAt ? hhmm(b.doneAt) + " · " : ""}${b.total ? `${b.total}개 중 ${b.saved || 0}개 저장` : "그대로"}`); return Object.assign(out, { head: `MIS와 대조하지 못했어요 · ${codeOf(say.code).t}`, do: "앞에 보낸 발주는 그대로예요. 조금 뒤 다시 대조하거나 MIS 주문현황에서 확인해 주세요" }); }
  if (err) {
    const all = sv && sv === tot && !p.unsure, no = !all && left > 0 && appNo(r), part = sv && !all && !no && !p.unsure && !/^no(group|code)$/.test(say.code) && left > 0, d = appBtn(appDo(say.code, left)).replace(part ? "를 누르고, 또 멈추면" : "", part ? "를 누르면 남은 것만 넣어요. 또 멈추면" : "");
    if (part && !/것만 넣어요/.test(d)) put("다시 보내면", "이미 들어간 품목은 건너뛰고 남은 것만 넣어요");
    return Object.assign(out, { head: say.head, do: all ? "보낸 품목은 모두 들어갔어요. 아래 글만 확인해 주세요" : no ? "MIS가 안 받은 품목이라 다시 보내도 같을 수 있어요. 아래 MIS 안내를 보고 그 품목만 MIS에서 직접 확인해 주세요" : d, again: say.code === "deadline" || left <= 0 ? 0 : 1, copy: all ? 0 : 1, left: all ? null : left });
  }
  if (k === "fin" && appBad(f)) Object.assign(out, { head: `MIS 최종 주문과 ${appBad(f)}개가 달라요`, do: APP_TEL }); else out.head = say.head;
  fin(); return out;
}

// ---------- 지난 전송 ----------
// 최근 것이 앞 → [{ id, d 날짜, at, t 시각, s ok|warn|bad|none, text, why }]. 날짜별 기록(gwPush)이 없는 날은 실행 기록(gwRuns)에서
function appHist(D, now, max) {
  const out = [], have = {}, add = (e, d) => {
    if (!isObj(e) || have[e.id] || !(e.doneAt || e.at)) return; have[e.id] = 1;
    const ok = e.st === "done", k = ok ? "" : str(e.code) || code(e.text), C = codeOf(k), cnt = e.total ? `${+e.saved || 0}/${e.total}개 저장` : e.n ? `${e.n}개` : "저장", sec = e.doneAt > e.at ? dur(e.doneAt - e.at) : "";
    out.push({ id: e.id, d: d, at: +e.doneAt || +e.at, t: hhmm(e.doneAt || e.at), s: ok ? "ok" : C.lv === 2 || e.unsure ? "bad" : C.lv ? "warn" : "none", text: (ok ? [e.mode === "check" ? "MIS와 대조함" : cnt, sec] : [C.t, +e.saved ? cnt : ""]).filter(Boolean).join(" · "), why: ok ? "" : str(e.text) });
  };
  Object.keys(D || {}).forEach((k) => { const m = /^gwPush\.(\d{4}-\d\d-\d\d)$/.exec(k); if (m) arr((D[k] || {}).list).forEach((e) => add(e, m[1])); });
  const p = (D && D.misPush) || {}; if (/^(done|error)$/.test(str(p.status))) add(Object.assign({}, p, { st: p.status }), p.date);
  runList(D && D.gwRuns).forEach((r) => { if (r.k === "push" || r.k === "check") add({ id: r.id, mode: r.k === "check" ? "check" : "", at: r.t0, doneAt: r.t1, st: r.ok ? "done" : "error", saved: r.n, total: r.m, code: r.c, text: r.s }, kst(r.t1).day); });
  return out.sort((a, b) => b.at - a.at).slice(0, max || 20);
}

// ---------- 상황판 ----------
// health 줄 → 화면 줄 { k, t, sub 까닭, v, s, do }. 이름은 앱이 쓰던 말로 · '아직 때가 아님'(wait)은 회색(초록 아님)
//  이틀 넘게 끊긴 자료는 이른 아침이어도 빨강(예전 상황판과 같음 — 아침 10시 알림이 이 빨강을 보고 감)
const APP_T = { pc: "매장 PC 연결", push: "발주 전송", gross: "실제 매출", xfer: "이동현황" };
const APP_P = { ok: "완료", warn: "오래 걸림", bad: "확인 필요" }; /* 전송 줄은 글이 길어 값 자리에는 한마디만, 글은 아래 줄로 */
function appHealth(D, now, o) {
  const H = health(D, now, o), mp = D.misPush || {}, RANK = { bad: 0, warn: 1 }, why = (r) => (r.k === "push" && /^(error|done)$/.test(str(mp.status)) && /지금 .+째$/.test(r.why) ? "" : r.why); /* 이미 끝난 전송에 '지금 몇 분째'는 안 붙임 */
  /* 맨 위 한 줄: 급한 것 둘의 까닭 */
  const pb = H.rows.filter((r) => r.s in RANK).sort((a, b) => RANK[a.s] - RANK[b.s] || b.w - a.w), line = pb.length ? pb.slice(0, 2).map((r) => `${APP_T[r.k] || r.t} ${why(r) || r.v}`).join(" · ") + (pb.length > 2 ? ` 외 ${pb.length - 2}가지` : "") : "모두 정상";
  const rows = H.rows.map((r) => {
    const st = KINDS[r.k] && r.k !== "xfer" && r.s !== "ok" ? kindState(D, r.k, now) : null, cut = st && st.have && diffDay(st.have, st.to) > 2;
    const p = r.k === "push" && (D.misPush || {}).status && !/아직 없음/.test(r.v), v = !p ? r.v : r.s !== "ok" ? APP_P[r.s] : /^(pending|running|cancel)$/.test(D.misPush.status) ? "보내는 중" : D.misPush.status === "error" ? "취소" : APP_P.ok;
    return { k: r.k, t: APP_T[r.k] || r.t, sub: p ? [r.v, why(r)].filter(Boolean).join(" · ") : r.why, v: appAgo(v), s: cut ? "bad" : r.s === "wait" ? "none" : r.s, do: appPol(r.do) };
  });
  return { score: H.score, line: appAgo(line), rows: rows, H: H };
}

// ---------- 보내기 잠금 ----------
// '막았을 것' 셈 { 날: { "칸|자격": 수 } } → 지난 7일 { n 모두, rows: [{ t 무엇, n }] } (많은 것이 앞)
const APP_L = [[/^misPush/, "발주 전송"], [/^input\./, "재고·발주 수량"], [/^misKnown/, "MIS 대조값"], [/^master\./, "품목표"], [/^btnLock/, "비밀번호"], [/^restore/, "자료 되돌리기"]];
function appLock(log, now) {
  const from = addDay(kst(now).day, -6), by = {}; let n = 0;
  Object.keys(isObj(log) ? log : {}).forEach((d) => { if (isDay(d) && d >= from) Object.keys(log[d] || {}).forEach((k) => { const t = (APP_L.find((x) => x[0].test(k)) || ["", "그 밖"])[1], q = n0(log[d][k]); by[t] = (by[t] || 0) + q; n += q; }); });
  return { n: n, rows: Object.keys(by).map((t) => ({ t: t, n: by[t] })).sort((a, b) => b.n - a.n) };
}
