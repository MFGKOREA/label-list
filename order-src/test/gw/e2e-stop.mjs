// [전송 취소] 화면 시험 (12/10 KM "발주전송 오류있으면 전송취소 버튼좀" · "보내는 중만 멈추기"): 틀은 e2e-loading.mjs (가짜 시트 Code.gs + 가짜 PC)
//  A) PC 꺼짐(기다림)에서 [전송 취소] → 시트 misPush error "⏹ …" · 화면 "⏹ 시각 전송 취소" · [GW 전송] 다시 눌림
//  B) PC가 넣는 중에 [전송 취소] → 시트 misPush cancel · 화면 "취소하는 중" → PC가 error "⏹ …"를 적으면 "⏹ 시각 전송 취소"
//  C) 끝난 전송(done)·기다리기 전(없음)에는 버튼이 없음
// 사용: node order-src/test/gw/e2e-stop.mjs [--shot 폴더]
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { load } from "../gas/sim.mjs";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, "../../..");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// 11/29: 일요일엔 앱이 발주를 안 받아 [GW 전송]이 숨음 → 시험은 일요일이면 시계를 하루 앞당겨 월요일로 (시험 쪽 날짜와 브라우저 Date를 같이 옮김)
const SHIFT = new Date(Date.now() + 9 * 3600e3).getUTCDay() === 0 ? 864e5 : 0;
const shiftDate = (s) => { if (!s) return; const D = Date; class F extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + s); } static now() { return D.now() + s; } } window.Date = F; };
if (SHIFT) { const n0 = Date.now; Date.now = () => n0() + SHIFT; } // 가짜 PC가 적는 시각(misAgent.at 등)도 같은 시계로
const kst = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const TODAY = kst();
let fails = 0;
const ok = (c, m) => { console.log((c ? "통과 " : "실패 ") + m); if (!c) fails++; };
const b = await chromium.launch({ executablePath: fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined, args: ["--no-sandbox"] });

// 한 번의 시험 세계: 가짜 시트 + 가짜 PC + 앱 화면
async function world(sc = {}) {
  const gas = load(REPO + "/apps-script/order/Code.gs"), posts = [];
  const post = (key, value) => gas.post({ action: "set", key, value });
  post("btnLock", { salt: "s", hash: "h" });
  post("master.order", { rows: [
    { name: "부채살", code: "C1", vendor: "온세물류", unit: "PK" },
    { name: "양상추", code: "C2", vendor: "새싹농산", unit: "PK" }] });
  post("input." + TODAY, { "부채살": { s: 2, o: 3 }, "양상추": { s: 1, o: 2 } });
  const ctx = await b.newContext({ timezoneId: "Asia/Seoul" });
  await ctx.addInitScript(shiftDate, SHIFT);
  await ctx.route("https://script.google.com/**", async (r) => {
    const q = r.request(), u = new URL(q.url());
    if (q.method() === "GET") return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(await gas.getAsync(Object.fromEntries(u.searchParams))) });
    let body = {}; try { body = JSON.parse(q.postData() || "{}"); } catch {}
    posts.push(body);
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(gas.post(body)) });
  });
  await ctx.route("https://app.test/**", (r) => r.fulfill({ status: 404, body: "" })); // 나중에 건 것이 먼저라 아래 order.html이 이김
  await ctx.route("https://app.test/order.html", (r) => r.fulfill({ path: REPO + "/order.html", contentType: "text/html" }));
  await ctx.addInitScript((o) => { window.__spTest = o.sp; }, { sp: sc.spTest || null });
  // 가짜 PC: 확장처럼 pending을 집어 가 running을 적고, 조금 뒤 done·error를 적음
  const P = { on: sc.pcOn !== false, beat: 0 }, seen = {};
  let stop = false;
  const pcLoop = (async () => {
    while (!stop) {
      await sleep(120);
      if (!P.on) continue;
      const now = Date.now();
      if (now - P.beat > 60e3) { P.beat = now; post("misAgent", { at: now, mode: "ondemand", ver: "1.7.3" }); }
      const d = gas.get({ api: "1" }).data || {};
      const mp = d.misPush || {};
      if (/pending|running/.test(mp.status || "")) {
        const j = seen["mis:" + mp.id] || (seen["mis:" + mp.id] = { at: now, st: "pending" });
        if (mp.status === "pending" && j.st === "pending" && now - j.at > (sc.pickup ?? 500)) {
          j.st = "running"; j.at = now;
          post("misPush", { ...mp, status: "running", startAt: now, by: "pc1" }); // 진짜 스크립트(mis-agent.js)처럼 맡은 창 이름을 적음 (12/31부터 서버는 이름 없는 '맡음'을 안 받음)
          post("misAgent", { at: now, mode: "ondemand", ver: "1.7.3", job: "mis", step: "경영정보 열기", stepAt: now });
        } else if (mp.status === "running" && j.st === "running" && now - j.at > (sc.misRun ?? 1200)) {
          j.st = "done";
          if (sc.misNever) continue; // 끝내 응답을 안 적는 PC (시간 초과 시험)
          if (sc.misError) gas.post({ action: "merge", key: "misPush", patch: { status: "error", doneAt: now, text: "MIS 로그인 화면이라 멈췄어요" }, if: { id: mp.id, by: "pc1" } });
          else post("misPush", { ...mp, status: "done", doneAt: now, saved: 2, total: 2 });
        }
      }
      const sp = d.salesPush || {};
      if (/pending|running/.test(sp.status || "")) {
        const k = "sales:" + sp.id, kind = sp.kind || "gross";
        const j = seen[k] || (seen[k] = { at: now, st: "pending", kind });
        if (sp.status === "pending" && j.st === "pending" && now - j.at > (sc.pickup ?? 500)) {
          j.st = "running"; j.at = now;
          post("salesPush", { ...sp, status: "running", startAt: now, cur: kind, prog: kind === "menu" ? "8/28일" : "" });
        } else if (sp.status === "running" && j.st === "running" && now - j.at > (sc.salesRun ?? 5000)) {
          j.st = "done";
          if (sc.salesNever) continue; // PC가 응답을 안 적음 → 앱 화면에서 시간 초과
          if (sc.salesError) post("salesPush", { ...sp, status: "error", doneAt: now, text: "MIS가 응답하지 않아 멈췄어요" });
          else post("salesPush", { ...sp, status: "done", doneAt: now, text: kind === "menu" ? "28일 저장" : "6일 저장" });
        }
      }
    }
  })();
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("dialog", (d) => d.accept().catch(() => {}));
  pg.on("pageerror", (e) => errs.push(e.message));
  await pg.goto("https://app.test/order.html");
  await pg.evaluate(() => localStorage.setItem("order-calc-pin", "h"));
  await pg.reload(); await sleep(900);
  const close = async () => { stop = true; await pcLoop.catch(() => {}); await ctx.close(); };
  return { gas, pg, posts, errs, close };
}

const bar = (pg, sel) => pg.evaluate((s) => {
  const e = document.querySelector(s + " .lbar"); if (!e) return null;
  const f = e.querySelector(".lb-fil"), t = e.querySelector(".lb-txt"), cs = getComputedStyle(e);
  return { live: e.dataset.live, text: (t ? t.textContent : "").trim(), anim: f ? getComputedStyle(f).animationName : "",
    opacity: +cs.opacity, h: Math.round(e.getBoundingClientRect().height), css: e.className, pct: e.getAttribute("aria-valuenow") };
}, sel);
const btn = (pg, id) => pg.evaluate((i) => { const b = document.getElementById(i); return b ? { disabled: b.disabled, label: b.textContent.trim() } : null; }, id);
const status = (pg, sel) => pg.evaluate((s) => (document.querySelector(s + " .mis-s")?.textContent || "").trim(), sel);
const until = async (fn, ms = 4000, step = 100) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await fn(); if (v) return v; await sleep(step); } return null; };
// 앱이 시트에 적은 요청(pending)의 id — set은 value, 다른 칸에 덧붙일 때는 merge patch로 갑니다
const pendIds = (w, key) => [...new Set(w.posts.filter((x) => x.key === key).map((x) => Object.assign({}, x.value || x.patch || {})).filter((v) => v.status === "pending").map((v) => v.id))];


const SHOT = process.argv.includes("--shot") ? process.argv[process.argv.indexOf("--shot") + 1] : "";
const shot = async (pg, name) => { if (!SHOT) return; const e = await pg.$("#misBar"); if (e) await e.screenshot({ path: path.join(SHOT, name + ".png") }); };
const send = async (pg) => {
  await until(async () => (await btn(pg, "misGo")) && !(await btn(pg, "misGo")).disabled);
  await pg.evaluate(() => document.getElementById("misGo").click());
  await until(async () => await pg.evaluate(() => !!document.getElementById("misDlg") && document.getElementById("misDlg").open));
  await pg.evaluate(() => document.querySelector("#misDlg .md-ok").click());
};
const mp = (w) => (w.gas.get({ api: "1" }).data || {}).misPush || {};
// ── A) PC 꺼짐 → 바로 취소
{
  const w = await world({ pcOn: false }), pg = w.pg;
  ok(!(await btn(pg, "misStop")), "A 보내기 전에는 [전송 취소] 없음");
  await send(pg);
  const sb = await until(() => btn(pg, "misStop"), 4000);
  ok(!!sb && !sb.disabled, "A PC 꺼짐(기다림)에서 [전송 취소]가 보임 (" + (await status(pg, "#misBar")) + ")");
  await shot(pg, "A1-wait");
  await pg.evaluate(() => document.getElementById("misStop").click());
  const done = await until(() => /^⏹/.test(mp(w).text || "") && mp(w).status === "error", 4000);
  ok(!!done, "A 시트 misPush = error · '⏹ 전송 취소함 · PC가 시작하기 전' (" + mp(w).status + " · " + String(mp(w).text || "").split("\n")[0] + ")");
  const s = await until(async () => { const x = await status(pg, "#misBar"); return /⏹ \d\d:\d\d 전송 취소/.test(x) ? x : null; }, 4000);
  ok(!!s, "A 화면 '" + (s || (await status(pg, "#misBar"))) + "'");
  const g = await until(async () => { const x = await btn(pg, "misGo"); return x && !x.disabled ? x : null; }, 4000);
  ok(!!g && !(await btn(pg, "misStop")), "A 취소 뒤 [GW 전송] 다시 눌림 · [전송 취소] 사라짐");
  await shot(pg, "A2-cancelled");
  ok(w.errs.length === 0, "A 화면 오류 없음 " + (w.errs.length ? JSON.stringify(w.errs.slice(0, 2)) : ""));
  await w.close();
}
// ── B) PC가 넣는 중 → cancel을 적고, PC가 끝내면 결과
{
  const w = await world({ misNever: true }), pg = w.pg;
  await send(pg);
  const run = await until(() => mp(w).status === "running", 5000);
  ok(!!run, "B PC가 맡음 (running)");
  await sleep(2500); // 폰이 running을 읽을 때까지 (그 전에 누르면 "시작 전 취소"로 error — 엇갈림은 mis-agent가 error도 멈춤으로 봄)
  const sb = await until(() => btn(pg, "misStop"), 4000);
  ok(!!sb, "B 넣는 중에 [전송 취소]가 보임 (" + (await status(pg, "#misBar")) + ")");
  await shot(pg, "B1-running");
  await pg.evaluate(() => document.getElementById("misStop").click());
  const c = await until(() => mp(w).status === "cancel", 4000);
  ok(!!c && mp(w).cancelAt > 0, "B 시트 misPush = cancel (PC가 다음 그룹 전에 봄)");
  const s1 = await until(async () => { const x = await status(pg, "#misBar"); return /취소하는 중/.test(x) ? x : null; }, 3000);
  ok(!!s1 && !(await btn(pg, "misStop")), "B 화면 '" + (s1 || (await status(pg, "#misBar"))) + "' · 버튼은 숨김");
  await shot(pg, "B2-cancelling");
  const p = mp(w); w.gas.post({ action: "merge", key: "misPush", patch: { status: "error", doneAt: Date.now(), text: "⏹ 전송 취소함 · 폰에서 멈춤\n저장된 그룹은 그대로, 남은 품목은 안 넣음" } }); // mis-agent가 적는 끝
  const s2 = await until(async () => { const x = await status(pg, "#misBar"); return /⏹ \d\d:\d\d 전송 취소/.test(x) ? x : null; }, 6000);
  ok(!!s2, "B PC가 멈춘 뒤 화면 '" + (s2 || (await status(pg, "#misBar"))) + "'");
  await shot(pg, "B3-done");
  ok(w.errs.length === 0, "B 화면 오류 없음 " + (w.errs.length ? JSON.stringify(w.errs.slice(0, 2)) : ""));
  await w.close();
}
// ── C) 끝난 전송에는 버튼 없음
{
  const w = await world(), pg = w.pg;
  await send(pg);
  const d = await until(() => mp(w).status === "done", 6000);
  await sleep(1500);
  ok(!!d && !(await btn(pg, "misStop")), "C 저장 완료 뒤에는 [전송 취소] 없음 (" + (await status(pg, "#misBar")) + ")");
  await w.close();
}
await b.close();
console.log(fails ? `실패 ${fails}개` : "모두 통과"); process.exit(fails ? 1 : 0);
