// 평소와 맞춰 보기 되돌리기 시험 (UP-03 · GA-01): 지어낸 매장 60일을 여러 벌 만들어 하루씩 '그날 앞만 보고' 배워서
//  ① 정상 날에 헛표시가 5% 아래인지 ② 일부러 넣은 오류 11가지를 95% 넘게 찾는지. 수집 스크립트가 쓰는 길 그대로(GWC.histOf → learnRel → odd)
// 사용: node order-src/test/gw/collect-odd.mjs   (화면 없이 10초쯤. 실제 매장 숫자는 하나도 안 씀)
import { load, ok, done } from "./core/_gwc.mjs";
const G = load("00", "10", "30", "73");

// 정해진 씨앗의 난수 → 늘 같은 자료
const rnd = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const FROM = "2026-10-12", N = 60, MENU = Array.from({ length: 130 }, (_, i) => ({ c: "분류" + (i % 9), m: "메뉴" + i, w: 1 / (1 + i * 0.12) }));
// 하루 자료를 시트에 있는 모양 그대로 만듦: forecast 칸(글자) · menuDay · setDay. pos = 이 날부터 새 POS(메뉴 가짓수가 확 줄어듦)
//  흩어지는 정도는 보통 매장처럼: 객단가 ±10% · 손님당 메뉴 ±11% · Total ÷ Gross ±6% · 순매출 ÷ Total ±2% · Forecast 와의 차이 ±25%
function world(seed, pos) {
  const r = rnd(seed), z = () => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r()), fc = {}, menu = {}, sets = {}, ds = G.days(FROM, G.addDay(FROM, N - 1));
  ds.forEach((d, i) => {
    const w = [1.75, 1, 0.95, 1, 1.05, 1.3, 2][G.dow(d)], ev = r() < 0.05 ? 1.5 : 1, gross = Math.round(6e6 * w * ev * Math.exp(0.15 * z())), cust = Math.max(20, Math.round(gross / (39000 * Math.exp(0.1 * z()))));
    const total = Math.round(gross * Math.min(0.97, 0.8 * Math.exp(0.06 * z()))), net = Math.round(total * Math.min(0.995, 0.93 * Math.exp(0.022 * z()))), n = i >= pos ? 62 : 118, q = cust * 1.55 * Math.exp(0.11 * z()), pool = MENU.slice(0, n + Math.round(6 * z())), sw = pool.reduce((a, m) => a + m.w, 0);
    fc[d] = { act: String(gross), total: String(total), net: String(net), fc: String(Math.round(6e6 * w * (r() < 0.8 ? ev : 1) * Math.exp(0.2 * z()) / 1e4) * 1e4) };
    menu[d] = { at: 1, rows: pool.map((m) => ({ c: m.c, m: m.m, q: Math.max(1, Math.round((q * m.w) / sw * (0.7 + 0.6 * r()))) })) }; sets[d] = { at: 1, cust, tot: 0, rows: [] };
  });
  return { ds, fc, menu, sets };
}
const judge = (h, d) => G.odd(d, h[d], G.learnRel(h, d), Object.fromEntries(Object.keys(h).filter((x) => x < d && x >= G.addDay(d, -7)).map((x) => [x, h[x]])));
const pre = (W, d) => W.ds[W.ds.indexOf(d) - 1], one = (W, d, o) => ({ ...G.histOf(W.ds, W.fc, W.menu, W.sets), ...G.histOf([d], o.fc ? { [d]: o.fc } : W.fc, o.menu ? { [d]: o.menu } : W.menu, W.sets) });
const S = (v) => String(Math.round(v)), F = (W, d) => W.fc[d], M = (W, d) => W.menu[d].rows;
// 넣는 오류: 감사에서 실제로 났거나 날 수 있다고 본 것
const BAD = {
  "메뉴 줄이 두 번": (W, d) => ({ menu: { rows: M(W, d).concat(M(W, d)) } }),
  "메뉴 첫 쪽만(절반)": (W, d) => ({ menu: { rows: M(W, d).filter((_, i) => i % 2) } }),
  "메뉴 3분의 1만": (W, d) => ({ menu: { rows: M(W, d).filter((_, i) => i % 3 === 1) } }),
  "Gross 칸이 순매출": (W, d) => ({ fc: { ...F(W, d), act: F(W, d).net } }),
  "Gross 10배": (W, d) => ({ fc: { ...F(W, d), act: S(F(W, d).act * 10) } }),
  "Gross 1/10": (W, d) => ({ fc: { ...F(W, d), act: S(F(W, d).act / 10) } }),
  "Total 칸이 밀림(Gross 값)": (W, d) => ({ fc: { ...F(W, d), total: F(W, d).act, net: F(W, d).total } }),
  "앞 날 Gross": (W, d) => ({ fc: { ...F(W, d), act: F(W, pre(W, d)).act } }),
  "앞 날 메뉴": (W, d) => ({ menu: W.menu[pre(W, d)] }),
  "다른 매장(절반 크기) Gross": (W, d) => ({ fc: { ...F(W, d), act: S(F(W, d).act * 0.45) } }),
  "분류 이름만(9줄)": (W, d) => ({ menu: { rows: Array.from({ length: 9 }, (_, i) => ({ c: "", m: "분류" + i, q: M(W, d).filter((x) => x.c === "분류" + i).reduce((a, x) => a + x.q, 0) })) } }),
};
let days = 0, falseN = 0, hit = 0, all = 0, shiftF = 0; const by = {}, ex = [];
for (let seed = 1; seed <= 20; seed++) {
  const W = world(seed * 7919, seed % 2 ? 99 : 34), h = G.histOf(W.ds, W.fc, W.menu, W.sets);
  W.ds.slice(14).forEach((d, i) => {
    const o = judge(h, d); days++; if (o.length) { falseN++; if (!(seed % 2) && i + 14 >= 34 && i + 14 < 38) shiftF++; else if (ex.length < 6) ex.push(`${seed}:${d} ${o.map((x) => x.say).join(" / ")}`); }
    if (i % 5 !== seed % 5) return; // 오류는 닷새에 하루씩
    Object.keys(BAD).forEach((k) => { const b = (by[k] = by[k] || [0, 0]); b[1]++; all++; if (judge(one(W, d, BAD[k](W, d)), d).length) { b[0]++; hit++; } });
  });
}
const p = (a, b) => ((100 * a) / b).toFixed(1) + "%";
console.log(`  정상 ${days}일 가운데 헛표시 ${falseN}일 (${p(falseN, days)}, 새 POS 직후 나흘의 것 ${shiftF}일)\n  넣은 오류 ${all}번 가운데 찾음 ${hit}번 (${p(hit, all)}): ${Object.keys(by).map((k) => `${k} ${p(by[k][0], by[k][1])}`).join(" · ")}`);
ok("정상 날 헛표시 5% 아래", falseN / days < 0.05, [p(falseN, days), ex]);
ok("넣은 오류 95% 넘게 찾음", hit / all > 0.95, p(hit, all));
Object.keys(by).forEach((k) => ok(`${k}: 80% 넘게`, by[k][0] / by[k][1] > 0.8, by[k]));
// 처음에는(배운 날이 모자라면) 조용함 · 자료가 없는 날은 안 봄
{ const W = world(5, 99), few = W.ds.slice(0, 4), h = G.histOf(few, W.fc, W.menu, W.sets); ok("배운 날이 사흘뿐이면 아무 말도 안 함", judge(h, few[3]).length === 0, judge(h, few[3])); }
{ const h = G.histOf([FROM], {}, {}, {}); ok("아무 자료도 없는 날은 재료에 안 들어감", !h[FROM]); }
done("평소와 맞춰 보기 (지어낸 60일 × 20벌)");
