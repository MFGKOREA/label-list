// GW 공통 규칙 · 기억과 판단: 실행 기록 → 걸린 시간·실패 배우기 → 지금 상태 → 스스로 다시 읽을 것 고르기
//  기록(gwRuns) = { v: 1, at, list: [{ id, k 종류, src 누가 시킴, t0, t1, ok 1|0, c 원인 코드, s 짧은 글, n 줄 수, v 스크립트 판, d 자료 끝날, bf 1 빈 날 채우기 }] }  최근 것이 뒤
//  날짜별 출처(gwDays) = { v: 1, days: { "YYYY-MM-DD": { [종류]: { at 읽은 시각, n 줄 수, v 스크립트 판, ng: 1 마감 직후 값(확정 전), none: 1 자료 없음 확인, hold: 지문 } } } }
const RUN_MAX = 300;
const DAYS_MAX = 45;
const runList = (log) => (Array.isArray(log) ? log : arr(log && log.list)).filter((r) => isObj(r) && r.k && r.t1 > 0);
function runAdd(log, run, max) {
  const r = { id: run.id, k: str(run.k).slice(0, 12), src: str(run.src).slice(0, 14), t0: Math.round(run.t0 || run.t1), t1: Math.round(run.t1), ok: run.ok ? 1 : 0 };
  const c = run.ok ? run.c || "" : run.c || code(run.s) || "unknown"; if (c) r.c = c;
  if (run.s) r.s = mask(run.s, 90); if (run.n != null && isFinite(run.n)) r.n = +run.n; if (run.m != null && isFinite(run.m)) r.m = +run.m; if (run.v) r.v = str(run.v).slice(0, 16); if (run.d) r.d = str(run.d).slice(0, 10); if (isObj(run.tm)) r.tm = run.tm; if (run.bf) r.bf = 1;
  const list = runList(log).filter((x) => !(x.id === r.id && x.k === r.k)); /* 같은 실행의 더 늦은(진짜) 결과가 앞의 것을 갈아치움 */
  list.push(r); list.sort((a, b) => a.t1 - b.t1);
  return { v: 1, at: r.t1, list: list.slice(-(max || RUN_MAX)) };
}
// 옛 수집 스크립트는 보름·한 달 치가 통째로 0줄이어도 '됨 · 조회 결과 없음'으로 적었음(12/31 아침 세 화면) → 조회 실패로 셈 (새 스크립트는 줄 수 n 이나 원인 코드를 같이 적음)
const blankRun = (k, p) => p.status === "done" && /^(orders|recv|xfer)$/.test(k) && p.n == null && !p.code && /조회 결과 없음/.test(str(p.text));
// 끝난 요청 하나 → 기록할 줄들. key "misPush" | "salesPush", v = 끝난 값 (서버가 쓰기 잠금 안에서 부름)
function runsOf(key, v, now) {
  if (!isObj(v) || !/^(done|error)$/.test(str(v.status))) return [];
  const t1 = v.doneAt || now, t0 = v.startAt || v.at || t1;
  if (key === "misPush") return [{ id: v.id, k: v.mode === "check" ? "check" : "push", src: v.auto ? "srv-auto" : "phone", t0: v.at || t0, t1: t1, ok: v.status === "done", c: v.code, s: v.status === "done" ? "" : v.text, n: v.saved, m: v.total, v: v.sv, d: v.date, tm: v.tm }];
  const kinds = isObj(v.parts) ? Object.keys(v.parts).filter((k) => isObj(v.parts[k]) && v.parts[k].doneAt >= (v.startAt || v.at || 0)) : []; /* 시작한 때와 끝난 때는 같은 PC 시계 (누른 때는 폰 시계라 앞서면 방금 읽은 것이 빠졌음) */
  if (!kinds.length) return [{ id: v.id, k: v.kind || "gross", src: v.src, t0: t0, t1: t1, ok: v.status === "done", c: v.code, s: v.status === "done" ? "" : v.text, n: v.days, v: v.sv, d: v.to, bf: v.bf }];
  let a = t0; return kinds.sort((x, y) => v.parts[x].doneAt - v.parts[y].doneAt).map((k) => { const p = v.parts[k], ok = p.status === "done" && !blankRun(k, p), one = { id: v.id, k: k, src: v.src, t0: p.startAt || a, t1: p.doneAt, ok: ok, c: p.code, s: ok ? "" : p.text, n: p.n != null ? p.n : p.days, v: v.sv, d: p.to || (k === (v.kind || "gross") ? v.to : ((v.also || {})[k] || {}).to) || v.to, bf: k === (v.kind || "gross") ? v.bf : 0 }; a = p.doneAt; return one; });
}
// 종류별 요약: { [종류]: { n, ok, fail 이어진 실패, lastOk, lastBad, c 마지막 실패 코드, today: 오늘 실패 수, med, p95 } }
function runStat(log, now, span) {
  const T = kst(now).day, out = {}, from = now - (span || 28) * DAY;
  runList(log).filter((r) => r.t1 >= from && r.t1 <= now + 6e4).forEach((r) => {
    const o = (out[r.k] = out[r.k] || { n: 0, ok: 0, fail: 0, today: 0, own: 0, tries: 0, lastOk: 0, lastBad: 0, c: "", s: "", d: "", _t: [] });
    o.n++; const isT = kst(r.t1).day === T; if (isT) o.tries++;
    if (r.ok) { o.ok++; o.fail = 0; o.today = 0; o.own = 0; o.lastOk = r.t1; o.c = ""; o.s = ""; if (r.d && r.d > o.d) o.d = r.d; const ms = r.t1 - r.t0; if (ms > 0 && ms < 30 * 60e3) o._t.push(ms); }
    else if (!/^(cancel|newreq|yield|busy)$/.test(r.c || "")) { o.fail++; if (isT) { o.today++; if (!DOWN.test(r.c || "")) o.own++; } o.lastBad = r.t1; o.c = r.c || "unknown"; o.s = r.s || ""; } /* 비켜 준 것·취소는 실패로 안 셈 */
  });
  Object.keys(out).forEach((k) => { const a = out[k]._t.slice(-40); out[k].med = med(a); out[k].p95 = quant(a, 0.95); delete out[k]._t; });
  return out;
}
// 평소보다 오래 걸리나. ms = 지금까지 걸린 시간, st = runStat 의 한 종류 → "" 또는 "평소 21초, 지금 75초째"
function slow(ms, st, o) {
  const x = o || {}, floor = x.floor || 45e3, m = st && st.med ? st.med : x.med || 0, p = st && st.p95 ? st.p95 : 0;
  const lim = Math.max(floor, m * 2.5, p * 1.5); if (!(ms > lim)) return "";
  return m ? `평소 ${dur(m)}, 지금 ${dur(ms)}째` : `${dur(ms)}째`;
}

// ---------- 지금 상태 ----------
// 자료 종류: lag 어제(1)·오늘(0)까지 있어야 함 · by 이 시각(분)부터 있어야 정상 · w 건강 점수 무게 · pre 날짜 칸 이름
const KINDS = {
  recv:   { lag: 1, by: 9 * 60, w: 10, scan: "misRecvScan", pre: "misRecv.", span: 31 },
  orders: { lag: 1, by: 9 * 60, w: 10, scan: "misOrderScan", pre: "misOrder.", span: 15 },
  xfer:   { lag: 0, by: 9 * 60 + 30, w: 3, scan: "misXferScan", pre: "misXfer.", span: 31 },
  gross:  { lag: 1, by: 9 * 60, w: 10, pre: "" },
  menu:   { lag: 1, by: 9 * 60, w: 8, pre: "menuDay." },
  sets:   { lag: 1, by: 9 * 60, w: 6, pre: "setDay." },
};
const FINAL_HM = 5 * 60; /* 다음 날 05시 뒤에 읽은 값이면 그날 확정값 */
// 날짜 칸 하나의 출처. 기록(gwDays)이 있으면 그것, 없으면 값 칸에서 어림(예전 자료)
function cellOf(D, k, d) {
  const g = D.gwDays && isObj(D.gwDays.days) && isObj(D.gwDays.days[d]) ? D.gwDays.days[d][k] : null; if (isObj(g) && g.at) return g;
  const cd = D.closeDay || {};
  if (k === "gross") { if (!(n0(((D.forecast || {})[d] || {}).act) > 0)) return null; return cd.day === d ? { at: cd.ok ? cd.fAt || cd.at : cd.at, ng: cd.ok ? 0 : 1 } : { at: 0 }; }
  const v = D[KINDS[k].pre + d]; if (v) return { at: +v.at || 0, n: arr(v.rows || v).length };
  return D._has && D._has[KINDS[k].pre + d] ? { at: 0 } : null;
}
// 밤에 읽은 Gross 가 아침 확정값과 같았으면 그 창에서 이어 읽은 메뉴·Set 도 그대로 확정 (mis-sales.js 가 다시 읽을지 정하는 규칙과 같음. 12/31 감사: 24밤 가운데 11밤이 같았음 → 그런 날 창을 하나 더 띄우지 않게)
const sameNight = (D, d, c) => { const cd = D.closeDay || {}, e = cd.day === d ? (cd.ok ? cd : null) : arr(D.closeChk).filter((x) => x && x.day === d)[0]; return !!e && e.diff === 0 && c.at >= (cd.day === d ? cd.at : e.nAt) - 5 * 60e3; };
const isFinal = (k, d, c, D) => !!c && !!(c.none ? 1 : c.at === 0 || (!c.ng && c.at >= atK(addDay(d, 1), /^(gross|menu|sets)$/.test(k) ? FINAL_HM : 0)) || (k === "orders" && c.at >= atK(d, DEADLINE + 3)) || (D && c.at && /^(menu|sets)$/.test(k) && sameNight(D, d, c)));
// 한 종류가 지금 어떤가 → { k, to 있어야 할 끝날, have 있는 끝날, st: final|night|none|zero, at }
function kindState(D, k, now) {
  const K = KINDS[k], T = kst(now).day, to = addDay(T, -K.lag);
  if (K.scan) {
    const s = D[K.scan] || {}, zero = s.at > 0 && s.n0 !== 1 && !(s.days > 0) && s.to; /* 한 달을 읽었는데 한 줄도 없다고 적힌 것 = 조회 실패를 성공으로 적은 옛 기록 */
    const have = zero ? "" : str(s.to); return { k: k, to: to, have: have, st: have >= to ? "final" : zero ? "zero" : have ? "old" : "none", at: +s.at || 0 };
  }
  const c = cellOf(D, k, to); let have = ""; for (let i = 0; i < 14; i++) { const d = addDay(to, -i); if (cellOf(D, k, d)) { have = d; break; } }
  return { k: k, to: to, have: have, st: !c ? "none" : isFinal(k, to, c, D) ? "final" : "night", at: c ? c.at : 0 };
}

// ---------- 스스로 다시 읽을 것 고르기 ----------
//  때: 06:00~12:15 · 14:50~20:45 (발주 시간대·마감 수집·밤에는 안 함) · 발주 입력 중이거나 전송 중이면 쉼 · 한 창에 많아야 3종 · 15분 간격 · 하루 10번(문 여는 9시 뒤에는 5번)
//  다시 할지는 원인마다 다름. ① 그 자료만의 문제(빈 표·화면 바뀜 …): retryIn 차례대로, 다 쓰면 그 종류는 오늘 그만하고 사람에게(stuck)
//   ② GW·MIS 에 들어가는 길의 문제(VPN·로그인 …): 종류를 바꿔 가며 두드리지 않고 모두 같이 쉼(5·15·45·60분 …, 로그인 문제는 31분씩), 한 번이라도 들어가면 처음부터
const HEAL = { slots: [[6 * 60, 12 * 60 + 15], [14 * 60 + 50, 20 * 60 + 45]], perDay: 10, perOpen: 5, gapMin: 15, max: 3, back: 28, backDays: 5 }; /* back: closeChk 가 30줄이라 그보다 앞은 '밤 값이 확정과 같았는지'를 모름 */
// 오늘 GW·MIS 에 들어가지 못한 요청이 이어진 횟수 → { n, at 마지막, c } (한 번이라도 들어가면 0)
function downOf(log, now) {
  const T = kst(now).day, by = {}, ids = []; let n = 0, at = 0, c = "", pc = 0, own = 0; /* pc: 확장이 스스로 낸 요청 수(하루 네 번까지) · own: 마지막 실패가 그것인가 */
  runList(log).filter((r) => kst(r.t1).day === T && r.k !== "hr").forEach((r) => { if (!by[r.id]) { by[r.id] = []; ids.push(r.id); } by[r.id].push(r); });
  ids.forEach((id) => { const rs = by[id], d = rs.filter((r) => !r.ok && DOWN.test(r.c || "")); own = rs[0].src === "pc" ? 1 : 0; pc += own; if (rs.some((r) => r.ok || !(DOWN.test(r.c || "") || /^(cancel|newreq|yield|busy)$/.test(r.c || "")))) { n = 0; c = ""; } else if (d.length) { n++; at = d[d.length - 1].t1; c = d[d.length - 1].c; } });
  const wait = !n ? 0 : HUMAN.test(c) ? Infinity : codeOf(c).login ? 31 * n : Math.max([5, 15, 45, 60][Math.min(3, n - 1)], own && pc < 4 ? 35 : 0), last = atK(T, 11 * 60 + 30); let next = n ? at + wait * 60e3 : 0; /* 확장이 30분 뒤 스스로 또 들어가 보므로 그 사이에 창을 하나 더 띄우지 않음 */
  if (next > last && next < Infinity && at < last - (codeOf(c).login ? 31 : 15) * 60e3) next = last; /* 발주(13시쯤) 앞에 한 번은 꼭 들어가 봄: 그새 풀렸으면 그날 자료도 채우고 12시 점검도 맞게 말함 */
  return { n: n, at: at, c: c, next: next };
}
// 지금 매장 창을 하나 더 열면 안 되는 까닭 ("" = 열어도 됨). heal 과 클라우드(collect.py 가 부탁하는 나머지 일)가 같이 씀
function holdOf(D, now, cfg, dn) {
  const C = Object.assign({}, HEAL, cfg || {}), t = kst(now), T = t.day, mp = D.misPush || {}, sp = D.salesPush || {}, pcOn = Math.max(+D._pcSeen || 0, +((D.misAgent || {}).at) || 0), w = D.misWarm || {}, d = dn || downOf(D.gwRuns, now);
  const mine = runList(D.gwRuns).filter((r) => kst(r.t1).day === T && r.src === "srv-heal"), cnt = (from) => new Set(mine.filter((r) => kst(r.t1).hm >= from).map((r) => r.id)).size;
  if (!C.slots.some((s) => t.hm >= s[0] && t.hm <= s[1])) return "발주·마감·밤 시간이라 쉼";
  if (/^(pending|running|cancel)$/.test(str(mp.status)) && now - (mp.at || 0) < 20 * 60e3) return "발주 전송 중";
  if (w.day === T && now - (w.at || 0) < 10 * 60e3) return "발주를 입력하는 중";
  if (sp.status === "running" && now - (sp.startAt || sp.at || 0) < 14 * 60e3) return "다른 자료를 읽는 중";
  if (sp.status === "pending" && now - (sp.at || 0) < 20 * 60e3) return "다른 요청이 기다리는 중";
  if (!pcOn || now - pcOn > 20 * 60e3) return "매장 PC 신호가 없음";
  if (d.n && now < d.next) return d.next === Infinity ? `${codeOf(d.c).t} · 사람이 확인해야 함` : `${codeOf(d.c).t} · ${hhmm(d.next)}에 다시 들어가 봄`;
  if (cnt(0) >= C.perDay || (t.hm >= 9 * 60 && cnt(9 * 60) >= C.perOpen)) return `오늘 ${cnt(0)}번 해서 그만함`;
  return now - (sp.at || 0) < C.gapMin * 60e3 ? "조금 전에 읽음" : "";
}
// 빈 날(없거나 밤 값인 채로 안 견준 날) 고르기
const gapsOf = (D, k, from, to) => days(from, to).filter((d) => { const c = cellOf(D, k, d); return !c || (c.ng && !isFinal(k, d, c, D)); });
function heal(D, now, cfg) {
  const C = Object.assign({}, HEAL, cfg || {}), t = kst(now), T = t.day, Y = addDay(T, -1), rs = runStat(D.gwRuns, now), dn = downOf(D.gwRuns, now), tasks = [], stuck = [], wait = [];
  const add = (k, x) => {
    const s = rs[k] || {}, n = s.own || 0, same = runList(D.gwRuns).filter((r) => r.k === k && r.ok && !r.bf && r.src === "srv-heal" && kst(r.t1).day === T).length; let c = "";
    if (same >= 2) { stuck.push({ k: k, c: "partial", n: same, s: "", t: kindT(k) }); return; } /* 두 번 읽었는데도 그 날짜가 안 채워짐 → 창을 자꾸 띄우지 않고 사람에게 */
    if (n > 0) { c = s.c; const w = retryIn(c, n); if (w == null) { stuck.push({ k: k, c: c, n: n, s: s.s, t: kindT(k) }); return; } if (now < s.lastBad + w) { wait.push({ k: k, c: c, at: s.lastBad + w, _x: { k: k, ...x, c: c, n: n } }); return; } }
    tasks.push({ k: k, ...x, ...(c ? { c: c, n: n } : {}) });
  };
  if (dn.n && (HUMAN.test(dn.c) || (codeOf(dn.c).login && dn.n >= (dn.c === "gwlock" ? 1 : 2)) || dn.n >= 3)) stuck.push({ k: "login", c: dn.c, n: dn.n, s: "", t: "GW·MIS 연결" });
  ["recv", "orders", "xfer"].forEach((k) => { const s = kindState(D, k, now); if (s.st !== "final") add(k, { from: addDay(s.to, -(KINDS[k].span - 1)), to: s.to, why: s.st === "zero" ? "지난번 조회가 빈 표였음" : `${mdw(s.to)} 자료가 아직 없음` }); });
  if (t.hm >= FINAL_HM) ["gross", "menu", "sets"].forEach((k) => { const s = kindState(D, k, now); if (s.st === "final") return; const g = gapsOf(D, k, addDay(T, -C.backDays), addDay(Y, -1)).concat(Y), mon = addDay(Y, -((dow(Y) + 6) % 7)); /* 앞 며칠도 비었으면(PC가 꺼져 있던 날들) 한 창에서 같이 · 매출은 폰 버튼·확장처럼 그 주 월요일부터(뒤에 고쳐진 값도 따라감, 조회 한 번이라 시간은 같음) */ add(k, { from: k === "gross" && mon < g[0] ? mon : g[0], to: Y, ...(k === "gross" ? {} : { redo: g }), why: s.st === "night" ? "마감 직후 값이라 확정값으로 다시 읽음" : `${mdw(Y)} 자료가 아직 없음` }); });
  /* 빈 날 채우기: 어제 것이 다 있을 때만, 하루 한 번, 많아야 5일 */
  if (!tasks.length && !wait.length && !runList(D.gwRuns).some((r) => r.src === "srv-heal" && r.bf && kst(r.t1).day === T)) {
    for (const k of ["gross", "menu", "sets"]) {
      const miss = gapsOf(D, k, addDay(T, -C.back), addDay(T, -2)); if (!miss.length) continue;
      const got = miss.slice(-C.backDays); add(k, { from: got[0], to: got[got.length - 1], redo: got, why: `빈 날 ${miss.length}일 가운데 ${got.length}일 채움`, bf: 1 }); if (tasks.length) break;
    }
  }
  /* 1~2분 뒤면 풀리는 것은 이 창에 같이 태움 (실패한 때가 몇 초 달라 창이 둘로 나뉘지 않게) */
  if (tasks.length && !tasks[0].bf) wait.filter((e) => e.at - now <= 5 * 60e3).forEach((e) => { tasks.push(e._x); wait.splice(wait.indexOf(e), 1); });
  const ord = Object.keys(KINDS); tasks.sort((a, b) => ord.indexOf(a.k) - ord.indexOf(b.k)); wait.forEach((e) => { delete e._x; });
  const hold = tasks.length ? holdOf(D, now, C, dn) : wait.length ? `${minT(kst(wait.reduce((a, x) => Math.min(a, x.at), Infinity)).hm)}에 다시 읽음` : "할 일 없음";
  const pick = tasks.slice(0, C.max);
  return { tasks: tasks, stuck: stuck, wait: wait, hold: hold, pick: hold ? [] : pick, why: pick.map((x) => `${kindT(x.k)}: ${x.why}`).join(" · ") };
}
// 스스로 낸 요청을 매장 PC가 안 가져갔으면 거둘지. 확장(1.19.2)은 여섯 시간 안의 기다리는 요청을 켜지자마자 열어서, 낮에 PC를 다시 켜면 발주 시간에 창이 뜸 → 상태를 답하기 **전에** 보고 거둠
function healDrop(sp, now, cfg) {
  const C = Object.assign({}, HEAL, cfg || {}), hm = kst(now).hm; if (!isObj(sp) || sp.status !== "pending" || !/^srv-(heal|close2)$/.test(str(sp.src))) return false;
  return now - (sp.at || 0) > 8 * 60e3 || (sp.src === "srv-heal" && !C.slots.some((s) => hm >= s[0] && hm <= s[1] + 5));
}
// 고른 일 → salesPush 요청 한 칸 (폰 버튼과 같은 모양). 오늘 받은 기록(parts)은 남겨 확장의 상시 수집이 같은 것을 또 요청하지 않게
function healReq(pick, sp, now, src) {
  const arg = (x) => ({ from: x.from, to: x.to, ...(x.redo ? { redo: x.redo } : {}) }), h = pick[0], also = {}, parts = {}, ks = {}; if (!h) return null;
  pick.forEach((x) => { ks[x.k] = 1; }); pick.slice(1).forEach((x) => { also[x.k] = { ...arg(x), at: now }; });
  Object.keys(isObj(sp && sp.parts) ? sp.parts : {}).forEach((k) => { const v = sp.parts[k]; if (v && v.doneAt && now - v.doneAt < 12 * 3600e3 && !ks[k]) parts[k] = v; });
  return { id: now, at: now, status: "pending", src: src || "srv-heal", kind: h.k, ...arg(h), ...(h.bf ? { bf: 1 } : {}), ...(Object.keys(also).length ? { also: also } : {}), ...(Object.keys(parts).length ? { parts: parts } : {}) };
}
