// 12/13 KM "쿠리도 발주앱 코드 수정가능하게": 쿠리가 "고쳐 줘"를 수정 요청(devBox)으로 접수 → 개발 담당이 읽고 상태를 적음 → 쿠리가 진행을 답함
// 사용: node order-src/test/gas/devbox.mjs
import { load } from "./sim.mjs";
const code = new URL("../../../apps-script/order/Code.gs", import.meta.url).pathname;
const g = load(code), ok = (c, m, x) => { console.log((c ? "✓ " : "✗ ") + m + (c || x === undefined ? "" : " :: " + x)); if (!c) process.exitCode = 1; };
g.props.CLAUDE_KEY = "sk-test";
const calls = []; let script = [];
g.ctx.__fetch = (u, o) => { const body = JSON.parse(o.payload); calls.push(body); const f = script.shift() || (() => ({ stop_reason: "end_turn", content: [{ type: "text", text: "답" }] })); const j = f(body); return { getResponseCode: () => 200, getContentText: () => JSON.stringify(j) }; };
const box = () => (g.get({ api: "1", keys: "devBox" }).data.devBox || {});
const sysOf = (b) => (typeof b.system === "string" ? b.system : b.system.map((x) => x.text).join("\n"));
const useDev = (id, input) => () => ({ stop_reason: "tool_use", content: [{ type: "tool_use", id: id, name: "dev_request", input: input }] });
const REQ = { title: "GW 전송 칸 글자 크게", text: "발주 탭 GW 전송 칸의 상태 글이 작아서 안 보임 · 지금 11px · 14px 정도면 끝", kind: "화면" };

// 1) 도구·지시문
let r = g.post({ action: "chat", text: "오늘 뭐 시켜?" });
let b = calls.at(-1);
ok((b.tools || []).some((t) => t.name === "dev_request") && (b.tools || []).some((t) => t.name === "pickle_send"), "앱 질문엔 dev_request·pickle_send 도구가 같이 있음");
ok(/dev_request 도구로 수정 요청을 접수/.test(sysOf(b)) && /'고쳤다'고 하지 않고/.test(sysOf(b)) && !/당신은 읽고 답만 합니다/.test(sysOf(b)), "지시문: 접수만 하고 '고쳤다'고 하지 않음 · 예전 '읽고 답만' 문장은 없음");
g.post({ action: "chat", text: "매출 어때?", src: "pickle" });
ok(!(calls.at(-1).tools || []).some((t) => t.name === "dev_request"), "피클이 물을 땐 dev_request 없음");

// 2) 접수
script = [useDev("t1", REQ), () => ({ stop_reason: "end_turn", content: [{ type: "text", text: "수정 요청 1번으로 접수했어요" }] })];
r = g.post({ action: "chat", text: "GW 전송 칸 글자 좀 크게 고쳐 줘" });
let tr = calls.at(-1).messages.at(-1).content[0], bx = box();
ok(r.ok && bx.msgs && bx.msgs.length === 1 && bx.msgs[0].id === "d1" && bx.msgs[0].st === "new" && bx.msgs[0].from === "쿠리" && bx.msgs[0].kind === "화면" && bx.msgs[0].q === "GW 전송 칸 글자 좀 크게 고쳐 줘", "devBox 에 d1 · 상태 new · 묻는 사람 말(q) 같이", JSON.stringify(bx).slice(0, 300));
ok(tr.type === "tool_result" && /수정 요청 1번\(d1\)으로 접수함/.test(tr.content) && /클로드에게 보냄/.test(tr.content) && /KM이 승인하면/.test(tr.content) && /바로 바뀌지는 않음/.test(tr.content), "쿠리에게 번호 · 클로드에게 보냄 · KM 승인 뒤 반영이라고 돌려줌", tr.content);
ok(r.data.dv === 1 && r.data.boardChat.msgs.at(-1).dv === 1, "답에 dv 1 (앱 말풍선 '앱 수정 요청 접수')");

// 3) 같은 제목은 다시 안 만듦 · 빈 요청 거절 · dry 는 안 넣음
script = [useDev("t2", REQ), () => ({ stop_reason: "end_turn", content: [{ type: "text", text: "이미 있어요" }] })];
g.post({ action: "chat", text: "그거 다시 접수해" });
ok(box().msgs.length === 1 && /이미 접수돼 있음/.test(calls.at(-1).messages.at(-1).content[0].content), "같은 제목(아직 new)은 새로 안 만들고 같은 번호");
script = [useDev("t3", { title: "", text: "짧", kind: "기능" }), () => ({ stop_reason: "end_turn", content: [{ type: "text", text: "다시" }] })];
r = g.post({ action: "chat", text: "고쳐" });
ok(box().msgs.length === 1 && /접수하지 못함/.test(calls.at(-1).messages.at(-1).content[0].content) && !r.data.dv, "제목·내용 없으면 접수 안 함");
script = [useDev("t4", { title: "시험", text: "시험 요청입니다 열 글자 넘게", kind: "기능" }), () => ({ stop_reason: "end_turn", content: [{ type: "text", text: "ok" }] })];
r = g.post({ action: "chat", text: "시험", dry: 1 });
ok(box().msgs.length === 1 && r.data.dv === 0 && r.data.dvTry === 1, "dry 질문은 접수 안 함(dvTry 로만 셈)");

// 4) 하루 한도
g.props.DEV_MAX = "2";
script = [useDev("t5", { title: "둘째", text: "둘째 요청 내용입니다 열 글자", kind: "기능" }), () => ({ stop_reason: "end_turn", content: [{ type: "text", text: "ok" }] })];
g.post({ action: "chat", text: "둘째 고쳐 줘" });
script = [useDev("t6", { title: "셋째", text: "셋째 요청 내용입니다 열 글자", kind: "기능" }), () => ({ stop_reason: "end_turn", content: [{ type: "text", text: "ok" }] })];
g.post({ action: "chat", text: "셋째 고쳐 줘" });
ok(box().msgs.length === 2 && /오늘 수정 요청 2건을 다 받았어요/.test(calls.at(-1).messages.at(-1).content[0].content), "하루 DEV_MAX 건까지");
delete g.props.DEV_MAX;

// 5) 개발 담당: 읽기·상태 적기
r = g.post({ action: "dev", op: "list" });
ok(r.ok && r.data.msgs.length === 2, "op list → 열린 요청 2개");
ok(g.post({ action: "dev", op: "set", id: "d1", st: "wait", note: "클로드가 봄 · KM 승인 기다림" }).ok, "wait(클로드가 봄 · KM 승인 기다림) 상태");
r = g.post({ action: "dev", op: "set", id: "d1", st: "ready", note: "고침 · 시험 통과 · KM 확인 기다림" });
ok(r.ok && r.data.msg.st === "ready" && r.data.msg.note && r.data.msg.upAt, "op set → 상태·글·시각");
ok(!g.post({ action: "dev", op: "set", id: "d1", st: "deployed" }).ok && !g.post({ action: "dev", op: "set", id: "d99", st: "done" }).ok, "없는 상태·없는 번호는 거절");
g.post({ action: "dev", op: "set", id: "d2", st: "done", note: "반영" });
ok(g.post({ action: "dev", op: "list" }).data.msgs.length === 1 && g.post({ action: "dev", op: "list", all: 1 }).data.msgs.length === 2, "done 은 list 에서 빠짐(all 이면 보임)");

// 6) 쿠리가 진행을 앎
g.post({ action: "chat", text: "수정 요청 어떻게 됐어?" });
const s = sysOf(calls.at(-1));
ok(/\[앱 수정 요청 · 쿠리가 접수한 것/.test(s) && /1번 GW 전송 칸 글자 크게 · 고침 · KM 배포 확인 기다림\(고침 · 시험 통과/.test(s) && /2번 둘째 · 앱에 반영됨/.test(s), "매장 자료에 '앱 수정 요청' 줄(번호·제목·상태·글)", (s.match(/\[앱 수정 요청[^\n]*/) || [""])[0].slice(0, 300));

// 7) 공개 쓰기로 devBox 를 덮어쓰는 길은 그대로(다른 키처럼) — 쿠리 진행 줄은 읽기만 함
ok(g.post({ action: "dev", op: "nope" }).ok, "모르는 op 은 list 로(쓰기 없음)");

// 8) 공개 쓰기로 devBox 를 덮어쓰지 못함
const before = JSON.stringify(box());
let w = g.post({ action: "set", key: "devBox", value: { msgs: [] } });
ok(!w.ok && JSON.stringify(box()) === before, "공개 set 으로 devBox 못 씀");
w = g.post({ action: "merge", key: "devBox", patch: { n: 0 } });
ok(!w.ok && JSON.stringify(box()) === before, "공개 merge 로도 못 씀");

// 9) 12/13 KM "쿠리랑 클로드 듀엣 · 주고받는 대화": 쿠리 → claude_ask → devBox(질문) → 클로드 op reply → 쿠리 창에 '클로드' 답
const useAsk = (id, text) => () => ({ stop_reason: "tool_use", content: [{ type: "tool_use", id: id, name: "claude_ask", input: { text: text } }] });
g.post({ action: "chat", text: "안녕" });
ok((calls.at(-1).tools || []).some((t) => t.name === "claude_ask") && /클로드와 주고받기/.test(sysOf(calls.at(-1))), "앱 질문엔 claude_ask 도구 · 지시문에 주고받기 규칙");
script = [useAsk("a1", "라인체크 알림이 일요일에도 오는 이유를 알려 주세요"), () => ({ stop_reason: "end_turn", content: [{ type: "text", text: "클로드에게 보냈어요" }] })];
r = g.post({ action: "chat", text: "클로드한테 라인체크 알림 왜 일요일에도 오는지 물어봐 줘" });
tr = calls.at(-1).messages.at(-1).content[0];
const qm = box().msgs.find((m) => m.kind === "질문");
ok(qm && qm.st === "new" && /^질문: 라인체크/.test(qm.title) && /일요일에도/.test(qm.text), "devBox 에 kind 질문 · 상태 new", JSON.stringify(qm));
ok(/클로드에게 보냄\(d\d+\)/.test(tr.content) && /1시간 안/.test(tr.content), "쿠리에게 '보냄 · 보통 1시간 안' 돌려줌", tr.content);
ok(r.data.ck === 1 && r.data.boardChat.msgs.at(-1).ck === 1, "답에 ck 1 (앱 말풍선 '클로드에게 보냄')");
script = [useAsk("a2", "시험 질문입니다"), () => ({ stop_reason: "end_turn", content: [{ type: "text", text: "ok" }] })];
const nBefore = box().msgs.length;
r = g.post({ action: "chat", text: "시험", dry: 1 });
ok(box().msgs.length === nBefore && /시험이라 보내지 않음/.test(calls.at(-1).messages.at(-1).content[0].content) && !r.data.ck, "dry 는 보내지 않음");
// 클로드 답
ok(!g.post({ action: "dev", op: "reply", id: qm.id }).ok && !g.post({ action: "dev", op: "reply", id: "d99", text: "답" }).ok, "글 없거나 없는 번호면 답 거절");
r = g.post({ action: "dev", op: "reply", id: qm.id, text: "수원은 일요일도 영업이라 일요일 알림을 켜 둠(11/28 결정)" });
const bc = g.get({ api: "1", keys: "boardChat" }).data.boardChat.msgs, last = bc.at(-1);
ok(r.ok && r.data.msg.st === "ans" && last.r === "a" && last.src === "claude" && last.re === qm.id && /일요일도 영업/.test(last.t), "reply → 상태 ans · 쿠리 창(boardChat)에 src claude 답", JSON.stringify(last));
// 다음 질문 때 쿠리가 클로드 답을 앎(이력에 표시)
g.post({ action: "chat", text: "클로드가 뭐래?" });
const hist = calls.at(-1).messages.map((m) => (typeof m.content === "string" ? m.content : JSON.stringify(m.content))).join("\n");
ok(/\(클로드가 쓴 답 · 쿠리 아님\) 수원은 일요일도 영업/.test(hist), "다음 질문 이력에 '클로드가 쓴 답' 표시로 들어감");
// 수정 요청에 reply 하면 상태는 그대로
r = g.post({ action: "dev", op: "reply", id: "d1", text: "글자 크기 14px 로 고칠 계획 · KM 승인 기다림" });
ok(r.ok && r.data.msg.st === "ready", "수정 요청(질문 아님)에 답하면 상태는 그대로");
