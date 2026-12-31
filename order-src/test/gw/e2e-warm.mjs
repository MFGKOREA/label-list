// 미리 준비 창 시험 (1.19.0, 확장 gw-agent를 진짜로 올려서): 폰에서 발주를 넣기 시작하면(misWarm) PC가 MIS 주문등록을 미리 열어 두고,
//  [GW 전송](misPush pending)이 오면 새 창 없이 그 창이 바로 받아 넣음. 10분(계획 ttlMin) 동안 전송이 없으면 닫음, 계획 off:1이면 안 엶, 매출 요청이 오면 닫고 매출부터.
//  e2e-order.mjs와 같은 가짜 서버(시트·GW·MIS·GitHub Pages 모두 127.0.0.1). 진짜 서버로는 안 나감. 자료는 지어낸 것만, 비밀번호는 시험용 가짜.
// 사용: node order-src/test/gw/e2e-warm.mjs [--v]
import fs from "fs";
import os from "os";
import path from "path";
import https from "https";
import { execFileSync } from "child_process";
import { fileURLToPath } from "url";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, "../../.."), V = process.argv.includes("--v");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "gw-warm-")), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", TMP + "/key.pem", "-out", TMP + "/cert.pem", "-days", "2", "-subj", "/CN=localhost"], { stdio: "ignore" });
const kday = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10), addDay = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const T = kday(Date.now());
// 이 창은 낮(한국 08~22시)에만 엶. 밤에 돌려도 건너뛰지 않게: 확장 사본에서 warmDue 의 '밤에는 안 엶' 한 줄만 빼고, 크롬 시간대를 지금 낮인 곳으로(빠른 확인 3초는 PC 시각을 봄). 낮에는 저장소의 확장 그대로
const NIGHT = process.env.TEST_NIGHT === "1" || (() => { const h = new Date(Date.now() + 9 * 3600e3).getUTCHours(); return h < 8 || h >= 21; })(), EXT = NIGHT ? TMP + "/ext" : REPO + "/gw-agent";
if (NIGHT) { fs.cpSync(REPO + "/gw-agent", EXT, { recursive: true }); const f = EXT + "/periodic.js", t = fs.readFileSync(f, "utf8"), x = "if (hm < 8 * 60 || hm >= 22 * 60)"; if (t.split(x).length !== 2) { console.log("실패 확장의 '밤에는 안 엶' 줄을 못 찾음 (periodic.js warmDue 가 바뀜 → 이 시험도 맞출 것)"); process.exit(1); } fs.writeFileSync(f, t.replace(x, "if (0)")); }
const ZONE = NIGHT ? `Etc/GMT${((o) => (o > 0 ? "-" + o : "+" + -o))(((14 - new Date().getUTCHours() + 36) % 24) - 12)}` : "Asia/Seoul"; /* 지금이 14시쯤인 시간대 */
// 가짜 시트: 품목 60개(앞 3개만 발주), 매출·메뉴는 다 차 있음(상시 수집이 끼어들지 않게)
const GRP = { "온세물류": "46492", "새싹농산": "49212" };
const rows = Array.from({ length: 60 }, (_, i) => ({ name: "시험품목" + (i + 1), code: String(900001 + i), vendor: i % 5 === 4 ? "새싹농산" : "온세물류", unit: "EA", group: "" }));
const store = { "master.order": { rows }, forecast: {}, ["input." + T]: { "시험품목1": { s: "1", o: "3" }, "시험품목2": { s: "2", o: "5" }, "시험품목5": { s: "0", o: "2" }, "시험품목7": { s: "4", o: "" } } };
for (let i = 1; i < 60; i++) { const x = addDay(T, -i); store.forecast[x] = { fc: "100", act: "90" }; if (i <= 40) store["menuDay." + x] = { at: 1, rows: [{ m: "a", q: 1 }] }; }
for (let i = 0; i < 30; i++) store["pad" + i] = 1;
store.gwScout = { at: 1, menus: [] };
const master = rows.map((r) => ({ code: r.code, grp: GRP[r.vendor] }));
const writes = [], hits = [];
let statusN = 0, keysN = 0, fullN = 0, planN = 0, PLAN = JSON.parse(fs.readFileSync(REPO + "/gw-plan.json", "utf8")).map((x) => (x.kind === "warm" ? { ...x, off: 0, ttlMin: 10 } : x.kind === "close" ? { ...x, off: 1 } : x)); // 계획은 시험마다 바꿔 줌 (끄기·짧은 시간). 실제 계획은 12/6부터 미리 준비 창이 꺼져 있음(KM) → 여기서는 켜고 봄(12/31 고침: 실제 파일 그대로 써서 9개가 헛실패였음). 마감 수집은 밤에 끼어들지 않게 끔
const mergeInto = (a, p) => { a = a && typeof a === "object" ? a : {}; Object.keys(p).forEach((k) => { if (p[k] === null) delete a[k]; else if (p[k] && typeof p[k] === "object" && !Array.isArray(p[k])) a[k] = mergeInto(a[k], p[k]); else a[k] = p[k]; }); return a; };
const pick = (o, ks) => { const out = {}; if (o) ks.forEach((k) => { if (o[k] != null) out[k] = o[k]; }); return out; };
const html = (rs, body, extra) => { rs.writeHead(200, { "Content-Type": "text/html; charset=utf-8", ...(extra || {}) }); rs.end(body); };
const srv = https.createServer({ key: fs.readFileSync(TMP + "/key.pem"), cert: fs.readFileSync(TMP + "/cert.pem") }, async (rq, rs) => {
  const host = String(rq.headers.host || "").replace(/:\d+$/, ""), u = new URL(rq.url, "https://x"), ck = rq.headers.cookie || "";
  let body = ""; for await (const c of rq) body += c;
  hits.push(host + u.pathname);
  const json = (o) => { rs.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }); rs.end(JSON.stringify(o)); };
  if (/script\.google/.test(host)) {
    if (rq.method === "POST") { const b = JSON.parse(body); writes.push(JSON.parse(body)); if (b.action === "set") { if (b.value === null) delete store[b.key]; else store[b.key] = b.value; } else if (b.action === "merge") store[b.key] = mergeInto(store[b.key], b.patch); return json({ ok: true, data: { [b.key]: store[b.key] } }); }
    if (u.searchParams.get("status")) { statusN++; return json({ ok: true, status: { misPush: pick(store.misPush, ["date", "id", "at", "status", "startAt", "doneAt", "by", "text", "prog", "saved", "total", "tm"]), salesPush: pick(store.salesPush, ["id", "at", "status", "startAt", "doneAt"]), misAgent: pick(store.misAgent, ["at", "mode", "grid", "ver", "step", "stepAt", "tm"]), misWarm: pick(store.misWarm, ["at", "day"]), full: 1 }, ver: "1", locked: false }); }
    if (u.searchParams.get("keys")) { keysN++; const ks = u.searchParams.get("keys").split(","); return json({ ok: true, data: Object.fromEntries(ks.filter((k) => k in store).map((k) => [k, store[k]])), ver: "1", part: 1 }); } // 12/5 서버: 고른 칸만
    fullN++;
    return json({ ok: true, data: store });
  }
  if (/github\.io/.test(host)) { const f = u.pathname.split("/").pop(); if (f === "gw-plan.json") { planN++; rs.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }); return rs.end(JSON.stringify(PLAN)); } if (["mis-sales.js", "mis-agent.js", "mis.js"].includes(f)) { rs.writeHead(200, { "Content-Type": f.endsWith(".json") ? "application/json" : "text/javascript", "Access-Control-Allow-Origin": "*" }); return rs.end(fs.readFileSync(REPO + "/" + f)); } rs.writeHead(404); return rs.end(); }
  if (/^gw\./.test(host)) { // 가짜 GW: 로그인 → 첫 화면(왼쪽 메뉴에 경영정보) → 누르면 MIS 새 창
    if (u.pathname === "/main_frame.aspx" && /gwS=1/.test(ck)) return html(rs, `<!doctype html><meta charset="utf-8"><body><iframe src="/menu.aspx" style="width:200px;height:300px"></iframe><div>HOME</div></body>`);
    if (u.pathname === "/menu.aspx") return html(rs, `<!doctype html><meta charset="utf-8"><body><ul><li><a href="#"><span>메일</span></a></li><li><a href="#" id="mis"><span>경영정보</span></a></li></ul><script>document.getElementById("mis").onclick=function(e){e.preventDefault();window.open("https://mis.madforgarlic.com:8443/MainFrame/Main.do?sso=1","_blank");}</script></body>`);
    if (/gwS=1/.test(ck)) { rs.writeHead(302, { location: "https://gw.madforgarlic.com/main_frame.aspx" }); return rs.end(); }
    return html(rs, `<!doctype html><meta charset="utf-8"><body><input type="text" value=""><input type="password"><button id="b">LOGIN</button><script>window.__tries=0;document.getElementById("b").onclick=function(){window.__tries++;if(document.querySelector("input[type=password]").value==="pw123"){document.cookie="gwS=1;path=/";location.href="/main_frame.aspx";}}</script></body>`);
  }
  if (/^mis\./.test(host)) { // 가짜 MIS: GW에서 넘어오면(sso) 로그인된 채로, 주문등록 화면은 mock/ 파일
    const f = u.pathname.split("/").pop();
    if (f === "Main.do") {
      if (u.searchParams.get("sso") === "1") { rs.writeHead(302, { location: "https://mis.madforgarlic.com:8443/MainFrame/Main.do", "set-cookie": "misS=1; Path=/" }); return rs.end(); }
      if (!/misS=1/.test(ck)) return html(rs, `<!doctype html><meta charset="utf-8"><body><input type="text" id="uid" value=""><input type="password" id="upw"><a href="#" id="go">LOGIN</a><script>document.getElementById("go").onclick=function(e){e.preventDefault();if(document.getElementById("upw").value==="pw123"&&document.getElementById("uid").value==="tester"){document.cookie="misS=1;path=/";location.reload();}}</script></body>`);
      return html(rs, `<!doctype html><meta charset="utf-8"><title>MIS</title><body style="margin:0"><iframe src="menu.html" style="width:200px;height:400px"></iframe><div id="tabs"></div><script>window.__master=${JSON.stringify(master)};window.__saved={"46492":{"900011":4},"49212":{"900015":2}};function openTab(s){var f=document.createElement("iframe");f.src=s;f.style.cssText="width:600px;height:400px";document.getElementById("tabs").appendChild(f);}</script></body>`);
    }
    const file = path.join(HERE, "mock", path.basename(f));
    if (fs.existsSync(file)) { rs.writeHead(200, { "Content-Type": f.endsWith(".js") ? "text/javascript" : "text/html; charset=utf-8" }); return rs.end(fs.readFileSync(file)); }
    rs.writeHead(404); return rs.end();
  }
  rs.writeHead(404); rs.end();
});
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
const port = srv.address().port;
const rules = ["gw.madforgarlic.com", "mis.madforgarlic.com", "script.google.com", "script.googleusercontent.com", "mfgkorea.github.io"].map((h) => `MAP ${h} 127.0.0.1:${port}`).concat(["MAP * ~NOTFOUND", "EXCLUDE 127.0.0.1", "EXCLUDE localhost"]).join(", ");
const ctx = await chromium.launchPersistentContext(TMP + "/prof", {
  executablePath: fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined, headless: true, env: { ...process.env, TZ: ZONE },
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, `--host-resolver-rules=${rules}`, "--ignore-certificate-errors", "--no-proxy-server"],
});
const getSW = async () => ctx.serviceWorkers().find((w) => w.url().startsWith("chrome-extension://")) || (await ctx.waitForEvent("serviceworker", { timeout: 40000 }));
const sw = async (fn, a) => { for (let i = 0; i < 6; i++) { try { return await (await getSW()).evaluate(fn, a); } catch (e) { await sleep(400); } } return null; };
const extId = (await getSW()).url().split("/")[2], ver = await sw(() => chrome.runtime.getManifest().version);
const pop = await ctx.newPage(); await pop.goto(`chrome-extension://${extId}/popup.html`); // 서비스 워커가 잠들지 않게 확장 화면 하나를 열어 둠
const setSt = (o) => sw((o) => chrome.storage.local.set(o), o), getSt = (k) => sw((k) => chrome.storage.local.get(k), k);
let fails = 0, n = 0; const ok = (c, m, extra) => { n++; console.log((c ? "통과 " : "실패 ") + m + (c || !extra ? "" : "\n   " + extra)); if (!c) fails++; };
console.log(`# 확장 ${ver} · 오늘 ${T} · 가짜 서버 127.0.0.1:${port} (진짜 서버로는 안 나감)`);


await setSt({ id: "tester", pw: "pw123", on: true, auto: false, tries: [] });
const jobOf = async () => ((await getSt(["job"])) || {}).job || null;
const until = async (fn, ms, every = 500) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await fn(); if (v) return v; await sleep(every); } return null; };
const misPages = () => ctx.pages().filter((p) => /madforgarlic/.test(p.url()));
const logs = async () => (((await getSt(["logs"])) || {}).logs || []).map((l) => (typeof l === "string" ? l : JSON.stringify(l)));

// ① 폰에서 발주 수량을 넣기 시작함 → PC가 MIS 주문등록을 미리 엶 (전송은 아직)
let w0 = Date.now();
store.misWarm = { at: w0, day: T };
const ready = await until(async () => { const j = await jobOf(); return j && j.warm && j.stage === "start" ? j : null; }, 90000);
const readySec = Math.round((Date.now() - w0) / 100) / 10;
ok(!!ready, `발주 입력 신호 → 미리 준비 창이 MIS 주문등록까지 열림 (${readySec}초)`, JSON.stringify(await jobOf()).slice(0, 300));
ok(!store.misPush, "미리 여는 동안 전송(misPush)은 건드리지 않음", JSON.stringify(store.misPush));
ok(misPages().length >= 1, `GW·MIS 창이 열려 있음 (${misPages().length}개)`);
const pagesBefore = misPages().length, statusBefore = statusN;
await sleep(6000);
const j6 = await jobOf();
ok(j6 && j6.warm && misPages().length === pagesBefore, "전송이 없으면 창을 열어 둔 채 기다림 (새 창 안 엶)", JSON.stringify(j6).slice(0, 200));
ok(statusN - statusBefore <= 4, `기다리는 동안 시트는 3초에 한 번쯤만 봄 (6초에 ${statusN - statusBefore}번)`);

// ② [GW 전송]을 누름 → 새 창 없이 미리 연 창이 바로 받아 넣음
const t1 = Date.now();
store.misPush = { date: T, id: t1, at: t1, status: "pending", n: 3 };
let maxPages = misPages().length, saved = null;
while (Date.now() - t1 < 90000 && !/done|error/.test(store.misPush.status)) {
  await sleep(500); maxPages = Math.max(maxPages, misPages().length);
  for (const p of ctx.pages()) { if (!p.url().includes("Main.do")) continue; const s = await p.evaluate(() => window.__saved).catch(() => null); if (s && Object.keys(s).length) saved = s; }
}
const P = store.misPush, pickSec = Math.round(((P.startAt || Date.now()) - t1) / 100) / 10, doneSec = Math.round(((P.doneAt || Date.now()) - t1) / 100) / 10;
ok(P.status === "done" && P.saved === 3 && P.total === 3, `전송 → 미리 연 창이 받아 저장까지 (${doneSec}초, 3/3)`, JSON.stringify(P).slice(0, 400));
ok(pickSec <= 6, `받기까지 ${pickSec}초 (예전 새 창은 약 14초)`, JSON.stringify(P).slice(0, 200));
ok(maxPages <= pagesBefore, `전송 때 새 창을 열지 않음 (창 ${pagesBefore} → 가장 많을 때 ${maxPages})`);
const flat = Object.assign({}, ...Object.values(saved || {}));
ok(Number(flat["900001"]) === 3 && Number(flat["900002"]) === 5 && Number(flat["900005"]) === 2, `MIS에 들어간 수량 품목1 = 3 · 품목2 = 5 · 품목5 = 2`, JSON.stringify(saved));
ok(P.tm && P.tm.claim != null && P.tm.fill != null && P.tm.done != null, `전송 단계 시각이 misPush.tm에 남음 (${JSON.stringify(P.tm)})`);
await until(() => !misPages().length && store.misAgent && store.misAgent.tm, 15000);
const tm = (store.misAgent || {}).tm || {};
ok(tm.warm === 1 && tm.adopt != null && tm.prep != null, `확장 기록 misAgent.tm: 미리 연 창이었음 (warm ${tm.warm} · adopt ${tm.adopt}초 · prep ${tm.prep}초)`, JSON.stringify(store.misAgent).slice(0, 300));
ok(!misPages().length, `끝난 뒤 창을 닫음 (남은 ${misPages().length}개)`);
const L1 = await logs();
ok(L1.some((l) => /미리 연 창이 전송을 받음/.test(l)), "확장 기록에 '미리 연 창이 전송을 받음'", L1.slice(-8).join(" | "));
ok(!(await jobOf()), "작업이 끝남");

// ③ 같은 신호로는 다시 열지 않음
await sleep(5000);
ok(!(await jobOf()) && !misPages().length, "이미 쓴 신호로 다시 열지 않음");

// ④ 전송 없이 시간이 지나면 닫음 (계획 ttlMin = 0.5분으로 줄여서)
PLAN = PLAN.map((x) => (x && x.kind === "warm" ? { ...x, ttlMin: 0.5 } : x));
await setSt({ warmSt: {} }); // 계획을 다시 받게 (한 시간에 한 번)
const t2 = Date.now(), p0 = planN;
store.misWarm = { at: t2, day: T };
const r2 = await until(async () => { const j = await jobOf(); return j && j.warm ? j : null; }, 60000);
ok(!!r2 && planN > p0 && r2.warm.ttl === 30000, `계획을 새로 받아 짧은 시간(30초)으로 미리 엶 (계획 ${planN - p0}번 받음)`, JSON.stringify(r2).slice(0, 200));
const closed = await until(async () => !(await jobOf()), 120000, 1000);
const closeSec = Math.round((Date.now() - t2) / 1000);
const L2 = (await until(async () => { const l = await logs(); return l.some((x) => /동안 전송이 없어 닫음/.test(x)) ? l : null; }, 5000)) || (await logs()); /* 창을 닫은 뒤에 기록을 적음 → 조금 기다려 봄 */
ok(closed && L2.some((l) => /동안 전송이 없어 닫음/.test(l)), `전송이 없으니 닫음 (${closeSec}초 뒤)`, L2.slice(-6).join(" | "));
ok(store.misPush.id === t1 && store.misPush.status === "done", "닫을 때 지난 전송 기록은 그대로");
await until(() => !misPages().length, 10000);
ok(!misPages().length, "닫은 뒤 남은 창 없음");

// ⑤ 계획에서 끄면(off:1) 열지 않음
PLAN = PLAN.map((x) => (x && x.kind === "warm" ? { ...x, off: 1 } : x));
await setSt({ warmSt: {} });
store.misWarm = { at: Date.now(), day: T };
await sleep(12000);
const ws = ((await getSt(["warmSt"])) || {}).warmSt || {};
ok(!(await jobOf()) && !misPages().length && /꺼짐/.test(ws.msg || ""), `계획 off:1 → 열지 않음 (${ws.msg || ""})`, JSON.stringify(ws));

// ⑥ 매출 요청(Gross 불러오기)이 오면 미리 연 창을 닫고 매출부터
PLAN = PLAN.map((x) => (x && x.kind === "warm" ? { ...x, off: 0, ttlMin: 10 } : x));
await setSt({ warmSt: {} });
store.misWarm = { at: Date.now(), day: T };
const r3 = await until(async () => { const j = await jobOf(); return j && j.warm ? j : null; }, 60000);
ok(!!r3, "다시 켜면 미리 엶");
store.salesPush = { id: Date.now(), at: Date.now(), status: "pending", kind: "gross" };
const sj = await until(async () => { const j = await jobOf(); return j && j.kind === "sales" ? j : null; }, 30000);
const L3 = await logs();
ok(!!sj && L3.some((l) => /매출 요청이 들어옴/.test(l)), "매출 요청 → 미리 연 창을 닫고 매출 창을 엶", L3.slice(-6).join(" | "));
console.log(`# 시트 부른 수: 상태 ${statusN} · 고른 칸 ${keysN} · 전체 ${fullN} · 계획 ${planN}`);
if (V || fails) console.log("확장 기록:\n   " + (await logs()).slice(-20).join("\n   "));
await ctx.close(); srv.close();
console.log(fails ? `실패 ${fails}개 / ${n}` : `모두 통과 (${n}개)`); process.exit(fails ? 1 : 0);
