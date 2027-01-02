(() => {
  "use strict";
  // GW 공통 규칙: 서버·매장 PC와 같은 판단을 쓰게 order-src/gw/core 를 tools/gw_core.py 가 아래에 넣음 (손으로 고치지 않음) → GWC.이름
  /* <GW_CORE 00 10 20 30 40 50 60 70 74 77> 자동으로 넣은 글: order-src/gw/core 를 고치고 python3 tools/gw_core.py (직접 고치지 말 것) */
var GWC = (function () {
const DAY = 864e5;
const KST = 9 * 3600e3;
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const arr = (v) => (Array.isArray(v) ? v : []);
const str = (v) => (v == null ? "" : String(v));
const pad2 = (n) => String(n).padStart(2, "0");
const UNIT = { "천원": 1e3, "만원": 1e4, "백만원": 1e6 };
function num(v) {
  if (typeof v === "number") return isFinite(v) ? { v: v, ok: true } : { v: null, ok: false };
  let s = str(v).replace(/[\s\u00a0\u3000]/g, "").replace(/[\uff10-\uff19]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
  if (!s) return { v: null, ok: true, empty: 1 };
  if (/^[-–—]$/.test(s)) return { v: null, ok: true, empty: 1 }; /* 빈칸 대신 줄 하나를 긋는 표 */
  let neg = false, mul = 1;
  const par = /^[(（](.+)[)）]$/.exec(s); if (par) { neg = true; s = par[1]; }
  if (/^[△▲\-−–]/.test(s)) { neg = !neg || !!par; s = s.slice(1); }
  s = s.replace(/^\+/, "").replace(/[₩￦\\]/g, "");
  const u = /(백만원|만원|천원)$/.exec(s); if (u) { mul = UNIT[u[1]]; s = s.slice(0, -u[1].length); }
  s = s.replace(/원$/, "");
  const pct = /%$/.test(s); if (pct) s = s.slice(0, -1);
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
  else if (/^\d{1,3}(\.\d{3}){2,}$/.test(s)) s = s.replace(/\./g, "");
  else if (/,/.test(s)) { if (!/^\d+(,\d+)*(\.\d+)?$/.test(s)) return { v: null, ok: false }; s = s.replace(/,/g, ""); }
  if (!/^(\d+(\.\d+)?|\.\d+)$/.test(s)) return { v: null, ok: false };
  const n = parseFloat(s) * mul;
  return { v: neg && n ? -n : n, ok: true, ...(pct ? { pct: 1 } : {}) };
}
const n0 = (v) => { const r = num(v); return r.ok && r.v != null ? r.v : 0; };
const utc = (d) => Date.parse(d + "T00:00:00Z");
const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(str(d)) && !isNaN(utc(d)) && new Date(utc(d)).toISOString().slice(0, 10) === d;
const addDay = (d, n) => dayNo(Math.floor(utc(d) / DAY) + n);
const diffDay = (a, b) => Math.round((utc(b) - utc(a)) / DAY); /* b − a */
const dow = (d) => new Date(utc(d)).getUTCDay(); /* 0 일 … 6 토 */
const DOW = ["일", "월", "화", "수", "목", "금", "토"];
const days = (from, to, max) => { const out = []; for (let d = from; d <= to && out.length < (max || 400); d = addDay(d, 1)) out.push(d); return out; };
const md = (d) => (isDay(d) ? `${+d.slice(5, 7)}/${+d.slice(8)}` : str(d));
const mdw = (d) => (isDay(d) ? `${md(d)}(${DOW[dow(d)]})` : str(d));
function day(v, from, to) {
  if (v instanceof Date) return isNaN(v) ? "" : new Date(v.getTime() + KST).toISOString().slice(0, 10);
  const s = str(v).trim(); if (!s) return "";
  const ok = (y, m, d) => { const x = `${y}-${pad2(m)}-${pad2(d)}`; return isDay(x) ? x : ""; };
  let m = /^(\d{4})(\d{2})(\d{2})(\d{4}|\d{6})?(?!\d)/.exec(s); if (m) return ok(m[1], m[2], m[3]);
  m = /^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})(?!\d)/.exec(s); if (m) return ok(m[1], m[2], m[3]);
  m = /^(\d{2})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})(?!\d)/.exec(s); if (m) return ok("20" + m[1], m[2], m[3]);
  m = /^(\d{1,2})\s*[-./월]\s*(\d{1,2})(?!\d)/.exec(s); if (!m) return "";
  const ref = isDay(to) ? to : isDay(from) ? from : ""; if (!ref) return "";
  const y = +ref.slice(0, 4), cand = [y - 1, y, y + 1].map((k) => ok(k, m[1], m[2])).filter(Boolean);
  const inside = cand.filter((x) => (!isDay(from) || x >= from) && (!isDay(to) || x <= to));
  return (inside.length ? inside : cand).sort((a, b) => Math.abs(diffDay(a, ref)) - Math.abs(diffDay(b, ref)))[0] || "";
}
const DAY_S = {}; /* 날 번호 → "YYYY-MM-DD". 기록 300줄을 볼 때마다 같은 날을 수천 번 물어 상태 답이 느려짐 → 한 번만 만듦 */
const dayNo = (n) => DAY_S[n] || (DAY_S[n] = new Date(n * DAY).toISOString().slice(0, 10));
const kst = (ms) => { const x = (ms == null ? Date.now() : +ms) + KST, n = Math.floor(x / DAY), hm = Math.floor((x - n * DAY) / 60e3); return { day: dayNo(n), hm: hm, t: minT(hm), dow: (((n + 4) % 7) + 7) % 7 }; };
const hhmm = (ms) => kst(ms).t;
const toMin = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(str(t)); return m ? +m[1] * 60 + +m[2] : null; };
const minT = (n) => `${pad2(Math.floor(n / 60) % 24)}:${pad2(Math.round(n) % 60)}`;
const atK = (d, hm) => utc(d) - KST + hm * 60e3; /* 한국 날짜 d 의 hm 분 → ms */
function hash(s) {
  s = str(s); let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
const nums = (a) => arr(a).filter((x) => typeof x === "number" && isFinite(x)).sort((x, y) => x - y);
const quant = (a, q) => { const s = nums(a); if (!s.length) return null; const p = (s.length - 1) * q, i = Math.floor(p); return s[i] + (s[Math.min(s.length - 1, i + 1)] - s[i]) * (p - i); };
const med = (a) => quant(a, 0.5);
const mad = (a) => { const m = med(a); return m == null ? null : med(nums(a).map((x) => Math.abs(x - m))); };
const comma = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const man = (n) => { const x = Math.round(n / 1e4), s = x < 0 ? "-" : "", y = Math.abs(x); return y >= 1e4 ? `${s}${comma(Math.floor(y / 1e4))}억${y % 1e4 ? " " + comma(y % 1e4) + "만" : ""}` : `${s}${comma(y)}만`; };
const pct = (x, d) => `${(Math.round(x * 100 * Math.pow(10, d == null ? 1 : d)) / Math.pow(10, d == null ? 1 : d)).toFixed(d == null ? 1 : d)}%`;
const dur = (ms) => { const s = Math.round(ms / 1000); return s < 60 ? `${s}초` : s < 3600 ? `${Math.floor(s / 60)}분${s % 60 && s < 600 ? " " + (s % 60) + "초" : ""}` : `${Math.floor(s / 3600)}시간${Math.floor((s % 3600) / 60) ? " " + Math.floor((s % 3600) / 60) + "분" : ""}`; };
const josa = (w, a, b) => { const c = str(w).replace(/[)\]"'\s]+$/, "").slice(-1), k = c.charCodeAt(0); if (k >= 0xac00 && k <= 0xd7a3) return w + ((k - 0xac00) % 28 ? a : b); if (/\d/.test(c)) return w + (/[013678]/.test(c) ? a : b); return w + (/[lmnrLMNR]/.test(c) ? a : b); };
const tidy = (s, n) => str(s).replace(/\s+/g, " ").trim().slice(0, n || 120);
const mask = (s, n) => tidy(str(s).replace(/https?:\/\/[^\s)]+/g, (u) => (/^https?:\/\/([^/?#]+)/.exec(u) || [])[1] || "주소").replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "(메일)").replace(/01[016789][-\s]?\d{3,4}[-\s]?\d{4}/g, "(전화)").replace(/[가-힣]{2,4}(?=\s?님)/g, "(이름)"), n);
const CODES = {
  cancel:    { t: "폰에서 취소함", lv: 0, who: "phone", gap: [], d: "다시 보내려면 [GW 전송]을 누르면 돼요" },
  newreq:    { t: "새 요청으로 바뀜", lv: 0, who: "auto", gap: [], d: "새 요청이 이어서 처리돼요" },
  yield:     { t: "발주 전송에 순서를 비켜 줌", lv: 0, who: "auto", gap: [30], d: "발주가 끝나면 스스로 다시 읽어요" },
  busy:      { t: "다른 입력이 도는 중", lv: 0, who: "auto", gap: [2, 5], d: "앞의 입력이 끝나면 이어서 해요" },
  deadline:  { t: "MIS 주문 시간이 지남", lv: 2, who: "phone", gap: [], d: "MIS 주문 마감이 지났어요. 업체나 구매팀에 전화로 넣어야 해요" },
  noitems:   { t: "오늘 발주 수량이 없음", lv: 1, who: "phone", gap: [], d: "발주 화면에서 오늘 수량을 확인하고 다시 [GW 전송]" },
  nocode:    { t: "품목코드가 없는 품목이 있음", lv: 1, who: "phone", gap: [], d: "코드가 없는 품목은 MIS에 직접 넣고, 품목 설정에 코드를 적어 주세요" },
  nogroup:   { t: "MIS 주문그룹에 없는 품목이 있음", lv: 2, who: "phone", gap: [], d: "그 품목은 MIS에서 직접 넣거나 코드가 바뀌었는지 구매팀 공지를 확인" },
  mismatch:  { t: "저장한 뒤 수량이 다름", lv: 2, who: "phone", gap: [], d: "[GW 전송]을 한 번 더 누르고, 그래도 다르면 MIS에서 그 품목을 직접 고쳐 주세요" },
  unsure:    { t: "저장됐는지 확인하지 못함", lv: 2, who: "phone", gap: [1], d: "[GW 전송]을 한 번 더 누르면 MIS 값을 읽어 확인하고 모자란 것만 넣어요" },
  stale:     { t: "화면이 새로 불러와지지 않음", lv: 2, who: "phone", gap: [1], d: "[GW 전송]을 한 번 더 눌러 주세요. 두 번 연속이면 MIS가 느린 것이라 직접 넣는 편이 빨라요" },
  badreq:    { t: "보낸 수량이 깨짐", lv: 2, who: "phone", gap: [], d: "앱을 새로고침한 뒤 수량을 확인하고 다시 [GW 전송]" },
  held:      { t: "수량이 이상해 멈춤", lv: 2, who: "phone", gap: [], d: "표시된 품목 수량을 확인하고 맞으면 다시 [GW 전송]" },
  dialog:    { t: "처음 보는 MIS 확인창", lv: 1, who: "phone", gap: [], d: "결과 글의 확인창 내용을 보고 MIS에서 한 번 확인해 주세요" },
  ver:       { t: "확장이 옛 판", lv: 2, who: "pc", gap: [], d: "매장 PC에서 새 gw-agent.zip을 받아 폴더에 덮어쓰고 chrome://extensions 에서 [새로고침]" },
  gwlock:    { t: "GW 로그인을 잠시 쉬는 중", lv: 1, who: "auto", gap: [31], login: 1, d: "계정 잠김을 막으려고 30분에 2번까지만 로그인해요. 비밀번호가 바뀌었으면 매장 PC 확장 설정에서 새로 저장", od: "30분에 2번까지만 로그인해서 잠시 쉬는 중이에요. 매장 PC에서 GW에 직접 로그인하면 바로 이어지고, 급하면 MIS에 직접 넣기" },
  gwlogin:   { t: "GW 로그인이 안 됨", lv: 2, who: "pc", gap: [31], login: 1, d: "매장 PC 확장(GW Agent) 설정에 GW 아이디·비밀번호를 새로 넣고 [저장]" },
  gwpw:      { t: "GW 비밀번호가 저장돼 있지 않음", lv: 2, who: "pc", gap: [], d: "매장 PC 확장(GW Agent) 설정에 GW 아이디·비밀번호를 넣고 [저장]" },
  gwbad:     { t: "GW 아이디·비밀번호가 맞지 않음", lv: 2, who: "pc", gap: [], d: "매장 PC 확장(GW Agent)에 GW 비밀번호를 새로 저장해 주세요. 그 전에는 자료 수집이 로그인하지 않아요(계정 잠김 방지)", od: "매장 PC 크롬에서 GW에 직접 로그인한 뒤 다시 [GW 전송]. 그다음 확장(GW Agent)에 비밀번호를 새로 저장해 주세요. 급하면 MIS에 직접 넣기" },
  gwstop:    { t: "GW 계정이 잠김", lv: 2, who: "pc", gap: [], d: "GW 로그인 화면의 안내나 본사 전산에 물어 잠금을 풀고, 매장 PC 확장(GW Agent)에 비밀번호를 새로 저장해 주세요" },
  gwchg:     { t: "GW가 비밀번호를 바꾸라고 함", lv: 2, who: "pc", gap: [], d: "매장 PC 크롬에서 GW에 로그인해 비밀번호를 바꾸고, 확장(GW Agent)에 새 비밀번호를 저장해 주세요" },
  gwdup:     { t: "다른 곳에서 GW에 로그인돼 있음", lv: 1, who: "auto", gap: [10, 40], d: "같은 아이디로 다른 곳에서 들어와 있어요. 스스로 다시 해요" },
  gwfix:     { t: "GW가 점검 중", lv: 1, who: "auto", gap: [30, 60], d: "GW 점검이 끝나면 스스로 다시 해요", od: "GW 점검이 끝나야 넣을 수 있어요. 마감이 급하면 업체나 구매팀에 전화로 넣어 주세요" },
  pair:      { t: "이 PC가 아직 등록되지 않음", lv: 2, who: "phone", gap: [], d: "폰 발주앱의 기기 등록에서 매장 PC 화면의 네 자리 번호를 확인하고 [승인]을 눌러 주세요" },
  popup:     { t: "MIS 새 창이 막힘", lv: 2, who: "pc", gap: [10], d: "매장 PC 크롬 주소창 오른쪽의 팝업 차단 표시를 눌러 gw.madforgarlic.com 팝업을 허용" },
  gwmenu:    { t: "GW에서 경영정보 메뉴를 못 찾음", lv: 2, who: "auto", gap: [10, 40], d: "GW 첫 화면이 늦게 뜬 경우가 많아 스스로 다시 해요. 계속되면 GW 화면이 바뀐 것" },
  mislogin:  { t: "MIS 로그인이 풀림", lv: 2, who: "pc", gap: [10, 40], d: "매장 PC 크롬에서 GW의 '경영정보'를 눌러 MIS가 열리는지 한 번 확인" },
  session:   { t: "읽는 중에 MIS 연결이 끊김", lv: 1, who: "auto", gap: [15, 60], d: "처음부터 다시 들어가 못 읽은 것만 스스로 다시 읽어요" },
  vpn:       { t: "GW·MIS에 연결이 안 됨", lv: 2, who: "pc", gap: [5, 15, 45], d: "매장 PC의 SSLVPN을 다시 연결하고 GW 화면이 뜨는지 확인" },
  hang:      { t: "매장 PC 화면이 멈춤", lv: 2, who: "pc", gap: [5, 20], d: "매장 PC에 알림창이 떠 있으면 [확인]을 누르고, 없으면 크롬을 껐다 켜기" },
  sheet:     { t: "발주앱 시트에 연결이 안 됨", lv: 2, who: "auto", gap: [3, 5, 15], d: "매장 인터넷이 잠깐 끊긴 것. 스스로 다시 해요. 10분 넘으면 매장 인터넷(공유기)을 확인" },
  key:       { t: "가게 키가 필요함", lv: 2, who: "pc", gap: [], d: "매장 PC 확장 설정에 가게 키를 넣고 [저장]" },
  script:    { t: "자동입력 프로그램을 못 받음", lv: 2, who: "auto", gap: [3, 10], d: "인터넷이 잠깐 끊긴 것. 스스로 다시 해요" },
  closed:    { t: "자동 창이 닫힘", lv: 1, who: "auto", gap: [1, 5], d: "매장 PC에서 자동으로 뜬 창을 닫으면 멈춰요. 끝날 때까지 두세요", od: "다시 [GW 전송]을 누르고, 매장 PC에 뜬 창은 끝날 때까지 닫지 마세요" },
  nowin:     { t: "크롬이 창을 못 엶", lv: 2, who: "pc", gap: [5], d: "매장 PC 크롬을 껐다 켜 주세요" },
  slow:      { t: "정해진 시간 안에 못 끝냄", lv: 2, who: "auto", gap: [10, 40], d: "MIS가 느린 것. 스스로 다시 해요" },
  short:     { t: "시간이 모자라 남김", lv: 1, who: "auto", gap: [2, 10], d: "남은 것만 이어서 스스로 읽어요" },
  menu:      { t: "MIS 메뉴를 못 찾음", lv: 2, who: "dev", gap: [15, 60], d: "한 번은 스스로 다시 해요. 계속되면 MIS 메뉴 이름이 바뀐 것이라 프로그램을 고쳐야 해요" },
  screen:    { t: "MIS 화면 모양이 바뀜", lv: 2, who: "dev", gap: [30], d: "칸 이름이 달라져 저장하지 않았어요. 프로그램을 고쳐야 해요", od: "MIS 화면이 바뀌어 안전하게 멈췄어요. 오늘은 MIS에 직접 넣고, 이 화면을 찍어 보내 주세요" },
  empty:     { t: "조회가 실패해 빈 표가 나옴", lv: 1, who: "auto", gap: [15, 60], d: "지난 자료는 그대로 두고 스스로 다시 읽어요" },
  partial:   { t: "일부만 읽힘", lv: 1, who: "auto", gap: [15, 60], d: "지난 자료를 지우지 않고 스스로 다시 읽어요" },
  sum:       { t: "합계가 안 맞음", lv: 1, who: "auto", gap: [20, 60], d: "저장하지 않았어요. 스스로 다시 읽어 맞을 때만 넣어요" },
  range:     { t: "값이 평소와 너무 다름", lv: 1, who: "auto", gap: [30], d: "저장하지 않았어요. 한 번 더 읽어 같은 값이면 확인을 부탁드려요" },
  store:     { t: "다른 매장 자료가 섞임", lv: 2, who: "auto", gap: [20], d: "저장하지 않았어요. 매장을 다시 고르고 스스로 다시 읽어요" },
  date:      { t: "날짜가 요청한 날과 다름", lv: 1, who: "auto", gap: [15, 60], d: "저장하지 않았어요. 날짜를 다시 넣고 스스로 다시 읽어요" },
  save:      { t: "시트에 저장을 못 함", lv: 2, who: "auto", gap: [3, 10], d: "읽은 값을 시트에 못 적었어요. 스스로 다시 해요", od: "MIS에는 들어갔을 수 있어요. [GW 전송]을 한 번 더 누르면 MIS 값을 읽어 확인해요" },
  kind:      { t: "모르는 일이라 건너뜀", lv: 1, who: "dev", gap: [], d: "새 종류의 일이에요. 확장이나 프로그램 판을 맞춰야 해요" },
  nodata:    { t: "MIS에 자료가 없음", lv: 0, who: "auto", gap: [], d: "휴무이거나 MIS에 아직 안 올라온 날이에요" },
  hrlogin:   { t: "플젝 HR 로그인이 필요함", lv: 1, who: "pc", gap: [60], d: "매장 PC에서 플젝 HR에 한 번 로그인하거나 확장 설정에 HR 아이디·비밀번호를 저장" },
  hrpage:    { t: "플젝 HR 화면을 못 읽음", lv: 1, who: "auto", gap: [60], d: "다음 시간에 스스로 다시 읽어요" },
  pcoff:     { t: "매장 PC가 꺼져 있음", lv: 2, who: "pc", gap: [], d: "매장 PC를 켜고 크롬을 열어 두면 스스로 이어서 해요", od: "매장 PC를 켜고 크롬을 열면 바로 이어서 넣어요. 급하면 MIS에 직접 넣기" },
  unknown:   { t: "까닭을 모르는 멈춤", lv: 1, who: "phone", gap: [10], d: "한 번 더 해 보고 또 멈추면 이 화면을 찍어 보내 주세요" },
};
const RULES = [
  ["cancel", /전송 취소함|취소됨|⏹/], ["newreq", /새 요청이 들어와|새 전송이 들어|새 매출 요청/], ["yield", /발주 전송이 먼저|양보/], ["busy", /이미 입력 중/],
  ["deadline", /주문 가능 시간이 아|주문 ?시간.{0,6}(지났|지남|초과)|주문 ?마감/],
  ["hrlogin", /login_required|HR 로그인/], ["hrpage", /no_menu|no_page|HR.{0,12}(화면|메뉴)|숨은 탭/],
  ["key", /가게 키/],
  ["ver", /확장이 낮|버전이 낮|새 zip|확장을 새로|옛 판/], ["kind", /모르는 종류|사라진 종류/],
  ["script", /스크립트를 (못|기다)|스크립트를 못 받|프로그램을 못 받|자동입력 못 켬|가져오기 못 켬|자동 대기를 켜/],
  ["pair", /아직 등록되지 않|등록한 폰에서만/], ["gwstop", /GW 계정이 잠/], ["gwbad", /GW (아이디·)?비밀번호가 (맞지|틀)/], ["gwchg", /비밀번호를 (바꾸|변경)/], ["gwdup", /다른 곳에서 GW/], ["gwfix", /GW가? 점검/], /* 확장 2.0.0 이 GW 로그인 화면 글로 가린 것 (75_ext.js extPage) */
  ["gwpw", /비밀번호가 저장 안|아이디·비밀번호가 없/], ["gwlock", /로그인 2번 실패|계정 잠김|분 쉬고 다시/],
  ["popup", /팝업|새 탭이 안 (생|열)|새 탭을 기다|MIS 주소를 직접 열었지만|새 창이 막/],
  ["gwlogin", /GW 로그인이 안 됨|GW 로그인 (화면|안)|GW 아이디/],
  ["mislogin", /MIS[^\n]{0,24}로그인|로그인 화면으로 나옴|MIS 세션|로그인이 풀/],
  ["stale", /주문그룹을 새로 불러오지 못|넣기 직전에 바뀜/],
  ["nowin", /창을 못 엶|창 열기/], ["closed", /창이 닫힘|탭이 닫힘|닫혀 있음/],
  ["vpn", /연결 안 됨 \(매장 인터넷|연결 오류|VPN|errpage|GW에 연결|MIS에 연결|ERR_/], ["hang", /응답 없음|알림창이 떠/],
  ["sheet", /시트.{0,14}(못|안|오류|연결)|데이터를 못 불러|앱 자료를 못|인터넷 연결을 확인/],
  ["badreq", /수량이 깨|요청이 깨/], ["held", /수량이 이상해 멈/],
  ["noitems", /발주수량이 없|발주 수량이 없/], ["nocode", /품목코드가 없|코드 없는 품목/], ["nogroup", /못 찾은 품목|주문그룹에 없/],
  ["unsure", /저장 확인 못|저장됐는지|확인하지 못함|결과를 못 적/],
  ["mismatch", /앱 \d+(\.\d+)? \/ MIS|저장.{0,10}수량이 다|수량이 달라/], ["dialog", /처음 보는 (MIS )?확인창|모르는 확인창/],
  ["save", /시트에 (저장|적)|못 적음|저장 실패|저장을 못/],
  ["store", /다른 매장|매장 줄을 못|매장이 달|매장코드 칸이 없/], ["date", /날짜가 (다|달|요청)|같은 날짜가 두 번|범위 밖|앞 날(과| 자료)/],
  ["sum", /합계가 (다|달|안 맞)|합계 다름|합계와 다/], ["range", /값이 이상|평소와|곡선이 이상|범위를 벗/],
  ["session", /연결이 끊|세션이 끊|중간에 끊/], ["partial", /일부만|줄이 줄|여러 쪽|자료가 적/],
  ["screen", /칸을 못 찾|열을 못 찾|열을 못 읽|버튼을 못 찾|jQuery가 없|모양이 바뀜|머리글|'일자별'을 못|표를 못 찾/],
  ["gwmenu", /경영정보/], ["menu", /메뉴를 못|메뉴 못 찾|메뉴 이름을 못|못 열었어요|왼쪽 메뉴|메뉴에서 주문등록/],
  ["short", /시간이 모자|시작 못 함|남은 (날 )?\d+일/], ["slow", /안에 못 끝|시간 초과|안에 (답|응답)이 없|분 안에|초가 지나|기다렸지만|기다림|넘게 답이 없|준비하는 중|조회 결과가 \d+초/],
  ["empty", /비어 있어요|빈 표|조회 결과 없음|조회가 실패/], ["nodata", /판매 없음|자료가 없|발주 없는 날|휴무/],
];
const DOWN = /^(gwlock|gwlogin|gwpw|gwbad|gwstop|gwchg|gwdup|gwfix|mislogin|popup|vpn|hang|nowin|key|ver|pair)$/; /* 한 가지 자료가 아니라 GW·MIS 에 들어가는 길 자체의 문제 → 발주 전송도 안 될 수 있음 */
const HUMAN = /^(gwpw|gwbad|gwstop|gwchg|key|ver|pair)$/; /* 사람이 고치기 전에는 다시 해도 안 됨 */
const code = (why) => { const w = str(why); if (!w.trim()) return ""; for (let i = 0; i < RULES.length; i++) if (RULES[i][1].test(w)) return RULES[i][0]; return "unknown"; };
const codeOf = (k) => CODES[k] || CODES.unknown;
function advice(k, o) {
  const c = codeOf(k), x = o || {}; let d = c.d;
  if (x.kind === "order" && k !== "cancel" && k !== "deadline" && c.lv > 0) {
    if (x.left != null && x.left <= 0) return `${CODES.deadline.d}`;
    if (x.left != null && x.left <= 12) return `마감 ${Math.max(1, Math.round(x.left))}분 전이에요. 기다리지 말고 MIS에 직접 넣는 것이 안전해요`;
    if (c.od) return c.od;
    if (/스스로|한 번은/.test(d)) d = d.split(". ").filter((p) => !/스스로|한 번은|계속되면/.test(p)).concat("다시 [GW 전송]을 누르고, 또 멈추면 MIS에 직접 넣기").join(". ");
    else if (/^(ver|gwlogin|gwpw|mislogin|vpn|hang|nowin|popup|pcoff|key)$/.test(k)) d += ". 급하면 MIS에 직접 넣기";
  } else if (c.who === "auto" && (x.stop || (x.n || 0) > (c.gap || []).length) && (c.gap || []).length) d = `스스로 ${x.n}번 해 봤지만 안 됐어요. ${/^(vpn|hang|session|slow|empty|sheet|script)$/.test(k) ? "매장 PC의 인터넷·VPN과 MIS 화면을 확인해 주세요" : "이 화면을 찍어 보내 주세요"}`;
  return d;
}
const retryIn = (k, n) => { const g = codeOf(k).gap || []; return n >= 1 && n <= g.length ? g[n - 1] * 60e3 : null; };
const DEADLINE = 14 * 60 + 30; /* 기본 주문 마감 14:30 (계획 파일 deadline 이 있으면 그것) */
const reqText = (day_, items, zero) => day_ + "|" + Object.keys(items).sort().map((c) => c + ":" + items[c]).join(",") + "|" + arr(zero).slice().sort().join(",");
function req(day_, lines, zero) {
  const items = {}, bad = [];
  arr(lines).forEach((l) => { const q = num(l.q), c = str(l.code).trim(); if (!q.ok || q.v == null || q.v === 0) return; if (!c) { bad.push(str(l.name)); return; } items[c] = (items[c] || 0) + q.v; });
  const z = [...new Set(arr(zero).map((c) => str(c).trim()).filter((c) => c && !(c in items)))];
  const n = Object.keys(items).length, sum = Object.keys(items).reduce((a, c) => a + items[c], 0);
  return { v: 1, day: day_, items: items, zero: z, n: n, sum: Math.round(sum * 1000) / 1000, h: hash(reqText(day_, items, z)), ...(bad.length ? { nocode: bad.slice(0, 20) } : {}) };
}
function reqBad(r, today) {
  if (!isObj(r) || !isObj(r.items)) return "보낸 목록이 없음";
  if (r.v !== 1) return "모르는 꼴의 요청";
  if (r.day !== today) return `${mdw(r.day)} 발주라 오늘(${mdw(today)}) 넣지 않음`;
  const its = Object.assign({}, r.items); delete its._at;
  const ks = Object.keys(its), sum = Math.round(ks.reduce((a, c) => a + n0(its[c]), 0) * 1000) / 1000;
  if (ks.length !== r.n || sum !== r.sum || hash(reqText(r.day, its, r.zero)) !== r.h) return "보낸 수량이 깨짐 (합계·지문이 다름)";
  return "";
}
function cell(r) {
  const m = n0(r.m), has = (v) => v !== undefined && v !== null; if (!r.app) return m > 0 ? { act: "keep", q: m } : { act: "same", q: 0 };
  const want = r.q > 0 ? r.q : r.z ? 0 : null, ours = has(r.p) ? m === n0(r.p) || m === n0(r.k) : has(r.u) ? true : has(r.k) ? m === n0(r.k) : m === 0;
  if (want === null) return !(m > 0) ? { act: "same", q: 0 } : ours ? { act: "left", q: m } : { act: "follow", q: m };
  if (m === want) return { act: "same", q: m };
  return ours ? { act: "set", q: want } : { act: "follow", q: m };
}
function knownNext(prev, day_, got, pend, now) {
  const same = isObj(prev) && prev.date === day_, q = Object.assign({}, same && isObj(prev.q) ? prev.q : {}, got || {}), p = Object.assign({}, same && isObj(prev.p) ? prev.p : {}), u = Object.assign({}, same && isObj(prev.u) ? prev.u : {});
  Object.keys(got || {}).forEach((c) => { delete p[c]; delete u[c]; }); Object.keys(pend || {}).forEach((c) => { p[c] = n0(pend[c]); });
  return { date: day_, at: now, q: q, ...(Object.keys(p).length ? { p: p } : {}), ...(Object.keys(u).length ? { u: u } : {}) };
}
function zeroOf(known, day_, items, isApp) {
  if (!isObj(known) || known.date !== day_) return []; const all = Object.assign({}, known.q || {}, known.p || {});
  return Object.keys(all).filter((c) => all[c] > 0 && !(n0((items || {})[c]) > 0) && (!isApp || isApp(c))).sort();
}
function ranges(days_, upTo) {
  const by = {}; Object.keys(days_ || {}).sort().forEach((d) => { if (upTo && d >= upTo) return; const one = {}; arr(days_[d]).forEach((r) => { const q = n0(r.qty), c = str(r.code); if (c && q > 0) one[c] = (one[c] || 0) + q; }); Object.keys(one).forEach((c) => { (by[c] = by[c] || []).push(one[c]); }); });
  const out = {}; Object.keys(by).forEach((c) => { const a = by[c]; out[c] = [Math.max.apply(null, a), med(a), a.length]; }); return out;
}
function check(lines, ctx) {
  const x = ctx || {}, stop = [], warn = [], seen = {}, rg = x.ranges || {}, top = x.max || 999; let sum = 0, n = 0;
  arr(lines).forEach((l) => {
    const c = str(l.code), q = num(l.q), nm = str(l.name) || c, add = (to, k, why) => to.push({ code: c, name: nm, q: l.q, k: k, why: why });
    if (!q.ok || q.v == null) return add(stop, "nan", "수량을 읽을 수 없음");
    if (q.v < 0) return add(stop, "neg", "수량이 0보다 작음");
    if (q.v !== Math.round(q.v)) return add(stop, "dec", `수량이 소수(${q.v})`);
    if (q.v > top) return add(stop, "top", `한 줄 최대 ${top}개를 넘음`);
    if (!c) { if (q.v > 0) add(warn, "nocode", "품목코드가 없어 MIS에 못 넣음"); return; }
    if (c in seen) { add(stop, "dup", "같은 품목코드가 두 번 있음"); return; } seen[c] = 1;
    if (!q.v) return; n++; sum += q.v;
    const r = rg[c];
    if (r && r[2] >= 4) {
      const mx = r[0], md_ = r[1];
      if (q.v >= 10 && q.v === md_ * 10) add(warn, "typo", `평소 ${md_}개의 10배 · 0이 하나 더 붙었는지 확인`);
      else if (q.v >= 11 && q.v % 11 === 0 && q.v / 11 <= mx && q.v > mx * 2) add(warn, "typo", `평소 많아야 ${mx}개 · 숫자가 두 번 눌렸는지 확인`);
      else if (q.v > mx * 2 && q.v > md_ * 3 && q.v - mx >= 4) add(warn, "big", `지금까지 많아야 ${mx}개(보통 ${md_}개)`);
    } else if (q.v > 50) add(warn, "big", r ? `기록이 ${r[2]}번뿐인 품목인데 ${q.v}개` : `발주 기록이 없는 품목인데 ${q.v}개`);
  });
  const kinds = {}; warn.forEach((w) => { kinds[w.k] = (kinds[w.k] || 0) + 1; });
  return { stop: stop, warn: warn, n: n, sum: Math.round(sum * 1000) / 1000, kinds: kinds };
}
const LIVE = 45e3; /* 이 안에 소식이 있으면 '아직 넣는 중'으로 봄 */
function guardPush(cur, next, ctx) {
  const x = ctx || {}, now = x.now || Date.now(), W = (value, why) => ({ act: "write", why: why || "", ...(value ? { value: value } : {}) }), K = (why) => ({ act: "keep", why: why });
  if (!isObj(next)) return next == null ? K("비우기는 안 됨") : K("모양이 이상함");
  if (!isObj(cur) || cur.id == null) return next.id == null || next.status === "pending" ? W() : K("맡은 적 없는 전송의 결과");
  const st = str(cur.status), to = str(next.status);
  if (next.id !== cur.id) {
    if (to !== "pending") return K("지난 전송의 늦은 결과");
    if (typeof next.id === "number" && typeof cur.id === "number" && next.id < cur.id && !x.fresh) return K("더 새 전송이 이미 있음");
    if (next.date && next.date !== kst(now).day) return K("오늘 발주가 아님");
    return W();
  }
  /* 확장이 먼저 '멈춤'으로 적은 뒤에 온 맡은 창의 진짜 결과: 받고 '모름' 표시를 뗌 */
  if (st === "error" && cur.ext && x.mine && /^(done|error)$/.test(to)) { const v = { ...next }; delete v.ext; delete v.unsure; return W(v, "늦게 온 진짜 결과"); }
  if (to === st && st !== "running") return x.mine || st === "pending" || st === "cancel" ? W() : K("이미 끝난 전송");
  if (st === "pending") {
    if (to === "running") return next.by ? W() : K("맡은 창 이름이 없음");
    if (to === "error" || to === "cancel") return W();
    return K("맡지 않은 전송은 끝낼 수 없음");
  }
  if (st === "running" || st === "cancel") {
    if (to === "pending") return x.mine ? W() : K("이미 맡은 전송");
    if (x.mine) return W();
    if (to === "cancel") return st === "running" ? W() : K("이미 취소하는 중");
    if (to === "running") return next.by && next.by === cur.by ? W() : K("다른 창이 맡음");
    if (to === "error") { /* 확장이 '창이 닫힘·시간 넘김'으로 적는 길: 아직 소식이 오는 중이면 안 덮음. 소식이 끊겼으면 적되, 어디까지 넣었는지 모른다는 표시를 함 */
      if (x.alive && now - x.alive < LIVE) return K("아직 넣는 중");
      return W({ ...next, ext: 1, by: cur.by, startAt: cur.startAt, unsure: 1 }, "소식 끊김");
    }
    return K("맡은 창이 아님");
  }
  return K("이미 끝난 전송");
}
const DLG_OK = /저장\s*하시겠습니까|저장되었습니다|저장\s*(이\s*)?완료|정상(적으로)?\s*(처리|저장)|최근 ?\d+일|조회되었습니다|변경된 (내용|데이터)이 없/;
const DLG_BAD = /마감|시간이 (지|아)|주문 ?가능|실패|오류|에러|권한이|로그인|세션|중복|불가|할 수 없/;
const DLG_NOTE = /확인하세요|없습니다|아닙니다|초과|부족|단종|중지/;
function dlg(text, known) {
  const t = tidy(text, 200), key = tidy(t.replace(/\d+(,\d{3})*/g, "#"), 80); if (!t) return { k: "ok", key: "" };
  const k = DLG_BAD.test(t) && !DLG_OK.test(t) ? "bad" : DLG_OK.test(t) ? "ok" : DLG_NOTE.test(t) ? "note" : arr(known).indexOf(key) >= 0 ? "ok" : "new";
  return { k: k, key: key, t: t };
}
const leftMin = (now, end) => (end == null ? DEADLINE : end) - kst(now).hm;
function match(items, rows, o) {
  const x = o || {}, name = x.names || {}, alt = x.alt || {}, mis = {}, used = {}, diff = [], miss = [], extra = [], nm = (c) => str(name[c]) || c; let same = 0;
  arr(rows).forEach((r) => { const c = str(r.code), q = n0(r.qty); if (!c) return; mis[c] = (mis[c] || 0) + q; if (!name[c] && r.name) name[c] = r.name; });
  Object.keys(items || {}).forEach((c) => {
    const q = n0(items[c]); if (!(q > 0)) return; const cs = [c].concat(arr(alt[c]).map(str)).filter((k) => mis[k] > 0); cs.forEach((k) => { used[k] = 1; });
    const got = cs.reduce((a, k) => a + mis[k], 0);
    if (!got) miss.push({ code: c, name: nm(c), app: q, mis: 0 }); else if (Math.abs(got - q) > 1e-9) diff.push({ code: c, name: nm(c), app: q, mis: got }); else same++;
  });
  Object.keys(mis).forEach((c) => { if (!used[c] && mis[c] > 0) extra.push({ code: c, name: nm(c), app: 0, mis: mis[c] }); });
  const n = same + diff.length + miss.length;
  return { n: n, same: same, diff: diff, miss: miss, extra: extra, pct: n ? same / n : null };
}
function matchSay(m, o) {
  const x = o || {}; if (!m || !m.n) return "";
  const li = (a, f) => a.slice(0, x.max || 6).map(f).join(", ") + (a.length > (x.max || 6) ? ` 외 ${a.length - (x.max || 6)}개` : "");
  if (!m.diff.length && !m.miss.length) return `MIS 최종 주문과 ${m.n}개 모두 같아요${m.extra.length ? ` · MIS에만 있는 ${m.extra.length}개(${li(m.extra, (r) => `${r.name} ${r.mis}`)})` : ""}`;
  return `MIS 최종 주문과 다른 품목 ${m.diff.length + m.miss.length}개` + (m.miss.length ? ` · MIS에 없음: ${li(m.miss, (r) => `${r.name} ${r.app}`)}` : "") + (m.diff.length ? ` · 수량 다름: ${li(m.diff, (r) => `${r.name} 앱 ${r.app}/MIS ${r.mis}`)}` : "");
}
function pushSay(p, o) {
  const x = o || {}, now = x.now || Date.now(), st = str(p && p.status), r = (p && p.res) || {}, lines = [], left = x.left == null ? leftMin(now) : x.left;
  const li = (a, n) => arr(a).slice(0, n || 8).join(", ") + (arr(a).length > (n || 8) ? ` 외 ${arr(a).length - (n || 8)}개` : "");
  const k = st === "done" ? "" : p && p.code ? p.code : code(p && p.text), took = p && p.doneAt && p.at ? dur(p.doneAt - p.at) : "";
  let head = "", lv = 0;
  if (st === "done") head = `${hhmm(p.doneAt)} MIS 저장 완료 · ${p.saved == null ? "" : `${p.total}개 중 ${p.saved}개`}${took ? ` · ${took}` : ""}`;
  else if (st === "error") { lv = codeOf(k).lv; head = k === "cancel" ? "전송을 취소했어요" : `${hhmm(p.doneAt || now)} ${codeOf(k).t}${p.total ? ` · ${p.total}개 중 ${p.saved || 0}개 저장` : ""}`; }
  else if (st === "cancel") head = "취소하는 중이에요"; else if (st === "running") head = `MIS에 넣는 중이에요 (${dur(now - (p.startAt || p.at || now))}째)`; else if (st === "pending") head = `매장 PC가 받기를 기다려요 (${dur(now - (p.at || now))}째)`;
  if (p && p.unsure) lines.push("어디까지 들어갔는지 확인하지 못했어요. 다시 보내면 MIS 값을 읽고 모자란 것만 넣어요");
  arr(r.miss).length && lines.push(`안 들어간 품목 ${r.miss.length}개: ${li(r.miss)}`);
  arr(r.adopt).length && lines.push(`MIS에서 직접 고친 값으로 앱을 맞춤 ${r.adopt.length}개: ${li(r.adopt)}`);
  arr(r.zero).length && lines.push(`앱에서 지워 MIS도 0으로 ${r.zero.length}개: ${li(r.zero)}`);
  arr(r.left).length && lines.push(`앱 칸은 비었는데 MIS에 남아 있는 품목 ${r.left.length}개: ${li(r.left)} · 지우려면 앱에서 0을 넣고 다시 보내기`);
  arr(r.keep).length && lines.push(`MIS에만 있어 그대로 둔 품목 ${r.keep.length}개: ${li(r.keep)}`);
  arr(r.nocode).length && lines.push(`품목코드가 없어 못 넣은 품목 ${r.nocode.length}개: ${li(r.nocode)}`);
  arr(r.warn).length && lines.push(`수량 확인 ${r.warn.length}개: ${li(r.warn, 5)}`);
  arr(r.dlg).length && lines.push(`MIS 안내: ${li(r.dlg, 3)}`);
  return { head: head.replace(/ · $/, ""), lines: lines, do: st === "error" ? advice(k, { kind: "order", left: left }) : "", lv: lv, code: k };
}
const KIND_T = { gross: "Gross", menu: "메뉴 판매", sets: "Set판매현황", orders: "주문현황", recv: "입고현황", xfer: "매장간재고이동", now: "오늘 Gross", menuToday: "오늘 메뉴", setsToday: "오늘 Set", hour: "시간대별매출", linecheck: "라인체크", ordtoday: "오늘 주문현황", stock: "월 수불", scout: "MIS 메뉴", push: "발주 전송", check: "MIS 발주 대조", hr: "HR 읽기", snap: "마감 스냅샷" };
const kindT = (k) => KIND_T[k] || str(k);
function verdict(how, n, o) {
  const x = o || {}, prev = x.prev || 0, span = x.span || 1;
  if (how === "login") return { ok: false, code: "session" };
  if (how === "error") return { ok: false, code: "session" };
  if (how === "timeout") return { ok: false, code: "slow" };
  if (how === "same") return { ok: false, code: "empty" };
  if (n > 0) return { ok: true, code: "" };
  if (prev > 0) return { ok: false, code: "empty" };          /* 있던 자료가 0줄이 될 수 없음 */
  if (span >= (x.sure || 5)) return { ok: false, code: "empty" }; /* 닷새 넘게 한 줄도 없을 수 없는 자료 */
  return { ok: true, code: "nodata", none: 1 };
}
function dedupe(rows, fields) {
  const seen = {}, out = []; let dup = 0;
  arr(rows).forEach((r) => { const k = fields.map((f) => str(r[f])).join("\u0001"); if (seen[k]) { dup++; return; } seen[k] = 1; out.push(r); });
  return { rows: out, dup: dup };
}
const rowsSig = (rows, fields) => hash(arr(rows).map((r) => fields.map((f) => str(r[f])).join("\u0001")).sort().join("\u0002"));
function guardDay(prev, next, o) {
  const x = o || {}, id = x.id || "code", key = (r) => str(r[id]), P = {}, N = {};
  arr(prev).forEach((r) => { P[key(r)] = 1; }); arr(next).forEach((r) => { N[key(r)] = 1; });
  const pk = Object.keys(P), lost = pk.filter((k) => !N[k]);
  if (!pk.length) return { act: "write", why: "", lost: [] };
  if (x.sig && x.prevSig && x.sig === x.prevSig) return { act: "same", why: "바뀐 것 없음", lost: [] };
  const big = !Object.keys(N).length || (lost.length >= 3 && lost.length / pk.length > (x.drop || 0.25));
  if (big && !(x.sig && x.hold === x.sig)) return { act: "hold", why: `있던 ${pk.length}줄 가운데 ${lost.length}줄이 안 보임 · 한 번 더 읽어 같으면 바꿈`, lost: lost };
  return { act: "write", why: big ? "두 번 읽어 같은 결과라 바꿈" : "", lost: lost };
}
function covers(from, to, gotDays) {
  const g = arr(gotDays).filter(isDay).sort(); if (!g.length) return { ok: true, why: "" };
  const out = g.filter((d) => d < from || d > to); if (out.length) return { ok: false, code: "date", why: `요청(${md(from)}~${md(to)}) 밖 날짜가 섞임: ${out.slice(0, 3).map(md).join(", ")}` };
  const lead = diffDay(from, g[0]), span = diffDay(from, to) + 1;
  if (span >= 10 && lead >= Math.max(5, span * 0.4)) return { ok: false, code: "date", why: `앞 ${lead}일이 통째로 없음 (${md(g[0])}부터만 나옴) · 조회 시작 날짜가 안 먹힌 것 같음` };
  return { ok: true, why: "" };
}
function band(vals, o) {
  const x = o || {}, a = arr(vals).filter((v) => v > 0).map(Math.log), n = a.length; if (n < (x.need || 5)) return null;
  const m = med(a), w = Math.max((mad(a) || 0) * 1.4826 * 4, Math.log(x.lo || 1.3), n < 8 ? Math.LN2 : 0);
  return [Math.exp(m - w), Math.exp(m), Math.exp(m + w), n];
}
function track(vals, o) {
  let win = [], out = [], shift = 0;
  arr(vals).forEach((v) => {
    if (!(v > 0)) return; const b = band(win, o), side = !b ? 0 : v > b[2] ? 1 : v < b[0] ? -1 : 0;
    if (!side) { win.push(v); out = []; if (win.length > 35) win.shift(); return; }
    if (out.length && out[0][1] !== side) out = [];
    out.push([v, side]); if (out.length >= 3) { win = out.map((e) => e[0]); out = []; shift++; }
  });
  return { win: win, out: out.length, shift: shift };
}
function rel(v) {
  const o = {}, x = v || {}, d = (a, b) => (a > 0 && b > 0 ? a / b : null);
  o.tg = d(x.total, x.gross); o.nt = d(x.net, x.total); o.gc = d(x.gross, x.cust); o.qc = d(x.menuQ, x.cust); o.gq = d(x.gross, x.menuQ); o.menuN = x.menuN > 0 ? x.menuN : null; o.gf = d(x.gross, x.fc);
  return o;
}
const REL_T = { tg: "Total Sales ÷ Gross", nt: "순매출 ÷ Total Sales", gc: "객단가(Gross ÷ 객수)", qc: "손님 한 명당 메뉴 수", gq: "메뉴 하나당 Gross", menuN: "메뉴 가짓수", gf: "Gross ÷ Forecast", gross: "Gross", same: "다른 날과 똑같음", over: "Total Sales 가 Gross 만큼 큼" };
const REL_LO = { tg: 1.3, nt: 1.18, gc: 1.75, qc: 1.45, gq: 1.9, menuN: 2.4, gf: 2.8 };
function learnRel(hist, upTo) {
  const ds = Object.keys(hist || {}).sort().filter((d) => !upTo || d < upTo).slice(-90), by = {}, out = { g: {}, shift: {} }, g = {};
  ds.forEach((d) => { const r = rel(hist[d]); Object.keys(r).forEach((k) => { if (r[k] != null) (by[k] = by[k] || []).push(r[k]); }); if (hist[d].gross > 0) (g[dow(d)] = g[dow(d)] || []).push(hist[d].gross); });
  Object.keys(by).forEach((k) => { const o = { lo: REL_LO[k] }, t = track(by[k], o), b = band(t.win, o); if (b) out[k] = b.map((x) => +x.toPrecision(5)); if (t.shift) out.shift[k] = t.shift; });
  Object.keys(g).forEach((w) => { const b = band(g[w].slice(-10), { need: 4, lo: 3.2 }); if (b) out.g[w] = b.map((x) => Math.round(x)); });
  return out;
}
function odd(d, v, lr, prev) {
  const L = lr || {}, x = v || {}, r = rel(x), out = [];
  const f = (k, y) => (/^(tg|nt|gf)$/.test(k) ? pct(y, 0) : k === "gc" || k === "gq" ? comma(y) + "원" : String(Math.round(y * 10) / 10));
  if (x.gross > 0 && x.total >= x.gross * 0.9995) out.push({ k: "over", t: REL_T.over, v: x.total, lo: 0, hi: x.gross, say: `Total Sales ${man(x.total)} · Gross ${man(x.gross)}: Total Sales 는 늘 더 작아야 함 (칸이 밀렸을 수 있음)` });
  Object.keys(r).forEach((k) => { const b = L[k]; if (r[k] == null || !b) return; if (r[k] < b[0] || r[k] > b[2]) out.push({ k: k, t: REL_T[k], v: r[k], lo: b[0], hi: b[2], say: `${REL_T[k]} ${f(k, r[k])} (평소 ${f(k, b[0])}~${f(k, b[2])})` }); });
  const g = L.g && isDay(d) ? L.g[dow(d)] : null, nearFc = r.gf != null && r.gf > 0.35 && r.gf < 2.8; /* 점장이 큰 날로 예상했으면(연휴·행사) 요일 평소와 달라도 정상 */
  if (g && x.gross > 0 && !nearFc && (x.gross < g[0] || x.gross > g[2])) out.push({ k: "gross", t: REL_T.gross, v: x.gross, lo: g[0], hi: g[2], say: `Gross ${man(x.gross)} (${DOW[dow(d)]}요일 평소 ${man(g[1])})` });
  Object.keys(prev || {}).some((p) => { const y = prev[p]; if (p === d || !y) return false; const s = x.gross > 0 && x.gross === y.gross ? "Gross" : x.msig && x.msig === y.msig ? "메뉴 판매" : ""; if (s) out.push({ k: "same", t: REL_T.same, v: 0, lo: 0, hi: 0, say: `${josa(s, "이", "가")} ${mdw(p)}과 똑같음 (앞 날 자료가 들어온 것일 수 있음)` }); return !!s; });
  return out;
}
function print(cols, need) {
  const c = arr(cols).map((x) => `${str(x.field)}=${tidy(x.title, 30)}`).filter((s) => s !== "="), miss = [];
  Object.keys(need || {}).forEach((k) => { if (!arr(cols).some((x) => need[k].test(str(x.title)) || need[k].test(str(x.field)))) miss.push(k); });
  return { h: hash(c.slice().sort().join("|")), cols: c.slice(0, 60), miss: miss };
}
function printDiff(a, b) {
  const A = arr(a && a.cols), B = arr(b && b.cols), t = (s) => str(s).split("=").slice(1).join("=") || str(s).split("=")[0];
  const gone = A.filter((x) => B.indexOf(x) < 0).map(t), add = B.filter((x) => A.indexOf(x) < 0).map(t);
  return gone.length || add.length ? [gone.length ? `없어진 칸 ${gone.slice(0, 5).join(", ")}` : "", add.length ? `새 칸 ${add.slice(0, 5).join(", ")}` : ""].filter(Boolean).join(" · ") : "";
}
function settle(chk) {
  const a = arr(chk).filter((e) => e && e.final > 0 && e.night > 0), lateA = a.filter((e) => Math.abs(e.final - e.night) >= 1), by = {}, slot = {};
  a.forEach((e) => { const w = dow(e.day); by[w] = by[w] || [0, 0]; by[w][1]++; if (e.night !== e.final) by[w][0]++;
    arr(e.reads).concat(e.nAt ? [[e.nAt, e.night]] : []).forEach((r) => { const k = kst(r[0]), m = k.day === e.day ? k.hm : k.hm + 1440, s = Math.floor(m / 20) * 20; slot[s] = slot[s] || [0, 0]; slot[s][1]++; if (r[1] === e.final) slot[s][0]++; }); });
  const ks = Object.keys(slot).map(Number).sort((x, y) => x - y), good = ks.filter((s) => slot[s][1] >= 8 && slot[s][0] / slot[s][1] >= 0.9)[0];
  const tried = ks.length ? ks[ks.length - 1] : null;
  return { n: a.length, late: a.length ? lateA.length / a.length : null, avg: lateA.length ? lateA.reduce((x, e) => x + (e.final - e.night) / e.final, 0) / lateA.length : 0, dow: by, slot: slot, at: good == null ? "" : minT(good % 1440), try: good != null ? "" : minT(Math.min(23 * 60 + 10, Math.max(22 * 60 + 20, (tried == null ? 0 : tried) + 30))) };
}
const RUN_MAX = 300;
const DAYS_MAX = 45;
const runList = (log) => (Array.isArray(log) ? log : arr(log && log.list)).filter((r) => isObj(r) && r.k && r.t1 > 0);
function runAdd(log, run, max) {
  const r = { id: run.id, k: str(run.k).slice(0, 12), src: str(run.src).slice(0, 14), t0: Math.round(run.t0 || run.t1), t1: Math.round(run.t1), ok: run.ok ? 1 : 0 };
  const c = run.ok ? run.c || "" : run.c || code(run.s) || "unknown"; if (c) r.c = c;
  if (run.s) r.s = mask(run.s, 90); if (run.n != null && isFinite(run.n)) r.n = +run.n; if (run.m != null && isFinite(run.m)) r.m = +run.m; if (run.v) r.v = str(run.v).slice(0, 16); if (run.d) r.d = str(run.d).slice(0, 10); if (isObj(run.tm)) r.tm = run.tm; if (run.bf) r.bf = 1;
  const list = runList(log).filter((x) => !(x.id === r.id && x.k === r.k)); /* 같은 실행의 더 늦은(진짜) 결과가 앞의 것을 갈아치움 */
  list.push(r); list.sort((a, b) => a.t1 - b.t1);
  return { v: 1, at: r.t1, list: list.slice(-(max || RUN_MAX)) };
}
const blankRun = (k, p) => p.status === "done" && /^(orders|recv|xfer)$/.test(k) && p.n == null && !p.code && /조회 결과 없음/.test(str(p.text));
function runsOf(key, v, now) {
  if (!isObj(v) || !/^(done|error)$/.test(str(v.status))) return [];
  const t1 = v.doneAt || now, t0 = v.startAt || v.at || t1;
  if (key === "misPush") return [{ id: v.id, k: v.mode === "check" ? "check" : "push", src: v.auto ? "srv-auto" : "phone", t0: v.at || t0, t1: t1, ok: v.status === "done", c: v.code, s: v.status === "done" ? "" : v.text, n: v.saved, m: v.total, v: v.sv, d: v.date, tm: v.tm }];
  const kinds = isObj(v.parts) ? Object.keys(v.parts).filter((k) => isObj(v.parts[k]) && v.parts[k].doneAt >= (v.startAt || v.at || 0)) : []; /* 시작한 때와 끝난 때는 같은 PC 시계 (누른 때는 폰 시계라 앞서면 방금 읽은 것이 빠졌음) */
  if (!kinds.length) return [{ id: v.id, k: v.kind || "gross", src: v.src, t0: t0, t1: t1, ok: v.status === "done", c: v.code, s: v.status === "done" ? "" : v.text, n: v.days, v: v.sv, d: v.to, bf: v.bf }];
  let a = t0; return kinds.sort((x, y) => v.parts[x].doneAt - v.parts[y].doneAt).map((k) => { const p = v.parts[k], ok = p.status === "done" && !blankRun(k, p), one = { id: v.id, k: k, src: v.src, t0: p.startAt || a, t1: p.doneAt, ok: ok, c: p.code, s: ok ? "" : p.text, n: p.n != null ? p.n : p.days, v: v.sv, d: p.to || (k === (v.kind || "gross") ? v.to : ((v.also || {})[k] || {}).to) || v.to, bf: k === (v.kind || "gross") ? v.bf : 0 }; a = p.doneAt; return one; });
}
function runStat(log, now, span) {
  const T = kst(now).day, out = {}, from = now - (span || 28) * DAY;
  runList(log).filter((r) => r.t1 >= from && r.t1 <= now + 6e4).forEach((r) => {
    const o = (out[r.k] = out[r.k] || { n: 0, ok: 0, fail: 0, today: 0, own: 0, tries: 0, lastOk: 0, lastBad: 0, c: "", s: "", d: "", _t: [] });
    o.n++; const isT = kst(r.t1).day === T; if (isT) o.tries++;
    if (r.ok) { o.ok++; o.fail = 0; o.today = 0; o.own = 0; o.lastOk = r.t1; o.c = ""; o.s = ""; if (r.d && r.d > o.d) o.d = r.d; const ms = r.t1 - r.t0; if (ms > 0 && ms < 30 * 60e3) o._t.push(ms); }
    else if (!/^(cancel|newreq|yield|busy)$/.test(r.c || "")) { o.fail++; if (isT) { o.today++; if (!DOWN.test(r.c || "")) o.own++; } o.lastBad = r.t1; o.c = r.c || "unknown"; o.s = r.s || ""; } /* 비켜 준 것·취소는 실패로 안 셈 */
  });
  Object.keys(out).forEach((k) => { const a = out[k]._t.slice(-40); out[k].med = med(a); out[k].p95 = quant(a, 0.95); delete out[k]._t; });
  return out;
}
function slow(ms, st, o) {
  const x = o || {}, floor = x.floor || 45e3, m = st && st.med ? st.med : x.med || 0, p = st && st.p95 ? st.p95 : 0;
  const lim = Math.max(floor, m * 2.5, p * 1.5); if (!(ms > lim)) return "";
  return m ? `평소 ${dur(m)}, 지금 ${dur(ms)}째` : `${dur(ms)}째`;
}
const KINDS = {
  recv:   { lag: 1, by: 9 * 60, w: 10, scan: "misRecvScan", pre: "misRecv.", span: 31 },
  orders: { lag: 1, by: 9 * 60, w: 10, scan: "misOrderScan", pre: "misOrder.", span: 15 },
  xfer:   { lag: 0, by: 9 * 60 + 30, w: 3, scan: "misXferScan", pre: "misXfer.", span: 31 },
  gross:  { lag: 1, by: 9 * 60, w: 10, pre: "" },
  menu:   { lag: 1, by: 9 * 60, w: 8, pre: "menuDay." },
  sets:   { lag: 1, by: 9 * 60, w: 6, pre: "setDay." },
};
const FINAL_HM = 5 * 60; /* 다음 날 05시 뒤에 읽은 값이면 그날 확정값 */
function cellOf(D, k, d) {
  const g = D.gwDays && isObj(D.gwDays.days) && isObj(D.gwDays.days[d]) ? D.gwDays.days[d][k] : null; if (isObj(g) && g.at) return g;
  const cd = D.closeDay || {};
  if (k === "gross") { if (!(n0(((D.forecast || {})[d] || {}).act) > 0)) return null; return cd.day === d ? { at: cd.ok ? cd.fAt || cd.at : cd.at, ng: cd.ok ? 0 : 1 } : { at: 0 }; }
  const v = D[KINDS[k].pre + d]; if (v) return { at: +v.at || 0, n: arr(v.rows || v).length };
  return D._has && D._has[KINDS[k].pre + d] ? { at: 0 } : null;
}
const sameNight = (D, d, c) => { const cd = D.closeDay || {}, e = cd.day === d ? (cd.ok ? cd : null) : arr(D.closeChk).filter((x) => x && x.day === d)[0]; return !!e && e.diff === 0 && c.at >= (cd.day === d ? cd.at : e.nAt) - 5 * 60e3; };
const isFinal = (k, d, c, D) => !!c && !!(c.none ? 1 : c.at === 0 || (!c.ng && c.at >= atK(addDay(d, 1), /^(gross|menu|sets)$/.test(k) ? FINAL_HM : 0)) || (k === "orders" && c.at >= atK(d, DEADLINE + 3)) || (D && c.at && /^(menu|sets)$/.test(k) && sameNight(D, d, c)));
function kindState(D, k, now) {
  const K = KINDS[k], T = kst(now).day, to = addDay(T, -K.lag);
  if (K.scan) {
    const s = D[K.scan] || {}, zero = s.at > 0 && s.n0 !== 1 && !(s.days > 0) && s.to; /* 한 달을 읽었는데 한 줄도 없다고 적힌 것 = 조회 실패를 성공으로 적은 옛 기록 */
    const have = zero ? "" : str(s.to); return { k: k, to: to, have: have, st: have >= to ? "final" : zero ? "zero" : have ? "old" : "none", at: +s.at || 0 };
  }
  const c = cellOf(D, k, to); let have = ""; for (let i = 0; i < 14; i++) { const d = addDay(to, -i); if (cellOf(D, k, d)) { have = d; break; } }
  return { k: k, to: to, have: have, st: !c ? "none" : isFinal(k, to, c, D) ? "final" : "night", at: c ? c.at : 0 };
}
const HEAL = { slots: [[6 * 60, 12 * 60 + 15], [14 * 60 + 50, 20 * 60 + 45]], perDay: 10, perOpen: 5, gapMin: 15, max: 3, back: 28, backDays: 5 }; /* back: closeChk 가 30줄이라 그보다 앞은 '밤 값이 확정과 같았는지'를 모름 */
function downOf(log, now) {
  const T = kst(now).day, by = {}, ids = []; let n = 0, at = 0, c = "", pc = 0, own = 0; /* pc: 확장이 스스로 낸 요청 수(하루 네 번까지) · own: 마지막 실패가 그것인가 */
  runList(log).filter((r) => kst(r.t1).day === T && r.k !== "hr").forEach((r) => { if (!by[r.id]) { by[r.id] = []; ids.push(r.id); } by[r.id].push(r); });
  ids.forEach((id) => { const rs = by[id], d = rs.filter((r) => !r.ok && DOWN.test(r.c || "")); own = rs[0].src === "pc" ? 1 : 0; pc += own; if (rs.some((r) => r.ok || !(DOWN.test(r.c || "") || /^(cancel|newreq|yield|busy)$/.test(r.c || "")))) { n = 0; c = ""; } else if (d.length) { n++; at = d[d.length - 1].t1; c = d[d.length - 1].c; } });
  const wait = !n ? 0 : HUMAN.test(c) ? Infinity : codeOf(c).login ? 31 * n : Math.max([5, 15, 45, 60][Math.min(3, n - 1)], own && pc < 4 ? 35 : 0), last = atK(T, 11 * 60 + 30); let next = n ? at + wait * 60e3 : 0; /* 확장이 30분 뒤 스스로 또 들어가 보므로 그 사이에 창을 하나 더 띄우지 않음 */
  if (next > last && next < Infinity && at < last - (codeOf(c).login ? 31 : 15) * 60e3) next = last; /* 발주(13시쯤) 앞에 한 번은 꼭 들어가 봄: 그새 풀렸으면 그날 자료도 채우고 12시 점검도 맞게 말함 */
  return { n: n, at: at, c: c, next: next };
}
function holdOf(D, now, cfg, dn) {
  const C = Object.assign({}, HEAL, cfg || {}), t = kst(now), T = t.day, mp = D.misPush || {}, sp = D.salesPush || {}, pcOn = Math.max(+D._pcSeen || 0, +((D.misAgent || {}).at) || 0), w = D.misWarm || {}, d = dn || downOf(D.gwRuns, now);
  const mine = runList(D.gwRuns).filter((r) => kst(r.t1).day === T && r.src === "srv-heal"), cnt = (from) => new Set(mine.filter((r) => kst(r.t1).hm >= from).map((r) => r.id)).size;
  if (!C.slots.some((s) => t.hm >= s[0] && t.hm <= s[1])) return "발주·마감·밤 시간이라 쉼";
  if (/^(pending|running|cancel)$/.test(str(mp.status)) && now - (mp.at || 0) < 20 * 60e3) return "발주 전송 중";
  if (w.day === T && now - (w.at || 0) < 10 * 60e3) return "발주를 입력하는 중";
  if (sp.status === "running" && now - (sp.startAt || sp.at || 0) < 14 * 60e3) return "다른 자료를 읽는 중";
  if (sp.status === "pending" && now - (sp.at || 0) < 20 * 60e3) return "다른 요청이 기다리는 중";
  if (!pcOn || now - pcOn > 20 * 60e3) return "매장 PC 신호가 없음";
  if (d.n && now < d.next) return d.next === Infinity ? `${codeOf(d.c).t} · 사람이 확인해야 함` : `${codeOf(d.c).t} · ${hhmm(d.next)}에 다시 들어가 봄`;
  if (cnt(0) >= C.perDay || (t.hm >= 9 * 60 && cnt(9 * 60) >= C.perOpen)) return `오늘 ${cnt(0)}번 해서 그만함`;
  return now - (sp.at || 0) < C.gapMin * 60e3 ? "조금 전에 읽음" : "";
}
const gapsOf = (D, k, from, to) => days(from, to).filter((d) => { const c = cellOf(D, k, d); return !c || (c.ng && !isFinal(k, d, c, D)); });
function heal(D, now, cfg) {
  const C = Object.assign({}, HEAL, cfg || {}), t = kst(now), T = t.day, Y = addDay(T, -1), rs = runStat(D.gwRuns, now), dn = downOf(D.gwRuns, now), tasks = [], stuck = [], wait = [];
  const add = (k, x) => {
    const s = rs[k] || {}, n = s.own || 0, same = runList(D.gwRuns).filter((r) => r.k === k && r.ok && !r.bf && r.src === "srv-heal" && kst(r.t1).day === T).length; let c = "";
    if (same >= 2) { stuck.push({ k: k, c: "partial", n: same, s: "", t: kindT(k) }); return; } /* 두 번 읽었는데도 그 날짜가 안 채워짐 → 창을 자꾸 띄우지 않고 사람에게 */
    if (n > 0) { c = s.c; const w = retryIn(c, n); if (w == null) { stuck.push({ k: k, c: c, n: n, s: s.s, t: kindT(k) }); return; } if (now < s.lastBad + w) { wait.push({ k: k, c: c, at: s.lastBad + w, _x: { k: k, ...x, c: c, n: n } }); return; } }
    tasks.push({ k: k, ...x, ...(c ? { c: c, n: n } : {}) });
  };
  if (dn.n && (HUMAN.test(dn.c) || (codeOf(dn.c).login && dn.n >= (dn.c === "gwlock" ? 1 : 2)) || dn.n >= 3)) stuck.push({ k: "login", c: dn.c, n: dn.n, s: "", t: "GW·MIS 연결" });
  ["recv", "orders", "xfer"].forEach((k) => { const s = kindState(D, k, now); if (s.st !== "final") add(k, { from: addDay(s.to, -(KINDS[k].span - 1)), to: s.to, why: s.st === "zero" ? "지난번 조회가 빈 표였음" : `${mdw(s.to)} 자료가 아직 없음` }); });
  if (t.hm >= FINAL_HM) ["gross", "menu", "sets"].forEach((k) => { const s = kindState(D, k, now); if (s.st === "final") return; const g = gapsOf(D, k, addDay(T, -C.backDays), addDay(Y, -1)).concat(Y), mon = addDay(Y, -((dow(Y) + 6) % 7)); /* 앞 며칠도 비었으면(PC가 꺼져 있던 날들) 한 창에서 같이 · 매출은 폰 버튼·확장처럼 그 주 월요일부터(뒤에 고쳐진 값도 따라감, 조회 한 번이라 시간은 같음) */ add(k, { from: k === "gross" && mon < g[0] ? mon : g[0], to: Y, ...(k === "gross" ? {} : { redo: g }), why: s.st === "night" ? "마감 직후 값이라 확정값으로 다시 읽음" : `${mdw(Y)} 자료가 아직 없음` }); });
  /* 빈 날 채우기: 어제 것이 다 있을 때만, 하루 한 번, 많아야 5일 */
  if (!tasks.length && !wait.length && !runList(D.gwRuns).some((r) => r.src === "srv-heal" && r.bf && kst(r.t1).day === T)) {
    for (const k of ["gross", "menu", "sets"]) {
      const miss = gapsOf(D, k, addDay(T, -C.back), addDay(T, -2)); if (!miss.length) continue;
      const got = miss.slice(-C.backDays); add(k, { from: got[0], to: got[got.length - 1], redo: got, why: `빈 날 ${miss.length}일 가운데 ${got.length}일 채움`, bf: 1 }); if (tasks.length) break;
    }
  }
  /* 1~2분 뒤면 풀리는 것은 이 창에 같이 태움 (실패한 때가 몇 초 달라 창이 둘로 나뉘지 않게) */
  if (tasks.length && !tasks[0].bf) wait.filter((e) => e.at - now <= 5 * 60e3).forEach((e) => { tasks.push(e._x); wait.splice(wait.indexOf(e), 1); });
  const ord = Object.keys(KINDS); tasks.sort((a, b) => ord.indexOf(a.k) - ord.indexOf(b.k)); wait.forEach((e) => { delete e._x; });
  const hold = tasks.length ? holdOf(D, now, C, dn) : wait.length ? `${minT(kst(wait.reduce((a, x) => Math.min(a, x.at), Infinity)).hm)}에 다시 읽음` : "할 일 없음";
  const pick = tasks.slice(0, C.max);
  return { tasks: tasks, stuck: stuck, wait: wait, hold: hold, pick: hold ? [] : pick, why: pick.map((x) => `${kindT(x.k)}: ${x.why}`).join(" · ") };
}
function healDrop(sp, now, cfg) {
  const C = Object.assign({}, HEAL, cfg || {}), hm = kst(now).hm; if (!isObj(sp) || sp.status !== "pending" || !/^srv-(heal|close2)$/.test(str(sp.src))) return false;
  return now - (sp.at || 0) > 8 * 60e3 || (sp.src === "srv-heal" && !C.slots.some((s) => hm >= s[0] && hm <= s[1] + 5));
}
function healReq(pick, sp, now, src) {
  const arg = (x) => ({ from: x.from, to: x.to, ...(x.redo ? { redo: x.redo } : {}) }), h = pick[0], also = {}, parts = {}, ks = {}; if (!h) return null;
  pick.forEach((x) => { ks[x.k] = 1; }); pick.slice(1).forEach((x) => { also[x.k] = { ...arg(x), at: now }; });
  Object.keys(isObj(sp && sp.parts) ? sp.parts : {}).forEach((k) => { const v = sp.parts[k]; if (v && v.doneAt && now - v.doneAt < 12 * 3600e3 && !ks[k]) parts[k] = v; });
  return { id: now, at: now, status: "pending", src: src || "srv-heal", kind: h.k, ...arg(h), ...(h.bf ? { bf: 1 } : {}), ...(Object.keys(also).length ? { also: also } : {}), ...(Object.keys(parts).length ? { parts: parts } : {}) };
}
const pcAt = (D) => Math.max(+D._pcSeen || 0, +((D.misAgent || {}).at) || 0);
const verOld = (v, m) => { const a = str(v).split(".").map(Number), b = str(m).split(".").map(Number); for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) < (b[i] || 0); return false; };
const ago = (ms) => (ms < 90e3 ? "방금" : `${dur(ms)} 전`);
function health(D, now, o) {
  const x = o || {}, t = kst(now), T = t.day, rs = runStat(D.gwRuns, now), H = heal(D, now, x.heal), rows = [], biz = t.hm >= 9 * 60 && t.hm < 21 * 60 + 30;
  const put = (k, name, v, s, w, why, act) => rows.push({ k: k, t: name, v: v, s: s, w: w, why: why || "", do: act || "" });
  /* 1 매장 PC */
  const at = pcAt(D), age = at ? now - at : Infinity, ver = str((D.misAgent || {}).ver), old = x.minVer && ver && verOld(ver, x.minVer);
  const ps = !at ? "bad" : age < 25 * 60e3 ? "ok" : !biz ? (age < 16 * 3600e3 ? "ok" : "warn") : age < 60 * 60e3 ? "warn" : "bad";
  put("pc", "매장 PC", at ? `${ago(age)} 신호` : "신호 없음", old && ps === "ok" ? "warn" : ps, 20, ps === "bad" ? codeOf("pcoff").t : old ? `확장 ${ver} (새 판 ${x.minVer})` : "", ps === "bad" || ps === "warn" ? codeOf("pcoff").d : old ? codeOf("ver").d : "");
  /* 2 GW·MIS 로그인: 마지막으로 된 때보다 뒤에 로그인·연결 까닭으로 실패했나 */
  let okAt = 0, bad = null; Object.keys(rs).forEach((k) => { okAt = Math.max(okAt, rs[k].lastOk); if (rs[k].lastBad && DOWN.test(rs[k].c) && (!bad || rs[k].lastBad > bad.lastBad)) bad = rs[k]; });
  if (okAt || bad) put("login", "GW·MIS 연결", bad && bad.lastBad > okAt ? codeOf(bad.c).t : `${ago(now - okAt)} 확인`, bad && bad.lastBad > okAt ? (codeOf(bad.c).lv === 2 ? "bad" : "warn") : now - okAt < 26 * 3600e3 ? "ok" : "warn", 12, bad && bad.lastBad > okAt ? `${hhmm(bad.lastBad)} ${bad.s || codeOf(bad.c).t}` : "", bad && bad.lastBad > okAt ? advice(bad.c, { n: bad.today }) : "");
  /* 3 발주 전송 */
  const mp = D.misPush || {}, st = str(mp.status);
  if (mp.date === T || (/^(pending|running)$/.test(st) && now - (mp.at || 0) < 36 * 3600e3)) {
    const say = pushSay(mp, { now: now }), wait = now - (mp.at || 0), sl = slow(wait, rs.push, { floor: 60e3, med: 21e3 });
    const s = st === "done" ? "ok" : st === "error" ? (say.lv > 0 ? "bad" : "ok") : st === "cancel" ? "ok" : wait > 180e3 ? "bad" : sl ? "warn" : "ok";
    put("push", "발주 전송", say.head, s, 25, s === "ok" ? "" : sl || say.lines[0] || "", s === "ok" ? "" : say.do || (st === "pending" ? "매장 PC가 켜져 있고 크롬이 열려 있는지 확인" : "MIS 주문등록 화면에서 들어갔는지 확인"));
  } else put("push", "발주 전송", "오늘은 아직 없음", "ok", 25);
  /* 4 자료: 어제까지 확정본이 있나 */
  Object.keys(KINDS).forEach((k) => {
    const K = KINDS[k], s = kindState(D, k, now), late = t.hm >= 12 * 60 ? "bad" : t.hm >= K.by ? "warn" : "wait", r = rs[k] || {}, w8 = H.wait.find((e) => e.k === k), stop = H.stuck.find((e) => e.k === k);
    let lv = s.st === "final" ? "ok" : s.st === "night" ? (t.hm >= 12 * 60 ? "warn" : "wait") : late; if (stop && lv !== "ok") lv = "bad"; if (k === "xfer" && lv === "bad") lv = "warn";
    const v = s.st === "final" ? `${md(s.have)}까지` : s.st === "night" ? `${md(s.to)} 마감 직후 값` : s.have ? `${md(s.have)}까지` : s.st === "zero" ? "조회 실패" : "없음";
    const why = s.st === "final" ? "" : r.today > 0 ? `${hhmm(r.lastBad)} ${codeOf(r.c).t}` : s.st === "zero" ? "지난번 조회가 빈 표였음" : s.st === "night" ? "아침에 확정값으로 다시 읽음" : `${mdw(s.to)} 자료가 아직 없음`;
    put(k, kindT(k), v, lv, K.w, why, lv === "ok" ? "" : stop ? advice(stop.c, { n: stop.n, stop: 1 }) : w8 ? `${minT(kst(w8.at).hm)}에 스스로 다시 읽어요` : "스스로 다시 읽어요");
  });
  /* 5 마감 수집 (21:45 뒤) · 오늘 주문현황 최종본 (15:35 뒤, 오늘 전송했으면) */
  if (t.hm >= 21 * 60 + 45) { const c = cellOf(D, "gross", T); put("close", "마감 수집", c ? "오늘 값 읽음" : "아직", c ? "ok" : t.hm >= 22 * 60 + 30 ? "bad" : "warn", 6, c ? "" : "문 닫은 뒤 매출을 아직 못 읽음", c ? "" : "매장 PC를 켜 두면 스스로 다시 읽어요"); }
  if (t.hm >= 15 * 60 + 35 && mp.date === T && st === "done") { const a = +((D["misOrder." + T] || {}).at) || 0, ok = a >= atK(T, DEADLINE) || (D.misOrderToday || {}).day === T; put("fin", "MIS 최종 주문", ok ? "대조함" : "아직 못 읽음", ok ? "ok" : "warn", 4, ok ? "" : "마감 뒤 주문현황을 아직 못 읽음", ok ? "" : "다음 창이 열릴 때 같이 읽어요"); }
  /* 6 HR (건수만) */
  const hr = D.hrStatus || {}; if (hr.at) { const a = now - hr.at; put("hr", "HR 읽기", `${ago(a)}`, a < 50 * 3600e3 ? "ok" : "warn", 2, a < 50 * 3600e3 ? "" : hr.err ? codeOf(code(isObj(hr.err) ? `${str(hr.err.error)} ${str(hr.err.detail)}` : hr.err)).t : "이틀 넘게 새로 못 읽음", a < 50 * 3600e3 ? "" : codeOf("hrlogin").d); }
  const VAL = { ok: 1, wait: 1, warn: 0.5, bad: 0 }, W = rows.reduce((a, r) => a + r.w, 0), score = Math.round((100 * rows.reduce((a, r) => a + r.w * VAL[r.s], 0)) / (W || 1));
  const pb = rows.filter((r) => r.s === "bad").concat(rows.filter((r) => r.s === "warn")).sort((a, b) => VAL[a.s] - VAL[b.s] || b.w - a.w);
  return { score: score, s: pb.some((r) => r.s === "bad") ? "bad" : pb.length ? "warn" : "ok", rows: rows, line: pb.length ? `건강 ${score}점 · ${pb.slice(0, 2).map((r) => `${r.t} ${r.why || r.v}`).join(" · ")}${pb.length > 2 ? ` 외 ${pb.length - 2}개` : ""}` : `건강 ${score}점 · 모두 정상`, heal: H };
}
const EUN = (w) => josa(w, "을", "를");
function diary(log, d, o) {
  const x = o || {}, list = runList(log).filter((r) => kst(r.t1).day === d), out = [], failed = {}, by = {}, ids = [];
  list.forEach((r) => { if (!by[r.id]) { by[r.id] = []; ids.push(r.id); } by[r.id].push(r); });
  ids.forEach((id) => {
    const rs = by[id], ok = rs.filter((r) => r.ok), no = rs.filter((r) => !r.ok), t1 = rs[rs.length - 1].t1, self = /^srv-heal$/.test(rs[0].src) ? "스스로 다시 확인해 " : "";
    if (ok.length) {
      const p = ok.find((r) => r.k === "push"); if (p) out.push({ t: hhmm(p.t1), s: "ok", text: `발주 ${p.m || p.n || ""}개 전송 완료 (${dur(p.t1 - p.t0)})` });
      const z = ok.filter((r) => r.k !== "push"); if (z.length) { const again = z.filter((r) => failed[r.k]); out.push({ t: hhmm(t1), s: "ok", text: `${self}${EUN(z.map((r) => kindT(r.k) + (r.n > 1 && /^(orders|recv|menu|sets)$/.test(r.k) && x.n ? ` ${comma(r.n)}줄` : "")).join(" · "))} 읽음${again.length ? ` (${again.map((r) => `${kindT(r.k)} ${failed[r.k] + 1}번째에 성공`).join(", ")})` : ""}` }); z.forEach((r) => { delete failed[r.k]; }); }
    }
    no.forEach((r) => { failed[r.k] = (failed[r.k] || 0) + 1; const c = codeOf(r.c), g = retryIn(r.c, failed[r.k]); out.push({ t: hhmm(r.t1), s: c.lv === 2 ? "bad" : c.lv ? "warn" : "ok", text: r.k === "push" ? `발주 전송이 멈춤: ${c.t}` : `${EUN(kindT(r.k))} 못 읽음: ${c.t}${g ? ` → ${Math.round(g / 60e3)}분 뒤 다시` : ""}` }); });
  });
  return out;
}
function unsent(D, now) {
  const T = kst(now).day, inp = D["input." + T], p0 = isObj(D.misPush) ? D.misPush : {}; if (!isObj(inp)) return null;
  const chk = p0.mode === "check", p = p0.date !== T ? {} : chk ? (isObj(p0.prev) ? p0.prev : {}) : p0, st = str(p.status), was = {}, rq = isObj(p0.req) ? p0.req : {}, nm = isObj(rq.names) ? rq.names : null, its = isObj(rq.items) ? rq.items : {}, gone = isObj(inp._at) ? inp._at : {};
  if (/^(pending|running|error)$/.test(st)) return null; if (nm) Object.keys(nm).forEach((c) => { was[nm[c]] = (was[nm[c]] || 0) + n0(its[c]); });
  const all = Object.keys(inp).filter((k) => k !== "_at" && isObj(inp[k])).map((k) => { const a = isObj(inp[k]._at) ? inp[k]._at : {}; return { k: k, q: n0(inp[k].o), at: +a.o || 0, mis: a.mis != null && a.mis === a.o }; }).concat(Object.keys(gone).filter((k) => !(k in inp)).map((k) => ({ k: k, q: 0, at: +gone[k] || 0 })));
  const sent = st === "done", t0 = +(chk ? p.doneAt : p.at) || 0, z = all.filter((r) => (sent ? r.at > t0 && !r.mis && (!nm || r.q !== (was[r.k] || 0)) : r.q > 0));
  return z.length ? { k: sent ? "after" : "late", n: z.length, names: z.map((r) => r.k), at: Math.max.apply(null, z.map((r) => r.at)) } : null;
}
function precheck(D, now, o) {
  const x = o || {}, T = kst(now).day, at = pcAt(D), rs = runList(D.gwRuns).filter((r) => kst(r.t1).day === T), good = rs.filter((r) => r.ok && r.k !== "hr").pop(), bad = rs.filter((r) => !r.ok && DOWN.test(r.c || "")).pop(), left = leftMin(now, x.end);
  if (!at || now - at > 25 * 60e3) return { ok: 0, s: "bad", k: "pcoff", text: "매장 PC 신호가 없어요", why: at ? `마지막 신호 ${hhmm(at)}` : "신호를 받은 적이 없음", do: codeOf("pcoff").d, left: left };
  if (bad && (!good || bad.t1 > good.t1)) return { ok: 0, s: "bad", k: bad.c, text: codeOf(bad.c).t, why: `${hhmm(bad.t1)} ${bad.s || ""}`.trim(), do: advice(bad.c, { kind: "order", left: left }), left: left };
  if (x.minVer && verOld((D.misAgent || {}).ver, x.minVer)) return { ok: 0, s: "warn", k: "ver", text: codeOf("ver").t, why: `지금 ${(D.misAgent || {}).ver}`, do: codeOf("ver").d, left: left };
  if (!good) return { ok: 1, s: "wait", k: "", text: "매장 PC는 켜져 있어요. 오늘 MIS 로그인은 아직 확인 전이에요", why: "", do: "", left: left };
  return { ok: 1, s: "ok", k: "", text: `발주 보낼 준비가 됐어요 (${hhmm(good.t1)} MIS 접속 확인)`, why: "", do: "", left: left };
}
function massBad(log, now) {
  const last = {}, by = {}; runList(log).forEach((r) => { if (KINDS[r.k] && kst(r.t1).day === kst(now).day) last[r.k] = r; });
  Object.keys(last).forEach((k) => { const r = last[k]; if (!r.ok && codeOf(r.c).lv > 0 && r.c !== "short") (by[r.id] = by[r.id] || []).push(r); });
  const g = Object.keys(by).map((i) => by[i]).filter((a) => a.length >= 3)[0]; return g ? { n: g.length, t: g.map((r) => kindT(r.k)).join(" · "), at: Math.max.apply(null, g.map((r) => r.t1)), c: g[0].c } : null;
}
function alerts(D, now, sent, o) {
  const x = o || {}, S = sent || {}, t = kst(now), T = t.day, mp = D.misPush || {}, st = str(mp.status), out = [], rs = runStat(D.gwRuns, now), wait = now - (mp.at || 0), left = leftMin(now, x.end);
  const add = (key, lv, title, body) => { if (!S[key]) out.push({ key: key, lv: lv, title: tidy(title, 40), body: tidy(body, 160) }); };
  const un = left > 0 ? unsent(D, now) : null, nn = un ? `${un.names.slice(0, 3).join(" · ")}${un.n > 3 ? " …" : ""}` : ""; /* 14:15까지 안 보냄 · 보낸 뒤 고치고 10분(마감 15분 앞부터는 3분) 넘게 다시 안 보냄 (GA-11) */
  if (un && un.k === "late" && left <= 15) add(`push:${T}:late`, 2, "오늘 발주를 아직 안 보냈어요", `폰에 적은 발주 ${un.n}개가 MIS로 안 갔어요. 주문 마감까지 ${left}분 남았으니 앱에서 [GW 전송]을 눌러 주세요 (MIS에 직접 넣었으면 괜찮아요)`);
  if (un && un.k === "after" && now - un.at >= (left <= 15 ? 3 : 10) * 60e3) add(`push:${mp.id}:after`, 2, "보낸 뒤에 고친 발주가 있어요", `${nn} ${un.n}개는 MIS에 안 들어갔어요. 주문 마감까지 ${dur(left * 60e3)} 남았으니 [GW 전송]을 한 번 더 눌러 주세요`);
  if (mp.date === T) {
    const say = pushSay(mp, { now: now });
    if (st === "error" && say.lv > 0 && wait < 3 * 3600e3) add(`push:${mp.id}:error`, 2, "발주 전송이 멈췄어요", `${say.head}. ${say.do}`);
    else if (st === "pending" && wait > 60e3 && wait < 3 * 3600e3) add(`push:${mp.id}:wait`, 2, "매장 PC가 전송을 안 받아요", `${dur(wait)}째 기다리는 중. ${left > 0 && left < 30 ? "마감이 가까우니 MIS에 직접 넣는 것이 안전해요" : left <= 0 && left > -60 ? "MIS 주문 마감이 지났어요. 업체나 구매팀에 전화로 넣어야 해요" : "매장 PC와 크롬이 켜져 있는지 확인해 주세요"}`);
    else if (st === "running") { const sl = slow(wait, rs.push, { floor: 90e3, med: 21e3 }); if (sl && wait < 3 * 3600e3) add(`push:${mp.id}:slow`, 1, "발주 전송이 오래 걸려요", `${sl}. ${left < 30 && left > -60 ? "MIS 화면에서 들어갔는지 확인해 주세요" : "끝나면 앱에 표시돼요"}`); }
    if (isObj(mp.fin) && mp.fin.n > 0 && (arr(mp.fin.diff).length || arr(mp.fin.miss).length)) add(`fin:${T}`, 2, "MIS 최종 주문이 앱과 달라요", matchSay(mp.fin, { max: 4 }));
  }
  if (t.hm >= 12 * 60 + 5 && t.hm <= 14 * 60 && mp.date !== T) { const p = precheck(D, now, x); if (!p.ok) add(`pre:${T}`, p.s === "bad" ? 2 : 1, "발주 전송 준비가 안 됐어요", `${p.text}${p.why ? ` (${p.why})` : ""}. ${p.do}`); }
  const H = t.hm >= 8 * 60 ? heal(D, now) : { stuck: [], wait: [] }, mb = t.hm >= 8 * 60 ? massBad(D.gwRuns, now) : null;
  if (mb && now - mb.at < 3 * 3600e3) add(`many:${T}`, 1, `자료 ${mb.n}가지를 한꺼번에 못 읽었어요`, `${hhmm(mb.at)} ${mb.t}: ${codeOf(mb.c).t}. ${H.wait.length ? `${hhmm(Math.min.apply(null, H.wait.map((w) => w.at)))}에 스스로 다시 읽어요` : "스스로 다시 읽어요"}`);
  /* 로그인·비밀번호는 다시 해도 풀리지 않는 일이 많아 8시부터 바로, 나머지는 스스로 다시 읽을 틈을 주고 9시 30분부터 */
  H.stuck.filter((s) => t.hm >= 9 * 60 + 30 || (s.k === "login" && (HUMAN.test(s.c) || codeOf(s.c).login))).forEach((s) => add(`data:${T}:${s.k}`, 1, s.k === "login" ? "매장 PC가 GW·MIS에 못 들어가고 있어요" : `${EUN(kindT(s.k))} 오늘 못 읽었어요`, `${codeOf(s.c).t}. ${advice(s.c, { n: s.n + 1 })}`));
  if (t.hm >= 22 * 60 + 30 && !cellOf(D, "gross", T)) add(`close:${T}`, 1, "오늘 마감 매출을 못 읽었어요", "매장 PC가 켜져 있으면 스스로 다시 읽어요. 내일 아침에도 다시 봐요");
  const side = (k) => (/^(push|fin|pre):/.test(k) ? 1 : 0), used = [0, 0]; Object.keys(S).forEach((k) => { if (k.indexOf(T) >= 0 || kst(S[k]).day === T) used[side(k)]++; });
  return out.filter((a) => used[side(a.key)]++ < (x.max || 6));
}
function brief(D, now, o) {
  const T = kst(now).day, H = health(D, now, o), mp = D.misPush || {}, p = mp.date === T ? pushSay(mp, { now: now }) : null, need = H.rows.filter((r) => r.s === "bad" || r.s === "warn"), dataBad = need.filter((r) => KINDS[r.k]), self = runList(D.gwRuns).filter((r) => r.src === "srv-heal" && r.ok && kst(r.t1).day === T).length;
  return [
    `전송: ${p ? p.head : "오늘은 아직 없음"}${isObj(mp.fin) && mp.date === T ? ` · ${matchSay(mp.fin, { max: 3 })}` : ""}`,
    `자료: ${dataBad.length ? dataBad.map((r) => `${r.t} ${r.v}`).join(" · ") : `${md(addDay(T, -1))}까지 모두 있음`}${self ? ` · 스스로 다시 읽어 채운 것 ${self}개` : ""}`,
    `할 일: ${need.filter((r) => r.do && !/^스스로|에 스스로/.test(r.do)).slice(0, 2).map((r) => `${r.t}: ${r.do}`).join(" / ") || "없음"}`,
  ];
}
const DOC_ACT = { wait: "스스로 다시 할 때까지 기다리기", heal: "자료 다시 읽기(조회만)", phone: "폰에서 할 일이 있음", pc: "매장 PC에서 할 일이 있음", dev: "프로그램을 고쳐야 함" };
function docIn(D, now, q) {
  const H = health(D, now), rs = runList(D.gwRuns).filter((r) => r.t1 > now - 3 * DAY).slice(-30), codes = {}; Object.keys(CODES).forEach((k) => { codes[k] = CODES[k].t; });
  return { ask: mask(q, 200), now: `${mdw(kst(now).day)} ${kst(now).t}`, score: H.score, bad: H.rows.filter((r) => r.s === "bad" || r.s === "warn").map((r) => ({ k: r.k, t: r.t, v: r.v, why: mask(r.why, 100) })),
    runs: rs.map((r, i) => ({ id: "r" + (i + 1), at: `${md(kst(r.t1).day)} ${hhmm(r.t1)}`, k: r.k, t: kindT(r.k), ok: r.ok, ...(r.c ? { c: r.c } : {}), ...(r.s ? { s: mask(r.s, 90) } : {}), sec: Math.round((r.t1 - r.t0) / 1000), ...(r.n != null ? { n: r.n } : {}) })), screens: arr((D.gwLearn || {}).diff).slice(-5).map((e) => mask(e.t, 120)), codes: codes, acts: DOC_ACT };
}
function docOut(a, inp) {
  if (!isObj(a) || !isObj(inp)) return null;
  const ids = {}; arr(inp.runs).forEach((r) => { ids[r.id] = r; }); const ev = arr(a.ev).map(str).filter((e) => ids[e]), say = tidy(a.say, 220);
  if (!CODES[a.cause] || !DOC_ACT[a.act] || !say || !/[가-힣]/.test(say) || (arr(inp.runs).length && !ev.length) || ev.length !== arr(a.ev).length) return null;
  if (/https?:|\w\.[a-z]{2,}|<[a-z]|```|비밀번호|암호|열쇠|토큰|인증번호|계좌|송금|(지우|지워|삭제)|(보냈|고쳤|눌렀|저장했|바꿨|껐)(어요|습니다)/i.test(say)) return null; /* 주소 · 비밀 · 지우라는 말 · 스스로 했다는 말 */
  const src = JSON.stringify(inp); if ((say.match(/\d[\d,.:/]*\d|\d/g) || []).some((n) => n.length > 1 && src.indexOf(n) < 0)) return null;
  return { cause: a.cause, t: CODES[a.cause].t, act: a.act, say: say, ev: ev, sure: a.sure === "high" ? "high" : a.sure === "mid" ? "mid" : "low" };
}
const LOCK_WHO = { phone: "등록한 폰", pc: "매장 PC", helper: "도우미" };
function lockNeed(b, cur) {
  const a = str(b && b.action), k = str(b && b.key), v = isObj(b && b.value) ? b.value : isObj(b && b.patch) ? b.patch : {};
  if (a === "restore") return ["phone"];
  if (a === "claim") return ["pc"];
  if (!/^(set|merge|append)$/.test(a)) return [];
  if (k === "misPush") {
    const st = str(v.status), same = isObj(cur) && (v.id == null || v.id === cur.id);
    if (st === "error" && same && !v.saved && !isObj(v.res)) return []; /* 확장이 적는 '멈춤' 한 줄: 남의 창이 도는 중이면 guardPush 가 막음 */
    if (st === "pending" && same && isObj(b.if) && b.if.by != null) return ["pc", "phone", "helper"]; /* 맡은 PC가 아직 안 넣고 돌려놓기('이미 입력 중' · 창이 닫혀 한 번 더 엶) */
    return st === "pending" || st === "cancel" || (b.if == null && a === "set") ? ["phone", "helper"] : ["pc", "phone", "helper"];
  }
  if (/^input\./.test(k)) return ["phone", "pc", "helper"];
  if (k === "misKnown") return ["pc", "phone", "helper"];
  if (k === "invPush" || (k === "salesPush" && ((str(v.status) === "pending" && v.kind === "stockreg") || (isObj(v.also) && v.also.stockreg)))) return ["phone", "helper"]; /* 실사재고등록(12/31)은 조회가 아니라 MIS 에 재고를 씀 */
  if (/^master\./.test(k) || k === "btnLock" || k === "gwAutoCfg") return ["phone", "helper"];
  if (/^gw(Runs|Days|Learn|Push|Lock|Auto$)/.test(k)) return a === "set" && b.value === null ? ["phone", "helper"] : ["server"]; /* 통째로 지우기만: 배운 것이 틀렸을 때 다시 배우게 */
  return [];
}
function lockOk(b, who, cur) { const n = lockNeed(b, cur); return !n.length || n.indexOf(who || "") >= 0; }
const SALES_KINDS = /^(gross|menu|now|scout|hour|orders|ordtoday|recv|sets|xfer|linecheck|ledger|stockscout|stockreg)$/;
function salesBad(v, now) {
  if (!isObj(v)) return v == null ? "" : "모양이 이상함"; if (v.status !== "pending") return "";
  if (v.kind != null && !SALES_KINDS.test(v.kind)) return "모르는 종류"; if (typeof v.id !== "number" || Math.abs(now - v.id) > 30 * 60e3) return "시각이 이상함";
  if (["from", "to"].some((k) => v[k] != null && !isDay(v[k]))) return "날짜가 이상함"; if (isDay(v.from) && isDay(v.to) && diffDay(v.from, v.to) > 400) return "기간이 너무 김";
  if (isObj(v.also) && Object.keys(v.also).some((k) => !SALES_KINDS.test(k))) return "모르는 종류"; if (str(v.src).length > 24) return "보낸 곳이 이상함";
  return "";
}
function pinGate(tries, now) {
  const a = arr(tries).filter((t) => now - t < 40 * 60e3).sort((x, y) => x - y); for (let i = a.length - 1; i >= 4; i--) if (a[i] - a[i - 4] < 10 * 60e3) { const end = a[i] + 30 * 60e3; return now < end ? { ok: false, wait: end - now } : { ok: true, wait: 0 }; }
  return { ok: true, wait: 0 };
}
const appCode = (r, d) => { const s = (r && r.swap) || {}; return str(s.code && s.at && d >= s.at ? s.code : r && r.code).trim(); };
const appCodes = (r) => [...new Set([str(r && r.code)].concat(arr(r && r.old).map(str), str(((r && r.swap) || {}).code)).map((c) => c.trim()).filter(Boolean))];
function appTable(rows, d) {
  const by = {}, name = {}, alt = {}; arr(rows).forEach((r) => { if (isObj(r) && r.name) by[r.name] = r; });
  Object.keys(by).forEach((n) => {
    const c = appCode(by[n], d), all = appCodes(by[n]); all.forEach((k) => { if (!name[k] || k === c) name[k] = n; });
    if (c) alt[c] = [...new Set(arr(alt[c]).concat(all.filter((k) => k !== c)))];
  });
  return { by: by, name: name, alt: alt };
}
function appRanges(D, T, d) {
  const list = {}, from = addDay(d, -60), now_ = (c) => { const n = T.name[c]; return (n && appCode(T.by[n], d)) || str(c); }, mis = (x) => arr((D["misOrder." + x] || {}).rows);
  Object.keys(D || {}).forEach((k) => {
    const m = /^(misOrder|input)\.(\d{4}-\d\d-\d\d)$/.exec(k), x = m && m[2]; if (!m || x < from || x >= d) return;
    if (mis(x).length) list[x] = mis(x).map((r) => ({ code: now_(r && r.code), qty: r && r.qty }));
    else if (m[1] === "input" && isObj(D[k])) list[x] = Object.keys(D[k]).filter((n) => T.by[n]).map((n) => ({ code: appCode(T.by[n], d), qty: (D[k][n] || {}).o }));
  });
  return ranges(list, d);
}
function appPlan(T, inp, d, o) {
  const x = o || {}, k = x.known || {}, lines = [], nocode = [], join = [], one = {}, items = {}, raw = [];
  Object.keys(inp || {}).forEach((n) => {
    const v = inp[n], q = isObj(v) && n !== "_at" ? num(v.o) : { ok: true }; if (q.ok && !q.v) return; /* 빈칸·0 */
    const r = T.by[n] || {}, c = appCode(r, d), rec = num(v.r), l = { code: c, name: n, q: q.ok ? q.v : str(v.o), r: rec.ok && rec.v != null ? rec.v : null, vendor: str(r.vendor), unit: str(r.unit) };
    if (!c) { nocode.push(l); return; } raw.push(Object.assign({}, l));
    const a = one[c]; if (!a) { one[c] = l; lines.push(l); return; }
    if (!q.ok || typeof a.q !== "number") { a.q = str(v.o); return; } /* 못 읽는 수량이 하나라도 있으면 그 줄은 멈춤 */
    a.also = arr(a.also).concat(n); a.q += l.q; if (join.indexOf(a) < 0) join.push(a); /* 같은 코드의 품목이 둘이면 더해서 한 줄로 (예전엔 뒤의 것만 들어갔음) */
  });
  lines.forEach((l) => { items[l.code] = l.q; });
  const mine = (c) => { const n = T.name[c]; return !!n && !appCodes(T.by[n]).some((z) => n0(items[z]) > 0); }; /* 앱 품목이고, 그 품목이 다른 코드로 이미 가고 있지 않을 때만 */
  const zero = zeroOf(k, d, items, mine).map((c) => ({ code: c, name: T.name[c], q: n0((k.p || {})[c]) || n0((k.q || {})[c]) })), ck = check(lines, { ranges: x.rg }), bad = raw.length > lines.length ? check(raw, {}).stop.filter((b) => b.k !== "dup") : []; /* 못 보낼 수량은 합치기 전 칸마다 봄 (-3 과 5 를 더해 2 로 넘어가지 않게) */
  return { lines: lines, nocode: nocode, join: join, zero: zero, stop: bad.length ? bad : ck.stop, warn: ck.warn, n: ck.n, sum: ck.sum };
}
function appReq(pl, d, rg, okd) {
  const r = req(d, pl.lines.concat(pl.nocode), pl.zero.map((z) => z.code)), g = {}, nm = {};
  pl.lines.forEach((l) => { nm[l.code] = l.name; if ((rg || {})[l.code]) g[l.code] = rg[l.code]; }); pl.zero.forEach((z) => { nm[z.code] = z.name; });
  return Object.assign(r, { rg: g, names: nm }, arr(okd).length ? { okd: okd } : {});
}
const appBase = (p) => (p && p.mode === "check" && isObj(p.prev) ? Object.assign({ date: p.date, req: p.req, at: p.prev.doneAt }, p.prev) : p);
function appLast(D, d) {
  const p = appBase(D.misPush) || {}, h = D["gwPush." + d] || {}, e = arr(h.list).filter((z) => z && z.st === "done" && !z.mode).pop();
  if (p.date === d && p.status === "done" && isObj(p.req) && isObj(p.req.items)) return { items: p.req.items, names: p.req.names || {}, zero: arr(p.req.zero), at: +p.doneAt || +p.at };
  return isObj(h.items) && e ? { items: h.items, names: h.names || {}, zero: [], at: +e.doneAt || +e.at } : null;
}
function appDiff(last, r, now) {
  if (!last) return null; const a = last.items, b = r.items, nm = Object.assign({}, last.names, r.names), all = [...new Set(Object.keys(a).concat(Object.keys(b)))];
  const ch = all.filter((c) => n0(a[c]) !== n0(b[c])).concat(arr(r.zero).filter((c) => !(c in a) && last.zero.indexOf(c) < 0));
  return { n: ch.length, names: ch.map((c) => nm[c] || c), at: last.at, ms: now - last.at };
}
function appSlow(p, D, st, now) {
  if (!p || !/^(pending|running)$/.test(str(p.status))) return null;
  const at = +p.at || now, ag = D.misAgent || {}, lim = kst(now).hm >= 14 * 60 + 15 ? 60e3 : 90e3, t0 = +p.startAt - at > 60e3 ? +p.startAt : at; /* PC가 늦게 켜져 맡은 전송은 맡은 때부터 셈 */
  const t = slow(now - t0, st && st.med ? { med: Math.min(st.med, 60e3) } : null, { floor: lim, med: 21e3 }), news = Math.max(at, +p.startAt || 0, +p.progAt || 0, +ag.stepAt > at ? +ag.stepAt : 0);
  return t ? { t: t, w: dur(now - t0), stuck: now - news >= lim ? 1 : 0 } : null;
}
function appNote(p) {
  const r = (p && p.res) || {}, n = (k) => arr(r[k]).length, etc = n("left") + n("nocode") + n("warn") + n("dlg") + n("late");
  return { n: n("adopt") + n("zero") + etc, a: [n("adopt") ? `MIS 값 따름 ${n("adopt")}` : "", n("zero") ? `0으로 ${n("zero")}` : "", etc ? `알릴 것 ${etc}` : ""].filter(Boolean) };
}
function appFin(D, p0, T, d, items, now) { /* 마감 뒤이면서 이 전송이 끝난 뒤에 읽은 주문만 */
  const p = appBase(p0); if (!p || p.status !== "done") return null; const f = (p0 && p0.fin) || p.fin; if (isObj(f) && f.n > 0) return f;
  const m = D["misOrder." + d], its = isObj(p.req) && isObj(p.req.items) ? p.req.items : items; if (!m || !arr(m.rows).length || !(+m.at >= Math.max(atK(d, DEADLINE), +p.doneAt || 0)) || (now && m.at > now + 10 * 60e3) || !isObj(its)) return null;
  const nm = Object.assign({}, (p.req || {}).names); Object.keys(its).forEach((c) => { if (!nm[c] && T.name[c]) nm[c] = T.name[c]; });
  const r = match(its, m.rows, { names: nm, alt: T.alt }); return r.n ? Object.assign({ at: +m.at }, r) : null;
}
const appBad = (m) => arr(m && m.diff).length + arr(m && m.miss).length;
function appAfter(T, inp, known, p0, d) {
  const p = appBase(p0), k = known || {}, q = isObj(k.q) ? k.q : {}, sent = p && isObj(p.req) && isObj(p.req.items) ? p.req.items : null, sum = {}, nm = {}, out = [];
  if (!p || p.status !== "done" || p.date !== d || k.date !== d || !(p0.mode === "check" || k.at >= (p.at || 0))) return out;
  Object.keys(T.by).forEach((n) => { const c = appCode(T.by[n], d), v = n0(((inp || {})[n] || {}).o); if (!c) return; sum[c] = (sum[c] || 0) + v; if (!nm[c] || v > 0) nm[c] = n; });
  Object.keys(sum).forEach((c) => {
    const has = c in q, mis = has ? n0(q[c]) : 0; if (!has && !(sent && !(c in sent) && sum[c] > 0)) return; /* 보냈는데 MIS에서 못 찾은 코드는 결과 글이 따로 말함 */
    if (Math.abs(sum[c] - mis) > 1e-9) out.push({ code: c, name: nm[c], app: sum[c], mis: mis });
  });
  return out;
}
const appW = (s) => str(s).split("").reduce((a, c) => a + (/[가-힣]/.test(c) ? 11.6 : /\d/.test(c) ? 7.3 : /[ :·/.,()I]/.test(c) ? 3.3 : /[MW⚠⏹✓]/.test(c) ? 10.8 : 8), 0);
const appFit = (room, wide, a) => a.find((s) => s && (wide || appW)(s) <= room) || a[a.length - 1];
const APP_C = { gwpw: "GW 비밀번호 없음", gwbad: "GW 비밀번호가 다름", gwchg: "GW 비밀번호 변경 필요", gwdup: "GW 중복 로그인", pair: "PC 등록 안 됨", gwlock: "GW 로그인 쉬는 중", gwmenu: "경영정보를 못 찾음", nogroup: "MIS에 없는 품목", nocode: "품목코드 없음", mismatch: "저장 수량이 다름", unsure: "저장 확인 못 함", stale: "MIS 화면이 안 바뀜", sheet: "시트 연결 안 됨", script: "프로그램 못 받음", slow: "시간 안에 못 끝냄", empty: "MIS가 빈 표를 줌", yield: "순서를 비켜 줌", session: "MIS 연결 끊김", busy: "다른 입력 도는 중", dialog: "처음 보는 확인창", save: "시트 저장 못 함", deadline: "주문 시간 지남", unknown: "까닭 모를 멈춤" };
const appLn = (k, st, cls, tap) => ({ k: k, st: st, cls: cls || "", tap: tap ? 1 : 0 });
const appAgo = (t) => t.replace(/(\d+)시간(?: \d+분)? 전/g, (m, h) => (h >= 48 ? `${Math.floor(h / 24)}일 전` : `${h}시간 전`)).replace(/(\d+분) \d+초 전/g, "$1 전"); /* 폰에서는 짧게: '11시간 20분 전' → '11시간 전', '3분 12초 전' → '3분 전', 이틀이 넘으면 'N일 전' */
const appSig = (D, now) => { const at = pcAt(D); return at ? appAgo(ago(now - at)) : "없음"; };
const appOn = (D, now) => now - pcAt(D) < 20 * 60e3;
function appLine(D, now, o) {
  const x = o || {}, ms = x.ms || {}, p = ms.p, t = kst(now), L = appLn, F = (...a) => appFit(x.room || 150, x.wide, a), au = ms.st === "run" || ms.st === "wait" ? null : autoHeld(D, t.day);
  if (au) return L("auto", arr(au.hold).length ? F(`⚠ 자동 전송 안 함 · 확인 ${au.hold.length}개`, `⚠ 자동 전송 멈춤 ${au.hold.length}개`) : F(`⚠ 자동 전송 안 함 · ${au.why}`, "⚠ 자동 전송 안 함"), "bad", 1);
  if (!p) return appIdle(D, now, x, F);
  const hm = hhmm(p.doneAt || now), sv = +p.saved || 0, tot = +p.total || 0, cnt = tot ? `${sv}/${tot}개` : p.saved == null ? "" : `${sv}개`, chk = p.mode === "check", k = str(p.code) || code(p.text), sig = appSig(D, now);
  if (ms.st === "run" || ms.st === "wait") {
    if (p.status === "cancel") return L("cancel", F("취소하는 중 · 넣던 그룹까지만", "취소하는 중"), "run");
    if (ms.st === "wait") return L("off", F(`PC 켜면 자동 입력 · 마지막 신호 ${sig}`, "PC 켜면 자동 입력"), "run", 1);
    if (x.slow) { const w = x.slow.stuck ? "멈춘 것 같아요" : "오래 걸려요"; return L(x.slow.stuck ? "stuck" : "slow", F(`${w} · ${x.slow.t}`, `${w} · ${x.slow.w}째`, w), x.slow.stuck ? "bad" : "run", 1); }
    if (p.status === "pending" && !x.prog) return now - p.at > 30e3 ? L("late", F(`PC가 아직 안 가져감 · 마지막 신호 ${sig}`, `PC가 아직 안 가져감 · ${dur(now - p.at)}째`, "PC가 아직 안 가져감"), "run", 1) : L("send", "매장 PC로 보내는 중", "run");
    const m = /전체\s*(\d+)\s*\/\s*(\d+)/.exec(str(x.prog)); return L("run", chk ? "MIS와 대조하는 중" : m ? `입력중 ${m[1]}/${m[2]}개` : "입력중", "run");
  }
  if (ms.st === "ok" || (chk && ms.st === "bad" && isObj(p.chk))) { /* 대조가 끝났으면 done 이든 error(다른 것이 있음)든 견준 결과를 말함 */
    const c = p.chk || {}, n = arr(x.after).length, over = t.hm >= DEADLINE;
    if (chk) return appBad(c) ? L("chk", F(`⚠ ${hm} MIS와 ${appBad(c)}개 다름`, `⚠ MIS와 ${appBad(c)}개 다름`), "bad", 1) : L("chk", c.n ? F(`✓ ${hm} MIS와 ${c.n}개 모두 같음`, `✓ MIS와 ${c.n}개 모두 같음`) : `✓ ${hm} MIS와 대조함`, "ok", 1);
    if (n && !(x.fin && over)) return L("after", over ? F(`⚠ 전송 뒤 바꾼 수량 ${n}개 · MIS엔 안 들어감`, `⚠ MIS에 안 들어간 수량 ${n}개`, `⚠ MIS에 안 들어감 ${n}개`) : F(`⚠ 전송 뒤 바꾼 수량 ${n}개 · 다시 전송`, `⚠ 전송 뒤 바꾼 수량 ${n}개`), "bad", 1);
    if (x.fin) return appBad(x.fin) ? L("fin", F(`⚠ MIS 최종 주문과 ${appBad(x.fin)}개 다름`, `⚠ MIS 최종 ${appBad(x.fin)}개 다름`), "bad", 1) : L("fin", F(`✓ MIS 최종 주문과 ${x.fin.n}개 모두 같음`, "✓ MIS 최종 주문과 모두 같음", "✓ MIS 최종 주문과 같음"), "ok", 1);
    const m = appNote(p), one = `✓ ${hm} 저장 완료 ${cnt}`.trim(); return L("ok", m.n ? F([one].concat(m.a.slice(0, 2)).join(" · "), `✓ ${hm} 저장 완료 · 알릴 것 ${m.n}개`, `✓ 저장 완료 · 알릴 것 ${m.n}개`) : F(p.doneAt > p.at ? `${one} · ${dur(p.doneAt - p.at)}` : "", one, `✓ 저장 완료 ${cnt}`.trim()), "ok", 1);
  }
  if (ms.cancelled || (p.status === "error" && k === "cancel")) return L("stop", sv ? F(`⏹ ${hm} 전송 취소 · ${sv}개는 들어감`, `⏹ 전송 취소 · ${sv}개는 들어감`) : F(appNil(p) ? `⏹ ${hm} 전송 취소 · MIS는 그대로` : "", `⏹ ${hm} 전송 취소`), "", 1);
  if (p.status !== "error") return ms.st === "bad" ? L("stale", F(appOn(D, now) ? "" : `⚠ PC 응답 없음 · 신호 ${sig}`, "⚠ PC 응답 없음 · 눌러서 보기", "⚠ PC 응답 없음"), "bad", 1) : L("", "");
  if (chk) return L("bad", F(`${hm} MIS와 대조 못 함 · ${codeOf(k).t}`, `${hm} MIS와 대조 못 함`), "", 1); /* 앞 전송 결과는 그대로라 빨강 아님 */
  if (p.unsure) return L("bad", sv && sv < tot && k === "unsure" ? F(`⚠ ${hm} ${cnt} 저장 · ${tot - sv}개는 확인 못 함`, `⚠ ${cnt} 저장 · ${tot - sv}개는 모름`) : sv ? F(`⚠ ${hm} ${cnt}까지 넣고 끊김 · 확인 필요`, `⚠ ${hm} ${cnt}까지 넣고 끊김`, `⚠ ${cnt}까지 넣고 끊김`) : F(`⚠ ${hm} 어디까지 들어갔는지 모름`, "⚠ 어디까지 들어갔는지 모름"), "bad", 1);
  if (sv) return L("bad", sv < tot ? F(`⚠ ${hm} ${cnt}만 저장 · 확인 필요 ${tot - sv}개`, `⚠ ${cnt}만 저장 · 확인 ${tot - sv}개`, `⚠ ${cnt}만 저장`) : F(`⚠ ${hm} ${cnt} 저장 · 확인할 것 있음`, `⚠ ${cnt} 저장 · 확인할 것 있음`, `⚠ ${cnt} 저장 · 확인`), "bad", 1);
  return L("bad", F(`⚠ ${hm} 확인 필요 · ${codeOf(k).t}`, `⚠ ${hm} ${codeOf(k).t}`, `⚠ ${hm} ${APP_C[k] || codeOf(k).t}`, `⚠ ${codeOf(k).t}`, `⚠ ${APP_C[k] || codeOf(k).t}`), "bad", 1);
}
const appNil = (p) => p.saved === 0 || /시작하기 전|아무것도/.test(str(p.text)); /* 아무것도 안 넣고 멈춤 */
function appPast(D, now, seen) {
  const p = D.misPush || {}, T = kst(now).day, st = str(p.status); if (!isDay(p.date) || p.date >= T || diffDay(p.date, T) > 4 || p.id === seen || p.mode === "check" || !/^(error|pending|running|cancel)$/.test(st)) return null;
  return st === "error" && !p.unsure && codeOf(str(p.code) || code(p.text)).lv === 0 ? null : { p: p, day: diffDay(p.date, T) === 1 ? "어제" : mdw(p.date), end: st === "error" };
}
const APP_S = { recv: "입고", orders: "주문현황", gross: "매출", menu: "메뉴 판매", sets: "세트 판매", xfer: "이동" };
const appData = (H) => H.rows.filter((r) => KINDS[r.k] && (r.s === "bad" || (r.s === "warn" && r.k !== "xfer"))).sort((a, b) => (a.s === b.s ? b.w - a.w : a.s === "bad" ? -1 : 1));
function appIdle(D, now, o, F) {
  const x = o || {}, t = kst(now), pa = appPast(D, now, x.seen), v = { minVer: x.minVer }, L = appLn;
  if (pa) { const w = pa.end ? "실패로 끝남" : "끝나지 않음"; return L("past", F(`⚠ ${pa.day} ${hhmm(pa.p.doneAt || pa.p.at)} 전송이 ${w}`, `⚠ ${pa.day} 전송이 ${w}`, `⚠ ${md(pa.p.date)} 전송이 ${w}`), "bad", 1); }
  const H = x.H || health(D, now, v), rs = appData(H), nm = rs.map((r) => APP_S[r.k]).join("·"), all = rs.length > 1 ? `자료 ${rs.length}가지` : nm, gone = (w) => F(w ? `⚠ 어제 ${nm} 못 읽음 · ${w}` : "", `⚠ 어제 ${nm} 못 읽음`, `⚠ 어제 ${all} 못 읽음`, "⚠ 어제 자료 못 읽음");
  if (t.dow !== 0 && t.hm >= 9 * 60 && t.hm < DEADLINE) {
    const c = precheck(D, now, v), at = pcAt(D); if (!c.ok && c.k === "pcoff") return L("pcoff", F(at ? `매장 PC 신호 없음 · 마지막 ${appSig(D, now)}` : "", at ? `매장 PC 신호 없음 · ${appSig(D, now)}` : "", "매장 PC 신호 없음"), now - at > 3600e3 || c.left < 90 ? "bad" : "", 1);
    if (!c.ok && c.k !== "ver") return L("pre", rs.length && c.left > 150 && /^(hang|nowin)$/.test(c.k) ? gone(c.text) : F(`⚠ 보낼 준비 안 됨 · ${c.text}`, `⚠ ${c.text}`, `⚠ ${APP_C[c.k] || "보낼 준비 안 됨"}`), "bad", 1); /* 아침에 창이 한 번 멈춘 것은 '무엇이 안 됐나'(어제 매출)부터 */
  }
  if (H.rows.some((r) => r.k === "close" && r.s === "bad")) return L("close", "⚠ 오늘 마감 매출 못 읽음", "bad", 1);
  if (rs.length) return rs.some((r) => r.s === "bad") ? L("data", gone(), "bad", 1) : L("data", F(`어제 ${nm} 아직 안 들어옴`, `어제 ${all} 안 들어옴`, "어제 자료 안 들어옴"), "", 1);
  return H.rows.some((r) => r.k === "pc" && r.s === "warn" && /확장/.test(r.why)) ? L("ver", "매장 PC 확장이 옛 판", "", 1) : L("", "");
}
const appPol = (s) => str(s).split(/\.\s+/).map((x) => (/\]$/.test(x) ? josa(x, "을", "를") + " 눌러 주세요" : x.replace(/넣기$/, "넣어 주세요").replace(/켜기$/, "켜 주세요").replace(/(끊긴|느린) 것$/, "$1 것 같아요").replace(/(확인|허용|저장)$/, "$1해 주세요").replace(/프로그램을 고쳐야 해요$/, "$&. 이 화면을 찍어 보내 주세요"))).join(". ");
const appDo = (k, left) => { const s = advice(k, { kind: "order", left: left }); return /^(vpn|mislogin)$/.test(k) ? s.replace(/급하면 MIS에 직접 넣기$/, "다른 PC에서 MIS가 열리면 목록을 복사해 직접 넣기").replace(/기다리지 말고 MIS에 직접 넣는 것이 안전해요$/, "다른 PC에서 MIS가 열리면 목록을 복사해 직접 넣고, 안 열리면 업체나 구매팀에 전화로 넣어 주세요") : s; };
const APP_TEL = "주문 마감이 지났어요. 다른 품목은 업체나 구매팀에 전화로 확인해 주세요";
const appBtn = (s) => s.replace(/다시 \[GW 전송\]/g, "[GW 전송]").replace(/\[GW 전송\]을/g, "[다시 보내기]를").replace(/\[GW 전송\]/g, "[다시 보내기]"); /* 이 창의 단추 이름으로 */
const appNo = (r) => arr(r.miss).length > 0 && arr(r.dlg).some((t) => /할 수 없|불가|중지|단종|품절|부족|아닙니다|초과|넘(었|습)/.test(t)); /* MIS가 안 받은 품목: 다시 보내도 같음 */
const appList = (a, f, n) => a.slice(0, n || 12).map(f).join("\n") + (a.length > (n || 12) ? `\n외 ${a.length - (n || 12)}개` : "");
const appSplit = (s) => {
  const i = s.indexOf(": "); if (!(i > 0 && i < 40)) return { t: "", x: s };
  const t = s.slice(0, i), x = s.slice(i + 2).replace(" · 지우려면", "\n지우려면"), a = x.split(", "); return { t: t, x: a.length > 1 && +(/(\d+)개$/.exec(t) || [])[1] === a.length ? a.join("\n") : x };
};
const appMiss = (text) => str(text).split("\n").map((s) => { const m = /^\s*(?:\[[^\]]*\]\s*)?(.+?)\s+앱\s+(\S+)\s*\/\s*MIS\s+(\S+)/.exec(s); return m ? `${m[1]} (앱 ${m[2]} · MIS ${/^\d|없음/.test(m[3]) ? m[3] : "확인 못 함"})` : ""; }).filter(Boolean);
const appRemain = (lines, known, p, d) => { const q = known && known.date === d && isObj(known.q) && p && known.at >= (p.at || 0) ? known.q : null; return q ? lines.filter((l) => !(l.code in q) || n0(q[l.code]) !== n0(l.q)) : lines; };
const appPairs = (m, put) => {
  if (arr(m.miss).length) put(`MIS에 없는 품목 ${m.miss.length}개`, appList(m.miss, (r) => `${r.name} ${r.app}`));
  if (arr(m.diff).length) put(`수량이 다른 품목 ${m.diff.length}개`, appList(m.diff, (r) => `${r.name} 앱 ${r.app} · MIS ${r.mis}`));
  if (arr(m.extra).length) put(`MIS에만 있는 품목 ${m.extra.length}개`, appList(m.extra, (r) => `${r.name} ${r.mis}`));
};
const appSheet = (D, now, o) => { const s = appSheet0(D, now, o); s.do = appPol(s.do); return s; };
function appSheet0(D, now, o) {
  const x = o || {}, ms = x.ms || {}, ln = appLine(D, now, x), k = ln.k, left = leftMin(now), rows = [], put = (t, s) => { if (s) rows.push({ t: t, x: s }); }, pa = k === "past" ? appPast(D, now, x.seen) : null, p = pa ? pa.p : ms.p;
  const out = { k: k, head: "", lv: ln.cls === "bad" ? 2 : 0, left: null, do: "", rows: rows, raw: "", code: "", again: 0, copy: 0, seen: 0 }, v = { minVer: x.minVer }, at = pcAt(D);
  const sig = () => put("매장 PC 마지막 신호", at ? `${kst(at).day === kst(now).day ? "" : mdw(kst(at).day) + " "}${hhmm(at)} (${appAgo(ago(now - at))})` : "받은 적 없음");
  /* 전송이 없을 때의 알림 */
  if (k === "pcoff" || k === "pre") { const c = precheck(D, now, v); put("까닭", c.why); put("아직 안 들어온 자료", appData(x.H || health(D, now, v)).map((r) => APP_T[r.k] || r.t).join(" · ")); return Object.assign(out, { head: c.text, do: left > 150 ? appDo(c.k, left).replace(/\. (급하면|다른 PC에서) [^.]*$/, "") : appDo(c.k, left), left: left, copy: 1 }); } /* 이른 아침에는 고칠 틈이 있음 */
  if (k === "auto") { /* 14:20 자동 전송이 멈춘 까닭 (1/2) */
    const g = autoHeld(D, kst(now).day); arr(g.hold).forEach((h) => put(`${h.n} ${h.q}`, h.why)); if (!arr(g.hold).length) put("까닭", g.why);
    return Object.assign(out, { head: `${hhmm(g.at)} 자동 전송을 안 했어요`, do: left > 0 ? "수량을 고치거나, 맞으면 [다시 보내기]를 눌러 주세요" : "주문 마감이 지났어요. MIS 주문현황을 확인해 주세요", left: left, copy: 1, again: left > 0 ? 1 : 0 });
  }
  if (/^(data|close|ver)$/.test(k)) {
    const H = x.H || health(D, now, v), rs = k === "data" ? appData(H) : H.rows.filter((r) => r.k === (k === "ver" ? "pc" : "close")); rs.forEach((r) => put(`${APP_T[r.k] || r.t} · ${r.v}`, r.why)); if (k === "data") put("발주 추천", "들어온 날까지의 자료로 계산해요");
    const g = k === "close" ? runStat(D.gwRuns, now).gross : null; if (g && g.c && kst(g.lastBad).day === kst(now).day) put("까닭", `${hhmm(g.lastBad)} ${codeOf(g.c).t}`);
    return Object.assign(out, { head: k === "ver" ? "매장 PC 확장이 옛 판이에요" : k === "close" ? "오늘 마감 매출을 아직 못 읽었어요" : `아직 안 들어온 자료가 ${rs.length}가지예요`, do: (rs[0] || {}).do || "" });
  }
  if (!p) return out;
  const say = pushSay(p, { now: now, left: left }), sv = +p.saved || 0, tot = +p.total || 0, r = isObj(p.res) ? p.res : {}, wait = dur(Math.max(0, now - (+p.at || now))), err = p.status === "error", gd = D.gwDiag || {};
  out.raw = str(p.text).trim(); if (gd.diagMsg && gd.at >= (p.at || 0) && err && say.code !== "cancel") out.raw += `${out.raw ? "\n\n" : ""}매장 PC 진단: ${gd.diagMsg}`;
  if (err) out.code = say.code;
  say.lines.forEach((s) => { const l = appSplit(s); if (/저장 확인 못 함/.test(l.x)) l.t = l.t.replace("안 들어간", "확인할"); rows.push(l); }); /* 들어갔을 수도 있는 품목을 '안 들어감'이라고 하지 않음 */ if (arr(r.late).length) put(`보내는 사이 앱에서 바뀌어 안 넣은 품목 ${r.late.length}개`, appList(r.late, str));
  if (err && !p.res && say.code !== "cancel") { const m = appMiss(p.text); if (m.length) put(`확인할 품목 ${m.length}개`, appList(m, str)); }
  if (pa) return Object.assign(out, { head: pa.end ? `${pa.day} ${hhmm(p.doneAt || p.at)} 전송 · ${codeOf(say.code).t}${tot ? ` · ${tot}개 중 ${sv}개 저장` : ""}` : `${pa.day} ${hhmm(p.at)} 전송이 끝나지 않았어요`, do: "그날 주문이 다 들어갔는지 MIS 주문현황에서 확인해 주세요", seen: 1 });
  if (k === "off" || (k === "stale" && !appOn(D, now))) { sig(); put("보낸 때", `${hhmm(p.at)} (${appAgo(ago(now - p.at))})`); if (left > 12) put("켜지면", "14:30까지는 스스로 이어서 넣어요"); return Object.assign(out, { head: "매장 PC가 꺼져 있는 것 같아요", do: appDo("pcoff", left), left: left, copy: 1 }); }
  if (/^(send|late|slow|stuck|run|stale|cancel)$/.test(k)) {
    sig(); put(x.slow && x.slow.stuck ? "마지막으로 하던 일" : "지금 하는 일", str(x.prog)); const why = /^(late|stuck|stale)$/.test(k);
    return Object.assign(out, { head: k === "late" ? `매장 PC가 아직 안 가져갔어요 · ${wait}째` : k === "stale" ? `매장 PC가 ${wait}째 끝을 못 냈어요` : x.slow ? `${x.slow.stuck ? "멈춘 것 같아요" : "평소보다 오래 걸려요"} · ${x.slow.t}` : say.head, left: why || x.slow ? left : null, copy: why || x.slow ? 1 : 0, again: k === "stale" ? 1 : 0,
      do: !why ? (x.slow ? "아직 넣는 중이에요. 끝나면 여기에 결과가 떠요" : "") : left <= 12 ? appDo("hang", left) : "매장 PC 화면을 봐 주세요. 알림창이 떠 있으면 [확인]을 누르고, 크롬이 닫혀 있으면 켜 주세요. 급하면 MIS에 직접 넣기" });
  }
  const f = isObj(x.fin) ? x.fin : null, c = isObj(p.chk) ? p.chk : null, fin = () => { if (!f) return; put("MIS 최종 주문과 대조", `${f.at ? hhmm(f.at) + " · " : ""}${f.n}개 ${appBad(f) ? `중 ${appBad(f)}개 다름` : "모두 같음"}`); appPairs(f, put); };
  if (k === "chk") { const n = appBad(c); if (c) appPairs(c, put); return Object.assign(out, { head: c && c.n ? (n ? `MIS와 다른 품목 ${n}개` : `MIS와 ${c.n}개 모두 같아요`) : ln.st, do: !n ? "" : left > 0 ? "앱 수량이 맞으면 [다시 보내기], MIS 값이 맞으면 그대로 두면 돼요" : APP_TEL, again: n && left > 0 ? 1 : 0, left: n ? left : null }); }
  if (k === "after") { rows.unshift({ t: "MIS에는 안 들어감", x: appList(arr(x.after), (a) => `${a.name} 앱 ${a.app} · MIS ${a.mis}`, 20) }); return Object.assign(out, { head: `전송 뒤 앱에서 바꾼 수량이 ${arr(x.after).length}개 있어요`, do: left > 0 ? "[다시 보내기]를 누르면 MIS가 앱 수량으로 맞춰져요" : "주문 마감이 지났어요. 꼭 바꿔야 하면 업체나 구매팀에 전화로 말해 주세요", again: left > 0 ? 1 : 0, left: left }); }
  if (k === "stop") { /* 취소: 이미 들어간 품목을 이름과 함께 (다시 읽어 확인한 MIS 수량이 보낸 수량과 같은 것) */
    const q = (D.misKnown || {}).date === p.date && D.misKnown.at >= (p.at || 0) ? D.misKnown.q || {} : {}, its = (p.req || {}).items || {}, nm = (p.req || {}).names || {}, inn = Object.keys(its).filter((c) => n0(its[c]) > 0 && n0(q[c]) === n0(its[c]));
    if (sv && inn.length) rows.unshift({ t: `MIS에 이미 들어간 품목 ${inn.length}개`, x: appList(inn, (c) => `${nm[c] || c} ${its[c]}`) });
    return Object.assign(out, { head: `${p.doneAt ? hhmm(p.doneAt) + " " : ""}전송을 취소했어요${sv ? ` · ${tot ? tot + "개 중 " : ""}${sv}개는 MIS에 들어감` : appNil(p) ? " · MIS는 그대로" : ""}`, lv: 0, do: left <= 0 ? codeOf("deadline").d : sv ? "다시 보내면 이미 들어간 품목은 건너뛰고 남은 것만 넣어요" : "필요하면 [다시 보내기]를 눌러 주세요", again: left > 0 ? 1 : 0, left: left });
  }
  if (err && p.mode === "check") { const b = appBase(p); put("앞 전송", `${b.doneAt ? hhmm(b.doneAt) + " · " : ""}${b.total ? `${b.total}개 중 ${b.saved || 0}개 저장` : "그대로"}`); return Object.assign(out, { head: `MIS와 대조하지 못했어요 · ${codeOf(say.code).t}`, do: "앞에 보낸 발주는 그대로예요. 조금 뒤 다시 대조하거나 MIS 주문현황에서 확인해 주세요" }); }
  if (err) {
    const all = sv && sv === tot && !p.unsure, no = !all && left > 0 && appNo(r), part = sv && !all && !no && !p.unsure && !/^no(group|code)$/.test(say.code) && left > 0, d = appBtn(appDo(say.code, left)).replace(part ? "를 누르고, 또 멈추면" : "", part ? "를 누르면 남은 것만 넣어요. 또 멈추면" : "");
    if (part && !/것만 넣어요/.test(d)) put("다시 보내면", "이미 들어간 품목은 건너뛰고 남은 것만 넣어요");
    return Object.assign(out, { head: say.head, do: all ? "보낸 품목은 모두 들어갔어요. 아래 글만 확인해 주세요" : no ? "MIS가 안 받은 품목이라 다시 보내도 같을 수 있어요. 아래 MIS 안내를 보고 그 품목만 MIS에서 직접 확인해 주세요" : d, again: say.code === "deadline" || left <= 0 ? 0 : 1, copy: all ? 0 : 1, left: all ? null : left });
  }
  if (k === "fin" && appBad(f)) Object.assign(out, { head: `MIS 최종 주문과 ${appBad(f)}개가 달라요`, do: APP_TEL }); else out.head = say.head;
  fin(); return out;
}
function appHist(D, now, max) {
  const out = [], have = {}, add = (e, d) => {
    if (!isObj(e) || have[e.id] || !(e.doneAt || e.at)) return; have[e.id] = 1;
    const ok = e.st === "done", k = ok ? "" : str(e.code) || code(e.text), C = codeOf(k), cnt = e.total ? `${+e.saved || 0}/${e.total}개 저장` : e.n ? `${e.n}개` : "저장", sec = e.doneAt > e.at ? dur(e.doneAt - e.at) : "";
    out.push({ id: e.id, d: d, at: +e.doneAt || +e.at, t: hhmm(e.doneAt || e.at), s: ok ? "ok" : C.lv === 2 || e.unsure ? "bad" : C.lv ? "warn" : "none", text: (ok ? [e.mode === "check" ? "MIS와 대조함" : cnt, sec] : [C.t, +e.saved ? cnt : ""]).filter(Boolean).join(" · "), why: ok ? "" : str(e.text) });
  };
  Object.keys(D || {}).forEach((k) => { const m = /^gwPush\.(\d{4}-\d\d-\d\d)$/.exec(k); if (m) arr((D[k] || {}).list).forEach((e) => add(e, m[1])); });
  const p = (D && D.misPush) || {}; if (/^(done|error)$/.test(str(p.status))) add(Object.assign({}, p, { st: p.status }), p.date);
  runList(D && D.gwRuns).forEach((r) => { if (r.k === "push" || r.k === "check") add({ id: r.id, mode: r.k === "check" ? "check" : "", at: r.t0, doneAt: r.t1, st: r.ok ? "done" : "error", saved: r.n, total: r.m, code: r.c, text: r.s }, kst(r.t1).day); });
  return out.sort((a, b) => b.at - a.at).slice(0, max || 20);
}
const APP_T = { pc: "매장 PC 연결", push: "발주 전송", gross: "실제 매출", xfer: "이동현황" };
const APP_P = { ok: "완료", warn: "오래 걸림", bad: "확인 필요" }; /* 전송 줄은 글이 길어 값 자리에는 한마디만, 글은 아래 줄로 */
function appHealth(D, now, o) {
  const H = health(D, now, o), mp = D.misPush || {}, RANK = { bad: 0, warn: 1 }, why = (r) => (r.k === "push" && /^(error|done)$/.test(str(mp.status)) && /지금 .+째$/.test(r.why) ? "" : r.why); /* 이미 끝난 전송에 '지금 몇 분째'는 안 붙임 */
  /* 맨 위 한 줄: 급한 것 둘의 까닭 */
  const pb = H.rows.filter((r) => r.s in RANK).sort((a, b) => RANK[a.s] - RANK[b.s] || b.w - a.w), line = pb.length ? pb.slice(0, 2).map((r) => `${APP_T[r.k] || r.t} ${why(r) || r.v}`).join(" · ") + (pb.length > 2 ? ` 외 ${pb.length - 2}가지` : "") : "모두 정상";
  const rows = H.rows.map((r) => {
    const st = KINDS[r.k] && r.k !== "xfer" && r.s !== "ok" ? kindState(D, r.k, now) : null, cut = st && st.have && diffDay(st.have, st.to) > 2;
    const p = r.k === "push" && (D.misPush || {}).status && !/아직 없음/.test(r.v), v = !p ? r.v : r.s !== "ok" ? APP_P[r.s] : /^(pending|running|cancel)$/.test(D.misPush.status) ? "보내는 중" : D.misPush.status === "error" ? "취소" : APP_P.ok;
    return { k: r.k, t: APP_T[r.k] || r.t, sub: p ? [r.v, why(r)].filter(Boolean).join(" · ") : r.why, v: appAgo(v), s: cut ? "bad" : r.s === "wait" ? "none" : r.s, do: appPol(r.do) };
  });
  return { score: H.score, line: appAgo(line), rows: rows, H: H };
}
const APP_L = [[/^misPush/, "발주 전송"], [/^input\./, "재고·발주 수량"], [/^misKnown/, "MIS 대조값"], [/^master\./, "품목표"], [/^btnLock/, "비밀번호"], [/^restore/, "자료 되돌리기"]];
function appLock(log, now) {
  const from = addDay(kst(now).day, -6), by = {}; let n = 0;
  Object.keys(isObj(log) ? log : {}).forEach((d) => { if (isDay(d) && d >= from) Object.keys(log[d] || {}).forEach((k) => { const t = (APP_L.find((x) => x[0].test(k)) || ["", "그 밖"])[1], q = n0(log[d][k]); by[t] = (by[t] || 0) + q; n += q; }); });
  return { n: n, rows: Object.keys(by).map((t) => ({ t: t, n: by[t] })).sort((a, b) => b.n - a.n) };
}
const AUTO = { from: 14 * 60 + 20, to: 14 * 60 + 26, quiet: 45e3, days: 60 };
const autoOn = (D) => !(isObj(D && D.gwAutoCfg) && D.gwAutoCfg.off);
function autoUnit(r, n, d) {
  const x = r || {}, w = x.swap && x.swap.at ? x.swap : null, k = w ? n0(d < w.at ? x.mult : w.mult) : n0(x.mult) > 0 && (!x.from || d >= x.from) ? n0(x.mult) : 0, m = /(\d+)\s*(?:개|pk|ea|병)?\s*단위/i.exec(str(n));
  return k > 0 ? k : m && +m[1] > 1 ? +m[1] : 1;
}
function autoHist(D, d) {
  const h = {}, from = addDay(d, -AUTO.days);
  Object.keys(D || {}).filter((k) => /^input\.\d{4}-\d\d-\d\d$/.test(k) && k.slice(6) < d && k.slice(6) >= from).sort().forEach((k) => { const x = D[k]; if (isObj(x)) Object.keys(x).forEach((n) => { const q = isObj(x[n]) ? n0(x[n].o) : 0; if (q > 0) (h[n] = h[n] || []).push(q); }); });
  return h;
}
function autoWhy(m, q, rec, h) {
  const a = arr(h).slice(-8), s = a.slice().sort((x, y) => x - y), f = (x) => Math.round(x * 10) / 10;
  if (m > 1 && Math.abs(q / m - Math.round(q / m)) > 1e-9) return `${m}개 단위인데 ${q}`;
  if (a.length >= 3) {
    const mx = s[s.length - 1], md = s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
    if (q >= 1.5 * mx && q >= 2 * md && q - mx >= 2 && (rec == null || q >= 1.5 * rec)) return `지난 최대 ${f(mx)}보다 많음`;
    if (rec >= 3 && md >= 3 && q <= Math.min(rec, md) / 3 && Math.min(rec, md) - q >= 4) return `추천 ${f(rec)} · 평소 ${f(md)}보다 적음`;
    return "";
  }
  return rec > 0 && q >= 3 * rec && q - rec >= 4 ? `추천 ${f(rec)}의 ${f(q / rec)}배` : "";
}
function autoUsed(D, d) {
  const u = {}, ks = Object.keys(D || {}).filter((k) => /^ledgerMis\.\d{4}-\d\d$/.test(k) && k.slice(10) <= d.slice(0, 7) && isObj(D[k]) && arr(D[k].rows).length).sort().slice(-3);
  ks.forEach((k) => D[k].rows.forEach((r) => { if (r && r.code && (n0(r.usage) > 0 || n0(r.theo) > 0)) u[str(r.code)] = 1; })); return ks.length ? u : null;
}
function autoCheck(D, d) {
  const inp = D["input." + d] || {}, cfg = D.itemCfg || {}, T = appTable([].concat(arr((D["master.foh"] || {}).rows), arr((D["master.order"] || {}).rows)), d), rg = appRanges(D, T, d), pl = appPlan(T, inp, d, { known: D.misKnown, rg: rg }), h = autoHist(D, d), used = autoUsed(D, d), hid = arr(D.hide), seen = {}, hold = [], food = {}; let last = 0;
  if (used) Object.keys(T.by).forEach((n) => { if (appCodes(T.by[n]).some((c) => used[c])) food[str(T.by[n].vendor)] = 1; }); /* 수불부에 품목이 하나라도 있는 업체 = 식자재 업체 */
  const put = (n, q, why) => { if (why && !seen[n]) { seen[n] = 1; hold.push({ n: n, q: q, why: why }); } };
  pl.stop.forEach((x) => put(x.name, x.q, x.why)); pl.nocode.forEach((x) => put(x.name, x.q, T.by[x.name] ? "품목코드 없음" : "품목표에 없는 품목"));
  Object.keys(inp).forEach((n) => {
    const v = inp[n]; if (!isObj(v) || n === "_at") return; if (isObj(v._at)) last = Math.max(last, +v._at.o || 0, +v._at.qok || 0); /* 발주 칸만 봄: 재고·추천은 앱이 스스로 고쳐 적기도 함 */
    const q = n0(v.o), r = T.by[n] || {}, rec = num(v.r); if (!(q > 0)) return;
    if (r.off || hid.indexOf(n) >= 0 || (isObj(cfg[n]) && cfg[n].hide)) return put(n, q, "안 쓰는 품목"); if (v.qok != null && n0(v.qok) === q) return; /* [맞아요] 누른 수량 */
    put(n, q, autoWhy(autoUnit(r, n, d), q, rec.ok && rec.v != null ? rec.v : null, h[n]));
    if (h[n] || arr(rg[appCode(r, d)]).length) return; /* 시킨 적 없는 품목: 식자재는 수불부에 쓴 기록이 있어야 통과, 수불부에 없는 소모품·세제 업체는 적은 수(5개까지)만 통과 */
    if (!used || !food[str(r.vendor)] ? q > 5 : !appCodes(r).some((c) => used[c])) put(n, q, "최근에 시키거나 쓴 적 없는 품목");
  });
  pl.warn.filter((w) => w.k !== "nocode").forEach((w) => { const v = inp[w.name] || {}; if (!(v.qok != null && n0(v.qok) === n0(v.o))) put(w.name, w.q, w.why); });
  pl.zero.forEach((z) => put(z.name, 0, `MIS에 ${z.q || "있던 것"} → 0으로 지움`));
  return { hold: hold, pl: pl, rg: rg, last: last };
}
function autoPush(D, now) {
  const t = kst(now), d = t.day, p = D.misPush || {}, g = D.gwAuto || {}, st = str(p.status), R = (k, why, x) => Object.assign({ do: k, why: why }, x);
  if (!autoOn(D) || t.dow === 0 || t.hm < AUTO.from || t.hm > AUTO.to || (g.day === d && g.st !== "hold")) return R("", "");
  if (p.date === d && /^(pending|running|cancel)$/.test(st)) return R("wait", "보내는 중");
  const c = autoCheck(D, d); if (g.day === d && c.last <= (+g.at || 0)) return R("wait", "멈춘 뒤 고친 것이 없음"); /* 멈췄어도 14:26 안에 고치거나 [맞아요]를 누르면 다시 봄 */
  const n = c.pl.lines.length; if (!n && !c.hold.length) return R("wait", "넣은 발주가 없음");
  const q = appReq(c.pl, d, c.rg, c.pl.warn.filter((w) => w.k !== "nocode").map((w) => w.code)), df = appDiff(appLast(D, d), q, now); if (df && !df.n) return R("skip", "이미 보냄", { n: n });
  if (p.date === d && st === "error" && p.unsure) return R("hold", "앞 전송이 어디까지 들어갔는지 모름", { n: n, hold: [] });
  if (p.date === d && st === "error" && str(p.code) === "cancel" && c.last <= (+p.doneAt || 0)) return R("hold", "직접 취소한 전송", { n: n, hold: [] });
  if (now - c.last < AUTO.quiet) return t.hm < AUTO.to ? R("wait", "입력하는 중") : R("hold", "14:26까지 입력하는 중", { n: n, hold: [] });
  return c.hold.length ? R("hold", `확인할 품목 ${c.hold.length}개`, { n: n, hold: c.hold }) : R("send", "", { n: n, req: q, hold: [] });
}
const autoNote = (r, d, now, id) => Object.assign({ day: d, at: now, st: r.do, why: r.why, n: r.n || 0, hold: arr(r.hold).slice(0, 20) }, id ? { id: id } : {});
const autoHeld = (D, d) => { const g = D.gwAuto || {}, p = D.misPush || {}; return g.day === d && g.st === "hold" && !(p.date === d && +p.at > g.at) ? g : null; };
return { DAY, KST, isObj, arr, str, pad2, UNIT, num, n0, utc, isDay, addDay, diffDay, dow, DOW, days, md, mdw, day, DAY_S, dayNo, kst, hhmm, toMin, minT, atK, hash, nums, quant, med, mad, comma, man, pct, dur, josa, tidy, mask, CODES, RULES, DOWN, HUMAN, code, codeOf, advice, retryIn, DEADLINE, reqText, req, reqBad, cell, knownNext, zeroOf, ranges, check, LIVE, guardPush, DLG_OK, DLG_BAD, DLG_NOTE, dlg, leftMin, match, matchSay, pushSay, KIND_T, kindT, verdict, dedupe, rowsSig, guardDay, covers, band, track, rel, REL_T, REL_LO, learnRel, odd, print, printDiff, settle, RUN_MAX, DAYS_MAX, runList, runAdd, blankRun, runsOf, runStat, slow, KINDS, FINAL_HM, cellOf, sameNight, isFinal, kindState, HEAL, downOf, holdOf, gapsOf, heal, healDrop, healReq, pcAt, verOld, ago, health, EUN, diary, unsent, precheck, massBad, alerts, brief, DOC_ACT, docIn, docOut, LOCK_WHO, lockNeed, lockOk, SALES_KINDS, salesBad, pinGate, appCode, appCodes, appTable, appRanges, appPlan, appReq, appBase, appLast, appDiff, appSlow, appNote, appFin, appBad, appAfter, appW, appFit, APP_C, appLn, appAgo, appSig, appOn, appLine, appNil, appPast, APP_S, appData, appIdle, appPol, appDo, APP_TEL, appBtn, appNo, appList, appSplit, appMiss, appRemain, appPairs, appSheet, appSheet0, appHist, APP_T, APP_P, appHealth, APP_L, appLock, AUTO, autoOn, autoUnit, autoHist, autoWhy, autoUsed, autoCheck, autoPush, autoNote, autoHeld };
})();
/* </GW_CORE> */
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (v) => { const n = parseFloat(String(v ?? "").replace(/,/g, "")); return isFinite(n) ? n : NaN; };
  const r1 = (v) => (Math.round(v * 10) / 10).toLocaleString("ko-KR", { maximumFractionDigits: 1 });
  const won = (v) => Math.round(v).toLocaleString("ko-KR");
  const DOW = ["일", "월", "화", "수", "목", "금", "토"];

  // ---------- 날짜 (모두 현지 날짜 'YYYY-MM-DD') ----------
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const parseISO = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); };
  const dow = (s) => parseISO(s).getDay();
  const mmdd = (s) => `${s.slice(5, 7)}.${s.slice(8, 10)}`;
  const monthKey = (s) => s.slice(0, 7);
  const TODAY = iso(new Date());
  /* 12/11 KM "공지사항 메모, 품목카드 반영 표시·팁 등 공지기준 2주 지나면 삭제": 공지일 + 14일이 되는 날부터 안 보임(공지일 포함 14일 동안 보임).
     공지일 = 시트 줄의 notice(master.order 줄 · vendorCfg[업체]) → 없으면 아래 NOTICE_AT(코드·업체 이름) → from 변경은 from 날 → 그래도 모르면 예전 규칙(임시 대체는 원복 주문일 전까지) */
  const NOTICE_DAYS = 14;
  const noticeOn = (n) => !!n && TODAY < addDays(n, NOTICE_DAYS);
  const NOTICE_AT = { "340002234": "2026-12-09", "340002235": "2026-12-10", "새싹농산": "2026-12-05" }; /* 스파게티니 디벨라 대체 12/9 · 미니부라타 8pk 12/10 · 새싹농산 12/11 휴무 12/5(앱에 넣은 날) */
  const rowNotice = (r) => (r && (r.notice || NOTICE_AT[r.code] || (!r.swap && r.from))) || "";
  /* 12/11 구매팀 공지 중 발주 시트(swap·from)로 안 잡히는 바뀐 품목: 카드 노란 '변경'. 메모는 KM이 쓴 자유 메모(boardMemo)에 있어 자동 줄로 또 넣지 않음. 품목 자체는 11/20·11/27에 시트에 이미 반영됨.
     공지일(Flow): 백명란 11/23 · 고춧가루 11/06 → 둘 다 12/11에 이미 14일 지나 안 보임. notice 모르면 until까지 */
  const ITEM_CHG = [
    { code: "340002228", t: "백명란 → 백명란버터스프레드", s: "삼양사 800g · 코드 340002228", notice: "2026-11-23", until: "2026-12-24" },
    { code: "340002221", t: "고춧가루 → 임가네고춧가루", s: "코드 340002221로 바뀜", notice: "2026-11-06", until: "2026-12-24" },
  ];
  // 영업일 = 일요일 제외. 발주 후 2영업일 뒤 입고
  const addBiz = (s, n) => { let d = s; while (n > 0) { d = addDays(d, 1); if (dow(d) !== 0) n--; } return d; };
  const delivery = (orderDay) => addBiz(orderDay, 2);
  // ISO 주차 (월~일)
  function isoWeek(s) {
    const d = parseISO(s); const day = (d.getDay() + 6) % 7; d.setDate(d.getDate() - day + 3);
    const y = d.getFullYear(); const jan4 = new Date(y, 0, 4);
    return { y, w: 1 + Math.round(((d - jan4) / 864e5 - 3 + ((jan4.getDay() + 6) % 7)) / 7) };
  }
  const mondayOf = (s) => addDays(s, -((dow(s) + 6) % 7));

  // ---------- 저장소: localStorage 캐시 + 구글 시트(Apps Script) ----------
  const LS = "order-calc-db", LS_API = "order-calc-api", LS_START = "order-start-scope";
  let db = {};
  let scope = "boh"; // 발주 탭이 보이는 품목: boh = 발주 시트 품목 · foh = FOH 발주 탭 (11/19)
  const inScope = (it) => (scope === "foh") === !!(it && it.foh);
  try { db = JSON.parse(localStorage.getItem(LS)) || {}; } catch { db = {}; }
  // 구글 시트 주소(Apps Script 웹앱 /exec). 배포를 새로 만들면 이 주소만 바꾸면 됩니다. 앱에서 바꾼 주소가 있으면 그게 우선.
  const DEFAULT_API = "https://script.google.com/macros/s/AKfycbw56Q_Q3m0ZyZSHlAlRru2MZZ4-Lqj4tvfXFOfhH_YLi4HOiLn9Cj2yEbARK9LTk00t5Q/exec";
  let API = DEFAULT_API; try { const v = localStorage.getItem(LS_API); if (v !== null) API = v; } catch {}
  let online = false, pulled = false, pullTried = false, trackT = null, lastVer = null; // pulled: 이번에 켠 뒤 시트 전체를 한 번이라도 받았나
  /* 12/3 KM "입력할 때 렉": 칸 하나 저장마다 2MB 넘는 자료 전체를 이 기기에 두 번씩 써서 느렸음 → 잠깐(0.4초) 모아 한 번 씀. 앱을 닫거나 다른 앱으로 가면 바로 씀. 시트로 보내는 것(pend)은 그대로 바로 */
  let lsT = 0;
  /* 12/11 KM "워크인 왔다갔다하면 입력이 날아감": 자료가 200만 자를 넘어 아이폰 저장 한도(약 5MB)에 가까움 → 못 쓰면 조용히 넘어가던 것을, 다시 받을 수 있는 옛 날짜 자료부터 빼고 줄여서라도 씀. 아직 못 보낸 값은 늘 남김(pend.val에도 따로) */
  let lsLevel = 0; // 0 = 전부, 1~4 = 최근 28·14·7·3일만, 5 = 품목·설정과 오늘만
  const LS_KEEP = [0, 28, 14, 7, 3, 0];
  const slimDb = (lv) => { const cut = lv < 5 ? addDays(TODAY, -LS_KEEP[lv]) : TODAY, out = {};
    Object.keys(db).forEach((k) => { const m = k.match(/\.(\d{4}-\d\d-\d\d)$/);
      if (pend.set[k] || (m ? m[1] >= cut : lv < 5 ? !/^(onhand\.archive|lineCheckProbe|stockProbe)$/.test(k) : /^(master\.|itemCfg$|prepCfg$|map$|forecast$|settings$)/.test(k))) out[k] = db[k]; });
    return out; };
  const lsSaveNow = () => { clearTimeout(lsT); lsT = 0;
    for (let lv = lsLevel; lv <= 5; lv++) { try { localStorage.setItem(LS, JSON.stringify(lv ? slimDb(lv) : db)); lsLevel = lv; return true; } catch {} }
    try { localStorage.removeItem(LS); } catch {} return false; };
  const lsSave = () => { clearTimeout(lsT); lsT = setTimeout(lsSaveNow, 400); };
  addEventListener("pagehide", () => { if (lsT) lsSaveNow(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && lsT) lsSaveNow(); });
  // 가게 키: 시트가 잠겨 있으면(Apps Script 스크립트 속성 APP_KEY) 모든 읽기·쓰기에 필요. 이 기기에만 저장
  const LS_KEY = "order-calc-key";
  let appKey = ""; try { appKey = localStorage.getItem(LS_KEY) || ""; } catch {}
  const setAppKey = (v) => { appKey = String(v || "").trim(); try { localStorage.setItem(LS_KEY, appKey); } catch {} };
  let askingKey = null;
  // 시트가 키를 요구하면 한 번만 물어봄 (여러 요청이 동시에 거절돼도 창은 하나)
  const askKey = () => askingKey || (askingKey = new Promise((ok) => setTimeout(() => { const v = prompt("가게 키를 입력해 주세요 (점장·KM에게 받은 키)"); askingKey = null; if (v && v.trim()) { setAppKey(v); ok(true); } else ok(false); }, 0)));
  const withKey = (u) => u + (appKey ? (u.includes("?") ? "&" : "?") + "k=" + encodeURIComponent(appKey) : "");
  // 등록 표(12/31 보내기 잠금): 이 폰이 우리 매장 기기라는 증표. 서버가 등록할 때 주고, 쓰기 요청마다 실음. 이 기기에만 둠 (시트·저장소·기록에는 안 남김)
  const LS_TK = "gw-tk"; let gwTk = ""; try { gwTk = localStorage.getItem(LS_TK) || ""; } catch {}
  const setTk = (v) => { gwTk = String(v || ""); try { if (gwTk) localStorage.setItem(LS_TK, gwTk); else localStorage.removeItem(LS_TK); } catch {} };
  // 쓰기 요청 하나 → 서버 답 그대로 (기기 등록처럼 답이 data 밖에 오는 것도 씀)
  async function apiPost(body, signal) {
    const res = await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ ...body, ...(appKey ? { k: appKey } : {}), ...(gwTk ? { tk: gwTk } : {}) }), ...(signal ? { signal } : {}) });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return res.json();
  }
  // 등록 창은 한 번에 하나. 닫으면 5분 동안은 저절로 안 뜸(저장할 때마다 뜨지 않게) · 사람이 누른 일(now)은 바로 띄움
  const LOCK_SAY = "이 폰은 등록 전이라 시트에 못 보냈어요 · 설정 › 기기 등록";
  let askingDev = null, devNoAt = 0;
  const askDev = (now) => askingDev || (!now && Date.now() - devNoAt < 5 * 60e3 ? Promise.resolve(false) : (askingDev = devJoin().then((ok) => { askingDev = null; devNoAt = ok ? 0 : Date.now(); return ok; })));
  async function apiCall(body, retried) {
    // 12/11: 칸 저장(merge·set·append)은 30초 안에 답이 없으면 끊고 다시 보냄 — 신호가 약한 곳에서 떠난 요청이 영영 안 끝나면 그 키가 앱을 다시 켤 때까지 안 갔음. 쿠리 답·파일 올리기 같은 긴 요청은 그대로
    const ac = body && /^(merge|set|append)$/.test(body.action) && typeof AbortController === "function" ? new AbortController() : null, acT = ac ? setTimeout(() => ac.abort(), 30000) : 0;
    let j;
    try {
      if (body) j = await apiPost(body, ac ? ac.signal : null);
      else { const res = await fetch(withKey(API + "?api=1&t=" + Date.now())); if (!res.ok) throw new Error("HTTP " + res.status); j = await res.json(); }
    } finally { clearTimeout(acT); }
    if (!j.ok && j.auth && !retried && (await askKey())) return apiCall(body, true);
    if (!j.ok && j.lock && !retried && (j.need || ["phone"]).includes("phone") && (await askDev())) return apiCall(body, true); // 12/31 보내기 잠금: 등록 안 된 폰 → 등록 창을 한 번 띄우고, 등록하면 이어서 보냄
    if (!j.ok) throw Object.assign(new Error(j.error || "응답 오류"), j.lock ? { lock: true } : {});
    if (j.ver && !body) lastVer = j.ver; // 저장 응답은 바꾼 키만 오므로 버전은 전체를 받을 때만 맞춤 (다른 기기 변경을 놓치지 않게)
    return j.data;
  }
  // 시트 저장이 실패한 값은 기억해 두고(이 기기 localStorage), 다음에 시트에서 받아올 때 덮어쓰지 않고 다시 보냄
  const LS_PEND = "order-calc-pending";
  let pend = { set: {}, add: {}, base: {} };
  try { pend = { set: {}, add: {}, base: {}, ...(JSON.parse(localStorage.getItem(LS_PEND)) || {}) }; } catch {}
  // 두 기기 동시 입력: 객체 값(날짜별 재고·발주, Forecast, 설정)은 통째로 덮지 않고 바뀐 칸만 보냄(merge)
  //  syncBase = 마지막으로 시트에서 받은 값, pend.base = 아직 못 보낸 값의 기준 (새로고침해도 남게)
  const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  function diffObj(base, now) {
    const out = {};
    Object.keys(base).forEach((k) => { if (!(k in now)) out[k] = null; });
    Object.keys(now).forEach((k) => {
      const a = base[k], b = now[k];
      if (isObj(a) && isObj(b)) { const d = diffObj(a, b); if (Object.keys(d).length) out[k] = d; }
      else if (JSON.stringify(a) !== JSON.stringify(b)) out[k] = b;
    });
    return out;
  }
  // 칸마다 _at 시각이 있으면 더 나중 것만 이긴다. 시각이 없는 옛 값은 그대로 덮어쓴다.
  function mergeObj(cur, patch) {
    const out = isObj(cur) ? { ...cur } : {};
    const atCur = isObj(out._at) ? { ...out._at } : {};
    const atNew = isObj(patch && patch._at) ? patch._at : null;
    Object.keys(patch || {}).forEach((k) => {
      if (k === "_at") return;
      const v = patch[k];
      if (atNew && atNew[k] != null && atCur[k] != null && atNew[k] < atCur[k]) return;
      if (v === null) delete out[k];
      else if (isObj(v) && isObj(out[k])) out[k] = mergeObj(out[k], v);
      else out[k] = v;
      if (atNew && atNew[k] != null) atCur[k] = atNew[k];
    });
    if (Object.keys(atCur).length) out._at = atCur; else delete out._at;
    return out;
  }
  function stampPatch(node, t) {
    if (!isObj(node)) return;
    const at = isObj(node._at) ? { ...node._at } : {};
    Object.keys(node).forEach((k) => {
      if (k === "_at") return;
      if (isObj(node[k])) stampPatch(node[k], t);
      else if (at[k] == null) at[k] = t;
    });
    if (Object.keys(at).length) node._at = at;
  }
  // 12/11: 못 보낸 값은 대기열(pend.val)에 값까지 같이 둠 → 큰 사본을 못 썼거나 쓰기 전에 앱이 꺼져도 다시 켜면 되살아남
  ["set", "add", "base"].forEach((f) => { if (!isObj(pend[f])) pend[f] = {}; }); Object.keys(pend.add).forEach((k) => { if (!Array.isArray(pend.add[k])) delete pend.add[k]; }); // 깨진 대기열로 앱이 안 켜지는 일 없게
  Object.keys(pend.set).forEach((k) => { if (!(pend.val && k in pend.val) && db[k] === undefined) { delete pend.set[k]; delete pend.base[k]; } }); // 값이 어디에도 없는 '보낼 것' 표시(옛 판이 남긴 것 + 사본이 낡음)는 버림 — 그대로 보내면 시트의 그 키를 지움
  Object.keys(pend.set).forEach((k) => { if (!pend.val || !(k in pend.val)) return; if (pend.val[k] === null) delete db[k]; else db[k] = pend.val[k]; });
  Object.keys(pend.add).forEach((k) => { const arr = Array.isArray(db[k]) ? db[k] : (db[k] = []); (pend.add[k] || []).forEach((it) => { const j = JSON.stringify(it); if (!arr.some((x) => JSON.stringify(x) === j)) arr.push(it); }); });
  let syncBase = {}, noMerge = false, opSeq = 0, hadFail = false; const sentSeq = {}; // sentSeq: 키마다 마지막으로 시트에 보낸 차례 (그 전에 떠난 '받기'가 늦게 와서 덮지 않게)
  // 12/11 켠 직후(첫 받기 전) 기준 = 이 기기 사본(마지막으로 알던 시트 값). 예전엔 기준이 비어 있어, 신호 없는 곳에서 앱이 새로 켜진 뒤 넣으면 오늘 칸을 통째로 보내 다른 기기가 고친 칸을 옛 값으로 되돌렸음
  //  아직 못 보낸 키 가운데 기준(pend.base)이 없는 것은 사본에 못 보낸 값이 섞여 있어 기준으로 안 씀(예전처럼 이 기기 칸을 얹음)
  try { syncBase = JSON.parse(localStorage.getItem(LS)) || {}; } catch { syncBase = {}; }
  Object.keys(pend.set).forEach((k) => { if (!(k in pend.base)) delete syncBase[k]; });
  const baseOf = (k) => (k in pend.base ? pend.base[k] : syncBase[k]);
  // 한 키를 시트로: 기준이 있는 객체면 바뀐 칸만(merge), 아니면 통째로(set). 옛 Apps Script면 set으로
  async function pushKey(key) {
    // 기준이 없으면(시트에 아직 없는 새 날짜 키 등) 빈 객체 기준 = 이 기기 칸만 얹음 (시트에 있는 다른 칸은 안 건드림)
    const value = clone(db[key] ?? null), hadBase = isObj(baseOf(key)), base = hadBase ? baseOf(key) : {};
    let data;
    if (!noMerge && isObj(value)) {
      const patch = clone(diffObj(base, value)); // 사본에 도장 (value 안 줄에 _at이 붙으면 아래 '또 고친 칸' 비교가 어긋남)
      if (!Object.keys(patch).length) { pendDone(key); return; }
      if (hadBase) stampPatch(patch, (pend.at && pend.at[key]) || Date.now()); // 넣은 시각으로 (신호 없는 곳에서 넣은 옛 값이 그 뒤 다른 기기가 고친 칸을 덮지 않게)
      try { data = await apiCall({ action: "merge", key, patch }); }
      catch (e) { if (!/알 수 없는 요청/.test(e.message)) throw e; noMerge = true; }
    }
    if (!data) data = await apiCall({ action: "set", key, value });
    const srv = clone(data[key]);
    syncBase[key] = srv; sentSeq[key] = ++opSeq;
    // 보내는 동안 이 기기에서 또 고친 칸은 시트 값 위에 다시 얹음 (다른 기기가 넣은 칸은 받아 옴)
    // 12/11: '다 보냈나'는 보내는 동안 또 고친 칸이 있나로 봄. 예전엔 여기서 못 지운 표시를 flush가 무조건 지워서, 다시 보내는 중에 넣은 값이 '보냄'으로 처리돼 사라졌음
    let dirty;
    if (isObj(srv) && isObj(db[key]) && isObj(value)) { const later = diffObj(value, db[key]); dirty = Object.keys(later).length > 0; db[key] = mergeObj(srv, later); lsSave(); }
    else dirty = JSON.stringify(db[key] ?? null) !== JSON.stringify(value);
    if (!dirty) pendDone(key);
    else { if (isObj(srv)) pend.base[key] = clone(srv); savePend(); } // 아직 못 보낸 칸은 시트 값을 기준으로 (다른 기기 칸을 내 옛 복사본으로 되돌리지 않게)
  }
  const savePend = () => {
    pend.val = {}; Object.keys(pend.set).forEach((k) => { pend.val[k] = db[k] === undefined ? null : db[k]; });
    const put = () => { try { localStorage.setItem(LS_PEND, JSON.stringify(pend)); return true; } catch { return false; } };
    if (!put()) { lsLevel = Math.min(5, lsLevel + 1); lsSaveNow(); if (!put()) { try { localStorage.removeItem(LS); } catch {} put(); } } // 공간이 없으면 큰 사본을 줄이고(그래도 안 되면 지우고) 못 보낸 값부터 지킴
  };
  const pendDone = (key) => { delete pend.set[key]; delete pend.base[key]; if (pend.at) delete pend.at[key]; savePend(); };
  const pendLeft = () => Object.keys(pend.set).length + Object.keys(pend.add).length;
  // 덧붙이기(재고 기록 등)는 대기열에 먼저 적고 한 줄로 차례대로 보냄 → 보내는 중에 앱이 꺼져도 남음
  function drainAdd() {
    return (appendQ = appendQ.then(async () => {
      for (const k of Object.keys(pend.add)) { while (pend.add[k] && pend.add[k].length) { await apiCall({ action: "append", key: k, item: pend.add[k][0] }); pend.add[k].shift(); sentSeq[k] = ++opSeq; savePend(); } delete pend.add[k]; savePend(); }
      return true;
    }).catch(() => false));
  }
  let flushing = false;
  async function flush() {
    if (!API || flushing) return; flushing = true;
    try {
      let bad = 0; // 키 하나가 계속 거절돼도 나머지 키와 재고 기록은 보냄
      for (const k of Object.keys(pend.set)) { if (inflight[k]) continue; inflight[k] = 1; try { await pushKey(k); } catch { bad++; } finally { const again = inflight[k] === 2; delete inflight[k]; if (again) send(k); } }
      if (!(await drainAdd()) || bad) throw new Error("retry");
      online = true;
      if (Object.keys(pend.set).some((k) => !inflight[k])) setTimeout(flush, 5000); // 보내는 사이 값이 또 바뀐 키
      else if (hadFail && !pendLeft()) { hadFail = false; toast("신호가 돌아와 못 보낸 입력을 시트에 보냈어요"); }
    } catch { online = false; hadFail = true; setTimeout(flush, 30000); } finally { flushing = false; }
  }
  addEventListener("online", () => { if (pendLeft()) flush(); });
  // 시트에서 받아옴. 바뀐 게 있으면 true (1분마다 자동으로 받을 때는 실패 알림 없이)
  let lastSig = "", pullKeys = null; // pullKeys: 마지막으로 받아올 때 바뀐 키 (12/3 렉: 내가 넣은 재고가 시트를 거쳐 돌아올 때마다 계산 전체를 다시 하던 것을 줄임)
  async function pull(quiet) {
    if (!API) { online = false; return false; }
    const started = ++opSeq;
    try {
      const remote = await apiCall(), db0 = { ...db }; // db0: 받기 전 값 (바뀐 키를 고르려고)
      const sig = JSON.stringify(remote), changed = sig !== lastSig; lastSig = sig;
      const old = syncBase; syncBase = JSON.parse(sig);
      // 12/11: 이 받기가 떠난 뒤에 이 기기가 시트에 보낸 키는, 받은 것이 보내기 전 옛 자료라 버리고 보낸 뒤 값을 씀 (신호가 돌아오는 순간 방금 보낸 재고가 화면에서 지워지던 것)
      Object.keys(sentSeq).forEach((k) => { if (sentSeq[k] < started) return;
        if (isObj(old[k])) { remote[k] = clone(old[k]); syncBase[k] = old[k]; } else if (db[k] !== undefined) remote[k] = db[k]; else delete remote[k];
        lastVer = null; lastSig = ""; }); // 버린 자료에 다른 기기 값이 실려 있었을 수 있어 다음 10초 확인 때 다시 받음
      // 아직 시트에 못 보낸 값은 이 기기 값을 지킴 (객체는 이 기기에서 바꾼 칸만 시트 값 위에 얹음)
      Object.keys(pend.set).forEach((k) => {
        const loc = db[k], rem = remote[k], base = k in pend.base ? pend.base[k] : old[k];
        if (!(k in pend.base) && isObj(old[k])) pend.base[k] = clone(old[k]);
        // 12/11: 이 기기가 바꾼 칸에 넣은 시각 도장을 찍어 얹음 → 그 뒤에 다른 기기가 고친 같은 칸은 시트 값이 남음(시트가 쓰는 규칙과 같게). 도장 없이 얹으면 시트의 새 도장을 물려받아 옛 값이 이겼음
        const mine = () => { const d = clone(diffObj(base, loc)), t = pend.at && pend.at[k]; if (t) stampPatch(d, t); return d; };
        remote[k] = isObj(loc) && isObj(rem) ? (isObj(base) ? mergeObj(rem, mine()) : { ...rem, ...loc }) : loc;
        db[k] = remote[k];
      });
      savePend();
      Object.keys(pend.add).forEach((k) => { const arr = Array.isArray(remote[k]) ? remote[k].slice() : []; pend.add[k].forEach((it) => { if (!arr.some((x) => JSON.stringify(x) === JSON.stringify(it))) arr.push(it); }); remote[k] = arr; });
      if (remote["onhand.archive"] || remote.onhand || db.onhand) remote.onhand = mergeLogs(remote["onhand.archive"], remote.onhand, db.onhand);
      pullKeys = changed ? Object.keys(remote).filter((k) => !/^gw/.test(k) /* 매장 PC 기록: 계산에 안 씀 */ && db0[k] !== remote[k] && JSON.stringify(db0[k]) !== JSON.stringify(remote[k])) : [];
      if (misPutting) remote.misPush = misPutting; // 방금 누른 전송이 시트에 닿기 전이면 앞 전송으로 되돌리지 않음 (12/31)
      db = { ...db, ...remote }; online = true; pulled = true; pullTried = true; dropBadMenu(); lsSave();
      if (Object.keys(pend.set).length || Object.keys(pend.add).length) flush();
      return changed;
    } catch (e) { online = false; pullTried = true; if (!quiet) toast("구글 시트에 연결하지 못했어요. 이 기기에 저장해 둘게요."); return false; }
  }
  // 재고·발주·프랩 입력은 계산 모델을 통째로 다시 만들지 않고 채점만 다시 (입력할 때마다 느려지지 않게)
  function light(key) {
    if (/^soldout\./.test(key)) return; // 품절 기록(11/15)은 계산에 안 씀
    if (/^(learnlog|learnsnap|misAgent|misPush|salesPush|collectLog|misWarm|boardMemo|boardChat|orderKBInfo)$/.test(key)) { if (/^board/.test(key)) setTimeout(renderMemo, 0); if (key === "boardChat") setTimeout(renderChat, 0); /* 12/13 클로드 답이 동기화로 와도 채팅창을 다시 그림(메모 고치는 중에도) */ return; } /* 12/3 렉: 학습 기록·PC 신호·GW 전송 상태는 화면 글만 바꾸고 계산엔 안 씀. 예전엔 재고 한 칸 넣고 1.5초 뒤 학습 기록을 쓸 때마다 계산 전체를 다시 했음 */
    if (/^(prepOnhand\.|prepLog$)/.test(key)) { if (cache) cache.plan = null; return; }
    if (/^(inv\.|lineCheckCfg$|gwAuto(Cfg)?$|invCfg$|invPush(Res)?$|invPh\.|misKnown$)/.test(key)) { if (/^gwAuto/.test(key)) setTimeout(renderMis, 0); return; } // 인벤토리(월재고 세기)·알림 설정은 계산에 안 씀
    if (/^(input\.|onhand$)/.test(key) && cache) { if (!cache.scoresStale) { cache.scoresStale = true; queueMicrotask(() => model()); } return; } /* 12/3 렉: 재고 한 칸 저장에 input·onhand 두 번 채점하던 것을 한 번으로 (다음 model() 때, 늦어도 이 일이 끝난 바로 뒤) */
    invalidate();
  }
  // 12/5 KM "발주전송 속도 말도 안 되게" (미리 준비 창 켬): 오늘 발주 수량을 넣으면 시트 misWarm = 지금 시각 → 매장 PC(확장 1.19.0)가 MIS 주문등록을 미리 열어 둠
  //  → [GW 전송]을 누르면 PC가 창을 열고 GW 로그인하는 시간(약 12초) 없이 바로 넣음. 4분에 한 번만(계속 넣는 동안 창이 열린 채로) · 08~22시 · 전송이 도는 중이면 안 씀. 시각만 적음(품목·수량 없음)
  let warmSent = 0;
  const ordSig = (r) => String((r || {}).o == null ? "" : (r || {}).o);
  function misWarmPing() {
    const now = Date.now(), d = new Date(), h = d.getHours() + d.getMinutes() / 60, mp = db.misPush || {};
    if (!API || now - warmSent < 4 * 60e3 || h < 8 || h >= 22) return;
    if (mp.date === TODAY && /pending|running|cancel/.test(mp.status || "")) return;
    warmSent = now; setKey("misWarm", { at: now, day: TODAY });
  }
  function setKey(key, value) {
    if (key === "input." + TODAY && value) { const a = db[key] || {}; if (Object.keys(value).some((k) => ordSig(a[k]) !== ordSig(value[k])) || Object.keys(a).some((k) => !(k in value) && ordSig(a[k]))) setTimeout(misWarmPing, 0); }
    if (/^input\./.test(key)) { const a = db[key] || {}, b = value || {}, ch = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => rowSig(a[k]) !== rowSig(b[k])); imDrop(ch); markDirty(ch); } // 바뀐 품목만 다시 계산
    else if (/^(onhand$|prepOnhand\.|prepLog$)/.test(key)) { imDrop(true); if (key === "onhand") markDirty(true); }
    if (value === null) delete db[key]; else db[key] = value;
    lsSave(); light(key);
    if (key !== "learnlog" && key !== "learnsnap" && key !== "misWarm" && !/^soldout\./.test(key)) { clearTimeout(trackT); trackT = setTimeout(() => learnTrack(), 1500); }
    if (API) { if (!(key in pend.base) && isObj(syncBase[key])) pend.base[key] = clone(syncBase[key]); pend.set[key] = 1; (pend.at = pend.at || {})[key] = Date.now(); savePend(); send(key); }
    if (key === "input." + TODAY || key === "misPush") setTimeout(renderMis, 0);
    if (key === "salesPush") setTimeout(renderSales, 0); if (key === "salesPush" || key === "invPushRes") setTimeout(() => { if (!$("v-inv").hidden && /^(sum|chk)$/.test(invTab)) renderInv(); }, 0);
  }
  // 같은 키는 한 번에 하나씩 보냄 (먼저 보낸 옛 값이 늦게 도착해 새 값을 덮는 일 방지)
  const inflight = {};
  function send(key) {
    if (inflight[key]) { inflight[key] = 2; return; }
    inflight[key] = 1;
    pushKey(key)
      .then(() => { online = true; })
      .catch((e) => { online = false; hadFail = true; toast(e && e.lock ? LOCK_SAY : "시트 저장 실패 · 이 기기에 저장해 두고 다시 보낼게요", e && e.lock ? 5000 : 0); setTimeout(flush, 15000); })
      .finally(() => { const again = inflight[key] === 2; delete inflight[key]; if (again) send(key); });
  }
  // 덧붙이기는 한 번에 하나씩 보냄 (11/6: 재고 130개를 한꺼번에 넣은 날마다 시트의 재고 기록이 통째로 사라진 적이 있어 동시 요청을 없앰)
  let appendQ = Promise.resolve();
  function appendKey(key, item) {
    if (key === "onhand") { const ks = item && item.k ? [item.k] : true; imDrop(ks); markDirty(ks); } else if (/^prep/.test(key)) imDrop(true);
    (db[key] = Array.isArray(db[key]) ? db[key] : []).push(item);
    lsSave(); light(key);
    clearTimeout(trackT); trackT = setTimeout(() => learnTrack(), 1500);
    if (API) { (pend.add[key] = pend.add[key] || []).push(item); savePend(); drainAdd().then((ok) => { if (!ok) { online = false; hadFail = true; toast("시트 저장 실패 · 이 기기에 저장해 두고 다시 보낼게요"); setTimeout(flush, 15000); } }); }
  }
  // 재고 기록(onhand)은 시트 값 + 보관본(onhand.archive, 11/6 복원) + 이 기기 값을 합쳐서 씀 (시트에서 또 지워져도 버팀). 같은 시각·품목·값은 하나로
  const mergeLogs = (...lists) => { const seen = new Set(), out = []; lists.forEach((l) => (Array.isArray(l) ? l : []).forEach((x) => { if (!x || !x.t || !x.k) return; const id = x.t + "|" + x.k + "|" + x.s; if (!seen.has(id)) { seen.add(id); out.push(x); } })); return out.sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0)); };
  let toastT;
  function toast(msg, ms) { const t = $("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), ms || 2600); }

  // ---------- 이름 비교 ----------
  // 초성 검색 (11/20 KM "품목 검색 편의성"): "ㄷㅅ" → 등심, "ㅂㅊㅅ" → 부채살. 초성만 넣었을 때만 씀
  const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ", CHO_Q = /^[ㄱ-ㅎ\s]+$/;
  const choOf = (s) => [...String(s || "")].map((ch) => { const c = ch.charCodeAt(0) - 0xac00; return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : /[ㄱ-ㅎ]/.test(ch) ? ch : ""; }).join("");
  const norm = (s) => String(s || "").toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, "")
    .replace(/사용중단|단위\s*발주|단위발주|발주|단발성|냉장|냉동|통합|_+/g, " ")
    .replace(/[\d.,]+\s*(kg|g|ml|l|ea|개|pk|미)?/g, " ")
    .replace(/[^a-z가-힣]/g, "")
    .replace(/수프/g, "스프").replace(/쉬/g, "시").replace(/컬/g, "콜"); // 표기 흔들림 (수프/스프, 머쉬룸/머시룸, 브로컬리/브로콜리)
  function dice(a, b) {
    a = norm(a); b = norm(b);
    if (!a || !b) return 0;
    if (a === b) return 1;
    if (a.length < 2 || b.length < 2) return a.includes(b) || b.includes(a) ? 0.7 : 0;
    const bg = (s) => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const k = s.slice(i, i + 2); m.set(k, (m.get(k) || 0) + 1); } return m; };
    const A = bg(a), B = bg(b); let inter = 0;
    A.forEach((v, k) => { inter += Math.min(v, B.get(k) || 0); });
    let sc = (2 * inter) / (a.length - 1 + b.length - 1);
    if (a.includes(b) || b.includes(a)) sc = Math.max(sc, 0.75);
    return sc;
  }
  function best(name, cands, key = (x) => x) {
    let top = null, sc = 0;
    cands.forEach((c) => { const v = dice(name, key(c)); if (v > sc) { sc = v; top = c; } });
    return { top, sc };
  }

  // 프랩 레시피는 영어 이름이라 라인 레시피의 한글 재료명과 맞추려고 단어를 한글로 바꿔 둠
  const KO = {"acai": "아사이", "bacon": "베이컨", "batter": "배터", "beef": "비프", "bell": "", "black": "블랙", "blade": "부채살", "block": "블록", "blueberry": "블루베리", "boiled": "삶은", "bouillon": "브이용", "brioche": "브리오슈", "broccoli": "브로콜리", "brussels": "방울양배추", "butter": "버터", "cake": "", "calamari": "깔라마리", "carrot": "당근", "cheese": "치즈", "cherry": "방울", "chicken": "치킨", "chop": "찹", "chunk": "", "clam": "조개살", "coating": "코팅", "cooked": "구운", "cream": "크림", "crumble": "크럼블", "cut": "", "cutting": "커팅", "deep": "딥", "dice": "다이스", "dressing": "드레싱", "egg": "에그", "eggplant": "가지", "finger": "핑거", "fish": "어묵", "fried": "튀긴", "fritto": "프리또", "frozen": "냉동", "garlic": "갈릭", "gorgonzola": "고르곤졸라", "grain": "그레인", "grana": "그라나", "grape": "포도", "green": "그린", "grilled": "구운", "herb": "허브", "honey": "허니", "jalapeno": "할라피뇨", "juice": "주스", "lasagna": "라자냐", "leek": "대파", "lemon": "레몬", "luxe": "럭스", "mad": "매드", "mandarine": "만다린", "mashed": "매쉬", "meat": "", "mix": "믹스", "mushroom": "머쉬룸", "mushrooms": "버섯", "mustard": "머스타드", "myeongran": "명란", "oil": "오일", "olive": "올리브", "onion": "양파", "oyster": "느타리", "padano": "파다노", "pan": "팬", "panini": "파니니", "paste": "페이스트", "pepper": "파프리카", "pickle": "피클", "pineapple": "파인애플", "pizza": "피자", "portion": "포션", "potato": "포테이토", "prep": "", "ragu": "라구", "rape": "라페", "rapee": "라페", "ready": "", "red": "레드", "ribs": "립", "rice": "떡", "rigatoni": "리가토니", "roasted": "로스트", "rosemary": "로즈마리", "rucola": "루꼴라", "sauce": "소스", "saute": "", "scapes": "마늘종", "seafood": "해산물", "seasoning": "시즈닝", "shrimp": "새우", "sizzling": "시즐링", "slice": "슬라이스", "sorbet": "샤베트", "sprout": "", "stock": "스톡", "sweet": "스위트", "thawing": "", "tomato": "토마토", "trimming": "", "tteokbokki": "떡볶이", "white": "화이트", "whole": "홀"};
  // 레시피에서 한글로 다르게 부르는 프랩 (Line 레시피 표기 기준)
  const PREP_KO = { "fried garlic": "튀긴 통마늘", "fried oyster mushrooms portion": "튀긴 새송이 포션", "garlic onion crumble": "갈릭 어니언 크럼블", "seafood mix portion thawing": "뉴 해산물 포션", "mushroom mix portion": "버섯 믹스 포션", "grilled leek portion": "그릴드 대파 포션", "boiled garlic": "보일드 갈릭" };
  const toKo = (en) => String(en || "").toLowerCase().replace(/[a-z]+/g, (w) => (w in KO ? KO[w] : w)).replace(/[^가-힣a-z]/g, "");

  // ---------- 수량 / 단위 ----------
  // 레시피 수량 → { g } | { ml } | { ea }
  function parseQty(w, v) {
    const g = /([\d.,]+)\s*(kg|g)\b/i.exec(w || "");
    if (g) return { g: num(g[1]) * (g[2].toLowerCase() === "kg" ? 1000 : 1) };
    const s = String(v || "");
    let m;
    if ((m = /([\d.,]+)\s*(kg|g)\b/i.exec(s))) return { g: num(m[1]) * (m[2].toLowerCase() === "kg" ? 1000 : 1) };
    if ((m = /([\d./]+)\s*(cc|ml)\b/i.exec(s))) return { ml: frac(m[1]) };
    if ((m = /([\d./]+)\s*l\b/i.exec(s))) return { ml: frac(m[1]) * 1000 };
    // 계량스푼·컵·스쿱은 부피(vol)라 가루·슬라이스처럼 가벼운 건 tbG(1TB 무게)로 g 환산
    if ((m = /([\d./]+)\s*TB\b/.exec(s))) return { ml: frac(m[1]) * 15, vol: true };
    if ((m = /([\d./]+)\s*tsp\b/i.exec(s))) return { ml: frac(m[1]) * 5, vol: true };
    if ((m = /([\d./]+)\s*cup\b/i.exec(s))) return { ml: frac(m[1]) * 240, vol: true };
    if ((m = /([\d./]+)\s*oz\b/i.exec(s))) return { g: frac(m[1]) * 28.35 };
    // 스쿱 번호: #N은 1쿼트(946ml)를 N번 뜨는 크기
    if ((m = /([\d./]+)\s*scoop\s*\(?\s*#\s*(\d+)/i.exec(s))) return { ml: frac(m[1]) * 946 / num(m[2]), vol: true };
    // 한글 단위(개·장·포션) 뒤에는 \b가 참이 되지 않음(영문·숫자 경계만). 한글이 바로 이어지지 않으면 단위로 봄.
    m = /([\d./]+)\s*(ea|pc|pcs|piece|slice|pk|portion)\b/i.exec(s) || /([\d./]+)\s*(개|장|포션)(?![가-힣])/i.exec(s);
    if (m) return { ea: frac(m[1]) };
    // 그라나파다노 "3 바퀴" = 강판 3번 ≈ 3 g (레시피에 "3 g | 3 바퀴"로 같이 적힘)
    if ((m = /([\d./]+)\s*바퀴/.exec(s))) return { g: frac(m[1]) };
    return null;
  }
  function frac(s) { if (s.includes("/")) { const [a, b] = s.split("/").map(Number); return b ? a / b : NaN; } return num(s); }
  // 발주단위 "1PK/1kg", "1BOX/25ea" + 품목명 속 "350g" → 재고단위와 1재고단위 용량
  function parsePack(text, name) {
    const t = String(text || "");
    const out = { stock: "", order: "", mult: 1, g: null, ml: null, ea: null };
    const m = /([\d.]+)?\s*([A-Za-z가-힣]+)?\s*\/\s*([\d.,]+)\s*([A-Za-z가-힣]+)/.exec(t);
    const contentFromName = () => {
      const n = /([\d.]+)\s*(kg|g|ml|l)\b/i.exec(String(name || ""));
      if (!n) return;
      const v = num(n[1]), u = n[2].toLowerCase();
      if (u === "kg") out.g = v * 1000; else if (u === "g") out.g = v; else if (u === "l") out.ml = v * 1000; else out.ml = v;
    };
    if (m) {
      const unitOrder = (m[2] || "").toUpperCase(), q = num(m[3]), u = m[4].toLowerCase();
      if (/^(kg|g)$/.test(u)) { out.stock = unitOrder || "PK"; out.order = out.stock; out.g = q * (u === "kg" ? 1000 : 1); }
      else if (/^(l|ml|cc)$/.test(u)) { out.stock = unitOrder || "PK"; out.order = out.stock; out.ml = q * (u === "l" ? 1000 : 1); }
      else { out.stock = m[4]; out.order = unitOrder || "BOX"; out.mult = q || 1; out.ea = 1; contentFromName(); }
    } else {
      out.stock = t.trim() || "";
      out.order = out.stock;
      contentFromName();
      if (/개|ea/i.test(out.stock)) out.ea = 1;
    }
    return out;
  }
  // 발주 시트 품목: 품목환산(단위당 기준량)이 있으면 그것, 없으면 제품규격("270g*10ea/box", "1kg/pk")에서 1구매단위 용량을 읽음
  function packOf(it, cv) {
    if (!it.spec && !cv && !/구매|EA|PK|BOX/i.test(it.unit || "")) return parsePack(it.unit, it.name);
    const unit = (it.unit || "").trim();
    const m10 = /(\d+)\s*(?:개|pk|ea|병)?\s*단위/i.exec(it.name || "");
    const pk = { stock: unit, order: unit, mult: m10 ? +m10[1] : 1, g: null, ml: null, ea: null, sameUnit: true };
    if (cv) {
      const u = cv.u.toLowerCase();
      if (u === "g") pk.g = cv.q; else if (u === "kg") pk.g = cv.q * 1000; else if (/^(ml|cc)$/.test(u)) pk.ml = cv.q; else if (u === "l") pk.ml = cv.q * 1000; else pk.ea = cv.q;
      return pk;
    }
    const sp = String(it.spec || ""), U = unit.toLowerCase();
    const toG = (v, u) => { u = u.toLowerCase(); return u === "kg" ? { g: v * 1000 } : u === "g" ? { g: v } : u === "l" ? { ml: v * 1000 } : { ml: v }; };
    let m;
    if (U === "kg") { pk.g = 1000; return pk; }
    if ((m = /([\d.]+)\s*(kg|g|ml|l)\s*\*\s*([\d.]+)\s*([a-z]+)\s*\/\s*([a-z]+)/i.exec(sp))) {
      const w = toG(num(m[1]), m[2]);
      const f = m[4].toLowerCase() === U ? 1 : m[5].toLowerCase() === U ? num(m[3]) : 1;
      Object.assign(pk, { g: w.g != null ? w.g * f : null, ml: w.ml != null ? w.ml * f : null });
      return pk;
    }
    if ((m = /([\d.]+)\s*(kg|g|ml|l)\s*\/\s*([a-z]+)/i.exec(sp))) { Object.assign(pk, toG(num(m[1]), m[2])); return pk; }
    if ((m = /([\d.]+)\s*(kg|g|ml|l)\b/i.exec(sp))) { Object.assign(pk, toG(num(m[1]), m[2])); return pk; }
    // "10구/12pk"처럼 1재고단위에 든 개수
    if ((m = /^([\d.]+)\s*(구|개|ea|입)(?![a-z])/i.exec(sp))) { pk.ea = num(m[1]); return pk; }
    pk.ea = 1;
    return pk;
  }
  // 레시피 수량을 품목 재고단위로 (환산 못 하면 null)
  function toStock(q, pk) {
    if (!q) return null;
    if (q.g != null) { if (pk.g) return q.g / pk.g; if (pk.ml) return q.g / pk.ml; return null; }
    if (q.ml != null) { if (pk.ml) return q.ml / pk.ml; if (pk.g) return q.ml / pk.g; return null; }
    // "냉동_안심150g"처럼 1EA가 1인분 덩어리인 품목은 레시피 1 ea = 재고 1
    if (q.ea != null) { if (pk.ea) return q.ea / pk.ea; if ((!pk.g && !pk.ml) || (/^(ea|개)$/i.test(pk.stock || "") && (pk.g || pk.ml) <= 500)) return q.ea; return null; }
    return null;
  }

  // ---------- 엑셀 읽기 ----------
  // 모든 탭을 읽어 둠: 발주 BOH 파일처럼 첫 탭이 설명서인 경우가 있어서 머리글로 탭을 찾음
  async function readBook(file) {
    const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
    return wb.SheetNames.map((name) => ({ name, rows: XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: null }) }));
  }
  const clean = (c) => String(c ?? "").replace(/\s/g, "").toLowerCase();
  // 머리글 줄 찾기: 필드마다 후보 단어를 앞에서부터 찾음 (예: '사용출고'가 '출고'보다 먼저)
  function findHeader(rows, fields, need) {
    for (let r = 0; r < Math.min(rows.length, 30); r++) {
      const row = rows[r] || [];
      const col = {};
      Object.entries(fields).forEach(([f, words]) => {
        for (const w of words) {
          const i = row.findIndex((c, j) => c != null && !Object.values(col).includes(j) && clean(c).includes(w));
          if (i >= 0) { col[f] = i; break; }
        }
      });
      if (need.every((f) => f in col)) return { r, col };
    }
    return null;
  }
  // 조건에 맞는 머리글이 있는 첫 탭 (prefer에 맞는 탭 이름을 먼저 봄)
  function findSheet(book, fields, need, prefer) {
    const order = prefer ? [...book.filter((s) => prefer.test(s.name)), ...book.filter((s) => !prefer.test(s.name))] : book;
    for (const sh of order) { const h = findHeader(sh.rows, fields, need); if (h) return { ...h, rows: sh.rows, sheet: sh.name }; }
    return null;
  }
  const cell = (row, col, f) => (f in col ? row[col[f]] : null);
  const str = (v) => String(v ?? "").trim();
  const NOT_ITEM_SHEET = /수불|메뉴|레시피|bom|환산|사용방법|매출|prep|프렙|프랩/i;

  async function parseOrderSheet(file) {
    const book = await readBook(file);
    const fields = {
      name: ["품목명칭", "품목명", "품명", "제품명"], code: ["품목코드"], spec: ["제품규격", "사양및규격", "규격"], price: ["재고단가", "단가"],
      unit: ["구매단위", "발주단위", "단위"], group: ["통합그룹"], vendor: ["업체", "거래처", "공급"], min: ["최소"], loc: ["보관", "위치"],
      active: ["사용여부", "상태"], shelf: ["쉘프", "shelf"],
    };
    const sheets = book.filter((s) => !NOT_ITEM_SHEET.test(s.name) || book.length === 1);
    const out = [], used = [];
    let cols = [];
    sheets.forEach((sh) => {
      const h = findHeader(sh.rows, fields, ["name"]);
      if (!h) return;
      used.push(sh.name); cols = Object.keys(h.col);
      // 업체 칸이 없으면 탭 이름이 업체 ("새싹농산,매장사입" → 새싹농산, "세제 발주" → 세제)
      const tabVendor = sheets.length > 1 ? sh.name.split(",")[0].replace(/\s*발주$/, "").trim() : "";
      sh.rows.slice(h.r + 1).forEach((row) => {
        const name = str(cell(row, h.col, "name"));
        if (!name || /^https?:/i.test(name)) return;
        const active = str(cell(row, h.col, "active"));
        out.push({
          name, code: str(cell(row, h.col, "code")), group: str(cell(row, h.col, "group")),
          vendor: str(cell(row, h.col, "vendor")) || tabVendor, unit: str(cell(row, h.col, "unit")), spec: str(cell(row, h.col, "spec")),
          price: num(cell(row, h.col, "price")) || null, min: num(cell(row, h.col, "min")) || 0, loc: str(cell(row, h.col, "loc")),
          off: /중단|미사용/.test(active) || /사용중단/.test(name), shelf: num(cell(row, h.col, "shelf")) || null,
        });
      });
    });
    if (!out.length) throw new Error("'품목명' 칸이 있는 탭을 찾지 못했어요");
    // 발주 BOH 파일에 들어 있는 품목환산·메뉴판매(메뉴→레시피명)·매출 입력도 함께 읽음 (레시피BOM 탭은 부정확해서 안 씀)
    const extra = {};
    const conv = findSheet(book, { code: ["품목코드"], q: ["단위당기준량"], u: ["기준단위"] }, ["code", "q", "u"], /환산/);
    if (conv) {
      extra.conv = {};
      conv.rows.slice(conv.r + 1).forEach((row) => { const c = str(cell(row, conv.col, "code")), q = num(cell(row, conv.col, "q")); if (c && q > 0) extra.conv[c] = { q, u: str(cell(row, conv.col, "u")) }; });
    }
    const mm = findSheet(book, { cat: ["중분류"], menu: ["메뉴명"], recipe: ["레시피명"], rc: ["적용레시피코드", "레시피코드"], mult: ["적용배수", "배수"] }, ["menu", "recipe"], /메뉴/);
    if (mm) {
      extra.menuMap = [];
      mm.rows.slice(mm.r + 1).forEach((row) => {
        const menu = str(cell(row, mm.col, "menu")), recipe = str(cell(row, mm.col, "recipe"));
        if (menu && recipe) extra.menuMap.push({ cat: str(cell(row, mm.col, "cat")), menu, recipe, mult: num(cell(row, mm.col, "mult")) || 1 });
      });
    }
    book.forEach((sh) => sh.rows.forEach((row, r) => (row || []).forEach((c, j) => {
      if (extra.gross == null && /당월매출/.test(clean(c))) { const v = num((sh.rows[r + 1] || [])[j]); if (v > 0) extra.gross = v; }
    })));
    return { rows: out, cols, sheets: used, ...extra };
  }
  async function parsePrepSheet(file) {
    const book = await readBook(file);
    const out = [];
    const codeRe = /^((?:\d+|시즌)\s*-\s*\d+)\s+/;
    book.forEach((sh) => {
      const rows = sh.rows;
      rows.forEach((row, r) => {
        const c = (row || []).findIndex((x) => /프랩명|프렙명|prep\s*name/i.test(str(x)));
        if (c < 0) return;
        // 이름이 머리글 바로 아래 칸이 아니라 옆 칸에 있는 양식이 있어서, 문자가 더 많이 든 칸을 이름 칸으로 씀
        const strings = (j) => rows.slice(r + 1, r + 40).filter((x) => x && typeof x[j] === "string" && x[j].trim()).length;
        const nc = strings(c + 1) > strings(c) ? c + 1 : c;
        const hdr = rows[r].map(clean);
        const sc = hdr.findIndex((x) => /shelf|쉘프|유통/.test(x)), pc = hdr.findIndex((x) => /보관/.test(x)), uc = hdr.findIndex((x) => x === "단위");
        let section = "", blank = 0;
        for (let k = r + 1; k < rows.length; k++) {
          const row2 = rows[k] || [];
          if (row2.some((x) => /프랩명|프렙명/.test(str(x)))) break;
          if (nc !== c && str(row2[c])) section = str(row2[c]);
          const raw = str(row2[nc]);
          if (!raw) { if (++blank >= 3) break; continue; }
          blank = 0;
          const m = codeRe.exec(raw);
          out.push({ name: raw.replace(codeRe, "").trim(), code: m ? m[1].replace(/\s/g, "") : "", section,
            pan: pc >= 0 ? str(row2[pc]) : "", shelf: sc >= 0 ? num(row2[sc]) || null : null, unit: uc >= 0 ? str(row2[uc]) : "" });
        }
      });
    });
    if (!out.length) throw new Error("'프랩명' 칸을 찾지 못했어요");
    const seen = new Set();
    return { rows: out.filter((x) => (seen.has(x.code + x.name) ? false : seen.add(x.code + x.name))), cols: ["name", "code", "shelf", "pan"] };
  }
  async function parseLedger(file) {
    const book = await readBook(file);
    const h = findSheet(book, {
      name: ["품목명칭", "품목명", "품명"], usage: ["사용출고", "실사출고", "출고수량", "사용량"], code: ["품목코드"], group: ["통합그룹"], unit: ["단위"], spec: ["사양및규격", "규격"],
    }, ["name", "usage"], /수불/);
    if (!h) throw new Error("'품목명'과 '사용출고(사용량)' 칸을 찾지 못했어요");
    // 사용량 후보 칸이 여럿이면 우선순위대로 보되, 값이 거의 다 0인 칸은 건너뜀 (양식마다 채우는 칸이 달라서)
    const USAGE = ["사용출고", "실사출고", "출고수량", "사용량"];
    const data = h.rows.slice(h.r + 1).filter((row) => str(cell(row, h.col, "name")));
    const filled = (j) => data.filter((row) => num(row[j]) > 0).length;
    const head = h.rows[h.r] || [];
    const cands = USAGE.flatMap((w) => head.map((c, j) => (c != null && clean(c).includes(w) && !/금액/.test(clean(c)) ? j : -1)).filter((j) => j >= 0));
    const pick = [...new Set(cands)].find((j) => filled(j) >= data.length * 0.1);
    if (pick != null) h.col.usage = pick;
    // 머리글 아래에 '수량/금액' 줄이 하나 더 있는 양식은 그 줄을 건너뜀
    const out = [];
    h.rows.slice(h.r + 1).forEach((row) => {
      const name = str(cell(row, h.col, "name"));
      const usage = num(cell(row, h.col, "usage"));
      if (!name || !isFinite(usage)) return;
      out.push({ name, usage, code: str(cell(row, h.col, "code")), group: str(cell(row, h.col, "group")), unit: str(cell(row, h.col, "unit")), spec: str(cell(row, h.col, "spec")) });
    });
    return out;
  }
  // 쿠폰은 읽어 두되(매출 없이 나가는 요리), 레시피 연결에서 직접 고른 쿠폰만 계산에 넣음
  const SKIP_CATS = /주류|음료|upcharge|^기타$|other|pet|미분류/i;
  const COUPON = /쿠폰/;
  // 11/20 새 POS 메뉴 이름 (어사이드가 MIS 메뉴별매출현황 조회구분 002를 읽고 정리): 꼬리표 떼기 · 표기 맞추기 · 식자재가 아닌 분류
  const posBase = (n) => String(n || "").replace(/\[[^\]]*\]/g, "").replace(/\s*\d+\s*%\s*$/, "").replace(/_(영화|신규매장)\s*$/, "").replace(/\s+무료\s*이용권\s*$/, "").replace(/\s+/g, " ").trim();
  const posNz = (n) => posBase(n).toLowerCase().replace(/\s+/g, "").replace(/red/g, "레드").replace(/white/g, "화이트");
  const NEWPOS_SKIP = /^(Membership|Delivery)>Set Group$|>Image$/;
  async function parseSales(file) {
    const book = await readBook(file);
    const h = findSheet(book, { cat: ["중분류"], menu: ["소분류", "메뉴명", "메뉴"], qty: ["판매수량", "조회일기준", "수량"] }, ["menu"], /메뉴|매출/);
    const rows = h ? h.rows : book[0].rows;
    const start = h ? h.r + 1 : 0, col = h ? h.col : { cat: 0, menu: 1, qty: 2 };
    if (!("qty" in col)) col.qty = (col.menu ?? 1) + 1;
    const byCat = new Map();
    rows.slice(start).forEach((row) => {
      const cat = String(cell(row, col, "cat") ?? "").trim(), menu = String(cell(row, col, "menu") ?? "").trim(), qty = num(cell(row, col, "qty"));
      if (!menu || !isFinite(qty) || /합계|소계/.test(menu + cat)) return;
      if (!byCat.has(cat)) byCat.set(cat, []);
      byCat.get(cat).push({ cat, menu, qty });
    });
    const out = [];
    byCat.forEach((list) => {
      // 중분류 첫 줄이 소계(이름이 같거나 나머지 합과 같음)면 뺌
      const [first, ...rest] = list;
      const restSum = rest.reduce((a, x) => a + x.qty, 0);
      const isSub = rest.length && (first.menu === first.cat || Math.abs(first.qty - restSum) < 0.5);
      (isSub ? rest : list).forEach((x) => { if (!SKIP_CATS.test(x.cat) && x.qty > 0) out.push(x); });
    });
    return out;
  }

  // ---------- 레시피 PDF 읽기 (pdf.js) ----------
  const REC_SIZE_RE = /\d(?:\.\d+)?\s*(?:cm|mm|㎝|㎜)|두께|지름|길이|등분/i;
  const REC_TIME_RE = /\d\s*(분|초)(?![가-힣]*량)|\d+\s*sec\b/;
  async function parseRecipePdf(file) {
    const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    const recipes = [], index = new Map();
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const tc = await page.getTextContent();
      // 같은 높이의 글자를 한 줄로 묶음
      const lines = [];
      tc.items.forEach((it) => {
        const str = it.str; if (!str || !str.trim()) return;
        const x = it.transform[4], y = it.transform[5];
        let ln = lines.find((l) => Math.abs(l.y - y) < 3);
        if (!ln) { ln = { y, items: [] }; lines.push(ln); }
        ln.items.push({ x, str: str.trim(), w: it.width || 0, fs: Math.abs(it.transform[0]) || 10, sp: /^\s|\s$/.test(str) });
      });
      lines.sort((a, b) => b.y - a.y);
      // 11/25 (MG_LOCAL_TABLE 레시피 PDF): 글자가 몇 자씩 따로 나와("Pi zz a", "안 심") 빈칸이 끼었음 → 앞 조각 끝과 다음 조각 시작이 거의 붙어 있으면(글자 크기의 15% 안) 한 조각으로 합침
      lines.forEach((l) => { l.items.sort((a, b) => a.x - b.x);
        const m = []; l.items.forEach((i) => { const q = m[m.length - 1]; if (q && q.w > 0 && !q.sp && !i.sp && i.x - (q.x + q.w) < 0.15 * Math.max(q.fs, i.fs) && i.x - (q.x + q.w) > -0.5 * q.fs) { q.str += i.str; q.w = i.x + i.w - q.x; } else m.push({ ...i }); });
        l.items = m; l.text = l.items.map((i) => i.str).join(" "); });
      const pageText = lines.map((l) => l.text).join("\n");
      const shelfM = /Shelf\s*Life\s*:\s*([\d.]+)\s*Day/i.exec(pageText);
      // 쪽 아래 "Mad Oil   1-1   2026-10-06" 에서 레시피 번호를 읽음 (프랩 시트의 "1-1 매드 오일"과 연결)
      // 바닥글은 날짜가 "2026-10- 0 6"처럼 쪼개지거나 번호와 다른 줄에 있기도 해서, 쪽 맨 아래 줄들에서 번호만 찾음
      const footCode = lines.filter((l) => l.y < 60).flatMap((l) => l.items).map((i) => /^((?:\d+|시즌)\s*-\s*\d+)$/.exec(i.str)).find(Boolean);
      const before = recipes.length;
      // 앞쪽 목차("4-8 Golden Layers Signature Lasagna")의 번호가 바닥글보다 정확해서 따로 모음
      if (!/Recipe Name/i.test(pageText)) lines.forEach((l) => { const m = /((?:\d+|시즌)\s*-\s*\d+)\s+(.+)$/.exec(l.text); if (m) index.set(clean(m[2].replace(/\s+(Season|Set)$/i, "")), m[1].replace(/\s/g, "")); });
      const yieldM = /Yield\s*:\s*([^\n]+)/i.exec(pageText);
      let cur = null, hdr = null;
      for (const l of lines) {
        if (/Recipe Name\s*:/i.test(l.text)) {
          cur = { name: l.text.replace(/.*Recipe Name\s*:\s*/i, "").trim(), short: "", ing: [], shelf: shelfM ? num(shelfM[1]) : null, yield: yieldM ? yieldM[1].trim() : "" };
          recipes.push(cur); hdr = null; continue;
        }
        if (!cur) continue;
        if (/Short Name\s*:/i.test(l.text)) { cur.short = l.text.replace(/.*Short Name\s*:\s*/i, "").trim(); continue; }
        // 이름 바로 아래 한글 이름 (Short Name 표시가 없는 프랩 레시피)
        if (!cur.short && !hdr && !cur.seenHdr && /[가-힣]/.test(l.text) && !/^\d+\s*\./.test(l.text) && l.text.length <= 30) { cur.short = l.text.trim(); continue; }
        if (/WEIGHT/.test(l.text) && /INGREDIENTS/.test(l.text)) {
          const at = (w) => (l.items.find((i) => i.str.includes(w)) || {}).x;
          hdr = { w: at("WEIGHT"), v: at("VOLUME"), i: at("INGREDIENTS"), s: at("Standard") };
          cur.seenHdr = true;
          continue;
        }
        // 12/1 KM "라인 메뉴 시간 관련도": 재료표 밖(조리 순서·스테이크 두께표·주의)에서 '분·초'가 든 줄을 모아 둠 → 레시피 탭 '조리 시간'
        // 12/1 KM "레시피별로 포인트 되는 부분 · 두께나 길이든": Critical Control Points 아래 줄(cur.ccp)과 조리 순서에서 두께·길이·크기가 든 줄(cur.size). 쪽 아래 법률 안내 글은 뺌
        if (/Critical\s*Control\s*Points?/i.test(l.text)) { cur.ccpOn = true; continue; }
        if (cur.ccpOn) {
          if (l.y <= 80 || /법률|무단|복제|배포|공개/.test(l.text)) continue;
          // 주의 칸 아래 스테이크 두께표: 표 줄(2~2.5cm 1분+1분 … 8분±α)은 조리 시간으로, 표 제목·머리글(두께 추천온도 … Total)은 버림
          if (/^\d[\d.]*\s*~\s*\d[\d.]*\s*cm\s/.test(l.text)) { (cur.time = cur.time || []).push(l.text.trim()); continue; }
          if (/가이드\s*라인|Total\s*$/i.test(l.text)) continue;
          if (/[가-힣]/.test(l.text)) (cur.ccp = cur.ccp || []).push(l.text.trim());
          continue;
        }
        // 12/1 KM "조리 과정까지 1. 2.로": 조리 순서 줄(cur.steps, "1. …"), 줄이 넘어간 글은 앞 순서에 붙임, "< 테프론 시트를 이용한 쿠킹방법 >" 같은 소제목은 그대로. 그릇은 cur.plate
        if (/^Plate\s*:/i.test(l.text)) cur.plate = l.text.replace(/^Plate\s*:\s*/i, "").trim();
        else if (cur.seenHdr && l.y > 80 && !/법률|무단|복제|배포|공개/.test(l.text)) {
          const tx = l.text.replace(/\s*Standard\s+(Plating|Quality)\s*/gi, " ").trim();
          if (/^\d+\s*\.\s*\S/.test(tx) && (!hdr || /^\d+\s*\.$/.test(l.items[0].str))) (cur.steps = cur.steps || []).push(tx.replace(/^(\d+)\s*\.\s*/, "$1. "));
          else if (/^<.*>$/.test(tx)) (cur.steps = cur.steps || []).push(tx);
          else if (!hdr && cur.steps && cur.steps.length && /[가-힣]/.test(tx) && !/^(Yield|Shelf|Container|Method)/i.test(tx)) cur.steps[cur.steps.length - 1] += " " + tx;
        }
        if (!hdr && REC_SIZE_RE.test(l.text) && /[가-힣]/.test(l.text) && !/^\d[\d.]*\s*~\s*\d[\d.]*\s*cm\s/.test(l.text)) (cur.size = cur.size || []).push(l.text.trim());
        if (REC_TIME_RE.test(l.text) && (!hdr || /^\d+\s*\./.test(l.text))) { (cur.time = cur.time || []).push(l.text.trim()); if (!hdr) continue; }
        if (!hdr) continue;
        // 조리 순서 "1." 이 나오면 재료 끝 ("0.5 oz"는 재료라 첫 글자가 "숫자."만인 경우만)
        if (/^(Plate|Yield|Shelf|Critical|Container|Method)/i.test(l.text) || /^\d+\s*\.$/.test(l.items[0].str)) { hdr = null; continue; }
        const b1 = (hdr.v ?? hdr.i) - 10, b2 = hdr.i - 6, b3 = hdr.s != null ? hdr.s - 6 : Infinity;
        let w = "", v = "", n = "";
        l.items.forEach((it) => { if (it.x < b1) w += " " + it.str; else if (it.x < b2) v += " " + it.str; else if (it.x < b3) n += " " + it.str; });
        n = n.trim();
        // PDF에 재료 이름이 빠진 줄(당근 라페 330 g)은 이름 없는 재료로 남겨 두고 레시피 연결에서 고르게 함
        if (!n && /\d/.test(w + v)) n = `(이름 없음) ${cur.name}`;
        if (!n) continue;
        cur.ing.push({ w: w.trim(), v: v.trim(), n });
      }
      if (footCode) recipes.slice(before).forEach((r) => { r.code = footCode[1].replace(/\s/g, ""); });
    }
    recipes.forEach((r) => { const c = index.get(clean(r.name)); if (c) r.code = c; });
    return recipes.filter((r) => r.name).map(({ seenHdr, ccpOn, ...r }) => r);
  }

  // ---------- 데이터 모음 ----------
  // db 키: master.order, master.prep, month.YYYY-MM = { gross, ledger, sales, line, prep }, forecast, onhand(log), prepOnhand.YYYY-MM-DD, map
  const months = () => [...new Set(Object.keys(db).filter((k) => /^(month|ledgerMis)\.\d{4}-\d\d$/.test(k)).map((k) => k.slice(k.indexOf(".") + 1)))].sort();
  // 12/1 KM "GW 상황판은 너 스스로 계속 데이터를 수집해야 해": 수불현황을 KM이 올리지 않아도 매장 PC가 MIS 5.비교수불부(월)에서 읽은 것(ledgerMis.YYYY-MM, 재고실사출고수량)을 씀.
  //  KM이 올린 파일(month.YYYY-MM.ledger)이 있으면 그것이 먼저. 마감 확인(ok)을 통과하고, 다음 달 5일부터만 씀:
  //   12/1 11월 것을 바로 넣어 보니 발주 필요량 79품목이 바뀌고 11품목이 30% 넘게(백명란버터스프레드 실사 2 · 레시피 38.5 → 4.9EA가 0.3EA 등) 바뀜.
  //   10월 것도 11/1 파일과 지금 MIS가 5품목 달랐음(그 뒤 고침) → 마감 뒤 고칠 시간을 두고, 매달 5일 월간 점검이 같은 날 아침에 살펴봄(KM이 올리던 때와 같은 주기)
  const ledUseFrom = (m) => { const [y, mo] = m.split("-").map(Number); return new Date(Date.UTC(y, mo, 5)).toISOString().slice(0, 10); };
  const mget = (m) => { const o = db["month." + m] || {}, lm = db["ledgerMis." + m]; return !o.ledger && lm && lm.ok !== false && TODAY >= ledUseFrom(m) && Array.isArray(lm.rows) && lm.rows.length ? { ...o, ledger: { file: "MIS 비교수불부(월) 자동", at: lm.at, src: "mis", rows: lm.rows.map((r) => ({ name: r.name, usage: r.usage, code: r.code || "", group: "", unit: r.unit || "", spec: r.spec || "" })) } } : o; };
  // 날짜별 메뉴 판매의 소계 줄 빼기 (11/13): MIS 메뉴별 매출현황에는 중분류마다 "[스테이크] 스테이크"처럼 이름이 중분류와 같은 소계 줄이 섞여 옴.
  //  이 줄이 엉뚱한 레시피에 붙어(Soup → 머시룸 수프, 파스타 → 포 갈릭 스테이크 파스타 …) 10월만 9,800개를 더 셌음. 같은 중분류에 다른 메뉴가 있을 때만 소계로 봄(메뉴가 하나뿐인 중분류는 그대로)
  // 11/18 새 POS: 메뉴명 칸이 있는데 소분류(Soup·Salad 같은 분류)를 메뉴로 읽은 날(11/16~17)은 없는 날로 봄(11/16은 머리글 기록 전에 받아 머리글 없음 = 새 POS 첫날) — 분류 이름이 비슷한 레시피에 붙어 사용량을 흔듦. 시트 값은 지우지 않음(PC가 다시 받아 덮어씀)
  function dropBadMenu() { Object.keys(db).forEach((k) => { const v = db[k]; if (/^menuDay\.\d{4}-\d\d-\d\d$/.test(k) && v && !(v.h && v.h.q === "002") && (v.h ? v.h.menu === "소분류" && (v.h.cols || []).some((c) => /메뉴\s*명/.test(String(c))) : k.slice(8) >= "2026-11-16")) delete db[k]; }); }
  const dayRowsOf = (k) => { const rows = (db[k] || {}).rows; if (!Array.isArray(rows)) return []; const multi = new Set(rows.filter((r) => r.c && r.m !== r.c).map((r) => r.c)); return rows.filter((r) => !(r.c && r.c === r.m && multi.has(r.c))); };
  function mset(m, patch) { setKey("month." + m, { ...mget(m), ...patch }); }
  // 최신 레시피 (가장 늦은 달에 올린 것, 같은 이름은 나중 파일이 덮음)
  // 새 파일(newRecipes)로 그 달 레시피를 바꾸면 사라질 레시피: 지금 그 달에 있고, 새 파일에도 다른 달 파일에도 매장 레시피(customRecipes)에도 없는 것
  function lostRecipes(m, kind, newRecipes) {
    const cur = ((mget(m)[kind] || {}).recipes) || [], has = new Set(newRecipes.map((r) => r.name));
    months().forEach((x) => { if (x === m) return; const f = mget(x)[kind]; if (f && f.recipes) f.recipes.forEach((r) => has.add(r.name)); });
    ((db.customRecipes || {})[kind] || []).forEach((r) => { if (!r.months && !r.until) has.add(r.name); });
    return cur.filter((r) => !has.has(r.name));
  }
  function latestRecipes(kind) {
    const map = new Map();
    months().forEach((m) => { const f = mget(m)[kind]; if (f && f.recipes) f.recipes.forEach((r) => map.set(r.name, r)); });
    // PDF에 없는 메뉴(시저 샐러드 등)는 매장에서 알려준 레시피로
    ((db.customRecipes || {})[kind] || []).forEach((r) => { if (!r.months && !r.until) map.set(r.name, r); }); // until(바뀌기 전 레시피)은 지난 날 계산에만
    return [...map.values()];
  }
  // 그 달에만 쓰던 레시피 (customRecipes 항목에 months: ["2026-09"]): 브리오슈 9월 6컷 → 10월 8컷처럼 레시피가 바뀐 달의 계산·로스 비교용
  // 11/25 KM "레시피 변경 11/25부터 반영": 바뀌기 전 레시피는 customRecipes 항목에 until: "2026-11-24"(그날까지 씀). m이 날짜(YYYY-MM-DD)면 그날 기준,
  //  달(YYYY-MM)이면 그 달 15일 넘게 옛 레시피였을 때(until ≥ 그 달 15일) 옛 레시피로 셈. 앞으로의 예상(m 없음)은 새 레시피
  const varHit = (r, m) => (r.months && r.months.includes(m.slice(0, 7)) && (m.length === 7 || !r.until)) || (r.until && (m.length > 7 ? m <= r.until && (!r.from || m >= r.from) : r.until >= m + "-15" && (!r.from || r.from <= m + "-15")));
  const variantOf = (kind, name, m) => (m && ((db.customRecipes || {})[kind] || []).find((r) => (r.months || r.until) && r.name === name && varHit(r, m))) || null;
  const hasVariant = (m) => !!m && ["line", "prep"].some((k) => ((db.customRecipes || {})[k] || []).some((r) => (r.months || r.until) && varHit(r, m)));

  let cache = null;
  let fcBiasMemo = null, dataFcMemo = new Map();
  let wholeMemo = new Map(); // 통 단위로 세는 품목 (wholeStep)
  let keyItem = new Map(), misTrustMemo = null, recvTrustMemo = null, ordMaxMemo = new Map(), xferDupMemo = new Map(), ordHistMemo = null; /* ordHistMemo: 품목별 지난 발주 수량(수량 확인필요, 12/14) */ // 품목 키 → 품목 (MIS 품목코드 it.codes) · 주문현황 믿을 수 있나 (misTrust) · 입고현황 믿을 수 있나 (recvTrust)
  let menuUseMemo = new Map(), menuWMemo = new Map(); // 날짜별 메뉴 역산 사용량 · 품목별 메뉴 역산 비율 (menuW)
  let whyMemo = new Map(); // 날씨·행사 보정 사유 (dfWhy)
  /* 12/3 KM "더 빠르게": 품목별 예상 재고·86 위험을 품목마다 기억해 둠. 그 품목의 재고·발주·재고 기록이 바뀌면 그 품목만 지움,
     계산 자료가 바뀌면(invalidate) 전부 지움, 분이 바뀌어도 전부 지움(지금 시각을 쓰는 86 위험 때문). 재고 한 칸 넣을 때 목록을 다시 그려도 나머지 품목은 다시 계산 안 함 */
  let imemo = new Map(), imEpoch = 0;
  const imGet = (it, k, f) => { const ep = Math.floor(Date.now() / 60000); if (ep !== imEpoch) { imemo = new Map(); imEpoch = ep; } let m = imemo.get(it.key); if (!m) imemo.set(it.key, (m = new Map())); if (m.has(k)) return m.get(k); const v = f(); m.set(k, v); return v; };
  const imDrop = (keys) => { if (keys === true) imemo = new Map(); else keys.forEach((k) => imemo.delete(k)); };
  const rowSig = (r) => (r ? JSON.stringify(r) : "");
  let scoreDirty = true; // 다음 채점에서 다시 볼 품목 (true = 전부)
  const markDirty = (keys) => { if (keys === true || scoreDirty === true) scoreDirty = true; else { if (!(scoreDirty instanceof Set)) scoreDirty = new Set(); keys.forEach((k) => scoreDirty.add(k)); } };
  const invalidate = () => { imemo = new Map(); cache = null; fcBiasMemo = null; fcErrMemo = null; dataFcMemo = new Map(); wholeMemo = new Map(); misTrustMemo = null; recvTrustMemo = null; ordMaxMemo = new Map(); xferDupMemo = new Map(); ordHistMemo = null; menuUseMemo = new Map(); menuWMemo = new Map(); whyMemo = new Map(); };
  // 공휴일 (대체공휴일 포함). 시트의 holidays 키(날짜 배열)로 더 넣을 수 있음
  const HOLI = new Set([
    "2026-01-01", "2026-02-16", "2026-02-17", "2026-02-18", "2026-03-02", "2026-05-05", "2026-05-25", "2026-06-03", "2026-08-17",
    "2026-09-24", "2026-09-25", "2026-09-26", "2026-10-05", "2026-10-09", "2026-12-25",
    "2027-01-01", "2027-02-08", "2027-02-09", "2027-03-01", "2027-05-05", "2027-05-13", "2027-08-16",
    "2027-09-14", "2027-09-15", "2027-09-16", "2027-10-04", "2027-10-09", "2027-10-11", "2027-12-27",
    "2026-10-03", "2026-03-01", "2026-05-24", "2026-06-06", "2026-08-15", "2027-02-06", "2027-02-07", "2027-06-06", "2027-08-15", "2027-10-03", "2027-12-25",
  ]);
  const isHoliday = (d) => HOLI.has(d) || (db.holidays || []).includes(d);
  // 데이터 예상 Forecast: 그날 전까지의 실제 Gross Sales로
  //  평일·주말 = 같은 요일 최근 6번 (최근일수록 비중). 행사로 찍힌 날 중, 행사 없는 같은 요일 중앙보다 15% 넘게 큰 날만 평균에서 뺌.
  //   조용한 행사일까지 빼면 평균이 올라 오차가 커짐 (8/28~11/22 기준값 하루 오차 39.7% → 행사 전부 제외 40.6%, 큰 날만 제외 39.0%).
  //  공휴일 = 지난 공휴일 실제 매출과 그 요일 평소 매출의 평균 (9~10월 실적으로 맞춰 봄)
  //  트렌드 = 그 주(월~일)에 점장님이 넣은 Forecast(보정 반영) ÷ 같은 날들 데이터 예상의 절반만 반영 (0.7~1.4배로 자름)
  //   9/14~10/20 실적으로 맞춰 보면 하루 오차 30.7% → 28.2%
  const eventTagged = (d) => { const e = ((db.events || {}).days || {})[d]; return !!(e && num(e.n) > 0); };
  function dataForecastRaw(d) {
    const b = dataBase(d); if (b == null) return null;
    const f = db.forecast || {}, mon = mondayOf(d);
    let a = 0, z = 0, all = 0;
    for (let i = 0; i < 7; i++) {
      const x = addDays(mon, i), fv = num((f[x] || {}).fc) * fcBias(x).k, bx = dataBase(x); if (!bx) continue; all += bx;
      if (fv >= 0.3 * bx) { a += Math.min(2 * bx, Math.max(0.5 * bx, fv)); z += bx; } // 0.3배 아래는 오타로 보고 뺌, 하루 값은 0.5~2배로 자름
    }
    // 그 주에 Forecast를 넣은 만큼만 (하루만 넣으면 조금, 한 주 다 넣으면 다)
    const R = z ? 1 + (Math.min(1.4, Math.max(0.7, a / z)) - 1) * (z / all) : 1;
    return b * (1 + 0.5 * (R - 1));
  }
  function dataBase(d, keepEvents) {
    const memoKey = keepEvents ? d + "|all" : d;
    if (dataFcMemo.has(memoKey)) return dataFcMemo.get(memoKey);
    const f = db.forecast || {};
    const pick = (ok, max, back) => { const out = []; for (let k = 1; k <= back && out.length < max; k++) { const x = addDays(d, -k), v = num((f[x] || {}).act); if (isFinite(v) && v > 0 && ok(x)) out.push({ x, v }); } return out; };
    // 행사일이 같은 요일 평균을 끌어올리는 것만 뺌. 행사 없는 날의 중앙보다 15% 넘게 큰 행사일.
    //  표본이 3일 아래로 줄면 빼지 않음. 아래쪽(중앙값 0.6배 미만, 휴무·반쪽 영업)만 추가로 버림.
    const dropInflate = (rows) => {
      const plain = rows.filter((r) => !eventTagged(r.x)).map((r) => r.v).sort((a, b) => a - b);
      if (plain.length < 2) return rows;
      const med = plain[Math.floor(plain.length / 2)];
      const kept = rows.filter((r) => !(eventTagged(r.x) && r.v > med * 1.15));
      return kept.length >= 3 ? kept : rows;
    };
    const wmean = (rows) => {
      const use = (keepEvents ? rows : dropInflate(rows)).slice(0, 6);
      if (!use.length) return null;
      const med = use.map((r) => r.v).sort((a, b) => a - b)[Math.floor(use.length / 2)];
      const keep = use.map((r, i) => [r.v, use.length - i]).filter(([v]) => use.length < 3 || v >= med * 0.6);
      if (!keep.length) return null;
      return keep.reduce((a, [v, w]) => a + v * w, 0) / keep.reduce((a, [, w]) => a + w, 0);
    };
    const wd = dow(d);
    let v = wmean(pick((x) => dow(x) === wd && !isHoliday(x), 10, 140));
    if (isHoliday(d)) {
      const h = wmean(pick(isHoliday, 10, 400)) ?? wmean(pick((x) => dow(x) === 0 && !isHoliday(x), 10, 140));
      v = v && h ? Math.max(v, h) : v || h || null; // 공휴일은 같은 요일과 공휴일·일요일 중 큰 쪽 (평균하면 공휴일을 35% 적게 잡음)
    }
    if (v == null) { const all = pick(() => true, 28, 60); v = all.length ? all.reduce((a, r) => a + r.v, 0) / all.length : null; }
    dataFcMemo.set(memoKey, v);
    return v;
  }
  // ---------- 날씨·행사 보정 (11/17 KM 승인 · 시즌2 18) ----------
  //  데이터 예상은 같은 요일 지난 매출만 보므로 그날 비·한파·컨벤션 행사를 모른다. 시트 weather·events 키로 배수를 곱하고 왜 그랬는지 숫자 밑에 한 줄로 보여줌.
  //  비·눈 = ×0.90 · 한파(최고 12도 이하) = ×0.95. 8~11주 실제÷보정 전 데이터 예상에서 비 온 날 11일 중앙값 0.90, 추운 날 7일 0.94.
  //  행사: 예상 관람(exp)이 있으면 수용 대비 비율로 올리고 1.12에서 자름. 관람 인원을 모르면 +2%(evDef). 1.71배 같은 고정 배수는 쓰지 않음.
  //   8/28~11/22 하루 오차 24.8→24.3%(행사일 26.9→26.1%). +2%를 빼면 24.6%로, 넣었을 때보다 덜 맞음.
  //   settings.wxK = {rain, cold, evDef, evAtt, evMax}. settings.wxAdj = "off" 면 날씨·행사 보정을 끔.
  //  되돌려 보기(그날 예보·행사를 그대로 넣고): 10/19~11/16 하루 오차 35.4→33.7%(비 온 날 44.4→37.2%), 9/14~11/16 31.1→30.3%, 편향 +17.8→+14.0%.
  const wxDay = (d) => { const w = db.weather; return (w && w.days && w.days[d]) || null; };
  const isRain = (x) => !!x && (num(x.pop) >= 60 || num(x.rain) >= 1); // 강수확률 60% 이상이거나 그날 비·눈
  const isCold = (x) => !!x && isFinite(num(x.hi)) && num(x.hi) <= 12; // 최고기온 12도 이하
  const evDay = (d) => ((db.events || {}).days || {})[d] || null;
  // ---------- 가족 행사 · 웰컴 만다린 샐러드 (12/1 KM "가족단위로 오는 행사가 있으면 웰컴 만다린샐러드 쿠폰을 많이 써서 같은 매출에서도 만다린샐러드가 많이 나가더라") ----------
  //  자료(메뉴 판매 10/17~11/30): 노부영 페스타(11/14·15) 웰컴 만다린 샐러드 36개 = Gross 100만원당 1.46개 ↔ 행사 없는 주말 12일 93개 = 0.55개 (2.7배). 일반 만다린 샐러드는 3·2개로 그대로
  //  가족 행사 = 행사 이름에 아래 낱말이 있으면. KM이 Forecast 화면의 행사 줄을 눌러 켜고 끔 (settings.famEv[행사 이름] = 1 / 0)
  const FAM_RE = /키즈|아동|어린이|유아|베이비|육아|맘|가족|패밀리|노부영|그림책|동화책|장난감|완구|출산|임신|태교/;
  const WELCOME_RE = /웰컴/;
  const famName = (n) => String(n || "").replace(/&#0*(\d+);/g, (m, c) => String.fromCharCode(+c)).replace(/&amp;/g, "&"); /* 행사 이름의 &#038;·&#8216; 등을 글자로 */
  const famOn = (n) => { const o = ((db.settings || {}).famEv || {})[famName(n)]; return o === 1 || o === 0 ? o === 1 : FAM_RE.test(famName(n)); };
  // 12/1 KM 엑셀(광교·영통구 졸업식 일정, "우리 매장과 거리가 멀면 안 오겠지만"): 시트 schoolEv.days[날짜] = [{k:"졸업식", n:"산의초", full, lv, st 학생수, km 매장에서 직선 거리, area}]
  //  매장에서 famKm(기본 2.5km, settings.famKm) 안의 학교 졸업식 날 = 가족 행사. 거리를 모르면 KM 엑셀의 '광교권'만. settings.famEv[학교 이름] = 0 이면 뺌, 1 이면 멀어도 넣음
  const FAM_KM = () => { const v = num((db.settings || {}).famKm); return v > 0 ? v : 2.5; };
  const schoolNear = (e) => { const o = ((db.settings || {}).famEv || {})[e.full || e.n]; if (o === 0 || o === 1) return o === 1; return e.km != null ? num(e.km) <= FAM_KM() : e.area === "광교권"; };
  const schoolDay = (d) => ((((db.schoolEv || {}).days || {})[d]) || []).filter((e) => e && e.n);
  const famConv = (d) => { const e = evDay(d); return !!(e && num(e.n) > 0 && (e.names || []).some(famOn)); };
  const famDay = (d) => famConv(d) || schoolDay(d).some(schoolNear);
  // 12/1 KM "매드포갈릭 행사도 검색해봐 디테일하게 · 우리도 하는 행사가 있어": 브랜드 프로모션 시트 promoEv.items = [{from, to, n, k, who, note}] (공식 이벤트 페이지·기사로 조사)
  //  Forecast 화면에 그날 걸린 프로모션 이름만 (한 달 넘게 상시인 것은 뺌). 계산에는 아직 안 씀 — 블프 전 메뉴 40% 주말엔 같은 매출에 음식이 약 20% 더 나갔지만
  //  그 날들을 평소 비율에서 빼 보는 되돌려 보기(11/16~30, 12일)가 평균 오차 9.6 → 9.4%, 치우침 −4.5 → −6.4%로 뚜렷이 낫지 않음 (주말 2일만 8.1 → 3.5%, 15.8 → 10.7%)
  const promoDay = (d) => (((db.promoEv || {}).items) || []).filter((p) => p && p.n && p.from <= d && d <= p.to && (parseISO(p.to) - parseISO(p.from)) / 864e5 <= 31);
  /* 기간 [from, to)의 가족 행사일 Gross 합. left = 첫날 남은 몫 */
  const famSum = (from, to, act, left) => { let s = 0; for (let d = from; d < to; d = addDays(d, 1)) if (famDay(d)) s += (d === from && left != null ? left : 1) * dayGross(d, act).v; return s; };
  /* 12/21 KM "예상 사용량도 반영해"(본사 '12월 빅데이 쿠폰 사용 가능 여부'): 그날은 멤버십·모바일 쿠폰 메뉴(웰컴바우처·생일·DPF 프패·MCLUB·모바일 교환권 등)가 막힘.
     최근 28일 그 쿠폰 메뉴 몫만큼 메뉴 비중을 일반 메뉴로 옮김(cpX, Gross 100만원당 ±). 값 = 그날도 되는 쿠폰(SKT VIP PICK·T day·영화 티켓, 12/25 그랑 데이) */
  const COUPON_OFF = { "2026-12-24": /영화|티데이|T ?Day|VIP ?PICK/i, "2026-12-25": /영화|티데이|T ?Day|VIP ?PICK|그랑 ?데이/i, "2026-12-31": /영화|티데이|T ?Day|VIP ?PICK/i };
  const CP_ROW = /^(Membership|Mobile)>|>Membership$/, CP_OK = /영화|티데이|T ?Day|VIP ?PICK/i, CP_FAM = /패밀리|FREE|0원/i;
  const cpDay = (d) => !!COUPON_OFF[d];
  /* 12/31 KM "뭘로할까 너의 최선": 쿠폰 막히는 날 '줄이는 쪽'은 12/31부터 끔, '늘리는 쪽'은 그대로. CP_CUT = 줄이는 쪽을 쓰는 날과 비중(없는 날 = 0 = 안 줄임). 되돌리기 = "2026-12-31": 1 을 넣음.
     12/23 15시 기준으로 12/24·12/25 하루 예상을 실제 메뉴 판매(그날 Gross 로 맞춤)와 견줌 — 그 이틀 막힌 쿠폰 줄 몫은 0.5%·0.9%(평소 가운데 9.7%)로 실제로 막혔음.
     줄이는 품목(12/24 37개·12/25 50개): 줄이면 '20% 넘게 모자람'이 12/24 35.1 → 48.6%, 12/25 12.0 → 20.0%로 이틀 다 늘고, 가운데 오차는 12/24 16.6 → 21.9%(나쁨)·12/25 27.8 → 25.6%(나음)로 엇갈림.
     늘리는 품목(32개·36개): 늘리면 '20% 넘게 모자람'이 12/24 50.0 → 31.2%, 12/25 41.7 → 33.3%로 이틀 다 줄어듦 → 그대로 둠.
     지난 12/24·25 는 예전대로(1) 둠: 그 이틀 줄임까지 빼면 12/23에 센 값에서 이어 온 예상 재고가 12/31 센 값에서 더 멀어짐(바뀐 16개 중 14개). 쿠폰 날이 이틀뿐이라 다음 막히는 날 뒤에 다시 잼.
     주의: 정확도가 뚜렷이 나아서가 아니라 모자람을 줄이려고 고른 것(안 줄이면 예상이 커지니 모자람은 늘 줄고 남음은 늚: 12/25 남음 42.0 → 52.0%). 늘리는 쪽도 쿠폰이 아닌 날에 같이 좋아져서 쿠폰 효과라기보다 안전 여유에 가까움 */
  const CP_CUT = { "2026-12-24": 1, "2026-12-25": 1 };
  const cpSum = (from, to, act, left, cut) => { let s = 0; for (let d = from; d < to; d = addDays(d, 1)) if (cpDay(d)) s += (cut ? CP_CUT[d] || 0 : 1) * (d === from && left != null ? left : 1) * dayGross(d, act).v; return s; }; /* cut = 줄이는 쪽에 쓸 몫만 */
  function wxK() {
    const s = (db.settings || {}).wxK || {}, k = (v, d, lo, hi) => (isFinite(num(v)) ? Math.min(hi == null ? 1.3 : hi, Math.max(lo == null ? 0.6 : lo, num(v))) : d);
    return { rain: k(s.rain, 0.9), cold: k(s.cold, 0.95), evDef: k(s.evDef, 1.02, 1, 1.08), evAtt: k(s.evAtt, 0.10, 0, 0.2), evMax: k(s.evMax, 1.12, 1, 1.2), evExh: k(s.evExh, 1.10, 1, 1.2) };
  }
  // 행사 배수. 예상 관람(exp)이 있으면 수용 인원 대비로 올리고, 없으면 evDef(기본 +2%). 상한 evMax(기본 1.12).
  function evUplift(d) {
    if ((db.settings || {}).wxAdj === "off") return 1;
    const e = evDay(d); if (!e || !(num(e.n) > 0)) return 1;
    const K = wxK(), exp = num(e.exp);
    if (exp > 0) {
      const hall = Math.max(num(e.cap) || 0, exp, 1);
      return Math.min(K.evMax, 1 + K.evAtt * Math.min(1, exp / hall));
    }
    return K.evDef;
  }
  // 점장 Forecast가 있는 날(근일 발주)의 날씨. 데이터 예상의 비·한파 폭을 40%만 쓰고 0.96~1.00 안에 자름.
  //  점장 숫자가 이미 같은 요일 기준보다 낮으면 날씨를 한 번 더 깎지 않음.
  function nearWx(d, p, base) {
    if ((db.settings || {}).wxAdj === "off") return 1;
    const x = wxDay(d), K = wxK();
    let raw = 1;
    if (isRain(x)) raw *= K.rain;
    if (isCold(x)) raw *= K.cold;
    if (!(raw < 0.999)) return 1;
    const bounded = Math.min(1, Math.max(0.96, 1 + (raw - 1) * 0.4));
    if (base > 0 && p < base * 0.98) return 1;
    return bounded;
  }
  // 그날의 보정 배수와 사유: { k, parts: [{ t: 화면 글자, p: %, name: 행사 이름 }] }
  function dfWhy(d) {
    if (whyMemo.has(d)) return whyMemo.get(d);
    const x = wxDay(d), e = evDay(d), on = (db.settings || {}).wxAdj !== "off", K = wxK(), parts = [];
    let k = 1;
    if (on && isRain(x)) { k *= K.rain; parts.push({ t: "비", p: Math.round((K.rain - 1) * 100) }); }
    /* 12/11: 12~2월은 한파 배수를 안 곱함 — 거의 매일 추워서 기준(같은 요일 최근 실적)에 이미 들어 있음(두 번 깎임).
       12/1~11 데이터 예상 하루 오차 29.1 → 26.2%(차이의 90% 범위 −5.1~−0.5%p), 2~3일 앞 22.9 → 18.4%. 비는 자료가 11일뿐이라 그대로(30일 모이면 다시 잼) */
    if (on && isCold(x) && !/^(12|01|02)$/.test(d.slice(5, 7))) { k *= K.cold; parts.push({ t: "한파", p: Math.round((K.cold - 1) * 100) }); }
    if (e && num(e.n) > 0) {
      /* 12/13 Horizon: 데이터 예상(점장 Forecast 없는 날)에서만 전시회 날(관람 예상 없음) ×1.10 — 같은 요일 기준이 전시회를 못 담아 낮게 잡혔음.
         9/14~12/12 아침 90번 되돌려 보기: 하루 오차 27.2 → 25.8%, 3일 합 15.4 → 14.5%, 평일·주말·앞·뒤·최근 14일 모두 나아짐. 점장 Forecast 쪽(fcAdj)은 그대로 */
      const eu = on && num(e.exh) > 0 && !(num(e.exp) > 0) ? K.evExh : evUplift(d); k *= eu;
      parts.push({ t: "행사", p: Math.round((eu - 1) * 100), name: ((e.names || [])[0] || "").replace(/&#0?38;/g, "·") });
    }
    return (whyMemo.set(d, { k, parts }), whyMemo.get(d));
  }
  function dataForecast(d) { const b = dataForecastRaw(d); return b == null ? null : b * dfWhy(d).k; }
  // 숫자 밑에 붙는 사유 한 줄. 점장 Forecast가 있는 날은 발주에 들어간 날씨(자른 폭)를 "발주 날씨"로 한 칸 더.
  const nearNote = (d) => {
    const fc = num(((db.forecast || {})[d] || {}).fc); if (!(fc > 0) || FC_AS_IS.has(d)) return "";
    const ev = eventTagged(d), p = fc * fcBias(d).k, a = fcBlendB() > 0 ? dataBase(d, ev) : null, k = nearWx(d, p, a);
    return k < 0.999 ? `발주 날씨 ${Math.round((k - 1) * 100)}%` : "";
  };
  const WX_HIDE = /^(비|한파)$/; /* 12/6 KM "비 한파 안보이게만": 글씨만 숨김, 계산(dfWhy.k·발주 날씨 보정)은 그대로 */
  const dfWhyText = (d) => [dfWhy(d).parts.filter((p) => !WX_HIDE.test(p.t) && (Math.abs(p.p) >= 1 || p.name)).map((p) => (Math.abs(p.p) >= 1 ? `${p.t} ${p.p > 0 ? "+" : ""}${p.p}%` : p.t)).join(" · ")].filter(Boolean).join(" · "); // 11/19 KM "한파 행사 비 글씨 잘려 보여": 행사 이름은 아래 행사 줄에 있으니 "행사"만, 길면 두 줄
  const dfcHTML = (d, de) => {
    const w = dfWhyText(d);
    return `<span class="dfc" title="같은 요일·공휴일 실제 매출로 낸 예상 + 이번 주 Forecast 트렌드 절반 반영${w ? " · " + w : ""}">${de ? (Math.round(de / 1e4) * 1e4).toLocaleString("ko-KR") : "–"}${w ? `<small>${esc(w)}</small>` : ""}</span>`;
  };
  // I: Forecast 보정 — 요일 묶음(월·화 / 수·목·금 / 토·일·공휴일)마다 "실제 ÷ Forecast" 중앙값으로. 점장 Forecast가 수·목·금은 계속 10~20% 적게,
  //  월·화는 조금 많게 잡혀 왔음 (9/14~10/25, 34일). 표본이 적을수록 덜 믿음(n/(n+3)), ±5% 안은 우연으로 보고 안 함, 0.7~1.3배로 자름.
  //  되돌려 보기(그날 이전 날들만 보고 정함): 하루 오차 17.4→16.8% (10/6~), 15.4% (10/13~), 17.7% (10/19~) · 편향 +4.3→+0.5%
  const fcGroup = (d) => { const w = dow(d); return w === 0 || w === 6 || isHoliday(d) ? "we" : w <= 2 ? "mt" : "wtf"; };
  const FC_GROUP_NAME = { mt: "월·화", wtf: "수·목·금", we: "토·일" };
  // 주말 보정(10/26): 토·일·공휴일 매출만 합 [from, to). 플래터처럼 주말에 몰리는 메뉴 때문에 품목마다 주말 100만원당 사용량이 다름
  const isWE = (d) => fcGroup(d) === "we";
  const weSum = (from, to, act) => { let s = 0; for (let d = from; d < to; d = addDays(d, 1)) if (isWE(d)) s += dayGross(d, act).v; return s; };
  // 품목별 주말 배수 k: 주말 매출 몫에만 곱함 (평일은 그대로). 재고 채점으로 배움(applyScores) · itemCfg.weK로 직접 정할 수도
  //  메뉴 판매로 구한 값은 평일 배수 wdK도 같이 (한 달 합은 그대로 두고 평일·주말로 나눔: 런치 세트 재료는 평일↑ 주말↓)
  const weMix = (it, win) => { const k = it.weK != null && it.weK >= 0 ? it.weK : 1, kd = it.wdK || 1; /* 주말 0 품목(weMenu zero)은 k = 0 */ if ((k === 1 && kd === 1) || !(win.gross > 0) || win.weGross == null) return 1; const we = Math.min(Math.max(0, win.weGross), win.gross); return ((win.gross - we) * kd + we * k) / win.gross; };
  /* 12/7 KM 승인(Gauge 추천): 판매 적은 날 바닥. 사용량의 10%는 그 기간 매출이 아니라 날수 × 최근 28일 하루 평균 Gross에 붙임
     (손님 적은 평일에도 나가는 프랩·폐기 몫. 한 달 합은 거의 같고 평일↑ 주말↓. 시험 11/17~12/5 1,623건 평균 오차 1.525→1.516) */
  const FLOOR_PHI = 0.1; let gBarMemo = null;
  const gBar28 = () => { if (gBarMemo && gBarMemo.f === db.forecast && gBarMemo.t === TODAY) return gBarMemo.v; let s = 0, n = 0; for (let i = 1; i <= 28; i++) { const v = num(((db.forecast || {})[addDays(TODAY, -i)] || {}).act); if (v > 0) { s += v; n++; } } gBarMemo = { f: db.forecast, t: TODAY, v: n ? s / n : 0 }; return gBarMemo.v; };
  function fcHist() {
    if (fcBiasMemo) return fcBiasMemo;
    const f = db.forecast || {};
    const hist = Object.keys(f).filter((d) => d < TODAY).sort().map((d) => ({ d, fc: num(f[d].fc), act: num(f[d].act) })).filter((x) => x.fc > 0 && x.act > 0);
    const groups = {};
    ["mt", "wtf", "we"].forEach((g) => {
      const r = hist.filter((x) => fcGroup(x.d) === g).slice(-12).map((x) => x.act / x.fc).sort((a, b) => a - b);
      let k = 1;
      // 묶음별 요일 배수는 기본으로 끔(11/13: 닻 섞기로 대신. 요일 배수만으로는 보정 없음과 차이 없었음). settings.fcBias = "on"이면 다시 켬
      if (r.length >= 3 && (db.settings || {}).fcBias === "on") { const med = Math.min(1.3, Math.max(0.7, r[Math.floor(r.length / 2)])); k = 1 + (med - 1) * r.length / (r.length + 3); if (Math.abs(k - 1) <= 0.05) k = 1; }
      groups[g] = { k: Math.round(k * 1000) / 1000, n: r.length };
    });
    return (fcBiasMemo = { hist, groups, n: hist.length });
  }
  // fcBias(d) = 그날의 보정 배수. 날짜 없이 부르면 묶음별 배수 목록(화면 표시용)
  function fcBias(d) {
    const h = fcHist();
    if (!d) return { k: 1, n: h.n, groups: h.groups, label: Object.keys(h.groups).filter((g) => h.groups[g].k !== 1).map((g) => `${FC_GROUP_NAME[g]} ${h.groups[g].k > 1 ? "+" : ""}${Math.round((h.groups[g].k - 1) * 100)}%`).join(" · ") };
    return h.groups[fcGroup(d)];
  }
  // 닻 섞기(11/13 KM 승인): 점장 Forecast를 같은 요일 최근 실제(dataBase) 쪽으로 25% 당김 = FC^0.75 × 데이터기본^0.25.
  //  점장 숫자가 평소와 크게 다른 날일수록 실제는 그 사이에 떨어졌음. 되돌려 보기 9/28~11/10(44일): 하루 오차 24.1→20.3%, 3일 합 17.0→12.9%.
  //  단점: 큰 행사 날을 평소 매출 쪽으로 당기면 16~24% 낮아질 수 있음. 행사일은 그 날들을 뺀 기준이 아니라 원래 같은 요일 평균으로 섞음(아래로 더 당겨지지 않게). settings.fcBlend로 조절(0=끔, 최대 0.5, 기본 0.25).
  const fcBlendB = () => { const v = num((db.settings || {}).fcBlend); return isFinite(v) ? Math.min(0.5, Math.max(0, v)) : 0.25; };
  /* 12/22 KM "ㄱ": 연말 큰 날은 점장 Forecast 그대로(보정·섞기·날씨 없음). 평범한 목요일로 보고 최근 목요일 실적을 섞어 20,000,000 → 15,380,000(−23%)이 되던 것 */
  const FC_AS_IS = new Set(["2026-12-24", "2026-12-31"]);
  function fcAdj(d) {
    const fc = num(((db.forecast || {})[d] || {}).fc); if (!(fc > 0)) return fc; // 0(휴무)·빈칸은 그대로
    if (FC_AS_IS.has(d)) return fc;
    const p = fc * fcBias(d).k, b = fcBlendB(), ev = eventTagged(d);
    const a = b > 0 ? dataBase(d, ev) : null; // 행사일은 행사 매출을 남긴 기준으로 섞음
    let out = a > 0 ? p * Math.pow(a / p, b) : p;
    out *= evUplift(d);
    out *= nearWx(d, p, a); // 근일 발주: 점장 Forecast에도 자른 날씨
    return out;
  }
  // Forecast 하루 오차(상대값, 보정 뒤 남는 오차의 RMS): 평일과 주말을 따로 (최근 28일 기준 평일 0.24, 주말 0.11 — 주말은 점장 Forecast가 훨씬 정확).
  //  4일 미만이면 전체 값으로, 전체도 5일 미만이면 25%
  let fcErrMemo = null;
  function fcErrAll() {
    if (fcErrMemo) return fcErrMemo;
    const rms = (arr) => Math.sqrt(arr.reduce((x, e) => x + e * e, 0) / arr.length);
    const res = fcHist().hist.slice(-28).map((x) => ({ g: fcGroup(x.d) === "we" ? "we" : "wd", e: x.act / fcAdj(x.d) - 1 }));
    const all = res.length >= 5 ? Math.min(0.6, Math.max(0.05, rms(res.map((x) => x.e)))) : 0.25;
    const of = (g) => { const a = res.filter((x) => x.g === g).map((x) => x.e); return a.length >= 4 ? Math.min(0.6, Math.max(0.05, rms(a))) : all; };
    return (fcErrMemo = { all, wd: of("wd"), we: of("we") });
  }
  const fcErr = (d) => (d ? fcErrAll()[fcGroup(d) === "we" ? "we" : "wd"] : fcErrAll().all);
  // 기간 Forecast 오차의 분산: 날마다 (그날 매출 × 그날 오차)²를 더함. 실제 매출이 있는 지난날은 오차 0.
  //  기간 전체의 상대 오차 = √fcVar ÷ 기간 매출 (주말이 끼면 작아지고, 평일만이면 커짐 — 전에는 하루 오차 하나를 √일수로만 나눴음)
  function fcVar(from, toExcl, preferActual, firstLeft) {
    let v = 0;
    for (let d = from; d < toExcl; d = addDays(d, 1)) { const g = dayGross(d, preferActual); if (g.src === "act") continue; const w = (d === from ? (firstLeft == null ? 1 : firstLeft) : 1) * g.v; const s = g.src === "fc" ? fcErr(d) : Math.max(fcErr(d), 0.3); v += w * w * s * s; }
    return v;
  }

  function model() {
    if (cache) { if (cache.scoresStale) { cache.scoresStale = false; const d = scoreDirty; scoreDirty = new Set(); applyScores(cache, d === true ? null : d); } return cache; }
    const mapCfg = db.map || { menu: {}, ing: {} };
    mapCfg.menu = mapCfg.menu || {}; mapCfg.ing = mapCfg.ing || {};
    // 품목 목록: 발주 시트가 있으면 그것, 없으면 최근 수불현황 품목명
    let items;
    const sheet = db["master.order"];
    // 이번 달 파일이 아직 없어도 날짜별 메뉴 판매(PC가 매일 받음)가 실제 Gross 있는 날을 7일 넘게 다 덮으면 계산에 넣음 (11/13).
    //  → 메뉴별 매출현황을 매달 올리지 않아도 B가 이번 달 판매로 저절로 바뀜. 화면의 월 자료 목록(months)은 그대로
    const allMonths = (() => {
      const ms = months(), cur = TODAY.slice(0, 7); if (ms.includes(cur)) return ms;
      const f = db.forecast || {}, act = Object.keys(f).filter((x) => x.startsWith(cur) && x < TODAY && num(f[x].act) > 0);
      return act.length >= 7 && act.every((x) => Array.isArray((db["menuDay." + x] || {}).rows)) ? [...ms, cur].sort() : ms;
    })();
    const lastLedgerMonth = [...allMonths].reverse().find((m) => mget(m).ledger);
    if (sheet && sheet.rows && sheet.rows.length) {
      // 품목코드 칸이 있는 시트에서 코드 없는 줄은 '날짜', '데일리 매출' 같은 메모 줄. 'hide'는 목록에서 뺀 품목 ("업체:소모품"이면 그 업체 전체)
      const hasCode = (sheet.cols || []).includes("code"), hide = new Set(db.hide || []);
      items = sheet.rows.filter((r) => !r.off && !(hasCode && !r.code) && !hide.has(r.name)).flatMap((r) => {
        if (!hide.has("업체:" + r.vendor)) return [{ ...r }];
        // 업체 전체 숨김(업체:소모품)은 발주 카드에서는 빼되, 품목코드가 있는 줄은 발주 품목 설정에 남겨 다시 켤 수 있게 함
        if (!/^\d{6,}$/.test(String(r.code || ""))) return [];
        return [{ ...r, sheetHide: true }];
      });
      /* 12/9 구매팀 공지(스파게티니 파스타노바 340001723 → 임시 디벨라 340002234, 12/21 주문부터 원복): 발주 시트 줄의 old(바뀌기 전 코드)도 같은 품목으로 → 입고·수불 기록이 이어짐 */
      items.forEach((r) => { if (Array.isArray(r.old) && !r.oldCodes) r.oldCodes = r.old.map(String); });
      // FOH 발주 (11/19 KM "온세물류는 똑같이 해줘 계산식 · 재고 발주 필요량 다 같은 인터페이스로" → "케일부터 한성물산까지 재고 발주카드"): master.foh 전부(발주 탭에서 숨긴 품목이어도 — 케일300g은 hide에 있었음) 발주 시트 품목과 같은 계산(수불 A 등)으로. 화면은 FOH 탭에만(it.foh)
      const hasC = new Set(items.map((r) => String(r.code || "")));
      (((db["master.foh"] || {}).rows) || []).forEach((r) => { if (r && r.code && r.name && !hasC.has(String(r.code))) items.push({ name: r.name, code: String(r.code), group: "", vendor: r.vendor, unit: r.unit || "", spec: "", price: 0, min: 0, loc: "", off: false, shelf: null, foh: !r.boh, fohSheet: true, nw: !!r.nw, oldCodes: Array.isArray(r.old) ? r.old.map(String) : [] }); }); // r.old: MIS에서 바뀌기 전 코드(12/5 깜빠뉴) — 입고·수불 기록은 옛 코드로도 이어 봄 · r.boh: KM이 BOH로 옮긴 품목 (11/19 레몬주스·소모품 11개)
      // 11/19 KM "입고일 2영업일 뒤 입고 X · 재고 발주만 일단": BOH에 없는 업체(롯데칠성·주류·한성물산)의 FOH 품목은 계산·입고일 추정 없이 재고·발주 칸만 (it.plain)
      const bohVs = new Set(items.filter((r) => !r.fohSheet).map((r) => r.vendor)); items.forEach((r) => { if (r.fohSheet && !bohVs.has(r.vendor)) r.plain = true; }); // 발주 시트(master.order)에 없는 업체 = 재고·발주만 (BOH로 옮긴 한성물산 품목도)
    } else if (lastLedgerMonth) {
      items = mget(lastLedgerMonth).ledger.rows.filter((r) => r.usage > 0).map((r) => ({ name: r.name, group: r.group, code: r.code, vendor: "", unit: "", min: 0, loc: "" }));
    } else items = [];
    // 통합그룹으로 묶기: 같은 그룹 품목은 하나의 발주 품목 (현재 쓰는 코드 이름 우선)
    const byKey = new Map();
    items.forEach((it) => {
      const key = it.group || it.name;
      const prev = byKey.get(key);
      const codes = [...(prev ? prev.codes : []), ...(it.code ? [String(it.code)] : []), ...(it.oldCodes || []).filter((c) => c !== String(it.code))];
      if (!prev || (/사용중단/.test(prev.name) && !/사용중단/.test(it.name))) byKey.set(key, { ...it, key, members: [...(prev ? prev.members : []), it.name], codes });
      else { prev.members.push(it.name); prev.codes = codes; }
    });
    items = [...byKey.values()];
    // 11/19 KM "BOH 세제랑 소모품 순서 변경": 세제(이콜랩) 품목은 맨 뒤 → 업체 칩·발주품목순·발주시트에서 소모품(한성물산) 다음
    items = [...items.filter((i) => i.vendor !== "세제"), ...items.filter((i) => i.vendor === "세제")];
    keyItem = new Map(items.map((it) => [it.key, it])); // 주문현황(misOrder) 줄 → 품목 (묶인 품목은 코드 여러 개: it.codes)
    const conv = (sheet && sheet.conv) || {};
    // itemCfg: 매장에서 알려준 1재고단위 안 개수 (판도우 1BOX = 도우 60개, 하몽 1EA = 8장)
    const itemCfg = db.itemCfg || {};
    /* 12/31 KM "파스타 박스단위로 · 재고 PK를 재고 BOX · 빨간글씨로": 재고칸만 박스로 보이고 넣음(sBox = 1박스 팩 수). 시트에는 예전처럼 팩으로 저장 → 지난 기록·계산 그대로.
       36 = 디벨라 340002234. 12/9~12/26 MIS 입고가 모두 36의 배수. 20팩 박스(340001723)로 돌아오면 여기 숫자만 바꿈 */
    const STOCK_BOX = { "스파게티니(파스타노바1.55)_20pk단위발주": 36 };
    // itemCfg.box: 재고는 박스로 세고 발주는 팩으로 (냉동감자튀김 1박스 = 6팩)
    // itemCfg.label: 단위 이름만 바꿔 보여줌 (루토사 매쉬 1EA = 1팩 → PK) · portionG: 필요량 옆에 몇 포션인지 (리코타 1포션 = 1스쿱 50g)
    const withCfg = (it) => {
      const c = itemCfg[it.key] || itemCfg[it.name];
      if (c && c.ea) it.pk = { ...it.pk, ea: c.ea };
      if (c && c.g) it.pk = { ...it.pk, g: c.g }; // 1단위 무게를 바로잡음 (브리오슈 1PK = 380g × 3개)
      if (c && c.label) { it.pk = { ...it.pk, stock: c.label, order: c.label }; it.unit = c.label; }
      // itemCfg.pack (11/18 KM "치아바타 팩으로 입력"): 박스로 시키고 재고는 팩으로 셈 (1박스 = pack팩). 계산 단위는 박스 그대로, 입력·표시만 팩 → box = 1/pack
      it.packN = (c && num(c.pack) > 1 && num(c.pack)) || 0; it.boxLabel = it.packN ? (c.packLabel || "PK") : "BOX"; // packLabel: 세는 단위 이름 (라자냐 생면 "장")
      it.box = (c && c.box) || (it.packN ? 1 / it.packN : 0); it.sBox = it.box ? 0 : STOCK_BOX[it.key] || STOCK_BOX[it.name] || 0; it.portionG = (c && c.portionG) || 0; it.portionLabel = (c && c.portionLabel) || "포션";
      it.star = (c && c.star && (!c.starUntil || TODAY <= c.starUntil) && c.star) || ""; // 신메뉴 신규 품목: 이름 옆 작은 별 (itemCfg.star = "11월 신메뉴", starUntil = 별을 보일 마지막 날)
      /* 12/9: 임시 대체품 기간(swap.at 전)에는 줄의 mult(디벨라 36pk 단위)로 발주 묶음을 바꾸고 이름 옆에 tag, swap.at부터는 swap.mult(원래 20pk) */
      if (it.swap && it.swap.at) { const on = TODAY < it.swap.at, m = num(on ? it.mult : it.swap.mult); if (m > 0 && it.pk) it.pk = { ...it.pk, mult: m }; if (on && it.tag && !it.star) it.star = String(it.tag); it.disp = on && it.nameNow ? String(it.nameNow) : ""; } /* nameNow: 대체 기간 카드에 보일 이름(KM 12/9 "기존꺼 숨기고 변경된거 보이고") — 키·기록은 옛 이름 그대로 */
      /* 12/10 구매팀 공지(미니부라타 10pk 단위 340000063 → 8pk 단위 340002235, 12/10 주문부터 · 되돌림 없음): swap 없이 from(바뀌는 첫 주문일)·mult·nameNow만 있으면 그날부터 계속 */
      else if (num(it.mult) > 0 && (!it.from || TODAY >= it.from)) { if (it.pk) it.pk = { ...it.pk, mult: num(it.mult) }; it.disp = it.nameNow ? String(it.nameNow) : ""; }
      /* 12/11 KM "계란 옆 노란 NEW처럼 변동 있는 거 표시": 구매팀 공지로 바뀐 품목 이름 옆 노란 '변경'(.nwtag.chgtag) — 임시 대체는 원복 주문일 전까지, from 변경은 그날부터 2주, ITEM_CHG(코드)는 until까지 */
      { const n = rowNotice(it), sd = it.swap && it.swap.at ? it.swap.at.slice(5).replace("-", "/") : "";
        it.chg = sd ? ((n ? noticeOn(n) : TODAY < it.swap.at) ? (TODAY < it.swap.at ? `임시 대체 · ${sd} 주문부터 원래 품목` : `${sd} 주문부터 원래 품목으로 돌아옴`) : "")
          : num(it.mult) > 0 && it.from && TODAY >= it.from && noticeOn(n) ? `${it.from.slice(5).replace("-", "/")} 주문부터 ${num(it.mult) > 1 ? `${num(it.mult)}${it.unit || ""} 단위` : "새 품목"}${it.code ? ` · 코드 ${it.code}` : ""}` : ""; } /* 12/11 공지일+14일까지 */
      if (!it.chg) { const x = ITEM_CHG.find((x) => (x.notice ? noticeOn(x.notice) : TODAY <= x.until) && [it.code, ...(it.codes || [])].map(String).includes(x.code)); if (x) it.chg = x.s; }
      it.outStep = (c && c.outStep) || 0; // 꺼내 쓰는 단위 (버터라이스: 박스째 라인 리치인으로 → 재고가 40개씩 줄어듦)
      it.thaw = (c && c.thaw) || 0; // 냉동 품목 해동 일수: 입고 다음 날부터 쓸 수 있음 (고기·폭립·부라타·스프 등 24시간)
      it.recipeOnly = !!(c && c.recipeOnly); // 레시피에만 쓰는 품목 (파마산=라인, 설탕=프랩): 수불(A) 대신 레시피(B)로만 계산
      it.noLoss = !!(c && c.noLoss); // 수불 로스를 안 곱함 (11/15 KM "레시피 계산으로": 리가토니는 10월 수불 51팩인데 센 값·입고로는 레시피와 같음)
      it.ssCap = c && c.ssCap !== "" && c.ssCap != null && num(c.ssCap) >= 0 ? num(c.ssCap) : null; it.ssLv = c && (c.ssLv === 1 || c.ssLv === 3) ? c.ssLv : null; /* 11/28 품목 설정 여유분 슬라이더: 1 = 절반, 3 = 1.5배 (없음은 ssCap 0, 보통은 그대로) */ /* 0 = 여유분 없음 (11/26 KM "샐러드는 여유분 제외") */ // 11/26 KM "샐러드 30팩 심하다": 여유분 상한(사용량 대비 비율). 유통 짧은 잎채소 등
      if (c && num(c.shelf) > 0) it.shelf = num(c.shelf); // 11/26 KM "샐러드 30팩 심하다": 유통 짧은 품목은 품목 설정(itemCfg.shelf, 일)으로도 — 발주가 하루 사용 × 그 일수를 넘지 않음
      it.useK = (c && num(c.useK) > 0 && num(c.useK)) || 1; // KM이 정한 사용량 반영률 (라구소스 1.2 = 계산보다 20% 더)
      it.countStep = (c && num(c.countStep) > 0 && num(c.countStep)) || 0; // 재고를 박스째로만 세는 품목의 셈 단위 (없으면 최근 기록으로 짐작)
      // 한 번에 쓰는 양 (11/16 KM "대두유가 0.1씩 사용하는 품목이 아니야, 프라이어에 1.5통씩 들어가서"): 조금씩 줄지 않고 쓸 때 통째로 나감
      //  → 86 위험·발주는 "다음 입고 전까지 쓸 횟수(올림) × 한 번 양"이 있어야 함. useName = 화면에 쓸 이름("기름 교체")
      it.useStep = (c && num(c.useStep) > 0 && num(c.useStep)) || 0; it.useName = (c && c.useName) || "";
      // 발주 품목 설정: side가 없으면 발주 시트=BOH, master.foh의 boh 표시=BOH. hide가 없으면 그대로 보임
      if (c && c.side === "foh") it.foh = true; else if (c && c.side === "boh") it.foh = false;
      if (c && c.show) it.sheetHide = false;
      it.hidden = !!(c && c.hide) || !!it.sheetHide;
    };
    items.forEach((it) => { it.pk = packOf(it, conv[it.code]); withCfg(it); });
    const byName = new Map(); items.forEach((it) => it.members.forEach((n) => byName.set(n, it)));
    const byCode = new Map(); items.forEach((it) => { if (it.code) byCode.set(it.code, it); }); items.forEach((it) => (it.codes || []).forEach((c) => { if (!byCode.has(c)) byCode.set(c, it); })); // 옛 코드(r.old)·묶인 코드도 같은 품목으로

    // 수불현황 행 → 품목
    const ledgerItem = (row) => (row.code && byCode.get(row.code)) || byName.get(row.name) || (row.group && items.find((i) => i.key === row.group)) || (row.code && items.find((i) => i.code && i.code === row.code)) || (() => { const b = best(row.name, items, (i) => i.name); return b.sc >= 0.85 ? b.top : null; })();
    // 발주 시트에 없고 수불현황에만 있는 품목(구운아몬드슬라이스 등)도 계산·재료 연결에 씀. 발주 목록에는 안 보임
    if (sheet && sheet.rows && sheet.rows.length) {
      const hide = new Set(db.hide || []);
      allMonths.forEach((m) => (mget(m).ledger ? mget(m).ledger.rows : []).forEach((r) => {
        // 수불현황의 합계·소계 줄은 품목이 아님 (11/14 검증: "합계"가 수불 전용 품목으로 들어와 10월 사용 7,327로 잡혀 있었음)
        if (/^\s*(합\s*계|소\s*계|총\s*계|계)\s*$/.test(String(r.name || ""))) return;
        if (hide.has(r.name) || (itemCfg[r.name] || {}).as || ledgerItem(r)) return;
        const it = { name: r.name, code: r.code, group: r.group, vendor: "", unit: r.unit || "", spec: r.spec || "", min: 0, loc: "", key: r.group || r.name, members: [r.name], ledgerOnly: true };
        it.pk = packOf(it, conv[it.code]); withCfg(it);
        items.push(it); byName.set(r.name, it); if (it.code) byCode.set(it.code, it);
      }));
    }

    // 레시피
    const line = latestRecipes("line"), prep = latestRecipes("prep");
    const prepByName = new Map(prep.map((p) => [p.name, p]));
    const prepSheet = (db["master.prep"] && db["master.prep"].rows) || [];
    // 재료 → 품목 또는 프랩
    const ingCands = [
      ...items.map((i) => ({ kind: "item", id: i.key, label: i.ledgerOnly ? `${i.name} · 수불현황에만 있음` : i.name, keys: [i.name, ...i.members], lo: i.ledgerOnly })),
      ...prep.map((p) => {
        const s = prepSheet.find((x) => x.name === p.name || dice(x.name, p.name) > 0.9);
        return { kind: "prep", id: p.name, label: "프랩 · " + (s && s.alias ? s.alias : p.name), keys: [p.name, toKo(p.name), PREP_KO[p.name.toLowerCase()], p.short, s && s.alias].filter(Boolean) };
      }),
    ];
    const ingMap = new Map();
    const resolveIng = (n) => {
      if (ingMap.has(n)) return ingMap.get(n);
      let res = null;
      const fixed = mapCfg.ing[n];
      if (fixed === "skip") res = { skip: true };
      else if (fixed) res = ingCands.find((c) => `${c.kind}:${c.id}` === fixed) || null;
      if (!fixed) {
        // 자동 연결은 발주 시트 품목·프랩 먼저, 거기 없을 때만 수불현황에만 있는 품목 (0.7 이상)
        const pick = (cs, min) => { let top = null, sc = 0; cs.forEach((c) => c.keys.forEach((k) => { const v = dice(n, k); if (v > sc) { sc = v; top = c; } })); return sc >= min ? { ...top, auto: true, sc } : null; };
        res = pick(ingCands.filter((c) => !c.lo), 0.6) || pick(ingCands.filter((c) => c.lo), 0.7);
      }
      ingMap.set(n, res);
      return res;
    };
    // 메뉴 → 레시피
    const recipeCands = line.filter((r) => !/griddle|그리들/i.test(r.name + r.short));
    // 발주 시트 메뉴판매 탭의 메뉴 → LINE 레시피명 (사람이 고른 연결이라 자동 연결보다 먼저 씀)
    const sheetMenus = (sheet && sheet.menuMap) || [];
    const lineByName = (n) => { const k = clean(n); return line.find((r) => clean(r.name) === k) || line.find((r) => dice(r.name, n) > 0.9) || null; };
    const menuMap = new Map();
    let mapNzMemo = null; const mapNz = () => mapNzMemo || (mapNzMemo = new Map(Object.entries(mapCfg.menu || {}).map(([k, v]) => [posNz(k), v])));
    const resolveMenu = (menu, cat) => {
      const mk = (cat || "") + "|" + menu;
      if (menuMap.has(mk)) return menuMap.get(mk);
      // 11/20 새 POS(11/16~, 조회구분 002): 같은 메뉴에 꼬리표가 붙어 옴([DPF]·[생일쿠폰]·[+웰컴바우처]·[스크래치]·[+패밀리]·끝의 20%·_영화·_신규매장·무료 이용권)
      //  → 꼬리표를 뗀 이름으로도 연결을 찾음. 표기만 다른 것(RED↔레드, WHITE↔화이트, 띄어쓰기)도 같은 이름으로 봄. 이름이 바뀐 메뉴(예: 매드 글레이즈드 립 → 매드 시그니처 글레이즈드 립)는 KM이 정함
      if (NEWPOS_SKIP.test(cat || "")) { const res = { skip: true }; menuMap.set(mk, res); return res; } // 식사권·이용권·바우처 판매, 배달 매출 조정용, 안내 이미지 = 식자재 아님
      const base = posBase(menu);
      const fixed = mapCfg.menu[menu] || mapCfg.menu[base] || mapNz().get(posNz(base));
      const fromSheet = !fixed && (sheetMenus.find((x) => x.menu === menu && x.cat === cat) || sheetMenus.find((x) => x.menu === menu));
      const sheetRecipe = fromSheet && lineByName(fromSheet.recipe);
      let res = null;
      if (fixed === "skip") res = { skip: true };
      else if (fixed) res = line.find((r) => r.name === fixed) ? { recipe: line.find((r) => r.name === fixed) } : null;
      else if (sheetRecipe) res = { recipe: sheetRecipe, mult: fromSheet.mult, sheet: true };
      else {
        let top = null, sc = 0;
        recipeCands.forEach((r) => [r.short, r.name].forEach((k) => { const v = dice(base, k); if (v > sc) { sc = v; top = r; } }));
        // 11/29: 이름이 너무 짧은 줄('물' → 더블 씨푸드 토마토 파스타)·펫 메뉴(포레스트 펫 스테이크 → 포레스트 스트립 스테이크)·음료 분류는 자동 연결 안 함 (11/28 판매에서 잘못 붙은 것들)
        const autoOk = base.replace(/\s/g, "").length >= 3 && !/펫|Pet/i.test(base + " " + (cat || "")) && !/Beverage|Beer|Wine/i.test(cat || "");
        if (sc >= 0.62 && autoOk && !/세트/.test(base)) res = { recipe: top, auto: true, sc }; // 11/20: 세트 이름 줄은 자동 연결 안 함 (구성 메뉴가 따로 옴 — 예전에도 세트는 skip)
      }
      menuMap.set(mk, res);
      return res;
    };
    // 레시피 1건이 쓰는 품목별 재고단위 (프랩은 Yield로 원재료까지 풀기)
    const yieldOf = (p) => { const s = String(p.yield || ""); const m = /([\d.,]+)\s*(kg|g|l|ml)\b/i.exec(s); if (!m) return null; const v = num(m[1]); const u = m[2].toLowerCase(); return u === "kg" || u === "l" ? v * 1000 : v; };
    const perMenuCache = new Map();
    const splitFrom = Object.values(db.prepCfg || {}).map((c) => c && c.split && c.split.from).filter(Boolean); // 자투리를 내는 메뉴 (커팅비프)
    // "22 g | 1 TB"처럼 무게와 계량(TB·tsp·cup·스쿱)이 같이 적힌 줄 → 1TB 무게 (tbG 설정이 없을 때 씀)
    let tbGMemo = null;
    const pairTbG = () => {
      if (tbGMemo) return tbGMemo;
      const m = new Map(), acc2 = new Map();
      [...line, ...prep].forEach((r) => r.ing.forEach((i) => { const t = resolveIng(i.n), q = parseQty(i.w, ""), c = parseQty("", i.v); if (t && !t.skip && q && q.g && c && c.vol && c.ml) { const k = t.kind + ":" + t.id, a = acc2.get(k) || []; a.push(q.g / (c.ml / 15)); acc2.set(k, a); } }));
      acc2.forEach((a, k) => { a.sort((x, y) => x - y); m.set(k, a[a.length >> 1]); });
      return (tbGMemo = m);
    };
    // 라인 레시피에 "25 g | 6 ea"처럼 무게와 개수가 같이 적힌 프랩 → 1개 무게
    let eaGMemo = null;
    const prepEaG = () => {
      if (eaGMemo) return eaGMemo;
      const m = new Map(), acc2 = new Map();
      line.forEach((r) => r.ing.forEach((i) => { const t = resolveIng(i.n), q = parseQty(i.w, ""), c = parseQty("", i.v); if (t && t.kind === "prep" && q && q.g && c && c.ea) { const a = acc2.get(t.id) || []; a.push(q.g / c.ea); acc2.set(t.id, a); } }));
      acc2.forEach((a, k) => m.set(k, a.reduce((x, y) => x + y, 0) / a.length));
      return (eaGMemo = m);
    };
    // 12/2 BOM 점검에서 찾음: 프랩 '자기 자신' 판정이 지금 프랩 객체(prepByName)와만 같은지 봐서, 지난 날 계산에 쓰는 옛 레시피(customRecipes prep의 until·months 사본)는
    //  자기 재료('라자냐 면' → Lasagna Ready)를 다시 프랩으로 풀었음 → 10·11월 라자냐 1개 = 라구 709g(맞는 값 142g, 5배). 옛 레시피 사본도 프랩이면 자기 자신으로 봄
    const isPrepRec = (r) => prepByName.get(r.name) === r || ((db.customRecipes || {}).prep || []).includes(r);
    // 12/6 KM: "선택 드레싱 1종"(가든하우스·부라타 샐러드) = 홀그레인 레몬 · 만다린 · 홀그레인 허니 중 하나. 판매내역엔 고른 드레싱이 없어서
    //  db.shares에 pick(레시피 줄 이름)·ing(드레싱 재료 이름)을 단 항목마다 한 줄씩 나눠 넣고, 비율은 수불현황으로 배움(아래 shareFit, 같은 pick끼리 합 1)
    const pickIng = (ings) => {
      const ps = shareCfg.filter((c) => c.pick && c.ing); if (!ps.length) return ings;
      const sq = (x) => String(x || "").replace(/\s+/g, ""); let ch = false; const out = [];
      ings.forEach((i) => { const cs = ps.filter((c) => sq(i.n).includes(sq(c.pick))); if (!cs.length) { out.push(i); return; } ch = true; cs.forEach((c) => out.push({ ...i, n: c.ing, share: c.id, inv: false })); });
      return ch ? out : ings;
    };
    function expand(recipe, factor0, acc, depth, prepAcc, batchAcc, m) {
      pickIng(recipe.ing).forEach((ing) => {
        // 옵션 비율(ing.share): 안맵게처럼 주문 중 일부만 다른 재료로 나가면 그 비율만큼 (inv면 나머지)
        const sv = ing.share ? shareOf(ing.share, m && m.slice(0, 7)) : null, factor = sv == null ? factor0 : factor0 * (ing.inv ? 1 - sv : sv);
        let q = parseQty(ing.w, ing.v);
        let t = resolveIng(ing.n);
        // 프랩 레시피 재료가 자기 자신으로 적힌 경우(마늘쫑, 루꼴라 등) prepCfg.raw 품목으로
        if (t && t.kind === "prep" && t.id === recipe.name && isPrepRec(recipe)) { const raw = ((db.prepCfg || {})[recipe.name] || {}).raw; /* 11/26: 프랩 자신일 때만 (라인 사이드 Mashed Potato·Carrot Rapee는 같은 이름 프랩을 씀 — 전엔 주재료가 0으로 빠졌음) */ t = raw ? { kind: "item", id: raw } : null; }
        if (!t || t.skip || !q) return;
        // 매장에서 잰 1TB 무게 (itemCfg / prepCfg의 tbG): 1 TB = 15ml 기준으로 tsp·cup·스쿱도 같이 환산
        const tbG = (t.kind === "item" ? itemCfg[t.id] : (db.prepCfg || {})[t.id] || {}) || {};
        const tb = tbG.tbG || pairTbG().get(t.kind + ":" + t.id);
        if (q.vol && tb) q = { g: (q.ml / 15) * tb };
        if (t.kind === "item") {
          const it = items.find((i) => i.key === t.id); if (!it) return;
          const s = toStock(q, it.pk); if (s == null) return;
          acc.set(it.key, (acc.get(it.key) || 0) + s * factor);
        } else if (t.kind === "prep" && depth < 2) {
          const p = variantOf("prep", t.id, m) || prepByName.get(t.id); if (!p) return;
          // go: 이 프랩을 f회(1회 = 1X) 만큼 쓴다고 보고 원재료까지 풀기. batchAcc에 프랩별 X를 모음 (배치 계획용)
          const go = (f) => { if (batchAcc) batchAcc.set(p.name, (batchAcc.get(p.name) || 0) + f); expand(p, f, acc, depth + 1, prepAcc, batchAcc, m); };
          const amount = q.g ?? q.ml ?? null;
          // 프랩 사용량: g/ml은 이름 그대로, 포션·개수는 "이름|ea"로 따로 셈 (프랩 안의 프랩도 셈)
          if (prepAcc && amount != null) prepAcc.set(p.name, (prepAcc.get(p.name) || 0) + amount * factor);
          else if (prepAcc && q.ea != null) prepAcc.set(p.name + "|ea", (prepAcc.get(p.name + "|ea") || 0) + q.ea * factor);
          // "1 portion"처럼 개수로 쓴 프랩은 프랩 레시피가 N포션/오더 분량이면 그만큼 나눠 원재료까지 풀기 (어묵 포션 = 어묵 100g)
          const yc = /([\d.]+)\s*(portion|order|ea)\b/i.exec(String(p.yield || ""));
          if (amount == null && q.ea != null && yc && !/약/.test(p.yield)) { go((factor * q.ea) / num(yc[1])); return; }
          // "1,980g (약 15 Portion)"처럼 무게와 포션 수가 같이 있으면 1포션 = 무게 ÷ 포션 수
          if (amount == null && q.ea != null && yc && yieldOf(p)) { go((factor * q.ea) / num(yc[1])); return; }
          // 분량이 "1 Portion"·"약 15 Order"처럼 개수뿐이면 재료 무게 합이 그 한 번 분량 (럭스 포션 → 치킨 다이스 50 g, 소테 새우 15오더 = 새우 800g)
          // 분량이 "As needed"인데 재료 무게가 적힌 포션(버섯 믹스 포션 = 새송이 30g + 느타리 30g)은 레시피 한 번이 1포션
          if (amount == null && q.ea != null && !yc && !yieldOf(p) && p.ing.some((i) => { const q2 = parseQty(i.w, i.v); return q2 && (q2.g || q2.ml); })) { go(factor * q.ea); return; }
          const y = yieldOf(p) || (yc ? p.ing.reduce((a2, i) => { const q2 = parseQty(i.w, i.v) || {}; return a2 + (q2.g || q2.ml || 0); }, 0) : 0);
          // "새우 12 ea"처럼 개수로 쓴 건 다른 라인 레시피의 "25 g | 6 ea"로 1개 무게를 구해 g으로
          const eg = amount == null && q.ea != null ? prepEaG().get(p.name) : null;
          const amt = amount ?? (eg ? q.ea * eg : null);
          if (amt == null) return;
          if (!y) { passThrough(p, factor * amt, acc, depth + 1, prepAcc, batchAcc, m); return; }
          go((factor * amt) / y);
        }
      });
    }
    // 분량이 "As needed"인 프랩(튀긴 통마늘·루꼴라·베이컨 찹·그라나파다노 등)을 g으로 쓴 줄: 프랩 1g = 원재료 1g로 통과
    //  원재료는 prepCfg.raw, 없으면 분량 없이 적힌 첫 재료(튀긴 통마늘 → 보일드 갈릭 → 깐마늘). 양념(스테이크 시즈닝)은 무시
    function passThrough(p, grams, acc, depth, prepAcc, batchAcc, m) {
      const c = (db.prepCfg || {})[p.name] || {};
      if (!(grams > 0) || depth > 3 || c.split) return; // split(커팅비프)은 다른 레시피의 자투리라 원재료를 안 씀 (부족분은 shortOf로)
      const raw = c.raw;
      let t = raw ? { kind: "item", id: raw } : null;
      if (!t) for (const ing of p.ing) { if (parseQty(ing.w, ing.v)) continue; const r = resolveIng(ing.n); if (r && !r.skip && !(r.kind === "prep" && r.id === p.name)) { t = r; break; } }
      if (!t) return;
      if (t.kind === "item") { const it = items.find((i) => i.key === t.id); if (!it) return; const s = toStock({ g: grams }, it.pk); if (s != null) acc.set(it.key, (acc.get(it.key) || 0) + s); return; }
      const p2 = variantOf("prep", t.id, m) || prepByName.get(t.id); if (!p2) return;
      if (prepAcc) prepAcc.set(p2.name, (prepAcc.get(p2.name) || 0) + grams);
      const y2 = yieldOf(p2);
      if (y2) { if (batchAcc) batchAcc.set(p2.name, (batchAcc.get(p2.name) || 0) + grams / y2); expand(p2, grams / y2, acc, depth + 1, prepAcc, batchAcc, m); }
      else passThrough(p2, grams, acc, depth + 1, prepAcc, batchAcc, m);
    }
    function perMenu(recipe, m) {
      const mm = hasVariant(m) || (m && shareCfg.length) ? m : null, ck = recipe.name + (mm ? "|" + mm : "");
      if (perMenuCache.has(ck)) return perMenuCache.get(ck);
      const acc = new Map(), prepAcc = new Map(), batchAcc = new Map();
      const rc = variantOf("line", recipe.name, mm) || recipe;
      expand(rc, 1, acc, 0, prepAcc, batchAcc, mm);
      // 자투리를 내는 메뉴(prepCfg의 split.from = 크리스피 갈릭 스테이크&립): "채끝 컷 150g"은 채끝 270g 1개를 통째로 잘라 쓰고 남은 조각은 커팅비프로 감
      //  → 재고에서는 1개가 나감 (11/14 KM "270 채끝을 잘라서 나가, 짜투리가 남겠지"). 컷 재료만 1개 단위로 올림 (0.56 → 1)
      if (splitFrom.some((f) => recipe.name.startsWith(f))) (rc.ing || []).forEach((ing) => { if (!/컷|cut/i.test(ing.n)) return; const t = resolveIng(ing.n); if (t && t.kind === "item" && acc.get(t.id) > 0) acc.set(t.id, Math.ceil(acc.get(t.id) - 1e-9)); });
      const v = { acc, prepAcc, batchAcc }; perMenuCache.set(ck, v); return v;
    }
    // 레시피 자기 재료 중 품목만 (프랩 안의 프랩은 그 프랩 배치에서 셈): 1회(1X)당 재고단위
    const directRaw = (recipe) => {
      const m = new Map();
      recipe.ing.forEach((ing) => {
        let q = parseQty(ing.w, ing.v), t = resolveIng(ing.n);
        if (t && t.kind === "prep" && t.id === recipe.name && isPrepRec(recipe)) { const raw = ((db.prepCfg || {})[recipe.name] || {}).raw; t = raw ? { kind: "item", id: raw } : null; }
        if (!t || t.skip || !q || t.kind !== "item") return;
        const tbG = itemCfg[t.id] || {}; if (q.vol && tbG.tbG) q = { g: (q.ml / 15) * tbG.tbG };
        const it = items.find((i) => i.key === t.id); if (!it) return;
        const st = toStock(q, it.pk); if (st != null) m.set(it.key, (m.get(it.key) || 0) + st);
      });
      return m;
    };

    const asOfUsage = (d, it) => { let u = 0; (d.ledger.rows || []).forEach((r) => { const c = itemCfg[r.name]; const to = c && c.as ? items.find((i) => i.key === c.as) : ledgerItem(r); if (to === it && r.usage > 0) u += r.usage; }); return u; };
    // ---------- 옵션 비율 (db.shares) ----------
    // 메뉴별 매출에 안 나오는 선택(안맵게 → 버터라이스, 사이드 중 라이스·매쉬)을 그 달 수불현황으로 거꾸로 구함.
    //  레시피 재료에 share: id(inv: true면 나머지)를 달아 둠. 수불현황이 있는 달마다 따로 맞추고, 앞으로는 최근 3달 가중평균(3:2:1)
    const shareCfg = Array.isArray(db.shares) ? db.shares : [];
    const shareFit = new Map(); let shareOverride = null;
    const futureShare = (id) => {
      const fs = allMonths.filter((m) => shareFit.has(id + "|" + m)).filter((m) => { const n = Object.keys(db.forecast || {}).filter((d) => d.startsWith(m) && num(db.forecast[d].act) > 0).length; return !(n > 0 && n < 14); }).slice(-3);
      if (!fs.length) return null;
      let a = 0, w = 0; fs.forEach((m, i) => { const wi = i + 1 + (3 - fs.length); a += wi * shareFit.get(id + "|" + m); w += wi; });
      return a / w;
    };
    function shareOf(id, m) {
      if (shareOverride && id in shareOverride) return shareOverride[id];
      if (m && shareFit.has(id + "|" + m)) return shareFit.get(id + "|" + m);
      const f = futureShare(id); if (f != null) return f;
      const c = shareCfg.find((x) => x.id === id); return c && c.def != null ? c.def : 0.5;
    }
    // 달별 메뉴 판매 (11/13): 그 달 실제 Gross가 있는 날을 날짜별 메뉴 판매(menuDay, PC가 받음)가 모두 덮으면 날짜별을 더해서 씀.
    //  월 파일은 받은 날까지만이라(10월 파일 = 10/25에 받아 10/24까지, 11월 파일도 월초분) 한 달 Gross로 나누면 B가 낮게 잡혔고, 그만큼 로스 계수가 달마다 들쭉날쭉했음.
    //  되돌려 보기(10월까지로 배워 11월 76구간 채점): 사용 오차 28.1→27.6%, 과소 치우침 −3.7→−2.8%. 전체 268구간: WAPE 21.1→20.6%, 크게 모자람 29.1→28.7%, 적중 같음
    //  날짜별이 한 날이라도 비면 예전처럼 월 파일. 월 파일이 없는 달도 날짜별이 다 있으면 B가 생김
    const salesMemo = new Map();
    const salesOf = (m) => {
      if (salesMemo.has(m)) return salesMemo.get(m);
      const d = mget(m), f = db.forecast || {};
      let res = d.sales || null;
      // 그 달 실제 Gross가 있는 날 전부. 월 Gross(수불현황과 같이 올린 값)가 따로 있으면 그 합과 3% 안으로 맞을 때만 (메뉴와 Gross의 기간이 같아야 B가 맞음)
      const act = Object.keys(f).filter((x) => x.startsWith(m) && num(f[x].act) > 0), dg = num(d.gross), actSum = act.reduce((a, x) => a + num(f[x].act), 0);
      // 11/29: 매일 아침 PC가 Gross를 먼저 받고 메뉴 판매는 몇 분~몇 시간 뒤에 받음 → 그 사이 하루라도 메뉴가 비면 예전엔 월 파일(11/12 = 11/1~11 판매)로 되돌아가
      //  11/1~28 Gross로 나눠 레시피 사용(B)이 묽어졌음(116품목 중 72품목 −5% 넘게, 가운데 −9%). 이번 달(수불현황 없음)은 메뉴가 있는 날만으로 계산하고 Gross도 그날들만(gross)
      const withMenu = act.filter((x) => Array.isArray((db["menuDay." + x] || {}).rows)), part = !d.ledger && !(dg > 0) && withMenu.length >= 7 && withMenu.length >= act.length - 3 && withMenu.length < act.length;
      if (act.length && (part || (withMenu.length === act.length && !(dg > 0 && Math.abs(actSum / dg - 1) > 0.03)))) {
        const agg = new Map(), use = part ? withMenu : act;
        use.forEach((x) => dayRowsOf("menuDay." + x).forEach((r) => { const q = num(r.q); if (!(q > 0) || !r.m) return; const key = (r.c || "") + "\u0001" + r.m; agg.set(key, (agg.get(key) || 0) + q); }));
        res = { ...(d.sales || {}), rows: [...agg].map(([key, qty]) => { const [cat, menu] = key.split("\u0001"); return { cat, menu, qty }; }), daily: use.length, ...(part ? { gross: use.reduce((a, x) => a + num(f[x].act), 0), skip: act.filter((x) => !withMenu.includes(x)) } : {}) };
      }
      salesMemo.set(m, res); return res;
    };
    // 그 달 메뉴 판매로 한 품목의 레시피 사용량 (캐시 없이, 비율을 바꿔 가며 계산)
    const theoItem = (m, key) => {
      const sl = salesOf(m); if (!sl) return 0; const acc = new Map();
      sl.rows.forEach((s) => { if (COUPON.test(s.cat) && !mapCfg.menu[s.menu]) return; const r = resolveMenu(s.menu, s.cat); if (!r || r.skip) return; expand(variantOf("line", r.recipe.name, m) || r.recipe, s.qty * (r.mult || 1), acc, 0, null, null, m); });
      return acc.get(key) || 0;
    };
    shareCfg.forEach((c) => {
      const it = items.find((i) => i.key === c.item); if (!it) return;
      allMonths.forEach((m) => {
        const d = mget(m); if (!d.ledger || !salesOf(m)) return;
        const a = asOfUsage(d, it); if (!(a > 0)) return;
        shareOverride = { [c.id]: 0 }; const t0 = theoItem(m, it.key);
        shareOverride = { [c.id]: 1 }; const t1 = theoItem(m, it.key);
        shareOverride = null;
        if (Math.abs(t1 - t0) < 1e-6) return;
        shareFit.set(c.id + "|" + m, c.pick ? Math.max(0, (a - t0) / (t1 - t0)) : Math.min(1, Math.max(0, (a - t0) / (t1 - t0))));
      });
    });
    { /* 12/6 고르는 재료(pick)는 같은 pick끼리 합이 1이 되게: 각 드레싱이 레시피보다 더 쓴 양의 비율로 나눔. 한 달에 하나라도 못 맞추면 그 달은 버림(기본값 def) */
      const grp = new Map(); shareCfg.filter((c) => c.pick).forEach((c) => { const g = grp.get(c.pick) || []; g.push(c); grp.set(c.pick, g); });
      grp.forEach((cs) => allMonths.forEach((m) => { const vs = cs.map((c) => shareFit.get(c.id + "|" + m)); const sum = vs.reduce((x, v) => x + (v || 0), 0);
        if (vs.some((v) => v == null) || !(sum > 0)) { cs.forEach((c) => shareFit.delete(c.id + "|" + m)); return; }
        cs.forEach((c, i) => shareFit.set(c.id + "|" + m, vs[i] / sum)); }));
    }
    perMenuCache.clear();

    // 월별 A(실사), B(레시피) 사용량
    // 11/28 KM "삭제 식자재 및 메뉴 전체 삭제 · 계산 방식에서도 삭제": 삭제 메뉴 = menuSwap에서 이어받는 메뉴 없이(to 없음) 끝난 레시피(지금 19개 중 17개, 11/25부).
    //  B(달 비율)는 11/26부터 빼고 있었지만, A(지난 수불) · 최근 28영업일 날짜별 판매(rollB) · 최근 15일 실제(recentRate)에는 삭제 메뉴가 쓴 양이 그대로 남아 있었음 → 셋 다 뺌
    //  goneRec: 레시피 이름 → 삭제일. goneFrom: 품목 key → 그 품목을 쓰던 삭제 메뉴의 가장 늦은 삭제일. nowUse: 지금 파는 라인 레시피가 쓰는 품목
    const goneRec = new Map(); Object.entries(db.menuSwap || {}).forEach(([n, w]) => { if (w && !w.to && (!w.from || w.from <= TODAY)) goneRec.set(n, w.from || ""); });
    const goneFrom = new Map(), nowUse = new Set(), GONE_CAT_MAX = 2;
    line.forEach((r) => { const f = goneRec.get(r.name); let pm; try { pm = perMenu(r, f ? addDays(f, -1) : undefined); } catch (e) { return; } pm.acc.forEach((v, k) => { if (!(v > 0)) return; if (f != null) { if ((goneFrom.get(k) || "") <= f) goneFrom.set(k, f); } else nowUse.add(k); }); });
    const monthRows = allMonths.map((m) => {
      const d = mget(m);
      const gross = num(d.gross) || (salesOf(m) || {}).gross || grossFromForecast(m); // 메뉴가 빈 날을 뺀 이번 달은 그날들의 Gross만 (11/29)
      const actual = new Map();
      // itemCfg.as: 예전 코드의 사용량을 지금 품목으로 합침 (설도 200g → 부채살 220g, g 기준으로 환산)
      const asOf = (r) => { const c = itemCfg[r.name]; const to = c && c.as && items.find((i) => i.key === c.as); if (!to) return null; const gOf = (n) => { const m = /([\d.]+)\s*(kg|g)\b/i.exec(n); return m ? num(m[1]) * (m[2].toLowerCase() === "kg" ? 1000 : 1) : 0; }; const f = gOf(r.name) && (to.pk.g || gOf(to.name)) ? gOf(r.name) / (to.pk.g || gOf(to.name)) : 1; return { it: to, f }; };
      if (d.ledger) d.ledger.rows.forEach((r) => { const a = asOf(r); const it = a ? a.it : ledgerItem(r); if (it && r.usage > 0) actual.set(it.key, (actual.get(it.key) || 0) + r.usage * (a ? a.f : 1)); });
      let theo = null, prepUse = null, menuQty = 0, menuMapped = 0;
      const recQ = new Map(), extra = new Map(), keepRows = [], catAll = new Map(), catRem = new Map(); let theoKeep = null;
      const sl = salesOf(m);
      if (sl && line.length) {
        theo = new Map(); prepUse = new Map();
        sl.rows.forEach((s) => {
          if (COUPON.test(s.cat) && !mapCfg.menu[s.menu]) return; // 연결 안 한 쿠폰은 메뉴 수에도 안 셈
          menuQty += s.qty;
          const r = resolveMenu(s.menu, s.cat); if (!r || r.skip) return;
          menuMapped += s.qty;
          const pm = perMenu(r.recipe, m), q = s.qty * (r.mult || 1);
          pm.acc.forEach((v, k) => theo.set(k, (theo.get(k) || 0) + v * q));
          { const gone = goneRec.has(r.recipe.name), c = s.cat || ""; catAll.set(c, (catAll.get(c) || 0) + q); if (!gone) { catRem.set(c, (catRem.get(c) || 0) + q); keepRows.push({ pm, q, c }); } }
          pm.prepAcc.forEach((v, k) => prepUse.set(k, (prepUse.get(k) || 0) + v * q));
          const rq = recQ.get(r.recipe.name); recQ.set(r.recipe.name, { recipe: r.recipe, q: (rq ? rq.q : 0) + q });
        });
        // 커팅비프 부족분은 부채살로: prepCfg의 shortOf 품목 사용량을 레시피 계산(B)에 더함
        Object.values(db.prepCfg || {}).forEach((c) => {
          const sp = c.shortOf && ((db.prepCfg || {})[c.shortOf] || {}).split; const it = sp && items.find((i) => i.key === c.item);
          if (!it) return;
          const n = sl.rows.reduce((a, r) => { const x = resolveMenu(r.menu, r.cat); return a + (x && x.recipe && x.recipe.name.startsWith(sp.from) ? r.qty * (x.mult || 1) : 0); }, 0);
          const need = (prepUse.get(c.shortOf) || 0) + (prepUse.get(c.shortOf + "|ea") || 0) * (sp.portion || 110);
          const halves = Math.max(0, need - n * sp.g) / (sp.portion || 110);
          if (halves) { theo.set(it.key, (theo.get(it.key) || 0) + halves / (c.per || 2)); extra.set(it.key, (extra.get(it.key) || 0) + halves / (c.per || 2)); }
        });
        // 11/28 삭제 메뉴를 뺀 레시피 사용: 삭제 메뉴 손님은 같은 중분류의 남은 메뉴로 간다고 봄(판매 수 비율대로, 최대 2배). 중분류가 통째로 없어졌으면 그 몫은 사라짐
        if (goneRec.size) { theoKeep = new Map(); keepRows.forEach(({ pm, q, c }) => { const sc = Math.min(GONE_CAT_MAX, (catAll.get(c) || 0) / (catRem.get(c) || 1)); pm.acc.forEach((v, k) => theoKeep.set(k, (theoKeep.get(k) || 0) + v * q * sc)); }); extra.forEach((v, k) => theoKeep.set(k, (theoKeep.get(k) || 0) + v)); }
      }
      return { m, gross, days: daysInMonth(m), actual: d.ledger ? actual : null, theo, theoKeep, prepUse, menuQty, menuMapped, recQ, extra };
    });
    // 영업일이 14일 안 되는 달(개점한 8월 4일치)은 첫 재고를 채운 양이 섞여서 사용량·로스 계산에서 뺌 (지금 진행 중인 달은 씀). 채점에는 그대로 씀
    const lastM = monthRows.length ? monthRows[monthRows.length - 1].m : "";
    const openDays = (m) => Object.keys(db.forecast || {}).filter((d) => d.startsWith(m) && num(db.forecast[d].act) > 0).length;
    const full = (r) => r.m === lastM || !(openDays(r.m) > 0 && openDays(r.m) < 14);
    const withAAll = monthRows.filter((r) => r.actual && r.gross > 0);
    const withA = withAAll.filter(full);
    const withB = monthRows.filter((r) => r.theo && r.gross > 0 && full(r));
    // 로스 계수 = 실제 ÷ 레시피의 중앙값 (짝수 개면 가운데 둘 평균). before를 주면 그 달 전까지만 (채점할 때 그 달 실제를 미리 보지 않게)
    const lossOf = (key, before) => {
      const rs = withB.filter((r) => !before || r.m < before).map((r) => { const t = r.theo.get(key), a = r.actual && r.actual.get(key); return t && a ? a / t : null; }).filter((x) => x && x > 1 / 3 && x < 3).sort((x, y) => x - y);
      if (!rs.length) return 1;
      const h = rs.length >> 1; return rs.length % 2 ? rs[h] : (rs[h - 1] + rs[h]) / 2;
    };
    // B를 최근 3개월 메뉴 판매로 (3:2:1). 최근 달에 팔린 메뉴만, 그 메뉴가 팔린 달끼리 평균 → 10월에 새로 생긴 메뉴는 10월만, 라자냐처럼 계속 판 메뉴는 8·9월도 반영
    // blend.theo / blend.prep: Gross 100만원당 사용량
    const blend = { theo: new Map(), prep: new Map(), batchX: new Map(), recipeRate: [] };
    if (withB.length) {
      const recent = withB.slice(-3), wOf = (i) => i + 1 + (3 - recent.length);
      const add = (map, k, v) => map.set(k, (map.get(k) || 0) + v);
      // 11/28 달 중간에 새로 나온 메뉴: 그달 판매 파일에 며칠치만 들어 있어 달 전체 Gross로 나누면 묽어짐
      //  (11/25에 시작한 새 메뉴가 11월 1~25일 Gross로 나뉘어 담백한델리소시지·파마산블렌드가 실제의 3% 안팎으로 잡힘)
      //  → 지난달까지 판매 파일에 없고, 날짜별 판매에서 처음 팔린 날이 그달 첫 자료보다 3일 넘게 뒤이며 최근 28일 안이면 여기서 빼고 아래 '신메뉴 초기 판매'(처음 팔린 날부터의 Gross로 나눔)로 계산
      const freshRec = new Set();
      { const lastRow = recent[recent.length - 1], firstSold = new Map(); let d00 = "";
        Object.keys(db).filter((k) => /^menuDay\.\d{4}-\d\d-\d\d$/.test(k) && k.slice(8, 15) === lastRow.m && k.slice(8) < TODAY).sort().forEach((k) => { const d = k.slice(8); if (!d00) d00 = d; dayRowsOf(k).forEach((r) => { if (!(num(r.q) > 0)) return; const x = resolveMenu(r.m, r.c); if (x && !x.skip && x.recipe && !firstSold.has(x.recipe.name)) firstSold.set(x.recipe.name, d); }); });
        if (d00) lastRow.recQ.forEach((v, name) => { const d0 = firstSold.get(name); if (!d0 || d0 <= addDays(d00, 3) || d0 < addDays(TODAY, -28)) return; if (monthRows.some((r) => r.m < lastRow.m && r.recQ && r.recQ.has(name))) return; freshRec.add(name); }); }
      blend.fresh = [...freshRec];
      recent[recent.length - 1].recQ.forEach(({ recipe }, name) => {
        if (freshRec.has(name)) return;
        let wq = 0, wg = 0;
        recent.forEach((r, i) => { const x = r.recQ.get(name); if (x) { wq += wOf(i) * x.q; wg += wOf(i) * r.gross / 1e6; } });
        if (!wg) return;
        const pm = perMenu(recipe), rate = wq / wg;
        pm.acc.forEach((v, k) => add(blend.theo, k, v * rate));
        pm.prepAcc.forEach((v, k) => add(blend.prep, k, v * rate));
        pm.batchAcc.forEach((v, k) => add(blend.batchX, k, v * rate)); // 프랩별 Gross 100만원당 X
        blend.recipeRate.push({ recipe, rate });
      });
      // 커팅비프 부족분(부채살)은 달 단위라 달별 Gross 비율로
      const wsum = recent.reduce((a, r, i) => a + wOf(i) * r.gross / 1e6, 0);
      recent.forEach((r, i) => r.extra.forEach((v, k) => add(blend.theo, k, wOf(i) * v / wsum)));
    }

    // 메뉴 교체 (11/4 KM): 단종된 메뉴의 판매는 그 자리를 이어받은 메뉴로 옮김. db.menuSwap = { 옛 레시피: { to: 새 레시피(없으면 단종만), from: "YYYY-MM-DD" } }
    //  예: 프로슈토 반반 피자 2종 → 스모키 치폴레 반반 피자 2종 (11/3부터). 신메뉴 판매 자료가 쌓이기 전까지 옛 메뉴 판매량을 그대로 이어받음.
    //  그 달 메뉴별 매출현황이 들어오면 옛 메뉴는 지난달 판매에 없으니 저절로 빠짐
    blend.swaps = []; blend.theo0 = new Map(blend.theo); // theo0: 메뉴 교체·신메뉴 반영 전 (지난달 판매 그대로) → 품목마다 얼마나 바뀌었는지 (newShare)
    Object.entries(db.menuSwap || {}).forEach(([oldN, s]) => {
      if (!s || (s.from && s.from > TODAY)) return;
      const x = blend.recipeRate.find((y) => !y.launch && !y.swap && y.recipe.name === oldN); if (!x || !(x.rate > 0)) return;
      const to = s.to ? line.find((r) => r.name === s.to) : null;
      const move = (recipe, r) => { const pm = perMenu(recipe); const add = (map, k, v) => map.set(k, (map.get(k) || 0) + v); pm.acc.forEach((v, k) => add(blend.theo, k, v * r)); pm.prepAcc.forEach((v, k) => add(blend.prep, k, v * r)); pm.batchAcc.forEach((v, k) => add(blend.batchX, k, v * r)); };
      // 11/13: 새 메뉴가 출시일(from) 뒤 제 판매가 7일 넘게 쌓였으면 옛 메뉴 몫은 넘기지 않고 지우기만 함.
      //  날짜별 판매로 새 메뉴의 제 판매가 이미 B에 있는데 옛 몫까지 더해 스모키 치폴레 반반 피자 2종이 1.8~2.1배로 잡혔음(꿀 +127%, 깐쪽파 +24% 과다).
      //  이때 새 메뉴 판매율은 출시일 뒤 Gross로만 나눔(그 전 날은 팔 수 없었음). 최근 달에만 팔린 새 메뉴일 때만
      const own = to && blend.recipeRate.find((y) => !y.launch && !y.swap && y.recipe.name === to.name && y.rate > 0);
      const lastB2 = withB[withB.length - 1];
      if (own && s.from && lastB2) {
        const f2 = db.forecast || {}, since = Object.keys(f2).filter((x) => x.startsWith(lastB2.m) && x >= s.from && x < TODAY && num(f2[x].act) > 0);
        const onlyLast = withB.slice(-3).filter((r) => r.recQ.has(to.name)).length === 1 && lastB2.recQ.has(to.name);
        if (since.length >= 7) {
          const gSince = since.reduce((a, x) => a + num(f2[x].act), 0);
          if (onlyLast && gSince > 0 && lastB2.gross > gSince) { const k = lastB2.gross / gSince; move(to, own.rate * (k - 1)); own.rate *= k; }
          move(x.recipe, -x.rate);
          blend.swaps.push({ from: oldN, to: to.name, rate: 0, own: true });
          x.rate = 0;
          return;
        }
      }
      move(x.recipe, -x.rate);
      if (to) { move(to, x.rate); blend.recipeRate.push({ recipe: to, rate: x.rate, swap: oldN }); }
      blend.swaps.push({ from: oldN, to: to ? to.name : null, rate: x.rate });
      x.rate = 0;
    });

    // 신메뉴 초기 판매 (11/4 KM): 지금 레시피에 있는데 최근 달 메뉴별 매출현황에 없어서 위 B에 안 잡힌 메뉴(출시 직후)는
    //  날짜별 메뉴 판매로 Gross 100만원당 판매를 구해 B에 더함. 날짜별 판매 = menuDay(PC가 불러옴), 없으면 menuDayPart(KM이 올린 엑셀에서 그날 판매가 확실한 줄만).
    //  첫 판매일부터 어제까지, 판매 기록이 있는 날의 Gross(실제, 없으면 보정한 Forecast)로 나눔. 그 달 메뉴별 매출현황이 들어오면 위 3:2:1이 대신함
    blend.launch = [];
    (() => {
      const have = new Set(blend.recipeRate.map((x) => x.recipe.name)), from = addDays(TODAY, -28), days = new Map();
      Object.keys(db).forEach((k) => {
        const m = /^menuDay(Part)?\.(\d{4}-\d\d-\d\d)$/.exec(k);
        if (!m || m[2] < from || m[2] >= TODAY || !Array.isArray((db[k] || {}).rows)) return;
        if (m[1] && days.has(m[2]) && !days.get(m[2]).part) return; // PC가 받은 그날 전체 판매가 있으면 그걸 씀
        days.set(m[2], { rows: dayRowsOf(k), part: !!m[1] });
      });
      const q = new Map(); // 레시피 이름 → { recipe, q, d0 첫 판매일 }
      [...days.keys()].sort().forEach((d) => days.get(d).rows.forEach((r) => {
        if (!(num(r.q) > 0) || (COUPON.test(r.c) && !mapCfg.menu[r.m])) return;
        const x = resolveMenu(r.m, r.c); if (!x || x.skip || !x.recipe || have.has(x.recipe.name)) return; { const sw = (db.menuSwap || {})[x.recipe.name]; if (sw && sw.from && sw.from <= TODAY) return; } // 11/26: 단종된 메뉴(menuSwap)는 신메뉴 초기 판매로 다시 더하지 않음
        const e = q.get(x.recipe.name) || { recipe: x.recipe, q: 0, d0: d, cat: r.c }; e.q += num(r.q) * (x.mult || 1); q.set(x.recipe.name, e);
      }));
      const add = (map, k, v) => map.set(k, (map.get(k) || 0) + v);
      // 기존 메뉴의 중분류 (지난달 메뉴별 매출현황): 신메뉴는 같은 중분류 손님을 나눠 가지므로 그만큼 기존 메뉴를 줄임 (파스타 하나 늘었다고 파스타 손님이 늘진 않음)
      const lastB = withB[withB.length - 1], catOf = new Map();
      if (lastB) (salesOf(lastB.m) || { rows: [] }).rows.forEach((s) => { const x = resolveMenu(s.menu, s.cat); if (x && x.recipe && !catOf.has(x.recipe.name)) catOf.set(x.recipe.name, s.cat); });
      const newByCat = new Map(), nowLine = new Set(((mget(TODAY.slice(0, 7)).line || {}).recipes || []).map((r) => r.name));
      const grossOn = (d) => { const f = (db.forecast || {})[d] || {}; return num(f.act) > 0 ? num(f.act) : num(f.fc) > 0 ? fcAdj(d) : 0; };
      q.forEach((e) => {
        // 일부만 올린 날(menuDayPart)은 그 파일에 있는 메뉴만 그날 Gross를 셈 (없는 메뉴는 그날 판매를 모름)
        const inDay = (x) => x.rows.some((r) => { const y = resolveMenu(r.m, r.c); return y && y.recipe && y.recipe.name === e.recipe.name; });
        let g = 0; for (let d = e.d0; d < TODAY; d = addDays(d, 1)) { const x = days.get(d); if (x && (!x.part || inDay(x))) g += grossOn(d); }
        if (!(g > 0)) return;
        if (!nowLine.has(e.recipe.name) && e.q < 3) return; // 이번 달 신메뉴가 아니면 3개 넘게 팔렸을 때만 (한두 개는 우연)
        const pm = perMenu(e.recipe), rate = e.q / (g / 1e6);
        pm.acc.forEach((v, k) => add(blend.theo, k, v * rate));
        pm.prepAcc.forEach((v, k) => add(blend.prep, k, v * rate));
        pm.batchAcc.forEach((v, k) => add(blend.batchX, k, v * rate));
        blend.recipeRate.push({ recipe: e.recipe, rate, launch: true });
        blend.launch.push({ name: e.recipe.name, q: e.q, d0: e.d0, gross: g, rate, cat: e.cat });
        if (e.cat && nowLine.has(e.recipe.name)) newByCat.set(e.cat, (newByCat.get(e.cat) || 0) + rate); // 이번 달 레시피로 새로 나온 메뉴만 (브런치처럼 지난달 파일 뒤에 생긴 메뉴는 그대로 더함)
      });
      newByCat.forEach((L, cat) => {
        const olds = blend.recipeRate.filter((x) => !x.launch && catOf.get(x.recipe.name) === cat), E = olds.reduce((a, x) => a + x.rate, 0);
        if (!(E > 0)) return;
        const cut = 1 - Math.max(0.5, (E - L) / E); // 기존 메뉴를 최대 절반까지만 줄임
        olds.forEach((x) => {
          const pm = perMenu(x.recipe), d = -x.rate * cut;
          pm.acc.forEach((v, k) => add(blend.theo, k, v * d));
          pm.prepAcc.forEach((v, k) => add(blend.prep, k, v * d));
          pm.batchAcc.forEach((v, k) => add(blend.batchX, k, v * d));
          x.rate += d;
        });
        blend.launch.filter((l) => l.cat === cat).forEach((l) => { l.catCut = cut; });
      });
    })();

    // 가족 행사 웰컴 샐러드 (위 FAM_RE): 메뉴 판매가 있는 날 전부로 (행사가 드물어 28일로는 모자람)
    //  평소 = 가족 행사가 아닌 날의 웰컴 쿠폰 메뉴 수 ÷ Gross (주말·평일 따로). 넘침 = 가족 행사일 (실제 − 평소 × 그날 Gross) 합 ÷ 그날들 Gross
    //  앞으로의 가족 행사일에 더할 양 delta = 넘침 × n/(n+1) (n = 가족 행사일 수, 한 번 본 것은 덜 믿음). 1개 = 지금 레시피(웰컴 쿠폰 메뉴, 메뉴 판매가 있는 마지막 28일 판매로 가중)
    //  지난 가족 행사일의 넘침은 평소 비율(rollOf·주말 배수)에서 뺌 (keep). 실제 사용량(menuUseOn)은 그대로
    const famX = (() => {
      const fc = db.forecast || {}, out = { delta: 0, raw: 0, n: 0, base: {}, per: new Map(), prep: new Map(), keep: new Map(), days: [] };
      const mk = Object.keys(db).filter((k) => /^menuDay\.\d{4}-\d\d-\d\d$/.test(k) && k.slice(8) < TODAY && Array.isArray((db[k] || {}).rows)).sort();
      const acc = { we: [0, 0, 0], wd: [0, 0, 0] }, fam = [], from28 = mk.length ? addDays(mk[mk.length - 1].slice(8), -27) : TODAY; let nq = 0; /* acc: [웰컴 수, Gross, 날 수] · 1개 레시피는 메뉴 판매가 있는 마지막 28일로 */
      mk.forEach((k) => {
        const d = k.slice(8), G = num((fc[d] || {}).act); if (!(G > 0)) return;
        let W = 0;
        dayRowsOf(k).forEach((r) => {
          if (!WELCOME_RE.test(r.m || "")) return;
          if (COUPON.test(r.c || "") && !(mapCfg.menu || {})[r.m]) return;
          const z = resolveMenu(r.m, r.c); if (!z || z.skip || !z.recipe) return;
          const q = num(r.q) * (z.mult || 1); W += q;
          if (d >= from28) { const pm = perMenu(z.recipe); nq += q; pm.acc.forEach((v, kk) => { if (v) out.per.set(kk, (out.per.get(kk) || 0) + q * v); }); pm.prepAcc.forEach((v, kk) => { if (v) out.prep.set(kk, (out.prep.get(kk) || 0) + q * v); }); }
        });
        const t = isWE(d) ? "we" : "wd";
        if (famDay(d)) fam.push({ d, G, W, t }); else { acc[t][0] += W; acc[t][1] += G; acc[t][2]++; }
      });
      if (nq > 0) { out.per.forEach((v, k) => out.per.set(k, v / nq)); out.prep.forEach((v, k) => out.prep.set(k, v / nq)); } else { out.per.clear(); out.prep.clear(); }
      ["we", "wd"].forEach((t) => { out.base[t] = acc[t][2] >= 4 && acc[t][1] > 0 ? acc[t][0] / acc[t][1] : null; });
      let ex = 0, gf = 0;
      fam.forEach((f) => {
        const b = out.base[f.t]; if (b == null) return;
        const e = f.G * b; ex += f.W - e; gf += f.G; out.n++;
        if (f.W > e && f.W > 0) out.keep.set(f.d, e / f.W);
        out.days.push({ d: f.d, W: f.W, exp: Math.round(e * 10) / 10 });
      });
      out.raw = gf > 0 ? ex / (gf / 1e6) : 0;
      out.delta = out.per.size && out.raw > 0 ? out.raw * out.n / (out.n + 1) : 0;
      return out;
    })();
    const cpX = (() => { /* 쿠폰 막히는 날 품목별 사용량 변화 ÷ Gross(100만원), 메뉴 판매가 있는 마지막 28일.
       Gross 는 할인 전 값이라 막힌 쿠폰 손님 몫은 같은 Gross 안에서 일반 메뉴로 옮겨 감(비중 바꿈): 품목 몫 = (전체 − 막힌 쿠폰) ÷ (1 − 막힌 비중) − 전체.
       가족 행사 메뉴(패밀리·FREE·0원 데이)는 famX 가 따로 맡고 그날 행사도 없어서 뺌 */
      const fc = db.forecast || {}, per = new Map(), all = new Map(); let G = 0, Q = 0, Qc = 0;
      const mk = Object.keys(db).filter((k) => /^menuDay\.\d{4}-\d\d-\d\d$/.test(k) && k.slice(8) < TODAY && Array.isArray((db[k] || {}).rows)).sort();
      if (!mk.length || !Object.keys(COUPON_OFF).some((d) => d >= TODAY)) return per;
      const from28 = addDays(mk[mk.length - 1].slice(8), -27);
      mk.forEach((k) => {
        const d = k.slice(8), g = num((fc[d] || {}).act); if (d < from28 || !(g > 0)) return; G += g;
        dayRowsOf(k).forEach((r) => {
          const cm = (r.c || "") + " " + (r.m || "");
          if (CP_FAM.test(cm)) return;
          if (COUPON.test(r.c || "") && !(mapCfg.menu || {})[r.m]) return;
          const z = resolveMenu(r.m, r.c); if (!z || z.skip || !z.recipe) return;
          const q = num(r.q) * (z.mult || 1); if (!(q > 0)) return;
          const off = CP_ROW.test(r.c || "") && !CP_OK.test(cm); Q += q; if (off) Qc += q;
          perMenu(z.recipe).acc.forEach((v, kk) => { if (!v) return; all.set(kk, (all.get(kk) || 0) + q * v); if (off) per.set(kk, (per.get(kk) || 0) + q * v); });
        });
      });
      const c = Q > 0 ? Qc / Q : 0;
      if (!(G > 0) || !(c > 0) || c > 0.6) return new Map();
      const out = new Map();
      all.forEach((u, kk) => out.set(kk, ((u - (per.get(kk) || 0)) / (1 - c) - u) / (G / 1e6)));
      return out;
    })();
    const famKeep = (d, r) => (WELCOME_RE.test(r.m || "") && famX.keep.get(d)) || 1;

    // 주말 배수 (날짜별 메뉴 판매로): MIS에서 불러온 menuDay.날짜(최근 4주) → 레시피마다 주말·평일 Gross 100만원당 판매
    //  → 품목마다 (주말 100만원당 사용) ÷ (평일 100만원당 사용). 플래터·브런치처럼 주말에 몰리는 메뉴의 재료가 다 같이 올라감
    //  주말 2일·평일 3일 이상 있을 때만. 날이 적으면 1 쪽으로 당김 (주말 일수 n ÷ (n+2)), 0.8~2.0
    // 12/2 KM 공지: "가성비 메뉴 13종은 12/5부터 평일 오후 4시까지만 · 주말/공휴일 런치 = 클래식 런치 12종 + 크리미 갈릭 까르보나라 + 스모키 로제 파스타 with 치킨&슈림프"
    //  → 앞으로의 사용량을 배우는 곳(주말 배수 weMenu · 28영업일 B rollOf)에서만, 지난 주말·공휴일의 가성비 판매(분류 '가성비 매장')를 그날 런치 손님이 클래식 런치로 옮긴 것으로 봄.
    //  옮길 곳 = 런치 분류(Lunch>Pasta·Steak·Rice&Risotto·Ribs·Salad) 메뉴의 최근 28일 주말 판매 비율 + 새로 넣은 파스타 2종(클래식 메뉴 평균만큼). 지난 날 실제 사용량(menuUseOn)은 그대로
    const LUNCH_RULES = [{ from: "2026-12-05", off: /가성비/, to: /^Lunch>(Pasta|Steak|Rice&Risotto|Ribs|Salad)$/, add: [["Lunch>Pasta", "크리미 갈릭 까르보나라(스파게티)"], ["Lunch>Pasta", "스모키 로제 파스타 with 치킨&슈림프"]] }].filter((x) => TODAY >= addDays(x.from, -14));
    const lunchW = LUNCH_RULES.map((rule) => {
      const w = new Map(), from = addDays(TODAY, -28);
      Object.keys(db).filter((k) => /^menuDay\.\d{4}-\d\d-\d\d$/.test(k) && k.slice(8) >= from && k.slice(8) < TODAY && isWE(k.slice(8))).forEach((k) => dayRowsOf(k).forEach((r) => { if (rule.to.test(r.c || "") && num(r.q) > 0) { const kk = r.c + "\u0001" + r.m; w.set(kk, (w.get(kk) || 0) + num(r.q)); } }));
      const avg = w.size ? [...w.values()].reduce((a, b) => a + b, 0) / w.size : 1;
      rule.add.forEach(([c, m]) => { const kk = c + "\u0001" + m; w.set(kk, (w.get(kk) || 0) + avg); });
      const tot = [...w.values()].reduce((a, b) => a + b, 0);
      return { rule, w: [...w].map(([kk, v]) => { const [c, m] = kk.split("\u0001"); return { c, m, f: v / tot }; }) };
    });
    const fcRowsMemo = new Map();
    const fcRows = (d) => { // 앞으로의 사용량용 그날 메뉴 판매 (위 규칙을 적용한 것)
      const k = "menuDay." + d; if (!lunchW.length || !isWE(d)) return dayRowsOf(k);
      if (fcRowsMemo.has(d)) return fcRowsMemo.get(d);
      let rows = dayRowsOf(k);
      lunchW.forEach(({ rule, w }) => { const off = rows.filter((r) => rule.off.test(r.c || "")), q = off.reduce((a, r) => a + num(r.q), 0); if (!(q > 0)) return; rows = rows.filter((r) => !rule.off.test(r.c || "")).concat(w.map((x) => ({ c: x.c, m: x.m, q: q * x.f, moved: 1 }))); });
      fcRowsMemo.set(d, rows); return rows;
    };
    const weMenu = new Map();
    (() => {
      const fc = db.forecast || {}, from = addDays(TODAY, -28);
      const ds = Object.keys(db).filter((k) => k.startsWith("menuDay.")).map((k) => k.slice(8)).filter((d) => d >= from && d < TODAY && num((fc[d] || {}).act) > 0 && Array.isArray((db["menuDay." + d] || {}).rows));
      const W = ds.filter(isWE), D = ds.filter((d) => !isWE(d));
      if (W.length < 2 || D.length < 3) return;
      const g = (xs) => xs.reduce((a, d) => a + num(fc[d].act), 0) / 1e6, gW = g(W), gD = g(D);
      const q = new Map(); // 레시피 이름 → { recipe, w, d }
      ds.forEach((d) => fcRows(d).forEach((r) => {
        if (COUPON.test(r.c) && !mapCfg.menu[r.m]) return;
        const x = resolveMenu(r.m, r.c); if (!x || x.skip || !x.recipe) return;
        const e = q.get(x.recipe.name) || { recipe: x.recipe, w: 0, d: 0 }; e[isWE(d) ? "w" : "d"] += num(r.q) * (x.mult || 1) * famKeep(d, r); q.set(x.recipe.name, e);
      }));
      const uW = new Map(), uD = new Map(), nD = new Map(), add = (m, k, v) => m.set(k, (m.get(k) || 0) + v); /* nD: 품목이 든 메뉴의 평일 판매 수 */
      // 커팅비프(부채살 반쪽)처럼 프랩 부족분을 품목으로 채우는 경우: 그 프랩 사용량을 그 품목 몫으로 (prepCfg.shortOf)
      const shortTo = Object.values(db.prepCfg || {}).filter((c) => c.shortOf && c.item).map((c) => ({ prep: c.shortOf, item: c.item, per: (((db.prepCfg || {})[c.shortOf] || {}).split || {}).portion || 110 }));
      q.forEach(({ recipe, w, d }) => {
        const pm = perMenu(recipe);
        pm.acc.forEach((v, k) => { add(uW, k, v * w / gW); add(uD, k, v * d / gD); if (v > 0) add(nD, k, d); });
        shortTo.forEach((t) => { const v = (pm.prepAcc.get(t.prep) || 0) / t.per + (pm.prepAcc.get(t.prep + "|ea") || 0); if (v) { add(uW, t.item, v * w / gW); add(uD, t.item, v * d / gD); } });
      });
      const n = W.length, wt = n / (n + 2), sh = gW / (gW + gD); // sh: 주말 매출 몫
      // 12/11 KM "계란이 왜 86위험이야? 주말에 안쓰자나": 계란 메뉴(에그 김치볶음밥·갈릭키 스테이크 라이스·스테이크 브런치 플레이트)는 가성비라 12/5부터 평일 16시까지만.
      //  예전엔 주말 사용 0인 품목을 여기서 빼서 재고로 배운 배수(0.9 이상)로 떨어짐 → 주말 매출만큼 쓴다고 보고 토 디너 86.
      //  주말 0 · 평일 메뉴가 주말에도 같은 비율이면 주말에 3개 이상 팔렸을 품목(우연히 0일 확률 5% 아래)은 주말 배수 0(한 달 합은 평일로)
      const WE_ZERO_N = 3;
      uW.forEach((w, k) => {
        const d = uD.get(k) || 0; if (!(d > 0)) return;
        if (!(w > 0)) { if ((nD.get(k) || 0) * gW / gD >= WE_ZERO_N && sh < 1) weMenu.set(k, { we: 0, wd: 1 / (1 - sh), zero: 1 }); return; }
        const r = Math.min(2, Math.max(0.6, 1 + (w / d - 1) * wt)), base = sh * r + (1 - sh); // r = 주말÷평일
        weMenu.set(k, { we: r / base, wd: 1 / base });
      });
      weMenu.days = { we: W.length, wd: D.length };
    })();

    // B 비율의 반: 최근 28영업일 날짜별 메뉴 판매 × 레시피 ÷ 그 날들 Gross (11/14 KM "월별 메뉴 / 월별 그로스보다 데일리로 나누면 더 정확?")
    //  되돌려 보기(10/1~11/13, 날짜마다 그날 전 자료만, 실제 Gross를 안다고 놓고 레시피 사용량만): 앞으로 3일 오차 월별 23.0% → 반반 21.2%, 7일 19.8% → 17.8% (68품목 중 55개 나아짐).
    //  최근 28일만 쓰면 평균은 비슷(21.2% · 17.7%)하지만 나아지는 품목이 49개로 적어 반반. 커팅비프 부족분(부채살)도 28일을 묶어서
    const TREND_W = 0.5; // 추세(28일) 반영 몫: A의 반은 지난 수불 그대로, 반은 최근 메뉴 추세로 고친 값 (아래 it.trendA)
    const rollOf = (skipGone, dayOk, minDays, late) => {
      const fc = db.forecast || {};
      const ds = Object.keys(db).filter((k) => /^menuDay\.\d{4}-\d\d-\d\d$/.test(k) && k.slice(8) < TODAY && Array.isArray((db[k] || {}).rows) && num((fc[k.slice(8)] || {}).act) > 0).map((k) => k.slice(8)).sort().slice(-28).filter((d) => !dayOk || dayOk(d));
      if (ds.length < (minDays == null ? 14 : minDays)) return null;
      const u = new Map(), need = new Map(), sup = new Map(), cuts = cutCfgs(), add = (mp, k, v) => mp.set(k, (mp.get(k) || 0) + v);
      let G = 0;
      const gAll = ds.reduce((a, d) => a + num(fc[d].act), 0), lateMul = (n) => { const d0 = late && late.get(n); if (!d0) return 1; const g = ds.reduce((a, d) => a + (d >= d0 ? num(fc[d].act) : 0), 0); return g > 0 ? gAll / g : 1; }; /* 11/29: 늦게 나온 새 메뉴(late: 이름 → 첫 판매일)는 나온 날부터의 Gross로 나눈 것과 같게 */
      ds.forEach((d) => {
        G += num(fc[d].act);
        const rows = [], cAll = new Map(), cRem = new Map();
        fcRows(d).forEach((r) => {
          if (COUPON.test(r.c || "") && !(mapCfg.menu || {})[r.m]) return;
          const z = resolveMenu(r.m, r.c); if (!z || z.skip || !z.recipe) return;
          const q = num(r.q) * (z.mult || 1) * (late ? lateMul(z.recipe.name) : 1) * famKeep(d, r), gone = skipGone && goneRec.has(z.recipe.name), c = r.c || "";
          cAll.set(c, (cAll.get(c) || 0) + q); if (gone) return; /* 11/28: 삭제 메뉴가 팔리던 날의 판매는 앞으로의 사용량이 아님 */
          cRem.set(c, (cRem.get(c) || 0) + q); rows.push({ z, q, c });
        });
        rows.forEach(({ z, q: q0, c }) => {
          const q = q0 * (skipGone ? Math.min(GONE_CAT_MAX, (cAll.get(c) || 0) / (cRem.get(c) || 1)) : 1), pm = perMenu(z.recipe, d); // 11/25: 그날 레시피 (until 변형) · 11/28: 그날 같은 분류의 삭제 메뉴 손님을 이어받음
          pm.acc.forEach((v, k) => { if (v) add(u, k, q * v); });
          cuts.forEach((c) => { const n = (pm.prepAcc.get(c.prep) || 0) + (pm.prepAcc.get(c.prep + "|ea") || 0) * c.portion; if (n) add(need, c.item, q * n); if (z.recipe.name.startsWith(c.from)) add(sup, c.item, q * c.g); });
        });
      });
      cuts.forEach((c) => { const h = Math.max(0, (need.get(c.item) || 0) - (sup.get(c.item) || 0)) / c.portion / c.per; if (h) add(u, c.item, h); });
      const out = new Map(); u.forEach((v, k) => out.set(k, v / (G / 1e6))); out.days = ds.length; out.g = G; return out;
    };
    const rollBFull = rollOf(false), rollB = goneRec.size ? rollOf(true) : rollBFull; /* rollBFull = 삭제 메뉴 판매까지 넣은 예전 값 (A·B 중 무엇을 쓸지 판정 + 위쪽 한도) */
    if (rollB && rollBFull && rollB !== rollBFull) rollB.forEach((v, k) => { const f = rollBFull.get(k); if (f != null && v > f) rollB.set(k, f); }); /* 삭제 때문에 늘어나는 품목은 만들지 않음(새 메뉴도 그 손님을 나눠 가짐) */
    // 11/29 KM "25일 이전 메뉴 판매량을 100만원당 몇 개, 이후는 몇 개 하면 크게 다를 거야 → 그거에 따라 예상 재고·사용량 계산이 달라져야지"
    //  메뉴가 바뀐 날(changeDay = 삭제 메뉴의 삭제일 중 가장 늦은 날, 28일 안) 뒤 판매가 지금 메뉴 그대로의 100만원당 사용량. 11/16~24 ↔ 11/25~28 음식 100만원당 평일 47.1 → 53.7개 · 주말 43.9 → 53.3개, 플래터 ×2 · 넘침 레드 ×1.6~2.4
    //  평일·주말을 따로, 매출을 증거의 무게로: 값 = (그 요일 종류의 바뀐 뒤 매출 × 바뀐 뒤 값 + POST_RHO × 다른 요일 종류의 바뀐 뒤 매출 × 그 값 + POST_K × 바뀌기 전 값) ÷ 무게 합.
    //  바뀌기 전 값 = 삭제 메뉴 몫을 같은 분류로 돌린 것. 다른 요일 종류를 반(POST_RHO)만 빌리는 까닭: 주말에 아직 안 팔아 본 새 메뉴를 주말 0으로 보지 않게
    //  (11/29 되돌려 보기: 11/28 토 아침에는 바뀐 뒤 주말 판매가 없어 새 메뉴 품목 — 김치볶음밥 실제 0.488 ↔ 0.059, 계란 0.045 ↔ 0.014 — 을 크게 낮게 봄)
    //  두 요일 종류는 28일 매출의 주말 몫(sh)으로 합침 → 품목별 주말·평일 배수(weMenu)의 기준과 같음. 이 값(rollPost)이 있으면 레시피 사용(B)과 추세(τ)는 이것으로
    const POST_K = 5e6, POST_RHO = 0.5, changeDay = [...goneRec.values()].filter((d) => d && d <= TODAY && d > addDays(TODAY, -28)).sort().pop() || "";
    const rollPost = (() => {
      if (!changeDay || !rollB) return null;
      const late = new Map((blend.launch || []).filter((l) => l.d0 > changeDay).map((l) => [l.name, l.d0])); /* 메뉴 바뀐 날보다 늦게 나온 새 메뉴: 안 팔던 날로 묽어지지 않게 (11/27 금에 나온 김치볶음밥 메뉴: 11/28 실제 0.488 ↔ 묽어진 값 0.110) */
      const post = (we) => rollOf(false, (d) => d >= changeDay && isWE(d) === we, 1, late), pre = (we) => rollOf(true, (d) => d < changeDay && isWE(d) === we, 1);
      const pW = post(true), pD = post(false), bW = pre(true), bD = pre(false);
      const gPost = ((pW && pW.g) || 0) + ((pD && pD.g) || 0);
      if (!(gPost >= POST_K)) return null; // 바뀐 뒤 매출이 500만 안 되면 아직 예전 방식
      const gW = ((pW && pW.g) || 0) + ((bW && bW.g) || 0), gD = ((pD && pD.g) || 0) + ((bD && bD.g) || 0), sh = gW + gD > 0 ? gW / (gW + gD) : 0;
      const mix = (po, ot, pr) => { const gT = (po && po.g) || 0, gO = POST_RHO * ((ot && ot.g) || 0), gK = pr ? POST_K : 0, den = gT + gO + gK, m = new Map();
        new Set([...(po ? po.keys() : []), ...(ot ? ot.keys() : []), ...(pr ? pr.keys() : [])]).forEach((k) => m.set(k, den > 0 ? (gT * ((po && po.get(k)) || 0) + gO * ((ot && ot.get(k)) || 0) + gK * ((pr && pr.get(k)) || 0)) / den : 0));
        m.a = den > 0 ? gT / den : 0; m.x = den > 0 ? gO / den : 0; return m; };
      const W = mix(pW, pD, bW), D = mix(pD, pW, bD), out = new Map();
      new Set([...W.keys(), ...D.keys()]).forEach((k) => out.set(k, sh * (W.get(k) || 0) + (1 - sh) * (D.get(k) || 0)));
      out.day = changeDay; out.aW = W.a; out.aD = D.a; out.xW = W.x; out.xD = D.x; out.sh = sh; out.g = gPost; out.days = ((pW && pW.days) || 0) + ((pD && pD.days) || 0);
      return out;
    })();

    /* 12/4 새 품목 (KM "백명란버터스프레드 = 명란파스타"): 가장 최근 수불 달의 중간에 처음 들어온 품목은 그 달 사용량이 며칠 치뿐인데
       A는 한 달 매출로 나눠서 실제의 몇 분의 일로 잡혔다(스프레드: 11/27 첫 입고 · 4일 치 2EA ÷ 11월 매출 → 0.010, 레시피로는 0.17~0.20/100만).
       처음 본 날 = MIS 발주의 가장 이른 입고일 · 재고·발주를 처음 넣은 날 중 이른 날. 그 전 달 수불에 사용이 있으면 새 품목이 아님 */
    const firstSeen = (() => { const byCode = new Map(), byKey = new Map(), put = (m, k, d) => { if (k && d && (!m.has(k) || d < m.get(k))) m.set(k, d); };
      Object.keys(db).forEach((k) => {
        if (k.startsWith("misOrder.")) (((db[k] || {}).rows) || []).forEach((r) => put(byCode, String(r.code), r.deliv || k.slice(9)));
        else if (/^input\.\d{4}-\d\d-\d\d$/.test(k)) { const o = db[k] || {}, d = k.slice(6); for (const n in o) { const v = o[n]; if (v && typeof v === "object" && !v.est && ((v.s !== "" && v.s != null) || num(v.o) > 0)) put(byKey, n, d); } }
      });
      return (it) => { let d = byKey.get(it.key) || ""; (it.codes || []).forEach((c) => { const x = byCode.get(String(c)); if (x && (!d || x < d)) d = x; }); return d; }; })();
    const newItemOf = (it) => { // { from 처음 본 날, share 그날부터 그 달 끝까지 매출 ÷ 그 달 매출, days 그 사이 영업일 } · 새 품목이 아니면 null
      if (withA.length < 2) return null; const last = withA[withA.length - 1];
      if (!(last.actual.get(it.key) > 0) || withA.slice(0, -1).some((r) => r.actual.get(it.key) > 0)) return null;
      const d0 = firstSeen(it); if (!d0 || d0.slice(0, 7) !== last.m) return null;
      let g = 0, n = 0; Object.keys(db.forecast || {}).forEach((d) => { if (d.startsWith(last.m) && d >= d0) { const v = num(db.forecast[d].act); if (v > 0) { g += v; n++; } } });
      const share = last.gross > 0 ? g / last.gross : 1; return share > 0 && share < 0.5 ? { from: d0, share, days: n } : null; };
    // 품목별 계산 재료
    items.forEach((it) => {
      // A: 최근 3개월, 최근 달 비중 3:2:1
      const recent = withA.slice(-3);
      let wu = 0, wg = 0;
      recent.forEach((r, i) => { const w = i + 1 + (3 - recent.length); const u = r.actual.get(it.key); if (u != null) { wu += w * u; wg += w * r.gross / 1e6; } });
      it.rateA = wg > 0 && wu > 0 ? wu / wg : null;
      // 11/28 삭제 메뉴 몫(goneShare): A가 쓴 달들(같은 3:2:1)의 메뉴 × 레시피 사용이, 삭제 메뉴를 빼고 같은 분류의 남은 메뉴가 그 손님을 이어받으면 얼마나 줄어드는지(0~1). A·고정량에 (1 − 몫)을 곱함
      //  삭제 메뉴에만 쓰던 품목은 몫 1 → A 0. 여러 파스타가 같이 쓰는 면처럼 남은 메뉴도 쓰는 품목은 거의 안 줄어듦. 삭제 때문에 늘어나는 품목은 만들지 않음(0에서 자름)
      //  레시피에 안 잡히는 사용(튀김기름·직원식 등)도 같은 비율로 줄어든다고 봄
      { let tq = 0, kq = 0; recent.forEach((r, i) => { const w = i + 1 + (3 - recent.length), t = r.theo && r.theo.get(it.key); if (t > 0) { tq += w * t; kq += w * (r.theoKeep ? r.theoKeep.get(it.key) || 0 : t); } });
        it.goneShare = tq > 0 ? Math.min(1, Math.max(0, 1 - kq / tq)) : 0; it.goneFrom = goneFrom.get(it.key) || ""; it.goneOnly = goneFrom.has(it.key) && !nowUse.has(it.key); }
      // 추세 (11/15 KM "28일 기준 좋다 · 100% 반영이 아닌 계산식 중 하나"): A(지난 수불)는 메뉴 판매가 바뀐 걸 모름.
      //  τ = 최근 28영업일 메뉴×레시피(100만원당, rollB) ÷ A가 쓴 달들(같은 3:2:1)의 메뉴×레시피(100만원당). A × τ를 A와 반반 섞음 → A × (1 + 0.5(τ−1)), τ는 0.5~2로 자름
      //  되돌려 보기(그 전 자료로만 배움): 11/1 뒤 140구간 사용 오차 30.5→29.8% · 크게 모자람 37.1→35.0%, 11/5 뒤 31.6→30.9% · 35.6% 그대로, 11/8 뒤(55구간) 36.6→36.8% · 29.1→30.9%(1구간).
      //  예상 재고(est.mjs) 평균 오차 1.587→1.599 · 덜 시킬 위험 517→509. 100% 반영은 1.592·501, 1/3은 1.586·513 (README "추세 반영")
      { let tq = 0, tg = 0; recent.forEach((r, i) => { const w = i + 1 + (3 - recent.length), t0 = r.theo && r.theo.get(it.key), t = t0 == null ? null : r.theoKeep ? Math.min(t0, r.theoKeep.get(it.key) || 0) : t0; /* 11/28: 추세는 삭제 메뉴를 뺀 것끼리 비교(삭제 메뉴 몫은 goneShare로 따로 뺌) */ if (t != null && r.gross > 0) { tq += w * t; tg += w * r.gross / 1e6; } });
        const tA = tg > 0 ? tq / tg : 0, r28 = rollPost ? rollPost.get(it.key) || 0 : rollB ? rollB.get(it.key) || 0 : 0; /* 11/29: 메뉴가 바뀌었으면 바뀐 뒤 판매로 */
        it.trendTau = tA > 0 && r28 > 0 ? Math.min(2, Math.max(0.5, r28 / tA)) : 1; it.trendA = 1 + TREND_W * (it.trendTau - 1); it.theoA = tA; /* A가 쓴 달들의 레시피 사용(100만원당) */ }
      let trendAOld = it.trendA; /* 삭제 메뉴를 빼기 전 방식의 추세 (판정용) */
      if (it.goneShare > 0 || it.goneFrom) { let tq = 0, tg = 0; recent.forEach((r, i) => { const w = i + 1 + (3 - recent.length), t = r.theo && r.theo.get(it.key); if (t != null && r.gross > 0) { tq += w * t; tg += w * r.gross / 1e6; } }); const tA = tg > 0 ? tq / tg : 0, r28 = rollBFull ? rollBFull.get(it.key) || 0 : 0; trendAOld = 1 + TREND_W * ((tA > 0 && r28 > 0 ? Math.min(2, Math.max(0.5, r28 / tA)) : 1) - 1); }
      // D: 3개월 이상이면 고정량 + 비례량 (최소제곱, 둘 다 0 이상일 때만)
      /* 12/11: rateAp = 고정량으로 나누기 전 평균 비율(A·B 3배 판정에 씀, 아래 cmpA). 고정량 자체는 그대로 둠 —
         꺼 보니(되돌려 보기 10/21~12/11) 사용량 오차는 조금 줄지만(3~5일 35.2 → 34.9%) 매출 적은 날 치우침이 −0.5 → −4.3%(12월 +8.4 → −4.1%), 1단위 넘게 모자란 구간 139 → 148로 늘었음.
         매출이 적어도 줄지 않는 사용(고정량)이 실제로 있다는 뜻이라 끄지 않음 */
      it.fixedA = 0; it.rateAp = it.rateA;
      const pts = withA.slice(-6).map((r) => ({ d: r.days, g: r.gross / 1e6, u: r.actual.get(it.key) || 0 })).filter((p) => p.u > 0);
      if (pts.length >= 3) {
        let a = 0, b = 0, c = 0, e = 0, f = 0;
        pts.forEach((p) => { a += p.d * p.d; b += p.d * p.g; c += p.g * p.g; e += p.d * p.u; f += p.g * p.u; });
        const det = a * c - b * b;
        if (Math.abs(det) > 1e-9) { const fx = (e * c - b * f) / det, rt = (a * f - b * e) / det; if (fx >= 0 && rt > 0) { it.fixedA = fx; it.rateA = rt; } }
      }
      const aOld = it.rateA != null ? (it.rateAp != null ? it.rateAp : it.rateA) * trendAOld : null; /* 예전 방식의 A (판정용, 12/11 평균 비율로) */
      if (it.rateA != null && it.goneShare > 0) { it.rateAFull = it.rateA; it.rateA *= 1 - it.goneShare; it.fixedA *= 1 - it.goneShare; } // 11/28: 삭제 메뉴 몫을 뺌 (rateAFull = 빼기 전, 확인용)
      if (it.rateA != null && it.trendA !== 1) { it.rateA0 = it.rateA; it.rateA *= it.trendA; it.fixedA *= it.trendA; } // rateA0 = 추세 섞기 전 (확인용)
      // B: 가장 최근 판매 달의 메뉴 비율 × 레시피, 이전 달들의 실제÷이론으로 로스 계수 (반은 최근 28영업일 날짜별 판매 rollB, 아래)
      const lastB = withB[withB.length - 1];
      const tb = lastB && lastB.theo.get(it.key);
      // 지난달 판매에 없는 신메뉴 전용 재료는 신메뉴 초기 판매(blend.launch)로만 B가 생김
      const bt = blend.theo.get(it.key), goneB = bt != null && bt <= 1e-9 && blend.swaps.some((w) => !w.to); // 11/26: 단종 메뉴로 B가 0이 된 품목은 지난달 값으로 되돌리지 않음 (우유: 떡볶이·브리오슈만)
      // 메뉴 변화 몫: 메뉴 교체·신메뉴로 B가 바뀐 비율 (늘거나 줄거나). A(지난 수불)는 이 변화를 모르니, 이 몫이 크면 B를 더 믿음 (calc)
      { const t1 = blend.theo.get(it.key) || 0, t0 = blend.theo0.get(it.key) || 0; it.newShare = Math.max(t0, t1) > 0 ? Math.min(1, Math.abs(t1 - t0) / Math.max(t0, t1)) : 0; }
      // 11/29: 메뉴가 바뀌었으면 '메뉴 변화 몫' = 수불(A)이 쓴 달들의 레시피 사용 ↔ 바뀐 뒤 판매의 레시피 사용 차이. 크면 A 비중 상한이 낮아지고(reconcileAB) A와 3배 달라도 B를 씀
      if (rollPost && it.theoA > 0) { const pv = rollPost.get(it.key) || 0; it.newShare = Math.max(it.newShare, Math.min(1, Math.abs(pv - it.theoA) / Math.max(pv, it.theoA))); }
      it.loss = it.noLoss ? 1 : lossOf(it.key);
      it.famU = famX.delta > 0 ? famX.delta * (famX.per.get(it.key) || 0) * it.loss : 0; /* 가족 행사일 Gross 100만원당 더 쓰는 양 (웰컴 샐러드 넘침 × 1개 레시피 × 로스) */
      it.cpU = (cpX.get(it.key) || 0) * it.loss; /* 쿠폰 막히는 날 더하고 빼는 몫 (Gross 100만원당, ±) */
      it.weKm = weMenu.has(it.key) ? weMenu.get(it.key) : null; // { we, wd }
      const aLast = lastB && lastB.actual && lastB.actual.get(it.key);
      // B 한 줄기(roll = 최근 28영업일 날짜별 판매, A = 견줄 A. A를 안 주면 A와 견주는 검사는 건너뜀). 순서·기준은 예전 그대로:
      //  달 비율 → 반은 28영업일(메뉴 변화 몫 > 0.3이면 달 비율 그대로) → 레시피로만 계산 품목은 28영업일 그대로 → × 로스
      //  → 최근 달 실제가 레시피의 3배 넘게 차이 나면 B 안 씀(레시피 밖 사용·단위 문제) → A와 3배 넘게 다르면 B 안 씀(메뉴 변화 몫이 크면 씀)
      //  → 그래서 꺼졌어도 28영업일 B가 A와 3배 안이면 그것을 B로 (11/14 레드파프리카)
      const bOf = (roll, A, post, noLast) => { /* noLast: 새 품목은 지난달 실제가 며칠 치뿐이라 '실제 ↔ 레시피 3배' 검사를 건너뜀 */
        let B = goneB ? 0 : tb ? bt || tb / (lastB.gross / 1e6) : bt || null;
        const rv = roll ? roll.get(it.key) || 0 : 0;
        if (B != null && rv > 0 && !(it.newShare > 0.3)) B = 0.5 * B + 0.5 * rv;
        if (it.recipeOnly && rv > 0) B = rv;
        if (post && (post.has(it.key) || B != null)) B = post.get(it.key) || 0; // 11/29: 메뉴가 바뀌었으면 달 비율·28일 대신 바뀐 뒤 판매(rollPost)로
        if (B != null) B *= it.loss;
        if (!noLast && tb && aLast && (aLast / (tb * it.loss) > 3 || aLast / (tb * it.loss) < 1 / 3)) B = null;
        if (A === undefined) return B;
        if (B != null && A != null && !(it.newShare > 0.3) && (A / B > 3 || A / B < 1 / 3)) B = null;
        if (B == null && A != null && !it.ledgerOnly && rv > 0) { const rb = rv * it.loss; if (A / rb <= 3 && A / rb >= 1 / 3) B = rb; }
        return B;
      };
      /* 12/11: A·B가 3배 넘게 다른지는 평균 비율(고정량으로 나누기 전)로 봄 — 비례 몫만 떼어 견주면 A가 작아 보여 멀쩡한 B가 꺼졌음.
         되돌려 보기: 예상 재고 평균 오차 1.597 → 1.589 · 12월 1.517 → 1.492(고기 5.12 → 4.77), 사용량 오차 1~3일 60.9 → 60.7% · 3~5일 35.2 → 35.0%, 매출 적은 날 치우침·모자란 구간 수는 그대로 */
      it.rateAavg = it.rateAp != null ? it.rateAp * (it.goneShare > 0 ? 1 - it.goneShare : 1) * (it.trendA || 1) : it.rateA; const cmpA = it.rateA != null ? it.rateAavg : it.rateA;
      it.rateB = bOf(rollB, cmpA, rollPost); it.postB = rollPost ? (rollPost.get(it.key) || 0) * it.loss : null;
      // 11/28: 삭제 메뉴 몫을 빼면서 3배 검사의 경계에 걸려 B가 켜지거나 꺼지는 품목이 생김(레드어니언 A 0.056 → 0.049로 B가 꺼져 사용량 −58%, 홀그레인머스타드 +188%)
      //  → A·B 중 무엇을 쓸지는 빼기 전 값으로 본 판정을 그대로 따르고, 값만 삭제 메뉴를 뺀 것으로
      if (!rollPost && (it.goneShare > 0 || it.goneFrom)) { const bOld = bOf(rollBFull, aOld); if ((bOld == null) !== (it.rateB == null)) it.rateB = bOld == null ? null : bOf(rollB); } /* 바뀐 뒤 판매로 계산하면 이 판정은 필요 없음(삭제 메뉴는 이미 안 팔림) */
      // 11/28 KM "사용량 검증 및 재정립": A와 3배 넘게 달라 B가 꺼졌는데, 그 차이가 '수불 달에는 레시피상 거의 안 쓰던 품목'이라서 생긴 것이면 A가 낡은 것 → B를 쓰고 A는 안 씀
      //  (치키린훈연파프리카: 9·10월 레시피 사용 ≈ 0 → A 0.0003, 11월 스모키 메뉴로 레시피 3.4EA ≈ 실제 3.0EA인데 앱은 A만 써서 실제의 2%)
      //  조건: A < B ÷ 3 이고, A가 쓴 달들의 레시피 사용(× 로스)도 지금 B의 1/3 미만. 단위 문제(그 달에도 레시피는 많았는데 실제가 적음)는 그대로 A
      if (it.rateB == null && it.rateA != null && !it.ledgerOnly) { const bc = bOf(rollB); if (bc != null && bc > 0 && cmpA / bc < 1 / 3 && (it.theoA || 0) * it.loss < bc / 3) { it.rateB = bc; it.rateAStale = it.rateA; it.rateA = null; it.fixedA = 0; } }
      /* 12/4 새 품목: 며칠 치 수불(A)이 레시피의 1/3도 안 돼서 B가 꺼진 새 품목만 다룸. A를 '들어온 날부터의 매출'로 다시 나눠도(÷ share) 1/3 미만이면 레시피(B)만,
         3배 안으로 들어오면 다시 나눈 A와 B를 같이. 그 밖의 새 품목(A가 레시피보다 크거나 3배 안, 레시피 없음)은 예전 그대로 —
         들어온 날부터의 실제(재고·입고)와 견줘 보니 한 가지 규칙으로는 안 맞았음: 김치볶음밥은 레시피 0.39 ≈ 실제 0.38(다시 나눈 A 0.89), 델리소시지는 실제 0.20 ≈ 다시 나눈 A 0.18(레시피 0.08), 계란(특란)은 실제 0.05 ≈ 원래 A 0.06
         스프레드: 11/27 첫 입고 · 4일 치 2EA → A 0.010(다시 나눠도 0.051), 레시피 0.197. 첫 며칠은 명란젓으로 만든 페이스트가 남아 있어 덜 썼음 */
      if (it.rateB == null && it.rateA != null && !it.ledgerOnly) { const nw = newItemOf(it), bc = nw && nw.days < 14 ? bOf(rollB, undefined, rollPost, true) : null;
        if (bc != null && bc > 0 && cmpA / bc < 1 / 3) { it.newFrom = nw.from; it.newDays = nw.days; it.rateB = bc; const aAdj = it.rateA / nw.share;
          if (aAdj / bc < 1 / 3) { it.rateAStale = it.rateA; it.rateA = null; } else it.rateA = aAdj;
          it.fixedA = 0; } }
      // E: 지난 달들로 A·B 채점 → 오차 제곱 역수로 비중
      const errA = [], errB = [];
      it.ledgerScores = [];
      withA.forEach((r, idx) => {
        const act = r.actual.get(it.key); if (!act) return;
        const prev = withA.slice(Math.max(0, idx - 3), idx);
        const lossB = lossOf(it.key, r.m);
        let pu = 0, pg = 0; prev.forEach((p) => { const u = p.actual.get(it.key); if (u) { pu += u; pg += p.gross / 1e6; } });
        if (pg > 0) errA.push((pu / pg * r.gross / 1e6 - act) / act);
        const t = r.theo && r.theo.get(it.key); if (t) errB.push((t * lossB - act) / act);
        // 수불현황 월 채점: 그 달 실제 사용량 vs 그 전 달까지 데이터로 했을 예상 (B는 전 달 메뉴 비율)
        const qb = monthRows.filter((x) => x.theo && x.gross > 0 && x.m < r.m).pop(), tq = qb && qb.theo.get(it.key);
        const pA = pg > 0 ? pu / pg * r.gross / 1e6 : null, pB = tq ? tq / (qb.gross / 1e6) * (r.gross / 1e6) * lossB : null;
        if (pA != null || pB != null) it.ledgerScores.push({ m: r.m, actual: act, pA, pB });
      });
      it.errA = errA; it.errB = errB;
      it.isNew = it.rateA == null && it.rateB != null;
    });
    const shares = shareCfg.map((c) => ({ ...c, now: shareOf(c.id, null), byMonth: allMonths.filter((m) => shareFit.has(c.id + "|" + m)).map((m) => ({ m, v: shareFit.get(c.id + "|" + m) })) }));
    // 11/26 KM 인벤토리: 프랩 재고(프랩 탭과 같은 단위)를 레시피 역순으로 원재료 품목별 재고단위로. 못 풀면 null (사람이 원자재로 직접 넣음)
    //  단위 → 프랩 g 또는 X(레시피 1번) → expand(발주 계산과 같은 풀기). 프랩 탭이 원재료 단위로 세는 프랩(브로콜리·핑거립 등)은 그 품목 그대로
    const prepToRaw = (p, count, unit) => {
      if (!p || !(count > 0)) return null;
      const cfg = (db.prepCfg || {})[p.name] || {}, y = String(p.yield || ""), yg = yieldOf(p), u = String(unit || "");
      if (cfg.split || cfg.shortOf || cfg.rate) return null; // 커팅비프(자투리)·매장 비율로 정한 프랩은 원재료 기준이 없음
      const ingG = p.ing.reduce((a, i) => { const q = parseQty(i.w, i.v) || {}; return a + (q.g || q.ml || 0); }, 0);
      const batchG = yg || ingG || null;
      const yn = (() => { const m = /([\d.]+)\s*(portion|order|ea|개|인분)/i.exec(y); return m ? num(m[1]) : null; })();
      const eaG = cfg.eaG || prepEaG().get(p.name) || (yg && yn ? yg / yn : null);
      const portionG = cfg.portionG || (yg && (/\bor\b/i.test(y) || yn === 1) ? yg : null) || (!yg && ingG && (yn || !y.trim()) ? ingG / (yn || 1) : null) || eaG;
      const itemBy = (k) => items.find((i) => i.key === k);
      const ings = p.ing.map((i) => resolveIng(i.n)).filter((t) => t && !t.skip && !(t.kind === "prep" && t.id === p.name));
      const raw1 = (cfg.raw && itemBy(cfg.raw)) || (ings.length === 1 && ings[0].kind === "item" && itemBy(ings[0].id)) || null;
      const acc = new Map();
      const direct = (it, q) => { if (!it || !(q > 0)) return null; acc.set(it.key, q); return acc; };
      let grams = null, x = null;
      if (u === "X") x = count;
      else if (u === "kg") grams = count * 1000;
      else if (cfg.panG && u === cfg.unit) grams = count * cfg.panG;
      else if (cfg.item && cfg.from === "ledger") { const it = itemBy(cfg.item); if (!it) return null; return direct(it, u === "g" && it.pk.g ? count / it.pk.g : count); }
      else if (/^(g|cc|ml)$/i.test(u)) grams = count;
      else if (u === "PK" && cfg.item) { const it = itemBy(cfg.item); if (!it) return null; return direct(it, count); } // 원재료 팩으로 세는 프랩 = 그 팩
      else if (u === "PK" && eaG) grams = count * eaG;
      else if (u === "EA" && cfg.unit === "EA") { if (eaG) grams = count * (cfg.per || 1) * eaG; else if (yn) x = (count * (cfg.per || 1)) / yn; }
      else if (u === "포션") { if (portionG) grams = count * portionG; else if (yn) x = count / yn; else x = count; }
      else if (u === "오더" && yn) x = count / yn;
      else if (!cfg.unit && raw1 && u === (raw1.pk.stock || raw1.unit || "EA")) return direct(raw1, count); // 프랩 탭이 원재료 단위로 셈
      if (x == null && grams != null) { if (batchG) x = grams / batchG; else { passThrough(p, grams, acc, 0, null, null, TODAY); return acc.size ? acc : null; } }
      if (x == null || !(x > 0)) return null;
      const pv = variantOf("prep", p.name, TODAY) || p;
      expand(pv, x, acc, 0, null, null, TODAY);
      // 못 바꾼 재료(용량 모르는 품목·연결 없는 재료·원재료를 모르는 자기 자신) → 화면에 이름으로 (합계에서 빠짐)
      const miss = [], missOf = (r, depth) => r.ing.forEach((ing) => {
        let q = parseQty(ing.w, ing.v), t = resolveIng(ing.n);
        if (t && t.kind === "prep" && t.id === r.name) { const rw = ((db.prepCfg || {})[r.name] || {}).raw; t = rw ? { kind: "item", id: rw } : null; if (!t) { if (q) miss.push(ing.n); return; } }
        if (t && t.skip) return;
        if (!t) { if (q) miss.push(ing.n); return; }
        if (!q) return;
        if (t.kind === "item") { const it = itemBy(t.id), tb = (itemCfg[t.id] || {}).tbG || pairTbG().get("item:" + t.id); if (q.vol && tb) q = { g: (q.ml / 15) * tb }; if (!it || toStock(q, it.pk) == null) miss.push(it ? it.name : ing.n); }
        else if (t.kind === "prep" && depth < 1) { const p2 = variantOf("prep", t.id, TODAY) || prepByName.get(t.id); if (p2) missOf(p2, depth + 1); }
      });
      missOf(pv, 0);
      acc.miss = [...new Set(miss)];
      return acc.size || acc.miss.length ? acc : null;
    };
    // 11/28 지금 파는 레시피: 삭제 메뉴(goneRec)와, 삭제 메뉴만 쓰던 프랩은 뺌 (연결 확인·데이터 요청 화면이 씀)
    const liveLine = line.filter((r) => !goneRec.has(r.name)), livePrepNames = new Set(), gonePrepNames = new Set();
    line.forEach((r) => { let pm; try { pm = perMenu(r); } catch (e) { return; } pm.prepAcc.forEach((v, k) => { if (v > 0) (goneRec.has(r.name) ? gonePrepNames : livePrepNames).add(k.replace(/\|ea$/, "")); }); });
    const goneNames = [...goneRec.keys()], livePrep = prep.filter((r) => livePrepNames.has(r.name) || !(gonePrepNames.has(r.name) || goneNames.some((g) => r.name.startsWith(g + "_")))); /* 이름이 '삭제 메뉴_…'인 프랩(재료 연결이 끊겨 prepAcc에 안 잡히는 것)도 뺌 */
    cache = { famX, rollPost, items, line, prep, liveLine, livePrep, prepSheet, monthRows, withA, withB, blend, goneRec, resolveMenu, resolveIng, ingCands, perMenu, directRaw, mapCfg, shares, pairTbG, yieldOf, salesOf, prepToRaw, ledgerItem };
    applyScores(cache); scoreDirty = new Set(); cache.scoresStale = false;
    return cache;
  }
  function daysInMonth(m) { const [y, mo] = m.split("-").map(Number); return new Date(y, mo, 0).getDate(); }
  function grossFromForecast(m) {
    const f = db.forecast || {}; let s = 0, n = 0;
    Object.keys(f).forEach((d) => { if (d.startsWith(m)) { const a = num(f[d].act); if (isFinite(a)) { s += a; n++; } } });
    // 이번 달은 월말 전이라도 실제 Gross가 7일 넘게 있으면 그 합으로 (월 중간에 올린 메뉴별 매출현황용)
    return n >= daysInMonth(m) - 1 || (m === TODAY.slice(0, 7) && n >= 7) ? s : 0;
  }

  // ---------- Forecast 값 ----------
  function dayGross(d, preferActual) {
    const f = (db.forecast || {})[d] || {};
    if (preferActual && isFinite(num(f.act))) return { v: num(f.act), src: "act" };
    if (isFinite(num(f.fc))) return { v: fcAdj(d), src: "fc" };
    // 없으면 데이터 예상 Forecast (같은 요일·공휴일 실적), 그것도 없으면 최근 달 평균
    const de = dataForecast(d);
    if (de) return { v: de, src: "est" };
    const ms = months().map((m) => ({ m, g: num(mget(m).gross) })).filter((x) => x.g > 0);
    if (ms.length) { const x = ms[ms.length - 1]; return { v: x.g / daysInMonth(x.m), src: "est" }; }
    return { v: 0, src: "none" };
  }
  const sumGross = (from, toExcl, preferActual) => { let s = 0, est = 0; for (let d = from; d < toExcl; d = addDays(d, 1)) { const g = dayGross(d, preferActual); s += g.v; if (g.src !== "fc" && g.src !== "act") est++; } return { s, est }; };

  // ---------- 발주 기간 ----------
  function orderWindow(today) {
    const deliv = delivery(today);
    const nextDeliv = delivery(addBiz(today, 1));
    const end = addDays(nextDeliv, 0); // 다음 입고 전날까지 → [today, nextDeliv)
    const days = Math.round((parseISO(end) - parseISO(today)) / 864e5);
    const g = sumGross(today, end, false), nEff = effDays(today, end);
    const covered = [];
    for (let d = deliv; d < nextDeliv; d = addDays(d, 1)) covered.push(DOW[dow(d)]);
    return { today, deliv, nextDeliv, end, days, nEff, gross: g.s, est: g.est, covered, wkGross: wkGross(deliv, end), weGross: weSum(today, end, false), famGross: famSum(today, end, false), cpGross: cpSum(today, end, false), cpCut: cpSum(today, end, false, undefined, true), fcVar: fcVar(today, end, false) };
  }
  // 주말 여유분: 입고 뒤 토·일 매출(이 발주가 맡는 주말)에 KM이 정한 비율만큼 사용량을 더 잡음 (settings.weekendPlus, 기본 25%)
  const wkGross = (from, toExcl) => { let s = 0; for (let d = from; d < toExcl; d = addDays(d, 1)) if (dow(d) === 0 || dow(d) === 6) s += dayGross(d, false).v; return s; };
  const weekendPlus = () => { const v = num((db.settings || {}).weekendPlus); return isFinite(v) ? Math.max(0, v) / 100 : 0.25; };
  // 매출이 며칠에 몰려 있는지 반영한 "실제 일수": (합)² ÷ 제곱합. 목~일(300·900·1700·1400만)이면 4일이 아니라 3.2일
  //  주말 하루하루 오차가 크니 안전재고가 덜 깎이게
  function effDays(from, toExcl) {
    let a = 0, b = 0; for (let d = from; d < toExcl; d = addDays(d, 1)) { const v = dayGross(d, false).v; a += v; b += v * v; }
    return b > 0 ? (a * a) / b : 1;
  }

  // 업체별 발주 요일·입고 (시트 vendorCfg): {"세제": {days:[1], lead:2, note:"택배"}} = 월요일만 발주, 2영업일 뒤 택배 도착
  // 발주 요일이 비어 있으면 주문현황(misOrder)으로 채움. 요일이 5개 이상이거나 주문일이 6일 미만이면 일정이 없다고 보고 항상 보여 줌.
  let inferDb = null, inferMap = null;
  function inferSched(vendor) {
    if (!vendor) return null;
    if (inferDb !== db) {
      inferDb = db; inferMap = new Map();
      const codes = new Map();
      (((db["master.order"] || {}).rows) || []).forEach((r) => { if (r && r.code && r.vendor) codes.set(String(r.code), r.vendor); });
      (((db["master.foh"] || {}).rows) || []).forEach((r) => { if (r && r.code && r.vendor && !codes.has(String(r.code))) codes.set(String(r.code), r.vendor); });
      const acc = new Map();
      Object.keys(db).forEach((k) => {
        const m = /^misOrder\.(\d{4}-\d\d-\d\d)$/.exec(k); if (!m) return;
        const seen = new Set();
        ((db[k].rows) || []).forEach((r) => {
          if (!(num(r && r.qty) > 0)) return;
          const v = codes.get(String(r && r.code || "")) || "";
          if (!v || seen.has(v)) return;
          seen.add(v);
          let o = acc.get(v); if (!o) acc.set(v, o = { n: 0, wd: [0, 0, 0, 0, 0, 0, 0] });
          o.n++; o.wd[dow(m[1])]++;
        });
      });
      acc.forEach((o, v) => {
        const active = o.wd.filter((c) => c >= 2).length;
        const max = Math.max(...o.wd);
        const days = o.n >= 6 && active < 5 ? o.wd.map((c, i) => (c >= 3 && c >= max * 0.6 ? i : -1)).filter((i) => i >= 0) : [];
        inferMap.set(v, { days: days.length ? days : null, n: o.n });
      });
    }
    return inferMap.get(vendor) || null;
  }
  const vcfg = (it) => {
    const raw = ((db.vendorCfg || {})[it && it.vendor]) || {};
    const set = Array.isArray(raw.days) && raw.days.length ? raw.days : null;
    const inf = set ? null : inferSched(it && it.vendor);
    return { ...raw, days: set || (inf && inf.days) || null, off: Array.isArray(raw.off) ? raw.off : [] };
  };
  // 12/5 구매팀 휴무공지(새싹농산 12/11 금 발주없음 → 12/14 월 입고없음, 12/12 토부터 정상): 시트 vendorCfg[업체].off = 발주 안 되는 날짜들.
  //  그날은 발주일이 아님 → 그 전 발주(12/10 목 → 12/12 토 입고)가 다음 입고(12/12 토 발주 → 12/15 화)까지 버티게 계산. 휴무가 가까울 때(9일 안)만 업체별 계산으로 감
  const deliveryOf = (it, x) => addBiz(x, vcfg(it).lead || 2);
  const isOrderDay = (it, d) => { const c = vcfg(it); if (c.off.includes(d)) return false; const ds = c.days; return !ds || ds.includes(dow(d)); };
  const showsToday = (it) => isOrderDay(it, preMode ? pDay() : TODAY);
  const nextOrderDay = (it, d) => { const free = !vcfg(it).days; let x = d; for (let k = 0; k < 10 && (!isOrderDay(it, x) || (free && dow(x) === 0)); k++) x = addDays(x, 1); return x; }; /* 요일을 안 정한 업체는 일요일도 건너뜀(발주 없음) */
  // 해동이 필요한 품목은 다음 발주분도 입고 다음 날부터 쓸 수 있으니 기간을 해동 일수만큼 늘림
  function orderWindowFor(it, today) { return imGet(it, "w|" + today, () => orderWindowFor0(it, today)); } // 12/3: 품목·날짜마다 한 번 (업체 설정·매출이 바뀌면 invalidate로 다시)
  function orderWindowFor0(it, today, real) {
    let w = orderWindowBase(it, today, real); const t = it.thaw || 0;
    if (t) {
      const end = addDays(w.end, t), g = sumGross(today, end, false);
      // 주말 여유분은 이 발주분을 쓸 수 있는 날(입고 다음 날)부터: 목요일 발주 해동 품목은 토요일을 수요일 발주가 맡으니 토요일 이중 계산 방지
      w = { ...w, end, days: w.days + t, gross: g.s, est: g.est, nEff: effDays(today, end), wkGross: wkGross(addDays(w.deliv, t), end), weGross: weSum(today, end, false), famGross: famSum(today, end, false), cpGross: cpSum(today, end, false), cpCut: cpSum(today, end, false, undefined, true), fcVar: fcVar(today, end, false) }; // weGross: 늘어난 기간(토요일 등)의 주말 몫도 다시 셈 (11/11, 예전엔 해동 품목의 토요일을 평일 비율로 봄)
    }
    // 입고 뒤 구간(11/11): 이번 발주분을 쓸 수 있는 첫날(입고일, 해동 품목은 그 다음 날)부터 기간 끝까지. calc가 "입고 전 부족분은 이번 발주로 못 메움"을 셈할 때 씀
    const from = addDays(w.deliv, t);
    if (from > today && from < w.end) {
      const g = sumGross(from, w.end, false);
      w = { ...w, post: { today: from, end: w.end, days: Math.round((parseISO(w.end) - parseISO(from)) / 864e5), gross: g.s, est: g.est, nEff: effDays(from, w.end), wkGross: w.wkGross, weGross: weSum(from, w.end, false), famGross: famSum(from, w.end, false), cpGross: cpSum(from, w.end, false), cpCut: cpSum(from, w.end, false, undefined, true), fcVar: fcVar(from, w.end, false) } };
    }
    return w;
  }
  /* real: 요일을 안 정한 업체도 일요일에는 발주가 없으니 월요일 발주로 봄 (화면 카드는 예전대로 오늘 발주로 셈 · 쿠리 자료만 씀) */
  function orderWindowBase(it, today, real) {
    const c = vcfg(it);
    const offNear = c.off.some((d) => d >= today && d <= addDays(today, 9));
    if (!c.days && !c.lead && !offNear && !(real && dow(today) === 0)) return { ...orderWindow(today), orderDay: today, canOrder: true };
    // 다음 발주일 주문이 다음다음 발주일 주문 입고 전까지 버텨야 함 → [오늘, 다음다음 입고)
    const o1 = nextOrderDay(it, today), o2 = nextOrderDay(it, addDays(o1, 1));
    const deliv = deliveryOf(it, o1), nextDeliv = deliveryOf(it, o2);
    const days = Math.round((parseISO(nextDeliv) - parseISO(today)) / 864e5);
    const g = sumGross(today, nextDeliv, false);
    return { today, deliv, nextDeliv, end: nextDeliv, days, nEff: effDays(today, nextDeliv), gross: g.s, est: g.est, covered: [], orderDay: o1, canOrder: o1 === today, wkGross: wkGross(deliv, nextDeliv), weGross: weSum(today, nextDeliv, false), famGross: famSum(today, nextDeliv, false), cpGross: cpSum(today, nextDeliv, false), cpCut: cpSum(today, nextDeliv, false, undefined, true), fcVar: fcVar(today, nextDeliv, false) };
  }

  // ---------- C: 최종 발주량 ----------
  const Z = 1.65;
  const RR_W = 0.3; // 되돌려 보기(11/10~26 센 날 12일 1,325건): 섞지 않음 1.351·51.3%·덜 316 → 0.3 1.349·51.6%·314(스테이크 3.20 → 3.08), 0.5 1.361·51.7%·313, 0.7 1.348·51.2%·321
  function recentRate(it) {
    if (it._rr !== undefined) return it._rr;
    it._rr = null;
    try {
      const cds = []; for (let x = addDays(TODAY, -15); x < TODAY; x = addDays(x, 1)) if (counted((db["input." + x] || {})[it.key])) cds.push(x);
      if (cds.length < 4) return null;
      const d0 = cds[0], d1 = cds[cds.length - 1]; if (Math.round((parseISO(d1) - parseISO(d0)) / 864e5) < 6) return null;
      const l0 = logOn(it, d0), l1 = logOn(it, d1), m0 = !!l0 && meatOn(it, d0), m1 = !!l1 && meatOn(it, d1);
      const h0 = l0 ? +l0.t.slice(11, 13) + +l0.t.slice(14, 16) / 60 : 10, h1 = l1 ? +l1.t.slice(11, 13) + +l1.t.slice(14, 16) / 60 : 10;
      const used = stockOf(it, db["input." + d0][it.key]) + arrBetween(it, d0, m0, d1, m1) - stockOf(it, db["input." + d1][it.key]);
      const g = leftT(h0, d0) * dayGross(d0, true).v + sumGross(addDays(d0, 1), d1, true).s + (1 - leftT(h1, d1)) * dayGross(d1, true).v;
      const unit = countStepOf(it) || 1;
      if (!(g > 0) || !(used >= 3 * unit)) return null;
      it._rr = used / (g / 1e6);
      // 11/28: 구간에 삭제 메뉴가 팔리던 날(삭제일 전)이 섞여 있으면 그 기간 비율만큼 삭제 메뉴 몫을 덜어 냄 (구간이 삭제일 뒤로 넘어가면 저절로 실제 그대로)
      if (it.goneShare > 0 && it.goneFrom && d0 < it.goneFrom) { const span = parseISO(d1) - parseISO(d0), pre = span > 0 ? Math.min(1, Math.max(0, (parseISO(d1 < it.goneFrom ? d1 : it.goneFrom) - parseISO(d0)) / span)) : 1; it._rrRaw = it._rr; it._rr *= 1 - it.goneShare * pre; }
    } catch (e) { it._rr = null; }
    return it._rr;
  }
  /* ± 범위 전용 σ (12/19): 카드·리포트·쿠리에 보이는 '±' 만 따로 잡음. 사용량·여유분(ss)·발주량·86 위험은 예전 σ 그대로(값이 하나도 안 바뀜)
     왜: 채점이 5번 안 된 품목은 σ 가 기본값 0.10 이라 범위가 너무 좁았음(앞 3~5일 사용량이 범위 안에 든 비율 65.5%, 1.65σ 의 이론값은 90%)
     p0 = 범위 σ 바닥 · kb = 품목 잔차 몫(applyScores 의 poiB: 센 날 쌍마다 |예상 − 실제| ÷ √예상 의 80% 값 → 쓰는 양이 적은 품목일수록 범위가 넓어지는 포아송 꼴)
     n0 = 쌍 수가 적으면 바닥 쪽으로(n ÷ (n + n0)) · noMeat = 고기·해동 품목은 바닥만(세는 흔들림이 커서 품목 값이 안 맞음) · keep = 지금 σ 보다 좁히지는 않음
     손잡이는 센 날 ~12/5 에서 고르고 12/6~ 에서 확인(order-src/test/bt/acc.mjs '± 범위 안'). KB = {} 이면 예전과 값이 같음 */
  const KB = { p0: 0.7, kb: 0.6, n0: 6, noMeat: 1, keep: 1 };
  function calc(it, win, s, inc) {
    if (it.hidden) return { none: true, hidden: true }; // 발주 품목 설정에서 숨긴 품목은 발주·예상 재고를 내지 않음
    if (plainNow(it)) return { none: true, plain: true }; // FOH 재고·발주만 (11/19)
    const g100 = win.gross / 1e6;
    const useA = it.rateA != null ? it.fixedA * win.days + it.rateA * g100 : null;
    const useB = it.rateB != null ? it.rateB * g100 : null;
    const mse = (arr) => arr.length >= 2 ? arr.slice(-6).reduce((a, e) => a + e * e, 0) / Math.min(arr.length, 6) : null;
    const ea = mse(it.scoreA.length ? it.scoreA : it.errA), eb = mse(it.scoreB.length ? it.scoreB : it.errB);
    // A·B는 한 함수(분산의 역수)로만 맞춥니다. 화면마다 비중을 다시 적지 않습니다.
    let blended = OrderPipe.reconcileAB(useA, useB, ea, eb, { recipeOnly: it.recipeOnly, newShare: it.newShare });
    if (blended.use == null && it.rateG != null) blended = { use: it.rateG * g100, wA: 0, spread: null, conflict: false };
    let use = blended.use, wA = blended.wA;
    if (use == null) return { none: true };
    // 11/26 KM "삭제된 메뉴·새 메뉴가 많고 최근 트렌드도 있어 전체 다시": 최근 15일 센 값·입고로 본 실제 100만원당 사용(recentRate)을 30% 섞음.
    //  레시피로만 계산하기로 정한 품목(recipeOnly)은 빼고, 센 날 4번·6일 넘게·실제로 3단위 넘게 쓴 품목만
    const rr = RR_W > 0 && !it.recipeOnly ? recentRate(it) : null;
    if (rr != null && g100 > 0) use = (1 - RR_W) * use + RR_W * rr * g100;
    use *= it.useK * weMix(it, win);
    { const gb = gBar28(); if (FLOOR_PHI > 0 && win.gross > 0 && gb > 0 && win.days > 0) use *= ((1 - FLOOR_PHI) * win.gross + FLOOR_PHI * win.days * gb) / win.gross; } /* 판매 적은 날 바닥 φ */
    const famAdd = it.famU > 0 && win.famGross > 0 ? it.famU * it.useK * win.famGross / 1e6 : 0; /* 12/1 가족 행사일 웰컴 만다린 샐러드 넘침 */
    use += famAdd;
    const cpG = it.cpU < 0 ? win.cpCut || 0 : win.cpGross; /* 줄이는 품목은 줄이기로 한 날(CP_CUT) Gross 만 */
    const cpAdj = it.cpU && cpG > 0 ? Math.max(-use * 0.35, Math.min(use * 0.35, it.cpU * it.useK * cpG / 1e6)) : 0; /* 12/21 빅데이 쿠폰 막힘: 메뉴 비중 옮김 (±35% 안) · 12/31부터 줄이는 쪽은 뺌 */
    use += cpAdj;
    const spread = useA != null && useB != null && !it.recipeOnly ? Math.abs(useA - useB) / Math.max(useA, useB) : null;
    // F: 안전재고 = 1.65 × 상대오차 × 사용량 ÷ √일수 (하루 오차 표준편차 × √일수와 같음)
    //  상대오차 = 사용량 계산 오차와 Forecast 오차를 같이 (86 위험 범위와 같은 기준). 일수는 매출이 몰린 만큼 줄여 셈
    const errs = it.scoreF.length >= 5 ? it.scoreF : null; // 채점 5번부터 (적으면 한두 번 튄 값에 끌려감)
    // 재고는 통 단위로 세고 뜯은 건 안 세기도 해서(3개 → 2개), 채점 오차에는 셈 단위 잡음이 섞임 → 그만큼(scoreQ) 빼고 σ로
    const qs = (it.scoreQ || []).slice(-8), q = qs.length ? qs.reduce((a, b) => a + b, 0) / qs.length : 0;
    const sigma = errs ? Math.sqrt(Math.max(0.01, errs.slice(-8).reduce((a, e) => a + e * e, 0) / Math.min(errs.length, 8) - q)) : Math.max(0.1, (spread ?? 0.2) / 2, useA == null && useB == null ? 0.25 : 0);
    const nd = Math.max(1, Math.min(win.days, win.nEff || win.days));
    // 프랩 배치: 소스·드레싱 원재료는 프랩하는 날 통째로 나가니, 이 기간에 돌아오는 배치만큼 평균 사용량을 고쳐 잡고, 배치 시점 불확실성은 여유분에 더함
    const ba = batchAdj(it, win), useAvg = use;
    if (ba) use = Math.max(0, use + ba.delta);
    // Forecast 오차: 기간의 날별 오차 합(fcVar, 평일·주말 따로) → 상대값. 없으면 예전처럼 하루 오차 ÷ √일수
    const fcRel = win.fcVar != null && win.gross > 0 ? Math.sqrt(win.fcVar) / win.gross : fcErr() / Math.sqrt(nd);
    const wkPlus = win.wkGross > 0 && win.gross > 0 ? weekendPlus() * useAvg * Math.min(1, win.wkGross / win.gross) : 0;
    const guard = OrderPipe.safetyStock(useAvg, sigma, nd, fcRel, ba ? ba.varS : 0, wkPlus);
    const relErr = guard.rel, relErrSS = guard.relSS, ss = (it.ssCap != null ? Math.min(guard.ss, it.ssCap * useAvg) : guard.ss) * (it.ssLv === 1 ? 0.5 : it.ssLv === 3 ? 1.5 : 1);
    let sigB = null;
    if (KB.p0 > 0 && isFinite(sigma)) {
      sigB = Math.max(sigma, KB.p0);
      const meatLike = it.thaw > 0 || /등심|부채살|안심|채끝|우대갈비|폭립|핑거립/.test(it.name);
      if (KB.kb > 0 && it.poiB != null && useAvg > 0 && !(KB.noMeat && meatLike)) { const lam = it.poiN / (it.poiN + (KB.n0 || 6)); sigB = (1 - lam) * sigB + lam * Math.min(3, KB.kb * it.poiB * Math.sqrt(nd / useAvg)); }
      if (KB.keep) sigB = Math.max(sigma, sigB); /* 지금 σ 보다 좁히지는 않음: 좁히면 그 줄(약 4%)은 범위 안이 90~94 → 84~89% 로 내려갔음 */
    }
    const relErrB = sigB != null ? Math.sqrt(sigB * sigB / nd + fcRel * fcRel) : relErr;
    let need = use + ss;
    if (it.shelf) need = Math.min(need, (useAvg / win.days) * it.shelf);
    // 한 번에 쓰는 품목(useStep): 교체 시점을 모르니 이 기간에 쓸 양이 조금이라도 있으면 한 번은 통째로 들어갈 수 있음 → 쓸 횟수(올림) × 한 번 양은 있어야 함
    const lumpOf = (u) => (it.useStep > 0 && u > 1e-9 ? Math.ceil(u / it.useStep - 1e-9) * it.useStep : 0);
    need = Math.max(need, lumpOf(use));
    const short0 = need - s - inc;
    // 입고 전 부족분은 이번 발주로 못 메움 (11/11): 이번 발주분은 입고일(해동 품목은 그 다음 날)부터 쓸 수 있음.
    //  재고가 그 전에 바닥날 것 같으면 발주량은 "입고 뒤 구간에 쓸 양 + 그 구간 여유분"까지만. 재고가 넉넉하면 예전 식 그대로 (둘 중 작은 쪽)
    //  usePre·usePost = 입고 전·뒤 예상 사용, preShort = 입고 전에 모자랄 양(못 메움, 카드에 따로 표시), cut = 그래서 발주량에서 뺀 양
    let short = short0, floorQ = use - s - inc, usePre = null, usePost = null, ssPost = null, needPost = null, preShort = 0, cut = 0;
    const wp = win.post;
    if (wp && wp.end === win.end && wp.today > win.today && wp.days > 0) {
      const cp = calc(it, wp, 0, 0);
      // 입고 전에 잡힌 프랩 배치는 자르지 않음: 재료가 모자라면 배치가 입고 뒤로 밀릴 뿐 수요가 없어지지 않음 (11/12 검증 E)
      const batchPre = ba && ba.notes.some((n) => n.d && n.d < wp.today);
      if (!cp.none && !batchPre) {
        usePost = cp.use; ssPost = Math.min(cp.ss, (it.ssCap != null ? Math.min(0.5, it.ssCap) : 0.5) * cp.use); needPost = Math.max(Math.min(cp.need, cp.use + ssPost), lumpOf(cp.use)); usePre = Math.max(0, use - cp.use); // 여유분 상한(11/13 KM 승인, C1): 입고 뒤 여유 ≤ 사용의 절반. 새송이 20→16 등
        preShort = Math.max(0, usePre - s - inc);
        if (short0 > needPost) { short = needPost; cut = short0 - needPost; }
        floorQ = Math.min(floorQ, usePost);
      }
    }
    const mult = it.pk.mult || 1;
    // 묶음 올림은 OrderPipe.roundOrder 한 곳. 예상 사용량만큼은 항상 채움
    const rounded = OrderPipe.roundOrder(short, floorQ, mult, it.min || 0);
    let packs = rounded.packs;
    // "10개단위 발주"처럼 단위가 같으면 배수만큼 곱해서 보여줌 (예: 20 EA)
    const orderQty = it.pk.sameUnit ? packs * mult : packs;
    // sd: 이번 기간 사용량의 예상 범위 (± 1 표준편차) = 계산 오차 + Forecast 오차 (하루하루 오차는 기간이 길수록 서로 상쇄)
    // ± 범위(카드·리포트·86 위험)는 평균 사용량 기준 예측 오차만. 프랩 배치가 이번 기간에 드는지 아닌지는 오차가 아니라 덩어리라 여유분(ss)에만 넣음
    const sd = useAvg * relErr, sdB = useAvg * relErrB; /* sd = 여유분·86 위험 쪽(예전 값), sdB = 화면에 보이는 ± 범위 */
    const windowBal = OrderPipe.massBalance(s, inc, use, 0);
    const flags = [];
    if (blended.conflict) flags.push("불일치");
    if (!rounded.covered) flags.push("단위");
    return { use, useAvg, useA, useB, wA, spread, ss, sd, sdB, cpAdj, need, short, packs, orderQty, batch: ba, wkPlus, fcRel, sigma: sigB ?? sigma, sigma0: sigma, short0, usePre, usePost, ssPost, needPost, preShort, cut, flags, balance: windowBal, famAdd };
  }

  // ---------- 프랩 배치 계획 ----------
  // 소스·드레싱·오일처럼 한 번에 만드는 프랩의 원재료는 매출에 비례해 조금씩 나가지 않고 프랩하는 날 2X·4X가 통째로 나감.
  // 프랩마다 Gross 100만원당 X(레시피 1회 분량), 배치 크기(쉘프라이프 절반 동안 쓸 양, 0.5X 단위, 최소 1X), 마지막 프랩 재고(프랩 탭 기록)로
  // 앞으로 14일 중 어느 날 몇 X 만드는지 추정 → 발주 기간에 드는 배치만큼 원재료 필요량을 고침. 프랩 재고 기록이 없으면 주기로만 봄
  const PLAN_DAYS = 14;
  function prepPlan(M) {
    if (M.plan) return M.plan;
    const yieldG = (p) => { const m = /([\d.,]+)\s*(kg|g|l|ml)\b/i.exec(String(p.yield || "")); if (!m) return null; const v = num(m[1]); return /^(kg|l)$/i.test(m[2]) ? v * 1000 : v; };
    const yn = (p) => { const m = /([\d.]+)\s*(portion|order|ea|개|인분)/i.exec(String(p.yield || "")); return m ? num(m[1]) : null; };
    // 프랩 탭 기록(prepLog·prepOnhand)의 id ↔ PDF 레시피: 프랩 탭과 같은 연결
    const pm = db.prepMap || {}, fwd = new Map();
    M.prepSheet.forEach((x) => { const mp = pm[x.name]; const pdf = prepPdfOf(M, x); if (pdf && !fwd.has(pdf.name)) fwd.set(pdf.name, { id: (x.code ? x.code + " " : "") + x.name, ko: x.name }); });
    const plan = [];
    M.prep.forEach((p) => {
      const cfg = (db.prepCfg || {})[p.name] || {};
      const raw = M.directRaw(p); if (!raw.size) return;
      if (/thawing|portion/i.test(p.name) || cfg.rate || cfg.from || /^(EA|포션|g|PK|kg|CAN|단)$/.test(cfg.unit || "")) return;
      const yg = yieldG(p), n = yn(p), y = String(p.yield || "");
      if (!(cfg.unit === "X" || cfg.batch || yg || (n > 1 && /order/i.test(y)))) return;
      const xPerM = M.blend.batchX.get(p.name) || 0; if (!(xPerM > 0)) return;
      // 주기: 쉘프라이프 절반 (prepCfg.cycle 일수로 바꿀 수 있음). 배치 크기: 주기 동안 쓸 양 (prepCfg.batchX로 "항상 2X"처럼 고정 가능)
      const shelf = p.shelf || 2, cyc = cfg.cycle > 0 ? cfg.cycle : shelf > 1 ? Math.min(3.5, shelf / 2) : 1;
      const xOf = (d) => xPerM * dayGross(d, true).v / 1e6;
      const sumX = (from, days) => { let t = 0; for (let k = 0; k < Math.ceil(days); k++) t += xOf(addDays(from, k)) * Math.min(1, days - k); return t; };
      const stepX = cfg.step && n && /order/i.test(y) ? cfg.step / n : 0.5; // 라자냐 5오더 = 0.5X, 그 밖엔 0.5X 단위
      const roundUp = (v) => Math.max(stepX, Math.ceil(v / stepX - 1e-9) * stepX);
      const batchAt = (d) => (cfg.batchX > 0 ? cfg.batchX : roundUp(Math.max(sumX(d, cyc), Math.min(1, sumX(d, shelf)))));
      // "오늘 만들어야 하는지": 오늘 쓸 양 + 내일 반나절치(내일 런치까지)가 안 되면 한 배치. 떨어지기 하루쯤 전에 미리 만드는 실제 습관에 맞춤
      const target = (d) => xOf(d) + (shelf > 1 ? 0.5 * xOf(addDays(d, 1)) : 0);
      const ordUnit = n && /order/i.test(y) && cfg.unit !== "X", unit = ordUnit ? "오더" : "X", f = ordUnit ? 1 / n : 1; // 프랩 탭이 오더로 세는 프랩은 X로
      const m = fwd.get(p.name), id = m ? m.id : p.short || p.name, ko = m ? m.ko : p.short || p.name;
      // 프랩 탭 기록(prepLog: 그날 재고 s + 만든 양 need, 단위 u): 지난 14일 것, 단위가 지금과 같은 것만 (식스·나인으로 세던 날은 뺌). 날마다 마지막 기록
      const byDay = new Map();
      (db.prepLog || []).filter((l) => l.id === id && l.u === unit && l.t.slice(0, 10) <= TODAY && l.t.slice(0, 10) >= addDays(TODAY, -PLAN_DAYS)).sort((a, b) => (a.t < b.t ? -1 : 1)).forEach((l) => byDay.set(l.t.slice(0, 10), l));
      const days = [...byDay.keys()], d0 = days[0] || null, dLast = days[days.length - 1] || null;
      // 첫 기록부터 앞으로 14일까지 하루씩: 기록이 있는 날은 그 재고(+만든 양)로 맞추고, 없는 날은 아침에 오늘 쓸 양이 모자라면 배치
      let events = null;
      if (d0) {
        events = []; let st = 0;
        for (let d = d0; d < addDays(TODAY, PLAN_DAYS); d = addDays(d, 1)) {
          const l = byDay.get(d);
          if (l) { st = num(l.s) * f; const made = (num(l.need) || 0) * f; if (made > 0) { st += made; events.push({ d, x: made }); } }
          if (st < target(d)) { const bx = batchAt(d); st += bx; events.push({ d, x: bx }); } // 모자라면 한 배치 (기록한 날도 만든 양이 모자라면)
          st = Math.max(0, st - xOf(d));
        }
      }
      const batchX = batchAt(TODAY), xd = sumX(TODAY, 7) / 7, cycEff = xd > 0 ? Math.max(1, Math.min(shelf, batchX / xd)) : cyc;
      plan.push({ p, id, ko, raw, xPerM, shelf, batchX, cycEff, events, d0, knownUntil: dLast ? addDays(dLast, shelf) : null });
    });
    return (M.plan = plan);
  }
  // 품목의 발주 기간 배치 보정: Σ (기간에 드는 배치 X − 평균 X) × 1X당 원재료
  //  프랩 재고를 아는 동안(마지막 기록 + 쉘프라이프)은 추정한 배치 날짜로, 모르면 평균대로 두고 "배치가 하나 더 들 수 있는" 만큼을 여유분 분산(varS)에 넣음
  //  배치가 기간 밖이면 사용량이 줄지만 평균의 30%는 남김 (프랩 재고 기록이 틀렸을 때 대비)
  function batchAdj(it, win) {
    const M = cache; if (!M || !win.today) return null;
    let delta = 0, varS = 0, any = false; const notes = [];
    const W = Math.max(0, win.days), end = addDays(win.today, Math.ceil(W));
    prepPlan(M).forEach((pl) => {
      const per = pl.raw.get(it.key); if (!per) return;
      any = true;
      const avgX = pl.xPerM * win.gross / 1e6, bRaw = pl.batchX * per;
      if (pl.events && pl.d0 && win.today >= pl.d0 && win.today <= pl.knownUntil) {
        let bx = 0, d = null; pl.events.forEach((e) => { if (e.d >= win.today && e.d < end) { bx += e.x; if (!d) d = e.d; } });
        delta += Math.max(-0.7 * avgX, bx - avgX) * per * (it.loss || 1); varS += (0.25 * bRaw) ** 2;
        if (bx > 0) notes.push({ ko: pl.ko, x: bx, d });
      } else { const r = W / pl.cycEff, fr = r - Math.floor(r); varS += fr * (1 - fr) * bRaw * bRaw; }
    });
    if (!any) return null;
    notes.sort((a, b) => b.x - a.x);
    return { delta, varS, notes };
  }
  // 품목이 프랩 배치로 쓰이면 한 배치 원재료 양 (채점 묶음 기준)
  const batchRawOf = (M, it) => prepPlan(M).reduce((a, pl) => Math.max(a, (pl.raw.get(it.key) || 0) * pl.batchX), 0);
  // 프랩 레시피 한 번에 들어가는 원재료 양 (재고 단위). 생새우처럼 유수해동해서 바로 프랩하는 품목은 이만큼씩 한꺼번에 줄어듦 (소테 새우 = 생새우 4PK)
  const prepRawOf = (M, it) => {
    if (!M.prepRaw) { M.prepRaw = new Map(); M.prep.forEach((pr) => pr.ing.forEach((i) => { const t = M.resolveIng(i.n), q = parseQty(i.w, i.v); if (!t || t.kind !== "item" || !q || q.vol) return; const x = M.items.find((y) => y.key === t.id); const v = x && toStock(q, x.pk); if (v > 0) M.prepRaw.set(x.key, Math.max(M.prepRaw.get(x.key) || 0, v)); })); }
    return M.prepRaw.get(it.key) || 0;
  };

  // ---------- G: 재고채점 ----------
  const hourOf = (t) => { const m = /\s(\d{1,2}):(\d{2})/.exec(String(t || "")); return m ? +m[1] + +m[2] / 60 : 10; };
  // 미트카운트(10/26 KM): 영업 끝나고 센 재고를 다음 날 새벽에 적음 → 10시 전에 넣은 재고 = 전날 마감 재고(그날 입고 전)
  const MEAT_H = 10;
  // 11/6: 미트카운트는 고기·해동 품목(itemCfg.thaw)만. 샐러드믹스처럼 아침에 입고 뒤 센 품목을 "입고 전"으로 보면 오늘 입고를 또 더함 (입고예정 12+24=36으로 보였음)
  // (11/16 KM "전날 재고를 아침 일찍 써 놓고, 출근해서 입고분까지 적은 것") 해동 품목이 아니어도 새벽 4시~9시 전에 넣은 값은 전날 마감 재고 = 그날 입고 전.
  //  우대갈비 10/27 06:46·10/31 08:26: 입고 포함으로 보면 예상 32.9·32.8, 입고 전으로 보면 22.9·22.8, 센 값 23·21. 9시대(출근 뒤) 입력은 입고 포함(샐러드믹스 11/6 09:54 센 값 12 · 포함 10.9)
  const EARLY_H = [4, 9];
  const isMeat = (t, it) => !!it && ((hourOf(t) < MEAT_H && it.thaw > 0) || (hourOf(t) >= EARLY_H[0] && hourOf(t) < EARLY_H[1])); // 시각을 모르면 10시로 봄 = 미트카운트 아님
  // 입력 기록(onhand)이 없으면 발주 탭 재고 칸에 같이 남긴 센 시각(input.날짜[품목].t, 11/6부터)으로 — 기록이 지워져도 시각은 남음
  const inputLog = (key, d) => { const r = (db["input." + d] || {})[key]; return r && !r.est && typeof r.t === "string" && r.t.startsWith(d) && r.s !== "" && r.s != null && isFinite(num(r.s)) ? { t: r.t, k: key, s: num(r.s), v: 2, src: "input" } : undefined; };
  /* 재고 기록에서 그 품목·그날 마지막 기록 (12/3 렉: 칸마다 전체 기록을 훑던 것을 품목·날짜 표로. 기록이 늘거나 바뀌면 다시 만듦) */
  let logIdx = null, logIdxOf = null, logIdxN = -1;
  const logOn = (it, d) => {
    const L = db.onhand || [];
    if (logIdxOf !== L || logIdxN !== L.length) { logIdx = new Map(); L.forEach((l) => { if (l && l.k && l.t) logIdx.set(l.k + "|" + l.t.slice(0, 10), l); }); logIdxOf = L; logIdxN = L.length; }
    return logIdx.get(it.key + "|" + d) || inputLog(it.key, d);
  };
  /* 12/7 KM 스테이크 편차: 10시 전에 센 고기라도 센 값이 '전에 센 값 + 그 사이 입고'보다 많으면 그날 입고가 이미 들어온 뒤에 센 것 → 입고 전 카운트로 안 봄.
     12/4 09:58 채끝 88.5(12/3 오후 51, 그 사이 다른 입고 없음, 12/4 입고 40) · 부채살 97(52 + 12/3 입고 30, 12/4 입고 30): 예전엔 12/4 입고를 한 번 더 더해 12/7 예상이 채끝 +40 · 부채살 +30 */
  const arrOnDay = (it, d) => { let q = 0; for (let j = 0; j <= 21; j++) arrivalsOf(it, addDays(d, -j)).forEach((a) => { if (a.d === d) q += a.q; }); return q; };
  const meatOn = (it, d) => { const l = logOn(it, d); if (!l || !isMeat(l.t, it)) return false;
    return imGet(it, "meatIn|" + d, () => { const aD = arrOnDay(it, d), v = (db["input." + d] || {})[it.key]; if (!(aD > 0) || !counted(v)) return true;
      for (let p = addDays(d, -1); p >= addDays(d, -7); p = addDays(p, -1)) { const r = (db["input." + p] || {})[it.key]; if (!counted(r)) continue;
        const lp = logOn(it, p), noDel = stockOf(it, r) + arrBetween(it, p, !!lp && isMeat(lp.t, it), d, true);
        return !(stockOf(it, v) > noDel + Math.max(0.5, 0.3 * aD)); }
      return true; }); };
  // 두 재고 사이 입고: x(또는 그 전날 마감) 뒤 ~ d. 미트카운트로 센 날의 입고는 센 뒤에 들어옴
  function arrListBetween(it, x, xMeat, d, dMeat) { // arrBetween과 같은 입고를 날짜와 함께 (예상 재고를 날짜순으로 셀 때)
    const out = [], lo = xMeat ? addDays(x, -1) : x;
    for (let j = 0; j <= 21; j++) arrivalsOf(it, addDays(d, -j)).forEach((a) => { if (a.d > lo && (dMeat ? a.d < d : a.d <= d)) out.push({ d: a.d, q: a.q }); });
    return out;
  }
  function arrBetween(it, x, xMeat, d, dMeat) {
    let q = 0; const lo = xMeat ? addDays(x, -1) : x;
    for (let j = 0; j <= 21; j++) arrivalsOf(it, addDays(d, -j)).forEach((a) => { if (a.d > lo && (dMeat ? a.d < d : a.d <= d)) q += a.q; });
    return q;
  }
  // 그 시각에 센 재고 뒤로 그날 남은 영업 비율 (오픈 전·발주 마감 전 = 1, 마감 뒤 = 0)
  // 시간대별 매출 비율(시트 hourShare: 요일 묶음별 "N시까지 누적 비율"). 없으면 영업시간에 비례
  //  hourCum(d, hh) = 그날 매출 중 hh시까지 팔린 비율, hourAt(d, f) = 누적 비율 f에 닿는 시각
  const hourProf = (d) => { const hs = db.hourShare || {}, w = dow(d); const g = hs[w === 0 ? "sun" : w === 6 ? "sat" : "wd"]; return g && g.ends && g.cum && g.ends.length === g.cum.length ? g : null; };
  function hourCum(d, hh) {
    const g = hourProf(d);
    if (!g) return Math.min(1, Math.max(0, (hh - OPEN_H) / (CLOSE_H - OPEN_H)));
    let prev = 0, pe = OPEN_H;
    for (let k = 0; k < g.ends.length; k++) { const e = g.ends[k], c = g.cum[k]; if (hh <= e) return prev + (c - prev) * Math.max(0, hh - pe) / Math.max(0.01, e - pe); prev = c; pe = e; }
    return 1;
  }
  function hourAt(d, f) {
    const g = hourProf(d);
    if (!g) return OPEN_H + f * (CLOSE_H - OPEN_H);
    let prev = 0, pe = OPEN_H;
    for (let k = 0; k < g.ends.length; k++) { const e = g.ends[k], c = g.cum[k]; if (f <= c) return c > prev ? pe + (e - pe) * (f - prev) / (c - prev) : pe; prev = c; pe = e; }
    return CLOSE_H;
  }
  // 그 시각에 센 재고 뒤로 그날 남은 매출 비율 (발주 마감 전 입력은 아침에 센 것으로 보고 1)
  const leftOf = (hh, d) => (hh <= ORDER_CUTOFF_H ? 1 : 1 - hourCum(d || TODAY, hh));
  /* 12/7 KM "내가 카운트하는 시간도 반영하랬지": 예상 재고·채점·학습은 센 시각까지 팔린 몫을 실제 시간대별 매출(hourShare)로 뺌.
     예전엔 오후 2시 반 전에 센 값을 하루 시작 재고로 봤음(11/14 맞는 비율 때문에 보류). 발주 계산(남은 영업, 작업 중 재고)은 leftOf 그대로 */
  const CT_ON = true;
  const leftT = (hh, d) => (!CT_ON ? leftOf(hh, d) : hh <= OPEN_H ? 1 : 1 - hourCum(d || TODAY, hh));
  const ordCnt = (x) => Object.values(db["input." + x] || {}).filter((r) => r && num(r.o) > 0).length;
  // 그날 발주를 앱이 다 아나: 주문현황(misOrder)을 읽은 날(코드 있는 품목) · 발주 칸이 3품목 넘게 찬 날 · settings.orderOk, 단 settings.orderGap은 모름
  //  11/12(F): 그날 input 키가 있어도 발주 칸이 3품목 미만이면 발주를 MIS에만 넣은 날로 보고 모름 (11/7·11/10·11/11처럼 발주 기록이 빠진 날의 입고를 "없음"으로 채점하던 문제)
  const orderKnown = (it, x) => (misOn(x) && (it.codes || []).length) || (db["input." + x] && x >= "2026-10-20" && (ordCnt(x) >= 3 || x === "2026-10-20" || ((db.settings || {}).orderOk || []).includes(x)) && !((db.settings || {}).orderGap || []).includes(x));
  // x일에 센 뒤 d일까지 들어온 입고 중 앱이 모르는 발주일이 있나 (일요일 제외)
  const unknownArr = (it, x, d) => { if (recvCovers(it, x, d)) return false; for (let y = addDays(x, -7); y < d; y = addDays(y, 1)) if (isOrderDay(it, y) && deliveryOf(it, y) > x && deliveryOf(it, y) <= d && !orderKnown(it, y) && dow(y) !== 0) return true; return false; };
  // 지난 발주인데 앱·MIS에 기록이 없어 입고를 모르는 구간. 오늘 이후 발주(아직 안 넣은 날)는 모름으로 치지 않음.
  function recvUnknown(it, from, to) {
    const end = to > TODAY ? TODAY : to;
    if (!(end > from) || recvCovers(it, from, end)) return false;
    for (let y = addDays(from, -7); y < end && y < TODAY; y = addDays(y, 1)) {
      const del = deliveryOf(it, y);
      if (isOrderDay(it, y) && del > from && del <= end && !orderKnown(it, y) && dow(y) !== 0) return true;
    }
    return false;
  }
  function applyScores(M, only) {
    /* 12/3 KM "더 빠르게": only(품목 키 Set)를 주면 그 품목만 다시 채점하고 나머지 품목 채점은 그대로 둠 (품목끼리 채점은 서로 안 섞임). 없으면 전부 */
    const part = only instanceof Set && !!M.scoreBy;
    if (!part) { M.scoreBy = new Map(); M.scoreOrder = []; } else only.forEach((k) => M.scoreBy.delete(k));
    const logs = (db.onhand || []).filter((l) => !part || only.has(l.k)).sort((a, b) => (a.t < b.t ? -1 : 1));
    // 같은 날 여러 번 고치면 그날 마지막 값만 (중간에 잘못 친 값으로 채점하지 않게)
    const byKey = new Map();
    logs.forEach((l) => { if (!byKey.has(l.k)) byKey.set(l.k, []); const a = byKey.get(l.k); if (a.length && a[a.length - 1].t.slice(0, 10) === l.t.slice(0, 10)) a[a.length - 1] = l; else a.push(l); });
    (part ? M.items.filter((it) => only.has(it.key)) : M.items).forEach((it) => { it.scoreA = []; it.scoreB = []; it.scoreF = []; it.scoreQ = []; it.zP = []; it.rateG = null; });
    // 발주 탭 재고(input.날짜)도 채점에 씀: 입력 기록(onhand)에 안 남은 날(시트로 바로 넣은 날 등, 하루 입력의 약 35%)을 채움
    //  발주수량 칸이 생긴 10/20부터만 (그 전 날짜는 입고를 몰라 채점 못 함). 센 시각을 모르면 아침(10시)으로
    Object.keys(db).filter((k) => k.startsWith("input.") && k.slice(6) >= "2026-10-20" && k.slice(6) <= TODAY).forEach((k) => {
      const d = k.slice(6), rows = db[k] || {};
      Object.keys(rows).forEach((key) => {
        if (!counted(rows[key]) || (part && !only.has(key))) return;
        if (!byKey.has(key)) byKey.set(key, []);
        const a = byKey.get(key);
        if (!a.some((l) => l.t.slice(0, 10) === d)) a.push(inputLog(key, d) || { t: d + " 10:00", k: key, s: num(rows[key].s), v: 2, src: "input" });
      });
    });
    byKey.forEach((l) => l.sort((x, y) => (x.t < y.t ? -1 : 1)));
    byKey.forEach((list, key) => {
      const it = M.items.find((i) => i.key === key); if (!it) return;
      const sb = []; M.scoreBy.set(key, sb); if (!M.scoreOrder.includes(key)) M.scoreOrder.push(key);
      // 그날 재고는 발주 탭에 마지막으로 남은 값으로 (44로 잘못 쳤다가 4로 고친 경우 등)
      //  박스로 세는 품목은 예전에 팩으로 넣은 날이 있어 기록 그대로 씀
      if (!it.box) list = list.map((l) => { const r = (db["input." + l.t.slice(0, 10)] || {})[key]; return r && counted(r) ? { ...l, s: num(r.s) } : l; });
      else list = list.map((l) => ({ ...l, s: boxFix(it, l.src === "input" ? l.s : l.s / it.box) * it.box })); // 발주 탭 재고는 박스 수 → 재고 단위(팩)로 · 기록(팩)도 팩 수를 박스 칸에 적은 날은 바로잡음(boxFix)
      // 미트카운트(10시 전 입력) = 전날 마감 재고 → 전날 24시에 센 것으로 (그날 입고·매출은 다음 구간)
      list = list.map((l) => (isMeat(l.t, it) ? { ...l, t: addDays(l.t.slice(0, 10), -1) + " 24:00" } : l)).sort((x, y) => (x.t < y.t ? -1 : 1));
      let uG = 0, gG = 0;
      /* 12/3 KM "입력할 때 렉": 구간마다 앞 7일씩 겹쳐 같은 날 입고를 여러 번 셌음 → 이 품목 채점 안에서만 날짜별로 한 번 계산해 둠(값은 같음) */
      const arrM = new Map(), arrOfM = (x) => { let a = arrM.get(x); if (!a) arrM.set(x, (a = arrivalsOf(it, x))); return a; };
      const rcvM = new Map(), recvOnM = (x) => { let a = rcvM.get(x); if (a === undefined) rcvM.set(x, (a = !!recvOn(it, x))); return a; };
      // 두 재고 사이 실제 사용량 (입고를 모르면 null)
      const pairs = [];
      for (let i = 1; i < list.length; i++) {
        const a = list[i - 1], b = list[i];
        const d1 = a.t.slice(0, 10), d2 = b.t.slice(0, 10);
        if (d2 < d1 || (d2 === d1 && hourOf(b.t) <= hourOf(a.t))) continue; // 같은 날 낮에 세고 밤(미트카운트)에 또 센 것도 한 구간
        let actual = null;
        if (a.v === 2) {
          // 두 재고 사이(d1 다음날 ~ d2)에 들어온 입고 = 앱에 넣은 발주의 입고일로 계산. 그 사이 발주한 날 중 앱을 안 쓴 날(일요일 제외)이 있으면 모름 → 뺌
          let arr = 0, unknown = false; const rc = (() => { if (!RECV_USE) return false; for (let y = d1; y <= d2; y = addDays(y, 1)) if (!recvOnM(y)) return false; return true; })();
          for (let x = addDays(d1, -7); x <= d2 && !unknown; x = addDays(x, 1)) { // x = d2: 그날 받은 입고(입고현황)까지. 발주 입고는 시킨 다음 날부터라 d2에 시킨 건 안 들어옴
            // 발주수량 칸이 생기기 전(10/20 전)에 한 발주는 앱이 몰라서 모름으로 (10/20 발주는 샐러드믹스 2·크림치즈 3이 전부라고 확인). 규칙은 orderKnown
            if (!rc && dow(x) !== 0 && isOrderDay(it, x) && deliveryOf(it, x) > d1 && deliveryOf(it, x) <= d2 && !orderKnown(it, x)) unknown = true;
            arrOfM(x).forEach((v) => { if (v.d > d1 && v.d <= d2) arr += v.q; });
          }
          if (!unknown) actual = num(a.s) + arr - num(b.s);
        } else {
          // 예전 기록(익일 칸): 두 입력 사이에 앱이 모르는 입고일이 있으면 뺌
          //  익일 입고 칸이 비어 있으면 그날 입고를 모르는 것이라 뺌 (10/19→21 등심처럼 모르는 입고가 끼면 사용량이 틀어짐)
          let gap = 0; for (let x = addDays(d1, 2); x <= d2; x = addDays(x, 1)) if (dow(x) !== 0) gap++;
          if (!gap && num(a.i) > 0) actual = num(a.s) + num(a.i) - num(b.s);
        }
        pairs.push({ d1, d2, actual, h1: hourOf(a.t), h2: hourOf(b.t), e: num(b.s) }); // e: 끝 재고 (예상 재고 적중 계산용)
      }
      // 채점 구간: 이어진 구간을 예상 사용량이 2단위 넘을 때까지 묶음 (시즈닝·고춧가루처럼 가끔 프랩에 쓰는 품목은 하루 단위로는 0 아니면 통째)
      //  재고가 그대로인 날(사용 0)도 넣고, 음수(입고 없이 늘어남)나 입고를 모르는 구간에서 끊음
      const err = (p, a) => Math.max(-1, Math.min(1, (p - a) / Math.max(a, 1e-9))); // ±100%에서 자름
      // 프랩 배치로 쓰는 품목은 한 배치(레시피 한 번 양의 1.5배), 박스째 꺼내는 품목은 1.5박스 양이 될 때까지 묶음
      const thr = Math.max(2, batchRawOf(M, it), prepRawOf(M, it) * 1.5, it.outStep * 1.5);
      // 가운데 재고가 틀린 경우(2팀 F 10/27): 이어진 두 구간이 반대로 튀고(한쪽 실제÷예상 1.8 넘게, 다른 쪽 0.55 밑) 둘을 합치면 0.6~1.6이면
      //  가운데 재고를 빼고 한 구간으로 채점 (우대갈비 10/23·새송이 10/25·루토사 10/24처럼 한 점이 앞뒤를 반대로 틀어 놓는 경우)
      const roughP = (p) => {
        const g = (sumGross(p.d1, p.d2, true).s - (1 - leftT(p.h1, p.d1)) * dayGross(p.d1, true).v + (1 - leftT(p.h2, p.d2)) * dayGross(p.d2, true).v) / 1e6;
        const days = Math.round((parseISO(p.d2) - parseISO(p.d1)) / 864e5), a = it.rateA != null ? it.fixedA * days + it.rateA * g : null, b = it.rateB != null ? it.rateB * g : null;
        return a != null && b != null ? (a + b) / 2 : a ?? b;
      };
      for (let i = 0; i + 1 < pairs.length; i++) {
        const x = pairs[i], y = pairs[i + 1];
        if (x.actual == null || y.actual == null || x.d2 !== y.d1 || x.h2 !== y.h1) continue;
        const px = roughP(x), py = roughP(y); if (!(px > 0 && py > 0) || px + py < thr) continue;
        const rx = x.actual / px, ry = y.actual / py, rs = (x.actual + y.actual) / (px + py);
        if (((rx > 1.8 && ry < 0.55) || (rx < 0.55 && ry > 1.8)) && rs >= 0.6 && rs <= 1.6) { pairs.splice(i, 2, { d1: x.d1, h1: x.h1, d2: y.d2, h2: y.h2, actual: x.actual + y.actual }); i--; }
      }
      let acc = null;
      const dayPairs = [];
      const flushAcc = () => {
        if (!acc) return; const { d1, d2, actual, pA, pB, pF, g, e } = acc; acc = null;
        if (pF == null) { if (g > 0) { uG += actual; gG += g; } return; } // 수불·레시피가 없는 품목(세제 등)은 재고로 100만원당 사용량을 배움
        if (!(pF >= thr)) return; // 예상 사용량이 기준(2단위 또는 한 배치)이 안 되면 아직 판단 못 함
        if (pA != null) it.scoreA.push(err(pA, actual));
        if (pB != null) it.scoreB.push(err(pB, actual));
        it.scoreF.push(err(pF, actual));
        it.scoreQ.push((it.outStep || 1) ** 2 / (6 * pF * pF)); // 양 끝 재고가 각각 0~1단위(박스째 꺼내면 0~1박스) 덜 세어질 수 있는 잡음의 분산 (상대값)
        sb.push({ key, name: it.name, start: d1, end: d2, actual, pA, pB, pF, e, u: it.box || 1 }); // e: 끝 재고, u: 적중 허용 1단위(박스째 세면 1박스)
      };
      pairs.forEach(({ d1, d2, actual, h1, h2, e }, j) => {
        const nx = pairs[j + 1];
        // 입고를 모름 / 음수 / 다음 날 입고 없이 늘어남(이 날 덜 셈) → 여기서 끊고 이 구간은 뺌
        if (actual == null || actual < 0 || (nx && nx.d1 === d2 && nx.actual != null && nx.actual < -0.5)) { flushAcc(); return; }
        if (acc && acc.d2 !== d1) { flushAcc(); }
        const days = Math.round((parseISO(d2) - parseISO(d1)) / 864e5);
        // 그 사이 실제 Gross가 다 있어야 채점 (Forecast로 채점하면 매출이 틀린 걸 사용량 탓으로 봄)
        const actOk = (d) => num(((db.forecast || {})[d] || {}).act) > 0;
        // 해동 품목도 재고는 냉동고 + 해동고를 같이 셈(10/26 KM) → 꺼내 둔 것도 재고라 매출을 뒤로 밀지 않음
        //  (냉동고만 센다고 보고 하루 밀었을 때 해동 품목 채점 오차 30% → 안 밀면 20%, 10/21~25)
        const s1 = d1, s2 = d2;
        let gapAct = false; for (let x = s1; x < s2; x = addDays(x, 1)) if (!actOk(x) && !(x === s1 && leftT(h1, s1) === 0)) gapAct = true;
        if (leftT(h2, s2) < 1 && !actOk(s2)) gapAct = true;
        if (gapAct) { flushAcc(); return; }
        // 센 시각만큼 그날 매출을 나눔: 저녁에 센 날은 그날 매출 대부분이 이미 빠진 뒤 (10/19 저녁 → 10/20 아침이면 하루치가 아님)
        const g = (sumGross(s1, s2, true).s - (1 - leftT(h1, s1)) * dayGross(s1, true).v + (1 - leftT(h2, s2)) * dayGross(s2, true).v) / 1e6;
        const bdj = (() => { const ba = batchAdj(it, { today: d1, days, gross: g * 1e6 }); return ba ? ba.delta : 0; })(); // 프랩 배치(그 사이 만든 날)
        const pA = it.rateA != null ? Math.max(0, it.fixedA * days + it.rateA * g + bdj) : null;
        const pB = it.rateB != null ? Math.max(0, it.rateB * g + bdj) : null;
        const pF = pA != null && pB != null ? (pA + pB) / 2 : pA ?? pB;
        if (pF != null && actual != null) it.zP.push([actual, pF]); /* ± 범위용: 센 날 쌍마다 실제·예상 */
        if (pF > 0 && g > 0) { // 주말 배수 배우기: 이 구간 매출 중 주말 몫
          const gW = (weSum(s1, s2, true) - (isWE(s1) ? (1 - leftT(h1, s1)) * dayGross(s1, true).v : 0) + (isWE(s2) ? (1 - leftT(h2, s2)) * dayGross(s2, true).v : 0)) / 1e6;
          dayPairs.push({ we: gW / g, a: actual, p: pF });
        }
        // 재고가 그대로여도 뜯은 건 안 세는 경우가 있어 1단위까지는 뜯은 걸 쓴 것으로 봄. 2단위 넘게 쓸 만큼 예상인데 그대로면 다시 안 센 값으로 보고 뺌
        if (actual === 0 && pF != null && pF >= thr) { flushAcc(); if (nx && nx.d1 === d2 && nx.actual != null) { nx.d1 = d1; nx.h1 = h1; } return; } // 안 센 값: 다음 쌍이 이 쌍 시작부터 이어받음
        const add = (x, y) => (x == null || y == null ? null : x + y);
        acc = acc ? { ...acc, d2, actual: acc.actual + actual, pA: add(acc.pA, pA), pB: add(acc.pB, pB), pF: add(acc.pF, pF), g: acc.g + g, e } : { d1, d2, actual, pA, pB, pF, g, e };
        if (acc.pF != null && acc.pF >= thr && !(it.thaw && nx && nx.d1 === d2 && nx.actual != null && [5, 6, 0].includes(dow(d2)))) flushAcc();
      });
      if (gG > 0) it.rateG = uG / gG;
      { /* ± 범위용 품목 잔차: |예상 − 실제| ÷ √예상 의 80% 값(사이는 직선으로), 쌍 5번부터 */
        const zz = it.zP.filter((z) => z[1] > 0 && z[0] >= 0).map((z) => Math.abs(z[1] - z[0]) / Math.sqrt(z[1])).sort((x, y) => x - y), q = 0.8 * (zz.length - 1), i = Math.floor(q);
        it.poiN = zz.length; it.poiB = zz.length >= 5 ? zz[i] + (q - i) * (zz[Math.min(zz.length - 1, i + 1)] - zz[i]) : null;
      }
      // 주말 배수: 주말 구간 실제÷예상. 주말 구간이 적으면 1 쪽으로 당김(n÷(n+3)), 0.9~1.6. 주말 구간 2번 이상일 때만
      //  Forecast 보정과 같은 방식. 평일·주말이 섞인 구간(주말 몫 40~60%)은 안 씀
      //  (10/27: 예전엔 평일 비율로 나눴는데, 평일이 더 모자란 품목은 주말에도 모자란데 주말을 깎는 반대 보정이 됨 → 주말 값만)
      //  줄이는 쪽은 10%까지만 (주말에 다시 안 센 품목이 "안 씀"으로 보여 86 날 수 있음)
      const sumOf = (xs, f) => xs.reduce((a, x) => a + f(x), 0);
      const W = dayPairs.filter((x) => x.we >= 0.6), D = dayPairs.filter((x) => x.we <= 0.4);
      const pW = sumOf(W, (x) => x.p), pD = sumOf(D, (x) => x.p);
      it.weK = 1; it.weN = W.length;
      if (W.length >= 2 && pW >= thr) {
        const ratio = sumOf(W, (x) => x.a) / pW;
        it.weK = Math.min(1.6, Math.max(0.9, 1 + (ratio - 1) * W.length / (W.length + 3)));
      }
      it.wdK = 1;
      if (it.weKm) { it.weK = it.weKm.we; it.wdK = it.weKm.wd; } // 날짜별 메뉴 판매로 구한 값이 있으면 그걸 (재고로 배운 값보다 품목이 많고 덜 흔들림)
      const fixK = num(((db.itemCfg || {})[it.key] || {}).weK); if (fixK > 0) { it.weK = fixK; it.wdK = 1; }
    });
    M.scores = M.scoreOrder.flatMap((k) => M.scoreBy.get(k) || []);
    // 수불현황이 있는 달은 그 달 전체 사용량으로도 채점 (월말 날짜로)
    M.items.forEach((it) => (it.ledgerScores || []).forEach((l) => {
      const pF = l.pA != null && l.pB != null ? (l.pA + l.pB) / 2 : l.pA ?? l.pB;
      M.scores.push({ key: it.key, name: it.name, end: monthLast(l.m), actual: l.actual, pA: l.pA, pB: l.pB, pF, src: "ledger" });
    }));
  }
  const monthLast = (m) => `${m}-${String(new Date(+m.slice(0, 4), +m.slice(5), 0).getDate()).padStart(2, "0")}`;
  // 한 달 채점: 수불현황이 있으면 그 달 전체(전 품목), 없으면 재고 입력으로 한 채점
  const monthScores = (M, m) => { const all = M.scores.filter((s) => s.end.slice(0, 7) === m), led = all.filter((s) => s.src === "ledger"); return led.length ? led : all; };

  // =========================================================
  // 화면
  // =========================================================
  const views = { main: "v-main", forecast: "v-forecast", files: "v-files", report: "v-report", help: "v-help", loc: "v-loc", log: "v-log", veg: "v-veg", inv: "v-inv", rec: "v-rec", item: "v-item", alerts: "v-alerts", set: "v-set", dev: "v-dev" };
  // ---------- 모션 (폰 설정에서 "동작 줄이기"면 전부 끔) ----------
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const CK = '<svg class="ck" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.2 6.4 4.9 9 9.8 3.4"/></svg>';
  // 필요량 칸 다시 그리기: 발주완료·충분으로 바뀌면 톡 튀어나오고(체크가 그려짐), 같은 칸에서 숫자만 바뀌면 위/아래로 굴러서 바뀜
  function swapNeed(box, html) {
    const old = box.firstElementChild, oc = old ? old.className.replace(/\s*\bm-(pop|fade)\b/g, "") : ""; /* 12/6 지난 톡 표시는 빼고 비교 — 치는 동안 같은 상태면 다시 톡 하지 않게 */
    const ot = old ? [...old.children].filter((x) => x.tagName !== "EM").map((x) => x.textContent) : [];
    box.innerHTML = html;
    const nw = box.firstElementChild;
    if (!old || !nw || calm()) return;
    if (nw.className !== oc) { nw.classList.add(/\b(done|enough)\b/.test(nw.className) ? "m-pop" : "m-fade"); return; } /* 12/6 다른 상태 바뀜도 160ms 옅게 */
    if (box.closest(".cell")?.contains(document.activeElement) && document.activeElement.tagName === "INPUT") return; /* 12/6 치는 동안은 숫자 굴림 없이 바로 */
    const kids = [...nw.children].filter((x) => x.tagName !== "EM");
    kids.forEach((el, i) => {
      if (ot[i] == null || el.textContent === ot[i]) return;
      const a = parseFloat(ot[i].replace(/[^\d.-]/g, "")), b = parseFloat(el.textContent.replace(/[^\d.-]/g, ""));
      el.classList.add(isFinite(a) && isFinite(b) && b < a ? "m-down" : "m-up");
    });
  }
  // 데이터 리포트를 열 때만 학습량 숫자가 0부터 올라가며 게이지가 참
  let xpAnim = false, xpTok = 0;
  // 11/28 KM "Forecast·리포트·데이터 파일을 하나로 합치고 설정": 하단 메뉴는 발주·FOH 발주·프랩·인벤토리·설정 5개 (12/1 프랩과 인벤토리 사이에 레시피 → 6개).
  //  나머지 화면은 모두 설정에서 들어가는 하위 화면. 데이터 파일·리포트의 2×2 분류 카드는 없애고 묶음(.catpane) 하나가 화면 하나 — go("files:month")처럼 "화면:묶음"으로 감
  //  뒤로가기(.back): 온 길로 돌아감(prevOf). 발주 화면의 Forecast 타일로 들어왔으면 발주로, 설정에서 들어왔으면 설정으로
  const PANE = { files: { month: "월별 자료", recipe: "레시피 · 품목 연결", conn: "구글 시트 연결 · 백업", kb: "쿠리 지식" }, report: { hlth: "GW 상황판", acc: "발주 정확도", learn: "학습 상태", req: "데이터 요청", bom: "BOM 검증", brain: "발주 두뇌" } };
  const paneCur = { files: "month", report: "hlth" }, TOP = new Set(["main", "inv", "rec", "set"]), prevOf = {};
  let curView = "main";
  const dockKeyOf = (v) => (v === "main" ? ($("pPrep").hidden ? (scope === "foh" ? "foh" : "order") : "prep") : v === "inv" ? "inv" : v === "rec" ? "rec" : "set");
  /* 12/5 KM 시안 (codexrui 대시보드 애니메이션 참고): 화면을 열 때 보이는 카드가 위에서부터 차례로 살짝 떠오르며 나타나고, 큰 금액은 0부터 올라감.
     한 번 열 때만 (입력·다시 그리기 때는 움직이지 않음) · 화면에 보이는 것만 16개까지 · '동작 줄이기' 설정이면 안 함 */
  const ENTER_SEL = ".tiles > :not([hidden]), .weekwrap, .banner, .frow, .risk86, .group > .cell, .hero, .card, .rc, .st-row, .lrow, .f-row, .catpane > section, .inv-row";
  const calmMotion = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  function enterIn(v) {
    if (!v || v.hidden || calmMotion()) return;
    const H = innerHeight; let i = 0;
    v.querySelectorAll(ENTER_SEL).forEach((el) => {
      if (i >= 16 || !(el.checkVisibility ? el.checkVisibility() : el.offsetParent) || el.closest(".rise")) return; /* 접힌 '더 보기' 안은 건너뜀 */
      const r = el.getBoundingClientRect(); if (r.top > H || r.bottom < 0) return;
      el.style.setProperty("--i", i++); el.classList.remove("rise"); void el.offsetWidth; el.classList.add("rise");
      el.addEventListener("animationend", () => { el.classList.remove("rise"); el.style.removeProperty("--i"); }, { once: true });
    });
    v.querySelectorAll("#tileFcSum, #orderBanner, .hero-num b").forEach((el) => { if (el.offsetParent) countUp(el); });
  }
  /* 글자 속 1,000 넘는 숫자(쉼표 포함)를 0부터 그 값까지 0.7초 동안 올림. 그사이 화면이 다시 그려져 글자가 바뀌면 멈춤 */
  function countUp(el) {
    const W = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [];
    for (let n; (n = W.nextNode());) if (/\d{1,3}(,\d{3})+/.test(n.nodeValue)) nodes.push({ n, t: n.nodeValue });
    if (!nodes.length) return;
    const t0 = performance.now(), D = 700, ease = (x) => 1 - Math.pow(1 - x, 3);
    const step = (now) => {
      const k = Math.min(1, (now - t0) / D), e = ease(k);
      for (const o of nodes) {
        if (!o.n.isConnected || (o.last != null && o.n.nodeValue !== o.last)) return;
        o.last = k < 1 ? o.t.replace(/\d{1,3}(,\d{3})+/g, (m) => Math.round(+m.replace(/,/g, "") * e).toLocaleString("en-US")) : o.t;
        o.n.nodeValue = o.last;
      }
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  let enterBoot = true;
  function go(dest, back) {
    const [to, cat] = String(dest).split(":");
    if (!views[to]) return;
    if (cat && PANE[to] && PANE[to][cat]) paneCur[to] = cat;
    if (!back && !TOP.has(to) && to !== curView && prevOf[curView] !== to) prevOf[to] = curView;
    curView = to;
    if (to === "report") xpAnim = true;
    Object.entries(views).forEach(([k, id]) => {
      const v = $(id); v.hidden = k !== to; v.classList.remove("push", "pop");
      if (k === to) { void v.offsetWidth; v.classList.add(back || TOP.has(to) ? "pop" : "push"); }
    });
    window.scrollTo(0, 0);
    if (PANE[to]) catSync();
    if (to === "main") renderMain();
    if (to === "forecast") renderForecast();
    if (to === "files" || (to === "report" && paneCur.report === "learn")) renderFiles(); /* 자료별 학습 상태(#learnState)는 renderFiles가 그림 */
    if (to === "report") { renderReport(); catSync(); if (paneCur.report === "bom") renderBom(); if (paneCur.report === "brain") renderBrain(); }
    if (to === "loc") renderLocEdit();
    if (to === "log") renderStockLog();
    if (to === "veg") renderVeg();
    if (to === "inv") renderInv();
    if (to === "rec") renderRec();
    if (to === "item") renderItem();
    if (to === "alerts") renderAlerts();
    if (to === "set") renderSet();
    if (to === "dev") renderDev();
    try { dockOn(dockKeyOf(to)); } catch (e) {}
    enterIn($(views[to]));
  }
  window.__go = go;
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-go]"); if (!b) return;
    const dest = b.dataset.go, to = dest.split(":")[0];
    if (b.classList.contains("back")) { go(prevOf[curView] || dest, true); return; }
    if (/^(files|loc|log|veg)$/.test(to) && curView !== "item") { unlock().then((ok) => ok && go(dest)); return; } // 자료 올리기·발주 설정 쪽은 버튼 비밀번호와 같은 번호 (예전 '데이터 파일' 잠금 그대로)
    go(dest);
  });
  // FOH 발주 (11/19 KM "발주 프랩 사이에 FOH 발주 탭 · 발주현황에서 넣는 품목인데 앱에 없던 품목 정리해서 · 발주품목순대로")
  //  품목 = 시트 master.foh (MIS 주문현황 10/19~11/17에서 발주 시트에 없는 품목, 업체 → 이름순 = 주문현황 순서). 재고 계산은 없음: 최근 발주(misOrder)와 오늘 발주 수량만.
  //  오늘 발주 수량은 BOH와 같은 input.오늘[MIS 품목명].o → [GW 전송]이 BOH와 같이 넣음(misItems·mis.js가 master.foh 코드도 봄). 요일 줄·GW 자동입력은 발주 탭 것을 그대로 씀
  const fohRows = () => (((db["master.foh"] || {}).rows) || []).filter((r) => r && r.name && r.code && !r.boh);
  const shortV = (v) => String(v || "").replace(/\((주|유)\)\s*/g, "").replace(/\s*인터내셔날|음료|판매|종합/g, "").trim();
  function setScope(x) {
    scope = x; const foh = x === "foh";
    $("fohWrap").hidden = !foh; cat = null; locSel = null; deptSel = null;
    if ($("tabOrder").getAttribute("aria-selected") === "true") $("mainTitle").textContent = foh ? "FOH 발주" : "BOH 발주";
    renderMain();
  }
  const fohCalc = (r) => !!r; // 11/19: FOH 품목은 모두 발주 시트 품목과 같은 카드·계산 (model). 아래 간단 목록은 이제 비어 있음
  function fohHist(code) { // 최근 MIS 주문현황에서 이 품목을 시킨 날·수량 (새것 먼저)
    const out = [];
    Object.keys(db).filter((k) => /^misOrder\.\d{4}-\d\d-\d\d$/.test(k)).sort().reverse().forEach((k) => {
      const q = (((db[k] || {}).rows) || []).filter((r) => r && String(r.code) === String(code)).reduce((a, r) => a + num(r.qty), 0);
      if (q > 0) out.push({ d: k.slice(9), q });
    });
    return out;
  }
  /* FOH 카드의 '지난번 · 4주 N번' (발주 카드와 쿠리 자료가 같은 값을 쓰게 한 곳에서) */
  const fohLast = (it) => { if (!it.foh) return null; const h = (it.codes || [it.code]).flatMap((c) => fohHist(c)).sort((a, b) => (a.d < b.d ? 1 : -1)); return h.length ? { d: h[0].d, q: h[0].q, n4: h.filter((x) => x.d >= addDays(TODAY, -28)).length } : null; };
  function renderFoh() {
    if (scope !== "foh" || $("fohWrap").hidden) return;
    if ($("fohList").contains(document.activeElement)) return; // 수량을 넣는 중엔 다시 그리지 않음 (다른 기기 저장이 와도 칸이 안 날아가게)
    const rows = fohRows().filter((r) => !fohCalc(r)), inp = todayInput();
    const q = $("q").value.trim().toLowerCase();
    const show = rows.filter((r) => (q ? r.name.toLowerCase().includes(q) || shortV(r.vendor).toLowerCase().includes(q) : (!cat || r.vendor === cat) && !locSel));
    if (!show.length) { $("fohList").innerHTML = ""; return; }
    const by = new Map(); show.forEach((r) => { if (!by.has(r.vendor)) by.set(r.vendor, []); by.get(r.vendor).push(r); });
    $("fohList").innerHTML = [...by].map(([v, list]) => `<div class="group"><div class="foh-v">${esc(shortV(v))} · ${list.length}</div>${list.map((r) => {
      const h = fohHist(r.code), o = (inp[r.name] || {}).o;
      const sub = h.length ? `최근 ${h.slice(0, 3).map((x) => `${mmdd(x.d)} ${x.q}`).join(" · ")}${h.length > 1 ? ` · 4주 ${h.filter((x) => x.d >= addDays(TODAY, -28)).length}번` : ""}` : "최근 발주 없음";
      return `<div class="foh-row"><div><div class="foh-n">${esc(r.name)}</div><div class="foh-s">${sub}</div></div><label class="foh-q"><input type="number" inputmode="numeric" min="0" step="1" placeholder="0" data-n="${esc(r.name)}" value="${num(o) > 0 ? esc(String(o)) : ""}" aria-label="${esc(r.name)} 오늘 발주"><span class="u">${esc(r.unit || "")}</span></label></div>`;
    }).join("")}</div>`).join("");
  }
  $("fohList").addEventListener("change", (e) => {
    const i = e.target.closest("input[data-n]"); if (!i) return;
    const name = i.dataset.n, v = i.value.trim(), q = v === "" ? 0 : Math.max(0, Math.round(num(v)));
    if (v !== "" && !isFinite(num(v))) { i.value = ""; return; }
    const all = { ...todayInput() }, rec = { ...(all[name] || {}) };
    if (q > 0) { rec.o = q; rec.foh = 1; all[name] = rec; } else { delete rec.o; if (Object.keys(rec).filter((k) => k !== "foh").length) all[name] = rec; else delete all[name]; }
    setKey("input." + TODAY, all);
    i.value = q > 0 ? String(q) : "";
    renderMis();
  });
  // ---------- 레시피 (12/1 KM "프랩과 인벤토리 탭 사이에 레시피 탭 · 라인/프랩 선택 · 사진이랑 간략하게 정리해서 한눈에") ----------
  //  목록 = 시트에 올린 가장 늦은 달의 레시피(line/prep) + 매장 레시피(customRecipes 중 months·until 없는 것, 같은 이름이면 매장 것). 계산에 쓰는 latestRecipes와 달리 지난 달에만 있던 메뉴는 안 보임
  //  사진 = recipe-img/map.json ("line:이름 열쇠" → 파일, build.py가 앱 안에 넣음). 본사 레시피 PDF(261127)의 완성 사진(Standard Plating · Standard Quality)만 잘라 둠 — 글자(만드는 법)는 넣지 않음. 사진 없는 레시피는 글자 칸
  //  분류 = 코드 앞 번호(4-2 → 파스타). 코드 '시즌-N' = 시즌, '매장' = 매장 레시피
  const REC_CAT = { line: { 1: "샐러드", 2: "애피타이저", 3: "피자", 4: "파스타", 5: "라이스", 6: "스테이크", 7: "사이드", 8: "디저트", 9: "브런치", 10: "키즈" }, prep: { 1: "오일", 2: "농산물", 3: "해산물", 4: "육류", 5: "공산품", 6: "소스", 7: "시즌", 8: "브런치" } };
  let recKind = "prep", recCatSel = "", recShown = []; /* 12/1 KM "프랩이 먼저": Prep | Line 순서, 처음엔 Prep */
  const recImg = /*RECIPE_IMG_MAP*/null || {}; /* build.py가 recipe-img/map.json을 넣음 */
  try { if (localStorage.getItem("recKind") === "line") recKind = "line"; } catch (e) {}
  const recKey = (s) => String(s || "").replace(/&amp;/g, "&").replace(/½/g, "1/2").toLowerCase().replace(/[^0-9a-z가-힣/]/g, "");
  function recList(kind) {
    let last = null;
    months().forEach((m) => { const f = mget(m)[kind]; if (f && Array.isArray(f.recipes) && f.recipes.length) last = f.recipes; });
    const map = new Map();
    (last || []).forEach((r) => { if (r && r.name) map.set(r.name, r); });
    ((db.customRecipes || {})[kind] || []).forEach((r) => { if (r && r.name && !r.months && !r.until) map.set(r.name, { ...r, store: true }); });
    return [...map.values()];
  }
  const recCatOf = (kind, r) => { const c = String(r.code || ""), m = c.match(/^(\d+)-/); if (m) return REC_CAT[kind][m[1]] || "기타"; if (/^시즌/.test(c)) return "시즌"; return r.store || c === "매장" ? "매장" : "기타"; };
  const recOrd = (r) => { const c = String(r.code || ""), m = c.match(/^(\d+)-(\d+)/), z = c.match(/^시즌-(\d+)/); return m ? +m[1] * 1000 + +m[2] : z ? 7000 + +z[1] : 99000; };
  const recPic = (kind, r) => (recImg && recImg[kind + ":" + recKey(r.name)]) || "";
  const recTitle = (r) => String(r.short || "").trim() || r.name;
  const recCode = (r) => String(r.code || "").replace(/^시즌-/, "S");
  // 조리 시간 (12/1 KM "라인 메뉴 시간 관련도 써줘"): 레시피 PDF 조리 순서에서 '분·초'가 든 줄. 새로 올린 PDF는 parseRecipePdf가 r.time에 넣고,
  //  11월 PDF는 시트 recipeTime.line(레시피 이름 열쇠 → 줄 목록)에 넣어 둠. 카드엔 기구별 첫 시간(오븐 2분 30초 ×2 · 프라이어 45초), 스테이크는 두께표의 총 시간
  const REC_EQ = [[/오븐/, "오븐"], [/프라이어|기름에/, "프라이어"], [/그리들/, "그리들"], [/차\s*그릴|그릴드|그릴에서|그릴하/, "그릴"], [/전자레인지/, "전자레인지"], [/파니니\s*기계/, "파니니"], [/얼음물/, "얼음물"], [/끓는\s*물|물이\s*끓으면|데친다|데쳐/, "끓는 물"], [/용액|침지/, "침지"], [/해동/, "해동"], [/약\s*불|센\s*불|중\s*불/, "불"]]; /* 12/1: 프랩 세척·침지가 '해동'으로 붙던 것 고침 */
  const REC_T = /(\d+\s*[~∼]\s*\d+\s*(?:분|초)|\d+\s*분\s*\d+\s*초|\d+(?:\.\d+)?\s*분|\d+\s*초)(?:\s*[~∼]\s*\d+\s*(?:분|초))?/g;
  const recTimeLines = (r, kind) => { const own = Array.isArray(r.time) && r.time.length ? r.time : (((db.recipeTime || {})[kind || "line"] || {})[recKey(r.name)]) || []; return own.map((t) => String(t).replace(/\(\s*\d+\s*[˚°]?\s*[F℉]\s*\)\s*˚?/g, "").replace(/˚/g, "").replace(/^\[?\s*\d+\s*\.(?!\d)\s*/, "").replace(/^\[(.*)\]$/, "$1").replace(/\s+/g, " ").trim()).filter((t, i, a) => t && a.indexOf(t) === i); };
  const recThick = (t) => { const m = /^(\d[\d.]*\s*~\s*\d[\d.]*\s*cm)\s+(.+?)\s+(\d+초)\s+(\S+)\s+(\d+분\s*±\s*α)$/.exec(t); return m ? { cm: m[1].replace(/\s/g, ""), cook: m[2], side: m[3], rest: m[4], total: m[5].replace(/\s/g, "") } : null; };
  const recEqOf = (t) => (REC_EQ.find(([re]) => re.test(t)) || [])[1] || "";
  function recTimeSum(r, kind) {
    const lines = recTimeLines(r, kind); if (!lines.length) return [];
    const th = lines.map(recThick).filter(Boolean);
    if (th.length) { const n = th.map((x) => parseInt(x.total, 10)).sort((a, b) => a - b); return [`총 ${n[0] === n[n.length - 1] ? n[0] : n[0] + "~" + n[n.length - 1]}분±α`]; }
    // 시간마다 바로 앞에 나온 기구(없으면 뒤의 기구)에 붙임. 레스팅·'~후'·'~이상 옆면'은 조리 시간이 아니라 뺌. '다시 같은 시간'이면 ×2 (피자 반 바퀴)
    const out = new Map(); let lastEq = "";
    lines.forEach((t) => {
      const eqs = []; REC_EQ.forEach(([re, n]) => { const g = new RegExp(re.source, "g"); let m; while ((m = g.exec(t))) eqs.push({ i: m.index, n }); });
      eqs.sort((x, y) => x.i - y.i);
      let m; const g = new RegExp(REC_T.source, "g");
      while ((m = g.exec(t))) {
        const after = t.slice(m.index + m[0].length, m.index + m[0].length + 8), a = m[0].replace(/\s+/g, " ");
        if (/^\s*(간|씩)?\s*(레스팅|후|이상)/.test(after)) continue;
        const eq = (eqs.filter((e) => e.i < m.index).pop() || eqs[0] || {}).n || (/다시/.test(t) ? lastEq : "");
        if (!eq) continue;
        const cur = out.get(eq);
        if (!cur) out.set(eq, { a, x: 1 }); else if (cur.a === a && /다시/.test(t.slice(0, m.index))) cur.x = 2;
      }
      if (eqs.length) lastEq = eqs[eqs.length - 1].n;
    });
    return [...out].map(([eq, v]) => `${eq} ${v.a}${v.x > 1 ? " ×2" : ""}`).slice(0, 3);
  }
  const recTimeHtml = (t) => esc(t).replace(/(\d+\s*[~∼]\s*\d+\s*(?:분|초)|\d+\s*분\s*\d+\s*초|\d+(?:\.\d+)?\s*분|\d+\s*초)((?:\s*[~∼]\s*\d+\s*(?:분|초))?)/g, "<b>$1$2</b>").replace(/(\d+\s*℃)/g, "<em>$1</em>");

  // 포인트 (12/1 KM "레시피별로 포인트 되는 부분 · 두께나 길이든"): 크기 = 조리 순서에서 숫자 치수(0.5cm 두께 · 1cm*1cm 다이스 · 8등분)가 든 줄,
  //  주의 = PDF Critical Control Points 줄(모든 메뉴에 붙는 '모든 재료가 잘 보이게 플레이팅'은 뺌). 새 PDF는 parseRecipePdf의 r.size·r.ccp, 11월 것은 시트 recipePoint
  const REC_DIM = /(\d+(?:\.\d+)?\s*(?:cm|mm|㎝|㎜)(?:\s*[*x×]\s*\d+(?:\.\d+)?\s*(?:cm|mm|㎝|㎜))?|\d+\s*등분)/i;
  const REC_PT_SKIP = /^모든 재료가 잘 보일 수 있도록 플레이팅\s*한다\.?$/;
  const recPtClean = (t) => String(t).replace(/\(\s*\d+\s*[˚°]?\s*[F℉]\s*\)\s*˚?/g, "").replace(/˚/g, "").replace(/^\[?\s*\d+\s*\.(?!\d)\s*/, "").replace(/^\[(.*)\]$/, "$1").replace(/\s+/g, " ").trim();
  function recPoints(r, kind) {
    const st = (((db.recipePoint || {})[kind] || {})[recKey(r.name)]) || {};
    const uniq = (a) => a.map(recPtClean).filter((t, i, x) => t && x.indexOf(t) === i);
    const size = uniq(Array.isArray(r.size) ? r.size : st.s || []).filter((t) => REC_DIM.test(t));
    const ccp = uniq(Array.isArray(r.ccp) ? r.ccp : st.c || []).filter((t) => !REC_PT_SKIP.test(t) && !size.includes(t));
    return { size, ccp };
  }
  function recDims(r, kind) { /* 자르는 치수: 두께·다이스·간격·크기·길이·사이즈가 붙은 치수, 가로×세로, N등분 ('밑동 0.3cm 제거'·'지름 5cm 이상' 같은 조건 치수는 뺌) */
    const out = [];
    for (const t of recPoints(r, kind).size) {
      const g = new RegExp(REC_DIM.source, "gi"); let m;
      while ((m = g.exec(t))) {
        const after = t.slice(m.index + m[0].length).trim(), w = (/^(?:의\s*)?(두께|다이스|간격|크기|길이|사이즈)/.exec(after) || [])[1] || "";
        const c = (m[0].replace(/\s*[*x×]\s*/g, "×").replace(/\s+/g, "") + (w ? " " + w : "")).trim();
        if ((w || /[*x×]|등분/.test(m[0])) && !out.includes(c)) out.push(c);
      }
    }
    return out;
  }
  const recDimChip = (r, kind) => recDims(r, kind)[0] || "";
  const recDimHtml = (t) => esc(t).replace(new RegExp(REC_DIM.source, "gi"), (x) => `<b>${x.replace(/\s*[*x×]\s*/g, "×")}</b>`);
  // 조리 과정 (12/1 KM "조리과정까지 1. 2.로"): PDF 조리 순서 그대로 번호 목록. 새 PDF는 r.steps·r.plate, 11월 것은 시트 recipePoint의 p(순서)·pl(그릇)
  function recSteps(r, kind) {
    const st = (((db.recipePoint || {})[kind] || {})[recKey(r.name)]) || {};
    const steps = (Array.isArray(r.steps) && r.steps.length ? r.steps : st.p || []).map((t) => String(t).replace(/\(\s*\d+\s*[˚°]?\s*[F℉]\s*\)\s*˚?/g, "").replace(/˚/g, "").replace(/\s+/g, " ").trim()).filter(Boolean);
    return { steps, plate: String(r.plate || st.pl || "").trim() };
  }
  const recHl = (t) => recTimeHtml(t).replace(new RegExp(REC_DIM.source, "gi"), (x) => `<b>${x.replace(/\s*[*x×]\s*/g, "×")}</b>`);
  function renderRec() {
    document.querySelectorAll("#recSeg [data-rk]").forEach((b) => b.setAttribute("aria-selected", b.dataset.rk === recKind));
    const kind = recKind, all = recList(kind).sort((a, b) => recOrd(a) - recOrd(b) || a.name.localeCompare(b.name));
    const q = recKey($("recQ").value);
    const hit = (r) => !q || [r.name, r.short, r.code, ...(r.ing || []).map((x) => x && x.n)].some((s) => recKey(s).includes(q));
    const cats = []; all.forEach((r) => { const c = recCatOf(kind, r); if (!cats.includes(c)) cats.push(c); });
    if (recCatSel && !cats.includes(recCatSel)) recCatSel = "";
    /* 12/1 KM "상단 카테고리 카드 삭제": 분류 칩 없앰 → 목록은 분류 제목으로만 나눔 */
    recShown = all.filter((r) => hit(r) && (!recCatSel || recCatOf(kind, r) === recCatSel));
    const pics = recShown.filter((r) => recPic(kind, r)).length;
    $("recN").textContent = all.length ? `${kind === "line" ? "Line" : "Prep"} ${all.length}개` : "";
    if (!all.length) { $("recBody").innerHTML = `<div class="empty">아직 ${kind === "line" ? "Line" : "Prep"} 레시피가 없어요<br>설정 › 월별 자료에서 레시피 PDF를 올리면 보여요</div>`; return; }
    if (!recShown.length) { $("recBody").innerHTML = `<div class="empty">'${esc($("recQ").value.trim())}'에 맞는 레시피가 없어요</div>`; return; }
    const card = (r) => {
      const i = recShown.indexOf(r), pic = recPic(kind, r), t = recTitle(r), ing = (r.ing || []).filter((x) => x && x.n);
      const yl = String(r.yield || "").replace(/\s*\(.*$/, "").trim(), meta = kind === "prep" ? [/\d/.test(yl) ? `수율 ${yl}` : "", num(r.shelf) > 0 ? `쉘프라이프 ${num(r.shelf)}일` : ""].filter(Boolean) /* 12/1 KM "보관 3일 말고 쉘프라이프 3일" */ : [], tms = recTimeSum(r, kind), dim = recDimChip(r, kind); /* 카드는 짧게: "As needed" 수율은 빼고 괄호 설명은 자세히 보기에서만 */
      return `<button type="button" class="rc" data-ri="${i}">
        <span class="rc-ph ${kind}${pic ? "" : " none"}">${pic ? `<img src="recipe-img/${esc(pic)}.webp" alt="" loading="lazy" decoding="async">` : `<span class="rc-ini" aria-hidden="true">${esc(t.slice(0, 1))}</span>`}${r.code ? `<span class="rc-code">${esc(recCode(r))}</span>` : ""}</span>
        <span class="rc-tx"><span class="rc-c2">${esc(recCode(r) || "·")}</span><span class="rc-t">${esc(t)}</span><span class="rc-e">${t !== r.name ? esc(r.name) : ""}</span>
        <span class="rc-tags">${meta.map((m) => `<i>${esc(m)}</i>`).join("")}${tms.map((m) => `<i class="tm">${esc(m)}</i>`).join("")}${dim ? `<i class="dm">${esc(dim)}</i>` : ""}</span>
        <span class="rc-i">${ing.length ? esc(ing.slice(0, 4).map((x) => x.n).join(" · ")) + (ing.length > 4 ? ` <b>+${ing.length - 4}</b>` : "") : "재료 정보 없음"}</span></span>
      </button>`;
    };
    const grouped = !q && !recCatSel;
    $("recBody").innerHTML = grouped
      ? cats.map((c) => { const list = recShown.filter((r) => recCatOf(kind, r) === c); return `<div class="rec-g"><div class="sect"><span>${esc(c)}</span><span class="rec-gn">${list.length}</span></div><div class="rec-grid">${list.map(card).join("")}</div></div>`; }).join("")
      : `<div class="rec-grid">${recShown.map(card).join("")}</div>`;
    $("recBody").dataset.pics = String(pics);
    $("recBody").classList.toggle("nopic", !Object.keys(recImg).length); /* 사진 파일이 하나도 없으면(12/1 사진 없이 배포) 사진 칸 없이 글자 카드 */
  }
  // 12/1 KM "주의가 아래로 · 폰 화면 하나에" → 이어서 "글이 많으면 가독성 너무 떨어져 · 전체 시각적 글 정렬":
  //  글자를 0.8배까지 줄이던 것을 그만두고(최소 0.92배), 글 양 자체를 덜 무겁게 보이게 함:
  //   ① 글 시작선은 두 곳뿐 — 왼쪽 끝(제목·칩·소제목·재료·두께표)과 번호 오른쪽(그릇·크기·조리 순서·주의 글)
  //   ② 조리 순서의 긴 괄호·[ ] ·※ 설명은 본문에서 떼어 아래 작은 회색 줄로 (본문이 짧아져 한눈에)
  //   ③ 위생 처리·손 세척·라벨 부착 같은 마무리 순서는 흐리게
  //   ④ 재료는 1열, 이름의 (엑스포)·(홀) 같은 괄호는 작게, 무게(굵게)가 오른쪽 끝에 오도록
  //   ⑤ 닫기 버튼은 스크롤해도 제자리, 아래에 더 있으면 아래쪽이 흐려짐
  const recSplit = (t) => {
    const notes = [];
    let main = String(t).replace(/\s*[\[(（]([^\[\]()（）]{8,})[\])）]\s*/g, (m, x) => { notes.push(x.trim()); return " "; })
      .replace(/\s*※\s*(.+)$/, (m, x) => { notes.push(x.trim()); return ""; }).replace(/\s+/g, " ").trim();
    if (!main || /^[.,]$/.test(main)) main = notes.shift() || String(t);
    return { main, notes };
  };
  const REC_GEN = /위생\s*처리|손을\s*세척|라벨을?\s*부착/; /* 위생·라벨 같은 마무리 순서만 흐리게 (스테이크 시즈닝처럼 여러 메뉴 공통이어도 실제 조리 순서는 그대로) */
  const recIngName = (n) => esc(n).replace(/\s*(\([^)]*\))\s*$/, (m, x) => ` <small>${x}</small>`);
  function recOpen(r) {
    const dlg = $("recDlg"); if (!dlg || !r) return;
    const kind = recKind, pic = recPic(kind, r), t = recTitle(r), ing = (r.ing || []).filter((x) => x && x.n);
    const tms = recTimeSum(r, kind), { ccp } = recPoints(r, kind), dims = recDims(r, kind), { steps, plate } = recSteps(r, kind);
    const th = recTimeLines(r, kind).map(recThick).filter(Boolean);
    const tags = [recCatOf(kind, r), r.code ? recCode(r) : "", kind === "prep" && /\d/.test(r.yield || "") ? `수율 ${r.yield}` : "", kind === "prep" && num(r.shelf) > 0 ? `쉘프라이프 ${num(r.shelf)}일` : "", r.store ? "매장 레시피" : ""].filter(Boolean);
    // 재료는 1열: 2열은 긴 이름이 좁은 칸에서 끊겨 읽기 어려웠음(12/1) — 이름 왼쪽 · 무게(굵게) 오른쪽 끝 · 양은 그 앞에 작게
    const amt = (x) => { const w = String(x.w || "").trim(), v = String(x.v || "").trim(); return w ? `${v ? `<small>${esc(v)}</small>` : ""}<b>${esc(w)}</b>` : `<b class="v">${esc(v)}</b>`; };
    const secAt = steps.findIndex((x) => /^<.*>$/.test(x)), main = secAt > 0 ? steps.slice(0, secAt) : steps, rest = secAt > 0 ? steps.slice(secAt) : [];
    const li = (x) => { const m = /^(\d+)\.\s*(.*)$/.exec(x), body = m ? m[2] : x, sp = recSplit(body), g = REC_GEN.test(body);
      return `<li${g ? ' class="gen"' : ""}><span class="no">${m ? m[1] : ""}</span><div><p>${recHl(sp.main)}</p>${sp.notes.map((n) => `<p class="nt">${recHl(n)}</p>`).join("")}</div></li>`; };
    const groups = []; let grp = null;
    rest.forEach((x) => { const sec = /^<\s*(.*?)\s*>$/.exec(x); if (sec) { grp = { h: sec[1].replace(/_\s*/g, " · "), l: [] }; groups.push(grp); } else if (grp) grp.l.push(x); });
    dlg.innerHTML = `<button type="button" class="rs-x" aria-label="닫기"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <form method="dialog" class="rs">
      ${pic ? `<div class="rs-ph ${kind}"><img src="recipe-img/${esc(pic)}.webp" alt="${esc(t)} 사진"></div>` : ""}
      <div class="rs-hd"><h3>${esc(t)}</h3>${t !== r.name ? `<p>${esc(r.name)}</p>` : ""}
        <div class="rs-tags">${tags.map((x, i) => `<i${i ? "" : ' class="k"'}>${esc(x)}</i>`).join("")}${tms.map((x) => `<i class="tm">${esc(x)}</i>`).join("")}</div></div>
      ${plate || dims.length ? `<div class="rs-info">${plate ? `<div class="rs-row"><span class="g">그릇</span><span>${esc(plate)}</span></div>` : ""}${dims.length ? `<div class="rs-row"><span class="g">크기</span><span class="rs-dims">${dims.slice(0, 6).map((x) => `<b>${esc(x)}</b>`).join("")}</span></div>` : ""}</div>` : ""}
      ${th.length ? `<div class="rs-h">두께별 굽기</div><div class="rs-th"><div class="rs-th-r hd"><span>두께</span><span>옆면</span><span>레스팅</span><span>총</span></div>${th.map((x) => `<div class="rs-th-r"><span>${esc(x.cm)}</span><span>${esc(x.side)}</span><span>${esc(x.rest)}</span><b>${esc(x.total)}</b><small>굽기 ${esc(x.cook.replace(/\+/g, " + "))}</small></div>`).join("")}</div>` : ""}
      ${ing.length ? `<div class="rs-h">재료 <span>${ing.length}</span></div><div class="rs-ing">${ing.map((x) => `<div><span class="n">${recIngName(x.n)}</span><span class="a">${amt(x)}</span></div>`).join("")}</div>` : ""}
      ${main.length ? `<div class="rs-h">조리 과정 <span>${main.filter((x) => /^\d+\./.test(x)).length}</span></div><ol class="rs-ol">${main.map(li).join("")}</ol>` : ""}
      ${groups.map((g) => `<details class="rs-more"><summary>${esc(g.h)}</summary><ol class="rs-ol">${g.l.map(li).join("")}</ol></details>`).join("")}
      ${ccp.length ? `<div class="rs-h cc">주의 <span>${ccp.length}</span></div><ul class="rs-cc">${ccp.map((x) => `<li><span class="g"></span><p>${recHl(x)}</p></li>`).join("")}</ul>` : ""}
    </form>`;
    dlg.showModal(); const f = dlg.querySelector("form"); f.tabIndex = -1; f.focus();
    // 한 화면 맞춤은 조금만(1 → 0.92): 더 줄이면 읽기 어려움(12/1 KM). 넘치면 안에서 스크롤, 아래가 흐려져 더 있음을 알림
    let rf = 1; f.style.setProperty("--rf", rf);
    while (f.scrollHeight > f.clientHeight + 1 && rf > 0.92) { rf = Math.round((rf - 0.04) * 100) / 100; f.style.setProperty("--rf", rf); }
    f.dataset.rf = String(rf); f.dataset.fit = f.scrollHeight > f.clientHeight + 1 ? "0" : "1";
    const more = () => dlg.classList.toggle("more", f.scrollTop + f.clientHeight < f.scrollHeight - 4);
    f.scrollTop = 0; more(); f.addEventListener("scroll", more, { passive: true }); f.addEventListener("toggle", more, true);
  }
  $("recSeg").addEventListener("click", (e) => {
    const b = e.target.closest("[data-rk]"); if (!b || b.dataset.rk === recKind) return;
    recKind = b.dataset.rk; recCatSel = ""; try { localStorage.setItem("recKind", recKind); } catch (err) {}
    renderRec(); window.scrollTo(0, 0);
  });
  $("recQ").addEventListener("input", () => renderRec());
  $("recBody").addEventListener("click", (e) => { const b = e.target.closest(".rc[data-ri]"); if (b) recOpen(recShown[+b.dataset.ri]); });
  $("recBody").addEventListener("error", (e) => { const im = e.target; if (im && im.tagName === "IMG") { const ph = im.closest(".rc-ph"); if (ph) ph.classList.add("none"); im.remove(); } }, true);
  $("recDlg").addEventListener("click", (e) => { if (e.target === $("recDlg") || e.target.closest(".rs-x")) $("recDlg").close(); }); /* 바깥(어두운 곳)이나 닫기 버튼 */
  const tabs = [["tabOrder", "pOrder", "BOH 발주"], ["tabPrep", "pPrep", "프랩량 계산"]];
  tabs.forEach(([t]) => $(t).addEventListener("click", () => {
    tabs.forEach(([t2, p2, title]) => { const on = t2 === t; $(t2).setAttribute("aria-selected", on); $(p2).hidden = !on; if (on) $("mainTitle").textContent = title; });
    if (t === "tabPrep") renderPrep();
  }));

  // ---------- 리포트·자료 화면의 묶음(.catpane): 설정에서 고른 묶음 하나만 보이고 제목도 그 이름 (11/28 분류 카드 없앰). 데이터 요청은 요청·옵션 비율이 없으면 "요청할 자료가 없어요" ----------
  function catSync() {
    Object.keys(PANE).forEach((v) => {
      $(views[v]).querySelectorAll(".catpane").forEach((p) => { p.hidden = p.dataset.cat !== paneCur[v]; });
      const h = $(v + "Title"); if (h) h.textContent = PANE[v][paneCur[v]];
    });
    const req = $("v-report").querySelector('.catpane[data-cat="req"]');
    if (req) { const has = [...req.querySelectorAll("#rReqH, #rSharesH")].some((x) => !x.hidden); const em = req.querySelector(".catempty"); if (em) em.hidden = has; }
  }
  catSync();
  $("preBtn")?.addEventListener("click", () => { setPre(!preMode); renderMain(); });
  $("stPreRow")?.addEventListener("click", () => { setPre(!preMode); syncPreRow(); renderMain(); toast(`사전발주 ${preMode ? "ON · 발주 화면이 사전발주로 바뀌었어요" : "OFF"}`); });
  function syncPreRow() { const r = $("stPreRow"), b = $("stPre"); if (!r || !b) return; r.setAttribute("aria-pressed", preMode); b.textContent = preMode ? "ON" : "OFF"; b.className = "st-badge" + (preMode ? "" : " soft"); }
  // 맨 위로 (11/20 KM "맨 위로 버튼 좋은데"): 화면을 한 화면 반 넘게 내리면 독 위 오른쪽에 [↑ 맨 위로] + 지금 보는 품목 순번(발주·FOH 목록에서만)
  (() => {
    const btn = $("toTop"), pos = $("toTopPos"); if (!btn) return; let raf = 0;
    const upd = () => { raf = 0; const show = scrollY > innerHeight * 1.5 && !document.querySelector("dialog[open]"); btn.classList.toggle("on", show); if (pos) { let t = ""; if (show && !$("v-main").hidden && !$("pOrder").hidden) { const cells = [...document.querySelectorAll("#orderList .cell[data-key]")]; const i = cells.findIndex((c) => c.getBoundingClientRect().bottom > 90); if (cells.length && i >= 0) t = `${i + 1} / ${cells.length}`; } pos.textContent = t; pos.classList.toggle("on", !!t); } };
    addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true });
    btn.addEventListener("click", () => { scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); });
  })();

  // ---------- 홈 화면에 추가 안내 (11/19 KM "링크로 처음 켜면 홈 화면 추가 팝업, 갤럭시·아이폰") ----------
  //  홈 화면 앱으로 연 게 아니면(standalone 아님) 처음 한 번 띄움. [나중에]면 7일 뒤 다시. ?a2hs=1이면 늘 띄움(확인용)
  //  갤럭시 크롬·삼성 인터넷: 브라우저가 설치 창을 줄 수 있으면(beforeinstallprompt) [홈 화면에 추가] 한 번으로, 아니면 메뉴 순서 안내
  //  아이폰: 사파리 [공유] → [홈 화면에 추가] → "웹 앱으로 열기" 켜기(알림 받으려면 필요). 카카오톡 안 브라우저는 추가가 안 돼 다른 브라우저로 열게 안내
  let a2hsEvt = null;
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); a2hsEvt = e; const b = document.querySelector("#a2hsDlg [data-act=install]"); if (b) b.hidden = false; });
  addEventListener("appinstalled", () => { try { localStorage.setItem("a2hs", "done"); } catch (e) {} const d = $("a2hsDlg"); if (d && d.open) d.close(); toast("홈 화면에 추가했어요"); });
  try { if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {}); } catch (e) {} // 갤럭시에서 설치 창이 뜨는 조건 (sw.js는 order.html을 건드리지 않음)
  function a2hsShow(force) {
    const ua = navigator.userAgent || "", standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
    if (standalone && !force) return;
    let st = ""; try { st = localStorage.getItem("a2hs") || ""; } catch (e) {}
    if (!force && (st === "done" || (/^\d+$/.test(st) && Date.now() - +st < 7 * 864e5))) return;
    const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
    const kakao = /KAKAOTALK/i.test(ua), inapp = kakao || /NAVER|Instagram|FBAN|FBAV|Line\//i.test(ua), samsung = /SamsungBrowser/i.test(ua), iosOther = ios && /CriOS|FxiOS|EdgiOS|Whale/i.test(ua);
    if (!ios && !android && !force) return; // PC에선 안 띄움
    const step = (n, t) => `<div class="a2-st"><i>${n}</i><span>${t}</span></div>`;
    let body = "", btn = "";
    if (inapp) body = `<p class="md-sub a2-warn">${kakao ? "카카오톡" : "앱"} 안에서 연 화면은 홈 화면에 추가가 안 돼요</p>` + (ios ? step(1, "오른쪽 아래 <b>⋯</b> 누르기") + step(2, "<b>Safari로 열기</b>") + step(3, "열린 사파리에서 이 안내대로 추가") : step(1, "오른쪽 아래 <b>⋮</b> 또는 <b>⋯</b> 누르기") + step(2, "<b>다른 브라우저로 열기</b> (Chrome·삼성 인터넷)") + step(3, "열린 브라우저에서 이 안내대로 추가"));
    else if (ios && !iosOther) body = step(1, "화면 아래 <b>공유</b> <span class=a2-ic>⬆︎</span> 누르기") + step(2, "아래로 내려 <b>홈 화면에 추가</b>") + step(3, "<b>웹 앱으로 열기</b> 켠 채로 <b>추가</b>");
    else if (ios) body = step(1, "주소창 오른쪽 <b>공유</b> <span class=a2-ic>⬆︎</span> 누르기") + step(2, "<b>홈 화면에 추가</b>") + step(3, "<b>추가</b>");
    else if (samsung) body = step(1, "아래 <b>≡</b> 메뉴 누르기") + step(2, "<b>현재 페이지 추가</b> → <b>홈 화면</b>") + step(3, "<b>추가</b>");
    else body = step(1, "오른쪽 위 <b>⋮</b> 누르기") + step(2, "<b>홈 화면에 추가</b> 또는 <b>앱 설치</b>") + step(3, "<b>설치</b> · <b>추가</b>");
    if (!ios && !inapp) btn = `<button type="button" class="md-ok" data-act="install"${a2hsEvt ? "" : " hidden"}>홈 화면에 추가</button>`;
    const dlg = $("a2hsDlg"); if (!dlg || !dlg.showModal || dlg.open) return;
    dlg.innerHTML = `<form method="dialog"><div class="a2-head"><img src="icons/order-192.png?v=8" alt="" width="52" height="52"><div><h3>홈 화면에 추가</h3><p class="md-sub">앱처럼 바로 열고, 알림도 받을 수 있어요</p></div></div><div class="a2-steps">${body}</div><div class="md-btns a2-btns"><button value="later" class="md-no">나중에</button>${btn}</div></form>`;
    dlg.querySelector("[data-act=install]")?.addEventListener("click", async () => { if (!a2hsEvt) return; a2hsEvt.prompt(); try { const r = await a2hsEvt.userChoice; if (r && r.outcome === "accepted") { try { localStorage.setItem("a2hs", "done"); } catch (er) {} dlg.close("install"); } } catch (er) {} a2hsEvt = null; });
    dlg.addEventListener("close", () => { if (dlg.returnValue !== "install") { try { if (localStorage.getItem("a2hs") !== "done") localStorage.setItem("a2hs", String(Date.now())); } catch (e) {} } }, { once: true });
    dlg.returnValue = ""; dlg.showModal(); const f = dlg.querySelector("form"); f.tabIndex = -1; f.focus(); // 첫 버튼에 초점 테두리가 안 생기게
  }
  setTimeout(() => { if (!document.querySelector("dialog[open]")) a2hsShow(/[?&]a2hs=1/.test(location.search)); }, 1800);

  // ---------- 하단 독: 발주 · FOH 발주 · 프랩 · 인벤토리 · 설정 (11/28: 7개 → 5개) ----------
  // 11/12 KM 화면: 아이폰에서 숫자를 입력하고 키보드를 닫으면 하단 독이 키보드가 있던 자리(화면 중간)에 떠서 내용을 가림 (iOS 고정 위치 버그)
  //  → 키보드가 떠 있는 동안은 독을 숨기고, 입력이 끝나면 화면 위치를 한 번 다시 잡아 독을 바닥으로 돌려놓음
  (() => {
    const dk = $("dock"), vv = window.visualViewport;
    const kbOpen = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && (!vv || window.innerHeight - vv.height > 120); };
    // 11/29 KM 화면(아이폰): 키보드를 닫은 뒤에도 독·[맨 위로]가 키보드 높이만큼 위에 떠 있음 — 고정 위치의 기준(레이아웃 뷰포트)이 실제로 보이는 화면(visualViewport)보다 짧게 남는 iOS 버그.
    //  → 보이는 화면 아래 끝과 기준의 아래 끝 차이(vvShift)만큼 고정 요소를 끌어내림. 차이가 없으면 0(다른 기기는 그대로). 키보드가 떠 있는 동안은 독을 숨기므로 0
    const shift = () => { if (!vv) return; const d = kbOpen() ? 0 : Math.round(vv.offsetTop + vv.height - window.innerHeight); document.documentElement.style.setProperty("--vvShift", (d >= 2 && d < 600 ? d : 0) + "px"); }; /* 12/6 KM 화면(설정, 10:27): 독이 화면 중간에 뜸 — 키보드·확대 중에 잰 음수(위로 올림)가 남았음 → 아래로 끌어내리는 쪽만 씀 */
    const sync = () => { dk.classList.toggle("kb", kbOpen()); shift(); };
    document.addEventListener("focusin", () => setTimeout(sync, 250));
    document.addEventListener("focusout", () => setTimeout(() => { sync(); if (!kbOpen()) window.scrollTo(window.scrollX, window.scrollY); setTimeout(sync, 350); }, 120));
    if (vv) { vv.addEventListener("resize", sync); vv.addEventListener("scroll", shift); }
    window.addEventListener("scroll", shift, { passive: true });
    let tq = 0; document.addEventListener("touchend", () => { clearTimeout(tq); tq = setTimeout(sync, 300); }, { passive: true }); /* 12/6: 손을 뗄 때마다 한 번 다시 잼(이벤트를 놓친 값이 남지 않게) */
    window.addEventListener("pageshow", sync); document.addEventListener("visibilitychange", () => { if (!document.hidden) sync(); });
  })();
  const dockOn = (k) => document.querySelectorAll("#dock [data-dock]").forEach((b) => { if (b.dataset.dock === k) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  $("dock").addEventListener("click", (e) => {
    const b = e.target.closest("[data-dock]"); if (!b) return;
    const k = b.dataset.dock;
    if (k === "order" || k === "prep" || k === "foh") {
      const was = $("v-main").hidden ? null : dockKeyOf("main");
      if ($("v-main").hidden) go("main");
      $(k === "prep" ? "tabPrep" : "tabOrder").click();
      setScope(k === "foh" ? "foh" : "boh");
      if (k !== "prep") try { localStorage.setItem(LS_START, k === "foh" ? "foh" : "boh"); } catch {} /* 12/10 KM: 이 폰이 마지막으로 고른 BOH·FOH로 다음에 켜짐 */
      window.scrollTo(0, 0); dockOn(k);
      if (was && was !== k) requestAnimationFrame(() => enterIn($(k === "prep" ? "pPrep" : "pOrder"))); /* 발주·FOH·프랩 사이를 옮기면 아래 목록만 차례로 */
      return;
    }
    go(k); dockOn(k);
  });
  // 12/10 KM "FOH 탭 키는 사람들은 그냥 항상 FOH로 바로 켜지게 고정": 이 폰에서 마지막으로 [FOH 발주]를 눌렀으면 켤 때 FOH 발주로 시작
  //  ([BOH 발주]를 누르면 다시 BOH로 시작. 프랩·인벤토리·설정은 바꾸지 않음). 폰마다 따로(localStorage), 시트엔 안 씀
  try { if (localStorage.getItem(LS_START) === "foh") { scope = "foh"; $("fohWrap").hidden = false; $("mainTitle").textContent = "FOH 발주"; dockOn("foh"); } } catch {}
  // 타일·줄·뒤로가기 같은 다른 길로 화면이 바뀌어도 하단 메뉴 표시는 go()가 맞춤 (dockKeyOf)

  // ---------- 행간: 2줄 이상인 글만 150% (1줄은 auto) ----------
  // 같은 글도 화면 폭에 따라 줄 수가 달라서, 그려진 뒤 실제 줄 수를 재서 data-ml을 붙임
  (() => {
    const inl = (el) => getComputedStyle(el).display === "inline";
    function lineMarks() {
      const todo = [];
      document.querySelectorAll(".app *, .toast").forEach((el) => {
        if (/^(SCRIPT|STYLE|SVG|PATH|INPUT|SELECT|OPTION|TEXTAREA|BR)$/i.test(el.tagName)) return;
        if (!el.offsetParent || inl(el)) return;
        let text = false;
        for (const n of el.childNodes) {
          if (n.nodeType === 3 && n.textContent.trim()) text = true;
          else if (n.nodeType === 1 && !inl(n)) return;
        }
        if (!text) return;
        const r = document.createRange(); r.selectNodeContents(el);
        const fs = parseFloat(getComputedStyle(el).fontSize) || 14, tops = [];
        for (const b of r.getClientRects()) { if (b.height < 1) continue; if (!tops.some((t) => Math.abs(t - b.top) < fs * 0.6)) tops.push(b.top); }
        todo.push([el, tops.length >= 2]);
      });
      todo.forEach(([el, m]) => { if (m !== el.hasAttribute("data-ml")) el.toggleAttribute("data-ml", m); });
    }
    let t = 0; const later = () => { clearTimeout(t); t = setTimeout(lineMarks, 150); };
    new MutationObserver(later).observe(document.body, { childList: true, subtree: true, characterData: true });
    addEventListener("resize", later);
    if (document.fonts) document.fonts.ready.then(later);
    later();
  })();

  // ---------- 메인 상단 ----------
  function renderTop() {
    // 날짜 아래 발주 상태: 일요일 발주 없음, 14:30 전 발주 가능, 지나면 발주 마감
    const nowH = new Date().getHours() + new Date().getMinutes() / 60;
    const st = dow(TODAY) === 0 ? ["off", "금일 발주 없음"] : nowH >= ORDER_CUTOFF_H ? ["closed", "금일 발주 마감"] : ["open", "금일 발주 가능"];
    $("todayPill").innerHTML = `${mmdd(TODAY)}<small>${DOW[dow(TODAY)]}</small>`;
    $("orderState").className = "ostate " + st[0]; $("orderState").textContent = st[1];
    const mon = mondayOf(TODAY), wk = isoWeek(TODAY);
    let s = 0, entered = 0;
    for (let i = 0; i < 7; i++) { const g = dayGross(addDays(mon, i), false); s += g.v; if (g.src === "fc") entered++; }
    $("tileFcWeek").textContent = `${wk.w}주차 · ${mmdd(mon)} ~ ${mmdd(addDays(mon, 6))}`;
    $("tileFcSum").textContent = !entered ? "입력 필요" : won(s) + "원" + (entered < 7 ? " (일부 추정)" : "");
    // 데이터 파일 상태: 지난달 4개 + 최신 레시피
    const last = iso(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1)).slice(0, 7);
    const d = mget(last);
    const miss = [!d.ledger && "수불현황", !d.sales && "매출현황", !(num(d.gross) || grossFromForecast(last)) && "Gross Sales"].filter(Boolean);
    const lm = +last.slice(5);
    $("tileData1").className = "s stl" + (miss.length ? " wait" : "");
    $("tileData1").innerHTML = `<i class="mk${miss.length ? " wait" : ""}"></i><span>${miss.length ? `${lm}월 ${miss[0]} 필요` : `${lm}월 데이터 반영`}</span>`;
    let rv = null; months().forEach((m) => { const x = mget(m).line; if (x && x.at) rv = x.at; });
    const label = rv ? `${mmdd(rv)} 레시피 반영` : "레시피 필요";
    $("tileData2").className = "s stl" + (rv ? "" : " wait");
    $("tileData2").innerHTML = `<i class="mk${rv ? "" : " wait"}"></i><span>${label}</span>`;
  }

  // ---------- 발주 ----------
  let cat = null;
  // 오늘(발주) → 입고일을 요일 띠 위 곡선 화살표로 잇기. 입고일이 다음 주면 오른쪽 끝으로
  function drawWeekArc(svg = $("weekArc"), strip = $("weekStrip")) {
    if (!svg || !strip) return;
    const from = strip.querySelector(".today");
    if (!from) { svg.innerHTML = ""; return; }
    const to = strip.querySelector(".deliv");
    const box = strip.getBoundingClientRect(), a = from.getBoundingClientRect();
    const W = box.width, H = 18;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("width", W); svg.setAttribute("height", H);
    const x1 = a.left - box.left + a.width / 2;
    const x2 = to ? to.getBoundingClientRect().left - box.left + to.getBoundingClientRect().width / 2 : W - 4;
    // 낮고 완만한 호 + 시작점 작은 점 + 끝에 작은 채운 화살촉
    const y = H - 3, top = 2, k = Math.min(Math.abs(x2 - x1) * 0.18, 18);
    const d = `M${x1} ${y} C${x1 + k} ${top}, ${x2 - k} ${top}, ${x2} ${y - 1}`;
    // 화살촉은 marker(orient=auto)라 곡선 끝 방향을 따라 함께 휨
    svg.innerHTML = `<defs><marker id="wkHead" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="9" markerHeight="9" orient="auto"><path d="M1 1.5L9 5L1 8.5Z" fill="currentColor"/></marker></defs>` +
      `<path d="${d}" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity=".9"${to ? "" : ' stroke-dasharray="2 3"'} marker-end="url(#wkHead)"/>` +
      `<circle cx="${x1}" cy="${y}" r="2.2" fill="currentColor"/>`;
  }
  window.addEventListener("resize", () => { if (!$("v-main").hidden) { drawWeekArc(); drawWeekArc($("preArc"), $("preStrip")); } });
  let risk86Open = false; /* 86 위험 접힘 (12/6) — 다시 그려도 펼친 상태 유지 */
  // ---- 메모 카드 (12/10 KM "발주 전송이랑 요일칸 사이에 메모카드") ----
  //  자동: 업체 발주 없는 날(vendorCfg.off, 오늘~9일 뒤) · 품목 바뀜(master.order swap = 임시 대체 기간, from = 바뀐 뒤 2주)
  //  자유 메모: 시트 boardMemo = { text, at } (모든 폰에 보임). 고치는 동안은 다시 그리지 않음(memoEditing)
  let memoEditing = false;
  /* 12/11 KM "공지사항 메모 … 공지기준 2주 지나면 삭제": 직접 적은 메모는 마지막 저장일 + 14일이 되는 날부터 안 보임(시트 값은 그대로 · 다음 저장 때 덮어씀) */
  const memoOn = (m) => !(m && m.at) || TODAY < addDays(iso(new Date(m.at)), NOTICE_DAYS);
  const memoShort = (n) => String(n || "").replace(/_+\d+\s*(?:pk|개|ea)?\s*단위\s*발주.*$/i, "").trim();
  function memoNotes() {
    const out = [], end = addDays(TODAY, 9), dd = (d) => `${mmdd(d)}(${DOW[dow(d)]})`;
    Object.entries(db.vendorCfg || {}).forEach(([v, c]) => {
      const off = (c && Array.isArray(c.off) ? c.off : []).filter((d) => d >= TODAY && d <= end).sort();
      if (off.length && (!(c.notice || NOTICE_AT[v]) || noticeOn(c.notice || NOTICE_AT[v]))) out.push({ k: "off", t: `${v} ${off.map(dd).join("·")} 발주 없음 (반영완료)`, s: c.note ? String(c.note).replace(/^구매팀\s*휴무\s*공지\s*:\s*/, "") : "" });
    });
    (((db["master.order"] || {}).rows) || []).forEach((r) => {
      if (!r || r.off) return;
      const n = rowNotice(r); /* 12/11 공지일+14일까지 (공지일 모르는 임시 대체는 원복 주문일 전까지) */
      if (r.swap && r.swap.at && (n ? noticeOn(n) : TODAY < r.swap.at)) out.push(TODAY < r.swap.at ? { k: "chg", t: `${memoShort(r.nameNow || r.name)} 임시 대체 중 (반영완료)`, s: `${dd(r.swap.at)} 주문부터 원래 품목${num(r.swap.mult) > 0 ? ` · ${num(r.swap.mult)}${r.unit || ""} 단위` : ""}` } : { k: "chg", t: `${memoShort(r.name)} 원래 품목으로 돌아옴 (반영완료)`, s: `${dd(r.swap.at)} 주문부터${num(r.swap.mult) > 0 ? ` · ${num(r.swap.mult)}${r.unit || ""} 단위` : ""}${r.swap.code ? ` · 코드 ${r.swap.code}` : ""}` });
      else if (!r.swap && r.from && num(r.mult) > 0 && TODAY >= r.from && noticeOn(n)) out.push({ k: "chg", t: `${memoShort(r.nameNow || r.name)} ${num(r.mult) > 1 ? `${num(r.mult)}${r.unit || ""} 단위로 바뀜` : "새 품목으로 바뀜"} (반영완료)`, s: `${dd(r.from)} 주문부터${r.code ? ` · 코드 ${r.code}` : ""}` });
    });
    return out;
  }
  function renderMemo() {
    const el = $("memoCard"); if (!el || memoEditing) return;
    if (preMode) { el.hidden = true; return; }
    const m = db.boardMemo || {}, txt = memoOn(m) ? String(m.text || "").trim() : "", notes = memoNotes();
    el.hidden = false;
    const at = m.at ? new Date(m.at) : null, atS = at ? `${at.getMonth() + 1}.${String(at.getDate()).padStart(2, "0")} ${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}` : "";
    const html = `<div class="memo-h"><b>메모</b>${txt && atS ? `<span class="memo-at">${atS}</span>` : ""}<button type="button" class="memo-ed" id="memoEdit">${txt ? "고치기" : "+ 메모"}</button></div>`
      + notes.map((n) => `<div class="memo-n ${n.k}"><span class="memo-dot" aria-hidden="true"></span><div><b>${esc(n.t)}</b>${n.s ? `<span>${esc(n.s)}</span>` : ""}</div></div>`).join("")
      + (txt ? `<p class="memo-t">${esc(txt)}</p>` : notes.length ? "" : `<p class="memo-ph">공지·전달할 것을 적어 두면 모든 폰에 보여요</p>`)
      + (scope === "foh" ? "" : `<button type="button" class="memo-ask" id="memoAsk"><img class="oder-av" src="icons/oder-96.webp" alt="" width="36" height="36" decoding="async"><span><b>쿠리에게 물어보기</b><small>${esc(chatLast() || "발주·재고·휴무 무엇이든")}</small></span><em aria-hidden="true">›</em></button>`); /* 12/10 KM "FOH는 쿠리 안보이게해": FOH 발주 화면엔 쿠리 버튼 없음 */
    renderChat();
    if (el.dataset.h === html) return;
    el.dataset.h = html; el.innerHTML = html;
    $("memoEdit").onclick = memoEdit;
    if ($("memoAsk")) $("memoAsk").onclick = chatOpen;
  }
  // ---- 쿠리 채팅 (12/10 KM 이름 "오더" → 같은 날 "쿠리" · 처음 요청 "메모카드를 사이드채팅으로 · 클로드 챗 너랑 직통" → 앱 안 실시간 AI 고름) ----
  //  [클로드에게 물어보기] → 오른쪽에서 채팅창. 보내면 시트 서버(action "chat")가 Claude API를 부르고 묻고 답한 것을 boardChat에 남김(모든 폰에 같은 대화).
  //  질문마다 이 폰의 오늘 발주 칸(재고·추천·발주)·메모·입고 날을 앱 자료로 같이 보냄. 클로드는 읽고 답만 함(시트 쓰기·전송 없음).
  let chatBusy = false, chatErr = "", chatPendT = "", chatSig = "";
  const CHAT_CTX_MAX = 60000; /* 12/12: 품목 줄을 다 보내려고 24,000 → 60,000자 (서버 chat_ 도 같은 값) */
  // 12/10 KM "사진첨부도 가능하게": 사진 3장까지 · 폰에서 긴 변 1568px JPEG로 줄여 보냄(서버·시트에는 사진을 남기지 않음). 이 폰에서 보낸 사진은 이번에만 말풍선에 작게 보임
  let chatPics = [], chatPendPics = [];
  // 12/12 KM 화면(사진 보내고 이어 물으니 "사진은 제 쪽에 오지 않았어요"): 사진은 서버에 안 남겨서 다음 질문엔 안 붙었음 → 이 폰이 방금 보낸 사진을 20분 · 뒤 질문 6번까지 다시 붙여 보냄(reimg, 대화 기록에는 처음 한 번만 '사진 N장')
  let chatKeep = null;
  const chatThumbs = new Map();
  async function chatShrink(file, max = 1568) {
    let src;
    try { src = await createImageBitmap(file, { imageOrientation: "from-image" }); }
    catch (e) { src = await new Promise((ok, no) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = () => { URL.revokeObjectURL(u); no(new Error("decode")); }; im.src = u; }); }
    const w0 = src.width || src.naturalWidth, h0 = src.height || src.naturalHeight, k = Math.min(1, max / Math.max(w0, h0)), w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(src, 0, 0, w, h);
    try { src.close && src.close(); } catch (e) { /* */ }
    const url = cv.toDataURL("image/jpeg", 0.85), tk = Math.min(1, 160 / Math.max(w, h)), tc = document.createElement("canvas"); tc.width = Math.round(w * tk); tc.height = Math.round(h * tk); tc.getContext("2d").drawImage(cv, 0, 0, tc.width, tc.height);
    return { t: "image/jpeg", d: url.slice(url.indexOf(",") + 1), thumb: tc.toDataURL("image/jpeg", 0.7) };
  }
  async function chatAddFiles(files) {
    const fs = [...(files || [])].filter((f) => /^image\//.test(f.type) || /\.(heic|heif|jpe?g|png|webp)$/i.test(f.name || ""));
    for (const f of fs) {
      if (chatPics.length >= 3) { chatErr = "사진은 한 번에 3장까지예요"; break; }
      try { chatPics.push(await chatShrink(f)); chatErr = ""; }
      catch (e) { chatErr = "이 사진은 열 수 없어요 · 카메라 설정의 '고효율 사진'을 끄거나 화면 캡처로 보내 주세요"; }
    }
    chatPicsRender(); chatSig = ""; renderChat();
  }
  function chatPicsRender() {
    const box = $("chatPics"); if (!box) return;
    box.hidden = !chatPics.length;
    box.innerHTML = chatPics.map((p, i) => `<span class="chat-pic"><img src="${p.thumb}" alt="붙인 사진 ${i + 1}"><button type="button" data-i="${i}" aria-label="사진 ${i + 1} 빼기">×</button></span>`).join("");
    box.querySelectorAll("button[data-i]").forEach((b) => (b.onclick = () => { chatPics.splice(+b.dataset.i, 1); chatPicsRender(); }));
  }
  const chatPicsHtml = (th) => th && th.length ? `<span class="chat-ims">${th.map((u) => `<img src="${u}" alt="">`).join("")}</span>` : "";
  const chatMsgs = () => (((db.boardChat || {}).msgs) || []).filter((m) => m && m.t);
  const chatLast = () => { const a = chatMsgs().filter((m) => m.r === "a").pop(); return a ? String(a.t).replace(/[*#>`|]/g, "").replace(/\s+/g, " ").trim().slice(0, 60) : ""; };
  const chatHm = (t) => { const d = new Date(t); return `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
  // 답의 꾸밈: **굵게**만 살림 (나머지는 글자 그대로, 줄바꿈 유지)
  const chatFmt = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/^#{1,4}\s*/gm, "");
  /* 쿠리 자료를 만드는 동안만 켜는 기억: 그 사이 자료가 안 바뀌므로 같은 계산을 한 번만 함 (같은 품목·날짜의 입고를 수만 번 다시 찾던 것이 시간의 절반이었음) */
  let chatMemo = null;
  const chatOnce = (k, f) => { if (!chatMemo) return f(); if (!chatMemo.has(k)) chatMemo.set(k, f()); return chatMemo.get(k); };
  const chatFast = (f) => { const was = chatMemo; chatMemo = was || new Map(); try { return f(); } finally { chatMemo = was; } };
  /* ---- 쿠리에게 보내는 품목 숫자: 글(chatCtx)과 칸(chatApp)이 같은 함수로 셈 ---- */
  /* 하루만 보는 발주 기간 → 하루 사용 예상. 날짜 · 품목마다 한 번만 셈(imGet: 자료가 바뀌거나 1분이 지나면 다시) */
  const chatDayWin = (d) => imGet({ key: "\u0001day" }, d, () => { const e = addDays(d, 1), g = dayGross(d, false).v; return { today: d, deliv: d, nextDeliv: e, end: e, days: 1, nEff: 1, gross: g, est: 0, covered: [], wkGross: wkGross(d, e), weGross: weSum(d, e, false), famGross: famSum(d, e, false), cpGross: cpSum(d, e, false), cpCut: cpSum(d, e, false, undefined, true), fcVar: fcVar(d, e, false) }; });
  const chatDayUse = (it, d) => imGet(it, "du|" + d, () => { try { const c = calc(it, chatDayWin(d), 0, 0); return c.none ? null : c.useAvg ?? c.use; } catch (e) { return null; } });
  const chatMorn = (it, d, plan) => { try { const e = estStock(it, d, plan); return e && !e.unk ? e.v : null; } catch (e) { return null; } }; /* 그날 아침 예상 재고(이미 시킨 입고까지) */
  /* 지금 재고: 오늘 센 값, 안 셌으면 카드와 같은 예상 재고. 해동 고기는 10시 전이면 오늘 입고 전 값(pre) → 오늘 입고는 '입고 예정' 쪽에 더해 계산이 한 번만 세게 */
  function chatStock(it, v) {
    const win = orderWindowFor(it, TODAY), cnt = counted(v), l0 = logOn(it, TODAY);
    const preE = l0 ? isMeat(l0.t, it) : it.thaw > 0 && new Date().getHours() < MEAT_H, eK = estFor(it, v), est = eK || (!cnt && !preMode ? estStock(it, TODAY, null, preE) : null), unk = !!(est && est.unk);
    return { win, cnt, eK, est, unk, preE, sv: est ? (unk ? NaN : est.v) : availOf(it, v) };
  }
  /* 입고와 발주 계산. pre = 오늘 입고가 아직 재고 숫자에 안 들어 있음 · incF = 내일부터 올 입고 · inc = 계산에 넣은 올 것 모두 */
  function chatCalc(it, { win, eK, est, preE, sv }) {
    const pre = est && !eK ? preE : meatOn(it, TODAY), arrT = preMode ? 0 : arrOnDay(it, TODAY), incF = incomingOf(it, TODAY);
    const inc = est && !eK ? incF + (pre ? arrBetween(it, TODAY, true, TODAY, false) : 0) : incNow(it), r = isFinite(sv) ? calc(it, win, sv, inc) : null;
    return { pre, arrT, incF, inc, r, ok: !!(r && !r.none) };
  }
  const chatByName = () => new Map([...(((db["master.foh"] || {}).rows) || []), ...(((db["master.order"] || {}).rows) || [])].map((r) => [r.name, r]));
  const chatLoc = (it) => { try { return Object.fromEntries(it.foh ? LOCS_FOH : [...LOCS, ["bar", "BAR"]])[locOf(it)] || ""; } catch (e) { return ""; } };
  /* 처음 모자라는 날(0 = 오늘, 없으면 -1): 그날 아침 재고 − 그날 하루 사용이 0 아래로 내려가는 첫 날 */
  const chatShort = (st, du) => st.findIndex((x, j) => x - du[j] < -0.05);
  const chatCtx = (q) => chatFast(() => chatCtx0(q));
  function chatCtx0(q) {
    const L = [], now = new Date(), calcOf = new Map(); /* calcOf: 품목 줄을 만들 때 쓴 재고·입고·계산 → chatMore의 '품목 자세히'가 같은 값으로 */
    try {
      L.push(`오늘 ${TODAY}(${DOW[dow(TODAY)]}) · 지금 ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`);
      try { const w = orderWindow(TODAY); L.push(`오늘 발주 → ${mmdd(w.deliv)}(${DOW[dow(w.deliv)]}) 입고 · ${w.covered.join("·")} 사용분 · 그 기간 예상 매출 ${won(w.gross)}원`); } catch (e) { /* */ }
      // 12/10 KM 화면("내일 포캐스트"·"방울양배추 내일 사용량"을 모름): 앞으로 3일 하루 매출(앱이 쓰는 값)과 품목별 하루 사용 예상을 같이
      const D3 = [1, 2, 3].map((k) => addDays(TODAY, k)), srcN = { fc: "점장 예상을 앱이 보정", act: "실적", est: "앱 데이터 예상", none: "없음" };
      try { L.push("[앞으로 3일 하루 매출 · 앱 계산에 쓰는 값] " + D3.map((d) => { const g = dayGross(d, false); return `${mmdd(d)}(${DOW[dow(d)]}) ${won(g.v)}원(${srcN[g.src] || g.src})`; }).join(" · ")); } catch (e) { /* */ }
      const notes = memoNotes(); if (notes.length) { L.push("[메모 · 자동]"); notes.forEach((n) => L.push(`- ${n.t}${n.s ? ` (${n.s})` : ""}`)); }
      const m = db.boardMemo || {}; if (memoOn(m) && String(m.text || "").trim()) L.push("[메모 · 직접 적은 것]\n" + String(m.text).trim());
      const mp = db.misPush || {}; if (mp.date) { const s = GWC.pushSay(mp, { now: Date.now() }); L.push(`[GW 전송] ${mp.date} ${[s.head, ...s.lines.slice(0, 5)].join(" · ")}`); } /* 화면·알림과 같은 말로 (GWC) */
      const byName = chatByName();
      // 12/10 KM "아는게 없는데": 품목마다 이 앱이 계산한 숫자를 같이 (발주 카드와 같은 calc). 재고 = 오늘 센 값(안 셌으면 카드의 예상 재고) · 입고 예정 = 이미 시킨 것
      // 12/12 KM "쿠리가 못하는 부분이 너무 많음 · 예상재고 다 나와있잖아": 오늘 아직 안 센 품목은 줄이 아예 안 갔음(사전발주일 때만 예상 재고를 썼음) → 카드와 같은 예상 재고로 늘 보냄.
      //  같이 넣은 것: 보관 위치 · 앞으로 3일 아침 예상 재고(이미 시킨 입고 반영) · 오늘부터 하루 사용 · 카드의 86 표시. 줄이 길어 이름표는 머리줄에 한 번만
      const f1 = (x) => (x == null || !isFinite(x) ? "-" : String(Math.round(x * 10) / 10)), inp = todayInput(), M = model(), rows = [];
      const D4 = [TODAY, ...D3], risks = [], shorts = []; let noEst = 0;
      M.items.forEach((it) => {
        const v = { s: "", o: "", ...(inp[it.key] || {}) }, mr = byName.get(it.key) || {}, ou = it.pk && it.pk.order ? it.pk.order : mr.unit || "", su = it.pk && it.pk.stock ? it.pk.stock : "";
        let t = "";
        try {
          if (it.hidden) return;
          if (plainNow(it)) { if (num(v.o) > 0) t = `${it.key} · 발주 ${v.o}${ou} (재고·발주만 하는 품목)`; }
          else {
            const z = chatStock(it, v), { win, est, unk, sv } = z;
            if (!isFinite(sv) && !(num(v.o) > 0)) { noEst++; return; }
            const { pre, arrT, incF, inc, r, ok } = chatCalc(it, z);
            const loc = chatLoc(it);
            calcOf.set(it.key, { sv, inc, r, est: !!est, win });
            t = `${it.key}${su ? `(${su}${it.box ? ` · 1${it.boxLabel || "BOX"}=${it.box}` : ""})` : ""}${it.foh ? " FOH" : ""}${loc ? " " + loc : ""} | 재고 ${isFinite(sv) ? f1(sv) + (est ? (est.old ? ` 예상(${est.gap}일 전 센 값에서 판매량으로 이어 옴)` : " 예상") : v.est ? " 예상으로 채움" : " 셈") : unk ? "모름(입고 확인)" : "-"}`
              + (arrT > 0 ? ` · 오늘 입고 ${f1(arrT)} ${pre ? "아직 안 넣음" : "포함"}` : "") + (incF > 0 ? ` · 내일부터 올 입고 ${f1(incF)}` : "")
              + (ok ? ` | 입고 전 ${f1(r.usePre ?? 0)} · 뒤 ${f1(r.usePost ?? r.use)} · 안전 ${f1(r.ssPost ?? r.ss)} | 추천 ${f1(r.orderQty)}${ou}` : v.r != null && v.r !== "" ? ` | 추천 ${v.r}${ou}` : "")
              + ` · 넣음 ${num(v.o) > 0 ? v.o + ou : "없음"}` + (win.canOrder === false ? " · 오늘 발주일 아님" : ` · ${mmdd(win.deliv)} 입고`);
            if (it.foh) { try { const fl = fohLast(it); if (fl) t += ` · 지난번 ${mmdd(fl.d)}(${DOW[dow(fl.d)]}) ${r1(fl.q)}${ou} · 4주 ${fl.n4}번`; } catch (e) { /* */ } }
            /* 날짜마다 요일을 붙임(12/12 시험: 숫자만 세 개 주니 쿠리가 화요일 값을 월요일로 읽음). 모자라는 첫 날은 코드가 계산해 줌: 그날 아침 재고 − 그날 하루 사용 < 0 */
            const wd = (d) => DOW[dow(d)], amV = isFinite(sv) ? D3.map((d) => chatMorn(it, d)) : [], duV = ok ? D4.map((d) => chatDayUse(it, d)) : [];
            const amOk = amV.length && amV.every((x) => x != null), duOk = duV.length && duV.every((x) => x != null);
            if (duOk) t += ` | 하루 ${D4.map((d, i) => `${wd(d)} ${f1(duV[i])}`).join(" · ")}`;
            if (amOk) t += ` | 아침 ${D3.map((d, i) => `${wd(d)} ${f1(amV[i])}`).join(" · ")}`;
            if (amOk && duOk && !preMode) { const i = chatShort([sv + (pre ? arrT : 0), ...amV], duV); if (i >= 0) { const d = D4[i], fix = win.canOrder !== false && d >= win.deliv; t += ` | 모자람 ${wd(d)}${fix ? "(이번 발주가 들어오는 날)" : ""}`; shorts.push({ v: mr.vendor || it.vendor || "기타", t: `${it.key} ${wd(d)}${fix ? "(이번 발주 입고일)" : ""}` }); } }
            if (!preMode) { try { const rk = risk1(it, v); if (rk) { t += ` | ${rk.label} ${rk.when}`; risks.push(`${it.key} ${rk.label} ${rk.when}`); } } catch (e) { /* */ } }
          }
        } catch (e) { t = `${it.key} | 재고 ${v.s || "-"} · 넣음 ${v.o || "-"}`; }
        if (t) rows.push({ v: mr.vendor || it.vendor || "기타", t });
      });
      const seen = new Set(M.items.map((it) => it.key)); // 계산 모델에 없는 품목(FOH 등)은 넣은 값만
      Object.entries(inp).forEach(([k, v]) => { if (seen.has(k) || !v || !(num(v.r) > 0 || num(v.o) > 0)) return; const r = byName.get(k) || {}; rows.push({ v: r.vendor || "기타", t: `${k} | 재고 ${v.s === "" || v.s == null ? "-" : v.s} | 추천 ${v.r == null || v.r === "" ? "-" : v.r} · 넣음 ${v.o === "" || v.o == null ? "0" : v.o}${r.unit || ""}` }); });
      if (rows.length) {
        const dn = (a) => a.map((d) => `${mmdd(d)}(${DOW[dow(d)]})`).join(" · ");
        if (risks.length) L.push(`[86 표시 · 발주 화면 카드와 같은 계산 · ${risks.length}개] ` + risks.join(" / "));
        if (shorts.length) { const bs = new Map(); shorts.forEach((x) => { if (!bs.has(x.v)) bs.set(x.v, []); bs.get(x.v).push(x.t); }); L.push(`[${mmdd(D4[3])}(${DOW[dow(D4[3])]})까지 모자랄 품목 · 그날 아침 재고 − 그날 하루 사용이 0 아래로 내려가는 첫 날 · 이미 시킨 입고만 넣음(오늘 넣을 발주는 빼고) · ${shorts.length}개] ` + [...bs].map(([v, ts]) => `<${v}> ${ts.join(", ")}`).join(" ")); }
        else if (!preMode) L.push(`[${mmdd(D4[3])}(${DOW[dow(D4[3])]})까지 모자랄 품목] 없음 (아침 재고 − 하루 사용 기준)`);
        L.push(`[오늘 발주 화면 품목 줄 · 앱 계산 · ${rows.length}개${preMode ? ` · 사전발주 화면(${mmdd(pDay())} 기준)` : ""}]`);
        L.push(`줄 읽는 법: 품목(재고 단위) 보관 | 재고 = 오늘 기준 재고('셈' = 오늘 센 값, '예상' = 화면 카드의 예상 재고 = 마지막 센 값 + 그 뒤 입고 − 그 사이 사용) · 오늘 입고 N 포함 = 오늘 들어올 N이 재고 숫자에 이미 들어 있음, 아직 안 넣음 = 재고 숫자에 안 들어 있음 · 내일부터 올 입고 = 이미 시켜서 내일 이후 들어올 양 | 입고 전 = 이번 발주가 들어오기 전까지 쓸 양 · 뒤 = 들어온 뒤 다음 입고 전까지 쓸 양 · 안전 = 안전재고 | 추천 = 앱 추천 발주(발주 단위) · 넣음 = 발주 칸에 넣은 값 · 날짜 = 이번 발주 입고일 | 하루 = 요일별 하루 사용 예상(${dn(D4)}) | 아침 = 요일별 그날 아침 예상 재고(${dn(D3)} · 그날 들어올 이미 시킨 입고까지 넣은 값, 오늘 넣을 발주는 빼고) | 모자람 요일 = 아침 재고 − 하루 사용이 0 아래로 내려가는 첫 날(앱이 계산) | 끝의 '86 위험·확인필요 …' = 카드에 뜬 부족 표시 | 이름 뒤 FOH = FOH 발주 탭 품목(없으면 BOH 발주 탭) · 지난번 = MIS 주문현황의 마지막 발주, 4주 N번 = 최근 4주 발주 횟수`);
        if (noEst) L.push(`(예상 재고가 없는 품목 ${noEst}개는 줄이 없음 · 14일 안에 센 적이 없거나 재고·발주만 하는 품목)`);
        const by = new Map(); rows.forEach((r) => { if (!by.has(r.v)) by.set(r.v, []); by.get(r.v).push(r.t); });
        [...by].forEach(([v, ts]) => { L.push(`<${v}>`); ts.forEach((t) => L.push(t)); });
      } else L.push("[오늘 발주 칸] 품목 줄 없음 (예상 재고도 넣은 값도 없음)");
    } catch (e) { L.push("(앱 자료를 다 못 모음)"); }
    /* 12/12 발주 화면 밖 자료(프랩·Forecast·리포트 등)를 뒤에 붙임. 길이는 합쳐서 CHAT_CTX_MAX 안(품목 줄을 먼저 줄임 — 지금은 넉넉함) */
    let more = ""; try { more = chatMore(q, calcOf); } catch (e) { /* */ }
    const base = L.join("\n");
    if (!more) return base.slice(0, CHAT_CTX_MAX);
    const room = CHAT_CTX_MAX - base.length - 1;
    if (more.length <= room) return base + "\n" + more;
    if (room < 2000) return base.slice(0, CHAT_CTX_MAX); /* 품목 줄이 먼저 */
    return base + "\n" + more.slice(0, more.lastIndexOf("\n", room - 20)) + "\n(뒤는 길어서 줄임)";
  }
  /* ---- 쿠리 새 두뇌에게 보내는 칸 자료(JSON) ----
     서버 코드가 이 숫자로 답을 셈한다 → chatCtx 와 같은 함수로 셈하되 날짜·품목·칸을 줄이지 않는다.
     모르는 값은 칸째 뺀다. 재고·추천·여유는 0 도 답이라 0 을 남긴다(칸이 없으면 모름). */
  const q2 = (x) => (x == null || !isFinite(x) ? null : Math.round(x * 100) / 100);
  const chatSlim = (o) => { Object.keys(o).forEach((k) => { const v = o[k]; if (v == null || v !== v || v === "" || (Array.isArray(v) && !v.length) || (!v && !/^(st|sp|rec|rs|have|left)$/.test(k))) delete o[k]; }); return o; };
  const chatUpTo = (a) => { const i = a.findIndex((x) => x == null); return (i < 0 ? a : a.slice(0, i)).map(q2); }; /* 중간이 비면 거기까지만 (날짜가 밀리지 않게) */
  /* 품목코드 → 날짜별 발주 수량 (MIS 주문현황 · FOH 카드의 '지난번 · 4주 N번'과 같은 자료) */
  function chatOrders() {
    const m = new Map();
    Object.keys(db).filter((k) => /^misOrder\.\d{4}-\d\d-\d\d$/.test(k)).forEach((k) => (((db[k] || {}).rows) || []).forEach((r) => { if (!r) return; const c = String(r.code), d = k.slice(9), x = m.get(c) || {}; x[d] = (x[d] || 0) + (num(r.qty) || 0); m.set(c, x); }));
    return m;
  }
  function chatItem(it, v, orders, calcOf) {
    const pk = it.pk || {}, plain = plainNow(it), cnt = counted(v), sun = dow(TODAY) === 0 && !vcfg(it).days;
    const z = chatStock(it, v), pe = plain && !cnt && isOrderDay(it, TODAY) && vcfg(it).days ? plainEst(it, TODAY) : null; /* 재고·발주만 하는 품목은 카드처럼 발주일에만 예상 재고 */
    if (sun) z.win = orderWindowFor0(it, TODAY, true);
    const k = chatCalc(it, z), { est, sv, win } = z, st = pe ? pe.v * (it.box || 1) : sv, known = isFinite(st), inc = k.inc;
    let last = null; if (!cnt && !est) for (let j = 1; j <= 60 && !last; j++) { const x = addDays(TODAY, -j); if (counted((db["input." + x] || {})[it.key])) last = { from: x, gap: j }; }
    const from = est || last || {}, l0 = cnt ? logOn(it, TODAY) : null;
    /* 오늘 발주: 칸에만 있으면(MIS 로 안 읽힘) 아침 예상 재고에서 빼고, 이미 MIS 로 읽혔으면 올 것(arr)에 들어 있음 → 추천은 그것을 빼기 전 값 */
    const today = arrivalsOf(it, TODAY).filter((a) => a.d > TODAY), typed = today.filter((a) => !a.mis && !a.legacy && !a.recv), oi = today.reduce((s, a) => s + (a.mis ? a.q : 0), 0);
    const plan = typed.map((a) => ({ d: a.d, q: -a.q })), days = Array.from({ length: 8 }, (_, j) => addDays(TODAY, j));
    const o1 = nextOrderDay(it, TODAY), o2 = nextOrderDay(it, addDays(o1, 1));
    const o = { foh: it.foh && 1, plain: plain && 1, loc: chatLoc(it), su: pk.stock, ou: pk.order, box: it.box || it.sBox, bl: it.box ? it.boxLabel || "BOX" : it.sBox && "BOX", mult: pk.mult > 1 && pk.mult, g: pk.g, ml: pk.ml, ea: pk.ea !== 1 && pk.ea, thaw: it.thaw, shelf: it.shelf,
      st: q2(st), sk: !known ? "unk" : cnt ? "cnt" : v.est && v.s !== "" ? "fill" : est && est.old ? "old" : "est", gap: from.gap, cd: cnt ? TODAY : from.from || (pe && pe.from), ct: l0 && l0.t.slice(11, 16),
      at: q2(k.arrT), ain: k.arrT > 0 && !k.pre && 1, arr: incListOf(it, TODAY).map(([d, q]) => [d, q2(q)]), oi: q2(oi),
      can: o1 === TODAY && 1, od: o1, dl: deliveryOf(it, o1), nd: deliveryOf(it, o2), o: num(v.o), ao: typed.length && [typed[0].d, q2(typed.reduce((s, a) => s + a.q, 0))] };
    const h = {}; (it.codes && it.codes.length ? it.codes : [it.code]).forEach((c) => Object.entries(orders.get(String(c)) || {}).forEach(([d, q]) => { h[d] = (h[d] || 0) + q; }));
    const hs = Object.keys(h).filter((d) => h[d] > 0).sort(); if (hs.length) { o.last = [hs[hs.length - 1], q2(h[hs[hs.length - 1]])]; o.wk4 = hs.filter((d) => d >= addDays(TODAY, -28)).length; }
    const r = known && !plain ? calc(it, win, sv, inc - oi) : calc(it, win, 0, 0);
    if (r.none) { o.rec = num(v.r); return o; }
    calcOf.set(it.key, { sv, inc, r: k.r, est: !!est, win });
    const du = days.map((d) => chatDayUse(it, d)), am = known ? days.slice(1).map((d) => chatMorn(it, d, plan)) : [];
    Object.assign(o, { pre: q2(r.usePre), post: q2(r.usePost ?? r.use), ss: q2(r.ss), sp: q2(r.ssPost), du: chatUpTo(du), am: chatUpTo(am), ua: it.rateA && +it.rateA.toPrecision(4), ub: it.rateB && +it.rateB.toPrecision(4), wa: q2(r.wA) });
    /* 식(입고 전 + 뒤 + 안전 − 재고 − 올 것)만으로 추천이 안 풀릴 때 쓰는 값: need 유통기한·한 번에 쓰는 양으로 달라진 필요량 · min 최소 발주 · us 한 번에 쓰는 양 · wip 재고에 더한 작업 중 재고 · fx 매출과 상관없이 하루에 쓰는 몫 · stp 예상·아침 재고를 반올림하는 단위(묶음째 세는 품목) */
    if (Math.abs(r.need - r.use - r.ss) > 0.01) o.need = q2(r.need);
    Object.assign(o, { min: it.min, us: it.useStep, wip: cnt && q2((wipOf(it, v) || {}).q), fx: q2(it.fixedA), stp: estStepOf(it) });
    if (!known) return o;
    const j = chatShort([sv + (k.pre ? k.arrT : 0), ...am], du), rk = risk1(it, v), P = preCalc(it, v, o1 > TODAY ? o1 : o2); o.rec = r.orderQty;
    /* rs = 화면 카드의 추천이 rec 와 다를 때만: 일요일(카드는 오늘 발주로 셈) · 오늘 발주가 MIS 에 들어간 뒤 · 채워 둔 예상 재고(카드는 채운 때 값으로 셈) */
    const fill = o.sk === "fill", c = k.ok && (sun || oi || fill) ? calc(it, orderWindowFor(it, TODAY), fill ? availOf(it, v) : sv, fill ? incNow(it) : inc) : null;
    if (c && !c.none && c.orderQty !== o.rec) o.rs = c.orderQty;
    if (P.r) o.nx = [P.w.orderDay, P.r.orderQty, P.w.deliv]; /* 다음 발주일 추천 = 사전발주 화면 값 */
    if (j >= 0) { o.sh = days[j]; o.shf = days[j] === o.dl && 1; }
    if (rk) o.rk = `${rk.label} ${rk.when}`;
    return o;
  }
  const chatApp = (q) => chatFast(() => chatApp0(q));
  function chatApp0(q) {
    const now = new Date(), M = model(), inp = todayInput(), by = chatByName(), orders = chatOrders(), calcOf = new Map(), pm = preMode;
    const base = (k, dn, c, v) => ({ n: k, dn, c: String(c || ""), v: (by.get(k) || {}).vendor || v }), soft = (f) => { try { return f(); } catch (e) { return null; } }; /* 한 칸이 막혀도 나머지는 보냄 */
    const items = [];
    preMode = false; preMemo = new Map(); /* 사전발주 화면을 보고 있어도 품목 숫자는 오늘 기준 */
    try {
      M.items.forEach((it) => {
        const v = { s: "", o: "", ...(inp[it.key] || {}) }, o = base(it.key, cardName(it), it.code, it.vendor); if (it.ledgerOnly && !inp[it.key]) return;
        items.push(chatSlim(it.hidden ? { ...o, hid: 1 } : { ...o, ...(soft(() => chatItem(it, v, orders, calcOf)) || { sk: "unk", o: num(v.o) }) }));
      });
    } finally { preMode = pm; preMemo = new Map(); }
    const seen = new Set(M.items.map((it) => it.key)); /* 계산 모델에 없는 품목은 넣은 값만 */
    Object.entries(inp).forEach(([k, v]) => { if (seen.has(k) || !v || !(num(v.r) > 0 || num(v.o) > 0 || isFinite(num(v.s)))) return; const r = by.get(k) || {}; items.push(chatSlim({ ...base(k, k, r.code, ""), su: r.unit, ou: r.unit, st: q2(num(v.s)), sk: !isFinite(num(v.s)) ? "unk" : v.est ? "fill" : "cnt", rec: num(v.r), o: num(v.o) })); });
    const w = orderWindowBase({ vendor: "" }, TODAY, true), cov = []; for (let d = w.deliv; d < w.nextDeliv; d = addDays(d, 1)) cov.push(d);
    const memo = db.boardMemo || {}, mp = db.misPush || {}, store = db["prepOnhand." + TODAY] || {}, sec = {};
    soft(() => chatMore(q, calcOf, true).forEach(({ id, lines }) => { sec[id] = chatSec(lines); }));
    return chatSlim({
      v: 2, at: now.getTime(), day: TODAY, hm: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`, pre: preMode && 1, preDay: preMode && pDay(),
      win: { order: w.orderDay, deliv: w.deliv, next: w.nextDeliv, covered: cov.map((d) => DOW[dow(d)]), gross: Math.round(w.gross), cg: Math.round(sumGross(w.deliv, w.nextDeliv, false).s) },
      days: Array.from({ length: 10 }, (_, j) => { const d = addDays(TODAY, j), g = dayGross(d, false), f = (db.forecast || {})[d] || {}; return chatSlim({ d, v: Math.round(g.v), src: g.src, fc: num(f.fc), act: num(f.act) }); }),
      left: iso(now) > TODAY ? 0 : Math.round((1 - hourCum(TODAY, now.getHours() + now.getMinutes() / 60)) * 1000) / 1000, /* 자정을 넘겨 켜 둔 화면은 아직 어제 자료: 그날 장사는 끝남 */
      notes: soft(() => memoNotes().map((n) => `${n.t}${n.s ? ` (${n.s})` : ""}`)), memo: memoOn(memo) ? String(memo.text || "").trim() : "", gw: mp.date ? `${mp.date} ${mp.status || ""}${mp.text ? " · " + String(mp.text).split("\n")[0] : ""}` : "",
      items,
      prep: soft(() => chatOnce("prep", () => prepEntries(M, TODAY)).entries.map(({ name, code, shelf, section, ex, pdf, id }) => { const s = store[id] ?? "", p = chatPrepNeed(ex, shelf, s), u = (x) => q2(x / p.f);
        return chatSlim({ code, name, id: pdf && pdf.name, sec: section, shelf, unit: p.u, have: s === "" ? null : q2(num(s)), ...(ex ? { need: u(prepTarget(ex, shelf)), use: u(ex.eDay), exp: u(ex.e), mk: p.mk && +p.mk, ok: s !== "" && !p.mk && 1, hot: ex.hot } : {}) }); })),
      sec,
    });
  }
  /* 칸의 첫 줄 "[머리글] 딸린 말" 을 머리글과 줄로 나눔 (머리글 안에 [설정] 같은 괄호가 또 있어 짝을 맞춰 자름) */
  function chatSec([h, ...l]) {
    let n = 0, e = -1; for (let i = 0; h[0] === "[" && i < h.length; i++) { if (h[i] === "[") n++; else if (h[i] === "]" && !--n) { e = i; break; } }
    const tail = e > 0 ? h.slice(e + 1).trim() : ""; return e > 0 ? { t: h.slice(1, e), l: tail ? [tail, ...l] : l } : { t: h, l };
  }
  /* 질문과 같이 보내는 자료: 글 ctx(예전 서버도 읽음) + 칸 app(새 두뇌 · 모르는 서버는 무시). 칸을 못 만들어도 글은 예전처럼 감 */
  const chatData = (q) => chatFast(() => { const ctx = chatCtx(q); try { return { ctx, app: chatApp(q) }; } catch (e) { return { ctx }; } });
  /* ---- 쿠리에게 보내는 '발주 화면 밖' 자료 (12/12 KM "쿠리가 발주앱 모든것을 학습하게") ----
     프랩·Forecast·인벤토리·야채 입고일·GW 상황판·알림·리포트·자료·설정 값과, 질문에 나온 품목·레시피의 설정·계산 근거를 [앱 자료] 뒤에 붙임.
     화면과 같은 함수로 냄(숫자가 화면과 같게). 칸마다 따로 try — 한 칸이 깨져도 나머지는 감. 읽기만 함(시트에 쓰지 않음). 시험: order-src/test/chatctx.mjs */
  const CHAT_MORE_MAX = 26000;
  const VIEW_KO = { main: "발주", forecast: "Forecast", files: "자료 · 연결", report: "리포트", help: "사용방법", loc: "발주 품목 설정", log: "발주시트", veg: "야채 입고일", inv: "인벤토리", rec: "레시피", item: "품목 설정", alerts: "알림 · 자동 실행", set: "설정" };
  const CHAT_STOPW = /^(발주|재고|예상|사용|사용량|필요|필요량|오늘|내일|어제|모레|이번|다음|지난|품목|입고|추천|설정|단위|얼마|얼마나|어떻게|어디|언제|무엇|뭐야|뭐가|알려|계산|근거|이유|정확도|주말|평일|여유|여유분|안전|위험|화면|버튼|쿠리|매장|수량|주문|전송|시켜|넣어|많이|적게|자세히|하루|이번주|다음주|모자라|모자랄|남아|남는|충분|확인|있어|없어|해줘|보여|레시피|프랩|메뉴|소스|만들|만드는|방법|재료|다시|그리고|지금|그럼|그러면|아까|이거|그거|저거|이건|그건|진짜|정말|혹시|근데|그런데|아직|이미|벌써|바로|먼저|나중|같이|계속|조금|너무|제일|가장|그냥|한번|말고|대신|때문|간략|짧게|길게)$/;
  /* 질문 낱말: 조사를 뗀 것과 안 뗀 것을 같이 봄('오이'·'사과'처럼 끝 글자가 조사와 같은 이름이 있어서) */
  const chatWords = (q) => String(q || "").replace(/[^0-9A-Za-z가-힣]+/g, " ").split(" ").filter(Boolean).map((w) => [w, w.replace(/(으로|에서|부터|까지|보다|처럼|한테|이랑|인데|이야|이요|은|는|이|가|을|를|도|만|의|에|로|랑|과|와|요|야)$/, "")]);
  /* 질문에 나온 품목·레시피 찾기: 질문 낱말을 1~3개씩 붙여(긴 것부터) 품목 이름·레시피 이름과 맞춰 봄.
     붙인 말이 맞으면 그 낱말은 다시 안 씀('매드 오일'이 레시피로 맞으면 '매드'로 매드깜빠뉴를 또 집지 않게).
     2글자 낱말은 이름의 끝말(새송이'버섯')이거나 이름의 절반 넘게 덮을 때만('매드'로 매드깜빠뉴는 안 집음), 너무 여러 개에 맞으면 흔한 말로 보고 뺌 */
  function chatFind(q, M) {
    const toks = chatWords(q).slice(0, 40), used = new Set(), items = new Map(), recs = new Map();
    const its = M.items.filter((i) => !i.ledgerOnly).map((it) => ({ it, n: norm(it.name), c: norm(cardName(it)) }));
    const ko = new Map(); /* 프랩 레시피는 PDF 이름이 영어(Mad Oil)라 프랩 시트의 한글 이름(매드 오일)도 같이 맞춰 봄 */
    try { (M.prepSheet || []).forEach((x) => { const pdf = prepPdfOf(M, x); if (pdf && pdf.name && !ko.has(pdf.name)) ko.set(pdf.name, x.name); }); } catch (e) { /* */ }
    const rcs = [...recList("prep").map((r) => ({ r, kind: "prep", ko: ko.get(r.name) || "" })), ...recList("line").map((r) => ({ r, kind: "line", ko: "" }))].map((x) => ({ ...x, keys: [...new Set([x.r.name, x.r.short, x.ko].map(recKey).filter(Boolean))] }));
    const fits = (w, k) => k === w || (w.length >= 2 && k.includes(w) && (w.length >= 3 || k.endsWith(w) || w.length * 2 >= k.length));
    for (let n = Math.min(3, toks.length); n >= 1; n--) for (let i = 0; i + n <= toks.length; i++) {
      let skip = false; for (let j = i; j < i + n; j++) if (used.has(j)) skip = true;
      if (skip) continue;
      const head = toks.slice(i, i + n - 1).map((t) => t[0]).join(""), last = toks[i + n - 1];
      if (n === 1 && (CHAT_STOPW.test(last[0]) || CHAT_STOPW.test(last[1]))) continue;
      for (const tail of [...new Set(last)]) {
        const raw = head + tail, wi = norm(raw), wr = recKey(raw); let got = false;
        if (wi && !CHAT_STOPW.test(wi)) {
          const ex = its.filter((x) => x.c === wi || x.n === wi), hit = ex.length ? ex : its.filter((x) => fits(wi, x.n));
          if (hit.length && (ex.length || hit.length <= 6)) { got = true; hit.forEach((x) => { const sc = wi.length + (ex.length ? 10 : 0) + wi.length / Math.max(1, x.n.length); if (!(items.get(x.it.key) >= sc)) items.set(x.it.key, sc); }); }
        }
        if (wr.length >= 2 && !CHAT_STOPW.test(wr)) {
          const ex = rcs.filter((x) => x.keys.includes(wr)), hit = ex.length ? ex : rcs.filter((x) => x.keys.some((k) => fits(wr, k)));
          if (hit.length && (ex.length || hit.length <= 4)) { got = true; hit.forEach((x) => { const id = x.kind + ":" + x.r.name, sc = wr.length + (ex.length ? 10 : 0) + wr.length / Math.max(1, x.keys[0].length); if (!(recs.get(id) && recs.get(id).sc >= sc)) recs.set(id, { sc, x }); }); }
        }
        if (got) { for (let j = i; j < i + n; j++) used.add(j); break; }
      }
    }
    return { items: [...items].sort((p, q2) => q2[1] - p[1]).map(([k]) => M.items.find((i) => i.key === k)), recs: [...recs.values()].sort((p, q2) => q2.sc - p.sc).map((v) => v.x) };
  }
  /* 프랩 탭 카드와 같은 계산. u 단위 · f 그 단위 하나의 양 · mk 오늘 만들 양(글자, 재고를 넣은 프랩만 · 없으면 충분) · pr 급한 정도 */
  function chatPrepNeed(ex, shelf, s) {
    const dp = ex ? prepDisp(ex.unit, ex.e) : { u: "", f: 1 }; if (ex && ex.label && dp.f === 1) dp.u = ex.label;
    if (!ex || s === "") return dp;
    let r = prepTarget(ex, shelf) - (num(s) * dp.f || 0); if (r <= ex.e * 0.03) return dp;
    if (ex.step > 1 || ex.unit === "EA") r = Math.ceil(r / (ex.step || 1) - 1e-9) * (ex.step || 1);
    return { ...dp, mk: prepRpu(r / dp.f, dp.u, true), pr: r / Math.max(1e-9, ex.e) };
  }
  /* all = 새 두뇌용(chatApp): 줄이지 않고 칸 목록 [{ id, name, lines }] 으로 돌려줌. 아니면 예전처럼 한 글(주제가 아닌 칸은 요약) */
  function chatMore(q, calcOf, all) {
    const S = [], M = model(), dd = (d) => `${mmdd(d)}(${DOW[dow(d)]})`, md = (d) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`, f1 = (x) => (x == null || !isFinite(x) ? "-" : String(Math.round(x * 10) / 10));
    const hm = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
    const cap = (n) => (all ? Infinity : n), sec = (id, name, fn) => { try { const a = fn(); if (a && a.length) S.push({ id, name, lines: a }); } catch (e) { /* 한 칸이 깨져도 나머지는 보냄 */ } };
    const SN = { ok: "정상", warn: "늦음", bad: "확인 필요", none: "아직 없음", info: "참고" };
    const prevQ = (() => { try { const u = chatMsgs().filter((m) => m.r === "u").pop(); return u && Date.now() - (u.at || 0) < 30 * 60e3 ? String(u.t || "") : ""; } catch (e) { return ""; } })();
    const find = (t) => { try { return chatFind(t, M); } catch (e) { return { items: [], recs: [] }; } };
    let F = find(q); if (!F.items.length && !F.recs.length && prevQ) { const P = find(prevQ); F = { items: P.items.slice(0, 2), recs: P.recs.slice(0, 1) }; } /* 이번 질문에 없으면 바로 앞 질문에서(이어 묻기) */
    /* 주제: 질문(과 바로 앞 질문)에 그 화면 말이 있거나 지금 그 화면을 보고 있으면 줄을 다 보내고, 아니면 요약만(글자 수 = 쿠리 비용). '전체·요약·뭐부터' 같은 넓은 질문은 다 보냄 */
    const qq = `${q || ""} ${prevQ}`, dk = (() => { try { return curView === "main" ? dockKeyOf("main") : curView; } catch (e) { return ""; } })();
    const broad = all || /뭐부터|뭘 ?해야|뭐 ?해야|할 ?일|전체|전부|모든|모두|요약|브리핑|한눈|다 ?알려|빠진 ?[거게것]|놓친/.test(q || "");
    const on = (re, ...views) => broad || re.test(qq) || views.includes(dk);
    const T = {
      prep: on(/프랩|프렙|prep|만들|준비|on ?hand|온핸드|쉘프|배치/i, "prep"),
      foh: on(/foh|홀|음료|주류|와인|맥주|시럽|커피|bar|엑스포|expo|지난번|언제 ?시|마지막 ?발주/i, "foh"),
      veg: on(/야채|채소|입고일|사용기한|유통기한|보관|신선|새싹|오래|상한|버려|폐기/, "veg"),
      rep: on(/정확도|오차|적중|학습|두뇌|bom|검증|리포트|데이터 ?요청|채점|어긋|더 ?쓴|덜 ?쓴|1tb|무게|범위/i, "report"),
      file: on(/월별|파일|올[려린리]|수불|메뉴별|연결|숨[긴김겨기]|7일|일주일|세기|업로드|pdf|안 ?보[여이]|사라|없어졌/i, "files", "loc"),
    };
    const cut = new Set(); /* 요약만 보낸 칸 이름 */

    // ① 질문에 나온 품목: 설정 · 계산 근거 · 최근 기록 (이번 질문에 없으면 바로 앞 질문에서)
    sec("item", "질문에 나온 품목 자세히", () => {
      const its = F.items.slice(0, all ? 8 : 3);
      if (!its.length) return null;
      const a = ["[질문에 나온 품목 자세히 · 품목 설정(설정 › 발주 품목 설정 › 품목의 [설정])과 계산 근거 · A = 월 수불현황으로 본 사용량, B = 메뉴 판매 × 레시피로 본 사용량]"];
      let BR = null, BM = null, bm = null; try { BR = brainData(M); } catch (e) { /* */ } try { bm = bomPick(M); BM = bm ? bomData(M, bm) : null; } catch (e) { /* */ }
      const inp = todayInput();
      its.forEach((it) => {
        const c = (db.itemCfg || {})[it.key] || {}, u = it.pk.stock || it.unit || "", ou = it.pk.order || u, LS = it.foh ? LOCS_FOH : LOCS, L = locOf(it), v = { s: "", o: "", ...(inp[it.key] || {}) };
        a.push(`■ ${it.name}${cardName(it) !== it.name ? ` (카드 이름 ${cardName(it)})` : ""}`);
        const set = [`${it.foh ? "FOH" : "BOH"} ${(LS.find(([k]) => k === L) || [, L])[1]}`, it.vendor ? `업체 ${it.vendor}` : "", it.hidden ? "숨김(발주 목록·추천·86에서 빠짐)" : "발주 목록에 보임"];
        if (!it.foh) set.push(`여유분 ${SS_LV[ssLvOf(it)][0]}`);
        if (c.recipeOnly) set.push("레시피로만 계산");
        if (num(c.useK) > 0 && num(c.useK) !== 1) set.push(`사용량 배수 ${c.useK}`);
        if (num(c.shelf) > 0) set.push(`유통기한 ${c.shelf}일`);
        if (it.thaw > 0) set.push(`해동 ${it.thaw}일(입고 다음 날부터 씀)`);
        if (it.box) set.push(`1${it.boxLabel || "BOX"} = ${it.box}${u}`);
        if ((it.pk.mult || 1) > 1) set.push(`${it.pk.mult}${ou} 단위로 발주`);
        if (it.pk.g || it.pk.ml) set.push(`1${u} = ${won(it.pk.g || it.pk.ml)}${it.pk.g ? "g" : "ml"}`);
        if (plainNow(it)) set.push("재고·발주만 하는 품목(사용량 계산 없음)");
        try { const vc = vcfg(it); if (vc.days) set.push(`발주 요일 ${vc.days.map((x) => DOW[x]).join("·")}`); if (vc.off.some((d) => d >= TODAY)) set.push(`발주 없는 날 ${vc.off.filter((d) => d >= TODAY).slice(0, cap(3)).map(dd).join("·")}`); } catch (e) { /* */ }
        a.push("- 설정: " + set.filter(Boolean).join(" · "));
        try {
          const w = orderWindowFor(it, TODAY), m = calcOf && calcOf.get(it.key), r = m && m.r && !m.r.none ? m.r : (() => { const z = calc(it, w, 0, 0); return z.none ? null : z; })();
          if (r) {
            const ab = r.useA != null && r.useB != null && r.wA != null ? ` (A ${f1(r.useA)} · B ${f1(r.useB)} · A 비중 ${Math.round(r.wA * 100)}%)` : r.useA != null ? " (A 수불현황만)" : r.useB != null ? " (B 레시피만)" : " (센 값으로 배운 사용량)";
            a.push(`- 계산: ${w.canOrder === false ? "오늘은 발주일 아님 · " : ""}이번 발주 ${dd(w.deliv)} 입고 · ${w.days}일치 예상 매출 ${won(w.gross)}원 → 사용 예상 ${f1(r.use)}${u}${ab} · 범위 ±${f1(r.sdB)} · 안전재고 ${f1(r.ss)}${r.wkPlus > 0 ? `(주말 여유 ${f1(r.wkPlus)} 포함)` : ""} → 필요 ${f1(r.need)}${u}`
              + (m && m.r && !m.r.none ? ` · 재고 ${f1(m.sv)}${m.est ? "(예상)" : "(셈)"} + 들어올 입고 ${f1(m.inc)} → 모자람 ${f1(Math.max(0, r.short))} → 묶음 올림 → 추천 ${f1(r.orderQty)}${ou}` : "")
              + (r.preShort > 0.05 ? ` · 입고 전에 ${f1(r.preShort)} 모자랄 수 있음(이번 발주로는 못 메움)` : "") + (r.batch && r.batch.notes && r.batch.notes.length ? " · 프랩 배치 반영" : "") + (r.flags && r.flags.length ? ` · 표시: ${r.flags.join(", ")}` : ""));
          }
        } catch (e) { /* */ }
        try { const inc = []; for (let k = 0; k <= 7; k++) { const d = addDays(TODAY, k), n = arrOnDay(it, d); if (n > 0) inc.push(`${dd(d)} ${f1(n)}`); } if (inc.length) a.push(`- 들어올 입고(이미 시킨 것 · 재고 단위): ${inc.join(" · ")}`); } catch (e) { /* */ }
        try { const h = []; for (let k = 0; k <= 14; k++) { const d = addDays(TODAY, -k), x = (db["input." + d] || {})[it.key]; if (!x) continue; const s = counted(x) ? `재고 ${x.s}` : "", o = num(x.o) > 0 ? `발주 ${x.o}` : ""; if (s || o) h.push(`${dd(d)} ${[s, o].filter(Boolean).join(" ")}`); } if (h.length) a.push(`- 최근 15일 기록(앱에 넣은 값 · 재고 ${it.box ? it.boxLabel || "BOX" : u} · 발주 ${ou}): ${h.join(" · ")}`); } catch (e) { /* */ }
        try { const fl = fohLast(it); if (fl) a.push(`- 지난번 발주(MIS 주문현황): ${dd(fl.d)} ${r1(fl.q)}${ou} · 4주 ${fl.n4}번`); } catch (e) { /* */ }
        try { const wk = weeklyOf(it); if (wk) a.push(`- 7일 세기 품목(거의 발주 안 함): 마지막 센 날 ${dd(wk.last)} · 다음 셀 날 ${dd(wk.next)}`); } catch (e) { /* */ }
        try { const b = BR && BR.rows.find((x) => x.key === it.key); if (b && b.n) a.push(`- 발주 두뇌(최근 28일 예상 재고 채점): 맞음 ${b.hit}/${b.n} · 실제 ${bomFmt(b.sa)} / 계산 ${bomFmt(b.sp)}${b.unit} · ${BR_ST[b.state][0]} · ${b.src}`); } catch (e) { /* */ }
        try { const b = BM && BM.rows.find((x) => x.key === it.key); if (b) a.push(`- BOM 검증(${+bm.slice(5)}월): 실제 ${bomFmt(b.act)} · 앱 레시피 ${bomFmt(b.app)} · MIS 이론 ${bomFmt(b.mt)}${b.unit} · ${b.why}`); } catch (e) { /* */ }
        try { const use = new Set(); [...M.liveLine, ...M.livePrep].forEach((rc) => rc.ing.forEach((ing) => { const t = M.resolveIng(ing.n); if (t && t.kind === "item" && t.id === it.key) use.add(String(rc.short || rc.name).replace(/\s*\(.*?\)\s*$/, "")); })); if (use.size) a.push(`- 이 품목을 쓰는 레시피(${use.size}개): ${[...use].slice(0, cap(8)).join(", ")}${use.size > cap(8) ? ` 외 ${use.size - 8}개` : ""}`); } catch (e) { /* */ }
      });
      return a;
    });

    // ② 질문에 나온 레시피 (레시피 탭의 자세히 보기와 같은 자료)
    sec("rec", "질문에 나온 레시피", () => {
      const rs = F.recs.slice(0, all ? 4 : 2); if (!rs.length) return null;
      const a = ["[질문에 나온 레시피 · 레시피 탭과 같은 자료(올린 레시피 PDF 기준)]"];
      rs.forEach(({ r, kind, ko }) => {
        const yl = String(r.yield || "").trim(), ing = (r.ing || []).filter((x) => x && x.n), st = recSteps(r, kind), pt = recPoints(r, kind), tm = recTimeSum(r, kind);
        a.push(`■ ${kind === "prep" ? "Prep" : "Line"} ${recCode(r)} ${ko || recTitle(r)}${(ko || recTitle(r)) !== r.name ? ` (${r.name})` : ""}${yl ? ` · 수율 ${yl}` : ""}${num(r.shelf) > 0 ? ` · 쉘프라이프 ${num(r.shelf)}일` : ""}${tm.length ? ` · ${tm.join(" · ")}` : ""}`);
        if (ing.length) a.push("- 재료: " + ing.slice(0, cap(24)).map((x) => `${x.n}${x.w || x.v ? ` ${[x.w, x.v].filter(Boolean).join(" / ")}` : ""}`).join(" · "));
        if (pt.size.length) a.push("- 크기: " + pt.size.slice(0, cap(4)).join(" / "));
        if (st.steps.length) a.push("- 순서: " + st.steps.slice(0, cap(10)).map((t, i) => `${i + 1}. ${String(t).replace(/^\s*\d+\s*[.)]\s*/, "").slice(0, cap(110))}`).join(" "));
        if (pt.ccp.length) a.push("- 주의: " + pt.ccp.slice(0, cap(3)).map((t) => String(t).slice(0, cap(110))).join(" / "));
      });
      return a;
    });

    // ③ 지금 앱 상태 (설정 화면과 같은 값)
    sec("app", "지금 앱 상태", () => {
      const items = M.items.filter((i) => !i.ledgerOnly), boh = items.filter((i) => !i.foh && !i.hidden), hid = items.filter((i) => i.hidden).length, guess = boh.filter((i) => !((db.itemCfg || {})[i.key] || {}).loc).length;
      const view = curView === "main" ? ({ order: "발주(BOH)", foh: "FOH 발주", prep: "프랩" }[dockKeyOf("main")] || "발주") : VIEW_KO[curView] || curView;
      const ag = db.misAgent || {}, ago = ag.at ? Math.round((Date.now() - ag.at) / 60e3) : null, nowH = new Date().getHours() + new Date().getMinutes() / 60;
      return ["[지금 앱 상태 · 설정 화면과 같은 값]",
        `보고 있는 화면 ${view} · 사전발주 ${preMode ? `ON(${dd(pDay())} 발주를 미리 보는 중)` : "OFF"} · 발주 화면 정렬 ${{ need: "발주필요순", sheet: "발주품목순", order: "주문현황" }[sortSel] || sortSel} · 주말 여유분 ${Math.round(weekendPlus() * 100)}% · ${dow(TODAY) === 0 ? "금일 발주 없음(일요일)" : nowH >= ORDER_CUTOFF_H ? "금일 발주 마감(14:30 지남)" : "금일 발주 가능(14:30 마감)"}`,
        `발주 품목(BOH): ${LOCS.map(([k, t]) => `${t} ${boh.filter((i) => locOf(i) === k).length}`).join(" · ")}${guess ? ` · 위치 추정 ${guess}` : " · 위치 모두 확인됨"}${hid ? ` · 숨김 ${hid}` : ""} · FOH 품목 ${items.filter((i) => i.foh && !i.hidden).length}`,
        `구글 시트 ${!API ? "주소 없음(이 폰에만 저장)" : online ? "연결됨" : "연결 안 됨(이 폰에만 저장 중)"}${pendLeft() ? ` · 아직 못 보낸 입력 ${pendLeft()}개(신호가 잡히면 저절로 보냄)` : ""} · 버튼 비밀번호 ${pinOn() ? "있음" : "없음"} · 매장 PC ${ago == null ? "신호 없음" : `신호 ${ago < 60 ? ago + "분" : Math.round(ago / 60) + "시간"} 전`}${ag.ver ? `(GW Agent ${ag.ver})` : ""} · 쿠리 지식 열쇠 ${kbKey ? "이 폰에 있음" : "이 폰에 없음"}`];
    });

    // ④ Forecast: 이번 주와 다음 주 (Forecast 화면과 같은 값 + 앱이 계산에 쓰는 값)
    sec("fc", "Forecast", () => {
      const a = ["[Forecast 화면(설정 › Forecast) · 하루 Gross Sales(원) · 줄: 날짜 | 데이터 예상(앱이 지난 실적으로 낸 값, 만원 단위) | Forecast(점장이 넣은 값) | 실제 | 오차 = (실제 − Forecast) ÷ Forecast | 계산값 = 오늘부터 발주·프랩 계산에 쓰는 하루 매출]"];
      const fc = db.forecast || {}, man = (v) => (v > 0 ? won(Math.round(v / 1e4) * 1e4) : "–"), w0 = mondayOf(TODAY), srcN = { fc: "Forecast를 앱이 보정", est: "데이터 예상", act: "실적", none: "없음" };
      for (let wkI = 0; wkI < 2; wkI++) {
        const ws = addDays(w0, 7 * wkI); let sf = 0, sa = 0, sfa = 0, sde = 0, n = 0, tile = 0, ent = 0;
        for (let i = 0; i < 7; i++) {
          const d = addDays(ws, i), x = fc[d] || {}, de = dataForecast(d) || 0, fv = num(x.fc) || 0, av = num(x.act);
          sf += fv; sde += de; if (isFinite(av)) { sa += av; sfa += fv; n++; }
          try { const gg = dayGross(d, false); tile += gg.v; if (gg.src === "fc") ent++; } catch (e) { /* */ }
          let t = `${dd(d)}${d === TODAY ? " 오늘" : ""}${isHoliday(d) ? " 공휴일" : ""} | ${man(de)} | ${isFinite(num(x.fc)) ? won(num(x.fc)) : "빈칸"} | ${isFinite(av) ? won(av) : "–"}`;
          if (isFinite(av) && fv > 0) { const r = (av - fv) / fv * 100; t += ` | ${r >= 0 ? "+" : ""}${r.toFixed(0)}%`; }
          if (d >= TODAY) { const g = dayGross(d, false), pc = g.src === "fc" && fv > 0 ? Math.round((g.v / fv - 1) * 100) : 0; t += ` | 계산값 ${won(g.v)}(${srcN[g.src] || g.src}${pc ? ` ${pc > 0 ? "+" : ""}${pc}%` : ""})`; }
          const ex = [];
          try { const why = dfWhyText(d); if (why) ex.push(why); } catch (e) { /* */ }
          try { const ev = evDay(d); if (ev && ev.n) ex.push(`${ev.exh ? "전시회" : ev.conv ? "컨벤션" : "행사"}${famConv(d) ? "·가족" : ""} ${(ev.names || []).map(famName).slice(0, cap(2)).join(", ")}${num(ev.exp) > 0 ? ` 예상 관람 ${won(num(ev.exp))}명` : ""}`); } catch (e) { /* */ }
          try { const pr = promoDay(d); if (pr.length) ex.push(`프로모션 ${pr.map((p) => p.n).join(", ")}`); } catch (e) { /* */ }
          try { const near = schoolDay(d).filter(schoolNear); if (near.length) ex.push(`${[...new Set(near.map((e) => e.k || "졸업식"))].join("·")} ${near.map((e) => e.n).slice(0, cap(3)).join(", ")}`); } catch (e) { /* */ }
          if (ex.length) t += ` | ${ex.join(" · ")}`;
          a.push(t);
        }
        a.push(`${wkI ? "다음 주" : "이번 주"}(${isoWeek(ws).w}주차 ${mmdd(ws)}~${mmdd(addDays(ws, 6))}) 합계: 데이터 예상 ${man(sde)} · 점장이 넣은 Forecast ${won(sf)} · 실제 ${n ? `${won(sa)}(${n}일)` : "–"}${n && sfa ? ` · 실제 ÷ Forecast ${(sa / sfa * 100).toFixed(0)}%(실제가 있는 날끼리)` : ""}${wkI ? "" : ` · 설정 화면 '이번 주 Forecast' 칸 = ${ent ? `${won(tile)}원${ent < 7 ? "(일부 추정)" : ""}(앱이 계산에 쓰는 하루 값 7일 합)` : "입력 필요"}`}`);
      }
      return a;
    });

    // ⑤ 프랩 탭: 오늘 만들 양 (프랩 탭과 같은 계산)
    sec("prep", "프랩 탭", () => {
      const { g, list, entries } = chatOnce("prep", () => prepEntries(M, TODAY)); if (!list.length) return ["[프랩 탭] 프랩 목록이 없음 (설정 › 월별 자료에서 프랩 시트나 Prep 레시피를 올려야 함)"];
      const store = db["prepOnhand." + TODAY] || {}, raw = num(((db.forecast || {})[TODAY] || {}).fc), pc = g.src === "fc" && raw > 0 ? Math.round((g.v / raw - 1) * 100) : 0, rows = []; let nIn = 0;
      entries.forEach(({ name, code, shelf, ex, id }) => {
        const s = store[id] ?? "", dp = chatPrepNeed(ex, shelf, s), pr = dp.pr || 0; if (ex && s !== "") nIn++;
        const need = !ex ? "모름(레시피 연결 없음)" : s === "" ? "재고를 넣어야 나옴" : dp.mk ? dp.mk + dp.u : "충분";
        rows.push({ pr, k: recKey(name), nm: `${name} ${need}`, t: `${code ? code + " " : ""}${name} | ${shelf ? `${shelf}${shelf > 1 ? "days" : "day"}` : "-"} | 예상 ${ex ? prepRpu(ex.e / dp.f, dp.u) + dp.u : "–"}${s === "" && ex ? "" : ` | 재고 ${s === "" ? "안 넣음" : s + dp.u} | 필요량 ${need}`}${ex && ex.hot ? ` | ${ex.hot}` : ""}` });
      });
      const top = rows.filter((x) => x.pr > 0).sort((x, y) => y.pr - x.pr).slice(0, cap(8)).map((x) => x.nm);
      const asked = new Set(F.recs.filter((x) => x.kind === "prep").flatMap((x) => x.keys || []));
      const show = T.prep ? rows : rows.filter((x) => asked.has(x.k)); if (!T.prep) cut.add("프랩 탭");
      return [`[프랩 탭 · 오늘 ${DOW[dow(TODAY)]}요일 Forecast ${won(g.v)}원${g.src === "fc" ? (pc ? `(보정 ${pc > 0 ? "+" : ""}${pc}%)` : "") : "(추정)"} 기준 · 프랩 ${entries.length}개 · 오늘 재고 넣은 것 ${nIn}개]`,
        "줄 읽는 법: 번호 이름 | 쉘프라이프 | 예상 = 이 프랩을 쓸 양(하루 쓰는 프랩은 오늘 하루, 2days 넘는 프랩은 쉘프라이프 절반 기간) | 재고 = 프랩 탭에 오늘 넣은 On Hand | 필요량 = 오늘 만들 양(충분 = 안 만들어도 됨) · 재고를 안 넣은 프랩은 예상까지만 적음(필요량은 재고를 넣어야 나옴)",
        nIn ? (top.length ? `필요량이 예상에 견줘 큰 순서(먼저 만들 것): ${top.join(", ")}` : "재고를 넣은 프랩은 모두 충분") : "오늘은 아직 프랩 재고를 하나도 안 넣어서 필요량이 없음 → 프랩 탭에서 재고(On Hand)를 넣으면 만들 양이 나옴",
        ...show.map((x) => x.t)];
    });

    // ⑥ FOH: 재고·발주만 하는 품목(사용량 계산이 없는 품목)의 지난 발주
    sec("foh", "FOH 재고·발주만 품목", () => {
      const inp = todayInput(), rows = []; let nOff = 0;
      M.items.forEach((it) => { if (!it.foh || it.hidden || !plainNow(it)) return; const fl = fohLast(it), v = inp[it.key] || {}, ou = it.pk.order || it.pk.stock || "", od = isOrderDay(it, TODAY), pe = (() => { try { return od && vcfg(it).days ? plainEst(it, TODAY) : null; } catch (e) { return null; } })(); if (!od) nOff++; /* 예상 재고는 카드처럼 발주일에만 */
        rows.push({ od, t: `${it.key} ${it.vendor || ""} | ${fl ? `지난번 ${dd(fl.d)} ${r1(fl.q)}${ou} · 4주 ${fl.n4}번` : "최근 발주 없음"}${pe && isFinite(pe.v) ? ` | 예상 재고 ${f1(pe.v)}` : ""}${counted(v) || num(v.o) > 0 ? ` | 오늘${counted(v) ? ` 재고 ${v.s}` : ""}${num(v.o) > 0 ? ` 넣음 ${v.o}${ou}` : ""}` : ""}` }); });
      if (!rows.length) return null;
      const allOff = nOff === rows.length, head = `[FOH 발주 탭 · 재고·발주만 하는 품목 ${rows.length}개(사용량 계산 없음 · 센 날이 ${PLAIN_N}번 모이면 계산 시작) · 지난번 = MIS 주문현황 기준${allOff ? " · 오늘은 모두 발주일 아님" : nOff ? ` · 오늘 발주일 아닌 것 ${nOff}개` : ""}]`;
      let days = ""; try { days = [...new Set(M.items.filter((i) => i.foh && !i.hidden && i.vendor).map((i) => i.vendor))].map((v) => { const c = vcfg({ vendor: v }); return c.days || c.off.includes(TODAY) ? `${shortV(v)} ${c.off.includes(TODAY) ? "오늘 휴무(구매팀 공지)" : c.days.map((x) => DOW[x]).join("·")}` : ""; }).filter(Boolean).join(" · "); } catch (e) { /* */ }
      const dayLine = days ? `업체 발주 요일: ${days} · 오늘 발주일이 아닌 업체 품목은 FOH 탭 맨 아래 '숨김'에 접혀 있음(누르면 펼침)` : "";
      if (!T.foh) { cut.add("FOH 재고·발주만 품목"); return [head, dayLine].filter(Boolean); }
      return [head, dayLine, "줄: 품목 업체 | 지난번 발주 · 4주 횟수 | 예상 재고(발주일에만 · 입고 + 수불부 사용량으로 계산) | 오늘 센 재고·넣은 발주(있을 때만)", ...rows.map((x) => x.t + (!allOff && !x.od ? " · 오늘 발주일 아님" : ""))].filter(Boolean);
    });

    // ⑦ 인벤토리 탭 (월재고 세기 진행)
    sec("inv", "인벤토리", () => {
      const P = invProg(M), gs = new Map(); P.T.rows.forEach((r) => { const x = gs.get(r.g) || { n: 0, c: 0 }; if (!r.stop) { x.n++; if (r.counted) x.c++; } gs.set(r.g, x); });
      const off = P.T.rows.filter((r) => r.it && r.counted && invOff(r.totE, P.EXP.get(r.key))).slice(0, cap(8)).map((r) => `${r.name} 센 값 ${invF(r.tot)} / 예상 ${invF(P.EXP.get(r.key))}`);
      const a = [`[인벤토리 탭(월재고 마감용 재고 세기 · 발주 계산에는 안 씀) · ${md(invDay())} 기록 · 원자재 ${P.rc}/${P.need} · 프랩 ${P.pc}/${P.preps.length} 셈]`, `구역별 센 것: ${[...gs].map(([g, x]) => `${g} ${x.c}/${x.n}`).join(" · ")}`];
      if (off.length) a.push(`예상 재고와 차이 큰 것(확인 필요 ${P.offN}개): ${off.join(" · ")}`);
      if (P.T.bad.length) a.push(`환산 못 한 것: ${P.T.bad.slice(0, cap(6)).join(", ")}`);
      return a;
    });

    // ⑧ 야채 입고일 표
    sec("veg", "야채 입고일", () => {
      const rows = vegRows(M); if (!rows.length) return null;
      const m2 = (d) => `${md(d)}(${DOW[dow(d)]})`, stN = { over: "사용기한 지남", soon: "사용기한 곧(내일까지)", ok: "" };
      return [`[야채 입고일 화면(설정 › 더 보기 › 자료 · 연결 › 야채 입고일) · 새싹농산 BOH ${rows.length}개 · 줄: 품목 | 재고 | 남은 재고 중 가장 오래된 입고일(며칠째) | 사용기한 = 그 입고일 + 보관일 | 최근 입고 · 남은 재고는 최근 입고분부터 거꾸로 채워 봄(먼저 온 것부터 썼다고 봄)]`,
        `사용기한 지남 ${rows.filter((r) => r.st === "over").length}개 · 곧 ${rows.filter((r) => r.st === "soon").length}개`,
        ...(T.veg ? rows : (cut.add("야채 입고일"), rows.filter((r) => r.st === "over" || r.st === "soon"))).map((r) => `${cardName(r.it)} | ${r.stock == null ? "모름" : f1(r.stock) + (r.it.pk.stock || "") + (r.cnt ? " 셈" : " 예상")} | ${r.oldest ? `${m2(r.oldest)} 입고분(${r.ageD}일째)` : "입고 기록 없음"}${r.old ? " · 그 전 입고분도 남음" : ""} | ${r.until ? m2(r.until) : "모름"}${stN[r.st] ? " " + stN[r.st] : ""} · 보관 ${r.vd ? r.vd.d + "일" + (r.vd.set ? "" : "(기본값)") : "모름"} | ${r.last ? `최근 입고 ${m2(r.last.d)} ${f1(r.last.q)}` : "4주 안 입고 없음"}`)];
    });

    // ⑨ GW 상황판
    sec("gw", "GW 상황판", () => {
      const rows = gwHealth(), bad = rows.filter((r) => r.s === "bad").length, warn = rows.filter((r) => r.s === "warn").length, sold = [];
      for (let d = mondayOf(TODAY); d <= TODAY; d = addDays(d, 1)) Object.keys(db["soldout." + d] || {}).forEach((k) => sold.push(`${k}(${dd(d)})`));
      let n86 = null; try { n86 = risk86(M, todayInput()).length; } catch (e) { /* */ }
      return [`[GW 상황판(설정 › 매장 PC · 알림 › GW 상황판) · ${bad ? `확인 필요 ${bad}` : warn ? `늦음 ${warn}` : "이상 없음"} · 매장 PC가 MIS에서 받아 오는 자료가 어디까지 왔는지]`,
        rows.map((r) => `${r.t} ${r.v}${r.sub ? `(${r.sub})` : ""}${r.s === "ok" ? "" : ` [${SN[r.s] || r.s}]`}`).join(" · "),
        `${nightNow() ? "내일" : "오늘"} 86 위험 ${n86 == null ? "모름" : n86 + "개"} · 이번 주 품절 기록 ${sold.length}번${sold.length ? `: ${sold.slice(0, cap(6)).join(", ")}` : ""}`];
    });

    // ⑩ 알림 · 자동 실행
    sec("alert", "알림 · 자동 실행", () => {
      const c = lcCfg(), run = lcRunAt(c.time), days = lcDays(), last = days[0], lc = last ? db[last] : null, ag = db.misAgent || {};
      const a = [`[알림 · 자동 실행 화면(설정 › 매장 PC · 알림 › 라인체크 알림)]`,
        `라인체크 알림 ${c.on ? "켬" : "끔"} · 마지막 확인 시각 ${c.time}${run == null ? "(20시 뒤라 매장 PC가 확인 못 함)" : `(매장 PC가 도는 12·16·20시 중 ${run}:00에 확인)`} · 런치 먼저 확인 ${c.lunch || "안 함"} · 볼 구역 ${Object.keys(c.secs).filter((k) => c.secs[k]).join("·") || "없음"} · 알릴 것 ${[c.x ? "X" : "", c.kinds.chk ? "체크 빠짐" : "", c.kinds.inp ? "온도·입력 빠짐" : "", c.kinds.pic ? "사진 빠짐" : ""].filter(Boolean).join("·")} · 빠짐 ${c.min}개부터 알림 · 제외 낱말 ${c.skip || "없음"} · 일요일 쉬기 ${c.skipSun ? "켬" : "끔"}`];
      if (lc) a.push(`마지막 확인 ${last.slice(15).replace("-", "/")} ${lc.at ? hm(lc.at) : ""}${lc.phase === "lunch" ? "(런치만)" : ""} · ${lcMarks(lc.status) || "표시 없음"}${(lc.x || []).length ? ` · X ${lc.x.length}` : ""}${Object.keys(lc.why || {}).map((k) => ` · ${k} 빠짐 ${lc.why[k].items != null ? lc.why[k].items : lcUniq(lc.why[k].miss).length}(${lcUniq(lc.why[k].miss).slice(0, cap(4)).join(", ")})`).join("")}${lc.sent ? ` · 보낸 알림: ${String(lc.sent).slice(0, cap(80))}` : lc.say ? ` · 알림 안 보냄: ${String(lc.say).slice(0, cap(60))}` : ""}`);
      else a.push("라인체크를 확인한 기록이 아직 없음");
      a.push(`매장 PC 자동 수집 ${ag.auto === 0 ? "꺼짐" : ag.auto == null ? "모름" : "켜짐"}(매장 PC 크롬의 GW Agent 확장에서 켜고 끔)`);
      return a;
    });

    // ⑪ 리포트: 발주 정확도
    sec("acc", "발주 정확도", () => {
      const { byWeek, weeks } = repWeeks(M); if (!weeks.length) return ["[발주 정확도] 채점 기록이 아직 없음 (같은 품목 재고를 다른 날 두 번 이상 넣으면 채점)"];
      const w = weeks[weeks.length - 1], list = byWeek.get(w), pl = weeks.length > 1 ? byWeek.get(weeks[weeks.length - 2]) : null, acc = repAcc(list, "pF"), prev = pl ? repAcc(pl, "pF") : null, dlt = prev != null ? Math.round(acc - prev) : null;
      const S2 = repSales(w), hw = repHit(list), hp = pl ? repHit(pl) : null, we = addDays(w, 6), fq = (v, u) => (/^(g|ml|cc)$/i.test(u) ? String(Math.max(1, Math.round(v))) : (Math.round(v * 10) / 10).toFixed(1));
      const ms = [["C 최종(A·B 결합)", repAcc(list, "pF")], ["A 수불현황", repAcc(list, "pA")], ["B 메뉴별 매출현황", repAcc(list, "pB")]].filter((m) => m[1] != null).map(([n, v]) => `${n} ${(+v.toFixed(1)).toFixed(1)}%`);
      return [`[발주 정확도 화면(설정 › 더 보기 › 리포트 › 발주 정확도) · ${isoWeek(w).w}주차 ${mmdd(w)} ~ ${mmdd(we)} · 재고 입력 기준]`,
        `발주 예측 정확도 ${Math.round(acc)}%${dlt == null ? "" : ` (지난주 대비 ${dlt >= 0 ? "▲" : "▼"} ${Math.abs(dlt)}%p)`} · Forecast 정확도 ${S2.act ? Math.round(100 - Math.abs(S2.act - S2.f) / S2.act * 100) + "%" : "–"} · 채점한 품목 ${new Set(list.map((s) => s.key)).size}개 · 재고 입력 ${(db.onhand || []).filter((l) => l.t.slice(0, 10) >= w && l.t.slice(0, 10) <= we).length}건`,
        `방식별: ${ms.join(" · ")}${hw ? ` · 예상 재고 적중 ${Math.round(hw.hit)}% / 오차 ${hw.wape != null ? Math.round(hw.wape) + "%" : "–"}(${hw.n}번 비교${hp ? ` · 지난주 ${Math.round(hp.hit)}%${hp.wape != null ? ` / ${Math.round(hp.wape)}%` : ""}` : ""})` : ""}`,
        `지난 주들: ${weeks.slice(all ? 0 : -7, -1).map((x) => `${isoWeek(x).w}주 ${Math.round(repAcc(byWeek.get(x), "pF"))}%`).join(" · ") || "없음"}`,
        ...(T.rep ? [`오차 범위 큰 품목 10개(예상 사용량 대비 ± 범위): ${repWide(M).map((m) => `${m.it.name} ±${fq(Math.max(0.1, m.sd), m.u)}${m.u}(±${Math.round(m.rel * 100)}% · 예상 사용 ${fq(m.use, m.u)}${m.u})`).join(" / ")}`] : (cut.add("발주 정확도"), [])),
        "뜻: 정확도 = 100 − 품목별 |예상 사용 − 실제 사용| ÷ 실제 사용의 평균(품목마다 100%에서 자름) · 적중 = 예상 재고가 실제 센 값과 1단위(또는 10%) 안으로 맞은 비율 · 오차 = 틀린 양 합 ÷ 센 양 합"];
    });

    // ⑫ 리포트: 학습 상태 · 발주 두뇌 · BOM 검증 · 데이터 요청
    sec("learn", "학습 상태", () => {
      const L = learnLevel(M), a = M.withA.length, b = M.withB.length;
      return [`[학습 상태 화면(설정 › 더 보기 › 리포트 › 학습 상태) · 데이터 학습량 ${L.pct.toFixed(3)}%]`,
        L.parts.map((p) => `${p.t} ${p.v}(${p.p.toFixed(1)}/${p.max}점)`).join(" · "),
        `A · 수불현황: 수불현황 + Gross Sales가 있는 달 ${a}개${a ? `(${+M.withA[0].m.slice(5)}월~${+M.withA[a - 1].m.slice(5)}월)` : ""} · ${M.items.filter((i) => i.rateA != null).length}개 품목 / B · 레시피: 메뉴별 판매 + 레시피가 있는 달 ${b}개 · ${M.items.filter((i) => i.rateB != null).length}개 품목 / D · 고정량 + 비례량: ${M.items.filter((i) => i.fixedA > 0).length}개 품목 / G · 재고채점: ${M.scores.filter((x) => !x.src).length}건`];
    });
    sec("brain", "발주 두뇌", () => {
      const D = brainData(M), c = {}; D.rows.forEach((x) => { c[x.state] = (c[x.state] || 0) + 1; });
      const ln = (x) => `${x.name} ${x.n}구간 실제 ${bomFmt(x.sa)} / 계산 ${bomFmt(x.sp)}${x.unit}(${(x.sa / Math.max(x.sp, 1e-9)).toFixed(2)}배)`;
      const more = D.rows.filter((x) => x.state === "more").sort((p, q2) => q2.gap - p.gap).slice(0, cap(8)), less = D.rows.filter((x) => x.state === "less").sort((p, q2) => p.gap - q2.gap).slice(0, cap(5)), neg = D.bad.slice(0, cap(5));
      const log = (db.learnlog || []).slice().sort((p, q2) => (p.t < q2.t ? 1 : -1)).slice(0, 2);
      const a = [`[발주 두뇌 화면(설정 › 더 보기 › 리포트 › 발주 두뇌) · 최근 28일 센 값으로 앱 계산을 채점]`,
        `예상 재고 맞음 ${D.N ? Math.round(D.H / D.N * 100) + "%" : "–"}(${D.H}/${D.N}) · 배운 품목 ${D.rows.filter((x) => x.n >= 4).length}/${D.rows.length} · 어긋나는 품목 ${(c.more || 0) + (c.less || 0)}(더 씀 ${c.more || 0} · 덜 씀 ${c.less || 0}) · 잘 맞음 ${c.ok || 0} · 자료 모으는 중 ${c.few || 0} · ${brainSumText()}`];
      if (!T.rep) { cut.add("발주 두뇌"); return a; }
      if (more.length) a.push(`계산보다 실제로 더 쓴 품목: ${more.map(ln).join(" / ")}`);
      if (less.length) a.push(`계산보다 실제로 덜 쓴 품목: ${less.map(ln).join(" / ")}`);
      if (neg.length) a.push(`기록 확인(센 값이 전날 재고 + 입고보다 많음): ${neg.map((x) => `${x.name} ${md(x.d)} 센 값 ${bomFmt(x.a) === "–" ? 0 : bomFmt(x.a)}${x.unit} > ${md(x.x)} 재고 + 입고 ${bomFmt(x.base) === "–" ? 0 : bomFmt(x.base)}`).join(" / ")}`);
      if (log.length) a.push(`최근 학습 기록: ${log.map((e) => `${md(e.t.slice(0, 10))} ${e.t.slice(11, 16)}${e.by ? " " + e.by : ""} — ${(e.notes || []).slice(0, cap(3)).map(([k, t]) => String(t).slice(0, cap(70))).join("; ")}`).join(" / ")}`);
      return a;
    });
    sec("bom", "BOM 검증", () => {
      const m = bomPick(M); if (!m) return ["[BOM 검증] 레시피와 월 자료(메뉴 판매 · 수불부)가 있어야 비교할 수 있음"];
      const D = bomData(M, m), c = D.cnt, both = (c.ok || 0) + (c.warn || 0) + (c.bad || 0), bad = D.rows.filter((x) => x.st === "bad").slice(0, cap(10));
      const a = [`[BOM 검증 화면(설정 › 더 보기 › 리포트 › BOM 검증) · ${+m.slice(5)}월 · 앱 레시피로 낸 사용량을 MIS 이론 사용량·실제 사용량과 견줌]`,
        `맞음 ${c.ok || 0}${both ? `(${Math.round((c.ok || 0) / both * 100)}%)` : ""} · 조금 다름 ${c.warn || 0} · 크게 다름 ${c.bad || 0} · 레시피 없이 쓰는 품목 ${c.aonly || 0} · MIS 이론에만 있음 ${c.none || 0} · 전체 ${D.rows.length}`];
      if (!T.rep) { cut.add("BOM 검증"); return a; }
      if (bad.length) a.push(`크게 다른 품목: ${bad.map((x) => `${x.name} 실제 ${bomFmt(x.act)} · 앱 레시피 ${bomFmt(x.app)} · MIS 이론 ${bomFmt(x.mt)}${x.unit}(${x.why})`).join(" / ")}`);
      return a;
    });
    sec("req", "데이터 요청", () => {
      const need = dataRequests(M);
      if (!T.rep) { cut.add("데이터 요청"); return [`[데이터 요청 화면(설정 › 더 보기 › 리포트 › 데이터 요청) · ${need.length}개 · 무게·용량을 알려 주면 계산이 더 정확해지는 것]`]; }
      return [`[데이터 요청 화면(설정 › 더 보기 › 리포트 › 데이터 요청) · ${need.length}개 · 무게·용량을 알려 주면 계산이 더 정확해지는 것]`,
        need.length ? need.slice(0, cap(8)).map((r) => (r.kind === "tb" ? `${r.label} 1TB 무게(레시피 ${r.n}줄 · 지금은 물처럼 15g으로 계산)` : `${r.label} 1${r.unit} 용량(레시피 ${r.n}줄 · 지금은 계산에서 빠짐)`)).join(" / ") + (need.length > cap(8) ? ` 외 ${need.length - 8}개` : "") : "요청할 자료가 없음"];
    });

    // ⑬ 자료: 월별 자료 · 레시피 · 품목 연결
    sec("month", "월별 자료", () => {
      const nowM = TODAY.slice(0, 7), a = [`[월별 자료 화면(설정 › 더 보기 › 자료 · 연결 › 월별 자료) · 달마다 올린 파일]`];
      const ml = monthList(); if (!T.file && ml.length > 3) cut.add("월별 자료");
      (T.file ? ml : ml.slice(-3)).forEach((m) => {
        const d = mget(m), ps = KINDS.map((K) => { const v = d[K.k], inh = !v && (K.k === "line" || K.k === "prep") && hasRecipeBefore(m, K.k); return `${K.t} ${v ? (K.k === "ledger" && v.src === "mis" ? "MIS 자동" : "있음") : inh ? "지난달 것 그대로" : m === nowM ? "달이 끝나면" : "없음"}`; });
        a.push(`${+m.slice(5)}월${m === nowM ? "(진행 중)" : ""}: ${ps.join(" · ")} · Gross Sales ${num(d.gross) || grossFromForecast(m) ? "있음" : "없음"}`);
      });
      return a;
    });
    sec("link", "레시피 · 품목 연결", () => {
      const lastSales = [...M.monthRows].reverse().find((r) => r.theo && Array.isArray(((mget(r.m) || {}).sales || {}).rows)); if (!M.line.length || !lastSales) return ["[레시피 · 품목 연결] Line 레시피와 메뉴별 매출현황을 올리면 연결을 확인할 수 있음"];
      const ingNames = [...new Set(M.liveLine.concat(M.livePrep).flatMap((r) => r.ing.map((i) => i.n)))], badIng = ingNames.filter((n) => !M.resolveIng(n));
      const badMenu = mget(lastSales.m).sales.rows.slice().sort((p, q2) => q2.qty - p.qty).filter((s) => { const r = M.resolveMenu(s.menu, s.cat); return !r || r.auto; });
      return [`[레시피 · 품목 연결 화면(설정 › 더 보기 › 자료 · 연결 › 레시피 · 품목 연결) · 메뉴 ${Math.round(lastSales.menuMapped / Math.max(1, lastSales.menuQty) * 100)}% 연결 · 재료 ${ingNames.length - badIng.length}/${ingNames.length}]`,
        `확인할 메뉴(연결 안 됨·자동 연결) ${badMenu.length}개${badMenu.length ? `: ${badMenu.slice(0, cap(6)).map((s) => s.menu).join(", ")}` : ""} · 연결 안 된 재료 ${badIng.length}개${badIng.length ? `: ${badIng.slice(0, cap(8)).join(", ")}` : ""}`];
    });

    // ⑭ 숨긴 품목 · 7일에 한 번 세는 품목
    sec("hide", "숨긴 품목 · 7일 세기", () => {
      const items = M.items.filter((i) => !i.ledgerOnly), hid = items.filter((i) => i.hidden), inp = todayInput(), wk = [];
      items.forEach((it) => { if (it.hidden) return; try { const w = weeklyOf(it); if (w) { const st = weeklyState(it, inp[it.key]); wk.push(`${cardName(it)}(다음 ${mmdd(w.next)}${st && !st.fold ? ` · 오늘은 위에 보임: ${{ today: "오늘 넣음", due: "셀 날", low: "모자랄 수 있음" }[st.why] || ""}` : ""})`); } } catch (e) { /* */ } });
      if (!T.file) { cut.add("숨긴 품목 · 7일 세기"); return [`[숨긴 품목 ${hid.length}개(발주 목록·추천·86 알림에서 빠짐 · 설정 › 발주 품목 설정에서 되돌림) · 7일 세기 품목 ${wk.length}개(거의 발주 안 하는 품목 · 7일에 한 번만 셈 · 셀 날이 아니면 발주 목록 맨 아래에 접힘)]`]; }
      const a = [`[숨긴 품목 ${hid.length}개(발주 목록·추천·86 알림에서 빠짐 · 설정 › 발주 품목 설정에서 되돌림)] ${hid.slice(0, cap(40)).map((i) => cardName(i)).join(", ")}${hid.length > cap(40) ? ` 외 ${hid.length - 40}개` : ""}`];
      if (wk.length) a.push(`[7일 세기 품목 ${wk.length}개(거의 발주 안 하는 품목 · 7일에 한 번만 셈 · 셀 날이 아니면 발주 목록 맨 아래에 접힘)] ${wk.slice(0, cap(45)).join(", ")}${wk.length > cap(45) ? ` 외 ${wk.length - 45}개` : ""}`);
      return a;
    });

    if (all) return S;
    if (!S.length) return "";
    const toc = `[발주 화면 밖 자료 · 아래 순서로 들어 있음] ${S.map((s) => s.name + (cut.has(s.name) ? "(요약)" : "")).join(" / ")}${cut.size ? "\n(요약) = 줄을 줄여 보낸 칸. 그 화면 이름(프랩 · FOH · 야채 입고일 · 정확도 · 발주 두뇌 · BOM · 월별 자료 · 숨긴 품목)을 넣어 물으면 줄을 다 보냄" : ""}`;
    let out = [toc, ...S.map((s) => s.lines.join("\n"))].join("\n");
    if (out.length > CHAT_MORE_MAX) out = out.slice(0, out.lastIndexOf("\n", CHAT_MORE_MAX)) + "\n(뒤는 길어서 줄임)";
    return out;
  }
  const CHAT_CK = '<span class="chat-ck" aria-hidden="true">C</span>'; /* 12/13 클로드 답은 쿠리 얼굴 대신 C 표시 */
  const CHAT_AV = '<img class="oder-av" src="icons/oder-96.webp" alt="" width="28" height="28" decoding="async">'; /* 12/10 KM이 보낸 쿠리 캐릭터(초록 배경을 지운 것) */
  function renderChat() {
    const dlg = $("chatDlg"), list = $("chatList"); if (!dlg || !dlg.open || !list) return;
    const ms = chatMsgs(), sig = JSON.stringify([ms.length, ms.length ? ms[ms.length - 1].at : 0, chatBusy, chatErr, chatPendT]);
    $("chatGo").disabled = chatBusy; $("chatNew").hidden = !ms.length || chatBusy;
    if (sig === chatSig) return; chatSig = sig;
    let html = "", lastT = 0;
    ms.forEach((m) => { if (m.at && m.at - lastT > 30 * 60e3) html += `<div class="chat-t">${chatHm(m.at)}</div>`; lastT = m.at || lastT; html += m.r === "a" ? `<div class="chat-row">${m.src === "claude" ? CHAT_CK : CHAT_AV}<div class="chat-m a${m.src === "claude" ? " ck" : ""}">${m.src === "claude" ? `<span class="chat-src">클로드</span>` : ""}${chatFmt(m.t)}${m.pk ? `<span class="chat-pk">피클에게 보냄</span>` : ""}${m.dv ? `<span class="chat-pk">앱 수정 요청 접수</span>` : ""}${m.ck ? `<span class="chat-pk">클로드에게 보냄</span>` : ""}${m.mm ? `<span class="chat-pk">기억함</span>` : ""}${m.bd ? `<span class="chat-bd">깊게 생각함</span>` : ""}</div></div>` : `<div class="chat-m u${m.src === "pickle" ? " pk" : ""}">${m.src === "pickle" ? `<span class="chat-src">피클</span>` : ""}${chatPicsHtml(chatThumbs.get(m.at)) || (m.img ? `<span class="chat-imgn">사진 ${m.img}장</span>` : "")}${esc(m.t)}</div>`; });
    if (chatPendT) html += `<div class="chat-m u">${chatPicsHtml(chatPendPics.map((p) => p.thumb))}${esc(chatPendT)}</div>`;
    if (chatBusy) html += `<div class="chat-row busy">${CHAT_AV}<div class="chat-m a wait" aria-label="생각 중"><span id="chatWaitT">자료 보는 중</span> <i></i><i></i><i></i> <small id="chatSec"></small></div></div>`;
    if (chatErr) html += `<div class="chat-m err">${esc(chatErr)}</div>`;
    if (!html) html = `<div class="chat-empty"><img class="oder-hero" src="icons/oder-224.webp" alt="" width="112" height="112" decoding="async"><b>안녕하세요, 쿠리예요</b>발주 화면의 재고·예상 재고·하루 사용량·86 표시와 메모·입고 날${kbKey ? ", 매뉴얼(레시피·Shelf Life·POS)" : ""}을 보고 답해요.<br>시트에 쓰거나 전송하지는 않아요.<div class="chat-sug">${["월요일까지 모자랄 품목?", "오늘 추천보다 적게 넣은 것", "휴무 전에 챙길 것"].map((q) => `<button type="button" data-q="${esc(q)}">${esc(q)}</button>`).join("")}</div></div>`;
    list.innerHTML = html;
    list.querySelectorAll("[data-q]").forEach((b) => (b.onclick = () => chatSend(b.dataset.q)));
    list.scrollTop = list.scrollHeight;
  }
  // 12/10 KM 아이폰 "채팅 누르면 창이 짤린다": 키보드가 뜨면 iOS는 보이는 칸(visualViewport)만 줄이고 화면을 위로 밀어
  //  100dvh 채팅창 머리가 잘리고 입력칸 밑이 빔 → 열려 있는 동안 창을 보이는 칸 높이·위치에 맞춤
  let chatKb = false;
  const chatFit = () => {
    const dlg = $("chatDlg"), vv = window.visualViewport; if (!dlg) return;
    if (!dlg.open || !vv) { dlg.style.top = dlg.style.height = ""; dlg.classList.remove("kb"); chatKb = false; return; }
    const kb = window.innerHeight - vv.height > 120;
    dlg.style.height = Math.round(vv.height) + "px"; dlg.style.top = Math.round(vv.offsetTop) + "px";
    dlg.classList.toggle("kb", kb);
    if (kb && !chatKb) { const l = $("chatList"); if (l) l.scrollTop = l.scrollHeight; }
    chatKb = kb;
  };
  if (window.visualViewport) { visualViewport.addEventListener("resize", chatFit); visualViewport.addEventListener("scroll", chatFit); }
  function chatOpen() {
    const dlg = $("chatDlg"); if (!dlg || dlg.open) return;
    chatSig = ""; dlg.showModal(); document.documentElement.style.overflow = "hidden"; chatFit();
    requestAnimationFrame(() => dlg.classList.add("on"));
    renderChat();
  }
  function chatClose() {
    const dlg = $("chatDlg"); if (!dlg || !dlg.open) return;
    dlg.classList.remove("on"); document.documentElement.style.overflow = "";
    const done = () => { if (!dlg.classList.contains("on") && dlg.open) dlg.close(); chatFit(); };
    matchMedia("(prefers-reduced-motion: reduce)").matches ? done() : setTimeout(done, 240);
  }
  async function chatSend(q) {
    const t0q = String(q || "").trim(); if ((!t0q && !chatPics.length) || chatBusy) return;
    const t = t0q || "이 사진 보고 알려 줘";
    if (!API) { chatErr = "구글 시트 주소가 없어 쿠리를 부를 수 없어요 (설정 → 시트 주소)"; renderChat(); return; }
    chatBusy = true; chatErr = ""; chatPendT = t; chatPendPics = chatPics; chatPics = []; chatPicsRender(); $("chatIn").value = ""; chatGrow(); renderChat();
    const t0 = Date.now(), tick = setInterval(() => { const e = $("chatSec"), sec = Math.round((Date.now() - t0) / 1000), w = $("chatWaitT"); if (e) e.textContent = sec + "초"; if (w && sec >= 8) w.textContent = "깊게 생각하는 중"; }, 1000); /* 12/13 어려운 질문은 깊은 두뇌가 오래 생각함 → 8초 넘으면 글을 바꿔 멈춘 게 아님을 알림 */ /* 기다리는 동안 초를 보여 줌 (멈춘 게 아님을 알게) */
    try {
      const re = !chatPendPics.length && chatKeep && Date.now() - chatKeep.at < 20 * 60e3 && chatKeep.n < 6 ? chatKeep.pics : [], pics = chatPendPics.length ? chatPendPics : re;
      const d = await apiCall({ action: "chat", text: t, ...chatData(t), ...(kbKey ? { kk: kbKey } : {}), ...(pics.length ? { imgs: pics.map((p) => ({ t: p.t, d: p.d })) } : {}), ...(re.length ? { reimg: 1 } : {}) });
      if (chatPendPics.length) chatKeep = { pics: chatPendPics, at: Date.now(), n: 0 }; else if (re.length) chatKeep.n++;
      if (d && d.boardChat) {
        db.boardChat = d.boardChat; lsSave();
        if (chatPendPics.length) { const mine = [...(d.boardChat.msgs || [])].reverse().find((m) => m.r === "u" && m.img); if (mine) chatThumbs.set(mine.at, chatPendPics.map((p) => p.thumb)); }
      }
    } catch (e) {
      chatErr = String((e && e.message) || "답을 받지 못했어요").replace(/^HTTP \d+$/, "시트 서버에 연결하지 못했어요 · 잠시 뒤 다시");
      if (!$("chatIn").value && t0q) $("chatIn").value = t0q;
      if (chatPendPics.length && !chatPics.length) { chatPics = chatPendPics; chatPicsRender(); } // 실패하면 사진도 되돌림
    } finally { clearInterval(tick); chatBusy = false; chatPendT = ""; chatPendPics = []; chatSig = ""; renderChat(); renderMemo(); }
  }
  const chatGrow = () => { const ta = $("chatIn"); if (!ta) return; ta.style.height = "auto"; ta.style.height = Math.min(140, ta.scrollHeight + 2) + "px"; };
  (function chatWire() {
    const dlg = $("chatDlg"); if (!dlg) return;
    $("chatX").onclick = chatClose;
    dlg.addEventListener("cancel", (e) => { e.preventDefault(); chatClose(); });
    dlg.addEventListener("click", (e) => { if (e.target === dlg) { const r = dlg.getBoundingClientRect(); if (e.clientX < r.left) chatClose(); } });
    $("chatF").onsubmit = (e) => { e.preventDefault(); chatSend($("chatIn").value); };
    $("chatAtt").onclick = () => $("chatFile").click();
    $("chatFile").onchange = async (e) => { const fl = [...(e.target.files || [])]; e.target.value = ""; await chatAddFiles(fl); }; /* 파일을 다 받은 뒤 비움(삼성 카메라) */
    $("chatIn").addEventListener("paste", (e) => { const fl = [...((e.clipboardData && e.clipboardData.files) || [])].filter((f) => /^image\//.test(f.type)); if (fl.length) { e.preventDefault(); chatAddFiles(fl); } });
    $("chatIn").addEventListener("input", chatGrow);
    $("chatIn").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && matchMedia("(pointer: fine)").matches) { e.preventDefault(); chatSend($("chatIn").value); } });
    $("chatNew").onclick = () => { if (confirm("대화를 지울까요? 모든 폰에서 지워져요")) { setKey("boardChat", { msgs: [], at: Date.now() }); chatKeep = null; chatErr = ""; chatSig = ""; renderChat(); renderMemo(); } };
  })();
  // ---- 쿠리 매뉴얼 지식 (12/10 KM "너가 아는 모든 지식 정리해서 넣어주자" · 보호는 KM이 '지식 열쇠' 고름) ----
  //  매뉴얼·레시피·Shelf Life·POS 정리본(글 파일)을 서버(action "kb")에 올림. 서버는 시트 읽기로 안 내보내고, 지식 열쇠가 맞는 폰의 채팅에서만 쿠리가 찾아 읽음.
  //  열쇠는 처음 올릴 때 정하고 이 폰에만 저장. 다른 폰은 [이 폰에 열쇠 넣기]로 한 번 넣음. 시트·저장소·채팅에는 열쇠를 적지 않음.
  const LS_KBK = "order-kb-key";
  let kbKey = ""; try { kbKey = localStorage.getItem(LS_KBK) || ""; } catch {}
  const setKbKey = (v) => { kbKey = String(v || ""); try { kbKey ? localStorage.setItem(LS_KBK, kbKey) : localStorage.removeItem(LS_KBK); } catch {} };
  const kbInfoText = () => { const i = db.orderKBInfo; if (!i || !i.n) return "아직 올린 지식 없음"; const d = new Date(i.at || 0); return `${Number(i.n).toLocaleString()}자 · ${i.sec || 0}묶음 · ${d.getMonth() + 1}/${d.getDate()} 올림`; };
  const kbSumText = () => (db.orderKBInfo && db.orderKBInfo.n ? `${kbInfoText()} · 이 폰 ${kbKey ? "열쇠 있음" : "열쇠 없음"}` : "매뉴얼·레시피 정리본을 올리면 쿠리가 찾아 읽어요");
  function renderKb() {
    if (!$("kbInfo")) return;
    $("kbInfo").textContent = kbInfoText();
    $("kbSum").textContent = kbKey ? "이 폰: 열쇠 있음" : "이 폰: 열쇠 없음";
    $("kbKeyBtn").textContent = kbKey ? "이 폰 열쇠 지우기" : "이 폰에 열쇠 넣기";
  }
  const kbAsk = (first) => { const v = prompt(first ? "지식 열쇠를 새로 정해 주세요 (6자 이상)\n다른 폰에도 이 열쇠를 넣어야 쿠리가 지식을 써요. 잊지 않게 따로 적어 두세요." : "지식 열쇠를 입력해 주세요"); return v ? v.trim() : ""; };
  (function kbWire() {
    if (!$("kbUp")) return;
    $("kbUp").onclick = () => { if (!API) { toast("구글 시트 주소가 없어요 (설정 → 시트 연결)"); return; } $("kbFile").click(); };
    $("kbFile").onchange = async () => {
      const f = $("kbFile").files[0]; $("kbFile").value = ""; if (!f) return;
      if (f.size > 1500000) { toast("파일이 너무 커요 (1.5MB까지)"); return; }
      const text = await f.text();
      if (!text.trim()) { toast("빈 파일이에요"); return; }
      const kk = kbKey || kbAsk(!(db.orderKBInfo && db.orderKBInfo.n)); if (!kk) return;
      toast("쿠리 지식을 올리는 중…");
      try {
        const d = await apiCall({ action: "kb", kk, text, name: f.name });
        setKbKey(kk); if (d && "orderKBInfo" in d) { db.orderKBInfo = d.orderKBInfo; lsSave(); }
        toast(`쿠리 지식을 올렸어요 · ${text.length.toLocaleString()}자`);
      } catch (e) { toast(String((e && e.message) || "올리지 못했어요")); }
      renderKb(); chatSig = "";
    };
    $("kbKeyBtn").onclick = async () => {
      if (kbKey) { if (confirm("이 폰의 지식 열쇠를 지울까요? 쿠리가 이 폰에서는 매뉴얼 지식 없이 답해요")) setKbKey(""); renderKb(); chatSig = ""; return; }
      const kk = kbAsk(false); if (!kk) return;
      try {
        const d = await apiCall({ action: "kb", kk });
        setKbKey(kk); if (d && "orderKBInfo" in d) { db.orderKBInfo = d.orderKBInfo; lsSave(); }
        toast("열쇠가 맞아요 · 이 폰 쿠리가 매뉴얼 지식을 써요");
      } catch (e) { toast(String((e && e.message) || "확인하지 못했어요")); }
      renderKb(); chatSig = "";
    };
  })();
  function memoEdit() {
    const el = $("memoCard"), m = db.boardMemo || {};
    memoEditing = true; el.dataset.h = "";
    el.innerHTML = `<div class="memo-h"><b>메모</b></div><textarea class="memo-in" id="memoIn" rows="4" maxlength="600" placeholder="예) 12/11 새싹농산 발주 없음 → 오늘 월요일 사용량까지">${esc(memoOn(m) ? m.text || "" : "")}</textarea><div class="memo-act"><button type="button" class="btn ghost" id="memoCancel">취소</button><button type="button" class="btn" id="memoSave">저장</button></div>`;
    const ta = $("memoIn"); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
    $("memoCancel").onclick = () => { memoEditing = false; renderMemo(); };
    $("memoSave").onclick = () => { const t = ta.value.replace(/\s+$/, "").slice(0, 600); memoEditing = false; setKey("boardMemo", { text: t, at: Date.now() }); renderMemo(); toast(t ? "메모 저장 · 모든 폰에 보여요" : "메모를 지웠어요"); };
  }
  function renderMain() {
    renderTop();
    renderMemo();
    // 사전발주 ON면 고른 발주일 기준으로 요일 띠·안내를 보여줌
    const od = preMode ? pDay() : TODAY;
    const M = model(), win = orderWindow(od);
    // 요일 띠
    // 입고일이 다음 주면 띠를 뒤로 밀어서 발주일과 입고일이 같이 보이게 (화살표가 밖으로 안 나가게)
    const mon = win.deliv > addDays(mondayOf(od), 6) ? addDays(win.deliv, -6) : mondayOf(od);
    requestAnimationFrame(() => drawWeekArc());
    $("weekStrip").innerHTML = [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const d = addDays(mon, i);
      if (dow(d) === 0) return `<div class="off"><b>일</b><span>없음</span></div>`;
      return `<div class="${d === od ? "today" : d === win.deliv ? "deliv" : ""}"><b>${DOW[dow(d)]}</b><span>→${DOW[dow(delivery(d))]}</span></div>`;
    }).join("");
    const b = $("orderBanner");
    if (!M.items.length && API && !pulled && !pullTried) { b.className = "banner soft"; b.innerHTML = "<span>구글 시트에서 발주 자료를 불러오는 중이에요…</span>"; } /* 12/7 KM "O": 받는 동안엔 '먼저 올려 주세요' 대신 */
    else if (!M.items.length) { b.className = "banner warn"; b.innerHTML = "<span>데이터 파일에서 발주 시트나 수불현황을 먼저 올려 주세요.</span>"; }
    else if (dow(od) === 0) { b.className = "banner soft"; b.innerHTML = "<span>오늘은 일요일이라 발주가 없어요. 월요일 기준으로 미리 볼 수 있어요.</span>"; }
    else {
      b.className = "banner" + (win.est ? " soft" : "");
      b.innerHTML = `<span><b class="b1">${od === TODAY ? "오늘 발주" : `${DOW[dow(od)]} ${mmdd(od)} 사전발주`} → ${DOW[dow(win.deliv)]} ${mmdd(win.deliv)} 입고</b><small class="b2"><em>${win.covered.join("·")}</em> 사용분${win.est ? ` · Forecast 없는 날 ${win.est}일은 추정` : ""}${fcBias().label ? ` · Forecast 보정 ${fcBias().label}` : ""}${win.wkGross > 0 && weekendPlus() > 0 ? ` · 주말 여유 +${Math.round(weekendPlus() * 100)}%` : ""}${preMode && od > TODAY ? ` · 그 사이 발주는 추천량대로 넣는다고 보고 계산` : ""}</small></span><span class="bsum"><small>${win.days > 1 ? `${DOW[dow(od)]}~${DOW[dow(addDays(win.end, -1))]} ${win.days}일 매출 합계` : `${DOW[dow(od)]} 매출`}</small>${won(win.gross)}원</span>`;
    }
    const vendors = [...new Set(M.items.filter((i) => !i.ledgerOnly && !i.hidden && inScope(i) && showsToday(i)).map((i) => i.vendor).filter(Boolean))];
    if (scope === "foh") fohRows().forEach((r) => { if (r && r.vendor && !vendors.includes(r.vendor)) vendors.push(r.vendor); }); // FOH: 온세물류(계산) + 다른 업체(간단 목록)
    if (cat && !vendors.includes(cat)) cat = null;
    // 11/19 UI 점검: 업체가 4개 넘으면 한 줄에 못 들어가 글자가 잘림(발주 탭 한성물산이 생기며 4개) → 4개는 2칸×2줄, 5개부터 3칸씩
    $("cats").classList.toggle("foh", vendors.length > 3); $("cats").style.setProperty("--vcols", vendors.length === 4 ? 2 : 3);
    $("cats").innerHTML = vendors.map((c) => {
      const n = M.items.filter((it) => !it.ledgerOnly && !it.hidden && inScope(it) && showsToday(it) && it.vendor === c).length + (scope === "foh" ? fohRows().filter((r) => r.vendor === c && !fohCalc(r)).length : 0);
      return `<button type="button" data-c="${esc(c)}" aria-pressed="${c === cat}">${esc(scope === "foh" ? shortV(c) : c)}<span class="cnt">${n}</span></button>`;
    }).join("");
    renderList();
    renderMis();
    if (enterBoot && M.items.length && !$("v-main").hidden) { enterBoot = false; requestAnimationFrame(() => enterIn($("v-main"))); } /* 앱을 처음 열 때 한 번 */
    try { renderFoh(); } catch (e) {} // FOH 발주 탭이 열려 있으면 같이 (시작 때 아직 준비 전이면 건너뜀)
  }
  // ---------- MIS 자동입력 (폰 → PC) ----------
  // 폰에서 [보내기] → 시트 misPush = {date, status: pending} → PC의 MIS 탭(북마크 "자동 대기", mis-agent.js)이 20초 안에 받아 넣고 저장 → 결과를 misPush에 적음
  //  PC는 2분마다 misAgent.at 기록 → 3분 넘게 없으면 "PC 연결 안 됨"
  let misFastUntil = 0;
  // 11/19 KM 4번 "ㅇㅋ 데이터보다 이상하면 빨간 글씨": GW 전송 전 확인 화면. 줄마다 앱 추천(넣을 때 계산한 r)과 넣은 발주량, 많이 다르면 빨강
  //  빨강 = 차이가 1단위보다 크고 추천의 30%보다 큼 (추천 2 → 4, 추천 10 → 14, 추천 0 → 2). 추천이 없던 품목(재고 안 넣음·FOH 재고·발주만)은 회색 "추천 없음"
  const misOdd = (w) => w.r != null && Math.abs(w.q - w.r) > Math.max(1, 0.3 * w.r);
  // 11/19 KM "발주 추천인데 안 넣은 것도 넣어 줘, 파란색 음수": 오늘 재고를 센 품목 중 앱이 발주 필요(추천 > 0)인데 발주 칸이 비어 있는 것. 보내지는 않고 확인만
  function misMissed() {
    const M = model(), inp = todayInput(), out = [];
    M.items.filter((i) => !i.ledgerOnly && !plainNow(i)).forEach((it) => {
      const v = { s: "", o: "", ...(inp[it.key] || {}) }; if (!counted(v) || num(v.o) > 0) return;
      const w = orderWindowFor(it, TODAY); if (!w.canOrder) return;
      const s0 = availOf(it, v); if (!isFinite(s0)) return;
      const rc = calc(it, w, s0, incNow(it)); if (!rc || rc.none || !(rc.orderQty > 0)) return;
      out.push({ name: it.name, key: it.key, q: 0, r: rc.orderQty, vendor: it.vendor || "", unit: it.pk.order || it.pk.stock || "", missed: true });
    });
    return out;
  }
  // 12/4 KM "전송 눌렀는데 한 업체 안 넣었으면 팝업 (새싹농산 발주없음)" → 시안 B 깔끔하게: 확인 창 전에 먼저 뜸
  //  오늘이 발주일인 업체인데 넣은 것이 0개이고, 지난 4주 같은 요일 앱 입력(기록 있는 날 3번 이상)에 매번 넣었으면 경고 (12/3: 새싹농산 지난 목 10~15개)
  function misGaps(list) {
    const has = new Set(list.map((w) => w.vendor || "기타")), miss = misMissed(), out = new Map();
    // 12/4: 지난 같은 요일 기록은 앱 입력(input)에서 셈 — MIS에 바로 넣는 주류·한성물산은 앱 입력에 없으므로 매주 뜨지 않게(11/23·11/30 월요일 시험)
    const vOf = new Map([...(((db["master.foh"] || {}).rows) || []), ...(((db["master.order"] || {}).rows) || [])].map((r) => [r.name, r.vendor || ""]));
    const past = (v) => [7, 14, 21, 28].map((k) => { const m = db["input." + addDays(TODAY, -k)]; return m ? Object.entries(m).filter(([n, x]) => vOf.get(n) === v && num((x || {}).o) > 0).length : null; });
    model().items.forEach((it) => { const v = it.vendor; if (!v || it.ledgerOnly || has.has(v) || out.has(v)) return; const w = orderWindowFor(it, TODAY); if (w && w.canOrder) out.set(v, { v, deliv: w.deliv }); });
    return [...out.values()].map((g) => ({ ...g, rec: miss.filter((w) => w.vendor === g.v).length, past: past(g.v) })).filter((g) => { const k = g.past.filter((n) => n != null); return k.length >= 3 && k.every((n) => n > 0); });
  }
  // 12/4 KM "딱 봐도 실수로 빠진 품목, 말도 안 되게 적게·많이 넣은 품목도 띄워" — 11/1~12/3 입력 기록으로 맞춘 기준(28일 중 5일만 뜸, 12/3 채소 잡음)
  //  많음 = 추천의 3배 이상이고 평소(지난 8번 발주의 가운데 값)의 3배 이상, 차이 4 이상 · 적음 = 추천·평소의 1/3 이하, 차이 4 이상
  //  빠짐 = 안 넣었고 앱 추천 2 이상, 지난 4주 같은 요일(기록 있는 날 3번 이상)에 매번 넣던 품목. 업체째 빠졌으면 업체 한 줄(misGaps)로만
  function misOdds(list, gapV) {
    const past = new Map(), wk = [7, 14, 21, 28].map((k) => db["input." + addDays(TODAY, -k)]).filter(Boolean);
    Object.keys(db).filter((k) => /^input\.\d{4}-\d\d-\d\d$/.test(k) && k.slice(6) < TODAY).sort().forEach((k) => Object.entries(db[k] || {}).forEach(([n, v]) => { const o = num((v || {}).o); if (o > 0) { if (!past.has(n)) past.set(n, []); past.get(n).push(o); } }));
    const usual = (n) => { const a = (past.get(n) || []).slice(-8).sort((x, y) => x - y), h = a.length >> 1; return a.length < 3 ? null : a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2; };
    const out = [];
    list.forEach((w) => { const u = usual(w.name), r = w.r, q = w.q; if (!(r > 0) || u == null) return;
      if (q >= 3 * r && q >= 3 * u && q - Math.max(r, u) >= 4) out.push({ k: "many", w, u });
      else if (r >= 3 && u >= 3 && q <= Math.min(r, u) / 3 && Math.min(r, u) - q >= 4) out.push({ k: "few", w, u }); });
    if (wk.length >= 3) misMissed().forEach((w) => { if (w.r >= 2 && !gapV.has(w.vendor) && wk.every((d) => num((d[w.key] || d[w.name] || {}).o) > 0)) out.push({ k: "miss", w, u: usual(w.key) }); });
    return out;
  }
  // 이 앱 모양의 물음 창. rows = [{ k, n 이름, sub, tag }] · lines = 글 줄 · go = '그대로' 단추(없으면 단추 하나) · back = 눌러도 안전한 단추 → go 를 눌렀으면 true
  function misAsk(o) {
    const dlg = $("misGapDlg"), rows = o.rows || [], lines = o.lines || [];
    if (!dlg || !dlg.showModal) { const t = [o.title, ...lines, ...rows.map((r) => `[${r.tag}] ${r.n} · ${r.sub}`)].join("\n"); if (o.go) return Promise.resolve(confirm(t + "\n\n" + o.go + "?")); alert(t); return Promise.resolve(false); }
    dlg.innerHTML = `<form method="dialog"><h3>${esc(o.title)}</h3>` + (o.sub ? `<p class="mw-sub">${esc(o.sub)}</p>` : "") + (lines.length ? `<div class="mw-lines">${lines.map((t) => `<p>${esc(t)}</p>`).join("")}</div>` : "") +
      (rows.length ? `<div class="mw-list">${rows.map((r) => `<div class="mw-row k-${r.k}"><div><b>${esc(r.n)}</b><small>${esc(r.sub)}</small></div><span class="mw-tag">${esc(r.tag)}</span></div>`).join("")}</div>` : "") +
      `<div class="md-btns${o.go ? "" : " one"}">${o.go ? `<button value="ok" class="md-no mw-skip">${esc(o.go)}</button>` : ""}<button value="no" class="md-ok">${esc(o.back)}</button></div></form>`;
    return new Promise((res) => { dlg.addEventListener("close", () => res(dlg.returnValue === "ok"), { once: true }); dlg.returnValue = "no"; dlg.showModal(); const l = dlg.querySelector(".mw-list"); if (l) l.scrollTop = 0; dlg.querySelector(".md-ok").focus(); });
  }
  const misNm = (w) => { const it = keyItem && keyItem.get(w.key || w.name); return it ? cardName(it) : shortNm(w.name); };
  function misGapConfirm(list, pl) {
    const gs = misGaps(list), od = misOdds(list, new Set(gs.map((g) => g.v))), warn = pl ? pl.warn.filter((w) => w.k !== "nocode") : []; if (!gs.length && !od.length && !warn.length && !(pl && pl.zero.length > 3)) return Promise.resolve(true);
    const names = gs.map((g) => shortV(g.v)).join(" · "), wd = DOW[dow(TODAY)], f1 = (x) => Math.round(x * 10) / 10;
    const line = (g) => { const p = g.past.filter((n) => n > 0); return [g.deliv ? `${mmdd(g.deliv)}(${DOW[dow(g.deliv)]}) 도착분` : "", g.rec ? `앱 추천 ${g.rec}개` : "", p.length >= 3 ? `\n지난 ${wd}요일 ${Math.min(...p) === Math.max(...p) ? Math.min(...p) : Math.min(...p) + "~" + Math.max(...p)}개 넣음` : ""].filter(Boolean).join(" · ").replace(" · \n", "\n"); };
    const TAG = { gap: "업체 없음", miss: "빠짐", many: "많음", few: "적음", typo: "숫자 확인", zero: "지움" };
    /* 12/31 (GWC.check): 0이 하나 더 붙었거나 두 번 눌린 숫자 · 지금까지 넣은 적 없는 큰 수. 위의 '많음'과 같은 품목이면 한 줄로 · MIS에서 0으로 지우는 품목이 셋을 넘으면 여기서 한 번 멈춤 */
    const typo = new Map(warn.map((w) => [w.name, w])), seen = new Set(od.map((o) => o.w.name)), zs = pl && pl.zero.length > 3 ? pl.zero : [];
    const rows = [...gs.map((g) => ({ k: "gap", n: `${shortV(g.v)} 전체`, sub: line(g).split("\n").map((x) => x.replace(/^.*도착분 · /, "").replace(/ 넣음$/, "")).join(" · ") })),
      ...od.map((o) => { const w = typo.get(o.w.name); return w && w.k === "typo" ? { k: "typo", n: misNm(o.w), sub: `넣은 ${f1(o.w.q)}${o.w.unit} · ${w.why}` } : { k: o.k, n: misNm(o.w), sub: o.k === "miss" ? `추천 ${f1(o.w.r)}${o.w.unit} · 매주 ${wd}요일 넣던 품목` : `넣은 ${f1(o.w.q)}${o.w.unit} · 추천 ${f1(o.w.r)} · 평소 ${f1(o.u)}` }; }),
      ...warn.filter((w) => !seen.has(w.name)).map((w) => ({ k: w.k === "typo" ? "typo" : "many", n: misNm(w), sub: `넣은 ${w.q} · ${w.why}` })),
      ...zs.map((z) => ({ k: "zero", n: misNm(z), sub: z.q ? `MIS에 ${z.q} → 0` : "MIS를 0으로" }))].map((r) => ({ ...r, tag: TAG[r.k] }));
    if (!od.length && !warn.length && !zs.length) return misAsk({ title: `${names} 발주가 없어요`, lines: gs.flatMap((g) => `${gs.length > 1 ? shortV(g.v) + " " : ""}${line(g)}`.split("\n")), go: "없이 보내기", back: "돌아가서 넣기" });
    const nOdd = rows.length - zs.length;
    return misAsk({ title: "보내기 전에 확인해 주세요", sub: [nOdd ? `평소와 많이 다른 것 ${nOdd}개` : "", zs.length ? `MIS에서 0으로 지우는 품목 ${zs.length}개` : ""].filter(Boolean).join(" · "), rows, go: "그대로 보내기", back: "돌아가서 고치기" });
  }
  function misConfirm(list, pl, last) {
    /* 12/31: 말없이 빠지던 것(품목코드 없음)과 MIS에서 0이 될 것을 이름과 함께 맨 위에 · 지난 전송에서 무엇이 바뀌었는지 */
    const P = pl || { nocode: [], zero: [], join: [] }, since = last ? `지난 전송(${GWC.hhmm(last.at)})${last.n ? `에서 바뀐 품목 ${last.n}개: ${last.names.slice(0, 3).map((n) => misNm({ name: n })).join(", ")}${last.n > 3 ? " 외" : ""}` : "과 같은 목록이에요"}` : "";
    const xt = (t, k, ws, f) => (ws.length ? `<div class="md-v ${k}">${t} <small>${ws.length}</small></div>` + ws.map((w) => { const [a, q] = f(w); return `<div class="md-row add ${k}"><span class="md-n">${esc(misNm(w))}</span><span class="md-r">${esc(a)}</span><span class="md-d"></span><b class="md-q">${esc(q)}</b><small class="md-u">${esc(w.unit || "")}</small></div>`; }).join("") : "");
    const extra = xt("품목코드가 없어 MIS에 못 넣음", "no", P.nocode, (w) => ["코드 없음", w.q]) + xt("MIS에서 0으로 지움", "zero", P.zero, (z) => [z.q ? `MIS ${z.q}` : "", 0]) + xt("코드가 같아 합쳐서 보냄", "join", P.join, (w) => [`+${w.also.length}품목`, w.q]);
    const dlg = $("misDlg"); if (!dlg || !dlg.showModal) return Promise.resolve(confirm(`오늘(${mmdd(TODAY)}) 발주 ${list.length}개를 PC의 그룹웨어(MIS)에 넣고 저장할까요?\n${[since, P.nocode.length ? `품목코드가 없어 못 넣음: ${P.nocode.map((w) => w.name).join(", ")}` : "", P.zero.length ? `MIS에서 0으로 지움: ${P.zero.map((w) => w.name).join(", ")}` : ""].filter(Boolean).join("\n")}\n${list.map((w) => `${w.vendor ? "[" + w.vendor + "] " : ""}${w.name}  ${w.q}`).join("\n")}`));
    // 11/19 KM "특이사항 있는 애들(빨강) 품목순으로 상단 정렬": 업체 안에서 빨강(추천과 많이 다름) → 파랑(추천인데 안 넣음) → 나머지, 같은 묶음 안은 발주품목순
    const missed = misMissed(), all = [...list, ...missed], ord = new Map(model().items.map((it, i) => [it.key, i]));
    const rank = (w) => (w.missed ? 1 : misOdd(w) ? 0 : 2), pos = (w) => ord.get(w.key || w.name) ?? 1e6;
    const by = new Map(); all.forEach((w) => { const v = w.vendor || "기타"; if (!by.has(v)) by.set(v, []); by.get(v).push(w); });
    by.forEach((ws) => ws.sort((a, b) => rank(a) - rank(b) || pos(a) - pos(b)));
    const odd = list.filter(misOdd).length;
    dlg.innerHTML = `<form method="dialog"><h3>오늘(${mmdd(TODAY)}) 발주 ${list.length}개</h3><p class="md-sub">${odd || missed.length ? [odd ? `<b class="md-red">추천과 많이 다름 ${odd}</b>` : "", missed.length ? `<b class="md-blue">추천인데 안 넣음 ${missed.length}</b>` : ""].filter(Boolean).join(" · ") + " · 확인 뒤 전송" : "PC의 그룹웨어(MIS)에 넣고 저장해요"}${since ? `<span class="md-since">${esc(since)}</span>` : ""}</p><div class="md-list">` + extra +
      [...by].map(([v, ws]) => `<div class="md-v">${esc(shortV(v))} <small>${ws.filter((w) => !w.missed).length}${ws.some((w) => w.missed) ? ` · 안 넣음 ${ws.filter((w) => w.missed).length}` : ""}</small></div>` + ws.map((w) => { const o = misOdd(w), d = w.r == null ? "" : w.q - w.r;
        return `<div class="md-row${w.missed ? " miss" : o ? " odd" : ""}"><span class="md-n">${esc(keyItem && keyItem.get(w.name) ? cardName(keyItem.get(w.name)) : shortNm(w.name))}</span><span class="md-r">${w.r == null ? "추천 없음" : `추천 ${w.r}`}</span><span class="md-d">${d ? `${d > 0 ? "+" : ""}${Math.round(d * 10) / 10}` : ""}</span><b class="md-q">${w.missed ? "–" : w.q}</b><small class="md-u">${esc(w.unit)}</small></div>`; }).join("")).join("") +
      `</div><div class="md-btns"><button value="no" class="md-no">취소</button><button value="ok" class="md-ok">GW 전송</button></div></form>`;
    return new Promise((res) => { dlg.addEventListener("close", () => res(dlg.returnValue === "ok"), { once: true }); dlg.returnValue = "no"; dlg.showModal(); dlg.querySelector(".md-list").scrollTop = 0; });
  }
  // 보낼 목록 (12/31: 판단은 GWC core 74). 11/19: FOH 발주 품목도 같이 보냄. 품목표가 그대로면 표는 다시 안 만듦
  let misTm = null;
  const misT = () => { const f = db["master.foh"], o = db["master.order"]; if (!misTm || misTm.f !== f || misTm.o !== o) misTm = { f, o, T: GWC.appTable([...((f || {}).rows || []), ...((o || {}).rows || [])], TODAY) }; return misTm.T; };
  const misPlan = (rg) => GWC.appPlan(misT(), todayInput(), TODAY, { known: db.misKnown, rg });
  const misItems = () => misPlan().lines;
  /* 12/21 전체 점검(11일 중 4일): GW 전송이 끝난 뒤 앱 발주 칸을 고치면 MIS에는 안 들어가는데 막대는 ✓ 그대로였음.
     PC가 저장 뒤 다시 읽은 MIS 수량(misKnown.q, 품목코드별)과 지금 앱 발주 칸을 견줘 다른 품목을 돌려줌. MIS에서 못 찾은 코드(q 없음)는 결과 글이 따로 알림 · 12/31: 보낸 목록에 없던 품목을 새로 넣은 것도 봄 */
  const misAfter = (p) => GWC.appAfter(misT(), todayInput(), db.misKnown, p || misState().p, TODAY);
  // 자동입력이 안 될 때 MIS에 직접 넣을 목록 (업체별, "품목 수량단위")
  const misListText = (list) => {
    const by = new Map(); (list || misItems()).forEach((w) => { const v = w.vendor || "기타"; if (!by.has(v)) by.set(v, []); by.get(v).push(w); });
    return [...by].map(([v, ws]) => `[${v}] ${ws.length}개\n` + ws.sort((a, b) => a.name.localeCompare(b.name, "ko")).map((w) => `${w.name} ${w.q}${w.unit}`).join("\n")).join("\n\n");
  };
  // ===== 상태 한 곳에서 (11/16 "상태 머신 헌터": 화면마다 그 자리에서 다시 판단하던 것을 함수 하나로. 목록·전환은 order-src/STATES.md) =====
  // 매장 PC가 살아 있나: 확장(ondemand)은 10분마다 신호 → 20분 안이면 켜짐. 예전 북마크 방식은 2분마다 → 3분. (collect.py·gw-agent도 같은 값 — test/states.mjs가 맞춰 봄)
  const PC_ALIVE = { ondemand: 20 * 60e3, legacy: 180000 };
  function pcAlive(ondemandMs) { const ag = db.misAgent || {}, at = GWC.pcAt(gwD()); /* 12/31: 서버가 PC를 마지막으로 본 때도 봄 */ return !!at && Date.now() - at < (ag.mode === "ondemand" ? ondemandMs || PC_ALIVE.ondemand : PC_ALIVE.legacy); }
  // 발주 GW 전송(misPush) 상태: idle 없음 · run PC가 넣는 중 · wait PC가 꺼져 있어 기다림 · ok 저장 완료 · bad 오류 또는 응답 없음(stale)  (매출 쪽 salesState와 같은 낱말)
  //  응답 없음: 확장은 6분(입력 시작 뒤 12분) 안에 끝내거나 멈춘 곳을 적고 닫음 → 그보다 1분 넘으면(7분·13분). 예전 북마크 방식은 5분
  const MIS_STALE = { pending: 7 * 60e3, running: 13 * 60e3, legacy: 300000, slow: 2 * 60e3 };
  // ===== 버튼 로딩바 (11/16 KM) =====
  // [GW 전송]·[Gross Sales 불러오기]·[메뉴 판매 불러오기]를 누르면 그 줄 아래에 진행 막대를 그림.
  //  화면마다 새로 판단하지 않고 misState()·salesState()가 내는 낱말(run·wait·ok·bad)만 그대로 씀 (order-src/STATES.md 2·3).
  //  run 도는 중 · wait PC가 꺼져 기다림 · ok·bad는 잠깐 채운 뒤 접힘(결과 글은 위 .mis-s에 남음). 누른 직후 1~2초는 press가 run을 대신 보여 줌.
  const LB = { dwell: { ok: 1000, bad: 1800 }, gone: 320, press: 12e3, seen: {} };
  const lbPress = {};
  const lbPressed = (k) => { const t = lbPress[k]; return !!t && Date.now() - t < LB.press; };
  function lbar(el, key, st, text, pct) {
    if (!el) return;
    const s = LB.seen[key] || (LB.seen[key] = { st: "", at: 0 });
    if (s.st !== st) { s.st = st; s.at = Date.now(); }
    // 결과(ok·bad)는 잠깐만 — 그 뒤에 다시 그려도 결과 막대가 되살아나지 않게
    const show = st === "run" || st === "wait" || ((st === "ok" || st === "bad") && Date.now() - s.at < LB.dwell[st]);
    const old = el.querySelector(".lbar");
    if (!show) { if (old) old.remove(); return; }
    let b = old;
    if (!b) { b = document.createElement("div"); b.className = "lbar"; b.setAttribute("role", "progressbar"); b.setAttribute("aria-live", "polite"); el.appendChild(b); }
    b.dataset.live = st;
    b.classList.remove("gone");
    // 11/19 KM "누르면 로딩바도 0~100%, 전송부터 저장 완료까지": pct가 있으면 진행 막대(왼쪽부터 채움) + "NN%"
    const hasPct = pct != null && isFinite(pct); b.classList.toggle("pct", hasPct);
    b.setAttribute("aria-valuetext", text || "");
    if (b.__live !== st || b.__txt !== (text || "")) { // 글이 그대로면 손대지 않음 (막대가 끊겨 보이지 않게)
      b.__live = st; b.__txt = text || "";
      b.innerHTML = `<span class="lb-trk"><span class="lb-fil"></span></span><span class="lb-txt"><i class="lb-sp" aria-hidden="true"></i><b class="lb-pc"></b><span class="lb-msg">${esc(text || "")}</span></span>`; /* 12/11: 글을 따로 감싸야 칸이 좁을 때 두 줄에서 자름 */
    }
    if (hasPct) { const v = Math.max(0, Math.min(100, Math.round(pct))); b.querySelector(".lb-fil").style.setProperty("--p", v / 100); b.setAttribute("aria-valuemin", 0); b.setAttribute("aria-valuemax", 100); b.querySelector(".lb-pc").textContent = v + "%"; b.setAttribute("aria-valuenow", v); }
    else { const f = b.querySelector(".lb-fil"); if (f) f.style.removeProperty("--p"); const pc = b.querySelector(".lb-pc"); if (pc) pc.textContent = ""; b.removeAttribute("aria-valuenow"); }
    clearTimeout(b.__t);
    if (st === "ok" || st === "bad") b.__t = setTimeout(() => { if (!b.isConnected) return; b.classList.add("gone"); b.__t = setTimeout(() => b.remove(), LB.gone); }, LB.dwell[st]);
  }
  // GW 전송 진행률 (11/19 KM): 누름 5 → 시트에 들어감 10 → PC가 GW 여는 중 25 → MIS 화면 35 → 넣기 시작 40 → 그룹 열기 45 · 넣는 중 55 · 저장 중 75 · 저장 확인 85
  //  "저장됨 · 전체 n/N개"가 오면 40 + 55×n/N, 끝나면 100. 뒤로 가지 않게 같은 전송(id) 안에서 가장 큰 값을 씀
  const misPctMax = { id: null, v: 0 };
  function misPct(lbSt, ms, p, prog, step) {
    if (lbSt === "ok") return 100;
    if (lbSt === "bad") return null;
    const id = (p && p.id) || "press"; if (misPctMax.id !== id) { misPctMax.id = id; misPctMax.v = 0; }
    let v = 5;
    if (p && /pending|running/.test(p.status)) v = 10;
    if (step) v = 25;
    const t = String(prog || ""), m = /전체\s*(\d+)\s*\/\s*(\d+)/.exec(t);
    if (/화면 띄움|입력 준비/.test(t)) v = 35;
    if (/넣기 시작/.test(t)) v = 40;
    if (/주문그룹 여는 중/.test(t)) v = 45;
    if (/넣는 중/.test(t)) v = 55;
    if (/저장 중/.test(t)) v = 75;
    if (/저장 확인 중/.test(t)) v = 85;
    if (m && +m[2] > 0) v = 40 + 55 * Math.min(1, +m[1] / +m[2]);
    misPctMax.v = Math.max(misPctMax.v, v); return misPctMax.v;
  }
  function misState() {
    const ag = db.misAgent || {}, p0 = db.misPush && db.misPush.date === TODAY ? db.misPush : null, agOn = pcAlive();
    /* 12/10: PC가 끝(doneAt)을 적은 직후 폰 취소가 덮으면 status만 cancel → 끝난 것으로 봄 */
    const p = p0 && p0.status === "cancel" && p0.doneAt ? { ...p0, status: p0.total && p0.saved >= p0.total ? "done" : "error" } : p0;
    const act = !!p && /pending|running|cancel/.test(p.status), age = act ? Date.now() - (p.startAt || p.at) : 0;
    const stale = act && age > (ag.mode === "ondemand" ? MIS_STALE[p.status === "cancel" ? "running" : p.status] : MIS_STALE.legacy);
    const st = !p ? "idle" : act && !stale ? (agOn ? "run" : "wait") : p.status === "done" ? "ok" : p.status === "error" || stale ? "bad" : "idle";
    return { st, p, agOn, stale, cancelled: !!p && p.status === "error" && (/^⏹/.test(p.text || "") || p.code === "cancel"), busy: !!p && /running|cancel/.test(p.status) && !stale, failed: !!p && (p.status === "error" || stale), slow: act && age > MIS_STALE.slow };
  }
  // ===== GW 전송 칸 (12/31 GW 에이전트 2.0: 글과 판단은 GWC, 여기는 그리고 누르는 것만) =====
  // 서버가 상태 답에 얹어 주는 것: lock 보내기 잠금 단계(있으면 새 서버) · pcAt 매장 PC를 마지막으로 본 때
  const srv = { lock: "", pcAt: 0 };
  const gwD = () => (srv.pcAt ? { ...db, _pcSeen: srv.pcAt } : db); // GWC 에 넘기는 자료 = 시트 사본 + PC를 마지막으로 본 때
  let gwMin = "", gwMinAt = 0, gwHm = null, misUm = null, gwSeen = null; try { gwSeen = JSON.parse(localStorage.getItem("gw-seen")); } catch {} // gwSeen: [확인했어요]를 누른 지난 전송 번호
  const gwH = () => { const now = Date.now(); if (!gwHm || gwHm.db !== db || now - gwHm.at > 20e3) gwHm = { db, at: now, H: GWC.health(gwD(), now, { minVer: gwMin }) }; return gwHm.H; }; // 20초 안에는 다시 안 셈 (칸을 칠 때마다 그리므로)
  const misUsual = () => { if (!misUm || misUm.log !== db.gwRuns) misUm = { log: db.gwRuns, st: GWC.runStat(db.gwRuns, Date.now()).push }; return misUm.st; }; // 지난 전송들이 걸린 시간
  // 카드 첫 줄과 눌러서 보는 창이 같은 값을 보게 한 곳에서 모음
  function misView() {
    const now = Date.now(), D = gwD(), ag = db.misAgent || {}, ms = misState(), p = ms.p, pl = misPlan(), end = ms.st === "ok";
    // 11/17 KM "로딩바 위에 어떤 상황인지 (화면 띄웠고, 넣는중이고, 저장했고)": PC가 적는 단계 글 중 새것 — 확장(misAgent.step: GW 로그인·화면 열기) · 자동 대기(misPush.prog: 넣는 중·저장·확인)
    const step = ag.step && ag.stepAt > ((p && p.at) || 0) && now - ag.stepAt < 4 * 60e3 ? ag.step : "", prog = p && p.prog && p.progAt && now - p.progAt < 4 * 60e3 && (!step || p.progAt >= (ag.stepAt || 0)) ? p.prog : "";
    return { now, D, ms, step, pg: prog, prog: prog || step, list: pl.lines, zero: pl.zero, seen: gwSeen, minVer: gwMin, H: p ? null : gwH(), after: end ? misAfter(p) : [],
      fin: end ? GWC.appFin(D, p, misT(), TODAY, Object.fromEntries(pl.lines.map((w) => [w.code, w.q])), now) : null, slow: ms.st === "run" ? GWC.appSlow(p, D, misUsual(), now) : null };
  }
  let misTick = 0, misWas = null, misRm = null, misRest = [];
  const txt = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };
  // 첫 줄이 두 줄이 되면 카드가 커짐 → 카드 안쪽 폭(room)과 이 폰 글꼴의 글 폭(wide)을 재서 GWC 가 한 줄에 들어가는 가장 자세한 글을 고르게 (창 크기·글꼴이 바뀔 때만 다시 잼)
  function misFit() {
    if (!misRm || misRm.w !== innerWidth || !(misRm.room > 0)) {
      const el = $("misBar"), c = getComputedStyle(el), g = document.createElement("canvas").getContext("2d"), ls = parseFloat(c.letterSpacing) || 0; if (g) g.font = `600 12px ${c.fontFamily}`; /* .mis-s 글씨 */
      misRm = { w: innerWidth, room: Math.floor(el.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight)), wide: g ? (s) => g.measureText(s.replace(/\d/g, "0")).width + s.length * ls + 3 /* 화면 숫자는 폭이 모두 같음(캔버스는 1을 좁게 잼) */ : null };
    }
    return { room: misRm.room, wide: misRm.wide };
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { misRm = null; if (API && !$("v-main").hidden) renderMis(); });
  function renderMis() {
    const el = $("misBar"); if (!el) return;
    clearTimeout(misTick); // 11/12: 기다리는 중이면 다시 그림 (시트가 안 바뀌어도 시간 기준 상태가 바뀜)
    // 11/16: 시간이 지나 "응답 없음"으로 바뀌는 것을 1초 안에 보여 주려고 30초 → 1초 (html이 같으면 다시 안 그림) · 12/31: 마감 30분 안에는 남은 분을 20초마다
    const ms0 = misState(), act = !!db.misPush && db.misPush.date === TODAY && /pending|running|cancel/.test(db.misPush.status), left = GWC.leftMin(Date.now());
    if (act || (left > 0 && left <= 31)) misTick = setTimeout(() => { if (!$("v-main").hidden || $("gwDlg").open) renderMis(); }, act ? 1000 : 20e3);
    // 다른 화면을 보는 사이 끝났으면 토스트로 알림
    if (misWas && ms0.p && misWas.id === ms0.p.id && /run|wait/.test(misWas.st) && /ok|bad/.test(ms0.st) && $("v-main").hidden) toast(GWC.pushSay(ms0.p, { now: Date.now() }).head, 6000);
    misWas = ms0.p ? { id: ms0.p.id, st: ms0.st } : null;
    const tf = $("tileFiles");
    if (preMode || dow(TODAY) === 0 || !API) { el.hidden = true; if (tf) tf.hidden = false; return; }
    el.hidden = false; if (tf) tf.hidden = true;
    const v = misView(), { ms, list, slow } = v, { p, agOn, busy, failed } = ms, now = v.now; el.dataset.phase = ms.st;
    if (p && misStopId === p.id && p.status === "running" && now - misStopAt > 4e3 && now - misStopAt < 10 * 60e3) { misStopAt = now; setKey("misPush", { ...p, status: "cancel", cancelAt: now }); } /* PC가 맡으며 취소를 덮었으면 다시 */
    // 11/13 KM: 평소엔 상태 글 없이 버튼만 · 보내서 들어가는 중일 때 · 끝났거나 확인 필요할 때만. 12/31: 한 줄로 결론(까닭·몇 개·몇 초)까지, 누르면 자세히
    Object.assign(v, misFit()); const ln = GWC.appLine(v.D, now, v), st = ln.st, rest = failed ? GWC.appRemain(list, db.misKnown, p, TODAY) : list;
    // 11/12: 안 됐으면 [MIS 목록 복사], 실패가 아니어도 PC 꺼짐·확장 없음이거나 평소보다 오래 걸리면 작은 것을 미리 보임 (기다리지 않고 직접 넣을 수 있게) · 12/31: 이미 들어간 품목은 목록에서 뺌, 다 들어갔으면 안 보임
    const copyCls = ms.st === "ok" || (p && p.mode === "check") ? null : failed ? (rest.length ? "" : null) : !agOn || slow ? " soft" : null;
    // 로딩바 (11/16): 누른 즉시 run → 도는 중 · PC 꺼져 있으면 wait · 끝나면 ok·bad를 잠깐 채우고 접힘
    const lbSt = lbPressed("mis") && (!ms.st || ms.st === "idle") ? "run" : ms.st; // 누른 직후(시트에 적히기 전)만 대신 run
    const lbText = lbSt === "run" ? (ms.st === "idle" ? "폰 → PC로 보내는 중…" : v.prog ? v.prog + "…" : p && p.status === "pending" ? (now - p.at > 30e3 ? `매장 PC 마지막 신호 ${GWC.appSig(v.D, now)}` : "매장 PC로 보내는 중… 보통 10초 안") : p && p.mode === "check" ? "PC가 MIS를 읽는 중…" : "PC가 그룹웨어에 넣는 중…")
      : lbSt === "wait" ? `매장 PC 꺼짐 · 마지막 신호 ${GWC.appSig(v.D, now)}`
      : lbSt === "ok" ? (p && p.saved ? `저장 완료 ${p.saved}${p.total ? "/" + p.total : ""}개 · 다시 읽어 확인함` : "저장 완료")
      : lbSt === "bad" ? (p && p.status === "error" ? (ms.cancelled ? "전송 취소함 · 눌러서 보기" : "확인 필요 · 눌러서 보기") : "PC 응답 없음 · 눌러서 보기") : "";
    // 12/9 KM "발주전송 오류있으면 전송취소 버튼" → "보내는 중만 멈추기": 기다림·넣는 중·응답 없음일 때 [전송 취소]. 이미 저장된 MIS 수량은 그대로
    const canStop = !!p && ((/pending|running/.test(p.status) && (ms.st === "run" || ms.st === "wait" || ms.stale)) || (p.status === "cancel" && ms.stale)); /* 취소가 PC에 안 닿고 시간이 지나면 다시 눌러 끝냄 */
    // 12/11 KM "상단 카드 두개 UI 너무 삐뚤어짐": 옆 Forecast 카드와 같은 뼈대 — 윗줄 [아이콘 | 제목 | 잠금] · 상태 한 줄 · 맨 아래 단추 한 줄.
    //  잠금(버튼 비밀번호)은 단추 줄에서 윗줄 오른쪽(Forecast의 › 자리)으로 · 보내는 중엔 어차피 못 누르는 [GW 전송] 대신 [전송 취소] 하나만(폭 175px에 단추 셋이 넘쳐 잘렸음)
    const nGo = list.length || !v.zero.length ? ` ${list.length}` : ` · 지움 ${v.zero.length}`; /* 다 지웠어도 MIS를 0으로 맞추러 보낼 수 있게 (12/31) */
    const goOff = busy || lbSt === "run" || lbSt === "wait" || !(list.length || v.zero.length), stopOnly = canStop && goOff;
    const hot = left > 0 && left <= 30 && list.length > 0 && (!p || failed || ms.st === "wait" || !!slow); /* 마감 30분 안인데 아직 안 들어갔으면 제목 자리에 남은 분 (카드 높이는 그대로) */
    const html = `<div class="mis-h"><span class="ic gw" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/></svg></span><span class="mis-t"><b${hot ? ' class="hot"' : ""}></b></span>${pinBtn()}</div>` +
      (st ? `<span class="mis-s ${ln.cls}${ln.tap ? " tap" : ""}"${ln.tap ? ' role="button" tabindex="0"' : ""}><span></span></span>` : "") +
      (copyCls != null && rest.length ? `<button type="button" class="mis-copy${copyCls}" id="misCopy">MIS 목록 복사 · ${rest.length}개</button>` : "") +
      `<span class="mis-act${canStop && !stopOnly ? " two" : ""}">${canStop ? `<button type="button" class="btn ghost" id="misStop">${stopOnly ? "전송 취소" : "취소"}</button>` : ""}<button type="button" class="btn" id="misGo"${goOff ? " disabled" : ""}${stopOnly ? " hidden" : ""}>${canStop && !stopOnly ? "다시 전송" : `GW 전송${nGo}`}</button></span>`; /* 응답 없음: [취소] [다시 전송] 두 개가 한 줄에 들어가게 짧게 */
    if (el.__html !== html) { // 그대로면 다시 안 그림 (로딩바가 매초 끊겨 보이지 않게, 누르던 버튼이 바뀌지 않게). 초·분이 바뀌는 두 글은 아래에서 글자만 (12/31)
      el.__html = html; el.innerHTML = html;
      bindPin(el);
      const s = el.querySelector(".mis-s.tap"); if (s) { s.addEventListener("click", misSheet); s.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); misSheet(); } }); }
      el.querySelector("#misCopy")?.addEventListener("click", () => misCopy(misRest));
      el.querySelector("#misStop")?.addEventListener("click", () => misStop());
      el.querySelector("#misGo").addEventListener("click", misGo);
    }
    txt(el.querySelector(".mis-t b"), hot ? `마감 ${left}분 전` : "GW 자동입력"); txt(el.querySelector(".mis-s > span"), st); misRest = rest;
    lbar(el, "mis", lbSt, lbText, misPct(lbSt, ms, p, v.pg, v.step));
    if ($("gwDlg").open) misDraw(v);
  }
  async function misCopy(list) {
    const t = misListText(list);
    try { await navigator.clipboard.writeText(t); toast("복사했어요 · MIS 주문등록에 이 목록대로 넣어 주세요"); }
    catch (e) { prompt("길게 눌러 복사하세요", t); }
  }
  // 눌러서 보는 창 (12/31, 예전 alert 자리): 까닭 · 할 일 · 마감까지 · 자세히. 열어 둔 사이 상태가 바뀌면 같이 바뀜
  //  뼈대(제목·남은 시간·본문·단추)는 app-body.html 에 있고 바뀐 곳만 갈아 끼움: 매초 도는 글 때문에 누르던 단추·읽던 자리·펼친 글이 안 사라지게
  function misSheet() { const dlg = $("gwDlg"); misDraw(); if (dlg.showModal && !dlg.open) { dlg.showModal(); $("gwBody").scrollTop = 0; } }
  function misDraw(v0) {
    const dlg = $("gwDlg"), v = v0 || Object.assign(misView(), misFit());
    const s = GWC.appSheet(v.D, v.now, v), p = v.ms.p, rest = GWC.appRemain(v.list, db.misKnown, p, TODAY), g = p && s.code === "unknown" ? gwGuess[p.id] : null;
    if (!s.head) { if (dlg.open) dlg.close(); return; }
    if (p && s.code === "unknown") gwAsk(p);
    const L = s.left, bs = [], b = (id, t, cls) => bs.push(`<button type="${id === "x" ? "submit" : "button"}" class="${cls || "md-no"}" data-gw="${id}">${esc(t)}</button>`), put = (el, h) => { if (el.__html === h) return false; el.__html = h; el.innerHTML = h; return true; };
    if (s.copy && rest.length) b("copy", `MIS 목록 복사 · ${rest.length}개`); if (misCanCheck() && p && /ok|bad/.test(v.ms.st)) b("check", "MIS와 대조");
    if (!p) b("board", "GW 상황판 보기"); if (s.code === "pair") b("dev", "기기 등록 보기"); if (s.seen) b("seen", "확인했어요", "md-ok"); else b("x", "닫기"); if (s.again) b("again", "다시 보내기", "md-ok");
    if (!dlg.showModal) { alert([s.head, s.do, ...s.rows.map((r) => `${r.t}: ${r.x}`), s.raw].filter(Boolean).join("\n\n")); return; }
    txt($("gwT"), s.head.replace(/ · /g, "\u00a0· ")); /* 줄이 바뀌어도 가운뎃점이 줄 앞에 오지 않게 */ $("gwT").className = s.lv ? "bad" : ""; const lt = L == null || L <= -600 ? "" : L > 0 ? `주문 마감(14:30)까지 ${GWC.dur(L * 60e3)}` : "주문 마감(14:30)이 지났어요"; $("gwL").hidden = !lt; $("gwL").className = `gw-left${L > 0 && L <= 30 ? " hot" : ""}`; txt($("gwL"), lt);
    const body = $("gwBody"), y = body.scrollTop, op = body.querySelector("details")?.open;
    if (put(body, (s.do ? `<p class="gw-do"><b>할 일</b>${esc(s.do)}</p>` : "") + (g ? `<p class="gw-do guess"><b>추정</b>${esc(g)}</p>` : "") +
      (s.rows.length ? `<dl class="gw-dl">${s.rows.map((r) => `<div><dt>${esc(r.t || "알림")}</dt><dd>${esc(r.x)}</dd></div>`).join("")}</dl>` : "") +
      (s.raw ? `<details class="gw-raw"${p && p.res ? "" : " open"}><summary>매장 PC가 적은 글 그대로</summary><pre>${esc(s.raw)}</pre></details>` : ""))) { const d = body.querySelector("details"); if (d && op != null && dlg.open) d.open = op; body.scrollTop = y; }
    $("gwBtns").className = `gw-btns${bs.length % 2 ? " odd" : ""}`; put($("gwBtns"), bs.join("")); dlg.__rest = rest;
  }
  $("gwDlg").addEventListener("click", (e) => {
    const b = e.target.closest("[data-gw]"), k = b && b.dataset.gw; if (!k || k === "x") return; if (k === "copy") { misCopy($("gwDlg").__rest); return; }
    $("gwDlg").close();
    if (k === "again") misGo(); if (k === "check") misCheck(); if (k === "board") go("report:hlth"); if (k === "dev") go("dev");
    if (k === "seen") { gwSeen = (db.misPush || {}).id; try { localStorage.setItem("gw-seen", JSON.stringify(gwSeen)); } catch {} renderMis(); }
  });
  // 까닭을 모르는 멈춤: 서버(action "gw")의 AI 진단이 있으면 '추정'으로 보임(규칙으로 낸 답은 이 창의 글과 같으므로 안 보임). 한 전송에 한 번만, 새 서버에만 물음
  const gwGuess = {};
  async function gwAsk(p) {
    if (!srv.lock || p.id in gwGuess) return; gwGuess[p.id] = null;
    try { const j = await apiPost({ action: "gw", ask: GWC.mask(p.text, 200) }); if (j && j.ok && j.by && j.by !== "rule" && j.say) { gwGuess[p.id] = [j.say, j.do || j.act].filter(Boolean).join(" · "); if ($("gwDlg").open) misDraw(); } } catch {}
  }
  // 자정을 넘겨 열려 있던 화면: 오늘(TODAY)이 어제라 이대로 보내면 어제 발주로 적힘 → 넣은 값을 챙기고 새로 고침 (12/31)
  function dayTurn() {
    if (iso(new Date()) === TODAY) return false;
    try { sessionStorage.setItem("gw-day", "1"); } catch {} savePend(); lsSaveNow(); location.reload(); return true;
  }
  // [GW 전송]: 날짜 → 보낼 수 없는 수량 → 비밀번호 → 방금 보낸 것과 같나 → 평소와 다른 것 → 목록 확인 → 확인한 그대로(req) 적음
  let misGoing = false;
  async function misGo() { if (misGoing) return; misGoing = true; try { await misGo1(); } finally { misGoing = false; } }
  async function misGo1() {
    if (dayTurn()) return; const p0 = misPlan(); if (!p0.lines.length && !p0.zero.length) return;
    if (p0.stop.length) { await misAsk({ title: "보낼 수 없는 수량이 있어요", sub: "고친 뒤 다시 [GW 전송]", rows: p0.stop.map((x) => ({ k: "stop", n: misNm(x), sub: x.why, tag: String(x.q) })), back: "돌아가서 고치기" }); return; }
    if (!(await unlock())) return;
    /* 12/11: 확인 창을 보는 동안 PC가 곧 읽을 칸(오늘 발주·품목표·지난 대조값)을 서버 거울에 올려 둠 (읽기만 · 자료는 안 받음 · 옛 서버면 그냥 읽기) */
    if (API) fetch(withKey(API + "?api=1&warm=1&keys=" + encodeURIComponent(["input." + TODAY, "master.foh", "master.order", "misKnown"].join(",")) + "&t=" + Date.now())).catch(() => {});
    const rg = GWC.appRanges(db, misT(), TODAY), pl = misPlan(rg), last = GWC.appDiff(GWC.appLast(db, TODAY), GWC.appReq(pl, TODAY, rg, []), Date.now());
    if (last && !last.n && last.ms < 2 * 60e3 && !(await misAsk({ title: "방금 보낸 것과 같아요", lines: [`${GWC.hhmm(last.at)}에 모두 넣었고, 그 뒤로 바뀐 품목이 없어요.`], go: "그래도 보내기", back: "닫기" }))) return;
    if (!(await misGapConfirm(pl.lines, pl))) return;
    if (!(await misConfirm(pl.lines, pl, last))) return;
    lbPress.mis = Date.now(); renderMis(); // 누른 즉시 막대·버튼 잠금 (시트에 적히기까지 1~2초)
    { const ik = "input." + TODAY; for (let i = 0; i < 40 && (inflight[ik] || pend.set[ik]); i++) await new Promise((r) => setTimeout(r, 200)); // 12/5: PC가 전송을 받자마자 발주 칸을 읽음 → 마지막 수량 저장이 시트에 닿은 뒤에 적음
      /* 12/11: 8초가 지나도 수량 저장이 안 끝났으면(신호 약함) 전송을 적지 않음 — 예전엔 5초 뒤 그냥 적어서, PC가 옛 수량을 읽어 MIS에 넣을 수 있었음(개수는 같아 '저장 완료'로 보임) */
      if (inflight[ik] || pend.set[ik]) { lbPress.mis = 0; renderMis(); toast("발주 수량을 아직 저장하는 중이에요 · 신호를 확인하고 다시 눌러 주세요"); return; } }
    if (dayTurn()) return;
    const id = Date.now(), okd = pl.warn.filter((w) => w.k !== "nocode").map((w) => w.code);
    if (await misSend({ date: TODAY, id, at: id, status: "pending", n: pl.lines.length, mode: "", req: { ...GWC.appReq(pl, TODAY, rg, okd), id } })) toast(pcAlive() ? "GW 전송했어요 · 1분 안에 결과가 떠요" : "보냈어요 · 매장 PC와 크롬이 켜지면 바로 넣어요");
  }
  // [MIS와 대조] (12/31): 넣지 않고 읽어서 견주기만. 새 서버이고 매장 PC가 이 요청을 아는 새 스크립트로 한 번이라도 넣었을 때만 보임 (옛 스크립트는 보통 전송으로 넣어 버림)
  const misCanCheck = () => !!srv.lock && (!!(db.misPush || {}).sv || GWC.runList(db.gwRuns).some((r) => r.k === "push" && r.v));
  async function misCheck() {
    if (dayTurn() || !(await unlock())) return; const b = GWC.appBase(misState().p); if (!b) return;
    const r = b.req && b.req.items ? b.req : GWC.appReq(misPlan(), TODAY, {}, []), id = Date.now(); lbPress.mis = id;
    if (await misSend({ date: TODAY, id, at: id, status: "pending", n: r.n, mode: "check", req: { ...r, id }, prev: { id: b.id, status: b.status, doneAt: b.doneAt, saved: b.saved, total: b.total, code: b.code } })) toast("MIS와 대조하는 중이에요 · 넣지는 않아요");
  }
  async function misSend(v) {
    misFastUntil = Date.now() + 8 * 60e3; // 11/17: 단계 글을 끝까지 보이게 (결과가 나오면 바로 멈춤)
    const r = await (misPutP = misPut(v)); lbPress.mis = 0; renderMis(); if (r === "ok") return true;
    toast(r === "lock" ? LOCK_SAY : r === "other" ? "다른 폰이 방금 보낸 전송이 있어요 · 그 결과를 보여 드려요" : r === "no" ? "서버가 받지 않았어요 · 폰 날짜·시각을 확인하고 새로 고친 뒤 다시 눌러 주세요" : "못 보냈어요 · 신호를 확인하고 다시 눌러 주세요", 6000); return false;
  }
  // 전송 요청 적기 (12/31): 칸마다 합치는 길(merge)이 아니라 통째로 — 보낸 목록과 지문이 앞 전송 것과 안 섞이게. 대기열에도 안 둠 → 신호가 없어 못 보냈으면 그 자리에서 알고, 한참 뒤 저절로 떠나지 않음
  let misPutting = null, misPutP = Promise.resolve();
  async function misPut(v) {
    const was = clone(db.misPush), t0 = Date.now(), take = (x) => { const c = db.misPush; db.misPush = x = c && c.id === x.id && c.status !== "pending" ? c : x; /* 답을 기다리는 사이 매장 PC가 벌써 맡았으면(상태 답이 먼저 옴) 되돌리지 않음 */ syncBase.misPush = clone(x); sentSeq.misPush = ++opSeq; lsSave(); }; let why = "net";
    if (pend.set.misPush) pendDone("misPush"); misPutting = v; db.misPush = v; lsSave(); renderMis();
    try {
      for (let i = 0; i < 3 && Date.now() - t0 < 45e3; i++) {
        if (i) await new Promise((r) => setTimeout(r, 1500 * i));
        try { const d = await apiCall({ action: "set", key: "misPush", value: { ...v, sent: Date.now() } }), x = (d && d.misPush) || v; take(x); return x.id === v.id ? "ok" : x.id > v.id ? "other" : "no"; /* sent: 부친 때(이 폰 시계) → 서버가 늦게 온 옛 요청과 시계가 늦은 폰을 가림 */ } catch (e) { if (e && e.lock) { why = "lock"; break; } }
        try { const x = ((await statusGet(1)).status || {}).misPush; if (x && x.id === v.id) { take({ ...v, ...x }); return "ok"; } } catch {} /* 답만 못 받고 시트에는 닿았을 수 있음 → 있으면 다시 안 보냄 */
      }
      if (was) db.misPush = was; else delete db.misPush; lsSave(); return why;
    } finally { misPutting = null; }
  }
  // 전송 취소 (12/9 KM): PC가 아직 안 맡았으면(pending·응답 없음) 바로 끝냄. 넣는 중이면 status "cancel" → PC(mis-agent·mis.js)가 다음 주문그룹 전에 멈추고 결과를 적음
  //  PC가 맡는 순간과 겹쳐 "cancel"이 "running"으로 덮이면 renderMis가 한 번 더 적음(misStopId)
  let misStopId = null, misStopAt = 0;
  async function misStop() {
    await misPutP; /* 방금 누른 전송이 시트에 닿은 뒤에 (먼저 닿은 취소를 전송이 덮지 않게) */
    const ms = misState(), p = ms.p; if (!p || !/pending|running|cancel/.test(p.status) || (p.status === "cancel" && !ms.stale)) return;
    const pcOn = p.status === "running" && !ms.stale;
    if (!confirm(pcOn ? "GW 전송을 멈출까요?\n지금 넣는 주문그룹까지만 넣고 멈춰요. 이미 저장된 MIS 수량은 그대로예요." : "GW 전송을 취소할까요?\n" + (ms.stale ? "PC가 끝을 못 냈어요. MIS 주문현황에서 들어갔는지 확인해 주세요." : "PC가 아직 시작 전이라 MIS는 그대로예요."))) return;
    misStopId = p.id; misStopAt = Date.now();
    if (pcOn) setKey("misPush", { ...p, status: "cancel", cancelAt: Date.now() });
    else setKey("misPush", { ...p, status: "error", doneAt: Date.now(), code: "cancel", text: ms.stale ? "⏹ 전송 취소함 · PC가 끝을 못 낸 전송\nMIS 주문현황에서 들어갔는지 확인해 주세요" : "⏹ 전송 취소함 · PC가 시작하기 전\nMIS에 아무것도 안 넣었어요" });
    toast(pcOn ? "멈추라고 보냈어요 · 넣던 그룹까지만" : "전송을 취소했어요");
  }
  const todayInput = () => { const t = db["input." + TODAY] || {}; return t; };
  // 재고를 넣었고 발주가 필요한 품목 → 목록 맨 위 "발주 필요"로
  /* 12/14 KM "6배수면 팩이고 1단위면 박스 · 보통 7박스 이상 시키는 일이 없으니": 박스로 세는 품목(itemCfg.box, 냉동감자튀김 1박스 = 6팩) 칸에
     7 이상이면서 box 의 배수가 들어오면 팩 수를 박스 칸에 적은 것으로 봄 → ÷ box (12/1·12/4 '12' = 2박스). 시트 값은 그대로 */
  const boxFix = (it, b) => (it && it.box > 1 && !it.packN && b >= 7 && Math.abs(b / it.box - Math.round(b / it.box)) < 1e-9 ? b / it.box : b);
  /* 재고칸을 박스로 보이는 품목(it.sBox): 저장값(팩) ↔ 화면(박스). 36 이상이면서 36의 배수는 팩 수를 적은 것으로 봄(12/14 감자튀김과 같은 생각) */
  const sShowOf = (it, s) => (it.sBox && s !== "" && s != null && isFinite(num(s)) ? String(+(num(s) / it.sBox).toFixed(2)) : s ?? "");
  const sReadOf = (it, t) => { if (!it.sBox || t === "" || !isFinite(num(t))) return t; const n = num(t); return String(n >= it.sBox && n % it.sBox === 0 ? n : +(n * it.sBox).toFixed(2)); };
  const sUnitOf = (it, unit) => (it.sBox ? "BOX" : it.box ? it.boxLabel : unit);
  const stockOf = (it, v) => boxFix(it, num(v.s)) * (it.box || 1); // 박스로 넣는 품목은 팩으로 바꿔 계산
  // 발주수량(o, 발주단위) → 재고단위. 예전 기록의 익일(i)은 다음 영업일 입고
  const ordToStock = (it, o) => (it.pk.sameUnit === false ? o * (it.pk.mult || 1) : o);
  // GW 주문현황(misOrder.날짜, GW Agent가 매일 읽음) = MIS에 실제로 넣은 발주. 앱 발주 칸이 빈 품목(MIS에만 넣은 날: 10/30·11/2·11/7·11/10·11/11 등)의 입고를 이걸로 채움.
  //  처음 쓰기 전에 스스로 확인: 앱 발주 칸과 주문현황이 둘 다 있는 품목에서 수량이 맞는 비율이 80% 넘고(20건 이상) 아니면 아예 안 씀 (열을 잘못 읽었을 때 채점·예상 재고를 망치지 않게).
  //  입고일 칸(deliv)은 앱 입고일과 60% 넘게 맞을 때만 쓰고, 아니면 업체 입고일 규칙(deliveryOf)으로
  const misDays = () => Object.keys(db).filter((k) => /^misOrder\.\d{4}-\d\d-\d\d$/.test(k) && Array.isArray((db[k] || {}).rows)).map((k) => k.slice(9));
  const misRowsOf = (key, x) => { const m = db["misOrder." + x]; const cs = (keyItem.get(key) || {}).codes; if (!m || !Array.isArray(m.rows) || !cs || !cs.length) return null; return m.rows.filter((r) => r && cs.includes(String(r.code)) && num(r.qty) > 0); };
  const isoD = (v) => (typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) ? v : null);
  const misTrust = () => {
    if (misTrustMemo) return misTrustMemo;
    let n = 0, hit = 0, dn = 0, dhit = 0;
    misDays().forEach((x) => Object.entries(db["input." + x] || {}).forEach(([key, r]) => {
      const it = keyItem.get(key); if (!r || !(num(r.o) > 0) || !it || !(it.codes || []).length) return;
      const rows = misRowsOf(key, x) || []; n++;
      const q = rows.reduce((a, m) => a + num(m.qty), 0); if (Math.abs(q - num(r.o)) < 1e-6) hit++;
      const dd = rows.map((m) => isoD(m.deliv)).filter(Boolean); if (dd.length) { dn++; if (dd[0] === deliveryOf(it, x)) dhit++; }
    }));
    return (misTrustMemo = { on: n >= 20 && hit / n >= 0.8, deliv: dn >= 10 && dhit / dn >= 0.6, n, hit, dn, dhit });
  };
  const misOn = (x) => misTrust().on && Array.isArray((db["misOrder." + x] || {}).rows);
  // 입고현황(misRecv.날짜, 11/14 KM): MIS에서 실제로 받은 날·양 (PC가 어제까지 31일을 매일 다시 읽음, 받은 게 없던 날은 빈 기록).
  //  받은 기록이 있는 날은 그날로 잡힌 발주 입고(앱 발주·주문현황·예전 익일 칸) 대신 받은 양을 씀 → 늦게 온·덜 온 입고를 앎 (11/14 되돌려 보기: 오차의 68%가 입고 낀 구간)
  //  품목코드가 연결된 품목만. 스스로 확인(recvTrust): 앱 발주가 들어올 날 앞뒤 하루 안에 입고현황이 그 품목을 받은 비율 60% 넘고(20건 이상), 받은 양÷시킨 양 가운데값이 0.5~2배일 때만(열·단위를 잘못 읽었을 때 막음)
  //  RECV_USE (11/15 켬): 첫 수집 10/15~11/14 31일·1,083줄. 스스로 확인 526건 중 524건 맞음, 받은 양÷시킨 양 가운데값 1.0. 앱 발주 입고 640건 중 624건이 예정일 그날 옴(늦음 12·이름 3·없음 1)
  //   되돌려 보기(그날 기준 1,850건): 평균 오차 1.587→1.587 · 덜 시킬 위험 520→517 · 맞음 48.5→48.4%. 재고 채점(사용량 학습) 377구간 적중 49.1→50.9% · 사용 오차 30.8→29.9%, 11/5 뒤 시간 분리 같음
  //   → 입고 날짜는 거의 맞았고, 입고 구간 오차는 그날 센 뒤에 들어온 입고(시각) 쪽. 앱이 모르던 입고 862개 중 815개는 주문현황을 읽기 전(10/15~10/29)
  const RECV_USE = true;
  const recvRowsOf = (key, y) => { const m = db["misRecv." + y]; const cs = (keyItem.get(key) || {}).codes; if (!m || !Array.isArray(m.rows) || !cs || !cs.length) return null; return m.rows.filter((r) => r && cs.includes(String(r.code)) && num(r.qty) !== 0); }; // 반품은 마이너스 (11/15)
  const recvTrust = () => {
    if (recvTrustMemo) return recvTrustMemo;
    let n = 0, hit = 0; const rat = [];
    Object.keys(db).filter((k) => /^input\.\d{4}-\d\d-\d\d$/.test(k)).forEach((k) => { const x = k.slice(6); Object.entries(db[k] || {}).forEach(([key, r]) => {
      const it = keyItem.get(key); if (!r || !(num(r.o) > 0) || !it || !(it.codes || []).length) return;
      const dd = deliveryOf(it, x); if (!Array.isArray((db["misRecv." + dd] || {}).rows)) return;
      n++; let got = 0; for (let j = -1; j <= 1; j++) got += (recvRowsOf(key, addDays(dd, j)) || []).reduce((a, m) => a + Math.max(0, ordToStock(it, num(m.qty))), 0);
      if (got > 0) { hit++; rat.push(got / ordToStock(it, num(r.o))); }
    }); });
    rat.sort((a, b) => a - b); const med = rat.length ? rat[rat.length >> 1] : null;
    return (recvTrustMemo = { on: n >= 20 && hit / n >= 0.6 && med > 0.5 && med < 2, n, hit, med });
  };
  // 한 줄이 그 품목이 시키던 가장 큰 양의 5배를 넘으면 단위가 다른 줄로 봄 → 그날은 입고현황 대신 발주 기록으로 (11/15: 버터갈릭시즈닝 한 달 2개 쓰는데 발주 없이 40 한 줄)
  const ordMaxOf = (it) => {
    if (ordMaxMemo.has(it.key)) return ordMaxMemo.get(it.key);
    let m = 0;
    Object.keys(db).forEach((k) => {
      if (/^input\.\d{4}-\d\d-\d\d$/.test(k)) { const r = (db[k] || {})[it.key]; if (r && num(r.o) > 0) m = Math.max(m, ordToStock(it, num(r.o))); }
      else if (/^misOrder\.\d{4}-\d\d-\d\d$/.test(k)) (misRowsOf(it.key, k.slice(9)) || []).forEach((x) => { m = Math.max(m, ordToStock(it, num(x.qty))); });
    });
    ordMaxMemo.set(it.key, m); return m;
  };
  const recvPlausible = (it, y) => { const cap = 5 * ordMaxOf(it); return !(cap > 0) || (recvRowsOf(it.key, y) || []).every((m) => Math.abs(ordToStock(it, num(m.qty))) <= cap); }; // 반품 줄도 같은 기준
  const recvOn = (it, y) => RECV_USE && y < TODAY && (it.codes || []).length > 0 && Array.isArray((db["misRecv." + y] || {}).rows) && recvTrust().on && recvPlausible(it, y); // 어제까지만 (오늘 것은 아직 다 안 들어왔을 수 있음, 앞날 기록은 쓰지 않음)
  const recvCovers = (it, x, d) => { if (!RECV_USE) return false; for (let y = x; y <= d; y = addDays(y, 1)) if (!recvOn(it, y)) return false; return true; }; // x~d 모든 날 받은 기록이 있음 = 그 사이 입고를 다 앎
  // 손으로 적은 입고·이동 (11/15 KM: 버터라이스가 모자라 다른 매장에서 45개 빌림 — MIS 입고현황엔 안 잡힘). 시트 recvAdd.날짜 = { rows: [{ key 품목, q 재고단위(빌려주면 −), note }] }
  //  KM이 말해 준 것만 적는다. 같은 날 입고현황에 같은 양이 잡히면 두 번 세지 않음
  // 매장간재고이동 (11/17 KM, PC가 MIS에서 읽음): 시트 misXfer.날짜 = { rows: [{ code, qty(+받음 −보냄) }] }. 입고현황엔 안 잡힘
  //  그날 misXfer에 같은 품목이 있으면 손으로 적은 "사내이송" 줄(recvAdd)은 빼고 이것을 씀 (두 번 세지 않게, 12/7부터 품목별)
  const xferOn = (x) => Array.isArray((db["misXfer." + x] || {}).rows);
  const xferRowsOf = (it, x) => (xferOn(x) ? db["misXfer." + x].rows : []).filter((r) => r && (it.codes || []).map(String).includes(String(r.code)) && num(r.qty) !== 0);
  /* 12/11: 손으로 적은 사내이송(recvAdd)과 다른 날(앞뒤 5일) MIS 매장간이동이 같은 품목·같은 방향·같은 양이면 한 건 — KM이 적은 날의 손 기록을 쓰고 MIS 줄은 뺌.
     (12/6에 적은 8줄이 MIS에는 12/5·12/9로 올라와 두 번 빠졌음. 같은 날이면 예전 규칙대로 손 기록을 뺌.) 여러 줄로 나뉘어 온 것은 합이 같을 때만.
     되돌려 보기(12/11 사본, 다른 규칙은 둔 채 이것만 뺐다 넣음): 예상 재고 평균 오차 1.526 → 1.524, 12월 1.417 → 1.408 */
  const xferDupOf = (it) => {
    if (xferDupMemo.has(it.key)) return xferDupMemo.get(it.key);
    const out = new Set();
    Object.keys(db).filter((k) => /^recvAdd\.\d{4}-\d\d-\d\d$/.test(k)).sort().forEach((k) => { const x = k.slice(8);
      ((db[k] || {}).rows || []).forEach((r) => {
        if (!r || r.key !== it.key || !/^사내이송/.test(r.note || "") || !num(r.q) || xferRowsOf(it, x).length) return;
        const q = num(r.q), cand = [];
        for (let j = -5; j <= 5; j++) if (j) xferRowsOf(it, addDays(x, j)).forEach((m) => { const v = ordToStock(it, num(m.qty)); if (v * q > 0 && !out.has(m)) cand.push({ m, v }); });
        const one = cand.find((c) => Math.abs(c.v - q) < 1e-6);
        if (one) out.add(one.m); else if (cand.length && Math.abs(cand.reduce((a, c) => a + c.v, 0) - q) < 1e-6) cand.forEach((c) => out.add(c.m));
      }); });
    xferDupMemo.set(it.key, out); return out;
  };
  const addRowsOf = (it, x) => ((db["recvAdd." + x] || {}).rows || []).filter((r) => r && r.key === it.key && num(r.q) !== 0 && !(/^사내이송/.test(r.note || "") && xferRowsOf(it, x).length) /* 12/7: 그 품목이 그날 MIS 이동에 있을 때만 손 기록을 뺌(MIS를 읽은 날이라도 아직 등록 안 된 이동은 손 기록으로 반영) */ && !(recvOn(it, x) && (recvRowsOf(it.key, x) || []).some((m) => Math.abs(ordToStock(it, num(m.qty)) - num(r.q)) < 1e-6)))
    .concat(xferRowsOf(it, x).filter((r) => !xferDupOf(it).has(r)).map((r) => ({ key: it.key, q: ordToStock(it, num(r.qty)), note: "매장간재고이동", xfer: true })));
  const arrivalsOf = (it, x) => (chatMemo ? chatOnce(it.key + "|" + x, () => arrivalsOf0(it, x)) : arrivalsOf0(it, x));
  const arrivalsOf0 = (it, x) => {
    const out = arrivalsOrd(it, x), add = addRowsOf(it, x).map((r) => ({ d: x, q: num(r.q), recv: true, add: true }));
    if (!RECV_USE) return add.length ? [...out, ...add] : out;
    const kept = out.filter((a) => !recvOn(it, a.d)); // 받은 기록이 있는 날로 잡힌 발주 입고는 빼고
    if (recvOn(it, x)) (recvRowsOf(it.key, x) || []).forEach((m) => kept.push({ d: x, q: ordToStock(it, num(m.qty)), recv: true })); // 그날 실제로 받은 양
    return add.length ? [...kept, ...add] : kept;
  };
  /* 12/14 KM "발주앱 입고예정수량 MIS랑 항상 맞춰줘": 그날 주문 마감(14:30) 뒤에 읽은 주문현황(또는 그날 GW 전송이 끝난 뒤 읽은 것)은 MIS 최종본으로 보고,
     코드가 이어진 품목은 앱 발주 칸 대신 MIS 수량·MIS 입고일(deliv)을 씀. 앱 칸에만 있고 MIS에 없는 발주는 안 들어옴(0). 아직 최종본이 아닌 날(오늘 등)은 예전대로 앱 칸 → MIS.
     12/14 사본: 앱 칸과 MIS가 다른 품목-날 60건(예: 12/12 자숙피바지락 앱 59 · MIS 10), MIS 입고일은 앱 규칙과 97.5% 같고 다른 50건은 한성 목 → 월 등 MIS가 맞음 */
  const misFinal = (x) => {
    const m = db["misOrder." + x]; if (!m || !Array.isArray(m.rows) || !misTrust().on || !(num(m.at) > 0)) return false;
    if (num(m.at) >= Date.parse(x + "T14:30:00+09:00")) return true;
    const p = db.misPush || {}; return p.date === x && p.status === "done" && num(p.doneAt) > 0 && num(m.at) > num(p.doneAt);
  };
  const arrivalsOrd = (it, x) => {
    const r = (db["input." + x] || {})[it.key];
    const out = [];
    if ((it.codes || []).length && misFinal(x)) {
      (misRowsOf(it.key, x) || []).forEach((m) => { const dd = isoD(String(m.deliv || "").slice(0, 10)); out.push({ d: dd && dd > x ? dd : deliveryOf(it, x), q: ordToStock(it, num(m.qty)), mis: true, fin: true }); });
      if (r && num(r.i) > 0) out.push({ d: addBiz(x, 1), q: num(r.i), legacy: true });
      return out;
    }
    if (r && num(r.o) > 0) out.push({ d: deliveryOf(it, x), q: ordToStock(it, num(r.o)) });
    else if (misOn(x)) (misRowsOf(it.key, x) || []).forEach((m) => { const dd = misTrust().deliv && isoD(m.deliv); out.push({ d: dd && dd > x ? dd : deliveryOf(it, x), q: ordToStock(it, num(m.qty)), mis: true }); });
    if (r && num(r.i) > 0) out.push({ d: addBiz(x, 1), q: num(r.i), legacy: true });
    return out;
  };
  // d일 재고를 센 뒤에 들어올 입고: 그 전날까지 앱에 넣은 발주 중 아직 안 온 것 (+ 예전 방식 익일 칸)
  // 오늘 재고를 미트카운트로 넣었으면 오늘 들어오는 입고도 아직 안 센 것 → 들어올 양에 더함
  const incNow = (it) => imGet(it, "inow", () => incomingOf(it, TODAY) + (meatOn(it, TODAY) ? arrBetween(it, TODAY, true, TODAY, false) : 0)); // = 오늘 들어오는 입고
  // (11/16 KM "오늘 발주 넣은 거 수 입고에 반영") 오늘 앱 발주 칸이 비어 있고 MIS에 직접 넣은 발주(a.mis)는 이미 시킨 것 → 오늘 것도 들어올 양에 넣음. 앱 발주 칸(오늘 정하는 중인 값)은 예전처럼 따로 셈
  const incomingOf = (it, d) => { let q = 0; for (let k = 0; k <= 7; k++) { const x = addDays(d, -k); arrivalsOf(it, x).forEach((a) => { if (a.d > d && (k > 0 || a.legacy || a.mis)) q += a.q; }); } return q; };
  // 들어올 입고를 날짜별로 (11/15 KM: 일요일엔 금 발주 → 월 입고, 토 발주 → 화 입고가 같이 걸려 있는데 합친 숫자 하나만 보여서 화요일 것이 있는지 몰랐음)
  //  카드에 "월 입고예정 40EA" · "화 입고예정 40EA"처럼 날짜마다 한 줄. 미트카운트로 센 날은 오늘 들어올 것도 "오늘 입고예정"으로
  const incListOf = (it, d) => { const m = new Map(); for (let k = 0; k <= 7; k++) { const x = addDays(d, -k); arrivalsOf(it, x).forEach((a) => { if (a.d > d && (k > 0 || a.legacy || a.mis)) m.set(a.d, (m.get(a.d) || 0) + a.q); }); } return [...m].filter(([, q]) => q > 0).sort((a, b) => (a[0] < b[0] ? -1 : 1)); };
  const incHtml = (it, d, unit) => imGet(it, "inc|" + d + "|" + unit, () => incHtml0(it, d, unit));
  const incHtml0 = (it, d, unit) => {
    if (plainNow(it)) return ""; // 입고일을 모름 (11/19)
    const L = incListOf(it, d);
    // 11/30 KM "오늘 입고 누락되고 있는 거 같아 · 너가 안 들어온다 했는데 내가 시켰던 것들": 오늘 들어오는 입고를 늘 보여 줌.
    //  예전엔 미트카운트로 센 날만 보여서, 10시 전 해동 품목(채끝·닭가슴살·감자크림스프 등)은 예상 재고가 '입고 전'인데 오늘 입고가 어디에도 안 보였음(감자크림스프 예상 0 · 12개 오늘 입고)
    //  입고 전 재고(미트카운트 · 10시 전 해동 품목 예상)면 "오늘 입고예정", 이미 들어간 값이면 "오늘 입고 N 포함"
    if (d === TODAY) { const t = arrBetween(it, TODAY, true, TODAY, false); if (t > 0) { const pre = meatOn(it, TODAY) || (!logOn(it, TODAY) && it.thaw > 0 && new Date().getHours() < MEAT_H); L.unshift([TODAY, t, pre ? "" : " 포함"]); } }
    return L.map(([dd, q, inc]) => `<span class="incnote">${dd === TODAY ? (inc ? "오늘 입고" : "오늘 입고예정") : DOW[dow(dd)] + " 입고예정"} ${r1(q)}${esc(unit)}${inc || ""}</span>`).join("");
  };
  // 재고 단계: 충분(필요량 이상) · 여유(다음 입고까지는 되고 여유분만 모자람) · 부족(예상 사용량의 70~100%) · 발주필요(70% 미만)
  // 재고 단계: 필요량보다 적으면 무조건 발주필요. 필요량 이상이면 얼마나 넉넉한지로 충분(1.5배↑) · 여유(1.2~1.5배) · 부족(1.2배 미만)
  // 발주 안 해도 되는 품목은 이미 안전재고까지 채워져 있음 → 모두 충분
  const tierOf = (r) => (r.packs ? "buy" : "ok");
  // 사전발주 ON (쉬는 날 집에서 발주): 오늘 재고를 안 센 품목은 예상 재고로 계산
  //  예상 재고 = 최근 7일 안 마지막으로 센 재고 + 그 뒤 입고(앱 발주) − 그 사이 사용량 − 여유(1단위 + 그 사이 사용량 한 번 더)
  //  저녁(14:30 이후)에 센 재고는 그날 남은 영업분만 뺌. 86 위험·학습에는 안 씀. 켠 날만 유지 (다음 날 자동 꺼짐)
  // 껐다 켜면 항상 OFF (기억하지 않음)
  let preMode = false;
  const setPre = (on) => { preMode = on; };
  // 고른 날(d) 아침 예상 재고: 오늘까지 마지막으로 센 재고에서 그날까지 영업일 사용량(지난날은 실제 Gross, 앞날은 Forecast)을 빼고 입고를 더함
  let preDay = null; // 사전발주로 고른 날 (없으면 다음 발주일)
  const nextOrderDay0 = () => { let d = addDays(TODAY, 1); while (dow(d) === 0) d = addDays(d, 1); return d; };
  const pDay = () => preDay || nextOrderDay0();
  // pre: d에 미트카운트로 센다고 볼 때(그날 입고 전) — 그날 입고는 빼고 봄
  // 재고를 어떤 단위로 세나: 최근 센 값(최대 8번, 3번 이상)의 80% 넘게 통 단위(박스로 세면 박스, 아니면 1)면 그 단위.
  //  아니면 0.5 단위(고기 자투리: 채끝·부채살·새우·버터 등, 11/14 KM "미트 카운팅은 100g도 0.5로"). 둘 다 아니면 0 (kg처럼 소수로 세는 품목)
  const wholeStep = (it) => {
    if (wholeMemo.has(it.key)) return wholeMemo.get(it.key);
    const vals = Object.keys(db).filter((k) => /^input\.\d{4}-\d\d-\d\d$/.test(k) && k.slice(6) <= TODAY).sort().reverse()
      .map((k) => (db[k] || {})[it.key]).filter((v) => counted(v)).slice(0, 8).map((v) => num(v.s));
    let st = 0;
    if (vals.length >= 3) {
      const frac = (g) => vals.filter((x) => Math.abs(x / g - Math.round(x / g)) < 1e-9).length / vals.length;
      if (frac(1) >= 0.8) st = it.box || 1; // 통 단위(박스 또는 1EA)
      else if (!it.box && frac(0.5) >= 0.8) st = 0.5; // 0.5 단위로 세는 품목
    }
    wholeMemo.set(it.key, st); return st;
  };
  /* 12/11 KM "갯수단위는 소수점 단위로 줄지 말라니까 · 스테이크나 갯수단위 아이템들": 한 접시에 재고 단위째(1개·반 개)로 나가는 품목은 예상 재고도 세는 단위로.
     가리는 법: 레시피 사용량(판매 비중으로 무게)의 80% 넘게가 한 접시 0.5·1·2…개인 품목(등심·안심·채끝·부채살·우대갈비 1개, 폭립 반 팩).
     단위는 1개(부채살처럼 가끔 반 개까지 세는 품목도 예상은 1개 단위). 늘 소수로 세는 품목(wholeStep 0)과 매출 따라 조금씩 나가는 품목(닭가슴살 0.1팩·소스류)은 소수 그대로(11/19) */
  let pieceMemo = null;
  const pieceStep = (it) => {
    if (it.box) return 0;
    const M = model();
    if (!pieceMemo || pieceMemo.M !== M) {
      const tot = new Map(), pc = new Map();
      M.blend.recipeRate.forEach(({ recipe, rate }) => {
        if (!(rate > 0)) return; let pm; try { pm = M.perMenu(recipe); } catch (e) { return; }
        pm.acc.forEach((v, k) => { if (!(v > 0)) return; tot.set(k, (tot.get(k) || 0) + v * rate); if (v >= 0.48 && Math.abs(v * 2 - Math.round(v * 2)) < 0.04) pc.set(k, (pc.get(k) || 0) + v * rate); });
      });
      pieceMemo = { M, tot, pc };
    }
    const t = pieceMemo.tot.get(it.key) || 0;
    return t > 0 && (pieceMemo.pc.get(it.key) || 0) / t >= 0.8 && wholeStep(it) ? 1 : 0;
  };
  const estStepOf = (it) => countStepOf(it) || pieceStep(it); /* 예상 재고 반올림 단위: 묶음째 세는 품목은 묶음, 개수로 나가는 품목은 1개, 나머지 0 = 소수 그대로 */
  // x일 센 값에서 d일 아침(그날 매출 전)까지: 시작 재고+입고(base) · 지금 계산 사용량(use, Gross × 사용률) · 센 뒤 그날 남은 몫(left)
  function estWin(it, x, d, plan, pre, endH) { // endH: d일에 센 시각(시) — 주면 그 시각까지 d일 판매 몫도 뺌(센 값과 같은 시각의 예상, 12/7)
    const r = (db["input." + x] || {})[it.key], k = Math.round((parseISO(d) - parseISO(x)) / 864e5);
    const log = logOn(it, x), xm = meatOn(it, x);
    let arr = arrBetween(it, x, xm, d, !!pre);
    (plan || []).forEach((a) => { if (a.d > x && a.d <= d) arr += a.q; });
    const hh = log ? +log.t.slice(11, 13) + +log.t.slice(14, 16) / 60 : 10;
    const left = leftT(hh, x), done = endH != null && d > x ? 1 - leftT(endH, d) : 0, gD = done > 0 ? done * dayGross(d, true).v : 0;
    const gross = left * dayGross(x, true).v + sumGross(addDays(x, 1), d, true).s + gD;
    const weGross = (isWE(x) ? left * dayGross(x, true).v : 0) + weSum(addDays(x, 1), d, true) + (isWE(d) ? gD : 0);
    const c = calc(it, { ...orderWindow(x), days: Math.max(done > 0 ? 0.25 : 1, k - 1 + left + done), gross, weGross, famGross: famSum(x, d, true, left) + (done > 0 && famDay(d) ? gD : 0), cpGross: cpSum(x, d, true, left) + (done > 0 && cpDay(d) ? gD : 0), cpCut: cpSum(x, d, true, left, true) + (done > 0 && cpDay(d) ? (CP_CUT[d] || 0) * gD : 0), fcVar: fcVar(x, d, true, left) }, 0, 0);
    if (c.none) return null;
    // 날짜순 계산용(seqStock): 날마다 매출 비중(센 날은 남은 영업 몫만, 끝 날은 센 시각까지 몫)과 입고 목록
    const days = [{ d: x, w: left * dayGross(x, true).v }]; for (let y = addDays(x, 1); y < d; y = addDays(y, 1)) days.push({ d: y, w: dayGross(y, true).v }); if (gD > 0) days.push({ d, w: gD });
    const arrs = arrListBetween(it, x, xm, d, !!pre); (plan || []).forEach((a) => { if (a.d > x && a.d <= d) arrs.push({ d: a.d, q: a.q }); });
    return { base: stockOf(it, r) + arr, use: c.use, left, k, x, s0: stockOf(it, r), days, arrs };
  }
  // 예상 재고를 날짜순으로 (11/16 KM "일요일 품절 위험이었다가 월요일 입고면 12시 지나고 최소 예상재고 + 월요일 입고량은 들어가야 하는 거 아냐?"):
  //  그날 쓸 양을 빼되 0 밑으로 내려가지 않음(바닥나면 못 판 만큼은 사라짐 — 메뉴 86), 입고는 들어오는 날 아침에 더함.
  //  예전엔 (센 값 + 모든 입고 − 모든 사용)으로 한 번에 빼서, 일요일에 모자란 만큼을 월요일 입고에서 깎았음(홀그레인머스타드 토 1 + 월 입고 1 − 토·일 2.18 → 월 0, 실제로는 월 1).
  //  바닥나지 않는 구간은 예전과 똑같음. 날마다 쓸 양 = 전체 사용 × 그날 매출 비중(메뉴 역산으로 지난 몫을 바꿨으면 지난 날들은 그 몫을 나눔)
  function seqRun(e, use, past) {
    const W = e.days, tot = W.reduce((t, x) => t + x.w, 0);
    let per;
    if (past && tot > 0) {
      const wP = W.filter((x) => x.d < past.end).reduce((t, x) => t + x.w, 0), wF = tot - wP, fut = Math.max(0, use - past.use);
      per = W.map((x) => (x.d < past.end ? (wP > 0 ? past.use * x.w / wP : 0) : wF > 0 ? fut * x.w / wF : 0));
    } else per = W.map((x) => (tot > 0 ? use * x.w / tot : use / W.length));
    return OrderPipe.projectSeq(e, per, addDays);
  }
  function seqStock(e, use, past) { return seqRun(e, use, past).end; }
  // 메뉴 역산 (11/14 KM): 날짜별 메뉴 판매(menuDay, PC가 아침마다 전날 것을 받음) × 레시피 = 그날 품목 사용량(로스 전). 메뉴 판매가 없는 날은 null
  const menuUseOn = (key, x) => {
    if (!menuUseMemo.has(x)) {
      const k = "menuDay." + x; let u = null;
      if (Array.isArray((db[k] || {}).rows)) {
        const M = model(); u = new Map();
        dayRowsOf(k).forEach((r) => {
          if (COUPON.test(r.c || "") && !((M.mapCfg || {}).menu || {})[r.m]) return; // 연결 안 한 쿠폰은 B와 같이 뺌
          const z = M.resolveMenu(r.m, r.c); if (!z || z.skip || !z.recipe) return;
          const q = num(r.q) * (z.mult || 1), pm = M.perMenu(z.recipe, x); // 11/25: 그날 레시피
          pm.acc.forEach((v, kk) => { if (v) u.set(kk, (u.get(kk) || 0) + q * v); });
          // 커팅비프: 플래터·샐러드·파스타·피자가 쓰는 g(필요)과 크리스피 스테이크&립이 내는 자투리 g(공급). 모자란 만큼 부채살 1/2 컷 (menuUseSpan에서 구간으로 묶어 계산)
          cutCfgs().forEach((c) => {
            const need = (pm.prepAcc.get(c.prep) || 0) + (pm.prepAcc.get(c.prep + "|ea") || 0) * c.portion;
            if (need) u.set("\u0001need\u0001" + c.item, (u.get("\u0001need\u0001" + c.item) || 0) + q * need);
            if (z.recipe.name.startsWith(c.from)) u.set("\u0001sup\u0001" + c.item, (u.get("\u0001sup\u0001" + c.item) || 0) + q * c.g);
          });
        });
      }
      menuUseMemo.set(x, u);
    }
    const u = menuUseMemo.get(x); return u ? u.get(key) || 0 : null;
  };
  // 커팅비프 설정 (prepCfg): 부족분을 채우는 품목(부채살)·자투리를 내는 메뉴(from)·한 개당 자투리 g·1포션 g·1개 = 몇 컷(per)
  function cutCfgs() {
    return Object.values(db.prepCfg || {}).filter((c) => c && c.shortOf && c.item && ((db.prepCfg || {})[c.shortOf] || {}).split)
      .map((c) => { const sp = db.prepCfg[c.shortOf].split; return { prep: c.shortOf, item: c.item, per: c.per || 2, from: sp.from, g: sp.g || 0, portion: sp.portion || 110 }; });
  }
  // x일 센 뒤(그날 남은 몫 left)부터 d일 전날까지 메뉴 역산 사용량 × 로스(실제 ÷ 레시피). 하루라도 메뉴 판매가 없으면 null (그때는 지금 계산만)
  //  부채살(커팅비프 부족분)은 구간 안의 필요 g − 자투리 g을 묶어서(자투리는 다음 날에도 씀) 1/2 컷 수 ÷ 2 (달 단위 B와 같은 식)
  const menuUseSpan = (it, x, left, d) => {
    let u = 0, need = 0, sup = 0; const cut = cutCfgs().find((c) => c.item === it.key);
    for (let y = x; y < d; y = addDays(y, 1)) {
      const m = menuUseOn(it.key, y); if (m == null) return null;
      const w = y === x ? left : 1; u += w * m;
      if (cut) { need += w * menuUseOn("\u0001need\u0001" + it.key, y); sup += w * menuUseOn("\u0001sup\u0001" + it.key, y); }
    }
    if (cut) u += Math.max(0, need - sup) / cut.portion / cut.per;
    return u * (it.loss || 1);
  };
  // 품목별 메뉴 역산 비율 w: 예상 재고 사용량 = (1−w) × 지금 계산 + w × 메뉴 역산 (100%가 아니라 계산식 중 하나로)
  //  그 품목의 지난 예상 재고 구간(어제까지 끝난 최근 8개, 입고를 아는 구간, 28일 안)에서 w = 0·¼·½·¾·1 중 센 값과 가장 맞은 것. 5구간 미만이거나 레시피 연결(B)이 없으면 0
  //  되돌려 보기(10/27~11/12 센 날 1011건, 그날 전 구간만으로 배움): 평균 오차 1.87→1.83 · 반 단위 안 47.2→48.9% · 덜 시킬 위험 296→283 · 더 시킬 쪽 238→234
  //  스테이크·폭립 66건: 반 단위 안 16.7→31.8% · 덜 시킬 위험 30→24 (등심·안심·채끝·우대갈비는 1개 단위라 메뉴와 잘 맞음. 부채살·버터라이스는 안 맞아 w가 0 쪽으로)
  //  (11/16 고침) 끝 날을 10시 전에 셌으면(미트카운트) 그날 입고는 센 뒤에 온 것 → 구간 입고에서 뺌. 예전엔 그 입고가 이 구간과 다음 구간에 두 번 잡혀 부채살 10/29→31 실사용이 73개(메뉴 13.3)로 보였음
  const menuW = (it) => {
    if (menuWMemo.has(it.key)) return menuWMemo.get(it.key);
    let res = { w: 0, n: 0 };
    if (it.rateB != null && (model().blend.theo.get(it.key) || 0) > 0) {
      /* 12/3: 배울 때 반올림을 실제 예상 재고와 같게(묶음째 세는 품목만 묶음 단위, 나머지는 소수 그대로). 예전엔 통 단위(wholeStep)로 반올림해 배워서, 11/19에 예상 재고를 소수로 바꾼 뒤로 배운 비중과 실제 쓰는 식이 어긋났음 */
      const st0 = estStepOf(it), rnd = (v) => (st0 ? Math.round(v / st0) * st0 : v), wins = [];
      const days = Object.keys(db).filter((k) => /^input\.\d{4}-\d\d-\d\d$/.test(k) && k.slice(6) < TODAY && k.slice(6) >= addDays(TODAY, -28)).map((k) => k.slice(6)).sort().reverse();
      for (const d of days) {
        if (wins.length >= 10) break;
        const v = (db["input." + d] || {})[it.key]; if (!counted(v)) continue;
        for (let x = addDays(d, -1); x >= addDays(d, -7); x = addDays(x, -1)) {
          if (!counted((db["input." + x] || {})[it.key])) continue;
          if (!unknownArr(it, x, d)) { const ld = logOn(it, d), e = estWin(it, x, d, null, meatOn(it, d), ld ? hourOf(ld.t) : null), um = e ? menuUseSpan(it, x, e.left, d) : null; /* 12/7 센 시각까지 몫 */
            /* 12/11: 쓰는 식(estStock0)과 같게 나눠 배움 — 메뉴와 섞는 것은 끝 날 아침까지 몫(cu)뿐, 끝 날 센 시각까지 몫(fu)은 계산 그대로 */
            if (e && um != null) { const ep = ld ? estWin(it, x, d, null, meatOn(it, d)) : null; wins.push({ a: stockOf(it, v), base: e.base, um, cu: ep ? ep.use : e.use, fu: ep ? e.use - ep.use : 0 }); } }
          break;
        }
      }
      if (wins.length >= 5) {
        /* 12/11: 오차가 가장 작은 것의 10% 안이면 그중 메뉴 쪽(높은 w)을 고름. 예전엔 같거나 비슷하면 늘 낮은 w(계산 쪽)였음 — 실제로 팔린 수가 있는데 안 쓰는 품목이 많았음.
           되돌려 보기(다른 규칙은 둔 채 이것만 뺐다 넣음): 평균 오차 1.547 → 1.524 · 덜 시킬 위험 774 → 748 · 12월 1.427 → 1.408 (더 시킬 쪽은 853 → 856).
           허용 폭 0%(같을 때만)·20%는 둘 다 0.01쯤 나쁨, 늘 메뉴(w 1)는 샐러드믹스·수프·브로컬리가 나빠짐 */
        const grid = [0, 0.25, 0.5, 0.75, 1], useOf = (z, w) => z.fu + (w > 0 && !(z.um > 0) ? 0 : (1 - w) * z.cu + w * z.um);
        const E = grid.map((w) => wins.reduce((t, z) => t + Math.abs(rnd(Math.max(0, z.base - useOf(z, w))) - z.a), 0));
        let be = Infinity; E.forEach((v) => { if (v < be - 1e-9) be = v; });
        res = { w: grid.filter((w, i) => E[i] <= be * 1.1 + 1e-9).pop(), n: wins.length };
      } else res = { w: 0, n: wins.length }; // 구간이 적으면 지금 계산 그대로 (½로 두면 첫 주에 더 시킬 쪽이 늘었음)
    }
    menuWMemo.set(it.key, res); return res;
  };
  function estStock(it, d, plan, pre, anchor, endH) {
    if (plan && plan.length) return estStock0(it, d, plan, pre, anchor, endH);
    return imGet(it, "e|" + d + "|" + (pre ? 1 : 0) + "|" + (anchor || "") + "|" + (endH ?? ""), () => estStock0(it, d, null, pre, anchor, endH));
  }
  /* 12/7: d일에 센 값과 같은 시각의 예상 재고 (센 시각까지 그날 판매 몫을 빼고, 입고 전 고기 카운트면 그날 입고를 빼고). 센 값이 없으면 null */
  const estAt = (it, d) => { const l = logOn(it, d); if (!l || !counted((db["input." + d] || {})[it.key])) return null; return estStock(it, d, null, meatOn(it, d), null, hourOf(l.t)); };
  const CNT_K = 0.8; /* 센 값 믿는 정도(아래 estStock0) */
  /* 12/31 KM "메뉴판매로 초 업그레이드 · 진짜로 · 어떤 계산법이 정확한지 판단, 최선의 선택 진행":
     센 지 8~14일 된 품목도 그 뒤 입고와 판매량(메뉴 역산 + 계산, 품목별로 배운 비중 그대로)으로 이어 감(EST_BACK). 예전엔 7일까지만 봐서,
       연말에 재고를 못 센 주(12/24~30) 뒤 12/31 아침에 품목 145개가 예상 재고 없음(그중 72개는 12/21~23에 셌고 그 사이 메뉴 판매·입고를 다 앎) → 14일로 열면 10개 → 82개.
     계산법 겨루기 — 재고를 안 센 상황 그대로(센 날마다 그 앞 7일 센 값을 지우고 그날로 열어 실제 코드로 채점, 11/25~12/31 센 날 26일 · 2,564건, 센 지 8~14일):
       품목별로 배운 비중(지금 방식) 평균 오차 2.796 · 반 단위 안 30.7% · 덜 시킬 위험 27.4% · 더 시킬 쪽 41.9%
       수불·매출 계산만 3.079(+10.1%) · 덜 시킬 위험 31.2% (고기 +26.7%) — 안 세는 동안은 최근 센 값으로 고치던 사용률이 묵어서 나빠짐
       메뉴 판매만 2.817(+0.7%) · 메뉴 비중 반 2.828(+1.1%) · 메뉴 쪽으로 반 더 2.795(−0.0%) → 배운 비중 그대로가 가장 맞거나 같음. 그래서 비중은 안 건드림.
     센 다음 날(1일 구간 2,173건)은 수불·매출만 1.683 / 메뉴만 1.649 / 지금 방식 1.644 로 차이가 2% 안.
     버린 것: '8일부터 메뉴 비중 반'. 그날까지의 센 값을 다 아는 시험식에서는 −5.6%로 좋아 보였으나(계산 쪽이 구간 안의 센 값으로 이미 고쳐진 상태 = 새어 들어감), 센 값을 지우고 실제 코드로 돌리니 +1.1%로 나빠짐.
     더 길게(15~21일)는 반 단위 안이 26%로 더 떨어져 14일까지만. 8일 넘은 값(old)은 카드에 '· N일 전 셈'으로 흐리게 보이고, 인벤토리 '차이 큼' 표시와 86 위험(3일 안 값만)에는 안 씀.
     채점·학습(센 시각까지 보는 호출 endH · noTrust)은 예전 7일 그대로 → 배우는 값과 7일 안 예상 재고·발주량은 그대로 */
  const EST_BACK = 14, EST_OLD = 8;
  function estStock0(it, d, plan, pre, anchor, endH, noTrust) { // anchor: 지난 날을 볼 때 그 날(발주시트). 없으면 오늘 기준 14일(EST_BACK) 안에서 센 값을 찾음 — 채점·학습 호출(endH · noTrust)은 7일
    if (it.hidden || plainNow(it)) return null; // 숨긴 품목·재고만 품목은 예상 재고 없음
    const start = d > TODAY ? TODAY : addDays(d, -1), back = endH != null || noTrust ? 7 : EST_BACK;
    for (let x = start; x >= addDays(anchor && anchor < TODAY ? anchor : TODAY, -back); x = addDays(x, -1)) {
      if (!counted((db["input." + x] || {})[it.key])) continue;
      const e = estWin(it, x, d, plan, pre, endH);
      if (!e) return null;
      // 지난 날(센 날 ~ 어제) 사용량은 메뉴 역산과 섞음: 그 사이 날들의 메뉴 판매가 다 있을 때만.
      //  앞날(입고일 등)까지 볼 때는 지난 몫만 고치고 오늘부터는 지금 계산 그대로 → 오늘 예상 재고와 86 위험·입고일 예상이 같은 출발점
      const mw = menuW(it), end = d > TODAY ? TODAY : d, gapK = Math.round((parseISO(end) - parseISO(x)) / 864e5), old = gapK >= EST_OLD; /* 12/31: old = 센 지 8일 넘음(화면 표시용. 비중은 그대로) */
      let use = e.use, used = 0, past = null;
      if (mw.w > 0 && x < end) {
        const um = menuUseSpan(it, x, e.left, end), ep = um == null ? null : end === d && endH == null ? e : estWin(it, x, end, null, pre); /* 끝 날 센 시각 몫(endH)은 메뉴 판매가 아직 없으니 계산 몫 그대로 */
        // 그 사이 관련 메뉴가 하나도 안 팔렸으면(um 0) 지난 몫은 0 = 재고가 센 날 그대로 (11/14 KM "어제 메뉴 판매가 0개면 예상 재고는 어제와 같음").
        //  되돌려 보기: 메뉴 0 구간(입고 앎) 150건 중 실제로 그대로 87%, 하루 구간 93%. 메뉴와 맞는 품목(w>0)에만: 부채살처럼 메뉴와 상관없이 주는 품목(w 0)에 쓰면 덜 시킬 위험이 늘었음
        if (ep) { const pu = um > 0 ? (1 - mw.w) * ep.use + mw.w * um : 0; use = e.use - ep.use + pu; used = um > 0 ? mw.w : 1; past = { end, use: pu }; }
      }
      // 통 단위로 세는 품목은 예상 재고도 셈 단위로 반올림 (11/13 KM: "안 팔렸는데 0.1씩 줄어듦").
      //  재고는 밀봉 팩만 세서 뜯은 팩을 다 쓸 때까지 그대로이다가 한 번에 1개 줄어듦 → 0.1씩 깎으면 평균은 맞아도 날마다 틀려 보임.
      //  11월 예상 재고 386건: 평균 오차 1.43→1.40, 센 값과 딱 맞음 1%→45%, 예상이 실제보다 많음(발주 덜 할 쪽) 83→83 그대로.
      // 20·25·10·5개 묶음째로만 세는 품목(버터라이스·스파게티니·시즐링·바지락·새우살·부라타·폭립 등, countStepOf)은 그 묶음 단위로 반올림 (11/14 되돌려 보기 1,850건:
      //  1개 단위로 두던 것보다 평균 오차 1.624→1.592 · 반 단위 안 46.6→48.5% · 덜 시킬 위험 535→521 · 더 시킬 쪽 453→432, 배운 기간·시험 기간 모두 같은 쪽).
      //  뜯은 묶음은 안 세니 센 값은 늘 묶음의 배수 → 가장 가까운 배수가 가장 자주 맞음 (예전 칩은 내림: 평균 오차 1.664 · 반 단위 안 48.1%)
      // 11/19 KM "모든 품목이 반올림으로 움직이는 거 해결, 매출 따라 소수점으로 움직이는 애들은 소수점으로": 1EA·0.5 단위 반올림(wholeStep)은 뺌 → 예상 재고가 날마다 소수로 줄어듦.
      //  묶음째로만 세는 품목(countStepOf: 버터라이스 40·시즐링 25·스파게티니 20 등)은 그 묶음 단위 그대로 (센 값이 늘 묶음의 배수라서)
      /* 12/11 센 값 믿는 정도: 출발점 = 센 값 − 0.2 × (센 값 − 그 시각 예상), 많아야 세는 단위 1개(통·1개·반 개)만큼. 센 값도 ±1개쯤 흔들림 —
           이어진 구간의 오차가 서로 반대로 가는 정도(−0.27)로 보면 오차의 반쯤이 세는 흔들림. 예상과 센 값이 같으면 아무 일도 없음.
         안 하는 때: 오늘 센 값(오늘 발주는 센 값 그대로), 그 사이 사용이 0(11/14 KM "안 팔렸으면 어제와 같음"), 박스+팩으로 세는 품목(칸을 바꿔 적는 오타가 섞여 오히려 나빠짐),
           한 번에 통째로 쓰는 품목(useStep: 고르게 줄지 않아 예상과의 차이가 흔들림이 아님 — 대두유 덜 시킬 위험 11 → 17이었음),
           개수로 세고 개수로 나가는 고기(해동 품목 + pieceStep: 미트카운트는 한 개씩 세니 흔들림이 아님 — 넣어도 전체 오차는 같고 고기 적중만 줄었음. '센 값 − 판 수 = 예상'이 그대로), 입고를 모르는 구간.
         되돌려 보기(다른 규칙은 둔 채 이것만 뺐다 넣음): 평균 오차 1.556 → 1.524 · 반 단위 안 49.4 → 50.7% · 덜 시킬 위험 780 → 748 · 12월 1.459 → 1.408.
           0.9는 1.529, 상한 0.5·2개는 비슷하거나 앞 절반이 나빠짐, '두 번 이어 같은 쪽으로 틀리면 안 함'은 1.535로 나빠짐 */
      let adj = 0;
      if (!noTrust && x < TODAY && !it.box && !(it.useStep > 0) && !(it.thaw > 0 && pieceStep(it) > 0) && use > 1e-9) { const lx = logOn(it, x), px = lx ? imGet(it, "eraw|" + x, () => estStock0(it, x, null, meatOn(it, x), x, hourOf(lx.t), true)) : null;
        if (px && !px.unk) { const hs = wholeStep(it) || 1; adj = Math.max(-e.s0, Math.max(-hs, Math.min(hs, -(1 - CNT_K) * (e.s0 - px.raw)))); } }
      const det = seqRun(adj ? { ...e, s0: e.s0 + adj, base: e.base + adj } : e, use, past), v0 = det.end, st0 = estStepOf(it); /* 12/11: 개수로 나가는 품목(스테이크 등)도 세는 단위로 */
      return { v: st0 ? Math.round(v0 / st0) * st0 : v0, raw: v0, from: x, days: e.k, menuW: used, unk: recvUnknown(it, x, d), balUnmet: det.unmet, use, ident: det.ok, old, gap: gapK };
    }
    return null;
  }
  // est: 센 값이 아니라 예상 재고로 채운 칸(11/7 KM "재고 예상재고로 다반영") — 발주 계산엔 쓰되 채점·학습·다음 날 예상의 출발점으론 안 씀
  const counted = (v) => !!v && !v.est && v.s !== "" && v.s != null && isFinite(num(v.s));
  // 11/19 KM 7번 "ㅇㅋ": 재고·발주만 보던 품목(it.plain = 발주 시트에 없는 업체)도 최근 28일에 5일 넘게 세면 다른 품목처럼 계산(재고로 배운 사용량 rateG, 수불이 있으면 그것)
  const PLAIN_N = 5, plainMemo = new WeakMap();
  const plainDays = (it) => { if (plainMemo.has(it)) return plainMemo.get(it); let n = 0; for (let k = 0; k < 28; k++) if (counted((db["input." + addDays(TODAY, -k)] || {})[it.key])) n++; plainMemo.set(it, n); return n; };
  const plainNow = (it) => !!it.plain && plainDays(it) < PLAIN_N;
  // 11/30 KM "롯데칠성·주류 · 대략적으로 발주일에 온핸드 좀 채워줘 · 너의 예상이면 회색, 우리가 재고 넣으면 검정" → "발주시트에 채워 달라고 한 거야 · 거기(발주 카드)는 BOH처럼 예상 재고만 위에 작게"
  //  재고·발주만 보는 FOH 품목(plain)의 업체 발주일: 발주시트 On Hand 칸에 예상 재고를 회색(<i>)으로(센 값은 검정 <b>), 발주 카드는 재고 칸 위 작은 "예상 N"(BOH와 같은 estchip). 저장 안 함.
  //  예상 = 마지막으로 센 값(60일 안) + 그 뒤 MIS 입고 − 수불 사용량(rateA, 100만원당) × 그 사이 Gross(실제, 없으면 Forecast). 센 날은 반나절만 씀(낮에 셈).
  //  한 번도 안 센 품목·수불 사용량이 없는 품목은 예상 없음(빈칸 그대로)
  // 12/1 KM "43주부터 지금까지 FOH On Hand 없는 발주일 · 예상 재고로 채워 · 와인 및 음료 · 계산을 통한 예상 온핸드" + "수불부를 통해 봐도 참고가 될 듯":
  //  하루 사용량 = 그 달 수불부 실사 출고량(KM 수불 파일, 없으면 MIS 비교수불부(월) OUT_QTY_S) ÷ 그 달 Gross × 그날 Gross. 수불부 없는 달(12월)은 가장 가까운 지난달 비율, 그것도 없으면 rateA.
  //  입고 = MIS 입고현황(misRecv, 10/17부터). 흐름 F(x) = x까지 입고 − x 전날까지 사용 (아침, 그날 입고 뒤).
  //  기준점: ① 센 값이 있으면 발주일에 가장 가까운 센 날(앞이면 앞으로, 뒤면 거꾸로 거슬러) — 센 날은 낮에 셈(반나절 사용)
  //          ② 한 번도 안 센 품목(와인 등)은 '가장 적었던 때 = 0'(입고 직전 바닥)으로 둔 최소 추정. 수불부에 월초·월말 재고 칸이 없어(비교수불부는 출고량만) 절대 수준은 센 값이 있어야 정확
  //  입고도 센 값도 없는 품목은 빈칸. 저장 안 함(화면 계산). 센 값을 넣으면 그 칸은 검정, 다음 발주일부터 그 값이 기준점
  const PLAIN_FROM = () => Object.keys(db).filter((k) => /^misRecv\.\d{4}-\d\d-\d\d$/.test(k)).sort()[0]?.slice(8) || addDays(TODAY, -60);
  const ledUse = (it, m) => { // 그 달 수불부 실사 출고량(MIS 단위), 수불부가 없는 달이면 null
    const cs = (it.codes || [it.code]).map(String), pick = (rows) => { let u = null; (rows || []).forEach((r) => { if (r && cs.includes(String(r.code))) u = (u || 0) + num(r.usage); }); return u; }; /* 품목 줄이 없으면 null → 그 전 달 수불부로 (탄산은 10월 줄 없음, 9월 1.8) */
    const L = (db["month." + m] || {}).ledger, lm = db["ledgerMis." + m];
    const a = L && Array.isArray(L.rows) ? pick(L.rows) : null; if (a != null) return a;
    const b = lm && lm.ok !== false && Array.isArray(lm.rows) ? pick(lm.rows) : null; if (b != null) return b;
    // 12/2: 비교수불부에 줄이 없는 품목(탄산)도 MIS 수불현황엔 사용(O_USED_QTY)이 있음 → 그것으로
    const ls = db["ledgerStock." + m]; if (!ls || !Array.isArray(ls.rows)) return null;
    let u = null; ls.rows.forEach((r) => { if (r && cs.includes(String(r.code)) && r.used != null) u = (u || 0) + num(r.used); }); return u;
  };
  const monthGross = new Map();
  const mGross = (m) => { if (monthGross.has(m)) return monthGross.get(m); let g = 0; for (let x = m + "-01"; x.slice(0, 7) === m; x = addDays(x, 1)) g += dayGross(x, true).v || 0; monthGross.set(m, g); return g; };
  const plainRate = (it, x) => { // 그날 Gross 1원당 사용량(재고 단위)
    for (let k = 0; k < 4; k++) { const [y, mo] = x.slice(0, 7).split("-").map(Number), m = new Date(Date.UTC(y, mo - 1 - k, 1)).toISOString().slice(0, 7), u = ledUse(it, m), g = mGross(m); if (u != null && g > 0) return { r: ordToStock(it, u) / g, m }; }
    return { r: (it.rateA || 0) / 1e6, m: "" };
  };
  const pf1 = (x) => String(Math.round(x * 10) / 10);
  const plainEst = (it, d) => {
    if (!it.plain || it.hidden) return null;
    const from = PLAIN_FROM(), end = d > TODAY ? d : TODAY, cs = (it.codes || [it.code]).map(String);
    if (d < from) return null;
    const days = []; for (let x = from; x <= end; x = addDays(x, 1)) days.push(x);
    const rec = {}, use = {}, cnt = [];
    days.forEach((x) => {
      rec[x] = 0; ((db["misRecv." + x] || {}).rows || []).forEach((m) => { if (cs.includes(String(m.code))) rec[x] += ordToStock(it, num(m.qty)); });
      use[x] = plainRate(it, x).r * (dayGross(x, true).v || 0);
      const v = (db["input." + x] || {})[it.key]; if (counted(v) && x <= TODAY) cnt.push({ x, s: stockOf(it, v) });
    });
    // 12/2 검증에서 찾음: 입고현황(misRecv)은 다음 날 아침에 들어와서, 어제 들어왔을 발주(11/30 서영주류 → 12/1)가 오늘 예상에서 빠졌음
    //  → 입고 자료가 아직 없는 날(마지막 misRecv 뒤)은 MIS 주문현황 발주를 업체 입고일(deliveryOf)에 들어온 것으로 셈
    const lastRecv = (Object.keys(db).filter((k) => /^misRecv\.\d{4}-\d\d-\d\d$/.test(k)).sort().pop() || "").slice(8), expd = [];
    days.forEach((x) => ((db["misOrder." + x] || {}).rows || []).forEach((m) => { if (!cs.includes(String(m.code))) return; const md = isoD(String(m.deliv || "").slice(0, 10)), a = md && md > x ? md : deliveryOf(it, x); /* 12/14: MIS 입고일 우선 */ if (a > lastRecv && rec[a] != null) { rec[a] += ordToStock(it, num(m.qty)); expd.push(`${mmdd(a)} ${pf1(num(m.qty))}`); } }));
    // 새로 들인 품목(첫 입고 전 달 수불부 사용 0·없음, 센 값 없음): 첫 입고 전엔 쓸 수 없으니 그 달 사용량을 첫 입고 뒤 날들에만 나눔 (11/24 처음 들어온 와인 6종)
    const r1st = days.find((x) => rec[x] > 0);
    if (r1st && !cnt.length && !Object.keys(db).some((k) => /^ledgerStock\./.test(k) && ((db[k] || {}).rows || []).some((r) => r && cs.includes(String(r.code))))) { const [y, mo] = r1st.slice(0, 7).split("-").map(Number), pm = new Date(Date.UTC(y, mo - 2, 1)).toISOString().slice(0, 7), pu = ledUse(it, pm);
      if (!(pu > 0)) { const mDays = days.filter((x) => x.slice(0, 7) === r1st.slice(0, 7)), tot = mDays.reduce((t, x) => t + use[x], 0), aft = mDays.filter((x) => x >= r1st), g = aft.reduce((t, x) => t + use[x], 0);
        days.forEach((x) => { if (x < r1st) use[x] = 0; }); if (g > 0) aft.forEach((x) => { use[x] *= tot / g; }); } }
    let R = 0, U = 0; const F = {}, E = {};
    days.forEach((x) => { R += rec[x]; F[x] = R - U; U += use[x]; E[x] = R - U; }); // F = 아침(그날 입고 뒤), E = 저녁(다음 입고 전)
    const rcIn = (a, b) => days.filter((x) => x > a && x <= b).reduce((t, x) => t + rec[x], 0), useIn = (a, b) => days.filter((x) => x >= a && x < b).reduce((t, x) => t + use[x], 0);
    // 12/2 KM "수불현황도 참고 가능": MIS 수불현황 월말 재고(ledgerStock.YYYY-MM STOCK_QTY = 그 달 말일 저녁, I_CRYOVR_QTY = 지난달 말일 저녁)도 기준점. 센 값과 함께 발주일에 가장 가까운 것을 씀
    const mends = [];
    Object.keys(db).filter((k) => /^ledgerStock\.\d{4}-\d\d$/.test(k)).forEach((k) => {
      const v = db[k], m = k.slice(12); if (!v || !Array.isArray(v.rows)) return;
      let e = null, bg = null; v.rows.forEach((r) => { if (r && cs.includes(String(r.code))) { if (r.end != null) e = (e || 0) + num(r.end); if (r.beg != null) bg = (bg || 0) + num(r.beg); } });
      const [y, mo] = m.split("-").map(Number), last = new Date(Date.UTC(y, mo, 0)).toISOString().slice(0, 10), prev = new Date(Date.UTC(y, mo - 1, 0)).toISOString().slice(0, 10);
      if (e != null && last >= from && last <= end && last <= TODAY) mends.push({ x: last, s: ordToStock(it, e), ev: 1 });
      if (bg != null && prev >= from && !mends.some((a) => a.x === prev)) mends.push({ x: prev, s: ordToStock(it, bg), ev: 1 });
    });
    const anchors = cnt.concat(mends).sort((a, b) => a.x.localeCompare(b.x) || (a.ev ? 1 : -1));
    // 기준점마다 '흐름에 더할 값(off)'을 구함: 센 값은 낮(반나절 사용), 월말 재고는 저녁. 발주일 앞뒤에 기준점이 다 있으면 두 off를 날짜 비율로 이음
    //  (12/2: 칠성사이다 MIS 10월 말 9 → 앞으로 11/16 ≈ 7.7, 11/19 센 8 → 거슬러 3.8 — 기준점끼리 어긋나면 그 차이를 사이 날들에 고르게 나눔)
    const offOf = (a) => (a.ev ? a.s - E[a.x] : a.s - (F[a.x] - 0.5 * use[a.x])), lbl = (a) => `${mmdd(a.x)} ${a.ev ? "월말 재고(MIS 수불현황)" : "센 값"} ${pf1(a.s / (it.box || 1))}`;
    const pa = anchors.filter((a) => a.x <= d).pop(), na = anchors.find((a) => a.x > d), c = pa || na;
    let off, why;
    if (pa && na) { const t = (Date.parse(d) - Date.parse(pa.x)) / Math.max(1, Date.parse(na.x) - Date.parse(pa.x)); off = offOf(pa) + (offOf(na) - offOf(pa)) * t;
      why = `${lbl(pa)} → ${lbl(na)} 사이: 입고·사용 흐름에 두 기준점을 날짜 비율로 맞춤`; }
    else if (c) { off = offOf(c);
      why = c.x <= d ? `${lbl(c)} + 입고 ${pf1(rcIn(c.x, d) / (it.box || 1))} − 사용 ${pf1((c.ev ? useIn(addDays(c.x, 1), d) : useIn(c.x, d) - 0.5 * use[c.x]) / (it.box || 1))}`
        : `${lbl(c)}에서 거슬러: − 그 사이 입고 ${pf1(rcIn(d, c.x) / (it.box || 1))} + 사용 ${pf1((c.ev ? useIn(d, addDays(c.x, 1)) : useIn(d, c.x) + 0.5 * use[c.x]) / (it.box || 1))}`; }
    else {
      if (!days.some((x) => rec[x] > 0)) return null; // 입고도 센 값도 없으면 근거 없음
      off = -Math.min(0, ...days.map((x) => E[x]));
      why = `한 번도 안 셈 → 입고(10/17~)·수불부 사용량으로, 가장 적었던 때를 0으로 본 최소 추정`;
    }
    const raw = Math.max(0, off + F[d]), rt = plainRate(it, d);
    const expTxt = expd.length && days.some((x) => x > lastRecv && x <= d && rec[x] > 0) ? ` · 입고 자료 전이라 발주로 셈: ${expd.join(", ")}` : "";
    return { v: raw / (it.box || 1), from: c ? c.x : null, s0: c ? c.s / (it.box || 1) : null, kind: c ? (c.ev ? "mend" : "count") : "min", why: why + (rt.m ? ` (사용량 = ${rt.m.slice(5)}월 수불부 비율)` : " (사용량 = 앱 수불 비율)") + expTxt,
      rc: c && c.x <= d ? rcIn(c.x, d) : 0, use: c && c.x <= d ? (c.ev ? useIn(addDays(c.x, 1), d) : useIn(c.x, d) - 0.5 * use[c.x]) : 0 };
  };
  // 재고 칸 상태: none 빈칸 · counted 센 값 · est 앱이 채운 예상 재고 (발주 계산엔 쓰되 채점·학습엔 안 씀)
  const cellState = (v) => (!v || v.s === "" || v.s == null || !isFinite(num(v.s)) ? "none" : v.est ? "est" : "counted");
  // 박스째로만 세는 품목(버터라이스 40·스파게티니 20·시즐링 25 등): 예상 재고(estStock)를 셈 단위로 반올림 (11/14부터 계산도 같이, 예전엔 칩만 내림)
  //  칩: 한 단위가 안 되면 반올림한 0 대신 계산값 그대로 (0으로 보이지 않게)
  //  itemCfg.countStep이 없으면 최근 5번(4번 이상) 센 값이 모두 40·25·20·10·5의 배수인지로 짐작 (40·40·40만 보면 40으로 잘못 봄) (2팀 G 백테스트: 해당 품목 적중 26%→47%)
  function countStepOf(it) {
    if (it.box) return 0;
    if (it.countStep) return it.countStep;
    const vals = Object.keys(db).filter((k) => /^input\.\d{4}-\d\d-\d\d$/.test(k) && k.slice(6) <= TODAY).sort().reverse()
      .map((k) => (db[k] || {})[it.key]).filter((v) => counted(v) && num(v.s) > 0).slice(0, 5).map((v) => num(v.s));
    if (vals.length < 4) return 0;
    return [40, 25, 20, 10, 5].find((st) => vals.every((x) => Math.abs(x / st - Math.round(x / st)) < 1e-9)) || 0;
  }
  // 작업 중 재고 (KM 10/28): 재고는 밀봉 팩·박스만 셈. 프랩에 쓴 것·라인에 셋팅한 것·해동 중인 건 안 셈
  //  그래서 예상 사용량은 0.5단위도 안 되는데 팩·박스째 확 줄면 버린 게 아니라 꺼내 둔 것으로 보고, 발주 계산 때 센 재고에 더함
  //  한 번 꺼낸 양(한 단위·프랩 레시피 한 번)까지만, 직전 재고가 3일 안일 때만. 고기(미트카운트)는 해동고까지 세므로 뺌
  //  (2팀 백테스트 10/28: 이렇게 줄어든 21번 중 13번은 다음 재고가 그대로 = 꺼내 둔 걸 쓰는 중)
  let wipMemo = new Map();
  function wipOf(it, v) {
    // 남은 밀봉 재고가 0이면 꺼내 둔 것도 곧 끝나니 발주가 필요함 → 안 더함. kg·g처럼 무게로 세는 품목은 팩째 줄지 않으니 뺌
    if (!counted(v) || !(num(v.s) > 0) || meatOn(it, TODAY) || /^(kg|g|l|ml|cc)$/i.test(it.pk.stock || "")) return null;
    return imGet(it, "wip|" + v.s, () => wipOf0(it, v));
  }
  function wipOf0(it, v) {
    let out = null;
    for (let k = 1; k <= 3; k++) {
      const x = addDays(TODAY, -k), r = (db["input." + x] || {})[it.key]; if (!counted(r)) continue;
      const step = it.box || Math.max(1, it.outStep || 0, countStepOf(it));
      const arr = arrBetween(it, x, meatOn(it, x), TODAY, false);
      const lx = logOn(it, x), lt = logOn(it, TODAY), left = leftOf(lx ? hourOf(lx.t) : 10, x), doneT = 1 - leftOf(lt ? hourOf(lt.t) : 10, TODAY);
      const gross = left * dayGross(x, true).v + sumGross(addDays(x, 1), TODAY, true).s + doneT * dayGross(TODAY, true).v;
      const weGross = (isWE(x) ? left * dayGross(x, true).v : 0) + weSum(addDays(x, 1), TODAY, true) + (isWE(TODAY) ? doneT * dayGross(TODAY, true).v : 0);
      const c = calc(it, { ...orderWindow(x), days: Math.max(0.5, k - 1 + left + doneT), gross, weGross, famGross: famSum(x, TODAY, true, left) + (famDay(TODAY) ? doneT * dayGross(TODAY, true).v : 0), cpGross: cpSum(x, TODAY, true, left) + (cpDay(TODAY) ? doneT * dayGross(TODAY, true).v : 0), cpCut: cpSum(x, TODAY, true, left, true) + (cpDay(TODAY) ? (CP_CUT[TODAY] || 0) * doneT * dayGross(TODAY, true).v : 0), fcVar: fcVar(x, TODAY, true, left) }, 0, 0);
      if (c.none) break;
      const ex = stockOf(it, r) + arr - c.use - stockOf(it, v);
      if (c.use < 0.5 * step && ex >= 0.6 * step) {
        const pr = cache && (prepRawOf(cache, it) > 0 || batchRawOf(cache, it) > 0);
        const cap = Math.max(step, cache ? prepRawOf(cache, it) : 0);
        const open = it.packN ? "팩 뜯어 " : it.box || step > 1 ? "박스 뜯어 " : "";
        out = { q: Math.min(ex, cap), why: pr ? "프랩에 씀" : it.thaw ? open + "해동 중" : open + "라인 셋팅" };
      }
      break;
    }
    return out;
  }
  // 발주 계산에 쓰는 재고 = 센 재고 + 작업 중 재고
  const availOf = (it, v) => stockOf(it, v) + ((wipOf(it, v) || {}).q || 0);
  // 사전발주 계산: 오늘부터 고른 날(P) 전까지 발주일에 아직 발주 기록이 없으면 그날 앱 추천량대로 넣는다고 보고 이어서 계산
  //  (토요일 사전발주를 수요일에 보면 목·금 발주분이 주말을 맡으니, 토요일 발주는 화요일 입고 뒤 몫만)
  let preMemo = new Map();
  function preCalc(it, v, P) {
    const mk = it.key + "|" + P; if (preMemo.has(mk)) return preMemo.get(mk);
    const plan = [], incP = (d) => incomingOf(it, d) + plan.reduce((a, p) => a + (p.d > d ? p.q : 0), 0);
    const now = new Date(), nowH = now.getHours() + now.getMinutes() / 60;
    for (let y = TODAY; y < P; y = addDays(y, 1)) {
      if (dow(y) === 0 || !isOrderDay(it, y)) continue;
      const ry = (db["input." + y] || {})[it.key];
      if (ry && num(ry.o) > 0) continue; // 넣은 발주는 입고로 이미 셈
      if (y === TODAY && nowH > ORDER_CUTOFF_H) continue; // 오늘 발주 마감 지남
      const ey = y === TODAY && counted(v) ? null : estStock(it, y, plan);
      if (ey && ey.unk) continue; // 입고를 모르는 예상 재고로 미리 발주량을 만들지 않음
      const sy = ey ? ey.v : counted(v) ? availOf(it, v) : NaN;
      if (!isFinite(sy)) continue;
      const ry2 = calc(it, orderWindowFor(it, y), sy, incP(y));
      if (!ry2.none && ry2.packs > 0) plan.push({ d: deliveryOf(it, y), q: ordToStock(it, ry2.orderQty), y });
    }
    const e = P === TODAY && counted(v) ? null : estStock(it, P, plan), sv = e && e.unk ? NaN : e ? e.v : counted(v) ? availOf(it, v) : NaN;
    const w = orderWindowFor(it, P), inc = incP(P);
    const r = isFinite(sv) && w.canOrder ? calc(it, w, sv, inc) : null;
    // 보여줄 예상 재고: 이번 발주가 들어오는 날 아침(이번 발주분 빼고). 필요량 = 그날부터 쓸 양 − 이 값
    const own = (db["input." + P] || {})[it.key], ownQ = own && num(own.o) > 0 && deliveryOf(it, P) === w.deliv ? ordToStock(it, num(own.o)) : 0;
    const eD = estStock(it, w.deliv, plan), sD = eD && !eD.unk ? Math.max(0, eD.v - ownQ) : NaN;
    const out = { e, sv, sD, w, inc, r: r && !r.none ? r : null, plan };
    preMemo.set(mk, out); return out;
  }
  // 사전발주: 고른 날이 앞날이면 오늘 센 품목도 그날까지 예상, 오늘이면 안 센 품목만 예상
  /* 12/6 화면 읽기: 카드 140개마다 알림 칸을 두면 시끄러움 → 하나만, 고친 카드의 결과만 읽음 */
  let sayT = 0; const sayNeed = (name, box) => { const msg = box ? `${name} ${box.innerText.replace(/\s+/g, " ").trim()}` : ""; clearTimeout(sayT); sayT = setTimeout(() => { let r = document.getElementById("needLive"); if (!r) { r = document.createElement("div"); r.id = "needLive"; r.className = "sr-only"; r.setAttribute("aria-live", "polite"); document.body.append(r); } r.textContent = msg; }, 700); }; /* 글은 친 순간 잡아 둠 — Enter로 목록이 다시 그려져도 읽힘 */ /* 치는 동안은 기다렸다가 마지막 결과만 */
  let estSeq = 0;
  const estFor = (it, v) => (!preMode ? null : pDay() === TODAY && counted(v) ? null : estStock(it, pDay()));
  // ===== 수량 확인필요 (12/14 KM "발주 넣으면 발주완료 뜨잖아. 너무 많이 넣거나 이상한 부분 있으면 발주완료 아래 '수량 확인필요' 빨간 카드, 그 품목은 제일 상단에") =====
  //  기준은 시트 발주 기록(10/19~12/14, 1,439건)으로 맞춤 — 하루 평균 0.7개, 추천을 기록한 11/12 뒤로는 하루 0~4개 (자숙피바지락 59·스파게티니 108·감말랭이 11 같은 것이 걸림)
  //  ① 묶음 단위 품목(이름의 'N개 단위')인데 N의 배수가 아님
  //  ② 지난 8번 발주(3번 이상 있을 때)의 최대보다 1.5배 이상 · 가운데 값의 2배 이상 · 최대보다 2단위 이상 많고, 앱 추천의 1.5배 이상
  //  ③ 발주 기록이 3번 안 되면: 앱 추천의 3배 이상이고 4단위 이상 많음
  //  [맞아요]를 누르면 그 수량은 다시 안 띄움(input.날짜.품목.qok = 그 수량). 수량을 바꾸면 다시 봄. 사전발주 화면은 안 봄
  const ordHist = (k) => {
    if (!ordHistMemo || ordHistMemo.day !== TODAY) { const m = new Map(); Object.keys(db).filter((x) => /^input\.\d{4}-\d\d-\d\d$/.test(x) && x.slice(6) < TODAY).sort().forEach((x) => Object.entries(db[x] || {}).forEach(([n, r]) => { const o = num((r || {}).o); if (o > 0) { if (!m.has(n)) m.set(n, []); m.get(n).push(o); } })); ordHistMemo = { day: TODAY, m }; }
    return ordHistMemo.m.get(k) || [];
  };
  const recNow = (it, v) => { if (plainNow(it)) return null; const e = estFor(it, v), s = e ? e.v : availOf(it, v); if (!isFinite(s)) return null; const r = calc(it, orderWindowFor(it, TODAY), s, incNow(it)); return r.none ? null : r.orderQty; };
  const qtyChk = (it, v, rec) => {
    const q = num((v || {}).o); if (preMode || !(q > 0) || num(v.qok) === q) return null;
    const ou = it.pk.order || it.pk.stock || "", m = it.pk.mult || 1, f = (x) => Math.round(x * 10) / 10;
    if (m > 1 && it.pk.sameUnit !== false && Math.abs(q / m - Math.round(q / m)) > 1e-9) return { k: "unit", why: `${m}${ou} 단위` };
    const h = ordHist(it.key).slice(-8);
    if (h.length >= 3) {
      const mx = Math.max(...h), s = [...h].sort((a, b) => a - b), md = s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
      return q >= 1.5 * mx && q >= 2 * md && q - mx >= 2 && (rec == null || q >= 1.5 * rec) ? { k: "many", why: `지난 최대 ${f(mx)}${ou}`, n: h.length } : null;
    }
    return rec > 0 && q >= 3 * rec && q - rec >= 4 ? { k: "rec", why: `추천의 ${f(q / rec)}배` } : null;
  };
  const qchkOf = (it, v) => imGet(it, "qchk|" + rowSig(v), () => qtyChk(it, v, recNow(it, v)));
  const PIN_CHK = -2; // 수량 확인필요 = 맨 위
  // 맨 위 "발주 필요" 칸 순서: −2 수량 확인필요 → 0 발주필요 → 1 부족·여유(한 묶음) → 3 발주완료(맨 아래), -1 = 위로 안 올림
  const pinRank = (it, win, v) => imGet(it, "pin|" + (preMode ? "P" + pDay() : "") + "|" + rowSig(v), () => pinRank0(it, v)); // 12/3: 품목·입력 값마다 한 번
  const pinRank0 = (it, v) => {
    if (preMode) {
      const pc = preCalc(it, v, pDay()); return pc.r && pc.r.packs > 0 ? 0 : -1;
    }
    // 오늘 발주 넣은 품목은 칸 아래로: 앱 추천보다 덜 넣은 것(2) → 다 넣은 것(3) 순 (11/12 KM: 섞여 있었음). 수량 확인필요는 맨 위(12/14)
    if (v && num(v.o) > 0) {
      if (qchkOf(it, v)) return PIN_CHK;
      const w0 = orderWindowFor(it, TODAY), e = estFor(it, v), s0 = e ? e.v : availOf(it, v);
      if (!isFinite(s0)) return 3;
      const r0 = calc(it, w0, s0, incNow(it));
      return !r0.none && r0.packs > 0 && r0.orderQty - num(v.o) > 1e-9 ? 2 : 3;
    }
    // 센 값이 없어도 예상 재고(est)로 채운 칸이면 그 값으로 발주 필요를 가름 (11/13 KM: 예상 재고 채운 뒤 발주 필요순이 안 먹힘)
    if (cellState(v) === "none") return -1;
    const w = orderWindowFor(it, TODAY); if (!w.canOrder) return -1; // 오늘이 그 업체 발주일이 아니면 위로 안 올림
    const s = availOf(it, v), inc = incNow(it), r = calc(it, w, s, inc);
    if (r.none) return -1;
    return { buy: 0 }[tierOf(r, s + inc)] ?? -1; // 발주필요만 위로
  };
  /* 충분 아래 작은 글씨: 필요량을 채우고 남는 양(내림, 10 이상은 정수). 0.1 도 안 남으면 '딱 맞음' */
  const extraTxt = (x, u) => { const q = x >= 10 ? Math.floor(x + 1e-6) : Math.floor(x * 10 + 1e-6) / 10; return q > 0 ? `+${q}${esc(u)} 여유` : "딱 맞음"; };
  function rowEl(it, win, inp) {
    win = orderWindowFor(it, TODAY); // 업체별 발주 요일이 있으면 그 기준 기간
    const vc = vcfg(it), offDay = !win.canOrder;
    const d = document.createElement("div");
    d.className = "cell"; d.dataset.key = it.key;
    const v = { s: "", o: "", ...(inp[it.key] || {}) };
    const unit = it.pk.stock || "재고단위", ou = it.pk.order || unit;
    const inc = incNow(it);
    // 필요량 칸 상태 (한 곳에서 판단, 그리기는 아래 draw): none 계산 못 함 · idle 재고 안 넣음(이번 기간 필요량만) · unknown 재고는 있는데 계산 못 함 ·
    //  done 발주 넣음 · low 앱 예상보다 적게 넣음 · enough 발주 안 해도 됨 · offday 오늘은 그 업체 발주일 아님 · buy 발주필요   (카드 data-need에도 적음 — 시험·에이전트가 읽음)
    const needOf = () => {
      if (plainNow(it)) return num(v.o) > 0 ? { st: "done" } : { st: "none" }; // FOH 재고·발주만: 필요량 계산 없음
      const est = estFor(it, v), s = est ? est.v : availOf(it, v);
      if (!isFinite(s) && num(v.o) > 0) return { st: "done" };
      if (!isFinite(s)) { const r = calc(it, win, 0, 0); return r.none ? { st: "none" } : { st: "idle", r }; }
      const r = calc(it, win, s, inc);
      if (r.none) return { st: "unknown" };
      if (num(v.o) > 0) { const lack = r.packs > 0 ? r.orderQty - num(v.o) : 0; return lack > 1e-9 ? { st: "low", lack } : { st: "done" }; } // 앱 예상보다 적게 넣으면 표시 (11/12 KM)
      if (!r.packs) return { st: "enough", x: -r.short0 }; // 필요(사용+안전재고) − 재고 − 입고예정이 0 이하
      return { st: offDay ? "offday" : "buy", r };
    };
    const draw = () => {
      const n = needOf(), r = n.r; d.dataset.need = n.st;
      // 묶음 단위 발주(10개단위 등)는 필요량도 그 단위로 반올림
      const m = it.pk.mult || 1, rm = (v) => (it.useStep && v > 0 ? Math.ceil(v / m - 1e-9) * m : m > 1 && v > 0 ? Math.max(m, Math.round(v / m) * m) : it.box ? (it.packN ? +(Math.ceil(v / it.box - 0.05) * it.box).toFixed(2) : Math.ceil(v - 0.05)) : r1(v)); // 한 번에 쓰는 품목은 발주 단위로 올림 (11/16 KM "발주는 1통 단위")
      // 몇 포션인지 (itemCfg.portionG): 보이는 필요량 × 1단위 g ÷ 1포션 g
      const por = (q) => (it.portionG && it.pk.g && q > 0 ? `<em class="por">${Math.ceil(q * it.pk.g / it.portionG - 1e-9)}${esc(it.portionLabel)}</em>` : "");
      switch (n.st) {
        case "none": return '<span class="need none"><b aria-hidden="true">–</b><span class="sr-only">필요량 계산 안 됨</span></span>';
        case "idle": return it.packN ? `<span class="need none need-idle"><b>${Math.max(0, Math.ceil(r.need / it.box - 0.05))}<small>${esc(it.boxLabel)}</small></b><span>필요량</span></span>` /* 11/19 KM "치아바타 폭발": 팩으로 세는 품목은 필요량도 팩으로 (0.333333 BOX → 2PK) */ : `<span class="need none need-idle">${por(+rm(r.need))}<b>${rm(r.need)}<small>${esc(unit)}</small></b><span>필요량</span></span>`;
        case "unknown": return '<span class="need none"><b>?</b></span>';
        case "low": return `<span class="need done low"><span class="lack">${r1(n.lack)}${esc(ou)} 부족</span><b>${CK}발주완료</b></span>`; /* 12/6 부족이 먼저(화면·읽기 순서 같게) */
        case "done": return `<span class="need done"><b>${CK}발주완료</b></span>`; /* 12/6 'N EA 발주'는 왼쪽 발주 칸과 같은 말이라 뺌 */
        case "enough": { const f = it.packN ? it.box : it.sBox || 1; return `<span class="need enough"><b>충분</b><span>${extraTxt(n.x / f, it.packN ? it.boxLabel : it.sBox ? "BOX" : unit)}</span></span>`; } /* 12/31 KM "충분이 얼마나 충분인지 작게": 재고 + 입고예정 − 필요량(사용 + 안전재고) */
        case "offday": return `<span class="need none need-idle"><b>${r.orderQty}<small>${esc(it.pk.order || unit)}</small></b><span>${DOW[dow(win.orderDay)]}요일 발주</span></span>`;
        default: return `<button type="button" class="need buy" data-q="${r.orderQty}">${por(ordToStock(it, r.orderQty))}<b>${r.orderQty}<small>${esc(it.pk.order || unit)}</small></b><span>발주필요${v.est ? '<span class="sr-only"> · 예상 재고 기준</span>' : ""}<span class="sr-only"> · 누르면 발주칸에 넣음</span></span></button>`; /* 12/7 KM "O": 누르면 발주칸에 그 수량 */ /* 12/6 점선 칸의 뜻을 화면 읽기에도 */
      }
    };
    const c0 = calc(it, win, 0, 0);
    // 작업 중 재고 (꺼내 둔 팩·박스): 발주 계산에 더한 만큼 회색 글씨로
    const wipTxt = () => { const w = wipOf(it, v); return w ? `${w.why} +${r1(w.q / (it.box || 1))}${it.box ? it.boxLabel : esc(unit)}` : ""; };
    // 입고 전 부족 안내 (11/11): 이번 발주분은 입고일(해동 품목은 다음 날)부터 쓸 수 있어, 그 전에 모자랄 양은 발주해도 못 메움 → 발주량은 입고 뒤 쓸 양까지만. 잘랐을 때만 한 줄로 알림
    const cutTxt = () => {
      if (preMode || offDay || !win.post || num(v.o) > 0) return "";
      const e1 = estFor(it, v), s1 = e1 ? e1.v : availOf(it, v); if (!isFinite(s1)) return "";
      const r = calc(it, win, s1, inc); if (r.none || !(r.cut > 0.05)) return "";
      // 올림·묶음 때문에 발주량이 실제로 안 줄었으면 안 보임
      const m0 = it.pk.mult || 1, p0 = r.short0 <= 0 ? 0 : m0 > 1 ? Math.max(Math.round(r.short0 / m0), Math.ceil((r.use - s1 - inc) / m0 - 1e-9), 0) : Math.ceil(r.short0 - 1e-9);
      if (p0 <= r.packs) return "";
      // 요일은 입고일 (해동 품목은 다음 날부터 씀)
      const day = DOW[dow(win.deliv)] + (it.thaw ? "요일 입고분은 다음 날부터 써서," : ""), q = (x) => `${r1(x / (it.box || 1))}${it.box ? it.boxLabel : unit}`;
      return r.preShort > 0.05 ? `${day} 입고 전 ${q(r.preShort)} 모자랄 수 있음(발주로 못 메움)` : `${day} 입고 뒤 쓸 양만 발주`;
    };
    let tag = "";
    if (plainNow(it)) tag = plainDays(it) ? `<span class="chip new" title="${PLAIN_N}일 세면 필요량을 계산해요">세는 중 ${plainDays(it)}/${PLAIN_N}</span>` : "";
    else if (c0.none) tag = '<span class="chip new">데이터 없음</span>';
    else if (c0.useA == null && c0.useB == null) tag = '<span class="chip new">재고로 학습</span>';
    else if (it.isNew) tag = '<span class="chip new">신규 품목</span>';
    else if (c0.spread != null) tag = c0.spread < 0.1 ? '<span class="chip ok">일치</span>' : `<span class="chip diff" title="A·B를 분산의 역수로 한 값에 맞췄습니다">${c0.spread > 0.5 ? "불일치" : "보정"} ${Math.round(c0.spread * 100)}%</span>`;
    // 예상 범위: 그 품목 단위로 ±0.4PK, ±1.1EA처럼 소수 첫째 자리 (g·ml은 정수). 일치·보정반영 칩 오른쪽에 작게
    const rng = !c0.none && c0.sdB > 0 ? `<span class="rng">±${/^(g|ml|cc)$/i.test(unit) ? Math.max(1, Math.round(c0.sdB)) : Math.max(0.1, Math.round(c0.sdB * 10) / 10).toFixed(1)}${esc(unit)}</span>` : "";
    // 품목 오차 칩: 이미 쌓인 재고 채점(scoreF)의 최근 평균. 새 입력 없음. 양수 오차 = 예상이 실제보다 많음(남음), 음수 = 적음(모자람)
    const errTag = (() => {
      const a = (it.scoreF || []).slice(-6); if (a.length < 3) return "";
      const mape = a.reduce((s, e) => s + Math.abs(e), 0) / a.length, bias = a.reduce((s, e) => s + e, 0) / a.length, pct = Math.round(mape * 100);
      const dir = bias <= -0.08 ? " · 모자람" : bias >= 0.08 ? " · 남음" : "";
      const tip = `최근 ${a.length}번 사용량 오차 평균 ${pct}%. ${bias > 0.02 ? "예상이 실제보다 많음" : bias < -0.02 ? "예상이 실제보다 적음" : "방향은 비슷"}`;
      return `<span class="chip err" title="${esc(tip)}">오차 ${pct}%${dir}</span>`;
    })();
    const tagShow = c0.spread != null && !c0.none && !(c0.useA == null && c0.useB == null) && !it.isNew ? "" : tag; /* 데이터 없음·재고로 학습·신규 품목 칩만 남김 */
    const rk86 = preMode ? null : risk1(it, v), tag86 = rk86 ? `<span class="chip diff">${rk86.est ? "예상 " : ""}${esc(rk86.when)} 부족</span>` : "";
    // 7일마다 세는 품목 (weeklyState): 셀 날 "7일 세기" · 접어 둔 칸 "다음 MM.DD". 모자랄 수 있어 띄운 품목은 칩 없이 예전처럼
    //  (예상 −1단위로 보니 하루 20개 넘게 그렇게 떠서, "확인필요"를 다 붙이면 칩이 소용없어짐)
    const ws = weeklyState(it, inp[it.key]), wkTag = !ws ? "" : ws.fold ? `<span class="chip wk">다음 ${mmdd(ws.next)}</span>` : ws.why === "due" ? `<span class="chip wk">7일 세기</span>` : "";
    // 품절 기록 (11/15 KM "2주안 기획들 실행해", 3번): 86 위험·검색한 품목·0을 센 품목·이미 기록한 품목에만 [품절 기록] → soldout.날짜 = {품목: "18:12"}.
    //  다시 누르면 지움. 품절 횟수를 재야 86 알림 효과("품절 −50%")를 볼 수 있음. 계산에는 아직 안 씀
    const soldMap = () => db["soldout." + TODAY] || {}, showSold = !preMode && (!!soldMap()[it.key] || !!rk86 || !!($("q") && $("q").value.trim()) || (counted(v) && num(v.s) === 0));
    const top = `<div class="c-top"><h2 class="c-name" style="--nmw:${Math.max(...cardName(it).split(/\s+/).map((w) => w.length))}" data-full="${esc(it.disp || it.name)}" data-short="${esc(cardName(it))}">${cardName(it) !== (it.disp || it.name) ? `<button type="button" class="nmbtn" aria-expanded="false">${esc(cardName(it))}</button>` : `<span class="nmt">${esc(cardName(it))}</span>`}${it.star ? `<span class="star" title="${esc(it.star)}" aria-label="${esc(it.star)}">★</span>` : ""}${it.nw ? `<span class="nwtag" title="MIS 주문등록에만 있던 품목 (11/20 추가)">NEW</span>` : ""}${it.chg ? `<span class="nwtag chgtag" title="${esc(it.chg)}">변경</span>` : ""}${vcfg(it).days ? `<span class="odtag" title="${esc(it.vendor || "")} 발주 요일">${vcfg(it).days.map((x) => DOW[x]).join("·")} 발주</span>` : ""}</h2>${tag86 || wkTag || tagShow ? `<span class="c-tags">${tag86}${wkTag}${tagShow}</span>` : ""}</div>`; /* 12/2 KM "예상재고 쪽에 보정·오차 등 글씨 안 보이게": 일치·보정·불일치 칩, 오차 % 칩, ± 범위는 카드에서 뺌(계산·리포트엔 그대로) */
    // 사전발주 ON: 예상 재고와 사전발주 필요량 두 칸만
    if (preMode) {
      const d0 = pDay(), pc = preCalc(it, v, d0), w0 = pc.w, inc0 = incomingOf(it, d0); // 입고예정은 실제로 넣은 발주만
      const e = pc.e, sv = pc.sv, r = c0.none ? null : pc.r, gap = !!(e && e.unk);
      const sShow = gap ? "입고 확인" : isFinite(pc.sD) ? r1(pc.sD / (it.box || it.sBox || 1)) + `<small>${esc(sUnitOf(it, unit))}</small>` : "–"; /* 12/6 단위는 숫자 옆 작게 */
      const q = r && !r.none ? r.orderQty : null;
      const z = !q && !gap && !inc0 && w0.canOrder; /* 12/6 사전발주 0 카드는 한 줄 글(152장 중 144장 — 할 일 카드가 묻히지 않게, 읽기 전용임이 보이게) */
      d.innerHTML = top + `<div class="c-bot pre${z ? " z" : ""}"><span class="c-meta"><span>${esc(it.vendor || "업체 미지정")}</span>${gap ? `<span class="boxnote">입고 확인 필요</span>` : e && e.old ? `<span class="boxnote">${e.gap}일 전 센 값 기준</span>` : ""}${inc0 ? incHtml(it, d0, unit) : ""}${!w0.canOrder ? `<span class="boxnote">${DOW[dow(d0)]}요일 발주 없음</span>` : ""}</span>` +
        `<span class="fld ro${e ? " est" : ""}"><span>${DOW[dow(w0.deliv)]} 예상 재고</span><b>${sShow}</b></span>` +
        `<span class="need prebox${q ? " has" : ""}"><b>${q == null ? "–" : q}${q ? `<small>${esc(ou)}</small>` : ""}</b><span>사전발주 필요량</span></span></div>`;
      return d;
    }
    // 예상 재고: 마지막으로 센 재고(14일 안 · 8일부터는 '· N일 전 셈'을 같이 보임) + 그 뒤 입고 − 오늘 아침까지 쓸 양. 재고칸은 비워 두고 재고칸 위 작은 상자에
    const l0 = logOn(it, TODAY), e0 = estStock(it, TODAY, null, l0 ? isMeat(l0.t, it) : it.thaw > 0 && new Date().getHours() < MEAT_H), estGap = !!(e0 && e0.unk);
    const balGap = !!(e0 && e0.ident === false);
    const unitGap = !!(c0.flags && c0.flags.includes("단위"));
    const pe = !e0 && plainNow(it) && isOrderDay(it, TODAY) && vcfg(it).days ? plainEst(it, TODAY) : null; // 11/30 KM "FOH 롯데칠성·주류도 BOH처럼 예상 재고만 위에 작게"(발주일)
    const estTxt = pe ? `예상 ${r1(pe.v)}${it.box ? it.boxLabel : esc(unit)}` : !e0 ? "" : estGap ? "확인" : e0.old && counted(v) ? "" : (() => { const st = countStepOf(it), et = it.sBox ? r1(e0.v / it.sBox) : st && e0.v >= st ? e0.v : r1((st ? e0.raw : e0.v) / (it.box || 1)); return `예상 ${et}${esc(sUnitOf(it, unit))}${e0.old ? ` · ${e0.gap}일 전 셈` : ""}`; })(); /* 12/31: 센 지 8일 넘은 값은 며칠 전에 셌는지 같이 */
    const estOld = !!(e0 && e0.old && !estGap); /* 오늘 센 품목에는 오래된 예상을 안 보임(센 값 옆에 8일 전 기준 숫자가 뜨면 헷갈림) */
    const yv = (db["input." + addDays(TODAY, -1)] || {})[it.key], sameBtn = v.s === "" && counted(yv) ? `<button type="button" class="samebtn" data-s="${esc(sShowOf(it, yv.s))}"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>어제와 같음 <b>${esc(sShowOf(it, yv.s))}</b></button>` : "";
    // FOH 카드: 이름 아래 한 줄 "지난번 11.16(월) 2BOX · 4주 5번" (11/19 KM "FOH 지난번 줄정렬해서 ㅇㅋ(요일도)") — MIS 주문현황 기준
    /* 12/14 KM "발주완료 아래 수량 확인필요 빨간 카드": 이유 한 줄 + [맞아요](이 수량이 맞으면 다시 안 띄움) */
    /* 12/14 KM "작게 · 세로 길이 너무 길어 · 반에 반": 한 줄(수량 확인필요)만. 칸을 누르면 "맞나요?" → [확인]이면 그 수량은 다시 안 띄움, [취소]면 발주 칸으로 */
    const qcWhy = (c) => (c.k === "many" ? `지난 ${c.n}번 발주 중 최대 ${c.why.replace(/^지난 최대 /, "")}의 1.5배 넘음` : c.k === "unit" ? `묶음 ${c.why}의 배수가 아님` : `앱 ${c.why} 넣음`);
    const qcHtml = () => { const c = qchkOf(it, v); if (!c) return ""; d.dataset.qchk = c.k; return `<button type="button" class="qchk" data-q="${esc(String(num(v.o)))}" title="${esc(qcWhy(c))}" aria-label="${esc(cardName(it))} 발주 ${esc(String(num(v.o)))}${esc(ou)} 수량 확인필요: ${esc(qcWhy(c))}. 누르면 맞는지 확인">수량 확인필요</button>`; }; /* 12/14 KM "반에 반 사이즈": 한 줄만, 이유는 누르면 나오는 확인 창·title 에 */
    const lastLine = (() => { const h = fohLast(it); return h ? `<div class="c-last"><span>지난번</span><b>${mmdd(h.d)}(${DOW[dow(h.d)]})</b><b>${r1(h.q)}${esc(ou)}</b><span>4주 ${h.n4}번</span></div>` : ""; })();
    d.innerHTML = top + lastLine +
      `<div class="c-bot">` + /* 12/6 왼쪽 글(c-meta)은 DOM 맨 끝: 탭 순서 = 재고 → 발주 → 품절 기록·[맞아요] (390 아래 화면 순서와 같게), 자리는 CSS grid 로 */
      // 재고칸 + 그 위 예상 재고 상자 (11/15 KM "예상 재고는 원래 위치에서 진하게") + 그 아래 작은 [어제와 같음 N] (11/19 KM "카드 재고칸 아래로 작게": 오늘 안 셌고 어제 센 값이 있을 때만, 누르면 그 값이 들어가 저장)
      (() => { const sq = ++estSeq, estId = "es" + sq, efId = "ef" + sq; return `<div class="stk">${v.est ? `<span class="estfilled" id="${efId}">예상으로 채움</span>` : ""}${estTxt ? `<span class="estchip${estGap ? " gap" : ""}${estOld ? " old" : ""}" id="${estId}" title="${estGap ? "이 구간 발주·입고 기록을 몰라 숫자를 두지 않아요" : pe ? esc(pe.why) : estOld ? `${mmdd(e0.from)}에 센 값에서 그 뒤 입고와 판매량으로 이어 온 값 · 세면 정확해져요` : ""}">${estTxt}</span>` : ""}<label class="fld"><span${it.sBox ? ' class="sbox"' : ""}>재고 ${esc(sUnitOf(it, unit))}</span><input type="number" inputmode="decimal" step="any" min="0" enterkeyhint="next" placeholder="–" value="${esc(sShowOf(it, v.s))}"${v.est ? ' class="isest" title="예상 재고로 채운 값 (센 값을 넣으면 검정)"' : ""} aria-label="${esc(it.name)} 재고(${esc(sUnitOf(it, unit))})"${estTxt || v.est ? ` aria-describedby="${[v.est ? efId : "", estTxt && !v.est ? estId : "", "nb" + estSeq].filter(Boolean).join(" ")}"` : ` aria-describedby="nb${estSeq}"`}></label>${sameBtn}</div>`; })() +
      `<label class="fld fld-ord"><span>발주 ${esc(ou)}${v.mis ? ' <em class="mis-tag" title="MIS에서 직접 넣은 값을 따라옴 (11/28)">MIS</em>' : ""}</span><input type="number" inputmode="decimal" step="any" min="0" enterkeyhint="next" placeholder="–" value="${esc(v.o)}" aria-label="${esc(it.name)} 발주수량(${esc(ou)})" aria-describedby="nb${estSeq}"></label>` +
      `<span class="needbox" id="nb${estSeq}">${draw()}</span>${qcHtml()}<span class="c-meta"><span>${esc(it.vendor || "업체 미지정")}</span>${estGap ? `<span class="boxnote">입고 확인 필요</span>` : ""}${balGap ? `<span class="boxnote" title="시작재고+입고−사용−로스가 기말−미충족과 맞지 않습니다">수지</span>` : ""}${unitGap ? `<span class="boxnote" title="묶음 올림이 리드타임 사용량과 안전재고를 못 덮습니다">단위</span>` : ""}${it.packN ? `<span class="boxnote info">재고는 ${it.boxLabel === "PK" ? "팩" : esc(it.boxLabel)}으로<br>1${it.boxLabel === "PK" ? "박스" : esc(it.pk.order || unit)} = ${it.packN}${it.boxLabel === "PK" ? "팩" : esc(it.boxLabel)}</span>` : it.box || it.sBox ? `<span class="boxnote info">재고는 박스로<br>1박스 = ${it.box || it.sBox}${esc(unit === "PK" ? "팩" : unit)}</span>` : ""}${incHtml(it, TODAY, unit)}${c0 && !c0.none && c0.famAdd >= 0.05 ? `<span class="famnote" title="가족 행사일 웰컴 만다린 샐러드 몫">가족 행사 +${r1(c0.famAdd)}${esc(unit)}</span>` : ""}<span class="incnote wipnote"${wipTxt() ? "" : " hidden"}>${wipTxt()}</span><span class="boxnote cutnote"${cutTxt() ? "" : " hidden"}>${esc(cutTxt())}</span>${vc.days && vc.note ? `<span class="boxnote info">${esc(vc.note)}</span>` : ""}${it.thaw ? `<span class="boxnote thawnote">해동 ${it.thaw}일</span>` : ""}${it.useK !== 1 ? `<span class="boxnote info" title="최근 실제 사용량에 맞춰 예상 사용량을 이만큼 고쳐 씀">반영 ${it.useK > 1 ? "+" : ""}${Math.round((it.useK - 1) * 100)}%</span>` : ""}${showSold ? '<button type="button" class="soldbtn" aria-pressed="false">품절 기록</button>' : ""}</span></div>`;
    const [si, ii] = d.querySelectorAll("input");
    { /* 12/6 화면 읽기 이름 = 화면에 보이는 짧은 이름 + 칸 이름표('등심270g 재고 EA'). aria-label(전체 이름)은 시험·검색용으로 둠 */ const q = estSeq, nm = d.querySelector(".c-name .nmbtn, .c-name .nmt"), /* 12/6 이름 글자만(NEW·발주 요일 꼬리표는 칸 이름에 안 넣음) */ [l1, l2] = [si, ii].map((x) => x && x.parentElement.firstElementChild); if (nm && l1 && l2) { nm.id = "nm" + q; l1.id = "l1" + q; l2.id = "l2" + q; si.setAttribute("aria-labelledby", `nm${q} l1${q}`); ii.setAttribute("aria-labelledby", `nm${q} l2${q}`); } }
    d.addEventListener("click", (e) => { const nb = e.target.closest && e.target.closest(".need.buy[data-q]"); if (!nb || !d.contains(nb)) return; /* 12/7 KM "O": 발주필요 칸을 누르면 발주칸에 그 수량 → 저장(발주완료로 바뀜) */
      ii.value = nb.dataset.q; ii.dispatchEvent(new Event("input", { bubbles: true })); ii.dispatchEvent(new Event("change", { bubbles: true })); if (!e.detail) ii.focus(); });
    d.querySelector(".qchk")?.addEventListener("click", () => { /* 12/14: 맞으면 그 수량은 다시 안 띄우고 발주완료 자리로, 아니면 발주 칸으로 */
      const c = qchkOf(it, v); if (!c) return;
      if (!confirm(`${cardName(it)} 발주 ${num(v.o)}${ou}\n${qcWhy(c)}\n\n이 수량이 맞나요?\n맞으면 [확인], 고치려면 [취소]`)) { setTimeout(() => { ii.focus(); ii.select(); }, 0); return; }
      const all = { ...todayInput() }, q = num(v.o), rec = { ...(all[it.key] || {}), qok: q }; all[it.key] = rec; v.qok = q; inp[it.key] = rec;
      setKey("input." + TODAY, all); toast(`${cardName(it)} ${q}${ou} 확인함`); orderFocus = null; renderList();
    });
    const sb = d.querySelector(".soldbtn");
    if (sb) {
      const paint = () => { const t = soldMap()[it.key]; sb.classList.toggle("on", !!t); sb.setAttribute("aria-pressed", String(!!t)); sb.textContent = t ? `품절 ${t} · 취소` : "품절 기록"; };
      paint();
      sb.addEventListener("click", () => {
        const m = { ...soldMap() };
        if (m[it.key]) delete m[it.key]; else { const n = new Date(); m[it.key] = `${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}`; }
        setKey("soldout." + TODAY, m); paint();
        toast(m[it.key] ? `${it.name} 품절 ${m[it.key]} 기록` : `${it.name} 품절 기록 지움`);
      });
    }
    let sTxt = si.value.trim(); /* 화면 글자가 바뀐 때만 저장값을 다시 읽음 (발주만 고쳤을 때 박스 반올림으로 재고가 바뀌지 않게) */
    const live = () => { if (it.sBox) { const t = si.value.trim(); if (t !== sTxt) { sTxt = t; v.s = sReadOf(it, t); } } else v.s = si.value.trim(); if (v.mis && ii.value.trim() !== String(v.o ?? "")) { v.mis = 0; const t = d.querySelector(".mis-tag"); if (t) t.remove(); } v.o = ii.value.trim(); { const qc = d.querySelector(".qchk"); if (qc) qc.hidden = String(num(v.o)) !== qc.dataset.q; } swapNeed(d.querySelector(".needbox"), draw()); sayNeed(cardName(it), d.querySelector(".needbox")); const wn = d.querySelector(".wipnote"); if (wn) { const t = wipTxt(); wn.textContent = t; wn.hidden = !t; } const cn = d.querySelector(".cutnote"); if (cn) { const t = cutTxt(); cn.textContent = t; cn.hidden = !t; } const e1 = estFor(it, v); si.parentElement.classList.toggle("est", !!e1); si.parentElement.firstElementChild.textContent = (e1 ? "예상 " : "재고 ") + sUnitOf(it, unit); }; /* 12/6 단위는 칸 이름표에 (메타의 단위 한 줄 뺌) */
    si.addEventListener("input", () => { si._typed = 1; if (v.est) { delete v.est; si.classList.remove("isest"); si.removeAttribute("title"); const ef = d.querySelector(".estfilled"); if (ef) { const ec = d.querySelector(".estchip"); si.setAttribute("aria-describedby", [ec && ec.id, ...(si.getAttribute("aria-describedby") || "").split(" ").filter((x) => x && x !== ef.id && (!ec || x !== ec.id))].filter(Boolean).join(" ")); ef.remove(); } /* 다시 보이는 예상 줄을 설명으로 되돌림 */ } }); /* 12/6 예상으로 채운 칸에 센 값을 넣으면 바로 검정 (같은 숫자를 넣어도 센 값) */
    si.addEventListener("input", live); ii.addEventListener("input", live);
    si.addEventListener("input", () => { const sb = d.querySelector(".samebtn"); if (sb) sb.hidden = si.value.trim() !== ""; });
    d.querySelector(".samebtn")?.addEventListener("click", (e) => { si.value = e.currentTarget.dataset.s; si.dispatchEvent(new Event("input", { bubbles: true })); si.dispatchEvent(new Event("change", { bubbles: true })); });
    // 엔터(다음): 다음 품목 재고. 입력하면 목록이 다시 그려지므로 갈 곳을 기억해 두고 그린 뒤 포커스
    const jump = (to) => {
      orderFocus = to;
      const el = to && document.querySelector(`#v-main .cell[data-key="${CSS.escape(to.key)}"]`);
      if (el) el.querySelectorAll("input")[to.f].focus(); else document.activeElement.blur();
      // 다시 그리기가 없으면 기억한 칸을 지움 (남아 있으면 나중에 엉뚱한 칸으로 포커스가 감)
      setTimeout(() => { orderFocus = null; }, 50);
      if (el) el.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" });
    };
    // 재고·발주 어디서든 엔터 → 다음 품목 재고칸 (발주는 직접 눌러서 입력)
    [si, ii].forEach((el) => el.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      const rows = [...document.querySelectorAll("#orderList .cell[data-key]")], nx = rows[rows.indexOf(d) + 1];
      jump(nx ? { key: nx.dataset.key, f: 0 } : null);
    }));
    /* 12/6 급변 경고: 빨간 테두리만 남던 것 → 이유를 카드에 한 줄(왼쪽 글 맨 앞, 화면 읽기 설명), 맞다고 하거나 고치면 지움 */
    const setWarn = (jw) => {
      const f = si.parentElement, ids = (si.getAttribute("aria-describedby") || "").split(" ").filter(Boolean); let n = d.querySelector(".warnnote");
      f.classList.toggle("warn", !!jw);
      if (!jw) { si.removeAttribute("aria-invalid"); if (n) { si.setAttribute("aria-describedby", ids.filter((x) => x !== n.id).join(" ")); n.remove(); } return; }
      si.setAttribute("aria-invalid", "true");
      if (!n) { n = document.createElement("span"); n.className = "boxnote warnnote"; n.id = "wn" + ++estSeq; const m = d.querySelector(".c-meta"), v0 = m && m.firstElementChild; if (v0 && !v0.className) v0.after(n); else if (m) m.prepend(n); /* 숨긴 업체 이름 뒤에 (앞에 두면 업체 이름이 드러남) */ si.setAttribute("aria-describedby", [n.id, ...ids].join(" ")); }
      n.textContent = `${jw.when} ${jw.b} →\n오늘 ${jw.a} 맞나요?`;
      if (!jw.hard) { const ok = document.createElement("button"); ok.type = "button"; ok.className = "warnok"; ok.textContent = "맞아요"; ok.setAttribute("aria-label", `${cardName(it)} 재고 ${jw.a} 맞아요`); ok.addEventListener("click", (e) => { jumpOk.add(it.key + "|" + v.s); jumpWarn.delete(it.key); setWarn(null); if (!e.detail) si.focus(); }); /* 손가락으로 누르면 자판을 다시 열지 않음, 키보드면 재고 칸으로 */ n.append(" ", ok); } /* 12/6 약한 경고에도 답할 길: [맞아요]면 이 값은 다시 안 물음 */ /* 좁은 왼쪽 칸에선 화살표 뒤에서 줄바꿈 */
    };
    si.addEventListener("input", () => { jumpWarn.delete(it.key); setWarn(null); });
    if (jumpWarn.get(it.key) === v.s) { const jw0 = jumpOf(it, num(v.s)); if (jw0) setWarn(jw0); else jumpWarn.delete(it.key); } /* 12/6 목록을 다시 그려도 약한 급변 경고(3~4배)는 남김 — 이 화면을 연 동안만 */
    d.addEventListener("change", (ev) => {
      // 급변 확인 (jumpOf, 11/15 KM "둘 다 넣기"): 4배 넘게 튀면 저장 전에 한 번 묻고, 3~4배는 예전처럼 알림만. 같은 값은 한 번만 물음
      const jw = jumpOf(it, num(v.s)), jwOn = jw && !jumpOk.has(it.key + "|" + v.s); setWarn(jwOn ? jw : null); if (jwOn && !jw.hard) jumpWarn.set(it.key, v.s); else jumpWarn.delete(it.key);
      if (jw && ev.target === si) {
        if (jw.hard && !jumpOk.has(it.key + "|" + v.s)) {
          if (!confirm(`${it.name}\n${jw.when} ${jw.b} → 오늘 ${jw.a} (${jw.m}배 넘게 차이)\n\n${jw.a} 맞나요?\n맞으면 [확인], 다시 넣으려면 [취소]`)) {
            // 취소: 저장하지 않고 칸을 저장된 값으로 되돌린 뒤 다시 넣게 함
            si.value = sShowOf(it, (inp[it.key] || {}).s); live(); setWarn(null);
            setTimeout(() => { orderFocus = null; si.focus(); si.select(); }, 0);
            return;
          }
          jumpOk.add(it.key + "|" + v.s); setWarn(null);
        } /* 12/6 묻지 않는 경고는 카드 안 한 줄 + [맞아요]로만 (같은 말 토스트 두 번 안 띄움) */
      }
      const was = pinRank(it, win, inp[it.key]), was86 = !preMode && !!risk1(it, inp[it.key]), wasQ = JSON.stringify(qchkOf(it, { s: "", o: "", ...(inp[it.key] || {}) }));
      const all = { ...todayInput() };
      // r: 그때 앱이 추천한 발주수량 (나중에 실제 발주와 비교해 학습)
      const e2 = estFor(it, v), s2 = e2 ? e2.v : availOf(it, v);
      const rc = isFinite(s2) ? calc(it, win, s2, inc) : null;
      const rec = { ...(all[it.key] || {}), s: v.s, o: v.o, r: rc && !rc.none ? rc.orderQty : "" };
      if (isFinite(num(v.s))) { if ((all[it.key] || {}).s !== v.s || !rec.t) rec.t = localStamp(); } else delete rec.t; // 센 시각 (재고 기록이 지워져도 남게)
      if ((all[it.key] || {}).s !== v.s || si._typed) delete rec.est; // 손으로 고치면(같은 숫자라도) 예상 재고 표시는 뗌
      if (e2) { rec.pre = e2.from; rec.es = +e2.v.toFixed(2); } else { delete rec.pre; delete rec.es; } // 사전발주 기록
      if (v.s === "" && v.o === "" && !num(rec.i)) delete all[it.key]; else all[it.key] = rec;
      setKey("input." + TODAY, all);
      // 채점용 기록: 재고가 들어간 경우 (같은 날 다시 고치면 마지막 값이 쓰이도록 시각 포함). v:2 = 입고는 발주 기록으로 계산
      if (isFinite(num(v.s))) { const sv = stockOf(it, v), last = (db.onhand || []).filter((l) => l.k === it.key && l.t.startsWith(TODAY)).pop(); if (!last || num(last.s) !== sv) appendKey("onhand", { t: localStamp(), k: it.key, s: sv, i: inc, v: 2 }); }
      inp[it.key] = rec; model(); /* 채점을 새 재고로 맞춘 뒤 위로 올릴지 봄 */
      // 발주 필요가 바뀌면 위로 올리거나 제자리로 (엔터로 갈 곳은 orderFocus, 아니면 지금 포커스 유지)
      // (포커스가 다음 칸으로 옮겨간 뒤에 다시 그려야 같은 품목의 발주칸을 눌렀을 때도 그 칸에 그대로 있음)
      if (was !== pinRank(it, win, inp[it.key]) || was86 || (!preMode && risk1(it, inp[it.key])) || wasQ !== JSON.stringify(qchkOf(it, { s: "", o: "", ...rec }))) setTimeout(() => {
        if (!orderFocus) { const a = document.activeElement, c = a && a.closest && a.closest("#orderList .cell[data-key]"); if (c) orderFocus = { key: c.dataset.key, f: [...c.querySelectorAll("input")].indexOf(a), y: a.getBoundingClientRect().top }; } /* y: 다시 그린 뒤 그 칸을 화면 같은 자리에 (12/6) */
        renderList();
      }, 0);
    });
    return d;
  }
  const localStamp = () => { const n = new Date(); return `${iso(n)} ${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}`; };
  let orderFocus = null;
  // 급변 확인 (11/15 KM "둘 다 넣기"): 직전에 센 재고(3일 안) + 그 사이 입고보다 4배 넘게 많거나, 1/4 아래로 줄었는데 예상 사용량으론 설명이 안 되면
  //  저장 전에 "44 맞나요?"를 한 번 물음(hard). 3~4배는 예전처럼 알림만(soft).
  //  근거: 10/19~11/14 재고 기록 1,564건 중 앞뒤보다 4배 넘게 튄 값 11건(냉동사각어묵 4→44→5 등). 하나가 그 품목 사용량 학습을 몇 주 흔듦
  const jumpOk = new Set(), jumpWarn = new Map(); // "맞아요" 한 값(품목|값)은 다시 안 물음
  function jumpOf(it, a) {
    if (!isFinite(a) || preMode) return null;
    for (let k = 1; k <= 3; k++) {
      const x = addDays(TODAY, -k), r = (db["input." + x] || {})[it.key]; if (!counted(r)) continue;
      const b = boxFix(it, num(r.s)), f = it.box || 1; if (!(b > 0)) return null;
      const arr = arrBetween(it, x, meatOn(it, x), TODAY, meatOn(it, TODAY) || (it.thaw > 0 && new Date().getHours() < MEAT_H)) / f;
      const c = calc(it, { ...orderWindow(x), days: k, gross: sumGross(x, TODAY, true).s, weGross: weSum(x, TODAY, true), famGross: famSum(x, TODAY, true), cpGross: cpSum(x, TODAY, true), cpCut: cpSum(x, TODAY, true, undefined, true), fcVar: fcVar(x, TODAY, true) }, 0, 0), use = c.none ? 0 : c.use / f;
      const up = (m) => a >= m * (b + arr) && a - (b + arr) >= 2, down = (m) => a <= b / m && b - a >= 2 && b - a > 3 * use + arr;
      if (!up(3) && !down(3)) return null;
      const when = k === 1 ? "어제" : mmdd(x);
      const A = it.sBox ? sShowOf(it, a) : a, B = it.sBox ? sShowOf(it, b) : b; return { hard: up(4) || down(4), m: 4, a: A, b: B, k, x, when, msg: `${it.name}: ${when} ${B} → 오늘 ${A}` };
    }
    return null; /* 12/7 KM "맞나요? 이거 제외": 예상 재고와 견주는 경고는 넣지 않음 */
  }
  // 발주 시트 순서 그대로 업체별로 쭉 (발주 필요한 것만 맨 위로, 검색·업체 버튼은 거르기만)
  // 86 위험: 오늘 넣은 재고 + 그 사이 들어올 입고로 오늘 발주분이 들어오기 전까지 못 버틸 것 같은 품목
  // 86 가능성 = 입고 전까지 쓸 양이 가진 양보다 많을 확률 (사용량 오차 = ± 범위와 같은 계산 오차 + Forecast 오차)
  //  재고를 센 시각 이후 남은 오늘 영업분만 셈 (영업 10:30~20:30) · 60% 넘는 것만 띄움 (다 86 난다고 하지 않게)
  // 재고는 보통 런치 전 아침에 세고 14:30 발주 마감 전에 입력 → 마감 전 입력은 오늘 영업 전체가 남은 것으로 봄
  const OPEN_H = 10.5, CLOSE_H = 20.5, SHOW_P = 0.6, ORDER_CUTOFF_H = 14.5; // 영업 10:30~20:30, 런치는 15시 전 (시간대별 비율은 시트 hourShare, 없으면 비례)
  const phi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
  function riskOf(it, v, atH, d0 = TODAY) { // atH: 센 시각 대신 쓸 시각 (예상 재고로 볼 때 = 문 열 때). d0: 이 날 문 열 때부터 봄 (밤엔 내일, 11/15 KM)
    if (!v || v.s === "" || !isFinite(num(v.s))) return null;
    const w = orderWindowFor(it, d0), until = addDays(w.deliv, it.thaw || 0); // 오늘 발주가 들어와서 쓸 수 있는 날 전까지 (해동 품목은 입고 다음 날)
    const days = Math.round((parseISO(until) - parseISO(d0)) / 864e5), off = Math.round((parseISO(d0) - parseISO(TODAY)) / 864e5); if (days < 1) return null;
    let arr = 0; const arrs = []; for (let k = 0; k <= 7; k++) arrivalsOf(it, addDays(d0, -k)).forEach((a) => { if ((a.d > d0 || (a.d === d0 && meatOn(it, d0))) && a.d < until && (k > 0 || a.legacy || a.mis)) { arr += a.q; arrs.push(a); } });
    const log = logOn(it, d0);
    const hh = atH != null ? atH : log ? +log.t.slice(11, 13) + +log.t.slice(14, 16) / 60 : new Date().getHours() + new Date().getMinutes() / 60;
    const left = leftOf(hh, d0);
    const gross = left * dayGross(d0, false).v + sumGross(addDays(d0, 1), until, false).s;
    const weGross = (isWE(d0) ? left * dayGross(d0, false).v : 0) + weSum(addDays(d0, 1), until, false);
    const r = calc(it, { ...w, end: until, days: Math.max(1, days - 1 + left), gross, weGross, famGross: famSum(d0, until, false, left), cpGross: cpSum(d0, until, false, left), cpCut: cpSum(d0, until, false, left, true), fcVar: fcVar(d0, until, false, left) }, 0, 0); if (r.none || !(r.use > 0)) return null;
    const have = availOf(it, v) + arr;
    // 86 확률은 입고마다 따로 봄 (11/15 KM: 버터라이스 토 14시 40개 → 일요일 점심에 바닥. 앱은 월 입고 40을 미리 더해 80 vs 쓸 양 50으로 보고 안 띄웠음 — 바닥 시각은 "일 디너 18:00"으로 알고 있었는데)
    //  창 끝까지 한 번(가진 것+모든 입고 vs 전체 사용) + 중간 입고가 들어오는 날 아침마다(가진 것+그 전 입고 vs 그날 아침까지 사용, 오차는 사용 비율만큼) → 가장 높은 것
    //  되돌려 보기(센 날 16일 1,856건): 띄움 하루 2.8→3.6건. 새로 뜬 13건 중 그 뒤 0을 센 것 4(가지·크림치즈), 버터라이스 11/14(실제 일요일 바닥). 예전 44건 중 뒤에 0 센 것 0
    const pOf = (h, u, f) => (r.sd > 0 ? 1 - phi((h - u) / (r.sd * f)) : h < u ? 1 : 0);
    // 12/11 계란: 날마다 나눌 때도 품목의 주말·평일 배수를 곱함 (주말 0 품목이 매출 큰 토·일에 바닥난다고 나오지 않게)
    const kDay = (d) => (isWE(d) ? (it.weK != null && it.weK >= 0 ? it.weK : 1) : it.wdK || 1);
    const gK = (a, b) => { let s = 0; for (let d = a; d < b; d = addDays(d, 1)) s += (d === d0 ? left : 1) * dayGross(d, false).v * kDay(d); return s; }, grossK = gK(d0, until);
    let p = pOf(have, r.use, 1), hB = have, uB = r.use, byD = null; // hB·uB·byD: 가장 위험한 때(그 입고 전)의 가진 양·쓸 양 — 화면 숫자도 그때 것으로 (월 입고를 더한 "55개 · 0.1 부족" 대신 "15개 · 11 부족")
    [...new Set(arrs.map((a) => a.d))].filter((c) => c > d0 && c < until).forEach((c) => {
      const g = gK(d0, c), f = grossK > 0 ? g / grossK : 0;
      const h = availOf(it, v) + arrs.filter((a) => a.d < c).reduce((t, a) => t + a.q, 0);
      if (f > 0) { const pc = pOf(h, r.use * f, f); if (pc > p) { p = pc; hB = h; uB = r.use * f; byD = c; } }
    });
    // 한 번에 쓰는 품목(useStep, 11/16 KM 대두유 1.5통): 조금씩 줄지 않으니 확률 대신 "입고 전까지 쓸 횟수(올림) × 한 번 양"과 가진 양을 견줌
    //  (입고마다: 그 입고 전까지 가진 양 vs 쓸 횟수×양). 모자란 첫 구간이 86 — 부족량도 그 기준(0.1이 아니라 1.5통 단위), 시각 대신 "기름 교체 때"
    if (it.useStep > 0) {
      const U = it.useStep, lump = (u) => (u > 1e-9 ? Math.ceil(u / U - 1e-9) * U : 0), pts = [];
      [...new Set(arrs.map((a) => a.d))].filter((c) => c > d0 && c < until).sort().forEach((c) => {
        const g = gK(d0, c), f = grossK > 0 ? g / grossK : 0;
        pts.push({ c, h: availOf(it, v) + arrs.filter((a) => a.d < c).reduce((t, a) => t + a.q, 0), u: r.use * f });
      });
      pts.push({ c: null, h: have, u: r.use });
      const hit = pts.find((x) => x.h + 1e-9 < lump(x.u));
      if (!hit) return null;
      const nowH = new Date().getHours() + new Date().getMinutes() / 60;
      // 모자란 양은 발주 단위로 올림 (11/16 KM "발주는 1통 단위야": 0 → 1.5통 교체엔 2통, 1통 있으면 1통)
      const mlt = it.pk.mult || 1, shortS = Math.ceil((lump(hit.u) - hit.h) / mlt - 1e-9) * mlt;
      return { it, have: hit.h, use: lump(hit.u), shortS, by: hit.c || until, out: until, p: 1, when: `${it.useName || `다음 ${r1(U)}${it.pk.stock || ""} 쓸`} 때`, at: Math.max(off + OPEN_H / 24, nowH / 24 + 0.001), thaw: it.thaw || 0, deliv: w.deliv, lump: U };
    }
    if (p < SHOW_P) return null;
    // 언제 바닥나는지: 날마다 매출 비율로 사용량을 나누고(입고는 그날 아침에 더함), 그날 안에서는 영업시간에 비례해 시각으로 (런치 = 15시 전)
    let stock = availOf(it, v), when = `${DOW[dow(until)]} 입고 전`, at = off + days + 1; // at: 오늘 0시부터 바닥날 때까지 (일 단위, 정렬·알림용. 밤에 내일부터 봐도 오늘 기준)
    for (let d = d0; d < until && grossK > 0; d = addDays(d, 1)) {
      arrs.forEach((a) => { if (a.d === d) stock += a.q; });
      const first = d === d0, gd = (first ? left : 1) * dayGross(d, false).v * kDay(d), ud = r.use * gd / grossK;
      if (!(ud > 0)) continue;
      if (stock - ud < 0) {
        // 그날 매출 누적 비율로 시각을 구함 (오늘 센 뒤라면 센 시각부터 남은 매출 중 비율)
        const c0 = first && left < 1 ? hourCum(d, hh) : 0, hr = Math.min(CLOSE_H, Math.max(OPEN_H, hourAt(d, c0 + Math.max(0, stock) / ud * (1 - c0))));
        const hrR = Math.round(hr); at = Math.round((parseISO(d) - parseISO(TODAY)) / 864e5) + hr / 24; when = `${d === TODAY ? "오늘" : d === addDays(TODAY, 1) ? "내일" : DOW[dow(d)]} ${hrR < 15 ? "런치" : "디너"} ${String(hrR).padStart(2, "0")}:00`; break;
      }
      stock -= ud;
    }
    return { it, have: hB, use: uB, by: byD || until, out: until, p, when, at, thaw: it.thaw || 0, deliv: w.deliv };
  }
  // 오늘 안 센 품목도 86을 봄 (11/15 KM: 일요일엔 재고를 안 세서 86이 하나도 안 떴음 — 버터라이스 토 14시 40개 → 일 점심 바닥)
  //  최근 3일 안 센 재고 → 오늘 아침 예상 재고(estStock: 그 사이 실제 매출·받은 입고)로 같은 계산(문 열 때부터 오늘 영업 전부). 화면엔 "예상"으로
  //  riskOf는 재고칸 단위로 받으니 박스로 세는 품목은 예상(팩)을 박스로 바꿔 넘김 (11/15 고침: 예전엔 팩 수를 박스 수로 읽어 박스 크기 배만큼 많게 봄)
  const riskEst = (it, v) => { if (counted(v) || (v && v.est)) return null; const e = estStock(it, TODAY); if (!e || e.unk || e.from < addDays(TODAY, -3)) return null; const r = riskOf(it, { s: String(e.raw / (it.box || 1)), est: 1 }, OPEN_H); return r ? { ...r, est: true, from: e.from } : null; };
  // 밤 (11/15 KM "저녁 9시면 영업이 끝난 시간인데 아직 당일 86위험 떠있는건 이해가 안가. 밤에는 다음날 기준"):
  //  영업 끝(CLOSE_H 20:30) 뒤엔 오늘 바닥 시각이 모두 지난 시각(계산이 20:30까지로 자름) → 내일 문 열 때 예상 재고(오늘 센 값 − 오늘 남은 사용 + 내일 아침 입고)로
  //  내일 발주가 들어오기 전까지 봄 = 내일 아침에 열어 본 것과 같은 계산. 시간대별 매출(11/12까지): 21시까지 평일 98.1% · 토 98.7% · 일 99.9%가 끝남. 자정이 지나면 그날이 오늘이 되어 원래대로
  // 하루 시간대: pre 문 열기 전 · open 영업 중 · night 영업 끝(20:30~자정, 86은 내일 기준)
  const nowH = () => { const n = new Date(); return n.getHours() + n.getMinutes() / 60; };
  const dayPhase = (h = nowH()) => (h < OPEN_H ? "pre" : h < CLOSE_H ? "open" : "night");
  const nightNow = () => dayPhase() === "night";
  const riskNight = (it) => { const d1 = addDays(TODAY, 1), e = estStock(it, d1); if (!e || e.unk || e.from < addDays(TODAY, -3)) return null; const r = riskOf(it, { s: String(e.raw / (it.box || 1)), est: 1 }, OPEN_H, d1); return r ? { ...r, est: true, night: true, from: e.from } : null; };
  // 86 위험 한 건의 모드: counted 오늘 센 값 · est 예상 재고(최근 3일 센 값에서) · night 밤(내일 문 열 때 예상). label = 화면 낱말
  //  "확인필요" = 세어 봐야 아는 것(예상 기준). 밤이라도 오늘 센 값에서 나온 예상이면 "86 위험"
  const riskTag = (k) => (k ? { ...k, mode: k.night ? "night" : k.est ? "est" : "counted", label: k.est && !(k.night && k.from === TODAY) ? "확인필요" : "86 위험" } : null);
  const risk1 = (it, v) => plainNow(it) ? null : imGet(it, "r|" + rowSig(v), () => riskTag(nightNow() ? riskNight(it) : riskOf(it, v) || riskEst(it, v)));
  function risk86(M, inp) {
    return M.items.filter((i) => !i.ledgerOnly && !i.hidden).map((it) => risk1(it, inp[it.key])).filter(Boolean).sort((a, b) => a.at - b.at || b.p - a.p); // 가장 먼저 바닥나는 순. 숨긴 품목은 제외
  }
  // ---------- 7일마다 세는 품목 (11/15 KM "둘 다 넣기") ----------
  //  최근 28일 동안 발주가 필요했던 날(앱 추천 r>0 또는 KM 발주 o>0)이 2일 이하이고 3번 넘게 센 품목은 매일 말고 7일마다 셈.
  //  요일은 정하지 않음 (KM "목요일에 내가 쉬면?"): 마지막으로 센 지 7일이 지나면 그 뒤 재고를 넣는 날 다시 띄움(쉬는 날은 건너뜀).
  //  그 사이에도 예상 재고가 없거나, 예상 재고로 계산해 발주가 필요하거나 86 위험이면 바로 띄움(칩 없이 예전처럼). 해동·신규 품목은 뺌.
  //  셀 날이 아니면 목록 맨 아래 "7일마다 세는 품목"에 접어 둠(검색하면 그대로 보임, 사전발주 ON이면 안 접음).
  //  근거: 10/19~11/14 전체를 센 18일 2,242번 중 38%가 거의 발주 안 하는 품목(기획안 세부 분석 2번). 안전 기준을 넣은 앱 규칙으로는 하루 약 16개(13%) 덜 셈
  // minCount 3: 7일마다 세면 28일에 3~4번(쉬는 날이 끼면 3번)이라 4로 두면 주간 품목이 매일로 돌아갔다 다시 주간이 됨
  const WEEKLY = { every: 7, look: 28, maxNeed: 2, minCount: 3 };
  let weeklyMemo = new Map(), weeklyOpen = false; let offOpen = false; // 11/20 발주일 아닌 품목 접힘
  function weeklyOf(it) {
    if (weeklyMemo.has(it.key)) return weeklyMemo.get(it.key);
    let out = null;
    if (!it.thaw && !it.ledgerOnly && !it.isNew) { // 신규 품목은 사용량을 아직 몰라 매일 셈
      let need = 0, cnt = 0, last = null;
      for (let k = 1; k <= WEEKLY.look; k++) {
        const x = addDays(TODAY, -k), r = (db["input." + x] || {})[it.key]; if (!r) continue;
        if (num(r.r) > 0 || num(r.o) > 0) need++;
        if (counted(r)) { cnt++; if (!last) last = x; }
      }
      if (need <= WEEKLY.maxNeed && cnt >= WEEKLY.minCount) out = { last, next: addDays(last, WEEKLY.every), need, cnt };
    }
    weeklyMemo.set(it.key, out); return out;
  }
  // 오늘 이 품목을 어떻게 보일지: fold = 맨 아래로 접음, why = "today"(오늘 넣음) · "due"(셀 날) · "low"(모자랄 수 있음·예상 없음)
  let weeklyStMemo = new Map();
  function weeklyState(it, v) {
    if (plainNow(it)) return null;
    if (preMode) return null;
    const w = weeklyOf(it); if (!w) return null;
    const mk = it.key + "|" + (v ? `${v.s}|${v.o}` : ""); if (weeklyStMemo.has(mk)) return weeklyStMemo.get(mk);
    let why = null;
    if (v && (String(v.s ?? "").trim() !== "" || num(v.o) > 0)) why = "today";
    else if (w.next <= TODAY) why = "due";
    else {
      // 재고는 밀봉 팩만 세서(뜯은 팩은 안 셈) 예상 재고가 센 값보다 한 단위쯤 많게 나오기 쉬움 → 접을지는 예상에서 한 단위를 빼고 판단
      const e = estStock(it, TODAY), u = it.box || 1;
      if (!e || e.unk || weeklyLow(it, w, Math.max(0, e.v - u), Math.max(0, e.raw - u))) why = "low";
    }
    const out = { ...w, why, fold: !why };
    weeklyStMemo.set(mk, out); return out;
  }
  // 재고(sv, 팩 단위 · raw = 반올림 전)로 봐서 지금 띄워야 하는지: 이번 기간 발주가 필요하거나, 86 위험이거나,
  //  다음 셀 날(w.next)에 발주하면 들어오는 날까지 못 버티면 (그때까지 쓸 양 + 여유분 > 재고 + 입고예정)
  //  되돌려 보기(시트 사본 11/3~11/14, 날마다 그날 10시, 전체 센 6일 평균 127번): 후보 하루 41개. 예상 그대로면 접힘 34개지만 실제 센 값이라면 띄웠을 것(예상이 부족을 가림) 16건,
  //  ×0.7이면 28개·5건, −1단위(지금)면 16개·1건. 접혔는데 KM이 그날 직접 발주한 것 6건(앱 추천 0)
  function weeklyLow(it, w, sv, raw) {
    const r = calc(it, orderWindowFor(it, TODAY), sv, incNow(it));
    if (!r.none && r.packs > 0) return true;
    const until = orderWindowFor(it, w.next).deliv, days = Math.max(1, Math.round((parseISO(until) - parseISO(TODAY)) / 864e5));
    const span = { ...orderWindowFor(it, TODAY), end: until, days, nEff: effDays(TODAY, until), gross: sumGross(TODAY, until, false).s, wkGross: wkGross(TODAY, until), weGross: weSum(TODAY, until, false), famGross: famSum(TODAY, until, false), cpGross: cpSum(TODAY, until, false), cpCut: cpSum(TODAY, until, false, undefined, true), fcVar: fcVar(TODAY, until, false), post: undefined };
    const rs = calc(it, span, sv, incNow(it));
    if (!rs.none && rs.short0 > 0) return true;
    return !!riskOf(it, { s: String((raw ?? sv) / (it.box || 1)), est: 1 }, OPEN_H); // riskOf는 재고칸 단위(박스 품목은 BOX)로 받음
  }
  // ---------- 보관 위치 버튼 (11/6 KM): 드라이 · 워크인 · 프리저 — 누르면 그 위치 품목만 ----------
  //  위치 = itemCfg[품목].loc ("dry" | "walk" | "frz"). 없으면 이름으로 짐작 (냉동·고기·새우 → 프리저, 채소·치즈·크림·소스 냉장 → 워크인, 나머지 드라이)
  const LOCS = [["dry", "드라이"], ["walk", "워크인"], ["frz", "프리저"], ["sup", "소모품"]]; // 11/19 KM "BOH 소모품, 프리저 옆에 4칸"
  // 11/19 KM "식자재 위치랑 구분 · FOH만 드라이 말고 EXPO": FOH 탭에서는 상온 자리 이름이 EXPO (워크인·프리저는 그대로)
  const locName = (k, t) => (scope === "foh" && k === "dry" ? "EXPO" : t);
  const LOCS_FOH = [["dry", "EXPO"], ["bar", "BAR"], ["walk", "워크인"], ["frz", "프리저"], ["sup", "소모품"]]; // 11/19 KM "위치 카드 하나 더, 5개 한 줄 · 소모품" // FOH 탭 위치 4칸 (EXPO = 상온 자리, 키는 dry)
  const locsNow = () => (scope === "foh" ? LOCS_FOH : LOCS);
  const guessLoc = (it) => {
    const n = it.name;
    // 11/19 KM "FOH 위치 EXPO BAR 워크인 프리저": FOH 음료·주류·시럽은 BAR로 짐작 (고치면 itemCfg.loc = "bar")
    if (it.foh && (/한성물산/.test(it.vendor || "") || /장갑|세제|락스|유니랩|쌀포대|에이퐁|봉투|행주|물티슈|냅킨|컵|타올/.test(n))) return "sup"; // FOH 소모품
    if (!it.foh && (it.vendor === "세제" || /장갑|호일|유니랩|봉투|행주|물티슈|냅킨|타올|락스|광택제|클리너|소독제|수세미|포션백|유산지|쌀포대/.test(n))) return "sup"; // BOH 소모품 (11/19)
    if (it.foh && (/롯데칠성|주류/.test(it.vendor || "") || /시럽|주스|탄산|테너|에이드|녹차|커피|쉐이크|그린티|사이다|콜라|오렌지/.test(n))) return "bar";
    if (/냉동|새우|폭립|핑거립|우대갈비|바지락|홍합|오징어|날치알|소시지|떡갈비|판도우|브로컬리컷|감자튀김|양파튀김|어묵|버터라이스|시즐링라이스|부라타|고르곤졸라|잠봉|베이컨|티라미슈|아이스|부채살|채끝|안심|등심|닭가슴살|유린기|생면/.test(n)) return "frz";
    if (it.vendor === "새싹농산" || /샐러드|치즈|크림|우유|버터|수란|명란|하몽|드레싱|피클|라구|마요|머스타드|감말랭이|바나나|레몬주스|테너|리코타|모짜/.test(n)) return "walk";
    return "dry";
  };
  const locOf = (it) => ((db.itemCfg || {})[it.key] || {}).loc || guessLoc(it);
  // 11/20 KM "세제나 소모품은 아래로 빼야지" · "분류를 해줘야지": BOH 품목 분류 0 = 식자재, 1 = 소모품(위치 = 소모품), 2 = 세제(소모품 중 세제·락스·세정제 등)
  const supCls = (it) => (it.foh || locOf(it) !== "sup" ? 0 : /세제|에이퐁|락스|기름제거제|세정제|클리너|린스/.test(it.name) ? 2 : 1), SUPN = ["", "소모품", "세제"];
  // 분류는 보관 위치·BOH/FOH와 따로다. 식재료는 어디에 있든 식자재. 주류·음료 업체와 음료 이름만 주류/음료.
  const CATN = { food: "식자재", bev: "주류/음료", sup: "소모품", det: "세제" };
  const isDetName = (n) => /세제|에이퐁|락스|기름제거제|세정제|클리너|린스|소독제|핸드솝|살균/.test(n);
  const isSupName = (n) => /장갑|호일|유니랩|랩\(|봉투|행주|물티슈|냅킨|타올|포션백|유산지|쌀포대|수세미|여과지|테이프|앞치마|각솔|트레이|측정지|필터|후라이/.test(n);
  const isBevName = (n) => !/레몬주스|라임주스/.test(n) && /사이다|콜라|녹차|커피|쉐이크|에이드|그린티|쥬스|주스|탄산|펠레그리노|테너|시럽|생수/.test(n);
  function catOf(it) {
    const n = it.name || "", v = it.vendor || "";
    if (v === "세제" || (/세제/.test(v) && !/주류|롯데칠성/.test(v)) || isDetName(n)) return "det";
    if (it.sheetHide || v === "소모품" || /소모품/.test(v) || isSupName(n)) return "sup";
    if (/주류|롯데칠성/.test(v) || isBevName(n)) return "bev";
    return "food";
  }
  let deptSel = null;
  const roOf = (it, idx) => { const c = (db.itemCfg || {})[it.key] || {}; return c.ro != null ? c.ro : 1e4 + idx; };
  let locTab = "dry", locSaveT = 0, locPatch = {}, locFoh = false; // locFoh: 위치·순서 화면에서 FOH 품목을 보는 중 (11/19 KM "보관위치 순서도 FOH 거")
  // 바꾼 것만 모아서 0.6초 뒤 한 번에 저장 (끌 때마다 시트에 쓰지 않게)
  const saveLoc = (k, patch) => {
    const cur = { ...((db.itemCfg || {})[k] || {}) };
    const at = { ...(cur._at || {}) }, now = Date.now();
    Object.keys(patch).forEach((p) => {
      if (p === "_at") return;
      if (patch[p] == null) delete cur[p]; else cur[p] = patch[p];
      at[p] = now;
    });
    cur._at = at;
    db.itemCfg = { ...(db.itemCfg || {}), [k]: cur };
    invalidate();
    clearTimeout(locSaveT); locSaveT = setTimeout(() => setKey("itemCfg", db.itemCfg), 600);
  };
  const locHit = (it, q) => {
    if (CHO_Q.test(q)) return choOf(it.name).includes(q.replace(/\s+/g, ""));
    return (it.name + " " + (it.disp || "")).toLowerCase().includes(q) || (!!norm(q) && norm(it.name + (it.disp || "")).includes(norm(q)));
  };
  function renderLocEdit() {
    const M = model(), scoped = M.items.filter((i) => !i.ledgerOnly && !!i.foh === locFoh), idx = new Map(M.items.map((it, i) => [it.key, i]));
    const q = ($("locQ") && $("locQ").value || "").trim().toLowerCase();
    const LS0 = locFoh ? LOCS_FOH : LOCS; if (locTab !== "hide" && !LS0.some(([k]) => k === locTab)) locTab = "dry";
    const shown = scoped.filter((i) => !i.hidden || i.sheetHide), hidden = scoped.filter((i) => i.hidden && !i.sheetHide);
    $("locScope").innerHTML = [["boh", "BOH"], ["foh", "FOH"]].map(([k, t]) => `<button type="button" data-s="${k}" aria-pressed="${(k === "foh") === locFoh}">${t}<span class="cnt">${M.items.filter((i) => !i.ledgerOnly && !i.hidden && !!i.foh === (k === "foh")).length}</span></button>`).join("");
    $("v-loc").classList.toggle("n5", LS0.length > 4);
    $("locTabs").innerHTML = LS0.map(([k, t]) => `<button type="button" role="tab" data-t="${k}" aria-pressed="${!q && locTab === k}">${t}<span class="cnt">${shown.filter((i) => locOf(i) === k).length}</span></button>`).join("");
    const hb = $("locHide"); if (hb) { hb.setAttribute("aria-pressed", !q && locTab === "hide"); hb.textContent = `숨긴 품목 ${hidden.length}`; }
    const pool = q ? M.items.filter((i) => !i.ledgerOnly && locHit(i, q)) : (locTab === "hide" ? hidden : shown.filter((i) => locOf(i) === locTab));
    const list = pool.sort((a, b) => roOf(a, idx.get(a.key)) - roOf(b, idx.get(b.key)));
    const box = $("locList");
    box.innerHTML = list.map((it) => { const c = (db.itemCfg || {})[it.key] || {}, L = locOf(it), LS = it.foh ? LOCS_FOH : LOCS;
      const where = (it.foh ? "FOH" : "BOH") + " · " + ((LS.find(([k]) => k === L) || [, L])[1]);
      const tools = it.sheetHide
        ? `<button type="button" class="lbtn" data-use>발주에 보이기</button><span class="rloc">${LS.map(([k, t]) => `<button type="button" data-loc="${k}" aria-pressed="${L === k}" aria-label="${t}">${t.slice(0, 1)}</button>`).join("")}</span>`
        : it.hidden
        ? `<button type="button" class="lbtn" data-show>다시 보이기</button>`
        : `${q ? "" : `<button type="button" class="lbtn" data-mv="-1" aria-label="${esc(it.name)} 위로">위로</button><button type="button" class="lbtn" data-mv="1" aria-label="${esc(it.name)} 아래로">아래로</button>`}<button type="button" class="lbtn" data-item>설정</button><button type="button" class="lbtn" data-hide>숨김</button><span class="rloc">${LS.map(([k, t]) => `<button type="button" data-loc="${k}" aria-pressed="${L === k}" aria-label="${t}">${t.slice(0, 1)}</button>`).join("")}</span>`;
      return `<div class="cell lrow${it.hidden ? " is-hide" : ""}" data-key="${esc(it.key)}"><button type="button" class="grip" aria-label="${esc(it.name)} 끌어서 옮기기"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M7 8l5-5 5 5M7 16l5 5 5-5"/></svg></button><span class="lnm">${esc(it.name)}<small>${esc(it.vendor || "")}${q ? " · " + where : ""}${it.sheetHide ? " · 발주 목록에서 빠짐" : it.hidden ? " · 숨김" : c.loc ? "" : " · <b>추정</b>"}</small></span><button type="button" class="sidebtn" data-side>${it.foh ? "BOH로" : "FOH로"}</button><div class="ltools">${tools}</div></div>`;
    }).join("") || `<div class="empty">${q ? "찾는 품목이 없어요" : locTab === "hide" ? "숨긴 품목이 없어요" : "이 위치 품목이 없어요"}</div>`;
    locSumUpdate();
  }
  // ---------- BOH 수원컨벤션점 발주시트 (11/16 KM) ----------
  //  처음 요청: "과거 2주치 재고, 발주량 시트 조회 및 인쇄. 오늘 수요일이면 월화+과거 2주치. 점검용, 품목별로 전부"
  //  고친 요청: "재고 안 넣은 거 있으면 예상재고로 반영 · 발주량은 어플에서 넣은 것, 어플에서 안 넣었다면 GW 에이전트가 조회한 발주량 ·
  //    주차별(43, 44주차) · 요일 날짜 · 포캐스트도 기록 · 이름은 BOH 수원컨벤션점 발주시트 · 이상한 설명 지우고 · 표 줄 나누기 정리 · 드라이 이런 거 나누지 말고 발주품목순으로 쭉"
  //  주차마다 표 하나(월~일). 줄 = Forecast(만원) + 품목(발주품목순 = 발주 탭 "발주품목순"과 같은 순서). 칸 = 날마다 재고 | 발주
  //  재고: 센 값(검정). 안 센 날은 그날 아침 예상 재고(회색 기울임, 그 전 7일 안에 센 값에서 날짜순 계산), 없으면 앱이 채워 둔 예상 값. 오늘 뒤는 빈칸
  //  발주: 앱 발주 칸(0보다 큼) → 없으면 GW Agent가 읽은 MIS 주문현황 수량. 보기만 함(시트에 안 씀). 인쇄는 A4 가로, 주차마다 새 쪽
  let logWeekSel = null;
  function logWeeksAll() {
    const ds = Object.keys(db).filter((k) => /^(input|misOrder)\.\d{4}-\d\d-\d\d$/.test(k)).map((k) => k.slice(k.indexOf(".") + 1)).filter((d) => d <= TODAY).sort();
    const first = mondayOf(ds[0] || TODAY), out = [];
    for (let m = first; m <= mondayOf(TODAY); m = addDays(m, 7)) out.push(m);
    return out;
  }
  function renderStockLog() { // 이름 주의: renderLog는 학습 기록 그리기(아래)
    const weeks = logWeeksAll();
    if (!logWeekSel) logWeekSel = new Set(weeks.slice(-3)); // 처음엔 지난 2주 + 이번 주
    $("logWeeks").innerHTML = weeks.map((m) => `<button type="button" data-w="${m}" aria-pressed="${logWeekSel.has(m)}">${isoWeek(m).w}주<small>${mmdd(m)}</small></button>`).join("");
    const M = model(), all = M.items.filter((i) => !i.ledgerOnly), order = [], byV = new Map();
    // 11/19 KM "발주시트에 FOH 추가, 업체가 겹치면 FOH 파란색 글씨 넣고 분류, 공통 업체 없으면 업체명만 분류":
    //  BOH 업체와 같은 업체의 FOH 품목 → 그 업체 바로 뒤에 "업체 FOH"(파란 글씨) 묶음, BOH에 없는 업체(롯데칠성·주류·한성물산) → 업체 이름 묶음
    const bohV = new Set(all.filter((i) => !i.foh).map((i) => i.vendor || "업체 미지정"));
    const vKey = (it) => (it.foh && bohV.has(it.vendor) ? it.vendor + "\u0002FOH" : !it.xcode && supCls(it) ? `${it.vendor || "업체 미지정"} (${SUPN[supCls(it)]})` : it.vendor || "업체 미지정"); // 11/20 KM "분류": BOH 소모품·세제는 업체 (소모품)/(세제) 묶음
    all.filter((i) => !i.foh).forEach((it) => { const v = vKey(it); if (!byV.has(v)) { byV.set(v, []); if (all.some((f) => f.foh && f.vendor === v)) byV.set(v + "\u0002FOH", []); } byV.get(v).push(it); });
    all.filter((i) => i.foh).forEach((it) => { const v = vKey(it); if (!byV.has(v)) byV.set(v, []); byV.get(v).push(it); });
    byV.forEach((list) => order.push(...list)); // 발주품목순: 업체(처음 나온 순) 안에서 발주 시트 순서, FOH는 master.foh 순서
    // (11/16 KM "소모품 세제들도 발주시트에 포함, 업체·소모품 구분") 앱 목록에서 숨긴 소모품·세제(발주 시트 master.order)와, 앱에 없지만 MIS에서 발주한 품목도 줄로 넣음. 재고는 안 세니 발주 칸만.
    const sel0 = weeks.filter((m) => logWeekSel.has(m)), have = new Set(); all.forEach((it) => (it.codes || []).forEach((c) => have.add(String(c))));
    // (11/16 KM "유한락스는 온세물류(소모품)", "발주현황표 다시 확인") 업체는 MIS 주문현황의 거래처명(misOrder 줄의 v)이 우선, 없으면 발주 품목 파일(소모품 = 한성물산, 세제 = 이콜랩)
    const SUP = /장갑|봉투|호일|냅킨|물티슈|타올|용기|박스|쇼핑백|수세미|포션백|유산지|유니랩|랩\(|쌀포대|도마|스쿱|페퍼밀|빨대|스트로우|컵|행주|세제|광택제|클리너|린스|락스/;
    const custOf = new Map(); Object.keys(db).filter((k) => /^misOrder\.\d{4}-\d\d-\d\d$/.test(k)).sort().forEach((k) => ((db[k] || {}).rows || []).forEach((r) => { if (r && r.v) custOf.set(String(r.code), String(r.v)); }));
    const grpOf = (c, fileV, name) => { const v = custOf.get(c) || (/니트릴/.test(name || "") ? "온세물류" : ""); // 11/16 KM "니트릴은 온세물류야, 최근에 시킨 적이 없을 뿐" if (/이콜랩/.test(v) || (!v && /세제/.test(fileV || ""))) return "세제"; if (/한성/.test(v) || (!v && /소모품/.test(fileV || ""))) return "한성물산 (소모품)"; 
      if (/온세/.test(v) && (SUP.test(name || "") || /소모품|세제/.test(fileV || ""))) return "온세물류 (소모품)"; return null; }; // 음료·주류·기타 식자재(롯데칠성·주류·온세물류 식자재)는 넣지 않음 (11/16 KM "제외")
    const extra = new Map(); // 코드 → { name, unit, vendor }
    ((db["master.order"] || {}).rows || []).forEach((r) => { const c = String(r.code || ""); if (!/^\d{6,}$/.test(c) || have.has(c) || !/소모품|세제/.test(r.vendor || "")) return; const g = grpOf(c, r.vendor, r.name); if (g) extra.set(c, { name: r.name, unit: r.unit || "", vendor: g }); });
    sel0.forEach((m) => { for (let k = 0; k < 7; k++) ((db["misOrder." + addDays(m, k)] || {}).rows || []).forEach((r) => { const c = String((r && r.code) || ""); if (!c || have.has(c) || extra.has(c) || !(num(r.qty) > 0)) return;
      const g = grpOf(c, "", r.name) || (!custOf.get(c) && SUP.test(r.name || "") ? "한성물산 (소모품)" : null); if (g) extra.set(c, { name: r.name || c, unit: r.unit || "", vendor: g }); }); });
    const GORD = ["세제", "한성물산 (소모품)", "온세물류 (소모품)"]; // 11/16 KM "소모품은 두 종류: 한성, 온세" (바이맥스 기물은 뺌)
    [...extra].sort((x, y) => GORD.indexOf(x[1].vendor) - GORD.indexOf(y[1].vendor)).forEach(([c, x]) => { const v = x.vendor, it = { key: "\u0001x" + c, name: x.name, vendor: v, xcode: c, pk: { stock: x.unit }, box: 0 }; if (!byV.has(v)) byV.set(v, []); byV.get(v).push(it); order.push(it); });
    { // 소모품 묶음(한성물산·온세물류 소모품)을 세제 앞으로, 둘 다 FOH에만 있는 업체(롯데칠성·주류)보다 앞 (11/19 KM "세제랑 소모품 순서 변경")
      const ks0 = [...byV.keys()], sup = ks0.filter((k) => /소모품\)$/.test(k)), det = ks0.filter((k) => k === "세제" || /\(세제\)$/.test(k)), rest = ks0.filter((k) => !sup.includes(k) && !det.includes(k));
      const at = rest.findIndex((k) => !k.includes("\u0002") && (byV.get(k) || []).every((i) => i.foh)), ins = at < 0 ? rest.length : at;
      const nk = [...rest.slice(0, ins), ...sup, ...det, ...rest.slice(ins)], nb = new Map(nk.map((k) => [k, byV.get(k)])); byV.clear(); nb.forEach((v, k) => byV.set(k, v)); }
    // 11/20 KM(어사이드 전달) "발주시트도 순서대로 바꾸자": BOH 줄은 업체 안에서 MIS 주문등록 순서(품목명 "-" 빼고 가나다, 발주 탭 발주품목순과 같음). FOH 줄은 master.foh 순서 그대로
    { const ks = [...byV.keys()], co = new Intl.Collator("ko"), nk = (it) => String(it.name).replace(/-/g, ""); order.sort((a, b) => ks.indexOf(vKey(a)) - ks.indexOf(vKey(b)) || (!a.foh && !b.foh ? co.compare(nk(a), nk(b)) : 0)); } // 업체별로 모음
    { const rank = { food: 0, bev: 1, sup: 2, det: 3 }, vi = new Map(); order.forEach((it) => { const v = vKey(it); if (!vi.has(v)) vi.set(v, vi.size); }); order.sort((a, b) => rank[catOf(a)] - rank[catOf(b)] || vi.get(vKey(a)) - vi.get(vKey(b))); }
    const shortOf = (n) => String(n).replace(/^냉동[_\s]*/, "").replace(/\(.*?\)/g, "").replace(/_.*$/, "").trim() || String(n), cnt = new Map();
    order.forEach((it) => cnt.set(shortOf(it.name), (cnt.get(shortOf(it.name)) || 0) + 1));
    const nameOf = (it) => (cnt.get(shortOf(it.name)) > 1 ? it.name : shortOf(it.name));
    const f1 = (x) => String(Math.round(x * 10) / 10), md = (d) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
    const fcOf = (d) => num(((db.forecast || {})[d] || {}).fc);
    const stockCell = (it, d) => {
      if (d > TODAY || it.xcode) return "";
      const v = (db["input." + d] || {})[it.key] || {};
      if (counted(v)) return `<b>${f1(num(v.s) / (it.sBox || 1))}</b>`;
      if (plainNow(it) && vcfg(it).days) { const pe = isOrderDay(it, d) ? plainEst(it, d) : null; return pe ? `<i${pe.kind === "min" ? ' class="mn"' : ""} title="${esc(pe.why)}">${f1(pe.v)}</i>` : ""; } // 11/30 KM "롯데칠성·주류 발주일에 온핸드 대략 채워 · 너의 예상이면 회색, 우리가 넣으면 검정"
      const e = estStock(it, d, null, false, d), u = it.box || 1;
      if (e && e.unk) return `<i title="입고 확인 필요">확인</i>`;
      if (e) { const st = countStepOf(it); return `<i>${f1(it.sBox ? e.v / it.sBox : st && e.v >= st ? e.v : (st ? e.raw : e.v) / u)}</i>`; } // 발주 카드의 "예상" 칩과 같은 값(박스 품목은 BOX)
      return v.est && isFinite(num(v.s)) ? `<i>${f1(num(v.s) / (it.sBox || 1))}</i>` : "";
    };
    const orderCell = (it, d) => {
      if (d > TODAY) return "";
      if (it.xcode) { const q = ((db["misOrder." + d] || {}).rows || []).reduce((t, r) => t + (r && String(r.code) === it.xcode ? num(r.qty) : 0), 0); return q > 0 ? f1(q) : ""; }
      const appO = num(((db["input." + d] || {})[it.key] || {}).o);
      if (appO > 0) return f1(appO);
      const rows = misOn(d) ? misRowsOf(it.key, d) : null, q = rows ? rows.reduce((t, r) => t + num(r.qty), 0) : 0;
      return q > 0 ? f1(q) : "";
    };
    const sel = weeks.filter((m) => logWeekSel.has(m));
    $("logTable").innerHTML = sel.length ? sel.map((m) => {
      const days = [0, 1, 2, 3, 4, 5, 6].map((k) => addDays(m, k)), wk = isoWeek(m).w, fcSum = days.reduce((t, d) => t + (fcOf(d) || 0), 0);
      const h1 = days.map((d) => `<th colspan="2" class="dh${d === TODAY ? " today" : ""}">${md(d)} <span>${DOW[dow(d)]}</span></th>`).join("");
      const fc = days.map((d) => { const f = fcOf(d); return `<td colspan="2" class="fc ds">${f > 0 ? Math.round(f / 1e4).toLocaleString() + "만" : ""}</td>`; }).join("");
      let lastV = null, lastD = null; const VNAME = { "세제": "이콜랩 (세제)" }; // 11/16 KM "세제는 이콜랩", 소모품 = 발주 품목 파일의 한성물산
      const rows = order.map((it) => { const d = catOf(it), v = vKey(it), vn = v.split("\u0002")[0];
        const dhead = d !== lastD ? `<tr class="drow"><th class="nm" colspan="${1 + days.length * 2}">${CATN[d]} <small>${order.filter((x) => catOf(x) === d).length}</small></th></tr>` : "";
        if (d !== lastD) lastV = null;
        const head = v !== lastV ? `<tr class="vrow"><th class="nm" scope="rowgroup">${esc(VNAME[vn] || vn)}${v !== vn || it.foh ? ` <b class="fohtag">FOH</b>` : byV.has(v + "\u0002FOH") ? ` <b class="bohtag">BOH</b>` : ""} <small>${byV.get(v).length}</small></th>${days.map(() => `<td class="sub ds">On Hand</td><td class="sub">Order</td>`).join("")}</tr>` : "";
        lastD = d; lastV = v; return dhead + head + `<tr><th class="nm" scope="row" title="${esc(it.name)}">${esc(nameOf(it))} <small>${esc(sUnitOf(it, it.pk.stock || ""))}</small></th>${days.map((d0) => `<td class="s ds">${stockCell(it, d0)}</td><td class="o">${orderCell(it, d0)}</td>`).join("")}</tr>`; }).join("");
      return `<section class="logwk"><h3>${wk}주차 <span>${mmdd(m)}(월) ~ ${mmdd(addDays(m, 6))}(일)</span>${fcSum > 0 ? `<span class="fcsum">Forecast ${Math.round(fcSum / 1e4).toLocaleString()}만</span>` : ""}</h3>` +
        `<div class="logscroll"><table class="logt"><colgroup><col class="cn">${days.map(() => `<col class="cs"><col class="co">`).join("")}</colgroup><thead><tr><th class="nm">품목</th>${h1}</tr></thead><tbody><tr class="fcrow"><th class="nm" scope="row">Forecast</th>${fc}</tr>${rows}</tbody></table></div></section>`;
    }).join("") : `<p class="hint">주차를 골라 주세요.</p>`;
  }
  $("logWeeks").addEventListener("click", (e) => { const b = e.target.closest("button[data-w]"); if (!b) return; const w = b.dataset.w; logWeekSel.has(w) ? logWeekSel.delete(w) : logWeekSel.add(w); renderStockLog(); });
  $("logPrint").addEventListener("click", () => {
    const t0 = document.title, ws = [...(logWeekSel || [])].sort().map((m) => isoWeek(m).w);
    document.body.classList.add("log-print"); document.title = `수원컨벤션점 발주시트 ${ws.length ? ws[0] + (ws.length > 1 ? "~" + ws[ws.length - 1] : "") + "주차" : ""}`;
    window.print(); setTimeout(() => { document.body.classList.remove("log-print"); document.title = t0; }, 800);
  });
  window.addEventListener("afterprint", () => document.body.classList.remove("log-print"));
  // 야채 입고일 (11/26 KM "야채 입고일 시트를 만들고 싶은데" → 입고일·유통기한 표, 새싹농산 BOH 전체)
  //  지금 재고(오늘 센 값, 없으면 예상 재고)를 최근 입고부터 거꾸로 채워(먼저 들어온 것부터 씀) 남은 재고가 어느 날 입고분인지 → 며칠째 · 사용기한(입고일 + 보관일)
  //  입고 = MIS 입고현황(misRecv) + 손으로 적은 입고(recvAdd). 보관일은 품목마다 바꿀 수 있음(itemCfg.vegDays), 안 정하면 기본값(VEG_DAYS)
  const VEG_DAYS = [[/루꼴라|애플민트/, 3], [/쪽파|무채|당근채|바나나|느타리|깐대파/, 4], [/가지|방울토마토/, 5], [/간마늘|새송이|미니양배추|로즈마리|파프리카/, 7], [/깐마늘/, 10], [/어니언/, 14]];
  const vegDaysOf = (it) => { const c = num(((db.itemCfg || {})[it.key] || {}).vegDays); if (c > 0) return { d: c, set: true }; const m = VEG_DAYS.find(([re]) => re.test(it.name)); return m ? { d: m[1], set: false } : null; };
  function vegRows(M) { /* 야채 입고일 표의 줄 (화면과 쿠리 자료가 같이 씀) */
    const list = M.items.filter((i) => !i.ledgerOnly && !i.foh && !i.hidden && /새싹/.test(i.vendor || "") && !/소금/.test(i.name));
    return list.map((it) => {
      const v = (db["input." + TODAY] || {})[it.key], cnt = counted(v), e = cnt ? null : estStock(it, TODAY), stock = cnt ? stockOf(it, v) : e ? Math.max(0, e.v) : null;
      const rec = []; for (let k = 0; k <= 35; k++) arrivalsOf(it, addDays(TODAY, -k)).forEach((a) => { if (a.d <= TODAY && a.d >= addDays(TODAY, -28)) rec.push({ d: a.d, q: a.q, ord: !a.recv }); }); // 입고현황이 아직 없는 날(어제·오늘)은 발주(주문현황 입고일)로
      rec.sort((a, b) => (a.d < b.d ? 1 : -1));
      let left = stock || 0; const lots = []; for (const r of rec) { if (left <= 1e-9) break; if (r.q <= 0) continue; const t = Math.min(r.q, left); lots.push({ d: r.d, q: t, ord: r.ord }); left -= t; }
      const old = left > 1e-9, oldest = lots.length ? lots[lots.length - 1].d : null, vd = vegDaysOf(it);
      const until = oldest && vd ? addDays(oldest, vd.d) : null, ageD = oldest ? Math.round((parseISO(TODAY) - parseISO(oldest)) / 864e5) : null;
      const st = until ? (until < TODAY ? "over" : until <= addDays(TODAY, 1) ? "soon" : "ok") : old ? "soon" : "ok";
      return { it, stock, cnt, lots, old, oldest, ageD, until, vd, st, last: rec[0] || null };
    }).sort((a, b) => ({ over: 0, soon: 1, ok: 2 }[a.st] - { over: 0, soon: 1, ok: 2 }[b.st]) || (a.until || "9") .localeCompare(b.until || "9"));
  }
  function renderVeg() {
    const rows = vegRows(model());
    const md2 = (d) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}(${DOW[dow(d)]})`, f1 = (x) => String(Math.round(x * 10) / 10);
    $("vegTable").innerHTML = `<p class="vegnote">${md2(TODAY)} 기준 · 입고현황은 ${(Object.keys(db).filter((k) => /^misRecv\.\d{4}-\d\d-\d\d$/.test(k)).sort().pop() || "—").slice(13).replace("-", "/")}까지(그 뒤는 발주 입고일로) · 남은 재고 = 최근 입고분부터(먼저 온 것부터 씀) · 보관일을 바꾸면 저장</p>` +
      `<div class="logscroll"><table class="logt vegt"><thead><tr><th class="nm">품목</th><th>재고</th><th>남은 것 입고일</th><th>사용기한</th><th>며칠째</th><th>보관일</th><th class="nm">최근 입고</th></tr></thead><tbody>` +
      rows.map((r) => `<tr class="v-${r.st}"><th class="nm" scope="row">${esc(cardName(r.it))}</th>` +
        `<td>${r.stock == null ? "—" : f1(r.stock) + esc(r.it.pk.stock || "")}${r.cnt ? "" : "<small>예상</small>"}</td>` +
        `<td>${r.lots.length ? r.lots.map((l) => `${md2(l.d)} ${f1(l.q)}${l.ord ? "<small>발주 기준</small>" : ""}`).join("<br>") : "—"}${r.old ? "<br><small>그 전 입고분 있음</small>" : ""}</td>` +
        `<td><b>${r.until ? md2(r.until) : "—"}</b>${r.st === "over" ? "<small>지남</small>" : r.st === "soon" ? "<small>곧</small>" : ""}</td>` +
        `<td>${r.ageD == null ? "—" : r.ageD + "일"}</td>` +
        `<td><input class="vegd" type="number" inputmode="numeric" min="1" max="60" data-key="${esc(r.it.key)}" value="${r.vd ? r.vd.d : ""}" aria-label="${esc(r.it.name)} 보관일"${r.vd && !r.vd.set ? ' title="기본값 — 매장 기준으로 바꿔 주세요"' : ""}>${r.vd && !r.vd.set ? "<small>기본</small>" : ""}</td>` +
        `<td class="nm">${r.last ? `${md2(r.last.d)} ${f1(r.last.q)}` : "4주 안 입고 없음"}</td></tr>`).join("") +
      `</tbody></table></div>`;
  }
  // ---------- 인벤토리 (11/26 KM): 월재고마감용 재고 세기 ----------
  //  "원자재·프랩 아이템 재고를 입력 → 프랩은 레시피 역순으로 원자재 환산 → 전체를 MIS 월재고마감에 입력. 종이에 적고 머리로 환산·더하던 일을 줄이기"
  //  "프랩 아이템은 레시피 상 일드, 환산량에 의거하여 계산 · 원자재를 소분한 경우도 있음(마늘쫑, 감자튀김, 고르곤졸라 등)" · "FOH 품목 제외 · 소모품 세제는 제외" · "최첨단으로"
  //  목록 = MIS 실사재고등록 품목(GW Agent stockscout가 읽은 코드·규격·재고단위, 시트 stockProbe) ∪ 앱 품목. 합계는 MIS 재고단위·MIS 화면 순서로.
  //  저장 inv.<날짜> = { raw: {행키: "3+0.5"}, sub: {품목키: 포션 수}, prep: {프랩id: "1.5"}, prepU: {프랩id: 단위}, at } — 발주 계산에는 안 씀.
  //  행키 = 앱 품목키, MIS에만 있는 품목은 "mis:코드". 설정(날짜와 상관없음): itemCfg.subG(1포션 g)·sub(소분 칸)·misF(앱 1단위 = MIS 몇), prepCfg.invU(프랩 세는 단위)
  let invTab = "raw", invQ = "", invFilter = "all", invLoc = ""; /* invLoc: 12/31 KM "인벤토리 탭도 드라이, 워크인, 프리저" — 누르면 그 위치만, 다시 누르면 전체. 검색할 때는 모든 위치에서 */
  const invOpen = new Set(); /* 펼친 프랩 줄(프랩 id). 기본은 접힘 */
  const invDay = () => $("invDate").value || TODAY;
  const invRec = () => db["inv." + invDay()] || {};
  const invSave = (part, id, v) => {
    const r = invRec(), o = { raw: { ...(r.raw || {}) }, sub: { ...(r.sub || {}) }, prep: { ...(r.prep || {}) }, prepU: { ...(r.prepU || {}) }, panSel: { ...(r.panSel || {}) }, prepX: { ...(r.prepX || {}) }, pan: { ...(r.pan || {}) }, panD: { ...(r.panD || {}) } };
    if (v === "" || v == null || (Array.isArray(v) && !v.length)) delete o[part][id]; else o[part][id] = v;
    setKey("inv." + invDay(), { ...o, at: Date.now() });
  };
  const invF = (v) => { const a = Math.abs(v), f = a >= 10 ? 10 : a >= 0.1 ? 100 : 1000; return String(Math.round(v * f) / f); }; // 작은 값(소금 0.004PK)도 0으로 안 보이게
  // 셈 칸은 "3+2+0.5"처럼 더하기로 넣을 수 있음 (워크인 3 + 프리저 2처럼 여러 곳에 나눠 있는 품목 — 종이에 적고 더하던 일)
  const invVal = (v) => { if (v === "" || v == null) return null; const s = String(v).replace(/[\s,]/g, ""); if (!/^\+?[\d.]+(\+[\d.]+)*\+?$/.test(s)) return null; const n = s.split("+").filter(Boolean).reduce((a, x) => a + Number(x), 0); return isFinite(n) ? n : null; };
  const invBad = (v) => v !== "" && v != null && invVal(v) == null;
  const invUnitName = (it) => it.pk.stock || it.unit || "";
  // ---- MIS 실사재고등록 품목 ----
  const misStockList = () => { const s = ((db.stockProbe || {}).screens || []).find((x) => x.label === "실사재고등록"); const g = s && (s.grids || [])[0]; return g && Array.isArray(g.all) ? g.all.map(([code, name, spec, unit, mc], i) => ({ code: String(code), name, spec: spec || "", unit: unit || "", mc: mc || "", i })) : []; };
  const MIS_FOH = /주류|음료/; // MIS 중분류: 주류·음료 = FOH (11/26 실제 목록: 공산 118 · 주류 58 · 농산 21 · 육류 18 · 음료 16 · 수산 8)
  // 규격 글자에서 MIS 재고단위 1개에 든 양: "1kg/ea" → 1,000g · "30ea/판" → 30개 · "9g*1,000ea/box"(단위 BOX) → 1,000개·9,000g · "1kg*10ea/box"(단위 EA) → 1,000g
  function specContent(spec, unit) {
    const s = String(spec || "").replace(/,/g, ""), U = String(unit || "").toLowerCase();
    const toks = [...s.matchAll(/([\d.]+)\s*(kg|g|ml|l|ea|pk|개|입|can|btl)\b/gi)].map((m) => ({ v: +m[1], u: m[2].toLowerCase() }));
    const den = (/\/\s*([a-z가-힣]+)/i.exec(s) || [])[1];
    if (!toks.length) return null;
    const w = toks.find((t) => /^(kg|g|ml|l)$/.test(t.u)), gOf = (t) => (t.u === "kg" || t.u === "l" ? t.v * 1000 : t.v);
    if (den && den.toLowerCase() === U) { const cnt = toks.filter((t) => !/^(kg|g|ml|l)$/.test(t.u)).reduce((a, t) => a * t.v, 1); return { g: w ? gOf(w) * cnt : null, ea: cnt }; }
    if (toks.some((t) => t.u === U) || !den) return { g: w ? gOf(w) : null, ea: 1 };
    return null;
  }
  // 앱 재고단위 1 = MIS 재고단위 몇 → { f, how, soft(짐작) } · 모르면 null
  function misFactor(it, mr) {
    if (!it || !mr) return { f: 1, how: "" };
    const c = num(((db.itemCfg || {})[it.key] || {}).misF); if (c > 0) return { f: c, how: "설정" };
    const au = invUnitName(it).toUpperCase(), mu = mr.unit.toUpperCase(), mc = specContent(mr.spec, mr.unit);
    if (!au || au === mu) return { f: 1, how: "" }; // 단위 이름이 같으면 1:1 (kg↔kg, PK↔PK). 앱 단위가 비면 MIS 단위로 셈
    const ac = it.pk.g || it.pk.ml ? { g: it.pk.g || it.pk.ml } : it.pk.ea ? { ea: it.pk.ea } : null;
    const r4 = (v) => Math.round(v * 1e9) / 1e9; // 1/30처럼 나누어떨어지지 않는 값도 그대로 (300개 = 10판, 9.99판 아님)
    if (ac && mc && ac.g && mc.g) { const f = r4(ac.g / mc.g); return { f, how: f === 1 && au === mu ? "" : `1${au} ${won(ac.g)}g = MIS ${invF(f)}${mr.unit}` }; }
    // 12/10 KM "계란은 한팩에 30알": 앱에서 판(팩)으로 세는 품목(설정 1팩 = 30개 = MIS 1판 30개)은 1:1 — 예전엔 낱개로 보고 ÷30 (5.5판 → MIS 0.18판)
    if (ac && ac.ea > 1 && mc && mc.ea > 1 && !mc.g) { const f = r4(ac.ea / mc.ea); return { f, how: f === 1 ? `앱 1 = 1${mr.unit} (${mc.ea}개)` : `앱 1 = ${ac.ea}개 = MIS ${invF(f)}${mr.unit}` }; }
    if (mc && mc.ea > 1 && /^(EA|개)$/.test(au)) return { f: r4(1 / mc.ea), how: `1${mr.unit} = ${mc.ea}개`, soft: !ac };
    if (/^(EA|PK|CAN|BTL|단)$/.test(au) && /^(EA|PK|CAN|BTL)$/.test(mu)) return { f: 1, how: `${au} 1 = ${mr.unit} 1로 봄`, soft: true };
    return null;
  }
  const invSup = (it) => supCls(it) > 0 || catOf(it) !== "food" || /소모품|세제/.test(it.vendor || "") || /와인/.test(it.name); // 11/26 KM "FOH 품목 제외 · 소모품 세제는 제외" (주류·음료도 FOH)
  // 셀 줄: 앱 품목(BOH 식자재) + MIS에만 있는 품목. 앱 위치(드라이·워크인·프리저) 순서 = 실제로 돌며 세는 순서
  // 12/31 KM "신규식자재랑 코드 변경도 반영했어?": 코드가 여러 개인 품목(구매팀 변경 공지)은 MIS 입고현황에 가장 최근 들어온 코드·이름·단위로. 입고가 없으면 지금 발주 코드
  const invRecvMemo = new WeakMap();
  function invLastRecv(M) {
    if (invRecvMemo.has(M)) return invRecvMemo.get(M);
    const m = new Map(), from = addDays(invDay(), -62);
    Object.keys(db).forEach((k) => { const d = (/^misRecv\.(\d{4}-\d\d-\d\d)$/.exec(k) || [])[1]; if (!d || d < from || d > invDay()) return; ((db[k] || {}).rows || []).forEach((r) => { if (!r || !r.code || !(num(r.qty) > 0)) return; const c = String(r.code), o = m.get(c); if (!o || d > o.d) m.set(c, { d, name: String(r.name || ""), unit: String(r.unit || "") }); }); });
    /* 입고현황은 다음 날 아침에 읽힘 → 입고 예정일(deliv)이 된 주문도 들어온 것으로 봄 (12/31 깐양파: 그날 들어왔는데 입고 기록은 아직) */
    Object.keys(db).forEach((k) => { if (!/^misOrder\.\d{4}-\d\d-\d\d$/.test(k) || k.slice(9) < from) return; ((db[k] || {}).rows || []).forEach((r) => { if (!r || !r.code || !(num(r.qty) > 0) || !r.deliv || r.deliv > invDay()) return; const c = String(r.code), o = m.get(c); if (!o || r.deliv > o.d) m.set(c, { d: r.deliv, name: String(r.name || ""), unit: String(r.unit || "") }); }); });
    invRecvMemo.set(M, m); return m;
  }
  function invRows(M) {
    const mis = misStockList(), byCode = new Map(mis.map((r) => [r.code, r])), L = LOCS.map((x) => x[0]), rows = [], used = new Set();
    const codesOf = (it) => (it.codes && it.codes.length ? it.codes : [it.code]).map(String);
    // 11/30 KM "아몬드랑 크랜베리 어디 갔노": 발주 목록에서 숨긴 품목(itemCfg.hide)도 MIS 실사 목록에 있으면 제자리(보관 위치)에 — 예전엔 맨 아래 'MIS에만 있는 품목'으로 밀려 안 보였음.
    //  "하나 더 항목을 만들게": 목록에 없는 품목은 검색해서 [추가] → itemCfg.invAdd = 1이면 FOH·소모품·숨김이어도 넣음
    const addOn = (it) => !!((db.itemCfg || {})[it.key] || {}).invAdd;
    M.items.filter((it) => it.code && (addOn(it) || (!it.foh && !invSup(it) && (!it.hidden || codesOf(it).some((c) => byCode.has(c)))))).forEach((it) => {
      let mr = codesOf(it).map((c) => byCode.get(c)).find(Boolean) || null, name = it.name;
      if (mis.length && codesOf(it).length > 1) {
        const R = invLastRecv(M), best = codesOf(it).filter((c) => R.has(c)).sort((a, b) => (R.get(a).d < R.get(b).d ? 1 : R.get(a).d > R.get(b).d ? -1 : 0))[0];
        if (best && !(mr && mr.code === best)) { const x = byCode.get(best), v = R.get(best); mr = x || { code: best, name: v.name, spec: "", unit: v.unit, mc: mr ? mr.mc : "", i: mr ? mr.i : 9999 }; }
        if (best && best !== codesOf(it)[codesOf(it).length - 1] && R.get(best).name) name = R.get(best).name; /* 바뀐 코드면 이름도 지금 이름 */
      }
      if (!addOn(it) && mr && MIS_FOH.test(mr.mc)) return;
      if (!addOn(it) && !mr && !/[가-힣]/.test(it.name)) return; // MIS 실사 목록에 없고 이름이 영문뿐 = 와인 (Kono Arouni Sauvignon Blanc 등)
      codesOf(it).forEach((c) => used.add(c));
      const c = (db.itemCfg || {})[it.key] || {};
      rows.push({ key: it.key, it, code: mr ? mr.code : String(it.code), name, unit: invUnitName(it) || (mr ? mr.unit : ""), mis: mr, stop: !mr && /사용중단/.test(it.name), g: it.ledgerOnly ? "수불현황에만" : (LOCS.find((x) => x[0] === locOf(it)) || LOCS[0])[1], gi: it.ledgerOnly ? 7 : Math.max(0, L.indexOf(locOf(it))), ro: num(c.ro) || 999 });
      /* 12/31 KM "레드어니언도 남아있는데": 깐양파로 바뀐 뒤 남은 레드어니언은 다른 물건 → 옛 코드로 따로 셈 (바로 아래 줄) */
      const ox = mr && INV_KEEP.has(mr.code) && byCode.get(INV_KEEP.get(mr.code)); if (ox) { const q = rows[rows.length - 1]; rows.push({ key: "mis:" + ox.code, it: null, code: ox.code, name: ox.name, unit: ox.unit, mis: ox, g: q.g, gi: q.gi, ro: q.ro + 0.5, misOnly: true, stop: false }); }
    });
    // MIS 실사 목록에는 있는데 앱 목록(보이는 BOH 식자재)에 없는 품목: MIS 단위로 셈. FOH로 표시된 앱 품목은 뺌(KM)
    const fohCodes = new Set(M.items.filter((it) => (it.foh || invSup(it)) && !addOn(it)).flatMap(codesOf));
    const cur = new Set(rows.map((r) => r.code)), typed = invRec().raw || {}; /* 12/31 검증 탭에서 바로 넣은 값(FOH · 옛 코드)은 mis:코드 줄로 */
    mis.forEach((r) => { if ((used.has(r.code) || MIS_FOH.test(r.mc) || fohCodes.has(r.code)) && (cur.has(r.code) || String(typed["mis:" + r.code] ?? "") === "")) return; rows.push({ key: "mis:" + r.code, it: null, code: r.code, name: r.name, unit: r.unit, mis: r, g: "MIS에만 있는 품목", gi: 8, ro: /사용중단/.test(r.name) ? 2000 + r.i : 1000 + r.i, misOnly: true, stop: /사용중단/.test(r.name) }); });
    return rows.sort((a, b) => a.gi - b.gi || a.ro - b.ro || a.name.localeCompare(b.name, "ko"));
  }
  // 레시피 Yield로 정해지는 프랩 단위: X(레시피 1번 = Yield g), 포션(Yield ÷ 포션 수, 개수만 적힌 포션은 재료 g ÷ 수), g
  function invRecipeUnits(M, p) {
    const y = String(p.yield || ""), yg = M.yieldOf(p);
    const ingG = p.ing.reduce((a, i) => { const q = parseQty(i.w, i.v) || {}; return a + (q.g || q.ml || 0); }, 0);
    const yn = (() => { const m = /([\d.]+)\s*(portion|order|ea|개|인분)/i.exec(y); return m ? num(m[1]) : null; })();
    // 재료 일부가 개수(새우 1Pk 등)로만 적혀 있으면 재료 무게 합은 1번 분량이 아님 → X는 "레시피 1번"으로만
    const allG = p.ing.every((i) => { const q = parseQty(i.w, i.v), t = M.resolveIng(i.n); return !q || (t && t.skip) || q.g || q.ml; });
    const out = [], batch = yg || (allG ? ingG : 0) || null;
    if (batch) out.push({ u: "X", g: batch, t: `1X = ${won(batch)}g ${yg ? "(Yield)" : "(재료 합)"}` });
    else if (ingG) out.push({ u: "X", g: null, t: "1X = 레시피 1번" });
    const pg = yn ? (yg || ingG) / yn : /portion/i.test(p.name) && !yg && ingG ? ingG : null;
    if (pg) out.push({ u: "포션", g: pg, t: `1포션 = ${won(pg)}g ${yn ? (yg ? `(Yield ${won(yg)}g ÷ ${yn})` : `(재료 ${won(ingG)}g ÷ ${yn})`) : "(재료 합)"}` });
    if (batch || pg) out.push({ u: "g", g: 1, t: "" });
    return out;
  }
  // 11/29 KM "인벤토리 프랩 탭은 프랩 레시피 품목으로 · 원자재 포션류 프랩은 제외하고 진짜 프랩류들"
  //  진짜 프랩 = 지금 파는 메뉴가 쓰는 프랩 레시피 중 재료가 2가지 이상(물 포함)이고 이름이 Portion·Thawing이 아닌 것. 원자재 하나를 썰거나 나눠 담거나 녹인 것(포션·슬라이스·찹·또잉)은 원자재로 셈
  //  매장이 따로 정하면 그대로: prepCfg[레시피 이름].inv = true(넣기) / false(빼기)
  function invPrepReal(p) { const c = ((db.prepCfg || {})[p.name] || {}).inv; return c === true || c === false ? c : p.ing.length >= 2 && !/portion|thawing/i.test(p.name); }
  function invPreps(M) {
    const g = dayGross(TODAY, false).v;
    const sheetOf = new Map(); M.prepSheet.forEach((x) => { const f = prepPdfOf(M, x); if (f && !sheetOf.has(f.name)) sheetOf.set(f.name, x); }); /* 프랩 시트에 같은 프랩이 있으면 그 이름·번호로 보여 줌 */
    const real = M.livePrep.filter(invPrepReal);
    const list = real.length ? real.map((p) => { const sh = sheetOf.get(p.name); return { name: sh ? sh.name : PREP_KO[p.name.toLowerCase()] || p.name, code: (sh && sh.code) || p.code || "", pdf: p }; })
      : M.prepSheet.length ? M.prepSheet.map((x) => ({ name: x.name, code: x.code || "" })) : M.prep.map((p) => ({ name: p.short || p.name, code: p.code || "" })); /* 프랩 레시피가 아직 없으면 예전대로 프랩 시트 */
    return list.map((x) => {
      const pdf = x.pdf || prepPdfOf(M, x);
      const opts = pdf ? invRecipeUnits(M, pdf) : [];
      // 레시피로 단위를 못 정하면(As needed 등) 프랩 탭 단위 그대로
      const ex = opts.length ? null : prepExpect(M, x.name, x.code, g, pdf);
      if (!opts.length && ex) opts.push({ u: ex.unit, g: null, t: `프랩 탭 단위${ex.label && ex.label !== ex.unit ? ` (${ex.label})` : ""}`, label: ex.label || ex.unit });
      const want = pdf && ((db.prepCfg || {})[pdf.name] || {}).invU;
      const def = (opts.find((o) => o.u === want) || (pdf && /portion/i.test(pdf.name) && opts.find((o) => o.u === "포션")) || opts[0] || {}).u || "";
      return { ...x, id: (x.code ? x.code + " " : "") + x.name, pdf, opts, def };
    }).filter((x) => !real.length || x.opts.length); /* 레시피에서 고른 목록은 셀 단위가 없는 것(피자 팬 코팅 등)을 뺌 */
  }
  // 프랩 수량(그 단위) → 원재료
  function invPrepRaw(M, x, n, u) {
    if (!x.pdf || !(n > 0)) return null;
    const o = x.opts.find((k) => k.u === u);
    if (o && o.g != null) return u === "X" ? M.prepToRaw(x.pdf, n, "X") : M.prepToRaw(x.pdf, n * o.g, "g");
    return M.prepToRaw(x.pdf, n, u);
  }
  // 11/29 KM "접기 상태 기본으로 · 아래 3x2 카드 6개: 서드팬 식스팬 나인팬 / 드레인 드레인 드레인 · 프랩 아이템 품목별로"
  // 11/30 KM(사진: 카드마다 빈 팬 무게를 재서 넣어 봄) "품목마다 적는 게 아니라 카드 체크 선택 · 저 데이터 고정"
  //  → 팬 무게는 KM이 잰 값으로 고정(아래 PAN_TARE, 6/4인치 고르기 없앰). 카드는 무게 칸이 아니라 '이 프랩이 담긴 팬' 고르기(하나, 다시 누르면 풂).
  //  팬을 고르면 그 줄 칸 하나에 팬째 저울 무게(g)를 넣음 → 팬 무게를 빼고 프랩 g → 레시피 일드로 원재료. 같은 팬 여러 개면 "1250+980"(개수만큼 뺌).
  //  고른 팬은 그 프랩에 기억(prepCfg[레시피].pan) → 다음 인벤토리에도 그대로. 그날 기록은 inv.<날짜>.panSel = { 프랩id: 카드 }
  //  11/30 KM "BMP 작은 거 370g · BMP 큰 거 590g · 매드오일 매드스탁 갈릭브이용 해당" → 이 셋은 BMP 두 가지만, 나머지 프랩은 호텔팬 6가지
  const PAN_TARE = { t: 396, s: 246, n: 110, td: 472, sd: 280, nd: 132, bs: 370, bl: 590 }; // g, 12/31 KM이 준 팬 무게표(1/3·1/6 = 6인치, 1/9 = 4인치). 그 전엔 11/30에 잰 값 388·213·96·473·245·117
  const PAN_CARDS = [["t", "서드팬"], ["s", "식스팬"], ["n", "나인팬"], ["td", "서드 + 드레인"], ["sd", "식스 + 드레인"], ["nd", "나인 + 드레인"]], BMP_CARDS = [["bs", "BMP 작은 것"], ["bl", "BMP 큰 것"]];
  const BMP_PREPS = new Set(["Mad Oil", "Mad Stock", "Garlic Bouillon"]);
  const panCardsOf = (x) => (x.pdf && BMP_PREPS.has(x.pdf.name) ? BMP_CARDS : PAN_CARDS);
  const panSelOf = (rec, x) => { const ok = (c) => c && panCardsOf(x).some(([k]) => k === c); const t = (rec.panSel || {})[x.id]; if (t === "-") return ""; if (ok(t)) return t; const c = x.pdf && ((db.prepCfg || {})[x.pdf.name] || {}).pan; return ok(c) ? c : ""; };
  function invPan(rec, x) {
    const sel = panSelOf(rec, x), raw = (rec.prep || {})[x.id] ?? "";
    if (!sel) return { sel: "", g: 0, any: false, bad: false };
    const tare = PAN_TARE[sel], ok = raw !== "" && invVal(raw) != null, terms = ok ? String(raw).replace(/[\s,]/g, "").split("+").filter(Boolean).map(Number) : [];
    const light = terms.some((v) => v <= tare), g = ok && !light ? terms.reduce((a, v) => a + v - tare, 0) : 0;
    return { sel, t: (panCardsOf(x).find(([c]) => c === sel) || [, ""])[1], tare, n: terms.length, g, light, any: raw !== "", bad: light };
  }
  // 11/30 KM "라인에 세팅된 거는?" → "하나 더 항목을 만들게 해 줘야지": 같은 프랩에 [+ 항목 추가]로 줄을 더 만듦(라인 나인팬 등).
  //  더한 줄 = 팬 하나 고르기 + 팬째 무게(g) → 팬 무게를 빼고 더함. 저장 inv.<날짜>.prepX[프랩id] = [{ c: 카드, w: "396" }, …]
  function invExtra(rec, x) {
    const cs = panCardsOf(x);
    return (((rec.prepX || {})[x.id]) || []).map((e, i) => {
      const c = cs.some(([k]) => k === (e && e.c)) ? e.c : cs[0][0], tare = PAN_TARE[c], raw = String((e && e.w) ?? ""), ok = raw !== "" && invVal(raw) != null, w = ok ? invVal(raw) : 0;
      const light = ok && w <= tare, bad = (raw !== "" && !ok) || light;
      return { i, c, t: (cs.find(([k]) => k === c) || [, c])[1], tare, raw, g: ok && !light ? w - tare : 0, light, bad, any: raw !== "" };
    });
  }
  // 프랩 한 줄: 팬을 골랐으면 칸 = 팬째 저울 무게(g) → 팬을 뺀 g, 아니면 칸 = 그 단위 수량(X·포션·g) → 원재료. 더한 항목(팬째 g)은 팬 무게를 빼고 더함
  function invPrepSum(M, x, rec) {
    const pan = invPan(rec, x), v = invVal((rec.prep || {})[x.id]), u = (rec.prepU || {})[x.id] || x.def, ex = invExtra(rec, x), exG = ex.reduce((a, e) => a + e.g, 0);
    const parts = [pan.sel ? (pan.g > 0 ? invPrepRaw(M, x, pan.g, "g") : 0) : v > 0 ? invPrepRaw(M, x, v, u) : 0, exG > 0 ? invPrepRaw(M, x, exG, "g") : 0].filter((q) => q !== 0);
    let m = null, fail = false; const miss = [];
    parts.forEach((q) => { if (!q) { fail = true; return; } m = m || new Map(); q.forEach((val, k) => m.set(k, (m.get(k) || 0) + val)); if (q.miss) miss.push(...q.miss); });
    if (m) m.miss = [...new Set(miss)];
    const pos = (pan.sel ? pan.g > 0 : v > 0) || exG > 0, exBad = ex.some((e) => e.bad);
    return { n: v, u, pan, ex, exG, exBad, has: v != null || ex.some((e) => e.any), pos, m: pos && !fail ? m : null, miss: m ? m.miss : [] };
  }
  // 소분(원자재를 포션으로 나눠 둔 것)의 1포션 g: 매장 설정 → 라인 레시피에서 그 품목을 가장 많이 쓰는 g → 자기 자신을 원재료로 하는 포션 프랩
  function invSubG(M, it) {
    const c = num(((db.itemCfg || {})[it.key] || {}).subG); if (c > 0) return { g: c, src: "설정" };
    const cnt = new Map(), ea = new Map(), bump = (m, k, w) => m.set(k, (m.get(k) || 0) + w);
    // 1) 라인 레시피가 그 품목을 바로 쓰는 양 (감자튀김 200g, 판도우 1ea)
    M.line.forEach((r) => r.ing.forEach((i) => { const t = M.resolveIng(i.n), q = parseQty(i.w, i.v); if (!t || t.kind !== "item" || t.id !== it.key || !q) return; if (q.g) bump(cnt, q.g, 1); else if (q.ea) bump(ea, q.ea, 1); }));
    // 2) 원재료 하나를 나눠 담는 포션 프랩(고르곤졸라 포션·핑거립 포션·마늘쫑 포션)을 라인 레시피가 쓰는 양 = 그 원재료 1포션 (고르곤졸라 45g·23g)
    M.prep.forEach((p) => {
      const cf = (db.prepCfg || {})[p.name] || {}, ts = p.ing.map((i) => M.resolveIng(i.n)).filter((t) => t && !t.skip);
      const raw = cf.raw || (ts.length === 1 && ts[0].kind === "item" ? ts[0].id : null); if (raw !== it.key) return;
      M.line.forEach((r) => r.ing.forEach((i) => { const t = M.resolveIng(i.n), q = parseQty(i.w, ""); if (t && t.kind === "prep" && t.id === p.name && q && q.g) bump(cnt, q.g, 1); }));
      const u = invRecipeUnits(M, p).find((o) => o.u === "포션"); if (u && u.g) bump(cnt, Math.round(u.g), 2);
    });
    const top = [...cnt].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0], topEa = [...ea].sort((a, b) => b[1] - a[1])[0];
    // 낱개로 쓰는 품목(판도우·새우·통감자·잠봉 등)은 개수로 셈: 1개 = 재고단위의 1/(한 단위에 든 개수)
    if ((!top || (topEa && topEa[1] > top[1])) && it.pk.ea > 1) return { ea: 1, src: "낱개" };
    return top ? { g: top[0], src: "레시피" } : null;
  }
  const invPer = (it) => it.pk.g || it.pk.ml || num(((db.itemCfg || {})[it.key] || {}).unitG) || null; // 재고단위 1개 g (앱에 없으면 매장이 넣은 itemCfg.unitG)
  // 앱 예상 재고(발주 계산과 같은 estStock): 센 값이 예상과 크게 다르면 "확인"(44↔4 같은 오타·단위 착오 잡기). 오늘 세는 것만
  const invExpMemo = new WeakMap();
  function invExpected(M) {
    if (invDay() !== TODAY) return new Map();
    if (invExpMemo.has(M)) return invExpMemo.get(M);
    const m = new Map();
    M.items.forEach((it) => { if (it.hidden || it.foh) return; try { const e = estStock(it, TODAY); if (e && !e.unk && !e.old && isFinite(e.v)) m.set(it.key, Math.max(0, e.v)); } catch (e) {} }); /* 12/31: 센 지 8일 넘은 예상은 거칠어서 '차이 큼' 표시에 안 씀 */
    invExpMemo.set(M, m); return m;
  }
  const invOff = (t, e) => e != null && t != null && Math.abs(t - e) > Math.max(1.5, e * 0.6) && !(t === 0 && e < 1); // 예상과 차이 큼
  // 11/30: 숨긴 품목이 'MIS에만 있는 품목'(키 mis:코드)에서 제 품목 줄로 옮겨 오면서, 그 전에 넣은 값(mis:코드)을 잃지 않게 — 품목 키에 값이 없으면 mis:코드 값
  /* 12/31 KM "라인에도 있고 드라이에도 있고 · + 버튼 작게 · 추가하면 바로 아래 한 줄 더": 원자재 한 품목을 여러 위치에서 셈.
     시트에는 한 칸에 "2.3 + 1"(띄운 더하기 = 줄 나눔)로 남겨 합계·쿠리·예전 화면이 그대로 더함. 띄우지 않은 "3+2"는 한 칸 안의 더하기.
     아직 숫자를 안 넣은 빈 줄은 이 폰에서만 기억(invDraft) */
  const invDraft = new Map(), invAlias = new Map(), invJoin = (a) => a.map((x) => String(x).trim()).filter(Boolean).join(" + ");
  const invParts = (key) => { const o = invRec().raw || {}, v = String(o[key] ?? o[invAlias.get(key)] ?? ""), d = invDraft.get(invDay() + "|" + key); return d && invJoin(d) === v ? d.slice() : v.split(" + "); };
  const invPartsSave = (key, a) => { invDraft.set(invDay() + "|" + key, a); const v = invJoin(a), o = invRec().raw || {}; if (String(o[key] ?? o[invAlias.get(key)] ?? "") !== v) invSave("raw", key, v); };
  const invRawOf = (rec, r) => { const o = rec.raw || {}; return o[r.key] ?? (r.it && r.code ? o["mis:" + r.code] : undefined); };
  // ---- 12/31 KM "프랩탭 누르면 사진 전송 - 인식 - 환산 - 아래 환산량 나오고 합계로 계산 · 인식이나 확인 필요한 건 아래 카드에 수기 입력" ----
  //  사진(손으로 적은 재고표) → 서버 invphoto: 클로드는 글자를 읽고 품목 번호만 고름. 팬 무게 빼기 · 레시피 환산 · 합계는 아래 코드.
  //  저장: 시트 invPh.<날짜> = { 줄id: { n: 적힌 이름, to: 대상, q: [{ c: 팬, v: 수, u: 단위 }], ok: 1(합계에 넣음), why: AI가 못 정한 까닭 } }. 사진은 저장 안 함
  //  대상: "p:프랩id" · "x:레시피 이름"(인벤토리 목록 밖 프랩) · "r:원자재 키". KM이 카드에서 고친 이름은 invNames 에 기억 → 다음 사진부터 그대로
  //  팬 무게: 12/31 KM이 준 팬 무게표 그대로(BMP만 11/30 KM 값). 표에 없는 것(1/9 2인치 등)이나 깊이를 안 적은 것은 카드로 묻는다
  const PH_PANS = [["", "팬 없음", 0], ["94", "1/9 4인치", 110], ["94d", "1/9 4인치 드레인", 132], ["9m", "1/9 메탈", 168], ["66", "1/6 6인치", 246], ["66d", "1/6 6인치 드레인", 280], ["64", "1/6 4인치", 152], ["64d", "1/6 4인치 드레인", 184], ["6m", "1/6 메탈", 308], ["36", "1/3 6인치", 396], ["36d", "1/3 6인치 드레인", 472], ["34", "1/3 4인치", 300], ["34d", "1/3 4인치 드레인", 378], ["3m", "1/3 메탈", 478], ["26", "1/2 6인치", 568], ["26d", "1/2 6인치 드레인", 724], ["24", "1/2 4인치", 476], ["24d", "1/2 4인치 드레인", 630], ["2m", "1/2 메탈", 670], ["F6", "Full 6인치", 1192], ["F6d", "Full 6인치 드레인", 1566], ["F4", "Full 4인치", 916], ["F4d", "Full 4인치 드레인", 1288], ["bs", "BMP 작은 것", 370], ["bl", "BMP 큰 것", 590], ["?", "모르는 팬", 0]];
  const INV_KEEP = new Map([["340000116", "340000142"]]); // 새 코드 → 아직 따로 세는 옛 코드 (깐양파 → 레드어니언)
  const PH_UNITS = [["g", "g"], ["kg", "kg"], ["PK", "PK·통"], ["EA", "낱개"], ["BOX", "박스"], ["X", "X"], ["포션", "포션"], ["팬", "팬(개)"]];
  const phKey = () => "invPh." + invDay(), phRows = () => Object.entries(db[phKey()] || {}).filter(([k, r]) => k !== "_at" && r && Array.isArray(r.q)).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const phDraft = new Map(); /* 고치는 중인 줄: id → { to, q } (이 폰에서만) */
  let phBusy = false, phErr = "", phMan = false;
  const phNorm = (t) => String(t || "").replace(/[^가-힣a-z0-9]/gi, "").toLowerCase();
  const phTMemo = new WeakMap();
  function phTargets(M) {
    if (phTMemo.has(M)) return phTMemo.get(M);
    const T = new Map(), inv = invPreps(M), seen = new Set(inv.map((x) => x.pdf && x.pdf.name));
    inv.forEach((x) => { if (x.pdf) T.set("p:" + x.id, { t: x.name, x, g: "프랩" }); });
    M.livePrep.forEach((p) => { if (seen.has(p.name)) return; const o = invRecipeUnits(M, p); if (o.length) T.set("x:" + p.name, { t: PREP_KO[p.name.toLowerCase()] || p.short || p.name, x: { pdf: p, opts: o }, g: "프랩" }); });
    invRows(M).forEach((r) => T.set("r:" + r.key, { t: r.name, r, g: "원자재" }));
    phTMemo.set(M, T); return T;
  }
  // 줄 → 원자재 양: { m: Map(원자재 키 → 재고단위), g: 순 무게 합, bad: 못 바꾼 까닭, miss: 빠진 재료 }
  function phConv(M, row) {
    const tg = phTargets(M).get(row.to), m = new Map(), miss = new Set(); let g = 0, bad = "";
    if (!tg) return { m, g, bad: "어느 품목인지 골라 주세요", miss: [] };
    const no = (t) => { bad = bad || t; }, add = (q) => { if (!q) return no("레시피로 바꾸지 못해요 · 원자재를 골라 주세요"); q.forEach((v, k) => m.set(k, (m.get(k) || 0) + v)); (q.miss || []).forEach((x) => miss.add(x)); if (!q.size) no("레시피로 바꾸지 못해요 · 원자재를 골라 주세요"); };
    if (!row.q.length) no("양을 적어 주세요");
    row.q.forEach((a) => {
      const v = Number(a.v), u = a.u, pan = PH_PANS.find((x) => x[0] === (a.c || ""));
      if (String(a.v ?? "").trim() === "" || !isFinite(v) || v < 0) return no("양을 적어 주세요");
      if (u === "g" || u === "kg") {
        if (a.c === "?" || !pan) return no("팬 무게를 몰라요 · 팬을 고르거나 팬 뺀 g으로");
        const w = u === "kg" ? v * 1000 : v; if (pan[0] && w < pan[2] * 0.95) return no(`빈 팬(${pan[2]}g)보다 가벼워요`);
        const n = Math.max(0, w - pan[2]); /* 12/31 KM "팬 무게는 내가 적은 기준으로, 조금 적을 수도 있음": 5% 안에서 가벼우면 거의 빈 팬 = 0g */ g += n;
        if (tg.x) return add(invPrepRaw(M, tg.x, n, "g"));
        const per = tg.r.it ? invPer(tg.r.it) : /^kg$/i.test(tg.r.unit || "") ? 1000 : 0; if (!per) return no(`1${tg.r.unit || "개"} 무게를 몰라요 · PK나 낱개로`);
        return m.set(tg.r.key, (m.get(tg.r.key) || 0) + n / per);
      }
      if (tg.x) {
        if (u === "X") return add(invPrepRaw(M, tg.x, v, "X"));
        if (u === "포션" || u === "EA") return tg.x.opts.some((o) => o.u === "포션") ? add(invPrepRaw(M, tg.x, v, "포션")) : no("1포션 g을 몰라요 · g이나 X로");
        if (u === "팬") { const k = /([\d.]+)\s*X\s*=\s*1\/([369])\s*팬\s*(?:([\d.]+)\s*개|(절반))/.exec(((db.prepCfg || {})[tg.x.pdf.name] || {}).memo || ""), want = k && k[2]; if (!k || (a.c || "")[0] !== want) return no("팬 하나에 몇 g인지 몰라요 · 무게나 X로"); return add(invPrepRaw(M, tg.x, (v * Number(k[1])) / (k[4] ? 0.5 : Number(k[3])), "X")); }
        return no("프랩은 g · X · 포션으로");
      }
      const U = String(tg.r.unit || "").toUpperCase(), ea = tg.r.it ? num(tg.r.it.pk.ea) : 0, put = (n) => m.set(tg.r.key, (m.get(tg.r.key) || 0) + n);
      if (u === "BOX") { /* 12/31 KM 재고표 "김치볶음밥 1Box": 한 박스에 몇 개인지는 MIS 규격(300g*25ea/box)에서 */
        if (U === "BOX") return put(v); const k = /\*\s*([\d.]+)\s*[a-z]+\s*\/\s*box/i.exec((misStockList().find((x) => x.code === tg.r.code) || {}).spec || ""); return k && Number(k[1]) > 0 ? put(v * Number(k[1])) : no("한 박스에 몇 개인지 몰라요 · PK나 낱개로"); }
      if (u === "PK") return /^(PK|EA|CAN|BTL|단)$/.test(U) ? put(v) : no(`${tg.r.unit || "이 단위"}로 세는 품목 · g이나 낱개로`);
      if (u === "EA") return ea > 1 ? put(v / ea) : /^(EA|CAN|BTL)$/.test(U) ? put(v) : no("한 팩에 몇 개인지 몰라요 · PK나 g으로");
      if (u === "포션") { const s = tg.r.it && invSubG(M, tg.r.it), per = tg.r.it && invPer(tg.r.it); return s && s.g && per ? put((v * s.g) / per) : no("1포션 g을 몰라요 · g으로"); }
      no("원자재는 g · PK · 낱개로");
    });
    return { m, g, bad, miss: [...miss] };
  }
  const phIn = (M, r) => { const c = phConv(M, r); return r.ok && !c.bad ? c : null; };
  // 서버가 준 글(줄마다 "적힌 글<탭>번호<탭>양<탭>확실|까닭") → 줄
  function phParse(text, keys, T) {
    return String(text || "").split("\n").map((l) => l.split("\t").map((x) => x.trim())).filter((a) => a.length >= 3 && a[0]).map(([n, no, amt, sure]) => {
      let bad = "";
      const q = String(amt).split(/\s\+\s/).map((t) => {
        const k = /^(?:(1\/[2369]|Full|BMP작은것|BMP큰것|기타)(?:\s+(\d+)인치)?(\s+드레인)?(\s+메탈)?\s+)?([\d.,]+)\s*(g|kg|ml|l|pk|ea|box|x|포션|팬)$/i.exec(t.trim().replace(/^(?!1\/|full|BMP)\D*?[가-힣][^\d+]*(?=[\d.,]+\s*(?:g|kg|ml|l)$)/i, "기타 "));
        if (!k || !isFinite(Number(k[5].replace(/,/g, "")))) { bad = "양을 또렷이 못 읽었어요"; return { c: "", v: "", u: "g" }; }
        const f = k[1] && /^(1\/|full)/i.test(k[1]) ? k[1].replace("1/", "").replace(/full/i, "F") : "", dep = k[4] ? "m" : (k[2] || (f === "9" ? "4" : "")) + (k[3] ? "d" : "");
        let c = !k[1] ? "" : f ? f + dep : k[1] === "BMP작은것" ? "bs" : k[1] === "BMP큰것" ? "bl" : "?";
        if (f && !PH_PANS.some((x) => x[0] === c)) { /* 표에 없는 깊이 · 깊이를 안 적음. 팬 개수(팬 단위)는 무게를 안 빼니 깊이가 없어도 됨 */
          if (/^팬$/.test(k[6])) c = f + "6"; else { bad = bad || (k[2] ? `${k[1]} ${k[2]}인치 팬 무게를 몰라요 · 팬을 고르거나 팬 뺀 g으로` : "팬 깊이(4 · 6인치)를 골라 주세요"); c = "?"; }
        }
        const u = { ml: "g", l: "kg", pk: "PK", ea: "EA", box: "BOX", x: "X" }[k[6].toLowerCase()] || k[6].toLowerCase();
        return { c, v: k[5].replace(/,/g, ""), u };
      });
      const known = (db.invNames || {})[phNorm(n)], to = (known && known.to) || keys[Number(no) - 1] || "", why = bad || ((known && !/^수/.test(sure)) || sure === "확실" ? "" : (/^이름/.test(sure) && T ? String(sure).replace(/(\d{1,3})번?/g, (m, x) => { const t = T.get(keys[x - 1]); return t ? (t.x ? "프랩 " : "") + t.t : m; }).replace(/프랩 프랩/g, "프랩") : String(sure || "")).replace(/^(이름|수):\s*/, (m, k) => (k === "수" ? "수 확인: " : "")).slice(0, 90) || "이름을 확인해 주세요");
      return { n: n.slice(0, 40), to, q, why };
    });
  }
  // 12/31 KM "정확해야해 100프로": 서버가 한 장을 따로 두 번 읽음 → 품목·양이 둘 다 같은 줄만 바로 넣고, 다르거나 한쪽만 읽은 줄은 체크 필요로
  let phPg = {}; const renderInvPh = () => { if (!$("v-inv").hidden && invTab === "prep") renderInv(); };
  function phMerge(A, B, M) {
    if (!B.length) return A;
    const T = phTargets(M), qs = (r) => JSON.stringify(r.q), nm = (r) => (T.get(r.to) || {}).t || "모름", used = new Set(), at = new Map();
    const pick = (test) => A.forEach((a, i) => { if (at.has(i)) return; let best = -1; B.forEach((b, j) => { if (!used.has(j) && test(a, b, i, j) && (best < 0 || Math.abs(i - j) < Math.abs(i - best))) best = j; }); if (best >= 0) { at.set(i, best); used.add(best); } });
    const near = (i, j) => Math.abs(i - j) <= 4; pick((a, b) => a.to === b.to && qs(a) === qs(b)); pick((a, b, i, j) => near(i, j) && qs(a) === qs(b)); pick((a, b, i, j) => near(i, j) && ((a.to && a.to === b.to) || phNorm(a.n) === phNorm(b.n)));
    const out = A.map((a, i) => {
      const b = B[at.get(i)]; if (!b) return { ...a, why: a.why || "두 번 가운데 한 번만 읽힌 줄이에요" };
      if (qs(a) !== qs(b)) return { ...a, why: `두 번 읽은 양이 달라요: ${phAmtTxt(a)} · ${phAmtTxt(b)}` };
      if (a.to !== b.to) return { ...a, why: `품목이 ${nm(a)} · ${nm(b)} 중 어느 것인지 골라 주세요` };
      return { ...a, why: a.why && b.why ? a.why : "" };
    });
    B.forEach((b, j) => { if (!used.has(j)) out.splice(Math.min(j, out.length), 0, { ...b, why: b.why || "두 번 가운데 한 번만 읽힌 줄이에요" }); });
    return out;
  }
  // 12/31 KM "전송 버튼 아래 로딩바 100%": 단계마다 정해진 % 사이를 천천히 채우고, 끝나면 100%. 뒤로 가지 않음
  const ivB = { reg: { id: "", v: 0 }, ph: { id: "", v: 0 } }; let ivT = 0;
  function ivPct(k, id, lo, hi, tau, txt) { const b = ivB[k]; if (b.id !== id) Object.assign(b, { id, v: 0, lo: -1, end: 0 }); if (b.lo !== lo) Object.assign(b, { lo, at: Date.now() }); Object.assign(b, { hi, tau, txt }); return ivBar(k); }
  function ivNow(b) { return (b.v = Math.max(b.v, Math.floor(b.lo + (b.hi - b.lo) * (1 - Math.exp(-(Date.now() - b.at) / b.tau))))); }
  function ivBar(k) {
    const b = ivB[k], v = ivNow(b); clearInterval(ivT);
    ivT = setInterval(() => { const els = document.querySelectorAll("#invBody .iv-bar"); if (!els.length) { clearInterval(ivT); return; } els.forEach((e) => { const n = ivNow(ivB[e.dataset.k]); e.style.setProperty("--p", n / 100); e.setAttribute("aria-valuenow", n); e.querySelector("b").textContent = n + "%"; }); }, 400);
    return `<div class="iv-bar" data-k="${k}" role="progressbar" aria-label="진행" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}" style="--p:${v / 100}"><i><s></s></i><p><b>${v}%</b><span>${esc(b.txt)}</span></p></div>`;
  }
  async function phSend(files) {
    const fs = [...(files || [])].filter((f) => /^image\//.test(f.type) || /\.(heic|heif|jpe?g|png|webp)$/i.test(f.name || "")); if (!fs.length || phBusy) return;
    const key = phKey(), M = model(), T = phTargets(M), keys = [...T.keys()]; phBusy = true; phErr = ""; phPg = { id: "p" + Date.now(), i: 0, n: fs.length, done: 0 }; renderInv();
    try {
      if (fs.length > 3) throw new Error("사진은 한 번에 3장까지예요");
      const pics = []; for (const f of fs) { try { pics.push(await chatShrink(f, 2400)); } catch (e) { throw new Error("이 사진은 열 수 없어요 · 화면 캡처로 보내 주세요"); } }
      const list = keys.map((k) => { const t = T.get(k); return (t.x ? "프랩 " : "원자재 ") + t.t; });
      for (let i = 0; i < pics.length; i++) { phPg.i = i; phPg.go = 1; renderInvPh(); // 한 장씩(답이 길어 끊기지 않게). 앞 장은 바로 저장
        const ask = () => apiCall({ action: "invphoto", imgs: [{ t: pics[i].t, d: pics[i].d }], list }), d = await ask().catch((e) => { if (e && (e.name === "SyntaxError" || e.name === "TypeError" || /^HTTP/.test(e.message))) return new Promise((ok) => setTimeout(ok, 2000)).then(ask).catch((e2) => { throw e2.name === "SyntaxError" || e2.name === "TypeError" || /^HTTP/.test(e2.message) ? new Error("서버가 잠깐 바빠요 · 조금 뒤 사진을 다시 보내 주세요") : e2; }); throw e; }), rows = phMerge(phParse(d.text, keys, T), phParse(d.text2, keys, T), M);
        if (!rows.length) { phErr = `${fs.length > 1 ? i + 1 + "번째 " : ""}사진에서 재고 줄을 못 찾았어요 · 밝은 곳에서 다시 찍어 주세요`; continue; }
        if (d.cut) phErr = "줄이 많아 끝까지 못 읽었어요 · 나눠 찍어 주세요"; else if (d.one) { rows.forEach((r) => { r.why = r.why || "한 번만 읽었어요 · 맞는지 봐 주세요"; }); phErr = "두 번째 확인을 못 했어요 · 줄마다 보고 넣거나 사진을 다시 보내 주세요"; }
        const cur = { ...(db[key] || {}) }, amt = (r) => JSON.stringify(r.q.map((a) => [Number(a.v), a.u]));
        rows.forEach((r) => { /* 같은 사진을 다시 보냄: 아직 합계에 안 넣은 같은 이름·같은 양의 줄은 새로 읽은 줄로 바꿈 */ const k = Object.keys(cur).find((k) => { const o = cur[k]; return k !== "_at" && o && o.q && !o.ok && !phDraft.has(k) && amt(o) === amt(r) && ((r.to && o.to === r.to) || phNorm(o.n) === phNorm(r.n)); }); if (k) delete cur[k]; });
        const sig = (r) => r.to + JSON.stringify(r.q), old = new Set(Object.values(cur).filter((r) => r && r.q).map(sig)), id = Date.now().toString(36);
        rows.forEach((r, j) => { const dup = r.to && old.has(sig(r)), c = phConv(M, r), tg = T.get(r.to); if (dup) r.why = "똑같은 줄이 이미 있어요 · 다른 것이면 넣기"; else if (!r.why && tg && tg.r && tg.r.it && num(tg.r.it.pk.ea) > 1 && /^EA$/i.test(tg.r.unit || "") && r.q.some((a) => a.u === "EA")) r.why = "통 수인지 낱개인지 골라 주세요"; cur[`${id}-${String(j).padStart(3, "0")}`] = { ...r, ...(r.why || c.bad ? {} : { ok: 1 }) }; });
        setKey(key, cur);
      }
    } catch (e) { phErr = String((e && e.message) || "사진을 보내지 못했어요 · 다시 눌러 주세요"); }
    if (!phErr) { phPg.done = 1; renderInvPh(); await new Promise((r) => setTimeout(r, 700)); }
    phBusy = false; renderInvPh();
  }
  function phOptions(M) { const T = phTargets(M), by = (g) => [...T].filter(([, t]) => t.g === g).sort((a, b) => a[1].t.localeCompare(b[1].t, "ko")).map(([k, t]) => `<option value="${esc(k)}">${esc(t.t)}</option>`).join(""); return `<option value="">품목 고르기</option><optgroup label="프랩">${by("프랩")}</optgroup><optgroup label="원자재">${by("원자재")}</optgroup>`; }
  const phOutTxt = (M, m) => [...m].map(([k, v]) => { const it = M.items.find((i) => i.key === k), r = it ? null : (phTargets(M).get("r:" + k) || {}).r; return `${esc(it ? it.name : r ? r.name : k)} <b>${invF(v)}${esc(it ? invUnitName(it) : r ? r.unit : "")}</b>`; }).join(" · ");
  const phAmtTxt = (r) => r.q.map((a) => { const p = PH_PANS.find((x) => x[0] === (a.c || "")); return `${a.c && p ? p[1] + " " : ""}${a.v}${a.u === "EA" ? "개" : a.u}`; }).join(" + ");
  function phHtml(M) {
    const rows = phRows(), T = phTargets(M), todo = [], done = [];
    rows.forEach(([id, r]) => { const c = phIn(M, r); (c && !phDraft.has(id) ? done : todo).push([id, r, c]); });
    const card = ([id, r]) => {
      const d = phDraft.get(id) || { to: r.to, q: r.q }, c = phConv(M, d), why = phDraft.has(id) ? c.bad : r.why || c.bad;
      const sel = (list, v) => list.map((x) => `<option value="${esc(x[0])}"${x[0] === v ? " selected" : ""}>${esc(x[1])}</option>`).join("");
      return `<div class="ph-card" data-ph="${esc(id)}"><div class="ph-top"><b>${esc(r.n || "직접 추가")}</b><button type="button" class="inv-xdel" data-phdel aria-label="${esc(r.n)} 줄 지우기">×</button></div><p class="ph-why">${why ? esc(why) : c.m.size ? phOutTxt(M, c.m) : ""}</p>` +
        `<select class="ph-to" data-phf="to" data-v="${esc(d.to || "")}" aria-label="품목"></select>` +
        d.q.map((a, i) => `<div class="ph-q"><select data-phf="c" data-i="${i}" aria-label="팬">${sel(PH_PANS, a.c || "")}</select><input type="text" inputmode="decimal" autocomplete="off" placeholder="양" data-phf="v" data-i="${i}" value="${esc(String(a.v ?? ""))}" aria-label="양"><select data-phf="u" data-i="${i}" aria-label="단위">${sel(PH_UNITS, a.u)}</select></div>`).join("") +
        `<div class="ph-act"><button type="button" data-phmore>+ 한 줄 더</button><button type="button" class="on" data-phok>합계에 넣기</button></div></div>`;
    };
    const line = ([id, r, c]) => { const t = (T.get(r.to) || {}).t || ""; return `<button type="button" class="ph-row" data-phedit="${esc(id)}"><span class="ph-n">${esc(t)}<small>${esc([phNorm(t) === phNorm(r.n) ? "" : r.n, phAmtTxt(r)].filter(Boolean).join(" · "))}</small></span><span class="ph-g">${c.g ? won(Math.round(c.g)) + "g" : ""}</span><span class="ph-out">${phOutTxt(M, c.m)}${c.miss.length ? ` <b class="inv-bad">빠진 재료: ${c.miss.map(esc).join(", ")}</b>` : ""}</span></button>`; };
    return `<label class="inv-cta ph-cta${phBusy ? " busy" : ""}">${phBusy ? "사진 읽는 중…" : "재고 입력"}<small>${phBusy ? "앱을 켜 두세요" : "재고표 사진 → 원자재로 바꿔 합계에"}</small><input type="file" id="phFile" accept="image/*" multiple${phBusy ? " disabled" : ""}></label>` + (phBusy ? ivPct("ph", phPg.id, phPg.done ? 100 : phPg.go ? Math.round(5 + 90 * phPg.i / phPg.n) : 1, phPg.done ? 100 : phPg.go ? Math.round(5 + 90 * (phPg.i + 1) / phPg.n) : 5, 9e3, phPg.done ? "다 읽었어요" : phPg.go ? `${phPg.n > 1 ? `${phPg.i + 1}/${phPg.n}장 ` : ""}두 번 읽어 맞춰 보는 중` : "사진 여는 중") : "") +
      (phErr ? `<p class="ph-err" role="alert">${esc(phErr)}</p>` : "") +
      (todo.length ? `<div class="inv-h"><span>체크 필요</span><small>${todo.length}</small></div>${todo.map(card).join("")}` : "") +
      (done.length ? `<div class="inv-h"><span>환산한 것</span><small>${done.length}</small></div>${done.map(line).join("")}` : "") +
      `<div class="ph-foot"><button type="button" class="inv-xadd" data-phnew>수기입력</button><button type="button" class="ph-man" data-phman aria-expanded="${phMan}">프랩 목록에 직접 적기 ${phMan ? "닫기" : "열기"}</button></div>`;
  }
  function phWire(M) { const o = phOptions(M); $("invBody").querySelectorAll(".ph-to").forEach((s) => { s.innerHTML = o; s.value = s.dataset.v; if (s.selectedIndex < 0) s.value = ""; }); }
  // 12/31 KM "MIS 입력용 복사 말고 MIS 전송하면 GW 에이전트를 통해 … 재고수량에 입력 후 저장 / 0이거나 입력 없는 품목 체크"
  //  값은 시트 invPush, 요청은 salesPush kind "stockreg"(mis-sales.js runStockReg). 결과는 invPushRes. 안 센 품목은 MIS에 손대지 않음
  let regBusy = false, regSoon = 0, regWas = "";
  const regYm = () => invDay().slice(0, 7);
  /* 12/31 KM "합계.MIS 옆에 검증탭 만들어 · 전송하고 특이사항" · "0이거나 입력 없는 품목은 검증탭에 깔끔하게 표시" */
  /* 12/31 KM "예상재고는 제외": 예상 재고와 견주는 칸은 넣지 않음 (원자재 탭의 확인 필요에만) */
  function invCheck(T) {
    const R0 = db.invPushRes, P = db.invPush || {}, R = R0 && R0.ym === regYm() ? R0 : null, D = { R, sec: [], n: 0, zero: [], zn: 0, fresh: 0 }, zs = new Set(((R && R.zero) || []).map((z) => String(z[0])));
    const byCode = new Map(T.rows.map((r) => [String(r.code), r])), sent = new Map((R && String(P.id) === String(R.id) ? P.rows || [] : []).map((r) => [String(r[0]), r[1]]));
    const sec = (t, note, a, hot) => { if (a && a.length) { D.sec.push({ t, note, a, hot }); D.n += a.length; } }, u = (c) => { const r = byCode.get(String(c)); return r && r.mis ? r.mis.unit : ""; };
    if (R) {
      sec("MIS에 안 들어간 품목", "", (R.bad || []).map((x) => [x[1], `${x[2]}${u(x[0])}`, `MIS ${x[3] == null ? "빈칸" : x[3]}`]).concat((R.skip || []).map((x) => { const v = /\(센 값 ([\d.]+)/.exec(x[2]); return [x[1], v ? v[1] + u(x[0]) : "", x[2].replace(/\s*\(센 값.*$/, "") + (/최대\s*예상/.test(x[2]) && !/안 들어감/.test(x[2]) ? " → 다시 전송하면 최대 수량으로 넣어요" : "")]; })), true);
      sec("최대 수량으로 맞춘 품목", "MIS는 이월 + 입고 − 출고까지만 받아요. 입고가 빠졌는지 봐 주세요.", (R.cut || []).map((x) => [x[1], `${x[2]} → ${x[3]}${u(x[0])}`]), true);
      sec("MIS 예상보다 많은 품목", "", (R.more || []).map((x) => [x[1], `${x[2]}${u(x[0])}`]), true);
      const fail = new Set((R.bad || []).concat(R.skip || []).map((x) => String(x[0]))), r2 = (v) => Math.round(v * 100) / 100;
      sec("보낸 뒤 새로 넣거나 바꾼 품목", "아직 MIS에 없어요. [MIS 전송]을 다시 눌러 주세요.", sent.size ? T.rows.filter((r) => r.mis && r.fx && !zs.has(String(r.code)) && r.counted && r.misQ != null && !fail.has(String(r.code)) && !(sent.has(String(r.code)) ? Math.abs(sent.get(String(r.code)) - r2(r.misQ)) < 0.0051 : !r.misQ)).map((r) => [r.name, `${sent.has(String(r.code)) ? sent.get(String(r.code)) : "없음"} → ${r2(r.misQ)}${r.mis.unit}`]) : [], true);
    }
    const L = db["ledgerMis." + regYm()]; /* 다음 달 초 비교수불부가 들어오면 실제 사용량과 이론 사용량도 */
    if (R && L && L.at > R.at) sec("이론보다 많이 다르게 쓴 품목", "MIS 비교수불부 기준이에요.", (L.rows || []).filter((r) => r.code && num(r.theo) > 0 && num(r.usage) != null && Math.abs(num(r.usage) - num(r.theo)) > Math.max(2, 0.4 * num(r.theo))).map((r) => [r.name, `${invF(num(r.usage))}${r.unit}`, `이론 ${invF(num(r.theo))}${r.unit}`]));
    if (R && R.zero) {
      const seen = new Set((R.bad || []).concat(R.skip || []).map((x) => String(x[0]))), ML = new Map(misStockList().map((r) => [r.code, r])), ETC = "그 밖 (FOH · 사용중단 · 옛 코드)", DRK = "주류 · 음료" /* 12/31 KM "주류랑 음료도" */, g = new Map();
      R.zero.forEach((z) => { const c = String(z[0]), m = ML.get(c); let r = byCode.get(c); if (seen.has(c)) return;
        D.zn++; const etc = !r || r.stop || r.gi > 2 || /사용중단/.test(z[1]), k = MIS_FOH.test(z[3] || "") ? DRK : etc ? ETC : r.g; if (!r) r = { key: "mis:" + c, it: null, code: c, name: z[1], unit: m ? m.unit : "", counted: false };
        if (r.counted && r.tot > 0) D.fresh++; if (!g.has(k)) g.set(k, []); g.get(k).push(r); });
      D.zero = [...LOCS.slice(0, 3).map((x) => x[1]), ETC, DRK].filter((k) => g.has(k)).map((k) => [k, g.get(k)]);
    }
    return D;
  }
  const ckOpen = new Map(); /* 검증 탭에서 펼치고 접은 묶음(다시 그려도 그대로) */
  function invCheckHtml(D, rec, plusBtn) {
    const R = D.R, t = R && new Date(R.at), bad = R && (R.stop || !R.zero);
    let h = R ? `<div class="reg-res${bad ? " bad" : ""}"><p><b>${R.saved}/${R.n}품목 저장 확인</b><small>${t.getMonth() + 1}/${t.getDate()} ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}</small></p><ul>${R.stop ? `<li>${esc(R.stop)}</li>` : ""}${R.zero ? "" : "<li>저장 뒤 다시 조회가 안 됐어요 · MIS에서 확인해 주세요</li>"}<li>특이사항 ${D.n}${R.zero ? ` · 0이거나 입력 없는 품목 ${D.zn}` : ""}</li></ul></div>` : '<div class="empty"><b>이번 달에 전송한 기록이 없어요</b><small>합계 · MIS에서 [MIS 전송]을 누르면 여기에 결과가 나와요</small></div>';
    h += D.sec.map((x) => `<section class="ck${x.hot ? " hot" : ""}"><h3>${esc(x.t)}<b>${x.a.length}</b></h3>${x.note ? `<p>${esc(x.note)}</p>` : ""}<ul>${x.a.map((r) => `<li><span>${esc(r[0])}${r[2] ? `<small>${esc(r[2])}</small>` : ""}</span><b>${esc(r[1])}</b></li>`).join("")}</ul></section>`).join("");
    if (R && !D.n) h += '<p class="ck-ok">특이사항이 없어요</p>';
    const op = (k, d) => ((ckOpen.has(k) ? ckOpen.get(k) : d) ? " open" : "");
    if (D.zero.length) h += `<section class="ck ck-in"><h3>0이거나 입력 없는 품목<b>${D.zn}</b></h3><p>여기에 바로 넣고 [MIS 전송]을 누르면 돼요.</p><button type="button" class="inv-cta" id="ckSend">MIS 전송 <small>새로 넣은 품목 ${D.fresh}</small></button>${D.zero.map(([k, a]) => `<details data-ck="${esc(k)}"${op(k, !/^(그 밖|주류)/.test(k))}><summary>${esc(k)}<b>${a.filter((r) => r.counted).length}/${a.length}</b></summary><div class="ck-rows">${a.map((r) => invRawRow(r, rec, null, false, plusBtn)).join("")}</div></details>`).join("")}</section>`;
    return h;
  }
  function regHtml(n, D) {
    const s = salesState("stockreg"), P = db.invPush || {}, R = db.invPushRes, m = +regYm().slice(5), mine = P.ym === regYm(), run = regBusy || (mine && /run|wait/.test(s.st));
    clearTimeout(regSoon); if (run) regSoon = setTimeout(() => { const a = document.activeElement; if (!$("v-inv").hidden && invTab === "sum" && !document.hidden && !(a && a.matches && a.matches("[data-fx]"))) renderInv(); }, 5000);
    const p = db.salesPush || {}, text = s.st === "wait" ? s.text : (p.cur || p.kind) === "stockreg" && p.status === "running" ? p.prog || "MIS에 넣는 중" : "매장 PC로 보냄 · MIS 여는 중";
    let h = `<button type="button" class="inv-cta" id="invSend"${run ? " disabled" : ""}>${run ? "MIS에 보내는 중…" : "MIS 전송"} <small>${run ? "앱을 닫아도 계속돼요" : `${m}월 실사재고 · ${n}품목 저장`}</small></button>`;
    if (run) { // 진행: 보냄 5 → PC가 받음 20 → MIS 조회 40 → 첫 품목 저장 55 → 나머지 70 → 확인되면 100
      const g = (p.cur || p.kind) === "stockreg" && p.status === "running" ? String(p.prog || "") : null, [lo, hi, tau] = regBusy ? [1, 5, 3e3] : g == null ? [5, 20, 25e3] : /^1 ~/.test(g) ? [55, 70, 15e3] : /넣는 중/.test(g) ? [70, 96, 25e3] : /조회/.test(g) ? [40, 55, 12e3] : [20, 40, 25e3];
      regWas = String(P.id || ""); return h + ivPct("reg", regBusy ? "press" : regWas, lo, hi, tau, regBusy ? "보내는 중" : text);
    }
    if (!mine) return h;
    if (regWas && regWas === String(P.id) && s.st === "ok") { const b = ivB.reg; if (!b.end) { b.end = Date.now(); setTimeout(() => { regWas = ""; if (!$("v-inv").hidden && invTab === "sum") renderInv(); }, 2500); } h += ivPct("reg", regWas, 100, 100, 1, "저장 확인까지 끝났어요"); }
    if (s.st === "bad" && (!R || String(R.id) !== String(P.id))) h += `<p class="ph-err" role="alert">${esc(s.text || "못 보냈어요")}</p>`;
    if (!R || R.ym !== regYm()) return h;
    const t = new Date(R.at), bad = R.stop || (R.bad || []).length || (R.skip || []).length || !R.zero;
    h += `<div class="reg-res${bad ? " bad" : ""}"><p><b>${R.saved}/${R.n}품목 저장 확인</b><small>${t.getMonth() + 1}/${t.getDate()} ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}</small></p>${R.stop ? `<ul><li>${esc(R.stop)}${(R.msgs || [])[0] ? ` — MIS 안내: ${esc(R.msgs[0])}` : ""}</li></ul>` : ""}<button type="button" class="reg-more" id="regMore">특이사항 ${D.n} · 0이거나 입력 없는 품목 ${D.zn} 보기</button></div>`;
    return h;
  }
  async function regSend(inMis, todo, T) {
    if (regBusy || !API) { if (!API) toast("구글 시트에 연결돼 있지 않아요"); return; }
    const ym = regYm(), rows = inMis.filter((r) => r.fx && r.misQ != null).map((r) => [r.code, Math.round(r.misQ * 100) / 100, r.mis.unit, r.name]), noFx = inMis.filter((r) => !r.fx), half = inMis.filter((r) => r.fx && r.a == null && !r.stop), few = (a) => a.slice(0, 8).join(", ") + (a.length > 8 ? ` 외 ${a.length - 8}` : "");
    if (!rows.length) { toast("보낼 재고가 없어요"); return; }
    const msg = [`${ym.slice(0, 4)}년 ${+ym.slice(5)}월 실사재고에 ${rows.length}품목을 넣고 저장할까요?`, +invDay().slice(8) <= 5 ? "지난달 마감이면 취소하고 위 날짜를 지난달 말일로 바꿔 주세요." : "",
      half.length ? `프랩에 든 양만 있고 원자재는 안 센 ${half.length}품목: ${few(half.map((r) => r.name))}` : "",
      todo.length ? `안 센 ${todo.length}품목은 MIS를 그대로 둬요: ${few(todo.map((r) => r.name))}` : "", noFx.length ? `단위를 몰라 못 넣는 ${noFx.length}품목: ${few(noFx.map((r) => r.name))}` : "", T.phTodo ? `사진에서 체크 필요 ${T.phTodo}개는 합계에 없어요.` : ""].filter(Boolean).join("\n\n");
    if (!(await unlock()) || !confirm(msg)) return;
    regBusy = true; renderInv();
    try {
      await pull(true).catch(() => {});
      const p = db.salesPush; if (p && spLive(p)) { toast(p.kind === "stockreg" ? "이미 보내는 중이에요" : "매장 PC가 다른 일을 하는 중이에요 · 끝나면 다시 눌러 주세요"); return; }
      const mp = db.misPush || {}; if (/pending|running/.test(mp.status || "") && Date.now() - (mp.at || 0) < 15 * 60e3) { toast("발주 전송 중이에요 · 끝나면 다시 눌러 주세요"); return; }
      if (!agAlive()) { toast("매장 PC가 꺼져 있어요 · 크롬을 켜고 다시 눌러 주세요"); return; }
      const id = Date.now(), v = { id, at: id, ym, rows };
      try { const d = await apiCall({ action: "set", key: "invPush", value: v }); db.invPush = d.invPush || v; syncBase.invPush = clone(db.invPush); } catch (e) { toast("시트에 못 적었어요 · 다시 눌러 주세요"); return; }
      const keep = {}; Object.keys((p || {}).parts || {}).forEach((k) => { if (k !== "stockreg" && p.parts[k] && Date.now() - p.parts[k].doneAt < 12 * 3600e3) keep[k] = p.parts[k]; });
      if (await salesSend({ set: { id, at: id, status: "pending", kind: "stockreg", ym, to: TODAY, ...(Object.keys(keep).length ? { parts: keep } : {}) } })) { misFastUntil = Date.now() + 13 * 60e3; toast("매장 PC로 보냈어요 · 2~3분 걸려요"); }
    } finally { regBusy = false; renderInv(); }
  }
  // 합계: 행마다 셈 + 프랩 환산(직접 적은 프랩 + 재고표 사진) (앱 단위) → MIS 단위. 소분 칸은 12/31 KM "소분 이런 건 제외하자"로 없앰
  function invTotals(M) {
    const rec = invRec(), rows = invRows(M), byKey = new Map(rows.map((r) => [r.key, r])), fromPrep = new Map(), bad = [], part = [];
    /* 12/31 KM "레드로 더해 레시피 환산은": 프랩에 든 양파는 남은 레드어니언 줄로 (사진에서 원자재로 고른 줄은 그 품목 그대로) */
    const keep = new Map(); rows.forEach((r) => { const o = r.it && INV_KEEP.get(r.code); if (o && byKey.has("mis:" + o)) keep.set(r.key, "mis:" + o); });
    invPreps(M).forEach((x) => {
      const S = invPrepSum(M, x, rec); if (!S.pos) return;
      const m = S.m;
      if (!m) { bad.push(x.name); return; }
      if (m.miss && m.miss.length) part.push(`${x.name}(${m.miss.join("·")})`);
      m.forEach((q, k0) => { const k = keep.get(k0) || k0; fromPrep.set(k, (fromPrep.get(k) || 0) + q); });
    });
    let phN = 0, phTodo = 0;
    phRows().forEach(([, r]) => { const c = phIn(M, r); if (!c) { phTodo++; return; } phN++; if (c.miss.length) part.push(`${(phTargets(M).get(r.to) || {}).t}(${c.miss.join("·")})`); c.m.forEach((q, k0) => { const k = (!/^r:/.test(r.to) && keep.get(k0)) || k0; fromPrep.set(k, (fromPrep.get(k) || 0) + q); }); });
    const out = rows.map((r) => {
      const a = invVal(invRawOf(rec, r)), b = fromPrep.get(r.key) || 0;
      const counted = a != null || b > 0, tot = (a || 0) + b, fx = r.misOnly ? { f: 1, how: "" } : misFactor(r.it, r.mis);
      return { ...r, a, b, counted, tot, totE: tot, fx, misQ: fx ? tot * fx.f : null };
    });
    keep.forEach((o, k) => { const x = out.find((r) => r.key === k), y = out.find((r) => r.key === o); if (x && y) x.totE = x.tot + y.tot; }); /* 예상 재고는 둘을 합친 값이라 견줄 때도 합쳐서 */
    // 프랩 환산이 목록 밖 품목(숨김·FOH 등)으로 간 것도 빠뜨리지 않음
    const extra = [...fromPrep].filter(([k]) => !byKey.has(k)).map(([k, v]) => { const it = M.items.find((i) => i.key === k); return { name: it ? it.name : k, v, unit: it ? invUnitName(it) : "" }; });
    return { rows: out, fromPrep, bad, part, extra, phN, phTodo };
  }
  /* 인벤토리 진행(원자재·프랩 센 수 · 예상과 차이 큰 수) — 화면과 쿠리 자료가 같이 씀 */
  function invProg(M) {
    const rec = invRec(), T = invTotals(M), EXP = invExpected(M), preps = invPreps(M);
    const PS = new Map(preps.map((x) => [x.id, invPrepSum(M, x, rec)])), pc = preps.filter((x) => PS.get(x.id).has).length, rc = T.rows.filter((r) => r.counted && !r.stop).length, need = T.rows.filter((r) => !r.stop).length; /* 사용중단 줄에 0을 넣어도 158/156처럼 넘지 않게 */
    const offN = T.rows.filter((r) => r.it && r.counted && invOff(r.totE, EXP.get(r.key))).length;
    return { T, EXP, preps, PS, pc, rc, need, offN };
  }
  // 원자재 한 줄(이름 | 칸 | 단위 · 여러 줄) — 원자재 탭과 검증 탭이 같이 씀. e = 예상 재고(검증 탭은 안 보임)
  function invRawRow(r, rec, e, off, plusBtn) {
        const v = invRawOf(rec, r) ?? ""; if (r.it && r.code) invAlias.set(r.key, "mis:" + r.code);
        const ps = invParts(r.key), lines = ps.slice(1).map((x, k) => `<div class="inv-ln"><button type="button" class="inv-lndel" data-lndel="${esc(r.key + "|" + (k + 1))}" aria-label="${esc(r.name)} ${k + 2}번째 줄 지우기">×</button><input class="inv-v" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="next" placeholder="–" data-part="rawx" data-id="${esc(r.key + "|" + (k + 1))}" value="${esc(x)}" aria-label="${esc(r.name)} 재고 ${k + 2}번째 위치"><span class="inv-u">${esc(r.unit)}</span></div>`).join("");
        // 11/30 KM "인벤토리 탭 전체 UI 정렬 · 쓸데없는 설명 안 보이게": 줄 = 이름 | 칸 | 단위 세 칸 고정(칸·단위가 줄마다 같은 자리), 코드·MIS 안내는 합계 탭에만.
        //  칸에 커서가 있을 때만 그 아래 [소분][+][다음 ↓] (예전엔 칸 옆에 붙어 칸이 왼쪽으로 밀렸음)
        const meta = [e != null ? `예상 ${invF(Math.round(e * 10) / 10)}` : "", r.b ? `프랩 +${invF(r.b)}` : ""].filter(Boolean).join(" · ");
        const sumLine = String(v).includes("+") && invVal(v) != null ? `<span class="inv-eq">= ${invF(invVal(v))}</span>` : "";
        const warn = invBad(v) ? '<div class="inv-note bad">숫자와 +만</div>' : off ? '<div class="inv-note">예상과 차이 큼 · 다시 확인</div>' : "";
        const acts = `<span class="inv-acts">${plusBtn("raw", r.key)}</span>`;
        return `<div class="inv-row${r.counted ? " done" : ""}${off ? " off" : ""}${r.stop ? " stop" : ""}" data-key="${esc(r.key)}"><span class="inv-n">${esc(r.name)}<span class="inv-nx"><button type="button" class="inv-addln" data-addln="${esc(r.key)}" aria-label="${esc(r.name)} 다른 위치 한 줄 더">+</button>${meta ? `<small>${meta}</small>` : ""}</span></span><input class="inv-v" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="next" placeholder="–" data-part="raw" data-id="${esc(r.key)}" value="${esc(ps[0])}" aria-label="${esc(r.name)} 재고"><span class="inv-u">${esc(r.unit)}</span>${lines}${sumLine}${acts}${warn}</div>`;
  }
  function renderInv() {
    const M = model();
    if (!$("invDate").value) $("invDate").value = TODAY;
    document.querySelectorAll("#invSeg [data-iv]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.iv === invTab)));

    const shut = invTab === "sum" || invTab === "chk" || (invTab === "prep" && !phMan); /* 프랩 탭은 사진이 먼저 — 목록을 펼쳤을 때만 검색·거르기 */
    $("invSearch").hidden = shut;
    const rec = invRec(), box = $("invBody"), q = invQ.trim();
    const hit = (...t) => !q || t.some((x) => x && (String(x).replace(/\s/g, "").toLowerCase().includes(q.replace(/\s/g, "").toLowerCase()) || dice(q, x) > 0.5));
    const { T, EXP, preps, PS, pc, rc, need, offN } = invProg(M);
    const byPic = T.phN + T.phTodo > 0, done = Math.min(1, (rc + (byPic ? 0 : pc)) / Math.max(1, need + (byPic ? 0 : preps.length))); /* 프랩을 사진으로 넣는 날은 프랩 목록 36개를 진행에 안 셈 */
    // 선택지 줄이기(11/26 KM 공유 "선택지를 줄이는 규칙"): 거르기는 해당 품목이 있을 때만, 숫자와 함께. 확인 필요만 색으로
    const lname = invLoc && !q ? (LOCS.find((x) => x[0] === invLoc) || ["", ""])[1] : "", RL = lname ? T.rows.filter((r) => r.g === lname) : T.rows;
    $("invLocs").hidden = invTab !== "raw";
    $("invLocs").innerHTML = LOCS.slice(0, 3).map(([k, t]) => { const a = T.rows.filter((r) => r.g === t && !r.stop); return `<button type="button" data-il="${k}" aria-pressed="${lname === t}">${t}<span class="cnt">${a.filter((r) => r.counted).length}/${a.length}</span></button>`; }).join("");
    const todoN = invTab === "prep" ? preps.filter((x) => x.opts.length && !PS.get(x.id).has).length : RL.filter((r) => !r.stop && !r.counted).length;
    const chkN = invTab === "prep" ? preps.filter((x) => { const S = PS.get(x.id); return S.pan.bad || S.exBad || (S.pos && (!S.m || S.miss.length)); }).length : RL.filter((r) => r.counted && ((r.it && invOff(r.totE, EXP.get(r.key))) || !r.fx || (r.fx && r.fx.soft && !r.misOnly))).length;
    if (invFilter === "chk" && !chkN) invFilter = "all";
    $("invFilt").innerHTML = (todoN || chkN || invFilter !== "all" ? `<button type="button" data-f="all" aria-pressed="${invFilter === "all"}">전체</button>` : "") +
      (todoN && todoN < need + preps.length ? `<button type="button" data-f="todo" aria-pressed="${invFilter === "todo"}">안 센 것 ${todoN}</button>` : "") +
      (chkN ? `<button type="button" class="chk" data-f="chk" aria-pressed="${invFilter === "chk"}">확인 필요 ${chkN}</button>` : "");
    $("invFilt").hidden = shut || !$("invFilt").innerHTML;
    $("invSum").innerHTML = `<span>원자재 <b>${rc}</b>/${need} · 프랩 ${byPic ? `<b>${T.phN + pc}</b>줄${T.phTodo ? ` · 체크 필요 <b>${T.phTodo}</b>` : ""}` : `<b>${pc}</b>/${preps.length}`}</span><span class="inv-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(done * 100)}"><i style="width:${(done * 100).toFixed(1)}%"></i></span>`;
    const fmtRaw = (m) => [...m].map(([k, v]) => { const it = M.items.find((i) => i.key === k); return `${esc(it ? it.name : k)} ${invF(v)}${esc(it ? invUnitName(it) : "")}`; }).join(" · ");
    // 11/29 KM "입력하고 엔터 아래로 내려가게": 아이폰 숫자 키패드(inputmode=decimal)엔 엔터 키가 없음 → 칸 옆 [다음] 단추가 엔터와 같은 일(저장하고 다음 품목 칸으로)
    const plusBtn = (part, id) => `<button type="button" class="inv-plus" data-plus="${part}" data-pid="${esc(id)}" aria-label="더하기" tabindex="-1">+</button>` + (part === "raw" || part === "prep" || part === "pan" ? `<button type="button" class="inv-plus inv-next" data-next="${part}" data-pid="${esc(id)}" aria-label="저장하고 다음 품목" tabindex="-1"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg></button>` : "");
    if (invTab === "raw") {
      const groups = new Map(); T.rows.forEach((r) => { const g = groups.get(r.g) || { n: 0, c: 0 }; if (!r.stop) { g.n++; if (r.counted) g.c++; } groups.set(r.g, g); });
      let last = "", h = "";
      RL.filter((r) => hit(r.name, r.code)).forEach((r) => {
        const e = r.it ? EXP.get(r.key) : null, off = r.it && r.counted && invOff(r.totE, e);
        if (invFilter === "todo" && (r.counted || r.stop)) return;
        if (invFilter === "chk" && !off && !(r.counted && r.fx && r.fx.soft) && !(r.counted && !r.fx)) return;
        if (r.g !== last) { const g = groups.get(r.g); h += `<div class="inv-h"><span>${esc(r.g)}</span><small>${g.c}/${g.n}</small></div>`; last = r.g; }
        h += invRawRow(r, rec, e, off, plusBtn);
      });
      // 목록에 없는 품목 추가(11/30 KM "하나 더 항목을 만들게"): 검색어가 있으면 목록 밖 품목(FOH·소모품·숨김 등)을 아래에 [추가]로
      let more = "";
      if (q && invFilter === "all") { const inRows = new Set(T.rows.map((r) => r.key)); const cand = M.items.filter((it) => !inRows.has(it.key) && !it.ledgerOnly && hit(it.name, it.code)).slice(0, 8);
        if (cand.length) more = `<div class="inv-h"><span>목록에 없는 품목</span></div>` + cand.map((it) => `<div class="inv-add"><span class="inv-n">${esc(it.name)}<small>${esc(it.vendor || "")}</small></span><button type="button" class="inv-addbtn" data-invadd="${esc(it.key)}">추가</button></div>`).join(""); }
      box.innerHTML = (h || more ? h + more : "") || `<div class="empty">${invFilter === "todo" ? "다 셌어요" : invFilter === "chk" ? "확인할 품목이 없어요" : "품목이 없어요"}</div>`;
    } else if (invTab === "chk") {
      box.innerHTML = invCheckHtml(invCheck(T), rec, plusBtn);
      box.querySelectorAll("details[data-ck]").forEach((d) => { d.ontoggle = () => ckOpen.set(d.dataset.ck, d.open); });
      const cs = $("ckSend"); if (cs) { cs.onpointerdown = (e) => e.preventDefault(); cs.onclick = () => { const ac = document.activeElement; if (ac && ac.dataset && ac.dataset.part && box.contains(ac)) invCommit(ac); clearTimeout(invKeepT); invTab = "sum"; renderInv(); window.scrollTo(0, 0); const b = $("invSend"); if (b && !b.disabled) b.click(); }; }
    } else if (invTab === "prep") {
      let h = "";
      preps.filter((x) => hit(x.name, x.pdf && x.pdf.name)).forEach((x) => {
        const raw = (rec.prep || {})[x.id] ?? "", S = PS.get(x.id), n = S.n, u = S.u, o = x.opts.find((k) => k.u === u) || {}, pan = S.pan, open = invOpen.has(x.id);
        if (invFilter === "todo" && (S.has || !x.opts.length)) return;
        const m = S.pos ? S.m : null, partial = m && m.miss && m.miss.length;
        if (invFilter === "chk" && !(pan.bad || S.exBad || (S.pos && (!m || partial)))) return;
        const conv = S.pos ? (m ? (m.size ? fmtRaw(m) : "") + (partial ? ` <b class="inv-bad">못 바꾼 재료: ${m.miss.map(esc).join(", ")}</b>` : "") : `<b class="inv-bad">원재료로 못 바꿈 · 원자재 칸에 직접</b>`) : "";
        const unitSel = pan.sel ? `<span class="inv-u pan-u">g</span>` : x.opts.length > 1 ? `<select class="inv-u" data-part="pu" data-id="${esc(x.id)}" aria-label="${esc(x.name)} 단위">${x.opts.map((k) => `<option value="${esc(k.u)}"${k.u === u ? " selected" : ""}>${esc(k.label || k.u)}</option>`).join("")}</select>` : `<span class="inv-u">${esc((x.opts[0] || {}).label || u)}</span>`;
        const totG = (pan.sel ? pan.g : 0) + S.exG, sumLine = (pan.sel || S.ex.length) && totG > 0 && !(!pan.sel && n > 0) ? `<span class="inv-eq">${/^b/.test(pan.sel || (S.ex[0] || {}).c || "") ? "BMP" : "팬"} 빼고 ${won(Math.round(totG))}g</span>` : String(raw).includes("+") && n != null ? `<span class="inv-eq">= ${invF(n)}</span>` : "";
        const meta = [esc(x.code), [pan.sel ? `${esc(pan.t)}${pan.n > 1 ? ` × ${pan.n}` : ""}` : "", ...S.ex.map((e) => esc(e.t))].filter(Boolean).join(" + ")].filter(Boolean).join(" · ");
        // 펼치면: 담긴 팬(BMP) 고르기 카드 + 원재료로 바꾼 값 (설명 문구는 뺌)
        const cs = panCardsOf(x);
        const cards = !open || !x.opts.length ? "" : `<div class="inv-pans" id="pans-${esc(x.id)}"><div class="pan-grid${cs.length < 3 ? " two" : ""}" role="group" aria-label="${esc(x.name)} 담긴 팬">${cs.map(([c, t]) => `<button type="button" class="pan-card" data-pansel="${esc(x.id + "|" + c)}" aria-pressed="${pan.sel === c}"><span class="pan-t">${esc(t)}</span><span class="pan-w">${PAN_TARE[c]}g</span><svg class="pan-ck" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>`).join("")}</div>${S.ex.map((e) => { const xid = esc(x.id + "|" + e.i);
            return `<div class="inv-x${e.bad ? " bad" : ""}"><button type="button" class="inv-xdel" data-xdel="${xid}" aria-label="이 항목 지우기">×</button><select data-part="xc" data-id="${xid}" aria-label="${esc(x.name)} 더한 항목 ${e.i + 2} 팬">${cs.map(([c, t]) => `<option value="${c}"${c === e.c ? " selected" : ""}>${esc(t)} ${PAN_TARE[c]}g</option>`).join("")}</select><input type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="팬째 g" data-part="xw" data-id="${xid}" value="${esc(e.raw)}" aria-label="${esc(x.name)} 더한 항목 ${e.i + 2} 팬째 무게"><span class="inv-xeq">${e.light ? '<b class="inv-bad">가벼움</b>' : e.g > 0 ? `${won(Math.round(e.g))}g` : ""}</span></div>`; }).join("")}<button type="button" class="inv-xadd" data-xadd="${esc(x.id)}">+ 항목 추가</button>${conv && m ? `<p class="inv-conv">${conv}</p>` : ""}</div>`;
        const fold = x.opts.length ? `<button type="button" class="inv-fold" data-fold="${esc(x.id)}" aria-expanded="${open}" aria-controls="pans-${esc(x.id)}"><span>${esc(x.name)}</span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>` : esc(x.name);
        // 접힌 줄엔 잘못된 것만(원재료로 못 바꿈·못 바꾼 재료·숫자 아님·팬보다 가벼움)
        const lines = [x.opts.length ? "" : '<span class="inv-bad">레시피 없음 · 원자재 칸에 직접</span>', (!m && S.pos) || partial ? (open ? "" : conv) : "", invBad(raw) ? '<b class="inv-bad">숫자와 +만</b>' : "", pan.light ? `<b class="inv-bad">${esc(pan.t)}(${pan.tare}g)보다 가벼운 값 · 팬째 무게인지 확인</b>` : ""].filter(Boolean).join("<br>");
        h += `<div class="inv-row prep${S.has ? " done" : ""}${open ? " open" : ""}"><span class="inv-n">${fold}${meta ? `<small>${meta}</small>` : ""}</span><input class="inv-v" id="iv-${esc(x.id)}" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="next" placeholder="–" data-part="prep" data-id="${esc(x.id)}" value="${esc(raw)}" aria-label="${esc(x.name)} 재고"${x.opts.length ? "" : " disabled"}>${x.opts.length ? unitSel : '<span class="inv-u"></span>'}${sumLine}${x.opts.length ? `<span class="inv-acts">${plusBtn("prep", x.id)}</span>` : ""}${lines ? `<div class="inv-conv inv-note">${lines}</div>` : ""}${cards}</div>`;
      });
      box.innerHTML = phHtml(M) + (!phMan ? "" : h || `<div class="empty">${invFilter === "todo" ? "다 셌어요" : invFilter === "chk" ? "확인할 프랩이 없어요" : "프랩 목록이 없어요"}</div>`); phWire(M);
    } else {
      // MIS 실사재고등록 화면 순서(품목명순)·MIS 재고단위로: 그 화면을 위에서부터 내리며 그대로 넣으면 됨
      const cnt = T.rows.filter((r) => r.counted).sort((a, b) => (a.mis ? a.mis.i : 1e6) - (b.mis ? b.mis.i : 1e6) || a.name.localeCompare(b.name, "ko"));
      const inMis = cnt.filter((r) => r.mis), notMis = cnt.filter((r) => !r.mis), noFx = inMis.filter((r) => !r.fx), soft = inMis.filter((r) => r.fx && r.fx.soft);
      const todo = T.rows.filter((r) => r.mis && !r.counted && !r.stop);
      const hasMis = misStockList().length > 0;
      // 메인 버튼 하나(MIS 전송), 경고는 "확인할 것" 하나로 접음 — 단위를 못 맞춘 품목(합계가 틀림)만 펼쳐서
      const issues = [
        !hasMis ? "MIS 실사재고 품목을 아직 못 읽었어요 — 앱 단위로만 보여요." : "",
        noFx.length ? `단위를 못 맞춘 품목 ${noFx.length}개 — 아래 표의 빨간 줄에 "앱 1 = MIS ?"를 넣어 주세요.` : "",
        T.part.length ? `일부 재료를 못 바꾼 프랩 ${T.part.length}개: ${T.part.map(esc).join(", ")} — 그 재료는 원자재 칸에 직접 더해 주세요.` : "",
        T.phTodo ? `사진에서 체크 필요 ${T.phTodo}개가 아직 합계에 안 들어갔어요 — 프랩 탭에서 넣어 주세요.` : "",
        T.bad.length ? `원재료로 못 바꾼 것 ${T.bad.length}개: ${T.bad.map(esc).join(", ")} — 원자재 칸에 직접 넣어 주세요.` : "",
        T.extra.length ? `목록 밖 품목으로 환산된 프랩 재료: ${T.extra.map((x) => `${esc(x.name)} ${invF(x.v)}${esc(x.unit)}`).join(", ")}` : "",
        todo.length ? `아직 안 센 MIS 품목 ${todo.length}개: ${todo.map((r) => esc(r.name)).join(" · ")}` : "",
      ].filter(Boolean);
      let h = regHtml(inMis.length - noFx.length, invCheck(T));
      if (issues.length) h += `<details class="inv-issues"${noFx.length || !hasMis ? " open" : ""}><summary>확인할 것 ${issues.length}</summary><ul>${issues.map((x) => `<li>${x}</li>`).join("")}</ul></details>`;
      const tr = (r) => `<tr${!r.fx ? ' class="nofx"' : ""}><td>${esc(r.name)}<small>${esc(r.code)}${!r.fx || (r.fx && r.fx.soft) ? ` · 앱 1${esc(r.unit)} = MIS <input class="inv-fx" type="number" inputmode="decimal" step="any" min="0" data-fx="${esc(r.key)}" value="${r.fx ? esc(String(r.fx.f)) : ""}" aria-label="${esc(r.name)} 앱 1${esc(r.unit)}이 MIS 몇 ${esc(r.mis ? r.mis.unit : "")}"> ${esc(r.mis ? r.mis.unit : "")}` : ""}</small></td><td>${r.a != null ? invF(r.a) : ""}</td><td>${r.b ? invF(r.b) : ""}</td><td><b>${r.misQ != null ? invF(r.misQ) : "?"}</b><small>${esc(r.mis ? r.mis.unit : r.unit)}</small></td></tr>`;
      h += `<table class="inv-t"><thead><tr><th>품목</th><th>셈</th><th>프랩</th><th>MIS 재고</th></tr></thead><tbody>${inMis.map(tr).join("")}</tbody></table>`;
      if (notMis.length) h += `<h3 class="inv-h"><span>MIS 실사 목록에 없는 품목 ${notMis.length}개</span><small>MIS에 넣을 칸이 없음</small></h3><table class="inv-t"><tbody>${notMis.map(tr).join("")}</tbody></table>`;
      box.innerHTML = cnt.length ? h : '<div class="empty"><b>아직 넣은 재고가 없어요</b></div>';
      const rm = $("regMore"); if (rm) rm.onclick = () => { invTab = "chk"; renderInv(); window.scrollTo(0, 0); }; const sb = $("invSend"); if (sb) sb.onclick = () => regSend(inMis, todo, T);
    }
  }
  // 다시 그려도 화면 위치와 지금 커서가 있는 칸을 그대로 (엔터로 다음 칸에 간 뒤 앞 칸의 change가 와도 다음 칸에 머묾)
  //  다른 칸을 눌러 커서가 옮겨 가는 중에 오는 change는 새 칸이 정해진 뒤(다음 틱)에 다시 그림 → 누른 칸에 커서가 남음
  let invKeepT = 0;
  const invKeep = (sel) => {
    clearTimeout(invKeepT);
    invKeepT = setTimeout(() => {
      const a = document.activeElement, cur = a && a.dataset && a.dataset.part ? `[data-part=${a.dataset.part}][data-id="${CSS.escape(a.dataset.id)}"]` : null;
      const pos = a && typeof a.selectionStart === "number" ? a.selectionStart : null;
      const y = window.scrollY; renderInv(); window.scrollTo(0, y);
      const n = (cur && document.querySelector("#invBody " + cur)) || (sel && document.querySelector(sel));
      if (n) { n.focus({ preventScroll: true }); try { if (pos != null) n.setSelectionRange(pos, pos); } catch (e) {} }
    }, 0);
  };
  const cfgSet = (k, id, patch) => { db[k] = { ...(db[k] || {}) }; const c = { ...(db[k][id] || {}), ...patch }; Object.keys(patch).forEach((f) => { if (patch[f] === undefined) delete c[f]; }); db[k][id] = c; setKey(k, db[k]); };
  $("invSeg").addEventListener("click", (e) => { const b = e.target.closest("[data-iv]"); if (!b) return; invTab = b.dataset.iv; renderInv(); window.scrollTo(0, 0); });
  $("invLocs").addEventListener("click", (e) => { const b = e.target.closest("[data-il]"); if (!b) return; invLoc = b.getAttribute("aria-pressed") === "true" ? "" : b.dataset.il; invQ = ""; $("invQ").value = ""; renderInv(); });
  $("invFilt").addEventListener("click", (e) => { const b = e.target.closest("[data-f]"); if (!b) return; invFilter = b.dataset.f; renderInv(); });
  $("invDate").addEventListener("change", () => renderInv());
  $("invQ").addEventListener("input", (e) => { invQ = e.target.value; renderInv(); });
  // + 단추: 누를 때 칸에서 커서가 빠지지 않게(pointerdown에서 막음) 칸 끝에 "+"를 붙임 → 다음 숫자를 바로 이어서
  $("invBody").addEventListener("pointerdown", (e) => {
    const b = e.target.closest("[data-plus]"); if (!b) return;
    e.preventDefault();
    const ac = document.activeElement, i = b.dataset.plus === "raw" && ac && ac.dataset.part === "rawx" && b.closest(".inv-row").contains(ac) ? ac : $("invBody").querySelector(`input[data-part=${b.dataset.plus}][data-id="${CSS.escape(b.dataset.pid)}"]`); if (!i) return;
    if (i.value && !/\+$/.test(i.value)) i.value += "+";
    i.focus(); try { i.setSelectionRange(i.value.length, i.value.length); } catch (er) {}
  });
  // 프랩 줄 펼치기/접기 · 담긴 팬 고르기(그 프랩의 다음 인벤토리에도 기억)
  $("invBody").addEventListener("click", (e) => {
    const f = e.target.closest("[data-fold]");
    if (f) { const id = f.dataset.fold; if (invOpen.has(id)) invOpen.delete(id); else invOpen.add(id); const y = window.scrollY; renderInv(); window.scrollTo(0, y); const nb = $("invBody").querySelector(`[data-fold="${CSS.escape(id)}"]`); if (nb) nb.focus({ preventScroll: true }); return; }
    const ia = e.target.closest("[data-invadd]");
    if (ia) { cfgSet("itemCfg", ia.dataset.invadd, { invAdd: 1 }); invLoc = ""; invQ = ""; $("invQ").value = ""; renderInv(); const n = $("invBody").querySelector(`input[data-part=raw][data-id="${CSS.escape(ia.dataset.invadd)}"]`); if (n) { n.scrollIntoView({ block: "center" }); n.focus({ preventScroll: true }); } toast("인벤토리 목록에 넣었어요"); return; }
    const xa = e.target.closest("[data-xadd]"), xd = e.target.closest("[data-xdel]");
    if (xa || xd) { // 항목 추가(라인 몫 등) · 지우기
      const key = xa ? xa.dataset.xadd : xd.dataset.xdel.slice(0, xd.dataset.xdel.lastIndexOf("|")), x = invPreps(model()).find((q) => q.id === key); if (!x) return;
      const arr = (((invRec().prepX || {})[key]) || []).map((q) => ({ ...q }));
      if (xa) arr.push({ c: panCardsOf(x) === BMP_CARDS ? "bs" : "n", w: "" }); else arr.splice(+xd.dataset.xdel.slice(xd.dataset.xdel.lastIndexOf("|") + 1), 1);
      invSave("prepX", key, arr);
      invKeep(xa ? `#invBody input[data-part=xw][data-id="${CSS.escape(key + "|" + (arr.length - 1))}"]` : null);
      return;
    }
    const d = e.target.closest("[data-pansel]"); if (!d) return;
    const pid = d.dataset.pansel, cut = pid.lastIndexOf("|"), id = pid.slice(0, cut), c = pid.slice(cut + 1), x = invPreps(model()).find((q) => q.id === id); if (!x || !PAN_TARE[c]) return;
    const now = panSelOf(invRec(), x), nx = now === c ? "" : c; // 같은 카드를 다시 누르면 풂
    invSave("panSel", id, nx || "-"); if (x.pdf) cfgSet("prepCfg", x.pdf.name, { pan: nx || undefined });
    invKeep(`#invBody [data-pansel="${CSS.escape(pid)}"]`);
  });
  $("invBody").addEventListener("pointerdown", (e) => { if (e.target.closest("[data-pansel], [data-xadd], [data-xdel], [data-addln], [data-lndel]")) e.preventDefault(); }); // 칸에서 커서가 빠져 소분 단추가 숨기 전에
  // 한 줄 더(+) · 줄 지우기(×): 쓰던 칸부터 저장하고, 새 줄이면 그 칸으로 커서
  $("invBody").addEventListener("click", (e) => {
    const a = e.target.closest("[data-addln]"), d = e.target.closest("[data-lndel]"); if (!a && !d) return;
    const ac = document.activeElement; if (ac && ac.dataset && ac.dataset.part && $("invBody").contains(ac)) invCommit(ac);
    const cut = d ? d.dataset.lndel.lastIndexOf("|") : 0, key = a ? a.dataset.addln : d.dataset.lndel.slice(0, cut), ps = invParts(key);
    if (a) ps.push(""); else ps.splice(+d.dataset.lndel.slice(cut + 1), 1);
    invPartsSave(key, ps); clearTimeout(invKeepT);
    const y = window.scrollY; renderInv(); window.scrollTo(0, y);
    const n = a ? $("invBody").querySelector(`input[data-part=rawx][data-id="${CSS.escape(key + "|" + (ps.length - 1))}"]`) : null; if (n) n.focus({ preventScroll: true });
  });
  // 재고표 사진 · 체크 필요 카드 (초안은 phDraft, [합계에 넣기]를 눌러야 저장)
  const phAt = (el) => { const c = el.closest("[data-ph]"), id = c && c.dataset.ph, r = id && (db[phKey()] || {})[id]; if (!r) return null; if (!phDraft.has(id)) phDraft.set(id, { to: r.to || "", q: r.q.map((a) => ({ ...a })) }); return { id, r, d: phDraft.get(id) }; };
  const phDraw = () => { const y = window.scrollY; renderInv(); window.scrollTo(0, y); };
  const phSet = (e) => { const f = e.target.dataset && e.target.dataset.phf; if (!f) return false; const a = phAt(e.target); if (!a) return true; if (f === "to") a.d.to = e.target.value; else a.d.q[+e.target.dataset.i][f] = e.target.value.trim(); return true; };
  $("invBody").addEventListener("input", phSet);
  $("invBody").addEventListener("change", (e) => {
    if (e.target.id === "phFile") { const fs = [...e.target.files]; phSend(fs); return; }
    if (phSet(e)) { const p = e.target.closest(".ph-card").querySelector(".ph-why"), a = phAt(e.target), M = model(), c = phConv(M, a.d); if (c.bad) p.textContent = c.bad; else p.innerHTML = phOutTxt(M, c.m); }
  });
  $("invBody").addEventListener("click", (e) => {
    const on = (s) => e.target.closest(s);
    if (on("[data-phman]")) { phMan = !phMan; phDraw(); return; }
    if (on("[data-phnew]")) { const id = Date.now().toString(36) + "-new"; setKey(phKey(), { ...(db[phKey()] || {}), [id]: { n: "", to: "", q: [{ c: "", v: "", u: "g" }], why: "" } }); phDraft.set(id, { to: "", q: [{ c: "", v: "", u: "g" }] }); phDraw(); const c = $("invBody").querySelector(`[data-ph="${id}"]`); if (c) c.scrollIntoView({ block: "center" }); return; }
    const ed = on("[data-phedit]"); if (ed) { const id = ed.dataset.phedit, r = (db[phKey()] || {})[id]; if (!r) return; phDraft.set(id, { to: r.to, q: r.q.map((a) => ({ ...a })) }); renderInv(); const c = $("invBody").querySelector(`[data-ph="${CSS.escape(id)}"]`); if (c) c.scrollIntoView({ block: "center" }); return; }
    const del = on("[data-phdel]"), more = on("[data-phmore]"), okb = on("[data-phok]"); if (!del && !more && !okb) return;
    const a = phAt(e.target); if (!a) return;
    if (more) { a.d.q.push({ c: "", v: "", u: "g" }); phDraw(); return; }
    if (del) { const all = { ...(db[phKey()] || {}) }; delete all[a.id]; phDraft.delete(a.id); setKey(phKey(), all); phDraw(); return; }
    const q = a.d.q.filter((x, i) => x.v !== "" || !i), M = model(), row = { ...a.r, to: a.d.to, q, ok: 1, why: "" }, c = phConv(M, row);
    if (c.bad) { a.d.q = q; phDraw(); toast(c.bad); return; }
    if (a.r.n && a.d.to !== a.r.to) cfgSet("invNames", phNorm(a.r.n), { to: a.d.to }); /* 고친 이름은 다음 사진부터 그대로 */
    phDraft.delete(a.id); setKey(phKey(), { ...(db[phKey()] || {}), [a.id]: row }); phDraw();
  });
  // 칸 값 저장 (change·엔터 둘 다). 이미 같은 값이면 아무것도 안 함 → 엔터로 저장한 뒤 커서가 빠지며 오는 change가 두 번 저장하지 않음
  function invCommit(i) {
    const part = i.dataset.part, id = i.dataset.id, v = i.value.trim().replace(/\+$/, "");
    if (part === "xc" || part === "xw") { const cut = id.lastIndexOf("|"), pid = id.slice(0, cut), k = +id.slice(cut + 1), arr = (((invRec().prepX || {})[pid]) || []).map((e) => ({ ...e })); if (!arr[k]) return; const f = part === "xc" ? "c" : "w"; if (String(arr[k][f] ?? "") === v) return; arr[k][f] = v; invSave("prepX", pid, arr); return; }
    if (part === "raw" || part === "rawx") { const cut = part === "raw" ? id.length : id.lastIndexOf("|"), key = id.slice(0, cut), k = part === "raw" ? 0 : +id.slice(cut + 1), ps = invParts(key); while (ps.length <= k) ps.push(""); if (ps[k] === v) return; ps[k] = v; invPartsSave(key, ps); return; }
    if (part === "pu") { const x = invPreps(model()).find((p) => p.id === id); if (x && x.pdf) cfgSet("prepCfg", x.pdf.name, { invU: v }); invSave("prepU", id, v); return; }
    if (String((invRec()[part] || {})[id] ?? "") === v) return;
    invSave(part, id, v);
    if (part === "prep") { const x = invPreps(model()).find((p) => p.id === id); if (x && !(invRec().prepU || {})[id]) invSave("prepU", id, x.def); }
  }
  $("invBody").addEventListener("change", (e) => {
    const fx = e.target.closest("[data-fx]");
    if (fx) { cfgSet("itemCfg", fx.dataset.fx, { misF: num(fx.value) > 0 ? num(fx.value) : undefined }); invKeep(); return; }
    const i = e.target.closest("[data-part]"); if (!i || !i.isConnected) return;
    const before = JSON.stringify(invRec());
    invCommit(i);
    if (/^(subg|unitg|pu)$/.test(i.dataset.part) || JSON.stringify(invRec()) !== before) invKeep();
  });
  // 엔터 = 지금 칸을 바로 저장하고 다음 품목 칸으로 (11/26 KM "쓰고 엔터 누르면 바로 다음 품목으로").
  //  예전엔 다음 칸으로 커서를 옮긴 뒤 앞 칸의 change(커서가 빠질 때)로 다시 그려서, 그 사이 커서가 사라지곤 했음 → 엔터에서 직접 저장하고 다음 칸을 정해 다시 그림.
  //  다음 = 같은 탭의 다음 품목 셈 칸(소분·g 칸은 건너뜀). 끝이면 키보드를 닫음
  function invNext(i) {
    const rowsSel = "input[data-part=raw], input[data-part=rawx], input[data-part=prep]:not([disabled])";
    const all = [...$("invBody").querySelectorAll(rowsSel)], row = i.closest(".inv-row");
    const pans = i.dataset.part === "pan" && row ? [...row.querySelectorAll("input[data-part=pan]")] : [], np = pans[pans.indexOf(i) + 1]; /* 팬 칸에서는 같은 프랩의 다음 팬 칸으로, 마지막이면 다음 프랩 */
    const here = !row || i.matches(rowsSel) ? i : [...row.querySelectorAll(rowsSel)].pop(), n = np || all[all.indexOf(here) + 1];
    const nextSel = n ? `#invBody input[data-part=${n.dataset.part}][data-id="${CSS.escape(n.dataset.id)}"]` : null;
    invCommit(i); clearTimeout(invKeepT);
    const y = window.scrollY; renderInv(); window.scrollTo(0, y);
    const nn = nextSel && document.querySelector(nextSel);
    if (nn) { nn.focus({ preventScroll: true }); nn.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" }); } else if (document.activeElement) document.activeElement.blur();
  }
  $("invBody").addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.isComposing) return;
    const i = e.target.closest("input[data-part]"); if (!i) return;
    e.preventDefault(); invNext(i);
  });
  // [다음 ↓] 단추: 누를 때 칸에서 커서가 빠지지 않게(키보드가 닫혔다 다시 열리지 않게) pointerdown에서 처리
  $("invBody").addEventListener("pointerdown", (e) => {
    const b = e.target.closest("[data-next]"); if (!b) return;
    e.preventDefault();
    const row = b.closest(".inv-row"), ac = document.activeElement, i = row && ac && ac.dataset.part === "rawx" && row.contains(ac) ? ac : row && (row.querySelector(`input[data-part=${b.dataset.next}][data-id="${CSS.escape(b.dataset.pid || "")}"]`) || row.querySelector(`input[data-part=${b.dataset.next}]`)); if (i) invNext(i);
  });
  // ---------- 품목 설정 (11/28 KM 시안 3번): 발주 품목 설정 목록의 [설정] → 한 품목의 설정을 한 화면에서 ----------
  //  보이기(itemCfg.hide) · 소분으로 셈(sub) · 레시피로만 계산(recipeOnly) 스위치, 여유분 슬라이더(ssLv·ssCap), 보관 위치(loc), 고급(tbG·shelf·useK·vegDays)
  //  바꾸면 바로 저장(saveLoc → itemCfg). 말로 시키던 "여유분 빼 줘 · 숨겨 줘 · 소분으로"를 KM이 직접
  let itemEditKey = null, itemAdvOpen = false;
  const SS_LV = [["없음", "쓰는 만큼만"], ["조금", "여유 절반"], ["보통", "앱이 계산한 여유"], ["넉넉히", "여유 1.5배"]];
  const ssLvOf = (it) => { const c = (db.itemCfg || {})[it.key] || {}; return c.ssLv === 1 || c.ssLv === 3 ? c.ssLv : it.ssCap === 0 ? 0 : 2; };
  function openItem(key) { itemEditKey = key; itemAdvOpen = false; go("item"); }
  function renderItem() {
    const M = model(), it = M.items.find((i) => i.key === itemEditKey), box = $("itemBody");
    if (!it) { $("itemTitle").textContent = "품목 설정"; box.innerHTML = '<div class="empty">품목을 찾지 못했어요</div>'; return; }
    const c = (db.itemCfg || {})[it.key] || {}, per = it.pk.g || it.pk.ml, u = it.pk.stock || it.unit || "";
    $("itemTitle").textContent = it.name;
    const LS = it.foh ? LOCS_FOH : LOCS, L = locOf(it);
    const sw = (id, on, t, sub) => `<div class="set-row"><span class="set-t">${t}<small>${sub}</small></span><button type="button" class="sw" role="switch" aria-checked="${!!on}" data-sw="${id}" aria-label="${t}"><i></i></button></div>`;
    const lv = ssLvOf(it);
    let ssLine = "";
    if (!it.hidden && !it.foh) { try { const w = orderWindowFor(it, TODAY), r = calc(it, w, 0, 0); if (!r.none) ssLine = `${w.days}일 사용 ${invF(r.use)}${esc(u)} + 여유 ${invF(r.ss)} = 필요 ${invF(r.need)}${esc(u)}`; } catch (e) {} }
    const numIn = (f, t, sub, ph, v) => `<label class="set-row"><span class="set-t">${t}<small>${sub}</small></span><input type="number" inputmode="decimal" step="any" min="0" class="set-num" data-num="${f}" value="${v == null ? "" : esc(String(v))}" placeholder="${ph}" aria-label="${t}"></label>`;
    box.innerHTML =
      `<p class="set-meta">${esc(String(it.code || ""))}${per ? ` · 1${esc(u)} ${won(per)}g` : u ? ` · ${esc(u)}` : ""} · ${it.foh ? "FOH" : "BOH"} ${esc((LS.find(([k]) => k === L) || [, L])[1])}</p>` +
      `<div class="set-card">` +
        sw("show", !it.hidden, "발주 목록에 보이기", "끄면 추천·86 알림에서 빠져요") +
        (it.foh ? "" : sw("ro", !!c.recipeOnly, "레시피로만 계산", "수불현황 대신 메뉴 판매 × 레시피")) +
      `</div>` +
      (it.foh ? "" : `<div class="set-card pad"><div class="set-head"><label for="ssRange">여유분</label><b id="ssNow">${SS_LV[lv][0]} · ${SS_LV[lv][1]}</b></div>` +
        `<input id="ssRange" type="range" min="0" max="3" step="1" value="${lv}" aria-valuetext="${SS_LV[lv][0]}">` +
        `<div class="set-ticks">${SS_LV.map(([t]) => `<span>${t}</span>`).join("")}</div>` +
        (ssLine ? `<p class="set-note" id="ssLine">${ssLine}</p>` : "") + `</div>`) +
      `<div class="set-card pad"><label class="set-head" for="itemLoc">보관 위치</label><select id="itemLoc">${LS.map(([k, t]) => `<option value="${k}"${k === L ? " selected" : ""}>${t}</option>`).join("")}</select></div>` +
      (it.foh ? "" : `<details class="set-card adv"${itemAdvOpen ? " open" : ""}><summary>고급 설정</summary>` +
        numIn("tbG", "1TB 무게", "g · 레시피의 TB·tsp·컵을 무게로", "레시피 값", c.tbG) +
        numIn("shelf", "유통기한", "일 · 발주가 이 기간 사용량을 넘지 않게", "없음", c.shelf) +
        numIn("useK", "사용량 배수", "1 = 계산 그대로, 1.2 = 20% 더", "1", c.useK) +
        numIn("vegDays", "채소 보관일", "일 · 야채 입고일 표의 사용기한", "기본값", c.vegDays) +
      `</details>`) +
      `<button type="button" class="inv-cta" data-go="loc">완료</button>`;
  }
  $("itemBody").addEventListener("click", (e) => {
    const b = e.target.closest("[data-sw]"); if (!b) return;
    const it = model().items.find((i) => i.key === itemEditKey); if (!it) return;
    const on = b.getAttribute("aria-checked") !== "true", id = b.dataset.sw;
    if (id === "show") saveLoc(it.key, on ? (it.sheetHide ? { show: 1, hide: null } : { hide: null }) : { hide: 1, show: null });
    else if (id === "ro") saveLoc(it.key, { recipeOnly: on ? true : null });
    renderItem(); toast("저장했어요");
  });
  $("itemBody").addEventListener("toggle", (e) => { if (e.target.matches && e.target.matches("details.adv")) itemAdvOpen = e.target.open; }, true);
  $("itemBody").addEventListener("input", (e) => { if (e.target.id !== "ssRange") return; const lv = +e.target.value; $("ssNow").textContent = `${SS_LV[lv][0]} · ${SS_LV[lv][1]}`; });
  $("itemBody").addEventListener("change", (e) => {
    const it = model().items.find((i) => i.key === itemEditKey); if (!it) return;
    if (e.target.id === "ssRange") { const lv = +e.target.value; saveLoc(it.key, { ssLv: lv === 1 || lv === 3 ? lv : null, ssCap: lv === 0 ? 0 : null }); renderItem(); toast(`여유분 ${SS_LV[lv][0]}`); return; }
    if (e.target.id === "itemLoc") { saveLoc(it.key, { loc: e.target.value }); renderItem(); toast("저장했어요"); return; }
    const f = e.target.dataset && e.target.dataset.num; if (!f) return;
    const v = num(e.target.value); saveLoc(it.key, { [f]: v > 0 ? v : null }); renderItem(); toast("저장했어요");
  });

  // ---------- 알림 · 자동 실행 (11/28 KM 시안 5번) ----------
  //  라인체크: 확인 시각·볼 구역·일요일 쉬기 → 시트 lineCheckCfg = { time: "20:00", secs: { FOH: 1, BOH2: 1, BOH: 0 }, skipSun: 1 } (mis-sales.js가 읽음).
  //   매장 PC는 12·16·20시에만 도니(gw-plan 당일 되풀이), 고른 시각 뒤 첫 번째 도는 때에 확인함 — 화면에 그 시각을 그대로 보여 줌
  //  매장 PC 자동 수집: 확장 설정이라 여기서 못 켬 → 상태만 (misAgent.auto, 마지막 신호)
  const LC_RUNS = [12, 16, 20]; // gw-plan.json 당일 되풀이(now): 12:00부터 4시간마다, 21시 전까지
  const LABEL_HUB = "https://script.google.com/macros/s/AKfycbzEZuoBNiHYs_kkxODw3WEqmLALuTG4mpvzgncyehOkNQ2v-a4qusrm-dPH2iNne77LKw/exec"; // 한글표시사항 앱 매장모음 — 시험 알림(store suwon)만 보냄
  // 11/28 KM "라인체크 알림에 조건·기능 더" — 시트 lineCheckCfg (mis-sales.js runLineCheck가 같은 기본값으로 읽음):
  //  on 알림 켬 · time 마지막 확인(런치+디너+사진) · lunch 런치 먼저 확인("" = 안 함, 그 시각엔 런치 칸만) · secs 볼 구역 · x X 알림 · kinds 빠짐 종류(chk 체크·inp 온도·입력·pic 사진)
  //  min 빠짐 몇 개부터 · names 알림에 보일 항목 수(0 = 전부) · skip 제외 낱말 · qp Quality Page·교육 줄도 · okNote 이상 없어도 알림 · skipSun 일요일 쉬기(기본 끔: 수원은 일요일도 영업)
  const lcCfg = () => { const c = db.lineCheckCfg || {}, hm = (v) => /^\d\d:\d\d$/.test(v || ""); return { on: c.on === 0 ? 0 : 1, time: hm(c.time) ? c.time : "20:00", lunch: hm(c.lunch) ? c.lunch : "", secs: { FOH: 1, BOH2: 1, BOH: 0, ...(c.secs || {}) }, x: c.x === 0 ? 0 : 1, kinds: { chk: 1, inp: 1, pic: 1, ...(c.kinds || {}) }, min: Math.max(1, +c.min || 1), names: c.names === 0 ? 0 : Math.max(1, +c.names || 3), skip: c.skip == null ? "BRUNCH, 사워도우" : String(c.skip), qp: c.qp ? 1 : 0, okNote: c.okNote ? 1 : 0, skipSun: c.skipSun === 1 ? 1 : 0 }; };
  const lcRunAt = (time) => { const h = +time.slice(0, 2) + +time.slice(3) / 60; const r = LC_RUNS.find((x) => x >= h); return r == null ? null : r; };
  let lcAdvOpen = false, lcHistOpen = false, lcBusy = "";
  const lcDays = () => Object.keys(db).filter((k) => /^lineCheck\.\d{4}-\d\d-\d\d$/.test(k) && db[k] && db[k].status).sort().reverse();
  const lcUniq = (miss) => [...new Set((miss || []).map((m) => m.replace(/^\d+ /, "")))];
  const lcMarks = (st) => { const g = {}; Object.entries(st || {}).forEach(([k, v]) => { const [sec, t] = k.split(" "); (g[sec] = g[sec] || {})[t || ""] = v; }); return Object.entries(g).map(([sec, o]) => `${sec} ${["런치", "디너"].map((t) => o[t] || "–").join("·")}`).join("  "); };
  function renderAlerts() {
    const c = lcCfg(), run = lcRunAt(c.time), box = $("alertsBody"), off = c.on ? "" : " disabled";
    const chk = (attr, t, on, sub) => `<label class="set-check"><input type="checkbox" ${attr}${on ? " checked" : ""}${off}><span>${t}${sub ? `<small>${sub}</small>` : ""}</span></label>`;
    const sel = (id, opts, cur, label) => `<select id="${id}" class="set-sel" aria-label="${label}"${off}>${opts.map(([v, t]) => `<option value="${v}"${String(v) === String(cur) ? " selected" : ""}>${t}</option>`).join("")}</select>`;
    const lunchOpts = [["", "안 함"], ...LC_RUNS.filter((h) => run != null && h < run).map((h) => [`${h}:00`, `${h}:00`])];
    const days = lcDays(), last = days[0], lc = last ? db[last] : null, sp = db.salesPush || {};
    const fmtAt = (at) => { const d = new Date(at); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
    const lastTxt = lc ? `마지막 확인 ${last.slice(15).replace("-", "/")} ${lc.at ? fmtAt(lc.at) : ""}${lc.phase === "lunch" ? " (런치)" : ""} · ${lcMarks(lc.status) || "표시 없음"}${Object.keys(lc.why || {}).map((k) => ` · ${k} 빠짐 ${lc.why[k].items != null ? lc.why[k].items : lcUniq(lc.why[k].miss).length}`).join("")}` : "아직 확인한 기록이 없어요";
    const live = sp.kind === "linecheck" && Date.now() - (sp.at || 0) < 18 * 3600e3;
    const state = live && sp.status === "pending" ? (agAlive() ? "지금 확인 · 매장 PC를 기다리는 중…" : "지금 확인 · 매장 PC가 꺼져 있어요. 켜지면 확인해요")
      : live && sp.status === "running" ? "지금 확인 · 매장 PC가 MIS를 읽는 중…"
      : live && sp.status === "error" ? `<b class="inv-bad">지금 확인을 못 했어요</b> · ${esc(sp.text || "")}`
      : esc(lastTxt);
    const nowHM = (() => { const d = new Date(); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; })();
    // 자주 빠지는 항목: 최근 7번 기록에서 같은 줄이 빠진 횟수 (마지막 확인 기록만)
    const rec7 = days.filter((k) => db[k].phase !== "lunch").slice(0, 7), freq = new Map();
    rec7.forEach((k) => Object.entries(db[k].why || {}).forEach(([sec, w]) => { const seen = new Set(); (w.miss || []).forEach((m) => { const n = +m.split(" ")[0], id = sec + ":" + (n % 2 ? n : n - 1); if (seen.has(id)) return; seen.add(id); const f = freq.get(id) || { n: 0, name: m.replace(/^\d+ /, "") }; f.n++; freq.set(id, f); }); }));
    const often = [...freq.values()].filter((f) => f.n >= 2).sort((x, y) => y.n - x.n).slice(0, 3);
    const hist = days.slice(0, 7).map((k) => { const r = db[k], day = k.slice(10), n = Object.values(r.why || {}).reduce((t, w) => t + (w.items != null ? w.items : lcUniq(w.miss).length), 0), bad = (r.x || []).length || n;
      return `<details class="lc-day"><summary><b>${day.slice(5).replace("-", "/")} ${"일월화수목금토"[dow(day)]}</b><span>${esc(lcMarks(r.status))}${r.phase === "lunch" ? " · 런치만" : ""}</span><em class="${bad ? "bad" : "ok"}">${(r.x || []).length ? "X " + r.x.length : n ? "빠짐 " + n : "이상 없음"}</em></summary>` +
        (Object.entries(r.why || {}).map(([sec, w]) => { const u = lcUniq(w.miss); return u.length ? `<ul><li class="h">${esc(sec)}${w.ask ? ` · 확인만 ${w.ask}줄` : ""}</li>${u.map((m) => `<li>${esc(m)}</li>`).join("")}</ul>` : ""; }).join("") || "") +
        `<p class="set-note">${r.sent ? "보낸 알림: " + esc(r.sent) : r.say ? "알림 안 보냄: " + esc(r.say) : "알림 없음"}</p></details>`; }).join("");
    const ag = db.misAgent || {}, ago = ag.at ? Math.round((Date.now() - ag.at) / 60e3) : null, autoOff = ag.auto === 0, autoUnk = ag.auto == null; /* 11/29: 확장이 일하는 동안 보내는 신호(beat)에는 auto 칸이 없음 → '켜짐'으로 보이지 않게 */
    box.innerHTML =
      `<div class="set-card pad${c.on ? "" : " lc-off"}">` +
        `<div class="set-row flat"><span class="set-t">라인체크 알림<small>X이거나 빠진 항목이 있으면 수원 한글표시사항 앱으로 알려요</small></span><button type="button" class="sw" role="switch" data-lc="on" aria-checked="${c.on ? "true" : "false"}" aria-label="라인체크 알림"><i></i></button></div>` +
        `<label class="set-row"><span class="set-t">마지막 확인 시각<small>${run == null ? '<b class="inv-bad">20시 뒤에는 매장 PC가 돌지 않아 확인 못 해요</b>' : `런치·디너·사진까지 봄 · 매장 PC가 도는 12·16·20시 중 <b>${run}:00</b>에 확인`}</small></span><input type="time" id="lcTime" class="set-time" value="${c.time}" aria-label="라인체크 마지막 확인 시각"${off}></label>` +
        `<label class="set-row"><span class="set-t">런치 먼저 확인<small>${c.lunch ? "그 시각부터 마지막 확인 전까지는 런치 칸만 봐요 (사진은 마지막 확인 때)" : "켜면 런치 칸이 비었을 때 낮에 먼저 알려요"}</small></span>${sel("lcLunch", lunchOpts, lunchOpts.some(([v]) => v === c.lunch) ? c.lunch : "", "런치 먼저 확인")}</label>` +
        `<div class="set-sub">볼 구역</div><div class="set-checks two">${chk('data-sec="FOH"', "FOH", c.secs.FOH)}${chk('data-sec="BOH2"', "BOH2", c.secs.BOH2)}${chk('data-sec="BOH"', "BOH (수원은 안 함)", c.secs.BOH)}</div>` +
        `<div class="set-sub">알릴 것</div><div class="set-checks two">${chk('data-kind="x"', "X · 아예 안 함", c.x)}${chk('data-kind="chk"', "체크 빠짐", c.kinds.chk)}${chk('data-kind="inp"', "온도·입력 빠짐", c.kinds.inp)}${chk('data-kind="pic"', "사진 빠짐", c.kinds.pic)}</div>` +
        `<details class="lc-adv"${lcAdvOpen ? " open" : ""}><summary>세부 조건</summary>` +
          `<label class="set-row"><span class="set-t">몇 개부터 알릴까<small>구역마다 빠진 항목이 이 수보다 적으면 조용히 기록만</small></span>${sel("lcMin", [[1, "1개"], [2, "2개"], [3, "3개"], [5, "5개"]], c.min, "빠짐 몇 개부터 알릴지")}</label>` +
          `<label class="set-row"><span class="set-t">알림에 보일 항목<small>며칠째 빠진 것부터 · 나머지는 '외 N'</small></span>${sel("lcNames", [[3, "3개"], [5, "5개"], [0, "전부"]], c.names, "알림에 보일 항목 수")}</label>` +
          `<label class="set-col"><span class="set-t">제외할 낱말<small>쉼표로 나눠요 · 대분류·항목 이름에 들어 있으면 안 봐요 (안 파는 메뉴 등)</small></span><input type="text" id="lcSkip" class="set-text" value="${esc(c.skip)}" autocapitalize="none" autocorrect="off" enterkeyhint="done" aria-label="제외할 낱말"${off}></label>` +
          `<div class="set-checks">${chk('id="lcQp"', "Quality Page·교육 줄도 보기", c.qp, "BOH2 1~36번 · 409~410번 줄 (지금은 '확인만'으로 셈)")}${chk('id="lcOk"', "이상 없어도 알림", c.okNote, "빠진 게 없으면 '이상 없음'을 보내요")}${chk('id="lcSun"', "일요일은 쉬기", c.skipSun)}</div>` +
        `</details>` +
        `<div class="set-acts"><button type="button" class="lbtn" data-act="lcNow"${lcBusy ? " disabled" : ""}>지금 확인<small>${nowHM < c.time ? "지금은 런치 칸만" : "런치·디너·사진"}</small></button><button type="button" class="lbtn" data-act="lcTest"${lcBusy ? " disabled" : ""}>시험 알림<small>수원 휴대폰으로</small></button></div>` +
        `<p class="set-note" id="lcState">${state}</p></div>` +
      `<details class="set-card adv" id="lcHist"${lcHistOpen ? " open" : ""}><summary>최근 기록${days.length ? ` <small>${Math.min(7, days.length)}일</small>` : ""}</summary>` +
        (often.length ? `<p class="set-note pad"><b>자주 빠짐</b> · ${often.map((f) => `${esc(f.name)} ${f.n}번`).join(" · ")}</p>` : "") +
        (hist || '<p class="set-note pad">아직 기록이 없어요</p>') + `</details>` +
      `<div class="set-card"><div class="set-row"><span class="set-t">매장 PC 자동 수집<small>${ago == null ? "매장 PC 신호 없음" : autoOff ? '<b class="inv-bad">꺼져 있음 · 매출·라인체크를 스스로 안 받아요</b>' : autoUnk ? `일하는 중${ag.step ? " · " + esc(String(ag.step).slice(0, 30)) : ""} · 켜졌는지는 다음 신호 때` : "켜져 있음"}${ago != null ? ` · 마지막 신호 ${ago < 60 ? ago + "분" : Math.round(ago / 60) + "시간"} 전` : ""}</small></span><span class="set-state${autoOff || ago == null ? " off" : ""}">${ago == null || autoUnk ? "모름" : autoOff ? "꺼짐" : "켜짐"}</span></div>` +
        `<p class="set-note pad">매장 PC 크롬의 GW Agent 확장에서 켜고 끕니다 (여기서는 못 바꿔요)${autoOff ? " · 꺼져 있는 동안은 [지금 확인]으로만 볼 수 있어요" : ""}</p></div>`;
  }
  const lcSave = (patch) => { const c = lcCfg(), n = { ...c, ...patch, secs: { ...c.secs, ...(patch.secs || {}) }, kinds: { ...c.kinds, ...(patch.kinds || {}) }, at: Date.now() }; const run = lcRunAt(n.time); if (n.lunch && (run == null || +n.lunch.slice(0, 2) >= run)) n.lunch = ""; setKey("lineCheckCfg", n); renderAlerts(); toast("저장했어요"); };
  // [지금 확인]: 매장 PC에 오늘 라인체크 조회를 부탁(시트 salesPush kind linecheck). 다른 요청이 도는 중이면 덮지 않음. 다른 버튼의 최근 결과(parts)는 들고 감
  async function lcNow() {
    if (!API) { toast("구글 시트에 연결돼 있지 않아요"); return; }
    if (!(await unlock())) return;
    lcBusy = "now"; renderAlerts();
    try {
      await pull(true).catch(() => {});
      const p = db.salesPush;
      if (p && spLive(p)) { toast(p.kind === "linecheck" ? "이미 확인하는 중이에요" : "매장 PC가 다른 일을 받는 중이에요 · 끝나면 다시 눌러 주세요"); return; }
      const keep = {}, fresh = (x) => x && x.doneAt && Date.now() - x.doneAt < 12 * 3600e3;
      Object.keys((p || {}).parts || {}).forEach((k) => { if (k !== "linecheck" && fresh(p.parts[k])) keep[k] = p.parts[k]; });
      if (!(await salesSend({ set: { id: Date.now(), at: Date.now(), status: "pending", kind: "linecheck", to: TODAY, ...(Object.keys(keep).length ? { parts: keep } : {}) } }))) return;
      misFastUntil = Date.now() + 6 * 60e3;
      toast(agAlive() ? "PC로 보냈어요 · 1~2분 뒤 결과가 보여요" : "보냈어요 · 매장 PC가 켜지면 확인해요");
    } finally { lcBusy = ""; renderAlerts(); }
  }
  // [시험 알림]: 수원 휴대폰(알림 켠 기기)에 정해진 글 하나만. 보내기 전에 물어봄 (알림 발송은 KM 확인 뒤 — 규칙 6)
  async function lcTest() {
    if (!(await unlock())) return;
    if (!confirm("수원 매장 휴대폰(알림 켠 기기)에 시험 알림을 보낼까요?")) return;
    lcBusy = "test"; renderAlerts();
    try {
      const j = await (await fetch(LABEL_HUB, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "push_notice", store: "suwon", text: "라인체크 알림 시험 · 이 알림이 보이면 정상이에요" }) })).json();
      toast(j && j.sent != null ? `시험 알림을 보냈어요 · ${j.sent}대` : "못 보냈어요 · " + String((j && (j.error || j.msg)) || "30초 뒤에 다시 눌러 주세요").slice(0, 60));
    } catch (e) { toast("못 보냈어요 · 인터넷을 확인해 주세요"); }
    finally { lcBusy = ""; renderAlerts(); }
  }
  $("alertsBody").addEventListener("toggle", (e) => { const t = e.target; if (!t.matches) return; if (t.matches("details.lc-adv")) lcAdvOpen = t.open; if (t.id === "lcHist") lcHistOpen = t.open; }, true);
  $("alertsBody").addEventListener("click", (e) => {
    const sw = e.target.closest('[data-lc="on"]'); if (sw) { lcSave({ on: lcCfg().on ? 0 : 1 }); return; }
    const act = e.target.closest("[data-act]"); if (!act || act.disabled) return;
    if (act.dataset.act === "lcNow") lcNow(); else if (act.dataset.act === "lcTest") lcTest();
  });
  $("alertsBody").addEventListener("change", (e) => {
    const t = e.target, ds = t.dataset || {};
    if (t.id === "lcTime") { if (/^\d\d:\d\d$/.test(t.value)) lcSave({ time: t.value }); return; }
    if (t.id === "lcLunch") { lcSave({ lunch: t.value }); return; }
    if (t.id === "lcMin") { lcSave({ min: +t.value || 1 }); return; }
    if (t.id === "lcNames") { lcSave({ names: +t.value }); return; }
    if (t.id === "lcSkip") { lcSave({ skip: t.value.split(/[,\n]/).map((w) => w.trim()).filter(Boolean).join(", ") }); return; }
    if (t.id === "lcQp") { lcSave({ qp: t.checked ? 1 : 0 }); return; }
    if (t.id === "lcOk") { lcSave({ okNote: t.checked ? 1 : 0 }); return; }
    if (t.id === "lcSun") { lcSave({ skipSun: t.checked ? 1 : 0 }); return; }
    if (ds.sec) { lcSave({ secs: { [ds.sec]: t.checked ? 1 : 0 } }); return; }
    if (ds.kind) { lcSave(ds.kind === "x" ? { x: t.checked ? 1 : 0 } : { kinds: { [ds.kind]: t.checked ? 1 : 0 } }); return; }
  });
  $("vegTable").addEventListener("change", (e) => { const i = e.target.closest("input.vegd"); if (!i) return; const n = num(i.value); db.itemCfg = { ...(db.itemCfg || {}) }; const c = { ...(db.itemCfg[i.dataset.key] || {}) }; if (n > 0) c.vegDays = n; else delete c.vegDays; db.itemCfg[i.dataset.key] = c; setKey("itemCfg", db.itemCfg); renderVeg(); });
  $("vegPrint").addEventListener("click", () => { const t0 = document.title; document.body.classList.add("veg-print"); document.title = `야채 입고일 ${TODAY}`; window.print(); setTimeout(() => { document.body.classList.remove("veg-print"); document.title = t0; }, 800); });
  // ---------- 설정 (허브) ----------
  //  줄마다 '지금 상태' 한 줄. 손봐야 하는 줄은 빨간 표시(.st-badge)와 맨 위 '확인할 것' 카드에. 느린 계산(리포트)은 화면을 먼저 그린 뒤에
  function renderSet() {
    const more = $("setMore"); /* 12/5 KM "설정탭 정신없음": 열고 닫은 것을 이 기기에 기억 (처음엔 접힘) */
    if (more && !more.dataset.ready) { more.dataset.ready = 1; try { more.open = localStorage.getItem("set-more") === "1"; } catch (e) {} more.addEventListener("toggle", () => { try { localStorage.setItem("set-more", more.open ? "1" : "0"); } catch (e) {} }); }
    // 12/5 KM "글 정렬": 상태 글이 두 줄이 될 때 줄 첫머리에 '·'가 오거나 '조금 / 다름'처럼 말이 끊기지 않게 — 줄은 '·' 뒤에서만 바뀜
    const keep = (t) => String(t).split(" · ").map((x) => x.replace(/ /g, "\u00a0")).join("\u00a0· ");
    const put = (id, txt, badge, soft) => { const el = $(id); if (el && txt != null) el.textContent = keep(txt); const b = $(id + "B"); if (b) { b.hidden = !badge; b.textContent = badge || ""; b.classList.toggle("soft", !!soft); } return badge ? { id, badge } : null; }; /* soft = 급하지 않은 개수(회색) — '확인할 것'에는 안 올림 */
    $("setStore").textContent = ($("storeName") || {}).textContent || "";
    if (document.activeElement !== $("wkIn")) $("wkIn").value = Math.round(weekendPlus() * 100);
    try { renderTop(); } catch (e) {}
    locSumUpdate();
    { /* 14:20 자동 전송 (1/2 KM): 보내는 것은 서버(Code.gs gwAuto_), 여기서는 켜고 끄기만 */
      const b = $("stAutoSw"), draw = () => { const on = GWC.autoOn(db); b.setAttribute("aria-checked", String(on)); $("stAutoS").textContent = on ? "일요일 빼고 · 이상한 수량이 없을 때만" : "꺼짐 · 직접 [GW 전송]"; }; draw();
      b.onclick = async () => { if (!(await unlock())) return; const off = GWC.autoOn(db) ? 1 : 0; setKey("gwAutoCfg", { off, at: Date.now() }); draw(); toast(off ? "자동 전송을 껐어요" : "자동 전송을 켰어요"); };
    }
    if (srv.lock && !$("stDev")) { // 기기 등록 줄(12/31): 이 기능을 아는 새 서버일 때만 GW 상황판 줄 아래에
      const a = $("stPc").closest(".st-row"), n = a.cloneNode(true); n.dataset.go = "dev"; n.querySelector("svg").innerHTML = '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>'; n.querySelector("b").textContent = "기기 등록 · 보내기 잠금"; n.querySelector("small").id = "stDev"; n.querySelector("em").id = "stDevB"; a.after(n);
    }
    if (srv.lock && gwTk && Date.now() - devAt > 60e3) devPost({ list: 1 }).then(() => { if (!$("v-set").hidden) fill(); });
    const need = [];
    const fill = () => {
      need.length = 0;
      const add = (go, t, r) => { if (r) need.push({ go, t }); };
      const fcNeed = /입력 필요/.test($("tileFcSum").textContent);
      add("forecast", "이번 주 Forecast 입력", put("stFc", `${$("tileFcWeek").textContent.split(" · ")[0]} · ${$("tileFcSum").textContent}`, fcNeed ? "입력" : ""));
      const d1 = $("tileData1").textContent.trim(), d2 = $("tileData2").textContent.trim(), mNeed = /필요/.test(d1) || /필요/.test(d2);
      add("files:month", /필요/.test(d1) ? d1 : d2, put("stMonth", `${d1} · ${d2}`, mNeed ? "필요" : ""));
      const mc = $("mapCount").textContent, mm = /재료 (\d+)\/(\d+)/.exec(mc), ingBad = mm ? +mm[2] - +mm[1] : 0;
      put("stRecipe", mc || "레시피와 매출현황을 올리면 연결을 확인해요", ingBad ? String(ingBad) : "", 1);
      const c = lcCfg(), lk = lcDays()[0], lr = lk ? db[lk] : null, ln = lr ? Object.values(lr.why || {}).reduce((t, w) => t + (w.items != null ? w.items : lcUniq(w.miss).length), 0) : 0;
      put("stLc", `${c.on ? "켬" : "꺼짐"} · ${c.lunch ? `런치 ${c.lunch} · ` : ""}마지막 확인 ${c.time}${lr ? ` · ${lk.slice(15).replace("-", "/")} ${(lr.x || []).length ? "X " + lr.x.length : ln ? "빠짐 " + ln : "이상 없음"}` : ""}`, "");
      const ag = db.misAgent || {}, pcT = GWC.pcAt(gwD()), ago = pcT ? Math.round((Date.now() - pcT) / 60e3) : null, hs = $("hlthSum").textContent, hBad = /확인 필요/.test(hs);
      add("report:hlth", ag.auto === 0 ? "매장 PC 자동 수집이 꺼져 있음" : `GW 상황판 ${hs}`, put("stPc", `${ago == null ? "매장 PC 신호 없음" : `매장 PC 신호 ${ago < 60 ? ago + "분" : Math.round(ago / 60) + "시간"} 전`}${ag.auto === 0 ? " · 자동 수집 꺼짐" : ""}${hs ? " · " + hs : ""}`, ag.auto === 0 || hBad ? "확인" : ""));
      if (srv.lock) { const w = ((dev || {}).wait || []).length; add("dev", w ? "승인을 기다리는 기기가 있음" : "이 폰을 등록해야 발주를 보낼 수 있음", put("stDev", `${gwTk ? "이 폰 등록됨" : "이 폰은 등록 전"} · 잠금 ${(DEV_MODE.find((x) => x[0] === srv.lock) || ["", "끔"])[1]}`, w ? `승인 ${w}` : !gwTk && srv.lock === "on" ? "등록" : "")); }
      const acc = $("rAcc").textContent.trim();
      put("stAcc", acc && acc !== "–" ? `이번 주 ${acc}${$("rDelta").textContent ? " · " + $("rDelta").textContent.trim() : ""}` : "채점할 기록이 아직 없어요", "");
      put("stLearn", $("xpPct").textContent ? `데이터 학습량 ${$("xpPct").textContent.replace(/(\d+)\.\d+%/, "$1%")}${$("learnRange").textContent ? " · " + $("learnRange").textContent : ""}` : "", "");
      const rq = $("rReqH").hidden ? 0 : parseInt($("rReqN").textContent, 10) || 0;
      try { const bs = bomSumText(); put("stBom", bs.t, bs.bad ? String(bs.bad) : "", 1); } catch (e) {}
      try { put("stBrain", brainSumText(), ""); } catch (e) {}
      put("stReq", rq ? "무게·용량을 알려 주면 더 정확해져요" : "요청할 자료가 없어요", rq ? String(rq) : "", 1);
      const on = !!API && online;
      add("files:conn", "구글 시트에 연결되지 않음", put("stConn", !API ? "시트 주소 없음 · 이 기기에만 저장 중" : on ? "구글 시트에 연결됨" : "연결되지 않음 · 이 기기에만 저장 중", on ? "" : "확인"));
      put("stKb", kbSumText(), "");
      const more = $("setMore"); /* 12/5: 접힌 '더 보기' 안에 빨간 표시가 있으면 접힌 줄에도 알림 */
      if (more) { const nb = more.querySelectorAll(".st-badge:not([hidden]):not(.soft)").length; $("setMoreSum").textContent = (nb ? `확인 ${nb} · ` : "") + "자료 · 연결 · 리포트 10개"; $("setMoreSum").classList.toggle("bad", !!nb); }
      const box = $("setNeed"); box.hidden = !need.length;
      box.innerHTML = need.length ? `<b>확인할 것 ${need.length}</b>` + need.map((n) => `<button type="button" data-go="${n.go}"><span>${esc(n.t)}</span><svg class="chev" width="8" height="13" viewBox="0 0 8 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 1.5l5 5-5 5"/></svg></button>`).join("") : "";
    };
    fill();
    clearTimeout(renderSet.t);
    renderSet.t = setTimeout(() => { if ($("v-set").hidden) return; try { renderFiles(); renderReport(); } catch (e) {} fill(); }, 30);
  }
  function locSumUpdate() {
    const all = model().items.filter((i) => !i.ledgerOnly && !i.foh && !i.hidden);
    const hid = model().items.filter((i) => !i.ledgerOnly && i.hidden).length;
    const sum = LOCS.map(([k, t]) => `${t} ${all.filter((i) => locOf(i) === k).length}`).join(" · "), guess = all.filter((i) => !((db.itemCfg || {})[i.key] || {}).loc).length;
    if ($("locSum")) $("locSum").textContent = (sum + (guess ? ` · 추정 ${guess}` : " · 모두 확인됨") + (hid ? ` · 숨김 ${hid}` : "")).split(" · ").map((x) => x.replace(/ /g, "\u00a0")).join("\u00a0· "); /* 줄은 '·' 뒤에서만 */
  }
  // 순서 다시 매김: 지금 화면 순서대로 0,1,2… (이 위치 품목만)
  const renumber = () => { if (locTab === "hide") return; [...$("locList").querySelectorAll(".lrow")].forEach((r, i) => saveLoc(r.dataset.key, { loc: locTab, ro: i })); };
  let locSel = null;
  // 정렬 (11/12 KM): sheet = 발주품목순(발주 시트 순서 그대로) · need = 발주필요순(발주 필요한 것 위로, 예전 그대로). 이 기기에만 기억
  let sortSel = "need"; try { sortSel = localStorage.getItem("order-sort") || "need"; } catch {}
  if (!["need", "sheet", "order"].includes(sortSel)) sortSel = "need"; // 11/12 KM: 금액순·가나다순은 뺌
  // 12/11 KM "정렬 발주품목순, 발주필요순, 주문현황 3개 카드": order = 주문현황 — 오늘 발주가 들어간 품목만(앱 발주 칸에 수량이 있거나, PC가 읽은 오늘 MIS 주문현황에 있는 것), 순서는 발주품목순과 같게
  const orderedNow = (it, inp) => num(((inp || {})[it.key] || {}).o) > 0 || !!(misRowsOf(it.key, TODAY) || []).length;
  function renderDepts(M) {
    const opts = [["food", "식자재"], ["bev", "주류/음료"], ["sup", "소모품"], ["det", "세제"]];
    if (deptSel && !opts.some(([k]) => k === deptSel)) deptSel = null;
    const pool = M.items.filter((i) => !i.ledgerOnly && !i.hidden && inScope(i) && showsToday(i));
    const el = $("depts"); if (!el) return;
    el.innerHTML = opts.map(([k, t]) => `<button type="button" data-d="${k}" aria-pressed="${deptSel === k}">${t}<span class="cnt">${pool.filter((i) => catOf(i) === k).length}</span></button>`).join("");
  }
  function renderLocs(M) {
    const pool = M.items.filter((i) => !i.ledgerOnly && !i.hidden && inScope(i) && showsToday(i) && (!cat || i.vendor === cat));
    $("locs").classList.toggle("foh5", scope === "foh"); $("locs").innerHTML = locsNow().map(([k, t]) => `<button type="button" data-l="${k}" aria-pressed="${locSel === k}">${locName(k, t)}<span class="cnt">${pool.filter((i) => locOf(i) === k).length}</span></button>`).join("");
  }

  // 11/19 KM 18번 "ㅇㅋ": 카드 이름은 짧게(냉동_·괄호 속 업체·_뒤 설명을 뗌), 이름을 누르면 원래 이름. 짧게 하면 겹치는 품목은 원래 이름 그대로
  let shortCnt = null;
  const shortNm = (n) => String(n).replace(/^냉동[_\s]*/, "").replace(/\((?![^)]*\d)[^)]*\)/g, "").replace(/_.*$/, "").trim() || String(n);
  const cardName = (it) => { if (!shortCnt) { shortCnt = new Map(); model().items.filter((i) => !i.ledgerOnly).forEach((i) => shortCnt.set(shortNm(i.name), (shortCnt.get(shortNm(i.name)) || 0) + 1)); } if (it.disp) return it.disp.replace(/_+\d+\s*(?:pk|개|ea)?\s*단위\s*발주.*$/i, ""); const s = shortNm(it.name); return shortCnt.get(s) > 1 ? it.name : s; };
  document.addEventListener("click", (e) => { const n = e.target.closest(".c-name[data-full]"); if (!n || n.dataset.full === n.dataset.short || !n.firstChild) return; const b = n.querySelector(".nmbtn"), t = b ? b.firstChild : n.firstChild; if (!t) return; const full = t.nodeValue === n.dataset.short; t.nodeValue = full ? n.dataset.full : n.dataset.short; if (b) b.setAttribute("aria-expanded", String(full)); }); /* 12/6 줄인 이름은 버튼(키보드·화면 읽기로도 펼침) */
  // 12/5 KM "예상재고로 다 채워줘": 카드 재고칸 위 "예상 N"과 같은 값(재고칸 단위). 예상이 없거나 입고를 모르면 null
  function estFillVal(it) {
    const l0 = logOn(it, TODAY), e0 = estStock(it, TODAY, null, l0 ? isMeat(l0.t, it) : it.thaw > 0 && new Date().getHours() < MEAT_H);
    let x = null;
    if (e0) { if (e0.unk) return null; const st = countStepOf(it); x = st && e0.v >= st ? e0.v : r1((st ? e0.raw : e0.v) / (it.box || 1)); }
    else { const pe = plainNow(it) && isOrderDay(it, TODAY) && vcfg(it).days ? plainEst(it, TODAY) : null; if (pe) x = r1(pe.v); }
    x = num(x); return isFinite(x) ? Math.max(0, x) : null;
  }
  // 빈 재고칸을 예상 재고로 한 번에: est 1(회색, 센 값이 아님 → 발주 계산엔 쓰고 채점·학습·다음 예상의 출발점으론 안 씀). 손으로 고치면 est를 떼고 검정
  function estFillRun(list) {
    const all = { ...todayInput() }; let n = 0;
    list.forEach((it) => { const v = all[it.key] || {}; if (v.s !== "" && v.s != null) return; const x = estFillVal(it); if (x == null) return; all[it.key] = { ...v, s: String(x), o: v.o == null ? "" : v.o, est: 1 }; n++; });
    if (!n) return 0;
    setKey("input." + TODAY, all); renderMain();
    return n;
  }
  function renderList() {
    shortCnt = null;
    queueMicrotask(() => { try { renderFoh(); } catch (e) {} }); // FOH 탭: 아래 간단 목록도 같은 검색·업체·위치로
    preMemo = new Map(); wipMemo = new Map(); weeklyMemo = new Map(); weeklyStMemo = new Map();
    const M = model(), win = orderWindow(TODAY), inp = todayInput();
    const q = $("q").value.trim().toLowerCase();
    const box = $("orderList"); box.innerHTML = "";
    const rbox = $("riskBox"); rbox.innerHTML = ""; // 11/20 KM "검색창이 86 위험 위에 있어, 품목 위로": 86 위험은 검색창 위(riskBox), 검색창 바로 아래가 품목 카드
    const rk = preMode ? [] : risk86(M, inp).filter((x) => inScope(x.it)); // 예상 재고로는 86 위험을 안 띄움 · 이 탭(BOH/FOH) 품목만
    if (rk.length) {
      /* 12/6 KM "86위험 너무 크고 길게 보여, 거슬려": 품목마다 한 줄(이름 · 부족 · 언제), 3개만 보이고 나머지는 "+N개 더"로 접음.
         예상 재고·입고 전·센 날 같은 설명은 줄에서 빼고 누르고 있으면 뜨는 글(title)로. 누르면 그 품목 카드로 가는 것은 그대로 */
      const night = rk.some((x) => x.night), MAXR = 3, more = rk.length - MAXR;
      rbox.insertAdjacentHTML("beforeend", `<div class="risk86${risk86Open ? " open" : ""}"><div class="r-top"><b>${night ? "내일 86 위험" : "86 위험"}</b><em>${rk.length}</em>${night ? "<span>내일 문 열 때 기준</span>" : ""}</div>` +
        rk.map((x, i) => { const u = x.it.pk.stock || "", sh = r1(x.shortS != null ? x.shortS : Math.max(0.1, x.use - x.have));
          const tip = [`${x.est ? "예상 " : ""}재고 ${r1(x.have)}${u}`, `${sh}${u} 부족 예상`, x.by !== x.out ? `${DOW[dow(x.by)]} 입고 전` : "", x.est ? `${x.from.slice(5).replace("-", "/")} 센 값 기준` : "", x.label === "확인필요" ? "세어 봐야 앎" : "", x.thaw ? "입고당일 해동필요" : ""].filter(Boolean).join(" · ");
          return `<button type="button" data-key="${esc(x.it.key)}" data-mode="${x.mode}"${i >= MAXR ? ' class="rx"' : ""} title="${esc(tip)}"><span>${esc(x.it.name)}</span><b>${sh}${esc(u)}</b><small>${x.label === "확인필요" ? "<i>확인</i>" : ""}${esc(x.when)}</small></button>`; }).join("") +
        (more > 0 ? `<button type="button" class="r-more">${risk86Open ? "접기" : `+${more}개 더`}</button>` : "") + `</div>`);
      rbox.querySelector(".risk86").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return;
        if (b.classList.contains("r-more")) { risk86Open = !risk86Open; const r = b.closest(".risk86"); r.classList.toggle("open", risk86Open); b.textContent = risk86Open ? "접기" : `+${more}개 더`; return; }
        const el = box.querySelector(`.cell[data-key="${CSS.escape(b.dataset.key)}"]`); if (el) { el.scrollIntoView({ block: "center", behavior: "smooth" }); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1200); } });
    }
    let groups = new Map();
    const offFold = []; // 오늘 발주일이 아닌 업체 품목 (11/20)
    const folded = []; // 7일마다 세는 품목 중 오늘 셀 날이 아닌 것 → 맨 아래에 접어 둠 (검색할 땐 그대로)
    const ordMode = sortSel === "order" && !locSel && !q; // 주문현황: 오늘 발주 넣은 품목만 (검색·위치를 켜면 그쪽이 먼저)
    M.items.filter((i) => !i.ledgerOnly && !i.hidden && inScope(i)).forEach((it) => {
      if (ordMode && !orderedNow(it, inp)) return;
      if (!showsToday(it)) { offFold.push(it); return; }
      const hit = q ? (CHO_Q.test(q) ? choOf(it.name).includes(q.replace(/\s+/g, "")) : (it.name + " " + (it.disp || "")).toLowerCase().includes(q) || (!!norm(q) && norm(it.name + (it.disp || "")).includes(norm(q)))) : (!deptSel || catOf(it) === deptSel) && (!cat || it.vendor === cat) && (!locSel || locOf(it) === locSel);
      if (!hit) return;
      if (!q && !ordMode) { const ws = weeklyState(it, inp[it.key]); if (ws && ws.fold) { folded.push(it); return; } }
      const v = it.vendor || "업체 미지정";
      if (!groups.has(v)) groups.set(v, []);
      groups.get(v).push(it);
    });
    // 11/20 KM "FOH는 발주품목순을 EXPO부터 쭉 위치 순서대로": FOH 탭은 업체 안에서 위치(EXPO → BAR → 워크인 → 프리저 → 소모품) → 위치 안 순서(ro) → master.foh 순서
    let fohOrd = null;
    if (scope === "foh") { const LI = new Map(LOCS_FOH.map(([k], i) => [k, i])), mi = new Map(M.items.map((it, i) => [it, i]));
      groups.forEach((list) => list.sort((a, b) => (LI.get(locOf(a)) ?? 9) - (LI.get(locOf(b)) ?? 9) || roOf(a, mi.get(a)) - roOf(b, mi.get(b)) || mi.get(a) - mi.get(b))); let i = 0; fohOrd = new Map(); groups.forEach((list) => list.forEach((it) => fohOrd.set(it, i++))); }
    // 11/20 KM 승인(어사이드 전달) "발주 탭 발주품목순을 MIS 주문등록 순서에 맞춰": BOH 발주품목순은 업체 순서는 그대로, 업체 안은 MIS처럼 품목명 가나다순("-" 빼고 Intl.Collator ko, MIS 온세물류 176개와 같은 순서). BOH로 옮긴 품목도 섞임. 발주필요순·FOH 탭·발주시트는 그대로
    if (scope !== "foh" && (sortSel === "sheet" || ordMode)) { const co = new Intl.Collator("ko"), nk = (it) => String(it.name).replace(/-/g, ""), sp = supCls; groups.forEach((list) => list.sort((a, b) => sp(a) - sp(b) || co.compare(nk(a), nk(b)))); } // 11/20 KM "세제나 소모품은 아래로 빼야지": 업체 안에서 소모품(위치 = 소모품)은 맨 아래, 그 안도 가나다
    // 재고 넣은 품목 중 발주필요 → 부족·여유 → 발주완료 순으로 맨 위 "발주 필요"에 모음
    let top = [];
    // 위치 버튼을 켰을 땐(선반 순서로 세는 중) 끌어올리지 않음 — 재고를 넣은 카드가 위로 튀면 순서가 흐트러짐
    if (!locSel && sortSel === "need") groups.forEach((list, v) => { const keep = list.filter((it) => { const k = pinRank(it, win, inp[it.key]); if (k === -1) return true; top.push([k, it]); return false; }); if (keep.length) groups.set(v, keep); else groups.delete(v); });
    const nBuy = top.filter(([k]) => k === 0).length;
    const ord = new Map(M.items.map((it, i) => [it, i])); // 같은 순위 안에서는 발주 시트 순서
    if (fohOrd) fohOrd.forEach((v, k) => ord.set(k, v)); // FOH: 위치 순서
    top = top.sort((a, b) => a[0] - b[0] || ord.get(a[1]) - ord.get(b[1]));
    const topRank = new Map(top.map(([k, it]) => [it, k]));
    top = top.map(([, it]) => it);
    /* 12/7 KM "품목 보이는 순서를 드라이 워크인 프리저 소모품으로": 검색·위치 버튼이 없을 때 (발주 필요 위 칸은 그대로) 나머지 카드를 위치 순서로. 같은 위치 안은 지금 순서 그대로, 소모품 안은 소모품 → 세제 */
    if (!q && !locSel && !ordMode && groups.size) { const LI = new Map(locsNow().map(([k], i) => [k, i])), li = (it) => LI.get(locOf(it)) ?? 99;
      const flat = []; groups.forEach((list) => list.forEach((it) => flat.push(it)));
      const pos = new Map(flat.map((it, i) => [it, i]));
      flat.sort((a, b) => li(a) - li(b) || (locOf(a) === "sup" ? supCls(a) - supCls(b) : 0) || pos.get(a) - pos.get(b));
      groups = new Map([["위치순", flat]]); }
    if (top.length) groups = new Map([["발주 필요", top], ...groups]);
    // "발주 필요 N" 줄은 항상 (오른쪽에 사전발주 ON 버튼)
    // 11/20 KM "사전발주 버튼 그냥 제일 맨 위로": 목록 위 줄에서 화면 맨 위(매장명 줄, #preBtn)로 옮김
    syncPreRow();
    { const pb = $("preBtn"); if (pb) { pb.className = "tb prebtn" + (preMode ? " on" : ""); pb.setAttribute("aria-pressed", preMode); pb.textContent = `사전발주 ${preMode ? "ON" : "OFF"}`; } }
    // 사전발주: 발주할 날 고르기 (오늘부터 일주일, 일요일 빼고) + 그날 발주분 입고일로 화살표
    if (preMode) {
      const pd = pDay(), dl = delivery(pd);
      // 오늘부터 일요일 빼고 7일, 고른 날의 입고일이 그 뒤면 입고일까지 늘림
      const days = []; for (let k = 0; k < 14 && (days.length < 7 || days[days.length - 1] < dl); k++) { const x = addDays(TODAY, k); if (dow(x) !== 0) days.push(x); }
      box.insertAdjacentHTML("beforeend", `<div class="weekwrap prewrap"><svg class="weekarc" id="preArc" aria-hidden="true"></svg><div class="week predays" id="preStrip" style="grid-template-columns: repeat(${days.length}, minmax(0, 1fr))">${days.map((x) => `<button type="button" data-d="${x}" class="${x === pd ? "today" : x === dl ? "deliv" : ""}"><b>${DOW[dow(x)]}</b><span>${mmdd(x)}</span></button>`).join("")}</div></div>`);
      box.querySelector(".predays").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; preDay = b.dataset.d; renderMain(); });
      requestAnimationFrame(() => drawWeekArc($("preArc"), $("preStrip")));
    }
    if (!preMode && !q) { // 12/5 KM "예상재고로 다 채워줘": 이 탭에 보이는 품목 중 재고칸이 비었고 예상이 있는 것
      const cand = []; groups.forEach((list) => list.forEach((it) => { const v = inp[it.key]; if ((!v || v.s === "" || v.s == null) && estFillVal(it) != null) cand.push(it); }));
      if (cand.length) {
        const oldN = cand.filter((it) => { try { const e = estStock(it, TODAY); return !!(e && e.old); } catch (e) { return false; } }).length; /* 12/31 */
        box.insertAdjacentHTML("beforeend", `<div class="estfill"><button type="button" id="estFillBtn">빈 재고칸 예상 재고로 채우기 <b>${cand.length}개</b></button><small>회색 = 예상 · 센 값을 넣으면 검정${oldN ? ` · ${oldN}개는 센 지 8일 넘음` : ""}</small></div>`);
        $("estFillBtn").addEventListener("click", () => { if (!confirm(`재고칸이 빈 ${cand.length}개를 예상 재고로 채울까요?\n회색으로 들어가고, 센 값을 넣으면 그 칸만 바뀝니다.`)) return; const k = estFillRun(cand); toast(k ? `예상 재고로 ${k}개 채움 (회색)` : "채울 칸이 없어요", 3000); });
      }
    }
    let n = 0;
    groups.forEach((list, v) => {
      if (v === "발주 필요") {
        // 덜 넣음·발주완료는 작은 머리글로 나눔
        const LBL = { [PIN_CHK]: "수량 확인필요", 2: "예상 발주량 부족", 3: "발주완료" }; let g = null, last = null;
        if (list.some((x) => topRank.get(x) === PIN_CHK)) LBL[0] = "발주필요"; /* 12/14 확인필요가 위에 있을 때만 발주필요에도 머리글 */
        list.forEach((it) => {
          const k = topRank.get(it);
          if (!g || (k !== last && LBL[k])) {
            if (g) box.appendChild(g);
            if (LBL[k]) box.insertAdjacentHTML("beforeend", `<div class="subhead${k === 2 ? " low" : k === PIN_CHK ? " chk" : k === 0 ? " buy" : ""}">${LBL[k]} <small>${list.filter((x) => topRank.get(x) === k).length}</small></div>`);
            g = document.createElement("div"); g.className = "group";
          }
          last = k; g.appendChild(rowEl(it, win, inp));
        });
        if (g) box.appendChild(g); n += list.length; return;
      }
      // 업체·위치 머리글은 안 씀 (위 버튼에 이미 있음, 11/6 KM). 버튼을 다 끄면 발주 시트 순서, 위치 버튼을 켜면 그 위치 품목만 선반 순서(보관 위치 · 순서)대로
      const g = document.createElement("div"); g.className = "group";
      const ix = new Map(M.items.map((it, i) => [it.key, i]));
      const subOn = scope !== "foh" && (sortSel === "sheet" || ordMode) && !locSel && !q; let lastC = 0; // 업체 안 소모품·세제 머리글 (발주품목순일 때)
      (locSel ? [...list].sort((a, b) => roOf(a, ix.get(a.key)) - roOf(b, ix.get(b.key))) : list).forEach((it) => { const c = subOn ? supCls(it) : 0;
        if (c && c !== lastC) g.insertAdjacentHTML("beforeend", `<div class="subhead cls">${SUPN[c]} <small>${list.filter((x) => supCls(x) === c).length}</small></div>`); lastC = c;
        g.appendChild(rowEl(it, win, inp)); });
      box.appendChild(g); n += list.length;
    });
    if (offFold.length) { // 11/20: 오늘 발주일 아닌 업체 품목 — 접어 둠, 누르면 펼침
      const vs = [...new Set(offFold.map((it) => it.vendor))].map((v) => { const c = vcfg({ vendor: v }); return `${shortV(v)} ${c.off.includes(TODAY) ? "오늘 휴무(구매팀 공지)" : (c.days || []).map((x) => DOW[x]).join("·")}`; }).join(" · ");
      const det = document.createElement("details"); det.className = "weekly offday"; det.open = offOpen;
      det.innerHTML = `<summary title="${esc(vs)}"><span class="wk-t">숨김 <small>${offFold.length}</small></span></summary>`;
      const g = document.createElement("div"); g.className = "group";
      const fill = () => { if (!g.childElementCount) offFold.forEach((it) => g.appendChild(rowEl(it, win, inp))); };
      if (det.open) fill();
      det.addEventListener("toggle", () => { offOpen = det.open; if (det.open) fill(); });
      det.appendChild(g); box.appendChild(det);
    }
    // 7일마다 세는 품목: 접어 두고 누르면 펼침 (펼칠 때 그림). 펼친 상태는 다시 그려도 그대로
    if (folded.length) {
      const ix = new Map(M.items.map((it, i) => [it.key, i]));
      const list = locSel ? [...folded].sort((a, b) => roOf(a, ix.get(a.key)) - roOf(b, ix.get(b.key))) : folded;
      const det = document.createElement("details"); det.className = "weekly"; det.open = weeklyOpen;
      det.innerHTML = `<summary><span class="wk-t">7일마다 세는 품목 <small>${list.length}</small></span><span class="wk-s" aria-hidden="true"></span></summary>`;
      const g = document.createElement("div"); g.className = "group";
      const fill = () => { if (!g.childElementCount) list.forEach((it) => g.appendChild(rowEl(it, win, inp))); };
      if (det.open) fill();
      det.addEventListener("toggle", () => { weeklyOpen = det.open; if (det.open) fill(); });
      det.appendChild(g); box.appendChild(det);
    }
    { const e = $("nores").querySelector(".empty"); if (e) e.textContent = ordMode ? "오늘 넣은 발주가 아직 없어요" : "검색 결과가 없습니다"; } /* 12/11 주문현황이 비었을 때 */
    $("nores").hidden = n + folded.length > 0 || !M.items.length; /* 12/6 자료를 아직 못 받았으면 "검색 결과 없음"을 띄우지 않음 */
    { const ld = !M.items.length && !!API && !pulled && !pullTried; box.setAttribute("aria-busy", String(ld)); if (ld) box.innerHTML = '<div class="group loadbox" role="status"><div class="lsk"></div><div class="lsk"></div><div class="lsk"></div><span class="empty">발주 품목 불러오는 중…</span></div>'; } /* 12/6 처음 받는 동안 빈 목록 대신 회색 카드 자리 + 한 줄 */
    if (orderFocus) { const el = document.querySelector(`#v-main .cell[data-key="${CSS.escape(orderFocus.key)}"]`); if (el) { const f = el.querySelectorAll("input")[orderFocus.f]; if (f) { if (orderFocus.y != null) { f.focus({ preventScroll: true }); window.scrollBy(0, f.getBoundingClientRect().top - orderFocus.y); } else f.focus(); } } orderFocus = null; }
    $("cats").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.c === cat));
    renderDepts(M);
    renderLocs(M);
    { const cr = $("catsRow"); if (cr) cr.hidden = scope !== "foh"; } /* 12/11 KM "분류·업체 안 보이게": BOH는 숨김, FOH는 다른 업체 목록으로 가는 길이라 남김 */
    /* 12/11 KM "카테고리 카드 항상 보이게": 위치를 켜도 정렬 줄을 숨기지 않음(카드가 위아래로 튀지 않게). 위치를 켠 동안엔 선반 순서라 정렬 단추는 꺼진 모양, 누르면 위치가 꺼지고 그 정렬로 */
    $("sorts").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(!locSel && b.dataset.s === sortSel)));
  }
  $("sorts").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; sortSel = b.dataset.s; locSel = null; try { localStorage.setItem("order-sort", sortSel); } catch {} renderList(); });

  $("cats").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; cat = cat === b.dataset.c ? null : b.dataset.c; $("q").value = ""; renderList(); });
  $("q").addEventListener("input", renderList);
  $("locScope").addEventListener("click", (e) => { const b = e.target.closest("button[data-s]"); if (!b) return; locFoh = b.dataset.s === "foh"; locTab = "dry"; if ($("locQ")) $("locQ").value = ""; renderLocEdit(); });
  $("locQ").addEventListener("input", renderLocEdit);
  $("locTabs").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; locTab = b.dataset.t; renderLocEdit(); });
  $("locHide").addEventListener("click", () => { locTab = locTab === "hide" ? "dry" : "hide"; renderLocEdit(); });
  $("locList").addEventListener("click", (e) => {
    const row = e.target.closest(".lrow"); if (!row) return;
    const k = row.dataset.key, it = model().items.find((i) => i.key === k); if (!it) return;
    if (e.target.closest("[data-side]")) {
      const toFoh = !it.foh, LS = toFoh ? LOCS_FOH : LOCS, patch = { side: toFoh ? "foh" : "boh" };
      if (!LS.some(([x]) => x === locOf(it))) patch.loc = "dry";
      saveLoc(k, patch); locFoh = toFoh; if (locTab !== "hide" && !LS.some(([x]) => x === (patch.loc || locOf(it)))) locTab = "dry";
      renderLocEdit(); return;
    }
    if (e.target.closest("[data-item]")) { openItem(k); return; }
    if (e.target.closest("[data-hide]")) { saveLoc(k, { hide: 1 }); renderLocEdit(); return; }
    if (e.target.closest("[data-show]")) { saveLoc(k, { hide: null }); locTab = (locFoh ? LOCS_FOH : LOCS).some(([x]) => x === locOf(it)) ? locOf(it) : "dry"; renderLocEdit(); return; }
    if (e.target.closest("[data-use]")) { saveLoc(k, { show: 1, hide: null }); renderLocEdit(); return; }
    const mv = e.target.closest("[data-mv]");
    if (mv && locTab !== "hide") {
      const rows = [...$("locList").querySelectorAll(".lrow")], i = rows.indexOf(row), j = i + (+mv.dataset.mv);
      if (j < 0 || j >= rows.length) return;
      if (+mv.dataset.mv < 0) $("locList").insertBefore(row, rows[j]); else $("locList").insertBefore(rows[j], row);
      renumber(); return;
    }
    const b = e.target.closest("[data-loc]"); if (!b) return;
    const to = b.dataset.loc;
    if (to === locTab) { saveLoc(k, { loc: to }); renderLocEdit(); return; } // 추정 → 확인
    const n = model().items.filter((i) => !i.ledgerOnly && !i.hidden && !!i.foh === locFoh && locOf(i) === to).length;
    saveLoc(k, { loc: to, ro: n + 1000 }); renderLocEdit(); // 다른 위치 맨 아래로
  });
  // 손잡이로 끌어 옮기기 (손가락·마우스 같이). 끄는 동안 행이 손을 따라가고, 놓으면 그 자리에 저장
  $("locList").addEventListener("pointerdown", (e) => {
    if (($("locQ").value || "").trim()) return;
    const h = e.target.closest(".grip"); if (!h) return;
    e.preventDefault();
    const row = h.closest(".lrow"), box = $("locList"), y0 = e.clientY, top0 = row.offsetTop, sy0 = window.scrollY;
    row.classList.add("drag"); h.setPointerCapture(e.pointerId);
    // 11/30 KM "발주품목 순서 바꿀 때 스크롤 끌어서 올라가게": 끄는 손이 화면 위·아래 끝(하단 메뉴 위)에 가까우면 그쪽으로 저절로 스크롤 — 가까울수록 빠르게
    let lastY = y0, raf = 0;
    const place = () => {
      const dy = lastY - y0 + (window.scrollY - sy0);
      row.style.transform = `translateY(${dy}px)`;
      const mid = top0 + row.offsetHeight / 2 + dy;
      const rows = [...box.querySelectorAll(".lrow:not(.drag)")];
      const before = rows.find((r) => r.offsetTop + r.offsetHeight / 2 > mid);
      box.querySelectorAll(".lrow").forEach((r) => r.classList.remove("over-top", "over-end"));
      if (before) before.classList.add("over-top"); else if (rows.length) rows[rows.length - 1].classList.add("over-end");
      row._before = before || null;
    };
    const EDGE = 84; let held = 0;
    const tick = (t) => {
      raf = 0;
      const dk = $("dock"), r = dk && dk.getBoundingClientRect(), bot = r && r.height > 0 && r.top < window.innerHeight ? r.top : window.innerHeight; // 하단 메뉴(고정이라 offsetParent 없음) 위가 아래 끝
      const v0 = lastY < EDGE ? -Math.min(24, Math.ceil((EDGE - lastY) / 3)) : lastY > bot - EDGE ? Math.min(24, Math.ceil((lastY - (bot - EDGE)) / 3)) : 0;
      if (!v0) { held = 0; return; }
      if (!held) held = t; const v = Math.round(v0 * (1 + Math.min(2, (t - held) / 1000))); // 끝에 오래 대고 있을수록 빨라짐(1초에 2배, 2초 뒤 3배) — 긴 목록 맨 끝까지
      if (!v) return;
      const was = window.scrollY; window.scrollBy(0, v);
      if (window.scrollY !== was) place();
      raf = requestAnimationFrame(tick);
    };
    const move = (ev) => { lastY = ev.clientY; place(); if (!raf) raf = requestAnimationFrame(tick); };
    const up = () => {
      cancelAnimationFrame(raf); raf = 0;
      h.removeEventListener("pointermove", move); h.removeEventListener("pointerup", up); h.removeEventListener("pointercancel", up);
      box.querySelectorAll(".lrow").forEach((r) => r.classList.remove("over-top", "over-end"));
      row.classList.remove("drag"); row.style.transform = "";
      if (row._before !== undefined) { if (row._before) box.insertBefore(row, row._before); else box.appendChild(row); renumber(); }
    };
    h.addEventListener("pointermove", move); h.addEventListener("pointerup", up); h.addEventListener("pointercancel", up);
  });
  $("depts").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; deptSel = deptSel === b.dataset.d ? null : b.dataset.d; $("q").value = ""; renderList(); });
  $("locs").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; locSel = locSel === b.dataset.l ? null : b.dataset.l; $("q").value = ""; renderList(); });

  // ---------- 프랩 ----------
  // 프랩 1일 예상: 최근 판매 달의 프랩 사용량 ÷ 그달 Gross × 오늘 Forecast
  // 프랩 1일 예상을 주방에서 세는 단위로: 레시피 1번 분량(1X), 포션, 또는 원재료 PK/EA
  // 프랩 시트 이름 → Prep 레시피 (11/26: 이름 먼저. 11/25 새 레시피에서 번호(3-1·5-10…)가 바뀌어, 번호로 먼저 찾으면
  //  '매시드 포테이토' → Cream G.B.G, '소테 새우' → Shrimp Marinade처럼 엉뚱한 레시피가 잡혔음. 이름이 안 맞을 때만 번호)
  // 이름으로도 못 맞추는 것 (11/26 실제 자료에서 확인): 시트 이름 → Prep 레시피 이름, null = 레시피 없음
  const PREP_SHEET = { "씨푸드 믹스 포션 또잉": "Seafood mix Portion Thawing", "소테 새우": "Saute Shrimp", "매시드 포테이토": "Mashed Potato", "립 포션": null };
  function prepPdfOf(M, x) {
    const pm = (db.prepMap || {})[x.name] || PREP_SHEET[x.name]; if (pm) { const f = M.prep.find((p) => p.name === pm); if (f) return f; }
    if (PREP_SHEET[x.name] === null) return null; // 레시피 없는 프랩 (립 포션 = 폭립 그대로)
    let top = null, sc = 0;
    M.prep.forEach((p) => [toKo(p.name), PREP_KO[p.name.toLowerCase()], p.short].filter(Boolean).forEach((k) => { const v = dice(k, x.name); if (v > sc) { sc = v; top = p; } }));
    if (sc > 0.75) return top;
    return (x.code && M.prep.find((p) => p.code === x.code)) || (sc > 0.6 ? top : null);
  }
  function prepExpect(M, name, code, gToday, pdf, bump) {
    const p = pdf || M.prep.find((x) => (code && x.code === code) || x.name === name || dice(toKo(x.name), name) > 0.7 || dice(x.name, name) > 0.9);
    const r = p && prepExpectFor(M, p, gToday, bump);
    if (r && r.shelf == null) r.shelf = p.shelf;
    // cfg.label: 단위 이름만 바꿔 보여줌 (냉동마늘쫑 1EA = 1팩 → PK)
    const cf = (p && (db.prepCfg || {})[p.name]) || {};
    if (r && cf.label) r.label = cf.label; // 계산·반올림·학습은 원래 단위로
    // cfg.memo: 이름 아래 설명 (2X = 1/6 팬 1개), cfg.hot: 빨간 글씨로 (1kg = 라자냐 7오더)
    if (r && cf.memo) r.memo = cf.memo;
    if (r && cf.hot) r.hot = cf.hot;
    return r || null;
  }
  function prepExpectFor(M, p, gToday, bump) { /* bump(키) = Gross 100만원당 더할 양 (가족 행사일 웰컴 샐러드 넘침) */
    const lastB = M.withB[M.withB.length - 1];
    if (!lastB || !lastB.prepUse) return null;
    // 프랩 사용량은 최근 3개월 메뉴 판매 기준 (Gross 100만원당), 커팅비프 나누기만 최근 달 판매 그대로
    const perL = (v) => (v / (lastB.gross / 1e6)) * (gToday / 1e6);
    const per = (v) => v * (gToday / 1e6);
    const y = String(p.yield || "");
    const yg = (() => { const m = /([\d.,]+)\s*(kg|g|l|ml)\b/i.exec(y); if (!m) return null; const v = num(m[1]); return /^(kg|l)$/i.test(m[2]) ? v * 1000 : v; })();
    const yn = (() => { const m = /([\d.]+)\s*(portion|order|ea|개|인분)/i.exec(y); return m ? num(m[1]) : null; })();
    // 최근 3개월 평균과 최근 달 중 큰 쪽 (라자냐처럼 요즘 더 나가는 건 최근 달, 반짝 줄어든 건 평균으로 모자라지 않게)
    const lastR = (k) => (lastB.prepUse.get(k) || 0) / (lastB.gross / 1e6);
    let g = Math.max(M.blend.prep.get(p.name) || 0, lastR(p.name)), ea = Math.max(M.blend.prep.get(p.name + "|ea") || 0, lastR(p.name + "|ea"));
    if (bump) { g += bump(p.name) || 0; ea += bump(p.name + "|ea") || 0; }
    const cfg = (db.prepCfg || {})[p.name] || {};
    const shelf = p.shelf;
    // cfg.rate: 매장 기준 "Gross 100만원당 몇 단위" (로즈마리 400만원당 1팩 = 0.25)
    if (cfg.rate) return { e: cfg.rate * (gToday / 1e6), unit: cfg.unit || "EA" };
    // 커팅비프: 시즐 스테이크&립 1개마다 채끝 270g에서 100g이 나옴. 스테이크 파스타·샐러드·플래터·피자에 먼저 쓰고 모자라면 부채살 1/2컷
    if (cfg.split || cfg.shortOf) {
      const sp = cfg.split || ((db.prepCfg || {})[cfg.shortOf] || {}).split; if (!sp) return null;
      const dp = cfg.split ? p.name : cfg.shortOf;
      const sales = ((M.salesOf ? M.salesOf(lastB.m) : mget(lastB.m).sales) || { rows: [] }).rows;
      const n = sales.reduce((a, r) => { const x = M.resolveMenu(r.menu, r.cat); return a + (x && x.recipe && x.recipe.name.startsWith(sp.from) ? r.qty * (x.mult || 1) : 0); }, 0);
      const need = (lastB.prepUse.get(dp) || 0) + (lastB.prepUse.get(dp + "|ea") || 0) * (sp.portion || 110);
      const supply = n * sp.g;
      if (cfg.split) return { e: perL(Math.min(need, supply)) / sp.g, unit: "포션", note: `시즐 스테이크&립 1개당 ${sp.g}g` };
      const it = M.items.find((i) => i.key === cfg.item);
      const halves = perL(Math.max(0, need - supply)) / (sp.portion || 110);
      return { e: halves / (cfg.per || 2), unit: (it && it.pk.stock) || "EA", note: `커팅비프 부족분 · 1EA = 1/2컷 ${cfg.per || 2}개` };
    }
    // 매장에서 정한 단위 (prepCfg): X = 레시피 1번 분량, PK = 원재료 팩(item) 또는 1포션 1팩, EA = 개수
    if (cfg.unit) {
      const batchG = yg || p.ing.reduce((a, i) => { const q = parseQty(i.w, i.v) || {}; return a + (q.g || q.ml || 0); }, 0) || null;
      // 라인 레시피에 "25 g | 6 ea"처럼 같이 적힌 걸로 1개 무게를 구함
      const eaGs = []; M.line.forEach((r) => r.ing.forEach((i) => { const t = M.resolveIng(i.n), q = parseQty(i.w, ""), c = parseQty("", i.v); if (t && t.kind === "prep" && t.id === p.name && q && q.g && c && c.ea) eaGs.push(q.g / c.ea); }));
      const eaG = cfg.eaG || (eaGs.length ? eaGs.reduce((a, b) => a + b, 0) / eaGs.length : yg && yn ? yg / yn : null);
      const base = { batch: cfg.batch ?? !/^(EA|포션|g)$/.test(cfg.unit), step: cfg.step || 1, shelf };
      // cfg.panG: 매장에서 담는 통 단위 (서드 = 1/3 팬, 식스 = 1/6 팬, 나인 = 1/9 팬) 한 통의 g. 포션으로 쓴 건 portionG로 g 환산
      if (cfg.panG) {
        const pG = cfg.portionG || eaG || (yg && yn ? yg / yn : batchG);
        return { ...base, e: per(g + ea * (pG || 0)) / cfg.panG, unit: cfg.unit, note: cfg.note || "" };
      }
      const stepNote = cfg.step > 1 ? `${cfg.step}${cfg.unit}씩` : "";
      const join = (...a) => a.filter(Boolean).join(" · ");
      if (cfg.unit === "X" && batchG) return { ...base, e: per(g + ea * (eaG || 0)) / batchG, unit: "X", note: join(`1X = ${won(batchG)}g`, cfg.note, stepNote) };
      // from: "ledger" = 그 원재료의 수불현황 실제 사용량으로 (만다린 캔처럼 레시피 개수로는 캔을 셀 수 없을 때)
      if (cfg.item && cfg.from === "ledger") {
        const it = M.items.find((i) => i.key === cfg.item);
        // 단위를 g으로 정하면 품목 1단위 g으로 환산 (깐마늘 1EA = 1kg)
        const f = it && cfg.unit === "g" && it.pk.g ? it.pk.g : 1;
        if (it && it.rateA != null) return { ...base, e: (it.fixedA + it.rateA * (gToday / 1e6)) * f, unit: cfg.unit || it.pk.stock || "EA", note: join(cfg.note || it.name, stepNote) };
      }
      if (cfg.unit === "PK" && cfg.item) {
        const it = M.items.find((i) => i.key === cfg.item), st = it && toStock({ g: per(g + ea * (eaG || 0)) }, it.pk);
        if (st != null) return { ...base, e: st, unit: it.pk.stock || "PK", note: join(it.name, stepNote) };
      }
      if (cfg.unit === "PK" && eaG) return { ...base, e: per(ea + g / eaG), unit: "PK", note: join(`1PK = 1포션 (${won(eaG)}g)`, stepNote) };
      // cfg.per: 1EA에 든 개수 (브리오슈 1덩이 = 8조각)
      if (cfg.unit === "EA") return { ...base, e: per(ea + (eaG ? g / eaG : 0)) / (cfg.per || 1), unit: "EA", note: join(cfg.note, stepNote) };
    }
    // 원재료가 품목 하나면 그 품목의 발주단위(PK 등)로: 브로콜리, 핑거립처럼 포션 무게만 정해진 프랩
    const ings = p.ing.map((i) => ({ i, t: M.resolveIng(i.n) })).filter((x) => x.t && !x.t.skip && !(x.t.kind === "prep" && x.t.id === p.name));
    const itemOf = (x) => x && x.t.kind === "item" && M.items.find((it) => it.key === x.t.id);
    // 1포션 무게: Yield에 g이 있으면 그것, "1 Portion"·빈 Yield처럼 개수만 있으면 재료 무게 합 ÷ 개수 (치킨 다이스 포션 = 닭가슴살 50g)
    const ingG = p.ing.reduce((a, i) => { const q = parseQty(i.w, i.v) || {}; return a + (q.g || 0); }, 0);
    const portionG = yg && (/\bor\b/i.test(y) || yn === 1) ? yg : null;
    const ingPortionG = !yg && ingG && (yn || !y.trim()) ? ingG / (yn || 1) : 0;
    // cfg.raw: 프랩 레시피에 원재료가 자기 자신으로 적힌 경우(루꼴라, 할라피뇨 등) 실제 원재료 품목
    const raw1 = (cfg.raw && M.items.find((i) => i.key === cfg.raw)) || (ings.length === 1 && itemOf(ings[0])) || null;
    // 레시피로 사용량을 못 구하면 원재료의 수불현황 실제 사용량으로
    const G100 = gToday / 1e6;
    const ledgerFallback = () => {
      if (raw1 && raw1.rateA != null) return { e: raw1.fixedA + raw1.rateA * G100, unit: raw1.pk.stock || raw1.unit || "EA", note: `${raw1.name} 사용량 기준` };
      const batchG = yg || p.ing.reduce((a, i) => { const q = parseQty(i.w, i.v) || {}; return a + (q.g || q.ml || 0); }, 0);
      const c = ings.map((x) => ({ it: itemOf(x), q: parseQty(x.i.w, x.i.v) })).filter((x) => x.it && x.it.rateA != null && x.q && (x.q.g || x.q.ml) && (x.it.pk.g || x.it.pk.ml))
        .sort((a, b) => (b.q.g || b.q.ml) - (a.q.g || a.q.ml))[0];
      if (c && batchG) {
        const n = ((c.it.fixedA + c.it.rateA * G100) * (c.it.pk.g || c.it.pk.ml)) / (c.q.g || c.q.ml);
        // "1 Order"짜리는 1포션씩 만드니 포션으로
        return yn === 1 && !yg ? { e: n, unit: "포션", note: `1포션 = ${won(batchG)}g · ${c.it.name} 사용량 기준` } : { e: n, unit: "X", batch: true, note: `1X = ${won(batchG)}g · ${c.it.name} 사용량 기준` };
      }
      if (g) return { e: per(g) / 1000, unit: "kg" };
      return null;
    };
    if (raw1 && (portionG || !yg)) {
      // g과 포션이 섞여 쓰이면 포션도 g으로 (포션만 쓰는 건 아래에서 포션 단위로 보여줌)
      const it = raw1, G = g + ea * (portionG || (g ? ingPortionG : 0));
      const s = G ? toStock({ g: per(G) }, it.pk) : null;
      if (s != null) return { e: s, unit: it.pk.stock || it.unit || "EA", note: it.name };
    }
    // 원재료 여러 개를 g으로 섞는 포션(머쉬룸 믹스 = 새송이 30g + 느타리 30g)은 kg으로
    const parts = ings.map((x) => ({ n: itemOf(x) ? itemOf(x).name : null, g: (parseQty(x.i.w, x.i.v) || {}).g })).filter((x) => x.n && x.g);
    if (!yg && ea && parts.length > 1 && parts.length === ings.length) {
      const sum = parts.reduce((a, x) => a + x.g, 0), G = g + ea * sum;
      const lo = Math.min(...parts.map((x) => x.g));
      return { e: per(G) / 1000, unit: "kg", note: `${parts.map((x) => x.n.replace(/\(.*\)/, "")).join(" + ")} ${parts.map((x) => Math.round(x.g / lo)).join(":")}` };
    }
    if (!g && !ea) return ledgerFallback();
    if (portionG) return { e: per(ea + g / portionG), unit: "포션", note: `1포션 = ${won(portionG)}g` };
    // "10 Order"처럼 오더 수로 정해진 프랩은 오더로 (cfg.step 단위로 만듦)
    if (yn > 1 && /order/i.test(y) && !yg && !/약/.test(y) && ea) return { e: per(ea), unit: "오더", batch: true, step: cfg.step || 1, shelf: p.shelf, note: cfg.step > 1 ? `${cfg.step}오더씩` : "" };
    if (/약/.test(y) && !yg) return ledgerFallback(); // "약 15 Order"는 기준이 없어 원재료 사용량으로
    // "850g (약 10 Portion)"처럼 둘 다 있으면 포션을 g으로 바꿔 합침
    if (yg && yn && ea) { g += ea * (yg / yn); ea = 0; }
    if (yg && g && !ea) return { e: per(g) / yg, unit: "X", batch: true, note: `1X = ${won(yg)}${/ml|l\b/i.test(y) ? "ml" : "g"}` };
    if (ea && !g) return yn > 1 ? { e: per(ea) / yn, unit: "X", batch: true, note: `1X = ${yn}포션` } : { e: per(ea), unit: "포션" };
    return yg ? { e: per(g) / yg, unit: "X", batch: true, note: `1X = ${won(yg)}g` } : ledgerFallback();
  }
  // 프랩 재고 학습: 어제 재고 + 어제 만든 양(앱이 보여준 필요량) − 오늘 재고 = 하루 실제 사용량
  //  실제 ÷ 앱 예상(하루치)의 중앙값을 그 프랩의 보정 배수로 (3번 이상, 0.5~2배)
  function prepLearn(id, unit) {
    const byDay = new Map();
    (db.prepLog || []).filter((l) => l.id === id && l.u === unit).forEach((l) => byDay.set(l.t.slice(0, 10), l));
    const days = [...byDay.keys()].sort(), r = [];
    for (let i = 1; i < days.length; i++) {
      if (addDays(days[i - 1], 1) !== days[i]) continue; // 하루 사이만 (그 사이 만든 양을 모르면 뺌)
      const a = byDay.get(days[i - 1]), b = byDay.get(days[i]);
      const actual = num(a.s) + (num(a.need) || 0) - num(b.s);
      if (actual > 0 && a.e > 0) r.push(Math.min(5, Math.max(0.2, actual / a.e)));
    }
    const last = r.slice(-10).sort((x, y) => x - y);
    return { k: last.length >= 3 ? Math.min(2, Math.max(0.5, last[Math.floor(last.length / 2)])) : 1, n: r.length };
  }
  // 12/6 KM "엑셀로 뽑아서 쓰거든": 프랩 계산을 날짜(d)마다 할 수 있게 뺌 — 프랩 탭(오늘)과 엑셀 저장(7일)이 같은 계산을 씀
  function prepEntries(M, d) {
    const g = dayGross(d, false);
    const sheet = M.prepSheet;
    const hid = new Set(db.hide || []); /* 12/7 KM "어니언 이제 삭제품목": 숨긴 품목에 있는 프랩 줄(이름 또는 '번호 이름')은 프랩 탭·엑셀에서 뺌 */
    const list = sheet.length ? sheet.filter((x) => !hid.has(x.name) && !hid.has(`${x.code || ""} ${x.name}`.trim())).map((x) => ({ name: x.name, code: x.code || "", shelf: x.shelf, section: x.section || "", pan: x.pan || "" }))
      : M.prep.map((p) => ({ name: p.short || p.name, code: p.code || "", shelf: p.shelf }));
    const entries = list.map((x) => {
      // prepMap: 프랩 시트 이름 → Prep 레시피 이름 (자동으로 못 맞춘 것)
      const pdf = prepPdfOf(M, x);
      const ex = prepExpect(M, x.name, x.code, g.v, pdf);
      // 12/1 가족 행사일엔 웰컴 만다린 샐러드가 쓰는 프랩(치킨 다이스 등)을 더: 그날 배수 famK = (평소 + 넘침) ÷ 평소
      let famK = 1;
      const fx = M.famX, fb = fx && fx.delta > 0 && pdf ? (k) => fx.delta * (fx.prep.get(k) || 0) : null;
      if (ex && fb && (fb(pdf.name) || fb(pdf.name + "|ea"))) { const ex2 = prepExpect(M, x.name, x.code, g.v, pdf, fb); if (ex2 && ex.e > 0 && ex2.e > ex.e) famK = ex2.e / ex.e; }
      const famOnD = (d) => famK > 1 && famDay(d), gEff = (d) => dayGross(d, false).v * (famOnD(d) ? famK : 1);
      if (ex && famOnD(d)) ex.e *= famK;
      const shelf = x.shelf || (pdf && pdf.shelf) || (ex && ex.shelf) || null;
      // 한 번에 만드는 소스·오더류는 쉘프라이프 동안 쓸 양으로
      // 한 번에 만드는 프랩은 쉘프라이프의 절반 기간 Forecast 합으로 (3days → 1.5days, 1day는 그대로)
      const days = shelf > 1 ? shelf / 2 : 1;
      const id0 = (x.code ? x.code + " " : "") + x.name;
      if (ex) {
        ex.eRaw = ex.e; // 학습 전 하루 예상 (채점용)
        const L = prepLearn(id0, ex.unit);
        if (L.k !== 1) { ex.e *= L.k; if (Math.abs(L.k - 1) >= 0.05) ex.note = [ex.note, `재고 학습 ×${L.k.toFixed(2)}`].filter(Boolean).join(" · "); }
      }
      // 하루 예상(학습 반영)과 내일 예상: 오늘은 충분해도 내일 아침에 바로 만들어야 하는지(ASAP) 판단용
      const eB = ex ? ex.e / (famOnD(d) ? famK : 1) : 0; /* 오늘 하루 평소 몫 (가족 행사 배수 빼고) */
      if (ex) { ex.eDay = ex.e; ex.eTomorrow = g.v > 0 ? eB * gEff(addDays(d, 1)) / g.v : ex.e; }
      if (ex && ex.batch && days > 1 && g.v > 0) {
        const full = Math.floor(days), part = days - full;
        let sG = part * gEff(addDays(d, full)); for (let y = d; y < addDays(d, full); y = addDays(y, 1)) sG += gEff(y);
        ex.e = eB * sG / g.v;
      }
      if (ex && famK > 1) { const fd = [0, 1, 2].map((i) => addDays(d, i)).filter(famDay); if (fd.length) ex.note = [ex.note, `가족 행사 ${fd.map((y) => (y === TODAY ? "오늘" : mmdd(y))).join("·")} ×${famK.toFixed(2)}`].filter(Boolean).join(" · "); }
      // 이름 아래: Prep 레시피의 Yield (있으면 "1X = 650g"은 겹치니 뺌)
      const yl = pdf && pdf.yield && !/as needed/i.test(pdf.yield) ? `Yield : ${pdf.yield}` : "";
      if (ex) ex.note = [yl, ex.memo, ...String(ex.note || "").split(" · ").filter((t) => t && !(yl && /^1X = [\d,.]+\s*(g|ml)$/i.test(t)))].filter(Boolean).join(" · ");
      return { ...x, shelf, ex, pdf, id: (x.code ? x.code + " " : "") + x.name };
    });
    return { g, list, entries };
  }
  // 2days 이상 프랩은 오늘 쓸 양 + 내일 아침(반나절)치까지 있어야 충분 → 아슬아슬하면 오늘 미리 만들도록 필요량으로
  const prepTarget = (ex, shelf) => (shelf && shelf <= 1 ? ex.e : Math.max(ex.e * 1.1, ex.eDay + ex.eTomorrow * 0.5));
  // 프랩은 소수 첫째 자리까지 (2.0, 1.5). 예상은 반올림, 필요량은 올림, 0보다 크면 최소 0.1. g·cc는 정수
  const prepRpu = (v, u, up) => {
      if (/^(g|cc)$/.test(u)) return String(v > 1e-9 ? Math.max(1, up ? Math.ceil(v - 1e-9) : Math.round(v)) : 0);
      return (v > 1e-9 ? Math.max(0.1, (up ? Math.ceil(v * 10 - 1e-6) : Math.round(v * 10)) / 10) : 0).toFixed(1);
    };
  // g은 1000 넘으면 kg, cc는 L로 보여줌
  const prepDisp = (unit, e) => unit === "g" && e >= 1000 ? { u: "kg", f: 1000 } : unit === "cc" && e >= 1000 ? { u: "L", f: 1000 } : { u: unit, f: 1 };
  function renderPrep() {
    const M = model();
    const { g, list, entries } = prepEntries(M, TODAY);
    $("prepBanner").className = "banner" + (g.src === "fc" ? "" : " soft");
    $("prepBanner").innerHTML = `<span>오늘 ${DOW[dow(TODAY)]}요일 Forecast${g.src === "fc" ? ((() => { const raw = num(((db.forecast || {})[TODAY] || {}).fc), pc = raw > 0 ? Math.round((g.v / raw - 1) * 100) : 0; return pc ? ` (보정 ${pc > 0 ? "+" : ""}${pc}%)` : ""; })()) : " (추정)"}</span><span>${won(g.v)}원</span>`;
    const store = db["prepOnhand." + TODAY] || {};
    const box = $("prepList");
    if (!list.length) { box.innerHTML = '<div class="empty"><b>프랩 목록이 없어요</b>데이터 파일에서 프랩 시트나 Prep 레시피를 올려 주세요.</div>'; return; }
    box.innerHTML = "";
    const rpu = prepRpu, disp = prepDisp;
    entries.forEach(({ name, code, shelf, ex, id }) => {
      const unit = ex ? ex.unit : "";
      const dd = ex ? disp(unit, ex.e) : { u: "", f: 1 };
      if (ex && ex.label && dd.f === 1) dd.u = ex.label;
      const v = { s: store[id] ?? "" };
      const d = document.createElement("div");
      d.className = "cell";
      const draw = () => {
        v.need = 0;
        if (!ex) return '<span class="need none"><b>?</b><span>필요량</span></span>';
        if (v.s === "") return '<span class="need none"><b>–</b><span>필요량</span></span>';
        const target = prepTarget(ex, shelf);
        let r = target - (num(v.s) * dd.f || 0);
        if (r <= ex.e * 0.03) return `<span class="need enough"><b>충분</b><span>${extraTxt(-r / dd.f, dd.u)}</span></span>`;
        if (ex.step > 1 || ex.unit === "EA") r = Math.ceil(r / (ex.step || 1) - 1e-9) * (ex.step || 1); // EA는 통으로
        v.need = +rpu(r / dd.f, dd.u, true) * dd.f; // 학습용: 이만큼 만든다고 봄
        return `<span class="need buy"><b>${rpu(r / dd.f, dd.u, true)}<small>${esc(dd.u)}</small></b><span>필요량</span></span>`;
      };
      d.innerHTML =
        `<div class="c-top"><span class="c-name">${code ? `<small style="color:var(--muted);font-weight:600;margin-right:5px">${esc(code)}</small>` : ""}${esc(name)}${ex && (ex.note || ex.hot) ? `<small class="pnote">${esc(ex.note || "")}${ex.hot ? `${ex.note ? " · " : ""}<em class="hot">${esc(ex.hot)}</em>` : ""}</small>` : ""}</span>${shelf ? `<span class="chip d${Math.min(shelf, 3)}">${shelf}${shelf > 1 ? "days" : "day"}</span>` : ""}</div>` +
        `<div class="p-bot"><label class="fld"><span>재고(On Hand)${dd.u ? ` <em class="u">${esc(dd.u)}</em>` : ""}</span><input type="number" step="any" min="0" enterkeyhint="next" placeholder="–" value="${esc(v.s)}" aria-label="${esc(name)} 재고"></label>` +
        `<span class="fld ro"${ex && ex.note ? ` title="${esc(ex.note)}"` : ""}><span>예상${dd.u ? " " + esc(dd.u) : ""}</span><b>${ex ? rpu(ex.e / dd.f, dd.u) : "–"}</b></span><span class="needbox">${draw()}</span></div>`;
      const inp = d.querySelector("input");
      // 엔터(다음)를 누르면 바로 아래 프랩 재고칸으로 (iOS도 리턴 키가 나오게 type=number)
      inp.addEventListener("keydown", (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        const all = [...$("prepList").querySelectorAll("input")], next = all[all.indexOf(inp) + 1];
        if (next) { next.focus(); next.scrollIntoView({ block: "center", behavior: "smooth" }); } else inp.blur();
      });
      inp.addEventListener("input", () => { v.s = inp.value.trim(); swapNeed(d.querySelector(".needbox"), draw()); });
      inp.addEventListener("change", () => {
        const all = { ...(db["prepOnhand." + TODAY] || {}) }; if (v.s === "") delete all[id]; else all[id] = v.s; setKey("prepOnhand." + TODAY, all);
        // 학습 기록: 재고·만들 양·앱 하루 예상을 같은 단위(ex.unit 기준)로
        if (ex && v.s !== "" && isFinite(num(v.s))) appendKey("prepLog", { t: localStamp(), id, u: ex.unit, s: num(v.s) * dd.f, need: v.need || 0, e: ex.eRaw });
      });
      box.appendChild(d);
    });
  }

  // ---------- 프랩 시트 엑셀 저장 (12/6 KM "엑셀로 뽑아서 쓰거든") ----------
  //  엑셀 도구(ExcelJS)는 처음 누를 때만 내려받음.
  const XLJS = "https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js";
  let xljsP = null;
  const loadExcelJS = () => window.ExcelJS ? Promise.resolve(window.ExcelJS) : (xljsP = xljsP || new Promise((ok, fail) => {
    const sc = document.createElement("script"); sc.src = XLJS; sc.async = true;
    sc.onload = () => (window.ExcelJS ? ok(window.ExcelJS) : fail(new Error("엑셀 도구를 쓸 수 없어요")));
    sc.onerror = () => { xljsP = null; fail(new Error("엑셀 도구를 내려받지 못했어요 (인터넷 확인)")); };
    document.head.appendChild(sc);
  }));
  // 한 날의 프랩 줄: 화면 단위(kg·L 바꿈 포함) 기준 예상 e · 목표 t · 올림 단위 st
  function prepXRows(M, d) {
    const { g, entries } = prepEntries(M, d);
    const rows = entries.map(({ name, code, shelf, section, pan, ex }) => {
      if (!ex) return { name, code, section, shelf, pan, note: "", u: "", e: null, t: null, st: 0.1, base: null, bu: "" };
      const dd = prepDisp(ex.unit, ex.e); if (ex.label && dd.f === 1) dd.u = ex.label;
      const st = ex.step > 1 || ex.unit === "EA" ? (ex.step || 1) : /^(g|cc)$/.test(dd.u) ? 1 : 0.1;
      return { name, code, section, shelf, pan, note: ex.note || "", u: dd.u, e: +prepRpu(ex.e / dd.f, dd.u), eRaw: ex.e / dd.f, eDay: (ex.eDay || ex.e) / dd.f, t: prepTarget(ex, shelf) / dd.f, st, base: ex.e, bu: ex.label || ex.unit };
    });
    return { g, rows };
  }
  // KM 프랩 시트 틀(12/6 KM "내 프랩시트 틀로" · "그래 저거를 최첨단으로"): 월~일 한 장, 날마다 ON HAND · PREP · ASAP.
  //  HOT / COLD 나눔·보관 Pan·주말(목~일) 빨강은 KM 시트 그대로. PREP 은 수식: 재고(ON HAND) 비면 그날 목표, 적으면 만들 양(0이면 '충분').
  //  ASAP 은 재고가 그날 쓸 양보다 적으면 ●. 숫자는 프랩 탭과 같은 계산(prepXRows).
  //  정렬(12/6 KM "시각적 정렬"): 번호·프랩명 칸을 나눠 이름 왼쪽 맞춤, 단위는 '단위' 칸에 한 번만, 숫자 칸은 숫자만 오른쪽 맞춤(소수점 줄 맞춤).
  async function exportPrepXlsx() {
    const btn = $("prepXlsx"); if (btn) { btn.disabled = true; btn.dataset.t = btn.dataset.t || btn.innerHTML; btn.textContent = "엑셀 만드는 중…"; }
    try {
      const EJ = await loadExcelJS(), M = model();
      const w0 = dow(TODAY), mon = addDays(TODAY, w0 === 0 ? 1 : w0 === 6 ? 2 : 1 - w0); /* 토·일엔 다음 주, 평일엔 이번 주 월요일부터 */
      const days = Array.from({ length: 7 }, (_, i) => addDays(mon, i)), data = days.map((d) => ({ d, ...prepXRows(M, d) }));
      const F = "맑은 고딕", RED = "FFFF0000", GRN = "FF00B050", HEAD = "FFB8CCE4", INK = "FF1F6B4F", GREY = "FF595959";
      const fnt = (size, bold = false, argb = "FF000000", ex = {}) => ({ name: F, size, bold, color: { argb }, ...ex });
      const fill = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
      const mid = { horizontal: "center", vertical: "middle" }, num_ = { horizontal: "right", vertical: "middle", indent: 1 };
      const wb = new EJ.Workbook(); wb.creator = "발주앱";
      const ws = wb.addWorksheet("Prep", { properties: { tabColor: { argb: INK } }, views: [{ state: "frozen", xSplit: 5, ySplit: 4, zoomScale: 70 }] });
      // 왼쪽: 구역 | 번호 | 프랩명 | 단위 | 보관 Pan, 날마다 3칸, 오른쪽 거울: 보관 Pan | 번호·프랩명 | 구역
      const SEC = 1, NO = 2, NM = 3, UN = 4, PAN = 5, DC = days.map((_, k) => 6 + 3 * k), ZP = 27, ZN = 28, ZS = 29, NCOL = 29;
      ws.columns = [7, 7.5, 32, 7, 12, ...Array(21).fill(10.4), 12, 39.5, 7].map((width) => ({ width }));
      const L = (c) => ws.getColumn(c).letter;
      const set = (r, c, v, font, ex = {}) => { const x = ws.getCell(r, c); x.value = v; if (font) x.font = font; Object.assign(x, ex); return x; };
      const bd = (r, c, sides) => { const x = ws.getCell(r, c); x.border = { ...(x.border || {}), ...sides }; };
      const box = (r1, c1, r2, c2, style) => { const s = { style };
        for (let c = c1; c <= c2; c++) { bd(r1, c, { top: s }); bd(r2, c, { bottom: s }); }
        for (let r = r1; r <= r2; r++) { bd(r, c1, { left: s }); bd(r, c2, { right: s }); } };
      const grid = (r1, r2) => { for (let r = r1; r <= r2; r++) for (let c = 1; c <= NCOL; c++) { const t = { style: "thin", color: { argb: "FFA6A6A6" } }; bd(r, c, { top: t, bottom: t, left: t, right: t }); } };
      const weRed = (d) => [4, 5, 6, 0].includes(dow(d)); /* KM 시트: 목·금·토·일 머리 빨강 */
      const ymd = (d) => `${d.slice(2, 4)}.${d.slice(5, 7)}.${d.slice(8, 10)}`;
      const sn = $("storeName"), storeT = ((sn && sn.textContent) || "").replace(/^MG\s*/, "").trim(); /* 12/7 KM: 프랩 시트 제목은 '수원컨벤션센터점' */
      const title = `${storeT || "MG"} Prep Sheet`;
      const header = (r0, top) => {
        ws.mergeCells(r0, SEC, r0 + 2, NM); set(r0, SEC, top ? title : { formula: "A1", result: title }, fnt(20, true), { alignment: { ...mid, wrapText: true } });
        ws.mergeCells(r0, ZN, r0 + 2, ZS); set(r0, ZN, { formula: "A1", result: title }, fnt(20, true), { alignment: { ...mid, wrapText: true } });
        ["요일", "날짜", "FORCAST"].forEach((t, i) => { ws.mergeCells(r0 + i, UN, r0 + i, PAN); set(r0 + i, UN, t, fnt(13, true), { alignment: mid }); set(r0 + i, ZP, t, fnt(13, true), { alignment: mid }); });
        data.forEach(({ d, g }, k) => {
          const c = DC[k], fc = num(((db.forecast || {})[d] || {}).fc), est = !isFinite(fc), fv = est ? Math.round(g.v) || null : fc;
          [DOW[dow(d)], ymd(d), fv].forEach((x, i) => {
            ws.mergeCells(r0 + i, c, r0 + i, c + 2);
            const color = i === 0 && weRed(d) ? "FFFFFFFF" : i === 2 && est ? "FF7F7F7F" : "FF000000";
            set(r0 + i, c, top ? x : { formula: ws.getCell(1 + i, c).address, result: x }, fnt(22, i === 0, color, i === 2 && est ? { italic: true } : {}), { alignment: mid });
          });
          ws.getCell(r0 + 2, c).numFmt = "#,##0";
          if (weRed(d)) ws.getCell(r0, c).fill = fill(RED);
          if (top && est) ws.getCell(r0 + 2, c).note = "점장 Forecast 가 아직 없어 앱 데이터 예상(같은 요일 실적)으로 채움";
        });
        const h = r0 + 3; ws.mergeCells(h, ZN, h, ZS);
        [[NO, "번호"], [NM, "프랩명"], [UN, "단위"], [PAN, "보관 Pan"], [ZP, "보관 Pan"], [ZN, "프랩명"]].forEach(([c, t]) => set(h, c, t, fnt(11, true), { alignment: mid }));
        DC.forEach((c) => ["ON HAND", "PREP", "ASAP"].forEach((t, i) => set(h, c + i, t, fnt(10, true), { alignment: mid })));
        for (let c = 1; c <= NCOL; c++) ws.getCell(h, c).fill = fill(HEAD);
        [0, 1, 2].forEach((i) => (ws.getRow(r0 + i).height = 31)); ws.getRow(h).height = 26;
        grid(r0, h); box(r0, SEC, r0 + 2, NM, "thick"); box(r0, ZN, r0 + 2, ZS, "thick"); box(r0, 1, h, NCOL, "thick");
        DC.forEach((c) => box(r0, c, h, c + 2, "medium"));
      };
      // 줄: master.prep 순서 그대로, 구역(HOT·COLD …)마다 머리 다시
      const secs = []; data[0].rows.forEach((x, i) => { const s = x.section || "기타"; if (!secs.length || secs[secs.length - 1].s !== s) secs.push({ s, idx: [] }); secs[secs.length - 1].idx.push(i); });
      const secFill = (s) => (/HOT/i.test(s) ? RED : /COLD/i.test(s) ? GRN : "FFBFBFBF");
      let r = 1; const breaks = [], blocks = [];
      secs.forEach(({ s, idx }, si) => {
        if (si) { ws.getRow(r).height = 11.25; breaks.push(r - 1); r++; }
        header(r, si === 0); r += 4;
        const r1 = r, hgt = /COLD/i.test(s) ? 38.45 : 42.95;
        idx.forEach((i) => {
          const x0 = data[0].rows[i], pan = x0.pan || "";
          // 한 줄은 한 단위로: 어느 날이 kg·L 이면 그 줄 전부 큰 단위. 단위는 '단위' 칸에 한 번만 → 숫자 칸은 숫자만(소수점 줄 맞춤)
          const vs = data.map((y) => y.rows[i]), us = new Set(vs.filter((v) => v && v.t != null).map((v) => v.u));
          const big = us.has("kg") && us.has("g") ? "kg" : us.has("L") && us.has("cc") ? "L" : null;
          const unit = big || [...us][0] || "";
          set(r, NO, x0.code || null, fnt(12, true, GREY), { alignment: mid });
          set(r, NM, x0.name, fnt(15, true), { alignment: { horizontal: "left", vertical: "middle", indent: 1, shrinkToFit: true } });
          set(r, UN, unit || null, fnt(11, false, GREY), { alignment: mid });
          set(r, PAN, pan || null, fnt(12, false, RED), { alignment: { ...mid, shrinkToFit: true } });
          set(r, ZP, { formula: `${L(PAN)}${r}&""`, result: pan }, fnt(12, false, RED), { alignment: { ...mid, shrinkToFit: true } });
          set(r, ZN, { formula: `TRIM(${L(NO)}${r}&"  "&${L(NM)}${r})`, result: [x0.code, x0.name].filter(Boolean).join("  ") }, fnt(15, true), { alignment: { horizontal: "left", vertical: "middle", indent: 1, shrinkToFit: true } });
          vs.forEach((v, k) => {
            const c = DC[k], on = ws.getCell(r, c), pc = ws.getCell(r, c + 1), ac = ws.getCell(r, c + 2);
            on.alignment = num_; pc.alignment = num_; ac.alignment = mid;
            on.font = fnt(13); pc.font = fnt(13, true); ac.font = fnt(13, true, RED);
            if (!v || v.t == null) return;
            const f = big && v.u !== big ? 1000 : 1, st = f > 1 ? 0.1 : v.st, nf = st >= 1 ? "0" : "0.0";
            const t = +(v.t / f).toFixed(6), e = +(v.eRaw / f).toFixed(6), eD = +(v.eDay / f).toFixed(6), a = on.address;
            pc.value = { formula: `IF(${a}="",IF(${t}<=0.000001,"",CEILING(${t}-0.000001,${st})),IF(${t}-${a}<=${e}*0.03,0,CEILING(${t}-${a}-0.000001,${st})))` };
            pc.numFmt = `${nf};-${nf};"충분"`; on.numFmt = nf;
            on.dataValidation = { type: "decimal", operator: "greaterThanOrEqual", formulae: [0], allowBlank: true, showErrorMessage: true, errorTitle: "ON HAND", error: `0 이상 숫자만 (${unit})` };
            ac.value = { formula: `IF(OR(${a}="",${eD}<=0),"",IF(${a}<${eD},"●",""))` };
          });
          ws.getRow(r).height = hgt; r++;
        });
        const r2 = r - 1;
        [SEC, ZS].forEach((c) => { ws.mergeCells(r1, c, r2, c); set(r1, c, s, fnt(14, true, "FFFFFFFF"), { alignment: { ...mid, textRotation: 255 }, fill: fill(secFill(s)) }); });
        grid(r1, r2); box(r1, 1, r2, NCOL, "thick"); box(r1, SEC, r2, PAN, "medium"); DC.forEach((c) => box(r1, c, r2, c + 2, "medium")); box(r1, ZP, r2, ZS, "medium");
        blocks.push([r1, r2]);
      });
      const last = r - 1;
      // 재고 넣은 칸 옅은 노랑, 만들 칸 연두 굵게 (조건부 서식)
      DC.forEach((c) => blocks.forEach(([a, b]) => {
        const on = `${L(c)}${a}`, p = `${L(c + 1)}${a}`;
        ws.addConditionalFormatting({ ref: `${L(c + 1)}${a}:${L(c + 1)}${b}`, rules: [{ type: "expression", priority: 1, formulae: [`AND(${on}<>"",ISNUMBER(${p}),${p}>0)`], style: { fill: { type: "pattern", pattern: "solid", bgColor: { argb: "FFE2F0D9" } }, font: { bold: true, color: { argb: INK } } } }] });
        ws.addConditionalFormatting({ ref: `${L(c)}${a}:${L(c)}${b}`, rules: [{ type: "expression", priority: 2, formulae: [`${on}<>""`], style: { fill: { type: "pattern", pattern: "solid", bgColor: { argb: "FFFFF9E5" } } } }] });
      }));
      breaks.forEach((b) => ws.getRow(b).addPageBreak()); /* 구역마다 한 장. 배율 35% (KM 시트는 38%, 마지막 줄이 3장째로 넘쳐서 낮춤. '맞춤'이면 엑셀이 나누기를 무시) */
      ws.pageSetup = { paperSize: 9, orientation: "landscape", scale: 35, fitToPage: false, horizontalCentered: true, verticalCentered: true,
        printArea: `A1:${L(NCOL)}${last}`, margins: { left: 0.25, right: 0.25, top: 0.25, bottom: 0.3, header: 0, footer: 0.1 } };
      ws.headerFooter.oddFooter = `&R&8발주앱 · ${ymd(days[0])}~${ymd(days[6])} · &P/&N`;
      const buf = await wb.xlsx.writeBuffer();
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      a.download = `PrepSheet_${days[0].slice(5).replace("-", "")}-${days[6].slice(5).replace("-", "")}.xlsx`; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      const md = (d) => `${+d.slice(5, 7)}.${+d.slice(8, 10)}`;
      toast(`프랩 시트 저장 · ${md(days[0])}(월)~${md(days[6])}(일)`);
    } catch (e) { toast(String((e && e.message) || e)); }
    finally { if (btn) { btn.disabled = false; btn.innerHTML = btn.dataset.t; } }
  }
  $("prepXlsx")?.addEventListener("click", exportPrepXlsx);

  // ---------- Forecast ----------
  let fcWeekStart = mondayOf(TODAY);
  // ---------- 실제 Gross를 MIS에서 가져오기 (폰 → PC, GW 전송과 같은 길) ----------
  // ---------- Gross Sales · 메뉴 판매 불러오기 (11/12 안정화) ----------
  //  [불러오기] → 시트 salesPush(pending) → PC 확장이 GW·MIS를 열고 mis-sales.js가 조회 → Gross는 forecast[날짜].act, 메뉴 판매는 menuDay.날짜에 넣고 결과를 salesPush에.
  //  두 버튼이 시트의 한 칸(salesPush)을 같이 씀. 예전 문제:
  //   · 15초만 지나면 "PC 응답 없음 · 다시 눌러 주세요"가 떴음(정상 작업은 30초~7분) → 다시 누르면 도는 중인 작업을 덮어씀
  //   · 한쪽이 도는 중에 다른 쪽을 누르면 요청이 서로 덮어써져 뒤에 누른 건 아예 안 돎
  //   · PC가 꺼져 있을 때 보낸 요청은 30분이 지나면 PC가 켜져도 안 받음("켜지면 가져와요"라고 해 놓고)
  //  지금: 도는 중엔 그 버튼을 잠그고 진행 상황을 보여 줌 · 다른 쪽을 누르면 같은 요청에 덧붙여(also) PC가 같은 창에서 이어서 처리 ·
  //        PC가 못 받은 요청은 PC가 살아난 걸 보면 앱이 다시 보냄(두 번까지) · 요청은 통째로 새로 씀(set), 덧붙이기만 merge
  //  salesPush = { id, at, status, kind("menu"|"now"|없음=gross), from, to, also: { gross|menu: { from, to } }, parts: { gross|menu: { status, text, doneAt } }, cur, prog, re }
  const SP = Object.assign({ pendMax: 6 * 60e3, runMax: 14 * 60e3, offMax: 18 * 3600e3, bgMax: 29 * 60e3, aliveWait: 5 * 60e3, quickMax: 150e3, alive: 20 * 60e3, tick: 20000, redraw: 15000, want: 15 * 60e3 }, window.__spTest || {}); // __spTest: 시험에서 시간을 줄여 씀
  const agAlive = () => pcAlive(SP.alive); // 시험(__spTest)에서 시간을 줄일 수 있게 SP.alive로
  const spKind = (p) => (p && p.kind) || "gross";
  // PC가 이 요청을 받아 움직이는 중인가: 확장은 창을 열면 바로 단계 기록(misAgent.step·stepAt)을 남김. 요청 뒤로 기록이 없으면 PC가 조용한 것
  //  (11/12 실제: PC가 켜져 있고 신호도 오는데 요청을 10분 넘게 안 받음 → 새로 보내자 바로 받음)
  const pcWorking = (p) => { const ag = db.misAgent || {}; return (ag.stepAt || 0) > p.at - 5000 || (!!ag.job && (ag.at || 0) > p.at); };
  // 요청이 살아 있나: 읽는 중이면 14분(확장이 12분에 닫음), 기다리는 중이면 6분(PC가 꺼져 있으면 18시간까지 기다림)
  const spLive = (p) => {
    if (!p || !/pending|running/.test(p.status)) return false;
    if (p.status === "running") return Date.now() - (p.startAt || p.at) < SP.runMax;
    return Date.now() - p.at < (agAlive() ? SP.pendMax : SP.offMax);
  };
  const salesWant = {}; // 이 기기에서 누른 버튼 (kind → 누른 시각): 덧붙인 요청이 처리 안 된 채 끝나면 따로 다시 보냄
  const salesReq = (K) => { const to = addDays(TODAY, -1); return K === "menu" ? { from: addDays(TODAY, -28), to } : { from: mondayOf(to), to }; };
  // Gross·메뉴 불러오기 진행률 (11/20 KM "모든 로딩바를 0~100%"): 누름 5 → 시트에 들어감 12 (PC 꺼져 기다림 8) → 앞 작업 기다림 15 → PC가 읽기 시작 30
  //  → 날짜를 읽는 중이면 "n/N일"로 30 + 65×n/N (메뉴 판매·세트), Gross는 한 화면이라 60 → 끝나면 100. 같은 요청 안에서는 뒤로 안 감
  const salesPctMax = {};
  function salesPct(K, lbSt, s) {
    if (lbSt === "ok") return 100;
    if (lbSt === "bad") return null;
    const p = db.salesPush || {}, id = K + ":" + (p.id || "press"), m = salesPctMax[K] && salesPctMax[K].id === id ? salesPctMax[K] : (salesPctMax[K] = { id, v: 0 });
    let v = 5;
    if (lbSt === "wait") v = 8;
    else if (/pending|running/.test(p.status || "")) {
      const t = String((s && s.text) || "");
      v = /앞 작업/.test(t) ? 15 : p.status === "pending" ? 12 : 30;
      if (p.status === "running" && (p.cur || spKind(p)) === K) {
        const n = /(\d+)\s*\/\s*(\d+)\s*일/.exec(String(p.prog || ""));
        if (n && +n[2] > 0) v = 30 + 65 * Math.min(1, +n[1] / +n[2]); else if (K === "gross") v = Math.max(v, 60);
      }
    }
    m.v = Math.max(m.v, v); return m.v;
  }
  function salesState(K) {
    const p = db.salesPush; if (!p) return { st: "idle" };
    const part = (p.parts || {})[K], mine = spKind(p) === K, queued = !!(p.also || {})[K];
    if (part) return { st: part.status === "done" ? "ok" : "bad", at: part.doneAt, text: part.text || "" };
    const live = spLive(p), age = Date.now() - p.at;
    if (/pending|running/.test(p.status) && (mine || queued)) {
      if (p.status === "pending") {
        if (!agAlive()) return age < SP.offMax ? { st: "wait", text: "PC가 꺼져 있어요 · 켜지면 받아요" } : { st: "idle" };
        if (age < SP.pendMax && !(age > SP.quickMax && !pcWorking(p))) return { st: "run", text: mine ? "PC가 GW·MIS 여는 중…" : "앞 작업 다음에 이어서 받아요" };
        return (p.re || 0) < 2 ? { st: "run", text: "PC가 아직 못 받음 · 곧 다시 보내요" } : { st: "bad", text: "PC가 못 받았어요 · PC 크롬이 켜져 있는지 확인하고 다시 눌러 주세요", dead: true };
      }
      if (!live) return { st: "bad", text: "PC 응답 없음 · 다시 눌러 주세요", dead: true };
      if ((p.cur || spKind(p)) === K) return { st: "run", text: K === "menu" ? `PC에서 날짜별 메뉴 판매 읽는 중…${p.prog ? " " + p.prog : ""}` : "PC에서 매출 읽는 중…" };
      return { st: "run", text: "앞 작업 다음에 이어서 받아요" };
    }
    if (mine && p.status === "done") return { st: "ok", at: p.doneAt, text: p.text || "가져옴" };
    if (mine && p.status === "error") return { st: "bad", at: p.doneAt, text: p.text || "" };
    return { st: "idle" };
  }
  // 시트의 salesPush를 바로 고침 (다른 키처럼 "바뀐 칸만" 보내면 PC가 그새 쓴 칸과 섞이므로: 새 요청은 통째로, 덧붙이기만 merge)
  async function salesSend(o) {
    try {
      const data = o.set ? await apiCall({ action: "set", key: "salesPush", value: o.set }) : await apiCall({ action: "merge", key: "salesPush", patch: o.merge });
      db.salesPush = data.salesPush; syncBase.salesPush = clone(data.salesPush); delete pend.set.salesPush; delete pend.base.salesPush; savePend(); lsSave();
      return true;
    } catch (e) { toast("PC로 보내지 못했어요 · 인터넷을 확인하고 다시 눌러 주세요"); return false; }
    finally { if (!$("v-forecast").hidden) renderSales(); }
  }
  const salesFresh = (K, re) => {
    // 다른 종류의 최근 결과(12시간 안)는 들고 감: 한 칸을 같이 쓰므로 안 그러면 다른 버튼의 ✓가 사라짐
    const prev = db.salesPush || {}, keep = {}, fresh = (x) => x && x.doneAt && Date.now() - x.doneAt < 12 * 3600e3;
    Object.keys(prev.parts || {}).forEach((k) => { if (k !== K && fresh(prev.parts[k])) keep[k] = prev.parts[k]; });
    if (!prev.parts && /done|error/.test(prev.status || "") && spKind(prev) !== K && fresh(prev)) keep[spKind(prev)] = { status: prev.status, doneAt: prev.doneAt, text: prev.text || "" };
    return salesSend({ set: { id: Date.now(), at: Date.now(), status: "pending", ...(K === "menu" ? { kind: "menu" } : {}), ...salesReq(K), ...(re ? { re } : {}), ...(Object.keys(keep).length ? { parts: keep } : {}) } });
  };
  // 누름은 한 줄로 세움: 첫 버튼을 처리하는 2~5초 사이에 다른 버튼을 눌러도 무시하지 않고 이어서 처리 (11/12 실제 화면에서 두 번째 누름이 씹힘)
  let salesBusy = false, salesLine = Promise.resolve();
  const salesGo = (K) => (salesLine = salesLine.then(() => salesGo1(K)).catch(() => {}));
  async function salesGo1(K) {
    if (!(await unlock())) return;
    salesBusy = true;
    try {
      // 누르기 직전 상태를 시트에서 다시 받아 봄 (다른 기기·PC가 그새 바꿨을 수 있음)
      //  (apiCall()을 쓰면 시트 버전만 맞춰져 다른 키 변경을 놓칠 수 있어 따로 받음. 못 받으면 가진 값으로)
      //  옛 Apps Script는 값을 고쳐 쓰는 순간(지우고 다시 쓰는 사이) 그 칸이 잠깐 안 보임 → 도는 중인 요청이 안 보이면 한 번 더 받아 봄 (없는 줄 알고 새 요청으로 덮지 않게)
      try {
        const peek = async () => { const j = await (await fetch(withKey(API + "?api=1&t=" + Date.now()))).json(); return j && j.ok && j.data; };
        let r = await peek();
        if (r && !r.salesPush && spLive(db.salesPush)) { await new Promise((ok) => setTimeout(ok, 1800)); r = (await peek()) || r; }
        if (r) { if (r.salesPush) { db.salesPush = r.salesPush; syncBase.salesPush = clone(r.salesPush); } else { delete db.salesPush; delete syncBase.salesPush; } if (r.misAgent) db.misAgent = r.misAgent; }
      } catch {}
      const p = db.salesPush, st = salesState(K);
      if (st.st === "run") { toast("이미 받는 중이에요"); return; }
      salesWant[K] = Date.now();
      // 다른 종류의 요청이 살아 있으면(받는 중이든, PC가 꺼져 기다리는 중이든) 덮지 않고 덧붙임
      const other = p && spLive(p) && spKind(p) !== K && /^(gross|menu)$/.test(K);
      const ok = other ? await salesSend({ merge: { also: { [K]: { ...salesReq(K), at: Date.now() } }, ...((p.parts || {})[K] ? { parts: { [K]: null } } : {}) } }) : await salesFresh(K);
      if (!ok) { delete salesWant[K]; return; }
      misFastUntil = Date.now() + (K === "menu" || other ? 13 : 6) * 60e3;
      toast(other ? (agAlive() ? "앞 작업 다음에 이어서 받아요" : "같이 보냈어요 · PC가 켜지면 받아요") : !agAlive() ? "보냈어요 · PC가 켜지면 받아요" : K === "menu" ? "PC로 보냈어요 · 4주치면 5~7분 걸려요" : "PC로 보냈어요 · 1~2분 뒤 채워져요");
    } finally { salesBusy = false; }
  }
  // 못 받은 요청 다시 보내기 · 덧붙인 요청이 처리 안 된 채 끝났으면 따로 보내기 (20초마다, 화면이 어디든)
  let salesTicking = false;
  async function salesTick() {
    if (salesTicking || salesBusy || !API || document.hidden) return;
    const p = db.salesPush; if (!p) return;
    salesTicking = true;
    try {
      const age = Date.now() - p.at, ag = db.misAgent || {};
      if (p.status === "pending" && agAlive() && (p.re || 0) < 2 && /^(gross|menu)$/.test(spKind(p)) && age < SP.offMax) { // 18시간 넘은 요청은 다시 안 보냄 (밤에 눌러 두면 아침에 PC가 켜질 때까지는 기다림)
        // PC가 살아 있는데: 2분 반이 지나도 받았다는 기록이 없음 / 6분 넘게 안 받고 PC가 5분 넘게 조용함 / 확장이 버리는 29분을 넘김 → 같은 요청을 새로
        if ((age > SP.quickMax && !pcWorking(p)) || (age > SP.pendMax && Date.now() - ag.at > SP.aliveWait) || age > SP.bgMax) {
          const also = p.also || {}, K = spKind(p);
          if (await salesFresh(K, (p.re || 0) + 1)) { misFastUntil = Date.now() + 13 * 60e3; for (const k of Object.keys(also)) if (/^[a-z]{2,12}$/.test(k) && k !== "now" && k !== K) await salesSend({ merge: { also: { [k]: also[k] } } }); } /* 11/13: 덧붙은 다른 일(메뉴 살펴보기 등)도 같이 다시 보냄 */
        }
      } else if (/done|error/.test(p.status)) {
        // 덧붙였는데 PC가 못 보고 끝남 → 그 종류만 새로 (누른 지 15분 안일 때만)
        const K = Object.keys(salesWant).find((k) => Date.now() - salesWant[k] < SP.want && !(p.parts || {})[k] && spKind(p) !== k && (p.doneAt || 0) > salesWant[k]);
        if (K) { delete salesWant[K]; if (await salesFresh(K)) misFastUntil = Date.now() + 13 * 60e3; }
        Object.keys(salesWant).forEach((k) => { if ((p.parts || {})[k] || (spKind(p) === k && (p.doneAt || 0) > salesWant[k])) delete salesWant[k]; });
      }
    } finally { salesTicking = false; }
  }
  setInterval(salesTick, SP.tick);
  const SALES_UI = {
    // 11/13: PC 확장 1.8.0의 상시 수집이 켜져 있으면(misAgent.auto) 누르지 않아도 PC가 스스로 받아 옴 → 그 상태를 보여 줌
    gross: { bar: "salesBar", go: "salesGo", title: "Gross Sales 불러오기", idle: () => { const r = salesReq("gross"), ag = db.misAgent || {}; return `${ag.auto ? (agAlive() ? "" : "PC 꺼짐 · ") : ""}${mmdd(r.from)} ~ ${mmdd(r.to)}`; } },
    menu: { bar: "menuBar", go: "menuGo", title: "메뉴 판매 불러오기", idle: () => `최근 4주 중 ${Object.keys(db).filter((k) => k.startsWith("menuDay.") && k.slice(8) >= addDays(TODAY, -28)).length}일 받음` },
  };
  function renderSalesBar(K) {
    const U = SALES_UI[K], el = $(U.bar); if (!el) return;
    if (!API) { el.hidden = true; return; }
    el.hidden = false;
    const s = salesState(K), hhmm = (t) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
    const one = (t) => String(t || "").split("\n")[0];
    // 로딩바 (11/16): run 도는 중 · wait PC 꺼짐 · ok·bad 잠깐 · 누른 직후(press)는 도는 중으로 보여 줌
    const lbSt = lbPressed(K) && s.st === "idle" ? "run" : s.st; // 누른 직후(시트에 적히기 전)만 대신 run
    const lbText = lbSt === "run" ? (s.st === "idle" ? "PC로 보내는 중…" : s.text || "PC에서 읽는 중…")
      : lbSt === "wait" ? (s.text || "PC가 켜지면 받아요")
      : lbSt === "ok" ? (one(s.text) || "가져옴")
      : lbSt === "bad" ? (one(s.text) || "못 가져옴") : "";
    const st = lbSt === "run" && s.st === "idle" ? "PC로 보내는 중…" : s.st === "idle" ? U.idle() : s.st === "ok" ? `✓ ${s.at ? hhmm(s.at) + " " : ""}${one(s.text) || "가져옴"}` : s.st === "bad" ? (s.dead ? `⚠ ${s.text}` : `⚠ ${s.at ? hhmm(s.at) + " " : ""}못 가져옴 · 눌러서 보기`) : s.text;
    const cls = { run: "run", ok: "ok", bad: "bad", wait: "", idle: "" }[s.st], tap = (s.st === "bad" && !s.dead) || (s.st === "ok" && /\n| · /.test(s.text || "") && (s.text || "").length > 28);
    const busy = lbSt === "run" || lbSt === "wait";
    // 로딩바를 그리고, 도는·기다리는 동안은 1초마다 다시 그림 — 시간이 지나 "응답 없음"으로 바뀌는 것을 바로 보여 주려고
    const paint = () => {
      lbar(el, "sales:" + K, lbSt, lbText, salesPct(K, lbSt, s));
      clearTimeout(el.__soon);
      if (busy) el.__soon = setTimeout(() => { if (!$("v-forecast").hidden && !document.hidden) renderSalesBar(K); }, 1000);
    };
    const html = `<div class="mis-t"><b>${U.title}</b><span class="mis-s ${cls}${tap ? " tap" : ""}">${esc(st)}</span></div>` +
      `<span class="mis-act">${pinBtn()}<button type="button" class="btn" id="${U.go}"${busy ? " disabled" : ""}>${lbSt === "run" ? "받는 중" : lbSt === "wait" ? "대기 중" : "불러오기"}</button></span>`;
    if (el.__html === html && el.__text === (s.text || "")) { paint(); return; } // 그대로면 다시 그리지 않음 (누르던 버튼이 바뀌어 눌림이 씹히지 않게)
    el.__html = html; el.__text = s.text || ""; el.innerHTML = html;
    bindPin(el);
    el.querySelector(".mis-s.tap")?.addEventListener("click", () => alert(s.text || ""));
    el.querySelector("#" + U.go).addEventListener("click", () => {
      if (lbSt === "run" || lbSt === "wait") return; // 잠겨 있으면 눌리지 않지만 한 번 더 막음 (중복 요청 방지)
      lbPress[K] = Date.now();
      const b = el.querySelector("#" + U.go); if (b) { b.disabled = true; b.textContent = "받는 중"; }
      lbar(el, "sales:" + K, "run", "PC로 보내는 중…"); // 누른 즉시 (시트에 적히기까지 1~2초)
      salesGo(K).finally(() => { delete lbPress[K]; renderSales(); });
    });
    paint();
  }
  function renderSales() { renderSalesBar("gross"); renderSalesBar("menu"); }
  // 받는 중일 때는 15초마다 다시 그림 (걸린 시간에 따라 글이 바뀜)
  setInterval(() => { const p = db.salesPush; if (p && /pending|running/.test(p.status) && !$("v-forecast").hidden && !document.hidden) renderSales(); }, SP.redraw);
  function renderForecast() {
    renderSales();
    const sel = $("wSel");
    const y = +TODAY.slice(0, 4);
    if (!sel.options.length) {
      // 올해 1주차 월요일부터 내년 1월까지
      let d = mondayOf(`${y}-01-04`);
      while (d < `${y + 1}-01-08`) { const w = isoWeek(d); sel.add(new Option(`${w.w}주차  ${mmdd(d)} ~ ${mmdd(addDays(d, 6))}`, d)); d = addDays(d, 7); }
    }
    sel.value = fcWeekStart;
    const box = $("fcRows"); box.innerHTML = "";
    const comma = (v) => (v === "" || v == null || !isFinite(num(v)) ? "" : Math.round(num(v)).toLocaleString("ko-KR"));
    for (let i = 0; i < 7; i++) {
      const d = addDays(fcWeekStart, i);
      const f = (db.forecast || {})[d] || {};
      const row = document.createElement("div");
      const hol = isHoliday(d), de = dataForecast(d);
      row.className = "cell f-row" + (i >= 5 || hol ? " we" : "") + (d === TODAY ? " today" : "");
      row.innerHTML = `<span class="day">${DOW[dow(d)]}<small>${d === TODAY ? "오늘" : mmdd(d)}${hol ? "<em>공휴일</em>" : ""}</small></span>` +
        dfcHTML(d, de) +
        `<input class="fc${!comma(f.fc) && de && d >= TODAY ? " auto" : ""}" inputmode="numeric" enterkeyhint="next" placeholder="${!comma(f.fc) && de && d >= TODAY ? (Math.round(de / 1e4) * 1e4).toLocaleString("ko-KR") : "–"}" value="${comma(f.fc)}" title="${!comma(f.fc) && de ? "Forecast가 비어 있어 데이터 예상으로 계산해요" : ""}" aria-label="${mmdd(d)} Forecast (원)">` + /* 11/19 KM 11번 "포캐스트 없는 경우는 데이터 예상으로 반영": 계산은 원래 그렇게 함(dayGross) → 빈칸에 그 값을 흐리게 보여 줌 */
        `<input class="act" inputmode="numeric" enterkeyhint="next" placeholder="${d <= TODAY ? "입력" : "–"}" value="${comma(f.act)}" aria-label="${mmdd(d)} 실제 Gross Sales (원)">` + diffHTML(f.fc, f.act);
      // 컨벤션센터 행사 (11/15 KM 시안 A 고름 "참가인원·수용인원 있으면 좋을 듯"): 데스크위젯이 매일 보내는 events → 그날 줄 아래에 종류·이름, 숫자가 있으면 수용·예상 관람 한 줄 더
      //  고정 1.71배는 쓰지 않음(11/15에 더 틀렸음). 관람 인원(exp)이 있으면 그 비율, 없으면 +2%. 여기 줄은 이름·규모.
      const ev = ((db.events || {}).days || {})[d], sch = schoolDay(d);
      // 12/1 가족 행사: '가족' 표시 + 웰컴 만다린 샐러드 (지난 날 = 실제 / 평소, 앞으로 = 더 잡는 개수). 행사 줄을 누르면 가족 행사로 볼지 켜고 끔
      const fx = model().famX, past = fx && fx.days.find((x) => x.d === d), fam = famDay(d);
      const famTxt = !fam ? "" : past ? `웰컴 샐러드 ${Math.round(past.W)}개 (평소 ${Math.round(past.exp)})` : fx && fx.delta > 0 && d >= TODAY ? `웰컴 샐러드 +${Math.max(1, Math.round(fx.delta * dayGross(d, false).v / 1e6))}개 더 잡음` : "";
      const near = sch.filter(schoolNear), far = sch.length - near.length, lines = [];
      if (ev && ev.n) {
        const kind = ev.exh ? "전시회" : ev.conv ? "컨벤션" : "행사", ppl = (v) => Math.round(num(v)).toLocaleString("ko-KR") + "명";
        const meta = [num(ev.cap) > 0 ? "수용 " + ppl(ev.cap) : "", num(ev.exp) > 0 ? "예상 관람 " + ppl(ev.exp) : ""].filter(Boolean).join(" · ");
        lines.push({ k: "conv", html: `<b class="f-ev-k${ev.exh ? " exh" : ""}">${kind}</b>${famConv(d) ? '<b class="f-ev-k fam">가족</b>' : ""}<span class="f-ev-n">${esc((ev.names || []).map(famName).join(" · "))}</span>${meta ? `<span class="f-ev-m">${meta}</span>` : ""}` });
      }
      // 졸업식 (가까운 학교가 있는 날만: 가까운 학교 이름·km, 먼 학교는 개수만)
      const pr = promoDay(d);
      if (pr.length) lines.push({ k: "promo", html: `<b class="f-ev-k promo">프로모션</b><span class="f-ev-n">${esc(pr.map((p) => p.n).join(" · "))}</span><span class="f-ev-m">${esc([...new Set(pr.map((p) => p.who).filter(Boolean))].join(" · "))}</span>` });
      if (near.length) lines.push({ k: "sch", html: `<b class="f-ev-k">${esc([...new Set(near.map((e) => e.k || "졸업식"))].join("·"))}</b><b class="f-ev-k fam">가족</b><span class="f-ev-n">${esc(near.map((e) => `${e.n}${e.km != null ? " " + (Math.round(num(e.km) * 10) / 10) + "km" : ""}`).join(" · "))}</span>${far ? `<span class="f-ev-m">먼 학교 ${far}곳 뺌</span>` : ""}` }); /* 먼 학교만 있는 날은 줄을 안 그림 */
      /* 12/3: 웰컴 샐러드 문구는 가족 행사 줄(전시회·졸업식)에 — 프로모션 줄이 끼면 그 줄 끝에 붙어 "KT 30% … +3개 더 잡음"으로 읽혔다 */
      const famAt = (() => { for (let j = lines.length - 1; j >= 0; j--) if (lines[j].k !== "promo") return j; return lines.length - 1; })();
      lines.forEach((L, i) => {
        const last = i === famAt, ft = last ? famTxt : "";
        if (L.k === "promo") { row.insertAdjacentHTML("beforeend", `<div class="f-ev${ft ? " has-fam" : ""}" data-famd="${d}" data-fk="promo">${L.html}${ft ? `<span class="f-ev-f">${ft}</span>` : ""}</div>`); return; }
        row.insertAdjacentHTML("beforeend", `<div class="f-ev${ft ? " has-fam" : ""}" role="button" tabindex="0" data-famd="${d}" data-fk="${L.k}" title="눌러서 가족 행사로 보기 · 안 보기">${L.html}${ft ? `<span class="f-ev-f">${ft}</span>` : ""}</div>`);
        row.lastElementChild.addEventListener("click", () => {
          const st = { ...(db.settings || {}) }, fe = { ...(st.famEv || {}) };
          let on;
          if (L.k === "conv") { on = famConv(d); (ev.names || []).forEach((n) => { fe[famName(n)] = on ? 0 : 1; }); }
          else { on = near.length > 0; (on ? near : sch).forEach((e) => { fe[e.full || e.n] = on ? 0 : 1; }); }
          st.famEv = fe; setKey("settings", st); invalidate(); renderForecast();
          toast(on ? "가족 행사 표시를 껐어요" : "가족 행사로 봐요 · 웰컴 만다린 샐러드 재료를 더 잡아요");
        });
      });
      const [fi, ai] = row.querySelectorAll("input");
      const upd = () => {
        [fi, ai].forEach((el) => { const v = el.value.replace(/\D/g, ""); const c = v ? Number(v).toLocaleString("ko-KR") : ""; if (el.value !== c) el.value = c; });
        row.querySelector(".diff").outerHTML = diffHTML(fi.value.replace(/\D/g, ""), ai.value.replace(/\D/g, "")); // 행사 줄이 맨 뒤에 붙을 수 있어 오차 칸을 이름으로 찾음
        foot(); clearTimeout(fcSaveT); fcSaveT = setTimeout(fcSave, 1200);
      };
      const save = () => { clearTimeout(fcSaveT); fcSave(); };
      fi.addEventListener("input", upd); ai.addEventListener("input", upd);
      fi.addEventListener("change", save); ai.addEventListener("change", save);
      // 엔터 → 같은 칸(Forecast / 실제 Gross)의 다음 날로
      [fi, ai].forEach((el, col) => el.addEventListener("keydown", (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        const nx = row.nextElementSibling && row.nextElementSibling.querySelectorAll("input")[col];
        if (nx) nx.focus(); else el.blur();
      }));
      box.appendChild(row);
    }
    foot();
    // 11/19 KM "줄 정렬로 안 잘리게만, 글씨 조절해서": 데이터 예상 밑 사유는 한 줄 그대로, 칸보다 길면 글씨를 줄여 맞춤 (9px → 6.5px까지)
    requestAnimationFrame(() => box.querySelectorAll(".dfc small").forEach((el) => { el.style.fontSize = "";
      const fit = (min) => { for (let f = 9; f > min && el.scrollWidth > el.clientWidth + 0.5; f -= 0.5) el.style.fontSize = f - 0.5 + "px"; };
      fit(7.5); if (el.scrollWidth > el.clientWidth + 0.5) { el.textContent = el.textContent.replace(/ · /g, "·").replace(/ ([+-]\d)/g, "$1"); el.style.fontSize = ""; fit(7); } // 그래도 길면 띄어쓰기를 줄인 짧은 모양("비-10%·한파-5%·행사")
    }));
  }
  // 저장은 이 화면에서 사람이 고친 칸만 (입력 멈추고 1.2초 뒤, 또는 칸을 벗어날 때).
  //  11/16 고침: 예전엔 보이는 한 주 7칸을 화면 값 그대로 다 썼음 → 화면을 연 뒤 PC가 채운 실제 매출(시트엔 있는데 화면 칸은 빈칸)을
  //  다른 칸을 건드리는 순간 빈칸으로 덮어씀 (11/16 실제: 11:22에 들어온 11/15 실제 매출·Total·Net이 12시쯤 지워짐).
  //  고친 칸 = 지금 값이 그 칸을 그릴 때 값(defaultValue)과 다른 칸. 안 고친 칸은 시트 값 그대로 두고, Total·Net 같은 다른 칸도 지우지 않음
  let fcSaveT;
  function fcSave() {
    const rows = [...$("fcRows").querySelectorAll(".f-row")];
    if (rows.length !== 7) return;
    const all = { ...(db.forecast || {}) }; let changed = false; const done = [];
    const dg = (x) => String(x || "").replace(/\D/g, "");
    rows.forEach((row, i) => {
      const d = addDays(fcWeekStart, i), [fi, ai] = row.querySelectorAll("input"), o = all[d] || {};
      const fcCh = dg(fi.value) !== dg(fi.defaultValue), actCh = dg(ai.value) !== dg(ai.defaultValue);
      if (!fcCh && !actCh) return;
      const fc = fcCh ? dg(fi.value) : o.fc || "", act = actCh ? dg(ai.value) : o.act || "";
      done.push(fi, ai);
      if ((o.fc || "") === fc && (o.act || "") === act) return;
      changed = true;
      if (!fc && !act) delete all[d];
      else if (actCh) all[d] = { fc, act }; // 실제 매출을 손으로 고치면 MIS에서 온 Total·Net은 그 값과 안 맞으니 뺌 (예전과 같음)
      else all[d] = { ...o, fc, act };
    });
    done.forEach((el) => (el.defaultValue = el.value)); // 저장한 값을 새 기준으로 (같은 칸을 두 번 저장하지 않게)
    if (changed) {
      setKey("forecast", all);
      rows.forEach((row, i) => { const d = addDays(fcWeekStart, i), el = row.querySelector(".dfc"); if (el) el.outerHTML = dfcHTML(d, dataForecast(d)); }); // 트렌드 반영된 데이터 예상 (날씨·행사 보정 사유 포함)
    }
    foot();
  }
  function diffHTML(fc, act) {
    fc = num(fc); act = num(act);
    if (!isFinite(fc) || !isFinite(act) || !fc) return '<span class="diff"></span>';
    const r = (act - fc) / fc * 100;
    return `<span class="diff ${r >= 0 ? "d-up" : "d-down"}">${r >= 0 ? "+" : ""}${r.toFixed(0)}%</span>`;
  }
  // 합계: 칸에 쓰는 중인 값으로 바로 (저장 전에도 반응)
  function foot() {
    let f = 0, a = 0, fa = 0, n = 0, de = 0;
    const rows = [...$("fcRows").querySelectorAll(".f-row")];
    for (let i = 0; i < 7; i++) {
      const ins = rows[i] ? rows[i].querySelectorAll("input") : null, x = (db.forecast || {})[addDays(fcWeekStart, i)] || {};
      const fv = num(ins ? ins[0].value.replace(/\D/g, "") : x.fc) || 0, av = num(ins ? ins[1].value.replace(/\D/g, "") : x.act);
      f += fv; de += dataForecast(addDays(fcWeekStart, i)) || 0; if (isFinite(av)) { a += av; fa += fv; n++; }
    }
    $("fcFoot").innerHTML = `<span class="day">합계</span><span class="t-de">${de ? won(Math.round(de / 1e4) * 1e4) : "–"}</span><span class="t-fc">${won(f)}</span><span class="t-act">${n ? won(a) : "–"}</span><span class="diff">${n && fa ? (a / fa * 100).toFixed(0) + "%" : ""}</span>`;
  }
  $("wSel").addEventListener("change", () => { fcWeekStart = $("wSel").value; renderForecast(); });
  $("wPrev").onclick = () => { fcWeekStart = addDays(fcWeekStart, -7); renderForecast(); };
  $("wNext").onclick = () => { fcWeekStart = addDays(fcWeekStart, 7); renderForecast(); };

  // ---------- 데이터 파일 ----------
  const DOC = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg>';
  const TABLE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h18v14H3z"/><path d="M3 10h18M9 10v9"/></svg>';
  const KINDS = [
    { k: "line", t: "Line 레시피", acc: ".pdf", parse: async (f) => ({ recipes: await parseRecipePdf(f) }), info: (v) => `레시피 ${v.recipes.length}개` },
    { k: "prep", t: "Prep 레시피", acc: ".pdf", parse: async (f) => ({ recipes: await parseRecipePdf(f) }), info: (v) => `프랩 ${v.recipes.length}개` },
    { k: "sales", t: "메뉴별 매출현황", acc: ".xlsx,.xls,.csv", parse: async (f) => ({ rows: await parseSales(f) }), info: (v) => `메뉴 ${v.rows.length}개 · ${won(v.rows.reduce((a, x) => a + x.qty, 0))}개 판매` },
    { k: "ledger", t: "수불현황", acc: ".xlsx,.xls,.csv", parse: async (f) => ({ rows: await parseLedger(f) }), info: (v) => { const n = v.rows.filter((r) => r.usage > 0).length; return `품목 ${v.rows.length}개 · 사용량 있는 품목 ${n}개${n < v.rows.length * 0.1 ? " (사용량 칸을 못 찾은 것 같아요)" : ""}`; } },
  ];
  let selMonth = (() => { const n = new Date(); return iso(new Date(n.getFullYear(), n.getMonth() - 1, 1)).slice(0, 7); })();
  function monthList() {
    const n = new Date(), out = [];
    for (let k = 5; k >= 0; k--) out.push(iso(new Date(n.getFullYear(), n.getMonth() - k, 1)).slice(0, 7));
    return out;
  }
  function renderFiles() {
    $("connState").className = "conn" + (API && online ? "" : " off");
    $("connState").innerHTML = API ? (online ? '<i class="mk"></i>구글 시트에 연결됨' : '<i class="mk wait"></i>구글 시트에 연결되지 않음 · 이 기기에만 저장 중') + (pendLeft() ? " · 아직 못 보낸 입력 있음(신호가 잡히면 저절로 보냄)" : "") + (lsLevel ? ` · 이 기기엔 ${lsLevel < 5 ? "최근 " + LS_KEEP[lsLevel] + "일" : "오늘"} 자료만 보관(공간 부족)` : "") : '<i class="mk wait"></i>구글 시트 주소가 없어서 이 기기에만 저장 중이에요 (맨 아래에서 연결)';
    $("apiIn").value = API; renderBackups(); renderKb();
    if (document.activeElement !== $("wkIn")) $("wkIn").value = Math.round(weekendPlus() * 100);
    // 품목 목록
    const ms = [["master.order", "발주 시트", (v) => `품목 ${v.rows.length}개`], ["master.prep", "프랩 시트", (v) => `프랩 ${v.rows.length}개`]];
    $("masters").innerHTML = ms.map(([key, t, info]) => {
      const v = db[key];
      return `<div class="cell file"><span class="doc k-master">${TABLE}<i class="mk ${v ? "" : "wait"}"></i></span>` +
        `<span style="min-width:0"><span class="tt">${t}</span><span class="fn${v ? "" : " miss"}" style="display:block">${v ? `${esc(v.file)} · ${info(v)} · ${mmdd(v.at)}` : "아직 안 올렸어요"}</span></span>` +
        `<label class="up${v ? "" : " primary"}">${v ? "교체" : "올리기"}<input type="file" data-master="${key}" accept=".xlsx,.xls,.csv" aria-label="${t} 올리기"></label></div>`;
    }).join("");
    // 월
    const now = TODAY.slice(0, 7);
    const state = (m) => { const d = mget(m); const n = KINDS.filter((K) => d[K.k] || (K.k === "line" || K.k === "prep") && hasRecipeBefore(m, K.k)).length + ((num(d.gross) || grossFromForecast(m)) ? 1 : 0); return m === now ? "run" : n >= 5 ? "" : "wait"; };
    $("months").innerHTML = monthList().map((m) => `<button type="button" data-m="${m}" aria-pressed="${m === selMonth}">${+m.slice(5)}월<i class="mk ${state(m)}"></i></button>`).join("");
    const d = mget(selMonth);
    $("mTitle").textContent = `${selMonth.slice(0, 4)}년 ${+selMonth.slice(5)}월`;
    $("mCount").textContent = selMonth === now ? "진행 중" : "";
    const gAuto = grossFromForecast(selMonth);
    $("grossIn").value = num(d.gross) ? won(num(d.gross)) : "";
    $("grossIn").placeholder = gAuto ? `Forecast 실제 합계 ${won(gAuto)}` : "예: 250,000,000";
    $("files").innerHTML = KINDS.map((K) => {
      const v = d[K.k];
      const inherited = !v && (K.k === "line" || K.k === "prep") && hasRecipeBefore(selMonth, K.k);
      const soon = !v && !inherited && selMonth === now;
      const st = v || inherited ? "" : soon ? "run" : "wait";
      const fn = v ? `${esc(v.file)} · ${K.info(v)}` : inherited ? "지난달 레시피 그대로" : soon ? `${+selMonth.slice(5)}월이 끝나면 올려요` : "아직 안 올렸어요";
      return `<div class="cell file"><span class="doc k-${K.k}">${DOC}<i class="mk ${st}"></i></span>` +
        `<span style="min-width:0"><span class="tt">${K.t}</span><span class="fn${!v && !inherited && !soon ? " miss" : ""}" style="display:block">${fn}</span></span>` +
        `<label class="up${!v && !inherited && !soon ? " primary" : ""}">${v ? "교체" : "올리기"}<input type="file" data-k="${K.k}" accept="${K.acc}" aria-label="${+selMonth.slice(5)}월 ${K.t} 올리기"></label></div>`;
    }).join("");
    renderMap();
    renderLearn();
  }
  const hasRecipeBefore = (m, k) => months().some((x) => x < m && mget(x)[k]);
  $("months").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { selMonth = b.dataset.m; renderFiles(); } });
  $("grossIn").addEventListener("input", (e) => { const v = e.target.value.replace(/\D/g, ""); e.target.value = v ? Number(v).toLocaleString("ko-KR") : ""; });
  $("grossIn").addEventListener("change", (e) => { const v = e.target.value.replace(/\D/g, ""); mset(selMonth, { gross: v ? Number(v) : null }); renderFiles(); toast("저장했어요"); });
  $("masters").addEventListener("change", async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const key = e.target.dataset.master;
    try {
      busy(true);
      const r = key === "master.order" ? await parseOrderSheet(f) : await parsePrepSheet(f);
      setKey(key, { file: f.name, at: TODAY, ...r });
      let msg = `${r.rows.length}개 읽었어요`;
      if (r.sheets && r.sheets.length > 1) msg += ` · 업체 탭 ${r.sheets.length}개`;
      // 발주 BOH 파일의 '수불부 당월 매출'은 고른 달의 Gross Sales가 비어 있을 때만 채움
      if (r.gross && !num(mget(selMonth).gross)) { mset(selMonth, { gross: r.gross }); msg += ` · ${+selMonth.slice(5)}월 Gross ${won(r.gross)}원`; }
      toast(msg);
    } catch (err) { toast("읽지 못했어요: " + err.message); } finally { busy(false); renderFiles(); }
  });
  $("files").addEventListener("change", async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const K = KINDS.find((x) => x.k === e.target.dataset.k);
    try {
      busy(true);
      const v = await K.parse(f);
      if ((v.recipes && !v.recipes.length) || (v.rows && !v.rows.length)) throw new Error("내용을 찾지 못했어요");
      // 11/28: 레시피 파일을 올리면 그 달 레시피가 통째로 바뀜 → 우리 매장(LOCAL TABLE) 레시피가 있는 달에 정규판을 올리자 우리 메뉴 19개 레시피가 사라졌음(키즈 파스타·씨푸드 라구 등이 '연결 없음'으로).
      //  새 파일에 없고 다른 달 파일에도 없는 레시피는 물어보고 그대로 둠(같은 이름만 새 내용으로). 취소하면 올리지 않음
      let keptNote = "";
      if (v.recipes) {
        const lost = lostRecipes(selMonth, K.k, v.recipes);
        if (lost.length) {
          if (!confirm(`이 파일에는 지금 쓰는 레시피 ${lost.length}개가 없어요.\n(${lost.slice(0, 4).map((r) => r.name).join(", ")}${lost.length > 4 ? ` 외 ${lost.length - 4}개` : ""})\n\n[확인] 그 레시피는 그대로 두고, 같은 이름 레시피만 새 파일 내용으로 바꿔요.\n[취소] 올리지 않아요.`)) { toast("올리지 않았어요"); return; }
          v.recipes = v.recipes.concat(lost); v.kept = lost.map((r) => r.name); keptNote = ` · 없던 ${lost.length}개는 그대로 둠`;
        }
      }
      mset(selMonth, { [K.k]: { file: f.name, at: TODAY, ...v } });
      toast(`${K.t}: ${K.info(v)} 읽었어요${keptNote}`);
    } catch (err) { toast("읽지 못했어요: " + err.message); } finally { busy(false); renderFiles(); }
  });
  function busy(on) { $("v-files").classList.toggle("busy", on); if (on) toast("파일을 읽는 중이에요…"); }

  // 레시피 연결 확인: 판매가 많은 메뉴 중 연결 안 된 것, 연결 안 된 재료
  let mapMore = false;
  function renderMap() {
    const M = model();
    const lastSales = [...M.monthRows].reverse().find((r) => r.theo && Array.isArray(((mget(r.m) || {}).sales || {}).rows)); /* 12/9: 이번 달(일별 메뉴 판매로 넣은 달)은 매출현황 파일이 없음 → 파일이 있는 달로 */
    const box = $("mapList");
    if (!M.line.length || !lastSales) { box.innerHTML = '<div class="empty">Line 레시피와 메뉴별 매출현황을 올리면 여기서 연결을 확인할 수 있어요.</div>'; $("mapCount").textContent = ""; return; }
    const sales = mget(lastSales.m).sales.rows.slice().sort((a, b) => b.qty - a.qty);
    const menuRows = sales.map((s) => ({ s, r: M.resolveMenu(s.menu, s.cat) }));
    // 11/28 KM "삭제 메뉴 전체 삭제": 삭제 메뉴 레시피와 삭제 메뉴만 쓰던 프랩의 재료는 연결 확인에서 뺌
    const ingNames = [...new Set(M.liveLine.concat(M.livePrep).flatMap((r) => r.ing.map((i) => i.n)))];
    const ingRows = ingNames.map((n) => ({ n, r: M.resolveIng(n) }));
    const badMenu = menuRows.filter((x) => !x.r || x.r.auto);
    const badIng = ingRows.filter((x) => !x.r);
    $("mapCount").textContent = `메뉴 ${Math.round(lastSales.menuMapped / Math.max(1, lastSales.menuQty) * 100)}% 연결 · 재료 ${ingRows.length - badIng.length}/${ingRows.length}`;
    const recipeOpts = (sel) => `<option value="">연결 안 함 (계산 제외)</option>` + M.line.filter((r) => !M.goneRec.has(r.name) || r.name === sel).map((r) => `<option value="${esc(r.name)}"${sel === r.name ? " selected" : ""}>${esc(r.short || r.name)} · ${esc(r.name)}</option>`).join("");
    const ingOpts = (sel) => `<option value="">선택…</option><option value="skip"${sel === "skip" ? " selected" : ""}>계산에서 빼기</option>` + M.ingCands.map((c) => `<option value="${esc(c.kind + ":" + c.id)}"${sel === c.kind + ":" + c.id ? " selected" : ""}>${esc(c.label)}</option>`).join("");
    const lim = mapMore ? 999 : 8;
    let html = `<div class="cell kv"><span>메뉴 → 레시피<small>자동 연결은 맞는지 확인만 하면 돼요</small></span></div>`;
    badMenu.slice(0, lim).forEach(({ s, r }) => {
      html += `<div class="cell map${r ? " ok" : ""}"><span class="nm">${esc(s.menu)}<small>${esc(s.cat)} · ${won(s.qty)}개</small></span><select data-menu="${esc(s.menu)}">${recipeOpts(r && r.recipe ? r.recipe.name : "")}</select></div>`;
    });
    html += `<div class="cell kv"><span>레시피 재료 → 품목<small>연결 안 된 재료 ${badIng.length}개</small></span></div>`;
    badIng.slice(0, lim).forEach(({ n }) => { html += `<div class="cell map"><span class="nm">${esc(n)}</span><select data-ing="${esc(n)}">${ingOpts("")}</select></div>`; });
    if (badMenu.length > lim || badIng.length > lim) html += `<button type="button" class="more" id="mapMore">${mapMore ? "접기" : "모두 보기"}</button>`;
    box.innerHTML = html;
    const mb = $("mapMore"); if (mb) mb.onclick = () => { mapMore = !mapMore; renderMap(); };
  }
  $("mapList").addEventListener("change", (e) => {
    const t = e.target; const cfg = { menu: {}, ing: {}, ...(db.map || {}) };
    if (t.dataset.menu != null) { cfg.menu = { ...cfg.menu, [t.dataset.menu]: t.value || "skip" }; }
    if (t.dataset.ing != null) { cfg.ing = { ...cfg.ing }; if (t.value) cfg.ing[t.dataset.ing] = t.value; else delete cfg.ing[t.dataset.ing]; }
    setKey("map", cfg); renderMap(); renderLearn();
  });
  function renderLearn() {
    const M = model();
    const a = M.withA.length, b = M.withB.length;
    const withA = M.items.filter((i) => i.rateA != null).length, withB = M.items.filter((i) => i.rateB != null).length;
    const D = M.items.filter((i) => i.fixedA > 0).length;
    $("learnRange").textContent = a ? `${+M.withA[0].m.slice(5)}월~${+M.withA[a - 1].m.slice(5)}월 · ${a}개월` : "";
    $("learnState").innerHTML = [
      ["A · 수불현황", `수불현황 + Gross Sales가 있는 달 ${a}개`, `${withA}개 품목`, withA ? "ok" : "bad"],
      ["B · 레시피", `메뉴별 판매 + 레시피가 있는 달 ${b}개`, `${withB}개 품목`, withB ? "ok" : "bad"],
      ["D · 고정량 + 비례량", "3개월 이상 쌓이면 계산", `${D}개 품목`, ""],
      ["G · 재고채점", "같은 품목 재고를 두 번 이상 입력하면 채점", `${M.scores.filter((x) => !x.src).length}건`, ""],
    ].map(([t, s, v, c]) => `<div class="cell kv"><span>${t}<small>${s}</small></span><b class="${c || "mut"}">${v}</b></div>`).join("");
  }
  // 버튼 비밀번호: GW 전송·Gross 불러오기·데이터 파일 들어가기 앞에 물어봄 (링크가 퍼져도 다른 사람이 못 누르게)
  //  시트 btnLock = {salt, hash}(번호는 안 남김). 기기마다 한 번 맞히면 기억. 아직 없으면 처음 누를 때 정함. 버튼 옆 자물쇠로 바꿈
  //  앱에서 막는 잠금 — 시트 자체를 잠그는 건 가게 키(APP_KEY)
  const LS_PIN = "order-calc-pin";
  const pinHash = async (salt, pin) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + ":" + pin)))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const pinOn = () => !!(db.btnLock && (db.btnLock.hash || db.btnLock.on)); // on: 보내기 잠금을 켠 서버는 번호의 지문을 안 줌 (12/31) → 등록한 폰이면 통과
  const pinOk = () => { try { return pinOn() && (db.btnLock.hash ? localStorage.getItem(LS_PIN) === db.btnLock.hash : !!gwTk); } catch { return false; } };
  const rememberPin = (h) => { try { localStorage.setItem(LS_PIN, h); } catch {} };
  async function newPin(title) {
    const v = prompt(title); if (v == null) return false;
    if (!/^\d{4,8}$/.test(v.trim())) { toast("숫자 4~8자리로 넣어 주세요"); return false; }
    if ((prompt("비밀번호를 한 번 더 넣어주세요") || "").trim() !== v.trim()) { toast("두 번 넣은 번호가 달라요"); return false; }
    const salt = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, "0")).join("");
    const hash = await pinHash(salt, v.trim());
    setKey("btnLock", { salt, hash, at: Date.now() }); rememberPin(hash);
    toast("버튼 비밀번호를 정했어요"); return true;
  }
  async function unlock() {
    if (pinOk()) return true;
    // 시트를 아직 못 받았으면(앱이 막 켜짐) 먼저 받아서 확인 — 안 그러면 잠금이 없는 줄 알고 새 번호를 정하게 됨
    if (!pinOn() && !pulled) await pull(true);
    if (pinOk()) return true;
    if (!pinOn()) { if (!pulled) { toast("시트에 연결한 뒤 다시 눌러 주세요"); return false; } return newPin("비밀번호를 넣어주세요"); }
    if (!db.btnLock.hash) return askDev(true); // 잠금을 켠 뒤에는 번호를 서버가 봄 = 이 폰 등록
    const v = prompt("비밀번호를 넣어주세요"); if (v == null) return false;
    const h = await pinHash(db.btnLock.salt, v.trim());
    if (h !== db.btnLock.hash) { toast("비밀번호가 달라요"); return false; }
    rememberPin(h); if (srv.lock && !gwTk) devPin(v.trim()); return true; // 새 서버면 맞힌 김에 이 폰 등록까지 (다음에 또 안 묻게)
  }
  // ---------- 기기 등록 · 보내기 잠금 (12/31) ----------
  //  주소가 공개라 누구나 쓸 수 있던 것을, 등록한 폰·매장 PC만 발주에 닿는 칸을 쓰게 함. 폰은 버튼 비밀번호 한 번, 매장 PC는 화면에 뜬 번호를 폰에서 승인.
  //  단계: 끔 · 지켜보기(막지 않고 '막았을 것'만 셈) · 켬. 켜는 것은 KM이 누름. 규칙과 막기는 서버가 함 (GWC 60_lock)
  const DEV_MODE = [["off", "끔", "누가 써도 그대로 받아요"], ["log", "지켜보기", "막지는 않고, 등록 안 된 기기가 쓴 횟수만 세요"], ["on", "켬", "등록한 폰과 매장 PC만 발주를 보내고 고칠 수 있어요"]];
  const DEV_WHO = { phone: "폰", pc: "매장 PC", helper: "도우미" };
  let dev = null, devAt = 0, devSay = "", devMe = "", devT = 0; // dev: 서버가 준 목록 { mode, devs, wait, log } · devMe: 이 폰의 줄 번호(표 지문 앞 8자)
  const devName = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? "아이폰" : /iPad/.test(u) ? "아이패드" : /Android/.test(u) ? "안드로이드 폰" : "컴퓨터"; };
  // 비밀번호 → 표. 맞으면 이 기기에만 둠 → { ok, say }
  async function devPin(pin, name) {
    let j = null; try { j = await apiPost({ action: "pair", pin, name: name || devName() }); } catch {}
    if (j && j.ok && j.tk) { setTk(j.tk); if (j.mode) srv.lock = j.mode; dev = null; devAt = 0; devMe = ""; if (pendLeft()) flush(); return { ok: true }; }
    return { ok: false, say: !j ? "서버에 닿지 않아요 · 신호를 확인해 주세요" : j.why === "wait" ? `여러 번 틀려서 ${GWC.dur(j.wait)} 쉬어요` : j.why === "pin" ? "비밀번호가 달라요" : j.why === "nopin" ? "GW 자동입력 카드의 자물쇠에서 비밀번호를 먼저 정해 주세요" : j.error || "등록하지 못했어요" };
  }
  function devJoin() { // 등록 창 → 등록했으면 true
    const dlg = $("devDlg");
    if (!dlg.showModal) { const v = prompt("이 폰을 등록해요 · 버튼 비밀번호를 넣어 주세요"); return v == null ? Promise.resolve(false) : devPin(v.trim()).then((r) => { if (!r.ok) toast(r.say); return r.ok; }); }
    dlg.innerHTML = `<form method="dialog"><h3>이 폰을 등록해 주세요</h3><p class="mw-sub">등록한 폰만 발주를 보낼 수 있어요. 한 번만 하면 돼요.</p><div class="dv-in"><label>버튼 비밀번호<input type="password" id="dvPin" inputmode="numeric" maxlength="8" autocomplete="off" class="set-text"></label><label>폰 이름<input type="text" id="dvName" maxlength="20" value="${esc(devName())}" class="set-text"></label><p class="dv-err" id="dvErr" role="alert"></p></div><div class="md-btns"><button type="button" class="md-no" id="dvNo">나중에</button><button type="submit" class="md-ok" id="dvOk">등록</button></div></form>`;
    return new Promise((res) => {
      let ok = false; dlg.addEventListener("close", () => res(ok), { once: true }); $("dvNo").onclick = () => dlg.close();
      dlg.querySelector("form").onsubmit = async (e) => {
        e.preventDefault(); const v = $("dvPin").value.trim(); if (!v) { $("dvErr").textContent = "비밀번호를 넣어 주세요"; return; }
        $("dvOk").disabled = true; const x = await devPin(v, $("dvName").value.trim()); $("dvOk").disabled = false; if (!x.ok) { $("dvErr").textContent = x.say; $("dvPin").select(); return; }
        ok = true; dlg.close(); toast("이 폰을 등록했어요"); if (!$("v-dev").hidden) renderDev();
      };
      dlg.showModal(); $("dvPin").focus();
    });
  }
  // 목록 · 승인 · 지우기 · 단계 바꾸기: 답은 모두 지금 목록
  async function devPost(b) {
    let j = null; try { j = await apiPost({ action: "pair", ...b }); } catch {}
    devAt = Date.now(); devSay = "";
    if (j && j.ok) { dev = j; if (j.mode) srv.lock = j.mode; if (!devMe) try { devMe = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(gwTk)))].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 8); } catch {} }
    else if (j && j.lock) { setTk(""); dev = null; devSay = "이 폰의 등록이 지워졌어요 · 다시 등록해 주세요"; }
    else devSay = j && j.error ? j.error : "서버에 닿지 않아요 · 신호를 확인해 주세요";
    if (!$("v-dev").hidden) renderDev(); return j;
  }
  function renderDev() {
    const el = $("devBody"), now = Date.now(), reg = !!gwTk, d = reg && dev ? dev : null, W = d ? d.wait || [] : [], L = d ? d.devs || [] : [], me = L.find((x) => x.id === devMe), g = d ? GWC.appLock(d.log, now) : null;
    clearTimeout(devT); if (reg) { if (now - devAt > 4e3) devPost({ list: 1 }); devT = setTimeout(() => { if (!$("v-dev").hidden && !document.hidden) renderDev(); }, 5e3); } // 매장 PC에서 막 신청한 번호가 바로 보이게
    const row = (x, sub, b) => `<div class="cell kv dv-r"><span>${esc(x.name || DEV_WHO[x.who || x.role])}<small>${esc(sub)}</small></span>${b}</div>`;
    const html = `<div class="sect"><span>이 폰</span></div><div class="group">${reg ? row({ name: me ? me.name : devName() }, "발주를 보내고 고칠 수 있는 폰이에요", '<b class="ok">등록됨</b>') : row({ name: "아직 등록 전" }, "버튼 비밀번호를 한 번 넣으면 등록돼요", '<button type="button" class="btn" data-dv="join">등록</button>')}</div>` + (devSay ? `<p class="dv-err">${esc(devSay)}</p>` : "") +
      (W.length ? `<div class="sect"><span>승인을 기다리는 기기</span></div><div class="group">${W.map((x) => row(x, `${DEV_WHO[x.role] || "기기"} · ${GWC.ago(now - x.at)}`, `<b class="dv-code">${esc(x.code)}</b><button type="button" class="btn" data-dv="okay" data-id="${esc(x.id)}">승인</button>`)).join("")}</div><p class="dv-note">매장 PC 화면에 보이는 번호와 같을 때만 승인해 주세요</p>` : "") +
      (d ? `<div class="sect"><span>등록한 기기</span><small>${L.length}대</small></div><div class="group">${L.map((x) => row(x, `${DEV_WHO[x.who] || "기기"} · 마지막 사용 ${x.last ? GWC.ago(now - x.last) : "모름"}`, x.id === devMe ? '<b class="mut">이 폰</b>' : `<button type="button" class="btn ghost" data-dv="drop" data-id="${esc(x.id)}">지우기</button>`)).join("") || '<div class="empty">등록한 기기가 없어요</div>'}</div>` +
        `<div class="sect"><span>보내기 잠금</span></div><div class="set-card pad"><div class="dv-seg" role="group" aria-label="보내기 잠금 단계">${DEV_MODE.map(([k, t]) => `<button type="button" data-dv="mode" data-id="${k}" aria-pressed="${srv.lock === k}">${t}</button>`).join("")}</div><p class="set-note">${esc((DEV_MODE.find((x) => x[0] === srv.lock) || ["", "", ""])[2])}</p>` +
        `<p class="set-note">${g.n ? `지난 7일 동안 등록 안 된 기기가 쓴 것 <b>${GWC.comma(g.n)}번</b> · ${g.rows.slice(0, 3).map((x) => `${esc(x.t)} ${GWC.comma(x.n)}`).join(" · ")}` : "지난 7일 동안 등록 안 된 기기가 쓴 것은 없어요"}</p></div>` : "");
    if (el.__html !== html) { el.__html = html; el.innerHTML = html; }
  }
  $("devBody").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-dv]"), k = b && b.dataset.dv, id = b && b.dataset.id, L = (dev || {}).devs || []; if (!b || b.disabled) return;
    if (k === "join") { askDev(true); return; }
    if (k === "drop" && !(await misAsk({ title: "이 기기를 지울까요?", lines: [`${(L.find((x) => x.id === id) || {}).name || "기기"} · 지우면 그 기기는 다시 등록해야 써요`], go: "지우기", back: "그대로 두기" }))) return;
    if (k === "mode") {
      if (id === srv.lock) return; const n = (w) => L.filter((x) => x.who === w).length, hit = GWC.appLock((dev || {}).log, Date.now()).n;
      if (id === "on" && !(await misAsk({ title: "보내기 잠금을 켤까요?", lines: [`등록한 기기만 발주를 보내고 고칠 수 있어요. 지금 폰 ${n("phone")}대 · 매장 PC ${n("pc")}대예요.`, ...(hit ? [`지난 7일 동안 등록 안 된 기기가 쓴 것이 ${hit}번 있어요. 그 기기들은 등록해야 다시 쓸 수 있어요.`] : [])], go: "켜기", back: "그대로 두기" }))) return;
      const j = await devPost({ mode: id });
      if (j && !j.ok && j.why === "nopc") misAsk({ title: "매장 PC를 먼저 등록해 주세요", lines: ["등록한 매장 PC가 없어서 지금 켜면 GW 전송이 막혀요.", "매장 PC의 GW Agent 창에서 기기 등록을 누르면 이 화면에 번호가 떠요."], back: "알겠어요" }); else if (j && j.ok) toast("저장했어요");
      return;
    }
    b.disabled = true; const j = await devPost(k === "okay" ? { okay: id } : { drop: id }); if (j && j.ok) toast(k === "okay" ? "승인했어요" : "지웠어요"); else b.disabled = false;
  });
  function pinBtn() { return `<button type="button" class="pinbtn" aria-label="버튼 비밀번호 바꾸기"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg></button>`; }
  function bindPin(el) { el.querySelector(".pinbtn")?.addEventListener("click", async () => { if (pinOn() && !(await unlock())) return; newPin("새 비밀번호를 넣어주세요"); }); }
  $("apiSave").onclick = async () => {
    API = $("apiIn").value.trim();
    try { localStorage.setItem(LS_API, API); } catch {}
    await pull(); renderFiles(); toast(online ? "구글 시트에 연결했어요" : API ? "연결하지 못했어요. 주소를 확인해 주세요" : "주소를 지웠어요");
  };
  // 백업에서 되돌리기 (Apps Script가 하루 첫 저장 때 전날 마감 상태를 복사해 둠, 14일)
  async function renderBackups() {
    const sel = $("bkSel"); if (!sel || !API) return;
    try {
      const res = await fetch(withKey(API + "?api=1&backups=1&t=" + Date.now())), j = await res.json(), list = j && j.data && j.data.backups;
      if (!Array.isArray(list)) { sel.innerHTML = `<option value="">Apps Script 업데이트 필요</option>`; return; }
      sel.innerHTML = list.length ? list.map((d) => `<option value="${d}">${mmdd(d)} ${DOW[dow(d)]} 시작 상태</option>`).join("") : `<option value="">아직 백업 없음 (내일부터)</option>`;
    } catch { sel.innerHTML = `<option value="">불러오지 못했어요</option>`; }
  }
  $("wkIn").addEventListener("change", () => {
    const v = num($("wkIn").value); if (!isFinite(v) || v < 0 || v > 200) { toast("0~200 사이로 넣어 주세요"); return; }
    setKey("settings", { ...(db.settings || {}), weekendPlus: v }); invalidate(); toast(`주말 여유분 ${v}%로 바꿨어요`);
  });
  $("bkGo").onclick = async () => {
    const d = $("bkSel").value; if (!d) return;
    if (!confirm(`${mmdd(d)} ${DOW[dow(d)]}요일 시작 상태로 되돌릴까요?\n그 뒤에 입력한 재고·발주·설정이 모두 사라져요. (지금 상태는 시트의 "kv_되돌리기전" 탭에 남아요)`)) return;
    try {
      await apiCall({ action: "restore", date: d });
      pend = { set: {}, add: {}, base: {} }; savePend(); db = {}; lastSig = "";
      await pull(); invalidate(); renderFiles(); toast(`${mmdd(d)} 백업으로 되돌렸어요`);
    } catch (e) { toast("되돌리지 못했어요 · " + e.message); }
  };
  $("apiPush").onclick = async () => {
    if (!API) { toast("먼저 주소를 저장해 주세요"); return; }
    try { for (const k of Object.keys(db)) await apiCall({ action: "set", key: k, value: db[k] }); online = true; toast("이 기기 데이터를 시트로 보냈어요"); }
    catch { toast("보내지 못했어요"); }
    renderFiles();
  };

  // ---------- 데이터 리포트 ----------
  let rWeek = null;
  // 학습량: 쌓인 데이터를 0~100%로 (어떤 입력이든 조금씩 오르게 연속값으로 계산)
  function learnLevel(M) {
    const ms = months().map(mget);
    const files = ms.reduce((a, d) => a + ["ledger", "sales", "line", "prep"].filter((k) => d[k]).length / 4 + (num(d.gross) > 0 ? 0.25 : 0), 0) / 1.25;
    const actDays = Object.values(db.forecast || {}).filter((f) => isFinite(num(f.act))).length;
    const last = [...M.monthRows].reverse().find((r) => r.menuQty);
    const mapped = last ? last.menuMapped / last.menuQty : 0;
    const own = M.items.filter((i) => !i.ledgerOnly);
    const both = own.length ? own.filter((i) => i.rateA != null && i.rateB != null).length / own.length : 0;
    const sat = (n, k) => 1 - Math.exp(-n / k); // 처음엔 빨리, 갈수록 천천히 차오름
    const parts = [
      { t: "데이터 파일", d: "수불현황·매출현황·레시피·Gross Sales", v: `${Math.round(files * 10) / 10}개월`, max: 30, p: 30 * sat(files, 6) },
      { t: "재고채점", d: "같은 품목 재고를 다른 날 다시 입력", v: `${M.scores.filter((x) => !x.src).length}건`, max: 30, p: 30 * sat(M.scores.filter((x) => !x.src).length, 400) },
      { t: "실제 Gross Sales", d: "Forecast 화면에 적은 날", v: `${actDays}일`, max: 20, p: 20 * sat(actDays, 120) },
      { t: "메뉴 연결", d: "판매 메뉴 중 레시피에 연결된 비율", v: `${Math.round(mapped * 100)}%`, max: 10, p: 10 * mapped },
      { t: "레시피 계산 품목", d: "수불과 레시피 둘 다로 계산되는 품목", v: `${Math.round(both * 100)}%`, max: 10, p: 10 * both },
    ];
    return { pct: parts.reduce((a, x) => a + x.p, 0), parts };
  }
  function renderXp(M) {
    const L = learnLevel(M);
    if (!$("xpLog").hidden) renderLog();
    const tok = ++xpTok, fill = $("xpFill"), w = `${Math.min(100, L.pct)}%`, show = (x) => { $("xpPct").innerHTML = `${x.toFixed(3)}<small>%</small>`; };
    if (xpAnim && !calm()) {
      xpAnim = false;
      fill.style.transition = "none"; fill.style.width = "0%"; void fill.offsetWidth; fill.style.transition = ""; fill.style.width = w;
      const t0 = performance.now(), to = L.pct;
      const tick = (t) => { if (tok !== xpTok) return; const k = Math.min(1, (t - t0) / 900); show(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); };
      show(0); requestAnimationFrame(tick);
    } else { xpAnim = false; show(L.pct); fill.style.width = w; }
    $("xpParts").innerHTML = L.parts.map((x) => `<div class="xp-row"><span>${x.t}<small>${x.d}</small></span><b>${x.v}</b><em>${x.p.toFixed(3)}<small>/ ${x.max}%</small></em></div>`).join("");
  }
  const toggle = (btn, box, after) => $(btn).addEventListener("click", () => { const open = $(box).hidden; $(box).hidden = !open; $(btn).setAttribute("aria-expanded", String(open)); if (after) after(); });
  toggle("xpDetail", "xpParts");
  toggle("xpMore", "xpLog", () => renderLog());

  // ---------- 학습 기록 (패치노트) ----------
  // 지금 상태를 요약해 두고, 날마다 그날 처음 상태(base)와 비교해서 무엇을 배우고 고쳤는지 한 항목으로 적음
  const KIND_KO = { ledger: "수불현황", sales: "메뉴별 매출현황", line: "Line 레시피", prep: "Prep 레시피" };
  function snapshot(M) {
    const files = {}, errs = [];
    months().forEach((m) => {
      const d = mget(m);
      Object.keys(KIND_KO).forEach((k) => { if (d[k]) files[m + "|" + k] = `${d[k].at || ""}|${(d[k].rows || d[k].recipes || []).length}`; });
      if (num(d.gross) > 0) files[m + "|gross"] = String(num(d.gross));
      if (d.ledger) { const n = d.ledger.rows.filter((r) => r.usage > 0).length; if (n < d.ledger.rows.length * 0.1) errs.push("ledger0|" + m); }
      if (d.ledger && !(num(d.gross) > 0) && !grossFromForecast(m)) errs.push("nogross|" + m);
    });
    const ms = months();
    ms.forEach((m, i) => {
      const a = mget(m).sales, b = i ? mget(ms[i - 1]).sales : null;
      if (a && b && JSON.stringify(a.rows) === JSON.stringify(b.rows)) errs.push("samesales|" + m);
    });
    const spreads = {}, bOff = [], gOn = [];
    const w = orderWindow(TODAY);
    M.items.forEach((it) => {
      const c = calc(it, w, 0, 0);
      if (c.spread != null) spreads[it.key] = Math.round(c.spread * 100);
      if (it.rateA != null && it.rateB == null && M.withB.some((r) => r.theo.get(it.key))) bOff.push(it.key);
      if (it.rateG != null) gOn.push(it.key);
    });
    // 정확도는 최근 한 달 (리포트와 같은 기준)
    const lm = M.scores.reduce((m, s) => (s.end.slice(0, 7) > m ? s.end.slice(0, 7) : m), ""), lms = monthScores(M, lm);
    const acc = lms.length ? Math.round(100 - lms.reduce((a, s) => a + Math.min(1, Math.abs(s.pF - s.actual) / s.actual), 0) / lms.length * 100) : null;
    const last = [...M.monthRows].reverse().find((r) => r.menuQty);
    return {
      files, errs, spreads, bOff, gOn, acc,
      scores: M.scores.filter((x) => !x.src).length, act: Object.values(db.forecast || {}).filter((f) => isFinite(num(f.act))).length,
      mapped: last ? Math.round(last.menuMapped / last.menuQty * 100) : 0,
      map: db.map || {}, hide: db.hide || [], order: db["master.order"] ? `${db["master.order"].at}|${db["master.order"].rows.length}` : "",
      loss: M.items.filter((i) => i.loss !== 1).length, items: M.items.filter((i) => !i.ledgerOnly).length,
    };
  }
  const ERR_KO = {
    ledger0: [(m) => `${+m.slice(5)}월 수불현황에서 사용량 칸을 못 읽음 (사용량 있는 품목이 거의 없음)`, (m) => `${+m.slice(5)}월 수불현황 사용량을 다시 읽어 정상 반영`],
    nogross: [(m) => `${+m.slice(5)}월 실제 Gross Sales가 비어 있어 그달 학습이 멈춤`, (m) => `${+m.slice(5)}월 실제 Gross Sales가 들어와 그달 학습 재개`],
    samesales: [(m) => `${+m.slice(5)}월 메뉴별 매출현황이 지난달 파일과 똑같음 (다른 달 파일로 보임)`, (m) => `${+m.slice(5)}월 메뉴별 매출현황을 맞는 달 파일로 교체`],
  };
  function diffNotes(a, b, M) {
    const out = [], nm = (k) => k, mo = (m) => `${+m.slice(5)}월`;
    Object.keys(b.files).forEach((k) => {
      if (a.files[k] === b.files[k]) return;
      const [m, kind] = k.split("|");
      if (kind === "gross") out.push(["learn", `${mo(m)} 실제 Gross Sales ${won(+b.files[k])}원 반영`]);
      else {
        const d = mget(m)[kind];
        const what = kind === "ledger" ? `품목 ${d.rows.filter((r) => r.usage > 0).length}개 사용량` : kind === "sales" ? `메뉴 ${d.rows.length}개 · ${won(d.rows.reduce((s, r) => s + r.qty, 0))}개 판매` : `${kind === "line" ? "레시피" : "프랩"} ${(d.recipes || []).length}개`;
        out.push(["learn", `${mo(m)} ${KIND_KO[kind]} 학습 (${what})`]);
      }
    });
    if (b.scores > a.scores) out.push(["learn", `재고채점 ${b.scores - a.scores}건 추가 (누적 ${b.scores}건)`]);
    if (b.act > a.act) out.push(["learn", `실제 Gross Sales ${b.act - a.act}일치 입력`]);
    const gNew = b.gOn.filter((k) => !a.gOn.includes(k));
    if (gNew.length) out.push(["learn", `${nm(gNew[0])}${gNew.length > 1 ? ` 외 ${gNew.length - 1}개` : ""}: 재고 입력만으로 사용량 학습 시작`]);
    if (b.order !== a.order && b.order) out.push(["fix", `발주 시트 갱신 (품목 ${b.items}개)`]);
    const chg = (x = {}, y = {}) => Object.keys({ ...x, ...y }).filter((k) => x[k] !== y[k]).length;
    const mc = chg(a.map.menu, b.map.menu), ic = chg(a.map.ing, b.map.ing);
    if (mc) out.push(["fix", `메뉴 → 레시피 연결 ${mc}개 수정 (판매 메뉴 ${b.mapped}% 연결)`]);
    if (ic) out.push(["fix", `재료 → 품목 연결 ${ic}개 수정`]);
    const hn = b.hide.filter((h) => !a.hide.includes(h));
    if (hn.length) out.push(["fix", `목록에서 숨김: ${hn.map((h) => h.replace(/^업체:/, "") + (h.startsWith("업체:") ? " 전체" : "")).slice(0, 4).join(", ")}${hn.length > 4 ? ` 외 ${hn.length - 4}개` : ""}`]);
    if (b.loss > a.loss) out.push(["fix", `로스 보정 ${b.loss - a.loss}개 품목에 적용 (지난달 실제 ÷ 레시피)`]);
    const off = b.bOff.filter((k) => !a.bOff.includes(k));
    if (off.length) out.push(["fix", `${off.slice(0, 3).join(", ")}${off.length > 3 ? ` 외 ${off.length - 3}개` : ""}: 레시피 밖 사용이 커서 수불현황 기준으로만 계산`]);
    const downs = [], ups = [];
    Object.keys(b.spreads).forEach((k) => { const p = a.spreads[k]; if (p == null) return; const d = b.spreads[k] - p; if (d <= -5) downs.push([k, p, b.spreads[k]]); else if (d >= 10) ups.push([k, p, b.spreads[k]]); });
    downs.sort((x, y) => (x[2] - x[1]) - (y[2] - y[1])); ups.sort((x, y) => (y[2] - y[1]) - (x[2] - x[1]));
    if (downs.length) out.push(["down", `${downs.slice(0, 3).map(([k, p, n]) => `${k} ${p}→${n}%`).join(", ")}${downs.length > 3 ? ` 외 ${downs.length - 3}개` : ""}`]);
    if (ups.length) out.push(["up", `${ups.slice(0, 3).map(([k, p, n]) => `${k} ${p}→${n}%`).join(", ")}${ups.length > 3 ? ` 외 ${ups.length - 3}개` : ""}`]);
    if (a.acc != null && b.acc != null && b.acc !== a.acc) out.push([b.acc > a.acc ? "down" : "up", `발주 예측 정확도 ${a.acc}% → ${b.acc}%`]);
    b.errs.filter((e) => !a.errs.includes(e)).forEach((e) => { const [c, m] = e.split("|"); if (ERR_KO[c]) out.push(["err", ERR_KO[c][0](m)]); });
    a.errs.filter((e) => !b.errs.includes(e)).forEach((e) => { const [c, m] = e.split("|"); if (ERR_KO[c]) out.push(["done", ERR_KO[c][1](m)]); });
    return out;
  }
  function learnTrack() {
    if (!online) return; // 시트에서 최신 데이터를 받은 뒤에만 비교
    const M = model(); if (!M.items.length) return;
    const cur = snapshot(M), st = db.learnsnap || null;
    const today = TODAY;
    const base = !st ? { files: {}, errs: [], spreads: {}, bOff: [], gOn: [], acc: null, scores: 0, act: 0, mapped: 0, map: {}, hide: [], order: "", loss: 0, items: 0 } : st.date === today ? st.base : st.last;
    const notes = diffNotes(base, cur, M);
    const log = (db.learnlog || []).slice();
    const id = "auto-" + today, i = log.findIndex((e) => e.id === id);
    const prev = i >= 0 ? JSON.stringify(log[i].notes) : "[]";
    if (JSON.stringify(notes) !== prev) {
      const entry = { id, t: localStamp(), notes };
      if (i >= 0) { if (notes.length) log[i] = entry; else log.splice(i, 1); } else if (notes.length) log.push(entry);
      setKey("learnlog", log.slice(-200));
    }
    const ns = { date: today, base, last: cur };
    if (!st || JSON.stringify(st) !== JSON.stringify(ns)) setKey("learnsnap", ns);
  }
  const TAG_KO = { learn: "학습", fix: "수정", down: "오차 감소", up: "오차 증가", err: "오류 발생", done: "해결" };

  // ---------- BOM 검증 (12/3 KM "BOM 코드 모든 식자재 검증 및 계산 · 설정에 탭 생성") ----------
  //  달마다 품목별로 세 숫자를 나란히: 실제(수불부 실사 출고) · 앱 레시피(그 달 메뉴 판매 × 레시피, 로스 전) · MIS 이론(비교수불부 이론 출고).
  //  판정: 앱 ÷ MIS 이론이 0.8~1.25배 = 맞음, 0.5~2배 = 조금 다름, 그 밖 = 크게 다름. MIS 이론이 없으면 실제 ÷ 앱(로스가 섞여 0.7~1.6배를 맞음으로).
  //  줄을 누르면 그 품목을 쓴 메뉴(판매 수 × 1개당 양)를 많은 순으로 — 어느 레시피가 틀렸는지 바로 보이게. 계산은 바꾸지 않는 보기 전용
  let bomM = null, bomF = "", bomOpen = null;
  /* 12/14 KM "몇 %로": 실제 ÷ 계산 같은 비율을 +N%·−N%로. 3배를 넘으면 %가 오히려 안 읽혀(+2053%) 'N배'로 */
  const ratioTxt = (r) => (!(r > 0) ? "–" : r >= 3 ? `${r >= 10 ? Math.round(r) : r.toFixed(1)}배` : `${r >= 1 ? "+" : "−"}${Math.round(Math.abs(r - 1) * 100)}%`);
  const BOM_ST = { bad: ["크게 다름", "bad"], warn: ["조금 다름", "warn"], ok: ["맞음", "ok"], none: ["앱 레시피 없음", "mute"], aonly: ["레시피 없음", "mute"], misonly: ["MIS에만", "mute"], mute: ["기록 없음", "mute"] };
  const bomFmt = (v) => (v > 1e-9 ? (v >= 100 ? Math.round(v).toLocaleString("ko-KR") : v >= 1 ? String(+v.toFixed(v >= 10 ? 1 : 2)) : String(+v.toPrecision(2))) : "–");
  const bomMonthsOf = (M) => M.monthRows.filter((r) => r.theo || r.actual).map((r) => r.m);
  function bomData(M, m) {
    const r = M.monthRows.find((x) => x.m === m); if (!r) return null;
    const mis = new Map(), only = new Map();
    (((db["ledgerMis." + m] || {}).rows) || []).forEach((row) => {
      const it = M.ledgerItem(row), t = num(row.theo), u = num(row.usage);
      if (!it) { if (t > 0 || u > 0) { const o = only.get(row.name) || { name: row.name, mt: 0, act: 0, unit: row.unit || "" }; o.mt += t; o.act += u; only.set(row.name, o); } return; }
      const o = mis.get(it.key) || { t: 0, u: 0 }; o.t += t; o.u += u; mis.set(it.key, o);
    });
    const judge = (q, a, b, c, d) => (q >= a && q <= b ? "ok" : q >= c && q <= d ? "warn" : "bad"), rows = [];
    M.items.forEach((it) => {
      const app = (r.theo && r.theo.get(it.key)) || 0, mo = mis.get(it.key), mt = mo ? mo.t : 0, act = (r.actual && r.actual.get(it.key)) || (mo ? mo.u : 0) || 0;
      if (!(app > 1e-9 || act > 1e-9 || mt > 1e-9)) return;
      let st, why, q = null;
      /* 12/4: 그 달 중간에 처음 들어온 품목은 며칠 치 실제와 한 달 치 레시피를 견주게 됨 → 견주지 않고 까닭을 적음 */
      if (it.newFrom && it.newFrom.slice(0, 7) === m && app > 1e-9) { st = "mute"; why = `${Number(it.newFrom.slice(5, 7))}/${Number(it.newFrom.slice(8, 10))}부터 들어온 새 품목 · ${it.newDays}일 치라 아직 견주지 않음`; }
      else if (app > 1e-9 && mt > 1e-9) { q = app / mt; st = judge(q, 0.8, 1.25, 0.5, 2); why = `앱 레시피: MIS 이론 대비 ${ratioTxt(q)}`; }
      else if (app > 1e-9 && act > 1e-9) { q = act / app; st = judge(q, 0.7, 1.6, 0.4, 2.5); why = `실제: 앱 레시피 대비 ${ratioTxt(q)}`; }
      else if (app > 1e-9) { st = "mute"; why = "쓴 기록 없음"; }
      else if (mt > 1e-9) { st = "none"; why = "MIS 이론에는 있음"; }
      else { st = "aonly"; why = "레시피 없이 쓰는 품목"; }
      rows.push({ key: it.key, name: it.name, unit: it.unit || "", app, mt, act, st, why, dev: q ? Math.abs(Math.log(q)) : 0 });
    });
    only.forEach((o) => rows.push({ key: "mis:" + o.name, name: o.name, unit: o.unit, app: 0, mt: o.mt, act: o.act, st: "misonly", why: "앱 품목에 없음", dev: 0 }));
    const ORD = ["bad", "warn", "none", "ok", "aonly", "misonly", "mute"];
    rows.sort((a, b) => ORD.indexOf(a.st) - ORD.indexOf(b.st) || b.dev - a.dev || (a.name < b.name ? -1 : 1));
    const cnt = {}; rows.forEach((x) => { cnt[x.st] = (cnt[x.st] || 0) + 1; });
    return { r, rows, cnt };
  }
  const bomPick = (M) => { const ms = bomMonthsOf(M); return [...ms].reverse().find((m) => { const r = M.monthRows.find((x) => x.m === m); return r && r.theo && (r.actual || ((db["ledgerMis." + m] || {}).rows || []).length); }) || ms[ms.length - 1] || null; };
  function bomSumText() {
    const M = model(), m = bomPick(M); if (!m) return { t: "레시피와 월 자료가 있으면 비교해요", bad: 0 };
    const D = bomData(M, m), c = D.cnt;
    const all = (c.ok || 0) + (c.warn || 0) + (c.bad || 0), pc = (n) => (all ? Math.round(n / all * 100) : 0) + "%"; /* 12/14 KM: % */
    return { t: `${+m.slice(5)}월 · 맞음 ${pc(c.ok || 0)} · 조금 다름 ${pc(c.warn || 0)} · 크게 다름 ${pc(c.bad || 0)}`, bad: c.bad || 0 };
  }
  function renderBom() {
    const box = $("bomList"); if (!box) return;
    const M = model(), ms = bomMonthsOf(M);
    if (!ms.length) { $("bomMonths").innerHTML = ""; $("bomSum").innerHTML = ""; $("bomFilt").innerHTML = ""; $("bomNote").textContent = ""; box.innerHTML = '<div class="empty">레시피와 월 자료(메뉴 판매 · 수불부)가 있어야 비교할 수 있어요</div>'; return; }
    if (!bomM || !ms.includes(bomM)) bomM = bomPick(M);
    const D = bomData(M, bomM), c = D.cnt, q = ($("bomQ").value || "").trim().toLowerCase();
    $("bomMonths").innerHTML = ms.map((m) => `<button type="button" data-m="${m}" aria-pressed="${m === bomM}">${+m.slice(5)}월</button>`).join("");
    const both = (c.ok || 0) + (c.warn || 0) + (c.bad || 0);
    const bp = (n) => (both ? Math.round(n / both * 100) + "%" : "–"); /* 12/14 KM: 큰 글씨는 %, 개수는 작은 글씨 */
    $("bomSum").innerHTML = `<div class="ok"><b>${bp(c.ok || 0)}</b><span>맞음 · ${c.ok || 0}개</span></div><div><b>${bp(c.warn || 0)}</b><span>조금 다름 · ${c.warn || 0}개</span></div><div class="bad"><b>${bp(c.bad || 0)}</b><span>크게 다름 · ${c.bad || 0}개</span></div>`;
    const etc = (c.none || 0) + (c.aonly || 0) + (c.misonly || 0) + (c.mute || 0);
    const F = [["", "전체", D.rows.length], ["bad", "크게 다름", c.bad || 0], ["warn", "조금 다름", c.warn || 0], ["ok", "맞음", c.ok || 0], ["etc", "레시피 없음", etc]];
    $("bomFilt").innerHTML = F.map(([k, t, n]) => `<button type="button" data-f="${k}" aria-pressed="${bomF === k}">${t}<span class="cnt">${n}</span></button>`).join("");
    const list = D.rows.filter((x) => (q ? x.name.toLowerCase().includes(q) || (!!norm(q) && norm(x.name).includes(norm(q))) : !bomF || (bomF === "etc" ? !/^(ok|warn|bad)$/.test(x.st) : x.st === bomF)));
    const det = (x) => {
      const rq = [...(D.r.recQ || new Map()).values()].map(({ recipe, q: n }) => { const v = M.perMenu(recipe, bomM).acc.get(x.key) || 0; return { n: recipe.name, q: n, v, t: v * n }; }).filter((z) => z.t > 1e-9).sort((a, b) => b.t - a.t);
      const top = rq.slice(0, 8), rest = rq.slice(8).reduce((t, z) => t + z.t, 0), u = esc(x.unit), ex = (D.r.extra && D.r.extra.get(x.key)) || 0; /* ex: 커팅비프 부족분을 부채살로 채운 몫처럼 메뉴 줄에 안 잡히는 레시피 사용 */
      return `<div class="bm-det">${top.length ? top.map((z) => `<div><span>${esc(z.n)}</span><span>${Math.round(z.q).toLocaleString("ko-KR")}개 × ${bomFmt(z.v)} = <b>${bomFmt(z.t)}</b>${u}</span></div>`).join("") + (rest > 1e-9 ? `<div><span>그 밖 ${rq.length - 8}개 메뉴</span><span><b>${bomFmt(rest)}</b>${u}</span></div>` : "") + (ex > 1e-9 ? `<div><span>프랩 부족분을 이 품목으로 채움</span><span><b>${bomFmt(ex)}</b>${u}</span></div>` : "") : ex > 1e-9 ? `<div><span>프랩 부족분을 이 품목으로 채움</span><span><b>${bomFmt(ex)}</b>${u}</span></div>` : `<div><span>이 품목을 쓰는 레시피가 그 달 판매에 없어요</span><span></span></div>`}` +
        (x.act > 1e-9 && x.app > 1e-9 ? `<div><span>실제 ÷ 앱 레시피 (로스 포함)</span><span><b>${ratioTxt(x.act / x.app)}</b></span></div>` : "") + (x.act > 1e-9 && x.mt > 1e-9 ? `<div><span>실제 ÷ MIS 이론</span><span><b>${ratioTxt(x.act / x.mt)}</b></span></div>` : "") + `</div>`;
    };
    box.innerHTML = list.length ? list.slice(0, 400).map((x) => { const [t, cl] = BOM_ST[x.st], u = esc(x.unit), open = bomOpen === x.key;
      return `<button type="button" class="bm-row" data-key="${esc(x.key)}" aria-expanded="${open}"><span class="t"><b>${esc(x.name)}</b><span class="chip ${cl}">${t}</span></span><span class="n"><span>실제<i>${bomFmt(x.act)}${x.act > 1e-9 ? u : ""}</i></span><span>앱 레시피<i>${bomFmt(x.app)}${x.app > 1e-9 ? u : ""}</i></span><span>MIS 이론<i>${bomFmt(x.mt)}${x.mt > 1e-9 ? u : ""}</i></span></span><span class="w">${esc(x.why)}</span></button>` + (open ? det(x) : ""); }).join("") : '<div class="empty">해당하는 품목이 없어요</div>';
    const led = D.r.actual ? "수불부 실사 출고" : "수불부 없음", sales = D.r.theo ? `메뉴 판매 ${Math.round(D.r.menuQty || 0).toLocaleString("ko-KR")}개 중 ${D.r.menuQty ? Math.round((D.r.menuMapped || 0) / D.r.menuQty * 100) : 0}% 레시피 연결` : "메뉴 판매 없음";
    $("bomNote").textContent = `${+bomM.slice(5)}월 · 실제 = ${led} · 앱 레시피 = ${sales}(로스 전) · MIS 이론 = 비교수불부 ${(((db["ledgerMis." + bomM] || {}).rows) || []).length ? "이론 출고" : "없음"}. 줄을 누르면 이 품목을 쓴 메뉴가 나와요.`;
  }
  $("bomMonths")?.addEventListener("click", (e) => { const b = e.target.closest("button[data-m]"); if (!b) return; bomM = b.dataset.m; bomOpen = null; renderBom(); });
  $("bomFilt")?.addEventListener("click", (e) => { const b = e.target.closest("button[data-f]"); if (!b) return; bomF = b.dataset.f; $("bomQ").value = ""; renderBom(); });
  $("bomList")?.addEventListener("click", (e) => { const b = e.target.closest(".bm-row"); if (!b) return; bomOpen = bomOpen === b.dataset.key ? null : b.dataset.key; renderBom(); });
  $("bomQ")?.addEventListener("input", () => renderBom());

  // ---------- 발주 두뇌 (12/3 KM "하루하루 수집되는 데이터로 발주앱에서 스스로 생각하고 판단하고 계산하고 성장하는 뇌") ----------
  //  앱이 날마다 스스로 배우는 것(수불·레시피 비중, 로스, 최근 15일 사용, 주말 배수, 메뉴 역산 비중, 오차 범위)을 품목별로 보여 주고,
  //  지난 28일 센 구간을 지금 계산으로 다시 맞혀 본 결과로 스스로 판단: 잘 맞음 / 실제가 계속 더 많음 / 더 적음 / 기록 확인(센 값이 시작+입고보다 많음).
  //  보기 전용: 사용량을 자동으로 고치지는 않음 — 12/3 되돌려 보기(31일 3,097건)에서 품목별 자동 배수는 오차를 늘렸음(AGENT.md 12/3). 계속 어긋나는 품목은 KM이 사용량 배수·레시피를 확인
  let brF = "", brMemo = null;
  function brainData(M) {
    if (brMemo && brMemo.M === M && brMemo.T === TODAY) return brMemo.v;
    const days = Object.keys(db).filter((k) => /^input\.\d{4}-\d\d-\d\d$/.test(k) && k.slice(6) < TODAY && k.slice(6) >= addDays(TODAY, -28)).map((k) => k.slice(6)).sort().reverse();
    const mse = (arr) => (arr.length >= 2 ? arr.slice(-6).reduce((a, e) => a + e * e, 0) / Math.min(arr.length, 6) : null);
    const rows = [], bad = []; let N = 0, H = 0;
    M.items.forEach((it) => {
      if (it.ledgerOnly || it.hidden || plainNow(it)) return;
      const cst = countStepOf(it), st = cst || wholeStep(it) || it.box || 1, half = 0.5 * (wholeStep(it) || it.box || 1), mw = menuW(it).w;
      let n = 0, hit = 0, sa = 0, sp = 0, neg = 0;
      for (const d of days) {
        if (n >= 10) break;
        const v = (db["input." + d] || {})[it.key]; if (!counted(v)) continue;
        for (let x = addDays(d, -1); x >= addDays(d, -7); x = addDays(x, -1)) {
          if (!counted((db["input." + x] || {})[it.key])) continue;
          if (!unknownArr(it, x, d)) {
            const ld = logOn(it, d), e = estWin(it, x, d, null, meatOn(it, d), ld ? hourOf(ld.t) : null); if (!e) break; /* 12/7 센 시각까지 몫 */
            const a = stockOf(it, v), act = e.base - a, um = mw > 0 ? menuUseSpan(it, x, e.left, d) : null;
            if (act < -st - 1e-9) { neg++; bad.push({ d, x, name: it.name, key: it.key, a, base: e.base, unit: it.pk.stock || "" }); break; }
            const use = um != null ? (um > 0 ? (1 - mw) * e.use + mw * um : 0) : e.use, p0 = Math.max(0, e.base - use), pred = cst ? Math.round(p0 / cst) * cst : p0;
            n++; if (Math.abs(pred - a) <= half + 1e-9) hit++; sa += Math.max(0, act); sp += use;
          }
          break;
        }
      }
      N += n; H += hit;
      const ea = mse(it.scoreA.length ? it.scoreA : it.errA), eb = mse(it.scoreB.length ? it.scoreB : it.errB);
      const wA = it.rateA != null && it.rateB != null && !it.recipeOnly ? OrderPipe.reconcileAB(1, 1, ea, eb, { newShare: it.newShare }).wA : null;
      const src = it.recipeOnly ? "레시피만" : wA != null ? `수불 ${Math.round(wA * 100)} · 레시피 ${Math.round((1 - wA) * 100)}` : it.rateA != null ? "수불" : it.rateB != null ? "레시피" : it.rateG != null ? "센 값으로 배움" : "계산 없음";
      const diff = sa - sp, tol = Math.max(1.5 * st, 0.25 * Math.max(sa, sp));
      const state = n < 4 ? "few" : Math.abs(diff) <= tol ? "ok" : diff > 0 ? "more" : "less";
      rows.push({ key: it.key, name: it.name, unit: it.pk.stock || "", n, hit, sa, sp, st, state, neg, src, mw, rr: !it.recipeOnly && recentRate(it) != null, we: (it.weK || 1) !== 1 || (it.wdK || 1) !== 1, useK: it.useK || 1, gap: diff / st });
    });
    const v = { rows, bad: bad.sort((a, b) => (a.d < b.d ? 1 : -1)), N, H };
    brMemo = { M, T: TODAY, v }; return v;
  }
  function brainSumText() {
    const M = model(), its = M.items.filter((i) => !i.ledgerOnly && !i.hidden), n5 = its.filter((i) => (i.scoreF || []).length >= 5).length;
    const last = (db.learnlog || []).map((x) => String(x.t || "")).sort().pop();
    return `배우는 품목 ${its.length ? Math.round(n5 / its.length * 100) : 0}%(${n5}/${its.length})${last ? ` · 마지막 학습 ${+last.slice(5, 7)}/${+last.slice(8, 10)}` : ""}`;
  }
  const BR_ST = { ok: ["잘 맞음", "ok"], more: ["실제가 더 많음", "bad"], less: ["실제가 더 적음", "warn"], few: ["자료 모으는 중", "mute"] };
  function renderBrain() {
    const box = $("brItems"); if (!box) return;
    const M = model(), D = brainData(M), c = {}; D.rows.forEach((x) => { c[x.state] = (c[x.state] || 0) + 1; });
    const learned = D.rows.filter((x) => x.n >= 4).length;
    const pc = (a, b) => (b ? Math.round(a / b * 100) + "%" : "–"), off = (c.more || 0) + (c.less || 0); /* 12/14 KM: 숫자 대신 % (개수는 작은 글씨) */
    $("brSum").innerHTML = `<div class="ok"><b>${pc(D.H, D.N)}</b><span>예상 재고 맞음 · 28일</span></div><div title="${learned}/${D.rows.length}개"><b>${pc(learned, D.rows.length)}</b><span>배운 품목</span></div><div class="${(c.more || 0) ? "bad" : ""}" title="${off}개"><b>${pc(off, learned)}</b><span>어긋나는 품목</span></div>`;
    const more = D.rows.filter((x) => x.state === "more").sort((a, b) => b.gap - a.gap).slice(0, 8), less = D.rows.filter((x) => x.state === "less").sort((a, b) => a.gap - b.gap).slice(0, 5), neg = D.bad.slice(0, 8);
    const f1 = (v) => bomFmt(v), md = (d) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
    const line = (t, s, cl, tag) => `<div class="br-f"><span class="chip ${cl}">${tag}</span><span class="t"><b>${esc(t)}</b><small>${s}</small></span></div>`;
    const gapT = (x) => { const r = x.sa / Math.max(x.sp, 1e-9); if (r >= 3) return `계산의 ${ratioTxt(r)} 씀`; const g = Math.round((r - 1) * 100); return g >= 0 ? `계산보다 ${g}% 더 씀` : `계산보다 ${-g}% 덜 씀`; };
    const find = more.map((x) => line(x.name, `${gapT(x)} · ${x.n}구간 실제 ${f1(x.sa)} / 계산 ${f1(x.sp)}${esc(x.unit)}`, "bad", "더 씀"))
      .concat(less.map((x) => line(x.name, `${gapT(x)} · ${x.n}구간 실제 ${f1(x.sa)} / 계산 ${f1(x.sp)}${esc(x.unit)}`, "warn", "덜 씀")))
      .concat(neg.map((x) => line(x.name, `${md(x.d)} 센 값 ${f1(x.a) === "–" ? 0 : f1(x.a)}${esc(x.unit)}이 ${md(x.x)} 재고 + 입고 ${f1(x.base) === "–" ? 0 : f1(x.base)}보다 많음`, "mute", "기록")));
    $("brFind").innerHTML = find.length ? find.join("") : '<div class="empty">지금은 눈에 띄는 이상이 없어요</div>';
    $("brFindN").textContent = find.length ? `${find.length}건 · 더 씀·덜 씀은 사용량 배수나 레시피, 기록은 입고·센 값 확인` : "";
    const q = ($("brQ").value || "").trim().toLowerCase();
    const F = [["", "전체", D.rows.length], ["more", "더 씀", c.more || 0], ["less", "덜 씀", c.less || 0], ["ok", "잘 맞음", c.ok || 0], ["few", "모으는 중", c.few || 0]];
    $("brFilt").innerHTML = F.map(([k, t, n]) => `<button type="button" data-f="${k}" aria-pressed="${brF === k}">${t}<span class="cnt">${n}</span></button>`).join("");
    const ORD = ["more", "less", "ok", "few"], list = D.rows.filter((x) => (q ? x.name.toLowerCase().includes(q) || (!!norm(q) && norm(x.name).includes(norm(q))) : !brF || x.state === brF)).sort((a, b) => ORD.indexOf(a.state) - ORD.indexOf(b.state) || Math.abs(b.gap) - Math.abs(a.gap));
    $("brItemsN").textContent = `${list.length}개`;
    box.innerHTML = list.length ? list.slice(0, 400).map((x) => { const [t, cl] = BR_ST[x.state];
      const tags = [x.src, x.mw > 0 ? `메뉴 역산 ${Math.round(x.mw * 100)}` : "", x.rr ? "최근 15일" : "", x.we ? "주말 배수" : "", x.useK !== 1 ? `배수 ${x.useK}` : ""].filter(Boolean).join(" · ");
      return `<div class="bm-row br-row"><span class="t"><b>${esc(x.name)}</b><span class="chip ${cl}">${t}</span></span><span class="n"><span title="${x.n ? `${x.n}번 중 ${x.hit}번` : ""}">맞음<i>${x.n ? pc(x.hit, x.n) : "–"}</i></span><span>실제<i>${x.n ? f1(x.sa) + esc(x.unit) : "–"}</i></span><span title="${x.n ? `계산 ${f1(x.sp)}${esc(x.unit)}` : ""}">계산 대비<i>${x.n && x.sp > 1e-9 ? ratioTxt(x.sa / x.sp) : "–"}</i></span></span><span class="w">${esc(tags)}${x.neg ? ` · 기록 확인 ${x.neg}` : ""}</span></div>`; }).join("") : '<div class="empty">해당하는 품목이 없어요</div>';
    const log = (db.learnlog || []).slice().sort((a, b) => (a.t < b.t ? 1 : -1)).slice(0, 4);
    $("brLog").innerHTML = log.length ? log.map((e) => `<div class="pn"><h4>${+e.t.slice(5, 7)}월 ${+e.t.slice(8, 10)}일 (${DOW[dow(e.t.slice(0, 10))]})<small>${e.t.slice(11, 16)}</small>${e.by ? `<small>${esc(e.by)}</small>` : ""}</h4><ul>${(e.notes || []).slice(0, 6).map(([k, t]) => `<li><i class="${k}">${TAG_KO[k] || k}</i><span>${esc(t)}</span></li>`).join("")}</ul></div>`).join("") : '<div class="empty">아직 학습 기록이 없어요</div>';
  }
  $("brFilt")?.addEventListener("click", (e) => { const b = e.target.closest("button[data-f]"); if (!b) return; brF = b.dataset.f; $("brQ").value = ""; renderBrain(); });
  $("brQ")?.addEventListener("input", () => renderBrain());
  let logMore = false;
  function renderLog() {
    const log = (db.learnlog || []).slice().sort((a, b) => (a.t < b.t ? 1 : -1));
    const box = $("xpLog");
    if (!log.length) { box.innerHTML = '<div class="empty">아직 학습 기록이 없어요</div>'; return; }
    const fmt = (t) => { const d = t.slice(0, 10); return `${+d.slice(5, 7)}월 ${+d.slice(8, 10)}일 (${DOW[dow(d)]})<small>${t.slice(11, 16)}</small>`; };
    box.innerHTML = log.slice(0, logMore ? 200 : 5).map((e) => `<div class="pn"><h4>${fmt(e.t)}${e.by ? `<small>${esc(e.by)}</small>` : ""}</h4><ul>${e.notes.map(([k, s]) => `<li><i class="${k}">${TAG_KO[k] || k}</i><span>${esc(s)}</span></li>`).join("")}</ul></div>`).join("") +
      (log.length > 5 ? `<button type="button" class="pn-more" id="pnMore">${logMore ? "접기" : `지난 기록 ${log.length - 5}개 더 보기`}</button>` : "");
    const pm = $("pnMore"); if (pm) pm.onclick = () => { logMore = !logMore; renderLog(); };
  }
  // 데이터 요청: 계산에 모르는 값이 들어간 곳을 찾아 KM에게 물어봄 (답하면 itemCfg·prepCfg에 저장되고 사라짐, "모름"은 다시 안 물음)
  //  ① TB·tsp·cup·스쿱으로 쓰는데 1TB 무게를 모르는 재료(지금은 물처럼 15g) ② g으로 쓰는데 1단위 용량을 모르는 품목
  function dataRequests(M) {
    const ic = db.itemCfg || {}, pc = db.prepCfg || {}, skip = (db.settings || {}).reqSkip || {}, out = new Map();
    const add = (id, o) => { if (skip[id]) return; const x = out.get(id) || { ...o, n: 0, ex: [] }; x.n++; if (x.ex.length < 2 && o.line && !x.ex.includes(o.line)) x.ex.push(o.line); out.set(id, x); };
    [...M.liveLine, ...M.livePrep].forEach((rc) => rc.ing.forEach((ing) => { /* 11/28: 삭제 메뉴 레시피는 묻지 않음 */
      const t = M.resolveIng(ing.n); if (!t || t.skip) return;
      const q = parseQty(ing.w, ing.v); if (!q) return;
      const it = t.kind === "item" ? M.items.find((i) => i.key === t.id) : null;
      const line = rc.name.replace(/\s*\(.*?\)\s*$/, "");
      if (q.vol) {
        const cfg = (t.kind === "item" ? ic[t.id] : pc[t.id]) || {};
        if (cfg.tbG || M.pairTbG().get(t.kind + ":" + t.id)) return;
        if (it && it.pk.ml && !it.pk.g) return; // 액체(ml 단위 품목)는 그대로 환산
        if (t.kind === "prep") { const p = M.prep.find((x) => x.name === t.id); if (p && /\b(ml|l)\b/i.test(String(p.yield || ""))) return; }
        add("tb:" + t.kind + ":" + t.id, { kind: "tb", target: t.kind, ref: t.id, label: t.kind === "prep" ? ing.n.replace(/\s*\(.*?\)\s*/g, "") : it ? it.name : t.id, line });
      } else if (it && (q.g || q.ml) && !it.pk.g && !it.pk.ml) {
        add("pk:" + it.key, { kind: "pk", target: "item", ref: it.key, label: it.name, unit: it.pk.stock || "EA", line });
      }
    }));
    return [...out.entries()].map(([id, x]) => ({ id, ...x })).sort((a, b) => b.n - a.n);
  }
  function renderReq(M) {
    const all = dataRequests(M), list = all.slice(0, 3);
    $("rReqH").hidden = $("rReq").hidden = !all.length;
    $("rReqN").textContent = all.length > 3 ? `${all.length}개 중 3개` : `${all.length}개`;
    $("rReq").innerHTML = list.map((r) => {
      const q = r.kind === "tb" ? `${esc(r.label)} <b>1TB</b> 무게` : `${esc(r.label)} <b>1${esc(r.unit)}</b> 용량`;
      const why = r.kind === "tb" ? `레시피 ${r.n}줄 · 지금은 물처럼 15g으로 계산` : `레시피 ${r.n}줄 · 지금은 계산에서 빠짐`;
      return `<div class="cell req" data-id="${esc(r.id)}"><span class="kv"><span>${q}<small>${why}${r.ex.length ? ` · ${esc(r.ex.join(", "))}` : ""}</small></span></span>` +
        `<div class="row"><label class="fld"><span>g</span><input type="number" inputmode="decimal" step="any" min="0" placeholder="0"></label><button type="button" class="btn" data-act="save">저장</button><button type="button" class="btn ghost" data-act="skip">모름</button></div></div>`;
    }).join("");
    $("rReq")._reqs = list;
  }
  $("rReq").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-act]"); if (!b) return;
    const cell = b.closest(".req"), r = ($("rReq")._reqs || []).find((x) => x.id === cell.dataset.id); if (!r) return;
    if (b.dataset.act === "skip") {
      const st = { ...(db.settings || {}) }; st.reqSkip = { ...(st.reqSkip || {}), [r.id]: 1 }; setKey("settings", st);
    } else {
      const v = num(cell.querySelector("input").value); if (!(v > 0)) { toast("무게(g)를 넣어 주세요"); return; }
      const key = r.target === "prep" ? "prepCfg" : "itemCfg", cfg = { ...(db[key] || {}) };
      cfg[r.ref] = { ...(cfg[r.ref] || {}), [r.kind === "tb" ? "tbG" : "g"]: v };
      if (cfg[r.ref].tbGEst) delete cfg[r.ref].tbGEst;
      setKey(key, cfg); toast(`${r.label} 저장했어요`);
    }
    invalidate(); renderReport();
  });
  // ---------- GW 상황판 (11/15 KM "2주안 기획들 실행해", 기획안 14번) ----------
  //  확인하러 여는 곳(시트·매장 PC·리포트·알림)을 한 화면에: 자료마다 마지막으로 들어온 날, PC 신호, 합계 대조, 자동 수집, 오늘 86, 이번 주 품절.
  //  12/31 GW 에이전트 2.0: 매장 PC·로그인·전송·자료·마감 줄과 점수는 GWC.health(서버 알림·쿠리·클라우드와 같은 말), 앱에만 있는 자료(시간대·행사·날씨·계획·수불·대조·예약 작업)를 뒤에 붙임
  //  s: ok 초록 · warn 노랑 · bad 빨강 · none 아직(때가 안 됨·없음, 초록 아님) · info 참고. 줄마다 sub 까닭 · do 할 일
  //  자동 알림(auto/alert.mjs 10시 차례)이 같은 함수로 빨강만 한 줄 붙임 = "이상 있을 때만 알림" → 배열과 칸(k·t·v·sub·s)은 그대로 둠. 새로 모으는 자료는 없음(시트에 있는 것만 봄)
  function gwHealth() {
    const R = GWC.appHealth(gwD(), Date.now(), { minVer: gwMin }), rows = R.rows, ag = db.misAgent || {}, dd = (d) => (d ? `${+d.slice(5, 7)}/${+d.slice(8, 10)}` : "");
    const after = nowH() >= 11, gap = (a, d) => Math.round((parseISO(a) - parseISO(d)) / 864e5);
    const ago = (ms) => { const m = Math.max(0, Math.round((Date.now() - ms) / 6e4)); return m < 60 ? `${m}분 전` : m < 1440 ? `${Math.round(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`; };
    { const pc = rows.find((x) => x.k === "pc"), off = ag.at && ag.auto === 0; if (pc && (!pc.sub || off)) pc.sub = [pc.sub || `GW Agent${ag.ver ? " " + ag.ver : ""}`, off ? "상시 수집 꺼짐" : ""].filter(Boolean).join(" · "); if (pc && off && pc.s === "ok") Object.assign(pc, { s: "warn", do: "매장 PC의 GW Agent 창에서 상시 수집을 켜 주세요" }); }
    const hs = db.hourShare || {}, hLag = hs.to ? gap(TODAY, hs.to) : null; // 1주에 한 번 받음
    rows.push({ k: "hour", t: "시간대 비율", sub: "", v: hs.to ? `${dd(hs.to)}까지` : "없음", s: hLag == null ? "none" : hLag <= 8 ? "ok" : hLag <= 14 ? "warn" : "bad" });
    const evAt = num((db.events || {}).at);
    rows.push({ k: "events", t: "행사 일정", sub: "", v: evAt > 0 ? `${ago(evAt)} 갱신` : "없음", s: !(evAt > 0) ? "none" : Date.now() - evAt < 2 * 864e5 ? "ok" : Date.now() - evAt < 7 * 864e5 ? "warn" : "bad" });
    // 12/1 KM "더 추가할 부분 없어? 필요 데이터": 계산에 쓰는데 상황판에 없던 자료. 사람이 넣거나 가끔 오는 자료라 빨강(폰 알림)은 쓰지 않고 노랑까지
    //  날씨 예보 (날씨 보정): 데스크위젯이 매일 갱신
    const wx = db.weather || {}, wxAt = num(wx.at), wxTo = Object.keys(wx.days || {}).sort().pop() || null;
    rows.push({ k: "wx", t: "날씨 예보", sub: wxTo ? `${dd(wxTo)}까지` : "", v: wxAt > 0 ? `${ago(wxAt)} 갱신` : "없음", s: !(wxAt > 0) ? "none" : Date.now() - wxAt < 2 * 864e5 ? "ok" : "warn" });
    //  학사일정(schoolEv, 나이스 · 매주)·브랜드 프로모션(promoEv, 공식 이벤트 목록 · 매일): 자동 수집(auto/calendar.py)이 제때 돌았는지
    const se = db.schoolEv || {}, pe = db.promoEv || {}, sAt = num(se.autoAt), pAt = num(pe.siteAt);
    const schTo = Object.keys(se.days || {}).sort().pop() || null;
    const late = (at, d) => !(at > 0) || Date.now() - at > d * 864e5;
    rows.push({ k: "plan", t: "학사일정·프로모션", sub: [sAt > 0 ? `학교 ${ago(sAt)}` : "학교 자동 수집 전", pAt > 0 ? `프로모션 ${ago(pAt)}` : "프로모션 자동 수집 전"].join(" · "), v: schTo ? `${dd(schTo)}까지` : "없음", s: !se.days && !pe.items ? "none" : late(sAt, 8) || late(pAt, 2) ? "warn" : "ok" });
    //  월 수불현황 (A 비율·월 채점): 매장 PC가 MIS 5.비교수불부(월)에서 읽음(ledgerMis) · KM이 올린 파일도 셈. 지난달 것이 4일부터 없으면 노랑
    const ledM = months().filter((m) => (mget(m).ledger || {}).rows || ((db["ledgerMis." + m] || {}).rows || []).length).pop() || null;
    const prevM = addDays(TODAY.slice(0, 8) + "01", -1).slice(0, 7), lmP = db["ledgerMis." + prevM] || {};
    const ledSub = mget(prevM).ledger ? (mget(prevM).ledger.src === "mis" ? "MIS 자동" : "올린 파일") : (lmP.rows || []).length ? (lmP.ok === false ? `${+prevM.slice(5)}월 MIS 아직 마감 전` : `${+prevM.slice(5)}월 MIS 받음 · ${+ledUseFrom(prevM).slice(5, 7)}/${+ledUseFrom(prevM).slice(8)}부터 계산에`) : `${+prevM.slice(5)}월 것 받는 중`;
    rows.push({ k: "ledger", t: "월 수불현황", sub: ledSub, v: ledM ? `${+ledM.slice(5)}월까지` : "없음", s: !ledM ? "none" : ledM >= prevM || +TODAY.slice(8) <= 3 ? "ok" : "warn" });
    const sp = db.salesPush || {}, mp = (sp.parts || {}).menu || {}, ss = db.misSetScan || {};
    // 세트(Set판매현황) 합계: 11/16 첫 실제 수집에서 28일 중 26일이 "다름"이었는데 읽기 오류가 아니라 대조 기준 문제(소계 ROANDPRE·와인 WINE을 겹쳐 더함)였음.
    //  기준을 고친 뒤(mis-sales.js, misSetScan.rule 2)의 결과만 빨강에 넣고, 예전 기준 결과는 참고 글로만
    const setN = Array.isArray(ss.chkBad) ? ss.chkBad.length : 0, setNew = num(ss.rule) >= 2, setBad = setNew ? setN : 0;
    const nBad = (num(mp.chkBad) || 0) + (sp.chk && sp.chk.ok === false ? 1 : 0) + setBad;
    const seen = !!sp.chk || "chkBad" in mp || (setNew && Array.isArray(ss.chkBad));
    rows.push({ k: "sum", t: "합계 대조", sub: !setNew && setN ? `세트 ${setN}일은 예전 기준` : "", v: nBad ? `다른 날 ${nBad}` : seen ? "맞음" : "아직 결과 없음", s: nBad ? "bad" : seen ? "ok" : "none" });
    // 자동 수집 (11/15 KM "진행", 기획안 7번): 예약 작업(10:23·15:23)의 collect.py가 돌 때마다 남기는 collectLog(최근 60개)의 마지막 결과·원인
    //  미룸(발주 시간대·다른 요청)·한 번 못 받음은 다음 차례가 다시 받으니 노랑까지. 로그인 풀림·MIS 화면 바뀜·합계 다름(사람이 봐야 함)이나 두 번 연속 못 받음 → 빨강
    //  마지막 기록이 21시간 넘게 없으면 노랑, 45시간 넘으면 빨강(예약 작업이 멈춤). collectLog가 아직 없으면 예전처럼 학습 기록("자동")으로 봄
    const cl = (Array.isArray(db.collectLog) ? db.collectLog : []).filter((x) => x && x.t && x.r);
    if (cl.length) {
      const WHY = { ok: "받음", fresh: "최신", tried: "최신", busy: "미룸(다른 요청 중)", ordering: "미룸(발주 전송 중)", ordertime: "미룸(발주 시간대)", pc_off: "PC 꺼짐", no_reply: "PC 응답 없음", login: "로그인 풀림", screen: "MIS 화면 바뀜", sum: "합계 다름", other: "못 받음" };
      const last = cl[cl.length - 1], human = ["login", "screen", "sum"].includes(last.why);
      let failN = 0; for (let i = cl.length - 1; i >= 0 && (cl[i].r === "fail" || cl[i].why === "pc_off"); i--) failN++;
      const age = Date.now() - Date.parse(String(last.t).replace(" ", "T") + ":00+09:00"), stale = !(age >= 0) ? 0 : age > 45 * 3600e3 ? 2 : age > 21 * 3600e3 ? 1 : 0;
      const s0 = human || failN >= 2 || stale === 2 ? "bad" : last.r === "fail" || last.why === "pc_off" || stale === 1 ? "warn" : "ok";
      rows.push({ k: "auto", t: "자동 수집", sub: human ? `사람이 확인 · ${String(last.txt || "").slice(0, 40)}` : failN >= 2 ? `${failN}번 연속 못 받음` : stale ? "예약 작업이 안 돈 것 같음" : "", v: `${dd(String(last.t).slice(0, 10))} ${String(last.t).slice(11, 16)} ${WHY[last.why] || last.why}`, s: s0 });
    } else {
      const auto = (db.learnlog || []).filter((x) => x && /자동/.test(String(x.by || "")) && x.t).sort((a, b) => (a.t < b.t ? -1 : 1)).pop(), aDay = auto ? String(auto.t).slice(0, 10) : null;
      rows.push({ k: "auto", t: "자동 수집", sub: "", v: aDay ? `${dd(aDay)} ${String(auto.t).slice(11, 16)}` : "없음", s: !aDay ? "none" : gap(after ? TODAY : addDays(TODAY, -1), aDay) <= 0 ? "ok" : "warn" });
    }
    return Object.assign(rows, { score: R.score, line: R.line });
  }
  function renderHealth(M) {
    const rows = gwHealth(), nm = (k) => String((M.items.find((i) => i.key === k) || { name: k }).name).replace(/^냉동[_\s]*/, "").replace(/\(.*?\)/g, "").replace(/_.*$/, "").trim();
    const sold = []; for (let d = mondayOf(TODAY); d <= TODAY; d = addDays(d, 1)) Object.keys(db["soldout." + d] || {}).forEach((k) => sold.push(nm(k)));
    rows.push({ k: "86", t: nightNow() ? "내일 86 위험" : "오늘 86 위험", sub: "", v: `${risk86(M, todayInput()).length}개`, s: "info" });
    rows.push({ k: "sold", t: "이번 주 품절", sub: sold.length ? sold.slice(0, 4).join(", ") + (sold.length > 4 ? ` 외 ${sold.length - 4}` : "") : "", v: `${sold.length}번`, s: "info" });
    const bad = rows.filter((r) => r.s === "bad").length, warn = rows.filter((r) => r.s === "warn").length, sum = $("hlthSum");
    sum.textContent = bad ? `확인 필요 ${bad}` : warn ? `늦음 ${warn}` : "이상 없음"; sum.className = bad ? "bad" : warn ? "warn" : "ok";
    $("hlthTop").innerHTML = `<b class="${sum.className}">${rows.score}<small>점</small></b><span>${esc(rows.line)}</span>`;
    const rank = { bad: 0, warn: 1 }; rows.sort((a, b) => (rank[a.s] ?? 2) - (rank[b.s] ?? 2)); // 빨강·노랑을 위로 (나머지는 원래 순서)
    $("hlth").innerHTML = rows.map((r) => `<div class="cell kv hl"><span><i class="dot ${r.s}" aria-hidden="true"></i>${esc(r.t)}${r.sub ? `<small>${esc(r.sub)}</small>` : ""}${r.do && /bad|warn/.test(r.s) ? `<small class="hl-do">${esc(r.do)}</small>` : ""}</span><b class="${{ ok: "ok", bad: "bad", warn: "warn" }[r.s] || "mut"}">${esc(r.v)}</b></div>`).join("");
    renderGwLog(); gwMinGet();
  }
  // 상황판 아래: 매장 PC가 한 일(오늘·어제)과 지난 전송. 기록(gwRuns·gwPush)은 새 서버가 적음 → 없으면 칸을 숨김
  function renderGwLog() {
    const D = gwD(), now = Date.now(), el = $("gwLog"), line = (x, d) => `<span class="gl-t">${d ? `${GWC.md(d)} ` : ""}${esc(x.t)}</span><span class="gl-x${x.s === "bad" ? " bad" : x.s === "warn" ? " warn" : ""}">${esc(x.text)}</span>`;
    const day = (d) => GWC.diary(db.gwRuns, d, { n: 1 }).reverse(), a = day(TODAY), b = day(addDays(TODAY, -1)), h = GWC.appHist(D, now, 14), list = (xs) => xs.map((x) => `<div class="cell gl">${line(x)}</div>`).join("");
    const html = (a.length || b.length ? `<div class="sect"><span>매장 PC가 한 일</span><small>오늘</small></div><div class="group">${list(a) || '<div class="empty">오늘은 아직 없어요</div>'}${b.length ? `<details class="gl-more"><summary class="cell">어제 한 일 ${b.length}가지</summary>${list(b)}</details>` : ""}</div>` : "") +
      (h.length ? `<div class="sect"><span>지난 전송</span></div><div class="group">${h.map((x) => (x.why ? `<details class="gl-one"><summary class="cell gl">${line(x, x.d)}</summary><pre>${esc(x.why)}</pre></details>` : `<div class="cell gl">${line(x, x.d)}</div>`)).join("")}</div>` : "");
    if (el.__html !== html) { el.__html = html; el.innerHTML = html; }
  }
  // 매장 PC 확장의 최소 판(gw-ver.json, 이 화면과 같은 곳): 6시간에 한 번. 못 받으면 '옛 판' 표시만 안 함
  async function gwMinGet() {
    if (Date.now() - gwMinAt < 6 * 3600e3 || !(db.misAgent || {}).ver || !/^https?:/.test(location.protocol)) return; gwMinAt = Date.now();
    try { const j = await (await fetch("gw-ver.json?t=" + Date.now())).json(), v = String((j || {}).minVer || ""); if (/^\d+\.\d+\.\d+$/.test(v) && v !== gwMin) { gwMin = v; gwHm = null; renderMis(); if (!$("v-report").hidden) renderReport(); } } catch {}
  }
  /* 발주 정확도 계산 (화면과 쿠리 자료가 같이 씀): 주별 채점 묶음 · 정확도 · 적중/오차 · Forecast 합 · 오차 범위 큰 품목 */
  function repWeeks(M) { const byWeek = new Map(); M.scores.forEach((s) => { if (s.src === "ledger") return; const w = mondayOf(s.end); if (!byWeek.has(w)) byWeek.set(w, []); byWeek.get(w).push(s); }); return { byWeek, weeks: [...byWeek.keys()].sort() }; }
  const repAcc = (list, f) => { const e = list.filter((s) => s[f] != null).map((s) => Math.min(1, Math.abs(s[f] - s.actual) / s.actual)); return e.length ? 100 - (e.reduce((a, b) => a + b, 0) / e.length) * 100 : null; };
  const repHit = (l) => { const z = l.filter((x) => x.pF != null && isFinite(x.actual) && isFinite(x.e)); if (!z.length) return null; const hit = z.filter((x) => Math.abs(x.pF - x.actual) <= Math.max(x.u || 1, 0.1 * Math.abs(x.e))).length, ae = z.reduce((t, x) => t + Math.abs(x.pF - x.actual), 0), se = z.reduce((t, x) => t + Math.abs(x.e), 0); return { n: z.length, hit: hit / z.length * 100, wape: se ? ae / se * 100 : null }; };
  const repSales = (w) => { let f = 0, act = 0; for (let d = w; d <= addDays(w, 6); d = addDays(d, 1)) { const z = (db.forecast || {})[d] || {}; if (isFinite(num(z.fc)) && isFinite(num(z.act))) { f += num(z.fc); act += num(z.act); } } return { f, act }; };
  const repWide = (M) => M.items.filter((it) => !it.ledgerOnly).map((it) => { const c = calc(it, orderWindowFor(it, TODAY), 0, 0), u0 = c.useAvg ?? c.use; return c.none || !(u0 > 0) || !(c.sd > 0) ? null : { it, sd: c.sdB, use: u0, rel: c.sdB / u0, rk: c.sd / u0, sd0: c.sd, u: it.pk.stock || "" }; }) /* 12/21: 보이는 ±(sdB)로 줄 세움(예전 σ로 세우면 보이는 %가 내림차순이 아니었음). 거의 안 쓰는 품목(예상 사용 1단위 미만)은 뺌 */
    .filter((m) => m && m.use >= 1).sort((p, q) => q.rel - p.rel || q.sd - p.sd).slice(0, 10);
  function renderReport() {
    setTimeout(catSync, 0); // 데이터 요청 칸이 비었는지 다시 봄
    const M = model();
    renderXp(M); renderReq(M); renderHealth(M);
    // 한 주(월~일) 단위로 채점: 재고 입력 사이 사용량이 끝난 날의 주 (수불현황은 한 달 단위라 주 채점에서는 뺌)
    const { byWeek, weeks } = repWeeks(M);
    const monKo = (w) => `${isoWeek(w).w}주`, monEnd = (w) => addDays(w, 6);
    const sel = $("rSel");
    if (!weeks.length) {
      sel.innerHTML = "<option>채점 기록 없음</option>";
      $("rRange").textContent = ""; $("rAcc").innerHTML = "–"; $("rDelta").textContent = "";
      $("rTrend").innerHTML = ""; $("kSales").textContent = "–"; $("kItems").textContent = "0"; $("kLogs").innerHTML = `${(db.onhand || []).length}<small>건</small>`;
      $("rMethods").innerHTML = '<div class="empty"><b>아직 채점할 기록이 없어요</b>같은 품목의 재고를 다른 날 두 번 이상 입력하면 그 사이 실제 사용량으로 채점해요.</div>';
      $("rMiss").innerHTML = "";
      return;
    }
    if (!rWeek || !byWeek.has(rWeek)) rWeek = weeks[weeks.length - 1];
    sel.innerHTML = weeks.map((w) => `<option value="${w}"${w === rWeek ? " selected" : ""}>${isoWeek(w).w}주차 ${mmdd(w)} ~ ${mmdd(monEnd(w))}</option>`).join("");
    // 품목별 오차는 100%에서 자름 (한두 품목이 전체 점수를 0으로 만들지 않게)
    const acc = repAcc;
    const list = byWeek.get(rWeek), idx = weeks.indexOf(rWeek);
    const pl = idx > 0 ? byWeek.get(weeks[idx - 1]) : null;
    const a = acc(list, "pF"), prev = pl ? acc(pl, "pF") : null;
    $("rRange").textContent = `${mmdd(rWeek)} ~ ${mmdd(monEnd(rWeek))} · 재고 입력 기준`;
    $("rAcc").innerHTML = `${Math.round(a)}<small>%</small>`;
    const dd = prev != null ? Math.round(a - prev) : null;
    $("rDelta").className = "delta " + (dd >= 0 ? "good" : "bad");
    $("rDelta").textContent = dd == null ? "" : `지난주 대비 ${dd >= 0 ? "▲" : "▼"} ${Math.abs(dd)}%p`;
    // 추이
    // 추이: 이번 주부터 과거 12주 칸을 고정으로, 채점한 주만 점 (점선으로 이음)
    const cur = mondayOf(TODAY), last = rWeek > cur ? rWeek : cur;
    const slots = Array.from({ length: 12 }, (_, i) => addDays(last, -7 * (11 - i)));
    const pts = slots.map((w, i) => ({ w, i, a: byWeek.has(w) ? acc(byWeek.get(w), "pF") : null })).filter((p) => p.a != null);
    const W = 330, H = 120, L = 26, R = 10, T = 16, B = 22, lo = Math.min(50, ...pts.map((p) => Math.floor(p.a / 10) * 10)), hi = 100;
    const x = (i) => L + (W - L - R) * i / 11, y = (v) => T + (H - T - B) * (hi - v) / (hi - lo);
    let g = "";
    for (let v = lo; v <= hi; v += (hi - lo) / 2) g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${L - 6}" y="${y(v) + 3}" text-anchor="end">${Math.round(v)}</text>`;
    const rI = slots.indexOf(rWeek); slots.forEach((w, i) => { if ((i % 2 === 11 % 2 && Math.abs(i - rI) !== 1) || w === rWeek) g += `<text class="wk${w === rWeek ? " on" : ""}" x="${x(i)}" y="${H - 6}">${isoWeek(w).w}주</text>`; }); // 주차는 한 칸 건너 (고른 주는 항상, 바로 옆 주는 글자가 붙어서 뺌)
    if (pts.length > 1) g += `<polyline class="ln" points="${pts.map((p) => `${x(p.i)},${y(p.a)}`).join(" ")}"/>`;
    pts.forEach((p) => {
      const on = p.w === rWeek, i = p.i;
      g += `<circle class="dot${on ? " on" : ""}" cx="${x(i)}" cy="${y(p.a)}" r="${on ? 5 : 4}"/>`;
      if (on) g += `<text class="val" x="${x(i)}" y="${y(p.a) - 10}">${Math.round(p.a)}%</text>`;
      g += `<rect class="hit" x="${x(i) - 12}" y="${T - 8}" width="24" height="${H - T - B + 16}" data-w="${p.w}"><title>${monKo(p.w)} ${Math.round(p.a)}%</title></rect>`;
    });
    $("rTrend").innerHTML = g;
    // Gross Sales 예측
    const { f, act } = repSales(rWeek);
    $("kSales").innerHTML = act ? `${Math.round(100 - Math.abs(act - f) / act * 100)}<small>%</small>` : "–";
    $("kItems").innerHTML = `${new Set(list.map((s) => s.key)).size}<small>개</small>`;
    $("kLogs").innerHTML = `${(db.onhand || []).filter((l) => l.t.slice(0, 10) >= rWeek && l.t.slice(0, 10) <= monEnd(rWeek)).length}<small>건</small>`;
    const ms = [["C 최종", "A·B 결합", acc(list, "pF")], ["A 수불현황", "월 사용량 기준", acc(list, "pA")], ["B 메뉴별 매출현황", "메뉴 판매 × 레시피", acc(list, "pB")]].filter((m) => m[2] != null).map(([n, s, v]) => [n, s, +v.toFixed(1)]);
    // 정확도 막대: 0%부터, 길수록 정확. 가장 긴 방식을 강조
    const bestV = Math.max(...ms.map((m) => m[2]));
    // 적중률·WAPE (11/6): 작은 품목의 ±1개 차이가 30~50% 오차로 잡혀 평균 상대오차는 60%대가 천장 → 적중(|예상−실제| ≤ max(1단위, 10%))과 양 기준 오차(WAPE = Σ|예상−실제| ÷ Σ실제)를 같이 보여 줌
    //  예상 재고 기준 (2팀 G 백테스트와 같은 정의): 예상 재고(시작 재고 + 입고 − 예상 사용) vs 실제 끝 재고 → 오차는 |예상 사용 − 실제 사용|과 같음. 허용 = max(1단위(박스째 세면 1박스), 끝 재고의 10%), WAPE = Σ|오차| ÷ Σ끝 재고
    const hitOf = repHit;
    const hw = hitOf(list), hwPrev = pl ? hitOf(pl) : null;
    const hwRow = hw ? `<div class="cell mrow hw"><span class="nm">예상 재고 적중 · 오차<small>${hw.n}번 비교${hwPrev ? ` · <span class="nw">지난주 ${Math.round(hwPrev.hit)}%${hwPrev.wape != null ? ` / ${Math.round(hwPrev.wape)}%` : ""}</span>` : ""}</small></span><span class="pc">${Math.round(hw.hit)}%${hw.wape != null ? ` / ${Math.round(hw.wape)}%` : ""}</span></div>` : "";
    $("rMethods").innerHTML = hwRow + ms.map(([n, s, v]) => `<div class="cell mrow${v === bestV ? " best" : ""}"><span class="nm">${n}</span><span class="mbar"><i style="width:${Math.min(100, v)}%"></i></span><span class="pc">${v.toFixed(1)}%</span></div>`).join("");
    // 오차 범위 큰 품목 10개: 발주 카드의 ± 범위(예상 사용량의 몇 %)가 큰 순서. 범위 = 사용량 계산 오차 + Forecast 오차
    const fmtQ = (v, u) => (/^(g|ml|cc)$/i.test(u) ? String(Math.max(1, Math.round(v))) : (Math.round(v * 10) / 10).toFixed(1));
    const wide = repWide(M);
    // 옵션 비율: 메뉴별 매출에 안 나오는 선택(안맵게 등)을 달마다 수불현황으로 구한 값. 앞으로 계산에 쓰는 값 = 최근 달 평균
    const sh = (M.shares || []).filter((x) => x.byMonth.length);
    $("rSharesH").hidden = $("rShares").hidden = true; // 옵션 비율은 계산에만 쓰고 리포트에는 안 보임 (KM 요청)
    $("rShares").innerHTML = sh.map((x) => `<div class="cell miss"><span class="nm">${esc(x.label)}<small>${x.byMonth.filter((b) => b.m >= "2026-09").map((b) => `${+b.m.slice(5)}월 ${Math.round(b.v * 100)}%`).join(" · ")}</small></span><span class="pc">${Math.round(x.now * 100)}%</span></div>`).join("");
    $("rMiss").innerHTML = wide.map((m) => `<div class="cell miss"><span class="nm">${esc(m.it.name)}<small>±${fmtQ(Math.max(0.1, m.sd), m.u)}${esc(m.u)} · 예상 사용 ${fmtQ(m.use, m.u)}${esc(m.u)}</small></span><span class="pc">±${Math.round(m.rel * 100)}%</span></div>`).join("");
  }
  $("rSel").addEventListener("change", () => { rWeek = $("rSel").value; renderReport(); });
  $("rPrev").onclick = () => { const o = [...$("rSel").options].map((x) => x.value); const i = o.indexOf(rWeek); if (i > 0) { rWeek = o[i - 1]; renderReport(); } };
  $("rNext").onclick = () => { const o = [...$("rSel").options].map((x) => x.value); const i = o.indexOf(rWeek); if (i >= 0 && i < o.length - 1) { rWeek = o[i + 1]; renderReport(); } };
  $("rTrend").addEventListener("click", (e) => { const r = e.target.closest(".hit"); if (r) { rWeek = r.dataset.w; renderReport(); } });

  // ---------- 시작 ----------
  if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  renderMain();
  pull().then(() => { invalidate(); renderMain(); learnTrack(); statusNow(); setTimeout(gwMinGet, 4000); try { if (sessionStorage.getItem("gw-day")) { sessionStorage.removeItem("gw-day"); toast("날짜가 바뀌어 새로 열었어요 · 오늘 발주를 확인하고 보내 주세요", 6000); } } catch {} });
  document.addEventListener("visibilitychange", () => { if (document.hidden && !$("v-forecast").hidden) fcSave(); });
  // 지금 보이는 화면을 새 데이터로 다시 그림 (입력 중인 칸이 있으면 그 화면은 건드리지 않음)
  function refreshVisible(soft) {
    // soft(10초 확인): 바뀐 키가 모두 가벼운 것(재고·발주 입력, 재고 기록, 학습 기록·PC 신호 등)이면 계산 전체를 다시 하지 않고 그 키만 반영
    const LIGHT = /^(input\.|onhand$|soldout\.|prepOnhand\.|prepLog$|inv\.|lineCheckCfg$|invCfg$|invPush(Res)?$|invPh\.|misKnown$|gwAuto(Cfg)?$|learnlog$|learnsnap$|misAgent$|misPush$|salesPush$|collectLog$|misWarm$|boardMemo$|boardChat$|orderKBInfo$)/;
    if (soft === true && Array.isArray(pullKeys) && pullKeys.every((k) => LIGHT.test(k))) { if (pullKeys.some((k) => /^(input\.|onhand$|prepOnhand\.|prepLog$)/.test(k))) { imDrop(true); markDirty(true); } pullKeys.forEach((k) => light(k)); } else invalidate();
    pullKeys = null;
    const typing = (id) => { const a = document.activeElement; return a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && $(id).contains(a); };
    if (!$("v-main").hidden && !typing("v-main")) renderMain();
    else if (!$("v-main").hidden) renderMis();
    if (!$("v-forecast").hidden) renderSales();
    if (!$("v-forecast").hidden && !typing("v-forecast")) renderForecast();
    if (!$("v-report").hidden) renderReport();
    if (!$("v-files").hidden && !typing("v-files")) renderFiles();
    if (!$("v-alerts").hidden && !typing("v-alerts")) renderAlerts();
    if (!$("v-set").hidden && !typing("v-set")) renderSet();
    if (!$("v-inv").hidden && !typing("v-inv")) { const y = window.scrollY; renderInv(); window.scrollTo(0, y); } // 11/30 KM "동시입력 가능?": 다른 휴대폰이 넣은 인벤토리 값도 10초 안에 (입력 중이면 기다림)
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) pull().then(() => { refreshVisible(); statusNow(); }); });
  // 다른 기기에서 넣은 재고·Forecast도 10~30초 안에 반영 (리포트의 오차 범위 큰 품목 등)
  // 시트 변경 확인: 10초마다 버전만 묻고(가벼움) 바뀌었을 때만 전체를 받음. 옛 Apps Script(버전 없음)면 30초마다 전체
  //  12/31: 세 번에 한 번(30초)은 버전 대신 상태를 물음(답에 버전도 있음) → 전체를 받지 않아도 매장 PC 신호·다른 폰의 전송 결과·잠금 단계가 보임
  let polling = false, lastFull = 0, noVer = false, verN = 0;
  setInterval(async () => {
    if (document.hidden || polling || !API) return;
    if (fullSt && Date.now() < misFastUntil) return; // 12/5: 전송·불러오기 중엔 아래 1초 확인이 결과까지 봄 (전체를 10초마다 받지 않음)
    polling = true;
    try {
      let need = Date.now() - lastFull > 30000 || Date.now() < misFastUntil;
      if (!noVer) try {
        const st = !noStatus && ++verN % 3 === 0, j = st ? await statusGet(true) : await (await fetch(API + "?api=1&ver=1&t=" + Date.now())).json();
        if (j && j.ver) { need = j.ver !== lastVer; if (st) statusPut(j); } else if (!st) noVer = true;
      } catch {}
      if (need) { lastFull = Date.now(); if (await pull(true)) refreshVisible(true); }
    } finally { polling = false; }
  }, 10000);
  // GW 전송·Gross 불러오기를 누른 뒤 3분 동안은 1초마다(앞 확인이 끝나면 바로) 전송 상태만 가볍게 확인 → 바뀌었을 때만 전체를 받음. 결과가 나오면 바로 멈춤
  //  옛 Apps Script(status 모름)면 3초마다 전체
  //  12/5 서버(BUILD 2026-12-05)는 status에 결과 글·단계 글·PC 단계까지 줌(full) → 시트 전체(2.3MB)를 받지 않고 바로 그림. 끝났을 때만 전체를 한 번(MIS 값 옮김·매출이 계산에 들어가게)
  //  12/11 KM "발주 전송속도 엄청나게": 서버(BUILD 2026-12-11)는 상태가 바뀔 때까지 기다렸다 답함(wait·sig) → 1초마다 묻지 않고 한 번 걸어 두면 PC가 적는 즉시 옴. 옛 서버면 예전처럼 1초마다
  let fastSig = "", noStatus = false, fullSt = false, lpSig = "";
  const fin = (x) => !!x && /done|error/.test(x.status || "");
  async function statusGet(once) { // once: 바뀔 때까지 기다리지 않고 지금 상태만
    const lp = once ? "" : lpSig, ac = typeof AbortController === "function" ? new AbortController() : null, t = ac ? setTimeout(() => ac.abort(), lp ? 32000 : 15000) : 0; /* 답이 영영 안 오면 끊음 (이 확인이 끝나야 다음 확인·전체 받기가 돎) */
    try { return await (await fetch(withKey(API + "?api=1&status=1&w=app" + (lp ? "&wait=20&sig=" + encodeURIComponent(lp) : "") + "&t=" + Date.now()), ac ? { signal: ac.signal } : {})).json(); } /* w=app: 묻는 쪽 표시 (서버가 매장 PC와 가림) */
    finally { clearTimeout(t); }
  }
  // 상태 답을 화면에 (12/31: 결과 자세히·최종 대조까지 전체를 받기 전에 보이게) → 전체를 한 번 받아야 하면 true (방금 끝남: MIS 값 옮김·매출이 계산에 들어가게)
  const ST_KEYS = "status startAt doneAt by text prog progAt saved total adopt tm code sv res mode fin ext unsure".split(" ");
  function statusPut(j) {
    const st = (j && j.status) || {}, mp = st.misPush || {}, sp = st.salesPush || {}, lock = srv.lock; if (j && j.lock) srv.lock = String(j.lock); if (j && +j.pcAt > srv.pcAt) srv.pcAt = +j.pcAt;
    if (srv.lock !== lock && !$("v-set").hidden) renderSet();
    // 방금 누른 요청(이 폰에 먼저 적힘)이 시트에 닿기 전 옛 요청이 오면 덮지 않음 (id = 누른 시각). hold: 아직 적는 중이라 못 본 것으로 치고 다시 물음
    const hold = misPutting && mp.id !== misPutting.id, sig = JSON.stringify([mp, sp, st.misAgent]); if (!st.full) return false; if (sig === fastSig) return false;
    fastSig = hold ? "" : sig; fullSt = true; const was = [db.misPush, db.salesPush];
    if (mp.id != null && !hold && !(db.misPush && +db.misPush.id > +mp.id)) {
      const v = db.misPush && db.misPush.id === mp.id ? { ...db.misPush, ...mp } : { ...mp }; if (srv.lock) ST_KEYS.forEach((k) => { if (!(k in mp)) delete v[k]; }); /* 새 서버는 있는 칸을 다 줌 → 답에 없는 칸은 지난 값 */
      db.misPush = v; if (!pend.set.misPush && !inflight.misPush) syncBase.misPush = clone(v); // 취소처럼 바뀐 칸만 보낼 때 견줄 바탕도 지금 전송으로
    }
    if (sp.id != null && !(db.salesPush && +db.salesPush.id > +sp.id)) db.salesPush = db.salesPush && db.salesPush.id === sp.id ? { ...db.salesPush, ...sp } : sp;
    if (st.misAgent && st.misAgent.at) db.misAgent = { ...(db.misAgent || {}), ...st.misAgent };
    renderMis(); if (!$("v-forecast").hidden) renderSales();
    return (fin(mp) && !(fin(was[0]) && was[0].doneAt === mp.doneAt)) || (fin(sp) && !(fin(was[1]) && was[1].doneAt === sp.doneAt));
  }
  // 앱을 켰을 때·다시 열었을 때 상태 한 번. 전송이 도는 중이면(15분 안) 누른 폰처럼 이어서 봄
  async function statusNow() {
    if (!API || noStatus) return; let need = false;
    try { const j = await statusGet(true); if (j && j.status) need = statusPut(j); } catch {}
    const p = db.misPush; if (p && p.date === TODAY && /pending|running|cancel/.test(p.status) && Date.now() - p.at < 15 * 60e3) misFastUntil = Math.max(misFastUntil, Date.now() + 8 * 60e3);
    if (need && (await pull(true))) refreshVisible(true);
  }
  setInterval(async () => {
    if (Date.now() > misFastUntil || document.hidden || polling || !API) return;
    if (noStatus && Date.now() - lastFull < 3000) return;
    polling = true;
    try {
      let need = true;
      if (!noStatus) try {
        const j = await statusGet();
        lpSig = j && j.status && j.status.full && j.sig && String(j.build || "") >= "2026-12-11" ? String(j.sig) : "";
        if (j && j.status && j.status.full) {
          need = statusPut(j); if (!fastSig) lpSig = "";
        } else if (j && j.status) { const mp = j.status.misPush || {}, sig = JSON.stringify([mp, j.status.salesPush, /pending|running|cancel/.test(mp.status || "") ? j.ver : 0]); need = sig !== fastSig; fastSig = sig; } else noStatus = true; /* 11/17: GW 전송 중엔 시트 버전(ver)도 봄 → PC가 적는 단계 글(misPush.prog)이 2초 안에 보이게 */
      } catch { lpSig = ""; }
      if (need) { lastFull = Date.now(); if (await pull(true)) refreshVisible(true); }
      const busy = (x) => x && /pending|running|cancel/.test(x.status);
      if (!busy(db.misPush) && !busy(db.salesPush)) misFastUntil = 0;
    } finally { polling = false; }
  }, 1000);
  // 앱 상태를 한 번에 (11/16 "상태 머신 헌터", 에이전트·시험용): 화면 글자를 긁지 않고 상태 낱말로 읽음. 낱말 뜻은 order-src/STATES.md
  function appState() {
    const ag = db.misAgent || {}, rk = preMode ? [] : risk86(model(), todayInput()), hl = gwHealth();
    return {
      today: TODAY, hour: Math.round(nowH() * 100) / 100, day: dayPhase(),
      view: Object.keys(views).find((k) => !$(views[k]).hidden) || "main", tab: $("pPrep").hidden ? "order" : "prep",
      pc: { alive: pcAlive(), agoMin: ag.at ? Math.round((Date.now() - ag.at) / 6e4) : null, ver: ag.ver || null, auto: !!ag.auto },
      order: misState().st, sales: { gross: salesState("gross").st, menu: salesState("menu").st },
      sync: { api: !!API, online, pulled, unsent: Object.keys(pend.set).length + Object.values(pend.add).reduce((t, x) => t + x.length, 0), sending: Object.keys(inflight).length },
      list: { pre: preMode, sort: sortSel, loc: locSel, vendor: cat, q: $("q").value.trim() },
      risk: { n: rk.length, modes: [...new Set(rk.map((x) => x.mode))] },
      health: { bad: hl.filter((x) => x.s === "bad").map((x) => x.k), warn: hl.filter((x) => x.s === "warn").map((x) => x.k) },
    };
  }
  window.__orderCalc = { phMerge: (a, b) => { const M = model(), k = [...phTargets(M).keys()]; return phMerge(phParse(a, k), phParse(b, k), M); }, phParse: (t) => phParse(t, [...phTargets(model()).keys()]), phList: () => [...phTargets(model())].map(([k, t]) => [k, t.t]), phConv: (r) => { const c = phConv(model(), r); return { ...c, m: [...c.m] }; }, qtyChk: (k, o, rec) => { const it = model().items.find((i) => i.key === k); return it ? qtyChk(it, { ...(todayInput()[k] || {}), o: String(o) }, rec ?? null) : null; }, ordHist, chatCtx, chatApp, chatData, chatFind: (q) => { const F = chatFind(q, model()); return { items: F.items.map((i) => i.key), recs: F.recs.map((x) => `${x.kind}:${x.ko || x.r.short || x.r.name}`) }; }, bomData, brainData, menuW, lostRecipes, parseRecipePdf, plainEst: (k, d) => { const it = model().items.find((i) => i.key === k); return it ? plainEst(it, d || TODAY) : null; }, invRows: () => invTotals(model()).rows.map((r) => ({ key: r.key, code: r.code, name: r.name, unit: r.unit, mis: r.mis ? r.mis.unit : null, b: r.b, f: r.fx ? r.fx.f : null, soft: !!(r.fx && r.fx.soft), how: r.fx ? r.fx.how : null, misOnly: !!r.misOnly, g: r.g, pkEa: r.it ? r.it.pk.ea : null, pkG: r.it ? r.it.pk.g : null })), invPreps: () => invPreps(model()).map((x) => ({ name: x.name, pdf: x.pdf ? x.pdf.name : null, unit: x.def, opts: x.opts.map((o) => o.u + (o.g ? "=" + Math.round(o.g) + "g" : "")) })), appState, misState, salesState, cellState, dayPhase, pcAlive, wipOf, availOf, model, orderWindow, orderWindowFor, estStock, estAt, meatOn, incomingOf, ordToStock, calc, dataForecast, dataBase, fcAdj, dayGross, evUplift, recvUnknown, prepPlan: () => prepPlan(model()), batchAdj, db: () => db, TODAY, fcBias, fcErr, fcVar, weeklyOf, weeklyState, weeklyLow, jumpOf, riskOf, risk1, nightNow, OPEN_H, CLOSE_H, gwHealth, catOf };
})();
