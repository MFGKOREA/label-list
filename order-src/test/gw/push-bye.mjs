// 자동 창이 닫히는 순간 시험 (GA-20 · GA-29 · UP-20): 맡는 중 · 자료 받는 중 · 저장 누르기 직전 · 저장 누른 뒤 · 결과 적는 중 … 0.2초마다 한 번씩 닫아 봄
//  폰이 5초 안에 알아야 하고, 적힌 수는 MIS 와 맞아야 하고, 다시 보내면 모자란 것만 들어가야 함. 자료는 모두 지어낸 것
// 사용: node order-src/test/gw/push-bye.mjs · 고치기 전 코드로: GW_PUSH_DIR=폴더 node …
import { world, GWC, ok, eq, done } from "./push-lab.mjs";
const A3 = { 가: "5", 나: "2", 다: "3", 라: "4" }, WANT = "5,2,3,4", C = { 가: "900001", 나: "900002", 다: "900003", 라: "900004" }, all = (w) => w.mis.line.map((x) => x.q).join(","), REAL = { searchMs: 700, saveMs: 500 };
const mk = (o = {}) => { const w = world({ misOpt: REAL, ...o }); w.app(A3); return w; };
// 이 전송 번호로 저장을 누른 창이 몇 개인가 (저절로 다시 넣으면 2가 됨)
const fills = (w) => w.tabs.filter((t) => t.log.some((x) => /^save/.test(x))).length;
// 새 확장: 맡기를 먼저 해 두고 창에 넘김 · 창이 닫힌 뒤 전송이 그대로 기다리면 한 번 다시 엶 / 1.19.2: 그냥 엶, 다시 안 엶
const openFor = (w, id, ext2, first) => { if (!ext2) return w.open(); const by = "x" + (w.tabs.length + 1) + "a", r = first ? w.srv.post({ action: "claim", key: "misPush", id, date: w.D, by, startAt: w.clk.now() }) : {}; return w.open({ mark: "o" + id, ...(r.won ? { claim: { id, by, startAt: w.clk.now() } } : {}) }); };

const seen = { hold: 0, fill: 0, put: 0, late: 0, free: 0 };
for (const face of ["next", "now"]) for (const ext2 of [1, 0]) {
  const t = `${face} 서버 · 확장 ${ext2 ? "2.0" : "1.19.2"}`, bad = { slow: [], count: [], auto: [], again: [], order: [], after: [], say: [] }; let n = 0;
  const w0 = mk({ face }), v0 = w0.send(), t0 = w0.clk.now(); openFor(w0, v0.id, ext2, 1); const p0 = await w0.end(), len = p0.doneAt - t0 + 1500;
  for (let at = 0; at <= len; at += 200) {
    const w = mk({ face }), v = w.send(), pg = openFor(w, v.id, ext2, 1); await w.clk.run(at); const before = w.p(), was = before.status; pg.close(); const cut = w.calls.length, T = w.clk.now(); n++;
    await w.clk.run(1200); await w.clk.until(() => w.p().status !== "running", 30e3); let p = w.p(); const took = w.clk.now() - T; /* 1.2초: 이미 떠난 요청(맡기·결과)이 닿을 때까지 */ if (took > 5000 || p.status === "running") bad.slow.push(`${at}ms ${was}→${p.status} ${took}`);
    if (was === "done") { seen.late++; await w.clk.run(8000); const more = w.calls.slice(cut).filter((c) => c.post); if (more.length) bad.after.push(`${at}ms ${more.map((c) => c.b.action + " " + c.b.key)}`); }
    if (p.status === "pending") { seen.free++; if (w.mis.saves.length) bad.auto.push(`${at}ms 넣었는데 놓아 줌`); if (!ext2) bad.say.push(`${at}ms 다시 열 확장이 없는데 기다림`); openFor(w, v.id, ext2, 0); p = await w.end(); if (p.status !== "done") bad.auto.push(`${at}ms 다시 열어도 ${p.status}`); }
    else if (p.status === "error") {
      await w.clk.run(1500); const q = Object.keys(C).filter((k) => w.mis.q(C[k]) === Number(A3[k])).length; if ((p.saved || 0) > q) bad.count.push(`${at}ms 저장 ${p.saved}개라는데 MIS는 ${q}개`); if (p.code !== "closed" || GWC.code(p.text) !== "closed") bad.say.push(`${at}ms ${p.code} ${p.text}`);
      if (/아무것도 안 넣었어요/.test(p.text)) { seen.hold++; if (w.mis.saves.length) bad.say.push(`${at}ms 넣었는데 안 넣었다고 함`); } else { seen.fill++; if (!(p.res && Array.isArray(p.res.miss)) || p.total !== 4) bad.count.push(`${at}ms ${p.total} ${JSON.stringify(p.res)}`); if ((p.saved || 0) < q && !p.unsure) bad.count.push(`${at}ms 눌러 놓고 확인 못 한 것이 있는데 표시가 없음`); }
      if (fills(w) > 1) bad.auto.push(`${at}ms 저절로 다시 넣음`);
    } else seen.put++;
    // 닫힌 뒤 사람이 MIS에서 하나 고치고(라 → 9), 앱에서도 하나 고친 다음(가 → 6) 다시 보냄
    if (p.status === "error") { const known = w.known(), told = !!(known && known.q && C.라 in known.q && w.mis.q(C.라) === known.q[C.라]); w.mis.hand(C.라, 9); w.type({ 가: "6" }); w.send(); openFor(w, w.p().id, ext2, 1); const r = await w.end(); await w.clk.run(2000);
      if (r.status !== "done" || w.mis.q(C.가) !== 6 || w.mis.q(C.나) !== 2 || w.mis.q(C.다) !== 3) bad.again.push(`${at}ms ${r.status} ${all(w)} ${r.text}`); if (told && w.mis.q(C.라) !== 9) bad.order.push(`${at}ms 사람이 고친 9를 ${w.mis.q(C.라)}로`); }
    else { await w.clk.run(1500); if (all(w) !== WANT) bad.again.push(`${at}ms ${p.status} ${all(w)}`); }
  }
  ok(`${t}: 언제 닫아도(${n}번) 폰이 5초 안에 앎`, n > 30 && !bad.slow.length, bad.slow); ok("  └ 저장했다고 적은 수가 MIS보다 많지 않음 · 확인 못 한 것은 표시", !bad.count.length, bad.count); ok("  └ 넣기를 시작한 전송은 저절로 다시 안 넣음", !bad.auto.length, bad.auto);
  ok("  └ 다시 보내면 앱대로 다 들어감 (모자란 것만)", !bad.again.length, bad.again); ok("  └ 그새 사람이 MIS에서 고친 것은 안 덮음", !bad.order.length, bad.order); ok("  └ 다 끝난 뒤에 닫으면 아무것도 안 보냄", !bad.after.length, bad.after); ok("  └ 글과 까닭(code)이 맞음", !bad.say.length, bad.say);
}
ok("시험이 모든 때를 밟음 (놓아 줌 · 안 넣음 · 넣는 중 · 결과 적는 중 · 끝난 뒤)", Object.values(seen).every((x) => x >= 3), seen);

// ---------- 눌러 놓고 확인 못 한 것: 이름과 수량 ----------
for (const face of ["next", "now"]) for (const old of [0, 1]) { /* 옛 폰은 이름을 안 보냄 → mis.js 가 아는 이름으로 */
  const w = mk({ face }), v = w.send({ old }), pg = w.open(); await w.clk.until(() => pg.log.filter((x) => /^save/.test(x)).length === 2, 60e3); pg.close(); const p = await w.end(10e3); await w.clk.run(1500);
  ok(`${face} · ${old ? "옛" : "새"} 폰: 둘째 그룹 저장을 누르고 바로 닫힘 → 첫 그룹만 확인했다고 · 둘째는 '확인 못 함'으로 이름과 함께`, p.status === "error" && p.saved === 2 && p.total === 4 && p.unsure === 1 && p.res.miss.some((t) => /^다 3/.test(t)) && /다 3/.test(p.text), [p.text, p.res]); eq("  └ 대조값에 '눌렀으나 모름'(p)으로 남음", (w.known() || {}).p, { 900003: 3 });
  w.type({ 다: "8" }); w.send(); w.open(); const q = await w.end(); ok("  └ 그 품목을 앱에서 고쳐 다시 보내도 우리가 넣은 것인 줄 알고 고침", q.status === "done" && w.mis.q("900003") === 8, [q.text, all(w)]);
}
for (const face of ["next", "now"]) for (const hide of [true, false]) { // 첫 그룹을 확인한 뒤 닫힘(true) · PC가 죽음(false: 아무것도 못 보냄) → 그새 사람이 MIS에서 그 품목을 0으로
  const w = mk({ face }), v = w.send(), pg = w.open(); await w.clk.until(() => pg.log.some((x) => /^open 49212/.test(x)), 60e3); pg.close(hide); await w.clk.run(3000); if (!hide) w.srv.post({ action: "merge", key: "misPush", patch: { status: "error", ext: 1, unsure: 1, by: w.p().by, code: "closed", doneAt: w.clk.now(), text: "넣는 중에 자동 창이 닫힘" }, if: { id: v.id, status: "running" } });
  w.mis.hand("900001", 0); w.type({ 나: "4" }); w.send(); w.open(); const p = await w.end(); ok(`${face}: 첫 그룹 확인 뒤 ${hide ? "창이 닫힘" : "PC가 죽음"} → 사람이 MIS에서 0으로 지운 것을 다시 안 넣음`, p.status === "done" && all(w) === "0,4,3,4", [p.text, all(w)]);
}
for (const face of ["next", "now"]) { // 저장을 누른 직후 PC가 죽음(닫힘도 못 보냄): 이 PC에 남긴 '누른 값'으로 다음 전송이 우리가 넣은 5인 줄 앎
  const w = mk({ face }), v = w.send(), pg = w.open(); await w.clk.until(() => w.mis.saves.length === 1, 60e3); pg.close(false); await w.clk.run(3000); w.srv.post({ action: "merge", key: "misPush", patch: { status: "error", ext: 1, by: w.p().by, code: "closed", doneAt: w.clk.now(), text: "넣는 중에 자동 창이 닫힘" }, if: { id: v.id, status: "running" } });
  const m = w.mis.q("900001"); w.type({ 가: "8" }); w.send(); w.open(); const p = await w.end(); ok(`${face}: 저장을 누른 직후 PC가 죽음 → 앱에서 8로 고쳐 다시 보내면 8 (우리가 넣은 5를 '사람이 고친 값'으로 보지 않음)`, m === 5 && p.status === "done" && w.mis.q("900001") === 8, [m, p.text, all(w)]);
}
for (const face of ["next", "now"]) for (const hide of [true, false]) { // 같은 그룹에 이미 같던 품목(가 5)이 있는데, 다른 품목(나)의 저장을 누르고 확인하기 전에 닫힘 → 이미 같던 것도 맞춰진 값으로 알아야 그 뒤 앱에서 고친 값이 들어감 (모르면 'MIS에서 사람이 넣은 값'으로 보고 앱을 5로 되돌림)
  const w = mk({ face }); w.mis.hand("900001", 5); const v = w.send(), pg = w.open(); await w.clk.until(() => pg.log.some((x) => /^save/.test(x)), 60e3); await w.clk.run(100); pg.close(hide); await w.clk.run(3000); if (!hide) w.srv.post({ action: "merge", key: "misPush", patch: { status: "error", ext: 1, unsure: 1, by: w.p().by, code: "closed", doneAt: w.clk.now(), text: "넣는 중에 자동 창이 닫힘" }, if: { id: v.id, status: "running" } });
  w.type({ 가: "8" }); w.send(); w.open(); const p = await w.end(); ok(`${face}: 저장을 누르고 확인 전에 ${hide ? "창이 닫힘" : "PC가 죽음"} → 같은 그룹에 이미 같던 품목을 앱에서 8로 고쳐 다시 보내면 8 (5로 안 되돌림)`, p.status === "done" && w.mis.q("900001") === 8 && w.cells().가 === "8", [p.text, all(w), w.cells()]);
}
for (const face of ["next", "now"]) for (const mark of [0, 1]) for (const [t, when, cancel] of [["저장을 누르기 전", 0, 0], ["저장을 누른 뒤", 1, 0], ["저장을 누른 뒤 취소하고", 1, 1]]) { // 사람이 MIS에서 고친 값(가 9)을 앱 칸에 옮겨 적은 뒤 닫힘 → 앱 숫자가 바뀐 것을 결과가 말해 줘야 함 (예전엔 아무 말 없이 5가 9로 바뀌어 있었음)
  const w = mk({ face, misOpt: { searchMs: 900, saveMs: 900 } }); w.srv.put("misKnown", { date: w.D, at: w.clk.now() - 6e5, q: { 900001: 5, 900002: when ? 0 : 2 } }); w.mis.hand("900001", 9); if (!when) w.mis.hand("900002", 2); const v = w.send(), pg = w.open(mark ? { mark: "o" + v.id } : {}); await w.clk.until(() => w.cells().가 === "9" && (!when || pg.log.some((x) => /^save/.test(x))), 60e3);
  if (cancel) { w.cancel(); await w.clk.run(700); } const saves = w.mis.saves.length; pg.close(); await w.clk.run(3000); let p = w.p(); const again = p.status === "pending"; if (again) { w.open({ mark: "o" + v.id }); p = await w.end(); } await w.clk.run(1500);
  ok(`${face} · 확장 ${mark ? "2.0" : "1.19.2"}: MIS를 따라간 뒤 ${t} 닫힘 → 바뀐 앱 칸(가 5→9)을 글과 목록에 적음${again ? " (다시 연 창이)" : ""}`, w.cells().가 === "9" && /가/.test(((p.res || {}).adopt || []).join()) && /^가 5→9$/.test(((p.res || {}).adopt || [])[0]) && /MIS 기준으로 맞춤 1개/.test(p.text) && p.adopt === 1 && (when || again || (saves === 0 && /아무것도 안 넣었어요/.test(p.text))), [p.status, p.text, p.res, p.adopt]);
}
for (const face of ["next", "now"]) { // 닫힌다고 이미 적은 화면이 되살아나 이어서 돌아도 앱 숫자를 더 안 바꿈 (폰은 이미 끝난 것으로 봄 → 말없이 바뀌게 됨)
  const bad = []; let n = 0; for (let at = 0; at < 6000; at += 200) { const w = mk({ face }); w.mis.hand("900003", 6); w.mis.hand("900004", 7); w.send(); const pg = w.open(); await w.clk.run(at); if (w.p().status !== "running") continue; pg.onhide.forEach((f) => f({ persisted: true })); await w.clk.run(1500); /* 닫히는 순간 이미 떠난 것까지 */ if (w.p().status !== "error") continue; n++; const c0 = w.cells(), t0 = w.p(); await w.clk.run(12e3); const c1 = w.cells(), p = w.p(), told = JSON.stringify((p.res || {}).adopt || []);
    ["다", "라"].forEach((k) => { if (c0[k] !== c1[k] || (c1[k] !== A3[k] && !told.includes(k + " "))) bad.push(`${at}ms ${k} ${A3[k]}→${c0[k]}→${c1[k]} · ${told} · ${t0.text.split("\n")[0]}`); }); }
  ok(`${face}: 닫힌다고 적은 뒤 되살아난 화면은(${n}번) 앱 숫자를 말없이 안 바꿈`, n > 8 && !bad.length, bad);
}
for (const face of ["next", "now"]) { // 그새 앱에서도 고쳐 따라가지 못한 칸은 '맞췄다'고 안 함
  const w = mk({ face, misOpt: { searchMs: 900, saveMs: 900 } }); w.srv.put("misKnown", { date: w.D, at: w.clk.now() - 6e5, q: { 900001: 5 } }); w.mis.hand("900001", 9); w.send(); const pg = w.open(); await w.clk.until(() => pg.log.some((x) => /^open 46492/.test(x)), 60e3); w.type({ 가: "7" }); await w.clk.until(() => pg.log.some((x) => /^save/.test(x)), 60e3); await w.clk.run(1500); pg.close(); await w.clk.run(3000); const p = w.p();
  ok(`${face}: 따라가려던 칸을 그새 앱에서 7로 고친 채 닫힘 → '맞춤'이라 안 하고 7을 그대로 둠`, w.cells().가 === "7" && p.status === "error" && !/맞춤/.test(p.text) && !((p.res || {}).adopt || []).length, [p.text, p.res, w.cells()]);
}
for (const face of ["next", "now"]) for (const hide of [true, false]) { // MIS를 따라간 것(다 → 6)이 시트에 적힌 뒤 아무 때나 닫힘 → 그 6이 '맞춰진 값'인 것을 알아야 함: 그 뒤 앱에서 1로 고치고 사람이 MIS에서 0으로 지웠으면 MIS 쪽을 따름
  const bad = []; let n = 0; for (let d = 0; d < 4000; d += 200) {
    const w = mk({ face, misOpt: { searchMs: 1500, saveMs: 500 } }); w.mis.hand("900003", 6); const v = w.send(), pg = w.open(); await w.clk.until(() => w.cells().다 === "6", 60e3); await w.clk.run(500 + d); if (w.p().status !== "running") break; n++; const sure = pg.log.filter((x) => /^(open|save)/.test(x)).pop(); pg.close(hide); await w.clk.run(3000); /* 0.5초: 적혔다는 답이 창에 닿을 때까지 */
    if (!hide) w.srv.post({ action: "merge", key: "misPush", patch: { status: "error", ext: 1, unsure: 1, by: w.p().by, code: "closed", doneAt: w.clk.now(), text: "넣는 중에 자동 창이 닫힘" }, if: { id: v.id, status: "running" } }); else if (w.p().status === "error" ? w.p().saved < 3 : w.p().status !== "done") bad.push(`${d}ms ${w.p().status} 저장 확인 ${w.p().saved} (3이어야) ${sure}`);
    w.type({ 다: "1" }); w.mis.hand("900003", 0); w.send(); w.open(); const p = await w.end(); if (p.status !== "done" || w.mis.q("900003") !== 0 || w.cells().다) bad.push(`${d}ms ${sure} ${all(w)} ${p.text}`); }
  ok(`${face}: MIS를 따라간 뒤 언제 ${hide ? "창이 닫혀도" : "PC가 죽어도"}(${n}번) 그 값을 맞춰진 것으로 앎 → 그 뒤 사람이 MIS에서 지운 것을 앱 값으로 안 덮음`, n > 5 && !bad.length, bad);
}
{ // 대조 뒤 옛 폰이 보낸 전송(대조 표시가 남음)도 넣다가 닫히면 '넣다 멈춤'이지 다시 여는 것이 아님
  const w = mk({ face: "now" }); w.send({ mode: "check" }); w.open(); await w.end(); await w.clk.run(3000); w.tabs.forEach((t) => t.close()); const v = w.send({ old: 1 }), pg = openFor(w, v.id, 1, 1); await w.clk.until(() => w.mis.saves.length === 1, 60e3); await w.clk.run(100); pg.close(); const p = await w.end(5000); ok("대조 표시가 남은 전송을 넣다가 닫힘 → 놓아 주지 않음 (저절로 두 번 안 넣음)", p.status === "error" && p.code === "closed" && !/아무것도 안 넣었어요/.test(p.text), [p.status, p.text]); }
// ---------- 취소하고 닫힘 · 대조하다 닫힘 · 결과를 못 적은 채 닫힘 ----------
{ const w = mk(); w.send(); const pg = w.open(); await w.clk.until(() => w.mis.saves.length === 1, 60e3); w.cancel(); await w.clk.run(800); if (w.p().status !== "error") pg.close(); const p = await w.end(5000); ok("취소를 누르고 창도 닫힘 → 취소로 끝남", p.status === "error" && p.code === "cancel" && GWC.code(p.text) === "cancel", [p.status, p.text]); }
for (const ext2 of [1, 0]) { const w = mk(), v = w.send({ mode: "check" }), pg = openFor(w, v.id, ext2, 1); await w.clk.until(() => pg.log.some((x) => /^open 49212/.test(x)), 60e3); pg.close(); await w.clk.run(4000); const p = w.p(); ok(`대조하다 닫힘(확장 ${ext2 ? "2.0" : "1.19.2"}) → ${ext2 ? "다시 기다림(읽기만이라 또 해도 됨)" : "안 넣었다고 알림"}`, (ext2 ? p.status === "pending" : p.status === "error" && /아무것도 안 넣었어요/.test(p.text)) && !w.mis.saves.length, [p.status, p.text]); if (ext2) { openFor(w, v.id, 1, 1); const q = await w.end(); ok("  └ 다시 열면 대조를 마침", q.status === "done" && q.chk && !w.mis.saves.length, [q.status, q.text]); } }
{ let bad = 1; const w = mk({ fault: (c) => (bad && c.b && c.b.patch && c.b.patch.doneAt ? { http: 500 } : null) }); w.send(); const pg = w.open(); await w.clk.until(() => w.calls.filter((c) => c.b && c.b.patch && c.b.patch.doneAt).length >= 3, 60e3); await w.clk.run(1000); bad = 0; pg.close(); const p = await w.end(5000); ok("결과를 못 적은 채 닫힘 → 닫히면서 결과를 한 번 더 보냄", p.status === "done" && p.saved === 4, [p.status, p.text]); }
// ---------- 새 확장(2.0)도 창이 닫힌 것을 보고 바로 '어디까지 들어갔는지 모름'을 적음 → 둘 가운데 어느 것이 먼저 닿아도 끝에는 이 창이 아는 것이 남아야 함 (12/31 진짜 크롬에서는 확장 것이 먼저 닿기도 함) ----------
const extSays = (w, id, by) => w.srv.post({ action: "merge", key: "misPush", patch: { status: "error", ext: 1, unsure: 1, code: "closed", doneAt: w.clk.now(), text: "PC 자동입력이 7초 만에 멈춤 · 멈춘 곳: 넣는 중에 자동 창이 닫힘 · 어디까지 들어갔는지 몰라요", by }, if: { id, status: "running", by } });
for (const face of ["next", "now"]) for (const first of [1, 0]) {
  const t = `${face} · ${first ? "확장이 먼저" : "창이 먼저"}`, shut = async (w, id, pg) => { const by = w.p().by; pg.close(); if (first) extSays(w, id, by); await w.clk.run(3000); if (!first) extSays(w, id, by); return w.p(); };
  for (const [step, page] of [["첫 그룹을 여는 중", 120], ["넣기 스크립트를 받는 중", 4000]]) { const w = mk({ face, lat: { page } }), v = w.send(), pg = openFor(w, v.id, 1, 0); await w.clk.until(() => w.p().status === "running", 60e3); await w.clk.run(600); const p = await shut(w, v.id, pg);
    ok(`${t}: 맡고 ${step} 닫힘 → ${first ? "'아무것도 안 넣었어요'로 바로잡음" : "놓아 줌 (확장이 다시 엶)"}`, !w.mis.saves.length && (first ? p.status === "error" && p.code === "closed" && /아무것도 안 넣었어요/.test(p.text) && !p.ext : p.status === "pending" && !p.by), [p.status, p.text]); }
  { const w = mk({ face }), v = w.send(), pg = openFor(w, v.id, 1, 0); await w.clk.until(() => pg.log.filter((x) => /^save/.test(x)).length === 2, 60e3); const p = await shut(w, v.id, pg);
    ok(`${t}: 넣다가 닫힘 → 몇 개를 확인했고 무엇을 확인 못 했는지가 남음`, p.status === "error" && p.code === "closed" && p.saved === 2 && p.total === 4 && /다 3/.test(p.text) && p.res && p.res.miss.some((x) => /^다 3/.test(x)) && !p.ext, [p.text, p.res]); eq("  └ 대조값에 '눌렀으나 모름'(p)으로 남음", (w.known() || {}).p, { 900003: 3 }); }
}
{ /* 넣는 중에 취소하고 닫힘: 누르고 확인 못 한 것이 있으면 '0개 저장'이라고 하지 않음 (앱이 0 을 'MIS는 그대로'로 읽음) */
  const w = mk({ misOpt: { searchMs: 700, saveMs: 4000 } }); w.send(); const pg = w.open(); await w.clk.until(() => pg.log.some((x) => /^save/.test(x)), 60e3); w.cancel(); await w.clk.run(2000); pg.close(); const p = await w.end(5000); ok("취소하고 바로 닫힘 · 누른 것을 확인 못 함 → 저장 0개라고 적지 않음", p.status === "error" && p.code === "cancel" && p.saved == null && p.unsure === 1 && /확인하지 못한 품목 2개/.test(p.text), [p.code, p.saved, p.text]); }
// 넣는 중에 폰이 취소하면 확장(2.0)이 '아무것도 안 넣었어요'라고 적고 창을 바로 닫을 수 있음(12/31 진짜 크롬에서 봄) → 이미 누른 것이 있으면 이 창이 사실로 고쳐 적음, 없으면 확장 글이 맞으니 그대로
for (const face of ["next", "now"]) for (const saves of [1, 0]) {
  const w = mk({ face }), v = w.send(), pg = openFor(w, v.id, 1, 1); await w.clk.until(() => (saves ? w.mis.saves.length === saves : pg.log.some((x) => /^open/.test(x))), 60e3); w.cancel(); const by = w.p().by, n = w.mis.saves.length;
  w.srv.post({ action: "merge", key: "misPush", patch: { status: "error", code: "cancel", doneAt: w.clk.now(), text: "⏹ 전송 취소함 · 폰에서 멈춤\nMIS에 아무것도 안 넣었어요", by }, if: { id: v.id, status: "cancel", by } }); pg.close(); await w.clk.run(3000); const p = w.p();
  ok(`${face}: 취소를 본 확장이 '아무것도 안 넣었어요'라고 적고 닫음 → ${saves ? "이미 누른 품목을 이 창이 바로잡아 적음" : "정말 안 넣었으니 그대로"}`, n === saves && p.status === "error" && (saves ? !/아무것도 안 넣었어요/.test(p.text) && /가 5/.test(p.text) && /나 2/.test(p.text) && p.unsure === 1 : p.code === "cancel" && /아무것도 안 넣었어요/.test(p.text)), [p.status, p.code, p.saved, p.text]); }
// ---------- 닫히려다 되살아남 (뒤로 가기 · 크롬이 화면을 잠깐 넣어 둠): 닫힌다고 적은 뒤에도 스크립트가 이어서 돎. 0.2초마다 모든 때에 ---------- 폰에 멈췄다고 했으면 더 누르지 않음(told). 이미 다 누른 뒤라 읽어 보기만 하고 '모두 저장'으로 고쳐 적는 것은 괜찮음
for (const face of ["next", "now"]) for (const ext2 of [1, 0]) {
  const bad = [], got = { done: 0, error: 0 }; let n = 0;
  for (let at = 0; at < 12000; at += 200) {
    const w = mk({ face }), v = w.send(), pg = openFor(w, v.id, ext2, 0); await w.clk.run(at); if (w.p().status === "done") break; n++; pg.onhide.forEach((f) => f({ persisted: true })); const T = w.clk.now(); await w.clk.run(1500); const told = w.p().status === "error"; await w.clk.run(120e3); const p = w.p(), ours = w.mis.hist.filter((h) => h.who === "우리"), twice = ours.filter((h, i) => ours.findIndex((x) => x.code === h.code) < i).length, later = w.mis.saves.filter((x) => x.at > T + REAL.saveMs + 20).length; /* 이미 누른 저장이 MIS에 닿는 시간(saveMs)보다 뒤 = 그 뒤에 새로 누른 것 */
    if (!/^(done|error)$/.test(p.status) || twice || (told && later) || (p.status === "done" ? all(w) !== WANT : later || (/아무것도 안 넣었어요/.test(p.text) && ours.length))) bad.push(`${at}ms ${p.status} ${all(w)} 두 번 ${twice} 늦게 ${later} ${p.text}`); else got[p.status]++;
  }
  ok(`${face} 서버 · 확장 ${ext2 ? "2.0" : "1.19.2"}: 언제 되살아나도(${n}번) 걸려 있지 않고 · 두 번 안 넣고 · 멈췄다고 알린 뒤에는 안 넣음`, n > 30 && !bad.length && got.error > 5 && got.done > 0, [bad, got]);
}
// ---------- 보내지 말아야 할 때 ----------
{ const w = mk(), pg = w.open(); await w.clk.run(30e3); const n = w.sent().length; pg.close(); await w.clk.run(5000); eq("기다리기만 하던 창을 닫으면 아무것도 안 보냄", w.sent().length, n); }
{ const w = mk({ face: "legacy" }); w.send(); const pg = w.open(); await w.clk.until(() => w.mis.saves.length === 1, 60e3); const n = w.sent().length; pg.close(); await w.clk.run(5000); eq("조건을 모르는 옛 서버에는 안 보냄 (새 전송을 덮을 수 있음 → 예전처럼 폰이 시간으로 앎)", w.sent().length, n); }
{ const w = mk(); w.send(); const pg = w.open(); await w.clk.until(() => w.mis.saves.length === 1, 60e3); w.type({ 가: "7" }); const v = w.send(); pg.close(); await w.clk.run(3000); const p = w.p(); ok("닫히는 순간 이미 새 전송이 와 있으면 그것을 안 건드림", p.id === v.id && p.status === "pending", [p.id === v.id, p.status]); w.open(); const q = await w.end(); ok("  └ 새 전송은 그대로 들어감", q.status === "done" && all(w) === "7,2,3,4", all(w)); }
done("창이 닫히는 순간");
