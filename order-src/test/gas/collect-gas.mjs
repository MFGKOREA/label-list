// 자동 수집(collect.py)을 진짜 Code.gs 에 붙여 돌려 봄: 옛 서버(2.0 앞)와 지금 저장소의 서버 둘 다에서 '빠진 것만, 겹치지 않게, 한 창에 3종까지' 채우나
//  매장 PC 는 확장 1.19.2 + 옛 mis-sales.js 처럼 움직이는 가짜(상태를 되풀이해 묻고 → 맡고 → 종류마다 적고 → 끝냄). 자료는 모두 지어낸 것 · 바깥 주소는 안 부름
//  사용: node order-src/test/gas/collect-gas.mjs [다른 Code.gs …]
import { execFile, execFileSync } from "child_process";
import fs from "fs";
import http from "http";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import { gasServer } from "../gw/gas-srv.mjs";
import { G } from "../../auto/gw.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../.."), TMP = fs.mkdtempSync(path.join(os.tmpdir(), "collect-gas-"));
const OLD = path.join(TMP, "Code.old.gs"); fs.writeFileSync(OLD, execFileSync("git", ["-C", ROOT, "show", "95e341c:apps-script/order/Code.gs"], { maxBuffer: 1 << 26 }));
let n = 0, bad = 0; const ok = (name, c, more) => { n++; if (!c) bad++; console.log(`${c ? "✓" : "✗"} ${name}${c || more === undefined ? "" : "\n    " + JSON.stringify(more).slice(0, 900)}`); };
const at = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`), sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 어제까지 다 있는 매장의 아침 (빠진 것은 o.less 로 뺌)
function seed(put, now, less) {
  const T = G.kst(now).day, Y = G.addDay(T, -1), m = at(T, "08:50"), D = { "master.order": { rows: Array.from({ length: 120 }, (_, i) => [i]) }, forecast: {}, gwScout: { at: 1 }, hourShare: { at: m, to: Y }, misPush: { id: 1, date: Y, status: "done", at: at(Y, "13:00"), doneAt: at(Y, "13:01") } };
  D["ledgerMis." + G.addDay(T.slice(0, 8) + "01", -1).slice(0, 7)] = { at: 1, rows: [1] };
  G.days(G.addDay(T, -40), Y).forEach((d) => { const t = at(G.addDay(d, 1), "08:55"), h = { menu: "메뉴명(S)", cols: ["메뉴명(S)"] }; D.forecast[d] = { fc: "100", act: "90" }; D["menuDay." + d] = { at: t, rows: [{ m: "a", q: 1 }], h }; D["setDay." + d] = { at: t, rows: [{ m: "a", q: 1 }], h }; });
  D.misRecvScan = { at: m, from: G.addDay(Y, -30), to: Y, days: 9 }; D.misOrderScan = { at: m, from: G.addDay(Y, -14), to: Y, days: 9 }; D.misXferScan = { at: m, from: G.addDay(T, -30), to: T, days: 2, n: 3 };
  D.salesPush = { id: m - 60e3, at: m - 60e3, status: "done", doneAt: m, kind: "gross", src: "pc", parts: { gross: { status: "done", doneAt: m, text: "읽음" } } }; D.misAgent = { at: now - 60e3, mode: "ondemand", ver: "1.19.2" };
  less(D, { T, Y, m }); Object.keys(D).forEach((k) => put(k, D[k])); return D;
}

// 매장 PC: 옛 확장처럼 표시(w) 없이 상태를 묻고, 기다리는 요청이 있으면 옛 mis-sales.js 처럼 읽어 적음
function shop(call, clock, stop) {
  const seen = new Set(), wins = [];
  const post = (b) => call("POST", "", b), merge = (patch) => post({ action: "merge", key: "salesPush", patch });
  async function read(sp) {
    const T = G.kst(clock()).day, Y = G.addDay(T, -1), ks = [sp.kind || "gross"].concat(Object.keys(sp.also || {})); wins.push({ src: sp.src, ks, keep: Object.keys(sp.parts || {}) });
    await merge({ status: "running", startAt: clock(), by: "tab" });
    for (const k of ks) {
      const a = k === (sp.kind || "gross") ? sp : sp.also[k], from = a.from || Y, to = a.to || Y, t = clock();
      if (k === "gross") { const fc = (await call("GET", "&keys=forecast")).data.forecast; G.days(from, to).forEach((d) => { fc[d] = { ...(fc[d] || {}), act: "88" }; }); await post({ action: "merge", key: "forecast", patch: fc }); }
      else if (k === "menu" || k === "sets") for (const d of a.redo || G.days(from, to)) await post({ action: "set", key: (k === "menu" ? "menuDay." : "setDay.") + d, value: { at: t, rows: [{ m: "a", q: 1 }], h: { menu: "메뉴명(S)", cols: ["메뉴명(S)"] } } });
      else await post({ action: "set", key: { recv: "misRecvScan", orders: "misOrderScan", xfer: "misXferScan" }[k] || "gwScout", value: { at: t, from, to, days: 5, n: 7 } });
      await merge({ parts: { [k]: { status: "done", doneAt: clock(), text: "읽음", days: 1 } } });
    }
    await merge({ status: "done", doneAt: clock(), text: "읽음" });
  }
  (async () => { while (!stop.v) { const s = (await call("GET", "&status=1")).status || {}, sp = s.salesPush || {}; if (sp.status === "pending" && !seen.has(sp.id)) { seen.add(sp.id); await read((await call("GET", "&keys=salesPush")).data.salesPush); } await sleep(250); } })();
  return wins;
}

async function day(code, now, less, o = {}) {
  const off = now - Date.now(), clock = () => Date.now() + off, sv = gasServer(code), R = Date, stop = { v: false };
  sv.g.ctx.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(clock()); } static now() { return clock(); } }; sv.g.hooks.now = clock;
  Object.assign(sv.g.props, o.props || {}); seed((k, v) => { sv.g.ctx.write_(k, v); }, now, less); sv.g.ctx.bump_();
  const call = (m, q, b) => sv.handle(m, new URL("http://x/x?api=1" + q), b && JSON.stringify(b));
  const http1 = http.createServer((q, r) => { let t = ""; q.on("data", (c) => { t += c; }); q.on("end", async () => { const a = await sv.handle(q.method, new URL("http://x" + q.url), t); r.setHeader("Content-Type", "application/json"); r.end(JSON.stringify(a)); }); });
  await new Promise((r) => http1.listen(0, "127.0.0.1", r));
  const wins = o.pcOff ? [] : shop(call, clock, stop); if (!o.pcOff) await sleep(400); /* 확장은 켜져 있는 동안 늘 묻고 있음 */
  const iso = new Date(now + 9 * 3600e3).toISOString().slice(0, 16);
  const run = await new Promise((r) => execFile("python3", [path.join(ROOT, "order-src/auto/collect.py"), "--now", iso, "--poll", "0.3", "--resend", "2", "--wait", String(o.wait || 9), "--backup", TMP], { env: { ...process.env, ORDER_API_TEST: `http://127.0.0.1:${http1.address().port}/x` } }, (e, so, se) => r({ code: e ? e.code : 0, out: so + se })));
  stop.v = true; await sleep(300); http1.close(); http1.closeAllConnections();
  const D = sv.g.get({ api: "1" }).data, log = (D.collectLog || []).slice(-1)[0] || {};
  return { ...run, wins, D, log, st: (k) => G.kindState(D, k, clock()).st, all: () => Object.keys(G.KINDS).every((k) => G.kindState(D, k, clock()).st === "final") };
}

const N = at("2026-12-31", "10:13"), Y = "2026-12-30";
const empty = (D, { T }) => { const t = at(T, "09:23"), z = (x) => ({ status: "done", doneAt: t, text: x + " 조회 결과 없음", days: 0 }); D.misRecvScan = { at: at(Y, "09:10"), from: "2026-11-29", to: "2026-12-29", days: 9 }; D.misOrderScan = { at: at(Y, "09:10"), from: "2026-12-15", to: "2026-12-29", days: 9 }; D.misXferScan = { at: t, from: "2026-12-01", to: T, days: 0, n: 0 };
  D.salesPush = { id: t - 40e3, at: t - 40e3, startAt: t - 35e3, doneAt: t, status: "done", kind: "recv", src: "pc", text: "읽음", parts: { recv: z("입고현황"), orders: z("주문현황"), xfer: z("매장간재고이동"), gross: { status: "done", doneAt: at(T, "08:52"), text: "읽음" } } }; };
const six = (D) => { empty(D, { T: "2026-12-31" }); D.salesPush = { id: 5, at: at(Y, "10:00"), status: "done", doneAt: at(Y, "10:02"), kind: "gross" }; delete D.misXferScan; D.forecast[Y] = { fc: "100" }; delete D["menuDay." + Y]; delete D["setDay." + Y]; };

ok("클라우드가 쓰는 칸은 보내기 잠금 밖 (예약 작업에는 표가 없음)", [["set", "salesPush"], ["merge", "salesPush"], ["set", "collectLog"], ["set", "schoolEv"], ["set", "promoEv"], ["append", "learnlog"]].every(([action, key]) => !G.lockNeed({ action, key }, null).length) && !G.salesBad(G.healReq([{ k: "recv", from: Y, to: Y }, { k: "orders", from: Y, to: Y }], null, N, "auto"), N));
for (const [name, code] of [["옛 서버", OLD], ["지금 서버", path.join(ROOT, "apps-script/order/Code.gs")], ...process.argv.slice(2).map((p) => [p.split("/").slice(-4)[0], p])]) {
  const neu = /function gwTick_/.test(fs.readFileSync(code, "utf8")), who = neu ? "srv-heal" : "auto"; console.log(`— ${name}${neu ? " (스스로 채우는 새 판)" : " (스스로 못 채우는 판)"}`);
  let r = await day(code, N, () => {}); ok("빠진 것 없음 → 창 0, 기록 최신", r.code === 0 && !r.wins.length && r.log.r === "fresh", r);
  r = await day(code, N, empty); const big = r.wins.filter((w) => w.ks.join() === "recv,orders,xfer");
  ok(`12/31 모양(0줄인데 성공) → 입고·주문현황·이동을 한 창에서 다시 읽음 (부탁한 쪽 ${who})`, r.code === 0 && r.wins.length === 1 && big.length === 1 && r.wins[0].src === who && r.all() && (r.log.r === "ok" || (neu && r.log.r === "fresh")) /* 새 서버는 PC 가 묻는 순간 바로 부탁하므로 이 스크립트가 볼 때는 이미 끝났을 수 있음 */, { code: r.code, wins: r.wins, log: r.log, out: r.out });
  ok("  오늘 받아 둔 Gross 기록이 요청에 남음 (옛 확장이 또 읽지 않게)", !!big[0] && big[0].keep.includes("gross"), r.wins);
  r = await day(code, N, six); ok(neu ? "여섯 가지가 모두 없음 → 앞 셋은 바로, 나머지는 서버가 15분 뒤에 이어서 (최신이라고 안 적음)" : "여섯 가지가 모두 없음 → 창 두 번에 3종씩, 모두 받음",
    r.wins.every((w) => w.ks.length <= 3) && r.st("recv") === "final" && r.st("orders") === "final" && (neu ? r.code === 2 && r.wins.length === 1 && r.log.r === "skip" : r.code === 0 && r.wins.length === 2 && r.all() && r.log.r === "ok"), { code: r.code, wins: r.wins, log: r.log, out: r.out });
  r = await day(code, N, (D, x) => { empty(D, x); D.misAgent.at = N - 3600e3; }, { pcOff: 1 }); ok("PC 꺼짐 → 요청 없음, 기록 pc_off", r.code === 2 && r.log.why === "pc_off" && r.D.salesPush.src !== "auto", { code: r.code, log: r.log, out: r.out });
  r = await day(code, N, (D, x) => { empty(D, x); D.misPush = { id: N - 20e3, at: N - 20e3, date: x.T, status: "running", by: "tab0", startAt: N - 15e3, n: 3 }; }, { wait: 4 }); ok("발주 전송 중 → 수집 창 0, 기록 ordering", r.code === 2 && !r.wins.length && r.log.why === "ordering", { code: r.code, wins: r.wins, log: r.log, out: r.out });
  if (neu) { r = await day(code, N, empty, { props: { GW_HEAL: "off", GW_LOCK: "on" } }); ok("새 서버의 스스로 채우기를 끄면 → 예전처럼 여기서 부탁 (보내기 잠금이 켜져 있어도 표 없이)", r.code === 0 && r.wins.length === 1 && r.wins[0].src === "auto" && r.all(), { code: r.code, wins: r.wins, log: r.log, out: r.out }); }
}
console.log(bad ? `\n실패 ${bad} / ${n}` : `\n모두 통과: ${n}`); fs.rmSync(TMP, { recursive: true, force: true }); process.exit(bad ? 1 : 0);
