// 개수로 나가는 품목의 예상 재고 시험 (12/11 KM "갯수단위는 소수점 단위로 줄지 말라니까 · 스테이크나 갯수단위 아이템들"):
//  한 접시에 재고 단위째(1개·반 개)로 나가는 품목(레시피 사용량의 80% 넘게)은 예상 재고가 정수(1개 단위),
//  매출 따라 조금씩 나가는 품목은 소수 그대로(11/19), 화면 칩도 같은 값.
// 사용: node order-src/test/piece.mjs <kv.json> [날짜]   (kv.json은 매장 자료라 저장소에 넣지 않음)
import { openApp } from "./bt/asof.mjs";
const [kvPath, day] = process.argv.slice(2);
if (!kvPath) { console.log("사용: node order-src/test/piece.mjs <kv.json> [날짜]"); process.exit(2); }
const { page, close, errs } = await openApp({ kvPath, asOf: day || null, hour: 9, today: "none" });
const r = await page.evaluate(() => {
  const C = window.__orderCalc, M = C.model(), T = C.TODAY, tot = new Map(), pc = new Map();
  M.blend.recipeRate.forEach(({ recipe, rate }) => { if (!(rate > 0)) return; M.perMenu(recipe).acc.forEach((v, k) => { if (!(v > 0)) return; tot.set(k, (tot.get(k) || 0) + v * rate); if (v >= 0.48 && Math.abs(v * 2 - Math.round(v * 2)) < 0.04) pc.set(k, (pc.get(k) || 0) + v * rate); }); });
  const piece = [], rest = [];
  M.items.forEach((it) => {
    if (it.ledgerOnly || it.hidden) return; const e = C.estStock(it, T); if (!e) return;
    const t = tot.get(it.key) || 0, isP = !it.box && !C.countStepOf(it) && t > 0 && (pc.get(it.key) || 0) / t >= 0.8, ws = C.wholeStep(it); /* 묶음째 세는 품목(countStepOf)은 묶음 단위라 여기서 뺌 */
    const chip = document.querySelector(`#v-main .cell[data-key="${CSS.escape(it.key)}"]`);
    (isP && ws ? piece : rest).push({ n: it.name, v: e.v, raw: e.raw, ws: 1, chip: chip ? (chip.querySelector(".estchip") || {}).textContent || "" : null });
  });
  return { piece, rest, T };
});
await close();
let fail = 0; const ok = (c, m) => { console.log((c ? "통과 " : "실패 ") + m); if (!c) fail++; };
const off = (x) => Math.abs(x.v / x.ws - Math.round(x.v / x.ws)) > 1e-9;
ok(r.piece.length >= 3, `개수로 나가는 품목 ${r.piece.length}개 (${r.T})`);
ok(r.piece.every((x) => !off(x)), `그 품목들의 예상 재고는 모두 정수${r.piece.filter(off).length ? " — " + r.piece.filter(off).slice(0, 3).map((x) => `${x.n} ${x.v}`).join(" / ") : ""}`);
ok(r.piece.every((x) => Math.abs(x.v - x.raw) <= x.ws / 2 + 1e-9), "반올림은 계산값에서 반 단위 안");
ok(r.rest.filter((x) => Math.abs(x.v - Math.round(x.v)) > 1e-6).length >= 20, `조금씩 나가는 품목은 소수 그대로 (${r.rest.filter((x) => Math.abs(x.v - Math.round(x.v)) > 1e-6).length}개)`);
const chips = r.piece.filter((x) => x.chip);
ok(chips.every((x) => !/\d\.\d/.test(x.chip)), `화면 '예상' 칩에 소수 없음 (칩 ${chips.length}개)`);
ok(errs.length === 0, "앱 오류 " + (errs.length ? errs[0] : "없음"));
r.piece.forEach((x) => console.log(`   ${x.n}: ${x.raw.toFixed(2)} → ${x.v}${x.chip ? " · 칩 '" + x.chip.trim() + "'" : ""}`));
console.log(fail ? `실패 ${fail}개` : "모두 통과"); process.exit(fail ? 1 : 0);
