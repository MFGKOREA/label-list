// 12/31 쿠리 급한 고침 회귀 시험: 마감(21:10) 뒤에는 마감 값으로 답함 · 입고 목록 안 자름 · '다 보여줘' 모양 · 긴 범위는 최근 쪽 · 계산기 천 단위 쉼표
// 사용: node order-src/test/gas/kurifresh.mjs [Code.gs]   (지어낸 자료 · 가짜 구글 환경 · 가짜 Claude API — 실제 서버는 안 부름)
import { load } from "./sim.mjs";
const code = process.argv[2] || new URL("../../../apps-script/order/Code.gs", import.meta.url).pathname;
let fails = 0; const ok = (c, m, x) => { console.log((c ? "✓ " : "✗ ") + m + (c || x === undefined ? "" : "\n    " + String(x).slice(0, 500))); if (!c) { fails++; process.exitCode = 1; } };
console.error = () => {}; /* 가짜 HR·PL 자료가 없어 나는 기록은 숨김 */

// 고정 시계(한국 시각) + 서울 시각으로 찍는 formatDate
const ms = (d, hm) => Date.parse(d + "T" + hm + ":00+09:00");
function boot(now) {
  const g = load(code), R = Date; let t = now;
  class D extends R { constructor(...a) { if (a.length) super(...a); else super(t); } static now() { return t; } }
  g.ctx.Date = D;
  g.ctx.Utilities.formatDate = (d, tz, f) => { const x = new R(d.getTime() + 9 * 36e5); if (isNaN(x)) throw new Error("Invalid Date"); const p = (n) => String(n).padStart(2, "0");
    return f.replace(/yyyy/g, x.getUTCFullYear()).replace(/MM/g, p(x.getUTCMonth() + 1)).replace(/dd/g, p(x.getUTCDate())).replace(/HH/g, p(x.getUTCHours())).replace(/mm/g, p(x.getUTCMinutes())).replace(/ss/g, p(x.getUTCSeconds())).replace(/\bM\b/g, x.getUTCMonth() + 1).replace(/\bd\b/g, x.getUTCDate()).replace(/\bH\b/g, x.getUTCHours()); };
  g.props.CLAUDE_KEY = "sk-test"; g.props.CHAT_MAX = "100000";
  const put = (k, v) => g.ctx.write_(k, v), line = (re) => (g.ctx.storeBrief_().split("\n").find((l) => re.test(l)) || "(없음)");
  return { g, put, line, at: (n) => { t = n; } };
}
const T = "2027-03-10", Y = "2027-03-09", dAdd = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
// 저녁 자료: 20:00 중간값 + (closed면) 21:10 마감 값
function evening(b, o = {}) {
  const at20 = ms(T, "20:00"), at21 = ms(T, "21:10");
  b.put("forecast", { [T]: { fc: "5000000", act: o.closed ? "7770000" : "" }, [Y]: { fc: "4000000", act: "4440000" } });
  b.put("nowSales", { at: at20, day: T, gross: 6010000 });
  b.put("menuNow", { at: at20 + 6e4, day: T, partial: 1, rows: [{ m: "가나 스테이크", s: "가나", q: 7 }, { m: "다라 수프", q: 20 }, { m: "마바 에이드", q: 9 }] });
  b.put("setNow", { at: at20 + 12e4, day: T, partial: 1, cust: 111, tot: 1, rows: [] });
  if (o.closed) {
    b.put("closeDay", { day: T, at: at21, gross: 7770000, ok: 0 });
    b.put("menuDay." + T, { at: at21 + 6e4, rows: [{ m: "가나 스테이크", s: "가나", q: 8 }, { m: "가나 스테이크", s: "가나(세트)", q: 5 }, { m: "다라 수프", q: 31 }, { m: "마바 에이드", q: 12 }, { m: "사아 세트 with Filet", q: 2 }] });
    b.put("setDay." + T, { at: at21 + 12e4, cust: 222, tot: 1, rows: [] });
  }
}

// 1) 마감 뒤
{
  const b = boot(ms(T, "21:30")); evening(b, { closed: 1 });
  ok(/^오늘 2027-03-10\(수\) · 지금 21:30$/.test(b.line(/^오늘 2027/)), "첫 줄에 지금 시각", b.line(/^오늘 2027/));
  ok(/마감 Gross 777만 \(3\/10 21:10 마감 수집 · 확정은 다음 날 아침\)/.test(b.line(/^\[오늘\]/)) && !/601만/.test(b.line(/^\[오늘\]/)), "마감 뒤 오늘 Gross = 마감 값", b.line(/^\[오늘\]/));
  ok(/3\/10 21:11 마감 수집\] 다라 수프 31, 가나 스테이크 13, 마바 에이드 12, 사아 세트 with Filet 2 /.test(b.line(/^\[오늘 메뉴/)), "마감 뒤 오늘 메뉴 = 마감 값 · 같은 이름은 합침", b.line(/^\[오늘 메뉴/));
  ok(/오늘 마감 수집 222명/.test(b.line(/^\[객수\]/)), "마감 뒤 객수 = 마감 값", b.line(/^\[객수\]/));
  const r = b.g.ctx.menuLookup_({ from: T });
  ok(/오늘은 21:11 마감 수집 기준/.test(r) && /가나 스테이크(\(가나\))? 13/.test(r) && /합계 4개 메뉴 · 58개/.test(r), "menu_lookup(오늘) = 마감 값, 받은 시각 표시", r);
  ok(/사아 세트 with Filet 2/.test(b.g.ctx.menuLookup_({ from: T, find: "filet" })), "20시 뒤에 팔린 메뉴도 찾음(미트카운트가 하나 모자라던 원인)");
}
// 2) 마감 앞(중간값만)
{
  const b = boot(ms(T, "20:30")); evening(b);
  ok(/지금까지 Gross 601만 \(3\/10 20:00 기준 · 영업 중 중간값\)/.test(b.line(/^\[오늘\]/)), "마감 앞에는 중간값이라고 적음", b.line(/^\[오늘\]/));
  ok(/3\/10 20:01 중간값\]/.test(b.line(/^\[오늘 메뉴/)) && /오늘 지금까지 111명/.test(b.line(/^\[객수\]/)), "메뉴·객수도 중간값");
  ok(/오늘은 20:01 수집까지\(영업 중 중간값\)/.test(b.g.ctx.menuLookup_({ from: T })), "menu_lookup(오늘)도 중간값 표시");
}
// 3) 칸이 이상해도 요약이 안 비고, 이름표가 거짓말하지 않음
{
  const b = boot(ms(T, "21:30")); evening(b, { closed: 1 });
  const md = JSON.parse(JSON.stringify(b.g.ctx.readKeys_(["menuDay." + T])["menuDay." + T]));
  b.put("menuDay." + T, { ...md, at: String(md.at) });
  ok(/21:11 마감 수집\] 다라 수프 31/.test(b.line(/^\[오늘 메뉴/)), "받은 시각이 글자여도 읽음(예전엔 요약 전체가 비었음)", b.line(/^\[오늘 메뉴/));
  b.put("menuDay." + T, { ...md, at: "2027-03-10T21:11:00+09:00" });
  ok(/21:11 마감 수집\] 다라 수프 31/.test(b.line(/^\[오늘 메뉴/)), "ISO 글자 시각도 읽음");
  b.put("menuDay." + T, { ...md, at: "모름" });
  ok(/20:01 중간값\]/.test(b.line(/^\[오늘 메뉴/)), "시각을 모르면 시각을 아는 중간값", b.line(/^\[오늘 메뉴/));
  b.put("setDay." + T, { at: ms(T, "21:12"), cust: 0, rows: [] });
  ok(/오늘 지금까지 111명/.test(b.line(/^\[객수\]/)), "마감 객수가 0이면 중간값(0명이라고 하지 않음)", b.line(/^\[객수\]/));
  b.put("closeDay", { day: Y, at: ms(Y, "21:10"), gross: 1, ok: 1 });
  ok(/ · Gross 777만 \(Forecast 실제 칸\)/.test(b.line(/^\[오늘\]/)), "마감 수집이 아니라 Forecast 칸에서 온 값이면 그렇게 적음", b.line(/^\[오늘\]/));
  const c = boot(ms(T, "11:00")); c.put("menuDay." + T, { at: ms(T, "10:00"), rows: [{ m: "가나 스테이크", q: 1 }] });
  ok(!/마감/.test(c.line(/^\[오늘 메뉴/)) && !/마감/.test(c.g.ctx.menuLookup_({ from: T })), "낮에 받은 값에는 '마감'이라고 안 적음", c.line(/^\[오늘 메뉴/));
}
// 4) 입고 목록을 말없이 자르지 않음
{
  const b = boot(ms(T, "13:00")), mk = (n, p, x) => Array.from({ length: n }, (_, i) => ({ code: p + i, name: p + "품목" + (i + 1) + "번", qty: i + 1, unit: "EA", ...x }));
  b.put("misOrder." + T, { at: 1, rows: mk(95, "내일", { deliv: dAdd(T, 1), v: "가업체" }) });
  b.put("misRecv." + Y, { at: 1, rows: mk(88, "어제") }); b.put("misRecv." + dAdd(T, -2), { at: 1, rows: mk(75, "그제") });
  const all = (l, p, n) => Array.from({ length: n }, (_, i) => p + "품목" + (i + 1) + "번 ").every((x) => l.includes(x)); let L = b.line(/입고 예정/);
  ok(/3\/11\(목\) 입고 예정 95개 · 지금까지 시킨 것 전부\]/.test(L) && all(L, "내일", 95), "내일 입고 95개를 모두 보냄(예전엔 80개에서 자름)", L.slice(0, 120));
  ok(all(b.line(/^\[MIS 입고 3\/9/), "어제", 88) && all(b.line(/^\[MIS 입고 3\/8/), "그제", 75), "어제 입고 88개 · 그저께 75개 모두");
  b.put("misOrder." + T, null); b.put("misOrder." + Y, { at: 1, rows: mk(5, "모레", { deliv: dAdd(T, 2), v: "가업체" }).concat(mk(3, "오늘", { deliv: T, v: "나업체" })) });
  L = b.line(/3\/12\(금\) 입고 예정/); ok(/입고 예정 5개 · 지금까지 시킨 것 전부 · 오늘 넣는 주문은 아직 안 들어감/.test(L), "오늘 주문을 받기 전에는 앞날 목록이 다 찬 것이 아니라고 적음", L);
  ok(/입고 예정 3개 · 전부\]/.test(b.line(/3\/10\(수\) 입고 예정/)), "오늘 입고는 전부", b.line(/3\/10\(수\) 입고 예정/));
  const su = boot(ms(dAdd(T, 4), "13:00")); su.put("misOrder." + dAdd(T, 3), { at: 1, rows: mk(2, "화", { deliv: dAdd(T, 6), v: "가업체" }) }); ok(/입고 예정 2개 · 지금까지 시킨 것 전부\]/.test(su.line(/입고 예정/)), "일요일은 발주가 없으니 '오늘 넣는 주문' 말을 안 붙임", su.line(/입고 예정/));
  b.put("misOrder." + T, { at: 1, rows: Array.from({ length: 900 }, (_, i) => ({ name: "아주 긴 이름의 지어낸 품목" + i, qty: 1, unit: "EA", deliv: dAdd(T, 1), v: "가업체" })) });
  const o = b.g.ctx.storeBrief_(); ok(o.length <= 20000 && o.length > 19900 && o.endsWith("(요약이 길어 여기서 잘림)"), "요약이 2만 자를 넘으면 자르고 그렇게 적음", o.length + " " + o.slice(-40));
}
// 5) 긴 범위는 최근 쪽을 남기고 그렇게 적음
{
  const b = boot(ms(T, "13:00")), fc = {}; for (let i = 1; i <= 100; i++) fc[dAdd(T, -i)] = { act: String(1000000 + i), fc: "1000000" }; b.put("forecast", fc);
  for (let i = 1; i <= 40; i++) b.put("menuDay." + dAdd(T, -i), { at: 1, rows: [{ m: "가나", q: 1 }] });
  const s = b.g.ctx.salesLookup_({ from: dAdd(T, -100), to: Y }), m = b.g.ctx.menuLookup_({ from: dAdd(T, -40), to: Y });
  ok(s.startsWith("[매출 기록 " + dAdd(Y, -61) + " ~ " + Y + " · 범위가 길어 이 62일만 봄"), "sales_lookup 100일 → 최근 62일", s.slice(0, 110));
  ok(m.startsWith("[메뉴 판매 " + dAdd(Y, -30) + " ~ " + Y + " 31일 합계 · 범위가 길어 이 31일만 봄") && /합계 1개 메뉴 · 31개/.test(m), "menu_lookup 40일 → 최근 31일", m.slice(0, 110));
  ok(!/범위가 길어/.test(b.g.ctx.salesLookup_({ from: dAdd(T, -7), to: Y })), "짧은 범위에는 안 붙음");
  const y = b.g.ctx.salesLookup_({ from: "2027-01-01", to: "2027-12-31" }); ok(y.startsWith("[매출 기록 " + dAdd(T, -61) + " ~ " + T + " · 범위가 길어") && /Gross 실적 61일 합계/.test(y), "끝이 앞날인 긴 범위('올해 매출')도 실적 있는 날을 봄", y.slice(0, 110));
  const f = b.g.ctx.salesLookup_({ from: dAdd(T, 1), to: dAdd(T, 300) }); ok(f.startsWith("[매출 기록 " + dAdd(T, 1) + " ~ " + dAdd(T, 62)), "모두 앞날이면 가까운 날부터", f.slice(0, 80));
  ok(b.g.ctx.salesLookup_({ from: Y, to: dAdd(T, -7) }).startsWith("[매출 기록 " + dAdd(T, -7) + " ~ " + Y), "from·to 를 거꾸로 줘도 됨");
  b.put("menuDay." + Y, { at: 1, rows: Array.from({ length: 130 }, (_, i) => ({ m: "가나" + i, q: 1 })) }); const big = b.g.ctx.menuLookup_({ from: Y }); ok(!/… 외/.test(big) && /합계 130개 메뉴 · 130개/.test(big) && /가나0 1/.test(big) && /가나129 1/.test(big), "하루 메뉴 130가지도 안 자름(예전엔 70)", big.slice(-60));
}
// 6) 계산기: 천 단위 쉼표는 조용히 틀리지 않고 알려 줌
{
  const { g } = boot(ms(T, "13:00")), c = (e) => g.ctx.calc_(e), bad = /계산 못 함: 숫자에 천 단위 쉼표/;
  for (const e of ["sum(12,345,678, 9,876,543)", "12,345,678 - 9,876,543", "sum(1,234, 5)", "sum(1,234.5, 2)", "max(1,234.5)", "sum(500,9,876,543)", "합계 = sum(12,345,678, 9,876,543)"]) ok(bad.test(c(e)), "쉼표를 빼라고 알려 줌: " + e, c(e));
  for (const [e, v] of [["sum(12345678, 9876543)", "22,222,221"], ["max(1, 212)", "212"], ["round(107.25/3, 1)", "35.8"], ["sum(1,2,3)", "6"], ["sum(1,2000)", "2,001"], ["sum(12.5, 300)", "312.5"]]) ok(c(e).endsWith("= " + v), "보통 셈은 그대로: " + e, c(e));
}
// 7) 답 모양: 입고·전부·정리 질문은 줄이지 않는 모양, 나머지는 5줄 모양, 피클은 피클 모양 · 저장 글에는 안 남음
{
  const { g } = boot(ms(T, "13:00")); let body; g.ctx.__fetch = (u, o) => { body = JSON.parse(o.payload); return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ stop_reason: "end_turn", content: [{ type: "text", text: "답" }] }) }; };
  const ask = (t, x) => { g.post({ action: "chat", text: t, dry: 1, nohist: 1, ...x }); const c = body.messages.at(-1).content; return typeof c === "string" ? c : c.at(-1).text; };
  const ALL = /줄이지 않고 전부 씀/, FIVE = /목록은 5줄까지/;
  for (const q of ["입고 확인", "내일 입고 정리", "모레 뭐 들어와", "금요일에 뭐 들어와?", "금요일 안 들어오는 품목", "모레 뭐 와?", "내일 납품 뭐야", "전부 적어 놔", "품목 다 보여줘", "재고 전체", "모든 품목", "어제 들어온 거", "어제 온거 뭐있어", "내일 들어 올 거", "내일 배송 뭐야", "발주 목록 줘", "오늘 발주 넣은거 보여줘", "나머지는?", "싹 다", "왜 일부만 보여줘", "품절 난거 모두", "빠짐없이 알려줘", "싹다 부탁", "항상 다 부탁", "품목 전체 부탁", "내일 물건 정리", "가업체 품목 알려줘"]) { const c = ask(q); ok(ALL.test(c) && !FIVE.test(c), "전부 모양: " + q); }
  for (const q of ["내일 뭐 모자라?", "입고 전까지 가나 버텨?", "가나 입고 언제야", "가나 몇개 들어왔어", "입고예정 표시가 무슨 뜻이야", "야채 입고일 어디서 바꿔", "이번주 매출 정리해줘", "다라 레시피 정리해줘", "이번 달 전체 매출 얼마야", "가나 들어가는 메뉴 몇 개 팔렸어", "가나 50개면 몇 번 만들어", "오늘 포캐스트 얼마야", "모두 몇 명 왔어", "아까 다 알려줬잖아", "ㅇㅇ", "더 보여줘", "모레는?", "입고 모자라?", "입고 모자랄 품목", "입고 모자란 거", "입고 부족해?", "입고까지 버텨?", "입고까지 버틸까", "입고까지 충분해?", "입고 전에 뭐 해", "입고일 바꿔줘", "입고 얼마나 돼", "들어온 예약 있어?", "들어온 손님 있어", "입고 어디서 봐", "입고 어디에 적어", "입고 어떻게 넣어", "입고 왜 안 돼", "내일 날씨 정리", "비 오면 뭐 와", "눈 오면 뭐 와"]) { const c = ask(q); ok(FIVE.test(c) && !ALL.test(c), "5줄 모양: " + q); }
  ok(/쓰지 않음/.test(ask("입고 확인")) && /줄이지 않고 전부 씁니다/.test(JSON.stringify(body.system)) && /전부 달라는 목록만 전부/.test(JSON.stringify(body.system)) && /마감 수집 뒤에는 마감 값/.test(JSON.stringify(body.tools)), "시스템 글 · 도구 설명도 같은 말");
  /* 이어 묻기: 앞 질문이 목록이었거나 앞 답이 '외 N개'로 줄였으면 'ㅇㅇ' · '모레는?'도 전부 */
  const talk = (a, b2, q) => { g.ctx.write_("boardChat", { msgs: [{ r: "u", t: a, at: 1 }, { r: "a", t: b2, at: 2 }], at: 2 }); g.post({ action: "chat", text: q, dry: 1 }); const c = body.messages.at(-1).content; return typeof c === "string" ? c : c.at(-1).text; };
  for (const [a, b2, q, want] of [["내일 입고 정리", "3개예요", "모레는?", ALL], ["내일 뭐 모자라?", "가나\n외 7개 · 다 보려면 말해 주세요", "ㅇㅇ", ALL], ["내일 뭐 모자라?", "가나 외 7개", "더 보여줘", ALL], ["오늘 포캐스트 얼마야", "500만이에요", "ㅇㅇ", FIVE], ["내일 입고 정리", "3개예요", "가나 얼마나 남았어", FIVE]]) ok(want.test(talk(a, b2, q)), "이어 묻기 " + (want === ALL ? "전부" : "5줄") + ": " + a + " → " + q);
  const p = ask("2027-03-10 입고 확인", { src: "pickle" }); ok(/첫 줄 '결론: …'/.test(p) && !ALL.test(p) && !FIVE.test(p), "피클 질문은 피클 모양만");
  g.post({ action: "chat", text: "오늘 입고 전부" }); const saved = g.get({ api: "1", keys: "boardChat" }).data.boardChat.msgs; ok(saved.at(-2).t === "오늘 입고 전부", "저장되는 질문에는 모양 글이 안 붙음");
}
// 8) '더 늦게 받은 쪽'의 반대 방향 · 어제 값 · 빈 값 · 0원 (12/31 독립 검토에서 망가뜨려도 안 잡히던 곳)
{
  const E = (hm, o) => { const b = boot(ms(T, hm)); evening(b, o); return b; }; let b = E("20:30");
  b.put("closeDay", { day: T, at: ms(T, "12:00"), gross: 1000000 }); b.put("menuDay." + T, { at: ms(T, "12:00"), rows: [{ m: "가나 스테이크", q: 1 }] }); b.put("setDay." + T, { at: ms(T, "12:00"), cust: 5 });
  ok(/지금까지 Gross 601만/.test(b.line(/^\[오늘\]/)) && /20:01 중간값\]/.test(b.line(/^\[오늘 메뉴/)) && /오늘 지금까지 111명/.test(b.line(/^\[객수\]/)) && /오늘은 20:01 수집까지/.test(b.g.ctx.menuLookup_({ from: T })), "마감 칸이 더 일찍 받은 것이면 늦게 받은 중간값", b.line(/^\[오늘\]/));
  b = E("20:30"); b.put("forecast", { [T]: { fc: "5000000", act: "1200000" } }); ok(/지금까지 Gross 601만/.test(b.line(/^\[오늘\]/)), "Forecast 실제 칸이 중간값보다 작으면 중간값", b.line(/^\[오늘\]/));
  b = E("15:00"); b.put("forecast", { [T]: { fc: "5000000", act: "8880000" } }); ok(/ · Gross 888만 \(Forecast 실제 칸 · 영업 중이라 확정 아님\)/.test(b.line(/^\[오늘\]/)), "낮에 손으로 넣은 실제 값에는 확정 아니라고 적음", b.line(/^\[오늘\]/));
  b = E("21:30", { closed: 1 }); b.put("closeDay", { day: T, at: ms(T, "21:10"), gross: 0 }); ok(!/마감 Gross/.test(b.line(/^\[오늘\]/)) && /777만 \(Forecast 실제 칸\)/.test(b.line(/^\[오늘\]/)), "마감 Gross 가 0원이면 안 씀", b.line(/^\[오늘\]/));
  b = boot(ms(T, "09:00")); b.put("nowSales", { at: ms(Y, "20:00"), day: Y, gross: 6010000 }); b.put("menuNow", { at: ms(Y, "20:01"), day: Y, rows: [{ m: "가나 스테이크", q: 7 }] });
  ok(!/601만/.test(b.line(/^\[오늘\]/)) && !/가나/.test(b.g.ctx.menuLookup_({ from: T })), "어제 받은 중간값을 오늘 값으로 안 씀", b.line(/^\[오늘\]/));
  b = E("21:30"); b.put("menuDay." + T, { at: ms(T, "21:11"), rows: [] }); ok(/20:01 중간값\] 다라/.test(b.line(/^\[오늘 메뉴/)), "마감 메뉴가 비었으면 중간값", b.line(/^\[오늘 메뉴/));
  b = E("21:30", { closed: 1 }); b.put("menuNow", { at: ms(T, "21:20"), day: T, rows: [] }); ok(/21:11 마감 수집\] 다라/.test(b.line(/^\[오늘 메뉴/)) && /다라 수프 31/.test(b.g.ctx.menuLookup_({ from: T })), "빈 중간값이 더 늦어도 마감 값", b.line(/^\[오늘 메뉴/));
  b = boot(ms(T, "21:30")); b.put("menuDay." + T, { rows: [{ m: "가나", q: "2" }, { m: "가나", q: "3" }] }); ok(/마감 수집\] 가나 5 /.test(b.line(/^\[오늘 메뉴/)), "수량이 글자여도 더함 · 시각 없는 값은 마감으로 봄", b.line(/^\[오늘 메뉴/));
  b = boot(ms(T, "11:00")); b.put("setDay." + T, { at: ms(T, "10:00"), cust: 7 }); ok(/오늘 지금까지 7명/.test(b.line(/^\[객수\]/)), "낮에 받은 객수에 '마감'이라고 안 적음", b.line(/^\[객수\]/));
  b = boot(ms(T, "21:30")); b.put("nowSales", { at: ms(T, "21:05"), day: T, gross: 6010000 }); ok(/21:05 기준\)/.test(b.line(/^\[오늘\]/)), "21시 뒤에 받은 매출에 '중간값'이라고 안 적음", b.line(/^\[오늘\]/));
}
console.log(fails ? "실패 " + fails + "개" : "모두 통과");
