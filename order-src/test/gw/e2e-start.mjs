// 켤 때 BOH·FOH 기억 시험 (12/10 KM "FOH 탭 키는 사람들은 그냥 항상 FOH로 바로 켜지게 고정"): [FOH 발주]를 누른 폰은 다시 켜도 FOH 발주, [BOH 발주]를 누르면 다시 BOH
//  프랩·설정을 눌러도 바뀌지 않음
// 사용: node order-src/test/gw/e2e-start.mjs [--shot 폴더]
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { load } from "../gas/sim.mjs";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, "../../..");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SHOT = process.argv.includes("--shot") ? process.argv[process.argv.indexOf("--shot") + 1] : "";
const kst = (d = 0) => new Date(Date.now() + 9 * 3600e3 + d * 864e5).toISOString().slice(0, 10);
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "통과 " : "실패 ") + m + (c || x === undefined ? "" : " :: " + x)); if (!c) fails++; };
const b = await chromium.launch({ executablePath: fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined, args: ["--no-sandbox"] });
const gas = load(REPO + "/apps-script/order/Code.gs");
gas.post({ action: "set", key: "btnLock", value: { salt: "s", hash: "h" } });
gas.post({ action: "set", key: "master.order", value: { rows: [{ name: "부채살", code: "C1", vendor: "온세물류", unit: "PK" }] } });
gas.post({ action: "set", key: "master.foh", value: { rows: [{ name: "콜라캔", code: "F1", vendor: "롯데칠성", unit: "BOX" }] } });
const ctx = await b.newContext({ timezoneId: "Asia/Seoul", viewport: { width: 390, height: 844 }, colorScheme: "light" });
await ctx.route("https://script.google.com/**", async (r) => {
  const q = r.request(), u = new URL(q.url());
  if (q.method() === "GET") return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(await gas.getAsync(Object.fromEntries(u.searchParams))) });
  let body = {}; try { body = JSON.parse(q.postData() || "{}"); } catch {}
  return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(gas.post(body)) });
});
await ctx.route("https://app.test/**", (r) => r.fulfill({ status: 404, body: "" }));
await ctx.route("https://app.test/order.html", (r) => r.fulfill({ path: REPO + "/order.html", contentType: "text/html" }));
const pg = await ctx.newPage(), errs = [];
pg.on("pageerror", (e) => errs.push(e.message));
const open = async () => { await pg.goto("https://app.test/order.html"); await pg.waitForSelector("#memoCard .memo-h", { timeout: 20000 }); await sleep(600); };
const st = () => pg.evaluate(() => ({ cur: (document.querySelector("#dock [aria-current=page]") || {}).dataset?.dock, foh: !document.getElementById("fohWrap").hidden, title: document.getElementById("mainTitle").textContent, txt: document.getElementById("pOrder").innerText }));
await open();
let s = await st();
ok(s.cur === "order" && !s.foh && /부채살/.test(s.txt), "처음엔 BOH 발주", JSON.stringify({ ...s, txt: s.txt.slice(0, 80) }));
await pg.click("#dock [data-dock='foh']"); await sleep(300);
await open(); s = await st();
ok(s.cur === "foh" && s.foh && s.title === "FOH 발주" && /콜라캔/.test(s.txt) && !/부채살/.test(s.txt), "[FOH 발주]를 누른 뒤 다시 켜면 FOH 발주로 시작", JSON.stringify({ ...s, txt: s.txt.slice(0, 120) }));
if (SHOT) await pg.screenshot({ path: SHOT + "/start-foh.png" });
ok(!(await pg.$("#memoAsk")), "FOH 발주 화면엔 쿠리 버튼 없음 (12/10 KM)");
await pg.click("#dock [data-dock='prep']"); await sleep(200); await pg.click("#dock [data-dock='set']"); await sleep(200);
await open(); s = await st();
ok(s.cur === "foh" && s.foh, "프랩·설정을 눌러도 FOH 시작은 그대로");
await pg.click("#dock [data-dock='order']"); await sleep(300);
await open(); s = await st();
ok(s.cur === "order" && !s.foh && /부채살/.test(s.txt), "[BOH 발주]를 누르면 다시 BOH로 시작");
ok(!!(await pg.$("#memoAsk")), "BOH 발주 화면엔 쿠리 버튼 있음");
ok(!errs.length, "화면 오류 없음", errs.join(" | "));
await b.close();
console.log(fails ? `실패 ${fails}개` : "모두 통과");
process.exitCode = fails ? 1 : 0;
