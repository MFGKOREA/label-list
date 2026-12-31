// 발주가 먼저: 무엇이 돌고 있어도 발주가 오면 비키고 바로 시작, 비킨 수집은 발주 뒤에 이어서 (GA-32 ② · UP-26 · CONTRACT 7번)
//  사용: node order-src/test/gw/ext-e2e-first.mjs [--ext <확장 폴더>] [--only A,B]
import { world, sleep, until, tally, want, slowSales, T } from "./ext-world.mjs";
const { ok, end } = tally("발주가 먼저");
const W = await world({ pages: { "mis-sales.js": slowSales(25000) } }); console.log("# 확장 " + W.ver);
const brief = (x) => ({ status: x && x.status, text: String((x && x.text) || "").slice(0, 160), saved: x && x.saved }), sec = (a) => Math.round((Date.now() - a) / 100) / 10;
const order = async (name, lim = 20) => { // 발주를 누르고 → 맡기까지 · 끝까지
  const t0 = Date.now(), id = await W.press(), got = await until(() => { const p = W.p(); return p.id === id && p.status !== "pending"; }, 90000, 60), pick = sec(t0), r = await W.fin("misPush", id, 90000);
  ok(got && pick <= lim, `${name}: 누른 뒤 ${pick}초 만에 넣기 시작 (${lim}초 안)`); ok(r && r.status === "done" && r.saved === 3, `${name}: 발주를 끝까지 넣음`, brief(W.p())); return r;
};
const reading = () => until(() => W.sp().status === "running", 60000, 80);
const maxWin = async (fn) => { let m = 0, on = true; const lp = (async () => { while (on) { m = Math.max(m, new Set(W.autoPages().map((p) => p)).size); await sleep(150); } })(); await fn(); on = false; await lp; return m; };

if (want("A")) for (const [src, name] of [["phone", "폰에서 누른 수집"], ["pc-close", "마감 수집"], ["pc-hour", "당일 되풀이"], ["srv-close2", "늦은 마감 확인"], ["claude", "클라우드가 부탁한 수집"]]) {
  await W.clean(); const sid = await W.ask({ src }); await reading(); await sleep(1000);
  await order(`A ${name} 중`); const s1 = W.sp(); ok(s1.id === sid && (s1.status === "pending" || s1.status === "running") && !/error/.test(s1.status), `A ${name}: 비킨 수집은 '멈춤'이 아니라 다시 기다림`, brief(s1));
  const s2 = await W.fin("salesPush", sid, 90000); ok(s2 && s2.status === "done", `A ${name}: 발주 뒤에 이어서 다 받음`, brief(W.sp())); await W.calm();
}
if (want("B")) { // 확장이 스스로 받던 것은 멈춤으로 적고 조금 뒤 스스로 다시 냄 (예전 폰 화면도 아는 꼴)
  await W.clean(); await W.ask({ src: "pc" }); await reading(); await order("B 스스로 받던 중"); const s = W.sp(); ok(s.status === "error" && /발주 전송이 먼저/.test(s.text || "") && s.code === "yield", "B 스스로 받던 것은 까닭을 적고 멈춤", brief(s)); await W.calm();
}
if (want("C")) { // 아직 GW·MIS 여는 중
  await W.clean(); let go; W.S.misHold = new Promise((r) => (go = r)); const sid = await W.ask({}); await until(async () => { const j = await W.job(); return j && j.stage === "mis"; }, 40000, 80); setTimeout(() => { go(); W.S.misHold = null; }, 1500);
  await order("C 수집 창이 MIS 를 여는 중"); const s = await W.fin("salesPush", sid, 90000); ok(s && s.status === "done", "C 수집도 이어서 끝남", brief(W.sp())); await W.calm();
}
if (want("D")) { // 창을 새로 열지 않고 같은 창에서
  await W.clean(); await W.ask({}); await reading(); const j0 = await W.job(), n = await maxWin(() => order("D 같은 창에서")); ok(n <= 2, `D 발주 때문에 창이 더 늘지 않음 (가장 많을 때 ${n}개)`); ok(W.S.gw.tries <= 1, `D GW 로그인을 다시 하지 않음 (${W.S.gw.tries}번)`); await W.fin("salesPush", j0 && +j0.id.slice(1), 90000); await W.calm();
}
if (want("E")) { // 사람이 [MIS 직접 열어 보기] 창을 열어 둠 → 감시는 계속, 그 창은 그대로
  await W.clean(); const pop = await W.ctx.newPage(); await pop.goto(`chrome-extension://${W.id}/popup.html`); await pop.evaluate(() => chrome.runtime.sendMessage({ q: "show" })); await sleep(3000); const before = W.autoPages();
  await order("E [MIS 직접 열어 보기] 창이 열려 있어도"); await W.calm(); ok(before.length && before.some((p) => !p.isClosed()), "E 사람이 보는 창은 안 닫음"); for (const p of W.autoPages()) await p.close().catch(() => {}); await pop.close();
}
if (want("F")) { // HR 읽기 탭이 열려 있음
  await W.clean(); W.S.hr = () => "<!doctype html><title>HR</title><body>HR 시험 화면"; const pop = await W.ctx.newPage(); await pop.goto(`chrome-extension://${W.id}/popup.html`); await pop.evaluate(() => chrome.runtime.sendMessage({ q: "hrNow" })); const hr = await until(() => W.ctx.pages().find((p) => /pljec/.test(p.url())), 15000);
  await order("F HR 을 읽는 중"); ok(hr && hr.isClosed(), "F 읽기만 하던 HR 탭은 닫고 비킴"); await pop.close();
}
if (want("G")) { // 누르고 → 새 전송을 또 누름: 앞 창은 닫고 새것을
  await W.clean(); let go; W.S.misHold = new Promise((r) => (go = r)); await W.press(); await until(async () => { const j = await W.job(); return j && j.stage === "mis"; }, 40000, 80); go(); W.S.misHold = null; await order("G 여는 중에 다시 누름", 25); await W.calm();
}
if (want("H")) { // 미리 준비 창(지금은 계획표에서 꺼 둠)이 전송을 받아 끝까지 — 화면의 번호가 달라 '화면이 새로 뜸'으로 잘못 멈추던 것
  await W.clean(); W.S.ajax = { search: 1500, save: 1200 }; /* 넣는 데 몇 초 걸려야 감시가 돎 */ await W.sw(() => { const at = Date.now(); return openJob("order", "w" + at, "발주 입력 중 → MIS 주문등록 미리 열기", { job: { warm: { at, last: at, ttl: 600e3 } } }).then(() => 1); }); /* 여는 때 판단(한국 08~22시)은 periodic.test 가 봄 */ const j = await until(async () => { const x = await W.job(); return x && x.warm && x.stage === "start" ? x : null; }, 60000);
  ok(j, "H 미리 연 창이 주문등록까지 감", await W.logs(4)); await order("H 미리 연 창으로", 5); await W.calm();
}
await W.close(); process.exit(end());
