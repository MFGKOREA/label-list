// 14:20 자동 전송 (1/2 KM): 진짜 Code.gs 를 가짜 구글에서. 자료는 모두 지어낸 것
//  사용: node order-src/test/gas/gw-auto.mjs [Code.gs 경로]   (고치기 전 Code.gs 를 주면 실패함)
import { world, C, T, at, MIN, SEC, ok, eq, done } from "./_gw.mjs";
const rows = [["가지", 900001, {}], ["새우_10개단위발주", 900002, {}], ["소스", 900003, {}], ["옛품목", 900004, { off: true }], ["첫품목", 900005, {}], ["장갑", 900006, { vendor: "잡화" }], ["묶음_20pk단위", 900007, { mult: 36, from: "2026-11-01" }]].map(([name, code, x]) => ({ name, code: String(code), vendor: "가업체", unit: "PK", ...x }));
// 가지 2~4 · 새우 10~30 · 소스 2~3 을 지난 열흘 시킨 매장. o = { day, hm, inp: {이름: 수량 | {o, r, qok}}, ago: 마지막으로 친 뒤 지난 시간, put }
const shop = (o = {}) => {
  const d = o.day || T, w = world({ now: at(d, o.hm || "14:20"), noPc: o.noPc, props: { ORDT: d } }), P = w.g.ctx.write_, typed = w.now - (o.ago ?? 10 * MIN), inp = {};
  C.days(C.addDay(d, -12), C.addDay(d, -1)).forEach((x, i) => P("input." + x, { 가지: { o: String(2 + (i % 3)) }, "새우_10개단위발주": { o: String(10 + 10 * (i % 3)) }, 소스: { o: String(2 + (i % 2)) }, "묶음_20pk단위": { o: "36" } }));
  P("master.order", { rows }); P("master.foh", { rows: [] }); P("ledgerMis.2026-10", { rows: rows.filter((r) => !/첫|장갑/.test(r.name)).map((r) => ({ code: r.code, usage: 5 })) });
  Object.entries(o.inp || { 가지: 3, "새우_10개단위발주": 20, 소스: 2 }).forEach(([n, v]) => { inp[n] = { s: "1", o: String(v.o ?? v), r: v.r ?? "", ...(v.qok != null ? { qok: v.qok } : {}), _at: { o: typed } }; }); P("input." + d, inp); if (o.put) o.put(P, w, d); w.g.ctx.bump_(); return w;
};
const go = (w, sec = 9) => { w.pc(sec); return w; }, au = (w) => w.peek("gwAuto") || {}, edit = (w, n, v, more) => { const k = "input." + C.kst(w.now).day; w.post({ action: "merge", key: k, patch: { [n]: { o: String(v), ...more, _at: { o: w.now, ...(more ? { qok: w.now } : {}) } } } }); };

{ // 보냄
  const w = go(shop()), p = w.mp(); eq("14:20에 지금까지 넣은 그대로", [p.status, p.n, p.auto, p.req && p.req.items, p.date], ["pending", 3, 1, { 900001: 3, 900002: 20, 900003: 2 }, T]);
  ok("번호 = 지금 (매장 PC가 그대로 받음)", p.id === p.at && Math.abs(p.id - w.now) < 10 * SEC && C.reqBad(p.req, T) === "" || !C.reqBad(p.req, T), p); eq("까닭 기록", [au(w).st, au(w).n, au(w).id], ["send", 3, p.id]);
  const c = w.claim(p.id, "p1"); ok("매장 PC가 맡음", c.won); w.tick(20 * SEC); w.end(p.id, "p1", { status: "done", saved: 3, total: 3, text: "✓" }); go(w, 5 * 60); eq("한 번만 보냄", [w.mp().id, w.mp().status], [p.id, "done"]);
  eq("장부에 자동으로 적힘", w.runs().filter((r) => r.k === "push").map((r) => [r.src, r.ok]), [["srv-auto", 1]]);
}
{ // 안 보내는 때
  const none = (n, o, sec) => { const w = go(shop(o), sec); ok(n, w.mp().id === undefined, [w.mp(), au(w)]); return w; };
  none("14:19에는 안 보냄", { hm: "14:18:30" }, 50); none("일요일", { day: "2026-11-22" }); none("14:27 뒤에는 새로 안 보냄", { hm: "14:27" }, 120); none("아침", { hm: "09:00" });
  none("끔", { put: (P) => P("gwAutoCfg", { off: 1 }) }); none("넣은 발주 없음", { inp: {} }, 300); none("매장 PC가 꺼져 있음(물음 없음)", { noPc: 1 }, 0);
  const a = shop({ noPc: 1 }); for (let i = 0; i < 10; i++) { a.st({ w: "cloud" }); a.st({ w: "app" }); a.tick(20 * SEC); } ok("PC 신호가 없으면 폰·클라우드가 물어도 안 보냄", a.mp().id === undefined);
  none("품목표를 못 읽음", { put: (P) => P("master.order", null) });
}
{ // 이상하면 멈추고 까닭
  const held = (n, inp, re, cnt = 1) => { const w = go(shop({ inp })); ok(n, w.mp().id === undefined && au(w).st === "hold" && au(w).hold.length === cnt && re.test(au(w).hold[0].why), au(w)); return w; };
  held("너무 많음", { 가지: 12, 소스: 2 }, /지난 최대 4보다 많음/); held("0이 하나 더", { 가지: 30 }, /많/); held("단위 안 맞음", { "새우_10개단위발주": 15 }, /10개 단위/); held("바뀐 묶음(36)에 안 맞음", { "묶음_20pk단위": 40 }, /36개 단위/);
  held("안 쓰는 품목", { 옛품목: 1, 가지: 3 }, /안 쓰는/); held("쓴 적 없는 식자재", { 첫품목: 1 }, /쓴 적 없는/); held("품목표에 없는 품목", { 모르는것: 1 }, /품목표에 없는/); held("못 읽는 수량", { 가지: -2 }, /./); held("훨씬 적음", { "새우_10개단위발주": 0, 소스: 2, 가지: { o: 90, r: 2 } }, /많/);
  held("둘 다 적음", { 가지: 12, 옛품목: 1 }, /./, 2);
  const g = go(shop({ inp: { 장갑: 2, 가지: 3 } })); eq("수불부에 없는 소모품 몇 개는 보냄", g.mp().status, "pending"); held("소모품도 많으면 멈춤", { 장갑: 9 }, /쓴 적 없는/);
  eq("[맞아요] 누른 수량은 보냄", go(shop({ inp: { 가지: { o: 12, qok: 12 } } })).mp().status, "pending"); held("맞아요 뒤에 수량을 바꿈", { 가지: { o: 14, qok: 12 } }, /많음/); eq("추천이 많으면 많아도 보냄", go(shop({ inp: { 가지: { o: 8, r: 8 } } })).mp().status, "pending");
}
{ // 멈춘 뒤 고치면 14:26까지는 다시 봄
  const w = go(shop({ inp: { 가지: 12 } }), 60); eq("(멈춤)", au(w).st, "hold"); const t0 = au(w).at; go(w, 60); eq("안 고치면 그대로(되풀이해 안 적음)", [au(w).at, w.mp().id], [t0, undefined]); edit(w, "가지", 3); go(w, 30); eq("고친 직후에는 기다림", w.mp().id, undefined); go(w, 60); eq("고치고 조용해지면 보냄", [w.mp().status, w.mp().req.items], ["pending", { 900001: 3 }]);
  const q = go(shop({ inp: { 가지: 12 } }), 30); edit(q, "가지", 12, { qok: 12 }); go(q, 90); eq("[맞아요]를 눌러도 보냄", q.mp().status, "pending");
}
{ // 입력하는 중
  const w = shop({ ago: 5 * SEC }); go(w, 20); eq("방금 친 것이 있으면 기다림", w.mp().id, undefined); go(w, 60); eq("45초 조용하면 보냄", w.mp().status, "pending");
  const v = shop(); for (let i = 0; i < 27; i++) { edit(v, "소스", 2 + (i % 2)); go(v, 15); } ok("14:26까지 계속 치면 안 보냄", v.mp().id === undefined && /입력/.test(au(v).why || ""), au(v));
}
{ // 사람이 먼저 보냄
  const sent = (items) => (P, w) => { const id = w.now - 10 * MIN; P("misPush", { date: T, id, at: id, status: "done", doneAt: id + 30 * SEC, saved: 3, total: 3, mode: "", req: { ...C.req(T, Object.keys(items).map((c) => ({ code: c, name: c, q: items[c] }))), id } }); };
  const w = shop({ put: sent({ 900001: 3, 900002: 20, 900003: 2 }) }), id = w.mp().id; go(w, 120); eq("이미 같은 것을 보냈으면 안 보냄", [w.mp().id, au(w).st], [id, "skip"]);
  const v = go(shop({ put: sent({ 900001: 3, 900002: 20 }) }), 30); eq("그 뒤 더 넣었으면 다시 보냄", [v.mp().status, v.mp().n], ["pending", 3]);
  const z = go(shop({ put: (P, w, d) => { sent({ 900001: 3, 900002: 20, 900003: 2, 900007: 36 })(P, w); P("misKnown", { date: d, at: w.now, q: { 900007: 36 }, p: { 900007: 36 } }); } }), 30); ok("MIS에서 0으로 지우게 되면 멈춤", z.mp().status === "done" && au(z).st === "hold" && /0으로/.test(au(z).hold[0].why), au(z));
  const r = shop(); r.press({ 900001: 3 }); const rid = r.mp().id; r.claim(rid, "p1"); go(r, 30); eq("보내는 중이면 안 끼어듦", [r.mp().id, r.mp().status], [rid, "running"]);
  const c = go(shop({ put: (P, w) => { const id = w.now - 2 * MIN; P("misPush", { date: T, id, at: id, status: "error", code: "cancel", text: "⏹ 전송 취소함", doneAt: id + MIN }); } }), 60); ok("사람이 취소했으면 안 보냄", c.mp().status === "error" && /취소/.test(au(c).why), au(c));
  const u = go(shop({ put: (P, w) => { const id = w.now - 5 * MIN; P("misPush", { date: T, id, at: id, status: "error", code: "unsure", unsure: 1, text: "끊김", doneAt: id + MIN }); } }), 60); ok("어디까지 들어갔는지 모르면 안 보냄", u.mp().status === "error" && /모름/.test(au(u).why), au(u));
  const F = shop(), rk = F.g.ctx.readKeys_; let once = 0, pid; F.g.ctx.readKeys_ = (ks) => { const x = rk(ks); if (!once++) { pid = F.now; F.g.ctx.write_("misPush", { date: T, id: pid, at: pid, status: "pending", n: 1 }); } return x; }; go(F, 30); eq("판단하는 사이 폰이 누르면 폰 것이 이김", F.mp().id, pid);
}
{ // 드는 시간: 그 시간이 아니면 시트를 안 엶
  const w = shop({ hm: "13:30" }); go(w, 60); const s = w.g.stats.sheet; go(w, 120); ok("13:30에는 이 일로 시트를 안 엶", w.g.stats.sheet - s <= 1, w.g.stats.sheet - s);
}
done("14:20 자동 전송");
