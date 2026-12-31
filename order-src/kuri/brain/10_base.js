// ---- 쿠리 두뇌 · 바탕 (글자 · 수 · 날짜 · 환경) ----
// 이 묶음의 함수·상수 이름은 모두 k2 로 시작하고 함수는 _ 로 끝난다(Code.gs 의 다른 이름과 안 겹치게).
// 구글 서비스(시트 · 캐시 · 인터넷)는 90_chat.js 에서만 쓴다. 나머지는 순수 함수라 시험에서 그대로 돌아간다.

// ---------- 글자 ----------
const K2_CHO = Array.from("ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"), K2_JUNG = Array.from("ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ"), K2_JONG = [""].concat(Array.from("ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ"));
// 자모로 풀기: "갈비" → "ㄱㅏㄹㅂㅣ" (오타 거리는 자모로 잼)
function k2Jamo_(s) {
  let o = "";
  for (const ch of String(s)) { const c = ch.charCodeAt(0) - 0xac00; o += c >= 0 && c < 11172 ? K2_CHO[Math.floor(c / 588)] + K2_JUNG[Math.floor((c % 588) / 28)] + K2_JONG[c % 28] : ch; }
  return o;
}
// 이름 고르게: 소문자 · 기호와 띄어쓰기 없앰 · 표기 흔들림 통일(쉬→시, 컬→콜, 수프→스프). 견줄 때만 쓰고 화면에는 원래 이름을 보인다
function k2N_(s) {
  return String(s == null ? "" : s).replace(/&amp;/g, "&").replace(/&#0?38;/g, "&").replace(/½/g, "1/2").toLowerCase().replace(/[^0-9a-z가-힣]/g, "").replace(/수프/g, "스프").replace(/쉬/g, "시").replace(/컬/g, "콜");
}
// p 가 t 의 어느 부분과 가장 비슷한가: 편집 거리(t 의 앞뒤는 공짜). 자모로 푼 글끼리 넣는다
function k2Sub_(p, t) {
  const m = p.length, n = t.length; let prev = []; for (let i = 0; i <= m; i++) prev.push(i);
  let best = prev[m];
  for (let j = 1; j <= n; j++) {
    const cur = [0], c = t[j - 1];
    for (let i = 1; i <= m; i++) cur[i] = Math.min(prev[i] + 1, cur[i - 1] + 1, prev[i - 1] + (p[i - 1] === c ? 0 : 1));
    if (cur[m] < best) best = cur[m];
    prev = cur;
  }
  return best;
}
// 온 글자 편집 거리
function k2Ed_(a, b) {
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let prev = []; for (let i = 0; i <= m; i++) prev.push(i);
  for (let j = 1; j <= n; j++) { const cur = [j], c = b[j - 1]; for (let i = 1; i <= m; i++) cur[i] = Math.min(prev[i] + 1, cur[i - 1] + 1, prev[i - 1] + (a[i - 1] === c ? 0 : 1)); prev = cur; }
  return prev[m];
}
// 조사 떼기: "안심이랑" → "안심". 두 글자 넘게 남을 때만 뗀다
const K2_JOSA = /(으로는|에서는|까지는|부터는|이랑은|에게는|으로|에서|부터|까지|보다|처럼|한테|에게|이랑|이나|이야|이에요|예요|인데|이고|은요|는요|하고|마다|밖에|라고|은|는|이|가|을|를|도|만|의|에|로|랑|과|와|요|야|나)$/;
function k2Josa_(w) { const x = String(w), y = x.replace(K2_JOSA, ""); return y.length >= 2 || (y.length === 1 && /^[가-힣]$/.test(y) && x.length - y.length >= 2) ? y : x; }
// 질문을 낱말로: [{ t: 적힌 그대로, n: 고른 글자(k2N_), b: 조사 뗀 고른 글자, s: 시작 자리, e: 끝 자리 }]
function k2Toks_(q) {
  const out = [], re = /[0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ]+(?:[.,:\/][0-9]+)*/g, src = String(q || ""); let m;
  while ((m = re.exec(src))) out.push({ t: m[0], n: k2N_(m[0]), b: k2N_(k2Josa_(m[0])), s: m.index, e: m.index + m[0].length });
  return out;
}

// ---------- 수 ----------
// 천 단위 쉼표 + 소수 dg 자리(끝 0 버림): 1234567.5 → "1,234,567.5"
function k2Num_(v, dg) {
  const n = Number(v); if (v === "" || v == null || !isFinite(n)) return "-";
  const neg = n < 0; let s = Math.abs(n).toFixed(dg == null ? 0 : dg); if (s.indexOf(".") >= 0) s = s.replace(/0+$/, "").replace(/\.$/, "");
  const p = s.split("."); if (neg && !/[1-9]/.test(s)) return s;
  return (neg ? "-" : "") + p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (p[1] ? "." + p[1] : "");
}
// 수량: 소수 둘째 자리까지(13.5 · 10 · 0.25)
function k2Q_(v) { return k2Num_(v, 2); }
// 돈(원): 12345678 → "1,235만원"
function k2Man_(v) { const n = Number(v); return v === "" || v == null || !isFinite(n) ? "-" : Math.round(n / 1e4).toLocaleString("en-US") + "만원"; }
// a 가 b 보다 몇 % 많은가: "+12.3%" (b 가 0 이면 "-")
function k2Pct_(a, b, dg) { const x = Number(a), y = Number(b); if (!(y > 0) || !isFinite(x)) return "-"; const r = (x / y - 1) * 100, d = dg == null ? 1 : dg, s = Math.abs(r).toFixed(d); return (/[1-9]/.test(s) ? (r > 0 ? "+" : "-") : "") + s.replace(/\.0+$/, "") + "%"; }
// 글자·숫자 → 수 ("" · null · 이상한 글자 = NaN)
function k2V_(v) { if (v === "" || v == null) return NaN; const n = Number(typeof v === "string" ? v.replace(/,/g, "").trim() : v); return isFinite(n) ? n : NaN; }
const k2Sum_ = (a) => a.reduce((p, q) => p + q, 0);
const k2Avg_ = (a) => (a.length ? k2Sum_(a) / a.length : NaN);
function k2Med_(a) { if (!a.length) return NaN; const s = a.slice().sort((x, y) => x - y), h = Math.floor(s.length / 2); return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; }

// ---------- 날짜 (모두 한국 날짜 글자 "YYYY-MM-DD") ----------
const K2_W = "일월화수목금토";
const k2IsDay_ = (d) => /^\d{4}-\d\d-\d\d$/.test(String(d || "")) && !isNaN(Date.parse(d + "T00:00:00Z"));
const k2T_ = (d) => Date.parse(d + "T00:00:00Z");
const k2Add_ = (d, n) => new Date(k2T_(d) + n * 864e5).toISOString().slice(0, 10);
const k2Diff_ = (a, b) => Math.round((k2T_(b) - k2T_(a)) / 864e5); // a → b 며칠
const k2Dow_ = (d) => new Date(k2T_(d)).getUTCDay(); // 0 = 일
const k2W_ = (d) => K2_W[k2Dow_(d)];
const k2Md_ = (d) => Number(d.slice(5, 7)) + "/" + Number(d.slice(8, 10)) + "(" + k2W_(d) + ")"; // "1/1(금)"
const k2Mon_ = (d) => k2Add_(d, -((k2Dow_(d) + 6) % 7)); // 그 주 월요일
function k2Range_(a, b, max) { const o = [], lo = a <= b ? a : b, hi = a <= b ? b : a; for (let d = lo; d <= hi && o.length < (max || 400); d = k2Add_(d, 1)) o.push(d); return o; }
// 시각(ms) → 한국 날짜 · 시각 글자
const k2Kst_ = (ms) => new Date(Number(ms) + 9 * 36e5).toISOString();
const k2Ymd_ = (ms) => k2Kst_(ms).slice(0, 10);
const k2Hm_ = (ms) => k2Kst_(ms).slice(11, 16);
const k2Hr_ = (ms) => Number(k2Kst_(ms).slice(11, 13)) + Number(k2Kst_(ms).slice(14, 16)) / 60;
// 시트의 시각 칸(숫자 · 숫자 글자 · ISO · "YYYY-MM-DD HH:mm") → ms. 못 읽으면 0. 표준시 표시가 없으면 한국 시각
function k2At_(x) {
  if (x == null || x === "") return 0; const n = Number(x); if (isFinite(n) && n > 0) return n;
  const s = String(x).trim(), m = /^(\d{4}-\d\d-\d\d)(?:[T ](\d\d:\d\d)(:\d\d(?:\.\d+)?)?)?$/.exec(s);
  const t = Date.parse(m ? m[1] + "T" + (m[2] || "00:00") + (m[3] || ":00") + "+09:00" : s);
  return isFinite(t) ? t : 0;
}
// 받은 시각 표시: 오늘이면 "21:10", 다른 날이면 "12/30 21:10"
const k2When_ = (E, ms) => { const t = k2At_(ms); if (!t) return ""; const d = k2Ymd_(t); return (d === E.today ? "" : Number(d.slice(5, 7)) + "/" + Number(d.slice(8, 10)) + " ") + k2Hm_(t); };

// ---------- 환경 E ----------
// E = 질문 하나를 푸는 동안 모두가 함께 보는 것. o: { now(ms), kv, app, ctx, core, chunks, mem, hist, cache, src }
//  app = 폰이 보낸 계산 값(chatApp 의 JSON) · ctx = 예전 폰이 보내는 글 · core = 매장 규칙 글 · chunks = 학습 조각 · mem = 매장이 가르친 말 [{id,t,at,q}] · hist = 지난 대화 [{r:"u"|"a", t, at, src}]
//  kv = 시트 값 읽기(읽기 전용): need(keys) 한꺼번에 불러오기 → get(key) · has(key) · list("misOrder.") → 그 앞글자의 키 이름들(차례대로)
//   서버에서는 시트를 여러 번 여는 것이 느리므로, 쓰기 전에 필요한 키를 need 로 한 번에 불러온다.
function k2Env_(o) {
  const now = Number(o.now), today = k2Ymd_(now), hr = k2Hr_(now);
  return { now: now, today: today, hm: k2Hm_(now), hr: hr, dow: k2Dow_(today), night: hr < 5, src: o.src || "app",
    kv: o.kv, app: o.app || null, ctx: String(o.ctx || ""), core: String(o.core || ""), chunks: Array.isArray(o.chunks) ? o.chunks : [], mem: Array.isArray(o.mem) ? o.mem : [], hist: Array.isArray(o.hist) ? o.hist : [], cache: o.cache || null, memo: Object.create(null) };
}
// 몇 시간 동안 두고 쓰는 계산(학습한 평균 등): cache 가 없으면 이번 질문 안에서만 기억. name 에는 결과가 달라지는 것(날짜 등)을 모두 넣는다
function k2Cached_(E, name, sec, f) {
  return k2Once_(E, "c|" + name, () => {
    if (E.cache) { try { const v = E.cache.get(name); if (v != null) return v; } catch (e) { /* 캐시가 안 되면 그냥 계산 */ } }
    const v = f(); if (E.cache && v != null) { try { E.cache.put(name, v, sec); } catch (e) { /* */ } }
    return v;
  });
}
// 한 질문 안에서 한 번만 계산: k2Once_(E, "이름", () => 값)
function k2Once_(E, name, f) { if (!(name in E.memo)) E.memo[name] = f(); return E.memo[name]; }
// 평범한 객체 { 키: 값 } → kv (시험용 · 작은 묶음용)
function k2KvOf_(data) {
  const has = (k) => Object.prototype.hasOwnProperty.call(data, k);
  return { need: () => {}, get: (k) => (has(k) ? data[k] : undefined), has: has, list: (p) => Object.keys(data).filter((k) => k.indexOf(p) === 0).sort() };
}
// 자주 쓰는 읽기: 없는 키 · 이상한 모양이어도 안 깨지게
const k2Obj_ = (E, k) => { const v = E.kv.get(k); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; };
const k2Rows_ = (E, k) => { const v = E.kv.get(k), r = Array.isArray(v) ? v : v && v.rows; return Array.isArray(r) ? r.filter((x) => x && typeof x === "object") : []; };
// 받침에 맞는 조사: k2J_("안심","은는") → "안심은" · k2J_("등심","이가") · k2J_("소스","을를") · 200g 은 그램이라 "200g은"
function k2J_(w, pair) { const t = String(w).replace(/[)\]\s"']+$/, ""), c = t.slice(-1), x = c.charCodeAt(0) - 0xac00, fin = x >= 0 && x < 11172 ? x % 28 > 0 : /[013678lmnr]$/i.test(c) || /[\dkm]g$/i.test(t); return w + (fin ? pair[0] : pair[1]); }
