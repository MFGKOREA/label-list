// GW 에이전트 서버 시험 바탕 (gw-*.mjs 가 씀): 진짜 Code.gs 를 가짜 구글(sim.mjs)에서 돌리고 시계를 손으로 돌림
//  사용: node order-src/test/gas/gw-guard.mjs [Code.gs 경로]   (자료는 모두 지어낸 것 · 바깥 주소는 안 부름)
import { load } from "./sim.mjs";
import { G as C } from "../gw/core/_gwc.mjs";
import { EXT, PLAN } from "../gw/core/_world.mjs";
export { C, EXT, PLAN };
export const CODE = process.argv[2] || new URL("../../../apps-script/order/Code.gs", import.meta.url).pathname;
export const T = "2026-11-18", Y = "2026-11-17"; // 수요일 · 그 앞날
export const at = (d, hm) => Date.parse(`${d}T${hm.length === 5 ? hm + ":00" : hm}+09:00`), MIN = 60e3, SEC = 1e3;
let n = 0, bad = 0;
export const ok = (name, cond, more) => { n++; if (cond) return; bad++; console.log(`✗ ${name}${more !== undefined ? "\n    " + String(typeof more === "string" ? more : JSON.stringify(more)).slice(0, 700) : ""}`); };
export const eq = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), { got, want });
export const done = (title) => { console.log(`${bad ? "✗" : "✓"} ${title}: ${n - bad}/${n}`); process.exit(bad ? 1 : 0); };
export const quiet = (fn) => { const e = console.error; console.error = () => {}; try { return fn(); } finally { console.error = e; } }; // 일부러 낸 오류가 시험 글을 덮지 않게

// 매장 하나: 서버 + 폰(옛·새) + 매장 PC(확장 1.19.2 · mis-agent · mis-sales). o = { now, props, quiet: 1 이면 빈 시트 }
export function world(o = {}) {
  const g = load(o.code || CODE), clock = { now: o.now || at(T, "13:00") }, R = Date;
  g.ctx.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(clock.now); } static now() { return clock.now; } };
  g.hooks.sleep = (ms) => { clock.now += ms; }; g.hooks.now = () => clock.now; Object.assign(g.props, o.props || {});
  const wrote = [], ws = g.ctx.writeSheet_; g.ctx.writeSheet_ = (k, v) => { wrote.push(k); return ws(k, v); }; // 시트에 쓴 칸 이름 차례
  const w = {
    g, clock, wrote, get now() { return clock.now; }, tick(ms) { clock.now += ms; return w; }, set(d, hm) { clock.now = at(d, hm); return w; },
    post: (b) => g.post(b), st: (q) => g.get({ api: "1", status: "1", ...(q || {}) }), peek: (k) => (g.ctx.readKeys_([k]) || {})[k], see: (k) => { const d = g.get({ api: "1", keys: k }).data; return d ? d[k] : undefined; },
    mp: () => w.peek("misPush") || {}, sp: () => w.peek("salesPush") || {}, runs: () => ((w.peek("gwRuns") || {}).list || []), day: (d) => w.peek("gwPush." + (d || T)) || { list: [] },
    // 옛 폰 화면: 바뀐 칸만 보냄 (목록 없음). 새 폰 화면: 통째로 · 보낸 목록(req)과 보낸 때(sent)
    pressOld: (more, k) => g.post({ action: "merge", key: "misPush", patch: { date: C.kst(clock.now).day, id: clock.now, at: clock.now, status: "pending", n: 3, by: null, startAt: null, doneAt: null, text: null, prog: null, saved: null, total: null, ...more }, ...(k || {}) }),
    press: (items, more, k) => { const T = C.kst(clock.now).day, q = C.req(T, Object.keys(items).map((c) => ({ code: c, name: "품목" + c, q: items[c] }))); return g.post({ action: "set", key: "misPush", value: { date: T, id: clock.now, at: clock.now, sent: clock.now, status: "pending", n: q.n, req: { ...q, names: Object.fromEntries(Object.keys(items).map((c) => [c, "품목" + c])) }, ...more }, ...(k || {}) }); },
    cancel: (k) => g.post({ action: "merge", key: "misPush", patch: { status: "cancel", cancelAt: clock.now }, ...(k || {}) }),
    // 매장 PC
    claim: (id, by, key, k) => g.post({ action: "claim", key: key || "misPush", id, by, startAt: clock.now, ...(k || {}) }),
    prog: (id, by, prog, more) => g.post({ action: "prog", key: "misPush", id, by, prog, progAt: clock.now, ...(more || {}) }),
    end: (id, by, patch, also, k) => g.post({ action: "merge", key: "misPush", patch: { doneAt: clock.now, prog: null, ...patch }, if: { id, by }, ...(also ? { also } : {}), ...(k || {}) }),
    // 확장 1.19.2 가 '멈춤'을 적는 길: 맨 처음 본 상태 답의 칸을 통째로 되쓰며 error 로
    extFail: (p, why, k) => g.post({ action: "set", key: "misPush", value: { ...p, status: "error", doneAt: clock.now, text: `PC가 95초 만에 멈춤 · 멈춘 곳: ${why || "자동 창이 닫힘"}` }, ...(k || {}) }),
    signal: (more) => g.post({ action: "set", key: "misAgent", value: { at: clock.now, mode: "ondemand", ver: "1.19.2", auto: 1, ...(more || {}) } }),
    // 수집 요청과 수집 스크립트
    ask: (v) => g.post({ action: "set", key: "salesPush", value: { id: clock.now, at: clock.now, status: "pending", ...v } }),
    run: (by) => g.post({ action: "merge", key: "salesPush", patch: { status: "running", startAt: clock.now, by } }),
    part: (k, v) => g.post({ action: "merge", key: "salesPush", patch: { parts: { [k]: { status: "done", doneAt: clock.now, text: "읽음", ...v } }, cur: null, prog: null } }),
    fin: (status, more) => g.post({ action: "merge", key: "salesPush", patch: { status: status || "done", doneAt: clock.now, text: "끝", cur: null, prog: null, ...more } }),
    // 옛 확장처럼 3초마다 상태를 물음 (sec 초 동안) → 마지막 답
    pc(sec, q) { let r; for (let i = 0; i < sec; i += 3) { r = w.st(q); clock.now += 3000; } return r; },
  };
  if (!o.empty) for (let i = 0; i < 12; i++) g.ctx.write_("pad" + i, { i });
  if (!o.noPc) w.signal();
  wrote.length = 0; return w;
}
// 어제까지 자료가 다 있는 매장 (빠진 것만 빼서 씀): 날짜별 기록(gwDays)과 조회 끝날
export function full(w, o = {}) {
  const today = C.kst(w.now).day, y = C.addDay(today, -1), days = {}, fc = {}; C.days(C.addDay(today, -40), y).forEach((d) => { const t = at(C.addDay(d, 1), "08:30"); days[d] = { gross: { at: t }, menu: { at: t, n: 20 }, sets: { at: t, n: 5 } }; fc[d] = { act: "1" }; });
  const m = at(today, "08:40"), P = w.g.ctx.write_; P("forecast", fc); P("gwDays", { v: 1, days }); P("misRecvScan", { at: m, to: y, days: 9 }); P("misOrderScan", { at: m, to: y, days: 9 }); P("misXferScan", { at: m, to: today, days: 2 });
  P("gwRuns", { v: 1, at: m, list: [{ id: 1, k: "gross", src: "pc", t0: m - 6e4, t1: m, ok: 1 }] }); if (o.less) o.less(P, { today, y, days, fc }); w.g.ctx.bump_(); w.wrote.length = 0; return w;
}

// ---- 매장 하루하루를 진짜 서버로 (gw-tick · gw-alert) ----
// 한 달 치 자료가 있는 매장의 day 아침 (어제 것은 밤에 읽은 값까지). 확장의 상시 수집이 '정상 시트'로 볼 만큼 채움
export function seed(w, day) {
  const P = w.g.ctx.write_, y = C.addDay(day, -1), y1 = C.addDay(y, -1), fc = {}, days = {}, pm = C.addDay(day.slice(0, 8) + "01", -1).slice(0, 7);
  C.days(C.addDay(day, -45), y).forEach((d) => { const t = d === y ? C.atK(y, 1272) : C.atK(C.addDay(d, 1), 550), ng = d === y ? { ng: 1 } : {}; fc[d] = { fc: "1", act: "1" }; P("menuDay." + d, { at: t, rows: [1] }); P("setDay." + d, { at: t, rows: [1] }); days[d] = { gross: { at: t, ...ng }, menu: { at: t, n: 1, ...ng }, sets: { at: t, n: 1, ...ng } }; });
  const m = C.atK(y, 580); P("forecast", fc); P("gwDays", { v: 1, days }); P("closeDay", { day: y, at: C.atK(y, 1271), gross: 1, ok: 0 }); P("misOrderScan", { at: m, to: y1, days: 9, n: 30 }); P("misRecvScan", { at: m, to: y1, days: 9, n: 30 }); P("misXferScan", { at: m, to: y, days: 2, n: 3 }); P("misSetScan", { at: m, to: y1 });
  P("master.order", { rows: Array.from({ length: 60 }, (_, i) => ({ code: "P" + i, name: "품목" + i })) }); P("hourShare", { at: m, to: y1 }); P("gwScout", { at: m, menus: [] }); P("ledgerMis." + pm, { at: m }); P("hrStatus", { at: C.atK(y, 1150), date: y, n: 0 }); for (let i = 12; i < 30; i++) P("pad" + i, { i });
  w.g.ctx.bump_(); w.wrote.length = 0; return w;
}
// 10초 시계: 옛 확장(1.19.2)처럼 상태를 묻고 요청마다 창을 하나 열어 읽은 것을 적음. 상시 수집·되풀이·마감은 확장의 진짜 판단(auto.js · periodic.js), 폰은 열려 있을 때만 묻고, 클라우드는 09:33·10:13
//  spec(날짜) = { on, off 켜진 때(분) · push 전송한 때 · app [[부터, 까지]] 폰이 열린 때 · vpn · login · blank [부터, 까지] 그동안 연 창은 연결 실패 · 로그인 실패 · 빈 표 · crash [부터, 까지] 크롬이 죽어 있음 · hang 전송 창이 끝을 못 냄 · diff 밤 값이 확정과 다름 }
export function store(w, spec, o = {}) {
  const g = w.g, K = (k) => (g.get({ api: "1", keys: k }).data || {})[k], set = (key, value) => g.post({ action: "set", key, value }), merge = (key, patch) => g.post({ action: "merge", key, patch }), inn = (s, m) => !!s && m >= s[0] && m < s[1], NEW = o.script !== "old";
  const BIG = /^(recv|orders|xfer)$/, KEY = { recv: "misRecv", orders: "misOrder", xfer: "misXfer" }, SPAN = { recv: 30, orders: 14, xfer: 30 }, jobs = EXT.periodJobs(PLAN), closeC = EXT.closeCfg(PLAN), x = { seen: {}, auto: { d: "", n: 0, next: 0, id: 0 }, per: null, close: {}, beat: 0 }, S = { win: [], sent: {}, job: null, x };
  const day = () => C.kst(w.now).day, hm = () => C.kst(w.now).hm, later = (sec, fn) => S.job.ev.push({ at: w.now + sec * SEC, fn }), beat = (job, step) => w.signal({ job, step, stepAt: w.now, stage: step });
  const rowsOf = (d) => { const q = S.sent[d] || {}; return Object.keys(q).map((c) => ({ code: c, qty: q[c] })); };
  // 한 종류를 읽어 시트에 적음 → parts 한 칸
  const read = (k, q, sp, c, redo) => {
    const now = w.now, T = day(), Y = C.addDay(T, -1), p = { status: "done", doneAt: now, text: "읽음" }, put = (more) => ({ ...p, ...(NEW ? more : {}) });
    if (inn(c.blank, hm()) && /^(recv|orders|xfer|sets)$/.test(k) && !q.today) {
      if (!NEW && k === "xfer") set("misXferScan", { at: now, from: C.addDay(T, -30), to: T, days: 0, n: 0 }); if (!NEW && k === "sets") set("misSetScan", { at: now, from: Y, to: null, days: 0, empty: 1 });
      return NEW ? { ...p, status: "error", code: "empty", text: "조회가 실패해 빈 표가 나옴" } : k === "sets" ? { ...p, status: "error", text: "Set판매현황 0일 저장 · 이 매장 줄이 한 번도 안 나옴(저장 안 함)" } : { ...p, text: `${{ recv: "입고현황", orders: "주문현황", xfer: "매장간재고이동" }[k]} 조회 결과 없음`, days: 0 };
    }
    if (BIG.test(k)) { const to = k === "xfer" ? T : q.to && q.to < T ? q.to : Y; set(KEY[k] + "." + to, { at: now, rows: k === "orders" ? rowsOf(to) : [] }); set(KEY[k] + "Scan", { at: now, from: q.from || C.addDay(to, -SPAN[k]), to, days: 9, n: 30 }); return { ...p, days: 9, ...(NEW ? { n: 30, to } : {}) }; }
    if (k === "gross") {
      const days = C.days(q.from || Y, q.to || Y), f = {}; days.forEach((d) => { f[d] = { act: "1" }; }); merge("forecast", f); const cd = K("closeDay") || {};
      if (sp.close) set("closeDay", { day: T, at: now, gross: 1, ok: 0 });
      else if (cd.day && !cd.ok && cd.day < T && days.includes(cd.day)) { const diff = c.diffOf(cd.day) ? 1 : 0; set("closeDay", { ...cd, ok: 1, fAt: now, diff }); set("closeChk", (K("closeChk") || []).filter((e) => e.day !== cd.day).concat([{ day: cd.day, night: 1, final: 1 + diff, diff, nAt: cd.at, fAt: now }]).slice(-30)); if (diff) redo.push(cd.day); }
      return { ...p, days: days.length, ...put({ n: days.length, days2: days, ...(days.includes(T) ? { ng: [T] } : {}) }) };
    }
    if (/^(menu|sets)$/.test(k)) {
      if (q.today) { set(k === "menu" ? "menuNow" : "setNow", { at: now, day: T, partial: 1 }); return p; }
      const pre = k === "menu" ? "menuDay." : "setDay.", days = C.days(q.from || Y, q.to || Y).filter((d) => q.force || (q.redo || []).includes(d) || !K(pre + d)); days.forEach((d) => set(pre + d, { at: now, rows: [1] })); if (k === "sets") set("misSetScan", { at: now, from: q.from || Y, to: q.to || Y, days: days.length });
      return { ...p, days: days.length, ...put({ n: 1, days2: days, ...(days.includes(T) ? { ng: [T] } : {}) }) };
    }
    if (k === "ordtoday") { const rows = rowsOf(T); if (rows.length) set("misOrder." + T, { at: now, rows }); set("misOrderToday", { at: now, day: T, n: rows.length }); return { ...p, days: 1 }; }
    if (k === "now") set("nowSales", { at: now, day: T, gross: 1 }); if (k === "hour") set("hourShare", { at: now, to: Y }); if (k === "ledger") set("ledgerMis." + (q.ym || ""), { at: now }); return p;
  };
  // 수집 창 하나 (mis-sales.js 의 몰이와 같은 차례: 맡기 → 한 종류씩 읽고 결과 적기 → 그새 덧붙은 것도 이어서 → 끝)
  const sales = (sp, c) => {
    const win = { t: w.now, d: day(), m: hm(), src: sp.src || "phone", id: sp.id, kinds: [], end: "" }, by = "s" + (w.now % 1e6), done = {}, redo = []; S.win.push(win); S.job = { kind: "sales", id: sp.id, at: w.now, ev: [], win }; beat("sales", "GW 여는 중"); later(5, () => beat("sales", "MIS 여는 중"));
    const stop = (text) => later(70, () => { win.end = "error"; merge("salesPush", { status: "error", doneAt: w.now, text, cur: null, prog: null }); });
    if (inn(c.vpn, hm())) return stop("PC가 70초 만에 멈춤 · 멈춘 곳: MIS에 연결 안 됨 (매장 인터넷·VPN 확인 · 2번 다시 불러옴)"); if (inn(c.login, hm())) return stop("PC가 70초 만에 멈춤 · 멈춘 곳: GW 로그인 2번 실패 · 9분 쉬고 다시");
    const q = [[sp.kind || "gross", sp]], next = () => {
      const [k, a] = q.shift(); later(18 + (a.redo || []).length * 6, () => {
        done[k] = 1; win.kinds.push(k); const r = merge("salesPush", { parts: { [k]: { startAt: w.now - 18e3, ...read(k, a, sp, c, redo) } }, cur: null, prog: null }), now = r.data && r.data.salesPush; if (!now || now.id !== sp.id) { win.end = "replaced"; return; }
        Object.keys(now.also || {}).forEach((j) => { if (j !== "now" && !done[j] && !q.some((e) => e[0] === j) && now.also[j]) q.push([j, now.also[j]]); }); if (redo.length) { const d = redo.splice(0); ["menu", "sets"].forEach((j) => { const hit = q.find((e) => e[0] === j); if (hit) hit[1] = { ...hit[1], redo: (hit[1].redo || []).concat(d) }; else if (!done[j]) q.push([j, { from: d[0], to: d[0], redo: d }]); }); }
        if (q.length) { merge("salesPush", { cur: q[0][0], prog: null }); return next(); }
        const bad = Object.keys(now.parts || {}).some((j) => done[j] && now.parts[j].status === "error"); win.end = bad ? "error" : "done"; merge("salesPush", { status: bad ? "error" : "done", doneAt: w.now, text: "끝", cur: null, prog: null });
      });
    };
    later(12, () => { const r = NEW ? w.claim(sp.id, by, "salesPush") : merge("salesPush", { status: "running", startAt: w.now, by }), now = r.data && r.data.salesPush; if (!now || now.id !== sp.id || now.by !== by) { win.end = "못 맡음"; return; } next(); });
  };
  // 발주 전송 창 하나
  const order = (p, c) => {
    const by = "p" + (w.now % 1e6), n = (p.n || 3); S.job = { kind: "order", id: p.id, at: w.now, ev: [] }; beat("order", "MIS 여는 중");
    if (inn(c.vpn, hm()) || inn(c.login, hm())) return later(70, () => w.extFail(p, inn(c.login, hm()) ? "GW 로그인 2번 실패 · 9분 쉬고 다시" : "MIS에 연결 안 됨"));
    later(10, () => { if (!w.claim(p.id, by).won) return; w.prog(p.id, by, "수량 넣는 중"); if (c.hang) return later(710, () => w.extFail(p, "수량 넣는 중")); later(16, () => w.end(p.id, by, { status: "done", by, text: "모두 저장", saved: n, total: n })); });
  };
  const ext = (st, c) => {
    const now = w.now, T = day(), m = hm(), mp = st.misPush || {}, sp = st.salesPush || {}, j = S.job, mine = (ok) => { /* 스스로 낸 요청의 결과 */ const a = x.auto, e = x.per, k = x.close; if (a.id === j.id) { a.id = 0; a.next = ok ? now + MIN : now + 30 * MIN; } if (e && e.id === j.id) x.per = { ...e, id: 0, failN: ok ? 0 : (e.failN || 0) + 1 }; if (k.id === j.id) { k.id = 0; k.doneAt = now; if (ok) k.okAt = now; else { k.failN = (k.failN || 0) + 1; k.next = now + EXT.periodBackoff(k.failN); } } };
    if (j) {
      const cur = j.kind === "sales" ? sp : mp, over = cur.id !== j.id || (/^(done|error)$/.test(cur.status || "") && cur.doneAt >= j.at); if (over) { if (j.kind === "sales") { mine(cur.id === j.id && cur.status === "done"); if (!j.win.end) j.win.end = cur.code || "끊김"; } S.job = null; w.signal(); return; }
      if (j.kind === "sales" && mp.status === "pending" && x.auto.id === j.id) { merge("salesPush", { status: "error", doneAt: now, text: "발주 전송이 먼저라 멈춤 · 조금 뒤 스스로 다시 받아요", cur: null, prog: null }); } return;
    }
    if (now - x.beat > 10 * MIN) { x.beat = now; w.signal(); }
    if (mp.status === "pending" && mp.date === T && now - mp.at < 30 * MIN && !x.seen["m" + mp.id]) { x.seen["m" + mp.id] = 1; return order(mp, c); }
    if (sp.status === "pending" && now - sp.at < 6 * 60 * MIN && !x.seen["s" + sp.id]) { x.seen["s" + sp.id] = 1; return sales(K("salesPush"), c); }
    if (EXT.periodBlocked({ misPush: mp, salesPush: sp }, now, "")) return;
    const P = EXT.periodDue(now, x.per && x.per.day === T ? x.per : null, jobs, {}), k = x.close.day === T ? x.close : (x.close = { day: T }), a = x.auto; if (a.d !== T) { a.d = T; a.n = 0; a.next = Math.max(a.next, now + MIN); }
    const ask = (q) => { const r = set("salesPush", q); return r.ok && !r.kept; };
    if (P.go && m < 21 * 60) { const q = EXT.periodBundle(now, P.jobs, "pc-hour"), jobAt = { ...(P.st.jobAt || {}) }; P.jobs.forEach((e) => { jobAt[e.kind] = now; }); if (ask(q)) x.per = { ...P.st, day: T, n: (P.st.n || 0) + 1, jobAt, id: q.id }; return; }
    if (now >= (k.next || 0) && EXT.closeDue(now, k, closeC, {}).go) { const q = EXT.closeBundle(now, closeC, "pc-close"); if (ask(q)) Object.assign(k, { reqAt: now, doneAt: 0, id: q.id }); return; }
    if (now >= a.next) { a.next = now + 30 * MIN; const r = EXT.autoPlan(g.get({ api: "1" }).data, now, PLAN, { pc: true }); if (r.act === "bad") throw new Error("지어낸 시트가 확장에게 비정상으로 보임"); if (r.act === "request" && a.n < 4) { const q = r.make(now); if (ask(q)) { a.n++; a.id = q.id; } } else if (r.act !== "skip") a.next = now + 180 * MIN; }
  };
  S.step = () => {
    const T = day(), m = hm(), c = { on: 500, off: 1350, app: [], ...(spec(T) || {}), diffOf: (d) => !!(spec(d) || {}).diff }, pc = m >= c.on && m < c.off && !inn(c.crash, m), app = c.app.some((s) => m >= s[0] && m < s[1]);
    if (!pc) S.job = null; while (S.job && S.job.ev.length && S.job.ev[0].at <= w.now) S.job.ev.shift().fn();
    if (pc) { const r = w.st().status; S.calm = !/^(pending|running|cancel)$/.test((r.misPush || {}).status || "") && !/^(pending|running)$/.test((r.salesPush || {}).status || ""); ext(r, c); }
    if (c.push && m >= c.push - 20 && m < c.push && m % 4 === 0 && S.wm !== T + m) { S.wm = T + m; set("misWarm", { at: w.now, day: T }); }
    if (c.push && m >= c.push && !S.sent[T]) { const q = { 900001: 3, 900002: 2, 900003: 1 }; S.sent[T] = q; if (o.phone === "old") w.pressOld(); else w.press(q); S.fast = w.now + 13 * MIN; }
    if (app) g.get({ api: "1", ver: "1" }); if (w.now < S.fast) { const r = w.st({ w: "app" }).status.misPush; if (/^(done|error)$/.test(r.status)) S.fast = 0; }
    if (o.cloud !== 0 && (m === 573 || m === 613) && S.cl !== T + m) { S.cl = T + m; const r = EXT.autoPlan(g.get({ api: "1" }).data, w.now, PLAN, {}); if (r.act === "request") set("salesPush", r.make(w.now)); }
    if (o.see) o.see(S, c);
    /* 할 일이 없을 때는 1분에 세 번만 (3초 간격 세 번 = 서버가 옛 확장을 알아보는 모양), 창이 돌거나 보내는 중이면 10초마다 */
    const calm = !S.job && w.now >= S.fast && (!pc || S.calm) && !(c.push && m === c.push - 1); if (calm) { S.i = ((S.i || 0) + 1) % 3; if (S.i) w.tick(3 * SEC); else w.tick(MIN - (w.now % MIN)); } else { S.i = 0; w.tick(10 * SEC); }
  };
  S.fast = 0; S.run = (to) => { while (w.now < to) S.step(); return S; };
  S.alerts = () => ((((w.peek("gwLearn") || {}).alert) || {}).log || []);
  return S;
}
