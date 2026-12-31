// 앱 화면 시험 바탕 (order-src/test/app-gw-*.mjs 가 씀): 진짜 order.html + 진짜 Code.gs(가짜 구글 sim.mjs) + 손으로 돌리는 시계. 품목·수량·이름은 모두 지어낸 것
//  srv: "new" 보내기 잠금을 아는 서버 · "old" 모르는 서버(12/31 앞). Code.gs 가 어느 쪽이든 두 모양을 다 만듦 — 모르는 서버면 새 답을 덧붙이고, 아는 서버면 새 칸을 떼어 냄
//  환경 변수(견주기용): APP_ROOT 다른 앱(고치기 전 order.html) · GW_SRV 다른 저장소의 서버(Code.gs + sim.mjs)
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath, pathToFileURL } from "url";
import { G as C } from "./core/_gwc.mjs";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
export { C };
export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../.."), APP = process.env.APP_ROOT || REPO, SRV = process.env.GW_SRV || REPO;
// 시계: 시험 쪽(가짜 서버)과 화면이 같은 시각을 봄. 흐르는 속도는 그대로, tick() 으로 건너뜀
const RD = Date; let off = 0;
globalThis.Date = class Date extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + off); } static now() { return RD.now() + off; } };
const { load } = await import(pathToFileURL(SRV + "/order-src/test/gas/sim.mjs").href);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const sha = (s) => crypto.createHash("sha256").update(String(s), "utf8").digest("hex");
export const until = async (fn, ms = 5000, step = 60) => { const t = RD.now(); for (;;) { const v = await fn(); if (v || RD.now() - t > ms) return v; await sleep(step); } };
export const D0 = "2026-11-18", at = (hm, d = D0) => C.atK(d, C.toMin(hm)); // 수요일
export const PIN = "4821", LOCK = { salt: "s", hash: sha("s:" + PIN) };
let n = 0, bad = 0;
export const ok = (name, cond, more) => { n++; if (!cond) bad++; console.log(`${cond ? "통과" : "실패"} ${name}${cond || more === undefined ? "" : " → " + (typeof more === "string" ? more : JSON.stringify(more)).slice(0, 600)}`); return !!cond; };
export const eq = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), { got, want });
let b = null;
export const done = async (title) => { if (b) await b.close(); console.log(`${bad ? "✗" : "✓"} ${title}: ${n - bad}/${n}`); process.exit(bad ? 1 : 0); };

// 품목표(지어낸 것): 업체 이름만 앱이 아는 것(발주 요일 규칙)
export const ITEMS = [
  { name: "시험감자", code: "900001", vendor: "온세물류", unit: "PK" }, { name: "시험치즈", code: "900002", vendor: "온세물류", unit: "EA" }, { name: "시험면", code: "900003", vendor: "온세물류", unit: "PK" },
  { name: "시험오일", code: "900004", vendor: "온세물류", unit: "CAN" }, { name: "시험상추", code: "900005", vendor: "새싹농산", unit: "KG" }, { name: "시험버섯", code: "", vendor: "새싹농산", unit: "PK" },
];
export const inp = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { s: "1", o: String(v) }]));
export const reqOf = (items, zero) => { const r = C.req(D0, Object.keys(items).map((c) => ({ code: c, name: (ITEMS.find((x) => x.code === c) || {}).name, q: items[c] })), zero || []); r.names = Object.fromEntries([...Object.keys(items), ...(zero || [])].map((c) => [c, (ITEMS.find((x) => x.code === c) || { name: c }).name])); return r; };

// o = { srv, lock 단계, now "10:00", day, kv { 칸: 값 }, input, tk 등록해 둔 표, pin 0 이면 비밀번호를 안 넣어 둔 폰, vw, vh, dark, ls, ask 가짜 AI 답, pc 0 이면 PC 꺼짐 }
export async function world(o = {}) {
  off = at(o.now || "10:00", o.day || D0) - RD.now();
  const neu = o.srv !== "old", gas = load(SRV + "/apps-script/order/Code.gs"), put = (k, v) => { gas.ctx.write_(k, v); gas.ctx.bump_(); }, get = (k) => (gas.get({ api: "1", keys: k }).data || {})[k];
  Object.assign(gas.props, { GW_HEAL: "off", GW_ALERT: "off", GW_LOCK: o.lock || "log" });
  const native = "lock" in gas.get({ api: "1", status: "1" }), S = { lock: o.lock || "log", pcAt: 0, devs: [], wait: [], log: {}, ask: o.ask || null, tries: 0 };
  const w = { S, gas, put, get, posts: [], gets: [], dialogs: [], errs: [], fail: null, now: () => Date.now(), native };
  if (o.tk) { if (native) gas.props.GW_DEV = JSON.stringify([{ h: sha(o.tk), who: "phone", name: "시험 폰", at: Date.now(), last: Date.now() }]); else S.devs.push({ h: sha(o.tk), who: "phone", name: "시험 폰", at: Date.now(), last: Date.now() }); }
  put("btnLock", LOCK); put("master.order", { rows: o.items || ITEMS }); if (o.foh) put("master.foh", { rows: o.foh });
  put("input." + (o.day || D0), inp(o.input || { "시험감자": 3, "시험상추": 2 })); if (o.pc !== 0) put("misAgent", { at: Date.now() - 60e3, mode: "ondemand", ver: "1.19.2", auto: 1 });
  Object.entries(o.kv || {}).forEach(([k, v]) => put(k, v));

  // ----- 서버 답 다듬기: 새 서버를 모르는 Code.gs 에는 덧붙이고, 아는 Code.gs 를 옛것처럼 쓸 때는 뗌 -----
  const NEW = "code sv res mode fin ext unsure n".split(" "), id8 = (x) => x.h.slice(0, 8), isPhone = (tk) => S.devs.some((x) => x.who === "phone" && x.h === sha(tk || ""));
  const pair = (q) => {
    const lk = get("btnLock") || LOCK;
    if (q.pin != null) { if (S.tries >= 5) return { ok: false, why: "wait", wait: 10 * 60e3, error: "여러 번 틀려서 잠시 쉬어요" }; if (sha(lk.salt + ":" + q.pin) !== lk.hash) { S.tries++; return { ok: false, why: "pin", error: "비밀번호가 달라요" }; } const tk = crypto.randomBytes(32).toString("hex"); S.devs.push({ h: sha(tk), who: "phone", name: q.name || "폰", at: Date.now(), last: Date.now() }); return { ok: true, tk, who: "phone", mode: S.lock }; }
    if (!isPhone(q.tk)) return { ok: false, lock: true, need: ["phone"], error: "등록한 폰에서만 할 수 있어요" };
    if (q.okay != null) { const x = S.wait.find((y) => id8(y) === q.okay); if (!x) return { ok: false, why: "gone", error: "신청이 지났어요 · PC에서 다시 신청해 주세요" }; S.devs.push({ h: x.h, who: x.role, name: x.name, at: Date.now(), last: Date.now() }); S.wait = S.wait.filter((y) => y !== x); }
    else if (q.drop != null) S.devs = S.devs.filter((y) => id8(y) !== q.drop);
    else if (q.mode != null) { if (q.mode === "on" && !q.force && !S.devs.some((x) => x.who === "pc")) return { ok: false, why: "nopc", error: "등록한 매장 PC가 없어요 · 켜면 전송이 막혀요" }; S.lock = q.mode; gas.ctx.bump_(); }
    return { ok: true, mode: S.lock, devs: S.devs.map((x) => ({ id: id8(x), who: x.who, name: x.name, at: x.at, last: x.last })), wait: S.wait.map((x) => ({ id: id8(x), code: x.code, role: x.role, name: x.name, at: x.at })), log: S.log };
  };
  const onGet = async (q) => {
    const j = await gas.getAsync(q); if (!j || !j.ok) return j;
    if (q.status) {
      if (!neu) { delete j.lock; delete j.pcAt; if (j.status && j.status.misPush) NEW.forEach((k) => delete j.status.misPush[k]); }
      else if (!native) { j.lock = S.lock; j.pcAt = Math.max(S.pcAt, +((j.status || {}).misAgent || {}).at || 0); const p = get("misPush"); if (p && j.status && j.status.misPush) { NEW.concat("saved", "total", "adopt", "tm").forEach((k) => { if (p[k] != null) j.status.misPush[k] = p[k]; }); } }
    } else if (neu && !native && S.lock === "on" && j.data && j.data.btnLock) j.data.btnLock = { on: 1 };
    return j;
  };
  const onPost = (q) => {
    if (!neu) return /^(pair|gw)$/.test(q.action) ? { ok: false, error: "알 수 없는 요청: " + q.action } : gas.post(q);
    if (native) return q.action === "gw" && S.ask ? { ok: true, ...S.ask } : gas.post(q);
    if (q.action === "pair") return pair(q); if (q.action === "gw") return { ok: true, by: "rule", say: "규칙 답", ...(S.ask || {}) };
    if (S.lock === "on" && !isPhone(q.tk) && C.lockNeed(q, get(q.key)).length) return { ok: false, lock: true, need: ["phone"], error: "등록한 폰에서만 할 수 있어요" };
    if (q.key === "misPush" && q.action === "set") { const cur = get("misPush"), g = C.guardPush(cur, q.value, { now: Date.now(), alive: Date.now(), fresh: !(cur && cur.status === "running" && Date.now() - cur.startAt < C.LIVE) }); /* 번호가 더 작은 새 전송은 도는 전송이 없을 때만 받음 (Code.gs gwPushRule_ 와 같게) */ if (g.act === "keep") return { ok: true, kept: true, why: g.why, data: { misPush: cur } }; }
    return gas.post(q);
  };

  // ----- 화면 -----
  if (!b) b = await chromium.launch({ executablePath: fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined, args: ["--no-sandbox"] });
  const ctx = await b.newContext({ timezoneId: "Asia/Seoul", locale: "ko-KR", viewport: { width: o.vw || 390, height: o.vh || 844 }, deviceScaleFactor: o.dpr || 1, isMobile: !o.vw || o.vw < 700, hasTouch: true, colorScheme: o.dark ? "dark" : "light", reducedMotion: "reduce", userAgent: o.ua });
  await ctx.addInitScript(([d, ls]) => { const R = Date; window.__off = +(sessionStorage.getItem("__off") || d); window.Date = class Date extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + window.__off); } static now() { return R.now() + window.__off; } }; Object.entries(ls).forEach(([k, v]) => { if (localStorage.getItem(k) == null) localStorage.setItem(k, v); }); }, [off, { ...(o.pin === 0 ? {} : { "order-calc-pin": LOCK.hash }), ...(o.tk ? { "gw-tk": o.tk } : {}), ...(o.ls || {}) }]);
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: "https://app.test" }).catch(() => {});
  await ctx.route("**/*", (r) => r.abort());
  await ctx.route("https://script.google.com/**", async (r) => {
    const q = r.request(), isGet = q.method() === "GET", u = new URL(q.url()), body = isGet ? Object.fromEntries(u.searchParams) : JSON.parse(q.postData() || "{}"), f = w.fail && w.fail(isGet, body);
    (isGet ? w.gets : w.posts).push({ ...body, __t: Date.now() }); if (f === "drop") return r.abort(); let j; try { j = isGet ? await onGet(body) : onPost(body); } catch (e) { j = { ok: false, error: String(e) }; }
    if (f === "lost") return r.abort(); if (f > 0) await sleep(f); return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) }).catch(() => {}); // drop: 서버에 안 닿음 · lost: 닿았는데 답만 못 받음 · 숫자: 늦은 답
  });
  await ctx.route("https://app.test/**", (r) => { const f = new URL(r.request().url()).pathname; return f === "/order.html" ? r.fulfill({ path: APP + "/order.html", contentType: "text/html" }) : f === "/gw-ver.json" ? r.fulfill({ contentType: "application/json", body: JSON.stringify({ minVer: o.minVer || "1.17.7" }) }) : r.fulfill({ status: 404, body: "" }); });
  const pg = (w.pg = await ctx.newPage()); w.ctx = ctx; w.say = o.say || {};
  pg.on("dialog", (d) => { w.dialogs.push({ type: d.type(), text: d.message() }); const a = d.type() === "prompt" ? w.say.prompt : w.say.confirm; return (a === false ? d.dismiss() : d.accept(a == null || a === true ? undefined : a)).catch(() => {}); });
  pg.on("pageerror", (e) => w.errs.push(e.message));
  w.open = async () => { await pg.goto("https://app.test/order.html"); await until(() => pg.evaluate(() => !!document.querySelector("#misGo") || !document.querySelector("#misBar")?.hidden)); await sleep(350); };
  await w.open();
  w.tick = async (ms) => { off += ms; await pg.evaluate((d) => { window.__off = d; sessionStorage.setItem("__off", d); }, off); };
  w.close = async () => { await ctx.close(); if (w.errs.length) ok("화면 오류 없음", false, w.errs.slice(0, 3)); };

  // ----- 화면 읽기 · 누르기 -----
  w.bar = () => pg.evaluate(() => { const e = document.querySelector("#misBar"), T = (x) => (x ? x.textContent.replace(/\s+/g, " ").trim() : ""), s = e.querySelector(".mis-s"), g = e.querySelector("#misGo"), l = e.querySelector(".lbar"); if (l) l.style.display = "none"; const h = Math.round(e.getBoundingClientRect().height); if (l) l.style.display = ""; /* 카드 높이는 잠깐 떴다 접히는 로딩바를 빼고 잼 */ return { st: T(s), cls: s ? s.className : "", tap: !!(s && s.classList.contains("tap")), title: T(e.querySelector(".mis-t")), hot: !!e.querySelector(".mis-t .hot"), go: g && !g.hidden ? T(g) : "", off: !g || g.disabled, stop: T(e.querySelector("#misStop")), copy: T(e.querySelector("#misCopy")), live: l ? l.dataset.live : "", run: T(l && l.querySelector(".lb-msg")), h, phase: e.dataset.phase || "" }; });
  w.sheet = () => pg.evaluate(() => { const e = document.querySelector("#gwDlg"), T = (x) => (x ? x.textContent.replace(/\s+/g, " ").trim() : ""); if (!e || !e.open) return { open: false, head: "", rows: [], btn: [], do: "", left: "", raw: "", all: "" }; return { open: true, head: T(e.querySelector("h3")), red: !!e.querySelector("h3.bad"), left: T(e.querySelector(".gw-left")), hot: !!e.querySelector(".gw-left.hot"), do: T(e.querySelector(".gw-do:not(.guess)")).replace(/^할 일/, ""), guess: T(e.querySelector(".gw-do.guess")).replace(/^추정/, ""), rows: [...e.querySelectorAll(".gw-dl > div")].map((r) => [T(r.querySelector("dt")), T(r.querySelector("dd"))]), raw: T(e.querySelector(".gw-raw pre")), rawOpen: !!e.querySelector(".gw-raw[open]"), btn: [...e.querySelectorAll(".gw-btns button")].map((x) => T(x)), all: T(e) }; });
  w.ask = () => pg.evaluate(() => { const e = document.querySelector("#misGapDlg"), T = (x) => (x ? x.textContent.replace(/\s+/g, " ").trim() : ""); if (!e || !e.open) return { open: false, title: "", rows: [], lines: [], btn: [] }; return { open: true, title: T(e.querySelector("h3")), sub: T(e.querySelector(".mw-sub")), lines: [...e.querySelectorAll(".mw-lines p")].map(T), rows: [...e.querySelectorAll(".mw-row")].map((r) => [T(r.querySelector(".mw-tag")), T(r.querySelector("b")), T(r.querySelector("small"))]), btn: [...e.querySelectorAll(".md-btns button")].map(T) }; });
  w.conf = () => pg.evaluate(() => { const e = document.querySelector("#misDlg"), T = (x) => (x ? x.textContent.replace(/\s+/g, " ").trim() : ""); if (!e || !e.open) return { open: false, title: "", since: "", heads: [], rows: [] }; return { open: true, title: T(e.querySelector("h3")), since: T(e.querySelector(".md-since")), heads: [...e.querySelectorAll(".md-v")].map(T), rows: [...e.querySelectorAll(".md-row")].map((r) => [T(r.querySelector(".md-n")), T(r.querySelector(".md-r")), T(r.querySelector(".md-q"))]) }; });
  w.click = (sel) => pg.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel);
  w.press = (t, box) => pg.evaluate(([t, box]) => { const e = [...document.querySelectorAll((box || "dialog[open]") + " button")].find((x) => x.textContent.replace(/\s+/g, " ").trim().startsWith(t)); if (!e || e.disabled) return false; e.click(); return true; }, [t, box]);
  w.toast = () => pg.evaluate(() => { const e = document.querySelector(".toast"); return e ? e.textContent.trim() : ""; });
  // [GW 전송] → 뜬 창 이름: "ask" 물음 · "conf" 목록 확인 · "" 아무것도
  w.go = async () => { await until(async () => !(await w.bar()).off, 3000); await w.click("#misGo"); return (await until(async () => ((await w.ask()).open ? "ask" : (await w.conf()).open ? "conf" : ""), 2500)) || ""; };
  w.yes = async () => { await w.click("#misDlg .md-ok"); return until(() => { const p = w.push(); return p && p.status === "pending" && p.id > Date.now() - 60e3 ? p : null; }, 5000); };
  w.edit = (name, q) => pg.evaluate(([k, v]) => { const i = document.querySelector(`#orderList .cell[data-key="${CSS.escape(k)}"] input[aria-label*="발주수량"]`); i.value = v; ["input", "change"].forEach((t) => i.dispatchEvent(new Event(t, { bubbles: true }))); }, [name, String(q)]); // 발주 칸에 수량 넣기
  w.push = () => get("misPush") || null;
  w.sent = () => w.posts.filter((x) => x.key === "misPush");
  // 매장 PC 흉내: 맡음 · 끝 (새 스크립트가 적는 칸까지)
  w.take = (m) => { const p = w.push(); put("misPush", { ...p, status: "running", by: "t1", startAt: Date.now(), ...m }); put("misAgent", { at: Date.now(), mode: "ondemand", ver: "1.19.2", auto: 1 }); };
  w.end = (m) => { const p = w.push(), items = (p.req || {}).items || {}, n = Object.keys(items).length; const v = { ...p, status: "done", by: "t1", startAt: p.startAt || Date.now() - 20e3, doneAt: Date.now(), saved: n, total: n, sv: "m31a", ...m }; put("misPush", v); return v; };
  w.idle = () => until(async () => { const x = await w.bar(); return !/run/.test(x.live); }, 6000);
  return w;
}
