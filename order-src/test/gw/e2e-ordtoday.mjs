// 오늘 주문현황(마감 뒤) 읽기 시험 (12/14 KM "2시35분쯤 한번 MIS 읽어서 앱에 대조 반영")
//  1) 서버(Code.gs ordTodayKick_): 14:33~15:30에 PC가 살아 있고 전송·매출 요청이 없을 때만 하루 한 번 salesPush kind "ordtoday"를 적는지
//  2) mis-sales.js: kind "ordtoday"는 오늘 하루만 misOrder.오늘에 두고(앞 6일은 조회 확인용), misOrderScan은 안 건드리는지 · 오늘 발주 없음 처리
//  3) 14:30 뒤 다른 일로 창이 열렸는데 오늘 것을 아직 못 읽었으면 덧붙여 읽는지
// 사용: node order-src/test/gw/e2e-ordtoday.mjs
import path from "path";
import { fileURLToPath } from "url";
import { load } from "../gas/sim.mjs";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, "../../..");
let fails = 0, oks = 0; const ok = (c, m) => { console.log((c ? "통과 " : "실패 ") + m); if (!c) fails++; else oks++; };
const KST = (s) => Date.parse(s + "+09:00");

// ---------- 1) 서버 ----------
{
  const g = load(REPO + "/apps-script/order/Code.gs"), C = g.ctx;
  const T = KST("2026-11-11T14:35:00");
  const sp = () => g.get({ api: "1" }).data.salesPush || {};
  const S = () => C.status_(true); /* 상태 답과 같은 값으로 판단 */
  g.post({ action: "set", key: "misAgent", value: { at: T - 5 * 60e3, mode: "ondemand" } });
  g.post({ action: "set", key: "salesPush", value: { id: 1, at: T - 5 * 3600e3, status: "done", doneAt: T - 5 * 3600e3, parts: { gross: { status: "done", doneAt: T - 5 * 3600e3 }, old: { status: "done", doneAt: T - 30 * 3600e3 } } } });
  ok(C.ordTodayKick_(KST("2026-11-11T14:20:00"), S()) === null && C.ordTodayKick_(KST("2026-11-11T15:40:00"), S()) === null && sp().id === 1, "14:33 전·15:30 뒤에는 안 적음");
  g.post({ action: "set", key: "misPush", value: { date: "2026-11-11", status: "running", at: T - 3 * 60e3 } });
  ok(C.ordTodayKick_(T, S()) === null && sp().id === 1, "발주 전송 중이면 안 적음");
  g.post({ action: "set", key: "misPush", value: { date: "2026-11-11", status: "done", at: T - 60 * 60e3, doneAt: T - 55 * 60e3 } });
  g.post({ action: "set", key: "misAgent", value: { at: T - 40 * 60e3, mode: "ondemand" } });
  ok(C.ordTodayKick_(T, S()) === null && sp().id === 1, "PC가 40분 소식 없으면(꺼짐) 안 적음");
  g.post({ action: "set", key: "misAgent", value: { at: T - 5 * 60e3, mode: "ondemand" } });
  const r = C.ordTodayKick_(T, S()), s = sp();
  ok(r && s.kind === "ordtoday" && s.status === "pending" && s.from === "2026-11-11" && s.to === "2026-11-11" && s.src === "srv-ordtoday", "조건이 맞으면 오늘 주문현황 요청을 적음");
  ok(s.parts && s.parts.gross && !s.parts.old, "아침에 받은 기록(12시간 안)은 남기고 오래된 것은 뺌");
  ok(C.ordTodayKick_(T + 60e3, { ...S(), salesPush: { status: "done" } }) === null && sp().id === s.id, "같은 날 두 번 안 적음");
  ok(C.ordTodayDue_(KST("2026-11-12T14:40:00"), { misAgent: { at: KST("2026-11-12T14:38:00") }, salesPush: { status: "pending", at: KST("2026-11-12T14:30:00") } }) === null, "다른 매출 요청이 기다리는 중이면 안 적음");
  ok(C.ordTodayDue_(KST("2026-11-12T14:40:00"), { misAgent: { at: KST("2026-11-12T14:38:00") }, salesPush: { status: "done", at: 1 } }) === "2026-11-12", "다음 날은 다시 적을 수 있음");
  const st = g.get({ api: "1", status: "1" });
  ok(st.ok && st.status && st.status.salesPush, "상태 답(status=1)은 그대로");
}

// ---------- 2·3) mis-sales.js ----------
const { chromium } = await req("playwright");
const gas = load(REPO + "/apps-script/order/Code.gs");
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await b.newContext({ timezoneId: "Asia/Seoul" });
await ctx.route("https://script.google.com/**", async (r) => {
  const q = r.request();
  const body = q.method() === "GET" ? await gas.getAsync(Object.fromEntries(new URL(q.url()).searchParams)) : gas.post(JSON.parse(q.postData()));
  r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
});
await ctx.route("https://mis.test/**", (r) => { const n = new URL(r.request().url()).pathname.slice(1); r.fulfill({ path: HERE + "/mock/" + n }); });
await ctx.route("https://mfgkorea.github.io/label-list/mis-sales.js*", (r) => r.fulfill({ path: process.env.GW_SALES_JS || REPO + "/mis-sales.js", contentType: "text/javascript" }));
const run = async (job, clock) => {
  gas.post({ action: "set", key: "salesPush", value: { id: Date.now(), at: Date.now(), status: "pending", ...job } });
  const p = await ctx.newPage(); p.on("pageerror", (e) => console.log("page err", e.message));
  if (clock) await p.clock.setFixedTime(new Date(clock));
  await p.goto("https://mis.test/order-main.html"); await p.waitForTimeout(300);
  await p.evaluate(() => { const s = document.createElement("script"); s.src = "https://mfgkorea.github.io/label-list/mis-sales.js?quiet=1&t=" + Date.now(); document.body.appendChild(s); });
  for (let i = 0; i < 160 && /pending|running/.test(gas.get({ api: "1" }).data.salesPush.status); i++) await p.waitForTimeout(500);
  await p.close();
  return gas.get({ api: "1" }).data;
};
gas.post({ action: "set", key: "misOrderScan", value: { at: 5, from: "2026-10-28", to: "2026-11-10", days: 9 } });
let d = await run({ kind: "ordtoday", from: "2026-11-11", to: "2026-11-11", src: "srv-ordtoday" });
console.log("결과:", d.salesPush.status, d.salesPush.text);
ok(d.salesPush.status === "done" && d.salesPush.parts.ordtoday && d.salesPush.parts.ordtoday.status === "done", "오늘 주문현황 읽기 끝남");
ok(d["misOrder.2026-11-11"] && d["misOrder.2026-11-11"].rows.length === 1 && d["misOrder.2026-11-11"].rows[0].code === "340001970" && d["misOrder.2026-11-11"].rows[0].deliv === "2026-11-13", "11/11 발주 1줄 · 입고예정일 11/13");
ok(!d["misOrder.2026-11-10"] && !d["misOrder.2026-11-07"], "앞 6일은 조회만 하고 저장 안 함");
ok(d.misOrderScan && d.misOrderScan.at === 5, "아침 15일 읽기 기록(misOrderScan)은 그대로");
ok(d.misOrderToday && d.misOrderToday.day === "2026-11-11" && d.misOrderToday.n === 1 && d.misOrderToday.fin === 1, "misOrderToday = 오늘 1줄 · 마감 뒤");
d = await run({ kind: "ordtoday", from: "2026-11-09", to: "2026-11-09" });
ok(Array.isArray((d["misOrder.2026-11-09"] || {}).rows) && d["misOrder.2026-11-09"].rows.length === 0, "오늘 발주가 없으면(다른 날 줄은 읽힘) '발주 없음' 빈 기록");
// 3) 16:05에 다른 일(주문현황 15일)로 창이 열렸는데 오늘(11/12) 것을 아직 못 읽음 → 덧붙여 읽음
d = await run({ kind: "orders", from: "2026-10-28", to: "2026-11-11", src: "pc-hour" }, "2026-11-12T16:05:00+09:00");
console.log("결과:", d.salesPush.status, String(d.salesPush.text).replace(/\n/g, " / "));
ok(d.salesPush.parts.orders && d.salesPush.parts.ordtoday && d.salesPush.parts.ordtoday.status === "done", "16시 창에서 오늘 주문현황을 덧붙여 읽음");
ok(d.misOrderToday && d.misOrderToday.day === "2026-11-12", "misOrderToday = 11/12");
// 이미 읽었으면 덧붙이지 않음
const before = d.misOrderToday.at;
d = await run({ kind: "orders", from: "2026-10-28", to: "2026-11-11", src: "pc-hour" }, "2026-11-12T20:05:00+09:00");
ok(!(d.salesPush.parts || {}).ordtoday && d.misOrderToday.at === before, "오늘 이미 읽었으면 20시 창은 덧붙이지 않음");
// 14:30 전에는 덧붙이지 않음
gas.post({ action: "set", key: "misOrderToday", value: null });
d = await run({ kind: "orders", from: "2026-10-28", to: "2026-11-12", src: "pc" }, "2026-11-13T12:05:00+09:00");
ok(!d.misOrderToday, "14:30 전 창에서는 덧붙이지 않음");
d = await run({ kind: "orders", from: "2026-10-28", to: "2026-11-12" }, "2026-11-13T16:05:00+09:00");
ok(!d.misOrderToday && !(d.salesPush.parts || {}).ordtoday, "폰에서 누른 요청(src 없음)에는 덧붙이지 않음");
await b.close();
console.log(`\n${oks}개 통과 · ${fails}개 실패`);
process.exit(fails ? 1 : 0);
