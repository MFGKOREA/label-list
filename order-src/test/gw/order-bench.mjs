// 발주 GW 전송 속도 견주기 (12/11 KM "발주 전송속도 엄청나게"): 예전 코드(BASE 커밋) ↔ 지금 코드를 같은 지연 조건에서 끝까지 돌려 잼
//  진짜 확장 + 가짜 GW·MIS + 진짜 Code.gs(가짜 Apps Script). 진짜 서버로는 요청이 안 나감 — 여기 숫자는 모두 '흉내 낸 조건에서 잰 값'이지 매장에서 잰 값이 아님
//  지연 조건(LAT): net = 구글 왕복(실측: ver=1 가운데 0.83초) · read = 시트를 읽는 요청에 더 드는 시간(실측: status=1 가운데 2.20초 − net)
//   write = 예전 방식 쓰기 한 번(새 줄 쓰고 옛 줄 지움 — 실측 아님: 12/5 실제 전송의 '맡기 6.4초'에서 거꾸로 셈) · inplace = 새 방식 쓰기(그 줄만 고침 — 실측 아님, 두 값으로 돌려 범위를 봄)
//  쓰기·MIS 조회·저장 시간은 예전 코드의 단계 시간이 12/11 실제 전송과 비슷하게 나오도록 맞춘 값(맡기 실제 10.9 ↔ 11.3초 · 넣기 11.7 ↔ 11.0초 · 결과 2.2 ↔ 2.2초)
//  'PC가 봄'만은 가짜 세계가 4.8초 늦음(확장이 3초마다 보는 박자가 늘 같은 자리에 떨어짐) — 그래서 예전 합계는 실제보다 그만큼 큼
// 사용: node order-src/test/gw/order-bench.mjs [--runs 3] [--only old|new] [--inplace 800,1750] [--write 1750] [--net 800] [--read 1400] [--page 330] [--search 1150] [--save 900]
import fs from "fs";
import os from "os";
import path from "path";
import { execFileSync } from "child_process";
import { world, sleep, T, REPO } from "./fast-world.mjs";
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const RUNS = Number(arg("runs", 3)), ONLY = arg("only", ""), BASE = arg("base", "81c8668"); // BASE = 속도 작업 바로 앞 커밋
const LAT = { net: Number(arg("net", 800)), read: Number(arg("read", 1400)), write: Number(arg("write", 1750)) }, INPLACE = String(arg("inplace", "800,1750")).split(",").map(Number);
const PAGE = { pageMs: Number(arg("page", 330)), pagesMs: 150, ajax: { search: Number(arg("search", 1150)), save: Number(arg("save", 900)) }, menu: "menu1.html", grid: "grid2.html" };
// 12/11 실제 전송과 같은 크기: 품목 14개 · 바꿀 것이 있는 주문그룹 한 곳
const input = {}; [1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 13, 14, 16, 17].forEach((i, n) => { input["시험품목" + i] = { s: "1", o: String(1 + (n % 4)) }; });
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "gw-bench-"));
const old = (f) => { const out = path.join(TMP, f.replace(/\//g, "_")); fs.writeFileSync(out, execFileSync("git", ["-C", REPO, "show", BASE + ":" + f])); return out; };
const r1 = (x) => Math.round(x * 10) / 10, med = (a) => { const s = a.filter((x) => x != null && isFinite(x)).sort((x, y) => x - y); return s.length ? r1(s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };

// 폰이 결과를 보는 때: 예전 앱 = 1초마다 상태를 물음(앞 확인이 끝난 뒤 다음 박자) · 새 앱 = 걸어 두고 바뀌면 받음
async function phoneSees(w, id, lp) {
  const t0 = Date.now(); let sig = "";
  for (;;) {
    const at = Date.now(), r = await w.status(lp && sig ? "&wait=20&sig=" + encodeURIComponent(sig) : "");
    sig = (lp && r.sig) || "";
    const s = (r.status || {}).misPush || {};
    if (s.id === id && /done|error/.test(s.status || "")) return Date.now();
    if (Date.now() - t0 > 180000) return null;
    if (!sig) await sleep(1000 - ((Date.now() - at) % 1000));
  }
}
async function once(cfg) {
  const w = await world({ ...PAGE, ...cfg.world, input: JSON.parse(JSON.stringify(input)), saved: {} });
  try {
    await sleep(1500); // 확장이 자리 잡을 때까지
    const t0 = Date.now(), { id } = await w.press(14);
    const seenAt = await phoneSees(w, id, cfg.lp);
    const P = w.gas.peek("misPush") || {}, ag = w.gas.peek("misAgent") || {};
    for (let i = 0; i < 40 && w.misPages().length; i++) { await w.snap(); await sleep(250); }
    const tm = P.tm || {}, posts = w.gas.log.filter((l) => l.m === "POST"), gets = w.gas.log.filter((l) => l.m === "GET");
    return { ok: P.status === "done" && P.saved === 14 && P.total === 14, status: P.status, saved: P.saved, pick: tm.pick, claim: tm.claim, data: tm.data, fill: tm.fill, done: tm.done, mis: tm.mis || null,
      sheet: P.doneAt ? r1((P.doneAt - t0) / 1000) : null, seen: seenAt ? r1((seenAt - t0) / 1000) : null, started: ag.tm && ag.tm.started != null ? ag.tm.started : null, agTm: ag.tm || null,
      posts: posts.length, lockPosts: posts.filter((l) => l.a !== "prog").length, gets: gets.length, text: String(P.text || "").slice(0, 80) };
  } finally { await w.close(); }
}
const CFG = [];
if (ONLY !== "new") CFG.push({ name: "예전", lp: false, world: { code: old("apps-script/order/Code.gs"), pages: { "mis-agent.js": old("mis-agent.js"), "mis.js": old("mis.js") }, lat: { ...LAT, oldWrites: 1 } } });
if (ONLY !== "old") INPLACE.forEach((ip) => CFG.push({ name: `새 방식 (그 줄만 고치는 쓰기 ${ip / 1000}초 가정)`, lp: true, world: { lat: { ...LAT, inplace: ip } } }));
console.log(`# 견주기: 예전 = 커밋 ${BASE} · 가짜 지연 net ${LAT.net} read ${LAT.read} write ${LAT.write}ms · 화면 ${PAGE.pageMs}ms · MIS 조회 ${PAGE.ajax.search} 저장 ${PAGE.ajax.save}ms · ${RUNS}번씩 (오늘 ${T})`);
const out = [];
for (const cfg of CFG) {
  const rs = [];
  for (let i = 0; i < RUNS; i++) { let r; try { r = await once(cfg); } catch (e) { r = { ok: false, err: String(e && e.message ? e.message : e).slice(0, 200) }; } rs.push(r); console.log(`  ${cfg.name} #${i + 1}: ` + JSON.stringify(r)); }
  const good = rs.filter((r) => r.ok), m = (k) => med(good.map((r) => r[k]));
  const row = { name: cfg.name, n: good.length + "/" + rs.length, pick: m("pick"), claim: m("claim"), data: m("data"), fill: m("fill"), done: m("done"), sheet: m("sheet"), seen: m("seen"), posts: m("lockPosts"), gets: m("gets") };
  out.push(row);
}
console.log("\n# 가운데 값 (폰이 누른 뒤 몇 초) — 흉내 낸 조건에서 잰 값");
console.log("구분 | 성공 | PC가 봄 | 맡음 | 자료 | MIS 넣기 끝 | 결과 적기 시작 | 시트에 결과 | 폰에 결과 | 시트 쓰기 수 | 읽기 수");
out.forEach((r) => console.log(`${r.name} | ${r.n} | ${r.pick} | ${r.claim} | ${r.data} | ${r.fill} | ${r.done} | ${r.sheet} | ${r.seen} | ${r.posts} | ${r.gets}`));
console.log("\n# 실제 12/11 전송(시트 기록 misPush.tm, 확장 1.19.2): PC가 봄 11.0 · 맡음 21.9 · 자료 21.9 · MIS 넣기 끝 33.6 · 결과 적기 시작 35.8초");
fs.rmSync(TMP, { recursive: true, force: true });
process.exit(out.every((r) => !/^0\//.test(r.n)) ? 0 : 1);
