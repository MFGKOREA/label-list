// 클로드 채팅 화면 시험 (12/10 KM "메모카드를 사이드채팅으로 · 앱 안 실시간 AI"): 가짜 시트(Code.gs) + 가짜 Claude API + 앱 화면(390px)
//  메모 카드 [클로드에게 물어보기] → 오른쪽 채팅창 · 보내면 "생각 중" → 답 · 시트 boardChat 저장 · 앱 자료(오늘 발주 칸·메모) 같이 감 · 키 없을 때 안내 · 닫기 · 새 대화
// 사용: node order-src/test/gw/e2e-chat.mjs [--shot 폴더]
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
const TODAY = kst();
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "통과 " : "실패 ") + m + (c || x === undefined ? "" : " :: " + x)); if (!c) fails++; };
const b = await chromium.launch({ executablePath: fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined, args: ["--no-sandbox"] });

const gas = load(REPO + "/apps-script/order/Code.gs"), posts = [], apiBodies = [];
const post = (key, value) => gas.post({ action: "set", key, value });
post("btnLock", { salt: "s", hash: "h" });
post("master.order", { rows: [{ name: "부채살", code: "C1", vendor: "온세물류", unit: "PK" }, { name: "미니양배추", code: "C2", vendor: "새싹농산", unit: "PK" }] });
post("vendorCfg", { "새싹농산": { off: [kst(1)], note: "구매팀 휴무 공지: 시장 휴무" } });
post("input." + TODAY, { "부채살": { s: 2, o: 3, r: 3 }, "미니양배추": { s: 1, o: 4, r: 7 } });
gas.props.CLAUDE_KEY = "sk-test";
gas.ctx.__fetch = (u, o) => { const body = JSON.parse(o.payload); apiBodies.push(body); return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ model: body.model, stop_reason: "end_turn", content: [{ type: "text", text: "**미니양배추** 3팩 더 필요해요\n- 추천 7 · 발주 4" }] }) }; };

const ctx = await b.newContext({ timezoneId: "Asia/Seoul", viewport: { width: 390, height: 844 }, colorScheme: "light" });
await ctx.route("https://script.google.com/**", async (r) => {
  const q = r.request(), u = new URL(q.url());
  if (q.method() === "GET") return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(await gas.getAsync(Object.fromEntries(u.searchParams))) });
  let body = {}; try { body = JSON.parse(q.postData() || "{}"); } catch {}
  posts.push(body);
  if (body.action === "chat") await sleep(900); // 클로드가 생각하는 시간
  return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(gas.post(body)) });
});
await ctx.route("https://app.test/**", (r) => r.fulfill({ status: 404, body: "" }));
await ctx.route("https://app.test/order.html", (r) => r.fulfill({ path: REPO + "/order.html", contentType: "text/html" }));
// 아이폰 키보드 흉내: visualViewport 를 바꿀 수 있는 가짜로 (__vvH 높이 · __vvT 위로 밀린 만큼)
await ctx.addInitScript(() => { const v = new EventTarget(); Object.defineProperties(v, { height: { get: () => window.__vvH ?? innerHeight }, width: { get: () => innerWidth }, offsetTop: { get: () => window.__vvT ?? 0 }, offsetLeft: { get: () => 0 }, scale: { get: () => 1 } }); Object.defineProperty(window, "visualViewport", { value: v, configurable: true }); window.__kb = (h, t) => { window.__vvH = h; window.__vvT = t; v.dispatchEvent(new Event("resize")); }; });
const pg = await ctx.newPage(), errs = [];
pg.on("pageerror", (e) => errs.push(e.message));
pg.on("dialog", (d) => d.accept());
await pg.goto("https://app.test/order.html");
await pg.waitForSelector("#memoAsk", { timeout: 20000 });
ok(/쿠리에게 물어보기/.test(await pg.textContent("#memoAsk")), "메모 카드에 [쿠리에게 물어보기]");
if (SHOT) await (await pg.$("#memoCard")).screenshot({ path: SHOT + "/memo-card.png" });
await pg.click("#memoAsk"); await sleep(400);
const st = await pg.evaluate(() => { const d = document.getElementById("chatDlg"), r = d.getBoundingClientRect(); return { open: d.open, on: d.classList.contains("on"), x: Math.round(r.left), w: Math.round(r.width), sug: document.querySelectorAll(".chat-sug button").length, sw: document.documentElement.scrollWidth }; });
ok(st.open && st.on && st.x === 0 && st.w === 390 && st.sug === 3, "채팅창이 열림 (폰 너비 꽉 · 예시 질문 3개)", JSON.stringify(st));
if (SHOT) await pg.screenshot({ path: SHOT + "/chat-empty.png" });
await pg.fill("#chatIn", "월요일까지 모자랄 품목?");
await pg.click("#chatGo"); await sleep(250);
ok(await pg.isVisible(".chat-m.wait") && (await pg.textContent(".chat-m.u")) === "월요일까지 모자랄 품목?" && await pg.isDisabled("#chatGo"), "보내면 내 말 + '생각 중' · 보내기 버튼 잠김");
await pg.waitForSelector(".chat-m.a:not(.wait)", { timeout: 8000 });
const ans = await pg.innerHTML(".chat-m.a:not(.wait)");
ok(/<b>미니양배추<\/b> 3팩 더 필요해요/.test(ans) && !(await pg.isVisible(".chat-m.wait")), "답이 뜸 (**굵게** → 굵은 글씨)", ans);
const cp = posts.find((p) => p.action === "chat") || {};
// 12/31 고침: 12/10 뒤로 앱이 보내는 품목 줄 모양이 바뀌고(이름(단위) 보관 | 재고 | 추천 · 넣음), 업체 휴무는 서버가 시트에서 직접 붙임 → 글자 모양이 아니라 들어 있는 내용으로 봄
const itemLine = (t) => String(t || "").split("\n").find((l) => /^미니양배추/.test(l) && /재고 1(?!\d)/.test(l)) || "", sys = (apiBodies[0] || {}).system || "", full = (l) => /추천 7(?!\d)/.test(l) && /(넣음|넣은 발주) 4(?!\d)/.test(l);
ok(cp.text === "월요일까지 모자랄 품목?" && full(itemLine(cp.ctx)) && /<새싹농산>/.test(cp.ctx) && cp.ctx.includes(TODAY), "앱 자료(오늘 날짜 · 업체 · 품목마다 재고·추천·넣은 발주)를 같이 보냄", itemLine(cp.ctx) || (cp.ctx || "").slice(0, 400));
ok(apiBodies.length === 1 && full(itemLine(sys)) && sys.includes("[매장 자료"), "서버가 앱 자료를 클로드에게 넘김", itemLine(sys));
ok(sys.split("\n").some((l) => /새싹농산/.test(l) && /휴무|발주 없/.test(l)), "내일 업체가 쉬는 것도 클로드에게 감", (sys.match(/[^\n]*새싹농산[^\n]*/g) || []).join(" | ").slice(0, 300));
const bc = gas.get({ api: "1", keys: "boardChat" }).data.boardChat;
ok(bc && bc.msgs.length === 2 && bc.msgs[0].t === "월요일까지 모자랄 품목?", "시트 boardChat에 질문·답 저장");
if (SHOT) await pg.screenshot({ path: SHOT + "/chat-answer.png" });
await pg.click("#chatX"); await sleep(400);
ok(!(await pg.evaluate(() => document.getElementById("chatDlg").open)), "[×]로 닫힘");
ok(/미니양배추 3팩 더 필요해요/.test(await pg.textContent("#memoAsk small")), "메모 카드에 마지막 답 한 줄");
// 키 없을 때
delete gas.props.CLAUDE_KEY;
await pg.click("#memoAsk"); await sleep(300);
await pg.fill("#chatIn", "파프리카는?"); await pg.press("#chatIn", "Enter").catch(() => {}); await pg.click("#chatGo").catch(() => {});
await pg.waitForSelector(".chat-m.err", { timeout: 8000 });
ok(/CLAUDE_KEY/.test(await pg.textContent(".chat-m.err")) && (await pg.inputValue("#chatIn")) === "파프리카는?", "키 없으면 안내 · 적은 질문은 입력칸에 남김");
ok(gas.get({ api: "1", keys: "boardChat" }).data.boardChat.msgs.length === 2, "실패한 질문은 대화에 안 남음");
await pg.keyboard.press("Escape"); await sleep(400);
ok(!(await pg.evaluate(() => document.getElementById("chatDlg").open)), "Esc로 닫힘");
// 다크 모드 · 새 대화
await pg.emulateMedia({ colorScheme: "dark" });
await pg.click("#memoAsk"); await sleep(400);
if (SHOT) await pg.screenshot({ path: SHOT + "/chat-dark.png" });
await pg.click("#chatNew"); await sleep(600);
ok(gas.get({ api: "1", keys: "boardChat" }).data.boardChat.msgs.length === 0 && await pg.isVisible(".chat-empty"), "[새 대화] → 모든 폰에서 대화 지움");
// 키보드 (12/10 KM 아이폰 "채팅 누르면 창이 짤린다")
await pg.evaluate(() => window.__kb(844 - 336, 300)); await sleep(150);
const kb = await pg.evaluate(() => { const d = document.getElementById("chatDlg").getBoundingClientRect(), h = document.querySelector(".chat-h").getBoundingClientRect(), f = document.getElementById("chatF").getBoundingClientRect(); return { top: Math.round(d.top), bot: Math.round(d.bottom), ht: Math.round(h.top), fb: Math.round(f.bottom), kb: document.getElementById("chatDlg").classList.contains("kb") }; });
ok(kb.top === 300 && kb.bot === 808 && kb.ht === 300 && kb.fb === 808 && kb.kb, "키보드가 뜨면 창이 보이는 칸에 맞음 (머리 안 잘림 · 입력칸 바로 위가 키보드)", JSON.stringify(kb));
if (SHOT) await pg.screenshot({ path: SHOT + "/chat-kb.png" });
await pg.evaluate(() => window.__kb(844, 0)); await sleep(150);
const kb2 = await pg.evaluate(() => { const d = document.getElementById("chatDlg").getBoundingClientRect(); return [Math.round(d.top), Math.round(d.height), document.getElementById("chatDlg").classList.contains("kb")]; });
ok(kb2[0] === 0 && kb2[1] === 844 && !kb2[2], "키보드 내리면 다시 꽉 찬 창", JSON.stringify(kb2));
// 사진 붙이기 (12/10 KM "사진첨부도 가능하게")
gas.props.CLAUDE_KEY = "sk-test"; await pg.emulateMedia({ colorScheme: "light" });
const png = await pg.evaluate(() => { const c = document.createElement("canvas"); c.width = 2400; c.height = 1200; const x = c.getContext("2d"); x.fillStyle = "#c33"; x.fillRect(0, 0, 2400, 1200); x.fillStyle = "#fff"; x.font = "200px sans-serif"; x.fillText("부라타 8", 200, 700); return c.toDataURL("image/png").split(",")[1]; });
await pg.fill("#chatIn", "");
ok(await pg.isVisible("#chatAtt"), "사진 버튼(카메라)이 보임");
await pg.setInputFiles("#chatFile", { name: "a.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
await pg.waitForSelector("#chatPics .chat-pic img", { timeout: 5000 });
ok((await pg.$$("#chatPics .chat-pic")).length === 1, "붙인 사진 미리보기 1장");
if (SHOT) await pg.screenshot({ path: SHOT + "/chat-photo-pending.png" });
await pg.click("#chatGo"); await sleep(250);
await pg.waitForSelector(".chat-m.a:not(.wait)", { timeout: 8000 });
const pp = posts.filter((p) => p.action === "chat").pop() || {};
const im = (pp.imgs || [])[0] || {};
const dim = im.d ? await pg.evaluate((d) => new Promise((r) => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.src = "data:image/jpeg;base64," + d; }), im.d) : [];
ok(pp.imgs && pp.imgs.length === 1 && im.t === "image/jpeg" && dim[0] === 1568 && dim[1] === 784 && pp.text === "이 사진 보고 알려 줘", "글 없이 보내면 기본 질문 + 사진 1장(긴 변 1568로 줄임, JPEG)", JSON.stringify({ n: (pp.imgs || []).length, t: im.t, dim, text: pp.text }));
const lb = apiBodies[apiBodies.length - 1], lu = lb.messages[lb.messages.length - 1];
ok(Array.isArray(lu.content) && lu.content[0].type === "image" && lu.content[0].source.media_type === "image/jpeg", "서버가 클로드에게 사진 블록으로 넘김");
ok(await pg.isVisible(".chat-m.u .chat-ims img") && await pg.isHidden("#chatPics"), "보낸 말풍선에 사진 미리보기 · 붙인 줄은 비워짐");
const sv = gas.get({ api: "1", keys: "boardChat" }).data.boardChat.msgs;
ok(sv[0].img === 1 && !JSON.stringify(sv).includes(im.d.slice(0, 40)), "시트에는 '사진 1장'만 · 사진 자체는 저장 안 함");
if (SHOT) await pg.screenshot({ path: SHOT + "/chat-photo.png" });
await pg.setInputFiles("#chatFile", [1, 2, 3, 4].map((k) => ({ name: k + ".png", mimeType: "image/png", buffer: Buffer.from(png, "base64") })));
await sleep(1500);
ok((await pg.$$("#chatPics .chat-pic")).length === 3, "한 번에 최대 3장");
await pg.click("#chatPics .chat-pic button"); await sleep(150);
ok((await pg.$$("#chatPics .chat-pic")).length === 2, "[×]로 한 장 빼기");
// 12/10 피클 ↔ 쿠리: 피클이 물은 말풍선에 '피클' 표시 · 쿠리가 피클에게 보낸 답에 '피클에게 보냄'
gas.post({ action: "set", key: "boardChat", value: { msgs: [{ r: "u", t: "오늘 매출 어때?", at: Date.now() - 60e3, src: "pickle" }, { r: "a", t: "결론: 시험 답", at: Date.now() - 50e3 }, { r: "u", t: "피클한테 전해 줘", at: Date.now() - 40e3 }, { r: "a", t: "보냈어요", at: Date.now() - 30e3, pk: 1 }], at: Date.now() } });
await pg.keyboard.press("Escape"); await sleep(300);
await pg.reload(); await pg.waitForSelector("#memoAsk", { timeout: 20000 }); await sleep(600);
await pg.click("#memoAsk"); await sleep(500);
const pk = await pg.evaluate(() => ({ src: [...document.querySelectorAll(".chat-m.u.pk .chat-src")].map((x) => x.textContent), u: document.querySelectorAll(".chat-m.u:not(.pk)").length, sent: [...document.querySelectorAll(".chat-m.a .chat-pk")].map((x) => x.textContent) }));
ok(pk.src.join() === "피클" && pk.u === 1 && pk.sent.join() === "피클에게 보냄", "피클 질문 말풍선 '피클' · 보낸 답 '피클에게 보냄'", JSON.stringify(pk));
if (SHOT) await pg.screenshot({ path: SHOT + "/chat-pickle.png" });
ok(await pg.evaluate(() => document.documentElement.scrollWidth <= 390), "가로로 넘치지 않음");
ok(!errs.length, "화면 오류 없음", errs.join(" | "));
await b.close();
console.log(fails ? `실패 ${fails}개` : "모두 통과");
process.exitCode = fails ? 1 : 0;
