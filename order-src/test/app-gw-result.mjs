// [GW 전송] 결과 화면 시험 (12/31 GW 에이전트 2.0): 첫 줄 · 눌러서 보는 창(까닭·할 일·마감까지·단추) · 취소 · 멈춤 알아채기 · 마감 뒤 최종 대조 · MIS와 대조 · 추정. 자료는 모두 지어낸 것
//   node order-src/test/app-gw-result.mjs
import { world, ok, eq, done, until, sleep, at, inp, reqOf, C, D0 } from "./gw/_app-world.mjs";
const IT = { 900001: 3, 900005: 2 }, KN = (q, t) => ({ date: D0, at: t || Date.now(), q: q || IT });
const P = (m) => ({ date: D0, id: Date.now() - 40e3, at: Date.now() - 40e3, n: 2, by: "t1", startAt: Date.now() - 38e3, doneAt: Date.now() - 19e3, status: "done", saved: 2, total: 2, sv: "m31a", mode: "", req: reqOf(IT), ...m });
const E = (m) => P({ status: "error", saved: 0, ...m });
// 시트에 그 결과를 두고 화면을 새로 열어 → 첫 줄과 창
const show = async (w, p, kv) => { w.put("misPush", p); Object.entries(kv || {}).forEach(([k, v]) => w.put(k, v)); await w.open(); const b = await w.bar(), tapped = await w.click("#misBar .mis-s"); const s = await until(async () => { const x = await w.sheet(); return x.open ? x : null; }, 900) || (await w.sheet()); return { b, s, tapped }; };
const T = (s) => s.rows.map((r) => r[0]).join("|");

{ // ---------- 1. 끝난 전송 ----------
  const w = await world({ now: "13:00" });
  let r = await show(w, P(), { misKnown: KN() }); ok("저장 완료: 언제 · 몇 개", /^✓ 1[23]:\d\d 저장 완료 2\/2개$/.test(r.b.st), r.b.st); const H0 = r.b.h; ok("끝난 뒤에도 눌러 볼 수 있음", r.b.tap && r.s.open && /MIS 저장 완료 · 2개 중 2개 · 21초/.test(r.s.head), r.s); ok("alert 창을 안 띄움", w.dialogs.every((d) => d.type !== "alert"), w.dialogs); ok("저장 완료 창에 '다시 보내기'를 권하지 않음 · 목록 복사 없음", !r.s.btn.some((t) => /다시 보내기|복사/.test(t)), r.s.btn);
  r = await show(w, P({ res: { adopt: ["시험감자 앱 3 → MIS 5"], zero: ["시험오일 2 → 0"], keep: ["남의 품목 1"], late: ["시험면 2 → 4"], dlg: ["단종 예정 품목이에요"], nocode: ["시험버섯"] } }), { misKnown: KN({ 900001: 5, 900005: 2 }), ["input." + D0]: inp({ "시험감자": 5, "시험상추": 2 }) });
  ok("볼 것이 있으면 첫 줄에 몇 개인지 · 카드는 안 커짐", r.b.st === "✓ 저장 완료 · 알릴 것 5개" && r.b.h === H0, [r.b, H0]); ok("창에 따라간 것 · 지운 것 · 그대로 둔 것 · 보내는 사이 바뀐 것 · 안내창 · 코드 없음", ["MIS에서 직접 고친 값", "0으로", "그대로 둔 품목", "보내는 사이", "MIS 안내", "품목코드가 없어"].every((k) => T(r.s).includes(k)) && JSON.stringify(r.s.rows).includes("시험감자 앱 3 → MIS 5"), r.s.rows);
  /* 보낸 뒤 앱 수량을 바꿈 */
  r = await show(w, P(), { misKnown: KN(), ["input." + D0]: inp({ "시험감자": 7, "시험상추": 2, "시험면": 1 }) }); ok("보낸 뒤 바꾼 수량을 첫 줄에(고친 것 + 새로 넣은 것)", r.b.st === "⚠ 전송 뒤 바꾼 수량 2개" && r.b.h === H0, r.b); ok("창에 앱과 MIS 수량을 나란히 · 다시 보내기", /시험감자 앱 7 · MIS 3/.test(JSON.stringify(r.s.rows)) && r.s.btn.includes("다시 보내기"), r.s);
  await w.close();
  /* 폰 폭마다: 앱이 고른 가장 자세한 글이 실제로 한 줄 (숫자 1이 많은 때 두 줄로 넘어가던 것) */
  { const two = []; for (const vw of [360, 375, 390, 412, 430]) { const x = await world({ now: "13:30", vw }), t0 = at("13:00"); for (const ms of [60e3, 71e3, 21e3]) { x.put("misPush", P({ id: t0, at: t0, startAt: t0, doneAt: t0 + ms })); x.put("misKnown", KN(IT, t0 + ms)); await x.open(); const n = await x.pg.evaluate(() => { const e = document.querySelector("#misBar .mis-s"); return [e.textContent, Math.round((e.querySelector("span") || e).getBoundingClientRect().height)]; }); if (n[1] > 20) two.push([vw, ...n]); } await x.close(); } eq("360~430 폭 모두 첫 줄은 한 줄", two, []); }
  const w2 = await world({ now: "13:00", vw: 1280, vh: 800 }); r = await show(w2, P({ res: { adopt: ["시험감자 앱 3 → MIS 5"], zero: ["시험오일 2 → 0"] } }), { misKnown: KN({ 900001: 5, 900005: 2 }), ["input." + D0]: inp({ "시험감자": 5, "시험상추": 2 }) }); ok("넓은 화면: 같은 뜻을 더 자세히, 역시 한 줄", /알릴 것 2개$|0으로 1$/.test(r.b.st) && r.b.h <= H0 + 2, [r.b, H0]); r = await show(w2, P(), { misKnown: KN(), ["input." + D0]: inp({ "시험감자": 3, "시험상추": 2 }) }); ok("넓은 화면: 몇 초까지", /저장 완료 2\/2개 · 21초$/.test(r.b.st), r.b); await w2.close();
}
{ // ---------- 2. 실패: 까닭 + 할 일 + 마감까지 + 단추 (원인마다) ----------
  const w = await world({ now: "13:40" }); let bad = [], hs = new Set();
  for (const k of ["gwlogin", "gwpw", "gwlock", "popup", "mislogin", "vpn", "closed", "hang", "slow", "gwmenu", "sheet", "unsure", "screen", "deadline", "nogroup"]) { const r = await show(w, E({ code: k, text: "PC가 적은 글" })); const c = C.codeOf(k); hs.add(r.b.h); if (!(/^⚠ (1[23]:\d\d )?[가-힣A-Z]/.test(r.b.st) && !/확인 필요/.test(r.b.st) && r.s.open && r.s.head.includes(c.t) && r.s.do.length > 5 && /마감\(14:30\)까지 50분|마감\(14:30\)까지 49분/.test(r.s.left) && r.s.btn.some((t) => /^MIS 목록 복사 · 2개$/.test(t)) && r.s.btn.includes("다시 보내기") === (k !== "deadline"))) bad.push([k, r.b.st, r.s]); }
  eq("원인 15가지: 첫 줄에 까닭, 창에 할 일·남은 시간·[목록 복사]·[다시 보내기](마감 뒤 거절은 빼고)", bad, []); eq("까닭이 길어도 카드 높이는 같음(한 줄)", hs.size, 1);
  let r = await show(w, E({ code: "short", saved: 1, total: 2, text: "글", res: { miss: ["시험상추 2"], dlg: ["주문할 수 없는 품목입니다"] } }), { misKnown: KN({ 900001: 3, 900005: 0 }) });
  ok("일부만: 몇 개 들어갔고 무엇이 안 들어갔나", r.b.st === "⚠ 1/2개만 저장 · 확인 1개" && /안 들어간 품목 1개/.test(T(r.s)) && /시험상추/.test(JSON.stringify(r.s.rows)) && /주문할 수 없는/.test(JSON.stringify(r.s.rows)), r.s); eq("복사는 남은 품목만", [r.b.copy, r.s.btn.filter((t) => /복사/.test(t))], ["MIS 목록 복사 · 1개", ["MIS 목록 복사 · 1개"]]);
  await w.press("MIS 목록 복사", "#gwDlg"); await sleep(200); const clip = await w.pg.evaluate(() => navigator.clipboard.readText()).catch((e) => String(e)); ok("복사한 글에 남은 품목만", /시험상추 2KG/.test(clip) && !/시험감자/.test(clip), clip);
  await w.press("다시 보내기", "#gwDlg"); ok("[다시 보내기]는 목록 확인부터", !!(await until(async () => (await w.conf()).open, 2500)) && !(await w.sheet()).open, await w.conf()); await w.press("취소", "#misDlg");
  r = await show(w, E({ code: "", res: undefined, sv: undefined, saved: 1, total: 2, text: "⚠ 확인 필요\n[온세물류] 시험면 앱 2 / MIS 1\n온세물류: 1/2개 저장" })); ok("옛 스크립트의 글만 있어도 품목을 뽑아 보여 줌", /확인할 품목 1개/.test(T(r.s)) && /시험면 \(앱 2 · MIS 1\)/.test(JSON.stringify(r.s.rows)) && r.s.rawOpen, r.s);
  r = await show(w, E({ code: "hang", unsure: 1, ext: 1, saved: undefined, total: undefined })); ok("어디까지 들어갔는지 모르면 모른다고", /어디까지 들어갔는지 모름/.test(r.b.st) && /확인하지 못했어요/.test(r.s.all), r.s); await w.close();
}
{ // ---------- 3. 마감이 가까우면 눈에 띄게 ----------
  const w = await world({ now: "14:08" }); let r = await show(w, E({ code: "popup" })); ok("30분 안: 카드 제목 자리에 남은 분 · 창에도 빨갛게", /^마감 2[12]분 전$/.test(r.b.title) && r.b.hot && r.s.hot && /2[12]분/.test(r.s.left), [r.b, r.s]); const h1 = r.b.h;
  w.put("misPush", null); await w.open(); let b = await w.bar(); ok("아직 안 보냈어도 남은 분", b.hot && /마감 2[12]분 전/.test(b.title), b); r = await show(w, P(), { misKnown: KN() }); ok("다 들어갔으면 재촉하지 않음", !r.b.hot && r.b.title === "GW 자동입력", r.b); await w.close();
  const w2 = await world({ now: "13:00" }); const r2 = await show(w2, E({ code: "popup" })); ok("카드 높이는 그대로(남은 분은 제목 자리)", h1 === r2.b.h, [h1, r2.b.h]); await w2.close();
  const w3 = await world({ now: "14:41" }); const r3 = await show(w3, E({ code: "deadline" })); ok("마감이 지났으면 그렇게 말하고 [다시 보내기]를 안 권함", /마감\(14:30\)이 지났어요/.test(r3.s.left) && !r3.s.btn.includes("다시 보내기") && !r3.b.hot, r3.s); await w3.close();
}
{ // ---------- 4. 취소: 이미 들어간 품목 ----------
  const w = await world({ now: "13:00" }); let r = await show(w, E({ code: "cancel", text: "⏹ 전송 취소함\n온세물류: 1개 저장", saved: 1, total: 2, res: { miss: ["시험상추 2"] } }), { misKnown: KN({ 900001: 3 }) });
  ok("첫 줄에 들어간 수", r.b.st === "⏹ 전송 취소 · 1개는 들어감", r.b.st); ok("창에 이미 들어간 품목 이름·남은 품목·다시 보내면", /2개 중 1개는 MIS에 들어감/.test(r.s.head) && JSON.stringify(r.s.rows[0]) === '["MIS에 이미 들어간 품목 1개","시험감자 3"]' && /시험상추/.test(r.s.all) && /건너뛰고/.test(r.s.do) && !r.s.red, r.s);
  await w.press("닫기", "#gwDlg"); await w.close();
  /* 누르는 순간의 취소: 매장 PC가 아직 안 가져간 전송 */
  const w2 = await world({ now: "13:00", pc: 0 }); await w2.go(); await w2.yes(); ok("기다리는 중에 [전송 취소]", !!(await until(async () => (await w2.bar()).stop, 3000))); await w2.click("#misStop"); const p = await until(() => { const x = w2.push(); return x && x.status === "error" ? x : null; }, 5000); ok("시트에 취소로", p && p.code === "cancel" && /^⏹/.test(p.text) && p.req && p.req.items["900001"] === 3, p); ok("첫 줄에 취소", !!(await until(async () => /^⏹ 1[23]:\d\d 전송 취소$/.test((await w2.bar()).st), 4000)), await w2.bar()); await w2.click("#misBar .mis-s"); ok("창에 'MIS는 그대로'", /전송을 취소했어요 · MIS는 그대로/.test((await w2.sheet()).head), await w2.sheet()); await w2.close();
}
{ // ---------- 5. 멈춤 알아채기 (감사 GA-16: 예전에는 7분·13분) ----------
  const runs = { v: 1, list: Array.from({ length: 19 }, (_, i) => ({ id: i, k: "push", src: "phone", t0: at("13:00", C.addDay(D0, -1 - i)), t1: at("13:00", C.addDay(D0, -1 - i)) + [21, 19, 22, 20, 23, 18, 21, 32, 24, 20, 389, 21, 22, 19, 25, 20, 21, 23, 20][i] * 1e3, ok: 1, n: 9, m: 9 })) };
  const go = async (hm, sec, m, D) => { const w = await world({ now: hm, kv: { gwRuns: runs } }); w.put("misPush", { ...P({ status: "running", doneAt: undefined, saved: undefined, total: undefined }), id: Date.now() - sec * 1e3, at: Date.now() - sec * 1e3, startAt: Date.now() - (sec - 4) * 1e3, ...m }); w.put("misAgent", { at: Date.now() - sec * 1e3, mode: "ondemand", ver: "1.19.2", auto: 1, ...D }); await w.open(); await w.click("#misBar .mis-s"); const r = { w, b: await w.bar(), s: await w.sheet() }; return r; };
  let r = await go("13:00", 80); ok("80초: 아직 조용(평소 21초 · 가끔 6분)", !/오래|멈춘/.test(r.b.st), r.b.st); await r.w.tick(14e3); ok("94초: 멈춘 것 같다고 알림 · 평소와 지금 시간", !!(await until(async () => /^멈춘 것 같아요 · 1분 3\d초째$/.test((await r.w.bar()).st), 4000)), await r.w.bar());
  await r.w.click("#misBar .mis-s"); const s = await until(async () => { const x = await r.w.sheet(); return x.open ? x : null; }, 2000); ok("창에 평소와 지금 시간 · 할 일 · 마지막 신호 · 목록 복사", s && /^멈춘 것 같아요 · 평소 21초, 지금 1분 \d+초째$/.test(s.head) && /매장 PC 화면을 봐 주세요/.test(s.do) && /마지막 신호/.test(T(s)) && s.btn.some((t) => /복사/.test(t)), s); ok("카드에도 목록 복사가 나옴", /복사/.test((await r.w.bar()).copy));
  /* 매초 도는 글 때문에 단추가 새로 만들어지면 누르던 손가락이 헛눌림 → 같은 단추가 그대로 있어야 함 */
  await r.w.pg.evaluate(() => { window.__n = ["#misStop", "#misCopy", "#gwDlg [data-gw=copy]", "#gwDlg [data-gw=x]", "#gwDlg .gw-body > *"].map((q) => document.querySelector(q)); }); const h0 = [(await r.w.bar()).st, (await r.w.sheet()).head]; await sleep(3200);
  { const live = await r.w.pg.evaluate(() => window.__n.map((x) => (x ? x.isConnected : null))); ok("초가 바뀌어도 카드와 창의 단추는 그대로(글자만 바뀜)", live.every(Boolean) && (await r.w.bar()).st !== h0[0] && (await r.w.sheet()).head !== h0[1], [live, h0, await r.w.bar(), await r.w.sheet()]); } eq("창을 열면 초점은 제목에(단추가 눌린 듯 보이지 않게)", await r.w.pg.evaluate(() => document.activeElement.id), "gwT"); await r.w.close();
  r = await go("13:00", 100, { prog: "온세물류 저장됨 · 전체 1/2개", progAt: Date.now() - 4e3 }); r.w.put("misPush", { ...r.w.push(), progAt: Date.now() - 3e3 }); await r.w.open(); ok("소식이 오고 있으면 '오래 걸려요'(멈췄다고 안 함)", /^오래 걸려요 · 1분 4\d초째$/.test((await r.w.bar()).st), await r.w.bar()); await r.w.close();
  r = await go("14:18", 64); ok("14:15 뒤에는 60초부터", /멈춘 것 같아요/.test(r.b.st), r.b.st); await r.w.close();
}
{ // ---------- 6. 매장 PC가 꺼져 있음 ----------
  const w = await world({ now: "13:00", kv: { misAgent: { at: at("09:12"), mode: "ondemand", ver: "1.19.2", auto: 1 } } }); let b = await w.bar(); ok("보내기 전부터 알림", b.st === "매장 PC 신호 없음 · 3시간 전" && b.tap, b); await w.go(); await w.yes(); b = (await until(async () => { const x = await w.bar(); return /PC 켜면 자동 입력/.test(x.st) ? x : null; }, 3000)) || (await w.bar()); ok("보낸 뒤: 켜면 자동 입력 · 막대에 마지막 신호", b.st === "PC 켜면 자동 입력" && b.run === "매장 PC 꺼짐 · 마지막 신호 3시간 전", b); await w.click("#misBar .mis-s"); const s = await w.sheet(); ok("창: 켜 달라는 할 일 · 목록 복사 · 언제까지 기다리나", /켜/.test(s.do) && /14:30까지는 스스로/.test(s.all) && s.btn.some((t) => /복사/.test(t)) && !s.btn.includes("다시 보내기"), s);
  /* PC가 켜져 끝냄: 열어 둔 창이 같이 바뀜 */ w.take(); w.end(); ok("창을 열어 둔 채 끝나면 창 글도 바뀜", !!(await until(async () => /저장 완료/.test((await w.sheet()).head), 9000)), await w.sheet()); await w.close();
}
{ // ---------- 7. 마감 뒤 최종 대조 (GA-07) ----------
  const rows = (q) => ({ at: at("14:36"), rows: Object.entries(q).map(([c, n]) => ({ code: c, name: "x", qty: n })) }), done1 = () => P({ id: at("13:00"), at: at("13:00"), startAt: at("13:00"), doneAt: at("13:01") });
  const w = await world({ now: "14:50" }); let r = await show(w, done1(), { misKnown: KN(IT, at("13:01")), ["misOrder." + D0]: rows({ 900001: 3, 900005: 2, 5555: 9 }) }); ok("다 같으면 초록 한 줄", r.b.st === "✓ MIS 최종 주문과 모두 같음" && /ok/.test(r.b.cls) && /2개 모두 같음/.test(r.s.all), r);
  r = await show(w, done1(), { ["misOrder." + D0]: rows({ 900001: 1, 5555: 9 }) }); ok("다르면 빨강 한 줄", /^⚠ MIS 최종 주문과 2개 다름$/.test(r.b.st) && /bad/.test(r.b.cls), r.b); ok("창: 무엇이 어떻게 다른지 · 전화하라고", /시험감자 앱 3 · MIS 1/.test(r.s.all) && /MIS에 없는 품목 1개/.test(r.s.all) && /전화/.test(r.s.do), r.s);
  r = await show(w, { ...done1(), fin: { at: at("14:36"), n: 2, same: 2, diff: [], miss: [], extra: [] } }); ok("서버가 대조해 둔 것이 있으면 그것", r.b.st === "✓ MIS 최종 주문과 모두 같음", r.b.st); await w.close();
}
{ // ---------- 8. MIS와 대조 (넣지 않고 읽기만) ----------
  const w = await world({ now: "13:00" }); let r = await show(w, E({ code: "unsure", unsure: 1, saved: 1, total: 2 })); ok("새 스크립트가 넣은 전송이면 [MIS와 대조]", r.s.btn.includes("MIS와 대조"), r.s.btn); const old = w.push(); await w.press("MIS와 대조", "#gwDlg"); const p = await until(() => { const x = w.push(); return x && x.mode === "check" ? x : null; }, 5000);
  ok("대조 요청: 마지막에 보낸 목록 그대로 · 앞 전송을 기억", p && p.status === "pending" && C.reqBad(p.req, D0) === "" && JSON.stringify(p.req.items) === JSON.stringify(IT) && p.prev && p.prev.id === old.id && p.prev.saved === 1, p); w.take(); ok("'대조하는 중'", !!(await until(async () => /MIS와 대조하는 중/.test((await w.bar()).st), 8000)), await w.bar());
  w.end({ chk: { n: 2, same: 1, diff: [{ code: "900005", name: "시험상추", app: 2, mis: 1 }], miss: [], extra: [] } }); ok("결과: 몇 개가 다른지", !!(await until(async () => /MIS와 1개 다름/.test((await w.bar()).st), 9000)), await w.bar()); await w.click("#misBar .mis-s"); const s = await w.sheet(); ok("창: 무엇이 다른지와 할 일", /시험상추 앱 2 · MIS 1/.test(s.all) && s.btn.includes("다시 보내기"), s); await w.close();
  const w2 = await world({ now: "13:00", srv: "old" }); r = await show(w2, E({ code: "", res: undefined, sv: undefined, text: "PC가 멈춤" })); ok("옛 서버·옛 스크립트면 [MIS와 대조]가 없음(보통 전송으로 들어가 버리므로)", r.s.open && !r.s.btn.includes("MIS와 대조"), r.s.btn); await w2.close();
}
{ // ---------- 9. 모르는 원인: 서버의 진단을 '추정'으로 ----------
  const doc = { by: "doctor", say: "MIS 화면이 늦게 열린 것 같아요", cause: "slow", act: "조금 뒤 다시", do: "5분 뒤 다시 보내기", sure: "low" };
  const w = await world({ now: "13:00", ask: doc }); let r = await show(w, E({ code: "", text: "알 수 없는 글 담당 메일 " + ["aaa", "example.com"].join("@") + " " + ["010", "0000", "0000"].join("-") })); const g = await until(async () => (await w.sheet()).guess, 4000); eq("추정이라고 적고 할 일까지", g, "MIS 화면이 늦게 열린 것 같아요 · 5분 뒤 다시 보내기"); const q = w.posts.find((x) => x.action === "gw"); ok("물을 때 메일·전화번호를 가림", q && /알 수 없는 글/.test(q.ask) && !/aaa@|010-0000/.test(q.ask), q); await sleep(600); eq("한 번만 물음", w.posts.filter((x) => x.action === "gw").length, 1); await w.close();
  const w2 = await world({ now: "13:00" }); r = await show(w2, E({ code: "", text: "알 수 없는 글" })); await sleep(900); eq("규칙 답뿐이면 추정 칸 없음", (await w2.sheet()).guess, ""); await w2.close();
}
{ // ---------- 10. 지난 발주일 전송이 실패로 끝난 채 ----------
  const y = C.addDay(D0, -1), w = await world({ now: "09:20", kv: { misPush: { ...P(), date: y, id: at("14:00", y), at: at("14:00", y), startAt: at("14:00", y), doneAt: at("14:03", y), status: "error", code: "gwlogin", saved: 0 } } }); let b = await w.bar(); ok("아침에 어제 실패를 알림", b.st === "⚠ 어제 전송이 실패로 끝남", b); await w.click("#misBar .mis-s"); ok("창에 언제·왜 · [확인했어요]", /^어제 14:03 전송 · /.test((await w.sheet()).head) && (await w.sheet()).btn.includes("확인했어요"), await w.sheet()); await w.press("확인했어요"); await sleep(300); b = await w.bar(); ok("누르면 사라지고, 새로 열어도 안 뜸", !/실패로 끝남/.test(b.st), b); await w.open(); b = await w.bar(); ok("새로 열어도", !/실패로 끝남/.test(b.st), b); await w.close();
}
{ // ---------- 11. 다른 화면을 보는 사이 끝남 · 늦게 바뀐 상태 ----------
  const w = await world({ now: "13:00" }), p0 = P({ status: "running", doneAt: undefined, saved: undefined, total: undefined, text: undefined }); w.put("misPush", p0); await w.open(); ok("넣는 중", (await w.bar()).live === "run", await w.bar()); await w.pg.evaluate(() => window.__go("set")); await sleep(300); w.end(); ok("다른 화면에서도 끝난 것을 알림", !!(await until(async () => /저장 완료/.test(await w.toast()), 9000)), await w.toast()); await w.close();
  /* 넣는 중에 적힌 원인 코드·미확인 표시가 끝난 뒤 남으면 안 됨. 전체 받기를 막아 상태 답만으로 */
  const w2 = await world({ now: "13:00" }), e = P({ status: "running", code: "hang", unsure: 1, doneAt: undefined, saved: undefined, total: undefined, text: "멈춤" }); w2.put("misPush", e); await w2.open(); w2.fail = (g, q) => (g && !q.status ? "drop" : 0); const S = () => w2.pg.evaluate(() => { const x = window.__orderCalc.db().misPush; return { st: x.status, code: x.code || "", unsure: x.unsure || 0 }; }); eq("앞: 원인이 적혀 있음", await S(), { st: "running", code: "hang", unsure: 1 });
  const { code, unsure, ...rest } = e; w2.put("misPush", { ...rest, status: "done", doneAt: Date.now(), saved: 2, total: 2, text: "✓ 저장 완료 2/2" }); await until(async () => (await S()).st === "done", 9000); eq("끝나면 지난 원인이 남지 않음", await S(), { st: "done", code: "", unsure: 0 }); await w2.close();
}
await done("GW 전송 결과 화면");
