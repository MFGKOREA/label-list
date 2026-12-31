// 12상황 × 3물음 채점 (12/31 GW 에이전트 2.0): 무슨 일이 났을 때 폰을 보면 ㉡ 누르지 않고 첫 줄로 아나 ㉢ 까닭이 쉬운 말로 나오나 ㉣ 맞는 할 일이 나오나. 자료는 모두 지어낸 것
//  감사(ux.md 4장)의 채점을 그대로 시험으로. ㉠(안 보고 있어도 10분 안에 앎)은 서버 알림(GWC.alerts)의 몫이라 여기서는 안 봄
//   node order-src/test/app-gw-ux.mjs           90% 아래면 실패
//   APP_ROOT=<고치기 전 앱> node order-src/test/app-gw-ux.mjs   같은 자로 견주기
import { world, ok, done, sleep, at, reqOf, inp, C, D0, APP, REPO } from "./gw/_app-world.mjs";
const Y = C.addDay(D0, -1), MIN = 60e3, days = Array.from({ length: 12 }, (_, i) => C.addDay(Y, -i)), pc = (now, ago, ver) => ({ at: now - ago * MIN, mode: "ondemand", ver: ver || "1.19.2", auto: 1 });
// 자료가 모두 들어온 매장. y0 = 어제 매출만 빠짐 · runs = 오늘 읽기 기록 더하기 [시각, 종류, 됐나, 까닭 코드, 글]
const store = (now, o = {}) => {
  const D = { forecast: {}, gwDays: { v: 1, days: {} }, misAgent: pc(now, o.pc ?? 2, o.ver), collectLog: [{ t: Y + " 15:23", r: "ok", why: "ok" }] };
  days.forEach((d) => { const t = at("08:50", C.addDay(d, 1)), no = o.y0 && d === Y; D.gwDays.days[d] = { ...(no ? {} : { gross: { at: t, n: 1 } }), menu: { at: t, n: 20 }, sets: { at: t, n: 5 } }; D.forecast[d] = no ? { fc: "100" } : { fc: "100", act: "90" }; D["menuDay." + d] = { at: t, rows: [] }; });
  D.misOrderScan = D.misRecvScan = { to: Y, at: at("08:52"), days: 9 }; D.misXferScan = { to: D0, at: at("08:53"), days: 2 };
  D.gwRuns = { v: 1, list: (o.runs || [["08:51", "orders", 1]]).map(([t, k, good, c, s], i) => ({ id: i + 1, k, src: "pc", t0: at(t) - MIN, t1: at(t), ok: good, n: 9, ...(c ? { c, s } : {}) })) }; return D;
};
const P = (now, ago, m) => ({ date: D0, id: now - ago * MIN, at: now - ago * MIN, n: 2, status: "pending", req: reqOf({ 900001: 3, 900005: 2 }), ...m }), E = (now, m) => P(now, 1, { status: "error", startAt: now - 50e3, doneAt: now - 5e3, ...m });
// 상황마다 보는 순간들. line 첫 줄(카드) · why 까닭 · act 할 일 · not 있으면 틀린 할 일
const S = [
  { t: "매장 PC가 꺼져 있음", line: /PC[^·]{0,4}(신호 없음|꺼짐|응답 없음)|PC(가)? 켜/, why: /마지막 신호|꺼져|전 신호/, act: /켜고|켜 주세요|켜져 있는지/, not: /다시 보내 주세요/, m: [["13:00", { pc: 180 }], ["13:00", { pc: 180 }, (n) => P(n, 0.5)], ["13:00", { pc: 180 }, (n) => P(n, 8)]] },
  { t: "크롬이 닫혀 있음", line: /안 가져감|멈춘 것 같아요|신호 없음|응답 없음/, why: /크롬/, act: /크롬[^.]*(켜|열)/, m: [["13:00", { pc: 5 }, (n) => P(n, 0.7)], ["13:00", { pc: 8 }, (n) => P(n, 3)], ["13:00", { pc: 40 }]] },
  { t: "GW 비밀번호가 바뀜", line: /GW (로그인|비밀번호)/, why: /GW (로그인|비밀번호)/, act: /비밀번호를[^.]*넣고 \[저장\]/, m: [["13:00", {}, (n) => E(n, { req: undefined, text: "PC 자동입력이 38초 만에 멈춤 · 멈춘 곳: GW 로그인이 안 됨 (30초째 로그인 화면 · 아이디·비밀번호 확인) → MIS에 직접 넣어 주세요" })], ["13:00", {}, (n) => E(n, { code: "gwpw", text: "GW 비밀번호가 없음" })]] },
  { t: "MIS가 안 열림", line: /연결(이)? 안 됨/, why: /연결(이)? 안 됨/, act: /VPN[^.]*(연결|확인)|다른 PC|전화/, not: /→ MIS에 직접 넣어 주세요/, m: [["13:00", {}, (n) => E(n, { req: undefined, text: "PC 자동입력이 112초 만에 멈춤 · 멈춘 곳: MIS에 연결 안 됨 (매장 인터넷·VPN 확인 · 2번 다시 불러옴) → MIS에 직접 넣어 주세요" })], ["14:20", {}, (n) => E(n, { code: "vpn", text: "MIS에 연결 안 됨" })]] },
  { t: "일부만 저장(9/10)", line: /9\/10/, why: /시험상추/, act: /(모자란|남은) 것만/, m: [["13:00", {}, (n) => E(n, { req: undefined, saved: 9, total: 10, text: "⚠ 확인 필요\n[새싹농산] 시험상추 앱 3 / MIS 저장 확인 못 함 (다시 불러오기 실패 → MIS에서 확인 후 다시 전송)\n\n온세물류: 7/7개 저장\n새싹농산: 2/3개 저장" })], ["13:00", {}, (n) => E(n, { saved: 9, total: 10, code: "short", text: "시간이 모자람", res: { miss: ["시험상추 2 안 넣음"] } })]] },
  { t: "한 품목을 MIS가 안 받음", line: /34\/35/, why: /시험치즈[^]*MIS 안내|MIS 안내[^]*시험치즈/, act: /MIS에서 (직접|그 품목을)/, m: [["13:00", {}, (n) => E(n, { req: undefined, saved: 34, total: 35, text: "⚠ 확인 필요\n[온세물류] 시험치즈 앱 2 / MIS 0\n\n온세물류: 34/35개 저장\n\nMIS 안내:\n주문 가능 수량을 확인하세요" })], ["13:00", {}, (n) => E(n, { saved: 34, total: 35, code: "mismatch", text: "⚠ 확인 필요", res: { miss: ["시험치즈 앱2/MIS0"], dlg: ["주문 가능 수량을 넘었습니다"] } })]] },
  { t: "두 번 누름", twice: 1 },
  { t: "취소", line: /취소[^]*12개/, why: /12개(는|만)? MIS에 들어감|저장된 그룹/, act: /남은 것만|건너뛰/, m: [["13:00", {}, (n) => E(n, { saved: 12, total: 35, code: "cancel", text: "⏹ 전송 취소함 · 폰에서 멈춤\n저장된 그룹은 그대로, 남은 품목은 안 넣음", res: { miss: ["시험면 2 안 넣음"] } })]] },
  { t: "마감 매출을 못 읽음", line: /마감 매출/, why: /로그인/, act: /다시 읽|켜 두/, m: [["22:40", { runs: [["08:51", "gross", 1], ["21:12", "gross", 0, "mislogin", "MIS 로그인"]] }]] },
  { t: "아침에 어제 매출이 없음", line: /어제 매출/, why: /멈|끝을 못/, act: /다시 읽|알림창|직접/, m: [["10:05", { y0: 1, runs: [["09:25", "gross", 0, "hang", "표를 기다림"]] }], ["11:30", { y0: 1, runs: [["09:25", "gross", 0, "hang", "표를 기다림"], ["10:15", "gross", 0, "hang", "표를 기다림"]] }]] },
  { t: "확장이 옛 판", line: /옛 판/, why: /1\.17\.7[^]*1\.19\.2/, act: /새로고침/, min: "1.19.2", m: [["13:00", { ver: "1.17.7" }]] },
  { t: "MIS 화면이 바뀜", line: /MIS (화면|메뉴)|어제 매출/, why: /화면 모양이 바뀜|메뉴를 못 찾음/, act: /직접|알려|찍어/, m: [["13:00", {}, (n) => E(n, { req: undefined, text: "주문등록 화면을 못 열었어요 (메뉴를 못 찾음)" })], ["12:10", { y0: 1, runs: [["08:30", "gross", 0, "screen", "날짜 칸"], ["09:25", "gross", 0, "screen", "날짜 칸"], ["10:15", "gross", 0, "screen", "날짜 칸"], ["11:30", "gross", 0, "screen", "날짜 칸"]] }]] },
];
const RAW = /undefined|NaN|\[object|HTTP|timeout|status|null\b/; // 개발자 말·깨진 글
let got = 0, all = 0; const mine = APP === REPO, lines = [];
for (const s of S) {
  const pt = [0, 0, 0], seen = [];
  if (s.twice) { /* 도는 중에는 잠김 · 끝난 직후 또 누르면 같은 목록이라고 말하고 멈춤 */
    const w = await world({ now: "13:00", kv: store(at("13:00")) }); w.put("misPush", P(Date.now(), 0.2, { status: "running", startAt: Date.now() - 9e3, by: "a" })); await w.open(); const a = await w.bar(), lock = a.off || !a.go;
    w.put("misPush", P(Date.now(), 1, { status: "done", doneAt: Date.now() - 20e3, saved: 2, total: 2 })); w.put("misKnown", { date: D0, at: Date.now() - 20e3, q: { 900001: 3, 900005: 2 } }); await w.open(); await w.go(); const q = await w.ask();
    pt[0] = (/입력중/.test(a.st) ? 0.5 : 0) + (/저장 완료/.test((await w.bar()).st) ? 0.5 : 0); pt[1] = (lock ? 0.5 : 0) + (/바뀐 품목이 없/.test(q.lines.join()) ? 0.5 : 0); pt[2] = (lock ? 0.5 : 0) + (q.btn.includes("닫기") ? 0.5 : 0); seen.push(`${a.st} (잠김 ${lock}) / ${q.title || "물음 없음"}`); await w.close();
  } else for (const [now, o, push] of s.m) {
    const n = at(now), w = await world({ now, kv: store(n, o), minVer: s.min }); w.dialogs.length = 0; if (push) w.put("misPush", push(Date.now())); await w.open(); if (s.min) { await w.tick(5e3); await sleep(4500); }
    const b = await w.bar(), tapped = await w.click("#misBar .mis-s.tap"); await sleep(250); const sh = await w.sheet(), al = (w.dialogs[w.dialogs.length - 1] || {}).text || "", board = await w.pg.evaluate(() => window.__orderCalc.gwHealth().filter((r) => /bad|warn/.test(r.s)).map((r) => `${r.t} ${r.v} ${r.sub || ""} ${r.do || ""}`).join("\n"));
    const card = `${b.st} ${b.run}`, full = sh.open ? sh.all : al, act = sh.open ? sh.do : al, r = [s.line.test(card), s.why.test(`${card}\n${full}\n${board}`) && !RAW.test(card + full.replace(sh.raw, "")), s.act.test(`${act}\n${sh.open ? "" : board}`) && !(s.not && s.not.test(card + act))]; r.forEach((x, i) => { pt[i] += (x ? 1 : 0) / s.m.length; }); seen.push(`${now} "${b.st}"${tapped && sh.open ? ` → ${sh.head} / ${sh.do}` : al ? ` → (알림창) ${al.split("\n")[0].slice(0, 60)}` : ""} [${r.map((x) => (x ? "o" : "x")).join("")}]`); await w.close();
  }
  const sum = pt.reduce((a, x) => a + x, 0); got += sum; all += 3; lines.push(`${s.t}: ${pt.map((x) => Math.round(x * 100) / 100).join(" · ")} = ${Math.round(sum * 100) / 100}/3`); console.log(`-- ${lines[lines.length - 1]}\n   ${seen.join("\n   ")}`); if (mine) ok(s.t, sum >= 2.5, seen);
}
const pct = Math.round((1000 * got) / all) / 10; console.log(`\n채점 ${Math.round(got * 10) / 10}/${all} (${pct}%)`);
if (mine) ok("모두 합쳐 90% 이상", pct >= 90, pct); await done("12상황 × 3물음");
