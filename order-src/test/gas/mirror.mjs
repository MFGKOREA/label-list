// Code.gs 12/11 속도 기능 시험: 거울(캐시)로 답하기 · 맡기(claim) · 조건 합치기(if) · 같이 쓰기(also) · 단계 글(prog) · 기다렸다 답하기(wait·sig)
// 사용: node order-src/test/gas/mirror.mjs [Code.gs 경로]   (자료는 모두 지어낸 것)
import { load } from "./sim.mjs";
const code = process.argv[2] || new URL("../../../apps-script/order/Code.gs", import.meta.url).pathname;
let fails = 0; const ok = (c, m, x) => { console.log((c ? "✓ " : "✗ ") + m + (c || x === undefined ? "" : "\n    " + (typeof x === "string" ? x : JSON.stringify(x)))); if (!c) { fails++; process.exitCode = 1; } };
const D = "2026-10-26", mk = (g, k) => "mk1_" + (g.props.MIR || "0") + "_" + k;
const fresh = () => { const g = load(code); for (let i = 0; i < 40; i++) g.post({ action: "set", key: "pad" + i, value: { i } }); return g; };
const sheetOf = (g, fn) => { const a = g.stats.sheet; const r = fn(); return [r, g.stats.sheet - a]; };

// ---- 1. 전송 상태는 거울에서 (시트를 안 엶) ----
{
  const g = fresh();
  g.post({ action: "set", key: "misPush", value: { date: D, id: 11, at: 100, status: "pending", n: 3 } });
  let [r, n] = sheetOf(g, () => g.get({ api: "1", status: "1" }));
  ok(r.ok && r.status.misPush.id === 11 && r.status.misPush.status === "pending" && typeof r.sig === "string" && r.sig.length > 3 && /^20\d\d-\d\d-\d\d/.test(r.build), "status: 값 · sig · build", r);
  // 나머지 신호 키(salesPush·misAgent·gwDiag·misWarm)는 처음 한 번 시트에서 읽어 '없음'까지 거울에 둠 → 두 번째부터 시트 0번
  [r, n] = sheetOf(g, () => g.get({ api: "1", status: "1" }));
  ok(n === 0, "status 두 번째부터는 시트를 한 번도 안 엶 (" + n + "번)");
  g.post({ action: "merge", key: "misPush", patch: { status: "running", by: "ab" } });
  [r, n] = sheetOf(g, () => g.get({ api: "1", status: "1" }));
  ok(r.status.misPush.status === "running" && r.status.misPush.by === "ab" && n === 0, "쓴 값이 status에 바로 보임 · 시트 0번");
  // 신호 키 합치기는 지금 값을 거울에서 읽음 (시트는 쓰기만)
  const before = g.stats.readAll; g.post({ action: "merge", key: "misPush", patch: { prog: "x" } });
  ok(g.stats.readAll === before, "합치기가 시트 전체를 읽지 않음");
  // 캐시가 비워져도(구글이 지움) 시트 값으로 답하고 다시 채움
  Object.keys(g.cache).forEach((k) => { delete g.cache[k]; });
  [r, n] = sheetOf(g, () => g.get({ api: "1", status: "1" }));
  ok(r.status.misPush.status === "running" && r.status.misPush.prog === "x" && n > 0, "캐시가 비면 시트에서 읽음");
  [r, n] = sheetOf(g, () => g.get({ api: "1", status: "1" }));
  ok(n === 0 && r.status.misPush.prog === "x", "그 뒤엔 다시 거울에서");
  // 다른 쓰기가 잠금을 쥔 동안에는 읽기가 거울을 채우지 않음 (옛 값을 넣을 수 있어서) — 값은 시트에서 읽어 답함
  Object.keys(g.cache).forEach((k) => { delete g.cache[k]; }); g.hooks.lockBusy = true;
  r = g.get({ api: "1", status: "1" });
  ok(r.status.misPush.status === "running" && !(mk(g, "misPush") in g.cache), "잠금을 못 잡으면 거울을 안 채움 (답은 시트 값)");
  g.hooks.lockBusy = false;
}

// ---- 2. 시트 쓰기가 실패하면 거울도 버림 ----
{
  const g = fresh();
  g.post({ action: "set", key: "misPush", value: { date: D, id: 1, status: "pending" } });
  const sh = g.ss.getSheetByName("kv"), orig = sh.getRange.bind(sh); let boom = true;
  sh.getRange = (...a) => { const rg = orig(...a); const sv = rg.setValues; rg.setValues = (v) => { if (boom) throw new Error("쓰기 멈춤(시험)"); return sv(v); }; return rg; };
  const err = console.error; console.error = () => {};
  const r = g.post({ action: "merge", key: "misPush", patch: { status: "running" } });
  console.error = err; boom = false;
  ok(r.ok === false && !(mk(g, "misPush") in g.cache), "시트 쓰기 실패 → 실패 응답 · 거울에서 지움", r);
  ok(g.get({ api: "1", status: "1" }).status.misPush.status === "pending", "그 뒤 읽기는 시트 값(pending)");
}

// ---- 3. 맡기 (claim) ----
{
  const g = fresh();
  g.post({ action: "set", key: "misPush", value: { date: D, id: 7, at: 50, status: "pending", n: 2 } });
  let r = g.post({ action: "claim", key: "misPush", id: 7, by: "aa", startAt: 60 });
  ok(r.ok && r.won === true && r.data.misPush.status === "running" && r.data.misPush.by === "aa" && r.data.misPush.startAt === 60 && r.data.misPush.n === 2, "기다리는 전송을 맡음 (running · by · startAt, 다른 칸 그대로)", r);
  r = g.post({ action: "claim", key: "misPush", id: 7, by: "bb" });
  ok(r.ok && r.won === false && r.data.misPush.by === "aa", "다른 탭이 맡으려 하면 won false · 지금 값", r);
  r = g.post({ action: "claim", key: "misPush", id: 7, by: "aa" });
  ok(r.ok && r.won === true, "이미 내가 맡은 것이면 won (응답을 못 받고 다시 보낸 경우)");
  r = g.post({ action: "claim", key: "misPush", id: 8, by: "aa" });
  ok(r.ok && r.won === false, "다른 id면 못 맡음");
  g.post({ action: "set", key: "misPush", value: { date: D, id: 9, at: 70, status: "pending" } });
  r = g.post({ action: "claim", key: "misPush", date: D, by: "cc" });
  ok(r.won === true && r.data.misPush.id === 9, "id 없이 날짜만으로 오늘 기다리는 전송을 맡음");
  g.post({ action: "set", key: "misPush", value: { date: "2026-10-25", id: 10, at: 80, status: "pending" } });
  r = g.post({ action: "claim", key: "misPush", date: D, by: "cc" });
  ok(r.won === false && r.data.misPush.id === 10, "다른 날짜 전송은 안 맡음");
  for (const st of ["cancel", "error", "done"]) {
    g.post({ action: "set", key: "misPush", value: { date: D, id: 20, status: st } });
    r = g.post({ action: "claim", key: "misPush", id: 20, by: "aa" });
    ok(r.won === false && r.data.misPush.status === st, `상태 ${st}이면 못 맡음 (값은 그대로)`);
  }
  g.post({ action: "set", key: "misPush", value: null });
  r = g.post({ action: "claim", key: "misPush", date: D, by: "aa" });
  ok(r.ok && r.won === false && r.data.misPush === null, "전송이 없으면 won false · null", r);
  ok(g.post({ action: "claim", key: "input." + D, by: "aa" }).ok === false && g.post({ action: "claim", key: "misPush" }).ok === false, "misPush 말고는 못 맡음 · by 없으면 거절");
  // 맡은 값은 시트에도 있음 (캐시가 비어도 그대로)
  g.post({ action: "set", key: "misPush", value: { date: D, id: 30, status: "pending" } }); g.post({ action: "claim", key: "misPush", id: 30, by: "zz" });
  Object.keys(g.cache).forEach((k) => { delete g.cache[k]; });
  ok(g.get({ api: "1", status: "1" }).status.misPush.by === "zz", "맡은 값이 시트에 남음");
}

// ---- 4. 조건 합치기 (if) · 같이 쓰기 (also) ----
{
  const g = fresh();
  g.post({ action: "set", key: "input." + D, value: { "가": { s: "1", o: "2" } } });
  g.post({ action: "set", key: "misPush", value: { date: D, id: 5, status: "running", by: "aa" } });
  let r = g.post({ action: "merge", key: "misPush", patch: { status: "done", text: "끝" }, if: { id: 5, by: "bb" } });
  ok(r.ok && r.skipped === true && r.data.misPush.status === "running", "조건(by)이 다르면 안 씀 (skipped · 지금 값)", r);
  // 그새 새 전송이 들어옴 → 옛 결과와 같이 쓸 것 모두 안 씀
  g.post({ action: "set", key: "misPush", value: { date: D, id: 6, status: "pending" } });
  r = g.post({ action: "merge", key: "misPush", patch: { status: "done" }, if: { id: 5, by: "aa" }, also: [{ action: "merge", key: "input." + D, patch: { "나": { o: "9", mis: 1 } } }, { action: "set", key: "misKnown", value: { date: D, q: { 1: 2 } } }] });
  const all = g.get({ api: "1" }).data;
  ok(r.skipped === true && all.misPush.id === 6 && all.misPush.status === "pending" && !all["input." + D]["나"] && !all.misKnown, "새 전송이 들어왔으면 옛 결과·같이 쓸 것 모두 안 씀", r);
  // 조건이 맞으면 한 번에: 오늘 입력(바뀐 칸만) → misKnown → 결과
  g.post({ action: "set", key: "misPush", value: { date: D, id: 7, status: "running", by: "aa" } });
  const v0 = g.props.VER;
  r = g.post({ action: "merge", key: "misPush", patch: { status: "done", doneAt: 9, text: "✓", saved: 1, total: 1 }, if: { id: 7, by: "aa" }, also: [{ action: "merge", key: "input." + D, patch: { "나": { o: "9", mis: 1 } } }, { action: "set", key: "misKnown", value: { date: D, at: 9, q: { 900001: 3 } } }] });
  const a2 = g.get({ api: "1" }).data;
  ok(r.ok && !r.skipped && !r.alsoFail && a2.misPush.status === "done" && a2["input." + D]["나"].o === "9" && a2["input." + D]["가"].o === "2" && a2.misKnown.q["900001"] === 3 && g.props.VER !== v0, "조건이 맞으면 결과 + 오늘 입력 + misKnown을 한 요청으로", r);
  ok(g.get({ api: "1", keys: "input." + D + ",misKnown" }).data.misKnown.at === 9, "같이 쓴 값이 keys= 읽기에도 보임");
  // 순서: 먼저 쓸 것 → 결과 → after. 거울에 결과(done)가 보이는 순간 발주칸은 이미 들어 있고, 지난 대조값은 아직
  g.post({ action: "set", key: "misPush", value: { date: D, id: 8, status: "running", by: "aa" } });
  const seen = []; g.hooks.cachePut = (k, v) => { if (/_misPush$/.test(k) && /"done"/.test(v)) seen.push({ inp: !!g.ctx.readKeys_(["input." + D])["input." + D]["다"], known: (g.ctx.readKeys_(["misKnown"]).misKnown || {}).at }); };
  r = g.post({ action: "merge", key: "misPush", patch: { status: "done" }, if: { id: 8, by: "aa" }, also: [{ action: "set", key: "misKnown", value: { date: D, at: 10, q: {} }, after: 1 }, { action: "merge", key: "input." + D, patch: { "다": { o: "1", mis: 1 } } }] });
  g.hooks.cachePut = null;
  ok(r.ok && seen.length === 1 && seen[0].inp === true && seen[0].known === 9 && g.get({ api: "1", keys: "misKnown" }).data.misKnown.at === 10, "결과가 보일 때 발주칸은 이미 들어 있고 · after는 결과 뒤에 씀", seen);
  // 같이 쓸 것 하나가 실패해도 결과는 씀 (alsoFail로 알림)
  g.post({ action: "set", key: "misPush", value: { date: D, id: 9, status: "running", by: "aa" } });
  const sh = g.ss.getSheetByName("kv"); sh.rows.find((x) => x[0] === "input." + D)[2] = "{깨진";
  delete g.cache[mk(g, "input." + D)];
  const ce = console.error; console.error = () => {};
  r = g.post({ action: "merge", key: "misPush", patch: { status: "done", text: "끝" }, if: { id: 9, by: "aa" }, also: [{ action: "merge", key: "input." + D, patch: { "라": { o: "1" } } }] });
  console.error = ce;
  ok(r.ok && r.alsoFail && r.alsoFail[0] === "input." + D && g.get({ api: "1", status: "1" }).status.misPush.status === "done" && sh.rows.find((x) => x[0] === "input." + D)[2] === "{깨진", "같이 쓸 것이 실패해도 결과는 씀 · 깨진 값 위에 덮어쓰지 않음", r);
  r = g.post({ action: "merge", key: "misPush", patch: { x: 1 }, also: [{ action: "set", key: "orderKB", value: 1 }] });
  ok(r.ok === false, "같이 쓰기로 비공개 키는 못 씀");
  r = g.post({ action: "merge", key: "misPush", patch: { x: 1 }, also: [{ action: "append", key: "onhand", item: 1 }] });
  ok(r.ok === false, "같이 쓰기는 set·merge만");
}

// ---- 5. 단계 글 (prog): 캐시에만 · 시트·잠금 없이 ----
{
  const g = fresh();
  g.post({ action: "set", key: "misPush", value: { date: D, id: 5, at: 1, status: "running", by: "aa" } });
  g.get({ api: "1", status: "1" });
  const s0 = g.stats.sheet, l0 = g.stats.locks, v0 = g.props.VER;
  let r = g.post({ action: "prog", key: "misPush", id: 5, prog: "온세물류 3개 넣는 중", progAt: 1000 });
  ok(r.ok && g.stats.sheet === s0 && g.stats.locks === l0 && g.props.VER === v0, "단계 글: 시트 0번 · 잠금 0번 · 버전 그대로", r);
  let st = g.get({ api: "1", status: "1" }).status.misPush;
  ok(st.prog === "온세물류 3개 넣는 중" && st.progAt === 1000, "status에 단계 글이 보임", st);
  g.post({ action: "prog", key: "misPush", id: 4, prog: "옛 전송 글", progAt: 2000 });
  ok(g.get({ api: "1", status: "1" }).status.misPush.prog !== "옛 전송 글", "다른 전송(id)의 단계 글은 안 얹음");
  g.post({ action: "prog", key: "misPush", id: 5, prog: "저장 중", progAt: 3000 });
  g.post({ action: "merge", key: "misPush", patch: { status: "done", text: "✓" } });
  st = g.get({ api: "1", status: "1" }).status.misPush;
  ok(st.status === "done" && !st.prog, "끝난 전송에는 단계 글을 안 얹음", st);
  ok(g.post({ action: "prog", key: "misPush", prog: "x" }).ok === false, "id 없는 단계 글은 거절");
  g.props.APP_KEY = "K";
  ok(g.post({ action: "prog", key: "misPush", id: 5, prog: "x" }).auth === true && g.post({ action: "claim", key: "misPush", id: 5, by: "a" }).auth === true, "가게 키 잠금: prog·claim도 키 필요");
}

// ---- 6. 기다렸다 답하기 (wait · sig) ----
{
  const g = fresh();
  g.post({ action: "set", key: "misPush", value: { date: D, id: 5, at: 1, status: "running", by: "aa" } });
  const a = g.get({ api: "1", status: "1" });
  let t = Date.now(), r = g.get({ api: "1", status: "1", wait: "8", sig: "다른값" });
  ok(Date.now() - t < 500 && r.sig === a.sig, "sig가 다르면 바로 답함");
  // 기다리는 중에 다른 요청이 상태를 바꾸면 바로 답함 (가짜: 세 번째 sleep 때 결과를 씀)
  let n = 0; g.hooks.sleep = () => { if (++n === 3) { g.hooks.sleep = null; g.post({ action: "merge", key: "misPush", patch: { status: "done", text: "✓" } }); g.hooks.sleep = () => { n++; }; } };
  t = Date.now(); r = g.get({ api: "1", status: "1", wait: "8", sig: a.sig });
  ok(r.status.misPush.status === "done" && r.sig !== a.sig && n === 3 && Date.now() - t < 2000, "기다리는 중 바뀌면 바로 답함 (새 sig)", { n, ms: Date.now() - t });
  // 단계 글만 바뀌어도 답함
  g.post({ action: "set", key: "misPush", value: { date: D, id: 6, at: 1, status: "running", by: "aa" } });
  const b = g.get({ api: "1", status: "1" }); n = 0;
  g.hooks.sleep = () => { if (++n === 2) g.post({ action: "prog", key: "misPush", id: 6, prog: "넣는 중", progAt: Date.now() }); };
  r = g.get({ api: "1", status: "1", wait: "8", sig: b.sig });
  ok(r.status.misPush.prog === "넣는 중" && n === 2, "단계 글이 바뀌어도 바로 답함");
  // 안 바뀌면 wait초 뒤에 같은 sig로 답함
  g.hooks.sleep = null; const c = g.get({ api: "1", status: "1" });
  t = Date.now(); r = g.get({ api: "1", status: "1", wait: "1", sig: c.sig });
  const ms = Date.now() - t;
  ok(r.sig === c.sig && ms >= 950 && ms < 2500, "안 바뀌면 wait초 뒤 같은 sig (" + ms + "ms)");
  const [, sh] = sheetOf(g, () => g.get({ api: "1", status: "1", wait: "1", sig: c.sig }));
  ok(sh === 0, "기다리는 동안 시트를 안 엶 (" + sh + "번)");
  // 거울에 못 담는 큰 값이 있으면(볼 때마다 시트를 엶) 오래 기다리지 않고 답함
  { const g2 = fresh(); g2.post({ action: "set", key: "salesPush", value: { id: 1, status: "done", text: "가".repeat(95000) } });
    const d = g2.get({ api: "1", status: "1" }); const t2 = Date.now();
    const [r2, sh2] = sheetOf(g2, () => g2.get({ api: "1", status: "1", wait: "8", sig: d.sig }));
    ok(r2.sig === d.sig && Date.now() - t2 < 2000 && sh2 <= 6, "큰 값이 있으면 기다리다 곧 답함 (" + (Date.now() - t2) + "ms · 시트 " + sh2 + "번)"); }
  // 가게 키: 키 없는 쪽과 있는 쪽은 보이는 칸이 달라 sig도 다름
  g.props.APP_KEY = "K";
  ok(g.get({ api: "1", status: "1" }).sig !== g.get({ api: "1", status: "1", k: "K" }).sig, "가게 키 잠금: 키 없는 답과 있는 답의 sig가 다름");
}

// ---- 7. 전체 읽기 · keys= 읽기 ----
{
  const g = fresh();
  g.post({ action: "set", key: "master.order", value: { rows: [{ name: "가", code: "900001" }] } });
  g.post({ action: "set", key: "input." + D, value: { "가": { s: "1", o: "2" } } });
  g.post({ action: "set", key: "misPush", value: { date: D, id: 1, status: "pending" } });
  let full = g.get({ api: "1" });
  ok(full.ok && full.data.misPush.id === 1 && full.data["input." + D]["가"].o === "2" && full.data.pad3.i === 3, "전체 읽기에 신호 키가 들어 있음");
  // 신호 키만 바뀌어도(버전이 올라가도) 전체 읽기는 새 상태를 줌 · 신호 키는 전체 읽기 캐시에 안 들어감
  g.post({ action: "merge", key: "misPush", patch: { status: "done" } });
  full = g.get({ api: "1" });
  ok(full.data.misPush.status === "done", "전체 읽기의 전송 상태는 늘 지금 값");
  ok(!Object.keys(g.cache).some((k) => /^all_\d+_\d+$/.test(k) && /"misPush"/.test(g.cache[k])), "전체 읽기 캐시에는 신호 키가 없음");
  // 신호 키가 하나도 없을 때·다른 키가 하나도 없을 때도 JSON이 깨지지 않음
  const e = load(code); ok(JSON.stringify(e.get({ api: "1" }).data) === "{}", "빈 시트 전체 읽기 = {}");
  e.post({ action: "set", key: "misPush", value: { id: 1 } }); ok(Object.keys(e.get({ api: "1" }).data).join() === "misPush", "신호 키만 있는 시트");
  const f = load(code); f.post({ action: "set", key: "a", value: 1 }); ok(JSON.stringify(f.get({ api: "1" }).data) === '{"a":1}', "신호 키가 없는 시트");
  // keys=: PC가 전송 때 읽는 키는 거울에서 (쓰기 때 채워짐)
  let [r, n] = sheetOf(g, () => g.get({ api: "1", keys: ["misPush", "input." + D, "master.foh", "master.order", "misKnown"].join(",") }));
  ok(r.part === 1 && r.data.misPush.status === "done" && r.data["input." + D]["가"].o === "2" && r.data["master.order"].rows.length === 1 && !("misKnown" in r.data) && !("master.foh" in r.data), "keys= 값이 맞음 (없는 키는 뺌)", r);
  [r, n] = sheetOf(g, () => g.get({ api: "1", keys: ["misPush", "input." + D, "master.foh", "master.order", "misKnown"].join(",") }));
  ok(n === 0 && r.data["master.order"].rows.length === 1, "keys= 두 번째부터 시트 0번 (없는 키도 '없음'으로 기억)");
  // misPush가 맨 앞이면 그것부터 읽음: misPush를 읽는 순간 뒤에 들어온 입력은 응답에 들어 있음 (요청 뒤에 읽은 자료)
  { let did = 0; const ga = g.ctx.CacheService.getScriptCache; g.ctx.CacheService.getScriptCache = () => { const c = ga(); const all = c.getAll; c.getAll = (ks) => { const o = all(ks); if (!did && ks.some((k) => /_misPush$/.test(k))) { did = 1; g.post({ action: "merge", key: "input." + D, patch: { "뒤": { o: "7" } } }); } return o; }; return c; };
    const rr = g.get({ api: "1", keys: ["misPush", "input." + D, "master.order"].join(",") }); g.ctx.CacheService.getScriptCache = ga;
    ok(did === 1 && rr.data.misPush.status === "done" && rr.data["input." + D]["뒤"].o === "7", "misPush를 먼저 읽고 나머지를 그 뒤에 읽음"); }
  g.post({ action: "merge", key: "input." + D, patch: { "나": { o: "4" } } });
  [r, n] = sheetOf(g, () => g.get({ api: "1", keys: "input." + D }));
  ok(n === 0 && r.data["input." + D]["나"].o === "4" && r.data["input." + D]["가"].o === "2", "입력을 고치면 거울도 새 값 · 시트 0번");
  g.post({ action: "set", key: "misKnown", value: { date: D, q: { 1: 1 } } });
  ok(g.get({ api: "1", keys: "misKnown" }).data.misKnown.q["1"] === 1, "'없음'으로 기억하던 키도 쓰면 새 값");
  g.post({ action: "set", key: "misKnown", value: null });
  ok(!("misKnown" in g.get({ api: "1", keys: "misKnown" }).data), "지우면 없음");
  // 큰 값(9만 자 넘음)은 거울에 안 넣고 시트에서 읽음
  const big = { rows: Array.from({ length: 900 }, (_, i) => ({ name: "시험품목" + i, code: String(900000 + i), memo: "가".repeat(100) })) };
  g.post({ action: "set", key: "master.order", value: big });
  ok(!(mk(g, "master.order") in g.cache) && g.get({ api: "1", keys: "master.order" }).data["master.order"].rows.length === 900, "큰 값은 거울에 안 넣음 · 읽기는 시트에서 맞게");
  // 거울에 안 넣는 키(다른 날 아닌 보통 키)는 늘 시트에서
  g.post({ action: "set", key: "prepCfg", value: { a: 1 } });
  [r, n] = sheetOf(g, () => g.get({ api: "1", keys: "prepCfg" }));
  ok(r.data.prepCfg.a === 1 && n > 0 && !(mk(g, "prepCfg") in g.cache), "보통 키는 거울에 안 둠");
  ok(!("orderKB" in g.get({ api: "1", keys: "orderKB,kb.x" }).data), "비공개 키는 keys=로 안 나감");
  // warm=1: 거울만 채우고 자료는 안 줌 (폰이 전송 버튼을 누를 때)
  g.post({ action: "set", key: "master.foh", value: { rows: [{ name: "시험품목1" }] } });
  delete g.cache[mk(g, "master.foh")];
  r = g.get({ api: "1", warm: "1", keys: "master.foh,misKnown" });
  ok(r.ok && r.warm >= 1 && !("data" in r) && mk(g, "master.foh") in g.cache, "warm=1: 자료 없이 거울만 채움", r);
  [r, n] = sheetOf(g, () => g.get({ api: "1", keys: "master.foh" }));
  ok(r.data["master.foh"].rows[0].name === "시험품목1" && n === 0, "warm 뒤 읽기는 시트 0번");
}

// ---- 7b. 결과가 거울에 보이는 순간 전체를 읽어도 '먼저 쓴 것'이 들어 있음 · 끝난 뒤 전체 읽기에 옛 자료가 남지 않음 ----
{
  const g = fresh();
  g.post({ action: "set", key: "input." + D, value: { "시험품목1": { o: "3" } } });
  g.post({ action: "set", key: "misPush", value: { date: D, id: 5, status: "running", by: "ab" } });
  g.get({ api: "1" }); // 지금 버전의 전체 읽기 캐시를 만들어 둠 (예전 자료)
  let seen = null;
  g.hooks.cachePut = (k, v) => { if (k === mk(g, "misPush") && /"done"/.test(String(v)) && !seen) { g.hooks.cachePut = null; g.cache[k] = String(v); seen = g.get({ api: "1" }); } }; // 폰: 결과가 거울에 보이자마자 전체 읽기 (끼워 넣는 곳이 넣기 직전이라 값을 먼저 넣고 읽음)
  const r = g.post({ action: "merge", key: "misPush", patch: { status: "done", doneAt: 9 }, if: { id: 5, by: "ab" },
    also: [{ action: "merge", key: "input." + D, patch: { "시험품목2": { o: "4", mis: 1 } } }, { action: "set", key: "misKnown", value: { date: D, q: { a: 1 } }, after: 1 }] });
  g.hooks.cachePut = null;
  ok(r.ok && seen && seen.data["input." + D]["시험품목2"] && seen.data["input." + D]["시험품목2"].o === "4" && seen.data.misPush.status === "done", "결과가 보이는 순간의 전체 읽기에 '먼저 쓴 발주칸'이 들어 있음", seen && seen.data["input." + D]);
  const after = g.get({ api: "1" });
  ok(after.data.misKnown && after.data.misKnown.q.a === 1 && after.data["input." + D]["시험품목2"].o === "4" && after.ver !== seen.ver, "끝난 뒤 전체 읽기는 새 버전 · 나중에 쓴 것(misKnown)까지 들어 있음 (중간 자료가 남지 않음)", { ver: after.ver, seen: seen && seen.ver });
}

// ---- 8. 한 줄 값은 그 줄만 고침 · 되돌리기 뒤에는 거울을 모두 버림 ----
{
  const g = fresh(), sh = () => g.ss.getSheetByName("kv");
  g.post({ action: "set", key: "misPush", value: { date: D, id: 1, status: "pending" } });
  const at = sh().rows.findIndex((r) => r[0] === "misPush"), len = sh().rows.length;
  g.post({ action: "merge", key: "misPush", patch: { status: "running" } });
  ok(sh().rows.length === len && sh().rows.findIndex((r) => r[0] === "misPush") === at && JSON.parse(sh().rows[at][2]).status === "running" && sh().rows[at][1] === 0, "한 줄 값은 제자리에서 고침 (줄 수·자리 그대로)");
  const big = "가".repeat(100000);
  g.post({ action: "set", key: "misPush", value: { date: D, id: 1, status: "done", text: big } });
  ok(sh().rows.filter((r) => r[0] === "misPush").length === 3 && g.get({ api: "1" }).data.misPush.text === big, "여러 줄로 커지면 예전 방식(새 줄 → 옛 줄 지움)");
  g.post({ action: "set", key: "misPush", value: { date: D, id: 2, status: "pending" } });
  ok(sh().rows.filter((r) => r[0] === "misPush").length === 1 && g.get({ api: "1" }).data.misPush.id === 2, "다시 한 줄로 줄어도 맞음");
  // 되돌리기
  const bk = g.ss.insertSheet("kv_2026-10-20"); bk.rows = [["key", "part", "value", "updated"], ["misPush", 0, JSON.stringify({ date: "2026-10-20", id: 99, status: "done" }), ""], ["input." + D, 0, JSON.stringify({ "옛": { o: "1" } }), ""]];
  g.get({ api: "1", keys: "input." + D });
  const r = g.post({ action: "restore", date: "2026-10-20" });
  ok(r.ok && g.get({ api: "1", status: "1" }).status.misPush.id === 99 && g.get({ api: "1", keys: "input." + D }).data["input." + D]["옛"].o === "1" && g.get({ api: "1" }).data.misPush.id === 99, "되돌리기 뒤에는 거울이 아니라 되돌린 시트 값");
}

// ---- 9. 12/11 검토에서 나온 것: 판을 되돌렸을 때 · 되돌리기가 멈췄을 때 · 같은 전송 두 번 · 키 없는 기다리기 · 한글 크기 ----
{
  // 거울을 모르는 옛 판이 그새 시트를 고침(VER만 올리고 MIRV는 그대로) → 새 판은 거울을 버리고 시트 값으로 답함
  const g = fresh(), sh = () => g.ss.getSheetByName("kv"), rowOf = (k) => sh().rows.find((r) => r[0] === k);
  g.post({ action: "set", key: "misPush", value: { date: D, id: 5, at: 1, status: "pending" } });
  g.post({ action: "set", key: "input." + D, value: { "가": { o: "5" } } });
  g.get({ api: "1", status: "1" }); g.get({ api: "1", keys: "input." + D });
  ok(g.props.VER === g.props.MIRV, "새 판이 쓰면 VER과 MIRV가 같음");
  /* 12/31: 세대(MIR)가 시각(ms)이라 가짜에서 두 번이 같은 1ms 안에 일어나면 세대가 안 바뀜(돌릴 때마다 붙었다 떨어졌다 함) → 옛 판 쓰기 앞에서 2ms 넘김 */
  const tick = () => { const t = Date.now(); while (Date.now() < t + 2) { /* */ } };
  const oldWrite = (k, v) => { tick(); rowOf(k)[2] = JSON.stringify(v); g.props.VER = String(Number(g.props.VER) + 1); };
  oldWrite("misPush", { date: D, id: 5, at: 1, status: "done", doneAt: 2 }); oldWrite("input." + D, { "가": { o: "8" } });
  let r = g.get({ api: "1", status: "1" });
  ok(r.status.misPush.status === "done", "옛 판이 끝낸 전송을 거울의 pending으로 답하지 않음", r.status.misPush);
  ok(g.get({ api: "1", keys: "input." + D }).data["input." + D]["가"].o === "8", "옛 판이 고친 발주 수량도 시트 값으로");
  r = g.post({ action: "claim", key: "misPush", id: 5, by: "zz" });
  ok(r.ok && !r.won, "끝난 전송을 다시 맡기지 않음 (두 번 실행 안 됨)", r);
  ok(g.props.VER === g.props.MIRV, "한 번 버린 뒤에는 다시 거울을 씀");
  const [, n] = sheetOf(g, () => g.get({ api: "1", status: "1" })); ok(n === 0, "그 뒤 status는 다시 시트 0번");
  // 거울 키를 안 건드리는 새 판 쓰기가 먼저 와도 흔적이 안 지워짐
  oldWrite("input." + D, { "가": { o: "9" } });
  g.post({ action: "set", key: "onhandX", value: { a: 1 } });
  ok(g.get({ api: "1", keys: "input." + D }).data["input." + D]["가"].o === "9", "옛 판 쓰기 뒤 다른 키를 쓴 새 판 쓰기가 끼어도 옛 수량을 안 줌");
}
{
  // 되돌리기가 시트를 바꾼 뒤 멈춰도 거울은 버려짐
  const g = fresh();
  g.post({ action: "set", key: "input." + D, value: { "가": { o: "9" } } }); g.get({ api: "1", keys: "input." + D });
  const bk = g.ss.insertSheet("kv_2026-10-20"); bk.rows = [["key", "part", "value", "updated"], ["input." + D, 0, JSON.stringify({ "가": { o: "1" } }), ""]];
  const orig = g.ctx.restore_; g.ctx.restore_ = (d) => { orig(d); throw new Error("중간에 멈춤"); };
  const r = g.post({ action: "restore", date: "2026-10-20" }); g.ctx.restore_ = orig;
  ok(!r.ok && g.get({ api: "1", keys: "input." + D }).data["input." + D]["가"].o === "1", "되돌리기가 멈춰도 거울의 옛 수량(9)이 아니라 시트 값(1)");
}
{
  // 같은 전송(id)을 두 번 실행하게 만드는 쓰기는 안 씀
  const g = fresh(), P = { date: D, id: 7, at: 1, status: "pending", n: 2 };
  g.post({ action: "set", key: "misPush", value: P });
  g.post({ action: "claim", key: "misPush", id: 7, by: "bb" });
  let r = g.post({ action: "set", key: "misPush", value: { ...P, status: "running", startAt: 3, by: "aa" } }); // 예전 방식 탭이 조금 전에 읽은 pending으로 통째로 씀
  ok(r.ok && r.kept && r.data.misPush.by === "bb" && g.get({ api: "1", status: "1" }).status.misPush.by === "bb", "다른 탭이 맡은 전송을 '내가 맡음'으로 덮지 못함 (예전 방식 탭은 다시 읽고 물러남)", r);
  r = g.post({ action: "set", key: "misPush", value: { ...P, status: "running", startAt: 3, by: "bb" } });
  ok(r.ok && !r.kept, "맡은 탭 자신의 쓰기는 그대로");
  g.post({ action: "merge", key: "misPush", patch: { status: "done", doneAt: 9, text: "끝" }, if: { id: 7, by: "bb" } });
  r = g.post({ action: "merge", key: "misPush", patch: { date: D, id: 7, at: 1, status: "pending", n: 2, doneAt: null, text: null, by: null } }); // 폰이 답을 못 받아 같은 요청을 다시 보냄
  ok(r.ok && r.kept && r.data.misPush.status === "done" && g.get({ api: "1", status: "1" }).status.misPush.status === "done", "끝난 전송을 폰의 다시 보내기가 pending으로 되돌리지 못함", r);
  r = g.post({ action: "set", key: "misPush", value: P });
  ok(r.kept && g.get({ api: "1", status: "1" }).status.misPush.status === "done", "통째 쓰기(set)로도 못 되돌림");
  r = g.post({ action: "claim", key: "misPush", id: 7, by: "cc" });
  ok(!r.won, "끝난 전송은 다시 못 맡음");
  r = g.post({ action: "merge", key: "misPush", patch: { date: D, id: 8, at: 2, status: "pending", n: 2, doneAt: null, text: null, by: null } });
  ok(r.ok && !r.kept && r.data.misPush.id === 8 && r.data.misPush.status === "pending" && !r.data.misPush.by, "새 전송(id가 다름)은 그대로 들어감", r);
  g.post({ action: "claim", key: "misPush", id: 8, by: "bb" });
  r = g.post({ action: "merge", key: "misPush", patch: { status: "cancel", cancelAt: 5 } });
  ok(!r.kept && r.data.misPush.status === "cancel", "취소(cancel)는 그대로 들어감");
  r = g.post({ action: "merge", key: "misPush", patch: { status: "pending", by: null, startAt: null }, if: { id: 8, by: "bb" } });
  ok(r.ok && !r.kept && !r.skipped && r.data.misPush.status === "pending", "조건(if)이 붙은 쓰기는 지키기 대상이 아님 (맡은 탭이 '이미 입력 중'이라 되돌려 놓는 것)");
}
{
  // 가게 키가 안 맞으면 기다리지 않음
  const g = fresh(); let slept = 0; g.hooks.sleep = () => { slept++; };
  g.props.APP_KEY = "k1";
  g.post({ action: "set", key: "misPush", value: { date: D, id: 1, status: "pending" }, k: "k1" });
  const s0 = g.get({ api: "1", status: "1" });
  g.get({ api: "1", status: "1", wait: "5", sig: s0.sig });
  ok(slept === 0 && !s0.status.full, "키 없는 status는 wait를 줘도 바로 답함 (" + slept + "번 쉼)");
  // 한글이 많은 값: 글자 수로는 9만 아래여도 바이트로 넘으면 거울에 안 넣고(시트에서 읽음) 값은 맞음
  const g2 = fresh(), han = { rows: [{ name: "가".repeat(40000) }] };
  g2.post({ action: "set", key: "master.order", value: han });
  ok(!(mk(g2, "master.order") in g2.cache) && g2.get({ api: "1", keys: "master.order" }).data["master.order"].rows[0].name.length === 40000, "한글 4만 자(12만 바이트)는 거울에 안 넣음 · 읽으면 값 그대로");
  g2.post({ action: "set", key: "master.order", value: { rows: [{ name: "가".repeat(20000) }] } });
  ok(mk(g2, "master.order") in g2.cache, "한글 2만 자(6만 바이트)는 거울에 넣음");
}
console.log(fails ? `실패 ${fails}개` : "모두 통과");
