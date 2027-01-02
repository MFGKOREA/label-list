// 수집 시험이 함께 쓰는 가짜 세상 — 가짜 MIS 화면(mock/*.html) + 가짜 시트 서버(test/gas/sim.mjs). 진짜 시트·GW·MIS·라벨 서버에는 닿지 않음:
//  ① 브라우저의 주소 찾기(DNS)를 끊음 ② 정해 둔 주소 밖은 모두 끊고 셈(stray) ③ 시트 주소는 이 파일 안 가짜 서버가 대답
// 쓰는 법: const W = await open(); W.test("S1", async () => { const w = await W.world({ "orderreport.html": AJAX_FAIL }, { srv: "new" }); w.put("칸", 값); const r = await w.run({ kind: "orders", … }, "today-main.html"); … }); await W.done("이름")
// 고치기 전 코드에서 ✗ 인지 보기: GW_SALES_JS=<옛 mis-sales.js 파일> node order-src/test/gw/collect-….mjs   (다른 서버 코드로: GW_CODE_GS=<Code.gs 파일>)
import fs from "fs";
import os from "os";
import path from "path";
import { execFileSync } from "child_process";
import { fileURLToPath } from "url";
import { load } from "../../gas/sim.mjs";
import { G } from "../core/_gwc.mjs";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
export const MOCK = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(MOCK, "../../../..");
export const JS = process.env.GW_SALES_JS || REPO + "/mis-sales.js";
export { G };
// 12/31 업그레이드 앞 판(95e341c)의 파일 하나: 옛 서버와 섞인 시험용. 옛 기록이 없는 얕은 복제면 null → 지금 판에서 새 일(claim)만 뺀 것으로 대신함
export const past = (file) => { try { const f = path.join(os.tmpdir(), "gw-past-" + file.replace(/\W/g, "_")); fs.writeFileSync(f, execFileSync("git", ["-C", REPO, "show", "95e341c:" + file], { maxBuffer: 1 << 26, stdio: ["ignore", "pipe", "ignore"] })); return f; } catch (e) { return null; } };
const GS = process.env.GW_CODE_GS || REPO + "/apps-script/order/Code.gs", OLD_GS = past("apps-script/order/Code.gs") || GS;

// ---------- 화면을 고장 내는 법 (mock 글자를 바꿔 끼움) ----------
// 조회가 서버 오류(500)로 끝남: 표는 앞의 모습 그대로
export const AJAX_FAIL = (s) => s.replace("function fn_Search() {", "function fn_Search() { if (!window.event) throw new Error('no event'); window.__q = (window.__q || 0) + 1; $.ajax({ url: 'https://mis.test/err500' }); return; }\nfunction fn_Search_orig() {");
// n번째 조회까지만 body 로 하고 그다음부터는 원래대로 (window.top 에 셈: 화면을 새로 열어도 이어짐)
export const FIRST = (n, body) => (s) => s.replace("function fn_Search() {", `function fn_Search() { if (!window.event) throw new Error('no event'); var W = window.top, k = '__q_' + document.title; W[k] = (W[k] || 0) + 1; if (W[k] <= ${n}) { ${body} return; } return fn_Search_orig(); }\nfunction fn_Search_orig() {`);
export const EMPTY = "setTimeout(function () { $('table[id]').each(function () { if ($(this).data('datagrid')) $(this).data('dg', { all: [], rows: [] }); }); }, 200);"; /* 0줄이 새로 들어옴 */
export const FAIL500 = "$.ajax({ url: 'https://mis.test/err500' });", MUTE = "$.ajax({ url: 'https://mis.test/ok200' });"; /* 서버 오류 · 답은 왔는데 표는 그대로(오류 표시도 없음) */
export const chain = (...fs) => (s) => fs.reduce((a, f) => f(a), s);
// 주문·입고·이동·매출·메뉴·Set·시간대 화면이 한 메뉴에 다 있는 왼쪽 메뉴
export const ALLMENU = (s) => s.replace('{ t: "매장운영관리",', '{ t: "주문정보관리", c: [{ t: "주문등록", c: [{ t: "주문등록", page: "ordentry.html" }, { t: "주문현황", page: "orderreport.html" }] }] },\n  { t: "매입정보관리", c: [{ t: "입고관리", c: [{ t: "입고등록", page: "recventry.html" }, { t: "입고현황", page: "recvreport.html" }] }, { t: "재고이동", c: [{ t: "매장간재고이동", page: "xferreport.html" }] }] },\n  { t: "매장운영관리",')
  .replace('{ t: "메뉴별매출현황", page: "menureport.html" }', '{ t: "메뉴별매출현황", page: "menureport.html" }, { t: "시간대별매출현황", page: "hourreport.html" }');

// ---------- 새 서버 흉내 (설계서 §3·§4·§6). 진짜 Code.gs 가 이미 할 줄 알면 그대로 씀 ----------
const newServer = (gas) => {
  const has = gas.post({ action: "claim", key: "salesPush", by: "probe" }); if (has && has.ok) return (b) => gas.post(b);
  const kv = () => gas.get({ api: "1" }).data, put = (key, value) => gas.post({ action: "set", key, value });
  return (b) => {
    if (b.action === "claim" && b.key === "salesPush") {
      const cur = kv().salesPush, same = cur && (b.id == null || cur.id === b.id);
      if (!same || cur.status !== "pending") return { ok: true, won: !!(same && cur.status === "running" && cur.by === b.by), data: { salesPush: cur || null }, ver: "t" };
      const next = { ...cur, status: "running", startAt: b.startAt || Date.now(), by: b.by }; put("salesPush", next); return { ok: true, won: true, data: { salesPush: next }, ver: "t" };
    }
    const r = gas.post(b), sp = b.key === "salesPush" && r.ok ? kv().salesPush : null;
    if (sp && /done|error/.test(sp.status || "") && b.patch && b.patch.status) { /* 끝남 갈고리: parts → gwDays · gwLearn (묶음마다 한 번) */
      const D = kv().gwDays || { v: 1, days: {} }, L = kv().gwLearn || { v: 1, prints: {} };
      Object.entries(sp.parts || {}).forEach(([k, p]) => {
        if (!p || !(p.doneAt >= (sp.at || 0))) return;
        const cell = (d, x) => { D.days[d] = D.days[d] || {}; const old = D.days[d][k] || {}, c = { ...old, ...x }; Object.keys(c).forEach((q) => { if (c[q] === 0 || c[q] == null) delete c[q]; }); D.days[d][k] = c; };
        (p.days2 || []).forEach((d) => cell(d, { at: p.doneAt, v: sp.sv, src: sp.src, ng: (p.ng || []).includes(d) ? 1 : 0, none: (p.none || []).includes(d) ? 1 : 0, hold: null, odd: (p.odd || {})[d] }));
        (p.none || []).forEach((d) => cell(d, { at: p.doneAt, v: sp.sv, src: sp.src, none: 1 }));
        Object.entries(p.hold || {}).forEach(([d, h]) => cell(d, { hold: h }));
        const ln = p.learn || {}; if (ln.rel) L.rel = ln.rel; Object.entries(ln.prints || {}).forEach(([n, q]) => { L.prints[n] = { ...q, at: p.doneAt, n: ((L.prints[n] || {}).n || 0) + 1 }; });
      });
      put("gwDays", D); put("gwLearn", L);
    }
    return r;
  };
};

export async function open() {
  const { chromium } = await req("playwright");
  const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--host-resolver-rules=MAP * ~NOTFOUND"] });
  const stray = [], t0 = Date.now(); let oks = 0, fails = 0;
  const ok = (c, m, more) => { console.log((c ? "통과 " : "실패 ") + m + (!c && more !== undefined ? " → " + (typeof more === "string" ? more : JSON.stringify(more)).slice(0, +process.env.GW_LONG || 600) : "")); if (c) oks++; else fails++; return !!c; };
  // inject = { "파일.html": 글자를 바꾸는 함수, __alias: { "부른 이름": "진짜 파일" } }
  //  o = { srv: "old" 업그레이드 앞 서버 | "new", net: (본문|null, 주소, 몇 번째) → 없음 | { hang: ms } | { status, body } | { lost: 1 서버는 했는데 답만 못 받음 }, at: 시작 시각(ms), test: 시험용 시간(window.__salesTest), js: 다른 mis-sales.js, ls: { localStorage }, label: 알림 서버가 답하기까지 ms }
  const world = async (inject = {}, o = {}) => {
    const gas = load(o.srv === "new" ? GS : OLD_GS), srv = o.srv === "new" ? newServer(gas) : (x) => (x.action === "claim" && x.key !== "misPush" ? { ok: false, error: "맡을 수 없는 키" } : gas.post(x));
    const ctx = await b.newContext({ timezoneId: "Asia/Seoul" }), posts = [], pushed = [], opened = []; let nth = 0;
    if (o.at) { const off = o.at - Date.now(), D0 = Date; gas.ctx.Date = class extends D0 { constructor(...a) { if (a.length) super(...a); else super(D0.now() + off); } static now() { return D0.now() + off; } }; }
    await ctx.route("**/*", (r) => { stray.push(r.request().url().slice(0, 90)); r.abort(); });
    await ctx.route("https://script.google.com/**", async (r) => {
      const q = r.request(), body = q.method() === "GET" ? null : JSON.parse(q.postData()); if (body) posts.push(body);
      const bad = o.net && o.net(body, q.url(), nth++); if (bad && bad.hang) await new Promise((x) => setTimeout(x, bad.hang)); if (bad && bad.status) return r.fulfill({ status: bad.status, contentType: "text/html", body: bad.body || "<html>오류</html>" }).catch(() => {});
      const out = body ? srv(body) : await gas.getAsync(Object.fromEntries(new URL(q.url()).searchParams)); if (bad && bad.lost) return r.fulfill({ status: 500, contentType: "text/html", body: "<html>답을 잃음</html>" }).catch(() => {});
      r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(out) }).catch(() => {});
    });
    await ctx.route("https://label.test/**", async (r) => { pushed.push(JSON.parse(r.request().postData() || "{}")); if (o.label) await new Promise((x) => setTimeout(x, o.label)); r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sent":1}' }).catch(() => {}); });
    await ctx.route("https://mis.test/**", async (r) => {
      const n = new URL(r.request().url()).pathname.slice(1); if (/report/.test(n)) opened.push(n);
      if (n === "err500") { await new Promise((x) => setTimeout(x, 200)); return r.fulfill({ status: 500, contentType: "text/html", body: "<html>서버 오류</html>" }).catch(() => {}); }
      if (n === "ok200") return r.fulfill({ status: 200, contentType: "application/json", body: '{"result":"fail"}' }); /* 답은 200인데 내용은 실패 — 화면이 표를 안 바꿈 */
      if (n === "login") return r.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: '<html><title>로그인</title><form><input name="userid"><input type="password" name="pw"></form></html>' });
      const f = MOCK + "/" + ((inject.__alias || {})[n] || n); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: "" });
      if (inject[n]) { const b = inject[n](fs.readFileSync(f, "utf8")); return b && b.status ? r.fulfill(b) : r.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: b }); } /* { status: 204 } = 다시 불러와도 옛 화면이 그대로 남음 */
      r.fulfill({ path: f, contentType: n.endsWith(".js") ? "text/javascript" : "text/html; charset=utf-8" });
    });
    await ctx.route("https://mfgkorea.github.io/label-list/mis-sales.js*", (r) => r.fulfill({ path: o.js || JS, contentType: "text/javascript" }));
    const kv = () => gas.get({ api: "1" }).data, put = (key, value) => gas.post({ action: "set", key, value });
    // 창 하나: 요청을 적고(job) 가짜 MIS 첫 화면을 열어 스크립트를 넣은 뒤 끝날 때까지 기다림. job 이 없으면 있던 요청 그대로
    const page = async (main) => {
      const p = await ctx.newPage(), err = []; p.on("pageerror", (e) => err.push(e.message)); p.on("dialog", (d) => d.accept()); p.errs = err;
      if (o.at) await p.clock.install({ time: now() }); /* 서버 시계와 같은 시각부터 (창을 여러 번 열어도 뒤로 안 감) */
      await p.addInitScript(([T, ls]) => { window.__salesTest = T; window.__labelApi = "https://label.test/exec"; try { Object.entries(ls || {}).forEach(([k, v]) => localStorage.setItem(k, v)); } catch (e) {} }, [o.test || {}, o.ls || {}]);
      await p.goto("https://mis.test/" + main); await p.waitForTimeout(300); return p;
    };
    const go = (p) => p.evaluate(() => { const s = document.createElement("script"); s.src = "https://mfgkorea.github.io/label-list/mis-sales.js?quiet=1&t=" + Math.random(); document.body.appendChild(s); });
    const now = () => (o.at ? gas.ctx.Date.now() : Date.now());
    const run = async (job, main, sec = 150, during) => {
      if (job) put("salesPush", { id: now(), at: now(), status: "pending", ...job });
      const p = await page(main || "today-main.html"), a = Date.now(); await go(p); if (during) await during(p);
      for (let i = 0; i < sec * 4 && /pending|running/.test((kv().salesPush || {}).status); i++) await p.waitForTimeout(250);
      const d = kv(), sp = d.salesPush || {}, q = await p.evaluate(() => { const o = {}; for (const k of Object.keys(window)) if (/^__q_/.test(k)) o[k.slice(4)] = window[k]; for (const f of document.querySelectorAll("#tabs iframe")) { try { if (f.contentWindow.__q) o[f.contentDocument.title] = (o[f.contentDocument.title] || 0) + f.contentWindow.__q; } catch (e) {} } return o; }).catch(() => ({}));
      const top = await p.evaluate(() => window.__gwSales || null).catch(() => null); await p.close();
      return { d, sp, P: sp.parts || {}, st: sp.status, text: String(sp.text || ""), sec: (Date.now() - a) / 1000, errs: p.errs, q, top };
    };
    return { gas, ctx, kv, put, run, page, go, posts, pushed, opened, now, stray, close: () => ctx.close() };
  };
  // 시험은 적어 두었다가(test) done() 이 한 크롬에서 세 개씩 같이 돌림: 거의 다 기다리는 시간이라 세 배 빠르고, 하나가 멈춰도 나머지는 돎. 하나만 보기: node …/collect-fail.mjs S3 (한 개씩: GW_PAR=1)
  const only = process.argv.slice(2), list = [], test = (id, f) => { if (!only.length || only.includes(id)) list.push([id, f]); };
  const all = () => Promise.all(Array.from({ length: +process.env.GW_PAR || 3 }, async () => { while (list.length) { const [id, f] = list.shift(); try { await f(); } catch (e) { ok(false, `${id} 시험이 도중에 멈춤`, String((e && e.stack) || e)); } } }));
  const done = async (title) => { await all(); await b.close(); ok(!stray.length, `가짜 세상 밖으로 나가려던 요청 ${stray.length}개`, [...new Set(stray)].slice(0, 3)); console.log(`${title} 합계: 통과 ${oks} · 실패 ${fails} · ${Math.round((Date.now() - t0) / 1000)}초`); process.exitCode = fails ? 1 : 0; };
  return { b, world, ok, test, done, stray };
}
