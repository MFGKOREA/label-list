// FOH 재고만 품목(롯데칠성·주류)의 발주일 예상 재고 (11/30 KM "대략적으로 발주일에 온핸드 좀 채워줘 · 너의 예상이면 회색, 우리가 재고 넣으면 검정", 12/1 "43주부터 · 계산을 통한 예상 온핸드 · 수불부 참고")
// 사용: node order-src/test/plainest.mjs <kv.json>   (kv.json은 매장 자료라 저장소에 넣지 마세요)
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
const html = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../order.html");
if (!process.argv[2]) { console.log("사용: node plainest.mjs <kv.json>"); process.exit(2); }
const D = JSON.parse(fs.readFileSync(process.argv[2], "utf8")).data;
let pass = 0, fail = 0;
const ok = (c, m) => { console.log((c ? "통과 " : "실패 ") + m); if (c) pass++; else fail++; };
const b = await chromium.launch({ executablePath: fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined });
const open = async (day, data) => { const p = await (await b.newContext({ timezoneId: "Asia/Seoul", viewport: { width: 390, height: 844 } })).newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.clock.setFixedTime(new Date(day + "T09:30:00+09:00"));
  const body = JSON.stringify({ ok: true, data }); await p.route("https://script.google.com/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: r.request().method() === "GET" ? body : '{"ok":true,"data":{}}' }));
  await p.goto("file://" + html); await p.waitForFunction(() => window.__orderCalc && window.__orderCalc.model().items.length, null, { timeout: 60000 });
  await p.evaluate(() => { const d = document.querySelector("#a2hsDlg"); if (d && d.open) d.close(); }); await p.click("#dock [data-dock=foh]"); await p.waitForTimeout(600); p.errs = errs; return p; };
// 예전 규칙(센 값·최소 추정) 시험은 수불현황 월말 재고(ledgerStock)를 뺀 사본으로 — 12/2부터 시트에 월말 재고가 들어옴
const Dold = Object.fromEntries(Object.entries(D).filter(([k]) => !/^ledgerStock\./.test(k)));
const P = await open("2026-11-30", Dold); // 월요일 = 롯데칠성·주류 발주일
const est = await P.evaluate(() => { const C = window.__orderCalc, M = C.model(); return M.items.filter((i) => /롯데칠성|주류/.test(i.vendor || "")).map((i) => ({ n: i.name, k: i.key, e: C.plainEst(i.key), A: i.rateA })); });
const withE = est.filter((x) => x.e && x.e.kind === "count"), minE = est.filter((x) => x.e && x.e.kind === "min");
ok(withE.length > 0 && withE.every((x) => Math.abs(x.e.v - Math.max(0, x.e.s0 + x.e.rc - x.e.use)) < 1e-9 && x.e.use > 0), `센 값이 있으면: 예상 = 마지막 센 값 + 그 뒤 입고 − 수불부 사용량 (${withE.length}개)`);
// 12/1 KM "43주부터 FOH On Hand 없는 발주일 · 계산을 통한 예상 온핸드로": 한 번도 안 센 와인·맥주도 입고·수불부 사용량으로 최소 추정(가장 적었던 때 = 0)
ok(minE.length > 0 && minE.every((x) => x.e.v >= 0 && /최소 추정/.test(x.e.why)), `한 번도 안 센 품목은 최소 추정: ${minE.length}개 — ${minE.slice(0, 3).map((x) => x.n.slice(0, 12) + " " + Math.round(x.e.v * 10) / 10).join(", ")}`);
const back = await P.evaluate(() => { const C = window.__orderCalc, M = C.model(), it = M.items.find((i) => i.name === "칠성사이다시럽"); return [C.plainEst(it.key, "2026-10-19"), C.plainEst(it.key, "2026-11-16")]; });
ok(back.every((e) => e && e.kind === "count" && /거슬러/.test(e.why)), `센 날(11/19) 전 발주일도 센 값에서 거슬러 계산: 10/19 ${back[0] && Math.round(back[0].v * 10) / 10} · 11/16 ${back[1] && Math.round(back[1].v * 10) / 10}`);
// 12/2 검증에서 찾음: 입고현황이 아직 없는 날(11/30 발주 → 12/1 입고)은 발주를 업체 입고일에 들어온 것으로 셈
const exp = await P.evaluate(() => { const C = window.__orderCalc, it = C.model().items.find((i) => /^Roberto/.test(i.name)); return it ? [C.plainEst(it.key, "2026-11-30"), C.plainEst(it.key, "2026-12-02")] : null; });
ok(!exp || (exp[1] && (/발주로 셈/.test(exp[1].why) || ((D["misRecv.2026-12-01"] || {}).rows || []).length) && exp[1].v - exp[0].v > 4), /* 12/1 입고 자료가 들어온 사본이면 실제 입고로 셈 */ `입고 자료 전 발주는 입고일에 셈: Roberto 11/30 ${exp && Math.round(exp[0].v * 10) / 10} → 12/2 ${exp && exp[1] && Math.round(exp[1].v * 10) / 10} (11/30 발주 6병)`);
// 발주 카드: BOH처럼 재고 칸 위 작은 "예상 N" · 재고 칸은 비어 있음(placeholder "–")
const chips = await P.evaluate((ns) => ns.map((n) => { const i = [...document.querySelectorAll("input[aria-label]")].find((x) => (x.getAttribute("aria-label") || "").startsWith(n + " 재고")); const st = i && i.closest(".stk"); return { n, chip: st && st.querySelector(".estchip") ? st.querySelector(".estchip").textContent : "", v: i ? i.value : null, ph: i ? i.placeholder : null }; }), withE.map((x) => x.n));
ok(chips.every((c, k) => c.chip === `예상 ${Math.round(withE[k].e.v * 10) / 10}BOX` && c.v === "" && c.ph === "–"), "발주 카드: 재고 칸 위 작은 예상 칩(BOH와 같은 모양) · 칸은 비어 있음 — " + chips.slice(0, 3).map((c) => `${c.n} ${c.chip}`).join(", "));
// 발주시트: 업체 발주일 On Hand 칸에 예상(회색 <i>), 센 날은 검정 <b>, 발주일이 아닌 날은 빈칸
await P.evaluate(() => window.__go("log")); await P.waitForTimeout(700);
const sheet = await P.evaluate((n) => { const out = []; document.querySelectorAll("#logTable .logwk").forEach((w) => { const ds = [...w.querySelectorAll("th.dh")].map((h) => h.textContent.trim()); const r = [...w.querySelectorAll("tr")].find((tr) => { const th = tr.querySelector("th.nm"); return th && th.getAttribute("title") === n; }); if (!r) return; [...r.querySelectorAll("td.s")].forEach((td, k) => out.push({ d: ds[k], b: td.querySelector("b") ? td.querySelector("b").textContent : "", i: td.querySelector("i") ? td.querySelector("i").textContent : "", col: td.querySelector("i") ? getComputedStyle(td.querySelector("i")).color : td.querySelector("b") ? getComputedStyle(td.querySelector("b")).color : "" })); }); return out; }, withE[0].n);
const isOD = (t) => /(월|수|금)$/.test(t), gray = sheet.filter((x) => x.i), black = sheet.filter((x) => x.b);
ok(gray.length > 0 && gray.every((x) => isOD(x.d)) && sheet.filter((x) => !isOD(x.d)).every((x) => !x.i), `발주시트 ${withE[0].n}: 발주일(월·수·금)에만 회색 예상 ${gray.map((x) => x.d + " " + x.i).join(", ")}`);
ok(black.length > 0 && black.every((x) => !x.i) && gray.length && black[0].col !== gray[0].col, `센 날은 검정: ${black.map((x) => x.d + " " + x.b).join(", ")} (색 ${black[0] && black[0].col} ↔ 예상 ${gray[0] && gray[0].col})`);
const t30 = sheet.find((x) => /^11\/30/.test(x.d));
ok(t30 && t30.i === String(Math.round(withE[0].e.v * 10) / 10), `발주시트 오늘(11/30) 값 = 발주 카드 예상 칩 값 (${t30 && t30.i})`);
// 넣으면 검정: 오늘 센 값이 있으면 칩·회색 없이 센 값
const first = withE[0], Dc = JSON.parse(JSON.stringify(D)); Dc["input.2026-11-30"] = { ...(Dc["input.2026-11-30"] || {}), [first.k]: { s: "4", o: "", t: "2026-11-30 09:00" } };
const P2 = await open("2026-11-30", Dc);
const after = await P2.evaluate((n) => { const i = [...document.querySelectorAll("input[aria-label]")].find((x) => (x.getAttribute("aria-label") || "").startsWith(n + " 재고")); const st = i.closest(".stk"); return { v: i.value, chip: st.querySelector(".estchip") ? st.querySelector(".estchip").textContent : "" }; }, first.n);
await P2.evaluate(() => window.__go("log")); await P2.waitForTimeout(700);
const cell30 = await P2.evaluate((n) => { const w = [...document.querySelectorAll("#logTable .logwk")].pop(), ds = [...w.querySelectorAll("th.dh")].map((h) => h.textContent.trim()), k = ds.findIndex((t) => /^11\/30/.test(t)), r = [...w.querySelectorAll("tr")].find((tr) => { const th = tr.querySelector("th.nm"); return th && th.getAttribute("title") === n; }); return r.querySelectorAll("td.s")[k].innerHTML; }, first.n);
ok(after.v === "4" && cell30 === "<b>4</b>", `재고를 넣으면 검정: 카드 재고 칸 ${after.v}(위 예상 칩은 BOH처럼 그대로 "${after.chip}") · 발주시트 ${cell30}`);
// 12/2 KM "수불현황도 참고 가능": 월말 재고(MIS 수불현황)가 있으면 기준점 — 11/30 값은 월말 재고와 하루 사용 안쪽, 센 값과 월말 재고 사이 날은 두 기준점을 날짜 비율로 이음
if (Object.keys(D).some((k) => /^ledgerStock\.2026-11$/.test(k))) {
  const P4 = await open("2026-12-02", D);
  const ms = await P4.evaluate(() => { const C = window.__orderCalc, db = C.db(), st = db["ledgerStock.2026-11"].rows; return C.model().items.filter((i) => /롯데칠성|주류/.test(i.vendor || "")).map((i) => { const r = st.find((x) => String(x.code) === String(i.code)), e = C.plainEst(i.key, "2026-11-30"); return { n: i.name, end: r ? +r.end : null, v: e && e.v, why: e && e.why, k: e && e.kind }; }).filter((x) => x.end != null); });
  ok(ms.length > 10 && ms.every((x) => x.v != null && /월말 재고/.test(x.why) && Math.abs(x.v - x.end) <= Math.max(0.6, x.end * 0.15)), `월말 재고가 기준점: ${ms.length}개 11/30 예상이 MIS 월말 재고와 하루 사용 안쪽 — ${ms.slice(5, 8).map((x) => `${x.n.slice(0, 10)} ${Math.round(x.v * 10) / 10}/${x.end}`).join(", ")}`);
  const mid = await P4.evaluate(() => { const C = window.__orderCalc, it = C.model().items.find((i) => i.name === "칠성사이다시럽"); return it && C.plainEst(it.key, "2026-11-16"); });
  ok(mid && /사이/.test(mid.why), `기준점 사이 날은 날짜 비율로 이음: 칠성사이다 11/16 ${mid && Math.round(mid.v * 10) / 10} — ${mid && mid.why.slice(0, 60)}`);
  P4.errs.length && ok(false, "P4 화면 오류 " + P4.errs.join(" / "));
}
const P3 = await open("2026-12-01", D); // 화요일 = 발주일 아님
ok((await P3.evaluate((ns) => ns.filter((n) => { const i = [...document.querySelectorAll("input[aria-label]")].find((x) => (x.getAttribute("aria-label") || "").startsWith(n + " 재고")); return i && i.closest(".stk").querySelector(".estchip"); }).length, withE.map((x) => x.n))) === 0, "발주일이 아닌 화요일에는 예상 칩 없음");
ok(![P, P2, P3].some((p) => p.errs.length), "화면 오류 없음 " + [P, P2, P3].flatMap((p) => p.errs).join(" / "));
console.log(`FOH 예상 재고 시험 통과 ${pass} · 실패 ${fail}`);
await b.close();
process.exit(fail ? 1 : 0);
