// GW 상황판 화면 시험 (12/31 GW 에이전트 2.0): 판단은 GWC.health 하나 · 점수와 까닭 · 줄마다 할 일 · 0줄 조회는 초록 아님 · 매장 PC가 한 일 · 지난 전송 · 알림(alert.mjs)이 쓰는 모양. 자료는 모두 지어낸 것
//   node order-src/test/app-gw-health.mjs
import { world, ok, eq, done, until, sleep, at, inp, reqOf, C, D0 } from "./gw/_app-world.mjs";
const Y = C.addDay(D0, -1), days = (d) => Array.from({ length: 12 }, (_, i) => C.addDay(d, -i));
// 어제까지 자료가 모두 들어온 매장
const good = () => { const D = { forecast: {}, gwDays: { v: 1, days: {} } }; days(Y).forEach((d) => { const t = at("08:50", C.addDay(d, 1)); D.gwDays.days[d] = { gross: { at: t, n: 1 }, menu: { at: t, n: 20 }, sets: { at: t, n: 5 } }; D.forecast[d] = { fc: "100", act: "90" }; }); D.misOrderScan = D.misRecvScan = { to: Y, at: at("08:52"), days: 9 }; D.misXferScan = { to: D0, at: at("08:53"), days: 2 };
  D.gwRuns = { v: 1, list: [{ id: 1, k: "gross", src: "pc", t0: at("08:50"), t1: at("08:51"), ok: 1, n: 1 }, { id: 1, k: "orders", src: "pc", t0: at("08:51"), t1: at("08:52"), ok: 1, n: 31 }, { id: 2, k: "menu", src: "pc", t0: at("08:52"), t1: at("08:53"), ok: 0, c: "vpn", s: "주소 열기" }, { id: 3, k: "menu", src: "srv-heal", t0: at("09:00"), t1: at("09:01"), ok: 1, n: 20 }, { id: 9, k: "push", src: "phone", t0: at("13:10", Y), t1: at("13:10", Y) + 24e3, ok: 1, n: 12, m: 12 }] };
  D.collectLog = [{ t: Y + " 15:23", r: "ok", why: "ok" }]; return D; };
const board = (w) => w.pg.evaluate(() => { const T = (x) => (x ? x.textContent.replace(/\s+/g, " ").trim() : ""); return { sum: T(document.querySelector("#hlthSum")), top: T(document.querySelector("#hlthTop")), rows: [...document.querySelectorAll("#hlth .kv.hl")].map((r) => ({ t: r.querySelector("span").firstChild.nextSibling.textContent, dot: r.querySelector(".dot").className.replace("dot ", ""), v: T(r.querySelector("b")), sub: T(r.querySelector("small:not(.hl-do)")), do: T(r.querySelector(".hl-do")) })), log: T(document.querySelector("#gwLog")), wide: document.documentElement.scrollWidth - innerWidth }; });
const open = async (o) => { const w = await world(o); await w.pg.evaluate(() => window.__go("report:hlth")); await sleep(700); return { w, b: await board(w) }; }, R = (b, t) => b.rows.find((r) => r.t === t) || {};

{ // ---------- 1. 다 괜찮은 날 ----------
  const { w, b } = await open({ now: "10:00", kv: good() }); ok("점수와 한 줄", /^\d+점/.test(b.top) && +b.top.split("점")[0] >= 95 && /모두 정상/.test(b.top), b.top); eq("빨강·노랑 없음(GW 줄)", b.rows.slice(0, 8).filter((r) => /bad|warn/.test(r.dot)), []);
  ok("매장 PC가 한 일: 쉬운 말로, 못 읽었다가 스스로 다시 읽은 것까지", /매장 PC가 한 일/.test(b.log) && /08:52/.test(b.log) && /VPN|연결/.test(b.log) && /스스로 다시 확인해/.test(b.log) && /2번째에 성공/.test(b.log), b.log.slice(0, 500)); ok("어제 한 일은 접어 둠", /어제 한 일 1가지/.test(b.log), b.log); ok("지난 전송", /지난 전송/.test(b.log) && /12\/12개 저장 · 24초/.test(b.log), b.log); eq("가로로 안 넘침", b.wide, 0);
  const g = w.get("gwRuns"); w.put("gwRuns", { ...g, list: [...g.list, { id: 7, k: "recv", src: "pc", t0: at("09:58"), t1: at("09:59"), ok: 1, n: 31 }] }); const live = await until(async () => { const x = (await board(w)).log; return /09:59/.test(x) ? x : ""; }, 25e3, 400); ok("열어 둔 사이 새로 한 일이 들어오면 그대로 따라 바뀜", /09:59/.test(live), live || (await board(w)).log.slice(0, 200)); await w.close();
}
{ // ---------- 2. 0줄 조회·전송 오류·끊긴 자료 (감사 GA-06 · UP-11) ----------
  const D = good(); D.misXferScan = { to: D0, at: at("08:53"), days: 0 }; D.misRecvScan = { to: C.addDay(D0, -5), at: at("08:53"), days: 4 }; D.misPush = { date: D0, id: at("13:00"), at: at("13:00"), status: "error", code: "popup", doneAt: at("13:01"), saved: 0, total: 2, n: 2, req: reqOf({ 900001: 3, 900005: 2 }) };
  const { w, b } = await open({ now: "13:20", kv: D }), x = R(b, "이동현황"), p = R(b, "발주 전송"), r = b.rows.find((q) => /입고/.test(q.t)) || {};
  ok("이동현황을 0줄로 읽었으면 초록이 아님", x.dot && x.dot !== "ok" && /조회 실패/.test(x.v), x); ok("오늘 전송 오류는 빨강 · 까닭 · 할 일", p.dot === "bad" && p.v === "확인 필요" && p.sub.includes(C.codeOf("popup").t) && p.do.length > 5, p); ok("닷새 끊긴 입고는 빨강 · 스스로 다시 읽는 때", r.dot === "bad" && r.do.length > 3, r);
  ok("점수가 내려가고 급한 것이 한 줄에", +b.top.split("점")[0] < 80 && /발주 전송/.test(b.top), b.top); ok("빨강이 맨 위", b.rows[0].dot === "bad", b.rows.slice(0, 3)); ok("제목 옆", /^확인 필요 \d+$/.test(b.sum), b.sum);
  const g = await w.pg.evaluate(() => window.__orderCalc.gwHealth().map((q) => ({ ...q }))); ok("알림(alert.mjs)이 쓰는 모양 그대로: 배열 · k·t·v·s · 빨강 고르기", Array.isArray(g) && g.every((q) => q.k && q.t && typeof q.v === "string" && /^(ok|warn|bad|none|info)$/.test(q.s)) && g.some((q) => q.k === "auto") && g.filter((q) => q.s === "bad").map((q) => `${q.t} ${q.v}`).includes("발주 전송 확인 필요"), g.filter((q) => q.s === "bad")); await w.close();
}
{ // ---------- 3. 로그인 막힘 · 매장 PC 꺼짐 · 확장이 옛 판 ----------
  const D = good(); D.gwRuns.list.push({ id: 5, k: "gross", src: "pc", t0: at("09:40"), t1: at("09:41"), ok: 0, c: "gwpw", s: "GW 로그인" }); let o = await open({ now: "10:00", kv: D }), l = o.b.rows.find((q) => /연결/.test(q.t) && /GW/.test(q.t)) || {}; ok("비밀번호가 바뀜: 빨강 · 할 일", l.dot === "bad" && l.do.length > 5, l); await o.w.close();
  o = await open({ now: "10:00", kv: { ...good(), misAgent: { at: at("10:00") - 3 * 864e5, mode: "ondemand", ver: "1.19.2" } } }); l = R(o.b, "매장 PC 연결"); ok("사흘 전 신호: 빨강 · 며칠 전인지 · 할 일", l.dot === "bad" && l.v === "3일 전 신호" && /켜/.test(l.do), l); await o.w.close();
  o = await open({ now: "10:00", kv: good(), minVer: "1.30.0" }); const v = await until(async () => { const q = R(await board(o.w), "매장 PC 연결"); return q.dot === "warn" ? q : null; }, 7000); ok("확장이 최소 판보다 옛것이면 노랑 · 새 판 번호(gw-ver.json)", v && /1\.19\.2/.test(v.sub) && /1\.30\.0/.test(v.sub) && v.do.length > 3, v || R(await board(o.w), "매장 PC 연결")); await o.w.close();
}
{ // ---------- 4. 기록 칸이 없는 옛 서버 ----------
  const D = good(); delete D.gwRuns; delete D.gwDays; const { w, b } = await open({ now: "10:00", kv: D, srv: "old" }); eq("기록이 없으면 칸을 숨김", b.log, ""); ok("그래도 줄은 다 나옴", b.rows.length >= 14 && /점/.test(b.top), b.rows.length); ok("어제 매출이 있으면 초록", R(b, "실제 매출").dot === "ok", R(b, "실제 매출")); await w.close();
}
await done("GW 상황판 화면");
