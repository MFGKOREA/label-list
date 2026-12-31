// 가족 행사 · 웰컴 만다린 샐러드 (12/1 KM "가족단위로 오는 행사가 있으면 웰컴 만다린샐러드 쿠폰을 많이 써서 같은 매출에서도 만다린샐러드가 많이 나가더라")
// 사용: node order-src/test/fam.mjs <kv.json>   (kv.json은 매장 자료라 저장소에 넣지 마세요. 노부영 페스타 11/14·15 메뉴 판매와 12/17~20 베이비페어 행사 일정이 든 자료)
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
const html = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../order.html");
if (!process.argv[2]) { console.log("사용: node fam.mjs <kv.json>"); process.exit(2); }
const D = JSON.parse(fs.readFileSync(process.argv[2], "utf8")).data; if (D.settings) delete D.settings.famEv; /* 행사 줄을 눌러 켜고 끈 것은 빼고 기본 규칙만 봄 (사본마다 달라 헛실패였음) */
let pass = 0, fail = 0;
const ok = (c, m) => { console.log((c ? "통과 " : "실패 ") + m); if (c) pass++; else fail++; };
const b = await chromium.launch({ executablePath: fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined });
const open = async (day, data, posts) => {
  const p = await (await b.newContext({ timezoneId: "Asia/Seoul", viewport: { width: 390, height: 844 } })).newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.clock.setFixedTime(new Date(day + "T10:30:00+09:00"));
  const body = JSON.stringify({ ok: true, data });
  await p.route("https://script.google.com/**", (r) => { if (r.request().method() !== "GET" && posts) posts.push(r.request().postData()); r.fulfill({ status: 200, contentType: "application/json", body: r.request().method() === "GET" ? body : '{"ok":true,"data":{}}' }); });
  await p.goto("file://" + html); await p.waitForFunction(() => window.__orderCalc && window.__orderCalc.model().items.length, null, { timeout: 60000 });
  await p.evaluate(() => { const d = document.querySelector("#a2hsDlg"); if (d && d.open) d.close(); }); await p.waitForTimeout(500); p.errs = errs; return p;
};
const famOf = (p) => p.evaluate(() => { const f = window.__orderCalc.model().famX; return { delta: f.delta, raw: f.raw, n: f.n, days: f.days, per: Object.fromEntries(f.per), prep: Object.fromEntries(f.prep) }; });
const dayG = (d) => Number(String((D.forecast[d] || {}).act || 0).replace(/,/g, ""));

// 1) 배운 값: 노부영 페스타(11/14·15)만 가족 행사. 넘침 = (실제 − 평소 주말 비율 × Gross) ÷ Gross, 더할 양 = 넘침 × n/(n+1)
const P = await open("2026-12-01", D);
const f = await famOf(P);
ok(f.n === 2 && f.days.map((x) => x.d).join() === "2026-11-14,2026-11-15", `가족 행사일 = 노부영 페스타 11/14·15 (${f.days.map((x) => `${x.d} 웰컴 ${x.W} · 평소 ${x.exp}`).join(", ")})`);
const W = f.days.reduce((a, x) => a + x.W, 0), E = f.days.reduce((a, x) => a + x.exp, 0), G = f.days.reduce((a, x) => a + dayG(x.d), 0);
ok(Math.abs(f.raw - (W - E) / (G / 1e6)) < 0.02 && Math.abs(f.delta - f.raw * 2 / 3) < 1e-9 && f.delta > 0.4 && f.delta < 0.9, `넘침 ${f.raw.toFixed(3)}개/100만원 · 더할 양 ${f.delta.toFixed(3)} (= 넘침 × 2/3)`);
ok(Math.abs(f.per["만다린오렌지(세이웰)"] - 0.1) < 1e-9 && Math.abs(f.per["만다린드레싱(태원)"] - 0.015) < 1e-9 && f.prep["Chicken Dice Portion Thawing|ea"] === 2, "1개 레시피: 만다린 캔 0.1 · 드레싱 0.015 · 치킨 다이스 포션 2");
const fx = await P.evaluate(() => window.__orderCalc.model().items.filter((i) => i.famU > 0).map((i) => i.key));
ok(fx.length >= 6 && fx.length <= 10 && fx.includes("만다린오렌지(세이웰)") && !fx.includes("등심270g"), `더하는 품목은 만다린 샐러드 재료만 ${fx.length}개`);
ok(P.errs.length === 0, "오류 없음 " + P.errs.join(" | "));

// 2) 12/17(베이비페어 첫날) 발주: 만다린 재료 카드에 '가족 행사 +N', 다른 품목엔 없음
const Q = await open("2026-12-17", D);
const cards = await Q.evaluate(() => [...document.querySelectorAll("#orderList .cell")].map((c) => ({ k: c.dataset.key, fam: (c.querySelector(".famnote") || {}).textContent || "" })));
const famCards = cards.filter((c) => c.fam);
ok(famCards.some((c) => c.k === "만다린오렌지(세이웰)" && /^가족 행사 \+[\d.]+CAN$/.test(c.fam)) && famCards.every((c) => fx.includes(c.k)), "12/17 카드: " + famCards.map((c) => `${c.k} ${c.fam}`).join(", "));
// 3) 프랩: 치킨 다이스 포션 예상에 가족 행사 배수
await Q.evaluate(() => document.querySelector("#dock [data-dock=prep]").click()); await Q.waitForTimeout(600);
const prep = await Q.evaluate(() => [...document.querySelectorAll("#prepList .cell")].map((c) => c.querySelector(".c-name").textContent).filter((t) => /가족 행사/.test(t)));
ok(prep.some((t) => /치킨 다이스/.test(t) && /가족 행사 오늘/.test(t)), "프랩: " + prep.map((t) => t.slice(0, 60)).join(" / "));
// 4) Forecast 화면: 51주(12/14~) 베이비페어 날에 '가족' 표시와 더 잡는 개수, 지난 노부영 날엔 실제 · 평소
await Q.evaluate(() => window.__go("forecast")); await Q.waitForTimeout(700);
const evAll = await Q.evaluate(() => [...document.querySelectorAll("#fcRows .f-ev")].map((e) => ({ k: e.dataset.fk, d: e.dataset.famd, fam: !!e.querySelector(".f-ev-k.fam"), t: e.textContent })));
const evs = evAll.filter((e) => e.k === "conv");
const bf = evs.filter((e) => e.d >= "2026-12-17" && e.d <= "2026-12-20"), NOTE = /웰컴 샐러드 \+\d+개 더 잡음/;
/* 12/3: 문구는 그날 가족 행사 줄(전시회, 졸업식이 있으면 졸업식)에 한 번만 · 프로모션 줄에는 붙지 않음 */
const noteDay = (d) => evAll.filter((e) => e.d === d && NOTE.test(e.t));
ok(bf.length === 4 && bf.every((e) => e.fam && noteDay(e.d).length === 1 && noteDay(e.d)[0].fam) && !evAll.some((e) => e.k === "promo" && /웰컴/.test(e.t)), "베이비페어 4일: " + bf.map((e) => (noteDay(e.d)[0] || { t: "문구 없음" }).t.replace(/\s+/g, " ").slice(-16)).join(" / "));
ok(evs.filter((e) => !e.fam).every((e) => !/웰컴/.test(e.t)), "가족 행사가 아닌 날엔 표시 없음");
await Q.evaluate(() => { document.querySelector("#wPrev").click(); }); await Q.waitForTimeout(200);
for (let i = 0; i < 4; i++) { await Q.evaluate(() => document.querySelector("#wPrev").click()); await Q.waitForTimeout(150); }
const old = await Q.evaluate(() => [...document.querySelectorAll('#fcRows .f-ev[data-fk="conv"]')].filter((e) => e.dataset.famd === "2026-11-15").map((e) => e.textContent.replace(/\s+/g, " ")));
const o15 = (await famOf(Q)).days.find((x) => x.d === "2026-11-15"); /* '평소'는 자료가 쌓이면 조금씩 바뀜 → 화면 글이 계산과 같은지로 봄 */
ok(o15 && old.length === 1 && /가족/.test(old[0]) && old[0].includes(`웰컴 샐러드 ${Math.round(o15.W)}개 (평소 ${Math.round(o15.exp)})`), "지난 노부영 11/15: " + old.join(""));
// 5) 행사 줄을 누르면 끄고 켬 → settings.famEv 에 저장
const posts = [], R = await open("2026-12-16", D, posts);
await R.evaluate(() => window.__go("forecast")); await R.waitForTimeout(600);
await R.evaluate(() => document.querySelector('#fcRows .f-ev[data-famd="2026-12-17"][data-fk="conv"]').click()); await R.waitForTimeout(1600);
const off = await R.evaluate(() => { const e = document.querySelector('#fcRows .f-ev[data-famd="2026-12-17"][data-fk="conv"]'); return { fam: !!e.querySelector(".f-ev-k.fam"), t: e.textContent }; });
const sent = posts.filter((x) => /famEv/.test(x || "")).join(" ");
ok(!off.fam && !/웰컴/.test(off.t) && /베이비페어\+유아교육전\\?":0/.test(sent), "누르면 꺼짐 · settings.famEv 저장: " + sent.slice(0, 160));
// 6) 직접 정하기: 노부영을 끄면 배울 행사가 없어 더하지 않음, 마이펫페어를 켜면 그날도 가족 행사로 셈
const D2 = JSON.parse(JSON.stringify(D)); D2.settings = { ...(D2.settings || {}), famEv: { "노부영 페스타": 0, "마이펫페어 2026 광교": 1 } };
const S = await open("2026-12-01", D2);
const f2 = await famOf(S);
ok(f2.days.map((x) => x.d).join() === "2026-10-23,2026-10-24,2026-10-25", `노부영 끄고 마이펫페어 켬 → 가족 행사일 ${f2.days.map((x) => x.d).join(", ")} · 넘침 ${f2.raw.toFixed(3)} · 더할 양 ${f2.delta.toFixed(3)}`);
const D3 = JSON.parse(JSON.stringify(D)); D3.settings = { ...(D3.settings || {}), famEv: { "노부영 페스타": 0 } };
const T = await open("2026-12-17", D3);
const f3 = await famOf(T), c3 = await T.evaluate(() => document.querySelectorAll("#orderList .famnote").length);
ok(f3.n === 0 && f3.delta === 0 && c3 === 0, "배울 가족 행사가 없으면 더하지 않음 (카드 표시 0)");
// 7) 졸업식 (12/1 KM 엑셀 · "거리가 멀면 안 오겠지만"): schoolEv 의 학교 중 매장에서 2.5km 안만 가족 행사. 시험용 가짜 학교 자료
const SCH = { days: {
  "2026-12-17": [{ k: "졸업식", n: "먼초", full: "먼초등학교", km: 5.31, area: "영통구 기타" }],
  "2026-12-18": [{ k: "졸업식", n: "가까운초", full: "가까운초등학교", km: 1.33, area: "광교권" }],
  "2026-12-31": [{ k: "졸업식", n: "옆초", full: "옆초등학교", km: 0.53 }, { k: "졸업식", n: "옆2초", full: "옆2초등학교", km: 0.55, area: "영통구 기타" }, { k: "졸업식", n: "거리모름초", full: "거리모름초등학교", area: "광교권" }] } };
const D4 = JSON.parse(JSON.stringify(D)); D4.schoolEv = SCH; delete D4.promoEv; /* 12/3: 시트에 실제 프로모션이 들어온 뒤로는 지우고 시작 */
const U = await open("2026-12-16", D4);
await U.evaluate(() => window.__go("forecast")); await U.waitForTimeout(600);
const sl = await U.evaluate(() => Object.fromEntries([...document.querySelectorAll('#fcRows .f-ev[data-fk="sch"]')].map((e) => [e.dataset.famd, { fam: !!e.querySelector(".f-ev-k.fam"), t: e.textContent.replace(/\s+/g, " ") }])));
ok(sl["2026-12-18"] && sl["2026-12-18"].fam && /가까운초 1\.3km/.test(sl["2026-12-18"].t), "12/18 졸업식 줄: " + (sl["2026-12-18"] || {}).t);
ok(!sl["2026-12-17"], "12/17 먼 학교(5.3km)만 있는 날은 졸업식 줄 없음");
// 8) 브랜드 프로모션 (12/1 KM "우리도 하는 행사가 있어"): 그날 걸린 프로모션 이름 (한 달 넘는 상시 행사는 뺌), 누르는 기능 없음
const pr = await U.evaluate(() => Object.fromEntries([...document.querySelectorAll('#fcRows .f-ev[data-fk="promo"]')].map((e) => [e.dataset.famd, e.textContent.replace(/\s+/g, " ")])));
ok(Object.keys(pr).length === 0, "promoEv 가 없으면 프로모션 줄 없음");
const D6 = JSON.parse(JSON.stringify(D4)); D6.promoEv = { items: [{ from: "2026-12-13", to: "2026-12-31", n: "KT 30%", who: "KT 쿠폰" }, { from: "2026-09-07", to: "2026-12-31", n: "영화 티켓 피자 무료" }, { from: "2026-12-18", to: "2026-12-20", n: "전 메뉴 40%", who: "M CLUB" }] };
const Z = await open("2026-12-16", D6);
await Z.evaluate(() => window.__go("forecast")); await Z.waitForTimeout(600);
const pz = await Z.evaluate(() => Object.fromEntries([...document.querySelectorAll('#fcRows .f-ev[data-fk="promo"]')].map((e) => [e.dataset.famd, { t: e.textContent.replace(/\s+/g, " "), btn: e.getAttribute("role") }])));
ok(pz["2026-12-14"] && /KT 30%/.test(pz["2026-12-14"].t) && !/영화/.test(pz["2026-12-14"].t) && /KT 30% · 전 메뉴 40%/.test((pz["2026-12-19"] || {}).t) && !pz["2026-12-19"].btn, "프로모션 줄: " + (pz["2026-12-19"] || {}).t);
const V = await open("2026-12-30", D4);
const c31 = await V.evaluate(() => document.querySelectorAll("#orderList .famnote").length);
await V.evaluate(() => window.__go("forecast")); await V.waitForTimeout(600);
const t31 = await V.evaluate(() => { const e = document.querySelector('#fcRows .f-ev[data-famd="2026-12-31"][data-fk="sch"]'); return e ? e.textContent.replace(/\s+/g, " ") : ""; });
ok(c31 > 0 && /옆초 0\.5km · 옆2초 0\.6km · 거리모름초/.test(t31) && /웰컴 샐러드 \+\d+개 더 잡음/.test(t31), `컨벤션 행사 없는 12/31 졸업식만으로 가족 행사 (카드 ${c31}개 · ${t31})`);
const D5 = JSON.parse(JSON.stringify(D4)); D5.settings = { ...(D5.settings || {}), famKm: 1, famEv: { "옆초등학교": 0, "옆2초등학교": 0, "거리모름초등학교": 0 } };
const X = await open("2026-12-16", D5);
await X.evaluate(() => window.__go("forecast")); await X.waitForTimeout(600);
const s18 = await X.evaluate(() => { const e = document.querySelector('#fcRows .f-ev[data-famd="2026-12-18"][data-fk="sch"]'); return e ? !!e.querySelector(".f-ev-k.fam") : null; });
const Y = await open("2026-12-30", D5), c31b = await Y.evaluate(() => document.querySelectorAll("#orderList .famnote").length);
ok(s18 === null && c31b === 0, `famKm 1km면 1.33km 학교는 빠짐(졸업식 줄 없음) · 학교를 끄면(famEv 0) 그날 더하지 않음 (카드 ${c31b}개)`);
ok([Q, R, S, T, U, V, X, Y, Z].every((p) => p.errs.length === 0), "오류 없음");
console.log(`가족 행사 시험 통과 ${pass} · 실패 ${fail}`);
await b.close();
process.exit(fail ? 1 : 0);
