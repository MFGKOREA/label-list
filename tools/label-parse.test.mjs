// 라벨 글자 → 날짜 읽기 규칙(parseLabel) 시험. index.html 에서 그 부분만 꺼내 돌린다. node tools/label-parse.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";

const L = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8").split("\n");
const a = L.findIndex((l) => l.startsWith("  const MONTHS = "));
const b = L.findIndex((l, i) => i > a && l.startsWith("  function parseLabel"));
const e = L.findIndex((l, i) => i > b && l === "  }");
assert.ok(a > 0 && b > a && e > b, "index.html 에서 parseLabel 을 찾지 못함");
const pre = L.filter((l) => l.startsWith("  const pad = ") || l.startsWith("  const toISO = ") || l.startsWith("  const today = "));
const parseLabel = new Function(pre.join("\n") + "\n" + L.slice(a, e + 1).join("\n") + "\nreturn parseLabel;")();

const now = new Date(2026, 10, 27); // 2026-11-27
const t = (name, text, want) => {
  const r = parseLabel(text, now);
  for (const [k, v] of Object.entries(want)) assert.equal(r[k], v, `${name}: ${k} = ${JSON.stringify(r[k])} (바람 ${JSON.stringify(v)})`);
};
t("소비기한 … 까지", "제품명 수란\n소비기한 2027.03.01 까지", { mode: "date", expiry: "2027-03-01", found: true });
t("제조일자·소비기한 한 줄씩", "제조일자: 2026.10.01\n소비기한: 2027.11.30", { expiry: "2027-11-30" });
t("표: 제조일자/소비기한 두 줄 + 날짜 두 줄", "제조일자\n소비기한\n2026.10.01\n2027.11.30\n", { expiry: "2027-11-30" });
t("표: 순서 반대", "소비기한\n제조일자\n2027.11.30\n2026.10.01\n", { expiry: "2027-11-30" });
t("포장일로부터 36개월 + 날짜만", "소비기한 포장일로부터 36개월까지\n포장일자 하단 별도표기\n401127\n2026/05/08", { mode: "period", mfg: "2026-05-08", num: 36, unit: "m" });
t("제조연월일 다음 줄 날짜", "•제조연월일:\n2026.09.07 13:12 B", { mode: "period", mfg: "2026-09-07" });
t("월 앞 잡음 글자", "제조일자 소비기한\n2026년 C6월 26일\n제조일로부터 12개월까지", { mode: "period", mfg: "2026-06-26", num: 12 });
t("제조일로부터 12개월 + 제조일", "제조일자 2026.06.26\n제조일로부터 12개월", { mode: "period", mfg: "2026-06-26", num: 12, unit: "m" });
t("일/월 애매 + 같은 날짜가 년월일로도", "EXP: 07.04.2029\nEXP: 2029.04.07 JPN", { expiry: "2029-04-07" });
t("1년 지난 날짜만 → 안 채우고 고르게", "치폴레소스\n2025. 12. 17 L", { expiry: "", stale: true });
t("며칠 지난 날짜는 채움", "리코타\n2026.11.19B", { expiry: "2026-11-19" });
t("앞날 날짜만 → 채움", "소스\n2027.02.05(A)", { expiry: "2027-02-05" });
t("날짜가 다른 면에 (전면)", "떡갈비\n소비기한\n전면 별도 표시일까지", { found: false, elsewhere: "전면" });
t("날짜가 다른 면에 (어딘지 없음)", "아몬드\n소비기한 별도표기일까지", { found: false, elsewhere: "다른 면" });
t("글자 없음", "", { found: false });
t("날짜 없는 글", "원재료명 밀가루 설탕\n내용량 500g", { found: false });
console.log("label-parse: 16개 통과");
