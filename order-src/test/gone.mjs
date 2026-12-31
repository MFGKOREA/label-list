// 삭제 메뉴·식자재 시험 (11/28 KM "삭제 식자재 및 메뉴 전체 삭제 · 계산 방식에서도 삭제"): 실제 시트 자료로(쓰기는 막음)
// 사용: node order-src/test/gone.mjs <kv.json> [날짜]   (kv.json은 매장 자료라 저장소에 넣지 마세요)
//  메뉴가 바뀐 지 얼마 안 된 날로 되돌려 봄(12/31 고침): 오늘로 열면 12월 하순부터 최근 28일이 모두 '바뀐 뒤'라 볼 규칙(rollPost)이 저절로 꺼져 헛실패였음
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
const here = path.dirname(fileURLToPath(import.meta.url));
const html = path.resolve(here, "../../order.html");
if (!process.argv[2]) { console.log("사용: node gone.mjs <kv.json>"); process.exit(2); }
const { cutKv } = await import("./bt/asof.mjs"), AS = process.argv[3] || "2026-12-05", D = cutKv(JSON.parse(fs.readFileSync(process.argv[2], "utf8")).data, AS);
let pass = 0, fail = 0;
const ok = (c, m) => { console.log((c ? "통과 " : "실패 ") + m); if (c) pass++; else fail++; };
const b = await chromium.launch({ executablePath: fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined });
const open = async (data) => { const p = await (await b.newContext({ timezoneId: "Asia/Seoul", viewport: { width: 390, height: 844 } })).newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const body = JSON.stringify({ ok: true, data }); await p.clock.setFixedTime(new Date(AS + "T11:00:00+09:00"));
  await p.route("https://script.google.com/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: r.request().method() === "GET" ? body : '{"ok":true,"data":{}}' }));
  await p.addInitScript(() => { try { localStorage.clear(); } catch {} });
  await p.goto("file://" + html); await p.waitForFunction(() => window.__orderCalc && window.__orderCalc.model().items.length, null, { timeout: 60000 }); p.errs = errs; return p; };
const snap = (p) => p.evaluate(() => { const C = window.__orderCalc, M = C.model(), T = C.TODAY;
  const rows = M.items.filter((it) => !it.foh && !it.ledgerOnly).map((it) => { let use = null, none = false; try { const r = C.calc(it.hidden ? { ...it, hidden: false } : it, C.orderWindowFor(it, T), 0, 0); none = !!r.none; use = r.none ? null : r.use; } catch (e) { none = true; } return { n: it.name, hidden: !!it.hidden, ns: it.newShare || 0, A: it.rateA, A0: it.rateA0 != null ? it.rateA0 : it.rateA, Af: it.rateAFull, B: it.rateB, gs: it.goneShare, gf: it.goneFrom, go: !!it.goneOnly, use, none, rr: it._rr, rrRaw: it._rrRaw }; });
  return { rows, gone: [...M.goneRec.keys()], live: M.liveLine.map((r) => r.name), livePrep: M.livePrep.map((r) => r.name), prepN: M.prep.length, risk: C.risk1 ? M.items.filter((i) => !i.ledgerOnly && !i.hidden).map((it) => { try { return C.risk1(it, (C.db["input." + T] || {})[it.key]) ? it.name : null; } catch (e) { return null; } }).filter(Boolean) : [] }; });

const sw = D.menuSwap || {}, wantGone = Object.keys(sw).filter((k) => sw[k] && !sw[k].to);
const P = await open(D), S = await snap(P);
ok(S.gone.length === wantGone.length && wantGone.length >= 10 && S.gone.every((n) => !S.live.includes(n)), `삭제 메뉴 ${S.gone.length}개(menuSwap에서 이어받는 메뉴 없이 끝난 것)는 '지금 파는 레시피'에서 빠짐 · 남은 라인 레시피 ${S.live.length}개`);
console.log("   남은 프랩 중 의심:", S.livePrep.filter((n) => /Tteokbokki|Calamari Fritto_|Acai|Deep Green Juice|Panini Prep|Cooked Rigatoni/.test(n)).join(" | "));
ok(S.livePrep.length < S.prepN && !S.livePrep.some((n) => /Tteokbokki|Calamari Fritto_|Acai|Deep Green Juice|Panini Prep|Cooked Rigatoni/.test(n)), `삭제 메뉴만 쓰던 프랩 ${S.prepN - S.livePrep.length}개도 빠짐 (떡볶이·깔라마리·아사이·파니니·리가토니 등)`);
const R = new Map(S.rows.map((r) => [r.n, r])), has = S.rows.filter((r) => r.gs > 0);
ok(has.length >= 20 && S.rows.every((r) => r.gs >= 0 && r.gs <= 1) && has.every((r) => r.Af == null || Math.abs(r.A0 - r.Af * (1 - r.gs)) < 1e-9), `삭제 메뉴 몫이 있는 품목 ${has.length}개: 몫은 0~1, A = 빼기 전 × (1 − 몫) (추세를 곱하기 전 값으로 확인)`);
ok(S.rows.filter((r) => !(r.gs > 0)).every((r) => r.Af == null), "삭제 메뉴와 상관없는 품목의 A는 그대로");
const only = S.rows.filter((r) => r.go);
ok(only.every((r) => r.none || !(r.use > 1e-6)), `삭제 메뉴에만 쓰던 품목은 사용량 0: ${only.map((r) => r.n).join(", ") || "없음"}`);
const pick = (re) => S.rows.find((r) => re.test(r.n));
const honey = pick(/허니갈릭소스/), spa = pick(/스파게티니/), sal = pick(/샐러드믹스베이스/);
ok(honey && honey.gs > 0.5 && honey.A < honey.Af * 0.5, `허니 갈립 타워에 주로 쓰던 허니갈릭소스: 몫 ${(honey.gs * 100).toFixed(0)}% · A ${honey.Af.toFixed(3)} → ${honey.A.toFixed(3)}`);
ok(spa && spa.gs < 0.05, `파스타가 같이 쓰는 스파게티니는 거의 안 줄어듦(삭제 파스타 손님은 남은 파스타로): 몫 ${(spa.gs * 100).toFixed(1)}%`);
ok(sal && sal.gs < 0.1, `샐러드믹스베이스 몫 ${(sal.gs * 100).toFixed(1)}%`);
const rrAdj = S.rows.filter((r) => r.rrRaw != null);
ok(rrAdj.every((r) => r.rr <= r.rrRaw + 1e-12 && r.rr >= r.rrRaw * (1 - r.gs) - 1e-12), `최근 15일 실제(센 값)는 삭제일 전 기간만큼만 덜어 냄: ${rrAdj.length}개 품목, 모두 (1 − 몫) ~ 1배 사이`);
ok(!S.risk.some((n) => (R.get(n) || {}).hidden), "숨긴 품목은 86 위험에 안 나옴");

// 11/29부터 메뉴가 바뀐 뒤 판매가 쌓이면 B는 바뀐 뒤 판매(rollPost)로 → 아래 '삭제 계산' 비교는 바뀐 뒤 메뉴 판매를 지운 자료(Dpre)로 해서 삭제 계산만 따로 봄
const CHG = await P.evaluate(() => (window.__orderCalc.model().rollPost || {}).day || ""), Dpre = { ...D };
if (CHG) Object.keys(Dpre).forEach((k) => { if (/^menuDay\.\d{4}-\d\d-\d\d$/.test(k) && k.slice(8) >= CHG) delete Dpre[k]; });
const Ppre = CHG ? await open(Dpre) : P, Spre = CHG ? await snap(Ppre) : S;
// 삭제 표시를 지우면(menuSwap 없음) 예전 계산 그대로 → 줄어드는 쪽으로만 바뀌는지, 계산 방식(A·B 유무)이 뒤집히지 않는지
const P0 = await open({ ...Dpre, menuSwap: Object.fromEntries(Object.entries(sw).filter(([, v]) => v && v.to)) }), S0 = await snap(P0), R0 = new Map(S0.rows.map((r) => [r.n, r]));
ok(S0.gone.length === 0 && S0.rows.every((r) => !(r.gs > 0) && r.Af == null), "삭제 메뉴가 없으면 몫 0 (계산에 손대지 않음)");
// (삭제 표시가 없을 때의 B에는 삭제 메뉴 판매가 들어 있어, 11/26부터 B에서 빼던 것까지 되돌린 값과 견줌)
const cmp = Spre.rows.filter((r) => R0.get(r.n) && r.use != null && R0.get(r.n).use != null).map((r) => ({ n: r.n, a: R0.get(r.n).use, b: r.use, gs: r.gs, ns0: R0.get(r.n).ns, ns: r.ns, A0: R0.get(r.n).A, B0: R0.get(r.n).B, A: r.A, B: r.B }));
// 11/29: 삭제 메뉴를 빼면 '메뉴 변화 몫'(newShare)이 바뀌어 0.3 문턱을 넘나드는 품목은 레시피 계산(B)에 최근 28일 판매를 섞는지가 달라짐(11/26부터의 규칙) → 늘어날 수 있음. 그 경우는 따로 보여 주고, 나머지는 늘어나면 안 됨
const up = cmp.filter((x) => x.b > x.a * 1.02 + 1e-6), flipNs = up.filter((x) => (x.ns0 > 0.3) !== (x.ns > 0.3)), upBad = up.filter((x) => !flipNs.includes(x));
ok(upBad.length === 0, `삭제 때문에 사용량이 늘어난 품목 없음 (${cmp.length}개 비교${flipNs.length ? ` · 메뉴 변화 몫이 0.3 문턱을 넘나든 ${flipNs.length}개는 따로: ${flipNs.map((x) => `${x.n} ${x.a.toFixed(2)}→${x.b.toFixed(2)} (몫 ${x.ns0.toFixed(2)}→${x.ns.toFixed(2)})`).join(", ")}` : ""})` + (upBad.length ? " — " + upBad.slice(0, 5).map((x) => `${x.n} ${x.a.toFixed(2)}→${x.b.toFixed(2)}`).join(", ") : ""));
const same = cmp.filter((x) => !(x.gs > 0) && !(Spre.rows.find((r) => r.n === x.n) || {}).gf);
ok(same.every((x) => Math.abs(x.b - x.a) <= Math.max(1e-6, x.a * 0.02)), `삭제 메뉴와 상관없는 품목 ${same.length}개의 사용량은 그대로(±2%)`);

// 화면: 레시피 연결 확인에 삭제 메뉴 재료가 안 나옴 · 메뉴 고르기에도 삭제 메뉴가 없음
await P.evaluate(() => window.__go("files:recipe")); await P.waitForTimeout(700);
const mp = await P.evaluate(() => ({ count: document.querySelector("#mapCount").textContent, txt: document.querySelector("#mapList").innerText, opts: [...new Set([...document.querySelectorAll("#mapList select option")].map((o) => o.value))] }));
ok(!/치아바타 브레드|보코치니 치즈/.test(mp.txt) && !S.gone.some((n) => mp.opts.includes(n)), `레시피 연결 확인: 삭제 메뉴 재료·삭제 메뉴 이름이 없음 (${mp.count})`);
// 달 중간에 새로 나온 메뉴(11/28): 그달 전체 Gross로 나누지 않고 처음 팔린 날부터의 Gross로 (신메뉴 초기 판매)
const fr = await P.evaluate(() => { const M = window.__orderCalc.model(), B = M.blend; const lm = M.withB[M.withB.length - 1]; return { fresh: B.fresh || [], inMonthly: (B.fresh || []).filter((n) => B.recipeRate.some((x) => !x.launch && !x.swap && x.recipe.name === n)), launch: (B.launch || []).map((l) => l.name), diluted: (B.fresh || []).map((n) => { const q = lm.recQ.get(n), l = (B.launch || []).find((x) => x.name === n); return q && l ? { n, month: q.q / (lm.gross / 1e6), launch: l.rate } : null; }).filter(Boolean) }; });
ok(fr.inMonthly.length === 0 && fr.diluted.every((x) => x.launch >= x.month), `달 중간에 나온 메뉴 ${fr.fresh.length}개는 달 비율에서 빼고 처음 팔린 날부터로 계산 (묽어진 값보다 작아지지 않음: ${fr.diluted.slice(0, 3).map((x) => `${x.n} ${x.month.toFixed(3)} → ${x.launch.toFixed(2)}`).join(", ")})`);
// 낡은 A(11/28): 수불 달에는 레시피상 거의 안 쓰던 품목이라 A가 B의 1/3 미만이면 B를 쓰고 A는 안 씀
const stl = await P.evaluate(() => window.__orderCalc.model().items.filter((i) => i.rateAStale != null).map((i) => ({ n: i.name, a: i.rateAStale, b: i.rateB, A: i.rateA, tA: i.theoA || 0, loss: i.loss, nw: !!i.newFrom })));
/* 12/4: 새 품목(수불이 며칠 치뿐)도 같은 표시를 씀 — 그쪽은 '수불 달의 레시피 사용' 조건 대신 처음 들어온 날로 판정(newitem.mjs) */
ok(stl.every((x) => x.A == null && x.b > 0 && x.a / x.b < 1 / 3 && (x.nw || x.tA * x.loss < x.b / 3)), `낡은 수불 값 대신 레시피 계산을 쓰는 품목 ${stl.length}개: ${stl.map((x) => `${x.n} A ${x.a.toFixed(4)} → B ${x.b.toFixed(4)}`).join(", ") || "없음"}`);
// Gross가 메뉴 판매보다 먼저 들어온 날(11/29): 이번 달 마지막 메뉴 판매 날의 메뉴를 지워도(= Gross만 먼저 온 상태) 사용량이 거의 그대로여야 함
{ // 기준(D1): 메뉴 판매가 없는 날의 Gross를 비워 '메뉴가 다 있는' 상태로 · 비교(D2): 거기서 마지막 메뉴 판매 날의 메뉴만 지움(= Gross만 먼저 온 상태)
  const fc = JSON.parse(JSON.stringify(Dpre.forecast || {})); Object.keys(fc).forEach((x) => { if (+fc[x].act > 0 && !Array.isArray((Dpre["menuDay." + x] || {}).rows)) fc[x].act = ""; });
  const D1 = { ...Dpre, forecast: fc }, days = Object.keys(D1).filter((k) => /^menuDay\.\d{4}-\d\d-\d\d$/.test(k) && Array.isArray(D1[k].rows) && +(fc[k.slice(8)] || {}).act > 0).sort(), lastK = days[days.length - 1];
  const D2 = { ...D1 }; delete D2[lastK];
  const P1 = await open(D1), S1 = await snap(P1), P2 = await open(D2), S2 = await snap(P2), R2 = new Map(S2.rows.map((r) => [r.n, r]));
  const xs = S1.rows.filter((r) => r.use > 0.05 && R2.get(r.n) && R2.get(r.n).use != null).map((r) => ({ n: r.n, x: R2.get(r.n).use / r.use })), med = xs.map((v) => v.x).sort((p, q) => p - q)[xs.length >> 1], down = xs.filter((v) => v.x < 0.95);
  ok(Math.abs(med - 1) < 0.02 && down.length <= xs.length * 0.1, `Gross만 먼저 온 날(${lastK.slice(13)} 메뉴 없음)이 있어도 사용량이 한쪽으로 묽어지지 않음: 가운데 ×${med.toFixed(3)} · 5% 넘게 줄어든 품목 ${down.length}/${xs.length} (고치기 전 11/29 자료: 72/116, 가운데 ×0.91)` + (down.length ? " — " + down.slice(0, 5).map((v) => `${v.n} ×${v.x.toFixed(2)}`).join(", ") : "")); }
// 메뉴 자동 연결(11/29): '물'·펫 메뉴는 자동 연결 안 함 · 꼬리표 붙은 같은 메뉴는 그대로 자동 연결
const am = await P.evaluate(() => { const M = window.__orderCalc.model(), t = (m, c) => { const z = M.resolveMenu(m, c); return !z ? "" : z.skip ? "skip" : z.recipe.name; }; return { water: t("물", "Master>Master"), pet: t("포레스트 펫 스테이크", "Pet Menu>Pet Menu"), tday: t("갈릭 스노잉 피자_T Day", "Membership>티데이") }; });
ok(am.water !== "Double Seafood Tomato Pasta" && am.pet !== "Forest Strip Steak" && am.tday === "Garlic Snowing Pizza_Roma", `메뉴 자동 연결: '물'·펫 메뉴는 사람 메뉴로 안 붙음 · T Day 피자는 그대로 (${JSON.stringify(am)})`);
// 레시피 파일 올리기 지킴이(11/28): 그 달 레시피를 새 파일로 바꾸면 사라질 레시피를 찾아 줌
const lr = await P.evaluate(() => { const C = window.__orderCalc, db = typeof C.db === "function" ? C.db() : C.db; const ms = Object.keys(db).filter((k) => /^month\./.test(k) && db[k].line && db[k].line.recipes).sort(), m = ms[ms.length - 1].slice(6), cur = db["month." + m].line.recipes;
  const only = cur.filter((r) => !ms.slice(0, -1).some((k) => db[k].line.recipes.some((x) => x.name === r.name)) && !((db.customRecipes || {}).line || []).some((x) => x.name === r.name && !x.months && !x.until));
  const half = cur.filter((r, i) => i % 2 === 0); return { m, n: cur.length, only: only.map((r) => r.name), same: C.lostRecipes(m, "line", cur).length, lostHalf: C.lostRecipes(m, "line", half).map((r) => r.name), halfMissing: cur.filter((r, i) => i % 2 === 1).map((r) => r.name) }; });
ok(lr.same === 0 && lr.lostHalf.every((n) => lr.halfMissing.includes(n) && lr.only.includes(n)) && lr.halfMissing.filter((n) => lr.only.includes(n)).every((n) => lr.lostHalf.includes(n)), `레시피 파일 지킴이: 같은 파일이면 사라질 것 0 · 절반만 든 파일이면 그 달에만 있는 레시피 ${lr.lostHalf.length}개를 '그대로 둘 것'으로 찾음 (${lr.m} 라인 ${lr.n}개 중 이 달에만 있는 것 ${lr.only.length}개)`);
// 메뉴가 바뀐 뒤 판매(11/29 KM "25일 이전·이후 100만원당 몇 개가 크게 다를 거야 → 예상 재고·사용량이 달라져야지"): 바뀐 뒤 매출이 500만 넘으면 레시피 사용(B)은 바뀐 뒤 판매로
{ const rp = await P.evaluate(() => { const M = window.__orderCalc.model(), P = M.rollPost; if (!P) return null; const its = M.items.filter((i) => !i.ledgerOnly && i.rateB != null && i.recipeOnly && P.has(i.key)); const go = M.items.filter((i) => i.goneOnly).map((i) => P.get(i.key) || 0);
    return { day: P.day, aW: P.aW, aD: P.aD, xW: P.xW, xD: P.xD, sh: P.sh, g: P.g, ro: its.map((i) => ({ n: i.name, B: i.rateB, p: P.get(i.key) * i.loss })), goMax: go.length ? Math.max(...go) : 0, goN: go.length }; });
  ok(rp && rp.g >= 5e6 && rp.aW >= 0 && rp.aD >= 0 && rp.xW >= 0 && rp.xD >= 0 && rp.aW + rp.xW > 0 && rp.aW + rp.xW < 1 && rp.aD + rp.xD > 0 && rp.aD + rp.xD < 1 && rp.sh > 0 && rp.sh < 1, rp ? `메뉴 바뀐 날 ${rp.day}: 바뀐 뒤 매출 ${(rp.g / 1e6).toFixed(1)}백만 · 무게 — 주말: 바뀐 뒤 주말 ${(rp.aW * 100).toFixed(0)}% + 바뀐 뒤 평일 ${(rp.xW * 100).toFixed(0)}% + 바뀌기 전 ${((1 - rp.aW - rp.xW) * 100).toFixed(0)}% · 평일: ${(rp.aD * 100).toFixed(0)}% + ${(rp.xD * 100).toFixed(0)}% + ${((1 - rp.aD - rp.xD) * 100).toFixed(0)}% · 주말 몫 ${(rp.sh * 100).toFixed(0)}%` : "메뉴 바뀐 뒤 값(rollPost)이 없음");
  // 바뀐 뒤 주말 판매가 아직 없어도(바뀐 뒤 주말 메뉴 판매를 지움) 새 메뉴 전용 품목을 0으로 보지 않음 — 평일 판매를 반만 빌림
  { const D4 = { ...D }; Object.keys(D4).forEach((k) => { const m = /^menuDay\.(\d{4}-\d\d-\d\d)$/.exec(k); if (m && m[1] >= rp.day && [0, 6].includes(new Date(m[1] + "T00:00:00Z").getUTCDay())) delete D4[k]; });
    const P4 = await open(D4), r4 = await P4.evaluate(() => { const M = window.__orderCalc.model(), P = M.rollPost; if (!P) return null; const nw = new Set((M.blend.launch || []).filter((l) => l.d0 >= P.day).map((l) => l.name)); const ks = new Set(); M.liveLine.filter((r) => nw.has(r.name)).forEach((r) => M.perMenu(r).acc.forEach((v, k) => { if (v > 0) ks.add(k); }));
      return { aW: P.aW, xW: P.xW, n: ks.size, zero: [...ks].filter((k) => !(P.get(k) > 0)).length }; }); await P4.close();
    ok(r4 && r4.aW === 0 && r4.xW > 0 && r4.n > 0 && r4.zero === 0, r4 ? `바뀐 뒤 주말 판매가 없을 때: 주말 값에 바뀐 뒤 평일을 ${(r4.xW * 100).toFixed(0)}% 빌림 · 새 메뉴 재료 ${r4.n}개 중 0인 것 ${r4.zero}개` : "바뀐 뒤 주말 판매를 지우면 rollPost가 없음(바뀐 뒤 매출 500만 미만일 수 있음)"); }
  ok(rp && rp.ro.length > 0 && rp.ro.every((x) => Math.abs(x.B - x.p) < 1e-9), rp ? `레시피로만 계산하는 품목 ${rp.ro.length}개의 B = 바뀐 뒤 값 × 로스 (${rp.ro.slice(0, 3).map((x) => `${x.n} ${x.B.toFixed(4)}`).join(", ")})` : "");
  ok(rp && rp.goMax < 1e-9, rp ? `삭제 메뉴에만 쓰던 품목 ${rp.goN}개는 바뀐 뒤 값 0` : "");
  const chg = rp && rp.day, D3 = { ...D }; Object.keys(D3).forEach((k) => { if (/^menuDay\.\d{4}-\d\d-\d\d$/.test(k) && k.slice(8) >= chg) delete D3[k]; });
  const P3 = await open(D3), n3 = await P3.evaluate(() => !!window.__orderCalc.model().rollPost); await P3.close();
  ok(chg && !n3, `바뀐 뒤 메뉴 판매가 없으면(${chg} 뒤 메뉴 판매 지움) 예전 방식 그대로 (rollPost 없음)`); }
ok(!P.errs.length && !P0.errs.length, "화면 오류 없음 " + P.errs.concat(P0.errs).join(" / "));
console.log(`삭제 메뉴 시험 통과 ${pass} · 실패 ${fail}`);
await b.close();
process.exit(fail ? 1 : 0);
