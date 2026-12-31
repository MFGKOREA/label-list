// 발주 넣기(mis.js) 시험: 가짜 MIS 화면에서 mis.js 를 그대로 돌려 '이 상황에서 무엇을 넣고 무엇을 알리나'를 봄. 자료는 모두 지어낸 것
//  12/31 점검에서 '지금 코드가 이렇게 한다'로 확인했던 것(말없이 빠짐 · 두 번 넣음 · 9999 그대로 저장 …)이 모두 바른 결과로 뒤집혔는지
// 사용: node order-src/test/gw/push-fill.mjs · 고치기 전 코드로: GW_PUSH_DIR=폴더 node …
import { mergeCells, bench, sendOf, clock, dayOf, Mis, ITEMS, MASTER, GWC, ok, eq, done } from "./push-lab.mjs";
const cl = (o) => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));
const J = JSON.stringify, A3 = { 가: { o: "5" }, 나: { o: "2" }, 다: { o: "3" } }, CLK = clock(), D = dayOf(CLK), T0 = CLK.now(), res = (r) => (r && r.res) || {}, pr = (r) => res(r).print || {}, has = (a, re) => (a || []).some((t) => re.test(t));
const sent = (items, o) => sendOf(D, T0 - 5000, items, o), all = (b) => b.mis.line.map((x) => x.q).join(","), KN = (q, more) => ({ q, ...more });

// ---------- ① 보낸 그대로 넣기 ----------
{ const b = bench({ inp: { ...A3, 가: { o: "8" } } }), r = await b.fill(sent({ 가: 5, 나: 2, 다: 3 }));
  ok("보낸 뒤 앱에서 바꾼 수량(가 5→8)은 안 넣음 · 보낸 5를 넣음", b.mis.q("900001") === 5 && r.ok, all(b)); ok("  └ 바뀐 품목을 결과에 알림(late)", has(res(r).late, /^가 5→8$/), res(r).late); }
{ const b = bench({ inp: { ...A3, 라: { o: "4" } } }), r = await b.fill(sent({ 가: 5, 나: 2, 다: 3 })); ok("보낸 뒤 앱에 더 적은 품목(라)은 안 넣고 알림", r.ok && b.mis.q("900004") === 0 && has(res(r).late, /^라 0→4$/), res(r).late); }
{ const p = sent({ 가: 5, 나: 2 }); p.req.items["900001"] = 50; const b = bench({ inp: A3 }), r = await b.fill(p); ok("보낸 목록이 깨짐 → 아무것도 안 넣음", !r.ok && b.saves() === 0, r.text); ok("  └ 까닭을 글과 code(badreq)로", r.code === "badreq" && GWC.code(r.text) === "badreq" && /깨/.test(r.text), [r.code, r.text]); }
{ const p = sent({ 가: 5 }); p.req = GWC.req("2026-11-19", [{ code: "900001", q: 5 }]); p.req.id = p.id; const b = bench({ inp: A3 }), r = await b.fill(p); ok("어제 목록이면 아무것도 안 넣음 (code date)", !r.ok && b.saves() === 0 && r.code === "date" && GWC.code(r.text) === "date", [r.code, r.text]); }
{ const p = sent({ 가: 5, 나: 2, 다: 3 }); p._at = { id: p.id, status: p.id }; p.req._at = { h: p.id, n: p.id }; p.req.items._at = { 900001: p.id }; p.req.names._at = { 900001: p.id }; const b = bench({ inp: { 가: { o: "1" } } }), r = await b.fill(p); ok("폰이 찍은 도장(_at)이 목록 안에 있어도 그대로 넣음", r.ok && all(b) === "5,2,3,0", [r.text, all(b)]); }
{ const p = sent({ 가: 50, 나: 20 }); p.id += 9000; p.n = 3; const b = bench({ inp: A3 }), r = await b.fill(p); ok("옛 폰이 새로 보냈는데 앞 전송의 목록이 남아 있음 → 그 목록을 안 쓰고 지금 앱 칸", r.ok && all(b) === "5,2,3,0", all(b)); ok("  └ 까닭을 알림", has(res(r).warn, /목록/), res(r).warn); }
{ const F = { o: "4", mis: 1, _at: { o: 7, mis: 7 } }, old = (n) => ({ date: D, id: T0 - 5000, at: T0 - 5000, status: "pending", n }), run = async (n, inp) => (await bench({ inp }).fill(old(n))), w = (r) => has(res(r).warn, /보냈는데/);
  ok("옛 폰: 보낸 개수와 앱 칸 수가 다르면 알림 · 같으면 말 없음", w(await run(4, A3)) && w(await run(2, A3)) && !w(await run(3, A3))); /* 앞 전송에서 MIS를 따라간 칸(라)을 옛 폰이 아직 모르는 것은 정상 */
  ok("  └ 차이가 MIS를 따라간 칸 때문이면 말 없음 · 그보다 더 다르면 알림", !w(await run(3, { ...A3, 라: F })) && !w(await run(4, { ...A3, 라: F })) && !w(await run(4, { ...A3, 라: { ...F, o: "" } })) && w(await run(2, { ...A3, 라: F })) && w(await run(5, { ...A3, 라: F })) && w(await run(5, { ...A3, 라: { ...F, o: "" } }))); }
{ const p = sent({ 가: 50, 나: 20, 다: 1 }, { noId: 1 }); p.n = 3; p.mode = "check"; p._at = { id: p.id, mode: p.id - 60000, status: p.id }; const b = bench({ inp: A3 }), r = await b.fill(p); ok("대조인지 전송인지 알 수 없는 요청 → 아무것도 안 넣고 다시 눌러 달라고 함", !r.ok && b.saves() === 0 && r.code === "badreq", [r.code, r.text]); }
{ const b = bench({ inp: { 가: { o: "5" }, 나: { o: "" } }, known: KN({ 900001: 5, 900002: 2, 900003: 3 }) }); b.mis.line.forEach((x, i) => { x.q = [5, 2, 3, 0][i]; }); const r = await b.fill(sent({ 가: 5 }, { zero: ["나"] }));
  ok("보낸 지움 목록(zero)에 있는 나만 0으로 · 말이 없던 다는 그대로", r.ok && all(b) === "5,0,3,0", all(b)); ok("  └ 지운 것과 남은 것을 나눠 알림", has(res(r).zero, /나/) && has(res(r).left, /다 3/), res(r)); }
{ const p = { date: D, id: T0, at: T0, status: "pending", n: 5 }, b = bench({ inp: A3 }), r = await b.fill(p); ok("옛 폰이 보낸 개수(5)와 시트(3)가 다르면 알리기만 함 (N4)", r.ok && all(b) === "5,2,3,0" && has(res(r).warn, /5개.*3개/), res(r).warn); }

// ---------- 말없이 빠지던 것 (mis_checks 1) ----------
const M2 = MASTER.concat([{ name: "마", code: "", vendor: "온세물류" }]);
{ const b = bench({ inp: { ...A3, 바: { o: "7" }, 마: { o: "4" } }, master: M2 }), r = await b.fill(); ok("품목표에 없거나 코드가 빈 품목 → 나머지는 넣되 '모두 저장'이라 하지 않음", !r.ok && all(b) === "5,2,3,0" && /바 7/.test(r.text) && /마 4/.test(r.text) && r.code === "nocode" && GWC.code(r.text) === "nocode", [r.code, r.text]); ok("  └ res.nocode", has(res(r).nocode, /바 7/) && has(res(r).nocode, /마 4/), res(r).nocode); }
{ const b = bench({ inp: { ...A3, 마: { o: "4" } }, master: M2 }), r = await b.fill(sent({ 가: 5, 나: 2, 다: 3, 마: 4 }, { master: M2 })); ok("새 폰: 코드 없는 품목은 보낼 때 사람이 이미 봤으므로 저장 완료 + 알림", r.ok && has(res(r).nocode, /마/), [r.text, res(r).nocode]); }

// ---------- 지난 대조값 (mis_checks 2 · 3, UP-29, G1 · G4 · G5) ----------
{ const b = bench({ inp: A3 }); await b.fill(); /* 결과를 시트에 못 적음 = misKnown 없음 */ b.db["input." + D].가 = { o: "8" }; const r = await b.fill(); ok("앞 전송의 기록이 시트에 안 남았어도 이 PC가 기억 → 앱에서 고친 8을 넣음", r.ok && b.mis.q("900001") === 8 && !(r.adopt || {}).가, [all(b), r.adopt]); }
{ const b = bench({ inp: { 가: { o: "5" } }, known: KN({ 900001: 5, 900002: 2, 900003: 3 }) }); b.mis.line.forEach((x, i) => { x.q = [5, 2, 3, 0][i]; }); const r = await b.fill(); ok("앱 칸이 흔적 없이 사라짐(옛 사본) → MIS 발주를 지우지 않음", all(b) === "5,2,3,0" && b.saves() === 0, all(b)); ok("  └ 남아 있다고 알림(left)", has(res(r).left, /나 2/) && has(res(r).left, /다 3/), res(r).left); }
{ const b = bench({ inp: { 가: { o: "5" }, 나: { o: "" }, 다: { o: "", mis: 0 } }, known: KN({ 900001: 5, 900002: 2, 900003: 3 }) }); b.mis.line.forEach((x, i) => { x.q = [5, 2, 3, 0][i]; }); const r = await b.fill(); ok("옛 폰: 칸을 비운 것은 0으로 (예전 그대로)", r.ok && all(b) === "5,0,0,0" && /0으로/.test(r.text), [all(b), r.text]); }
{ const b = bench({ inp: { 가: { o: "5" }, _at: { 라: T0 - 1000 } }, known: KN({ 900001: 5, 900004: 6 }) }); b.mis.hand("900001", 5); b.mis.hand("900004", 6); const r = await b.fill(); ok("지운 품목만 있는 업체(한성물산)의 그룹도 열어 0으로 (G1)", r.ok && b.mis.q("900004") === 0, [all(b), r.text]); }
{ const b = bench({ inp: { 가: { o: "5" } }, known: KN({ 900001: 5, 900004: 6 }) }); b.mis.hand("900001", 5); b.mis.hand("900004", 6); const r = await b.fill(); ok("그 그룹 칸이 흔적 없이 사라졌으면 그대로 두고 알림", b.mis.q("900004") === 6 && has(res(r).left, /라 6/), [all(b), res(r).left]); }
{ const b = bench({ inp: { 가: { o: "5" } }, known: KN({ 900003: 3, 900004: 6 }) }), r = await b.fill(sent({ 가: 5 })); ok("이번에 안 연 그룹의 대조값을 잊지 않음 (N2)", (r.known || {})["900004"] === 6 || (b.mis.q("900004") === 0 && (r.known || {})["900004"] === 0), r.known); }
{ const two = async (sheet, local) => { const b = bench({ inp: { ...A3, 가: { o: "8" } }, known: KN({ 900001: sheet[0], 900002: 0 }, { at: T0 - sheet[1] }), scr: { ls: { gwKnown: JSON.stringify({ date: D, at: T0 - local[1], q: { 900001: local[0], 900003: 0 } }) } } }); b.mis.hand("900001", 3); const r = await b.fill(sent({ 가: 8, 나: 2, 다: 3 })); return [b.mis.q("900001"), r.ok]; };
  eq("PC 두 대: 다른 PC가 나중에 넣은 것(3)이 시트에 있으면 이 PC의 옛 기록(5)에 속지 않고 앱에서 고친 8을 넣음", await two([3, 6e4], [5, 36e5]), [8, true]);
  eq("  └ 이 PC의 것이 나중이면 이 PC 것 · 둘 다 아닌 값이면 사람이 MIS에서 고친 것 → 안 덮음", [await two([5, 36e5], [3, 6e4]), await two([5, 6e4], [3, 36e5])], [[8, true], [3, true]]); }
{ const b = bench({ inp: A3, misOpt: { save: "dead" } }); const r1 = await b.fill(); b.mis.dead = false; b.mis.save = "ok"; b.db.misKnown = { date: D, at: T0, q: r1.known, u: r1.unsure }; const r = await b.fill(); ok("저장됐는지 모르고 끝난 것(p)은 다음 전송이 앱 값을 넣음", !r1.ok && r.ok && all(b) === "5,2,3,0", [r1.text, all(b)]); }
{ const b = bench({ inp: { ...A3, 가: { o: "8" } }, known: KN({ 900001: 5 }) }); b.mis.hand("900001", 9); const r = await b.fill(sent({ 가: 5, 나: 2, 다: 3 })); ok("MIS도 앱도 그새 바뀜(가: 보냄 5 · 앱 8 · MIS 9) → MIS를 안 덮고, 앱 칸도 안 덮고, 완료라 하지 않음", !r.ok && b.mis.q("900001") === 9 && !(r.adopt || {}).가 && (r.known || {})["900001"] !== 9, [all(b), r.adopt, r.known, r.text]); }
{ const b = bench({ inp: A3, known: KN({ 900001: 5 }) }); b.mis.hand("900001", 9); const r = await b.fill(sent({ 가: 5, 나: 2, 다: 3 })); ok("사람이 MIS에서 고친 칸(9)은 안 덮고 앱을 맞춤", r.ok && b.mis.q("900001") === 9 && r.adopt.가 === 9 && r.saved === 3 && has(res(r).adopt, /^가 5→9$/), [all(b), r.adopt, res(r).adopt]); }
// 넣는 사이에 사람이 앱에서 또 고침 (무작위 시험이 찾은 것). cell = 그때 앱 칸 · at = 그 글이 뜰 때 · lat = 시트가 답하는 데 걸리는 시간 · how: fail 못 적음 · hang 답이 없음 · none 옛 자동 대기(적어 주는 함수가 없음)
const during = async (cell, { at = /온세물류 저장 중/, lat = 400, how = "", from = { o: "5", _at: { o: T0 - 9e4 } }, k = 5 } = {}) => {
  const k0 = "input." + D, puts = [], b = bench({ inp: { ...A3, 가: from }, known: KN(k == null ? {} : { 900001: k }) }); b.mis.hand("900001", 9); const was = b.W.__misProg;
  b.W.__misProg = (m, x) => { was(m, x); if (cell && at.test(m)) { b.db[k0] = mergeCells(b.db[k0], { 가: cell }); cell = null; } };
  if (how !== "none") b.W.__misAdopt = async (patch) => { puts.push(cl(patch)); await b.clk.sleep(how === "hang" ? 9e8 : lat); if (how === "fail") return null; b.db[k0] = mergeCells(b.db[k0], patch); return cl(b.db[k0]); };
  const t = b.clk.now(), r = { cells: {}, known: {}, kn: { q: {} }, kn0: { q: {} }, ...(await b.fill()) }; return { b, r, puts, ms: b.clk.now() - t, app: () => b.db[k0].가.o }; /* 앞의 빈 칸들: 고치기 전 코드에서도 끝까지 돌며 ✗ 로 세게 */
};
{ const { b, r, app } = await during({ o: "8", _at: { o: T0 + 500 } }); ok("넣는 사이 앱에서 또 고침(가: 5 → 8, MIS는 사람이 9) → 둘 다 그대로 두고 물어봄", !r.ok && r.code === "mismatch" && b.mis.q("900001") === 9 && app() === "8" && !("가" in r.adopt) && !("가" in r.cells) && /가 앱 8 \/ MIS 9/.test(r.text) && has(res(r).miss, /가 앱8\/MIS9/) && !has(res(r).adopt, /가/), [r.code, app(), r.adopt, r.text]);
  ok("  └ '맞춰진 값'으로 안 적고 저장한 수에도 안 셈(3개 중 2개) → 다음 전송이 사람이 MIS에서 고친 9를 안 덮음", r.known["900001"] === 5 && r.saved === 2 && r.total === 3 && (JSON.parse(b.pg.ls.gwKnown).q["900001"] === 5), [r.known, r.saved]); b.db.misKnown = r.kn; const q = await b.fill(); ok("  └ 다시 보내면 MIS(9)를 따라감", q.ok && b.mis.q("900001") === 9 && q.adopt.가 === 9 && app() === "9", [q.text, q.adopt, app()]); }
{ const { b, r, app } = await during({ o: "8", _at: { o: T0 + 9e5 } }, { at: /새싹농산 저장 중/ }); ok("MIS를 따라온 뒤에 사람이 앱에서 고침(9 → 8) → 사람이 정한 것: 저장 완료 · 맞춰진 값 9", r.ok && r.known["900001"] === 9 && app() === "8", [r.text, r.known, app()]); b.db.misKnown = r.kn; const q = await b.fill(); ok("  └ 다시 보내면 8을 넣음", q.ok && b.mis.q("900001") === 8, [all(b), q.text]); }
{ const a = await during(null), z = bench({ inp: A3 }), t = z.clk.now(); await z.fill(); const plain = z.clk.now() - t; ok("앱 칸이 그대로면 바로 따라감 · 맞춰진 값 9 · 결과에 다시 실을 칸 없음", a.r.ok && a.r.adopt.가 === 9 && a.app() === "9" && a.r.known["900001"] === 9 && !Object.keys(a.r.cells).length, [a.r.adopt, a.r.known, a.r.cells]); ok("  └ 넣는 일과 같이 가서 더 안 기다림 · 한 번만 적음", a.puts.length === 1 && a.ms <= plain, [a.puts.length, a.ms, plain]); }
{ const { r, app } = await during({ o: "7", _at: { o: T0 + 500 } }, { from: undefined, k: null }); ok("앱 빈칸을 넣는 사이 처음 적음(7) · MIS는 사람이 9 → 적은 것을 안 지우고 물어봄", !r.ok && app() === "7" && /가.*앱.*MIS|가: 앱과 MIS/.test(r.text) && r.known["900001"] === undefined, [app(), r.text, r.known]); }
for (const how of ["fail", "hang", "none"]) { const { r, ms } = await during(null, { how }), z = r.cells.가 || {}; ok(`바로 못 적음(${{ fail: "시트 오류", hang: "답이 없음", none: "옛 자동 대기" }[how]}) → 결과와 같이 적게 넘김`, r.ok && r.adopt.가 === 9 && z.o === "9" && z._at.o === T0 - 9e4 + 1 && ms < 8000, [r.adopt, r.cells, ms]); ok("  └ 그것도 안 되면 '맞춰진 값'으로 안 적게 따로 넘김(kn0)", r.kn.q["900001"] === 9 && r.kn0.q["900001"] === 5, [r.kn.q, r.kn0.q]); }
{ const b = bench({ inp: A3 }); let n = 0; b.W.__misAdopt = async () => { n++; return null; }; const r = await b.fill(); ok("따라갈 칸이 없으면 안 부름", r.ok && n === 0, n); }
// 넣다가 창이 죽어도(결과를 못 남김) 확인한 그룹의 값은 이 PC에 남아 있음
{ const b = bench({ inp: A3 }); let dead = false; const was = b.W.__misProg; b.W.__misProg = (m, x) => { was(m, x); if (/새싹농산 주문그룹 여는 중/.test(m)) dead = JSON.parse(b.pg.ls.gwKnown || "null"); }; await b.fill(); eq("첫 그룹을 확인하자마자 이 PC에 남김 (끝까지 안 기다림)", dead && [dead.q, dead.p], [{ 900001: 5, 900002: 2 }, undefined]); }

// 저장을 누른 뒤 화면이 바뀜(로그인 풀림) · 살펴본 뒤 넣기 직전에 표의 줄이 바뀜
{ const b = bench({ inp: A3 }), was = b.W.__misProg; b.W.__misProg = (m, x) => { was(m, x); if (/온세물류 저장 중/.test(m)) b.clk.setTimeout(() => { b.pg.gone = true; }, 60); }; const r = await b.fill(); ok("저장을 누른 뒤 화면이 바뀜 → 누른 품목은 '저장 확인 못 함' · 안 누른 품목은 '안 넣음'", !r.ok && has(res(r).miss, /가 5 저장 확인 못 함/) && has(res(r).miss, /나 2 저장 확인 못 함/) && has(res(r).miss, /다 3 안 넣음/) && r.saved === 0, [r.code, res(r).miss, r.saved]); ok("  └ 대조값에는 '눌렀으나 모름'으로", !!r.kn && r.kn.p["900001"] === 5 && !("900001" in r.kn.q), r.kn); }
{ const b = bench({ inp: A3 }); let n = 0; b.W.__misCancel = async () => { if (++n === 2) b.pg.rows().reverse(); return false; }; const r = await b.fill(); ok("살펴본 뒤 표의 줄이 바뀜(사람이 같은 화면을 건드림) → 다른 품목 줄에 안 넣고 멈춤", !r.ok && b.saves() === 0 && /표가 넣기 직전에 바뀜/.test(r.text), [n, r.text, all(b)]); }

// ---------- ② 넣기 전 확인 (mis_checks 4 · 5, GA-26) ----------
for (const [q, w] of [["9999", "999 초과"], ["2.5", "소수"], ["-3", "음수"], ["3개", "못 읽는 글"]]) for (const mode of ["옛 폰", "새 폰"]) {
  const inp = { ...A3, 나: { o: q } }, b = bench({ inp }), p = sent({ 가: 5, 다: 3 }); if (mode === "새 폰") { p.req.items["900002"] = isFinite(+q) ? +q : q; p.req.names["900002"] = "나"; const it = p.req.items; p.req.n = 3; p.n = 3; p.req.sum = Math.round(Object.keys(it).reduce((a, c) => a + GWC.n0(it[c]), 0) * 1000) / 1000; p.req.h = GWC.hash(GWC.reqText(D, it, [])); }
  const r = await b.fill(mode === "새 폰" ? p : null); ok(`${mode} ${w}(${q}) → 저장 0번, 멈춘 까닭(held)`, !r.ok && b.saves() === 0 && r.code === "held" && GWC.code(r.text) === "held" && /나/.test(r.text), [r.code, r.text]);
}
{ const rg = { 900001: [6, 5, 9], 900002: [3, 2, 9] }, mk = (o) => sent({ 가: 50, 나: 2, 다: 3 }, { rg, ...o }); let b = bench({ inp: { ...A3, 가: { o: "50" } } }), r = await b.fill(mk()); ok("평소의 10배(50)는 넣되 알림(warn)", r.ok && b.mis.q("900001") === 50 && has(res(r).warn, /가 50/), res(r).warn);
  b = bench({ inp: { ...A3, 가: { o: "50" } } }); r = await b.fill(mk({ okd: ["900001"] })); ok("사람이 보고 보낸 것(okd)은 다시 알리지 않음", r.ok && !has(res(r).warn, /가 50/), res(r).warn);
  b = bench({ inp: { ...A3, 가: { o: "50" } } }); r = await b.fill({ p: mk(), cfg: { warnBlock: 1 } }); ok("warnBlock=1 이면 멈춤", !r.ok && b.saves() === 0 && r.code === "held", [r.code, r.text]);
  b = bench({ inp: { ...A3, 가: { o: "50" } } }); r = await b.fill({ p: mk({ okd: ["900001"] }), cfg: { warnBlock: 1 } }); ok("warnBlock=1 이어도 사람이 본 것(okd)은 넣음", r.ok && b.mis.q("900001") === 50, r.text); }
const TWO = ITEMS.concat([{ ...ITEMS[0], grp: "49212" }]);
{ const b = bench({ inp: A3, misOpt: { items: TWO } }), r = await b.fill(); ok("같은 코드가 두 그룹에 있으면 한 번만 넣음 (예전: 두 번 주문)", r.ok && b.mis.q("900001") === 5 && b.mis.line[0].q === 5, all(b)); }
{ const m = MASTER.map((x) => (x.name === "가" ? { ...x, vendor: "새싹농산" } : x)), b = bench({ inp: A3, master: m, misOpt: { items: TWO } }), r = await b.fill(); ok("  └ 품목표의 업체 그룹에 넣음", r.ok && b.mis.line[4].q === 5 && b.mis.line[0].q === 0, all(b)); }
{ const m = MASTER.map((x) => (x.name === "가" ? { ...x, vendor: "새싹농산" } : x)), b = bench({ inp: A3, master: m }), r = await b.fill(); ok("  └ 업체 그룹에 없으면 있는 그룹에 넣음", r.ok && b.mis.line[0].q === 5, [all(b), r.text]); }
{ const b = bench({ inp: A3, misOpt: { items: TWO } }); b.mis.line[4].q = 5; const r = await b.fill(); ok("  └ 다른 그룹에 이미 수량이 있으면 안 건드리고 알림", b.mis.line[0].q === 5 && b.mis.line[4].q === 5 && has(res(r).warn, /가.*새싹농산/), [all(b), res(r).warn]); }
{ const it = ITEMS.concat([{ ...ITEMS[0] }]), b = bench({ inp: A3, misOpt: { items: it } }), r = await b.fill(); ok("한 그룹에 같은 코드가 두 줄이어도 합쳐서 5", r.ok && b.mis.q("900001") === 5, all(b));
  b.db.misKnown = { date: D, at: T0 + 9e5, q: r.known }; b.db["input." + D].가 = { o: "7" }; b.mis.line[0].q = 2; b.mis.line[4].q = 3; const r2 = await b.fill(); ok("  └ 두 줄로 나뉜 5(2+3)는 우리가 맞춘 값 → 7로 고침(합 7)", r2.ok && b.mis.q("900001") === 7, all(b)); }
{ const m = MASTER.map((x) => (x.name === "가" ? { ...x, code: "900009", old: ["900001"] } : x)), b = bench({ inp: A3, master: m }), r = await b.fill(); ok("오늘 코드가 MIS에 없으면 같은 품목의 다른 코드로 (12/5 규칙 그대로)", r.ok && b.mis.q("900001") === 5, [all(b), r.text]); }
{ const m = MASTER.map((x) => (x.name === "가" ? { ...x, code: "900009", old: ["900001"] } : x)), it = ITEMS.concat([{ grp: "46492", code: "900009", name: "가(새)", unit: "EA", come: "20261122" }]), b = bench({ inp: A3, master: m, misOpt: { items: it } }); b.mis.hand("900001", 5); const r = await b.fill(); ok("같은 품목의 옛 코드에 수량이 남아 있으면 안 건드리고 알림", b.mis.q("900009") === 5 && b.mis.q("900001") === 5 && has(res(r).warn, /다른 품목코드/), [all(b), res(r).warn]); }

// ---------- ② 매장 · 날짜 ----------
{ const b = bench({ inp: A3, scr: { inputs: [{ name: "CD_STORE", value: "1345001" }, { name: "NM_STORE", value: "MG시험점" }] } }), r = await b.fill(); ok("화면이 다른 매장이면 안 넣음 (code store) · 주문그룹도 안 엶", !r.ok && b.saves() === 0 && !b.pg.log.some((x) => /^open/.test(x)) && r.code === "store" && GWC.code(r.text) === "store", [r.code, r.text]); }
{ const b = bench({ inp: A3, scr: { inputs: [{ name: "CD_STORE", value: "1345090" }, { name: "CD_CUST", value: "1345001" }] } }), r = await b.fill(); ok("우리 매장이 보이면 다른 코드가 있어도 넣음", r.ok, r.text); }
{ const b = bench({ inp: A3, scr: { inputs: [{ name: "DT_ORDER", value: "2026-11-19" }] } }), r = await b.fill(); ok("화면 주문일이 어제면 넣되 알림", r.ok && has(res(r).warn, /주문일.*11\/19/), res(r).warn); }

// ---------- ③ 전송 일지 ----------
{ const b = bench({ inp: A3 }); await b.fill(sent({ 가: 5, 나: 2, 다: 3 })); const pe = b.progs.filter((x) => x.x && x.x.pend), go = b.progs.filter((x) => x.x && x.x.got); ok("저장을 누르기 전에 넣으려는 값(pend)을 먼저 적음", pe.length === 2 && J(pe[0].x.pend) === J({ 900001: 5, 900002: 2 }) && pe[0].saves === 0 && pe[1].saves === 1, pe); ok("다시 읽어 확인한 값(got)을 적음", go.length === 2 && J(go[0].x.got) === J({ 900001: 5, 900002: 2 }) && go[0].saves === 1, go); }

// ---------- ④ 저장 확인: 단위 · 입고일 (GA-21) ----------
{ const b = bench({ inp: A3, misOpt: { onSave: (x) => { if (x.code === "900001" && x.q) x.come = "20261124"; if (x.code === "900002" && x.q) x.unit = "BOX"; } } }), r = await b.fill(); ok("저장하고 보니 입고일·단위가 달라짐 → 넣은 것은 그대로, 줄로 알림", r.ok && has(res(r).warn, /가.*입고일 11\/22→11\/24/) && has(res(r).warn, /나.*단위 EA→BOX/), res(r).warn); }
{ const b = bench({ inp: A3, misOpt: { onSave: (x) => { if (x.code === "900002" && x.q) x.unit = "BOX"; } } }), r = await b.fill({ p: sent({ 가: 5, 나: 2, 다: 3 }), cfg: { unitBlock: 1 } }); ok("unitBlock=1 이면 저장 완료라 하지 않음", !r.ok && /나.*단위/.test(r.text) && r.saved === 2, [r.code, r.text]); }
{ const b = bench({ inp: A3, misOpt: { onSave: (x) => { if (x.q) x.come = "20261125"; } } }), r = await b.fill(); ok("모든 품목이 똑같이 달라지면 한 줄로", res(r).warn && res(r).warn.filter((t) => /입고일/.test(t)).length <= 2, res(r).warn); }
{ const b = bench({ inp: A3, scr: { map: (r) => ({ CD_GROUP: r.CD_GROUP, CD_ITEM: r.CD_ITEM, QT_ORDER: r.QT_ORDER, SEQ: r.SEQ }) }, misOpt: { onSave: (x) => { x.unit = "BOX"; } } }), r = await b.fill(); ok("단위·입고일 칸이 없는 화면이면 아무 말도 안 함", r.ok && !(res(r).warn || []).length, res(r).warn); }

// ---------- ⑤ 확인창 (mis_checks 6, GA-30, UP-28) ----------
const Q = "입고일이 휴무일입니다. 그래도 주문하시겠습니까?";
{ const b = bench({ inp: A3, scr: { ask: Q } }), r = await b.fill(); ok("처음 보는 확인창: 지금처럼 '예' · 글을 결과에 남김", r.ok && all(b) === "5,2,3,0" && has(res(r).dlg, /휴무일/), res(r).dlg); const r2 = await b.fill(); b.db["input." + D].가 = { o: "6" }; const r3 = await b.fill(); ok("  └ 끝까지 잘된 뒤에는 아는 창 → 다시 알리지 않음", r2.ok && r3.ok && !(res(r3).dlg || []).length, res(r3).dlg); }
{ const b = bench({ inp: A3, scr: { ask: Q } }), p = () => ({ p: sent({ 가: 5, 나: 2, 다: 3 }), cfg: { dlgBlock: 1 } }), r = await b.fill(p()); ok("dlgBlock=1 이면 처음 보는 확인창에서 멈춤 · 저장 0번", !r.ok && b.saves() === 0 && r.code === "dialog" && GWC.code(r.text) === "dialog" && /휴무일/.test(r.text), [r.code, r.text]); const r2 = await b.fill(p()); ok("  └ 사람이 글을 보고 다시 보내면 넣음", r2.ok && all(b) === "5,2,3,0", [r2.text, all(b)]); }
{ const b = bench({ inp: A3, scr: { askBox: Q } }), r = await b.fill({ p: sent({ 가: 5, 나: 2, 다: 3 }), cfg: { dlgBlock: 1 } }); ok("화면 안에 뜨는 확인창(버튼 둘)도 같게 멈춤", !r.ok && b.saves() === 0 && r.code === "dialog", [r.code, r.text, b.pg.confirms]); }
{ const b = bench({ inp: A3, misOpt: { save: "reject" }, scr: { box: "이미 마감된 주문입니다." } }), r = await b.fill(); ok("저장 때 뜬 낯선 글('이미 마감')이 결과에 그대로 나옴", !r.ok && /이미 마감된 주문입니다/.test(r.text) && has(res(r).dlg, /마감/), [r.code, r.text]); ok("  └ 까닭은 마감(code deadline) · 업체마다 마감이 다를 수 있어 다음 그룹도 해 봄", r.code === "deadline" && GWC.code(r.text) === "deadline" && b.saves() === 2, [r.code, b.saves(), r.text]); }
{ const b = bench({ inp: A3, scr: { box: "중복 저장 오류" } }), r = await b.fill(); ok("안 되는 글이 떴어도 다시 읽어 모두 같으면 저장 완료 (글은 남김)", r.ok && has(res(r).dlg, /오류/), [r.text, res(r).dlg]); }
{ const b = bench({ inp: A3, scr: { ask: "최근 15일동안 주문한 수량보다 많습니다. 저장하시겠습니까?" } }), r = await b.fill(); ok("늘 뜨는 창(최근 15일)은 말하지 않음 (KM)", r.ok && !(res(r).dlg || []).length && !/15일/.test(r.text), res(r).dlg); }

// ---------- ⑥ 대조만 ----------
{ const b = bench({ inp: A3 }); b.mis.hand("900001", 5); b.mis.hand("900002", 4); b.mis.hand("900004", 1); const r = await b.fill(sent({ 가: 5, 나: 2, 다: 3 }, { mode: "check", prev: { id: 1, status: "done" } })), c = r.chk || {};
  ok("대조만: 저장 함수를 한 번도 안 부름 · 칸도 안 건드림", b.saves() === 0 && !b.pg.log.some((x) => /save/.test(x)) && all(b) === "5,4,0,1", [b.pg.log, all(b)]); ok("  └ 다른 것이 있어도 읽었으면 끝(done) · 견준 결과(chk)", r.ok && c.n === 3 && c.same === 1 && c.diff.length === 1 && c.diff[0].mis === 4 && c.miss.length === 1 && c.at > 0, r); ok("  └ 대조값(misKnown)과 앱 칸은 안 바꿈", !r.known && !Object.keys(r.adopt || {}).length, [r.known, r.adopt]); }
{ const b = bench({ inp: A3, scr: { late: 1 } }); b.mis.line.forEach((x, i) => { x.q = [5, 2, 3, 0][i]; }); const r = await b.fill(sent({ 가: 5, 나: 2, 다: 3 }, { mode: "check" })); ok("주문 시간이 지났어도 대조는 됨", r.ok && r.chk && r.chk.same === 3 && b.saves() === 0, [r.text, r.chk]); }
{ const b = bench({ inp: { ...A3, 가: { o: "9999" } } }), p = sent({ 가: 5, 나: 2, 다: 3 }, { mode: "check" }); b.mis.dead = true; const r = await b.fill(p); ok("그룹을 못 읽었으면 대조도 '됐다'고 하지 않음", !r.ok && b.saves() === 0 && r.code === "stale", [r.code, r.text]); }

// ---------- ⑫ 화면 지문 (GA-18: 주문 화면이 바뀐 여덟 가지) ----------
const COLS = [["CD_ITEM", "품목코드"], ["NM_ITEM", "품목명"], ["NM_UNIT", "단위"], ["QT_ORDER", "주문수량"], ["DT_GI", "입고예정일"]];
const first = async () => { const b = bench({ inp: A3, scr: { cols: COLS } }), r = await b.fill(); return { ls: b.pg.ls, r }; }, F = await first(), scr = async (s, misOpt) => { const b = bench({ inp: A3, scr: { cols: COLS, ls: { ...F.ls, gwKnown: "null" }, ...s }, misOpt }); return { b, r: await b.fill() }; };
ok("지문을 결과에 실어 보냄 (칸 이름·그룹 이름)", pr(F.r).h && has(pr(F.r).cols, /QT_ORDER/) && has(pr(F.r).grp, /온세물류/), pr(F.r));
{ const { r } = await scr({}); ok("0. 그대로면 말하지 않음 · 칸 이름도 다시 안 실음", r.ok && !(res(r).warn || []).length && pr(r).h === pr(F.r).h && !pr(r).cols, res(r)); }
{ const { r } = await scr({ cols: COLS.concat([["TX_NEW", "특이사항"]]) }); ok("1. 칸이 하나 늘어남 → 넣고, 달라졌다고 알림", r.ok && pr(r).h !== pr(F.r).h && has(res(r).warn, /화면/), res(r)); }
{ const { r } = await scr({ cols: COLS.slice().reverse() }); ok("2. 칸 차례만 바뀜 → 같은 화면", r.ok && pr(r).h === pr(F.r).h && !(res(r).warn || []).length, res(r)); }
{ const { b, r } = await scr({ cols: COLS.map((c) => (c[0] === "QT_ORDER" ? ["QT_ORD", c[1]] : c)), map: ({ QT_ORDER, ...x }) => ({ ...x, QT_ORD: QT_ORDER }) }); ok("3. 주문수량 칸 이름이 바뀜 → 넣기 전에 멈춤 (code screen)", !r.ok && b.saves() === 0 && r.code === "screen" && GWC.code(r.text) === "screen", [r.code, r.text]); }
{ const { b, r } = await scr({ cols: null, map: ({ QT_ORDER, ...x }) => ({ ...x, QT_ORD: QT_ORDER }) }); ok("4. (칸 이름을 못 읽는 화면) 줄에 주문수량이 없고 비슷한 칸만 있음 → 멈춤", !r.ok && b.saves() === 0 && r.code === "screen", [r.code, r.text]); }
{ const { b, r } = await scr({ cols: COLS.map((c) => (c[0] === "CD_ITEM" ? ["ITEM_CD", c[1]] : c)), map: ({ CD_ITEM, ...x }) => ({ ...x, ITEM_CD: CD_ITEM }) }); ok("5. 품목코드 칸 이름이 바뀜 → 멈춤", !r.ok && b.saves() === 0 && r.code === "screen", [r.code, r.text]); }
{ const { b, r } = await scr({ btn: (c) => `fnSearch(${c})` }); ok("6. 주문그룹 버튼의 부르는 법이 바뀜 → 멈춤", !r.ok && b.saves() === 0 && r.code === "screen" && GWC.code(r.text) === "screen", [r.code, r.text]); }
{ const { b, r } = await scr({ noSave: 1 }); ok("7. 저장 함수가 사라짐 → 넣기 전에 멈춤", !r.ok && b.pg.log.every((x) => !/save/.test(x)) && r.code === "screen", [r.code, r.text]); }
{ const { r } = await scr({}, { groups: [["46492", "온세물류"], ["49212", "새싹농산"], ["50000", "한성물산"], ["60000", "새업체"]] }); ok("8. 주문그룹이 늘어남 → 넣고 알림", r.ok && has(res(r).warn, /새업체/), res(r).warn); }
{ const b = bench({ inp: A3, scr: { cols: COLS.concat([["TX_NEW", "특이사항"]]), ls: { ...F.ls, gwKnown: "null" } } }), p = () => ({ p: sent({ 가: 5, 나: 2, 다: 3 }), cfg: { printBlock: 1 } }), r = await b.fill(p()); ok("printBlock=1 이면 모양이 바뀐 화면에서 멈춤 · 보고 다시 보내면 넣음", !r.ok && b.saves() === 0 && r.code === "screen" && (await b.fill(p())).ok, [r.code, r.text]); }

// ---------- 저장이 안 되거나 다르게 되는 MIS (mis_checks 7 · 8 · 9 · 10 · 11) ----------
{ const b = bench({ inp: A3, misOpt: { rejectCodes: ["900002"] } }), r = await b.fill(); ok("하나(나)만 안 받으면 그것만 '앱 2 / MIS 0' · 나머지는 저장", !r.ok && r.saved === 2 && /나 앱 2 \/ MIS 0/.test(r.text) && r.code === "mismatch" && GWC.code(r.text) === "mismatch" && has(res(r).miss, /나 앱2\/MIS0/), [r.code, r.text, res(r).miss]); }
{ const b = bench({ inp: A3, misOpt: { roundTo: 6 } }), r = await b.fill(); ok("MIS가 5를 6으로 바꿔 저장 → 알림", !r.ok && /가 앱 5 \/ MIS 6/.test(r.text), r.text); b.db.misKnown = { date: D, at: T0 + 9e5, q: r.known, p: r.kn && r.kn.p, u: r.unsure }; const r2 = await b.fill(); ok("  └ 다시 보내면 MIS 값(6)을 따라가고 끝남 (예전: 끝없이 '확인 필요')", r2.ok && b.mis.q("900001") === 6 && r2.adopt.가 === 6, [r2.text, r2.adopt]); }
{ const b = bench({ inp: A3 }), r1 = await b.fill(), s = b.saves(); b.db.misKnown = { date: D, at: T0 + 9e5, q: r1.known }; const r2 = await b.fill(); ok("같은 것을 또 보내면 저장을 안 누름 '이미 같음'", r2.ok && b.saves() === s && /이미 같음/.test(r2.text), r2.text); }
{ const b = bench({ inp: A3, scr: { late: 1 } }), r = await b.fill(); ok("주문 시간이 아니면 아무것도 안 넣음 (code deadline)", !r.ok && b.saves() === 0 && r.code === "deadline" && GWC.code(r.text) === "deadline", [r.code, r.text]); }
{ const b = bench({ inp: A3, misOpt: { items: ITEMS.concat([{ grp: "46492", code: "777777", name: "남의것", unit: "EA", come: "" }]) } }); b.mis.hand("777777", 4); const r = await b.fill(); ok("앱에 없는 품목의 MIS 발주는 그대로 (keep)", r.ok && b.mis.q("777777") === 4 && /그대로 둠/.test(r.text) && has(res(r).keep, /남의것 4/), res(r).keep); }
{ const b = bench({ inp: { 가: { o: "" } } }), r = await b.fill(); ok("발주가 하나도 없으면 예전 글 그대로 (code noitems)", !r.ok && b.saves() === 0 && /발주수량이 없어요/.test(r.text) && r.code === "noitems", [r.code, r.text]); }
{ const b = bench({ inp: A3, master: MASTER.concat([{ name: "사", code: "999999", vendor: "없는업체" }]) }); b.db["input." + D].사 = { o: "3" }; const r = await b.fill(); ok("어느 그룹에도 없는 품목 → 못 찾았다고 (code nogroup)", !r.ok && all(b) === "5,2,3,0" && r.code === "nogroup" && GWC.code(r.text) === "nogroup" && has(res(r).miss, /사/), [r.code, r.text, res(r).miss]); }

// ---------- 넣는 도중 멈춤 ----------
{ const b = bench({ inp: A3 }); b.clk.setTimeout(() => { b.pg.gone = true; b.mis.dead = true; }, 700); const r = await b.fill(); ok("넣는 도중 로그인이 풀려 화면이 바뀜 → 12초를 안 기다리고 멈춤", !r.ok && r.ms < 4000 && r.code === "mislogin" && GWC.code(r.text) === "mislogin", [r.ms, r.code, r.text]); ok("  └ 남은 품목은 '못 찾은'이 아니라 '안 넣은'", !/못 찾은 품목/.test(r.text) && /안 넣은 품목/.test(r.text), r.text); }
{ const b = bench({ inp: A3 }); let k = 0; b.W.__misCancelNow = () => ++k > 2; const r = await b.fill(); ok("취소: 저장한 그룹은 그대로 · 남은 품목은 안 넣음 (code cancel)", r.cancelled && !r.ok && r.code === "cancel" && GWC.code(r.text) === "cancel" && all(b) === "5,2,0,0" && /안 넣은 품목/.test(r.text), [r.code, r.text, all(b)]); }
{ const b = bench({ inp: A3, misOpt: { searchMs: 14000 } }), r = await b.fill(); ok("MIS가 12초 넘게 답이 없으면 넣지 않고 알림 (code stale)", !r.ok && b.saves() === 0 && r.code === "stale" && GWC.code(r.text) === "stale", [r.code, r.text]); }
{ const b = bench({ inp: A3, misOpt: { save: "dead" } }), r = await b.fill(); ok("저장을 누른 뒤 답이 끊김 → '확인 못 함' (저장됨이라 하지 않음)", !r.ok && /확인 못 함/.test(r.text) && r.saved === 0 && r.code === "unsure" && GWC.code(r.text) === "unsure", [r.code, r.text]); }

// ---------- 시트를 못 읽음 ----------
const html = { ok: false, status: 500, json: async () => { throw new SyntaxError("<"); }, text: async () => "<html>" };
{ const b = bench({ inp: A3, fault: () => html }), r = await b.fill(); ok("시트가 500·HTML 이면 '발주 없음'이 아니라 시트를 못 읽었다고 (code sheet)", !r.ok && b.saves() === 0 && r.code === "sheet" && GWC.code(r.text) === "sheet", [r.code, r.text]); }
{ let k = 0; const b = bench({ inp: A3, fault: () => (k++ < 2 ? html : null) }), r = await b.fill(); ok("두 번 실패해도 세 번째에 읽히면 넣음", r.ok && all(b) === "5,2,3,0", r.text); }

// ---------- 북마크(사람이 직접 누름) ----------
{ const b = bench({ inp: { 가: { o: "5" }, 나: { o: "" } }, known: KN({ 900001: 0, 900002: 2 }), scr: { yes: true } }); b.mis.hand("900002", 2); const r = await b.fill(null, false); ok("북마크: 확인창에 넣을 것과 0으로 지울 것을 보이고 넣음", r.ok && all(b) === "5,0,0,0" && /가 {2}5/.test(b.pg.confirms[0]) && /나/.test(b.pg.confirms[0]), [b.pg.confirms, r.text]); }
{ const b = bench({ inp: A3, scr: { yes: false } }), r = await b.fill(null, false); ok("북마크: [취소]를 누르면 아무것도 안 함", r === null && b.saves() === 0 && b.pg.confirms.length === 1, b.pg.confirms); }
{ const b = bench({ inp: { ...A3, 나: { o: "9999" } } }), r = await b.fill(null, false); ok("북마크도 이상한 수량이면 묻기 전에 멈춤", !r.ok && b.saves() === 0 && r.code === "held", r.text); }

// ---------- 판 · 걸린 시간 ----------
{ const b = bench({ inp: A3 }), r = await b.fill(), t = r.tm || {}; ok("결과에 스크립트 판(sv)", /^\d+\.\d+\.\d+$/.test(r.sv || ""), r.sv); ok("그룹마다 걸린 시간(여는·넣는·저장·확인)과 MIS 신호를 남김", t.grp && t.grp.length === 2 && t.grp[0].length === 6 && t.g === 4 && /^c+$/.test(t.how), t); }
{ const b = bench({ inp: A3 }), r = await b.fill(sent({ 가: 5, 나: 2, 다: 3 })), R = res(r); ok("결과 칸 아홉 개가 늘 있음(앞 전송 것이 안 남게)", GWC.RES_K.every((k) => Array.isArray(R[k])), R); }
done("발주 넣기(mis.js)");
