// 폰에 적은 발주가 MIS에 안 간 날: 14:15까지 안 보냄 · 보낸 뒤 고치고 다시 안 보냄 (GA-11). 자료는 모두 지어낸 것
import { G, ok, eq, done, at } from "./_gwc.mjs";
const T = "2026-11-20", Y = "2026-11-19", OLD = { date: Y, id: 1, at: at(Y, "13:50"), status: "done", doneAt: at(Y, "13:51") };
const inp = (o) => { const r = {}; Object.keys(o).forEach((k) => { const [q, t, mis] = o[k]; r[k] = { s: "3", o: q, ...(mis ? { mis: 1 } : {}), _at: { s: at(T, "11:00"), o: at(T, t), ...(mis ? { mis: at(T, t) } : {}) } }; }); return r; };
const LIST = { 가: ["2", "12:40"], 나: ["5", "12:41"], 다: ["", "12:41"], 라: ["0", "12:42"] }, REQ = { v: 1, day: T, items: { 101: 2, 102: 5 }, zero: [], names: { 101: "가", 102: "나" } };
const SENT = { date: T, id: 7, at: at(T, "13:30"), status: "done", doneAt: at(T, "13:31"), saved: 2, total: 2, req: REQ };
const D = (mp, o, x) => ({ misAgent: { at: at(T, "14:00") }, misPush: mp, ["input." + T]: inp(o), ...x }), AL = (d, t, s) => G.alerts(d, at(T, t), s).filter((a) => /:(late|after)$/.test(a.key)), K = (d, t, s) => AL(d, t, s).map((a) => a.key);
// ---------- 아직 안 보냄 ----------
eq("14:15부터 마감까지만 알림", ["12:50", "14:14", "14:15", "14:29", "14:30", "15:00"].map((t) => K(D(OLD, LIST), t).length), [0, 0, 1, 1, 0, 0]);
{ const a = AL(D(OLD, LIST), "14:20")[0]; ok("몇 개인지 · 몇 분 남았는지 · 무엇을 누를지", a.lv === 2 && /발주 2개/.test(a.body) && /10분/.test(a.body) && /\[GW 전송\]/.test(a.body) && a.title.length <= 40 && a.body.length <= 160, a); eq("같은 날 한 번만", K(D(OLD, LIST), "14:25", { [a.key]: at(T, "14:20") }), []); }
eq("적은 것이 없는 날(쉬는 날)은 조용", [K(D(OLD, {}), "14:20"), K(D(OLD, { 다: ["", "12:41"], 라: ["0", "12:42"] }), "14:20"), K({ misPush: OLD }, "14:20"), K({}, "14:20")], [[], [], [], []]);
eq("보냈으면 조용", K(D(SENT, LIST), "14:20"), []); eq("취소하고 다시 안 보냄", K(D({ ...SENT, status: "cancel", text: "⏹ 전송 취소함" }, LIST), "14:20"), [`push:${T}:late`]);
eq("도는 중·멈춤은 따로 알리는 것이 있어 겹치지 않음", ["pending", "running", "error"].map((status) => K(D({ ...SENT, status, at: at(T, "14:19"), text: "GW에 연결 안 됨" }, LIST), "14:20")), [[], [], []]);
eq("대조만 한 날도 안 보낸 것", K(D({ ...SENT, mode: "check", prev: null }, LIST), "14:20"), [`push:${T}:late`]);
// ---------- 보낸 뒤 고침 ----------
const E = (o, x) => D({ ...SENT, ...x }, { ...LIST, ...o }), AF = ["push:7:after"];
eq("고치고 10분이 지나야 (고치는 중에는 조용)", ["13:41", "13:49", "13:50", "14:10"].map((t) => K(E({ 나: ["8", "13:40"] }), t).length), [0, 0, 1, 1]);
eq("마감 15분 앞부터는 3분만 기다림 · 마감 뒤에는 앱이 말함", [["14:20", "14:21"], ["14:20", "14:23"], ["14:20", "14:30"]].map(([e, t]) => K(E({ 나: ["8", e] }), t).length), [0, 1, 0]);
{ const a = AL(E({ 나: ["8", "13:40"], 다: ["1", "13:42"] }), "14:00")[0]; ok("몇 개 · 이름 · 할 일", /나 · 다/.test(a.body) && /2개/.test(a.body) && /\[GW 전송\]/.test(a.body) && a.lv === 2, a); }
eq("지운 것 · 칸째 지운 것 · 새로 넣은 것", [K(E({ 나: ["", "13:40"] }), "14:00"), K(D(SENT, { 가: LIST.가 }, { ["input." + T]: { ...inp({ 가: LIST.가 }), _at: { 나: at(T, "13:40") } } }), "14:00"), K(E({ 마: ["1", "13:40"] }), "14:00")], [AF, AF, AF]);
eq("안 세는 것: 보낸 수량으로 되돌림 · 넣었다 지움 · MIS를 따라간 칸 · 재고만 고침", [E({ 나: ["5", "13:40"] }), E({ 마: ["", "13:40"] }), E({ 나: ["8", "13:32", 1] }), D(SENT, LIST, { ["input." + T]: { ...inp(LIST), 나: { s: "9", o: "5", _at: { s: at(T, "13:45"), o: at(T, "12:41") } } } })].map((d) => K(d, "14:00")), [[], [], [], []]);
{ const d = E({ 나: ["8", "13:32", 1] }); d["input." + T].나.o = "9"; d["input." + T].나._at.o = at(T, "13:45"); eq("따라간 뒤 사람이 다시 고친 칸은 셈", K(d, "14:00"), AF); }
{ const c = { mode: "check", status: "done", at: at(T, "13:55"), doneAt: at(T, "13:56"), prev: { id: 7, status: "done", doneAt: at(T, "13:31") } }; eq("그 뒤 대조만 했어도 견줄 때는 보낸 때", [K(E({ 나: ["8", "13:40"] }, c), "14:00"), K(E({}, c), "14:00")], [AF, []]); }
eq("옛 폰(보낸 목록이 없음)은 고친 때로만", [K(D({ ...SENT, req: undefined }, { ...LIST, 나: ["8", "13:40"] }), "14:00"), K(D({ ...SENT, req: undefined }, LIST), "14:00")], [AF, []]);
eq("다시 보냈으면 조용", K(D({ ...SENT, id: 9, at: at(T, "13:45"), req: { ...REQ, items: { 101: 2, 102: 8 } } }, { ...LIST, 나: ["8", "13:40"] }), "14:00"), []);
eq("이상한 자료에도 안 넘어짐", [{ ["input." + T]: 3 }, { misPush: 5, ["input." + T]: { 가: 1, 나: null, _at: 7 } }, D({ ...SENT, req: { names: 3, items: null } }, LIST)].map((d) => K(d, "14:20").length), [0, 0, 0]);
done("안 보낸 발주");
