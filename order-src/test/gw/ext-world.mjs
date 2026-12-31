// 확장 2.0.0 고장 시험용 가짜 세상: 진짜 확장 + 가짜 GW·MIS·Pages + 진짜 Code.gs 를 돌리는 가짜 시트(gas-srv.mjs)
//  fast-world.mjs(속도 시험)와 다른 점: 확장 폴더를 고를 수 있음(--ext) · 일꾼 죽이기 · 크롬 껐다 켜기 · 시트 고장(500·HTML·느림) · 로그인 화면의 말 · 틀린 지문 · 오래 걸리는 가짜 수집
//  크롬의 host-resolver-rules 로 모든 주소를 이 컴퓨터(127.0.0.1)로 보냄 → 진짜 서버로 안 나감. 자료·비밀번호는 지어낸 것만
import fs from "fs";
import os from "os";
import path from "path";
import https from "https";
import crypto from "crypto";
import { execFileSync } from "child_process";
import { fileURLToPath } from "url";
import { gasServer } from "./gas-srv.mjs";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
export const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, "../../..");
export const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
export const EXT = path.resolve(arg("--ext", process.env.EXT_DIR || REPO + "/gw-agent")), CODE = path.resolve(arg("--code", process.env.EXT_CODE || REPO + "/apps-script/order/Code.gs"));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const until = async (fn, ms, step = 250) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) return null; await sleep(step); } };
export const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
// 확장은 08~22시(그 PC 시각)에만 자주 물음 → 늘 낮인 시간대로 돌림
const hourIn = (z) => +new Intl.DateTimeFormat("en-US", { timeZone: z, hour: "numeric", hourCycle: "h23" }).format(new Date());
const dayIn = (z) => new Intl.DateTimeFormat("sv-SE", { timeZone: z }).format(new Date());
export const TZ = process.env.E2E_TZ || ["Asia/Seoul", "Asia/Kolkata", "Asia/Dubai", "Europe/Berlin", "America/Sao_Paulo", "America/New_York", "America/Los_Angeles", "Pacific/Honolulu", "Pacific/Auckland"].find((z) => hourIn(z) >= 9 && hourIn(z) < 20 && dayIn(z) === dayIn("Asia/Seoul")) || "Asia/Seoul"; /* 서버는 한국 날짜로 봄: 날짜가 다른 시간대면 두 번째 전송부터 안 받음(자정~09시). 물어보는 때는 limits.busy 로 하루 종일 */
export const T = new Intl.DateTimeFormat("sv-SE", { timeZone: TZ }).format(new Date());
const GRP = { "온세물류": "46492", "새싹농산": "49212" };
// 결과 적기
export const tally = (name) => { let n = 0, bad = 0; const ok = (c, m, extra) => { n++; if (!c) bad++; console.log((c ? "통과 " : "실패 ") + m + (c || extra == null ? "" : "\n   " + (typeof extra === "string" ? extra : JSON.stringify(extra)).slice(0, 700))); return !!c; }; return { ok, end: () => { console.log(`${name}: ${bad ? "실패 " + bad + "개 / " : "통과 "}${n}`); return bad ? 1 : 0; } }; };
const ONLY = (arg("--only", "") || "").split(",").filter(Boolean); export const want = (k) => !ONLY.length || ONLY.includes(k);
// 저장소에 있는 예전 확장(1.19.2)을 임시 폴더로 (섞어 쓰기 시험)
export function oldExt(rev = "53cf575") { const d = fs.mkdtempSync(path.join(os.tmpdir(), "gw-old-")); fs.writeFileSync(d + "/a.tar", execFileSync("git", ["-C", REPO, "archive", rev, "gw-agent"], { maxBuffer: 1 << 26 })); execFileSync("tar", ["xf", d + "/a.tar", "-C", d]); return d + "/gw-agent"; }
export const oldFile = (f, rev = "53cf575") => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "gw-old-")), p = path.join(d, path.basename(f)); fs.writeFileSync(p, execFileSync("git", ["-C", REPO, "show", `${rev}:${f}`], { maxBuffer: 1 << 26 })); return p; };
// 시간이 걸리는 가짜 수집 스크립트: 요청을 맡아 ms 동안 읽는 척하다가, 아직 제 것이면 다 됐다고 적음 (진짜 mis-sales.js 와 같은 표시 __misSalesBusy)
export const slowSales = (ms) => `/* 시험용 수집 */(async () => { if (window.__misSalesBusy) return; window.__misSalesBusy = true; const API = "https://script.google.com/macros/s/AKfycbw56Q_Q3m0ZyZSHlAlRru2MZZ4-Lqj4tvfXFOfhH_YLi4HOiLn9Cj2yEbARK9LTk00t5Q/exec";
 const post = async (b) => (await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(b) })).json(), s = (await (await fetch(API + "?api=1&keys=salesPush&t=" + Date.now())).json()).data.salesPush, by = "r" + Math.random().toString(36).slice(2, 7);
 await post({ action: "merge", key: "salesPush", patch: { status: "running", by, startAt: Date.now() }, if: { id: s.id, status: "pending" } }); await new Promise((r) => setTimeout(r, ${ms}));
 await post({ action: "merge", key: "salesPush", patch: { status: "done", doneAt: Date.now(), text: "시험 수집 끝" }, if: { id: s.id, by } }); window.__misSalesBusy = false; })();`;

export async function world(o = {}) {
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "gw-ext-")), ext = TMP + "/gw-agent"; // 확장은 사본으로 (폴더를 덮는 시험도 하므로)
  fs.cpSync(o.ext || EXT, ext, { recursive: true });
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", TMP + "/key.pem", "-out", TMP + "/cert.pem", "-days", "2", "-subj", "/CN=localhost"], { stdio: "ignore" });
  const gas = gasServer(o.code || CODE, null);
  const rows = Array.from({ length: 60 }, (_, i) => ({ name: "시험품목" + (i + 1), code: String(900001 + i), vendor: i % 5 === 4 ? "새싹농산" : "온세물류", unit: "EA", group: "" })), master = rows.map((r) => ({ code: r.code, grp: GRP[r.vendor] }));
  const INPUT = { "시험품목1": { s: "1", o: "3" }, "시험품목2": { s: "2", o: "5" }, "시험품목5": { s: "0", o: "2" } };
  gas.put("master.order", { rows }); gas.put("input." + T, INPUT);
  gas.put("forecast", {}); for (let i = 0; i < 30; i++) gas.put("pad" + i, 1);
  // S = 시험이 바꾸는 것. sheet(rq) → { status, type, body, wait } 이면 그대로 답(고장) · gw: 로그인 { pw, keep, say:[틀릴 때 화면 말], page:HTML 통째로 } · pages: 이름 → 글 · rel: "ok"|"bad"|"none"|"down"
  const S = { sheet: null, gw: { pw: "pw123", keep: true, say: "", page: "", tries: 0 }, pages: { ...(o.pages || {}) }, rel: o.rel || "ok", ajax: o.ajax || { search: 200, save: 150 }, saved: o.saved || {}, saves: 0, misHold: null, hr: o.hr || null };
  const reads = {}, posts = [], hits = [];
  const pageText = (f) => (S.pages[f] != null ? S.pages[f] : fs.existsSync(REPO + "/" + f) ? fs.readFileSync(REPO + "/" + f, "utf8") : null);
  const srv = https.createServer({ key: fs.readFileSync(TMP + "/key.pem"), cert: fs.readFileSync(TMP + "/cert.pem") }, async (rq, rs) => {
    const host = String(rq.headers.host || "").replace(/:\d+$/, ""), u = new URL(rq.url, "https://x"), ck = rq.headers.cookie || "", f = u.pathname.split("/").pop(); let body = ""; for await (const c of rq) body += c;
    const out = (code, type, b, h) => { try { rs.writeHead(code, { "Content-Type": type, "Access-Control-Allow-Origin": "*", ...(h || {}) }); rs.end(b); } catch (e) {} }, json = (v) => out(200, "application/json", JSON.stringify(v)), html = (b, h) => out(200, "text/html; charset=utf-8", b, h), go = (to, h) => out(302, "text/plain", "", { location: to, ...(h || {}) });
    hits.push(host + u.pathname);
    try {
      if (/script\.google/.test(host)) {
        const p = body ? JSON.parse(body) : null; if (p) posts.push({ at: Date.now(), ...p }); else { const k = u.searchParams.get("wait") ? "wait" : u.searchParams.get("status") ? "status" : "full"; reads[k] = (reads[k] || 0) + 1; }
        const bad = S.sheet && (await S.sheet({ u, p })); if (bad) { if (bad.wait) await sleep(bad.wait); if (bad.body != null) return out(bad.status || 200, bad.type || "text/html", bad.body); }
        return json(await gas.handle(rq.method, u, body));
      }
      if (/github\.io/.test(host)) {
        if (f === "gw-rel.json") { if (S.rel === "none") return out(404, "text/html", "x"); if (S.rel === "down") return out(503, "text/html", "x"); const files = {}; for (const n of ["mis.js", "mis-agent.js", "mis-sales.js"]) files[n] = S.rel === "bad" ? sha("다른 글") : sha(pageText(n)); return out(200, "application/json", JSON.stringify({ v: S.relV || "t1", at: 1, files })); }
        const t = S.rel === "down" && /\.js$/.test(f) ? null : pageText(f); return t == null ? out(S.rel === "down" ? 503 : 404, "text/html", "x") : out(200, f.endsWith(".json") ? "application/json" : "text/javascript", t);
      }
      if (/^gw\./.test(host)) {
        if (u.pathname === "/dologin") { S.gw.tries++; const good = u.searchParams.get("pw") === S.gw.pw && u.searchParams.get("id") === "tester"; return go(good ? "/main_frame.aspx" : "/?e=1", good ? { "set-cookie": "gwS=1; Path=/" } : {}); }
        if (u.pathname === "/main_frame.aspx" && /gwS=1/.test(ck)) return html(S.gw.main || `<!doctype html><meta charset="utf-8"><title>가짜 GW</title><body><iframe src="/menu.aspx" style="width:200px;height:300px"></iframe><div>HOME</div></body>`);
        if (u.pathname === "/menu.aspx") return html(`<!doctype html><meta charset="utf-8"><body><ul><li><a href="#"><span>메일</span></a></li><li><a href="#" id="mis"><span>경영정보</span></a></li></ul><script>document.getElementById("mis").onclick=function(e){e.preventDefault();window.open("https://mis.madforgarlic.com:8443/MainFrame/Main.do?sso=1","_blank");}</script></body>`);
        if (S.gw.keep && /gwS=1/.test(ck)) return go("/main_frame.aspx");
        const err = u.searchParams.get("e") ? S.gw.say : ""; return html(S.gw.page || `<!doctype html><meta charset="utf-8"><title>가짜 GW 로그인</title><body><form action="/dologin"><p>아이디와 비밀번호를 넣어 주세요 · 비밀번호 변경</p><input type="text" name="id"><input type="password" name="pw"><button type="submit">LOGIN</button>${err && !err.startsWith("alert:") ? `<p>${err}</p>` : ""}</form>${err.startsWith("alert:") ? `<script>alert(${JSON.stringify(err.slice(6))})</script>` : ""}</body>`, S.gw.keep ? {} : { "set-cookie": "gwS=; Path=/; Max-Age=0" });
      }
      if (/^mis\./.test(host)) {
        if (f === "saved") { if (body) { S.saved = JSON.parse(body); S.saves++; } return json({ ok: 1 }); }
        if (f === "delay") { await sleep(Math.min(8000, +u.searchParams.get("ms") || 0)); return json({ ok: 1 }); }
        if (f === "Main.do") {
          if (u.searchParams.get("sso") === "1") return go("https://mis.madforgarlic.com:8443/MainFrame/Main.do", { "set-cookie": "misS=1; Path=/" });
          if (S.misHold) await S.misHold;
          if (!/misS=1/.test(ck)) return html(`<!doctype html><meta charset="utf-8"><body><input type="text"><input type="password"><a href="#">LOGIN</a></body>`);
          return html(`<!doctype html><meta charset="utf-8"><title>MIS</title><body style="margin:0"><iframe src="menu.html" style="width:200px;height:400px"></iframe><div id="tabs"></div><script>window.__master=${JSON.stringify(master)};window.__saved=${JSON.stringify(S.saved)};window.__ajax=${JSON.stringify(S.ajax)};window.__gridLog=[];setInterval(function(){var s=JSON.stringify(window.__saved);if(s!==window.__last){if(window.__last!==undefined)fetch("saved",{method:"POST",body:s});window.__last=s;}},60);function openTab(){var f=document.createElement("iframe");f.src="grid2.html";f.style.cssText="width:600px;height:400px";document.getElementById("tabs").appendChild(f);}</script></body>`);
        }
        const file = path.join(HERE, "mock", path.basename(f)); if (fs.existsSync(file)) return out(200, f.endsWith(".js") ? "text/javascript" : "text/html; charset=utf-8", fs.readFileSync(file));
      }
      if (/pljec/.test(host) && S.hr) return html(await S.hr(u, body));
      out(404, "text/plain", "");
    } catch (e) { out(500, "text/plain", String(e)); }
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const port = srv.address().port, rules = ["gw.madforgarlic.com", "mis.madforgarlic.com", "script.google.com", "script.googleusercontent.com", "mfgkorea.github.io", "hr.pljec.cloud"].map((h) => `MAP ${h} 127.0.0.1:${port}`).concat(["MAP * ~NOTFOUND", "EXCLUDE 127.0.0.1", "EXCLUDE localhost"]).join(", ");
  const W = { gas, S, ext, TMP, reads, posts, hits, port, ctx: null, id: "", ver: "" };
  W.open = async (flags = true) => {
    W.ctx = await chromium.launchPersistentContext(TMP + "/prof", { executablePath: fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined, headless: true, env: { ...process.env, TZ },
      args: [...(flags ? [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] : []), `--host-resolver-rules=${rules}`, "--ignore-certificate-errors", "--no-proxy-server", ...(o.args || [])], ignoreDefaultArgs: flags ? [] : ["--disable-extensions"] });
    if (!flags) await W.wake();
    W.id = (await W.getSW()).url().split("/")[2]; W.ver = await W.sw(() => chrome.runtime.getManifest().version);
  };
  W.sws = () => W.ctx.serviceWorkers().filter((w) => w.url().startsWith("chrome-extension://"));
  W.getSW = async () => W.sws()[0] || (await W.ctx.waitForEvent("serviceworker", { timeout: 40000 }));
  W.sw = async (fn, a) => { for (let i = 0; i < 6; i++) { try { return await (await W.getSW()).evaluate(fn, a); } catch (e) { await sleep(400); } } return null; };
  W.get = async (k) => (await W.sw((k) => chrome.storage.local.get(k), k)) || {}; W.set = (v) => W.sw((v) => chrome.storage.local.set(v), v); W.del = (k) => W.sw((k) => chrome.storage.local.remove(k), k);
  W.logs = async (n = 12) => ((await W.get("logs")).logs || []).slice(0, n).reverse().map((x) => x.replace(/^.*?:\d\d /, ""));
  W.kill = async () => { // 배경(서비스 워커)을 죽임: 크롬이 쉬게 하려고 끄는 것과 같음
    const p = await W.ctx.newPage(), c = await W.ctx.newCDPSession(p); const { targetInfos } = await c.send("Target.getTargets"); let n = 0;
    for (const t of targetInfos) if (t.type === "service_worker" && /^chrome-extension:/.test(t.url)) { await c.send("Target.closeTarget", { targetId: t.targetId }).catch(() => {}); n++; }
    await p.close().catch(() => {}); return n;
  };
  // 매장 PC처럼 깔기: 개발자 모드를 켜고 한 번 다시 읽으면 프로필에 '압축해제된 확장 프로그램 로드'로 넣은 것과 같게 남음 → 그 뒤로는 명령줄 표시 없이 크롬을 켬
  W.install = async () => { const p = await W.ctx.newPage(); await p.goto("chrome://extensions/"); await p.evaluate(() => new Promise((r) => chrome.developerPrivate.updateProfileConfiguration({ inDeveloperMode: true }, r))); await p.close(); await W.reload(); W.real = 1; };
  W.reload = async () => { await W.sw(() => { setTimeout(() => chrome.runtime.reload(), 50); return 1; }); await sleep(2500); await W.wake(); };
  W.wake = async () => { for (let i = 0; i < 20 && !W.sws().length; i++) { const p = await W.ctx.newPage(); await p.goto(`chrome-extension://${W.id}/popup.html`).catch(() => {}); await sleep(500); await p.close().catch(() => {}); } };
  W.restart = async (gap = 300) => { await W.ctx.close(); await sleep(gap); await W.open(!W.real); }; // 크롬을 껐다 켬 (같은 프로필)
  W.p = () => gas.peek("misPush") || {}; W.sp = () => gas.peek("salesPush") || {};
  let last = 0; const nid = () => (last = Math.max(Date.now(), last + 1));
  W.press = async (x = {}) => { const id = nid(); await gas.handle("POST", null, JSON.stringify({ action: "merge", key: "misPush", patch: { date: T, id, at: id, status: "pending", n: 3, by: null, startAt: null, doneAt: null, text: null, prog: null, progAt: null, saved: null, total: null, adopt: null, tm: null, ext: null, unsure: null, code: null, ...x } })); return id; };
  W.ask = async (x = {}) => { const id = nid(); await gas.handle("POST", null, JSON.stringify({ action: "set", key: "salesPush", value: { id, at: id, status: "pending", src: "phone", from: T, to: T, ...x } })); return id; };
  W.job = async () => (await W.get("job")).job || null;
  W.autoPages = () => W.ctx.pages().filter((p) => /madforgarlic/.test(p.url()));
  W.fin = (key, id, ms = 60000) => until(() => { const x = gas.peek(key) || {}; return x.id === id && /^(done|error)$/.test(x.status) ? x : null; }, ms);
  W.calm = async (ms = 20000) => { await until(async () => !(await W.job()), ms); await sleep(300); }; // 하던 일이 끝나고 창이 닫힐 때까지
  W.flat = () => Object.assign({}, ...Object.values(S.saved || {}));
  W.reset = async (v = {}) => { S.sheet = null; S.gw = { pw: "pw123", keep: true, say: "", page: "", tries: 0 }; S.misHold = null; S.rel = o.rel || "ok"; await W.calm(); await W.del(["pwBad", "opens", "tried", "owed", "man", "warmSt"]); await W.set({ tries: [], ...v }); };
  W.clean = async (v) => { await W.reset(v); const d = gas.g.get({ api: "1" }).data || {}; for (const k of Object.keys(d)) if (/^(mis|sales|gwDiag|gwRuns)/.test(k) && k !== "misAgent") gas.put(k, null); gas.put("input." + T, null); gas.put("input." + T, INPUT); S.saved = {}; S.saves = 0;
    const p = await W.ctx.newPage(), c = await W.ctx.newCDPSession(p); await c.send("Storage.clearDataForOrigin", { origin: "https://mis.madforgarlic.com:8443", storageTypes: "local_storage" }); await p.close(); }; // MIS 화면에 남긴 지난 대조값(gwKnown)도 지움: 안 지우면 다음 시험이 "MIS에서 0으로 고침"으로 보고 안 넣음
  // 시트·MIS를 처음처럼 (앞 전송의 흔적을 지움)
  W.close = async () => { await W.ctx.close().catch(() => {}); srv.close(); srv.closeAllConnections && srv.closeAllConnections(); fs.rmSync(TMP, { recursive: true, force: true }); };
  await W.open(o.flags !== false);
  await W.set({ id: "tester", pw: "pw123", on: true, auto: false, per: false, hron: false, tries: [], closeSt: { day: new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10), okAt: Date.now(), off: 1, planDay: "x" }, limits: { busy: [0, 1441], quietOrder: [-2, -1], ...(o.limits || {}) } });
  await sleep(300); await W.sw(() => { try { fast(); } catch (e) {} });
  return W;
}
