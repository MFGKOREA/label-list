// 확장 2.0.0 의 판단(order-src/gw/core/75_ext.js) 시험: 답 가리기 · 계획표 한도 · 발주에 비키기 · 로그인 횟수 · 로그인 화면 글 · 기다리는 시간 · 새 판 다시 읽기. 자료는 지어낸 것
//  실행: node order-src/test/gw/ext-core.test.mjs
import { load, ok, eq, done } from "./core/_gwc.mjs";
const G = load("00", "10", "20", "75"), MIN = 60e3, D = "2026-10-15", at = (t, d = D) => G.atK(d, G.toMin(t)), now = at("13:20");

// 1) 상태 답: '요청 없음'과 '못 읽음'을 나눔
{ const a = G.extAns({ ok: true, status: { misPush: { id: 1 } }, sig: "ab", lock: "log", build: "2026-12-31c" }); eq("보통 답", [a.ok, a.d.misPush.id, a.sig, a.lock, a.build], [true, 1, "ab", "log", "2026-12-31c"]); }
eq("옛 서버(상태를 data 로 줌)", G.extAns({ ok: true, data: { misPush: { id: 2 } } }).d.misPush.id, 2);
eq("지문이 없는 옛 서버", G.extAns({ ok: true, status: {} }).sig, "");
eq("빈 상태는 '요청 없음'(성공)", G.extAns({ ok: true, status: {} }).ok, true);
[[null, "html"], ["<html>", "html"], [{ ok: false, error: "읽는 중 오류가 났어요" }, "err"], [{ ok: false, auth: true }, "key"], [{ ok: false, lock: true, need: ["pc"] }, "lock"], [{}, "err"], [{ ok: true }, "err"], [[], "html"], [{ ok: false, status: {} }, "err"]].forEach(([v, why]) => { const a = G.extAns(v); ok(`못 읽은 답 ${JSON.stringify(v)} → ${why}`, a.ok === false && a.why === why && a.say && a.d === undefined, a); });

// 2) 계획표: 지금 모양(배열) · 설정 줄 · 묶음 모양 · 깨진 것
{ const p = G.extPlan([{ id: "a", kind: "hour", key: "x" }, { id: "c", kind: "cfg", cfg: { limits: { orderMin: 7 }, dlgBlock: 1 } }]); eq("배열 + 설정 줄", [p.ok, p.list.length, p.cfg.limits.orderMin, p.cfg.dlgBlock], [true, 1, 7, 1]); }
{ const p = G.extPlan({ cfg: { dlgBlock: 1 }, list: [{ kind: "hour" }] }); eq("묶음 모양", [p.ok, p.list.length, p.cfg.dlgBlock], [true, 1, 1]); }
eq("꺼 둔 설정 줄(off 1)은 안 씀", G.extPlan([{ kind: "cfg", off: 1, cfg: { limits: { orderMin: 7 } } }]).cfg, {});
eq("깨진 계획표", [G.extPlan(null).ok, G.extPlan("x").ok, G.extPlan({}).ok, G.extPlan([null, 3, { kind: "hour" }]).list.length], [false, false, false, 1]);

// 3) 한도: 받은 값만 바꾸고, 이상한 값·범위 밖은 안에 든 기본값
const BASE = { order: 6 * MIN, orderRun: 12 * MIN, sales: 12 * MIN, gw: 75e3, wait: 20 };
{ const r = G.extLimits(BASE, { orderMin: 8, gwSec: "90", waitSec: 0 }); eq("받은 한도", [r.v.order, r.v.gw, r.v.wait, r.v.orderRun, r.bad], [8 * MIN, 90e3, 0, 12 * MIN, []]); }
{ const r = G.extLimits(BASE, { orderMin: 0, orderRunMin: 999, salesMin: "빨리", gwSec: null, openSec: true, loginMax: 5, loginMin: 5, 모름: 3 }); eq("이상한 값은 안 씀", [r.v.order, r.v.orderRun, r.v.sales, r.v.gw, r.v.loginMax, r.v.loginWin], [6 * MIN, 12 * MIN, 12 * MIN, 75e3, undefined, undefined]); eq("못 쓴 이름을 앎", r.bad.sort(), ["gwSec", "loginMax", "loginMin", "openSec", "orderMin", "orderRunMin", "salesMin"]); }
eq("계획표가 없으면 기본값 그대로", [G.extLimits(BASE, undefined).v.order, G.extLimits(BASE, "x").v.sales], [6 * MIN, 12 * MIN]);
{ const r = G.extLimits(BASE, { quietOrder: "12:00-15:00", busy: "07:00-23:00", hr: "9시" }); eq("시각 띠", [r.v.quietOrder, r.v.busy, r.v.hr, r.bad], [[720, 900], [420, 1380], [540, 1350], ["hr"]]); }
eq("발주 시간대는 줄일 수 없음", G.extLimits(BASE, { quietOrder: "13:00-13:10" }).v.quietOrder, [750, 885]);
eq("거꾸로 적은 띠·이상한 분", [G.extBand("15:00-12:00"), G.extBand("12:70-13:00"), G.extBand("12:00~13:00")], [null, null, [720, 780]]);

// 4) 기다리는 발주 · 비키기
const P = (o) => ({ id: 5, date: D, at: now - 20e3, status: "pending", ...o });
eq("기다리는 발주", [P(), P({ status: "running" }), P({ date: "2026-10-14" }), P({ at: now - 31 * MIN }), null].map((p) => G.extOrder(p, now)), [true, false, false, false, false]);
eq("PC 시계의 오늘도 받음", G.extOrder(P({ date: "2026-10-16" }), now, 0, "2026-10-16"), true);
const J = { kind: "sales", id: "s9" }, S = (o) => ({ salesPush: { id: 9, status: "running", src: "", ...o } });
eq("폰이 부탁한 수집 → 되돌려 두고 비킴", G.extYield(J, S(), true), "back");
["pc-hour", "pc-close", "srv-heal", "srv-close2", "auto", "cloud"].forEach((src) => eq(`${src} → 되돌려 두고 비킴`, G.extYield(J, S({ src }), true), "back"));
eq("확장이 스스로 낸 수집 → 멈춤으로 적고 뒤에 다시", G.extYield(J, S({ src: "pc", status: "pending" }), true), "again");
eq("이미 끝난 수집 → 창만 닫음", G.extYield(J, S({ status: "done" }), true), "close");
eq("다른 요청으로 바뀜 → 창만 닫음", G.extYield(J, S({ id: 10 }), true), "close");
eq("발주가 없으면 그대로 · 발주 창은 안 비킴 · 도는 일이 없으면 없음", [G.extYield(J, S(), false), G.extYield({ kind: "order", id: "o1" }, S(), true), G.extYield(null, S(), true)], ["", "", ""]);

// 5) 로그인 횟수: 30분에 2번은 그대로, 그중 하나는 발주 몫
const T = (...m) => m.map((x) => ({ t: now - x * MIN, k: "sales" }));
eq("처음엔 둘 다 됨", [G.extLogin([], "sales", now).ok, G.extLogin([], "order", now).ok], [true, true]);
{ const s = G.extLogin(T(2), "sales", now), o = G.extLogin(T(2), "order", now); eq("수집이 한 번 실패하면 수집은 쉬고 발주는 됨", [s.ok, s.code, s.left, o.ok], [false, "gwlock", 28, true]); ok("남긴 까닭과 남은 분을 말함", /1번 실패/.test(s.why) && /발주 전송 몫/.test(s.why) && /28분 쉬고 다시/.test(s.why) && /계정 잠김 방지/.test(s.why), s.why); }
{ const o = G.extLogin(T(20, 2), "order", now); eq("두 번 실패하면 발주도 쉼 · 남은 분은 오래된 것부터", [o.ok, o.left], [false, 10]); ok("옛 폰·수집이 아는 글 그대로", /GW 로그인 2번 실패 · 10분 쉬고 다시 \(아이디·비밀번호 확인 · 계정 잠김 방지\)/.test(o.why), o.why); eq("원인 표가 앎", G.code(o.why), "gwlock"); }
eq("30분이 지나면 다시 됨", [G.extLogin(T(31), "sales", now).ok, G.extLogin(T(40, 31), "order", now).ok], [true, true]);
eq("옛 모양(시각 숫자)도 셈", [G.extLogin([now - 5 * MIN, now - 2 * MIN], "order", now).ok, G.extLogin([now - 5 * MIN], "sales", now).ok], [false, false]);
{ const b = G.extLogin([], "sales", now, true); eq("비밀번호가 틀렸다고 하면 수집은 안 두드림 · 발주는 한도 안에서 됨", [b.ok, b.code, G.extLogin(T(5), "order", now, true).ok, G.extLogin(T(5, 3), "order", now, true).ok], [false, "gwbad", true, false]); eq("원인 표가 앎", G.code(b.why), "gwbad"); }
eq("하루 네 번 안 되면 수집은 쉼 · 발주는 됨", [G.extLogin(T(600, 400, 200, 60), "sales", now).ok, G.extLogin(T(600, 400, 200), "sales", now).ok, G.extLogin(T(600, 400, 200, 60), "order", now).ok], [false, true, true]);
eq("하루가 지난 것은 안 셈", G.extLogin(T(1500, 1501, 1502, 1503), "sales", now).ok, true);
{ let n = 0; for (let lim of [{ loginMax: 9 }, { loginMax: 2, loginWin: MIN }, { loginMax: 1 }]) { const L = G.extLimits({}, { loginMax: lim.loginMax, loginMin: (lim.loginWin || 0) / MIN || undefined }).v; if (G.extLogin(T(4, 2), "order", now, false, { ...L, ...lim }).ok) n++; } eq("계획표가 무엇을 주든 30분에 2번을 넘지 않음", n, 0); }
// 아무 순서로 열두 시간을 두드려도: 어느 30분에도 2번 이하 · 수집만으로는 하루 4번 이하 · 수집이 다 써도 발주는 됨
{ let bad = 0, blocked = 0, r = 7; const rnd = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let run = 0; run < 200; run++) { const tr = []; let t = at("08:00"), sales = 0; for (let i = 0; i < 60; i++) { t += rnd() * 25 * MIN; const k = rnd() < 0.8 ? "sales" : "order", g = G.extLogin(tr, k, t); if (g.ok) { tr.push({ t, k }); if (k === "sales") sales++; } if (tr.filter((x) => t - x.t < 30 * MIN).length > 2) bad++; } if (sales > 4) bad++; }
  for (let run = 0; run < 200; run++) { const tr = []; let t = at("08:00"); for (let i = 0; i < 30; i++) { t += rnd() * 40 * MIN; if (G.extLogin(tr, "sales", t).ok) tr.push({ t, k: "sales" }); if (!G.extLogin(tr, "order", t).ok) blocked++; } }
  eq("마구 두드려도 한도를 지킴", bad, 0); eq("수집만 돌았으면 발주는 늘 로그인할 수 있음", blocked, 0); }

// 6) 로그인 화면이 하는 말
[["아이디 또는 비밀번호가 일치하지 않습니다.", "gwbad"], ["비밀번호가 틀렸습니다", "gwbad"], ["입력하신 계정 정보를 확인해 주세요", "gwbad"], ["등록되지 않은 사용자입니다", "gwbad"], ["로그인에 실패했습니다", "gwbad"], ["Invalid ID or password", "gwbad"], ["비밀번호를 5회 이상 잘못 입력하여 계정이 잠겼습니다", "gwstop"], ["사용이 중지된 계정입니다", "gwstop"], ["비밀번호 변경 후 90일이 경과하였습니다. 비밀번호를 변경해 주세요", "gwchg"], ["비밀번호 유효기간이 만료되었습니다", "gwchg"], ["이미 다른 PC에서 로그인되어 있습니다. 기존 접속을 끊고 로그인하시겠습니까?", "gwdup"], ["중복 로그인으로 접속이 종료되었습니다", "gwdup"], ["시스템 점검 중입니다 (02:00~06:00)", "gwfix"], ["서비스가 일시 중단되었습니다", "gwfix"], ["", ""], ["LOGIN", ""], ["공지사항 12월 식단표", ""]]
  .forEach(([t, k]) => ok(`화면 글 "${t}" → ${k || "모름"}`, G.extPage(t) === k, G.extPage(t)));
Object.keys(G.EXT_SAY).forEach((k) => { eq(`${k} 글을 원인 표가 같은 원인으로 읽음`, G.code(G.EXT_SAY[k]), k); ok(`${k} 할 일이 있음`, G.advice(k, { kind: "order", left: 60 }).length > 10); });

// 7) 상태를 묻는 길: 새 서버면 기다렸다 받고, 옛 서버면 지금처럼
eq("새 서버 · 영업시간", G.extPoll({ busy: 1, sig: "a" }), { wait: 20, gap: 250 });
eq("옛 서버(지문 없음) → 3초마다", G.extPoll({ busy: 1, sig: "" }), { wait: 0, gap: 3000 });
eq("밤 → 30초마다", G.extPoll({ busy: 0, sig: "a" }), { wait: 0, gap: 30000 });
eq("창이 도는 동안 1초마다 화면을 봄 · 입력 중엔 짧게 기다림", [G.extPoll({ busy: 1, sig: "a", job: 1, stage: "gw" }), G.extPoll({ busy: 1, sig: "a", job: 1, stage: "run" })], [{ wait: 0, gap: 1000 }, { wait: 8, gap: 1000 }]);
eq("미리 연 창이 전송을 기다릴 때는 길게", G.extPoll({ busy: 1, sig: "a", job: 1, stage: "start", idle: 1 }).wait, 20);
eq("오류가 이어지면 점점 뜸하게 (영업시간 3 → 6 → 10초 · 밤에는 30초까지)", [[1, 2, 3, 9].map((n) => G.extPoll({ busy: 1, sig: "a", fail: n }).gap / 1000), G.extPoll({ busy: 0, fail: 9 }).gap], [[3, 6, 10, 10], 30000]);
eq("계획표로 끌 수 있음 (waitSec 0)", G.extPoll({ busy: 1, sig: "a" }, { wait: 0 }), { wait: 0, gap: 3000 });
// 서버 하루 셈 (한 번 묻고 답 받는 데 1.11초 = docs/gw-transfer.md 잰 값 · 영업 14시간 · 상태 답 하나에 속성 3번 읽기 = Code.gs 읽어 셈)
{ const day = (p, reply) => { const per = (p.wait || 0) + reply + p.gap / 1000; return Math.round((14 * 3600) / per + (10 * 3600) / (30 + reply)); }, was = day({ wait: 0, gap: 3000 }, 1.11), is = day(G.extPoll({ busy: 1, sig: "a" }), 1.11);
  ok(`하루 묻는 횟수가 70% 넘게 줄어듦 (${was} → ${is}번)`, is < was * 0.3, { was, is }); ok(`하루 속성 읽기 (${was * 3} → ${is * 3}번)가 보통 계정 한도 50,000번의 30% 안`, is * 3 < 15000, is * 3); ok("한 번에 붙드는 시간이 크롬이 배경을 끊는 30초보다 짧음", G.extPoll({ busy: 1, sig: "a" }).wait <= 25 && G.EXT_LIM.waitSec[3] <= 25); }

// 8) 새 판 다시 읽기: 파일이 다 놓였고 · 한가하고 · 발주·마감 시간대가 아닐 때만
const U = (o, t = "10:00") => G.extUpd({ run: "a1", disk: "b2", whole: true, job: null, hr: 0, d: {}, now: at(t), ...o });
eq("새 판이 놓이면 다시 읽음", U().go, true); eq("같은 판이면 아무것도 안 함", U({ disk: "a1" }).go, false); eq("도장을 못 읽으면 안 함", U({ disk: "" }).go, false);
ok("덜 복사됐으면 기다림", !U({ whole: false }).go && /다 안 놓임/.test(U({ whole: false }).why)); eq("일하는 중이면 기다림", [U({ job: { kind: "sales" } }).go, U({ hr: 1 }).go], [false, false]);
eq("발주 시간대·마감 시간대에는 안 함", ["12:29", "12:30", "14:45", "14:46", "20:55", "21:40", "21:41"].map((t) => U({}, t).go), [true, false, false, true, false, false, true]);
eq("기다리는 발주·도는 수집이 있으면 안 함", [U({ d: { misPush: { status: "pending", at: at("09:50") } } }).go, U({ d: { salesPush: { status: "running", at: at("09:50"), startAt: at("09:51") } } }).go, U({ d: { salesPush: { status: "running", at: at("08:00"), startAt: at("08:01") } } }).go], [false, false, true]);

// 9) HR 은 건수만
{ const v = G.extHr({ at: 5, date: D, store: "시험매장점", ver: "2.0.0", n: 2, reqN: 1, rows: [{ name: "김하나" }, { name: "박둘" }], pendingRequests: [{ name: "이셋", reason: "병원" }], warn: "date_not_today" });
  eq("건수만 남김", [v.at, v.date, v.n, v.reqN, v.rows, v.pendingRequests, v.warn, v.err], [5, D, 2, 1, null, null, "date_not_today", null]); ok("이름·사유가 없음", !/김하나|박둘|이셋|병원/.test(JSON.stringify(v))); eq("건수가 없으면 줄 수로", G.extHr({ rows: [1, 2, 3] }).n, 3); }
done("확장 판단");
