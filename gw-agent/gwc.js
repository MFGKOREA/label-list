// GW 공통 규칙 (자동으로 넣음). 고칠 때는 order-src/gw/core/*.js 를 고치고 python3 tools/gw_core.py
/* <GW_CORE 00 10 20 75> 자동으로 넣은 글: order-src/gw/core 를 고치고 python3 tools/gw_core.py (직접 고치지 말 것) */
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
function extAns(v) {
  const no = (why, say) => ({ ok: false, why: why, say: say });
  if (!isObj(v)) return no("html", "시트가 알 수 없는 답을 줌");
  if (v.auth) return no("key", "가게 키가 맞지 않아요");
  if (v.lock === true) return no("lock", "이 PC가 아직 등록되지 않음");
  const d = isObj(v.status) ? v.status : v.ok && isObj(v.data) ? v.data : null;
  if (v.ok === false || !d) return no("err", "시트가 잠깐 답을 못 줌");
  return { ok: true, d: d, sig: str(v.sig), lock: str(v.lock), build: str(v.build) };
}
function extPlan(j) {
  const o = isObj(j) ? j : {}, raw = Array.isArray(j) ? j : arr(o.list || o.plan || o.items || o.jobs), cfg = isObj(o.cfg) ? { ...o.cfg } : {};
  raw.forEach((x) => { if (isObj(x) && x.kind === "cfg" && x.off !== 1 && isObj(x.cfg)) Object.assign(cfg, x.cfg); });
  return { ok: Array.isArray(j) || raw.length > 0 || isObj(o.cfg), list: raw.filter((x) => isObj(x) && x.kind !== "cfg"), cfg: cfg };
}
const EXT_LIM = {
  orderMin: ["order", 60e3, 3, 15], orderRunMin: ["orderRun", 60e3, 6, 20], salesMin: ["sales", 60e3, 6, 30],
  gwSec: ["gw", 1e3, 30, 240], openSec: ["open", 1e3, 8, 60], misSec: ["mis", 1e3, 40, 300], startSec: ["start", 1e3, 30, 180],
  pollSec: ["poll", 1e3, 2, 30], waitSec: ["wait", 1, 0, 25], orderAgeMin: ["orderAge", 60e3, 5, 60],
  loginMax: ["loginMax", 1, 1, 2], loginMin: ["loginWin", 60e3, 30, 240], loginDay: ["loginDay", 1, 1, 6],
  hrAtMin: ["hrAt", 1, 0, 59], hrGapMin: ["hrGap", 60e3, 30, 720], hrDay: ["hrDay", 1, 0, 24], perDay: ["perDay", 1, 0, 24], autoDay: ["autoMax", 1, 0, 8],
};
const EXT_BAND = { quietOrder: [750, 885], quietClose: [1255, 1300], busy: [480, 1320], hr: [540, 1350] };
const extBand = (s) => { const m = /^\s*(\d{1,2}):(\d{2})\s*[-~]\s*(\d{1,2}):(\d{2})\s*$/.exec(str(s)); if (!m) return null; const a = +m[1] * 60 + +m[2], b = +m[3] * 60 + +m[4]; return +m[2] < 60 && +m[4] < 60 && a < b && b <= 1440 ? [a, b] : null; };
function extLimits(base, l) {
  const o = isObj(l) ? l : {}, v = { ...EXT_BAND, ...(base || {}) }, bad = [];
  Object.keys(o).forEach((k) => {
    if (EXT_BAND[k]) { const b = extBand(o[k]); if (b) v[k] = b; else bad.push(k); return; }
    const r = EXT_LIM[k], n = +o[k]; if (!r) return;
    if (o[k] === "" || o[k] == null || typeof o[k] === "boolean" || !isFinite(n) || n < r[2] || n > r[3]) bad.push(k); else v[r[0]] = n * r[1];
  });
  /* 발주 시간대는 줄일 수 없음 (늘리기만): 계획표를 잘못 적어도 발주 시간에 수집 창이 안 뜨게 */
  v.quietOrder = [Math.min(v.quietOrder[0], EXT_BAND.quietOrder[0]), Math.max(v.quietOrder[1], EXT_BAND.quietOrder[1])];
  return { v: v, bad: bad };
}
const extIn = (hm, band) => hm >= band[0] && hm <= band[1];
const extOrder = (p, now, age, local) => isObj(p) && p.status === "pending" && (p.date === kst(now).day || (!!local && p.date === local)) && now - (+p.at || 0) < (age || 30 * 60e3);
function extYield(job, d, waiting) {
  if (!waiting || !isObj(job) || job.kind === "order") return "";
  const s = (d && d.salesPush) || {};
  if (job.kind !== "sales" || "s" + s.id !== job.id || !/^(pending|running)$/.test(str(s.status))) return "close";
  return s.src === "pc" ? "again" : "back";
}
function extLogin(tries, kind, now, bad, lim) {
  const L = lim || {}, max = Math.max(1, Math.min(2, L.loginMax || 2)), win = Math.max(30 * 60e3, L.loginWin || 0), order = kind === "order", cap = order ? max : Math.max(1, max - 1);
  const all = arr(tries).map((x) => (isObj(x) ? x : { t: +x, k: "" })).filter((x) => x.t > now - DAY && x.t <= now + 60e3).sort((a, b) => a.t - b.t), near = all.filter((x) => now - x.t < win), n = near.length;
  const left = n >= cap ? Math.max(1, Math.ceil((win - (now - near[n - cap].t)) / 60e3)) : 0, tail = `${left}분 쉬고 다시 (아이디·비밀번호 확인 · 계정 잠김 방지)`;
  if (order) return n >= cap ? { ok: false, code: "gwlock", n: n, left: left, why: `GW 로그인 ${n}번 실패 · ${tail}` } : { ok: true, n: n, left: 0 };
  if (bad) return { ok: false, code: "gwbad", n: n, left: 0, why: "GW 비밀번호가 맞지 않아 새로 저장할 때까지 스스로 로그인하지 않음" };
  if (n >= cap) return { ok: false, code: "gwlock", n: n, left: left, why: `GW 로그인 ${n}번 실패 · ${n < max ? "남은 1번은 발주 전송 몫으로 남겨 둠 · " : ""}${tail}` };
  if (all.length >= (L.loginDay || 4)) return { ok: false, code: "gwlock", n: n, left: 0, why: `GW 로그인이 하루 사이 ${all.length}번 안 돼서 수집은 쉬는 중 (아이디·비밀번호 확인 · 계정 잠김 방지)` };
  return { ok: true, n: n, left: 0 };
}
function extPage(text) {
  const t = str(text).replace(/\s+/g, " ");
  if (/잠겼|잠김|잠금 ?(상태|처리|됨|되)|사용이 (정지|중지|제한)|\d+ ?회 (이상|연속|초과).{0,14}(틀|잘못|실패|오류|불일치)/.test(t)) return "gwstop";
  if (/(이미|다른 ?(곳|pc|컴퓨터|장소|기기|브라우저|사용자)|중복).{0,24}(로그인|접속)/i.test(t)) return "gwdup";
  if (/(아이디|사번|비밀번호|패스워드|암호|계정|password|id\b).{0,30}(일치하지|맞지 않|틀렸|틀립|잘못|올바르|다릅니다|확인(해| ?하)|존재하지|등록되지|incorrect|invalid|wrong)|(incorrect|invalid|wrong).{0,20}(id|password)|(없는|등록되지 않은) (아이디|사용자|계정)|로그인.{0,8}(에 실패|실패|할 수 없)/i.test(t)) return "gwbad";
  if (/(비밀번호|패스워드|암호).{0,24}(변경|만료|바꾸|바꿔|유효 ?기간|경과)/.test(t)) return "gwchg";
  if (/점검|서비스.{0,8}(중단|중지)|공사 ?중/.test(t)) return "gwfix";
  return "";
}
const EXT_SAY = { gwbad: "GW 아이디·비밀번호가 맞지 않음", gwchg: "GW가 비밀번호를 바꾸라고 함", gwdup: "다른 곳에서 GW에 로그인돼 있음", gwfix: "GW가 점검 중", gwstop: "GW 계정이 잠김" };
function extPoll(x, lim) {
  const L = lim || {}, poll = L.poll || 3e3, wait = x.sig ? (L.wait == null ? 20 : L.wait) : 0;
  if (x.fail > 0) return { wait: 0, gap: Math.min(x.busy || x.job ? 10e3 : 30e3, poll * Math.pow(2, Math.min(4, x.fail - 1))) };
  if (x.job && !x.idle) return x.stage === "run" || x.stage === "start" ? { wait: Math.min(wait, 8), gap: 1e3 } : { wait: 0, gap: 1e3 }; /* 창이 도는 동안은 1초마다 화면을 살펴야 해서 짧게 */
  if (!x.busy && !x.job) return { wait: 0, gap: 30e3 };
  return { wait: wait, gap: wait ? 250 : poll };
}
function extUpd(x) {
  const no = (why) => ({ go: false, why: why }), hm = kst(x.now).hm, L = x.lim || EXT_BAND, d = x.d || {}, p = d.misPush || {}, s = d.salesPush || {};
  if (!x.disk || x.disk === x.run) return no("");
  if (!x.whole) return no("새 판 파일이 아직 다 안 놓임");
  if (x.job || x.hr) return no("일하는 중이라 끝난 뒤에");
  if (extIn(hm, L.quietOrder) || extIn(hm, L.quietClose)) return no("발주·마감 시간대라 지난 뒤에");
  if (/^(pending|running|cancel)$/.test(str(p.status)) && x.now - (+p.at || 0) < 40 * 60e3) return no("발주 전송이 끝난 뒤에");
  if (/^(pending|running)$/.test(str(s.status)) && x.now - (+s.startAt || +s.at || 0) < 30 * 60e3) return no("자료를 다 읽은 뒤에");
  return { go: true, why: "" };
}
function extHr(v) {
  const o = isObj(v) ? v : {}, n = o.n == null ? arr(o.rows).length : +o.n || 0, q = o.reqN == null ? arr(o.pendingRequests).length : +o.reqN || 0;
  return { at: +o.at || 0, date: str(o.date), store: str(o.store).slice(0, 30), ver: str(o.ver), n: n, reqN: q, warn: o.warn ? str(o.warn).slice(0, 40) : null, err: null, skip: null, rows: null, pendingRequests: null };
}
return { DAY, KST, isObj, arr, str, pad2, UNIT, num, n0, utc, isDay, addDay, diffDay, dow, DOW, days, md, mdw, day, DAY_S, dayNo, kst, hhmm, toMin, minT, atK, hash, nums, quant, med, mad, comma, man, pct, dur, josa, tidy, mask, CODES, RULES, DOWN, HUMAN, code, codeOf, advice, retryIn, DEADLINE, reqText, req, reqBad, cell, knownNext, zeroOf, ranges, check, LIVE, guardPush, DLG_OK, DLG_BAD, DLG_NOTE, dlg, leftMin, match, matchSay, pushSay, extAns, extPlan, EXT_LIM, EXT_BAND, extBand, extLimits, extIn, extOrder, extYield, extLogin, extPage, EXT_SAY, extPoll, extUpd, extHr };
})();
/* </GW_CORE> */
