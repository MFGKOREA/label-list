// 오늘 들어오는 입고 표시 (11/30 KM "오늘 입고 누락되고 있는 거 같아 · 너가 안 들어온다 했는데 내가 시켰던 것들")
//  10시 전 해동 품목은 예상 재고가 '입고 전'이라 오늘 입고를 따로 "오늘 입고예정"으로, 그 밖에는 예상에 들어간 것을 "오늘 입고 N 포함"으로
// 사용: node order-src/test/inctoday.mjs <kv.json>   (11/30 시트 사본: 11/27 발주가 11/30 입고)
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
const html = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../order.html");
if (!process.argv[2]) { console.log("사용: node inctoday.mjs <kv.json>"); process.exit(2); }
const D = JSON.parse(fs.readFileSync(process.argv[2], "utf8")).data;
let pass = 0, fail = 0;
const ok = (c, m) => { console.log((c ? "통과 " : "실패 ") + m); if (c) pass++; else fail++; };
const b = await chromium.launch({ executablePath: fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined });
// 오늘 = 11/27 발주의 MIS 입고일(deliv)이 있는 날 중 가장 늦은 날. 그날 입고가 있는 품목을 해동/아님으로 하나씩
const rows = Object.keys(D).filter((k) => /^misOrder\./.test(k)).flatMap((k) => (D[k].rows || []).map((r) => ({ ...r, od: k.slice(9) }))).filter((r) => r.deliv && r.deliv > r.od);
/* 12/3: 가장 늦은 입고일이 아직 오지 않은 날(12/7, 소모품 한 줄)이면 볼 품목이 없다 → 재고를 센 마지막 날까지에서, 줄이 가장 많은 최근 입고일 */
const lastIn = Object.keys(D).filter((k) => /^input\.\d{4}-\d\d-\d\d$/.test(k)).map((k) => k.slice(6)).sort().pop() || "9999";
const cnt = {}; rows.forEach((r) => { if (r.deliv <= lastIn) cnt[r.deliv] = (cnt[r.deliv] || 0) + 1; });
const day = Object.keys(cnt).sort().reverse().find((d) => cnt[d] >= 10) || rows.map((r) => r.deliv).sort().pop();
const open = async (hh, data) => { const p = await (await b.newContext({ timezoneId: "Asia/Seoul", viewport: { width: 390, height: 844 } })).newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.clock.setFixedTime(new Date(`${day}T${hh}:00+09:00`)); const body = JSON.stringify({ ok: true, data });
  await p.route("https://script.google.com/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: r.request().method() === "GET" ? body : '{"ok":true,"data":{}}' }));
  await p.goto("file://" + html); await p.waitForFunction(() => window.__orderCalc && window.__orderCalc.model().items.length, null, { timeout: 60000 }); p.errs = errs; return p; };
const data = JSON.parse(JSON.stringify(D)); delete data["input." + day]; delete data["misRecv." + day]; if (Array.isArray(data.onhand)) data.onhand = data.onhand.filter((l) => !(l && typeof l.t === "string" && l.t.startsWith(day))); /* 12/3: 그날 센 기록(onhand)도 지워야 "아직 안 셈" */ // 오늘 아직 안 셈 · 입고 기록도 아직
const P = await open("09:30", data);
const picks = await P.evaluate(([day, rows]) => { const C = window.__orderCalc, M = C.model(), out = { thaw: null, plain: null };
  rows.filter((r) => r.deliv === day).forEach((r) => { const it = M.items.find((i) => (i.codes || []).includes(String(r.code))); if (!it || it.hidden || it.ledgerOnly || it.foh) return;
    if (it.thaw > 0 && !out.thaw) out.thaw = { n: it.name }; if (!(it.thaw > 0) && !out.plain) out.plain = { n: it.name }; });
  return out; }, [day, rows]);
const noteOf = async (p, n) => p.evaluate((n) => { const c = [...document.querySelectorAll(".c-name")].find((x) => x.dataset.full === n); if (!c) return null; const card = c.closest(".cell"); return [...card.querySelectorAll(".incnote")].map((x) => x.textContent).join(" | "); }, n);
const showAll = async (p) => { await p.evaluate(() => { const d = document.querySelector("#a2hsDlg"); if (d && d.open) d.close(); }); };
await showAll(P);
const r1 = (x) => String(Math.round(x * 10) / 10);
for (const [k, it] of Object.entries(picks)) { if (!it) { ok(false, `${day}에 입고가 있는 ${k} 품목이 없음`); continue; }
  await P.fill("#q", it.n.slice(0, 6)); await P.waitForTimeout(400); const n = await noteOf(P, it.n);
  ok(n != null && (k === "thaw" ? /오늘 입고예정 [\d.]+/.test(n) : /오늘 입고 [\d.]+\S* 포함/.test(n)), `${day} 09:30 ${k === "thaw" ? "해동 품목(예상 재고 = 입고 전)" : "해동 아닌 품목(예상에 포함)"} ${it.n}: "${n}"`); }
const P2 = await open("11:00", data); await showAll(P2);
if (picks.thaw) { await P2.fill("#q", picks.thaw.n.slice(0, 6)); await P2.waitForTimeout(400); const n = await noteOf(P2, picks.thaw.n); ok(/오늘 입고 \S+ 포함/.test(n || ""), `10시 뒤에는 해동 품목도 예상에 포함: "${n}"`); }
ok(![P, P2].some((p) => p.errs.length), "화면 오류 없음 " + [P, P2].flatMap((p) => p.errs).join(" / "));
console.log(`오늘 입고 표시 시험 통과 ${pass} · 실패 ${fail}`);
await b.close();
process.exit(fail ? 1 : 0);
