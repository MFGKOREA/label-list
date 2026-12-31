// 배경 (2.0.0 — 12/31 KM "최고의 확장프로그램으로")
//  하는 일: 폰의 [GW 전송]·자료 요청을 보면 창 하나를 열어 GW 로그인 → 경영정보 → MIS → 스크립트(mis-agent.js · mis-sales.js)를 넣고, 끝나면 창을 닫음. 평소엔 창 없음
//  지키는 것 (시험: order-src/test/gw/ext-*.mjs)
//   ① 발주가 먼저: 어떤 수집·HR 읽기가 돌고 있어도 발주가 오면 비키고 바로 시작. 비킨 수집은 발주 뒤에 이어서. [MIS 직접 열어 보기] 창이 있어도 감시는 계속
//   ② 넣기를 시작한 전송은 스스로 다시 넣지 않음. 창이 닫히거나 크롬이 꺼졌다 켜지면 '어디까지 들어갔는지 모름'으로 바로 적음. 시작 전이면 한 번은 스스로 다시 엶
//   ③ 못 읽은 것과 요청이 없는 것을 나눔 (net.js). 시트에는 '아직 그 전송이고 그 상태일 때만' 적음. 못 적은 글은 들고 있다가 다시 적음
//   ④ 배경은 아무 때나 죽을 수 있음(크롬 규칙) → 하던 일은 저장소(job)에 있고, 3초 알람이 다시 깨워 이어 감
//   ⑤ GW 로그인은 30분에 2번까지 그대로. 그중 하나는 발주 몫 (order-src/gw/core/75_ext.js extLogin)
//   ⑥ 스크립트는 지문이 맞을 때만 넣음 (rel.js). 비밀번호는 잠가서 둠 (vault.js)
//   ⑦ 사람이 띄운 GW·MIS 창은 닫지 않음. 시간·한도는 gw-plan.json 의 cfg.limits 로 바꿀 수 있음(다시 깔지 않음) — 이상한 값이면 안에 든 기본값
//  예전 판의 까닭들(1.7.0~1.19.2)은 git 기록과 docs/gw-transfer.md 에
importScripts("common.js", "gwc.js", "build.js", "net.js", "vault.js", "rel.js", "auto.js", "periodic.js", "diag.js", "hrsend-core.js", "hrsend-steps.js", "hrsend-bg.js");
const VER = chrome.runtime.getManifest().version;
try { chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" }).catch(() => {}); } catch (e) {} // 저장소(아이디·표·잠근 비밀번호)는 배경과 확장 창만 읽음. GW·MIS·HR 화면에 들어간 스크립트는 못 읽음
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const busyHours = (b = [480, 1320], d = new Date()) => { const m = d.getHours() * 60 + d.getMinutes(); return m >= b[0] && m < b[1]; }; // 자주 물어볼 시간 (08~22시)
const GWMIS = /^https:\/\/(gw|mis)\.madforgarlic\.com/;
const isMis = (u) => /^https:\/\/mis\.madforgarlic\.com/.test(u || "");
const isGw = (u) => /^https:\/\/gw\.madforgarlic\.com/.test(u || "");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const within = (p, ms, fallback) => Promise.race([p, sleep(ms).then(() => fallback)]);
const rnd = () => Math.random().toString(36).slice(2, 8);
// 전체: 로그인~주문등록까지 6분, 입력 시작 뒤엔 12분 (마지막 안전망)
// 단계: gw = GW 창 열림~경영정보 누름(로그인하면 다시 셈), open = 누른 뒤 MIS 탭이 생길 때까지(한 번에), mis = MIS 탭~주문등록 화면, start = 자동 대기 켜짐~전송 받음, run = 넣거나 읽는 중
const LIMIT = { order: 6 * 60e3, orderRun: 12 * 60e3, sales: 12 * 60e3, gw: 75e3, open: 14e3, mis: 100e3, start: 60e3 };
const IN = /^(start|run)$/; // 이 단계부터는 스크립트가 들어가 있어 이미 넣기 시작했을 수 있음
const REOPEN_MS = 60e3; // 자동 창이 연 지 이 시간 안에(시작 전) 닫히면 한 번만 스스로 다시 엶
const RESUME_MAX = 4; // 한 수집 요청이 발주에 비키거나 크롬이 꺼져 처음부터 다시 하는 것은 이만큼까지
// 지금 쓰는 시간·한도 = 안에 든 기본값 ← 계획표(cfg.limits) ← 시험용(limits)
async function limitsNow() { const { limits = {}, planCfg = {} } = await get(["limits", "planCfg"]); return { ...GWC.extLimits({ ...LIMIT, poll: 3e3, wait: 20, orderAge: 30 * 60e3, hrAt: 10, hrGap: 50 * 60e3, hrDay: 18, perDay: 20 }, planCfg.limits).v, ...limits, cfg: planCfg }; }
// 받은 계획표를 나눠 둠: 할 일(planCache) · 설정(planCfg). 배열이 아닌 새 모양도 받음
async function takePlan(j) { const x = GWC.extPlan(j); if (!x.ok) return null; await put({ planCache: x.list, planCfg: x.cfg }); return x.list; }

// ---- 스스로 진단 (1.17.0) ----
//  원인 고르기·복구 한 줄은 diag.js 와 공통 원인 표(GWC)가 정하고, 여기서는 시트 gwDiag 에 적고 지우는 일만 함 (사람 이름·숫자 없음)
const VER_URL = "https://mfgkorea.github.io/label-list/gw-ver.json"; // 필요한 최소 확장 버전(minVer)
const DIAG = { code: "", msg: "", at: 0 };
async function diagSet(code, why) {
  const now = Date.now(), c = code || "", msg = c ? gwDiagText(c, why) || `${String(why || "").slice(0, 120)} · ${GWC.advice(c, {})}` : "";
  if (DIAG.code === c && DIAG.msg === msg) { DIAG.at = now; return; }
  DIAG.code = c; DIAG.msg = msg; DIAG.at = now;
  await postOk("gwDiag", { at: now, code: c, diagMsg: msg, fixedBy: c ? GW_RECOVER[c] || GWC.advice(c, {}) : "", why: String(why || "").trim().slice(0, 120), ver: VER });
  if (c) await log(`스스로 진단: ${msg}`, { quiet: true });
}
// 확장 버전이 필요한 버전보다 낮으면(높으면 Pages의 새 종류를 모른 채 도는 상태) 진단 한 줄을 남긴다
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
const sign = async (o) => { const { auto } = await get("auto"); return { at: Date.now(), mode: "ondemand", ver: VER, bld: BUILD.h, xid: chrome.runtime.id, auto: auto === false ? 0 : 1, ...(DIAG.code ? { diag: DIAG.code, diagMsg: DIAG.msg } : {}), ...o }; };
// 지금 단계를 폰에 보이게 (misAgent). 단계가 몇 초에 여러 번 넘어가므로 2.5초에 한 번만 보냄: 전송을 맡는 쓰기와 줄을 다투지 않게
let beatAt = 0, beatT = null;
const beat = () => {
  if (beatT) return;
  const go = async () => { beatT = null; const { job } = await get("job"); if (!job) return; beatAt = Date.now(); post("misAgent", await sign({ job: job.kind, step: job.step + (job.wait ? " · " + job.wait : ""), stepAt: Date.now(), stage: job.stage || "" })); };
  const left = 2500 - (Date.now() - beatAt); if (left <= 0) go(); else beatT = setTimeout(go, left);
};
// 기록. o.quiet: 확장 기록에만(폰에 보이는 단계 글은 그대로) · o.set(job): 같은 순간에 job에 같이 적을 것 (true를 돌려주면 이것도 조용히)
async function log(msg, o = {}) {
  let j = false;
  await lock(async () => {
    const { logs = [], job } = await get(["logs", "job"]);
    logs.unshift(`${new Date().toLocaleString("ko-KR")} ${msg}`);
    const w = { logs: logs.slice(0, 80) };
    if (job) { job.n = job.n || {}; job.extra = job.extra || []; const hush = (o.set && o.set(job) === true) || o.quiet; if (!hush) { job.step = msg; job.wait = ""; j = true; } w.job = job; }
    await put(w);
  });
  if (j) beat();
}
async function noteWait(txt) { let j = false; await mutJob((job) => { if (job.wait === txt) return false; job.wait = txt; j = true; }); if (j) beat(); } // 지금 무엇을 기다리는지 (바뀔 때만)

// ---- 꼭 남겨야 하는 글 (멈춤 · 되돌리기) ----
//  보내기 전에 먼저 적어 둠(owed): 보내다 배경이 죽거나 시트에 못 닿아도 나중에 다시 보냄 (30분까지). 그새 새 요청이 왔거나 끝났으면 조건(if)이 막아 줌
//  hold: 서버가 '아직 넣는 중일 수 있다'며 안 받아 준 때도 20초마다 몇 번 더 (창이 닫힌 것은 확장이 직접 봤으므로)
const owedSet = (fn) => lock(async () => { const { owed = [] } = await get("owed"); await put({ owed: fn(owed).slice(-6) }); });
const owedDone = (x, r, now) => owedSet((all) => all.flatMap((y) => (y.k !== x.k ? [y] : r === "ok" || (r === "skip" && (!y.hold || y.n >= 4)) || now - y.at > 30 * 60e3 ? [] : [{ ...y, n: y.n + 1, next: now + (r ? 20e3 : 5e3) }])));
async function tell(key, patch, iff, o = {}) {
  const now = Date.now(), x = { k: rnd() + now, key, patch, iff, hold: o.hold ? 1 : 0, at: now, next: now + 40e3, n: 0 };
  await owedSet((all) => [...all.filter((y) => !(y.key === key && (y.iff || {}).id === (iff || {}).id)), x]);
  const r = await postMerge(key, patch, iff);
  await owedDone(x, r, Date.now());
  if (r === "ok") NET.d = null; // 상태가 바뀌었으니 다시 읽음
  return r;
}
async function payOwed(now) {
  if (NET.fail) return; // 시트에 못 닿는 동안은 창 살피기를 늦추지 않음
  const { owed = [] } = await get("owed");
  for (const x of owed) if (now >= x.next) { const r = await postMerge(x.key, x.patch, x.iff); await owedDone(x, r, Date.now()); if (r === "ok") { NET.d = null; await log("못 적었던 결과를 시트에 다시 적음", { quiet: true }); } }
}

// ---- 창 관리: 이 확장이 연 탭(job.tabs)과 거기서 딸려 열린 탭(job.extra)만 다룸. 사람이 띄운 창은 안 건드림 ----
async function sweep(reason) { // 이 확장이 열었다고 적어 둔 탭(owned) 가운데 지금 안 쓰는 것만 닫음
  const keepOf = (s) => new Set([...(s.job ? [...(s.job.tabs || []), ...(s.job.extra || [])] : []), ...(s.man ? s.man.tabs || [] : []), ...(s.hrTab != null ? [s.hrTab] : [])]);
  const s = await get(["owned", "job", "man", "hrTab"]), keep = keepOf(s), tabs = await chrome.tabs.query({}).catch(() => []), kill = tabs.filter((t) => (s.owned || []).includes(t.id) && !keep.has(t.id) && !keep.has(t.openerTabId));
  for (const t of kill) await chrome.tabs.remove(t.id).catch(() => {});
  await lock(async () => { const s2 = await get(["owned", "job", "man", "hrTab"]), k = keepOf(s2); await put({ owned: (s2.owned || []).filter((id) => k.has(id)) }); });
  if (kill.length && reason) await log(`${reason} · 남은 자동 창 ${kill.length}개 닫음`, { quiet: true });
}
const own = (tabId) => lock(async () => { const { owned = [] } = await get("owned"); if (!owned.includes(tabId)) await put({ owned: [...owned, tabId].slice(-20) }); });
const WIN_BOX = { width: 520, height: 720, left: 0, top: 0 }; // 화면 크기를 모를 때만
async function winBox() { // 자동 창 = 주 화면 작업 영역(작업 표시줄 뺀)의 왼쪽 절반 (12/5 KM)
  try { const ds = await chrome.system.display.getInfo(), d = ds.find((x) => x.isPrimary) || ds[0], a = d && d.workArea;
    if (a && a.width >= 800 && a.height >= 400) return { width: Math.floor(a.width / 2), height: a.height, left: a.left, top: a.top }; } catch (e) {}
  return WIN_BOX;
}
async function tidy(tabId) { // 자동 탭은 제 창에서 맨 위로: 최소화되거나 다른 창 아래에 깔리면 크롬이 느리게 돌려 멈춤 (11/12)
  const tab = await chrome.tabs.get(tabId).catch(() => null); if (!tab) return;
  chrome.tabs.update(tabId, { autoDiscardable: false }).catch(() => {});
  const w = await chrome.windows.get(tab.windowId, { populate: true }).catch(() => null);
  if (w && w.tabs.length === 1) { await chrome.windows.update(w.id, { state: "normal", focused: true, ...(await winBox()) }).catch(() => {}); }
  else await chrome.windows.create({ tabId, state: "normal", focused: true, ...(await winBox()) }).catch(() => {});
}
// 창을 열기 **전에** 할 일을 먼저 적음: 그 사이에 배경이 죽어도 다시 깨어나 이어 감 (예전엔 '해 봄'만 적히고 창은 안 열려 전송이 묻힐 수 있었음)
async function openJob(kind, id, msg, o = {}) {
  await sweep();
  const now = Date.now(), before = (await chrome.tabs.query({}).catch(() => [])).map((t) => t.id); // 이때 이미 있던 탭은 사람 것 → 나중에도 안 건드림
  await lock(async () => { const { tried = {}, opens = {} } = await get(["tried", "opens"]), ten = (x) => Object.fromEntries(Object.entries(x).sort((a, b) => (+a[1].t || +a[1]) - (+b[1].t || +b[1])).slice(-10));
    await put({ tried: ten({ ...tried, [id]: now }), opens: ten({ ...opens, [id]: { ...(opens[id] || {}), t: now, n: ((opens[id] || {}).n || 0) + 1 } }), job: { kind, id, openedAt: now, opening: now, tabs: [], extra: [], before, gwTab: null, misTab: null, stage: "gw", stageAt: now, n: {}, step: msg, wait: "", ...(o.job || {}) } }); });
  relPre(kind === "sales" ? "mis-sales.js" : "mis-agent.js"); // 창이 열리는 동안 스크립트를 미리 받아 확인해 둠
  let win; try { win = await chrome.windows.create({ url: GW_URL, state: "normal", focused: true, ...(await winBox()) }); } catch (e) { await lock(() => chrome.storage.local.remove("job")); throw e; }
  await seatJob(win.tabs[0].id);
  await log(msg);
  if (o.claim) preClaim(o.claim); // 창이 열리는 동안 전송을 미리 맡음 (새 mis-agent.js 만)
  fast();
}
async function seatJob(tabId) { // 방금 연 창을 작업에 앉힘
  chrome.tabs.update(tabId, { autoDiscardable: false }).catch(() => {});
  await mutJob((j) => { delete j.opening; if (!j.tabs.includes(tabId)) j.tabs.push(tabId); if (j.gwTab == null) j.gwTab = tabId; });
  await own(tabId);
}
const jobReady = async () => { let { job } = await get("job"); for (let k = 0; k < 25 && job && job.opening && Date.now() - job.opening < 5e3; k++) { await sleep(60); ({ job } = await get("job")); } return job || null; }; // 창을 여는 중이면 앉을 때까지 잠깐
async function endJob(reason) {
  let job = null;
  await lock(async () => { ({ job } = await get("job")); await chrome.storage.local.remove("job"); });
  if (job) for (const id of [...(job.tabs || []), ...(job.extra || [])]) await chrome.tabs.remove(id).catch(() => {});
  await sweep();
  await log(reason);
  const tm = job && job.tm ? { ...stageTm(job), kind: job.kind, id: job.id, warm: job.warmUsed ? 1 : 0, why: String(reason || "").slice(0, 40), ...(job.scr ? { scr: job.scr } : {}) } : undefined;
  post("misAgent", await sign(tm ? { tm } : {}));
}
// 단계마다 걸린 시각(창 연 뒤 몇 초: gw·open·mis·start·run·end) → 어디가 느린지 봄
const stageTm = (job) => ({ ...(job.tm || {}), end: Math.round((Date.now() - job.openedAt) / 100) / 10 });
// 미리 준비 창(1.19.0): 미리 연 MIS 주문등록 창의 자동 대기(mis-agent.js)를 바로 깨움 (스스로는 20초마다만 확인)
async function kick(tabId) {
  if (tabId == null) return false;
  return within(chrome.scripting.executeScript({ target: { tabId, allFrames: true }, world: "MAIN", func: () => { if (typeof window.__misKick === "function") { window.__misKick(); return 1; } return 0; } })
    .then((x) => (x || []).some((f) => f && f.result === 1), () => false), 2500, false);
}
async function warmTick(now, d) {
  let { warmSt = {}, tries = [], planCache } = await get(["warmSt", "tries", "planCache"]);
  const due = () => warmDue(now, d.misWarm, warmSt, d, { tries: (tries || []).filter((x) => now - (+x.t || +x || 0) < 30 * 60e3).length, plan: Array.isArray(planCache) ? planCache : [] });
  let r = due();
  if (!r.go && r.why !== "계획에서 꺼짐") return false;
  if (!(now - (warmSt.planAt || 0) < 60 * 60e3)) { // 계획(끄기·시간)은 열기 전에 한 시간에 한 번 새로 봄: 상시 수집이 꺼져 있어도 gw-plan.json의 off:1이 한 시간 안에 닿게
    warmSt = { ...warmSt, planAt: now };
    try { const p = await takePlan(await netGet(PLAN_URL + "?t=" + now, 8e3)); if (p) planCache = p; } catch (e) {}
    r = due();
    if (!r.go) { await put({ warmSt: { ...warmSt, msg: "미리 열지 않음: " + r.why } }); return false; }
  }
  if (!r.go) return false;
  const w = d.misWarm;
  await put({ warmSt: { ...warmSt, usedAt: w.at, at: now, msg: "발주 입력 중 → MIS 주문등록 미리 엶" } });
  try { await openJob("order", "w" + w.at, "발주 입력 중 → MIS 주문등록 미리 열기", { job: { warm: { at: w.at, last: w.at, ttl: r.ttl } } }); }
  catch (e) { await put({ warmSt: { ...warmSt, usedAt: w.at, at: now, failAt: now, msg: "미리 열기 못 함: 창을 못 엶" } }); }
  return true;
}
// 전송을 미리 맡음: 창이 열리는 몇 초와 '맡기' 몇 초를 겹침. 맡은 이름(by)을 페이지에 넘겨 mis-agent.js 가 이어서 넣음 → 그 약속(__gwClaim)을 아는 스크립트일 때만
async function preClaim(p) {
  try {
    const x = PRE["mis-agent.js"] && (await PRE["mis-agent.js"].p); if (!x || !/__gwClaim/.test(x.text) || !(NET.build >= "2026-12-11")) return;
    // 이름을 먼저 적어 둠: 시트 답이 늦으면(6초쯤) 답보다 화면이 먼저 떠서, 화면이 제 이름으로 또 맡으려다 서로 미루고 아무것도 안 넣었음(1/1). 같은 이름이면 누가 먼저 닿든 같은 한 사람
    const by = "x" + rnd(), startAt = Date.now(), note = (c) => mutJob((j) => { if (j.id !== "o" + p.id || (!c && (j.claim || {}).by !== by)) return false; j.claim = c; }); await note({ id: p.id, by, startAt });
    const r = await netPost({ action: "claim", key: "misPush", id: p.id, date: p.date, by, startAt }); if (r.ok && !r.won) await note(null);
  } catch (e) {}
}
const SAY = { order: (sec, why) => `PC 자동입력이 ${sec}초 만에 멈춤 · 멈춘 곳: ${why} → MIS에 직접 넣어 주세요`, sales: (sec, why) => `PC가 ${sec}초 만에 멈춤 · 멈춘 곳: ${why}` };
// 안 되면 바로 폰에 알림: 요청을 '멈춤'으로 적고 창 닫음. 그새 입력이 시작됐으면 그대로 둠
async function fail(job, why) {
  const now = Date.now(), sec = Math.round((now - job.openedAt) / 1000), k = GWC.code(why), c = gwDiagCause(why) || (GWC.DOWN.test(k) ? k : "");
  if (c) diagSet(c, why); // 막힌 원인을 골라 복구 한 줄을 gwDiag에 남김 (멈춤 글을 늦추지 않게 기다리지 않음)
  const id = +String(job.id).slice(1), st = await readStatus().catch(() => null), v = { status: "error", doneAt: now, code: k, ext: 1, tm: stageTm(job) };
  if (job.kind === "order" && !job.warm) {
    const p = (st || {}).misPush || {}, mine = !!job.claim && p.by === job.claim.by && !IN.test(job.stage); // 미리 맡기만 하고 아직 안 넣음
    if (st && "o" + p.id === job.id && p.status === "running" && !mine) return; // 입력 중 → 건드리지 않음
    if (!st || ("o" + p.id === job.id && (p.status === "pending" || mine))) await tell("misPush", { ...v, text: SAY.order(sec, why), ...(mine ? { by: p.by } : {}) }, mine ? { id, by: p.by, status: "running" } : { id, status: "pending" });
  } else if (job.kind === "sales") {
    const sp = (st || {}).salesPush || {};
    if (!st || ("s" + sp.id === job.id && /pending|running/.test(sp.status))) await tell("salesPush", { ...v, text: SAY.sales(sec, why), cur: null, prog: null }, st ? { id, status: sp.status } : { id, status: job.stage === "run" ? "running" : "pending" });
    await selfMade(job.id, { ...sp, status: "error" }, now);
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
// 스크립트를 넣은 화면이 그대로인지: mark = 넣을 때 적은 표시(화면이 새로 뜨면 사라짐) · prog = 이 창이 지금 넣는 중 · sales = 이 창이 지금 읽는 중 · null = 대답 없음
const peek = (tabId) => within(chrome.scripting.executeScript({ target: { tabId }, world: "MAIN", func: () => ({ mark: window.__gwMark || "", prog: typeof window.__misProg === "function", agent: !!window.__misAgent, sales: !!window.__misSalesBusy }) }).then((x) => (x[0] && x[0].result) || null, () => null), 2500, null);
const runFile = (tabId, file, allFrames) => chrome.scripting.executeScript({ target: allFrames ? { tabId, allFrames: true } : { tabId }, files: [file] }).catch(() => {});

// ---- 새 탭 넘겨받기 ----
// 작업 탭(또는 딸린 탭)이 연 새 탭 → 일단 딸린 탭(extra)으로 기억하고 제 창으로. 주소가 MIS면(지금 또는 나중에) MIS 탭으로 올림
async function adopt(newId, fromId, url) {
  if (fromId == null || newId == null) return;
  await jobReady();
  let added = false;
  await lock(async () => { const { man } = await get("man"); if (man && man.tabs.includes(fromId) && !man.tabs.includes(newId)) await put({ man: { ...man, tabs: [...man.tabs, newId] } }); }); // 사람이 보는 창에서 열린 탭
  await mutJob(async (job) => {
    if (!(job.tabs.includes(fromId) || job.extra.includes(fromId)) || job.tabs.includes(newId) || job.extra.includes(newId)) return false;
    if (!(await chrome.tabs.get(newId).catch(() => null))) return false;
    job.extra.push(newId); added = true;
  });
  if (!added) return;
  await own(newId);
  await tidy(newId);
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
chrome.tabs.onRemoved.addListener(async (id) => { // 창이 닫힌 것을 바로 앎
  const { job, man } = await get(["job", "man"]); if (job && [...(job.tabs || []), ...(job.extra || [])].includes(id)) tick("tab");
  if (man && man.tabs.includes(id)) await lock(async () => { const { man: m } = await get("man"); if (!m) return; m.tabs = m.tabs.filter((x) => x !== id); if (m.tabs.length) await put({ man: m }); else await chrome.storage.local.remove("man"); });
});
// 자동 창의 알림창·확인창은 hush.js 가 맡음. 여기서는 자동 창에만 켜 줌 (규칙은 GWC 의 표)
//  켠 탭은 sessionStorage 에 표시가 남아, 등록해 둔 hush.js 가 다음 화면부터 맨 처음(document_start)에 돎. 표시는 크롬이 되살린 자동 창을 알아보는 데도 씀 (사람이 쓰던 창은 안 건드림)
const GW_YES = /로그인|접속|중복|로그아웃/;
const hush = (tabId, frameId, block) => {
  const to = { target: { tabId, frameIds: [frameId] }, world: "MAIN", injectImmediately: true }, rule = { re: [GWC.DLG_OK.source, GWC.DLG_BAD.source, GWC.DLG_NOTE.source, GW_YES.source], block: block ? 1 : 0 };
  chrome.scripting.executeScript({ ...to, args: [rule], func: (r) => { window.__gwRule = r; try { sessionStorage.gwAuto = "1"; sessionStorage.gwRule = JSON.stringify(r); } catch (e) {} } }).catch(() => {});
  chrome.scripting.executeScript({ ...to, files: ["hush.js"] }).catch(() => {});
};
chrome.scripting.getRegisteredContentScripts({ ids: ["hush"] }).then((l) => (l.length ? 0 : chrome.scripting.registerContentScripts([{ id: "hush", matches: ["https://gw.madforgarlic.com/*", "https://mis.madforgarlic.com/*"], js: ["hush.js"], runAt: "document_start", world: "MAIN", allFrames: true }]))).catch(() => {});
chrome.webNavigation.onCommitted.addListener(async (d) => {
  if (!GWMIS.test(d.url)) return;
  const job = await jobReady(), { planCfg = {} } = await get("planCfg");
  if (!job || !([...(job.tabs || []), ...(job.extra || [])].includes(d.tabId))) return;
  hush(d.tabId, d.frameId, planCfg.dlgBlock === 1);
  if (d.frameId === 0) seeUrl(d.tabId, d.url);
});

// ---- GW 로그인 (아이디·비밀번호는 배경만 꺼냄 · 횟수는 GWC.extLogin) ----
//  한도는 그대로 30분에 2번. 수집은 그중 1번까지만 → 수집이 다 써도 발주는 한 번 더 로그인할 수 있음
//  로그인해 봤는데 다시 로그인 화면이면, 처음 보던 화면에 없던 글(알림창 포함)만 골라 까닭을 읽음. 비밀번호가 틀렸다고 하면 더 두드리지 않음(계정 잠김 방지)
const lines = (a) => (Array.isArray(a) ? a : []).map((x) => String(x).replace(/\s+/g, " ").trim().slice(0, 100)).filter(Boolean).slice(0, 80);
const whose = (tid, s) => (s.job && (s.job.tabs || []).includes(tid) ? "job" : s.man && (s.man.tabs || []).includes(tid) ? "man" : "");
const stopLogin = async (who, why) => { if (who === "job") tick("fail:" + why); else await log(why, { quiet: true }); return { no: why }; };
async function loginSaid(J, m, now) { // 로그인해 본 뒤 새로 나온 글 → { code, why } 또는 null
  const old = new Set(J.seen || []), c = GWC.extPage([...lines(m.lines), ...lines(m.notes)].filter((x) => !old.has(x)).join("\n"));
  if (!c) return null;
  if (/^gw(bad|stop)$/.test(c)) await put({ pwBad: { at: now, code: c } });
  return { code: c, why: `${GWC.EXT_SAY[c]} (GW 화면에 나온 말) · 확장 창에서 아이디·비밀번호 확인` };
}
async function loginAsk(m, sender) {
  const s = await get(["job", "man", "tries", "pwBad", "id"]), tid = sender.tab.id, who = whose(tid, s), J = s[who], now = Date.now(), L = await limitsNow();
  if (!who || !isGw(sender.url || sender.tab.url)) return {};
  if (m.many) return stopLogin(who, `${GWC.EXT_SAY.gwchg} (비밀번호를 바꾸는 화면이 나옴) · 매장 PC에서 GW에 들어가 바꾼 뒤 확장 창에 새로 저장`);
  if (J.tryN) { const x = await loginSaid(J, m, now); if (x && x.code !== "gwdup") return stopLogin(who, x.why); } // '다른 곳에서 로그인 중'은 한 번 더 하면 되는 때가 많음 → 횟수 안에서 다시
  const pw = await vaultGet("gw"); if (!pw) return stopLogin(who, "비밀번호가 저장 안 돼 있어 로그인 못 함");
  const kind = who === "job" && J.kind === "order" && !J.warm ? "order" : who === "job" ? "sales" : "man", bad = s.pwBad && now - s.pwBad.at < 24 * 3600e3;
  const r = GWC.extLogin(s.tries, kind, now, bad, L);
  if (!r.ok) return stopLogin(who, r.why);
  await lock(async () => {
    const x = await get(["job", "man", "tries"]), j = x[who]; if (!j) return;
    j.seen = j.seen || [...lines(m.lines), ...lines(m.notes)]; j.tryN = (j.tryN || 0) + 1; j.loginAt = now; // 처음 본 로그인 화면의 글을 기억
    await put({ [who]: j, tries: [...(x.tries || []).map((t) => (t && t.t ? t : { t: +t, k: "" })).filter((t) => now - t.t < 24 * 3600e3), { t: now, k: kind, j: J.id }] });
  });
  return { id: s.id || "", pw };
}
const loginOk = () => put({ tries: [], pwBad: null }); // 들어갔으면 횟수를 지움 (성공한 로그인은 제한에 안 셈)

// ---- 단계별 감시 ----
// 스크립트가 보낸 글로 단계를 넘기고, 바로 끝낼 실패는 여기서 가림
const FATAL = [/자동입력 못 켬/, /매출 가져오기 못 켬/];
async function onSay(msg, sender) {
  const tid = sender.tab && sender.tab.id, now = Date.now(), { man } = await get("man");
  if (man && man.tabs.includes(tid)) return log("직접 보는 창 · " + msg, { quiet: true });
  let act = "", inGw = false;
  await log(msg, { set: (job) => {
    if (/GW 로그인 시도/.test(msg)) { job.loginAt = now; job.stage = "gw"; job.stageAt = now; }
    else if (/경영정보\(MIS\) 열기/.test(msg)) { inGw = true; if (job.stage !== "gw" && job.stage !== "open") return true; /* 새 탭이 먼저 잡힘 → 단계 글을 되돌리지 않음 */ job.stage = "open"; job.stageAt = now; job.n.click = (job.n.click || 0) + 1; if (tid != null) job.gwTab = tid; }
    else if (/'경영정보' 메뉴를 못 찾음/.test(msg)) { job.n.noMenu = (job.n.noMenu || 0) + 1; act = job.n.noMenu > 1 ? "fail" : "reloadGw"; if (act === "reloadGw") job.stageAt = now; }
    else if (/주문등록 화면을 못 열었어요/.test(msg)) { job.n.noOrder = (job.n.noOrder || 0) + 1; act = job.n.noOrder > 1 ? "fail" : "reloadMis"; if (act === "reloadMis") job.stageAt = now; }
    else if (FATAL.some((re) => re.test(msg))) act = "fail";
  } });
  if (inGw) await loginOk(); // GW 안쪽 메뉴를 눌렀으면 로그인은 된 것
  const { job } = await get("job"); if (!job || !act) return;
  if (act === "fail") return tick("fail:" + msg);
  if (act === "reloadGw" && tid != null) { await chrome.tabs.reload(tid).catch(() => {}); await log("'경영정보' 메뉴를 못 찾아 GW 화면을 다시 불러옴 (1번만)"); }
  if (act === "reloadMis" && tid != null) { await chrome.tabs.reload(tid).catch(() => {}); await log("주문등록 메뉴를 못 찾아 MIS 화면을 다시 불러옴 (1번만)"); }
}
// 누가 열었는지 모르는 MIS 새 탭 (작업 전에 있던 탭은 사람 것이라 안 봄)
const lostMis = async (job) => (await chrome.tabs.query({}).catch(() => [])).find((t) => isMis(t.url || t.pendingUrl) && !(job.before || []).includes(t.id) && !job.tabs.includes(t.id) && !job.extra.includes(t.id));
const takeLost = async (t, msg) => { await mutJob((j) => { j.extra.push(t.id); }); await own(t.id); await tidy(t.id); await log(msg, { quiet: true }); return seeUrl(t.id, t.url || t.pendingUrl); };
async function watch(job, now, L) {
  const e = now - (job.stageAt || job.openedAt), n = job.n || {};
  const bump = (fn) => mutJob((j) => { fn(j); });
  if (job.stage === "gw") {
    const g = await probe(job.gwTab);
    if (g.gone) { // GW 탭이 사라져도 MIS 탭이 이미 열려 있으면 이어서 함 (1.17.10)
      for (const id of [...job.tabs, ...job.extra]) { if (id === job.gwTab) continue; const t = await chrome.tabs.get(id).catch(() => null); if (t && isMis(t.url || t.pendingUrl)) { await log("GW 탭이 닫혔지만 MIS 탭이 열려 있어 이어서 함", { quiet: true }); return seeUrl(id, t.url || t.pendingUrl); } }
      const lost = await lostMis(job); if (lost) return takeLost(lost, "GW 탭이 닫혔지만 MIS 새 탭이 있어 넘겨받음");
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
  if (job.stage === "open") { // 이벤트를 놓쳤을 때: 딸린 탭이 이미 MIS로 갔나 / 누가 열었는지 모르는 MIS 새 탭이 있나
    for (const id of [...job.tabs, ...job.extra]) { const t = await chrome.tabs.get(id).catch(() => null); if (t && isMis(t.url || t.pendingUrl)) return seeUrl(id, t.url || t.pendingUrl); }
    const lost = await lostMis(job); if (lost) return takeLost(lost, "누가 열었는지 모르는 MIS 새 탭을 넘겨받음");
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
      const has = await peek(job.misTab);
      await bump((j) => { j.n.agentInj = 1; });
      if (has && !has.agent) { await startScript(job, job.misTab, 0).catch(() => {}); await log("자동 대기 스크립트가 안 떠서 다시 넣음", { quiet: true }); }
    }
    await noteWait("자동 대기가 전송을 받길 기다림");
    if (e > L.start) return fail(job, "주문등록 화면까지 갔지만 자동 대기가 전송을 못 받음 (스크립트를 못 받았거나 시트 연결 안 됨)");
  }
}

// ---- 확인 (한 줄로: 겹쳐 돌지 않게) ----
//  까닭(why): "fast"·"alarm" = 때가 되어서(도는 중이면 그것으로 갈음) · 그 밖(창이 닫힘·저장·"fail:…") = 바로 봐야 함 → 기다리던 물음을 깨우고 이어서
let chain = Promise.resolve(), ticking = 0;
const tick = (why) => {
  const calm = why === "fast" || why === "alarm";
  if (calm && ticking) return chain;
  if (!calm) nudge();
  ticking++;
  return (chain = chain.then(() => ready).then(() => within(tickOnce(why), 90e3)).catch(() => {}).then(() => { ticking--; }));
};
const RUNNING = /^(running|cancel)$/;
const untry = (id, o) => lock(async () => { const { tried = {}, opens = {} } = await get(["tried", "opens"]), t = { ...tried }; delete t[id]; await put({ tried: t, ...(o ? { opens: { ...opens, [id]: { ...(opens[id] || {}), ...o } } } : {}) }); }); // 같은 요청을 다시 집을 수 있게
const dropJob = () => lock(() => chrome.storage.local.remove("job"));

async function tickOnce(why) {
  let { on, job, tried = {}, opens = {}, lastBeat = 0 } = await get(["on", "job", "tried", "opens", "lastBeat"]);
  if (!on) return;
  const L = await limitsNow(), calm = why === "fast" || why === "alarm", told = /^fail:/.test(why || "") ? why.slice(5) : "";
  await payOwed(Date.now());
  // 1) 창이 그대로 있나
  let closed = null;
  if (job && job.opening) { // 창을 여는 사이에 배경이 죽었음 → 열린 창이 있으면 앉히고, 없으면 다시 엶
    if (Date.now() - job.opening < 5e3) return;
    const t = (await chrome.tabs.query({}).catch(() => [])).find((x) => isGw(x.url || x.pendingUrl) && !(job.before || []).includes(x.id));
    if (t) await seatJob(t.id); else { await dropJob(); await untry(job.id); }
    await log("창을 여는 중에 배경이 다시 켜짐 → 이어서 함", { quiet: true }); return;
  }
  if (job) {
    const live = async (ids) => { const out = []; for (const id of ids || []) if (await chrome.tabs.get(id).catch(() => null)) out.push(id); return out; }, a = await live(job.tabs), x = await live(job.extra);
    if (!a.length && !x.length) closed = job;
    else if (a.length !== job.tabs.length || x.length !== (job.extra || []).length) job = (await mutJob((j) => { j.tabs = j.tabs.filter((i) => a.includes(i) || !job.tabs.includes(i)); j.extra = j.extra.filter((i) => x.includes(i) || !(job.extra || []).includes(i)); })) || job;
  }
  if (job && job.stage && !(job.tm && job.stage in job.tm)) job = (await mutJob((j) => { j.tm = j.tm || {}; if (!(j.stage in j.tm)) j.tm[j.stage] = Math.round(((j.stageAt || Date.now()) - j.openedAt) / 100) / 10; })) || job; // 단계에 들어온 시각
  // 2) 시트 상태. 할 일이 없을 때만 서버가 붙들고 기다려 줌(바뀌면 바로 답함). 창이 도는 동안 화면은 1초마다, 시트는 3초에 한 번
  const idle = !job || (!!job.warm && job.stage === "start"), early = job && !closed && !idle && job.stage !== "run", poll = GWC.extPoll({ busy: busyHours(L.busy), job: !!job, stage: job && job.stage, idle, sig: NET.sig, fail: NET.fail }, L);
  let d = null;
  if (early && NET.d && Date.now() - NET.at < 3e3 && !told) d = NET.d;
  else try { d = await readStatus(calm && !closed ? poll.wait : 0); } catch (e) { if (e.why === "woke") return; }
  const now = Date.now();
  if (!d) { // 시트를 못 읽음: 창은 계속 살피고, 끝낼 시간이 지났으면 끝냄 (결과는 시트가 돌아오면 적음)
    if (!job || closed) return;
    if (told) return fail(job, told);
    if (now - job.openedAt > (job.kind === "sales" ? L.sales : L.orderRun)) return fail(job, `시트에 연결이 안 돼 끝난 것을 확인 못 함 (${NET.say})`);
    if (job.stage !== "run") return watch(job, now, L);
    return;
  }
  await pairTick(now); // 보내기 잠금이 있으면 이 PC를 등록 신청 (안쪽에서 10분에 한 번만)
  if (d.salesPush && d.salesPush.id && !d.salesPush.src) d.salesPush.src = await srcOf(d.salesPush.id);
  const p = d.misPush || {}, sp = d.salesPush || {}, orderIn = GWC.extOrder(p, now, L.orderAge, ymd());
  if (closed) return closedJob(closed, d, now, L);
  if (!job) return noJob({ d, p, sp, orderIn, tried, opens, lastBeat, now, L });
  if (job.kind === "order") return orderJob(job, { d, p, orderIn, sp, told, now, L });
  return salesJob(job, { d, sp, p, orderIn, told, now, L });
}

// 이 자료 요청을 누가 냈나: 시트가 안 알려 주면(가게 키를 켠 서버) 이 확장이 스스로 낸 번호인지로
const srcOf = async (id) => { const s = await get(["autoSt", "perSt", "closeSt"]), mine = (k) => !!s[k] && s[k].reqId === id; return mine("autoSt") ? "pc" : mine("perSt") ? "pc-hour" : mine("closeSt") ? "pc-close" : ""; };
// 받아 줄 요청인가: 매출 요청은 6시간까지 (PC가 꺼져 있다 켜져도). 스스로 낸 당일 되풀이 요청이 20분 넘게 그대로면 버린 것으로 봄
async function salesIn(sp, p, now, L) {
  const { perSt = {} } = await get("perSt"), ownStale = perSt.reqId != null && perSt.reqId === sp.id && now - (sp.at || 0) > 20 * 60e3 && !sp.yield;
  const salesWaiting = sp.status === "pending" && now - (sp.at || 0) < 6 * 3600e3 && !ownStale;
  if (!salesWaiting) return false;
  if (RUNNING.test(p.status || "") && p.date === ymd() && now - (p.startAt || p.at || 0) < L.orderRun) return false; // 발주를 넣는 중(다른 창이라도)이면 끝난 뒤에
  const d = new Date(now), hm = d.getHours() * 60 + d.getMinutes();
  return !(sp.yield && /^(pc|auto|srv-heal|srv-close)/.test(sp.src || "") && GWC.extIn(hm, L.quietOrder)); // 스스로 받던 것이 발주에 비켰으면 발주 시간대가 지난 뒤에 이어서
}
async function noJob(x) {
  const { d, p, sp, orderIn, tried, opens, lastBeat, now, L } = x;
  if (now - lastBeat > 10 * 60e3) { await put({ lastBeat: now }); post("misAgent", await sign({})); } // 폰에 "PC 대기 중"
  const req = orderIn ? { kind: "order", id: "o" + p.id, msg: "폰 전송 받음 → GW·MIS 열기", claim: p } : (await salesIn(sp, p, now, L)) ? { kind: "sales", id: "s" + sp.id, msg: "자료 요청 받음 → GW·MIS 열기" } : null;
  if (!req) { if (await warmTick(now, d)) return; for (const f of [periodicTick, closeTick, (t) => autoCheck(t, L)]) { await f(now); if ((await get("job")).job) return; } return idleTick(now, d, L); } // 당일 되풀이 → 마감 수집 → 상시 수집 → 폴더의 새 판 살피기
  const last = tried[req.id], o = opens[req.id] || {};
  if (last) { // 이미 한 번 집은 요청이 창도 없이 그대로 기다림: 잠깐은 결과를 적는 중일 수 있음. 아니면 한 번만 다시, 그래도 안 되면 멈춤으로 (말없이 묻히지 않게)
    if (now - last < 20e3 || (await get("owed")).owed?.some((y) => (y.iff || {}).id === (orderIn ? p.id : sp.id))) return;
    if ((o.n || 0) >= 2) return tell(orderIn ? "misPush" : "salesPush", { status: "error", ext: 1, doneAt: now, code: "closed", text: orderIn ? SAY.order(Math.round((now - last) / 1000), "창이 두 번 사라짐") : SAY.sales(Math.round((now - last) / 1000), "창이 두 번 사라짐 · 다시 눌러 주세요"), ...(orderIn ? {} : { cur: null, prog: null }) }, { id: orderIn ? p.id : sp.id, status: "pending" });
    await log("집었던 요청이 그대로 있어 창을 다시 엶", { quiet: true });
  }
  if (orderIn) await hrYield(now); // 읽기만 하던 HR 탭은 닫고 10분 뒤에 다시
  try { await openJob(req.kind, req.id, req.msg, { claim: req.claim }); }
  catch (e) { // 창을 못 엶 → 바로 알림
    await log("자동 창을 못 엶: " + ((e && e.message) || e));
    await tell(orderIn ? "misPush" : "salesPush", { status: "error", ext: 1, code: "closed", doneAt: now, text: `PC 크롬이 자동 창을 못 엶 · 멈춘 곳: 창 열기 ${orderIn ? "→ MIS에 직접 넣어 주세요" : "· 다시 눌러 주세요"}`, ...(orderIn ? {} : { cur: null, prog: null }) }, { id: orderIn ? p.id : sp.id, status: "pending" });
  }
}

const LOOK = "MIS 주문등록에서 들어간 수량을 확인하고 빠진 것만 직접 넣어 주세요"; // 넣다가 멈췄을 때: 어디까지 들어갔는지 모르므로
// ---- 창이 다 닫혀 있음 (사람이 닫음 · 크롬이 꺼졌다 켜짐 · 크롬이 죽음) ----
async function closedJob(job, d, now, L) {
  const sec = Math.round((now - job.openedAt) / 1000), p = d.misPush || {}, sp = d.salesPush || {}, how = job.reborn ? "크롬이 꺼졌다 켜짐" : "자동 창이 닫힘";
  if (job.warm) { await dropJob(); return log("미리 연 창이 닫힘", { quiet: true }); }
  if (job.kind === "order") {
    const same = "o" + p.id === job.id, claimed = same && !!job.claim && p.by === job.claim.by && !IN.test(job.stage); // 미리 맡기만 하고 아직 안 넣음
    if (same && RUNNING.test(p.status) && !claimed) {
      // 넣는 중에 닫힘 → 어디까지 들어갔는지 모름. 다시 넣지 않고 바로 알림. 이 창이 연 뒤에 시작된 것이면 이 창 것. 확실하지 않으면(다른 탭이 넣는 중일 수 있음) 45초 소식이 없을 때만
      const mine = job.by || job.claim ? (job.by || job.claim.by) === p.by : IN.test(job.stage) && +p.startAt >= job.openedAt, life = Math.max(+p.progAt || 0, +p.startAt || 0);
      if (!mine && now - life < GWC.LIVE && now - life >= 0) return;
      await dropJob();
      const cancel = p.status === "cancel", text = cancel ? "⏹ 전송 취소함 · 넣는 중에 자동 창이 닫힘\nMIS 주문등록에서 들어간 수량을 확인해 주세요" : SAY.order(sec, `넣는 중에 ${how} · 어디까지 들어갔는지 몰라요`).replace("MIS에 직접 넣어 주세요", LOOK);
      await tell("misPush", { status: "error", ext: 1, unsure: 1, code: cancel ? "cancel" : "closed", doneAt: now, text, tm: stageTm(job), ...(p.by ? { by: p.by } : {}) }, { id: p.id, status: p.status, ...(p.by ? { by: p.by } : {}) }, { hold: 1 });
      return log(`넣는 중에 ${how} → 폰에 알림 (다시 넣지 않음)`);
    }
    await dropJob();
    if (same && (p.status === "pending" || claimed)) { // 아직 하나도 안 넣었음 → 한 번은 스스로 다시 엶
      const { opens = {} } = await get("opens"), n = (opens[job.id] || {}).n || 1, iff = claimed ? { id: p.id, by: p.by, status: "running" } : { id: p.id, status: "pending" };
      if (n < 2) { if (claimed && (await postMerge("misPush", { status: "pending", by: null, startAt: null }, iff)) !== "ok") { await put({ job }); return; } await untry(job.id); NET.d = null; return log(`${how} (아직 안 넣음) → 한 번 스스로 다시 엶`, { quiet: true }); }
      await tell("misPush", { status: "error", ext: 1, code: "closed", doneAt: now, tm: stageTm(job), text: SAY.order(sec, `${how}${n > 1 ? " (다시 열어도 닫힘)" : ""}${job.step ? ` (${job.step})` : ""}`), ...(claimed ? { by: p.by } : {}) }, iff);
    }
    return log(`${how} → 작업 끝`);
  }
  await dropJob();
  if ("s" + sp.id === job.id && /^(pending|running)$/.test(sp.status)) {
    const { opens = {} } = await get("opens"), o = opens[job.id] || {}, wait = sp.status === "pending";
    // 읽기 전에 금방 닫혔으면 한 번 다시 엶(1.17.11). 크롬이 꺼졌다 켜진 것이면 읽던 중이어도 처음부터 다시 (조회만 하므로 두 번 해도 됨)
    if ((wait && !o.re && now - job.openedAt < REOPEN_MS) || (job.reborn && (o.back || 0) < 2)) {
      if (!wait && (await postMerge("salesPush", { status: "pending", by: null, startAt: null, cur: null, prog: null }, { id: sp.id, status: "running" })) !== "ok") { await put({ job }); return; }
      await untry(job.id, job.reborn ? { back: (o.back || 0) + 1 } : { re: 1 }); NET.d = null;
      return log(`${how} → 한 번 스스로 다시 엶`, { quiet: true });
    }
    await tell("salesPush", { status: "error", ext: 1, code: "closed", doneAt: now, text: SAY.sales(sec, `${how}${wait && o.re ? " (다시 열어도 닫힘)" : ""} · 다시 눌러 주세요`), cur: null, prog: null }, { id: sp.id, status: sp.status });
    await selfMade(job.id, { ...sp, status: "error" }, now);
  }
  return log(`${how} → 작업 끝`);
}

// ---- 발주 전송 ----
const where = (job) => (job.step || "알 수 없음") + (job.wait ? ` · 기다리던 것: ${job.wait}` : "");
async function orderJob(job, x) {
  const { d, p, sp, orderIn, told, now, L } = x;
  if (job.warm) { // 미리 준비 창: 전송이 오면 이 창이 맡음 · 매출 요청이 오면 닫고 매출부터 · 정해 둔 동안 전송이 없으면 닫음
    const w = d.misWarm || {};
    if (w.at && w.at > (job.warm.last || 0)) job = (await mutJob((j) => { if (j.warm) j.warm.last = w.at; })) || job; // 계속 넣는 중 → 열어 둔 채로
    if (orderIn) {
      const st = job.stage;
      await lock(async () => { const { tried = {} } = await get("tried"); await put({ tried: Object.fromEntries([...Object.entries(tried), ["o" + p.id, now]].slice(-10)) }); }); // 같은 전송은 한 번만
      await mutJob((j) => { j.mark0 = j.id; j.id = "o" + p.id; j.warm = null; j.warmUsed = 1; j.tm = { ...(j.tm || {}), adopt: Math.round((now - (p.at || now)) / 100) / 10, prep: Math.round((now - j.openedAt) / 100) / 10 }; j.openedAt = now; }); // tm: adopt = 폰 누른 뒤 이 창이 받기까지, prep = 미리 열어 둔 시간 · mark0: 화면에는 미리 열 때의 번호가 적혀 있음 (그것도 내 화면)
      await log(`미리 연 창이 전송을 받음 → 바로 넣기${st === "start" ? "" : " (MIS 여는 중)"}`);
      if (st === "start") { const ok = await kick(job.misTab); if (!ok) await log("자동 대기를 바로 못 깨움 (20초 안에 스스로 받음)", { quiet: true }); }
      return;
    }
    if (await salesIn(sp, p, now, L)) return endJob("매출 요청이 들어옴 → 미리 연 창을 닫고 매출부터");
    if (now - Math.max(job.warm.last || 0, job.openedAt) > (job.warm.ttl || WARM_TTL)) return endJob(`미리 연 창: ${Math.round((job.warm.ttl || WARM_TTL) / 60e3)}분 동안 전송이 없어 닫음`);
    if (told) return fail(job, told);
    if (job.stage !== "start") return watch(job, now, L); // 아직 MIS로 가는 중
    return noteWait("발주 입력 중 · MIS 주문등록을 열어 두고 전송을 기다림");
  }
  const same = "o" + p.id === job.id, claimed = same && !!job.claim && p.by === job.claim.by, age = now - job.openedAt;
  if (same && /^(done|error)$/.test(p.status) && (p.doneAt || 0) > job.openedAt) return endJob(`입력 ${p.status === "done" ? "완료" : "확인 필요"} → 창 닫음`);
  if (!same && p.id) return endJob("새 전송이 들어옴 → 이 창 닫고 새로"); // 다음 확인 때 새 요청으로 엶
  if (same && p.status === "cancel" && ((!p.by && job.stage !== "run") || (claimed && !IN.test(job.stage)))) { /* 맡아 준 전송이라도 넣기 화면까지 갔으면 mis.js 가 스스로 멈추고 어디까지 했는지 적음 (1/1: 저장 중인 창을 닫고 "아무것도 안 넣음"이라 했음) */ await tell("misPush", { status: "error", code: "cancel", doneAt: now, text: "⏹ 전송 취소함 · 폰에서 멈춤\nMIS에 아무것도 안 넣었어요", ...(claimed ? { by: p.by } : {}) }, { id: p.id, status: "cancel", ...(claimed ? { by: p.by } : {}) }); return endJob("폰에서 취소함 → 창 닫음"); } // 아직 넣기 전인 전송의 취소 → 바로 알려 줌
  const running = same && RUNNING.test(p.status) && !(claimed && !IN.test(job.stage));
  if (running && job.stage !== "run") { job = await mutJob((j) => { j.stage = "run"; j.stageAt = now; j.wait = ""; }); return job && runWatch(job, d, now, L); } // 넣기 시작 → 어느 창이 넣는지 바로 봐 둠
  if (age > (running ? L.orderRun : L.order)) {
    const text = `PC 자동입력이 ${Math.round(age / 60e3)}분 안에 못 끝냄 · 멈춘 곳: ${where(job)} → `;
    if (same && /^(pending|running|cancel)$/.test(p.status)) await tell("misPush", { status: "error", ext: 1, code: "slow", doneAt: now, tm: stageTm(job), text: text + (running ? LOOK : "MIS에 직접 넣어 주세요"), ...(running ? { unsure: 1 } : {}), ...(p.by ? { by: p.by } : {}) }, { id: p.id, status: p.status, ...(p.by ? { by: p.by } : {}) }, { hold: 1 });
    return endJob(`시간 초과 (${job.step || ""}) → 창 닫음`);
  }
  if (told) return fail(job, told);
  return running ? runWatch(job, d, now, L) : watch(job, now, L);
}

// ---- 자료 읽기 ----
async function salesJob(job, x) {
  const { d, sp, p, orderIn, told, now, L } = x, same = "s" + sp.id === job.id;
  if (same && /^(done|error)$/.test(sp.status) && (sp.doneAt || 0) > job.openedAt) {
    await selfMade(job.id, sp, now);
    if (sp.status === "done" && DIAG.code && DIAG.code !== "ver") await diagSet("", ""); // 잘 되면 지난 진단 줄을 지움
    return endJob(`매출 ${sp.status === "done" ? "가져옴" : "못 가져옴"} → 창 닫음`);
  }
  const y = GWC.extYield(job, d, orderIn); if (y) return yieldTo(job, y, x);
  if (!same && sp.id && sp.status === "pending") return endJob("새 매출 요청이 들어옴 → 이 창 닫고 새로");
  if (now - job.openedAt > L.sales) {
    if (same && /^(pending|running)$/.test(sp.status)) { await tell("salesPush", { status: "error", ext: 1, code: "slow", doneAt: now, text: `PC가 ${Math.round(L.sales / 60e3)}분 안에 못 끝냄 · 멈춘 곳: ${where(job)}`, cur: null, prog: null }, { id: sp.id, status: sp.status }); await selfMade(job.id, { ...sp, status: "error" }, now); }
    return endJob("매출 시간 초과 → 창 닫음");
  }
  if (told) return fail(job, told);
  return job.stage === "run" ? runWatch(job, d, now, L) : watch(job, now, L);
}
// 발주가 먼저: 읽던 화면을 멈추고 같은 창에서 바로 발주로 (창 열기·로그인을 다시 하지 않음). 읽던 요청은 ① 확장이 스스로 낸 것이면 '멈춤'으로 적고 조금 뒤 다시 냄
//  ② 그 밖(폰·서버·클라우드·마감)이면 '기다림'으로 되돌려 발주 뒤에 이어서. 읽기만 하던 일이라 언제 멈춰도 시트·MIS가 어긋나지 않음
async function yieldTo(job, how, x) {
  const { p, sp, now } = x, mis = job.misTab, tab = mis != null ? await chrome.tabs.get(mis).catch(() => null) : null, at = tab && isMis(tab.url || tab.pendingUrl);
  relPre("mis-agent.js");
  await lock(async () => {
    const { tried = {}, opens = {}, job: j } = await get(["tried", "opens", "job"]); if (!j) return;
    const t = { ...tried, ["o" + p.id]: now }; if (how === "back") delete t[job.id];
    await put({ tried: Object.fromEntries(Object.entries(t).slice(-10)), opens: { ...opens, ["o" + p.id]: { t: now, n: 1 }, [job.id]: { ...(opens[job.id] || {}), back: ((opens[job.id] || {}).back || 0) + 1 } },
      job: { ...j, kind: "order", id: "o" + p.id, openedAt: now, stage: at ? "mis" : j.stage, stageAt: now, n: {}, tm: { took: 1 }, tryN: 0, loginAt: 0, step: "발주 전송이 먼저 → 같은 창에서 바로 넣기", wait: "" } });
  });
  if (at && job.stage === "run") await chrome.tabs.reload(mis).catch(() => {}); // 읽던 스크립트는 여기서 멈춤 → 새로 뜬 MIS 화면에서 start.js 가 주문등록을 엶
  else if (job.stage === "gw" && job.loginAt) await chrome.tabs.reload(job.gwTab).catch(() => {});
  await log(how === "again" ? "발주 전송이 들어옴 → 스스로 받던 매출은 멈추고 양보" : "발주 전송이 들어옴 → 받던 자료는 발주 뒤에 이어서");
  preClaim(p); beat(); hrYield(now);
  const { opens = {} } = await get("opens");
  if (how === "again") { await tell("salesPush", { status: "error", ext: 1, code: "yield", doneAt: now, text: "발주 전송이 먼저라 멈춤 · 조금 뒤 스스로 다시 받아요", cur: null, prog: null }, { id: sp.id, status: sp.status }); const { autoSt = {} } = await get("autoSt"); await put({ autoSt: { ...autoSt, doneAt: now, again: 1, msg: "발주가 먼저라 비킴 · 조금 뒤 다시" } }); }
  else if (how === "back" && sp.status === "running") {
    if (((opens[job.id] || {}).back || 0) <= RESUME_MAX) await tell("salesPush", { status: "pending", by: null, startAt: null, cur: null, prog: null, yield: (+sp.yield || 0) + 1 }, { id: sp.id, status: "running" });
    else await tell("salesPush", { status: "error", ext: 1, code: "yield", doneAt: now, text: "발주 전송에 여러 번 비켜서 멈춤 · 다시 눌러 주세요", cur: null, prog: null }, { id: sp.id, status: "running" });
  }
}
// 넣는 중·읽는 중: 스크립트를 넣은 화면이 사라졌는지 봄 (MIS가 화면을 새로 띄웠거나 탭이 죽음). 예전엔 12분을 그냥 기다렸음
async function runWatch(job, d, now, L) {
  const n = job.n || {}, p = d.misPush || {}, sp = d.salesPush || {}, order = job.kind === "order";
  if (now - (n.peekAt || 0) < 2e3) return;
  const v = await peek(job.misTab), seen = v && (v.mark === job.id || (!!job.mark0 && v.mark === job.mark0)), mine = order && seen && v.prog && !!p.by, idle = !order && seen && !v.sales;
  job = (await mutJob((j) => { j.n.peekAt = now; if (seen) { j.n.mark = 1; j.n.lost = 0; } else if (v && j.n.mark) j.n.lost = (j.n.lost || 0) + 1; j.n.quiet = idle ? j.n.quiet || now : 0; if (mine) j.by = p.by; })) || job;
  if ((job.n.lost || 0) >= 2) return lostRun(job, d, now, "MIS 화면이 새로 떠서");
  if (job.n.quiet && now - job.n.quiet > 40e3 && "s" + sp.id === job.id && /^(pending|running)$/.test(sp.status)) return lostRun(job, d, now, "다 읽었지만 결과를 시트에 못 적어서"); // 스크립트는 끝났는데 시트엔 '읽는 중'
}
async function lostRun(job, d, now, why) {
  const p = d.misPush || {}, sp = d.salesPush || {}, sec = Math.round((now - job.openedAt) / 1000);
  if (job.kind === "order") {
    if (job.by && job.by !== p.by) return; // 다른 탭이 넣는 중
    await tell("misPush", { status: "error", ext: 1, unsure: 1, code: "closed", doneAt: now, tm: stageTm(job), text: SAY.order(sec, `넣는 중에 ${why} 멈춤 · 어디까지 들어갔는지 몰라요`).replace("MIS에 직접 넣어 주세요", LOOK), ...(p.by ? { by: p.by } : {}) }, { id: p.id, status: p.status, ...(p.by ? { by: p.by } : {}) }, { hold: 1 });
    return endJob(`넣는 중에 ${why} 멈춤 → 폰에 알리고 창 닫음`);
  }
  const { opens = {} } = await get("opens"), o = opens[job.id] || {};
  if ((o.back || 0) < 1 && (sp.status === "pending" || (await postMerge("salesPush", { status: "pending", by: null, startAt: null, cur: null, prog: null }, { id: sp.id, status: "running" })) === "ok")) { await untry(job.id, { back: 1 }); NET.d = null; return endJob(`읽는 중에 ${why} 멈춤 → 처음부터 한 번 더`); }
  await tell("salesPush", { status: "error", ext: 1, code: "screen", doneAt: now, text: SAY.sales(sec, `읽는 중에 ${why} 멈춤`), cur: null, prog: null }, { id: sp.id, status: sp.status });
  await selfMade(job.id, { ...sp, status: "error" }, now);
  return endJob(`읽는 중에 ${why} 멈춤 → 창 닫음`);
}
// 스스로 낸 요청(상시·당일 되풀이·마감)이 끝났으면 설정 창에 보일 상태와 다음 차례를 고침
async function selfMade(jobId, sp, now) {
  const { autoSt = {}, perSt = {}, closeSt = {} } = await get(["autoSt", "perSt", "closeSt"]), done = sp.status === "done";
  if ("s" + closeSt.reqId === jobId) { // 마감: Gross·메뉴가 됐으면 오늘은 끝(Set은 하루 수집이 다시 채움). 아니면 5분 → 15분 → 45분 뒤 다시. 가벼운 상태에는 parts 가 없어 보통은 전체 상태로 봄
    const pt = sp.parts || {}, of = (k) => (pt[k] ? pt[k].status === "done" : done), ok = of("gross") && of("menu"), failN = ok ? 0 : Math.min(9, (+closeSt.failN || 0) + 1);
    await put({ closeSt: { ...closeSt, doneAt: now, ...(ok ? { okAt: now, failN: 0, next: 0, msg: `${String(closeSt.day || "").slice(5).replace("-", "/")} 마감 실적 받아 둠`, why: "" } : { failN, next: now + periodBackoff(failN), msg: failN <= periodMaxRetry ? `못 받음 · ${Math.round(periodBackoff(failN) / 60e3)}분 뒤 다시` : "못 받음 · 내일 아침 수집이 받음" }) } });
  }
  if ("s" + autoSt.reqId === jobId) await put({ autoSt: { ...autoSt, msg: done ? "스스로 받음" : "스스로 받다가 못 받음 · 조금 뒤 다시", doneAt: now, ...(done ? { next: now + 60e3 } : {}) } });
  if ("s" + perSt.reqId === jobId) { // 못 받았으면 연속 실패 횟수를 세고 5분 → 15분 → 45분으로 미뤄 스스로 다시
    const failN = done ? 0 : Math.min(9, (+perSt.failN || 0) + 1);
    await put({ perSt: { ...perSt, okAt: now, ok: done, failN, why: "", next: done || failN > periodMaxRetry ? 0 : now + periodBackoff(failN), msg: done ? "스스로 받음" : failN <= periodMaxRetry ? `스스로 받다가 못 받음 · ${Math.round(periodBackoff(failN) / 60e3)}분 뒤 다시` : "스스로 받다가 못 받음 · 다음 시간대에 다시" } });
  }
}

// ---- 플젝 HR 덤프 (1.10.0): 크롬이 켜져 있는 동안 PC가 플젝 HR 출퇴근·스케줄 변경 신청을 읽음 ----
//  hr.js(hr.pljec.cloud에 들어가는 스크립트)가 읽어서 보내 주면 시트 hrStatus 에 **건수만** 적고 탭을 닫음 (2.0.0: 이름·사번·사유는 시트에 안 올림. HR 보드로 가는 길(hrsend-*.js)은 그대로)
//  사람이 쓰는 창 뒤에 탭 하나를 열어 조용히 읽음(창을 띄우지 않음). 발주·매출 자동 창이 도는 중이면 양보
//  언제: 매시 :10 (12/6 KM), 09:00~22:30. 바꾸려면 gw-plan.json cfg.limits 의 hrAtMin · hrGapMin · hrDay · hr
const HR_URL = "https://hr.pljec.cloud/";
const HR = { late: 70 * 60e3, budget: 4 * 60e3, errGap: 15 * 60e3, loginGap: 60 * 60e3 };
function hrDue(now, st, L) {
  const d = new Date(now), hm = d.getHours() * 60 + d.getMinutes();
  if (!GWC.extIn(hm, L.hr) || now - (st.at || 0) < L.hrGap || (st.day === ymd(d) && (st.n || 0) >= L.hrDay)) return false;
  return d.getMinutes() === L.hrAt || now - (st.at || 0) > HR.late; // 밀린 차례는 70분이 지나면 따라잡음
}
async function hrWindowId() { // 사람이 쓰는 창에 뒤 탭으로. 최대화된 창도 됨(1.19.2 는 보통 크기만 받아 최대화해 쓰면 HR 을 한 번도 안 읽었음). 최소화된 창은 다른 창이 없을 때만
  const { job } = await get("job"), mine = new Set(job ? [...(job.tabs || []), ...(job.extra || [])] : []);
  const last = await chrome.windows.getLastFocused({ windowTypes: ["normal"] }).catch(() => null), all = (await chrome.windows.getAll({ windowTypes: ["normal"], populate: true }).catch(() => [])).filter((w) => !(w.tabs || []).some((t) => mine.has(t.id)));
  const rank = (w) => (w.state === "minimized" ? 2 : 0) + (last && last.id === w.id ? 0 : 1);
  const w = all.sort((a, b) => rank(a) - rank(b) || b.id - a.id)[0]; return w ? w.id : null;
}
const hrPut = (o) => lock(async () => { const { hrSt = {} } = await get("hrSt"); await put({ hrSt: { ...hrSt, ...o } }); });
async function hrStart(why, now) {
  const { hrSt = {} } = await get("hrSt");
  if (hrSt.run) return;
  const day = ymd(new Date(now)), wid = await hrWindowId();
  if (wid == null) { // 새 창을 띄우지 않고 이번 차례는 건너뜀 (11/20 KM). 까닭은 시트에도 → 값이 묵은 까닭을 앎
    await hrPut({ at: now, day, msg: "열린 크롬 창이 없어 이번 HR 읽기는 건너뜀 (새 창 안 띄움)", next: now + HR.errGap });
    await postMerge("hrStatus", { skip: { at: now, why: "열린 크롬 창이 없음" } }); return;
  }
  let tab;
  try { tab = await chrome.tabs.create({ url: HR_URL, active: false, windowId: wid }); }
  catch (e) { await hrEnd({ error: "no_tab", detail: String((e && e.message) || e) }); return; }
  chrome.tabs.update(tab.id, { autoDiscardable: false }).catch(() => {});
  await own(tab.id);
  await put({ hrTab: tab.id }); await hrPut({ run: { at: now, tab: tab.id, why }, day, n: hrSt.day === day ? (hrSt.n || 0) + 1 : 1, msg: "HR 읽는 중", next: 0 });
  await log(`플젝 HR 읽기 시작 (${why})`, { quiet: true });
}
async function hrClose() { // 읽던 탭을 닫고 자리를 비움
  const { hrTab } = await get("hrTab"); await chrome.storage.local.remove("hrTab");
  if (hrTab != null) { await chrome.tabs.remove(hrTab).catch(() => {}); await lock(async () => { const { owned = [] } = await get("owned"); await put({ owned: owned.filter((x) => x !== hrTab) }); }); }
}
async function hrYield(now) { // 발주가 오면 읽기만 하던 HR 탭은 닫고 10분 뒤에 다시 (HR 로 보내는 중인 것은 건드리지 않음)
  const { hrSt = {} } = await get("hrSt"); if (!hrSt.run) return;
  await hrPut({ run: null, at: hrSt.okAt || 0, msg: "발주 전송이 먼저라 비킴 · 조금 뒤 다시", next: now + 10 * 60e3 }); await hrClose();
}
// 끝(성공·실패) 한 곳: 시트에 적고, 탭 닫고, 다음 차례를 정함
async function hrEnd(res) {
  const { hrSt = {} } = await get("hrSt"), at = Date.now(), day = ymd(new Date(at));
  if (res.error) { // 실패는 지난 값을 지우지 않고 까닭만 덧붙임 (시트 hrStatus.err). 화면을 못 연 것은 15분 뒤, 로그인이 필요하면 1시간 뒤 (하루 읽는 횟수 안에서)
    await postMerge("hrStatus", { err: { at, date: day, error: res.error, detail: GWC.mask(res.detail, 300) } });
    const login = res.error === "login_required", gap = login ? HR.loginGap : HR.errGap;
    await hrPut({ at, run: null, ok: false, error: res.error, msg: `HR ${login ? "로그인 필요 (매장 PC에서 HR 로그인 또는 설정에 아이디·비밀번호)" : "화면을 못 읽음 (" + res.error + ")"} · ${Math.round(gap / 60e3)}분 뒤 다시`, next: at + gap, ...(login ? {} : { at: hrSt.okAt || 0 }) });
    await log(`플젝 HR 읽기 안 됨: ${res.error}`, { quiet: true });
  } else {
    const v = GWC.extHr(res.data || {});
    if ((await postMerge("hrStatus", v)) !== "ok") { await hrPut({ at: hrSt.okAt || 0, run: null, ok: false, msg: "시트에 못 적음 (인터넷 확인)", next: at + HR.errGap }); await log("플젝 HR 읽은 것을 시트에 못 적음", { quiet: true }); }
    else { await hrPut({ at: v.at || at, okAt: v.at || at, run: null, ok: true, msg: `HR ${v.date} · 출퇴근 ${v.n}건 · 신청 ${v.reqN}건`, next: 0 }); await log(`플젝 HR 읽음: ${v.date} 출퇴근 ${v.n}건 · 신청 ${v.reqN}건`, { quiet: true }); }
  }
  await hrClose(); // 시트에 적은 뒤에 탭을 닫음
}
async function hrTick(now) {
  await ready;
  const { hron, hrSt = {}, job, hrSend } = await get(["hron", "hrSt", "job", "hrSend"]);
  if (hron === false) return; // 팝업에서 끄면 안 함
  if (hrSt.run) { // 도는 중: 너무 오래 걸리면 정리 (탭이 죽었거나 화면이 멈춘 경우)
    if (now - hrSt.run.at > HR.budget) await hrEnd({ error: "timeout", detail: `${Math.round((now - hrSt.run.at) / 60e3)}분 안에 안 끝나 탭을 닫음` });
    return;
  }
  if (job || (hrSend && hrSend.run && now - hrSend.run.at < 15 * 60e3) || now < (hrSt.next || 0)) return; // 발주·매출 창 · HR 전송이 도는 중이면 양보
  const L = await limitsNow(); if (hrDue(now, hrSt, L)) await hrStart("정기", now);
}
// 시트에 급한 HR 요청(hrPush)이 적혀 있으면 바로 한 번. 누구나 쓸 수 있는 칸이라: 팝업에서 껐으면 안 하고, 읽는 시간대 안에서 하루 3번까지만 (HR-08)
async function hrAsk(d, now, L) {
  const ask = d.hrPush || {}, { hrSt = {}, hron, job } = await get(["hrSt", "hron", "job"]), day = ymd(new Date(now)), t = new Date(now), n = hrSt.askDay === day ? hrSt.askN || 0 : 0;
  if (!ask.id || hron === false || job || ask.id === hrSt.reqId || !((ask.at || 0) > (hrSt.reqId || 0)) || now - (ask.at || 0) > 20 * 60e3 || n >= 3 || !GWC.extIn(t.getHours() * 60 + t.getMinutes(), L.hr || GWC.EXT_BAND.hr)) return;
  await hrPut({ reqId: ask.id, askDay: day, askN: n + 1 }); await hrStart("요청", now);
}

// ---- 당일 되풀이 수집 (1.11.0): 오늘 지금까지 Gross + 오늘 Set·메뉴 ----
//  판단은 periodic.js(순수 함수), 읽는 길은 폰 버튼과 같은 salesPush. 주기는 gw-plan.json 되풀이 항목(kind now·setsToday·menuToday)에서
//  양보: 자동 창이 도는 중(job)·매출 요청 pending/running·발주 전송 중이면 창을 열지 않음(periodBlocked). 끄기: 팝업의 [당일 되풀이 수집] 또는 상시 수집 끔
const PERIOD = { wait: 3 * 60e3 }; // 막혔을 때 다시 볼 때까지
const once = (fn) => { let on = false; return async (now) => { if (on) return; on = true; try { await fn(now); } finally { on = false; } }; }; // 확인이 겹쳐도 요청을 두 번 내지 않음
const periodicTick = once(async (now) => {
  const { on, auto, per, perSt = {}, job, planCache } = await get(["on", "auto", "per", "perSt", "job", "planCache"]);
  if (!on || auto === false || per === false || job || now < (perSt.next || 0)) return;
  const L = await limitsNow(), r = periodDue(now, perSt, periodJobs(Array.isArray(planCache) ? planCache : undefined), { maxPerDay: L.perDay, orderSkip: L.quietOrder });
  if (!r.go) { if (r.why !== perSt.why) await put({ perSt: { ...perSt, ...r.st, why: r.why } }); return; } // msg(마지막 결과)는 건드리지 않음
  await put({ perSt: { ...perSt, ...r.st, next: now + PERIOD.wait } }); // 먼저 적어 둠: 시트를 읽는 동안 다음 확인이 겹쳐도 두 번 내지 않게
  let d;
  try { d = await readStatus(); } catch (e) { return; } // 시트를 못 읽음: 다음에
  const why = periodBlocked(d, now, perSt.reqId ? "s" + perSt.reqId : "");
  if (why) { await put({ perSt: { ...perSt, ...r.st, why, msg: why + " · 조금 뒤 다시", next: now + PERIOD.wait } }); return; }
  const req = periodBundle(now, r.jobs, "pc-hour"), id = await askSales(req);
  if (!id) { await put({ perSt: { ...perSt, ...r.st, why: "요청을 시트에 못 적음", msg: "요청을 시트에 못 적음 (인터넷 확인)", next: now + PERIOD.wait } }); return; }
  const jobAt = { ...(r.st.jobAt || {}) }; r.jobs.forEach((j) => { jobAt[j.kind] = now; });
  await put({ perSt: { ...perSt, ...r.st, day: r.day, at: now, n: (r.st.n || 0) + 1, jobAt, reqId: id, reqAt: now, ok: null, why: r.why, msg: `스스로 받는 중: ${r.why}` } });
  await log(`당일 되풀이 · ${r.why} → 스스로 요청`, { quiet: true });
  NET.d = null; fast(); setTimeout(() => tick("periodic"), 500); // 다음 확인이 창을 열게 (폰 버튼과 같은 길)
});

// ---- 마감 스냅샷 (1.17.0) ----
//  21:20에 그날 마지막 값(당일 매출·메뉴·Set·HR·발주 상태)을 한 덩어리로 시트 daySnap.<날짜> 에 남김 (하루 한 번, 창을 열지 않음, 사람 이름 없음 · HR은 건수만)
const SNAP = { wait: 5 * 60e3, readMs: 45e3 }; // 실패하면 5분 뒤 다시 · 시트 전체 읽기 제한
const snapTick = once(async (now) => {
  await ready;
  const { on, auto, snapSt = {}, job } = await get(["on", "auto", "snapSt", "job"]);
  if (!on || auto === false || now < (snapSt.next || 0)) return;
  const r = snapDue(now, snapSt);
  if (!r.go) { if (r.why !== snapSt.why) await put({ snapSt: { ...snapSt, why: r.why } }); return; }
  if (job) { await put({ snapSt: { ...snapSt, why: "PC가 다른 일을 하는 중 · 조금 뒤", next: now + 60e3 } }); return; }
  await put({ snapSt: { ...snapSt, day: r.day, at: now, next: now + SNAP.wait, why: "읽는 중" } }); // 겹침막음 (결과는 아래에서 다시 적음)
  const bad = async (why) => { const failN = Math.min(9, (+snapSt.failN || 0) + 1); await put({ snapSt: { ...snapSt, day: r.day, at: now, okAt: 0, failN, why, next: now + periodBackoff(failN) } }); await log(`마감 스냅샷 못 함: ${why} (${failN}번째)`, { quiet: true }); };
  let d;
  try { const v = await netGet(API + "?api=1&t=" + now, SNAP.readMs); if (!v || !v.ok || !v.data) throw new Error("x"); d = v.data; } catch (e) { return bad("시트를 못 읽음"); }
  const nowSales = d.nowSales || {}, menuNow = d.menuNow || {}, setNow = d.setNow || {}, hr = d.hrStatus || {}, mp = d.misPush || {}, fc = d["forecast." + r.day] || (d.forecast && d.forecast[r.day]) || {}, oToday = d["misOrder." + r.day] || null;
  const N = (v) => (v == null ? null : Number(v)), rows = (v, fn) => (Array.isArray(v) ? v.map(fn) : []);
  const snap = {
    at: now, day: r.day, late: r.late, ver: VER,
    sales: { gross: N(nowSales.gross), at: nowSales.at || null, day: nowSales.day || null }, // 당일 Gross(중간값)
    menu: { at: menuNow.at || null, day: menuNow.day || null, n: rows(menuNow.rows, (x) => x).length, rows: rows(menuNow.rows, (x) => [String(x.m || "").slice(0, 40), x.c ? String(x.c).slice(0, 20) : "", Number(x.q) || 0]) }, // [메뉴, 분류, 수량]
    sets: { at: setNow.at || null, day: setNow.day || null, cust: N(setNow.cust), tot: N(setNow.tot), rows: rows(setNow.rows, (x) => [String(x.s || "").slice(0, 24), Number(x.q) || 0]) },
    hr: { at: hr.at || null, date: hr.date || null, n: N(hr.n), reqN: N(hr.reqN), err: hr.err ? { at: hr.err.at || null, error: String(hr.err.error || "").slice(0, 40) } : null }, // 건수만
    order: { date: mp.date || null, status: mp.status || null, at: mp.at || null, doneAt: mp.doneAt || null, n: oToday && Array.isArray(oToday.rows) ? oToday.rows.length : null, scanAt: oToday ? oToday.at || null : null }, // 발주 전송 상태 + 오늘 발주 줄 수
    forecast: { act: N(fc.act), total: N(fc.total) }, // 앱에 적힌 그날 실제(Gross)
  };
  if (!(await postOk("daySnap." + r.day, snap))) return bad("시트에 못 적음");
  await put({ snapSt: { day: r.day, okAt: now, at: now, late: r.late, failN: 0, next: 0, why: "", msg: `마감 스냅샷 ${r.day.slice(5)} 저장${r.late ? " (늦게)" : ""}` } });
  await log(`마감 스냅샷 ${r.day} 저장 (메뉴 ${snap.menu.n}종 · Set ${snap.sets.tot == null ? "?" : snap.sets.tot})`, { quiet: true });
});

// ---- 마감 수집 (1.18.0) ----
//  문 닫은 뒤 하루 한 번(gw-plan.json의 close 항목, 기본 21:10~23:30): 그날 Gross·메뉴 판매·Set판매현황을 창 하나로 읽어 시트에 둠 → 아침 보고·프랩 계산이 어제 실적을 앎
//  상시 수집(auto) 체크와는 따로. 끄기 = 계획 파일에서 close 항목을 빼거나 [자동입력 켜기] 끔. 상시 수집이 꺼져 있어도 여기서 하루 한 번 계획·필요한 확장 판을 받음
const CLOSE = { wait: 3 * 60e3, stale: 20 * 60e3 };
const closeTick = once(async (now) => {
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
    try { plan = await takePlan(await netGet(PLAN_URL + "?t=" + now, 8e3)); } catch (e) {}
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
  try { d = await readStatus(); } catch (e) { return; } // 시트를 못 읽음: 다음에
  const why = periodBlocked(d, now, st.reqId ? "s" + st.reqId : "");
  if (why) { await put({ closeSt: { ...st, why, msg: why + " · 조금 뒤 다시", next: now + CLOSE.wait } }); return; }
  const req = closeBundle(now, st.cfg, "pc-close"), id = await askSales(req);
  if (!id) { await put({ closeSt: { ...st, why: "요청을 시트에 못 적음", msg: "요청을 시트에 못 적음 (인터넷 확인)", next: now + CLOSE.wait } }); return; }
  await put({ closeSt: { ...st, at: now, reqId: id, reqAt: now, doneAt: 0, n: (+st.n || 0) + 1, why: r.why, msg: `스스로 받는 중: ${r.why}` } });
  await log(`마감 수집 · 오늘 Gross·메뉴·Set → 스스로 요청`, { quiet: true });
  NET.d = null; fast(); setTimeout(() => tick("close"), 500); // 다음 확인이 창을 열게 (폰 버튼과 같은 길)
});

// 스스로 낸 요청 적기 → 시트에 적힌 요청 번호 (도는 수집이 있으면 새 서버는 거기에 덧붙이므로 그 번호) · 못 적었으면 0
async function askSales(req) { const r = await netPost({ action: "set", key: "salesPush", value: req }), sp = (r.data || {}).salesPush; return !r.ok || r.kept ? 0 : (sp && sp.id) || req.id; }

// ---- 상시 수집 (1.8.0): 크롬이 켜져 있는 동안 PC가 스스로 ----
//  30분마다 시트를 한 번 읽어, 어제까지의 실제 매출·메뉴 판매가 비었거나 계획(gw-plan.json)에 아직 안 한 일이 있으면 스스로 요청(salesPush)을 적음 → 그 뒤는 폰 버튼과 같은 길
//  다 받아 뒀으면 3시간 쉼. 하루 4번까지만 스스로 요청. 요청하지 않는 때(발주 시간대·발주 전송 중·밤·다른 요청이 도는 중·시트 비정상)는 auto.js에. 끄기: [상시 수집]
const AUTO = { every: 30 * 60e3, idle: 3 * 3600e3, retry: 5 * 60e3, max: 4 };
const PLAN_URL = "https://mfgkorea.github.io/label-list/gw-plan.json";
async function autoCheck(now, L) {
  const { auto, autoSt = {} } = await get(["auto", "autoSt"]);
  if (auto === false || now < (autoSt.next || 0)) return;
  // #26: 날이 바뀌어도 요청 칸(reqId·reqAt)·글은 남기고 하루 횟수(n)만 0으로 — 밤에 낸 요청이 자정을 넘겨 끝나도 selfMade가 "s"+reqId로 이 상태를 찾을 수 있게
  const day = ymd(new Date(now)), st = autoSt.day === day ? { ...autoSt } : { ...autoSt, day, n: 0 };
  st.at = now; st.next = now + (L.autoEvery || AUTO.every);
  if (!L.autoAnyTime) { // 쉬는 시간대면 시트를 읽지도 않고 그 시간이 끝날 때 다시 봄 (밤새 30분마다 시트 전체를 받지 않게)
    const dt = new Date(now), hm = dt.getHours() * 60 + dt.getMinutes(), at = (min, plus) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + (plus || 0), 0, min, 0).getTime(), [a, b] = L.quietOrder || [750, 885];
    const rest = hm >= a && hm <= b ? ["쉼: 발주 시간대(12:30~14:45)", at(b + 1)] : hm < 6 * 60 ? ["쉼: 밤", at(6 * 60)] : hm > 23 * 60 + 30 ? ["쉼: 밤", at(6 * 60, 1)] : null;
    if (rest) { st.msg = rest[0]; st.next = rest[1]; await put({ autoSt: st }); return; }
  }
  await put({ autoSt: st }); // 먼저 적어 둠: 시트를 읽는 동안 다음 확인이 겹쳐도 한 번만
  let d, plan = [];
  try { const v = await netGet(API + "?api=1&t=" + now, 45e3); if (!v || !v.ok || !v.data) throw new Error("x"); d = v.data; }
  catch (e) { st.msg = "시트를 못 읽음 (인터넷 확인)"; st.next = now + AUTO.retry; await put({ autoSt: st }); await diagSet("sheet", "시트를 못 읽음"); return; }
  if (DIAG.code === "sheet") await diagSet("", ""); // 다시 읽히면 지난 진단 줄을 지움
  await hrAsk(d, now, L);
  try { plan = (await takePlan(await netGet(PLAN_URL + "?t=" + now, 8e3))) || plan; } catch (e) {} // 계획을 못 받으면 매출·메뉴만 (마지막으로 받은 계획은 planCache에 두어 당일 되풀이 수집이 씀)
  try { const m = await netGet(VER_URL + "?t=" + now, 8e3); if (m && m.minVer) await put({ verMin: String(m.minVer).slice(0, 20) }); } catch (e) {} // 필요한 최소 확장 버전
  await checkVer(now); // 확장이 낮으면 gwDiag에 "새 zip 덮어쓰기" 한 줄
  const r = autoPlan(d, now, plan, { pc: true, forceTime: !!L.autoAnyTime });
  let go = false;
  if (r.act === "request") {
    const max = L.autoMax == null ? AUTO.max : L.autoMax;
    if (st.n >= max) { st.msg = `오늘 ${st.n}번 요청했지만 다 못 받음 · 내일 다시`; st.next = now + AUTO.idle; }
    else {
      const id = await askSales(r.make(now));
      if (id) { st.n++; st.reqId = id; st.reqAt = now; st.msg = `스스로 받는 중: ${r.label}`; go = true; await log(`상시 수집 · ${r.label} → 스스로 요청`, { quiet: true }); }
      else { st.msg = "요청을 시트에 못 적음"; st.next = now + AUTO.retry; }
    }
  } else if (r.act === "none") { st.msg = r.why === "최신" ? "다 받아 둠" : r.why; st.okAt = now; st.next = now + (L.autoIdle || AUTO.idle); }
  else st.msg = "쉼: " + r.why;
  await put({ autoSt: st });
  if (go) { NET.d = null; fast(); setTimeout(() => tick("auto"), 500); }
}

// ---- 할 일이 없을 때: 폴더에 새 판이 놓였는지 · 스크립트 정상본을 미리 받아 둠 ----
let idleAt = 0;
async function idleTick(now, d, L) {
  if (now - idleAt < 25e3) return; idleAt = now;
  const b = await diskBuild(), { hrSt = {}, hrSend = {}, upd = {}, relAt: rel = 0 } = await get(["hrSt", "hrSend", "upd", "relAt"]);
  if (b && b.h !== BUILD.h) {
    const r = GWC.extUpd({ run: BUILD.h, disk: b.h, whole: b.whole, hr: !!(hrSt.run || (hrSend.run && now - hrSend.run.at < 25 * 60e3)), d, now, lim: L }), n = upd.h === b.h ? upd.n || 0 : 0;
    if (r.go && n < 2) { await put({ upd: { h: b.h, v: b.v, n: n + 1, at: now, why: "" } }); await log(`폴더에 새 판(${b.v})이 놓임 → 스스로 다시 읽음`); return chrome.runtime.reload(); }
    if (upd.h !== b.h || upd.why !== r.why) await put({ upd: { h: b.h, v: b.v, n, at: now, why: n >= 2 ? "두 번 다시 읽었는데 그대로 · chrome://extensions 에서 [새로고침]을 눌러 주세요" : r.why } });
    return;
  }
  if (upd.h) await chrome.storage.local.remove("upd");
  if (now - rel > 6 * 3600e3) { await put({ relAt: now }); relKeep(); }
}
// ---- 보내기 잠금: 이 PC를 등록 신청 (폰에서 네 자리 번호를 보고 승인). 서버가 잠금을 안 쓰면(옛 서버·off) 아무것도 안 함 ----
async function pairTick(now, force) {
  if (!force && !/^(log|on)$/.test(NET.lock)) return;
  const { pair = {} } = await get("pair");
  if (!force && now - (pair.at || 0) < (pair.st === "on" && NET.why !== "lock" ? 6 * 3600e3 : pair.st === "wait" ? 2 * 60e3 : 10 * 60e3)) return;
  const tk = await myTk(); if (!tk) return;
  const old = pair.code && now - (pair.codeAt || 0) < 25 * 60e3, code = old ? pair.code : String(1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000)); // 신청은 30분 동안 살아 있음 → 그 안에서는 같은 번호
  await put({ pair: { ...pair, at: now } });
  const r = await netPost({ action: "pair", role: "pc", h: await sha256(tk), code, name: "매장 PC" });
  await put({ pair: r.ok ? { at: now, code, codeAt: old ? pair.codeAt : now, st: r.st || "wait", mode: r.mode || "" } : { ...pair, at: now, st: "", why: String(r.why || r.error || "").slice(0, 60) } });
  if (r.ok && r.st === "on" && pair.st !== "on") await log("보내기 잠금에 이 PC가 등록됨");
}

// ---- 크롬이 막 켜졌거나 확장을 새로 읽었을 때 (배경이 잠들었다 깬 것이면 안 함) ----
//  1.19.2 는 하던 일 기록을 말없이 지우고 GW·MIS 탭을 다 닫았음 → 넣던 전송이 폰에서 끝없이 '넣는 중', 사람이 쓰던 창도 닫힘
let bornBy, chromeOn = false; const born = new Promise((ok) => { bornBy = ok; });
chrome.runtime.onStartup.addListener(() => { chromeOn = true; bornBy(); });
chrome.runtime.onInstalled.addListener(() => setTimeout(bornBy, 400)); // 크롬이 새 판이 되며 켜지면 둘 다 옴 → 크롬 켜짐이 먼저
const ready = (async () => {
  if ((await chrome.storage.session.get("alive")).alive) return;
  await Promise.race([born, sleep(1500)]); const now = Date.now(), s = await get(["job", "hrSt", "hrSend", "autoSt"]);
  const w = { autoSt: { ...(s.autoSt || {}), next: now + (chromeOn ? 60e3 : 30e3) }, lastBeat: 0 };
  if (s.hrSt && s.hrSt.run) w.hrSt = { ...s.hrSt, run: null, next: now + 30e3 };
  if (s.hrSend && s.hrSend.run) w.hrSend = { ...s.hrSend, run: null }; // 보내다 꺼졌으면 잠금을 풂 (HR-12)
  const drop = ["hrTab", "tabId", "openedAt", "manual", "warmAt", "kicked", "reopened"];
  if (s.job && s.job.kind === "manual") { drop.push("job"); if (!chromeOn) w.man = { id: "m" + now, tabs: s.job.tabs || [], at: now }; } // 1.19.2 의 [MIS 직접 열어 보기] 창
  else if (s.job && chromeOn) w.job = { ...s.job, reborn: 1, opening: 0, tabs: [], extra: [], before: [], gwTab: null, misTab: null }; // 탭 번호가 새로 매겨짐 → '창이 다 닫힘'으로 보고 closedJob 이 나눠 처리
  if (chromeOn) { w.owned = []; drop.push("man"); }
  await put(w); await chrome.storage.local.remove(drop);
  await chrome.storage.session.set({ alive: 1 });
  if (chromeOn) { const back = () => sweepBack().catch(() => {}); back(); setTimeout(back, 4000); setTimeout(back, 12000); } else sweep("확장을 새로 읽음");
  for (const k of ["gw", "hr"]) await vaultGet(k); // 예전 판이 글자 그대로 둔 비밀번호를 잠가 둠
})().catch(() => {});
async function sweepBack() { // 크롬이 되살린 자동 창만 닫음: 자동 창이었다는 표시(sessionStorage.gwAuto)가 있는 탭. 사람이 쓰던 창은 그대로
  const { job, man } = await get(["job", "man"]), keep = new Set([...((job || {}).tabs || []), ...((job || {}).extra || []), ...((man || {}).tabs || [])]); let n = 0;
  for (const t of await chrome.tabs.query({})) {
    if (keep.has(t.id) || !GWMIS.test(t.url || t.pendingUrl || "")) continue;
    const r = await within(chrome.scripting.executeScript({ target: { tabId: t.id }, func: () => { try { return sessionStorage.gwAuto === "1"; } catch (e) { return false; } } }).then((x) => !!(x[0] && x[0].result), () => false), 2500, false);
    if (r) { await chrome.tabs.remove(t.id).catch(() => {}); n++; }
  }
  if (n) await log(`크롬 시작 · 되살아난 자동 창 ${n}개 닫음`, { quiet: true });
}

// ---- 깨우기: 30초 알람은 늘, 3초 알람은 매장 시간이거나 일하는 동안만 (배경이 죽어도 3초 안에 다시 깨어남) ----
chrome.alarms.create("watch", { periodInMinutes: 0.5 });
let fastOn = false, loopAt = 0; // 도는 중 · 마지막으로 돈 때
chrome.alarms.onAlarm.addListener((a) => { if (!fastOn || Date.now() - loopAt > 45e3) tick("alarm"); fast(); /* 되풀이가 살아 있으면 알람은 깨우기만 (둘 다 물으면 시트를 두 배로 부름) */ if (a.name === "watch") { const now = Date.now(); hrTick(now); snapTick(now); } });
function fast() { // 매장 시간이거나 작업 중이면 계속 물음 (얼마나 기다렸다 물을지는 GWC.extPoll)
  if (fastOn) return; fastOn = true;
  chrome.alarms.create("quick", { periodInMinutes: 0.05 });
  const step = async () => {
    loopAt = Date.now();
    const { job, on } = await get(["job", "on"]), L = await limitsNow(), busy = busyHours(L.busy);
    if (!on || (!busy && !job)) { fastOn = false; chrome.alarms.clear("quick"); return; }
    await tick("fast");
    setTimeout(step, GWC.extPoll({ busy, job: !!job, stage: job && job.stage, idle: !!(job && job.warm && job.stage === "start"), sig: NET.sig, fail: NET.fail }, L).gap);
  };
  setTimeout(step, 50);
}
fast();
chrome.storage.onChanged.addListener((c, area) => { if (area === "local" && c.on && c.on.newValue) fast(); }); // 막 켰으면 30초 알람을 기다리지 않고 바로

// ---- 페이지에 스크립트 넣기 ----
//  확인한 글(rel.js)을 넣음. 같이 두는 것: __gwMark = 이 일의 번호(화면이 새로 뜨면 사라짐 → runWatch) · __gwClaim = 미리 맡은 전송 { id, by, startAt } · localStorage gwTk = 이 PC의 표(스크립트의 쓰기에도 실림)
async function startScript(job, tabId, frameId) {
  const sales = job.kind === "sales", name = sales ? "mis-sales.js" : "mis-agent.js", x = await relTake(name), url = (n, q) => `${PAGES}${n}?${q}&t=${Date.now()}`;
  const { job: j } = await get("job"), claim = !sales && j && j.id === job.id ? j.claim || null : null; // 넣기 직전에 다시 봄 (창이 열리는 동안 맡았을 수 있음)
  await chrome.scripting.executeScript({ target: { tabId, frameIds: [frameId || 0] }, world: "MAIN", args: [job.id, claim, await myTk()], func: (id, c, tk) => { window.__gwMark = id; if (c) window.__gwClaim = c; try { if (tk) localStorage.setItem("gwTk", tk); } catch (e) {} } });
  if (!sales && /^(last|kit)$/.test(x.from)) { const f = await scriptOf("mis.js"); await runText(tabId, frameId, f.text, url("mis.js", "agent=1")); } // 새로 못 받는 때: 넣는 솜씨(mis.js)도 확인해 둔 것으로 같이 (mis-agent.js 가 못 받으면 이것을 씀)
  await runText(tabId, frameId, x.text, url(name, "quiet=1"));
  await mutJob((q1) => { q1.scr = { v: x.v || "", from: x.from, ...(x.why ? { why: x.why } : {}) }; });
  if (x.why) { await log(`${x.why} → ${x.from === "kit" ? "확장에 든 판" : "지난번에 확인한 판"}으로 함`, { quiet: true }); if (/지문이 다름|서명이 다름|이상함|사라짐/.test(x.why)) diagSet("script", x.why); }
}
// 자동 대기를 켠 뒤: GW 탭과 딸린 탭(공지 등)은 이제 필요 없음 → 닫음
async function settle(misId, stage) {
  let drop = [];
  await mutJob((j) => { drop = [...j.tabs.filter((x) => x !== misId), ...j.extra]; j.tabs = [misId]; j.extra = []; j.misTab = misId; j.gwTab = null; j.stage = stage; j.stageAt = Date.now(); j.n.mark = 1; j.n.lost = 0; });
  for (const id of drop) await chrome.tabs.remove(id).catch(() => {});
}
// MIS 첫 화면(매출) 또는 주문등록 화면(발주)까지 옴 → 스크립트를 넣음
async function arrived(sales, sender) {
  const tid = sender.tab.id, { job, man } = await get(["job", "man"]); await loginOk();
  if (man && man.tabs.includes(tid)) return log("직접 보는 창 · 화면까지 열었어요 (여기서는 자동으로 넣지 않아요)", { quiet: true });
  if (!job || !(job.tabs || []).includes(tid)) return;
  if (job.stage === "run") { await mutJob((j) => { j.n.mark = 1; j.n.lost = 2; }); return tick("tab"); } // 넣는 중·읽는 중에 화면이 새로 뜸 → 다시 넣지 않고 runWatch 가 알림
  if (sales !== (job.kind === "sales")) { await chrome.tabs.reload(tid).catch(() => {}); return; } // 그새 할 일이 바뀜(수집 → 발주) → 지금 할 일로 다시
  try { await startScript(job, tid, sender.frameId); await settle(tid, sales ? "run" : "start"); await log(sales ? "MIS 첫 화면 · 매출 가져오기 시작" : "주문등록 화면 · 입력 시작"); }
  catch (e) { await onSay((sales ? "매출 가져오기 못 켬: " : "자동입력 못 켬: ") + ((e && e.message) || e), sender); }
}
const ASK = { // 화면·창이 묻는 것 → 답 (HR 보드에서 온 hrSend… 는 hrsend-bg.js 가 답함)
  hrManaged: async (m, tid) => { const { hrSt = {} } = await get("hrSt"), run = hrSt.run; return { managed: !!run && tid != null && tid === run.tab, ver: VER }; }, // 이 확장이 연 HR 탭에서만 움직이게
  hrSay: async (m, tid) => { const { hrSt = {} } = await get("hrSt"); if (hrSt.run && hrSt.run.tab === tid) await hrPut({ msg: "HR · " + String(m.msg || "").slice(0, 80) }); },
  hrData: async (m, tid) => { const { hrSt = {} } = await get("hrSt"); if (hrSt.run && hrSt.run.tab === tid) await hrEnd({ data: m.data || {} }); },
  hrFail: async (m, tid) => { const { hrSt = {} } = await get("hrSt"); if (hrSt.run && hrSt.run.tab === tid) await hrEnd({ error: String(m.error || "error").slice(0, 40), detail: String(m.detail || "") }); },
  hrCred: async (m, tid) => { const { hrSt = {} } = await get("hrSt"); return hrSt.run && hrSt.run.tab === tid ? hrLogin() : {}; },
  hrNow: async () => { const { hrSt = {}, job } = await get(["hrSt", "job"]); if (job) return { busy: true }; if (!hrSt.run) { await hrPut({ next: 0 }); await hrStart("직접", Date.now()); } }, // 팝업 [HR 지금] — 시간대와 상관없이 한 번
  managed: async (m, tid, sender) => {
    await jobReady(); await q.catch(() => {}); // 새 탭 넘겨받기가 끝난 뒤에 대답
    let { on, job, man } = await get(["on", "job", "man"]);
    if (man && man.tabs.includes(tid)) return { managed: true, job: "order", man: 1 };
    if (on && job && tid != null && !(job.tabs || []).includes(tid)) { // 늦게라도: 이 탭을 연 탭이 작업 탭이면 지금 넘겨받고, MIS 주소면 MIS 탭으로
      if (sender.tab.openerTabId != null) await adopt(tid, sender.tab.openerTabId, sender.tab.url);
      if ((sender.frameId || 0) === 0) await seeUrl(tid, sender.tab.url);
      ({ job } = await get("job"));
    }
    return { managed: !!on && !!job && tid != null && (job.tabs || []).includes(tid), job: job ? job.kind : "order" };
  },
  cred: async (m, tid, sender) => (tid == null ? {} : loginAsk(m, sender)), // GW 로그인 화면에서만, 횟수 안에서만
  loginSays: async (m, tid) => { // 로그인해 본 화면에 새로 나온 글
    const s = await get(["job", "man"]), who = whose(tid, s); if (!who || !(s[who].tryN || m.nomenu)) return;
    if (m.nomenu) { const c = GWC.extPage(lines(m.lines).join("\n")); if (!/^gw(fix|chg)$/.test(c)) return; await stopLogin(who, `${GWC.EXT_SAY[c]} (GW 화면에 나온 말)`); return { code: c }; } // 메뉴 대신 글 몇 줄만 있는 화면
    const x = await loginSaid(s[who], m, Date.now()); if (x && x.code !== "gwdup") await stopLogin(who, x.why); return { code: x ? x.code : "" };
  },
  startSales: async (m, tid, sender) => { if (tid != null) await arrived(true, sender); },
  started: async (m, tid, sender) => { if (tid != null) await arrived(false, sender); },
  log: async (m, tid, sender) => { await onSay(String(m.msg || "").slice(0, 200), sender); },
  toGw: async (m, tid) => { // MIS 로그인 화면(로그인 풀림) → 그 탭을 GW로. 직접 연 MIS 탭이 이러면 더 할 게 없음 → 바로 알림
    const { job, man } = await get(["job", "man"]);
    if (man && man.tabs.includes(tid)) { if ((man.toGw || 0) < 2) { await put({ man: { ...man, toGw: (man.toGw || 0) + 1 } }); chrome.tabs.update(tid, { url: GW_URL }); } return; }
    if (!job || !(job.tabs || []).includes(tid)) return;
    if (tid === job.misTab && (job.n || {}).direct) { tick("fail:MIS 새 탭이 안 생겨 MIS 주소를 직접 열었지만 MIS 로그인 화면이 나옴 (크롬에서 gw 사이트 팝업 허용 확인)"); return; }
    if (job.stage === "run") { await mutJob((j) => { j.n.mark = 1; j.n.lost = 2; }); tick("tab"); return; } // 넣는 중에 로그인이 풀림
    if ((job.n || {}).toGw >= 1) { tick("fail:GW를 거쳐도 MIS가 로그인 화면으로 나옴 (2번째)"); return; }
    await mutJob((j) => { j.n.toGw = (j.n.toGw || 0) + 1; if (tid === j.misTab) { j.gwTab = tid; j.misTab = null; } j.stage = "gw"; j.stageAt = Date.now(); j.loginAt = 0; });
    chrome.tabs.update(tid, { url: GW_URL });
  },
  ensure: async () => { await put({ lastBeat: 0 }); if ((await get("on")).on) { fast(); tick("save"); } else post("misAgent", { at: 0, mode: "off", ver: VER, bld: BUILD.h, auto: 0, xid: chrome.runtime.id }); }, // 창에서 [저장]. 껐으면 껐다고 알림 (폰에는 '대기 꺼짐' · 지킴이는 죽은 것으로 보지 않음)
  pairNow: async () => { await pairTick(Date.now(), true); return (await get("pair")).pair || {}; },
  show: async () => { // [MIS 직접 열어 보기]: 자동 창이 있으면 앞으로, 없으면 사람이 보는 창으로 열기(자동으로 안 닫힘 · 여기서는 스스로 넣지 않음 · 감시는 계속)
    const { job, man } = await get(["job", "man"]);
    for (const x of [job, man]) for (const id of x ? [...(x.tabs || [])].reverse() : []) { const tab = await chrome.tabs.get(id).catch(() => null); if (tab) { await chrome.tabs.update(id, { active: true }); await chrome.windows.update(tab.windowId, { state: "normal", focused: true }); return; } }
    const w = await chrome.windows.create({ url: GW_URL, state: "normal", focused: true }); await put({ man: { id: "m" + Date.now(), tabs: [w.tabs[0].id], at: Date.now() } }); await log("직접 보는 창을 엶", { quiet: true });
  },
};
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  const fn = m && Object.prototype.hasOwnProperty.call(ASK, m.q) ? ASK[m.q] : null; if (!fn || (sender.id && sender.id !== chrome.runtime.id)) return false; // 모르는 물음에는 답하지 않음 (다른 듣는 곳의 답을 가로채지 않게, HR-16)
  ready.then(() => fn(m, sender.tab ? sender.tab.id : null, sender)).then((r) => reply(r || {}), () => reply({}));
  return true;
});
