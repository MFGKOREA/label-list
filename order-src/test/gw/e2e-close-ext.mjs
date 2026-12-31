// 마감 수집 시험 (확장 gw-agent 1.18.0을 진짜로 올려서): 상시 수집이 꺼져 있어도 밤에 한 번 스스로 오늘 실적을 요청하는지, 성공하면 그날은 멈추는지,
//  실패하면 5분 뒤로 미루는지, 계획에서 빼면 안 하는지, 확장이 낮으면 진단 줄을 남기는지 (상시 수집이 꺼져 있으면 버전 확인을 하는 곳이 없었음)
//  크롬의 --host-resolver-rules로 시트·GW·MIS·GitHub Pages 주소를 모두 이 시험의 가짜 서버(127.0.0.1)로 보냄 → 진짜 서버에는 요청이 나가지 않음
//  시각: 시험에서는 limits.closeAnyTime으로 21:10을 기다리지 않음 (시각 판단은 periodic.test.mjs C3~C6이 봄)
// 사용: node order-src/test/gw/e2e-close-ext.mjs [--v]
import fs from "fs";
import os from "os";
import path from "path";
import https from "https";
import { execFileSync } from "child_process";
import { fileURLToPath } from "url";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, "../../.."), EXT = REPO + "/gw-agent", V = process.argv.includes("--v");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "gw-close-")), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", TMP + "/key.pem", "-out", TMP + "/cert.pem", "-days", "2", "-subj", "/CN=localhost"], { stdio: "ignore" });
const kday = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10), addDay = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const T = kday(Date.now());
// 가짜 시트: 어제까지 다 받아 둠 (상시 수집이 켜져 있어도 할 일이 없는 상태)
const store = { "master.order": { rows: Array.from({ length: 120 }, (_, i) => [i]) }, forecast: {} };
for (let i = 1; i < 60; i++) { const x = addDay(T, -i); store.forecast[x] = { fc: "100", act: "90" }; if (i <= 40) store["menuDay." + x] = { at: 1, rows: [{ m: "a", q: 1 }] }; }
for (let i = 0; i < 30; i++) store["pad" + i] = 1;
const SHIPPED = fs.readFileSync(REPO + "/gw-plan.json", "utf8");
let planBody = SHIPPED, verBody = JSON.stringify({ minVer: "1.17.7" });
const writes = [];
const mergeInto = (a, p) => { a = a && typeof a === "object" ? a : {}; Object.keys(p).forEach((k) => { if (p[k] === null) delete a[k]; else if (p[k] && typeof p[k] === "object" && !Array.isArray(p[k])) a[k] = mergeInto(a[k], p[k]); else a[k] = p[k]; }); return a; };
const pick = (o, ks) => { const out = {}; if (o) ks.forEach((k) => { if (o[k] != null) out[k] = o[k]; }); return out; };
const srv = https.createServer({ key: fs.readFileSync(TMP + "/key.pem"), cert: fs.readFileSync(TMP + "/cert.pem") }, async (rq, rs) => {
  const host = String(rq.headers.host || "").replace(/:\d+$/, ""), u = new URL(rq.url, "https://x");
  let body = ""; for await (const c of rq) body += c;
  const json = (o) => { rs.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }); rs.end(JSON.stringify(o)); };
  if (/script\.google/.test(host)) {
    if (rq.method === "POST") { const b = JSON.parse(body); writes.push(JSON.parse(body)); if (b.action === "set") { if (b.value === null) delete store[b.key]; else store[b.key] = b.value; } else if (b.action === "merge") store[b.key] = mergeInto(store[b.key], b.patch); return json({ ok: true, data: { [b.key]: store[b.key] } }); }
    if (u.searchParams.get("status")) return json({ ok: true, status: { misPush: pick(store.misPush, ["date", "id", "at", "status", "startAt", "doneAt", "by"]), salesPush: pick(store.salesPush, ["id", "at", "status", "startAt", "doneAt"]), misAgent: pick(store.misAgent, ["at", "mode", "grid"]) }, ver: "1", locked: false });
    return json({ ok: true, data: store });
  }
  if (/github\.io/.test(host)) {
    const f = u.pathname.split("/").pop(), hd = (t) => rs.writeHead(200, { "Content-Type": t, "Access-Control-Allow-Origin": "*" });
    if (f === "gw-plan.json") { hd("application/json"); return rs.end(planBody); }
    if (f === "gw-ver.json") { hd("application/json"); return rs.end(verBody); }
    if (f === "mis-sales.js" || f === "mis-agent.js" || f === "mis.js") { hd("text/javascript"); return rs.end(fs.readFileSync(REPO + "/" + f)); }
  }
  rs.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); rs.end("<!doctype html><meta charset=utf-8><title>가짜 GW</title><body>가짜 GW (메뉴 없음)</body>");
});
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
const port = srv.address().port;
const rules = ["gw.madforgarlic.com", "mis.madforgarlic.com", "script.google.com", "script.googleusercontent.com", "mfgkorea.github.io"].map((h) => `MAP ${h} 127.0.0.1:${port}`).concat(["MAP * ~NOTFOUND", "EXCLUDE 127.0.0.1", "EXCLUDE localhost"]).join(", ");
// 확장의 빠른 확인은 그 PC 시각 8~22시에만 3초마다 → 그 밖이면 30초 알람으로만 돎. 시험 시간대를 9~12시·15~21시인 곳으로 골라 늘 같은 조건에서 (e2e-auto와 같음)
const pickTZ = () => {
  if (process.env.E2E_TZ) return process.env.E2E_TZ;
  const zones = ["Asia/Seoul", "Asia/Shanghai", "Asia/Kolkata", "Asia/Dubai", "Europe/Moscow", "Europe/Berlin", "Europe/London", "America/Sao_Paulo", "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "Pacific/Honolulu", "Pacific/Auckland", "Australia/Sydney"];
  const hourIn = (z) => { const p = new Intl.DateTimeFormat("en-US", { timeZone: z, hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date()); const h = +p.find((x) => x.type === "hour").value, m = +p.find((x) => x.type === "minute").value; return h + m / 60; };
  return zones.find((z) => { const h = hourIn(z); return (h >= 9 && h < 12) || (h >= 15 && h < 21); }) || "Asia/Seoul";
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
const until = async (fn, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const r = await fn(); if (r) return r; await sleep(500); } return null; };
const closeReqs = () => writes.filter((w) => w.key === "salesPush" && w.action === "set" && w.value && w.value.src === "pc-close");
const anyPcReqs = () => writes.filter((w) => w.key === "salesPush" && w.action === "set" && w.value && /^pc/.test(w.value.src || ""));
const cst = async () => ((await getSt("closeSt")) || {}).closeSt || {};
let fails = 0, n = 0; const ok = (c, m, extra) => { n++; console.log((c ? "통과 " : "실패 ") + m + (c || !extra ? "" : "\n   " + extra)); if (!c) fails++; };
console.log(`# 확장 ${ver} · 시험 시간대 ${TZ} · 오늘(한국) ${T} · 가짜 서버 127.0.0.1:${port}`);
ok(ver === JSON.parse(fs.readFileSync(EXT + "/manifest.json", "utf8")).version && ver >= "1.18.0", "확장 판 " + ver);

// 1) 상시 수집 꺼짐(auto false) + 당일 되풀이 꺼짐 + 계획에 마감 수집 → 밤 요청 한 번, 그 요청으로 자동 창을 엶
await setSt({ id: "tester", pw: "pw123", on: true, auto: false, per: false, tries: [], limits: { closeAnyTime: true }, closeSt: {} });
const r1 = await until(() => closeReqs()[0], 60000);
const q1 = r1 && r1.value;
ok(!!q1 && q1.kind === "gross" && q1.from === T && q1.to === T && q1.close === 1 && q1.also && q1.also.menu && q1.also.menu.force === 1 && q1.also.sets && !q1.also.linecheck, "상시 수집이 꺼져 있어도 오늘 Gross + 메뉴 + Set을 한 요청으로", JSON.stringify(q1));
const j1 = await until(async () => { const { job } = (await getSt("job")) || {}; return job && job.kind === "sales" ? job : null; }, 20000);
ok(!!j1 && q1 && j1.id === "s" + q1.id, "그 요청으로 자동 창을 엶 (폰 버튼과 같은 길)", JSON.stringify(j1 && { kind: j1.kind, id: j1.id }));
const s1 = await cst();
ok(s1.day === T && s1.reqId === (q1 && q1.id) && /스스로 받는 중/.test(s1.msg || "") && s1.cfg && s1.cfg.verify === 1, "확장 설정 창에 보일 상태 · 오늘 계획을 받아 둠", JSON.stringify(s1));
ok(anyPcReqs().length === 1, "상시 수집 요청(src pc)은 없음 — 마감 수집 하나뿐 (" + anyPcReqs().length + "개)");

// 2) 받았다고 적히면(가짜) → 창을 닫고 그날은 끝, 더 요청하지 않음
store.salesPush = { ...store.salesPush, status: "done", startAt: Date.now(), doneAt: Date.now() + 1000, text: "가짜: 받음" };
const s2 = await until(async () => { const s = await cst(); return s.okAt ? s : null; }, 20000);
ok(!!s2 && /마감 실적 받아 둠/.test(s2.msg || "") && s2.failN === 0, "받으면 그날 마감 수집 끝 (상태: " + (s2 && s2.msg) + ")", JSON.stringify(s2));
await until(async () => !((await getSt("job")) || {}).job, 20000);
await sleep(8000);
ok(closeReqs().length === 1, "받은 뒤에는 그날 다시 요청하지 않음 (" + closeReqs().length + "번)");

// 3) 못 받음(error) → 5분 뒤로 미룸 (그새 다시 요청하지 않음)
await setSt({ closeSt: {} });
const r3 = await until(() => closeReqs()[1], 30000);
ok(!!r3, "새 날(상태 지움) → 다시 요청");
await until(async () => { const { job } = (await getSt("job")) || {}; return job && job.kind === "sales" ? job : null; }, 20000);
store.salesPush = { ...store.salesPush, status: "error", startAt: Date.now(), doneAt: Date.now() + 1000, text: "가짜: 못 받음" };
const s3 = await until(async () => { const s = await cst(); return s.failN === 1 ? s : null; }, 20000);
ok(!!s3 && /5분 뒤 다시/.test(s3.msg || "") && s3.next - Date.now() > 3.5 * 60e3, "못 받으면 5분 뒤 다시 (상태: " + (s3 && s3.msg) + ")", JSON.stringify(s3));
await sleep(6000);
ok(closeReqs().length === 2, "5분이 안 지났으면 다시 요청하지 않음 (" + closeReqs().length + "번)");

// 4) 계획에서 close 항목을 빼면(off) 그날은 안 함 — 확장을 다시 깔지 않고 끔
planBody = JSON.stringify(JSON.parse(SHIPPED).map((j) => (j.kind === "close" ? { ...j, off: 1 } : j)));
await until(async () => !((await getSt("job")) || {}).job, 20000);
await setSt({ closeSt: {} });
const s4 = await until(async () => { const s = await cst(); return s.off ? s : null; }, 20000);
await sleep(4000);
ok(!!s4 && /꺼짐/.test(s4.msg || "") && closeReqs().length === 2, "계획에서 끄면 요청하지 않음 (상태: " + (s4 && s4.msg) + ")", JSON.stringify(s4));

// 5) 상시 수집이 꺼져 있어도 하루 한 번 필요한 확장 버전을 봄 → 낮으면 진단 줄(gwDiag)
planBody = SHIPPED; verBody = JSON.stringify({ minVer: "9.9.9" });
await setSt({ closeSt: {} });
const g5 = await until(() => (store.gwDiag && store.gwDiag.code === "ver" ? store.gwDiag : null), 20000);
ok(!!g5 && /9\.9\.9/.test(g5.diagMsg || g5.why || ""), "확장이 필요한 버전보다 낮으면 진단 줄을 남김 (상시 수집 꺼짐에서도)", JSON.stringify(store.gwDiag));

// 6) 자동입력을 끄면(on false) 아무것도 안 함
await until(() => closeReqs().length === 3, 20000); // 5)에서 상태를 지웠으니 그날 요청이 하나 더 나감 → 받은 것으로 끝냄
store.salesPush = { ...store.salesPush, status: "done", startAt: Date.now(), doneAt: Date.now() + 1000 };
await until(async () => !((await getSt("job")) || {}).job, 20000);
const before6 = closeReqs().length;
await setSt({ on: false, closeSt: {} });
await sleep(8000);
ok(closeReqs().length === before6, "자동입력을 끄면 마감 수집도 안 함 (" + closeReqs().length + "번)");

// 7) 마감 사본 (12/31): 21:20 에 뜨는 daySnap 의 Gross·메뉴·Set = 마감 수집이 '지금' 칸에 남긴 마감 값 (예전엔 20시 중간값이 담겼음)
//    마감 수집 뒤 '지금' 칸의 모양은 e2e-close.mjs A가 진짜 mis-sales.js 로 봄. 여기서는 확장이 그 칸을 21:20에 그대로 떠 가는지 (시각만 시험용으로 당김)
Object.assign(store, { nowSales: { at: Date.now(), day: T, gross: 5550000, by: "gw-agent", close: 1 }, menuNow: { at: Date.now(), day: T, close: 1, rows: [{ c: "x", m: "가", q: 6 }, { c: "x", m: "나", q: 2 }] }, setNow: { at: Date.now(), day: T, close: 1, cust: 77, tot: 3, rows: [{ s: "MGGGR", q: 3 }] } });
store.forecast[T] = { fc: "100", act: "5550000" };
await setSt({ on: true, auto: true, autoSt: { next: Date.now() + 36e5 }, closeSt: { day: T, okAt: Date.now() }, snapSt: {} });
const s7 = await until(async () => { await sw(() => { if (!self.__sd) { self.__sd = self.snapDue; self.snapDue = (n, s, o) => self.__sd(n, s, { ...(o || {}), at: 0, to: 24 * 60 }); } return snapTick(Date.now()); }); return store["daySnap." + T]; }, 40000);
ok(!!s7 && s7.day === T && s7.sales.gross === 5550000 && s7.sales.day === T && s7.menu.n === 2 && s7.sets.tot === 3 && s7.sets.cust === 77 && s7.forecast.act === 5550000, "21:20 사본(daySnap)의 Gross = 마감 값 · 메뉴 · Set 도", JSON.stringify(s7));

if (V) console.log(writes.map((w) => `${w.action} ${w.key} ${JSON.stringify(w.value || w.patch).slice(0, 100)}`).join("\n"));
console.log(`합계: 통과 ${n - fails} · 실패 ${fails}`);
await ctx.close(); srv.close(); fs.rmSync(TMP, { recursive: true, force: true });
process.exit(fails ? 1 : 0);
