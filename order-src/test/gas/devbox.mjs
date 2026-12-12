// 12/13 KM "쿠리도 발주앱 코드 수정가능하게": 쿠리가 "고쳐 줘"를 수정 요청(devBox)으로 접수 → 개발 담당이 읽고 상태를 적음 → 쿠리가 진행을 답함
// 사용: node order-src/test/gas/devbox.mjs
import { load } from "./sim.mjs";
const code = new URL("../../../apps-script/order/Code.gs", import.meta.url).pathname;
const g = load(code), ok = (c, m, x) => { console.log((c ? "✓ " : "✗ ") + m + (c || x === undefined ? "" : " :: " + x)); if (!c) process.exitCode = 1; };
g.props.CLAUDE_KEY = "sk-test";
const calls = [], gh = []; let script = [], ghCode = 204;
g.ctx.__fetch = (u, o) => { if (/api\.github\.com/.test(u)) { gh.push({ u: u, o: o, b: JSON.parse(o.payload) }); return { getResponseCode: () => ghCode, getContentText: () => "" }; } const body = JSON.parse(o.payload); calls.push(body); const f = script.shift() || (() => ({ stop_reason: "end_turn", content: [{ type: "text", text: "답" }] })); const j = f(body); return { getResponseCode: () => 200, getContentText: () => JSON.stringify(j) }; };
const box = () => (g.get({ api: "1", keys: "devBox" }).data.devBox || {});
const sysOf = (b) => (typeof b.system === "string" ? b.system : b.system.map((x) => x.text).join("\n"));
const useDev = (id, input) => () => ({ stop_reason: "tool_use", content: [{ type: "tool_use", id: id, name: "dev_request", input: input }] });
const REQ = { title: "GW 전송 칸 글자 크게", text: "발주 탭 GW 전송 칸의 상태 글이 작아서 안 보임 · 지금 11px · 14px 정도면 끝", kind: "화면" };

// 1) 도구·지시문
let r = g.post({ action: "chat", text: "오늘 뭐 시켜?" });
let b = calls.at(-1);
ok((b.tools || []).some((t) => t.name === "dev_request") && (b.tools || []).some((t) => t.name === "pickle_send"), "앱 질문엔 dev_request·pickle_send 도구가 같이 있음");
ok(/dev_request 도구를 부릅니다/.test(sysOf(b)) && /'고쳤다'고 하지 않습니다/.test(sysOf(b)) && /자동 수정 시작/.test(sysOf(b)) && !/당신은 읽고 답만 합니다/.test(sysOf(b)), "지시문: 접수만 하고 '고쳤다'고 하지 않음 · 예전 '읽고 답만' 문장은 없음");
g.post({ action: "chat", text: "매출 어때?", src: "pickle" });
ok(!(calls.at(-1).tools || []).some((t) => t.name === "dev_request"), "피클이 물을 땐 dev_request 없음");

// 2) 접수
script = [useDev("t1", REQ), () => ({ stop_reason: "end_turn", content: [{ type: "text", text: "수정 요청 1번으로 접수했어요" }] })];
r = g.post({ action: "chat", text: "GW 전송 칸 글자 좀 크게 고쳐 줘" });
let tr = calls.at(-1).messages.at(-1).content[0], bx = box();
ok(r.ok && bx.msgs && bx.msgs.length === 1 && bx.msgs[0].id === "d1" && bx.msgs[0].st === "new" && bx.msgs[0].from === "쿠리" && bx.msgs[0].kind === "화면" && bx.msgs[0].q === "GW 전송 칸 글자 좀 크게 고쳐 줘", "devBox 에 d1 · 상태 new · 묻는 사람 말(q) 같이", JSON.stringify(bx).slice(0, 300));
ok(tr.type === "tool_result" && /수정 요청 1번\(d1\)/.test(tr.content) && /접수만/.test(tr.content) && /KM 확인/.test(tr.content) && bx.msgs[0].auto === 0 && gh.length === 0, "열쇠 없는 폰: 접수만(auto 0) · GitHub 신호 없음", tr.content);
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
r = g.post({ action: "dev", op: "set", id: "d1", st: "ready", note: "고침 · 시험 통과 · KM 확인 기다림" });
ok(r.ok && r.data.msg.st === "ready" && r.data.msg.note && r.data.msg.upAt, "op set → 상태·글·시각");
ok(!g.post({ action: "dev", op: "set", id: "d1", st: "deployed" }).ok && !g.post({ action: "dev", op: "set", id: "d99", st: "done" }).ok, "없는 상태·없는 번호는 거절");
g.post({ action: "dev", op: "set", id: "d2", st: "done", note: "반영" });
ok(g.post({ action: "dev", op: "list" }).data.msgs.length === 1 && g.post({ action: "dev", op: "list", all: 1 }).data.msgs.length === 2, "done 은 list 에서 빠짐(all 이면 보임)");

// 6) 쿠리가 진행을 앎
g.post({ action: "chat", text: "수정 요청 어떻게 됐어?" });
const s = sysOf(calls.at(-1));
ok(/\[앱 수정 요청 · 쿠리가 접수한 것/.test(s) && /1번 GW 전송 칸 글자 크게 · 고침 · KM 확인 기다림\(고침 · 시험 통과/.test(s) && /2번 둘째 · 앱에 반영됨/.test(s), "매장 자료에 '앱 수정 요청' 줄(번호·제목·상태·글)", (s.match(/\[앱 수정 요청[^\n]*/) || [""])[0].slice(0, 300));

// 7) 공개 쓰기로 devBox 를 덮어쓰는 길은 그대로(다른 키처럼) — 쿠리 진행 줄은 읽기만 함
ok(g.post({ action: "dev", op: "nope" }).ok, "모르는 op 은 list 로(쓰기 없음)");

// 8) 자동 수정(12/13 KM "바로"): 지식 열쇠 폰 + GH_TOKEN → auto 1 · GitHub 신호
g.post({ action: "kb", text: "## 시험\n내용", kk: "열쇠1234", name: "t.txt" }); /* 첫 올림이 지식 열쇠를 정함 */
g.props.GH_TOKEN = "ghp_test";
script = [useDev("a1", { title: "프랩 탭 제목 굵게", text: "프랩 탭 맨 위 제목 글자를 굵게 · 지금 보통 굵기 · 굵게 보이면 끝", kind: "화면" }), () => ({ stop_reason: "end_turn", content: [{ type: "text", text: "고치기 시작했어요" }] })];
r = g.post({ action: "chat", text: "프랩 탭 제목 굵게 고쳐 줘", kk: "열쇠1234" });
let last = box().msgs.at(-1), tr2 = calls.at(-1).messages.at(-1).content[0].content;
ok(last.title === "프랩 탭 제목 굵게" && last.auto === 1 && last.st === "new", "열쇠 폰 요청은 auto 1", JSON.stringify(last));
ok(gh.length === 1 && /\/repos\/MFGKOREA\/label-list\/dispatches$/.test(gh[0].u) && gh[0].b.event_type === "kuri-dev" && gh[0].b.client_payload.id === last.id && /Bearer ghp_test/.test(gh[0].o.headers.Authorization), "GitHub 에 kuri-dev 신호(요청 번호 같이)", JSON.stringify(gh[0] && gh[0].b));
ok(/자동 수정 시작/.test(tr2) && /바로 반영/.test(tr2), "쿠리에게 '자동 수정 시작'", tr2);
ghCode = 401;
script = [useDev("a2", { title: "레시피 탭 검색칸 넓게", text: "레시피 탭 검색칸이 좁음 · 화면 폭 가득이면 끝", kind: "화면" }), () => ({ stop_reason: "end_turn", content: [{ type: "text", text: "ok" }] })];
g.props.DEV_MAX = "9";
g.post({ action: "chat", text: "레시피 검색칸 넓게 고쳐 줘", kk: "열쇠1234" });
ok(box().msgs.at(-1).auto === 1 && /자동 수정 대기/.test(calls.at(-1).messages.at(-1).content[0].content), "신호 실패 → '대기'(15분마다 러너가 가져감)");
ghCode = 204;
script = [useDev("a3", { title: "틀린 열쇠", text: "틀린 열쇠 폰 요청 열 글자 넘게", kind: "기능" }), () => ({ stop_reason: "end_turn", content: [{ type: "text", text: "ok" }] })];
const ghN = gh.length, boxN = box().msgs.length;
r = g.post({ action: "chat", text: "틀린 열쇠로 고쳐 줘", kk: "아님" });
ok(!r.ok && r.kbBad && box().msgs.length === boxN && gh.length === ghN, "틀린 열쇠 폰은 쿠리가 아예 안 받음(요청·신호 없음)");
delete g.props.DEV_MAX;

// 9) 러너 열쇠 · 공개 쓰기 막기
g.props.DEV_RUN_KEY = "rk-test";
ok(!g.post({ action: "dev", op: "set", id: "d1", st: "done" }).ok && !g.post({ action: "dev", op: "set", id: "d1", st: "done", rk: "x" }).ok, "DEV_RUN_KEY 가 있으면 열쇠 없이·틀린 열쇠로 상태 못 적음");
r = g.post({ action: "dev", op: "set", id: last.id, st: "done", note: "앱 반영", rk: "rk-test", commit: "abc1234" });
ok(r.ok && r.data.msg.st === "done" && r.data.msg.commit === "abc1234", "맞는 열쇠 → done · 커밋 번호");
ok(g.post({ action: "dev", op: "set", id: "d1", st: "fail", rk: "rk-test" }).ok, "fail 상태도 있음");
delete g.props.DEV_RUN_KEY;
const before = JSON.stringify(box());
r = g.post({ action: "set", key: "devBox", value: { msgs: [{ id: "d999", st: "new", auto: 1, title: "x", text: "가짜 자동 요청" }] } });
ok(!r.ok && JSON.stringify(box()) === before, "공개 set 으로 devBox 못 씀", JSON.stringify(r).slice(0, 120));
r = g.post({ action: "merge", key: "devBox", patch: { n: 0 } });
ok(!r.ok && JSON.stringify(box()) === before, "공개 merge 로도 못 씀");
