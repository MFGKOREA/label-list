// 폰 화면의 GW 판단(core 74_app.js) 시험: 보낼 목록 · 지난 전송과 견주기 · 오래 걸리나 · 카드 첫 줄 · 결과 창 글. 자료는 모두 지어낸 것
//   node order-src/test/app-gw-core.mjs
import { load, ok, eq, done, at } from "./gw/core/_gwc.mjs";
const G = load("00", "10", "20", "30", "40", "50", "60", "70", "74", "77");
const D0 = "2027-03-10", NOW = at(D0, "13:00"); /* 수요일 */
// 품목표(지어낸 것): 코드 바뀜(old) · 임시 대체(swap) · 코드 없음 · 같은 코드 두 이름
const foh = [{ name: "시험 물티슈", code: "900100", vendor: "나업체", unit: "BOX" }, { name: "시험 냅킨", code: "", vendor: "나업체", unit: "BOX" }];
const boh = [
  { name: "시험 감자", code: "900001", vendor: "가업체", unit: "PK" }, { name: "시험 치즈", code: "900002", old: ["800002"], vendor: "가업체", unit: "EA" },
  { name: "시험 면", code: "900003", swap: { at: "2027-03-08", code: "900903" }, vendor: "가업체", unit: "PK" }, { name: "시험 오일", code: "900004", vendor: "다업체", unit: "CAN" },
  { name: "시험 소스A", code: "900005", vendor: "가업체", unit: "PK" }, { name: "시험 소스B", code: "900005", vendor: "가업체", unit: "PK" },
];
const T = G.appTable([...foh, ...boh], D0), I = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { s: "1", o: v, r: "2" }]));

// ---------- 1. 품목코드: mis.js 의 codeNow 와 같은 규칙 ----------
eq("대체 코드는 그날부터", ["2027-03-07", "2027-03-08", D0].map((d) => G.appCode(boh[2], d)), ["900003", "900903", "900903"]);
eq("코드 없는 줄", G.appCode(foh[1], D0), "");
eq("같은 품목의 다른 코드", [T.alt["900002"], T.alt["900903"], T.alt["900005"]], [["800002"], ["900003"], []]);
eq("어느 코드로도 이름을 앎", ["800002", "900003", "900903"].map((c) => T.name[c]), ["시험 치즈", "시험 면", "시험 면"]);
eq("같은 이름이 두 번이면 뒤의 줄(발주 시트)", G.appTable([{ name: "가", code: "1" }, { name: "가", code: "2" }], D0).by["가"].code, "2");

// ---------- 2. 보낼 목록 ----------
{
  const inp = { ...I({ "시험 감자": "3", "시험 면": "2", "시험 냅킨": "4", "시험 물티슈": "", "시험 오일": "0", "모르는 품목": "1" }), _at: { "시험 감자": 1 } }, p = G.appPlan(T, inp, D0, {});
  eq("수량이 있는 줄만 · 지금 코드로", p.lines.map((l) => [l.code, l.name, l.q, l.r, l.vendor, l.unit]), [["900001", "시험 감자", 3, 2, "가업체", "PK"], ["900903", "시험 면", 2, 2, "가업체", "PK"]]);
  eq("코드가 없어 못 넣는 품목을 말함(예전엔 말없이 빠짐)", p.nocode.map((l) => [l.name, l.q]), [["시험 냅킨", 4], ["모르는 품목", 1]]);
  const r = JSON.parse(JSON.stringify(G.appReq(p, D0, { 900001: [5, 3, 9], 900004: [1, 1, 1] }, ["900001"])));
  eq("요청 지문이 맞음", G.reqBad(r, D0), ""); eq("보낸 것 그대로", [r.items, r.n, r.sum, r.nocode, r.rg, r.okd], [{ 900001: 3, 900903: 2 }, 2, 5, ["시험 냅킨", "모르는 품목"], { 900001: [5, 3, 9] }, ["900001"]]);
  eq("이름을 같이 보냄", r.names, { 900001: "시험 감자", 900903: "시험 면" }); eq("다른 날이면 안 받음", !!G.reqBad(r, "2027-03-11"), true);
  r.items["900001"] = 30; ok("도중에 바뀐 수량을 앎", /깨짐/.test(G.reqBad(r, D0)));
}
{ /* 같은 코드의 두 이름은 더해서 한 줄 */
  const p = G.appPlan(T, I({ "시험 소스A": "2", "시험 소스B": "3" }), D0, {});
  eq("같은 코드는 합쳐 한 줄", [p.lines.length, p.lines[0].q, p.join.map((j) => [j.name, j.also])], [1, 5, [["시험 소스A", ["시험 소스B"]]]]); eq("합친 것을 멈추지 않음", p.stop, []);
  eq("한쪽이 못 읽는 수량이면 멈춤", G.appPlan(T, I({ "시험 소스A": "2", "시험 소스B": "삼" }), D0, {}).stop.map((s) => [s.name, s.k, s.q]), [["시험 소스B", "nan", "삼"]]); eq("더하면 멀쩡해 보여도 칸마다 봄", [["-3", "5"], ["2.5", "2.5"]].map(([a, b]) => G.appPlan(T, I({ "시험 소스A": a, "시험 소스B": b }), D0, {}).stop.length), [1, 2]);
}
{ /* MIS 에서 0으로 만들 것 (감사 N1: 업체에 하나뿐인 품목을 지우고 다시 보내면 MIS 에 그대로 남던 것) */
  const known = { date: D0, at: NOW, q: { 900001: 3, 900004: 2, 800002: 4, 777777: 9 }, p: { 900100: 1 } }, z = (inp, k) => G.appPlan(T, I(inp), D0, { known: k || known }).zero.map((x) => [x.code, x.name, x.q]);
  eq("지운 앱 품목만(남이 넣은 777777 은 그대로)", z({ "시험 감자": "3" }), [["800002", "시험 치즈", 4], ["900004", "시험 오일", 2], ["900100", "시험 물티슈", 1]]);
  eq("새 코드로 이미 가고 있으면 옛 코드는 안 지움", z({ "시험 감자": "3", "시험 치즈": "4", "시험 물티슈": "1", "시험 오일": "2" }), []);
  eq("어제 대조값으로는 안 지움", z({}, { ...known, date: "2027-03-09" }), []);
  const p = G.appPlan(T, {}, D0, { known }), r = G.appReq(p, D0, {}, []); eq("다 지웠어도 보낼 수 있음", [p.lines.length, r.n, r.zero.length, G.reqBad(r, D0)], [0, 0, 4, ""]);
}
{ /* 맞을 수가 없는 수량은 못 보냄 (감사 GA-26) */
  const bad = (o) => G.appPlan(T, I({ "시험 감자": o }), D0, {}).stop.map((s) => s.k)[0] || ""; eq("9999 · 2.5 · -3 · 글자", ["9999", "2.5", "-3", "두개", "3개"].map(bad), ["top", "dec", "neg", "nan", "nan"]); eq("보통 수량", ["1", "12", " 7 ", "1,2"].map(bad)[0], "");
}
{ /* 평소와 견주기: 지난 60일. MIS 기록이 있는 날은 MIS, 없는 날은 앱 칸 */
  const D = {}; for (let i = 1; i <= 6; i++) { D["misOrder." + G.addDay(D0, -i)] = { rows: [{ code: "900003", qty: 2 }, { code: "900001", qty: i }] }; D["input." + G.addDay(D0, -i)] = I({ "시험 감자": "99" }); }
  D["input." + G.addDay(D0, -7)] = I({ "시험 감자": "9", "시험 면": "2" }); D["misOrder." + D0] = { rows: [{ code: "900001", qty: 500 }] }; D["misOrder." + G.addDay(D0, -90)] = { rows: [{ code: "900001", qty: 700 }] };
  const rg = G.appRanges(D, T, D0); eq("평소 수량(오늘·석 달 전은 안 셈, 옛 코드는 지금 코드로)", [rg["900001"], rg["900903"], rg["900003"]], [[9, 4, 7], [2, 2, 7], undefined]);
  const w = (q) => G.appPlan(T, I({ "시험 감자": q }), D0, { rg }).warn.map((x) => x.k)[0] || ""; eq("0이 하나 더 · 두 번 눌림 · 너무 많음 · 보통", ["40", "44", "30", "9"].map(w), ["typo", "typo", "big", ""]);
}

// ---------- 3. 지난 전송과 견주기 ----------
const plan = (o, x) => G.appPlan(T, I(o), D0, x || {}), reqOf = (o, x) => G.appReq(plan(o, x), D0, {}, []), push = (o, m) => ({ date: D0, id: 1, at: NOW - 90e3, status: "done", doneAt: NOW - 60e3, saved: 2, total: 2, req: reqOf(o), ...m });
{
  const D = { misPush: push({ "시험 감자": "3", "시험 면": "2" }) }, d = (o) => { const r = G.appDiff(G.appLast(D, D0), reqOf(o), NOW); return [r.n, r.names, Math.round(r.ms / 1e3)]; };
  eq("방금과 똑같은 목록", d({ "시험 감자": "3", "시험 면": "2" }), [0, [], 60]); eq("바뀐 품목 이름", d({ "시험 감자": "4", "시험 오일": "1" }), [3, ["시험 감자", "시험 면", "시험 오일"], 60]);
  eq("어제 전송과는 안 견줌", G.appLast({ misPush: { ...D.misPush, date: "2027-03-09" } }, D0), null); eq("실패한 전송과는 안 견줌", G.appLast({ misPush: { ...D.misPush, status: "error" } }, D0), null);
  const chk = { misPush: { date: D0, id: 2, at: NOW, status: "done", mode: "check", doneAt: NOW, req: D.misPush.req, prev: { id: 1, status: "done", doneAt: NOW - 60e3, saved: 2, total: 2 } } }; eq("대조만 했으면 그 앞 전송과 견줌", G.appLast(chk, D0).at, NOW - 60e3);
  const day = { ["gwPush." + D0]: { list: [{ id: 1, at: NOW - 9e4, st: "done", doneAt: NOW - 6e4 }, { id: 2, st: "error" }, { id: 3, st: "done", mode: "check", doneAt: NOW - 1e3 }], items: { 900001: 3 }, names: { 900001: "시험 감자" } }, misPush: { ...D.misPush, status: "error" } }; eq("날짜 기록으로도 견줌(대조만 한 것은 전송으로 안 셈)", [G.appDiff(G.appLast(day, D0), reqOf({ "시험 감자": "3" }), NOW).n, G.appLast(day, D0).at], [0, NOW - 6e4]);
  eq("0으로 지울 품목이 생겼으면 같은 목록이 아님", G.appDiff(G.appLast(D, D0), reqOf({ "시험 감자": "3", "시험 면": "2" }, { known: { date: D0, at: NOW, q: { 900004: 2 } } }), NOW).names, ["시험 오일"]);
}

// ---------- 4. 오래 걸리나: 헛알림은 적게, 진짜 멈춤은 90초(14:15 뒤 60초) ----------
{
  const st = { med: 21e3, p95: 389e3 }, p = (sec, m) => ({ at: NOW - sec * 1e3, startAt: NOW - sec * 1e3 + 3e3, status: "running", ...m }), run = (sec, m, D, now) => G.appSlow({ ...p(sec, m), ...(now ? { at: now - sec * 1e3, startAt: now - sec * 1e3 + 3e3 } : {}) }, D || {}, st, now || NOW);
  eq("89초는 조용 · 91초는 알림", [run(89), !!run(91)], [null, true]); ok("평소 시간과 지금 시간을 말함", /^평소 21초, 지금 1분 31초째$/.test(run(91).t), run(91).t);
  const late = at(D0, "14:20"); eq("14:15 뒤에는 60초", [run(59, {}, {}, late), !!run(61, {}, {}, late)], [null, true]);
  eq("소식이 끊겼으면 멈춤, 단계 글이 오면 그냥 오래", [run(120).stuck, run(120, { progAt: NOW - 5e3 }).stuck, run(120, {}, { misAgent: { stepAt: NOW - 9e3 } }).stuck], [1, 0, 0]);
  eq("PC가 한참 뒤에 켜져 맡은 전송은 맡은 때부터", G.appSlow({ at: NOW - 40 * 60e3, startAt: NOW - 20e3, status: "running" }, {}, st, NOW), null); eq("기록이 없는 새 폰도 90초", !!G.appSlow(p(91), {}, null, NOW), true); eq("요즘 계속 느렸어도(가운데 5분) 네 배까지는 안 기다림", !!G.appSlow(p(260), {}, { med: 300e3 }, NOW), true);
  eq("끝난 전송은 안 봄", [G.appSlow({ ...p(500), status: "done" }, {}, st, NOW), G.appSlow(null, {}, st, NOW)], [null, null]);
  /* 지난 걸린 시간 모양(가운데 21초 · 95% 32초 · 어쩌다 389초)으로 200번 되돌려 봄 */
  let seed = 7, fa = 0, n = 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, z = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(6.283 * rnd());
  for (let i = 0; i < 200; i++) { const sec = i % 40 === 17 ? 389 : Math.max(8, 21 * Math.exp(0.256 * z())); n++; for (let t = 1; t < sec; t++) if (run(t, { progAt: NOW - 3e3 })) { fa++; break; } }
  ok("평소 전송에는 헛알림이 적음(5.3% 아래)", fa / n <= 0.053 && fa === 5, `${fa}/${n}`);
  let first = 0; for (let t = 1; t < 726 && !first; t++) if ((run(t) || {}).stuck) first = t; ok("끝까지 답이 없던 726초짜리는 95초 안에 앎", first > 0 && first <= 95, first);
}

// ---------- 5. 마감 뒤 최종 대조 · 보낸 뒤 바꾼 수량 · 남은 줄 ----------
{
  const p = push({ "시험 감자": "3", "시험 치즈": "4", "시험 면": "2" }), rows = [{ code: "900001", name: "감자(MIS)", qty: 3 }, { code: "800002", name: "치즈", qty: 4 }, { code: "777", name: "다른 것", qty: 1 }], fin = (hm, m) => G.appFin({ ["misOrder." + D0]: { at: at(D0, hm), rows } }, { ...p, ...m }, T, D0);
  eq("14:30 앞에 읽은 것으로는 안 견줌", fin("14:10"), null); const f = fin("14:33"); eq("옛 코드로 들어간 것도 같은 품목", [f.n, f.same, f.miss.map((x) => [x.name, x.app]), f.diff, f.extra.length], [3, 2, [["시험 면", 2]], [], 1]);
  eq("서버가 적은 대조가 있으면 그것", fin("14:33", { fin: { n: 3, same: 3, diff: [], miss: [], extra: [] } }).same, 3); eq("실패한 전송은 안 견줌", fin("14:33", { status: "error" }), null); ok("보낸 목록(이름표)이 바뀌지 않음", !p.req.names["777"]);
  eq("보내기 전에 읽은 주문과는 견주지 않음(마감 뒤 늦게 보내면 '다름' 헛경고)", [fin("14:35", { doneAt: at(D0, "14:45") }), !!fin("14:46", { doneAt: at(D0, "14:45") })], [null, true]);
  eq("앞날에 읽었다는 주문은 안 믿음(시계가 틀린 폰·PC)", [G.appFin({ ["misOrder." + D0]: { at: at(D0, "18:00"), rows } }, p, T, D0, null, at(D0, "15:00")), !!G.appFin({ ["misOrder." + D0]: { at: at(D0, "14:58"), rows } }, p, T, D0, null, at(D0, "15:00"))], [null, true]);
  eq("보낸 목록이 없는 옛 전송은 지금 목록으로", G.appFin({ ["misOrder." + D0]: { at: at(D0, "14:33"), rows } }, { ...p, req: undefined }, T, D0, { 900001: 3 }).n, 1);
}
{
  const p = push({ "시험 감자": "3", "시험 면": "2" }), k = { date: D0, at: NOW - 60e3, q: { 900001: 3, 900903: 2 } }, a = (o, x) => G.appAfter(T, I(o), { ...k, ...x }, p, D0).map((r) => [r.name, r.app, r.mis]);
  eq("그대로면 없음", a({ "시험 감자": "3", "시험 면": "2" }), []); eq("고친 것 · 지운 것 · 새로 넣은 것", a({ "시험 감자": "5", "시험 오일": "1" }), [["시험 면", 0, 2], ["시험 오일", 1, 0], ["시험 감자", 5, 3]].sort((x, y) => G.appCode(T.by[x[0]], D0) - G.appCode(T.by[y[0]], D0)));
  eq("전송보다 앞선 대조값은 안 씀", a({ "시험 감자": "5" }, { at: NOW - 9e5 }), []);
  const rest = G.appRemain(plan({ "시험 감자": "3", "시험 면": "2", "시험 오일": "1" }).lines, { date: D0, at: NOW, q: { 900001: 3, 900903: 1 } }, p, D0); eq("이미 들어간 줄은 목록에서 뺌", rest.map((l) => l.name), ["시험 면", "시험 오일"]);
}

// ---------- 6. 카드 첫 줄 ----------
const live = { misAgent: { at: NOW - 3 * 60e3, ver: "1.19.2", mode: "ondemand" } }, line = (p, m, D, now) => G.appLine({ ...live, ...D, misPush: p }, now || NOW, { room: 999, ms: { st: "ok", p, ...m }, ...((m || {}).o || {}) }); // room 999: 자리가 넉넉할 때의 가장 자세한 글
const E = (m) => push({ "시험 감자": "3", "시험 면": "2" }, { status: "error", saved: 0, ...m });
{
  const okP = push({ "시험 감자": "3", "시험 면": "2" }), say = (p, m, D, now) => line(p, m, D, now).st;
  eq("끝남: 몇 개 · 몇 초", say(okP), "✓ 12:59 저장 완료 2/2개 · 30초"); eq("따라간 것·지운 것을 첫 줄에", say({ ...okP, res: { adopt: ["시험 감자 앱 3 → MIS 5"], zero: ["시험 오일"], dlg: ["확인하세요"] } }), "✓ 12:59 저장 완료 2/2개 · MIS 값 따름 1 · 0으로 1");
  ok("끝난 글은 늘 눌러 볼 수 있음", line(okP).tap === 1 && line(E({ code: "gwlogin", doneAt: NOW }), { st: "bad" }).tap === 1);
  eq("일부만 들어감", say(E({ saved: 1, total: 2, code: "short", doneAt: NOW }), { st: "bad" }), "⚠ 13:00 1/2개만 저장 · 확인 필요 1개"); eq("까닭이 첫 줄에", say(E({ code: "gwlogin", doneAt: NOW }), { st: "bad" }), `⚠ 13:00 확인 필요 · ${G.codeOf("gwlogin").t}`);
  eq("옛 스크립트(원인 코드 없음)는 글에서 찾음", say(E({ text: "GW 로그인이 안 됨 · 아이디 확인", doneAt: NOW }), { st: "bad" }), `⚠ 13:00 확인 필요 · ${G.codeOf("gwlogin").t}`); eq("어디까지인지 모름", say(E({ unsure: 1, code: "hang", doneAt: NOW }), { st: "bad" }), "⚠ 13:00 어디까지 들어갔는지 모름"); eq("다 돌고 몇 개만 확인 못 함: '끊김'이 아님", say(E({ unsure: 1, code: "unsure", saved: 9, total: 10, doneAt: NOW }), { st: "bad" }), "⚠ 13:00 9/10개 저장 · 1개는 확인 못 함");
  eq("취소: 들어간 수", [say(E({ text: "⏹ 전송 취소함", saved: 1, total: 2, doneAt: NOW }), { st: "bad", cancelled: true }), say(E({ text: "⏹ 전송 취소함 · PC가 시작하기 전\nMIS에 아무것도 안 넣었어요", saved: undefined, doneAt: NOW }), { st: "bad", cancelled: true })], ["⏹ 13:00 전송 취소 · 1개는 들어감", "⏹ 13:00 전송 취소 · MIS는 그대로"]);
  const P = (m) => ({ date: D0, id: 9, at: NOW - 5e3, status: "pending", n: 2, ...m }); eq("보낸 직후에는 '받음'이라 하지 않음", say(P(), { st: "run" }), "매장 PC로 보내는 중"); eq("30초 넘게 안 가져감", say(P({ at: NOW - 40e3 }), { st: "run" }), "PC가 아직 안 가져감 · 마지막 신호 3분 전");
  eq("PC 꺼짐", say(P(), { st: "wait" }, { misAgent: { at: NOW - 5 * 3600e3 } }), "PC 켜면 자동 입력 · 마지막 신호 5시간 전"); eq("넣는 중 수", say(P({ status: "running" }), { st: "run", o: { prog: "가그룹 저장됨 · 전체 1/2개" } }), "입력중 1/2개");
  eq("오래 걸림 · 멈춤", [say(P({ status: "running" }), { st: "run", o: { slow: { t: "평소 21초, 지금 1분 35초째", stuck: 0 } } }), say(P({ status: "running" }), { st: "run", o: { slow: { t: "평소 21초, 지금 1분 35초째", stuck: 1 } } })], ["오래 걸려요 · 평소 21초, 지금 1분 35초째", "멈춘 것 같아요 · 평소 21초, 지금 1분 35초째"]);
  eq("응답 없음", say(P({ status: "running", at: NOW - 14 * 60e3 }), { st: "bad", stale: true }), "⚠ PC 응답 없음 · 눌러서 보기"); const af = [{ name: "가", app: 1, mis: 0 }], F = { n: 2, same: 2, diff: [], miss: [], extra: [] }, F2 = { ...F, same: 1, diff: [{ name: "가", app: 2, mis: 1 }] };
  eq("보낸 뒤 바꿈: 마감 앞뒤", [say(okP, { o: { after: af } }), say(okP, { o: { after: af } }, {}, at(D0, "15:00")), say(okP, { o: { after: af, fin: F } }, {}, at(D0, "15:00"))], ["⚠ 전송 뒤 바꾼 수량 1개 · 다시 전송", "⚠ 전송 뒤 바꾼 수량 1개 · MIS엔 안 들어감", "✓ MIS 최종 주문과 2개 모두 같음"]);
  eq("대조에서 다른 것이 있어 error 로 적혀 와도 견준 결과를 말함", say({ ...okP, status: "error", mode: "check", chk: F2 }, { st: "bad" }), "⚠ 12:59 MIS와 1개 다름");
  eq("최종 대조가 다름", say(okP, { o: { fin: F2 } }), "⚠ MIS 최종 주문과 1개 다름"); eq("대조만 한 요청", [say({ ...okP, mode: "check", chk: F }), say({ ...okP, mode: "check", chk: F2 }), line(E({ mode: "check", code: "vpn", doneAt: NOW }), { st: "bad" }).cls], ["✓ 12:59 MIS와 2개 모두 같음", "⚠ 12:59 MIS와 1개 다름", ""]);
}
{ /* 전송이 없을 때: 급한 것 하나만 */
  const good = { ...live, gwRuns: { list: [{ id: 1, k: "gross", t0: at(D0, "09:20"), t1: at(D0, "09:21"), ok: 1 }] } }, y = "2027-03-09"; ["orders", "recv"].forEach((k) => { good[k === "orders" ? "misOrderScan" : "misRecvScan"] = { to: y, at: at(D0, "09:22"), days: 9 }; }); good.misXferScan = { to: D0, at: at(D0, "09:22"), days: 1 };
  good.gwDays = { days: { [y]: { gross: { at: at(D0, "09:21"), n: 1 }, menu: { at: at(D0, "09:21"), n: 9 }, sets: { at: at(D0, "09:21"), n: 9 } } } }; const st = (D, now, o) => { const l = G.appLine({ ...good, ...D }, now || NOW, { room: 999, ms: { st: "idle", p: null }, ...o }); return [l.k, l.st, l.cls]; };
  eq("다 괜찮으면 글 없음(11/13 KM)", st({}), ["", "", ""]); eq("발주 앞 PC 신호 없음", st({ misAgent: { at: NOW - 2 * 3600e3 } }), ["pcoff", "매장 PC 신호 없음 · 마지막 2시간 전", "bad"]); eq("새벽에는 안 말함", st({ misAgent: { at: NOW - 13 * 3600e3 } }, at(D0, "07:00"))[0], "");
  eq("오늘 로그인이 막힘", st({ gwRuns: { list: [{ id: 1, k: "gross", t0: NOW - 4e5, t1: NOW - 3e5, ok: 0, c: "gwlogin", s: "비밀번호" }] } }), ["pre", `⚠ 보낼 준비 안 됨 · ${G.codeOf("gwlogin").t}`, "bad"]);
  const past = { misPush: { date: y, id: 77, at: at(y, "14:00"), status: "error", code: "gwlogin", doneAt: at(y, "14:02") } }; eq("어제 실패한 전송", st(past), ["past", "⚠ 어제 14:02 전송이 실패로 끝남", "bad"]); eq("확인했어요를 누르면 사라짐", st(past, NOW, { seen: 77 })[0], ""); eq("어제 끝을 못 냄", st({ misPush: { ...past.misPush, status: "running", doneAt: undefined } })[1], "⚠ 어제 14:00 전송이 끝나지 않음"); eq("일부러 취소한 것은 안 말함", st({ misPush: { ...past.misPush, code: "cancel" } })[0], ""); eq("닷새 지난 것은 안 말함", st({ misPush: { ...past.misPush, date: "2027-03-05" } })[0], "");
  const miss = { gwDays: { days: { [y]: { menu: good.gwDays.days[y].menu, sets: good.gwDays.days[y].sets } } } }; eq("어제 매출을 못 읽음: 낮 12시 뒤 빨강", st(miss), ["data", "⚠ 어제 매출 못 읽음", "bad"]); eq("아침에는 연한 글", st(miss, at(D0, "09:40")), ["data", "어제 매출 아직 안 들어옴", ""]);
  { const night = at(D0, "22:40"), D = { ...good, misAgent: { at: night - 6e4, ver: "1.19.2" }, gwRuns: { list: [...good.gwRuns.list, { id: 9, k: "gross", src: "close", t0: at(D0, "21:10"), t1: at(D0, "21:12"), ok: 0, c: "mislogin", s: "MIS 로그인" }] } }, c = G.appSheet(D, night, { ms: { st: "idle", p: null } });
    eq("마감 매출을 못 읽음: 마지막으로 왜 못 읽었는지까지", [c.head, (c.rows.find((x) => x.t === "까닭") || {}).x], ["오늘 마감 매출을 아직 못 읽었어요", `21:12 ${G.codeOf("mislogin").t}`]);
    const m = G.appSheet({ ...good, ...miss, gwRuns: { list: [{ id: 9, k: "gross", t0: at(D0, "09:24"), t1: at(D0, "09:25"), ok: 0, c: "vpn", s: "주소 열기" }] } }, at(D0, "09:40"), { ms: { st: "idle", p: null } }); ok("연결이 막힌 아침: 아직 안 들어온 자료도 같은 창에", m.k === "pre" && m.rows.some((x) => /안 들어온 자료/.test(x.t) && /매출/.test(x.x)), m); }
  { /* 아침에 어제 매출이 없음 + 매장 PC 화면이 멈춤: 첫 줄은 '무엇이 안 됐나'(어제 매출), 창은 까닭과 할 일. 발주 시간에는 보낼 준비가 먼저 */
    const D = (now) => ({ ...good, misAgent: { at: now - 6e4, ver: "1.19.2" }, gwDays: { days: { [y]: { menu: good.gwDays.days[y].menu, sets: good.gwDays.days[y].sets } } }, gwRuns: { list: [{ id: 9, k: "gross", t0: now - 9e5, t1: now - 8e5, ok: 0, c: "hang", s: "표를 기다림" }] } }), x = { ms: { st: "idle", p: null } }, f = (hm) => { const n = at(D0, hm), l = G.appLine(D(n), n, x), s = G.appSheet(D(n), n, x); return [l.st, s.head, /알림창/.test(s.do), s.rows.map((r) => r.t).join("|")]; };
    eq("10:05 어제 매출이 없고 PC 화면이 멈춤", f("10:05"), ["⚠ 어제 매출 못 읽음", "매장 PC 화면이 멈춤", true, "까닭|아직 안 들어온 자료"]); eq("12:30 발주 시간에는 보낼 준비가 먼저", f("12:30").slice(0, 2), ["⚠ 매장 PC 화면이 멈춤", "매장 PC 화면이 멈춤"]); }
  { /* 창을 열어 둔 사이 초만 바뀌는 글이 있으면 매초 본문을 새로 그려 고르던 글·읽던 자리가 끊김 */
    const mk = (s) => { const p = { date: D0, id: 5, at: NOW - 100e3, status: "running", startAt: NOW - 96e3, by: "a", n: 2 }; return JSON.stringify(G.appSheet({ ...live, misAgent: { at: NOW - 100e3, mode: "ondemand", ver: "1.19.2" }, misPush: p }, NOW + s * 1e3, { ms: { st: "run", p }, slow: { t: "평소 21초, 지금 1분 40초째", w: "1분 40초", stuck: 1 } }).rows); }, off = (s) => { const p = { date: D0, id: 5, at: NOW - 100e3, status: "pending", n: 2 }; return JSON.stringify(G.appSheet({ ...live, misAgent: { at: NOW - 3 * 3600e3, mode: "ondemand" }, misPush: p }, NOW + s * 1e3, { ms: { st: "wait", p } }).rows); };
    eq("초가 바뀌어도 창 본문은 그대로(분이 바뀔 때만)", [mk(0) === mk(3), off(0) === off(3), /1분 전/.test(mk(0)), /보낸 때/.test(off(0))], [true, true, true, true]); }
  { const pre = (now) => G.appSheet({ ...good, misAgent: { at: now - 6e4 }, gwRuns: { list: [{ id: 9, k: "gross", t0: now - 4e5, t1: now - 3e5, ok: 0, c: "gwlogin", s: "GW" }] } }, now, { ms: { st: "idle", p: null } }), a = pre(at(D0, "09:40")), b = pre(at(D0, "13:30")); ok("이른 아침에는 '급하면 MIS에 직접'을 안 붙임 · 점심 뒤에는 붙임", a.k === "pre" && /\[저장\]을 눌러 주세요$/.test(a.do) && /급하면 MIS에 직접 넣어 주세요$/.test(b.do), [a.do, b.do]); }
  eq("확장이 옛 판", st({}, NOW, { minVer: "2.0.0" }), ["ver", "매장 PC 확장이 옛 판", ""]); eq("일요일에는 PC 신호를 재촉하지 않음", st({ misAgent: { at: at("2027-03-14", "13:00") - 5 * 3600e3 }, gwDays: { days: { "2027-03-13": Object.fromEntries(["gross", "menu", "sets"].map((k) => [k, { at: at("2027-03-14", "09:21"), n: 1 }])) } }, misOrderScan: { to: "2027-03-13", days: 1 }, misRecvScan: { to: "2027-03-13", days: 1 }, misXferScan: { to: "2027-03-14", days: 1 } }, at("2027-03-14", "13:00"))[0], "");
}

{ /* 폰 자리(390px 폰의 카드 안쪽 153px · 360px 폰 138px): 두 줄이 되면 카드가 커지므로 한 줄에 들어가는 글을 고름 */
  const okP = push({ "시험 감자": "3", "시험 면": "2" }), say = (p, m, D, now, room) => line(p, { ...m, o: { room: room || 153, ...((m || {}).o || {}) } }, D, now).st, big = { saved: 28, total: 28 }, fit = (s) => G.appW(s) <= 153;
  eq("끝남: 몇 개까지 한 줄 (몇 초는 창에)", say({ ...okP, ...big }), "✓ 12:59 저장 완료 28/28개"); eq("알릴 것이 있으면 시각 대신 그 수", say({ ...okP, ...big, res: { adopt: ["가"], dlg: ["나"] } }), "✓ 저장 완료 · 알릴 것 2개");
  eq("일부만 · 취소 · 끊김", [say(E({ saved: 26, total: 28, code: "short", doneAt: NOW }), { st: "bad" }), say(E({ code: "cancel", saved: 26, total: 28, doneAt: NOW }), { st: "bad" }), say(E({ unsure: 1, code: "hang", doneAt: NOW }), { st: "bad" }), say(E({ unsure: 1, code: "unsure", saved: 26, total: 28, doneAt: NOW }), { st: "bad" })], ["⚠ 26/28개만 저장 · 확인 2개", "⏹ 전송 취소 · 26개는 들어감", "⚠ 어디까지 들어갔는지 모름", "⚠ 26/28개 저장 · 2개는 모름"]);
  const all = Object.keys(G.CODES).filter((k) => k && k !== "cancel").map((k) => [k, say(E({ code: k, doneAt: NOW }), { st: "bad" })]); eq("까닭은 모두 한 줄에, 잘리지 않은 말로", all.filter(([, t]) => !fit(t) || /…/.test(t)), []);
  const P = (m) => ({ date: D0, id: 9, at: NOW - 5e3, status: "pending", n: 2, ...m }), sl = { t: "평소 21초, 지금 1분 40초째", w: "1분 40초", stuck: 1 }; eq("멈춤: 얼마나 됐는지까지 (평소 시간은 창에)", say(P({ status: "running" }), { st: "run", o: { slow: sl } }), "멈춘 것 같아요 · 1분 40초째");
  const F = { n: 28, same: 28, diff: [], miss: [], extra: [] }, F2 = { ...F, same: 27, diff: [{ name: "가", app: 2, mis: 1 }] }, af = [{ name: "가", app: 1, mis: 0 }], y = { misPush: { date: "2027-03-09", id: 77, at: at("2027-03-09", "14:00"), status: "error", code: "gwlogin", doneAt: at("2027-03-09", "14:02") } }, idle = (D, now) => G.appLine({ ...live, ...D }, now || NOW, { room: 138, ms: { st: "idle", p: null } }).st;
  const xs = [138, 153].flatMap((room) => [[okP], [{ ...okP, ...big }], [{ ...okP, ...big, res: { adopt: ["가"], zero: ["나"], dlg: ["다"] } }], [okP, { o: { after: af } }], [okP, { o: { after: af } }, {}, at(D0, "15:00")], [okP, { o: { fin: F } }], [okP, { o: { fin: F2 } }], [{ ...okP, mode: "check", chk: F }], [{ ...okP, mode: "check", chk: F2 }],
    [P(), { st: "run" }], [P({ at: NOW - 46e3 }), { st: "run" }], [P(), { st: "wait" }, { misAgent: { at: NOW - 5 * 3600e3 } }], [P({ status: "cancel" }), { st: "run" }], [P({ status: "running" }), { st: "run", o: { slow: { ...sl, stuck: 0 } } }], [P({ status: "running" }), { st: "bad", stale: true }], [E({ saved: 26, total: 28, unsure: 1, code: "hang" }), { st: "bad" }], [E({ saved: 28, total: 28, code: "mismatch" }), { st: "bad" }], [E({ mode: "check", code: "vpn" }), { st: "bad" }]]
    .map(([p, m, D, now]) => [room, say(p, m, D, now, room)])).concat([y, { misAgent: { at: NOW - 13 * 3600e3 } }, { misAgent: {} }, {}].map((D) => [138, idle(D)]));
  eq("어느 상태든 360px 폰에서도 한 줄", xs.filter(([room, t]) => !t || G.appW(t) > room), []); eq("앱이 잰 글 폭이 있으면 그것으로", line(okP, { o: { room: 100, wide: (s) => s.length } }).st, "✓ 12:59 저장 완료 2/2개 · 30초");
}

// ---------- 7. 결과 창: 까닭 · 할 일 · 남은 시간 · 단추 ----------
{
  const sh = (p, m, D, now, o) => G.appSheet({ ...live, ...D, misPush: p }, now || NOW, { ms: { st: "bad", p, ...m }, ...o }), t = (s) => s.rows.map((r) => r.t).join("|"), ER = Object.keys(G.CODES).filter((k) => k !== "cancel");
  ER.forEach((k) => { const s = sh(E({ code: k, doneAt: NOW })); ok(`${k}: 까닭과 할 일이 있음`, s.head.includes(G.codeOf(k).t) && s.do.length > 5 && s.left === 90, s); });
  ok("MIS 가 안 열리는데 'MIS 에 직접 넣기'라고 하지 않음", !/급하면 MIS에 직접 넣기/.test(sh(E({ code: "vpn", doneAt: NOW })).do) && /다른 PC에서 MIS가 열리면/.test(sh(E({ code: "vpn", doneAt: NOW })).do), sh(E({ code: "vpn", doneAt: NOW })).do);
  ok("마감 직전 연결이 끊겼으면 다른 PC나 전화로", /마감 5분 전/.test(sh(E({ code: "vpn", doneAt: NOW }), {}, {}, at(D0, "14:25")).do) && /전화/.test(sh(E({ code: "vpn", doneAt: NOW }), {}, {}, at(D0, "14:25")).do) && /MIS에 직접 넣는 것이 안전/.test(sh(E({ code: "popup", doneAt: NOW }), {}, {}, at(D0, "14:25")).do));
  const half = sh(E({ saved: 1, total: 2, code: "short", doneAt: NOW, text: "x", res: { miss: ["시험 면 2"] } })); eq("일부만: 다시 보내면 어떻게 되는지를 할 일에", [half.again, half.copy, half.do, t(half)], [1, 1, "[다시 보내기]를 누르면 남은 것만 넣어요. 또 멈추면 MIS에 직접 넣어 주세요", "안 들어간 품목 1개"]); { const h = sh(E({ saved: 1, total: 2, code: "vpn", doneAt: NOW, text: "x", res: { miss: ["시험 면 2"] } })); eq("할 일이 다른 말이면 따로 한 줄", [t(h), /것만/.test(h.do)], ["안 들어간 품목 1개|다시 보내면", false]); }
  const no = sh(E({ saved: 1, total: 2, code: "short", doneAt: NOW, res: { miss: ["시험, 면 2"], dlg: ["주문할 수 없는 품목입니다"] } })); ok("MIS가 안 받은 품목이면 다시 보내라고만 하지 않음", /다시 보내도 같을 수/.test(no.do) && !/다시 보내면/.test(t(no)), no); eq("이름에 쉼표가 있어도 안 쪼갬", no.rows.find((x) => /안 들어간/.test(x.t)).x, "시험, 면 2");
  const over = sh(E({ saved: 1, total: 2, code: "mismatch", doneAt: NOW, res: { miss: ["시험 면 앱2/MIS0"], dlg: ["주문 가능 수량을 넘었습니다"] } })); ok("'수량을 넘었습니다'도 MIS가 안 받은 것", /다시 보내도 같을 수/.test(over.do), over.do);
  const ng = sh(E({ saved: 1, total: 2, code: "nogroup", doneAt: NOW, res: { miss: ["시험 면 2 못 찾음"] } })); ok("MIS에 없는 품목: 다시 보내면 들어간다고 하지 않음", !/다시 보내면/.test(t(ng)) && /MIS에서 직접/.test(ng.do), ng);
  const us = sh(E({ saved: 1, total: 3, code: "unsure", unsure: 1, doneAt: NOW, res: { miss: ["시험 면 2 저장 확인 못 함", "시험 감자 3 저장 확인 못 함"] } })); eq("확인 못 한 것을 '안 들어감'이라고 하지 않고, 같은 말을 두 번 안 함", us.rows.map((x) => x.t), ["", "확인할 품목 2개"]);
  const two = sh(E({ saved: 0, total: 2, code: "short", doneAt: NOW, res: { miss: ["시험 감자 3", "시험 면 2"] } })); eq("여럿이면 한 줄에 하나씩", two.rows.find((x) => /안 들어간/.test(x.t)).x, "시험 감자 3\n시험 면 2");
  eq("마감이 지났으면 [다시 보내기] 없음", sh(E({ code: "popup", doneAt: NOW }), {}, {}, at(D0, "14:40")).again, 0);
  eq("옛 결과 글에서도 품목을 뽑음", G.appMiss("⚠ 확인 필요\n[가그룹] 시험 면 앱 2 / MIS 1\n[나그룹] 시험 오일 앱 3 / MIS 저장 확인 못 함 (다시)\n가그룹: 1/2개 저장"), ["시험 면 (앱 2 · MIS 1)", "시험 오일 (앱 3 · MIS 확인 못 함)"]);
  const st = sh(E({ text: "⏹ 전송 취소함", saved: 1, total: 2, doneAt: NOW }), { cancelled: true }, { misKnown: { date: D0, at: NOW, q: { 900001: 3 } } }); eq("취소 창", [st.head, st.lv, st.again, st.rows[0]], ["13:00 전송을 취소했어요 · 2개 중 1개는 MIS에 들어감", 0, 1, { t: "MIS에 이미 들어간 품목 1개", x: "시험 감자 3" }]);
  const okS = sh(push({ "시험 감자": "3" }, { res: { zero: ["시험 오일 2 → 0"], adopt: ["시험 감자 앱 3 → MIS 5"], keep: ["남의 품목 1"], late: ["시험 면 2 → 4"], dlg: ["단종 예정 품목이에요"] } }), { st: "ok" }); eq("저장 완료 창: 지운 것·따라간 것·그대로 둔 것·안내창·보내는 사이 바뀐 것", [okS.lv, okS.do, okS.rows.length, okS.rows.every((r) => r.t && r.x), /보내는 사이/.test(t(okS))], [0, "", 5, true, true]);
  const w = sh({ date: D0, id: 9, at: NOW - 6e5, status: "pending", n: 2 }, { st: "wait" }, { misAgent: { at: NOW - 5 * 3600e3 } }); ok("PC 꺼짐: 마지막 신호 · 언제까지 기다리나 · 목록 복사", w.copy === 1 && /마지막 신호/.test(t(w)) && /켜지면/.test(t(w)) && w.left === 90, w); const late = sh({ date: D0, id: 9, at: at(D0, "14:19"), status: "pending", n: 2 }, { st: "wait" }, { misAgent: { at: at(D0, "09:00") } }, at(D0, "14:22")); ok("마감 12분 안이면 직접 넣으라고", /직접/.test(late.do) && late.left === 8, late);
  const F2 = { at: at(D0, "14:33"), n: 2, same: 1, diff: [{ name: "가", app: 2, mis: 1 }], miss: [], extra: [] }, f = sh(push({ "시험 감자": "3" }), { st: "ok" }, {}, at(D0, "15:00"), { fin: F2 }); ok("최종 대조가 다르면 전화로", /전화/.test(f.do) && f.head === "MIS 최종 주문과 1개가 달라요" && /수량이 다른 품목 1개/.test(t(f)), f);
  const past = G.appSheet({ ...live, misPush: { date: "2027-03-09", id: 7, at: at("2027-03-09", "14:00"), doneAt: at("2027-03-09", "14:02"), status: "error", code: "gwlogin", saved: 1, total: 2 } }, NOW, { ms: { st: "idle", p: null } }); eq("어제 실패 창", [past.head, past.seen, past.again], [`어제 14:02 전송 · ${G.codeOf("gwlogin").t} · 2개 중 1개 저장`, 1, 0]);
  const off = G.appSheet({ misAgent: { at: NOW - 3 * 3600e3 } }, NOW, { ms: { st: "idle", p: null } }); ok("보내기 전 PC 신호 없음 창", off.k === "pcoff" && off.do && off.left === 90 && off.copy === 1, off);
  const ck = (now, c) => sh({ ...push({ "시험 감자": "3" }), mode: "check", chk: c || F2 }, { st: "ok" }, {}, now); eq("대조 창: 마감 전이면 '최종'이라고 안 하고 다시 보낼 수 있음", [ck(NOW).head, ck(NOW).again], ["MIS와 다른 품목 1개", 1]); eq("대조가 모두 같을 때", [ck(NOW, { ...F2, same: 2, diff: [] }).head, ck(NOW, { ...F2, same: 2, diff: [] }).again], ["MIS와 2개 모두 같아요", 0]);
  const c3 = ck(at(D0, "15:00")); ok("마감 뒤 대조가 다르면 다시 보내라고 하지 않고 전화로", c3.again === 0 && /전화/.test(c3.do) && !/다시 보내기/.test(c3.do), c3);
  const cf = sh(E({ mode: "check", code: "vpn", doneAt: NOW, prev: { id: 1, status: "done", doneAt: NOW - 6e5, saved: 2, total: 2 } })); ok("대조를 못 했을 때 앞 전송은 그대로라고", /대조하지 못했어요/.test(cf.head) && /그대로/.test(cf.do) && !cf.again, cf);
}

// ---------- 8. 지난 전송 · 상황판 ----------
{
  const y = "2027-03-09", D = { ["gwPush." + y]: { list: [{ id: 5, at: at(y, "13:00"), doneAt: at(y, "13:00") + 21e3, st: "done", saved: 9, total: 9 }, { id: 6, at: at(y, "13:10"), doneAt: at(y, "13:11"), st: "error", code: "gwlogin", saved: 3, total: 9, text: "x" }] }, gwRuns: { list: [{ id: 5, k: "push", t0: 1, t1: at(y, "13:00"), ok: 1 }, { id: 2, k: "push", t0: at("2027-03-08", "13:00"), t1: at("2027-03-08", "13:01"), ok: 1, n: 7, m: 7 }, { id: 3, k: "gross", t0: 1, t1: at("2027-03-08", "10:00"), ok: 1 }] }, misPush: push({ "시험 감자": "3" }, { id: 8 }) }, h = G.appHist(D, NOW);
  eq("지난 전송: 새것이 앞 · 같은 전송은 한 번 · 기록이 없던 날은 실행 기록에서", h.map((r) => [r.d, r.t, r.s, r.text]), [[D0, "12:59", "ok", "2/2개 저장 · 30초"], [y, "13:11", "bad", `${G.codeOf("gwlogin").t} · 3/9개 저장`], [y, "13:00", "ok", "9/9개 저장 · 21초"], ["2027-03-08", "13:01", "ok", "7/7개 저장 · 1분"]]); eq("많아야 몇 줄", G.appHist(D, NOW, 2).length, 2); eq("빈 기록", G.appHist({}, NOW), []);
  const H = G.appHealth({ ...live, forecast: { "2027-03-05": { act: "100" } }, gwDays: { days: { "2027-03-05": { gross: { at: at("2027-03-06", "09:00"), n: 1 } } } } }, at(D0, "09:30")), r = (k) => H.rows.find((x) => x.k === k); eq("나흘 끊긴 매출은 아침에도 빨강", r("gross").s, "bad"); eq("0줄 조회는 초록이 아님", G.appHealth({ ...live, misXferScan: { to: D0, at: NOW, days: 0 } }, NOW).rows.find((x) => x.k === "xfer").s === "ok", false);
  ok("점 색은 앱이 아는 것만", H.rows.every((x) => /^(ok|warn|bad|none)$/.test(x.s) && x.t && x.v), H.rows); eq("이름은 앱이 쓰던 말", ["pc", "gross", "xfer"].map((k) => r(k).t), ["매장 PC 연결", "실제 매출", "이동현황"]); ok("점수", H.score >= 0 && H.score <= 100 && H.line.length > 3); const B = G.appHealth({ ...live, misPush: E({ code: "gwlogin", at: NOW - 3 * 3600e3, doneAt: NOW - 3 * 3600e3 + 6e4 }) }, NOW), bp = B.rows.find((x) => x.k === "push"); ok("실패로 끝난 전송: 까닭을 말하고 '지금 몇 분째'는 안 붙임", bp.s === "bad" && bp.sub.includes(G.codeOf("gwlogin").t) && !/째/.test(bp.sub + B.line) && B.line.includes(G.codeOf("gwlogin").t), [bp, B.line]);
  eq("아직 때가 아닌 줄은 초록이 아니라 회색", G.appHealth(live, at(D0, "07:30")).H.rows.filter((x) => x.s === "wait").map((x) => G.appHealth(live, at(D0, "07:30")).rows.find((y) => y.k === x.k).s).filter((x) => x !== "none"), []); ok("그런 줄이 정말 있음", G.health(live, at(D0, "07:30"), {}).rows.some((x) => x.s === "wait"));
  eq("막았을 것: 지난 7일만", G.appLock({ [D0]: { "misPush|pc": 2, "input.*|phone": 1 }, "2027-03-01": { "misPush|pc": 50 } }, NOW), { n: 3, rows: [{ t: "발주 전송", n: 2 }, { t: "재고·발주 수량", n: 1 }] });
}
{ /* 할 일 글: 공통 표는 알림·확장에서도 쓰려고 '…[저장]'·'…직접 넣기'로 짧게 끝남 → 폰에서는 문장마다 존댓말로 */
  const end = (t) => String(t).split(/\.\s+/).filter((x) => x && !/요\.?$/.test(x.replace(/\s*\([^)]*\)$/, ""))), bad = new Set(), at0 = (l) => at(D0, "14:30") - l * 60e3;
  Object.keys(G.CODES).filter(Boolean).forEach((c) => [90, 10, -5].forEach((l) => { const now = at0(l), p = { date: D0, id: now - 6e4, at: now - 6e4, startAt: now - 5e4, doneAt: now - 1e4, status: "error", code: c, text: "x" }; end(G.appSheet({ ...live, misAgent: { at: now - 6e4 }, misPush: p }, now, { ms: { st: "bad", p } }).do).forEach((x) => bad.add(`${c}: ${x}`)); }));
  ["off", "late", "stuck", "stale"].forEach((k, i) => [90, 10, -5].forEach((l) => { const now = at0(l), p = { date: D0, id: now - 9e5, at: now - 9e5, startAt: i ? now - 8e5 : 0, status: i > 1 ? "running" : "pending" }; end(G.appSheet({ misAgent: { at: i ? now - 6e4 : now - 9e6 }, misPush: p }, now, { ms: { st: i === 2 ? "run" : "bad", p, stale: i !== 2 }, ...(i === 2 ? { slow: { t: "x", stuck: 1 } } : {}) }).do).forEach((x) => bad.add(`${k}: ${x}`)); }));
  Object.keys(G.CODES).filter(Boolean).forEach((c) => [1, 2, 3, 4].forEach((n) => { const now = at(D0, "11:00"), run = Array.from({ length: n }, (_, i) => ({ id: i + 1, k: "gross", t0: now - 3e6 + i * 1e5, t1: now - 3e6 + i * 1e5 + 5e4, ok: 0, c, s: "x" })); G.appHealth({ ...live, misAgent: { at: now - 6e4 }, gwRuns: { list: run } }, now).rows.forEach((r) => end(r.do || "").forEach((x) => bad.add(`${r.k}/${c}: ${x}`))); }));
  eq("할 일은 문장마다 '요'로 끝남", [...bad].slice(0, 8), []); const D = (c, l) => { const now = at0(l || 90), p = { date: D0, id: now - 6e4, at: now - 6e4, startAt: now - 5e4, doneAt: now - 1e4, status: "error", code: c }; return G.appSheet({ ...live, misPush: p }, now, { ms: { st: "bad", p } }).do; };
  eq("단추 이름 뒤 조사까지 자연스럽게", [D("gwlogin"), D("noitems"), D("script")], ["매장 PC 확장(GW Agent) 설정에 GW 아이디·비밀번호를 새로 넣고 [저장]을 눌러 주세요. 급하면 MIS에 직접 넣어 주세요", "발주 화면에서 오늘 수량을 확인하고 [다시 보내기]를 눌러 주세요", "인터넷이 잠깐 끊긴 것 같아요. [다시 보내기]를 누르고, 또 멈추면 MIS에 직접 넣어 주세요"]);
}
{ /* 상황판의 할 일: 실제로 해 본 번수만 말함(두 번 실패했는데 '3번'이라고 하던 것) · 프로그램을 고쳐야 하는 일이면 KM이 할 일(찍어 보내기)까지 */
  const now = at(D0, "10:20"), H = (c, n) => G.appHealth({ ...live, misAgent: { at: now - 6e4 }, forecast: { "2027-03-08": { act: "100" } }, gwRuns: { list: Array.from({ length: n }, (_, i) => ({ id: i + 1, k: "gross", t0: at(D0, "08:20") + i * 35 * 6e4, t1: at(D0, "08:21") + i * 35 * 6e4, ok: 0, c, s: "x" })) } }, now).rows.find((x) => x.k === "gross").do;
  eq("스스로 해 본 번수", [H("store", 2), H("empty", 3)].map((x) => (/스스로 (\d)번 해 봤지만/.exec(x) || [x])[1]), ["2", "3"]); ok("스스로 하기를 그만둔 일이면 횟수가 적어도 사람에게", /스스로 2번 해 봤지만/.test(G.advice("partial", { n: 2, stop: 1 })) && /스스로 다시 읽어요/.test(G.advice("partial", { n: 2 })), [G.advice("partial", { n: 2, stop: 1 }), G.advice("partial", { n: 2 })]); ok("MIS 화면이 바뀜: 찍어 보내라고", /프로그램을 고쳐야 해요\. 이 화면을 찍어 보내 주세요$/.test(H("screen", 2)), H("screen", 2));
}
{ /* 앱이 보내는 수집·재고 요청은 서버의 모양 검사(salesBad)를 모두 지나야 함 — 12/31 실사재고등록(stockreg)이 '모르는 종류'로 막힐 뻔함 */
  const q = (kind, m) => ({ id: NOW, at: NOW, status: "pending", kind, from: D0, to: D0, ...m });
  eq("앱이 보내는 종류", ["gross", "menu", "sets", "orders", "ordtoday", "recv", "xfer", "linecheck", "hour", "ledger", "scout", "stockscout", "stockreg"].map((k) => G.salesBad(q(k, k === "stockreg" ? { ym: "2027-03", from: undefined } : {}), NOW)).filter(Boolean), []);
  const need = (key, value, a) => G.lockNeed({ action: a || "set", key, value, patch: value }, null); eq("MIS 재고를 쓰는 요청과 그 값은 잠금을 켜면 등록한 기기만 · 읽기만 하는 요청은 그대로", [need("salesPush", q("stockreg")), need("salesPush", { also: { stockreg: { at: NOW } } }, "merge"), need("invPush", { rows: [] }), need("salesPush", q("gross")), need("salesPush", { status: "running", by: "t" }, "merge")], [["phone", "helper"], ["phone", "helper"], ["phone", "helper"], [], []]);
}
{ // 14:20 자동 전송이 멈춘 까닭 (1/2)
  const d = "2026-11-18", now = G.atK(d, 14 * 60 + 21), D = { gwAuto: { day: d, at: now - 30e3, st: "hold", why: "확인할 품목 2개", n: 5, hold: [{ n: "가지", q: 30, why: "지난 최대 4보다 많음" }, { n: "옛품목", q: 1, why: "안 쓰는 품목" }] } }, v = { ms: { st: "idle", p: null }, room: 999 };
  const l = G.appLine(D, now, v), s = G.appSheet(D, now, v); ok("자동 전송 멈춤 줄", l.k === "auto" && /확인 2개/.test(l.st) && l.cls === "bad" && l.tap === 1, l); ok("자동 전송 까닭 창", s.rows.length === 2 && s.rows[0].x === "지난 최대 4보다 많음" && s.again === 1, s);
  ok("그 뒤 보내면 사라짐", G.autoHeld({ ...D, misPush: { date: d, at: now } }, d) === null); ok("다음 날 사라짐", G.autoHeld(D, "2026-11-19") === null); ok("끄기", G.autoOn({}) && !G.autoOn({ gwAutoCfg: { off: 1 } }));
}
done("폰 화면의 GW 판단");
