// 폰 [MIS 전송] → 1.실사재고등록에 넣고 저장 (mis-sales.js kind "stockreg") 시험: 가짜 MIS + 가짜 Apps Script. 실제 서버는 안 부름
// 사용: node order-src/test/gw/stockreg.mjs
import path from "path";
import { fileURLToPath } from "url";
import { load } from "../gas/sim.mjs";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, "../../..");
let fails = 0; const ok = (c, m) => { console.log((c ? "통과 " : "실패 ") + m); if (!c) fails++; };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ROWS = [["1001", 0.4, "PK", "가짜치즈"], ["1002", 2, "EA", "가짜소스"], ["1003", 3.25, "PK", "가짜감자"], ["1004", 0, "BOX", "가짜밀가루"], ["1007", 1.5, "PK", "가짜쌀"], ["9999", 1, "EA", "없는품목"]];
async function run(mode, o = {}) {
  const gas = load(REPO + "/apps-script/order/Code.gs"), ctx = await b.newContext({ timezoneId: "Asia/Seoul" }), id = Date.now() - (o.age || 0);
  await ctx.route("**/*", (r) => r.abort());
  await ctx.route("https://script.google.com/**", async (r) => { const q = r.request(); r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(q.method() === "GET" ? await gas.getAsync(Object.fromEntries(new URL(q.url()).searchParams)) : gas.post(JSON.parse(q.postData()))) }); });
  await ctx.route("https://mis.test/**", (r) => { const n = new URL(r.request().url()).pathname.slice(1); r.fulfill({ path: HERE + "/mock/" + (n === "streg.html" ? "stockreg.html" : n) }); });
  await ctx.route("https://mfgkorea.github.io/label-list/mis-sales.js*", (r) => r.fulfill({ path: REPO + "/mis-sales.js", contentType: "text/javascript" }));
  const D0 = gas.ctx.Date; gas.ctx.Date = class extends D0 { constructor(...a) { super(...(a.length ? a : [id])); } static now() { return id; } }; // 보낼 때는 제때였음 (GW 2.0 서버는 적을 때부터 30분 넘게 어긋난 요청은 안 받음)
  gas.post({ action: "set", key: "invPush", value: { id: o.other ? id - 1 : id, at: id, ym: "2026-12", rows: ROWS } });
  gas.post({ action: "set", key: "salesPush", value: { id, at: id, status: "pending", kind: "stockreg", ym: "2026-12" } }); gas.ctx.Date = D0;
  const p = await ctx.newPage(); await p.addInitScript((m) => { window.__regInit = { mode: m }; window.__salesTest = { q: 1500 }; }, mode);
  await p.goto("https://mis.test/st-main.html"); await p.waitForTimeout(300);
  await p.evaluate(() => { const s = document.createElement("script"); s.src = "https://mfgkorea.github.io/label-list/mis-sales.js?quiet=1&t=1"; document.body.appendChild(s); });
  const get = () => gas.get({ api: "1" }).data; for (let i = 0; i < 160 && /pending|running/.test(get().salesPush.status); i++) await p.waitForTimeout(250);
  const d = get(), T = await p.evaluate(() => ({ reg: window.__reg || { saves: [], danger: 0 }, closed: window.__closeOpened || 0 })); await ctx.close();
  return { s: d.salesPush, r: d.invPushRes, t: T.reg, closed: T.closed };
}
const [max, refuse, round, a, noput, closed, part, lost, store, old, other] = await Promise.all([run("max"), run("refuse"), run("round"), run(""), run("noput"), run("closed"), run("part"), run("lost"), run("store"), run("", { age: 40 * 60e3 }), run("", { other: 1 })]);
ok(a.s.status === "done" && a.r.saved === 4 && a.r.same === 2, "당월로 조회해 넣고 저장 확인: " + a.s.text);
ok(a.t.saves.length === 2 && Object.keys(a.t.saves[0]).length === 1 && Object.keys(a.t.saves[1]).length === 1, "첫 품목 하나만 먼저 저장해 보고 나머지 · 이미 같은 품목은 안 건드림");
ok(JSON.stringify(a.t.db.map((x) => x[3])) === "[0.4,2,3.25,0,7,null,null]", "MIS 값: 넣은 품목만 바뀌고 안 센 품목(7)은 그대로");
ok(JSON.stringify(a.r.skip.map((x) => x[0])) === '["1007","9999"]' && /단위가 다름/.test(a.r.skip[0][2]), "단위가 다르거나 MIS에 없는 품목은 넣지 않고 알림");
ok(JSON.stringify(a.r.zero.map((x) => [x[0], x[2]])) === '[["1004",0],["1006",""],["1007",""]]', "0이거나 입력 없는 품목 체크");
ok(JSON.stringify(a.r.over) === '[["1003","가짜감자",5,3.25]]' && JSON.stringify(a.r.prev) === '[["1001",null],["1003",5]]', "MIS에 있던 값은 남겨 둠");
ok(a.t.danger === 0 && a.closed === 0, "삭제·초기화·재고마감은 안 누름");
ok(max.s.status === "done" && JSON.stringify(max.r.cut) === '[["1003","가짜감자",3.25,3]]' && max.r.saved === 4 && max.t.db[2][3] === 3 && !max.r.skip.some((x) => x[0] === "1003"), "최대 예상 재고보다 많으면 넣을 수 있는 만큼(이월+입고−출고)만: " + JSON.stringify(max.r.cut));
ok(refuse.s.status === "done" && refuse.r.saved === 3 && /기초재고/.test((refuse.r.skip.find((x) => x[0] === "1001") || [])[2]) && refuse.t.db[2][3] === 3.25 && refuse.r.more.length === 1 && refuse.r.more[0][0] === "1003", "MIS가 거절한 품목만 건너뛰고 나머지 저장 · 예상보다 많은 품목은 알림: " + refuse.s.text);
ok(round.s.status === "done" && round.r.saved === 4 && round.r.round.length === 1 && Math.abs(round.r.round[0][3] - 3.25) < 0.0501, "MIS가 소수 한 자리로 반올림하면 그 값으로 저장: " + JSON.stringify(round.r.round));
ok(noput.s.status === "error" && noput.t.saves.length === 0, "칸에 값이 안 들어가면 저장 안 함: " + noput.s.text);
ok(closed.s.status === "error" && closed.t.saves.length === 1 && /마감된 월/.test(closed.r.msgs.join()) && closed.r.saved === 2, "저장이 거절되면 첫 품목에서 멈춤: " + closed.s.text.replace(/\n/g, " / "));
ok(part.s.status === "error" && part.r.bad.length === 1 && part.r.bad[0][0] === "1003" && part.r.saved === 3, "하나만 안 들어가면 그 품목을 알림: " + part.s.text);
ok(lost.s.status === "error" && lost.r.zero === null && lost.r.bad[0][3] === "확인 못 함", "저장 뒤 조회가 안 되면 '확인 못 함': " + lost.s.text);
ok(store.s.status === "error" && store.t.saves.length === 0, "다른 매장 줄이면 안 넣음: " + store.s.text);
ok(old.s.status === "error" && old.t.saves.length === 0 && /30분/.test(old.s.text), "30분 지난 요청은 안 넣음");
ok(other.s.status === "error" && other.t.saves.length === 0, "값과 요청 번호가 다르면 안 넣음");
await b.close(); console.log(fails ? "실패 " + fails : "모두 통과"); process.exit(fails ? 1 : 0);
