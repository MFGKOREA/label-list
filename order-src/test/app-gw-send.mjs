// [GW 전송] 보내기 전 화면 시험 (12/31 GW 에이전트 2.0): 보낼 목록·코드 없는 품목·0으로 지울 품목·못 보낼 수량·자정·같은 목록 두 번·신호 끊김. 자료는 모두 지어낸 것
//   node order-src/test/app-gw-send.mjs
import { world, ok, eq, done, until, sleep, at, inp, reqOf, C, D0 } from "./gw/_app-world.mjs";
const KN = { date: D0, at: at("09:30"), q: { 900001: 3, 900004: 2, 777777: 9 }, p: {} }; // 지난 대조값: 앱 품목 둘 + 사람이 MIS에 바로 넣은 남의 품목 하나
const hist = (o, days) => Object.fromEntries((days || [1, 2, 3, 5, 6, 7, 8, 9]).map((k) => ["input." + C.addDay(D0, -k), inp(o)])); // 지난 발주 기록 (평소 수량)

{ // ---------- 1. 말없이 빠지던 것과 0이 되는 것을 이름과 함께 (UP-04 · 감사 N1) ----------
  const w = await world({ input: { "시험감자": 3, "시험상추": 2, "시험버섯": 4, "시험오일": "" }, kv: { misKnown: KN } }); eq("단추에 보낼 품목 수", (await w.bar()).go, "GW 전송 2");
  ok("목록 확인 창이 뜸", (await w.go()) === "conf"); let c = await w.conf();
  ok("품목코드가 없어 못 넣는 품목을 이름으로", c.heads.some((t) => /품목코드가 없어 MIS에 못 넣음 1/.test(t)) && c.rows.some((r) => r[0] === "시험버섯" && r[2] === "4"), c);
  ok("MIS에서 0으로 지울 품목을 이름과 지금 MIS 수량으로", c.heads.some((t) => /MIS에서 0으로 지움 1/.test(t)) && c.rows.some((r) => r[0] === "시험오일" && r[1] === "MIS 2" && r[2] === "0"), c);
  ok("남이 넣은 품목은 안 건드림", !JSON.stringify(c).includes("777777"));
  const p = await w.yes(), r = (p && p.req) || {}; ok("전송이 적힘", !!p);
  eq("보낸 목록 = 확인한 목록 그대로", [r.items, r.zero, r.nocode, r.n, p && p.n], [{ 900001: 3, 900005: 2 }, ["900004"], ["시험버섯"], 2, 2]);
  eq("목록 지문이 맞음 · 날짜 · 이름 · 번호", [C.reqBad(r, D0), r.day, r.names, r.id === (p || {}).id], ["", D0, { 900001: "시험감자", 900005: "시험상추", 900004: "시험오일" }, true]);
  const s = w.sent()[0]; ok("칸을 섞지 않고 통째로 적음 · 부친 때를 같이", s && s.action === "set" && s.value.sent >= s.value.at && s.value.text === undefined, s);
  await w.close();
}
{ // ---------- 2. 맞을 수 없는 수량은 못 보냄 (감사 GA-26) ----------
  for (const [q, why] of [["9999", /최대 999개를 넘음/], ["2.5", /소수/], ["-3", /음수|0보다/], ["두개", /읽을 수 없음/]]) {
    const w = await world({ input: { "시험감자": q, "시험상추": 2 } }), k = await w.go(), a = await w.ask();
    ok(`수량 ${q}: 까닭과 함께 막음`, k === "ask" && a.rows.length === 1 && a.rows[0][1] === "시험감자" && why.test(a.rows[0][2]) && a.btn.length === 1, a);
    await w.press("돌아가서"); await sleep(400); eq(`수량 ${q}: 아무것도 안 보냄`, w.sent().length, 0); await w.close();
  }
}
{ // ---------- 3. 이상하지만 보낼 수는 있는 수량: 물음은 한 창에 한 줄 (기존 '많음'과 안 겹침) ----------
  const w = await world({ input: { "시험감자": 30, "시험상추": 2 }, kv: hist({ "시험감자": 3, "시험상추": 2 }) }), k = await w.go(), a = await w.ask();
  ok("0이 하나 더 붙은 것 같은 수를 물음", k === "ask" && a.rows.length === 1 && a.rows[0][0] === "숫자 확인" && a.rows[0][1] === "시험감자", a);
  await w.press("그대로"); ok("그대로 보내면 목록 확인으로", !!(await until(async () => (await w.conf()).open, 2000))); const p = await w.yes(); eq("사람이 괜찮다고 한 품목을 적어 보냄", p && p.req && p.req.okd, ["900001"]); eq("평소 수량 폭도 같이", p && p.req && p.req.rg && p.req.rg["900001"], [3, 3, 8]); await w.close();
}
{ // ---------- 4. 방금 넣은 것과 똑같은 목록 ----------
  const done1 = { date: D0, id: at("09:58"), at: at("09:58"), status: "done", by: "t0", startAt: at("09:58"), doneAt: at("09:59", D0), saved: 2, total: 2, n: 2, sv: "m31a", req: { ...reqOf({ 900001: 3, 900005: 2 }), id: at("09:58") } };
  const w = await world({ kv: { misPush: done1, misKnown: { date: D0, at: at("09:59"), q: { 900001: 3, 900005: 2 } } } });
  let k = await w.go(); const a = await w.ask(); ok("2분 안 같은 목록이면 한 번 물음", k === "ask" && /방금 보낸 것과 같아요/.test(a.title) && /09:5\d에 모두 넣었고/.test(a.lines.join()), a);
  await w.press("닫기"); await sleep(300); eq("닫으면 안 보냄", w.sent().length, 0);
  w.put("input." + D0, inp({ "시험감자": 4, "시험상추": 2 })); await w.open(); k = await w.go(); const c = await w.conf(); ok("바뀌었으면 묻지 않고, 무엇이 바뀌었는지 말함", k === "conf" && /지난 전송\(09:5\d\)에서 바뀐 품목 1개: 시험감자/.test(c.since), c);
  await w.press("취소"); w.put("input." + D0, inp({ "시험감자": 3, "시험상추": 2 })); await w.tick(5 * 60e3); await w.open(); k = await w.go(); ok("2분이 지났으면 묻지 않고 '같은 목록'이라고만", k === "conf" && /과 같은 목록이에요/.test((await w.conf()).since), await w.conf()); await w.close();
}
{ // ---------- 5. 자정을 넘긴 화면: 어제 발주로 안 나감 ----------
  const w = await world({ now: "23:57" }); await w.tick(5 * 60e3); await w.click("#misGo"); await sleep(1500); await until(() => w.pg.evaluate(() => !!document.querySelector("#misGo")).catch(() => false), 5000); await sleep(400);
  eq("어제 날짜로 안 보냄", w.sent().length, 0); ok("새로 연 까닭을 말함", /날짜가 바뀌어/.test(await w.toast()), await w.toast()); ok("오늘 칸은 비어 있음", (await w.bar()).off, await w.bar()); await w.close();
}
{ // ---------- 6. 앞 전송의 흔적이 안 섞임 ----------
  const old = { date: D0, id: at("09:00"), at: at("09:00"), status: "error", by: "t0", startAt: at("09:00"), doneAt: at("09:02"), text: "저장 실패", code: "store", saved: 1, total: 2, res: { miss: ["시험상추"] }, unsure: 1, ext: 1, sv: "m31a", mode: "check" };
  const w = await world({ kv: { misPush: old } }); await w.go(); const p = await w.yes(); eq("지난 결과 칸이 안 남음", p && ["text", "code", "saved", "total", "res", "unsure", "ext", "by", "doneAt", "sv"].filter((k) => p[k] != null), []); eq("대조 표시도 안 남음", p && p.mode, ""); await w.close();
}
{ // ---------- 7. 신호 끊김: 못 보냈으면 그 자리에서 알고, 나중에 저절로 떠나지 않음 ----------
  const w = await world({}); w.fail = (g, q) => (q.key === "misPush" || (g && q.status) ? "drop" : 0); await w.go(); await w.click("#misDlg .md-ok");
  ok("못 보냈다고 말함", !!(await until(async () => /못 보냈어요/.test(await w.toast()), 15000)), await w.toast()); w.fail = null; await sleep(3500); eq("신호가 돌아와도 저절로 안 보냄", w.push(), null); ok("다시 누를 수 있음", !(await w.bar()).off); await w.close();
}
{ // 부치는 사이 시트의 앞 전송 상태가 와도 방금 누른 전송을 안 덮음 (끝난 줄 알고 또 누르게 됨)
  const old = { date: D0, id: at("09:00"), at: at("09:00"), status: "done", by: "t0", startAt: at("09:00"), doneAt: at("09:01"), saved: 1, total: 1, n: 1, sv: "m31a", req: reqOf({ 900001: 1 }) }, w = await world({ kv: { misPush: old } });
  w.fail = (g, q) => (!g && q.key === "misPush" ? "drop" : 0); await w.go(); await w.click("#misDlg .md-ok"); const seen = []; for (let i = 0; i < 14; i++) { if (i === 2) w.put("misPush", { ...old, saved: 1, text: "✓ 저장 완료 1/1", adopt: 1 }); await sleep(150); seen.push((await w.bar()).live); }
  ok("부치는 동안 줄곧 보내는 중", seen.slice(2).every((x) => x === "run"), seen); ok("그 사이 서버 상태를 물었음", w.gets.some((x) => x.status && x.__t > Date.now() - 1800)); await w.close();
}
{ // 답만 못 받음: 시트에는 닿았으니 두 번 안 보냄
  const w = await world({}); let n = 0; w.fail = (g, q) => (!g && q.key === "misPush" && !n++ ? "lost" : 0); await w.go(); const p = await w.yes(); await sleep(2500);
  eq("전송은 하나", [...new Set(w.sent().map((x) => (x.value || x.patch).id))].length, 1); ok("화면은 보낸 것으로", /매장 PC|기다/.test((await w.bar()).run), await w.bar()); ok("시트의 번호와 같음", p && p.id === (w.sent()[0].value || w.sent()[0].patch).id); await w.close();
}
{ // 다른 폰이 방금 보낸 것을 매장 PC가 넣는 중 (내 화면은 아직 모름, 그 폰 시계가 30초 빠름)
  const w = await world({}); await w.go(); const other = { date: D0, id: Date.now() + 30e3, at: Date.now() + 30e3, status: "running", by: "t9", startAt: Date.now(), n: 1, req: reqOf({ 900001: 9 }) }; w.put("misPush", other); await w.click("#misDlg .md-ok");
  ok("다른 폰 것이 먼저라고 말함", !!(await until(async () => /다른 폰이 방금 보낸 전송/.test(await w.toast()), 6000)), await w.toast()); eq("그 전송을 안 덮음", w.push().id, other.id); await w.close();
}
{ // ---------- 8. 합친 코드 · 지울 것만 남은 날 ----------
  const items = [{ name: "시험소스가", code: "900010", vendor: "온세물류", unit: "PK" }, { name: "시험소스나", code: "900010", vendor: "온세물류", unit: "PK" }], w = await world({ items, input: { "시험소스가": 2, "시험소스나": 3 } });
  await w.go(); const c = await w.conf(); ok("같은 코드는 더해서 보낸다고 말함", c.heads.some((t) => /코드가 같아 합쳐서 보냄 1/.test(t)), c); const p = await w.yes(); eq("더한 수량으로 한 번", p && p.req && p.req.items, { 900010: 5 }); await w.close();
}
{
  const w = await world({ input: { "시험감자": "" }, kv: { misKnown: { date: D0, at: at("09:30"), q: { 900001: 3 } } } }); eq("다 지운 날도 MIS를 맞추러 보낼 수 있음", [(await w.bar()).go, (await w.bar()).off], ["GW 전송 · 지움 1", false]);
  await w.go(); const p = await w.yes(); eq("지울 것만 보냄", p && p.req && [p.req.n, p.req.zero], [0, ["900001"]]); await w.close();
}
{ // 0으로 지우는 것이 많으면(4개부터) 목록 앞에서 한 번 더
  const q = { 900001: 3, 900002: 2, 900003: 4, 900004: 1 }, w = await world({ input: { "시험상추": 2 }, kv: { misKnown: { date: D0, at: at("09:30"), q } } }), k = await w.go(), a = await w.ask(); ok("MIS에서 지우는 품목 4개를 먼저 물음", k === "ask" && a.rows.filter((r) => r[0] === "지움").length === 4 && /MIS에서 0으로 지우는 품목 4개/.test(a.sub), a);
  await w.press("돌아가서"); await sleep(300); eq("돌아가면 안 보냄", w.sent().length, 0); await w.close();
}
await done("GW 전송 보내기 전 화면");
