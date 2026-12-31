// Code.gs를 node에서 돌려 보는 가짜 Apps Script
import fs from "fs"; import vm from "vm"; import crypto from "crypto";
export function load(path) {
  class Sheet { constructor(n) { this.n = n; this.rows = []; } getName() { return this.n; }
    getLastRow() { return this.rows.length; } getMaxRows() { return Math.max(1000, this.rows.length); } insertRowsAfter() {} setFrozenRows() {} setNumberFormat() {}
    appendRow(r) { this.rows.push(r.slice()); }
    copyTo(to) { const c = new Sheet(this.n + " 사본"); c.rows = this.rows.map((r) => r.slice()); c.setName = (n) => { delete to.sheets[c.n]; c.n = n; to.sheets[n] = c; return c; }; c.hideSheet = () => c; to.sheets[c.n] = c; return c; }
    deleteRow(i) { this.rows.splice(i - 1, 1); } deleteRows(i, n) { this.rows.splice(i - 1, n); }
    getRange(r, c, nr = 1, nc = 1) { const sh = this; if (sh.n === "kv") stats.sheet++; return {
      getValues() { const out = []; for (let i = 0; i < nr; i++) { const row = sh.rows[r - 1 + i] || []; const o = []; for (let j = 0; j < nc; j++) o.push(row[c - 1 + j] ?? ""); out.push(o); } return out; },
      setValues(v) { v.forEach((row, i) => { const R = sh.rows[r - 1 + i] || (sh.rows[r - 1 + i] = []); row.forEach((x, j) => { R[c - 1 + j] = x; }); }); },
      clearContent() { for (let i = 0; i < nr; i++) { const R = sh.rows[r - 1 + i]; if (R) for (let j = 0; j < nc; j++) R[c - 1 + j] = ""; } } }; } }
  const ss = { sheets: {}, getSheetByName(n) { return this.sheets[n] || null; }, insertSheet(n) { return (this.sheets[n] = new Sheet(n)); }, getSheets() { return Object.values(this.sheets); }, deleteSheet(s) { delete this.sheets[s.n]; }, getId() { return "id"; } };
  const props = {}, cache = {}, till = {}, stats = { cacheHits: 0, readAll: 0, locks: 0, sheet: 0 }, hooks = {}; // hooks: 시험이 끼워 넣는 것 (sleep·lockBusy·cachePut·cacheRemove·now) · stats.sheet = 시트를 읽고 쓴 횟수
  const old = (k) => { if (hooks.now && till[k] <= hooks.now()) { delete cache[k]; delete till[k]; } }; // 캐시 유효 시간: hooks.now(가짜 시계)를 준 시험에서만
  const out = (t) => ({ t, setMimeType() { return this; } });
  const ctx = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, openById: () => ss, create: () => ss },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = String(v); }, getProperties: () => ({ ...props }), setProperties: (o) => { Object.entries(o).forEach(([k, v]) => { props[k] = String(v); }); } }) },
    CacheService: { getScriptCache: () => ({ get: (k) => { old(k); return cache[k] ?? null; }, put: (k, v, sec) => { if (hooks.cachePut) hooks.cachePut(k, v); if (String(v).length > 100000) throw new Error("big"); cache[k] = String(v); if (hooks.now) till[k] = hooks.now() + (sec || 600) * 1000; }, getAll: (ks) => { const o = {}; ks.forEach((k) => { old(k); if (k in cache) o[k] = cache[k]; }); stats.cacheHits++; return o; }, putAll: (o) => { Object.entries(o).forEach(([k, v]) => { if (String(v).length > 100000) throw new Error("big"); cache[k] = String(v); delete till[k]; }); },
      remove: (k) => { if (hooks.cacheRemove) hooks.cacheRemove(k); delete cache[k]; }, removeAll: (ks) => { ks.forEach((k) => { delete cache[k]; }); } }) },
    // 잠금: 가짜는 한 번에 한 요청만 돌므로 늘 잡힘. hooks.lockBusy = true 면 tryLock이 못 잡는 것으로(다른 쓰기가 도는 중) · stats.locks = 잡은 횟수
    LockService: { getUserLock: () => ({ tryLock: () => true, releaseLock() {} }), getScriptLock: () => ({ waitLock() { stats.locks++; }, tryLock() { if (hooks.lockBusy) return false; stats.locks++; return true; }, releaseLock() {} }) },
    ContentService: { createTextOutput: out, MimeType: { JSON: "json" } },
    UrlFetchApp: { fetch: (u, o) => { if (!ctx.__fetch) throw new Error("no fetch"); return ctx.__fetch(u, o); }, fetchAll: (L) => L.map((o) => { if (!ctx.__fetch) throw new Error("no fetch"); return ctx.__fetch(o.url, o); }) }, // 시험이 g.ctx.__fetch 로 가짜 응답을 줌
    HtmlService: {}, Utilities: { sleep(ms) { if (hooks.sleep) hooks.sleep(ms); }, formatDate: (d) => d.toISOString().slice(0, 10), DigestAlgorithm: { SHA_256: "sha256" }, Charset: { UTF_8: "utf8" }, getUuid: () => crypto.randomUUID(), computeDigest: (alg, v) => [...crypto.createHash(alg).update(String(v), "utf8").digest()].map((b) => (b > 127 ? b - 256 : b)) }, Session: { getScriptTimeZone: () => "Asia/Seoul" },
    console, JSON, Date, Math, Object, String, Number, Array, Error, RegExp,
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path, "utf8"), ctx);
  const ra = ctx.readAll_; ctx.readAll_ = (...a) => { stats.readAll++; return ra(...a); };
  // vm 안 함수가 서로 부를 때도 세려면 다시 바인딩
  vm.runInContext("const __ra = readAll_; readAll_ = function () { __stats.readAll++; return __ra.apply(this, arguments); };", Object.assign(ctx, { __stats: stats }));
  const get = (p) => JSON.parse(ctx.doGet({ parameter: p }).t);
  const post = (b) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(b) } }).t);
  // 기다렸다 답하기(status=1&wait=N&sig=…)를 밖에서 흉내: 가짜는 한 줄로 도는 코드라, 서버 안에서 되풀이하면(get) 그동안 시험 전체가 멈춤
  //  → 화면·확장을 붙이는 시험은 getAsync로: wait을 떼고 0.25초마다 같은 상태 함수를 다시 불러 sig가 바뀌거나 시간이 다 되면 답함
  const getAsync = async (p) => {
    if (!(p && p.status && p.wait && p.sig)) return get(p);
    const end = Date.now() + Math.min(25, Math.max(0, Number(p.wait) || 0)) * 1000, q = { w: "app", ...p }; delete q.wait; /* w: 기다리는 물음이었다는 표시 (안 붙이면 서버가 되풀이 물음을 매장 PC로 봄) */
    for (;;) { const r = get(q); if (!r.sig || r.sig !== p.sig || Date.now() >= end) return r; await new Promise((ok) => setTimeout(ok, 250)); }
  };
  // 시험 자료를 바로 심기 (요청을 안 거침): 서버가 받아 주지 않는 모양·시각의 전송 상태도 놓을 수 있게 (12/31 서버가 전송 상태를 지키기 시작)
  const plant = (k, v) => { ctx.write_(k, v); ctx.bump_(); };
  return { get, getAsync, post, plant, ctx, cache, props, stats, ss, hooks };
}
