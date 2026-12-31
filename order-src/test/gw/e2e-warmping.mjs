// 미리 준비 신호 시험 (12/5, 1.19.0): 폰 앱에서 오늘 발주 수량을 바꾸면 시트에 misWarm {at, day}를 적는지 (PC가 MIS 주문등록을 미리 열게)
//  · 발주 수량이 바뀔 때만 (재고만 바꾸면 안 적음) · 4분에 한 번까지 · 전송이 이미 돌면 안 적음 · 서버 상태(status=1)에 misWarm이 보임
//  가짜 시트(Code.gs를 node에서 돌림) + 앱 화면만 씀 — 실제 시트·PC·MIS에는 아무것도 안 보냄
// 사용: node order-src/test/gw/e2e-warmping.mjs
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { load } from "../gas/sim.mjs";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, "../../..");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// 앱은 08~22시에만 신호를 적음. 밤에 돌려도 건너뛰지 않게 시계를 같은 날 낮으로 옮김 (낮에는 그대로 · TEST_SHIFT=3 처럼 주면 그만큼)
//  화면과 서버 흉내(Code.gs)의 시계를 같이 옮김: 화면만 옮기면 새 서버에게는 8시간 전에 시작한 전송으로 보여 '멈춘 전송'으로 정리됨
const kHour = new Date(Date.now() + 9 * 3600e3).getUTCHours(), SH = (process.env.TEST_SHIFT ? +process.env.TEST_SHIFT : kHour < 8 ? 8 : kHour >= 21 ? -8 : 0) * 3600e3, NOW = () => Date.now();
const moved = (s) => { const D = Date; class F extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + s); } static now() { return D.now() + s; } } globalThis.Date = F; };
if (SH) moved(SH);
const TODAY = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? "통과 " : "실패 ") + m); if (!c) fails++; };
const b = await chromium.launch({ executablePath: fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined, args: ["--no-sandbox"] });

async function world(pre) {
  const gas = load(REPO + "/apps-script/order/Code.gs"), posts = [];
  const post = (key, value) => gas.post({ action: "set", key, value });
  post("btnLock", { salt: "s", hash: "h" });
  post("master.order", { rows: [{ name: "부채살", code: "C1", vendor: "온세물류", unit: "PK" }, { name: "양상추", code: "C2", vendor: "새싹농산", unit: "PK" }] });
  post("input." + TODAY, { "부채살": { s: 2, o: 3 }, "양상추": { s: 1, o: 2 } });
  if (pre) pre(post);
  const ctx = await b.newContext({ timezoneId: "Asia/Seoul" });
  if (SH) await ctx.addInitScript(moved, SH);
  await ctx.route("https://script.google.com/**", async (r) => {
    const q = r.request(), u = new URL(q.url());
    if (q.method() === "GET") return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(await gas.getAsync(Object.fromEntries(u.searchParams))) });
    let body = {}; try { body = JSON.parse(q.postData() || "{}"); } catch {}
    posts.push(body);
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(gas.post(body)) });
  });
  await ctx.route("https://app.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await ctx.route("https://app.test/order.html", (r) => r.fulfill({ path: REPO + "/order.html", contentType: "text/html" }));
  const pg = await ctx.newPage(), errs = [];
  pg.on("dialog", (d) => d.accept().catch(() => {}));
  pg.on("pageerror", (e) => errs.push(e.message));
  await pg.goto("https://app.test/order.html");
  await pg.evaluate(() => localStorage.setItem("order-calc-pin", "h"));
  await pg.reload(); await sleep(1200);
  return { gas, pg, posts, errs, close: () => ctx.close() };
}
// 카드의 칸에 값을 넣음 (발주일이 아닌 업체는 접혀 있을 수 있어 화면 이벤트를 직접 보냄)
const put = (pg, name, sel, v) => pg.evaluate(({ name, sel, v }) => {
  const c = [...document.querySelectorAll("#orderList .cell")].find((x) => (x.textContent || "").includes(name)); const i = c && c.querySelector(sel);
  if (!i) return false; i.focus(); i.value = v; i.dispatchEvent(new Event("input", { bubbles: true })); i.dispatchEvent(new Event("change", { bubbles: true })); i.blur(); return true;
}, { name, sel, v });
const warmPosts = (w) => w.posts.filter((x) => x.key === "misWarm");

{ // ① 발주 수량 바꿈 → misWarm 한 번, 4분 안에 또 바꿔도 한 번
  const w = await world();
  const t0 = NOW();
  const hit = await put(w.pg, "부채살", ".fld-ord input", "5"); await sleep(1500);
  const ws = warmPosts(w), v = (ws[0] || {}).value || (ws[0] || {}).patch || {}; /* 앱은 바뀐 칸만 merge로 보냄 */
  ok(hit && ws.length === 1 && v.day === TODAY && v.at >= t0 - 1000 && v.at <= NOW(), `발주 수량 3 → 5: 시트에 미리 준비 신호 (misWarm day ${v.day})`);
  const inp = w.posts.find((x) => /^input\./.test(x.key || ""));
  ok(!!inp, "발주 수량 저장도 그대로 감");
  await put(w.pg, "부채살", ".fld-ord input", "6"); await sleep(1500);
  ok(warmPosts(w).length === 1, `4분 안에 또 바꾸면 신호를 다시 안 적음 (${warmPosts(w).length}번)`);
  const st = w.gas.get({ api: "1", status: "1" }).status || {};
  ok(st.misWarm && st.misWarm.at === v.at && st.misWarm.day === TODAY && st.full === 1, "서버 상태(status=1)에 misWarm이 보임 (PC 확장이 읽는 곳)");
  ok(!w.errs.length, "화면 오류 없음 " + w.errs.slice(0, 2).join(" | "));
  await w.close();
}
{ // ② 재고만 바꾸면 신호 없음
  const w = await world();
  const hit = await put(w.pg, "부채살", ".stk input", "4"); await sleep(1500);
  ok(hit && !warmPosts(w).length && w.posts.some((x) => /^input\./.test(x.key || "")), `재고만 바꾸면 신호 없음 (저장은 감, 신호 ${warmPosts(w).length}번)`);
  await w.close();
}
{ // ③ 전송이 이미 도는 중이면 신호 없음
  const w = await world((post) => post("misPush", { date: TODAY, id: NOW(), at: NOW(), status: "running", startAt: NOW() }));
  await put(w.pg, "부채살", ".fld-ord input", "7"); await sleep(1500);
  ok(!warmPosts(w).length, `GW 전송이 도는 중이면 신호 없음 (${warmPosts(w).length}번)`);
  await w.close();
}
await b.close();
console.log(fails ? `실패 ${fails}개 / ${n}` : `모두 통과 (${n}개)`); process.exit(fails ? 1 : 0);
