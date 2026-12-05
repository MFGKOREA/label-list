// 업체 휴무일(vendorCfg[업체].off): 12/5 구매팀 공지 "새싹농산 12/11(금) 발주없음 → 12/14(월) 입고없음, 12/10 발주는 12/14까지, 12/12(토)부터 정상".
// 시트에 쓰지 않음. 사용: node order-src/test/vendoroff.mjs
import fs from "fs";
import os from "os";
import path from "path";
import { openApp } from "./bt/asof.mjs";

const kv = path.join(os.tmpdir(), "vendoroff-kv.json");
const base = {
  "master.order": { at: "2026-12-01", cols: ["name", "code", "vendor", "unit"], rows: [
    { name: "상추", code: "100004", vendor: "새싹농산", unit: "EA" },
    { name: "양파", code: "100001", vendor: "온세물류", unit: "EA" },
  ] },
  vendorCfg: { "새싹농산": { off: ["2026-12-11"], note: "시험" } },
};
fs.writeFileSync(kv, JSON.stringify(base));
let pass = 0, fail = 0; const bad = [];
const ok = (n, c, d) => { if (c) pass++; else { fail++; bad.push(n + (d ? " · " + d : "")); } };
const want = {
  "2026-12-09": { o: "2026-12-09", deliv: "2026-12-11", next: "2026-12-12", can: true },
  "2026-12-10": { o: "2026-12-10", deliv: "2026-12-12", next: "2026-12-15", can: true },
  "2026-12-11": { o: "2026-12-12", deliv: "2026-12-15", next: "2026-12-16", can: false },
  "2026-12-12": { o: "2026-12-12", deliv: "2026-12-15", next: "2026-12-16", can: true },
};
for (const [day, w] of Object.entries(want)) {
  const { page, errs, close } = await openApp({ kvPath: kv, asOf: day, hour: 11 });
  const r = await page.evaluate(() => {
    const C = window.__orderCalc, M = C.model(), by = (n) => M.items.find((i) => i.name === n);
    const s = by("상추"), o = by("양파"), ws = C.orderWindowFor(s, C.TODAY), wo = C.orderWindowFor(o, C.TODAY);
    return { today: C.TODAY, s: { o: ws.orderDay, deliv: ws.deliv, next: ws.nextDeliv, can: ws.canOrder, isDay: C.isOrderDay(s, C.TODAY) },
      o: { deliv: wo.deliv, next: wo.nextDeliv, can: wo.canOrder, gen: !!wo.covered.length } };
  });
  ok(day + " 오늘", r.today === day, r.today);
  ok(day + " 새싹 발주일", r.s.o === w.o, r.s.o);
  ok(day + " 새싹 입고", r.s.deliv === w.deliv, r.s.deliv);
  ok(day + " 새싹 다음 입고(여기까지 버팀)", r.s.next === w.next, r.s.next);
  ok(day + " 새싹 오늘 발주 가능", r.s.can === w.can && r.s.isDay === w.can, JSON.stringify(r.s));
  ok(day + " 휴무 없는 업체는 그대로(일반 기간)", r.o.can === true && r.o.gen, JSON.stringify(r.o));
  ok(day + " 화면 오류 없음", !errs.length, errs.join(" | "));
  await close();
}
// 휴무가 지나면(9일 넘게 남았거나 지난 날) 예전과 같은 일반 기간
{
  const { page, close } = await openApp({ kvPath: kv, asOf: "2026-12-16", hour: 11 });
  const r = await page.evaluate(() => { const C = window.__orderCalc, it = C.model().items.find((i) => i.name === "상추"); return C.orderWindowFor(it, C.TODAY).covered.length; });
  ok("12/16 휴무 지나면 일반 기간", r > 0, r);
  await close();
}
console.log(`vendoroff ${pass}/${pass + fail}`);
if (fail) { console.log(bad.join("\n")); process.exit(1); }
