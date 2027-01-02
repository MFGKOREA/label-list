// MIS 매출 가져오기: 크롬 확장(GW Agent)이 매출 요청 때 MIS 첫 화면에 넣어 줌 ([조회]만 누름, MIS에는 아무것도 저장하지 않음 — 폰 [MIS 전송]의 실사재고(stockreg)만 예외)
//  종류: gross·now(MiscellaneousReport) · menu(메뉴별 매출현황) · sets(Set판매현황) · orders·ordtoday(주문현황) · recv(입고현황) · xfer(매장간재고이동) · hour · linecheck · ledger · scout·stockscout · stockreg(1.실사재고등록에 넣기)
//  2.0.0 (12/31): 어느 종류든 같은 길로 감 — 화면 열기(openScreen) → 칸 고르기(GWC.pickCols) → 조회와 끝 가리기(ask·loader) → 날마다 견줘 쓰기(GWC.dayPlan·guardDay) → 결과(good·fail).
//   12/31 09:23~09:24 에 조회가 실패해 빈 표가 나온 것을 주문·입고·이동이 '0줄 성공'으로 적었음 → 표가 끝난 모양을 여섯 가지(rows·none·same·timeout·error·login)로 가려, 정말 읽은 것만 성공으로 적음
//  판단 규칙은 order-src/gw/core(GWC) 한 곳에 있고 여기는 화면을 만지는 일만 함. 고친 뒤: python3 tools/gw_core.py
//  어느 단계에서 막히면 그 화면의 칸 이름·표 머리글과 값의 '모양'만 salesDiag에 적어 둠 → 고칠 때 씀 (확장은 다시 설치할 필요 없음)
(async () => {
  if (window.__misSalesBusy) return; window.__misSalesBusy = true; // 대기 창에서는 같은 페이지에서 여러 번 실행됨
  var GWV = "2.0.4";
  /* <GW_CORE 00 10 30 73> 자동으로 넣은 글: order-src/gw/core 를 고치고 python3 tools/gw_core.py (직접 고치지 말 것) */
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
const MONEY_NOT = /전년|전월|전주|전일|작년|지난|대비|누적|누계|평균|목표|예상|예산|비율|율$|%|건수|수량|객수|고객|할인|취소|반품|qty|cnt|count/i;
const SCOLS = {
  gross: {
    day: { must: 1, n: "날짜", t: [/^(영업|매출|판매)?\s*일자$/, /^날짜$/, /^영업일$/], f: /^(sales?_?dt|dt_?sales?|yyyymmdd|date)$/i, like: /일자|날짜|date|영업일/i },
    gross: { must: 1, n: "Gross", t: [/^gross\s*sales$/i, /^gross$/i, /^총\s*매출(액)?$/, /^매출\s*합계$/], f: /^(am_)?gross(_sales)?$/i, like: /gross|총\s*매출|매출\s*합계|매출액/i, not: MONEY_NOT },
    total: { n: "Total Sales", t: [/^total\s*sales$/i, /^토탈\s*세일즈$/], f: /^(am_)?total_sales$/i, not: MONEY_NOT },
    net: { n: "순매출", t: [/^net\s*sales$/i, /^순\s*매출(액)?$/], f: /^(am_)?net_sales$/i, not: MONEY_NOT },
  },
  orders: {
    code: { must: 1, n: "품목코드", t: [/^품목\s*코드$/, /^상품\s*코드$/], f: /^(cd_?item|item_?cd|cd_?goods|goods_?cd|prod_?cd)$/i, like: /코드|_?cd$|^cd_?/i },
    qty: { must: 1, n: "주문수량", t: [/^주문\s*수량$/, /^발주\s*수량$/, /^수량$/], f: /^(qt_?order|qt_?ord|ord_?qty|qty_?ord|qty)$/i, like: /수량|qty|qt_/i, not: /단가|금액|합계|입고|취소|반품/ },
    od: { n: "주문일자", t: [/^주문\s*일자?$/, /^발주\s*일자?$/], f: /^(dt_?order|ord_?dt|dt_?ord)$/i, like: /주문\s*일|발주\s*일/, not: /입고|납품|배송|예정|시각/ },
    dd: { n: "입고예정일", t: [/^입고\s*예정\s*일자?$/, /^납품\s*(예정\s*)?일자?$/, /^입고\s*일자?$/, /^배송\s*(예정\s*)?일자?$/], f: /^(dt_?gi|dlv_?dt|dt_?dlv|in_?dt)$/i, like: /(입고|납품|배송)[^가-힣]*(예정)?\s*일/ },
    name: { n: "품목명", t: [/^품목\s*명$/, /^상품\s*명$/], f: /^(nm_?item|item_?nm|nm_?goods|goods_?nm)$/i, like: /품목\s*명|상품\s*명/ },
    unit: { n: "단위", t: [/^(주문|발주|입고)?\s*단위$/], f: /^(nm_?unit|unit(_?nm)?|cd_?unit)$/i, like: /단위|unit/i, not: /단가|price/i },
    cust: { n: "거래처명", t: [/^거래처\s*명$/, /^업체\s*명$/], f: /^nm_?cust$/i, like: /거래처\s*명/ }, /* 11/16 KM "유한락스는 온세물류" — 업체(거래처명)도 남김(직원 이름 아님). '거래처'만 있는 칸은 코드라 안 씀 */
  },
  recv: {
    code: { must: 1, n: "품목코드", t: [/^품목\s*코드$/, /^상품\s*코드$/], f: /^(cd_?item|item_?cd|cd_?goods|goods_?cd|prod_?cd)$/i, like: /코드|_?cd$|^cd_?/i },
    qty: { must: 1, n: "입고수량", t: [/^입고\s*수량$/, /^입고량$/], f: /^(qt_?enter|qt_?in|in_?qty|qty_?in|qt_?gr|gr_?qty|qt_?rcv|rcv_?qty)$/i, like: /수량|qty|qt_/i, not: /주문|발주|ord|단가|금액|합계|예정/i },
    dt: { must: 1, n: "입고일자", t: [/^입고\s*일자?$/, /^납품\s*일자?$/], f: /^(dt_?si|dt_?in|in_?dt|dt_?gr|gr_?dt|dt_?rcv|rcv_?dt|dt_?enter)$/i, like: /일자|날짜/, not: /예정|주문|발주|클레임|등록|수정/ },
    name: { n: "품목명", t: [/^품목\s*명$/, /^상품\s*명$/], f: /^(nm_?item|item_?nm|nm_?goods|goods_?nm)$/i, like: /품목\s*명|상품\s*명/ },
    unit: { n: "단위", t: [/^(입고|주문|발주)?\s*단위$/], f: /^(nm_?unit|unit(_?nm)?|cd_?unit)$/i, like: /단위|unit/i, not: /단가|price/i },
  },
  xfer: {
    code: { must: 1, n: "품목코드", t: [/^(발송\s*)?품목\s*코드$/], f: /^(fr_)?(item_code|cd_item)$/i, like: /품목\s*코드/ },
    sFrom: { must: 1, n: "발송매장코드", t: [/^발송\s*매장\s*코드$/], f: /^(fr_store|cd_store_s)$/i, like: /발송.*매장/ },
    sQty: { must: 1, n: "발송수량", t: [/^발송\s*수량$/], f: /^(fr_qty|qt_s)$/i, like: /발송.*수량/ },
    sDt: { must: 1, n: "발송일", t: [/^발송\s*일자?$/], f: /^(fr_dt|dt_s)$/i, like: /발송.*일/ },
    rTo: { must: 1, n: "수신매장코드", t: [/^수신\s*매장\s*코드$/], f: /^(to_store|cd_store_r)$/i, like: /수신.*매장/ },
    rQty: { must: 1, n: "수신수량", t: [/^수신\s*수량$/, /^수령\s*수량$/], f: /^(to_qty|qt_r)$/i, like: /(수신|수령).*수량/ },
    rDt: { must: 1, n: "수령일자", t: [/^수령\s*일자?$/, /^수신\s*일자?$/], f: /^(to_dt|dt_r)$/i, like: /(수신|수령).*일/ },
    name: { n: "품목명", t: [/^(발송\s*)?품목\s*명$/], f: /^(fr_)?(item_nm|nm_item)$/i, like: /품목\s*명/ },
  },
  sets: {
    store: { must: 1, n: "매장코드", t: [/^매장\s*코드$/], f: /^(cd_?store|store_?cd|cd_?str|cd_?shop)$/i, like: /매장/ },
    tot: { must: 1, n: "세트 합계 수량", f: /^tot_cnt$/i, like: /합계|tot/i },
    cust: { must: 1, n: "매장고객수", t: [/^매장\s*고객\s*수$/, /^고객\s*수$/], f: /^cust_cnt$/i, like: /고객/ },
  },
  hour: {
    day: { must: 1, n: "날짜", t: [/^기간$/, /^(영업|매출|판매)?\s*일자$/, /^날짜$/], f: /^sales?_dt$/i, like: /일자|날짜|기간|date/i },
    gub: { n: "구분", t: [/^구분$/], f: /^(nm_)?gubun$/i, like: /구분/ },
  },
};
const colT = (c) => str(c && c.title).replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
function colPick(cols, w, last) {
  const cs = arr(cols).filter((c) => c && c.field), nm = (c) => colT(c) || str(c.field), okC = (c) => !(w.not && (w.not.test(colT(c)) || (!colT(c) && w.not.test(str(c.field)))));
  const one = (list, how) => { if (list.length === 1) return { c: list[0], how: how, cand: [] }; if (list.length > 1) { const l = last ? list.filter((c) => str(c.field) === last) : []; return l.length === 1 ? { c: l[0], how: "last", cand: [] } : { c: null, how: "", cand: list.map(nm).slice(0, 6) }; } return null; };
  for (let i = 0; i < arr(w.t).length; i++) { const r = one(cs.filter((c) => w.t[i].test(colT(c)) && okC(c)), "t"); if (r) return r; }
  const f = w.f ? one(cs.filter((c) => w.f.test(str(c.field)) && okC(c)), "f") : null; if (f) return f;
  const lk = w.like ? cs.filter((c) => w.like.test(colT(c)) || w.like.test(str(c.field))) : [];
  if (!w.must) { const l = lk.filter(okC); if (l.length === 1) return { c: l[0], how: "like", cand: [] }; }
  return { c: null, how: "", cand: lk.map(nm).slice(0, 6) };
}
function pickCols(kind, cols, last) {
  const S = SCOLS[kind] || {}, out = { ok: true, use: {}, how: {}, miss: [], cand: {}, why: "" };
  Object.keys(S).forEach((k) => { const r = colPick(cols, S[k], last && last[k]); if (r.c) { out.use[k] = r.c; out.how[k] = r.how; } else { if (r.cand.length) out.cand[S[k].n] = r.cand; if (S[k].must) out.miss.push(S[k].n); } });
  if (kind === "orders" && !out.use.od && !out.use.dd) out.miss.push(S.od.n);
  if (kind === "hour" && arr(cols).filter((c) => /^AM_\d\d$/.test(str(c.field))).length < 10) out.miss.push("시간 칸");
  if (kind === "sets" && !arr(cols).some((c) => /_CNT$/i.test(str(c.field)) && !/^(CUST|TOT)_CNT$/i.test(str(c.field)))) out.miss.push("세트 수량 칸");
  out.ok = !out.miss.length;
  if (!out.ok) out.why = `${out.miss.join(" · ")} 칸을 못 찾았어요 (${out.miss.map((m) => (out.cand[m] ? `${m} 후보: ${out.cand[m].join(", ")}` : "")).filter(Boolean).concat(`머리글: ${arr(cols).map(colT).filter(Boolean).join(", ").slice(0, 200)}`).join(" · ")})`;
  return out;
}
function shot(cols, id, btn) {
  const p = print([{ field: "#표", title: "표 " + str(id) }, { field: "#단추", title: "단추 " + str(btn).trim() }].concat(arr(cols).map((c) => ({ field: c.field, title: colT(c) }))));
  return { h: hash(p.cols.join("|")), cols: p.cols };
}
const grandRow = (r) => { const vs = Object.keys(r || {}).map((k) => str(r[k]).trim()); return vs.some((v) => /합\s*계|총\s*계|^계$|^total$|grand\s*total/i.test(v)) && !vs.some((v) => /소\s*계/.test(v)); };
function sumCheck(rows, foot, val, isData) {
  const tots = arr(rows).filter(grandRow).concat(arr(foot).filter(isObj)).map(val).filter((v) => isFinite(v)); if (!tots.length) return null;
  const t = tots.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a)); /* 합계·평균 줄이 같이 있으면 큰 쪽이 합계 */
  const s = arr(rows).filter(isData).reduce((a, r) => { const v = val(r); return isFinite(v) ? a + v : a; }, 0);
  return { ok: Math.abs(s - t) <= Math.max(1, Math.abs(t) * 1e-3), table: Math.round(t), rows: Math.round(s) };
}
function storeRows(rows, store, f) {
  const a = arr(rows).filter(isObj), key = f || a.map((r) => Object.keys(r).filter((k) => /^(cd_?store|store_?cd|cd_?str|cd_?shop)$/i.test(k))[0]).filter(Boolean)[0]; if (!key) return { rows: a, other: 0, mine: 0, f: "" };
  const cd = (r) => str(r[key]).trim(); if (!a.some((r) => /^\d{4,}$/.test(cd(r)))) return { rows: a, other: 0, mine: 0, f: "" }; /* 코드가 아니라 이름이 든 칸이면 못 가림 */
  const out = a.filter((r) => !cd(r) || cd(r).replace(/^0+/, "") === store); return { rows: out, other: a.length - out.length, mine: out.filter((r) => cd(r)).length, f: key };
}
function sameRows(rows, keep) {
  const seen = {}, out = []; let dup = 0;
  arr(rows).forEach((r) => { const k = Object.keys(r).filter((x) => x !== "children" && (r[x] == null || typeof r[x] !== "object")).sort().map((x) => x + "\u0001" + str(r[x])).join("\u0002"); if (seen[k] && !(keep && keep(r))) { dup++; return; } seen[k] = 1; out.push(r); });
  return { rows: out, dup: dup };
}
const noticeOf = (t) => { const s = str(t); return /로그인|세션|session|인증이? ?(만료|필요)/i.test(s) ? "login" : /(조회|검색)된?\s*(자료|데이터|내역|결과|건)[^\n]{0,8}(없|0건)|(데이터|자료|내역)가?\s*(없|존재하지)|no\s*data/i.test(s) ? "none" : /오류|에러|실패|error|exception|관리자에게|timeout/i.test(s) ? "error" : ""; };
const loginHtml = (t) => { const s = str(t).slice(0, 20000); return /<(html|form|input|script|title)/i.test(s) && (/type\s*=\s*["']?password/i.test(s) || /로그인\s*(화면|페이지)|세션이?\s*(만료|종료|끊)/.test(s)); };
const finAt = (k, d) => (k === "orders" || k === "ordtoday" ? atK(d, 14 * 60 + 33) : atK(addDay(d, 1), /^(gross|menu|sets)$/.test(k) ? 5 * 60 : 0));
const nightDays = (k, ds, now) => arr(ds).filter((d) => now < finAt(k, d));
function dayPlan(o) {
  const out = { write: [], same: [], hold: {}, why: {}, lost: 0 };
  arr(o.days).forEach((d) => {
    const v = (o.prev || {})[d], next = (o.by || {})[d] || [], pr = v ? arr(v.rows) : [], sig = rowsSig(next, o.f), ps = v ? rowsSig(pr, o.f) : "", c = (o.cells || {})[d] || {};
    if (v && sig === ps && Array.isArray(v.rows)) { if ((+v.at || 0) < finAt(o.kind, d) && o.now >= finAt(o.kind, d)) out.write.push(d); else out.same.push(d); return; }
    const g = guardDay(pr, next, { id: o.id || "code", sig: sig, prevSig: ps, hold: o.sure ? sig : c.hold });
    if (g.act === "hold") { out.hold[d] = sig; out.why[d] = g.why; out.lost += g.lost.length; } else out.write.push(d);
  });
  return out;
}
function histOf(ds, fc, menu, sets) {
  const h = {};
  arr(ds).forEach((d) => {
    const f = (fc || {})[d] || {}, m = (menu || {})[d], s = (sets || {})[d], rows = m ? arr(m.rows) : [], v = { gross: n0(f.act), total: n0(f.total), net: n0(f.net), fc: n0(f.fc), cust: s ? +s.cust || 0 : 0, menuQ: rows.reduce((a, r) => a + (+r.q || 0), 0), menuN: rows.length };
    if (rows.length) v.msig = rowsSig(rows, ["c", "m", "q"]); if (v.gross > 0 || rows.length || v.cust > 0) h[d] = v;
  });
  return h;
}
const ODD_K = { gc: "sets", qc: "menu", gq: "menu", menuN: "menu" }; /* 어느 자료 쪽 문제로 적을까 (나머지는 Gross) */
const oddKind = (o) => ODD_K[o.k] || (o.k === "same" && /메뉴/.test(o.say) ? "menu" : "gross");
function recvOdd(ds, ords, recv) {
  const need = {}, out = {}, O = ords || {}, codes = (rows) => { const s = {}; arr(rows).forEach((r) => { if (isObj(r) && r.qty > 0) s[str(r.code)] = 1; }); return s; }, big = (n, all) => n >= 3 && n > all * 0.1;
  Object.keys(O).forEach((o) => arr(O[o]).forEach((r) => { if (isObj(r) && isDay(r.deliv) && r.qty > 0) (need[r.deliv] = need[r.deliv] || {})[str(r.code)] = 1; }));
  arr(ds).forEach((d) => {
    const n = need[d] || {}, g = codes((recv || {})[d]), nk = Object.keys(n), gk = Object.keys(g), a = nk.filter((c) => !g[c]).length, b = gk.filter((c) => !n[c]).length, say = [];
    if (big(a, nk.length)) say.push(`오기로 한 ${nk.length}품목 가운데 ${a}품목이 입고에 안 보임 (덜 읽혔거나 안 온 것)`);
    if (big(b, gk.length) && [1, 2, 3, 4].every((i) => O[addDay(d, -i)])) say.push(`들어온 ${gk.length}품목 가운데 ${b}품목이 주문현황에 없음 (주문이 덜 읽혔을 수 있음)`);
    if (say.length) out[d] = say;
  });
  return out;
}
return { DAY, KST, isObj, arr, str, pad2, UNIT, num, n0, utc, isDay, addDay, diffDay, dow, DOW, days, md, mdw, day, DAY_S, dayNo, kst, hhmm, toMin, minT, atK, hash, nums, quant, med, mad, comma, man, pct, dur, josa, tidy, mask, CODES, RULES, DOWN, HUMAN, code, codeOf, advice, retryIn, KIND_T, kindT, verdict, dedupe, rowsSig, guardDay, covers, band, track, rel, REL_T, REL_LO, learnRel, odd, print, printDiff, settle, MONEY_NOT, SCOLS, colT, colPick, pickCols, shot, grandRow, sumCheck, storeRows, sameRows, noticeOf, loginHtml, finAt, nightDays, dayPlan, histOf, ODD_K, oddKind, recvOdd };
})();
/* </GW_CORE> */
  const { arr, str, isObj, isDay, addDay, days: dayList, kst, atK, verdict } = GWC;
  // 11/12 안정화: budget = 이 창에서 쓸 수 있는 시간(확장이 창을 연 지 12분이면 닫으므로 그 전에 스스로 마무리), q = 조회 하나를 기다리는 시간,
  //  settle = 요청이 끝난 뒤 결과가 비었다고 확정하기까지, emptyWait = 요청이 보이지 않을 때 빈 결과로 확정하기까지. (시험에서는 window.__salesTest로 줄여 씀)
  //  12/31: net = 시트 답 하나를 기다리는 시간, again = 빈 표가 나왔을 때 한 번 더 누르기 전 쉬는 시간, pick = 시트가 안 될 때 요청을 다시 물어보는 시간, note = 알림 서버를 기다리는 시간(다시 보내면 같은 알림이 두 번 가므로 길게)
  const T = Object.assign({ budget: 10 * 60e3, total: 11 * 60e3, q: 45e3, stuck: [4e3, 25e3], settle: 500, emptyWait: 2500, retry: [1500, 4000], reserve: 15e3, net: 12e3, again: 1200, pick: 5 * 60e3, watch: 20e3, odd: 5e3, note: 45e3 }, window.__salesTest || {});
  setTimeout(() => { window.__misSalesBusy = false; }, T.budget + 150e3);
  const API = "https://script.google.com/macros/s/AKfycbw56Q_Q3m0ZyZSHlAlRru2MZZ4-Lqj4tvfXFOfhH_YLi4HOiLn9Cj2yEbARK9LTk00t5Q/exec";
  const STORE = "1345090";
  const LABEL_API = window.__labelApi || "https://script.google.com/macros/s/AKfycbzEZuoBNiHYs_kkxODw3WEqmLALuTG4mpvzgncyehOkNQ2v-a4qusrm-dPH2iNne77LKw/exec"; // 한글표시사항 앱 매장모음(HUB) — 알림은 앱처럼 여기로 store:"suwon" (가게별 주소는 push_notice가 없음, 11/26 첫 시험) — 라인체크 X 알림 (11/26 KM)
  // 합계 대조를 "다르면 저장 안 함"으로 (11/15 KM "먼저 할 4가지 바로 진행" 6번 데이터 지킴이). 지금은 알리기만(⚠) — 켤지는 KM이 정함. 시험은 window.__sumBlock으로 켜고 끔
  const SUM_BLOCK = typeof window.__sumBlock === "boolean" ? window.__sumBlock : false;
  // 기다리기: 자동 창이 최소화·다른 창 아래에 있으면 크롬이 화면 타이머를 느리게 돌림(0.25초가 1초 이상, 5분 넘으면 1분에 한 번)
  //  → 워커의 타이머로 잼(워커는 안 느려짐). 워커를 못 만들면(보안 설정 등) 예전처럼 화면 타이머로. 워커가 죽었을 때를 대비해 화면 타이머도 같이 걸어 둠
  const sleep = (() => {
    const plain = (ms) => new Promise((r) => setTimeout(r, ms));
    try {
      const w = new Worker(URL.createObjectURL(new Blob(["onmessage=function(e){setTimeout(function(){postMessage(e.data[0])},e.data[1])}"], { type: "text/javascript" })));
      const cb = new Map(); let n = 0, dead = false;
      w.onmessage = (e) => { const f = cb.get(e.data); if (f) { cb.delete(e.data); f(); } };
      w.onerror = () => { dead = true; };
      return (ms) => (dead ? plain(ms) : new Promise((r) => { const id = ++n; cb.set(id, r); w.postMessage([id, ms]); setTimeout(() => { if (cb.delete(id)) r(); }, ms + 2000); }));
    } catch (e) { return plain; }
  })();
  const mono = () => performance.now(); // 걸린 시간은 이걸로 잼 (매장 PC 시계가 맞춰지며 뛰어도 안 흔들림)
  // 숫자: GWC.num (괄호 음수 · △ · 쉼표 · 원 · 만원). 수량 뒤에 단위가 붙은 글("3 EA")은 떼고 읽고, %는 수량·금액이 아니라 못 읽은 것으로 봄
  const UNIT_END = /\s*(ea|pk|box|btl|can|kg|g|l|ml|개|봉|팩|병|통|박스|장|건|명)\.?$/i;
  const num = (v) => { let r = GWC.num(v); if (!r.ok) r = GWC.num(str(v).trim().replace(UNIT_END, "")); return r.ok && r.v != null && !r.pct ? r.v : NaN; };
  const cell = (r, c) => (r && c ? str(r[c.field]).trim() : "");
  const mdOf = (d) => str(d).slice(5).replace("-", "/"), manOf = (v) => `${Math.round(v / 1e4).toLocaleString("ko-KR")}만`, today0 = () => kst().day;

  // ---------- 시트와 주고받기 ----------
  // 가게 키: 확장이 넣어 줄 땐 주소의 k=, 북마크로 켤 땐 이 MIS 브라우저에 저장해 둔 값 (시트가 잠겨 있으면 필요). 표(gwTk): 확장이 이 PC에 받아 둔 쓰기 표 — 있으면 모든 쓰기에 실음
  const KEY = (() => { let k = ""; try { k = new URL(document.currentScript.src).searchParams.get("k") || ""; } catch (e) {} try { if (k) localStorage.setItem("orderAppKey", k); else k = localStorage.getItem("orderAppKey") || ""; } catch (e) {} return k; })();
  const TK = (() => { try { return localStorage.getItem("gwTk") || ""; } catch (e) { return ""; } })();
  const withKey = (u) => u + (KEY ? "&k=" + encodeURIComponent(KEY) : "");
  // 12/31: 답 하나를 12초까지만 기다림(서버가 멈추면 fetch는 끝없이 기다려 창이 12분 뒤에야 닫혔음). 답이 우리 모양(JSON)이 아니면 — 구글 오류 화면·500 — '서버 오류'로 던짐. 예전엔 빈 답 {}으로 보아 '요청 없음'과 섞였음
  const http = async (url, opt) => {
    const ac = typeof AbortController === "function" ? new AbortController() : null; let late;
    const go = (async () => {
      const r = await fetch(url, { ...opt, ...(ac ? { signal: ac.signal } : {}) }), s = await r.text(); let j = null; try { j = JSON.parse(s); } catch (e) {}
      if (!isObj(j)) throw new Error(`시트 서버 오류 (${r.status})`);
      if (j.ok === false) { const e = new Error(str(j.error) || "시트 서버 오류"); e.no = 1; e.stop = !!(j.lock || j.auth) || /가게 키|맡을 수 없는|모르는|알 수 없|받지 않은|필요해요/.test(e.message); e.lock = !!j.lock; throw e; }
      return j;
    })();
    go.catch(() => {});
    try { return await Promise.race([go, sleep(T.net).then(() => { late = new Error(`시트 서버가 ${Math.round(T.net / 1000)}초 넘게 답이 없음`); late.hang = 1; throw late; })]); }
    finally { if (late && ac) try { ac.abort(); } catch (e) {} }
  };
  // 세 번까지. 답이 없었으면 짧게, 오류였으면 조금 더 쉬고 다시. 다시 해도 같은 거절(잠금·모르는 요청)은 바로 던짐
  const tries = async (f, n, code) => {
    for (let t = 1; ; t++) {
      try { return await f(); } catch (e) { if (e.stop || t >= (n || T.retry.length + 1)) throw Object.assign(new Error(e.message), { code, no: e.no, stop: e.stop, lock: e.lock, hang: e.hang }); await sleep(e.hang ? 500 * t : T.retry[Math.min(t, T.retry.length) - 1]); }
    }
  };
  // 12/5 KM "데이터 불러오기 속도": 필요한 칸만 읽음(?keys=, 한 번에 50칸까지). 아주 옛 서버는 keys를 몰라 전체를 줌 → 물어본 칸만 골라 씀
  const getK = async (keys, n) => {
    const ks = [].concat(keys), out = {}, cut = []; for (let i = 0; i < ks.length; i += 50) cut.push(ks.slice(i, i + 50));
    await Promise.all(cut.map(async (part) => { const d = (await tries(() => http(withKey(API + "?api=1&keys=" + encodeURIComponent(part.join(",")) + "&t=" + Date.now())), n, "sheet")).data || {}; part.forEach((k) => { if (d[k] !== undefined) out[k] = d[k]; }); }));
    return out;
  };
  const post = (body, n) => tries(() => http(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ ...body, k: KEY, ...(TK ? { tk: TK } : {}) }) }), n, "save");
  const set = (key, value) => post({ action: "set", key, value });
  const merge = (key, patch) => post({ action: "merge", key, patch }); // 바뀐 칸만 (앱이 그새 덧붙인 요청·다른 칸을 덮지 않게)
  const dayKeys = (pre, from, to, n) => dayList(from, to, n || 62).map((d) => pre + d);

  // ---------- 화면 만지기 바탕 ----------
  const frames = () => { const out = []; const walk = (w) => { try { void w.document.body; out.push(w); } catch (e) { return; } for (let i = 0; i < w.frames.length; i++) walk(w.frames[i]); }; walk(window.top); return out; };
  // MIS 함수가 window.event를 보므로 그 프레임의 함수로 감싼 이벤트 안에서 누름 (mis.js와 같은 방법)
  const press = (W, el) => { const h = new W.Function("el", "return function () { el.click(); };")(el); W.document.addEventListener("x-sales", h); W.document.dispatchEvent(new W.Event("x-sales")); W.document.removeEventListener("x-sales", h); };
  const byText = (re, sel = ".tree-title, a, span, li, div, td, button, input[type=button]") => {
    for (const w of frames()) { const els = [...w.document.querySelectorAll(sel)].filter((e) => e.children.length === 0 && re.test((e.textContent || e.value || "").trim())); if (els.length) return { w, el: els[els.length - 1] }; }
    return null;
  };
  // 로그인 화면이 떠 있나 (보이는 비밀번호 칸)
  const loginOn = () => frames().some((w) => { try { return [...w.document.querySelectorAll("input[type=password]")].some((i) => i.offsetParent !== null); } catch (e) { return false; } });

  // ---------- 요청 맡기 ----------
  const ME = Math.random().toString(36).slice(2, 8), free = () => { window.__misSalesBusy = false; };
  const tell = (code, text) => { try { if (code) window.top.__gwSales = { at: Date.now(), code, text }; else delete window.top.__gwSales; } catch (e) {} }; // 시트에 못 적을 때 확장이 볼 자리
  let job = null, NEW = false, SEEN = {}; // NEW = 맡기(claim)를 아는 새 서버 · SEEN = 요청을 볼 때 같이 읽어 둔 칸(라인체크 시각·오늘 주문현황·날마다의 상태·배운 것·지난번에 읽은 칸)
  // 12/31: 시트가 안 되는 것과 '요청 없음'은 다름 → 안 되면 확장이 볼 글을 남기고 5분까지 다시 물어봄(예전엔 조용히 끝나 창이 12분 동안 헛돌았음)
  for (const t = mono(); ;) {
    try { SEEN = await getK(["salesPush", "lineCheckCfg", "misOrderToday", "misOrder." + today0(), "gwDays", "gwLearn", "closeDay", "nowSales", "misOrderScan", "misRecvScan", "misXferScan", "misSetScan"]); job = SEEN.salesPush; tell(); break; }
    catch (e) { tell(e.stop ? "key" : "sheet", `발주앱 시트에 연결이 안 됨 · ${e.message}`); if (e.stop || mono() - t > T.pick) return free(); await sleep(Math.min(10e3, T.pick / 20)); }
  }
  if (!isObj(job) || job.status !== "pending") return free();
  // 맡기: 새 서버는 답 하나로 한 창만 뽑음(claim). 옛 서버는 '맡을 수 없는 키'라고 답함 → 예전처럼 적어 놓고 1초 뒤 다시 읽어 내 이름이 남았는지 봄
  try {
    let r = null; try { r = await post({ action: "claim", key: "salesPush", id: job.id, by: ME, startAt: Date.now() }); } catch (e) { if (!e.no || e.lock) throw e; }
    if (r && typeof r.won === "boolean") { if (!r.won) return free(); NEW = true; job = (r.data || {}).salesPush || job; }
    else {
      const go = { status: "running", startAt: Date.now(), by: ME }; await post({ action: "merge", key: "salesPush", patch: go, if: { id: job.id } }); await sleep(1000);
      const q = (await getK("salesPush")).salesPush || {}; if (q.by !== ME || q.id !== job.id) return free(); job = { ...job, ...go };
    }
  } catch (e) { tell(e.lock ? "key" : "sheet", `요청을 못 맡음 · ${e.message}`); return free(); }
  const base = job, SELF = /^(auto|pc|srv-)/.test(str(base.src)); // SELF = 사람이 누른 것이 아니라 스스로 연 창

  // 쓸 수 있는 시간: 요청한 지 얼마 안 됐으면(=PC가 바로 받음) 요청 시각부터 total(11분)까지, 오래된 요청(PC가 꺼져 있다 켜짐)이면 GW 로그인에 90초 썼다고 봄
  const sinceReq = Date.now() - (job.at || Date.now()), spent = sinceReq >= 0 && sinceReq < T.total ? sinceReq : 90e3;
  const BUDGET = Math.max(Math.min(60e3, T.budget), Math.min(T.budget, T.total - spent));
  const t0 = mono(), left = () => BUDGET - (mono() - t0);

  // 요청 칸에 적기: 이 요청(id)일 때만. 그새 새 요청으로 바뀌었으면(replaced) 멈추고, 확장·서버가 이미 끝을 적었으면(halted) 더 적지 않음
  let replaced = false, halted = false, yielded = false; const stop = () => replaced || halted || yielded;
  const upd = async (patch, n) => { const q = ((await post({ action: "merge", key: "salesPush", patch, if: { id: base.id } }, n)).data || {}).salesPush; if (isObj(q)) { if (q.id !== base.id) replaced = true; else if (/^(done|error|cancel)$/.test(str(q.status))) halted = true; } return q; };
  // 발주가 기다리면 비키기 (12/31): 스스로 연 창은 종류 사이와 진행 글을 적을 때마다 발주 전송이 기다리는지 상태 답 하나로 보고, 기다리면 그만둠(남은 것은 left로 적어 다음에)
  let seenAt = -1e9;
  const orderWaits = async (now) => {
    if (!SELF || stop() || (!now && mono() - seenAt < T.watch)) return; seenAt = mono();
    try { const m = ((await http(withKey(API + "?api=1&status=1&w=pc&t=" + Date.now()))).status || {}).misPush || {}, at = Math.max(+m.at || 0, +m.startAt || 0); if (/^(pending|running)$/.test(str(m.status)) && (!m.date || m.date === today0()) && Date.now() - at < 20 * 60e3) yielded = true; } catch (e) {}
  };
  let progAt = -1e9, progQ = Promise.resolve();
  const prog = (text) => { // 진행 상황을 폰에 (20초에 한 번, 조회를 막지 않게 뒤에서)
    if (mono() - progAt < (T.progEvery || 20e3)) return; progAt = mono();
    progQ = progQ.then(() => upd({ prog: text, progAt: Date.now() }, 1)).catch(() => {}).then(() => orderWaits());
  };

  // ---------- 한 종류의 결과 ----------
  //  extra = 예전부터 쓰던 칸(요청 맨 위와 parts에 같이), part = 2.0.0 칸(parts에만): code·n·from·to·days2(정말 읽은 날)·ng(굳기 전 값)·none(없음이 확인된 날)·hold(붙들어 둔 날의 지문)·left(못 읽은 날)·use(읽은 칸)
  let step = "시작";
  const good = (text, o) => ({ ok: true, text, extra: (o && o.extra) || {}, part: (o && o.part) || {} });
  const fail = async (code, text, o) => { if (!(o && o.noDiag)) await sketch(o && o.diag); return { ok: false, code, text, extra: (o && o.extra) || {}, part: (o && o.part) || {}, held: !!(o && o.held) }; }; // noDiag: 화면은 잘 읽었는데 일부러 안 넣은 경우(합계가 다름 등)
  const err = (code, text, o) => Object.assign(new Error(text), { code, o: o || {}, own: 1 });
  const oops = (e, more) => { const m = str((e && e.message) || e); return e && e.own ? fail(e.code, m, { ...e.o, ...more }) : fail((e && e.code) || (loginOn() ? "session" : GWC.code(m)), `${step}에서 멈춤: ${m}`, more); }; // 예상 못 한 오류도 까닭 코드를 붙여 적음
  // 막힌 화면의 구조만 salesDiag에. 값은 '모양'만(숫자는 9, 한글은 가) — 이 시트는 주소를 알면 누구나 읽을 수 있음
  const shape = (v) => str(v).replace(/<[^>]+>/g, " ").replace(/\d/g, "9").replace(/[가-힣]+/g, "가").replace(/[A-Za-z]+/g, "a").replace(/\s+/g, " ").trim().slice(0, 24);
  const safeVal = (v) => { const s = str(v); return !s || /^[\d.\-\/:]{1,20}$/.test(s) || /^(on|off|true|false)$/.test(s) ? s : "(값 있음)"; };
  const sketch = async (more) => {
    const out = { at: new Date().toString(), step, kind: job.kind || "gross", sv: GWV, ...more };
    try {
      out.frames = frames().map((w) => {
        const d = w.document, $ = w.jQuery, grids = [];
        if ($) d.querySelectorAll("table[id], div[id]").forEach((el) => { try { if (!$(el).data("datagrid") && !$(el).data("treegrid")) return; const L = tables($, d), rs = L.raw(el), cs = L.cols(el); grids.push({ id: el.id, n: rs.length, total: L.total(el), cols: cs.map((c) => `${c.field}=${GWC.colT(c)}`), shape: rs.slice(0, 2).map((r) => Object.fromEntries(cs.map((c) => [c.field, shape(r[c.field])]))) }); } catch (e) {} });
        const inputs = [...d.querySelectorAll("input, select")].filter((i) => i.type !== "password").map((i) => `${i.tagName.toLowerCase()}#${i.id || "-"}[${i.name || ""}].${(i.className || "").split(" ").slice(0, 3).join(".")}=${safeVal(i.value)}`).slice(0, 40);
        const buttons = [...d.querySelectorAll("a, button, input[type=button], .l-btn-text")].map((b) => (b.textContent || b.value || "").trim()).filter((t) => t && t.length < 20 && !/님$/.test(t)).slice(0, 30);
        return { url: w.location.href.slice(0, 120), title: d.title, grids, inputs, buttons };
      });
      out.tree = frames().flatMap((w) => { try { return [...w.document.querySelectorAll(".tree-title")].map((e) => e.textContent.trim()).filter((t) => /매출|메뉴|Report|Misc/i.test(t)); } catch (e) { return []; } }).slice(0, 40);
    } catch (e) { out.err = str(e && e.message).slice(0, 80); }
    await post({ action: "set", key: "salesDiag", value: out }, 1).catch(() => {});
  };

  // ---------- 표 ----------
  //  easyui 표(datagrid)와 나무 표(treegrid)를 같은 말로 읽음. 나무 표는 getRows가 비어 있을 수 있어 getData를 자식 줄까지 펼침
  const tables = ($, d) => {
    const isTree = (g) => !!$(g).data("treegrid");
    const opt = (g) => { try { return (isTree(g) ? $(g).treegrid("options") : $(g).datagrid("options")) || {}; } catch (e) { try { return $(g).datagrid("options") || {}; } catch (x) { return {}; } } };
    const ref = (g) => { try { const a = isTree(g) ? $(g).treegrid("getData") : null; return a || $(g).datagrid("getRows"); } catch (e) { try { return $(g).datagrid("getRows"); } catch (x) { return null; } } };
    const flat = (a) => { const out = [], walk = (r) => { if (!isObj(r)) return; out.push(r); arr(r.children).forEach(walk); }; arr(a).forEach(walk); return out; };
    return {
      isTree, opt, ref, raw: (g) => (isTree(g) ? flat(ref(g)) : arr(ref(g))),
      grids: () => [...d.querySelectorAll("table[id], div[id]")].filter((el) => $(el).data("datagrid") || isTree(el)),
      cols: (g) => { const o = opt(g); return [].concat(...(o.frozenColumns || []), ...(o.columns || [])).filter((c) => c && c.field); },
      total: (g) => { try { return +(($(g).datagrid("getData") || {}).total) || 0; } catch (e) { return 0; } },
      foot: (g) => { try { return $(g).datagrid("getFooterRows") || []; } catch (e) { return []; } },
    };
  };
  const undo = []; // 끝날 때 되돌릴 것 (알림창 가로채기)
  // 조회가 어떻게 끝났는지 가리기 (12/31). 누르기 전에 표마다 표시를 해 두고(arm), 누른 뒤(awaitLoad) 여섯 가지 가운데 하나로 답함
  //  rows 새 줄이 옴 · none 새로 불러왔는데 정말 0줄(또는 '자료가 없습니다') · same 요청은 끝났는데 표가 그대로(실패한 조회) · timeout 끝을 못 봄 · error 요청이 오류로 끝남 · login 로그인 화면이 섞임
  //  예전엔 same(표에 남은 앞 결과)과 error(0줄)를 '결과'로 받아들여 앞 날짜 줄이 다음 날짜로 들어가거나 0줄이 성공으로 적혔음
  //  다음 조회는 앞 요청이 다 끝난 뒤에만 보냄 → 늦게 온 앞 날짜 결과가 다음 날짜로 들어가는 일 방지
  const loader = (W, calm) => {
    const $ = W.jQuery, d = W.document, G = tables($, d), { grids, raw, ref } = G;
    // 진행 중인 요청 수($.active). 화면에 늘 떠 있는 요청(세션 확인 등)이 있으면 그만큼은 빼고 봄 (처음 0.8초 동안의 가장 작은 값 = 바탕)
    let low = null;
    const rawActive = () => { try { return $.active || 0; } catch (e) { return 0; } };
    const calib = async () => { if (low !== null) return; let m = Infinity; for (let i = 0; i < 8; i++) { m = Math.min(m, rawActive()); await sleep(100); } low = m === Infinity ? 0 : m; };
    const active = () => { const a = rawActive(); if (low !== null && a < low) low = a; return Math.max(0, a - (low || 0)); };
    // 1/2: Set판매현황은 화면이 뜨고 조금 뒤에 안 끝나는 요청이 하나 남음 → 바탕을 일찍 재면 '앞 조회가 안 끝남'으로 45초씩 기다리기만 했음(1/1부터 매번 실패).
    //  아직 아무것도 안 눌렀고 수가 그대로면 그만큼을 바탕으로 봄: 표에 줄이 이미 왔으면 stuck[0], 아니면 stuck[1] 뒤. calm = 누르기 전에 화면이 잠잠한지 지켜보는 시간(첫 자동 조회가 늦게 시작하는 화면)
    const idle = async (ms) => {
      await calib(); const t = mono(); let n = rawActive(), at = t;
      for (;;) {
        const a = rawActive(); if (a !== n) { n = a; at = mono(); } const same = mono() - at;
        if (active() === 0 && (qn || !calm || same >= calm)) return true; if (mono() - t >= ms) return active() === 0;
        if (!qn && active() > 0 && same >= T.stuck[grids().some((g) => raw(g).length) ? 0 : 1]) { low = a; return true; }
        await sleep(100);
      }
    };
    // 화면의 요청이 어떻게 끝났는지: 오류·로그인 화면. 조회와 상관없이 늘 실패하는 주소(접속 기록 등)는 누르기 전에 본 것이라 뺌
    const ev = { on: false, n: 0, err: "", login: false, res: [] }, noise = {}, path = (u) => str(u).split("?")[0];
    try {
      $(d).off(".gws").on("ajaxSend.gws", () => { ev.n++; }).on("ajaxComplete.gws", (e, x, o) => { /* 1/2: 어느 주소가 무엇을 돌려줬는지(주소 끝·상태·글자 수·줄 수만. 내용은 안 남김) */ if (!ev.on || ev.res.length >= 4) return; const b = str(x && x.responseText); let n = -1; try { const j = JSON.parse(b), a = Array.isArray(j) ? j : j && (j.rows || j.data || j.list); n = Array.isArray(a) ? a.length : -2; } catch (z) {} ev.res.push([path(o && o.url).split("/").pop().slice(0, 40), (x && x.status) || 0, b.length, n]); }).on("ajaxSuccess.gws", (e, x) => { if (ev.on && x && GWC.loginHtml(x.responseText)) ev.login = true; })
        .on("ajaxError.gws", (e, x, o, m) => { if (!x || x.statusText === "abort") return; const p = path(o && o.url); if (!ev.on) { noise[p] = 1; return; } if (GWC.loginHtml(x.responseText)) ev.login = true; else if (!noise[p]) ev.err = `조회 요청이 실패함 (${x.status || str(m).slice(0, 40) || "연결 오류"})`; });
    } catch (e) {}
    // 화면이 띄운 알림: 확장이 자동 창의 alert·confirm 글을 window.top.__gwNotes 에 모아 줌. 확장 없이(북마크) 켠 화면이면 도는 동안만 같은 자리로 받음. easyui 알림 상자는 글만 읽고 안 누름
    const notes = () => { try { return arr(window.top.__gwNotes); } catch (e) { return []; } };
    try { const f = W.alert; if (/\[native code\]/.test(Function.prototype.toString.call(f))) { const g = (m) => { try { (window.top.__gwNotes = notes()).push(str(m)); } catch (e) {} }; W.alert = g; undo.push(() => { if (W.alert === g) W.alert = f; }); } } catch (e) {}
    let nAt = 0; const oldBox = new WeakSet(), boxes = () => [W, window.top].flatMap((w) => { try { return [...w.document.querySelectorAll(".messager-body")]; } catch (e) { return []; } });
    const heard = () => { const t = notes().slice(nAt).concat(boxes().filter((b) => !oldBox.has(b)).map((b) => b.textContent)); for (const s of t) { const k = GWC.noticeOf(s); if (k) return { k, t: GWC.mask(s, 80) }; } return null; };
    // 표시: 줄 목록이 새것인지(ref) · 첫 줄에 보이지 않는 표를 달아 두고 그대로 남았는지(같은 목록을 고쳐 쓰는 화면) · 둘 다 못 쓰면 첫 줄·끝 줄 글로 견줌
    let qn = 0;
    //  1/2: 나무 표는 묶음 줄이 늘 그대로고 매장 줄(자식)만 바뀜 → 첫 줄만 보면 '그대로'로 잘못 봄(Set판매현황 1/1~1/2 실패). 그래서 펼친 줄 모두를 봄
    const sig = (rs) => { const one = (r) => JSON.stringify(r, (k, v) => (k && v && typeof v === "object" ? undefined : v)); try { return rs.length + (rs.length ? (rs.length > 400 ? [rs[0], rs[rs.length - 1]] : rs).map(one).join("") : ""); } catch (e) { return ""; } };
    const mark = (g) => {
      const a = ref(g), rs = raw(g), one = rs[rs.length - 1], s = { g, a, stable: ref(g) === a, sig: sig(rs), mark: 0 };
      if (isObj(one)) { try { Object.defineProperty(one, "__gwq", { value: qn, configurable: true, writable: true, enumerable: false }); } catch (e) {} const again = raw(g), x = again[again.length - 1]; if (x && x.__gwq === qn) s.mark = qn; }
      return s;
    };
    const fresh = (s) => { const a = ref(s.g), rs = raw(s.g), one = rs[rs.length - 1]; if (s.stable && a !== s.a) return true; if (s.mark && (!one || one.__gwq !== s.mark)) return true; return sig(rs) !== s.sig; };
    const arm = () => { qn++; Object.assign(ev, { on: true, n: 0, err: "", login: false, res: [] }); nAt = notes().length; boxes().forEach((b) => oldBox.add(b)); return grids().map(mark); };
    const gone = () => { try { return W.closed || W.document !== d; } catch (e) { return true; } };
    // want(표) = 볼 표만 고르는 함수 (요약 표가 먼저 채워지는 화면에서 품목 표를 기다림). 없으면 아무 표나. quick = 이만큼 지나도 요청이 하나도 안 나가면 '아무 일도 없었음'(same)으로 끝냄
    const awaitLoad = async (prev, ms, want, quick) => {
      const t = mono(); let emptyAt = 0, quietAt = 0, saw = active() > 0, none = null, note = "";
      const end = (how, g) => { ev.on = false; return { how, grid: g || null, rows: g ? raw(g) : [], note: note || ev.err }; };
      while (mono() - t < ms) {
        await sleep(120);
        if (gone()) return end(loginOn() ? "login" : "error"); if (ev.login) return end("login");
        const a = active(); if (a > 0) { saw = true; quietAt = 0; } else if (!quietAt) quietAt = mono(); if (ev.n) saw = true;
        const h = heard(); if (h) { note = h.t; if (h.k === "login") return end("login"); if (h.k === "none") none = 1; else if (!ev.err) ev.err = h.t; }
        const now = grids(), ch = now.filter((g) => !want || want(g)).filter((g) => { const s = prev.find((x) => x.g === g); return s ? fresh(s) : raw(g).length > 0 || !prev.length; });
        const hit = ch.find((g) => raw(g).length); if (hit) return end("rows", hit);
        if (ch.length && !emptyAt) emptyAt = mono(); if (quick && !saw && !ch.length && mono() - t > quick) return end("same");
        if (a > 0 || !quietAt || mono() - Math.max(quietAt, emptyAt) < (saw ? T.settle : T.emptyWait)) continue;
        if (ev.err) return end("error"); if (none) return end("none", ch[0]); if (ch.length) return end("none", ch[0]); if (saw) return end("same");
      }
      return end(ev.login ? "login" : ev.err ? "error" : "timeout");
    };
    return { ...G, idle, arm, awaitLoad, state: () => ({ a: rawActive(), low, q: qn, sent: ev.n, res: ev.res.slice() }) };
  };

  // ---------- 화면 열기 ----------
  const isMenu = (w) => { try { return [...w.document.querySelectorAll(".tree-title")].some((e) => !e.closest(".datagrid, .datagrid-view")) || /LeftFrame/i.test(w.location.href); } catch (e) { return true; } };
  const dateInputs = (w) => { try { const $w = w.jQuery; return $w ? [...w.document.querySelectorAll("input")].filter((i) => $w(i).data("datebox")) : []; } catch (e) { return []; } };
  const bodyHas = (w, re) => { try { return re.test(w.document.title + " " + (w.document.body ? w.document.body.innerText.slice(0, 3000) : "")); } catch (e) { return false; } };
  const waitFor = async (fn, ms) => { for (let k = 0; k < ms / 200; k++) { const r = fn(); if (r) return r; await sleep(200); } return null; };
  const trees = () => frames().filter((w) => { try { return !!w.document.querySelector(".tree-title"); } catch (e) { return false; } });
  const clickLeaf = (re) => { const hit = byText(re, ".tree-title"); if (!hit) return false; hit.el.click(); hit.el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })); return true; };
  // 접힌 폴더 펴기 (펼침 단추·트리 기능만, 메뉴 이름은 안 누름 — "주문등록"·"입고등록"은 입력 화면이라 절대 누르지 않음). tap = 펼침 단추를 바로 누름
  const expandAll = async (re, tap) => {
    for (let round = 0; round < 6 && !byText(re, ".tree-title"); round++) {
      let did = 0;
      for (const w of trees()) for (const h of [...w.document.querySelectorAll(".tree-hit.tree-collapsed")]) {
        let ok = false;
        try { const $w = w.jQuery, node = h.closest(".tree-node"), root = !tap && $w && $w.fn && $w.fn.tree && node ? $w(h).closest("ul.tree") : null; if (root && root.length) { root.tree("expand", node); ok = true; } } catch (e) {}
        if (!ok) try { if (tap) h.click(); else press(w, h); ok = true; } catch (e) {}
        if (ok) did++;
      }
      if (!did) break; await sleep(tap ? 400 : 700);
    }
  };
  // t 이름 · leaf 왼쪽 메뉴 이름 · body 화면 글자 · url 주소로 알아보기 · path 1 = 매출정보관리 › 매출현황을 차례로 누름(나머지는 폴더를 펴서 찾음) · keep 1 = 이미 열린 화면이 있으면 그대로 씀
  const SCR = {
    gross: { t: "MiscellaneousReport", pre: "", leaf: /^miscellaneous\s*report$/i, body: /miscellaneous/i, url: (w) => /miscellaneous/i.test(w.location.href), path: 1, keep: 1, box: 2 },
    menu: { t: "메뉴별 매출현황", leaf: /^메뉴\s*별\s*매출\s*(현황)?$/, body: /메뉴\s*별\s*매출/, url: (w) => /menu/i.test(w.location.pathname) && dateInputs(w).length, path: 1, box: 2 },
    hour: { t: "시간대별매출현황", leaf: /^시간\s*대?\s*별\s*매출\s*(현황)?$/, body: /시간\s*대?\s*별\s*매출/, path: 1, box: 2 },
    orders: { t: "주문현황", leaf: /^주문\s*현황$/, body: /주문\s*현황/ },
    recv: { t: "입고현황", leaf: /^입고\s*현황$/, body: /입고\s*현황/ },
    xfer: { t: "매장간재고이동", leaf: /^매장\s*간\s*재고\s*이동$/, body: /재고\s*이동/ },
    sets: { t: "Set판매현황", leaf: /^set\s*판매\s*현황$/i, body: /set\s*판매\s*현황/i, calm: 2000 },
    linecheck: { t: "LineCheck현황", leaf: /^Line\s*Check\s*현황$/i, body: /Line\s*Check/i, tap: 1 },
  };
  // 화면을 열고 { W, $, d, L, btn } 을 줌. 못 열면 까닭 코드가 붙은 오류를 던짐. 다시 하는 종류(job.re)는 열려 있던 화면을 새로 띄움
  const openScreen = async (kind) => {
    const s = SCR[kind], pre = s.pre == null ? s.t + " " : s.pre, before = new Set(frames()); step = s.t + " 메뉴";
    const find = () => { const fs = frames().filter((w) => w !== window.top && !w.__gwOld && !isMenu(w)); return (s.url && fs.find((w) => { try { return s.url(w); } catch (e) { return false; } })) || fs.find((w) => bodyHas(w, s.body) && dateInputs(w).length) || fs.find((w) => !before.has(w) && dateInputs(w).length); };
    const stale = []; if (job.re) for (let w = find(); w && stale.length < 5; w = find()) { w.__gwOld = 1; stale.push(w); }
    let R = s.keep && !job.re ? find() : null, seen = 0;
    for (let t = 0; t < 3 && !R; t++) {
      if (!byText(s.leaf, ".tree-title")) {
        if (!s.path) await expandAll(s.leaf, s.tap);
        else { // 폴더는 펼쳐질 때까지(자식이 그려질 때까지) 기다린 뒤 다음 단계
          if (!byText(/^매출현황$/, ".tree-title")) { clickLeaf(/^매출정보관리$/); await waitFor(() => byText(/^매출현황$/, ".tree-title"), 3000); }
          clickLeaf(/^매출현황$/); await waitFor(() => byText(s.leaf, ".tree-title"), 3000);
        }
      }
      if (!clickLeaf(s.leaf)) { if (loginOn()) break; await sleep(700); continue; } seen = 1;
      if (stale.length && !(R = await waitFor(find, 3000))) for (const w of stale) try { w.location.reload(); } catch (e) {} // 같은 탭이 앞으로 나오기만 하는 MIS → 그 탭을 새로 불러옴
      R = R || await waitFor(find, 8000);
    }
    if (!R && stale.length) { stale.forEach((w) => { try { delete w.__gwOld; } catch (e) {} }); R = find(); } // 1/2: 다시 불러오기가 안 먹혀 옛 화면이 그대로면 그 화면으로 조회 (결과가 새것인지는 loader 가 따로 봄)
    if (!R) throw loginOn() ? err("mislogin", `MIS 로그인 화면이 떠 있어 ${pre || "보고서 "}메뉴를 못 열었어요`) : err("menu", `${s.t} 메뉴를 못 열었어요${seen ? " (메뉴는 눌렀는데 화면이 안 뜸)" : ""}`);
    for (let k = 0; k < 60 && !(R.jQuery && dateInputs(R).length); k++) { await sleep(250); R = find() || R; } // 보고서 프레임이 다 그려질 때까지
    if (!R.jQuery) throw err("screen", `${pre || "보고서 "}화면에 jQuery가 없어요`);
    const btn = [...R.document.querySelectorAll("a, button, input[type=button], span.l-btn-text")].find((b) => /^조\s*회$/.test((b.textContent || b.value || "").trim()));
    return { kind, t: s.t, pre, box: s.box || 1, W: R, $: R.jQuery, d: R.document, L: loader(R, s.calm), btn: btn ? btn.closest("a, button, input") || btn : null };
  };
  // 조회일: 화면에 있던 값의 모양(2026-10-25 / 20261025 / 2026.10.25)에 맞춰 넣고, 정말 바뀌었는지 다시 읽어 봄
  const fmt = (iso, like) => (/^\d{8}$/.test(like) ? iso.replace(/-/g, "") : /^\d{4}\.\d\d\.\d\d$/.test(like) ? iso.replace(/-/g, ".") : /^\d{4}\/\d\d\/\d\d$/.test(like) ? iso.replace(/-/g, "/") : iso);
  const setDates = (S, from, to) => {
    const $ = S.$, was = step; step = "조회일"; const dbs = dateInputs(S.W), no = () => err("screen", `${S.pre}조회일 칸을 못 찾았어요`);
    const put = (get, set, v) => { set(fmt(v, str(get()))); const b = GWC.day(get()); if (b && b !== v) throw err("date", `${S.pre}조회일이 안 바뀜 (${mdOf(v)} 대신 ${mdOf(b)})`); };
    if (dbs.length >= S.box) (dbs.length > 1 ? [[dbs[0], from], [dbs[1], to]] : [[dbs[0], to]]).forEach(([i, v]) => put(() => $(i).datebox("getValue"), (x) => $(i).datebox("setValue", x), v));
    else if (S.kind !== "gross") throw no();
    else { const ds = [...S.d.querySelectorAll("input")].filter((i) => /^\d{4}[-./]?\d\d[-./]?\d\d$/.test(i.value)); if (ds.length < 2) throw no(); [[ds[0], from], [ds[1], to]].forEach(([i, v]) => put(() => i.value, (x) => { i.value = x; }, v)); }
    S.one = dbs.length === 1; step = was;
  };
  // 매장: 이미 1345090이 잡혀 있으면 그대로, 아니면 매장 코드 칸에 넣음. must = 칸이 없으면 멈춤
  const setStore = (S, must) => {
    const all = [...S.d.querySelectorAll("input")]; if (all.some((i) => String(i.value).includes(STORE))) return;
    const c = all.find((i) => /store|stor|shop|cd_?str|cd_?shop|매장/i.test(i.id + i.name) && !/nm|name/i.test(i.id + i.name));
    if (!c) { if (!must) return; step = "매장"; throw err("screen", `${S.pre}매장 칸을 못 찾았어요 (돋보기로 고르는 방식이면 조정 필요)`); }
    if (S.$(c).data("textbox")) S.$(c).textbox("setValue", STORE); else c.value = STORE;
  };

  // ---------- 칸 고르기 · 조회 ----------
  const LEARN = isObj(SEEN.gwLearn) ? SEEN.gwLearn : {}, prints = {}, HOLD = {}; let OUT = false; // LEARN 지난번 화면 모양 · prints 이번에 본 화면 모양 · HOLD 이번 창에서 붙들어 둔 날의 지문 · OUT 조회 중에 로그인이 풀림
  // 지난번에 성공해서 쓴 칸(칸 코드): 읽음 도장(mis…Scan.cols)과 closeDay.use 에 남겨 둠 — 실패한 조회는 도장을 안 찍으므로 틀린 칸이 여기 들어오지 않음. moved = 이번에 다른 칸을 골랐나(머리글이 옆 칸으로 옮겨 붙었을 수 있음 → 시트에 있던 값과 맞춰 보고 씀)
  const lastUse = (k) => { const v = k === "gross" ? (SEEN.closeDay || {}).use : (SEEN[{ orders: "misOrderScan", recv: "misRecvScan", xfer: "misXferScan", sets: "misSetScan" }[k]] || {}).cols; return isObj(v) ? v : {}; };
  const moved = (k, u) => { const l = lastUse(k); return Object.keys(u).filter((r) => l[r] && typeof l[r] === "string" && l[r] !== u[r].field); };
  const notePrint = (S, k, g) => { const cs = S.L.cols(g); if (cs.length) prints[k] = GWC.shot(cs, g.id, S.btn && (S.btn.textContent || S.btn.value)); };
  const holdOf = (k, d) => (HOLD[k] || {})[d] || ((((SEEN.gwDays || {}).days || {})[d] || {})[k] || {}).hold; // 줄이 크게 줄어 붙들어 둔 날의 지문: 이번 창에서 본 것, 없으면 지난 창(서버 gwDays)
  // '읽음' 도장의 기간: 지난 도장과 이어지면 합치고(끝날이 뒤로 안 감), 사이가 비면 하루치로는 안 찍음 → null. (Set: 밤마다 하루치 도장을 찍어 4주 훑기가 늘 '최신'으로 보였고, 빠진 날이 안 메워졌음)
  const stampOf = (key, from, to) => { const o = isObj(SEEN[key]) ? SEEN[key] : {}, on = isDay(o.to) && from <= addDay(o.to, 1); return on ? { from: isDay(o.from) && o.from < from ? o.from : from, to: o.to > to ? o.to : to } : from < to ? { from, to } : null; };
  const useOf = (u) => Object.fromEntries(Object.keys(u || {}).map((r) => [r, u[r].field]));
  // 줄이 온 표에서 읽을 칸을 고름 (표가 여러 개면 칸이 다 있는 표 · 다른 표가 조금 늦게 채워질 수 있어 2초까지 다시 봄)
  const pickGrid = async (S, k, g0) => {
    const L = S.L, last = lastUse(k); let bad = null, bg = g0;
    for (let t = 0; t < 8; t++) {
      for (const g of [g0, ...L.grids().filter((x) => x !== g0 && L.raw(x).length)]) { const p = GWC.pickCols(k, L.cols(g), last); if (p.ok && L.raw(g).length) { notePrint(S, k, g); return { ok: true, g, use: p.use, how: p.how, rows: L.raw(g) }; } if (!bad || p.miss.length < bad.miss.length) { bad = p; bg = g; } }
      await sleep(250);
    }
    notePrint(S, k, bg); return { ok: false, g: bg, use: bad.use, rows: [], why: bad.why };
  };
  // 조회 한 번 (안 되면 잠깐 뒤 한 번 더 누름) → { how, ok, code, none, n, rows, P: 고른 표·칸, note }
  //  o = { kind 칸 종류, set 누르기 전에 넣을 것, count(줄, P) 쓸 줄 수, prev 시트에 이미 있는 줄 수, span 날 수, sure, day 1 = 하루치(답이 없으면 다시 안 누름), once 1 = 0줄이어도 한 번만 }
  //  '정말 0줄'은 두 번 다 0줄일 때만 (12/31: 조회가 실패한 빈 표와 겉모습이 같음)
  const ask = async (S, o) => {
    const L = S.L; if (!S.btn) { step = "조회"; throw err("screen", `${S.pre}조회 버튼을 못 찾았어요`); }
    for (let t = 1; ; t++) {
      if (!(await L.idle(T.q))) return { how: "timeout", ok: false, code: "slow", n: 0, rows: [] }; // 앞 조회가 아직 안 끝남
      if (o.set) o.set();
      const last = o.kind ? lastUse(o.kind) : null, cand = o.kind ? L.grids().filter((g) => GWC.pickCols(o.kind, L.cols(g), last).ok) : [], prev = L.arm();
      press(S.W, S.btn);
      const hit = await L.awaitLoad(prev, T.q, cand.length ? (g) => cand.includes(g) : null); if (hit.how === "login") OUT = true; const P = o.kind && hit.how === "rows" ? await pickGrid(S, o.kind, hit.grid) : null;
      if (P && !P.ok) throw err("screen", `${S.t} 화면 모양이 바뀜 · ${P.why}`);
      const rows = P ? P.rows : hit.rows, n = hit.how === "rows" ? (o.count ? o.count(rows, P) : rows.length) : 0;
      const out = { ...hit, ...verdict(hit.how, n, { prev: o.prev, span: o.span, sure: o.sure }), n, rows, P };
      if ((out.ok && !out.none) || t > 1 || hit.how === "login" || (out.none && o.once) || stop()) return out;
      if (hit.how === "timeout" && (o.day || !(await L.idle(T.q)) || left() < T.q + T.reserve)) return out;
      await sleep(T.again);
    }
  };
  const missT = (S, r, from, to, prev) => (r.how === "login" ? `${S.pre}조회 중에 MIS 로그인이 풀렸어요` : r.how === "timeout" ? `${S.pre}조회 결과가 ${Math.round(T.q / 1000)}초 안에 안 나왔어요 (MIS가 느리거나 멈춤)` : r.how === "error" ? `${S.pre}조회가 오류로 끝났어요${r.note ? ` (${r.note})` : ""}` : `${S.pre}조회 결과가 비어 있어요 (${from === to ? from : `${from} ~ ${to}`})${r.how === "same" ? " · 표가 그대로" : ""}${prev ? ` · 시트에는 ${prev}줄 있음` : ""}`);
  // 쪽 나눔 표: 한 쪽에 다 보이게 바꿔 다시 부르고, 안 먹으면 한 쪽씩 넘겨 모음. 모은 줄 수가 표의 전체 줄 수와 다르면 실패 — 첫 쪽만 저장하던 것
  const allPages = async (S, g) => {
    const L = S.L, o = L.opt(g), total = L.total(g), n = L.raw(g).length; if (!o.pagination || total <= n) return L.raw(g);
    step = "전체 쪽 불러오기"; const pg = S.$(g).datagrid("getPager"), big = Math.min(5000, total);
    const turn = async (f) => { const prev = L.arm(); f(); const h = await L.awaitLoad(prev, T.q, (x) => x === g, 6e3); await L.idle(T.q); if (h.how !== "login") return L.raw(g); OUT = true; throw err("session", `${S.pre}쪽을 넘기는 중에 MIS 로그인이 풀렸어요`); };
    const hs = (a) => GWC.hash(JSON.stringify(a)), one = L.raw(g).slice(); let rows = []; try { rows = await turn(() => { pg.pagination({ pageSize: big, pageList: [...new Set([...arr(o.pageList), big])] }); pg.pagination("select", 1); }); } catch (e) { if (e.own) throw e; }
    if (rows.length < total) {
      const size = Math.max(1, n), kept = hs(rows) === hs(one), all = kept ? one : [], seen = kept ? { [hs(one)]: 1 } : {}; try { pg.pagination({ pageSize: size }); } catch (e) {} // 첫 쪽이 그대로면 둘째 쪽부터
      for (let p = kept ? 2 : 1; p <= Math.min(60, Math.ceil(total / size)) && all.length < total && left() > T.reserve; p++) { const a = await turn(() => pg.pagination("select", p)), k = hs(a); if (!a.length || seen[k]) break; seen[k] = 1; all.push(...a); }
      rows = all;
    }
    if (rows.length < total) throw err("partial", `${S.pre}표가 여러 쪽인데 일부만 읽힘 (${total}줄 가운데 ${Math.max(rows.length, n)}줄) · 저장하지 않음`);
    return rows;
  };

  // ---------- 기간으로 읽는 화면: 주문현황 · 입고현황 · 매장간재고이동 ----------
  //  주문현황 (11/13 KM, kind "orders"): 날짜별 발주를 시트 misOrder.날짜 = { at, rows: [{ code, name, qty, unit, deliv, v 업체 }] } 에 둠. 앱은 그날 앱에 발주 기록이 없을 때 이걸 입고로 씀 → MIS에 직접 넣은 발주도 앎 (10/30·11/2·11/7·11/10·11/11이 빠져 예상 재고 32%가 틀어졌음)
  //  오늘 주문현황 (12/14 KM "2시35분쯤 한번 MIS 읽어서 앱에 대조 반영", kind "ordtoday"): 마감(14:30) 뒤 오늘 하루만 저장. 조회가 제대로 됐는지 보려고 앞 6일까지 같이 조회(다른 날에 줄이 있어야 '오늘 발주 없음'을 믿음). misOrderScan(아침 15일 읽기의 끝날)은 안 건드림
  //  입고현황 (11/14 KM, kind "recv"): 실제로 받은 날·양을 misRecv.날짜 에. 앱이 발주만 알고 받은 양을 몰라 예상 재고 오차의 약 2/3가 입고 구간에서 났음. 반품(마이너스)도 그날 줄로(ret: 1, 11/15 KM 버터갈릭시즈닝 40 잘못 시켜 반품)
  //  매장간재고이동 (11/17 KM "2번 좋다", kind "xfer"): 다른 매장과 주고받은 물건은 입고현황에 안 잡힘 → misXfer.날짜 = { at, rows: [{ code, name, qty(+받음 / −보냄), other 상대 매장코드 }] }. 받은 것은 수령일자(아직 안 받았으면 다음에), 보낸 것은 발송일 기준. 오늘 것도 봄(그날 바로 재고가 바뀜)
  //  메뉴 경로: 주문정보관리 › 주문등록(폴더) › 주문현황 · 매입정보관리 › 입고관리(폴더) › 입고현황 · 매입정보관리 › 재고이동(폴더) › 매장간재고이동. 등록·저장·삭제·수신 단추와 '주문등록'·'입고등록' 화면은 절대 안 누름
  //  원본 줄은 저장하지 않음 — 주문자·입고자·등록자 같은 직원 이름과 금액이 들어 있음. 열 이름만 *Probe 에
  const RANGE = {
    orders: { key: "misOrder.", scan: "misOrderScan", probe: "orderProbe", back: 14, f: ["code", "qty", "unit", "deliv", "v"] },
    recv: { key: "misRecv.", scan: "misRecvScan", probe: "recvProbe", back: 30, f: ["code", "qty", "unit", "ret"] },
    xfer: { key: "misXfer.", scan: "misXferScan", probe: "xferProbe", back: 30, f: ["code", "qty", "other"], sure: 400 }, // 한 달 내내 주고받은 게 없을 수도 있음 → 두 번 다 0줄이고 시트에도 없으면 '없음'
  };
  const PARSE = {
    orders: (r, u, d) => { const c = cell(r, u.cust); return { day: d(r, u.od || u.dd), q: num(r[u.qty.field]), raw: r[u.qty.field], row: (q) => (q > 0 ? { code: cell(r, u.code), name: cell(r, u.name).slice(0, 60), qty: q, unit: cell(r, u.unit).slice(0, 10), deliv: u.dd && u.dd !== u.od && u.od ? GWC.day(cell(r, u.dd), null, d.to) || null : null, ...(c ? { v: c.slice(0, 30) } : {}) } : null) }; },
    recv: (r, u, d) => ({ day: d(r, u.dt), q: num(r[u.qty.field]), raw: r[u.qty.field], row: (q) => (q ? { code: cell(r, u.code), name: cell(r, u.name).slice(0, 60), qty: q, unit: cell(r, u.unit).slice(0, 10), ...(q < 0 ? { ret: 1 } : {}) } : null) }),
    xfer: (r, u, d) => {
      const sf = cell(r, u.sFrom), rt = cell(r, u.rTo), got = rt === STORE && sf !== STORE, sent = sf === STORE && rt !== STORE; if (!got && !sent) return null; // 다른 매장끼리 주고받은 줄
      const c = got ? u.rQty : u.sQty, dc = got ? u.rDt : u.sDt, q = num(r[c.field]);
      return { day: d(r, dc), q, raw: r[c.field], wait: got && (!cell(r, dc) || !(q > 0)), io: got ? "in" : "out", row: (x) => (x > 0 ? { code: cell(r, u.code), name: cell(r, u.name).slice(0, 60), qty: got ? x : -x, other: (got ? sf : rt).slice(0, 12) } : null) };
    },
  };
  async function runRange(kind) {
    const tdy = kind === "ordtoday", k = tdy ? "orders" : kind, X = RANGE[k], now0 = today0(), yest = addDay(now0, -1), md5 = (d) => d.slice(5);
    const to = tdy ? (isDay(job.to) ? job.to : now0) : k === "xfer" && now0 > str(job.to) ? now0 : job.to, from = (!tdy && job.from) || addDay(to, tdy ? -6 : -X.back), span = dayList(from, to, 92);
    const hadP = getK(span.map((d) => X.key + d)).catch((e) => e); // 화면을 여는 동안 시트에 이미 있는 날들을 읽어 둠 (0줄·줄어든 날을 가리는 데)
    const S = await openScreen(k); if (k !== "xfer") setStore(S);
    const had = await hadP; if (had instanceof Error) throw had;
    const prev = Object.fromEntries(span.filter((d) => isObj(had[X.key + d])).map((d) => [d, had[X.key + d]])), prevN = span.reduce((a, d) => a + arr((prev[d] || {}).rows).length, 0);
    const L = S.L, probe = () => set(X.probe, { at: Date.now(), from, to, grids: L.grids().map((g) => ({ id: g.id || "", cols: L.cols(g).map((c) => `${c.field}=${GWC.colT(c)}`), n: L.raw(g).length, total: L.total(g), paged: !!L.opt(g).pagination })) }).catch(() => {});
    let r, all, u;
    try {
      step = "조회"; r = await ask(S, { kind: k, prev: prevN, span: span.length, sure: X.sure, set: () => setDates(S, from, to), count: (rs, P) => rs.filter((x) => !GWC.grandRow(x) && cell(x, P.use.code)).length });
      if (!r.ok) throw err(r.code, missT(S, r, from, to, prevN));
      all = r.none ? [] : await allPages(S, r.P.g); u = r.none ? {} : r.P.use;
    } catch (e) { await probe(); throw e; }
    step = "읽기";
    // 이 매장 줄만. 다른 매장 줄뿐이면 조건이 안 먹은 것 — 단, 매장코드 체계가 다른 화면일 수 있어 매장 이름이 우리거나 시트에 있던 줄과 절반 넘게 같으면 우리 것으로 봄
    let st = k === "xfer" ? { rows: all, other: 0, mine: 0 } : GWC.storeRows(all, STORE);
    if (st.other && !st.mine) {
      const key = (c, q) => c + "|" + q, got = {}; all.forEach((x) => { got[key(cell(x, u.code), num(x[u.qty.field]))] = 1; }); const old = span.flatMap((d) => arr((prev[d] || {}).rows)), hit = old.filter((x) => got[key(x.code, x.qty)]).length;
      if (all.some((x) => /수원/.test(str(x.NM_STORE))) || (old.length >= 5 && hit / old.length >= 0.5)) st = { rows: all, other: 0, mine: all.length };
      else { await probe(); throw err("store", `${S.pre}다른 매장 줄만 나옴 (${st.other}줄) · 매장 조건 확인`); }
    }
    // 똑같은 줄: 화면의 합계가 두 번 센 값과 맞거나, 시트에도 두 줄이던 날이면 정말 두 번 시킨 것. 아니면 한 번만
    const dayOf = Object.assign((x, c) => { const v = cell(x, c); return v ? GWC.day(v, from, to) || "?" : ""; }, { to });
    const read = (x) => (GWC.grandRow(x) || !cell(x, u.code) ? null : PARSE[k](x, u, dayOf));
    let rows = st.rows, dup = 0; const qc = u.qty;
    if (rows.length && !(qc && (GWC.sumCheck(rows, L.foot(r.P.g), (x) => num(x[qc.field]), (x) => !GWC.grandRow(x) && !!cell(x, u.code)) || {}).ok)) {
      let ords = null; if (k === "recv" && GWC.sameRows(rows).dup) ords = await getK(dayKeys("misOrder.", addDay(from, -10), to, 60)).catch(() => null); // 입고가 똑같이 두 줄이면 발주도 그만큼이었는지 봄
      const s = GWC.sameRows(rows, (x) => { const p = read(x); if (!p) return true; const same = (y) => y.code === cell(x, u.code) && Math.abs(y.qty) === Math.abs(p.q); return arr((prev[p.day] || {}).rows).filter(same).length > 1 || Object.keys(ords || {}).reduce((a, q) => a + arr((ords[q] || {}).rows).filter((y) => y.deliv === p.day && y.code === cell(x, u.code)).reduce((b, y) => b + y.qty, 0), 0) >= 2 * p.q; });
      rows = s.rows; dup = s.dup;
    }
    const by = {}, far = []; let n = 0, bad = 0, neg = 0, wait = 0; const io = { in: 0, out: 0 };
    rows.forEach((x) => {
      const p = read(x); if (!p) return; if (p.wait) { wait++; return; }
      if (!p.day || str(p.raw).trim() === "") return; if (p.day === "?" || !isFinite(p.q)) { bad++; return; }
      const row = p.row(p.q); if (!row) return; if (p.day < from || p.day > to) { far.push(p.day); return; }
      (by[p.day] = by[p.day] || []).push(row); n++; if (p.q < 0) neg++; if (p.io) io[p.io]++;
    });
    const many = (x) => x > Math.max(2, (n + x) * 0.02), halt = async (code, text) => { await probe(); throw err(code, text); };
    if (many(bad)) await halt("screen", `${S.pre}날짜·수량을 못 읽은 줄이 ${bad}줄 · 화면 모양이 바뀐 것 같음`);
    if (many(far.length)) await halt("date", `${S.pre}요청(${mdOf(from)}~${mdOf(to)}) 밖 날짜가 ${far.length}줄 (${[...new Set(far)].slice(0, 3).map(mdOf).join(", ")}) · 조회일이 안 먹힌 것 같음`);
    const cov = GWC.covers(from, to, Object.keys(by)), box = GWC.day((() => { try { return S.$(dateInputs(S.W)[0]).datebox("getValue"); } catch (e) { return ""; } })());
    const mv = moved(k, u); if (mv.length) { // 머리글이 다른 칸에 붙음 → 이틀 넘게 지난 날(굳은 값)의 품목·수량이 시트와 거의 같을 때만 믿음
      const ks = (o) => Object.keys(o).flatMap((d) => (d < yest && d >= from ? arr(o[d].rows || o[d]).map((x) => `${d}|${x.code}|${x.qty}`) : [])), old = ks(prev), now1 = new Set(ks(by)), hit = old.filter((x) => now1.has(x)).length;
      if (old.length >= 5 && hit / old.length < 0.9) await halt("screen", `${S.t} 화면 모양이 바뀜 · 머리글이 다른 칸에 붙음 (${mv.map((x) => `${GWC.colT(u[x])} = ${lastUse(k)[x]} → ${u[x].field}`).slice(0, 3).join(", ")}) · 시트에 있던 ${old.length}줄 가운데 ${hit}줄만 같아 안 넣었어요`);
    }
    if (!cov.ok && ((box && !S.one && box !== from) || span.some((d) => d < Object.keys(by).sort()[0] && arr((prev[d] || {}).rows).length))) await halt("date", `${S.pre}${cov.why}`); // 앞쪽이 통째로 비었는데 시트에는 그 날들 줄이 있음
    const part = { n, from, to, use: useOf(u), ...(dup ? { dup } : {}), ...(st.other ? { other: st.other } : {}), ...(far.length ? { far: far.length } : {}), ...(bad ? { bad } : {}) };
    const plan = (ds) => GWC.dayPlan({ kind: k, days: ds, by, prev, cells: Object.fromEntries(ds.map((d) => [d, { hold: holdOf(kind, d) }])), f: X.f, now: Date.now() }), save = async (ds) => { step = "시트 저장"; for (const d of ds) await set(X.key + d, { at: Date.now(), rows: by[d] || [] }); };
    const held = (P) => { const hs = Object.keys(P.hold); if (!hs.length) return null; HOLD[kind] = { ...HOLD[kind], ...P.hold }; return err("partial", `${S.pre}줄이 크게 줄어든 날은 그대로 둠: ${hs.map((d) => `${mdOf(d)} ${P.why[d]}`).slice(0, 3).join(" / ")}`, { noDiag: 1, held: 1, part: { ...part, hold: P.hold, days2: Object.keys(by).filter((d) => !P.hold[d]).sort() } }); };
    const tail = `${dup ? ` · 똑같은 줄 ${dup}개는 한 번만` : ""}${st.other ? ` · 다른 매장 ${st.other}줄 뺌` : ""}${far.length ? ` · 기간 밖 ${far.length}줄 뺌` : ""}${bad ? ` · ⚠ 못 읽은 ${bad}줄` : ""}`;
    if (tdy) { // 오늘 것만. 줄이 없으면 마감 뒤일 때만 '발주 없음' — 그런데 앱이 오늘 발주를 넣은 기록이 있으면 조회가 덜 된 것
      const mine = by[to] || [], cut = Date.now() >= atK(to, 14 * 60 + 30); if (!u.od) await halt("screen", `${S.pre}주문일자 칸이 없어 오늘 발주를 못 가려요`);
      if (!mine.length && cut) { const m = (await getK("misPush")).misPush || {}; if (m.date === to && m.status === "done" && +m.saved > 0) await halt("empty", `오늘 주문현황이 비어 있어요 · 오늘 앱이 넣은 발주 ${+m.saved}품목이 안 보임`); }
      const P = plan(mine.length || cut ? [to] : []), h = held(P); await save(P.write); await probe(); if (h) throw h;
      await set("misOrderToday", { at: Date.now(), day: to, n: mine.length, fin: cut ? 1 : 0 });
      return good(`오늘 주문현황 ${md5(to)} · 발주 ${mine.length}줄${cut ? " (마감 뒤 · 앱 입고예정에 MIS 값 씀)" : " (마감 전이라 아직 바뀔 수 있음)"}${tail}`, { extra: { days: mine.length ? 1 : 0 }, part: { ...part, n: mine.length, ...(mine.length ? { days2: [to] } : cut ? { none: [to] } : {}), ng: GWC.nightDays("ordtoday", mine.length ? [to] : [], Date.now()) } });
    }
    // 다 읽었으니 기간 안에서 줄이 없던 날도 '없음'으로 남김 (앱이 그날 입고를 '모름' 대신 '없음'으로 앎). 오늘은 아직 더 생길 수 있어 뺌. 주문일 칸이 없거나 날짜 칸이 하나뿐인 화면이면 안 남김
    const got = Object.keys(by).sort(), full = !S.one && (k !== "orders" || r.none || !!u.od), empty = full ? span.filter((d) => d <= yest && !by[d]) : [];
    const P = plan(got.concat(empty)), h = held(P); await save(P.write); await probe(); if (h) throw h;
    const sp = stampOf(X.scan, from, to); if (sp) await set(X.scan, { at: Date.now(), ...sp, days: got.length, empty: empty.length, all: 1, ...(r.none ? { n0: 1 } : {}), cols: r.none ? lastUse(k) : useOf(u), ...(k === "orders" ? { byDeliv: u.od || r.none ? 0 : 1 } : k === "recv" ? { neg } : { n, ...io, wait }) });
    Object.assign(part, { days2: got, none: empty, ng: GWC.nightDays(k, got, Date.now()) });
    const head = `${S.t} ${md5(from)}~${md5(to)}`; if (r.none) return good(`${head} 조회 결과 없음 (두 번 확인)`, { extra: { days: 0 }, part });
    return good(`${head} · ${k === "xfer" ? `${got.length}일 · 받음 ${io.in}줄 · 보냄 ${io.out}줄${wait ? ` · 아직 안 받은 ${wait}줄` : ""}` : `${got.length}일 ${k === "orders" ? "발주" : "입고"} ${n}줄 저장`}${tail}`, { extra: { days: got.length }, part });
  }

  // ---------- 하루씩 읽는 화면: 메뉴별 매출현황 · Set판매현황 ----------
  let FC = null; const actOf = async (d) => { if (!FC) FC = (await getK("forecast")).forecast || {}; return num((FC[d] || {}).act) || 0; }; // 그날 매출이 있었나 (있었으면 '판매 없음'이 될 수 없음). 못 읽으면 던짐 — 모르면서 '없음'으로 적지 않게
  // 날마다 read(날) → "ok" 읽음 · "none" 없음 확인 · "chk" 합계가 달라 안 넣음 · 까닭 코드(못 읽음). 못 읽은 날은 끝에 한 번 더. 두 번 잇따라 답이 없으면(멈춘 MIS) 남은 날을 하나하나 기다리지 않고 그만둠
  const dayLoop = async (days, read, say) => {
    const R = { ok: [], none: [], chk: [], bad: {}, rem: [], hung: false, err: null }, again = []; let stuck = 0, out = false;
    const one = async (day) => { let c; try { c = await read(day); } catch (e) { if (!e || !e.own || !/^(date|session|empty|partial|store)$/.test(e.code)) { R.err = e; c = (e && e.code) || "unknown"; } else c = e.code; } if (c === "ok" || c === "none" || c === "chk") { R[c].push(day); delete R.bad[day]; } else R.bad[day] = c; return c; };
    for (let i = 0; i < days.length && !out; i++) {
      if (stop() || left() < T.q + T.reserve) { R.rem = days.slice(i); break; } // 시간이 다 돼 가면 여기까지만 (남은 날은 left 로)
      const c = await one(days[i]); stuck = c === "slow" ? stuck + 1 : 0; if (R.bad[days[i]] && c !== "partial") again.push(days[i]);
      R.hung = stuck >= 2; out = R.hung || c === "session" && loginOn() || c === "login" || !!R.err; if (out) R.rem = days.slice(i + 1); else prog(say(i + 1, days.length));
    }
    if (!out) for (const day of again) { if (stop() || left() < T.q + T.reserve) break; if (await one(day) === "login" || R.err) break; }
    return R;
  };
  // 줄어든 날 지키기 (하루치). 값이 같으면 "same", 크게 줄었으면 "hold"(지문을 남기고 그대로 둠 — 다음에 같은 값이면 받아들임), 아니면 "write"
  const guard1 = (k, day, next, old, id, f, drop) => {
    const P = GWC.dayPlan({ kind: k, id, f, days: [day], by: { [day]: next }, prev: old ? { [day]: { at: old.at, rows: old.rows } } : {}, cells: { [day]: { hold: holdOf(k, day) } }, now: Date.now() }), sg = GWC.rowsSig(next, f);
    if (P.hold[day] || (drop && holdOf(k, day) !== sg)) { (HOLD[k] = HOLD[k] || {})[day] = sg; return "hold"; } return P.write.length ? "write" : "same";
  };
  // 끝난 모양을 한 결과로: 글은 종류마다, 못 읽은 날(bad)·남은 날(rem)은 같은 칸으로. 아직 안 끝난 날(오늘 밤)의 0줄(soon)은 '없음 확인'이 아님 → 남은 날로
  const dayEnd = (k, R, saveErr, text, extra, part) => {
    saveErr.forEach((d) => { R.bad[d] = "save"; }); const soon = GWC.nightDays(k, R.none, Date.now()), wait = R.rem.concat(job.today ? [] : soon), bad = Object.keys(R.bad).sort(), ok = R.ok.filter((d) => !R.bad[d]).sort(), hold = Object.fromEntries(bad.filter((d) => (HOLD[k] || {})[d] && /^(partial|again)$/.test(R.bad[d])).map((d) => [d, HOLD[k][d]])), cOf = (c) => (c === "login" ? "session" : c === "again" ? "partial" : c);
    const o = { extra, part: { ...part, days2: ok, none: R.none.filter((d) => !soon.includes(d)).sort(), ng: GWC.nightDays(k, ok, Date.now()), ...(Object.keys(hold).length ? { hold } : {}), ...(bad.length + wait.length ? { left: bad.concat(wait).sort() } : {}) } };
    if (!bad.length) return good(text, o);
    const code = R.err ? (R.err.code || GWC.code(str(R.err.message))) : R.hung ? "slow" : cOf(R.bad[bad[0]]); step = `조회 ${bad[0]}`;
    return fail(code, R.err ? (R.err.own ? `${R.err.message}${ok.length ? ` · ${ok.length}일은 저장` : ""}` : `읽기 ${bad[0]}에서 멈춤: ${str(R.err.message)}`) : text, { ...o, noDiag: code === "partial" || code === "save", held: bad.every((d) => hold[d]) });
  };
  const badT = (R, bad) => `${bad.slice().sort().map(mdOf).join(", ")}`;

  // 메뉴별 매출현황: 하루씩 조회 → 시트 menuDay.날짜 = { at, rows: [{ c 분류, m 메뉴, s POS 이름, q 수량 }], h } (요일별 메뉴 쏠림 → 품목별 주말 배수, 객수)
  //  1.17.0 (11/17 KM 1번): job.today = 1이면 오늘 지금까지 중간값 → 완결된 하루 기록(menuDay.날짜)이 아니라 menuNow 에 둠(영업 중 값이라 학습에 섞지 않고 매시간 덮어씀)
  //  11/16~17 새 POS 첫날들은 소분류(분류 이름)를 메뉴로 읽었음 → 그렇게 저장된 날은 없는 날로 보고 다시 받음 (머리글에 메뉴명 칸이 있는데 메뉴로 소분류를 씀)
  const badMenuDay = (v, day) => !!(v && !(v.h && v.h.q === "002") && (v.h ? v.h.menu === "소분류" && (v.h.cols || []).some((c) => /메뉴\s*명/.test(String(c))) : day >= "2026-11-16")); // 11/16은 머리글 기록 전에 받음
  async function runMenu() {
    const today = !!job.today, keyOf = (d) => (today ? "menuNow" : "menuDay." + d), haveP = today ? Promise.resolve({}) : getK(dayKeys("menuDay.", job.from, job.to)).catch((e) => e); // 12/5: 그 날들 칸만
    const S = await openScreen("menu"), $ = S.$, d = S.d, L = S.L; if (dateInputs(S.W).length < 2) { step = "조회일"; throw err("screen", "메뉴별 매출현황 조회일 칸을 못 찾았어요"); }
    setStore(S, 1); const have = await haveP; if (have instanceof Error) throw have;
    const redo = arr(job.redo), days = today ? [job.to || today0()] : dayList(job.from, job.to).filter((x) => job.force || redo.includes(x) || !have[keyOf(x)] || badMenuDay(have[keyOf(x)], x)); if (job.close) days.reverse(); // 마감 묶음은 오늘부터 (21:20 사본에 담기게)
    const isTotal = (r) => Object.values(r).some((v) => /합계|소계|총계|^계$|total/i.test(str(v).trim()));
    const saveErr = [], chkBad = []; let rowsN = 0, use = null, nAll = 0;
    let saveQ = Promise.resolve(); // 시트 저장은 뒤에서 차례로 (하루 저장에 2~4초 → 조회를 막지 않게). 실패한 날은 따로 모음
    const keep = (day, rows, h) => {
      const old = today || badMenuDay(have[keyOf(day)], day) ? null : have[keyOf(day)], g = today ? "write" : guard1("menu", day, rows, old, "m", ["c", "m", "q"]); if (g === "hold") return NEW ? "partial" : "again";
      const at = Date.now(), v = { at, ...(today ? { day, partial: 1 } : {}), rows, ...(h ? { h } : {}) }; nAll += rows.length; if (today) rowsN = rows.length;
      saveQ = saveQ.then(() => (g === "same" ? null : set(keyOf(day), v))).then(() => (job.close && !today && day === today0() ? set("menuNow", { ...v, day, close: 1 }) : null)).catch(() => { saveErr.push(day); }); // 마감 묶음이면 '지금' 칸에도 마감 값 (21:20 사본이 낮 값을 담던 것)
      return "ok";
    };
    const read = async (day) => {
      step = "조회 " + day; let m002 = false; const old = today || badMenuDay(have[keyOf(day)], day) ? null : have[keyOf(day)];
      const r = await ask(S, {
        day: 1, once: today, prev: old ? arr(old.rows).length : 0, count: (rs) => rs.filter((x) => !isTotal(x) && str(x.sort) !== "0").length,
        // 11/20 (어사이드가 MIS 화면 스크립트를 읽음): 조회구분 콤보 #selCD_SEARCH 001 = 소분류(기본값, 화면이 열릴 때마다 001), 002 = 메뉴별, 003 = 대표메뉴별.
        //  새 POS(11/16~)는 001이면 분류 줄만 옴(메뉴 이름 없음 → menuProbe leafN 0). 조회 누르기 전에 002로 맞춤
        set: () => { setDates(S, day, day); m002 = (() => { try { const el = d.querySelector("#selCD_SEARCH"); if (!el || !$(el).data("combobox")) return false; if ($(el).combobox("getValue") !== "002") $(el).combobox("setValue", "002"); return $(el).combobox("getValue") === "002"; } catch (e) { return false; } })(); },
      });
      if (!r.ok) return r.how === "login" ? "login" : r.code;
      if (r.none) return today || !((await actOf(day)) > 0) ? "none" : "empty"; // 매출이 있던 날인데 메뉴가 0줄이면 조회가 덜 된 것
      step = "읽기 " + day; const grid = r.grid, isTree = L.isTree(grid), all0 = isTree ? r.rows : await allPages(S, grid), st = GWC.storeRows(all0, STORE), codes = st.f ? new Set(all0.map((x) => str(x[st.f]).trim()).filter(Boolean)).size : 0;
      if (st.other && !st.mine && codes > 1) return "store"; const allRows = st.mine ? st.rows : all0, cols = L.cols(grid); notePrint(S, "menu", grid);
      // 조회구분 002(메뉴별) 표: 평평한 표, sort 0 = 전체 합계(MG합계) · 1 = 중분류 소계(cd_menu 빈칸) · 2 = 메뉴 줄(cd_menu 있음).
      //  메뉴 줄: nm_type1 대분류 · nm_type2 중분류 · nm_type3 메뉴 긴 이름(머리글은 "소분류") · nm_type4 POS 짧은 이름 · Inquiry_Qty 수량. 소계 줄을 세면 두 번 셈
      if (m002 && allRows.some((x) => "cd_menu" in x && "sort" in x)) {
        const qOf = (x) => num("Inquiry_Qty" in x ? x.Inquiry_Qty : x.qty), tot = allRows.find((x) => str(x.sort) === "0"), b = tot ? qOf(tot) : NaN, sum = (a) => a.reduce((t, x) => t + (qOf(x) || 0), 0), off = (a) => isFinite(b) && Math.abs(sum(a) - b) > 0.5;
        let leaf = allRows.filter((x) => str(x.sort) === "2" && str(x.cd_menu).trim());
        if (!leaf.length) { await set("menuProbe", { at: Date.now(), day, q: "002", n: allRows.length, sorts: [...new Set(allRows.map((x) => str(x.sort)))].slice(0, 10), keys: Object.keys(allRows[0] || {}).slice(0, 30) }).catch(() => {}); return "screen"; }
        if (off(leaf)) { const s = GWC.sameRows(leaf); if (s.dup && !off(s.rows)) leaf = s.rows; } // 똑같은 줄이 두 번 와서 합계가 넘친 것이면 한 번만
        const rows = leaf.map((x) => ({ c: [x.nm_type1, x.nm_type2].map((y) => str(y).trim()).filter(Boolean).join(">"), m: str(x.nm_type3).trim(), s: str(x.nm_type4).trim(), q: qOf(x) })).filter((x) => x.m && x.q > 0);
        if (!rows.length) return today || !((await actOf(day)) > 0) ? "none" : "empty";
        use = { m: "nm_type3", c: "nm_type1>nm_type2", q: "Inquiry_Qty" };
        if (off(leaf)) { chkBad.push(day); if (SUM_BLOCK) return "chk"; } // 합계 대조: 메뉴 줄 수량 합(0·마이너스 포함) = 합계 줄(sort 0)
        return keep(day, rows, { q: "002", menu: "메뉴(nm_type3)", cat: "대분류>중분류", n: leaf.length });
      }
      const title = GWC.colT, TT = (c) => title(c) + " " + c.field;
      const qtyCol = cols.find((c) => /판매\s*수량/.test(title(c))) || cols.find((c) => /수량|qty/i.test(TT(c)) && !/금액|율|%|amt|전년|전월|대비|누적|목표/i.test(TT(c)));
      // 11/18 KM "포스기 변경으로 카테고리 / 메뉴명": 새 POS 표 = 대분류 | 중분류 | 소분류(Soup·Salad 같은 분류) | 메뉴코드 | 메뉴명(S).
      //  예전 표는 소분류 칸이 메뉴 이름이었음 → 메뉴명 칸이 있으면 그것을 먼저, 분류는 그 바로 위(소분류). 없으면 예전대로 소분류 = 메뉴, 중분류 = 분류.
      const nameCol = cols.find((c) => /메뉴\s*명/.test(title(c)));
      const menuCol = nameCol || cols.find((c) => /^소분류$/.test(title(c))) || cols.find((c) => /메뉴|menu|상품명|품목명/i.test(TT(c)) && !/코드|code|cd_|분류/i.test(TT(c)));
      const catCol = (nameCol && cols.find((c) => /^소분류$/.test(title(c)))) || cols.find((c) => /^중분류$/.test(title(c)) && c !== menuCol) || cols.find((c) => /분류|구분|cat/i.test(TT(c)) && c !== menuCol && !/코드|code|cd_/i.test(TT(c)));
      if (!qtyCol || !menuCol) throw err("screen", `메뉴별 매출현황 화면 모양이 바뀜 · 메뉴·수량 칸을 못 찾았어요 (머리글: ${cols.map(title).join(", ").slice(0, 200)})`);
      // 11/19 KM "메뉴 불러오기가 판매 없음으로 뜸, 16일부터 POS 바뀜": 새 화면은 분류(대·중·소분류) 줄 아래에 메뉴 줄이 자식으로 달린 표(treegrid)일 수 있음
      //  → getRows(맨 위 분류 줄만) 대신 getData를 자식까지 펼쳐 읽고, 메뉴 줄에 분류 칸이 비어 있으면 부모 줄의 분류를 이어받음
      const flat = [], walk = (a, pc) => arr(a).forEach((x) => { const c = catCol ? str(x[catCol.field]).trim() || pc : ""; flat.push({ r: x, c }); walk(x.children, c); }); walk(isTree ? L.ref(grid) : allRows, "");
      // 11/19 menuProbe: 새 화면 줄 217개(평평한 표, 분류 소계 줄 + 메뉴 줄)인데 메뉴명(S) 칸(nm_type4) 값이 메뉴 줄에 없었음 →
      //  메뉴코드가 있는 줄(메뉴 줄)에서 메뉴명 칸이 비면, 그 줄들에서 글자이고 값이 가장 여러 가지인 칸(nm·name·menu 이름 우선, 분류 칸 제외)을 메뉴 이름으로 씀
      const codeCol = cols.find((c) => /메뉴\s*코드/.test(title(c))) || cols.find((c) => /cd_?menu/i.test(c.field)), hasCode = (x) => !!(codeCol && str(x[codeCol.field]).trim()); let mKey = menuCol.field;
      if (codeCol) {
        const leaf = flat.filter((x) => hasCode(x.r));
        if (leaf.length && !leaf.some((x) => str(x.r[mKey]).trim())) {
          const skip = new Set(cols.filter((c) => /분류/.test(title(c))).map((c) => c.field).concat([codeCol.field, qtyCol.field])), cand = {};
          leaf.forEach((x) => Object.entries(x.r).forEach(([k, v]) => { if (k === "children" || skip.has(k)) return; const t = str(v).trim(); if (!t || /^[\d.,\-%:\s]+$/.test(t)) return; (cand[k] = cand[k] || new Set()).add(t); }));
          const best = Object.keys(cand).sort((a, b) => (/nm|name|menu/i.test(b) - /nm|name|menu/i.test(a)) || cand[b].size - cand[a].size)[0];
          if (best && cand[best].size >= Math.min(3, leaf.length)) mKey = best;
        }
      }
      use = { m: mKey, c: catCol ? catCol.field : "", q: qtyCol.field };
      const rowsOf = (a) => a.filter((x) => !isTotal(x.r) && !(codeCol && mKey !== menuCol.field && !hasCode(x.r))).map((x) => ({ c: x.c, m: str(x.r[mKey]).trim(), q: num(x.r[qtyCol.field]) })).filter((x) => x.m && x.q > 0);
      const rows = rowsOf(flat);
      if (!rows.length) {
        if (!flat.some((x) => !isTotal(x.r))) return today || !((await actOf(day)) > 0) ? "none" : "empty";
        // 줄은 있는데 메뉴 이름이 하나도 없으면 "판매 없음"이 아니라 화면을 못 읽은 것 → 머리글과 줄의 모양만 menuProbe에 남기고 실패로(다음에 다시 읽음)
        const some = (a) => a.slice(0, 4).map((x) => Object.fromEntries(Object.entries(x.r).filter(([k]) => k !== "children").map(([k, v]) => [k, shape(v)]))), leaf = codeCol ? flat.filter((x) => hasCode(x.r)) : flat.slice(-4);
        await set("menuProbe", { at: Date.now(), day, tree: isTree, n: flat.length, cols: cols.map((c) => `${c.field}=${title(c)}`).slice(0, 30), menu: title(menuCol), rows: some(flat), leafN: codeCol ? leaf.length : -1, leaf: some(leaf), sorts: [...new Set(flat.map((x) => str(x.r.sort)))].slice(0, 10), mKey, kids: flat.slice(0, 8).map((x) => arr(x.r.children).length) }).catch(() => {});
        return "screen";
      }
      // 합계 대조: 메뉴 줄 수량 합(0·마이너스 줄 포함) = 화면 합계 줄 수량?
      const chk = (a) => GWC.sumCheck(a.filter((x) => !codeCol || mKey === menuCol.field || hasCode(x)), L.foot(grid), (x) => num(x[qtyCol.field]), (x) => !isTotal(x) && !!str(x[mKey]).trim()), ck = chk(flat.map((x) => x.r)); let put = rows;
      if (ck && !ck.ok) { const s = GWC.sameRows(flat.map((x) => x.r)), c2 = s.dup ? chk(s.rows) : null; if (c2 && c2.ok) put = rowsOf(flat.filter((x) => s.rows.includes(x.r))); else { chkBad.push(day); if (SUM_BLOCK) return "chk"; } } // SUM_BLOCK 이면 그날은 저장 안 함 (다음에 다시 읽음)
      return keep(day, put, { cols: cols.map((c) => title(c) || c.field).slice(0, 30), menu: title(menuCol), cat: catCol ? title(catCol) : "" }); // h: 표 머리글 (11/17 새 POS 첫날 메뉴 이름이 분류 이름으로 옴 — 어느 칸에 메뉴 이름이 있는지 보려고)
    };
    const R = await dayLoop(days, read, (i, n) => `${i}/${n}일`); await saveQ;
    const bad = [...new Set(Object.keys(R.bad).concat(saveErr))], ok = R.ok.filter((x) => !saveErr.includes(x)).length;
    const text = (today ? `메뉴 판매(오늘) ${ok ? `지금까지 ${rowsN}가지 메뉴 저장` : bad.length ? "못 받음" : "아직 판매 없음 (영업 전이거나 화면에 아직 안 나옴)"}` : `메뉴 판매 ${ok}일 저장`) + (R.none.length && !today ? ` · 판매 없음 ${badT(R, R.none)}` : "") + (R.hung ? " · MIS가 응답하지 않아 멈췄어요" : "") + (bad.length ? ` · 못 받은 날 ${badT(R, bad)} (다시 누르면 그날만 받아요)` : "") +
      (R.rem.length ? ` · 남은 ${R.rem.length}일은 다시 누르면 이어서 받아요` : "") + (days.length ? "" : " · 새로 받을 날 없음") + (chkBad.length ? ` · ⚠ 합계 다른 날 ${badT(R, [...new Set(chkBad)])} (${SUM_BLOCK ? "저장 안 함, " : ""}MIS 화면 확인)` : "");
    return dayEnd("menu", R, saveErr, text, { days: ok, ...(bad.length ? { bad: bad.length } : {}), more: R.rem.length, chkBad: new Set(chkBad).size, ...(today ? { rows: rowsN } : {}) }, { n: nAll, ...(use ? { use } : {}) });
  }

  // Set판매현황 (11/15 KM 승인 "그래 읽고 너도 분석해봐", kind "sets")
  //  실제 화면(11/15 첫 조회): 매장마다 한 줄, 세트 종류마다 수량·금액·% 칸이 옆으로 늘어선 표(treegrid "tg").
  //   칸: 매장코드·매장명·Gross/Total/RESTAURANT/DELIVERY Sales·매장고객수(CUST_CNT)·PPA, 세트 합계(TOT_CNT), 세트별 *_CNT
  //   (ROANDPRE·ROMANTIC·ROMANTIC_SL·PREMIUM·ROMANTIC_CK·MGGGR 골고루·MTDB 미트더블·WINESET·WINE). 구성 메뉴는 이 화면에 없음
  //  하루씩 조회해서 이 매장(1345090) 줄의 세트별 수량·고객수만 시트 setDay.날짜 = { at, cust, tot, rows: [{ s 세트 칸, q 수량 }] } 에 둠. 금액·다른 매장은 저장 안 함
  //  메뉴 경로: 매출정보관리 › 매출분석(폴더) › Set판매현황. 최근 날부터 읽고 하루마다 바로 저장(창이 닫혀도 남게)
  //  1.11.0: job.today = 1이면 오늘 중간값 → setDay(완결된 하루)가 아니라 setNow = { at, day, partial: 1, cust, tot, rows } 에 둠 (매시간 되풀이 수집)
  //   오늘 줄이 아직 안 나오는 경우(영업 중 잠김)는 실패로 안 적고 그렇다고 적음 → 다음 시간대에 다시
  //  세트 칸의 짜임 (11/16 첫 실제 수집 28일로 확인, 28/28): ROANDPRE = 로맨틱·프리미엄 소계(ROMANTIC + ROMANTIC_SL + PREMIUM + ROMANTIC_CK),
  //   세트 합계 수량(TOT_CNT) = ROANDPRE + 나머지 세트(MGGGR · MTDB · WINESET …), WINE(와인)은 세트 합계에 안 들어감.
  //   예전엔 모든 칸을 그냥 더해 소계·와인이 겹쳐 28일 중 26일이 "합계 다름"으로 나왔음(읽기 오류가 아니었음). 새 세트 칸이 생기면 합계에 든다고 보고 더함 → 안 맞으면 ⚠로 알게 됨
  const SET_SUB = { ROANDPRE: ["ROMANTIC", "ROMANTIC_SL", "PREMIUM", "ROMANTIC_CK"] }, SET_OUT = ["WINE"];
  async function runSets() {
    const today = !!job.today; // 12/3: today면 끝날(없으면 오늘) 하루만 읽음. 예전엔 날짜 없이 오면 어제부터 28일을 거슬러 읽으며 setNow 한 칸을 28번 덮어써서 가장 옛날 날이 "오늘 중간값"으로 남았음 (11/28 19:16 setNow.day = 10/31)
    const to = today ? job.to || today0() : job.to, from = today ? to : job.from || addDay(to, -27), keyOf = (d) => (today ? "setNow" : "setDay." + d), haveP = today ? Promise.resolve({}) : getK(dayKeys("setDay.", from, to, 31)).catch((e) => e);
    const S = await openScreen("sets"), $ = S.$, L = S.L; if (!dateInputs(S.W).length) { step = "조회일"; throw err("screen", "Set판매현황 조회일 칸을 못 찾았어요"); }
    setStore(S); const have = await haveP; if (have instanceof Error) throw have;
    // 첫 판(11/15 15:2x)이 treegrid 줄을 못 읽고 28일을 빈 기록 { at, rows: [] }로 남겼음 → tot 칸이 없는 예전 기록은 다시 읽음
    const fresh = (v) => isObj(v) && "tot" in v, redo = arr(job.redo), days = dayList(from, to, 31).filter((x) => job.force || redo.includes(x) || !fresh(have[keyOf(x)])).reverse(); // 최근 날부터 (창 시간이 모자라면 옛날 쪽이 다음으로 밀림)
    const heads = (g) => arr(L.opt(g).columns).map((row) => row.map((c) => `${c.field || ""}=${GWC.colT(c)}${c.colspan ? "*" + c.colspan : ""}`)), aug = (v) => arr(v.rows).map((x) => ({ s: x.s, q: x.q })).concat([{ s: "#손님", q: v.cust }, { s: "#합계", q: v.tot }]);
    let probed = false, cols = null, use = null, hits = 0; const saveErr = [], chkBad = [], lone = []; let saveQ = Promise.resolve();
    const put = (day, v) => { saveQ = saveQ.then(() => set(keyOf(day), { at: v.at, ...(today ? { day, partial: 1 } : {}), cust: v.cust, tot: v.tot, rows: v.rows })).catch(() => { saveErr.push(day); }); };
    const log = []; let why = {}; /* 1/2: 못 읽은 조회가 왜 버려졌는지 남김 (금액이 아니라 비율만) */
    const provenRow = async (day, mine) => {
      why = {};
      let want = 0, other = 0; try { if (today) { const v = (await getK("nowSales")).nowSales || {}; want = v.day === day ? num(v.gross) : 0; other = await actOf(addDay(day, -1)); } else want = await actOf(day); } catch (e) { why.no = "read"; return null; }
      why.want = want > 0 ? 1 : 0; const near = (a, b, t) => b > 0 && Math.abs(a - b) <= b * t; if (!(want > 0)) return null; /* 오늘: 그새 더 팔릴 수 있어 조금 전 값 이상이면 받고, 어제 줄이면 안 받음 */ const fits = (v) => (today ? v >= want * 0.95 && v <= want * 1.3 + 1e6 && !(near(v, other, 0.02)) : near(v, want, 0.005));
      for (const g of L.grids()) { const p = GWC.pickCols("sets", L.cols(g), lastUse("sets")), gc = L.cols(g).find((c) => /^GROSS_SALES$/i.test(c.field)); if (!p.ok || !gc) { why.col = 1; continue; } const rows = L.raw(g), m = mine(rows, { use: p.use }), pct = (a, b) => (b > 0 && isFinite(a) ? Math.round((a / b) * 1000) / 10 : null); Object.assign(why, { m: m.length, code: rows.filter((x) => cell(x, p.use.store) === STORE).length, grand: rows.filter((x) => GWC.grandRow(x)).length, pct: m.length ? pct(num(m[0][gc.field]), want) : null, pctPrev: m.length ? pct(num(m[0][gc.field]), other) : null, set: m.length ? num(m[0][p.use.tot.field]) > 0 ? 1 : 0 : null }); if (m.length && fits(num(m[0][gc.field]))) /* 1/2 21:13 기록: 실제 표에는 이 매장 코드 줄이 둘(첫 줄 Gross 가 세 날 모두 그날 값과 100%) → 한 줄일 때만 받던 것이 맞는 자료를 버렸음. 읽는 줄도 첫 줄 */ return { ok: true, g, use: p.use, how: p.how, rows }; }
      return null;
    };
    const read = async (day) => {
      step = "조회 " + day; const t0 = mono(), old = !today && fresh(have[keyOf(day)]) ? have[keyOf(day)] : null, mine = (rs, P) => rs.filter((x) => !GWC.grandRow(x) && cell(x, P.use.store) === STORE);
      const r = await ask(S, { kind: "sets", day: 1, once: today, prev: old && (arr(old.rows).length || old.cust > 0) ? 1 : 0, set: () => setDates(S, day, day), count: (rs, P) => mine(rs, P).length });
      // 1/2: 새 줄인지 못 가려 버려지던 결과 → 그 줄의 Gross 가 이 날 Gross(따로 읽은 값)와 맞을 때만 이 날 결과로 봄 (앞 날짜 줄이면 Gross 가 달라 안 걸림)
      const how = r.how; why = {}; if (!r.ok && /^(same|timeout|error)$/.test(how)) { const hit = await provenRow(day, mine); if (hit) Object.assign(r, { ok: true, none: 0, code: "", P: hit }, { rows: hit.rows }); }
      if (log.length < 12) log.push({ day, how, ok: r.ok ? 1 : 0, code: r.code || "", n: r.n, seen: L.grids().map((g) => L.raw(g).length), ms: Math.round(mono() - t0), note: str(r.note).slice(0, 60), net: L.state(), ...(how !== "rows" ? { why } : {}) });
      if (!probed) { probed = true; await set("setProbe", { at: Date.now(), day, grids: L.grids().map((x) => ({ id: x.id || "", tree: L.isTree(x), cols: L.cols(x).map((c) => `${c.field}=${GWC.colT(c)}`), heads: heads(x), n: L.raw(x).length })) }).catch(() => {}); }
      if (!r.ok) return r.how === "login" ? "login" : r.how === "rows" ? "store" : r.code;
      if (r.none) { if (!today && (await actOf(day)) > 0) return r.how === "rows" ? "store" : "empty"; if (r.how === "rows") lone.push(day); return "none"; } // 매출이 있던 날이면 이 매장 줄이 없을 수 없음
      step = "읽기 " + day; const u = r.P.use, cs = L.cols(r.P.g), cnt = cs.filter((c) => /_CNT$/i.test(c.field) && !/^(CUST|TOT)_CNT$/i.test(c.field)), row = mine(r.rows, r.P)[0], q = (c) => { const v = c ? num(row[c.field]) : NaN; return isFinite(v) ? v : 0; };
      cols = { store: u.store.field, cust: u.cust.field, tot: u.tot.field, sets: cnt.map((c) => c.field) }; use = { store: u.store.field, cust: u.cust.field, tot: u.tot.field };
      const nameOf = (c) => c.field.replace(/_CNT$/i, "").toUpperCase(), fOf = new Map(cnt.map((c) => [nameOf(c), c])), qn = (n) => q(fOf.get(n));
      const v = { at: Date.now(), cust: q(u.cust), tot: q(u.tot), rows: cnt.map((c) => ({ s: c.field.replace(/_CNT$/i, ""), q: q(c), ...(SET_SUB[nameOf(c)] ? { sub: 1 } : {}) })).filter((x) => x.q) }; // sub: 소계 줄(더할 때 빼야 함)
      // 합계 대조: 소계 = 그 부분의 합, 세트 합계 = 소계 + 나머지(소계에 든 칸·와인 빼고)
      const inSub = new Set(Object.entries(SET_SUB).filter(([k]) => fOf.has(k)).flatMap(([, a]) => a)), leafSum = [...fOf.keys()].filter((n) => !inSub.has(n) && !SET_OUT.includes(n)).reduce((a, n) => a + qn(n), 0);
      hits++; if (Math.abs(v.tot - leafSum) > 0 || !Object.entries(SET_SUB).every(([k, a]) => !fOf.has(k) || qn(k) === a.reduce((t, n) => t + qn(n), 0))) { chkBad.push(day); if (SUM_BLOCK) return "chk"; }
      if (!today) { const g = guard1("sets", day, aug(v), old && { at: old.at, rows: aug(old) }, "s", ["s", "q"], old && old.cust > 0 && v.cust < old.cust * 0.75); if (g === "hold") return NEW ? "partial" : "again"; if (g === "write") put(day, v); } else put(day, v);
      if (job.close && !today && day === today0()) saveQ = saveQ.then(() => set("setNow", { ...v, day, close: 1 })).catch(() => {});
      return "ok";
    };
    const R = await dayLoop(days, read, (i, n) => `세트 ${i}/${n}일`);
    // 이 매장 줄이 없는 날: 다른 날은 읽혔으면(hits) 그날은 세트 없음으로 남김. 이틀 넘게 봤는데 한 날도 안 나오면 저장하지 않고 화면 모양만 남김(조회가 안 된 것일 수 있음)
    if (hits) R.none.filter((day) => !GWC.nightDays("sets", [day], Date.now()).length).forEach((day) => put(day, { at: Date.now(), cust: null, tot: 0, rows: [] }));
    else if (days.length) await post({ action: "merge", key: "setProbe", patch: { log, diag: { at: Date.now(), days: days.length, empty: R.none.length, failed: Object.keys(R.bad).length, grids: L.grids().map((x) => ({ id: x.id || "", tree: L.isTree(x), n: L.raw(x).length })), dates: dateInputs(S.W).map((i) => $(i).datebox("getValue")), inputs: [...S.d.querySelectorAll("input, select")].filter((i) => i.type !== "password" && /store|stor|shop|str|매장|brand|area|sel|cmb|gubun|type/i.test(i.id + i.name)).map((i) => `${i.tagName.toLowerCase()}#${i.id || "-"}=${safeVal(i.value)}`).slice(0, 12) } } }).catch(() => {});
    if (hits) await post({ action: "merge", key: "setProbe", patch: { log } }).catch(() => {});
    await saveQ; const bad = [...new Set(Object.keys(R.bad).concat(saveErr))], ok = R.ok.filter((x) => !saveErr.includes(x)).length, none0 = !hits && !today && R.none.length && days.length > 1;
    const chk = [...new Set(chkBad)].sort(), text = `${today ? "Set판매현황(오늘) " : "Set판매현황 "}${ok}일 저장` + (hits && R.none.length ? ` · 세트 판매 없음 ${R.none.length}일` : "") + (!hits && R.none.length ? ` · 이 매장 줄이 ${days.length > 1 ? "한 번도 " : ""}안 나옴(${today ? "영업 중엔 잠겨 있을 수 있음 · " : ""}저장 안 함)` : "") + (R.hung ? " · MIS가 응답하지 않아 멈췄어요" : "") + (bad.length ? ` · 못 받은 날 ${badT(R, bad)}` : "") + (R.rem.length ? ` · 남은 ${R.rem.length}일은 다음에` : "") + (days.length ? "" : " · 새로 받을 날 없음") +
      (chk.length ? ` · ⚠ 세트 합계 다른 날 ${chk.map(mdOf).join(", ")} (${SUM_BLOCK ? "저장 안 함, " : ""}MIS 화면 확인)` : "");
    if (none0) { R.none.forEach((x) => { R.bad[x] = "store"; }); R.none = []; }
    // '읽음' 도장은 못 읽은 날이 없을 때만 (12/31: 하루가 실패하면 to:null 을 적어 '다시 하기'가 오히려 안 걸리던 것). 한 줄도 못 봤으면 지난 도장 그대로. rule 2 = 소계·와인을 뺀 새 대조 기준(11/16)으로 본 결과
    const sp = stampOf("misSetScan", from, to); if (!today && !Object.keys(R.bad).length && !saveErr.length && (hits || !days.length)) await (sp ? set("misSetScan", { at: Date.now(), ...sp, days: ok, empty: R.none.length, left: R.rem.length, cols, chkBad: chk, rule: 2 }) : chk.length ? merge("misSetScan", { chkBad: chk, rule: 2 }) : Promise.resolve()).catch(() => {});
    return dayEnd("sets", R, saveErr, text, { days: ok, more: R.rem.length }, { n: hits, from, to, ...(use ? { use } : {}), ...(chk.length ? { chk } : {}) });
  }

  // ---------- MiscellaneousReport: 날마다 Gross · Total Sales · 순매출 ----------
  // 옵션 '일자별'(날짜마다 한 줄): 단추·체크칸 → 고르기 칸 → easyui 콤보 차례로 찾음
  const setDaily = (S, re, must) => {
    const { $, d } = S, was = step; step = "일자별";
    const box = [...d.querySelectorAll("input[type=radio], input[type=checkbox]")].find((i) => { const l = (i.id && d.querySelector(`label[for="${i.id}"]`)) || i.closest("label") || i.nextSibling; return re.test((l && l.textContent) || i.value || ""); });
    if (box) { if (!box.checked) box.click(); }
    else if (must) {
      const sel = [...d.querySelectorAll("select")].find((s) => [...s.options].some((o) => re.test(o.text)));
      if (sel) { sel.value = [...sel.options].find((o) => re.test(o.text)).value; sel.dispatchEvent(new Event("change", { bubbles: true })); if ($(sel).data("combobox")) $(sel).combobox("setValue", sel.value); }
      else {
        const cb = [...d.querySelectorAll("input")].find((i) => $(i).data("combobox") && ($(i).combobox("getData") || []).some((o) => re.test(JSON.stringify(o)))); if (!cb) throw err("screen", `${S.pre}옵션 '일자별'을 못 찾았어요`);
        const o = $(cb).combobox("getData").find((x) => re.test(JSON.stringify(x))); $(cb).combobox("select", o[$(cb).combobox("options").valueField]);
      }
    }
    step = was;
  };
  const redoOf = (cd) => { const o = {}; Object.keys(isObj(cd) && isObj(cd.redo) ? cd.redo : {}).forEach((d) => { if (isDay(d) && d >= addDay(today0(), -10) && isObj(cd.redo[d])) o[d] = cd.redo[d]; }); return o; };
  let REDO = {}; // 밤에 읽은 값이 확정과 달라 메뉴·Set을 다시 읽을 날 = { 날: { menu: 1, sets: 1 } }. 시트 closeDay.redo 에도 둠 → 창이 도중에 닫혀도 다음 창이 이어서 함 (12/31: 메모리에만 있어 사라지던 것)
  // 시트 forecast.날짜 의 act = Gross(MIS 값이 기준: 비었거나 다르면 바꿈), total·net = Total Sales·순매출(발주앱은 안 읽음. PL 보드·그록봇이 가져감, 11/14 KM)
  //  kind "now" (11/12 KM) = 오늘 지금까지 Gross만 → nowSales(1.11.0, 폰·피클·대시보드가 매출현황을 다시 열지 않고 읽음). 영업 중 값이라 Forecast 실제 칸(학습)에는 안 넣음
  //  칸 고르기 (12/31): 이름이 비슷한 첫 칸이 아니라 머리글 전체가 같은 칸(GWC.pickCols). 칸 자리가 지난번과 다르거나 칸 코드로만 고른 때는 화면 합계와 맞아야만 넣음
  //  아침에 확정값과 못 견준 밤(closeDay.ok 0)이 있으면 그날부터 같이 조회 (12/31: 월요일 아침 창이 막히면 일요일 밤 값이 확정으로 안 바뀌고 남던 것)
  async function runGross() {
    const now = job.kind === "now", tdy = today0(), to = job.to || tdy, cd0 = isObj(SEEN.closeDay) ? SEEN.closeDay : {}, wait = !now && isDay(cd0.day) && !cd0.ok && cd0.day < tdy && cd0.day >= addDay(tdy, -10) ? cd0.day : "9", from = [job.from || to, wait].sort()[0], want = dayList(from, to), night = now || from === tdy;
    const seen = now ? Promise.resolve({}) : getK(["forecast", "closeDay", "closeChk"]).catch((e) => e); // 화면을 여는 동안 같이 읽음
    const S = await openScreen("gross"), all0 = await seen; if (all0 instanceof Error) throw all0;
    const fc0 = isObj(all0.forecast) ? all0.forecast : {}, ns = isObj(SEEN.nowSales) ? SEEN.nowSales : {}, prev = night ? (ns.day === to && +ns.gross > 0 ? 1 : 0) : want.filter((d) => num((fc0[d] || {}).act) > 0).length; if (!now) FC = fc0;
    const L = S.L, isTotal = (r) => Object.values(r).some((v) => /합계|소계|총계|^계$|total|~/i.test(str(v).trim())), dayAt = (r, u) => (isTotal(r) ? "" : GWC.day(cell(r, u.day), from, to)), inn = (d) => !!d && d >= from && d <= to;
    const read = async () => {
      step = "조회"; const r = await ask(S, { kind: "gross", prev, span: want.length, once: now, set: () => { setDates(S, from, to); setStore(S, 1); setDaily(S, /일자별/, 1); }, count: (rs, P) => rs.filter((x) => inn(dayAt(x, P.use)) && num(x[P.use.gross.field]) > 0).length });
      if (!r.n && r.P) { const far = r.rows.map((x) => dayAt(x, r.P.use)).filter((d) => d && !inn(d)); if (far.length) throw err("date", `요청(${mdOf(from)}~${mdOf(to)}) 밖 날짜만 나옴 (${[...new Set(far)].slice(0, 3).map(mdOf).join(", ")}) · 조회일이 안 먹힌 것 같음`); }
      if (!r.ok) throw err(r.code, missT(S, r, from, to, 0));
      if (r.none) throw night ? err("nodata", `${mdOf(to)} 매출이 아직 없어요 (${kst().t} 조회 · 문 열기 전이거나 MIS에 아직 안 올라옴)`, { noDiag: 1 }) : err("empty", missT(S, r, from, to, 0));
      step = "읽기"; const u = r.P.use, st = GWC.storeRows(r.rows, STORE); if (st.other && !st.mine) throw err("store", `다른 매장 줄만 나옴 (${st.other}줄) · 매장 조건 확인`); // 일자별 줄의 매장 칸은 코드가 아니라 짧은 글이라(12/31 화면 기록) 코드가 보일 때만 가림
      const one = GWC.sameRows(st.rows), got = {}, tot = {}, net = {}, twice = [];
      one.rows.forEach((x) => { const dt = dayAt(x, u), v = num(x[u.gross.field]); if (!inn(dt) || !(v > 0)) return; if (dt in got) twice.push(dt); got[dt] = Math.round(v); [[u.total, tot], [u.net, net]].forEach(([c, o]) => { const y = c ? num(x[c.field]) : NaN; if (y > 0) o[dt] = Math.round(y); }); });
      if (twice.length) throw err("date", `같은 날짜가 두 번 나와요 (${[...new Set(twice)].map((d) => d.slice(5)).join(", ")}) · 옵션이 '일자별'인지 확인`);
      // 합계 대조: 날짜 줄(기간 밖 포함, 화면에 보인 것 전부)의 Gross 합 = 화면 합계 줄?
      return { u, how: r.P.how, got, tot, net, dup: one.dup, other: st.other, chk: GWC.sumCheck(one.rows, L.foot(r.P.g), (x) => num(x[u.gross.field]), (x) => !!dayAt(x, u)) };
    };
    let G = await read(); if (G.chk && !G.chk.ok && left() > T.q + T.reserve) G = await read(); // 합계가 다르면 한 번 더 조회 (그리는 도중에 읽었을 수 있음)
    const { got, tot, net, chk, u } = G, ds = Object.keys(got).sort(), sure = G.how.gross === "t" && !moved("gross", { gross: u.gross }).length, name = GWC.colT(u.gross) || u.gross.field;
    const part = { n: ds.length, from, to, use: useOf(u), ...(G.dup ? { dup: G.dup } : {}), ...(G.other ? { other: G.other } : {}) }, sumT = (t) => `${t} (표 합계 ${manOf(chk.table)} · 읽은 날 합 ${manOf(chk.rows)}) · MIS 화면 확인`;
    if (!sure && !(chk && chk.ok)) throw chk ? err("sum", sumT(`합계가 달라서 안 넣었어요 · 칸 "${name}"가 맞는지 모름`)) : err("screen", `Gross 칸이 확실하지 않음 ("${name}" · 칸 ${u.gross.field}) · 맞춰 볼 합계 줄도 없어 안 넣었어요`);
    const known = ds.filter((d) => d < tdy && num((fc0[d] || {}).act) > 0); if (!sure && known.length > 1 && !known.some((d) => Math.abs(num(fc0[d].act) - got[d]) < 1)) throw err("screen", `Gross 칸이 바뀐 것 같음 · "${name}"(칸 ${u.gross.field}) 값이 시트에 있던 ${known.length}일과 하나도 안 같아 안 넣었어요`); // 머리글이 옆 칸으로 옮겨 붙으면 합계는 맞음 → 지난 날 값과 같은 날이 있어야 그 칸
    if (now) { const v = got[to], at = Date.now(); await set("nowSales", { at, day: to, gross: v, by: "gw-agent" }).catch(() => {}); return good(`${mdOf(to)} 지금까지 Gross ${v.toLocaleString("ko-KR")}원 (${kst(at).t} 조회 · 학습엔 안 씀)`, { extra: { now: v, nowAt: at }, part }); }
    // 말이 안 되는 값이면 안 씀: 하루 Gross가 10만 원 미만·1억 초과, 또는 기존 값의 1/3~3배 밖
    const weird = ds.filter((d) => { const v = got[d], old = num((fc0[d] || {}).act); return v < 1e5 || v > 1e8 || (old > 0 && (v / old > 3 || v / old < 1 / 3)); });
    if (weird.length) throw err("range", `값이 이상해서 안 넣었어요 (${weird.map((d) => `${d.slice(5)} ${manOf(got[d])}`).join(", ")}) · 칸 "${name}"가 맞는지 확인`);
    if (SUM_BLOCK && chk && !chk.ok) return fail("sum", sumT("합계가 달라서 안 넣었어요"), { extra: { chk }, part, noDiag: 1 });
    step = "저장"; // 원 단위까지 MIS 값으로 맞추되, 글에는 빈 칸을 채운 날과 1만 원 넘게 달랐던 날만
    const patch = {}, more = {}, filled = [], diff = [];
    ds.forEach((d) => {
      const v = got[d], cur = fc0[d] || {}, old = num(cur.act), e = {}; if (tot[d] && num(cur.total) !== tot[d]) e.total = String(tot[d]); if (net[d] && num(cur.net) !== net[d]) e.net = String(net[d]); if (Object.keys(e).length) more[d] = e;
      if (old === v) return; if (!(old > 0)) filled.push(`${mdOf(d)} ${manOf(v)}`); else if (Math.abs(old - v) >= 1e4) diff.push(`${mdOf(d)} ${manOf(old)}→${manOf(v)}`); patch[d] = fc0[d] ? { act: String(v) } : { fc: "", act: String(v) };
    });
    if (Object.keys(patch).length) await merge("forecast", patch); if (Object.keys(more).length) await merge("forecast", more);
    FC = { ...fc0 }; ds.forEach((d) => { FC[d] = { ...FC[d], ...patch[d], ...more[d] }; });
    // 1.18.0 마감 수집 (12/5 KM "정확성"): 밤(문 닫은 뒤)에 읽은 그날 Gross는 closeDay에 남기고, 다음 날 이후 같은 날을 다시 읽으면 확정값과 견줘 closeChk(최근 30일)에 적음
    //  11/18 21:51에 읽은 값이 확정값보다 6만 원 적었음 → 밤 값이 확정인지 날마다 재서 보여 줌. 다르면(또는 못 견준 채 새 밤이 왔으면) 그날 메뉴·Set도 다시 읽음(REDO)
    const learn = {}, cd = isObj(all0.closeDay) ? all0.closeDay : {}, redo = redoOf(cd), shut = !!job.close && got[to] > 0; // shut = 오늘 마감 값을 읽음
    try {
      const at = Date.now(), withRedo = (o) => ({ ...o, redo: Object.keys(redo).length ? redo : undefined });
      const open = isDay(cd.day) && !cd.ok && cd.day < tdy, fin = open ? got[cd.day] || 0 : 0, df = fin - (+cd.gross || 0);
      if (fin) {
        const log = arr(all0.closeChk).filter((e) => e && e.day !== cd.day).concat([{ day: cd.day, night: +cd.gross || 0, final: fin, diff: df, nAt: cd.at || null, fAt: at }]).slice(-30);
        if (!shut) { if (df) redo[cd.day] = { menu: 1, sets: 1 }; await set("closeDay", withRedo({ ...cd, ok: 1, final: fin, diff: df, fAt: at, use: useOf(u) })); } await set("closeChk", log); learn.settle = GWC.settle(log);
      }
      if (shut) {
        if (open && (!fin || df)) redo[cd.day] = { menu: 1, sets: 1 };
        await set("closeDay", withRedo({ day: to, at, gross: got[to], total: tot[to] || null, net: net[to] || null, ok: 0, use: useOf(u) }));
        if (to === tdy) await set("nowSales", { at, day: to, gross: got[to], by: "gw-agent", close: 1 }); // 12/31: 21:20 사본(daySnap)이 20시 중간값을 담던 것 → 마감 값을 '지금' 칸에도
      }
    } catch (e) {} // 기록이 안 돼도 Gross 저장은 그대로
    REDO = redo;
    const none = want.filter((d) => d < ds[ds.length - 1] && !got[d]), miss = want.filter((d) => d > ds[ds.length - 1] && d < tdy); // 뒤에 다른 날 줄이 있는데 그날만 없으면 쉰 날. 맨 뒤쪽 날이 없으면 아직 안 올라온 것
    const o = { extra: { col: name, totalCol: u.total ? GWC.colT(u.total) || u.total.field : null, netCol: u.net ? GWC.colT(u.net) || u.net.field : null, days: ds.length, chk }, part: { ...part, days2: ds, none, ng: GWC.nightDays("gross", ds, Date.now()), ...(miss.length ? { left: miss } : {}), ...(learn.settle ? { learn } : {}) } };
    if (job.close && !shut) return fail("nodata", `${mdOf(to)} 매출이 아직 없어요 (${kst().t} 조회) · 앞 ${ds.length}일은 확인`, { ...o, noDiag: 1 }); // 마감 묶음인데 앞 날 줄만 나옴
    return good(`${ds.length}일 확인${filled.length || diff.length ? " · " + [filled.length ? `채움 ${filled.join(", ")}` : "", diff.length ? `고침 ${diff.join(", ")}` : ""].filter(Boolean).join(" · ") : " · 모두 같음"}${u.total ? ` · Total Sales ${Object.keys(more).length}일` : " · Total Sales 칸 없음"}${miss.length ? ` · 아직 없는 날 ${miss.map(mdOf).join(", ")}` : ""}${chk && !chk.ok ? ` · ⚠ 합계 다름 (표 합계 ${manOf(chk.table)} · 읽은 날 합 ${manOf(chk.rows)}, MIS 화면 확인)` : ""}`, o);
  }


  // ---------- MIS 메뉴 살펴보기 (11/13, kind "scout") ----------
  //  왼쪽 메뉴의 "이름만" 읽어 시트 gwScout에 둠 (화면을 열거나 자료를 읽지 않음). 어느 화면에서 발주·입고 내역을 받을 수 있는지 알아보는 첫 단계
  //  접힌 폴더는 펼침 단추(.tree-hit)나 트리 기능(expand)으로만 폄. 메뉴 이름(.tree-title)은 누르지 않음 = 화면이 열리지 않음
  async function runScout() {
    step = "메뉴 찾기";
    for (let k = 0; k < 75 && !trees().length; k++) await sleep(200);
    if (!trees().length) return fail(loginOn() ? "mislogin" : "menu", "MIS 왼쪽 메뉴를 못 찾음");
    const read = () => {
      const out = [];
      trees().forEach((w, fr) => {
        const els = [...w.document.querySelectorAll(".tree-title")], anc = (e) => { let n = 0; for (let x = e.parentElement; x && x !== w.document.body; x = x.parentElement) n++; return n; };
        const min = Math.min(...els.map(anc)), even = els.every((e) => (anc(e) - min) % 2 === 0);
        els.forEach((e) => {
          const t = (e.textContent || "").replace(/\s+/g, " ").trim().slice(0, 60); if (!t) return;
          const node = e.closest(".tree-node"), o = { t };
          if (node) { const hit = !!node.querySelector(".tree-hit"); o.d = Math.max(0, node.querySelectorAll(".tree-indent").length - (hit ? 0 : 1)); if (hit || node.querySelector(".tree-folder")) o.f = 1; }
          else o.d = (anc(e) - min) / (even ? 2 : 1);
          if (fr) o.fr = fr;
          out.push(o);
        });
      });
      return out;
    };
    step = "폴더 펴기";
    // 접힌 폴더를 한 겹씩 폄 (펴면 아래 폴더가 새로 보임). 더 펼 게 없거나, 펴도 두 번 연속 늘지 않으면 그만
    let how = "dom", last = read().length, same = 0;
    for (let round = 0; round < 12 && left() > T.reserve && !stop(); round++) {
      let did = 0;
      for (const w of trees()) {
        let hits = []; try { hits = [...w.document.querySelectorAll(".tree-hit.tree-collapsed")].slice(0, 80); } catch (e) {}
        for (const h of hits) {
          let ok = false;
          try { const $w = w.jQuery, node = h.closest(".tree-node"), root = $w && $w.fn && $w.fn.tree && node ? $w(h).closest("ul.tree") : null; if (root && root.length) { root.tree("expand", node); ok = true; how = "tree"; } } catch (e) {}
          if (!ok) { try { press(w, h); ok = true; if (how === "dom") how = "hit"; } catch (e) {} }
          if (ok) did++;
        }
      }
      if (!did) break;
      await sleep(700);
      const n = read().length; same = n === last ? same + 1 : 0; last = n;
      prog(`메뉴 ${n}개`);
      if (same >= 2) break;
    }
    const menus = read().slice(0, 1500);
    if (!menus.length) return fail("menu", "MIS 메뉴 이름을 못 읽음");
    step = "시트 저장";
    await set("gwScout", { at: Date.now(), n: menus.length, how, menus });
    return good(`MIS 메뉴 ${menus.length}개 이름을 읽음`, { extra: { n: menus.length } });
  }

  // ---------- 시간대별 매출현황 (11/13, kind "hour") ----------
  //  날짜마다 한 줄, 시간칸 AM_11(~12시)…AM_23(~24시) → Gross 줄만 요일 묶음(평일·토·일)으로 모아 누적 비율 hourShare 를 새로 만듦. from(어제−41) ~ to(어제) 한 번 조회. [조회]만 누름
  async function runHour() {
    const to = job.to, from = addDay(to, -41), HF = ["AM_11", "AM_12", "AM_13", "AM_14", "AM_15", "AM_16", "AM_17", "AM_18", "AM_19", "AM_20", "AM_21", "AM_22", "AM_23"], ENDS = [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]; // 22시까지 (23·24시는 22로 접음)
    const S = await openScreen("hour"), dayAt = (r, u) => GWC.day(cell(r, u.day), from, to); step = "조회";
    const r = await ask(S, { kind: "hour", span: 42, set: () => { setDates(S, from, to); setStore(S); setDaily(S, /일자별|일별/); }, count: (rs, P) => rs.filter((x) => { const d = dayAt(x, P.use); return d && d >= from && d <= to; }).length });
    if (!r.ok) throw err(r.code, missT(S, r, from, to, 0));
    step = "읽기"; const u = r.P.use, st = GWC.storeRows(r.rows, STORE); if (st.other && !st.mine) throw err("store", `${S.pre}다른 매장 줄만 나옴 (${st.other}줄) · 매장 조건 확인`);
    const grp = { wd: {}, sat: {}, sun: {} }, cnt = { wd: 0, sat: 0, sun: 0 }; let lo = "9999", hi = "0";
    st.rows.forEach((x) => {
      if (u.gub && !/gross/i.test(cell(x, u.gub))) return; const dt = dayAt(x, u); if (!dt || dt < from || dt > to) return;
      const tot = HF.reduce((a, f) => a + (num(x[f]) || 0), 0); if (!(tot > 0)) return;
      const wd = GWC.dow(dt), key = wd === 0 ? "sun" : wd === 6 ? "sat" : "wd"; cnt[key]++; if (dt < lo) lo = dt; if (dt > hi) hi = dt;
      HF.forEach((f, i) => { const e = Math.min(22, 12 + i); grp[key][e] = (grp[key][e] || 0) + (num(x[f]) || 0); });
    });
    if (cnt.wd < 10) return fail("partial", `시간대별 평일 자료가 적어요 (평일 ${cnt.wd}일) · 기간을 늘려 다시`);
    const build = (g) => { const per = ENDS.map((e) => g[e] || 0), tot = per.reduce((a, b) => a + b, 0); if (!(tot > 0)) return null; let run = 0; const cum = per.map((v) => { run += v; return Math.round((run / tot) * 1e4) / 1e4; }); cum[cum.length - 1] = 1; return cum; };
    const cur = {}; ["wd", "sat", "sun"].forEach((k) => { const c = build(grp[k]); if (c) cur[k] = { n: cnt[k], ends: ENDS, cum: c }; });
    // 안전장치: 각 곡선이 0→1로 단조 증가인지. 아니면 hourShare를 건드리지 않고 멈춤
    const okCurve = (c) => c && c.cum.length === ENDS.length && c.cum.every((v, i) => v >= 0 && v <= 1 && (i === 0 || v >= c.cum[i - 1] - 1e-9)) && c.cum[c.cum.length - 1] === 1;
    if (!okCurve(cur.wd)) return fail("range", "시간대별 곡선이 이상해서 안 바꿨어요 (평일)");
    step = "저장"; const prev = (await getK("hourShare")).hourShare || {}, next = { ...prev, from: lo, to: hi, note: prev.note || "시간대별 매출(Gross) 누적 비율. ends[k]시까지의 누적 비율 cum[k]. wd=월~금, sat, sun", src: "GW Agent 시간대별 조회", at: Date.now() };
    ["wd", "sat", "sun"].forEach((k) => { if (okCurve(cur[k])) next[k] = cur[k]; }); await set("hourShare", next);
    return good(`시간대별 비율 새로 만듦 (${lo.slice(5)}~${hi.slice(5)} · 평일 ${cnt.wd}·토 ${cnt.sat}·일 ${cnt.sun}일)`, { extra: { from: lo, to: hi, n: cnt.wd + cnt.sat + cnt.sun }, part: { use: useOf(u) } });
  }


  // ---------- 재고마감관리 화면 구조 살펴보기 (11/26 KM: 발주앱 인벤토리 합계를 MIS 월재고마감에 넣기 위한 준비) ----------
  //  경영정보 › 재고마감관리 › 1.실사재고등록 · 8.실사재고조회 를 열어 [조회]만 하고, 조회 조건·버튼·표 열(입력 칸 여부)·단위 값·품목 몇 줄(코드·이름·규격·단위만)을 stockProbe에 남김
  //  ⚠ 2.재고마감은 열지 않음. 저장·마감·확정·업로드는 누르지 않음. 재고 수량·금액 칸은 저장하지 않음
  async function runStockScout() {
    const out = { at: Date.now(), screens: [] };
    const NUMCOL = /수량|재고|금액|단가|원가|차이|합계|qty|amt|cnt|price/i, KEEP = /코드|품목|명|규격|단위|분류|구분|창고|code|nm|name|unit|spec/i, NAME = /작성자|사원|담당|등록자|수정자|이름|성명|USER/i;
    const title = GWC.colT;
    const txt = (v) => String(v ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
    for (const [label, RE] of [["실사재고등록", /^1\.\s*실사재고등록$/], ["실사재고조회", /^8\.\s*실사재고조회$/]]) {
      const S = { label };
      try {
        step = label + " 메뉴";
        await expandAll(RE, 1); const before = new Set(frames()); if (!clickLeaf(RE)) { S.err = "메뉴 못 찾음"; out.screens.push(S); continue; }
        const R = await waitFor(() => frames().filter((w) => w !== window.top && !isMenu(w) && !before.has(w)).find((w) => { try { return !!w.jQuery && w.document.body && w.document.body.innerText.length > 20; } catch (e) { return false; } }), 10000);
        if (!R) { S.err = "화면이 안 열림"; out.screens.push(S); continue; }
        await sleep(1500);
        const $ = R.jQuery, d = R.document;
        S.url = String(R.location.href).replace(/\?.*$/, "").slice(0, 160);
        // 조회 조건: 입력칸 이름·종류·지금 값(날짜·코드만), 고르는 칸의 보기
        S.inputs = [...d.querySelectorAll("input, select")].filter((i) => i.type !== "password" && i.type !== "hidden" && i.offsetParent !== null).slice(0, 30).map((i) => {
          const lab = (() => { const td = i.closest("td"); const prev = td && td.previousElementSibling; return txt((prev && prev.textContent) || (i.closest("label") || {}).textContent || ""); })();
          const kind = $ && $(i).data("datebox") ? "date" : $ && $(i).data("combobox") ? "combo" : i.tagName.toLowerCase() + ":" + (i.type || "");
          let opts = []; try { if ($ && $(i).data("combobox")) opts = ($(i).combobox("getData") || []).slice(0, 15).map((o) => txt(o.text || o.NM || o.name || JSON.stringify(o)).slice(0, 20)); } catch (e) {}
          const v = String(i.value || ""); return { id: i.id || i.name || "", lab, kind, v: /^[\d.\-\/]{4,10}$/.test(v) || /^\d{6,8}$/.test(v) ? v : v ? "(값 있음)" : "", opts };
        });
        S.buttons = [...d.querySelectorAll("a.l-btn, a.easyui-linkbutton, button, input[type=button]")].map((b) => (b.textContent || b.value || "").trim()).filter((t) => t && t.length < 20).slice(0, 30);
        // [조회]만 (이번 달 그대로 — 화면 기본값)
        step = label + " 조회";
        const btn = [...d.querySelectorAll("a, button, input[type=button], span.l-btn-text")].find((b) => /^조\s*회$/.test((b.textContent || b.value || "").trim()));
        if (btn && $) { const L = loader(R); await L.idle(T.q); const prev = L.arm(); press(R, btn.closest("a, button, input") || btn); const h = await L.awaitLoad(prev, T.q); await L.idle(T.q); S.pressed = "조회"; if (!/^(rows|none)$/.test(h.how)) S.err = "조회 결과가 안 옴"; }
        step = label + " 읽기";
        const G = $ ? tables($, d) : null; S.grids = (G ? G.grids() : []).map((g) => {
          const o = G.opt(g), cs = G.cols(g), rows = G.raw(g);
          const keep = cs.filter((c) => !NAME.test(title(c) + c.field) && KEEP.test(title(c) + " " + c.field) && !NUMCOL.test(title(c)));
          const units = new Set(); const uc = cs.find((c) => /단위|unit/i.test(title(c) + c.field)); if (uc) rows.forEach((r) => units.add(txt(r[uc.field])));
          return { id: g.id || "", n: rows.length, cols: cs.map((c) => `${c.field}=${title(c)}${c.editor ? " [입력:" + (typeof c.editor === "string" ? c.editor : c.editor.type || "?") + "]" : ""}${c.hidden ? " (숨김)" : ""}`),
            units: [...units].slice(0, 20), sample: rows.slice(0, 12).map((r) => Object.fromEntries(keep.map((c) => [c.field, txt(r[c.field])]))),
            // 품목 전체: [코드, 이름, 규격, 재고단위, 중분류] (수량 없음) — 앱 재고단위와 맞춰 보기용
            all: uc ? rows.slice(0, 600).map((r) => [txt(r.CD_ITEM), txt(r.NM_ITEM).slice(0, 30), txt(r.TX_SPEC).slice(0, 24), txt(r[uc.field]), txt(r.NM_MCODE)]) : [],
            ev: ["onClickCell", "onDblClickCell", "onClickRow", "onAfterEdit", "onBeginEdit"].filter((k) => o[k] && !/^function\s*\(\w*(,\s*\w+)*\)\s*\{\s*\}$/.test(String(o[k]))).map((k) => `${k}:${String(o[k]).slice(0, 300)}`) };
        });
        S.uploads = [...d.querySelectorAll("input[type=file]")].length;
      } catch (e) { S.err = `${step}: ${String(e && e.message || e).slice(0, 120)}`; }
      out.screens.push(S);
    }
    await set("stockProbe", out);
    return good(`재고마감관리 살펴보기 · ${out.screens.map((x) => `${x.label} ${x.err ? "✗ " + x.err : `표 ${(x.grids || []).length}개 · 열 ${((x.grids || [])[0] || { cols: [] }).cols.length} · 줄 ${((x.grids || [])[0] || {}).n ?? 0}`}`).join(" / ")} (조회만, 수량 저장 안 함)`);
  }

  // ---------- 실사재고등록 넣기 (12/31 KM "MIS 입력용 복사 말고 MIS 전송하면 GW 에이전트를 통해 1.실사재고등록 · 조회년월 당월 · 조회 후 재고수량에 입력 후 저장 / 0이거나 입력 없는 품목 체크") ----------
  //  ⚠ 이 파일에서 이 종류만 MIS에 씀. 폰 [MIS 전송]을 눌렀을 때만(kind "stockreg"). 넣을 값은 시트 invPush = { id(폰이 누른 요청 번호), ym, rows: [[품목코드, 수량, MIS 단위, 이름]] }
  //  ① 매장·년월·단위가 모두 맞는지 보고 ② 한 품목만 먼저 저장 → 다시 조회해 들어갔는지 확인한 뒤 ③ 나머지를 넣고 저장 ④ 다시 조회해 한 줄씩 대조
  //  앱에서 안 센 품목은 건드리지 않음(0으로 만들지 않음). 결과 invPushRes = { …, bad, skip, over(MIS에 있던 다른 값), prev(넣기 전 값 — 되돌릴 때), zero(0이거나 빈 품목) }
  //  ⚠ 2.재고마감 화면은 열지 않음. 삭제·라인삭제·초기화·엑셀은 누르지 않음
  //  2.0.0: 넣기를 시작한 요청은 저절로 다시 넣지 않음 — 이 창에서 다시 하지 않고(ONCE), 창이 닫혀 새 창이 같은 요청을 다시 맡으면(invPushRes.go) 조회해서 대조만 함
  async function runStockReg() {
    const F = "STOCK_QTY", no = (code, text, more) => fail(code, text, { noDiag: 1, ...more });
    if (Date.now() - (job.at || 0) > (T.regMax || 30 * 60e3)) return no("badreq", "보낸 지 30분이 넘어 넣지 않았어요 · 다시 눌러 주세요");
    const kv0 = await getK(["invPush", "invPushRes"]), P = kv0.invPush || {}, R0 = kv0.invPushRes || {}, ym = str(P.ym), ask0 = k0 === "stockreg" ? base.id : job.at; // 다른 일이 도는 중에 눌러 덧붙은 요청이면 폰이 누른 시각이 곧 번호. 서버가 넘겨 준 지난 일은 번호가 달라 안 넣음
    if (str(P.id) !== str(ask0) || !/^20\d\d-(0[1-9]|1[0-2])$/.test(ym) || !arr(P.rows).length) return no("badreq", "넣을 재고를 시트에서 못 찾았어요 · 다시 눌러 주세요");
    const want = P.rows.map(([code, q, unit, name]) => ({ code: str(code), q: Math.round(Number(q) * 100) / 100, unit: str(unit), name: str(name || code) })).filter((w) => /^\d+$/.test(w.code) && isFinite(w.q) && w.q >= 0);
    const began = str(R0.id) === str(P.id) ? R0 : isObj(R0.go) && str(R0.go.id) === str(P.id) ? R0.go : null, RE = /^1\.\s*실사재고등록$/; let W = null, oA, oC, hit = null; const notes = [];
    const codeOf = (fs) => fs.map((k) => str(W && W[k]).replace(/\d{5,}/g, "#").slice(0, 2500)); // 저장이 안 되면 화면 코드(글자만)를 남겨 고칠 수 있게
    try {
      step = "실사재고등록 메뉴"; await expandAll(RE, 1); const before = new Set(frames()); if (!clickLeaf(RE)) return fail(loginOn() ? "mislogin" : "menu", "1.실사재고등록 메뉴를 못 찾았어요");
      W = await waitFor(() => frames().filter((w) => w !== window.top && !isMenu(w) && !before.has(w)).find((w) => { try { return !!w.jQuery && w.document.body && w.document.body.innerText.length > 20; } catch (e) { return false; } }), 10000);
      if (!W) return fail(loginOn() ? "mislogin" : "menu", "실사재고등록 화면이 안 열렸어요");
      await sleep(1500);
      const $ = W.jQuery, d = W.document, L = loader(W);
      step = "조회년월·매장 확인";
      const wid = [...d.querySelectorAll("input, select")].map((i) => [i, ["datebox", "combobox", "textbox", "numberbox"].find((k) => $(i).data(k))]).filter(([, k]) => k), val = ([i, k]) => { try { return String($(i)[k]("getValue") ?? ""); } catch (e) { return String(i.value || ""); } };
      const mon = wid.filter((x) => /^20\d\d-?(0[1-9]|1[0-2])$/.test(val(x)));
      if (mon.length !== 1) return fail("screen", "조회년월 칸을 못 찾았어요");
      const nv = val(mon[0]).includes("-") ? ym : ym.replace("-", "");
      if (val(mon[0]) !== nv) { $(mon[0][0])[mon[0][1]]("setValue", nv); await sleep(200); if (val(mon[0]) !== nv) return fail("date", "조회년월을 " + ym + "로 못 바꿨어요"); }
      if (![...d.querySelectorAll("input")].some((i) => String(i.value).includes(STORE))) return fail("store", `이 매장(${STORE}) 화면이 아니에요`);
      const btnOf = (re) => { const b = [...d.querySelectorAll("a, button, input[type=button], span.l-btn-text")].filter((x) => re.test((x.textContent || x.value || "").trim())); return b.length ? b[0].closest("a, button, input") || b[0] : null; };
      const bQ = btnOf(/^조\s*회$/), bS = btnOf(/^저\s*장$/); if (!bQ || !bS) return fail("screen", "조회·저장 단추를 못 찾았어요");
      // 알림창·확인창: 넣는 동안만 확인은 "예", 글은 모아 둠
      oA = W.alert; oC = W.confirm; W.alert = (m) => { notes.push(String(m)); }; W.confirm = (m) => { notes.push("확인: " + m); return true; };
      const clickBox = () => { let n = 0; $(".messager-window:visible, .panel.window:visible").each(function () { const b = $(this).find(".messager-body"); if (!b.length) return; notes.push(b.text().trim()); const ok = $(this).find(".messager-button .l-btn, .dialog-button .l-btn").first(); if (ok.length) { ok[0].click(); n++; } }); return n; };
      const G = L.grids().find((g) => { const cs = L.cols(g); return cs.some((c) => c.field === F && c.editor) && cs.some((c) => c.field === "CD_ITEM"); });
      if (!G) return fail("screen", "재고수량 칸이 있는 표를 못 찾았어요"); notePrint({ L, btn: bQ }, "stockreg", G);
      // 조회: 줄 묶음이 새것으로 바뀐 것을 본 때만 믿음 (방금 화면에 넣은 값을 저장된 값으로 읽지 않게)
      const query = async () => {
        for (let t = 0; t < 2; t++) {
          await L.idle(T.q); clickBox(); const was = L.ref(G), prev = L.arm(); press(W, bQ);
          hit = await L.awaitLoad(prev, T.q, (g) => g === G); await L.idle(T.q); clickBox();
          const rs = L.ref(G); if (rs && rs !== was && rs.length) return rs; if (hit.how === "login") OUT = true;
        }
        return null;
      };
      const blank = (v) => v == null || String(v).trim() === "", qOf = (r) => (blank(r[F]) ? null : num(r[F])), same = (a, b) => a != null && isFinite(a) && Math.abs(a - b) < 0.0051;
      step = "조회"; prog("실사재고등록 조회 중");
      let rows = await query(); if (!rows) return fail(verdict(hit.how, 0, { prev: 1 }).code || "empty", "조회 결과가 안 나왔어요" + (notes.length ? " · MIS 안내: " + notes.slice(-1)[0].slice(0, 80) : ""));
      const other = rows.find((r) => !blank(r.CD_STORE) && String(r.CD_STORE) !== STORE), wrong = other || rows.find((r) => !blank(r.STOCK_YM) && String(r.STOCK_YM).replace(/\D/g, "").slice(0, 6) !== ym.replace("-", ""));
      if (wrong) return no(other ? "store" : "date", `조회된 줄이 ${ym} · 이 매장 것이 아니에요 (넣지 않음)`);
      try { /* 앱 인벤토리의 MIS 품목 목록을 이번 달 것으로 새로 (코드·이름·규격·단위·중분류만, 수량 없음). 12/31: 11월 목록이라 바뀐 코드가 빠져 있었음 */
        const sp = (await getK("stockProbe")).stockProbe, sc = sp && (sp.screens || []).find((x) => x.label === "실사재고등록"), g0 = sc && (sc.grids || [])[0], T1 = (v, n) => String(v ?? "").trim().slice(0, n);
        if (g0 && rows.length >= 100) { g0.all = rows.slice(0, 600).map((r) => [T1(r.CD_ITEM, 20), T1(r.NM_ITEM, 30), T1(r.TX_SPEC, 24), T1(r.NM_LOGISTICS_UNIT, 10), T1(r.NM_MCODE, 10)]); g0.n = rows.length; sp.listAt = Date.now(); await set("stockProbe", sp); }
      } catch (e) {}
      const unit = (r) => String(r.NM_LOGISTICS_UNIT ?? "").trim(), skip = [], todo = [], prev = [], over = [], round = [], more = [], cut = [];
      want.forEach((w) => {
        const hits = rows.filter((r) => String(r.CD_ITEM) === w.code);
        if (hits.length !== 1) { skip.push([w.code, w.name, hits.length ? "MIS에 두 줄" : "MIS 이번 달 목록에 없음"]); return; }
        if (unit(hits[0]).toUpperCase() !== w.unit.trim().toUpperCase()) { skip.push([w.code, w.name, `단위가 다름(앱 ${w.unit || "없음"} · MIS ${unit(hits[0]) || "없음"})`]); return; }
        const q = qOf(hits[0]); if (same(q, w.q)) return;
        todo.push(w); prev.push([w.code, q]); if (q) over.push([w.code, w.name, q, w.q]);
      });
      // 한 품목 넣기 → true 들어감 · false 못 넣음(까닭은 skip 에). 12/31: MIS는 "이월+입고가 0이면 재고는 0만" 같은 규칙으로 값을 되돌림 → 그 품목만 건너뜀
      // 12/31 KM "최대 예상 재고수량보다 많습니다 … 으로 뜨면 입력 가능한 수량으로 맞춰서 넣어": 이월 + 입고 − 출고까지만 넣고 cut 에 남김
      const maxOf = (r) => { const v = ["INIT_STOCK_QTY", "IN_QTY", "OUT_QTY"].map((k) => (blank(r[k]) ? 0 : num(r[k]))); return v.every((x) => x != null && isFinite(x)) ? Math.floor((v[0] + v[1] - v[2]) * 100 + 1e-6) / 100 : null; };
      const put = (w, first, again) => {
        const rs = L.ref(G), i = rs.findIndex((r) => String(r.CD_ITEM) === w.code), was = rs[i][F], n0 = notes.length;
        W.__regPut = () => {
          $(G).datagrid("beginEdit", i); const e = $(G).datagrid("getEditor", { index: i, field: F });
          if (!e) { $(G).datagrid("cancelEdit", i); return false; }
          e.actions.setValue(e.target, w.q); $(G).datagrid("endEdit", i); return true;
        };
        // 12/31 첫 실제 전송: 화면 함수가 window.event.type 을 봐서 "reading 'type'" 로 멈춤 → 발주 전송(mis.js inEventOf)처럼 그 프레임의 이벤트 안에서 넣음
        let ok = false, boom = null; W.__regRun = () => { try { ok = W.__regPut(); } catch (e) { boom = e; } };
        const h = new W.Function("return function () { window.__regRun(); };")(); d.addEventListener("x-appfill", h); d.dispatchEvent(new W.Event("x-appfill")); d.removeEventListener("x-appfill", h); delete W.__regPut; delete W.__regRun;
        if (boom) throw boom;
        clickBox(); const v = qOf(L.ref(G)[i]), said = notes.slice(n0), ask = said.find((x) => /^확인: /.test(x)), no = said.find((x) => x && !/^확인: /.test(x));
        if (ok && !same(v, w.q) && v != null && Math.abs(v - w.q) < 0.0501 && same(v * 10, Math.round(v * 10))) { round.push([w.code, w.name, w.q, v]); w.q = v; } /* MIS 칸이 소수 한 자리로 반올림 */
        const top = maxOf(L.ref(G)[i]);
        if (!again && said.some((x) => /최대\s*예상\s*재고수량보다\s*많/.test(x)) && top != null && top >= 0 && top < w.q - 0.0051) {
          const full = w.q; w.q = top; if (put(w, false, true)) { cut.push([w.code, w.name, full, w.q]); return true; }
          w.q = full; const s = skip[skip.length - 1]; if (s && s[0] === w.code) s[2] = `${s[2].replace(/ \(센 값.*$/, "")} (센 값 ${full} · 최대 ${top}도 안 들어감)`; return false;
        }
        if (ok && same(v, w.q)) { if (ask) more.push([w.code, w.name, w.q, ask.slice(4, 124)]); return true; }
        if (first && !no) throw err("screen", `${w.name} 재고수량 칸에 값이 안 들어감 (저장 안 함)`);
        if (!no && !same(v, num(was))) L.ref(G)[i][F] = was;
        skip.push([w.code, w.name, (no ? no.replace(/\s+/g, " ").slice(0, 70) : "칸에 값이 안 들어감") + ` (센 값 ${w.q})`]); return false;
      };
      const save = async () => { // 저장 요청이 끝나고 조용해질 때까지 (안 보이면 3초)
        press(W, bS); const t = mono(); let saw = false, quiet = 0;
        for (;;) { await sleep(80); const a = ($.active || 0) > 0, c = clickBox() > 0, el = mono() - t; if (a) saw = true; if (a || c) quiet = 0; else if (!quiet) quiet = mono(); if (quiet && mono() - quiet >= (saw ? 500 : 2500)) break; if (el > 60e3) break; }
      };
      const missOf = (list) => (rows ? list.filter((w) => { const r = rows.find((x) => String(x.CD_ITEM) === w.code); return !r || !same(qOf(r), w.q); }) : list), badOf = (list) => list.map((w) => { const r = rows && rows.find((x) => String(x.CD_ITEM) === w.code); return [w.code, w.name, w.q, rows ? (r ? qOf(r) : null) : "확인 못 함"]; });
      let bad = [], halt = "";
      // 폰에서 다시 눌러 요청이 바뀌었거나 이미 끝난 것으로 적혔으면 저장하지 않음 (옛 값과 새 값이 섞이지 않게)
      const mine = async () => { const q = await getK(["salesPush", "invPush"]), s = q.salesPush || {}; if (str(s.id) !== str(base.id)) replaced = true; else if (/^(done|error|cancel)$/.test(str(s.status))) halted = true; return !stop() && str((q.invPush || {}).id) === str(P.id); };
      const total = todo.length, rest = began ? [] : todo.slice(); if (began && total) { bad = badOf(todo); halt = "넣던 창이 도중에 닫혀 MIS 값만 다시 확인했어요 · 안 들어간 품목은 [MIS 전송]을 다시 눌러 주세요"; }
      for (const first of [true, false]) { // 한 품목 먼저 → 저장된 것을 보고 나머지
        if (!rest.length) break;
        if (!(await mine())) return yielded ? no("yield", "발주 전송이 먼저라 안 넣었어요 · 발주가 끝나면 다시 눌러 주세요") : no("newreq", "새 요청이 들어와 멈춤");
        if (first) await merge("invPushRes", { go: { id: P.id, at: Date.now(), prev } }); // 여기부터는 MIS에 들어갔을 수 있음 (못 적으면 넣지 않음)
        step = `${first ? 1 : rest.length}품목 넣기`; progAt = -1e9; prog(first ? `1 ~ 1 / ${total}품목 넣는 중` : `${total - rest.length + 1} ~ ${total} / ${total}품목 넣는 중`);
        const list = []; if (first) while (rest.length && !list.length) { const w = rest.shift(); if (put(w, true)) list.push(w); } else rest.splice(0).forEach((w) => { if (put(w)) list.push(w); });
        if (!list.length) continue;
        step = "저장"; await save();
        step = "저장 확인"; rows = await query();
        const miss = missOf(list); bad = bad.concat(badOf(miss));
        if (miss.length && first) { halt = "첫 품목이 MIS에 저장되지 않아 나머지는 넣지 않았어요"; break; }
      }
      const okN = want.length - skip.length - bad.length - (halt ? rest.length : 0);
      const zero = (rows || []).filter((r) => !blank(r.CD_ITEM) && !qOf(r)).map((r) => [String(r.CD_ITEM), String(r.NM_ITEM || "").trim().slice(0, 40), blank(r[F]) ? "" : 0, String(r.NM_MCODE || "").trim().slice(0, 10)]);
      const msgs = [...new Set(notes.filter((x) => x && !/^확인: /.test(x)))].slice(0, 5).map((x) => x.slice(0, 100));
      await set("invPushRes", { id: P.id, ym, at: Date.now(), n: want.length, saved: okN, same: want.length - skip.length - todo.length, bad, skip, over: over.filter((x) => !skip.some((y) => y[0] === x[0])), cut, round, more, prev: (began && arr(began.prev).length && began.prev) || prev, zero: rows ? zero : null, all: rows ? rows.length : 0, msgs, stop: halt });
      const fine = !bad.length && !halt && !!rows, text = `${+ym.slice(5)}월 실사재고 ${okN}/${want.length}품목 저장 확인${bad.length ? ` · 안 들어감 ${bad.length}` : ""}${skip.length ? ` · 못 넣음 ${skip.length}` : ""}${rows ? ` · 0이거나 빈 품목 ${zero.length}` : ""}${halt ? "\n" + halt : ""}${msgs.length && !fine ? "\nMIS 안내: " + msgs[0] : ""}`;
      return fine ? good(text, { part: { n: okN } }) : fail(rows ? "mismatch" : "unsure", text, { noDiag: !halt || !!began, part: { n: okN }, diag: { code: codeOf(["fn_Save", "fn_GridAfterEdit"]) } });
    } catch (e) {
      const dg = { err: str((e && e.stack) || e).slice(0, 600) }; try { dg.code = codeOf(["fn_Save", "fn_GridBeforeEdit", "fn_GridAfterEdit", "fn_GridEndEdit"]); } catch (x) {}
      return oops(e, { diag: dg });
    } finally { if (W && oA) { W.alert = oA; W.confirm = oC; } }
  }


  // ---------- 비교수불부(월) · 수불현황 (12/1 KM "GW 상황판은 너 스스로 계속 데이터를 수집해야 해, 내가 넣어 주는 방식이 아닌") ----------
  //  경영정보 › 재고마감관리 › 5.비교수불부(월)(없으면 3.수불현황)을 열어 그 달(job.ym, 없으면 지난달)로 [조회]만 하고 품목별 사용량을 읽음 → 시트 ledgerMis.YYYY-MM
  //  KM이 올리던 '품목별비교수불부' 엑셀과 같은 자료. job.scout = 1 이면 화면 모양만(입력칸·버튼·표 열·앞 몇 줄의 코드·이름, 수량 없음) ledgerProbe 에
  //  ⚠ 저장·마감·확정·삭제·업로드는 누르지 않음. 사람 이름 칸은 저장하지 않음
  async function runLedger() {
    const ym = /^\d{4}-\d\d$/.test(job.ym || "") ? job.ym : addDay(today0().slice(0, 8) + "01", -1).slice(0, 7); // 없으면 지난달
    const scout = !!job.scout, out = { at: Date.now(), ym, screens: [] };
    const NAME = /작성자|사원|담당|등록자|수정자|이름|성명|USER/i, NUM = /수량|재고|금액|단가|원가|차이|합계|사용|qty|amt|cnt|price|use/i;
    const title = GWC.colT;
    const txt = (v) => String(v ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
    const qty = (v) => { const x = str(v).trim() === "" ? 0 : num(v); return isFinite(x) ? x : null; }; // 빈칸은 0
    // 12/2 KM "수불현황도 참고 가능": 3.수불현황(STCL_Subul_S) 표에 이월·입고·이동·사용·재고(월말) 수량이 있음(12/2 살펴보기, 234줄) → 비교수불부 다음에 같이 읽어 ledgerStock.YYYY-MM
    const screens = [["비교수불부(월)", /^5\.\s*비교수불부/], ["수불현황", /^3\.\s*수불현황/]];
    let saved = null, stock = null;
    for (const [label, RE] of screens) {
      const S = { label };
      try {
        step = label + " 메뉴";
        await expandAll(RE, 1); const before = new Set(frames()); if (!clickLeaf(RE)) { S.err = "메뉴 못 찾음"; out.screens.push(S); continue; }
        const R = await waitFor(() => frames().filter((w) => w !== window.top && !isMenu(w) && !before.has(w)).find((w) => { try { return !!w.jQuery && w.document.body && w.document.body.innerText.length > 20; } catch (e) { return false; } }), 10000);
        if (!R) { S.err = "화면이 안 열림"; out.screens.push(S); continue; }
        await sleep(1500);
        const $ = R.jQuery, d = R.document;
        S.url = String(R.location.href).replace(/\?.*$/, "").slice(0, 160);
        // 조회 조건: easyui 원래 칸(숨김 포함)의 종류·값(날짜·달·코드처럼 보이는 값만)
        const widgets = [...d.querySelectorAll("input, select")].filter((i) => i.type !== "password" && $ && ["datebox", "combobox", "textbox", "numberbox", "combogrid"].some((k) => $(i).data(k)));
        const kindOf = (i) => ["datebox", "combogrid", "combobox", "numberbox", "textbox"].find((k) => $(i).data(k)) || "";
        const valOf = (i, k) => { try { return String($(i)[k]("getValue") ?? ""); } catch (e) { return String(i.value || ""); } };
        S.inputs = widgets.slice(0, 30).map((i) => { const k = kindOf(i), v = valOf(i, k); return { id: i.id || i.name || "", k, v: /^[\d.\-\/]{4,10}$/.test(v) || /^\d{6,8}$/.test(v) ? v : v ? "(값 있음)" : "" }; });
        // 달 칸(YYYY-MM · YYYYMM)을 그 달로
        step = label + " 달 넣기";
        S.set = [];
        for (const i of widgets) {
          const k = kindOf(i), v = valOf(i, k);
          let nv = null;
          if (/^\d{4}-\d\d$/.test(v)) nv = ym; else if (/^\d{6}$/.test(v) && /^20\d\d(0[1-9]|1[0-2])$/.test(v)) nv = ym.replace("-", "");
          else if (/^\d{4}-\d\d-\d\d$/.test(v) && /FR|FROM|ST|시작/i.test(i.id + i.name)) nv = ym + "-01";
          else if (/^\d{4}-\d\d-\d\d$/.test(v) && /TO|END|종료/i.test(i.id + i.name)) { const e = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5), 0)); nv = e.toISOString().slice(0, 10); }
          if (nv == null) continue;
          try { $(i)[k]("setValue", nv); S.set.push(`${i.id || i.name}:${v}→${nv}`); } catch (e) { S.set.push(`${i.id || i.name}: 못 넣음`); }
        }
        S.buttons = [...d.querySelectorAll("a.l-btn, a.easyui-linkbutton, button, input[type=button]")].map((b) => (b.textContent || b.value || "").trim()).filter((t) => t && t.length < 20).slice(0, 30);
        step = label + " 조회";
        const btn = [...d.querySelectorAll("a, button, input[type=button], span.l-btn-text")].find((b) => /^조\s*회$/.test((b.textContent || b.value || "").trim()));
        if (!btn || !$) { S.err = "조회 단추 없음"; out.screens.push(S); continue; }
        const L = loader(R); await L.idle(T.q); const prev = L.arm(); press(R, btn.closest("a, button, input") || btn);
        const got = await L.awaitLoad(prev, T.q); await L.idle(T.q);
        step = label + " 읽기";
        const gs = L.grids();
        S.grids = gs.map((g) => {
          const o = L.opt(g), cs = L.cols(g), rows = L.raw(g);
          const keep = cs.filter((c) => !NAME.test(title(c) + c.field) && !NUM.test(title(c)));
          return { id: g.id || "", n: rows.length, page: !!o.pagination, cols: cs.map((c) => `${c.field}=${title(c)}${c.hidden ? " (숨김)" : ""}`), sample: rows.slice(0, 5).map((r) => Object.fromEntries(keep.map((c) => [c.field, txt(r[c.field])]))) };
        });
        if (!/^(rows|none)$/.test(got.how)) S.err = "조회 결과가 안 옴";
        // 12/1 첫 실제 조회: 위 표(dataGrid1)는 매장 한 줄 요약, 품목 표(dataGrid2)는 매장 줄을 눌러야 채워짐 → 매장 줄을 눌러 품목 표를 불러옴
        const isItem = (g) => L.cols(g).some((c) => /NM_ITEM|품목\s*명/i.test(c.field + " " + title(c)));
        const gD = gs.find(isItem); if (gD && label !== "수불현황") notePrint({ L, btn }, "ledger", gD); const gM = gs.find((g) => g !== gD && (L.raw(g) || []).length);
        if (gD && !(L.raw(gD) || []).length && gM) {
          step = label + " 매장 줄 누르기";
          const mo = $(gM).datagrid("options"), mr = L.raw(gM) || [], idx = Math.max(0, mr.findIndex((r) => /수원/.test(String(r.NM_STORE || ""))));
          const wait = (p, ms) => L.awaitLoad(p, ms, (g) => g === gD, 6e3); // 품목 표가 채워지기를 기다림 (요청이 하나도 안 나가면 6초까지만)
          // 12/1 두 번째: 함수를 직접 부르면 안 채워짐 → 화면의 그 줄(tr)을 진짜로 누름(click → dblclick). 어떤 처리 함수가 있는지도 남김
          S.ev = ["onClickRow", "onDblClickRow", "onClickCell", "onDblClickCell", "onSelect"].filter((k) => typeof mo[k] === "function" && !/^function\s*\(\w*(,\s*\w+)*\)\s*\{\s*\}$/.test(String(mo[k]))).map((k) => `${k}:${String(mo[k]).replace(/\s+/g, " ").slice(0, 160)}`);
          const trs = (() => { try { return [...$(gM).datagrid("getPanel").find(".datagrid-view2 .datagrid-body tr.datagrid-row")]; } catch (e) { return []; } })();
          const tr = trs.find((t) => +t.getAttribute("datagrid-row-index") === idx) || trs[0];
          const cell = tr && (tr.querySelector('td[field="NM_STORE"] div') || tr.querySelector("td div") || tr);
          
          // 12/1 세 번째: 줄에 처리 함수가 없음 → 화면 스크립트에서 품목 표(dataGrid2)를 채우는 곳의 앞뒤 글(코드만)과 체크칸 이름, 줄 안 링크를 남김
          try {
            const code = [...d.scripts].map((x) => x.textContent || "").join("\n"), hits = [];
            for (const m of code.matchAll(/dataGrid2/g)) { if (hits.length >= 6) break; hits.push(code.slice(Math.max(0, m.index - 220), m.index + 160).replace(/\s+/g, " ").replace(/\d{4,}/g, "#")); }
            S.code = hits;
            S.checks = [...d.querySelectorAll("input[type=checkbox], input[type=radio]")].slice(0, 12).map((i) => `${i.id || i.name}=${i.checked ? "on" : "off"}:${((i.closest("label") || {}).textContent || (i.nextSibling && i.nextSibling.textContent) || (i.parentElement && i.parentElement.textContent) || "").replace(/\s+/g, " ").trim().slice(0, 30)}`);
            S.links = tr ? [...tr.querySelectorAll("a, [onclick], span[class]")].slice(0, 8).map((x) => `${x.tagName}.${x.className || ""}${x.getAttribute("onclick") ? " onclick=" + x.getAttribute("onclick").replace(/\d{4,}/g, "#").slice(0, 120) : ""}${x.getAttribute("href") ? " href=" + String(x.getAttribute("href")).replace(/\d{4,}/g, "#").slice(0, 120) : ""}`) : [];
          } catch (e) { S.code = ["읽기 실패: " + String(e && e.message || e).slice(0, 80)]; }
          // 12/1 네 번째: 화면 코드에 $('#tt').tabs({ onSelect }) — 품목 표는 아래 탭에 있고, 그 탭을 고르면 품목을 불러옴(ajax → dataGrid2 loadData) → 품목 표가 든 탭을 고름
          try {
            const tt = [...d.querySelectorAll(".easyui-tabs, .tabs-container, #tt")].find((x) => $(x).data("tabs"));
            if (tt) {
              const tabs = $(tt).tabs("tabs") || [], titles = tabs.map((t) => { try { return String($(t).panel("options").title || "").replace(/<[^>]+>/g, "").trim(); } catch (e) { return ""; } });
              S.tabs = titles; let ti = tabs.findIndex((t) => { try { return !!t[0].querySelector("#" + (gD.id || "dataGrid2")); } catch (e) { return false; } });
              if (ti < 0) ti = titles.findIndex((x) => /품목|상세|Item/i.test(x));
              if (ti >= 0) { const prev4 = L.arm(); try { $(tt).tabs("select", ti); } catch (e) {} if ($(tt).tabs("getSelected") && !(L.raw(gD) || []).length) { const o4 = $(tt).tabs("options"); try { if (typeof o4.onSelect === "function") o4.onSelect.call(tt, titles[ti], ti); } catch (e) {} } await wait(prev4, T.q); await L.idle(T.q); S.tabPick = `${titles[ti] || ti} 탭 → ${(L.raw(gD) || []).length ? "품목 " + (L.raw(gD) || []).length + "줄" : "안 채워짐"}`;
                // 12/1 다섯 번째: 탭만 고르면 안 채워짐 → 품목별 탭이 고른 채로 [조회]를 다시 누름 (조회 함수가 지금 탭을 보고 품목 표를 불러오는 듯)
                if (!(L.raw(gD) || []).length) { const prev5 = L.arm(); press(R, btn.closest("a, button, input") || btn); await wait(prev5, T.q); await L.idle(T.q); S.tabPick += ` · 다시 조회 → ${(L.raw(gD) || []).length ? "품목 " + (L.raw(gD) || []).length + "줄" : "안 채워짐"}`; }
              }
            } else S.tabs = "탭 없음";
          } catch (e) { S.tabPick = "탭 고르기 실패: " + String(e && e.message || e).slice(0, 80); }
          const link = !(L.raw(gD) || []).length && tr && tr.querySelector("a, [onclick]");
          if (link) { const p6 = L.arm(); press(R, link); await wait(p6, 8000); await L.idle(T.q); S.linkClick = (L.raw(gD) || []).length ? "링크로 채워짐" : "링크 눌러도 안 채워짐"; }
          if (cell && !(L.raw(gD) || []).length) {
            const p7 = L.arm(); press(R, cell); await wait(p7, 8000); await L.idle(T.q);
            if (!(L.raw(gD) || []).length) { const prev3 = L.arm(); cell.dispatchEvent(new R.MouseEvent("dblclick", { bubbles: true })); await wait(prev3, T.q); await L.idle(T.q); }
          }
          S.click = `${cell ? "줄 누름" : "줄을 못 찾음"} · ${(L.raw(gD) || []).length ? `품목 ${(L.raw(gD) || []).length}줄` : "품목 표가 안 채워짐"}`;
          S.after = gs.map((g) => ({ id: g.id || "", n: (L.raw(g) || []).length }));
        }
        // 읽기: 품목코드·품목명·규격·단위·사용량 열을 이름으로 찾음 (품목명 열이 있는 표, 없으면 가장 줄이 많은 표)
        if (!scout && gs.length && label === "수불현황") {
          // 열 머리글이 모두 '수량'·'금액'이라 열 이름(field)으로 읽음: I_CRYOVR 이월(=지난달 말 재고) · I_RCVD 입고 · I_TRSFR 이동입고 · O_TRSFR 이동출고 · O_CLAIM 반품 · O_USED 사용 · STOCK 재고(이 달 말)
          const g = gs.find((x) => L.cols(x).some((c) => c.field === "STOCK_QTY")), o = g && L.opt(g);
          // 12/2 첫 실제 조회: 쪽 나누기(pagination)가 켜진 표지만 한 쪽에 234줄이 다 나옴 → 전체 줄 수(total)보다 적게 받았을 때만 쪽마다 넘겨 모음
          let raw = g ? L.raw(g) || [] : [];
          if (g && o.pagination) {
            const total = L.total(g) || raw.length;
            S.pages = `${raw.length}/${total}`;
            if (total > raw.length) {
              const pg = $(g).datagrid("getPager"), size = +((pg.pagination("options") || {}).pageSize) || raw.length || 1, seen = new Map(raw.map((r) => [String(r.CD_ITEM), r]));
              for (let pno = 2; pno <= Math.ceil(total / size) && pno <= 20; pno++) { const prevP = L.arm(); try { pg.pagination("select", pno); } catch (e) { break; } await L.awaitLoad(prevP, T.q, (x) => x === g, 6e3); await L.idle(T.q); (L.raw(g) || []).forEach((r) => seen.set(String(r.CD_ITEM), r)); }
              raw = [...seen.values()]; S.pages += ` → ${raw.length}`; if (raw.length < total) S.err = `일부만 읽힘 (${total}줄 가운데 ${raw.length}줄)`; /* 12/31: 모자란 것을 그대로 저장하던 것 */
            }
          }
          if (!g) S.err = "재고(STOCK_QTY) 열 없음";
          else if (!S.err) {
            const F = { beg: "I_CRYOVR_QTY", rcv: "I_RCVD_QTY", tin: "I_TRSFR_QTY", tout: "O_TRSFR_QTY", claim: "O_CLAIM_QTY", used: "O_USED_QTY", end: "STOCK_QTY" };
            const rows = raw.map((r) => { const x = { code: txt(r.CD_ITEM), name: txt(r.NM_ITEM), unit: txt(r.NM_LOGISTICS_UNIT) }; Object.entries(F).forEach(([k, f]) => { x[k] = qty(r[f]); }); return x; }).filter((r) => r.name && r.end != null);
            const st = [...new Set(raw.map((r) => String(r.MAGAM_STATUS ?? "")))].slice(0, 4);
            if (rows.length) stock = { at: Date.now(), ym, src: "MIS 수불현황 (자동)", url: S.url, magam: st, pages: S.pages || "", rows };
            else S.err = "읽은 줄 0";
            S.read = { n: rows.length, magam: st };
          }
        } else if (!scout && gs.length) {
          const g = gD || gs.slice().sort((a, b) => (L.raw(b) || []).length - (L.raw(a) || []).length)[0], o = L.opt(g), cs = L.cols(g);
          const col = (re, not) => cs.find((c) => re.test(title(c) + " " + c.field) && !(not && not.test(title(c) + " " + c.field)));
          const cCode = col(/품목\s*코드|CD_ITEM/i), cName = col(/품목\s*명|NM_ITEM/i), cSpec = col(/규격|TX_SPEC/i), cUnit = col(/단위|UNIT/i), cUse = col(/실사\s*출고\s*수량|OUT_QTY_S\b/i) || col(/사용\s*량|USED?_QTY|USE_QTY/i, /금액|AMT|단가/i), cTheo = col(/이론\s*기준\s*출고\s*수량|OUT_QTY_T\b/i);
          if (o.pagination) { S.err = "표가 여러 쪽(페이지)이라 아직 못 읽음"; }
          else if (!cName || !cUse) { S.err = `열을 못 찾음 (품목명 ${cName ? "○" : "×"} · 사용량 ${cUse ? "○" : "×"})`; }
          else {
            const rows = (L.raw(g) || []).map((r) => ({ name: txt(r[cName.field]), code: cCode ? txt(r[cCode.field]) : "", spec: cSpec ? txt(r[cSpec.field]) : "", unit: cUnit ? txt(r[cUnit.field]) : "", usage: qty(r[cUse.field]), theo: cTheo ? qty(r[cTheo.field]) : null })).filter((r) => r.name && r.usage != null);
            S.read = { n: rows.length, cols: [cCode, cName, cSpec, cUnit, cUse, cTheo].map((c) => (c ? `${c.field}=${title(c)}` : "")) };
            // 마감 확인: 매장 요약 줄의 재고실사 출고금액 ÷ 이론기준 출고금액 (10월 1.01). 실사를 아직 안 넣은 달은 크게 벗어남 → ok:false 면 앱이 안 씀
            const mrow = gM ? (L.raw(gM) || []).find((r) => /수원/.test(String(r.NM_STORE || ""))) || (L.raw(gM) || [])[0] : null;
            const amtS = mrow ? qty(mrow.OUT_AMT_S) : null, amtT = mrow ? qty(mrow.OUT_AMT_T) : null, ratio = amtS != null && amtT ? Math.round((amtS / amtT) * 1000) / 1000 : null;
            const conf = cCode ? (L.raw(g) || []).filter((r) => /확인|완료|Y/.test(String(r.NM_CONFIRM || ""))).length : 0;
            if (rows.length) { saved = { at: Date.now(), ym, src: "MIS " + label + " (자동)", url: S.url, cols: S.read.cols, ratio, confirmed: conf, ok: ratio != null && ratio >= 0.6 && ratio <= 1.6, how: [S.click, S.tabPick].filter(Boolean).join(" / ").slice(0, 160), rows }; }
            else S.err = S.err || "읽은 줄 0";
          }
        }
      } catch (e) { S.err = `${step}: ${String(e && e.message || e).slice(0, 120)}`; }
      out.screens.push(S);
    }
    if (scout || !saved || !stock) await set("ledgerProbe", out).catch(() => {});
    if (scout) return good(`수불 화면 살펴보기 ${ym} · ${out.screens.map((x) => `${x.label} ${x.err ? "✗ " + x.err : `표 ${(x.grids || []).length}개 · 줄 ${((x.grids || [])[0] || {}).n ?? 0}`}`).join(" / ")} (조회만)`);
    if (stock) await set("ledgerStock." + ym, stock);
    if (!saved) return fail(loginOn() ? "mislogin" : (/^(menu|screen|partial)$/.exec(GWC.code(out.screens[0].err || "")) || ["empty"])[0], `수불 ${ym} 못 읽음 · ${out.screens.map((x) => `${x.label} ${x.err || "?"}`).join(" / ")}${stock ? ` (수불현황 재고 ${stock.rows.length}품목은 저장)` : ""}`);
    await set("ledgerMis." + ym, saved);
    return good(`${ym} 비교수불부 ${saved.rows.length}품목${stock ? ` · 수불현황 재고 ${stock.rows.length}품목` : ""} 읽음 (조회만)`, { extra: { ledgerYm: ym, ledgerN: saved.rows.length, stockN: stock ? stock.rows.length : 0 } });
  }

  // ---------- LineCheck현황 (11/26 KM: 경영정보 › 매장운영관리 › 관리메뉴 › LineCheck현황, 당일 조회 → FOH·BOH2 ○/△/X, X면 한글표시사항 앱 알림) ----------
  //  1단계(지금): 화면을 조회만 해서 표 모양과 칸 값을 시트 lineCheckProbe·lineCheck.날짜에 남김(알림은 아직 안 보냄 — 화면 모양을 본 뒤 규칙을 붙임)
  //  사람 이름처럼 보이는 칸(이름·성명·작성자·사원·담당·ID·전화)은 저장하지 않음. 조회 말고는 아무것도 누르지 않음
  async function runLineCheck() {
    const day = job.to || today0(), S = await openScreen("linecheck"), { W: R, $, d, L } = S, had = getK(["lineCheckCfg"].concat(Array.from({ length: 31 }, (_, b) => "lineCheck." + addDay(day, -b)))).catch((e) => e);
    step = "조회"; const kvAll = await had; if (kvAll instanceof Error) throw kvAll; /* 12/31: 설정을 못 읽었는데 기본값으로 알림을 보내면 KM이 끈 알림이 나가거나 같은 글이 두 번 감 */ const seen0 = kvAll["lineCheck." + day] || {};
    const r = await ask(S, { prev: Object.keys(isObj(seen0.status) ? seen0.status : {}).length ? 1 : 0, set: () => { setDates(S, day, day); setStore(S); } });
    if (!r.ok) throw err(r.code, missT(S, r, day, day, 0)); // 12/31: 조회가 실패해도 그대로 가서 그날 기록을 빈 것으로 덮던 것
    step = "읽기";
    const title = GWC.colT;
    const NAME = /이름|성명|작성자|사원|담당|아이디|\bID\b|전화|연락|사번|매장|점포/i; // 사람 이름·매장명 칸은 저장 안 함(매장명은 이 매장 줄 고르기에만)
    const txt = (v) => String(v ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
    const grids = L.grids().map((g) => {
      const cs = L.cols(g), keep = cs.filter((c) => !NAME.test(title(c)));
      const rs = (L.raw(g) || []).slice(0, 60).map((r) => Object.fromEntries(keep.map((c) => [c.field, txt(r[c.field])])));
      // △·X 칸을 누르면 무엇이 열리는지 보려고: 칸 서식(formatter) 이름과 화면에 그려진 칸 속 링크·onclick 앞부분만
      const fm = keep.filter((c) => c.formatter).map((c) => `${c.field}:${String(c.formatter).slice(0, 160)}`).slice(0, 8);
      const links = [...((g.closest && g.closest(".datagrid-wrap, .datagrid")) || d).querySelectorAll("td [onclick], td a")].slice(0, 12).map((a) => (a.getAttribute("onclick") || a.getAttribute("href") || "").slice(0, 160));
      return { id: g.id || "", cols: keep.map((c) => `${c.field}=${title(c)}`), drop: cs.length - keep.length, n: (L.raw(g) || []).length, rows: rs, fm, links };
    });
    // 11/26 KM: O면 O · △면 왜 △인지 확인(△ 칸을 눌러 상세를 읽음) · X면 한글표시사항 앱(수원)에 "X" 알림
    const norm = (v) => (/^[○◯Oo]$/.test(v) ? "O" : /^[Δ△]$/.test(v) ? "△" : /^[XxＸ×]$/.test(v) ? "X" : "");
    const SEC = /FOH|BOH/i, mine = (r, g) => { const st = g.cs.filter((c) => /매장|점포/.test(title(c))).map((c) => txt(r[c.field])); return !st.length || st.some((v) => /수원|1345090/.test(v)) || !st.some((v) => v); };
    const LC = kvAll.lineCheckCfg || {}, lcSecs = LC.secs || {};
    /* 11/28 KM "라인체크 알림에 조건·기능 더": 시트 lineCheckCfg = { on, time, lunch, secs, x, kinds: { chk, inp, pic }, min, names, skip, qp, okNote, skipSun }
       단계: 오늘이고 마지막 확인 시각(time) 전이면 '런치'(런치 칸만 · 사진은 안 따짐), 그 뒤·지난 날은 '마지막'(런치+디너+사진). 요청에 phase가 있으면 그대로 */
    const hmN = kst().t;
    const finT = /^\d\d:\d\d$/.test(LC.time || "") ? LC.time : "20:00";
    const phase = job.phase === "lunch" || job.phase === "full" ? job.phase : day === today0() && hmN < finT ? "lunch" : "full", lunchOnly = phase === "lunch";
    const judge = (k) => !(lunchOnly && / 디너$/.test(k));
    const kindOn = (k) => !(LC.kinds && LC.kinds[k] === 0);
    const skipWords = (LC.skip == null ? "BRUNCH, 사워도우, sourdough" : String(LC.skip)).split(/[,\n]/).map((w) => w.trim().toLowerCase()).filter(Boolean);
    const skipRow = (r) => { const t = [r.KINDNAME, r.CATEGORYNAME, r.ITEMNAME].map((v) => String(v ?? "").toLowerCase()).join(" "); return skipWords.some((w) => t.includes(w)); };
    const secOn = (key) => { const k = key.split(" ")[0]; return k in lcSecs ? !!lcSecs[k] : k === "FOH" || k === "BOH2"; };
    const main = L.grids().find((g) => L.cols(g).some((c) => /^(FOH|BOH\d*)_(LUNCH|DINNER)$/i.test(c.field) || SEC.test(title(c))));
    if (!main) throw err("screen", `LineCheck현황 화면 모양이 바뀜 · FOH·BOH 칸을 못 찾았어요 (머리글: ${L.grids().flatMap((g) => L.cols(g).map((c) => title(c) || c.field)).join(", ").slice(0, 200)})`); notePrint(S, "linecheck", main);
    const status = {}, sum = [], fieldOf = {};
    L.grids().forEach((g) => { const cs = L.cols(g); L.raw(g).forEach((r) => { if (!mine(r, { cs })) return; cs.forEach((c) => { const v = norm(txt(r[c.field])); if (!v) return; const m = /^(FOH|BOH\d*)_(LUNCH|DINNER)$/i.exec(c.field), key = m ? `${m[1].toUpperCase()} ${m[2].toUpperCase() === "LUNCH" ? "런치" : "디너"}` : SEC.test(title(c)) ? title(c) : ""; sum.push(`${key || title(c) || c.field}=${v}`); if (key && secOn(key)) { status[key] = v; fieldOf[key] = c.field; } /* 11/26 KM "BOH는 우리는 안 해" → 기본 FOH·BOH2만. 11/28: 알림 설정 화면에서 고름(lineCheckCfg.secs) */ }); }); });
    if (!sum.length && arr(seen0.marks).length) throw err("screen", "LineCheck현황 표에서 ○△X를 하나도 못 읽었어요 (아까는 있었어요) · 앞 기록은 그대로 둠"); // 읽지 못한 것을 '표시 없음'으로 덮지 않음
    // 실제 화면(11/26 첫 조회): 열 = DATE · BOH_LUNCH · BOH_DINNER · FOH_LUNCH · FOH_DINNER · BOH2_LUNCH · BOH2_DINNER (+ 마지막 저장일자·시간), 머리글은 LUNCH/DINNER뿐이라 칸 이름(field)으로 구역을 앎
    // △ 상세: 칸 속 링크를 눌러 열린 표·입력칸을 그대로 모양만 남김(규칙은 첫 실제 화면을 본 뒤 붙임). 저장·확인 단추는 안 누름
    const tri = Object.keys(status).filter((k) => status[k] === "△" && judge(k)), detail = {};
    const mainG = new Set(L.grids());
    const evs = L.grids().map((g) => { const o = L.opt(g); return ["onClickCell", "onDblClickCell", "onClickRow", "onDblClickRow", "onSelect"].map((k) => (o[k] && !/^function\s*\(\w*(,\s*\w+)*\)\s*\{\s*\}$/.test(String(o[k])) ? `${k}:${String(o[k]).slice(0, 400)}` : "")).filter(Boolean); });
    const detailRows = {};
    const triSec = [...new Set(tri.map((k) => k.split(" ")[0]))]; // 런치·디너는 같은 팝업(fn_LineChk_Pop(index, "BOH2")) → 구역마다 한 번
    for (const sec of triSec.slice(0, 3)) {
      try {
        // △ 칸 누르기(11/28: 런치 O · 디너 △면 △인 디너 칸을 누름 — 예전엔 런치 칸부터 눌러 상세를 못 읽을 수 있었음): 칸 속 링크가 있으면 그것, 없으면 표의 그 칸(td[field]) — easyui 표는 칸 누름(onClickCell)으로 상세를 엶
        const td = d.querySelector(`.datagrid-body td[field="${fieldOf[tri.find((k) => k.split(" ")[0] === sec)] || fieldOf[sec + " 런치"] || fieldOf[sec + " 디너"] || fieldOf[sec]}"]`), a = (td && td.querySelector("a, [onclick]")) || (td && (td.querySelector(".datagrid-cell") || td));
        if (!a) { detail[sec] = { err: "△ 링크 없음" }; continue; }
        const pre = new Set(frames()), opened = []; const hook = (w) => { try { const f = w.open; w.open = function (u) { opened.push(String(u || "").slice(0, 200)); return f.apply(this, arguments); }; return () => { w.open = f; }; } catch (e) { return () => {}; } }; const un = [hook(R), hook(window.top)];
        press(R, a); await sleep(2500); await L.idle(T.q); un.forEach((f) => f());
        const fs = frames().filter((w) => !pre.has(w)); const W = fs.find((w) => { try { return !!w.jQuery; } catch (e) { return false; } }) || R;
        const $w = W.jQuery, dw = W.document;
        const gs = $w ? [...dw.querySelectorAll("table[id], div[id]")].filter((el) => $w(el).data("datagrid") && !mainG.has(el)) : []; // 목록 표는 빼고 새로 열린 상세 표만
        { const pg = gs.find((g) => /Pop/i.test(g.id)) || gs[0]; if (pg) detailRows[sec] = ($w(pg).datagrid("getRows") || []).slice(0, 600); }
        detail[sec] = { url: String(W.location.href).slice(0, 160), dlg: [...d.querySelectorAll(".window .panel-title, .dialog .panel-title")].map((x) => x.textContent.trim()).slice(0, 4), grids: gs.map((g) => { const o = $w(g).datagrid("options"), cs = [].concat(...(o.frozenColumns || []), ...(o.columns || [])).filter((c) => c.field && !NAME.test(title(c))); const rs = $w(g).datagrid("getRows") || []; return { id: g.id || "", cols: cs.map((c) => `${c.field}=${title(c)}`), n: rs.length, rows: rs.slice(0, 450).map((r) => cs.map((c) => txt(r[c.field]).slice(0, 24))) }; }), imgs: dw.querySelectorAll("img").length, opened, newFrames: fs.map((w) => { try { return String(w.location.href).slice(0, 160); } catch (e) { return "?"; } }) };
      } catch (e) { detail[sec] = { err: String(e && e.message || e).slice(0, 120) }; }
    }
    // △ 이유 (11/26 KM 규칙, 실제 상세 팝업 PopdataGrid: KINDNAME 대분류 · ITEMNAME 체크항목 · VALUE1 런치체크 · VALUE2 디너체크 · VALUE3 런치입력 · VALUE4 디너입력 · VALUE6 프라잉오일 · VALUE7 이미지, 줄 번호 = 화면 순서 1부터)
    //  37~72 = 체크 아닌 입력(런치·디너 둘 다), 71·72 = 런치 100이면 됨 · 67~72·179~180·227~228 = 사진 필요 · 407~408 = 사진 + 런치입력 사유 · 프라잉오일 Y/N은 따지지 않음
    //  브런치는 판매 안 함(뺌) · 사워도우는 11/25 삭제 메뉴(뺌) · 1~36(Quality Page·교육)과 409~410은 KM 답 전까지 '확인'으로만 적음(알림 안 함)
    const why = {}, itemsOf = {};
    const nameOf = (r) => String(r.ITEMNAME || r.CATEGORYNAME || r.KINDNAME || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 24);
    for (const sec of triSec) {
      const D = detailRows[sec]; if (!D) continue;
      const miss = [], ask = [], items = [];
      D.forEach((r, i) => {
        const n = i + 1, it = nameOf(r), has = (v) => txt(v) !== "";
        if (skipRow(r)) return;
        const need = []; /* [종류, 글] 종류: chk 체크 · inp 온도·입력·사유 · pic 사진 */
        const chk = () => { const l = txt(r.VALUE1) !== "Y", dn = !lunchOnly && txt(r.VALUE2) !== "Y"; if (l || dn) need.push(["chk", lunchOnly ? "런치체크" : l && dn ? "체크" : l ? "런치체크" : "디너체크"]); };
        if (sec !== "BOH2") { /* 번호 규칙은 BOH2 상세표 기준. 다른 구역(FOH 등)의 △는 체크 안 된 줄만 (입력 칸이 있는 줄은 뺌) */
          if (has(r.VALUE3) || has(r.VALUE4)) return; chk();
        } else {
          if (n >= 37 && n <= 72) { if (n >= 71) { if (txt(r.VALUE3) !== "100") need.push(["inp", "런치 100"]); } else { if (!has(r.VALUE3)) need.push(["inp", "런치입력"]); if (!lunchOnly && !has(r.VALUE4)) need.push(["inp", "디너입력"]); } }
          else if (n >= 407 && n <= 408) { if (!has(r.VALUE3)) need.push(["inp", "런치입력 사유"]); }
          else chk();
          if (!lunchOnly && ((n >= 67 && n <= 72) || n === 179 || n === 180 || n === 227 || n === 228 || n === 407 || n === 408) && !has(r.VALUE7)) need.push(["pic", "사진"]);
        }
        const nd = need.filter((x) => kindOn(x[0])).map((x) => x[1]);
        if (!nd.length) return;
        const line = `${n} ${it} ${nd.join("·")}`;
        if (sec === "BOH2" && !LC.qp && (n <= 36 || (n >= 409 && n <= 410))) { ask.push(line); return; }
        miss.push(line);
        const key = it + "|" + nd.join("·"), old = items.find((x) => x.key === key);
        if (old) old.ns.push(n); else items.push({ key, ns: [n], name: it, need: nd.join("·") });
      });
      /* 며칠째: 앞선 날들의 마지막 확인 기록(lineCheck.날짜)에서 같은 줄 번호가 하루도 안 끊기고 빠졌는지(기록이 없는 날에서 끊음 — 확인 못 한 날을 빠진 날로 세지 않음). 런치 단계는 안 셈 */
      const again = {};
      if (!lunchOnly) items.forEach((x) => {
        let run = 1;
        for (let b = 1; b <= 30; b++) {
          const pd = addDay(day, -b), pr = kvAll["lineCheck." + pd];
          if (!pr || pr.phase === "lunch" || !pr.status) break;
          const pm = ((pr.why || {})[sec] || {}).miss || [];
          if (!x.ns.some((n) => pm.some((m) => m.startsWith(n + " ")))) break;
          run++;
        }
        if (run > 1) { x.again = run; again[x.ns[0]] = run; }
      });
      itemsOf[sec] = items;
      why[sec] = { n: D.length, miss: miss.slice(0, 40), ask: ask.length, items: items.length, ...(Object.keys(again).length ? { again } : {}) };
    }
    const xs = LC.x === 0 ? [] : Object.keys(status).filter((k) => status[k] === "X" && judge(k));
    const prev = kvAll["lineCheck." + day] || {};
    let sent = prev.sent || "";
    const md = day.slice(5).replace("-", "/"), minN = Math.max(1, +LC.min || 1), showN = LC.names === 0 ? 99 : Math.max(1, +LC.names || 3);
    const missSec = Object.keys(why).filter((k) => why[k].items >= minN);
    /* 알림 글: 괄호 속 한글 이름이 있으면 그것(Mushroom Soup (머쉬룸 수프) → 머쉬룸 수프), 아니면 괄호 설명은 뺌(프라이어 1 (180˚C) → 프라이어 1). 며칠째 빠진 것부터 */
    const shortName = (nm) => { const m = /^([^(]*)\(([^)]*)\)?/.exec(nm); if (!m) return nm; const out = m[1].trim(), inn = m[2].trim(); return /[가-힣]/.test(inn) && !/[가-힣]/.test(out) ? inn : out || inn; };
    const secText = (k) => { const its = itemsOf[k].slice().sort((a, b) => (b.again || 0) - (a.again || 0)); return `${k} △ 빠짐 ${its.length}: ` + its.slice(0, showN).map((x) => `${shortName(x.name)} ${x.need}${x.again ? `(${x.again}일째)` : ""}`).join(", ") + (its.length > showN ? ` 외 ${its.length - showN}` : ""); };
    const parts = [xs.length ? `X · ${xs.join(", ")} 체크 안 됨` : "", ...missSec.map(secText)].filter(Boolean);
    const head = `라인체크 ${md}${lunchOnly ? " 런치" : ""} · `;
    /* 깨끗함 = 볼 칸이 다 읽혔고 X 없음 + △ 구역은 상세를 읽었고 빠짐 0 (△ 자체는 브런치처럼 뺀 줄 때문에 늘 남을 수 있음) */
    const judged = Object.keys(status).filter(judge), triRead = triSec.every((k) => why[k]);
    const clean = judged.length > 0 && !judged.some((k) => status[k] === "X") && triRead && !Object.keys(why).some((k) => why[k].items > 0);
    let say = parts.length ? (head + parts.join(" / ")).slice(0, 200) : "";
    if (!say && clean) say = sent && !/모두 채워짐|이상 없음/.test(sent) ? head + "빠진 항목 모두 채워짐" : LC.okNote ? head + "이상 없음 (" + [...new Set(judged.map((k) => k.split(" ")[0]))].join("·") + ")" : "";
    if (say && sent !== say && !T.noPush && LC.on !== 0) {
      try { const j = await Promise.race([fetch(LABEL_API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "push_notice", store: "suwon", text: say }) }).then((x) => x.json()), sleep(T.note).then(() => null)]); if (j && j.sent != null) sent = say; } catch (e) {}
    }
    await set("lineCheckProbe", { at: Date.now(), day, url: R.location.href.slice(0, 160), grids, evs, detail });
    await set("lineCheck." + day, { at: Date.now(), phase, status, marks: sum.slice(0, 40), tri, x: xs, why, sent, say });
    const line = Object.keys(status).map((k) => `${k} ${status[k]}`).join(" · ") || "표시 없음";
    return good(`LineCheck현황 ${day.slice(5)}${lunchOnly ? " 런치" : ""} · ${line}${Object.keys(why).map((k) => ` · ${k} △ 이유: ${why[k].miss.length ? "빠짐 " + why[k].miss.length + "개" : "규칙상 빠짐 없음"}${why[k].ask ? " (확인 " + why[k].ask + "줄)" : ""}`).join("")}${say ? (sent === say ? " · 알림 보냄" : LC.on === 0 ? " · 알림 꺼짐" : " · 알림 못 보냄") : ""}`);
  }

  // ---------- 평소와 맞춰 보기 (12/31, GWC.learnRel·odd) ----------
  //  지난 45일 자료로 '평소 비율'(손님 1명당 매출 · 메뉴 수량 · Total ÷ Gross …)을 배워 이번에 읽은 날이 그 안인지 봄. 표시만 함(저장은 그대로) → parts.종류.odd · parts.gross.learn.rel
  //  5초 안에 못 하면 그냥 넘어감. 틀어져도 읽은 자료와 결과에는 아무 영향이 없음
  const oddCheck = async () => {
    const tdy = today0(), ks = ["gross", "menu", "sets"].filter((k) => SAID[k]), days = [...new Set(ks.flatMap((k) => arr(SAID[k].days2)))].filter((d) => d < tdy).sort(); if (!days.length) return null;
    const all = dayList(addDay(days[days.length - 1], -45), days[days.length - 1]), kv = await getK([...(FC ? [] : ["forecast"]), ...all.flatMap((d) => ["setDay." + d, "menuDay." + d])], 1);
    const pick = (pre) => Object.fromEntries(all.map((d) => [d, kv[pre + d]]).filter(([, v]) => isObj(v))), h = GWC.histOf(all, FC || kv.forecast, pick("menuDay."), pick("setDay.")), out = {};
    days.forEach((d) => { if (h[d]) GWC.odd(d, h[d], GWC.learnRel(h, d), Object.fromEntries(Object.keys(h).filter((x) => x < d && x >= addDay(d, -7)).map((x) => [x, h[x]]))).forEach((o) => { const w = GWC.oddKind(o), k = ks.includes(w) ? w : ks[0], a = (out[k] = out[k] || {}); (a[d] = a[d] || []).push(o.say); }); });
    const parts = Object.fromEntries(Object.keys(out).map((k) => [k, { odd: out[k] }])); parts[ks[0]] = { ...parts[ks[0]], learn: { rel: GWC.learnRel(h, addDay(days[days.length - 1], 1)) } }; return parts;
  };
  // 입고 ↔ 주문: 이번에 읽은 입고 날들(없음 확인한 날도)을 그날 오기로 한 주문과 견줌 → parts.recv.odd
  const oddRecv = async () => {
    const p = SAID.recv || {}, days = arr(p.days2).concat(arr(p.none)).filter((d) => d < today0()).sort(); if (!days.length) return null;
    const a = days[0], z = days[days.length - 1], kv = await getK(dayKeys("misOrder.", addDay(a, -7), addDay(z, -1)).concat(dayKeys("misRecv.", a, z)), 1), of = (pre) => Object.fromEntries(Object.keys(kv).filter((k) => k.startsWith(pre) && isObj(kv[k])).map((k) => [k.slice(pre.length), arr(kv[k].rows)]));
    const odd = GWC.recvOdd(days, of("misOrder."), of("misRecv.")); return Object.keys(odd).length ? { recv: { odd } } : null;
  };

  // ---------- 몰이 (11/12): 맡은 요청을 하고, 그새 폰에서 다른 버튼을 눌러 덧붙인 요청(also)도 같은 창에서 이어서 ----------
  //  salesPush = { id, at, status, kind, from, to, also: { menu|gross: { from, to } }, parts: { gross|menu|now: { status, text, doneAt, … } }, cur, prog }
  //  2.0.0: 못 읽은 종류는 맨 뒤로 돌려 화면을 새로 열어 한 번 더 · 로그인이 풀리면 나머지는 안 해 봄 · 발주가 기다리면 비킴 · 못 한 것은 left 에 · 맨 위 code = 먼저 실패한 종류의 까닭 · sv = 스크립트 판
  const k0 = base.kind || "gross", src = str(base.src);
  const labelOf = { gross: "Gross", menu: "메뉴 판매", now: "지금 Gross", scout: "MIS 메뉴 살펴보기", hour: "시간대별 매출", orders: "주문현황", ordtoday: "오늘 주문현황(마감 뒤)", recv: "입고현황", sets: "Set판매현황", xfer: "매장간재고이동", linecheck: "LineCheck현황", ledger: "비교수불부", stockscout: "재고마감관리 살펴보기", stockreg: "실사재고 넣기" };
  // 종류별 할 일 (11/13): 새 종류는 여기에 더하면 확장을 다시 깔지 않아도 됨. 모르는 종류는 하지 않고 그렇게 적음
  const RUN = { gross: () => runGross(), now: () => runGross(), menu: () => runMenu(), scout: () => runScout(), hour: () => runHour(), orders: () => runRange("orders"), ordtoday: () => runRange("ordtoday"), recv: () => runRange("recv"), sets: () => runSets(), xfer: () => runRange("xfer"), linecheck: () => runLineCheck(), stockscout: () => runStockScout(), stockreg: () => runStockReg(), ledger: () => runLedger() };
  const needRange = (k) => /^(gross|menu)$/.test(k), idOf = (k, q) => k + (q.today && /^(menu|sets)$/.test(k) ? "Today" : ""), done = {}, late = [], queue = [], SAID = {}, unsaid = {}, both = (a, b) => [...new Set(arr(a).concat(arr(b)))].sort();
  const line = (k, q, raw) => {
    const x = queue.find((y) => idOf(y.k, y.q) === idOf(k, q)); if (!x) return queue.push({ k, q, raw }); if (!raw || raw === x.raw) return;
    x.q = { ...q, ...(x.q.from && q.from && x.q.from < q.from ? { from: x.q.from } : {}), ...(x.q.to && q.to && x.q.to > q.to ? { to: x.q.to } : {}), redo: both(x.q.redo, q.redo) }; x.raw = raw; // 줄 서 있는 동안 폰이 기간을 넓힌 것
  };
  line(k0, base); // 요청의 본체
  // 11/26 KM 라인체크 · 11/28 알림 설정 화면(시트 lineCheckCfg = { time, secs, skipSun }): 당일 되풀이(12·16·20시) 중 고른 시각 뒤에 도는 때마다 덧붙여 조회. 기본 20:00 · 런치 먼저 확인(lunch)을 켜면 그 시각부터도 · 일요일 쉬기는 켰을 때만
  //  12/3: 확장이 내는 되풀이 요청(periodic.js periodBundle)의 now 본체에는 today 표시가 없고 src "pc-hour"만 있음 → 예전 조건(base.today)으로는 상시 수집을 켜도 한 번도 안 덧붙었음 (시험: order-src/test/gw/e2e-today.mjs A)
  if (k0 === "now" && (base.today || src === "pc-hour")) {
    const t = kst(), c = SEEN.lineCheckCfg || {}, hh = (v) => /^\d\d:\d\d$/.test(v || ""), lu = hh(c.lunch) ? c.lunch : "";
    if (!(c.skipSun === 1 && t.dow === 0) && (t.t >= (hh(c.time) ? c.time : "20:00") || (lu && t.t >= lu))) line("linecheck", { to: t.day });
  }
  // 12/14: 오늘 주문현황(마감 뒤)을 14:33~15:30 서버 요청(ordtoday)으로 못 읽었으면, 14:30 뒤 다른 일로 창이 열릴 때(16·20시 되풀이, 마감 수집 등) 덧붙여 읽음. PC가 스스로 연 창만(pc·pc-hour·pc-close) — 폰에서 누른 요청은 길게 만들지 않음. 마감 묶음이면 맨 뒤에(그날 메뉴·Set 이 21:20 사본보다 먼저)
  let ordT = null; if (k0 !== "ordtoday" && /^pc/.test(src)) {
    const t = kst(), mt = SEEN.misOrderToday || {}, mo = SEEN["misOrder." + t.day] || {};
    if (t.hm >= 14 * 60 + 30 && t.hm <= 23 * 60 + 30 && mt.day !== t.day && !(Number(mo.at) >= atK(t.day, 14 * 60 + 30))) ordT = { from: t.day, to: t.day }; if (ordT && !base.close) line("ordtoday", ordT);
  }
  // 덧붙은 요청 받기: 같은 종류를 이미 했으면, 그 결과 뒤에 덧붙었거나(was) 도는 중에 다른 기간으로 덧붙은(own) 것만 한 번 더. 처음부터 묶음에 든 것은 마감 표시(close)를 물려받음
  let also = base.also; // 마지막으로 본 덧붙은 요청들
  const asReq = (a) => (a.today && a.from && a.to && a.from !== a.to ? { ...a, today: undefined, force: undefined } : a); // 낮 되풀이의 '오늘' 요청 위에 폰이 같은 버튼을 누르면 시트가 한 칸으로 합침 → 기간이 하루가 아니면 폰이 누른 것
  const join = (first) => Object.keys(isObj(also) ? also : {}).forEach((k) => {
    const a = also[k]; if (!RUN[k] || !isObj(a) || (needRange(k) && !(a.from && a.to))) return; const q = first && a.close == null ? { ...asReq(a), close: base.close } : asReq(a), d = done[idOf(k, q)], raw = JSON.stringify(a);
    if (!d || (a.was != null && a.was >= d.at) || (a.own && raw !== d.raw)) line(k, q, raw);
  });
  // 밤 값이 확정과 달랐던 날의 메뉴·Set (1.18.0): 이미 줄 선 같은 종류가 있으면 그 범위에 그날을 넣고, 없으면 새로. 지난 창이 다 못 한 것(closeDay.redo)도 여기로
  const redoAdd = () => ["menu", "sets"].forEach((k) => {
    const dd = Object.keys(REDO).filter((d) => REDO[d][k]).sort(); if (!dd.length) return; const lo = dd[0], hi = dd[dd.length - 1], hit = queue.find((x) => x.k === k && !x.q.today), q = hit ? hit.q : {};
    if (hit) hit.q = { ...q, ...(q.from && q.from > lo ? { from: lo } : {}), ...(q.to && q.to < hi ? { to: hi } : {}), redo: both(q.redo, dd) }; else if (!done[k] || !dd.every((d) => done[k].tried.includes(d))) line(k, { from: lo, to: hi, redo: dd });
  });
  // 다 읽은 날은 '다시 읽을 날'에서 지움
  const redoDone = async (k, p) => {
    const patch = {}, ok = arr(p.days2).concat(arr(p.none)); Object.keys(REDO).forEach((d) => { if (!REDO[d][k] || !ok.includes(d)) return; const r = { ...REDO[d] }; delete r[k]; if (Object.keys(r).length) { REDO[d] = r; patch[d] = { [k]: null }; } else { delete REDO[d]; patch[d] = null; } });
    if (Object.keys(patch).length) await merge("closeDay", { redo: Object.keys(REDO).length ? patch : null }).catch(() => {});
  };
  const AGAIN = /^(empty|partial|date|store|session|screen|menu)$/, seenH = {}; let lost = []; // 화면을 새로 열어 한 번 더 해 볼 만한 까닭 (MIS에 쓰는 stockreg 은 절대 다시 안 함 · ledger 는 화면을 새로 열 수 없어 예전처럼 한 번)
  // 시트에 이미 있는 결과에 지금 결과를 얹음: 같은 창에서 두 번 읽은 종류는 앞에서 읽은 날도 같이 남김. 옛 서버는 칸을 하나씩 합치므로 지난 결과의 칸이 섞이지 않게 비움
  //  오늘 중간값은 parts.menuToday · setsToday 에 (12/31): 예전엔 낮 되풀이가 parts.menu 를 '받음'으로 적어, 어제 메뉴가 비어 있어도 확장·클라우드가 '오늘 이미 받아 봄'으로 보고 안 받았음
  const partOf = (id, k, r, q, startAt) => {
    const a = SAID[id], p = { ...r.part }, cut = (x) => arr((a || {})[x]).filter((d) => !["days2", "none", "left"].some((y) => arr(r.part[y]).includes(d)));
    if (a) ["days2", "none", "ng"].forEach((x) => { const v = both(cut(x), p[x]); if (v.length) p[x] = v; });
    const kp = k === "now" ? "gross" : k === "ordtoday" ? "orders" : k, pr = prints[kp], had = (LEARN.prints || {})[kp] || {}; // 화면 모양은 처음 본 것·바뀐 것만 다 보냄
    if (pr && !seenH[kp] && !(pr.h === had.h && had.n >= 5)) { seenH[kp] = 1; p.learn = { ...p.learn, prints: { [kp]: pr.h === had.h ? { h: pr.h } : pr } }; }
    const v = { status: r.ok ? "done" : "error", startAt, doneAt: Date.now(), text: r.text, ...(r.ok ? {} : { code: r.code }), sv: GWV, ...(job.from && !q.today ? { from: job.from } : {}), ...(job.to ? { to: job.to } : {}), ...r.extra, ...p };
    if (!NEW) Object.keys(isObj((base.parts || {})[id]) ? base.parts[id] : {}).concat(a ? Object.keys(a) : []).forEach((x) => { if (!(x in v)) v[x] = null; }); return v;
  };
  let cur = k0; join(1); if (ordT && base.close) line("ordtoday", ordT); if (SELF && !/^(pc-hour|pc-close|srv-ordtoday)$/.test(src)) REDO = redoOf(SEEN.closeDay); if (!queue.some((x) => x.k === "gross")) redoAdd();
  orderWaits(true); // 이미 발주가 기다리고 있으면 첫 화면만 읽고 비킴
  try {
    while (!stop()) {
      let it = queue.shift(); if (!it) { if (!late.length || left() < T.q + 2 * T.reserve) break; it = { ...late.shift(), re: 1 }; }
      // 계획표(gw-plan)에서 덧붙인 일(시간대별·주문현황)은 날짜 없이 옴 → 어제(한국 날짜)까지로 (11/13: 날짜가 없으면 시간대별이 Invalid Date로 멈추던 것)
      // 12/3: today(오늘 중간값)는 그 일에 적힌 것만 봄(본체의 today를 덧붙은 일이 물려받지 않음). 예전엔 today 본체에 덧붙은 계획표 sets가 28일치를 setNow에 덮어썼음. today인 sets는 끝날을 어제로 채우지 않음(runSets가 오늘로 채움)
      const { k: kind, q: req } = it, id = idOf(kind, req), startAt = Date.now(), dflt = /^(now|ordtoday)$/.test(kind) ? today0() : needRange(kind) || (req.today && kind === "sets") ? undefined : addDay(today0(), -1);
      job = { ...base, kind: kind === "gross" ? undefined : kind, from: req.from, to: req.to || dflt, force: req.force, today: req.today, ym: req.ym ?? base.ym, scout: req.scout ?? base.scout, phase: req.phase ?? base.phase, at: req.at || base.at, redo: req.redo, close: req.close, re: it.re }; step = "시작";
      if (kind !== cur) { await upd({ cur: kind, prog: null }, 1).catch(() => {}); if (stop()) { queue.unshift(it); break; } }
      let r; if (left() < T.reserve) r = await fail("short", "시간이 모자라 시작 못 함 · 다시 눌러 주세요", { noDiag: 1, part: arr(req.redo).length ? { left: arr(req.redo) } : {} }); else if (!RUN[kind]) r = await fail("kind", "모르는 종류라 하지 않음: " + str(kind).slice(0, 20), { noDiag: 1 }); else try { r = await RUN[kind](); } catch (e) { r = await oops(e); }
      await progQ.catch(() => {}); if (replaced || halted) break;
      // 이 종류의 결과를 바로 적음 (다른 종류가 이어지더라도 폰에는 먼저 ✓가 보이게)
      const p = partOf(id, kind, r, req, startAt), was = done[id]; done[id] = { ...r, k: kind, at: p.doneAt, raw: it.raw, tried: both(was && was.tried, [].concat(arr(req.redo), arr(p.days2), arr(p.none), arr(p.left))) }; SAID[id] = p; cur = queue.length ? queue[0].k : ""; if (it.re && was && r.ok) done[id].text = p.text = `${r.text}${arr(r.part.days2).length && arr(p.days2).length > arr(r.part.days2).length ? ` (모두 ${p.days2.length}일)` : ""} · 화면을 새로 열어 다시 읽음`;
      const [q] = await Promise.all([upd({ parts: { [id]: p }, cur: cur || null, prog: null }).then((x) => { delete unsaid[id]; return x; }, () => { unsaid[id] = p; return null; }), orderWaits(true)]); if (replaced || halted) break;
      if (OUT || (!r.ok && loginOn())) { lost = queue.splice(0).concat(late.splice(0)); break; } // 로그인이 풀리면 다른 화면도 다 같은 까닭으로 못 읽음
      if (!r.ok && !it.re && !/^(stockreg|ledger)$/.test(kind) && AGAIN.test(r.code) && !(r.held && NEW)) { const l = arr(p.left); late.push(l.length && !req.today ? { ...it, q: { ...req, from: l[0], to: l[l.length - 1], force: undefined, redo: l } } : it); } // 못 읽은 날만
      if (isObj(q)) { also = q.also; join(); } await redoDone(kind, p); redoAdd();
    }
    if (yielded) lost = queue.splice(0).concat(late.splice(0));
    if (!replaced && !halted) {
      const lim = (f) => Promise.race([f().catch(() => null), sleep(T.odd).then(() => null)]), oddP = SELF && !yielded && !OUT && !base.close && k0 !== "now" ? Object.assign({}, ...(await Promise.all([oddCheck, oddRecv].map(lim)))) : null; // 스스로 연 창만 (폰에서 누른 사람을 기다리게 하지 않음)
      const parts = { ...unsaid }; Object.keys(oddP || {}).forEach((x) => { const u = unsaid[x]; parts[x] = u ? { ...u, ...oddP[x], ...(u.learn || oddP[x].learn ? { learn: { ...u.learn, ...oddP[x].learn } } : {}) } : oddP[x]; }); // 그때 못 적은 종류별 결과(unsaid)도 마지막에 같이
      const ids = Object.keys(done), bad = ids.filter((x) => !done[x].ok), names = [...new Set(lost.map((x) => idOf(x.k, x.q)))].filter((x) => !bad.includes(x)), later = [...new Set(names.concat(bad.filter((x) => done[x].code === "short"), yielded ? ids.filter((x) => arr(SAID[x].left).length) : []))], first = done[idOf(k0, base)] || { text: "", extra: {} };
      // 했는데 결과 칸(parts) 이름으로는 '했음'이 안 보이는 것 — 오늘 중간값(menuToday)·도는 중에 바뀐 일(own) — 은 덧붙은 칸에서 지움. 안 지우면 서버가 '못 보고 끝난 일'로 보고 다시 시킴. 그새 폰이 또 바꿨으면 그대로 둠
      const rm = Object.keys(isObj(also) ? also : {}).filter((k) => { const a = also[k], id = isObj(a) ? idOf(k, asReq(a)) : "", d = done[id]; return d && d.raw === JSON.stringify(a) && (a.own || id !== k); });
      const head = yielded ? "발주 전송이 먼저라 멈춤 · 조금 뒤 스스로 다시 받아요" : "", code = yielded ? "yield" : bad.length ? done[bad[0]].code : "";
      const text = [head, ...(ids.length > 1 ? ids.map((x) => `${labelOf[done[x].k] || done[x].k}: ${done[x].text}`) : ids.length ? [first.text] : []), names.length && !yielded ? `못 읽고 남음: ${names.map((x) => labelOf[x] || GWC.kindT(x)).join(", ")}` : ""].filter(Boolean).join("\n");
      await upd({ status: code ? "error" : "done", doneAt: Date.now(), text, ...first.extra, code: code || null, sv: GWV, left: later.length ? later : null, ...(Object.keys(parts).length ? { parts } : {}), ...(rm.length ? { also: Object.fromEntries(rm.map((k) => [k, null])) } : {}), cur: null, prog: null });
    }
  } catch (e) { tell("sheet", `결과를 시트에 못 적음 · ${str(e && e.message)}`); // 최종 상태를 못 적음(시트 연결 끊김 등): 확장이 시간 초과로 정리함
  } finally { undo.forEach((f) => { try { f(); } catch (e) {} }); free(); }
})();
