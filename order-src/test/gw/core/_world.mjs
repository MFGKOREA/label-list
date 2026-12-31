// 지어낸 매장 하루하루(1분 시계): 매장 PC 확장(진짜 auto.js·periodic.js) · MIS 창 · 서버(GWC.heal·alerts) · 클라우드 · 폰을 한 시트 위에서 같이 돌려 봄
//  쓰는 곳: world.mjs(스스로 채우기 60일) · ../plan.test.mjs(계획 숫자 견주기). 자료는 모두 지어낸 것이고 네트워크를 안 씀
//  고장 빈도의 근거(12/31 감사, 아침 25번): PC 첫 일 06시쯤 3번·나머지 08:10~09:22 · 네 종류 넘게 몰린 창은 뒤로 갈수록 빠짐(주문 7/8 · 입고 5/8 · 이동 3/8 · 다시 읽기 0/4), 세 종류까지인 창은 거의 다 됨(주문·입고·이동 11/11) · 빈 조회를 성공으로 적음 · 로그인 실패가 이틀 이어짐
import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";
import { fileURLToPath } from "url";
import { G as CORE } from "./_gwc.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const MIN = 60e3, SIX = ["recv", "orders", "xfer", "gross", "menu", "sets"], BIG = /^(orders|recv|xfer)$/;
// 확장의 판단 함수. 매장 PC에 깔린 1.19.2 를 git 에서 꺼내 씀(저장소의 확장은 새 판으로 바뀌어도 매장 PC는 한동안 옛 판) · git 이 없으면 저장소의 것
export const extOf = (rev) => { const box = {}; ["auto.js", "periodic.js"].forEach((f) => { let t = ""; try { if (rev) t = execFileSync("git", ["-C", ROOT, "show", `${rev}:gw-agent/${f}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); } catch (e) { box.now = 1; } new Function("self", t || fs.readFileSync(path.join(ROOT, "gw-agent", f), "utf8"))(box); }); return box; };
export const OLD_REV = "95e341c", EXT = extOf(OLD_REV);
export const PLAN = JSON.parse(fs.readFileSync(path.join(ROOT, "gw-plan.json"), "utf8")); // 지금 저장소의 계획
export const PLAN0 = (() => { try { return JSON.parse(execFileSync("git", ["-C", ROOT, "show", `${OLD_REV}:gw-plan.json`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })); } catch (e) { return PLAN.filter((j) => j.kind !== "cfg").map((j) => (/^(orders|recv)$/.test(j.kind) ? { ...j, freshDays: 2 } : j.kind === "xfer" ? { ...j, freshDays: 1 } : j)); } })(); // 고치기 전 계획
// 이름을 넣으면 늘 같은 0~1 수 (방식을 바꿔도 그날의 운은 같게)
export const luck = (...tag) => { let h = 1779033703; const s = tag.join("|"); for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// 그날 무슨 일이 있나 (분 단위). 늘 넣는 것: 이틀 이어진 로그인 실패 · 사흘 입고 화면 바뀜 · 종일 꺼진 PC 하루
export function dayOf(seed, i, d) {
  const r = (t) => luck(seed, d, t), x = r("on"), o = { d, on: x < 0.13 ? 360 + r("m") * 6 : 490 + r("m") * 72, off: 1325 + r("off") * 70, vpn: null, blank: null, login: null, screen: {}, hang: 0.025, same: r("same") < 0.46, push: 0 };
  if (x > 0.93) o.on = 640 + r("m") * 130; if (r("early") < 0.04) o.off = 1215 + r("off") * 40; if (i === 40) o.on = o.off = 1441;
  if (r("vpn") < 0.07) o.vpn = [0, 575 + r("v") * 110]; else if (r("vpn") > 0.97) o.vpn = [900 + r("v") * 60, 1010 + r("v") * 60];
  if (r("blank") < 0.16) { const a = 500 + r("b") * 110; o.blank = [a, a + 12 + r("b2") * 40]; }
  if (i === 12 || i === 13) o.login = [0, 600 + r("l") * 45]; if (i >= 27 && i <= 29) o.screen = { recv: "screen" };
  if (CORE.dow(d) !== 0 && r("nop") > 0.05) o.push = Math.round(785 + r("push") * 80);
  const s = []; for (let k = 0; k < 6; k++) s.push(450 + luck(seed, d, "app", k) * 840); o.app = (m) => s.some((a) => m >= a && m < a + 5) || (r("noon") < 0.7 && m >= 722 && m < 730) || (o.push && m > o.push - 35 && m < o.push + 8); /* 폰이 열려 있는 때 */
  return o;
}

// o = { seed, days, start, plan, server: "old"|"new", cloud: "old"|"new"|"none", script: "old"|"new", G: 규칙(망가뜨려 볼 때), fix: 날마다 조건 바꾸기, crowd: 네 종류 넘는 창에서 차례마다 빠질 비율 }
export function run(o) {
  const G = o.G || CORE, seed = o.seed || 1, n = o.days || 60, start = o.start || "2026-09-01", plan = o.plan || PLAN, NEW = o.server !== "old", SCR = o.script || "new", CL = o.cloud || "new";
  const jobs = EXT.periodJobs(plan), closeC = EXT.closeCfg(plan), hm = (ms) => G.kst(ms).hm;
  const Y0 = G.addDay(start, -1), D = { "master.order": { rows: Array.from({ length: 60 }, (_, i) => [i]) }, forecast: {}, misAgent: {}, misPush: {}, salesPush: {}, gwScout: { at: 1, menus: [] }, "ledgerMis.2026-08": { at: 1 }, hourShare: { at: G.atK(Y0, 600), to: Y0 } }; for (let i = 0; i < 30; i++) D["pad" + i] = 1;
  if (NEW) D.gwDays = { v: 1, days: {} };
  G.days(G.addDay(start, -45), Y0).forEach((d) => { const t = G.atK(G.addDay(d, 1), 550); D.forecast[d] = { fc: "1", act: "1" }; D["menuDay." + d] = { at: t, rows: [1] }; D["setDay." + d] = { at: t, rows: [1] }; if (NEW) D.gwDays.days[d] = { gross: { at: t, n: 1 }, menu: { at: t, n: 1 }, sets: { at: t, n: 1 } }; });
  const y1 = G.addDay(Y0, -1), t0 = G.atK(Y0, 580); D.misOrderScan = { at: t0, to: y1, days: 9 }; D.misRecvScan = { at: t0, to: y1, days: 9 }; D.misXferScan = { at: t0, to: Y0, days: 2 }; D.misSetScan = { at: t0, to: Y0 };
  const real = { recv: y1, orders: y1, xfer: Y0, gross: {}, menu: {}, sets: {} }; G.days(G.addDay(start, -45), Y0).forEach((d) => { ["gross", "menu", "sets"].forEach((k) => { real[k][d] = 2; }); });
  const out = { win: [], days: [], alerts: [], bad: [], push: [], tries: {}, fill: {} }, ext = { auto: { n: 0, next: 0 }, per: null, close: {}, seen: {} }; let job = null, sent = {}, cloudQ = null, cloudSeen = "", idle = false;
  const pv = (sp) => (sp && sp.parts) || {};

  // 창 하나: 언제 무엇이 어떻게 끝나는지 미리 정해 둠
  const open = (now, c, sp) => {
    const T = c.d, m = hm(now), id = out.win.length, L = (t) => luck(seed, T, t, sp.kind || "gross", Math.floor(m / 4)), ev = []; let t = now + 18e3 + L("in") * 14e3;
    const q = [[sp.kind || "gross", sp]].concat(Object.keys(sp.also || {}).map((k) => [k, sp.also[k]])); out.win.push({ d: T, m, src: sp.src, kinds: q.map((e) => e[0]), id: sp.id });
    Object.assign(sp, { status: "running", startAt: now }); const inn = (s) => s && m >= s[0] && m < s[1];
    if (inn(c.vpn)) ev.push({ at: now + 70e3, all: "vpn", say: "PC가 70초 만에 멈춤 · 멈춘 곳: MIS에 연결 안 됨 (매장 인터넷·VPN 확인 · 2번 다시 불러옴)" }); else if (inn(c.login)) ev.push({ at: now + 80e3, all: "gwlock", say: "PC가 80초 만에 멈춤 · 멈춘 곳: GW 로그인 2번 실패 · 9분 쉬고 다시" });
    else if (L("hang") < c.hang) ev.push({ at: now + 90e3 + L("h2") * 300e3, all: "closed", say: "PC가 95초 만에 멈춤 · 멈춘 곳: 자동 창이 닫힘" });
    else { let dead = false; for (let i = 0; i < q.length; i++) { const k = q[i][0], days = /^(menu|sets)$/.test(k) && q[i][1].from ? Math.min(6, G.diffDay(q[i][1].from, q[i][1].to)) : 0; t += (k === "recv" ? 26e3 : 14e3) + L(k + "s") * 24e3 + days * 9e3;
      if (!dead && L(k + "crowd") < (q.length > 3 ? (o.crowd || [0, 0.12, 0.28, 0.4, 0.9])[Math.min(4, i)] : 0)) dead = true; /* 하나가 빠지면 그 뒤도 빠짐 */
      const em = hm(t), blank = c.blank && em >= c.blank[0] && em < c.blank[1], bad = dead || c.screen[k] || (blank && BIG.test(k) ? "empty" : "") || (L(k + "x") < 0.02 ? "empty" : ""), code = bad === true ? "empty" : bad;
      ev.push({ at: t, k, q: q[i][1], code });
      if (k === "gross" && !code && !sp.close && D.closeDay && !D.closeDay.ok && D.closeDay.day < T && !dayC(D.closeDay.day).same) ["menu", "sets"].forEach((x) => { if (!q.some((e) => e[0] === x)) q.push([x, { from: D.closeDay.day, to: D.closeDay.day, redo: [D.closeDay.day] }]); }); /* 밤 값과 확정값이 다르면 그날 메뉴·Set 을 이 창에서 다시 (closeRedo) */
    } ev.push({ at: t + 1500, end: 1 }); }
    job = { sp, ev, c };
  };
  const dayC = (d) => dayOf(seed, G.diffDay(start, d), d);
  const cell = (d, k, at, rows) => { if (NEW) { const g = (D.gwDays.days[d] = D.gwDays.days[d] || {}); g[k] = { at, n: rows, ...(at < G.atK(G.addDay(d, 1), 300) ? { ng: 1 } : {}) }; } real[k][d] = at >= G.atK(G.addDay(d, 1), 300) || dayC(d).same ? 2 : 1; if (real[k][d] === 2 && !out.fill[k + d]) out.fill[k + d] = at; };
  const save = (e, sp, c) => { // 한 종류의 결과를 시트에
    const k = e.k, T = c.d, q = e.q, at = e.at, Y = G.addDay(T, -1), p = { doneAt: at, status: "done", text: "읽음" };
    if (e.code) { p.status = "error"; p.text = e.code === "screen" ? "화면이 바뀜 (칸을 못 찾음)" : "조회 결과가 비어 있어요"; if (SCR === "new") p.code = e.code; else if (BIG.test(k) && e.code === "empty") { p.status = "done"; p.text = "조회 결과 없음"; if (k === "xfer") D.misXferScan = { at, to: T, days: 0, n: 0 }; } } /* 옛 스크립트: 빈 표를 성공으로 적음 */
    else if (BIG.test(k)) { const to = k === "xfer" ? T : Y; D[G.KINDS[k].scan] = { at, from: q.from || G.addDay(to, -14), to, days: 9 }; real[k] = to; p.to = to; }
    else if (k === "gross") { G.days(q.from || Y, q.to || Y).forEach((d) => { D.forecast[d] = { fc: "1", act: "1" }; cell(d, "gross", at, 1); }); if (sp.close) D.closeDay = { day: T, at, gross: 1, ok: 0 }; else if (D.closeDay && !D.closeDay.ok && D.closeDay.day < T && D.closeDay.day >= (q.from || Y)) { const cd = D.closeDay, diff = dayC(cd.day).same ? 0 : 1; D.closeDay = { ...cd, ok: 1, fAt: at, diff }; D.closeChk = (D.closeChk || []).concat([{ day: cd.day, night: 1, final: 1, diff, nAt: cd.at, fAt: at }]).slice(-30); } }
    else if (k === "menu" || k === "sets") { const pre = G.KINDS[k].pre; if (!q.today) G.days(q.from || Y, q.to || Y).forEach((d) => { if (!D[pre + d] || q.force || (q.redo || []).includes(d)) { D[pre + d] = { at, rows: [1] }; cell(d, k, at, 1); } }); if (k === "sets" && !q.today && !q.redo) D.misSetScan = { at, to: q.to || Y }; }
    else if (k === "hour") D.hourShare = { at, to: Y }; else if (k === "ledger") D["ledgerMis." + (q.ym || "")] = { at };
    sp.parts = { ...pv(sp), [k]: p };
  };
  const finish = (now, st, e) => { const sp = job.sp; Object.assign(sp, { status: st, doneAt: e.at, ...(e.all ? { text: e.say } : {}) }); /* 1.19.2 는 원인 코드를 안 적음 → 글로 가림 */
    if (NEW) G.runsOf("salesPush", sp, now).forEach((r) => { D.gwRuns = G.runAdd(D.gwRuns, r); });
    idle = false; const a = ext.auto; if (a.id === sp.id) a.next = st === "done" ? now + MIN : now + 30 * MIN;
    if (ext.per && ext.per.id === sp.id) { const okk = st === "done"; ext.per = { ...ext.per, ok: okk, failN: okk ? 0 : (ext.per.failN || 0) + 1, id: 0 }; }
    const cs = ext.close; if (cs.id === sp.id) { if (st === "done") cs.okAt = now; else { cs.failN = (cs.failN || 0) + 1; cs.next = now + EXT.periodBackoff(cs.failN); } cs.doneAt = now; cs.id = 0; } job = null; };

  for (let i = 0; i < n; i++) {
    const d = G.addDay(start, i), c = Object.assign(dayOf(seed, i, d), o.fix ? o.fix(d, i) || {} : {}), day0 = G.atK(d, 0), rec = { d, c, win: 0, winAm: 0, full: "", at: {} }, w0 = out.win.length; let sess = -1e9; ext.auto.n = 0; idle = false; sent = Object.keys(sent).filter((k) => k.indexOf(G.addDay(d, -1)) >= 0).reduce((a, k) => ({ ...a, [k]: 1 }), {}); D.misOrderToday = undefined;
    for (let m = 0; m < 1440; m++) {
      const now = day0 + m * MIN, pc = m >= c.on && m < c.off, app = c.app(m), mp = D.misPush, sp = D.salesPush;
      if (!pc) { if (job) { job.sp.status = "running"; job = null; } } /* 창이 도는 채로 PC가 꺼짐 */
      while (job && job.ev.length && job.ev[0].at <= now) { const e = job.ev.shift(), jsp = job.sp; if (e.k) save(e, jsp, c); if (e.all) { finish(now, "error", e); break; } if (e.end) { const bad = Object.keys(pv(jsp)).some((k) => pv(jsp)[k].doneAt >= jsp.at && pv(jsp)[k].status === "error"); finish(now, bad ? "error" : "done", e); break; } }
      if (NEW && G.healDrop && (pc || app) && G.healDrop(D.salesPush, now)) Object.assign(D.salesPush, { status: "error", doneAt: now, code: "pcoff", text: "매장 PC가 안 받아 거둠" }); /* 상태를 답하기 전에 */
      if (pc) {
        if (m - sess > 60 || m === Math.ceil(c.on)) { if (m === Math.ceil(c.on)) ext.auto.next = now + MIN; } sess = m;
        if (NEW) D._pcSeen = now; if (!(now - (D.misAgent.at || 0) < 10 * MIN)) D.misAgent = { at: now, mode: "ondemand", ver: "1.19.2" };
        if (mp.status === "running" && now >= mp._end) { const okk = !mp._bad; Object.assign(mp, { status: okk ? "done" : "error", doneAt: now, code: okk ? undefined : mp._bad, text: okk ? "" : "멈춤", saved: okk ? 9 : 2, total: 9 }); if (NEW) G.runsOf("misPush", mp, now).forEach((r) => { D.gwRuns = G.runAdd(D.gwRuns, r); }); out.push.push({ d, ok: okk, sec: (now - mp.at) / 1e3 }); }
        if (mp.status === "pending" && now - mp.at < 30 * MIN && !ext.seen["m" + mp.id]) { ext.seen["m" + mp.id] = 1; if (job) { out.bad.push({ d, m, why: "발주 전송 때 자료 창이 떠 있음", src: job.sp.src }); Object.assign(job.sp, { status: "error", doneAt: now, text: "발주에 비켜 줌", code: "yield" }); job = null; } const down = (c.vpn && m >= c.vpn[0] && m < c.vpn[1]) || (c.login && m < c.login[1]); Object.assign(mp, { status: "running", startAt: now, _end: now + (luck(seed, d, "ps") < 0.9 ? 1 : 2) * MIN - 5e3, _bad: down ? "gwlogin" : luck(seed, d, "pb") < 0.03 ? "slow" : "" }); }
        else if (!job && mp.status !== "running" && sp.status === "pending" && now - sp.at < 6 * 60 * MIN && !ext.seen["s" + sp.id]) { ext.seen["s" + sp.id] = 1; open(now, c, sp); }
        else if (!job && mp.status !== "running") {
          const blk = EXT.periodBlocked(D, now, ""), P = EXT.periodDue(now, ext.per && ext.per.day === d ? ext.per : null, jobs, {}), cs = ext.close.day === d ? ext.close : (ext.close = { day: d }), C = closeC ? EXT.closeDue(now, cs, closeC, {}) : { go: false };
          if (P.go && !blk && m < 1260) { const q = EXT.periodBundle(now, P.jobs, "pc-hour"), jobAt = { ...(P.st.jobAt || {}) }; P.jobs.forEach((j) => { jobAt[j.kind] = now; }); ext.per = { ...P.st, day: d, n: (P.st.n || 0) + 1, jobAt, id: q.id, failN: P.st.failN || 0 }; D.salesPush = q; }
          else if (C.go && !blk && now >= (cs.next || 0)) { const q = EXT.closeBundle(now, closeC, "pc-close"); Object.assign(cs, { reqAt: now, doneAt: 0, id: q.id }); D.salesPush = q; }
          else if (now >= ext.auto.next) {
            const a = ext.auto; a.next = now + 30 * MIN; if (m >= 750 && m <= 885) a.next = day0 + 886 * MIN; else if (m < 360) a.next = day0 + 360 * MIN; else if (m > 1410) a.next = day0 + 1800 * MIN;
            else { const r = EXT.autoPlan(D, now, plan, { pc: true }); if (r.act === "request") { if (a.n >= 4) a.next = now + 180 * MIN; else { const q = r.make(now); a.n++; a.id = q.id; D.salesPush = q; } } else if (r.act === "none") a.next = now + 180 * MIN; else if (r.act === "bad") throw new Error("지어낸 시트가 확장에게 비정상으로 보임"); }
          }
        }
      }
      // 폰: 발주 수량을 넣다가(misWarm) 전송
      if (c.push && m >= c.push - 25 && m < c.push && m % 4 === 0) D.misWarm = { at: now, day: d };
      if (c.push && m === c.push) D.misPush = { date: d, id: now, at: now, status: "pending", n: 9 };
      // 서버: 상태를 물을 때(PC·폰) 60초에 한 번 (알림은 셈을 줄이려고 4분에 한 번, 전송 중에는 1분마다)
      if (NEW && (pc || app)) {
        if (o.heal !== 0 && !idle && (!job || m % 5 === 0)) { const h = G.heal(D, now); idle = h.hold === "할 일 없음"; if (h.pick.length) { const q = G.healReq(h.pick, D.salesPush, now); D.salesPush = q; if (o.seeReq) o.seeReq(q, h, now); } }
        if (m % 4 === 0 || /^(pending|running)$/.test(D.misPush.status)) G.alerts(D, now, sent).forEach((a) => { sent[a.key] = now; out.alerts.push({ d, m, ...a, c }); });
      }
      // 클라우드 09:33 · 10:13 (한 번 못 받으면 2분 30초 뒤 한 번 더)
      if (CL !== "none" && (m === 573 || m === 613)) cloudQ = { n: 0, at: now };
      if (cloudQ && now >= cloudQ.at) { let q = null; const busy = /^(pending|running)$/.test(str(D.salesPush.status)) && now - D.salesPush.at < 14 * MIN;
        if (cloudSeen && D.salesPush.id === cloudSeen && busy) { /* 기다림 */ } else if (cloudSeen && D.salesPush.id === cloudSeen && D.salesPush.status === "done") { cloudQ = null; cloudSeen = ""; } else if (cloudQ.n >= 2 || m > 640) { cloudQ = null; cloudSeen = ""; }
        else { cloudSeen = ""; if (CL === "old") { const r = EXT.autoPlan(D, now, plan, {}); if (r.act === "request") q = r.make(now); else if (r.why !== "다른 매출 요청이 도는 중") cloudQ = null; }
          else if (!NEW) { const h = G.heal(D, now, { gapMin: 2 }); if (h.pick.length) q = G.healReq(h.pick, D.salesPush, now, "auto"); else if (!/읽는 중|기다리는 중/.test(h.hold)) cloudQ = null; } else cloudQ = null; /* 새 서버가 스스로 채우므로 겹쳐 부탁하지 않음 */
          if (q) { D.salesPush = q; cloudSeen = q.id; cloudQ.n++; cloudQ.at = now + 3 * MIN; } } }
      // 재기: 어제 자료가 정말 다 있나 (시트가 아니라 진짜로 읽은 것으로)
      const Y = G.addDay(d, -1), have = (k) => (BIG.test(k) ? real[k] >= (k === "xfer" ? d : Y) : real[k][Y] === 2);
      if (!rec.full) { SIX.forEach((k) => { if (rec.at[k] == null && have(k)) rec.at[k] = m; }); if (SIX.every(have)) rec.full = m; }
      if (m === 585 || m === 735) { const miss = SIX.filter((k) => !have(k)); rec[m === 585 ? "miss945" : "miss1215"] = miss; if (NEW && m === 735) { const h = G.health(D, now), say = h.rows.filter((r) => SIX.includes(r.k) && r.s === "ok").map((r) => r.k), lie = miss.filter((k) => say.includes(k)); if (lie.length) out.bad.push({ d, m, why: "없는 자료를 있다고 함: " + lie }); if (!(h.score >= 0 && h.score <= 100) || G.brief(D, now).length !== 3) out.bad.push({ d, m, why: "건강·세 줄 모양" }); } }
    }
    const ws = out.win.slice(w0); rec.win = ws.length; rec.winAm = ws.filter((w) => w.m < 735).length; rec.src = ws.map((w) => `${G.minT(w.m)} ${w.src} ${w.kinds.join("+")}`); rec.closeOk = !!(D.closeDay && D.closeDay.day === d); out.days.push(rec);
  }
  out.D = D; return out;
}
const str = (x) => (x == null ? "" : String(x));

// 모으기: PC가 아침(12:15 앞)에 두 시간 넘게 켜져 있었고 길이 막히지 않은 날을 '채울 수 있던 날'로 봄
export function sum(r, o) {
  const can = (x) => { const c = x.c, a = Math.max(c.on, c.vpn && c.vpn[0] === 0 ? c.vpn[1] : 0, c.login ? c.login[1] : 0); return 735 - a >= 60; }, D = r.days, C = D.filter(can), pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : 0), by = (lst, m) => lst.filter((x) => x.full !== "" && x.full <= m).length;
  const order = (w) => (w.m >= 750 && w.m <= 885) || (w.m >= 1255 && w.m <= 1300 && w.src !== "pc-close");
  return { days: D.length, can: C.length, f945: pct(by(D, 585), D.length), f1030: pct(by(D, 630), D.length), f1215: pct(by(D, 735), D.length), can1215: pct(by(C, 735), C.length), win: +(r.win.length / D.length).toFixed(2), am: +(D.reduce((a, x) => a + x.winAm, 0) / D.length).toFixed(2), am0: Math.max(...D.map((x) => x.winAm)), order: r.win.filter(order).length, heal: r.win.filter((w) => w.src === "srv-heal").length, bad: r.bad, alerts: r.alerts.length,
    gaps: D.slice(0, -4).reduce((a, x) => a + ["gross", "menu", "sets"].filter((k) => !r.fill[k + x.d]).length, 0) }; /* 끝내 확정값을 못 읽은 칸(날 × 매출·메뉴·Set) */
}

// 알림이 맞았나. 헛수 = 울린 때 이미 다 있었거나 15분 안에 저절로 풀린 것 · 놓침 = 사람이 손댈 일이었는데 안 울린 것 (서버는 상태를 묻는 폰·PC가 있을 때만 볼 수 있으므로 그런 때만 셈)
export function alarms(r) {
  const by = {}, fake = [], miss = [], say = (d, m, why) => `${d} ${m == null ? "" : CORE.minT(m) + " "}${why}`; r.alerts.forEach((a) => { (by[a.d] = by[a.d] || []).push(a); });
  const inn = (s, m) => !!s && m >= s[0] && m < s[1], down = (c, m) => m < c.on || m >= c.off || inn(c.vpn, m) || inn(c.login, m);
  const pushOf = (d) => r.push.filter((p) => p.d === d)[0];
  r.days.forEach((x) => {
    const c = x.c, d = x.d, A = by[d] || [], has = (re) => A.some((a) => re.test(a.key)), p = pushOf(d);
    A.forEach((a) => {
      const k = (a.key.split(":")[2] || "").trim();
      if (/^push:/.test(a.key)) { if (!/:error$/.test(a.key) && p && p.ok && p.sec < 120) fake.push(say(d, a.m, a.key)); }
      else if (/^pre:/.test(a.key)) { if (!down(c, a.m) || !down(c, a.m + 15)) fake.push(say(d, a.m, a.key)); }
      else if (/^close:/.test(a.key)) { if (x.closeOk) fake.push(say(d, a.m, a.key)); }
      else if (k === "login") { if (!down(c, a.m) || !down(c, a.m + 15)) fake.push(say(d, a.m, a.key)); }
      else if (/^data:/.test(a.key)) { if (x.at[k] != null && x.at[k] <= a.m + 15) fake.push(say(d, a.m, a.key)); }
    });
    if (c.push) { const bad = !p || !p.ok; if (bad && !has(/^(push|pre):/)) miss.push(say(d, c.push, "전송이 안 됐는데 조용함")); if (!has(/^pre:/) && [726, 733, 740, 750].every((m) => down(c, m)) && [728, 732, 736, 740].some((m) => c.app(m) || (m >= c.on && m < c.off))) miss.push(say(d, 728, "준비가 안 됐는데 조용함")); }
    if (c.on < 600 && c.off > 760) (x.miss1215 || []).forEach((k) => { if (!has(new RegExp("^data:.*:(login|" + k + ")$")) && !has(/^pre:/)) miss.push(say(d, 735, `${k} 없는데 조용함`)); });
    if (c.on < 525 && [c.on + 5, 570, 600, 615, 630].every((m) => inn(c.vpn, m) || inn(c.login, m)) && !A.some((a) => /:login$/.test(a.key) && a.m <= 640)) miss.push(say(d, 640, "두 시간째 못 들어가는데 조용함"));
    if (!x.closeOk && c.on < 1200 && c.off > 1360 && !has(/^close:/)) miss.push(say(d, 1355, "마감을 못 읽었는데 조용함"));
  });
  return { n: r.alerts.length, fake, miss };
}
