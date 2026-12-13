// 쿠리 매뉴얼 지식(action "kb" · 지식 열쇠 · kb_search/kb_read 도구) 시험: 가짜 Apps Script + 가짜 Claude API
// 사용: node order-src/test/gas/chatkb.mjs   (지식 글은 가짜. 진짜 지식 파일은 저장소에 넣지 않음)
import { load } from "./sim.mjs";
const code = new URL("../../../apps-script/order/Code.gs", import.meta.url).pathname;
const g = load(code), ok = (c, m, x) => { console.log((c ? "✓ " : "✗ ") + m + (c || x === undefined ? "" : " :: " + x)); if (!c) process.exitCode = 1; };
const KB = ["# 가짜 지식", "", "## Shelf Life 품목", "- 미니양배추(Brussels Sprouts) · 프렙: 3일", "- 비밀소스 · 프렙: 2일 SECRET-LINE", "",
  "## STEAK (LINE RECIPE)", "■ 갈릭스테이크 (Garlic Steak) [6-1]", "  - 정량: 등심 270g 1 ea / 소스 60 cc", "  - 조리 기준: 290℃ 차 그릴", "", "## 입고 검수", "- 냉장 입고 온도: 5℃ 이하"].join("\n");
const calls = [];
let script = [];
g.ctx.__fetch = (u, o) => { const body = JSON.parse(o.payload); calls.push(body); const r = script.shift()(body); return { getResponseCode: () => 200, getContentText: () => JSON.stringify(r) }; };
g.props.CLAUDE_KEY = "sk-test";

// 올리기 · 열쇠
let r = g.post({ action: "kb", kk: "abc", text: KB });
ok(!r.ok && /6자/.test(r.error), "열쇠가 짧으면 거절");
r = g.post({ action: "kb", kk: "fake-test-key", text: KB, name: "오더-지식.txt" });
ok(r.ok && r.data.orderKBInfo.n === KB.length && r.data.orderKBInfo.sec === 3 && !("orderKB" in r.data), "처음 올리면 그 열쇠로 정해지고 정보만 돌려줌", JSON.stringify(r).slice(0, 200));
ok(/^[0-9a-f]{64}$/.test(g.props.KB_KEY_HASH) && !JSON.stringify(g.props).includes("fake-test-key"), "서버에는 열쇠 해시만");
const all = g.get({ api: "1" });
ok(all.ok && !("orderKB" in all.data) && all.data.orderKBInfo.n === KB.length && !JSON.stringify(all).includes("SECRET-LINE"), "전체 읽기에 지식 글 없음 (정보만)");
ok(!JSON.stringify(g.get({ api: "1", keys: "orderKB,orderKBInfo" })).includes("SECRET-LINE"), "keys=orderKB 로도 못 읽음");
g.post({ action: "set", key: "kb.chunks", value: [{ t: "학습", k: "학습", x: "KM-CHUNK-LINE" }] });
ok(!JSON.stringify(g.get({ api: "1", keys: "kb.chunks,kb.core" })).includes("KM-CHUNK-LINE") && !JSON.stringify(g.get({ api: "1" })).includes("KM-CHUNK-LINE"), "쿠리 학습 자료(kb.*)도 keys=로 못 읽음 (채팅에서는 씀)");
ok(/설정/.test(g.post({ action: "set", key: "orderKB", value: "덮어쓰기" }).error) && /설정/.test(g.post({ action: "merge", key: "orderKBInfo", patch: { n: 1 } }).error), "일반 저장으로 지식 못 바꿈");
r = g.post({ action: "kb", kk: "wrong-key-1", text: "가짜" });
ok(!r.ok && r.kbBad, "틀린 열쇠로 못 바꿈");
ok(g.post({ action: "kb", kk: "fake-test-key" }).ok && !g.post({ action: "kb", kk: "wrong-key-2" }).ok, "열쇠만 확인 (맞음·틀림)");
for (let i = 0; i < 12; i++) g.post({ action: "kb", kk: "wrong-key-x" + i });
ok(/10분/.test(g.post({ action: "kb", kk: "fake-test-key" }).error), "10번 넘게 틀리면 잠시 막음");
g.cache.kb_fail = "0";

// 채팅: 열쇠 없으면 지식 없이 (예전 그대로)
script = [(b) => ({ stop_reason: "end_turn", content: [{ type: "text", text: "모름" }] })];
r = g.post({ action: "chat", text: "미니양배추 shelf?" });
ok(r.ok && typeof calls[0].system === "string" && (calls[0].tools || []).map((t) => t.name).join() === "sales_lookup,menu_lookup,item_lookup,knowledge_search,calc,pickle_send,dev_request,claude_ask,remember,forget" && !calls[0].system.includes("Shelf Life 품목") && !calls[0].system.includes("[매뉴얼 지식]"), "열쇠 없는 폰: 매뉴얼 도구·지식 없음 (피클 보내기·수정 요청 도구만, 12/10·12/13)");
r = g.post({ action: "chat", text: "a", kk: "nope-nope" });
ok(!r.ok && r.kbBad && calls.length === 1, "틀린 열쇠: API 안 부르고 안내");

// 채팅: 열쇠 맞으면 도구로 찾아 답함
calls.length = 0;
script = [
  (b) => ({ stop_reason: "tool_use", content: [{ type: "text", text: "찾아볼게요" }, { type: "tool_use", id: "t1", name: "kb_search", input: { query: "미니양배추 shelf" } }, { type: "tool_use", id: "t2", name: "kb_read", input: { section: "입고 검수" } }] }),
  (b) => ({ stop_reason: "end_turn", model: "m", content: [{ type: "text", text: "**3일**이에요 (매뉴얼)" }] }),
];
r = g.post({ action: "chat", text: "미니양배추 며칠 써?", kk: "fake-test-key", ctx: "오늘 12/10" });
const c0 = calls[0], c1 = calls[1];
ok(r.ok && calls.length === 2, "도구 한 번 → 답 (API 2번)", JSON.stringify(r).slice(0, 200));
ok(Array.isArray(c0.system) && c0.system[0].text.includes("Shelf Life 품목 (2줄)") && !c0.system[0].text.includes("SECRET-LINE") && c0.system[1].text.includes("오늘 12/10") && c0.system[1].cache_control.type === "ephemeral", "system: 규칙+목차(내용 없음) · 앱 자료에 캐시 표시");
ok(c0.tools.map((t) => t.name).join() === "kb_search,kb_read,sales_lookup,menu_lookup,item_lookup,knowledge_search,calc,pickle_send,dev_request,claude_ask,remember,forget", "도구: 매뉴얼 찾기·읽기 + 피클 보내기 + 수정 요청(12/10·12/13)");
ok(c0.system[0].text.includes("[매뉴얼 지식]") && c0.system[0].text.includes("이름은 '쿠리'") && c0.system[1].text.includes("[매장 자료"), "이름 쿠리 · 매장 자료는 뒤 블록");
const tr = c1.messages.at(-1).content;
ok(c1.messages.at(-2).role === "assistant" && c1.messages.at(-2).content[1].id === "t1" && tr[0].tool_use_id === "t1" && /미니양배추.*3일/.test(tr[0].content) && /5℃ 이하/.test(tr[1].content), "찾은 줄·섹션을 tool_result로 돌려줌", JSON.stringify(tr).slice(0, 300));
const last = r.data.boardChat.msgs.at(-1);
ok(last.t.includes("3일") && last.kb === 2 && !JSON.stringify(r.data.boardChat).includes("찾아볼게요"), "답만 저장 (지식 찾은 횟수 표시)");

// 찾기 품질
const S = (q) => g.ctx.kbSearch_(KB, q);
ok(/갈릭스테이크[\s\S]*270g/.test(S("갈릭스테이크 정량")), "레시피 묶음은 정량 줄까지 같이");
ok(/Brussels/.test(S("brussels")) && /5℃/.test(S("입고 온도")), "영어 이름·여러 말");
ok(/없어요/.test(S("우주선")), "없으면 없다고");
ok(/290℃/.test(g.ctx.kbRead_(KB, "STEAK")) && /없어요/.test(g.ctx.kbRead_(KB, "없는섹션")), "섹션 읽기");

// 도구를 계속 부르면 4번 뒤 도구 없이 답하게
calls.length = 0;
script = [0, 1, 2, 3].map((i) => () => ({ stop_reason: "tool_use", content: [{ type: "tool_use", id: "x" + i, name: "kb_search", input: { query: "소스" } }] })).concat([(b) => ({ stop_reason: "end_turn", content: [{ type: "text", text: "끝" }] })]);
r = g.post({ action: "chat", text: "소스 전부", kk: "fake-test-key" });
ok(r.ok && calls.length === 5 && calls[4].tool_choice.type === "none" && !calls[3].tool_choice, "도구 4번까지 · 5번째는 tool_choice none", calls.length);

// 지식 지우기 (빈 글)
ok(g.post({ action: "kb", kk: "fake-test-key", text: "" }).data.orderKBInfo === null && !g.get({ api: "1" }).data.orderKBInfo, "빈 파일로 올리면 지식 지움");
