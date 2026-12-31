// GW 공통 규칙 · 확장(매장 PC): 시트 답 가리기 · 계획표의 시간·한도 · 발주에 비키기 · GW 로그인 횟수 · 로그인 화면 글 · 얼마나 기다렸다 물을지 · 새 판 다시 읽기
//  순수 함수만. 창·시트·저장소는 gw-agent/*.js 가 움직임 (python3 tools/gw_core.py 가 gw-agent/gwc.js 에 묶어 넣음). 시험: order-src/test/gw/ext-core.test.mjs

// 상태 답(?api=1&status=1) → { ok, d, sig, lock, build } · 못 읽었으면 { ok:false, why, say }
//  1.19.2 는 오류 답도 {} 로 봐서 '요청 없음'과 같았음 → 넣고 있는 전송을 '맡은 적 없음'으로 보고 6분에 창을 닫을 수 있었음 (감사 GA-32, UP-25)
function extAns(v) {
  const no = (why, say) => ({ ok: false, why: why, say: say });
  if (!isObj(v)) return no("html", "시트가 알 수 없는 답을 줌");
  if (v.auth) return no("key", "가게 키가 맞지 않아요");
  if (v.lock === true) return no("lock", "이 PC가 아직 등록되지 않음");
  const d = isObj(v.status) ? v.status : v.ok && isObj(v.data) ? v.data : null;
  if (v.ok === false || !d) return no("err", "시트가 잠깐 답을 못 줌");
  return { ok: true, d: d, sig: str(v.sig), lock: str(v.lock), build: str(v.build) };
}

// 계획표(gw-plan.json) → { ok, list: 할 일들, cfg }. 배열이면 kind "cfg" 줄에서(옛 확장은 key 없는 줄을 지나침), { cfg, list } 모양이면 거기서
function extPlan(j) {
  const o = isObj(j) ? j : {}, raw = Array.isArray(j) ? j : arr(o.list || o.plan || o.items || o.jobs), cfg = isObj(o.cfg) ? { ...o.cfg } : {};
  raw.forEach((x) => { if (isObj(x) && x.kind === "cfg" && x.off !== 1 && isObj(x.cfg)) Object.assign(cfg, x.cfg); });
  return { ok: Array.isArray(j) || raw.length > 0 || isObj(o.cfg), list: raw.filter((x) => isObj(x) && x.kind !== "cfg"), cfg: cfg };
}

// 계획표 cfg.limits 의 이름: [안에서 쓰는 이름, 단위(ms·1), 가장 작게, 가장 크게]. 이 밖이거나 숫자가 아니면 안에 든 기본값 그대로 (UP-34)
const EXT_LIM = {
  orderMin: ["order", 60e3, 3, 15], orderRunMin: ["orderRun", 60e3, 6, 20], salesMin: ["sales", 60e3, 6, 30],
  gwSec: ["gw", 1e3, 30, 240], openSec: ["open", 1e3, 8, 60], misSec: ["mis", 1e3, 40, 300], startSec: ["start", 1e3, 30, 180],
  pollSec: ["poll", 1e3, 2, 30], waitSec: ["wait", 1, 0, 25], orderAgeMin: ["orderAge", 60e3, 5, 60],
  loginMax: ["loginMax", 1, 1, 2], loginMin: ["loginWin", 60e3, 30, 240], loginDay: ["loginDay", 1, 1, 6],
  hrAtMin: ["hrAt", 1, 0, 59], hrGapMin: ["hrGap", 60e3, 30, 720], hrDay: ["hrDay", 1, 0, 24], perDay: ["perDay", 1, 0, 24], autoDay: ["autoMax", 1, 0, 8],
};
// 시각 띠 "시작-끝": 발주 시간 · 문 닫는 시간 · 자주 물어볼 시간 · HR 읽는 시간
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

// 기다리는 발주인가: 오늘 것 · 누른 지 30분 안. local = PC 시계의 오늘 (매장 PC 는 한국 시각이라 같음)
const extOrder = (p, now, age, local) => isObj(p) && p.status === "pending" && (p.date === kst(now).day || (!!local && p.date === local)) && now - (+p.at || 0) < (age || 30 * 60e3);
// 도는 일이 발주에 비켜야 하나 → "" 그대로 · "again" 확장이 스스로 낸 것: 멈춤으로 적고 조금 뒤 스스로 다시 냄 · "back" 요청을 기다림으로 되돌려 발주 뒤에 이어서 · "close" 창만 닫음
function extYield(job, d, waiting) {
  if (!waiting || !isObj(job) || job.kind === "order") return "";
  const s = (d && d.salesPush) || {};
  if (job.kind !== "sales" || "s" + s.id !== job.id || !/^(pending|running)$/.test(str(s.status))) return "close";
  return s.src === "pc" ? "again" : "back";
}

// GW 로그인을 지금 해도 되나. tries = [{ t, k, j }] (옛 모양은 시각 숫자) · kind "order" 또는 그 밖(수집·미리 여는 창·사람이 연 창)
//  30분에 2번까지는 그대로 (계정 잠김 방지). 그중 하나는 발주 몫 → 수집은 30분 안에 시도가 하나도 없을 때만, 하루 네 번까지
//  bad = 화면이 비밀번호가 틀렸다고 말함 → 수집은 새로 저장하거나 로그인이 될 때까지 안 함 (틀린 비밀번호로 하루 종일 두드려 계정이 잠기지 않게)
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

// GW 로그인 화면이 하는 말 → 원인 코드 (모르면 ""). 로그인해 본 뒤 **새로 나온** 글만 넣을 것 (화면에 늘 있는 '비밀번호 변경' 글씨 등과 안 섞이게)
//  진짜 GW 의 말은 본 적이 없음(모름) → 넓게 잡되, 모르는 글이면 지금처럼 횟수만 셈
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

// 다음 상태 확인을 어떻게 할까 → { wait: 서버가 붙들고 기다려 줄 초(0 = 바로 답), gap: 답을 받은 뒤 쉬는 ms }
//  서버가 지문(sig)을 주면 20초까지 붙들고 기다리다 바뀌면 바로 답함 → 누른 것을 1초 안팎에 앎. 옛 서버면 지금처럼 3초마다
function extPoll(x, lim) {
  const L = lim || {}, poll = L.poll || 3e3, wait = x.sig ? (L.wait == null ? 20 : L.wait) : 0;
  if (x.fail > 0) return { wait: 0, gap: Math.min(x.busy || x.job ? 10e3 : 30e3, poll * Math.pow(2, Math.min(4, x.fail - 1))) };
  if (x.job && !x.idle) return x.stage === "run" || x.stage === "start" ? { wait: Math.min(wait, 8), gap: 1e3 } : { wait: 0, gap: 1e3 }; /* 창이 도는 동안은 1초마다 화면을 살펴야 해서 짧게 */
  if (!x.busy && !x.job) return { wait: 0, gap: 30e3 };
  return { wait: wait, gap: wait ? 250 : poll };
}

// 폴더에 새 판이 놓였을 때 지금 다시 읽어도 되나. x = { run: 도는 도장, disk: 폴더의 도장, whole: 파일이 다 맞음, job, hr, d: 상태, seen: 마지막으로 상태를 읽은 때, now, lim }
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

// 플젝 HR 에서 읽은 것 → 시트에 적을 것: 건수만 (이름·사번·사유는 시트에 안 올림, HR-02). null = 옛 판이 적어 둔 칸을 지움
function extHr(v) {
  const o = isObj(v) ? v : {}, n = o.n == null ? arr(o.rows).length : +o.n || 0, q = o.reqN == null ? arr(o.pendingRequests).length : +o.reqN || 0;
  return { at: +o.at || 0, date: str(o.date), store: str(o.store).slice(0, 30), ver: str(o.ver), n: n, reqN: q, warn: o.warn ? str(o.warn).slice(0, 40) : null, err: null, skip: null, rows: null, pendingRequests: null };
}
