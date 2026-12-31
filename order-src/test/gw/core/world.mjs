// 되돌리기 시험: 지어낸 60일(매장 PC 켜짐·꺼짐 · VPN 끊김 · 빈 조회 · 입고 화면 바뀜 · 로그인 실패)에 스스로 채우기(heal)·건강(health)·알림(alerts)을 1분 시계로 돌림
//  재는 것: (가) 12:15 앞에 어제 자료가 다 찬 날 (나) 하루 창 수 (다) 알림 헛수·놓친 수 (라) 발주·마감 시간에 스스로 낸 창 0
//  사용: node order-src/test/gw/core/world.mjs [--v]     세상 만드는 법은 _world.mjs. 창·확장은 흉내이므로 여기 숫자는 '방식끼리 견주기'에만 씀(실제 매장 성공률이 아님)
import { G, src, ok, done } from "./_gwc.mjs";
import { run, sum, alarms, PLAN0 } from "./_world.mjs";
const V = process.argv.includes("--v"), SEEDS = [1, 2, 3], avg = (a, f) => a.reduce((s, x) => s + f(x), 0) / a.length, r1 = (x) => Math.round(x * 10) / 10, mid = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
const FORBID = (w) => (w.m >= 750 && w.m <= 885) || (w.m >= 1255 && w.m <= 1300); // 12:30~14:45 · 20:55~21:40
const see = (r) => { const s = sum(r), a = alarms(r), D = r.days, calm = D.filter((x) => !x.c.vpn && !x.c.login && !x.c.blank && x.c.on < 600 && x.c.off > 1320 && !Object.keys(x.c.screen).length); return { ...s, alarm: a.n, fake: a.fake, miss: a.miss, own: r.win.filter((w) => w.src === "srv-heal" && FORBID(w)).length, midWin: mid(D.map((x) => x.win)), midAm: mid(D.map((x) => x.winAm)), calmAm: avg(calm, (x) => x.winAm), perDay: Math.max(...D.map((x) => r.alerts.filter((y) => y.d === x.d).length)) }; };
const MODE = { "지금(모두 옛 판 · 옛 계획)": { server: "old", cloud: "old", script: "old", plan: PLAN0 }, "Pages 만 새 판": { server: "old", cloud: "new", script: "new" }, "서버만 새 판": { cloud: "old", script: "old" }, "모두 새 판": {} }, R = {};
const row = (t, a) => console.log(`${t.padEnd(26)} 09:45 ${r1(avg(a, (x) => x.f945))}% · 12:15 ${r1(avg(a, (x) => x.f1215))}% (들어갈 수 있던 날 ${r1(avg(a, (x) => x.can1215))}%) · 창 하루 ${avg(a, (x) => x.win).toFixed(2)}개(가운데 ${mid(a.map((x) => x.midWin))}) · 아침 ${avg(a, (x) => x.am).toFixed(2)}개(평온한 날 ${avg(a, (x) => x.calmAm).toFixed(2)}) · 알림 ${r1(avg(a, (x) => x.alarm))}번(헛수 ${r1(avg(a, (x) => x.fake.length))} · 놓침 ${r1(avg(a, (x) => x.miss.length))}) · 발주 시간 창 ${r1(avg(a, (x) => x.order))}(스스로 낸 것 ${avg(a, (x) => x.own)}) · 끝내 빈 칸 ${r1(avg(a, (x) => x.gaps))}`);
for (const [t, o] of Object.entries(MODE)) { R[t] = SEEDS.map((seed) => { const r = run({ seed, days: 60, ...o }), s = see(r); if (V && o.server !== "old") console.log(t, seed, JSON.stringify({ fake: s.fake, miss: s.miss, bad: s.bad })); return s; }); row(t, R[t]); }
const [OLD, PAGES, SRV, NEW] = Object.values(R), a = (x, k) => avg(x, (y) => y[k]);
ok("(가) 들어갈 수 있던 날의 92% 넘게 12:15 앞에 다 참", a(NEW, "can1215") >= 92, a(NEW, "can1215")); ok("(가) 지금보다 20%p 넘게 나음 (09:45 는 8%p)", a(NEW, "can1215") - a(OLD, "can1215") >= 20 && a(NEW, "f945") - a(OLD, "f945") >= 8, [a(OLD, "can1215"), a(OLD, "f945"), a(NEW, "f945")]);
ok("(가) 한쪽만 새 판이어도 지금보다 나쁘지 않음", [PAGES, SRV].every((x) => a(x, "f1215") >= a(OLD, "f1215") && a(x, "f945") >= a(OLD, "f945") - 1), [a(PAGES, "f945"), a(SRV, "f945"), a(PAGES, "f1215"), a(SRV, "f1215")]);
ok("(나) 창 수: 가운데 날은 그대로 · 평균도 하루 0.5개 안", NEW.every((x, i) => x.midWin <= OLD[i].midWin + 1 && x.midAm <= OLD[i].midAm) && a(NEW, "win") - a(OLD, "win") < 0.5, [a(OLD, "win"), a(NEW, "win")]); ok("(나) 평온한 아침도 0.6개 안 (한 창에 몰던 것을 두 창으로 나눈 몫)", a(NEW, "calmAm") - a(OLD, "calmAm") < 0.6 && a(NEW, "calmAm") < 3.5, [a(OLD, "calmAm"), a(NEW, "calmAm")]);
ok("(다) 놓친 알림 0", [NEW, SRV].every((x) => x.every((y) => !y.miss.length)), NEW.concat(SRV).map((y) => y.miss)); ok("(다) 헛알림은 60일에 두 번까지 · 하루에 세 번까지", NEW.every((y) => y.fake.length <= 2 && y.perDay <= 3), NEW.map((y) => [y.fake, y.perDay])); ok("(다) 알림이 하루 0.35번 안 (한꺼번에 못 읽은 아침 포함)", a(NEW, "alarm") < 21, a(NEW, "alarm"));
ok("(라) 발주·마감 시간에 스스로 낸 창 0", [NEW, SRV].every((x) => a(x, "own") === 0)); 
ok("(마) 끝내 못 읽고 지나간 날 0 (지금은 60일에 여러 칸)", [NEW, SRV].every((x) => a(x, "gaps") === 0) && a(OLD, "gaps") > 3, [a(OLD, "gaps"), a(SRV, "gaps"), a(NEW, "gaps")]);
ok("없는 자료를 있다고 하지 않음 · 발주 중에 창 안 띄움", [NEW, SRV].every((x) => x.every((y) => !y.bad.length)), NEW.concat(SRV).map((y) => y.bad));
// 규칙을 일부러 망가뜨리면 위 잣대 가운데 하나는 어겨야 함 (시험이 정말 보고 있는지)
const T = src("00", "10", "20", "30", "40", "50", "60"), mut = (x, y) => { if (T.split(x).length !== 2) throw new Error("망가뜨릴 자리를 못 찾음: " + x); return new Function(T.replace(x, () => y) + "\nreturn GWC;")(); };
const judge = (s, b) => [s.bad.length && "거짓말·발주 겹침", s.own && "발주 시간 창", s.miss.length && "놓친 알림", s.fake.length > b.fake.length + 2 && "헛알림", s.can1215 < b.can1215 - 3 && "덜 참", s.win > b.win + 0.25 && "창이 늘음", s.perDay > 3 && "알림이 많음"].filter(Boolean);
const M = [
  ["쉬는 시간을 안 봄", "slots: [[6 * 60, 12 * 60 + 15], [14 * 60 + 50, 20 * 60 + 45]]", "slots: [[0, 1440]]"],
  ["실패해도 바로 다시", 'const retryIn = (k, n) =>', "const retryIn = (k, n) => 0, _r = (k, n) =>"],
  ["길이 막혀도 계속 두드림", "if (d.n && now < d.next) return", "if (false) return"],
  ["밤 값을 확정으로 봄", "const isFinal = (k, d, c, D) => !!c && ", "const isFinal = (k, d, c, D) => !!c || "],
  ["0줄 조회를 성공으로 봄", 'have >= to ? "final" : zero ? "zero"', 'have >= to || zero ? "final" : zero ? "zero"', { script: "old", cloud: "old" }],
  ["길이 막힌 것을 안 알림", 'stuck.push({ k: "login"', 'if (0) stuck.push({ k: "login"'],
  ["준비 점검을 안 알림", "if (!p.ok) add(`pre:", "if (0) add(`pre:", { seed: 1 }],
  ["한 번만 실패해도 알림", "|| dn.n >= 3)) stuck", "|| dn.n >= 1)) stuck", { fix: (d, i) => (i % 5 === 1 ? { on: 565, vpn: [0, 576], login: null } : null) }], /* 09:25에 켰는데 VPN이 09:36에 붙는 날들 */
];
const base = {}; for (const [t, x, y, o] of M) { const key = JSON.stringify(o || {}) + (o && o.fix ? "f" : ""), opt = { seed: 2, days: 60, ...(o || {}) }; base[key] = base[key] || see(run(opt)); const j = judge(see(run({ ...opt, G: mut(x, y) })), base[key]); ok(`망가뜨리면 잡힘: ${t}`, j.length > 0 && !judge(base[key], base[key]).length, judge(base[key], base[key])); console.log(`  망가뜨림 · ${t} → ${j.join(", ") || "못 잡음"}`); }
void G; done("되돌리기 60일");
