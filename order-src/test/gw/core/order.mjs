// 발주 전송 규칙: 보낸 그대로(지문) · 넣기 전 확인 · 상태 지키기 · 확인창 · 최종 대조 · 결과 글
import { G, ok, eq, done, at } from "./_gwc.mjs";
const D = "2026-11-20", L = [{ code: "100", name: "가", q: 3 }, { code: "200", name: "나", q: "12" }, { code: "300", name: "다", q: 0 }, { code: "", name: "라", q: 2 }, { code: "500", name: "마", q: "" }];
// ---------- 보낸 그대로 ----------
const r = G.req(D, L, ["500", "100"]);
eq("보낸 목록", [r.items, r.n, r.sum, r.zero, r.nocode], [{ 100: 3, 200: 12 }, 2, 15, ["500"], ["라"]]); /* 수량이 있는 코드(100)는 '지움'에 안 들어감 */
eq("그대로면 괜찮음", G.reqBad(r, D), "");
const cl = (x) => JSON.parse(JSON.stringify(x));
{ const b = cl(r); b.items["100"] = 30; ok("수량이 바뀌면 앎", /깨짐/.test(G.reqBad(b, D))); }
{ const b = cl(r); delete b.items["200"]; ok("줄이 빠지면 앎", /깨짐/.test(G.reqBad(b, D))); }
{ const b = cl(r); b.zero = ["500", "200"]; ok("지움 목록이 바뀌면 앎", /깨짐/.test(G.reqBad(b, D))); }
{ const b = cl(r); b.items["100"] = 4; b.items["200"] = 11; ok("합계가 같아도 지문으로 앎", /깨짐/.test(G.reqBad(b, D))); }
ok("다른 날 발주", /11\/20\(금\) 발주라 오늘\(11\/21\(토\)\)/.test(G.reqBad(r, "2026-11-21")), G.reqBad(r, "2026-11-21")); ok("목록 없음", G.reqBad(null, D) && G.reqBad({ v: 1 }, D) && G.reqBad({ ...r, v: 2 }, D));
eq("줄 차례가 달라도 같은 지문", G.req(D, L.slice().reverse(), ["500"]).h, r.h);
eq("같은 코드 두 줄은 더함", G.req(D, [{ code: "1", q: 2 }, { code: "1", q: 3 }]).items, { 1: 5 });
// ---------- 넣기 전 확인 ----------
const days = {}; for (let i = 1; i <= 10; i++) days[`2026-11-${String(i).padStart(2, "0")}`] = [{ code: "100", qty: i % 2 ? 3 : 4 }, { code: "200", qty: 10 }, ...(i < 3 ? [{ code: "900", qty: 2 }] : [])];
const rg = G.ranges(days, "2026-11-11"); eq("평소 수량", [rg["100"], rg["200"], rg["900"]], [[4, 3.5, 10], [10, 10, 10], [2, 2, 2]]); eq("그날 앞만 씀", G.ranges(days, "2026-11-03")["100"][2], 2);
const K = (lines) => { const x = G.check(lines, { ranges: rg }); return [x.stop.map((s) => s.k), x.warn.map((w) => w.k)]; };
eq("보통 수량은 조용", K([{ code: "100", q: 4 }, { code: "200", q: 12 }]), [[], []]);
eq("넣으면 안 되는 값", K([{ code: "1", q: -3 }, { code: "2", q: 2.5 }, { code: "3", q: 1000 }, { code: "4", q: "abc" }, { code: "5", q: null }]), [["neg", "dec", "top", "nan", "nan"], []]);
eq("같은 코드 두 번", K([{ code: "100", q: 3 }, { code: "100", q: 3 }]), [["dup"], []]);
eq("10배 오타 · 두 번 누름 · 너무 많음", K([{ code: "200", q: 100 }, { code: "100", q: 44 }, { code: "900", q: 60 }, { code: "777", q: 51 }, { code: "777x", q: 50 }]), [[], ["typo", "typo", "big", "big"]]);
eq("최댓값 두 배까지는 조용", K([{ code: "100", q: 8 }]), [[], []]); eq("코드 없는 품목은 알림", K([{ code: "", name: "라", q: 2 }, { code: "", name: "마", q: 0 }]), [[], ["nocode"]]);
eq("0은 셈에서 뺌", [G.check([{ code: "1", q: 0 }, { code: "2", q: 5 }], {}).n, G.check([{ code: "1", q: 0 }, { code: "2", q: 5 }], {}).sum], [1, 5]);
// ---------- 상태 지키기 ----------
const now = at(D, "13:50"), P = { date: D, id: 1000, at: now - 20e3, status: "pending", n: 5 }, run = { ...P, status: "running", by: "aaa", startAt: now - 15e3 };
const g = (c, n, x) => { const z = G.guardPush(c, n, { now, ...x }); return z.act + (z.value ? "+" : ""); };
eq("처음 전송", g(undefined, P), "write"); eq("처음부터 완료라고 쓰기", g(undefined, { ...P, status: "done" }), "keep"); eq("새 전송", g({ ...P, status: "done" }, { ...P, id: 2000 }), "write");
eq("새 번호인데 완료·넣는 중", [g(run, { ...P, id: 2000, status: "done" }), g(run, { ...P, id: 2000, status: "running", by: "zzz" })], ["keep", "keep"]);
eq("더 옛 번호", g(run, { ...P, id: 900 }), "keep"); eq("다른 날 발주", g({ ...P, status: "done" }, { ...P, id: 2000, date: "2026-11-19" }), "keep");
eq("맡기", [g(P, run), g(P, { ...run, by: "" }), g(run, { ...run, by: "bbb" })], ["write", "keep", "keep"]);
eq("맡지 않고 완료", g(P, { ...P, status: "done" }), "keep"); eq("맡기 전 오류·취소", [g(P, { ...P, status: "error", text: "GW 로그인이 안 됨" }), g(P, { ...P, status: "cancel" })], ["write", "write"]);
eq("맡은 창의 완료", g(run, { ...run, status: "done" }, { mine: 1 }), "write"); eq("남이 완료라고 쓰기", g(run, { ...run, status: "done" }), "keep");
eq("이미 넣는 중인데 다시 기다림으로", g(run, P), "keep"); eq("폰 취소", g(run, { ...run, status: "cancel" }), "write"); eq("취소 뒤 맡은 창의 마무리", g({ ...run, status: "cancel" }, { ...run, status: "error", text: "⏹ 전송 취소함" }, { mine: 1 }), "write");
eq("소식이 있는데 확장이 오류로 덮기", g(run, { ...P, status: "error", text: "4분 안에 못 끝냄" }, { alive: now - 10e3 }), "keep"); /* 넣는 중인 일을 멈춤으로 덮던 것(W05) */
{ const z = G.guardPush(run, { ...P, status: "error", text: "창이 닫힘" }, { now, alive: now - 60e3 }); eq("소식이 끊겼으면 적되 '확인 못 함' 표시", [z.act, z.value.ext, z.value.unsure, z.value.by], ["write", 1, 1, "aaa"]);
  eq("그 뒤 진짜 결과가 오면 바꿈", (() => { const y = G.guardPush(z.value, { ...run, status: "done", saved: 5 }, { now, mine: 1 }); return [y.act, y.value.status, "unsure" in y.value]; })(), ["write", "done", false]);
  eq("진짜 결과가 남의 것이면 안 바꿈", g(z.value, { ...run, status: "done" }), "keep"); }
eq("끝난 전송은 안 바뀜", [g({ ...run, status: "done" }, { ...run, status: "error" }), g({ ...run, status: "done" }, P), g({ ...run, status: "error" }, { ...run, status: "done" }, { mine: 1 })], ["keep", "keep", "keep"]);
eq("이상한 값", [g(run, null), g(run, "x"), g(run, [])], ["keep", "keep", "keep"]);
// ---------- 확인창 ----------
const dk = (t, k) => G.dlg(t, k).k;
eq("아는 확인창", [dk("저장 하시겠습니까?"), dk("정상적으로 처리되었습니다."), dk("저장되었습니다"), dk("변경된 내용이 없습니다")], ["ok", "ok", "ok", "ok"]);
eq("안 되는 확인창", [dk("주문 마감 시간이 지났습니다"), dk("권한이 없습니다. 계속?"), dk("저장 중 오류가 발생했습니다"), dk("세션이 만료되었습니다")], ["bad", "bad", "bad", "bad"]);
eq("처음 보는 것 → 배운 뒤", [dk("거래처 3곳에 전달할까요?"), dk("거래처 12곳에 전달할까요?", [G.dlg("거래처 3곳에 전달할까요?").key])], ["new", "ok"]);
// ---------- 최종 대조 ----------
const mis = [{ code: "1", name: "가", qty: 3 }, { code: "2", name: "나", qty: 5 }, { code: "9", name: "사람이 넣음", qty: 1 }, { code: "44", name: "대체품", qty: 2 }];
const m = G.match({ 1: 3, 2: 4, 3: 7, 4: 2 }, mis, { names: { 3: "다", 4: "라" }, alt: { 4: ["44"] } });
eq("최종 대조", [m.n, m.same, m.diff.map((x) => [x.name, x.app, x.mis]), m.miss.map((x) => x.name), m.extra.map((x) => x.name)], [4, 2, [["나", 4, 5]], ["다"], ["사람이 넣음"]]); ok("같은 비율", m.pct === 0.5);
ok("대조 글", /다른 품목 2개 · MIS에 없음: 다 7 · 수량 다름: 나 앱 4\/MIS 5/.test(G.matchSay(m)), G.matchSay(m)); ok("모두 같을 때", /모두 같아요 · MIS에만 있는 1개/.test(G.matchSay(G.match({ 1: 3 }, mis.filter((x) => x.code === "1" || x.code === "9")))));
// ---------- 결과 글 ----------
const dn = { ...run, status: "done", doneAt: now + 20e3, saved: 5, total: 5, res: { adopt: ["양파 5 → 6"], zero: ["감자"], dlg: ["최근 7일 확인"], keep: [] } }, s1 = G.pushSay(dn, { now });
ok("완료 글", /^13:50 MIS 저장 완료 · 5개 중 5개/.test(s1.head) && s1.lines.length === 3 && s1.do === "", s1); ok("맞춘 것·0으로 만든 것·안내", /맞춤 1개: 양파/.test(s1.lines[0]) && /0으로 1개: 감자/.test(s1.lines[1]) && /MIS 안내/.test(s1.lines[2]), s1.lines);
const s2 = G.pushSay({ ...run, status: "error", doneAt: now, text: "GW에 연결 안 됨 (매장 인터넷 확인)", saved: 2, total: 5 }, { now }); ok("오류 글", /GW·MIS에 연결이 안 됨 · 5개 중 2개 저장/.test(s2.head) && /VPN/.test(s2.do) && s2.code === "vpn", s2);
ok("취소 글", G.pushSay({ ...run, status: "error", text: "⏹ 전송 취소함", doneAt: now }).head === "전송을 취소했어요"); ok("기다림 글", /기다려요 \(20초째\)/.test(G.pushSay(P, { now }).head), G.pushSay(P, { now }).head);
ok("확인 못 함 글", /확인하지 못했어요/.test(G.pushSay({ ...run, status: "error", unsure: 1, text: "창이 닫힘", doneAt: now }).lines[0]));
// ---------- 칸 하나 정하기 ----------
{ // 예전 규칙(11/28)과 같은지: 빈 칸을 '0으로 지움'으로 보던 때의 답과 모든 경우를 견줌
  const old = (mis, app, k, u) => { const moved = u ? false : k === undefined ? mis > 0 : mis !== k; return moved && mis !== app ? ["follow", mis] : app !== mis ? ["set", app] : ["same", mis]; }, N = [0, 1, 2, 5]; let n1 = 0, same1 = 0, badN = 0;
  for (const m2 of N) for (const a2 of N) for (const k2 of [undefined, ...N]) for (const u2 of [undefined, 1]) { n1++; const c = G.cell({ app: 1, q: a2 > 0 ? a2 : null, z: a2 > 0 ? 0 : 1, m: m2, k: k2, u: u2 }), o = old(m2, a2, k2, u2); if (c.act === o[0] && c.q === o[1]) same1++; else badN++; }
  eq("예전 규칙과 같음 (160가지)", [n1, same1, badN], [160, 160, 0]);
  let bad2 = 0, bad3 = 0, bad4 = 0; for (const m2 of N) for (const q2 of [null, 1, 2, 5]) for (const z2 of [0, 1]) for (const k2 of [undefined, ...N]) for (const p2 of [undefined, ...N]) {
    const c = G.cell({ app: 1, q: q2, z: z2, m: m2, k: k2, p: p2 }), want = q2 > 0 ? q2 : z2 ? 0 : null, human = p2 !== undefined ? m2 !== p2 && m2 !== (k2 || 0) : k2 !== undefined ? m2 !== k2 : m2 > 0;
    if (c.act === "set" && (human || c.q !== want)) bad2++; if (want === null && m2 > 0 && c.act === "set") bad3++; if (human && want !== null && want !== m2 && c.act !== "follow") bad4++; }
  eq("사람이 고친 값은 안 덮음 · 지운다는 말이 없으면 0으로 안 만듦 · 사람이 고쳤으면 따라감", [bad2, bad3, bad4], [0, 0, 0]);
  eq("앱 품목이 아니면 그대로", [G.cell({ app: 0, q: 3, m: 7 }), G.cell({ app: 0, m: 0 })], [{ act: "keep", q: 7 }, { act: "same", q: 0 }]);
  eq("지운다는 말이 없는 빈 칸", G.cell({ app: 1, q: null, z: 0, m: 5, k: 5 }), { act: "left", q: 5 }); eq("처음 보는 MIS 값은 따라감", G.cell({ app: 1, q: null, z: 0, m: 5 }), { act: "follow", q: 5 }); }
{ // 끊긴 뒤 다시 보내기: 첫 그룹만 넣고 끊김 → 앱에서 고침 → 다시 보냄 (앱에서 고친 수량이 버려지던 것 N2)
  const k0 = G.knownNext(null, D, {}, { A: 3 }, 1), k1 = G.knownNext({ date: D, q: { B: 2 }, u: { C: 1 } }, D, { A: 3 }, {}, 2);
  eq("넣으려던 값이 남음", k0, { date: D, at: 1, q: {}, p: { A: 3 } }); eq("오늘 대조값에 합침(안 연 그룹도 기억)", k1, { date: D, at: 2, q: { B: 2, A: 3 }, u: { C: 1 } });
  eq("확인되면 '넣으려던 값'을 지움", G.knownNext(k0, D, { A: 3 }, {}, 3), { date: D, at: 3, q: { A: 3 } }); eq("날이 바뀌면 새로", G.knownNext({ date: "2026-01-01", q: { Z: 9 }, p: { Y: 1 } }, D, { A: 1 }, {}, 4), { date: D, at: 4, q: { A: 1 } });
  eq("끊긴 뒤 앱에서 7로 고침", [G.cell({ app: 1, q: 7, m: 3, p: 3 }), G.cell({ app: 1, q: 7, m: 0, p: 3 })], [{ act: "set", q: 7 }, { act: "set", q: 7 }]); eq("그 사이 사람이 MIS를 5로 고침", G.cell({ app: 1, q: 7, m: 5, p: 3 }), { act: "follow", q: 5 }); }
eq("앱에서 지운 품목", [G.zeroOf({ date: D, q: { A: 3, B: 2, X: 4, Z: 0 }, p: { C: 1 } }, D, { B: 5 }, (c) => c !== "X"), G.zeroOf({ date: "2026-01-01", q: { A: 3 } }, D, {}, null), G.zeroOf(null, D, {})], [["A", "C"], [], []]);
eq("마감까지", [G.leftMin(at(D, "14:00")), G.leftMin(at(D, "14:40"))], [30, -10]);
// ---------- 전송 상태 지키기 더 (12/31 서버에 붙이며 찾은 것) ----------
{ const c = { date: D, id: 500, at: now, status: "done", by: "aa" }, late = { date: D, id: 400, at: 400, status: "pending" }, X = (cur, next, x) => G.guardPush(cur, next, { now, ...x }).act;
  eq("폰 시계가 늦어 번호가 작은 새 전송은 방금 누른 것일 때만", [X(c, late, {}), X(c, late, { fresh: true })], ["keep", "write"]);
  const e = { date: D, id: 500, at: now, status: "error", by: "aa", ext: 1, unsure: 1, text: "창이 닫힘" }, r = G.guardPush(e, { ...e, text: "2개 저장하고 멈춤", saved: 2, total: 3 }, { now, mine: true });
  ok("확장이 '멈춤'으로 적은 뒤 맡은 창의 진짜 '멈춤'이 오면 '모름' 표시를 뗌", r.act === "write" && r.value && r.value.saved === 2 && !r.value.ext && !r.value.unsure, r);
  eq("맡은 창이 아니면 안 받음", X(e, { ...e, text: "지어냄" }, {}), "keep"); }
done("발주 전송");
