// 휴대폰 알림 (GW_ALERT): 지난 사고 다섯 건을 되살려 10분 안에 알아채는지 · 정상 14일에 헛알림이 없는지 · 같은 일은 한 번만 · 못 보내면 세 번까지 · 보내는 동안 쓰기 줄을 안 잡는지
//  진짜 휴대폰 알림은 안 보냄(가짜 fetch). 자료는 모두 지어낸 것
import { world, full, seed, store, ok, eq, done, quiet, C, T, Y, at, MIN, SEC } from "./_gw.mjs";
const ON = { GW_ALERT: "on" }, LAB = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;
// 라벨 허브 흉내: 받은 글을 모아 둠. o.reply(횟수) → 답
const hub = (w, reply) => { const got = [], raw = w.g.ctx.LockService; let held = 0; w.g.ctx.LockService = { getScriptLock: () => { const l = raw.getScriptLock(); return { tryLock: (ms) => { const r = l.tryLock(ms); if (r) held++; return r; }, waitLock: (ms) => { l.waitLock(ms); held++; }, releaseLock: () => { held--; l.releaseLock(); } }; } };
  w.g.ctx.__fetch = (url, opt) => { const b = JSON.parse(opt.payload); got.push({ t: w.now, url, ...b, held }); return { getResponseCode: () => 200, getContentText: () => (reply ? reply(got.length) : '{"ok":true,"sent":2}') }; }; return got; };
const LOG = (w) => (((w.peek("gwLearn") || {}).alert) || {}).log || [];

// ---- 1 사고 다섯 건: 그날 모양 그대로 → 알아챈 때까지 몇 분 ----
const days = (o, spec, d) => { const w = seed(world({ now: C.atK(d, 400), noPc: 1, props: { ...ON } }), d), got = hub(w), S = store(w, spec, o); return { w, got, S }; };
[["old", "old"], ["new", "new"]].forEach(([script, phone]) => {
  const tag = `(${script === "old" ? "옛" : "새"} 수집 스크립트 · ${phone === "old" ? "옛" : "새"} 폰)`, app = [[540, 542], [720, 730]];
  const go = (name, day, from, key, spec, to) => { const { got, S, w } = days({ script, phone, cloud: 1 }, (d) => ({ on: 500, off: 1350, app, ...(spec(d) || {}) }), day); S.run(C.atK(day, to)); const hit = LOG(w).filter((x) => key.test(x.key))[0], min = hit ? (hit.at - C.atK(day, from)) / MIN : null; ok(`${name} ${tag}: 10분 안에 알림`, hit && min >= 0 && min <= 10, { min, log: LOG(w).map((x) => [C.kst(x.at).t, x.key]) }); ok(`${name}: 휴대폰으로 감 · 한 번만`, hit && got.filter((g) => g.text.includes(hit.title)).length === 1 && hit.sent === 2, got.map((g) => g.text)); return { hit, w, got, min }; };
  // 12/09 넣는 중에 크롬이 다시 켜져 하던 일이 사라짐 → '넣는 중'인 채 끝
  go("12/09 넣다가 창이 사라짐", "2026-11-18", 853, /^push:\d+:slow$/, () => ({ push: 853, hang: 1, crash: [854, 856] }), 880);
  // 12/11 마감 앞 전송이 12분을 끌다 멈춤
  { const r = go("12/11 마감 앞에 끌다 멈춤", "2026-11-18", 869, /^push:\d+:slow$/, () => ({ push: 869, hang: 1 }), 900); ok("마감 앞이면 MIS 화면을 보라고 말함", /MIS 화면에서/.test(r.hit.body), r.hit); }
  // 12/27 · 12/28 이틀 이어 아침마다 GW 로그인 실패 (켠 뒤 확장이 스스로 · 09:33 · 10:13)
  ["2026-11-17", "2026-11-18"].forEach((day, i) => { const r = go(`12/2${7 + i} 아침 로그인 실패`, day, 500, /:login$/, () => ({ login: [0, 640] }), 640); ok("무엇을 할지까지", /들어가지 못|못 들어가고/.test(r.hit.title) && /비밀번호|로그인/.test(r.hit.body), r.hit); });
  // 12/31 09:23 화면마다 빈 표 (옛 스크립트는 '됨 · 조회 결과 없음'으로 적었음)
  { const r = go("12/31 화면마다 빈 표", "2026-11-18", 563, /^many:/, () => ({ on: 562, blank: [562, 575] }), 640); ok("무엇을 못 읽었고 언제 다시 하는지", /입고현황/.test(r.hit.body) && /에 스스로 다시 읽어요/.test(r.hit.body), r.hit.body); const D = r.w.peek("misRecvScan"); ok("그 뒤 스스로 다시 읽어 채움", D.to === Y && D.days > 0, D); }
});

// ---- 2 정상 14일: 옛·새 스크립트 모두 헛알림 0 (일요일은 발주 없음 · 밤 값이 다른 날 섞임) ----
[["old", "old"], ["new", "new"]].forEach(([script, phone]) => { const d0 = "2026-11-16", { S, got, w } = days({ script, phone }, (d) => ({ on: 490 + (C.dow(d) * 13) % 60, off: 1350, push: C.dow(d) === 0 ? 0 : 800 + (C.dow(d) * 11) % 60, app: [[540, 545], [720, 730], [770, 865], [1300, 1305], [1352, 1360]], diff: C.dow(d) % 2 }), d0); S.run(C.atK(C.addDay(d0, 14), 400)); eq(`정상 14일 (${script}): 알림 0`, [LOG(w).map((x) => [C.kst(x.at).day, C.kst(x.at).t, x.key]), got.length], [[], 0]); });

// ---- 3 단계: log 는 적기만 · on 은 보냄 · off 는 아무것도 ----
const stuck = (props, reply) => { const w = full(world({ now: at(T, "13:40"), props })), got = hub(w, reply); w.press({ 900001: 3 }); const id = w.now; w.tick(70 * SEC); return { w, got, id }; }; // 매장 PC가 안 받는 전송
{ const { w, got, id } = stuck({}); for (let i = 0; i < 40; i++) { w.st({ w: "app" }); w.tick(3 * SEC); } eq("기본(log): 보낼 뻔한 것만 적음", [got.length, LOG(w).map((x) => [x.key, x.sent])], [0, [[`push:${id}:wait`, undefined]]]); eq("서버가 말하는 단계", w.g.get({ api: "1", gw: "1" }).alertMode, "log"); }
{ const { w, got } = stuck({ GW_ALERT: "off" }); w.pc(60); eq("off: 적지도 않음", [got.length, LOG(w).length], [0, 0]); }
{ const { w, got, id } = stuck(ON); for (let i = 0; i < 40; i++) { w.st({ w: "app" }); w.tick(3 * SEC); } eq("on: 같은 일은 한 번만 보냄 · 보낸 수를 적음", [got.length, LOG(w).map((x) => [x.key, x.sent])], [1, [[`push:${id}:wait`, 2]]]);
  const g = got[0]; ok("라벨 허브가 받는 모양 (mis-sales.js 의 라인체크 알림과 같음)", LAB.test(g.url) && g.action === "push_notice" && g.store === "suwon" && /^\[GW\] /.test(g.text) && g.text.length <= 200 && Object.keys(g).filter((k) => !/^(t|url|held)$/.test(k)).length === 3, g); eq("보내는 동안 쓰기 줄을 안 잡음", g.held, 0); }

// ---- 4 못 보냈을 때: 다음 물음에서 다시, 세 번까지. 상태 답은 그대로 ----
quiet(() => { let n = 0; const { w, got, id } = stuck(ON, () => { n++; throw new Error("네트워크"); }); let bad = 0; for (let i = 0; i < 200; i++) { if (!w.st({ w: "app" }).ok) bad++; w.tick(3 * SEC); } eq("세 번까지만 · 상태 답은 멀쩡", [got.length, LOG(w).filter((x) => x.key === `push:${id}:wait`)[0].sent, bad], [3, 0, 0]); });
quiet(() => { const { w, got } = stuck(ON, () => { throw new Error("네트워크"); }); w.st({ w: "app" }); w.tick(3 * SEC); const n = got.length; w.g.ctx.PropertiesService.getScriptProperties().setProperty("GW_ALERT", "log"); w.tick(20 * MIN); for (let i = 0; i < 40; i++) { w.st({ w: "app" }); w.tick(3 * SEC); } eq("켰다가 '적기만'으로 내리면 못 보낸 것도 더 안 보냄", [n, got.length], [1, 1]); });
{ const { w, got, id } = stuck(ON, (n) => (n === 1 ? '{"ok":true,"wait":1}' : '{"ok":true,"sent":1}')); for (let i = 0; i < 60; i++) { w.st({ w: "app" }); w.tick(3 * SEC); } eq("30초에 하나 제한에 걸리면 다음 물음에서", [got.length, LOG(w).filter((x) => x.key === `push:${id}:wait`)[0].sent], [2, 1]); }
{ const { w, got } = stuck(ON, () => '{"ok":true,"sent":0}'); for (let i = 0; i < 60; i++) { w.st({ w: "app" }); w.tick(3 * SEC); } eq("받을 폰이 없으면(-1) 되풀이하지 않음", [got.length, LOG(w)[0].sent], [1, -1]); }
quiet(() => { const { w } = stuck(ON); const real = w.g.ctx.gwAlert_; w.g.ctx.gwAlert_ = () => { throw new Error("알림 고장"); }; const r = w.st({ w: "app" }); eq("알림이 고장 나도 상태 답은 그대로", [r.ok, r.status.misPush.status], [true, "pending"]); w.g.ctx.gwAlert_ = real; });

// ---- 5 전송이 멈춤으로 끝난 그 요청에서 바로 (다음 물음을 안 기다림) ----
{ const w = full(world({ now: at(T, "13:40"), props: { ...ON } })), got = hub(w); w.press({ 900001: 3 }); const id = w.now; w.tick(5 * SEC); w.claim(id, "a1"); w.tick(20 * SEC); const r = w.end(id, "a1", { status: "error", text: "GW에 연결 안 됨", saved: 0, total: 1 }); eq("멈춤이 적히는 순간 보냄 · 답은 그대로", [r.ok, got.length, /발주 전송이 멈췄어요/.test((got[0] || {}).text), (got[0] || {}).held], [true, 1, true, 0]); }
{ const w = full(world({ now: at(T, "13:40"), props: { ...ON } })), got = hub(w); w.press({ 900001: 3 }); const id = w.now; w.tick(5 * SEC); w.claim(id, "a1"); w.tick(20 * SEC); w.end(id, "a1", { status: "error", text: "⏹ 전송 취소함", saved: 0, total: 1 }); w.pc(120); eq("폰에서 취소한 것은 안 알림", got.length, 0); }

// ---- 6 매장 PC가 꺼져 있을 때: 묻는 것이 폰뿐 → 앱이 열려 있으면 안 준비를 말함 ----
{ const w = full(world({ now: at(T, "11:00"), props: { ...ON } })), got = hub(w); w.set(T, "12:06"); for (let i = 0; i < 12; i++) { w.g.get({ api: "1", ver: "1" }); w.tick(10 * SEC); } eq("12시 점검: 앱을 보기만 해도(버전 물음)", [got.length, LOG(w).map((x) => x.key)], [1, ["pre:" + T]]); }
{ const w = full(world({ now: at(T, "21:00"), props: { ...ON } })), got = hub(w); w.set(T, "22:40"); for (let i = 0; i < 12; i++) { w.g.get({ api: "1", ver: "1" }); w.tick(10 * SEC); } eq("밤: PC가 꺼져 마감 매출을 못 읽음", [got.length, LOG(w).map((x) => x.key)], [1, ["close:" + T]]); }

// ---- 7 하루 여섯 개까지 · 기록은 마흔 줄까지 ----
{ const w = full(world({ now: at(T, "13:00"), props: { ...ON } })), got = hub(w); for (let i = 0; i < 9; i++) { w.press({ 900001: 3 + i }); const id = w.now; w.tick(3 * SEC); w.claim(id, "b" + i); w.tick(3 * SEC); w.end(id, "b" + i, { status: "error", text: "MIS 창이 응답 없음", saved: 0, total: 1 }); w.tick(5 * MIN); w.st({ w: "app" }); } eq("전송이 아홉 번 멈춰도 전송 알림은 하루 여섯 번까지", [got.filter((g) => /발주 전송이 멈췄어요/.test(g.text)).length, LOG(w).filter((x) => /^push:/.test(x.key)).length, got.length - 6], [6, 6, 1]); } // 하나 더 = '매장 PC가 못 들어가고 있어요' (자료 쪽)
done("휴대폰 알림");
