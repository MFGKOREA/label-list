// 지켜보기: 건강 점수 · 하루 이야기 · 준비 점검 · 알림 · 하루 세 줄 · 진단(LLM) 울타리. 자료는 모두 지어낸 것
import { G, ok, eq, done, at } from "./_gwc.mjs";
const T = "2026-11-20", Y = "2026-11-19", cl = (x) => JSON.parse(JSON.stringify(x));
const good = (t) => { const D = { misAgent: { at: at(T, t) - 3 * 60e3, ver: "1.19.2" }, misPush: { date: Y, id: 1, at: at(Y, "13:50"), doneAt: at(Y, "13:51"), status: "done" }, salesPush: { id: 9, at: at(T, "06:06"), status: "done" }, gwDays: { v: 1, days: {} }, hrStatus: { at: at(T, "09:10"), n: 5 },
  misOrderScan: { at: at(T, "06:06"), to: Y, days: 13 }, misRecvScan: { at: at(T, "06:07"), to: Y, days: 26 }, misXferScan: { at: at(T, "06:08"), to: T, days: 3 }, gwRuns: null };
  G.days("2026-10-10", Y).forEach((d) => { D.gwDays.days[d] = {}; ["gross", "menu", "sets"].forEach((k) => { D.gwDays.days[d][k] = { at: at(G.addDay(d, 1), "06:20"), n: 100 }; }); });
  ["recv", "orders", "xfer"].forEach((k, i) => { D.gwRuns = G.runAdd(D.gwRuns, { id: 61, k, src: "srv-heal", t0: at(T, "06:05") + i * 60e3, t1: at(T, "06:06") + i * 60e3, ok: 1, n: 700 }); });
  ["now", "menu", "sets"].forEach((k, i) => { if (t >= "12:03") D.gwRuns = G.runAdd(D.gwRuns, { id: 120, k, src: "pc-hour", t0: at(T, "12:00") + i * 20e3, t1: at(T, "12:00") + (i + 1) * 20e3, ok: 1 }); });
  for (let i = 1; i < 12; i++) { const d = `2026-11-${String(i + 7).padStart(2, "0")}`; D.gwRuns = G.runAdd(D.gwRuns, { id: 1000 + i, k: "push", src: "phone", t0: at(d, "13:50"), t1: at(d, "13:50") + 21e3, ok: 1, n: 30, m: 30, d }); }
  return D; };
const H = (D, t, o) => G.health(D, at(T, t), o), row = (h, k) => h.rows.find((r) => r.k === k);
// ---------- 건강 ----------
{ const h = H(good("10:00"), "10:00"); eq("모두 정상", [h.score, h.s, h.line], [100, "ok", "건강 100점 · 모두 정상"]); }
{ const D = good("12:30"); D.misRecvScan = { at: at(T, "09:24"), to: Y, days: 0 }; const h = H(D, "12:30"); ok("0줄 조회를 초록으로 보이지 않음", row(h, "recv").s === "bad" && h.score < 95 && /입고현황 지난번 조회가 빈 표/.test(h.line), h.line); }
{ const D = good("11:00"); D.misAgent.at = at(T, "08:40"); const h = H(D, "11:00"); ok("영업 중 PC 꺼짐", row(h, "pc").s === "bad" && /PC를 켜/.test(row(h, "pc").do), row(h, "pc")); D._pcSeen = at(T, "10:59"); eq("서버가 방금 본 신호가 있으면 켜진 것", row(H(D, "11:00"), "pc").s, "ok"); }
{ const D = good("07:00"); D.misAgent.at = at(Y, "22:30"); eq("새벽에는 PC 신호가 없어도 빨강 아님", row(H(D, "07:00"), "pc").s, "ok"); }
eq("확장이 옛 판", [row(H(good("10:00"), "10:00", { minVer: "2.0.0" }), "pc").s, row(H(good("10:00"), "10:00", { minVer: "1.19.2" }), "pc").s, G.verOld("1.9.0", "1.10.0"), G.verOld("2.0", "1.19.2")], ["warn", "ok", true, false]);
const push = (x, D) => { const d = D || good("13:55"); d.misPush = { date: T, id: 5, at: at(T, "13:50"), status: "running", startAt: at(T, "13:50") + 5e3, by: "a", total: 30, ...x }; return d; };
eq("전송 줄", ["13:50", "13:52", "13:54"].map((t) => row(H(push({}), t), "push").s), ["ok", "warn", "bad"]); { const r = row(H(push({ status: "error", doneAt: at(T, "13:52"), text: "GW에 연결 안 됨" }), "13:55"), "push"); ok("전송 멈춤 · 할 일", r.s === "bad" && /VPN/.test(r.do), r); }
eq("취소는 빨강 아님 · 완료", [row(H(push({ status: "error", doneAt: at(T, "13:52"), text: "⏹ 전송 취소함" }), "13:55"), "push").s, row(H(push({ status: "done", doneAt: at(T, "13:51"), saved: 30 }), "13:55"), "push").s], ["ok", "ok"]);
{ const D = good("09:30"); D.gwRuns = G.runAdd(D.gwRuns, { id: 90, k: "recv", src: "pc", t0: at(T, "09:19"), t1: at(T, "09:20"), ok: 0, s: "GW 로그인 2번 실패 · 9분 쉬고 다시" }); const r = row(H(D, "09:30"), "login"); ok("로그인 막힘이 따로 보임", r.s === "warn" && /로그인/.test(r.v), r); }
eq("마감 수집 줄은 21:45 뒤에만", [!!row(H(good("20:00"), "20:00"), "close"), row(H(good("21:50"), "21:50"), "close").s, row(H(good("22:40"), "22:40"), "close").s], [false, "warn", "bad"]);
{ const D = push({ status: "done", doneAt: at(T, "13:51"), saved: 30 }, good("15:40")); eq("최종 주문 대조 줄", [row(H(D, "15:40"), "fin").s, row(H({ ...D, misOrderToday: { day: T } }, "15:40"), "fin").s], ["warn", "ok"]); }
ok("점수는 0~100", [good("10:00"), {}, { gwDays: {} }].every((D) => { const s = H(D, "12:30").score; return s >= 0 && s <= 100; })); ok("빈 시트도 안 넘어짐", H({}, "12:30").s === "bad");
// ---------- 하루 이야기 ----------
{ let l = null; const a = (id, k, t, okk, s, n, src) => { l = G.runAdd(l, { id, k, src: src || "pc", t0: at(T, t) - 40e3, t1: at(T, t), ok: okk, s, n, m: k === "push" ? n : undefined }); }; a(1, "recv", "09:23", 0, "입고현황 조회 결과가 비어 있어요"); a(2, "recv", "09:39", 1, "", 900, "srv-heal"); a(3, "push", "13:51", 1, "", 30); a(4, "menu", "16:01", 0, "메뉴별 매출현황 메뉴를 못 열었어요");
  const d = G.diary(l, T); eq("하루 이야기", d.map((x) => `${x.t} ${x.text}`), ["09:23 입고현황을 못 읽음: 조회가 실패해 빈 표가 나옴 → 15분 뒤 다시", "09:39 스스로 다시 확인해 입고현황을 읽음 (입고현황 2번째에 성공)", "13:51 발주 30개 전송 완료 (40초)", "16:01 메뉴 판매를 못 읽음: MIS 메뉴를 못 찾음 → 15분 뒤 다시"]); eq("다른 날은 빔", G.diary(l, Y), []); }
// ---------- 준비 점검 ----------
eq("12시 점검", [G.precheck(good("12:10"), at(T, "12:10")).ok, /12:01 MIS 접속 확인/.test(G.precheck(good("12:10"), at(T, "12:10")).text)], [1, true]);
{ const D = good("12:10"); D.misAgent.at = at(T, "09:00"); const p = G.precheck(D, at(T, "12:10")); ok("PC 꺼짐", !p.ok && p.k === "pcoff" && /09:00/.test(p.why), p); }
{ const D = good("12:10"); D.gwRuns = G.runAdd(D.gwRuns, { id: 121, k: "now", t0: at(T, "12:04"), t1: at(T, "12:05"), ok: 0, s: "MIS가 로그인 화면으로 나옴" }); const p = G.precheck(D, at(T, "12:10")); ok("로그인 풀림", !p.ok && p.k === "mislogin" && p.left === 140, p); }
// ---------- 알림 ----------
const AL = (D, t, sent) => G.alerts(D, at(T, t), sent).map((a) => a.key);
eq("정상 하루는 조용", ["06:30", "09:35", "10:30", "12:10", "13:30", "16:00", "20:30", "22:35"].map((t) => { const D = good(t); D.gwDays.days[T] = { gross: { at: at(T, "21:11"), ng: 1 } }; return AL(D, t).length; }), Array(8).fill(0));
eq("전송 오류 · 안 받음 · 오래 걸림", [AL(push({ status: "error", doneAt: at(T, "13:52"), text: "GW에 연결 안 됨" }), "13:53"), AL(push({ status: "pending" }), "13:52"), AL(push({}), "13:52"), AL(push({}), "13:50")], [["push:5:error"], ["push:5:wait"], ["push:5:slow"], []]);
eq("같은 일은 한 번만 · 취소는 안 알림", [AL(push({ status: "error", text: "GW에 연결 안 됨" }), "13:53", { "push:5:error": 1 }), AL(push({ status: "error", text: "⏹ 전송 취소함" }), "13:53")], [[], []]);
{ const a = G.alerts(push({ status: "pending", at: at(T, "14:20") }), at(T, "14:22"))[0]; ok("마감이 가까우면 직접 넣기부터", /직접 넣는 것이 안전/.test(a.body), a); }
{ const D = good("12:10"); D.misAgent.at = at(T, "09:00"); eq("12시 준비 안 됨 한 번", [AL(D, "12:10"), AL(D, "12:10", { ["pre:" + T]: 1 })], [["pre:" + T], []]); }
{ const D = push({ status: "done", doneAt: at(T, "13:51"), fin: G.match({ 1: 3, 2: 4 }, [{ code: "1", qty: 3 }], { names: { 2: "나" } }) }); eq("최종 주문이 다르면", AL(D, "14:36"), ["fin:" + T]); ok("다른 품목 이름이 들어감", /나 4/.test(G.alerts(D, at(T, "14:36"))[0].body)); }
{ const D = good("11:30"); D.misRecvScan.to = "2026-11-18"; ["09:23", "09:40", "10:41"].forEach((t) => { D.gwRuns = G.runAdd(D.gwRuns, { id: t, k: "recv", src: "srv-heal", t0: at(T, t) - 1e3, t1: at(T, t), ok: 0, c: "empty" }); }); eq("스스로 세 번 안 된 자료", AL(D, "11:30"), [`data:${T}:recv`]); }
{ const D = good("11:30"); D.misRecvScan.to = "2026-11-18"; D.gwRuns = null; ["09:03", "09:10", "09:30"].forEach((t) => { D.gwRuns = G.runAdd(D.gwRuns, { id: t, k: "recv", src: "pc", t0: at(T, t) - 1e3, t1: at(T, t), ok: 0, s: "MIS에 연결 안 됨 (매장 인터넷·VPN 확인 · 2번 다시 불러옴)" }); }); const a = G.alerts(D, at(T, "09:35")); eq("들어가는 길이 막힌 것은 사람 말로 · 할 일까지", [a.map((x) => [x.key, x.title]), /VPN/.test(a[0].body)], [[[`data:${T}:login`, "매장 PC가 GW·MIS에 못 들어가고 있어요"]], true]); }
{ const S = {}; for (let i = 0; i < 6; i++) S[`x${i}:${T}`] = 1; eq("하루 여섯 개까지", AL(push({ status: "error", text: "GW에 연결 안 됨" }), "13:53", S), []); }
ok("알림 글 길이", G.alerts(push({ status: "error", text: "GW에 연결 안 됨" }), at(T, "13:53")).every((a) => a.title.length <= 40 && a.body.length <= 160));
// ---------- 세 줄 ----------
{ const b = G.brief(push({ status: "done", doneAt: at(T, "13:51"), saved: 30 }, good("16:00")), at(T, "16:00")); ok("하루 세 줄", b.length === 3 && /저장 완료/.test(b[0]) && /모두 있음 · 스스로 다시 읽어 채운 것 3개/.test(b[1]), b); }
// ---------- 진단 울타리 ----------
const D0 = good("11:00"); D0.gwRuns = G.runAdd(D0.gwRuns, { id: 300, k: "sets", src: "pc", t0: at(T, "10:30"), t1: at(T, "10:31"), ok: 0, s: `이상한 글 담당 ${"010"}-2222-3333` }); const inp = G.docIn(D0, at(T, "11:00"), "세트가 왜 안 나와?"), last = inp.runs[inp.runs.length - 1];
ok("줄 자료: 이름·전화 가림 · 8KB 안", !/\d-2222/.test(JSON.stringify(inp)) && JSON.stringify(inp).length < 8000, JSON.stringify(inp).length); eq("모르는 원인으로 들어감", last.c, "unknown");
const A = { cause: "screen", act: "dev", say: "10:31에 Set판매현황 화면을 읽다가 멈췄어요. 화면 모양이 바뀐 것 같아요", ev: [last.id], sure: "mid" }, O = (x) => G.docOut({ ...A, ...x }, inp);
ok("맞는 답", O({}) && O({}).cause === "screen" && O({}).t); eq("지어낸 원인·할 일·근거", [O({ cause: "ghost" }), O({ act: "click" }), O({ ev: ["r99"] }), O({ ev: [] })], [null, null, null, null]);
eq("지어낸 숫자 · 했다고 말하기 · 주소 · 외국어", [O({ say: "37번 실패했어요" }), O({ say: "제가 고쳤어요" }), O({ say: "https://x.y 를 여세요" }), O({ say: "the screen changed" })], [null, null, null, null]); eq("이상한 값", [G.docOut(null, inp), G.docOut("x", inp), G.docOut(A, null)], [null, null, null]);
done("지켜보기");
