// MIS 주문등록 화면에 발주앱의 오늘 발주수량을 넣고 저장까지 하는 스크립트 (북마크 버튼에서 불러옴)
//  1) 구글 시트에서 오늘(input.YYYY-MM-DD) 발주수량(o)을 읽음
//  2) 처음에 넣을 목록을 한 번 보여주고 확인 → 주문그룹(온세물류·새싹농산 …)을 차례로 열어 품목코드로 주문수량(QT_ORDER)을 넣고 [저장]
//  3) 저장 뒤 그룹을 다시 불러와 수량이 맞게 들어갔는지 대조하고 결과를 알려줌
//  MIS 쪽 함수: fn_Search(그룹코드) = 그룹 열기, fn_Save() = 저장, search_Length > 0 = 주문 가능 시간 지남
//  자동 대기(mis-agent.js)가 불러오면 바로 실행하지 않고 window.__misFill(true)만 만들어 둠 → 폰에서 [MIS로 보내기] 누르면 확인창 없이 실행하고 결과를 돌려줌
(() => {
// 가게 키 (시트가 잠겨 있으면 필요): 자동 대기가 넣어 주면 주소의 k=, 북마크면 이 MIS 브라우저에 저장해 둔 값
let KEY = ""; try { KEY = new URL(document.currentScript.src).searchParams.get("k") || ""; } catch (e) {}
try { if (KEY) localStorage.setItem("orderAppKey", KEY); else KEY = localStorage.getItem("orderAppKey") || ""; } catch (e) {}
// 주문등록 표가 있는 프레임 찾기 (MIS는 프레임 안에 프레임)
// MIS 탭(주문현황·주문등록 …)마다 프레임이 있고 주문현황에도 dataGrid1이 있음 → 주문그룹 버튼(#custBtn)이 있는 주문등록 프레임을 고름
const find = (top) => {
  const all = [];
  const walk = (w) => { try { if (w.jQuery && w.document.getElementById("dataGrid1")) all.push(w); for (let i = 0; i < w.frames.length; i++) walk(w.frames[i]); } catch (e) {} };
  walk(top);
  const has = (w, sel) => { try { return !!w.document.querySelector(sel); } catch (e) { return false; } };
  return all.find((w) => has(w, "#custBtn input.btn_basic")) || all.find((w) => typeof w.fn_Save === "function" && has(w, "#custBtn")) || all.find((w) => typeof w.fn_Save === "function") || all[0] || null;
};
const num = (v) => { const n = parseFloat(String(v ?? "").replace(/,/g, "")); return isFinite(n) ? n : 0; };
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
    if (!W || W.__appFillRunning || W.__appPre || num(W.search_Length) > 0 || typeof W.fn_Search !== "function") return false;
    const $ = W.jQuery, btns = groupsOf($);
    let was = ""; try { was = localStorage.getItem("appFillFirst") || ""; } catch (e) {}
    const first = btns.find((x) => x.code === was) || btns.find((x) => x.name === "온세물류" || x.name === "새싹농산");
    if (!first) return false;
    const pre = { code: first.code, at: Date.now(), before: $("#dataGrid1").datagrid("getRows"), notes: [], alert: W.alert, confirm: W.confirm };
    const back = () => { if (W.__appPre === pre) { W.__appPre = null; W.alert = pre.alert; W.confirm = pre.confirm; } };
    W.alert = (m) => { pre.notes.push(String(m)); }; W.confirm = (m) => { pre.notes.push("확인: " + m); return true; };
    W.__appPre = pre;
    setTimeout(back, 8000);
    try { inEventOf(W)(() => W.fn_Search(first.code)); } catch (e) { back(); return false; }
    return true;
  } catch (e) { return false; }
};
const fill = async (auto) => {
  const stop = (msg) => ({ ok: false, text: msg });
  const API = "https://script.google.com/macros/s/AKfycbw56Q_Q3m0ZyZSHlAlRru2MZZ4-Lqj4tvfXFOfhH_YLi4HOiLn9Cj2yEbARK9LTk00t5Q/exec";
  const pad = (n) => String(n).padStart(2, "0");
  const now = new Date(), TODAY = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const W = find(window.top);
  if (!W) return stop("MIS [주문등록] 화면이 아니에요. 주문등록 화면을 열어 두세요.");
  const $ = W.jQuery, g = $("#dataGrid1");
  if (W.__appFillRunning) return stop("이미 입력 중이에요.");
  if (num(W.search_Length) > 0) return stop("지금은 MIS 주문 가능 시간이 아니에요.");

  const inEvent = inEventOf(W);
  // MIS 알림창·확인창: 작업하는 동안은 확인은 자동으로 "예", 알림은 모아 두었다가 끝에 보여줌
  //  12/11: 첫 주문그룹을 미리 열어 둔 것(__appPre)이 있으면 알림창은 그때부터 모으는 중 → 원래 알림창은 거기에 있음
  const notes = [];
  const pre0 = W.__appPre || null;
  const origAlert = pre0 ? pre0.alert : W.alert, origConfirm = pre0 ? pre0.confirm : W.confirm;
  const quiet = () => { if (pre0) { if (W.__appPre === pre0) W.__appPre = null; notes.push(...pre0.notes); } W.alert = (m) => { notes.push(String(m)); }; W.confirm = (m) => { notes.push("확인: " + m); return true; }; };
  const loud = () => { W.alert = origAlert; W.confirm = origConfirm; };
  // EasyUI 메시지 창(comnMsg)이 뜨면 [확인]을 눌러 닫음
  const clickMessager = () => {
    let n = 0;
    $(".messager-window:visible, .panel.window:visible").each(function () {
      const body = $(this).find(".messager-body"); if (body.length) notes.push(body.text().trim());
      const btn = $(this).find(".messager-button .l-btn, .dialog-button .l-btn").first();
      if (btn.length) { btn[0].click(); n++; }
    });
    return n;
  };

  // 앱 데이터
  let db;
  try {
    // 12/5 속도: 필요한 칸만(keys=, 옛 서버는 전체를 줌) · 자동 대기가 확인을 기다리는 동안 미리 받아 둔 것(__misDb, 20초 안)이 있으면 그대로 씀
    const KEYS = ["input." + TODAY, "master.foh", "master.order", "misKnown"].join(",");
    const load = async () => (await fetch(API + "?api=1&keys=" + encodeURIComponent(KEYS) + "&t=" + Date.now() + (KEY ? "&k=" + encodeURIComponent(KEY) : ""))).json();
    const pre = window.__misDb; window.__misDb = null;
    let j = pre && pre.j && pre.j.ok && Date.now() - pre.at < 20e3 ? pre.j : await load();
    // 시트가 잠겨 있는데 키가 없거나 틀리면: 북마크(사람)일 땐 한 번 물어보고 저장, 자동일 땐 알림
    if (!j.ok && j.auth) { if (auto) return stop("가게 키가 필요해요 (확장 창에서 입력)"); const v = prompt("발주앱 가게 키를 입력해 주세요 (이 PC에 저장돼요)"); if (!v) return null; KEY = v.trim(); try { localStorage.setItem("orderAppKey", KEY); } catch (e) {} j = await load(); }
    if (!j.ok) return stop(j.auth ? "가게 키가 맞지 않아요" : "발주앱 데이터를 못 불러왔어요.");
    db = j.data;
  }
  catch (e) { return stop("발주앱 데이터를 못 불러왔어요. 인터넷 연결을 확인해 주세요."); }
  const inp = db["input." + TODAY] || {};
  const master = [...(((db["master.foh"] || {}).rows) || []), ...(((db["master.order"] || {}).rows) || [])]; // 11/19: 앱 FOH 발주 탭 품목(master.foh)도 같이 넣음
  const byName = new Map(master.map((r) => [r.name, r]));
  const rowName = (r) => { // 표 칸의 품목 이름 (칸에 이름이 없으면 앱의 품목 마스터에서, 그래도 없으면 코드로)
    const code = String(r.CD_ITEM ?? "");
    return r.NM_ITEM || r.ITEM_NM || r.NM_GOODS || (byCode.get(code) || {}).name || code;
  };
  // 12/5 구매팀 공지(매드식전빵 340002091 → 임시 매드깜빠뉴(통합) 340001606, 12/8 주문부터 원복): 품목 줄의 swap = { at: 날짜, code } 이면 그 날부터 그 코드로 보냄.
  //  그리고 보낼 코드가 MIS 주문그룹에 없으면 같은 품목의 다른 코드(row.code · old · swap.code) 중 MIS에 있는 것으로 넣음(정상화 날짜가 바뀌어도 맞게). 한 품목은 한 코드에만 넣음
  const codeNow = (m) => String(m.swap && m.swap.code && m.swap.at && TODAY >= m.swap.at ? m.swap.code : m.code);
  const altOf = (m) => [...new Set([String(m.code), ...(m.old || []).map(String), ...(m.swap && m.swap.code ? [String(m.swap.code)] : [])])].filter((c) => c && c !== codeNow(m));
  const byCode = new Map(master.filter((m) => m.code).map((m) => [codeNow(m), m]));
  const want = new Map(); // 품목코드 → {name, q, vendor, alt}
  Object.keys(inp).forEach((k) => { const q = num((inp[k] || {}).o), m = byName.get(k); if (q > 0 && m && m.code) want.set(codeNow(m), { name: k, q, vendor: m.vendor || "", alt: altOf(m) }); });
  if (!want.size) return stop(`발주앱에 오늘(${TODAY.slice(5)}) 발주수량이 없어요.`);

  const groups = groupsOf($);
  if (!groups.length) return stop("주문그룹 버튼을 못 찾았어요. 매장을 먼저 선택해 주세요.");
  const vendors = new Set([...want.values()].map((w) => w.vendor));
  // 11/12 KM: 온세물류·새싹농산(+ 오늘 앱 업체)만 열어 봄 — 예전엔 모든 그룹을 열어 느렸음.
  //  나머지 그룹은 그 둘에서 못 찾은 품목이 있을 때만 엶
  //  11/28 KM "앱에서 0이면 MIS에 따로 넣은 발주가 날아가면 안 돼": 앱 오늘 발주에 없는 품목의 MIS 수량은 어느 그룹에서도 0으로 지우지 않음(예전엔 온세물류·새싹농산 등에서 지웠음).
  //   앱은 앱에 수량이 있는 품목만 그 수량으로 넣음. MIS에만 있는 발주는 그대로 두고 결과 글에 'MIS에만 있는 발주 N개 그대로 둠'으로 알림
  const MAIN = new Set(["온세물류", "새싹농산", ...vendors]);
  const order = [...groups.filter((x) => MAIN.has(x.name))], extra = groups.filter((x) => !MAIN.has(x.name));
  try { if (order.length || extra.length) localStorage.setItem("appFillFirst", (order[0] || extra[0]).code); } catch (e) {} /* 다음 전송 때 미리 열 첫 그룹 */

  const list = [...want.values()];
  const prog = (m) => { try { if (typeof window.__misProg === "function") window.__misProg(m); } catch (e) {} }; // 폰 로딩바 위 글 (자동 대기가 켤 때만)
  // 12/9 KM "발주전송 오류있으면 전송취소 버튼" → "보내는 중만 멈추기": 폰이 취소하면(자동 대기의 __misCancel) 다음 주문그룹을 열기 전·넣기 전에 멈춤. 이미 저장한 그룹은 그대로
  //  12/11 속도: 자동 대기(7~)가 뒤에서 지켜보다 세운 깃발(__misCancelNow)이 있으면 그것만 봄 — 예전엔 물어볼 때마다 시트를 읽어 2초씩 걸림(한 번 전송에 3번)
  const stopAsked = async () => { try { if (typeof window.__misCancelNow === "function") return !!window.__misCancelNow(); return typeof window.__misCancel === "function" && !!(await window.__misCancel()); } catch (e) { return false; } };
  let stopped = false;
  prog(`발주 ${list.length}개 확인 · MIS에 넣기 시작`);
  if (!auto && !origConfirm.call(W, `발주앱 오늘(${TODAY.slice(5)}) 발주 ${list.length}개를 MIS에 넣고 저장할까요?\n\n${list.map((w) => `${w.vendor ? "[" + w.vendor + "] " : ""}${w.name}  ${w.q}`).join("\n")}`)) return null;

  // 주문그룹 열기 → { rows, fresh }. fresh = 지금 줄이 '이번 조회로 새로 받은 줄'임을 확인함:
  //   ① 표의 줄 묶음(rows 배열)이 새것으로 바뀜(MIS가 응답을 받아 다시 채움) ② 조회 요청이 오가는 것을 봤고 오류 없이 끝남(끝나고 0.4초 조용)
  //   ③ 다른 그룹을 보다가 첫 줄이 이 그룹으로 바뀜(0.7초 뒤) ④ 묶음도 요청도 볼 수 없는 MIS면 예전처럼 시간으로(같은 그룹 3초)
  //  12/11: 예전엔 0.1초마다 보고 0.12초를 더 기다렸고, 같은 그룹을 다시 열 때(저장 확인)는 0.22초 뒤 그냥 읽어 '방금 화면에 넣은 줄'을 MIS 값으로 볼 수 있었음(조회가 실패·지연되면 저장 안 된 것을 저장됨으로 보고)
  //   → 같은 그룹은 ①·②로 확인될 때만 fresh. 끝까지(12초) 확인이 안 되면 fresh: false → 부른 쪽이 '저장 확인 못 함'으로 처리
  const tmF = { n: 0, ld: 0, sv: 0, how: [], re: 0 }; // 걸린 시간(ms): 주문그룹 n번 여는 데 ld · 저장을 기다린 데 sv · how = 그룹마다 무엇으로 확인했나 → 결과의 tm (실제 MIS에서 어느 신호가 먹는지 봄)
  const active = () => { try { return ($.active || 0) > 0; } catch (e) { return false; } };
  const rowsNow = () => g.datagrid("getRows") || [];
  const isGrp = (rows, code) => rows.length > 0 && (rows[0].CD_GROUP == null || String(rows[0].CD_GROUP) === code);
  const idOk = (() => { try { return rowsNow() === rowsNow(); } catch (e) { return false; } })(); /* 표가 같은 줄 묶음을 그대로 주는 MIS일 때만 '묶음이 바뀜'을 믿음 (매번 새 묶음을 주면 못 씀) */
  // MIS 요청이 성공·실패로 끝난 횟수 (jQuery 전역 이벤트 · 넣는 동안만 달아 둠): 실패로 끝난 조회를 '다 불러옴'으로 보지 않게
  const ax = { ok: 0, err: 0, on: false, doc: null };
  const axOn = () => { try { const d = $(W.document), f = d.on || d.bind; f.call(d, "ajaxSuccess.appfill", () => { ax.ok++; }); f.call(d, "ajaxError.appfill", () => { ax.err++; }); ax.doc = d; ax.on = true; } catch (e) {} };
  const axOff = () => { try { if (ax.doc) (ax.doc.off || ax.doc.unbind).call(ax.doc, ".appfill"); } catch (e) {} };
  let pre = pre0, idSeen = false;
  const loadGroup = async (code) => {
    const t0 = Date.now(), p = pre; pre = null;
    let before, ax0, sawAct = false, idle = 0, preWait = false, how = "";
    const search = () => { before = rowsNow(); ax0 = { ok: ax.ok, err: ax.err }; inEvent(() => W.fn_Search(code)); };
    if (p && t0 - p.at < 15e3) {
      if (p.code === code) { before = p.before; ax0 = { ok: -1, err: ax.err }; preWait = true; } /* 미리 열어 둔 그룹: 다시 부르지 않고 끝나길 기다림 (그 요청의 성공은 못 셌을 수 있음 → 오류만 봄) */
      else for (let t = 0; t < 100 && (active() || (rowsNow() === p.before && Date.now() - p.at < 3000)); t++) { await sleep(50); clickMessager(); } /* 다른 그룹을 미리 여는 중이면 끝난 뒤에 (두 조회가 겹치지 않게) */
    }
    if (before === undefined) search();
    const same = isGrp(before, code);
    for (let t = 0; t < 240 && !how; t++) {
      await sleep(50); clickMessager();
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
    if (how && how !== "0") await sleep(80);
    tmF.n++; tmF.ld += Date.now() - t0; tmF.how.push(how || "x");
    return { rows: rowsNow(), fresh: !!how };
  };
  // 저장 기다리기. 저장 요청이 오가는 것이 보였으면($.active) 끝나고 0.3초 조용할 때까지(적어도 0.5초), 안 보였으면 예전처럼 1.2초(알림창이 계속 뜨면 3초까지)
  //  요청이 아직 오가는 중이면 30초까지 더 기다림 — 저장이 끝나기 전에 다시 조회하면 저장 전 수량을 읽어 '안 들어감'으로 잘못 봄 (예전엔 길어도 3초 · 처음 고친 판은 6초)
  const waitSave = async () => {
    const t0 = Date.now(); let sawAct = active(), idle = 0;
    for (;;) {
      await sleep(50);
      const el = Date.now() - t0, act = active(), clicked = clickMessager() > 0;
      if (act) sawAct = true;
      if (act || clicked) idle = 0; else if (!idle) idle = Date.now();
      if (sawAct ? (idle && Date.now() - idle >= 300 && el >= 500) || el >= 30000 : (idle && el >= 1200) || el >= 3000) break;
    }
    tmF.sv += Date.now() - t0;
  };

  // KM 요청: 폰에서 확정하면 구글이 대신 넣는 기능을 만들려고, 주문 관련 요청(주소·보낸 값)만 기록해 끝에 파일로 저장
  //  응답 내용은 기록하지 않음. MIS는 매장 인터넷·VPN에서만 열려 구글 서버 방식은 못 써서 지금은 끔 (RECORD = false)
  const RECORD = false, rec = [], origAjax = $.ajax;
  if (RECORD) $.ajax = function (o) {
    if (o && /\/Odmn\//.test(String(o.url))) rec.push({ url: o.url, type: o.type, data: String(typeof o.data === "string" ? o.data : JSON.stringify(o.data)).slice(0, 4000) });
    return origAjax.apply(this, arguments);
  };
  W.__appFillRunning = true;
  const left = new Map(want), report = [], bad = [], keep = [], follow = [], known = {}, unsure = {}, adopt = {}; let done = 0;
  const knownPrev = db.misKnown && db.misKnown.date === TODAY && db.misKnown.q ? db.misKnown.q : null;
  const kOf = (code) => (knownPrev && code in knownPrev ? num(knownPrev[code]) : undefined);
  const unsurePrev = (db.misKnown && db.misKnown.date === TODAY && db.misKnown.u) || {}; /* 지난 전송에서 저장됐는지 확인하지 못한 품목 → MIS 값이 달라도 'MIS에서 직접 고침'으로 보지 않고 앱 값을 넣음 */
  const appOf = (code) => { const m = byCode.get(code); return m ? num((inp[m.name] || {}).o) : null; }; // 앱 품목이 아니면 null
  quiet(); axOn();
  try {
    // 온세물류·새싹농산·오늘 앱 업체 그룹을 열어 오늘 발주 품목을 넣음 (MIS에만 있는 수량은 세기만 함)
    for (const grp of [...order, ...extra]) {
      const main = MAIN.has(grp.name);
      if (!main && !left.size) break; // 찾을 품목이 남았을 때만 다른 그룹을 엶
      if (await stopAsked()) { stopped = true; break; }
      prog(`${grp.name} 주문그룹 여는 중`);
      const ld = await loadGroup(grp.code); let rows = ld.rows;
      if (!ld.fresh && rows.length) throw new Error(`${grp.name} 주문그룹을 새로 불러오지 못함 (MIS 응답 없음) → 다시 전송해 주세요`); /* 옛 줄을 보고 넣지 않음 */
      const here = [];
      left.forEach((w, code) => {
        let idx = rows.findIndex((r) => String(r.CD_ITEM) === code);
        if (idx < 0) for (const c of w.alt || []) { const j = rows.findIndex((r) => String(r.CD_ITEM) === c); if (j >= 0) { idx = j; byCode.set(c, byName.get(w.name)); break; } } /* 같은 품목의 다른 코드로 넣음 */
        if (idx >= 0) here.push({ idx, code, ...w });
      });
      here.forEach((h) => left.delete(h.code));
      // 11/28 KM "앱이 MIS를 따라가야지": 칸마다 MIS 값 · 앱 값 · 지난번 전송 때 둘이 맞춰진 값(misKnown)을 견줌
      //  MIS가 지난번 값과 다르면(오늘 처음이면 MIS에 이미 수량이 있으면) MIS에서 직접 넣은 것 → MIS를 따르고 앱 발주칸도 그 값으로(adopt)
      //  MIS가 지난번 그대로인데 앱이 다르면 앱에서 바꾼 것 → 앱 값을 넣음(앱에서 0으로 지운 것도 0으로). 앱 품목이 아닌 MIS 발주는 건드리지 않음
      const todo = [];
      rows.forEach((r, idx) => {
        const code = String(r.CD_ITEM ?? "");
        if (!code || code === "null" || code === "undefined") return;
        const mis = num(r.QT_ORDER), app = appOf(code), k = kOf(code), name = rowName(r);
        if (app == null) { if (mis > 0) keep.push(`[${grp.name}] ${name} ${mis}`); return; }
        const misMoved = unsurePrev[code] ? false : k === undefined ? mis > 0 : mis !== k;
        if (misMoved && mis !== app) { const nm = byCode.get(code).name; follow.push(`[${grp.name}] ${nm} MIS ${mis} (앱 ${app || 0} → ${mis})`); adopt[nm] = mis; return; }
        if (app !== mis) todo.push({ idx, code, q: app, name });
      });
      if (todo.length && (await stopAsked())) { stopped = true; here.forEach((h) => left.set(h.code, h)); break; } /* 넣기 전 → 이 그룹은 안 넣음 */
      if (todo.length) { const cur = rowsNow(); if (todo.some((h) => !cur[h.idx] || String(cur[h.idx].CD_ITEM) !== h.code)) throw new Error(`${grp.name} 표가 넣기 직전에 바뀜 (MIS 화면을 다른 곳에서 건드림) → 다시 전송해 주세요`); } /* 12/11: 줄 번호로 넣으므로, 그 줄이 살펴본 품목 그대로일 때만 넣음 (다른 품목 줄에 수량이 들어가지 않게) */
      let unver = false;
      if (todo.length) {
        prog(`${grp.name} ${todo.length}개 넣는 중`);
        // 사람이 칸에 입력한 것처럼: 편집 시작 → 값 넣기 → 편집 끝 (MIS가 금액·입고일 다시 계산)
        todo.forEach((h) => inEvent(() => {
          g.datagrid("beginEdit", h.idx);
          const ed = g.datagrid("getEditor", { index: h.idx, field: "QT_ORDER" });
          if (ed) { ed.actions.setValue(ed.target, h.q); g.datagrid("endEdit", h.idx); }
          else { g.datagrid("cancelEdit", h.idx); g.datagrid("updateRow", { index: h.idx, row: { QT_ORDER: h.q } }); }
        }));
        prog(`${grp.name} 저장 중`);
        inEvent(() => W.fn_Save());
        await waitSave();
        // 저장됐는지: 그룹을 다시 불러와 대조
        prog(`${grp.name} 저장 확인 중`);
        const v = await loadGroup(grp.code); rows = v.rows; unver = !v.fresh;
      }
      // 다시 불러온 줄을 확인하지 못했으면(MIS가 답을 안 줌) 넣은 품목 모두 '확인 못 함' — 화면에 넣어 둔 값을 MIS 값으로 읽고 '저장됨'으로 적지 않음
      const miss = unver ? todo.slice() : todo.filter((h) => { const r = rows.find((x) => String(x.CD_ITEM) === h.code); return !r || num(r.QT_ORDER) !== h.q; });
      miss.forEach((h) => bad.push(unver ? `[${grp.name}] ${h.name} 앱 ${h.q} / MIS 저장 확인 못 함 (다시 불러오기 실패 → MIS에서 확인 후 다시 전송)` : `[${grp.name}] ${h.name} 앱 ${h.q} / MIS ${(rows.find((x) => String(x.CD_ITEM) === h.code) || {}).QT_ORDER ?? "없음"}`));
      const skip = new Set(miss.map((h) => h.code)); skip.forEach((c) => { unsure[c] = 1; }); /* 확인 안 된 품목은 '맞춰진 값'에 안 넣음 (늦게 저장됐을 수도, 안 됐을 수도 → 다음 전송은 앱 값을 넣음) */
      rows.forEach((r) => { const c = String(r.CD_ITEM ?? ""); if (c && c !== "null" && c !== "undefined" && !skip.has(c)) known[c] = num(r.QT_ORDER); }); // 이번에 맞춰진 값 → 다음 전송 때 'MIS에서 바꿨나' 판단
      const missN = here.filter((h) => miss.some((m) => m.code === h.code)).length;
      if (here.length || todo.length) report.push(`${grp.name}: ${here.length - missN}/${here.length}개 저장${todo.length ? "" : " (이미 같음)"}${todo.some((h) => !h.q) ? ` · 앱에서 지운 ${todo.filter((h) => !h.q).length}개 0으로` : ""}`);
      if (here.length) { done += here.length - missN; prog(`${grp.name} 저장됨 · 전체 ${done}/${list.length}개`); }
    }
  } catch (e) {
    bad.push("중간에 멈춤: " + (e && e.message ? e.message : e));
  } finally {
    loud(); axOff(); W.__appFillRunning = false; $.ajax = origAjax;
  }

  if (RECORD && rec.length) {
    const a = W.document.createElement("a");
    a.href = W.URL.createObjectURL(new W.Blob([JSON.stringify({ groups, report, bad, rec }, null, 1)], { type: "text/plain" }));
    a.download = `mis_기록_${TODAY}.txt`; W.document.body.appendChild(a); a.click(); a.remove();
  }
  // "최근 15일동안 주문한 수량보다 많습니다"는 무시 (KM 요청). 저장 실패·시간·품목 확인 같은 안내만 보여줌
  const warn = [...new Set(notes.filter((m) => !/최근 15일/.test(m) && /확인하세요|없습니다|아닙니다|실패|오류/.test(m)))];
  const text = (
    (stopped ? `⏹ 전송 취소함 · 폰에서 멈춤\n저장된 그룹은 그대로, 남은 품목은 안 넣음\n\n` : "") +
    (stopped ? "" : bad.length || left.size ? "⚠ 확인 필요\n" + [...bad, ...(left.size ? [`MIS 주문그룹에서 못 찾은 품목 ${left.size}개 (아래)`] : [])].join("\n") + "\n\n" : "✓ 모두 저장됐어요\n\n") +
    report.join("\n") +
    (follow.length ? `\n\nMIS 기준으로 맞춤 ${follow.length}개 (MIS에서 직접 넣은 값 · 앱 발주칸도 이 값으로):\n${follow.join("\n")}` : "") +
    (keep.length ? `\n\n앱에 없는 품목의 MIS 발주 ${keep.length}개는 그대로 둠:\n${keep.join("\n")}` : "") +
    (left.size ? `\n\n${stopped ? "안 넣은 품목" : "MIS 주문그룹에서 못 찾은 품목"} ${left.size}개:\n${[...left.values()].map((w) => `${w.name} ${w.q}`).join("\n")}` : "") +
    (warn.length ? `\n\nMIS 안내:\n${warn.slice(0, 6).join("\n")}` : "") +
    (RECORD && rec.length ? `\n\n다운로드 폴더의 mis_기록_${TODAY}.txt 파일을 채팅에 보내 주세요 (폰 자동 입력 만들 때 씀).` : "")
  );
  return { ok: !stopped && !bad.length && !left.size, cancelled: stopped, text, saved: done, total: list.length, known, unsure, adopt, tm: { g: tmF.n, ld: Math.round(tmF.ld / 100) / 10, sv: Math.round(tmF.sv / 100) / 10, how: tmF.how.join("") + (idOk ? "" : "~") + (ax.on ? "" : "!") + (tmF.re ? "r" + tmF.re : "") } };
};
let called = false;
window.__misFill = (auto) => { called = true; return fill(auto); };
const run = () => fill(false).then((r) => { if (r) alert(r.text); }, (e) => alert("오류: " + (e && e.message ? e.message : e)));
if (/[?&]agent=1/.test((document.currentScript || {}).src || "")) return; // 자동 대기가 불러온 것
// 자동 대기가 켜졌던 탭에서 북마크를 눌러도 실행되게: 자동 대기가 바로 __misFill을 부르지 않으면 북마크로 보고 실행
if (window.__misAgentMode) { setTimeout(() => { if (!called) run(); }, 600); return; }
run();
})();
