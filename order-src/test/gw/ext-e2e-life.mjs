// 배경이 죽고 크롬이 꺼지고 창이 닫혀도 — 이어 가거나, 분명히 알리거나. 넣기를 시작한 전송은 스스로 다시 넣지 않음 (GA-32 ③ · UP-25 · UP-26)
//  사용: node order-src/test/gw/ext-e2e-life.mjs [--ext <확장 폴더>] [--only A,B]   예전 판(1.19.2)으로 돌리면 B·D·E·F·G·H 가 실패함
import { world, sleep, until, tally, want, T } from "./ext-world.mjs";
const { ok, end } = tally("일꾼 죽음·크롬 다시 켬·창 닫힘");
const W = await world({ ajax: { search: 1200, save: 900 } }); console.log("# 확장 " + W.ver);
const brief = (x) => ({ status: x && x.status, text: String((x && x.text) || "").slice(0, 160), saved: x && x.saved, unsure: x && x.unsure });
const sec = (a) => Math.round((Date.now() - a) / 100) / 10;
const closePop = async () => { for (const p of W.ctx.pages()) if (p.url().startsWith("chrome-extension://")) await p.close().catch(() => {}); };
const closeAuto = async () => { const { job } = await W.get("job"); await W.sw(async (ids) => { for (const id of ids) await chrome.tabs.remove(id).catch(() => {}); }, [...((job || {}).tabs || []), ...((job || {}).extra || [])]); };
const fresh = () => W.clean();

await W.install(); // 매장 PC와 같은 꼴로 깔아 둠 (크롬을 다시 켜도 남음)
if (want("A")) { // 쉬는 동안 죽음 → 전송이 오면 바로 앎
  await fresh(); await closePop(); await W.kill(); const t0 = Date.now(), id = await W.press(), got = await until(async () => W.autoPages().length, 40000, 100), pick = sec(t0), r = await W.fin("misPush", id, 90000);
  ok(got && pick < 8, `A 배경이 죽어 있어도 ${pick}초 만에 창을 엶 (8초 안)`); ok(r && r.status === "done" && r.saved === 3, "A 끝까지 넣음", brief(r)); await W.calm();
}
const STAGE = [["gw", "GW 여는 중"], ["mis", "MIS 여는 중"], ["start", "자동 대기 켜는 중"], ["run", "넣는 중"]];
if (want("B")) for (const [st, name] of STAGE) { // 각 단계에서 죽음 → 이어 감, 한 번만 넣음
  await fresh(); await closePop(); const id = await W.press(); let hit = "";
  await until(async () => { const j = await W.job(); if (st === "run" ? W.p().status === "running" : j && (j.stage === st || (st === "gw" && j.opening))) { hit = j ? j.stage : "-"; return true; } return false; }, 60000, 40);
  const n = await W.kill(), t0 = Date.now(), r = await W.fin("misPush", id, 120000); const done = Date.now(); const gone = await until(() => !W.autoPages().length, 25000, 100), wait = sec(done);
  ok(n && r && r.status === "done" && r.saved === 3 && W.flat()["900001"] === 3, `B ${name} 배경이 죽어도 끝까지 (${hit} · ${sec(t0)}초)`, brief(r));
  ok(gone && wait < 12, `B ${name}: 끝난 뒤 ${wait}초 만에 창을 닫음 (12초 안)`);
}
if (want("C")) { // 읽기 전(창 여는 중)에 닫힘 → 스스로 한 번 다시
  await fresh(); let go; W.S.misHold = new Promise((r) => (go = r)); const id = await W.press(); await until(async () => { const j = await W.job(); return j && j.stage === "mis"; }, 40000, 80); await closeAuto(); go(); W.S.misHold = null;
  const r = await W.fin("misPush", id, 90000); ok(r && r.status === "done" && r.saved === 3, "C 넣기 전에 창이 닫히면 한 번은 스스로 다시 열어 넣음", brief(r)); await W.calm();
}
if (want("D")) { // 넣는 중에 창이 닫힘 → 10초 안에 알림, 다시 넣지 않음
  await fresh(); const id = await W.press(); await until(() => W.p().status === "running", 60000, 50); await sleep(1500); await closeAuto(); const t0 = Date.now(), r = await W.fin("misPush", id, 60000), s = sec(t0), saves = W.S.saves;
  ok(r && r.status === "error" && s <= 10, `D 넣는 중에 창이 닫히면 ${s}초 만에 알림 (10초 안)`, brief(W.p()));
  ok(r && r.ext === 1 && r.unsure === 1 && /어디까지 들어갔는지 몰라요/.test(r.text || "") && /확인/.test(r.text || ""), "D 어디까지 들어갔는지 모른다고 분명히 적음", brief(r));
  await sleep(8000); ok(W.p().status === "error" && !W.autoPages().length && W.S.saves === saves, "D 스스로 다시 넣지 않음 (두 번 들어가지 않게)");
}
if (want("E")) { // 넣는 중에 크롬이 꺼졌다 켜짐
  await fresh(); const id = await W.press(); await until(() => W.p().status === "running", 60000, 50); await sleep(800); await W.restart(); const t0 = Date.now(), r = await W.fin("misPush", id, 60000), s = sec(t0);
  ok(r && r.status === "error" && r.unsure === 1 && /크롬이 꺼졌다 켜짐/.test(r.text || ""), `E 넣는 중에 크롬이 꺼졌다 켜지면 ${s}초 만에 까닭을 적음`, brief(W.p()));
  await sleep(6000); ok(W.p().status === "error" && !W.autoPages().length, "E 스스로 다시 넣지 않음");
}
if (want("F")) { // 창 여는 중에 크롬이 꺼졌다 켜짐 → 아직 안 넣었으니 이어서
  await fresh(); let go; W.S.misHold = new Promise((r) => (go = r)); const id = await W.press(); await until(async () => { const j = await W.job(); return j && j.stage === "mis"; }, 40000, 80); await W.restart(); go(); W.S.misHold = null;
  const r = await W.fin("misPush", id, 90000); ok(r && r.status === "done" && r.saved === 3, "F 아직 안 넣은 전송은 크롬이 다시 켜진 뒤 이어서 넣음", brief(r)); await W.calm();
}
if (want("G")) { // 넣는 중에 MIS 화면이 새로 뜸(로그인 풀림·새로고침)
  await fresh(); const id = await W.press(); await until(() => W.p().status === "running", 60000, 50); await sleep(1200); const pg = W.autoPages().find((p) => /^https:\/\/mis/.test(p.url())); await pg.reload().catch(() => {}); const t0 = Date.now(), r = await W.fin("misPush", id, 60000), s = sec(t0);
  ok(r && r.status === "error" && r.unsure === 1 && s < 20, `G 넣는 중에 MIS 화면이 새로 뜨면 ${s}초 만에 알림 (예전엔 12분)`, brief(W.p())); await W.calm();
}
if (want("H")) { // 결과를 적으려는데 시트가 안 됨 → 들고 있다가 적음
  await fresh(); const id = await W.press(); await until(() => W.p().status === "running", 60000, 50); await sleep(800); W.S.sheet = () => ({ status: 500, body: "x" }); await closeAuto(); await sleep(6000); ok(W.p().status === "running", "H 시트가 안 되는 동안은 못 적음"); W.S.sheet = null; const t0 = Date.now(), r = await W.fin("misPush", id, 60000);
  ok(r && r.status === "error" && r.unsure === 1, `H 시트가 돌아오면 ${sec(t0)}초 만에 적음`, brief(W.p())); await W.calm();
}
if (want("I")) { // 그새 새 전송이 왔으면 예전 결과로 덮지 않음
  await fresh(); await W.press(); await until(() => W.p().status === "running", 60000, 50); await sleep(600); W.S.sheet = ({ p }) => (p && p.key === "misPush" && p.patch && p.patch.ext ? { status: 500, body: "x" } : null); await closeAuto(); await sleep(2500); W.S.sheet = null; const id2 = await W.press(); const r = await W.fin("misPush", id2, 90000);
  ok(r && r.id === id2 && r.status === "done", "I 늦게 온 '멈춤' 글이 새 전송을 덮지 않음", brief(W.p())); await W.calm();
}
if (want("J")) { // 사람이 쓰던 GW 창은 크롬이 다시 켜져도, 전송이 와도 그대로
  await fresh(); const mine = await W.ctx.newPage(); await mine.goto("https://gw.madforgarlic.com/main_frame.aspx").catch(() => {}); const id = await W.press(), r = await W.fin("misPush", id, 90000); await W.calm();
  ok(r && r.status === "done" && !mine.isClosed(), "J 사람이 열어 둔 GW 창은 안 닫음", brief(r)); await mine.close().catch(() => {});
}
await W.close(); process.exit(end());
