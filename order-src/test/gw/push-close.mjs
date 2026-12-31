// 넣는 중에 창이 닫히는 순간 — 진짜 크롬으로 (12/31 GA-20 · UP-20): 크롬이 닫히면서 마지막 한 줄을 정말 보내는지 봄. 0.2초마다 모든 때를 닫아 보는 것은 push-bye.mjs(가짜 시계)
//  저장소의 확장(gw-agent)이 연 창 · 사람이 북마크로 켠 탭 둘 다. 진짜 서버로는 요청이 안 나감(fast-world.mjs) · 자료는 지어낸 것
// 사용: node order-src/test/gw/push-close.mjs · 고치기 전 코드로: GW_PUSH_DIR=폴더 node …
import { world, sleep, T } from "./fast-world.mjs";
const DIR = process.env.GW_PUSH_DIR, pages = DIR ? { "mis.js": DIR + "/mis.js", "mis-agent.js": DIR + "/mis-agent.js" } : {};
let fails = 0, n = 0; const ok = (c, m, extra) => { n++; console.log((c ? "✓ " : "✗ ") + m + (c || extra === undefined ? "" : "\n   " + JSON.stringify(extra).slice(0, 700))); if (!c) fails++; };
const until = async (fn, ms, step = 50) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) return null; await sleep(step); } };
const mp = (w) => w.gas.peek("misPush") || {}, over = (w) => /done|error/.test(mp(w).status || ""), flat = (w) => Object.assign({}, ...Object.values(w.state.saved || {})), calls = async (w) => { await w.snap(); return w.state.calls || 0; };
const said = async (w, re) => { await until(() => re.test(mp(w).text || ""), 4000); return mp(w); }; // 새 확장(2.0)도 창이 닫힌 것을 보고 짧은 글을 적음 → 어느 것이 먼저 닿든 끝에는 이 창이 아는 것이 남아야 함
const saw = async (w, t0) => { await until(() => over(w), 15000); return over(w) ? Date.now() - t0 : null; }; // 폰이 끝난 줄 아는 데 걸린 시간
// 모두 들어갔나: 앱에 적은 3개 + 앞 전송에서 MIS를 따라와 앱 칸에 들어온 것(품목11 = 4 · 품목15 = 2, 사람이 MIS에 넣어 둔 것). 폰이 센 3개와 다른 것은 그 때문이라 알림이 없어야 함
const full = (P, f) => P.status === "done" && P.saved === P.total && P.saved >= 3 && Number(f["900001"]) === 3 && Number(f["900005"]) === 2 && Number(f["900011"]) === 4 && Number(f["900015"]) === 2 && !/보냈는데/.test(P.text || "");
const mine = (w) => w.gas.log.filter((l) => l.m === "POST" && (l.k === "misPush" || l.k === "misKnown")).length;

// ---------- 확장이 연 창 ----------
{
  const w = await world({ code: process.env.GW_CODE || undefined, pages, ajax: { search: 500, save: 1200 } });
  console.log(`# 확장 ${w.ver} · ${DIR ? "고치기 전 코드" : "지금 코드"} · 가짜 서버 127.0.0.1:${w.port} (진짜 서버로는 안 나감)`);
  let { id } = await w.press();
  await until(async () => (await calls(w)) >= 1, 90000); let t0 = Date.now(); for (const p of w.misPages()) await p.close(); let ms = await saw(w, t0), P = await said(w, /MIS 창이 닫힘/), K = w.gas.peek("misKnown") || {};
  ok(P.id === id && P.status === "error" && ms < 5000, `첫 그룹 저장을 누른 직후 창을 닫음 → 폰이 ${ms == null ? "15초 안에 모름" : (ms / 1000).toFixed(1) + "초 만에 앎"}`, P);
  ok(/MIS 창이 닫힘/.test(P.text || "") && /시험품목1 3/.test(P.text || "") && P.saved === 0 && P.total === 3, "  └ 누르고 확인 못 한 품목의 이름과 수량이 글에 나옴 · 저장됐다고 하지 않음", P.text);
  ok(!!K.p && K.p["900001"] === 3 && K.p["900002"] === 5, "  └ 누른 값이 시트에 남음(다음 전송이 사람이 고친 값으로 오해하지 않게)", K);
  await sleep(6000); ({ id } = await w.press()); await until(async () => { await w.snap(); return over(w); }, 90000); P = mp(w); const f = flat(w); /* 6초: 확장이 닫힌 창을 정리하는 시간 */
  ok(P.id === id && full(P, f) && Number(f["900002"]) === 5, `  └ 다시 보내면 확장이 창을 새로 열어 모두 넣음 ${P.saved}/${P.total} · 사람이 MIS에 넣어 둔 것은 그대로`, P);
  const k = mine(w), own = w.misPages(), gone = () => own.every((x) => x.isClosed()); await until(gone, 20000); await sleep(1500); /* 새 확장은 끝나자마자 매출 창을 새로 열기도 함 → 넣던 창만 봄 */ ok(own.length > 0 && gone() && mine(w) === k, "  └ 끝난 뒤 확장이 창을 닫을 때는 아무것도 안 보냄", w.gas.log.slice(-6));
  await w.close();
}
{
  const w = await world({ code: process.env.GW_CODE || undefined, pages, ajax: { search: 3000, save: 300 } }), { id } = await w.press();
  await until(() => mp(w).status === "running", 90000); await sleep(400); const c = await calls(w), t0 = Date.now(); for (const p of w.misPages()) await p.close();
  if (+w.ver.split(".")[0] >= 2) { /* 새 확장(2.0)은 아직 안 넣은 전송이면 창을 한 번 다시 엶. 확장이 제 글('모름')을 먼저 적었으면 다시 안 열고, 이 창의 '아무것도 안 넣었어요'가 남음 */
    const free = await until(() => mp(w).status !== "running", 5000), P = (await until(async () => { await w.snap(); const p = mp(w); return p.status === "done" || (p.status === "error" && /아무것도 안 넣었어요/.test(p.text || "")) ? p : null; }, 90000)) || mp(w), f = flat(w), again = P.status === "done";
    ok(c === 0 && !!free && P.id === id && (again ? full(P, f) : !f["900001"]), `아직 안 넣었을 때 닫음 → ${again ? `놓아 주고, 확장이 창을 한 번 다시 열어 모두 넣음 ${P.saved}/${P.total}` : "확장이 먼저 적은 '모름'을 '아무것도 안 넣었어요'로 바로잡음"}`, P);
  } else { const ms = await saw(w, t0), P = mp(w); ok(c === 0 && P.id === id && P.status === "error" && ms < 5000 && /MIS에 아무것도 안 넣었어요/.test(P.text || ""), `아직 안 넣었을 때 닫음 → ${ms == null ? "15초 안에 모름" : (ms / 1000).toFixed(1) + "초 만에"} '아무것도 안 넣었어요'`, P); }

  // ---------- 사람이 북마크로 켠 탭 (확장은 꺼 둠) ---------- 앞에서 이미 다 들어갔을 수 있어 앱에서 두 품목을 바꾸고 보냄
  await w.sw(() => chrome.storage.local.set({ on: false })); await sleep(3500); w.gas.patch("input." + T, { "시험품목3": { o: "7" }, "시험품목5": { o: "6" } });
  const open = async () => { const pg = await w.ctx.newPage(); pg.on("dialog", (d) => d.accept().catch(() => {})); await pg.goto("https://mis.madforgarlic.com:8443/MainFrame/Main.do?sso=1"); await pg.evaluate(() => { window.__ajax = { search: 400, save: 1200 }; openTab(); }); await sleep(800); await pg.evaluate(() => { const s = document.createElement("script"); s.src = "https://mfgkorea.github.io/label-list/mis-agent.js?t=" + Date.now(); document.body.appendChild(s); }); await until(() => pg.evaluate(() => !!window.__misAgent), 10000); return pg; };
  const go = async (pg) => { w.state.calls = 0; const x = await w.press(Object.values(w.gas.peek("input." + T) || {}).filter((c) => +c.o > 0).length); await pg.evaluate(() => window.__misKick && window.__misKick()).catch(() => {}); return x.id; };
  { const pg = await open(), id = await go(pg); await until(async () => (await calls(w)) >= 1, 60000); const t0 = Date.now(); await pg.goto("https://mis.madforgarlic.com:8443/MainFrame/other").catch(() => {}); const ms = await saw(w, t0), P = mp(w);
    ok(P.id === id && P.status === "error" && ms < 5000 && /MIS 창이 닫힘/.test(P.text || ""), `북마크 탭: 넣는 중에 다른 주소로 넘어감 → ${ms == null ? "15초 안에 모름" : (ms / 1000).toFixed(1) + "초 만에 앎"}`, P); await pg.close(); }
  { const pg = await open(), id = await go(pg); await until(async () => { await w.snap(); return over(w); }, 60000); const P = mp(w), f = flat(w); await sleep(1500); const k = mine(w); await pg.close(); await sleep(1500);
    ok(P.id === id && P.status === "done" && P.saved === P.total && ["3", "5", "7", "6", "4", "2"].every((q, i) => String(f[["900001", "900002", "900003", "900005", "900011", "900015"][i]]) === q) && !/보냈는데/.test(P.text || ""), `북마크 탭: 다시 켜서 보내면 모두 넣음 ${P.saved}/${P.total}`, P); ok(mine(w) === k, "  └ 다 끝난 뒤 탭을 닫으면 아무것도 안 보냄", w.gas.log.slice(-6)); }
  await w.close();
}
console.log(fails ? `실패 ${fails}개 / ${n}` : `모두 통과 (${n}개)`); process.exit(fails ? 1 : 0);
