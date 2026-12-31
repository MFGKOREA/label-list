// MIS 자동 대기: PC의 MIS [주문등록] 화면에서 북마크로 한 번 켜 두면, 폰 발주앱의 [MIS로 보내기]를 기다렸다가 자동으로 넣고 저장
//  1) 20초마다 시트의 전송 상태만 가볍게 확인(?api=1&status=1 — 품목·수량은 안 받음) → misPush(오늘 날짜·pending)가 있으면 mis.js의 입력·저장을 확인창 없이 실행 (이때만 전체를 받음)
//  2) 결과(완료/확인 필요)를 misPush에 적어 폰에서 보이게, 2분마다 misAgent에 "살아 있음" 기록
//  3) MIS 로그인이 풀리지 않게 10분마다 MIS 화면을 가볍게 다시 불러옴 (읽기만)
//  이 탭을 닫거나 새로고침하면 꺼짐 → 북마크를 다시 누르면 됨
//  크롬 확장(gw-agent)이 켤 때는 ?quiet=1 → 알림창 없이, 주문등록 화면이 2분 넘게 안 보이면 새로고침(로그인 풀림 → 확장이 다시 로그인)
(() => {
  const QUIET = /[?&]quiet=1/.test((document.currentScript || {}).src || "");
  const WARM = /[?&]warm=1/.test((document.currentScript || {}).src || ""); // 확장 대기 창: 확장이 요청을 보면 바로 깨움(__misKick), 스스로는 1분마다만
  const EAGER = QUIET && !WARM; /* 12/11 속도: 확장이 전송을 보고 방금 연 창 → 상태를 먼저 읽지 않고 바로 맡으러 감 (예전엔 상태 읽기 2초 → 맡았다고 적기 → 1.2초 → 다시 읽기 2초) */
  const say = (m) => { if (!QUIET) alert(m); };
  const API = "https://script.google.com/macros/s/AKfycbw56Q_Q3m0ZyZSHlAlRru2MZZ4-Lqj4tvfXFOfhH_YLi4HOiLn9Cj2yEbARK9LTk00t5Q/exec";
  const VER = "7"; // 5: 단계 글(misPush.prog) · 6: 12/5 겹쳐 읽기·단계 시각(tm) · 7: 12/11 한 번에 맡기(claim)·취소는 뒤에서 지켜봄·결과 한 요청·첫 주문그룹 미리 열기
  const ME = Math.random().toString(36).slice(2, 8); // 이 탭 이름 (탭 2개가 같이 받을 때 하나만 하게)
  if (window.__misAgent) { say("이미 자동 대기 중이에요. (이 탭을 닫지 마세요)"); return; }
  window.__misAgent = true;
  window.__misAgentMode = true;
  const pad = (n) => String(n).padStart(2, "0");
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const hm = (t) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  // MIS 탭(주문현황·주문등록 …)마다 프레임이 있고 주문현황에도 dataGrid1이 있음 → 주문그룹 버튼(#custBtn)이 있는 주문등록 프레임을 고름
  const find = (top) => {
    const all = [];
    const walk = (w) => { try { if (w.jQuery && w.document.getElementById("dataGrid1")) all.push(w); for (let i = 0; i < w.frames.length; i++) walk(w.frames[i]); } catch (e) {} };
    walk(top);
    const has = (w, sel) => { try { return !!w.document.querySelector(sel); } catch (e) { return false; } };
    return all.find((w) => has(w, "#custBtn input.btn_basic")) || all.find((w) => typeof w.fn_Save === "function" && has(w, "#custBtn")) || all.find((w) => typeof w.fn_Save === "function") || all[0] || null;
  };
  // 가게 키: 확장이 넣어 줄 땐 주소의 k=, 북마크로 켤 땐 이 MIS 브라우저에 저장해 둔 값 (시트가 잠겨 있으면 필요)
  const KEY = (() => { let k = ""; try { k = new URL(document.currentScript.src).searchParams.get("k") || ""; } catch (e) {} try { if (k) localStorage.setItem("orderAppKey", k); else k = localStorage.getItem("orderAppKey") || ""; } catch (e) {} return k; })();
  const withKey = (u) => u + (KEY ? "&k=" + encodeURIComponent(KEY) : "");
  // 가벼운 확인: 상태만(품목·수량 없음) 받고, 맡은 뒤에만 전체를 받음 → 20초마다 시트 전체를 읽지 않음
  //  시트 스크립트가 아직 status=1을 모르면(옛 것) 예전처럼 전체를 받아 씀
  // 12/11: 새 서버(build 2026-12-11~)는 상태 응답에 sig를 줌 → wait·sig를 붙이면 바뀔 때까지 기다렸다 답함. srvNew: null 모름 · true 새 서버 · false 옛 서버
  let srvNew = null, lastSig = "";
  const stat = async (wait) => {
    const s = await (await fetch(withKey(API + "?api=1&status=1" + (wait && lastSig ? "&wait=" + wait + "&sig=" + encodeURIComponent(lastSig) : "") + "&t=" + Date.now()))).json();
    if (s && s.status) { lastSig = s.sig || ""; srvNew = !!(s.sig && String(s.build || "") >= "2026-12-11"); } /* 응답마다 다시 정함 — 켜 둔 탭이 서버가 바뀐 뒤에도 예전 길에 굳지 않게 (예전 길과 새 길이 섞이면 두 탭이 같은 전송을 맡을 수 있음) */
    return s;
  };
  const get = async () => {
    const s = await stat(0);
    if (s && s.status) return s.status;
    if (s && s.ok && s.data) return s.data; // 옛 스크립트는 status=1에도 전체를 줌 → 그대로 씀 (예전엔 한 번 더 받아서 2초 낭비)
    const j = await (await fetch(withKey(API + "?api=1&t=" + Date.now()))).json();
    if (!j.ok && j.auth) { state = "가게 키 필요 (확장 창에서 입력)"; throw new Error("auth"); }
    return j.data || {};
  };
  const getFull = async () => { const j = await (await fetch(withKey(API + "?api=1&t=" + Date.now()))).json(); if (!j.ok && j.auth) { state = "가게 키 필요 (확장 창에서 입력)"; throw new Error("auth"); } return j.data || {}; };
  const set = (key, value) => fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "set", key, value, k: KEY }) });
  // 바뀐 칸만 씀 (11/16 #16): 결과를 통째로 set 하면 그새 들어온 새 요청을 지움 → 남의 칸·새 요청을 건드리지 않게
  const merge = (key, patch) => fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "merge", key, patch, k: KEY }) });
  const post = async (body) => (await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ ...body, k: KEY }) })).json();
  const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
  // 맡기. 새 서버: 한 요청(claim)으로 — 기다리는 전송이면 서버가 잠금 안에서 running·내 이름으로 바꾸고 won을 줌 (p가 없으면 오늘 기다리는 전송)
  //  옛 서버("알 수 없는 요청"): 예전처럼 맡았다고 적고 1.2초 뒤 다시 읽어 내 이름이 남아 있을 때만
  const claim = async (p) => {
    const t0 = Date.now();
    if (srvNew !== false) {
      const j = await post({ action: "claim", key: "misPush", ...(p && p.id != null ? { id: p.id } : {}), date: today(), by: ME, startAt: t0 });
      if (j && !j.ok && j.auth) { state = "가게 키 필요 (확장 창에서 입력)"; throw new Error("auth"); }
      if (j && j.ok && "won" in j) { srvNew = true; return { won: !!j.won, mp: (j.data || {}).misPush || {} }; }
      srvNew = false;
    }
    if (!p) { p = (await get()).misPush; if (!(p && p.date === today() && p.status === "pending")) return { won: false, mp: p || {} }; }
    await set("misPush", { ...p, status: "running", startAt: t0, by: ME });
    await sleep(1200);
    const q = (await get()).misPush || {}; // 상태(id·by)만 보면 됨 → 가벼운 확인으로
    return { won: q.by === ME && q.id === p.id, mp: { ...p, ...q }, req: p };
  };

  // 화면 표시: 탭 제목 앞에 [자동대기], 주문등록 화면 오른쪽 아래에 상태 배지
  const baseTitle = document.title.replace(/^\[[^\]]*\]\s*/, "");
  let state = "대기 중", last = 0;
  const badge = () => {
    document.title = `[자동대기] ${baseTitle}`;
    const W = find(window.top), doc = W ? W.document : document;
    let el = doc.getElementById("appAgentBadge");
    if (!el && doc.body && doc.body.tagName === "BODY") {
      el = doc.createElement("div"); el.id = "appAgentBadge";
      el.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:99999;background:#222;color:#fff;font:700 12px/1.4 sans-serif;padding:8px 12px;border-radius:10px;box-shadow:0 2px 10px rgba(0,0,0,.25);pointer-events:none";
      doc.body.appendChild(el);
    }
    if (el) el.textContent = `발주앱 자동입력 · ${state}${last ? ` · ${hm(last)} 확인` : ""}${W ? "" : " · 주문등록 화면 아님"}`;
  };

  // 전송 하나를 맡아 넣고 결과를 적음. p0 = 방금 읽은 요청 (EAGER 첫 실행은 null → 서버가 오늘 기다리는 전송을 골라 줌)
  //  12/5 KM "발주전송 속도": 맡기 · mis.js 받기 · 발주에 쓸 칸(오늘 입력·품목표·지난 대조값) 받기를 한꺼번에. 미리 받은 칸은 __misDb로 mis.js에 넘김. tm = 단계 시각(폰이 누른 뒤 몇 초) → misPush.tm
  //  12/11 KM "발주 전송속도 엄청나게": ① 맡기를 한 요청으로 ② 맡기를 기다리는 동안 첫 주문그룹을 미리 엶(읽기만) ③ 취소는 뒤에서 지켜보고 mis.js는 깃발만 봄(예전엔 주문그룹마다 2초씩 물어봄)
  //   ④ 단계 글은 캐시에만(시트 쓰기 줄을 안 탐) ⑤ 결과·MIS를 따라온 발주칸·지난 대조값을 한 요청으로(조건: 아직 내 전송일 때만 → 마지막 다시 읽기 2초가 없어짐)
  const CANCEL0 = "⏹ 전송 취소함 · 폰에서 멈춤\nMIS에 아무것도 안 넣었어요";
  // 맡기 응답이 끊겼거나(서버엔 내 이름으로 running) 결과 쓰기가 계속 실패했을 때: 다음 확인에서 이어 함 — filled = 넣기를 시작한 전송(두 번 넣지 않게), held = 못 적은 결과
  let filled = null, held = null;
  const sendHeld = async () => {
    const h = held; if (!h) return false;
    const j = await post(h.body).catch(() => null);
    if (!j || !j.ok) return false;
    if (held === h) held = null;
    state = j.skipped ? "새 요청이 들어와 이 결과는 넘김" : h.state; badge(); return true;
  };
  const runJob = async (p0, mine) => {
    const t0 = Date.now(), day = today(), dayKey = "input." + day, r1 = (ms) => Math.round(ms / 100) / 10;
    window.__misDb = null;
    // misPush를 맨 앞에: 같은 응답의 misPush가 이 전송이면 '요청 뒤에 읽은 자료' (폰은 입력 저장이 시트에 닿은 뒤에 전송을 적음)
    const preQ = fetch(withKey(API + "?api=1&keys=" + encodeURIComponent(["misPush", dayKey, "master.foh", "master.order", "misKnown"].join(",")) + "&t=" + Date.now()))
      .then((r) => r.json()).then((j) => (j && j.ok && !j.auth && j.data ? { at: Date.now(), j } : null), () => null);
    const filling = fillNow().catch(() => {}); // 고친 mis.js를 매번 새로 받아서 씀 (북마크 다시 안 눌러도 됨)
    if (QUIET) filling.then(() => { try { if (typeof window.__misPreopen === "function") window.__misPreopen(); } catch (e) {} }); /* 확장이 연 전용 창에서만 미리 엶 — 사람이 쓰는 MIS 탭(북마크)은 맡은 뒤에만 건드림 */
    let c;
    try { c = mine ? { won: true, mp: p0 } : await claim(p0); } catch (e) { await preQ; throw e; }
    const p = c.mp || {}, NEW = !!srvNew; /* 이 전송은 끝까지 한 길로 (중간에 서버가 바뀌어도) */
    if (!c.won) {
      // 폰이 PC가 맡기 전에 취소해 둔 전송(cancel): 결과를 적어 폰이 '취소하는 중'에 머물지 않게 (새 서버만 · 조건: 아직 그 취소 상태일 때)
      if (NEW && p.id != null && p.date === day && p.status === "cancel" && !p.doneAt && !p.by) { /* by가 있으면 다른 탭이 넣는 중 → 그 탭이 결과를 적음 */ await post({ action: "merge", key: "misPush", patch: { status: "error", doneAt: Date.now(), text: CANCEL0 }, if: { id: p.id, status: "cancel" } }).catch(() => {}); state = "전송 취소됨"; badge(); }
      await preQ; return;
    }
    if (p.status === "error") { state = "전송 취소됨"; badge(); await preQ; return; } /* (옛 서버) 폰이 맡기 전에 취소 — 글은 폰이 적음 */
    if (p.status === "cancel") { await merge("misPush", { status: "error", doneAt: Date.now(), text: CANCEL0 }); state = "전송 취소됨"; badge(); await preQ; return; } /* (옛 서버) 맡는 사이 취소가 옴 */
    const tm = { pick: r1(t0 - (p.at || t0)), v: 7, srv: NEW ? 1 : 0, ...(mine ? { again: 1 } : {}) }, sec = () => r1(Date.now() - (p.at || t0));
    tm.claim = sec();
    // 12/9 KM "전송취소": 폰이 취소하면 misPush.status = "cancel". 새 서버: 뒤에서 상태를 기다렸다 받아(바뀌면 바로 옴) 깃발만 세움 → mis.js는 기다리지 않고 깃발을 봄(__misCancelNow)
    //  옛 서버: 예전처럼 mis.js가 주문그룹마다 물어봄(__misCancel). error = 폰이 아직 pending으로 보고 바로 취소함 (PC가 맡은 것과 엇갈림)
    let cancelled = false, watching = true;
    if (NEW) {
      (async () => { while (watching) { const at = Date.now(); try { const m = ((await stat(8)) || {}).status; const mp = (m && m.misPush) || {}; if (mp.id === p.id && /cancel|error/.test(mp.status || "")) cancelled = true; } catch (e) { await sleep(1500); } if (Date.now() - at < 400) await sleep(400); } })();
      window.__misCancelNow = () => cancelled;
      window.__misCancel = async () => cancelled;
    } else window.__misCancel = async () => { const c2 = (await get()).misPush || {}; return c2.id === p.id && /cancel|error/.test(c2.status || ""); };
    state = "MIS 입력 중"; badge();
    // 11/17 KM "로딩바 위에 어떤 상황인지": 단계 글(화면 띄움 → 넣는 중 → 저장 → 확인). 같은 글은 안 쓰고, 쓰는 중이면 마지막 것만. 새 서버는 캐시에만(action prog), 옛 서버는 misPush.prog에
    let progQ = Promise.resolve(), progLast = "", progNext = null, writing = false;
    const progSend = (v) => (NEW ? post({ action: "prog", key: "misPush", id: p.id, prog: v, progAt: Date.now() }) : merge("misPush", { prog: v, progAt: Date.now() }));
    const prog = (m) => { m = String(m || "").slice(0, 80); if (!m || m === progLast) return; progLast = m; progNext = m; if (writing) return; writing = true;
      progQ = (async () => { while (progNext !== null) { const v = progNext; progNext = null; await progSend(v).catch(() => {}); } writing = false; })(); };
    window.__misProg = prog;
    prog("MIS 주문등록 화면 띄움 · 입력 준비");
    let r;
    await filling; const pre = await preQ;
    if (pre && pre.j.data.misPush && pre.j.data.misPush.id === p.id) window.__misDb = pre; // 아니면 mis.js가 새로 받음
    tm.data = sec();
    filled = p.id;
    try { r = typeof window.__misFill === "function" ? await window.__misFill(true) : { ok: false, text: "자동입력 스크립트를 못 불러왔어요 (PC 인터넷 확인) → MIS에 직접 넣어 주세요" }; } catch (e) { r = { ok: false, text: "중간에 멈춤: " + (e && e.message ? e.message : e) }; }
    if (!r) r = { ok: false, text: "실행 안 됨" };
    tm.fill = sec(); if (r.tm) tm.mis = r.tm; /* mis.js 안쪽: 주문그룹 열기·저장에 걸린 시간 */
    watching = false; window.__misProg = null; window.__misCancel = null; window.__misCancelNow = null; progNext = null; // 12/5: 남은 단계 글은 버림 (결과가 바로 뒤에 감)
    if (/이미 입력 중/.test(r.text || "")) { // 다른 입력이 끝나면 다음 확인 때 다시
      filled = null;
      await post({ action: "merge", key: "misPush", patch: { status: "pending", by: null, startAt: null }, if: { id: p.id, by: ME } }).catch(() => {}); /* 옛 서버는 조건(if)을 모르고 그냥 합침 */
      state = "대기 중"; return;
    }
    // 11/28 KM "앱이 MIS를 따라가야지": 이번에 맞춰진 MIS 값(misKnown) · MIS에서 직접 넣은 값을 앱 오늘 발주칸에(adopt, 바뀐 칸만)
    const adoptN = r.adopt ? Object.keys(r.adopt).length : 0, adoptPatch = {};
    if (adoptN) Object.entries(r.adopt).forEach(([n, q]) => { adoptPatch[n] = { o: q > 0 ? String(q) : "", mis: 1 }; });
    const unsureN = r.unsure ? Object.keys(r.unsure).length : 0; /* 저장됐는지 확인하지 못한 품목(u): 다음 전송 때 MIS 값이 아니라 앱 값을 넣음 */
    const knownVal = (r.known && Object.keys(r.known).length) || unsureN ? { date: day, at: Date.now(), q: r.known || {}, ...(unsureN ? { u: r.unsure } : {}) } : null;
    const CANCEL1 = "⏹ 전송 취소함 · 폰에서 멈춤 (이미 다 넣은 뒤라 아래 결과 그대로)\n\n";
    const result = () => ({ status: r.ok ? "done" : "error", doneAt: Date.now(), text: r.text, saved: r.saved, total: r.total, adopt: adoptN, tm });
    const doneState = () => (r.ok ? `${hm(Date.now())} 저장 완료` : r.cancelled ? `${hm(Date.now())} 전송 취소됨` : `${hm(Date.now())} 확인 필요`);
    if (NEW) {
      // 한 요청으로: 조건(아직 내 전송) → MIS를 따라온 발주칸 → 결과 → 지난 대조값. 그새 새 요청이 들어왔으면 서버가 모두 안 씀(skipped) — 덮어써서 새 요청이 사라지지 않게 (11/16 #16)
      if (!r.cancelled && cancelled) r = { ...r, ok: false, cancelled: true, text: CANCEL1 + (r.text || "") }; /* 다 넣고 결과를 적기 직전에 취소가 옴 */
      tm.done = sec();
      const also = [...(adoptN ? [{ action: "merge", key: dayKey, patch: adoptPatch }] : []), ...(knownVal ? [{ action: "set", key: "misKnown", value: knownVal, after: 1 }] : [])];
      const body = { action: "merge", key: "misPush", patch: result(), if: { id: p.id, by: ME }, also };
      let j = null;
      for (let i = 0; i < 3 && !j; i++) { if (i) await sleep(1500); j = await post(body).catch(() => null); if (j && !j.ok) j = null; }
      if (!j) { held = { id: p.id, body, state: doneState() }; throw new Error("result"); } /* MIS에는 넣었는데 결과를 못 적음 → 다음 확인마다 다시 적음 (tick) */
      if (j.skipped) { state = "새 요청이 들어와 이 결과는 넘김"; badge(); return; }
    } else {
      // 결과를 적기 직전에 요청이 아직 내 것인지 다시 봄 (11/16 #16): 입력하는 사이 새 요청이 들어왔으면 이 결과는 넘김
      const q2 = (await get()).misPush || {};
      if (q2.id !== p.id || q2.by !== ME) { state = "새 요청이 들어와 이 결과는 넘김"; badge(); return; }
      if (!r.cancelled && /cancel|error/.test(q2.status || "")) r = { ...r, ok: false, cancelled: true, text: CANCEL1 + (r.text || "") };
      // 12/5: MIS 값을 앱에 옮기는 것(adopt)은 결과보다 먼저 (폰이 결과를 보고 다시 읽을 때 들어 있게) · 지난 대조값(misKnown)은 결과 바로 뒤에
      if (adoptN) await merge(dayKey, adoptPatch).catch(() => {});
      tm.done = sec();
      const doneQ = merge("misPush", result());
      const knownQ = knownVal ? set("misKnown", knownVal).catch(() => {}) : null;
      await doneQ; await knownQ; await progQ.catch(() => {});
    }
    state = doneState();
  };

  let busy = false, beatAt = 0, aliveAt = Date.now(), miss = 0;
  const tick = async () => {
    if (busy) return; busy = true;
    try {
      const db = await get(); last = Date.now();
      const p = db.misPush, W = find(window.top);
      // 대기 창(1분 확인)에서도 2분마다 기록되게 (3분이면 폰이 "연결 안 됨"으로 깜빡임)
      if (Date.now() - beatAt >= 110000) { beatAt = Date.now(); set("misAgent", { at: Date.now(), grid: !!W, ver: VER, auto: QUIET }).catch(() => {}); }
      miss = W ? 0 : miss + 1;
      if (QUIET && miss >= 6) { location.reload(); return; }
      if (p && p.date === today() && p.status === "pending") await runJob(p);
      else if (p && p.date === today() && p.status === "running" && p.by === ME) { /* 내가 맡은 것으로 남아 있는데 이 탭은 쉬는 중 */
        if (held && held.id === p.id) await sendHeld(); /* 결과를 못 적었던 전송 → 다시 적음 */
        else if (filled !== p.id) await runJob(p, true); /* 맡기 응답이 끊겨 시작도 못 한 전송 → 지금 넣음 (넣기를 시작했던 전송은 다시 넣지 않음) */
      } else if (held && !(p && p.id === held.id)) held = null; /* 새 전송이 들어옴 → 옛 결과는 버림 */
      // MIS 로그인 유지: 10분마다 지금 화면 주소를 다시 요청 (화면은 안 바뀜)
      if (W && Date.now() - aliveAt > 600000) { aliveAt = Date.now(); fetch(W.location.href, { credentials: "include" }).catch(() => {}); }
      if (state === "대기 중" || /완료|확인 필요/.test(state)) badge();
    } catch (e) {
      if (e.message !== "auth") state = "시트 연결 안 됨"; badge();
    } finally { busy = false; }
  };

  function loadFill() {
    return new Promise((ok, no) => {
      const s = document.createElement("script");
      s.charset = "utf-8";
      s.src = withKey("https://mfgkorea.github.io/label-list/mis.js?agent=1&t=" + Date.now());
      s.onload = () => { s.remove(); ok(); };
      s.onerror = () => { s.remove(); no(new Error("load")); };
      (document.body || document.documentElement).appendChild(s);
    });
  }
  // 켤 때 받은 mis.js가 5초 안쪽이면 그대로 씀 (예전엔 켤 때 한 번 · 맡을 때 또 한 번 받음)
  let fillQ = null, fillAt = 0;
  const fillNow = () => { if (!fillQ || Date.now() - fillAt > 5000) { fillAt = Date.now(); fillQ = loadFill(); fillQ.catch(() => { fillQ = null; }); } return fillQ; };
  const boot = fillNow();
  // 확장이 전송 때문에 연 창이면 mis.js를 받는 것과 동시에 맡으러 감 (그 밖에는 예전처럼 mis.js를 받은 뒤 첫 확인)
  if (EAGER) { busy = true; beatAt = Date.now(); /* 살아 있음 기록은 확장이 적는 중 → 첫 2분은 안 적음 (시트 쓰기 줄을 비워 둠) */
    runJob(null).then(() => { last = Date.now(); if (state === "대기 중" || /완료|확인 필요/.test(state)) badge(); }, (e) => { if (!e || e.message !== "auth") state = "시트 연결 안 됨"; badge(); }).finally(() => { busy = false; }); }
  boot.then(
    () => { badge(); if (!EAGER) tick(); setInterval(tick, WARM ? 60000 : 20000); window.__misKick = () => tick(); say("발주앱 자동 대기를 켰어요.\n이 탭은 주문등록 화면으로 열어 두세요 (닫거나 새로고침하면 꺼져요)."); },
    () => { if (!EAGER) window.__misAgent = false; else setInterval(tick, 20000); say("자동입력 스크립트를 못 불러왔어요. 인터넷 연결을 확인해 주세요."); });
})();
