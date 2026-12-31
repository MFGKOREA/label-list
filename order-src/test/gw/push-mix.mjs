// 옛것과 새것이 섞인 조합 시험: 서버(새 · 12/11 · 더 옛것) × 폰(새 · 옛) × 스크립트(자동 대기 · 넣기, 새 · 옛) × 여는 길(1.19.2 · 미리 연 창 · 새 확장이 미리 맡음 · 북마크)
//  배포는 서버 → Pages 차례로 몇 분 사이에 되고, 폰은 며칠, 북마크로 켜 둔 탭도 며칠 옛것일 수 있음. 어느 조합에서도 전송 두 번(보통 · 고친 뒤 다시)이 바르게 끝나야 함. 자료는 모두 지어낸 것
// 사용: node order-src/test/gw/push-mix.mjs · 새 서버 코드로: GW_CODE=…/Code.gs node …
import { world, oldFile, fileOf, GWC, ok, eq, done } from "./push-lab.mjs";
const OLD = { "mis.js": oldFile("mis.js"), "mis-agent.js": oldFile("mis-agent.js") }, NEW = { "mis.js": fileOf("mis.js"), "mis-agent.js": fileOf("mis-agent.js") }, all = (w) => w.mis.line.map((x) => x.q).join(",");
const FACE = { next: "새 서버", now: "12/11 서버", legacy: "더 옛 서버" }, WAY = { ext1: "확장 1.19.2", warm: "미리 연 창", ext2: "새 확장이 미리 맡음", book: "북마크 탭" };
if (!OLD["mis.js"]) console.log("(git 기록이 없어 옛 스크립트 조합은 못 봄)");
let n = 0;
for (const face of Object.keys(FACE)) for (const phone of ["새", "옛"]) for (const agent of ["새", "옛"]) for (const mis of ["새", "옛"]) {
  if (!OLD["mis.js"] && (agent === "옛" || mis === "옛")) continue; const bad = [];
  for (const way of Object.keys(WAY)) {
    if (way === "ext2" && (agent === "옛" || face === "legacy")) continue; /* 새 확장은 약속(__gwClaim)을 아는 스크립트와 서버일 때만 미리 맡음 */
    const w = world({ face, pages: { "mis.js": mis === "새" ? NEW["mis.js"] : OLD["mis.js"], "mis-agent.js": agent === "새" ? NEW["mis-agent.js"] : OLD["mis-agent.js"] } }), old = phone === "옛"; w.app({ 가: "5", 나: "2", 다: "3" }); n++;
    let pg = null; const go = async (o) => { // 보내고 끝까지
      if (way === "book" || way === "warm") { if (!pg) { pg = w.open(way === "book" ? { quiet: false } : { warm: 1 }); await w.clk.run(3000); } }
      const v = w.send({ old, ...o }); if (way === "warm") pg.W.__misKick(); if (way === "ext1") w.open();
      if (way === "ext2") { const by = "x" + v.id % 1e5, r = w.srv.post({ action: "claim", key: "misPush", id: v.id, date: w.D, by, startAt: w.clk.now() }); await w.clk.run(3000); w.open({ mark: "o" + v.id, ...(r.won ? { claim: { id: v.id, by, startAt: w.clk.now() } } : {}) }); }
      const p = await w.end(60e3); await w.clk.run(4000); return p; };
    const p = await go(); if (p.status !== "done" || all(w) !== "5,2,3,0" || p.saved !== 3 || w.mis.saves.length !== 2) bad.push(`${WAY[way]} 첫 전송: ${p.status} ${all(w)} ${p.text}`);
    if (agent === "새" && mis === "새" && !(p.res && p.sv)) bad.push(`${WAY[way]} 첫 전송: 결과 칸이 없음`); eqK(w, { 900001: 5, 900002: 2, 900003: 3 }, "첫 전송");
    // 앱에서 가 5 → 6, 나는 지움. MIS에서는 사람이 다 3 → 7
    w.type({ 가: "6", 나: "" }); w.mis.hand("900003", 7); const q = await go(old ? {} : { zero: ["나"] });
    if (q.status !== "done" || all(w) !== "6,0,7,0") bad.push(`${WAY[way]} 다시 보냄: ${q.status} ${all(w)} (6,0,7,0 이어야) ${q.text}`); if (w.cells().다 !== "7") bad.push(`${WAY[way]} 다시 보냄: 앱 칸이 MIS(7)를 안 따라옴 ${w.cells().다}`); eqK(w, { 900001: 6, 900002: 0, 900003: 7 }, "다시 보냄");
    function eqK(w1, want, t) { const k = (w1.known() || {}).q || {}; if (Object.keys(want).some((c) => k[c] !== want[c])) bad.push(`${WAY[way]} ${t}: 대조값 ${JSON.stringify(k)}`); }
  }
  ok(`${FACE[face]} · ${phone} 폰 · ${agent} 자동 대기 · ${mis} 넣기`, !bad.length, bad);
}
ok("조합 수", n >= (OLD["mis.js"] ? 80 : 20), n);
// 폰은 새것으로 보냈다가 옛것(다른 폰)으로 또 보냄: 앞 전송의 목록이 남아 있어도 지금 앱 칸을 씀 → 서버마다
for (const face of Object.keys(FACE)) { const w = world({ face }); w.app({ 가: "5", 나: "2" }); w.send(); w.open(); await w.end(); await w.clk.run(3000); w.type({ 가: "8", 다: "3" }); w.send({ old: 1 }); w.open(); const p = await w.end(); ok(`${FACE[face]}: 새 폰 → 옛 폰 차례로 보내도 지금 칸 그대로`, p.status === "done" && all(w) === "8,2,3,0", [p.status, all(w), p.text]); }
// 새 폰이 '대조만'을 눌렀는데 새것이 받음 → 옛 폰이 이어서 보냄: 대조 표시가 남아 넣지 않고 끝나면 안 됨
for (const face of ["next", "now"]) { const w = world({ face }); w.app({ 가: "5" }); w.send({ mode: "check" }); w.open(); await w.end(); await w.clk.run(3000); w.type({ 나: "2" }); w.send({ old: 1 }); w.open(); const p = await w.end(); ok(`${FACE[face]}: 대조 다음에 옛 폰이 보냄 → 넣거나, 못 넣으면 까닭을 말함`, (p.status === "done" && all(w) === "5,2,0,0") || (p.status === "error" && p.code === "badreq" && !w.mis.saves.length), [p.status, all(w), p.text]); }
// 켜 둔 옛 북마크 탭은 안 연 업체(한성물산)의 대조값을 지우고 적음 → 이 PC에 남은 것으로 이어 감: MIS의 4는 우리가 넣은 것이니 앱에서 바꾼 8이 들어가야 함 (모르면 '사람이 MIS에서 고친 4'로 보고 앱을 4로 되돌림)
if (OLD["mis.js"]) for (const face of ["next", "now"]) {
  const w = world({ face }), go = async (o) => { w.send(o); w.open(); const p = await w.end(); await w.clk.run(3000); return p; }; w.app({ 가: "5", 라: "4" }); await go(); Object.assign(w.pages, OLD); w.type({ 라: "" }); await go({ old: 1 }); const lost = !("900004" in ((w.known() || {}).q || {})), was = all(w); Object.assign(w.pages, NEW); w.type({ 라: "8" }); const p = await go();
  ok(`${FACE[face]}: 옛 탭이 대조값을 지우고 적은 뒤에도 앱에서 바꾼 수량이 들어감`, lost && was === "5,0,0,4" && p.status === "done" && all(w) === "5,0,0,8", [lost, was, p.text, all(w)]);
}
done("옛것·새것 조합");
