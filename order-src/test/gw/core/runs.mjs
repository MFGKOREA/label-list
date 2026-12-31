// 기억과 판단: 실행 기록 · 걸린 시간 · 지금 상태 · 스스로 다시 읽을 것 고르기. 자료는 모두 지어낸 것
import { G, ok, eq, done, at } from "./_gwc.mjs";
const T = "2026-11-20", Y = "2026-11-19", cl = (x) => JSON.parse(JSON.stringify(x));
// ---------- 기록 ----------
let log = null; const add = (r) => { log = G.runAdd(log, r); };
add({ id: 1, k: "recv", src: "pc", t0: at(T, "09:20"), t1: at(T, "09:23"), ok: 0, s: "입고현황 조회 결과가 비어 있어요" }); add({ id: 1, k: "orders", src: "pc", t0: at(T, "09:23"), t1: at(T, "09:24"), ok: 1, n: 700 });
eq("기록 두 줄 · 원인 코드가 붙음", [log.list.length, log.list[0].c, log.list[1].ok], [2, "empty", 1]);
add({ id: 1, k: "recv", src: "pc", t0: at(T, "09:20"), t1: at(T, "09:25"), ok: 1, n: 900 }); eq("같은 실행의 늦은 결과는 갈아치움", [log.list.length, log.list.filter((r) => r.k === "recv")[0].ok], [2, 1]);
{ let l = null; for (let i = 0; i < 350; i++) l = G.runAdd(l, { id: i, k: "now", t0: i * 1000 + 1, t1: i * 1000 + 500, ok: 1 }); eq("300줄까지만 · 오래된 것부터 뺌", [l.list.length, l.list[0].id], [300, 50]); ok("한 번 적는 크기 40KB 안", JSON.stringify(l).length < 40000, JSON.stringify(l).length); }
ok("이름·전화·주소는 가림", !/\d-1234|https?:/.test(JSON.stringify(G.runAdd(null, { id: 1, k: "hr", t1: 5, ok: 0, s: `담당 ${"010"}-1234-5678 https://a.b/c?d=1 오류` }))));
// 끝난 요청 → 기록
const sp = { id: 77, at: at(T, "12:00"), startAt: at(T, "12:00") + 13e3, status: "error", src: "pc-hour", kind: "now", from: T, to: T, also: { menu: { from: T, to: T } }, parts: { now: { status: "done", doneAt: at(T, "12:01") }, menu: { status: "error", doneAt: at(T, "12:02"), text: "메뉴별 매출현황 메뉴를 못 열었어요" }, recv: { status: "done", doneAt: at(T, "09:25") } } };
eq("요청 하나에 여러 종류 · 아침 기록(recv)은 다시 안 셈", G.runsOf("salesPush", sp, 0).map((r) => [r.k, r.ok, r.d]), [["now", true, T], ["menu", false, T]]);
eq("발주 전송", G.runsOf("misPush", { id: 5, date: T, at: 1000, startAt: 2000, doneAt: 30000, status: "done", saved: 39, total: 39 }, 0).map((r) => [r.k, r.t0, r.t1, r.n, r.m, r.d]), [["push", 1000, 30000, 39, 39, T]]); eq("아직 안 끝난 것은 안 적음", [G.runsOf("misPush", { id: 5, status: "running" }, 0), G.runsOf("salesPush", null, 0)], [[], []]);
// ---------- 요약 ----------
let l2 = null; const A = (k, d, t, okk, sec, c, src) => { l2 = G.runAdd(l2, { id: `${d}${t}`, k, src: src || "pc", t0: at(d, t) - (sec || 20) * 1e3, t1: at(d, t), ok: okk, c }); };
for (let i = 10; i < 20; i++) A("push", `2026-11-${i}`, "13:50", 1, 20 + (i % 3)); A("recv", T, "09:20", 0, 60, "empty"); A("recv", T, "09:40", 0, 60, "empty"); A("orders", T, "09:41", 0, 60, "yield");
const st = G.runStat(l2, at(T, "10:00")); eq("요약", [st.push.n, st.push.med, st.push.fail, st.recv.fail, st.recv.today, st.recv.c, st.orders.fail], [10, 21000, 0, 2, 2, "empty", 0]); /* 발주에 비켜 준 것은 실패로 안 셈 */
eq("평소보다 오래", [G.slow(40e3, st.push), G.slow(75e3, st.push), G.slow(80e3, undefined, { floor: 90e3 })], ["", "평소 21초, 지금 1분 15초째", ""]);
// ---------- 지금 상태 ----------
const base = { misAgent: { at: at(T, "09:28"), ver: "1.19.2", mode: "ondemand" }, misPush: { date: Y, id: 1, at: at(Y, "13:50"), status: "done" }, salesPush: { id: 9, at: at(Y, "21:10"), status: "done", parts: {} }, forecast: {}, gwDays: { v: 1, days: {} },
  misOrderScan: { at: at(T, "06:06"), from: "2026-11-05", to: Y, days: 13 }, misRecvScan: { at: at(T, "06:07"), from: "2026-10-20", to: Y, days: 26 }, misXferScan: { at: at(T, "06:08"), from: "2026-10-21", to: T, days: 3 } };
G.days("2026-10-10", Y).forEach((d) => { base.gwDays.days[d] = {}; ["gross", "menu", "sets"].forEach((k) => { base.gwDays.days[d][k] = { at: at(G.addDay(d, 1), "06:20"), n: 100 }; }); });
const ks = (D, k, t) => G.kindState(D, k, at(T, t || "09:30")).st; eq("모두 확정", ["recv", "orders", "xfer", "gross", "menu", "sets"].map((k) => ks(base, k)), Array(6).fill("final"));
{ const D = cl(base); D.misRecvScan = { at: at(T, "09:24"), from: "2026-10-20", to: Y, days: 0 }; D.misOrderScan.to = "2026-11-18"; delete D.misXferScan; D.gwDays.days[Y].menu = { at: at(Y, "21:11"), n: 90, ng: 1 }; delete D.gwDays.days[Y].sets; eq("빈 조회를 성공으로 적은 옛 기록 · 하루 전 · 없음 · 밤 값", ["recv", "orders", "xfer", "menu", "sets"].map((k) => ks(D, k)), ["zero", "old", "none", "night", "none"]); }
{ const D = cl(base); D.gwDays = undefined; D.forecast = { [Y]: { act: 4e6 } }; D.closeDay = { day: Y, at: at(Y, "21:10"), gross: 4e6 }; D["menuDay." + Y] = { at: at(T, "08:58"), rows: [{}, {}] }; D["setDay." + Y] = { at: at(Y, "21:11"), rows: [] }; eq("출처 기록이 없는 옛 자료는 값 칸으로", ["gross", "menu", "sets"].map((k) => ks(D, k)), ["night", "final", "night"]); D.closeDay = { ...D.closeDay, ok: 1, fAt: at(T, "09:22") }; eq("확정 확인 뒤", ks(D, "gross"), "final"); }
// ---------- 다시 읽을 것 ----------
const H = (D, t) => { const h = G.heal(D, at(T, t)); return h.pick.length ? h.pick.map((x) => x.k).join(",") : `(${h.hold})`; };
eq("할 일 없음", H(base, "10:00"), "(할 일 없음)");
const N = cl(base); N.misOrderScan.to = N.misRecvScan.to = "2026-11-18"; N.misXferScan.to = Y; ["gross", "menu", "sets"].forEach((k) => { N.gwDays.days[Y][k] = { at: at(Y, "21:11"), n: 90, ng: 1 }; }); N.misAgent.at = at(T, "06:04");
eq("아침 6시: 발주에 필요한 것부터 3종", H(N, "06:05"), "recv,orders,xfer"); eq("밤에는 쉼", H(N, "05:30"), "(발주·마감·밤 시간이라 쉼)");
{ const D = cl(N); D.misOrderScan.to = D.misRecvScan.to = Y; D.misXferScan.to = T; D.misAgent.at = at(T, "06:20"); D.salesPush = { id: 10, at: at(T, "06:05"), status: "done" }; eq("그다음 창: 밤 값 확정", H(D, "06:25"), "gross,menu,sets"); eq("바로 이어서는 안 염", H(D, "06:12"), "(조금 전에 읽음)"); }
const P = (x, t) => { const D = cl(N); D.misAgent.at = at(T, t) - 60e3; Object.assign(D, x); return H(D, t); };
eq("발주 시간대 · 마감 앞 · 밤", [P({}, "12:40"), P({}, "13:59"), P({}, "21:05"), P({}, "23:50")], Array(4).fill("(발주·마감·밤 시간이라 쉼)")); eq("발주 전송 중 · 입력 중", [P({ misPush: { date: T, id: 3, status: "running", at: at(T, "10:59") } }, "11:00"), P({ misWarm: { day: T, at: at(T, "10:55") } }, "11:00")], ["(발주 전송 중)", "(발주를 입력하는 중)"]);
eq("다른 읽기 중 · 기다리는 요청 · PC 꺼짐", [P({ salesPush: { id: 3, status: "running", at: at(T, "10:58"), startAt: at(T, "10:59") } }, "11:00"), P({ salesPush: { id: 3, status: "pending", at: at(T, "10:59") } }, "11:00"), P({ misAgent: { at: at(T, "09:00") } }, "11:00")], ["(다른 자료를 읽는 중)", "(다른 요청이 기다리는 중)", "(매장 PC 신호가 없음)"]);
// 실패한 뒤: 원인마다 쉬는 시간이 다르고, 정해진 횟수를 다 쓰면 사람에게
const F = (fails, t) => { const D = cl(N); D.misAgent.at = at(T, t) - 60e3; let l = null; fails.forEach(([k, tt, c, id]) => { l = G.runAdd(l, { id: id || tt, k, src: "srv-heal", t0: at(T, tt) - 60e3, t1: at(T, tt), ok: c ? 0 : 1, c }); }); D.gwRuns = l; return G.heal(D, at(T, t)); };
{ const h = F([["recv", "09:23", "empty"]], "09:30"); eq("7분 뒤에는 그 종류만 쉼", [h.pick.map((x) => x.k), h.wait.map((w) => [w.k, G.hhmm(w.at)])], [["orders", "xfer", "gross"], [["recv", "09:38"]]]); }
{ const h = F([["recv", "09:23", "empty"]], "09:39"); eq("15분 뒤 다시", [h.pick[0].k, h.pick[0].n], ["recv", 1]); }
{ const h = F([["recv", "09:23", "empty"], ["recv", "09:40", "empty"], ["recv", "10:41", "empty"]], "11:30"); eq("세 번 실패하면 그만하고 알림", [h.stuck.map((x) => [x.k, x.c, x.n]), h.pick.some((x) => x.k === "recv")], [[["recv", "empty", 3]], false]); }
{ const h = F([["recv", "09:23", "gwpw"]], "11:00"); eq("비밀번호 없음은 되풀이하지 않음", [h.stuck[0].k, h.pick.length, /사람이 확인/.test(h.hold)], ["login", 0, true]); }
{ const h = F([["recv", "09:23", "vpn"]], "09:26"); eq("연결이 안 되면 다른 종류로 바꿔 두드리지 않음", [h.pick.length, /09:28에 다시/.test(h.hold), h.stuck.length], [0, true, 0]); eq("5분 뒤 다시(발주에 필요한 것부터)", F([["recv", "09:23", "vpn"]], "09:28").pick.map((x) => x.k), ["recv", "orders", "xfer"]); }
{ const v = [["recv", "06:05", "vpn"], ["recv", "06:12", "vpn"], ["recv", "06:30", "vpn"]]; eq("세 번 이어 안 되면 알림 + 한 시간마다는 계속", [F(v, "07:00").stuck.map((x) => [x.k, x.c]), F(v, "07:00").pick.length, F(v, "07:16").pick.length], [[["login", "vpn"]], 0, 3]); eq("한 번이라도 들어가면 처음부터", F(v.concat([["hour", "06:50", ""]]), "07:06").stuck.length, 0); }
{ eq("로그인 문제는 31분씩", [F([["recv", "09:23", "gwlogin"]], "09:50").pick.length, F([["recv", "09:23", "gwlogin"]], "09:55").pick.length], [0, 3]); }
{ const h = F([["recv", "09:23", "yield"]], "09:41"); eq("발주에 비켜 준 것은 바로 다시", h.pick[0].k, "recv"); }
{ const h = F(["09:10", "09:20", "09:30", "09:40", "09:50"].map((t) => ["hour", t, ""]), "10:10"); eq("문 연 뒤에는 다섯 번까지", h.hold, "오늘 5번 해서 그만함"); }
{ const h = F(["06:10", "06:20", "06:30", "06:40", "06:50", "07:00", "07:10", "07:20", "07:30", "07:40"].map((t) => ["hour", t, ""]), "10:10"); eq("하루 열 번까지", h.hold, "오늘 10번 해서 그만함"); }
// 빈 날 채우기
{ const D = cl(base); ["2026-10-24", "2026-10-28", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06"].forEach((d) => { delete D.gwDays.days[d].menu; }); const h = G.heal(D, at(T, "09:35")); eq("빈 날 7일 가운데 최근 5일", [h.pick[0].k, h.pick[0].redo, h.pick[0].bf], ["menu", ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06"], 1]); D.gwDays.days["2026-11-06"].menu = { at: 1, n: 0, none: 1 }; ok("없다고 확인한 날은 뺌", !G.heal(D, at(T, "09:35")).pick[0].redo.includes("2026-11-06")); }
// 요청 모양
{ const h = G.heal(N, at(T, "06:05")), q = G.healReq(h.pick, { parts: { hour: { status: "done", doneAt: at(T, "05:40") }, old: { status: "done", doneAt: at(Y, "09:00") }, recv: { status: "error", doneAt: at(T, "05:50") } } }, at(T, "06:05")); eq("요청", [q.kind, q.from, q.to, Object.keys(q.also), Object.keys(q.parts), q.status, q.src], ["recv", "2026-10-20", Y, ["orders", "xfer"], ["hour"], "pending", "srv-heal"]); }
eq("고른 것이 없으면 요청 없음", G.healReq([], {}, 1), null);
// 하루를 1분마다 흉내: 아침 6시부터 밤 12시까지, 요청하면 3분 뒤 결과 → 창을 몇 번 띄우고 언제 다 채우나
const sim = (outcome) => { const D = cl(N); let reqs = 0, allAt = "", fin = []; for (let m = 0; m < 1440; m++) { const now = at(T, "00:00") + m * 60e3; D.misAgent.at = now;
  if (D.salesPush.status === "pending") { D.salesPush.status = "running"; D.salesPush.startAt = now; } else if (D.salesPush.status === "running" && now - D.salesPush.startAt >= 3 * 60e3) { const q = D.salesPush, parts = {}; [q.kind, ...Object.keys(q.also || {})].forEach((k, i) => { const r = outcome(k, m), t1 = now + i; parts[k] = r ? { status: "error", doneAt: t1, code: r } : { status: "done", doneAt: t1 }; if (!r) { const K = G.KINDS[k]; if (K.scan) D[K.scan] = { at: t1, to: (k === q.kind ? q : q.also[k]).to, days: 5 }; else D.gwDays.days[Y][k] = { at: t1, n: 9 }; } }); Object.assign(q, { status: "done", doneAt: now + 5, parts }); G.runsOf("salesPush", q, now).forEach((r) => { D.gwRuns = G.runAdd(D.gwRuns, r); }); }
  const h = G.heal(D, now); if (h.pick.length) { D.salesPush = G.healReq(h.pick, D.salesPush, now); reqs++; fin.push(G.hhmm(now)); } if (!allAt && Object.keys(G.KINDS).every((k) => G.kindState(D, k, now).st === "final")) allAt = G.hhmm(now); } return { reqs, allAt, fin, stuck: G.heal(D, at(T, "23:59")).stuck.length }; };
{ const s = sim(() => ""); eq("모두 잘 되는 날: 창 두 번, 6시 반 전에 끝", [s.reqs, s.allAt < "06:30", s.stuck], [2, true, 0]); }
{ const s = sim((k, m) => (m < 9 * 60 ? "vpn" : "")); ok("9시에 VPN이 켜지는 날: 10시 전에 모두 채움", s.reqs <= 8 && s.allAt && s.allAt < "10:00", s); }
{ const s = sim((k) => (k === "recv" ? "screen" : "")); ok("입고 화면이 바뀐 날: 나머지는 채우고 입고만 사람에게", s.reqs <= 4 && s.stuck === 1, s); }
{ const s = sim(() => "gwpw"); ok("비밀번호가 없는 날: 창 한 번에서 그만", s.reqs === 1 && s.stuck === 1, s); }
{ const s = sim(() => "empty"); ok("하루 종일 빈 표: 문 연 뒤 창 다섯 번 안에서 그만", s.fin.filter((t) => t >= "09:00").length <= 5 && s.reqs <= 10 && s.stuck >= 3, s); }
// 밤에 읽은 Gross 가 확정값과 같았던 날: 메뉴·Set 도 그대로 확정 (되돌리기 시험에서 이런 아침마다 창을 하나 더 띄우는 것을 찾아 고침)
{ const D = cl(base), cell = { at: at(Y, "21:12"), n: 90, ng: 1 }; D.gwDays.days[Y].menu = cell; D.gwDays.days[Y].sets = { ...cell }; const cd = (x) => { D.closeDay = { day: Y, at: at(Y, "21:11"), ok: 1, diff: 0, fAt: at(T, "09:20"), ...x }; return [ks(D, "menu"), ks(D, "sets")]; };
  eq("밤 값 = 확정값이면 확정", cd({}), ["final", "final"]); eq("달랐거나 아직 확인 전이면 다시 읽음", [cd({ diff: 3000 }), cd({ ok: 0 }), cd({ diff: undefined })], Array(3).fill(["night", "night"]));
  D.gwDays.days[Y].menu = { at: at(Y, "18:00"), n: 60, ng: 1 }; eq("마감 전 낮에 읽은 것은 확정 아님", cd({}), ["night", "final"]); }
{ const D = cl(base), d = "2026-11-10"; D.gwDays.days[d].menu = { at: at(d, "21:12"), n: 90, ng: 1 }; D.closeDay = { day: Y, at: at(Y, "21:11"), ok: 1, diff: 0 }; const bf = () => (G.heal(D, at(T, "09:35")).pick[0] || {}).redo; eq("지난 날은 closeChk 로: 모르면 다시 읽음", bf(), [d]); D.closeChk = [{ day: d, diff: 0, nAt: at(d, "21:11"), fAt: 1 }]; eq("같았던 날이면 안 읽음", bf(), undefined); }
// 창을 덜 띄우기
{ const h = F([["recv", "09:23", "empty"], ["orders", "09:26", "empty"]], "09:39"); eq("2분 뒤면 풀리는 것도 이 창에 같이 · 순서는 발주에 필요한 것부터", [h.pick.map((x) => x.k), h.wait.length], [["recv", "orders", "xfer"], 0]); eq("7분 남은 것은 따로", F([["recv", "09:23", "empty"], ["orders", "09:31", "empty"]], "09:39").pick.map((x) => x.k), ["recv", "xfer", "gross"]); ok("속에서 쓰는 칸은 밖으로 안 나감", h.pick.concat(F([["recv", "09:23", "empty"]], "09:30").wait).every((x) => !("_x" in x))); }
const FP = (fails, t) => { const D = cl(N); D.misAgent.at = at(T, t) - 60e3; let l = null; fails.forEach(([tt, c, src]) => { l = G.runAdd(l, { id: tt, k: "recv", src: src || "srv-heal", t0: at(T, tt) - 60e3, t1: at(T, tt), ok: 0, c }); }); D.gwRuns = l; return G.heal(D, at(T, t)); };
{ eq("확장이 스스로 낸 요청이 막혔으면 30분 뒤 확장이 또 하므로 그 사이에 안 띄움", [FP([["08:20", "vpn", "pc"]], "08:26").pick.length, FP([["08:20", "vpn", "pc"]], "08:56").pick.length], [0, 3]); eq("확장이 하루 몫(네 번)을 다 썼으면 이어받음", FP([["07:00", "vpn", "pc"], ["07:33", "vpn", "pc"], ["08:06", "vpn", "pc"], ["08:39", "vpn", "pc"]], "09:40").pick.length, 3); }
{ const v = [["09:00", "vpn"], ["09:10", "vpn"], ["09:30", "vpn"], ["10:50", "vpn"]]; eq("발주 앞(11:30)에 한 번은 꼭 들어가 봄", [FP(v, "11:29").pick.length, FP(v, "11:30").pick.length], [0, 3]); eq("로그인은 31분을 지킴", [FP([["10:00", "gwlock"], ["11:05", "gwlock"]], "11:31").pick.length, FP([["09:40", "gwlock"], ["10:45", "gwlock"]], "11:31").pick.length], [0, 3]); eq("사람이 고쳐야 하는 것은 11:30에도 안 함", FP([["09:00", "gwpw"]], "11:31").pick.length, 0); }
{ const D = cl(N); D.misAgent.at = at(T, "09:00"); D._pcSeen = at(T, "10:59"); eq("서버가 방금 본 신호로도 켜진 것을 앎", H(D, "11:00"), "recv,orders,xfer"); }
// PC가 며칠 꺼져 있었으면 앞 며칠 빈 날도 어제 것과 한 창에서 (예전엔 어제 것만 읽고, 앞날은 하루에 한 종류씩 따로)
{ const D = cl(base), g = ["2026-11-16", "2026-11-17", Y]; g.forEach((d) => { delete D.gwDays.days[d].menu; }); [g[0], Y].forEach((d) => { delete D.gwDays.days[d].gross; }); const h = G.heal(D, at(T, "09:35"));
  eq("앞 며칠도 한 창에서", h.pick.map((x) => [x.k, x.from, x.to, x.redo]), [["gross", g[0], Y, undefined], ["menu", g[0], Y, g]]); }
{ const D = cl(base); delete D.gwDays.days[Y].gross; eq("매출은 폰 버튼처럼 그 주 월요일부터 (뒤에 고쳐진 값도 따라감)", G.heal(D, at(T, "09:35")).pick.map((x) => [x.k, x.from, x.to]), [["gross", "2026-11-16", Y]]); }
{ const D = cl(N); eq("쉬는 까닭은 holdOf 하나로 (클라우드가 부탁하는 나머지 일도 같은 까닭으로 쉼)", ["09:35", "13:00", "21:00"].map((t) => G.holdOf({ ...D, misAgent: { at: at(T, t) - 60e3 } }, at(T, t))), ["", "발주·마감·밤 시간이라 쉼", "발주·마감·밤 시간이라 쉼"]); eq("발주 전송 중", G.holdOf({ ...D, misAgent: { at: at(T, "09:35") }, misPush: { status: "running", at: at(T, "09:34") } }, at(T, "09:35")), "발주 전송 중"); }
// 안 가져간 요청 거두기: 1.19.2 는 여섯 시간 안의 기다리는 요청을 켜지자마자 열어서, 13시에 PC를 켜면 발주 시간에 창이 뜸
{ const q = (x) => ({ id: 1, at: at(T, "11:58"), status: "pending", src: "srv-heal", ...x }), dr = (x, t) => G.healDrop(q(x), at(T, t)); eq("안 가져간 요청", [dr({}, "12:01"), dr({}, "12:07"), dr({ at: at(T, "12:14") }, "12:19"), dr({ at: at(T, "12:14") }, "12:21"), dr({}, "13:10")], [false, true, false, true, true]); eq("도는 것·끝난 것·폰이나 확장이 낸 것은 그대로", [dr({ status: "running" }, "13:10"), dr({ status: "done" }, "13:10"), dr({ src: "" }, "13:10"), dr({ src: "pc-hour" }, "13:10"), G.healDrop(null, 1)], Array(5).fill(false)); eq("늦은 마감 읽기 요청은 밤에도 8분까지 기다림", [dr({ src: "srv-close2", at: at(T, "22:20") }, "22:25"), dr({ src: "srv-close2", at: at(T, "22:20") }, "22:29")], [false, true]); }
done("기억과 판단");
