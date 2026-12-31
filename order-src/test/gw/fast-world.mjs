// 발주 GW 전송 시험·속도 견주기용 가짜 세상 (12/11): 진짜 확장(gw-agent) + 가짜 GW·MIS + 진짜 Code.gs를 돌리는 가짜 시트(gas-srv.mjs)
//  크롬의 --host-resolver-rules로 시트·GW·MIS·GitHub Pages 주소를 모두 이 시험의 가짜 서버(127.0.0.1)로 보냄 → 진짜 서버에는 요청이 나가지 않음. 자료는 지어낸 것만, 비밀번호는 시험용 가짜
//  opts: code(Code.gs 경로) · pages({ "mis-agent.js": 경로, "mis.js": 경로 } — 옛 판과 견줄 때) · lat(시트 지연) · pageMs(GW·MIS 화면 지연) · ajax({ search, save } MIS 조회·저장 지연) · grid("grid.html"|"grid2.html") · menu("menu.html"|"menu1.html" 한 번에 열리는 메뉴) · mock({ "grid2.html": (글) => 고친 글 } mock 화면을 조금 바꿔 내보내기)
import fs from "fs";
import os from "os";
import path from "path";
import https from "https";
import { execFileSync } from "child_process";
import { fileURLToPath } from "url";
import { gasServer } from "./gas-srv.mjs";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
export const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, "../../.."), EXT = REPO + "/gw-agent";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const kday = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10), addDay = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const T = kday(Date.now());
const GRP = { "온세물류": "46492", "새싹농산": "49212" };
export async function world(opts = {}) {
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "gw-fast-"));
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", TMP + "/key.pem", "-out", TMP + "/cert.pem", "-days", "2", "-subj", "/CN=localhost"], { stdio: "ignore" });
  const gas = gasServer(opts.code || REPO + "/apps-script/order/Code.gs", opts.lat || null);
  // 가짜 시트: 품목 60개(앞 3개만 발주), 매출·메뉴는 다 차 있음(상시 수집이 끼어들지 않게)
  const rows = Array.from({ length: 60 }, (_, i) => ({ name: "시험품목" + (i + 1), code: String(900001 + i), vendor: i % 5 === 4 ? "새싹농산" : "온세물류", unit: "EA", group: "" }));
  gas.put("master.order", { rows });
  gas.put("input." + T, opts.input || { "시험품목1": { s: "1", o: "3" }, "시험품목2": { s: "2", o: "5" }, "시험품목5": { s: "0", o: "2" }, "시험품목7": { s: "4", o: "" } });
  const fc = {}; for (let i = 1; i < 60; i++) { const x = addDay(T, -i); fc[x] = { fc: "100", act: "90" }; if (i <= 40) gas.put("menuDay." + x, { at: 1, rows: [{ m: "a", q: 1 }] }); }
  gas.put("forecast", fc); gas.put("gwScout", { at: 1, menus: [] });
  for (let i = 0; i < 30; i++) gas.put("pad" + i, 1);
  const master = rows.map((r) => ({ code: r.code, grp: GRP[r.vendor] }));
  const hits = [], pages = opts.pages || {}, pageMs = opts.pageMs || 0, ajax = opts.ajax || { search: 300, save: 200 }, grid = opts.grid || "grid2.html";
  const html = (rs, body, extra) => { rs.writeHead(200, { "Content-Type": "text/html; charset=utf-8", ...(extra || {}) }); rs.end(body); };
  const srv = https.createServer({ key: fs.readFileSync(TMP + "/key.pem"), cert: fs.readFileSync(TMP + "/cert.pem") }, async (rq, rs) => {
    const host = String(rq.headers.host || "").replace(/:\d+$/, ""), u = new URL(rq.url, "https://x"), ck = rq.headers.cookie || "";
    let body = ""; for await (const c of rq) body += c;
    hits.push(host + u.pathname);
    const json = (o) => { rs.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }); rs.end(JSON.stringify(o)); };
    try {
      if (/script\.google/.test(host)) return json(await gas.handle(rq.method, u, body));
      if (/github\.io/.test(host)) { const f = u.pathname.split("/").pop(); if (["gw-plan.json", "mis-sales.js", "mis-agent.js", "mis.js", "gw-ver.json", "gw-rel.json"].includes(f) && (f !== "gw-rel.json" || pages[f] || !Object.keys(pages).length) && fs.existsSync(pages[f] || REPO + "/" + f)) { if (opts.pagesMs) await sleep(opts.pagesMs); rs.writeHead(200, { "Content-Type": f.endsWith(".json") ? "application/json" : "text/javascript", "Access-Control-Allow-Origin": "*" }); return rs.end(fs.readFileSync(pages[f] || REPO + "/" + f)); } rs.writeHead(404, { "Access-Control-Allow-Origin": "*" }); return rs.end(); /* 진짜 Pages 처럼 404 에도 이 머리가 붙어야 확장이 '파일 없음'으로 앎 (없으면 '못 받음'으로 보고 확장에 든 옛 스크립트를 넣음) · 판 목록은 시험이 다른 스크립트를 줄 때(pages) 빼고 내보냄 */ }
      if (/^gw\./.test(host)) { // 가짜 GW: 로그인 → 첫 화면(왼쪽 메뉴에 경영정보) → 누르면 MIS 새 창
        if (pageMs) await sleep(pageMs);
        if (u.pathname === "/main_frame.aspx" && /gwS=1/.test(ck)) return html(rs, `<!doctype html><meta charset="utf-8"><body><iframe src="/menu.aspx" style="width:200px;height:300px"></iframe><div>HOME</div></body>`);
        if (u.pathname === "/menu.aspx") return html(rs, `<!doctype html><meta charset="utf-8"><body><ul><li><a href="#"><span>메일</span></a></li><li><a href="#" id="mis"><span>경영정보</span></a></li></ul><script>document.getElementById("mis").onclick=function(e){e.preventDefault();window.open("https://mis.madforgarlic.com:8443/MainFrame/Main.do?sso=1","_blank");}</script></body>`);
        if (/gwS=1/.test(ck)) { rs.writeHead(302, { location: "https://gw.madforgarlic.com/main_frame.aspx" }); return rs.end(); }
        return html(rs, `<!doctype html><meta charset="utf-8"><body><input type="text" value=""><input type="password"><button id="b">LOGIN</button><script>window.__tries=0;document.getElementById("b").onclick=function(){window.__tries++;if(document.querySelector("input[type=password]").value==="pw123"){document.cookie="gwS=1;path=/";location.href="/main_frame.aspx";}}</script></body>`);
      }
      if (/^mis\./.test(host)) { // 가짜 MIS: GW에서 넘어오면(sso) 로그인된 채로, 주문등록 화면은 mock/ 파일
        const f = u.pathname.split("/").pop();
        if (f === "saved") { const s = JSON.parse(body); state.saved = s.saved; if (s.log && s.log.length) state.gridLog = s.log; state.calls = s.calls; return json({ ok: 1 }); }
        if (f === "delay") { await sleep(Math.min(8000, Number(u.searchParams.get("ms")) || 0)); return json({ ok: 1 }); }
        if (pageMs && /\.(html|do)$/i.test(f)) await sleep(pageMs);
        if (f === "Main.do") {
          if (u.searchParams.get("sso") === "1") { rs.writeHead(302, { location: "https://mis.madforgarlic.com:8443/MainFrame/Main.do", "set-cookie": "misS=1; Path=/" }); return rs.end(); }
          if (!/misS=1/.test(ck)) return html(rs, `<!doctype html><meta charset="utf-8"><body><input type="text" id="uid" value=""><input type="password" id="upw"><a href="#" id="go">LOGIN</a></body>`);
          return html(rs, `<!doctype html><meta charset="utf-8"><title>MIS</title><body style="margin:0"><iframe src="${opts.menu || "menu.html"}" style="width:200px;height:400px"></iframe><div id="tabs"></div><script>window.__master=${JSON.stringify(master)};window.__saved=${JSON.stringify(state.saved)};window.__ajax=${JSON.stringify(ajax)};window.__gridLog=[];setInterval(function(){var s=JSON.stringify({saved:window.__saved,log:window.__gridLog,calls:window.__saveCalls||0});if(s!==window.__sent){if(window.__sent!==undefined)fetch("saved",{method:"POST",body:s});window.__sent=s;}},50);function openTab(s){var f=document.createElement("iframe");f.src=${JSON.stringify(grid)};f.style.cssText="width:600px;height:400px";document.getElementById("tabs").appendChild(f);}</script></body>`);
        }
        const file = path.join(HERE, "mock", path.basename(f));
        if (fs.existsSync(file)) { rs.writeHead(200, { "Content-Type": f.endsWith(".js") ? "text/javascript" : "text/html; charset=utf-8" }); const fix = (opts.mock || {})[path.basename(f)]; return rs.end(fix ? fix(fs.readFileSync(file, "utf8")) : fs.readFileSync(file)); }
      }
      rs.writeHead(404); rs.end();
    } catch (e) { try { rs.writeHead(500); rs.end(String(e)); } catch (e2) {} }
  });
  // MIS에 저장돼 있는 것 (MIS 창이 다시 열려도 이어지게 서버가 들고 있다가 화면에 심음 · 화면이 바뀔 때마다 스스로 알려 옴 — 확장 2.0.0은 끝나면 창을 바로 닫아 밖에서 읽어 오기 전에 사라짐)
  const state = { saved: opts.saved || { "46492": { "900011": 4 }, "49212": { "900015": 2 } }, gridLog: [] };
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const port = srv.address().port;
  const rules = ["gw.madforgarlic.com", "mis.madforgarlic.com", "script.google.com", "script.googleusercontent.com", "mfgkorea.github.io"].map((h) => `MAP ${h} 127.0.0.1:${port}`).concat(["MAP * ~NOTFOUND", "EXCLUDE 127.0.0.1", "EXCLUDE localhost"]).join(", ");
  const ctx = await chromium.launchPersistentContext(TMP + "/prof", {
    executablePath: fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined, headless: true, env: { ...process.env, TZ: "Asia/Seoul" },
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, `--host-resolver-rules=${rules}`, "--ignore-certificate-errors", "--no-proxy-server"],
  });
  const getSW = async () => ctx.serviceWorkers().find((w) => w.url().startsWith("chrome-extension://")) || (await ctx.waitForEvent("serviceworker", { timeout: 40000 }));
  const sw = async (fn, a) => { for (let i = 0; i < 6; i++) { try { return await (await getSW()).evaluate(fn, a); } catch (e) { await sleep(400); } } return null; };
  const extId = (await getSW()).url().split("/")[2], ver = await sw(() => chrome.runtime.getManifest().version);
  const pop = await ctx.newPage(); await pop.goto(`chrome-extension://${extId}/popup.html`); // 서비스 워커가 잠들지 않게 확장 화면 하나를 열어 둠
  await sw((o) => chrome.storage.local.set(o), { id: "tester", pw: "pw123", on: true, auto: false, tries: [] });
  // MIS 창의 저장 내용·조회 기록을 창이 닫히기 전에 읽어 둠
  const snap = async () => { for (const p of ctx.pages()) { if (!p.url().includes("Main.do")) continue; const s = await p.evaluate(() => ({ saved: window.__saved, log: window.__gridLog, calls: window.__saveCalls || 0 })).catch(() => null); if (s && s.saved) { state.saved = s.saved; if (s.log && s.log.length) state.gridLog = s.log; state.calls = s.calls; } } };
  const misPages = () => ctx.pages().filter((p) => /madforgarlic/.test(p.url()));
  // 폰: [GW 전송] = 오늘 전송 요청을 적음(바뀐 칸만 합치기 — 앱과 같음). 가짜 시트의 지연을 그대로 탐
  const phone = (body) => gas.handle("POST", null, JSON.stringify(body));
  const press = async (n) => { const id = Date.now(); const done = phone({ action: "merge", key: "misPush", patch: { date: T, id, at: id, status: "pending", n: n || 3, by: null, startAt: null, doneAt: null, text: null, prog: null, progAt: null, saved: null, total: null, adopt: null, tm: null } }); return { id, done }; };
  const status = async (q) => gas.handle("GET", new URL("https://x/exec?api=1&status=1" + (q || "")), "");
  const close = async () => { await ctx.close().catch(() => {}); srv.close(); };
  return { gas, ctx, sw, ver, port, hits, state, snap, misPages, phone, press, status, close, logs: async () => ((await sw((k) => chrome.storage.local.get(k), ["logs"])) || {}).logs || [] };
}
