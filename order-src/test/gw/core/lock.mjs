// 보내기 잠금 규칙 시험: 표 없는 사람이 발주에 닿는 칸을 못 쓰는지 · 지금 쓰는 길은 모두 되는지 · 비밀번호 맞히기 막기. 자료는 지어낸 것
import { G, ok, eq, done, at } from "./_gwc.mjs";
const D = "2026-10-15", now = at(D, "13:00"), id = now, cur = { date: D, id, at: now, status: "running", by: "aaa" }, L = (b, who, c) => G.lockOk(b, who, c === undefined ? cur : c), S = (key, value, more) => ({ action: "set", key, value, ...more }), M = (key, patch, more) => ({ action: "merge", key, patch, ...more });
// ---------- 표 없는 사람 ----------
const evil = { "전송 요청": S("misPush", { date: D, id: id + 1, at: now, status: "pending" }), "취소": M("misPush", { status: "cancel" }), "저장 완료 지어내기": S("misPush", { ...cur, status: "done", saved: 3, total: 3 }), "합쳐서 지어내기": M("misPush", { status: "done", saved: 3 }), "결과 글 붙이기": M("misPush", { status: "error", saved: 3 }), "맡기": { action: "claim", key: "misPush", by: "zzz" }, "오늘 수량": M("input." + D, { "가": { o: "99" } }), "수량 통째로": S("input." + D, {}), "품목표": S("master.order", { rows: [] }), "대조값": S("misKnown", { date: D, q: {} }), "비밀번호 바꾸기": S("btnLock", { salt: "x", hash: "y" }), "되돌리기": { action: "restore", date: D }, "덧붙이기": { action: "append", key: "input." + D, item: 1 }, "GW 기록": S("gwRuns", { list: [] }), "GW 기억": M("gwLearn", {}) };
Object.keys(evil).forEach((k) => ok("표 없이 못 함: " + k, !L(evil[k], ""), evil[k]));
eq("모르는 자격도 못 함", Object.keys(evil).filter((k) => L(evil[k], "guest")), []);
// ---------- 지금 쓰는 길 ----------
ok("폰: 전송 · 취소 · 수량 · 품목표 · 비밀번호", [S("misPush", { date: D, id: id + 1, status: "pending" }), M("misPush", { status: "cancel" }), S("misPush", { ...cur, status: "cancel" }), M("input." + D, { a: { o: "1" } }), S("master.order", {}), S("btnLock", {}), { action: "restore", date: D }].every((b) => L(b, "phone")));
ok("매장 PC: 맡기 · 결과 · 대조값 · 수량 따라오기", [{ action: "claim", key: "misPush", by: "aaa" }, M("misPush", { status: "done", saved: 3 }, { if: { id, by: "aaa" } }), S("misKnown", {}), M("input." + D, { a: { o: "1", mis: 1 } })].every((b) => L(b, "pc")));
ok("매장 PC 는 전송을 새로 못 만듦", !L(S("misPush", { date: D, id: id + 1, status: "pending" }), "pc") && !L(S("master.order", {}), "pc") && !L({ action: "restore", date: D }, "pc"));
ok("확장(표 없음): 같은 전송의 멈춤 글", L(S("misPush", { ...cur, status: "error", text: "창이 닫힘" }), "") && L(M("misPush", { status: "error", text: "멈춤", doneAt: now }), "")); ok("확장: 다른 전송의 멈춤 글은 안 됨", !L(S("misPush", { ...cur, id: id - 5, status: "error", text: "x" }), ""));
ok("수집·신호·메모는 그대로", ["misAgent", "gwDiag", "salesPush", "daySnap." + D, "misOrder." + D, "boardMemo", "plSuwon", "onhand", "hrStatus", "nowSales"].every((k) => L(M(k, { a: 1 }), "")));
// ---------- 수집 요청 모양 ----------
const sp = { id: now, at: now, status: "pending", src: "pc-hour", kind: "now", also: { sets: { today: 1 }, menu: {} } }; eq("정상 요청", G.salesBad(sp, now), ""); eq("결과 쓰기·비우기는 안 봄", [G.salesBad({ status: "done" }, now), G.salesBad(null, now)], ["", ""]);
eq("이상한 요청", [G.salesBad({ ...sp, kind: "rm" }, now), G.salesBad({ ...sp, id: "x" }, now), G.salesBad({ ...sp, id: now - DAY2() }, now), G.salesBad({ ...sp, from: "어제" }, now), G.salesBad({ ...sp, from: "2020-01-01", to: D }, now), G.salesBad({ ...sp, also: { evil: 1 } }, now), G.salesBad("x", now)], ["모르는 종류", "시각이 이상함", "시각이 이상함", "날짜가 이상함", "기간이 너무 김", "모르는 종류", "모양이 이상함"]);
function DAY2() { return 2 * 864e5; }
eq("서버·클라우드가 내는 요청도 통과", [G.healReq([{ k: "recv", from: D, to: D }, { k: "gross", from: D, to: D }], null, now), { id: now, at: now, status: "pending", src: "srv-ordtoday", kind: "ordtoday", from: D, to: D }].map((v) => G.salesBad(v, now)), ["", ""]);
// ---------- 비밀번호 맞히기 ----------
const t5 = [0, 1, 2, 3, 4].map((i) => now + i * 60e3); eq("다섯 번 틀리면 30분 쉼", [G.pinGate(t5.slice(0, 4), now + 5 * 60e3).ok, G.pinGate(t5, now + 5 * 60e3).ok, G.pinGate(t5, now + 33 * 60e3).ok, G.pinGate(t5, now + 35 * 60e3).ok], [true, false, false, true]);
eq("띄엄띄엄 틀린 것은 괜찮음", G.pinGate([0, 9, 18, 27, 36].map((m) => now + m * 60e3), now + 37 * 60e3).ok, true); eq("틀린 적 없음", G.pinGate(null, now), { ok: true, wait: 0 });
{ let tries = [], hit = 0; for (let t = 0; t < 24 * 60; t++) { const x = now + t * 60e3; for (let j = 0; j < 20; j++) if (G.pinGate(tries, x).ok) { tries = tries.filter((y) => x - y < 40 * 60e3).concat(x); hit++; } } ok("하루 내내 두드려도 250번 못 넘김 (4자리 1만 가지의 2.5% 아래)", hit <= 250, hit); }
ok("매장 PC: 맡은 전송을 안 넣고 돌려놓기는 됨 · 조건 없이는 안 됨", L(M("misPush", { status: "pending", by: null, startAt: null }, { if: { id, by: "aaa" } }), "pc") && !L(M("misPush", { status: "pending", by: null, startAt: null }), "pc") && !L(M("misPush", { status: "pending", by: null }, { if: { id, by: "aaa" } }), ""));
eq("배운 것을 통째로 지우기는 등록한 폰·도우미만", ["phone", "helper", "pc", ""].map((w) => L({ action: "set", key: "gwLearn", value: null }, w)), [true, true, false, false]);
eq("서버만 쓰는 칸은 등록한 폰도 못 씀", ["gwRuns", "gwDays", "gwLearn", "gwLock", "gwPush." + D].map((k) => ["phone", "pc", "helper", ""].filter((w) => L(M(k, { a: 1 }), w)).length), [0, 0, 0, 0, 0]);
done("보내기 잠금");
