// 서버: 전송 상태(misPush) 지키기 — 맡은 창의 결과를 남이 덮지 못하고, 새 전송은 잃지 않음 (12/31 GW 에이전트 2.0 · CONTRACT §4, 감사 srv_checks 9~15)
import { world, ok, eq, done, T, Y, at, MIN, SEC, C, quiet } from "./_gw.mjs";
const items = { 900001: 3, 900002: 2, 900003: 1 }, DONE = { status: "done", text: "✓ 모두 저장", saved: 3, total: 3 };

// ---- 1. 넣는 중에 확장이 '멈춤'을 적어도 안 덮임 → 진짜 결과가 들어감 (감사 9·10) ----
for (const mode of ["off", "log"]) {
  const w = world({ props: { GW_LOCK: mode } }), p0 = w.now; w.pressOld(); w.tick(3 * SEC); const seen = w.st().status.misPush; w.claim(p0, "aa"); w.tick(20 * SEC); w.prog(p0, "aa", "2개 넣는 중"); w.tick(5 * SEC);
  let r = w.extFail(seen); ok(`[${mode}] 넣는 중인 전송을 확장의 '멈춤'이 못 덮음`, r.ok && r.kept && r.data.misPush.status === "running" && w.mp().status === "running", r);
  w.tick(10 * SEC); r = w.end(p0, "aa", DONE, [{ action: "set", key: "misKnown", value: { date: T, at: w.now, q: items }, after: 1 }]);
  ok(`[${mode}] 맡은 창의 진짜 결과가 들어감 (같이 쓸 것도)`, r.ok && !r.skipped && !r.kept && w.mp().status === "done" && w.mp().saved === 3 && w.peek("misKnown").q["900001"] === 3, r);
  r = w.extFail({ ...seen, status: "running" }); ok(`[${mode}] 끝난 뒤 늦은 '멈춤'도 안 받음`, r.kept && w.mp().status === "done", r);
}
{ // 상태 답을 통째로 되쓰면 by 가 맡은 이름일 수 있음 → 그래도 확장의 글로 봄
  const w = world(), id = w.now; w.pressOld(); w.claim(id, "aa"); w.tick(5 * SEC); w.prog(id, "aa", "넣는 중"); const p = w.st().status.misPush; ok("상태 답에 맡은 이름이 있음", p.by === "aa");
  ok("맡은 이름이 든 '멈춤'도 넣는 중이면 안 받음", w.extFail(p).kept && w.mp().status === "running");
}

// ---- 2. 창이 정말 끊겼으면: 확장의 '멈춤'을 적되 '어디까지 넣었는지 모름' 표시 · 늦게 온 진짜 결과는 받음 ----
{
  const w = world(), id = w.now; w.pressOld(); const p = w.st().status.misPush; w.claim(id, "aa"); w.tick(20 * SEC); w.prog(id, "aa", "1/3"); w.tick(50 * SEC);
  const r = w.extFail(p, "MIS에 연결 안 됨"); ok("소식이 45초 넘게 끊긴 뒤의 '멈춤'은 받음 (ext · unsure · 맡은 이름 남음)", !r.kept && w.mp().status === "error" && w.mp().ext === 1 && w.mp().unsure === 1 && w.mp().by === "aa" && w.mp().startAt > 0, w.mp());
  w.tick(20 * SEC); const r2 = w.end(id, "aa", DONE); ok("그 뒤에 온 진짜 결과가 바꿔 씀", !r2.kept && w.mp().status === "done" && !w.mp().ext && !w.mp().unsure, w.mp());
}
{ // 넣는 중이라 막아 둔 '멈춤'은 소식이 끊기면 다음 물음에서 적음 (확장은 창을 이미 닫았으므로 다시 안 적음)
  const w = world(), id = w.now; w.pressOld(); const p = w.st().status.misPush; w.claim(id, "aa"); w.tick(10 * SEC); w.prog(id, "aa", "1/3"); w.tick(5 * SEC); ok("(막아 둠)", w.extFail(p, "자동 창이 닫힘").kept);
  w.tick(20 * SEC); ok("아직 45초가 안 됨 → 그대로 넣는 중", w.st().status.misPush.status === "running"); w.tick(30 * SEC);
  const s = w.st().status.misPush; ok("소식이 끊기면 다음 물음에서 '멈춤'으로 끝남", s.status === "error" && s.ext === 1 && s.unsure === 1 && /창이 닫힘/.test(s.text), s);
}
{ // 맡기(claim) 답이 한 번 틀어지면 지금 스크립트(mis-agent)는 옛 길로 감: 통째로 맡고 · 단계 글을 합치고 · 결과를 조건(if) 없이 합침
  const w = world(), id = w.now; w.pressOld(); w.tick(SEC); const p = w.st().status.misPush; w.post({ action: "set", key: "misPush", value: { ...p, status: "running", startAt: w.now, by: "old1" } }); w.tick(2 * SEC); w.post({ action: "merge", key: "misPush", patch: { prog: "3줄 넣는 중", progAt: w.now } }); w.tick(9 * SEC); const r = w.post({ action: "merge", key: "misPush", patch: { status: "done", doneAt: w.now, text: "✓ 모두 저장됐어요", saved: 3, total: 3, adopt: 0, tm: {} } }); eq("옛 길로 맡은 창의 결과도 적힘", [r.kept, w.mp().status, w.mp().saved, w.mp().by, w.day().list.length], [undefined, "done", 3, "old1", 1]);
  w.tick(MIN); const i3 = w.now; w.pressOld(); w.tick(SEC); w.post({ action: "set", key: "misPush", value: { ...w.st().status.misPush, status: "running", startAt: w.now, by: "old2" } }); w.tick(5 * SEC); w.post({ action: "merge", key: "misPush", patch: { status: "cancel", cancelAt: w.now } }); w.tick(SEC); const early = w.post({ action: "merge", key: "misPush", patch: { status: "error", doneAt: w.now, text: "⏹ 전송 취소함 · PC가 시작하기 전" } }), st1 = w.mp().status, fin = w.post({ action: "merge", key: "misPush", patch: { status: "error", doneAt: w.now, text: "⏹ 전송 취소함 · 폰에서 멈춤\nMIS에 아무것도 안 넣었어요" } }); eq("옛 길 창의 '취소로 멈춤'은 바로 적힘 · 폰의 늦은 '시작하기 전'은 안 적힘", [early.kept, st1, fin.kept, w.mp().status, w.mp().id === i3], [true, "cancel", undefined, "error", true]);
  w.tick(MIN); const id2 = w.now; w.pressOld(); w.tick(SEC); w.claim(id2, "new1"); w.tick(SEC); const late = w.post({ action: "merge", key: "misPush", patch: { status: "done", doneAt: w.now, text: "✓", saved: 3, total: 3, adopt: 0 } }); eq("새 길로 맡은 전송에는 조건 없는 결과(앞 전송의 늦은 것)를 안 얹음", [late.kept, w.mp().status, w.mp().id, "oc" in w.mp()], [true, "running", id2, false]); void id; }
{ // 전송이 한 번도 없던 시트(새로 만들었거나 되돌린 뒤)에는 지킬 것이 없음 → 창이 적는 그대로
  const w = world(); w.g.post({ action: "set", key: "misPush", value: { date: T, id: w.now, at: w.now, status: "running", by: "z1", startAt: w.now } }); const a = w.mp().status; w.g.post({ action: "merge", key: "misPush", patch: { status: "done", doneAt: w.now, saved: 1, total: 1 }, if: { by: "z1" } }); eq("전송이 없던 시트에는 적는 그대로", [a, w.mp().status], ["running", "done"]); }
{ // PC 가 꺼져 아무도 끝을 안 적음
  const w = world(), id = w.now; w.pressOld(); w.claim(id, "aa"); w.tick(13 * MIN); ok("13분: 아직 넣는 중", w.st().status.misPush.status === "running"); w.tick(2 * MIN); const s = w.st({ wait: "0" }).status.misPush;
  ok("14분 넘게 소식이 없으면 서버가 끝냄 (넣은 데까지 모름)", s.status === "error" && s.unsure === 1 && s.code === "unsure", s);
}
{ // 아무도 안 받은 전송: 확장은 30분이 지나면 안 받음
  const w = world(), id = w.now; w.pressOld(); w.tick(29 * MIN); ok("29분: 아직 기다림", w.st().status.misPush.status === "pending"); w.tick(3 * MIN); const s = w.st().status.misPush;
  ok("30분 넘게 안 받으면 '안 넣었음'으로 끝냄", s.status === "error" && s.code === "pcoff" && !s.unsure && /아무것도 안 넣었어요/.test(s.text), s); w.tick(MIN); w.pressOld(); ok("다시 누르면 새 전송", w.mp().status === "pending" && w.mp().id !== id && !w.mp().code && !w.mp().text);
}

// ---- 3. 남이 결과를 지어내지 못함 · 한 창만 맡음 (감사 5·6·7·12·13) ----
{
  const w = world(), id = w.now; w.pressOld(); let r = w.post({ action: "merge", key: "misPush", patch: { ...DONE } }); ok("맡지 않은 전송은 끝낼 수 없음", r.kept && w.mp().status === "pending", r);
  r = w.claim(id, "aa"); ok("맡음", r.won); r = w.claim(id, "bb"); ok("둘째 창은 못 맡음", !r.won && r.data.misPush.by === "aa");
  r = w.post({ action: "merge", key: "misPush", patch: { ...DONE } }); ok("맡은 창이 아닌 '완료'는 안 받음", r.kept && w.mp().status === "running"); r = w.post({ action: "merge", key: "misPush", patch: { status: "running", by: "bb" } }); ok("맡은 이름을 바꿔치기 못 함", r.kept && w.mp().by === "aa");
  r = w.post({ action: "merge", key: "misPush", patch: { status: "pending", by: null, startAt: null } }); ok("넣는 중인 전송을 남이 '기다림'으로 못 되돌림", r.kept);
  r = w.post({ action: "merge", key: "misPush", patch: { status: "pending", by: null, startAt: null }, if: { id, by: "aa" } }); ok("맡은 창이 '이미 입력 중'이라 돌려놓는 것은 됨", !r.kept && w.mp().status === "pending" && !w.mp().by);
  w.claim(id, "aa"); w.tick(20 * SEC); w.end(id, "aa", DONE); r = w.pressOld({ id, at: id }); ok("끝난 전송을 다시 '기다림'으로 못 되돌림 (폰의 다시 보내기)", r.kept && w.mp().status === "done"); r = w.post({ action: "set", key: "misPush", value: null }); ok("비우기는 안 됨", r.kept && w.mp().status === "done");
  r = w.post({ action: "append", key: "misPush", item: 1 }); ok("덧붙이기로 상태 칸을 못 바꿈", r.ok === false && w.mp().status === "done", r);
}

// ---- 4. 새 전송: 앞선 시각 도장 · 늦은 폰 시계 · 밀렸다 늦게 온 옛 전송 (감사 11 · GA-27) ----
{ // 앞 전송을 시계가 10분 앞선 폰이 보냄 → 칸마다의 도장(_at)이 앞서 있어도 다음 전송이 통째로 들어감
  const w = world(), a = w.now + 10 * MIN, st = (v) => ({ ...v, _at: Object.fromEntries(Object.keys(v).map((k) => [k, a])) }); w.post({ action: "merge", key: "misPush", patch: st({ date: T, id: w.now, at: w.now, status: "pending", n: 9 }) }); w.claim(w.now, "aa"); w.tick(20 * SEC); w.end(w.mp().id, "aa", DONE);
  w.tick(30 * SEC); const id = w.now, r = w.post({ action: "merge", key: "misPush", patch: { date: T, id, at: id, status: "pending", n: 2, by: null, text: null, doneAt: null, _at: { date: id, id, at: id, status: id, n: id, by: id, text: id, doneAt: id } } });
  ok("앞선 도장이 있어도 새 전송이 통째로 들어감", !r.kept && w.mp().id === id && w.mp().status === "pending" && w.mp().n === 2 && !w.mp().text && !w.mp().by, w.mp()); ok("도장은 저장하지 않음", !("_at" in w.mp()));
}
for (const neu of [0, 1]) { // 시계가 10분 늦은 폰: 번호가 더 작아도 방금 누른 것이면 받음
  const w = world(), nm = neu ? "새 폰" : "옛 폰"; w.press(items); w.claim(w.mp().id, "aa"); w.tick(20 * SEC); w.end(w.mp().id, "aa", DONE); w.tick(MIN); const slow = w.now - 10 * MIN, m = { id: slow, at: slow, sent: slow + 2 * SEC };
  const r = neu ? w.press({ 900001: 5 }, m) : w.pressOld(m); ok(`${nm}: 시계가 10분 늦어도 전송이 살아 있음`, !r.kept && w.mp().id === slow && w.mp().status === "pending" && !w.mp().saved, r);
  w.claim(slow, "bb"); w.tick(20 * SEC); w.end(slow, "bb", DONE); const r2 = neu ? w.press({ 900001: 5 }, m) : w.pressOld(m); ok(`${nm}: 이미 끝난 번호는 다시 안 받음`, r2.kept && w.mp().status === "done");
  w.tick(MIN); w.press({ 900003: 2 }); const last = w.mp().id, r3 = neu ? w.press({ 900001: 5 }, m) : w.pressOld(m); ok(`${nm}: 다른 전송이 들어온 뒤에도 끝난 번호는 다시 안 들어감`, r3.kept && w.mp().id === last, r3);
}
{ // 신호가 끊겼다 6분 뒤에 도착한 옛 전송(sent - at 이 큼)은 새 전송을 덮지 않음
  const w = world(); const old = w.now; w.tick(6 * MIN); w.press(items); const id = w.mp().id, r = w.press({ 900001: 99 }, { id: old, at: old, sent: w.now }); ok("밀렸다 늦게 온 전송은 더 새 전송을 안 덮음", r.kept && w.mp().id === id && w.mp().req.items["900001"] === 3, r);
  w.claim(id, "aa"); w.tick(5 * SEC); w.prog(id, "aa", "넣는 중"); const slow = w.now - 10 * MIN, r2 = w.press({ 900001: 5 }, { id: slow, at: slow, sent: slow }); ok("넣는 중에는 번호가 작은 전송을 안 받음", r2.kept && w.mp().id === id);
}
{ // 옛 폰(바뀐 칸만)이 새 폰 뒤에 보냄: 앞 목록·대조 표시·결과가 묻어 오지 않음
  const w = world(); w.press(items, { mode: "check", prev: { id: 1, status: "done" } }); const id = w.mp().id; w.claim(id, "aa"); w.tick(9 * SEC); w.end(id, "aa", { status: "done", text: "같음", chk: { n: 3 }, res: { miss: [] }, code: "x", sv: "9" }); w.tick(MIN); w.pressOld({ n: 4 }); const p = w.mp();
  ok("옛 폰의 새 전송에 앞 전송의 목록·대조·결과가 없음", p.status === "pending" && p.n === 4 && !p.req && !p.mode && !p.prev && !p.chk && !p.res && !p.code && !p.sv, p);
}
{ const w = world(), r = w.pressOld({ date: Y }); ok("첫 전송은 날짜가 어제여도 받음(확장이 안 넣음)", !r.kept); w.tick(MIN); const id = w.now; w.pressOld(); w.tick(SEC); const r2 = w.pressOld({ date: Y, id: w.now, at: w.now }); ok("오늘 전송이 있으면 어제 날짜 전송은 안 받음", r2.kept && w.mp().id === id); }

// ---- 5. 취소 (감사 15 앞뒤) ----
{
  const w = world(), id = w.now; w.pressOld(); w.tick(5 * SEC); w.post({ action: "merge", key: "misPush", patch: { status: "error", doneAt: w.now, text: "⏹ 전송 취소함 · PC가 시작하기 전\nMIS에 아무것도 안 넣었어요" } }); ok("시작 전 취소는 바로 끝", w.mp().status === "error"); ok("취소한 전송은 못 맡음", !w.claim(id, "aa").won);
}
{ // 폰은 '시작 전'으로 알고 끝냈는데 그새 PC가 맡음 → 취소로 바꿔 창이 멈추게 함
  const w = world(), id = w.now; w.pressOld(); w.tick(3 * SEC); w.claim(id, "aa"); w.tick(SEC); const r = w.post({ action: "merge", key: "misPush", patch: { status: "error", doneAt: w.now, text: "⏹ 전송 취소함 · PC가 시작하기 전\nMIS에 아무것도 안 넣었어요" } });
  ok("그새 맡은 전송의 취소는 '취소하는 중'으로", !r.kept && w.mp().status === "cancel" && w.mp().by === "aa", w.mp()); w.tick(6 * SEC); w.end(id, "aa", { status: "error", text: "⏹ 전송 취소함 · 1개 저장", saved: 1, total: 3 }); ok("맡은 창이 어디까지 넣었는지 적음", w.mp().status === "error" && w.mp().saved === 1);
}
{
  const w = world(), id = w.now; w.pressOld(); w.claim(id, "aa"); w.tick(10 * SEC); w.cancel(); ok("넣는 중 취소", w.mp().status === "cancel"); const r = w.extFail(w.st().status.misPush); ok("취소하는 중에 온 '멈춤'은 소식이 있는 동안 안 받음", r.kept); w.tick(60 * SEC);
  const s = w.st().status.misPush; ok("취소하는 창이 끊기면 서버가 끝냄", s.status === "error" && /취소함/.test(s.text) && s.unsure === 1, s); w.tick(5 * SEC); w.end(id, "aa", { status: "error", text: "⏹ 전송 취소함 · 2개 저장", saved: 2, total: 3 }); ok("늦게 온 맡은 창의 결과로 바뀜", w.mp().saved === 2 && !w.mp().ext, w.mp());
}
{ const w = world(), id = w.now; w.pressOld(); w.post({ action: "merge", key: "misPush", patch: { status: "cancel", cancelAt: w.now } }); const r = w.post({ action: "merge", key: "misPush", patch: { status: "error", doneAt: w.now, text: "⏹ 전송 취소함" }, if: { id, status: "cancel" } }); ok("아무도 안 맡은 취소는 매장 PC가 끝냄", !r.kept && w.mp().status === "error" && !w.mp().unsure, r); }

// ---- 6. 끝을 못 낸 전송을 새 전송이 바꿈: 앞 것도 기록에 남고, 늦은 결과가 새 전송에 안 얹힘 ----
{
  const w = world(), a = w.now; w.press(items); w.claim(a, "aa"); w.tick(3 * MIN); const b = w.now; w.press({ 900001: 4 }); ok("새 전송이 들어감", w.mp().id === b && w.mp().status === "pending" && !w.mp().by); const e = w.day().list.filter((x) => x.id === a)[0]; ok("앞 전송이 '새 전송으로 바뀜'으로 남음", e && e.st === "error" && e.code === "newreq" && e.unsure === 1, w.day());
  const r = w.end(a, "aa", DONE); ok("앞 전송의 늦은 결과는 조건이 안 맞아 안 씀", r.skipped && w.mp().status === "pending"); const r2 = w.post({ action: "set", key: "misPush", value: { date: T, id: a, status: "done", by: "aa", saved: 3 } }); ok("통째로 써도 안 씀", r2.kept && w.mp().id === b);
}

// ---- 7. 옛 판·새 판 섞임: 폰 × 확장 × 스크립트 어느 조합에서도 누르고 → 맡고 → 결과가 남음 ----
{
  const rows = []; for (const phone of ["옛 폰", "새 폰"]) for (const ext of ["확장 1.19.2", "확장 2.0"]) for (const ag of ["옛 mis-agent(v7)", "새 mis-agent", "더 옛 탭(맡기 없음)"]) for (const lock of ["off", "log"]) {
    const w = world({ props: { GW_LOCK: lock } }), id = w.now, q = ext === "확장 2.0" ? { w: "pc" } : {}; phone === "옛 폰" ? w.pressOld() : w.press(items); w.tick(2 * SEC); const seen = w.st(q).status.misPush; let r;
    if (seen.status !== "pending") { rows.push([phone, ext, ag, lock, "안 보임"]); continue; }
    if (/맡기 없음/.test(ag)) r = w.post({ action: "set", key: "misPush", value: { ...seen, status: "running", by: "cc", startAt: w.now } }); else r = w.claim(id, "cc"); const got = w.mp().status === "running" && w.mp().by === "cc";
    w.tick(8 * SEC); w.prog(id, "cc", "넣는 중", /새/.test(ag) ? { pend: { 900001: 3 } } : {}); w.tick(8 * SEC); if (/새/.test(ag)) w.prog(id, "cc", "확인", { got: { 900001: 3 } });
    const cancelOk = w.st(q).status.misPush.prog != null; if (/맡기 없음/.test(ag)) w.post({ action: "set", key: "misPush", value: { ...w.mp(), ...DONE, doneAt: w.now } }); else w.end(id, "cc", { ...DONE, ...(/새/.test(ag) ? { code: "", sv: "20", res: { miss: [] } } : {}) });
    if (!(got && cancelOk && w.mp().status === "done" && w.mp().saved === 3 && w.runs().filter((x) => x.k === "push" && x.ok).length === 1)) rows.push([phone, ext, ag, lock, w.mp().status, got, cancelOk, w.runs()]);
  }
  eq("조합 24가지 모두 저장 완료와 장부 한 줄", rows, []);
}

// ---- 8. 동시에 온 것 섞기: 1,000번 ----
//  지켜야 할 것: 받아들인 새 전송은 안 사라짐 · 끝난 전송은 안 되살아남 · 맡은 창은 하나 · 맡은 창의 결과는 남이 못 바꿈 · 전송마다 장부 한 줄
{
  let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff), pick = (a) => a[Math.floor(rnd() * a.length)], w = world({ now: at(T, "09:00") }), won = {}, result = {}, taken = {}, bad = []; let seen = {}, acts = 0;
  const say = (why) => { if (bad.length < 5) bad.push({ acts, why, mp: w.mp() }); };
  quiet(() => { for (; acts < 1000; acts++) {
    w.tick(Math.round(rnd() * 9000) + 1); if (w.now > at(T, "23:00")) w.set(T, "09:00"); const p = w.mp(), x = rnd(), before = JSON.stringify(p);
    if (x < 0.1) { const id = w.now, r = rnd() < 0.5 ? w.pressOld() : w.press(items); if (!r.kept) { taken[id] = 1; if (w.mp().id !== id || w.mp().status !== "pending") say("받은 전송이 안 보임"); } else say("새 전송을 안 받음"); }
    else if (x < 0.3) { const by = pick(["aa", "bb", "cc"]), r = w.claim(p.id, by); if (r.won) { if (won[p.id] && won[p.id] !== by && p.status !== "pending") say("두 창이 맡음"); won[p.id] = by; } }
    else if (x < 0.45) w.prog(p.id, won[p.id] || "aa", "넣는 중");
    else if (x < 0.6 && p.id && won[p.id]) { const r = w.end(p.id, won[p.id], { ...DONE, text: "결과" + p.id }); if (!r.kept && !r.skipped) result[p.id] = 1; else if (p.status === "running") say("맡은 창의 결과를 안 받음"); }
    else if (x < 0.7) { if (seen.id) w.extFail(seen); }
    else if (x < 0.76) w.cancel(); else if (x < 0.82) w.post({ action: "merge", key: "misPush", patch: { ...DONE, text: "지어낸 결과" } }); else if (x < 0.86) w.pressOld({ id: p.id, at: p.id }); else if (x < 0.9 && p.id) w.post({ action: "set", key: "misPush", value: { ...seen, status: "running", by: "zz" } });
    else seen = w.st().status.misPush;
    const q = w.mp(); if (p.id && q.id < p.id) say("앞 전송으로 되돌아감"); if (p.id === q.id && result[q.id] && q.text !== "결과" + q.id) say("맡은 창의 결과가 바뀜"); if (p.id === q.id && p.status === "done" && q.status !== "done") say("끝난 전송이 되살아남"); if (/지어낸/.test(q.text || "")) say("지어낸 결과가 들어감"); if (q.status === "running" && won[q.id] !== q.by) say("맡지 않은 이름"); void before;
  } });
  eq("1,000번 섞어도 어긋남 0", bad, []); const ids = w.runs().filter((r) => r.k === "push").map((r) => r.id); ok("전송마다 장부 한 줄 (겹침 0)", new Set(ids).size === ids.length && ids.length > 30, { n: ids.length, uniq: new Set(ids).size });
}
done("전송 상태 지키기");
