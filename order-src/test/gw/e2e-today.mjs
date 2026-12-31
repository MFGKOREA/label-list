// 당일 되풀이(오늘 중간값) 시험 (12/3): 매장 PC 확장이 실제로 내는 요청 모양(gw-agent/periodic.js periodBundle)을 그대로 mis-sales.js에 먹여 봄
//  왜: 12/3 시트에서 본 두 가지
//   1) setNow.day 가 28일 전 날(2026-10-31)이었음 — 11/28 19:12 '지금 Gross' 뒤 4분 38초 동안 28일치 Set판매현황을 setNow 한 칸에 차례로 덮어씀
//      (today 표시가 덧붙은 일(also)로 번짐 + today인데 여러 날을 읽음)
//   2) 20시 라인체크는 `now` 본체에 today 표시가 있을 때만 덧붙였는데, 확장이 내는 now 본체에는 today가 없음 → 상시 수집을 켜도 한 번도 안 덧붙음
//  가짜 MIS(mock/today-main.html) + 가짜 Apps Script(test/gas/sim.mjs) + 가짜 알림 서버. 진짜 시트·GW·MIS·알림 서버에는 닿지 않음(그 밖의 주소는 모두 끊음)
// 사용: node order-src/test/gw/e2e-today.mjs
import fs from "fs";
import path from "path";
import vm from "vm";
import { fileURLToPath } from "url";
import { load } from "../gas/sim.mjs";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, "../../..");
vm.runInThisContext(fs.readFileSync(REPO + "/gw-agent/periodic.js", "utf8")); /* periodJobs · periodBundle (확장과 같은 코드) */
const SHIPPED = JSON.parse(fs.readFileSync(REPO + "/gw-plan.json", "utf8"));
const gas = load(REPO + "/apps-script/order/Code.gs");
let fails = 0, oks = 0; const ok = (c, m) => { console.log((c ? "통과 " : "실패 ") + m); if (!c) fails++; else oks++; };
const kToday = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await b.newContext({ timezoneId: "Asia/Seoul" });
const stray = []; /* 가짜가 아닌 곳으로 나가려던 요청 (있으면 실패) */
await ctx.route("**/*", (r) => { stray.push(r.request().url().slice(0, 80)); r.abort(); });
await ctx.route("https://script.google.com/**", async (r) => {
  const q = r.request();
  const body = q.method() === "GET" ? await gas.getAsync(Object.fromEntries(new URL(q.url()).searchParams)) : gas.post(JSON.parse(q.postData()));
  r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
});
const pushes = []; /* 한글표시사항 앱(수원) 알림 — 가짜가 받음 */
await ctx.route("https://label.test/**", (r) => { pushes.push(JSON.parse(r.request().postData() || "{}")); r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ sent: 1 }) }); });
// 가짜 화면에 오늘 날짜 줄을 끼워 넣음: 오늘 Gross 5,550,000 · 오늘 Set판매현황 고객수 77 · 세트 3(골고루 2 · 미트 더블 1)
const inject = { "report.html": (s) => s.replace("var all = {", `var all = { "${kToday}": 5550000,`), "setsreport.html": (s) => s.replace("function fn_Search() {", `DAY["${kToday}"] = [77, 2, 1, 0, 0];\nfunction fn_Search() {`) };
await ctx.route("https://mis.test/**", (r) => { const n = new URL(r.request().url()).pathname.slice(1), f = HERE + "/mock/" + n; if (inject[n]) r.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: inject[n](fs.readFileSync(f, "utf8")) }); else r.fulfill({ path: f }); });
await ctx.route("https://mfgkorea.github.io/label-list/mis-sales.js*", (r) => r.fulfill({ path: process.env.GW_SALES_JS || REPO + "/mis-sales.js", contentType: "text/javascript" }));
const kv = () => gas.get({ api: "1" }).data;
const put = (key, value) => gas.post({ action: "set", key, value });
let setsQ = 0; /* 마지막 실행에서 Set판매현황 [조회]를 누른 횟수 */
const run = async (job) => {
  put("salesPush", { id: Date.now(), at: Date.now(), status: "pending", ...job });
  const p = await ctx.newPage(); p.on("pageerror", (e) => console.log("page err", e.message)); p.on("dialog", (d) => d.accept());
  await p.goto("https://mis.test/today-main.html"); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__labelApi = "https://label.test/exec"; const s = document.createElement("script"); s.src = "https://mfgkorea.github.io/label-list/mis-sales.js?quiet=1&t=" + Date.now(); document.body.appendChild(s); });
  for (let i = 0; i < 180 && /pending|running/.test(kv().salesPush.status); i++) await p.waitForTimeout(500);
  setsQ = await p.evaluate(() => { let n = 0; for (const f of document.querySelectorAll("#tabs iframe")) { try { if (/setsreport/.test(f.contentWindow.location.href)) n += f.contentWindow.__q || 0; } catch (e) {} } return n; });
  await p.close();
  return kv();
};
const perJobs = periodJobs(SHIPPED); /* 실제 gw-plan.json의 되풀이 항목 */
const bundle = () => periodBundle(Date.now(), perJobs, "pc-hour"); /* 확장(bg.js periodicOnce)이 시트에 적는 요청 그대로 */
const parts = (d) => (d.salesPush || {}).parts || {};

// A) 확장이 내는 당일 되풀이 요청 + 마지막 확인 시각이 지났을 때 → 한 창에서 지금 Gross · 오늘 Set · 오늘 메뉴 · 라인체크
const q0 = bundle();
ok(q0.kind === "now" && q0.src === "pc-hour" && !("today" in q0) && q0.also && q0.also.sets && q0.also.sets.today === 1, "확장 요청 모양: now 본체(today 표시 없음 · src pc-hour) + also.sets(today)");
put("lineCheckCfg", { time: "00:00" });
let d = await run(q0);
console.log("결과:", d.salesPush.status, "\n " + String(d.salesPush.text || "").replace(/\n/g, "\n "));
ok(parts(d).now && parts(d).now.status === "done" && (d.nowSales || {}).day === kToday && d.nowSales.gross === 5550000, "지금 Gross: nowSales = 오늘 5,550,000");
ok((d.setNow || {}).day === kToday && d.setNow.partial === 1 && d.setNow.cust === 77 && d.setNow.tot === 3 && !d["setDay." + kToday] && setsQ === 1, `오늘 Set판매현황은 setNow에만(오늘 ${kToday} · 고객수 77 · 세트 3) · setDay.오늘은 안 씀 · 조회 ${setsQ}번`);
ok(!!parts(d).linecheck, "되풀이 요청(src pc-hour)이 마지막 확인 시각 뒤에 돌면 라인체크를 덧붙임: " + ((parts(d).linecheck || {}).text || "(덧붙지 않음)"));
ok(!!d["lineCheck." + kToday] && pushes.every((x) => x.action === "push_notice" && x.store === "suwon"), `라인체크 기록 lineCheck.${kToday} 생김 · 알림은 가짜 서버로만 ${pushes.length}번`);
// B) 마지막 확인 시각 전이면 덧붙이지 않음
put("lineCheckCfg", { time: "23:59" });
d = await run(bundle());
// 12/31 기대가 바뀜: 오늘 중간값의 결과는 parts.setsToday 에 (parts.sets 로 적으면 어제 Set이 비어 있어도 확장이 "오늘 이미 받아 봄"으로 보고 안 받았음)
ok(!parts(d).linecheck && parts(d).now && (parts(d).setsToday || {}).status === "done" && !parts(d).sets, "마지막 확인 시각 전에는 라인체크를 덧붙이지 않음 (지금 Gross · 오늘 Set은 그대로)");
// C) 되풀이가 아닌 now 요청(폰에서 누른 것 등: src·today 없음)은 시각이 지나도 덧붙이지 않음 — 라인체크는 되풀이와 [지금 확인]에서만
put("lineCheckCfg", { time: "00:00" });
d = await run({ kind: "now", from: kToday, to: kToday });
ok(!parts(d).linecheck && parts(d).now && parts(d).now.status === "done", "되풀이가 아닌 지금 Gross 요청에는 라인체크를 덧붙이지 않음");
put("lineCheckCfg", { time: "23:59" });

// D) today 요청에 여러 날 범위가 와도 끝날 하루만 (예전: 최근 날부터 차례로 덮어써 가장 옛날 날이 setNow에 남음)
put("setNow", null);
d = await run({ kind: "sets", today: 1, force: 1, from: "2026-11-13", to: "2026-11-14" });
ok((d.setNow || {}).day === "2026-11-14" && d.setNow.tot === 20 && d.setNow.cust === 420 && setsQ === 1, `today + 2일 범위 → setNow는 끝날(11/14 · 세트 20) 하루 · 조회 ${setsQ}번 (지금 setNow.day ${(d.setNow || {}).day})`);
// E) today 본체에 today 없는 일이 덧붙으면(계획표 sets 등) 그 일은 하루 합계 기록(setDay.날짜)으로 — today가 번지지 않음
put("setNow", null); put("setDay.2026-11-13", null); put("setDay.2026-11-14", null);
d = await run({ kind: "now", today: 1, from: kToday, to: kToday, also: { sets: { from: "2026-11-13", to: "2026-11-14", at: Date.now() } } });
ok(!d.setNow && (d["setDay.2026-11-13"] || {}).tot === 7 && (d["setDay.2026-11-14"] || {}).tot === 20 && /^Set판매현황 2일 저장/.test((parts(d).sets || {}).text || ""), "today 본체 + today 없는 also.sets → setDay.11-13·11-14에 저장, setNow는 안 건드림: " + ((parts(d).sets || {}).text || ""));
// F) 11/28 실제 모양: today인데 날짜가 없는 sets → 예전엔 어제부터 28일을 거슬러 setNow에 덮어씀. 이제 오늘 하루만
put("setNow", null);
const t0 = Date.now();
d = await run({ kind: "sets", today: 1, force: 1 });
ok((d.setNow || {}).day === kToday && d.setNow.cust === 77 && setsQ === 1, `today인데 날짜 없는 sets → 오늘(${kToday}) 하루만 · 조회 ${setsQ}번 · ${Math.round((Date.now() - t0) / 1000)}초 (지금 setNow.day ${(d.setNow || {}).day})`);
put("lineCheckCfg", null);
// G) 바깥으로 나간 요청 없음 · 쓰인 칸은 정해진 것뿐 (12/31 서버 장부 gwRuns·gwDays·gwLearn 은 스크립트가 아니라 새 서버가 끝날 때마다 적음)
const keys = Object.keys(d).filter((k) => d[k] != null).sort(), allow = /^(gwRuns|gwDays|gwLearn|salesPush|salesDiag|nowSales|setNow|menuNow|menuDayPart|setProbe|misSetScan|lineCheckProbe|lineCheckCfg|lineCheck\.\d{4}-\d\d-\d\d|setDay\.2026-11-1[34])$/;
ok(stray.length === 0, `가짜 서버 밖으로 나가려던 요청 ${stray.length}개` + (stray.length ? " · " + [...new Set(stray)].slice(0, 3).join(" , ") : ""));
ok(keys.every((k) => allow.test(k)), "시트(가짜)에 쓰인 칸: " + keys.join(", "));
await b.close();
console.log(`합계: 통과 ${oks} · 실패 ${fails}`);
process.exitCode = fails ? 1 : 0;
