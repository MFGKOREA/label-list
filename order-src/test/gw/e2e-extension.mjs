// GW 전송 시험 (크롬 확장 gw-agent를 진짜로 올려서) — 다른 시험이 안 보는 두 가지만 봄
//  ① 사람이 팝업에 아이디·비밀번호를 넣고 [저장] → 그것만으로는 창이 안 열림 → 폰에서 전송하면 그 정보로 로그인해 저장
//  ② 주문 마감 뒤라 MIS가 "주문 가능 시간이 아닙니다" 알림창을 띄우는 경우 → 창이 멈추지 않고, 폰에 까닭을 알리고, MIS에는 아무것도 안 넣음
//  12/31 새로 씀: 11/16에 멈춰 둔 시험(확장이 보내는 요청이 진짜 시트로 나가 misAgent를 두 번 덮어썼음). 이제 fast-world.mjs로 모든 주소를 가짜 서버(127.0.0.1)로 보내고 지어낸 자료만 씀
// 사용: node order-src/test/gw/e2e-extension.mjs [--v]
import fs from "fs";
import os from "os";
import path from "path";
import { world, sleep, T, REPO } from "./fast-world.mjs";
// 계획은 실제 파일 그대로, 마감 수집(close)만 끔: 21시 무렵에 돌리면 확장이 스스로 마감 창을 열어 '저장만으로는 창을 열지 않음'이 헛실패였음
const PLAN = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "gw-plan-")), "gw-plan.json"), pages = { "gw-plan.json": PLAN };
fs.writeFileSync(PLAN, JSON.stringify(JSON.parse(fs.readFileSync(REPO + "/gw-plan.json", "utf8")).map((x) => (x.kind === "close" ? { ...x, off: 1 } : x))));
const V = process.argv.includes("--v");
let fails = 0, n = 0; const ok = (c, m, extra) => { n++; console.log((c ? "통과 " : "실패 ") + m + (c || extra === undefined ? "" : "\n   " + (typeof extra === "string" ? extra : JSON.stringify(extra)).slice(0, 600))); if (!c) fails++; };
const until = async (fn, ms) => { for (const end = Date.now() + ms; ;) { const v = await fn(); if (v) return v; if (Date.now() > end) return null; await sleep(200); } };
const mp = (w) => w.gas.peek("misPush") || {}, ended = (w) => until(async () => { await w.snap(); return /done|error/.test(mp(w).status || ""); }, 150000);
const tail = async (w) => { if (V || fails) console.log("확장 기록:\n   " + (await w.logs()).slice(0, 14).reverse().join("\n   ")); await w.close(); };

{ // ① 팝업에서 저장한 로그인 정보로
  const w = await world({ pages }), pop = w.ctx.pages().find((p) => /popup\.html$/.test(p.url()));
  console.log(`# 확장 ${w.ver} · 오늘 ${T} · 가짜 서버 127.0.0.1:${w.port} (진짜 서버로는 안 나감)`);
  await w.sw(() => chrome.storage.local.clear()); await pop.reload(); await sleep(800); // 막 설치한 것처럼 빈 설정에서
  ok(await pop.inputValue("#id") === "" && !(await pop.isChecked("#on")), "처음엔 아이디가 비어 있고 자동입력이 꺼져 있음");
  await pop.fill("#id", " tester "); await pop.fill("#pw", "pw123"); await pop.check("#on"); await pop.uncheck("#auto"); await pop.uncheck("#per"); await pop.uncheck("#hron"); await pop.click("#save");
  const kept = async () => { const s = await w.sw(() => chrome.storage.local.get(null)); return { id: s.id, on: s.on, auto: s.auto, per: s.per, hron: s.hron, pw: s.pw === "pw123" ? "글자 그대로" : s.vault && s.vault.gw && !JSON.stringify(s).includes("pw123") ? "잠김" : "없음" }; }, PW = parseInt(w.ver) < 2 ? "글자 그대로" : "잠김"; /* 2.0부터는 잠가서 둠 (vault.js) */
  const st = (await until(async () => { const s = await kept(); return s.on && s.pw === PW ? s : null; }, 8000)) || (await kept());
  ok(st.id === "tester" && st.on === true && st.pw === PW && st.auto === false && st.per === false && st.hron === false, `[저장] → 아이디(앞뒤 빈칸 뺌)·비밀번호(${PW})·켜짐이 이 PC에 남음`, st);
  ok(await until(async () => (await pop.inputValue("#pw")) === "", 5000), "저장한 뒤 비밀번호 칸은 비워짐");
  await sleep(4000);
  ok(!w.misPages().length, "저장만으로는 GW·MIS 창을 열지 않음 (폰 전송이 있을 때만)", w.misPages().map((p) => p.url()));
  await w.press(); await ended(w);
  const P = mp(w), flat = Object.assign({}, ...Object.values(w.state.saved || {}));
  ok(P.status === "done" && P.saved === 3 && +flat["900001"] === 3 && +flat["900002"] === 5 && +flat["900005"] === 2, "폰 전송 → 팝업에 넣은 정보로 로그인해 3개 저장", { P, saved: w.state.saved });
  await tail(w);
}
{ // ② 주문 마감 뒤: 화면이 열리자마자 알림창 + search_Length 1
  const w = await world({ pages, mock: { "grid2.html": (t) => t.replace("var search_Length = 0", "var search_Length = 1").replace("</body>", "<script>alert('주문 가능 시간이 아닙니다');</script></body>") } }), t0 = Date.now();
  await w.press(); await ended(w);
  const P = mp(w), sec = Math.round((Date.now() - t0) / 1000);
  ok(P.status === "error" && /주문 가능 시간이 아니/.test(P.text || ""), `마감 뒤 알림창에 멈추지 않고 까닭을 폰에 알림 (${sec}초 · ${String(P.text || "").split("\n")[0]})`, P);
  ok(JSON.stringify(w.state.saved) === JSON.stringify({ "46492": { "900011": 4 }, "49212": { "900015": 2 } }) && !w.state.calls, "MIS에는 아무것도 안 넣음 (원래 있던 발주 그대로)", w.state.saved);
  ok(w.gas.peek("input." + T)["시험품목1"].o === "3", "앱의 발주칸도 그대로");
  await until(() => !w.misPages().length, 15000);
  ok(!w.misPages().length, "끝난 뒤 자동 창을 닫음");
  await tail(w);
}
console.log(fails ? `실패 ${fails}개 / ${n}` : `모두 통과 (${n}개)`); process.exit(fails ? 1 : 0);
