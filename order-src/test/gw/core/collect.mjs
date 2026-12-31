// 자료 읽기 규칙: 빈 결과 가리기 · 겹친 줄 · 덮어쓰기 지키기 · 기간 · 평소 범위 · 화면 모양 · 확정 시각
import { G, ok, eq, done, at } from "./_gwc.mjs";
const V = (...a) => { const v = G.verdict(...a); return v.ok ? (v.none ? "없음" : "됨") : v.code; };
// ---------- 빈 결과 ----------
eq("줄이 있으면 됨", V("rows", 12), "됨"); eq("끝을 못 봄", V("timeout", 0), "slow"); eq("요청이 끝났는데 표가 그대로", V("same", 0), "empty"); eq("오류 답·로그인 화면", [V("error", 0), V("login", 5)], ["session", "session"]);
eq("있던 자료가 0줄", V("none", 0, { prev: 40, span: 1 }), "empty"); eq("긴 기간이 통째로 0줄", V("none", 0, { span: 15 }), "empty"); eq("하루 0줄(휴무)", V("none", 0, { span: 1 }), "없음"); eq("이틀 0줄", V("none", 0, { span: 2 }), "없음");
// ---------- 겹친 줄 ----------
{ const z = G.dedupe([{ code: "1", qty: 2, v: "가" }, { code: "1", qty: 2, v: "가" }, { code: "1", qty: 2, v: "나" }, { code: "1", qty: 3, v: "가" }], ["code", "qty", "v"]); eq("똑같은 줄만 뺌", [z.rows.length, z.dup], [3, 1]); }
eq("줄 차례가 달라도 같은 자료", G.rowsSig([{ a: 1 }, { a: 2 }], ["a"]), G.rowsSig([{ a: 2 }, { a: 1 }], ["a"]));
// ---------- 덮어쓰기 ----------
const mk = (n, from) => Array.from({ length: n }, (_, i) => ({ code: String((from || 0) + i), qty: 1 })), act = (p, n, o) => G.guardDay(p, n, o).act;
eq("처음 쓰기 · 늘어남 · 조금 줄어듦", [act([], mk(5)), act(mk(20), mk(25)), act(mk(20), mk(18))], ["write", "write", "write"]);
eq("통째로 빔 · 크게 줄어듦", [act(mk(20), []), act(mk(20), mk(9)), act(mk(3), [])], ["hold", "hold", "hold"]); eq("작은 날 두 줄 줄어듦은 받음", act(mk(4), mk(2)), "write");
{ const n = mk(9), sig = G.rowsSig(n, ["code", "qty"]); eq("두 번 읽어 같으면 바꿈", [act(mk(20), n, { sig }), act(mk(20), n, { sig, hold: sig }), act(mk(20), n, { sig, hold: "다른것" })], ["hold", "write", "hold"]); }
eq("바뀐 것 없음", act(mk(20), mk(20), { sig: "a", prevSig: "a" }), "same"); ok("까닭 글", /20줄 가운데 11줄이 안 보임/.test(G.guardDay(mk(20), mk(9)).why), G.guardDay(mk(20), mk(9)).why);
// ---------- 기간 ----------
const f = "2026-11-01", t = "2026-11-15", all = G.days(f, t);
ok("다 왔음", G.covers(f, t, all).ok); ok("하루 이틀 빠짐은 괜찮음", G.covers(f, t, all.slice(2)).ok); ok("시작 날짜가 안 먹힘", !G.covers(f, t, all.slice(-3)).ok, G.covers(f, t, all.slice(-3))); ok("범위 밖", !G.covers(f, t, ["2026-10-30", ...all]).ok); ok("짧은 기간은 안 따짐", G.covers(f, "2026-11-03", ["2026-11-03"]).ok);
// ---------- 평소 범위 ----------
const hist = {}; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
G.days("2026-08-01", "2026-11-19").forEach((d) => { const w = G.dow(d), base = w === 0 || w === 6 ? 9e6 : 4e6, gross = base * (0.8 + rnd() * 0.4), cust = Math.round(gross / 26000 * (0.95 + rnd() * 0.1)); hist[d] = { gross, total: gross * (0.8 + rnd() * 0.03), net: gross * 0.76, cust, menuQ: Math.round(cust * (2.4 + rnd() * 0.3)), menuN: 120 + Math.round(rnd() * 20) }; });
const L = G.learnRel(hist, "2026-11-20"); eq("요일마다 배움", Object.keys(L.g).length, 7);
let fa = 0; const days = G.days("2026-10-01", "2026-11-19"); days.forEach((d) => { if (G.odd(d, hist[d], G.learnRel(hist, d)).length) fa++; }); ok("정상 날 헛경보 5% 안", fa / days.length <= 0.05, `${fa}/${days.length}`);
const bad = (d, x) => G.odd(d, { ...hist[d], ...x }, L).map((o) => o.k), one = "2026-11-18", h = hist[one];
ok("두 배로 겹친 메뉴", bad(one, { menuQ: h.menuQ * 2 }).includes("qc")); ok("열이 밀려 Total 이 Gross", bad(one, { total: h.gross * 1.3 }).includes("tg")); ok("자릿수 틀린 Gross", bad(one, { gross: h.gross * 10 }).includes("gross")); ok("메뉴가 분류 이름만(가짓수 급감)", bad(one, { menuN: 9 }).includes("menuN")); ok("메뉴 반만 옴", bad(one, { menuQ: h.menuQ * 0.4 }).includes("qc"));
ok("이상한 글은 쉬운 말", /평소/.test(G.odd(one, { ...h, gross: h.gross * 10 }, L).pop().say), G.odd(one, { ...h, gross: h.gross * 10 }, L).pop().say); eq("자료가 적으면 안 따짐", G.odd(one, h, G.learnRel({ [one]: h }, "2026-11-19")), []);
// 기준이 바뀐 때(새 POS 등): 사흘 뒤부터 새 기준으로 배워 헛경보가 이어지지 않음
{ const H2 = {}; G.days("2026-09-01", "2026-11-19").forEach((d) => { H2[d] = { ...hist[d], menuQ: Math.round(hist[d].menuQ * (d >= "2026-11-01" ? 0.45 : 1)) }; }); const hitD = G.days("2026-10-01", "2026-11-19").filter((d) => G.odd(d, H2[d], G.learnRel(H2, d)).length); eq("기준이 바뀐 사흘만 알림", hitD, ["2026-11-01", "2026-11-02", "2026-11-03"]); eq("바뀐 번 수", G.learnRel(H2, "2026-11-20").shift.qc, 1);
  const one2 = { ...H2 }; one2["2026-10-10"] = { ...H2["2026-10-10"], menuQ: H2["2026-10-10"].menuQ * 2 }; ok("하루짜리 오류는 기준에 안 섞임", !G.learnRel(one2, "2026-10-20").shift.qc && G.odd("2026-10-10", one2["2026-10-10"], G.learnRel(one2, "2026-10-10")).length > 0); }
eq("앞 날 자료가 그대로 들어옴", G.odd(one, { ...h, gross: hist["2026-11-17"].gross }, L, { "2026-11-17": hist["2026-11-17"] }).map((o) => o.k).includes("same"), true); ok("칸이 밀려 Total = Gross", bad(one, { total: h.gross }).includes("over"));
ok("점장이 크게 예상한 날(연휴)은 요일 평소와 달라도 정상", !G.odd(one, { gross: h.gross * 6, fc: h.gross * 5 }, { g: L.g }).length && G.odd(one, { gross: h.gross * 6, fc: h.gross }, { g: L.g }).length === 1);
eq("아래 범위가 0보다 작아지지 않음", Object.keys(L).filter((k) => Array.isArray(L[k])).every((k) => L[k][0] > 0), true);
// ---------- 화면 모양 ----------
const cols = [{ field: "CD_ITEM", title: "품목코드" }, { field: "NM_ITEM", title: "품목명" }, { field: "QT_ORDER", title: "발주수량" }], need = { code: /품목코드|CD_ITEM/, qty: /수량|QT_/ };
const p1 = G.print(cols, need), p2 = G.print([cols[2], cols[0], cols[1]], need), p3 = G.print([cols[0], cols[1], { field: "QT_X", title: "주문량" }, { field: "NEW", title: "비고" }], need), p4 = G.print(cols.slice(0, 2), need);
eq("칸 차례가 달라도 같은 화면", p1.h, p2.h); ok("칸 이름이 바뀌면 다른 화면", p1.h !== p3.h && /없어진 칸 발주수량/.test(G.printDiff(p1, p3)) && /새 칸 주문량, 비고/.test(G.printDiff(p1, p3)), G.printDiff(p1, p3)); eq("꼭 있어야 할 칸", [p1.miss, p4.miss], [[], ["qty"]]); eq("같으면 빈 글", G.printDiff(p1, p2), "");
// ---------- 확정 시각 ----------
const chk = Array.from({ length: 12 }, (_, i) => { const d = G.addDay("2026-11-01", i); return { day: d, night: i % 2 ? 100 : 95, final: 100, nAt: at(d, "21:11"), reads: [[at(d, "22:25"), 100]] }; }), s = G.settle(chk);
ok("늦은 비율·차이", s.n === 12 && s.late === 0.5 && Math.abs(s.avg - 0.05) < 1e-9, s); eq("이 시각이면 9할이 확정", s.at, "22:20"); eq("모르면 다음에 볼 시각", [G.settle(chk.map((e) => ({ ...e, reads: [] }))).at, G.settle(chk.map((e) => ({ ...e, reads: [] }))).try], ["", "22:20"]); eq("빈 기록", G.settle([]).late, null);
eq("종류 이름: 발주 대조도 우리말로", [G.kindT("check"), G.kindT("push")], ["MIS 발주 대조", "발주 전송"]);
done("자료 읽기");
