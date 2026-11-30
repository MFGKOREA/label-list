// 인벤토리 동시 입력 (11/30 KM "동시입력 가능?"): 휴대폰 두 대가 같은 날 인벤토리를 나눠 세도 서로 지우지 않는지, 상대가 넣은 값이 화면에 들어오는지
// 가짜 시트 = Apps Script merge_와 같은 규칙(칸별로 합치고, 같은 칸은 _at 시각이 나중인 쪽). 실제 시트에 안 씀
// 사용: node order-src/test/invsync.mjs <kv.json>
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const req = (m) => import(m).catch(() => import("/opt/node22/lib/node_modules/" + m + "/index.mjs"));
const { chromium } = await req("playwright");
const html = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../order.html");
if (!process.argv[2]) { console.log("사용: node invsync.mjs <kv.json>"); process.exit(2); }
const store = JSON.parse(fs.readFileSync(process.argv[2], "utf8")).data; let ver = 1;
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
function merge_(cur, patch) { const out = isObj(cur) ? { ...cur } : {}, atCur = isObj(out._at) ? { ...out._at } : {}, atNew = isObj(patch && patch._at) ? patch._at : null;
  Object.keys(patch || {}).forEach((k) => { if (k === "_at") return; const v = patch[k]; if (atNew && atNew[k] != null && atCur[k] != null && atNew[k] < atCur[k]) return; if (v === null) delete out[k]; else if (isObj(v) && isObj(out[k])) out[k] = merge_(out[k], v); else out[k] = v; if (atNew && atNew[k] != null) atCur[k] = atNew[k]; });
  if (Object.keys(atCur).length) out._at = atCur; else delete out._at; return out; }
let pass = 0, fail = 0; const ok = (c, m) => { console.log((c ? "통과 " : "실패 ") + m); if (c) pass++; else fail++; };
const b = await chromium.launch({ executablePath: fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined });
const DAY = "2026-11-30"; delete store["inv." + DAY];
const open = async () => { const ctx = await b.newContext({ timezoneId: "Asia/Seoul", viewport: { width: 390, height: 844 } }); await ctx.clock.install({ time: new Date(DAY + "T15:00:00+09:00") }); const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.errs = errs;
  await p.route("https://script.google.com/**", async (r) => { const q = r.request(); if (q.method() === "GET") { const u = new URL(q.url()); return r.fulfill({ status: 200, contentType: "application/json", body: u.searchParams.get("ver") ? JSON.stringify({ ok: true, ver: String(ver) }) : JSON.stringify({ ok: true, data: store, ver: String(ver) }) }); }
    const body = JSON.parse(q.postData() || "{}"); if (body.action === "merge") store[body.key] = merge_(store[body.key], body.patch); else if (body.action === "set") store[body.key] = body.value; ver++;
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, data: { [body.key]: store[body.key] } }) }); });
  await p.goto("file://" + html); await p.waitForFunction(() => window.__orderCalc && window.__orderCalc.model().items.length, null, { timeout: 60000 });
  await p.evaluate(() => { const d = document.querySelector("#a2hsDlg"); if (d && d.open) d.close(); window.__go("inv"); }); await p.waitForTimeout(400); return p; };
const A = await open(), B = await open();
const keys = await A.evaluate(() => [...document.querySelectorAll("#invBody input[data-part=raw]")].slice(0, 6).map((i) => i.dataset.id));
const put = async (p, k, v) => { await p.evaluate(([k, v]) => { const i = document.querySelector(`#invBody input[data-part=raw][data-id="${CSS.escape(k)}"]`); i.value = v; i.dispatchEvent(new Event("change", { bubbles: true })); }, [k, v]); };
// 같은 때 서로 다른 품목을 넣음 (A: 0·2·4번, B: 1·3·5번)
await Promise.all([put(A, keys[0], "3"), put(B, keys[1], "5")]); await Promise.all([put(A, keys[2], "1.5"), put(B, keys[3], "2+1")]); await Promise.all([put(A, keys[4], "7"), put(B, keys[5], "0")]);
await A.waitForTimeout(1500);
const raw = (store["inv." + DAY] || {}).raw || {};
ok(raw[keys[0]] === "3" && raw[keys[1]] === "5" && raw[keys[2]] === "1.5" && raw[keys[3]] === "2+1" && raw[keys[4]] === "7" && raw[keys[5]] === "0", `두 대가 같은 때 다른 품목 6개를 넣어도 시트에 다 남음: ${JSON.stringify(Object.fromEntries(keys.map((k) => [k.slice(0, 8), raw[k]])))}`);
// 상대가 넣은 값이 화면에 들어오는지 (10초마다 확인)
await A.clock.runFor(11000); await B.clock.runFor(11000); await A.waitForTimeout(800); await B.waitForTimeout(800);
const val = (p, k) => p.evaluate((k) => document.querySelector(`#invBody input[data-part=raw][data-id="${CSS.escape(k)}"]`).value, k);
const seenA = await val(A, keys[1]), seenB = await val(B, keys[0]);
ok(seenA === "5" && seenB === "3", `10초 안에 상대 휴대폰 값이 인벤토리 화면에 들어옴 (A가 본 B 값 ${seenA} · B가 본 A 값 ${seenB})`);
// 같은 품목을 둘이 고치면 나중에 넣은 값
await put(A, keys[0], "4"); await A.waitForTimeout(400); await B.clock.setSystemTime(new Date((await A.evaluate(() => Date.now())) + 2000)); /* 실제 휴대폰은 시계가 맞음 — 시험에선 B를 늦게 열어 시계가 뒤처져서 맞춤 */ await put(B, keys[0], "6"); await B.waitForTimeout(1200);
const sv = ((store["inv." + DAY] || {}).raw || {})[keys[0]], at = (((store["inv." + DAY] || {}).raw || {})._at || {})[keys[0]];
const nowA = await A.evaluate(() => Date.now()), nowB = await B.evaluate(() => Date.now());
ok(sv === "6", `같은 품목을 둘이 고치면 나중에 넣은 값(6) · 시트 ${sv} at ${at} · A ${nowA} B ${nowB}`);
// 입력 중인 칸은 다른 휴대폰 값이 와도 덮지 않음
await A.focus(`#invBody input[data-part=raw][data-id="${keys[2]}"]`); await A.keyboard.type("9"); await put(B, keys[3], "8"); await B.waitForTimeout(800); await A.clock.runFor(11000); await A.waitForTimeout(800);
const v2 = await val(A, keys[2]), act = await A.evaluate(() => document.activeElement && (document.activeElement.dataset.id || document.activeElement.tagName)), v3a = await val(A, keys[3]);
ok(v2.includes("9") && act === keys[2] && v3a === "2+1", `입력 중이면 다른 휴대폰 값이 와도 다시 그리지 않음(커서·치던 값 그대로: ${v2}, 커서 ${act})`);
await A.evaluate(() => document.activeElement.blur()); await A.waitForTimeout(300); await A.clock.runFor(11000); await A.waitForTimeout(800);
ok((await val(A, keys[3])) === "8", `입력이 끝나면 다음 확인 때 반영 (B가 넣은 8)`);
ok(!A.errs.length && !B.errs.length, "화면 오류 없음 " + A.errs.concat(B.errs).join(" / "));
console.log(`동시 입력 시험 통과 ${pass} · 실패 ${fail}`);
await b.close(); process.exit(fail ? 1 : 0);
