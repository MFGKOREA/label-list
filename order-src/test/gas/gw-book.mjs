// 서버: 끝남 갈고리 — 실행 장부(gwRuns) · 그날 보낸 것(gwPush.날짜) · 전송 일지 · 날짜별 기록(gwDays) · 배운 것(gwLearn) · 마감 뒤 최종 대조(fin)
//  본래 쓰기 뒤에 적고, 여기서 무엇이 틀어져도 본래 답은 그대로 (12/31 · UP-07 GA-17 · CONTRACT §1-6 §4)
import { world, ok, eq, done, T, Y, at, MIN, SEC, C, quiet } from "./_gw.mjs";
const items = { 900001: 3, 900002: 2, 900003: 1 }, DONE = { status: "done", text: "✓ 모두 저장", saved: 3, total: 3 };
const push = (w, o = {}) => { const id = w.now; o.old ? w.pressOld() : w.press(o.items || items); w.tick(3 * SEC); w.claim(id, "aa"); w.tick(15 * SEC); w.end(id, "aa", { ...DONE, ...o.end }, o.also, o.k); w.tick(2 * MIN); return id; };

// ---- 1. 실행 10번 = 장부 10줄 (잘된 것·멈춘 것·확장이 닫은 것·취소) ----
{
  const w = world(), ids = []; for (let i = 0; i < 6; i++) ids.push(push(w, { old: i % 2 }));
  ids.push(push(w, { end: { status: "error", text: "GW에 연결 안 됨 (매장 인터넷 확인)", saved: 0 } }));
  { const id = w.now; ids.push(id); w.pressOld(); const p = w.st().status.misPush; w.extFail(p, "GW에 연결 안 됨 (매장 인터넷 확인)"); w.tick(MIN); }
  { const id = w.now; ids.push(id); w.pressOld(); w.post({ action: "merge", key: "misPush", patch: { status: "error", doneAt: w.now, text: "⏹ 전송 취소함 · PC가 시작하기 전" } }); w.tick(MIN); }
  { const id = w.now; ids.push(id); w.pressOld(); w.claim(id, "bb"); w.tick(16 * MIN); w.st({ wait: "0" }); }
  const r = w.runs().filter((x) => x.k === "push"); eq("전송 10번 = 장부 10줄, 차례대로", r.map((x) => x.id), ids); eq("잘된 것 6 · 까닭이 붙은 것 4", [r.filter((x) => x.ok).length, r.filter((x) => !x.ok).map((x) => x.c)], [6, ["vpn", "vpn", "cancel", "unsure"]]); ok("걸린 시간이 남음", r[0] && r[0].t1 - r[0].t0 === 18 * SEC, r[0]);
  const d = w.day(); eq("그날 기록에도 10건 · 마지막에 넣은 목록과 이름", [d.list.length, d.items, Object.keys(d.names || {}).length], [10, items, 3]); ok("요청 안의 목록은 이력 줄마다 되풀이해 안 적음", !JSON.stringify(d.list).includes("900001"));
}
{ const w = world({ now: at(T, "09:00") }); for (let i = 0; i < 16; i++) push(w); eq("그날 기록은 많아야 12건", w.day().list.length, 12); eq("장부에는 모두", w.runs().length, 16); }

// ---- 2. 전송 끝 하나에 더해지는 시트 쓰기 ≤ 3 · 시트를 더 읽지 않음 ----
{
  const cost = (w, fn) => { w.wrote.length = 0; const s0 = w.g.stats.sheet; const r = fn(); return { r, k: w.wrote.slice(), io: w.g.stats.sheet - s0 }; }, also = (w) => [{ action: "merge", key: "input." + T, patch: { "품목": { o: "3", mis: 1 } } }, { action: "set", key: "misKnown", value: { date: T, at: w.now, q: items }, after: 1 }];
  const w = world(); push(w); w.tick(MIN); const id = w.now; w.press(items); w.claim(id, "aa"); w.tick(9 * SEC);
  const a = cost(w, () => w.end(id, "aa", { ...DONE, res: { dlg: ["최근 7일 확인하세요"] } }, also(w))), mine = a.k.filter((k) => /^gw/.test(k)), base = a.k.filter((k) => !/^gw/.test(k));
  eq("본래 쓰기 세 칸은 그대로, 차례도 그대로", base, ["input." + T, "misPush", "misKnown"]); ok("더해진 쓰기 3번 이하", mine.length <= 3 && mine.length === new Set(mine).size, a.k);
  w.tick(MIN); const id2 = w.now; w.press(items); w.claim(id2, "aa"); w.tick(9 * SEC); const b = cost(w, () => w.end(id2, "aa", { ...DONE, res: { dlg: ["최근 7일 확인하세요"] } }, also(w))); eq("두 번째부터는 장부와 그날 기록 두 칸", b.k.filter((k) => /^gw/.test(k)), ["gwRuns", "gwPush." + T]);
  ok("장부 때문에 시트를 여는 횟수 (쓰기마다 한 번씩만, 읽기는 거울에서)", b.io <= 8, b.io);
  { const z = world(), i = z.now; z.press(items); z.claim(i, "aa"); z.tick(9 * SEC); const e = { ...DONE, doneAt: z.now }; z.end(i, "aa", e); z.tick(3 * SEC); const g = cost(z, () => z.end(i, "aa", e)); eq("답을 못 받아 같은 결과를 다시 적으면 장부에는 안 더함", [g.r.ok, g.k.filter((k) => /^gw/.test(k)), z.runs().length], [true, [], 1]); }
  const s = world(); s.ask({ kind: "recv", from: Y, to: Y, also: { orders: { from: Y, to: Y, at: s.now } } }); s.run("s1"); s.tick(30 * SEC); s.part("recv", { days2: [Y], n: 5 }); s.tick(20 * SEC); s.part("orders", { days2: [Y], n: 9 }); const c = cost(s, () => s.fin());
  ok("수집 끝에 더해진 쓰기 3번 이하 · 도중 결과에는 0번", c.k.filter((k) => /^gw/.test(k)).length <= 3 && c.k[0] === "salesPush", c.k); const st = cost(s, () => s.post({ action: "merge", key: "salesPush", patch: { prog: "x" } })); eq("상태를 안 바꾸는 쓰기에는 아무것도 안 더함", st.k, ["salesPush"]);
}

// ---- 3. 장부를 못 적어도 본래 답은 글자까지 같음 ----
{
  const run = (broken) => {
    const w = world(), ws = w.g.ctx.writeSheet_; if (broken) w.g.ctx.writeSheet_ = (k, v) => { if (/^gw/.test(k)) throw new Error("일부러"); return ws(k, v); };
    const out = []; quiet(() => { const id = w.now; out.push(w.press(items)); w.tick(2 * SEC); out.push(w.claim(id, "aa")); w.tick(9 * SEC); out.push(w.end(id, "aa", { ...DONE, res: { dlg: ["처음 보는 안내"] } }, [{ action: "set", key: "misKnown", value: { date: T, at: w.now, q: items }, after: 1 }])); w.tick(SEC); out.push(w.ask({ kind: "recv", from: Y, to: Y })); w.tick(SEC); out.push(w.run("s1")); w.tick(SEC); out.push(w.part("recv", { days2: [Y], n: 3 })); out.push(w.fin()); out.push(w.st()); out.push(w.see("misKnown")); });
    return { out: JSON.stringify(out.map((r) => { if (r && r.ver) delete r.ver; return r; })), runs: w.runs().length };
  };
  const good = run(false), bad = run(true); ok("장부가 있을 때는 남음", good.runs === 2, good.runs); ok("장부 쓰기가 모두 실패해도 전송·수집·상태 답이 같음", good.out === bad.out && bad.runs === 0, { good: good.out.slice(0, 300), bad: bad.out.slice(0, 300) });
  const w = world(); w.g.ctx.writeSheet_("gwRuns", "x"); w.g.ss.sheets.kv.rows.forEach((r) => { if (r[0] === "gwRuns") r[2] = "{깨진"; }); Object.keys(w.g.cache).forEach((k) => { if (/gwRuns/.test(k)) delete w.g.cache[k]; }); push(w); eq("깨진 장부는 새로 시작해 이어 감", w.runs().length, 1);
}

// ---- 4. 전송 일지: 창이 끝을 못 내도 어디까지 넣었는지 앎 ----
{
  const w = world(), id = w.now; w.press(items); const p = w.st().status.misPush; w.claim(id, "aa"); w.tick(9 * SEC); w.prog(id, "aa", "첫 그룹 저장", { pend: { 900001: 3 } }); w.tick(3 * SEC); w.prog(id, "aa", "확인", { got: { 900001: 3 } }); w.tick(3 * SEC); w.prog(id, "aa", "둘째 그룹 저장", { pend: { 900002: 2 } });
  w.wrote.length = 0; w.prog(id, "aa", "그대로"); eq("일지는 시트에 안 씀", w.wrote, []); w.tick(50 * SEC); w.extFail(p, "자동 창이 닫힘");
  eq("멈춤에 확인된 수가 붙음", [w.mp().status, w.mp().saved, w.mp().total, w.mp().unsure], ["error", 1, 3, 1]); eq("확인한 것은 q, 넣으려던 것은 p 로 접어 넣음", [w.peek("misKnown").date, w.peek("misKnown").q, w.peek("misKnown").p], [T, { 900001: 3 }, { 900002: 2 }]);
  ok("그날 기록에도 넣다 만 목록", w.day().items && w.day().items["900002"] === 2 && w.day().list[0].unsure === 1, w.day());
}
{ // 모두 확인한 뒤에 창이 닫힌 것이면 '모름'이 아님
  const w = world(), id = w.now; w.press(items); const p = w.st().status.misPush; w.claim(id, "aa"); w.tick(9 * SEC); w.prog(id, "aa", "", { pend: items }); w.prog(id, "aa", "", { got: items }); w.tick(50 * SEC); w.extFail(p); eq("보낸 것을 모두 다시 읽어 확인했으면 '모름' 표시가 없음", [w.mp().status, w.mp().saved, w.mp().unsure], ["error", 3, undefined]);
  ok("다른 창의 일지는 안 섞임", (() => { const x = world(), i = x.now; x.press(items); x.claim(i, "aa"); x.prog(i, "zz", "", { got: items }); x.tick(MIN); const q = x.st().status.misPush; x.extFail(q); return x.mp().saved === undefined && x.mp().unsure === 1 && !x.peek("misKnown"); })());
}
{ // 옛 대조값에 합침 · 수가 아닌 것은 안 받음
  const w = world(), id = w.now; w.g.plant("misKnown", { date: T, at: 1, q: { 900009: 4 } }); w.press(items); w.claim(id, "aa"); w.prog(id, "aa", "", { got: { 900001: 3, 이상: "x", "a b": 1, 900002: null } }); w.tick(MIN); w.extFail(w.st().status.misPush); eq("안 연 그룹의 앞 대조값은 남음", w.peek("misKnown").q, { 900001: 3, 900009: 4 });
  w.tick(MIN); const b = w.now; w.press({ 900001: 5 }); w.claim(b, "bb"); w.tick(SEC); w.prog(b, "bb", "", { pend: { 900001: 5 } }); w.tick(MIN); w.press({ 900001: 6 }); eq("끝을 못 낸 채 새 전송이 와도 접어 넣음", w.peek("misKnown").p, { 900001: 5 });
}

// ---- 5. 날짜별 기록과 배운 것 (수집 스크립트가 실어 보냄) · 옛 스크립트는 장부만 ----
{
  const w = world(), go = (kind, p, st) => { w.ask({ kind, from: Y, to: Y }); w.tick(2 * SEC); w.run("s"); w.tick(40 * SEC); w.part(kind, p); w.fin(st || (p.status === "error" ? "error" : "done")); w.tick(20 * MIN); };
  go("menu", { days2: [Y], ng: [Y], n: 80, sv: "2.0.0" }); let d = w.peek("gwDays").days[Y].menu; ok("읽은 때 · 줄 수 · 확정 전 표시", d.at > 0 && d.n === 80 && d.ng === 1 && d.run > 0 && d.v === "2.0.0", d); const first = d.at;
  go("menu", { days2: [], hold: { [Y]: "줄 80 → 12" } }); d = w.peek("gwDays").days[Y].menu; ok("한 번 더 볼 것: 앞의 값은 그대로", d.at === first && d.n === 80 && /12/.test(d.hold), d);
  go("menu", { days2: [Y], n: 81, odd: { [Y]: ["평소보다 적음"] } }); d = w.peek("gwDays").days[Y].menu; ok("받아들이면 표시가 없어지고 '평소와 다름'이 붙음", !d.hold && !d.ng && d.n === 81 && d.odd[0] === "평소보다 적음", d);
  go("recv", { none: [Y], days2: [] }); ok("자료 없음 확인", w.peek("gwDays").days[Y].recv.none === 1); w.wrote.length = 0; go("orders", {}); ok("옛 스크립트(날짜를 안 실음)는 날짜 기록을 안 건드리고 장부만", !w.wrote.includes("gwDays") && w.runs().slice(-1)[0].k === "orders", w.wrote);
  go("sets", { status: "error", text: "Set판매현황 화면이 안 열림", days2: [] }); ok("실패도 장부에", w.runs().slice(-1)[0].ok === 0 && w.runs().slice(-1)[0].c);
  const pr = (cols) => ({ days2: [Y], learn: { rel: { v: 1, n: 9 }, prints: { recvreport: { h: C.hash(cols.join()), cols } } } }); go("recv", pr(["일자", "수량"])); w.wrote.length = 0; go("recv", pr(["일자", "수량"])); const L1 = w.peek("gwLearn"); eq("배운 비율과 화면 모양", [L1.rel, L1.prints.recvreport.n, (L1.diff || []).length], [{ v: 1, n: 9 }, 2, 0]);
  go("recv", pr(["일자", "입고수량"])); ok("화면이 바뀌면 적음", w.peek("gwLearn").diff.length === 1 && /recvreport/.test(w.peek("gwLearn").diff[0].t), w.peek("gwLearn").diff);
}
{ const w = world(), P = w.g.ctx.write_, days = {}; C.days("2026-09-01", Y).forEach((d) => { days[d] = { gross: { at: 1 } }; }); P("gwDays", { v: 1, days }); w.ask({ kind: "menu", from: Y, to: Y }); w.run("s"); w.tick(SEC); w.part("menu", { days2: [Y] }); w.fin(); eq("날짜 기록은 최근 45일", Object.keys(w.peek("gwDays").days).length, 45); }
{ // 확인창: 성공한 전송에서 본 것만 아는 창이 됨
  const w = world(); push(w, { end: { status: "error", saved: 0, text: "멈춤", res: { dlg: ["새 공지 1234번을 보시겠습니까?"] } } }); ok("실패한 전송의 창은 본 것으로만", w.peek("gwLearn").dlg.known.length === 0 && Object.keys(w.peek("gwLearn").dlg.seen).length === 1); push(w, { end: { res: { dlg: ["새 공지 5678번을 보시겠습니까?"] } } });
  const L = w.peek("gwLearn").dlg; ok("성공하면 아는 창(숫자는 # 으로)", L.known.length === 1 && /#번/.test(L.known[0]), L); w.wrote.length = 0; push(w, { end: { res: { dlg: ["새 공지 9번을 보시겠습니까?"] } } }); ok("이미 아는 창이면 안 적음", !w.wrote.includes("gwLearn"), w.wrote);
}

// ---- 6. 마감 뒤 최종 대조 ----
const R = (o) => ({ at: 0, rows: Object.keys(o).map((c) => ({ code: c, name: "품목" + c, qty: o[c] })) });
{
  const w = world({ now: at(T, "13:40") }); push(w); w.post({ action: "set", key: "misOrder." + T, value: R({ 900001: 3 }) }); ok("14:30 앞의 주문현황으로는 대조 안 함", !w.mp().fin); w.set(T, "14:36"); w.wrote.length = 0; const r = w.post({ action: "set", key: "misOrder." + T, value: R({ 900001: 3, 900002: 5, 900009: 1 }) });
  const f = w.mp().fin; ok("다른 것 · 빠진 것 · MIS에만 있는 것", r.ok && f && f.n === 3 && f.same === 1 && f.diff[0].app === 2 && f.diff[0].mis === 5 && f.miss[0].code === "900003" && f.extra[0].code === "900009", f); ok("그날 기록과 상태 답에도", w.day().fin && w.st().status.misPush.fin.n === 3 && w.st().status.misPush.status === "done"); eq("더해진 쓰기 두 번 (알릴 것은 다음 물음에서 적음)", w.wrote.filter((k) => k !== "gwLearn"), ["misOrder." + T, "gwPush." + T, "misPush"]);
  w.wrote.length = 0; w.tick(MIN); w.post({ action: "set", key: "misOrder." + T, value: R({ 900001: 3, 900002: 5, 900009: 1 }) }); eq("같은 결과면 다시 안 적음", w.wrote, ["misOrder." + T]); w.set(C.addDay(T, 1), "08:50"); w.post({ action: "set", key: "misOrder." + T, value: R({ 900001: 3, 900002: 2, 900003: 1 }) }); ok("다음 날 아침에 한 번 더 (사람이 고친 것까지)", w.day().fin.same === 3 && !w.day().fin.miss.length);
  w.post({ action: "set", key: "misOrder." + C.addDay(T, -3), value: R({ 1: 1 }) }); ok("더 앞 날짜는 안 함", !w.peek("gwPush." + C.addDay(T, -3)));
}
{ // 대체 코드로 들어간 것도 같은 품목 · 옛 폰(목록 없음)은 MIS에서 확인한 값과
  const w = world({ now: at(T, "13:40") }); w.g.plant("master.order", { rows: [{ name: "가", code: "900001", old: ["800001"] }, { name: "나", code: "900002", swap: { code: "700002" } }] }); push(w); w.set(T, "14:36"); w.post({ action: "set", key: "misOrder." + T, value: R({ 800001: 3, 700002: 2, 900003: 1 }) }); eq("대체 코드", [w.mp().fin.same, w.mp().fin.miss.length, w.mp().fin.extra.length], [3, 0, 0]);
  const o = world({ now: at(T, "13:40") }); push(o, { old: 1, also: [{ action: "set", key: "misKnown", value: { date: T, at: 1, q: { 900001: 3, 900002: 2 } }, after: 1 }] }); o.set(T, "14:36"); o.post({ action: "set", key: "misOrder." + T, value: R({ 900001: 3 }) }); eq("옛 폰의 전송도 대조됨", [o.mp().fin.n, o.mp().fin.miss.map((x) => x.code)], [2, ["900002"]]);
  const z = world({ now: at(T, "14:36") }); z.wrote.length = 0; z.post({ action: "set", key: "misOrder." + T, value: R({ 1: 1 }) }); eq("보낸 것이 없는 날은 아무것도 안 함", z.wrote, ["misOrder." + T]);
}

// ---- 7. 크기: 오래 써도 시트 한 줄 · 거울 한 칸 안 · 전체 읽기에는 최근 14일 ----
{
  const w = world({ now: at(T, "00:30") }), P = w.g.ctx.write_; let log = null; for (let i = 0; i < 400; i++) log = C.runAdd(log, { id: i, k: i % 9 ? "now" : "recv", src: "pc-hour", t0: at(T, "00:01") - (400 - i) * 3600e3, t1: at(T, "00:01") - (400 - i) * 3600e3 + 9e3, ok: i % 7 ? 1 : 0, s: "입고현황 조회 결과가 비어 있어요 가나다라마바사아자차카타파하 가나다라마바사".repeat(2), tm: { gw: 1, open: 2, mis: 3, start: 4, run: 5, end: 6, more: "가나다라마바사아자차카타파하".repeat(5) }, d: Y });
  P("gwRuns", log); push(w); const s = JSON.stringify(w.peek("gwRuns")), bytes = Buffer.byteLength(s); ok("장부 44,000자 · 90,000바이트 안 (시트 한 줄 · 거울에 담김)", s.length <= 44000 && bytes <= 90000, { len: s.length, bytes }); ok("드문 종류의 기억이 남음", w.runs().filter((r) => r.k === "recv").length >= 30 && w.runs().slice(-1)[0].k === "push", w.runs().length);
  C.days(C.addDay(T, -30), T).forEach((d) => P("gwPush." + d, { v: 1, list: [{ id: 1 }] })); w.g.ctx.bump_(); const all = Object.keys(w.g.get({ api: "1" }).data).filter((k) => /^gwPush/.test(k)).sort(); eq("전체 읽기에는 최근 14일 이력만", [all.length, all[0]], [15, "gwPush." + C.addDay(T, -14)]); ok("앞 것은 keys 로", !!w.see("gwPush." + C.addDay(T, -30)));
}
{ // 하루 앞 상태에서도 멀쩡: 빈 시트에서 첫 전송
  const w = world({ empty: 1, noPc: 1 }); push(w); eq("빈 시트에서 첫 전송도 장부에", [w.mp().status, w.runs().length, w.day().list.length], ["done", 1, 1]);
}
done("장부 · 일지 · 최종 대조");
