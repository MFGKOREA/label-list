// MIS 매출 가져오기: 크롬 확장(GW Agent)이 매출 요청 때 MIS 첫 화면에 넣어 줌
//  salesPush.kind = "menu"면 메뉴별 매출현황을 하루씩 조회 → 시트 menuDay.날짜 = [{c 중분류, m 메뉴, q 수량}] (요일별 메뉴 쏠림 → 품목별 주말 배수)
//  매출정보관리 → 매출현황 → MiscellaneousReport → 조회일(salesPush.from ~ to) · 매장 1345090 · 일자별 → 조회
//  → 날짜별 Gross를 읽어 시트 forecast[날짜].act에 넣고 결과를 salesPush에 적음 (MIS에는 아무것도 저장하지 않음, 조회만)
//  어느 단계에서 막히면 그 화면의 칸 이름·표 머리글만 salesDiag에 적어 둠 → 고칠 때 씀 (확장은 다시 설치할 필요 없음)
(async () => {
  if (window.__misSalesBusy) return; window.__misSalesBusy = true; // 대기 창에서는 같은 페이지에서 여러 번 실행됨
  // 11/12 안정화: budget = 이 창에서 쓸 수 있는 시간(확장이 창을 연 지 12분이면 닫으므로 그 전에 스스로 마무리), q = 조회 하나를 기다리는 시간,
  //  settle = 요청이 끝난 뒤 결과가 비었다고 확정하기까지, emptyWait = 요청이 보이지 않을 때 빈 결과로 확정하기까지. (시험에서는 window.__salesTest로 줄여 씀)
  const T = Object.assign({ budget: 10 * 60e3, total: 11 * 60e3, q: 45e3, settle: 500, emptyWait: 2500, retry: [1500, 4000], reserve: 15e3 }, window.__salesTest || {});
  setTimeout(() => { window.__misSalesBusy = false; }, T.budget + 150e3);
  const API = "https://script.google.com/macros/s/AKfycbw56Q_Q3m0ZyZSHlAlRru2MZZ4-Lqj4tvfXFOfhH_YLi4HOiLn9Cj2yEbARK9LTk00t5Q/exec";
  const STORE = "1345090";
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
  const num = (v) => { const n = parseFloat(String(v ?? "").replace(/[,\s원]/g, "")); return isFinite(n) ? n : NaN; };
  // 합계 대조 (11/15 KM "합계는 한 번 더 맞춰 본다"): 읽은 줄을 더한 값과 화면의 합계 줄(또는 바닥 줄)을 맞춰 봄.
  //  지금은 다르면 결과 글에 ⚠로 알리기만 하고 저장은 그대로 (실제 화면에서 맞는지 본 뒤 막을지 정함). 합계 줄이 없으면 null
  const grandRow = (r) => { const vs = Object.values(r || {}).map((v) => String(v ?? "").trim()); return vs.some((v) => /합\s*계|총\s*계|^계$|^total$|grand\s*total/i.test(v)) && !vs.some((v) => /소\s*계/.test(v)); };
  const sumCheck = (rows, foot, field, isData) => {
    const tots = [...rows.filter(grandRow), ...(foot || []).filter((r) => r && typeof r === "object")].map((r) => num(r[field])).filter((v) => isFinite(v));
    if (!tots.length) return null;
    const t = tots.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a)); // 합계·평균 줄이 같이 있으면 큰 쪽이 합계
    const s = rows.filter(isData).reduce((a, r) => { const v = num(r[field]); return isFinite(v) ? a + v : a; }, 0);
    return { ok: Math.abs(s - t) <= Math.max(1, Math.abs(t) * 1e-3), table: Math.round(t), rows: Math.round(s) };
  };
  // 합계 대조를 "다르면 저장 안 함"으로 (11/15 KM "먼저 할 4가지 바로 진행" 6번 데이터 지킴이).
  //  실제 MIS 화면의 합계 줄이 맞게 읽히는지 첫 결과(11/16 아침)를 본 뒤 true로 바꿈. 그 전엔 알리기만(⚠).
  //  시험은 window.__sumBlock으로 켜고 끔
  const LABEL_API = (typeof window !== "undefined" && window.__labelApi) || "https://script.google.com/macros/s/AKfycbzEZuoBNiHYs_kkxODw3WEqmLALuTG4mpvzgncyehOkNQ2v-a4qusrm-dPH2iNne77LKw/exec"; // 한글표시사항 앱 매장모음(HUB) — 알림은 앱처럼 여기로 store:"suwon" (가게별 주소는 push_notice가 없음, 11/26 첫 시험) — 라인체크 X 알림 (11/26 KM)
  const SUM_BLOCK = typeof window !== "undefined" && typeof window.__sumBlock === "boolean" ? window.__sumBlock : false;
  // 가게 키: 확장이 넣어 줄 땐 주소의 k=, 북마크로 켤 땐 이 MIS 브라우저에 저장해 둔 값 (시트가 잠겨 있으면 필요)
  const KEY = (() => { let k = ""; try { k = new URL(document.currentScript.src).searchParams.get("k") || ""; } catch (e) {} try { if (k) localStorage.setItem("orderAppKey", k); else k = localStorage.getItem("orderAppKey") || ""; } catch (e) {} return k; })();
  const withKey = (u) => u + (KEY ? "&k=" + encodeURIComponent(KEY) : "");
  const get = async () => (await (await fetch(withKey(API + "?api=1&t=" + Date.now()))).json()).data || {};
  // 12/5 KM "데이터 불러오기 속도": 필요한 칸만 읽음(?keys=). 시트 전체(2.3MB)를 한 일에 서너 번 받던 것을 줄임. 옛 서버는 keys를 몰라 전체를 줌 → 그대로 씀
  const getK = async (keys) => (await (await fetch(withKey(API + "?api=1&keys=" + encodeURIComponent([].concat(keys).join(",")) + "&t=" + Date.now()))).json()).data || {};
  const dayKeys = (pre, from, to, n) => { const out = []; for (let x = from; x && to && x <= to && out.length < (n || 62); ) { out.push(pre + x); const t = new Date(x + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + 1); x = t.toISOString().slice(0, 10); } return out; };
  // 시트 쓰기: 응답(ok)을 확인하고, 안 되면 두 번 더 (예전엔 실패해도 모르고 "저장"으로 셌음)
  const call = async (body) => {
    let err;
    for (let t = 0; t <= T.retry.length; t++) {
      try { const r = await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ ...body, k: KEY }) }); const j = await r.json(); if (j && j.ok) return j.data || {}; err = new Error((j && j.error) || "시트 응답 오류"); }
      catch (e) { err = e; }
      if (t < T.retry.length) await sleep(T.retry[t]);
    }
    throw err;
  };
  const set = (key, value) => call({ action: "set", key, value });
  const merge = (key, patch) => call({ action: "merge", key, patch }); // 바뀐 칸만 (앱이 그새 덧붙인 요청·다른 칸을 덮지 않게)
  const ME = Math.random().toString(36).slice(2, 8);
  const frames = () => { const out = []; const walk = (w) => { try { void w.document.body; out.push(w); } catch (e) { return; } for (let i = 0; i < w.frames.length; i++) walk(w.frames[i]); }; walk(window.top); return out; };
  const visible = (el) => el && el.offsetParent !== null;
  // MIS 함수가 window.event를 보므로 그 프레임의 함수로 감싼 이벤트 안에서 누름 (mis.js와 같은 방법)
  const press = (W, el) => { const h = new W.Function("el", "return function () { el.click(); };")(el); W.document.addEventListener("x-sales", h); W.document.dispatchEvent(new W.Event("x-sales")); W.document.removeEventListener("x-sales", h); };
  const byText = (re, sel = ".tree-title, a, span, li, div, td, button, input[type=button]") => {
    for (const w of frames()) { const els = [...w.document.querySelectorAll(sel)].filter((e) => e.children.length === 0 && re.test((e.textContent || e.value || "").trim())); if (els.length) return { w, el: els[els.length - 1] }; }
    return null;
  };

  let job;
  try { job = (await getK("salesPush")).salesPush; } catch (e) { window.__misSalesBusy = false; return; }
  if (!job || job.status !== "pending") { window.__misSalesBusy = false; return; }
  try { await merge("salesPush", { status: "running", startAt: Date.now(), by: ME }); } catch (e) { window.__misSalesBusy = false; return; }
  await sleep(1000);
  try { const q = (await getK("salesPush")).salesPush || {}; if (q.by !== ME || q.id !== job.id) { window.__misSalesBusy = false; return; } } catch (e) { window.__misSalesBusy = false; return; }

  // 쓸 수 있는 시간: 요청한 지 얼마 안 됐으면(=PC가 바로 받음) 요청 시각부터 total(11분)까지, 오래된 요청(PC가 꺼져 있다 켜짐)이면 GW 로그인에 90초 썼다고 봄
  const sinceReq = Date.now() - (job.at || Date.now()), spent = sinceReq >= 0 && sinceReq < T.total ? sinceReq : 90e3;
  const BUDGET = Math.max(Math.min(60e3, T.budget), Math.min(T.budget, T.total - spent));
  const t0 = Date.now(), left = () => BUDGET - (Date.now() - t0);
  let step = "시작";
  const diag = {};
  const finish = async (ok, text, extra, noDiag) => {
    if (!ok && !noDiag) { // noDiag: 화면은 잘 읽었는데 일부러 안 넣은 경우(합계가 다름 등) — 막힌 화면 기록은 남기지 않음
      // 막힌 화면의 구조만 (표 머리글, 입력칸 이름, 앞 3줄)
      diag.at = new Date().toString(); diag.step = step;
      diag.frames = frames().map((w) => {
        const d = w.document, $ = w.jQuery, grids = [];
        if ($) d.querySelectorAll("table[id], div[id]").forEach((el) => { if (!$(el).data("datagrid")) return; const o = $(el).datagrid("options"); grids.push({ id: el.id, cols: [].concat(...(o.frozenColumns || []), ...(o.columns || [])).map((c) => `${c.field}=${String(c.title || "").replace(/<[^>]+>/g, "")}`), rows: ($(el).datagrid("getRows") || []).slice(0, 3) }); });
        const inputs = [...d.querySelectorAll("input, select")].filter((i) => i.type !== "password").map((i) => `${i.tagName.toLowerCase()}#${i.id || "-"}[${i.name || ""}].${(i.className || "").split(" ").slice(0, 3).join(".")}=${String(i.value).slice(0, 30)}`).slice(0, 40);
        const buttons = [...d.querySelectorAll("a, button, input[type=button], .l-btn-text")].map((b) => (b.textContent || b.value || "").trim()).filter((t) => t && t.length < 20).slice(0, 30);
        return { url: w.location.href.slice(0, 120), title: d.title, grids, inputs, buttons };
      });
      diag.tree = frames().flatMap((w) => { try { return [...w.document.querySelectorAll(".tree-title")].map((e) => e.textContent.trim()).filter((t) => /매출|메뉴|Report|Misc/i.test(t)); } catch (e) { return []; } }).slice(0, 40);
      diag.kind = job.kind || "gross";
      await set("salesDiag", diag).catch(() => {});
    }
    return { ok: !!ok, text, extra: extra || {} };
  };
  // 조회 결과 기다리기 (11/12): 표의 줄 목록이 새것으로 바뀌면 불러온 것. 요청이 다 끝났는데도 비어 있으면 "빈 결과"로 확정(휴무일 등),
  //  시간 안에 아무 변화가 없으면 null(못 받음). 다음 조회는 앞 요청이 다 끝난 뒤에만 보냄 → 늦게 온 앞 날짜 결과가 다음 날짜로 들어가는 일 방지
  const loader = ($, d) => {
    const grids = () => [...d.querySelectorAll("table[id], div[id]")].filter((el) => $(el).data("datagrid"));
    const raw = (g) => { try { return $(g).datagrid("getRows"); } catch (e) { return null; } };
    // 진행 중인 요청 수($.active). 화면에 늘 떠 있는 요청(세션 확인 등)이 있으면 그만큼은 빼고 봄 (처음 0.8초 동안의 가장 작은 값 = 바탕)
    let base = null;
    const rawActive = () => { try { return $.active || 0; } catch (e) { return 0; } };
    const calib = async () => { if (base !== null) return; let m = Infinity; for (let i = 0; i < 8; i++) { m = Math.min(m, rawActive()); await sleep(100); } base = m === Infinity ? 0 : m; };
    const active = () => Math.max(0, rawActive() - (base || 0));
    const idle = async (ms) => { await calib(); const t = Date.now(); while (active() > 0 && Date.now() - t < ms) await sleep(100); return active() === 0; };
    const refs = () => grids().map(raw);
    const awaitLoad = async (prev, ms) => {
      const t = Date.now(); let emptyAt = 0, saw = active() > 0, quietAt = 0;
      while (Date.now() - t < ms) {
        await sleep(120);
        const a = active(); if (a > 0) { saw = true; quietAt = 0; } else if (!quietAt) quietAt = Date.now();
        const gs = grids(), ch = gs.find((g, i) => raw(g) !== prev[i]);
        if (ch) {
          const rs = raw(ch) || [];
          if (rs.length) return { grid: ch, rows: rs };
          if (!emptyAt) emptyAt = Date.now();
          if (a === 0 && Date.now() - emptyAt >= (saw ? T.settle : T.emptyWait)) return { grid: ch, rows: [] };
        } else if (saw && a === 0 && quietAt && Date.now() - quietAt >= T.settle) {
          const g = gs.find((x) => (raw(x) || []).length) || gs[0]; // 요청은 끝났는데 줄 목록이 그대로(같은 목록을 고쳐 쓰는 화면): 지금 표를 결과로
          if (g) return { grid: g, rows: raw(g) || [] };
        }
      }
      return null;
    };
    return { grids, raw, idle, refs, awaitLoad };
  };
  let replaced = false; // 그새 다른 요청으로 바뀜(폰에서 다시 누름) → 하던 일을 멈추고 시트는 건드리지 않음
  let progAt = 0, progQ = Promise.resolve();
  const prog = (text) => { // 진행 상황을 폰에 (20초에 한 번, 조회를 막지 않게 뒤에서)
    if (Date.now() - progAt < (T.progEvery || 20e3)) return; progAt = Date.now();
    progQ = progQ.then(() => merge("salesPush", { prog: text, progAt: Date.now() })).then((d) => { if (d && d.salesPush && d.salesPush.id !== job.id) replaced = true; }, () => {});
  };

  async function runGross() {
  try {
    // 1) 메뉴: 매출정보관리 → 매출현황 → MiscellaneousReport
    //  보고서 화면 = 주소에 miscellaneous가 있거나, 왼쪽 메뉴·맨 위가 아닌 프레임 중 날짜칸(datebox)이 있는 곳
    //  (왼쪽 메뉴 프레임에도 "MiscellaneousReport" 글자가 있어서 글자로는 찾지 않음)
    step = "메뉴";
    const isMenu = (w) => { try { return !!w.document.querySelector(".tree-title") || /LeftFrame/i.test(w.location.href); } catch (e) { return true; } };
    const dateInputs = (w) => { try { const $w = w.jQuery; return $w ? [...w.document.querySelectorAll("input")].filter((i) => $w(i).data("datebox")) : []; } catch (e) { return []; } };
    const before = new Set(frames());
    const bodyHas = (w) => { try { return /miscellaneous/i.test(w.document.title + " " + (w.document.body ? w.document.body.innerText.slice(0, 3000) : "")); } catch (e) { return false; } };
    // 주소에 miscellaneous → 화면 글자에 miscellaneous + 날짜칸 → 메뉴를 누른 뒤 새로 생긴 프레임 중 날짜칸이 있는 곳
    const isReport = () => { const fs = frames().filter((w) => w !== window.top && !isMenu(w)); return fs.find((w) => /miscellaneous/i.test(w.location.href)) || fs.find((w) => bodyHas(w) && dateInputs(w).length) || fs.find((w) => !before.has(w) && dateInputs(w).length); };
    const waitFor = async (fn, ms) => { for (let k = 0; k < ms / 200; k++) { const r = fn(); if (r) return r; await sleep(200); } return null; };
    const clickTree = (re) => { const hit = byText(re, ".tree-title"); if (!hit) return false; hit.el.click(); hit.el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })); return true; };
    let R = isReport();
    for (let t = 0; t < 3 && !R; t++) {
      // 폴더는 펼쳐질 때까지(자식이 그려질 때까지) 기다린 뒤 다음 단계
      if (!byText(/^miscellaneous\s*report$/i, ".tree-title")) {
        if (!byText(/^매출현황$/, ".tree-title")) { clickTree(/^매출정보관리$/); await waitFor(() => byText(/^매출현황$/, ".tree-title"), 3000); }
        clickTree(/^매출현황$/); await waitFor(() => byText(/^miscellaneous\s*report$/i, ".tree-title"), 3000);
      }
      clickTree(/^miscellaneous\s*report$/i);
      R = await waitFor(isReport, 8000);
    }
    if (!R) return finish(false, "MiscellaneousReport 메뉴를 못 열었어요");
    // 보고서 프레임이 다 그려질 때까지
    for (let k = 0; k < 60 && !(R.jQuery && dateInputs(R).length); k++) { await sleep(250); R = isReport() || R; }
    const $ = R.jQuery, d = R.document;
    if (!$) return finish(false, "보고서 화면에 jQuery가 없어요");

    // 2) 조회일: datebox 2개 (시작·끝). 화면에 있던 값의 모양(2026-10-25 / 20261025)에 맞춰 넣음
    step = "조회일";
    const dbs = [...d.querySelectorAll("input")].filter((i) => $(i).data("datebox"));
    const fmt = (iso, like) => (/^\d{8}$/.test(like) ? iso.replace(/-/g, "") : /^\d{4}\.\d\d\.\d\d$/.test(like) ? iso.replace(/-/g, ".") : /^\d{4}\/\d\d\/\d\d$/.test(like) ? iso.replace(/-/g, "/") : iso);
    if (dbs.length >= 2) {
      const like = $(dbs[0]).datebox("getValue") || "";
      $(dbs[0]).datebox("setValue", fmt(job.from, like)); $(dbs[1]).datebox("setValue", fmt(job.to, like));
    } else {
      const ds = [...d.querySelectorAll("input")].filter((i) => /^\d{4}[-./]?\d\d[-./]?\d\d$/.test(i.value));
      if (ds.length < 2) return finish(false, "조회일 칸을 못 찾았어요");
      ds[0].value = fmt(job.from, ds[0].value); ds[1].value = fmt(job.to, ds[1].value);
    }

    // 3) 매장: 이미 1345090이 잡혀 있으면 그대로, 아니면 매장 코드 칸에 넣음
    step = "매장";
    const all = [...d.querySelectorAll("input")];
    if (!all.some((i) => String(i.value).includes(STORE))) {
      const code = all.find((i) => /store|stor|shop|cd_?str|cd_?shop|매장/i.test(i.id + i.name) && !/nm|name/i.test(i.id + i.name));
      if (!code) return finish(false, "매장 칸을 못 찾았어요 (돋보기로 고르는 방식이면 조정 필요)");
      if ($(code).data("textbox")) $(code).textbox("setValue", STORE); else code.value = STORE;
    }

    // 4) 옵션: 일자별
    step = "일자별";
    const daily = [...d.querySelectorAll("input[type=radio], input[type=checkbox]")].find((i) => { const l = (i.id && d.querySelector(`label[for="${i.id}"]`)) || i.closest("label") || i.nextSibling; return /일자별/.test((l && l.textContent) || i.value || ""); });
    if (daily) { if (!daily.checked) daily.click(); }
    else {
      const sel = [...d.querySelectorAll("select")].find((s) => [...s.options].some((o) => /일자별/.test(o.text)));
      if (sel) { sel.value = [...sel.options].find((o) => /일자별/.test(o.text)).value; sel.dispatchEvent(new Event("change", { bubbles: true })); if ($(sel).data("combobox")) $(sel).combobox("setValue", sel.value); }
      else { const cb = [...d.querySelectorAll("input")].find((i) => $(i).data("combobox") && ($(i).combobox("getData") || []).some((o) => /일자별/.test(JSON.stringify(o)))); if (!cb) return finish(false, "옵션 '일자별'을 못 찾았어요"); const o = $(cb).combobox("getData").find((x) => /일자별/.test(JSON.stringify(x))); $(cb).combobox("select", o[$(cb).combobox("options").valueField]); }
    }

    // 5) 조회
    step = "조회";
    const btn = [...d.querySelectorAll("a, button, input[type=button], span.l-btn-text")].find((b) => /^조\s*회$/.test((b.textContent || b.value || "").trim()));
    if (!btn) return finish(false, "조회 버튼을 못 찾았어요");
    const L = loader($, d);
    await L.idle(T.q);
    let hit = null;
    for (let t = 0; t < 2 && !(hit && hit.rows.length); t++) { // 결과가 안 오면 한 번 더 누름 (예전엔 10초만 기다리고 포기)
      const prev = L.refs();
      press(R, btn.closest("a, button, input") || btn);
      hit = await L.awaitLoad(prev, T.q);
      if (!hit) await L.idle(T.q);
    }
    if (!hit) { const g = L.grids().find((x) => (L.raw(x) || []).length); if (g) hit = { grid: g, rows: L.raw(g) }; } // 변화를 못 봤어도 표에 결과가 있으면 그걸로 (예전 방식)
    if (!hit) return finish(false, `조회 결과가 ${Math.round(T.q / 1000)}초 안에 안 나왔어요 (MIS가 느리거나 멈춤)`);
    if (!hit.rows.length) return finish(false, `조회 결과가 비어 있어요 (${job.from} ~ ${job.to})`);

    // 6) 날짜 칸·Gross 칸 찾기 (표가 여러 개인 화면이면 날짜·Gross 칸이 다 있는 표를 고름)
    step = "읽기";
    const title = (c) => String(c.title || "").replace(/<[^>]+>/g, "").trim();
    // 날짜 칸: 칸 전체가 날짜 하나일 때만 (뒤에 "~ 10/24 합계" 같은 글이 붙은 합계 행은 날짜로 안 봄)
    const toIso = (v) => { const s = String(v ?? "").trim(); let m = /^(\d{4})[-./]?(\d\d)[-./]?(\d\d)(?:\s*\([^)]*\)|\s*[월화수목금토일])?$/.exec(s); if (m) return `${m[1]}-${m[2]}-${m[3]}`; m = /^(\d\d?)[-./](\d\d?)(?:\s*\([^)]*\)|\s*[월화수목금토일])?$/.exec(s); if (m) return `${job.to.slice(0, 4)}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`; return null; };
    const isTotal = (r) => Object.values(r).some((v) => /합계|소계|총계|^계$|total|~/i.test(String(v ?? "").trim()));
    // Gross 칸: "Gross Sales"가 먼저, 수량·건수·비율 칸은 제외
    const bad = (c) => /qty|수량|건수|율|%|cnt|count|net|순|할인/i.test(title(c) + " " + c.field);
    let rows = hit.rows, cols = null, dateCol, grossCol, gUsed = hit.grid;
    for (let t = 0; t < 8 && !(dateCol && grossCol); t++) { // 다른 표가 조금 늦게 채워질 수 있어 2초까지 다시 봄
      for (const g of [hit.grid, ...L.grids().filter((x) => x !== hit.grid && (L.raw(x) || []).length)]) {
        const o = $(g).datagrid("options"), cs = [].concat(...(o.frozenColumns || []), ...(o.columns || [])).filter((c) => c.field), rs = L.raw(g) || [];
        const dc = cs.find((c) => /일자|날짜|date|영업일/i.test(title(c) + c.field) && rs.some((r) => toIso(r[c.field]))) || cs.find((c) => rs.length && rs.filter((r) => toIso(r[c.field])).length >= Math.min(2, rs.length));
        const gc = cs.find((c) => /gross\s*sales/i.test(title(c) + " " + c.field)) || cs.find((c) => /gross/i.test(title(c) + " " + c.field) && !bad(c)) || cs.find((c) => /총\s*매출|매출\s*합계|매출액/.test(title(c)) && !bad(c));
        if (!cols || (dc && gc)) { rows = rs; cols = cs; dateCol = dc; grossCol = gc; gUsed = g; }
        if (dc && gc) break;
      }
      if (!(dateCol && grossCol)) await sleep(250);
    }
    if (!dateCol || !grossCol) return finish(false, `날짜·Gross 칸을 못 찾았어요 (머리글: ${(cols || []).map(title).join(", ").slice(0, 200)})`);
    // 이 매장 Total Sales·순매출 칸도 같은 화면에서 읽어 둠 (Gross 옆, 11/14 KM). PL 보드가 그록봇 전 매장 수집분과 합쳐 씀. 발주 계산엔 안 씀
    const totalCol = cols.find((c) => /total\s*sales/i.test(title(c) + " " + c.field)) || cols.find((c) => /토탈\s*세일즈/.test(title(c)));
    const netCol = cols.find((c) => /net\s*sales/i.test(title(c) + " " + c.field)) || cols.find((c) => /순\s*매출/.test(title(c)));
    const got = {}, tot = {}, net = {}, dup = [];
    rows.forEach((r) => { if (isTotal(r)) return; const dt = toIso(r[dateCol.field]), v = num(r[grossCol.field]); if (!dt || dt < job.from || dt > job.to || !(v > 0)) return; if (dt in got) dup.push(dt); got[dt] = Math.round(v); if (totalCol) { const x = num(r[totalCol.field]); if (x > 0) tot[dt] = Math.round(x); } if (netCol) { const x = num(r[netCol.field]); if (x > 0) net[dt] = Math.round(x); } });
    if (dup.length) return finish(false, `같은 날짜가 두 번 나와요 (${[...new Set(dup)].map((d) => d.slice(5)).join(", ")}) · 옵션이 '일자별'인지 확인`);
    if (!Object.keys(got).length) return finish(false, `${title(grossCol)} 값이 없어요 (${job.from} ~ ${job.to})`);
    // 합계 대조: 날짜 줄(기간 밖 포함, 화면에 보인 것 전부)의 Gross 합 = 화면 합계 줄?
    const chk = sumCheck(rows, (() => { try { return $(gUsed).datagrid("getFooterRows") || []; } catch (e) { return []; } })(), grossCol.field, (r) => !isTotal(r) && !!toIso(r[dateCol.field]));
    // 11/12 KM: kind "now" = 오늘 지금까지 Gross만 보기. 영업 중 값이라 Forecast 실제 칸(학습)에는 넣지 않고 결과 글에만 적음
    //  1.11.0: 같은 값을 시트 nowSales = { at, day, gross } 에도 둠 → 폰·피클·대시보드가 매출현황 화면을 다시 열지 않고 오늘 Gross를 바로 읽음 (학습엔 안 씀)
    if (job.kind === "now") { const v = got[job.to] || 0; await set("nowSales", { at: Date.now(), day: job.to, gross: v, by: "gw-agent" }).catch(() => {}); return finish(true, `${job.to.slice(5).replace("-", "/")} 지금까지 Gross ${v.toLocaleString("ko-KR")}원 (${new Date().toTimeString().slice(0, 5)} 조회 · 학습엔 안 씀)`, { now: v, nowAt: Date.now() }); }
    // 말이 안 되는 값이면 안 씀: 하루 Gross가 10만 원 미만·1억 초과, 또는 기존 값의 1/3~3배 밖
    const all0 = (await getK(["forecast", "closeDay", "closeChk"])) || {}, fc0 = all0.forecast || {}; // 1.18.0: 한 번만 읽어 아래 마감 수집 대조에도 씀 · 12/5: 그 칸들만
    const odd = Object.entries(got).filter(([dt, v]) => { const old = num((fc0[dt] || {}).act); return v < 1e5 || v > 1e8 || (old > 0 && (v / old > 3 || v / old < 1 / 3)); });
    if (odd.length) return finish(false, `값이 이상해서 안 넣었어요 (${odd.map(([dt, v]) => `${dt.slice(5)} ${Math.round(v / 1e4).toLocaleString("ko-KR")}만`).join(", ")}) · 칸 "${title(grossCol)}"가 맞는지 확인`);
    if (SUM_BLOCK && chk && !chk.ok) return finish(false, `합계가 달라서 안 넣었어요 (표 합계 ${Math.round(chk.table / 1e4).toLocaleString("ko-KR")}만 · 읽은 날 합 ${Math.round(chk.rows / 1e4).toLocaleString("ko-KR")}만) · MIS 화면 확인`, { chk }, true);

    // 7) 앱 Forecast 실제 칸에 넣기 (MIS 값이 기준: 비었거나 다르면 바꿈)
    step = "저장";
    // 원 단위까지 MIS 값으로 맞추되, 알림에는 빈 칸을 채운 날과 1만 원 넘게 달랐던 날만
    const patch = {}, filled = [], diff = []; let n = 0;
    const man = (v) => `${Math.round(v / 1e4).toLocaleString("ko-KR")}만`, md = (dt) => dt.slice(5).replace("-", "/");
    Object.entries(got).forEach(([dt, v]) => {
      const cur = fc0[dt] || {}, old = num(cur.act);
      if (old === v) return;
      if (!(old > 0)) filled.push(`${md(dt)} ${man(v)}`); else if (Math.abs(old - v) >= 1e4) diff.push(`${md(dt)} ${man(old)}→${man(v)}`);
      patch[dt] = fc0[dt] ? { act: String(v) } : { fc: "", act: String(v) }; n++;
    });
    if (n) await merge("forecast", patch);
    // 이 매장 Total Sales·순매출을 forecast.<날짜>.total/net 에 (발주앱은 안 읽음. PL 보드·그록봇이 이 매장분으로 가져감)
    const tpatch = {}; let tn = 0;
    Object.keys(got).forEach((dt) => { const cur = fc0[dt] || {}, e = {}; if (tot[dt] && num(cur.total) !== tot[dt]) e.total = String(tot[dt]); if (net[dt] && num(cur.net) !== net[dt]) e.net = String(net[dt]); if (Object.keys(e).length) { tpatch[dt] = e; tn++; } });
    if (tn) await merge("forecast", tpatch);
    // 1.18.0 마감 수집 (12/5 KM "정확성"): 밤(문 닫은 뒤)에 읽은 그날 Gross는 closeDay에 남기고, 다음 날 이후 같은 날을 다시 읽으면 확정값과 견줘 closeChk(최근 30일)에 적음
    //  11/18 21:51에 읽은 값(424.6만)이 확정값(430.7만)보다 6만 원 적었음 → 밤 값이 확정인지 날마다 재서 보여 줌. 다르면 그날 메뉴·Set도 같은 창에서 다시 읽음(closeRedo)
    try {
      const kday = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), all = all0;
      if (job.close && got[job.to] > 0) await set("closeDay", { day: job.to, at: Date.now(), gross: got[job.to], total: tot[job.to] || null, net: net[job.to] || null, ok: 0 });
      else {
        const cd = all.closeDay || {};
        if (cd.day && !cd.ok && cd.day < kday && got[cd.day] > 0) {
          const fin = got[cd.day], diff = fin - (+cd.gross || 0), log = Array.isArray(all.closeChk) ? all.closeChk.filter((e) => e && e.day !== cd.day) : [];
          await set("closeDay", { ...cd, ok: 1, final: fin, diff, fAt: Date.now() });
          await set("closeChk", log.concat([{ day: cd.day, night: +cd.gross || 0, final: fin, diff, nAt: cd.at || null, fAt: Date.now() }]).slice(-30));
          if (diff !== 0) closeRedo.push(cd.day);
        }
      }
    } catch (e) {} // 기록이 안 돼도 Gross 저장은 그대로
    const parts = [filled.length ? `채움 ${filled.join(", ")}` : "", diff.length ? `고침 ${diff.join(", ")}` : ""].filter(Boolean);
    const warn = chk && !chk.ok ? ` · ⚠ 합계 다름 (표 합계 ${man(chk.table)} · 읽은 날 합 ${man(chk.rows)}, MIS 화면 확인)` : "";
    return finish(true, `${Object.keys(got).length}일 확인${parts.length ? " · " + parts.join(" · ") : " · 모두 같음"}${totalCol ? ` · Total Sales ${tn}일` : " · Total Sales 칸 없음"}${warn}`, { col: title(grossCol), totalCol: totalCol ? title(totalCol) : null, netCol: netCol ? title(netCol) : null, days: Object.keys(got).length, chk });
  } catch (e) {
    return finish(false, `${step}에서 멈춤: ${e && e.message ? e.message : e}`);
  }
  }

  // ---------- 메뉴별 매출현황: 하루씩 조회 ----------
  async function runMenu() {
    try {
      step = "메뉴별 메뉴";
      const isMenu = (w) => { try { return !!w.document.querySelector(".tree-title") || /LeftFrame/i.test(w.location.href); } catch (e) { return true; } };
      const dateInputs = (w) => { try { const $w = w.jQuery; return $w ? [...w.document.querySelectorAll("input")].filter((i) => $w(i).data("datebox")) : []; } catch (e) { return []; } };
      const waitFor = async (fn, ms) => { for (let k = 0; k < ms / 200; k++) { const r = fn(); if (r) return r; await sleep(200); } return null; };
      const clickTree = (re) => { const hit = byText(re, ".tree-title"); if (!hit) return false; hit.el.click(); hit.el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })); return true; };
      const MENU_RE = /^메뉴\s*별\s*매출\s*(현황)?$/;
      const before = new Set(frames());
      const bodyHas = (w) => { try { return /메뉴\s*별\s*매출/.test(w.document.title + " " + (w.document.body ? w.document.body.innerText.slice(0, 3000) : "")); } catch (e) { return false; } };
      const isReport = () => { const fs = frames().filter((w) => w !== window.top && !isMenu(w)); return fs.find((w) => /menu/i.test(w.location.pathname) && dateInputs(w).length) || fs.find((w) => bodyHas(w) && dateInputs(w).length) || fs.find((w) => !before.has(w) && dateInputs(w).length); };
      let R = null;
      for (let t = 0; t < 3 && !R; t++) {
        if (!byText(MENU_RE, ".tree-title")) {
          if (!byText(/^매출현황$/, ".tree-title")) { clickTree(/^매출정보관리$/); await waitFor(() => byText(/^매출현황$/, ".tree-title"), 3000); }
          clickTree(/^매출현황$/); await waitFor(() => byText(MENU_RE, ".tree-title"), 3000);
        }
        if (!clickTree(MENU_RE)) break;
        R = await waitFor(isReport, 8000);
      }
      if (!R) return finish(false, "메뉴별 매출현황 메뉴를 못 열었어요");
      for (let k = 0; k < 60 && !(R.jQuery && dateInputs(R).length); k++) { await sleep(250); R = isReport() || R; }
      const $ = R.jQuery, d = R.document;
      if (!$) return finish(false, "메뉴별 매출현황 화면에 jQuery가 없어요");
      const fmt = (iso, like) => (/^\d{8}$/.test(like) ? iso.replace(/-/g, "") : /^\d{4}\.\d\d\.\d\d$/.test(like) ? iso.replace(/-/g, ".") : /^\d{4}\/\d\d\/\d\d$/.test(like) ? iso.replace(/-/g, "/") : iso);
      const dbs = () => [...d.querySelectorAll("input")].filter((i) => $(i).data("datebox"));
      if (dbs().length < 2) { step = "조회일"; return finish(false, "메뉴별 매출현황 조회일 칸을 못 찾았어요"); }
      const all = [...d.querySelectorAll("input")];
      if (!all.some((i) => String(i.value).includes(STORE))) {
        const code = all.find((i) => /store|stor|shop|cd_?str|cd_?shop|매장/i.test(i.id + i.name) && !/nm|name/i.test(i.id + i.name));
        if (!code) { step = "매장"; return finish(false, "메뉴별 매출현황 매장 칸을 못 찾았어요"); }
        if ($(code).data("textbox")) $(code).textbox("setValue", STORE); else code.value = STORE;
      }
      const btn = [...d.querySelectorAll("a, button, input[type=button], span.l-btn-text")].find((b) => /^조\s*회$/.test((b.textContent || b.value || "").trim()));
      if (!btn) { step = "조회"; return finish(false, "메뉴별 매출현황 조회 버튼을 못 찾았어요"); }
      const grids = () => [...d.querySelectorAll("table[id], div[id]")].filter((el) => $(el).data("datagrid"));
      const title = (c) => String(c.title || "").replace(/<[^>]+>/g, "").trim();
      const isTotal = (r) => Object.values(r).some((v) => /합계|소계|총계|^계$|total/i.test(String(v ?? "").trim()));
      // 날짜 목록: from ~ to 중 시트에 아직 없는 날만 (force면 다)
      //  1.17.0 (11/17 KM 1번): job.today = 1이면 오늘 지금까지 중간값 → 완결된 하루 기록(menuDay.날짜)이 아니라 menuNow 에 둠.
      //   영업 중 값이라 학습(요일별 메뉴 쏠림 → 품목별 주말 배수)의 하루 기록에 섞지 않고, 매시간 덮어씀
      // 11/16~17 새 POS 첫날들은 소분류(분류 이름)를 메뉴로 읽었음 → 그렇게 저장된 날은 없는 날로 보고 다시 받음 (머리글에 메뉴명 칸이 있는데 메뉴로 소분류를 씀)
      const badMenuDay = (v, day) => !!(v && !(v.h && v.h.q === "002") && (v.h ? v.h.menu === "소분류" && (v.h.cols || []).some((c) => /메뉴\s*명/.test(String(c))) : day >= "2026-11-16")); // 11/16은 머리글 기록 전에 받음
      const today = !!job.today;
      const keyOf = (day) => (today ? "menuNow" : "menuDay." + day);
      const have = today || job.force ? {} : await getK(dayKeys("menuDay.", job.from, job.to)); // 12/5: 그 날들 칸만 (오늘 중간값·force는 안 봄)
      const days = [];
      if (today) days.push(job.to || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10));
      else for (let x = job.from; x <= job.to; ) { if (job.force || (job.redo || []).includes(x) || !have[keyOf(x)] || badMenuDay(have[keyOf(x)], x)) days.push(x); const t = new Date(x + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + 1); x = t.toISOString().slice(0, 10); }
      const L = loader($, d);
      let saved = 0; const empty = [], failed = [], saveErr = [], chkBad = []; let rem = [], hung = false;
      // 시트 저장은 뒤에서 차례로 (하루 저장에 2~4초 → 조회를 막지 않게). 실패한 날은 따로 모음
      let saveQ = Promise.resolve();
      let rowsN = 0; // 오늘 중간값이면 화면에 "몇 가지 메뉴"인지 적기 위해
      const save = (day, rows, h) => {
        const v = today ? { at: Date.now(), day, partial: 1, rows, ...(h ? { h } : {}) } : h ? { at: Date.now(), rows, h } : { at: Date.now(), rows };
        saveQ = saveQ.then(() => set(keyOf(day), v)).then(() => { saved++; if (today) rowsN = rows.length; }, () => { saveErr.push(day); });
      };
      const readDay = async (day) => {
        step = "조회 " + day;
        if (!(await L.idle(T.q))) return "busy"; // 앞 조회가 아직 안 끝남 → 이 날은 나중에
        const like = $(dbs()[0]).datebox("getValue") || "";
        $(dbs()[0]).datebox("setValue", fmt(day, like)); $(dbs()[1]).datebox("setValue", fmt(day, like));
        // 11/20 (어사이드가 MIS 화면 스크립트를 읽음): 조회구분 콤보 #selCD_SEARCH 001 = 소분류(기본값, 화면이 열릴 때마다 001), 002 = 메뉴별, 003 = 대표메뉴별.
        //  새 POS(11/16~)는 001이면 분류 줄만 옴(메뉴 이름 없음 → menuProbe leafN 0). 조회 누르기 전에 002로 맞춤
        const m002 = (() => { try { const el = d.querySelector("#selCD_SEARCH"); if (!el || !$(el).data("combobox")) return false; if ($(el).combobox("getValue") !== "002") $(el).combobox("setValue", "002"); return $(el).combobox("getValue") === "002"; } catch (e) { return false; } })();
        const prev = L.refs();
        press(R, btn.closest("a, button, input") || btn);
        const hit = await L.awaitLoad(prev, T.q);
        if (!hit) return "timeout";
        if (!hit.rows.length) return "empty"; // 그날 판매 없음(휴무)
        // 조회구분 002(메뉴별) 표: 평평한 표, sort 0 = 전체 합계(MG합계) · 1 = 중분류 소계(cd_menu 빈칸) · 2 = 메뉴 줄(cd_menu 있음).
        //  메뉴 줄: nm_type1 대분류 · nm_type2 중분류 · nm_type3 메뉴 긴 이름(머리글은 "소분류") · nm_type4 POS 짧은 이름 · Inquiry_Qty 수량. 소계 줄을 세면 두 번 셈
        const allRows = (() => { try { const a = hit.grid && $(hit.grid).datagrid("getData"); return (a && a.rows) || hit.rows; } catch (e) { return hit.rows; } })();
        if (m002 && allRows.some((r) => r && "cd_menu" in r && "sort" in r)) {
          step = "읽기 " + day;
          const qOf = (r) => num("Inquiry_Qty" in r ? r.Inquiry_Qty : r.qty);
          const leaf = allRows.filter((r) => String(r.sort) === "2" && String(r.cd_menu ?? "").trim());
          const tot = allRows.find((r) => String(r.sort) === "0");
          const rows2 = [];
          leaf.forEach((r) => { const m = String(r.nm_type3 ?? "").trim(), q = qOf(r); if (!m || !(q > 0)) return; rows2.push({ c: [r.nm_type1, r.nm_type2].map((x) => String(x ?? "").trim()).filter(Boolean).join(">"), m, s: String(r.nm_type4 ?? "").trim(), q }); });
          if (!leaf.length) { await set("menuProbe", { at: Date.now(), day, q: "002", n: allRows.length, sorts: [...new Set(allRows.map((r) => String(r.sort ?? "")))].slice(0, 10), keys: Object.keys(allRows[0] || {}).slice(0, 30) }).catch(() => {}); return "noname"; }
          if (!rows2.length) return "empty";
          // 합계 대조: 메뉴 줄 수량 합(0·마이너스 포함) = 합계 줄(sort 0)
          if (tot) { const a = leaf.reduce((t, r) => t + (qOf(r) || 0), 0), b = qOf(tot); if (isFinite(b) && Math.abs(a - b) > 0.5) { chkBad.push(day); if (SUM_BLOCK) return "chk"; } }
          save(day, rows2, { q: "002", menu: "메뉴(nm_type3)", cat: "대분류>중분류", n: leaf.length }); return "ok";
        }
        const grid = hit.grid, isTree = (() => { try { return !!$(grid).data("treegrid"); } catch (e) { return false; } })();
        const o = (() => { try { return isTree ? $(grid).treegrid("options") : $(grid).datagrid("options"); } catch (e) { return $(grid).datagrid("options"); } })(), cols = [].concat(...(o.frozenColumns || []), ...(o.columns || [])).filter((c) => c.field);
        const TT = (c) => title(c) + " " + c.field;
        const qtyCol = cols.find((c) => /판매\s*수량/.test(title(c))) || cols.find((c) => /수량|qty/i.test(TT(c)) && !/금액|율|%|amt/i.test(TT(c)));
        // 11/18 KM "포스기 변경으로 카테고리 / 메뉴명": 새 POS 표 = 대분류 | 중분류 | 소분류(Soup·Salad 같은 분류) | 메뉴코드 | 메뉴명(S).
        //  예전 표는 소분류 칸이 메뉴 이름이었음 → 메뉴명 칸이 있으면 그것을 먼저, 분류는 그 바로 위(소분류). 없으면 예전대로 소분류 = 메뉴, 중분류 = 분류.
        const nameCol = cols.find((c) => /메뉴\s*명/.test(title(c)));
        const menuCol = nameCol || cols.find((c) => /^소분류$/.test(title(c))) || cols.find((c) => /메뉴|menu|상품명|품목명/i.test(TT(c)) && !/코드|code|cd_|분류/i.test(TT(c)));
        const catCol = (nameCol && cols.find((c) => /^소분류$/.test(title(c)))) || cols.find((c) => /^중분류$/.test(title(c)) && c !== menuCol) || cols.find((c) => /분류|구분|cat/i.test(TT(c)) && c !== menuCol && !/코드|code|cd_/i.test(TT(c)));
        step = "읽기 " + day;
        if (!qtyCol || !menuCol) throw new Error(`메뉴·수량 칸을 못 찾았어요 (머리글: ${cols.map(title).join(", ").slice(0, 200)})`);
        // 11/19 KM "메뉴 불러오기가 판매 없음으로 뜸, 16일부터 POS 바뀜": 새 화면은 분류(대·중·소분류) 줄 아래에 메뉴 줄이 자식으로 달린 표(treegrid)일 수 있음
        //  → getRows(맨 위 분류 줄만) 대신 getData를 자식까지 펼쳐 읽고, 메뉴 줄에 분류 칸이 비어 있으면 부모 줄의 분류를 이어받음
        const flat = []; const walk = (a, pc) => (a || []).forEach((r) => { const c = catCol ? String(r[catCol.field] ?? "").trim() || pc : ""; flat.push({ r, c }); walk(r.children, c); });
        try { if (isTree) walk($(grid).treegrid("getData"), ""); } catch (e) {}
        if (!flat.length) hit.rows.forEach((r) => { flat.push({ r, c: catCol ? String(r[catCol.field] ?? "").trim() : "" }); (r.children || []).length && walk(r.children, catCol ? String(r[catCol.field] ?? "").trim() : ""); });
        // 11/19 menuProbe: 새 화면 줄 217개(평평한 표, 분류 소계 줄 + 메뉴 줄)인데 메뉴명(S) 칸(nm_type4) 값이 메뉴 줄에 없었음 →
        //  메뉴코드가 있는 줄(메뉴 줄)에서 메뉴명 칸이 비면, 그 줄들에서 글자이고 값이 가장 여러 가지인 칸(nm·name·menu 이름 우선, 분류 칸 제외)을 메뉴 이름으로 씀
        const codeCol = cols.find((c) => /메뉴\s*코드/.test(title(c))) || cols.find((c) => /cd_?menu/i.test(c.field));
        let mKey = menuCol.field;
        if (codeCol) {
          const leaf = flat.filter(({ r }) => String(r[codeCol.field] ?? "").trim());
          if (leaf.length && !leaf.some(({ r }) => String(r[mKey] ?? "").trim())) {
            const skip = new Set(cols.filter((c) => /분류/.test(title(c))).map((c) => c.field).concat([codeCol.field, qtyCol.field]));
            const cand = {}; leaf.forEach(({ r }) => Object.entries(r).forEach(([k, v]) => { if (k === "children" || skip.has(k)) return; const t = String(v ?? "").trim(); if (!t || /^[\d.,\-%:\s]+$/.test(t)) return; (cand[k] = cand[k] || new Set()).add(t); }));
            const best = Object.keys(cand).sort((a, b) => (/nm|name|menu/i.test(b) - /nm|name|menu/i.test(a)) || cand[b].size - cand[a].size)[0];
            if (best && cand[best].size >= Math.min(3, leaf.length)) mKey = best;
          }
        }
        const rows = [];
        flat.forEach(({ r, c }) => { if (isTotal(r)) return; if (codeCol && mKey !== menuCol.field && !String(r[codeCol.field] ?? "").trim()) return; const m = String(r[mKey] ?? "").trim(), q = num(r[qtyCol.field]); if (!m || !(q > 0)) return; rows.push({ c, m, q }); });
        if (!rows.length) {
          // 줄은 있는데 메뉴 이름이 하나도 없으면 "판매 없음"이 아니라 화면을 못 읽은 것 → 머리글·처음 몇 줄을 menuProbe에 남기고 실패로(다음에 다시 읽음). 이름·숫자만, 매장 밖 정보 없음
          if (flat.length) { await set("menuProbe", { at: Date.now(), day, tree: isTree, n: flat.length, cols: cols.map((c) => `${c.field}=${title(c)}`).slice(0, 30), menu: title(menuCol), rows: flat.slice(0, 4).map(({ r }) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== "children").map(([k, v]) => [k, String(v ?? "").slice(0, 30)]))),
            leafN: codeCol ? flat.filter(({ r }) => String(r[codeCol.field] ?? "").trim()).length : -1, leaf: (codeCol ? flat.filter(({ r }) => String(r[codeCol.field] ?? "").trim()) : flat.slice(-4)).slice(0, 4).map(({ r }) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== "children").map(([k, v]) => [k, String(v ?? "").slice(0, 30)]))),
            sorts: [...new Set(flat.map(({ r }) => String(r.sort ?? "")))].slice(0, 10), mKey, kids: flat.slice(0, 8).map(({ r }) => (r.children || []).length) }).catch(() => {}); return "noname"; }
          return "empty";
        }
        // 합계 대조: 메뉴 줄 수량 합(0·마이너스 줄 포함) = 화면 합계 줄 수량?
        const ck = sumCheck(flat.map((x) => x.r).filter((r) => !codeCol || mKey === menuCol.field || String(r[codeCol.field] ?? "").trim()), (() => { try { return $(grid).datagrid("getFooterRows") || []; } catch (e) { return []; } })(), qtyCol.field, (r) => !isTotal(r) && !!String(r[mKey] ?? "").trim());
        if (ck && !ck.ok) { chkBad.push(day); if (SUM_BLOCK) return "chk"; } // 켜져 있으면 그날은 저장 안 함 (다음에 다시 읽음)
        save(day, rows, { cols: cols.map((c) => title(c) || c.field).slice(0, 30), menu: title(menuCol), cat: catCol ? title(catCol) : "" }); return "ok"; // h: 표 머리글 (11/17 새 POS 첫날 메뉴 이름이 분류 이름으로 옴 — 어느 칸에 메뉴 이름이 있는지 보려고)
      };
      try {
        const again = []; let stuck = 0;
        for (let i = 0; i < days.length && !replaced; i++) {
          if (left() < T.q + T.reserve) { rem = days.slice(i); break; } // 시간이 다 돼 가면 여기까지만 (남은 날은 다시 누르면 이어서)
          const r = await readDay(days[i]);
          if (r === "empty") empty.push(days[i]); else if (r !== "ok" && r !== "chk") again.push(days[i]);
          if (r === "ok" || r === "empty" || r === "chk" || r === "noname") stuck = 0; // noname: 화면은 답했는데 메뉴 이름을 못 읽음(멈춘 게 아님)
          else if (++stuck >= 2) { hung = true; failed.push(...again.splice(0)); rem = days.slice(i + 1); break; } // 두 번 연달아 응답 없음 = MIS가 멈춤 → 남은 날을 하나하나 기다리지 않고 바로 알림
          prog(`${i + 1}/${days.length}일`);
        }
        for (const day of again) { // 못 받은 날은 한 번 더
          if (replaced || left() < T.q + T.reserve) { failed.push(day); continue; }
          const r = await readDay(day);
          if (r === "empty") empty.push(day); else if (r !== "ok" && r !== "chk") failed.push(day);
        }
      } finally { await saveQ.catch(() => {}); }
      const md = (x) => x.slice(5).replace("-", "/"), bad = [...new Set([...failed, ...saveErr])].sort();
      const text = (today ? `메뉴 판매(오늘) ${saved ? `지금까지 ${rowsN}가지 메뉴 저장` : "아직 판매 없음 (영업 전이거나 화면에 아직 안 나옴)"}` : `메뉴 판매 ${saved}일 저장`) + (empty.length ? ` · 판매 없음 ${empty.map(md).join(", ")}` : "") + (hung ? " · MIS가 응답하지 않아 멈췄어요" : "") + (bad.length ? ` · 못 받은 날 ${bad.map(md).join(", ")} (다시 누르면 그날만 받아요)` : "") +
        (rem.length ? ` · 남은 ${rem.length}일은 다시 누르면 이어서 받아요` : "") + (days.length ? "" : " · 새로 받을 날 없음") +
        (chkBad.length ? ` · ⚠ 합계 다른 날 ${chkBad.sort().map(md).join(", ")} (${SUM_BLOCK ? "저장 안 함, " : ""}MIS 화면 확인)` : "");
      if (bad.length) { step = failed.length ? "조회 " + failed[0] : "시트 저장"; return finish(false, text, { days: saved, bad: bad.length, more: rem.length, chkBad: chkBad.length, ...(today ? { rows: rowsN } : {}) }); }
      return finish(true, text, { days: saved, more: rem.length, chkBad: chkBad.length, ...(today ? { rows: rowsN } : {}) });
    } catch (e) {
      return finish(false, `${step}에서 멈춤: ${e && e.message ? e.message : e}`);
    }
  }

  // ---------- MIS 메뉴 살펴보기 (11/13, kind "scout") ----------
  //  왼쪽 메뉴의 "이름만" 읽어 시트 gwScout에 둠 (화면을 열거나 자료를 읽지 않음). 어느 화면에서 발주·입고 내역을 받을 수 있는지 알아보는 첫 단계
  //  접힌 폴더는 펼침 단추(.tree-hit)나 트리 기능(expand)으로만 폄. 메뉴 이름(.tree-title)은 누르지 않음 = 화면이 열리지 않음
  async function runScout() {
    try {
      step = "메뉴 찾기";
      const trees = () => frames().filter((w) => { try { return !!w.document.querySelector(".tree-title"); } catch (e) { return false; } });
      for (let k = 0; k < 75 && !trees().length; k++) await sleep(200);
      if (!trees().length) return finish(false, "MIS 왼쪽 메뉴를 못 찾음");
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
      for (let round = 0; round < 12 && left() > T.reserve && !replaced; round++) {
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
      if (!menus.length) return finish(false, "MIS 메뉴 이름을 못 읽음");
      step = "시트 저장";
      await set("gwScout", { at: Date.now(), n: menus.length, how, menus });
      return finish(true, `MIS 메뉴 ${menus.length}개 이름을 읽음`, { n: menus.length });
    } catch (e) {
      return finish(false, `${step}에서 멈춤: ${e && e.message ? e.message : e}`);
    }
  }

  // ---------- 시간대별 매출현황 살펴보기 (11/13, kind "hour") ----------
  //  실제 화면을 아직 못 봐서, 첫 버전은 "열 이름과 앞 몇 줄"만 읽어 시트 hourProbe에 둔다(이 매장 자료라 값도 둠).
  //  이걸 보고 날짜별·시간대별 Gross를 뽑는 읽기를 mis-sales.js에 맞춘 뒤, 매일 Forecast 확인과 같이 어제 것을 모은다.
  //  화면은 열지만 조회만 한다. 저장·확정 단추는 누르지 않는다.
  async function runHour() {
    try {
      step = "시간대별 메뉴";
      const isMenu = (w) => { try { return !!w.document.querySelector(".tree-title") || /LeftFrame/i.test(w.location.href); } catch (e) { return true; } };
      const dateInputs = (w) => { try { const $w = w.jQuery; return $w ? [...w.document.querySelectorAll("input")].filter((i) => $w(i).data("datebox")) : []; } catch (e) { return []; } };
      const waitFor = async (fn, ms) => { for (let k = 0; k < ms / 200; k++) { const r = fn(); if (r) return r; await sleep(200); } return null; };
      const clickTree = (re) => { const hit = byText(re, ".tree-title"); if (!hit) return false; hit.el.click(); hit.el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })); return true; };
      const HOUR_RE = /^시간\s*대?\s*별\s*매출\s*(현황)?$/;
      const before = new Set(frames());
      const bodyHas = (w) => { try { return /시간\s*대?\s*별\s*매출/.test(w.document.title + " " + (w.document.body ? w.document.body.innerText.slice(0, 3000) : "")); } catch (e) { return false; } };
      const isReport = () => { const fs = frames().filter((w) => w !== window.top && !isMenu(w)); return fs.find((w) => bodyHas(w) && dateInputs(w).length) || fs.find((w) => !before.has(w) && dateInputs(w).length); };
      let R = null;
      for (let t = 0; t < 3 && !R; t++) {
        if (!byText(HOUR_RE, ".tree-title")) {
          if (!byText(/^매출현황$/, ".tree-title")) { clickTree(/^매출정보관리$/); await waitFor(() => byText(/^매출현황$/, ".tree-title"), 3000); }
          clickTree(/^매출현황$/); await waitFor(() => byText(HOUR_RE, ".tree-title"), 3000);
        }
        if (!clickTree(HOUR_RE)) break;
        R = await waitFor(isReport, 8000);
      }
      if (!R) return finish(false, "시간대별매출현황 메뉴를 못 열었어요");
      for (let k = 0; k < 60 && !(R.jQuery && dateInputs(R).length); k++) { await sleep(250); R = isReport() || R; }
      const $ = R.jQuery, d = R.document;
      if (!$) return finish(false, "시간대별매출현황 화면에 jQuery가 없어요");
      // 날짜: from(어제-41) ~ to(어제) → 요일별 곡선을 다시 그릴 만큼 (한 번 조회로 기간 전체가 날짜 행으로 옴)
      step = "조회일";
      const fmt = (iso, like) => (/^\d{8}$/.test(like) ? iso.replace(/-/g, "") : /^\d{4}\.\d\d\.\d\d$/.test(like) ? iso.replace(/-/g, ".") : /^\d{4}\/\d\d\/\d\d$/.test(like) ? iso.replace(/-/g, "/") : iso);
      const dbs = [...d.querySelectorAll("input")].filter((i) => $(i).data("datebox"));
      if (dbs.length < 2) return finish(false, "시간대별매출현황 조회일 칸을 못 찾았어요");
      const to = job.to, from = (() => { const t = new Date(to + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() - 41); return t.toISOString().slice(0, 10); })();
      const like = $(dbs[0]).datebox("getValue") || "";
      $(dbs[0]).datebox("setValue", fmt(from, like)); $(dbs[1]).datebox("setValue", fmt(to, like));
      step = "매장";
      const all = [...d.querySelectorAll("input")];
      if (!all.some((i) => String(i.value).includes(STORE))) { const code = all.find((i) => /store|stor|shop|cd_?str|cd_?shop|매장/i.test(i.id + i.name) && !/nm|name/i.test(i.id + i.name)); if (code) { if ($(code).data("textbox")) $(code).textbox("setValue", STORE); else code.value = STORE; } }
      // 일자별 옵션이 있으면 켬 (날짜 행으로 받기)
      const daily = [...d.querySelectorAll("input[type=radio], input[type=checkbox]")].find((i) => { const l = (i.id && d.querySelector(`label[for="${i.id}"]`)) || i.closest("label"); return /일자별|일별/.test((l && l.textContent) || i.value || ""); });
      if (daily && !daily.checked) daily.click();
      step = "조회";
      const btn = [...d.querySelectorAll("a, button, input[type=button], span.l-btn-text")].find((b) => /^조\s*회$/.test((b.textContent || b.value || "").trim()));
      if (!btn) return finish(false, "시간대별매출현황 조회 버튼을 못 찾았어요");
      const L = loader($, d);
      await L.idle(T.q);
      let hit = null;
      for (let t = 0; t < 2 && !(hit && hit.rows.length); t++) { const prev = L.refs(); press(R, btn.closest("a, button, input") || btn); hit = await L.awaitLoad(prev, T.q); if (!hit) await L.idle(T.q); }
      if (!hit) { const g = L.grids().find((x) => (L.raw(x) || []).length); if (g) hit = { grid: g, rows: L.raw(g) }; }
      if (!hit || !hit.rows.length) return finish(false, "시간대별매출현황 조회 결과가 비어 있어요");
      step = "읽기";
      const title = (c) => String(c.title || "").replace(/<[^>]+>/g, "").trim();
      // 날짜(SALES_DT) + 시간칸(AM_11..AM_23)이 다 있는 표를 고름
      const HF = ["AM_11","AM_12","AM_13","AM_14","AM_15","AM_16","AM_17","AM_18","AM_19","AM_20","AM_21","AM_22","AM_23"]; // AM_11=~12시 … AM_23=~24시
      const ENDS = [12,13,14,15,16,17,18,19,20,21,22]; // 22시까지 (23·24시는 22로 접음)
      let rows = null, dcol = null, gub = null, cols = null;
      for (const g of L.grids()) {
        const o = $(g).datagrid("options"), cs = [].concat(...(o.frozenColumns || []), ...(o.columns || [])).filter((c) => c.field), rs = L.raw(g) || [];
        if (!rs.length) continue;
        const dc = cs.find((c) => /SALES_DT|일자|날짜|date/i.test(c.field + title(c)) && rs.some((r) => /^\d{4}[-./]?\d\d[-./]?\d\d/.test(String(r[c.field] || ""))));
        const hasHour = HF.filter((f) => cs.some((c) => c.field === f)).length >= 10;
        const gb = cs.find((c) => /GUBUN|구분/i.test(c.field + title(c)));
        if (dc && hasHour) { rows = rs; dcol = dc; gub = gb; cols = cs; break; }
      }
      if (!rows) return finish(false, `시간대별 날짜·시간칸을 못 찾았어요 (머리글: ${(L.grids()[0] ? ($(L.grids()[0]).datagrid("options").columns || [[]]).flat().map(title).join(",") : "").slice(0,150)})`);
      // Gross 행만, 날짜별 시간칸을 요일 묶음(wd/sat/sun)으로 모음
      const toIso = (v) => { const m = /^(\d{4})[-./]?(\d\d)[-./]?(\d\d)/.exec(String(v || "")); return m ? `${m[1]}-${m[2]}-${m[3]}` : null; };
      const grp = { wd: {}, sat: {}, sun: {} }, cnt = { wd: 0, sat: 0, sun: 0 };
      let lo = "9999", hi = "0";
      rows.forEach((r) => {
        if (gub && !/gross/i.test(String(r[gub.field] || ""))) return;
        const dt = toIso(r[dcol.field]); if (!dt) return;
        const tot = HF.reduce((a, f) => a + (num(r[f]) || 0), 0); if (!(tot > 0)) return;
        const wd = new Date(dt + "T00:00:00Z").getUTCDay(), key = wd === 0 ? "sun" : wd === 6 ? "sat" : "wd";
        cnt[key]++; if (dt < lo) lo = dt; if (dt > hi) hi = dt;
        HF.forEach((f, i) => { const end = 12 + i; const e = end > 22 ? 22 : end; grp[key][e] = (grp[key][e] || 0) + (num(r[f]) || 0); });
      });
      if (cnt.wd < 10) return finish(false, `시간대별 평일 자료가 적어요 (평일 ${cnt.wd}일) · 기간을 늘려 다시`);
      const build = (g) => { const per = ENDS.map((e) => g[e] || 0), tot = per.reduce((a, b) => a + b, 0); if (!(tot > 0)) return null; let run = 0; const cum = per.map((v) => { run += v; return Math.round((run / tot) * 1e4) / 1e4; }); cum[cum.length - 1] = 1; return cum; };
      const cur = {}; ["wd","sat","sun"].forEach((k) => { const c = build(grp[k]); if (c) cur[k] = { n: cnt[k], ends: ENDS, cum: c }; });
      // 안전장치: 각 곡선이 0→1로 단조 증가인지. 아니면 hourShare를 건드리지 않고 멈춤
      const okCurve = (c) => c && c.cum.length === ENDS.length && c.cum.every((v, i) => v >= 0 && v <= 1 && (i === 0 || v >= c.cum[i - 1] - 1e-9)) && c.cum[c.cum.length - 1] === 1;
      if (!okCurve(cur.wd)) return finish(false, "시간대별 곡선이 이상해서 안 바꿨어요 (평일)");
      step = "저장";
      const prev = (await getK("hourShare")).hourShare || {};
      const next = { ...prev, from: lo, to: hi, note: prev.note || "시간대별 매출(Gross) 누적 비율. ends[k]시까지의 누적 비율 cum[k]. wd=월~금, sat, sun", src: "GW Agent 시간대별 조회", at: Date.now() };
      ["wd","sat","sun"].forEach((k) => { if (okCurve(cur[k])) next[k] = cur[k]; });
      await set("hourShare", next);
      return finish(true, `시간대별 비율 새로 만듦 (${lo.slice(5)}~${hi.slice(5)} · 평일 ${cnt.wd}·토 ${cnt.sat}·일 ${cnt.sun}일)`, { from: lo, to: hi, n: cnt.wd + cnt.sat + cnt.sun });
    } catch (e) {
      return finish(false, `${step}에서 멈춤: ${e && e.message ? e.message : e}`);
    }
  }

  // ---------- 주문현황 (11/13 KM, kind "orders") ----------
  //  이 매장 주문현황을 기간으로 조회해서 날짜별 발주를 시트 misOrder.날짜 = { at, rows: [{ code, name, qty, unit, deliv }] } 에 둠 (이 매장 자료, 조회만).
  //  앱은 그날 앱에 발주 기록이 없을 때만 이걸 입고로 씀 → MIS에 직접 넣은 발주도 앎 (10/30·11/2·11/7·11/10·11/11이 빠져 예상 재고 32%가 틀어졌음)
  //  메뉴 경로: 주문정보관리 › 주문등록(폴더) › 주문현황. "주문등록"은 폴더이자 발주 입력 화면 이름이라 글자로 누르지 않고 펼침으로만 엶
  async function runOrders() {
    try {
      step = "주문현황 메뉴";
      const isMenu = (w) => { try { return !!w.document.querySelector(".tree-title") || /LeftFrame/i.test(w.location.href); } catch (e) { return true; } };
      const dateInputs = (w) => { try { const $w = w.jQuery; return $w ? [...w.document.querySelectorAll("input")].filter((i) => $w(i).data("datebox")) : []; } catch (e) { return []; } };
      const waitFor = async (fn, ms) => { for (let k = 0; k < ms / 200; k++) { const r = fn(); if (r) return r; await sleep(200); } return null; };
      const STAT_RE = /^주문\s*현황$/;
      const trees = () => frames().filter((w) => { try { return !!w.document.querySelector(".tree-title"); } catch (e) { return false; } });
      // 접힌 폴더 펴기 (펼침 단추·트리 기능만, 메뉴 이름은 안 누름)
      const expandAll = async () => { for (let round = 0; round < 6 && !byText(STAT_RE, ".tree-title"); round++) { let did = 0; for (const w of trees()) { let hits = []; try { hits = [...w.document.querySelectorAll(".tree-hit.tree-collapsed")]; } catch (e) {} for (const h of hits) { let ok = false; try { const $w = w.jQuery, node = h.closest(".tree-node"), root = $w && $w.fn && $w.fn.tree && node ? $w(h).closest("ul.tree") : null; if (root && root.length) { root.tree("expand", node); ok = true; } } catch (e) {} if (!ok) { try { press(w, h); ok = true; } catch (e) {} } if (ok) did++; } } if (!did) break; await sleep(700); } };
      const before = new Set(frames());
      const bodyHas = (w) => { try { return /주문\s*현황/.test(w.document.title + " " + (w.document.body ? w.document.body.innerText.slice(0, 2000) : "")); } catch (e) { return false; } };
      const isReport = () => { const fs = frames().filter((w) => w !== window.top && !isMenu(w)); return fs.find((w) => bodyHas(w) && dateInputs(w).length) || fs.find((w) => !before.has(w) && dateInputs(w).length); };
      let R = null;
      for (let t = 0; t < 3 && !R; t++) {
        if (!byText(STAT_RE, ".tree-title")) await expandAll();
        const hit = byText(STAT_RE, ".tree-title"); if (!hit) break;
        hit.el.click(); hit.el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
        R = await waitFor(isReport, 8000);
      }
      if (!R) return finish(false, "주문현황 메뉴를 못 열었어요");
      for (let k = 0; k < 60 && !(R.jQuery && dateInputs(R).length); k++) { await sleep(250); R = isReport() || R; }
      const $ = R.jQuery, d = R.document;
      if (!$) return finish(false, "주문현황 화면에 jQuery가 없어요");
      step = "조회일";
      /* 12/14 KM "2시35분쯤 한번 MIS 읽어서 앱에 대조 반영": kind "ordtoday" = 오늘 주문현황(마감 14:30 뒤). 오늘 하루만 저장하되,
         조회가 제대로 됐는지 보려고 앞 6일까지 같이 조회함(다른 날에 줄이 있어야 '오늘 발주 없음'을 믿음). misOrderScan(아침 15일 읽기의 끝날)은 안 건드림 */
      const tdy = job.kind === "ordtoday", kstDay = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
      const to = tdy ? (/^\d{4}-\d\d-\d\d$/.test(job.to || "") ? job.to : kstDay) : job.to, from = (!tdy && job.from) || (() => { const t = new Date(to + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() - (tdy ? 6 : 14)); return t.toISOString().slice(0, 10); })();
      const fmt = (iso, like) => (/^\d{8}$/.test(like) ? iso.replace(/-/g, "") : /^\d{4}\.\d\d\.\d\d$/.test(like) ? iso.replace(/-/g, ".") : /^\d{4}\/\d\d\/\d\d$/.test(like) ? iso.replace(/-/g, "/") : iso);
      const dbs = [...d.querySelectorAll("input")].filter((i) => $(i).data("datebox"));
      if (dbs.length >= 2) { const like = $(dbs[0]).datebox("getValue") || ""; $(dbs[0]).datebox("setValue", fmt(from, like)); $(dbs[1]).datebox("setValue", fmt(to, like)); }
      else if (dbs.length === 1) { const like = $(dbs[0]).datebox("getValue") || ""; $(dbs[0]).datebox("setValue", fmt(to, like)); }
      step = "매장";
      const all = [...d.querySelectorAll("input")];
      if (!all.some((i) => String(i.value).includes(STORE))) { const code = all.find((i) => /store|stor|shop|cd_?str|cd_?shop|매장/i.test(i.id + i.name) && !/nm|name/i.test(i.id + i.name)); if (code) { if ($(code).data("textbox")) $(code).textbox("setValue", STORE); else code.value = STORE; } }
      step = "조회";
      const btn = [...d.querySelectorAll("a, button, input[type=button], span.l-btn-text")].find((b) => /^조\s*회$/.test((b.textContent || b.value || "").trim()));
      if (!btn) return finish(false, "주문현황 조회 버튼을 못 찾았어요");
      const L = loader($, d);
      await L.idle(T.q);
      let hit = null;
      for (let t = 0; t < 2 && !(hit && hit.rows.length); t++) { const prev = L.refs(); press(R, btn.closest("a, button, input") || btn); hit = await L.awaitLoad(prev, T.q); if (!hit) await L.idle(T.q); }
      if (!hit) { const g = L.grids().find((x) => (L.raw(x) || []).length); if (g) hit = { grid: g, rows: L.raw(g) }; }
      step = "읽기";
      const title = (c) => String(c.title || "").replace(/<[^>]+>/g, "").trim();
      const totalOf = (g) => { try { const d = $(g).datagrid("getData") || {}; return +d.total || 0; } catch (e) { return 0; } };
      // 쪽 나눔 표면 한 쪽(보통 20~50줄)만 읽히므로 한 쪽에 다 보이게 바꿔 다시 불러옴 (조회만)
      for (const g of L.grids()) {
        try {
          const o = $(g).datagrid("options"), t = totalOf(g), n0 = (L.raw(g) || []).length;
          if (!o.pagination || !(t > n0)) continue;
          step = "전체 쪽 불러오기"; const n = Math.min(5000, t), pg = $(g).datagrid("getPager");
          pg.pagination({ pageSize: n, pageList: [...new Set([...(o.pageList || []), n])] }); pg.pagination("select", 1);
          for (let k = 0; k < 100 && (L.raw(g) || []).length < n; k++) await sleep(200);
          await L.idle(T.q);
        } catch (e) {}
      }
      step = "읽기";
      // 열 이름만 남김. 원본 줄(rows)은 저장하지 않는다 — 주문자(NM_USER) 같은 직원 이름이 들어 있어서다(11/14 보안). misOrder엔 품목명만 저장
      const probe = L.grids().map((g) => { const o = $(g).datagrid("options"), cs = [].concat(...(o.frozenColumns || []), ...(o.columns || [])).filter((c) => c.field); return { id: g.id || "", cols: cs.map((c) => `${c.field}=${title(c)}`), n: (L.raw(g) || []).length, total: totalOf(g), paged: !!o.pagination }; });
      await set("orderProbe", { at: Date.now(), from, to, grids: probe });
      if (!hit || !hit.rows.length) { if (tdy) await set("misOrderToday", { at: Date.now(), day: to, n: 0, none: 1 }); return finish(true, `주문현황 ${from.slice(5)}~${to.slice(5)} 조회 결과 없음`, { days: 0 }); }
      // 열 찾기: 품목코드 · 수량 · 주문일(없으면 입고예정일) · 품목명 · 단위 · 입고(납품)예정일
      const toIso = (v) => { const m = /^(\d{4})[-./]?(\d\d)[-./]?(\d\d)/.exec(String(v ?? "").trim()); return m ? `${m[1]}-${m[2]}-${m[3]}` : null; };
      let use = null;
      for (const g of L.grids()) {
        const o = $(g).datagrid("options"), cs = [].concat(...(o.frozenColumns || []), ...(o.columns || [])).filter((c) => c.field), rs = L.raw(g) || [];
        if (!rs.length) continue;
        const f = (re, bad) => cs.find((c) => re.test(title(c) + " " + c.field) && !(bad && bad.test(title(c) + " " + c.field)));
        const code = f(/품목\s*코드|상품\s*코드|ITEM_?CD|GOODS_?CD|PROD_?CD|CD_?ITEM|CD_?GOODS/i);
        const qty = f(/주문\s*수량|발주\s*수량|ORD_?QTY|QTY_?ORD|수량|QTY/i, /단가|금액|AMT|PRICE|합계/i);
        const od = f(/주문\s*일|발주\s*일|ORD_?DT|DT_?ORD|일자/i, /입고|납품|배송|DLV|IN_?DT/i);
        const dd = f(/입고|납품|배송|DLV|IN_?DT/i);
        const name = f(/품목\s*명|상품\s*명|ITEM_?NM|GOODS_?NM|NM_?ITEM|NM_?GOODS/i), unit = f(/단위|UNIT/i, /단가/i); const cust = f(/거래처\s*명|NM_?CUST/i); // 11/16 KM "유한락스는 온세물류" — 업체(거래처명)도 남김(직원 이름 아님)
        if (code && qty && (od || dd)) { use = { rs, code, qty, od: od || dd, dd, name, unit, cust, all: !(o.pagination && totalOf(g) > rs.length) }; break; }
      }
      if (!use) return finish(false, `주문현황 열을 못 찾았어요 (머리글: ${probe.map((g) => g.cols.join(",")).join(" | ").slice(0, 300)})`);
      const by = new Map();
      use.rs.forEach((r) => { const dt = toIso(r[use.od.field]), q = num(r[use.qty.field]), c = String(r[use.code.field] ?? "").trim(); if (!dt || !c || !(q > 0) || dt < from || dt > to) return; if (!by.has(dt)) by.set(dt, []);
        by.get(dt).push({ code: c, name: use.name ? String(r[use.name.field] ?? "").trim().slice(0, 60) : "", qty: q, unit: use.unit ? String(r[use.unit.field] ?? "").trim().slice(0, 10) : "", deliv: use.dd && use.dd !== use.od ? toIso(r[use.dd.field]) : null, ...(use.cust && r[use.cust.field] ? { v: String(r[use.cust.field]).trim().slice(0, 30) } : {}) }); });
      step = "시트 저장";
      if (tdy) { /* 오늘 것만: 줄이 있으면 그대로, 없으면 마감 뒤이고 다른 날 줄이 읽혔을 때만 '발주 없음' */
        const rows = by.get(to) || [], cut = Date.now() >= Date.parse(to + "T14:30:00+09:00");
        if (rows.length || (cut && use.all && use.od !== use.dd && by.size)) await set("misOrder." + to, { at: Date.now(), rows });
        await set("misOrderToday", { at: Date.now(), day: to, n: rows.length, fin: cut ? 1 : 0 });
        return finish(true, `오늘 주문현황 ${to.slice(5)} · 발주 ${rows.length}줄${cut ? " (마감 뒤 · 앱 입고예정에 MIS 값 씀)" : " (마감 전이라 아직 바뀔 수 있음)"}`, { days: rows.length ? 1 : 0 });
      }
      let saved = 0; for (const [dt, rows] of [...by].sort()) { await set("misOrder." + dt, { at: Date.now(), rows }); saved++; }
      // 다 읽었고(쪽 나눔 없음) 주문일 칸이 있으면, 기간 안에서 발주가 없던 날도 "발주 없음"으로 남김 (앱이 그날 입고를 '모름' 대신 '없음'으로 앎). 오늘은 아직 더 시킬 수 있어 뺌
      let empty = 0;
      if (use.all && use.od !== use.dd && by.size) {
        const yest = (() => { const d = new Date(Date.now() + 9 * 3600e3 - 864e5); return d.toISOString().slice(0, 10); })();
        for (let d = from; d <= to && d <= yest; d = new Date(Date.parse(d + "T00:00:00Z") + 864e5).toISOString().slice(0, 10)) if (!by.has(d)) { await set("misOrder." + d, { at: Date.now(), rows: [] }); empty++; }
      }
      await set("misOrderScan", { at: Date.now(), from, to, days: saved, empty, all: use.all ? 1 : 0, byDeliv: use.od === use.dd ? 1 : 0 });
      return finish(true, `주문현황 ${from.slice(5)}~${to.slice(5)} · ${saved}일 발주 ${[...by.values()].reduce((a, x) => a + x.length, 0)}줄 저장`, { days: saved });
    } catch (e) {
      return finish(false, `${step}에서 멈춤: ${e && e.message ? e.message : e}`);
    }
  }

  // ---------- 입고현황 (11/14 KM, kind "recv") ----------
  //  이 매장 입고현황을 기간으로 조회해서 날짜별로 실제 받은 양을 시트 misRecv.날짜 = { at, rows: [{ code, name, qty, unit }] } 에 둠 (이 매장 자료, 조회만).
  //  앱은 발주(주문)만 알고 실제로 받은 날·양을 몰라 예상 재고 오차의 약 2/3가 입고 구간에서 났음(11/14 되돌려 보기) → 받은 날·양으로 입고를 바로잡는 데 씀
  //  메뉴 경로: 매입정보관리 › 입고관리(폴더) › 입고현황. 옆의 "입고등록"은 입고 입력 화면이라 절대 누르지 않음(폴더는 펼침 단추로만 엶)
  //  원본 줄은 저장하지 않음(입고자 같은 직원 이름이 있을 수 있음). 열 이름만 recvProbe에, 품목코드·품목명·수량·단위만 misRecv에
  async function runRecv() {
    try {
      step = "입고현황 메뉴";
      const isMenu = (w) => { try { return !!w.document.querySelector(".tree-title") || /LeftFrame/i.test(w.location.href); } catch (e) { return true; } };
      const dateInputs = (w) => { try { const $w = w.jQuery; return $w ? [...w.document.querySelectorAll("input")].filter((i) => $w(i).data("datebox")) : []; } catch (e) { return []; } };
      const waitFor = async (fn, ms) => { for (let k = 0; k < ms / 200; k++) { const r = fn(); if (r) return r; await sleep(200); } return null; };
      const STAT_RE = /^입고\s*현황$/;
      const trees = () => frames().filter((w) => { try { return !!w.document.querySelector(".tree-title"); } catch (e) { return false; } });
      const expandAll = async () => { for (let round = 0; round < 6 && !byText(STAT_RE, ".tree-title"); round++) { let did = 0; for (const w of trees()) { let hits = []; try { hits = [...w.document.querySelectorAll(".tree-hit.tree-collapsed")]; } catch (e) {} for (const h of hits) { let ok = false; try { const $w = w.jQuery, node = h.closest(".tree-node"), root = $w && $w.fn && $w.fn.tree && node ? $w(h).closest("ul.tree") : null; if (root && root.length) { root.tree("expand", node); ok = true; } } catch (e) {} if (!ok) { try { press(w, h); ok = true; } catch (e) {} } if (ok) did++; } } if (!did) break; await sleep(700); } };
      const before = new Set(frames());
      const bodyHas = (w) => { try { return /입고\s*현황/.test(w.document.title + " " + (w.document.body ? w.document.body.innerText.slice(0, 2000) : "")); } catch (e) { return false; } };
      const isReport = () => { const fs = frames().filter((w) => w !== window.top && !isMenu(w)); return fs.find((w) => bodyHas(w) && dateInputs(w).length) || fs.find((w) => !before.has(w) && dateInputs(w).length); };
      let R = null;
      for (let t = 0; t < 3 && !R; t++) {
        if (!byText(STAT_RE, ".tree-title")) await expandAll();
        const hit = byText(STAT_RE, ".tree-title"); if (!hit) break;
        hit.el.click(); hit.el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
        R = await waitFor(isReport, 8000);
      }
      if (!R) return finish(false, "입고현황 메뉴를 못 열었어요");
      for (let k = 0; k < 60 && !(R.jQuery && dateInputs(R).length); k++) { await sleep(250); R = isReport() || R; }
      const $ = R.jQuery, d = R.document;
      if (!$) return finish(false, "입고현황 화면에 jQuery가 없어요");
      step = "조회일";
      // 어제까지 31일 (처음 읽을 때 예상 재고 되돌려 보기 기간까지 덮게, 매일 다시 읽어 늦게 등록된 입고도 반영)
      const to = job.to, from = job.from || (() => { const t = new Date(to + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() - 30); return t.toISOString().slice(0, 10); })();
      const fmt = (iso, like) => (/^\d{8}$/.test(like) ? iso.replace(/-/g, "") : /^\d{4}\.\d\d\.\d\d$/.test(like) ? iso.replace(/-/g, ".") : /^\d{4}\/\d\d\/\d\d$/.test(like) ? iso.replace(/-/g, "/") : iso);
      const dbs = [...d.querySelectorAll("input")].filter((i) => $(i).data("datebox"));
      if (dbs.length >= 2) { const like = $(dbs[0]).datebox("getValue") || ""; $(dbs[0]).datebox("setValue", fmt(from, like)); $(dbs[1]).datebox("setValue", fmt(to, like)); }
      else if (dbs.length === 1) { const like = $(dbs[0]).datebox("getValue") || ""; $(dbs[0]).datebox("setValue", fmt(to, like)); }
      step = "매장";
      const all = [...d.querySelectorAll("input")];
      if (!all.some((i) => String(i.value).includes(STORE))) { const code = all.find((i) => /store|stor|shop|cd_?str|cd_?shop|매장/i.test(i.id + i.name) && !/nm|name/i.test(i.id + i.name)); if (code) { if ($(code).data("textbox")) $(code).textbox("setValue", STORE); else code.value = STORE; } }
      step = "조회";
      const btn = [...d.querySelectorAll("a, button, input[type=button], span.l-btn-text")].find((b) => /^조\s*회$/.test((b.textContent || b.value || "").trim()));
      if (!btn) return finish(false, "입고현황 조회 버튼을 못 찾았어요");
      const L = loader($, d);
      await L.idle(T.q);
      let hit = null;
      for (let t = 0; t < 2 && !(hit && hit.rows.length); t++) { const prev = L.refs(); press(R, btn.closest("a, button, input") || btn); hit = await L.awaitLoad(prev, T.q); if (!hit) await L.idle(T.q); }
      if (!hit) { const g = L.grids().find((x) => (L.raw(x) || []).length); if (g) hit = { grid: g, rows: L.raw(g) }; }
      step = "읽기";
      const title = (c) => String(c.title || "").replace(/<[^>]+>/g, "").trim();
      const totalOf = (g) => { try { const d = $(g).datagrid("getData") || {}; return +d.total || 0; } catch (e) { return 0; } };
      for (const g of L.grids()) {
        try {
          const o = $(g).datagrid("options"), t = totalOf(g), n0 = (L.raw(g) || []).length;
          if (!o.pagination || !(t > n0)) continue;
          step = "전체 쪽 불러오기"; const n = Math.min(5000, t), pg = $(g).datagrid("getPager");
          pg.pagination({ pageSize: n, pageList: [...new Set([...(o.pageList || []), n])] }); pg.pagination("select", 1);
          for (let k = 0; k < 100 && (L.raw(g) || []).length < n; k++) await sleep(200);
          await L.idle(T.q);
        } catch (e) {}
      }
      step = "읽기";
      const probe = L.grids().map((g) => { const o = $(g).datagrid("options"), cs = [].concat(...(o.frozenColumns || []), ...(o.columns || [])).filter((c) => c.field); return { id: g.id || "", cols: cs.map((c) => `${c.field}=${title(c)}`), n: (L.raw(g) || []).length, total: totalOf(g), paged: !!o.pagination }; });
      await set("recvProbe", { at: Date.now(), from, to, grids: probe });
      if (!hit || !hit.rows.length) return finish(true, `입고현황 ${from.slice(5)}~${to.slice(5)} 조회 결과 없음`, { days: 0 });
      // 열 찾기: 품목코드 · 입고수량(없으면 수량, 주문수량은 아님) · 입고일(예정일·주문일은 아님) · 품목명 · 단위
      const toIso = (v) => { const m = /^(\d{4})[-./]?(\d\d)[-./]?(\d\d)/.exec(String(v ?? "").trim()); return m ? `${m[1]}-${m[2]}-${m[3]}` : null; };
      let use = null;
      for (const g of L.grids()) {
        const o = $(g).datagrid("options"), cs = [].concat(...(o.frozenColumns || []), ...(o.columns || [])).filter((c) => c.field), rs = L.raw(g) || [];
        if (!rs.length) continue;
        const f = (re, bad) => cs.find((c) => re.test(title(c) + " " + c.field) && !(bad && bad.test(title(c) + " " + c.field)));
        const code = f(/품목\s*코드|상품\s*코드|ITEM_?CD|GOODS_?CD|PROD_?CD|CD_?ITEM|CD_?GOODS/i);
        const qty = f(/입고\s*수량|입고량|IN_?QTY|QTY_?IN|QT_?IN\b|QT_?IN_|GR_?QTY|QT_?GR|RCV_?QTY|QT_?RCV/i, /단가|금액|AMT|PRICE|합계|예정/i) || f(/수량|QTY|QT_/i, /주문|발주|ORD|단가|금액|AMT|PRICE|합계|예정/i);
        const dt = f(/입고\s*일|IN_?DT|DT_?IN\b|DT_?IN_|GR_?DT|DT_?GR|RCV_?DT|DT_?RCV/i, /예정|주문|발주|ORD|DT_?GI/i) || f(/일자|날짜|DATE|DT_/i, /예정|주문|발주|ORD|DT_?GI/i);
        const name = f(/품목\s*명|상품\s*명|ITEM_?NM|GOODS_?NM|NM_?ITEM|NM_?GOODS/i), unit = f(/단위|UNIT/i, /단가/i);
        if (code && qty && dt) { use = { rs, code, qty, dt, name, unit, all: !(o.pagination && totalOf(g) > rs.length) }; break; }
      }
      if (!use) return finish(false, `입고현황 열을 못 찾았어요 (머리글: ${probe.map((g) => g.cols.join(",")).join(" | ").slice(0, 300)})`);
      const by = new Map(); let neg = 0;
      // 반품(마이너스 수량)도 그날 줄로 남김 (ret: 1). 앱은 그날 들어온 양에서 뺌 (11/15 KM: 버터갈릭시즈닝 40 잘못 시켜 반품)
      use.rs.forEach((r) => { const dt = toIso(r[use.dt.field]), q = num(r[use.qty.field]), c = String(r[use.code.field] ?? "").trim(); if (!dt || !c || dt < from || dt > to || !q) return; if (q < 0) neg++; if (!by.has(dt)) by.set(dt, []);
        by.get(dt).push({ code: c, name: use.name ? String(r[use.name.field] ?? "").trim().slice(0, 60) : "", qty: q, unit: use.unit ? String(r[use.unit.field] ?? "").trim().slice(0, 10) : "", ...(q < 0 ? { ret: 1 } : {}) }); });
      step = "시트 저장";
      let saved = 0; for (const [dt, rows] of [...by].sort()) { await set("misRecv." + dt, { at: Date.now(), rows }); saved++; }
      // 다 읽었으면(쪽 나눔에 안 잘림) 기간 안에서 받은 게 없던 날도 "입고 없음"으로 남김 (앱이 그날 입고를 '모름' 대신 '없음'으로 앎). 오늘은 아직 받을 수 있어 뺌
      let empty = 0;
      if (use.all && by.size) {
        const yest = (() => { const d = new Date(Date.now() + 9 * 3600e3 - 864e5); return d.toISOString().slice(0, 10); })();
        for (let d = from; d <= to && d <= yest; d = new Date(Date.parse(d + "T00:00:00Z") + 864e5).toISOString().slice(0, 10)) if (!by.has(d)) { await set("misRecv." + d, { at: Date.now(), rows: [] }); empty++; }
      }
      await set("misRecvScan", { at: Date.now(), from, to, days: saved, empty, all: use.all ? 1 : 0, neg, cols: { code: use.code.field, qty: use.qty.field, dt: use.dt.field } });
      return finish(true, `입고현황 ${from.slice(5)}~${to.slice(5)} · ${saved}일 입고 ${[...by.values()].reduce((a, x) => a + x.length, 0)}줄 저장`, { days: saved });
    } catch (e) {
      return finish(false, `${step}에서 멈춤: ${e && e.message ? e.message : e}`);
    }
  }

  // ---------- 매장간재고이동 (11/17 KM "2번 좋다", kind "xfer") ----------
  //  다른 매장과 주고받은 물건(사내이송)은 입고현황에 안 잡힘 → 11/10·11/15에 자숙피바지락 43PK 등을 받았는데 앱은 몰랐음.
  //  메뉴 경로: 매입정보관리 › 재고이동(폴더) › 매장간재고이동. [조회]만 누름 (등록·저장·삭제·수신 단추는 절대 안 누름)
  //  시트 misXfer.날짜 = { at, rows: [{ code, name, qty(+받음 / −보냄), other(상대 매장코드) }] }. 받은 것은 수령일자, 보낸 것은 발송일 기준.
  //  등록자·수신자(직원 이름)와 금액은 저장 안 함. 열 이름만 xferProbe에
  async function runXfer() {
    try {
      step = "매장간재고이동 메뉴";
      const isMenu = (w) => { try { return !!w.document.querySelector(".tree-title") || /LeftFrame/i.test(w.location.href); } catch (e) { return true; } };
      const dateInputs = (w) => { try { const $w = w.jQuery; return $w ? [...w.document.querySelectorAll("input")].filter((i) => $w(i).data("datebox")) : []; } catch (e) { return []; } };
      const waitFor = async (fn, ms) => { for (let k = 0; k < ms / 200; k++) { const r = fn(); if (r) return r; await sleep(200); } return null; };
      const STAT_RE = /^매장\s*간\s*재고\s*이동$/;
      const trees = () => frames().filter((w) => { try { return !!w.document.querySelector(".tree-title"); } catch (e) { return false; } });
      const expandAll = async () => { for (let round = 0; round < 6 && !byText(STAT_RE, ".tree-title"); round++) { let did = 0; for (const w of trees()) { let hits = []; try { hits = [...w.document.querySelectorAll(".tree-hit.tree-collapsed")]; } catch (e) {} for (const h of hits) { let ok = false; try { const $w = w.jQuery, node = h.closest(".tree-node"), root = $w && $w.fn && $w.fn.tree && node ? $w(h).closest("ul.tree") : null; if (root && root.length) { root.tree("expand", node); ok = true; } } catch (e) {} if (!ok) { try { press(w, h); ok = true; } catch (e) {} } if (ok) did++; } } if (!did) break; await sleep(700); } };
      const before = new Set(frames());
      const bodyHas = (w) => { try { return /재고\s*이동/.test(w.document.title + " " + (w.document.body ? w.document.body.innerText.slice(0, 2000) : "")); } catch (e) { return false; } };
      const isReport = () => { const fs = frames().filter((w) => w !== window.top && !isMenu(w)); return fs.find((w) => bodyHas(w) && dateInputs(w).length) || fs.find((w) => !before.has(w) && dateInputs(w).length); };
      let R = null;
      for (let t = 0; t < 3 && !R; t++) {
        if (!byText(STAT_RE, ".tree-title")) await expandAll();
        const hit = byText(STAT_RE, ".tree-title"); if (!hit) break;
        hit.el.click(); hit.el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
        R = await waitFor(isReport, 8000);
      }
      if (!R) return finish(false, "매장간재고이동 메뉴를 못 열었어요");
      for (let k = 0; k < 60 && !(R.jQuery && dateInputs(R).length); k++) { await sleep(250); R = isReport() || R; }
      const $ = R.jQuery, d = R.document;
      if (!$) return finish(false, "매장간재고이동 화면에 jQuery가 없어요");
      step = "조회일";
      const kst = (n) => new Date(Date.now() + 9 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
      const to = kst(0) > job.to ? kst(0) : job.to; // 오늘 보낸·받은 것도 (그날 바로 재고가 바뀜)
      const from = job.from || (() => { const t = new Date(to + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() - 30); return t.toISOString().slice(0, 10); })();
      const fmt = (iso, like) => (/^\d{8}$/.test(like) ? iso.replace(/-/g, "") : /^\d{4}\.\d\d\.\d\d$/.test(like) ? iso.replace(/-/g, ".") : /^\d{4}\/\d\d\/\d\d$/.test(like) ? iso.replace(/-/g, "/") : iso);
      const dbs = [...d.querySelectorAll("input")].filter((i) => $(i).data("datebox"));
      if (dbs.length >= 2) { const like = $(dbs[0]).datebox("getValue") || ""; $(dbs[0]).datebox("setValue", fmt(from, like)); $(dbs[1]).datebox("setValue", fmt(to, like)); }
      else if (dbs.length === 1) { const like = $(dbs[0]).datebox("getValue") || ""; $(dbs[0]).datebox("setValue", fmt(to, like)); }
      step = "조회";
      const btn = [...d.querySelectorAll("a, button, input[type=button], span.l-btn-text")].find((b) => /^조\s*회$/.test((b.textContent || b.value || "").trim()));
      if (!btn) return finish(false, "매장간재고이동 조회 버튼을 못 찾았어요");
      const L = loader($, d);
      await L.idle(T.q);
      let hit = null;
      for (let t = 0; t < 2 && !(hit && hit.rows.length); t++) { const prev = L.refs(); press(R, btn.closest("a, button, input") || btn); hit = await L.awaitLoad(prev, T.q); if (!hit) await L.idle(T.q); }
      if (!hit) { const g = L.grids().find((x) => (L.raw(x) || []).length); if (g) hit = { grid: g, rows: L.raw(g) }; }
      step = "읽기";
      const title = (c) => String(c.title || "").replace(/<[^>]+>/g, "").trim();
      const totalOf = (g) => { try { const dd = $(g).datagrid("getData") || {}; return +dd.total || 0; } catch (e) { return 0; } };
      for (const g of L.grids()) {
        try {
          const o = $(g).datagrid("options"), t = totalOf(g), n0 = (L.raw(g) || []).length;
          if (!o.pagination || !(t > n0)) continue;
          step = "전체 쪽 불러오기"; const n = Math.min(5000, t), pg = $(g).datagrid("getPager");
          pg.pagination({ pageSize: n, pageList: [...new Set([...(o.pageList || []), n])] }); pg.pagination("select", 1);
          for (let k = 0; k < 100 && (L.raw(g) || []).length < n; k++) await sleep(200);
          await L.idle(T.q);
        } catch (e) {}
      }
      step = "읽기";
      const probe = L.grids().map((g) => { const o = $(g).datagrid("options"), cs = [].concat(...(o.frozenColumns || []), ...(o.columns || [])).filter((c) => c.field); return { id: g.id || "", cols: cs.map((c) => `${c.field}=${title(c)}`), n: (L.raw(g) || []).length, total: totalOf(g), paged: !!o.pagination }; });
      await set("xferProbe", { at: Date.now(), from, to, grids: probe });
      if (!hit || !hit.rows.length) { await set("misXferScan", { at: Date.now(), from, to, days: 0, n: 0 }); return finish(true, `매장간재고이동 ${from.slice(5)}~${to.slice(5)} 조회 결과 없음`, { days: 0 }); }
      // 열: 품목코드 · 품목명 · 발송매장코드 · 발송수량 · 발송일 · 수신매장코드 · 수신수량 · 수령일자 (11/17 KM이 붙여 준 표 머리글)
      const toIso = (v) => { const m = /^(\d{4})[-./]?(\d\d)[-./]?(\d\d)/.exec(String(v ?? "").trim()); return m ? `${m[1]}-${m[2]}-${m[3]}` : null; };
      let use = null;
      for (const g of L.grids()) {
        const o = $(g).datagrid("options"), cs = [].concat(...(o.frozenColumns || []), ...(o.columns || [])).filter((c) => c.field), rs = L.raw(g) || [];
        if (!rs.length) continue;
        const f = (re, bad) => cs.find((c) => re.test(title(c)) && !(bad && bad.test(title(c))));
        const u = { code: f(/^품목\s*코드$/), name: f(/^품목\s*명$/), sFrom: f(/발송\s*매장\s*코드/), sQty: f(/발송\s*수량/), sDt: f(/발송\s*일/), rTo: f(/수신\s*매장\s*코드/), rQty: f(/수신\s*수량/), rDt: f(/수령\s*일|수신\s*일/) };
        if (u.code && u.sFrom && u.rTo && (u.sQty || u.rQty) && (u.sDt || u.rDt)) { use = Object.assign(u, { rs, all: !(o.pagination && totalOf(g) > rs.length) }); break; }
      }
      if (!use) return finish(false, `매장간재고이동 열을 못 찾았어요 (머리글: ${probe.map((g) => g.cols.join(",")).join(" | ").slice(0, 300)})`);
      const by = new Map(), V = (r, c) => (c ? String(r[c.field] ?? "").trim() : ""); let inN = 0, outN = 0, wait = 0;
      use.rs.forEach((r) => {
        const code = V(r, use.code), sf = V(r, use.sFrom), rt = V(r, use.rTo); if (!code) return;
        let dt = null, q = 0, other = "";
        if (rt === STORE && sf !== STORE) { dt = toIso(V(r, use.rDt)); q = num(V(r, use.rQty)) || 0; other = sf; if (!dt || !(q > 0)) { wait++; return; } inN++; } // 받는 쪽: 수령한 것만 (아직 안 받았으면 다음에)
        else if (sf === STORE && rt !== STORE) { dt = toIso(V(r, use.sDt)); q = -(num(V(r, use.sQty)) || 0); other = rt; if (!dt || !(q < 0)) return; outN++; }
        else return;
        if (dt < from || dt > to) return;
        if (!by.has(dt)) by.set(dt, []);
        by.get(dt).push({ code, name: V(r, use.name).slice(0, 60), qty: q, other: other.slice(0, 12) });
      });
      step = "시트 저장";
      let saved = 0; for (const [dt, rows] of [...by].sort()) { await set("misXfer." + dt, { at: Date.now(), rows }); saved++; }
      let empty = 0;
      if (use.all) { const yest = kst(-1); for (let x = from; x <= to && x <= yest; x = new Date(Date.parse(x + "T00:00:00Z") + 864e5).toISOString().slice(0, 10)) if (!by.has(x)) { await set("misXfer." + x, { at: Date.now(), rows: [] }); empty++; } }
      await set("misXferScan", { at: Date.now(), from, to, days: saved, empty, all: use.all ? 1 : 0, in: inN, out: outN, wait });
      return finish(true, `매장간재고이동 ${from.slice(5)}~${to.slice(5)} · ${saved}일 · 받음 ${inN}줄 · 보냄 ${outN}줄${wait ? ` · 아직 안 받은 ${wait}줄` : ""}`, { days: saved });
    } catch (e) {
      return finish(false, `${step}에서 멈춤: ${e && e.message ? e.message : e}`);
    }
  }

  // ---------- 재고마감관리 화면 구조 살펴보기 (11/26 KM: 발주앱 인벤토리 합계를 MIS 월재고마감에 넣기 위한 준비) ----------
  //  경영정보 › 재고마감관리 › 1.실사재고등록 · 8.실사재고조회 를 열어 [조회]만 하고, 조회 조건·버튼·표 열(입력 칸 여부)·단위 값·품목 몇 줄(코드·이름·규격·단위만)을 stockProbe에 남김
  //  ⚠ 2.재고마감은 열지 않음. 저장·마감·확정·업로드는 누르지 않음. 재고 수량·금액 칸은 저장하지 않음
  async function runStockScout() {
    const out = { at: Date.now(), screens: [] };
    const NUMCOL = /수량|재고|금액|단가|원가|차이|합계|qty|amt|cnt|price/i, KEEP = /코드|품목|명|규격|단위|분류|구분|창고|code|nm|name|unit|spec/i, NAME = /작성자|사원|담당|등록자|수정자|이름|성명|USER/i;
    const isMenu = (w) => { try { return !!w.document.querySelector(".tree-title") || /LeftFrame/i.test(w.location.href); } catch (e) { return true; } };
    const waitFor = async (fn, ms) => { for (let k = 0; k < ms / 200; k++) { const r = fn(); if (r) return r; await sleep(200); } return null; };
    const trees = () => frames().filter((w) => { try { return !!w.document.querySelector(".tree-title"); } catch (e) { return false; } });
    const title = (c) => String(c.title || "").replace(/<[^>]+>/g, "").trim();
    const txt = (v) => String(v ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
    for (const [label, RE] of [["실사재고등록", /^1\.\s*실사재고등록$/], ["실사재고조회", /^8\.\s*실사재고조회$/]]) {
      const S = { label };
      try {
        step = label + " 메뉴";
        for (let round = 0; round < 6 && !byText(RE, ".tree-title"); round++) { let did = 0; for (const w of trees()) { let hits = []; try { hits = [...w.document.querySelectorAll(".tree-hit.tree-collapsed")]; } catch (e) {} for (const h of hits) { try { h.click(); did++; } catch (e) {} } } if (!did) break; await sleep(400); }
        const hit = byText(RE, ".tree-title"); if (!hit) { S.err = "메뉴 못 찾음"; out.screens.push(S); continue; }
        const before = new Set(frames());
        hit.el.click(); hit.el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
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
        if (btn && $) { const L = loader($, d); await L.idle(T.q); const prev = L.refs(); press(R, btn.closest("a, button, input") || btn); await L.awaitLoad(prev, T.q); await L.idle(T.q); S.pressed = "조회"; }
        step = label + " 읽기";
        S.grids = (!$ ? [] : [...d.querySelectorAll("table[id], div[id]")].filter((el) => $(el).data("datagrid"))).map((g) => {
          const o = $(g).datagrid("options"), cs = [].concat(...(o.frozenColumns || []), ...(o.columns || [])).filter((c) => c.field);
          const rows = (() => { try { return $(g).datagrid("getRows") || []; } catch (e) { return []; } })();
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
    return finish(true, `재고마감관리 살펴보기 · ${out.screens.map((x) => `${x.label} ${x.err ? "✗ " + x.err : `표 ${(x.grids || []).length}개 · 열 ${((x.grids || [])[0] || { cols: [] }).cols.length} · 줄 ${((x.grids || [])[0] || {}).n ?? 0}`}`).join(" / ")} (조회만, 수량 저장 안 함)`, {});
  }

  // ---------- 실사재고등록 넣기 (12/31 KM "MIS 입력용 복사 말고 MIS 전송하면 GW 에이전트를 통해 1.실사재고등록 · 조회년월 당월 · 조회 후 재고수량에 입력 후 저장 / 0이거나 입력 없는 품목 체크") ----------
  //  폰 [MIS 전송]을 눌렀을 때만(kind "stockreg"). 넣을 값은 시트 invPush = { id(요청과 같음), ym, rows: [[품목코드, 수량, MIS 단위, 이름]] }
  //  ① 매장·년월·단위가 모두 맞는지 보고 ② 한 품목만 먼저 저장 → 다시 조회해 들어갔는지 확인한 뒤 ③ 나머지를 넣고 저장 ④ 다시 조회해 한 줄씩 대조
  //  앱에서 안 센 품목은 건드리지 않음(0으로 만들지 않음). 결과 invPushRes = { …, bad, skip, over(MIS에 있던 다른 값), prev(넣기 전 값 — 되돌릴 때), zero(0이거나 빈 품목) }
  //  ⚠ 2.재고마감 화면은 열지 않음. 삭제·라인삭제·초기화·엑셀은 누르지 않음
  async function runStockReg() {
    const STORE_CD = "1345090", F = "STOCK_QTY", now0 = Date.now();
    if (now0 - (base.at || 0) > (T.regMax || 30 * 60e3)) return finish(false, "보낸 지 30분이 넘어 넣지 않았어요 · 다시 눌러 주세요", {}, true);
    const P = (await getK("invPush")).invPush || {}, ym = String(P.ym || "");
    if (String(P.id) !== String(base.id) || !/^20\d\d-(0[1-9]|1[0-2])$/.test(ym) || !Array.isArray(P.rows) || !P.rows.length) return finish(false, "넣을 재고를 시트에서 못 찾았어요 · 다시 눌러 주세요", {}, true);
    const want = P.rows.map(([code, q, unit, name]) => ({ code: String(code), q: Math.round(Number(q) * 100) / 100, unit: String(unit || ""), name: String(name || code) })).filter((w) => /^\d+$/.test(w.code) && isFinite(w.q) && w.q >= 0);
    const isMenu = (w) => { try { return !!w.document.querySelector(".tree-title") || /LeftFrame/i.test(w.location.href); } catch (e) { return true; } };
    const waitFor = async (fn, ms) => { for (let k = 0; k < ms / 200; k++) { const r = fn(); if (r) return r; await sleep(200); } return null; };
    const RE = /^1\.\s*실사재고등록$/;
    let W = null, oA, oC; const notes = [];
    try {
      step = "실사재고등록 메뉴";
      for (let round = 0; round < 6 && !byText(RE, ".tree-title"); round++) { let did = 0; for (const w of frames()) { let hits = []; try { hits = [...w.document.querySelectorAll(".tree-hit.tree-collapsed")]; } catch (e) {} for (const h of hits) { try { h.click(); did++; } catch (e) {} } } if (!did) break; await sleep(400); }
      const hit = byText(RE, ".tree-title"); if (!hit) return finish(false, "1.실사재고등록 메뉴를 못 찾았어요");
      const before = new Set(frames());
      hit.el.click(); hit.el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
      W = await waitFor(() => frames().filter((w) => w !== window.top && !isMenu(w) && !before.has(w)).find((w) => { try { return !!w.jQuery && w.document.body && w.document.body.innerText.length > 20; } catch (e) { return false; } }), 10000);
      if (!W) return finish(false, "실사재고등록 화면이 안 열렸어요");
      await sleep(1500);
      const $ = W.jQuery, d = W.document, L = loader($, d);
      step = "조회년월·매장 확인";
      const wid = [...d.querySelectorAll("input, select")].map((i) => [i, ["datebox", "combobox", "textbox", "numberbox"].find((k) => $(i).data(k))]).filter(([, k]) => k), val = ([i, k]) => { try { return String($(i)[k]("getValue") ?? ""); } catch (e) { return String(i.value || ""); } };
      const mon = wid.filter((x) => /^20\d\d-?(0[1-9]|1[0-2])$/.test(val(x)));
      if (mon.length !== 1) return finish(false, "조회년월 칸을 못 찾았어요");
      const nv = val(mon[0]).includes("-") ? ym : ym.replace("-", "");
      if (val(mon[0]) !== nv) { $(mon[0][0])[mon[0][1]]("setValue", nv); await sleep(200); if (val(mon[0]) !== nv) return finish(false, "조회년월을 " + ym + "로 못 바꿨어요"); }
      if (![...d.querySelectorAll("input")].some((i) => String(i.value).includes(STORE_CD))) return finish(false, "이 매장(1345090) 화면이 아니에요");
      const btnOf = (re) => { const b = [...d.querySelectorAll("a, button, input[type=button], span.l-btn-text")].filter((x) => re.test((x.textContent || x.value || "").trim())); return b.length ? b[0].closest("a, button, input") || b[0] : null; };
      const bQ = btnOf(/^조\s*회$/), bS = btnOf(/^저\s*장$/); if (!bQ || !bS) return finish(false, "조회·저장 단추를 못 찾았어요");
      // 알림창·확인창: 넣는 동안만 확인은 "예", 글은 모아 둠
      oA = W.alert; oC = W.confirm; W.alert = (m) => { notes.push(String(m)); }; W.confirm = (m) => { notes.push("확인: " + m); return true; };
      const clickBox = () => { let n = 0; $(".messager-window:visible, .panel.window:visible").each(function () { const b = $(this).find(".messager-body"); if (!b.length) return; notes.push(b.text().trim()); const ok = $(this).find(".messager-button .l-btn, .dialog-button .l-btn").first(); if (ok.length) { ok[0].click(); n++; } }); return n; };
      const colsOf = (g) => { const o = $(g).datagrid("options"); return [].concat(...(o.frozenColumns || []), ...(o.columns || [])).filter((c) => c.field); };
      const G = L.grids().find((g) => { const cs = colsOf(g); return cs.some((c) => c.field === F && c.editor) && cs.some((c) => c.field === "CD_ITEM"); });
      if (!G) return finish(false, "재고수량 칸이 있는 표를 못 찾았어요");
      // 조회: 줄 묶음이 새것으로 바뀐 것을 본 때만 믿음 (방금 화면에 넣은 값을 저장된 값으로 읽지 않게)
      const query = async () => {
        for (let t = 0; t < 2; t++) {
          await L.idle(T.q); clickBox(); const prev = L.raw(G), refs = L.refs(); press(W, bQ);
          await L.awaitLoad(refs, T.q); await L.idle(T.q); clickBox();
          const rs = L.raw(G); if (rs && rs !== prev && rs.length) return rs;
        }
        return null;
      };
      const blank = (v) => v == null || String(v).trim() === "", qOf = (r) => (blank(r[F]) ? null : num(r[F])), same = (a, b) => a != null && isFinite(a) && Math.abs(a - b) < 0.0051;
      step = "조회"; prog("실사재고등록 조회 중");
      let rows = await query(); if (!rows) return finish(false, "조회 결과가 안 나왔어요" + (notes.length ? " · MIS 안내: " + notes.slice(-1)[0].slice(0, 80) : ""));
      const wrong = rows.find((r) => (!blank(r.CD_STORE) && String(r.CD_STORE) !== STORE_CD) || (!blank(r.STOCK_YM) && String(r.STOCK_YM).replace(/\D/g, "").slice(0, 6) !== ym.replace("-", "")));
      if (wrong) return finish(false, `조회된 줄이 ${ym} · 이 매장 것이 아니에요 (넣지 않음)`, {}, true);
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
        const rs = L.raw(G), i = rs.findIndex((r) => String(r.CD_ITEM) === w.code), was = rs[i][F], n0 = notes.length;
        W.__regPut = () => {
          $(G).datagrid("beginEdit", i); const e = $(G).datagrid("getEditor", { index: i, field: F });
          if (!e) { $(G).datagrid("cancelEdit", i); return false; }
          e.actions.setValue(e.target, w.q); $(G).datagrid("endEdit", i); return true;
        };
        // 12/31 첫 실제 전송: 화면 함수가 window.event.type 을 봐서 "reading 'type'" 로 멈춤 → 발주 전송(mis.js inEventOf)처럼 그 프레임의 이벤트 안에서 넣음
        let ok = false, err = null; W.__regRun = () => { try { ok = W.__regPut(); } catch (e) { err = e; } };
        const h = new W.Function("return function () { window.__regRun(); };")(); d.addEventListener("x-appfill", h); d.dispatchEvent(new W.Event("x-appfill")); d.removeEventListener("x-appfill", h); delete W.__regPut; delete W.__regRun;
        if (err) throw err;
        clickBox(); const v = qOf(L.raw(G)[i]), said = notes.slice(n0), ask = said.find((x) => /^확인: /.test(x)), no = said.find((x) => x && !/^확인: /.test(x));
        if (ok && !same(v, w.q) && v != null && Math.abs(v - w.q) < 0.0501 && same(v * 10, Math.round(v * 10))) { round.push([w.code, w.name, w.q, v]); w.q = v; } /* MIS 칸이 소수 한 자리로 반올림 */
        const top = maxOf(L.raw(G)[i]);
        if (!again && said.some((x) => /최대\s*예상\s*재고수량보다\s*많/.test(x)) && top != null && top >= 0 && top < w.q - 0.0051) {
          const full = w.q; w.q = top; if (put(w, false, true)) { cut.push([w.code, w.name, full, w.q]); return true; }
          w.q = full; const s = skip[skip.length - 1]; if (s && s[0] === w.code) s[2] = `${s[2].replace(/ \(센 값.*$/, "")} (센 값 ${full} · 최대 ${top}도 안 들어감)`; return false;
        }
        if (ok && same(v, w.q)) { if (ask) more.push([w.code, w.name, w.q, ask.slice(4, 124)]); return true; }
        if (first && !no) throw new Error(`${w.name} 재고수량 칸에 값이 안 들어감 (저장 안 함)`);
        if (!no && !same(v, num(was))) L.raw(G)[i][F] = was;
        skip.push([w.code, w.name, (no ? no.replace(/\s+/g, " ").slice(0, 70) : "칸에 값이 안 들어감") + ` (센 값 ${w.q})`]); return false;
      };
      const save = async () => { // 저장 요청이 끝나고 조용해질 때까지 (안 보이면 3초)
        press(W, bS); const t = Date.now(); let saw = false, quiet = 0;
        for (;;) { await sleep(80); const a = ($.active || 0) > 0, c = clickBox() > 0, el = Date.now() - t; if (a) saw = true; if (a || c) quiet = 0; else if (!quiet) quiet = Date.now(); if (quiet && Date.now() - quiet >= (saw ? 500 : 2500)) break; if (el > 60e3) break; }
      };
      const missOf = (list) => (rows ? list.filter((w) => { const r = rows.find((x) => String(x.CD_ITEM) === w.code); return !r || !same(qOf(r), w.q); }) : list);
      let bad = [], tried = 0, stop = "";
      // 폰에서 다시 눌러 요청이 바뀌었으면 저장하지 않음 (옛 값과 새 값이 섞이지 않게)
      const mine = async () => { const q = (await getK("salesPush")).salesPush || {}; if (String(q.id) !== String(base.id)) { replaced = true; return false; } return true; };
      const total = todo.length, rest = todo.slice();
      for (const first of [true, false]) { // 한 품목 먼저 → 저장된 것을 보고 나머지
        if (!rest.length) break;
        if (!(await mine())) return finish(false, "새 요청이 들어와 멈춤", {}, true);
        step = `${first ? 1 : rest.length}품목 넣기`; progAt = 0; prog(first ? `1 ~ 1 / ${total}품목 넣는 중` : `${total - rest.length + 1} ~ ${total} / ${total}품목 넣는 중`);
        const list = []; if (first) while (rest.length && !list.length) { const w = rest.shift(); if (put(w, true)) list.push(w); } else rest.splice(0).forEach((w) => { if (put(w)) list.push(w); });
        if (!list.length) continue;
        step = "저장"; await save(); tried += list.length;
        step = "저장 확인"; rows = await query();
        const miss = missOf(list); bad = bad.concat(miss.map((w) => { const r = rows && rows.find((x) => String(x.CD_ITEM) === w.code); return [w.code, w.name, w.q, rows ? (r ? qOf(r) : null) : "확인 못 함"]; }));
        if (miss.length && first) { stop = "첫 품목이 MIS에 저장되지 않아 나머지는 넣지 않았어요"; break; }
      }
      const okN = want.length - skip.length - bad.length - (stop ? rest.length : 0);
      const zero = (rows || []).filter((r) => !blank(r.CD_ITEM) && !qOf(r)).map((r) => [String(r.CD_ITEM), String(r.NM_ITEM || "").trim().slice(0, 40), blank(r[F]) ? "" : 0, String(r.NM_MCODE || "").trim().slice(0, 10)]);
      const msgs = [...new Set(notes.filter((x) => x && !/^확인: /.test(x)))].slice(0, 5).map((x) => x.slice(0, 100));
      if (stop) { try { diag.code = [W.fn_Save, W.fn_GridAfterEdit].map((f) => String(f || "").replace(/\d{5,}/g, "#").slice(0, 3000)); } catch (e) {} } /* 저장이 안 되면 화면 코드(글자만)를 남겨 고칠 수 있게 */
      await set("invPushRes", { id: base.id, ym, at: Date.now(), n: want.length, saved: okN, same: want.length - skip.length - todo.length, bad, skip, over: over.filter((x) => !skip.some((y) => y[0] === x[0])), cut, round, more, prev, zero: rows ? zero : null, all: rows ? rows.length : 0, msgs, stop });
      const good = !bad.length && !stop && !!rows;
      return finish(good, `${+ym.slice(5)}월 실사재고 ${okN}/${want.length}품목 저장 확인${bad.length ? ` · 안 들어감 ${bad.length}` : ""}${skip.length ? ` · 못 넣음 ${skip.length}` : ""}${rows ? ` · 0이거나 빈 품목 ${zero.length}` : ""}${stop ? "\n" + stop : ""}${msgs.length && !good ? "\nMIS 안내: " + msgs[0] : ""}`, {}, !stop);
    } catch (e) {
      try { diag.code = ["fn_Save", "fn_GridBeforeEdit", "fn_GridAfterEdit", "fn_GridEndEdit"].map((k) => String(W[k] || "").replace(/\d{5,}/g, "#").slice(0, 2500)); diag.err = String((e && e.stack) || e).slice(0, 600); } catch (x) {}
      return finish(false, `${step}에서 멈춤: ${e && e.message ? e.message : e}`);
    } finally { if (W && oA) { W.alert = oA; W.confirm = oC; } }
  }

  // ---------- 비교수불부(월) · 수불현황 (12/1 KM "GW 상황판은 너 스스로 계속 데이터를 수집해야 해, 내가 넣어 주는 방식이 아닌") ----------
  //  경영정보 › 재고마감관리 › 5.비교수불부(월)(없으면 3.수불현황)을 열어 그 달(job.ym, 없으면 지난달)로 [조회]만 하고 품목별 사용량을 읽음 → 시트 ledgerMis.YYYY-MM
  //  KM이 올리던 '품목별비교수불부' 엑셀과 같은 자료. job.scout = 1 이면 화면 모양만(입력칸·버튼·표 열·앞 몇 줄의 코드·이름, 수량 없음) ledgerProbe 에
  //  ⚠ 저장·마감·확정·삭제·업로드는 누르지 않음. 사람 이름 칸은 저장하지 않음
  async function runLedger() {
    const ym = /^\d{4}-\d\d$/.test(job.ym || "") ? job.ym : (() => { const t = new Date(Date.now() + 9 * 3600e3); return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 0)).toISOString().slice(0, 7); })(); /* 없으면 지난달 */
    const scout = !!job.scout, out = { at: Date.now(), ym, screens: [] };
    const NAME = /작성자|사원|담당|등록자|수정자|이름|성명|USER/i, NUM = /수량|재고|금액|단가|원가|차이|합계|사용|qty|amt|cnt|price|use/i;
    const isMenu = (w) => { try { return !!w.document.querySelector(".tree-title") || /LeftFrame/i.test(w.location.href); } catch (e) { return true; } };
    const waitFor = async (fn, ms) => { for (let k = 0; k < ms / 200; k++) { const r = fn(); if (r) return r; await sleep(200); } return null; };
    const trees = () => frames().filter((w) => { try { return !!w.document.querySelector(".tree-title"); } catch (e) { return false; } });
    const title = (c) => String(c.title || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    const txt = (v) => String(v ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
    const num = (v) => { const x = Number(String(v ?? "").replace(/,/g, "").trim()); return isFinite(x) ? x : null; };
    // 12/2 KM "수불현황도 참고 가능": 3.수불현황(STCL_Subul_S) 표에 이월·입고·이동·사용·재고(월말) 수량이 있음(12/2 살펴보기, 234줄) → 비교수불부 다음에 같이 읽어 ledgerStock.YYYY-MM
    const screens = [["비교수불부(월)", /^5\.\s*비교수불부/], ["수불현황", /^3\.\s*수불현황/]];
    let saved = null, stock = null;
    for (const [label, RE] of screens) {
      const S = { label };
      try {
        step = label + " 메뉴";
        for (let round = 0; round < 6 && !byText(RE, ".tree-title"); round++) { let did = 0; for (const w of trees()) { let hits = []; try { hits = [...w.document.querySelectorAll(".tree-hit.tree-collapsed")]; } catch (e) {} for (const h of hits) { try { h.click(); did++; } catch (e) {} } } if (!did) break; await sleep(400); }
        const hit = byText(RE, ".tree-title"); if (!hit) { S.err = "메뉴 못 찾음"; out.screens.push(S); continue; }
        const before = new Set(frames());
        hit.el.click(); hit.el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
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
        const L = loader($, d); await L.idle(T.q); const prev = L.refs(); press(R, btn.closest("a, button, input") || btn);
        const got = await L.awaitLoad(prev, T.q); await L.idle(T.q);
        step = label + " 읽기";
        const gs = L.grids();
        S.grids = gs.map((g) => {
          const o = $(g).datagrid("options"), cs = [].concat(...(o.frozenColumns || []), ...(o.columns || [])).filter((c) => c.field);
          const rows = L.raw(g) || [];
          const keep = cs.filter((c) => !NAME.test(title(c) + c.field) && !NUM.test(title(c)));
          return { id: g.id || "", n: rows.length, page: !!o.pagination, cols: cs.map((c) => `${c.field}=${title(c)}${c.hidden ? " (숨김)" : ""}`), sample: rows.slice(0, 5).map((r) => Object.fromEntries(keep.map((c) => [c.field, txt(r[c.field])]))) };
        });
        if (!got) S.err = "조회 결과가 안 옴";
        // 12/1 첫 실제 조회: 위 표(dataGrid1)는 매장 한 줄 요약, 품목 표(dataGrid2)는 매장 줄을 눌러야 채워짐 → 매장 줄을 눌러 품목 표를 불러옴
        const colsOf = (g) => { const o = $(g).datagrid("options"); return [].concat(...(o.frozenColumns || []), ...(o.columns || [])).filter((c) => c.field); };
        const isItem = (g) => colsOf(g).some((c) => /NM_ITEM|품목\s*명/i.test(c.field + " " + title(c)));
        const gD = gs.find(isItem), gM = gs.find((g) => g !== gD && (L.raw(g) || []).length);
        if (gD && !(L.raw(gD) || []).length && gM) {
          step = label + " 매장 줄 누르기";
          const mo = $(gM).datagrid("options"), mr = L.raw(gM) || [], idx = Math.max(0, mr.findIndex((r) => /수원/.test(String(r.NM_STORE || ""))));
          const prev2 = L.refs();
          // 12/1 두 번째: 함수를 직접 부르면 안 채워짐 → 화면의 그 줄(tr)을 진짜로 누름(click → dblclick). 어떤 처리 함수가 있는지도 남김
          S.ev = ["onClickRow", "onDblClickRow", "onClickCell", "onDblClickCell", "onSelect"].filter((k) => typeof mo[k] === "function" && !/^function\s*\(\w*(,\s*\w+)*\)\s*\{\s*\}$/.test(String(mo[k]))).map((k) => `${k}:${String(mo[k]).replace(/\s+/g, " ").slice(0, 160)}`);
          const trs = (() => { try { return [...$(gM).datagrid("getPanel").find(".datagrid-view2 .datagrid-body tr.datagrid-row")]; } catch (e) { return []; } })();
          const tr = trs.find((t) => +t.getAttribute("datagrid-row-index") === idx) || trs[0];
          const cell = tr && (tr.querySelector('td[field="NM_STORE"] div') || tr.querySelector("td div") || tr);
          let got2 = null;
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
              if (ti >= 0) { const prev4 = L.refs(); try { $(tt).tabs("select", ti); } catch (e) {} if ($(tt).tabs("getSelected") && !(L.raw(gD) || []).length) { const o4 = $(tt).tabs("options"); try { if (typeof o4.onSelect === "function") o4.onSelect.call(tt, titles[ti], ti); } catch (e) {} } got2 = await L.awaitLoad(prev4, T.q); await L.idle(T.q); S.tabPick = `${titles[ti] || ti} 탭 → ${(L.raw(gD) || []).length ? "품목 " + (L.raw(gD) || []).length + "줄" : "안 채워짐"}`;
                // 12/1 다섯 번째: 탭만 고르면 안 채워짐 → 품목별 탭이 고른 채로 [조회]를 다시 누름 (조회 함수가 지금 탭을 보고 품목 표를 불러오는 듯)
                if (!(L.raw(gD) || []).length) { const prev5 = L.refs(); press(R, btn.closest("a, button, input") || btn); got2 = await L.awaitLoad(prev5, T.q); await L.idle(T.q); S.tabPick += ` · 다시 조회 → ${(L.raw(gD) || []).length ? "품목 " + (L.raw(gD) || []).length + "줄" : "안 채워짐"}`; }
              }
            } else S.tabs = "탭 없음";
          } catch (e) { S.tabPick = "탭 고르기 실패: " + String(e && e.message || e).slice(0, 80); }
          const link = !(L.raw(gD) || []).length && tr && tr.querySelector("a, [onclick]");
          if (link) { press(R, link); got2 = await L.awaitLoad(prev2, 8000); await L.idle(T.q); S.linkClick = (L.raw(gD) || []).length ? "링크로 채워짐" : "링크 눌러도 안 채워짐"; }
          if (cell && !(L.raw(gD) || []).length) {
            press(R, cell); got2 = await L.awaitLoad(prev2, 8000); await L.idle(T.q);
            if (!(L.raw(gD) || []).length) { const prev3 = L.refs(); cell.dispatchEvent(new R.MouseEvent("dblclick", { bubbles: true })); got2 = await L.awaitLoad(prev3, T.q); await L.idle(T.q); }
          }
          S.click = `${cell ? "줄 누름" : "줄을 못 찾음"} · ${(L.raw(gD) || []).length ? `품목 ${(L.raw(gD) || []).length}줄` : "품목 표가 안 채워짐"}`;
          S.after = gs.map((g) => ({ id: g.id || "", n: (L.raw(g) || []).length }));
        }
        // 읽기: 품목코드·품목명·규격·단위·사용량 열을 이름으로 찾음 (품목명 열이 있는 표, 없으면 가장 줄이 많은 표)
        if (!scout && gs.length && label === "수불현황") {
          // 열 머리글이 모두 '수량'·'금액'이라 열 이름(field)으로 읽음: I_CRYOVR 이월(=지난달 말 재고) · I_RCVD 입고 · I_TRSFR 이동입고 · O_TRSFR 이동출고 · O_CLAIM 반품 · O_USED 사용 · STOCK 재고(이 달 말)
          const g = gs.find((x) => colsOf(x).some((c) => c.field === "STOCK_QTY")), o = g && $(g).datagrid("options");
          // 12/2 첫 실제 조회: 쪽 나누기(pagination)가 켜진 표지만 한 쪽에 234줄이 다 나옴 → 전체 줄 수(total)보다 적게 받았을 때만 쪽마다 넘겨 모음
          let raw = g ? L.raw(g) || [] : [];
          if (g && o.pagination) {
            const total = +((($(g).datagrid("getData") || {}).total)) || raw.length;
            S.pages = `${raw.length}/${total}`;
            if (total > raw.length) {
              const pg = $(g).datagrid("getPager"), size = +((pg.pagination("options") || {}).pageSize) || raw.length || 1, seen = new Map(raw.map((r) => [String(r.CD_ITEM), r]));
              for (let pno = 2; pno <= Math.ceil(total / size) && pno <= 20; pno++) { const prevP = L.refs(); try { pg.pagination("select", pno); } catch (e) { break; } await L.awaitLoad(prevP, T.q); await L.idle(T.q); (L.raw(g) || []).forEach((r) => seen.set(String(r.CD_ITEM), r)); }
              raw = [...seen.values()]; S.pages += ` → ${raw.length}`;
            }
          }
          if (!g) S.err = "재고(STOCK_QTY) 열 없음";
          else {
            const F = { beg: "I_CRYOVR_QTY", rcv: "I_RCVD_QTY", tin: "I_TRSFR_QTY", tout: "O_TRSFR_QTY", claim: "O_CLAIM_QTY", used: "O_USED_QTY", end: "STOCK_QTY" };
            const rows = raw.map((r) => { const x = { code: txt(r.CD_ITEM), name: txt(r.NM_ITEM), unit: txt(r.NM_LOGISTICS_UNIT) }; Object.entries(F).forEach(([k, f]) => { x[k] = num(r[f]); }); return x; }).filter((r) => r.name && r.end != null);
            const st = [...new Set(raw.map((r) => String(r.MAGAM_STATUS ?? "")))].slice(0, 4);
            if (rows.length) stock = { at: Date.now(), ym, src: "MIS 수불현황 (자동)", url: S.url, magam: st, pages: S.pages || "", rows };
            else S.err = "읽은 줄 0";
            S.read = { n: rows.length, magam: st };
          }
        } else if (!scout && gs.length) {
          const g = gD || gs.slice().sort((a, b) => (L.raw(b) || []).length - (L.raw(a) || []).length)[0], o = $(g).datagrid("options");
          const cs = [].concat(...(o.frozenColumns || []), ...(o.columns || [])).filter((c) => c.field);
          const col = (re, not) => cs.find((c) => re.test(title(c) + " " + c.field) && !(not && not.test(title(c) + " " + c.field)));
          const cCode = col(/품목\s*코드|CD_ITEM/i), cName = col(/품목\s*명|NM_ITEM/i), cSpec = col(/규격|TX_SPEC/i), cUnit = col(/단위|UNIT/i), cUse = col(/실사\s*출고\s*수량|OUT_QTY_S\b/i) || col(/사용\s*량|USED?_QTY|USE_QTY/i, /금액|AMT|단가/i), cTheo = col(/이론\s*기준\s*출고\s*수량|OUT_QTY_T\b/i);
          if (o.pagination) { S.err = "표가 여러 쪽(페이지)이라 아직 못 읽음"; }
          else if (!cName || !cUse) { S.err = `열을 못 찾음 (품목명 ${cName ? "○" : "×"} · 사용량 ${cUse ? "○" : "×"})`; }
          else {
            const rows = (L.raw(g) || []).map((r) => ({ name: txt(r[cName.field]), code: cCode ? txt(r[cCode.field]) : "", spec: cSpec ? txt(r[cSpec.field]) : "", unit: cUnit ? txt(r[cUnit.field]) : "", usage: num(r[cUse.field]), theo: cTheo ? num(r[cTheo.field]) : null })).filter((r) => r.name && r.usage != null);
            S.read = { n: rows.length, cols: [cCode, cName, cSpec, cUnit, cUse, cTheo].map((c) => (c ? `${c.field}=${title(c)}` : "")) };
            // 마감 확인: 매장 요약 줄의 재고실사 출고금액 ÷ 이론기준 출고금액 (10월 1.01). 실사를 아직 안 넣은 달은 크게 벗어남 → ok:false 면 앱이 안 씀
            const mrow = gM ? (L.raw(gM) || []).find((r) => /수원/.test(String(r.NM_STORE || ""))) || (L.raw(gM) || [])[0] : null;
            const amtS = mrow ? num(mrow.OUT_AMT_S) : null, amtT = mrow ? num(mrow.OUT_AMT_T) : null, ratio = amtS != null && amtT ? Math.round((amtS / amtT) * 1000) / 1000 : null;
            const conf = cCode ? (L.raw(g) || []).filter((r) => /확인|완료|Y/.test(String(r.NM_CONFIRM || ""))).length : 0;
            if (rows.length) { saved = { at: Date.now(), ym, src: "MIS " + label + " (자동)", url: S.url, cols: S.read.cols, ratio, confirmed: conf, ok: ratio != null && ratio >= 0.6 && ratio <= 1.6, how: [S.click, S.tabPick].filter(Boolean).join(" / ").slice(0, 160), rows }; }
            else S.err = S.err || "읽은 줄 0";
          }
        }
      } catch (e) { S.err = `${step}: ${String(e && e.message || e).slice(0, 120)}`; }
      out.screens.push(S);
    }
    if (scout || !saved || !stock) await set("ledgerProbe", out).catch(() => {});
    if (scout) return finish(true, `수불 화면 살펴보기 ${ym} · ${out.screens.map((x) => `${x.label} ${x.err ? "✗ " + x.err : `표 ${(x.grids || []).length}개 · 줄 ${((x.grids || [])[0] || {}).n ?? 0}`}`).join(" / ")} (조회만)`);
    if (stock) await set("ledgerStock." + ym, stock);
    if (!saved) return finish(false, `수불 ${ym} 못 읽음 · ${out.screens.map((x) => `${x.label} ${x.err || "?"}`).join(" / ")}${stock ? ` (수불현황 재고 ${stock.rows.length}품목은 저장)` : ""}`);
    await set("ledgerMis." + ym, saved);
    return finish(true, `${ym} 비교수불부 ${saved.rows.length}품목${stock ? ` · 수불현황 재고 ${stock.rows.length}품목` : ""} 읽음 (조회만)`, { ledgerYm: ym, ledgerN: saved.rows.length, stockN: stock ? stock.rows.length : 0 });
  }

  // ---------- LineCheck현황 (11/26 KM: 경영정보 › 매장운영관리 › 관리메뉴 › LineCheck현황, 당일 조회 → FOH·BOH2 ○/△/X, X면 한글표시사항 앱 알림) ----------
  //  1단계(지금): 화면을 조회만 해서 표 모양과 칸 값을 시트 lineCheckProbe·lineCheck.날짜에 남김(알림은 아직 안 보냄 — 화면 모양을 본 뒤 규칙을 붙임)
  //  사람 이름처럼 보이는 칸(이름·성명·작성자·사원·담당·ID·전화)은 저장하지 않음. 조회 말고는 아무것도 누르지 않음
  async function runLineCheck() {
    try {
      step = "LineCheck현황 메뉴";
      const isMenu = (w) => { try { return !!w.document.querySelector(".tree-title") || /LeftFrame/i.test(w.location.href); } catch (e) { return true; } };
      const dateInputs = (w) => { try { const $w = w.jQuery; return $w ? [...w.document.querySelectorAll("input")].filter((i) => $w(i).data("datebox")) : []; } catch (e) { return []; } };
      const waitFor = async (fn, ms) => { for (let k = 0; k < ms / 200; k++) { const r = fn(); if (r) return r; await sleep(200); } return null; };
      const LC_RE = /^Line\s*Check\s*현황$/i;
      const trees = () => frames().filter((w) => { try { return !!w.document.querySelector(".tree-title"); } catch (e) { return false; } });
      const expandAll = async () => { for (let round = 0; round < 6 && !byText(LC_RE, ".tree-title"); round++) { let did = 0; for (const w of trees()) { let hits = []; try { hits = [...w.document.querySelectorAll(".tree-hit.tree-collapsed")]; } catch (e) {} for (const h of hits) { try { h.click(); did++; } catch (e) {} } } if (!did) break; await sleep(400); } };
      const before = new Set(frames());
      const bodyHas = (w) => { try { return /Line\s*Check/i.test(w.document.title + " " + (w.document.body ? w.document.body.innerText.slice(0, 2000) : "")); } catch (e) { return false; } };
      const isReport = () => { const fs = frames().filter((w) => w !== window.top && !isMenu(w)); return fs.find((w) => bodyHas(w) && dateInputs(w).length) || fs.find((w) => !before.has(w) && dateInputs(w).length); };
      let R = null;
      for (let t = 0; t < 3 && !R; t++) {
        if (!byText(LC_RE, ".tree-title")) await expandAll();
        const hit = byText(LC_RE, ".tree-title"); if (!hit) break;
        hit.el.click(); hit.el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
        R = await waitFor(isReport, 8000);
      }
      if (!R) return finish(false, "LineCheck현황 메뉴를 못 열었어요");
      for (let k = 0; k < 60 && !(R.jQuery && dateInputs(R).length); k++) { await sleep(250); R = isReport() || R; }
      const $ = R.jQuery, d = R.document;
      if (!$) return finish(false, "LineCheck현황 화면에 jQuery가 없어요");
      step = "조회일";
      const day = job.to || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
      const fmt = (iso, like) => (/^\d{8}$/.test(like) ? iso.replace(/-/g, "") : /^\d{4}\.\d\d\.\d\d$/.test(like) ? iso.replace(/-/g, ".") : /^\d{4}\/\d\d\/\d\d$/.test(like) ? iso.replace(/-/g, "/") : iso);
      const dbs = dateInputs(R);
      dbs.forEach((i) => { const like = $(i).datebox("getValue") || ""; $(i).datebox("setValue", fmt(day, like)); });
      const all = [...d.querySelectorAll("input")];
      if (!all.some((i) => String(i.value).includes(STORE))) { const code = all.find((i) => /store|stor|shop|cd_?str|cd_?shop|매장/i.test(i.id + i.name) && !/nm|name/i.test(i.id + i.name)); if (code) { if ($(code).data("textbox")) $(code).textbox("setValue", STORE); else code.value = STORE; } }
      step = "조회";
      const btn = [...d.querySelectorAll("a, button, input[type=button], span.l-btn-text")].find((b) => /^조\s*회$/.test((b.textContent || b.value || "").trim()));
      if (!btn) return finish(false, "LineCheck현황 조회 버튼을 못 찾았어요");
      const L = loader($, d);
      await L.idle(T.q);
      let hit = null;
      for (let t = 0; t < 2 && !(hit && hit.rows.length); t++) { const prev = L.refs(); press(R, btn.closest("a, button, input") || btn); hit = await L.awaitLoad(prev, T.q); if (!hit) await L.idle(T.q); }
      step = "읽기";
      const title = (c) => String(c.title || "").replace(/<[^>]+>/g, "").trim();
      const NAME = /이름|성명|작성자|사원|담당|아이디|\bID\b|전화|연락|사번|매장|점포/i; // 사람 이름·매장명 칸은 저장 안 함(매장명은 이 매장 줄 고르기에만)
      const txt = (v) => String(v ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
      const grids = L.grids().map((g) => {
        const o = $(g).datagrid("options"), cs = [].concat(...(o.frozenColumns || []), ...(o.columns || [])).filter((c) => c.field), keep = cs.filter((c) => !NAME.test(title(c)));
        const rs = (L.raw(g) || []).slice(0, 60).map((r) => Object.fromEntries(keep.map((c) => [c.field, txt(r[c.field])])));
        // △·X 칸을 누르면 무엇이 열리는지 보려고: 칸 서식(formatter) 이름과 화면에 그려진 칸 속 링크·onclick 앞부분만
        const fm = keep.filter((c) => c.formatter).map((c) => `${c.field}:${String(c.formatter).slice(0, 160)}`).slice(0, 8);
        const links = [...((g.closest && g.closest(".datagrid-wrap, .datagrid")) || d).querySelectorAll("td [onclick], td a")].slice(0, 12).map((a) => (a.getAttribute("onclick") || a.getAttribute("href") || "").slice(0, 160));
        return { id: g.id || "", cols: keep.map((c) => `${c.field}=${title(c)}`), drop: cs.length - keep.length, n: (L.raw(g) || []).length, rows: rs, fm, links };
      });
      // 11/26 KM: O면 O · △면 왜 △인지 확인(△ 칸을 눌러 상세를 읽음) · X면 한글표시사항 앱(수원)에 "X" 알림
      const norm = (v) => (/^[○◯Oo]$/.test(v) ? "O" : /^[Δ△]$/.test(v) ? "△" : /^[XxＸ×]$/.test(v) ? "X" : "");
      const SEC = /FOH|BOH/i, mine = (r, g) => { const st = g.cs.filter((c) => /매장|점포/.test(title(c))).map((c) => txt(r[c.field])); return !st.length || st.some((v) => /수원|1345090/.test(v)) || !st.some((v) => v); };
      const kvAll = (await getK(["lineCheckCfg"].concat(Array.from({ length: 31 }, (_, b) => "lineCheck." + new Date(Date.parse(day + "T00:00:00Z") - b * 864e5).toISOString().slice(0, 10)))).catch(() => ({}))) || {}, LC = kvAll.lineCheckCfg || {}, lcSecs = LC.secs || {};
      /* 11/28 KM "라인체크 알림에 조건·기능 더": 시트 lineCheckCfg = { on, time, lunch, secs, x, kinds: { chk, inp, pic }, min, names, skip, qp, okNote, skipSun }
         단계: 오늘이고 마지막 확인 시각(time) 전이면 '런치'(런치 칸만 · 사진은 안 따짐), 그 뒤·지난 날은 '마지막'(런치+디너+사진). 요청에 phase가 있으면 그대로 */
      const kstN = new Date(Date.now() + 9 * 3600e3), hmN = String(kstN.getUTCHours()).padStart(2, "0") + ":" + String(kstN.getUTCMinutes()).padStart(2, "0");
      const finT = /^\d\d:\d\d$/.test(LC.time || "") ? LC.time : "20:00";
      const phase = job.phase === "lunch" || job.phase === "full" ? job.phase : day === kstN.toISOString().slice(0, 10) && hmN < finT ? "lunch" : "full", lunchOnly = phase === "lunch";
      const judge = (k) => !(lunchOnly && / 디너$/.test(k));
      const kindOn = (k) => !(LC.kinds && LC.kinds[k] === 0);
      const skipWords = (LC.skip == null ? "BRUNCH, 사워도우, sourdough" : String(LC.skip)).split(/[,\n]/).map((w) => w.trim().toLowerCase()).filter(Boolean);
      const skipRow = (r) => { const t = [r.KINDNAME, r.CATEGORYNAME, r.ITEMNAME].map((v) => String(v ?? "").toLowerCase()).join(" "); return skipWords.some((w) => t.includes(w)); };
      const secOn = (key) => { const k = key.split(" ")[0]; return k in lcSecs ? !!lcSecs[k] : k === "FOH" || k === "BOH2"; };
      const status = {}, sum = [], fieldOf = {};
      L.grids().forEach((g) => { const o = $(g).datagrid("options"), cs = [].concat(...(o.frozenColumns || []), ...(o.columns || [])).filter((c) => c.field); (L.raw(g) || []).forEach((r) => { if (!mine(r, { cs })) return; cs.forEach((c) => { const v = norm(txt(r[c.field])); if (!v) return; const m = /^(FOH|BOH\d*)_(LUNCH|DINNER)$/i.exec(c.field), key = m ? `${m[1].toUpperCase()} ${m[2].toUpperCase() === "LUNCH" ? "런치" : "디너"}` : SEC.test(title(c)) ? title(c) : ""; sum.push(`${key || title(c) || c.field}=${v}`); if (key && secOn(key)) { status[key] = v; fieldOf[key] = c.field; } /* 11/26 KM "BOH는 우리는 안 해" → 기본 FOH·BOH2만. 11/28: 알림 설정 화면에서 고름(lineCheckCfg.secs) */ }); }); });
      // 실제 화면(11/26 첫 조회): 열 = DATE · BOH_LUNCH · BOH_DINNER · FOH_LUNCH · FOH_DINNER · BOH2_LUNCH · BOH2_DINNER (+ 마지막 저장일자·시간), 머리글은 LUNCH/DINNER뿐이라 칸 이름(field)으로 구역을 앎
      // △ 상세: 칸 속 링크를 눌러 열린 표·입력칸을 그대로 모양만 남김(규칙은 첫 실제 화면을 본 뒤 붙임). 저장·확인 단추는 안 누름
      const tri = Object.keys(status).filter((k) => status[k] === "△" && judge(k)), detail = {};
      const mainG = new Set(L.grids());
      const evs = L.grids().map((g) => { const o = $(g).datagrid("options"); return ["onClickCell", "onDblClickCell", "onClickRow", "onDblClickRow", "onSelect"].map((k) => (o[k] && !/^function\s*\(\w*(,\s*\w+)*\)\s*\{\s*\}$/.test(String(o[k])) ? `${k}:${String(o[k]).slice(0, 400)}` : "")).filter(Boolean); });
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
            const pd = new Date(Date.parse(day + "T00:00:00Z") - b * 864e5).toISOString().slice(0, 10), pr = kvAll["lineCheck." + pd];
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
        try { const r = await fetch(LABEL_API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "push_notice", store: "suwon", text: say }) }); const j = await r.json(); if (j && j.sent != null) sent = say; } catch (e) {}
      }
      await set("lineCheckProbe", { at: Date.now(), day, url: R.location.href.slice(0, 160), grids, evs, detail });
      await set("lineCheck." + day, { at: Date.now(), phase, status, marks: sum.slice(0, 40), tri, x: xs, why, sent, say });
      const line = Object.keys(status).map((k) => `${k} ${status[k]}`).join(" · ") || "표시 없음";
      return finish(true, `LineCheck현황 ${day.slice(5)}${lunchOnly ? " 런치" : ""} · ${line}${Object.keys(why).map((k) => ` · ${k} △ 이유: ${why[k].miss.length ? "빠짐 " + why[k].miss.length + "개" : "규칙상 빠짐 없음"}${why[k].ask ? " (확인 " + why[k].ask + "줄)" : ""}`).join("")}${say ? (sent === say ? " · 알림 보냄" : LC.on === 0 ? " · 알림 꺼짐" : " · 알림 못 보냄") : ""}`, {});
    } catch (e) {
      return finish(false, `${step}에서 멈춤: ${e && e.message ? e.message : e}`);
    }
  }

  // ---------- Set판매현황 (11/15 KM 승인 "그래 읽고 너도 분석해봐", kind "sets") ----------
  //  실제 화면(11/15 첫 조회): 매장마다 한 줄, 세트 종류마다 수량·금액·% 칸이 옆으로 늘어선 표(treegrid "tg").
  //   칸: 매장코드·매장명·Gross/Total/RESTAURANT/DELIVERY Sales·매장고객수(CUST_CNT)·PPA, 세트 합계(TOT_CNT), 세트별 *_CNT
  //   (ROANDPRE·ROMANTIC·ROMANTIC_SL·PREMIUM·ROMANTIC_CK·MGGGR 골고루·MTDB 미트더블·WINESET·WINE). 구성 메뉴는 이 화면에 없음
  //  하루씩 조회해서 이 매장(1345090) 줄의 세트별 수량·고객수만 시트 setDay.날짜 = { at, cust, tot, rows: [{ s 세트 칸, q 수량 }] } 에 둠. 금액·다른 매장은 저장 안 함
  //  메뉴 경로: 매출정보관리 › 매출분석(폴더) › Set판매현황. 조회·쪽 넘김 말고는 아무것도 누르지 않음. 최근 날부터 읽고 하루마다 바로 저장(창이 닫혀도 남게)
  //  1.11.0: job.today = 1이면 오늘 중간값 → setDay(완결된 하루)가 아니라 setNow = { at, day, partial: 1, cust, tot, rows } 에 둠 (매시간 되풀이 수집)
  //   오늘 줄이 아직 안 나오는 경우(영업 중 잠김)는 실패로 안 적고 그렇다고 적음 → 다음 시간대에 다시
  //  세트 칸 제목(겹 머리글)은 setProbe.heads에. 결과가 계속 비면 저장하지 않고 화면 모양만 setProbe.diag에 남김
  async function runSets() {
    try {
      step = "Set판매현황 메뉴";
      const isMenu = (w) => { try { return !!w.document.querySelector(".tree-title") || /LeftFrame/i.test(w.location.href); } catch (e) { return true; } };
      const dateInputs = (w) => { try { const $w = w.jQuery; return $w ? [...w.document.querySelectorAll("input")].filter((i) => $w(i).data("datebox")) : []; } catch (e) { return []; } };
      const waitFor = async (fn, ms) => { for (let k = 0; k < ms / 200; k++) { const r = fn(); if (r) return r; await sleep(200); } return null; };
      const STAT_RE = /^set\s*판매\s*현황$/i;
      const trees = () => frames().filter((w) => { try { return !!w.document.querySelector(".tree-title"); } catch (e) { return false; } });
      const expandAll = async () => { for (let round = 0; round < 6 && !byText(STAT_RE, ".tree-title"); round++) { let did = 0; for (const w of trees()) { let hits = []; try { hits = [...w.document.querySelectorAll(".tree-hit.tree-collapsed")]; } catch (e) {} for (const h of hits) { let ok = false; try { const $w = w.jQuery, node = h.closest(".tree-node"), root = $w && $w.fn && $w.fn.tree && node ? $w(h).closest("ul.tree") : null; if (root && root.length) { root.tree("expand", node); ok = true; } } catch (e) {} if (!ok) { try { press(w, h); ok = true; } catch (e) {} } if (ok) did++; } } if (!did) break; await sleep(700); } };
      const before = new Set(frames());
      const bodyHas = (w) => { try { return /set\s*판매\s*현황/i.test(w.document.title + " " + (w.document.body ? w.document.body.innerText.slice(0, 2000) : "")); } catch (e) { return false; } };
      const isReport = () => { const fs = frames().filter((w) => w !== window.top && !isMenu(w)); return fs.find((w) => bodyHas(w) && dateInputs(w).length) || fs.find((w) => !before.has(w) && dateInputs(w).length); };
      let R = null;
      for (let t = 0; t < 3 && !R; t++) {
        if (!byText(STAT_RE, ".tree-title")) await expandAll();
        const hit = byText(STAT_RE, ".tree-title"); if (!hit) break;
        hit.el.click(); hit.el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
        R = await waitFor(isReport, 8000);
      }
      if (!R) return finish(false, "Set판매현황 메뉴를 못 열었어요");
      for (let k = 0; k < 60 && !(R.jQuery && dateInputs(R).length); k++) { await sleep(250); R = isReport() || R; }
      const $ = R.jQuery, d = R.document;
      if (!$) return finish(false, "Set판매현황 화면에 jQuery가 없어요");
      const fmt = (iso, like) => (/^\d{8}$/.test(like) ? iso.replace(/-/g, "") : /^\d{4}\.\d\d\.\d\d$/.test(like) ? iso.replace(/-/g, ".") : /^\d{4}\/\d\d\/\d\d$/.test(like) ? iso.replace(/-/g, "/") : iso);
      const dbs = () => [...d.querySelectorAll("input")].filter((i) => $(i).data("datebox"));
      if (!dbs().length) { step = "조회일"; return finish(false, "Set판매현황 조회일 칸을 못 찾았어요"); }
      step = "매장";
      const all = [...d.querySelectorAll("input")];
      if (!all.some((i) => String(i.value).includes(STORE))) { const code = all.find((i) => /store|stor|shop|cd_?str|cd_?shop|매장/i.test(i.id + i.name) && !/nm|name/i.test(i.id + i.name)); if (code) { if ($(code).data("textbox")) $(code).textbox("setValue", STORE); else code.value = STORE; } }
      const btn = [...d.querySelectorAll("a, button, input[type=button], span.l-btn-text")].find((b) => /^조\s*회$/.test((b.textContent || b.value || "").trim()));
      if (!btn) { step = "조회"; return finish(false, "Set판매현황 조회 버튼을 못 찾았어요"); }
      const title = (c) => String(c.title || "").replace(/<[^>]+>/g, "").trim();
      const optsOf = (g) => { try { return $(g).data("treegrid") ? $(g).treegrid("options") : $(g).datagrid("options"); } catch (e) { return $(g).datagrid("options"); } };
      const colsOf = (g) => { const o = optsOf(g); return [].concat(...(o.frozenColumns || []), ...(o.columns || [])).filter((c) => c.field); };
      // treegrid는 getRows가 비어 있을 수 있어 getData를 펼쳐 읽음 (자식 줄까지)
      const rowsOf = (g) => { try { if ($(g).data("treegrid")) { const out = [], walk = (a) => (a || []).forEach((r) => { out.push(r); walk(r.children); }); walk($(g).treegrid("getData")); return out; } } catch (e) {} try { return $(g).datagrid("getRows") || []; } catch (e) { return []; } };
      const isTotal = (r) => Object.values(r).some((v) => /합계|소계|총계|^계$|total/i.test(String(v ?? "").trim()));
      // 1.11.0 (매시간 당일 되풀이): job.today = 1이면 오늘 중간값 → 하루 합계 기록(setDay.날짜)에 섮지 않고 setNow에 둠
      const today = !!job.today;
      // 12/3: today면 끝날(없으면 오늘) 하루만 읽음. 예전엔 날짜 없이 오면 어제부터 28일을 거슬러 읽으며 setNow 한 칸을 28번 덮어써서
      //  가장 옛날 날이 "오늘 중간값"으로 남았음 (11/28 19:16 setNow.day = 10/31 · 시험: order-src/test/gw/e2e-today.mjs D·F)
      const to = today ? job.to || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10) : job.to;
      const from = today ? to : job.from || (() => { const t = new Date(to + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() - 27); return t.toISOString().slice(0, 10); })();
      const keyOf = (day) => (today ? "setNow" : "setDay." + day); // setDay.*는 완결된 하루만
      const have = today || job.force ? {} : await getK(dayKeys("setDay.", from, to, 31)); // 12/5: 그 날들 칸만
      // 첫 판(11/15 15:2x)이 treegrid 줄을 못 읽고 28일을 빈 기록 { at, rows: [] }로 남겼음 → tot 칸이 없는 예전 기록은 다시 읽음
      const fresh = (v) => v && typeof v === "object" && "tot" in v;
      const days = []; for (let x = from; x <= to && days.length < 31; ) { if (job.force || (job.redo || []).includes(x) || !fresh(have[keyOf(x)])) days.push(x); const t = new Date(x + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + 1); x = t.toISOString().slice(0, 10); }
      days.reverse(); // 최근 날부터 (창 시간이 모자라면 옛날 쪽이 다음으로 밀림)
      const L = loader($, d);
      const heads = (g) => (optsOf(g).columns || []).map((row) => row.map((c) => `${c.field || ""}=${title(c)}${c.colspan ? "*" + c.colspan : ""}`));
      let saved = 0, probed = false, used = null, hits = 0; const empty = [], failed = [], chkBad = []; let rem = [];
      const readDay = async (day) => {
        step = "조회 " + day;
        if (!(await L.idle(T.q))) return "busy";
        const ds = dbs(), like = $(ds[0]).datebox("getValue") || "";
        $(ds[0]).datebox("setValue", fmt(day, like)); if (ds[1]) $(ds[1]).datebox("setValue", fmt(day, like));
        const prev = L.refs();
        press(R, btn.closest("a, button, input") || btn);
        const hit = await L.awaitLoad(prev, T.q);
        const g = (hit && hit.grid) || L.grids()[0];
        if (!g) return "timeout";
        const rows = rowsOf(g);
        if (!probed) { probed = true; await set("setProbe", { at: Date.now(), day, grids: L.grids().map((x) => ({ id: x.id || "", tree: !!$(x).data("treegrid"), cols: colsOf(x).map((c) => `${c.field}=${title(c)}`), heads: heads(x), n: rowsOf(x).length })) }).catch(() => {}); }
        if (!hit && !rows.length) return "timeout";
        const cs = colsOf(g), byF = (re) => cs.find((c) => re.test(c.field));
        const stCd = byF(/^CD_?STORE$|^STORE_?CD$|^CD_?STR$|^CD_?SHOP$/i) || cs.find((c) => /매장\s*코드/.test(title(c)));
        if (!stCd) throw new Error(`매장코드 칸이 없어 이 매장 줄을 못 골라요 (머리글: ${cs.map((c) => c.field + "=" + title(c)).join(", ").slice(0, 200)})`);
        const mine = rows.filter((r) => !isTotal(r) && String(r[stCd.field] ?? "").trim() === STORE);
        if (!mine.length) return "empty";
        // 세트 칸: 이름이 _CNT로 끝나는 수량 칸 (고객수·합계는 따로)
        const cnt = cs.filter((c) => /_CNT$/i.test(c.field) && !/^(CUST|TOT)_CNT$/i.test(c.field));
        if (!cnt.length) throw new Error(`세트 수량 칸(_CNT)을 못 찾았어요 (머리글: ${cs.map((c) => c.field + "=" + title(c)).join(", ").slice(0, 200)})`);
        used = { store: stCd.field, sets: cnt.map((c) => c.field) };
        const r = mine[0], q = (f) => { const v = num(r[f]); return isFinite(v) ? v : 0; };
        // 세트 칸의 짜임 (11/16 첫 실제 수집 28일로 확인, 28/28): ROANDPRE = 로맨틱·프리미엄 소계(ROMANTIC + ROMANTIC_SL + PREMIUM + ROMANTIC_CK),
        //  세트 합계 수량(TOT_CNT) = ROANDPRE + 나머지 세트(MGGGR · MTDB · WINESET …), WINE(와인)은 세트 합계에 안 들어감.
        //  예전엔 모든 칸을 그냥 더해 소계·와인이 겹쳐 28일 중 26일이 "합계 다름"으로 나왔음(읽기 오류가 아니었음). 새 세트 칸이 생기면 합계에 든다고 보고 더함 → 안 맞으면 ⚠로 알게 됨
        const SET_SUB = { ROANDPRE: ["ROMANTIC", "ROMANTIC_SL", "PREMIUM", "ROMANTIC_CK"] }, SET_OUT = ["WINE"];
        const nameOf = (c) => c.field.replace(/_CNT$/i, "").toUpperCase(), fOf = new Map(cnt.map((c) => [nameOf(c), c.field])), qn = (n) => (fOf.has(n) ? q(fOf.get(n)) : 0);
        const out = cnt.map((c) => ({ s: c.field.replace(/_CNT$/i, ""), q: q(c.field), ...(SET_SUB[nameOf(c)] ? { sub: 1 } : {}) })).filter((x) => x.q); // sub: 소계 줄(더할 때 빼야 함)
        // 합계 대조: 소계 = 그 부분의 합, 세트 합계 = 소계 + 나머지(소계에 든 칸·와인 빼고)
        const tf = byF(/^TOT_CNT$/i);
        const inSub = new Set(Object.entries(SET_SUB).filter(([k]) => fOf.has(k)).flatMap(([, v]) => v));
        const leafSum = [...fOf.keys()].filter((n) => !inSub.has(n) && !SET_OUT.includes(n)).reduce((a, n) => a + qn(n), 0);
        const subOk = Object.entries(SET_SUB).every(([k, v]) => !fOf.has(k) || qn(k) === v.reduce((a, n) => a + qn(n), 0));
        const off = tf && (Math.abs(q(tf.field) - leafSum) > 0 || !subOk);
        if (off) chkBad.push(day);
        hits++;
        if (off && SUM_BLOCK) return "chk"; // 켜져 있으면 그날은 저장 안 함
        await set(keyOf(day), { at: Date.now(), ...(today ? { day, partial: 1 } : {}), cust: byF(/^CUST_CNT$/i) ? q(byF(/^CUST_CNT$/i).field) : null, tot: byF(/^TOT_CNT$/i) ? q(byF(/^TOT_CNT$/i).field) : null, rows: out });
        saved++; return "ok";
      };
      const again = []; let stuck = 0;
      for (let i = 0; i < days.length && !replaced; i++) {
        if (left() < T.q + T.reserve) { rem = days.slice(i); break; }
        const r = await readDay(days[i]);
        if (r === "empty") empty.push(days[i]); else if (r !== "ok" && r !== "chk") again.push(days[i]);
        if (r === "ok" || r === "empty" || r === "chk") stuck = 0;
        else if (++stuck >= 2) { failed.push(...again.splice(0)); rem = days.slice(i + 1); break; }
        prog(`세트 ${i + 1}/${days.length}일`);
      }
      for (const day of again) { if (replaced || left() < T.q + T.reserve) { failed.push(day); continue; } const r = await readDay(day); if (r === "empty") empty.push(day); else if (r !== "ok" && r !== "chk") failed.push(day); }
      // 이 매장 줄이 없는 날: 다른 날은 읽혔으면(hits) 그날은 세트 없음으로 남김. 한 날도 안 읽혔으면 저장하지 않고 화면 모양만 남김(조회가 안 된 것일 수 있음)
      if (hits) { for (const day of empty) await set(keyOf(day), { at: Date.now(), ...(today ? { day, partial: 1 } : {}), cust: null, tot: 0, rows: [] }).catch(() => {}); }
      else {
        const diag = { at: Date.now(), days: days.length, empty: empty.length, failed: failed.length, grids: L.grids().map((x) => ({ id: x.id || "", tree: !!$(x).data("treegrid"), dg: (() => { try { return ($(x).datagrid("getRows") || []).length; } catch (e) { return -1; } })(), tg: (() => { try { return $(x).data("treegrid") ? ($(x).treegrid("getData") || []).length : -1; } catch (e) { return -2; } })() })),
          dates: dbs().map((i) => $(i).datebox("getValue")), inputs: [...d.querySelectorAll("input, select")].filter((i) => i.type !== "password" && /store|stor|shop|str|매장|brand|area|sel|cmb|gubun|type/i.test(i.id + i.name)).map((i) => `${i.tagName.toLowerCase()}#${i.id || "-"}=${String(i.value).slice(0, 20)}`).slice(0, 12) };
        await merge("setProbe", { diag }).catch(() => {});
      }
      if (!today) await set("misSetScan", { at: Date.now(), from, to: hits ? to : null, days: saved, empty: empty.length, left: rem.length, cols: used, chkBad: chkBad.sort(), rule: 2 }).catch(() => {}); // 당일 중간값(today)은 이 기록을 덮지 않음 · rule 2: 소계·와인을 뺀 새 대조 기준(11/16)으로 본 결과
      const md = (x) => x.slice(5).replace("-", "/"), bad = [...new Set(failed)].sort();
      const text = (today ? "Set판매현황(오늘) " : "Set판매현황 ") + `${saved}일 저장` + (hits && empty.length ? ` · 세트 판매 없음 ${empty.length}일` : "") + (!hits && days.length ? ` · 이 매장 줄이 한 번도 안 나옴(${today ? "영업 중엔 잠겨 있을 수 있음 · " : ""}저장 안 함)` : "") + (bad.length ? ` · 못 받은 날 ${bad.map(md).join(", ")}` : "") + (rem.length ? ` · 남은 ${rem.length}일은 다음에` : "") + (days.length ? "" : " · 새로 받을 날 없음") +
        (chkBad.length ? ` · ⚠ 세트 합계 다른 날 ${chkBad.map(md).join(", ")} (${SUM_BLOCK ? "저장 안 함, " : ""}MIS 화면 확인)` : "");
      if (!hits && days.length) return today ? finish(true, text, { days: 0 }) : finish(false, text, { days: 0 }); // 오늘 줄이 아직 없음은 실패가 아님(영업 중엔 잠겨 있을 수 있음)
      return finish(true, text, { days: saved, more: rem.length });
    } catch (e) {
      return finish(false, `${step}에서 멈춤: ${e && e.message ? e.message : e}`);
    }
  }

  // ---------- 몰이 (11/12): 맡은 요청을 하고, 그새 폰에서 다른 버튼을 눌러 덧붙인 요청(also)도 같은 창에서 이어서 ----------
  //  salesPush = { id, at, status, kind, from, to, also: { menu|gross: { from, to } }, parts: { gross|menu|now: { status, text, doneAt, … } }, cur, prog }
  //  예전엔 두 버튼이 한 칸(salesPush)을 서로 덮어써서, 하나가 도는 중에 다른 걸 누르면 둘 다 꼬였음
  const base = job, k0 = base.kind || "gross", done = {};
  const closeRedo = []; // 1.18.0: 밤에 읽은 날의 확정 Gross가 달랐던 날 → 그날 메뉴·Set을 다시 읽음 (runGross가 채움)
  const labelOf = { gross: "Gross", menu: "메뉴 판매", now: "지금 Gross", scout: "MIS 메뉴 살펴보기", hour: "시간대별 매출", orders: "주문현황", ordtoday: "오늘 주문현황(마감 뒤)", recv: "입고현황", sets: "Set판매현황", xfer: "매장간재고이동", linecheck: "LineCheck현황", ledger: "비교수불부", stockscout: "재고마감관리 살펴보기", stockreg: "실사재고 넣기" };
  // 종류별 할 일 (11/13): 새 종류는 여기에 더하면 확장을 다시 깔지 않아도 됨. 모르는 종류는 하지 않고 그렇게 적음
  const RUN = { gross: () => runGross(), now: () => runGross(), menu: () => runMenu(), scout: () => runScout(), hour: () => runHour(), orders: () => runOrders(), ordtoday: () => runOrders(), recv: () => runRecv(), sets: () => runSets(), xfer: () => runXfer(), linecheck: () => runLineCheck(), stockscout: () => runStockScout(), stockreg: () => runStockReg(), ledger: () => runLedger() };
  const needRange = (k) => /^(gross|menu)$/.test(k);
  //  1.17.0: today(오늘 중간값)도 종류마다 같이 넘겨야 함. 예전엔 also로 덧붙인 sets의 today:1이 job을 만들 때 빠져서
  //   오늘 중간값이 완결된 하루 기록(setDay.날짜)에 섞였음(매시간 :40 수집). 지금은 req.today → job.today로 그대로 전달
  const queue = [[k0, { from: base.from, to: base.to, force: base.force, today: base.today, ym: base.ym, scout: base.scout }]];
  // 11/26 KM 라인체크 · 11/28 알림 설정 화면(시트 lineCheckCfg = { time, secs, skipSun }): 당일 되풀이(12·16·20시) 중 고른 시각 뒤에 도는 때마다 덧붙여 조회. 기본 20:00 · 런치 먼저 확인(lunch)을 켜면 그 시각부터도 · 일요일 쉬기는 켰을 때만
  //  12/3: 확장이 내는 되풀이 요청(periodic.js periodBundle)의 now 본체에는 today 표시가 없고 src "pc-hour"만 있음 → 예전 조건(base.today)으로는 상시 수집을 켜도 한 번도 안 덧붙었음 (시험: order-src/test/gw/e2e-today.mjs A)
  if (k0 === "now" && (base.today || base.src === "pc-hour")) {
    const t = new Date(Date.now() + 9 * 3600e3), c = ((await getK("lineCheckCfg").catch(() => ({}))) || {}).lineCheckCfg || {};
    const tm = /^\d\d:\d\d$/.test(c.time || "") ? c.time : "20:00", hm = String(t.getUTCHours()).padStart(2, "0") + ":" + String(t.getUTCMinutes()).padStart(2, "0");
    const lu = /^\d\d:\d\d$/.test(c.lunch || "") ? c.lunch : "";
    if (!(c.skipSun === 1 && t.getUTCDay() === 0) && (hm >= tm || (lu && hm >= lu))) queue.push(["linecheck", { to: t.toISOString().slice(0, 10) }]);
  }
  /* 12/14: 오늘 주문현황(마감 뒤)을 14:33~15:30 서버 요청(ordtoday)으로 못 읽었으면, 14:30 뒤 다른 일로 창이 열릴 때(16·20시 되풀이, 마감 수집 등) 덧붙여 읽음 */
  if (k0 !== "ordtoday" && /^pc/.test(String(base.src || ""))) { /* PC가 스스로 연 창만(pc·pc-hour·pc-close) — 폰에서 누른 요청은 길게 만들지 않음 */
    const t = new Date(Date.now() + 9 * 3600e3), day = t.toISOString().slice(0, 10), hm = t.getUTCHours() * 60 + t.getUTCMinutes();
    if (hm >= 14 * 60 + 30 && hm <= 23 * 60 + 30) {
      const g = await getK(["misOrderToday", "misOrder." + day]).catch(() => null);
      const mt = (g && g.misOrderToday) || {}, mo = (g && g["misOrder." + day]) || {};
      if (g && mt.day !== day && !(Number(mo.at) >= Date.parse(day + "T14:30:00+09:00"))) queue.push(["ordtoday", { from: day, to: day }]);
    }
  }
  try {
    while (queue.length && !replaced) {
      const [kind, req] = queue.shift();
      // 계획표(gw-plan)에서 덧붙인 일(시간대별·주문현황)은 날짜 없이 옴 → 어제(한국 날짜)까지로 (11/13: 날짜가 없으면 시간대별이 Invalid Date로 멈추던 것)
      const yest = new Date(Date.now() + 9 * 3600e3 - 864e5).toISOString().slice(0, 10);
      // 12/3: today(오늘 중간값)는 그 일에 적힌 것만 봄(본체의 today를 덧붙은 일이 물려받지 않음). 예전엔 today 본체에 덧붙은 계획표 sets가 28일치를 setNow에 덮어썼음. today인 sets는 끝날을 어제로 채우지 않음(runSets가 오늘로 채움)
      job = { ...base, kind: kind === "gross" ? undefined : kind, from: req.from, to: req.to || (needRange(kind) || (req.today && kind === "sets") ? req.to : yest), force: req.force, today: req.today, ym: req.ym ?? base.ym, scout: req.scout ?? base.scout, redo: req.redo };
      step = "시작"; Object.keys(diag).forEach((k) => delete diag[k]);
      if (kind !== k0) await merge("salesPush", { cur: kind, prog: null }).catch(() => {});
      const r = left() < T.reserve ? { ok: false, text: "시간이 모자라 시작 못 함 · 다시 눌러 주세요", extra: {} } : RUN[kind] ? await RUN[kind]() : { ok: false, text: "모르는 종류라 하지 않음: " + String(kind).slice(0, 20), extra: {} };
      await progQ.catch(() => {});
      if (replaced) break;
      done[kind] = r;
      // 이 종류의 결과를 바로 적음 (다른 종류가 이어지더라도 폰에는 먼저 ✓가 보이게)
      const d1 = await merge("salesPush", { parts: { [kind]: { status: r.ok ? "done" : "error", doneAt: Date.now(), text: r.text, ...r.extra } }, cur: null, prog: null }).catch(() => null);
      const q = (d1 && d1.salesPush) || (await getK("salesPush").catch(() => ({}))).salesPush || {};
      if (q.id !== base.id) { replaced = true; break; }
      Object.keys(q.also || {}).forEach((k) => { if (RUN[k] && k !== "now" && !done[k] && !queue.some(([x]) => x === k) && q.also[k] && (!needRange(k) || (q.also[k].from && q.also[k].to))) queue.push([k, q.also[k]]); });
      // 1.18.0: 밤 값과 확정 Gross가 다른 날이 있으면 그날 메뉴 판매·Set판매현황도 이 창에서 다시 읽음 (이미 줄 선 같은 종류가 있으면 그 범위에 그날을 넣음)
      if (closeRedo.length) {
        const dd = closeRedo.splice(0).sort(), lo = dd[0], hi = dd[dd.length - 1];
        ["menu", "sets"].forEach((k) => {
          const hit = queue.find(([x]) => x === k);
          if (hit) { const q0 = hit[1] || {}; hit[1] = { ...q0, ...(q0.from && q0.from > lo ? { from: lo } : {}), ...(q0.to && q0.to < hi ? { to: hi } : {}), redo: (q0.redo || []).concat(dd) }; }
          else if (!done[k]) queue.push([k, { from: lo, to: hi, redo: dd }]);
        });
      }
    }
    if (!replaced) {
      const kinds = Object.keys(done), okAll = kinds.every((k) => done[k].ok), first = done[k0] || { text: "", extra: {} };
      const text = kinds.length > 1 ? kinds.map((k) => `${labelOf[k] || k}: ${done[k].text}`).join("\n") : first.text;
      await merge("salesPush", { status: okAll ? "done" : "error", doneAt: Date.now(), text, ...first.extra, cur: null, prog: null });
    }
  } catch (e) {
    // 최종 상태를 못 적음(시트 연결 끊김 등): 확장이 시간 초과로 정리함
  } finally { window.__misSalesBusy = false; }
})();
