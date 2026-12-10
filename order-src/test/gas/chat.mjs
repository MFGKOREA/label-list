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
