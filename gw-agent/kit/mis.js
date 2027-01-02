// MIS 주문등록 화면에 발주앱의 오늘 발주수량을 넣고 저장까지 하는 스크립트 (북마크 버튼에서 불러옴)
//  1) 넣을 목록: 폰이 보낸 그대로(misPush.req). 목록을 안 싣는 옛 폰·북마크만 시트의 오늘 발주칸(input.YYYY-MM-DD)
//  2) 넣기 전 확인(깨진 목록 · 이상한 수량 · 다른 매장 · 마감) → 주문그룹(온세물류·새싹농산 …)을 차례로 열어 품목코드로 주문수량(QT_ORDER)을 넣고 [저장]
//  3) 저장 뒤 그룹을 다시 불러와 하나씩 견주고 결과를 알려줌. '저장됨'은 다시 읽어 같은 것을 본 품목만
//  MIS 쪽 함수: fn_Search(그룹코드) = 그룹 열기, fn_Save() = 저장, search_Length > 0 = 주문 가능 시간 지남
//  자동 대기(mis-agent.js)가 불러오면 바로 실행하지 않고 window.__misFill(true)만 만들어 둠 → 폰에서 [MIS로 보내기] 누르면 확인창 없이 실행하고 결과를 돌려줌
//  칸마다 어떻게 할지(넣기·MIS 따라가기·그대로 두기)와 넣기 전 확인은 모두 GWC(order-src/gw/core)에서만 정함
(() => {
var GWV = "2.0.3";
/* <GW_CORE 00 10 20 30 72> 자동으로 넣은 글: order-src/gw/core 를 고치고 python3 tools/gw_core.py (직접 고치지 말 것) */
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
return { DAY, KST, isObj, arr, str, pad2, UNIT, num, n0, utc, isDay, addDay, diffDay, dow, DOW, days, md, mdw, day, DAY_S, dayNo, kst, hhmm, toMin, minT, atK, hash, nums, quant, med, mad, comma, man, pct, dur, josa, tidy, mask, CODES, RULES, DOWN, HUMAN, code, codeOf, advice, retryIn, DEADLINE, reqText, req, reqBad, cell, knownNext, zeroOf, ranges, check, LIVE, guardPush, DLG_OK, DLG_BAD, DLG_NOTE, dlg, leftMin, match, matchSay, pushSay, KIND_T, kindT, verdict, dedupe, rowsSig, guardDay, covers, band, track, rel, REL_T, REL_LO, learnRel, odd, print, printDiff, settle, sheetAns, noAt, reqOf, itemCode, itemAlts, pushList, pushKnown, pushSeen, misCode, misQ, misSum, pushGroup, pushWhy, adoptPatch, pushStore, pushDate, pushCols, rowDiff, RES_K, resCut };
})();
/* </GW_CORE> */
// 가게 키 (시트가 잠겨 있으면 필요): 자동 대기가 넣어 주면 주소의 k=, 북마크면 이 MIS 브라우저에 저장해 둔 값
let KEY = ""; try { KEY = new URL(document.currentScript.src).searchParams.get("k") || ""; } catch (e) {}
try { if (KEY) localStorage.setItem("orderAppKey", KEY); else KEY = localStorage.getItem("orderAppKey") || ""; } catch (e) {}
const STORE = ["1345090", "수원"]; /* 우리 매장 코드 · 이름 */
const LS = { get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// 시트에 묻기: 시간 제한. 못 받음·HTML·깨진 답은 null (예전엔 '발주 없음'과 구별이 안 됐음)
const ask = async (url, ms) => {
  const c = typeof AbortController === "function" ? new AbortController() : null; let t;
  try { const j = await Promise.race([fetch(url, c ? { signal: c.signal } : undefined).then((r) => (r.ok === false ? null : r.json())), new Promise((ok) => { t = setTimeout(() => { ok(null); if (c) c.abort(); }, ms); })]); return GWC.isObj(j) ? j : null; } catch (e) { return null; } finally { clearTimeout(t); }
};
// 주문등록 표가 있는 프레임 찾기 (MIS는 프레임 안에 프레임)
// MIS 탭(주문현황·주문등록 …)마다 프레임이 있고 주문현황에도 dataGrid1이 있음 → 주문그룹 버튼(#custBtn)이 있는 주문등록 프레임을 고름
const find = (top) => {
  const all = [];
  const walk = (w) => { try { if (w.jQuery && w.document.getElementById("dataGrid1")) all.push(w); for (let i = 0; i < w.frames.length; i++) walk(w.frames[i]); } catch (e) {} };
  walk(top);
  const has = (w, sel) => { try { return !!w.document.querySelector(sel); } catch (e) { return false; } };
  return all.find((w) => has(w, "#custBtn input.btn_basic")) || all.find((w) => typeof w.fn_Save === "function" && has(w, "#custBtn")) || all.find((w) => typeof w.fn_Save === "function") || null;
};
const loginPage = (w) => { try { if (w.document.querySelector('input[type="password"]')) return true; for (let i = 0; i < w.frames.length; i++) if (loginPage(w.frames[i])) return true; } catch (e) {} return false; };
// MIS 함수가 window.event(키보드인지)를 보므로, 우리 작업도 이벤트 안에서 실행
const inEventOf = (W) => (fn) => {
  let res, err; const run = () => { try { res = fn(); } catch (e) { err = e; } };
  const h = new W.Function("run", "return function () { run(); };")(run); // MIS 프레임 쪽 함수여야 그 프레임의 event가 잡힘
  W.document.addEventListener("x-appfill", h); W.document.dispatchEvent(new W.Event("x-appfill")); W.document.removeEventListener("x-appfill", h);
  if (err) throw err; return res;
};
// 주문그룹 버튼: <input value="온세물류" onclick="fn_Search('46492')">
const groupsOf = ($) => $("#custBtn input.btn_basic").toArray().map((el) => { const m = /fn_Search\('([^']+)'\)/.exec(el.getAttribute("onclick") || ""); return m ? { code: m[1], name: el.value.trim() } : null; }).filter(Boolean);
// 12/11 속도: 자동 대기가 전송을 맡는 동안(1~2초) 첫 주문그룹을 미리 열어 둠 — 조회만(fn_Search). 넣기(fill)가 그 그룹부터 열면 다시 부르지 않고 끝나길 기다림
//  첫 그룹 = 지난 전송 때 처음 연 그룹(이 PC에 기억), 없으면 온세물류·새싹농산 중 버튼 순서로 첫째. MIS 알림창은 넣을 때처럼 모아 둠(자동 창이 알림창에 멈추지 않게) · 8초 안에 넣기가 안 오면 되돌림
window.__misPreopen = () => {
  try {
    const W = find(window.top);
    if (!W || W.__appFillRunning || W.__appPre || GWC.n0(W.search_Length) > 0 || typeof W.fn_Search !== "function") return false;
    const $ = W.jQuery, btns = groupsOf($);
    let was = ""; try { was = localStorage.getItem("appFillFirst") || ""; } catch (e) {}
    const first = btns.find((x) => x.code === was) || btns.find((x) => x.name === "온세물류" || x.name === "새싹농산");
    if (!first) return false;
    const pre = { code: first.code, at: Date.now(), before: $("#dataGrid1").datagrid("getRows"), notes: [], alert: W.alert, confirm: W.confirm };
    const back = () => { if (W.__appPre === pre) { W.__appPre = null; W.alert = pre.alert; W.confirm = pre.confirm; } };
    W.alert = (m) => { pre.notes.push(String(m)); }; W.confirm = (m) => { pre.notes.push(String(m)); return true; };
    W.__appPre = pre;
    setTimeout(back, 8000);
    try { inEventOf(W)(() => W.fn_Search(first.code)); } catch (e) { back(); return false; }
    return true;
  } catch (e) { return false; }
};
const fill = async (auto) => {
  const rq = auto ? window.__misReq || null : null; window.__misReq = null; /* 자동 대기가 넘긴 이 전송 { p: misPush 전체, cfg: 계획 파일의 멈춤 설정 }. 옛 자동 대기는 안 넘김 → 시트의 misPush */
  const cfg = (rq && rq.cfg) || {}, stop = (text) => ({ ok: false, code: GWC.code(text), text, sv: GWV });
  const API = "https://script.google.com/macros/s/AKfycbw56Q_Q3m0ZyZSHlAlRru2MZZ4-Lqj4tvfXFOfhH_YLi4HOiLn9Cj2yEbARK9LTk00t5Q/exec";
  const now = new Date(), TODAY = `${now.getFullYear()}-${GWC.pad2(now.getMonth() + 1)}-${GWC.pad2(now.getDate())}`;

  const W = find(window.top);
  if (!W) return stop(loginPage(window.top) ? "MIS가 로그인 화면으로 나옴 → 매장 PC에서 MIS를 다시 열어 주세요" : "MIS [주문등록] 화면이 아니에요. 메뉴에서 주문등록을 열어 두세요.");
  const $ = W.jQuery, g = $("#dataGrid1");
  if (W.__appFillRunning) return stop("이미 입력 중이에요.");
  const shut = GWC.n0(W.search_Length) > 0, SHUT = "지금은 MIS 주문 가능 시간이 아니에요.";
  if (shut && !auto) return stop(SHUT);

  // 앱 자료. 12/5 속도: 필요한 칸만(keys=, 옛 서버는 전체를 줌) · 자동 대기가 미리 받아 둔 것(__misDb, 20초 안)이 있으면 그대로 씀. 12초 안에 답이 없거나 깨진 답이면 3번까지
  const KEYS = [...(auto && !rq ? ["misPush"] : []), "input." + TODAY, "master.foh", "master.order", "misKnown"].join(",");
  const load = async () => { let j = null; for (let i = 0; i < 3; i++) { if (i) await sleep(i * 700); j = await ask(API + "?api=1&keys=" + encodeURIComponent(KEYS) + "&t=" + Date.now() + (KEY ? "&k=" + encodeURIComponent(KEY) : ""), 12e3); if (GWC.sheetAns(j) !== "err") break; } return j; };
  const pre = window.__misDb; window.__misDb = null;
  let j = pre && pre.j && pre.j.ok && Date.now() - pre.at < 20e3 ? pre.j : await load();
  // 시트가 잠겨 있는데 키가 없거나 틀리면: 북마크(사람)일 땐 한 번 물어보고 저장, 자동일 땐 알림
  if (GWC.sheetAns(j) === "auth") { if (auto) return stop("가게 키가 필요해요 (확장 창에서 입력)"); const v = prompt("발주앱 가게 키를 입력해 주세요 (이 PC에 저장돼요)"); if (!v) return null; KEY = v.trim(); try { localStorage.setItem("orderAppKey", KEY); } catch (e) {} j = await load(); }
  if (GWC.sheetAns(j) === "auth") return stop("가게 키가 맞지 않아요");
  if (GWC.sheetAns(j) || !GWC.isObj(j.data)) return stop("발주앱 데이터를 못 불러왔어요. 인터넷 연결을 확인해 주세요.");
  const db = j.data, dp = db.misPush, p = rq ? rq.p : auto && dp && dp.date === TODAY && /^(pending|running)$/.test(dp.status || "") ? dp : null;

  // 이 전송의 목록. 깨졌거나 오늘 것이 아니면 아무것도 안 넣음
  const R = GWC.reqOf(p), CHECK = R.mode === "check", broke = R.req ? GWC.reqBad(R.req, TODAY) : "";
  if (R.mode && !CHECK) return stop("요청이 깨져 아무것도 안 넣었어요 (대조인지 전송인지 알 수 없음) → 다시 보내 주세요");
  if (shut && !CHECK) return stop(SHUT);
  if (broke) return stop(`${GWC.isDay(R.req.day) && R.req.day !== TODAY ? "날짜가 달라" : "요청이 깨져"} 아무것도 안 넣었어요 (${broke}) → 앱을 새로고침하고 다시 보내 주세요`);
  const master = [...(((db["master.foh"] || {}).rows) || []), ...(((db["master.order"] || {}).rows) || [])]; // 11/19: 앱 FOH 발주 탭 품목(master.foh)도 같이 넣음
  if (!master.length && !R.req) return stop("발주앱 데이터를 못 불러왔어요 (품목표가 비어 있음) → 다시 보내 주세요");
  // 지난번에 앱과 MIS가 맞았던 값: 시트 것과 이 PC에 남긴 것을 품목마다 골라 합침 (결과를 시트에 못 적고 끝난 전송도 잊지 않게)
  const S = GWC.pushList({ req: R.req, inp: db["input." + TODAY], master, day: TODAY, known: GWC.pushKnown(db.misKnown, LS.get("gwKnown"), TODAY) }), list = S.lines.filter((l) => !l.z), zero = S.lines.filter((l) => l.z);
  if (!S.lines.length) return stop(S.nocode.length ? `품목코드가 없는 품목뿐이라 못 넣었어요: ${S.nocode.join(", ")}` : `발주앱에 오늘(${TODAY.slice(5)}) 발주수량이 없어요.`);

  // 넣기 전 확인. 맞을 수가 없는 수량(음수·소수·999 넘음·못 읽음)은 멈춤 · 평소와 다른 것은 넣고 알림 (사람이 보고 보낸 것(okd)은 빼고)
  const okd = GWC.arr(R.req && R.req.okd).map(String), C = GWC.check(S.raw, { ranges: (R.req && R.req.rg) || {} }), lim = cfg.limits || {}, say = (x) => `${x.name} ${x.q} · ${x.why}`;
  const odd = C.warn.filter((x) => !okd.includes(x.code) && (x.k !== "big" || (R.req && R.req.rg))).concat(list.filter((l) => lim[l.code] > 0 && l.q > lim[l.code] && !okd.includes(l.code)).map((l) => ({ ...l, why: `정해 둔 최대 ${lim[l.code]}개를 넘음` })));
  if (!CHECK && (C.stop.length || (cfg.warnBlock === 1 && odd.length))) return stop(`수량이 이상해 멈췄어요 · MIS에 아무것도 안 넣었어요\n${[...C.stop, ...odd].map(say).join("\n")}\n앱에서 확인하고 다시 보내 주세요`);
  const warn = CHECK ? [] : odd.map(say); if (R.old) warn.push(`${R.old} → 목록 대신 지금 앱 수량을 넣음`);
  const led = Object.values(S.led), on = led.filter((q) => q > 0).length; /* MIS를 따라간 칸은 옛 폰이 아직 모를 수 있음 → 그만큼의 차이는 말하지 않음 */
  if (p && !R.req && p.n != null && (+p.n < S.n - on || +p.n > S.n + led.length - on)) warn.push(`폰은 ${p.n}개를 보냈는데 앱에는 ${S.n}개`);

  // 매장·주문일 (화면에서 읽을 수 있을 때만)
  let boxes = []; try { boxes = [...W.document.querySelectorAll("input,select")].map((e) => ({ f: e.name || e.id || "", v: e.value })); } catch (e) {}
  const storeOf = (more) => { const x = GWC.pushStore(boxes.concat(more), STORE[0], STORE[1]); return x ? `다른 매장(${x}) 화면이라 넣지 않고 멈췄어요 → MIS에서 ${STORE[1]} 매장을 고르고 다시 보내 주세요` : ""; };
  const other = storeOf([]), day = GWC.pushDate(boxes, TODAY); if (other) return stop(other); if (day) warn.push(`화면의 주문일이 ${GWC.mdw(day)}로 보임 · MIS에서 확인`);
  const groups = groupsOf($);
  if (!groups.length) return stop("주문그룹 버튼을 못 찾았어요. 매장을 먼저 선택해 주세요.");
  if (typeof W.fn_Search !== "function" || (!CHECK && typeof W.fn_Save !== "function")) return stop("MIS 저장 버튼을 못 찾았어요 (화면 모양이 바뀜) → 오늘은 MIS에 직접 넣어 주세요");
  // 11/12 KM: 온세물류·새싹농산(+ 오늘 앱 업체)만 열어 봄 — 예전엔 모든 그룹을 열어 느렸음. 나머지 그룹은 못 찾은 품목이 있을 때만 엶
  //  12/31: 앱에서 지운 품목의 업체 그룹도 엶(예전엔 안 열어 지운 발주가 MIS에 남았음) · 지난번에 넣은 품목이 앱에서 흔적 없이 사라진 업체도 봐서 알림(S.look)
  const MAIN = new Set(["온세물류", "새싹농산", ...S.lines.map((l) => l.v), ...S.look]);
  const order = groups.filter((x) => MAIN.has(x.name)), extra = groups.filter((x) => !MAIN.has(x.name)), back = [];
  try { localStorage.setItem("appFillFirst", (order[0] || extra[0]).code); } catch (e) {} /* 다음 전송 때 미리 열 첫 그룹 */

  // MIS 알림창·확인창: 작업하는 동안 확인은 자동으로 "예", 글은 모두 모아 끝에 보여줌(처음 보는 것·안 되는 것). cfg.dlgBlock = 1 이면 처음 보는 확인창에서 '아니오'로 멈춤 — 사람이 글을 보고 1시간 안에 다시 보내면 '예'
  //  12/11: 첫 주문그룹을 미리 열어 둔 것(__appPre)이 있으면 알림창은 그때부터 모으는 중 → 원래 알림창은 거기에 있음
  const pre0 = W.__appPre || null, origAlert = pre0 ? pre0.alert : W.alert, origConfirm = pre0 ? pre0.confirm : W.confirm;
  const D = LS.get("gwDlg") || {}, heard = {}; let hold = "", said = [];
  const hear = (text, yn) => {
    const d = GWC.dlg(text, D.known); if (!d.key) return true; said.push(d.t); if (d.k !== "ok" && !heard[d.key]) heard[d.key] = d;
    if (!yn || cfg.dlgBlock !== 1 || !/^(new|bad)$/.test(d.k)) return true;
    D.ask = D.ask || {}; if (Date.now() - (D.ask[d.key] || 0) < 36e5) return true;
    D.ask[d.key] = Date.now(); LS.set("gwDlg", D); hold = hold || d.t; return false;
  };
  const quiet = () => { if (pre0) { if (W.__appPre === pre0) W.__appPre = null; pre0.notes.forEach((t) => hear(t)); } W.alert = (m) => { hear(m); }; W.confirm = (m) => hear(m, 1); };
  const loud = () => { W.alert = origAlert; W.confirm = origConfirm; };
  // EasyUI 메시지 창(comnMsg)이 뜨면 [확인]을 눌러 닫음 (버튼이 둘이면 묻는 창)
  const clickMessager = () => {
    let n = 0;
    $(".messager-window:visible, .panel.window:visible").each(function () {
      const body = $(this).find(".messager-body"), btns = $(this).find(".messager-button .l-btn, .dialog-button .l-btn"), yes = body.length ? hear(body.text(), btns.length > 1) : true;
      const btn = yes ? btns.first() : btns.eq(1); if (btn.length) { btn[0].click(); n++; }
    });
    return n;
  };

  const prog = (m, x) => { try { if (typeof window.__misProg === "function") window.__misProg(m, x); } catch (e) {} }; // 폰 로딩바 위 글 + 전송 일지(x: pend 넣으려는 값 · got 확인한 값 · kn 지난 대조값 · names 품목 이름)
  // 12/9 KM "발주전송 오류있으면 전송취소 버튼" → "보내는 중만 멈추기": 폰이 취소하면(자동 대기의 __misCancel) 다음 주문그룹을 열기 전·넣기 전에 멈춤. 이미 저장한 그룹은 그대로
  //  12/11 속도: 자동 대기(7~)가 뒤에서 지켜보다 세운 깃발(__misCancelNow)이 있으면 그것만 봄 — 예전엔 물어볼 때마다 시트를 읽어 2초씩 걸림(한 번 전송에 3번)
  const stopAsked = async () => { try { if (typeof window.__misCancelNow === "function") return !!window.__misCancelNow(); return typeof window.__misCancel === "function" && !!(await window.__misCancel()); } catch (e) { return false; } };
  prog(CHECK ? `발주 ${list.length}개 · MIS와 견주기 시작` : `발주 ${list.length}개 확인 · MIS에 넣기 시작`);
  if (!auto && !origConfirm.call(W, `발주앱 오늘(${TODAY.slice(5)}) 발주 ${list.length}개를 MIS에 넣고 저장할까요?\n\n${list.map((w) => `${w.v ? "[" + w.v + "] " : ""}${w.name}  ${w.q}`).join("\n")}${zero.length ? `\n\n앱에서 지워 0으로 바꿀 품목 ${zero.length}개: ${zero.map((w) => w.name).join(", ")}` : ""}${warn.length ? `\n\n확인해 주세요:\n${warn.join("\n")}` : ""}`)) return null;

  // 넣는 도중 MIS가 다른 화면(로그인 …)으로 바뀌면 12초를 기다리지 않고 바로 멈춤
  const gone = () => { let x = true; try { x = !W.document.getElementById("dataGrid1") || W.jQuery !== $; } catch (e) {} if (x) throw new Error("MIS 로그인이 풀렸거나 주문등록 화면이 바뀜"); };
  // 주문그룹 열기 → { rows, fresh }. fresh = 지금 줄이 '이번 조회로 새로 받은 줄'임을 확인함:
  //   ① 표의 줄 묶음(rows 배열)이 새것으로 바뀜(MIS가 응답을 받아 다시 채움) ② 조회 요청이 오가는 것을 봤고 오류 없이 끝남(끝나고 0.4초 조용)
  //   ③ 다른 그룹을 보다가 첫 줄이 이 그룹으로 바뀜(0.7초 뒤) ④ 묶음도 요청도 볼 수 없는 MIS면 예전처럼 시간으로(같은 그룹 3초)
  //  12/11: 예전엔 0.1초마다 보고 0.12초를 더 기다렸고, 같은 그룹을 다시 열 때(저장 확인)는 0.22초 뒤 그냥 읽어 '방금 화면에 넣은 줄'을 MIS 값으로 볼 수 있었음(조회가 실패·지연되면 저장 안 된 것을 저장됨으로 보고)
  //   → 같은 그룹은 ①·②로 확인될 때만 fresh. 끝까지(12초) 확인이 안 되면 fresh: false → 부른 쪽이 '저장 확인 못 함'으로 처리
  const tmF = { n: 0, ld: 0, sv: 0, how: [], re: 0, grp: [] }; // 걸린 시간(ms): 주문그룹 n번 여는 데 ld · 저장을 기다린 데 sv · how = 그룹마다 무엇으로 확인했나 · grp = 그룹마다 [이름, 신호, 여는·넣는·저장·확인 초] → 결과의 tm
  const active = () => { try { return ($.active || 0) > 0; } catch (e) { return false; } };
  const rowsNow = () => g.datagrid("getRows") || [];
  const isGrp = (rows, code) => rows.length > 0 && (rows[0].CD_GROUP == null || String(rows[0].CD_GROUP) === code);
  const idOk = (() => { try { return rowsNow() === rowsNow(); } catch (e) { return false; } })(); /* 표가 같은 줄 묶음을 그대로 주는 MIS일 때만 '묶음이 바뀜'을 믿음 (매번 새 묶음을 주면 못 씀) */
  const inEvent = inEventOf(W);
  // MIS 요청이 성공·실패로 끝난 횟수 (jQuery 전역 이벤트 · 넣는 동안만 달아 둠): 실패로 끝난 조회를 '다 불러옴'으로 보지 않게
  const ax = { ok: 0, err: 0, on: false, doc: null };
  const axOn = () => { try { const d = $(W.document), f = d.on || d.bind; f.call(d, "ajaxSuccess.appfill", () => { ax.ok++; }); f.call(d, "ajaxError.appfill", () => { ax.err++; }); ax.doc = d; ax.on = true; } catch (e) {} };
  const axOff = () => { try { if (ax.doc) (ax.doc.off || ax.doc.unbind).call(ax.doc, ".appfill"); } catch (e) {} };
  let pre1 = pre0, idSeen = false;
  const loadGroup = async (code, again) => { /* again = 저장 확인으로 다시 읽기만 함 */
    const t0 = Date.now(), p = pre1; pre1 = null;
    let before, ax0, sawAct = false, idle = 0, preWait = false, how = "";
    const search = () => { before = rowsNow(); ax0 = { ok: ax.ok, err: ax.err }; inEvent(() => W.fn_Search(code)); };
    if (p && t0 - p.at < 15e3) {
      if (p.code === code) { before = p.before; ax0 = { ok: -1, err: ax.err }; preWait = true; } /* 미리 열어 둔 그룹: 다시 부르지 않고 끝나길 기다림 (그 요청의 성공은 못 셌을 수 있음 → 오류만 봄) */
      else for (let t = 0; t < 100 && (active() || (rowsNow() === p.before && Date.now() - p.at < 3000)); t++) { await sleep(50); clickMessager(); } /* 다른 그룹을 미리 여는 중이면 끝난 뒤에 (두 조회가 겹치지 않게) */
    }
    if (before === undefined) search();
    const same = isGrp(before, code);
    for (let t = 0; t < 240 && !how; t++) {
      await sleep(50); gone(); clickMessager();
      const rows = rowsNow(), el = Date.now() - t0, act = active();
      if (act) { sawAct = true; idle = 0; } else if (!idle) idle = Date.now();
      /* 미리 열기의 조회가 안 먹힘: 2초가 지나도 줄 묶음이 그대로고 오가는 요청도 못 봄 → 직접 다시 부름 (예전엔 12초를 기다리다 이 그룹 품목을 통째로 못 찾음) */
      if (preWait && !sawAct && rows === before && Date.now() - p.at >= 2000) { preWait = false; tmF.re++; search(); continue; }
      if (act) continue;
      const still = Date.now() - idle, bad = ax.err > ax0.err, changed = idOk && rows !== before;
      /* 요청을 봤고 오류 없이 끝남. 묶음을 믿는 MIS에서는 성공으로 끝난 것을 센 때만 · 이 MIS가 조회 때 묶음을 바꾸는 것을 이미 봤으면(idSeen) 안 씀 — 조회와 상관없는 다른 요청이 끝난 것에 속지 않게 */
      const ended = sawAct && !bad && (idOk ? !idSeen && ax.on && ax.ok > ax0.ok && still >= 400 : !ax.on || ax.ok > ax0.ok);
      if (isGrp(rows, code)) how = changed ? "c" : ended ? "e" : !same && el >= 700 ? "g" : same && !idOk && !sawAct && !bad && el >= 3000 ? "t" : "";
      else if (!rows.length && still >= 400 && (changed || (sawAct && !idOk)) && !bad) how = "0"; /* 요청이 끝났는데 줄이 없음 = 빈 주문그룹 (예전엔 12초를 기다림) */
    }
    if (how === "c") idSeen = true;
    if (how && how !== "0" && !again) await sleep(80); /* 넣기 전에 화면이 자리 잡게. 읽기만 할 때는 안 기다림 */
    tmF.n++; tmF.ld += Date.now() - t0; tmF.how.push(how || "x");
    return { rows: rowsNow(), fresh: !!how, how: how || "x" };
  };
  // 저장 기다리기. 저장 요청이 오가는 것이 보였으면($.active) 끝나고 조용할 때까지, 안 보였으면 예전처럼 1.2초(알림창이 계속 뜨면 3초까지)
  //  요청이 아직 오가는 중이면 30초까지 더 기다림 — 저장이 끝나기 전에 다시 조회하면 저장 전 수량을 읽어 '안 들어감'으로 잘못 봄 (예전엔 길어도 3초 · 처음 고친 판은 6초)
  //  12/31 속도: 저장 요청이 성공으로 끝난 것을 세었으면 0.15초만 조용하면 됨 (못 세었으면 예전처럼 0.3초). 그래도 이르면 아래에서 한 번 더 읽음
  const waitSave = async (ax0) => {
    const t0 = Date.now(); let sawAct = active(), idle = 0;
    for (;;) {
      await sleep(50); gone();
      const el = Date.now() - t0, act = active(), clicked = clickMessager() > 0, sure = ax.ok > ax0.ok && ax.err === ax0.err;
      if (act) sawAct = true;
      if (act || clicked) idle = 0; else if (!idle) idle = Date.now();
      if (sawAct || sure ? (idle && Date.now() - idle >= (sure ? 150 : 300) && el >= (sure ? 250 : 500)) || el >= 30000 : (idle && el >= 1200) || el >= 3000) break;
    }
    tmF.sv += Date.now() - t0;
  };

  // 화면 지문: 첫 그룹이 열리면 칸 이름을 지난번과 견줌. 품목코드·주문수량 칸을 못 알아보면 넣기 전에 멈춤 · 그 밖에 달라진 것은 알리고 넣음 (cfg.printBlock = 1 이면 한 번 멈추고 보임)
  let F = null, PR = null, prNew = null;
  const look = (rows) => {
    if (F || !rows.length) return; const keys = Object.keys(rows[0]), was = LS.get("gwPrint"); let cols = [];
    try { [true, false].forEach((z) => { const f = g.datagrid("getColumnFields", z); if (Array.isArray(f)) f.forEach((k) => { const c = g.datagrid("getColumnOption", k); cols.push({ field: k, title: String((c && c.title) || "").replace(/<[^>]*>/g, " ") }); }); }); } catch (e) { cols = []; }
    const real = cols.length > 0; if (!real) cols = keys.map((k) => ({ field: k, title: "" }));
    const lost = [rows.some((r) => GWC.misCode(r)) ? "" : "품목코드", cols.some((c) => c.field === "QT_ORDER") || keys.includes("QT_ORDER") || (!real && !keys.some((k) => /^(QT_?ORD|ORD(ER)?_?(QT|QTY))/i.test(k))) ? "" : "주문수량"].filter(Boolean);
    const now = GWC.print(cols, {}), old = was && was.real === real ? was : null, names = groups.map((x) => x.name), diff = real && old && old.h !== now.h && !GWC.arr(old.hs).includes(now.h) ? GWC.printDiff(old, now) : "", grp = old ? names.filter((x) => !GWC.arr(old.grp).includes(x)) : [];
    F = GWC.pushCols(cols); PR = { h: now.h, n: cols.length, ...(lost.length ? { miss: lost } : {}), ...(diff ? { diff } : {}), ...(!old || old.h !== now.h ? { cols: now.cols } : {}), ...(!old || grp.length ? { grp: names } : {}) };
    prNew = { real, h: now.h, cols: now.cols, grp: [...new Set(GWC.arr(old && old.grp).concat(names))].slice(-40), hs: [...new Set(GWC.arr(old && old.hs).concat(now.h))].slice(-8) };
    if (lost.length) throw new Error(`주문등록 표에서 ${lost.join("·")} 칸을 못 찾음 (화면 모양이 바뀜) → 오늘은 MIS에 직접 넣어 주세요`);
    const o = storeOf(keys.filter((k) => /STORE|SHOP/i.test(k)).map((k) => ({ f: k, v: rows[0][k] }))); if (o) throw new Error(o);
    if (diff && cfg.printBlock === 1 && !CHECK && old.ask !== now.h) { LS.set("gwPrint", { ...old, ask: now.h }); throw new Error(`주문등록 화면 모양이 바뀜 (${diff}) → 괜찮으면 다시 보내 주세요`); }
    if (diff) warn.push(`주문등록 화면이 달라짐: ${diff}`); if (grp.length) warn.push(`새 주문그룹이 생김: ${grp.join(", ")}`);
  };

  const wait = {}, seen = {}, opened = {}, mute = [], report = [], bad = [], follow = [], keep = [], left = [], got = {}, fol = [], sure = {}, pend = {}, all = [], diffs = {};
  const res = { miss: [], adopt: [], zero: [], keep: [], left: [], nocode: S.nocode, warn, dlg: [], late: S.late };
  let done = 0, stopped = false, cut = false, why = "", unver = false, over = false, saves = 0, cur = null; /* cur = 저장을 눌렀는데 아직 확인하지 못한 { 그룹, 넣은 칸 } */
  S.lines.forEach((l) => { if (!CHECK || !l.z) wait[l.code] = l; });
  const known = (more) => GWC.pushSeen(S.K, TODAY, { ...got, ...sure, ...more }, pend, fol, Date.now()), base = GWC.isObj(db.misKnown) && db.misKnown.date === TODAY ? db.misKnown : {}, keepK = (k) => LS.set("gwKnown", { ...(k || known()), b: { q: base.q, p: base.p, u: base.u } }); /* b = 넣기 시작할 때의 시트 것 (GWC.pushKnown 이 봄) */
  // 11/28 KM "앱이 MIS를 따라가야지": MIS에서 직접 고친 값은 앱 발주칸도 그 값으로(adopt). fol = 따라갈 칸
  //  12/31: 자동 대기가 있으면 찾은 자리에서 바로 적고(__misAdopt) 적힌 뒤의 앱 칸을 돌려받음 — 넣는 일과 같이 가서 더 안 기다림. 그새 사람이 앱에서 또 고친 칸은 도장이 뒤라 안 바뀌어 돌아옴 → 따라간 것으로 안 침
  //   (예전엔 앱에서 고친 것을 지우거나, 앱 칸이 다른데도 '맞춰진 값'으로 적어 다음 전송이 사람이 MIS에서 고친 값을 덮었음)
  const inp0 = db["input." + TODAY], cellIs = (x, n) => GWC.str(((x.now || {})[n] || {}).o).trim(), took = (x) => x.ns.every((n, i) => cellIs(x, n) === (x.m > 0 && !i ? String(x.m) : ""));
  const patchOf = (a) => { const o = {}; a.forEach((x) => x.ns.forEach((n, i) => { o[n] = i ? 0 : x.m; })); return GWC.adoptPatch(o, inp0); };
  const lose = (x) => !!x.now && !took(x), folT = (x) => `${x.ns[0]} ${x.q || 0}→${x.m}`, doneN = () => done - fol.filter((x) => x.n && lose(x)).length, folNow = () => ({ fol: fol.filter((x) => !lose(x)).map(folT), saved: doneN(), total: list.length }); /* lose = 그새 앱에서도 고쳐 따라가지 못함 → 저장한 수에서 뺌 */
  const give = () => {
    const a = fol.filter((x) => !x.put); if (!a.length || typeof window.__misAdopt !== "function") return; prog("", folNow()); /* 창이 닫혀도 '앱 숫자가 바뀌었다'고 말할 수 있게 */
    const q = Promise.resolve(window.__misAdopt(patchOf(a))).then((inp) => {
      const g = {}; a.forEach((x) => { x.now = GWC.isObj(inp) ? inp : null; if (x.now && took(x)) { sure[x.code] = x.m; if (R.req || x.q != null) g[x.code] = x.m; } });
      if (!over) { if (Object.keys(sure).length) keepK(); prog("", { kn: known(), ...folNow(), ...(Object.keys(g).length ? { got: g } : {}) }); } /* 따라간 것도 바로 남김: 이 뒤에 창이 닫히거나 PC가 꺼져도 '맞춰진 값'을 앎 (안 남기면 그 뒤 사람이 MIS에서 고친 것을 앱 값으로 덮을 수 있음) */
    }, () => {}); a.forEach((x) => { x.put = q; });
  };
  const clash = (x, grp) => { if (x.q == null) warn.push(`${x.name}: 앱과 MIS(${x.m})가 서로 다르게 바뀜`); else { bad.push(`[${grp}] ${x.name} 앱 ${x.q} / MIS ${x.m} (보낸 뒤 앱도 바뀜 → 어느 쪽이 맞는지 보고 다시 보내 주세요)`); res.miss.push(`${x.name} 앱${x.q}/MIS${x.m}`); } };
  const noRead = (grp, todo) => { unver = true; todo.forEach((t) => { bad.push(`[${grp}] ${t.name} 앱 ${t.q} / MIS 저장 확인 못 함 (다시 불러오기 실패 → MIS에서 확인 후 다시 전송)`); res.miss.push(`${t.name} ${t.q} 저장 확인 못 함`); }); }; /* 화면에 넣어 둔 값을 MIS 값으로 읽고 '저장됨'으로 적지 않음 */
  W.__appFillRunning = true; quiet(); axOn();
  try {
    // 온세물류·새싹농산·오늘 앱 업체 그룹 → 제 업체에 없어 남은 품목은 봐 둔 그룹(back) → 나머지 그룹(extra)
    for (let grp; (grp = order.shift() || (Object.keys(wait).length ? back.shift() || extra.shift() : null)); ) {
      if (await stopAsked()) { stopped = true; break; }
      prog(`${grp.name} 주문그룹 ${CHECK ? "읽는" : "여는"} 중`);
      const t0 = Date.now(), ld = await loadGroup(grp.code), t1 = Date.now(); let t2 = t1, t3 = t1;
      if (!ld.fresh) { mute.push(grp.name); if (ld.rows.length || mute.length > 1) throw new Error(`${grp.name} 주문그룹을 새로 불러오지 못함 (MIS 응답 없음) → 다시 전송해 주세요`); continue; } /* 옛 줄을 보고 넣지 않음 */
      look(ld.rows);
      if (CHECK) { ld.rows.forEach((r) => { const c = GWC.misCode(r); if (c) all.push({ code: c, name: r.NM_ITEM || (S.row[c] || {}).name || c, qty: GWC.misQ(r.QT_ORDER) }); }); Object.keys(wait).forEach((k) => { if (all.some((r) => r.code === k || wait[k].alt.includes(r.code))) delete wait[k]; }); report.push(grp.name); continue; }
      const G = GWC.pushGroup({ rows: ld.rows, g: grp.name, S, wait, seen, later: (l) => order.some((x) => x.name === l.v) }); let sum = G.sum;
      if (G.put.length) back.push(grp); if (opened[grp.code]) G.keep = []; opened[grp.code] = 1;
      if (G.todo.length && (await stopAsked())) { stopped = true; break; } /* 넣기 전 → 이 그룹은 안 넣음 */
      G.follow.forEach((x) => { fol.push({ ...x, grp: grp.name, ns: S.who[x.line] || S.who[x.code] || [(S.row[x.code] || {}).name || x.name] }); }); give();
      const exp = {}, was = {}, off = new Set([...G.follow, ...G.clash].map((x) => x.code)); let miss = []; G.here.forEach((h) => { if (!off.has(h.at)) exp[h.at] = h; }); const need = (c) => (exp[c].z ? 0 : exp[c].q);
      if (G.todo.length) {
        prog(`${grp.name} ${G.todo.length}개 넣는 중`);
        const cells = rowsNow(); if (G.todo.some((t) => t.set.some((s) => GWC.misCode(cells[s[0]]) !== t.code))) throw new Error(`${grp.name} 표가 넣기 직전에 바뀜 (MIS 화면을 다른 곳에서 건드림) → 다시 전송해 주세요`); /* 12/11: 줄 번호로 넣으므로, 그 줄이 살펴본 품목 그대로일 때만 넣음 (다른 품목 줄에 수량이 들어가지 않게) */
        // 사람이 칸에 입력한 것처럼: 편집 시작 → 값 넣기 → 편집 끝 (MIS가 금액·입고일 다시 계산)
        G.todo.forEach((t) => t.set.forEach(([i, q]) => inEvent(() => {
          g.datagrid("beginEdit", i);
          const ed = g.datagrid("getEditor", { index: i, field: "QT_ORDER" });
          if (ed) { ed.actions.setValue(ed.target, q); g.datagrid("endEdit", i); }
          else { g.datagrid("cancelEdit", i); g.datagrid("updateRow", { index: i, row: { QT_ORDER: q } }); }
        })));
        G.todo.forEach((t) => { was[t.code] = { ...rowsNow()[t.i] }; pend[t.code] = t.q; });
        G.mine.forEach((c) => { if (!off.has(c) && !(c in pend)) got[c] = G.sum[c].q; }); /* 이미 같던 품목은 이 순간 맞춰진 값 (확인하기 전에 창이 닫혀도 잊지 않게 → 잊으면 그 뒤 앱에서 고친 값을 MIS 값으로 되돌림) */
        const kn = known(); keepK(); cur = { grp: grp.name, todo: G.todo }; /* 저장을 누르기 전에 먼저 적음: 창이 닫히거나 PC가 꺼져도 다음 전송이 '우리가 넣은 값'인 줄 알게 */
        G.here.forEach((h) => { delete wait[h.code]; }); said = [];
        prog(`${grp.name} 저장 중`, { pend: Object.fromEntries(G.todo.map((t) => [t.code, t.q])), kn, names: Object.fromEntries(G.todo.map((t) => [t.code, t.name])) });
        t2 = Date.now(); const ax0 = { ok: ax.ok, err: ax.err }; saves++; inEvent(() => W.fn_Save()); await waitSave(ax0); t3 = Date.now();
        // 저장됐는지: 그룹을 다시 불러와 대조. 다르면 MIS가 늦는 것일 수 있어 한 번 더 읽음
        prog(`${grp.name} 저장 확인 중`);
        for (let i = 0, ok = false; ; i++) {
          if (i) await sleep(700); const v = await loadGroup(grp.code, 1);
          if (!v.fresh || !v.rows.length) { if (!ok) { cur = null; noRead(grp.name, G.todo); } break; }
          ok = true; sum = GWC.misSum(v.rows); miss = Object.keys(exp).filter((c) => (sum[c] ? sum[c].q : 0) !== need(c)); if (!miss.length || i || hold || GWC.pushWhy(said)) break;
        }
        cur = null;
      } else G.here.forEach((h) => { delete wait[h.code]; });
      G.mark.forEach((c) => { seen[c] = grp.name; });
      const lost = new Set(unver ? G.todo.map((t) => t.code) : miss);
      /* 확인 안 된 품목은 '맞춰진 값'에 안 넣음 (늦게 저장됐을 수도, 안 됐을 수도 → 다음 전송은 앱 값을 넣음) */
      G.mine.forEach((c) => { if (exp[c]) { if (!lost.has(c)) { got[c] = need(c); delete pend[c]; } } else if (!off.has(c)) got[c] = G.sum[c].q; });
      keepK(); /* 확인한 값도 그룹마다 바로 (예전엔 끝에서만 → 넣다가 창이 죽으면 확인한 것을 잊어, 그 뒤 사람이 MIS에서 0으로 지운 칸에 또 넣었음) */
      if (!unver) miss.forEach((c) => {
        const h = exp[c], m = sum[c]; if (hold) { delete pend[c]; wait[h.code] = h; return; } /* '아니오'로 멈춰 저장을 안 함 */
        bad.push(`[${grp.name}] ${h.name} 앱 ${need(c)} / MIS ${m ? m.q : "없음"}`); res.miss.push(`${h.name} 앱${need(c)}/MIS${m ? m.q : 0}`);
      });
      // 보낸 뒤 앱도 바뀌고 MIS도 바뀜: 어느 쪽이 맞는지 알 수 없어 둘 다 그대로 두고 물어봄
      G.clash.forEach((x) => clash(x, grp.name));
      G.keep.forEach((x) => { keep.push(`[${grp.name}] ${x.name} ${x.m}`); res.keep.push(`${x.name} ${x.m}`); }); G.left.forEach((x) => { left.push(`[${grp.name}] ${x.name} ${x.m}`); res.left.push(`${x.name} ${x.m}`); });
      G.twin.forEach((x) => warn.push(`${x.name}: ${x.t}`));
      const ok = G.todo.filter((t) => !lost.has(t.code)), zs = ok.filter((t) => t.z), here = G.here.filter((h) => !h.z), n = here.filter((h) => !lost.has(h.at) && !G.clash.some((x) => x.code === h.at)).length;
      zs.forEach((t) => res.zero.push(`${t.name} ${t.m}→0`));
      if (F) ok.forEach((t) => GWC.rowDiff(was[t.code], sum[t.code] && sum[t.code].r, TODAY, F).forEach((d) => { if (t.q) (diffs[d] = diffs[d] || []).push(t.name); }));
      tmF.grp.push([grp.name, ld.how].concat([t1 - t0, t2 - t1, t3 - t2, Date.now() - t3].map((x) => Math.round(x / 100) / 10)));
      if (here.length || zs.length) report.push(`${grp.name}: ${[here.length ? `${n}/${here.length}개 저장${G.todo.length ? "" : " (이미 같음)"}` : "", zs.length ? `앱에서 지운 ${zs.length}개 0으로` : ""].filter(Boolean).join(" · ")}`);
      done += n; fol.forEach((x) => { if (x.grp === grp.name && here.some((h) => h.at === x.code)) x.n = 1; }); if (G.here.length) prog(`${grp.name} 저장됨 · 전체 ${doneN()}/${list.length}개`, { got: Object.fromEntries(Object.keys(exp).filter((c) => !lost.has(c)).map((c) => [c, need(c)])), ...folNow(), kn: known() });
      if (hold) { why = `처음 보는 MIS 확인창이 떠서 넣지 않고 멈췄어요: "${hold}"\n괜찮은 창이면 한 번 더 보내 주세요 (그때는 [예]를 눌러요)`; cut = true; break; }
      if (lost.size && !why) why = GWC.pushWhy(said); if (unver) { cut = true; break; } /* 다시 불러오기가 안 됨 → 다음 그룹은 안 엶 */
    }
  } catch (e) {
    cut = true; why = "중간에 멈춤: " + (e && e.message ? e.message : e); if (cur) noRead(cur.grp, cur.todo);
  } finally {
    loud(); axOff(); W.__appFillRunning = false;
  }

  const told = () => Promise.race([Promise.all(fol.map((x) => x.put)), sleep(3000)]), dumb = () => fol.filter((x) => x.put && !x.now); /* 보통은 넣는 사이에 이미 끝나 있음 */
  if (dumb().length) await told(); if (dumb().length && !stopped) { dumb().forEach((x) => { x.put = null; }); give(); await told(); } over = true; /* 못 적었으면 한 번 더: 적힌 것을 봐야 '맞췄다'고 할 수 있음 */

  // ---------- 결과 ----------
  //  앱 칸이 적힌 것을 아직 못 본 품목이 있으면(시트가 잠깐 안 됨) cells 로 넘김 → 자동 대기가 결과를 적기 직전에 한 번 더 적어 보고, 적힌 뒤의 앱 칸으로 결과를 다시 만듦(redo). 끝까지 못 보면 '맞춰진 값'(kn0)에 안 넣음
  const was0 = [bad, warn, res.miss].map((a) => [a, a.slice()]), done0 = done;
  const finish = (more) => {
    was0.forEach(([a, x]) => a.splice(0, a.length, ...x)); [follow, res.adopt, res.dlg].forEach((a) => { a.length = 0; }); done = done0; const due = [], adopt = {}, agree = {};
    fol.forEach((x) => {
      if (lose(x)) return clash({ ...x, name: x.ns[0], q: cellIs(x, x.ns[0]) || 0 }, x.grp);
      x.ns.forEach((n, i) => { adopt[n] = i ? 0 : x.m; }); agree[x.code] = x.m; if (!x.now) due.push(x); follow.push(`[${x.grp}] ${x.ns[0]} MIS ${x.m} (앱 ${x.q || 0} → ${x.m})`); res.adopt.push(folT(x));
    }); done = doneN();
    const rest = Object.keys(wait).map((k) => wait[k]), lost = cut || stopped ? [] : rest.filter((l) => !l.z), part = (t, a) => (a.length ? `\n\n${t}:\n${a.join("\n")}` : ""); let chk = null;
    if (!cut && !stopped) {
      if (mute.length && (CHECK || rest.length)) bad.push(`${mute.join("·")} 주문그룹을 새로 불러오지 못함 (MIS 응답 없음) → 다시 전송해 주세요`);
      else if (CHECK) {
        const items = {}, names = {}, alt = {}; list.forEach((l) => { items[l.code] = l.q; names[l.code] = l.name; alt[l.code] = l.alt; });
        chk = { ...GWC.match(items, all, { names, alt }), at: Date.now() }; ["diff", "miss", "extra"].forEach((k) => { chk[k] = chk[k].slice(0, 40); });
      } else rest.forEach((l) => { if (l.z) got[l.code] = 0; }); /* 모든 그룹을 봤는데 없는 품목 = MIS에 남은 발주가 없음 */
    }
    // 저장하고 보니 단위·입고일이 달라진 품목: 알림 (cfg.unitBlock = 1 이면 단위가 바뀐 것은 저장된 것으로 안 셈)
    Object.keys(diffs).forEach((d) => {
      const ns = diffs[d], t = `${ns.length > 2 ? `${ns[0]} 외 ${ns.length - 1}개` : ns.join(", ")} ${d}`;
      if (cfg.unitBlock === 1 && /^단위/.test(d)) { done -= ns.length; bad.push(`${t} · 저장된 단위가 바뀌어 실제 수량이 달라질 수 있음 → MIS에서 확인`); ns.forEach((n) => res.miss.push(`${n} ${d}`)); } else warn.push(`${t} (저장 뒤 달라짐)`);
    });
    const noCode = !R.req && S.nocode.length > 0; /* 새 폰은 보내기 전에 사람이 이미 봄 */
    const ok = CHECK ? !!chk : !stopped && !why && !bad.length && !lost.length && !noCode;
    (cut || stopped ? rest : lost).forEach((l) => res.miss.push(`${l.name} ${l.z ? "0으로 " : l.q + " "}${cut || stopped ? "안 넣음" : "못 찾음"}`));
    Object.keys(heard).forEach((k) => res.dlg.push(heard[k].t));
    if (ok) { /* 끝까지 잘된 뒤에만 배움: 이 확인창은 괜찮은 창 · 이 화면은 아는 화면 */
      if (!CHECK) { D.known = [...new Set(GWC.arr(D.known).concat(Object.keys(heard).filter((k) => heard[k].k === "new")))].slice(-60); LS.set("gwDlg", D); }
      if (prNew) LS.set("gwPrint", { ...prNew, at: Date.now() });
    }
    const head = stopped ? `⏹ 전송 취소함 · 폰에서 멈춤\n${saves ? "저장된 그룹은 그대로, 남은 품목은 안 넣음" : "MIS에 아무것도 안 넣었어요"}` : chk ? GWC.matchSay(chk).replace("MIS 최종 주문과", "MIS와") : ok ? "✓ 모두 저장됐어요"
      : "⚠ 확인 필요\n" + [why, cut && !saves && !CHECK ? "MIS에 아무것도 안 넣었어요" : "", ...bad, lost.length ? `MIS 주문그룹에서 못 찾은 품목 ${lost.length}개 (아래)` : "", noCode ? `품목코드가 없어 못 넣은 품목 ${S.nocode.length}개 (아래)` : ""].filter(Boolean).join("\n");
    const text = (head + "\n\n" + (CHECK ? (report.length ? `읽은 주문그룹: ${report.join(", ")}` : "") : report.join("\n")) +
      part(`MIS 기준으로 맞춤 ${follow.length}개 (MIS에서 직접 넣은 값 · 앱 발주칸도 이 값으로)`, follow) +
      part(`앱에 없는 품목의 MIS 발주 ${keep.length}개는 그대로 둠`, keep) +
      part(`앱 칸은 비었는데 MIS에 남아 있는 발주 ${left.length}개는 그대로 둠 (지우려면 앱에서 0을 넣고 다시 보내기)`, left) +
      part(`보낸 뒤 앱에서 바뀌어 안 넣은 품목 ${S.late.length}개 (넣으려면 다시 보내기)`, S.late) +
      part(`품목코드가 없어 못 넣은 품목 ${S.nocode.length}개`, S.nocode) +
      part(cut || stopped ? `안 넣은 품목 ${rest.length}개` : `MIS 주문그룹에서 못 찾은 품목 ${lost.length}개`, (cut || stopped ? rest : lost).map((l) => `${l.name} ${l.z ? "0으로" : l.q}`)) +
      part("확인해 주세요", [...new Set(warn)]) + part("MIS 안내", res.dlg.slice(0, 6))).trim();
    const code = ok ? "" : stopped ? "cancel" : hold ? "dialog" : [why, bad.join("\n"), lost.length ? "못 찾은 품목" : "품목코드가 없음"].map((t) => GWC.code(t)).filter((c) => c && c !== "unknown")[0] || "unknown";
    // 지난 대조값: kn = 이번까지 합친 것 · kn0 = MIS를 따라갔는지 아직 못 본 품목을 뺀 것(앱 칸까지 바뀐 것을 보기 전에는 '맞춰진 값'으로 안 적음) → 이 PC에는 kn0. 대조만 했으면 안 바꿈
    const kn0 = known(), kn = known(agree), unsure = {}, n = GWC.arr(S.lines).length; Object.keys({ ...kn.p, ...kn.u }).forEach((c) => { unsure[c] = 1; }); if (!CHECK && n && !more) keepK(kn0);
    return { ok, cancelled: stopped, code, text, sv: GWV, res: { ...GWC.resCut(res), ...(PR ? { print: PR } : {}) }, ...(chk ? { chk, saved: chk.same, total: chk.n } : { saved: done, total: list.length }),
      ...(CHECK ? { unsure: {}, adopt: {} } : { known: kn.q, unsure, adopt, cells: patchOf(due), kn, kn0, pend: Object.keys(pend).length, saves, ...(due.length ? { redo: (inp) => { due.forEach((x) => { x.now = inp; }); return finish(1); } } : {}) }), tm: { g: tmF.n, ld: Math.round(tmF.ld / 100) / 10, sv: Math.round(tmF.sv / 100) / 10, how: tmF.how.join("") + (idOk ? "" : "~") + (ax.on ? "" : "!") + (tmF.re ? "r" + tmF.re : ""), grp: tmF.grp.slice(0, 12) } };
  };
  return finish();
};
let called = false;
window.__misFill = (auto) => { called = true; return fill(auto); };
window.__misFill.v = GWV; /* 자동 대기가 봄: 대조만(mode check)·보낸 목록(req)을 아는 판인지 */
const run = () => fill(false).then((r) => { if (r) alert(r.text); }, (e) => alert("오류: " + (e && e.message ? e.message : e)));
if (/[?&]agent=1/.test((document.currentScript || {}).src || "")) return; // 자동 대기가 불러온 것
// 자동 대기가 켜졌던 탭에서 북마크를 눌러도 실행되게: 자동 대기가 바로 __misFill을 부르지 않으면 북마크로 보고 실행
if (window.__misAgentMode) { setTimeout(() => { if (!called) run(); }, 600); return; }
run();
})();
