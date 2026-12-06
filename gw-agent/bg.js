// 배경 (1.17.11 — 12/3 KM "GW 에이전트 불편한 부분 개선": ① 성공한 GW 로그인은 30분 2번 제한에 세지 않음(매출 요청도 MIS 첫 화면에 닿으면 횟수를 지움 · 12/2 수불현황 연달아 요청)
//          ② 매출 자동 창이 읽기 전에 닫히면 한 번은 스스로 다시 엶(collectLog 11/26 "8초 만에 자동 창이 닫힘") ③ 상시 수집 계획의 지난달 키({PM}, 비교수불부)를 앎 — auto.js
//          시험: order-src/test/gw/e2e-gwflow.mjs (가짜 GW·MIS·시트, 진짜 확장))
// 배경 (1.17.0 — 11/17 KM 승인 1·13번: ① 매시간 :40 같은 창에서 오늘 메뉴별 판매도 읽어 시트(menuNow)에 남김 → PL 우편함·손익 쪽이 같은 시트에서 메뉴 믹스를 읽음
//          ② 실패하면 5분 → 15분 → 45분(지수)로 스스로 다시 해 보고, ③ 저녁 21:20에 그날 마지막 값(매출·메뉴·Set·HR 건수·발주 상태)을 daySnap.<날짜>로 한 번 덤프)
// 배경 (1.11.0 — 11/16 KM "당일 Gross·SET판매현황도 PC가 스스로, 1시간마다": 매시간 :40에 창 하나로 오늘 지금까지 Gross와 오늘 Set판매현황을 읽어 시트(nowSales·setNow)에 남김 → 아래 "당일 되풀이 수집")
//  1.11.0 원칙: 무엇을 얼마나 자주(gw-plan.json의 kind now·setsToday, everyMin·at·from·to)만 계획에서 받고, 판단은 periodic.js(순수 함수·시험 있음),
//   창 열고 읽는 길은 폰 버튼과 같은 salesPush 그대로. 발주 시간대(12:30~14:45)와 밤에는 창을 띄우지 않고, 매출·발주 요청이 도는 중이면 양보
// 배경 (1.10.1 — 11/16 #18: 매출 자동 창이 닫히거나 창을 못 열면 발주와 같게 salesPush에 "멈춤"을 적음 → 폰이 영원히 "받는 중"에 갇히지 않음)
// 배경 (1.10.0 — 11/14 KM: 플젝 HR 출퇴근·스케줄 변경 신청을 매장 PC가 읽어 시트(hrStatus)에 남김 → 아래 "플젝 HR 덤프")
//          영업시간(08:30~22:30)에 15분마다(:05·:20·:35·:50) 사람이 쓰는 창 뒤 탭 하나로 조용히 읽고 닫음. 감시 시각(09:10·12:00·13:00·16:10·17:10·18:10·20:10·22:10) 직전 값이 남음
// 배경 (1.8.0 — 11/13 KM "크롬이 켜져 있으면 상시 연동": 폰에서 누르지 않아도 PC가 스스로 어제 매출·메뉴 판매와 계획(gw-plan.json)에 있는 것을 받아 옴 → 아래 "상시 수집")
//  1.8.0 원칙: 비밀번호를 다루는 이 확장은 얇게 두고 다시 깔 일을 없앰. 무엇을 받을지(gw-plan.json)와 어떻게 읽을지(mis-sales.js)는 GitHub Pages에서 받아 와 스스로 늘어남
// (1.7.3 — 11/12: 매출 요청은 6시간까지 받고, 새 매출 요청이 오면 옛 창을 바로 닫고, 오류를 적을 때 다른 칸을 안 지움 / 1.7.2 — 11/12: 자동 창을 최소화하지 않고 작은 창으로 맨 위에. 아래에 깔리면 크롬이 느리게 돌려 멈췄음 / 1.7.1, 11/11 — 1.7.0이 "MIS 새 탭을 자동 탭으로"에서 6분 멈추던 문제)
//  1.7.0 그대로: 평소엔 창 없음. 폰에서 [GW 전송]·[Gross 불러오기]를 누르면 그때 최소화된 창 하나만 열어 GW 로그인 → 경영정보 → MIS → 입력·저장 → 창 닫음.
//               한 번 누른 요청은 한 번만 시도. 매장 시간(08~22시)엔 3초마다, 그 밖엔 30초마다 전송 상태만 확인.
//  1.7.1 고친 것
//   ① 작업 기록(job)을 읽고-고쳐-쓰는 곳을 한 줄로 세움(lock). 예전엔 기록 쓰기(log)와 새 탭 넘겨받기(adopt)가 겹치면
//      새 MIS 탭이 작업 탭 목록에서 빠졌고, MIS 탭의 start.js가 "내 탭 아님"으로 조용히 끝나 6분을 그냥 기다림.
//   ② 새 탭은 주소가 MIS일 때만 MIS 탭으로 침(공지 새 창은 딸린 탭으로만 기억). GW 탭은 5초 뒤가 아니라 주문등록 화면이 뜬 뒤에 닫음.
//   ③ 단계(stage)마다 시간 제한과 다시 하기: GW 화면(gw) → MIS 탭 열림(open) → 주문등록 화면(mis) → 전송 받음(start) → 입력(run).
//      3초마다 탭 상태를 직접 살펴(probe) 스크립트가 안 돌았으면 다시 넣고, 새 탭이 안 생기면 경영정보를 다시 누르고, 그래도 없으면 MIS 주소를 직접 엶.
//   ④ 안 되면 6분을 기다리지 않고 바로 misPush를 error로 올림. 글에 "멈춘 곳"과 "무엇을 기다리다 멈췄는지"를 적음(주소는 GW·MIS 구분만, 아이디·비밀번호·주소 뒤 값은 안 적음).
importScripts("common.js", "auto.js", "periodic.js", "diag.js", "hrsend-core.js", "hrsend-steps.js", "hrsend-bg.js"); // 1.12.0: HR 주간스케쥴 전송 · 1.17.0: diag.js(스스로 진단)
const get = (k) => chrome.storage.local.get(k);
const put = (o) => chrome.storage.local.set(o);
const VER = chrome.runtime.getManifest().version;
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const busyHours = (d = new Date()) => { const h = d.getHours() + d.getMinutes() / 60; return h >= 8 && h < 22; };
const GWMIS = /^https:\/\/(gw|mis)\.madforgarlic\.com/;
const isMis = (u) => /^https:\/\/mis\.madforgarlic\.com/.test(u || "");
const isGw = (u) => /^https:\/\/gw\.madforgarlic\.com/.test(u || "");
// 전체: 로그인~주문등록까지 6분, 입력 시작 뒤엔 12분 (1.7.0과 같음 · 마지막 안전망)
// 단계: gw = GW 창 열림~경영정보 누름(로그인하면 다시 셈), open = 누른 뒤 MIS 탭이 생길 때까지(한 번에), mis = MIS 탭~주문등록 화면, start = 자동 대기 켜짐~전송 받음
const LIMIT = { order: 6 * 60e3, orderRun: 12 * 60e3, sales: 12 * 60e3, gw: 75e3, open: 14e3, mis: 100e3, start: 60e3 };
const REOPEN_MS = 60e3; // 1.17.11: 매출 자동 창이 연 지 이 시간 안에(읽기 전) 닫히면 한 번만 스스로 다시 엶
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const within = (p, ms, fallback) => Promise.race([p, sleep(ms).then(() => fallback)]);
const netGet = async (url, ms = 15e3) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { return await (await fetch(url, { signal: c.signal })).json(); } finally { clearTimeout(t); } };
const post = (key, value) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 25e3); return fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "set", key, value }), signal: c.signal }).catch(() => {}).finally(() => clearTimeout(t)); };
// 바뀐 칸만 보냄 (1.7.3): 매출 요청(salesPush)에 오류를 적을 때 종류·기간·먼저 끝난 결과(parts)를 지우지 않게
const postMerge = (key, patch) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 25e3); return fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "merge", key, patch }), signal: c.signal }).catch(() => {}).finally(() => clearTimeout(t)); };
// 쓰고 응답(ok)까지 확인 (상시 수집의 요청은 적힌 걸 확인해야 다음으로 감)
const postOk = async (key, value) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 25e3); try { const j = await (await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "set", key, value }), signal: c.signal })).json(); return !!(j && j.ok); } catch (e) { return false; } finally { clearTimeout(t); } };
const readStatus = async () => { const v = await netGet(API + "?api=1&status=1&t=" + Date.now()); return (v && (v.status || v.data)) || {}; };

// ---- 스스로 진단 (1.17.0 시즌2 13번 — 11/17 KM 승인) ----
//  원인 고르기·복구 한 줄은 diag.js(순수 함수·시험 있음)가 정하고, 여기서는 시트에 적고 지우는 일만 한다.
//  적는 곳: 시트 kv 의 gwDiag = { at, code, diagMsg, fixedBy, why, ver } (사람 이름·숫자 없음) → 폰·AI 허브가 이 줄만 읽으면 된다
const VER_URL = "https://mfgkorea.github.io/label-list/gw-ver.json"; // 필요한 최소 확장 버전(minVer)만 있는 작은 파일
const DIAG = { code: "", msg: "", at: 0 };
async function diagSet(code, why) {
  const now = Date.now(), c = code || "", msg = c ? gwDiagText(c, why) : "";
  if (DIAG.code === c && DIAG.msg === msg) { DIAG.at = now; return; }
  DIAG.code = c; DIAG.msg = msg; DIAG.at = now;
  await postOk("gwDiag", { at: now, code: c, diagMsg: msg, fixedBy: c ? GW_RECOVER[c] || "" : "", why: String(why || "").trim().slice(0, 120), ver: VER });
  if (c) await log(`스스로 진단: ${msg}`, { quiet: true });
}
// 확장 버전이 필요한 버전보다 낮으면(높으면 Pages의 새 종류(menuToday)를 모른 채 도는 상태) 진단 한 줄을 남긴다
async function checkVer(now) {
  const { verMin, verAt } = await get(["verMin", "verAt"]);
  if (!verMin) return;
  const st = gwVerState(VER, verMin);
  if (st.low) await diagSet("ver", `확장이 낮아요(지금 ${VER} · 필요 ${verMin})`);
  else if (DIAG.code === "ver") await diagSet("", "");
  await put({ verAt: verAt || now });
}

// ---- 저장소 읽고-고쳐-쓰기를 한 줄로 (겹쳐 쓰면 나중 것이 앞의 것을 지움) ----
let q = Promise.resolve();
const lock = (fn) => { const r = q.then(fn); q = r.catch(() => {}); return r; }; // 주의: lock 안에서 lock·log·mutJob을 부르지 않음
const mutJob = (fn) => lock(async () => { const { job } = await get("job"); if (!job) return null; job.n = job.n || {}; job.extra = job.extra || []; if ((await fn(job)) === false) return job; await put({ job }); return job; });
const beat = (job) => post("misAgent", { at: Date.now(), mode: "ondemand", ver: VER, job: job.kind, step: job.step + (job.wait ? " · " + job.wait : ""), stepAt: Date.now(), stage: job.stage || "", diag: DIAG.code, diagMsg: DIAG.msg });
// 기록. o.quiet: 확장 기록에만(폰에 보이는 단계 글은 그대로) · o.set(job): 같은 순간에 job에 같이 적을 것 (true를 돌려주면 이것도 조용히)
async function log(msg, o = {}) {
  let j = null;
  await lock(async () => {
    const { logs = [], job } = await get(["logs", "job"]);
    logs.unshift(`${new Date().toLocaleString("ko-KR")} ${msg}`);
    const w = { logs: logs.slice(0, 60) };
    if (job && job.kind !== "manual") { job.n = job.n || {}; job.extra = job.extra || []; const hush = (o.set && o.set(job) === true) || o.quiet; if (!hush) { job.step = msg; job.wait = ""; j = job; } w.job = job; }
    await put(w);
  });
  if (j) beat(j); // 작업 중이면 지금 단계를 폰에 보이게 (misAgent.step)
}
let waitBeatAt = 0;
async function noteWait(txt) { // 지금 무엇을 기다리는지 (바뀔 때만 적고, 폰에는 8초에 한 번까지만)
  let j = null;
  await mutJob((job) => { if (job.wait === txt) return false; job.wait = txt; j = job; });
  if (j && Date.now() - waitBeatAt > 8e3) { waitBeatAt = Date.now(); beat(j); }
}

// ---- 창 관리: 이 확장이 연 탭(job.tabs)과 거기서 딸려 열린 탭(job.extra)만 다룸 ----
async function sweep(reason, all = false) {
  // 자동으로 열었던 탭 기록(owned) + 최소화된 창의 GW·MIS 탭 → 닫음. 사람이 띄워 둔 보통 창은 안 건드림 (지금 작업 탭과 그 탭이 연 탭은 남김)
  //  all: 크롬이 막 켜졌을 때 — 그땐 사람이 쓰던 창이 없으니 되살아난 GW·MIS 탭을 다 닫음
  const { owned = [], job, hrTab } = await get(["owned", "job", "hrTab"]), keep = new Set([...(job ? [...(job.tabs || []), ...(job.extra || [])] : []), ...(hrTab != null ? [hrTab] : [])]); // HR 덤프 탭은 건드리지 않음
  const tabs = await chrome.tabs.query({}).catch(() => []);
  const wins = new Map((await chrome.windows.getAll().catch(() => [])).map((w) => [w.id, w]));
  const kill = tabs.filter((t) => !keep.has(t.id) && !keep.has(t.openerTabId) && (owned.includes(t.id) || (GWMIS.test(t.url || t.pendingUrl || "") && (all || (wins.get(t.windowId) || {}).state === "minimized"))));
  for (const t of kill) await chrome.tabs.remove(t.id).catch(() => {});
  await lock(async () => { const { owned: o = [], job: j, hrTab: h } = await get(["owned", "job", "hrTab"]); const k = new Set([...(j ? [...(j.tabs || []), ...(j.extra || [])] : []), ...(h != null ? [h] : [])]); await put({ owned: o.filter((id) => k.has(id)) }); });
  if (kill.length && reason) await log(`${reason} · 남은 자동 창 ${kill.length}개 닫음`, { quiet: true });
}
const own = (tabId) => lock(async () => { const { owned = [] } = await get("owned"); if (!owned.includes(tabId)) await put({ owned: [...owned, tabId].slice(-20) }); });
const WIN_BOX = { width: 520, height: 720, left: 0, top: 0 }; // 화면 크기를 모를 때만
// 1.19.1 (12/5 KM "크롬 창 너무 작게 떠 · 딱 화면 절반"): 자동 창 = 주 화면 작업 영역(작업 표시줄 뺀)의 왼쪽 절반
async function winBox() {
  try { const ds = await chrome.system.display.getInfo(), d = ds.find((x) => x.isPrimary) || ds[0], a = d && d.workArea;
    if (a && a.width >= 800 && a.height >= 400) return { width: Math.floor(a.width / 2), height: a.height, left: a.left, top: a.top }; } catch (e) {}
  return WIN_BOX;
}
async function tidy(tabId) { // 자동 탭은 늘 최소화: 혼자 있는 창이면 그 창을, 다른 탭과 같이 있으면 따로 떼어 최소화 (탭마다 한 번만 부름)
  const tab = await chrome.tabs.get(tabId).catch(() => null); if (!tab) return;
  chrome.tabs.update(tabId, { autoDiscardable: false }).catch(() => {});
  const w = await chrome.windows.get(tab.windowId, { populate: true }).catch(() => null);
  // 1.7.2 (11/12 KM): 창이 최소화·다른 창 아래에 있으면 크롬이 그 탭을 느리게 돌려 자동 입력이 멈춤 → 작은 창을 맨 위로
  if (w && w.tabs.length === 1) { await chrome.windows.update(w.id, { state: "normal", focused: true, ...(await winBox()) }).catch(() => {}); }
  else await chrome.windows.create({ tabId, state: "normal", focused: true, ...(await winBox()) }).catch(() => {});
}
async function openJob(kind, id, msg) {
  await sweep();
  const manual = kind === "manual";
  const win = await chrome.windows.create({ url: GW_URL, state: "normal", focused: true, ...(manual ? {} : await winBox()) });
  const tab = win.tabs[0], now = Date.now();
  chrome.tabs.update(tab.id, { autoDiscardable: false }).catch(() => {});
  const before = (await chrome.tabs.query({}).catch(() => [])).map((t) => t.id); // 이때 이미 있던 탭(사람이 띄운 MIS 탭 등)은 나중에도 안 건드림
  await own(tab.id);
  await lock(() => put({ job: { kind, id, openedAt: now, tabs: [tab.id], extra: [], before, gwTab: tab.id, misTab: null, stage: "gw", stageAt: now, n: {}, step: msg, wait: "" } }));
  await log(msg);
  fast();
}
async function endJob(reason) {
  let job = null;
  await lock(async () => { ({ job } = await get("job")); await chrome.storage.local.remove("job"); });
  if (job) for (const id of [...(job.tabs || []), ...(job.extra || [])]) await chrome.tabs.remove(id).catch(() => {});
  await sweep();
  await log(reason);
  const { auto } = await get("auto");
  // 1.19.0: 이 창이 단계마다 걸린 시각(창 연 뒤 몇 초: gw·open·mis·start·run, warm = 미리 연 창이었음) → 속도를 단계별로 봄
  const tm = job && job.tm ? { ...job.tm, end: Math.round((Date.now() - job.openedAt) / 100) / 10, kind: job.kind, id: job.id, warm: job.warmUsed ? 1 : 0, why: String(reason || "").slice(0, 40) } : undefined;
  post("misAgent", { at: Date.now(), mode: "ondemand", ver: VER, auto: auto === false ? 0 : 1, diag: DIAG.code, diagMsg: DIAG.msg, ...(tm ? { tm } : {}) });
}
// 1.19.0 미리 준비 창: 미리 연 MIS 주문등록 창의 자동 대기(mis-agent.js)를 바로 깨움 (스스로는 20초마다만 확인)
async function kick(tabId) {
  if (tabId == null) return false;
  const r = await within(chrome.scripting.executeScript({ target: { tabId, allFrames: true }, world: "MAIN", func: () => { if (typeof window.__misKick === "function") { window.__misKick(); return 1; } return 0; } })
    .then((x) => (x || []).some((f) => f && f.result === 1), () => false), 2500, false);
  return r;
}
async function warmTick(now, d) {
  let { warmSt = {}, tries = [], planCache } = await get(["warmSt", "tries", "planCache"]);
  const due = () => warmDue(now, d.misWarm, warmSt, d, { tries: (tries || []).filter((t) => now - t < 30 * 60e3).length, plan: Array.isArray(planCache) ? planCache : [] });
  let r = due();
  if (!r.go && r.why !== "계획에서 꺼짐") return false;
  if (!(now - (warmSt.planAt || 0) < 60 * 60e3)) { // 계획(끄기·시간)은 열기 전에 한 시간에 한 번 새로 봄: 상시 수집이 꺼져 있어도 gw-plan.json의 off:1이 한 시간 안에 닿게
    warmSt = { ...warmSt, planAt: now };
    try { const p = await netGet(PLAN_URL + "?t=" + now, 8e3); if (Array.isArray(p)) { planCache = p; await put({ planCache: p }); } } catch (e) {}
    r = due();
    if (!r.go) { await put({ warmSt: { ...warmSt, msg: "미리 열지 않음: " + r.why } }); return false; }
  }
  if (!r.go) return false;
  const w = d.misWarm;
  await put({ warmSt: { ...warmSt, usedAt: w.at, at: now, msg: "발주 입력 중 → MIS 주문등록 미리 엶" } });
  try { await openJob("order", "w" + w.at, "발주 입력 중 → MIS 주문등록 미리 열기"); }
  catch (e) { await put({ warmSt: { ...warmSt, usedAt: w.at, at: now, failAt: now, msg: "미리 열기 못 함: 창을 못 엶" } }); return true; }
  await mutJob((j) => { j.warm = { at: w.at, last: w.at, ttl: r.ttl }; });
  return true;
}
// 안 되면 바로 폰에 알림: misPush(또는 salesPush)를 error로 올리고 창 닫음. 그새 입력이 시작됐으면 그대로 둠. 시트에 못 닿으면 다음 확인 때 다시
async function fail(job, why) {
  const now = Date.now(), sec = Math.round((now - job.openedAt) / 1000);
  { const c = gwDiagCause(why); if (c) await diagSet(c, why); } // 1.17.0: 막힌 원인을 골라 복구 한 줄을 gwDiag에 남김
  let d; try { d = await readStatus(); } catch (e) { return; }
  const text = `PC 자동입력이 ${sec}초 만에 멈춤 · 멈춘 곳: ${why} → MIS에 직접 넣어 주세요`;
  if (job.kind === "order") {
    const p = d.misPush || {}, same = "o" + p.id === job.id;
    if (same && p.status === "running") return; // 입력 중 → 건드리지 않음
    if (same && p.status === "pending") await post("misPush", { ...p, status: "error", doneAt: now, text });
  } else if (job.kind === "sales") {
    const sp = d.salesPush || {};
    if ("s" + sp.id === job.id && /pending|running/.test(sp.status)) await postMerge("salesPush", { status: "error", doneAt: now, text: `PC가 ${sec}초 만에 멈춤 · 멈춘 곳: ${why}`, cur: null, prog: null });
  }
  if (job.warm) { const { warmSt = {} } = await get("warmSt"); await put({ warmSt: { ...warmSt, failAt: now, msg: "미리 열기 못 함: " + String(why).slice(0, 60) } }); }
  return endJob(`안 됨 (${why}) → 창 닫음`);
}

// ---- 탭 살펴보기: 지금 어떤 화면인지 (주소는 GW·MIS 구분만 봄) ----
async function probe(tabId) {
  const tab = tabId != null ? await chrome.tabs.get(tabId).catch(() => null) : null;
  if (!tab) return { gone: true };
  const u = tab.url || tab.pendingUrl || "";
  const o = { load: tab.status, at: isMis(u) ? "MIS" : isGw(u) ? "GW" : !u || u.startsWith("about:") ? "빈 탭" : "다른 주소", url: u };
  const r = await within(chrome.scripting.executeScript({
    target: { tabId, allFrames: true },
    func: () => {
      const vis = (el) => el && el.offsetParent !== null && !el.disabled, d = document;
      return { pw: [...d.querySelectorAll('input[type="password"]')].some(vis), tree: !!d.querySelector(".tree-title"), cust: !!d.querySelector("#custBtn input.btn_basic"), rs: d.readyState, lg: window.__gwLogin || "", st: !!window.__gwStart };
    },
  }).then((x) => x, (e) => ({ err: String((e && e.message) || e) })), 2500, { err: "hang" });
  if (r.err) { o.err = /error page/i.test(r.err) ? "errpage" : r.err === "hang" ? "hang" : "noaccess"; return o; }
  for (const f of r) { const v = f.result; if (!v) continue; o.pw = o.pw || v.pw; o.tree = o.tree || v.tree; o.cust = o.cust || v.cust; if (f.frameId === 0) { o.rs = v.rs; o.lg = v.lg; o.st = v.st; } }
  return o;
}
const runFile = (tabId, file, allFrames) => chrome.scripting.executeScript({ target: allFrames ? { tabId, allFrames: true } : { tabId }, files: [file] }).catch(() => {});

// ---- 새 탭 넘겨받기 ----
// 작업 탭(또는 딸린 탭)이 연 새 탭 → 일단 딸린 탭(extra)으로 기억하고 최소화. 주소가 MIS면(지금 또는 나중에) MIS 탭으로 올림
async function adopt(newId, fromId, url) {
  if (fromId == null || newId == null) return;
  let added = false, manual = false;
  await mutJob(async (job) => {
    manual = job.kind === "manual";
    if (!(job.tabs.includes(fromId) || job.extra.includes(fromId)) || job.tabs.includes(newId) || job.extra.includes(newId)) return false;
    if (!(await chrome.tabs.get(newId).catch(() => null))) return false;
    job.extra.push(newId); added = true;
  });
  if (!added) return;
  await own(newId);
  if (!manual) await tidy(newId);
  const tab = await chrome.tabs.get(newId).catch(() => null), u = url || (tab && (tab.pendingUrl || tab.url)) || "";
  if (isMis(u)) await seeUrl(newId, u);
  else await log("GW가 새 탭을 엶 (아직 MIS 주소 아님 · 지켜봄)", { quiet: true });
}
// 작업에 딸린 탭이 MIS 주소로 감 → 그 탭이 MIS 탭 (새 탭이든, 같은 탭에서 넘어갔든). MIS 탭은 하나만
async function seeUrl(tabId, url) {
  if (!isMis(url)) return;
  let what = "";
  await mutJob(async (job) => {
    const inTabs = job.tabs.includes(tabId), inExtra = job.extra.includes(tabId);
    if (!inTabs && !inExtra) return false;
    if (job.misTab != null && job.misTab !== tabId) {
      const old = await chrome.tabs.get(job.misTab).catch(() => null);
      if (old && isMis(old.url || old.pendingUrl)) { if (!inExtra) return false; job.extra = job.extra.filter((x) => x !== tabId); what = "dup"; return; } // 이미 MIS 탭이 있음 → 새로 열린 건 닫음
    }
    if (job.misTab === tabId && job.stage !== "gw" && job.stage !== "open") return false;
    if (inExtra) { job.extra = job.extra.filter((x) => x !== tabId); job.tabs.push(tabId); }
    if (job.gwTab === tabId) job.gwTab = null;
    job.misTab = tabId; job.stage = "mis"; job.stageAt = Date.now(); what = inExtra ? "new" : "same";
  });
  if (what === "dup") { await chrome.tabs.remove(tabId).catch(() => {}); await log("MIS 탭이 하나 더 열려서 닫음", { quiet: true }); }
  else if (what) await log(what === "new" ? "MIS 새 탭을 자동 탭으로 → MIS 화면 기다림" : "같은 탭에서 MIS로 넘어감 → MIS 화면 기다림");
}
chrome.tabs.onCreated.addListener((tab) => adopt(tab.id, tab.openerTabId, tab.pendingUrl || tab.url));
chrome.webNavigation.onCreatedNavigationTarget.addListener((d) => adopt(d.tabId, d.sourceTabId, d.url));
chrome.webNavigation.onCommitted.addListener(async (d) => {
  const { job } = await get("job");
  if (!job || !([...(job.tabs || []), ...(job.extra || [])].includes(d.tabId))) return;
  if (d.frameId === 0) seeUrl(d.tabId, d.url);
  // 자동 창에서는 GW·MIS 알림창(alert)·확인창(confirm)이 사람 없이 멈추게 함 → 기록만 하고 넘김, 확인창은 "예"
  if (job.kind === "manual" || !GWMIS.test(d.url)) return;
  chrome.scripting.executeScript({
    target: { tabId: d.tabId, frameIds: [d.frameId] }, world: "MAIN", injectImmediately: true,
    func: () => {
      if (window.__gwQuiet) return; window.__gwQuiet = true;
      const note = (m) => { try { (window.top.__gwNotes = window.top.__gwNotes || []).push(String(m)); } catch (e) {} };
      window.alert = (m) => note(m);
      window.confirm = (m) => { note("확인: " + m); return true; };
    },
  }).catch(() => {});
});

// ---- 단계별 감시 (확인 때마다 = 3초마다) ----
// 스크립트가 보낸 글로 단계를 넘기고, 바로 끝낼 실패는 여기서 가림
const FATAL = [/비밀번호가 저장 안 돼 있어/, /GW 로그인 2번 실패/, /자동입력 못 켬/, /매출 가져오기 못 켬/];
async function onSay(msg, sender) {
  const tid = sender.tab && sender.tab.id, now = Date.now();
  let act = "";
  await log(msg, { set: (job) => {
    if (/GW 로그인 시도/.test(msg)) { job.loginAt = now; job.stage = "gw"; job.stageAt = now; }
    else if (/경영정보\(MIS\) 열기/.test(msg)) { if (job.stage !== "gw" && job.stage !== "open") return true; /* 새 탭이 먼저 잡힘 → 단계 글을 되돌리지 않음 */ job.stage = "open"; job.stageAt = now; job.n.click = (job.n.click || 0) + 1; if (tid != null) job.gwTab = tid; }
    else if (/'경영정보' 메뉴를 못 찾음/.test(msg)) { job.n.noMenu = (job.n.noMenu || 0) + 1; act = job.n.noMenu > 1 ? "fail" : "reloadGw"; if (act === "reloadGw") job.stageAt = now; }
    else if (/주문등록 화면을 못 열었어요/.test(msg)) { job.n.noOrder = (job.n.noOrder || 0) + 1; act = job.n.noOrder > 1 ? "fail" : "reloadMis"; if (act === "reloadMis") job.stageAt = now; }
    else if (FATAL.some((re) => re.test(msg))) act = "fail";
  } });
  const { job } = await get("job"); if (!job || job.kind === "manual" || !act) return;
  if (act === "fail") return tick("fail:" + msg);
  if (act === "reloadGw" && tid != null) { await chrome.tabs.reload(tid).catch(() => {}); await log("'경영정보' 메뉴를 못 찾아 GW 화면을 다시 불러옴 (1번만)"); }
  if (act === "reloadMis" && tid != null) { await chrome.tabs.reload(tid).catch(() => {}); await log("주문등록 메뉴를 못 찾아 MIS 화면을 다시 불러옴 (1번만)"); }
}
async function watch(job, now, L) {
  const e = now - (job.stageAt || job.openedAt), n = job.n || {};
  const bump = (fn) => mutJob((j) => { fn(j); });
  if (job.stage === "gw") {
    const g = await probe(job.gwTab);
    if (g.gone) {
      // 1.17.10 (11/27 매장 PC에서 하루 3번): GW 탭이 사라져도 MIS 탭이 이미 열려 있으면 그걸 넘겨받아 이어서 함. 예전엔 여기서 바로 "GW 탭이 닫힘"으로 창을 닫아,
      //  막 열린 MIS 탭의 mis-sales.js가 요청을 running으로 적은 뒤 창이 닫혀 요청이 15분쯤 "받는 중"으로 남았음. MIS 탭이 없으면 4초만 더 보고 실패
      for (const id of [...job.tabs, ...job.extra]) { if (id === job.gwTab) continue; const t = await chrome.tabs.get(id).catch(() => null); if (t && isMis(t.url || t.pendingUrl)) { await log("GW 탭이 닫혔지만 MIS 탭이 열려 있어 이어서 함", { quiet: true }); return seeUrl(id, t.url || t.pendingUrl); } }
      const lost = (await chrome.tabs.query({}).catch(() => [])).find((t) => isMis(t.url || t.pendingUrl) && !(job.before || []).includes(t.id) && !job.tabs.includes(t.id) && !job.extra.includes(t.id));
      if (lost) { await mutJob((j) => { j.extra.push(lost.id); }); await own(lost.id); await tidy(lost.id); await log("GW 탭이 닫혔지만 MIS 새 탭이 있어 넘겨받음", { quiet: true }); return seeUrl(lost.id, lost.url || lost.pendingUrl); }
      if (!n.goneAt) { await bump((j) => { j.n.goneAt = now; }); return; }
      if (now - n.goneAt < 4e3) return;
      return fail(job, "GW 탭이 닫힘");
    }
    if (g.at === "MIS") return seeUrl(job.gwTab, g.url);
    let w;
    if (g.err === "errpage") {
      w = "GW 화면이 안 열림 (연결 오류)";
      if ((n.gwReload || 0) < 2) { if (now - Math.max(job.stageAt, n.gwReloadAt || 0) > 6e3) { await bump((j) => { j.n.gwReload = (j.n.gwReload || 0) + 1; j.n.gwReloadAt = now; }); await chrome.tabs.reload(job.gwTab).catch(() => {}); await log(`GW 화면이 안 열려 다시 불러옴 (${(n.gwReload || 0) + 1}/2)`); return; } }
      else if (now - n.gwReloadAt > 10e3) return fail(job, "GW에 연결 안 됨 (매장 인터넷 확인 · 2번 다시 불러옴)");
    } else if (g.err === "hang") w = "GW 화면이 응답 없음 (알림창이 떠 있을 수 있음)";
    else if (g.load === "loading" && g.rs !== "complete" && g.rs !== "interactive") w = "GW 화면이 뜨길 기다림";
    else if (g.err) w = "GW 화면을 확인 못 함";
    else if (g.pw) {
      if (!job.loginAt) { w = "GW 로그인 화면 · 로그인 스크립트를 기다림"; if (e > 8e3 && !n.loginInj) { await bump((j) => { j.n.loginInj = 1; }); await runFile(job.gwTab, "login.js", true); await log("GW 로그인 스크립트가 안 돌아 다시 넣음", { quiet: true }); } }
      else { w = "GW 로그인 뒤 첫 화면을 기다림"; if (now - job.loginAt > 30e3) return fail(job, "GW 로그인이 안 됨 (30초째 로그인 화면 · 아이디·비밀번호 확인)"); }
    } else if (!g.lg) { // 로그인된 GW 화면인데 login.js가 안 돎
      w = "GW 첫 화면 · 경영정보 누르기 전";
      if (e > 5e3 && (n.clickInj || 0) < 2 && now - (n.clickInjAt || 0) > 20e3) { await bump((j) => { j.n.clickInj = (j.n.clickInj || 0) + 1; j.n.clickInjAt = now; }); await runFile(job.gwTab, "login.js", false); await log("GW 화면에서 스크립트가 안 돌아 다시 넣음", { quiet: true }); }
    } else w = g.lg === "nomenu" ? "GW에서 '경영정보' 메뉴를 못 찾음" : g.lg === "clicked" ? "경영정보를 누름 · 새 탭을 기다림" : "GW 왼쪽 메뉴에서 '경영정보'를 찾는 중";
    await noteWait(w);
    if (e > L.gw) return fail(job, w);
    return;
  }
  if (job.stage === "open") {
    // 이벤트를 놓쳤을 때: 딸린 탭이 이미 MIS로 갔나 / 누가 열었는지 모르는 MIS 새 탭이 있나 (작업 전에 있던 탭은 사람 것 → 안 건드림)
    for (const id of [...job.tabs, ...job.extra]) { const t = await chrome.tabs.get(id).catch(() => null); if (t && isMis(t.url || t.pendingUrl)) return seeUrl(id, t.url || t.pendingUrl); }
    const lost = (await chrome.tabs.query({}).catch(() => [])).find((t) => isMis(t.url || t.pendingUrl) && !(job.before || []).includes(t.id) && !job.tabs.includes(t.id) && !job.extra.includes(t.id));
    if (lost) { await mutJob((j) => { j.extra.push(lost.id); }); await own(lost.id); await tidy(lost.id); await log("누가 열었는지 모르는 MIS 새 탭을 넘겨받음", { quiet: true }); return seeUrl(lost.id, lost.url || lost.pendingUrl); }
    const w = job.extra.length ? "새 탭은 열렸는데 MIS 주소로 안 감" : "경영정보를 눌렀는데 MIS 새 탭이 안 생김";
    if (e > L.open) {
      const g = await probe(job.gwTab);
      if ((n.click || 1) < 2 && !g.gone && g.at === "GW" && !g.err && !g.pw) { await bump((j) => { j.n.click = 2; j.stageAt = now; }); await log(`${w} → 경영정보를 다시 누름`); await runFile(job.gwTab, "login.js", false); return; }
      if (!n.direct) {
        const win = await chrome.windows.create({ url: MIS_URL, state: "normal", focused: true, ...(await winBox()) }).catch(() => null);
        if (!win) return fail(job, `${w} · MIS 주소도 직접 못 엶`);
        const t = win.tabs[0]; chrome.tabs.update(t.id, { autoDiscardable: false }).catch(() => {});
        await own(t.id);
        await mutJob((j) => { j.n.direct = 1; j.tabs.push(t.id); j.misTab = t.id; j.stage = "mis"; j.stageAt = Date.now(); });
        await log(`${w} → MIS 주소를 직접 엶`);
        return;
      }
      return fail(job, w);
    }
    return noteWait(w);
  }
  if (job.stage === "mis") {
    const m = await probe(job.misTab);
    if (m.gone) { // MIS 탭이 닫힘 → GW 탭이 살아 있으면 한 번 더 누름
      const g = await probe(job.gwTab);
      if (!n.reopen && !g.gone && g.at === "GW") { await bump((j) => { j.n.reopen = 1; j.n.click = 1; j.tabs = j.tabs.filter((x) => x !== j.misTab); j.misTab = null; j.stage = "open"; j.stageAt = now - L.open; }); await log("MIS 탭이 닫힘 → 경영정보를 다시 누름", { quiet: true }); return; }
      return fail(job, "MIS 탭이 닫힘");
    }
    let w;
    if (m.at === "GW") { await bump((j) => { j.gwTab = j.misTab; j.misTab = null; j.stage = "gw"; j.stageAt = now; }); return; } // MIS 탭이 GW로 돌아감(로그인 풀림) → GW 단계부터
    if (m.err === "errpage") {
      w = "MIS 화면이 안 열림 (연결 오류)";
      if ((n.misReload || 0) < 2) { if (now - Math.max(job.stageAt, n.misReloadAt || 0) > 5e3) { await bump((j) => { j.n.misReload = (j.n.misReload || 0) + 1; j.n.misReloadAt = now; }); await chrome.tabs.reload(job.misTab).catch(() => {}); await log(`MIS 화면이 안 열려 다시 불러옴 (${(n.misReload || 0) + 1}/2)`); return; } }
      else if (now - n.misReloadAt > 10e3) return fail(job, "MIS에 연결 안 됨 (매장 인터넷·VPN 확인 · 2번 다시 불러옴)");
    } else if (m.err === "hang") w = "MIS 화면이 응답 없음 (알림창이 떠 있을 수 있음)";
    else if (m.load === "loading" && m.rs !== "complete" && m.rs !== "interactive") {
      w = "MIS 화면이 뜨길 기다림";
      if (e > 30e3 && !n.misSlow) { await bump((j) => { j.n.misSlow = 1; }); await chrome.tabs.reload(job.misTab).catch(() => {}); await log("MIS 화면이 30초째 안 떠서 다시 불러옴"); return; }
    } else if (m.err) w = "MIS 화면을 확인 못 함";
    else if (m.pw) { // MIS 로그인 화면 = GW를 안 거친 것 → login.js가 GW로 보냄 (안 돌았으면 다시 넣음)
      w = "MIS가 로그인 화면으로 나옴";
      if (e > 6e3 && !m.lg && !n.misLoginInj) { await bump((j) => { j.n.misLoginInj = 1; }); await runFile(job.misTab, "login.js", true); }
    } else if (!m.st) { // 화면은 떴는데 start.js가 안 돎 (그때 내 탭이 아니라고 들었거나, 배경이 잠들어 대답을 못 받음)
      w = "MIS 첫 화면 · 시작 스크립트를 기다림";
      if (e > 6e3 && (n.startInj || 0) < 2 && now - (n.startInjAt || 0) > 25e3) { await bump((j) => { j.n.startInj = (j.n.startInj || 0) + 1; j.n.startInjAt = now; }); await runFile(job.misTab, "start.js", false); await log("MIS 화면에서 시작 스크립트가 안 돌아 다시 넣음", { quiet: true }); }
    } else w = m.cust ? "주문등록 화면이 열림 · 자동 대기를 켜는 중" : m.tree ? "MIS 메뉴에서 주문등록을 여는 중" : "MIS 왼쪽 메뉴가 그려지길 기다림";
    await noteWait(w);
    if (e > L.mis) return fail(job, w);
    return;
  }
  if (job.stage === "start" && job.kind === "order") {
    if (e > 20e3 && !n.agentInj) { // 자동 대기(mis-agent.js)가 안 떴으면 한 번 더 넣음
      const has = await within(chrome.scripting.executeScript({ target: { tabId: job.misTab }, world: "MAIN", func: () => !!window.__misAgent }).then((x) => !!(x[0] && x[0].result), () => null), 2500, null);
      await bump((j) => { j.n.agentInj = 1; });
      if (has === false) { await inject(job.misTab, 0, AGENT_URL()); await log("자동 대기 스크립트가 안 떠서 다시 넣음", { quiet: true }); }
    }
    await noteWait("자동 대기가 전송을 받길 기다림");
    if (e > L.start) return fail(job, "주문등록 화면까지 갔지만 자동 대기가 전송을 못 받음 (스크립트를 못 받았거나 시트 연결 안 됨)");
  }
}

// ---- 확인 (한 줄로: 겹쳐 돌지 않게) ----
let chain = Promise.resolve();
const tick = (why) => (chain = chain.then(() => within(tickOnce(why), 90e3)).catch(() => {}));
async function tickOnce(why) {
  let { on, job, tried = {}, lastBeat = 0, limits = {} } = await get(["on", "job", "tried", "lastBeat", "limits"]);
  const L = { ...LIMIT, ...limits }; // limits: 시험용으로 시간 제한을 줄일 때만 (평소엔 없음)
  if (!on) return;
  const now = Date.now();
  // 작업 탭이 다 닫혔으면(사람이 닫음) 작업 끝 — 1.7.1: 기다리던 전송이면 폰에 바로 알림
  let closed = null;
  if (job) {
    const alive = []; for (const id of job.tabs || []) if (await chrome.tabs.get(id).catch(() => null)) alive.push(id);
    const extra = []; for (const id of job.extra || []) if (await chrome.tabs.get(id).catch(() => null)) extra.push(id);
    if (!alive.length && !extra.length) closed = job;
    else if (alive.length !== job.tabs.length || extra.length !== (job.extra || []).length) job = (await mutJob(async (j) => { const keep = async (ids) => { const out = []; for (const id of ids) if (await chrome.tabs.get(id).catch(() => null)) out.push(id); return out; }; j.tabs = await keep(j.tabs); j.extra = await keep(j.extra); })) || job;
  }
  if (job && job.stage && !(job.tm && job.stage in job.tm)) job = (await mutJob((j) => { j.tm = j.tm || {}; if (!(j.stage in j.tm)) j.tm[j.stage] = Math.round(((j.stageAt || now) - j.openedAt) / 100) / 10; })) || job; // 1.19.0: 단계에 들어온 시각
  let d;
  try { d = await readStatus(); } catch (e) { return; } // 인터넷 끊김: 다음에
  const p = d.misPush || {}, sp = d.salesPush || {};
  if (closed) {
    await lock(() => chrome.storage.local.remove("job"));
    // 1.17.11 (collectLog 11/26 10:23 "8초 만에 자동 창이 닫힘"): 매출 요청이 아직 읽기 전(pending)인데 연 지 1분 안에 자동 창이 닫혔으면(사람이 닫음·크롬이 정리) 한 번만 스스로 다시 엶.
    //  예전엔 바로 "다시 눌러 주세요"로 끝나 폰에서 다시 눌러야 했음. 같은 요청은 한 번만 다시 열고 또 닫히면 알림. 읽는 중(running)에 닫힌 것과 발주 전송은 예전 그대로
    let again = false;
    if (closed.kind === "sales" && "s" + sp.id === closed.id && sp.status === "pending" && now - closed.openedAt < REOPEN_MS) {
      const { reopened = {} } = await get("reopened");
      if (!reopened[closed.id]) {
        const left = { ...tried }; delete left[closed.id];
        await put({ tried: left, reopened: Object.fromEntries([...Object.entries(reopened), [closed.id, now]].slice(-10)) });
        await log("자동 창이 읽기 전에 닫힘 → 한 번 스스로 다시 엶", { quiet: true });
        return; // 다음 확인(3초 뒤)이 같은 요청으로 창을 다시 엶
      }
      again = true;
    }
    if (closed.kind === "order" && "o" + p.id === closed.id && p.status === "pending") await post("misPush", { ...p, status: "error", doneAt: now, text: `PC 자동입력이 ${Math.round((now - closed.openedAt) / 1000)}초 만에 멈춤 · 멈춘 곳: 자동 창이 닫힘 (${closed.step || ""}) → MIS에 직접 넣어 주세요` });
    // 11/16 #18: 매출 자동 창이 닫혀도 발주와 같게 알림 (예전엔 시트에 아무것도 안 적혀 폰에서 영원히 "받는 중"으로 남음)
    //  작업 단계 글(closed.step)은 매출 첫 줄이 늘 "Gross 불러오기 받음"이라 메뉴 요청에 잘못 붙으므로 안 넣음
    if (closed.kind === "sales" && "s" + sp.id === closed.id && /pending|running/.test(sp.status)) await postMerge("salesPush", { status: "error", doneAt: now, text: `PC가 ${Math.round((now - closed.openedAt) / 1000)}초 만에 멈춤 · 멈춘 곳: 자동 창이 닫힘${again ? " (다시 열어도 닫힘)" : ""} · 다시 눌러 주세요`, cur: null, prog: null });
    await log("자동 창이 닫혀 있음 → 작업 끝");
    return;
  }
  if (!job && now - lastBeat > 10 * 60e3) { await put({ lastBeat: now }); const { auto } = await get("auto"); post("misAgent", { at: now, mode: "ondemand", ver: VER, auto: auto === false ? 0 : 1 }); } // 폰에 "PC 대기 중" (auto: 상시 수집 켜짐)
  const orderWaiting = p.date === ymd() && p.status === "pending" && now - (p.at || 0) < 30 * 60e3;
  // 1.11.0: 내가 낸 당일 되풀이 요청이 20분 넘게 pending이면 버린 것으로 보고 받지 않게 (그러면 당일 되풀이가 새 요청을 낼 수 있음)
  const { perSt: peri = {} } = await get("perSt");
  const ownStale = peri.reqId != null && "s" + peri.reqId === "s" + sp.id && sp.status === "pending" && now - (sp.at || 0) > 20 * 60e3;
  const salesWaiting = sp.status === "pending" && now - (sp.at || 0) < 6 * 3600e3 && !ownStale; // 1.7.3: 매출 요청은 6시간까지 받음 (PC가 꺼져 있다 켜져도. 예전엔 30분이 지나면 버림)

  if (!job) {
    const req = orderWaiting ? { kind: "order", id: "o" + p.id, msg: "폰 전송 받음 → GW·MIS 열기" } : salesWaiting ? { kind: "sales", id: "s" + sp.id, msg: "Gross 불러오기 받음 → GW·MIS 열기" } : null;
    if (!req) { if (await warmTick(now, d)) return; await periodicTick(now); if (!(await get("job")).job) await closeTick(now); if (!(await get("job")).job) await autoCheck(now, L); return; } // 1.11.0: 먼저 당일 되풀이(매시간), 1.18.0: 마감 수집(밤 한 번), 그 다음 상시 수집(1.8.0)
    if (tried[req.id]) return; // 같은 요청은 한 번만 (안 되면 폰에 ⚠, 다시 누르면 새 요청)
    await put({ tried: Object.fromEntries([...Object.entries(tried), [req.id, now]].slice(-10)) });
    try { await openJob(req.kind, req.id, req.msg); }
    catch (e) { // 창을 못 엶 → 바로 알림 (예전엔 아무 말 없이 끝)
      await log("자동 창을 못 엶: " + ((e && e.message) || e));
      if (req.kind === "order") await post("misPush", { ...p, status: "error", doneAt: now, text: "PC 크롬이 자동 창을 못 엶 · 멈춘 곳: 창 열기 → MIS에 직접 넣어 주세요" });
      // 11/16 #18: 매출 요청도 창을 못 열었으면 알림 (예전엔 발주만 적어 매출은 pending으로 남음)
      if (req.kind === "sales") await postMerge("salesPush", { status: "error", doneAt: now, text: "PC 크롬이 자동 창을 못 엶 · 멈춘 곳: 창 열기 · 다시 눌러 주세요", cur: null, prog: null });
    }
    return;
  }
  if (job.kind === "manual") return; // [자동 창 보기]로 연 창은 사람이 닫음 (그 창에서도 MIS 자동 대기가 전송을 처리)
  const age = now - job.openedAt, where = () => (job.step || "알 수 없음") + (job.wait ? ` · 기다리던 것: ${job.wait}` : "");
  if (job.kind === "order" && job.warm) {
    // 1.19.0 미리 준비 창: 전송이 오면 이 창이 맡음(id를 바꾸고 자동 대기를 깨움) · 매출 요청이 오면 닫고 매출부터 · 10분 동안 전송이 없으면 닫음
    const w = d.misWarm || {};
    if (w.at && w.at > (job.warm.last || 0)) job = (await mutJob((j) => { if (j.warm) j.warm.last = w.at; })) || job; // 계속 넣는 중 → 열어 둔 채로
    if (orderWaiting) {
      const st = job.stage;
      await mutJob((j) => { j.id = "o" + p.id; j.warm = null; j.warmUsed = 1; j.tm = { ...(j.tm || {}), adopt: Math.round((now - (p.at || now)) / 100) / 10, prep: Math.round((now - j.openedAt) / 100) / 10 }; j.openedAt = now; }); // tm: adopt = 폰 누른 뒤 이 창이 받기까지, prep = 미리 열어 둔 시간 (이 뒤 단계 시각은 받은 때부터)
      await put({ tried: Object.fromEntries([...Object.entries(tried), ["o" + p.id, now]].slice(-10)) }); // 같은 전송은 한 번만 (예전 길과 같게)
      await log(`미리 연 창이 전송을 받음 → 바로 넣기${st === "start" ? "" : " (MIS 여는 중)"}`);
      if (st === "start") { const ok = await kick(job.misTab); if (!ok) await log("자동 대기를 바로 못 깨움 (20초 안에 스스로 받음)", { quiet: true }); }
      return;
    }
    if (salesWaiting) return endJob("매출 요청이 들어옴 → 미리 연 창을 닫고 매출부터");
    if (now - Math.max(job.warm.last || 0, job.openedAt) > (job.warm.ttl || WARM_TTL)) return endJob(`미리 연 창: ${Math.round((job.warm.ttl || WARM_TTL) / 60e3)}분 동안 전송이 없어 닫음`);
    if (/^fail:/.test(why || "")) return fail(job, String(why).slice(5));
    if (job.stage !== "start") return watch(job, now, L); // 아직 MIS로 가는 중
    await noteWait("발주 입력 중 · MIS 주문등록을 열어 두고 전송을 기다림");
    return;
  }
  if (job.kind === "order") {
    const same = "o" + p.id === job.id;
    if (same && /done|error/.test(p.status) && (p.doneAt || 0) > job.openedAt) return endJob(`입력 ${p.status === "done" ? "완료" : "확인 필요"} → 창 닫음`);
    if (!same && p.id) return endJob("새 전송이 들어옴 → 이 창 닫고 새로"); // 다음 확인 때 새 요청으로 엶
    const running = same && p.status === "running";
    if (running && job.stage !== "run") { await mutJob((j) => { j.stage = "run"; j.stageAt = now; j.wait = ""; }); return; }
    if (age > (running ? L.orderRun : L.order)) {
      if (same && /pending|running/.test(p.status)) await post("misPush", { ...p, status: "error", doneAt: now, text: `PC 자동입력이 ${Math.round(age / 60e3)}분 안에 못 끝냄 · 멈춘 곳: ${where()} → MIS에 직접 넣어 주세요` });
      return endJob(`시간 초과 (${job.step || ""}) → 창 닫음`);
    }
    if (/^fail:/.test(why || "")) return fail(job, String(why).slice(5));
    if (!running) return watch(job, now, L);
    return;
  }
  if (job.kind === "sales") {
    const same = "s" + sp.id === job.id;
    if (same && /done|error/.test(sp.status) && (sp.doneAt || 0) > job.openedAt) {
      // 1.8.0: 스스로 보낸 요청이었으면 설정 창에 보일 상태를 고침 (됐으면 1분 뒤 다시 확인해 "다 받아 둠"으로, 안 됐으면 정해 둔 30분 뒤에 다시)
      const { autoSt = {}, perSt = {}, closeSt = {} } = await get(["autoSt", "perSt", "closeSt"]);
      // 1.18.0 마감 수집: Gross·메뉴가 됐으면 오늘은 끝(Set은 계획표 하루 수집이 다시 채움). 아니면 5분 → 15분 → 45분 뒤 다시
      //  가벼운 상태 읽기(status=1)에는 parts가 없어 보통은 전체 상태(done/error)로 봄
      if ("s" + closeSt.reqId === job.id) {
        const pt = sp.parts || {}, done = (k) => (pt[k] ? pt[k].status === "done" : sp.status === "done");
        const ok = done("gross") && done("menu"), failN = ok ? 0 : Math.min(9, (+closeSt.failN || 0) + 1);
        await put({ closeSt: { ...closeSt, doneAt: now, ...(ok ? { okAt: now, failN: 0, next: 0, msg: `${String(closeSt.day || "").slice(5).replace("-", "/")} 마감 실적 받아 둠`, why: "" } : { failN, next: now + periodBackoff(failN), msg: failN <= periodMaxRetry ? `못 받음 · ${Math.round(periodBackoff(failN) / 60e3)}분 뒤 다시` : "못 받음 · 내일 아침 수집이 받음" }) } });
      }
      if ("s" + autoSt.reqId === job.id) await put({ autoSt: { ...autoSt, msg: sp.status === "done" ? "스스로 받음" : "스스로 받다가 못 받음 · 조금 뒤 다시", doneAt: now, ...(sp.status === "done" ? { next: now + 60e3 } : {}) } });
      // 1.11.0: 당일 되풀이로 낸 요청이면 팝업 상태에 남김 (받은 값은 mis-sales.js가 시트 nowSales·setNow·menuNow에 적음)
      //  1.17.0 (11/17 KM 13번): 못 받았으면 연속 실패 횟수를 세고, 다음 확인을 5분 → 15분 → 45분으로 미뤄 스스로 다시 해 봄
      if ("s" + perSt.reqId === job.id) {
        const ok = sp.status === "done", failN = ok ? 0 : Math.min(9, (+perSt.failN || 0) + 1);
        await put({ perSt: { ...perSt, okAt: now, ok, failN, why: "", next: ok || failN > periodMaxRetry ? 0 : now + periodBackoff(failN),
          msg: ok ? "스스로 받음" : failN <= periodMaxRetry ? `스스로 받다가 못 받음 · ${Math.round(periodBackoff(failN) / 60e3)}분 뒤 다시` : "스스로 받다가 못 받음 · 다음 시간대에 다시" } });
      }
      if (sp.status === "done" && DIAG.code && DIAG.code !== "ver") await diagSet("", ""); // 잘 되면 지난 진단 줄을 지움
      return endJob(`매출 ${sp.status === "done" ? "가져옴" : "못 가져옴"} → 창 닫음`);
    }
    // 1.8.0: 스스로 받던 중에 폰에서 [GW 전송]이 오면 발주가 먼저 (받던 것은 멈추고, 30분 뒤 스스로 다시 받음)
    if (orderWaiting && same && /pending|running/.test(sp.status)) { const { autoSt = {} } = await get("autoSt"); if ("s" + autoSt.reqId === job.id) { await postMerge("salesPush", { status: "error", doneAt: now, text: "발주 전송이 먼저라 멈춤 · 조금 뒤 스스로 다시 받아요", cur: null, prog: null }); return endJob("발주 전송이 들어옴 → 스스로 받던 매출은 멈추고 양보"); } }
    if (!same && sp.id && sp.status === "pending") return endJob("새 매출 요청이 들어옴 → 이 창 닫고 새로"); // 1.7.3: 예전엔 12분을 다 기다린 뒤에야 새 요청을 받음
    if (age > L.sales) { if (same && /pending|running/.test(sp.status)) await postMerge("salesPush", { status: "error", doneAt: now, text: `PC가 12분 안에 못 끝냄 · 멈춘 곳: ${where()}`, cur: null, prog: null }); return endJob("매출 시간 초과 → 창 닫음"); }
    if (/^fail:/.test(why || "")) return fail(job, String(why).slice(5));
    if (job.stage !== "run") return watch(job, now, L);
  }
}

// ---- 플젝 HR 덤프 (1.10.0): 크롬이 켜져 있는 동안 PC가 플젝 HR 출퇴근·스케줄 변경 신청을 시트에 남김 ----
//  hr.js(hr.pljec.cloud에 들어가는 스크립트)가 읽어서 보내 주면 시트 kv의 hrStatus에 적고 탭을 닫는다.
//  사람이 쓰는 창 뒤에 탭 하나를 열어 조용히 읽는다(창을 띄우지 않음). 발주·매출 자동 창이 도는 중이면 양보.
const HR_URL = "https://hr.pljec.cloud/";
const HR = { mins: [10], /* 1.19.2 (12/6 KM "매 시간 + 10분") */ from: 9 * 60, to: 22 * 60 + 30, gap: 50 * 60e3, late: 70 * 60e3, // 1.17.8 (11/20 KM "매장 크롬 너무 자주 띄우지 말자"): 15분마다 → 1시간에 한 번(:05)
  budget: 4 * 60e3, errGap: 15 * 60e3, loginGap: 60 * 60e3 };
function hrDue(now, st) {
  const d = new Date(now), hm = d.getHours() * 60 + d.getMinutes();
  if (hm < HR.from || hm > HR.to) return false; // 영업시간 밖에는 쉼
  if (st.fg && now - (st.at || 0) >= 60e3) return true; // 숨은 탭에서 화면이 안 그려졌을 때: 1분 뒤 화면에 보이게 한 번
  if (now - (st.at || 0) < HR.gap) return false;
  if (HR.mins.indexOf(d.getMinutes()) >= 0) return true; // 매시 :10 (1.19.2)
  return now - (st.at || 0) > HR.late; // 밀린 차례는 18분이 지나면 따라잡음
}
async function hrWindowId() { // 사람이 보는 보통 창에 뒤 탭으로 (최소화된 창이면 다른 창)
  try { const w = await chrome.windows.getLastFocused({ populate: false }); if (w && w.id != null && w.state === "normal") return w.id; } catch (e) {}
  const all = await chrome.windows.getAll({ populate: false }).catch(() => []), n = all.filter((w) => w.state === "normal").sort((a, b) => (b.id || 0) - (a.id || 0))[0];
  return n ? n.id : null;
}
async function hrStart(why, now) {
  const { hrSt = {} } = await get("hrSt");
  if (hrSt.run) return;
  const wid = await hrWindowId(), fg = false, opt = { url: HR_URL, active: false }; // 1.17.8: 화면에 앞세우지 않음(fg 안 씀) · 보통 창이 없으면 새 창을 띄우지 않고 이번 차례는 건너뜀
  if (wid == null) { await put({ hrSt: { ...hrSt, at: now, msg: "열린 크롬 창이 없어 이번 HR 읽기는 건너뜀 (새 창 안 띄움)", next: now + 50 * 60e3 } }); return; } // fg: 숨은 탭에서 화면이 안 그려질 때만 화면에 보이게(한 번)
  if (wid != null) opt.windowId = wid;
  let tab;
  try { tab = await chrome.tabs.create(opt); }
  catch (e) { await hrEnd({ error: "no_tab", detail: String((e && e.message) || e) }); return; }
  chrome.tabs.update(tab.id, { autoDiscardable: false }).catch(() => {});
  await own(tab.id);
  await put({ hrTab: tab.id, hrSt: { ...hrSt, run: { at: now, tab: tab.id, why, fg }, msg: fg ? "HR 읽는 중 (화면에 보이게 한 번)" : "HR 읽는 중", next: 0 } });
  await log(`플젝 HR 덤프 시작 (${why}${fg ? " · 화면에 보이게" : ""})`, { quiet: true });
}
// 끝(성공·실패) 한 곳: 시트에 적고, 탭 닫고, 다음 차례를 정함
async function hrEnd(res) {
  const { hrSt = {} } = await get("hrSt"), id = hrSt.run ? hrSt.run.tab : null;
  const at = Date.now(), day = ymd(new Date(at));
  if (res.error) { // 실패는 지난 값을 지우지 않고 까닭만 덧붙임 (시트 hrStatus.err)
    await postMerge("hrStatus", { err: { at: at, date: day, error: res.error, detail: String(res.detail || "").slice(0, 300) } });
    const soft = res.error === "no_menu" || res.error === "no_page", shown = !!(hrSt.run && hrSt.run.fg);
    const gap = res.error === "login_required" ? HR.loginGap : soft && !shown ? 60e3 : HR.errGap;
    await put({ hrSt: { at: at, okAt: hrSt.okAt || 0, run: null, ok: false, error: res.error, fg: soft && !shown ? 1 : 0, msg: `HR ${res.error === "login_required" ? "로그인 필요 (매장 PC에서 HR 로그인 또는 설정에 아이디·비밀번호)" : res.error}${soft && !shown ? " · 1분 뒤 화면에 보이게 한 번 더" : " · " + Math.round(gap / 60e3) + "분 뒤 다시"}`, next: at + gap } });
    await log(`플젝 HR 덤프 안 됨: ${res.error} ${res.detail || ""}`, { quiet: true });
  } else {
    const data = res.data || {};
    if (!(await postOk("hrStatus", data))) { await put({ hrSt: { at: at, run: null, ok: false, msg: "시트에 못 적음 (인터넷 확인)", next: at + HR.errGap } }); await log("플젝 HR 덤프를 시트에 못 적음", { quiet: true }); }
    else { await put({ hrSt: { at: data.at || at, okAt: data.at || at, run: null, ok: true, fg: 0, msg: `HR ${data.date || ""} · 출퇴근 ${data.n || 0}건 · 신청 ${data.reqN || 0}건`, next: 0 } }); await log(`플젝 HR 덤프 저장: ${data.date || ""} 출퇴근 ${data.n || 0}건 · 신청 ${data.reqN || 0}건`, { quiet: true }); }
  }
  if (id != null) { await chrome.tabs.remove(id).catch(() => {}); await lock(async () => { const { owned = [] } = await get("owned"); await put({ owned: owned.filter((x) => x !== id) }); }); } // 시트에 적은 뒤에 탭을 닫음
  await chrome.storage.local.remove("hrTab");
}
async function hrTick(now) {
  const { hron, hrSt = {}, job } = await get(["hron", "hrSt", "job"]);
  if (hron === false) return; // 팝업에서 끄면 안 함
  if (hrSt.run) { // 도는 중: 너무 오래 걸리면 정리 (탭이 죽었거나 화면이 멈춘 경우)
    if (now - hrSt.run.at > HR.budget) await hrEnd({ error: "timeout", detail: `${Math.round((now - hrSt.run.at) / 60e3)}분 안에 안 끝나 창을 닫음` });
    return;
  }
  if (job) return; // 발주·매출 자동 창이 도는 중이면 양보
  { const { hrSend } = await get("hrSend"); if (hrSend && hrSend.run && now - hrSend.run.at < 15 * 60e3) return; } // HR 전송(1.12.0)이 도는 중이면 양보
  if (now < (hrSt.next || 0)) return;
  if (!hrDue(now, hrSt)) return;
  await hrStart("정기", now);
}

// ---- 당일 되풀이 수집 (1.11.0): 매시간 :40에 오늘 지금까지 Gross + 오늘 Set판매현황 ----
//  판단은 periodic.js(순수 함수), 읽는 길은 폰 버튼과 같은 salesPush (mis-sales.js kind "now"·"sets" today)
//  what/주기는 gw-plan.json 되풀이 항목(kind now·setsToday)에서 받아 옴 — 계획을 못 받았으면 planCache의 마지막 것, 그것도 없으면 둘 다 1시간
//  양보: 자동 창이 도는 중(job)·매출 요청 pending/running·발주 전송 중이면 창을 열지 않음(periodicBlocked). 실패해도 같은 시간대에 다시 두드리지 않음
//  끄기: 팝업의 [당일 되풀이 수집] (per === false) 또는 상시 수집 끔(auto === false)
const PERIOD = { maxPerDay: 20, wait: 3 * 60e3 }; // 하루 상한 · 막혔을 때 다시 볼 때까지
let perBusy = false; // 확인이 겹쳐도 요청을 두 번 내지 않음 (알람과 3초 확인이 같이 부를 수 있음)
async function periodicTick(now) {
  if (perBusy) return;
  perBusy = true;
  try { await periodicOnce(now); } finally { perBusy = false; }
}
async function periodicOnce(now) {
  const { on, auto, per, perSt = {}, job, planCache } = await get(["on", "auto", "per", "perSt", "job", "planCache"]);
  if (!on || auto === false || per === false || job) return;
  if (now < (perSt.next || 0)) return;
  const jobs = periodJobs(Array.isArray(planCache) ? planCache : undefined);
  const r = periodDue(now, perSt, jobs, { maxPerDay: PERIOD.maxPerDay });
  if (!r.go) { if (r.why !== perSt.why) await put({ perSt: { ...perSt, ...r.st, why: r.why } }); return; } // msg(마지막 결과)는 건드리지 않음
  await put({ perSt: { ...perSt, ...r.st, next: now + PERIOD.wait } }); // 먼저 적어 둠: 시트를 읽는 동안 다음 확인이 겹쳐도 두 번 내지 않게
  let d;
  try { d = await readStatus(); } catch (e) { return; } // 인터넷 끊김: 다음에
  const why = periodBlocked(d, now, perSt.reqId ? "s" + perSt.reqId : "");
  if (why) { await put({ perSt: { ...perSt, ...r.st, why, msg: why + " · 조금 뒤 다시", next: now + PERIOD.wait } }); return; }
  const req = periodBundle(now, r.jobs, "pc-hour");
  if (!(await postOk("salesPush", req))) { await put({ perSt: { ...perSt, ...r.st, why: "요청을 시트에 못 적음", msg: "요청을 시트에 못 적음 (인터넷 확인)", next: now + PERIOD.wait } }); return; }
  const jobAt = { ...(r.st.jobAt || {}) }; r.jobs.forEach((j) => { jobAt[j.kind] = now; });
  await put({ perSt: { ...perSt, ...r.st, day: r.day, at: now, n: (r.st.n || 0) + 1, jobAt, reqId: req.id, reqAt: now, ok: null, why: r.why, msg: `스스로 받는 중: ${r.why}` } });
  await log(`당일 되풀이 · ${r.why} → 스스로 요청`, { quiet: true });
  fast(); setTimeout(() => tick("periodic"), 500); // 다음 확인이 창을 열게 (폰 버튼과 같은 길)
}

// ---- 마감 스냅샷 (1.17.0 — 11/17 KM 승인 13번) ----
//  21:20에 그날 마지막 값(당일 매출·메뉴·Set·HR·발주 상태)을 한 덩어리로 시트 daySnap.<날짜> 에 남긴다.
//  왜: nowSales·setNow·menuNow는 그날 값이 계속 덮어써지고 날이 바뀌면 사라짐 → 어제 마감이 얼마였는지 코드로 다시 못 봄.
//  원칙: 하루 한 번, 영업 중 창을 열지 않음(이미 읽힌 값을 시트에서 다시 읽음), 사람 이름·고객 정보는 담지 않음(HR은 건수만)
const SNAP = { wait: 5 * 60e3, readMs: 45e3 }; // 실패하면 5분 뒤 다시 · 시트 전체 읽기 제한
let snapBusy = false;
async function snapTick(now) {
  if (snapBusy) return;
  snapBusy = true;
  try { await snapOnce(now); } finally { snapBusy = false; }
}
async function snapOnce(now) {
  const { on, auto, snapSt = {}, job } = await get(["on", "auto", "snapSt", "job"]);
  if (!on || auto === false) return;
  if (now < (snapSt.next || 0)) return;
  const r = snapDue(now, snapSt);
  if (!r.go) { if (r.why !== snapSt.why) await put({ snapSt: { ...snapSt, why: r.why } }); return; }
  if (job) { await put({ snapSt: { ...snapSt, why: "PC가 다른 일을 하는 중 · 조금 뒤", next: now + 60e3 } }); return; }
  await put({ snapSt: { ...snapSt, day: r.day, at: now, next: now + SNAP.wait, why: "읽는 중" } }); // 겹침막음 (결과는 아래에서 다시 적음)
  let d;
  try { const v = await netGet(API + "?api=1&t=" + now, SNAP.readMs); if (!v || !v.ok || !v.data) throw new Error("x"); d = v.data; } // 시트는 지금 잠긴 채 아님(설정에 가게 키 없음)
  catch (e) {
    const failN = Math.min(9, (+snapSt.failN || 0) + 1);
    await put({ snapSt: { ...snapSt, day: r.day, at: now, okAt: 0, failN, why: "시트를 못 읽음", next: now + periodBackoff(failN) } });
    await log(`마감 스냅샷 못 함: 시트를 못 읽음 (${failN}번째)`, { quiet: true });
    return;
  }
  const nowSales = d.nowSales || {}, menuNow = d.menuNow || {}, setNow = d.setNow || {}, hr = d.hrStatus || {}, mp = d.misPush || {}, fc = d["forecast." + r.day] || d.forecast && d.forecast[r.day] || {}, oToday = d["misOrder." + r.day] || null;
  const snap = {
    at: now, day: r.day, late: r.late, ver: VER,
    sales: { gross: nowSales.gross == null ? null : Number(nowSales.gross), at: nowSales.at || null, day: nowSales.day || null }, // 당일 Gross(중간값)
    menu: { at: menuNow.at || null, day: menuNow.day || null, n: Array.isArray(menuNow.rows) ? menuNow.rows.length : 0,
      rows: Array.isArray(menuNow.rows) ? menuNow.rows.map((x) => [String(x.m || "").slice(0, 40), x.c ? String(x.c).slice(0, 20) : "", Number(x.q) || 0]) : [] }, // 메뉴별 판매 수량 [메뉴, 분류, 수량]
    sets: { at: setNow.at || null, day: setNow.day || null, cust: setNow.cust == null ? null : Number(setNow.cust), tot: setNow.tot == null ? null : Number(setNow.tot), rows: Array.isArray(setNow.rows) ? setNow.rows.map((x) => [String(x.s || "").slice(0, 24), Number(x.q) || 0]) : [] },
    hr: { at: hr.at || null, date: hr.date || null, n: hr.n == null ? null : Number(hr.n), reqN: hr.reqN == null ? null : Number(hr.reqN), err: hr.err ? { at: hr.err.at || null, error: String(hr.err.error || "").slice(0, 40) } : null }, // 출퇴근·신청 건수만 (이름 없음)
    order: { date: mp.date || null, status: mp.status || null, at: mp.at || null, doneAt: mp.doneAt || null, n: oToday && Array.isArray(oToday.rows) ? oToday.rows.length : null, scanAt: oToday ? oToday.at || null : null }, // 발주 전송 상태 + 오늘 발주 줄 수
    forecast: { act: fc && fc.act != null ? Number(fc.act) : null, total: fc && fc.total != null ? Number(fc.total) : null }, // 앱에 적힌 그날 실제(Gross)
  };
  if (await postOk("daySnap." + r.day, snap)) {
    await put({ snapSt: { day: r.day, okAt: now, at: now, late: r.late, failN: 0, next: 0, why: "", msg: `마감 스냅샷 ${r.day.slice(5)} 저장${r.late ? " (늦게)" : ""}` } });
    await log(`마감 스냅샷 ${r.day} 저장 (매출 ${snap.sales.gross == null ? "?" : snap.sales.gross.toLocaleString("ko-KR")} · 메뉴 ${snap.menu.n} · Set ${snap.sets.tot == null ? "?" : snap.sets.tot})`, { quiet: true });
  } else {
    const failN = Math.min(9, (+snapSt.failN || 0) + 1);
    await put({ snapSt: { ...snapSt, day: r.day, at: now, okAt: 0, failN, why: "시트에 못 적음", next: now + periodBackoff(failN) } });
    await log(`마감 스냅샷을 시트에 못 적음 (${failN}번째)`, { quiet: true });
  }
}

// ---- 마감 수집 (1.18.0 — 12/5 KM "속도, 최적화, 정확성, 데이터 수집") ----
//  문 닫은 뒤 하루 한 번(gw-plan.json의 close 항목, 기본 21:10~23:30): 그날 Gross·메뉴 판매·Set판매현황을 창 하나로 읽어 시트에 둠
//  → 05:52 아침 보고·10:05 알림·아침 프랩 계산이 어제 실적을 앎 (예전엔 다음 날 10:23에야 들어옴: 12/1~12/4 모두 10:23~10:24)
//  상시 수집(auto) 체크와는 따로 돎: 영업 중엔 창을 안 띄우고 밤에 한 번만. 끄기 = 계획 파일에서 close 항목을 빼면 됨(확장을 다시 깔지 않음) 또는 [자동입력 켜기] 끔
//  다음 날 아침 수집(collect.py 10:23)이 같은 날 Gross를 한 번 더 읽어 확정값과 견줌(closeDay → closeChk). 다르면 같은 창에서 메뉴·Set도 다시 읽음(mis-sales.js)
//  상시 수집이 꺼져 있으면 계획·필요한 확장 버전을 받는 곳이 없었음 → 여기서 하루 한 번 받음(확장이 낮으면 진단 줄)
const CLOSE = { wait: 3 * 60e3, stale: 20 * 60e3 };
let closeBusy = false;
async function closeTick(now) {
  if (closeBusy) return;
  closeBusy = true;
  try { await closeOnce(now); } finally { closeBusy = false; }
}
async function closeOnce(now) {
  const { on, closeSt = {}, job, limits = {} } = await get(["on", "closeSt", "job", "limits"]);
  if (!on || now < (closeSt.next || 0)) return;
  const day = new Date(now + 9 * 3600e3).toISOString().slice(0, 10); // 한국 날짜
  const st = closeSt.day === day ? { ...closeSt } : { day, n: 0 };
  if (st.reqAt && !st.doneAt && now - st.reqAt >= CLOSE.stale) { // 요청이 20분 넘게 답이 없음(창이 닫힘·다른 요청이 덮음) → 실패로 세고 조금 뒤 다시
    st.failN = Math.min(9, (+st.failN || 0) + 1); st.doneAt = now; st.next = now + periodBackoff(st.failN); st.msg = st.why = "마감 수집 요청에 답이 없음 · 조금 뒤 다시";
    await put({ closeSt: st }); return;
  }
  const o = { forceTime: !!limits.closeAnyTime }; // 시험에서만 시각을 무시
  let r = closeDue(now, st, st.cfg, o);
  if (!r.go) { if (r.why !== closeSt.why || closeSt.day !== day) await put({ closeSt: { ...st, why: r.why } }); return; }
  if (job) { await put({ closeSt: { ...st, why: "PC가 다른 일을 하는 중 · 조금 뒤", next: now + 60e3 } }); return; }
  if (st.planDay !== day) { // 오늘 계획을 아직 안 봤으면 (하루 한 번)
    let plan = null;
    try { const p = await netGet(PLAN_URL + "?t=" + now, 8e3); if (Array.isArray(p)) { plan = p; await put({ planCache: p }); } } catch (e) {}
    if (!plan) { const { planCache } = await get("planCache"); if (Array.isArray(planCache)) plan = planCache; }
    try { const m = await netGet(VER_URL + "?t=" + now, 8e3); if (m && m.minVer) await put({ verMin: String(m.minVer).slice(0, 20) }); } catch (e) {}
    await checkVer(now);
    if (!plan) { await put({ closeSt: { ...st, why: "계획을 못 받음 · 조금 뒤", next: now + CLOSE.wait } }); return; }
    st.planDay = day; st.cfg = closeCfg(plan);
    if (!st.cfg) { st.off = 1; st.why = st.msg = "계획에 마감 수집 없음 (꺼짐)"; await put({ closeSt: st }); return; }
    r = closeDue(now, st, st.cfg, o);
    if (!r.go) { await put({ closeSt: { ...st, why: r.why } }); return; }
  }
  let d;
  try { d = await readStatus(); } catch (e) { return; } // 인터넷 끊김: 다음에
  const why = periodBlocked(d, now, st.reqId ? "s" + st.reqId : "");
  if (why) { await put({ closeSt: { ...st, why, msg: why + " · 조금 뒤 다시", next: now + CLOSE.wait } }); return; }
  const req = closeBundle(now, st.cfg, "pc-close");
  if (!(await postOk("salesPush", req))) { await put({ closeSt: { ...st, why: "요청을 시트에 못 적음", msg: "요청을 시트에 못 적음 (인터넷 확인)", next: now + CLOSE.wait } }); return; }
  await put({ closeSt: { ...st, at: now, reqId: req.id, reqAt: now, doneAt: 0, n: (+st.n || 0) + 1, why: r.why, msg: `스스로 받는 중: ${r.why}` } });
  await log(`마감 수집 · 오늘 Gross·메뉴·Set → 스스로 요청`, { quiet: true });
  fast(); setTimeout(() => tick("close"), 500); // 다음 확인이 창을 열게 (폰 버튼과 같은 길)
}

// ---- 상시 수집 (1.8.0): 크롬이 켜져 있는 동안 PC가 스스로 ----
//  30분마다 시트를 한 번 읽어, 어제까지의 실제 매출·메뉴 판매가 비었거나 계획(gw-plan.json)에 아직 안 한 일이 있으면 스스로 요청(salesPush)을 적음
//  → 그 뒤는 폰 버튼과 같은 길(창 하나 열어 GW·MIS에서 받아 오고 닫음). 다 받아 뒀으면 3시간 쉼. 하루 4번까지만 스스로 요청(MIS가 막혔을 때 계속 두드리지 않게)
//  요청하지 않는 때(발주 시간대 12:30~14:45, 발주 전송 중, 밤, 다른 요청이 도는 중, 시트 비정상)는 auto.js에. 끄기: 확장 설정의 [상시 수집]
const AUTO = { every: 30 * 60e3, idle: 3 * 3600e3, retry: 5 * 60e3, max: 4 };
const PLAN_URL = "https://mfgkorea.github.io/label-list/gw-plan.json";
async function autoCheck(now, L) {
  const { auto, autoSt = {} } = await get(["auto", "autoSt"]);
  if (auto === false || now < (autoSt.next || 0)) return;
  // #26: 날이 바뀌어도 요청 칸(reqId·reqAt)·글은 남기고 하루 횟수(n)만 0으로 — 밤에 낸 요청이 자정을 넘겨 끝나도 tickOnce가 "s"+reqId로 이 상태를 찾아 "스스로 받음"으로 고칠 수 있게
  const day = ymd(new Date(now)), st = autoSt.day === day ? { ...autoSt } : { ...autoSt, day, n: 0 };
  st.at = now; st.next = now + (L.autoEvery || AUTO.every);
  if (!L.autoAnyTime) { // 쉬는 시간대면 시트를 읽지도 않고 그 시간이 끝날 때 다시 봄 (밤새 30분마다 시트 전체를 받지 않게)
    const dt = new Date(now), hm = dt.getHours() * 60 + dt.getMinutes(), at = (h, m, plus) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + (plus || 0), h, m, 0).getTime();
    const rest = hm >= 12 * 60 + 30 && hm <= 14 * 60 + 45 ? ["쉼: 발주 시간대(12:30~14:45)", at(14, 46)] : hm < 6 * 60 ? ["쉼: 밤", at(6, 0)] : hm > 23 * 60 + 30 ? ["쉼: 밤", at(6, 0, 1)] : null;
    if (rest) { st.msg = rest[0]; st.next = rest[1]; await put({ autoSt: st }); return; }
  }
  await put({ autoSt: st }); // 먼저 적어 둠: 시트를 읽는 동안 다음 확인이 겹쳐도 한 번만
  let d, plan = [];
  try { const v = await netGet(API + "?api=1&t=" + now, 45e3); if (!v || !v.ok || !v.data) throw new Error("x"); d = v.data; }
  catch (e) { st.msg = "시트를 못 읽음 (인터넷 확인)"; st.next = now + AUTO.retry; await put({ autoSt: st }); await diagSet("sheet", "시트를 못 읽음"); return; }
  if (DIAG.code === "sheet") await diagSet("", ""); // 다시 읽히면 지난 진단 줄을 지움
  { // 시트에 급한 HR 요청(hrPush)이 적혀 있으면 바로 한 번 (감시가 30분을 기다리지 않게)
    const ask = d.hrPush || {}, hs = (await get("hrSt")).hrSt || {};
    if (ask.id && (ask.at || 0) > (hs.reqId || 0) && now - (ask.at || 0) < 20 * 60e3) { await put({ hrSt: { ...hs, reqId: ask.id } }); hrStart("요청", now); }
  }
  try { const p = await netGet(PLAN_URL + "?t=" + now, 8e3); if (Array.isArray(p)) { plan = p; await put({ planCache: p }); } } catch (e) {}
  try { const m = await netGet(VER_URL + "?t=" + now, 8e3); if (m && m.minVer) await put({ verMin: String(m.minVer).slice(0, 20) }); } catch (e) {} // 필요한 최소 확장 버전
  await checkVer(now); // 확장이 낮으면 gwDiag에 "새 zip 덮어쓰기" 한 줄 // 계획을 못 받으면 매출·메뉴만 (1.11.0: 마지막으로 받은 계획은 planCache에 두어 당일 되풀이 수집이 씀)
  const r = autoPlan(d, now, plan, { pc: true, forceTime: !!L.autoAnyTime });
  let go = false;
  if (r.act === "request") {
    if (st.n >= (L.autoMax || AUTO.max)) { st.msg = `오늘 ${st.n}번 요청했지만 다 못 받음 · 내일 다시`; st.next = now + AUTO.idle; }
    else {
      const req = r.make(now);
      if (await postOk("salesPush", req)) { st.n++; st.reqId = req.id; st.reqAt = now; st.msg = `스스로 받는 중: ${r.label}`; go = true; await log(`상시 수집 · ${r.label} → 스스로 요청`, { quiet: true }); }
      else { st.msg = "요청을 시트에 못 적음"; st.next = now + AUTO.retry; }
    }
  } else if (r.act === "none") { st.msg = r.why === "최신" ? "다 받아 둠" : r.why; st.okAt = now; st.next = now + (L.autoIdle || AUTO.idle); }
  else st.msg = "쉼: " + r.why;
  await put({ autoSt: st });
  if (go) { fast(); setTimeout(() => tick("auto"), 500); }
}

chrome.runtime.onStartup.addListener(async () => {
  await lock(() => chrome.storage.local.remove(["job", "hrTab"])); await put({ owned: [] });
  { const { hrSt = {} } = await get("hrSt"); if (hrSt.run) await put({ hrSt: { ...hrSt, run: null } }); } // 새로 켜졌으면 HR 덤프는 다음 차례에
  { const { autoSt = {} } = await get("autoSt"); await put({ autoSt: { ...autoSt, next: Date.now() + 60e3 } }); } // 크롬이 막 켜졌으면 1분 뒤에 첫 확인
  await sweep("크롬 시작", true); setTimeout(() => sweep("크롬 시작 (되살아난 창)", true), 4000); setTimeout(() => sweep("크롬 시작 (되살아난 창)", true), 12000);
  tick("start"); hrTick(Date.now()); periodicTick(Date.now()); checkVer(Date.now()); await snapTick(Date.now());
});
chrome.runtime.onInstalled.addListener(async () => { await chrome.storage.local.remove(["job", "tabId", "openedAt", "manual", "warmAt", "kicked", "hrTab"]); { const { autoSt = {} } = await get("autoSt"); await put({ autoSt: { ...autoSt, next: Date.now() + 30e3 } }); } { const { hrSt = {} } = await get("hrSt"); if (hrSt.run) await put({ hrSt: { ...hrSt, run: null, next: Date.now() + 30e3 } }); } await sweep("확장 설치·업데이트"); tick("start"); hrTick(Date.now()); periodicTick(Date.now()); checkVer(Date.now()); await snapTick(Date.now()); });
chrome.alarms.create("watch", { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener(() => { tick("alarm"); fast(); hrTick(Date.now()); periodicTick(Date.now()); snapTick(Date.now()); });
// 1.18.0 마감 수집은 tickOnce가 할 일이 없을 때 부름(알람이 30초마다 tick을 부르므로 따로 알람을 두지 않음 → 창 열기와 겹치지 않음)
let fastOn = false;
function fast() { // 매장 시간이거나 작업 중이면 3초마다 (배경이 잠들면 30초 알람이 다시 깨움)
  if (fastOn) return; fastOn = true;
  const step = async () => { const { job } = await get("job"); if (!busyHours() && !job) { fastOn = false; return; } await tick("fast"); setTimeout(step, job && !job.warm ? 1e3 : 3e3); }; // 1.19.0: 작업 창이 도는 동안은 1초마다 (단계가 넘어가는 것·결과를 바로 봄). 미리 연 창이 전송을 기다리는 동안은 3초 (시트를 덜 부름)
  setTimeout(step, 3e3);
}
fast();

const AGENT_URL = () => "https://mfgkorea.github.io/label-list/mis-agent.js?quiet=1&t=" + Date.now();
const inject = (tabId, frameId, url) => chrome.scripting.executeScript({
  target: { tabId, frameIds: [frameId || 0] }, world: "MAIN",
  func: (u) => { const s = document.createElement("script"); s.charset = "utf-8"; s.src = u; (document.body || document.documentElement).appendChild(s); },
  args: [url],
});
// 자동 대기를 켠 뒤: GW 탭과 딸린 탭(공지 등)은 이제 필요 없음 → 닫음 (1.7.0은 MIS 새 탭이 생기고 5초 뒤에 닫아, 늦게 뜨는 MIS를 놓칠 수 있었음)
async function settle(misId, stage) {
  let drop = [];
  await mutJob((j) => { if (j.kind === "manual") return false; drop = [...j.tabs.filter((x) => x !== misId), ...j.extra]; j.tabs = [misId]; j.extra = []; j.misTab = misId; j.gwTab = null; j.stage = stage; j.stageAt = Date.now(); });
  for (const id of drop) await chrome.tabs.remove(id).catch(() => {});
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  (async () => {
    const tid = sender.tab ? sender.tab.id : null;
    if (m.q === "hrManaged") { // HR 탭: 이 확장이 연 탭에서만 움직이게 (사람이 연 탭은 그대로)
      const { hrSt = {} } = await get("hrSt"), run = hrSt.run;
      return reply({ managed: !!run && tid != null && tid === run.tab, ver: VER });
    }
    if (m.q === "hrSay") { const { hrSt = {} } = await get("hrSt"); if (hrSt.run) await put({ hrSt: { ...hrSt, msg: "HR · " + String(m.msg || "").slice(0, 80) } }); return reply({}); }
    if (m.q === "hrData") { await hrEnd({ data: m.data || {} }); try { reply({}); } catch (e) {} return; }
    if (m.q === "hrFail") { await hrEnd({ error: String(m.error || "error").slice(0, 40), detail: String(m.detail || "") }); try { reply({}); } catch (e) {} return; }
    if (m.q === "hrNow") { // 팝업 [HR 지금] — 시간대와 상관없이 한 번
      const { hrSt = {}, job } = await get(["hrSt", "job"]);
      if (job) return reply({ busy: true });
      if (!hrSt.run) { await put({ hrSt: { ...hrSt, next: 0 } }); await hrStart("직접", Date.now()); }
      return reply({});
    }
    if (m.q === "managed") {
      await q.catch(() => {}); // 새 탭 넘겨받기가 끝난 뒤에 대답 (예전엔 넘겨받기 전에 물으면 "아님"으로 듣고 조용히 끝남)
      let { on, job } = await get(["on", "job"]);
      if (on && job && tid != null && !(job.tabs || []).includes(tid)) { // 늦게라도: 이 탭을 연 탭이 작업 탭이면 지금 넘겨받고, MIS 주소면 MIS 탭으로
        if (sender.tab.openerTabId != null) await adopt(tid, sender.tab.openerTabId, sender.tab.url);
        if ((sender.frameId || 0) === 0) await seeUrl(tid, sender.tab.url);
        ({ job } = await get("job"));
      }
      return reply({ managed: !!on && !!job && tid != null && (job.tabs || []).includes(tid), job: job ? (job.kind === "manual" ? "order" : job.kind) : "order" });
    }
    // 1.17.11: MIS 첫 화면까지 왔으면 GW 로그인이 된 것 → 로그인 횟수를 지움 (발주는 아래 started에서 원래 지웠고, 매출만 빠져 있어 성공한 로그인이 30분 2번 제한에 쌓였음)
    if (m.q === "startSales") { await put({ tries: [] }); await inject(tid, sender.frameId, "https://mfgkorea.github.io/label-list/mis-sales.js?quiet=1&t=" + Date.now()).then(async () => { await settle(tid, "run"); await log("MIS 첫 화면 · 매출 가져오기 시작"); }, (e) => onSay("매출 가져오기 못 켬: " + e.message, sender)); return reply({}); }
    if (m.q === "log") { await onSay(String(m.msg || ""), sender); return reply({}); }
    if (m.q === "started") { await put({ tries: [] }); await inject(tid, sender.frameId, AGENT_URL()).then(async () => { await settle(tid, "start"); await log("주문등록 화면 · 입력 시작"); }, (e) => onSay("자동입력 못 켬: " + e.message, sender)); return reply({}); }
    if (m.q === "toGw") { // MIS 로그인 화면(로그인 풀림) → 그 탭을 GW로. 직접 연 MIS 탭이 이러면 더 할 게 없음 → 바로 알림
      const { job } = await get("job");
      if (job && job.kind !== "manual" && tid === job.misTab && (job.n || {}).direct) { tick("fail:MIS 새 탭이 안 생겨 MIS 주소를 직접 열었지만 MIS 로그인 화면이 나옴 (크롬에서 gw 사이트 팝업 허용 확인)"); return reply({}); }
      if (job && job.kind !== "manual" && (job.n || {}).toGw >= 1) { tick("fail:GW를 거쳐도 MIS가 로그인 화면으로 나옴 (2번째)"); return reply({}); }
      await mutJob((j) => { j.n.toGw = (j.n.toGw || 0) + 1; if (tid === j.misTab) { j.gwTab = tid; j.misTab = null; } j.stage = "gw"; j.stageAt = Date.now(); j.loginAt = 0; });
      if (sender.tab) chrome.tabs.update(sender.tab.id, { url: GW_URL });
      return reply({});
    }
    if (m.q === "ensure") { tick("save"); return reply({}); }
    if (m.q === "show") { // [자동 창 보기]: 작업 창이 있으면 앞으로, 없으면 사람이 보는 창으로 열기(자동으로 안 닫힘)
      const { job } = await get("job");
      const id = job && job.tabs && job.tabs[job.tabs.length - 1], tab = id != null ? await chrome.tabs.get(id).catch(() => null) : null;
      if (tab) { await chrome.tabs.update(tab.id, { active: true }); await chrome.windows.update(tab.windowId, { state: "normal", focused: true }); }
      else await openJob("manual", "manual", "직접 열기 (자동 창 보기)");
      return reply({});
    }
    reply({});
  })();
  return true;
});
