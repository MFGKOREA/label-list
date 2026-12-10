// Code.gs 클로드 채팅(action:"chat") 시험: 가짜 Apps Script + 가짜 Claude API
// 사용: node order-src/test/gas/chat.mjs
import { load } from "./sim.mjs";
const code = new URL("../../../apps-script/order/Code.gs", import.meta.url).pathname;
const g = load(code), ok = (c, m, x) => { console.log((c ? "✓ " : "✗ ") + m + (c || x === undefined ? "" : " :: " + x)); if (!c) process.exitCode = 1; };
const calls = [];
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
ok(r.ok && m2.length === 3 && m2[0].role === "user" && m2[1].role === "assistant" && m2[2].content === "파프리카는?", "지난 대화를 이어서 보냄 (user·assistant·user)", JSON.stringify(m2).slice(0, 200));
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
g.post({ action: "chat", text: "가".repeat(5000), ctx: "나".repeat(40000) });
ok(last.messages[last.messages.length - 1].content.endsWith("가".repeat(10)) && last.messages.at(-1).content.length <= 2000 + 20 && last.system.length < 24000 + 18000, "질문 2,000자 · 앱 자료 24,000자로 자름");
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
ok(typeof lastB.messages.at(-1).content === "string" && lastB.messages.some((m) => typeof m.content === "string" && /사진 2장 같이 보냄/.test(m.content)), "다음 질문엔 사진을 다시 안 보내고 '사진 2장 같이 보냄'만");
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
r = g.post({ action: "chat", text: "속도", dry: 1 });
ok(r.ok && r.data.kb > 0, "dry 결과에 학습 자료 글자 수");
