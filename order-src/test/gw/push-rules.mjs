// 발주 넣기 규칙(core 72_push.js)과, 여기서 같이 고친 20_order 의 reqBad 시험: 화면·시트 없이 규칙만. 자료는 모두 지어낸 것
// 사용: node order-src/test/gw/push-rules.mjs
import { load, ok, eq, done } from "./core/_gwc.mjs";
const G = load("00", "10", "20", "30", "72"), D = "2026-11-20", T = Date.parse("2026-11-20T03:00:00Z");

// ---------- 시트 답 가리기 (GA-24) ----------
for (const [name, j, want] of [["제대로 된 답", { ok: true, status: {} }, ""], ["ok 가 없는 옛 답", { data: {} }, ""], ["가게 키", { ok: false, auth: true, error: "가게 키가 필요해요" }, "auth"], ["등록 안 된 기기", { ok: false, lock: true, error: "등록한 폰에서만 할 수 있어요" }, "lock"],
  ["이 요청을 모르는 옛 서버", { ok: false, error: "알 수 없는 요청: claim" }, "old"], ["그 밖의 오류는 옛 서버로 보지 않음", { ok: false, error: "저장 중 오류가 났어요" }, "err"], ["답이 없음", null, "err"], ["목록이 옴", [], "err"], ["글이 옴", "<html>", "err"], ["상태 답의 lock 은 막힘이 아님", { ok: true, status: {}, lock: "on" }, ""]]) eq("시트 답 · " + name, G.sheetAns(j), want);

// ---------- 보낸 목록 읽기 ----------
const R = (items, zero) => G.req(D, Object.keys(items).map((c) => ({ code: c, q: items[c] })), zero), at = (o) => ({ ...o, _at: Object.fromEntries(Object.keys(o).map((k) => [k, T])) });
{ const r = R({ 900001: 5, 900002: 2 }, ["900003"]), st = { ...at(r), items: at(r.items) };
  eq("폰이 찍은 도장(_at)이 목록 안에 있어도 깨짐이 아님 (reqBad)", G.reqBad(st, D), ""); ok("  └ 도장은 그대로 둠 (받은 값을 안 바꿈)", st.items._at && st.items._at["900001"] === T);
  ok("  └ 도장이 있어도 수량이 바뀌면 깨짐", /깨짐/.test(G.reqBad({ ...st, items: { ...st.items, 900001: 50 } }, D))); ok("  └ 품목이 하나 빠져도 깨짐", /깨짐/.test(G.reqBad({ ...st, items: { 900001: 5, _at: { 900001: T } } }, D))); ok("  └ 지울 목록이 바뀌어도 깨짐", /깨짐/.test(G.reqBad({ ...st, zero: [] }, D)));
  eq("noAt: 안쪽까지 도장만 뺌", G.noAt({ a: 1, _at: { a: 1 }, b: { c: 2, _at: { c: 1 } }, d: [1, 2] }), { a: 1, b: { c: 2 }, d: [1, 2] });
  const P = (o) => ({ id: T, n: 2, req: { ...r, id: T }, ...o });
  eq("번호가 같은 목록 → 씀", G.reqOf(P()).req.items, r.items); eq("앞 전송의 목록이 남음(번호가 다름) → 안 씀", [G.reqOf(P({ id: T + 1 })).req, G.reqOf(P({ id: T + 1 })).mode], [null, ""]); ok("  └ 까닭이 있음", /앞 전송/.test(G.reqOf(P({ id: T + 1 })).old));
  eq("번호 없는 목록은 품목 수가 같을 때만", [!!G.reqOf(P({ req: r })).req, G.reqOf(P({ req: r, n: 3 })).req], [true, null]); eq("목록이 없으면 옛 폰", G.reqOf({ id: T, n: 3 }), { req: null, mode: "", old: "" });
  eq("대조 요청", G.reqOf(P({ mode: "check" })).mode, "check"); eq("목록 없이 대조라고만 옴 → 모름(?)", G.reqOf({ id: T, n: 2, mode: "check" }).mode, "?"); eq("옛 폰이 대조 표시 위에 새로 보냄(표시의 도장이 옛것) → 모름", G.reqOf(P({ req: r, mode: "check", _at: { id: T, mode: T - 5 } })).mode, "?"); }

// ---------- 품목 코드 (12/5 구매팀 공지) ----------
{ const m = { code: "900001", old: ["900091"], swap: { at: "2026-11-20", code: "900021" } };
  eq("바꾸는 날부터 새 코드 · 그 앞은 예전 코드", [G.itemCode(m, "2026-11-19"), G.itemCode(m, D)], ["900001", "900021"]); eq("같은 품목의 다른 코드들", [G.itemAlts(m, "2026-11-19"), G.itemAlts(m, D)], [["900091", "900021"], ["900001", "900091"]]); eq("코드가 없는 품목", [G.itemCode({ name: "마" }, D), G.itemAlts({ name: "마" }, D)], ["", []]); }

// ---------- 넣을 목록 ----------
const MS = [["가", "900001", "온세물류"], ["나", "900002", "온세물류"], ["다", "900003", "새싹농산"], ["라", "900004", "한성물산"], ["마", "", "온세물류"]].map(([name, code, vendor]) => ({ name, code, vendor })), list = (o) => G.pushList({ master: MS, day: D, ...o }), L = (s) => s.lines.map((l) => `${l.code}:${l.q}${l.z ? "z" : ""}`).join(",");
eq("옛 폰: 시트의 오늘 칸 · 0과 빈 칸은 뺌", L(list({ inp: { 가: { o: "5" }, 나: { o: "0" }, 다: { o: "" } } })), "900001:5"); eq("  └ 천 단위 쉼표도 읽음", list({ inp: { 가: { o: "1,200" } } }).lines[0].q, 1200);
eq("코드가 없거나 품목표에 없으면 따로 알림", list({ inp: { 마: { o: "4" }, 바: { o: "7" } } }).nocode, ["마 4", "바 7"]);
{ const K = { date: D, at: T, q: { 900001: 5, 900002: 2, 900003: 3 } };
  eq("칸을 비운 것은 0으로", L(list({ inp: { 가: { o: "5" }, 나: { o: "" } }, known: K })), "900001:5,900002:0z"); eq("칸째 지운 도장이 있어도 0으로", L(list({ inp: { 가: { o: "5" }, _at: { 다: T } }, known: K })), "900001:5,900003:0z"); eq("흔적 없이 사라진 칸은 안 지움", L(list({ inp: { 가: { o: "5" } }, known: K })), "900001:5");
  eq("넣으려다 확인 못 한 것(p)도 비우면 0으로", L(list({ inp: { 가: { o: "" } }, known: { date: D, q: {}, p: { 900001: 5 } } })), "900001:0z"); eq("어제 대조값은 안 씀", L(list({ inp: { 나: { o: "" } }, known: { ...K, date: "2026-11-19" } })), ""); eq("전에 넣은 품목의 업체는 살펴볼 곳", list({ inp: { 가: { o: "5" } }, known: K }).look, ["온세물류", "새싹농산"]); }
{ const r = R({ 900001: 5, 900002: 2 }, ["900003"]), s = list({ req: r, inp: { 가: { o: "8" }, 나: { o: "2" }, 라: { o: "4" } } });
  eq("새 폰: 보낸 목록과 지울 목록만", L(s), "900001:5,900002:2,900003:0z"); eq("  └ 보낸 뒤 앱에서 바뀐 것은 알림만", s.late, ["가 5→8", "라 0→4"]); eq("  └ 시트를 못 읽었으면(null) 바뀌었다고 하지 않음", list({ req: r, inp: null }).late, []);
  const M2 = MS.map((m) => (m.name === "가" ? { ...m, swap: { at: D, code: "900021" } } : m)); eq("폰과 여기의 코드가 달라도 같은 품목이면 바뀐 것이 아님", G.pushList({ master: M2, day: D, req: r, inp: { 가: { o: "5" }, 나: { o: "2" } } }).late, []); }
{ const two = MS.concat([{ name: "가(대)", code: "900001", vendor: "온세물류" }]); eq("같은 코드의 품목이 둘이면 더함", L(G.pushList({ master: two, day: D, inp: { 가: { o: "2" }, "가(대)": { o: "3" } } })), "900001:5"); }

// ---------- 지난 대조값 고르기 (N2) ----------
{ const a = { date: D, at: 10, q: { 1: 1 } }, b = { date: D, at: 20, q: { 1: 2 } }; eq("이 PC 것이 나중이면 그것", G.pushKnown(a, b, D).q, { 1: 2 }); eq("시트 것이 나중이거나 같으면 시트 것", [G.pushKnown(b, a, D).q, G.pushKnown(a, { ...b, at: 10 }, D).q], [{ 1: 2 }, { 1: 1 }]); eq("어제 것은 둘 다 버림", G.pushKnown({ ...a, date: "2026-11-19" }, { ...b, date: "2026-11-19" }, D), null); eq("시트에 없으면 이 PC 것", G.pushKnown(null, b, D).q, { 1: 2 }); }
{ const a = { date: D, at: 20, q: { 1: 5 }, p: { 2: 3 } }, b = { date: D, at: 10, q: { 1: 9, 2: 8, 3: 7 }, p: { 1: 4, 4: 6 }, u: { 5: 1 } }, r = G.pushKnown(a, b, D); /* 옛 스크립트는 안 연 그룹의 값을 지우고 적음 · 결과를 못 적고 끝난 전송은 이 PC에만 남음 */
  eq("같은 품목은 나중 것, 한쪽에만 있는 품목은 그대로 (어느 쪽이 나중이든)", [r, G.pushKnown(b, a, D).q], [{ date: D, at: 20, q: { 1: 5, 3: 7 }, p: { 2: 3, 4: 6 }, u: { 5: 1 } }, { 1: 5, 3: 7 }]); eq("  └ 원래 값은 안 바뀜", [a.q, b.q], [{ 1: 5 }, { 1: 9, 2: 8, 3: 7 }]); }

// 시트엔 '눌렀으나 모름'(p)뿐인데 이 PC는 같은 수량이 저장된 것을 봤으면 확인된 것: PC가 결과를 못 적고 꺼지면 서버가 나중에 일지로 적어 시트 것이 더 늦어 보임 (모르는 채로 두면 그 뒤 사람이 MIS에서 지운 0에 또 넣음)
{ const pc = { date: D, at: 10, q: { 1: 9, 2: 9, 3: 9 }, p: { 3: 9 } }, sh = { date: D, at: 60, q: { 2: 5 }, p: { 1: 9, 2: 9, 3: 9, 4: 9 } }, r = G.pushKnown(sh, pc, D);
  eq("이 PC가 저장을 확인한 수량은 확인된 것 · 이 PC도 모르면(3) 모름 · 처음 보는 것(4)도 모름", [r.q, r.p], [{ 1: 9, 2: 9 }, { 3: 9, 4: 9 }]); eq("  └ 수량이 다르면 시트 것", (({ q, p }) => [q, p])(G.pushKnown({ ...sh, p: { 1: 7 } }, { ...pc, q: { 1: 9 }, p: {} }, D)), [{ 2: 5 }, { 1: 7 }]); }
// b = 이 PC가 넣기 시작할 때의 시트 것. 시트가 그 품목에 대해 그때 그대로면 새 소식이 없는 것 → 이 PC가 그 뒤에 안 것이 맞음 (서버가 나중에 일지로 적으면 옛 값이 새 시각을 달고 나옴)
{ const b = { q: { 1: 5, 2: 5, 3: 5 } }, pc = { date: D, at: 10, q: { 1: 9, 2: 9, 3: 5 }, p: { 3: 7 }, s: { 4: 8 }, b }, r = G.pushKnown({ date: D, at: 60, q: { 1: 5, 2: 6, 3: 5 }, p: { 5: 1 } }, pc, D);
  eq("시트가 그대로인 품목은 이 PC 것(1) · 다른 PC가 바꾼 품목은 시트 것(2) · 눌렀으나 모름(3)과 읽은 수량(4)도 남음", [r.q, r.p, r.s], [{ 1: 9, 2: 6, 3: 5 }, { 3: 7, 5: 1 }, { 4: 8 }]); eq("  └ 이 PC에 적은 것(b)은 밖으로 안 나감", ["b" in r, "b" in G.pushKnown(null, pc, D)], [false, false]); }
// s = MIS에서 읽었으나 앱이 그 값을 따라갔는지 아직 못 본 수량
{ const pc = { date: D, at: 10, q: { 1: 5 }, s: { 1: 8, 2: 8, 3: 8 }, b: { q: { 1: 5 } } }, r = G.pushKnown({ date: D, at: 60, q: { 1: 5, 3: 4 }, p: { 4: 1 } }, pc, D); eq("읽은 수량(s)은 시트가 더 늦어도 남음 · 그 뒤 다시 맞춰졌으면(3) 버림", r.s, { 1: 8, 2: 8 }); eq("  └ 그 뒤 눌렀으면 버림 · 없으면 칸도 없음", [G.pushKnown({ date: D, at: 60, q: { 1: 5 }, p: { 1: 6 } }, { ...pc, s: { 1: 8 } }, D).s, "s" in G.pushKnown({ date: D, at: 60, q: {} }, { date: D, at: 10, q: {} }, D)], [undefined, false]); }

// ---------- MIS 표 읽기 ----------
eq("같은 코드의 여러 줄은 합 · 고칠 줄은 수량이 든 첫 줄", (({ i, q, all }) => ({ i, q, all }))(G.misSum([{ CD_ITEM: "1", QT_ORDER: 0 }, { CD_ITEM: "2", QT_ORDER: 9 }, { CD_ITEM: "1", QT_ORDER: "3" }, { CD_ITEM: "1", QT_ORDER: 2 }])["1"]), { i: 2, q: 5, all: [[0, 0], [2, 3], [3, 2]] });
eq("수량 칸의 여러 모양", ["5", 5, "1,200", "5 EA", "", null, undefined, "0.0"].map(G.misQ), [5, 5, 1200, 5, 0, 0, 0, 0]); eq("빈 코드 줄은 건너뜀", Object.keys(G.misSum([{ CD_ITEM: null, QT_ORDER: 3 }, { CD_ITEM: "undefined", QT_ORDER: 3 }, { CD_ITEM: " 7 ", QT_ORDER: 3 }])), ["7"]);

// ---------- 주문그룹 하나에서 할 일 ----------
{ const rows = [{ CD_ITEM: "900001", NM_ITEM: "가", QT_ORDER: 5 }, { CD_ITEM: "900002", NM_ITEM: "나", QT_ORDER: 9 }, { CD_ITEM: "777", NM_ITEM: "남의것", QT_ORDER: 4 }], S = list({ inp: { 가: { o: "8" }, 나: { o: "2" } }, known: { date: D, q: { 900001: 5, 900002: 2 } } }), wait = Object.fromEntries(S.lines.map((l) => [l.code, l])), g = G.pushGroup({ rows, g: "온세물류", S, wait, seen: {} });
  eq("앱에서 바꾼 것(5→8)은 넣음", g.todo.map((t) => [t.code, t.q, t.set]), [["900001", 8, [[0, 8]]]]); eq("사람이 MIS에서 고친 것(9)은 따라감", g.follow.map((f) => [f.code, f.m]), [["900002", 9]]); eq("앱에 없는 품목은 그대로", g.keep.map((k) => [k.name, k.m]), [["남의것", 4]]);
  const g2 = G.pushGroup({ rows, g: "새싹농산", S, wait, seen: { 900001: "온세물류" } }); eq("다른 그룹에서 이미 다룬 코드는 안 건드리고 알림", [g2.todo.length, g2.twin.map((t) => t.code)], [0, ["900001"]]); }

// 읽어 둔 수량(s)과 지금 MIS 가 다르면 그 뒤에 사람이 또 고친 것 → 앱에서 고친 값이 있어도 MIS를 따라감 (지난번에 맞은 값으로 돌아왔어도)
{ const at = (m, known, app = "9", x = {}) => { const S = list({ inp: { 가: { o: app, ...x } }, known: { date: D, q: {}, ...known } }), g = G.pushGroup({ rows: [{ CD_ITEM: "900001", NM_ITEM: "가", QT_ORDER: m }], g: "온세물류", S, wait: Object.fromEntries(S.lines.map((l) => [l.code, l])), seen: {} }); return g.todo.length ? "넣음 " + g.todo[0].q : g.follow.length ? "따라감 " + g.follow[0].m : "그대로"; }, s = { 900001: 8 };
  eq("읽었던 8을 사람이 0으로 · 지난번에 맞은 5로 되돌림 → 따라감", [at(0, { s }), at(5, { q: { 900001: 5 }, s })], ["따라감 0", "따라감 5"]); eq("  └ 읽은 그대로면 예전처럼: 앱이 아직 안 따라간 것이라 따라감 · 앱도 같으면 그대로", [at(8, { q: { 900001: 5 }, s }), at(8, { s }, "8")], ["따라감 8", "그대로"]);
  eq("  └ 읽어 둔 것이 없으면 예전처럼", [at(0, {}), at(5, { q: { 900001: 5 } })], ["넣음 9", "넣음 9"]); eq("  └ 앱이 이미 따라간 칸이면 그 값으로", at(3, { s }, "3", { mis: 1, _at: { o: 7, mis: 7 } }), "그대로"); }

// ---------- MIS를 따라온 앱 칸 ----------
// MIS를 따라간 뒤 사람이 안 건드린 칸(led): 수량과 '따라감' 표시의 도장이 같음
{ const fol = (o, t = 101) => ({ o: String(o || ""), mis: 1, _at: { o: t, mis: t } }), hand = (o) => ({ o: String(o), mis: 1, _at: { o: 900, mis: 101 } }), at = (inp, m, x = {}) => { const S = list({ inp, ...x }), g = G.pushGroup({ rows: [{ CD_ITEM: "900001", NM_ITEM: "가", QT_ORDER: m }], g: "온세물류", S, wait: Object.fromEntries(S.lines.map((l) => [l.code, l])), seen: {} }); return g.todo.length ? "넣음 " + g.todo[0].q : g.follow.length ? "따라감 " + g.follow[0].m : g.clash.length ? "물어봄" : g.left.length ? "남김" : "그대로"; }, KN = (q, p) => ({ known: { date: D, q: { 900001: q }, ...(p ? { p: { 900001: p } } : {}) } }), RQ = (items, zero = []) => ({ req: { id: 1, day: D, n: Object.keys(items).length, items, zero } });
  eq("따라간 값이 곧 '마지막으로 맞은 값' (창이 죽어 대조값을 못 남겼어도)", [at({ 가: fol(3) }, 0), at({ 가: fol(3) }, 3), at({ 가: fol(3) }, 5), at({ 가: fol(9) }, 5, KN(5)), at({ 가: fol(9) }, 6, KN(5, 6))], ["따라감 0", "그대로", "따라감 5", "따라감 5", "따라감 6"]);
  eq("  └ 0을 따라간 빈칸도: 사람이 MIS에 다시 넣은 5를 0으로 안 바꿈", [at({ 가: fol(0) }, 5, KN(5)), list({ inp: { 가: fol(0) }, ...KN(5) }).lines.length], ["따라감 5", 0]);
  eq("사람이 그 뒤 앱에서 고친 칸 · 도장 없는 옛 표시는 예전처럼", [at({ 가: hand(8) }, 3, KN(3)), at({ 가: { o: "8", mis: 1 } }, 3, KN(3)), at({ 가: { o: "3", mis: 1, _at: { o: 50 } } }, 0)], ["넣음 8", "넣음 8", "넣음 3"]);
  eq("따라가기 전에 만든 목록(8)으로는 사람이 고친 3을 안 덮음 · 지울 목록이어도", [at({ 가: fol(3) }, 3, RQ({ 900001: 8 })), at({ 가: fol(3) }, 3, { ...RQ({ 900001: 8 }), ...KN(3) }), at({ 가: fol(3) }, 3, { ...RQ({ 900002: 1 }, ["900001"]), ...KN(3) }), at({ 가: fol(3) }, 3, RQ({ 900002: 1 }))], ["따라감 3", "따라감 3", "따라감 3", "따라감 3"]);
  eq("  └ 앱도 사람이 바꾼 것이면 예전처럼 물어봄 · 보낸 그대로 넣음", [at({ 가: hand(4) }, 3, RQ({ 900001: 8 })), at({ 가: hand(4) }, 3, { ...RQ({ 900001: 8 }), ...KN(3) })], ["물어봄", "넣음 8"]); eq("  └ 따라간 칸은 '보낸 뒤 앱에서 바뀜' 목록에서 뺌", [list({ inp: { 가: fol(3), 나: { o: "4" } }, ...RQ({ 900001: 8, 900002: 2 }) }).late], [["나 2→4"]]); }
eq("도장은 읽은 칸보다 하나만 뒤 (그 뒤에 사람이 고친 것을 안 덮게)", G.adoptPatch({ 가: 9 }, { 가: { o: "5", _at: { o: 100 } } }), { 가: { o: "9", mis: 1, _at: { o: 101, mis: 101 } } }); eq("도장이 없는 옛 칸·빈칸은 1 (그새 사람이 적은 것이 이김)", [G.adoptPatch({ 가: 0 }, { 가: { o: "5" } }), G.adoptPatch({ 가: 3 }, {})], [{ 가: { o: "", mis: 1, _at: { o: 1, mis: 1 } } }, { 가: { o: "3", mis: 1, _at: { o: 1, mis: 1 } } }]); eq("칸째 지운 도장이 있던 품목", G.adoptPatch({ 가: 3 }, { _at: { 가: 50 } }), { 가: { o: "3", mis: 1, _at: { o: 1, mis: 1 } }, _at: { 가: 51 } });

// ---------- 매장 · 주문일 · 줄 견주기 ----------
eq("다른 매장 코드", G.pushStore([{ f: "CD_STORE", v: "1345001" }], "1345090", "수원"), "1345001"); eq("우리 매장이 하나라도 보이면 괜찮음", G.pushStore([{ f: "CD_STORE", v: "1345001" }, { f: "X", v: "1345090" }], "1345090", "수원"), ""); eq("매장 칸이 아닌 코드는 모름", G.pushStore([{ f: "CD_CUST", v: "1345001" }], "1345090", "수원"), "");
eq("주문일 칸이 어제", G.pushDate([{ f: "DT_ORDER", v: "2026-11-19" }], D), "2026-11-19"); eq("오늘이거나 칸이 둘이면 말하지 않음", [G.pushDate([{ f: "DT_ORDER", v: "20261120" }], D), G.pushDate([{ f: "DT_ORDER", v: "20261101" }, { f: "ORDER_DT", v: "20261130" }], D)], ["", ""]);
eq("제목으로 칸 찾기 · 단가는 단위가 아님", G.pushCols([{ field: "A", title: "단가" }, { field: "B", title: "단위" }, { field: "C", title: "입고예정일" }]), { unit: "B", come: "C" }); eq("제목이 없으면 칸 이름으로", G.pushCols([{ field: "NM_UNIT" }, { field: "DT_GI" }]), { unit: "NM_UNIT", come: "DT_GI" }); eq("모르면 빈 글", G.pushCols([{ field: "X1", title: "비고" }]), { unit: "", come: "" });
{ const F = { unit: "U", come: "C" }; eq("단위·입고일이 바뀜", G.rowDiff({ U: "EA", C: "20261122" }, { U: "BOX", C: "2026-11-24" }, D, F), ["단위 EA→BOX", "입고일 11/22→11/24"]); eq("같은 날의 다른 꼴 · 한쪽이 빈 것은 말하지 않음", G.rowDiff({ U: "", C: "20261122" }, { U: "BOX", C: "2026-11-22" }, D, F), []); }

// ---------- 까닭 · 결과 글 ----------
eq("로그인이 먼저, 그다음 마감", [G.code(G.pushWhy(["주문 가능 시간이 아닙니다", "세션이 만료되었습니다"])), G.code(G.pushWhy(["주문 가능 시간이 아닙니다"])), G.pushWhy(["단위를 확인하세요"])], ["mislogin", "deadline", ""]);
{ const c = G.resCut({ miss: Array.from({ length: 60 }, (_, i) => `품목${i} ` + "가".repeat(90)).concat(["같음", "같음"]), warn: [null, "", "하나"], 모르는칸: ["x"] }); ok("칸마다 40개 · 60자 · 모르는 칸은 버림 · 빈 칸도 []", c.miss.length === 40 && c.miss.every((t) => t.length <= 60) && c.warn.length === 1 && !("모르는칸" in c) && G.RES_K.every((k) => Array.isArray(c[k])), c.miss[0]); }
done("발주 넣기 규칙(72)");
