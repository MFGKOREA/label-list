// 발주 GW 전송 — 12/11 빠른 길 시험: 진짜 확장 + 가짜 GW·MIS + 진짜 Code.gs(새 서버: 맡기 claim · 단계 글 prog · 기다렸다 답하기 · 결과 한 요청)
//  옛 서버(맡기를 모르는 서버)와의 길은 e2e-order.mjs · e2e-cancel.mjs 등이 그대로 봄. 진짜 서버로는 요청이 안 나감(fast-world.mjs)
// 사용: node order-src/test/gw/e2e-fast.mjs [--v]
import { world, sleep, T } from "./fast-world.mjs";
const V = process.argv.includes("--v");
let fails = 0, n = 0; const ok = (c, m, extra) => { n++; console.log((c ? "통과 " : "실패 ") + m + (c || extra === undefined ? "" : "\n   " + (typeof extra === "string" ? extra : JSON.stringify(extra)).slice(0, 700))); if (!c) fails++; };
const until = async (fn, ms, step = 200) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) return null; await sleep(step); } };
const mp = (w) => w.gas.peek("misPush") || {};
const settle = async (w) => { await until(async () => { await w.snap(); return !w.misPages().length; }, 15000, 300); };

// ---- 1. 보통 전송 ----
{
  const w = await world({ ajax: { search: 300, save: 200 } });
  console.log(`# 확장 ${w.ver} · 오늘 ${T} · 가짜 서버 127.0.0.1:${w.port} (진짜 서버로는 안 나감)`);
  const seenProg = [], t0 = Date.now(), { id } = await w.press();
  let sawRunning = false;
  await until(async () => { await w.snap(); const s = (await w.status()).status.misPush || {}; if (s.status === "running") sawRunning = true; if (s.prog && seenProg[seenProg.length - 1] !== s.prog) seenProg.push(s.prog); return /done|error/.test(s.status || ""); }, 120000, 150);
  const P = mp(w), sec = ((P.doneAt || Date.now()) - t0) / 1000; await settle(w);
  ok(P.status === "done" && P.id === id, `폰 전송 → 확장이 받아 MIS에 저장까지 끝냄 (${sec.toFixed(1)}초, 상태 ${P.status})`, P);
  ok(P.saved === 3 && P.total === 3, `저장 결과 3/3개`, P.text);
  const flat = Object.assign({}, ...Object.values(w.state.saved || {}));
  ok(Number(flat["900001"]) === 3 && Number(flat["900002"]) === 5 && Number(flat["900005"]) === 2 && !flat["900007"] && Number(flat["900011"]) === 4 && Number(flat["900015"]) === 2, "MIS에 들어간 수량이 맞고 · MIS에 직접 넣은 발주는 그대로", w.state.saved);
  const inp = w.gas.peek("input." + T), known = w.gas.peek("misKnown");
  ok(/MIS 기준으로 맞춤 2개/.test(P.text || "") && inp["시험품목11"].o === "4" && inp["시험품목15"].o === "2" && inp["시험품목1"].o === "3", "앱 발주칸이 MIS 값을 따라옴 (품목11 = 4 · 품목15 = 2) · 다른 칸 그대로", inp);
  ok(known && known.date === T && known.q["900001"] === 3 && known.q["900011"] === 4, "지난 대조값(misKnown)을 남김", known);
  const posts = w.gas.log.filter((l) => l.m === "POST");
  ok(P.tm && P.tm.v === 7 && P.tm.srv === 1 && posts.some((l) => l.a === "claim") && sawRunning, `새 서버 길로 돎: 한 번에 맡기(claim) · tm ${JSON.stringify(P.tm)}`, posts);
  // 12/31 바뀜: MIS를 따라간 발주칸은 찾은 자리에서 바로 적음(그룹마다 많아야 한 번 · 넣는 일과 나란히 가서 안 기다림) — 앱 칸이 정말 그 값이 된 것을 보고서야 '맞춰진 값'으로 적으려고 (예전엔 넣는 사이 앱에서 고친 칸도 맞춰진 것으로 적어, 다음 전송이 사람이 MIS에서 고친 값을 덮었음). 결과와 지난 대조값은 그대로 한 요청
  const iEnd = posts.findIndex((l) => l.k === "misPush" && l.a === "merge" && /done|error/.test(l.st)), took = posts.map((l, i) => (l.k === "input." + T && l.a !== "claim" && l.a !== "prog" ? i : -1)).filter((i) => i >= 0);
  ok(!posts.some((l) => l.k === "misPush" && l.a === "set" && l.st === "running") && posts.filter((l) => l.k === "misPush" && l.a === "merge" && /done|error/.test(l.st)).length === 1 && !posts.some((l) => l.a !== "claim" && l.a !== "prog" && l.k === "misKnown") && took.length <= 2 && took.every((i) => posts[i].a === "merge" && i < iEnd), "결과는 한 요청으로 (지난 대조값을 따로 쓰지 않음) · MIS를 따라간 발주칸은 그 앞에 그룹마다 한 번", posts.map((l) => l.a + ":" + l.k + ":" + l.st));
  ok(posts.some((l) => l.a === "prog") && !posts.some((l) => l.a === "merge" && l.k === "misPush" && !l.st), "단계 글은 캐시로만(action prog) — 시트 쓰기 줄을 안 탐");
  ok(seenProg.some((x) => /넣는 중|저장 중|저장 확인|저장됨/.test(x)), `폰(status)에 단계 글이 보임: ${seenProg.join(" → ")}`);
  const gl = w.state.gridLog || [], searches = gl.filter((x) => x.f === "search");
  ok(searches.length === 4 && searches.every((x) => !x.busy) && gl.filter((x) => x.f === "save").every((x) => !x.busy), `MIS 조회 4번(주문그룹 2곳 열기 + 저장 확인 2번) · 조회·저장이 겹치지 않음`, gl);
  // 저장 확인은 저장이 끝나고 다시 불러온 줄로: 조회(저장 확인)가 '저장 끝' 뒤에 불렸고, 결과는 그 조회가 끝난 뒤에 나옴
  const iSaved = gl.findIndex((x) => x.f === "saved"), iVer = gl.findIndex((x, i) => i > iSaved && x.f === "search"), iLoaded = gl.findIndex((x, i) => i > iVer && x.f === "loaded");
  ok(iSaved > 0 && iVer > iSaved && iLoaded > iVer && gl[iVer].code === gl[iSaved].code, "저장이 끝난 뒤 같은 그룹을 다시 불러와 대조함");
  ok(P.tm && P.tm.mis && P.tm.mis.g === 4, `mis.js 안쪽 시간 기록 (주문그룹 ${P.tm.mis && P.tm.mis.g}번 열기 ${P.tm.mis && P.tm.mis.ld}초 · 저장 ${P.tm.mis && P.tm.mis.sv}초)`);
  ok(!w.misPages().length, "끝난 뒤 자동 창을 닫음");
  if (V || fails) console.log("확장 기록:\n   " + (await w.logs()).slice(0, 14).reverse().join("\n   "));
  await w.close();
}

// ---- 2. 넣는 중 취소 · 3. 맡기 전에 취소 · 4. 넣는 중 새 전송 ----
{
  const w = await world({ ajax: { search: 1500, save: 300 } });
  // 2. 첫 주문그룹을 넣는 중에 폰이 취소 → 다음 주문그룹 전에 멈춤 (온세물류만 저장, 새싹농산은 안 넣음)
  let { id } = await w.press();
  await until(async () => { await w.snap(); return (w.state.calls || 0) >= 1; }, 90000, 50); // 온세물류 저장을 부른 순간
  const pc = mp(w);
  await w.phone({ action: "merge", key: "misPush", patch: { status: "cancel", cancelAt: Date.now() } }); // 폰: [전송 취소]
  await until(() => /done|error/.test(mp(w).status || ""), 60000, 150);
  let P = mp(w); await settle(w);
  let flat = Object.assign({}, ...Object.values(w.state.saved || {}));
  ok(pc.status === "running" && P.status === "error" && /^⏹ 전송 취소함/.test(P.text || "") && P.id === id, "넣는 중 취소 → 결과 '⏹ 전송 취소함'", P);
  ok(Number(flat["900001"]) === 3 && Number(flat["900002"]) === 5 && !flat["900005"] && /안 넣은 품목 1개/.test(P.text || ""), "저장된 그룹(온세물류)은 그대로 · 남은 그룹(새싹농산)은 안 넣음", { saved: w.state.saved, text: P.text });
  // 3. PC가 맡기 전에(창을 여는 중) 폰이 취소해 둠 → PC가 '아무것도 안 넣었어요'로 끝냄
  w.state.gridLog = [];
  ({ id } = await w.press());
  await until(() => { const a = w.gas.peek("misAgent") || {}; return a.job === "order" && /GW|MIS/.test(a.step || ""); }, 30000, 50);
  await w.phone({ action: "merge", key: "misPush", patch: { status: "cancel", cancelAt: Date.now() } });
  await until(() => /done|error/.test(mp(w).status || ""), 90000, 150);
  P = mp(w); await settle(w);
  ok(P.status === "error" && /MIS에 아무것도 안 넣었어요/.test(P.text || "") && P.id === id && !(w.state.gridLog || []).some((x) => x.f === "save"), "맡기 전에 취소 → PC가 '아무것도 안 넣었어요'로 끝냄 (MIS 저장 안 부름)", P);
  // 4. 넣는 중에 새 전송이 들어옴 → 옛 전송의 결과는 안 적고(새 요청을 덮지 않음), 새 전송이 끝까지 감
  w.gas.patch("input." + T, { "시험품목5": { o: "6" } });
  const a = await w.press();
  await until(() => mp(w).status === "running", 90000, 50);
  await sleep(300);
  w.gas.patch("input." + T, { "시험품목3": { o: "7" } });
  const b = await w.press(4);
  const mid = await until(() => { const m = mp(w); return m.id === b.id ? m : null; }, 5000, 20);
  await until(() => { const m = mp(w); return m.id === b.id && /done|error/.test(m.status || ""); }, 150000, 200);
  P = mp(w); await settle(w);
  flat = Object.assign({}, ...Object.values(w.state.saved || {}));
  const posts = w.gas.log.filter((l) => l.m === "POST" && l.k === "misPush");
  ok(mid && mid.id === b.id && P.id === b.id && P.status === "done", "새 전송이 끝까지 감 (옛 결과가 새 요청을 덮지 않음)", P);
  ok(Number(flat["900003"]) === 7 && Number(flat["900005"]) === 6 && P.total === 5 && P.saved === 5, "새 전송의 수량이 MIS에 들어감 (품목3 = 7 · 품목5 = 6 · 앞 전송에서 MIS를 따라온 품목11까지 5개)", { saved: w.state.saved, P });
  if (V || fails) console.log("확장 기록:\n   " + (await w.logs()).slice(0, 24).reverse().join("\n   "));
  await w.close();
}
console.log(fails ? `실패 ${fails}개 / ${n}` : `모두 통과 (${n}개)`); process.exit(fails ? 1 : 0);
