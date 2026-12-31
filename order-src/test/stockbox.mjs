// 재고칸 박스 표시(it.sBox, 12/31 KM "파스타 재고 BOX 빨간글씨로"). 사용: node order-src/test/stockbox.mjs <kv.json> [스크린샷.png]
import { openApp } from "./bt/asof.mjs";
const K = "스파게티니(파스타노바1.55)_20pk단위발주", asOf = "2026-12-30";
const { page: p, close, errs } = await openApp({ kvPath: process.argv[2], html: new URL("../../order.html", import.meta.url).pathname, asOf, hour: 10, today: "none" });
let bad = 0; const ok = (n, c, x) => { console.log(c ? "ok  " : "FAIL", n, x ?? ""); if (!c) bad++; };
p.on("dialog", (d) => d.accept());
const cell = p.locator(`#orderList .cell[data-key="${K}"]`), si = () => cell.locator("input").nth(0), oi = () => cell.locator("input").nth(1);
if (await p.locator("#q").count()) { await p.evaluate(() => { const q = document.getElementById("q"); q.value = "스파게티니"; q.dispatchEvent(new Event("input", { bubbles: true })); }); }
await cell.waitFor({ timeout: 15000 });
let last = null; /* 앱이 시트로 보내는 값(POST)에서 이 품목 칸을 봄 */
const dig = (o) => { if (!o || typeof o !== "object") return; for (const [k, v] of Object.entries(o)) { if (k === K && v && typeof v === "object" && ("s" in v || "o" in v)) last = { ...(last || {}), ...v }; else dig(v); } };
p.on("request", (q) => { if (q.method() === "POST") try { dig(JSON.parse(q.postData())); } catch (e) {} });
const saved = async () => { await p.waitForTimeout(2500); return { rec: last }; };
const lab = cell.locator(".fld > span").first();
ok("이름표", (await lab.textContent()).includes("BOX"), await lab.textContent());
ok("빨간 글씨", await lab.evaluate((e) => { const x = document.createElement("i"); x.style.color = "var(--rose-ink)"; e.append(x); const r = getComputedStyle(x).color === getComputedStyle(e).color; x.remove(); return r; }));
const put = async (el, v) => { await el.fill(v); await el.blur(); await p.waitForTimeout(400); };
await put(si(), "4"); let r = await saved(); ok("4박스 → 144팩 저장", r.rec && r.rec.s === "144", JSON.stringify(r)); ok("다시 그려도 4", (await si().inputValue()) === "4");
await put(si(), "2.3"); r = await saved(); ok("2.3박스 → 82.8팩", r.rec.s === "82.8", r.rec.s);
await put(oi(), "36"); r = await saved(); ok("발주만 넣으면 재고 그대로 · 발주는 팩", r.rec.s === "82.8" && r.rec.o === "36", JSON.stringify(r.rec));
await put(si(), "144"); r = await saved(); ok("팩으로 144 적어도 144팩", r.rec.s === "144", r.rec.s);
if (process.argv[3]) await cell.screenshot({ path: process.argv[3] });
await put(si(), ""); r = await saved(); ok("지우면 빈칸", !r.rec || r.rec.s === "", JSON.stringify(r.rec));
ok("화면 오류 없음", errs.length === 0, errs.join("|")); await close(); process.exit(bad ? 1 : 0);
