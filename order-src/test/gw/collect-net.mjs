// 통신 · 맡기 · 비키기 (UP-33 · GA-24 · N 관련): 시트 서버가 멈추거나 오류를 내도 40초 안에 되돌아오거나 분명한 글을 남기는가, 한 요청을 두 창이 하지 않는가, 발주 전송이 기다리면 비키는가
//  N1~N6 서버 멈춤·500·HTML·답만 잃음 · N7 라인체크 알림 · N8 종류별 결과 · N9 모르면서 '없음'으로 안 적음 · K1~K3 맡기(새 서버 claim / 옛 서버) · L1~L2 쓰기 표(tk)와 잠금 · Y1~Y4 발주가 먼저
// 사용: node order-src/test/gw/collect-net.mjs [N1 K1 …]
import { open, ALLMENU, FIRST, EMPTY, G } from "./mock/world.mjs";
const GWV = JSON.parse((await import("fs")).readFileSync(new URL("../../../gw-rel.json", import.meta.url), "utf8")).v; // 지금 판
const W = await open(), ok = W.ok, test = W.test, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ALL = { "today-menu.html": ALLMENU }, FAST = { test: { settle: 300, emptyWait: 1200, again: 400 } }, ORD = { kind: "orders", from: "2026-10-28", to: "2026-11-11", src: "auto" }; // 기다리는 시간(12초)은 실제 값 그대로
const good = (r) => r.st === "done" && ((r.d["misOrder.2026-11-07"] || {}).rows || []).length === 2 && ((r.d["misOrder.2026-11-10"] || {}).rows || []).length === 1 && (r.d.misOrderScan || {}).to === "2026-11-11";
const HTML = { status: 200, body: "<!DOCTYPE html><html><title>Google Apps Script</title>서비스에 일시적인 오류가 있습니다</html>" }, E500 = { status: 500 }, isSave = (b, k) => !!b && b.action === "set" && b.key === k;
const count = (f) => { let n = 0; return (b, u, i) => (f(b, u, i) ? ++n : 0); };

// ---------- N. 서버가 이상할 때 ----------
test("N1", async () => {
  const w = await W.world(ALL, { ...FAST, net: (b, u, n) => (n === 0 ? { hang: 30e3 } : null) }), r = await w.run(ORD); ok(good(r) && r.sec < 40, `N1 첫 읽기가 30초 멈춤 → 12초에 끊고 다시 물어 40초 안에 끝 (${r.sec.toFixed(0)}초)`, [r.st, r.text, r.sec]); await w.close();
});
test("N2", async () => {
  const c = count((b) => isSave(b, "misOrder.2026-11-07")), w = await W.world(ALL, { ...FAST, net: (b) => (c(b) === 1 ? { hang: 30e3 } : null) }), r = await w.run(ORD); ok(good(r) && r.sec < 40, `N2 저장이 30초 멈춤 → 다시 저장해 40초 안에 끝 (${r.sec.toFixed(0)}초)`, [r.st, r.text, r.sec]); await w.close();
});
test("N3", async () => {
  const c = count((b) => !b), s = count((b) => isSave(b, "misOrder.2026-11-10")), w = await W.world(ALL, { ...FAST, net: (b) => { const g = c(b), p = s(b); return g === 1 ? HTML : g === 2 ? E500 : p === 1 || p === 2 ? E500 : null; } }), r = await w.run(ORD); ok(good(r) && r.sec < 40, `N3 읽기가 오류 화면(HTML)·500, 저장이 500 두 번 → 모두 다시 해서 됨 (${r.sec.toFixed(0)}초)`, [r.st, r.text]); await w.close();
});
test("N4", async () => { // 계속 안 됨: '요청 없음'으로 조용히 끝나지 않고 확장이 볼 자리에 까닭을 남김
  const w = await W.world(ALL, { ...FAST, net: () => HTML }), r = await w.run(ORD, "today-main.html", 14); ok(r.st === "pending" && !w.opened.length && r.top && r.top.code === "sheet" && /발주앱 시트에 연결이 안 됨/.test(r.top.text), `N4 서버가 계속 오류 화면 → MIS 화면은 안 열고 '시트에 연결이 안 됨' (14초 안)`, [r.st, r.top, w.opened]); await w.close();
  const v = await W.world(ALL, { ...FAST, net: () => ({ hang: 90e3 }) }), q = await v.run(ORD, "today-main.html", 40); ok(q.top && q.top.code === "sheet" && /12초 넘게 답이 없음/.test(q.top.text), "N4 서버가 계속 멈춤 → 40초 안에 분명한 글", [q.top, q.sec]); await v.close();
});
test("N5", async () => { // 잠깐 안 되다가 풀림: 요청이 그대로 있으면 이어서 함
  const t = Date.now(), w = await W.world(ALL, { test: { ...FAST.test, pick: 60e3 }, net: () => (Date.now() - t < 14e3 ? HTML : null) }), r = await w.run(ORD, "today-main.html", 80); ok(good(r) && !r.top, `N5 서버가 14초쯤 뒤 살아나면 창을 새로 안 열어도 이어서 함 (${r.sec.toFixed(0)}초)`, [r.st, r.text, r.top]); await w.close();
});
test("N6", async () => { // 결과를 끝내 못 적음
  const w = await W.world(ALL, { ...FAST, net: (b) => (b && b.action === "merge" && b.key === "salesPush" && b.patch && /done|error/.test(b.patch.status || "") ? E500 : null) }), r = await w.run(ORD, "today-main.html", 30); ok(r.st === "running" && r.top && r.top.code === "sheet" && /결과를 시트에 못 적음/.test(r.top.text) && r.P.orders.status === "done", "N6 마지막 결과를 못 적으면 확장이 볼 자리에 남김 (자료와 종류별 결과는 저장됨)", [r.st, r.top, r.P]); await w.close();
});

test("N7", async () => { // 라인체크 알림: 설정을 못 읽었으면 기본값으로 알리지 않음(KM이 끈 알림이 나가던 것) · 알림 서버가 늦어도 같은 글을 두 번 안 보냄
  const LC = { kind: "linecheck", to: "2026-11-26", src: "pc" }, cfg = (b, u) => !b && decodeURIComponent(u).includes("lineCheck.2026-11-26"), w = await W.world({}, { test: { ...FAST.test, retry: [200, 400] }, net: (b, u) => (cfg(b, u) ? E500 : null) }); w.put("lineCheckCfg", { on: 0 }); w.put("misOrderToday", { day: G.kst().day });
  const r = await w.run(LC, "lc-main.html"); ok(r.st === "error" && r.P.linecheck.code === "sheet" && !w.pushed.length && !r.d["lineCheck.2026-11-26"], `N7 라인체크 설정을 못 읽으면 알리지도 적지도 않고 '시트' 실패로 (${r.sec.toFixed(0)}초)`, [r.st, r.P.linecheck, w.pushed]); await w.close();
  const v = await W.world({}, { test: { ...FAST.test, net: 1500 }, label: 4000 }); v.put("misOrderToday", { day: G.kst().day }); const a = await v.run(LC, "lc-main.html"), b = await v.run(LC, "lc-main.html"); ok(a.st === "done" && b.st === "done" && v.pushed.length === 1 && a.d["lineCheck.2026-11-26"].sent === v.pushed[0].text, `N7 알림 서버가 늦게 답해도 보낸 것으로 적어 같은 글이 두 번 안 감 (${a.sec.toFixed(0)}초)`, [v.pushed, (a.d["lineCheck.2026-11-26"] || {}).sent, b.text]); await v.close();
});

test("N8", async () => { // 종류별 결과를 적을 때만 잠깐 안 됨 → 마지막에 같이 적음 (안 적으면 자료는 저장됐는데 폰·장부에는 그 종류가 안 보임)
  const c = count((b) => b && b.action === "merge" && b.key === "salesPush" && b.patch && !b.patch.status && b.patch.parts && b.patch.parts.orders), w = await W.world(ALL, { test: { ...FAST.test, retry: [200, 400] }, net: (b) => { const n = c(b); return n && n <= 3 ? E500 : null; } }), r = await w.run(ORD); ok(good(r) && (r.P.orders || {}).status === "done" && same(r.P.orders.days2, ["2026-11-07", "2026-11-10", "2026-11-11"]), `N8 종류별 결과를 세 번 다 못 적었으면 마지막 결과에 같이 적음 (${r.sec.toFixed(0)}초)`, [r.st, r.text, r.P]); await w.close();
});
test("N9", async () => { // 0줄인데 그날 매출이 있었는지를 시트에서 못 읽음
  const D = "2026-11-10", w = await W.world({ ...ALL, "menureport.html": FIRST(99, EMPTY) }, { test: { ...FAST.test, retry: [200, 400] }, net: (b, u) => (!b && /keys=forecast(&|$)/.test(u) ? E500 : null) }); w.put("forecast", { [D]: { fc: "", act: "5000000" } });
  const r = await w.run({ kind: "menu", from: D, to: D, src: "auto" }); ok(r.st === "error" && r.P.menu.code === "sheet" && same(r.P.menu.none, []) && same(r.P.menu.left, [D]) && !r.d["menuDay." + D], `N9 그날 매출이 있었는지 모르면 '판매 없음'으로 안 적음 (${r.sec.toFixed(0)}초)`, [r.st, r.text, r.P.menu]); await w.close();
});

// ---------- K. 맡기 ----------
const two = async (w) => { w.put("salesPush", { id: w.now(), at: w.now(), status: "pending", ...ORD }); const p = await Promise.all([w.page("today-main.html"), w.page("today-main.html")]); await Promise.all(p.map((x) => w.go(x))); for (let i = 0; i < 240 && !/done|error/.test((w.kv().salesPush || {}).status); i++) await p[0].waitForTimeout(250); await p[0].waitForTimeout(2500); await Promise.all(p.map((x) => x.close())); return { d: w.kv(), st: w.kv().salesPush.status, text: w.kv().salesPush.text, n: w.opened.filter((x) => x === "orderreport.html").length }; };
test("K1", async () => {
  const w = await W.world(ALL, { ...FAST, srv: "new", net: (b) => (b && b.action === "claim" ? { hang: 1500 } : null) }), r = await two(w), cl = w.posts.filter((b) => b.action === "claim" && b.key === "salesPush" && b.by !== "probe"); ok(good(r) && r.n === 1 && cl.length === 2 && new Set(cl.map((b) => b.by)).size === 2 && r.d.salesPush.sv === GWV, "K1 새 서버: 두 창이 같이 떠도 claim 으로 한 창만 읽음", [r.st, r.n, cl]); await w.close();
});
test("K2", async () => {
  const w = await W.world(ALL, { ...FAST, net: (b) => (b && b.action === "merge" && b.patch && b.patch.status === "running" ? { hang: 800 } : null) }), r = await two(w), cl = w.posts.filter((b) => b.action === "merge" && b.patch && b.patch.status === "running"); ok(good(r) && r.n === 1 && cl.length === 2, "K2 옛 서버(claim 모름): 예전 방식(적고 1초 뒤 다시 보기)으로 한 창만 읽음", [r.st, r.n, cl]); await w.close();
});
test("K3", async () => {
  const c = count((b) => b && b.action === "claim" && b.key === "salesPush"), w = await W.world(ALL, { ...FAST, srv: "new", net: (b) => (c(b) === 1 ? { lost: 1 } : null) }), r = await w.run(ORD); ok(good(r), `K3 맡은 답을 잃어도 같은 창이 다시 물으면 '내가 맡음' (${r.sec.toFixed(0)}초)`, [r.st, r.text, r.top]); await w.close();
});

// ---------- L. 쓰기 표 ----------
test("L1", async () => {
  const tk = "T3".repeat(16), urls = [], w = await W.world(ALL, { ...FAST, ls: { gwTk: tk }, net: (b, u) => { urls.push(u); return null; } }), r = await w.run(ORD); ok(good(r) && w.posts.length > 5 && w.posts.every((b) => b.tk === tk) && !urls.some((u) => u.includes(tk)) && !JSON.stringify(r.d).includes(tk), "L1 표가 있으면 모든 쓰기에 실음 · 주소와 시트에는 안 남음", w.posts.filter((b) => b.tk !== tk).slice(0, 2)); await w.close();
  const v = await W.world(ALL, FAST), q = await v.run(ORD); ok(good(q) && v.posts.every((b) => !("tk" in b)), "L1 표가 없으면(옛 확장) 예전 그대로"); await v.close();
});
test("L2", async () => {
  const w = await W.world(ALL, { ...FAST, srv: "new", net: (b) => (b ? { status: 200, body: JSON.stringify({ ok: false, lock: true, need: "tk", error: "잠금: 이 기기의 표가 필요해요" }) } : null) }), r = await w.run(ORD, "today-main.html", 8); ok(r.st === "pending" && !w.opened.length && r.top && r.top.code === "key" && /요청을 못 맡음 · 잠금/.test(r.top.text) && w.posts.length === 1, "L2 잠겨 있으면 화면을 안 열고 바로 멈춤 (같은 거절을 되풀이해 묻지 않음)", [r.top, w.opened, w.posts.length]); await w.close();
});

// ---------- Y. 발주 전송이 먼저 ----------
const T = G.kst().day, B = (src) => ({ kind: "orders", from: "2026-10-28", to: "2026-11-11", ...(src ? { src } : {}), also: { recv: { from: "2026-10-14", to: "2026-11-13", at: 1 }, xfer: { from: "2026-10-17", to: "2026-11-16", at: 1 } } });
const push = (w, o) => async (p) => { for (let i = 0; i < 200 && !w.opened.includes("orderreport.html"); i++) await p.waitForTimeout(50); w.put("misPush", { id: 5, at: Date.now(), status: "pending", date: T, items: [], ...o }); };
test("Y1", async () => {
  const w = await W.world(ALL, FAST), r = await w.run(B("srv-heal"), "today-main.html", 90, push(w)); ok(r.st === "error" && r.sp.code === "yield" && /^발주 전송이 먼저라 멈춤/.test(r.text) && r.P.orders.status === "done" && same(r.sp.left, ["recv", "xfer"]) && !w.opened.includes("recvreport.html") && r.d.misPush.status === "pending", `Y1 스스로 연 창은 종류 사이에 발주를 보고 비킴 · 남은 종류를 적음 (${r.sec.toFixed(0)}초)`, [r.sp.status, r.sp.code, r.sp.left, r.text, w.opened]); await w.close();
});
test("Y2", async () => {
  const w = await W.world(ALL, FAST), r = await w.run(B(""), "today-main.html", 90, push(w)); ok(r.st === "done" && ["orders", "recv", "xfer"].every((k) => r.P[k].status === "done"), `Y2 폰에서 누른 것은 끝까지 함 (${r.sec.toFixed(0)}초)`, [r.sp.status, r.text]); await w.close();
});
test("Y3", async () => {
  const w = await W.world(ALL, FAST), r = await w.run(B("auto"), "today-main.html", 90, push(w, { at: Date.now() - 25 * 60e3 })); ok(r.st === "done", "Y3 25분 전에 멈춘 채 남은 전송에는 안 비킴", [r.sp.code, r.text]); const q = await w.run(B("auto"), "today-main.html", 90, push(w, { date: "2026-01-01" })); ok(q.st === "done", "Y3 다른 날짜 전송에도 안 비킴", [q.sp.code, q.text]); await w.close();
});
test("Y4", async () => { // 하루씩 읽는 긴 일도 날 사이에 비킴
  const w = await W.world({ ...ALL, __alias: { "menureport.html": "menureport-newpos-002.html" } }, { test: { ...FAST.test, progEvery: 100, watch: 300 } }), r = await w.run({ kind: "menu", from: "2026-10-28", to: "2026-11-19", src: "auto" }, "today-main.html", 90, async (p) => { for (let i = 0; i < 400 && !Object.keys(w.kv()).some((k) => /^menuDay\./.test(k)); i++) await p.waitForTimeout(100); w.put("misPush", { id: 5, at: Date.now(), status: "pending", date: T, items: [] }); });
  const got = ((r.P.menu || {}).days2 || []).length, rem = ((r.P.menu || {}).left || []).length; ok(r.sp.code === "yield" && got > 0 && rem > 0 && got + rem === 23 && same(r.sp.left, ["menu"]) && Object.keys(r.d).filter((k) => /^menuDay\./.test(k)).length === got, `Y4 23일치를 읽는 중에도 날 사이에 비키고 남은 날을 적음 (${got}일 읽고 ${rem}일 남음, ${r.sec.toFixed(0)}초)`, [r.sp.code, r.sp.left, r.text, r.P.menu]); await w.close();
});
await W.done("통신 · 맡기 · 비키기");
