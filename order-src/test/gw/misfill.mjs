// mis.js 넣기·저장 확인 시험 (12/11 검토에서 나온 결함: 저장 안 된 것을 '저장됨'으로 보고 · 늦은 저장 뒤 수량이 되돌아감 · 미리 열기 조회가 안 먹힘)
//  포트·브라우저 없이 node 에서 mis.js 를 그대로 돌림. 가짜 MIS(지어낸 품목 3개 · 주문그룹 2개)는 진짜 EasyUI 처럼
//   조회가 끝나면 줄 묶음(rows 배열)을 새것으로 바꾸고, 요청은 $.active 와 전역 이벤트(ajaxSuccess·ajaxError)에 보임 — 옵션으로 하나씩 꺼서 봄
// 사용: node order-src/test/gw/misfill.mjs [시나리오 이름]
import fs from "fs";
import vm from "vm";
import path from "path";
import { fileURLToPath } from "url";
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function world(o = {}) {
  // track: 요청이 $.active·전역 이벤트에 보이나 · save: ok | reject(답은 오는데 저장 안 됨) | dead(저장부터 모든 요청이 오류 = 로그인 풀림) · reuse: 조회가 줄 묶음을 새로 안 만들고 그 자리에서 고침
  const opt = { searchMs: 300, saveMs: 200, track: true, save: "ok", lostOnce: false, empty: "", reuse: false, noise: null, ...o };
  const master = [{ grp: "46492", code: "900001" }, { grp: "46492", code: "900002" }, { grp: "49212", code: "900003" }];
  const st = { rows: [], cur: null, saved: {}, log: [], msgs: [], dead: false, searches: 0 };
  const T0 = Date.now(), at = () => Date.now() - T0, ev = {};
  const fire = (name) => (ev[name] || []).slice().forEach((f) => f());
  const begin = () => { if (opt.track) $.active++; };
  const end = (ok) => { if (opt.track) { fire(ok ? "ajaxSuccess" : "ajaxError"); $.active--; } };
  const $ = (sel) => {
    if (sel === W.document) return { on(names, f) { names.split(" ").forEach((n) => { const k = n.split(".")[0]; (ev[k] = ev[k] || []).push(f); }); }, off() { Object.keys(ev).forEach((k) => { ev[k] = []; }); } };
    if (sel === "#dataGrid1") return { datagrid(cmd, arg) {
      switch (cmd) {
        case "getRows": return st.rows;
        case "getEditor": return { target: {}, actions: { setValue(t, v) { st.val = v; } } };
        case "endEdit": st.rows[arg].QT_ORDER = st.val; return this;
        case "updateRow": Object.assign(st.rows[arg.index], arg.row); return this;
        default: return this;
      } } };
    if (typeof sel === "string" && /custBtn/.test(sel)) return { toArray: () => [["46492", "온세물류"], ["49212", "새싹농산"]].map(([c, n]) => ({ value: n, getAttribute: () => `fn_Search('${c}')` })) };
    if (typeof sel === "string") return { each(fn) { st.msgs.slice().forEach((m) => fn.call(m)); } };
    const m = sel; // 알림창 하나
    return { find: (q) => (/messager-body/.test(q) ? { length: 1, text: () => m.text } : { first: () => ({ length: 1, 0: { click() { st.msgs = st.msgs.filter((x) => x !== m); } } }) }) };
  };
  $.active = 0; $.ajax = () => {};
  const listeners = {};
  const W = {
    jQuery: $, frames: { length: 0 }, search_Length: 0, Function, Event: class { constructor(t) { this.type = t; } },
    document: { getElementById: (id) => (id === "dataGrid1" ? {} : null), querySelector: (s) => (/custBtn/.test(s) ? {} : null), body: { appendChild() {} }, documentElement: {},
      addEventListener(t, h) { listeners[t] = h; }, removeEventListener(t) { delete listeners[t]; }, dispatchEvent(e) { W.event = e; try { if (listeners[e.type]) listeners[e.type](e); } finally { W.event = undefined; } } },
    alert: (m) => st.log.push({ f: "alert", m }), confirm: () => true,
    fn_Search(code) {
      if (!W.event) throw new Error("no event");
      if (opt.lostOnce && !st.lost) { st.lost = 1; st.log.push({ f: "search-lost", code, at: at() }); return; }
      st.searches++; st.log.push({ f: "search", code, at: at() }); begin();
      setTimeout(() => {
        if (st.dead) { st.log.push({ f: "search-ERROR", code, at: at() }); end(false); return; }
        st.cur = code; const saved = st.saved[code] || {};
        const rows = master.filter((r) => r.grp === code && opt.empty !== code).map((r) => ({ CD_GROUP: code, CD_ITEM: r.code, QT_ORDER: saved[r.code] || 0 }));
        if (opt.reuse) st.rows.splice(0, st.rows.length, ...rows); else st.rows = rows;
        st.log.push({ f: "loaded", code, at: at() }); end(true);
      }, opt.searchMs);
    },
    fn_Save() {
      const code = st.cur, rows = st.rows.map((r) => ({ c: r.CD_ITEM, q: +r.QT_ORDER }));
      st.log.push({ f: "save", code, at: at() }); begin();
      if (opt.save === "dead") st.dead = true;
      setTimeout(() => {
        if (st.dead) { st.log.push({ f: "save-ERROR", code, at: at() }); end(false); return; }
        if (opt.save === "ok") { const s = (st.saved[code] = st.saved[code] || {}); rows.forEach((r) => { if (r.q) s[r.c] = r.q; else delete s[r.c]; }); }
        st.log.push({ f: opt.save === "ok" ? "saved" : "save-REJECTED", code, at: at() }); st.msgs.push({ text: opt.save === "ok" ? "저장되었습니다." : "주문 가능 시간이 아닙니다" }); end(true);
      }, opt.saveMs);
    },
  };
  W.top = W; W.window = W;
  if (opt.noise) setTimeout(() => { $.active++; setTimeout(() => { fire("ajaxSuccess"); $.active--; }, opt.noise.ms); }, opt.noise.at); // 조회와 상관없는 다른 요청
  const D = (() => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; })();
  const db = { ["input." + D]: { 가: { o: "5" }, 나: { o: "2" }, 다: { o: "3" } }, "master.order": { rows: [{ name: "가", code: "900001", vendor: "온세물류" }, { name: "나", code: "900002", vendor: "온세물류" }, { name: "다", code: "900003", vendor: "새싹농산" }] } };
  const ls = {};
  const ctx = { window: W, document: { currentScript: { src: "https://x/mis.js?agent=1" } }, localStorage: { getItem: (k) => ls[k] ?? null, setItem: (k, v) => { ls[k] = String(v); } },
    fetch: async () => ({ json: async () => ({ ok: true, data: db }) }), URL, setTimeout, clearTimeout, Date, console, alert() {}, prompt: () => null, Promise, Map, Set, JSON, Math, String, Number, Object, Array, parseFloat, isFinite, Error };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(REPO + "/mis.js", "utf8"), ctx);
  const fill = async () => { const t = Date.now(), r = await W.__misFill(true); r.ms = Date.now() - t; return r; };
  return { W, st, opt, db, D, fill, preopen: () => W.__misPreopen(), listeners: () => Object.values(ev).reduce((a, x) => a + x.length, 0) };
}

let pass = 0, fail = 0;
const ok = (c, name, extra) => { if (c) pass++; else fail++; console.log(`${c ? "✓" : "✗"} ${name}${extra ? " — " + extra : ""}`); };
const J = (x) => JSON.stringify(x);
const ALL = { 46492: { 900001: 5, 900002: 2 }, 49212: { 900003: 3 } };
const S = {
  async 기준() {
    const w = world(), r = await w.fill();
    ok(r.ok && r.saved === 3 && J(w.st.saved) === J(ALL), "기준: 3/3 저장 · MIS 값이 앱과 같음", `${r.ms}ms · ${J(r.tm)}`);
    ok(/^c+$/.test(r.tm.how), "주문그룹 4번 모두 '줄 묶음이 바뀜'으로 확인", r.tm.how);
    ok(J(r.known) === J({ 900001: 5, 900002: 2, 900003: 3 }) && !Object.keys(r.unsure).length, "맞춰진 값(known)에 3개 · 확인 못 한 것 없음");
    ok(w.listeners() === 0, "넣기가 끝나면 요청 세는 이벤트를 떼어 냄");
  },
  async 저장거절() {
    const w = world({ save: "reject" }), r = await w.fill();
    ok(!r.ok && r.saved === 0 && J(w.st.saved) === "{}", "저장이 거절되면 '확인 필요' (저장됨으로 안 봄)", String(r.text).split("\n").slice(0, 2).join(" | "));
    ok(!("900001" in r.known) && r.unsure["900001"] && r.unsure["900003"], "안 들어간 품목은 known 에 안 넣고 unsure 로");
  },
  async 저장거절_조회느림_요청안보임() {
    const w = world({ save: "reject", track: false, searchMs: 4000 }), r = await w.fill();
    ok(!r.ok && r.saved === 0, "요청이 안 보이고 다시 조회가 4초 걸려도 저장 전 화면 값을 '저장됨'으로 안 읽음 (예전: 3/3 저장으로 보고)", `${r.ms}ms · ${r.tm.how}`);
  },
  async 저장거절_다른요청이_오감() {
    const w = world({ save: "reject", track: false, searchMs: 2500, noise: { at: 4200, ms: 200 } }), r = await w.fill();
    ok(!r.ok && r.saved === 0, "조회와 상관없는 다른 요청이 끝난 것을 '다시 불러옴'으로 안 봄", r.tm.how);
  },
  async 로그인풀림() {
    const w = world({ save: "dead" }), r = await w.fill();
    ok(!r.ok && J(w.st.saved) === "{}" && /저장 확인 못 함/.test(r.text), "저장·다시 조회가 모두 오류로 끝나면 '저장 확인 못 함' (예전: 온세물류 2/2 저장으로 보고)", String(r.text).split("\n").slice(0, 3).join(" | "));
    ok(!("900001" in r.known) && !("900002" in r.known) && r.unsure["900001"] && r.unsure["900002"], "확인 못 한 품목은 known 에 안 넣음 (다음 전송 때 MIS 0을 '직접 고침'으로 보고 앱 발주를 지우지 않게)", J({ known: r.known, unsure: r.unsure }));
    ok(r.saved <= 1, "저장 수에 확인 못 한 품목을 안 셈", `saved ${r.saved}/${r.total}`);
  },
  async 줄묶음을_안바꾸는_MIS() {
    const w = world({ reuse: true }), r = await w.fill();
    ok(r.ok && J(w.st.saved) === J(ALL), "줄 묶음을 그대로 두고 고치는 MIS: 요청이 성공으로 끝난 것으로 확인 → 3/3", `${r.ms}ms · ${r.tm.how}`);
    const w2 = world({ reuse: true, save: "dead" }), r2 = await w2.fill();
    ok(!r2.ok && !("900001" in r2.known), "그런 MIS에서 다시 조회가 오류면 '저장됨'으로 안 봄", r2.tm.how);
  },
  async 저장이_7초() {
    const w = world({ saveMs: 7000 }), r = await w.fill();
    ok(r.ok && J(w.st.saved) === J(ALL), "저장이 7초 걸려도(요청이 보임) 끝날 때까지 기다렸다 확인 (예전: 6초에 그만 기다리고 '안 들어감')", `${r.ms}ms`);
  },
  async 늦은저장_뒤_다시전송() {
    // 저장 요청이 안 보이고 7초 걸림 → 3초에 그만 기다리고 다시 조회(저장 전 값) → '확인 필요'. 조금 뒤 MIS에는 실제로 저장됨(가 5)
    const w = world({ saveMs: 7000, track: false }), r1 = await w.fill();
    ok(!r1.ok && r1.unsure["900001"] && !("900001" in r1.known), "1차: 저장 확인 못 함 → known 에 0을 남기지 않고 unsure", J({ known: r1.known, unsure: r1.unsure }));
    await sleep(6000); // 늦은 저장이 끝남
    ok(J(w.st.saved) === J(ALL), "그 뒤 MIS에는 실제로 저장돼 있음 (가 5)");
    w.db.misKnown = { date: w.D, at: Date.now(), q: r1.known, u: r1.unsure }; w.db["input." + w.D].가.o = "6"; w.opt.saveMs = 200; w.opt.track = true;
    const r2 = await w.fill();
    ok(r2.ok && w.st.saved["46492"]["900001"] === 6 && !Object.keys(r2.adopt).length, "2차: 앱에서 가 5→6 → MIS 6 (예전: MIS 5를 '직접 고침'으로 보고 앱을 5로 되돌림)", J({ saved: w.st.saved, adopt: r2.adopt }));
    ok(r2.known["900001"] === 6 && !Object.keys(r2.unsure).length, "2차 뒤에는 known 6 · unsure 없음");
  },
  async MIS에서_직접고친값은_그대로() {
    const w = world(); w.st.saved = { 46492: { 900001: 9 } }; // 오늘 첫 전송 전에 MIS에 직접 9를 넣어 둠
    const r = await w.fill();
    ok(r.adopt.가 === 9 && w.st.saved["46492"]["900001"] === 9, "unsure 가 아닌 품목은 예전 규칙 그대로: MIS에서 직접 넣은 값을 따름 (앱 발주칸도 9)", J(r.adopt));
  },
  async 미리열기() {
    const w = world(); const pre = w.preopen(), r = await w.fill();
    ok(pre && r.ok && w.st.searches === 4, "미리 연 첫 그룹은 다시 조회하지 않음 (조회 4번)", `${r.ms}ms · 조회 ${w.st.searches}번 · ${r.tm.how}`);
  },
  async 미리열기_조회가_안먹힘() {
    const w = world({ lostOnce: true }); const pre = w.preopen(), r = await w.fill();
    ok(pre && r.ok && J(w.st.saved) === J(ALL) && /r1/.test(r.tm.how) && r.ms < 6000, "미리 열기의 조회가 안 나갔으면 2초 뒤 직접 다시 조회 → 3/3 (예전: 12초 기다리다 첫 그룹 품목을 통째로 못 찾음)", `${r.ms}ms · ${r.tm.how}`);
  },
  async 미리연_그룹이_빔() {
    const w = world({ empty: "46492" }); w.preopen(); await sleep(600); const r = await w.fill();
    ok(!r.ok && r.ms < 4000 && w.st.saved["49212"] && /못 찾은 품목 2개/.test(r.text), "빈 주문그룹은 바로 넘어감 (12초 안 기다림) · 못 찾은 품목 2개", `${r.ms}ms · ${r.tm.how}`);
  },
};
const only = process.argv[2];
for (const k of Object.keys(S)) if (!only || only === k) { try { await S[k](); } catch (e) { fail++; console.log(`✗ ${k} — 시험이 멈춤: ${e && e.stack ? e.stack.split("\n").slice(0, 3).join(" ") : e}`); } }
console.log(fail ? `실패 ${fail}개 / ${pass + fail}` : `모두 통과 (${pass}개)`);
process.exit(fail ? 1 : 0);
