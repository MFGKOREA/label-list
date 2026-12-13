// Code.gs 클로드 채팅(action:"chat") 시험: 가짜 Apps Script + 가짜 Claude API
// 사용: node order-src/test/gas/chat.mjs
import { load } from "./sim.mjs";
const code = new URL("../../../apps-script/order/Code.gs", import.meta.url).pathname;
const g = load(code), ok = (c, m, x) => { console.log((c ? "✓ " : "✗ ") + m + (c || x === undefined ? "" : " :: " + x)); if (!c) process.exitCode = 1; };
const calls = [];
const sysT = (b) => (typeof b.system === "string" ? b.system : b.system.map((x) => x.text).join("\n")); // 12/13 깊은 두뇌는 system 이 캐시 블록 배열
let reply = (body) => ({ code: 200, json: { model: body.model, stop_reason: "end_turn", content: [{ type: "thinking", thinking: "" }, { type: "text", text: "답: " + body.messages[body.messages.length - 1].content.slice(0, 20) }] } });
g.ctx.__fetch = (u, o) => { const body = JSON.parse(o.payload); calls.push({ u, o, body }); const r = reply(body); return { getResponseCode: () => r.code, getContentText: () => JSON.stringify(r.json) }; };

let r = g.post({ action: "chat", text: "안녕" });
ok(!r.ok && r.need === "key" && calls.length === 0, "키 없으면 안내만 (API 안 부름)", JSON.stringify(r));
g.props.CLAUDE_KEY = "sk-test";
r = g.post({ action: "chat", text: "   " });
ok(!r.ok && calls.length === 0, "빈 질문은 거절");
r = g.post({ action: "chat", text: "미니양배추 몇 개 더 시켜?", ctx: "오늘 12/10 · 미니양배추 재고 1 · 추천 7 · 발주 4" });
const c = calls[0];
ok(r.ok && r.data.boardChat.msgs.length === 2 && r.data.boardChat.msgs[1].t.startsWith("답: 미니양배추"), "답을 받아 boardChat에 질문·답 저장", JSON.stringify(r).slice(0, 300));
ok(c && c.u === "https://api.anthropic.com/v1/messages" && c.o.headers["x-api-key"] === "sk-test" && c.o.headers["anthropic-version"] === "2023-06-01" && c.o.headers["anthropic-beta"] === "server-side-fallback-2026-07-01", "요청 주소·헤더");
ok(c.body.model === "claude-sonnet-5-5" && c.body.fallbacks === "default" && c.body.output_config.effort === "low" && c.body.thinking && c.body.thinking.type === "between_tools" && Object.keys(c.body.thinking).length === 1 && !("temperature" in c.body), "빠른 모델(Sonnet 5.5) · 생각 단계 끔(between_tools만) · effort low · fallbacks");
ok(c.body.system.includes("[매장 자료") && c.body.system.includes("[GW 에이전트]") && c.body.system.indexOf("[매장 자료") < c.body.system.indexOf("[앱 자료"), "시트 매장 자료 요약을 같이 보냄");
ok(c.body.system.includes("미니양배추 재고 1") && c.body.messages.length === 1 && c.body.messages[0].role === "user", "앱 자료는 system에, 첫 메시지는 user");
ok(g.get({ api: "1", keys: "boardChat" }).data.boardChat.msgs.length === 2, "시트에서 읽어도 대화 2줄");
reply = (body) => ({ code: 200, json: { stop_reason: "end_turn", content: [{ type: "text", text: "두 번째 답" }] } });
r = g.post({ action: "chat", text: "파프리카는?" });
const m2 = calls[1].body.messages;
ok(r.ok && m2.length === 3 && m2[0].role === "user" && m2[1].role === "assistant" && m2[2].content.startsWith("파프리카는?\n\n(답 모양:") && r.data.boardChat.msgs.filter((m) => m.r !== "a").every((m) => !/답 모양/.test(m.t)) && r.data.boardChat.msgs.some((m) => m.t === "파프리카는?"), "지난 대화를 이어서 보냄 (user·assistant·user) · 질문 뒤에 답 모양 안내를 붙이되 저장 글엔 안 넣음", JSON.stringify(m2).slice(0, 200));
// CHAT_MODEL로 Opus를 고르면 thinking을 안 보냄(Opus 5.5는 between_tools 없음)
g.props.CHAT_MODEL = "claude-opus-5-5"; g.post({ action: "chat", text: "opus?" });
ok(calls.at(-1).body.model === "claude-opus-5-5" && !("thinking" in calls.at(-1).body), "CHAT_MODEL=Opus면 thinking 안 보냄");
delete g.props.CHAT_MODEL;
// dry: 대화에 안 남김
const nBefore = g.get({ api: "1", keys: "boardChat" }).data.boardChat.msgs.length;
r = g.post({ action: "chat", text: "속도 시험", dry: 1 });
ok(r.ok && r.data.reply === "두 번째 답" && g.get({ api: "1", keys: "boardChat" }).data.boardChat.msgs.length === nBefore, "dry: 답만 돌려주고 대화에 안 남김");
// 오류들
reply = () => ({ code: 401, json: { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } } });
r = g.post({ action: "chat", text: "a" });
ok(!r.ok && /키가 맞지/.test(r.error) && !/sk-test/.test(JSON.stringify(r)), "401 → 키 확인 안내 (키 글자는 안 돌려줌)");
reply = () => ({ code: 529, json: { type: "error", error: { type: "overloaded_error" } } });
ok(/바빠요/.test(g.post({ action: "chat", text: "a" }).error), "529 → 바쁨 안내");
reply = () => ({ code: 200, json: { stop_reason: "refusal", content: [] } });
ok(/답할 수 없/.test(g.post({ action: "chat", text: "a" }).error), "refusal → 안내, 저장 안 함");
ok(g.get({ api: "1", keys: "boardChat" }).data.boardChat.msgs.length === 6, "실패한 질문은 대화에 안 남음");
g.ctx.__fetch = () => { throw new Error("timeout"); };
ok(/연결하지 못/.test(g.post({ action: "chat", text: "a" }).error), "연결 실패 → 안내");
// 하루 한도
g.props.CHAT_MAX = String(Number(g.props.CHAT_N) + 1);
g.ctx.__fetch = (u, o) => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify({ stop_reason: "end_turn", content: [{ type: "text", text: "ok" }] }) });
ok(g.post({ action: "chat", text: "a" }).ok, "한도 안이면 됨");
r = g.post({ action: "chat", text: "a" });
ok(!r.ok && /다 썼어요/.test(r.error), "하루 한도 넘으면 거절");
// 길이 제한 · 60줄 유지
g.props.CHAT_MAX = "1000";
let last; g.ctx.__fetch = (u, o) => { last = JSON.parse(o.payload); return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ stop_reason: "end_turn", content: [{ type: "text", text: "ok" }] }) }; };
g.post({ action: "chat", text: "가".repeat(5000), ctx: "나".repeat(90000) });
ok(last.messages[last.messages.length - 1].content.includes("가".repeat(10) + "\n\n(답 모양:") && last.messages.at(-1).content.length <= 2000 + 260 && sysT(last).length < 60000 + 18000 && sysT(last).includes("나".repeat(59000)), "질문 2,000자 · 앱 자료 60,000자로 자름(12/12 품목 줄을 다 받게 24,000 → 60,000)");
for (let i = 0; i < 35; i++) g.post({ action: "chat", text: "q" + i });
const bc = g.get({ api: "1", keys: "boardChat" }).data.boardChat;
ok(bc.msgs.length === 60 && bc.msgs.at(-1).t === "ok" && bc.msgs.at(-2).t === "q34", "대화는 최근 60줄만");
ok(last.messages.length <= 17, "API에는 최근 16줄 + 이번 질문만", last.messages.length);
// 가게 키 잠금
g.props.APP_KEY = "K";
ok(g.post({ action: "chat", text: "a" }).auth === true, "가게 키 잠금이면 키 필요");
delete g.props.APP_KEY;
// 12/10 사진 붙이기: 이번 질문에만 image 블록 · 시트엔 '사진 N장'만(사진 글자는 저장 안 함)
let lastB; g.ctx.__fetch = (u, o) => { lastB = JSON.parse(o.payload); return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ stop_reason: "end_turn", content: [{ type: "text", text: "라벨 날짜 12/12" }] }) }; };
g.post({ action: "chat", text: "", ctx: "" }); // 빈 질문(사진 없음)은 거절돼야
const IMG = "A".repeat(3000);
r = g.post({ action: "chat", text: "", imgs: [{ t: "image/jpeg", d: IMG }, { t: "image/png", d: IMG }] });
const um = lastB.messages.at(-1);
ok(r.ok && Array.isArray(um.content) && um.content.length === 3 && um.content[0].type === "image" && um.content[0].source.media_type === "image/jpeg" && um.content[0].source.data === IMG && um.content[2].type === "text" && /사진/.test(um.content[2].text), "사진 2장 + 글 → image 블록 2개 + text (글 없으면 '사진 보고 알려 줘')", JSON.stringify(um).slice(0, 200));
const saved = g.get({ api: "1", keys: "boardChat" }).data.boardChat.msgs.at(-2);
ok(saved.r === "u" && saved.img === 2 && !JSON.stringify(g.get({ api: "1", keys: "boardChat" })).includes(IMG), "시트에는 '사진 2장'만 · 사진 글자는 안 남김");
g.post({ action: "chat", text: "다음 질문" });
ok(typeof lastB.messages.at(-1).content === "string" && lastB.messages.some((m) => typeof m.content === "string" && /사진 2장이 같이 왔고, 바로 다음 답은 그 사진을 직접 보고 쓴 것/.test(m.content)) && !/지금은 사진 없음/.test(JSON.stringify(lastB.messages)), "다음 질문엔 사진을 다시 안 보내고 '그때 사진을 보고 답했다'는 표시만(12/12: '지금은 사진 없음' 글이 답을 뒤집게 했음)");
// 12/12 이어 묻기: 앱이 앞 질문 사진을 다시 붙이면(reimg) 사진은 가고, 기록에는 '사진 N장'을 또 남기지 않음
r = g.post({ action: "chat", text: "그럼 그 사진에서 가지는?", imgs: [{ t: "image/jpeg", d: IMG }], reimg: 1 });
{ const lm = lastB.messages.at(-1), sv = g.get({ api: "1", keys: "boardChat" }).data.boardChat.msgs.at(-2);
  ok(r.ok && Array.isArray(lm.content) && lm.content[0].type === "image" && /앞 질문 때 보낸 사진을 앱이 다시 붙인 것/.test(lm.content.at(-1).text) && sv.r === "u" && sv.t === "그럼 그 사진에서 가지는?" && !sv.img, "reimg: 사진은 다시 가고 기록엔 사진 표시 없음", JSON.stringify(sv)); }
ok(/보통 5줄 안/.test(sysT(lastB)) && /나머지는 괜찮아요/.test(sysT(lastB)) && /물었을 때만/.test(sysT(lastB)) && !/긴 설명은 피합니다/.test(sysT(lastB)), "지시문: 짧게 답하기(5줄 안 · 괜찮은 품목은 한마디 · 주의·제안은 물었을 때만)");
{ const n0 = g.get({ api: "1", keys: "boardChat" }).data.boardChat.msgs.length; g.post({ action: "chat", text: "새 대화 시험", dry: 1, nohist: 1 }); const m1 = lastB.messages; g.post({ action: "chat", text: "새 대화 시험", nohist: 1 }); const m2 = lastB.messages;
  ok(n0 > 0 && m1.length === 1 && m1[0].role === "user" && m2.length > 1, "dry + nohist: 지난 대화 없이 물음 (dry 아닐 땐 nohist 무시)"); }
{ g.post({ action: "chat", text: "오늘 매출", src: "pickle", dry: 1 }); const pm = lastB.messages.at(-1).content; const pt = typeof pm === "string" ? pm : JSON.stringify(pm);
  ok(/피클 질문 · 이 모양 그대로/.test(pt) && !/답 모양: 첫 줄 결론/.test(pt), "피클 질문에는 피클 모양만 붙음(앱용 답 모양은 안 붙음)"); }
ok(/오늘 발주 화면 품목 줄/.test(lastB.system) && /86\(품절\) 날 품목/.test(lastB.system) && /밤 12시~새벽 5시/.test(lastB.system) && /지어냈다/.test(lastB.system), "지시문: 품목 줄 읽기 · 86 날 품목 · 새벽 '내일' · 사진 답 뒤집지 않기");
ok(!g.post({ action: "chat", text: "x", imgs: [{ t: "text/html", d: IMG }] }).ok, "사진이 아닌 파일은 거절");
r = g.post({ action: "chat", text: "x", imgs: [1, 2, 3, 4, 5].map(() => ({ t: "image/jpeg", d: IMG })) });
ok(r.ok && lastB.messages.at(-1).content.filter((c) => c.type === "image").length === 3, "사진은 3장까지만");
// 12/10 학습 자료: kb.core 는 늘, kb.chunks 는 질문과 맞는 것만 · 앱 전체 읽기(?api=1)에는 안 나감
g.post({ action: "set", key: "kb.core", value: "[시험 규칙] 가짜고기 1 = 가짜 스테이크 1" });
g.post({ action: "set", key: "kb.chunks", value: [
  { t: "프랩 방울양배추 포션", k: "방울양배추포션|brusselssproutportion", x: "[프랩 X-1 방울양배추 포션] 원재료 미니양배추" },
  { t: "라인 레시피 X-2 부라타샐러드", k: "부라타샐러드|미니부라타치즈|샐러드믹스", x: "[라인 레시피 X-2 부라타샐러드] 재료: 채소 1컵" },
  { t: "품목 양송이스프", k: "양송이스프가짜|000000001", x: "[품목 양송이스프(가짜)] 단가 1,234원" }] });
g.post({ action: "chat", text: "방울양배추 내일 사용량" });
ok(lastB.system.includes("[쿠리 학습 자료 · 핵심 규칙") && lastB.system.includes("가짜고기 1 = 가짜 스테이크") && lastB.system.includes("방울양배추 포션] 원재료 미니양배추") && !lastB.system.includes("부라타샐러드] 재료") && !lastB.system.includes("1,234원"), "학습 자료: 핵심 규칙은 늘 · 질문에 맞는 조각(방울양배추)만", lastB.system.slice(lastB.system.indexOf("[오더 학습"), lastB.system.indexOf("[오더 학습") + 300));
g.post({ action: "chat", text: "부라타 샐러드 만드는 법" });
ok(lastB.system.includes("부라타샐러드] 재료") && !lastB.system.includes("1,234원"), "부라타 질문 → 부라타 레시피 조각 (단가 조각은 안 감)");
const all = g.get({ api: "1" }).data;
ok(!("kb.core" in all) && !("kb.chunks" in all) && "boardChat" in all, "앱 전체 읽기에는 학습 자료(kb.*)가 안 나감");
ok(!g.get({ api: "1", keys: "kb.core,kb.chunks" }).data["kb.core"], "keys=로도 안 나감 (12/10 주소 공개라 막음 · 올라갔는지는 chat dry의 kb 글자 수로 확인)");
// 12/10 자료 1,000조각: 흔한 낱말·'수율' 같은 묻는 말보다 품목 이름이 앞, 영어 레시피는 한글 이름으로도
g.post({ action: "set", key: "kb.chunks", value: [
  { t: "시험 정리 · 3쪽", k: "수율|셀프라이프|yield|shelf|라인|소스", x: "[시험 정리] 수율과 셀프라이프 문제 모음" },
  { t: "프렙 레시피 11/27 1-1 Mad Oil (매드오일)", k: "madoil|매드오일|yield|shelf|life", x: "[프렙 레시피 11/27 1-1 Mad Oil (매드오일)] Yield 1,234g · Shelf Life 9 Days" },
  ...Array.from({ length: 30 }, (_, i) => ({ t: "라인 " + i, k: "라인|소스|오일", x: "[라인 " + i + "] 소스 오일" }))] });
g.post({ action: "chat", text: "매드오일 수율이랑 셀프라이프" });
const kbAt = lastB.system.indexOf("이 질문과 관련된");
ok(kbAt > 0 && lastB.system.indexOf("Mad Oil (매드오일)] Yield", kbAt) > 0 && lastB.system.indexOf("Mad Oil (매드오일)] Yield", kbAt) < (lastB.system.indexOf("[시험 정리]", kbAt) + 1 || 1e9), "매드오일 질문 → Mad Oil 레시피가 '수율' 시험 정리보다 앞", lastB.system.slice(kbAt, kbAt + 200));
r = g.post({ action: "chat", text: "매드오일", dry: 1 });
ok(r.ok && r.data.kbn === 32, "dry 결과에 학습 조각 수 (주소로 못 읽으니 올린 뒤 확인용)", r.data);
// 12/10 kb.docs(PDF 레시피북·POS·시험 정리): 지식 열쇠를 아직 안 정했으면 모든 폰, 정했으면 열쇠 맞는 폰만
g.post({ action: "set", key: "kb.docs", value: [{ t: "POS 매뉴얼 · 1쪽 · 가짜할인", k: "가짜할인|pos", x: "[POS 매뉴얼 · 가짜할인] 할인키 순서 가짜" }] });
ok(!g.get({ api: "1", keys: "kb.docs" }).data["kb.docs"], "kb.docs도 주소로 안 읽힘");
g.post({ action: "chat", text: "가짜할인 어떻게" });
ok(lastB.system.includes("할인키 순서 가짜"), "열쇠를 아직 안 정함 → 모든 폰에 kb.docs 조각");
g.props.KB_KEY_HASH = "0".repeat(64);
g.post({ action: "chat", text: "가짜할인 어떻게" });
ok(!lastB.system.includes("할인키 순서 가짜"), "열쇠를 정한 뒤 → 열쇠 없는 폰엔 kb.docs 안 감");
delete g.props.KB_KEY_HASH;
r = g.post({ action: "chat", text: "속도", dry: 1 });
ok(r.ok && r.data.kb > 0, "dry 결과에 학습 자료 글자 수");

// 12/10 PL·HR 보드 연결 (가짜 값 · 수원 한 곳 · 이름 없음)
r = g.post({ action: "chat", text: "인건비", dry: 1 });
ok(lastB.system.includes("[손익 · PL 보드] 자료 없음") && /HR_BOARD_TOKEN/.test(lastB.system), "PL 자료·HR 열쇠 없으면 '없음/모름'으로 알려 줌 (HR 안 부름)");
g.post({ action: "set", key: "plSuwon", value: { store: "수원컨벤션센터점", today: "2026-12-10", at: "2026-12-10T05:00:00Z", month: "12월 · 9일 지남", day: 9, mtdTS: 41000000, S: 230000000, op: 8000000, ebitda: 17000000, bep: 219000000, prob: "손익분기 달성 확률 75%", range: "10번 중 8번은 −1,000만 ~ 3,000만원", labor: 71000000, laborPct: 30.9, goalTS: 219000000, goalOp: 0,
  days: [{ d: 9, plan: 4000000, planLaborPct: 50, exp: 4100000, expLaborPct: 49, act: 4100000, kind: "실적" }, { d: 10, plan: 4300000, planLaborPct: 50.6, exp: 5000000, expLaborPct: 45.8, act: null, kind: "예상" }] } });
g.props.HR_BOARD_TOKEN = "hr-test-token";
const hrJson = { app: "hr-board", kind: "kuri", version: 1, today: "2026-12-10",
  labor: { month: "2026-12", mtd: { day: 9, amt: 21000000, BOH: 15000000, FOH: 6000000, basis: "mixed", missing: [] }, total: { amt: 70000000 }, days: [{ date: "2026-12-09", BOH: { amt: 1500000, h: 60, ot: 1, src: "actual" }, FOH: { amt: 700000, h: 30, ot: 0, src: "sched" }, amt: 2200000 }] },
  week: { start: "2026-12-07", days: [0, 1, 2, 3, 4, 5, 6].map((i) => ({ date: "2026-12-" + String(7 + i).padStart(2, "0"), dow: "월화수목금토일"[i], gross: 5000000, events: i === 5 ? "단체 예약" : "", conv: "" })),
    BOH: { people: [7, 7, 7, 7, 8, 9, 9], lunch: [4, 4, 4, 4, 4, 5, 5], close: [3, 3, 3, 3, 3, 4, 4], hours: [52, 52, 52, 52, 60, 70, 70], theory: [50, 50, 50, 50, 50, 50, 50], amt: [0, 0, 0, 0, 0, 0, 0], pct: [18.2, 18, 18, 18, 19, 20, 20], hoursTotal: 408, amtTotal: 0, pctTotal: 18.9 },
    FOH: { people: [5, 5, 5, 5, 6, 7, 7], lunch: [3, 3, 3, 3, 3, 4, 4], close: [2, 2, 2, 2, 2, 3, 3], hours: [35, 35, 35, 35, 40, 50, 50], theory: [30, 30, 30, 30, 30, 30, 30], amt: [0, 0, 0, 0, 0, 0, 0], pct: [9, 9, 9, 9, 9, 9, 9], hoursTotal: 280, amtTotal: 0, pctTotal: 9 }, mgrPct: 3.6 }, next: null };
let hrCalls = []; g.ctx.__fetch = (u, o) => {
  if (/\/api\/kuri$/.test(u)) { hrCalls.push({ u, o }); return { getResponseCode: () => 200, getContentText: () => JSON.stringify(hrJson) }; }
  lastB = JSON.parse(o.payload); return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ stop_reason: "end_turn", content: [{ type: "text", text: "ok" }] }) };
};
r = g.post({ action: "chat", text: "이번 주 인건비랑 손익", dry: 1 });
ok(r.ok && hrCalls.length === 1 && hrCalls[0].u === "https://hr-board-teal.vercel.app/api/kuri" && hrCalls[0].o.headers.Authorization === "Bearer hr-test-token", "HR 보드 /api/kuri 를 읽기 열쇠로 부름", JSON.stringify(hrCalls[0] || {}).slice(0, 200));
const sy = lastB.system;
ok(/\[손익 · PL 보드 12월 · 9일 지남[^\]]*\] 9일까지 누적 Total Sales 4,100만 · 예상 Total Sales 23,000만 · 예상 영업이익 800만/.test(sy) && sy.includes("손익분기 달성 확률 75%") && /12\/10\(목\) 목표 430만 인건비 50.6% \/ 예상 500만/.test(sy), "PL: 이번 달 예상·일별 목표가 들어감", sy.slice(sy.indexOf("[손익 · PL"), sy.indexOf("[손익 · PL") + 400));
ok(sy.includes("[인건비 · HR 보드 2026-12] 9일까지 누적 2,100만 (BOH 1,500만 · FOH 600만, 실적+스케줄 예상)") && /12\/9\(수\) BOH 150만 60시간\(실적\) · FOH 70만 30시간\(예상\)/.test(sy), "HR: 날짜·부서별 인건비", sy.slice(sy.indexOf("[인건비 · HR"), sy.indexOf("[인건비 · HR") + 300));
ok(/\[스케줄 · HR 보드 이번 주 2026-12-07~\] 12\/7\(월\) Gross 500만 · BOH 7명\(런치 4·마감 3\) 52시간\/이론 50시간 Labor 18.2%/.test(sy) && sy.includes("[단체 예약]") && sy.includes("관리직 Labor 3.6%"), "HR: 이번 주 요일·부서별 인원·시간·이론·Labor %", sy.slice(sy.indexOf("[스케줄 · HR"), sy.indexOf("[스케줄 · HR") + 300));
ok(/PL 인건비 % = 인건비 ÷ Total Sales/.test(sy) && /HR 보드 Labor % = 인건비 ÷ \(Gross × 78%\)/.test(sy), "PL·HR의 % 기준이 다르다고 system에 적음");
g.post({ action: "chat", text: "다시", dry: 1 });
ok(hrCalls.length === 1, "HR은 10분 캐시 (두 번째 질문엔 안 부름)");
