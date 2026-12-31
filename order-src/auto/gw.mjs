// GW 공통 규칙(order-src/gw/core)을 클라우드 예약 작업에서 쓰는 곳: 앱·서버와 같은 함수로 판단하므로 셋이 같은 말을 함
//  alert.mjs 는 불러다 쓰고, collect.py(파이썬)는 표준 입력으로 물음: {"data": 시트, "now": ms, …} → 답 한 덩이(JSON)
//  시트에는 아무것도 안 씀 (요청을 적는 것은 collect.py)
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const G = new Function(execFileSync("python3", [path.join(ROOT, "tools/gw_core.py"), "--js", "00", "10", "20", "30", "40", "50", "60"], { encoding: "utf8" }) + "\nreturn GWC;")();

const BIG = /^(orders|recv|xfer)$/, EMPTY = /조회 결과 없음|비어 있|빈 표/;
// 새 POS(11/16)에서 소분류(분류 이름)를 메뉴로 읽은 날 = 빈 날 (mis-sales.js badMenuDay 와 같은 규칙)
const badMenu = (v, d) => !!(v && !(v.h && v.h.q === "002") && (v.h ? v.h.menu === "소분류" && (v.h.cols || []).some((c) => /메뉴\s*명/.test(String(c))) : d >= "2026-11-16"));
// 옛 서버의 시트에는 실행 기록(gwRuns)·날짜별 출처(gwDays)가 없음 → 요청 칸(salesPush·misPush)에 남은 오늘 결과로 채워 같은 규칙이 돌게 함. 새 서버면 그 기록을 그대로 씀
export function fill(D0, now, plan) {
  const D = { ...D0 }, T = G.kst(now).day, Y = G.addDay(T, -1), sp = G.isObj(D.salesPush) ? D.salesPush : {}, kd = sp.kind || "gross", parts = { ...(G.isObj(sp.parts) ? sp.parts : {}) }, ended = (p) => G.isObj(p) && p.doneAt > 0 && /^(done|error)$/.test(p.status);
  if (!Object.keys(parts).length && ended(sp)) parts[kd] = sp; /* 갈래 기록이 없는 옛 모양 */
  Object.keys(D).forEach((k) => { const m = /^menuDay\.(\d{4}-\d\d-\d\d)$/.exec(k); if (m && badMenu(D[k], m[1])) delete D[k]; });
  /* 12/31: 옛 수집기는 빈 표를 "조회 결과 없음"인데 성공으로 적음 → 성공으로도 실패로도 안 치고, 정말 어디까지 있는지(칸)로만 봄 */
  const fake = (k) => BIG.test(k) && ended(parts[k]) && parts[k].status === "done" && EMPTY.test(String(parts[k].text || ""));
  if (!D.gwRuns) {
    let l = { v: 1, list: [] }; const put = (r) => { l = G.runAdd(l, r); };
    G.runsOf("misPush", D.misPush, now).forEach(put); G.runsOf("salesPush", sp, now).filter((r) => !(r.ok && fake(r.k))).forEach(put);
    Object.keys(parts).filter((k) => ended(parts[k]) && parts[k].doneAt < (sp.at || 0) && !fake(k)).forEach((k) => { const p = parts[k], ok = p.status === "done"; put({ id: p.doneAt, k, t0: p.doneAt, t1: p.doneAt, ok, c: p.code, s: ok ? "" : p.text }); }); /* 앞 요청에서 넘겨받은 것 */
    D.gwRuns = l;
  }
  if (!D.gwDays) { // 오늘(05시 뒤) 어제까지 읽었는데 빈 날 = 휴무이거나 MIS 에 없는 날. 다만 매출이 있는 어제의 메뉴·Set 이 비었으면 못 읽은 것
    const by = {}, sold = G.n0(((D.forecast || {})[Y] || {}).act) > 0;
    ["gross", "menu", "sets"].forEach((k) => {
      const p = parts[k], q = kd === k ? sp : (sp.also || {})[k] || {}; if (!ended(p) || p.status !== "done" || p.doneAt < G.atK(T, G.FINAL_HM) || String(p.to || q.to || Y) < Y) return;
      G.days(G.addDay(T, -G.HEAL.back), Y).forEach((d) => { if (!G.cellOf(D, k, d) && !(d === Y && k !== "gross" && sold)) (by[d] = by[d] || {})[k] = { at: p.doneAt, none: 1 }; });
    });
    D.gwDays = { v: 1, days: by }; D._none = Object.keys(by).length > 0;
  }
  /* 계획에 마감 수집(close)이 없거나 verify 0 이면 밤 값을 확정값과 견주지 않음 (gw-agent/auto.js 와 같은 규칙) */
  const cj = (Array.isArray(plan) ? plan : []).find((j) => j && j.kind === "close" && j.off !== 1), cd = D.closeDay;
  if (G.isObj(cd) && cd.day && (cd.ok || (Array.isArray(plan) && !(cj && cj.verify !== 0)))) D.closeDay = { ...cd, ok: 1, fAt: cd.fAt || now };
  return D;
}

// 물음 하나 { data, now, plan, cfg, jobs, six, skip, src }: jobs = 여섯 종류 밖의 계획 일(남는 자리에만 태움) · six false = 여섯 종류는 안 고름(새 서버가 스스로 함) · skip = 이번에 이미 부탁한 종류
export function ask(x) {
  const now = x.now, D = fill(x.data, now, x.plan), sp = D.salesPush || {}; if (sp.status === "pending" && now - sp.at > 6 * 60e3) D.salesPush = { ...sp, status: "error" }; /* PC 가 켜져 있는데 6분 넘게 안 집어 간 요청은 놓친 것 (앱 SP.pendMax 와 같음) → 기다리지 않음 */
  const h = G.heal(D, now, x.cfg), dn = G.downOf(D.gwRuns, now), block = G.holdOf(D, now, x.cfg, dn), not = (k) => (x.skip || []).includes(k), st = {}, t = {};
  Object.keys(G.KINDS).forEach((k) => { st[k] = G.kindState(D, k, now).st; t[k] = G.kindT(k); });
  const tasks = x.six === false ? [] : h.tasks.filter((e) => !not(e.k)), pick = block ? [] : tasks.slice(0, G.HEAL.max).map((e) => ({ ...e }));
  if (!block) (x.jobs || []).filter((j) => !not(j.kind)).forEach((j) => { const a = j.args || {}, p = pick.find((e) => e.k === j.kind); if (p) { if (a.to > p.to) p.to = a.to; } else if (pick.length < G.HEAL.max) pick.push({ k: j.kind, from: a.from, to: a.to, args: a, label: j.label }); });
  const req = pick.length ? G.healReq(pick, x.data.salesPush, now, x.src || "auto") : null;
  pick.forEach((e) => { if (e.args) Object.assign(req.kind === e.k ? req : req.also[e.k], e.args); }); /* 계획에 적힌 다른 값(ym 등)도 그대로 */
  const ct = {}; Object.keys(G.CODES).forEach((c) => { ct[c] = G.CODES[c].t; });
  return { tasks: tasks.map((e) => e.k), stuck: x.six === false ? [] : h.stuck, wait: x.six === false ? [] : h.wait, hold: block || (pick.length ? "" : (!tasks.length && h.hold) || "할 일 없음"), down: dn, st, t, ct, none: !!D._none, req, pick: pick.map((e) => ({ k: e.k, t: e.label || t[e.k] || G.kindT(e.k), from: e.from, to: e.to })), code: G.isObj(x.data.salesPush) && x.data.salesPush.status === "error" ? x.data.salesPush.code || G.code(x.data.salesPush.text) : "" };
}

// 폰으로 보내는 GW 한 줄 (alert.mjs). 보내는 종류와 때는 11/15부터 하던 그대로: 오전 = 하루 넘게 없는 PC 신호 · 이틀 넘게 끊긴 자료 · 합계 다름 · 시간대 비율 · 행사 · 자동 수집, 오후(12~18시) = 자동 수집만, 저녁 = 없음
//  공통 규칙의 빨강은 더 촘촘함(PC 한 시간 · 어제 자료가 12시까지 없음 · 전송 멈춤 …) → 그대로 보내면 알림이 늘어남. 새로 걸리는 것은 note(기록만)로 따로 주고, 폰에 켤지는 KM이 정함
//  rows = 앱 상황판(gwHealth) 줄, srv = 새 서버의 ?gw=1 답(없으면 같은 규칙으로 여기서 셈) → { send: [글], do: 할 일, note: [글], brief: [세 줄] }
const NAME = { pc: "매장 PC 연결", gross: "실제 매출", menu: "메뉴 판매", orders: "주문현황", recv: "입고현황" }, LATE = { gross: 1, menu: 1, orders: 2, recv: 2 };
export function phone(D0, now, o = {}) {
  const D = fill(D0, now, o.plan), t = G.kst(now), T = t.day, S = o.srv || {}, opt = o.min ? { minVer: o.min } : {}, H = S.health || G.health(D, now, opt), al = S.alerts || G.alerts(D, now, {}, opt), brief = S.brief || G.brief(D, now, opt);
  const want = G.addDay(T, t.hm >= 11 * 60 ? -1 : -2), red = [], put = (k, text) => red.push({ k, text }), full = Object.keys(G.KINDS).every((k) => G.kindState(D, k, now).st === "final");
  const pc = Math.max(+S.pcAt || 0, +((D.misAgent || {}).at) || 0); if (!pc || now - pc >= G.DAY) put("pc", `${NAME.pc} ${pc ? `${Math.floor((now - pc) / G.DAY)}일 전 신호` : "신호 없음"}`);
  /* 정말 값이 있는 마지막 날: 주문·입고는 읽은 끝날(0줄 도장이면 안 믿음), 나머지는 날짜 칸 */
  const lastOf = (k) => { const pre = G.KINDS[k].pre, ks = pre ? Object.keys(D).filter((x) => x.indexOf(pre) === 0).map((x) => x.slice(pre.length)) : Object.keys(D.forecast || {}).filter((x) => G.n0((D.forecast[x] || {}).act) > 0); return (G.KINDS[k].scan && G.kindState(D, k, now).have) || ks.filter((x) => G.isDay(x) && x < T).sort().pop() || ""; };
  Object.keys(LATE).forEach((k) => { const d = lastOf(k); if (d && G.diffDay(d, want) > LATE[k]) put(k, `${NAME[k]} ${G.md(d)}까지`); });
  const log = G.arr(D.collectLog).filter((x) => x && x.t && x.r), last = log[log.length - 1] || {}, told = S.alertMode === "on" && G.arr(S.sent).some((x) => x && String(x.key).indexOf(`data:${T}:`) === 0);
  (o.rows || []).filter((r) => r && r.s === "bad" && /^(sum|hour|events|auto)$/.test(r.k)).forEach((r) => {
    /* 자동 수집 빨강이어도 그 뒤에 서버·확장이 다 채웠으면 말하지 않음(상황판과 다른 말이 됨). 합계 다름·예약이 안 돈 것은 그대로 · 새 서버가 같은 까닭을 이미 폰에 보냈으면 겹쳐 보내지 않음 */
    if (r.k === "auto" && ((full && last.why !== "sum" && !/안 돈/.test(r.sub || "")) || told)) return; put(r.k, `${r.t} ${r.v}`);
  });
  const send = red.filter((r) => t.hm < 12 * 60 || (t.hm < 18 * 60 && r.k === "auto")), on = (k) => send.some((r) => r.k === k), hit = G.arr(H.rows).filter((r) => r.do && !/스스로/.test(r.do) && (r.s === "bad" || r.s === "warn") && (on(r.k) || (on("auto") && /^(login|pc)$/.test(r.k))));
  return { send: send.map((r) => r.text), do: hit.length ? hit[0].do : "", note: G.arr(H.rows).filter((r) => r.s === "bad" && !on(r.k)).map((r) => `${r.t} ${r.why || r.v}`).concat(G.arr(al).map((a) => `알림: ${a.title}`)), brief: brief };
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) console.log(JSON.stringify(ask(JSON.parse(fs.readFileSync(0, "utf8")))));
