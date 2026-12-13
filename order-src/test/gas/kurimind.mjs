// 12/13 KM "쿠리를 초특급 인텔리 AI로": 두뇌 두 단계 · 찾아보는 도구(매출·메뉴·품목·학습 자료) · 계산기 · 기억 · 깊은 두뇌 실패 때 빠른 두뇌로
// 사용: node order-src/test/gas/kurimind.mjs
import { load } from "./sim.mjs";
const code = new URL("../../../apps-script/order/Code.gs", import.meta.url).pathname;
console.error = () => {}; /* 일부러 낸 연결 실패 기록은 숨김 */
const g = load(code), ok = (c, m, x) => { console.log((c ? "✓ " : "✗ ") + m + (c || x === undefined ? "" : " :: " + x)); if (!c) process.exitCode = 1; };
g.props.CLAUDE_KEY = "sk-test";
const calls = []; let script = [], boom = 0;
g.ctx.__fetch = (u, o) => {
  const body = JSON.parse(o.payload); calls.push(body);
  if (boom > 0) { boom--; throw new Error("Timeout"); }
  const f = script.shift() || (() => ({ stop_reason: "end_turn", content: [{ type: "text", text: "답" }] })); const j = f(body);
  return { getResponseCode: () => 200, getContentText: () => JSON.stringify(j) };
};
const sysOf = (b) => (typeof b.system === "string" ? b.system : b.system.map((x) => x.text).join("\n"));
const use = (name, input, id) => () => ({ stop_reason: "tool_use", content: [{ type: "thinking", thinking: "", signature: "s" }, { type: "tool_use", id: id || "t" + Math.random(), name, input }] });
const end = (t) => () => ({ stop_reason: "end_turn", content: [{ type: "text", text: t || "끝" }] });
const lastResult = () => calls.at(-1).messages.at(-1).content.find((c) => c.type === "tool_result").content;
const D = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), T = D(0);

// 1) 두뇌 고르기
g.post({ action: "chat", text: "오늘 그로스 몇이야" });
let b = calls.at(-1);
ok(b.model === "claude-sonnet-5-5" && b.thinking && b.thinking.type === "between_tools" && b.output_config.effort === "low" && b.max_tokens === 8000 && typeof b.system === "string", "쉬운 조회 → 빠른 두뇌(Sonnet 5.5 · 생각 끔 · low)");
g.post({ action: "chat", text: "지난주보다 왜 매출이 떨어졌어?" });
b = calls.at(-1);
ok(b.model === "claude-opus-5-5" && !("thinking" in b) && b.output_config.effort === "high" && b.max_tokens === 16000 && Array.isArray(b.system) && b.system.at(-1).cache_control, "'왜' 질문 → 깊은 두뇌");
for (const q of ["토마토라구 1오더 레시피", "근데 그거 틀렸잖아", "12월 평균 객단가 알려줘", "미니양배추 다음 주 계획 세워 줘"]) { g.post({ action: "chat", text: q }); ok(calls.at(-1).model === "claude-opus-5-5", "깊은 두뇌: " + q); }
g.post({ action: "chat", text: "이거 뭐야", imgs: [{ t: "image/jpeg", d: "AAAA" }] });
ok(calls.at(-1).model === "claude-opus-5-5", "사진 질문 → 깊은 두뇌");
g.post({ action: "chat", text: "내일 입고 리스트" }); ok(calls.at(-1).model === "claude-sonnet-5-5", "짧은 조회는 빠른 두뇌: 내일 입고 리스트");
g.props.CHAT_BRAIN = "fast"; g.post({ action: "chat", text: "왜 그래?" }); ok(calls.at(-1).model === "claude-sonnet-5-5", "CHAT_BRAIN=fast 면 늘 빠른 두뇌");
g.props.CHAT_BRAIN = "deep"; g.post({ action: "chat", text: "안녕" }); ok(calls.at(-1).model === "claude-opus-5-5", "CHAT_BRAIN=deep 면 늘 깊은 두뇌"); delete g.props.CHAT_BRAIN;
g.props.CHAT_DEEP_MODEL = "claude-fable-5-1"; g.props.CHAT_DEEP_EFFORT = "medium"; g.post({ action: "chat", text: "왜?" });
ok(calls.at(-1).model === "claude-fable-5-1" && calls.at(-1).output_config.effort === "medium", "깊은 두뇌 모델·노력은 속성으로 바꿈"); delete g.props.CHAT_DEEP_MODEL; delete g.props.CHAT_DEEP_EFFORT;
let r = g.post({ action: "chat", text: "안녕", dry: 1, brain: "deep", effort: "medium" });
ok(calls.at(-1).model === "claude-opus-5-5" && calls.at(-1).output_config.effort === "medium" && r.data.br === "deep" && typeof r.data.sec === "number", "시험(dry)은 두뇌·노력을 골라 볼 수 있음 · 답에 br·sec");
r = g.post({ action: "chat", text: "왜?", brain: "fast" });
ok(calls.at(-1).model === "claude-opus-5-5", "dry 가 아니면 brain 값을 무시");
ok(r.data.boardChat.msgs.at(-1).bd === 1, "깊은 두뇌 답은 저장 때 bd 1 (앱 '깊게 생각함')");

// 2) 도구 목록
b = calls.at(-1);
ok(["sales_lookup", "menu_lookup", "item_lookup", "knowledge_search", "calc", "remember", "forget", "claude_ask"].every((n) => b.tools.some((t) => t.name === n)), "앱 질문: 찾아보는 도구 5개 + 기억 2개 + 기존 도구");
g.post({ action: "chat", text: "오늘 매출", src: "pickle" });
ok(calls.at(-1).tools.some((t) => t.name === "sales_lookup") && !calls.at(-1).tools.some((t) => t.name === "remember" || t.name === "pickle_send"), "피클 질문: 찾아보는 도구는 있고 기억·피클 보내기는 없음");
ok(/생각하는 법/.test(sysOf(b)) && /calc 로 합니다/.test(sysOf(b)) && /원문에 그대로 있는 숫자만/.test(sysOf(b)) && /포캐스트/.test(sysOf(b)) && !/\[앞으로 7일 점장 예상\]/.test(sysOf(b)), "지시문: 생각하는 법 · 계산은 calc · 레시피는 원문 숫자만 · '포캐스트'");

// 3) 계산기
script = [use("calc", { expr: "판매: 23\n분량: 0.32\n총량: 판매*분량\n팩: ceil(총량/2.5)\n30% 할인: 18000*(1-30%)\nround(10/3, 2)\n1/0\n몰라(2)" }), end()];
g.post({ action: "chat", text: "계산해 줘" });
let res = lastResult();
ok(/총량 = 7\.36/.test(res) && /팩 = 3/.test(res) && /30% 할인 = 12,600/.test(res) && /round\(10\/3, 2\) = 3\.33/.test(res), "calc: 이름 붙인 줄 · 앞 줄 값 쓰기 · ceil · % · round", res);
ok(/1\/0 → 계산 못 함: 0으로 나눔/.test(res) && /몰라\(2\) → 계산 못 함: 모르는 함수/.test(res), "calc: 0 나누기·모르는 함수는 이유를 알려 줌", res);
ok(g.ctx.calc_("sum(1,2,3)+avg(2,4)*2^2") === "sum(1,2,3)+avg(2,4)*2^2 = 18" && g.ctx.calc_("-3+-(2)") === "-3+-(2) = -5" && g.ctx.calc_("1234567.891") === "1234567.891 = 1,234,567.891", "calc: 함수·거듭제곱·음수·천 단위 표시");
ok(/계산 못 함/.test(g.ctx.calc_("alert(1)")) && /계산 못 함/.test(g.ctx.calc_("this.constructor")), "calc: 코드처럼 생긴 글은 못 돌림(eval 안 씀)");

// 4) 매출 기록
const fc = {}; fc[D(-2)] = { act: "18119434", fc: "15000000", net: "16000000", total: "16500000" }; fc[D(-1)] = { act: "12000000", fc: "14000000" }; fc[D(-9)] = { act: "9000000", fc: "9000000" };
g.post({ action: "set", key: "forecast", value: fc });
g.post({ action: "set", key: "setDay." + D(-2), value: { cust: 437 } });
g.post({ action: "set", key: "setDay." + D(-1), value: { cust: 300 } });
script = [use("sales_lookup", { from: D(-2), to: D(-1) }), end()];
g.post({ action: "chat", text: "어제 그제 매출" });
res = lastResult();
ok(/Gross 18,119,434 · 포캐스트 15,000,000 \(\+20\.8%\) · 순매출 16,000,000 · Total Sales 16,500,000 · 객수 437/.test(res), "sales_lookup: 날짜마다 Gross·포캐스트(차이 %)·순매출·TS·객수", res.slice(0, 300));
ok(/2일 합계 30,119,434 · 하루 평균 15,059,717/.test(res) && /객단가\(Gross ÷ 객수\) 40,868/.test(res) && /포캐스트 오차.*평균 17\.5%/.test(res), "sales_lookup: 합계·평균·객단가·포캐스트 오차는 코드가 계산", res.split("\n").slice(-6).join(" / "));
script = [use("sales_lookup", { from: "어제", to: "" }), end()]; g.post({ action: "chat", text: "매출" });
ok(/YYYY-MM-DD/.test(lastResult()), "sales_lookup: 날짜 모양이 틀리면 안내");

// 5) 메뉴 판매
g.post({ action: "set", key: "menuDay." + D(-2), value: { rows: [{ c: "스테이크", m: "채끝 스테이크", s: "채끝", q: 10 }, { c: "파스타", m: "로제 파스타", s: "로제", q: 30 }, { c: "스테이크", m: "등심 스테이크", s: "등심", q: 4 }] } });
g.post({ action: "set", key: "menuDay." + D(-1), value: { rows: [{ c: "스테이크", m: "채끝 스테이크", s: "채끝", q: 5 }] } });
script = [use("menu_lookup", { from: D(-2), to: D(-1), find: "스테이크" }), end()]; g.post({ action: "chat", text: "스테이크 몇 개 팔렸어" });
res = lastResult();
ok(/2일 합계/.test(res) && /채끝 스테이크\(채끝\) 15/.test(res) && /등심 스테이크\(등심\) 4/.test(res) && !/로제/.test(res) && /합계 2개 메뉴 · 19개/.test(res), "menu_lookup: 범위 합계 · 낱말로 거름 · 많은 순", res);
script = [use("menu_lookup", { from: D(-30) }), end()]; g.post({ action: "chat", text: "메뉴" });
ok(/기록이 없음/.test(lastResult()), "menu_lookup: 기록 없는 날은 없다고");

// 6) 품목 기록
g.post({ action: "set", key: "master.order", value: { rows: [{ name: "미니양배추500g", code: "340000111" }, { name: "미니파프리카", code: "340000222" }] } });
g.post({ action: "set", key: "input." + D(-3), value: { "미니양배추500g": { s: "2", o: "6", r: 7, t: "x" } } });
g.post({ action: "set", key: "misOrder." + D(-3), value: { rows: [{ code: "340000111", name: "미니양배추(새싹)", qty: 6, unit: "PK", deliv: D(-1) }] } });
g.post({ action: "set", key: "misRecv." + D(-1), value: { rows: [{ code: "340000111", name: "미니양배추(새싹)", qty: 6, unit: "PK" }, { code: "999", name: "다른것", qty: 1 }] } });
g.post({ action: "set", key: "soldout." + D(-2), value: { _at: { "미니양배추500g": 1 } } });
script = [use("item_lookup", { name: "미니 양배추", days: 7 }), end()]; g.post({ action: "chat", text: "미니양배추 왜 모자랐어" });
res = lastResult();
ok(/품목 기록 · 미니양배추500g · 코드 340000111/.test(res) && /센 재고 2 · 발주 넣음 6 · 앱 추천 7 · MIS 발주 6PK\(입고/.test(res) && /MIS 입고 6PK/.test(res) && /품절 기록/.test(res) && !/다른것/.test(res), "item_lookup: 띄어 쓴 이름도 찾음 · 센 재고·발주·추천 · MIS 발주·입고는 코드로 맞춤 · 품절", res);
script = [use("item_lookup", { name: "미니" }), end()]; g.post({ action: "chat", text: "미니" });
ok(/다른 후보: /.test(lastResult()), "item_lookup: 여러 개 맞으면 후보도");
script = [use("item_lookup", { name: "없는품목이름" }), end()]; g.post({ action: "chat", text: "x" });
ok(/맞는 발주 품목이 없음/.test(lastResult()), "item_lookup: 없으면 없다고");

// 7) 학습 자료 찾기
g.post({ action: "set", key: "kb.chunks", value: [{ t: "4-7 리가토니 라구", k: "리가토니|라구|ragu|4-7", x: "■ 4-7 리가토니 라구\n토마토 라구 소스 300cc(320g)" }, { t: "감자 수프", k: "감자|수프", x: "■ 감자 수프 200g" }] });
script = [use("knowledge_search", { query: "라구 1오더" }), end()]; g.post({ action: "chat", text: "라구 1오더 분량" });
res = lastResult();
ok(/300cc\(320g\)/.test(res) && !/감자 수프/.test(res), "knowledge_search: 맞는 조각 원문을 돌려줌", res);
script = [use("knowledge_search", { query: "zzzz" }), end()]; g.post({ action: "chat", text: "레시피" });
ok(/못 찾음/.test(lastResult()), "knowledge_search: 없으면 못 찾음(지어내지 말라는 안내)");

// 8) 기억
script = [use("remember", { text: "점장 예상 대신 '포캐스트'라고 부른다" }), end("기억할게요")];
r = g.post({ action: "chat", text: "앞으로 점장예상 말고 포캐스트라고 해" });
let km = g.get({ api: "1", keys: "kuriMem" }).data.kuriMem;
ok(km && km.items.length === 1 && km.items[0].id === "m1" && /포캐스트/.test(km.items[0].t) && r.data.boardChat.msgs.at(-1).mm === 1, "remember → kuriMem m1 · 답에 mm", JSON.stringify(km));
g.post({ action: "chat", text: "안녕" });
ok(/\[쿠리 기억/.test(sysOf(calls.at(-1))) && /- m1 \([^)]+\) 점장 예상 대신 '포캐스트'라고 부른다/.test(sysOf(calls.at(-1))), "다음 질문 지시문에 [쿠리 기억] 줄");
script = [use("remember", { text: "점장 예상 대신 '포캐스트'라고 부른다" }), end()]; g.post({ action: "chat", text: "기억해" });
ok(g.get({ api: "1", keys: "kuriMem" }).data.kuriMem.items.length === 1 && /이미 기억/.test(lastResult()), "같은 말은 두 번 안 남김");
script = [use("remember", { text: "비밀번호는 1234" }), end()]; g.post({ action: "chat", text: "기억해" });
ok(/못 함/.test(lastResult()) && g.get({ api: "1", keys: "kuriMem" }).data.kuriMem.items.length === 1, "비밀번호는 기억 안 함");
script = [use("remember", { text: "시험 기억 문장입니다" }), end()]; g.post({ action: "chat", text: "기억해", dry: 1 });
ok(g.get({ api: "1", keys: "kuriMem" }).data.kuriMem.items.length === 1 && /시험이라 기억하지 않음/.test(lastResult()), "dry 는 기억 안 함");
ok(!g.post({ action: "set", key: "kuriMem", value: { items: [] } }).ok && !g.post({ action: "merge", key: "kuriMem", patch: { n: 0 } }).ok && g.get({ api: "1", keys: "kuriMem" }).data.kuriMem.items.length === 1, "공개 set·merge 로 kuriMem 못 씀");
g.props.CHAT_MAX = "999";
for (let i = 0; i < 45; i++) { script = [use("remember", { text: "기억 문장 번호 " + i }), end()]; g.post({ action: "chat", text: "기억해 " + i }); }
km = g.get({ api: "1", keys: "kuriMem" }).data.kuriMem;
ok(km.items.length === 40 && km.items.at(-1).t === "기억 문장 번호 44" && km.n === 46, "기억은 40개까지(오래된 것부터 빠짐)");
script = [use("forget", { id: km.items.at(-1).id }), end()]; g.post({ action: "chat", text: "그거 잊어" });
ok(g.get({ api: "1", keys: "kuriMem" }).data.kuriMem.items.length === 39 && /지움/.test(lastResult()), "forget → 지움");
script = [use("forget", { id: "m999" }), end()]; g.post({ action: "chat", text: "잊어" });
ok(/그런 기억이 없어요/.test(lastResult()), "없는 기억은 못 지운다고");

// 9) 깊은 두뇌 실패 → 빠른 두뇌로 한 번 더
boom = 1; script = [end("빠른 두뇌 답")];
r = g.post({ action: "chat", text: "왜 이렇게 됐어?", dry: 1 });
ok(r.ok && r.data.reply === "빠른 두뇌 답" && r.data.fb === 1 && r.data.br === "fast" && calls.at(-2).model === "claude-opus-5-5" && calls.at(-1).model === "claude-sonnet-5-5" && calls.at(-1).thinking.type === "between_tools" && calls.at(-1).max_tokens === 8000, "깊은 두뇌 연결 실패 → 빠른 두뇌로 다시(답 받음 · fb 1)");
boom = 1; script = [use("calc", { expr: "1+1" }), end("둘째 판 빠른 답")];
// 첫 판은 성공(도구 부름) → 둘째 판 실패 → 빠른 두뇌로, 앞 생각 블록은 뺌
let n0 = calls.length; boom = 0; script = [use("calc", { expr: "1+1" })];
const orig = g.ctx.__fetch; let k2 = 0;
g.ctx.__fetch = (u, o) => { k2++; if (k2 === 2) { calls.push(JSON.parse(o.payload)); throw new Error("Timeout"); } return orig(u, o); };
script = [use("calc", { expr: "1+1" }), end("둘째 판 빠른 답")];
r = g.post({ action: "chat", text: "왜 그래?", dry: 1 });
g.ctx.__fetch = orig;
const fbCall = calls.at(-1);
ok(r.ok && r.data.reply === "둘째 판 빠른 답" && r.data.fb === 1 && fbCall.model === "claude-sonnet-5-5" && fbCall.messages.filter((m) => m.role === "assistant").every((m) => !Array.isArray(m.content) || !m.content.some((c) => c.type === "thinking")), "도구 부른 뒤 실패해도 빠른 두뇌로 이어 감(앞 생각 블록은 뺌)");

// 10) 도구 판 수 한도
g.props.CHAT_MAX = "9999";
script = Array.from({ length: 10 }, () => (body) => (body.tool_choice && body.tool_choice.type === "none" ? end("도구 없이 답")() : use("calc", { expr: "1+1" })()));
r = g.post({ action: "chat", text: "왜?", dry: 1 });
const deepRounds = calls.slice(-7);
ok(deepRounds.at(-1).tool_choice && deepRounds.at(-1).tool_choice.type === "none" && r.ok && r.data.reply === "도구 없이 답" && r.data.tl.length === 6, "깊은 두뇌: 도구 6번까지 · 그다음 판은 도구 없이 답하게", JSON.stringify(r.data.tl));
script = Array.from({ length: 10 }, () => (body) => (body.tool_choice && body.tool_choice.type === "none" ? end("빠른 답")() : use("calc", { expr: "1+1" })()));
r = g.post({ action: "chat", text: "안녕", dry: 1 });
ok(r.ok && r.data.br === "fast" && r.data.tl.length === 4, "빠른 두뇌: 도구 4번까지(예전과 같음) · 그다음 판은 답", JSON.stringify(r.data.tl));
script = [];
