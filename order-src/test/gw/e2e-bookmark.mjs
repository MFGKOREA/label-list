// GW 전송 시험 (북마크 자동 대기 — 확장 없이 사람이 MIS 탭에서 북마크로 켜 둔 길): 폰 앱(order.html) → 서버(Code.gs) → 북마크 탭의 mis-agent.js·mis.js → 가짜 MIS → 폰 결과까지
//  A) 탭 하나: 보내기 전에는 아무것도 안 넣음 · 보낸 그대로 업체마다 한 번 저장 · 폰에 '저장 완료'
//  B) 같은 북마크를 두 탭에서 켬: 두 탭이 같은 순간에 '기다리는 전송'을 봐도 한 탭만 넣음 (두 번 저장 안 함)
// 사용: node order-src/test/gw/e2e-bookmark.mjs    자료는 지어낸 것, 진짜 시트·MIS 에는 안 닿음 (12/31 전에는 시트 사본이 있어야 돌고 글만 찍었음)
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { load } from "../gas/sim.mjs";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, "../../.."), Real = Date, H9 = 9 * 3600e3;
// 늘 월~토 13:30(발주 시간)으로: 시험 쪽과 브라우저의 시계를 같이 옮김
const noon = (d) => Math.floor((d + H9) / 864e5) * 864e5 + 13.5 * 3600e3 - H9, SHIFT = [0, 1].map((n) => noon(Real.now() + n * 864e5)).find((t) => new Real(t + H9).getUTCDay() !== 0) - Real.now();
const moved = (s) => { const D = Date; class F extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + s); } static now() { return D.now() + s; } } globalThis.Date = F; };
moved(SHIFT);
const TODAY = new Date(Date.now() + H9).toISOString().slice(0, 10), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms, step = 200) => { const t = Real.now(); while (Real.now() - t < ms) { const v = await fn(); if (v) return v; await sleep(step); } return null; };
let n = 0, bad = 0; const ok = (name, c, got) => { n++; if (!c) bad++; console.log((c ? "통과 " : "실패 ") + name + (c ? "" : "\n     " + JSON.stringify(got).slice(0, 700))); };

const GRP = { 온세물류: "46492", 새싹농산: "49212" }, ITEMS = [["가재료", "900001", "온세물류", 3], ["나재료", "900002", "온세물류", 1], ["다재료", "900003", "온세물류", 12], ["라채소", "900004", "새싹농산", 2], ["마재료", "900005", "온세물류", 0]];
const WANT = {}; ITEMS.forEach(([, c, v, q]) => { if (q) (WANT[GRP[v]] = WANT[GRP[v]] || {})[c] = q; });
const flat = (o) => Object.keys(o || {}).sort().flatMap((g) => Object.keys(o[g]).sort().map((c) => `${g}/${c}=${o[g][c]}`)).join(" "); // MIS에 든 것을 한 줄로: 업체/품목=수량
const b = await chromium.launch({ executablePath: fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined, args: ["--no-sandbox"] });

async function day(tabs) {
  const gas = load(REPO + "/apps-script/order/Code.gs"), set = (key, value) => gas.post({ action: "set", key, value }), errs = [];
  set("btnLock", { salt: "s", hash: "h" });
  set("master.order", { rows: ITEMS.map(([name, code, vendor]) => ({ name, code, vendor, unit: "PK" })) });
  set("input." + TODAY, Object.fromEntries(ITEMS.filter((x) => x[3]).map(([name, , , o]) => [name, { s: 1, o }])));
  const ctx = await b.newContext({ timezoneId: "Asia/Seoul", viewport: { width: 390, height: 844 } }); await ctx.addInitScript(moved, SHIFT);
  const pcs = [], race = new Set(); /* '기다리는 전송'을 읽었거나(예전 길) 읽지 않고 바로 맡으러 온(새 길) 탭. 탭이 둘이면 둘 다 올 때까지 답을 붙잡아 같은 순간에 맡게 함 */
  const meet = (i) => { race.add(i); return until(() => race.size === tabs, 8000, 20); };
  await ctx.route("https://script.google.com/**", async (r) => { const q = r.request(), i = pcs.indexOf(q.frame().page()), json = (v) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(v) }).catch(() => {});
    if (q.method() !== "GET") { const x = JSON.parse(q.postData() || "{}"); if (i >= 0 && x.action === "claim" && at("misPush").status === "pending") await meet(i); return json(gas.post(x)); }
    const a = await gas.getAsync(Object.fromEntries(new URL(q.url()).searchParams));
    if (i >= 0 && (((a.status || a.data || {}).misPush) || {}).status === "pending") await meet(i); return json(a); });
  await ctx.route("https://mfgkorea.github.io/label-list/**", (r) => { const f = path.join(REPO, path.basename(new URL(r.request().url()).pathname)); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith(".js") ? "text/javascript" : "application/json" }) : r.fulfill({ status: 404, body: "" }); });
  await ctx.route("https://mis.test/**", (r) => r.fulfill({ path: path.join(HERE, "mock", path.basename(new URL(r.request().url()).pathname)) }));
  await ctx.route("https://app.test/**", (r) => (/order\.html/.test(r.request().url()) ? r.fulfill({ path: REPO + "/order.html", contentType: "text/html" }) : r.fulfill({ status: 404, body: "" })));
  const at = (k) => (gas.get({ api: "1" }).data || {})[k] || {};
  for (let i = 0; i < tabs; i++) { // MIS 주문등록 탭에서 북마크를 누름
    const p = await ctx.newPage(); pcs.push(p); p.on("pageerror", (e) => errs.push(`탭${i + 1} ${e.message}`)); p.on("dialog", (d) => d.accept().catch(() => {}));
    await p.goto("https://mis.test/main.html"); await p.evaluate((m) => { window.__master = m; window.__saved = {}; }, ITEMS.map(([, code, v]) => ({ code, grp: GRP[v] }))); await sleep(400);
    await p.evaluate(() => { const s = document.createElement("script"); s.charset = "utf-8"; s.src = "https://mfgkorea.github.io/label-list/mis-agent.js?t=" + Date.now(); document.body.appendChild(s); });
  }
  const saved = () => Promise.all(pcs.map((p) => p.evaluate(() => ({ saved: window.__saved, calls: window.__saveCalls || 0 }))));
  const alive = await until(() => at("misAgent").at > Date.now() - 60e3, 15e3), before = await saved();
  const ph = await ctx.newPage(); ph.on("pageerror", (e) => errs.push("폰 " + e.message)); ph.on("dialog", (d) => d.accept().catch(() => {}));
  await ph.goto("https://app.test/order.html"); await ph.evaluate(() => localStorage.setItem("order-calc-pin", "h")); await ph.reload();
  const bar = () => ph.evaluate(() => (document.getElementById("misBar") || {}).textContent || "").catch(() => "");
  await ph.waitForFunction(() => { const g = document.getElementById("misGo"); return g && !g.disabled; }, null, { timeout: 60e3 });
  await ph.evaluate(() => document.getElementById("misGo").click()); await ph.waitForFunction(() => { const d = document.getElementById("misDlg"); return d && d.open; }, null, { timeout: 20e3 }); await ph.evaluate(() => document.querySelector("#misDlg .md-ok").click());
  if (tabs > 1) { await until(() => at("misPush").status === "pending", 15e3, 20); await Promise.all(pcs.map((p) => p.evaluate(() => window.__misKick()))); }
  await until(() => /done|error/.test(at("misPush").status), 90e3); const mp = at("misPush"), seen = await until(async () => (/저장 완료/.test(await bar()) ? bar() : null), 40e3);
  await sleep(1500); const after = await saved(), out = { alive, before, after, mp: { status: mp.status, saved: mp.saved, total: mp.total, text: mp.text }, bar: (seen || (await bar())).replace(/\s+/g, " ").trim().slice(0, 200), seen: !!seen, race: race.size, errs };
  await ctx.close(); return out;
}

{ const r = await day(1);
  ok("A 북마크를 켜면 시트에 살아 있다고 적고, 보내기 전에는 MIS에 아무것도 안 넣음", r.alive && r.before[0].calls === 0 && !flat(r.before[0].saved), r.before);
  ok("A 보낸 품목이 보낸 수량 그대로 (안 시킨 품목은 안 넣음)", flat(r.after[0].saved) === flat(WANT), r.after); ok("A 업체마다 한 번만 저장", r.after[0].calls === 2, r.after[0].calls);
  ok("A 시트 결과 = 끝 · 4/4개", r.mp.status === "done" && r.mp.saved === 4 && r.mp.total === 4, r.mp); ok("A 폰에 '저장 완료'", r.seen, r.bar); ok("A 화면 오류 없음", !r.errs.length, r.errs); }
{ const r = await day(2), work = r.after.filter((x) => x.calls);
  ok("B 두 탭이 같은 순간에 그 전송을 맡으러 옴 (시험이 정말 겹치게 했는가)", r.race === 2, r.race);
  ok("B 그래도 한 탭만 넣음 (저장은 업체마다 한 번)", work.length === 1 && work[0].calls === 2 && flat(work[0].saved) === flat(WANT), r.after); ok("B 시트 결과 = 끝 · 4/4개, 폰에 '저장 완료'", r.mp.status === "done" && r.mp.saved === 4 && r.seen, [r.mp, r.bar]); ok("B 화면 오류 없음", !r.errs.length, r.errs); }
await b.close(); console.log(`${n - bad}/${n} 통과`); process.exit(bad ? 1 : 0);
