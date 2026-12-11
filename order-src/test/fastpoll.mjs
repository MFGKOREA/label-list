// GW 전송 뒤 폰이 결과를 기다리는 방식 (12/11 KM "발주 전송속도 엄청나게")
//  새 서버(BUILD 2026-12-11~ · status에 sig): 상태 확인을 한 번 걸어 두고(wait·sig) 바뀌면 바로 받음 · 누를 때 PC가 읽을 칸을 미리 올려 둠(warm)
//  옛 서버(sig 없음): 예전처럼 1초마다 물어봄
// 가짜 시트(이 파일 안) — 실제 시트에 안 씀. 사용: node order-src/test/fastpoll.mjs <kv.json>   (kv.json은 매장 자료라 저장소에 넣지 않음)
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
const html = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../order.html");
if (!process.argv[2]) { console.log("사용: node fastpoll.mjs <kv.json>"); process.exit(2); }
const base = JSON.parse(fs.readFileSync(process.argv[2], "utf8")).data;
let pass = 0, fail = 0; const ok = (c, m) => { console.log((c ? "통과 " : "실패 ") + m); if (c) pass++; else fail++; };
const DAY = "2026-12-11", KEY = "input." + DAY, T0 = new Date(DAY + "T15:00:00+09:00").getTime();
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
const merge_ = (cur, patch) => { const out = isObj(cur) ? { ...cur } : {}; Object.keys(patch || {}).forEach((k) => { if (k === "_at") return; const v = patch[k]; if (v === null) delete out[k]; else if (isObj(v) && isObj(out[k])) out[k] = merge_(out[k], v); else out[k] = v; }); return out; };
const b = await chromium.launch({ executablePath: fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined });

// 가짜 서버 하나 (fresh: 새 서버처럼 sig·build·기다렸다 답하기)
function server(fresh) {
  const store = JSON.parse(JSON.stringify(base)); let ver = 1;
  delete store[KEY]; delete store.misPush; delete store.salesPush; delete store.misWarm;
  store.misAgent = { at: T0, mode: "ondemand", ver: "1.19.2", auto: true };
  const log = [], waiters = [], hold = { on: false, go: [] }; /* hold.on: 오늘 발주(input) 저장 요청에 답을 안 줌 (신호가 약한 곳) */
  const st = () => ({ full: 1, misPush: store.misPush || null, salesPush: store.salesPush || null, misAgent: store.misAgent });
  const sigOf = () => "s" + JSON.stringify(st()).length + "." + ver;
  const answer = () => JSON.stringify(fresh ? { ok: true, status: st(), sig: sigOf(), ver: String(ver), build: "2026-12-11a" } : { ok: true, status: st(), ver: String(ver) });
  const bump = () => { ver++; waiters.splice(0).forEach((w) => w()); };
  const wire = (p) => p.route("https://script.google.com/**", async (r) => {
    const q = r.request(), json = (body) => r.fulfill({ status: 200, contentType: "application/json", body });
    if (q.method() === "GET") {
      const u = new URL(q.url()), g = (k) => u.searchParams.get(k);
      if (g("ver")) return json(JSON.stringify({ ok: true, ver: String(ver) }));
      if (g("status")) {
        const e = { t: "status", wait: g("wait"), sig: g("sig"), at: Date.now(), held: false }; log.push(e);
        if (fresh && g("wait") && g("sig") === sigOf()) { e.held = true; await Promise.race([new Promise((res) => waiters.push(res)), new Promise((res) => setTimeout(res, 20000))]); e.doneAt = Date.now(); }
        return json(answer());
      }
      if (g("keys")) { log.push({ t: "keys", warm: g("warm"), keys: g("keys") }); return json(JSON.stringify(g("warm") && fresh ? { ok: true, warm: 1, ver: String(ver) } : { ok: true, data: {}, ver: String(ver), part: 1 })); }
      log.push({ t: "full" });
      return json(JSON.stringify({ ok: true, data: store, ver: String(ver) }));
    }
    const body = JSON.parse(q.postData() || "{}");
    if (hold.on && body.key === KEY) { log.push({ t: "held-post", key: body.key }); await new Promise((res) => hold.go.push(res)); }
    if (body.action === "merge") store[body.key] = merge_(store[body.key], body.patch); else if (body.action === "set") store[body.key] = body.value; else if (body.action === "append") (store[body.key] = Array.isArray(store[body.key]) ? store[body.key] : []).push(body.item);
    log.push({ t: "post", action: body.action, key: body.key }); bump();
    return json(JSON.stringify({ ok: true, data: { [body.key]: store[body.key] } }));
  });
  // PC가 적는 것처럼 (시트 값이 바뀜 → 걸어 둔 확인이 풀림)
  const pc = (patch) => { store.misPush = merge_(store.misPush, patch); bump(); };
  return { store, log, wire, pc, hold, n: (t, f) => log.filter((e) => e.t === t && (!f || f(e))).length };
}
async function open(S) {
  const ctx = await b.newContext({ timezoneId: "Asia/Seoul", viewport: { width: 390, height: 844 } });
  await ctx.clock.install({ time: new Date(T0) });
  const hash = (S.store.btnLock || {}).hash || "";
  await ctx.addInitScript((h) => { try { if (h) localStorage.setItem("order-calc-pin", h); } catch {} }, hash);
  const p = await ctx.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message)); p.on("dialog", (d) => d.accept("1234")); await S.wire(p);
  await p.goto("file://" + html);
  await p.waitForFunction(() => window.__orderCalc && window.__orderCalc.model().items.length, null, { timeout: 60000 });
  await p.evaluate(() => { const d = document.querySelector("#a2hsDlg"); if (d && d.open) d.close(); }); await p.waitForTimeout(300);
  return p;
}
const tick = async (p, ms) => { await p.clock.runFor(ms); await p.waitForTimeout(250); };
const barText = (p) => p.evaluate(() => (document.querySelector("#misBar") || {}).innerText || "");
// 발주 수량 하나 넣고 [GW 전송] → 확인 창 둘을 지나 보냄
async function send(p, S) {
  const k = await p.evaluate(() => { const m = window.__orderCalc.db(), codes = new Set([...((m["master.foh"] || {}).rows || []), ...((m["master.order"] || {}).rows || [])].filter((r) => r.code).map((r) => r.name));
    const c = [...document.querySelectorAll("#orderList .cell[data-key]")].find((c) => codes.has(c.dataset.key) && c.querySelector('input[aria-label*="발주수량"]')); return c ? c.dataset.key : null; });
  if (!k) return false;
  await p.evaluate((k) => { const i = document.querySelector(`#orderList .cell[data-key="${CSS.escape(k)}"] input[aria-label*="발주수량"]`); i.value = "2"; i.dispatchEvent(new Event("input", { bubbles: true })); i.dispatchEvent(new Event("change", { bubbles: true })); }, k);
  await tick(p, 1500);
  const can = await p.evaluate(() => { const g = document.querySelector("#misGo"); return !!g && !g.disabled; });
  if (!can) return false;
  await p.evaluate(() => document.querySelector("#misGo").click()); await p.waitForTimeout(300);
  S.warmAtTap = S.n("keys", (e) => e.warm === "1");
  S.postsAtTap = S.n("post", (e) => e.key === "misPush");
  for (let i = 0; i < 3; i++) { // 업체 없음·평소와 다름 창(있으면) → 발주 확인 창
    const which = await p.evaluate(() => { const a = document.querySelector("#misGapDlg"), c = document.querySelector("#misDlg"); return a && a.open ? "gap" : c && c.open ? "ok" : ""; });
    if (which === "gap") await p.evaluate(() => document.querySelector("#misGapDlg .mw-skip").click());
    else if (which === "ok") { await p.evaluate(() => document.querySelector("#misDlg .md-ok").click()); break; }
    await p.waitForTimeout(300);
  }
  for (let i = 0; i < 40 && !S.n("post", (e) => e.key === "misPush"); i++) await tick(p, 250);
  return !!S.store.misPush && S.store.misPush.status === "pending";
}

// ---- 1. 새 서버 ----
{
  const S = server(true), p = await open(S);
  const sent = await send(p, S);
  ok(sent, "발주 수량을 넣고 [GW 전송] → 시트에 기다리는 전송이 적힘");
  const warm = S.log.find((e) => e.t === "keys" && e.warm === "1");
  ok(S.warmAtTap === 1 && S.postsAtTap === 0 && warm && [KEY, "master.foh", "master.order", "misKnown"].every((k) => warm.keys.split(",").includes(k)), "버튼을 누른 순간(확인 창 전) PC가 읽을 칸을 미리 올림 (warm=1 · 한 번 · 전송 쓰기보다 먼저)");
  await tick(p, 3000);
  const held = () => S.log.filter((e) => e.t === "status" && e.held && !e.doneAt);
  ok(S.n("status", (e) => !e.wait) >= 1 && held().length === 1, `처음 한 번은 그냥 묻고, 그다음은 걸어 둠 (그냥 ${S.n("status", (e) => !e.wait)}번 · 걸린 것 ${held().length}개)`);
  const n0 = S.n("status"); await tick(p, 5000);
  ok(S.n("status") === n0 && held().length === 1, `걸어 둔 동안은 더 묻지 않음 (5초 동안 ${S.n("status") - n0}번)`);
  // PC가 맡음 + 단계 글 → 바로 화면에
  let t = Date.now(); S.pc({ status: "running", by: "pc1", startAt: T0 + 9000, prog: "온세물류 넣는 중 3/7", progAt: T0 + 9000 });
  await p.waitForFunction(() => /온세물류 넣는 중/.test((document.querySelector("#misBar") || {}).innerText || ""), null, { timeout: 5000 }).catch(() => {});
  const dt1 = Date.now() - t;
  ok(/온세물류 넣는 중/.test(await barText(p)) && dt1 < 1500, `PC가 적은 단계 글이 바로 보임 (${dt1}ms · 1초 기다림 없이)`);
  await tick(p, 1200);
  ok(held().length === 1, "받은 뒤 다시 걸어 둠");
  const full0 = S.n("full");
  t = Date.now(); S.pc({ status: "done", doneAt: T0 + 14000, text: "저장 완료 (시험)", saved: 1, total: 1 });
  await p.waitForFunction(() => /저장 완료/.test((document.querySelector("#misBar") || {}).innerText || ""), null, { timeout: 5000 }).catch(() => {});
  const dt2 = Date.now() - t;
  ok(/저장 완료/.test(await barText(p)) && dt2 < 1500, `결과가 바로 보임 (${dt2}ms)`);
  await tick(p, 1500);
  ok(S.n("full") === full0 + 1, `끝났을 때 전체를 한 번만 받음 (${S.n("full") - full0}번)`);
  const n1 = S.n("status"); await tick(p, 6000);
  ok(S.n("status") === n1 && held().length === 0, `끝난 뒤에는 상태를 더 안 물음 (${S.n("status") - n1}번)`);
  ok(!p.errs.length, "화면 오류 없음" + (p.errs.length ? " · " + p.errs[0] : ""));
  await p.context().close();
}
// ---- 2. 옛 서버: 예전처럼 1초마다 ----
{
  const S = server(false), p = await open(S);
  const sent = await send(p, S);
  ok(sent, "(옛 서버) [GW 전송] → 기다리는 전송이 적힘");
  const n0 = S.n("status"); await tick(p, 5000);
  const n = S.n("status") - n0;
  ok(n >= 3 && S.n("status", (e) => e.wait) === 0, `(옛 서버) 1초마다 물음 · wait 안 붙임 (5초 동안 ${n}번)`);
  S.pc({ status: "done", doneAt: T0 + 14000, text: "저장 완료 (시험)", saved: 1, total: 1 });
  await tick(p, 2500);
  ok(/저장 완료/.test(await barText(p)), "(옛 서버) 결과가 보임");
  ok(!p.errs.length, "(옛 서버) 화면 오류 없음" + (p.errs.length ? " · " + p.errs[0] : ""));
  await p.context().close();
}
// ---- 3. 발주 수량 저장이 아직 안 끝났으면 전송을 적지 않음 (PC가 옛 수량을 읽어 MIS에 넣지 않게) ----
{
  const S = server(true), p = await open(S);
  S.hold.on = true;
  const sent = await send(p, S);
  const toast = await p.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => !e.children.length && /저장하는 중/.test(e.textContent || "")).map((e) => e.textContent).join(" | "));
  ok(!sent && S.n("held-post") >= 1 && S.n("post", (e) => e.key === "misPush") === 0, `수량 저장이 8초 넘게 안 끝나면 전송(misPush)을 안 적음 (적은 횟수 ${S.n("post", (e) => e.key === "misPush")})`);
  ok(/저장하는 중/.test(toast), "‘아직 저장하는 중 · 다시 눌러 주세요’ 안내가 뜸" + (toast ? "" : " (안내 글 못 찾음)"));
  ok(await p.evaluate(() => { const g = document.querySelector("#misGo"); return !!g && !g.disabled; }), "버튼이 다시 눌림 (잠긴 채 남지 않음)");
  S.hold.on = false; S.hold.go.splice(0).forEach((f) => f()); await tick(p, 3000);
  ok(!!S.store[KEY], "신호가 돌아오면 수량이 시트에 감");
  await p.evaluate(() => document.querySelector("#misGo").click()); await p.waitForTimeout(300);
  for (let i = 0; i < 3; i++) {
    const which = await p.evaluate(() => { const a = document.querySelector("#misGapDlg"), c = document.querySelector("#misDlg"); return a && a.open ? "gap" : c && c.open ? "ok" : ""; });
    if (which === "gap") await p.evaluate(() => document.querySelector("#misGapDlg .mw-skip").click());
    else if (which === "ok") { await p.evaluate(() => document.querySelector("#misDlg .md-ok").click()); break; }
    await p.waitForTimeout(300);
  }
  for (let i = 0; i < 40 && !S.n("post", (e) => e.key === "misPush"); i++) await tick(p, 250);
  ok(!!S.store.misPush && S.store.misPush.status === "pending", "다시 누르면 전송이 적힘");
  ok(!p.errs.length, "화면 오류 없음" + (p.errs.length ? " · " + p.errs[0] : ""));
  await p.context().close();
}
await b.close();
console.log(fail ? `실패 ${fail}개 (통과 ${pass})` : `모두 통과 (${pass}개)`);
process.exit(fail ? 1 : 0);
