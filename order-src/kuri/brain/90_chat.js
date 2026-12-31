// ---- 쿠리 두뇌 · 서버 (시트 · 캐시 · Claude · 저장) ----
// chat_ 가 글 · 사진 · 지식 열쇠를 확인한 뒤 부른다. 켜기: Code.gs 의 K2_ALL = true (그 전에는 시험 dry + v:2 만 새 두뇌로 답한다)

// 시트 읽기: 목차(키 · 조각 · 고친 시각)를 한 번 읽고, 값은 캐시에서 먼저 찾는다.
// 캐시 이름에 고친 시각이 들어가 값이 바뀌면 저절로 새로 읽는다. 읽는 사이 다른 폰이 저장해 줄이 밀릴 수 있어 키 이름을 다시 확인한다
function k2SheetKv_(stat) {
  const sh = sheet_(), c = CacheService.getScriptCache(), val = Object.create(null); let idx = null;
  const index = () => {
    const last = sh.getLastRow(), o = Object.create(null); idx = o; if (last < 2) return;
    const a = sh.getRange(2, 1, last - 1, 2).getValues(), u = sh.getRange(2, 4, last - 1, 1).getValues(); stat.rd += 2;
    a.forEach((r, i) => { const k = String(r[0] || ""); if (!k) return; const p = Number(r[1]) || 0; if (p === 0 || !o[k]) o[k] = { r: i + 2, n: 0, at: 0 }; o[k].n = i + 3 - o[k].r; o[k].at = Math.max(o[k].at, Number(u[i][0]) || k2At_(u[i][0])); });
  };
  const name = (k) => "k2v_" + idx[k].at + "_" + idx[k].n + "_" + k;
  const pack = (s) => { if (mirFits_(s)) return "J" + s; const z = "Z" + Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(s, "application/json", "v.json")).getBytes()); return z.length <= MIR_MAX_ ? z : ""; };
  const open = (s) => JSON.parse(s[0] === "Z" ? Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(s.slice(1)), "application/x-gzip")).getDataAsString("UTF-8") : s.slice(1));
  const sheetRead = (ks, retry) => {
    const bl = ks.map((k) => ({ k: k, r: idx[k].r, n: idx[k].n })).sort((a, b) => a.r - b.r), spans = [];
    bl.forEach((b) => { const s = spans[spans.length - 1]; if (s && b.r - s.end <= 2 && b.r + b.n - s.r <= 80) { s.bl.push(b); s.end = b.r + b.n; } else spans.push({ r: b.r, end: b.r + b.n, bl: [b] }); });
    const moved = [], put = {};
    spans.forEach((s) => {
      const v = sh.getRange(s.r, 1, s.end - s.r, 3).getValues(); stat.rd++;
      s.bl.forEach((b) => {
        const rows = v.slice(b.r - s.r, b.r - s.r + b.n);
        if (rows.some((x, i) => String(x[0]) !== b.k || (Number(x[1]) || 0) !== i)) { moved.push(b.k); return; }
        const json = rows.map((x) => String(x[2])).join(""); try { val[b.k] = JSON.parse(json); } catch (e) { val[b.k] = undefined; return; }
        if (idx[b.k].at) { try { const z = pack(json); if (z) put[name(b.k)] = z; } catch (e) { /* 캐시에 못 넣어도 읽기는 됨 */ } }
      });
    });
    if (Object.keys(put).length) { try { c.putAll(put, 21600); } catch (e) { /* */ } }
    if (moved.length) { if (retry) { index(); sheetRead(moved.filter((k) => idx[k]), false); } else { const x = readKeys_(moved); stat.rd += moved.length + 1; moved.forEach((k) => { val[k] = x[k]; }); } }
  };
  const need = (keys) => {
    if (!idx) index(); const miss = Array.from(new Set(keys)).filter((k) => !(k in val) && idx[k]); keys.forEach((k) => { if (!idx[k]) val[k] = undefined; }); if (!miss.length) return;
    let got = {}; try { got = c.getAll(miss.map(name)) || {}; } catch (e) { /* 캐시가 안 되면 시트에서 */ }
    const left = miss.filter((k) => { const s = got[name(k)]; if (s == null) return true; try { val[k] = open(s); stat.hit++; return false; } catch (e) { return true; } });
    if (left.length) { stat.miss += left.length; sheetRead(left, true); }
  };
  return { need: need, get: (k) => { if (!(k in val)) need([k]); return val[k]; }, has: (k) => { if (!idx) index(); return !!idx[k]; }, list: (p) => { if (!idx) index(); return Object.keys(idx).filter((k) => k.indexOf(p) === 0).sort(); } };
}
// 배운 값 캐시(요일 평균 등): 코드가 바뀌면 이름이 바뀌어 새로 계산한다
function k2Svc_() {
  const c = CacheService.getScriptCache(), n = (k) => ("k2c_" + BUILD + "_" + k).slice(0, 240);
  return { get: (k) => { const s = c.get(n(k)); return s == null ? null : JSON.parse(s); }, put: (k, v, sec) => { const s = JSON.stringify(v); if (mirFits_(s)) c.put(n(k), s, Math.min(21600, sec || 3600)); } };
}
// HR 보드의 합계(이름 없음 · 10분 캐시 · hrBrief_ 와 같은 자리). 못 받으면 까닭 글
function k2HrGet_() {
  const pr = PropertiesService.getScriptProperties(), tok = pr.getProperty("HR_BOARD_TOKEN") || "", c = CacheService.getScriptCache(), hit = c.get("kuriHR");
  if (hit) return JSON.parse(hit); if (!tok) return null;
  const r = UrlFetchApp.fetch((pr.getProperty("HR_BOARD_URL") || "https://hr-board-teal.vercel.app").replace(/\/+$/, "") + "/api/kuri", { headers: { Authorization: "Bearer " + tok }, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) return null; const h = JSON.parse(r.getContentText()), t = JSON.stringify(h); if (mirFits_(t)) c.put("kuriHR", t, 600); return h;
}
// 처음 읽을 때만 불러오는 칸(학습 조각 · HR 처럼 크거나 느린 것)
function k2Lazy_(E, k, f) { let v, on = false; Object.defineProperty(E, k, { get: () => { if (!on) { on = true; try { v = f(); } catch (e) { console.error(k, e); v = k === "chunks" ? [] : null; } } return v; } }); }

// in: { text, ctx, app, imgs, reimg, src, kk(지식 열쇠 맞음), man(매뉴얼 전문), docs(kb.docs 를 봐도 되는 폰), dry, b(요청 원문), props, key, max }
function k2Chat_(q) {
  const t0 = Date.now(), stat = { rd: 0, hit: 0, miss: 0, api: 0 }, props = q.props, dry = !!q.dry, b = q.b || {}, svc = CacheService.getScriptCache(), pickle = q.src === "pickle";
  // 같은 질문이 1분 안에 또 오면(피클이 두 번 보냄 · 두 번 누름) 앞 답을 그대로 준다. 앞엣것이 아직 도는 중이면 기다린다
  const dup = "k2q_" + kbHash_((pickle ? "p|" : "a|") + q.text + "|" + (q.imgs.length ? Date.now() : "")).slice(0, 40), seen = () => { try { return JSON.parse(svc.get(dup) || "null"); } catch (e) { return null; } };
  if (!dry) {
    let w = seen(); for (let i = 0; w && w.st === "run" && Date.now() - w.at < 60000 && i < 40; i++) { Utilities.sleep(1000); w = seen(); }
    if (w && w.st === "done" && Date.now() - w.at < 60000) return { ok: true, data: { boardChat: readKeys_(["boardChat"]).boardChat || { msgs: [] }, reply: w.reply, pk: 0, dv: 0, ck: 0, same: 1 }, ver: ver_(), used: k2Used_(props), max: q.max };
    svc.put(dup, JSON.stringify({ st: "run", at: Date.now() }), 90);
  }
  const kv = k2SheetKv_(stat); kv.need(["boardChat", "kuriMem", "forecast", "nowSales", "closeDay", "menuNow", "boardMemo"]);
  const app = q.app && typeof q.app === "object" && Number(q.app.v) >= 2 ? q.app : null;
  const E = k2Env_({ now: dry && Number(b.now) > 0 ? Number(b.now) : t0, kv: kv, app: app, ctx: q.ctx, core: "", mem: ((kv.get("kuriMem") || {}).items || []).filter((m) => m && m.t), hist: dry && b.nohist ? [] : dry && Array.isArray(b.hist) ? b.hist : (kv.get("boardChat") || {}).msgs || [], cache: k2Svc_(), src: pickle ? "pickle" : "app" });
  k2Lazy_(E, "core", () => String(kv.get("kb.core") || "")); k2Lazy_(E, "hr_", k2HrGet_);
  k2Lazy_(E, "chunks", () => { kv.need(["kb.chunks"].concat(q.docs ? ["kb.docs"] : [])); return (kv.get("kb.chunks") || []).concat(q.docs ? (kv.get("kb.docs") || []).filter((c) => !(q.man && /^쿠리 매뉴얼 지식/.test(String(c.t || "")))) : []); });
  E.guide = (t) => { try { return appPick_(t, ""); } catch (e) { return ""; } }; E.map = APP_MAP;
  let usage = null; const add = (u) => { if (!u) return; usage = usage || { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }; Object.keys(usage).forEach((k) => { usage[k] += Number(u[k]) || 0; }); };
  const S = { ms: () => Date.now() - t0, calc: calc_, guide: E.guide, kb: q.man ? { search: (t) => kbSearch_(q.man, t), read: (t) => kbRead_(q.man, t) } : null,
    call: (body) => { stat.api++; const r = k2Api_(q.key, body); if (r.d) add(r.d.usage); return r; }, act: (n, i) => k2Act_(n, i, q.text, dry), room: (n) => k2Room_(props, q.max, n), get usage() { return usage; } };
  const cfg = dry && b.cfg && typeof b.cfg === "object" ? k2Cfg_(b.cfg) : null;
  let R; try { R = k2Run_(E, q.text, { imgs: q.imgs, reimg: q.reimg, kb: !!q.man, brain: dry ? b.brain : "", cfg: cfg, noDirect: dry && b.noDirect, noFix: dry && b.noFix }, S); } catch (err) { if (!dry) svc.remove(dup); throw err; }
  if (R.err) { if (!dry) svc.remove(dup); return { ok: false, error: R.err }; }
  const sec = Math.round((Date.now() - t0) / 100) / 10, info = { path: R.path, tl: R.tl, k: R.U.k, ints: R.U.intents.slice(0, 3).map((x) => x.k + ":" + x.p), cover: R.U.cover, bad: R.bad, fixed: R.fixed || null, errs: R.P.errs || [], packs: R.P.packs.map((p) => p.id + ":" + p.x.length), rd: stat, sec: sec };
  if (dry) return { ok: true, data: Object.assign({ v: 2, reply: R.reply, model: R.model, usage: usage, acts: R.acts }, info, b.show ? { data: k2PackTexts_(R.P) } : {}), used: k2Used_(props), max: q.max };
  try { svc.put(dup, JSON.stringify({ st: "done", at: Date.now(), reply: R.reply.slice(0, 20000) }), 90); } catch (e) { svc.remove(dup); }
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const cur = readKeys_(["boardChat"]).boardChat || {}, a = R.acts;
    const list = (Array.isArray(cur.msgs) ? cur.msgs : []).concat([Object.assign({ r: "u", t: q.text, at: t0 }, q.imgs.length && !q.reimg ? { img: q.imgs.length } : {}, pickle ? { src: "pickle" } : {}),
      Object.assign({ r: "a", t: R.reply, at: Date.now(), m: R.model || "code" }, a.pk ? { pk: a.pk } : {}, a.dv ? { dv: a.dv } : {}, a.ck ? { ck: a.ck } : {}, R.path === "deep" ? { bd: 1 } : {}, a.mm ? { mm: a.mm } : {})]).slice(-CHAT_KEEP), val = { msgs: list, at: Date.now() };
    write_("boardChat", val); try { SpreadsheetApp.flush(); } catch (err) { /* */ }
    return { ok: true, data: { boardChat: val, reply: R.reply, pk: a.pk, dv: a.dv, ck: a.ck }, ver: bump_(), used: k2Used_(props), max: q.max };
  } finally { lock.releaseLock(); }
}
// 하루 질문 수: 모델을 부르는 질문만 센다. n = 1 쓰기(남았으면 true) · -1 되돌리기(모델이 답을 못 줌)
function k2Used_(props) { return props.getProperty("CHAT_DAY") === today_() ? Number(props.getProperty("CHAT_N")) || 0 : 0; }
function k2Room_(props, max, n) {
  const lk = LockService.getScriptLock(); lk.waitLock(20000);
  try { const u = k2Used_(props); if (n > 0 && u >= max) return false; props.setProperty("CHAT_DAY", today_()); props.setProperty("CHAT_N", String(Math.max(0, u + n))); return true; } finally { lk.releaseLock(); }
}
// 시험에서 두뇌 설정을 바꿔 견줄 때: 정해진 칸만 받는다
function k2Cfg_(c) {
  const out = {}; ["fast", "deep"].forEach((k) => { const x = c[k]; if (!x || typeof x !== "object") return; const o = out[k] = {};
    if (/^claude-[a-z]+-[0-9-]+$/.test(String(x.model || ""))) o.model = String(x.model); if (/^(low|medium|high)$/.test(String(x.effort || ""))) o.effort = String(x.effort);
    if (x.thinking === "adaptive") o.thinking = { type: "adaptive" }; if (x.thinking === "between_tools") o.thinking = { type: "between_tools" }; if (x.thinking === "none") o.thinking = null; });
  return out;
}
function k2Api_(key, body) {
  let res; try { res = UrlFetchApp.fetch("https://api.anthropic.com/v1/messages", { method: "post", contentType: "application/json", muteHttpExceptions: true, headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-beta": "server-side-fallback-2026-07-01" }, payload: JSON.stringify(body) }); }
  catch (err) { console.error(err); return { err: "쿠리와 연결하지 못했어요 · 잠시 뒤 다시 물어봐 주세요.", retry: 1 }; }
  const code = res.getResponseCode(), raw = res.getContentText() || "{}"; let d = {}; try { d = JSON.parse(raw); } catch (err) { /* */ }
  if (code === 200) return { d: d }; console.error("k2 " + code + " " + raw.slice(0, 500));
  return { retry: code === 429 || code >= 500 ? 1 : 0, code: code, detail: raw.slice(0, 300), err: code === 401 ? "키가 맞지 않아요(CLAUDE_KEY 확인)." : code === 429 ? "요청이 많아요 · 1분 뒤 다시 물어봐 주세요." : code >= 500 ? "Claude 서버가 바빠요 · 잠시 뒤 다시 물어봐 주세요." : code === 400 && /credit|balance/i.test(raw) ? "API 크레딧이 부족해요(KM 확인)." : "요청 오류 " + code + "." };
}
// 밖으로 나가는 일: 보내기 · 접수 · 기억. 결과 글 + 무엇을 했는지(done)
function k2Act_(n, i, text, dry) {
  if (dry) return { text: "(시험이라 실제로 하지는 않음 · 된 것으로 보고 답함)", done: { pickle_send: "pk", dev_request: "dv", claude_ask: "ck", remember: "mm", forget: "mm" }[n] };
  if (n === "pickle_send") { const id = pickleBoxAdd_(i.kind, i.text, text); return { text: "피클 우편함에 넣음(" + id + ")", done: "pk" }; }
  if (n === "remember") { const r = memAdd_(i.text, text); return r.err ? { text: "못 함: " + r.err } : { text: r.dup ? "이미 기억하고 있던 것" : "기억함", done: "mm" }; }
  if (n === "forget") { const r = memDel_(i.id); return r.err ? { text: "못 함: " + r.err } : { text: "지움", done: "mm" }; }
  const ask = n === "claude_ask", t = String(i.text || "").trim(), r = devBoxAdd_(ask ? { title: "질문: " + t.replace(/\s+/g, " ").slice(0, 40), text: t.length >= 10 ? t : t + " (묻는 사람: " + text.slice(0, 200) + ")", kind: "질문" } : i, text);
  if (r.err) return { text: "못 함: " + r.err };
  return ask ? { text: "클로드에게 보냄" + (r.dup ? " · 같은 질문이 이미 가 있음" : "") + " · 답은 보통 1시간 안에 이 창으로 옴", done: "ck" } : { text: "수정 요청 " + r.id.slice(1) + "번으로 " + (r.dup ? "이미 접수돼 있음" : "접수함") + " · 클로드가 KM 승인을 받아 고침", done: "dv" };
}
