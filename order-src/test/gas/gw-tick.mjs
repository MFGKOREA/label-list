// 스스로 채우기 · 수집은 한 창만 · 이어 읽기 · 발주에 비키기 · 끊긴 것 닫기 (UP-36 · GA-04 · GA-27, CONTRACT §4 ⑤⑫). 상태를 묻는 요청에 얹혀 돎
//  사용: node order-src/test/gas/gw-tick.mjs [Code.gs 경로]   (고치기 전 Code.gs 를 주면 실패함)
import { world, full, seed, store, C, T, Y, at, MIN, SEC, ok, eq, done, quiet } from "./_gw.mjs";
const Y1 = "2026-11-16", kinds = (sp) => [sp.kind || "gross"].concat(Object.keys(sp.also || {})), live = (sp) => /^(pending|running)$/.test(sp.status || "");
const noBig = (P) => { P("misRecvScan", { at: at(Y, "08:40"), to: Y1, days: 9 }); P("misOrderScan", { at: at(Y, "08:40"), to: Y1, days: 9 }); P("misXferScan", { at: at(Y, "08:40"), to: Y, days: 2 }); }; // 큰 조회 셋이 어제까지만 있음
const shop = (hm, o = {}) => full(world({ now: at(T, hm || "09:05"), props: o.props }), { less: o.less || noBig });
// 요청 하나를 새 스크립트가 끝까지 읽음 (맡기 → 종류마다 결과 → 끝)
const read = (w, more = {}) => { const sp = w.sp(), by = "s" + (w.now % 1e5); w.claim(sp.id, by, "salesPush"); kinds(sp).forEach((k) => { w.tick(20 * SEC); const P = w.g.ctx.write_, scan = { recv: "misRecvScan", orders: "misOrderScan", xfer: "misXferScan" }[k]; if (scan) P(scan, { at: w.now, to: k === "xfer" ? T : Y, days: 9 }); w.part(k, more[k]); }); w.tick(SEC); return w.fin(Object.values(more).some((p) => p.status === "error") ? "error" : "done"); };

// ---- 1 빠진 자료를 스스로 요청 ----
{
  const w = shop(); w.pc(3); const sp = w.sp();
  eq("빠진 입고·주문·이동을 한 창에", [sp.status, sp.src, kinds(sp), sp.to, sp.also && sp.also.xfer && sp.also.xfer.to], ["pending", "srv-heal", ["recv", "orders", "xfer"], Y, T]);
  ok("폰 버튼과 같은 모양 (번호 = 지금 · 옛 확장이 그대로 엶)", sp.id === sp.at && Math.abs(sp.id - w.now) < 5 * SEC, sp); const h = (w.peek("gwLearn") || {}).heal || {};
  eq("무엇을 왜 요청했는지 적음", [h.mode, h.pick, /자료가 아직 없음/.test(h.why)], ["on", ["recv", "orders", "xfer"], true]);
  read(w); w.pc(30 * 60); eq("다 채워지면 30분 동안 더 안 요청함", [w.sp().id === sp.id, w.sp().status], [true, "done"]);
  eq("장부에 세 종류 모두", w.runs().slice(-3).map((r) => [r.k, r.src, r.ok]), [["recv", "srv-heal", 1], ["orders", "srv-heal", 1], ["xfer", "srv-heal", 1]]);
}
{ // 하지 않는 시각: 발주(12:15~14:50) · 마감(20:45~) · 밤
  const go = (hm) => { const w = shop(hm, { props: { ORDT: T } }); w.pc(12); return w.sp().src === "srv-heal" ? 1 : 0; }, no = ["05:40", "12:18", "12:40", "13:30", "14:29", "14:45", "20:48", "21:15", "23:30"], yes = ["06:02", "08:30", "12:10", "14:52", "17:00", "20:40"];
  eq("발주·마감·밤 시간에는 요청 안 함", no.map(go), no.map(() => 0)); eq("그 밖에는 요청함", yes.map(go), yes.map(() => 1));
}
{ // 발주가 먼저
  const t = (fn) => { const w = shop("11:50"); fn(w); const id = w.sp().id; w.pc(30); return w.sp().id === id && w.sp().src !== "srv-heal"; };
  ok("전송이 기다리는 동안 안 함", t((w) => w.press({ 900001: 1 }))); ok("넣는 동안 안 함", t((w) => { w.press({ 900001: 1 }); w.claim(w.mp().id, "p1"); }));
  ok("폰에서 발주를 입력하는 동안 안 함", t((w) => w.post({ action: "set", key: "misWarm", value: { at: w.now - 5 * MIN, day: T } })));
  ok("사람이 누른 수집이 기다리면 안 바꿈", t((w) => w.ask({ from: Y, to: Y }))); ok("도는 수집이 있으면 안 바꿈", t((w) => { w.ask({ from: Y, to: Y, src: "pc" }); w.run("s1"); }));
}
{ // 매장 PC 신호가 있을 때만 · 끄기와 연습
  const w = full(world({ now: at(T, "09:05"), noPc: 1 }), { less: noBig }); for (let i = 0; i < 10; i++) { w.st({ w: "cloud" }); w.tick(MIN); } eq("PC 신호가 없으면 안 요청함 (켜졌을 때 엉뚱한 때 창이 안 뜨게)", w.sp().id, undefined);
  w.st({ w: "pc" }); w.tick(MIN); w.st({ w: "pc" }); eq("새 확장은 w=pc 한 번이면 PC로 앎", w.sp().src, "srv-heal");
  const o = shop("09:05", { props: { GW_HEAL: "off" } }); o.pc(120); ok("GW_HEAL=off", o.sp().id === undefined && !(o.peek("gwLearn") || {}).heal);
  const s = shop("09:05", { props: { GW_HEAL: "shadow" } }); s.pc(120); const h = (s.peek("gwLearn") || {}).heal || {}; ok("shadow: 고르기만 하고 요청은 안 냄", s.sp().id === undefined && h.mode === "shadow" && h.pick.length === 3, h);
}
{ // 드는 시간: 할 일이 없으면 시트를 거의 안 엶 · 발주 중에는 한 번도 안 엶 · 폰 물음에서는 안 엶
  const w = shop("09:05", { less: () => 0 }); w.pc(60); let n = 0; for (let i = 0; i < 400; i++) { const a = w.g.stats.sheet; w.pc(3); if (w.g.stats.sheet !== a) n++; } ok("20분 동안 400번 물어도 시트를 여는 물음은 두 번 (채우기와 알림이 같이 읽음)", n <= 2, n);
  const p = shop("09:05"); p.pc(60); p.press({ 900001: 1 }); p.claim(p.mp().id, "p1"); const l0 = p.g.stats.locks, s1 = p.g.stats.sheet; p.pc(60); ok("넣는 동안에는 시트도 쓰기 줄도 안 건드림", p.g.stats.sheet === s1 && p.g.stats.locks === l0, [p.g.stats.sheet - s1, p.g.stats.locks - l0]);
  const a = shop("09:05"); a.st({ w: "app" }); a.tick(3 * SEC); const s2 = a.g.stats.sheet; for (let i = 0; i < 400; i++) { a.st({ w: "app" }); a.tick(3 * SEC); } ok("폰이 물을 때는 시트를 안 엶 (요청도 안 냄)", a.g.stats.sheet - s2 === 0 && a.sp().id === undefined, a.g.stats.sheet - s2);
}
{ // 고른 뒤 적기 전에 발주·다른 요청이 들어오면 그만둠
  const w = shop(), F = w.g.ctx.gwData_; let once = 0; w.g.ctx.gwData_ = (...a) => { const r = F(...a); if (!once++) { w.g.ctx.write_("salesPush", { id: w.now - 1, at: w.now - 1, status: "pending", src: "phone", kind: "gross", from: Y, to: Y }); } return r; };
  w.pc(3); eq("그새 폰이 누른 수집을 안 덮음", [w.sp().src, w.sp().kind], ["phone", "gross"]);
}
{ // 실패하면 까닭에 맞게 쉬었다가 다시, 세 번이면 그만하고 사람에게
  const w = shop("08:00", { less: (P) => { noBig(P); P("misOrderScan", { at: at(T, "07:50"), to: Y, days: 9 }); P("misXferScan", { at: at(T, "07:50"), to: T, days: 9 }); } }), t = []; let last = 0;
  while (w.now < at(T, "11:50")) { w.pc(9); const sp = w.sp(); if (sp.id !== last && sp.src === "srv-heal") { last = sp.id; t.push(Math.round((sp.id - at(T, "08:00")) / MIN)); w.claim(sp.id, "s1", "salesPush"); w.tick(30 * SEC); w.part("recv", { status: "error", code: "empty", text: "빈 표" }); w.fin("error"); } w.tick(54 * SEC); }
  ok("빈 표: 세 번까지만, 갈수록 뜸하게", t.length === 3 && t[1] - t[0] >= 14 && t[2] - t[1] >= 59, t);
}

// ---- 2 옛 스크립트: 밤에 읽은 값을 아침에 다시 읽은 뒤 되풀이하지 않음 ----
{
  const night = (P, o) => { o.days[Y] = { gross: { at: at(Y, "21:12"), ng: 1 }, menu: { at: at(Y, "21:12"), n: 1, ng: 1 }, sets: { at: at(Y, "21:12"), n: 1, ng: 1 } }; P("gwDays", { v: 1, days: o.days }); P("closeDay", { day: Y, at: at(Y, "21:11"), gross: 1, ok: 0 }); };
  const w = shop("08:20", { less: night }); let n = 0, last = 0;
  while (w.now < at(T, "11:00")) {
    w.pc(3); const sp = w.sp(); if (live(sp) && sp.id !== last) { last = sp.id; n++; w.run("s1"); kinds(sp).forEach((k) => { w.tick(20 * SEC); if (k === "gross") w.g.ctx.write_("closeDay", { day: Y, at: at(Y, "21:11"), gross: 1, ok: 1, fAt: w.now, diff: 1 }); else w.g.ctx.write_((k === "menu" ? "menuDay." : "setDay.") + Y, { at: w.now, rows: [1] }); w.part(k, { startAt: null }); }); w.fin(); }
    w.tick(MIN);
  }
  eq("확정값으로 다시 읽는 창은 하나", n, 1);
  // 새 스크립트가 어젯밤 결과를 들고 온 요청에 새 결과를 적으면 옛 표시(ng)가 안 남음
  const v = shop("08:20", { less: night }); v.ask({ kind: "menu", from: Y, to: Y, src: "pc", parts: { menu: { status: "done", doneAt: at(Y, "21:12"), days2: [Y], ng: [Y], n: 1, text: "밤 값" } } }); v.claim(v.sp().id, "s1", "salesPush"); v.tick(20 * SEC); v.part("menu", { days2: [Y], n: 1 }); v.fin();
  const c = v.peek("gwDays").days[Y].menu; ok("새 결과가 들고 온 지난 결과를 통째로 바꿈", !c.ng && c.at === v.sp().parts.menu.doneAt && !v.sp().parts.menu.ng, [c, v.sp().parts.menu]);
}

// ---- 3 안 가져가거나 끊긴 요청 ----
{
  const w = shop(); w.pc(3); const id = w.sp().id, r0 = w.runs().length; w.tick(7 * MIN); w.st({ w: "app" }); eq("7분: 아직 기다림", w.sp().status, "pending"); w.tick(70 * SEC); w.st({ w: "app" });
  eq("8분 넘게 PC가 안 가져가면 거둠 (장부에 실패로 안 적음)", [w.sp().id, w.sp().status, w.sp().code, w.runs().length - r0], [id, "error", "pcoff", 0]);
  const e = shop("12:14"); e.pc(3); eq("(12:14 요청)", e.sp().src, "srv-heal"); e.set(T, "12:21"); e.st({ w: "app" }); eq("발주 시간이 되면 바로 거둠 (12:21)", e.sp().code, "pcoff");
  const h = shop("09:05", { less: () => 0 }); h.ask({ from: Y, to: Y }); h.tick(3 * 3600 * SEC); h.st({ w: "app" }); eq("사람이 누른 요청은 세 시간 뒤에도 기다림 (PC를 켜면 돎)", h.sp().status, "pending");
}
{
  const w = shop("09:05", { less: () => 0 }); w.ask({ from: Y, to: Y }); w.claim(w.sp().id, "s1", "salesPush"); w.tick(13 * MIN); w.st({ w: "app" }); eq("13분: 아직 도는 중", w.sp().status, "running"); w.tick(2 * MIN); w.st({ w: "app" });
  eq("14분 넘게 끝이 없으면 닫고 장부에 적음", [w.sp().status, w.sp().code, w.runs().slice(-1)[0].c], ["error", "closed", "closed"]);
  const l = shop("09:05", { less: () => 0 }); l.ask({ from: Y, to: Y }); l.claim(l.sp().id, "s1", "salesPush"); l.tick(8 * MIN); l.post({ action: "prog", key: "salesPush", id: l.sp().id, by: "s1", prog: "주문 3/9", progAt: l.now }); l.tick(8 * MIN); l.st({ w: "app" }); eq("16분째라도 단계 글이 오면 안 닫음", l.sp().status, "running");
}

// ---- 4 도는 중에 온 새 요청: 지우지 않고 덧붙임 ----
{
  const w = shop("10:00", { less: () => 0 }); w.ask({ kind: "orders", from: Y1, to: Y, src: "auto" }); const id = w.sp().id; w.claim(id, "s1", "salesPush"); w.tick(5 * SEC); w.part("orders", {}); w.tick(SEC);
  const r = w.ask({ kind: "gross", from: Y1, to: Y, force: 1 }), sp = w.sp(); eq("도는 요청의 번호는 그대로, 새 일은 also 로 (답에 joined)", [r.ok, r.joined, sp.id, sp.status, sp.also.gross.from, sp.also.gross.force], [true, 1, id, "running", Y1, 1]);
  ok("앞서 받은 결과는 남음", sp.parts.orders.status === "done"); w.part("gross", {}); w.fin(); w.pc(60); eq("그 창이 이어 읽었으면 더 안 요청함", [w.sp().id, w.sp().status], [id, "done"]);
}
{ // 못 보고 끝났으면 서버가 새 요청으로 이어 줌 (끝난 지 8초 뒤 · 두 번까지)
  const w = shop("10:00", { less: () => 0 }); w.ask({ kind: "orders", from: Y1, to: Y, src: "auto" }); const id = w.sp().id; w.claim(id, "s1", "salesPush"); w.tick(20 * SEC); w.part("orders", {}); w.ask({ kind: "menu", from: Y, to: Y, force: 1 }); w.fin(); w.st({ w: "app" }); eq("끝나자마자는 기다림 (그 창이 아직 볼 수 있음)", w.sp().id, id);
  w.tick(9 * SEC); w.st({ w: "app" }); let sp = w.sp(); eq("8초 뒤 새 요청으로", [sp.id !== id, sp.status, sp.src, sp.kind, sp.force, sp.nx], [true, "pending", "srv-next", "menu", 1, 1]); ok("받은 결과는 화면에 남음", sp.parts.orders && sp.parts.orders.status === "done");
}
{ // 어느 창도 못 읽는 일이 있어도 끝없이 창을 띄우지 않음: 한 가지를 두 번까지
  const w = shop("10:00", { less: () => 0 }), seen = []; w.ask({ kind: "orders", from: Y1, to: Y, src: "auto" }); w.claim(w.sp().id, "s1", "salesPush"); w.tick(5 * SEC); w.part("orders", {}); w.ask({ kind: "menu", from: Y, to: Y, also: { sets: { from: Y, to: Y }, recv: { from: Y1, to: Y } } }); w.fin();
  for (let i = 0; i < 6; i++) { w.tick(10 * SEC); w.st({ w: "app" }); const sp = w.sp(); if (sp.status !== "pending") continue; seen.push(kinds(sp).join("+")); w.claim(sp.id, "s" + i, "salesPush"); w.tick(5 * SEC); w.part(sp.kind, {}); w.fin(); } eq("이어 주기는 한 가지를 두 번까지", seen, ["menu+sets+recv", "sets+recv"]);
}
{ // 기다리는 요청도 안 버림: 폰 두 대 · 클라우드 · 서버가 몇 초 사이에 눌러도 한 창에서 같이
  const go = (a, b) => { const w = shop("10:00", { less: () => 0 }); w.ask({ from: Y, to: Y, ...a }); const id = w.sp().id; w.tick(2 * SEC); const r = w.ask({ from: Y, to: Y, ...b }), sp = w.sp(); return [sp.id === id ? "앞" : "새", kinds(sp).join("+"), r.joined || 0]; };
  eq("폰 뒤에 폰: 새 요청에 앞 요청의 일이 덧붙음", go({ kind: "recv" }, { kind: "menu" }), ["새", "menu+recv", 0]); eq("폰 뒤에 클라우드: 앞 요청에 덧붙음", go({ kind: "menu" }, { kind: "orders", src: "auto", also: { recv: { from: Y1, to: Y } } }), ["앞", "menu+orders+recv", 1]);
  eq("클라우드 뒤에 폰: 폰이 앞에", go({ kind: "orders", src: "auto" }, { kind: "gross" }), ["새", "gross+orders", 0]); eq("서버 뒤에 확장", go({ kind: "recv", src: "srv-heal" }, { kind: "gross", src: "pc" }), ["앞", "recv+gross", 1]); eq("같은 버튼을 다시 누르면 새 번호로 하나 (옛 확장이 새로 집게)", go({ kind: "gross" }, { kind: "gross", re: 1 }), ["새", "gross", 0]);
}
{ // 같은 종류를 다른 기간으로: 시작 전이면 넓혀서 한 번에, 이미 읽는 중이면 끝난 뒤 따로
  const w = shop("10:00", { less: () => 0 }), D = (n) => C.addDay(T, -n); w.ask({ kind: "gross", from: D(3), to: D(1), also: { menu: { from: D(9), to: D(1) } } }); w.tick(SEC); w.ask({ kind: "gross", from: D(12), to: D(8), src: "auto", also: { menu: { from: D(1), to: D(1), force: 1 } } }); let sp = w.sp();
  eq("기간을 넓히고, 하루씩 읽는 것은 '다시'를 그 날짜에만", [sp.from, sp.to, sp.also.menu.from, sp.also.menu.to, sp.also.menu.redo, sp.also.menu.force], [D(12), D(1), D(9), D(1), [D(1)], undefined]);
  w.claim(sp.id, "s1", "salesPush"); w.tick(5 * SEC); const id = sp.id; let r = w.ask({ kind: "gross", from: D(5), to: D(2) }); eq("그 창이 이미 읽을 기간이면 더 안 붙임", [r.joined, r.data.salesPush.id === id, Object.keys(w.sp().also)], [1, true, ["menu"]]);
  r = w.ask({ kind: "gross", from: T, to: T, close: 1, force: 1, src: "pc-close" }); w.tick(9 * SEC); w.part("gross", {}); w.part("menu", {}); w.fin(); w.tick(9 * SEC); w.st({ w: "app" }); sp = w.sp(); eq("읽는 중인 것과 다른 기간은 끝난 뒤 따로 한 번", [sp.id !== id, sp.kind, sp.from, sp.close, sp.also], [true, "gross", T, 1, undefined]);
  w.claim(sp.id, "s2", "salesPush"); w.tick(5 * SEC); w.part("gross", {}); w.fin(); w.tick(9 * SEC); w.st({ w: "app" }); eq("그것으로 끝", w.sp().id, sp.id);
}
{ // 이상한 요청은 안 받음 (앱의 버튼 · 확장 · 클라우드가 보내는 모양은 모두 받음)
  const w = shop("10:00", { less: () => 0 }), bad = [{ kind: "delete" }, { id: at(Y, "10:00") }, { from: "2026-13-40", to: Y }, { from: "2025-01-01", to: Y }, { also: { evil: {} } }, { id: "1" }].map((v) => { const r = w.ask({ from: Y, to: Y, ...v }); return r.ok === false && !!r.error; }); eq("모르는 종류·옛 시각·없는 날짜·너무 긴 기간", bad, bad.map(() => true)); eq("칸은 그대로", w.sp().id, undefined);
  const good = [{}, { kind: "menu", from: Y1, to: Y }, { kind: "ledger", ym: "2026-10" }, { kind: "now", src: "pc-hour", also: { sets: { today: 1 }, menu: { today: 1 } } }, { from: T, to: T, force: 1, close: 1, src: "pc-close", also: { menu: { from: T, to: T, force: 1 }, sets: { from: T, to: T, force: 1 } } }, { kind: "ordtoday", src: "srv-ordtoday" }, { kind: "linecheck", from: Y, to: Y }].map((v) => { const r = w.ask({ from: Y, to: Y, ...v }); w.fin(); w.tick(20 * MIN); return r.ok && !r.kept && w.sp().id === r.data.salesPush.id; }); eq("지금 쓰는 모양은 모두 받음", good, good.map(() => true));
}

// ---- 5 한 창만 맡음 · 늦은 결과 ----
{
  const w = shop("10:00", { less: () => 0 }); w.ask({ from: Y, to: Y }); const id = w.sp().id; eq("먼저 온 창만 맡음", [w.claim(id, "a", "salesPush").won, w.claim(id, "b", "salesPush").won, w.sp().by], [true, false, "a"]);
  const r = w.run("b"); ok("옛 스크립트가 통째로 맡으려 해도 도는 창이 있으면 안 바뀜", w.sp().by === "a" && r.kept, w.sp().by); w.tick(15 * MIN); w.run("b"); eq("14분 넘게 끊긴 것은 다시 맡을 수 있음", w.sp().by, "b");
  w.fin(); w.ask({ kind: "menu", from: Y, to: Y }); const now = w.sp().id; w.post({ action: "merge", key: "salesPush", patch: { id, status: "done", doneAt: w.now } }); w.fin("done"); eq("앞 요청의 늦은 '끝'이 새 요청에 안 얹힘", [w.sp().id, w.sp().status], [now, "pending"]);
}
{ // 새 확장(2.0)이 쓰는 모양: 조건(if)을 붙인 오류 · 돌려놓기
  const w = shop("10:00", { less: () => 0 }), m = (patch, cond) => w.post({ action: "merge", key: "salesPush", patch, if: cond }); w.ask({ from: Y, to: Y }); let id = w.sp().id;
  m({ status: "error", doneAt: w.now, text: "창을 못 엶", code: "noload", ext: 1 }, { id, status: "pending" }); eq("안 맡은 요청의 오류", [w.sp().status, w.sp().code, w.runs().slice(-1)[0].c], ["error", "noload", "noload"]);
  w.tick(MIN); w.ask({ from: Y, to: Y }); id = w.sp().id; w.claim(id, "a", "salesPush"); m({ status: "pending", yield: 1, by: null, startAt: null }, { id, status: "running" }); eq("발주에 비키며 돌려놓기", [w.sp().status, w.sp().by], ["pending", undefined]);
  w.claim(id, "b", "salesPush"); m({ status: "error", doneAt: w.now, text: "창이 닫힘", code: "closed", ext: 1 }, { id, by: "a", status: "running" }); eq("맡지 않은 창의 오류는 안 씀", w.sp().status, "running"); m({ status: "error", doneAt: w.now, text: "창이 닫힘", code: "closed", ext: 1 }, { id, by: "b", status: "running" }); eq("맡은 창의 오류는 씀", [w.sp().status, w.sp().code], ["error", "closed"]);
}

// ---- 6 발주가 오면 스스로 낸 수집은 비킴 (옛 확장만 · 사람이 누른 수집은 안 끊음) ----
{
  const go = (src, ver, st) => { const w = shop("11:40", { less: () => 0 }); w.signal({ ver, job: "sales", step: "읽는 중" }); w.ask({ kind: "orders", from: Y1, to: Y, src }); if (st !== "pending") w.claim(w.sp().id, "s1", "salesPush"); w.tick(5 * SEC); w.signal({ ver, job: "sales", step: "읽는 중" }); w.press({ 900001: 1 }); return [w.sp().status, w.sp().code || ""]; };
  eq("옛 확장: 서버·되풀이·클라우드 요청은 비킴", ["srv-heal", "pc-hour", "auto"].map((s) => go(s, "1.19.2")), [["error", "yield"], ["error", "yield"], ["error", "yield"]]); eq("창만 열고 아직 안 맡은 것도", go("srv-heal", "1.19.2", "pending"), ["error", "yield"]);
  eq("사람이 누른 수집은 그대로", go("phone", "1.19.2"), ["running", ""]); eq("새 확장은 스스로 비키므로 서버가 안 끊음", go("srv-heal", "2.0.0"), ["running", ""]);
  const w = shop("11:40"); w.pc(3); w.claim(w.sp().id, "s1", "salesPush"); w.signal({ job: "sales" }); w.press({ 900001: 1 }); w.claim(w.mp().id, "p1"); w.end(w.mp().id, "p1", { status: "done", saved: 1, total: 1, text: "저장" }); eq("비켜 준 것은 실패로 안 셈 (다음 물음에서 다시)", [w.runs().filter((r) => r.c === "yield").length > 0, C.runStat(w.peek("gwRuns"), w.now).recv.own], [true, 0]);
  w.tick(16 * MIN); w.pc(3); eq("발주가 끝나고 15분 뒤 다시 요청", [w.sp().src, w.sp().status], ["srv-heal", "pending"]);
  const p = shop("13:01", { less: () => 0 }); p.ask({ kind: "orders", from: Y1, to: Y, src: "auto" }); p.claim(p.sp().id, "s1", "salesPush"); p.signal({ job: "sales" }); p.tick(SEC); p.ask({ kind: "menu", from: Y, to: Y }); p.press({ 900001: 1 }); eq("(비킴)", p.sp().code, "yield"); p.pc(20); eq("발주가 끝나기 전에는 안 이어 줌", p.sp().code, "yield");
  p.claim(p.mp().id, "p1"); p.end(p.mp().id, "p1", { status: "done", saved: 1, total: 1, text: "저장" }); p.pc(9); eq("덧붙어 있던 사람 요청은 발주가 끝나면 바로 이어 줌 (스스로 낸 것은 발주 시간이라 안 함)", [p.sp().status, kinds(p.sp()), p.sp().u], ["pending", ["menu"], 1]);
}

// ---- 7 맡기·새 요청·끝을 1,000번씩 섞어도 잃는 요청 0 · 겹치는 창 0 (종류 일곱 · 기간 셋 · 사람과 서버) ----
[7, 41, 99].forEach((sd) => {
  let bad = 0, asked = 0, joined = 0, two = 0, wins = 0, run = null; const rnd = (n) => { sd = (sd * 1103515245 + 12345) % 2147483648; return Math.floor((sd / 2147483648) * n); }, K = ["gross", "menu", "sets", "recv", "orders", "xfer", "hour"], w = world({ now: at(T, "09:00") }), want = [], won = {};
  // 창 하나: 요청의 일은 스크립트가 집을 때의 기간으로 읽음 (한 종류를 읽을 때마다 새로 덧붙은 것을 집음 · mis-sales.js 와 같게)
  const open = (sp) => { run = { id: sp.id, q: [], done: {} }; wins++; pick(sp); }, pick = (sp) => kinds(sp).forEach((k) => { if (!run.done[k] && !run.q.some((e) => e.k === k)) run.q.push({ k, a: k === (sp.kind || "gross") ? sp : sp.also[k] }); });
  const step = () => { const e = run.q.shift(); if (!e) { w.fin(); run = null; return; } run.done[e.k] = 1; for (let i = want.length - 1; i >= 0; i--) if (want[i].k === e.k && e.a.from <= want[i].from && e.a.to >= want[i].to) want.splice(i, 1); const r = w.part(e.k, {}); if (r.data.salesPush.id === run.id) pick(r.data.salesPush); };
  for (let i = 0; i < 1000; i++) {
    w.tick(SEC + rnd(9) * SEC); if (i % 50 === 0) w.signal(); const r = rnd(10), sp = w.sp();
    if (r < 3) { const k = K[rnd(K.length)], from = C.addDay(Y, -rnd(3)), q = w.ask({ kind: k, from, to: Y, src: rnd(2) ? "phone" : "auto" }); asked++; if (!q.ok || q.kept) bad++; else { want.push({ k, from, to: Y, at: w.now }); if (q.joined) joined++; } }
    else if (r < 6) { const a = w.claim(sp.id, "a" + i, "salesPush"), b = w.claim(sp.id, "b" + i, "salesPush"); if (a.won && b.won) two++; if (a.won || b.won) { won[sp.id] = (won[sp.id] || 0) + 1; if (run) two++; open(w.sp()); } }
    else if (r < 9 && run) step(); else w.st({ w: "app" });
  }
  while (run) { w.tick(SEC); step(); } for (let i = 0; i < 40; i++) { w.tick(10 * SEC); w.st({ w: "app" }); const sp = w.sp(); if (sp.status === "pending" && w.claim(sp.id, "z" + i, "salesPush").won) { open(w.sp()); while (run) { w.tick(SEC); step(); } } }
  ok(`요청 ${asked}번을 창 ${wins}개로 (덧붙은 것 ${joined}번): 못 받은 것 0 · 끝내 안 읽힌 것 0`, bad === 0 && want.length === 0 && joined > 20, { bad, left: want, joined }); ok("한 요청을 두 창이 맡거나 두 창이 겹친 일 0", two === 0 && Object.values(won).every((n) => n === 1), { two });
});

// ---- 8 매장 나흘: 창 수 · 서버가 낸 창의 시각 · 어제 자료가 다 오는 때 ----
//  같은 나흘을 고치기 전 서버로 돌리면 하루 8.3창, 어제 자료는 클라우드 차례(09:34)에야 다 옴
{
  const d0 = "2026-11-16", d1 = C.addDay(d0, 4), run = (o) => {
    const w = seed(world({ now: C.atK(d0, 400), noPc: 1 }), d0), got = {}, spec = (d) => ({ on: 500 + C.dow(d) * 7, off: 1350, push: 820, app: [[540, 545], [790, 835], [1300, 1305]], diff: C.dow(d) % 2, ...(o.spec ? o.spec(d) : {}) });
    const S = store(w, spec, { script: o.script, phone: o.phone, see: () => { const { day: d, hm } = C.kst(w.now), y = C.addDay(d, -1), P = w.peek; if (got[d] || hm < 480) return; if ((P("misRecvScan") || {}).to >= y && (P("misOrderScan") || {}).to >= y && (P("misXferScan") || {}).to >= d && (P("closeDay") || {}).ok) got[d] = hm; } }); S.run(C.atK(d1, 400));
    return { w, S, got, spec, n: S.win.length / 4, srv: S.win.filter((x) => /^srv-heal/.test(x.src)) };
  };
  [["old", "old"], ["new", "new"]].forEach(([script, phone]) => {
    const r = run({ script, phone }), nm = script === "old" ? "옛 스크립트·옛 폰" : "새 스크립트·새 폰"; ok(`${nm}: 하루 창 수가 늘지 않음 (8.3 아래)`, r.n <= 8, r.n);
    ok(`${nm}: 켜고 12분 안에 어제 자료가 다 옴`, Object.keys(r.got).length === 4 && Object.keys(r.got).every((d) => r.got[d] - r.spec(d).on <= 12), r.got); ok(`${nm}: 서버가 낸 창은 발주·마감 시간에 없음`, r.srv.length > 0 && r.srv.every((x) => (x.m <= 740 || x.m >= 890) && x.m <= 1250), r.srv.map((x) => C.minT(x.m)));
    ok(`${nm}: 전송 나흘 모두 완료`, [0, 1, 2, 3].every((i) => { const l = r.w.day(C.addDay(d0, i)).list; return l.length === 1 && l[0].st === "done"; }));
  });
  // 아침 내내 MIS에 못 들어감(08:20~10:20) → 두드리지 않고 기다렸다가, 풀리면 스스로 채움
  const v = run({ script: "new", phone: "new", spec: () => ({ vpn: [480, 620] }) }), day = Object.keys(v.got); ok("MIS가 두 시간 안 될 때: 그동안 창은 하루 7개 아래", v.S.win.filter((x) => x.m < 620).length / 4 <= 7, v.S.win.filter((x) => x.d === d0).map((x) => C.minT(x.m) + " " + x.src + " " + x.end)); ok("풀리고 90분 안에 다 채움", day.length === 4 && day.every((d) => v.got[d] <= 710), v.got);
}
done("스스로 채우기 · 수집 한 창 · 이어 읽기 · 비키기");
