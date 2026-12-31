// GW 공통 규칙 · 지켜보기: 건강 점수 · 오늘 한 일(쉬운 말) · 발주 전 준비 점검 · 알릴 것 · 모를 때 물어보는 진단(LLM)에 줄 자료와 답 검사
//  앱(GW 카드)·서버(상태 답·알림)·쿠리·클라우드 알림이 모두 이 함수로 같은 말을 함
const pcAt = (D) => Math.max(+D._pcSeen || 0, +((D.misAgent || {}).at) || 0);
const verOld = (v, m) => { const a = str(v).split(".").map(Number), b = str(m).split(".").map(Number); for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) < (b[i] || 0); return false; };
const ago = (ms) => (ms < 90e3 ? "방금" : `${dur(ms)} 전`);
// 줄마다 { k, t 이름, v 값, s ok|wait|warn|bad, why, do, w 무게 }
function health(D, now, o) {
  const x = o || {}, t = kst(now), T = t.day, rs = runStat(D.gwRuns, now), H = heal(D, now, x.heal), rows = [], biz = t.hm >= 9 * 60 && t.hm < 21 * 60 + 30;
  const put = (k, name, v, s, w, why, act) => rows.push({ k: k, t: name, v: v, s: s, w: w, why: why || "", do: act || "" });
  /* 1 매장 PC */
  const at = pcAt(D), age = at ? now - at : Infinity, ver = str((D.misAgent || {}).ver), old = x.minVer && ver && verOld(ver, x.minVer);
  const ps = !at ? "bad" : age < 25 * 60e3 ? "ok" : !biz ? (age < 16 * 3600e3 ? "ok" : "warn") : age < 60 * 60e3 ? "warn" : "bad";
  put("pc", "매장 PC", at ? `${ago(age)} 신호` : "신호 없음", old && ps === "ok" ? "warn" : ps, 20, ps === "bad" ? codeOf("pcoff").t : old ? `확장 ${ver} (새 판 ${x.minVer})` : "", ps === "bad" || ps === "warn" ? codeOf("pcoff").d : old ? codeOf("ver").d : "");
  /* 2 GW·MIS 로그인: 마지막으로 된 때보다 뒤에 로그인·연결 까닭으로 실패했나 */
  let okAt = 0, bad = null; Object.keys(rs).forEach((k) => { okAt = Math.max(okAt, rs[k].lastOk); if (rs[k].lastBad && DOWN.test(rs[k].c) && (!bad || rs[k].lastBad > bad.lastBad)) bad = rs[k]; });
  if (okAt || bad) put("login", "GW·MIS 연결", bad && bad.lastBad > okAt ? codeOf(bad.c).t : `${ago(now - okAt)} 확인`, bad && bad.lastBad > okAt ? (codeOf(bad.c).lv === 2 ? "bad" : "warn") : now - okAt < 26 * 3600e3 ? "ok" : "warn", 12, bad && bad.lastBad > okAt ? `${hhmm(bad.lastBad)} ${bad.s || codeOf(bad.c).t}` : "", bad && bad.lastBad > okAt ? advice(bad.c, { n: bad.today }) : "");
  /* 3 발주 전송 */
  const mp = D.misPush || {}, st = str(mp.status);
  if (mp.date === T || (/^(pending|running)$/.test(st) && now - (mp.at || 0) < 36 * 3600e3)) {
    const say = pushSay(mp, { now: now }), wait = now - (mp.at || 0), sl = slow(wait, rs.push, { floor: 60e3, med: 21e3 });
    const s = st === "done" ? "ok" : st === "error" ? (say.lv > 0 ? "bad" : "ok") : st === "cancel" ? "ok" : wait > 180e3 ? "bad" : sl ? "warn" : "ok";
    put("push", "발주 전송", say.head, s, 25, s === "ok" ? "" : sl || say.lines[0] || "", s === "ok" ? "" : say.do || (st === "pending" ? "매장 PC가 켜져 있고 크롬이 열려 있는지 확인" : "MIS 주문등록 화면에서 들어갔는지 확인"));
  } else put("push", "발주 전송", "오늘은 아직 없음", "ok", 25);
  /* 4 자료: 어제까지 확정본이 있나 */
  Object.keys(KINDS).forEach((k) => {
    const K = KINDS[k], s = kindState(D, k, now), late = t.hm >= 12 * 60 ? "bad" : t.hm >= K.by ? "warn" : "wait", r = rs[k] || {}, w8 = H.wait.find((e) => e.k === k), stop = H.stuck.find((e) => e.k === k);
    let lv = s.st === "final" ? "ok" : s.st === "night" ? (t.hm >= 12 * 60 ? "warn" : "wait") : late; if (stop && lv !== "ok") lv = "bad"; if (k === "xfer" && lv === "bad") lv = "warn";
    const v = s.st === "final" ? `${md(s.have)}까지` : s.st === "night" ? `${md(s.to)} 마감 직후 값` : s.have ? `${md(s.have)}까지` : s.st === "zero" ? "조회 실패" : "없음";
    const why = s.st === "final" ? "" : r.today > 0 ? `${hhmm(r.lastBad)} ${codeOf(r.c).t}` : s.st === "zero" ? "지난번 조회가 빈 표였음" : s.st === "night" ? "아침에 확정값으로 다시 읽음" : `${mdw(s.to)} 자료가 아직 없음`;
    put(k, kindT(k), v, lv, K.w, why, lv === "ok" ? "" : stop ? advice(stop.c, { n: stop.n, stop: 1 }) : w8 ? `${minT(kst(w8.at).hm)}에 스스로 다시 읽어요` : "스스로 다시 읽어요");
  });
  /* 5 마감 수집 (21:45 뒤) · 오늘 주문현황 최종본 (15:35 뒤, 오늘 전송했으면) */
  if (t.hm >= 21 * 60 + 45) { const c = cellOf(D, "gross", T); put("close", "마감 수집", c ? "오늘 값 읽음" : "아직", c ? "ok" : t.hm >= 22 * 60 + 30 ? "bad" : "warn", 6, c ? "" : "문 닫은 뒤 매출을 아직 못 읽음", c ? "" : "매장 PC를 켜 두면 스스로 다시 읽어요"); }
  if (t.hm >= 15 * 60 + 35 && mp.date === T && st === "done") { const a = +((D["misOrder." + T] || {}).at) || 0, ok = a >= atK(T, DEADLINE) || (D.misOrderToday || {}).day === T; put("fin", "MIS 최종 주문", ok ? "대조함" : "아직 못 읽음", ok ? "ok" : "warn", 4, ok ? "" : "마감 뒤 주문현황을 아직 못 읽음", ok ? "" : "다음 창이 열릴 때 같이 읽어요"); }
  /* 6 HR (건수만) */
  const hr = D.hrStatus || {}; if (hr.at) { const a = now - hr.at; put("hr", "HR 읽기", `${ago(a)}`, a < 50 * 3600e3 ? "ok" : "warn", 2, a < 50 * 3600e3 ? "" : hr.err ? codeOf(code(isObj(hr.err) ? `${str(hr.err.error)} ${str(hr.err.detail)}` : hr.err)).t : "이틀 넘게 새로 못 읽음", a < 50 * 3600e3 ? "" : codeOf("hrlogin").d); }
  const VAL = { ok: 1, wait: 1, warn: 0.5, bad: 0 }, W = rows.reduce((a, r) => a + r.w, 0), score = Math.round((100 * rows.reduce((a, r) => a + r.w * VAL[r.s], 0)) / (W || 1));
  const pb = rows.filter((r) => r.s === "bad").concat(rows.filter((r) => r.s === "warn")).sort((a, b) => VAL[a.s] - VAL[b.s] || b.w - a.w);
  return { score: score, s: pb.some((r) => r.s === "bad") ? "bad" : pb.length ? "warn" : "ok", rows: rows, line: pb.length ? `건강 ${score}점 · ${pb.slice(0, 2).map((r) => `${r.t} ${r.why || r.v}`).join(" · ")}${pb.length > 2 ? ` 외 ${pb.length - 2}개` : ""}` : `건강 ${score}점 · 모두 정상`, heal: H };
}

// 하루 동안 한 일을 쉬운 말로 → [{ t: "09:24", s: ok|warn|bad, text }]
const EUN = (w) => josa(w, "을", "를");
function diary(log, d, o) {
  const x = o || {}, list = runList(log).filter((r) => kst(r.t1).day === d), out = [], failed = {}, by = {}, ids = [];
  list.forEach((r) => { if (!by[r.id]) { by[r.id] = []; ids.push(r.id); } by[r.id].push(r); });
  ids.forEach((id) => {
    const rs = by[id], ok = rs.filter((r) => r.ok), no = rs.filter((r) => !r.ok), t1 = rs[rs.length - 1].t1, self = /^srv-heal$/.test(rs[0].src) ? "스스로 다시 확인해 " : "";
    if (ok.length) {
      const p = ok.find((r) => r.k === "push"); if (p) out.push({ t: hhmm(p.t1), s: "ok", text: `발주 ${p.m || p.n || ""}개 전송 완료 (${dur(p.t1 - p.t0)})` });
      const z = ok.filter((r) => r.k !== "push"); if (z.length) { const again = z.filter((r) => failed[r.k]); out.push({ t: hhmm(t1), s: "ok", text: `${self}${EUN(z.map((r) => kindT(r.k) + (r.n > 1 && /^(orders|recv|menu|sets)$/.test(r.k) && x.n ? ` ${comma(r.n)}줄` : "")).join(" · "))} 읽음${again.length ? ` (${again.map((r) => `${kindT(r.k)} ${failed[r.k] + 1}번째에 성공`).join(", ")})` : ""}` }); z.forEach((r) => { delete failed[r.k]; }); }
    }
    no.forEach((r) => { failed[r.k] = (failed[r.k] || 0) + 1; const c = codeOf(r.c), g = retryIn(r.c, failed[r.k]); out.push({ t: hhmm(r.t1), s: c.lv === 2 ? "bad" : c.lv ? "warn" : "ok", text: r.k === "push" ? `발주 전송이 멈춤: ${c.t}` : `${EUN(kindT(r.k))} 못 읽음: ${c.t}${g ? ` → ${Math.round(g / 60e3)}분 뒤 다시` : ""}` }); });
  });
  return out;
}

// 폰에 적은 발주가 MIS에 안 간 것 → { k: "late" 오늘 아직 안 보냄(보냈다 취소한 것도) · "after" 보낸 뒤에 고침, n 품목 수, names, at 마지막으로 고친 때 } 또는 null. 준 자료에 오늘 발주칸(input.날짜)이 있을 때만 앎
//  안 세는 것: MIS에서 고친 값을 앱이 따라간 칸(mis 와 o 의 도장이 같음) · 고쳤다가 보낸 수량으로 되돌린 칸. 도는 중이거나 멈춘 전송은 alerts 가 따로 말함
function unsent(D, now) {
  const T = kst(now).day, inp = D["input." + T], p0 = isObj(D.misPush) ? D.misPush : {}; if (!isObj(inp)) return null;
  const chk = p0.mode === "check", p = p0.date !== T ? {} : chk ? (isObj(p0.prev) ? p0.prev : {}) : p0, st = str(p.status), was = {}, rq = isObj(p0.req) ? p0.req : {}, nm = isObj(rq.names) ? rq.names : null, its = isObj(rq.items) ? rq.items : {}, gone = isObj(inp._at) ? inp._at : {};
  if (/^(pending|running|error)$/.test(st)) return null; if (nm) Object.keys(nm).forEach((c) => { was[nm[c]] = (was[nm[c]] || 0) + n0(its[c]); });
  const all = Object.keys(inp).filter((k) => k !== "_at" && isObj(inp[k])).map((k) => { const a = isObj(inp[k]._at) ? inp[k]._at : {}; return { k: k, q: n0(inp[k].o), at: +a.o || 0, mis: a.mis != null && a.mis === a.o }; }).concat(Object.keys(gone).filter((k) => !(k in inp)).map((k) => ({ k: k, q: 0, at: +gone[k] || 0 })));
  const sent = st === "done", t0 = +(chk ? p.doneAt : p.at) || 0, z = all.filter((r) => (sent ? r.at > t0 && !r.mis && (!nm || r.q !== (was[r.k] || 0)) : r.q > 0));
  return z.length ? { k: sent ? "after" : "late", n: z.length, names: z.map((r) => r.k), at: Math.max.apply(null, z.map((r) => r.at)) } : null;
}

// 발주 전 준비 점검(12시쯤) → { ok, s, text, why }. 오늘 MIS에 한 번이라도 들어갔으면 로그인은 된 것
function precheck(D, now, o) {
  const x = o || {}, T = kst(now).day, at = pcAt(D), rs = runList(D.gwRuns).filter((r) => kst(r.t1).day === T), good = rs.filter((r) => r.ok && r.k !== "hr").pop(), bad = rs.filter((r) => !r.ok && DOWN.test(r.c || "")).pop(), left = leftMin(now, x.end);
  if (!at || now - at > 25 * 60e3) return { ok: 0, s: "bad", k: "pcoff", text: "매장 PC 신호가 없어요", why: at ? `마지막 신호 ${hhmm(at)}` : "신호를 받은 적이 없음", do: codeOf("pcoff").d, left: left };
  if (bad && (!good || bad.t1 > good.t1)) return { ok: 0, s: "bad", k: bad.c, text: codeOf(bad.c).t, why: `${hhmm(bad.t1)} ${bad.s || ""}`.trim(), do: advice(bad.c, { kind: "order", left: left }), left: left };
  if (x.minVer && verOld((D.misAgent || {}).ver, x.minVer)) return { ok: 0, s: "warn", k: "ver", text: codeOf("ver").t, why: `지금 ${(D.misAgent || {}).ver}`, do: codeOf("ver").d, left: left };
  if (!good) return { ok: 1, s: "wait", k: "", text: "매장 PC는 켜져 있어요. 오늘 MIS 로그인은 아직 확인 전이에요", why: "", do: "", left: left };
  return { ok: 1, s: "ok", k: "", text: `발주 보낼 준비가 됐어요 (${hhmm(good.t1)} MIS 접속 확인)`, why: "", do: "", left: left };
}

// 한 창에서 세 가지 넘게 못 읽었고 아직 그대로인가 (12/31 아침: MIS 가 화면마다 빈 표를 줌) → { n, t 이름들, at, c } 또는 null
function massBad(log, now) {
  const last = {}, by = {}; runList(log).forEach((r) => { if (KINDS[r.k] && kst(r.t1).day === kst(now).day) last[r.k] = r; });
  Object.keys(last).forEach((k) => { const r = last[k]; if (!r.ok && codeOf(r.c).lv > 0 && r.c !== "short") (by[r.id] = by[r.id] || []).push(r); });
  const g = Object.keys(by).map((i) => by[i]).filter((a) => a.length >= 3)[0]; return g ? { n: g.length, t: g.map((r) => kindT(r.k)).join(" · "), at: Math.max.apply(null, g.map((r) => r.t1)), c: g[0].c } : null;
}
// 지금 폰으로 알릴 것. sent = { [key]: 보낸 때 } → [{ key, lv, title, body }]  (같은 일은 한 번만. 하루에 발주 쪽 6개 · 자료 쪽 6개까지 — 자료 알림이 많은 날에도 전송이 멈춘 것은 안 묻히게 따로 셈)
function alerts(D, now, sent, o) {
  const x = o || {}, S = sent || {}, t = kst(now), T = t.day, mp = D.misPush || {}, st = str(mp.status), out = [], rs = runStat(D.gwRuns, now), wait = now - (mp.at || 0), left = leftMin(now, x.end);
  const add = (key, lv, title, body) => { if (!S[key]) out.push({ key: key, lv: lv, title: tidy(title, 40), body: tidy(body, 160) }); };
  const un = left > 0 ? unsent(D, now) : null, nn = un ? `${un.names.slice(0, 3).join(" · ")}${un.n > 3 ? " …" : ""}` : ""; /* 14:15까지 안 보냄 · 보낸 뒤 고치고 10분(마감 15분 앞부터는 3분) 넘게 다시 안 보냄 (GA-11) */
  if (un && un.k === "late" && left <= 15) add(`push:${T}:late`, 2, "오늘 발주를 아직 안 보냈어요", `폰에 적은 발주 ${un.n}개가 MIS로 안 갔어요. 주문 마감까지 ${left}분 남았으니 앱에서 [GW 전송]을 눌러 주세요 (MIS에 직접 넣었으면 괜찮아요)`);
  if (un && un.k === "after" && now - un.at >= (left <= 15 ? 3 : 10) * 60e3) add(`push:${mp.id}:after`, 2, "보낸 뒤에 고친 발주가 있어요", `${nn} ${un.n}개는 MIS에 안 들어갔어요. 주문 마감까지 ${dur(left * 60e3)} 남았으니 [GW 전송]을 한 번 더 눌러 주세요`);
  if (mp.date === T) {
    const say = pushSay(mp, { now: now });
    if (st === "error" && say.lv > 0 && wait < 3 * 3600e3) add(`push:${mp.id}:error`, 2, "발주 전송이 멈췄어요", `${say.head}. ${say.do}`);
    else if (st === "pending" && wait > 60e3 && wait < 3 * 3600e3) add(`push:${mp.id}:wait`, 2, "매장 PC가 전송을 안 받아요", `${dur(wait)}째 기다리는 중. ${left > 0 && left < 30 ? "마감이 가까우니 MIS에 직접 넣는 것이 안전해요" : left <= 0 && left > -60 ? "MIS 주문 마감이 지났어요. 업체나 구매팀에 전화로 넣어야 해요" : "매장 PC와 크롬이 켜져 있는지 확인해 주세요"}`);
    else if (st === "running") { const sl = slow(wait, rs.push, { floor: 90e3, med: 21e3 }); if (sl && wait < 3 * 3600e3) add(`push:${mp.id}:slow`, 1, "발주 전송이 오래 걸려요", `${sl}. ${left < 30 && left > -60 ? "MIS 화면에서 들어갔는지 확인해 주세요" : "끝나면 앱에 표시돼요"}`); }
    if (isObj(mp.fin) && mp.fin.n > 0 && (arr(mp.fin.diff).length || arr(mp.fin.miss).length)) add(`fin:${T}`, 2, "MIS 최종 주문이 앱과 달라요", matchSay(mp.fin, { max: 4 }));
  }
  if (t.hm >= 12 * 60 + 5 && t.hm <= 14 * 60 && mp.date !== T) { const p = precheck(D, now, x); if (!p.ok) add(`pre:${T}`, p.s === "bad" ? 2 : 1, "발주 전송 준비가 안 됐어요", `${p.text}${p.why ? ` (${p.why})` : ""}. ${p.do}`); }
  const H = t.hm >= 8 * 60 ? heal(D, now) : { stuck: [], wait: [] }, mb = t.hm >= 8 * 60 ? massBad(D.gwRuns, now) : null;
  if (mb && now - mb.at < 3 * 3600e3) add(`many:${T}`, 1, `자료 ${mb.n}가지를 한꺼번에 못 읽었어요`, `${hhmm(mb.at)} ${mb.t}: ${codeOf(mb.c).t}. ${H.wait.length ? `${hhmm(Math.min.apply(null, H.wait.map((w) => w.at)))}에 스스로 다시 읽어요` : "스스로 다시 읽어요"}`);
  /* 로그인·비밀번호는 다시 해도 풀리지 않는 일이 많아 8시부터 바로, 나머지는 스스로 다시 읽을 틈을 주고 9시 30분부터 */
  H.stuck.filter((s) => t.hm >= 9 * 60 + 30 || (s.k === "login" && (HUMAN.test(s.c) || codeOf(s.c).login))).forEach((s) => add(`data:${T}:${s.k}`, 1, s.k === "login" ? "매장 PC가 GW·MIS에 못 들어가고 있어요" : `${EUN(kindT(s.k))} 오늘 못 읽었어요`, `${codeOf(s.c).t}. ${advice(s.c, { n: s.n + 1 })}`));
  if (t.hm >= 22 * 60 + 30 && !cellOf(D, "gross", T)) add(`close:${T}`, 1, "오늘 마감 매출을 못 읽었어요", "매장 PC가 켜져 있으면 스스로 다시 읽어요. 내일 아침에도 다시 봐요");
  const side = (k) => (/^(push|fin|pre):/.test(k) ? 1 : 0), used = [0, 0]; Object.keys(S).forEach((k) => { if (k.indexOf(T) >= 0 || kst(S[k]).day === T) used[side(k)]++; });
  return out.filter((a) => used[side(a.key)]++ < (x.max || 6));
}
// 하루 세 줄: ① 전송 ② 자료 ③ 손이 필요한 것
function brief(D, now, o) {
  const T = kst(now).day, H = health(D, now, o), mp = D.misPush || {}, p = mp.date === T ? pushSay(mp, { now: now }) : null, need = H.rows.filter((r) => r.s === "bad" || r.s === "warn"), dataBad = need.filter((r) => KINDS[r.k]), self = runList(D.gwRuns).filter((r) => r.src === "srv-heal" && r.ok && kst(r.t1).day === T).length;
  return [
    `전송: ${p ? p.head : "오늘은 아직 없음"}${isObj(mp.fin) && mp.date === T ? ` · ${matchSay(mp.fin, { max: 3 })}` : ""}`,
    `자료: ${dataBad.length ? dataBad.map((r) => `${r.t} ${r.v}`).join(" · ") : `${md(addDay(T, -1))}까지 모두 있음`}${self ? ` · 스스로 다시 읽어 채운 것 ${self}개` : ""}`,
    `할 일: ${need.filter((r) => r.do && !/^스스로|에 스스로/.test(r.do)).slice(0, 2).map((r) => `${r.t}: ${r.do}`).join(" / ") || "없음"}`,
  ];
}

// ---------- 모를 때 물어보는 진단 (LLM) ----------
//  규칙이 '모름'이라고 할 때만 부름. 주는 것: 이름을 가린 기록·상태·원인 표. 할 수 있는 말: 아래 목록에서 고르기(제안만, 스스로 누르거나 쓰지 않음)
const DOC_ACT = { wait: "스스로 다시 할 때까지 기다리기", heal: "자료 다시 읽기(조회만)", phone: "폰에서 할 일이 있음", pc: "매장 PC에서 할 일이 있음", dev: "프로그램을 고쳐야 함" };
function docIn(D, now, q) {
  const H = health(D, now), rs = runList(D.gwRuns).filter((r) => r.t1 > now - 3 * DAY).slice(-30), codes = {}; Object.keys(CODES).forEach((k) => { codes[k] = CODES[k].t; });
  return { ask: mask(q, 200), now: `${mdw(kst(now).day)} ${kst(now).t}`, score: H.score, bad: H.rows.filter((r) => r.s === "bad" || r.s === "warn").map((r) => ({ k: r.k, t: r.t, v: r.v, why: mask(r.why, 100) })),
    runs: rs.map((r, i) => ({ id: "r" + (i + 1), at: `${md(kst(r.t1).day)} ${hhmm(r.t1)}`, k: r.k, t: kindT(r.k), ok: r.ok, ...(r.c ? { c: r.c } : {}), ...(r.s ? { s: mask(r.s, 90) } : {}), sec: Math.round((r.t1 - r.t0) / 1000), ...(r.n != null ? { n: r.n } : {}) })), screens: arr((D.gwLearn || {}).diff).slice(-5).map((e) => mask(e.t, 120)), codes: codes, acts: DOC_ACT };
}
// 답 검사: 정해진 원인·할 일만, 근거로 든 기록이 실제로 있고, 글의 숫자가 준 자료에 있는 것이어야 함. 아니면 null(규칙 답을 씀)
function docOut(a, inp) {
  if (!isObj(a) || !isObj(inp)) return null;
  const ids = {}; arr(inp.runs).forEach((r) => { ids[r.id] = r; }); const ev = arr(a.ev).map(str).filter((e) => ids[e]), say = tidy(a.say, 220);
  if (!CODES[a.cause] || !DOC_ACT[a.act] || !say || !/[가-힣]/.test(say) || (arr(inp.runs).length && !ev.length) || ev.length !== arr(a.ev).length) return null;
  if (/https?:|\w\.[a-z]{2,}|<[a-z]|```|비밀번호|암호|열쇠|토큰|인증번호|계좌|송금|(지우|지워|삭제)|(보냈|고쳤|눌렀|저장했|바꿨|껐)(어요|습니다)/i.test(say)) return null; /* 주소 · 비밀 · 지우라는 말 · 스스로 했다는 말 */
  const src = JSON.stringify(inp); if ((say.match(/\d[\d,.:/]*\d|\d/g) || []).some((n) => n.length > 1 && src.indexOf(n) < 0)) return null;
  return { cause: a.cause, t: CODES[a.cause].t, act: a.act, say: say, ev: ev, sure: a.sure === "high" ? "high" : a.sure === "mid" ? "mid" : "low" };
}
