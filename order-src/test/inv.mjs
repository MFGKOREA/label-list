// 인벤토리 탭 시험 (11/26 KM 월재고마감): 실제 시트 자료로(쓰기는 막음) 독 자리·프랩 환산·합계를 봅니다.
// 사용: node order-src/test/inv.mjs <kv.json>   (kv.json은 매장 자료라 저장소에 넣지 마세요)
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
const here = path.dirname(fileURLToPath(import.meta.url));
const html = path.resolve(here, "../../order.html");
if (!process.argv[2]) { console.log("사용: node inv.mjs <kv.json>"); process.exit(2); }
/* 12/3: 매장에서 프랩마다 팬을 골라 둔 뒤로(prepCfg.pan 26개) 'X 단위로 넣는다'는 시험 전제가 깨졌다 → 시험에서는 팬을 고르지 않은 상태에서 시작 */
let kv = (() => { const o = JSON.parse(fs.readFileSync(process.argv[2], "utf8")), d = o.data || o; let pc = d.prepCfg; const str = typeof pc === "string"; if (str) pc = JSON.parse(pc); for (const k in pc || {}) if (pc[k] && typeof pc[k] === "object") delete pc[k].pan; if (pc) d.prepCfg = str ? JSON.stringify(pc) : pc; return JSON.stringify(o); })();
let pass = 0, fail = 0;
const ok = (c, m) => { console.log((c ? "통과 " : "실패 ") + m); if (c) pass++; else fail++; };
const b = await chromium.launch({ executablePath: fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const errs = [];
p.on("pageerror", (e) => errs.push(e.message));
const posts = []; let phAns = "", phFail = false;
await p.route("https://script.google.com/**", (r) => {
  if (r.request().method() !== "GET") posts.push(r.request().postData());
  if (/"action":"invphoto"/.test(r.request().postData() || "")) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(phFail ? { ok: false, error: "Claude 서버가 바빠요 · 잠시 뒤 다시" } : { ok: true, data: { text: phAns, text2: phAns, cut: 0 } }) });
  r.fulfill({ status: 200, contentType: "application/json", body: r.request().method() === "GET" ? kv : (() => { const b = JSON.parse(r.request().postData() || "{}"); return JSON.stringify({ ok: true, data: b.action === "set" && /^(invPush|salesPush)$/.test(b.key) ? { [b.key]: b.value } : {} }); })() });
});
await p.addInitScript(() => { try { localStorage.clear(); } catch {} });
await p.goto("file://" + html);
await p.waitForFunction(() => window.__orderCalc && window.__orderCalc.model().items.length, null, { timeout: 60000 });

const dock = await p.$$eval("#dock [data-dock]", (a) => a.map((x) => x.dataset.dock));
ok(dock.indexOf("rec") === dock.indexOf("prep") + 1 && dock.indexOf("inv") === dock.indexOf("rec") + 1 && dock.indexOf("set") === dock.indexOf("inv") + 1 && dock.length === 6, "독 6개: 프랩 | 레시피 | 인벤토리 | 설정 순서 " + dock.join(","));
const rows = await p.$$eval("#dock button", (a) => new Set(a.map((x) => Math.round(x.getBoundingClientRect().top))).size);
ok(rows === 1, "독이 한 줄 (390px)");

await p.click("#dock [data-dock=inv]");
await p.waitForTimeout(300);
ok(!(await p.$eval("#v-inv", (v) => v.hidden)) && (await p.$$("#invBody input[data-part=raw]")).length > 50, "인벤토리 화면 · 원자재 칸");

// 12/31 KM "인벤토리 탭도 드라이, 워크인, 프리저": 누르면 그 위치만, 다시 누르면 전체, 검색은 모든 위치에서
{
  const st = () => p.evaluate(() => ({
    heads: [...document.querySelectorAll("#invBody .inv-h span")].map((x) => x.textContent),
    n: document.querySelectorAll("#invBody .inv-row").length, live: document.querySelectorAll("#invBody .inv-row:not(.stop)").length,
    first: document.querySelector("#invBody .inv-row").dataset.key,
    b: [...document.querySelectorAll("#invLocs button")].map((x) => { const r = x.getBoundingClientRect(); return { t: x.firstChild.textContent, all: Number(x.querySelector(".cnt").textContent.split("/")[1]), on: x.getAttribute("aria-pressed") === "true", top: Math.round(r.top), h: r.height, cut: x.scrollWidth > x.clientWidth + 1 }; }),
  }));
  const tap = (i) => p.click(`#invLocs button:nth-child(${i})`), a = await st();
  ok(a.b.map((x) => x.t).join() === "드라이,워크인,프리저" && a.b.every((x) => !x.on && x.h >= 44 && !x.cut && x.top === a.b[0].top), "위치 버튼 3개 한 줄 · 44px · 글자 안 잘림");
  let sum = 0;
  for (let i = 0; i < 3; i++) { await tap(i + 1); const s = await st(); sum += s.n; ok(s.heads.join() === s.b[i].t && s.live === s.b[i].all && s.b.filter((x) => x.on).length === 1, `위치 ${s.b[i].t}만 보임 ${s.live}개`); }
  ok(sum > 50 && sum <= a.n, `세 위치 합 ${sum} · 전체 ${a.n}`);
  await tap(3); ok((await st()).n === a.n, "같은 위치를 다시 누르면 전체");
  await tap(3); await p.fill("#invQ", a.first.slice(0, 4));
  ok(await p.evaluate((k) => [...document.querySelectorAll("#invBody .inv-row")].some((x) => x.dataset.key === k), a.first), "위치를 켜 둬도 검색은 다른 위치 품목까지");
  await p.fill("#invQ", ""); ok((await st()).heads.join() === "프리저", "검색을 지우면 고른 위치로"); await tap(3);
  await p.click("#invSeg [data-iv=prep]"); ok(await p.$eval("#invLocs", (x) => x.hidden && !x.offsetHeight), "프랩 탭에는 위치 버튼 없음");
  await p.click("#invSeg [data-iv=raw]");
}

// 12/31 KM "라인에도 있고 드라이에도 있고 · + 버튼": 한 줄 더 넣으면 합쳐 세고, 시트에는 "2.3 + 1" 한 칸으로
{
  const K = await p.evaluate(() => [...document.querySelectorAll("#invBody .inv-row:not(.stop)")][2].dataset.key), q = (s) => `#invBody [data-key="${K.replace(/"/g, '\\"')}"] ${s}`;
  const saved = () => { const l = posts.map((x) => { try { return JSON.parse(x); } catch { return {}; } }).filter((x) => JSON.stringify(x).includes('"raw"')).pop(); return l ? JSON.stringify(l) : ""; };
  const foc = () => p.evaluate(() => (document.activeElement.dataset || {}).part + ":" + String((document.activeElement.dataset || {}).id).split("|")[1]);
  await p.click(q("[data-part=raw]")); await p.keyboard.type("2.3"); await p.click(q(".inv-addln")); /* 저장 안 된 값이 있어도 + 를 누르면 남음 */
  ok((await p.inputValue(q("[data-part=raw]"))) === "2.3" && (await foc()) === "rawx:1", "+ 를 누르면 아래 한 줄 · 커서도 새 칸, 쓰던 값은 그대로");
  await p.keyboard.type("1"); await p.keyboard.press("Enter"); await p.waitForTimeout(80);
  ok((await p.inputValue(q("[data-part=raw]"))) === "2.3" && (await p.inputValue(q("[data-part=rawx]"))) === "1" && (await p.textContent(q(".inv-eq"))) === "= 3.3", "두 줄 2.3 · 1 → = 3.3");
  ok(!(await p.evaluate((k) => document.activeElement.closest(".inv-row").dataset.key === k, K)), "엔터는 다음 품목으로");
  await p.waitForTimeout(900); ok(saved().includes("2.3 + 1"), "시트에는 한 칸(2.3 + 1)으로");
  await p.click(q("[data-part=raw]")); await p.fill(q("[data-part=raw]"), "2"); await p.keyboard.press("Enter"); await p.waitForTimeout(80);
  ok((await foc()) === "rawx:1" && (await p.textContent(q(".inv-eq"))) === "= 3", "첫 줄을 고쳐도 둘째 줄은 남고, 엔터는 둘째 줄로");
  await p.click(q(".inv-addln")); await p.click(q(".inv-addln")); ok((await p.$$(q("[data-part=rawx]"))).length === 3, "빈 줄을 두 개 더 만들어도 됨");
  ok((await p.textContent(q(".inv-eq"))) === "= 3" && !(await p.$(q(".inv-note.bad"))), "빈 줄은 합계에 영향 없음");
  await p.keyboard.type("4"); await p.keyboard.press("Enter"); await p.waitForTimeout(80); ok((await p.textContent(q(".inv-eq"))) === "= 7" && (await p.inputValue(q(".inv-ln:nth-of-type(3) [data-part=rawx]"))) === "4", "넷째 줄에 넣으면 그 자리에 남고 = 7");
  while (await p.$(q(".inv-lndel"))) await p.click(q(".inv-lndel"));
  ok((await p.inputValue(q("[data-part=raw]"))) === "2" && !(await p.$(q(".inv-eq"))), "× 로 지우면 한 줄로");
  const box = await p.$eval(q(".inv-addln"), (b) => { const r = b.getBoundingClientRect(); return [r.width, r.height, document.documentElement.scrollWidth - innerWidth]; }); ok(box[0] <= 28 && box[1] <= 24 && box[2] <= 0, "+ 버튼은 작게 · 옆으로 안 넘침");
  await p.fill(q("[data-part=raw]"), ""); await p.keyboard.press("Enter"); await p.waitForTimeout(80);
}

// 12/31 KM "프랩탭 누르면 사진 전송 - 인식 - 환산 - 아래 환산량 나오고 합계로 계산 · 확인 필요한 건 카드에 수기 입력" (가짜 답 · 지어낸 양)
{
  const L = await p.evaluate(() => window.__orderCalc.phList()), no = (re) => L.findIndex(([, t]) => re.test(t)) + 1, conv = (r) => p.evaluate((x) => window.__orderCalc.phConv(x), r), key = (re) => L[no(re) - 1][0];
  const say = [
    ["시즐링소스", no(/^시즐링 소스$/), "1/9 1 팬", "확실"], // 2X = 1/9 팬 1개 → 굴소스 200g · 데리야끼 400g
    ["모짜", no(/모짜렐라슈레드/), "1/3 6인치 1396 g", "확실"], // 1396 − 396 = 1,000g / 2.5kg = 0.4
    ["체다", no(/숙성체다/), "기타 300 g", "확실"], // 모르는 팬 → 확인
    ["소스", no(/^머쉬룸 소스$/), "2 X", "소스가 두 가지"], // 애매 → 확인
    ["뭔지모름", 0, "3 EA", "확실"], ["빈 팬", no(/모짜렐라슈레드/), "1/6 6인치 200 g", "확실"]]; // 246g의 5% 아래보다 가벼움
  phAns = say.map((a) => a.join("\t")).join("\n");
  await p.click("#invSeg [data-iv=prep]"); if (await p.$("[data-phman][aria-expanded=true]")) await p.click("[data-phman]");
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"), send = async () => { await p.setInputFiles("#phFile", { name: "a.png", mimeType: "image/png", buffer: png }); await p.waitForFunction(() => !document.querySelector(".ph-cta.busy")); await p.waitForTimeout(150); };
  await send();
  const st = () => p.evaluate(() => ({ card: [...document.querySelectorAll(".ph-card")].map((c) => c.querySelector("b").textContent + ":" + c.querySelector(".ph-why").textContent), row: [...document.querySelectorAll(".ph-row")].map((c) => c.textContent) }));
  let s = await st(); const sent = JSON.parse(posts.find((x) => /invphoto/.test(x || "")));
  ok(sent.imgs.length === 1 && sent.list.length === L.length && /^(프랩|원자재) /.test(sent.list[0]), `사진 1장 + 품목 이름 ${L.length}개만 보냄`);
  ok(s.row.length === 2 && s.card.length === 4, `분명한 2줄은 바로 환산 · 애매한 4줄은 카드 (${s.card.join(" | ")})`);
  ok(/굴소스\S* 0\.1EA/.test(s.row[0]) && /데리야끼\S* 0\.2EA/.test(s.row[0]) && /600g|/.test(s.row[0]), "시즐링 소스 1/9 팬 1개 → 굴소스 0.1 · 데리야끼 0.2: " + s.row[0]);
  ok(/1,000g/.test(s.row[1]) && /0\.4PK/.test(s.row[1]), "1/3 팬 396g 빼고 1,000g → 0.4PK: " + s.row[1]);
  ok(/팬 무게를 몰라요/.test(s.card[0]) && /두 가지/.test(s.card[1]) && /골라/.test(s.card[2]) && /가벼워/.test(s.card[3]), "카드마다 까닭");
  const php = JSON.parse(posts.filter((x) => /"key":"invPh\./.test(x || "")).pop()); ok(JSON.stringify(php).includes("모짜") && !JSON.stringify(php).includes("iVBOR"), "시트 invPh.날짜에 줄만 저장(사진은 저장 안 함)");
  // 카드에서 고쳐 넣기: 팬 뺀 300g → 숙성체다 0.15
  const c0 = ".ph-card:nth-of-type(1)"; await p.locator(".ph-card").first().locator("[data-phf=c]").selectOption(""); await p.locator(".ph-card").first().locator("[data-phok]").click(); await p.waitForTimeout(150); s = await st();
  ok(s.card.length === 3 && s.row.some((x) => /숙성체다/.test(x) && /0\.15EA/.test(x)), "팬을 고쳐 넣으면 환산한 것으로");
  await p.locator(".ph-card").first().locator("[data-phok]").click(); await p.waitForTimeout(150); s = await st(); ok(s.card.length === 2 && s.row.some((x) => /머쉬룸 소스/.test(x) && /1,?600g|0\.64|머쉬룸페이스트/.test(x)), "애매했던 줄도 넣기만 누르면 됨");
  await p.locator(".ph-card").first().locator("[data-phf=to]").selectOption(key(/^감자크림스프/)); await p.locator(".ph-card").first().locator("[data-phok]").click(); await p.waitForTimeout(150); s = await st();
  ok(s.row.some((x) => /감자크림스프/.test(x) && /3EA/.test(x)) && (await p.evaluate(() => window.__orderCalc.db().invNames["뭔지모름"].to)) === key(/^감자크림스프/), "품목을 고르면 들어가고 그 이름을 기억");
  await p.locator(".ph-card").first().locator("[data-phok]").click(); await p.waitForTimeout(100); ok((await st()).card.length === 1, "빈 팬보다 가벼우면 눌러도 안 들어감");
  await p.click("#invSeg [data-iv=sum]"); await p.waitForTimeout(200);
  const tot = await p.evaluate(() => [...document.querySelectorAll(".inv-t tbody tr")].map((r) => [...r.children].map((c) => c.textContent))), g = (re) => tot.find((r) => re.test(r[0]));
  ok(g(/모짜렐라슈레드/)[2] === "0.4" && g(/숙성체다/)[2] === "0.15", "합계에 사진 몫이 들어감 " + JSON.stringify(g(/모짜렐라슈레드/)));
  ok(/사진에서 체크 필요 1개/.test(await p.textContent(".inv-issues")), "합계 탭에 아직 안 넣은 줄 1개 알림");
  await p.click("#invSeg [data-iv=prep]"); await send(); s = await st();
  ok(s.card.filter((x) => /이미 있어요/.test(x)).length >= 2 && s.row.filter((x) => /모짜렐라/.test(x)).length === 1, "같은 사진을 또 보내도 두 번 안 더함(카드로)");
  await p.locator(".ph-row").first().click(); const v = p.locator(".ph-card [data-phf=v]").first(); ok(await v.isVisible(), "환산한 줄을 누르면 고치는 카드");
  phFail = true; await send(); ok(/바빠요/.test(await p.textContent(".ph-err")), "읽기 실패는 까닭을 보여 줌"); phFail = false;
  const w = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(w <= 0, "390px 옆으로 안 넘침");
  const mg = await p.evaluate(() => { const a = (n, no, q, s) => [n, no, q, s || "확실"].join("\t"), M = window.__orderCalc.phMerge; return M([a("가", 1, "100 g"), a("나", 2, "613 g"), a("다", 3, "2 PK"), a("라", 4, "5 EA", "이름: 흐림"), a("마", 5, "7 EA", "수: 흐림")].join("\n"), [a("가", 1, "100 g"), a("나", 2, "617 g"), a("다", 6, "2 PK"), a("라", 4, "5 EA"), a("마", 5, "7 EA", "수: 흐림"), a("바", 7, "1 EA")].join("\n")).map((r) => r.n + ":" + r.why); });
  ok(mg.length === 6 && mg[0] === "가:" && /나:두 번 읽은 양이 달라요: 613g · 617g/.test(mg[1]) && /다:품목이/.test(mg[2]) && mg[3] === "라:" && /수 확인: 흐림/.test(mg[4]) && /바:두 번 가운데/.test(mg[5]), "두 번 읽어 다르면 체크 필요: " + mg.join(" | "));
  const pz = await p.evaluate(() => window.__orderCalc.phParse(["1/9 4인치 드레인 175 g", "1/9 2인치 275 g", "1/3 드레인 614 g", "1/6 메탈 500 g", "2 PK + 1/3 4인치 1,233 g", "Full 4인치 드레인 2.5 kg", "이상", "스퀴즈 바틀 큰 것 314 g"].map((x) => "가\t1\t" + x + "\t확실").join("\n")).map((r) => [r.q.map((a) => a.c + ":" + a.v + a.u).join("+"), !!r.why]));
  ok(JSON.stringify(pz) === JSON.stringify([["94d:175g", false], ["?:275g", true], ["?:614g", true], ["6m:500g", false], [":2PK+34:1233g", false], ["F4d:2.5kg", false], [":g", true], ["?:314g", false]].map(([a, b]) => [a, b || pz[0][1]])), "팬 · 깊이 · 드레인 · 메탈 읽기, 표에 없는 2인치와 깊이 없는 1/3은 확인으로 " + JSON.stringify(pz));
  ok((await conv({ to: key(/모짜렐라슈레드/), q: [{ c: "64d", v: "180", u: "g" }] })).m[0][1] === 0, "빈 팬(184g)보다 조금 가벼우면 0g");
  ok((await conv({ to: key(/^판도우/), q: [{ c: "", v: "30", u: "EA" }] })).m[0][1] === 0.5, "낱개 30개 → 0.5BOX");
  while (await p.$(".ph-card [data-phdel]")) await p.locator(".ph-card [data-phdel]").first().click();
  while (await p.$(".ph-row")) { await p.locator(".ph-row").first().click(); await p.locator(".ph-card [data-phdel]").first().click(); }
  ok((await st()).row.length === 0, "× 로 다 지움"); await p.click("#invSeg [data-iv=raw]"); await p.waitForTimeout(200);
}

// 프랩 연결: 11/25 새 레시피에서 번호가 바뀌어도 이름으로 (매시드 포테이토 → Mashed Potato)
const map = Object.fromEntries((await p.evaluate(() => window.__orderCalc.invPreps())).map((x) => [x.name, x.pdf]));
ok(map["매시드 포테이토"] === "Mashed Potato" && map["소테 새우"] === "Saute Shrimp" && map["갈릭 어니언 크럼블"] === "Garlic Onion Crumble", "프랩 이름 연결 (번호가 바뀐 프랩)");
// 11/29 KM "프랩 레시피 품목으로 · 원자재 포션류 프랩은 제외하고 진짜 프랩류들": 목록 = 지금 파는 프랩 레시피 중 재료 2가지 이상 · Portion/Thawing 아님
{ const L = await p.evaluate(() => { const C = window.__orderCalc, M = C.model(), live = new Map(M.livePrep.map((r) => [r.name, r.ing.length])); return { list: C.invPreps(), live: [...live], sheet: M.prepSheet.length }; });
  const pdfs = L.list.map((x) => x.pdf), liveN = new Map(L.live), want = L.live.filter(([n, k]) => k >= 2 && !/portion|thawing/i.test(n)).map(([n]) => n);
  ok(L.list.length >= 20 && L.list.length <= want.length && L.list.length >= want.length - 2 && pdfs.every((n) => liveN.get(n) >= 2 && !/portion|thawing/i.test(n)), `인벤토리 프랩 목록 ${L.list.length}개 = 진짜 프랩 레시피 (지금 파는 프랩 레시피 ${L.live.length}개 중, 프랩 시트 ${L.sheet}줄과 따로)`);
  ok(!["튀긴 새송이 포션", "마늘쫑 포션 또잉", "핑거립 포션", "레드 어니언 슬라이스", "커팅 비프", "럭스 포션", "씨푸드 믹스 포션 또잉"].some((n) => n in map) && !pdfs.includes("Frozen Gorgonzola Portion") && pdfs.includes("Mad Oil") && pdfs.includes("Seafood Ragu"), "원자재를 썰거나 나눠 담은 포션류는 프랩 탭에 없음(원자재 탭 소분으로) · 매드 오일·시푸드 라구처럼 만드는 프랩은 있음"); }

// 매시드 포테이토 1X = 루토사 매쉬 1PK + 매드크림 900g(2.5kg 통의 0.36) + 버터 80g (레시피)
await p.click("#invSeg [data-iv=prep]");
await p.waitForTimeout(200); await p.click("[data-phman]"); /* 12/31: 프랩 목록은 접혀 있음 */
await p.evaluate(() => {
  const i = [...document.querySelectorAll("#invBody input[data-part=prep]")].find((x) => x.getAttribute("aria-label") === "매시드 포테이토 재고");
  i.value = "2"; i.dispatchEvent(new Event("change", { bubbles: true }));
});
await p.waitForTimeout(200);
await p.click('#invBody [data-fold$="매시드 포테이토"]'); await p.waitForTimeout(200); // 11/30: 원재료로 바꾼 값은 펼쳤을 때만(접힌 줄은 깔끔하게)
const conv = await p.evaluate(() => [...document.querySelectorAll("#invBody .inv-row.prep")].find((r) => /매시드 포테이토/.test(r.textContent)).querySelector(".inv-conv").textContent);
const convClosed = await (async () => { await p.click('#invBody [data-fold$="매시드 포테이토"]'); await p.waitForTimeout(200); return p.evaluate(() => [...document.querySelectorAll("#invBody .inv-row.prep")].find((r) => /매시드 포테이토/.test(r.textContent)).querySelector(".inv-conv")); })();
ok(convClosed === null, "접힌 줄에는 원재료 줄·설명이 없음(값이 맞으면)");
ok(/매쉬포테이토\S* 2PK/.test(conv) && /매드크림소스\S* 0\.72EA/.test(conv), "매시드 포테이토 2X → 원재료: " + conv);

// 11/26 KM "레시피 상 일드·환산량으로": 매드 오일 1X = Yield 3,000g → 재료(간 마늘·양파 찹·올리브 오일)로 바뀜
await p.evaluate(() => {
  const i = [...document.querySelectorAll("#invBody input[data-part=prep]")].find((x) => x.getAttribute("aria-label") === "매드 오일 재고");
  i.value = "1"; i.dispatchEvent(new Event("change", { bubbles: true }));
});
await p.waitForTimeout(200);
await p.click('#invBody [data-fold$="매드 오일"]'); await p.waitForTimeout(200);
const oil = await p.evaluate(() => [...document.querySelectorAll("#invBody .inv-row.prep")].find((r) => /매드 오일/.test(r.textContent)).querySelector(".inv-conv").textContent);
const bmp = await p.evaluate(() => [...document.querySelectorAll("#invBody .inv-row.prep.open .pan-card")].map((c) => c.querySelector(".pan-t").textContent + " " + c.querySelector(".pan-w").textContent));
await p.click('#invBody [data-fold$="매드 오일"]'); await p.waitForTimeout(200);
ok(/간마늘\S* 0\.5PK/.test(oil) && /올리브/.test(oil) && !/못 바꾼|못 바꿈/.test(oil), "매드 오일 1X → 원재료 (Yield 3,000g, 간 마늘 250g = 0.5PK): " + oil);
ok(bmp.join("|") === "BMP 작은 것 370g|BMP 큰 것 590g", "매드 오일·매드 스탁·갈릭 브이용은 BMP 두 가지만(11/30 KM): " + bmp.join(" | "));

// 11/29 KM "접기 상태 기본 · 3x2 카드 6개(서드·식스·나인 / 드레인)" → 11/30 "품목마다 적는 게 아니라 카드 체크 선택 · 저 데이터(팬 무게) 고정"
{ const setV = async (sel, v) => { await p.evaluate(([s, val]) => { const i = document.querySelector(s); i.value = val; i.dispatchEvent(new Event("change", { bubbles: true })); }, [sel, v]); await p.waitForTimeout(250); };
  const closed = await p.evaluate(() => ({ open: document.querySelectorAll("#invBody .inv-row.prep.open").length, cards: document.querySelectorAll("#invBody .pan-card").length, folds: document.querySelectorAll("#invBody [data-fold][aria-expanded=false]").length, rows: document.querySelectorAll("#invBody .inv-row.prep").length }));
  ok(closed.open === 0 && closed.cards === 0 && closed.folds === closed.rows && closed.rows > 20, `프랩 줄은 접힌 상태가 기본 (${closed.rows}줄 · 펼친 줄 0 · 카드 0)`);
  await p.click('#invBody [data-fold$="갈릭 크림 치즈"]'); await p.waitForTimeout(250);
  const lab = await p.evaluate(() => ({ t: [...document.querySelectorAll("#invBody .inv-row.prep.open .pan-card")].map((c) => c.querySelector(".pan-t").textContent + " " + c.querySelector(".pan-w").textContent), inputs: document.querySelectorAll("#invBody .pan-card input").length, cols: getComputedStyle(document.querySelector(".pan-grid")).gridTemplateColumns.split(" ").length }));
  ok(lab.t.join("|") === "서드팬 396g|식스팬 246g|나인팬 110g|서드 + 드레인 472g|식스 + 드레인 280g|나인 + 드레인 132g" && lab.inputs === 0 && lab.cols === 3, "펼치면 고르는 카드 6개(3 × 2, 칸 없음) · 팬 무게는 KM이 잰 값 고정: " + lab.t.join(" | "));
  await p.click('#invBody [data-pansel$="갈릭 크림 치즈|t"]'); await p.waitForTimeout(300); // 서드팬 고름
  const s1 = await p.evaluate(() => { const r = document.querySelector("#invBody .inv-row.prep.open"), C = window.__orderCalc; return { pressed: [...r.querySelectorAll(".pan-card[aria-pressed=true]")].map((c) => c.querySelector(".pan-t").textContent), unit: (r.querySelector(".inv-u.pan-u") || {}).textContent, small: r.querySelector(".inv-n small").textContent, cfg: ((C.db().prepCfg || {})["Garlic Cream Cheese"] || {}).pan }; });
  ok(s1.pressed.join() === "서드팬" && s1.unit === "g" && /서드팬/.test(s1.small) && s1.cfg === "t", `서드팬을 고르면 체크 · 칸 단위 "g"(팬째 무게) · 줄에 "${s1.small}" · 그 프랩에 기억(prepCfg.pan ${s1.cfg})`);
  await setV('input[data-part=prep][data-id$="갈릭 크림 치즈"]', "1896+1396"); // (1896−396) + (1396−396) = 2,500g
  const a1 = await p.evaluate(() => { const r = document.querySelector("#invBody .inv-row.prep.open"); return { eq: (r.querySelector(".inv-eq") || {}).textContent, small: r.querySelector(".inv-n small").textContent, conv: (r.querySelector(".inv-conv") || {}).textContent || "", done: r.classList.contains("done") }; });
  ok(a1.eq === "팬 빼고 2,500g" && /× 2/.test(a1.small) && a1.done, `칸 하나에 팬째 무게 두 개 → 팬 두 번 빼고 2,500g (${a1.small})`);
  ok(/크림치즈/.test(a1.conv) && !/못 바꾼|못 바꿈/.test(a1.conv), `2,500g → 원재료: ${a1.conv}`);
  await p.click('#invBody [data-pansel$="갈릭 크림 치즈|sd"]'); await p.waitForTimeout(300); // 식스 + 드레인으로 바꿈 (하나만)
  const a2 = await p.evaluate(() => { const r = document.querySelector("#invBody .inv-row.prep.open"); return { pressed: [...r.querySelectorAll(".pan-card[aria-pressed=true]")].map((c) => c.querySelector(".pan-t").textContent), eq: (r.querySelector(".inv-eq") || {}).textContent }; });
  ok(a2.pressed.join() === "식스 + 드레인" && a2.eq === "팬 빼고 2,732g", `다른 카드를 누르면 그것 하나만 · 같은 무게에서 식스+드레인 280g × 2를 뺌 (${a2.eq})`);
  await setV('input[data-part=prep][data-id$="갈릭 크림 치즈"]', "200");
  const a3 = await p.evaluate(() => ({ conv: (document.querySelector("#invBody .inv-row.prep.open .inv-conv") || {}).textContent || "", chk: document.querySelector("#invFilt").textContent }));
  ok(/가벼운 값/.test(a3.conv) && /확인 필요 1/.test(a3.chk), `팬보다 가벼운 무게(200g < 280g)는 빼지 않고 알림 · ${a3.chk}`);
  await p.click('#invBody [data-pansel$="갈릭 크림 치즈|sd"]'); await p.waitForTimeout(300); // 다시 누르면 풂 → 예전처럼 X 단위
  const a4 = await p.evaluate(() => { const r = document.querySelector("#invBody .inv-row.prep.open"), C = window.__orderCalc; return { pressed: r.querySelectorAll(".pan-card[aria-pressed=true]").length, sel: !!r.querySelector("select.inv-u"), cfg: ((C.db().prepCfg || {})["Garlic Cream Cheese"] || {}).pan }; });
  ok(a4.pressed === 0 && a4.sel && a4.cfg === undefined, "같은 카드를 다시 누르면 풀리고 단위 고르기(X·g)로 돌아감");
  await setV('input[data-part=prep][data-id$="갈릭 크림 치즈"]', "");
  await p.click('#invBody [data-fold$="갈릭 크림 치즈"]'); await p.waitForTimeout(250);
  ok((await p.evaluate(() => document.querySelectorAll("#invBody .pan-card").length)) === 0 && posts.some((x) => /"panSel":\{[^}]*갈릭 크림 치즈":"t"/.test(x || "")), "다시 누르면 접힘 · 고른 팬은 시트 inv.날짜의 panSel에 저장");
  // 11/30 KM "라인에 세팅된 거는?" → "하나 더 항목을 만들게 해 줘야지": [+ 항목 추가]로 같은 프랩에 줄을 더(라인 나인팬 등)
  await p.click('#invBody [data-fold$="갈릭 크림 치즈"]'); await p.waitForTimeout(250);
  await p.click('#invBody [data-pansel$="갈릭 크림 치즈|t"]'); await p.waitForTimeout(300);
  await setV('input[data-part=prep][data-id$="갈릭 크림 치즈"]', "2396"); // 워크인 서드팬: 2,000g
  await p.click('#invBody [data-xadd$="갈릭 크림 치즈"]'); await p.waitForTimeout(350);
  const xf = await p.evaluate(() => { const a = document.activeElement; return { part: a && a.dataset.part, sel: (document.querySelector("#invBody .inv-x select") || {}).value }; });
  await p.keyboard.type("410"); await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(350); // 라인 나인팬 110g: 300g
  const x1 = await p.evaluate(() => { const r = document.querySelector("#invBody .inv-row.prep.open"); return { eq: (r.querySelector(".inv-eq") || {}).textContent, xe: [...r.querySelectorAll(".inv-xeq")].map((e) => e.textContent).join(), small: r.querySelector(".inv-n small").textContent, conv: (r.querySelector(".inv-pans .inv-conv") || {}).textContent || "" }; });
  ok(xf.part === "xw" && xf.sel === "n" && x1.eq === "팬 빼고 2,300g" && x1.xe === "300g" && /서드팬 \+ 나인팬/.test(x1.small) && /크림치즈/.test(x1.conv), `항목 추가 → 커서가 새 줄 무게 칸 · 팬 기본 나인팬 · 서드팬 2,000g + 나인팬 300g = ${x1.eq} (${x1.small})`);
  await p.selectOption('#invBody .inv-x select', "sd"); await p.waitForTimeout(350); // 식스 + 드레인 280g → 130g
  const x2 = await p.evaluate(() => (document.querySelector("#invBody .inv-row.prep.open .inv-eq") || {}).textContent);
  ok(x2 === "팬 빼고 2,130g", `더한 줄 팬을 바꾸면 그 무게로 다시 뺌: ${x2}`);
  ok(posts.some((x) => /"prepX":\{"[^"]*갈릭 크림 치즈":\[\{"c":"sd","w":"410"\}\]/.test(x || "")), "더한 줄은 시트 inv.날짜의 prepX에 저장");
  await p.click('#invBody [data-xdel$="갈릭 크림 치즈|0"]'); await p.waitForTimeout(350);
  const x3 = await p.evaluate(() => ({ eq: (document.querySelector("#invBody .inv-row.prep.open .inv-eq") || {}).textContent, n: document.querySelectorAll("#invBody .inv-x").length }));
  ok(x3.n === 0 && x3.eq === "팬 빼고 2,000g", `× 로 더한 줄 지우기 → ${x3.eq}`);
  await setV('input[data-part=prep][data-id$="갈릭 크림 치즈"]', ""); await p.click('#invBody [data-pansel$="갈릭 크림 치즈|t"]'); await p.waitForTimeout(250); await p.click('#invBody [data-fold$="갈릭 크림 치즈"]'); await p.waitForTimeout(250);
  // BMP(11/30 KM "BMP 작은 거 370g · 큰 거 590g · 매드오일 매드스탁 갈릭브이용"): 매드 스탁에서 BMP 큰 것 고르고 1590 → 1,000g
  await p.click('#invBody [data-fold$="매드 스탁"]'); await p.waitForTimeout(250);
  await p.click('#invBody [data-pansel$="매드 스탁|bl"]'); await p.waitForTimeout(300);
  await setV('input[data-part=prep][data-id$="매드 스탁"]', "1590");
  const b1 = await p.evaluate(() => { const r = document.querySelector("#invBody .inv-row.prep.open"); return { eq: (r.querySelector(".inv-eq") || {}).textContent, small: r.querySelector(".inv-n small").textContent, cards: r.querySelectorAll(".pan-card").length }; });
  ok(b1.cards === 2 && b1.eq === "BMP 빼고 1,000g" && /BMP 큰 것/.test(b1.small), `매드 스탁 BMP 큰 것(590g) 고르고 1590 → ${b1.eq} (${b1.small})`);
  await setV('input[data-part=prep][data-id$="매드 스탁"]', ""); await p.click('#invBody [data-pansel$="매드 스탁|bl"]'); await p.waitForTimeout(250); await p.click('#invBody [data-fold$="매드 스탁"]'); await p.waitForTimeout(250); }

// 11/30 KM "아몬드랑 크랜베리 어디 갔노": 발주 목록에서 숨긴 품목도 MIS 실사 목록에 있으면 제 위치(드라이)에 · "하나 더 항목을 만들게": 검색하면 목록 밖 품목을 [추가]
{ await p.click("#invSeg [data-iv=raw]"); await p.waitForTimeout(200);
  const hid = await p.evaluate(() => { const C = window.__orderCalc, M = C.model(), mis = new Set(((C.db().stockProbe || {}).screens || []).flatMap((sc) => ((sc.grids || [])[0] || {}).all || []).filter((r) => !/주류|음료/.test(r[4] || "")).map((r) => String(r[0]))); const its = M.items.filter((i) => i.hidden && !i.foh && !i.ledgerOnly && (i.codes || []).some((c) => mis.has(String(c)))).map((i) => i.name);
    const rows = [...document.querySelectorAll("#invBody .inv-row, #invBody .inv-h")].map((r) => r.classList.contains("inv-h") ? "##" + r.querySelector("span").textContent : r.dataset.key); const misAt = rows.indexOf("##MIS에만 있는 품목");
    return { its, bad: its.filter((n) => { const k = rows.indexOf(n); return k < 0 || (misAt >= 0 && k > misAt); }) }; });
  ok(hid.its.length > 0 && hid.bad.length === 0, `숨긴 품목 ${hid.its.length}개(${hid.its.slice(0, 3).join(", ")})도 제 보관 위치 묶음에 (맨 아래 MIS에만 아님)` + (hid.bad.length ? " — 빠짐: " + hid.bad.join(", ") : ""));
  const cand = await p.evaluate(() => { const C = window.__orderCalc, M = C.model(), keys = new Set([...document.querySelectorAll("#invBody .inv-row")].map((r) => r.dataset.key)); const it = M.items.find((i) => i.foh && !keys.has(i.key) && /[가-힣]{2}/.test(i.name)); return it ? it.name : null; });
  await p.fill("#invQ", cand.slice(0, 4)); await p.waitForTimeout(400);
  const btn = p.locator(`#invBody [data-invadd="${cand}"]`); ok(await btn.count() === 1, `검색하면 목록에 없는 품목(${cand})이 [추가]로`);
  await btn.click(); await p.waitForTimeout(400);
  const added = await p.evaluate((n) => ({ row: !!document.querySelector(`#invBody input[data-part=raw][data-id="${CSS.escape(n)}"]`), cfg: ((window.__orderCalc.db().itemCfg || {})[n] || {}).invAdd, q: document.querySelector("#invQ").value }), cand);
  ok(added.row && added.cfg === 1 && added.q === "", `[추가]를 누르면 목록에 줄이 생기고(검색 지움) 다음에도 그대로(itemCfg.invAdd)`);
  // 숨긴 품목이 'MIS에만'(mis:코드) 줄에서 제 줄로 옮겨 와도 그 전에 넣은 값을 잃지 않음 (11/30 크랜베리·아몬드·슈가파우더 값이 안 보였음)
  const mk = await p.evaluate(() => { const C = window.__orderCalc, M = C.model(), it = M.items.find((i) => i.hidden && !i.foh && (i.codes || []).length && document.querySelector(`#invBody input[data-part=raw][data-id="${CSS.escape(i.key)}"]`)); if (!it) return null; const db = C.db(), k = "inv." + document.querySelector("#invDate").value; db[k] = { ...(db[k] || {}), raw: { ...((db[k] || {}).raw || {}), ["mis:" + it.codes[0]]: "3" } }; delete db[k].raw[it.key]; return it.key; });
  await p.click("#invSeg [data-iv=prep]"); await p.click("#invSeg [data-iv=raw]"); await p.waitForTimeout(200);
  ok(mk && (await p.evaluate((k) => document.querySelector(`#invBody input[data-part=raw][data-id="${CSS.escape(k)}"]`).value, mk)) === "3", `예전 'MIS에만' 줄에 넣은 값(mis:코드)이 제 줄(${mk})에 그대로 보임`);
  await p.evaluate((n) => { delete window.__orderCalc.db().itemCfg[n].invAdd; }, cand); await p.click("#invSeg [data-iv=prep]"); await p.click("#invSeg [data-iv=raw]"); await p.waitForTimeout(200); } // 뒤 시험(FOH 빼기)을 위해 되돌림

// 12/31 KM "소분 이런 건 제외하자"
await p.click("#invSeg [data-iv=raw]"); await p.waitForTimeout(200);
ok(!(await p.evaluate(() => /소분/.test(document.querySelector("#v-inv").textContent))), "원자재에 소분 칸·단추 없음");
await p.evaluate(() => {
  const i = [...document.querySelectorAll("#invBody input[data-part=raw]")].find((x) => /매드크림소스/.test(x.getAttribute("aria-label")));
  i.value = "3"; i.dispatchEvent(new Event("change", { bubbles: true }));
});
await p.click("#invSeg [data-iv=sum]");
await p.waitForTimeout(200);
const sum = await p.evaluate(() => [...document.querySelectorAll(".inv-t tbody tr")].map((r) => [...r.children].map((c) => c.textContent)));
const cream = sum.find((r) => /매드크림소스/.test(r[0]));
ok(cream && cream[1] === "3" && cream[2] === "0.72" && /^3\.72/.test(cream[3]), "합계: 원자재 3 + 프랩 0.72 = 3.72 " + JSON.stringify(cream));
ok(posts.some((x) => /"key":"inv\./.test(x || "")), "넣은 값은 시트 inv.날짜에 저장");
const fohIn = await p.evaluate(() => { const M = window.__orderCalc.model(); const foh = new Set(M.items.filter((i) => i.foh).map((i) => i.key)); return [...document.querySelectorAll("#invBody .inv-t tbody tr, #invBody .inv-row")].length >= 0 && foh.size; });
await p.click("#invSeg [data-iv=raw]"); await p.waitForTimeout(200);
const fohRows = await p.evaluate(() => { const M = window.__orderCalc.model(); const foh = new Set(M.items.filter((i) => i.foh).map((i) => i.key)); return [...document.querySelectorAll("#invBody .inv-row[data-key]")].filter((r) => foh.has(r.dataset.key)).length; });
ok(fohIn > 0 && fohRows === 0 && !(await p.$$eval(".inv-h", (a) => a.some((x) => x.textContent === "FOH"))), `FOH 품목은 인벤토리에서 뺌 (FOH ${fohIn}개)`);
const supRows = await p.evaluate(() => [...document.querySelectorAll(".inv-h")].map((x) => x.textContent).filter((t) => /소모품/.test(t)).length + [...document.querySelectorAll("#invBody .inv-row[data-key]")].filter((r) => /장갑|세제|락스|유니랩|호일|봉투/.test(r.textContent)).length);
ok(supRows === 0, "소모품·세제는 인벤토리에서 뺌");
// 최첨단판(11/26): 더하기 셈 · MIS 단위(계란 판=30개) · 예상과 차이 · 안 센 것 거르기
const setRaw = (re, v) => p.evaluate(([re, v]) => { const i = [...document.querySelectorAll("#invBody input[data-part=raw]")].find((x) => new RegExp(re).test(x.getAttribute("aria-label"))); i.value = v; i.dispatchEvent(new Event("change", { bubbles: true })); }, [re, v]);
await p.click("#invSeg [data-iv=raw]"); await p.waitForTimeout(200);
await setRaw("계란", "2+1"); // 12/10 KM "계란은 한팩에 30알": 앱에서 판으로 셈(실제 기록 5.5·2.5) → MIS 판 1:1
await setRaw("꿀\\(사양벌꿀\\)", "3+2+0.5");
const honey = await p.evaluate(() => [...document.querySelectorAll("#invBody .inv-row")].find((r) => /꿀\(사양벌꿀\)/.test(r.textContent)).querySelector(".inv-eq").textContent);
ok(honey === "= 5.5", "더하기 셈 3+2+0.5 = 5.5");
const rowsAll = await p.evaluate(() => window.__orderCalc.invRows());
const egg = rowsAll.find((r) => /계란/.test(r.name));
ok(egg && egg.mis === "판" && egg.f === 1 && egg.pkEa === 30, "계란: 앱 1(판 30개) = MIS 1판 " + JSON.stringify(egg));
ok(rowsAll.some((r) => r.misOnly) && !rowsAll.some((r) => /와인|Sauvignon|콜라|사이다/.test(r.name)), "MIS에만 있는 품목도 셈 · 주류·음료는 뺌");
await p.click("#invFilt [data-f=todo]"); await p.waitForTimeout(150);
const todoHasEgg = await p.evaluate(() => [...document.querySelectorAll("#invBody .inv-row")].some((r) => /계란/.test(r.textContent)));
ok(!todoHasEgg, "안 센 것: 센 품목(계란)은 안 보임");
await p.click("#invFilt [data-f=all]");
await p.click("#invSeg [data-iv=sum]"); await p.waitForTimeout(200);
const eggSum = await p.evaluate(() => { const r = [...document.querySelectorAll(".inv-t tbody tr")].find((x) => /계란/.test(x.textContent)); return r && [...r.children].map((c) => c.textContent); });
ok(eggSum && /^3판/.test(eggSum[3]), "합계: 계란 2+1판 = MIS 3판 " + JSON.stringify(eggSum));
// 12/31 KM "MIS 입력용 복사 말고 MIS 전송하면 GW 에이전트를 통해 … 재고수량에 입력 후 저장 / 0이거나 입력 없는 품목 체크"
{
  let asked = ""; const day = await p.inputValue("#invDate"), kvSet = (f) => { const o = JSON.parse(kv), d = o.data || o; f(d); kv = JSON.stringify(o); }, sent = (k) => posts.filter((x) => (x || "").includes(`"action":"set","key":"${k}"`)).map((x) => JSON.parse(x).value);
  kvSet((d) => { delete d.salesPush; d.misPush = { status: "done" }; d.misAgent = { at: 1000, mode: "ondemand" }; }); posts.length = 0;
  await p.evaluate(() => { const d = window.__orderCalc.db(); d.btnLock = d.btnLock || { salt: "t", hash: "t" }; localStorage.setItem("order-calc-pin", d.btnLock.hash); }); /* 버튼 비밀번호를 이미 넣은 폰 */ kvSet((d) => { d.btnLock = d.btnLock || { salt: "t", hash: "t" }; });
  ok(!(await p.$("#invCopy")) && /실사재고 · \d+품목 저장/.test(await p.textContent("#invSend")), "합계: [MIS 전송] 하나 " + (await p.textContent("#invSend")));
  const cran = await p.evaluate(() => { const r = window.__orderCalc.invRows().find((x) => /건조크랜베리/.test(x.name)); if (!r) return ""; const d = window.__orderCalc.db(), k = "inv." + document.querySelector("#invDate").value; d[k] = { ...d[k], raw: { ...(d[k] || {}).raw, [r.key]: "1.35" } }; document.querySelector("#invSeg [data-iv=raw]").click(); document.querySelector("#invSeg [data-iv=sum]").click(); return r.code; });
  p.once("dialog", (d) => { asked = d.message(); d.dismiss(); }); await p.click("#invSend"); await p.waitForTimeout(300);
  ok(/실사재고에 \d+품목을 넣고 저장할까요/.test(asked) && /MIS를 그대로 둬요/.test(asked) && !sent("invPush").length && !sent("salesPush").length, "먼저 물어보고, 취소하면 안 보냄: " + asked.replace(/\n+/g, " / ").slice(0, 200));
  p.once("dialog", (d) => d.accept()); await p.click("#invSend"); await p.waitForTimeout(700); ok(!sent("salesPush").length, "매장 PC가 꺼져 있으면 안 보냄(나중에 몰래 들어가지 않게)");
  kvSet((d) => { d.misAgent = { at: Date.now(), mode: "ondemand" }; }); p.once("dialog", (d) => d.accept()); await p.click("#invSend"); await p.waitForTimeout(900);
  const V = sent("invPush")[0], J = sent("salesPush")[0]; ok(V && J && V.id === J.id && J.kind === "stockreg" && V.ym === day.slice(0, 7) && V.rows.some((r) => /계란/.test(r[3]) && r[1] === 3 && r[2] === "판") && V.rows.every((r) => /^\d+$/.test(r[0]) && r[1] >= 0), `값(${V && V.rows.length}품목)과 요청을 같은 번호로 보냄 · ${V && V.ym}`);
  ok(cran && V.rows.some((r) => r[0] === cran && r[1] === 1.35), "크랜베리도 센 값 그대로 보냄 (넘치면 매장 PC가 최대로 맞춤, 12/31 KM)");
  const chg = await p.evaluate(() => { const o = window.__orderCalc, d = o.db(), R = new Map(o.invRows().map((r) => [r.key, r])), day = document.querySelector("#invDate").value, last = {}; Object.keys(d).filter((k) => /^misRecv\./.test(k) && k.slice(8) <= day).sort().forEach((k) => (d[k].rows || []).forEach((r) => { if (+r.qty > 0) last[r.code] = k.slice(8); })); Object.keys(d).filter((k) => /^misOrder\./.test(k)).forEach((k) => (d[k].rows || []).forEach((r) => { if (+r.qty > 0 && r.deliv && r.deliv <= day && r.deliv > (last[r.code] || "")) last[r.code] = r.deliv; })); let n = 0; const bad = []; o.model().items.forEach((it) => { const c = [...new Set((it.codes || []).map(String))].filter((x) => last[x]), r = R.get(it.key); if (!r || c.length < 2) return; n++; if (last[r.code] !== c.map((x) => last[x]).sort().pop()) bad.push(r.name + " " + r.code); }); return { n, bad }; });
  const on = await p.evaluate(() => window.__orderCalc.invRows().map((r, i) => [r.code, i]).filter((x) => x[0] === "340000116" || x[0] === "340000142"));
  ok(on.length === 1 || (on.length === 2 && on[0][0] === "340000116" && on[1][1] === on[0][1] + 1), "깐양파 바로 아래에 남은 레드어니언 줄 " + JSON.stringify(on));
  if (on.length === 2) { const red = await p.evaluate(() => { const o = window.__orderCalc, d = o.db(), k = "invPh." + document.querySelector("#invDate").value, was = d[k], v = () => Object.fromEntries(o.invRows().filter((r) => /^3400001(16|42)$/.test(r.code)).map((r) => [r.code, r.b || 0])); const T = o.phList(), pr = T.filter((x) => /^[px]:/.test(x[0])); let hit = null; for (const x of pr) { d[k] = { a: { n: x[1], ok: 1, to: x[0], q: [{ v: "1000", u: "g", c: "" }] } }; const a = v(); if (a["340000116"] || a["340000142"]) { hit = { t: x[1], a }; break; } } d[k] = was || {}; return hit; });
    ok(red && !red.a["340000116"] && red.a["340000142"] > 0, "레시피 환산은 레드어니언으로 (12/31 KM) " + JSON.stringify(red)); }
  ok(chg.n > 0 && !chg.bad.length, `코드가 바뀐 품목은 최근 입고된 코드로 (${chg.n}개) ${chg.bad.join(", ")}`);
  ok(await p.evaluate(() => document.querySelector("#invSend").disabled), "보내는 동안 단추 잠김"); { const b = await p.evaluate(() => { const e = document.querySelector(".iv-bar"); return e && [e.previousElementSibling.id, +e.getAttribute("aria-valuenow"), Math.abs(e.getBoundingClientRect().width - document.querySelector("#invSend").getBoundingClientRect().width) < 1]; }); ok(b && b[0] === "invSend" && b[1] >= 5 && b[1] < 100 && b[2], "단추 바로 아래 로딩바 " + JSON.stringify(b)); }
  await p.evaluate(([v, j]) => { const d = window.__orderCalc.db(); d.salesPush = { ...j, status: "error", doneAt: Date.now(), parts: { stockreg: { status: "error", doneAt: Date.now(), text: "x" } } }; d.invPushRes = { id: v.id, ym: v.ym, at: Date.now(), n: 5, saved: 3, bad: [["1", "가짜감자", 3, 5]], skip: [["2", "가짜쌀", "단위가 다름"]], over: [], zero: [["3", "가짜밀가루", 0, "공산"], ["4", "가짜와인", "", "주류"]], msgs: [] }; document.querySelector("#invSeg [data-iv=raw]").click(); document.querySelector("#invSeg [data-iv=sum]").click(); }, [V, J]);
  const l1 = await p.textContent(".reg-res"); ok(/3\/5품목 저장 확인/.test(l1) && !(await p.evaluate(() => document.querySelector("#invSend").disabled)), "합계: 결과 한 줄 " + l1); await p.click("#regMore"); await p.waitForTimeout(200);
  const res = await p.textContent("#invBody"); ok((await p.getAttribute("#invSeg [data-iv=chk]", "aria-selected")) === "true" && /가짜감자/.test(res) && /MIS 5/.test(res) && /가짜쌀단위가 다름/.test(res) && /0이거나 입력 없는 품목2/.test(res) && /가짜밀가루/.test(res) && /주류 · 음료0\/1/.test(res) && !/예상 재고와/.test(res), "검증 탭(12/31 KM): 안 들어간 품목 · 0이거나 빈 품목 · 주류는 따로");
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && new Set([...document.querySelectorAll("#invSeg button")].map((x) => x.offsetTop)).size === 1), "검증 탭: 390px 넘침 없음 · 탭 4개 한 줄");
  // 12/31 KM "0이거나 입력 없는 품목은 검증에서 내가 입력 가능하게 칸 만들어서"
  const pk = await p.evaluate(() => { const o = window.__orderCalc, d = o.db(), R = o.invRows(), al = d.stockProbe.screens.find((x) => x.label === "실사재고등록").grids[0].all, have = new Set(R.map((r) => r.code)); const un = (g) => R.find((r) => r.g === g && r.mis && !r.b && !(d["inv." + document.querySelector("#invDate").value].raw || {})[r.key] && !/사용중단/.test(r.name)); const A = un("워크인"), F = al.find((x) => !have.has(String(x[0])) && !/주류|음료/.test(x[4])), W = al.find((x) => !have.has(String(x[0])) && /주류/.test(x[4])); d.invPushRes = { ...d.invPushRes, zero: [[A.code, A.name, 0, "공산"], [String(F[0]), F[1], 0, F[4]], [String(W[0]), W[1], 0, W[4]]] }; document.querySelector("#invSeg [data-iv=raw]").click(); document.querySelector("#invSeg [data-iv=chk]").click(); return { a: A.key, ac: A.code, f: "mis:" + F[0], fc: String(F[0]), w: "mis:" + W[0], wc: String(W[0]) }; });
  await p.evaluate(() => document.querySelectorAll("details[data-ck]").forEach((d) => { d.open = true; })); await p.waitForTimeout(100);
  for (const [k, v] of [[pk.a, "2.5"], [pk.f, "4"], [pk.w, "6"]]) { const i = p.locator(`#invBody input[data-part=raw][data-id="${k}"]`); await i.fill(v); await i.blur(); await p.waitForTimeout(150); }
  const zin = await p.evaluate((q) => { const v = (k) => (document.querySelector(`#invBody input[data-part=raw][data-id="${k}"]`) || {}).value, r = window.__orderCalc.invRows(); return [v(q.a), v(q.f), r.some((x) => x.code === q.fc && x.mis), document.querySelector("#ckSend").textContent, document.querySelector('details[data-ck^="그 밖"]').open, document.documentElement.scrollWidth <= innerWidth]; }, pk);
  ok(zin[0] === "2.5" && zin[1] === "4" && zin[2] && /새로 넣은 품목 3/.test(zin[3]) && zin[4] && zin[5], "검증 탭에서 바로 입력(FOH · 주류도) · 줄이 안 사라지고 펼친 묶음 그대로 " + JSON.stringify(zin));
  posts.length = 0; p.once("dialog", (d) => d.accept()); await p.click("#ckSend"); await p.waitForTimeout(900); const V2 = sent("invPush")[0];
  ok(V2 && V2.rows.some((r) => r[0] === pk.ac) && V2.rows.some((r) => r[0] === pk.fc && r[1] === 4 && r[2]) && V2.rows.some((r) => r[0] === pk.wc && r[1] === 6), "검증 탭 [MIS 전송]: 넣은 값이 같이 감");
  await p.click("#invSeg [data-iv=sum]");
  ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, "결과 카드 옆으로 안 넘침"); await p.screenshot({ path: process.env.SHOT || "/dev/null", type: "png" }).catch(() => {});
}
// 엔터 = 저장하고 다음 품목 셈 칸으로 (11/26 KM)
await p.click("#invSeg [data-iv=raw]"); await p.waitForTimeout(200);
const ids0 = await p.$$eval("#invBody input[data-part=raw]", (a) => { const k = a.findIndex((x, i) => i >= 5 && !x.value && a[i + 1] && !a[i + 1].value); return a.slice(k, k + 2).map((x) => x.dataset.id); }); // 앞 시험이 채운 칸은 피함(품목이 늘면 자리가 밀림)
await p.focus(`#invBody input[data-part=raw][data-id="${ids0[0]}"]`);
await p.keyboard.type("7"); await p.keyboard.press("Enter"); await p.waitForTimeout(150);
await p.keyboard.type("2+1"); await p.keyboard.press("Enter"); await p.waitForTimeout(150);
const enterRes = await p.evaluate((ids) => ({ v0: document.querySelector(`#invBody input[data-part=raw][data-id="${CSS.escape(ids[0])}"]`).value, v1: document.querySelector(`#invBody input[data-part=raw][data-id="${CSS.escape(ids[1])}"]`).value, act: document.activeElement && document.activeElement.dataset.part }), ids0);
ok(enterRes.v0 === "7" && enterRes.v1 === "2+1" && enterRes.act === "raw", "엔터: 저장하고 바로 다음 품목 칸으로 " + JSON.stringify(enterRes));
// 11/29 KM "입력하고 엔터 아래로": 아이폰 숫자 키패드엔 엔터가 없어 칸 옆 [다음 ↓] 단추로 같은 일
{ const ins = await p.$$eval("#invBody input[data-part=raw]", (a) => a.slice(2, 4).map((x) => x.dataset.id));
  const i0 = p.locator(`#invBody input[data-part=raw][data-id="${ins[0]}"]`); await i0.click(); await i0.fill("4");
  const nb = p.locator(`#invBody .inv-row:has(input[data-id="${ins[0]}"]) [data-next]`), vis = await nb.isVisible();
  await nb.click(); await p.waitForTimeout(400);
  const r = await p.evaluate((ids) => ({ act: document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.id : null, v: ((window.__orderCalc.db()["inv." + document.getElementById("invDate").value] || {}).raw || {})[ids[0]] }), ins);
  ok(vis && r.act === ins[1] && r.v === "4", `[다음 ↓] 단추: 칸에 커서가 있을 때 보이고, 누르면 저장(${r.v})하고 다음 품목 칸으로`);
  await p.evaluate(() => document.activeElement && document.activeElement.blur()); await p.waitForTimeout(200);
  ok(!(await nb.isVisible()), "커서가 없으면 [다음 ↓]은 숨김"); }
ok(!(await p.$("#invPrintBtn")) && !(await p.$("#invPrint")), "종이 점검표는 없음 (11/26 KM 삭제)");
{ const r = await p.evaluate(() => { const f = (x) => window.__orderCalc.phParse("가\t1\t" + x + "\t확실", ["r:가"])[0]; return [f("1 BOX"), f("1/3 6인치 1.12 kg"), f("2 kg + 2 kg + 2 kg"), f("0.1 PK")].map((x) => x.q.map((a) => a.c + "|" + a.v + "|" + a.u).join("+") + (x.why ? "!" : "")); }); /* 12/31 KM 재고표 두 번째·세 번째 */
  ok(JSON.stringify(r) === JSON.stringify(["|1|BOX", "36|1.12|kg", "|2|kg+|2|kg+|2|kg", "|0.1|PK"]), "사진: 박스 · 칸 제목 팬 · 2kg 3개 · 0.1P " + JSON.stringify(r)); }
{ await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(400); /* 12/31 KM "PC는 PC화면처럼" */
  const r = await p.evaluate(() => { const d = document.getElementById("dock").getBoundingClientRect(), v = document.getElementById("v-inv").getBoundingClientRect(); return { dw: d.width, dh: d.height, l: v.left, w: v.width, o: document.documentElement.scrollWidth - innerWidth }; });
  ok(r.dw === 200 && r.dh === 900 && r.l >= r.dw && r.w > 1000 && r.o <= 0, "PC 화면(1440px): 메뉴는 왼쪽 · 본문은 넓게 · 넘침 없음 " + JSON.stringify(r)); }
ok(!errs.length, "화면 오류 없음 " + errs.join(" / "));
console.log(`인벤토리 시험 통과 ${pass} · 실패 ${fail}`);
await b.close();
process.exit(fail ? 1 : 0);
