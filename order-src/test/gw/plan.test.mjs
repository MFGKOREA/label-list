// 계획 파일(gw-plan.json) 시험: 매장 PC에 깔린 확장(1.19.2)의 진짜 판단 함수로 아침을 되돌려 봄 · 정해 둔 값(cfg) 칸 · 두 안 견주기
//  사용: node order-src/test/gw/plan.test.mjs   네트워크 없음 · 자료는 지어낸 것
import fs from "fs";
import { G, load, ok, eq, done, at } from "./core/_gwc.mjs";
import { run, sum, PLAN, EXT, extOf } from "./core/_world.mjs";
const { planCfg } = load("00", "10", "76"), T = "2026-11-20", Y = G.addDay(T, -1), B = G.addDay(T, -2), kinds = (q) => [q.kind || "gross", ...Object.keys(q.also || {})];
const P = (a, b, plan) => (plan || PLAN).map((j) => (/^(orders|recv)$/.test(j.kind) ? { ...j, freshDays: a } : j.kind === "xfer" ? { ...j, freshDays: b } : j)), OLDP = P(2, 1), BARE = PLAN.filter((j) => j.kind !== "cfg");
// 보통 아침: 어젯밤 마감을 읽었고(아침에 확인할 것), 주문·입고·이동은 어제 아침에 읽은 것까지 있음
const sheet = (now, x) => { const d = { "master.order": { rows: Array.from({ length: 60 }, (_, i) => [i]) }, forecast: {}, gwScout: { at: 1, menus: [] }, hourShare: { at: now, to: Y }, misSetScan: { at: now, to: Y }, "ledgerMis.2026-10": { at: 1 }, misAgent: { at: now - 6e4, mode: "ondemand", ver: "1.19.2" }, misPush: { date: Y, status: "done", at: at(Y, "13:50") }, closeDay: { day: Y, gross: 1, at: at(Y, "21:11") },
  misOrderScan: { at: at(Y, "09:35"), to: B }, misRecvScan: { at: at(Y, "09:36"), to: B }, misXferScan: { at: at(Y, "09:37"), to: Y } }; for (let i = 1; i < 45; i++) { d.forecast[G.addDay(T, -i)] = { fc: "1", act: "1" }; d["menuDay." + G.addDay(T, -i)] = { at: 1, rows: [1] }; } return Object.assign(d, x); };
const GROSS_DONE = { closeDay: { day: Y, gross: 1, at: at(Y, "21:11"), ok: 1 }, salesPush: { id: 1, at: at(T, "08:51"), status: "done", from: Y, to: Y, doneAt: at(T, "08:52") } }, ALL_DONE = { ...GROSS_DONE, misOrderScan: { at: 1, to: Y }, misRecvScan: { at: 1, to: Y }, misXferScan: { at: 1, to: T } };
const ask = (E, plan, t, x) => { const now = at(T, t), r = E.autoPlan(sheet(now, x), now, plan, { pc: true }); return r.act === "request" ? kinds(r.make()) : r.act; };
// ---------- 아침 두 창: 옛 확장(1.19.2)과 저장소의 확장 모두 ----------
ok("시험이 매장 PC의 1.19.2 판단 함수를 씀 (git 이 얕으면 저장소의 것)", typeof EXT.autoPlan === "function"); if (EXT.now) console.log("  (git 에 옛 판이 없어 저장소의 확장으로 봄)");
for (const [name, E] of [["1.19.2", EXT], ["저장소의 확장", extOf("")]]) {
  eq(`${name}: 09:29 전에는 첫 창에 Gross 확인만`, ["06:05", "08:51", "09:10", "09:28"].map((t) => ask(E, PLAN, t).join()), Array(4).fill("gross"));
  eq(`${name}: 그다음 창은 발주에 필요한 세 종류(입고 먼저)`, ["09:30", "09:31", "10:13", "12:20"].map((t) => ask(E, PLAN, t, GROSS_DONE).join()), Array(4).fill("recv,orders,xfer"));
  eq(`${name}: 다 읽었으면 조용 · 발주 시간엔 쉼`, [ask(E, PLAN, "10:13", ALL_DONE), ask(E, PLAN, "12:45", GROSS_DONE)], ["none", "skip"]);
  if (E === EXT) eq(`${name}: 옛 숫자(2·1)면 09:10에 네 종류가 한 창에 몰렸음`, ask(E, OLDP, "09:10").length, 4);
  ok(`${name}: 정해 둔 값(cfg) 칸을 몰라도 그대로`, ["06:05", "08:51", "09:31", "10:13", "15:00"].every((t) => [undefined, GROSS_DONE, ALL_DONE].every((x) => JSON.stringify(ask(E, PLAN, t, x)) === JSON.stringify(ask(E, BARE, t, x)))) && JSON.stringify(E.periodJobs(PLAN)) === JSON.stringify(E.periodJobs(BARE)) && JSON.stringify(E.closeCfg(PLAN)) === JSON.stringify(E.closeCfg(BARE)));
}
// ---------- 정해 둔 값 ----------
const cf = PLAN.filter((j) => j.kind === "cfg"), D0 = planCfg(null); eq("칸은 하나 · key 없음(할 일이 아님) · 배열 그대로(1.19.2 는 배열이 아니면 계획을 버림)", [cf.length, "key" in cf[0], Array.isArray(PLAN)], [1, false, true]);
eq("파일의 값 = 코드에 든 기본값 (못 받아도 같게)", planCfg(PLAN), D0); eq("기본값", D0, { deadline: "14:30", dlgBlock: 0, unitBlock: 0, printBlock: 0, warnBlock: 0, close2: "", limits: {} }); eq("계획의 마감 = 공통 규칙의 마감", G.toMin(planCfg(PLAN).deadline), G.DEADLINE); eq("모르는 칸을 적지 않음", Object.keys(cf[0].cfg).filter((k) => !(k in D0)), []);
const C = (c) => planCfg([{ kind: "cfg", cfg: c }]); eq("켠 값 (limits 의 영어 이름은 확장의 시간·한도라 지나침)", C({ deadline: "15:00", dlgBlock: 1, close2: "22:20", limits: { 100200: 30, orderMin: 5 } }), { ...D0, deadline: "15:00", dlgBlock: 1, close2: "22:20", limits: { 100200: 30 } });
eq("이상한 값은 그 칸만 기본값", C({ deadline: "24:99", dlgBlock: "1", unitBlock: true, close2: "21:20", limits: { "양상추": 3, 100200: -1, 100300: "x" }, warnBlock: 1 }), { ...D0, warnBlock: 1 }); eq("꺼 두거나 깨진 칸", [planCfg([{ kind: "cfg", off: 1, cfg: { dlgBlock: 1 } }]), planCfg([null, { kind: "cfg", cfg: "x" }]), planCfg({ a: 1 }), planCfg("x")], Array(4).fill(D0)); planCfg(PLAN).limits.x = 1; eq("기본값이 물들지 않음", planCfg(null).limits, {});
// ---------- 안내(AGENT.md 2-1)가 낡지 않게: 원인 묶음은 원인 표와, 적어 둔 파일은 저장소와 같아야 함 (※ = 아직 안 합친 것) ----------
const ROOT = new URL("../../../", import.meta.url), AG = fs.readFileSync(new URL("order-src/AGENT.md", ROOT), "utf8"), SEC = AG.slice(AG.indexOf("\n## 2-1. "), AG.indexOf("\n## 3. ")), WHO = [...SEC.matchAll(/^ {3}- `(auto|pc|phone|dev)`\(([^)]*)\)/gm)];
eq("안내의 원인 묶음 = 원인 표(who)", [WHO.map((m) => m[1]).join(), WHO.flatMap((m) => m[2].match(/[a-z]+/g).filter((k) => (G.CODES[k] || {}).who !== m[1]))], ["auto,pc,phone,dev", []]);
eq("안내에 적은 파일이 있음", [...SEC.matchAll(/((?:order-src|tools|docs|gw-agent|apps-script)\/[\w./-]+\.\w+)(`? ※)?/g)].filter((m) => !m[2] && !fs.existsSync(new URL(m[1], ROOT))).map((m) => m[1]), []);
// ---------- 끄기: off 는 확장이 마감 수집·미리 준비 창에서만 봄 → 다른 줄에 적으면 껐다고 믿는데 그대로 도는 일이 생김 ----------
{ const J = (k) => PLAN.map((j) => (j.kind === k ? { ...j, off: 1 } : j)); ok("확장은 off 를 적은 주문현황 줄을 그대로 하고, 마감 수집 줄은 쉼 (그래서 아래 검사가 있음)", [EXT, extOf("")].every((E) => ask(E, J("orders"), "10:13", GROSS_DONE).includes("orders") && !E.closeCfg(J("close")) && E.closeCfg(PLAN))); }
eq("off 가 적힌 줄은 close·warm(·cfg) 뿐", PLAN.filter((j) => "off" in j && !/^(close|warm|cfg)$/.test(j.kind)).map((j) => j.id), []);
// ---------- 두 안 견주기 (서버·클라우드·스크립트가 모두 옛 판일 때 60일 × 6번. 새 서버는 스스로 채워 계획 숫자에 덜 매임) ----------
const SEEDS = [1, 2, 3, 4, 5, 6], av = (plan, o) => { const a = SEEDS.map((seed) => sum(run({ seed, days: 60, plan, server: "old", cloud: "old", script: "old", ...o }))), f = (k) => Math.round((10 * a.reduce((s, x) => s + x[k], 0)) / a.length) / 10; return { f945: f("f945"), f1215: f("f1215"), win: Math.round((100 * a.reduce((s, x) => s + x.win, 0)) / a.length) / 100 }; };
const R = { "지금까지 2·1": av(OLDP), "1.85·0.85": av(P(1.85, 0.85)), "파일의 값": av(PLAN) }; Object.keys(R).forEach((k) => console.log(`  ${k}: 09:45 앞 다 참 ${R[k].f945}% · 12:15 앞 ${R[k].f1215}% · 창 하루 ${R[k].win}개`)); const [a, b, c] = Object.values(R);
ok("09:45 앞에 다 찬 날이 두 안 가운데 더 많고 지금보다 많음", c.f945 >= a.f945 + 5 && c.f945 >= b.f945 + 20, R); ok("창은 하루 0.3개 안", c.win - a.win < 0.3, R);
{ const x = av(OLDP, { cloud: "new", script: "new" }), y = av(PLAN, { cloud: "new", script: "new" }); console.log(`  Pages 만 새 판 → 2·1: 09:45 ${x.f945}% 창 ${x.win} · 파일의 값: ${y.f945}% 창 ${y.win}`); ok("스크립트·클라우드가 새 판이어도 나쁘지 않음", y.f945 >= x.f945 - 1 && y.win - x.win < 0.3, [x, y]); }
done("계획 파일");
