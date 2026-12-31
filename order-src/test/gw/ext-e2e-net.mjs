// 시트가 이상할 때(500·HTML·느림·오류 답)와 빨리 집기(기다렸다 받기) (GA-32 ⑤ · UP-25)
//  '못 읽음'과 '요청 없음'을 나눠야 함: 예전엔 오류 답을 빈 상태로 봐서 도는 전송을 없는 것으로 여겼음
import { world, sleep, until, tally, want } from "./ext-world.mjs";
const { ok, end } = tally("시트 고장·빨리 집기");
const W = await world({ ajax: { search: 1000, save: 700 } }); console.log("# 확장 " + W.ver);
const brief = (x) => ({ status: x && x.status, text: String((x && x.text) || "").slice(0, 160), saved: x && x.saved }), sec = (a) => Math.round((Date.now() - a) / 100) / 10;
const BAD = [["500", { status: 500, body: "Server Error" }], ["HTML 안내 화면", { status: 200, body: "<!doctype html><title>Google Drive</title>지금은 열 수 없어요" }], ["오류 답", { status: 200, type: "application/json", body: '{"ok":false,"error":"잠깐 안 돼요"}' }], ["빈 답", { status: 200, type: "application/json", body: "{}" }]];

if (want("A")) for (const [name, bad] of BAD) { // 창을 여는 동안 10초쯤 고장 → 전송을 놓지 않고 이어 감
  await W.clean(); let go; W.S.misHold = new Promise((r) => (go = r)); const id = await W.press(); await until(async () => { const j = await W.job(); return j && j.stage === "mis"; }, 40000, 80);
  W.S.sheet = ({ u }) => (u.searchParams.get("status") ? bad : null); await sleep(9000); const j = await W.job(); ok(j && j.id === "o" + id, `A ${name}: 고장 난 동안 하던 일을 놓지 않음`, j); W.S.sheet = null; go(); W.S.misHold = null;
  const r = await W.fin("misPush", id, 90000); ok(r && r.status === "done" && r.saved === 3, `A ${name}: 돌아오면 끝까지 넣음`, brief(W.p())); await W.calm();
}
if (want("B")) { // 쉬는 동안 고장 → 돌아오면 곧 집음
  await W.clean(); W.S.sheet = () => BAD[0][1]; await sleep(12000); const id = await W.press(); await sleep(1500); W.S.sheet = null; const t0 = Date.now(); await until(() => W.job(), 40000, 80); const s = sec(t0); ok(s <= 12, `B 시트가 돌아온 뒤 ${s}초 만에 집음 (12초 안)`); const r = await W.fin("misPush", id); ok(r && r.status === "done", "B 끝까지 넣음", brief(W.p())); await W.calm();
}
if (want("C")) { // 넣는 동안 상태 답이 이상함 → 넣던 창을 닫지 않음
  await W.clean(); const id = await W.press(); await until(() => W.p().status === "running", 60000, 50); let n = 0; W.S.sheet = ({ u }) => (u.searchParams.get("status") && u.searchParams.get("w") === "pc" && n++ < 6 ? BAD[2][1] : null); const r = await W.fin("misPush", id, 90000); ok(r && r.status === "done" && r.saved === 3, "C 넣는 동안 오류 답이 와도 창을 닫지 않고 끝까지", brief(W.p())); await W.calm();
}
if (want("D")) { // 느린 시트 (답마다 6초)
  await W.clean(); W.S.sheet = () => ({ wait: 6000 }); const id = await W.press(), r = await W.fin("misPush", id, 170000); ok(r && r.status === "done" && r.saved === 3, "D 답이 6초씩 걸려도 끝까지 넣음", brief(W.p())); W.S.sheet = null; await W.calm();
}
if (want("E")) { // 쉬는 동안 묻는 횟수 · 누른 뒤 앎
  await W.clean(); await sleep(2500); const sum = () => (W.reads.status || 0) + (W.reads.wait || 0), n0 = sum(); await sleep(60000); const n = sum() - n0; ok(n >= 2 && n <= 6, `E 쉬는 1분 동안 시트에 ${n}번 물음 (2~6번 · 예전 약 13~20번)`);
  const got = []; for (let i = 0; i < 5; i++) { await W.clean(); await sleep(700 + i * 900); const t0 = Date.now(), id = await W.press(); await until(() => W.job(), 30000, 40); got.push(sec(t0)); await W.fin("misPush", id); await W.calm(); } const mid = got.slice().sort((a, b) => a - b)[2]; ok(mid < 2, `E 누른 뒤 창을 열기까지 가운데 ${mid}초 (${got.join(" · ")}초 · 2초 안)`);
}
if (want("F")) { // 계획표로 기다리기를 끌 수 있음
  await W.clean(); await W.set({ planCfg: { limits: { waitSec: 0 } } }); await sleep(23000); const a = W.reads.wait || 0; await sleep(10000); ok((W.reads.wait || 0) - a <= 1, "F 계획표 waitSec 0 이면 예전처럼 3초마다 짧게 물음", W.reads); await W.del("planCfg");
}
if (want("G")) { // 옛 서버(지문 없음): 3초마다
  await W.clean(); const plain = async ({ u }) => { if (!u.searchParams.get("status")) return null; const d = W.gas.g.get({ api: "1", status: "1" }); return { type: "application/json", status: 200, body: JSON.stringify({ ok: true, status: d.status, ver: "1", locked: false }) }; }; W.S.sheet = plain; await sleep(22000); const n0 = W.reads.status || 0; await sleep(12000); const n = (W.reads.status || 0) - n0; ok(n >= 3 && n <= 6, `G 지문을 안 주는 옛 서버면 3초마다 (12초에 ${n}번)`); const id = await W.press(), r = await W.fin("misPush", id, 90000); ok(r && r.status === "done" && r.saved === 3, "G 옛 서버에서도 끝까지 넣음", brief(W.p())); W.S.sheet = null; await W.calm();
}
await W.close(); process.exit(end());
