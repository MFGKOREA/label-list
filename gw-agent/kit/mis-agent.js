// MIS 자동 대기: PC의 MIS [주문등록] 화면에서 북마크로 한 번 켜 두면, 폰 발주앱의 [MIS로 보내기]를 기다렸다가 자동으로 넣고 저장
//  1) 20초마다 시트의 전송 상태만 가볍게 확인(?api=1&status=1 — 품목·수량은 안 받음) → misPush(오늘 날짜·pending)가 있으면 맡아서 mis.js의 입력·저장을 확인창 없이 실행 (이때만 필요한 칸을 받음)
//  2) 결과(완료/확인 필요)를 misPush에 적어 폰에서 보이게, 2분마다 misAgent에 "살아 있음" 기록
//  3) MIS 로그인이 풀리지 않게 10분마다 MIS 화면을 가볍게 다시 불러옴 (읽기만)
//  이 탭을 닫거나 새로고침하면 꺼짐 → 북마크를 다시 누르면 됨
//  크롬 확장(gw-agent)이 켤 때는 ?quiet=1 → 알림창 없이, 주문등록 화면이 2분 넘게 안 보이면 새로고침(로그인 풀림 → 확장이 다시 로그인)
//  12/31 2.0: 폰이 보낸 목록(req)까지 든 전송을 mis.js 에 그대로 넘김 · 시트가 답을 못 한 것과 '요청 없음'을 가름 · 넣는 중에 창이 닫히면 그 순간 어디까지 했는지 적음
//   · 넣기를 시작한 전송은 화면이 새로 떠도 다시 넣지 않음 · 받은 mis.js 를 판 목록(gw-rel.json)의 지문과 견줌 · 모든 쓰기에 이 PC의 표를 싣고 등록을 신청함
(() => {
  var GWV = "2.0.3";
  /* <GW_CORE 00 10 20 72> 자동으로 넣은 글: order-src/gw/core 를 고치고 python3 tools/gw_core.py (직접 고치지 말 것) */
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
function sheetAns(j) {
  if (!isObj(j)) return "err"; if (j.auth) return "auth"; if (j.lock === true) return "lock";
  if (j.ok === false) return /알 수 없는 요청/.test(str(j.error)) ? "old" : "err"; return "";
}
const noAt = (v) => { if (!isObj(v)) return v; const o = {}; Object.keys(v).forEach((k) => { if (k !== "_at") o[k] = noAt(v[k]); }); return o; };
function reqOf(p) {
  const x = isObj(p) ? p : {}, r = isObj(x.req) ? noAt(x.req) : null, own = !!r && r.id != null, a = isObj(x._at) ? x._at : {}, mode = str(x.mode);
  const old = !r ? "" : own ? (+r.id === +x.id ? "" : "앞 전송의 목록이 남아 있음") : x.n != null && r.n != null && +x.n !== +r.n ? "품목 수가 목록과 다름" : "";
  if (old) return { req: null, mode: "", old: old };
  return { req: r, mode: mode && (!r || (!own && a.id != null && !(a.mode >= a.id))) ? "?" : mode, old: "" };
}
const itemCode = (m, day_) => (m && m.swap && m.swap.code && m.swap.at && day_ >= m.swap.at ? str(m.swap.code) : str(m && m.code));
const itemAlts = (m, day_) => [...new Set([str(m.code)].concat(arr(m.old).map(str), m.swap && m.swap.code ? [str(m.swap.code)] : []))].filter((c) => c && c !== itemCode(m, day_));
function pushList(o) {
  const inp = isObj(o.inp) ? o.inp : {}, at = isObj(inp._at) ? inp._at : {}, rq = o.req || null, D = o.day, one = {}, by = {}, row = {}, cur = {}, who = {}, raw = {}, nocode = [], late = [], lateBy = {}, led = {}, hand = {}, K0 = isObj(o.known) && o.known.date === D ? o.known : {}; let n = 0;
  arr(o.master).forEach((m) => { if (isObj(m) && m.name) one[m.name] = m; }); /* 같은 이름이면 뒤의 것 (앱과 같음) */
  Object.keys(one).forEach((k) => itemAlts(one[k], D).forEach((c) => { row[c] = one[k]; })); Object.keys(one).forEach((k) => { const c = itemCode(one[k], D); if (c) by[c] = row[c] = one[k]; });
  Object.keys(inp).forEach((k) => {
    if (k === "_at" || !isObj(inp[k])) return; const t = str(inp[k].o).trim(), q = num(t), c = one[k] ? itemCode(one[k], D) : "", a = inp[k]._at;
    if (c && inp[k].mis && isObj(a) && a.mis != null && a.mis === a.o) led[c] = (led[c] || 0) + n0(t); else if (c && t) hand[c] = 1;
    if (!t || (q.ok && !q.v)) return;
    if (!c) { nocode.push(`${k} ${t}`); return; }
    n++; who[c] = arr(who[c]).concat(k); cur[c] = (cur[c] || 0) + n0(t); const w = num(raw[c]); raw[c] = !(c in raw) ? t : w.ok && q.ok ? w.v + q.v : q.ok ? raw[c] : t; /* 같은 코드의 품목이 둘이면 더함 (앱과 같음) */
  });
  Object.keys(hand).forEach((c) => { delete led[c]; }); const own = (x) => { const r = {}; Object.keys(x || {}).forEach((c) => { if (!(c in led)) r[c] = x[c]; }); return r; };
  const K = { ...K0, date: D, q: { ...K0.q, ...led }, p: own(K0.p), u: own(K0.u), s: own(K0.s) };
  const nm = (c) => str(rq && isObj(rq.names) ? rq.names[c] : "") || str(row[c] && row[c].name) || c, item = (c) => (row[c] ? "=" + row[c].name : c);
  const line = (c, q, z) => { const m = row[c]; return { code: c, name: nm(c), q: q, v: str(m && m.vendor), alt: m ? itemAlts(m, D).concat(itemCode(m, D)).filter((x) => x && x !== c) : [], ...(z ? { z: 1 } : {}) }; };
  if (rq) {
    const a = {}, b = {}; Object.keys(rq.items).forEach((c) => { a[item(c)] = (a[item(c)] || 0) + n0(rq.items[c]); }); Object.keys(cur).forEach((c) => { b[item(c)] = (b[item(c)] || 0) + cur[c]; }); /* 품목으로 견줌: 폰과 여기의 코드가 달라도(임시 대체) 같은 품목이면 같은 것 */
    if (isObj(o.inp)) [...new Set(Object.keys(rq.items).concat(Object.keys(cur)))].forEach((c) => { const i = item(c), x = a[i] || 0, y = b[i] || 0; if (x === y) return; lateBy[c] = 1; const t = `${nm(c)} ${x}→${y}`; if (!(c in led) && late.indexOf(t) < 0) late.push(t); });
    Object.keys(raw).forEach((c) => { delete raw[c]; }); Object.keys(rq.items).forEach((c) => { raw[c] = rq.items[c]; });
  }
  const tried = { ...(K.p || {}) }; Object.keys(K.u || {}).forEach((c) => { if (!(c in tried)) tried[c] = 1; });
  const zero = rq ? arr(rq.zero).map(str) : zeroOf({ date: K.date, q: K.q, p: tried }, D, cur, (c) => { const m = row[c]; return !!m && !cur[itemCode(m, D)] && (isObj(inp[m.name]) || at[m.name] != null); });
  const lines = Object.keys(raw).map((c) => line(c, n0(raw[c]))).concat(zero.filter((c) => c && !(c in raw)).map((c) => line(c, 0, 1))), has = {}; lines.forEach((l) => { has[l.code] = 1; l.alt.forEach((c) => { has[c] = 1; }); });
  const look = [...new Set(Object.keys(K.q || {}).filter((c) => K.q[c] > 0 && row[c] && !has[c]).map((c) => str(row[c].vendor)).filter(Boolean))];
  return { K: K, led: led, raw: Object.keys(raw).map((c) => ({ code: c, name: nm(c), q: raw[c] })), lines: lines, nocode: rq ? arr(rq.nocode).map(str) : nocode, late: late, lateBy: lateBy, by: by, row: row, who: who, look: look, n: n };
}
function pushKnown(sheet, local, day_) {
  const own = (x) => { const o = { ...x }; delete o.b; return o; }, a = isObj(sheet) && sheet.date === day_ ? sheet : null, b = isObj(local) && local.date === day_ && isObj(local.q) ? local : null; if (!a || !b) return a || (b && own(b));
  const K = ["q", "p", "u", "s"], v = (x, k, c) => (isObj(x) && isObj(x[k]) ? x[k][c] : undefined), has = (x, c) => K.some((k) => v(x, k, c) !== undefined), late = n0(b.at) > n0(a.at), out = { date: day_, at: late ? b.at : a.at, q: {} }, all = {};
  [a, b].forEach((x) => K.forEach((k) => Object.keys(isObj(x[k]) ? x[k] : {}).forEach((c) => { all[c] = 1; })));
  Object.keys(all).forEach((c) => {
    const old = isObj(b.b) && ["q", "p", "u"].every((k) => v(a, k, c) === v(b.b, k, c)), sure = v(b, "q", c) !== undefined && v(a, "p", c) === v(b, "q", c) && v(b, "p", c) === undefined;
    const x = late || old || sure ? b : a, y = has(x, c) ? x : x === a ? b : a; K.forEach((k) => { if (v(y, k, c) !== undefined) (out[k] = out[k] || {})[c] = y[k][c]; });
  });
  return out;
}
function pushSeen(K, day_, got, pend, fol, now) {
  const out = knownNext(K, day_, got, pend, now), s = {}; [isObj(K) && K.date === day_ && isObj(K.s) ? K.s : {}, Object.fromEntries(arr(fol).map((x) => [x.code, x.m]))].forEach((x) => Object.keys(x).forEach((c) => { if (!(c in got) && !(c in pend)) s[c] = x[c]; }));
  return Object.keys(s).length ? { ...out, s: s } : out;
}
const misCode = (r) => { const c = str(r && r.CD_ITEM).trim(); return /^(null|undefined)$/.test(c) ? "" : c; };
const misQ = (v) => { const x = num(v); return x.ok ? x.v || 0 : parseFloat(str(v).replace(/,/g, "")) || 0; }; /* "5 EA" 처럼 글이 붙은 칸을 0으로 보지 않음 */
function misSum(rows) {
  const o = {}; arr(rows).forEach((r, i) => { const c = misCode(r), q = misQ(r && r.QT_ORDER); if (!c) return; const x = o[c] || (o[c] = { i: i, q: 0, all: [], r: r }); if (q > 0 && !x.q) { x.i = i; x.r = r; } x.q += q; x.all.push([i, q]); }); return o;
}
function pushGroup(o) {
  const S = o.S, K = S.K || {}, kq = K.q || {}, kp = K.p || {}, ku = K.u || {}, ks = K.s || {}, wait = o.wait || {}, seen = o.seen || {}, sum = misSum(o.rows), hit = {}, free = (c) => !!sum[c] && !hit[c] && !seen[c];
  const out = { sum: sum, here: [], put: [], todo: [], follow: [], clash: [], keep: [], left: [], twin: [], mine: [], mark: [] };
  Object.keys(wait).forEach((k) => {
    const l = wait[k], c = free(k) ? k : l.alt.filter((x) => free(x) && !wait[x])[0]; if (!c) return;
    hit[c] = { ...l, at: c, m: sum[c].q }; (o.later && o.later(l) ? out.put : out.here).push(hit[c]);
  });
  Object.keys(sum).forEach((c) => {
    const x = sum[c], e = hit[c]; if (e && out.here.indexOf(e) < 0) return;
    const m = S.by[c] || (S.row[c] && (c in kq || c in kp) ? S.row[c] : null), d = { code: c, name: e ? e.name : str(m ? m.name : x.r.NM_ITEM || x.r.ITEM_NM || x.r.NM_GOODS || (S.row[c] || {}).name) || c, m: x.q };
    if (seen[c]) { if (seen[c] !== o.g && x.q > 0) out.twin.push({ ...d, t: `${seen[c]} 말고 ${o.g}에도 ${x.q}개` }); return; }
    if (!e && S.lines.some((l) => l.code !== c && l.alt.indexOf(c) >= 0)) { if (x.q > 0) out.twin.push({ ...d, t: `다른 품목코드로도 ${x.q}개` }); return; }
    if (!e && !m) { if (x.q > 0) out.keep.push(d); return; }
    if (e || x.q > 0) out.mark.push(c);
    const v = cell({ app: 1, q: e && !e.z ? e.q : null, z: e && e.z ? 1 : 0, m: x.q, k: c in ks && x.q !== ks[c] ? ks[c] : kq[c], p: kp[c], u: ku[c] }), line_ = e ? e.code : "", late = S.lateBy[c] || S.lateBy[line_], led = c in S.led || line_ in S.led;
    if (late && led && v.act !== "same") v.act = "follow"; /* 목록을 만든 뒤에 앱 칸이 MIS를 따라감 → 목록의 옛 수량은 안 넣음 */
    if (v.act === "follow" && late && !led) { out.clash.push({ ...d, q: e ? e.q : null, line: line_ }); return; }
    out.mine.push(c);
    if (v.act === "set") out.todo.push({ ...d, q: v.q, i: x.i, set: x.all.filter((a) => a[0] === x.i || a[1]).map((a) => [a[0], a[0] === x.i ? v.q : 0]), z: v.q ? 0 : 1, line: line_ });
    else if (v.act === "follow") out.follow.push({ ...d, q: e ? e.q : null, line: line_ });
    else if (v.act === "left") out.left.push(d);
  });
  return out;
}
function pushWhy(texts) {
  const f = (re) => arr(texts).filter((t) => re.test(t))[0], a = f(/로그인|세션/), b = f(/마감|시간이 (지|아)|주문 ?가능/);
  return a ? `MIS 로그인이 풀린 것 같아요 (${tidy(a, 60)})` : b ? `MIS가 주문 마감이라고 알려 줌 (${tidy(b, 60)})` : "";
}
function adoptPatch(adopt, inp) {
  const out = {}; Object.keys(adopt || {}).forEach((k) => {
    const c = isObj(inp) && isObj(inp[k]) ? inp[k] : null, s = c && isObj(c._at) ? n0(c._at.o) : 0, gone = !c && isObj(inp) && isObj(inp._at) ? n0(inp._at[k]) : 0, q = n0(adopt[k]);
    out[k] = { o: q > 0 ? str(q) : "", mis: 1, _at: { o: s + 1, mis: s + 1 } }; if (gone) { out._at = out._at || {}; out._at[k] = gone + 1; }
  }); return out;
}
function pushStore(vals, code_, name_) {
  const a = arr(vals).map((x) => ({ f: str(x.f), v: str(x.v).trim() })).filter((x) => x.v); if (a.some((x) => x.v.indexOf(code_) >= 0 || x.v.indexOf(name_) >= 0)) return "";
  const o = a.filter((x) => (/(^|_)CD_?(STORE|SHOP)$/i.test(x.f) ? /^\d{7}$/.test(x.v) : /(^|_)NM_?(STORE|SHOP)$/i.test(x.f) && /점$/.test(x.v)))[0]; return o ? o.v : "";
}
function pushDate(vals, today) {
  const a = arr(vals).filter((x) => /^(\w{1,6}_)?(DT_?(ORDER|ORD|PO)|(ORDER|ORD|PO)_?(DT|DATE|YMD))$/i.test(str(x.f)) && str(x.v).trim()), d = a.length === 1 ? day(a[0].v, addDay(today, -60), addDay(today, 60)) : "";
  return d && d !== today ? d : "";
}
function pushCols(cols) {
  const f = (t, k) => { const a = arr(cols), x = a.filter((c) => t.test(str(c.title)) && !/단가|금액|가격|수량/.test(str(c.title)))[0] || a.filter((c) => k.test(str(c.field)))[0]; return x ? str(x.field) : ""; };
  return { unit: f(/단위/, /^((NM|CD|TX|TP)_)?((ORDER|LOGISTICS|ITEM|PO)_)?(UNIT|UOM)(_(NM|CD|NAME))?$/i), come: f(/(입고|납품|도착|배송).{0,4}일/, /^(DT_(GI|IN|SI|DELIVERY|DLV|ARRIVAL|REQ|RCV|GR)|(GI|IN|DLV|DELIVERY|ARRIVAL)_?(DT|DATE|YMD))$/i) };
}
function rowDiff(was, now, today, F) {
  const v = (r, f) => (f && r ? str(r[f]).trim() : ""), d = (s) => day(s, today, addDay(today, 60)) || s, t = (s) => (isDay(d(s)) ? md(d(s)) : s), u0 = v(was, F.unit), u1 = v(now, F.unit), c0 = v(was, F.come), c1 = v(now, F.come);
  return [u0 && u1 && u0 !== u1 ? `단위 ${u0}→${u1}` : "", c0 && c1 && d(c0) !== d(c1) ? `입고일 ${t(c0)}→${t(c1)}` : ""].filter(Boolean);
}
const RES_K = ["miss", "adopt", "zero", "keep", "left", "nocode", "warn", "dlg", "late"];
function resCut(r) { const out = {}; RES_K.forEach((k) => { out[k] = [...new Set(arr(r && r[k]).map((t) => tidy(t, 60)).filter(Boolean))].slice(0, 40); }); return out; }
return { DAY, KST, isObj, arr, str, pad2, UNIT, num, n0, utc, isDay, addDay, diffDay, dow, DOW, days, md, mdw, day, DAY_S, dayNo, kst, hhmm, toMin, minT, atK, hash, nums, quant, med, mad, comma, man, pct, dur, josa, tidy, mask, CODES, RULES, DOWN, HUMAN, code, codeOf, advice, retryIn, DEADLINE, reqText, req, reqBad, cell, knownNext, zeroOf, ranges, check, LIVE, guardPush, DLG_OK, DLG_BAD, DLG_NOTE, dlg, leftMin, match, matchSay, pushSay, sheetAns, noAt, reqOf, itemCode, itemAlts, pushList, pushKnown, pushSeen, misCode, misQ, misSum, pushGroup, pushWhy, adoptPatch, pushStore, pushDate, pushCols, rowDiff, RES_K, resCut };
})();
/* </GW_CORE> */
  const SRC = (document.currentScript || {}).src || "";
  const QUIET = /[?&]quiet=1/.test(SRC);
  const WARM = /[?&]warm=1/.test(SRC); // 확장 대기 창: 확장이 요청을 보면 바로 깨움(__misKick), 스스로는 1분마다만
  const EAGER = QUIET && !WARM; /* 12/11 속도: 확장이 전송을 보고 방금 연 창 → 상태를 먼저 읽지 않고 바로 맡으러 감 (예전엔 상태 읽기 2초 → 맡았다고 적기 → 1.2초 → 다시 읽기 2초) */
  const say = (m) => { if (!QUIET) alert(m); };
  const API = "https://script.google.com/macros/s/AKfycbw56Q_Q3m0ZyZSHlAlRru2MZZ4-Lqj4tvfXFOfhH_YLi4HOiLn9Cj2yEbARK9LTk00t5Q/exec", PAGES = "https://mfgkorea.github.io/label-list/";
  const VER = "7"; // 5: 단계 글(misPush.prog) · 6: 12/5 겹쳐 읽기·단계 시각(tm) · 7: 12/11 한 번에 맡기(claim)·취소는 뒤에서 지켜봄·결과 한 요청·첫 주문그룹 미리 열기
  if (window.__misAgent) { say("이미 자동 대기 중이에요. (이 탭을 닫지 마세요)"); return; }
  window.__misAgent = true;
  window.__misAgentMode = true;
  const LS = { get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${GWC.pad2(d.getMonth() + 1)}-${GWC.pad2(d.getDate())}`; };
  const hm = (t) => { const d = new Date(t); return `${GWC.pad2(d.getHours())}:${GWC.pad2(d.getMinutes())}`; };
  const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
  const sha = async (b) => { try { return hex(await crypto.subtle.digest("SHA-256", typeof b === "string" ? new TextEncoder().encode(b) : b)); } catch (e) { return ""; } };
  // 새 확장(2.0)이 창을 여는 동안 이미 맡아 둔 전송 { id, by, startAt } → 이 탭의 이름도 그 이름으로. 없으면 이 탭만의 이름 (탭 2개가 같이 받을 때 하나만 하게)
  let taken = GWC.isObj(window.__gwClaim) && window.__gwClaim.id != null && window.__gwClaim.by ? window.__gwClaim : null;
  const ME = taken ? String(taken.by) : Math.random().toString(36).slice(2, 8);
  // MIS 탭(주문현황·주문등록 …)마다 프레임이 있고 주문현황에도 dataGrid1이 있음 → 주문그룹 버튼(#custBtn)이 있는 주문등록 프레임을 고름
  const find = (top) => {
    const all = [];
    const walk = (w) => { try { if (w.jQuery && w.document.getElementById("dataGrid1")) all.push(w); for (let i = 0; i < w.frames.length; i++) walk(w.frames[i]); } catch (e) {} };
    walk(top);
    const has = (w, sel) => { try { return !!w.document.querySelector(sel); } catch (e) { return false; } };
    return all.find((w) => has(w, "#custBtn input.btn_basic")) || all.find((w) => typeof w.fn_Save === "function" && has(w, "#custBtn")) || all.find((w) => typeof w.fn_Save === "function") || null;
  };
  // 가게 키: 확장이 넣어 줄 땐 주소의 k=, 북마크로 켤 땐 이 MIS 브라우저에 저장해 둔 값 (시트가 잠겨 있으면 필요)
  const KEY = (() => { let k = ""; try { k = new URL(document.currentScript.src).searchParams.get("k") || ""; } catch (e) {} try { if (k) localStorage.setItem("orderAppKey", k); else k = localStorage.getItem("orderAppKey") || ""; } catch (e) {} return k; })();
  const withKey = (u) => u + (KEY ? "&k=" + encodeURIComponent(KEY) : "");
  // 이 PC의 표(보내기 잠금): 새 확장이 넣어 둔 것, 없으면 하나 만들어 이 브라우저에만 둠. 모든 쓰기에 싣되 시트·기록·화면에는 안 남김
  const TK = (() => {
    try {
      const a = localStorage.getItem("gwTk"); if (/^[0-9a-f]{64}$/.test(a || "")) return a; if (typeof crypto !== "object" || !crypto.getRandomValues) return "";
      const t = hex(crypto.getRandomValues(new Uint8Array(32))); localStorage.setItem("gwTk", t); return localStorage.getItem("gwTk") === t ? t : "";
    } catch (e) { return ""; }
  })();

  // ---------- 시트에 묻고 쓰기 ----------
  //  모두 시간 제한이 있고, 500·HTML·깨진 답은 오류로 던짐 (12/31 GA-24: 예전엔 그런 답을 '요청 없음'·'옛 서버'로 봐서 누른 전송을 지나치거나 끝없이 기다렸음)
  let state = "대기 중", last = 0;
  const ask = async (url, o, ms, as) => {
    const c = typeof AbortController === "function" ? new AbortController() : null; let t;
    try {
      return await Promise.race([
        (async () => { const r = await fetch(url, { ...o, ...(c ? { signal: c.signal } : {}) }), v = r.ok === false ? null : await (as ? as(r) : r.json()); if (as ? !v : !GWC.isObj(v)) throw new Error("sheet"); return v; })(),
        new Promise((ok, no) => { t = setTimeout(() => { no(new Error("sheet")); if (c) c.abort(); }, ms); })]);
    } finally { clearTimeout(t); }
  };
  const need = (j) => { const a = GWC.sheetAns(j); if (a === "auth") state = "가게 키 필요 (확장 창에서 입력)"; if (a) throw new Error(a === "auth" || a === "lock" ? a : "sheet"); return j; };
  // 가벼운 확인: 상태만(품목·수량 없음) 받고, 맡은 뒤에만 필요한 칸을 받음 → 20초마다 시트 전체를 읽지 않음
  //  시트 스크립트가 아직 status=1을 모르면(옛 것) 전체를 줌 → 그대로 씀
  // 12/11: 새 서버(build 2026-12-11~)는 상태 응답에 sig를 줌 → wait·sig를 붙이면 바뀔 때까지 기다렸다 답함. srvNew: null 모름 · true 새 서버 · false 옛 서버
  //  응답마다 다시 정함 — 켜 둔 탭이 서버가 바뀐 뒤에도 예전 길에 굳지 않게 (예전 길과 새 길이 섞이면 두 탭이 같은 전송을 맡을 수 있음)
  let srvNew = null, lastSig = "", lock = "";
  const srvIs = (v) => { if (srvNew !== v) { srvNew = v; LS.set("gwSrv", v ? 1 : 0); } };
  const stat = async (wait) => {
    const s = need(await ask(withKey(API + "?api=1&status=1&w=pc" + (wait && lastSig ? "&wait=" + wait + "&sig=" + encodeURIComponent(lastSig) : "") + "&t=" + Date.now()), {}, (wait || 0) * 1000 + 12e3));
    if (s.status) { lastSig = s.sig || ""; lock = s.lock || ""; srvIs(!!(s.sig && String(s.build || "") >= "2026-12-11")); }
    return s;
  };
  const get = async () => { const s = await stat(0); return s.status || s.data || need(await ask(withKey(API + "?api=1&t=" + Date.now()), {}, 25e3)).data || {}; };
  // 넣을 때 쓰는 칸만. misPush를 맨 앞에: 같은 응답의 misPush가 이 전송이면 '요청 뒤에 읽은 자료' (폰은 입력 저장이 시트에 닿은 뒤에 전송을 적음). 3번까지, 못 읽으면 null
  const load = async () => {
    for (let i = 0; i < 3; i++) { if (i) await sleep(i * 700); try { const j = need(await ask(withKey(API + "?api=1&keys=" + encodeURIComponent(["misPush", "input." + today(), "master.foh", "master.order", "misKnown"].join(",")) + "&t=" + Date.now()), {}, 12e3)); if (GWC.isObj(j.data)) return { at: Date.now(), j }; } catch (e) { if (e.message === "auth" || e.message === "lock") return null; } }
    return null;
  };
  const pushIn = (x) => (x && x.j.data.misPush) || null;
  // keep = 창이 닫혀도 끝까지 가게 (크롬이 보내는 중인 것까지 합쳐 64KB까지만 받아 줌)
  const post = (body, ms, keep) => {
    const s = JSON.stringify({ ...body, k: KEY, ...(TK ? { tk: TK } : {}) }), size = keep ? (typeof TextEncoder === "function" ? new TextEncoder().encode(s).length : s.length * 3) : 0;
    return ask(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: s, ...(keep && size < 6e4 ? { keepalive: true } : {}) }, ms || 25e3);
  };
  // 넣지 못하고 끝난 전송에 적을 것: 앞 전송의 결과 칸이 남아 있으면 지움 (옛 폰은 바뀐 칸만 써서 지난 결과가 그대로 있음)
  const stopped = (code, text) => ({ status: "error", doneAt: Date.now(), code, text, sv: GWV, saved: null, total: null, adopt: null, tm: null, res: null, chk: null, unsure: null, ext: null, fin: null });
  const CANCEL0 = "⏹ 전송 취소함 · 폰에서 멈춤\nMIS에 아무것도 안 넣었어요";
  const CANCEL1 = "⏹ 전송 취소함 · 폰에서 멈춤 (이미 다 넣은 뒤라 아래 결과 그대로)\n\n";
  // 아무도 넣기 시작하지 않은 채 취소된 전송인가 → 결과를 적어 폰이 '취소하는 중'에 머물지 않게 함. 옛 폰은 지난 전송의 by·doneAt 을 남긴 채 보내므로, 맡은 때(startAt)가 지난 결과(doneAt)보다 뒤일 때만 '다른 탭이 맡음'으로 봄
  const idleCancel = (p) => p.status === "cancel" && (LS.get("gwFilled") || {}).id !== p.id && !(p.by && (p.startAt || 0) > (p.doneAt || 0));

  // 맡기. 새 서버: 한 요청(claim)으로 — 기다리는 전송이면 서버가 잠금 안에서 running·내 이름으로 바꾸고 won을 줌 (p가 없으면 오늘 기다리는 전송)
  //  옛 서버("알 수 없는 요청"): 예전처럼 맡았다고 적고 1.2초 뒤 다시 읽어 내 이름이 남아 있을 때만. 통째로 적으므로 보낸 목록까지 든 전체를 받아서 적음
  const claim = async (p, preQ) => {
    const t0 = Date.now();
    if (srvNew !== false) {
      const j = await post({ action: "claim", key: "misPush", ...(p && p.id != null ? { id: p.id } : {}), date: today(), by: ME, startAt: t0, sv: GWV }, 20e3), a = GWC.sheetAns(j);
      if (!a && "won" in j) { srvIs(true); return { won: !!j.won, mp: (j.data || {}).misPush || {}, full: 1 }; }
      if (a && a !== "old") need(j); /* 시트가 잠깐 답을 못 했거나 등록 안 된 PC → 옛 서버로 보고 통째로 쓰지 않음 */
      srvIs(false);
    }
    let x = await preQ, d = pushIn(x); if (!x || (p && (!d || d.id !== p.id))) { x = await load(); d = pushIn(x); }
    if (!x) throw new Error("sheet");
    if (!d || d.date !== today() || d.status !== "pending") return { won: false, mp: d || {} };
    await post({ action: "set", key: "misPush", value: { ...d, status: "running", startAt: t0, by: ME } });
    await sleep(1200);
    const q = (await get()).misPush || {}; // 상태(id·by)만 보면 됨 → 가벼운 확인으로
    return { won: q.by === ME && q.id === d.id, mp: { ...d, ...q }, full: 1 };
  };
  // 확장이 이미 맡아 둔 전송: 시트에 정말 그렇게 적혀 있으면 맡기를 건너뜀. 아니면(그새 놓았거나 새 전송) 보통 길로
  const claimed = async (preQ) => { const t = taken, d = pushIn(await preQ); taken = null; if (d && d.id === t.id && d.by === ME && /^(running|cancel)$/.test(d.status)) { srvIs(true); return { won: true, mp: d, full: 1, pre: 1 }; } return d && d.id !== t.id ? claim(null, preQ) : claim({ id: t.id }, preQ); };

  // 화면 표시: 탭 제목 앞에 [자동대기], 주문등록 화면 오른쪽 아래에 상태 배지
  const baseTitle = document.title.replace(/^\[[^\]]*\]\s*/, "");
  const badge = () => {
    document.title = `[자동대기] ${baseTitle}`;
    const W = find(window.top), doc = W ? W.document : document, pr = LS.get("gwPair") || {};
    let el = doc.getElementById("appAgentBadge");
    if (!el && doc.body && doc.body.tagName === "BODY") {
      el = doc.createElement("div"); el.id = "appAgentBadge";
      el.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:99999;background:#222;color:#fff;font:700 12px/1.4 sans-serif;padding:8px 12px;border-radius:10px;box-shadow:0 2px 10px rgba(0,0,0,.25);pointer-events:none";
      doc.body.appendChild(el);
    }
    if (el) el.textContent = `발주앱 자동입력 · ${state}${last ? ` · ${hm(last)} 확인` : ""}${pr.st === "wait" && Date.now() - pr.at < 30 * 60e3 ? ` · 등록 번호 ${pr.code}` : ""}${W ? "" : " · 주문등록 화면 아님"}`;
  };

  // ---------- 전송 하나 ----------
  // job = 지금 하는 전송 { st: ask 맡는 중 · hold 맡음(아직 안 넣음) · fill 넣는 중 · put 결과 적는 중, … } → 창이 닫힐 때(bye) 봄
  // 맡기 응답이 끊겼거나(서버엔 내 이름으로 running) 결과 쓰기가 계속 실패했을 때: 다음 확인에서 이어 함 — filled = 넣기를 시작한 전송(두 번 넣지 않게), held = 못 적은 결과
  let job = null, filled = null, held = null, gone = false; /* gone = 이 화면이 닫힌다고 이미 적음. 그 뒤에 화면이 되살아나도(뒤로 가기) 하던 전송은 더 넣지 않음 */
  // 결과를 적은 뒤: 지난 대조값(misKnown)을 이 PC에도 맞춤
  //  새 요청이 먼저 들어와 결과가 안 적혔으면: 넣은 것은 사실이므로 대조값만 남김 (그 새 전송이 벌써 끝났으면 그쪽이 더 새것)
  const after = (j, h) => {
    if (j.skipped || j.kept) { state = "새 요청이 들어와 이 결과는 넘김"; if (h.kn && !/^(done|error)$/.test(((j.data || {}).misPush || {}).status || "")) post({ action: "set", key: "misKnown", value: h.kn }, 25e3, 1).catch(() => {}); return false; }
    if (h.kn) LS.set("gwKnown", h.kn); state = h.state;
    if (h.again) { const g = h.again; h.again = null; g().then((yes) => (yes ? post(h.body, 25e3, 1).then((k) => { if (k.ok) after(k, h); }) : 0)).catch(() => {}); } /* 앱 칸을 결과와 같이 적었으면: 정말 적혔는지 보고 '맞춰진 값'에 더함 (못 보고 창이 닫히면 안 더함 → 다음 전송이 MIS를 한 번 더 따라감) */
    return true;
  };
  const sendHeld = async () => {
    const h = held; if (!h) return false; if (h.again) await h.again();
    const j = await post(h.body, 25e3, 1).catch(() => null);
    if (!j || !j.ok) return false;
    if (held === h) held = null;
    after(j, h); badge(); return true;
  };
  // p0 = 방금 읽은 요청 (EAGER 첫 실행·확장이 깨웠을 때는 null → 서버가 오늘 기다리는 전송을 골라 줌) · mine = 이미 내 이름으로 맡아 둔 것
  //  12/5 KM "발주전송 속도": 맡기 · mis.js 받기 · 발주에 쓸 칸(오늘 입력·품목표·지난 대조값) 받기를 한꺼번에. 미리 받은 칸은 __misDb로 mis.js에 넘김. tm = 단계 시각(폰이 누른 뒤 몇 초) → misPush.tm
  //  12/11 KM "발주 전송속도 엄청나게": ① 맡기를 한 요청으로 ② 맡기를 기다리는 동안 첫 주문그룹을 미리 엶(읽기만) ③ 취소는 뒤에서 지켜보고 mis.js는 깃발만 봄(예전엔 주문그룹마다 2초씩 물어봄)
  //   ④ 단계 글은 캐시에만(시트 쓰기 줄을 안 탐) ⑤ 결과·MIS를 따라온 발주칸·지난 대조값을 한 요청으로(조건: 아직 내 전송일 때만 → 마지막 다시 읽기 2초가 없어짐)
  const runJob = async (p0, mine) => {
    const t0 = Date.now(), day = today(), dayKey = "input." + day, r1 = (ms) => Math.round(ms / 100) / 10;
    window.__misDb = null; gone = false;
    const preQ = load(), filling = fillNow().catch(() => {}); // 고친 mis.js를 매번 새로 받아서 씀 (북마크 다시 안 눌러도 됨)
    if (QUIET) filling.then(() => { try { if (typeof window.__misPreopen === "function") window.__misPreopen(); } catch (e) {} }); /* 확장이 연 전용 창에서만 미리 엶 — 사람이 쓰는 MIS 탭(북마크)은 맡은 뒤에만 건드림 */
    job = { st: "ask", id: p0 ? p0.id : taken ? taken.id : null }; /* 맡기가 실패하면 그대로 둠: 답만 끊겼고 서버엔 맡은 것으로 적혔을 수 있음 → 창이 닫히면 놓아 줌 */
    const c = mine ? { won: true, mp: p0 } : !p0 && taken ? await claimed(preQ) : await claim(p0, preQ);
    const p = c.mp || {}, NEW = !!srvNew, own = { id: p.id, by: ME }; /* 이 전송은 끝까지 한 길로 (중간에 서버가 바뀌어도) */
    if (!c.won) {
      job = null;
      // 폰이 PC가 맡기 전에 취소해 둔 전송(cancel): 결과를 적음 (새 서버만 · 조건: 아직 그 취소 상태일 때). 다른 탭이 맡은 것이면 그 탭이 적음
      if (NEW && p.id != null && p.date === day && idleCancel(p)) { await post({ action: "merge", key: "misPush", patch: stopped("cancel", CANCEL0), if: { id: p.id, status: "cancel" } }).catch(() => {}); state = "전송 취소됨"; badge(); }
      return;
    }
    if (filled === p.id) { job = null; await sendHeld(); return; } /* 이 탭이 이미 넣은 전송 → 다시 넣지 않고 못 적은 결과만 */
    job = { st: "hold", id: p.id }; if (held && held.id !== p.id) held = null; /* 새 전송이 들어옴 → 옛 결과는 버림 */
    if (p.status === "error") { state = "전송 취소됨"; badge(); job = null; return; } /* (옛 서버) 폰이 맡기 전에 취소 — 글은 폰이 적음 */
    if (p.status === "cancel") { await post({ action: "merge", key: "misPush", patch: stopped("cancel", CANCEL0), if: own }); state = "전송 취소됨"; badge(); job = null; return; } /* 맡는 사이 취소가 옴 */
    const f0 = LS.get("gwFilled") || {}, k0 = GWC.pushKnown(null, LS.get("gwKnown"), day);
    if (p.id != null && f0.id === p.id) { /* 넣기를 시작했는데 화면이 새로 떠서 이 스크립트가 다시 켜짐 → 어디까지 넣었는지 모르므로 다시 넣지 않고 알림 (사람이 다시 보내면 번호가 새것) */
      filled = p.id; await post({ action: "merge", key: "misPush", patch: { ...stopped("closed", "⚠ 확인 필요\n넣는 중에 MIS 창이 닫힘 (화면이 새로 뜸) · 어디까지 들어갔는지 몰라요\n다시 보내면 MIS 값을 읽고 모자란 것만 넣어요"), unsure: 1 }, if: own, ...(k0 ? { also: [{ action: "set", key: "misKnown", value: k0, after: 1 }] } : {}) }, 25e3, 1);
      state = `${hm(Date.now())} 확인 필요`; job = null; return;
    }
    const tm = { pick: r1(t0 - (p.at || t0)), v: 7, srv: NEW ? 1 : 0, ...(mine ? { again: 1 } : {}), ...(c.pre ? { pre: 1 } : {}) }, sec = () => r1(Date.now() - (p.at || t0));
    tm.claim = sec();
    // 12/9 KM "전송취소": 폰이 취소하면 misPush.status = "cancel". 새 서버: 뒤에서 상태를 기다렸다 받아(바뀌면 바로 옴) 깃발만 세움 → mis.js는 기다리지 않고 깃발을 봄(__misCancelNow)
    //  옛 서버: 예전처럼 mis.js가 주문그룹마다 물어봄(__misCancel). error = 폰이 아직 pending으로 보고 바로 취소함 (PC가 맡은 것과 엇갈림). 확장이 적은 '멈춤'(ext)은 취소가 아님 · 새 전송이 와도 다음 그룹 앞에서 멈춤
    const J = job, off = (q) => (q.id === p.id ? q.status === "cancel" || (q.status === "error" && !q.ext) : false);
    let cancelled = false, replaced = false, watching = true;
    if (NEW) {
      (async () => { while (watching) { const at = Date.now(); try { const q = ((await stat(8)).status || {}).misPush || {}; if (off(q)) J.cancel = cancelled = true; if (q.id != null && q.id !== p.id && q.status === "pending") replaced = true; } catch (e) { await sleep(1500); } if (Date.now() - at < 400) await sleep(400); } })();
      window.__misCancelNow = () => cancelled || replaced || gone;
      window.__misCancel = async () => window.__misCancelNow();
    } else window.__misCancel = async () => off((await get()).misPush || {});
    state = "MIS 입력 중"; badge();
    // 11/17 KM "로딩바 위에 어떤 상황인지": 단계 글(화면 띄움 → 넣는 중 → 저장 → 확인). 같은 글은 안 쓰고, 쓰는 중이면 마지막 것만. 새 서버는 캐시에만(action prog), 옛 서버는 misPush.prog에
    //  x = 전송 일지: 저장을 누르기 직전의 { pend: 넣으려는 수량 }, 다시 읽어 확인한 뒤의 { got: 확인한 수량 } → 줄을 서지 않고 바로, 창이 닫혀도 가게 (기다리지 않음). 일지를 모르는 서버는 단계 글만 받음
    let progQ = Promise.resolve(), progLast = "", progNext = null, writing = false;
    const progSend = (v, x) => (NEW ? post({ action: "prog", key: "misPush", ...own, prog: v, progAt: Date.now(), ...x }, 8e3, !!x) : post({ action: "merge", key: "misPush", patch: { prog: v, progAt: Date.now() } }));
    const prog = (m, x) => {
      m = String(m || "").slice(0, 80); if (x && x.kn) J.kn = x.kn; if (x && x.fol) J.fol = x.fol; if (x && x.total != null) { J.saved = x.saved; J.total = x.total; } if (x && x.names) J.names = { ...J.names, ...x.names }; /* 옛 폰은 이름을 안 보냄 · fol = MIS를 따라가 앱 칸을 바꾼 것 */
      if (x && x.pend) { J.open = x.pend; J.any = 1; } if (x && x.got) { const o = {}; Object.keys(J.open || {}).forEach((k) => { if (!(k in x.got)) o[k] = J.open[k]; }); J.open = o; }
      if (NEW && x && (x.pend || x.got)) { if (m) { progLast = m; progNext = null; } progSend(m, x.pend ? { pend: x.pend } : { got: x.got }).catch(() => {}); return; }
      if (!m || m === progLast) return; progLast = m; progNext = m; if (writing) return; writing = true;
      progQ = (async () => { while (progNext !== null) { const v = progNext; progNext = null; await progSend(v).catch(() => {}); } writing = false; })();
    };
    prog("MIS 주문등록 화면 띄움 · 입력 준비");
    // 보낸 목록(req)까지 든 전송 전체: 맡기 답에는 다 들어 있고, 상태 답에서 온 것(이어 하기)은 번호·상태뿐이라 다시 읽은 것을 씀. 요청보다 먼저 읽은 자료면 한 번 더 받음
    await filling; let pre = await preQ; const fit = () => (pushIn(pre) || {}).id === p.id; if (!fit() && (pre || !c.full)) pre = await load();
    const d = pushIn(pre), full = c.full ? p : fit() ? d : null, R = GWC.reqOf(full), CHECK = R.mode === "check"; /* 옛 폰이 남긴 지난 '대조만' 표시에 속지 않게 mis.js 와 같은 규칙으로 봄 */ window.__misDb = fit() ? pre : null; // 아니면 mis.js가 새로 받음
    if (gone || (d && d.id !== p.id && (+d.at || 0) > (+p.at || 0))) { watching = false; window.__misCancel = window.__misCancelNow = null; job = null; kicked = !gone; state = "대기 중"; return; } /* 넣기 전에 새 전송으로 바뀜 → 그 전송을 바로 함 · 닫히려다 되살아남(이미 놓아 줌) → 다음 확인에서 다시 맡음 */
    tm.data = sec(); let r;
    window.__misReq = full ? { p: full, cfg } : null; J.st = "fill"; J.check = CHECK; J.n = (full || p).n; J.names = (R.req && R.req.names) || {};
    filled = p.id; if (!CHECK) LS.set("gwFilled", { ...own, at: Date.now() }); window.__misProg = prog;
    const adoptIn = (patch, ms) => post({ action: "merge", key: dayKey, patch }, ms || 15e3, 1).then((j) => (j.ok && j.data) ? j.data[dayKey] : null, () => null); window.__misAdopt = (patch) => (gone ? Promise.resolve(null) : adoptIn(patch)); /* MIS를 따라갈 칸을 적고, 적힌 뒤의 앱 칸을 돌려줌. 닫힌다고 이미 적은 화면(gone)은 앱 숫자를 더 안 바꿈 */
    try {
      r = !full ? { ok: false, code: "sheet", text: "발주앱 데이터를 못 불러왔어요. 인터넷 연결을 확인해 주세요." }
        : typeof window.__misFill !== "function" ? { ok: false, code: "script", text: "자동입력 스크립트를 못 불러왔어요 (PC 인터넷 확인) → MIS에 직접 넣어 주세요" }
        : R.mode && !window.__misFill.v ? { ok: false, code: "script", text: "견주기만 하는 새 프로그램을 아직 못 받았어요 · MIS에 아무것도 안 넣었어요 → 잠시 뒤 다시 눌러 주세요" } /* 옛 mis.js 는 '대조만'을 몰라 넣어 버림 */
        : await window.__misFill(true);
    } catch (e) { r = { ok: false, text: "중간에 멈춤: " + (e && e.message ? e.message : e) }; }
    if (!r) r = { ok: false, text: "실행 안 됨" };
    let isLate = false; const fix = (x) => (gone && x.cancelled ? { ...x, cancelled: false, code: "closed", text: String(x.text).replace(/^.*/, "⚠ 확인 필요\nMIS 화면이 닫히려다 되살아나 거기서 멈췄어요 → 다시 보내면 모자란 것만 넣어요") } /* 폰이 취소한 것이 아님 */
      : isLate && !x.cancelled ? { ...x, ok: false, cancelled: true, code: "cancel", text: CANCEL1 + (x.text || "") } : x); /* 다 넣고 결과를 적기 직전에 취소가 옴 */
    r = fix(r);
    tm.fill = sec(); if (r.tm) tm.mis = r.tm; tm.scr = scr; /* mis.js 안쪽: 주문그룹 열기·저장에 걸린 시간 · scr = mis.js 를 어디서 받았나 */
    watching = false; window.__misProg = window.__misAdopt = window.__misReq = null; window.__misCancel = null; window.__misCancelNow = null; progNext = null; // 12/5: 남은 단계 글은 버림 (결과가 바로 뒤에 감)
    if (/이미 입력 중/.test(r.text || "")) { // 다른 입력이 끝나면 다음 확인 때 다시
      filled = null; LS.set("gwFilled", null); J.st = "hold";
      await post({ action: "merge", key: "misPush", patch: { status: "pending", by: null, startAt: null }, if: own }).catch(() => {}); /* 옛 서버는 조건(if)을 모르고 그냥 합침 */
      job = null; state = "대기 중"; return;
    }
    // 11/28 KM "앱이 MIS를 따라가야지": 이번에 맞춰진 MIS 값(misKnown) · MIS에서 직접 넣은 값을 앱 오늘 발주칸에(adopt, 바뀐 칸만)
    //  cells = 시트에 적힌 것을 아직 못 본 칸(시트가 잠깐 안 됨) → 결과보다 먼저 한 번 더 적고, 적힌 뒤의 앱 칸으로 결과를 다시 만듦(again). 그래도 못 보면 결과와 같이 적되 '맞춰진 값'에는 안 넣음(kn0): 그새 앱에서도 고쳤으면 다음 전송이 사람이 MIS에서 고친 값을 앱 값으로 덮음
    const some = (o) => !!o && Object.keys(o).length > 0; let cells, kn;
    const read = () => {
      cells = r.cells || GWC.adoptPatch(r.adopt, pre && pre.j.data[dayKey]); kn = CHECK ? null : (some(cells) && r.kn0) || r.kn || null; if (kn && !some(kn.q) && !some(kn.p) && !some(kn.u)) kn = null;
      if (!r.kn && !CHECK && (some(r.known) || some(r.unsure))) { kn = GWC.knownNext(pre && pre.j.data.misKnown, day, r.known, {}, Date.now()); if (some(r.unsure)) kn.u = { ...kn.u, ...r.unsure }; } /* 옛 mis.js 의 결과 */
    }, again = async () => { if (gone || !some(cells) || !r.redo) return false; const inp = await adoptIn(cells, 8e3); if (!inp) return false; r = fix(r.redo(inp)); read(); return true; }; read(); await again();
    const val = (v) => (v === undefined ? null : v);
    const result = () => ({ status: r.ok ? "done" : "error", doneAt: Date.now(), text: r.text || "", saved: val(r.saved), total: val(r.total), adopt: r.adopt ? Object.keys(r.adopt).length : 0, tm, code: r.ok ? null : r.code || GWC.code(r.text) || "unknown", sv: r.sv || GWV,
      res: { ...GWC.resCut(r.res), print: (r.res && r.res.print) || null }, chk: r.chk || null, unsure: !r.ok && r.pend ? 1 : null, ext: null, fin: null });
    const doneState = () => (r.ok ? `${hm(Date.now())} ${CHECK ? "견주기" : "저장"} 완료` : r.cancelled ? `${hm(Date.now())} 전송 취소됨` : `${hm(Date.now())} 확인 필요`);
    const late = () => { isLate = true; r = fix(r); };
    if (NEW) {
      // 한 요청으로: 조건(아직 내 전송) → MIS를 따라온 발주칸 → 결과 → 지난 대조값. 그새 새 요청이 들어왔으면 서버가 모두 안 씀(skipped) — 덮어써서 새 요청이 사라지지 않게 (11/16 #16)
      if (!r.cancelled && cancelled && !gone) late();
      tm.done = sec();
      const h = { id: p.id }, make = () => Object.assign(h, { kn, state: doneState(), body: { action: "merge", key: "misPush", patch: result(), if: own, also: [...(some(cells) ? [{ action: "merge", key: dayKey, patch: cells }] : []), ...(kn ? [{ action: "set", key: "misKnown", value: kn, after: 1 }] : [])] } }); make(); h.again = async () => (await again() ? !!make() : false);
      J.st = "put"; J.body = h.body; let j = null;
      const small = JSON.stringify(h.body).length < 19e3; /* 창이 닫혀도 혼자 끝까지 갈 크기(keepalive) → 닫힐 때 또 보내지 않음 */
      for (let i = 0; i < 3 && !j; i++) { if (i) await sleep(1500); J.air = !i && small; j = await post(h.body, 25e3, !i).catch(() => null); J.air = false; if (j && !j.ok) j = null; }
      job = null; if (!j) { held = h; throw new Error("result"); } /* MIS에는 넣었는데 결과를 못 적음 → 다음 확인마다 다시 적음 (tick) */
      after(j, h); badge(); if (replaced) kicked = true;
    } else {
      // 결과를 적기 직전에 요청이 아직 내 것인지 다시 봄 (11/16 #16): 입력하는 사이 새 요청이 들어왔으면 이 결과는 넘김
      const q2 = (await get()).misPush || {}; job = null;
      if (q2.id !== p.id || q2.by !== ME) { state = "새 요청이 들어와 이 결과는 넘김"; badge(); return; }
      if (!r.cancelled && off(q2)) late();
      // 12/5: MIS 값을 앱에 옮기는 것(adopt)은 결과보다 먼저 (폰이 결과를 보고 다시 읽을 때 들어 있게) · 지난 대조값(misKnown)은 결과 바로 뒤에
      if (some(cells)) await post({ action: "merge", key: dayKey, patch: cells }).catch(() => {});
      tm.done = sec();
      await post({ action: "merge", key: "misPush", patch: result() }); if (kn) { LS.set("gwKnown", kn); await post({ action: "set", key: "misKnown", value: kn }).catch(() => {}); }
      await progQ.catch(() => {}); state = doneState();
    }
  };

  // 창이 닫히거나 다른 화면으로 넘어가는 순간 (12/31 UP-20 · GA-20: 예전엔 폰이 12분 동안 '입력 중'에 걸려 있었음). 맡은 것이 없거나 결과를 다 적었으면 아무것도 안 보냄
  //  저장을 한 번이라도 누름 → 어디까지 확인했는지 적고, 지난 대조값(누르기만 한 것까지)도 남김 → 다시 보내면 모자란 것만 넣음 · 결과를 적던 중 → 그 결과를 한 번 더
  //  아직 한 번도 안 누름 → 새 확장이 연 창이면 놓아 주고(확장이 한 번 다시 엶), 아니면 '아무것도 안 넣음'으로 끝냄(1.19.2는 같은 전송을 다시 안 엶)
  //  새 확장도 창이 닫힌 것을 보고 '어디까지 들어갔는지 모름'을 적음. 그것이 먼저 닿았으면(ext) 이 창이 아는 것으로 바로잡음
  const bye = () => {
    const J = job, out = (b) => { post(b, 25e3, 1).catch(() => {}); }; if (srvNew === false || (srvNew === null && LS.get("gwSrv") === 0)) return; /* 조건(if)을 모르는 옛 서버에는 새 요청을 덮을 수 있어 안 보냄 */
    if (held) out(held.body); if (!J) return; gone = true;
    if (J.st === "put") { if (!J.air) out(J.body); return; }
    const F = J.fol || [], tail = F.length ? `\n\nMIS 기준으로 맞춤 ${F.length}개 (MIS에서 직접 넣은 값 · 앱 발주칸도 이 값으로):\n${F.join("\n")}` : "", resOf = (miss) => ({ ...GWC.resCut({ miss, adopt: F }), print: null }); /* 앱 숫자가 바뀐 것은 창이 닫혀도 말해 줌 */
    const own = { ...(J.id != null ? { id: J.id } : {}), by: ME }, stop = (code, text, more, iff) => out({ action: "merge", key: "misPush", patch: { ...stopped(code, text + tail), ...(F.length ? { adopt: F.length, res: resOf([]) } : {}), ...more }, if: { ...own, ...iff } }), NIL = "MIS 창이 닫힘 · MIS에 아무것도 안 넣었어요 → 다시 보내 주세요";
    if (J.kn) out({ action: "set", key: "misKnown", value: J.kn });
    if (!J.any) {
      if (J.cancel) return stop("cancel", CANCEL0);
      if (!window.__gwMark) stop("closed", NIL, null, { status: "running" });
      else { if (J.st === "fill") { filled = null; LS.set("gwFilled", null); } out({ action: "merge", key: "misPush", patch: { status: "pending", by: null, startAt: null }, if: { ...own, status: "running" } }); }
      if (J.id != null) stop("closed", NIL, null, { status: "error", ext: 1 }); return;
    }
    const o = Object.keys(J.open || {}), n = J.total || J.n || 0, miss = o.map((c) => `${J.names[c] || c} ${J.open[c]} 저장 확인 못 함`);
    stop(J.cancel ? "cancel" : "closed", `${J.cancel ? "⏹ 전송 취소함 · 멈추는 중에" : "⚠ 확인 필요\n넣는 중에"} MIS 창이 닫힘 · ${n ? `전체 ${n}개 중 ` : ""}${J.saved || 0}개 저장 확인${o.length ? `\n저장을 눌렀지만 확인하지 못한 품목 ${o.length}개: ${miss.map((x) => x.replace(" 저장 확인 못 함", "")).join(", ")}` : ""}\n다시 보내면 MIS 값을 읽고 모자란 것만 넣어요`,
      { saved: J.saved || (J.cancel && o.length ? null : 0), total: n || null, res: resOf(miss), ...(o.length ? { unsure: 1 } : {}) }); /* 취소했는데 눌러 놓고 확인 못 한 것이 있으면 0개라고 안 함: 앱이 0 을 'MIS는 그대로'로 말함 */
  };

  // ---------- 이 PC 등록 (보내기 잠금) ----------
  //  잠금을 아는 서버일 때만(상태 답에 lock), 새 확장이 스스로 신청하면 안 함. 하루 한 번 · 발주 전송 뒤에 · 실패해도 전송과 상관없음. 네 자리 번호는 배지에 보임 → 폰에서 같은 번호를 보고 승인
  let pairing = false, asked = "", denyAt = 0, denyId = null;
  const pair = async (now) => {
    const D = today(); if (!lock || !TK || pairing || window.__gwMark || (asked === D && !now)) return; pairing = true;
    try {
      const x = LS.get("gwPair") || {}, h = await sha(TK), t = Date.now(); if (!h) return;
      if (x.day === D && x.h === h.slice(0, 8) && !(now && t - x.at > 25 * 60e3)) { asked = D; return; }
      const code = GWC.str(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, "0"), j = await post({ action: "pair", role: "pc", h, code, name: "매장 PC" }, 12e3, 1);
      asked = D; LS.set("gwPair", { day: D, h: h.slice(0, 8), code, st: j.ok ? j.st : "", at: t }); badge();
    } finally { pairing = false; }
  };
  // 잠금이 켜졌는데 이 PC가 등록 안 됨: 번호를 보이고 신청. 등록된 다른 창이 받을 수도 있으니 30초 넘게 그대로 기다릴 때만 폰에 알림
  const denied = async () => {
    state = "이 PC가 아직 등록되지 않음"; lock = lock || "on"; await pair(1).catch(() => {});
    const p = (await get()).misPush || {}, x = LS.get("gwPair") || {}; if (p.date !== today() || p.status !== "pending") return; if (denyId !== p.id) { denyId = p.id; denyAt = Date.now(); }
    if (Date.now() - denyAt >= 30e3) await post({ action: "merge", key: "misPush", patch: stopped("pair", `매장 PC가 아직 등록되지 않아 못 넣었어요 · MIS에 아무것도 안 넣었어요\n폰 발주앱 설정 › 기기 등록에서 매장 PC${x.st === "wait" ? `(번호 ${x.code})` : ""}를 승인하고 다시 보내 주세요`), if: { id: p.id, status: "pending" } });
  };

  // ---------- 확인 되풀이 ----------
  let busy = false, kicked = false, fails = 0, beatAt = 0, aliveAt = Date.now(), miss = 0;
  // 한 번에 하나만. 시트가 답을 못 주면 2.5초 뒤 다시 (이어서 네 번까지, 그 뒤로는 20초마다)
  const work = async (f) => {
    if (busy) return; busy = true;
    try {
      await f(); last = Date.now(); fails = 0; if (/시트 연결|가게 키|등록되지/.test(state)) state = "대기 중";
      if (state === "대기 중" || /완료|확인 필요/.test(state)) badge();
      pair().catch(() => {});
    } catch (e) {
      const m = (e && e.message) || ""; if (m === "lock") await denied().catch(() => {}); else if (m !== "auth") state = "시트 연결 안 됨"; badge();
      if (!/^(auth|lock)$/.test(m) && fails++ < 4) setTimeout(tick, m === "result" ? 5000 : 2500);
    } finally { busy = false; if (kicked) { kicked = false; kick(); } }
  };
  const tick = () => work(async () => {
    const db = await get(), p = db.misPush, W = find(window.top), now = !!p && p.date === today(); last = Date.now();
    // 대기 창(1분 확인)에서도 2분마다 기록되게 (3분이면 폰이 "연결 안 됨"으로 깜빡임)
    if (Date.now() - beatAt >= 110000) { beatAt = Date.now(); post({ action: "set", key: "misAgent", value: { at: Date.now(), grid: !!W, ver: VER, auto: QUIET } }).catch(() => {}); }
    miss = W ? 0 : miss + 1;
    if (QUIET && miss >= 6) { location.reload(); return; }
    if (now && p.status === "pending") await runJob(p);
    else if (held && p && p.id === held.id) await sendHeld(); /* 결과를 못 적었던 전송 → 다시 적음 */
    else if (now && p.by === ME && /^(running|cancel)$/.test(p.status) && filled !== p.id) await runJob(p, true); /* 내가 맡은 것으로 남아 있는데 이 탭은 쉬는 중: 맡기 응답이 끊겨 시작도 못 한 전송 → 지금 넣음 (넣기를 시작했던 전송은 다시 넣지 않음) */
    else { job = held = null; if (srvNew && now && idleCancel(p)) await post({ action: "merge", key: "misPush", patch: stopped("cancel", CANCEL0), if: { id: p.id, status: "cancel" } }); }
    // MIS 로그인 유지: 10분마다 지금 화면 주소를 다시 요청 (화면은 안 바뀜)
    if (W && Date.now() - aliveAt > 600000) { aliveAt = Date.now(); fetch(W.location.href, { credentials: "include" }).catch(() => {}); }
  });
  // 확장이 깨움(__misKick): 상태를 먼저 읽지 않고 바로 맡으러 감. 하는 일이 있으면 끝나자마자
  const kick = () => { if (busy) kicked = true; else if (srvNew === false) tick(); else work(() => runJob(null)); };

  // ---------- mis.js 받기 ----------
  //  판 목록(gw-rel.json)이 있으면 받은 글의 지문(sha256)을 견줌: 다르면 0.7초 뒤 한 번 더(올리는 중이면 앞 판도 됨), 그래도 다르거나 깨졌으면 지난 정상본(이 브라우저에 남겨 둔 것) (12/31 GA-28: 예전엔 반쯤 받은 파일도 그대로 돌렸음)
  //  판 목록이 없거나 못 받으면 예전처럼 그대로 받아 씀. had = 새 확장이 미리 넣어 둔 확인한 판 (마지막 기댈 곳)
  const had = window.__misFill; let scr = "", cfg = (LS.get("gwCfg") || {}).cfg || {};
  const runText = (text) => {
    const s = document.createElement("script"), was = window.__misFill; window.__misRan = 0; s.textContent = "window.__misRan=1;\n" + text;
    try { Object.defineProperty(s, "src", { value: withKey(PAGES + "mis.js?agent=1&t=" + Date.now()), configurable: true }); } catch (e) { return false; } /* mis.js 는 제 주소의 agent=1 을 보고 '바로 실행하지 않음'을 정함 */
    try { (document.body || document.documentElement).appendChild(s); s.remove(); } catch (e) {}
    return window.__misRan === 1 && typeof window.__misFill === "function" && window.__misFill !== was;
  };
  const tag = () => new Promise((ok, no) => {
    const s = document.createElement("script");
    s.charset = "utf-8";
    s.src = withKey(PAGES + "mis.js?agent=1&t=" + Date.now());
    s.onload = () => { s.remove(); ok(); };
    s.onerror = () => { s.remove(); no(new Error("load")); };
    (document.body || document.documentElement).appendChild(s);
  });
  const loadFill = async () => {
    const can = typeof crypto === "object" && !!crypto.subtle && typeof TextDecoder === "function", at = () => "?t=" + Date.now(); let bad = false;
    const kept = () => { const g = LS.get("gwMis"); if (g && g.text && runText(g.text)) { scr = "last"; return true; } if (typeof had === "function") { window.__misFill = had; scr = "ext"; return true; } return false; };
    for (let i = 0; can && i < 2; i++) {
      if (i) await sleep(700);
      const bufQ = ask(PAGES + "mis.js" + at(), {}, 12e3, (r) => r.arrayBuffer()).catch(() => null), rel = await ask(PAGES + "gw-rel.json" + at(), {}, 2500).catch(() => null), want = GWC.str(((rel && rel.files) || {})["mis.js"]); if (!want) break;
      const buf = await bufQ, h = buf ? await sha(buf) : "", ok = !!h && (h === want || (i > 0 && h === (rel.prev || {})["mis.js"])); bad = !ok; if (!ok) continue;
      const text = new TextDecoder().decode(buf); if (runText(text)) { scr = i ? "rel2" : "rel"; if ((LS.get("gwMis") || {}).sha !== h) LS.set("gwMis", { sha: h, at: Date.now(), text }); return; } break; /* 화면이 글 넣기를 막음 → 주소로 */
    }
    if (bad && kept()) return;
    try { await tag(); scr = "tag"; } catch (e) { if (!kept()) throw e; }
  };
  // 계획 파일의 멈춤 설정(cfg: 처음 보는 확인창·단위 다름 … 에서 멈출지) — 뒤에서 받아 둠. 못 받으면 지난번 것, 그것도 없으면 모두 '알리기만'
  const cfgNow = () => { ask(PAGES + "gw-plan.json?t=" + Date.now(), {}, 8e3, (r) => r.json()).then((j) => { const a = Array.isArray(j) ? j : GWC.isObj(j) && GWC.isObj(j.cfg) ? [{ kind: "cfg", cfg: j.cfg }] : null; if (!a) return; cfg = Object.assign({}, ...a.filter((x) => GWC.isObj(x) && x.kind === "cfg" && x.off !== 1 && GWC.isObj(x.cfg)).map((x) => x.cfg)); LS.set("gwCfg", { at: Date.now(), cfg }); }).catch(() => {}); };
  // 켤 때 받은 mis.js가 5초 안쪽이면 그대로 씀 (예전엔 켤 때 한 번 · 맡을 때 또 한 번 받음)
  let fillQ = null, fillAt = 0;
  const fillNow = () => { if (!fillQ || Date.now() - fillAt > 5000) { fillAt = Date.now(); fillQ = loadFill(); fillQ.catch(() => { fillQ = null; }); cfgNow(); } return fillQ; };

  if (typeof window.addEventListener === "function") window.addEventListener("pagehide", bye);
  const boot = fillNow(), on = () => { setInterval(tick, WARM ? 60000 : 20000); window.__misKick = kick; };
  // 확장이 전송 때문에 연 창이면 mis.js를 받는 것과 동시에 맡으러 감 (그 밖에는 예전처럼 mis.js를 받은 뒤 첫 확인)
  if (EAGER) { beatAt = Date.now(); /* 살아 있음 기록은 확장이 적는 중 → 첫 2분은 안 적음 (시트 쓰기 줄을 비워 둠) */ work(() => runJob(null)); }
  boot.then(
    () => { badge(); if (!EAGER) tick(); on(); say("발주앱 자동 대기를 켰어요.\n이 탭은 주문등록 화면으로 열어 두세요 (닫거나 새로고침하면 꺼져요)."); },
    () => { if (!EAGER) window.__misAgent = false; else on(); say("자동입력 스크립트를 못 불러왔어요. 인터넷 연결을 확인해 주세요."); });
})();
