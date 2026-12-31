// GW Agent 매출 흐름 시험 (확장을 진짜로 올려서 · 가짜 GW·MIS·시트) — 12/3 "불편 순위"에서 뽑은 경우를 재현
//  크롬의 --host-resolver-rules로 시트·GW·MIS·GitHub Pages 주소를 모두 이 시험의 가짜 서버(127.0.0.1)로 보냄 → 진짜 서버에는 요청이 나가지 않음
//  자료는 지어낸 것만(kv.json 필요 없음). 비밀번호는 시험용 가짜("tester"/"pw123")
//  A 이미 로그인된 GW: 요청 2번 → 로그인은 처음 한 번만 (세션을 다시 씀)
//  B 로그인 화면이 매번 나오는 GW: 매출 요청 3번을 연달아 → 3번 다 받음 (성공한 로그인은 30분 2번 제한에 세지 않음 · 12/2 수불현황 10월·11월 연달아 요청)
//  C 틀린 비밀번호: 자료 읽기는 1번에서 멈춤(계정 잠김 방지는 그대로 30분에 2번 · 2.0.0부터 그중 1번은 발주 전송 몫) · 그 뒤 요청은 시도 없이 멈춤 · 글에 남은 분
//  D 시트 응답이 느린 날: 확인 한 번(상태 읽기)을 기다리는 사이에 GW → MIS → 읽기 시작까지 가서 GW 탭이 닫힘 → "GW 탭이 닫힘"으로 멈추지 않고 받음 (11/26·11/29 collectLog)
//  E 자동 창이 읽기 전에 닫힘(사람이 닫음·크롬이 정리): 한 번은 스스로 다시 열어 받음 · 또 닫히면 "자동 창이 닫힘" (11/26 collectLog)
// 사용: node order-src/test/gw/e2e-gwflow.mjs [--v] [--only A,D] [--ext <다른 확장 폴더>]   (--ext: 매장 PC에 깔린 옛 버전으로 같은 경우를 돌려 볼 때)
import fs from "fs";
import os from "os";
import path from "path";
import https from "https";
import { execFileSync } from "child_process";
import { fileURLToPath } from "url";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, "../../..");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const EXT = path.resolve(arg("--ext", REPO + "/gw-agent")), V = process.argv.includes("--v"), ONLY = (arg("--only", "") || "").split(",").filter(Boolean);
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "gw-flow-")), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", TMP + "/key.pem", "-out", TMP + "/cert.pem", "-days", "2", "-subj", "/CN=localhost"], { stdio: "ignore" });

// ---- 가짜 시트 · GW · MIS ----
const store = { "master.order": { rows: Array.from({ length: 60 }, (_, i) => [i]) }, forecast: {} };
for (let i = 0; i < 40; i++) store["pad" + i] = 1;
const S = { forget: false, loginTries: 0, holdRoot: null, race: null }; // forget: GW가 세션을 기억하지 않음(창을 열 때마다 로그인 화면)
const writes = [], hits = [];
const mergeInto = (a, p) => { a = a && typeof a === "object" ? a : {}; Object.keys(p).forEach((k) => { if (p[k] === null) delete a[k]; else if (p[k] && typeof p[k] === "object" && !Array.isArray(p[k])) a[k] = mergeInto(a[k], p[k]); else a[k] = p[k]; }); return a; };
const pick = (o, ks) => { const out = {}; if (o) ks.forEach((k) => { if (o[k] != null) out[k] = o[k]; }); return out; };
const html = (rs, body, extra) => { rs.writeHead(200, { "Content-Type": "text/html; charset=utf-8", ...(extra || {}) }); rs.end(body); };
const LOGIN = `<!doctype html><meta charset="utf-8"><title>가짜 GW 로그인</title><body><form action="/dologin" method="get"><input type="text" name="id" value=""><input type="password" name="pw"><button type="submit">LOGIN</button></form></body>`;
const GW_MAIN = `<!doctype html><meta charset="utf-8"><title>가짜 GW</title><body><iframe src="/menu.aspx" style="width:200px;height:300px"></iframe><div>HOME</div></body>`;
const GW_MENU = `<!doctype html><meta charset="utf-8"><body><ul><li><a href="#"><span>메일</span></a></li><li><a href="#" id="mis"><span>경영정보</span></a></li></ul><script>document.getElementById("mis").onclick=function(e){e.preventDefault();window.open("https://mis.madforgarlic.com:8443/MainFrame/Main.do?sso=1","_blank");}</script></body>`;
const MIS_LOGIN = `<!doctype html><meta charset="utf-8"><body><input type="text" id="uid" value=""><input type="password" id="upw"><a href="#" id="go">LOGIN</a></body>`;
const MIS_MAIN = `<!doctype html><meta charset="utf-8"><title>MIS</title><body style="margin:0"><iframe src="menu2.html" id="left" style="width:200px;height:300px;border:0"></iframe><div id="tabs"></div><script>window.openTab=function(u){var f=document.createElement("iframe");f.src=u;f.style.cssText="width:600px;height:300px;border:0";document.getElementById("tabs").appendChild(f);};</script></body>`;
const srv = https.createServer({ key: fs.readFileSync(TMP + "/key.pem"), cert: fs.readFileSync(TMP + "/cert.pem") }, async (rq, rs) => {
  const host = String(rq.headers.host || "").replace(/:\d+$/, ""), u = new URL(rq.url, "https://x"), ck = rq.headers.cookie || "";
  let body = ""; for await (const c of rq) body += c;
  hits.push(host + u.pathname);
  const json = (o) => { rs.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }); rs.end(JSON.stringify(o)); };
  if (/script\.google/.test(host)) {
    if (rq.method === "POST") { const b = JSON.parse(body); writes.push(JSON.parse(body)); if (b.action === "set") { if (b.value === null) delete store[b.key]; else store[b.key] = b.value; } else if (b.action === "merge") store[b.key] = mergeInto(store[b.key], b.patch); return json({ ok: true, data: { [b.key]: store[b.key] } }); }
    if (u.searchParams.get("status")) {
      if (S.race) await S.race.onStatus(); // D: 이 확인 한 번을 MIS가 읽기 시작할 때까지 붙듦 (느린 시트)
      return json({ ok: true, status: { misPush: pick(store.misPush, ["date", "id", "at", "status", "startAt", "doneAt", "by"]), salesPush: pick(store.salesPush, ["id", "at", "status", "startAt", "doneAt"]), misAgent: pick(store.misAgent, ["at", "mode", "grid"]) }, ver: "1", locked: false });
    }
    return json({ ok: true, data: store });
  }
  if (/github\.io/.test(host)) { const f = u.pathname.split("/").pop(); if (["mis-sales.js", "mis-agent.js", "mis.js"].includes(f)) { rs.writeHead(200, { "Content-Type": "text/javascript", "Access-Control-Allow-Origin": "*" }); return rs.end(fs.readFileSync(REPO + "/" + f)); } rs.writeHead(404); return rs.end(); }
  if (/^gw\./.test(host)) {
    if (u.pathname === "/dologin") { S.loginTries++; const good = u.searchParams.get("pw") === "pw123" && u.searchParams.get("id") === "tester"; rs.writeHead(302, { location: good ? "/main_frame.aspx" : "/", ...(good ? { "set-cookie": "gwS=1; Path=/" } : {}) }); return rs.end(); }
    if (u.pathname === "/main_frame.aspx" && /gwS=1/.test(ck)) { if (S.race) await S.race.onMain(); return html(rs, GW_MAIN); }
    if (u.pathname === "/menu.aspx") return html(rs, GW_MENU);
    if (u.pathname === "/") {
      if (S.holdRoot) await S.holdRoot.wait; // E: GW 첫 화면이 뜨기 전(읽기 전)에 창이 닫히는 경우를 만들려고 붙듦
      if (S.forget) return html(rs, LOGIN, { "set-cookie": "gwS=; Path=/; Max-Age=0" });
      if (/gwS=1/.test(ck)) { rs.writeHead(302, { location: "/main_frame.aspx" }); return rs.end(); }
      return html(rs, LOGIN);
    }
    rs.writeHead(404); return rs.end();
  }
  if (/^mis\./.test(host)) { // 가짜 MIS: GW에서 넘어오면(sso) 로그인된 채로. 매출 화면(MiscellaneousReport)은 mock/ 파일
    const f = u.pathname.split("/").pop();
    if (f === "Main.do") {
      if (u.searchParams.get("sso") === "1") { rs.writeHead(302, { location: "https://mis.madforgarlic.com:8443/MainFrame/Main.do", "set-cookie": "misS=1; Path=/" }); return rs.end(); }
      return html(rs, /misS=1/.test(ck) ? MIS_MAIN : MIS_LOGIN);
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
// 확장은 08~22시에만 3초마다 확인함(그 밖엔 30초) → 늘 같은 조건으로 돌게 낮인 시간대를 고름 (e2e-auto.mjs와 같은 방법)
const pickTZ = () => {
  if (process.env.E2E_TZ) return process.env.E2E_TZ;
  const zones = ["Asia/Seoul", "Asia/Shanghai", "Asia/Kolkata", "Asia/Dubai", "Europe/Moscow", "Europe/Berlin", "Europe/London", "America/Sao_Paulo", "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "Pacific/Honolulu", "Pacific/Auckland", "Australia/Sydney"];
  const hourIn = (z) => { const p = new Intl.DateTimeFormat("en-US", { timeZone: z, hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date()); return +p.find((x) => x.type === "hour").value + +p.find((x) => x.type === "minute").value / 60; };
  return zones.find((z) => { const h = hourIn(z); return h >= 9 && h < 20; }) || "Asia/Seoul";
};
const TZ = pickTZ();
const ctx = await chromium.launchPersistentContext(TMP + "/prof", {
  executablePath: fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined, headless: true, env: { ...process.env, TZ },
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, `--host-resolver-rules=${rules}`, "--ignore-certificate-errors", "--no-proxy-server"],
});
const getSW = async () => ctx.serviceWorkers().find((w) => w.url().startsWith("chrome-extension://")) || (await ctx.waitForEvent("serviceworker", { timeout: 40000 }));
const sw = async (fn, a) => { for (let i = 0; i < 6; i++) { try { return await (await getSW()).evaluate(fn, a); } catch (e) { await sleep(400); } } return null; };
const extId = (await getSW()).url().split("/")[2], ver = await sw(() => chrome.runtime.getManifest().version);
const pop = await ctx.newPage(); await pop.goto(`chrome-extension://${extId}/popup.html`); // 서비스 워커가 잠들지 않게 확장 화면 하나를 열어 둠
const setSt = (o) => sw((o) => chrome.storage.local.set(o), o), getSt = (k) => sw((k) => chrome.storage.local.get(k), k);
const until = async (fn, ms, step = 300) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const r = await fn(); if (r) return r; await sleep(step); } return null; };
let fails = 0, n = 0; const ok = (c, m, extra) => { n++; console.log((c ? "통과 " : "실패 ") + m + (c || !extra ? "" : "\n   " + extra)); if (!c) fails++; };
const want = (k) => !ONLY.length || ONLY.includes(k);
console.log(`# 확장 ${ver} (${path.relative(REPO, EXT) || EXT}) · 시험 시간대 ${TZ} · 가짜 서버 127.0.0.1:${port} (진짜 서버로는 안 나감)`);

// 매출 요청 한 건(폰 [Gross 불러오기]와 같은 모양)을 넣고 끝날 때까지 기다림. 가짜 MIS에는 10/20~10/24 매출이 있음
let lastId = 0;
const ask = () => { const t = Math.max(Date.now(), lastId + 1); lastId = t; store.salesPush = { id: t, at: t, status: "pending", from: "2026-10-20", to: "2026-10-24" }; return t; };
const jobOf = async () => ((await getSt("job")) || {}).job || null;
const settle = async (ms = 90000) => { // 결과(done·error)가 적히고 자동 창이 닫힐 때까지
  const p = await until(() => (/done|error/.test((store.salesPush || {}).status || "") ? store.salesPush : null), ms);
  await until(async () => !(await jobOf()), 20000);
  return p || store.salesPush || {};
};
const one = async () => { ask(); return settle(); };
const brief = (p) => JSON.stringify(pick(p, ["status", "text"])).slice(0, 300);
const reset = async (o = {}) => { await until(async () => !(await jobOf()), 20000); S.forget = false; S.loginTries = 0; S.holdRoot = null; S.race = null; await setSt({ id: "tester", pw: "pw123", on: true, auto: false, per: false, hron: false, tries: [], tried: {}, ...o }); };
const logs = async () => (((await getSt("logs")) || {}).logs || []).slice(0, 14).reverse().join("\n   ");

// A) 이미 로그인된 GW: 두 번째 요청은 로그인 화면이 안 나옴 → 로그인 시도는 한 번뿐
if (want("A")) {
  await reset();
  const a1 = await one(), a2 = await one();
  ok(a1.status === "done" && a2.status === "done", `A 요청 2번 모두 받음 (${a1.status} · ${a2.status})`, brief(a1) + " / " + brief(a2));
  ok(S.loginTries === 1, `A 이미 로그인된 GW 세션은 다시 씀 (GW 로그인 시도 ${S.loginTries}번)`);
  ok(store.forecast["2026-10-24"] && store.forecast["2026-10-24"].act === "16366000", "A 가짜 MIS의 10/24 Gross가 시트에 들어감 (" + ((store.forecast["2026-10-24"] || {}).act || "없음") + ")");
}

// B) 로그인 화면이 매번 나오는 GW: 요청 3번을 연달아. 성공한 로그인까지 세면 3번째가 "GW 로그인 2번 실패"로 멈춤
if (want("B")) {
  await reset(); S.forget = true;
  const r = []; for (let i = 0; i < 3; i++) r.push(await one());
  ok(r.every((p) => p.status === "done"), `B 로그인 화면이 매번 나와도 요청 3번을 다 받음 (${r.map((p) => p.status).join(" · ")})`, r.map(brief).join(" / "));
  ok(S.loginTries === 3, `B 로그인은 요청마다 한 번씩 (${S.loginTries}번)`);
  const tr = ((await getSt("tries")) || {}).tries || [];
  ok(tr.length === 0, `B 성공한 로그인은 30분 2번 제한에 세지 않음 (남은 횟수 기록 ${tr.length}개)`);
  if (V || fails) console.log("   확장 기록:\n   " + (await logs()));
}

// C) 틀린 비밀번호: 자료 읽기는 한 번만 해 보고 멈춤, 그 뒤 요청은 로그인 시도 없이 바로 멈춤
//  12/31 기대가 바뀜(2.0.0): 예전엔 자료 읽기가 2번을 다 써서 30분 동안 발주 전송도 로그인을 못 했음 → 1번은 발주 몫으로 남김 (발주가 그 1번을 쓰는 것은 ext-e2e-login.mjs)
if (want("C")) {
  await reset({ pw: "wrong-pw" }); S.forget = true;
  const c1 = await one(), n1 = S.loginTries, c2 = await one(), n2 = S.loginTries;
  ok(c1.status === "error" && /GW 로그인 1번 실패 · 남은 1번은 발주 전송 몫/.test(c1.text || "") && n1 === 1, `C 틀린 비밀번호로 자료 읽기는 로그인 1번에서 멈춤 (시도 ${n1}번)`, brief(c1));
  ok(c2.status === "error" && n2 === 1, `C 그 뒤 요청은 로그인을 더 시도하지 않음 (시도 ${n2}번 그대로)`, brief(c2));
  ok(/\d+분 쉬고 다시/.test(c2.text || "") && /계정 잠김 방지/.test(c2.text || ""), "C 글에 남은 분과 까닭(계정 잠김 방지)이 나옴: " + String(c2.text || "").slice(0, 120));
  await setSt({ tries: [] });
}

// D) 느린 시트: GW 첫 화면이 뜨기 전에 시작한 확인(상태 읽기)이 MIS가 읽기 시작한 뒤에야 돌아옴 → 그 확인은 "GW 단계"라는 옛 기록을 들고 있음
if (want("D")) {
  await reset();
  await one(); // GW 로그인된 상태로 만들어 둠 (다음 요청은 GW → MIS가 빨리 넘어감)
  let statusCame; const came = new Promise((r) => (statusCame = r));
  const R = { main: false, used: false, held: 0,
    onMain: async () => { if (R.main) return; R.main = true; await Promise.race([came, sleep(12000)]); await sleep(150); }, // GW 첫 화면: 다음 확인이 시작될 때까지 붙듦
    onStatus: async () => { if (!R.main || R.used) return; R.used = true; R.held++; statusCame(); const t0 = Date.now(); while (Date.now() - t0 < 12000 && (store.salesPush || {}).status !== "running") await sleep(100); await sleep(600); } };
  S.race = R;
  const d = await one();
  ok(R.held === 1, `D 확인 한 번이 GW 화면부터 MIS 읽기 시작까지 걸쳐 있었음 (붙든 확인 ${R.held}번)`);
  ok(d.status === "done" && !/탭이 닫힘|창이 닫힘/.test(d.text || ""), `D 느린 시트에서도 "GW 탭이 닫힘" 없이 받음 (${d.status})`, brief(d));
  if (V || d.status !== "done") console.log("   확장 기록:\n   " + (await logs()));
  S.race = null;
}

// E) 자동 창이 읽기 전에 닫힘: 한 번은 스스로 다시 엶
if (want("E")) {
  await reset();
  const closeJobTabs = () => sw(async () => { const { job } = await chrome.storage.local.get("job"); if (!job) return 0; const ids = [...(job.tabs || []), ...(job.extra || [])]; for (const id of ids) await chrome.tabs.remove(id).catch(() => {}); return ids.length; });
  const hold = () => { let go; const wait = new Promise((r) => (go = r)); S.holdRoot = { wait, go }; };
  // E1: 한 번 닫힘 → 스스로 다시 열어 받음
  hold(); ask();
  const j1 = await until(async () => { const j = await jobOf(); return j && j.kind === "sales" ? j : null; }, 30000);
  await sleep(500); const closed1 = await closeJobTabs();
  const h1 = S.holdRoot; S.holdRoot = null; h1.go(); // 다시 여는 창은 붙들지 않음
  const e1 = await settle(60000);
  ok(!!j1 && closed1 >= 1, `E 자동 창을 읽기 전에 닫음 (닫은 탭 ${closed1}개)`);
  ok(e1.status === "done", `E 한 번 닫혀도 스스로 다시 열어 받음 (${e1.status})`, brief(e1));
  // E2: 다시 연 창도 닫힘 → 더 열지 않고 알림
  hold(); const id2 = ask();
  const k1 = await until(async () => { const j = await jobOf(); return j && j.id === "s" + id2 ? j : null; }, 30000);
  await sleep(500); await closeJobTabs();
  const k2 = await until(async () => { const j = await jobOf(); return j && j.id === "s" + id2 && k1 && j.openedAt !== k1.openedAt ? j : null; }, 20000);
  if (k2) { await sleep(500); await closeJobTabs(); }
  const e2 = await until(() => (/done|error/.test((store.salesPush || {}).status || "") ? store.salesPush : null), 40000) || store.salesPush || {};
  const h2 = S.holdRoot; S.holdRoot = null; h2.go();
  await sleep(4000);
  const j3 = await jobOf();
  ok(!!k2 && e2.status === "error" && /자동 창이 닫힘/.test(e2.text || "") && !j3, `E 다시 연 창도 닫히면 더 열지 않고 알림 (${e2.status} · 다시 연 창 ${k2 ? "있음" : "없음"} · 남은 작업 ${j3 ? "있음" : "없음"})`, brief(e2));
  if (V || fails) console.log("   확장 기록:\n   " + (await logs()));
}

ok(!hits.some((h) => !/^(gw|mis)\.madforgarlic\.com|^script\.google\.com|^mfgkorea\.github\.io/.test(h)), "GW · MIS · 시트 · Pages 요청이 모두 가짜 서버로만 옴");
const keys = [...new Set(writes.map((w) => w.key))];
ok(keys.every((k) => ["misAgent", "salesPush", "forecast", "salesDiag", "gwDiag"].includes(k)), `시트에 쓴 칸은 요청·결과·PC 신호·진단뿐 (${keys.join(", ")})`);
const sec = (s) => /pw123|wrong-pw/.test(JSON.stringify(s));
ok(!sec(writes) && !sec(((await getSt("logs")) || {}).logs || []), "비밀번호는 시트에도 확장 기록에도 안 남음");
await ctx.close(); srv.close(); fs.rmSync(TMP, { recursive: true, force: true });
console.log(fails ? `실패 ${fails}개 / ${n}` : `모두 통과 (${n}개)`); process.exit(fails ? 1 : 0);
