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
// 3) 12/12 KM "쿠리가 발주앱 모든것을 학습하게": 발주 화면 밖 자료(프랩·FOH·인벤토리·야채·리포트…)와 질문에 나온 품목·레시피 자세히
//  값은 사본에서 읽어 견줌(시험 글에 매장 숫자·품목 이름을 적지 않음)
{ const { page, close, errs } = await openApp({ kvPath: kv, asOf: last, hour: 11, today: "counted" });
  const ask = (q) => page.evaluate((q) => window.__orderCalc.chatCtx(q), q), toc = (c) => (c.split("\n").find((l) => l.startsWith("[발주 화면 밖 자료")) || "");
  const names = ((((raw.data || raw)["master.order"] || {}).rows) || []).map((r) => String(r.name || "")).filter((n) => n.length >= 3).slice(0, 40);
  const plain = await ask("고마워"), t0 = toc(plain);
  ok(errs.length === 0 && t0.length > 40, "발주 화면 밖 자료 목차가 감", errs[0] || plain.slice(-300));
  ["Forecast", "프랩 탭", "FOH", "인벤토리", "야채 입고일", "GW 상황판", "알림", "발주 정확도", "학습", "발주 두뇌", "BOM", "월별 자료", "지금 앱 상태"].forEach((w) => ok(t0.includes(w), "목차에 " + w, t0.slice(0, 400)));
  ok(/프랩 탭\(요약\)/.test(t0) && /야채 입고일\(요약\)/.test(t0) && /\(요약\) = 줄을 줄여 보낸 칸/.test(plain), "관계없는 질문: 긴 칸은 (요약)으로 줄임");
  ok(!/\[질문에 나온 품목 자세히/.test(plain) && !/\[질문에 나온 레시피/.test(plain), "품목·레시피 이름이 없는 질문: 자세히 칸 없음");
  const prep = await ask("오늘 프랩 뭐부터 만들어야 돼?"), veg = await ask("야채 사용기한 지난 거 있어?"), all = await ask("오늘 전체 상황 요약해줘");
  ok(/프랩 탭(?!\(요약\))/.test(toc(prep)) && prep.length > plain.length, "프랩을 물으면 프랩 줄을 다 보냄 (+" + (prep.length - plain.length) + "자)");
  ok(/야채 입고일(?!\(요약\))/.test(toc(veg)), "야채를 물으면 야채 입고일 줄을 다 보냄");
  ok(!/\(요약\)/.test(toc(all).replace(/^[^\]]*\]/, "")), "전체를 물으면 줄이지 않음", toc(all));
  ok([plain, prep, veg, all].every((c) => c.length <= 60000 && !/undefined|NaN|\[object /.test(c.slice(c.indexOf("[발주 화면 밖 자료")))), "60,000자 안 · undefined·NaN 없음", [plain, prep, veg, all].map((c) => c.length).join("/"));
  let q = "", f = { items: [] };
  for (const n of names) { const t = n + " 왜 이만큼 추천해?", r = await page.evaluate((t) => window.__orderCalc.chatFind(t), t); if (r.items.length >= 1 && r.items.length <= 3) { q = t; f = r; break; } }
  ok(!!q, "질문에서 품목을 찾음 (" + f.items.length + "개)");
  if (q) { const c = await ask(q); ok(/\[질문에 나온 품목 자세히/.test(c) && /\n- 계산: /.test(c), "품목 이름을 넣어 물으면 계산 근거 줄이 감", c.slice(c.indexOf("[질문에 나온"), c.indexOf("[질문에 나온") + 200)); }
  const f0 = await page.evaluate(() => window.__orderCalc.chatFind("다시 한번 알려줘 그리고 지금 뭐가 제일 급해?"));
  ok(f0.items.length === 0 && f0.recs.length === 0, "흔한 말(다시·지금·제일)은 품목·레시피로 안 잡음", JSON.stringify(f0));
  await close(); }
console.log(fail ? `실패 ${fail}` : "모두 통과"); process.exit(fail ? 1 : 0);
