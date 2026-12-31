// 폰 알림 스크립트(auto/alert.mjs)를 통째로 돌려 봄: 가짜 시트 서버(옛 판 = 시트 전체 · 새 판 = ?gw=1 건강 답) → 크롬(chromium)으로 앱을 열어 86을 셈 → 글과 끝값
//  사용: node order-src/test/gw/alert-run.mjs   (자료는 모두 지어낸 것 · 시트에 쓰지 않음)
import { spawn } from "child_process";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { G } from "../../auto/gw.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
let n = 0, bad = 0; const ok = (name, c, more) => { n++; if (!c) { bad++; console.log(`✗ ${name}${more === undefined ? "" : "\n    " + JSON.stringify(more).slice(0, 900)}`); } else console.log(`✓ ${name}`); };
const T = "2026-12-29", at = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`), back = (k) => G.addDay(T, -k), Y = back(1);
function sheet(less) {
  const D = { "master.order": { at: "2026-12-01", cols: ["name", "code", "vendor", "unit"], rows: Array.from({ length: 60 }, (_, i) => ({ name: "지어낸 품목 " + (i + 1), code: String(100001 + i), vendor: "가상상사", unit: "EA" })) }, forecast: {}, misAgent: { at: at(T, "10:04"), ver: "1.19.2" }, salesPush: { id: 2, at: at(T, "08:40"), status: "done", doneAt: at(T, "08:41"), kind: "gross" }, collectLog: [{ t: `${T} 09:33`, r: "fresh", why: "fresh" }] };
  G.days(back(35), Y).forEach((d) => { const t = at(G.addDay(d, 1), "08:40"); D.forecast[d] = { fc: "100", act: "90" }; D["menuDay." + d] = { at: t, rows: [], h: { menu: "메뉴명(S)" } }; D["setDay." + d] = { at: t, rows: [] }; });
  D.misRecvScan = { at: at(T, "08:42"), to: Y, days: 9 }; D.misOrderScan = { at: at(T, "08:42"), to: Y, days: 9 }; D.misXferScan = { at: at(T, "08:42"), to: T, days: 2 }; if (less) less(D); return D;
}
async function run(D, o = {}) {
  const got = [], s = http.createServer((q, r) => { const u = new URL("http://x" + q.url); got.push(q.method + " " + u.search); r.setHeader("Content-Type", "application/json"); r.end(JSON.stringify(o.srv && u.searchParams.get("gw") ? { ok: true, ...o.srv } : { ok: true, data: D })); });
  await new Promise((r) => s.listen(0, "127.0.0.1", r));
  const p = spawn("node", ["--import", path.join(ROOT, "order-src/test/hermetic.mjs"), path.join(ROOT, "order-src/auto/alert.mjs"), "--at", `${T}T${o.hm || "10:05"}`, ...(o.args || [])], { env: { ...process.env, ORDER_API_TEST: `http://127.0.0.1:${s.address().port}/x` } }); let out = "", err = "";
  p.stdout.on("data", (b) => { out += b; }); p.stderr.on("data", (b) => { err += b; }); const code = await new Promise((r) => p.on("close", r)); s.close(); s.closeAllConnections(); return { code, out: out.trim(), err: err.trim(), got };
}
let r = await run(sheet()); ok("옛 서버 · 다 있는 아침 → 알림 없음 (끝값 0)", r.code === 0 && r.out === "알림 없음", r);
ok("  물음 한 번(시트 전체), 보낸 쪽 표시(w=cloud), 쓰기 없음", r.got.length === 1 && /w=cloud/.test(r.got[0]) && r.got.every((x) => x.startsWith("GET")), r.got);
r = await run(sheet((D) => { G.days(back(5), Y).forEach((d) => { D.forecast[d].act = ""; }); })); ok("옛 서버 · 매출이 며칠 끊김 → GW 한 줄 (끝값 10)", r.code === 10 && /^GW 확인 필요 1 · 실제 매출 12\/23까지/.test(r.out), r);
r = await run(sheet((D) => { D.misAgent.at = at(T, "08:30"); })); ok("PC 한 시간 꺼짐 → 폰 글은 '알림 없음', 기록만 표준 오류에", r.code === 0 && r.out === "알림 없음" && /기록만/.test(r.err), r);
const S = { now: at(T, "10:05"), pcAt: at(T, "10:04"), health: { score: 70, rows: [{ k: "push", t: "발주 전송", v: "멈춤", s: "bad", why: "까닭", do: "" }] }, brief: ["전송: 가", "자료: 나", "할 일: 다"], alerts: [], sent: [], alertMode: "log" };
r = await run(sheet(), { srv: S }); ok("새 서버 · 건강 답과 시트를 따로 받아 같은 규칙으로 → 새 빨강(전송)은 기록만", r.code === 0 && r.out === "알림 없음" && /발주 전송/.test(r.err) && r.got.length === 2, r);
r = await run(sheet(), { srv: S, args: ["--brief"] }); ok("--brief 를 주면 세 줄이 맨 위에 (기본은 안 붙음)", r.code === 10 && r.out.split("\n").slice(0, 3).join("|") === "전송: 가|자료: 나|할 일: 다", r);
r = await run({ "master.order": { rows: [] } }); ok("시트가 비면 아무 말도 안 함 (끝값 3)", r.code === 3, r);
console.log(bad ? `\n실패 ${bad} / ${n}` : `\n모두 통과: ${n}`); process.exit(bad ? 1 : 0);
