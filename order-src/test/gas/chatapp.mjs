// 쿠리 발주앱 안내(order-src/kuri/app-guide.md → Code.gs APP_MAP · APP_KB) 시험: 가짜 Apps Script + 가짜 Claude API
//  ① Code.gs 가 안내 글과 같은가 ② 질문에 맞는 칸이 골라지나 ③ 값만 묻는 질문에는 짧게 ④ 쿠리에게 가는 글에 지도·칸이 들어가나 ⑤ 안내에 쓴 버튼·화면 이름이 앱에 있나
// 사용: node order-src/test/gas/chatapp.mjs
import fs from "fs";
import { execFileSync } from "child_process";
import { load } from "./sim.mjs";
const root = new URL("../../../", import.meta.url).pathname, code = root + "apps-script/order/Code.gs";
const g = load(code), ok = (c, m, x) => { console.log((c ? "✓ " : "✗ ") + m + (c || x === undefined ? "" : " :: " + x)); if (!c) process.exitCode = 1; };

// ① 안내 글 ↔ Code.gs
let chk = ""; try { chk = execFileSync("python3", [root + "tools/kuri_appkb.py", "--check"], { encoding: "utf8" }); } catch (e) { chk = "다름: " + (e.stdout || e.message); }
ok(/^같음/.test(chk), "Code.gs 의 APP_MAP · APP_KB = 안내 글", chk.trim());

// ② 질문 → 칸 (첫 칸, 또는 앞 n칸 안)
const pick = (q, prev) => g.ctx.appPick_(q, prev || ""), titles = (s) => (s.match(/^■ .+$/gm) || []).map((x) => x.slice(2));
const CASES = [
  ["사전발주 어떻게 켜?", "사전발주", 1], ["야채 사용기한 지난 거 어디서 봐?", "야채 입고일", 1], ["GW 전송이 안 돼", "GW 전송이 안 될 때", 2],
  ["예상 재고가 뭐야?", "재고 칸 · 예상 재고 · 채우기", 1], ["86 위험이 무슨 뜻이야?", "86 위험 · 품절 기록", 1], ["비밀번호 잊어버렸어", "버튼 비밀번호", 1],
  ["프랩 필요량은 어떻게 계산해?", "프랩 탭", 3], ["주말 여유분 어디서 바꿔?", "안전재고 · 여유분 · 주말 여유분", 1], ["7일 세기가 뭐야", "7일 세기", 1],
  ["발주 정확도는 어디서 봐?", "발주 정확도 리포트", 1], ["FOH 품목이 왜 숨김에 있어?", "FOH 발주 탭", 2], ["메모는 어떻게 지워?", "메모", 1],
  ["인벤토리 MIS에 어떻게 넣어?", "인벤토리 탭", 1], ["홈 화면에 어떻게 추가해?", "홈 화면에 추가", 1], ["입력한 게 날아갔어 왜 그래?", "구글 시트 연결 · 백업 · 신호 없을 때 저장", 2],
  ["필요량은 어떻게 계산돼?", "필요량 · 추천 발주량 계산", 1], ["품목 순서 바꾸려면 어디서 해?", "발주 품목 설정 (목록)", 2], ["라인체크 알림 설정 어디야?", "알림 · 자동 실행 (라인체크 알림)", 1],
  ["발주 두뇌에서 더 씀이 무슨 뜻이야?", "발주 두뇌 리포트", 1], ["레시피 PDF는 어디서 올려?", "월별 자료", 2], ["쿠리 지식 파일은 어떻게 올려?", "쿠리 지식", 1],
  ["요일 띠 화살표는 무슨 뜻이야?", "요일 띠 · 발주일과 입고일 · 마감", 1], ["A B 사용량 방식이 뭐가 달라? 수불현황이랑 레시피", "하루 사용량 계산 (A 수불현황 · B 레시피)", 1],
  ["Forecast는 어디서 넣어?", "Forecast 화면", 1], ["BOM 검증에서 크게 다름이면 뭘 봐야 해?", "BOM 검증 리포트", 1], ["발주시트 인쇄 어떻게 해?", "발주시트", 1],
];
let hit = 0;
CASES.forEach(([q, want, n]) => { const t = titles(pick(q)), pos = t.indexOf(want); const good = pos >= 0 && pos < n; if (good) hit++; else ok(false, `"${q}" → ${want} (앞 ${n}칸 안)`, t.slice(0, 4).join(" / ") || "(없음)"); });
ok(hit === CASES.length, `질문 ${CASES.length}개 → 맞는 안내 칸 ${hit}개`);

// ③ 길이: 쓰는 법 질문은 7칸·4,200자 안, 값만 묻는 질문은 2칸·1,300자 안, 낱말이 없으면 없음
const how = pick("품목이 안 보여 왜 그래? 어디서 설정해?"), val = pick("미니양배추 재고 얼마야?"), none = pick("고마워");
ok(titles(how).length >= 2 && titles(how).length <= 7 && how.length <= 4200 + 7, "쓰는 법 질문: 2~7칸", `${titles(how).length}칸 ${how.length}자`);
ok(titles(val).length <= 2 && val.length <= 1300 + 2, "값만 묻는 질문: 2칸 안", `${titles(val).length}칸 ${val.length}자`);
ok(none === "", "낱말이 안 맞으면 칸 없음", none.slice(0, 60));
ok(titles(pick("그럼 어떻게 꺼?", "사전발주 어떻게 켜?")).includes("사전발주"), "이어 묻기: 앞 질문 낱말로 찾음");

// ④ 쿠리에게 가는 글
const calls = [];
g.ctx.__fetch = (u, o) => { calls.push(JSON.parse(o.payload)); return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ stop_reason: "end_turn", model: "m", content: [{ type: "text", text: "네" }] }) }; };
g.props.CLAUDE_KEY = "sk-test";
let r = g.post({ action: "chat", text: "사전발주 어떻게 켜?", ctx: "오늘 12/12", dry: true, nohist: true });
const sys = typeof (calls[0] || {}).system === "string" ? calls[0].system : JSON.stringify((calls[0] || {}).system || "");
ok(r.ok && sys.includes("[발주앱 안내 · 늘 보는 지도]") && sys.includes("탭 6개"), "지도는 늘 들어감");
ok(sys.includes("[발주앱 안내 · 이 질문과 관련된 화면·기능·계산 설명]") && sys.includes("■ 사전발주") && sys.includes("설정 › 자주 쓰는 것 › 사전발주"), "질문에 맞는 칸이 들어감");
ok(sys.indexOf("[발주앱 안내 · 늘 보는 지도]") < sys.indexOf("[매장 자료 · 시트") && sys.indexOf("[발주앱 안내 · 늘 보는 지도]") > sys.indexOf("당신의 이름은"), "자리: 지시문 뒤 · 매장 자료 앞");
ok(!sys.includes("찾는 말:"), "찾는 말 줄은 쿠리에게 안 감");
r = g.post({ action: "chat", text: "고마워", ctx: "오늘 12/12", dry: true, nohist: true });
const sys2 = String(calls[1].system);
ok(r.ok && sys2.includes("[발주앱 안내 · 늘 보는 지도]") && !sys2.includes("[발주앱 안내 · 이 질문과 관련된"), "낱말이 안 맞는 질문: 지도만");
ok(/\[발주앱 안내\]/.test(sys2) && /발주 화면 밖 자료/.test(sys2) && /질문에 나온 품목 자세히/.test(sys2), "지시문에 안내·다른 화면 자료·계산 근거 규칙");

// ⑤ 안내에 쓴 글자가 앱에 있나 (버튼 [ ] · 화면 이름)
const guide = fs.readFileSync(root + "order-src/kuri/app-guide.md", "utf8").split(/^## /m).slice(1).join("\n");
const app = fs.readFileSync(root + "order-src/app-body.html", "utf8") + fs.readFileSync(root + "order-src/app.js", "utf8");
const SKIP = new Set(["앱 자료", "매장 자료", "쿠리 학습 자료", "지도", "공유"]); /* 쿠리 자료 이름 · 아이폰 사파리 단추 */
const btns = [...new Set((guide.match(/\[[^\]\n]+\]/g) || []).map((x) => x.slice(1, -1)))].filter((x) => !SKIP.has(x));
const core = (x) => x.replace(/ ?N개?$/, "").replace(/ · N.*$/, "").replace(/ · 월~일 프랩 시트$/, "").trim();
const miss = btns.filter((x) => !app.includes(core(x)));
ok(btns.length >= 30 && !miss.length, `안내의 버튼 글자 ${btns.length}개가 앱에 있음`, miss.join(" / "));
const SCREENS = ["자주 쓰는 것", "매장 PC · 알림", "더 보기", "자료 · 연결", "리포트", "사전발주", "사용방법", "Forecast", "발주 품목 설정", "발주시트", "주말 여유분", "GW 상황판", "라인체크 알림", "알림 · 자동 실행", "월별 자료", "레시피 · 품목 연결", "야채 입고일", "구글 시트 연결 · 백업", "쿠리 지식", "발주 정확도", "학습 상태", "발주 두뇌", "BOM 검증", "데이터 요청",
  "발주품목순", "발주필요순", "주문현황", "86 위험", "7일마다 세는 품목", "빈 재고칸 예상 재고로 채우기", "어제와 같음", "입고 확인 필요", "품절 기록", "프랩에 씀", "금일 발주 마감", "세는 중", "추천과 많이 다름", "추천인데 안 넣음", "PC 켜면 자동 입력", "PC 응답 없음", "확인 필요", "저장 완료",
  "발주 목록에 보이기", "인벤토리에서 소분으로 셈", "레시피로만 계산", "고급 설정", "1TB 무게", "사용량 배수", "채소 보관일", "안 센 것", "목록에 없는 품목", "예상과 차이 큼", "합계 · MIS", "더 씀", "덜 씀", "크게 다름", "조금 다름", "오차 범위 큰 품목", "방식별 정확도", "데이터 학습량", "버튼 비밀번호", "웹 앱으로 열기", "메모 저장 · 모든 폰에 보여요", "쿠리에게 물어보기"];
const miss2 = SCREENS.filter((x) => !app.includes(x)), miss3 = SCREENS.filter((x) => !guide.includes(x));
ok(!miss2.length, `화면·표시 이름 ${SCREENS.length}개가 앱에 있음`, miss2.join(" / "));
ok(!miss3.length, "그 이름들이 안내에도 있음", miss3.join(" / "));
// 공개 저장소: 안내에 금액·열쇠 같은 매장 값이 없어야 함
ok(!/\d{1,3}(,\d{3})+\s*원|\d+만\s*원|sk-[A-Za-z0-9]/.test(guide), "안내에 금액·열쇠 없음");
console.log(process.exitCode ? "\n실패 있음" : "\n모두 통과");
