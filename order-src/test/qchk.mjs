// 수량 확인필요 시험 (12/14 KM "너무 많이 넣거나 이상하면 발주완료 아래 '수량 확인필요' 빨간 카드, 그 품목은 제일 상단")
// 사용: node order-src/test/qchk.mjs <kv.json> [YYYY-MM-DD]   (kv.json은 매장 자료라 저장소에 넣지 마세요. 날짜 = 앱의 오늘, 없으면 사본의 마지막 input 날)
//  1) 기준 함수: 묶음 단위 · 지난 8번 최대의 1.5배 · 기록 적을 때 추천의 3배 · [맞아요]한 수량은 안 띄움
//  2) 화면: 큰 수를 넣으면 맨 위 '수량 확인필요' 묶음 첫 카드 + 빨간 칸, [맞아요] → 시트에 qok 저장 · 빨간 칸 사라짐 · 맨 위에서 내려감
//  3) 고치면 사라짐, 사전발주 화면엔 없음, 390·320 폭 가로 넘침 없음, 오류 없음
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
const here = path.dirname(fileURLToPath(import.meta.url));
const html = path.resolve(here, "../../order.html");
if (!process.argv[2]) { console.log("사용: node qchk.mjs <kv.json> [YYYY-MM-DD]"); process.exit(2); }
const kv = fs.readFileSync(process.argv[2], "utf8"), D = JSON.parse(kv).data || JSON.parse(kv);
const day = process.argv[3] || Object.keys(D).filter((k) => /^input\.\d{4}-\d\d-\d\d$/.test(k)).sort().pop().slice(6);
let pass = 0, fail = 0;
const ok = (c, m) => { console.log((c ? "통과 " : "실패 ") + m); if (c) pass++; else fail++; };
const b = await chromium.launch({ executablePath: fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined });

async function open(W) {
  const p = await (await b.newContext({ timezoneId: "Asia/Seoul", viewport: { width: W, height: 900 } })).newPage();
  const errs = [], posts = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.clock.setFixedTime(new Date(day + "T15:00:00+09:00"));
  await p.route("https://script.google.com/**", (r) => { if (r.request().method() !== "GET") posts.push(r.request().postData() || ""); r.fulfill({ status: 200, contentType: "application/json", body: r.request().method() === "GET" ? kv : '{"ok":true,"data":{}}' }); });
  await p.addInitScript(() => { try { localStorage.clear(); } catch {} });
  await p.goto("file://" + html);
  await p.waitForFunction(() => window.__orderCalc && window.__orderCalc.model().items.length, null, { timeout: 60000 });
  await p.waitForTimeout(2000);
  return { p, errs, posts };
}
const cellInfo = (p) => p.evaluate(() => {
  const cells = [...document.querySelectorAll("#orderList .cell[data-key]")];
  return { keys: cells.map((c) => c.dataset.key), q: cells.filter((c) => c.querySelector(".qchk")).map((c) => c.dataset.key), heads: [...document.querySelectorAll("#orderList .subhead")].map((h) => h.textContent.trim()), sw: document.documentElement.scrollWidth };
});

const { p, errs, posts } = await open(390);
ok((await p.evaluate(() => window.__orderCalc.TODAY)) === day, "앱 오늘 = " + day);

// 1) 기준 함수 — 시트 기록에서 고른 품목으로
const pick = await p.evaluate(() => {
  const C = window.__orderCalc, inp = C.db()["input." + C.TODAY] || {}, cells = new Set([...document.querySelectorAll("#orderList .cell[data-key]")].map((c) => c.dataset.key));
  const its = C.model().items.filter((it) => cells.has(it.key));
  const hist = its.find((it) => (it.pk.mult || 1) === 1 && C.ordHist(it.key).length >= 3 && !(+(inp[it.key] || {}).o > 0) && C.ordHist(it.key).slice(-8).every((x) => x === Math.round(x)));
  const unit = its.find((it) => (it.pk.mult || 1) > 1 && it.pk.sameUnit !== false && !(+(inp[it.key] || {}).o > 0));
  const fresh = C.model().items.find((it) => C.ordHist(it.key).length === 0 && (it.pk.mult || 1) === 1);
  return { hist: hist && { key: hist.key, h: C.ordHist(hist.key).slice(-8) }, unit: unit && { key: unit.key, m: unit.pk.mult }, fresh: fresh && fresh.key };
});
ok(!!pick.hist && !!pick.unit, `고른 품목: 기록 ${pick.hist && pick.hist.key} (${pick.hist && pick.hist.h.join(",")}) · 묶음 ${pick.unit && pick.unit.key} (${pick.unit && pick.unit.m}단위)`);
const H = pick.hist, mx = Math.max(...H.h), md = (() => { const s = [...H.h].sort((a, b) => a - b), n = s.length; return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; })();
const big = Math.max(Math.ceil(1.5 * mx), Math.ceil(2 * md), mx + 2), small = mx;
const f = (k, o, rec) => p.evaluate(([k, o, rec]) => window.__orderCalc.qtyChk(k, o, rec), [k, o, rec]);
ok((await f(H.key, big, null) || {}).k === "many", `지난 8번 최대 ${mx}·가운데 ${md} → ${big} 넣으면 '많음'`);
ok(await f(H.key, small, null) === null, `${small}(지난 최대와 같음)은 안 뜸`);
ok(big - 1 < Math.max(1.5 * mx, 2 * md, mx + 2) ? (await f(H.key, big - 1, null)) === null : true, `${big - 1}(기준 바로 아래)은 안 뜸`);
ok(await f(H.key, big, Math.ceil(big / 1.5) + 1) === null, "앱 추천이 크면(넣은 값 < 추천의 1.5배) 안 뜸");
ok(/^지난 최대 /.test((await f(H.key, big, null) || {}).why || ""), "이유 글: " + ((await f(H.key, big, null)) || {}).why);
ok((await f(pick.unit.key, pick.unit.m + 1, null) || {}).k === "unit", `묶음 ${pick.unit.m}단위에 ${pick.unit.m + 1} → '단위'`);
ok((await f(pick.unit.key, pick.unit.m * 2, null) || {}).k !== "unit", `묶음 ${pick.unit.m * 2}(배수)는 단위로 안 뜸`);
if (pick.fresh) {
  ok((await f(pick.fresh, 13, 3) || {}).k === "rec", "기록 없는 품목: 추천 3에 13 → '추천의 N배'");
  ok(await f(pick.fresh, 6, 3) === null, "기록 없는 품목: 추천 3에 6(4단위 안 넘음)은 안 뜸");
  ok(await f(pick.fresh, 5, 0) === null, "기록 없는 품목: 추천 0이면 안 뜸(판단 근거 없음)");
}
ok(await p.evaluate((k) => window.__orderCalc.qtyChk(k, 0, null), H.key) === null, "발주 0은 안 뜸");

// 2) 화면: 큰 수를 넣으면 맨 위 + 빨간 칸
const cell = (k) => p.locator(`#orderList .cell[data-key="${k.replace(/"/g, '\\"')}"]`);
await cell(H.key).scrollIntoViewIfNeeded();
const ord = cell(H.key).locator(".fld-ord input");
await ord.fill(String(big)); await ord.dispatchEvent("change"); await p.waitForTimeout(600);
let ci = await cellInfo(p);
ok(ci.keys[0] === H.key && ci.q.includes(H.key), `넣은 품목이 맨 위 + 빨간 칸 (첫 카드 ${ci.keys[0]})`);
ok(ci.heads[0] && ci.heads[0].startsWith("수량 확인필요"), "첫 머리글 = " + ci.heads[0]);
ok(ci.heads.some((h) => /^발주완료/.test(h)), "발주완료 머리글은 그대로 있음");
const qtxt = await cell(H.key).locator(".qchk").innerText(), qtip = await cell(H.key).locator(".qchk").getAttribute("title");
ok(qtxt.trim() === "수량 확인필요" && /지난 \d번 발주 중 최대/.test(qtip), "빨간 칸 글: " + qtxt.trim() + " · 이유(누르면·title): " + qtip);
ok(await cell(H.key).locator(".need.done").count() === 1, "발주완료 칸은 그대로 (빨간 칸은 그 아래)");
{ const [a, c] = await Promise.all([cell(H.key).locator(".needbox").boundingBox(), cell(H.key).locator(".qchk").boundingBox()]);
  ok(c.y >= a.y + a.height - 1 && Math.abs(c.x + c.width - (a.x + a.width)) <= 1 && Math.abs(c.width - a.width) <= 1, "빨간 칸 = 발주완료 칸 바로 아래, 가로 길이 같음"); }
ok(await p.evaluate(() => { const q = document.querySelector("#orderList .qchk"); const s = getComputedStyle(q); return s.backgroundColor !== "rgba(0, 0, 0, 0)" && s.color === "rgb(255, 255, 255)"; }), "빨강 바탕 · 흰 글씨(밝은 화면)");
ok(ci.sw <= 390, "390 폭 가로 넘침 없음");
// 입력 중 다른 숫자면 빨간 칸 숨김
await ord.fill(String(small)); await p.waitForTimeout(100);
ok(await cell(H.key).locator(".qchk").isHidden(), "숫자를 고치는 중에는 빨간 칸이 숨음");
await ord.dispatchEvent("change"); await p.waitForTimeout(600);
ci = await cellInfo(p);
ok(!ci.q.includes(H.key) && ci.keys[0] !== H.key, "평소 수량으로 고치면 빨간 칸 없음 · 맨 위에서 내려감");
// 다시 크게 → [맞아요]
await cell(H.key).locator(".fld-ord input").fill(String(big)); await cell(H.key).locator(".fld-ord input").dispatchEvent("change"); await p.waitForTimeout(600);
const n0 = posts.length;
p.once("dialog", (dg) => dg.dismiss()); await cell(H.key).locator(".qchk").click(); await p.waitForTimeout(300);
ok(await cell(H.key).locator(".qchk").count() === 1 && await p.evaluate(() => document.activeElement && document.activeElement.closest(".fld-ord") !== null), "칸 누르고 [취소] → 빨간 칸 그대로, 발주 칸으로");
p.once("dialog", (dg) => dg.accept()); await cell(H.key).locator(".qchk").click(); await p.waitForTimeout(800);
ci = await cellInfo(p);
ok(!ci.q.includes(H.key), "[맞아요] → 빨간 칸 사라짐");
ok(!ci.heads.some((h) => /^수량 확인필요/.test(h)) || ci.keys[0] !== H.key, "[맞아요] → 맨 위 묶음에서 빠짐");
const saved = posts.slice(n0).join("\n");
ok(saved.includes('"qok":' + big) || saved.includes('\\"qok\\":' + big), "[맞아요] → 시트에 qok=" + big + " 저장");
ok(await p.evaluate(([k, o]) => window.__orderCalc.qtyChk(k, o, null), [H.key, big]) === null, "맞다고 한 수량은 다시 안 뜸");
ok((await p.evaluate(([k, o]) => window.__orderCalc.qtyChk(k, o, null), [H.key, big + 10])) !== null, "수량을 또 바꾸면 다시 봄");
// 묶음 단위
await cell(pick.unit.key).scrollIntoViewIfNeeded();
await cell(pick.unit.key).locator(".fld-ord input").fill(String(pick.unit.m + 1)); await cell(pick.unit.key).locator(".fld-ord input").dispatchEvent("change"); await p.waitForTimeout(600);
ci = await cellInfo(p);
ok(ci.keys[0] === pick.unit.key && /배수가 아님/.test(await cell(pick.unit.key).locator(".qchk").getAttribute("title")), "묶음 단위 아님 → 맨 위 + 'N 단위'");
// 사전발주 화면엔 없음
await p.evaluate(() => document.getElementById("preBtn").click()); await p.waitForTimeout(800);
ok(await p.locator("#orderList .qchk").count() === 0, "사전발주 ON 화면엔 빨간 칸 없음");
await p.evaluate(() => document.getElementById("preBtn").click()); await p.waitForTimeout(800);
ok(errs.length === 0, "화면 오류 없음" + (errs.length ? " · " + errs.join(" | ") : ""));
await p.context().close();

// 3) 좁은 폭(320): 빨간 칸이 넘치지 않음, 왼쪽 글은 그 아래
{ const o = await open(320);
  const k = pick.unit.key, c = o.p.locator(`#orderList .cell[data-key="${k.replace(/"/g, '\\"')}"]`);
  await c.scrollIntoViewIfNeeded(); await c.locator(".fld-ord input").fill(String(pick.unit.m + 1)); await c.locator(".fld-ord input").dispatchEvent("change"); await o.p.waitForTimeout(600);
  const r = await o.p.evaluate((k) => { const c = [...document.querySelectorAll("#orderList .cell[data-key]")].find((x) => x.dataset.key === k), q = c.querySelector(".qchk").getBoundingClientRect(), m = c.querySelector(".c-meta").getBoundingClientRect(), n = c.querySelector(".needbox").getBoundingClientRect(), cr = c.getBoundingClientRect(); return { h: Math.round(q.height), sw: document.documentElement.scrollWidth, inCard: q.right <= cr.right + 1 && q.left >= cr.left - 1, below: q.top >= n.bottom - 1, metaBelow: m.height === 0 || m.top >= q.bottom - 1 }; }, k);
  ok(r.h <= 20, "빨간 칸 높이 " + r.h + "px (한 줄)");
  ok(r.sw <= 320 && r.inCard && r.below && r.metaBelow, "320 폭: 넘침 없음 · 빨간 칸은 발주완료 아래 · 왼쪽 글은 그 아래 " + JSON.stringify(r));
  ok(o.errs.length === 0, "320 폭 오류 없음");
  await o.p.context().close(); }

await b.close();
console.log(`\n통과 ${pass} · 실패 ${fail}`);
process.exit(fail ? 1 : 0);
