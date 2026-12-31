// 원인 표: 프로그램이 내는 멈춤 글 전부가 맞는 원인 코드로 나뉘고, 원인마다 다음 할 일이 있는지
import { G, ok, eq, done } from "./_gwc.mjs";
const T = [
  // 확장 (bg.js · login.js · start.js)
  ["closed", "GW 탭이 닫힘"], ["vpn", "GW에 연결 안 됨 (매장 인터넷 확인 · 2번 다시 불러옴)"], ["vpn", "GW 화면이 안 열림 (연결 오류)"], ["hang", "GW 화면이 응답 없음 (알림창이 떠 있을 수 있음)"],
  ["slow", "GW 화면이 뜨길 기다림"], ["unsure", "저장 확인 못 함"], ["script", "GW 로그인 화면 · 로그인 스크립트를 기다림"], ["slow", "GW 로그인 뒤 첫 화면을 기다림"],
  ["gwlogin", "GW 로그인이 안 됨 (30초째 로그인 화면 · 아이디·비밀번호 확인)"], ["gwmenu", "GW 첫 화면 · 경영정보 누르기 전"], ["gwmenu", "GW에서 '경영정보' 메뉴를 못 찾음"], ["popup", "경영정보를 누름 · 새 탭을 기다림"],
  ["gwmenu", "GW 왼쪽 메뉴에서 '경영정보'를 찾는 중"], ["popup", "경영정보를 눌렀는데 MIS 새 탭이 안 생김"], ["popup", "경영정보를 눌렀는데 MIS 새 탭이 안 생김 · MIS 주소도 직접 못 엶"], ["closed", "MIS 탭이 닫힘"],
  ["vpn", "MIS에 연결 안 됨 (매장 인터넷·VPN 확인 · 2번 다시 불러옴)"], ["vpn", "MIS 화면이 안 열림 (연결 오류)"], ["hang", "MIS 화면이 응답 없음 (알림창이 떠 있을 수 있음)"], ["slow", "MIS 화면이 뜨길 기다림"],
  ["mislogin", "MIS가 로그인 화면으로 나옴"], ["script", "MIS 첫 화면 · 시작 스크립트를 기다림"], ["script", "주문등록 화면이 열림 · 자동 대기를 켜는 중"], ["menu", "MIS 메뉴에서 주문등록을 여는 중"], ["menu", "MIS 왼쪽 메뉴가 그려지길 기다림"],
  ["script", "주문등록 화면까지 갔지만 자동 대기가 전송을 못 받음 (스크립트를 못 받았거나 시트 연결 안 됨)"], ["gwpw", "비밀번호가 저장 안 돼 있어 로그인 못 함"], ["gwlock", "GW 로그인 2번 실패 · 9분 쉬고 다시 (아이디·비밀번호 확인 · 계정 잠김 방지)"],
  ["menu", "주문등록 화면을 못 열었어요 (메뉴를 못 찾음)"], ["popup", "MIS 새 탭이 안 생겨 MIS 주소를 직접 열었지만 MIS 로그인 화면이 나옴 (크롬에서 gw 사이트 팝업 허용 확인)"], ["mislogin", "GW를 거쳐도 MIS가 로그인 화면으로 나옴 (2번째)"],
  // 확장 2.0.0 이 GW 로그인 화면에서 가린 것
  ["gwbad", "GW 아이디·비밀번호가 맞지 않음 · 매장 PC에서 확인"], ["gwbad", "GW 비밀번호가 맞지 않아 새로 저장할 때까지 스스로 로그인하지 않음"], ["gwstop", "GW 계정이 잠김 (GW 화면의 말)"], ["gwchg", "GW가 비밀번호를 바꾸라고 함"], ["gwdup", "다른 곳에서 GW에 로그인돼 있음"], ["gwfix", "GW가 점검 중"],
  ["gwlock", "GW 로그인 1번 실패 · 남은 1번은 발주 전송 몫으로 남겨 둠 · 28분 쉬고 다시 (아이디·비밀번호 확인 · 계정 잠김 방지)"], ["gwlock", "GW 로그인이 하루 사이 4번 안 돼서 수집은 쉬는 중 (아이디·비밀번호 확인 · 계정 잠김 방지)"], ["pair", "이 PC가 아직 등록되지 않음"], ["pair", "등록한 폰에서만 할 수 있어요"],
  // 발주 넣기 (mis.js · mis-agent.js)
  ["key", "가게 키가 필요해요 (확장 창에서 입력)"], ["key", "가게 키가 맞지 않아요"], ["sheet", "발주앱 데이터를 못 불러왔어요. 인터넷 연결을 확인해 주세요."], ["busy", "이미 입력 중이에요."], ["deadline", "지금은 MIS 주문 가능 시간이 아니에요."],
  ["noitems", "발주앱에 오늘(11-20) 발주수량이 없어요."], ["stale", "새싹농산 주문그룹을 새로 불러오지 못함 (MIS 응답 없음) → 다시 전송해 주세요"], ["stale", "새싹농산 표가 넣기 직전에 바뀜 (MIS 화면을 다른 곳에서 건드림) → 다시 전송해 주세요"],
  ["cancel", "⏹ 전송 취소함"], ["mismatch", "저장했지만 수량이 다름: 양파 앱 5 / MIS 6"], ["nogroup", "주문그룹에서 못 찾은 품목 2개: 가 · 나"],
  // 자료 읽기 (mis-sales.js)
  ["menu", "LineCheck현황 메뉴를 못 열었어요"], ["screen", "LineCheck현황 조회 버튼을 못 찾았어요"], ["screen", "Set판매현황 화면에 jQuery가 없어요"], ["menu", "MIS 메뉴 이름을 못 읽음"], ["menu", "MIS 왼쪽 메뉴를 못 찾음"], ["screen", "Set판매현황 조회일 칸을 못 찾았어요"],
  ["screen", "매장 칸을 못 찾았어요 (돋보기로 고르는 방식이면 조정 필요)"], ["screen", "옵션 '일자별'을 못 찾았어요"], ["range", "시간대별 곡선이 이상해서 안 바꿨어요 (평일)"], ["empty", "시간대별매출현황 조회 결과가 비어 있어요"], ["empty", "조회 결과가 비어 있어요 (2026-11-01 ~ 2026-11-02)"],
  ["range", "값이 이상해서 안 넣었어요 (11-02 9,999만) · 칸 \"매출\"가 맞는지 확인"], ["date", "같은 날짜가 두 번 나와요 (11-02) · 옵션이 '일자별'인지 확인"], ["screen", "날짜·Gross 칸을 못 찾았어요 (머리글: 가, 나)"], ["screen", "입고현황 열을 못 찾았어요 (머리글: 가,나)"],
  ["partial", "시간대별 평일 자료가 적어요 (평일 2일) · 기간을 늘려 다시"], ["slow", "조회 결과가 45초 안에 안 나왔어요 (MIS가 느리거나 멈춤)"], ["sum", "합계가 달라서 안 넣었어요 (표 합계 100만 · 읽은 날 합 90만) · MIS 화면 확인"], ["short", "시간이 모자라 시작 못 함 · 다시 눌러 주세요"], ["kind", "모르는 종류라 하지 않음: abc"],
  // HR
  ["hrlogin", "login_required"], ["hrpage", "no_menu"], ["hrpage", "no_page"],
];
T.forEach(([want, text]) => ok(`"${text}"`, G.code(text) === want, `${G.code(text)} (바람 ${want})`));
const known = T.filter(([, t]) => G.code(t) !== "unknown").length; ok("모르는 원인이 없음", known === T.length, `${known}/${T.length}`);
// 표 자체: 모든 규칙의 코드가 표에 있고, 모든 원인에 이름·할 일이 있음. 할 일은 한 줄(110자 안)
G.RULES.forEach(([k]) => ok(`규칙 ${k} 가 표에 있음`, !!G.CODES[k]));
Object.keys(G.CODES).forEach((k) => { const c = G.CODES[k]; ok(`${k} 칸`, c.t && c.d && /^(auto|phone|pc|dev)$/.test(c.who) && Array.isArray(c.gap) && [0, 1, 2].includes(c.lv), c); ok(`${k} 할 일 길이`, c.d.length <= 110, c.d.length); });
// 사람이 할 일(phone·pc)인데 스스로 되풀이해서는 안 되는 것: 비밀번호·마감·취소
["cancel", "deadline", "gwpw", "gwbad", "gwstop", "gwchg", "pair", "key", "badreq", "held", "ver"].forEach((k) => eq(`${k} 는 스스로 다시 안 함`, G.retryIn(k, 1), null));
// 로그인 횟수를 쓰는 실패는 30분 넘게 쉼 (GW 는 30분에 2번까지)
Object.keys(G.CODES).filter((k) => G.CODES[k].login).forEach((k) => ok(`${k} 30분 넘게 쉼`, G.retryIn(k, 1) > 30 * 60e3, G.retryIn(k, 1)));
eq("두 번째는 더 길게", [G.retryIn("empty", 1), G.retryIn("empty", 2), G.retryIn("empty", 3), G.retryIn("empty", 0)], [15 * 60e3, 60 * 60e3, null, null]);
// 다음 할 일: 발주는 마감이 가까우면 '직접 넣기'가 먼저
ok("마감 8분 전", /8분 전.*직접 넣/.test(G.advice("vpn", { kind: "order", left: 8 })), G.advice("vpn", { kind: "order", left: 8 }));
ok("마감 지남", /마감이 지났/.test(G.advice("vpn", { kind: "order", left: -3 })));
ok("시간이 있으면 고치는 법 + 직접 넣기", /VPN/.test(G.advice("vpn", { kind: "order", left: 90 })) && /직접 넣기/.test(G.advice("vpn", { kind: "order", left: 90 })), G.advice("vpn", { kind: "order", left: 90 }));
ok("발주는 '스스로 다시'라고 말하지 않음", !Object.keys(G.CODES).filter((k) => !/^(newreq|yield|busy|nodata)$/.test(k)).some((k) => /스스로/.test(G.advice(k, { kind: "order", left: 90 }))), Object.keys(G.CODES).filter((k) => /스스로/.test(G.advice(k, { kind: "order", left: 90 }))));
Object.keys(G.CODES).forEach((k) => { const a = G.advice(k, { kind: "order", left: 90 }); ok(`${k} 같은 말을 두 번 안 함`, (a.match(/직접 넣/g) || []).length <= 1 && a.length <= 130, a); });
ok("취소에는 마감 재촉 안 함", !/마감/.test(G.advice("cancel", { kind: "order", left: 5 })));
ok("여러 번 안 되면 사람에게", /2번 해 봤지만/.test(G.advice("screen", { kind: "sales", n: 2 })) === false && /3번 해 봤지만/.test(G.advice("empty", { kind: "sales", n: 3 })), G.advice("empty", { kind: "sales", n: 3 }));
eq("빈 글", G.code(""), ""); eq("모르는 글", G.code("알 수 없는 이상한 글"), "unknown"); ok("모르는 원인도 할 일이 있음", G.advice("unknown", {}).length > 5);
done("원인 표");
