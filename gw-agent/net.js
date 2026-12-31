// 발주앱 시트와 말하는 길 한 곳 (2.0.0)
//  ① 오류 답을 '요청 없음'과 나눔: 못 읽으면 예외 → 부르는 쪽은 '다음에 다시'. 예전엔 오류 답도 빈 상태({})로 봐서 도는 전송을 맡은 적 없는 것으로 여길 수 있었음
//  ② 쓰기는 '아직 내 것이고 그 상태일 때만'(if). 통째로 덮지 않음
//  ③ 서버가 지문(sig)을 주면 바뀔 때까지 붙들고 기다렸다 받음 → 폰에서 누른 것을 바로 앎. 한 번에 하나만. 급하면 nudge() 로 깨움
//  ④ 모든 쓰기에 이 PC의 표(gwTk)를 실음 (보내기 잠금을 켜면 등록된 PC만 쓸 수 있음). 표는 시트·기록에 안 남김
const get = (k) => chrome.storage.local.get(k);
const put = (o) => chrome.storage.local.set(o);
const NET = { sig: "", lock: "", build: "", d: null, at: 0, fail: 0, why: "", say: "", ctl: null, woke: 0, slow: 0, noWait: 0 };
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const sha256 = async (v) => hex(await crypto.subtle.digest("SHA-256", typeof v === "string" ? new TextEncoder().encode(v) : v));
let tkP = null;
const myTk = () => (tkP = tkP || (async () => { const { gwTk } = await get("gwTk"); if (/^[0-9a-f]{64}$/.test(gwTk || "")) return gwTk; const t = hex(crypto.getRandomValues(new Uint8Array(32))); await put({ gwTk: t }); return t; })().catch(() => { tkP = null; return ""; }));

const netGet = async (url, ms = 15e3) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { return await (await fetch(url, { signal: c.signal })).json(); } finally { clearTimeout(t); } };
// 쓰기 → 답 그대로. 끊김·HTML 답이면 { ok:false, why } (예외를 던지지 않음)
async function netPost(body, ms = 25e3) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    const tk = await myTk(), r = await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(tk ? { ...body, tk } : body), signal: c.signal });
    const j = JSON.parse(await r.text());
    if (j && j.lock === true) { NET.why = "lock"; NET.say = "이 PC가 아직 등록되지 않음"; }
    return j && typeof j === "object" ? j : { ok: false, why: "html" };
  } catch (e) { return { ok: false, why: e instanceof SyntaxError ? "html" : "net" }; } finally { clearTimeout(t); }
}
const post = (key, value) => netPost({ action: "set", key, value });
const postOk = async (key, value) => !!(await netPost({ action: "set", key, value })).ok; // 쓰고 응답(ok)까지 확인
// 바뀐 칸만. iff = 지금 시트가 이 값일 때만 씀 → "ok" 적힘 · "skip" 그새 바뀌어 안 적음(내 것이 아님) · "" 못 적음(다음에 다시)
async function postMerge(key, patch, iff, more) {
  const r = await netPost({ action: "merge", key, patch, ...(iff ? { if: iff } : {}), ...(more || {}) });
  return !r.ok ? "" : r.skipped || r.kept ? "skip" : "ok";
}
const nudge = () => { if (NET.ctl) { NET.woke = 1; NET.ctl.abort(); } }; // 기다리던 확인을 깨움 (바로 다시 묻게)
// 상태 읽기. wait = 서버가 붙들고 기다려 줄 초(지문이 있을 때만). 못 읽으면 예외 { why: net·html·err·key·lock·woke }
async function readStatus(wait = 0) {
  const w = wait && NET.sig && Date.now() > NET.noWait ? Math.min(25, wait) : 0, c = new AbortController(), t = setTimeout(() => c.abort(), w ? Math.min(28e3, w * 1e3 + 10e3) : 15e3); // 크롬은 답이 30초 넘게 안 오면 배경을 끊음 → 그 전에 내가 끊음
  if (w) { NET.ctl = c; NET.woke = 0; }
  try {
    const r = await fetch(`${API}?api=1&status=1&w=pc${w ? `&wait=${w}&sig=${encodeURIComponent(NET.sig)}` : ""}&t=${Date.now()}`, { signal: c.signal });
    const body = await r.text(); let v = null; try { v = JSON.parse(body); } catch (e) {}
    const a = GWC.extAns(v);
    if (!a.ok) throw Object.assign(new Error(a.say), { why: a.why });
    if (w) NET.slow = 0;
    Object.assign(NET, { sig: a.sig, lock: a.lock, build: a.build, d: a.d, at: Date.now(), fail: 0, why: "", say: "" });
    return a.d;
  } catch (e) {
    if (w && NET.woke) throw Object.assign(new Error("깨움"), { why: "woke" }); // 내가 깨운 것은 실패로 세지 않음
    if (w && ++NET.slow >= 2) { NET.slow = 0; NET.noWait = Date.now() + 30 * 60e3; } // 기다리기가 두 번 이어 끊기면(회선·서버 사정) 30분 동안은 예전처럼 짧게 물음
    NET.fail++; NET.why = e.why || "net"; NET.say = e.why ? e.message : "시트에 연결 안 됨 (매장 인터넷 확인)";
    throw Object.assign(new Error(NET.say), { why: NET.why });
  } finally { clearTimeout(t); if (NET.ctl === c) NET.ctl = null; }
}
