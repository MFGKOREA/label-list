// 새 폰 화면 + 옛것 섞임 시험 (12/31 GW 에이전트 2.0): 배포는 몇 분에 걸쳐 되고 매장 PC 확장은 며칠 옛 판일 수 있음 → 어느 짝이어도 지금만큼은 되는지. 자료는 모두 지어낸 것
//   node order-src/test/app-gw-compat.mjs
import { world, ok, eq, done, until, sleep, at, inp, reqOf, C, D0 } from "./gw/_app-world.mjs";
const st = (w, re, ms) => until(async () => { const b = await w.bar(); return re.test(b.st) ? b : null; }, ms || 9000);

{ // ---------- 1. 옛 서버 + 옛 확장 1.19.2 + 옛 스크립트: 보내기 → 단계 글 → 결과 (req 를 모르는 PC) ----------
  const w = await world({ srv: "old" }); ok("누르면 목록 확인", (await w.go()) === "conf"); const p = await w.yes(); ok("옛 스크립트가 보는 칸(날짜·번호·상태·개수)이 그대로", p && p.date === D0 && p.id === p.at && p.status === "pending" && p.n === 2 && p.req, p); await sleep(300); ok("보내는 중 막대", /run/.test((await w.bar()).live), await w.bar());
  /* 옛 mis-agent: 받은 값을 통째로 되쓰며 running · 단계 글 */ w.put("misPush", { ...w.push(), status: "running", startAt: Date.now(), by: undefined, prog: "온세물류 넣는 중", progAt: Date.now() }); w.put("misAgent", { at: Date.now(), mode: "ondemand", ver: "1.19.2", job: "mis", step: "경영정보 열기", stepAt: Date.now() }); ok("넣는 중으로", !!(await st(w, /입력중/)), await w.bar());
  w.put("misPush", { ...w.push(), status: "done", doneAt: Date.now(), saved: 2, total: 2, text: "✓ 저장 완료 2/2" }); const b = await st(w, /저장 완료 2\/2개/); ok("저장 완료", !!b, await w.bar()); await w.click("#misBar .mis-s"); const s = await w.sheet(); ok("눌러 보면 옛 스크립트의 글이라도 펼쳐 보여 줌", s.open && /저장 완료 2\/2/.test(s.raw) && s.rawOpen, s); ok("서버가 모르는 요청을 안 보냄", w.posts.every((x) => /^(set|merge|append)$/.test(x.action)), w.posts.map((x) => x.action)); ok("표를 안 실음", w.posts.every((x) => !("tk" in x))); await w.close();
}
{ // ---------- 2. 옛 폰이 보낸 전송(목록 없음)을 새 폰에서 봄 · 취소 ----------
  const old = (m) => ({ date: D0, id: Date.now() - 20e3, at: Date.now() - 20e3, status: "pending", n: 2, ...m }); for (const srv of ["old", "new"]) {
    const w = await world({ srv }); w.put("misPush", old()); await w.open(); ok(`${srv}: 옛 폰의 전송이 보임`, /보내는 중|안 가져감/.test((await w.bar()).st) && /전송 취소/.test((await w.bar()).stop), await w.bar()); await w.click("#misStop"); ok(`${srv}: 취소됨`, !!(await until(() => (w.push() || {}).status === "error" && /^⏹/.test(w.push().text), 5000)), w.push()); ok(`${srv}: 화면`, !!(await st(w, /전송 취소/)), await w.bar()); await w.close(); }
}
{ // ---------- 3. 옛 확장이 적는 '멈춤' 한 줄 · 옛 스크립트의 실패 글 ----------
  const w = await world({ srv: "old", now: "13:00" }), show = async (m) => { w.put("misPush", { date: D0, id: Date.now() - 1e5, at: Date.now() - 1e5, startAt: Date.now() - 9e4, doneAt: Date.now() - 2e3, status: "error", n: 2, ...m }); await w.open(); await w.click("#misBar .mis-s"); return { b: await w.bar(), s: await w.sheet() }; }; const bad = [];
  for (const [t, k] of [["PC가 95초 만에 멈춤 · 멈춘 곳: 자동 창이 닫힘", "closed"], ["MIS 로그인 화면이라 멈췄어요", "mislogin"], ["GW 로그인이 안 됨 · 아이디·비밀번호 확인", "gwlogin"], ["크롬이 팝업을 막음", "popup"]]) { const r = await show({ text: t }), c = C.codeOf(C.code(t)); if (!(r.b.st.includes(c.t) && r.s.open && r.s.do && r.s.raw.includes(t))) bad.push([t, k, C.code(t), r.b.st, r.s.do]); } eq("원인 코드가 없어도 글에서 까닭과 할 일을 찾음", bad, []);
  const r = await show({ text: "아무도 모르는 글" }); ok("모르는 글이면 글을 그대로 보여 줌", r.s.open && /아무도 모르는 글/.test(r.s.raw) && r.s.rawOpen, r.s); await w.close();
}
{ // ---------- 4. 새 서버의 상태 답만으로: 전체를 받기 전에 결과·마감 대조가 보임 (다른 폰이 보낸 전송) ----------
  const w = await world({ now: "13:00" }); await sleep(500); const n = () => w.gets.filter((g) => !g.status && !g.ver && !g.warm && !g.keys).length, n0 = n(); w.fail = (g, q) => (g && !q.status && !q.ver && !q.warm ? "drop" : 0); // 전체 받기가 막혀도
  w.put("misPush", { date: D0, id: Date.now() - 30e3, at: Date.now() - 30e3, startAt: Date.now() - 28e3, by: "t2", status: "error", doneAt: Date.now(), saved: 1, total: 2, n: 2, code: "short", sv: "m31a", res: { miss: ["시험상추 2"] }, text: "글", req: reqOf({ 900001: 3, 900005: 2 }) });
  const b = await until(async () => { const x = await w.bar(); return /1\/2개만 저장/.test(x.st) ? x : null; }, 45000); ok("30초쯤 안에 결과가 보임", !!b, [await w.bar(), n() - n0]); await w.click("#misBar .mis-s"); ok("무엇이 안 들어갔는지까지", /시험상추 2/.test((await w.sheet()).all), await w.sheet()); ok("묻는 쪽 표시(w=app)", w.gets.filter((g) => g.status).every((g) => g.w === "app"), w.gets.filter((g) => g.status).slice(-1)); await w.close();
}
{ // ---------- 5. 상태 답이 옛 요청으로 새 요청을 되돌리지 않음 · 취소해도 보낸 목록이 남음 ----------
  const w = await world({ now: "13:00" }); w.put("misPush", { date: D0, id: Date.now() - 9e5, at: Date.now() - 9e5, status: "done", doneAt: Date.now() - 88e4, saved: 2, total: 2, n: 2, sv: "m31a", req: reqOf({ 900001: 1, 900005: 1 }) }); await w.open(); w.fail = (g, q) => (!g && q.key === "misPush" ? 2500 : 0); await w.go(); await w.click("#misDlg .md-ok"); await sleep(1200); ok("시트에 닿기 전에도 새 전송으로 보임", !/저장 완료/.test((await w.bar()).st), await w.bar()); const p = await until(() => { const x = w.push(); return x && x.status === "pending" ? x : null; }, 6000); w.fail = null; w.take(); await st(w, /입력중/); await w.click("#misStop"); const c = await until(() => (w.push().status === "cancel" ? w.push() : null), 5000); ok("넣는 중 취소: 상태만 바뀌고 보낸 목록·맡은 이름은 그대로", c && c.id === p.id && c.by === "t1" && c.req && C.reqBad(c.req, D0) === "", c); await w.close();
}
{ // ---------- 6. 사람 이름·표가 시트로 안 감 ----------
  const w = await world({ tk: "a".repeat(64) }); await w.go(); await w.yes(); ok("표는 요청 겉에만, 값 안에는 없음", w.posts.every((x) => !JSON.stringify(x.value || x.patch || x.item || "").includes("a".repeat(64)))); ok("시트에도 없음", !JSON.stringify(w.gas.get({ api: "1" })).includes("a".repeat(64))); await w.close();
}
await done("옛것과 섞였을 때의 폰 화면");
