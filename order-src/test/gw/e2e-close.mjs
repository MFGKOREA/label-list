// 마감 수집 시험 (1.18.0 — 12/5 KM "속도, 최적화, 정확성, 데이터 수집"): 매장 PC 확장이 밤에 내는 요청(gw-agent/periodic.js closeBundle)을 그대로 mis-sales.js에 먹여 봄
//  보는 것: ① 밤 요청 한 번(창 하나)으로 오늘 Gross(forecast.오늘.act) · 메뉴 판매(menuDay.오늘) · Set판매현황(setDay.오늘)이 다 들어가고, 밤 값이 closeDay에 남음
//           ② 다음 날 아침 수집이 같은 날 Gross를 다시 읽으면 확정값과 견줘 closeChk에 적음 · 다르면 같은 창에서 그날 메뉴·Set을 다시 읽음 · 같으면 안 읽음(빠르게)
//           ③ 같은 날 밤에 다른 Gross 요청(피클 등)이 와도 '확정'으로 치지 않음
//  가짜 MIS(mock/today-main.html) + 가짜 Apps Script(test/gas/sim.mjs). 진짜 시트·GW·MIS에는 닿지 않음(그 밖의 주소는 모두 끊음)
// 사용: node order-src/test/gw/e2e-close.mjs
import fs from "fs";
import path from "path";
import vm from "vm";
import { fileURLToPath } from "url";
import { load } from "../gas/sim.mjs";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, "../../..");
vm.runInThisContext(fs.readFileSync(REPO + "/gw-agent/periodic.js", "utf8")); /* closeCfg · closeBundle (확장과 같은 코드) */
const SHIPPED = JSON.parse(fs.readFileSync(REPO + "/gw-plan.json", "utf8"));
const gas = load(REPO + "/apps-script/order/Code.gs");
let fails = 0, oks = 0; const ok = (c, m) => { console.log((c ? "통과 " : "실패 ") + m); if (!c) fails++; else oks++; };
const kToday = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const D = "2026-11-28", D_GROSS = 7654321; /* 지난 어느 날 (가짜 화면에 끼워 넣음) */
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await b.newContext({ timezoneId: "Asia/Seoul" });
const stray = [];
await ctx.route("**/*", (r) => { stray.push(r.request().url().slice(0, 80)); r.abort(); });
await ctx.route("https://script.google.com/**", async (r) => {
  const q = r.request();
  const body = q.method() === "GET" ? await gas.getAsync(Object.fromEntries(new URL(q.url()).searchParams)) : gas.post(JSON.parse(q.postData()));
  r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
});
// 가짜 화면에 날짜 줄을 끼워 넣음: 오늘 Gross 5,550,000 · 오늘 Set(고객 77 · 세트 3) · D Gross 7,654,321 · D Set(고객 300 · 세트 9)
const inject = {
  "report.html": (s) => s.replace("var all = {", `var all = { "${kToday}": 5550000, "${D}": ${D_GROSS},`),
  "setsreport.html": (s) => s.replace("function fn_Search() {", `DAY["${kToday}"] = [77, 2, 1, 0, 0];\nDAY["${D}"] = [300, 4, 3, 2, 0];\nfunction fn_Search() {`),
};
await ctx.route("https://mis.test/**", (r) => { const n = new URL(r.request().url()).pathname.slice(1), f = HERE + "/mock/" + n; if (inject[n]) r.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: inject[n](fs.readFileSync(f, "utf8")) }); else r.fulfill({ path: f, contentType: n.endsWith(".js") ? "text/javascript" : "text/html; charset=utf-8" }); });
await ctx.route("https://mfgkorea.github.io/label-list/mis-sales.js*", (r) => r.fulfill({ path: process.env.GW_SALES_JS || REPO + "/mis-sales.js", contentType: "text/javascript" }));
const kv = () => { const d = gas.get({ api: "1" }).data; delete d.misOrderToday; return d; }; /* misOrderToday 는 아래에서 이 시험이 심은 것 */
const put = (key, value) => gas.post({ action: "set", key, value });
let menuQ = 0, setsQ = 0; /* 마지막 실행에서 메뉴별 매출현황·Set판매현황 [조회]를 누른 횟수 */
const run = async (job) => {
  put("salesPush", { id: Date.now(), at: Date.now(), status: "pending", ...job });
  const p = await ctx.newPage(); p.on("pageerror", (e) => console.log("page err", e.message)); p.on("dialog", (d) => d.accept());
  await p.goto("https://mis.test/today-main.html"); await p.waitForTimeout(300);
  await p.evaluate(() => {
    for (const f of [window]) { const o = f.openTab; f.openTab = function (u, t) { o(u, t); const fr = document.querySelector("#tabs iframe:last-child"); fr.addEventListener("load", () => { try { const w = fr.contentWindow, fs = w.fn_Search; if (fs) w.fn_Search = function () { w.__cq = (w.__cq || 0) + 1; return fs.apply(this, arguments); }; } catch (e) {} }); }; }
    const s = document.createElement("script"); s.src = "https://mfgkorea.github.io/label-list/mis-sales.js?quiet=1&t=" + Date.now(); document.body.appendChild(s);
  });
  for (let i = 0; i < 240 && /pending|running/.test(kv().salesPush.status); i++) await p.waitForTimeout(500);
  [menuQ, setsQ] = await p.evaluate(() => { let m = 0, s = 0; for (const f of document.querySelectorAll("#tabs iframe")) { try { const h = f.contentWindow.location.href; if (/menureport/.test(h)) m += f.contentWindow.__cq || 0; if (/setsreport/.test(h)) s += f.contentWindow.__cq || 0; } catch (e) {} } return [m, s]; });
  await p.close();
  return kv();
};
const parts = (d) => (d.salesPush || {}).parts || {};
const t0 = Date.now();

// A) 밤 21:10 요청 (실제 계획 그대로) → 창 하나로 오늘 Gross·메뉴·Set, closeDay에 밤 값
const cfg = closeCfg(SHIPPED);
ok(cfg && cfg.verify === 1 && cfg.linecheck === 0, "실제 계획: 마감 수집 켜짐 · 아침 대조 켬 · 라인체크 끔");
// 오늘 주문현황은 이미 읽은 것으로 (진짜 시계로 도는 시험이라 14:30~23:30 에 돌리면 '오늘 주문현황'이 덧붙고, 이 가짜 세상엔 그 메뉴가 없어 실패했음 — 고치기 전 코드도 같음)
put("misOrderToday", { at: Date.now(), day: kToday, n: 0, fin: 1 });
// 20시 되풀이가 남긴 낮 값 (지어낸 것) — 마감 뒤에는 '지금' 칸이 마감 값이어야 함
put("nowSales", { at: 1, day: kToday, gross: 3000000, by: "gw-agent" }); put("menuNow", { at: 1, day: kToday, partial: 1, rows: [{ c: "x", m: "낮 값", q: 1 }] }); put("setNow", { at: 1, day: kToday, partial: 1, cust: 5, tot: 1, rows: [] });
let d = await run(closeBundle(Date.now(), cfg));
console.log("결과:", d.salesPush.status, Math.round((Date.now() - t0) / 1000) + "초\n " + String(d.salesPush.text || "").replace(/\n/g, "\n "));
ok(d.salesPush.status === "done" && parts(d).gross && parts(d).menu && parts(d).sets && !parts(d).linecheck, "창 하나로 Gross · 메뉴 · Set 셋 다 됨 (라인체크는 안 함)");
ok(String(((d.forecast || {})[kToday] || {}).act) === "5550000", `forecast.${kToday}.act = 5,550,000 (오늘 실적이 밤에 들어감)`);
ok((d.closeDay || {}).day === kToday && d.closeDay.gross === 5550000 && d.closeDay.ok === 0, "closeDay = 오늘 · 밤 값 5,550,000 · 아직 안 견줌");
ok(Array.isArray((d["menuDay." + kToday] || {}).rows) && d["menuDay." + kToday].rows.length > 0, `menuDay.${kToday}에 메뉴 ${((d["menuDay." + kToday] || {}).rows || []).length}가지`);
ok((d["setDay." + kToday] || {}).tot === 3 && d["setDay." + kToday].cust === 77, "setDay.오늘 = 세트 3 · 고객 77");
// 12/31 기대가 바뀜: 마감 값은 '지금' 칸(nowSales·menuNow·setNow)에도 적음 (close: 1). 21:20 사본(daySnap)이 그 칸을 그대로 옮기는데 예전엔 20시 중간값이 담겼음
ok(d.nowSales.day === kToday && d.nowSales.gross === 5550000 && d.nowSales.close === 1 && d.menuNow.day === kToday && d.menuNow.close === 1 && !d.menuNow.partial && d.menuNow.rows.length === d["menuDay." + kToday].rows.length && d.setNow.day === kToday && d.setNow.close === 1 && !d.setNow.partial && d.setNow.tot === 3, "지금 칸(nowSales·menuNow·setNow)도 마감 값 (close 1 · 중간값 표시 없음)");
// 확장이 21:20에 뜨는 사본을 이 시트로 만들어 봄 (bg.js 의 만드는 글 그대로)
const BG = fs.readFileSync(REPO + "/gw-agent/bg.js", "utf8"), s0 = BG.indexOf("const nowSales = d.nowSales"), s1 = BG.indexOf("\n  };", BG.indexOf("const snap = {", s0));
const snap = new Function("d", "r", "now", "VER", BG.slice(s0, s1 + 5) + "\nreturn snap;")(d, { day: kToday, late: 0 }, Date.now(), "t");
ok(snap.sales.gross === 5550000 && snap.sales.day === kToday && snap.menu.n === d["menuDay." + kToday].rows.length && snap.sets.tot === 3 && snap.sets.cust === 77 && snap.forecast.act === 5550000, "21:20 마감 사본(daySnap)의 Gross·메뉴·Set = 마감 값 (낮 값 3,000,000 이 아님)");

// B) 같은 날 밤에 다른 Gross 요청(피클 등)이 와도 확정으로 치지 않음
d = await run({ from: kToday, to: kToday, src: "pickle" });
ok((d.closeDay || {}).ok === 0 && !d.closeChk, "같은 날 다시 읽은 Gross는 '확정'으로 안 침 (closeChk 없음)");

// C) 다음 날 아침: 밤 값과 확정값이 다름 → closeChk에 차이, 그날 메뉴·Set을 같은 창에서 다시 읽음
const oldMenu = { at: 1, rows: [{ m: "예전 값", q: 1 }], h: { q: "002", menu: "메뉴명(S)" } }, oldSet = { at: 1, cust: 1, tot: 1, rows: [] };
put("closeDay", { day: D, at: Date.parse(D + "T21:11:00+09:00"), gross: D_GROSS - 60727, ok: 0 }); put("closeChk", null);
put("menuDay." + D, oldMenu); put("setDay." + D, oldSet);
d = await run({ from: D, to: D, src: "auto" });
console.log("결과:", d.salesPush.status, "\n " + String(d.salesPush.text || "").replace(/\n/g, "\n "));
const ck = (d.closeChk || [])[0] || {};
ok(d.closeDay.ok === 1 && d.closeDay.final === D_GROSS && d.closeDay.diff === 60727, "확정값으로 견줌: closeDay.ok 1 · 확정 7,654,321 · 차이 +60,727 (11/18 같은 경우)");
ok((d.closeChk || []).length === 1 && ck.day === D && ck.night === D_GROSS - 60727 && ck.final === D_GROSS && ck.diff === 60727, "closeChk에 그날 한 줄 (밤 · 확정 · 차이)");
ok(String((d.forecast[D] || {}).act) === String(D_GROSS), "forecast 실적은 확정값으로 고쳐짐");
ok(parts(d).menu && parts(d).sets && menuQ === 1 && setsQ === 1 && d["menuDay." + D].rows[0].m !== "예전 값" && d["setDay." + D].tot === 9, `차이가 있어 그날 메뉴·Set을 같은 창에서 다시 읽음 (조회 메뉴 ${menuQ} · Set ${setsQ}번 · setDay 세트 1 → 9)`);

// D) 다음 날 아침: 밤 값 = 확정값 → 견줌만 하고 메뉴·Set은 다시 안 읽음 (창이 빨리 닫힘)
put("closeDay", { day: D, at: Date.parse(D + "T21:11:00+09:00"), gross: D_GROSS, ok: 0 });
put("menuDay." + D, oldMenu); put("setDay." + D, oldSet);
const t1 = Date.now();
d = await run({ from: D, to: D, src: "auto" });
ok(d.closeDay.ok === 1 && d.closeDay.diff === 0 && (d.closeChk || []).length === 1 && d.closeChk[0].diff === 0, "같으면 차이 0으로 적음 (같은 날 줄은 하나로 바꿔 씀)");
ok(!parts(d).menu && !parts(d).sets && menuQ === 0 && d["menuDay." + D].rows[0].m === "예전 값", `같으면 메뉴·Set을 다시 안 읽음 (${Math.round((Date.now() - t1) / 1000)}초)`);

// E) 아침 요청에 다른 날 메뉴가 이미 덧붙어 있으면(빈 날) 그 범위에 차이 난 날을 넣어 한 번에
put("closeDay", { day: D, at: 1, gross: D_GROSS - 1, ok: 0 }); put("menuDay." + D, oldMenu); put("menuDay.2026-11-27", null);
d = await run({ from: "2026-11-27", to: D, src: "auto", also: { menu: { from: "2026-11-27", to: "2026-11-27", at: Date.now() } } });
ok(d.closeDay.diff === 1 && !!d["menuDay.2026-11-27"] && d["menuDay." + D].rows[0].m !== "예전 값" && menuQ === 2, `덧붙은 메뉴(11/27)와 다시 읽을 날(${D.slice(5)})을 한 범위로: 조회 ${menuQ}번`);

// F) 바깥으로 나간 요청 없음 · 쓰인 칸은 정해진 것뿐 (12/31 서버 장부 gwRuns·gwDays·gwLearn 은 스크립트가 아니라 새 서버가 끝날 때마다 적음)
const keys = Object.keys(d).filter((k) => d[k] != null).sort(), allow = /^(gwRuns|gwDays|gwLearn|salesPush|salesDiag|nowSales|menuNow|setNow|forecast|closeDay|closeChk|menuDay\.\d{4}-\d\d-\d\d|menuDayPart|setDay\.\d{4}-\d\d-\d\d|setProbe|misSetScan|grossProbe)$/;
ok(stray.length === 0, `가짜 서버 밖으로 나가려던 요청 ${stray.length}개` + (stray.length ? " · " + [...new Set(stray)].slice(0, 3).join(" , ") : ""));
ok(keys.every((k) => allow.test(k)), "시트(가짜)에 쓰인 칸: " + keys.join(", "));
await b.close();
console.log(`합계: 통과 ${oks} · 실패 ${fails} · ${Math.round((Date.now() - t0) / 1000)}초`);
process.exitCode = fails ? 1 : 0;
