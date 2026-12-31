// 센 지 8~14일 된 품목의 예상 재고 이어 가기 (12/31 KM "메뉴판매로 초 업그레이드 · 진짜로"):
//  재고를 못 센 주 뒤에도 마지막 센 값 + 입고 − 판매량(메뉴 역산·계산)으로 예상 재고가 나오고 카드에 '· N일 전 셈'으로 흐리게 보이는지,
//  채점·학습(센 시각까지 보는 호출)은 예전 7일 그대로인지, 15일 넘게 안 센 품목은 예상을 안 내는지, 오늘 센 품목 옆에는 오래된 예상이 안 뜨는지.
// 사용: node order-src/test/estback.mjs <kv.json> [날짜 2026-12-23]   (kv.json 은 매장 자료라 저장소에 넣지 않음 · 시트에 쓰지 않음. 그날 앞 15일에 센 기록이 있는 사본)
import { openApp } from "./bt/asof.mjs";
const [kvPath, day = "2026-12-23"] = process.argv.slice(2);
if (!kvPath) { console.log("사용: node order-src/test/estback.mjs <kv.json> [날짜]"); process.exit(2); }
const add = (s, n) => { const x = new Date(s + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
/* 그날에서 from~to 일 전의 센 값을 지움(발주·입고 기록은 둠) = 그 기간에 재고를 못 센 상황 */
const blank = (from, to) => (d) => { for (let k = from; k <= to; k++) { const rec = d["input." + add(day, -k)]; if (rec && typeof rec === "object") Object.values(rec).forEach((v) => { if (v && typeof v === "object" && "s" in v) v.s = ""; }); } return d; };
const probe = async (mutate, able) => { /* able = 평소에 예상 재고가 나오는 품목 키(재고만 보는 품목·사용량을 못 내는 품목은 원래 예상이 없음) */
  const { page, close, errs } = await openApp({ kvPath, asOf: day, hour: 11, mutate });
  const r = await page.evaluate((able) => {
    const C = window.__orderCalc, M = C.model(), T = C.TODAY, db = C.db();
    const add = (s, n) => { const x = new Date(s + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
    const last = (it) => { for (let k = 1; k <= 30; k++) if (C.counted((db["input." + add(T, -k)] || {})[it.key])) return k; return null; };
    const o = { near: 0, nearOld: 0, mid: 0, midOk: 0, midUnk: 0, midBad: [], score: 0, far: 0, farEst: 0, keys: [] };
    M.items.forEach((it) => {
      if (it.ledgerOnly || it.hidden) return; const k = last(it); if (k == null) return;
      let e = null; try { e = C.estStock(it, T); } catch (err) { o.midBad.push(it.name + " 오류"); return; }
      if (e) o.keys.push(it.key);
      if (k <= 7) { if (e && !e.unk) { o.near++; if (e.old) o.nearOld++; } }
      else if (k <= 14) { if (able && !able.includes(it.key)) return; o.mid++; if (e && e.unk) o.midUnk++; else if (e && e.old && e.gap === k && e.from === add(T, -k) && isFinite(e.v)) o.midOk++; else o.midBad.push(it.name);
        if (C.estStock(it, T, null, false, null, 11)) o.score++; /* 채점·학습 쪽 호출(센 시각까지)은 7일까지만 */ }
      else { o.far++; if (e) o.farEst++; }
    });
    const chips = [...document.querySelectorAll("#orderList .estchip.old")].map((x) => x.textContent.trim());
    o.chips = chips.length; o.chipOk = chips.filter((t) => /^예상 [\d.]+\S* · \d+일 전 셈$/.test(t)).length; o.chipEx = chips[0] || "";
    o.note = ((document.querySelector(".estfill small") || {}).textContent || "").trim();
    const stk = [...document.querySelectorAll("#orderList .stk")].filter((s) => { const i = s.querySelector("input"); return i && i.value !== "" && !i.classList.contains("isest"); });
    o.cntCards = stk.length; o.cntOld = stk.filter((s) => s.querySelector(".estchip.old")).length;
    return o;
  }, able || null);
  await close(); return { ...r, errs };
};
let fail = 0; const ok = (c, m) => { console.log((c ? "통과 " : "실패 ") + m); if (!c) fail++; };
/* 0) 평소(센 값 그대로): 7일 안 값에는 오래됨 표시가 안 붙음 */
const d = await probe(null);
ok(d.near > 30 && d.nearOld === 0, `7일 안에 센 품목 ${d.near}개는 예전 그대로(오래됨 표시 ${d.nearOld}개)`);
ok(d.errs.length === 0, "앱 오류 " + (d.errs.length ? d.errs[0] : "없음"));
/* 1) 그날과 그 앞 7일을 못 센 상황: 8~14일 전 센 값에서 이어 감 */
const a = await probe(blank(0, 7), d.keys);
ok(a.mid >= 30, `마지막으로 센 날이 8~14일 전이고 평소 예상 재고가 나오는 품목 ${a.mid}개 (${day})`);
ok(a.midBad.length === 0 && a.midOk > 0, `그중 예상 재고가 나옴 ${a.midOk}개 · 입고 모름(확인) ${a.midUnk}개 — 모두 '오래됨' 표시와 센 날이 맞음${a.midBad.length ? " — " + a.midBad.slice(0, 3).join(" / ") : ""}`);
ok(a.score === 0, `채점·학습 쪽 호출은 7일까지만 봄 (8일 넘은 값을 쓴 품목 ${a.score}개)`);
ok(a.chips > 0 && a.chips === a.chipOk, `카드 칩 ${a.chips}개가 '예상 N단위 · N일 전 셈' 꼴 (예: ${a.chipEx})`);
ok(/센 지 8일 넘음/.test(a.note), `채우기 버튼 아래 안내: ${a.note}`);
ok(a.errs.length === 0, "앱 오류 " + (a.errs.length ? a.errs[0] : "없음"));
/* 2) 15일 넘게 못 센 상황: 예상을 안 냄 */
const b = await probe(blank(0, 14));
ok(b.far > 30 && b.farEst === 0, `15일 넘게 안 센 품목 ${b.far}개는 예상 재고 없음 (낸 품목 ${b.farEst}개)`);
ok(b.chips === 0, `'N일 전 셈' 칩 없음 (${b.chips}개)`);
ok(b.errs.length === 0, "앱 오류 " + (b.errs.length ? b.errs[0] : "없음"));
/* 3) 그날은 셌고 그 앞 7일만 못 센 상황: 센 값 옆에는 오래된 예상을 안 보임 */
const c = await probe(blank(1, 7));
ok(c.cntCards >= 30 && c.cntOld === 0, `오늘 센 카드 ${c.cntCards}장에 '8일 전 셈' 칩 없음 (${c.cntOld}장)`);
ok(c.errs.length === 0, "앱 오류 " + (c.errs.length ? c.errs[0] : "없음"));
console.log(fail ? `실패 ${fail}개` : "모두 통과"); process.exit(fail ? 1 : 0);
