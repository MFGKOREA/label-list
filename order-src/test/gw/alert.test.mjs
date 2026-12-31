// 폰으로 나가는 GW 한 줄(auto/gw.mjs phone): 보내는 종류·때는 12/31 전과 같고, 새로 잡아내는 것은 기록만, 다 채워진 뒤의 낡은 빨강은 말하지 않음
//  사용: node order-src/test/gw/alert.test.mjs   (자료는 모두 지어낸 것)
import { G, phone, fill } from "../../auto/gw.mjs";
let n = 0, bad = 0; const ok = (name, c, more) => { n++; if (!c) { bad++; console.log(`✗ ${name}${more === undefined ? "" : "\n    " + JSON.stringify(more).slice(0, 600)}`); } else console.log(`✓ ${name}`); };
const T = "2026-12-29", at = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`), back = (k) => G.addDay(T, -k);
// 어제까지 다 있는 매장
const base = (now, less) => {
  const Y = back(1), D = { forecast: {}, misAgent: { at: now - 60e3, ver: "1.19.2" }, misPush: { id: 1, date: Y, status: "done", at: at(Y, "13:00"), doneAt: at(Y, "13:01") }, salesPush: { id: 2, at: at(T, "08:40"), status: "done", doneAt: at(T, "08:41"), kind: "gross", parts: { gross: { status: "done", doneAt: at(T, "08:41") } } }, collectLog: [{ t: `${T} 09:33`, r: "fresh", why: "fresh" }] };
  G.days(back(45), Y).forEach((d) => { const t = at(G.addDay(d, 1), "08:40"); D.forecast[d] = { act: "90" }; D["menuDay." + d] = { at: t, rows: [1], h: { menu: "메뉴명(S)" } }; D["setDay." + d] = { at: t, rows: [1] }; D["misRecv." + d] = { at: t, rows: [1] }; D["misOrder." + d] = { at: t, rows: [1] }; });
  D.misRecvScan = { at: at(T, "08:42"), to: Y, days: 9 }; D.misOrderScan = { at: at(T, "08:42"), to: Y, days: 9 }; D.misXferScan = { at: at(T, "08:42"), to: T, days: 2 }; if (less) less(D); return D;
};
const go = (hm, less, o) => { const now = at(T, hm); return phone(base(now, less), now, { min: "1.19.2", ...o }); };

let r = go("10:05"); ok("다 있는 아침 → 보낼 것도 기록할 것도 없음", !r.send.length && !r.note.length && r.brief.length === 3, r);

// ---- 끊긴 자료: 12/31 전 상황판(gwHealth)의 빨강 기준과 날마다·때마다 같은가
const cut = { gross: (D, k) => { G.days(back(k), back(1)).forEach((d) => { D.forecast[d].act = ""; }); }, menu: (D, k) => { G.days(back(k), back(1)).forEach((d) => { delete D["menuDay." + d]; }); }, orders: (D, k) => { D.misOrderScan.to = back(k + 1); }, recv: (D, k) => { D.misRecvScan.to = back(k + 1); } };
const NM = { gross: "실제 매출", menu: "메뉴 판매", orders: "주문현황", recv: "입고현황" }, WARN = { gross: 1, menu: 1, orders: 2, recv: 2 }; let same = 0, diff = [];
Object.keys(cut).forEach((k) => ["09:10", "10:05", "11:30", "16:05", "20:05"].forEach((hm) => { for (let miss = 0; miss <= 20; miss++) {
  const want = back(+hm.slice(0, 2) >= 11 ? 1 : 2), have = back(miss + 1), old = G.diffDay(have, want) > WARN[k] && +hm.slice(0, 2) < 12, neu = go(hm, (D) => cut[k](D, miss)).send.some((x) => x.startsWith(NM[k])); if (old === neu) same++; else diff.push([k, hm, miss, old, neu]);
} }));
ok(`끊긴 자료를 알리는 날·때가 예전과 같음 (${same}가지)`, same === 4 * 5 * 21 && !diff.length, diff);
r = go("10:05", (D) => { D.misRecvScan = { at: at(T, "09:23"), from: back(30), to: back(1), days: 0 }; G.days(back(5), back(1)).forEach((d) => { delete D["misRecv." + d]; }); });
ok("0줄인데 '어제까지'라고 적힌 입고 도장(12/31) → 정말 있는 날로 봐서 알림", r.send.some((x) => x.startsWith("입고현황")), r);

// ---- PC 신호: 폰에는 예전처럼 하루 넘을 때만. 한 시간 꺼진 것은 기록만
r = go("10:05", (D) => { D.misAgent.at = at(T, "10:05") - 70 * 60e3; }); ok("PC 한 시간 남짓 꺼짐 → 안 보내고 기록만", !r.send.length && r.note.some((x) => /매장 PC/.test(x)), r);
r = go("10:05", (D) => { D.misAgent.at = at(T, "10:05") - 26 * 3600e3; }); ok("PC 하루 넘게 신호 없음 → 오전에 알림", r.send.length === 1 && /매장 PC/.test(r.send[0]), r);
r = go("16:05", (D) => { D.misAgent.at = at(T, "16:05") - 26 * 3600e3; }); ok("같은 일도 오후에는 안 보냄", !r.send.length, r);

// ---- 자동 수집 빨강
const auto = { k: "auto", t: "자동 수집", v: "12/29 10:13 로그인 풀림", s: "bad", sub: "사람이 확인 · GW 로그인" }, fail = (D) => { cut.gross(D, 1); D.salesPush = { id: 9, at: at(T, "10:02"), status: "error", doneAt: at(T, "10:02") + 2e4, kind: "gross", text: "PC가 0초 만에 멈춤 · 멈춘 곳: GW 로그인 2번 실패 · 23분 쉬고 다시 (아이디·비밀번호 확인 · 계정 잠김 방지)" }; D.collectLog.push({ t: `${T} 10:13`, r: "fail", why: "login" }); };
r = go("16:05", fail, { rows: [auto] }); ok("로그인이 막혀 자료가 없음 → 오후에도 알리고 할 일을 붙임", r.send.length === 1 && /로그인/.test(r.send[0]) && /[가-힣]/.test(r.do), r);
r = go("16:05", (D) => { D.collectLog.push({ t: `${T} 10:13`, r: "fail", why: "login" }); }, { rows: [auto] }); ok("그 뒤에 다 채워졌으면 → 낡은 빨강을 보내지 않음 (상황판과 같은 말)", !r.send.length, r);
r = go("16:05", (D) => { D.collectLog.push({ t: `${T} 10:13`, r: "fail", why: "sum" }); }, { rows: [{ ...auto, v: "합계 다름" }] }); ok("합계가 달랐던 것은 자료가 있어도 알림", r.send.length === 1, r);
r = go("16:05", null, { rows: [{ ...auto, v: "12/27 09:33 최신", sub: "예약 작업이 안 돈 것 같음" }] }); ok("예약 작업이 안 돈 것도 그대로 알림", r.send.length === 1, r);
r = go("20:05", fail, { rows: [auto] }); ok("저녁 차례에는 GW 줄이 없음", !r.send.length, r);
r = go("10:05", null, { rows: [{ k: "sum", t: "합계 대조", v: "다른 날 2", s: "bad" }, { k: "events", t: "행사 일정", v: "9일 전 갱신", s: "bad" }, { k: "push", t: "발주 전송", v: "확인 필요", s: "bad" }, { k: "login", t: "GW·MIS 연결", v: "막힘", s: "bad" }] });
ok("상황판에 새로 생긴 줄(발주 전송·연결)은 폰에 안 보냄 (KM이 켜기 전까지), 있던 줄만", r.send.join() === "합계 대조 다른 날 2,행사 일정 9일 전 갱신", r);

// ---- 새 종류는 기록만
r = go("13:20", (D) => { D.misPush = { id: 5, date: T, at: at(T, "13:00"), status: "error", doneAt: at(T, "13:02"), text: "MIS 창이 닫힘", code: "closed", saved: 0, total: 5 }; });
ok("발주 전송 멈춤 → 폰에는 안 보내고 기록만", !r.send.length && r.note.some((x) => /발주 전송/.test(x)), r);

// ---- 새 서버의 답을 그대로 씀
const S = { health: { rows: [{ k: "login", t: "GW·MIS 연결", v: "x", s: "bad", why: "까닭", do: "서버가 준 할 일" }] }, alerts: [{ title: "서버 알림" }], brief: ["가", "나", "다"], pcAt: at(T, "16:04"), alertMode: "log", sent: [] };
r = go("16:05", fail, { rows: [auto], srv: S }); ok("새 서버 답(건강·알림·세 줄)이 있으면 그것을 씀", r.do === "서버가 준 할 일" && r.brief.join() === "가,나,다" && r.note.includes("알림: 서버 알림"), r);
r = go("16:05", fail, { rows: [auto], srv: { ...S, alertMode: "on", sent: [{ key: `data:${T}:login`, at: 1 }] } }); ok("새 서버가 같은 일을 이미 폰에 보냈으면 겹쳐 보내지 않음", !r.send.length, r);
r = go("10:05", (D) => { D.misAgent.at = at(T, "10:05") - 26 * 3600e3; }, { srv: { ...S, pcAt: at(T, "10:04") } }); ok("서버가 방금 본 PC 신호가 있으면 꺼졌다고 하지 않음", !r.send.length, r);

const D = base(at(T, "10:05")); const s0 = JSON.stringify(D); fill(D, at(T, "10:05")); phone(D, at(T, "10:05")); ok("받은 자료를 고치지 않음 (읽기만)", JSON.stringify(D) === s0);
console.log(bad ? `\n실패 ${bad} / ${n}` : `\n모두 통과: ${n}`); process.exit(bad ? 1 : 0);
