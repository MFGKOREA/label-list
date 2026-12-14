// BOM 검증 · 발주 두뇌 화면 시험 (12/3): 실제 시트 자료로(쓰기는 막음). 숫자는 원본 합계와 맞춰 봄
// 사용: node order-src/test/bombrain.mjs <kv.json>   (kv.json은 매장 자료라 저장소에 넣지 마세요)
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
const here = path.dirname(fileURLToPath(import.meta.url));
const html = path.resolve(here, "../../order.html");
if (!process.argv[2]) { console.log("사용: node bombrain.mjs <kv.json>"); process.exit(2); }
const kv = fs.readFileSync(process.argv[2], "utf8");
let pass = 0, fail = 0;
const ok = (c, m) => { console.log((c ? "통과 " : "실패 ") + m); if (c) pass++; else fail++; };
const b = await chromium.launch({ executablePath: fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined });
const p = await (await b.newContext({ timezoneId: "Asia/Seoul", viewport: { width: 390, height: 844 } })).newPage();
const errs = [], posts = [];
p.on("pageerror", (e) => errs.push(e.message));
await p.route("https://script.google.com/**", (r) => { if (r.request().method() !== "GET") posts.push(JSON.parse(r.request().postData() || "{}")); r.fulfill({ status: 200, contentType: "application/json", body: r.request().method() === "GET" ? kv : '{"ok":true,"data":{}}' }); });
await p.addInitScript(() => { try { localStorage.clear(); } catch {} });
await p.goto("file://" + html);
await p.waitForFunction(() => window.__orderCalc && window.__orderCalc.model().items.length, null, { timeout: 60000 });
await p.waitForTimeout(2500); const post0 = posts.length; // 처음 여는 동안의 학습 기록 쓰기는 따로 (화면 보기만으로는 더 안 써야 함)

// 1) 설정 줄
await p.evaluate(() => window.__go("set")); await p.waitForTimeout(300);
const st = await p.evaluate(() => ({ bom: document.getElementById("stBom").textContent.replace(/\u00a0/g, " "), brain: document.getElementById("stBrain").textContent.replace(/\u00a0/g, " "), rows: !!document.querySelector('[data-go="report:bom"]') && !!document.querySelector('[data-go="report:brain"]') }));
ok(st.rows && /월 · 맞음 \d+% · 조금 다름 \d+% · 크게 다름 \d+%/.test(st.bom), "설정에 BOM 검증 줄: " + st.bom);
ok(/배우는 품목 \d+%\(\d+\/\d+\)/.test(st.brain), "설정에 발주 두뇌 줄: " + st.brain);

// 2) BOM 검증: 화면 = 계산, 계산 = 원본 합계
await p.evaluate(() => window.__go("report:bom")); await p.waitForTimeout(300);
const bom = await p.evaluate(() => {
  const C = window.__orderCalc, M = C.model(), db = C.db(), m = document.querySelector('#bomMonths [aria-pressed="true"]').dataset.m, D = C.bomData(M, m), r = D.r;
  const sum = (a) => a.reduce((t, x) => t + x, 0);
  const actSrc = r.actual ? sum([...r.actual.values()]) : 0, appSrc = r.theo ? sum([...r.theo.values()].filter((v) => v > 1e-9)) : 0;
  const misSrc = sum((((db["ledgerMis." + m] || {}).rows) || []).map((x) => +x.theo || 0));
  const act = sum(D.rows.filter((x) => !x.key.startsWith("mis:") && r.actual && r.actual.has(x.key)).map((x) => r.actual.get(x.key)));
  // 줄을 펼쳤을 때 나오는 메뉴별 합 = 앱 레시피 칸 (많이 쓰는 품목 10개)
  const top = D.rows.filter((x) => x.app > 1e-9).sort((a, b) => b.app - a.app).slice(0, 10).map((x) => { let t = 0; (r.recQ || new Map()).forEach(({ recipe, q }) => { t += (M.perMenu(recipe, m).acc.get(x.key) || 0) * q; }); t += (r.extra && r.extra.get(x.key)) || 0; return { n: x.name, app: x.app, t }; });
  const cnt = {}; D.rows.forEach((x) => { cnt[x.st] = (cnt[x.st] || 0) + 1; });
  return { m, n: D.rows.length, dom: document.querySelectorAll("#bomList .bm-row").length, title: document.getElementById("reportTitle").textContent, sumTxt: document.getElementById("bomSum").innerText.replace(/\s+/g, " "), cnt,
    actSrc, act, appSrc, app: sum(D.rows.map((x) => x.app)), misSrc, mis: sum(D.rows.map((x) => x.mt)), top, sw: document.documentElement.scrollWidth, keys: new Set(D.rows.map((x) => x.key)).size };
});
ok(bom.title === "BOM 검증" && bom.n > 50 && bom.dom === Math.min(bom.n, 400), `BOM 검증 ${bom.m}: 품목 ${bom.n}줄 · 화면 ${bom.dom}줄`);
ok(bom.keys === bom.n, "같은 품목이 두 번 나오지 않음");
{ const all = (bom.cnt.ok || 0) + (bom.cnt.warn || 0) + (bom.cnt.bad || 0), P = (n) => Math.round(n / all * 100); /* 12/14 KM: 큰 글씨 %, 개수는 작은 글씨 */
  ok(bom.sumTxt === `${P(bom.cnt.ok || 0)}% 맞음 · ${bom.cnt.ok || 0}개 ${P(bom.cnt.warn || 0)}% 조금 다름 · ${bom.cnt.warn || 0}개 ${P(bom.cnt.bad || 0)}% 크게 다름 · ${bom.cnt.bad || 0}개`, "요약 3칸 = 줄 수(%): " + bom.sumTxt); }
ok(Math.abs(bom.act - bom.actSrc) <= 1e-6 * Math.max(1, bom.actSrc), `실제 합 = 수불부 합 (${bom.act.toFixed(1)} / ${bom.actSrc.toFixed(1)})`);
ok(Math.abs(bom.app - bom.appSrc) <= 1e-6 * Math.max(1, bom.appSrc), `앱 레시피 합 = 그 달 레시피 계산 합 (${bom.app.toFixed(1)} / ${bom.appSrc.toFixed(1)})`);
ok(Math.abs(bom.mis - bom.misSrc) <= 1e-6 * Math.max(1, bom.misSrc), `MIS 이론 합 = 비교수불부 이론 합 (${bom.mis.toFixed(1)} / ${bom.misSrc.toFixed(1)})`);
ok(bom.top.length > 0 && bom.top.every((x) => Math.abs(x.t - x.app) <= 0.005 * x.app + 1e-9), "펼친 메뉴별 합(+프랩 부족분) = 앱 레시피 칸 (많이 쓰는 10품목)" + (bom.top.find((x) => Math.abs(x.t - x.app) > 0.005 * x.app + 1e-9) ? " · " + JSON.stringify(bom.top.find((x) => Math.abs(x.t - x.app) > 0.005 * x.app + 1e-9)) : ""));
ok(bom.sw <= 390, "BOM 화면 가로 넘침 없음");
await p.locator("#bomList .bm-row").first().click(); await p.waitForTimeout(100);
ok(await p.locator("#bomList .bm-det").count() === 1, "줄을 누르면 쓴 메뉴가 펼쳐짐");
await p.locator('#bomFilt [data-f="ok"]').click(); await p.waitForTimeout(100);
ok(await p.locator("#bomList .bm-row").count() === (bom.cnt.ok || 0), "'맞음' 누르면 맞는 품목만");
await p.fill("#bomQ", "버터"); await p.waitForTimeout(100);
ok(await p.evaluate(() => { const r = [...document.querySelectorAll("#bomList .bm-row .t b")]; return r.length > 0 && r.every((x) => x.textContent.includes("버터")); }), "검색하면 이름이 맞는 품목만");

// 3) 발주 두뇌
await p.evaluate(() => window.__go("set")); await p.evaluate(() => window.__go("report:brain")); await p.waitForTimeout(400);
const br = await p.evaluate(() => {
  const C = window.__orderCalc, M = C.model(), D = C.brainData(M), c = {}; D.rows.forEach((x) => { c[x.state] = (c[x.state] || 0) + 1; });
  return { title: document.getElementById("reportTitle").textContent, n: D.rows.length, dom: document.querySelectorAll("#brItems .br-row").length, N: D.N, H: D.H, c, sum: document.getElementById("brSum").innerText.replace(/\s+/g, " "), hitSum: D.rows.reduce((t, x) => t + x.hit, 0), nSum: D.rows.reduce((t, x) => t + x.n, 0),
    badState: D.rows.filter((x) => x.n < 4 && x.state !== "few").length, sw: document.documentElement.scrollWidth, mw: M.items.filter((i) => !i.ledgerOnly && !i.hidden).map((i) => C.menuW(i).w).filter((w) => ![0, 0.25, 0.5, 0.75, 1].includes(w)).length };
});
ok(br.title === "발주 두뇌" && br.n > 50 && br.dom === Math.min(br.n, 400), `발주 두뇌: 품목 ${br.n}줄 · 화면 ${br.dom}줄`);
ok(br.hitSum === br.H && br.nSum === br.N && br.N > 0, `맞음 합 = 품목별 합 (${br.H}/${br.N})`);
ok(br.sum.startsWith(Math.round(br.H / br.N * 100) + "%"), "요약 맞음 % = 계산: " + br.sum);
ok(br.badState === 0, "구간 4개 미만 품목은 '자료 모으는 중'");
ok(br.mw === 0, "메뉴 역산 비중은 0·25·50·75·100% 중 하나");
ok(br.sw <= 390, "두뇌 화면 가로 넘침 없음");
await p.locator('#brFilt [data-f="more"]').click(); await p.waitForTimeout(100);
ok(await p.locator("#brItems .br-row").count() === (br.c.more || 0), "'더 씀' 누르면 그 품목만");
ok(posts.length === post0, `두 화면은 보기만: 시트에 쓴 것 없음 (${posts.length - post0})`);
ok(errs.length === 0, "화면 오류 없음" + (errs.length ? " " + errs[0] : ""));
console.log(`\n통과 ${pass} · 실패 ${fail}`);
await b.close(); process.exit(fail ? 1 : 0);
