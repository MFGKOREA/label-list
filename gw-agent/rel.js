// 솜씨(스크립트) 받기와 새 판 살피기 (2.0.0)
//  mis-agent.js · mis-sales.js · mis.js 는 GitHub Pages 에서 받는다. 받은 글의 지문(sha256)이 gw-rel.json 과 같을 때만 넣고,
//  다르거나 못 받으면 지난번에 확인한 정상본(이 PC에 남겨 둔 것) → 그것도 없으면 이 폴더의 kit/ 에 든 판을 쓴다.
//  gw-rel.json 이 아예 없는 때(옛 Pages)는 예전처럼 받은 그대로 쓴다.
const PAGES = "https://mfgkorea.github.io/label-list/";
const KIT = ["mis-agent.js", "mis-sales.js", "mis.js"];
const REL_KEY = null; // 서명 확인용 공개키(ECDSA P-256, JWK { kty, crv, x, y }). KM이 열쇠를 만들면 여기에 넣음. 없으면 서명은 안 봄
const HEX64 = /^[0-9a-f]{64}$/;
const relGet = async (name, ms) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch(PAGES + name + "?t=" + Date.now(), { signal: c.signal, cache: "no-store" }); return { code: r.status, buf: r.ok ? await r.arrayBuffer() : null }; } finally { clearTimeout(t); } };
const textOf = (buf) => new TextDecoder("utf-8").decode(buf);
// 서명: 지문 목록을 이름 차례로 이어 붙인 글에 대한 것 (열쇠가 없으면 건너뜀)
async function relSigned(rel, key = REL_KEY) {
  if (!key) return true;
  try {
    const k = await crypto.subtle.importKey("jwk", key, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    const msg = [rel.v, ...Object.keys(rel.files).sort().map((f) => f + " " + rel.files[f])].join("\n");
    return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, k, un64(String(rel.sig || "")), new TextEncoder().encode(msg));
  } catch (e) { return false; }
}
let relP = null, relAt = 0;
// 지문 목록 → { ok, rel } · 없음(404 = 옛 Pages) { ok:true, none:1 } · 못 받음·깨짐·서명 틀림 { ok:false }. 1분 동안은 다시 안 받음
function relRead(force) {
  if (relP && !force && Date.now() - relAt < 60e3) return relP;
  relAt = Date.now();
  return (relP = (async () => {
    try {
      const r = await relGet("gw-rel.json", 4e3);
      if (r.code === 404) return (await get("relSeen")).relSeen ? { ok: false, why: "지문 목록이 사라짐" } : { ok: true, none: 1 }; // 한 번이라도 있었으면 '없음'을 믿지 않음
      const rel = JSON.parse(textOf(r.buf));
      if (!rel || typeof rel.files !== "object" || !KIT.every((f) => HEX64.test(rel.files[f] || ""))) return { ok: false, why: "지문 목록이 이상함" };
      if (!(await relSigned(rel))) return { ok: false, why: "지문 목록의 서명이 다름" };
      await put({ relSeen: { v: String(rel.v || "").slice(0, 40), at: Date.now() } });
      return { ok: true, rel };
    } catch (e) { return { ok: false, why: "지문 목록을 못 받음" }; }
  })().then((x) => { if (!x.ok) relAt = Date.now() - 50e3; return x; })); // 못 받았으면 10초 뒤 다시
}
const goodOf = async (name) => { const k = "good:" + name, v = (await get(k))[k]; return v && v.text && HEX64.test(v.sha || "") && (await sha256(v.text)) === v.sha ? v : null; };
const kitOf = async (name) => { const r = await fetch(chrome.runtime.getURL("kit/" + name)); if (!r.ok) throw new Error("kit"); return await r.text(); };
// 스크립트 하나 → { text, from: new(확인한 새 판) · last(지난 정상본) · kit(폴더에 든 판) · plain(옛 Pages, 확인 없음), v, why }
async function scriptOf(name) {
  const [r, good] = await Promise.all([relRead(), goodOf(name).catch(() => null)]), rel = r.rel, want = rel && rel.files[name], old = rel && (rel.prev || {})[name];
  if (want && good && good.sha === want) return { text: good.text, from: "new", v: rel.v, why: "" }; // 이미 받아 확인해 둔 같은 판 → 다시 안 받음
  let why = r.ok ? "" : r.why;
  for (let i = 0; i < 2 && (r.ok || !good); i++) { // 지문 목록을 못 받았고 정상본이 있으면 바로 정상본으로
    try {
      const g = await relGet(name, 8e3); if (!g.buf) { why = why || `${name} 을 못 받음 (${g.code})`; break; }
      if (r.none) return { text: textOf(g.buf), from: "plain", v: "", why: "" };
      const sha = await sha256(g.buf);
      if (want && (sha === want || (HEX64.test(old || "") && sha === old))) { const text = textOf(g.buf); if (sha === want) await put({ ["good:" + name]: { text, sha, v: String(rel.v || "").slice(0, 40), at: Date.now() } }).catch(() => {}); return { text, from: "new", v: rel.v, why: "" }; }
      why = want ? `${name} 의 지문이 다름` : why; if (!want) break;
      await sleep(700); // 새 판을 올리는 몇 초 사이에는 앞뒤가 안 맞을 수 있음 → 한 번만 더
    } catch (e) { why = why || `${name} 을 못 받음`; }
  }
  if (good) return { text: good.text, from: "last", v: good.v, why };
  return { text: await kitOf(name), from: "kit", v: "kit " + VER, why };
}
// 페이지(MAIN)에 넣기: 확인한 글 그대로. 스크립트가 자기 주소의 표시(quiet=1 등)를 읽으므로 src 만 그 주소로 보이게 함
//  페이지 보안 규칙이 글 넣기를 막으면(표시가 안 남음) 예전 방식(주소로 넣기)에 지문 검사를 달아 다시 넣음
const runText = async (tabId, frameId, text, url) => {
  const r = await chrome.scripting.executeScript({
    target: { tabId, frameIds: [frameId || 0] }, world: "MAIN", args: [text, url],
    func: (text, url) => {
      const s = document.createElement("script"), m = "__gwIn" + Math.random().toString(36).slice(2);
      s.charset = "utf-8"; Object.defineProperty(s, "src", { value: url, configurable: true });
      s.textContent = `window.${m}=1;\n${text}`;
      (document.body || document.documentElement).appendChild(s);
      const ok = !!window[m]; try { delete window[m]; } catch (e) {} return ok;
    },
  });
  if (r && r[0] && r[0].result) return true;
  const integ = "sha256-" + b64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  await chrome.scripting.executeScript({ target: { tabId, frameIds: [frameId || 0] }, world: "MAIN", args: [url, integ], func: (u, i) => { const s = document.createElement("script"); s.charset = "utf-8"; s.crossOrigin = "anonymous"; s.integrity = i; s.src = u; (document.body || document.documentElement).appendChild(s); } });
  return false;
};
const PRE = {}; // 창이 열리는 동안 미리 받아 둠 { 이름: { at, p } }
const relPre = (...names) => names.forEach((n) => { if (!PRE[n] || Date.now() - PRE[n].at > 60e3) PRE[n] = { at: Date.now(), p: scriptOf(n).catch(() => null) }; });
const relTake = async (name) => { const p = PRE[name]; delete PRE[name]; const x = p && Date.now() - p.at < 5 * 60e3 ? await p.p : null; return x || scriptOf(name); };
// 한가할 때 세 스크립트의 정상본을 미리 받아 둠 → 전송 때 Pages 가 느리거나 죽어도 바로 씀 (하루 몇 번)
async function relKeep() { const r = await relRead(true); if (!r.rel) return; for (const n of KIT) await scriptOf(n).catch(() => {}); }

// ---- 폴더의 새 판 살피기: 파일을 덮어쓰기만 하면(사람 또는 지킴이) 스스로 다시 읽음 ----
//  크롬은 폴더를 바꾸고 다시 켜도 배경 코드는 옛것을 그대로 돌림(직접 돌려 확인: gw/maps/research.md 3절) → runtime.reload() 를 불러야 새 판이 됨
async function diskBuild() {
  try {
    const at = (f) => fetch(chrome.runtime.getURL(f) + "?t=" + Date.now(), { cache: "no-store" }), b = await (await at("build.json")).json();
    if (!b || !b.h || b.h === BUILD.h) return b && b.h ? { h: b.h, v: b.v, whole: true } : null;
    for (const f of Object.keys(b.files || {})) { const r = await at(f); if (!r.ok || (await sha256(await r.arrayBuffer())) !== b.files[f]) return { h: b.h, v: b.v, whole: false, bad: f }; }
    return { h: b.h, v: b.v, whole: Object.keys(b.files || {}).length > 0 };
  } catch (e) { return null; } // 덮어쓰는 중이라 못 읽음 → 다음에
}
