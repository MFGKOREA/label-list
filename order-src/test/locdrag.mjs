// 발주 품목 순서 바꾸기: 끄는 손이 화면 위·아래 끝에 가면 저절로 스크롤 (11/30 KM "발주품목 순서 바꿀 때 스크롤 끌어서 올라가게 가능하게")
// 사용: node order-src/test/locdrag.mjs   (가짜 품목 60개로, 시트에 안 씀)
import fs from "fs";
import os from "os";
import path from "path";
import { openApp } from "./bt/asof.mjs";
let pass = 0, fail = 0;
const ok = (c, m) => { console.log((c ? "통과 " : "실패 ") + m); if (c) pass++; else fail++; };
const rows = Array.from({ length: 60 }, (_, i) => ({ name: `품목${String(i + 1).padStart(2, "0")}`, code: String(100100 + i), vendor: "온세물류", unit: "EA" }));
const kv = path.join(os.tmpdir(), "locdrag-kv.json");
fs.writeFileSync(kv, JSON.stringify({ "master.order": { at: "2026-11-23", cols: ["name", "code", "vendor", "unit"], rows }, itemCfg: Object.fromEntries(rows.map((r, i) => [r.name, { loc: "dry", ro: i }])) }));
const { page, errs, close } = await openApp({ kvPath: kv, html: path.resolve("order.html") });
await page.setViewportSize({ width: 390, height: 844 });
await page.evaluate(() => { const d = document.querySelector("#a2hsDlg"); if (d && d.open) d.close(); window.__go("loc"); });
await page.waitForSelector("#locList .lrow"); await page.evaluate(() => document.querySelector('#locTabs button[data-t="dry"]') && document.querySelector('#locTabs button[data-t="dry"]').click()); await page.waitForTimeout(300);
const names = () => page.evaluate(() => [...document.querySelectorAll("#locList .lrow .lnm")].map((n) => n.childNodes[0].textContent.trim()));
const n0 = await names();
ok(n0.length >= 60, `목록 ${n0.length}개`);
// 맨 아래 품목을 화면 맨 위 끝으로 끌고 잠깐 머무름 → 저절로 위로 스크롤 → 놓으면 맨 위 근처로
const last = n0[n0.length - 1];
const grip = page.locator("#locList .lrow", { hasText: last }).locator(".grip");
await grip.scrollIntoViewIfNeeded(); await page.waitForTimeout(200);
const sy1 = await page.evaluate(() => window.scrollY), gb = await grip.boundingBox();
await page.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2); await page.mouse.down();
await page.mouse.move(gb.x + gb.width / 2, 300, { steps: 8 }); await page.mouse.move(gb.x + gb.width / 2, 12, { steps: 8 });
await page.waitForTimeout(2500); // 위 끝에 머무는 동안 저절로 스크롤
const sy2 = await page.evaluate(() => window.scrollY);
await page.mouse.move(gb.x + gb.width / 2, 14); await page.waitForTimeout(100); await page.mouse.up(); await page.waitForTimeout(400);
const n1 = await names(), at = n1.indexOf(last);
ok(sy1 > 1000 && sy2 < sy1 - 800, `위 끝에 대고 있으면 저절로 위로 스크롤 (scrollY ${Math.round(sy1)} → ${Math.round(sy2)})`);
ok(at >= 0 && at < 10, `맨 아래 '${last}'를 끌어 올려 놓으면 위쪽 ${at + 1}번째로 (예전엔 화면 안에서만 옮길 수 있었음)`);
const ro = await page.evaluate((n) => ((window.__orderCalc.db().itemCfg || {})[n] || {}).ro, last);
ok(ro === at, `바뀐 순서가 저장됨 (ro ${ro})`);
// 아래 끝(하단 메뉴 위)에서도: 맨 위 품목을 아래로
await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(200);
const first = (await names())[0], g2 = page.locator("#locList .lrow", { hasText: first }).locator(".grip"); await g2.scrollIntoViewIfNeeded();
const gb2 = await g2.boundingBox(), dockTop = await page.evaluate(() => document.querySelector("#dock").getBoundingClientRect().top), sy3 = await page.evaluate(() => window.scrollY);
await page.mouse.move(gb2.x + gb2.width / 2, gb2.y + gb2.height / 2); await page.mouse.down(); await page.mouse.move(gb2.x + gb2.width / 2, dockTop - 10, { steps: 10 });
await page.waitForTimeout(1500); const sy4 = await page.evaluate(() => window.scrollY); await page.mouse.up(); await page.waitForTimeout(300);
ok(sy4 > sy3 + 500, `하단 메뉴 바로 위에 대고 있으면 아래로 스크롤 (scrollY ${Math.round(sy3)} → ${Math.round(sy4)})`);
// 가운데에서는 스크롤 안 함
await page.evaluate(() => window.scrollTo(0, 600)); await page.waitForTimeout(200);
const g3 = page.locator("#locList .lrow .grip").nth(15); await g3.scrollIntoViewIfNeeded(); const gb3 = await g3.boundingBox(), sy5 = await page.evaluate(() => window.scrollY);
await page.mouse.move(gb3.x + 20, gb3.y + 20); await page.mouse.down(); await page.mouse.move(gb3.x + 20, 420, { steps: 5 }); await page.waitForTimeout(800); const sy6 = await page.evaluate(() => window.scrollY); await page.mouse.up();
ok(Math.abs(sy6 - sy5) < 2, `화면 가운데에서 끌면 스크롤 안 함 (${Math.round(sy5)} → ${Math.round(sy6)})`);
ok(!errs.length, "화면 오류 없음 " + errs.join(" / "));
console.log(`순서 끌기 시험 통과 ${pass} · 실패 ${fail}`);
await close();
process.exit(fail ? 1 : 0);
