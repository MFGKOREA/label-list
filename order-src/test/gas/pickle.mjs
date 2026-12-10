// 12/10 KM "피클 클로드 API 연결"(서로 양방향): 피클 → 쿠리 질문, 쿠리 → 피클 우편함(pickleBox) · 가짜 Apps Script + 가짜 Claude API
// 사용: node order-src/test/gas/pickle.mjs
import { load } from "./sim.mjs";
const code = new URL("../../../apps-script/order/Code.gs", import.meta.url).pathname;
const g = load(code), ok = (c, m, x) => { console.log((c ? "✓ " : "✗ ") + m + (c || x === undefined ? "" : " :: " + x)); if (!c) process.exitCode = 1; };
g.props.CLAUDE_KEY = "sk-test";
const calls = []; let script = [];
g.ctx.__fetch = (u, o) => { const body = JSON.parse(o.payload); calls.push(body); const f = script.shift() || (() => ({ stop_reason: "end_turn", content: [{ type: "text", text: "결론: 테스트 답" }] })); const j = f(body); return { getResponseCode: () => 200, getContentText: () => JSON.stringify(j) }; };

// 1) 피클 → 쿠리
let r = g.post({ action: "chat", text: "오늘 매출 어때?", src: "pickle" });
let b = calls.at(-1);
ok(r.ok && r.data.reply === "결론: 테스트 답", "피클 질문 → 답(reply)을 바로 돌려줌", JSON.stringify(r).slice(0, 200));
ok(String(b.system).includes("[피클에게서 온 질문]") && /결론: …/.test(String(b.system)) && /고객 이름·연락처는 쓰지 않고/.test(String(b.system)), "피클 질문엔 답 모양(결론·근거·확인 필요)·고객 정보 금지를 system에");
{ const um = b.messages.at(-1); const ut = typeof um.content === "string" ? um.content : JSON.stringify(um.content); ok(um.role === "user" && ut.startsWith("오늘 매출 어때?") && /첫 줄 '결론: …'/.test(ut), "피클 질문 바로 뒤에도 답 모양 지시(시스템 지시만으론 평소 모양으로 답함)", ut.slice(0, 200)); }
ok(!(b.tools || []).some((t) => t.name === "pickle_send"), "피클이 물을 땐 pickle_send 도구 없음(답이 곧 피클에게 감)");
let chat = g.get({ api: "1", keys: "boardChat" }).data.boardChat.msgs;
ok(chat.length === 2 && chat[0].src === "pickle" && chat[0].t === "오늘 매출 어때?" && chat[1].r === "a" && !chat[1].src, "앱 쿠리 창에도 남음 · 질문에 src pickle(KM: 같이 남김)");

// 2) 앱 → 쿠리 → 피클
r = g.post({ action: "chat", text: "어제 매출?" });
b = calls.at(-1);
ok((b.tools || []).some((t) => t.name === "pickle_send") && !String(b.system).includes("[피클에게서 온 질문]"), "앱 질문엔 pickle_send 도구가 있음 · 피클 규칙은 없음");
script = [
  () => ({ stop_reason: "tool_use", content: [{ type: "text", text: "보낼게요" }, { type: "tool_use", id: "p1", name: "pickle_send", input: { kind: "승인 요청", text: "결론: 내일 새싹 발주 12 확정 필요\n근거: 앱 발주 칸 12/10 21:00\n확인 필요: KM 승인" } }] }),
  () => ({ stop_reason: "end_turn", content: [{ type: "text", text: "피클에게 보냈어요" }] }),
];
r = g.post({ action: "chat", text: "피클한테 새싹 발주 승인 받아 줘" });
const tr = calls.at(-1).messages.at(-1).content[0];
let box = g.get({ api: "1", keys: "pickleBox" }).data.pickleBox;
ok(r.ok && box && box.msgs.length === 1 && box.msgs[0].kind === "승인 요청" && /새싹 발주 12/.test(box.msgs[0].text) && box.msgs[0].from === "쿠리" && box.msgs[0].q === "피클한테 새싹 발주 승인 받아 줘" && box.msgs[0].done === false, "pickle_send → 시트 pickleBox 에 들어감", JSON.stringify(box));
ok(tr.type === "tool_result" && /피클 우편함에 넣음/.test(tr.content), "쿠리에게 넣었다고 알려 줌(tool_result)");
chat = r.data.boardChat.msgs;
ok(chat.at(-1).t === "피클에게 보냈어요" && chat.at(-1).pk === 1 && r.data.pk === 1, "쿠리 답에 pk 1 (앱 말풍선에 '피클에게 보냄')");
// dry 는 안 보냄
script = [() => ({ stop_reason: "tool_use", content: [{ type: "tool_use", id: "p2", name: "pickle_send", input: { kind: "알림", text: "시험" } }] }), () => ({ stop_reason: "end_turn", content: [{ type: "text", text: "ok" }] })];
r = g.post({ action: "chat", text: "피클한테 시험", dry: 1 });
ok(r.ok && g.get({ api: "1", keys: "pickleBox" }).data.pickleBox.msgs.length === 1 && r.data.pk === 0, "dry 질문은 피클에게 안 보냄");

// 3) 피클이 읽고 받았다고 표시
r = g.post({ action: "pickle", op: "list" });
const id = r.data.msgs[0] && r.data.msgs[0].id;
ok(r.ok && r.data.msgs.length === 1 && id, "피클: op list → 안 읽은 것");
r = g.post({ action: "pickle", op: "ack", ids: [id, "없는id"] });
ok(r.ok && r.data.acked === 1, "피클: op ack → 받았다고 표시(1개)");
ok(g.post({ action: "pickle", op: "list" }).data.msgs.length === 0 && g.post({ action: "pickle", op: "list", all: 1 }).data.msgs[0].done === true, "받은 것은 list 에서 빠짐(all 이면 보임)");
