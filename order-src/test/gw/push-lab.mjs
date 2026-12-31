// 발주 넣기 시험 바탕 (push-*.mjs 가 같이 씀): 가짜 시계 · 가짜 MIS(주문등록 화면과 그 뒤 서버) · 시트 서버(진짜 Code.gs 를 옛 모습/새 약속 모습으로) · 가짜 Pages · 폰
//  mis.js · mis-agent.js 를 고치지 않고 그대로 돌림. 자료는 모두 지어낸 것, 네트워크·포트·브라우저 없음. 시계가 가짜라 40초 기다리는 일도 바로 끝남
//  GW_PUSH_DIR=폴더 를 주면 그 폴더의 mis.js · mis-agent.js 로 (고치기 전 코드에서 정말 실패하는지 볼 때) · GW_CODE=파일 이면 그 Code.gs 로
import fs from "fs"; import os from "os"; import vm from "vm"; import path from "path"; import crypto from "crypto"; import { fileURLToPath } from "url"; import { execFileSync } from "child_process";
import { load } from "../gas/sim.mjs";
export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
export const DIR = process.env.GW_PUSH_DIR || REPO, CODE = process.env.GW_CODE || REPO + "/apps-script/order/Code.gs";
export const GWC = new Function(execFileSync("python3", [REPO + "/tools/gw_core.py", "--js", "00", "10", "20", "30", "60", "72"], { encoding: "utf8" }) + "\nreturn GWC;")();
export const sha = (t) => crypto.createHash("sha256").update(t).digest("hex");
// 저장소의 서버가 새 판(전송 상태 지키기)이 된 뒤에도 '옛 서버' 시험이 남게: 2.0 앞 판은 git 에서 꺼냄 (기록이 없는 곳이면 지금 파일로)
const isNew = /function guardPush/.test(fs.readFileSync(CODE, "utf8")), tmp = isNew ? fs.mkdtempSync(path.join(os.tmpdir(), "gw-push-")) : "";
const OLD = (() => { if (!isNew) return CODE; process.on("exit", () => fs.rmSync(tmp, { recursive: true, force: true })); try { const f = path.join(tmp, "Code.old.gs"); fs.writeFileSync(f, execFileSync("git", ["-C", REPO, "show", "95e341c:apps-script/order/Code.gs"], { maxBuffer: 1e8 })); return f; } catch (e) { console.log("(옛 서버를 git 에서 못 꺼냄 → 지금 서버로)"); return CODE; } })();
export const PHONE = "f0".repeat(32); // 시험용 폰의 표
// 2.0 앞 판의 스크립트 (며칠 켜 둔 북마크 탭 · 올리는 몇 분 사이): git 에서 꺼냄, 없으면 null
export const oldFile = (name) => { try { return execFileSync("git", ["-C", REPO, "show", "95e341c:" + name], { encoding: "utf8", maxBuffer: 1e8, stdio: ["ignore", "pipe", "ignore"] }); } catch (e) { return null; } };
const API = "script.google.com", cl = (o) => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));

// ---------- 시험 세기 ----------
let n = 0, bad = 0; const t0 = Date.now(), brief = process.env.GW_BRIEF;
export const ok = (name, cond, more) => { n++; if (!cond) bad++; if (!cond || !brief) console.log(`${cond ? "✓" : "✗"} ${name}${more !== undefined && (!cond || process.env.GW_MORE) ? " → " + (typeof more === "string" ? more : JSON.stringify(more)).slice(0, 700) : ""}`); return !!cond; };
export const eq = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), { got, want });
export const done = (title) => { console.log(`${bad ? "실패 " + bad + "개" : "모두 통과"} · ${title}: ${n - bad}/${n} (${Math.round((Date.now() - t0) / 100) / 10}초)`); process.exit(bad ? 1 : 0); };

// ---------- 가짜 시계 ----------
export function clock(start = Date.parse("2026-11-20T03:00:00Z")) { // 한국 11/20(금) 12:00
  let now = start, seq = 0, q = []; const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)); };
  class D extends Date { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } }
  const add = (fn, ms, every) => { const id = ++seq; q.push({ id, at: now + Math.max(0, Number(ms) || 0), fn, every }); return id; };
  const step = async (end) => { await settle(); let k = -1; q.forEach((t, i) => { if (t.at <= end && (k < 0 || t.at < q[k].at || (t.at === q[k].at && t.id < q[k].id))) k = i; }); if (k < 0) return false; const t = q[k]; if (t.every) t.at += t.every; else q.splice(k, 1); now = Math.max(now, t.every ? t.at - t.every : t.at); t.fn(); return true; };
  return {
    now: () => now, Date: D, setTimeout: (f, ms) => add(f, ms), clearTimeout: (id) => { q = q.filter((t) => t.id !== id); }, setInterval: (f, ms) => add(f, ms, Math.max(1, ms)), clearInterval: (id) => { q = q.filter((t) => t.id !== id); },
    sleep: (ms) => new Promise((r) => add(r, ms)),
    async run(ms) { const end = now + ms; while (await step(end)); now = end; },
    async until(cond, ms) { const end = now + ms; for (;;) { await settle(); if (cond()) return true; if (!(await step(end))) { now = end; return !!cond(); } } },
  };
}
export const dayOf = (clk) => { const d = new clk.Date(), p = (x) => String(x).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };

// ---------- 가짜 MIS: 서버 쪽 (화면이 닫혀도 남음) ----------
//  o = { groups: [[코드, 이름]], items: [{ grp, code, name, unit, come }], searchMs, saveMs, save: ok|reject|dead, rejectCodes, roundTo, onSave(줄) }
export const GROUPS = [["46492", "온세물류"], ["49212", "새싹농산"], ["50000", "한성물산"]];
export const ITEMS = [["46492", "900001", "가"], ["46492", "900002", "나"], ["49212", "900003", "다"], ["50000", "900004", "라"]].map(([grp, code, name]) => ({ grp, code, name, unit: "EA", come: "20261122" }));
export class Mis {
  constructor(clk, o = {}) { Object.assign(this, { clk, groups: GROUPS, items: ITEMS, searchMs: 150, saveMs: 120, save: "ok", rejectCodes: [], roundTo: 0, onSave: null, saves: [], edits: [], dead: false }, o); this.line = this.items.map((x) => ({ ...x, q: x.q || 0 })); this.hist = []; this.reads = []; }
  rows(grp) { return this.line.map((x, i) => ({ x, i })).filter((r) => r.x.grp === grp).map(({ x, i }) => ({ CD_GROUP: grp, CD_ITEM: x.code, NM_ITEM: x.name, NM_UNIT: x.unit, DT_GI: x.come, QT_ORDER: x.q, SEQ: i })); }
  q(code) { return this.line.filter((x) => x.code === code).reduce((a, x) => a + x.q, 0); }
  hand(code, q) { const a = this.line.filter((x) => x.code === code); a.forEach((x, i) => { x.q = i ? 0 : q; }); this.edits.push({ at: this.clk.now(), code, q }); this.hist.push({ at: this.clk.now(), code, q, who: "사람" }); } // 사람이 MIS에서 직접 고침
  write(rows, pg) { // 저장 요청이 서버에 닿음 (was = 그 순간 MIS 수량)
    this.saves.push({ at: this.clk.now(), pg, rows: rows.filter((r) => Number(r.QT_ORDER) !== this.line[r.SEQ].q).map((r) => ({ code: r.CD_ITEM, q: Number(r.QT_ORDER), was: this.line[r.SEQ].q })) });
    if (this.save !== "ok") return; rows.forEach((r) => { const x = this.line[r.SEQ]; if (this.rejectCodes.includes(x.code)) return; let q = Number(r.QT_ORDER) || 0; if (this.roundTo && q) q = Math.ceil(q / this.roundTo) * this.roundTo; if (x.q !== q) this.hist.push({ at: this.clk.now(), code: x.code, q, who: "우리" }); x.q = q; if (this.onSave) this.onSave(x); });
  }
}

// ---------- 가짜 MIS: 화면 한 장 (vm 하나) ----------
//  o = { track, cols: [[칸, 제목]] 표에서 칸 이름을 읽을 수 있음, map(줄) 줄 모양 바꾸기, ask 저장 전에 묻는 확인창 글, box 저장 뒤 알림창 글, inputs: [{ name, value }], noSave, btn(코드) 그룹 버튼의 글 }
export function screen(clk, mis, o = {}) {
  const pg = { dead: false, hiding: false, log: [], confirms: [], alerts: [], searches: 0, loads: 0, onhide: [], ls: o.ls || {}, title: "MIS" };
  const later = (f, ms) => clk.setTimeout(() => { if (!pg.dead) f(); }, ms), ev = {}, fire = (k) => (ev[k] || []).slice().forEach((f) => f()), track = o.track !== false;
  let rows = [], cur = null, val, boxes = []; const map = o.map || ((r) => r), cols = o.cols || null;
  const grid = { datagrid(cmd, a) {
    switch (cmd) {
      case "getRows": return rows;
      case "getEditor": return a && a.field in (rows[a.index] || {}) && (!cols || cols.some((c) => c[0] === a.field)) ? { target: {}, actions: { setValue(t, v) { val = v; } } } : null;
      case "endEdit": rows[a].QT_ORDER = val; return this;
      case "updateRow": Object.assign(rows[a.index], a.row); return this;
      case "getColumnFields": return cols ? (a ? [] : cols.map((c) => c[0])) : this;
      case "getColumnOption": { const c = (cols || []).find((x) => x[0] === a); return c ? { field: c[0], title: c[1] } : null; }
      default: return this;
    } } };
  const $ = (sel) => {
    if (sel === W.document) return { on(names, f) { names.split(" ").forEach((x) => { const k = x.split(".")[0]; (ev[k] = ev[k] || []).push(f); }); }, off() { Object.keys(ev).forEach((k) => { ev[k] = []; }); } };
    if (sel === "#dataGrid1") return grid;
    if (typeof sel === "string" && /custBtn/.test(sel)) return { toArray: () => mis.groups.map(([c, x]) => ({ value: x, getAttribute: () => (o.btn ? o.btn(c) : `fn_Search('${c}')`) })) };
    if (typeof sel === "string") return { each(fn) { boxes.slice().forEach((m) => fn.call(m)); } };
    const m = sel, b = (i) => ({ length: 1, 0: { click() { boxes = boxes.filter((x) => x !== m); if (m.pick) m.pick(i); } } });
    return { find: (q) => (/messager-body/.test(q) ? { length: 1, text: () => m.text } : { length: m.pick ? 2 : 1, first: () => b(0), eq: b }) };
  };
  $.active = 0; $.ajax = () => {}; const begin = () => { if (track) $.active++; }, end = (good) => { if (track) { fire(good ? "ajaxSuccess" : "ajaxError"); $.active--; } };
  const L = {}, box = (text, pick) => { if (text) boxes.push({ text, pick }); };
  const W = {
    jQuery: $, frames: { length: 0 }, search_Length: o.late ? 1 : 0, Function, Event: class { constructor(t) { this.type = t; } }, location: { href: "https://mis.madforgarlic.com/x", reload() { pg.log.push("reload"); } },
    addEventListener: (t, f) => { if (t === "pagehide") pg.onhide.push(f); }, removeEventListener() {},
    document: { title: "MIS", getElementById: (id) => (id === "dataGrid1" && !pg.gone ? {} : id === "appAgentBadge" ? pg.badge || null : null), querySelector: (s) => (/custBtn/.test(s) && !pg.gone ? {} : null), querySelectorAll: () => (o.inputs || []), documentElement: {}, currentScript: null,
      addEventListener(t, h) { L[t] = h; }, removeEventListener(t) { delete L[t]; }, dispatchEvent(e) { W.event = e; try { if (L[e.type]) L[e.type](e); } finally { W.event = undefined; } } },
    alert: (m) => pg.alerts.push(String(m)), confirm: (m) => { pg.confirms.push(String(m)); return o.yes !== false; },
    fn_Search(code) {
      if (!W.event) throw new Error("no event"); pg.searches++; pg.log.push("open " + code); begin();
      clk.setTimeout(() => later(() => { // 서버가 답을 만든 뒤 화면에 닿음
        if (mis.dead) { end(false); return; } cur = code; rows = mis.rows(code).map(map); pg.loads++; mis.reads.push({ at: clk.now(), pg, q: Object.fromEntries(mis.groups.length ? mis.line.filter((x) => x.grp === code).map((x) => [x.code, mis.q(x.code)]) : []) }); end(true); if (o.openBox) box(o.openBox);
      }, 0), typeof mis.searchMs === "function" ? mis.searchMs(code) : mis.searchMs);
    },
    fn_Save() {
      pg.log.push("save " + cur); if (o.ask && !W.confirm(o.ask)) { pg.log.push("no"); return; }
      const send = rows.map((r) => ({ ...r })), go = () => { begin(); if (mis.save === "dead") mis.dead = true;
        clk.setTimeout(() => { if (!mis.dead) mis.write(send, pg); later(() => { if (mis.dead) { end(false); return; } box(o.box || (mis.save === "ok" ? "저장되었습니다." : "주문 가능 시간이 아닙니다")); end(true); }, 10); }, mis.saveMs); };
      if (o.askBox) box(o.askBox, (i) => { pg.confirms.push(`${o.askBox} [${i}]`); if (!i) go(); else pg.log.push("no"); }); else go();
    },
  };
  if (o.noSave) delete W.fn_Save; W.top = W; W.window = W; pg.W = W; pg.rows = () => rows; pg.later = later;
  const doc = W.document, timers = { setTimeout: later, clearTimeout: clk.clearTimeout, setInterval: (f, ms) => clk.setInterval(() => { if (!pg.dead) f(); }, ms), clearInterval: clk.clearInterval };
  const ctx = (pg.ctx = vm.createContext({
    window: W, document: doc, location: W.location, console, URL, URLSearchParams, encodeURIComponent, AbortController, TextDecoder, TextEncoder, Date: clk.Date, ...timers,
    localStorage: { getItem: (k) => (k in pg.ls ? pg.ls[k] : null), setItem: (k, v) => { pg.ls[k] = String(v); }, removeItem: (k) => { delete pg.ls[k]; } },
    crypto: { getRandomValues: (a) => crypto.webcrypto.getRandomValues(a), subtle: { digest: async (a, b) => { const h = crypto.createHash("sha256").update(Buffer.from(b)).digest(); return h.buffer.slice(h.byteOffset, h.byteOffset + h.length); } } },
    alert: (m) => pg.alerts.push(String(m)), prompt: () => null,
    fetch: (url, x = {}) => new Promise((res, rej) => { if (pg.dead || (pg.hiding && !x.keepalive) || !o.net) return; o.net(String(url), x, pg).then((r) => { if (!pg.dead) res(r); }, (e) => { if (!pg.dead) rej(e); }); }), // 닫히는 화면에서는 keepalive 만 나감
  }));
  pg.exec = (text, src) => { doc.currentScript = { src }; try { vm.runInContext(text, ctx, { filename: src.split("?")[0] }); } finally { doc.currentScript = null; } };
  doc.createElement = () => ({ style: {}, remove() {}, src: "", textContent: "" });
  doc.body = { tagName: "BODY", appendChild(s) {
    if (s && s.id === "appAgentBadge") { pg.badge = s; return; }
    if (s && s.textContent && !s.id && s.src) { if (o.csp) return; doc.currentScript = s; try { vm.runInContext(s.textContent, ctx); pg.log.push("inline " + s.src.split("/").pop().split("?")[0]); } catch (e) { pg.log.push("inline-err"); } finally { doc.currentScript = null; } return; }
    if (s && /\.js(\?|$)/.test(s.src || "") && o.net) o.net(s.src, { tag: 1 }, pg).then(async (r) => { if (pg.dead) return; if (!r.ok) { if (s.onerror) s.onerror(); return; } try { pg.exec(await r.text(), s.src); pg.log.push("tag " + s.src.split("/").pop().split("?")[0]); } catch (e) { pg.log.push("tag-err"); } if (s.onload) s.onload(); }, () => { if (!pg.dead && s.onerror) s.onerror(); });
  } };
  pg.close = (hide = true) => { if (pg.dead) return; pg.hiding = true; if (hide) pg.onhide.forEach((f) => { try { f({ persisted: false }); } catch (e) { pg.log.push("hide-err " + e.message); } }); pg.dead = true; pg.deadAt = clk.now(); };
  return pg;
}
// 서버의 '도장 보고 합치기'(진짜 Code.gs 의 merge_)
let G0 = null; export const mergeCells = (cur, patch) => cl((G0 = G0 || load(OLD)).ctx.merge_(cl(cur || {}), cl(patch)));
export const fileOf = (name) => fs.readFileSync(path.join(DIR, name), "utf8");
// mis.js 만 (자동 대기 없이): db = 시트 자료, job = 자동 대기가 넘기는 전송 → fill() 이 결과를 줌
export function bench(o = {}) {
  const clk = o.clk || clock(), D = dayOf(clk), mis = o.mis || new Mis(clk, o.misOpt), db = o.db || {}; if (o.inp !== undefined) db["input." + D] = cl(o.inp); db["master.order"] = db["master.order"] || { rows: cl(o.master || MASTER) }; if (o.known) db.misKnown = { date: D, at: clk.now() - 6e5, ...o.known };
  const net = async (url) => { await clk.sleep(20); if (o.fault) { const f = o.fault(url); if (f) return f; } return /script\.google/.test(url) ? reply({ ok: true, data: cl(db) }) : reply({}, 404); };
  const pg = screen(clk, mis, { net, ...o.scr }); pg.exec(fileOf("mis.js"), "https://x/mis.js?agent=1");
  const progs = []; pg.W.__misProg = (m, x) => progs.push({ m, x: cl(x), saves: mis.saves.length, at: clk.now() });
  const fill = async (job, auto = true) => { if (job) pg.W.__misReq = { p: cl(job.p || job), cfg: job.cfg }; if (job && !job.noDb) db.misPush = cl(job.p || job); let r, e; const at = clk.now(); pg.W.__misFill(auto).then((x) => { r = x === undefined ? null : x; }, (x) => { e = x; }); await clk.until(() => r !== undefined || e, 400e3); if (e) throw e; if (r === undefined) throw new Error("안 끝남"); return r && Object.assign(r, { ms: clk.now() - at }); };
  return { clk, D, mis, db, pg, W: pg.W, progs, fill, saves: () => mis.saves.length, head: (r) => String(r.text).split("\n")[0] };
}
export const MASTER = [["가", "900001", "온세물류"], ["나", "900002", "온세물류"], ["다", "900003", "새싹농산"], ["라", "900004", "한성물산"]].map(([name, code, vendor]) => ({ name, code, vendor }));
// 새 폰이 보내는 것: { 이름: 수량 } → misPush 전체 (o = { id, zero, mode, okd, rg, noId, nocode })
export function sendOf(D, at, items, o = {}) {
  const by = Object.fromEntries((o.master || MASTER).map((m) => [m.name, m])), code = (k) => (by[k] ? by[k].code : ""), id = o.id || at;
  const r = GWC.req(D, Object.keys(items).map((k) => ({ code: code(k), name: k, q: items[k] })), (o.zero || []).map(code)); r.names = {}; Object.keys(items).concat(o.zero || []).forEach((k) => { if (code(k)) r.names[code(k)] = k; }); r.rg = o.rg || {}; if (o.okd) r.okd = o.okd; if (!o.noId) r.id = id;
  return { date: D, id, at: id, status: "pending", n: r.n, req: r, mode: o.mode || "", ...(o.prev ? { prev: o.prev } : {}) };
}

// ---------- 가짜 답 ----------
export const reply = (v, status = 200) => { const t = typeof v === "string" ? v : JSON.stringify(v), b = Buffer.from(t); return { ok: status >= 200 && status < 300, status, headers: { get: () => (typeof v === "string" ? "text/html" : "application/json") }, text: async () => t, json: async () => JSON.parse(t), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };

// ---------- 시트 서버: 진짜 Code.gs 에 옷을 입힘 ----------
//  now    2.0 앞의 서버(claim · prog · sig, 전송 상태 지키기 없음)
//  legacy 더 옛 서버(claim · prog · sig · if · also 를 모름)
//  next   CONTRACT 의 새 서버: 상태 지키기(guardPush) · 일지(pend/got) · 표(tk)와 잠금 · 상태 답의 lock · 새 전송이면 지난 결과를 지움. 저장소의 Code.gs 가 새 판이면 그것을 그대로, 아니면 옛 판에 옷을 입혀 흉내
export function server(clk, face = "now", o = {}) {
  const real = isNew && face === "next", g = load(real ? CODE : OLD), log = [], devs = {}, j = {}, live = {}, props = {}, waits = []; g.ctx.Date = clk.Date; if (g.hooks) g.hooks.now = () => clk.now();
  const cur = () => { const r = g.get({ api: "1", keys: "misPush" }); return (r.data || {}).misPush || null; }, who = (tk) => devs[tk ? sha(tk) : ""] || "";
  const S = { g, log, cur, real, face, key: (k) => (g.get({ api: "1", keys: k }).data || {})[k], put: (k, v) => { g.ctx.write_(k, cl(v)); g.ctx.bump_(); }, /* 요청을 안 거치고 바로 심음 */
    journal: () => (real ? JSON.parse(g.cache.pj1_misPush || "null") : j.id != null ? cl(j) : null), waits: () => (real ? JSON.parse(g.cache.gwWt1 || "[]") : waits),
    lock: (m) => { props.lock = m; if (real) g.props.GW_LOCK = m; }, approve: (h, w = "pc") => { devs[h] = w; if (real) g.props.GW_DEV = JSON.stringify(Object.keys(devs).map((x) => ({ h: x, who: devs[x], name: "시험", at: clk.now(), last: clk.now() }))); } };
  S.lock(o.lock || "off"); S.approve(sha(PHONE), "phone");
  const no = (b) => { const need = props.lock === "on" ? GWC.lockNeed(b, cur()) : []; return need.length && need.indexOf(who(b.tk)) < 0 ? { ok: false, lock: true, need, error: "등록한 폰에서만 할 수 있어요" } : null; };
  const nextPost = (b) => {
    const now = clk.now();
    if (b.action === "pair") { const h = b.h; if (devs[h]) return { ok: true, st: "on", mode: props.lock }; waits.push({ h, code: b.code, role: b.role, at: now }); return { ok: true, st: "wait", mode: props.lock }; }
    const d = no(b); if (d) return d;
    if (b.action === "prog") { if (b.pend || b.got) { if (j.id !== b.id || j.by !== b.by) Object.assign(j, { id: b.id, by: b.by, pend: {}, got: {} }); Object.assign(j.pend, b.pend); Object.assign(j.got, b.got); } if (b.key === "misPush") Object.assign(live, { id: b.id, at: now }); return g.post({ action: "prog", key: b.key, id: b.id, prog: b.prog || "·", progAt: b.progAt }); }
    if (b.action === "claim") { const r = g.post(b); if (r.won) Object.assign(live, { id: b.id != null ? b.id : ((r.data || {}).misPush || {}).id, at: now }); return r; }
    if (b.key === "misPush" && /^(set|merge)$/.test(b.action)) {
      const c = cur(), raw = GWC.noAt(b.action === "set" ? b.value : b.patch) || {}, same = !!c && (raw.id == null || raw.id === c.id);
      if (b.if && (!c || Object.keys(b.if).some((k) => c[k] !== b.if[k]))) return { ok: true, skipped: true, data: { misPush: c } };
      const next = same ? { ...c, ...(raw.req ? raw : { ...raw }) } : raw; Object.keys(next).forEach((k) => { if (next[k] === null) delete next[k]; });
      const mine = !!c && same && ((b.if && b.if.by != null ? b.if.by : raw.by) === c.by && c.by != null || (c.status === "cancel" && c.by == null));
      const r = GWC.guardPush(c, next, { now, alive: live.id === (c || {}).id ? live.at : 0, mine }); if (r.act === "keep") return { ok: true, kept: true, why: r.why, data: { misPush: c } };
      const v = r.value || next, also = b.also || [], fail = []; const run = (a) => { const x = o.alsoFail && o.alsoFail(a) ? null : g.post({ action: a.action, key: a.key, patch: a.patch, value: a.value }); if (!x || !x.ok) fail.push(a.key); };
      if (same && v.ext && v.unsure && j.id === v.id) S.put("misKnown", GWC.knownNext(S.key("misKnown"), v.date, j.got, Object.fromEntries(Object.entries(j.pend).filter(([k]) => !(k in j.got))), now)); /* 소식이 끊긴 전송: 일지로 대조값을 채움 */
      also.filter((a) => !a.after).forEach(run); S.put("misPush", v); also.filter((a) => a.after).forEach(run); if (v.status === "pending") Object.assign(live, { id: v.id, at: now });
      return { ok: true, data: { misPush: v }, ...(fail.length ? { alsoFail: fail } : {}) };
    }
    return g.post(b);
  };
  S.post = (b0) => { const b = cl(b0); log.push({ at: clk.now(), b }); if (face === "next" && !real) return nextPost(b); if (face === "legacy") { if (/^(claim|prog|pair)$/.test(b.action)) return { ok: false, error: "알 수 없는 요청: " + b.action }; const c = { ...b }; delete c.if; delete c.also; return g.post(c); } if (b.also && o.alsoFail) { const f = b.also.filter(o.alsoFail).map((a) => a.key); b.also = b.also.filter((a) => !o.alsoFail(a)); const r = g.post(b); return f.length ? { ...r, alsoFail: f } : r; } return g.post(b); };
  S.get = async (p0) => {
    const p = { ...p0 }, wait = Number(p.wait) || 0, sig = p.sig; delete p.wait; delete p.t; const one = () => { const r = g.get(p); if (face === "legacy") { delete r.sig; delete r.build; } if (face === "next" && !real && p.status) { r.lock = props.lock; r.pcAt = 0; const c = cur(); if (c && r.status && r.status.misPush) ["code", "sv", "res", "mode", "fin", "ext", "unsure"].forEach((k) => { if (c[k] !== undefined) r.status.misPush[k] = c[k]; }); } return r; };
    if (!(p.status && wait && sig) || face === "legacy") return one(); const end = clk.now() + wait * 1000; for (;;) { const r = one(); if (r.sig !== sig || clk.now() >= end) return r; await clk.sleep(250); }
  };
  return S;
}

// ---------- 한 벌: 시계 + MIS + 시트 + Pages + PC 창들 + 폰 ----------
//  o = { face, misOpt, scr, lat: { get, post }, pages: { 이름: 글 }, fault({ url, post, b, p, name, page }) → { hang ms, http, html, badJson, json: 답, drop: "before"|"after" } | null }
export function world(o = {}) {
  const clk = o.clk || clock(o.start), D = dayOf(clk), mis = o.mis || new Mis(clk, o.misOpt), srv = server(clk, o.face, o.srv), lat = { get: 500, post: 700, page: 120, ...o.lat }, calls = [], pages = { "mis.js": fileOf("mis.js"), "mis-agent.js": fileOf("mis-agent.js"), ...o.pages }, w = { clk, D, mis, srv, calls, pages, tabs: [], ls: o.ls || {}, fault: o.fault || null };
  const net = async (url, x, pg) => {
    const u = new URL(url), post = x.method === "POST", b = post ? JSON.parse(x.body) : null, p = Object.fromEntries(u.searchParams), sheet = u.host === API, name = sheet ? "" : u.pathname.split("/").pop(), c = { at: clk.now(), url, post, b, p, name, page: pg, sheet, keepalive: !!x.keepalive }; calls.push(c);
    const f = (w.fault && w.fault(c)) || {}, L = sheet ? (post ? lat.post : lat.get) : lat.page; if (f.hang) await clk.sleep(f.hang); await clk.sleep(L / 2); if (f.drop === "before") throw new TypeError("Failed to fetch");
    let r; if (f.http) r = reply("<!doctype html><title>Error</title>", f.http); else if (f.html) r = reply("<!doctype html><title>오류</title>", 200); else if (f.json) r = reply(f.json); else if (sheet) { r = reply(post ? srv.post(b) : await srv.get(p)); if (!post && /input\./.test(p.keys || "") && f.drop !== "after" && !f.badJson) Object.assign(c, { got: clk.now(), saw: w.cells() }); /* 이 창이 정말 받아 본 앱 칸 */ } else if (u.host === "mis.madforgarlic.com") r = reply("<html></html>"); else r = name in pages && pages[name] != null ? reply(typeof pages[name] === "function" ? pages[name]() : pages[name]) : reply("404", 404);
    if (f.badJson) r = reply('{"ok":true,"da', 200); await clk.sleep(L / 2); if (f.drop === "after") throw new TypeError("Failed to fetch"); c.ans = !pg.dead && r.ok && !f.badJson && !f.html && !(f.json && f.json.ok === false); /* 답이 창에 정말 닿음 */ return r;
  };
  const post0 = srv.post, hist = (w.cellHist = []); srv.post = (b) => { const r = post0(b), k = "input." + D; if (b.key === k || GWC.arr(b.also).some((a) => a.key === k)) hist.push({ at: clk.now(), who: b.tk === PHONE ? "폰" : "PC", cells: w.cells(), b }); return r; }; // 앱 칸이 바뀐 자취
  w.net = net; w.sent = (f) => calls.filter((c) => c.post && (!f || f(c.b, c))); // 창(스크립트)이 보낸 쓰기
  // 확장이 연 주문등록 창(quiet) · 북마크로 켠 탭(quiet: false) · 새 확장이 미리 맡은 창(claim: { id, by, startAt })
  w.open = (t = {}) => { const pg = screen(clk, mis, { net, ls: w.ls, ...o.scr, ...t.scr }); if (t.mark) pg.W.__gwMark = t.mark; if (t.claim) pg.W.__gwClaim = t.claim; if (t.tk) pg.ls.gwTk = t.tk; w.tabs.push(pg); pg.exec(pages["mis-agent.js"], "https://mfgkorea.github.io/label-list/mis-agent.js?" + (t.quiet === false ? "" : "quiet=1&") + (t.warm ? "warm=1&" : "") + "t=1"); return pg; };
  // 폰: 앱 칸을 고침(이름 → 수량 글, null 이면 칸째 지움) · 도장(_at)도 진짜 폰처럼
  w.type = (cells, at) => { const s = at || clk.now(), patch = {}, gone = {}; Object.keys(cells).forEach((k) => { if (cells[k] === null) { patch[k] = null; gone[k] = s; } else patch[k] = { o: String(cells[k]), _at: { o: s } }; }); if (Object.keys(gone).length) patch._at = gone; srv.post({ action: "merge", key: "input." + D, patch, tk: PHONE }); };
  w.cells = () => { const v = srv.key("input." + D) || {}, out = {}; Object.keys(v).forEach((k) => { if (k !== "_at" && v[k]) out[k] = v[k].o; }); return out; };
  // 보내기: old = 옛 폰(번호·상태만), 아니면 새 폰(보낸 목록까지). 앱 칸 그대로 만듦
  w.send = (x = {}) => {
    const cells = w.cells(), items = {}; Object.keys(cells).forEach((k) => { if (String(cells[k]).trim() && String(cells[k]).trim() !== "0") items[k] = cells[k]; }); const id = x.id || clk.now(), K = srv.key("misKnown"), m = x.master || MASTER;
    const zero = x.zero || (x.old ? [] : GWC.zeroOf(K, D, Object.fromEntries(Object.keys(items).map((k) => [(m.find((r) => r.name === k) || {}).code, items[k]])), (c) => m.some((r) => r.code === c)).map((c) => m.find((r) => r.code === c).name));
    const v = x.old ? { date: D, id, at: id, status: "pending", n: Object.keys(items).filter((k) => m.some((r) => r.name === k && r.code)).length } : sendOf(D, id, x.items || items, { zero, ...x, id });
    if (x.old) srv.post({ action: "merge", key: "misPush", patch: v, tk: PHONE }); else srv.post({ action: "set", key: "misPush", value: v, tk: PHONE }); return v;
  };
  w.cancel = () => srv.post({ action: "merge", key: "misPush", patch: { status: "cancel", cancelAt: clk.now() }, tk: PHONE });
  w.p = () => srv.cur() || {}; w.known = () => srv.key("misKnown");
  w.end = async (ms = 60e3) => { await clk.until(() => /^(done|error)$/.test(w.p().status || ""), ms); return w.p(); };
  w.app = (cells) => { srv.put("master.order", { rows: o.master || MASTER }); if (cells) w.type(cells); };
  return w;
}
