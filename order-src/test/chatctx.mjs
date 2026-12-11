// 쿠리에게 보내는 앱 자료(chatCtx) 시험 (12/12 KM "쿠리가 못하는 부분이 너무 많음"): 오늘 재고를 아직 안 셌을 때도 품목 줄이 가는지.
//  예전엔 안 센 품목은 사전발주 화면일 때만 예상 재고를 써서, 자정 뒤~세기 전에는 "[오늘 발주 칸] 아직 넣은 품목 없음" 한 줄만 갔음.
// 사용: node order-src/test/chatctx.mjs <kv.json>   (kv.json = 시트 사본, 저장소에 넣지 않음 · 시트에 쓰지 않음)
import fs from "fs";
import { openApp } from "./bt/asof.mjs";
const kv = process.argv[2]; if (!kv) { console.log("사용: node order-src/test/chatctx.mjs <kv.json>"); process.exit(1); }
const raw = JSON.parse(fs.readFileSync(kv, "utf8")), days = Object.keys(raw.data || raw).filter((k) => /^input\.\d{4}-\d\d-\d\d$/.test(k)).map((k) => k.slice(6)).sort(), last = days[days.length - 1];
let fail = 0; const ok = (c, m, x) => { console.log((c ? "✓ " : "✗ ") + m + (c || x === undefined ? "" : " :: " + x)); if (!c) fail++; };
const next = (d, n) => { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const grab = async (asOf, hour, today) => { const { page, close, errs } = await openApp({ kvPath: kv, asOf, hour, today }); const c = await page.evaluate(() => window.__orderCalc.chatCtx()); await close(); return { c, errs }; };
// 1) 마지막으로 센 다음 날 새벽 0:40 — 오늘 입력이 하나도 없음
{ const d = next(last, 1), { c, errs } = await grab(d, 0.67, "none"), rows = c.split("\n").filter((l) => / \| 재고 /.test(l));
  ok(errs.length === 0 && !/다 못 모음/.test(c), "안 센 날 새벽: 오류 없이 모음", errs[0]);
  ok(rows.length >= 50 && rows.filter((l) => /재고 [\d.]+ 예상/.test(l)).length >= 50, "안 센 날 새벽: 품목 줄이 감(예상 재고 " + rows.length + "줄)", c.slice(0, 300));
  ok(/줄 읽는 법:/.test(c) && rows.some((l) => /\| 하루 [일월화수목금토] [\d.]+ · /.test(l) && /\| 아침 [일월화수목금토] [\d.]+ · /.test(l)), "머리줄 + 요일 붙은 하루 사용·아침 재고");
  ok(/까지 모자랄 품목/.test(c), "모자랄 품목 목록(앱 계산)이 있음");
  ok(rows.some((l) => /^.+\(.+\) (드라이|워크인|프리저|소모품) \| /.test(l)), "보관 위치가 붙음");
  ok(c.length < 60000 && /<[^>]+>\n/.test(c), "60,000자 안 · 업체 묶음 (" + c.length + "자)"); }
// 2) 센 날 오후 3시 — 센 품목은 '셈', 안 센 품목은 '예상'
{ const { c, errs } = await grab(last, 15, "counted"), rows = c.split("\n").filter((l) => / \| 재고 /.test(l));
  ok(errs.length === 0 && rows.some((l) => /재고 [\d.]+ 셈/.test(l)), "센 날: 센 품목은 '셈'으로", errs[0]);
  ok(rows.every((l) => !/undefined|NaN/.test(l)), "줄에 undefined·NaN 없음", rows.find((l) => /undefined|NaN/.test(l))); }
console.log(fail ? `실패 ${fail}` : "모두 통과"); process.exit(fail ? 1 : 0);
