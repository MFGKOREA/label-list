// 신호 없는 곳(워크인 프리저)에서 넣은 값이 안 날아가는지 (12/11 KM "워크인 왔다갔다하면 입력했는데 나와서 보면 날아간 경우가 있어")
// 가짜 시트 = Apps Script merge_와 같은 규칙. 연결 끊김·늦은 응답·저장 공간 꽉 참을 흉내 냄. 실제 시트에 안 씀
// 사용: node order-src/test/offline.mjs <kv.json>
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
const html = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../order.html");
if (!process.argv[2]) { console.log("사용: node offline.mjs <kv.json>"); process.exit(2); }
const store = JSON.parse(fs.readFileSync(process.argv[2], "utf8")).data; let ver = 1;
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
function merge_(cur, patch) { const out = isObj(cur) ? { ...cur } : {}, atCur = isObj(out._at) ? { ...out._at } : {}, atNew = isObj(patch && patch._at) ? patch._at : null;
  Object.keys(patch || {}).forEach((k) => { if (k === "_at") return; const v = patch[k]; if (atNew && atNew[k] != null && atCur[k] != null && atNew[k] < atCur[k]) return; if (v === null) delete out[k]; else if (isObj(v) && isObj(out[k])) out[k] = merge_(out[k], v); else out[k] = v; if (atNew && atNew[k] != null) atCur[k] = atNew[k]; });
  if (Object.keys(atCur).length) out._at = atCur; else delete out._at; return out; }
let pass = 0, fail = 0; const ok = (c, m) => { console.log((c ? "통과 " : "실패 ") + m); if (c) pass++; else fail++; };
const b = await chromium.launch({ executablePath: fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined });
const DAY = "2026-12-11", KEY = "input." + DAY; delete store[KEY]; if (Array.isArray(store.onhand)) store.onhand = store.onhand.filter((l) => !(l && String(l.t).startsWith(DAY))); /* 뒤에 받은 사본에는 그날 매장이 정말 적은 재고 기록이 있어 '한 줄씩'이 헛실패였음 */
// net: 연결 상태. postPlan: 다음 저장 요청들을 차례로 어떻게 다룰지({ hold: 약속, fail: true }) — 없으면 net 대로. holdFull: 다음 전체 받기 응답을 붙잡음(받은 순간의 옛 자료로)
const net = { up: true, postPlan: [], holdFull: null, posts: 0 };
const apply = (body) => { if (body.action === "merge") store[body.key] = merge_(store[body.key], body.patch); else if (body.action === "set") store[body.key] = body.value; else if (body.action === "append") (store[body.key] = Array.isArray(store[body.key]) ? store[body.key] : []).push(body.item); ver++; return JSON.stringify({ ok: true, data: { [body.key]: store[body.key] } }); };
const wire = async (p) => p.route("https://script.google.com/**", async (r) => {
  const q = r.request();
  if (q.method() === "GET") {
    if (!net.up) return r.abort("internetdisconnected");
    const u = new URL(q.url());
    if (u.searchParams.get("ver") || u.searchParams.get("status")) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, ver: String(ver) }) });
    const snap = JSON.stringify({ ok: true, data: store, ver: String(ver) }); // 서버가 읽은 순간의 자료
    if (net.holdFull) { const h = net.holdFull; net.holdFull = null; h.got(); await h.wait; }
    return r.fulfill({ status: 200, contentType: "application/json", body: snap });
  }
  const body = JSON.parse(q.postData() || "{}"), plan = net.postPlan.shift(); net.posts++;
  if (plan) { if (plan.got) plan.got(); if (plan.hold) await plan.hold; if (plan.fail) return r.abort("internetdisconnected"); return r.fulfill({ status: 200, contentType: "application/json", body: apply(body) }); }
  if (!net.up) return r.abort("internetdisconnected");
  if (net.bad && body.key === net.bad) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: false, error: "거절" }) }); // 계속 거절되는 키
  return r.fulfill({ status: 200, contentType: "application/json", body: apply(body) });
});
// 다른 기기가 시트에 넣음 (칸마다 시각 도장, 실제 merge_와 같게)
const other = (k, row, at) => { store[KEY] = merge_(store[KEY], { [k]: { ...row, _at: Object.fromEntries(Object.keys(row).map((f) => [f, at])) } }); ver++; };
const gate = () => { let go, got; const wait = new Promise((r) => (go = r)), seen = new Promise((r) => (got = r)); return { wait, go, got, seen }; };
const open = async (init) => { const ctx = await b.newContext({ timezoneId: "Asia/Seoul", viewport: { width: 390, height: 844 } }); await ctx.clock.install({ time: new Date(DAY + "T15:00:00+09:00") }); if (init) await ctx.addInitScript(init);
  const p = await ctx.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message)); p.on("dialog", (d) => d.accept()); await wire(p);
  await p.goto("file://" + html); await ready(p); return p; };
const ready = async (p) => { await p.waitForFunction(() => window.__orderCalc && window.__orderCalc.model().items.length, null, { timeout: 60000 }); await p.evaluate(() => { const d = document.querySelector("#a2hsDlg"); if (d && d.open) d.close(); }); await p.waitForTimeout(300); };
const put = (p, k, v) => p.evaluate(([k, v]) => { const i = document.querySelector(`#orderList .cell[data-key="${CSS.escape(k)}"] input`); i.value = v; i.dispatchEvent(new Event("input", { bubbles: true })); i.dispatchEvent(new Event("change", { bubbles: true })); }, [k, v]);
const val = (p, k) => p.evaluate((k) => { const i = document.querySelector(`#orderList .cell[data-key="${CSS.escape(k)}"] input`); return i ? i.value : null; }, k);
const tick = async (p, ms) => { await p.clock.runFor(ms); await p.waitForTimeout(500); };
const srv = (k) => ((store[KEY] || {})[k] || {}).s;

const A = await open();
const keys = await A.evaluate(() => [...document.querySelectorAll("#orderList .cell[data-key]")].slice(0, 8).map((c) => c.dataset.key));
ok(keys.length >= 8, `발주 화면 품목 ${keys.length}개로 시험`);

// 1. 신호 없음 → 넣음 → 신호 돌아옴: 저절로 시트에 감
net.up = false; await put(A, keys[0], "3"); await tick(A, 1000);
ok(srv(keys[0]) === undefined && (await val(A, keys[0])) === "3", "신호 없을 때 넣은 값은 화면에 남고 시트엔 아직 없음");
net.up = true; await tick(A, 31000);
ok(srv(keys[0]) === "3", `신호가 돌아오면 저절로 시트에 감 (시트 ${srv(keys[0])})`);

// 2. 다시 보내는 중에 또 넣었는데 그 저장이 실패: 나중 값도 '보낼 것'으로 남아 결국 시트에 감
net.up = false; await put(A, keys[1], "5"); await tick(A, 1000);
{ const g1 = gate(); net.postPlan = [{ hold: g1.wait, got: g1.got }, { fail: true }]; net.up = true; // 첫 요청(다시 보내기)은 붙잡았다 성공, 그 사이 새로 넣은 값의 저장은 끊김
  await A.clock.runFor(31000); await Promise.race([g1.seen, new Promise((r) => setTimeout(r, 4000))]);
  await put(A, keys[2], "7"); await A.waitForTimeout(300); g1.go(); await A.waitForTimeout(500);
  net.postPlan = []; await tick(A, 31000); await tick(A, 31000); }
ok(srv(keys[1]) === "5" && srv(keys[2]) === "7", `다시 보내는 중에 넣은 값도 시트에 감 (시트 ${srv(keys[1])} · ${srv(keys[2])})`);
ok((await val(A, keys[2])) === "7", `그 값이 화면에서도 안 사라짐 (화면 ${await val(A, keys[2])})`);

// 3. 신호가 돌아오는 순간: 전체 받기가 먼저 떠나고(옛 자료) 그 사이 저장이 끝난 뒤 옛 자료가 늦게 도착 → 방금 보낸 값을 덮지 않음
net.up = false; await put(A, keys[3], "9"); await tick(A, 1000);
{ const g = gate(); net.holdFull = g; net.up = true;
  await A.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await Promise.race([g.seen, new Promise((r) => setTimeout(r, 4000))]); // 화면을 다시 켬 → 전체 받기 출발(옛 자료)
  const before = net.posts; await A.clock.runFor(31000); await A.waitForTimeout(600); // 그 사이 다시 보내기 성공
  ok(srv(keys[3]) === "9" && net.posts > before, `옛 자료가 오기 전에 저장은 끝남 (시트 ${srv(keys[3])})`);
  g.go(); await A.waitForTimeout(800); }
ok((await val(A, keys[3])) === "9", `늦게 온 옛 자료가 방금 보낸 값을 화면에서 지우지 않음 (화면 "${await val(A, keys[3])}")`);
await tick(A, 11000);
ok((await val(A, keys[3])) === "9" && srv(keys[3]) === "9", "다음 확인 뒤에도 그대로");

// 4. 신호 없는 채로 앱이 다시 켜짐(아이폰이 뒤에 있던 앱을 새로 여는 경우): 넣은 값이 남고 나중에 시트에 감
net.up = false; await put(A, keys[4], "2"); await tick(A, 1000);
await A.reload(); await ready(A);
ok((await val(A, keys[4])) === "2", `신호 없이 앱이 다시 켜져도 넣은 값이 남음 (화면 "${await val(A, keys[4])}")`);
net.up = true; await tick(A, 31000); await tick(A, 31000);
ok(srv(keys[4]) === "2", `그 값이 나중에 시트에 감 (시트 ${srv(keys[4])})`);
ok(!A.errs.length, "화면 오류 없음 " + A.errs.join(" / "));
await A.context().close();

// 5. 이 기기 저장 공간이 꽉 참(아이폰 사파리는 약 5MB): 큰 자료 사본을 못 써도 넣은 값은 남음
const LIMIT = Math.round(JSON.stringify(store).length * 0.8); // 지금 자료의 80%까지만 들어가는 기기
const B = await open(`(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { let n = String(k).length + String(v).length; for (let i = 0; i < this.length; i++) { const kk = this.key(i); if (kk !== k) n += kk.length + this.getItem(kk).length; } if (n > ${LIMIT}) throw new DOMException("quota", "QuotaExceededError"); return set.call(this, k, v); }; })()`);
net.up = true; await tick(B, 2000);
const cached = await B.evaluate(() => (localStorage.getItem("order-calc-db") || "").length);
ok(cached > 0 && cached <= LIMIT, `자료가 한도보다 커도 줄인 사본을 이 기기에 둠 (${cached.toLocaleString()}자 / 한도 ${LIMIT.toLocaleString()}자)`);
net.up = false; await put(B, keys[5], "4"); await put(B, keys[6], "6"); await tick(B, 1000);
await B.reload(); await ready(B);
ok((await val(B, keys[5])) === "4" && (await val(B, keys[6])) === "6", `저장 공간이 꽉 찬 기기에서 신호 없이 다시 켜져도 넣은 값이 남음 (화면 "${await val(B, keys[5])}" · "${await val(B, keys[6])}")`);
net.up = true; await tick(B, 31000); await tick(B, 31000);
ok(srv(keys[5]) === "4" && srv(keys[6]) === "6", `그 값이 나중에 시트에 감 (시트 ${srv(keys[5])} · ${srv(keys[6])})`);
ok(srv(keys[0]) === "3" && srv(keys[1]) === "5" && srv(keys[2]) === "7" && srv(keys[3]) === "9" && srv(keys[4]) === "2", "앞에서 넣은 값들도 시트에 그대로");
// 재고 기록(덧붙이기)도 품목마다 한 번씩만 시트에 감 (빠지거나 두 번 들어가지 않음)
{ const logs = (store.onhand || []).filter((l) => l && String(l.t).startsWith(DAY)), cnt = keys.slice(0, 7).map((k) => logs.filter((l) => l.k === k).length);
  ok(cnt.every((n) => n === 1), `재고 기록이 품목마다 한 줄씩 시트에 감 (${cnt.join("·")})`); }
const left = await B.evaluate(() => { const p = JSON.parse(localStorage.getItem("order-calc-pending") || "{}"); return Object.keys(p.set || {}).length + Object.keys(p.add || {}).length; });
ok(left === 0, `다 보낸 뒤 '보낼 것' 표시가 남지 않음 (${left})`);
ok(!B.errs.length, "화면 오류 없음 " + B.errs.join(" / "));
await B.context().close();

// 6. 신호 없는 곳에서 앱이 새로 켜진 뒤(첫 받기 전) 넣어도, 그 사이 다른 기기가 고친 칸을 이 기기 옛 사본으로 되돌리지 않음
const C = await open(); net.up = true; await tick(C, 2000);
other(keys[0], { s: "8" }, await C.evaluate(() => Date.now())); // 다른 기기가 품목0 재고를 3 → 8
net.up = false; await C.reload(); await ready(C);
await put(C, keys[7], "2"); await tick(C, 1000); net.up = true; await tick(C, 31000); await tick(C, 31000);
ok(srv(keys[7]) === "2" && srv(keys[0]) === "8", `새로 켠 직후 넣은 값은 가고(${srv(keys[7])}) 다른 기기가 고친 칸은 그대로(${srv(keys[0])}, 옛 값 3으로 안 돌아감)`);
ok((await val(C, keys[0])) === "8", `다른 기기 값이 이 화면에도 들어옴 (${await val(C, keys[0])})`);

// 7. 신호 없는 곳에서 넣은 옛 값이, 그 뒤에 다른 기기가 고친 같은 칸을 덮지 않음 (넣은 시각으로 견줌)
net.up = false; await put(C, keys[1], "1"); await tick(C, 300000);
other(keys[1], { s: "4" }, await C.evaluate(() => Date.now())); await tick(C, 300000);
net.up = true; await tick(C, 31000); await tick(C, 31000);
ok(srv(keys[1]) === "4", `같은 칸은 나중에 넣은 쪽이 남음 (시트 ${srv(keys[1])} · 이 기기가 5분 먼저 넣은 값 1)`);

// 8. 키 하나가 계속 거절돼도 나머지 입력은 감
net.up = false; await put(C, keys[2], "11"); await tick(C, 1000);
net.bad = "misWarm"; await C.evaluate(() => { const p = JSON.parse(localStorage.getItem("order-calc-pending")); p.set = { misWarm: 1, ...p.set }; localStorage.setItem("order-calc-pending", JSON.stringify(p)); });
await C.reload(); await ready(C); net.up = true; await tick(C, 31000); await tick(C, 31000);
ok(srv(keys[2]) === "11", `앞의 키가 계속 거절돼도 뒤의 재고 입력은 시트에 감 (${srv(keys[2])})`);
net.bad = null;

// 9. 답이 영영 안 오는 저장 요청은 30초 뒤 끊고 다시 보냄
{ net.postPlan = [{ hold: new Promise(() => {}) }]; await put(C, keys[3], "12"); await tick(C, 31000); await tick(C, 31000);
  ok(srv(keys[3]) === "12", `답 없는 요청이 있어도 다시 보내 시트에 감 (${srv(keys[3])})`); net.postPlan = []; }
ok(!C.errs.length, "화면 오류 없음 " + C.errs.join(" / "));
console.log(`신호 없는 곳 입력 시험 통과 ${pass} · 실패 ${fail}`);
await b.close(); process.exit(fail ? 1 : 0);
