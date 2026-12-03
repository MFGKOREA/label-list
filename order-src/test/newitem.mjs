// 새 품목 시험 (12/4 KM "백명란버터스프레드 = 명란파스타"): 가장 최근 수불 달의 중간에 처음 들어온 품목이 며칠 치 수불 때문에 레시피(B)가 꺼지지 않는지
// 사용: node order-src/test/newitem.mjs <kv.json>   (kv.json은 매장 자료라 저장소에 넣지 마세요. 12/3 시트 사본: 스프레드 11/27 첫 입고)
//  자료가 바뀌어 새 품목이 하나도 없으면(다음 달 수불이 들어오면 자연히 없어짐) 규칙 검사만 하고 끝냄
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
const html = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../order.html");
if (!process.argv[2]) { console.log("사용: node newitem.mjs <kv.json>"); process.exit(2); }
const kv = fs.readFileSync(process.argv[2], "utf8");
let pass = 0, fail = 0;
const ok = (c, m) => { console.log((c ? "통과 " : "실패 ") + m); if (c) pass++; else fail++; };
const b = await chromium.launch({ executablePath: fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined });
const p = await (await b.newContext({ timezoneId: "Asia/Seoul", viewport: { width: 390, height: 844 } })).newPage();
const errs = [], posts = []; p.on("pageerror", (e) => errs.push(e.message));
await p.clock.setFixedTime(new Date("2026-12-04T10:00:00+09:00"));
await p.route("https://script.google.com/**", (r) => { if (r.request().method() !== "GET") posts.push(1); r.fulfill({ status: 200, contentType: "application/json", body: r.request().method() === "GET" ? kv : '{"ok":true,"data":{}}' }); });
await p.goto("file://" + html);
await p.waitForFunction(() => window.__orderCalc && window.__orderCalc.model().items.length, null, { timeout: 60000 });
const R = await p.evaluate(() => { const C = window.__orderCalc, M = C.model(), T = C.TODAY;
  const news = M.items.filter((i) => i.newFrom).map((it) => { const w = C.orderWindowFor(it, T), e = C.estStock(it, T), c = C.calc(it, w, e ? e.v : 0, C.incomingOf(it, T));
    return { n: it.name, from: it.newFrom, days: it.newDays, A: it.rateA, B: it.rateB, stale: it.rateAStale, use: c.none ? null : c.use, gross: w.gross }; });
  const last = M.monthRows.filter((r) => r.actual).pop(), D = last ? C.bomData(M, last.m) : null;
  return { news, m: last && last.m, bom: D ? D.rows.filter((x) => news.some((n) => n.n === x.name)).map((x) => [x.name, x.st, x.why]) : [] }; });
console.log("   새 품목:", R.news.map((x) => `${x.n} ${x.from} ${x.days}일 A ${x.A == null ? "안 씀(" + (x.stale || 0).toFixed(3) + ")" : x.A.toFixed(3)} B ${x.B.toFixed(3)}`).join(" / ") || "없음");
ok(R.news.every((x) => x.days < 14 && x.B > 0 && x.from.slice(0, 7) === R.m), "새 품목은 가장 최근 수불 달에 처음 들어온 것 · 영업일 14일 미만 · 레시피(B) 있음");
ok(R.news.every((x) => (x.A == null ? x.stale / x.B < 1 / 3 : x.A / x.B >= 1 / 3 && x.A / x.B <= 3)), "A는 레시피의 1/3 미만이면 안 쓰고(레시피만), 다시 나눠 3배 안이면 같이 씀");
ok(R.news.every((x) => x.use == null || Math.abs(x.use / (x.B * x.gross / 1e6) - 1) < 0.6), "이번 발주 구간 사용량이 레시피 비율 × 매출과 같은 크기 " + R.news.map((x) => x.use == null ? "" : `${x.use.toFixed(1)} ↔ ${(x.B * x.gross / 1e6).toFixed(1)}`).join(" · "));
ok(R.bom.length === R.news.length && R.bom.every((x) => x[1] === "mute" && /새 품목/.test(x[2])), "BOM 검증: 새 품목은 '크게 다름'이 아니라 까닭을 적음 " + R.bom.map((x) => x[2]).join(" / "));
if (/2026-11/.test(R.m || "")) ok(R.news.length === 1 && /백명란버터스프레드/.test(R.news[0].n) && R.news[0].from === "2026-11-27", "12/3 시트 사본: 새 품목은 백명란버터스프레드 하나(11/27 첫 입고) — 김치볶음밥·델리소시지·계란·와인은 예전 그대로");
ok(!errs.length, "화면 오류 없음 " + errs.join(" / ")); /* 앱이 열릴 때 보내는 요청(가짜 응답)은 따지지 않음 */
console.log(`새 품목 시험 통과 ${pass} · 실패 ${fail}`);
await b.close(); process.exit(fail ? 1 : 0);
