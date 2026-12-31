// 자동 대기(mis-agent.js) 시험: 폰이 보냄 → PC 창이 맡아 넣고 결과를 적기까지. 가짜 시계·가짜 MIS·진짜 서버 코드 위에서 스크립트를 그대로 돌림. 자료는 모두 지어낸 것
//  서버 얼굴 셋: next 새 서버 · now 2.0 앞의 서버 · legacy 더 옛 서버(맡기·조건을 모름)
// 사용: node order-src/test/gw/push-agent.mjs · 고치기 전 코드로: GW_PUSH_DIR=폴더 node … · 새 서버 코드로: GW_CODE=…/Code.gs node …
import { world, clock, sha, fileOf, DIR, GWC, PHONE, ok, eq, done } from "./push-lab.mjs";
const A3 = { 가: "5", 나: "2", 다: "3" }, all = (w) => w.mis.line.map((x) => x.q).join(","), has = (a, re) => (a || []).some((t) => re.test(t)), res = (p) => p.res || {};
const mk = (o = {}, cells = A3) => { const w = world(o); w.app(cells); return w; }, isRes = (b) => b.action === "merge" && b.key === "misPush" && b.patch.doneAt, setPush = (b) => b.action === "set" && b.key === "misPush";
const eqs = (a, b) => JSON.stringify(a) === JSON.stringify(b), BOTH = ["next", "now"], REAL = { searchMs: 1150, saveMs: 900 }; // 진짜 MIS 의 빠르기 (조회 1.15초 · 저장 0.9초)

// ---------- 기본: 서버 셋 × 새 폰·옛 폰 ----------
for (const face of ["next", "now", "legacy"]) for (const old of [0, 1]) {
  const w = mk({ face }), t = `${face} 서버 · ${old ? "옛" : "새"} 폰`; w.send({ old }); w.open(); const p = await w.end();
  ok(`${t}: 넣고 '모두 저장'`, p.status === "done" && all(w) === "5,2,3,0" && p.saved === 3 && p.total === 3, [p.status, p.text, all(w)]); ok("  └ 한 번만 맡고 · 그룹마다 한 번만 저장", w.mis.saves.length === 2 && w.sent((b) => b.action === "claim").length === 1, w.mis.saves.length);
  ok("  └ 결과 칸(res)·판(sv)·단계 시각(tm)", GWC.RES_K.every((k) => Array.isArray(res(p)[k])) && /^\d+\.\d+\.\d+$/.test(p.sv || "") && p.tm.v === 7 && p.tm.srv === (face === "legacy" ? 0 : 1) && !p.code, [p.res, p.sv, p.tm]); await w.clk.run(3000); eq("  └ 지난 대조값", (w.known() || {}).q, { 900001: 5, 900002: 2, 900003: 3 });
  if (face !== "legacy") ok("  └ 결과는 한 요청 · 전송 상태를 통째로 덮어쓰지 않음", w.sent(isRes).length === 1 && w.sent(isRes)[0].b.if.id === p.id && !!w.sent(isRes)[0].b.if.by && !w.sent(setPush).length);
  if (face === "legacy" && !old) ok("  └ 옛 서버에 통째로 적을 때도 보낸 목록을 잃지 않음", !!w.sent(setPush)[0] && GWC.reqBad(GWC.noAt(w.sent(setPush)[0].b.value.req), w.D) === "");
}

// ---------- ① 보낸 그대로 ----------
for (const face of BOTH) { const w = mk({ face }); w.send(); await w.clk.run(500); w.type({ 가: "8", 라: "4" }); w.open(); const p = await w.end(); ok(`${face}: 보낸 뒤 앱에서 바꾼 것은 안 넣고 알림`, p.status === "done" && all(w) === "5,2,3,0" && has(res(p).late, /가 5→8/) && has(res(p).late, /라 0→4/), [all(w), res(p).late]); eq("  └ 앱 칸도 그대로 둠", [w.cells().가, w.cells().라], ["8", "4"]); }
{ const w = mk(); const v = w.send(); v.req.items["900001"] = 50; w.srv.g.post({ action: "set", key: "misPush", value: v }); w.open(); const p = await w.end(); ok("보낸 목록이 깨져서 도착 → 아무것도 안 넣고 까닭(badreq)", p.status === "error" && !w.mis.saves.length && p.code === "badreq", [p.text, p.code]); }
{ const w = mk({ face: "now" }); w.mis.line.forEach((x, i) => { x.q = [5, 2, 3, 0][i]; }); w.srv.put("misKnown", { date: w.D, at: w.clk.now() - 6e5, q: { 900001: 5, 900002: 2, 900003: 3 } }); w.type({ 나: "" }); w.send({ zero: ["나"] }); w.open(); const p = await w.end(); ok("앱에서 지운 품목(zero)은 0으로 · 결과에 적음", p.status === "done" && all(w) === "5,0,3,0" && has(res(p).zero, /나/), [all(w), res(p)]); }

// ---------- ③ 전송 일지: 저장을 누르기 직전 pend · 다시 읽어 확인한 뒤 got ----------
for (const face of BOTH) {
  const w = mk({ face }); w.send(); w.open(); const p = await w.end(), J = w.sent((b) => b.action === "prog" && (b.pend || b.got)), S = w.mis.saves;
  eq(`${face}: 그룹마다 pend → got`, J.map((c) => (c.b.pend ? ["pend", c.b.pend] : ["got", c.b.got])), [["pend", { 900001: 5, 900002: 2 }], ["got", { 900001: 5, 900002: 2 }], ["pend", { 900003: 3 }], ["got", { 900003: 3 }]]);
  ok("  └ pend 는 저장이 MIS에 닿기 전에 · 창이 닫혀도 가게(keepalive) · 누구 것인지(id·by)", J.length === 4 && J[0].at < S[0].at && J[2].at < S[1].at && J.every((c) => c.keepalive && c.b.id === p.id && c.b.by));
  if (face === "next") eq("  └ 서버의 일지", [(w.srv.journal() || {}).pend, (w.srv.journal() || {}).got], [{ 900001: 5, 900002: 2, 900003: 3 }, { 900001: 5, 900002: 2, 900003: 3 }]);
  const w2 = mk({ face, fault: (c) => (c.b && c.b.action === "prog" ? { hang: 60e3 } : null) }); w2.send(); w2.open(); const p2 = await w2.end(); ok("  └ 일지·단계 글을 기다리지 않음 (60초 걸려도 전송 시간은 같음)", p2.status === "done" && Math.abs(p2.doneAt - p2.id - (p.doneAt - p.id)) < 60, [p.doneAt - p.id, p2.doneAt - p2.id]);
}

// ---------- ⑧ 통신 (GA-24 · UP-33) ----------
const DOWN = { "500 답": { http: 500 }, "HTML 답": { html: 1 }, "깨진 답": { badJson: 1 }, "오류 답": { json: { ok: false, error: "저장 중 오류가 났어요" } }, "끊김": { drop: "before" }, "답이 안 옴": { hang: 9e8 } };
for (const face of BOTH) for (const k of Object.keys(DOWN)) {
  const w = mk({ face }), t = w.clk.now(); w.send(); w.fault = (c) => (c.sheet && w.clk.now() < t + 12e3 ? DOWN[k] : null); w.open(); const p = await w.end(90e3), took = Math.round((p.doneAt - t) / 1000);
  ok(`${face}: 시트가 12초 동안 ${k} → 돌아오면 스스로 이어서 40초 안에 넣음`, p.status === "done" && all(w) === "5,2,3,0" && took <= 40, [p.status, took, all(w)]); ok("  └ 옛 서버로 잘못 보고 통째로 쓰지 않음 · 두 번 안 넣음", !w.sent(setPush).length && w.mis.saves.length === 2, w.sent().map((c) => c.b.action + " " + c.b.key).join(" · "));
}
for (const face of BOTH) for (const [name, at] of [["상태 묻기", (c) => c.p.status], ["발주 자료 받기", (c) => c.p.keys], ["맡기", (c) => c.b && c.b.action === "claim"], ["결과 적기", (c) => c.b && isRes(c.b)]]) {
  let k = 0; const w = mk({ face, fault: (c) => (c.sheet && at(c) && k++ < 1 ? { hang: 9e8 } : null) }), t = w.clk.now(); w.send(); w.open(); const p = await w.end(120e3), took = Math.round((p.doneAt - t) / 1000);
  ok(`${face}: ${name} 답이 한 번 영영 안 와도 끝까지`, p.status === "done" && all(w) === "5,2,3,0" && w.mis.saves.length === 2 && took <= 45, [p.status, took, w.mis.saves.length]);
}
{ const w = mk({ fault: (c) => (c.p.keys ? { http: 500 } : null) }); w.send({ old: 1 }); w.open(); const p = await w.end(120e3); ok("발주 자료를 끝내 못 받음 → '발주 없음'이 아니라 자료를 못 불러왔다고 (code sheet)", p.status === "error" && !w.mis.saves.length && p.code === "sheet", [p.text, p.code]); }
{ const w = mk({ fault: (c) => (c.sheet && w.clk.now() < t + 15e3 ? { http: 500 } : null) }), t = w.clk.now(), pg = w.open(); await w.clk.run(8000); ok("시트가 안 되는 동안 배지: 시트 연결 안 됨", /시트 연결 안 됨/.test((pg.badge || {}).textContent || ""), (pg.badge || {}).textContent); await w.clk.run(60e3); ok("  └ 돌아오면 다시 '대기 중' (예전: 계속 '연결 안 됨')", /대기 중/.test(pg.badge.textContent), pg.badge.textContent); }

// ---------- 결과를 못 적음 → 잊지 않고 다시 ----------
for (const face of BOTH) { let bad = 1; const w = mk({ face, fault: (c) => (bad && c.b && isRes(c.b) ? { http: 500 } : null) }); w.send(); w.open(); await w.clk.until(() => w.sent(isRes).length >= 3, 60e3); await w.clk.run(20e3); ok(`${face}: 결과를 세 번 못 적음 → 넣었지만 아직 '넣는 중'`, all(w) === "5,2,3,0" && w.p().status === "running", w.p().status); bad = 0; const t = w.clk.now(), p = await w.end(60e3); ok("  └ 돌아오면 결과만 다시 적음 (두 번 안 넣음)", p.status === "done" && w.mis.saves.length === 2 && w.clk.now() - t <= 21e3, [p.status, w.mis.saves.length, w.clk.now() - t]); }
{ const w = mk({ srv: { alsoFail: (a) => /^input\./.test(a.key) }, fault: (c) => (c.b && c.b.action === "merge" && /^input\./.test(c.b.key) ? { json: { ok: false, error: "저장 중 오류가 났어요" } } : null) }); w.srv.put("misKnown", { date: w.D, at: w.clk.now() - 6e5, q: { 900001: 5 } }); w.mis.hand("900001", 9); w.send(); w.open(); const p = await w.end(); await w.clk.run(3000); ok("사람이 MIS에서 고친 것(9)을 앱 칸에 못 옮겼으면 그 품목은 '맞춰진 값'으로 안 적음", p.status === "done" && all(w) === "9,2,3,0" && w.known().q["900001"] === 5, [all(w), w.known().q]);
  w.send(); w.open(); await w.end(); ok("  └ 그래서 앱 칸이 옛 값(5)인 채 다시 보내도 9를 안 덮음", w.mis.q("900001") === 9, all(w)); }

// ---------- 새 확장(2.0)이 미리 맡은 전송 ----------
const pre = (w, by = "x7a7a7a") => { const v = w.send(), r = w.srv.post({ action: "claim", key: "misPush", id: v.id, date: w.D, by, startAt: w.clk.now() }); return { v, by, won: r.won, c: { id: v.id, by, startAt: w.clk.now() }, mark: "o" + v.id }; };
for (const face of BOTH) {
  let w = mk({ face }), x = pre(w); await w.clk.run(4000); w.open({ mark: x.mark, claim: x.c }); let p = await w.end(); ok(`${face}: 확장이 맡아 둔 것을 이어받아 넣음 · 다시 맡지 않음`, p.status === "done" && p.by === x.by && all(w) === "5,2,3,0" && !w.sent((b) => b.action === "claim").length && p.tm.pre === 1, [p.status, p.by, w.sent().map((c) => c.b.action)]);
  w = mk({ face }); const v = w.send(); w.open({ mark: "o" + v.id, claim: { id: v.id, by: "x1", startAt: w.clk.now() } }); p = await w.end(); ok("  └ 맡아 둔 것이 시트에 없으면(놓았음) 보통대로 맡음", p.status === "done" && all(w) === "5,2,3,0", p.status);
  w = mk({ face }); x = pre(w); w.cancel(); w.open({ mark: x.mark, claim: x.c }); p = await w.end(); ok("  └ 맡은 뒤 취소됨 → 아무것도 안 넣고 취소라고", p.status === "error" && !w.mis.saves.length && /아무것도 안 넣었어요/.test(p.text) && GWC.code(p.text) === "cancel", p.text);
  w = mk({ face }); x = pre(w); await w.clk.run(50); w.type({ 가: "6" }); w.send(); w.open({ mark: x.mark, claim: x.c }); p = await w.end(); ok("  └ 그새 새로 보냄 → 새 것을 맡아 넣음", p.status === "done" && all(w) === "6,2,3,0", [p.status, all(w)]);
}

// ---------- 넣기를 시작한 전송은 다시 넣지 않음 ----------
for (const face of BOTH) for (const how of ["창이 죽음(인사도 없이)", "새로고침"]) {
  const w = mk({ face }), x = pre(w), a = w.open({ mark: x.mark, claim: x.c }); await w.clk.until(() => w.mis.saves.length === 1, 30e3); a.close(how === "새로고침"); await w.clk.run(500); w.open({ mark: x.mark, claim: x.c }); const p = await w.end(30e3); await w.clk.run(30e3);
  ok(`${face}: 넣는 중 ${how} 뒤 화면이 다시 떠도 더 넣지 않음`, w.mis.saves.length === 1, w.mis.saves.length); ok("  └ '확인 필요'로 끝남 (12분 동안 걸려 있지 않음)", p.status === "error" && p.code === "closed" && GWC.code(p.text) === "closed", [p.status, p.text]); await w.clk.run(1000); ok("  └ 시트의 대조값에 이 PC만 보는 칸(b)은 안 섞임", !!w.known() && (w.known().p || {})["900001"] === 5 && !("b" in w.known()), w.known());
  w.send(); w.open(); const q = await w.end(); ok("  └ 사람이 다시 보내면 모자란 것만 넣음", q.status === "done" && all(w) === "5,2,3,0" && w.mis.saves.length === 2, [q.text, all(w), w.mis.saves.length]);
}
{ const w = mk(); w.send(); const a = w.open(); await w.clk.until(() => w.mis.saves.length === 1, 30e3); a.close(false); w.open(); await w.clk.run(60e3); ok("다른 창이 맡은 전송은 새 창이 가로채지 않음", w.mis.saves.length === 1 && w.p().status === "running", [w.mis.saves.length, w.p().status]); }

// ---------- 취소 · 새 전송 ----------
for (const face of BOTH) {
  let w = mk({ face }); w.send(); w.cancel(); w.open(); let p = await w.end(20e3); ok(`${face}: PC가 맡기 전에 취소 → 바로 '아무것도 안 넣었어요'`, p.status === "error" && !w.mis.saves.length && /아무것도 안 넣었어요/.test(p.text) && GWC.code(p.text) === "cancel", [p.status, p.text]);
  w = mk({ face, misOpt: REAL }); w.send(); w.open(); await w.clk.until(() => w.mis.saves.length === 1, 30e3); w.cancel(); p = await w.end(); ok("  └ 넣는 중 취소 → 저장한 그룹만 남고 멈춤", p.status === "error" && p.code === "cancel" && all(w) === "5,2,0,0" && w.mis.saves.length === 1, [p.text, all(w)]);
  w = mk({ face, lat: { get: 4000 } }); w.send(); w.open(); await w.clk.until(() => w.mis.saves.length === 2, 60e3); w.cancel(); p = await w.end(); ok("  └ 다 넣은 뒤 취소 → 넣은 결과를 그대로 알림", all(w) === "5,2,3,0" && p.saved === 3 && (p.status === "done" || /이미 다 넣은 뒤/.test(p.text)), [p.status, p.text]);
  w = mk({ face }); w.send(); w.open(); await w.clk.until(() => w.mis.saves.length === 1, 30e3); w.type({ 가: "7", 다: "4" }); const t = w.clk.now(), v = w.send(); p = await w.end(); ok("  └ 넣는 중에 새로 보냄 → 새 목록을 바로 이어서 넣음", p.status === "done" && p.id === v.id && all(w) === "7,2,4,0" && w.clk.now() - t < 12e3, [p.status, all(w), w.clk.now() - t]);
  w = mk({ face }); w.srv.put("misPush", { date: "2026-11-19", id: 5, at: 5, status: "pending", n: 3 }); w.open(); await w.clk.run(60e3); ok("  └ 어제 전송은 안 넣음", !w.mis.saves.length && !w.p().by && !/^(running|done)$/.test(w.p().status), w.p());
}

// ---------- ⑩ 표 · PC 등록 · 잠금 ----------
{ const w = mk({ face: "next" }); w.send(); w.open(); const p = await w.end(), tk = JSON.parse(JSON.stringify(w.ls.gwTk || "")); await w.clk.run(8000);
  ok("이 PC의 표를 스스로 만들어 모든 쓰기에 실음", /^[0-9a-f]{64}$/.test(tk) && w.sent().length > 5 && w.sent().every((c) => c.b.tk === tk), tk.length); ok("  └ 주소·시트 값·결과에는 안 남김", !w.calls.some((c) => c.url.includes(tk)) && !w.sent().some((c) => JSON.stringify({ ...c.b, tk: "" }).includes(tk)) && !JSON.stringify(w.srv.get ? await w.srv.get({ api: "1" }) : {}).includes(tk));
  const P = w.sent((b) => b.action === "pair"); ok("  └ 등록을 한 번 신청 (지문만 · 네 자리 번호 · 매장 PC) · 전송이 끝난 뒤에", P.length === 1 && P[0].b.role === "pc" && P[0].b.h === sha(tk) && /^\d{4}$/.test(P[0].b.code) && P[0].at >= p.doneAt, P.map((c) => c.b)); ok("  └ 배지에 등록 번호", !!P[0] && w.tabs[0].badge.textContent.includes("등록 번호 " + P[0].b.code), w.tabs[0].badge.textContent);
  w.send(); w.open(); await w.end(); await w.clk.run(30e3); eq("  └ 같은 날에는 다시 신청하지 않음", w.sent((b) => b.action === "pair").length, 1); eq("  └ 새 창도 같은 표", w.ls.gwTk, tk); }
{ const w = mk({ face: "next" }); w.send(); w.open({ mark: "o1", tk: "ab".repeat(32) }); await w.end(); await w.clk.run(30e3); ok("새 확장이 넣어 준 표를 씀 · 신청은 확장이 하므로 안 함", w.sent().every((c) => c.b.tk === "ab".repeat(32)) && !w.sent((b) => b.action === "pair").length); }
{ const w = mk({ face: "next", fault: (c) => (c.b && c.b.action === "pair" ? { hang: 9e8 } : null) }); w.send(); w.open(); const p = await w.end(); w.type({ 가: "6" }); w.send(); await w.clk.run(100); w.tabs[0].W.__misKick(); const q = await w.end(); ok("등록 신청이 막혀도 전송은 그대로", p.status === "done" && q.status === "done" && all(w) === "6,2,3,0", [p.status, q.status, all(w)]); }
{ const w = mk({ face: "now" }); w.send(); w.open(); await w.end(); await w.clk.run(60e3); ok("잠금을 모르는 옛 서버에는 신청하지 않음", !w.sent((b) => b.action === "pair").length); }
{ const w = mk({ face: "next", srv: { lock: "on" } }), v = w.send(), t = w.clk.now(), pg = w.open(); const p = await w.end(90e3), W = w.srv.waits();
  ok("잠금이 켜졌는데 등록 안 된 PC → 안 넣고 까닭을 폰에 (code pair)", p.status === "error" && p.id === v.id && !w.mis.saves.length && p.code === "pair" && /기기 등록/.test(p.text), [p.status, p.text]); ok("  └ 30초는 기다림(등록된 다른 창이 받을 수 있음) · 1분 안에", p.doneAt - t >= 30e3 && p.doneAt - t <= 60e3, p.doneAt - t); ok("  └ 번호를 배지와 폰 글에 보이고 신청해 둠", W.length === 1 && pg.badge.textContent.includes(W[0].code) && p.text.includes(W[0].code), [pg.badge.textContent, W]);
  w.srv.approve((W[0] || {}).h); w.send(); const q = await w.end(30e3); ok("  └ 폰에서 승인하고 다시 보내면 넣음", !!W[0] && q.status === "done" && all(w) === "5,2,3,0", [q.status, q.text]); }
{ const w = mk({ face: "next", srv: { lock: "on" } }); w.srv.approve(sha("cd".repeat(32))); w.send(); w.open({ tk: "cd".repeat(32) }); const p = await w.end(); await w.clk.run(3000); ok("잠금이 켜져도 등록된 PC는 그대로 (결과·대조값까지)", p.status === "done" && all(w) === "5,2,3,0" && (w.known() || {}).q["900001"] === 5, [p.status, p.text]); }

// ---------- ⑨ mis.js 받기: 판 목록의 지문과 견줌 (GA-28) ----------
const MIS = fileOf("mis.js"), rel = (o) => JSON.stringify({ v: "2.0.0", files: { "mis.js": sha(MIS) }, ...o }), run = async (o, f) => { const w = mk({ ...o, pages: { "gw-rel.json": rel(), ...o.pages } }); if (f) f(w); w.send(); w.open(o.open); return [w, await w.end(60e3)]; };
{ const [w, p] = await run({}); ok("지문이 맞으면 받은 그대로 돌림 (한 번만 받음)", p.status === "done" && p.tm.scr === "rel" && w.calls.filter((c) => c.name === "mis.js").length === 1, [p.tm, w.calls.filter((c) => c.name === "mis.js").length]);
  const ls = w.ls, cut = MIS.slice(0, MIS.length / 2 | 0); const [w2, p2] = await run({ ls: { gwMis: ls.gwMis }, start: Date.parse("2026-11-20T04:00:00Z"), pages: { "mis.js": cut } }); ok("반만 받은 파일 → 두 번 받아 보고 지난 정상본으로 넣음", p2.status === "done" && p2.tm.scr === "last" && all(w2) === "5,2,3,0", [p2.status, p2.text, p2.tm && p2.tm.scr]); }
{ let k = 0; const [w, p] = await run({ pages: { "mis.js": () => (k++ ? MIS : "/* 다른 글 */" + MIS) } }); ok("한 번 어긋나고 다시 받으니 맞음 → 그것을 씀", p.status === "done" && p.tm.scr === "rel2", [p.status, p.tm]); }
{ const [, p] = await run({ pages: { "gw-rel.json": rel({ files: { "mis.js": sha("새 판") }, prev: { "mis.js": sha(MIS) } }) } }); ok("올리는 중(목록은 새 판, 파일은 앞 판) → 앞 판의 지문과 맞으면 씀", p.status === "done" && p.tm.scr === "rel2", [p.status, p.tm]); }
{ const [w, p] = await run({ pages: { "mis.js": "이상한 글(" } }); ok("지문이 다르고 지난 정상본도 없음 → 아무것도 안 넣고 까닭(script)", p.status === "error" && !w.mis.saves.length && p.code === "script" && GWC.code(p.text) === "script", [p.status, p.text]); }
{ const [, p] = await run({ pages: { "gw-rel.json": null } }); ok("판 목록이 없으면 지금처럼 그대로", p.status === "done" && p.tm.scr === "tag", p.tm); } { const [, p] = await run({ pages: { "gw-rel.json": "<html>" } }); ok("판 목록이 깨졌어도 그대로", p.status === "done" && p.tm.scr === "tag", p.tm); }
{ const [, p] = await run({ fault: (c) => (c.name === "gw-rel.json" ? { hang: 9e8 } : null) }); ok("판 목록이 안 와도 2.5초만 기다림", p.status === "done" && p.doneAt - p.id < 8000, [p.status, p.doneAt - p.id]); }
{ const [, p] = await run({ scr: { csp: 1 } }); ok("화면이 글 넣기를 막으면 주소로 불러옴", p.status === "done" && p.tm.scr === "tag", p.tm); }
{ const [w, p] = await run({}, (w) => { w.fault = (c) => (c.name === "mis.js" ? { drop: "before" } : null); }); ok("mis.js 를 못 받음(처음 켠 PC) → 까닭(script)", p.status === "error" && p.code === "script" && !w.mis.saves.length, [p.status, p.text]); }

// ---------- 멈춤 설정(cfg) ----------
const plan = (cfg) => JSON.stringify([{ kind: "gross" }, { kind: "cfg", cfg }]);
{ const o = { scr: { ask: "처음 보는 물음입니다. 진행할까요?" } }; let [w, p] = await run(o); ok("처음 보는 확인창: 기본은 넣고 알리기만", p.status === "done" && has(res(p).dlg, /처음 보는/), [p.status, res(p).dlg]); [w, p] = await run({ ...o, pages: { "gw-plan.json": plan({ dlgBlock: 1 }) } }); ok("  └ 계획 파일에서 켜면(dlgBlock 1) 멈춤", p.status === "error" && !w.mis.saves.length && p.code === "dialog", [p.status, p.text, p.code]); }

// ---------- ⑥ 대조만 (mode check) ----------
for (const face of BOTH) {
  const w = mk({ face }); w.mis.line.forEach((x, i) => { x.q = [5, 9, 0, 0][i]; }); w.srv.put("misKnown", { date: w.D, at: 5, q: { 900001: 5 } }); const before = JSON.stringify([w.cells(), w.known()]); w.send({ mode: "check", prev: { id: 1, status: "done" } }); const pg = w.open(), p = await w.end(); await w.clk.run(5000);
  ok(`${face}: 대조만 → 저장 함수를 한 번도 안 부름`, !w.mis.saves.length && !pg.log.some((x) => /^save/.test(x)) && all(w) === "5,9,0,0", pg.log); ok("  └ 다름이 있어도 읽었으면 done · 견준 결과(chk)", p.status === "done" && p.chk && p.chk.n === 3 && p.chk.same === 1 && p.chk.diff.length === 1 && p.chk.diff[0].mis === 9 && p.chk.miss.length === 1 && p.chk.at > 0, p.chk); ok("  └ 앱 칸·지난 대조값을 안 바꿈", JSON.stringify([w.cells(), w.known()]) === before);
}
{ const V1 = fileOf("mis.js").replace(/window\.__misFill\.v = [^;]+;/, ""), w = mk({ pages: { "mis.js": V1 } }); w.send({ mode: "check" }); w.open(); const p = await w.end(); ok("'대조만'을 모르는 옛 mis.js 로는 대조를 안 함 (넣어 버리지 않게)", p.status === "error" && !w.mis.saves.length && p.code === "script", [p.status, p.text]); const w2 = mk({ pages: { "mis.js": V1 } }); w2.send(); w2.open(); ok("  └ 보통 전송은 됨", (await w2.end()).status === "done"); }

// ---------- 켜 둔 창 ----------
{ const w = mk({ face: "next" }), pg = w.open({ quiet: false }); await w.clk.run(3000); ok("북마크: 켰다고 알리고 기다림", pg.alerts.some((a) => /자동 대기를 켰어요/.test(a)) && !pg.log.some((x) => /^open/.test(x)), [pg.alerts, pg.log]); w.send(); const p = await w.end(40e3); ok("  └ 20초 안에 받아 넣음", p.status === "done" && all(w) === "5,2,3,0" && p.tm.pick <= 21, [p.status, p.tm]);
  w.type({ 가: "6" }); w.send(); await w.end(40e3); ok("  └ 켜 둔 채 다음 전송도", all(w) === "6,2,3,0", all(w)); const A = w.sent((b) => b.key === "misAgent"); ok("  └ 2분마다 살아 있음을 적음", A.length >= 1 && A[0].b.value.ver === "7" && A[0].b.value.auto === false, A.length); pg.exec(w.pages["mis-agent.js"], "https://x/mis-agent.js?t=2"); ok("  └ 두 번 켜면 이미 켜져 있다고", pg.alerts.some((a) => /이미 자동 대기 중/.test(a))); }
{ const w = mk({ face: "next" }), pg = w.open(); await w.clk.run(5000); const t = w.clk.now(); w.send(); pg.W.__misKick(); const p = await w.end(); ok("미리 연 창을 확장이 깨움 → 상태를 다시 안 읽고 바로 맡음", p.status === "done" && p.doneAt - t < 3500, p.doneAt - t); }
{ const w = mk({ face: "next" }); w.mis.gone = 1; const pg = w.open({ quiet: true }); pg.gone = true; await w.clk.run(150e3); ok("주문등록 화면이 2분 넘게 안 보이면 새로고침 (로그인이 풀림)", pg.log.includes("reload"), pg.log); }
{ const w = mk({ face: "legacy" }), pg = w.open(); await w.clk.run(3000); w.send(); w.srv.face; pg.W.__misKick(); const p = await w.end(40e3); ok("옛 서버에서 깨워도 넣음", p.status === "done" && all(w) === "5,2,3,0", p.status); }
// ---------- 무작위 시험(push-rand)이 찾아낸 것 ----------
for (const face of ["next", "now", "legacy"]) { // 넣는 사이에 앱에서도 같은 품목을 고침
  const w = mk({ face, misOpt: REAL }); w.srv.put("misKnown", { date: w.D, at: w.clk.now() - 6e5, q: { 900001: 5 } }); w.mis.hand("900001", 9); w.send(); const pg = w.open(); await w.clk.until(() => pg.log.some((x) => /^open 46492/.test(x)), 60e3); await w.clk.run(300); w.type({ 가: "7" }); const p = await w.end(); await w.clk.run(3000);
  ok(`${face}: 넣는 사이 앱에서도 고침(가 5 → 7, MIS는 사람이 9) → 앱에 적은 7을 안 지움 · 저장 완료라 하지 않음`, w.cells().가 === "7" && w.mis.q("900001") === 9 && p.status === "error" && p.code === "mismatch", [w.cells().가, w.mis.q("900001"), p.status, p.text]); w.send(); w.open(); await w.end(); ok("  └ 다시 보내도 사람이 MIS에서 고친 9를 안 덮음", w.mis.q("900001") === 9 && w.cells().가 === "9", [all(w), w.cells().가]);
}
{ const w = mk({ misOpt: REAL }); w.srv.put("misKnown", { date: w.D, at: w.clk.now() - 6e5, q: { 900001: 5 } }); w.mis.hand("900001", 9); w.send(); const pg = w.open(); await w.clk.until(() => w.cells().가 === "9", 60e3); ok("MIS를 따라올 칸은 결과를 기다리지 않고 앱에 바로 적힘", w.p().status === "running", w.p().status); w.type({ 가: "7" }); const p = await w.end(); await w.clk.run(2000); w.send(); w.open(); await w.end(); ok("  └ 그것을 보고 앱에서 7로 고쳐 다시 보내면 7", p.status === "done" && w.mis.q("900001") === 7, [p.text, all(w)]); }
// MIS를 따라가며 앱 칸을 적으려는데 시트가 안 되고, 그새 사람이 앱에서 그 품목을 8로 고침: 적혔는지 못 본 것을 '맞춰진 값'(9)으로 적으면 다음 전송이 사람이 MIS에서 고친 9를 8로 덮음 (무작위 2391이 찾음)
for (const face of ["next", "now", "legacy"]) for (const [t, down] of [["한 번 못 적음", 1], ["결과를 적을 때까지 계속 안 됨", 99]]) {
  let n = 0; const w = mk({ face, misOpt: REAL }); w.srv.put("misKnown", { date: w.D, at: w.clk.now() - 6e5, q: { 900001: 5 } }); w.mis.hand("900001", 9); w.fault = (c) => (c.b && c.b.action === "merge" && /^input\./.test(c.b.key) && n++ < down ? { drop: "before" } : null);
  w.send(); w.open(); await w.clk.until(() => n > 0, 60e3); w.type({ 가: "8" }); const p = await w.end(120e3); await w.clk.run(4000); const c1 = w.cells().가, k1 = ((w.known() || {}).q || {})["900001"];
  ok(`${face}: 따라갈 칸을 시트에 ${t} · 그새 앱에서 8로 고침 → 8은 그대로, 9를 맞춰진 값으로 안 적음${down < 9 ? " · 저장 완료라 하지 않음" : ""}`, c1 === "8" && k1 !== 9 && (down > 9 || (p.status === "error" && p.code === "mismatch" && /가 앱 8 \/ MIS 9/.test(p.text))), [p.status, p.text, c1, k1]);
  w.fault = null; w.send(); w.open(); await w.end(); await w.clk.run(1500); ok("  └ 다시 보내도 사람이 MIS에서 고친 9를 안 덮음", w.mis.q("900001") === 9 && w.cells().가 === "9", [all(w), w.cells().가, w.p().text]);
}
for (const face of ["next", "now", "legacy"]) { // 앱에서 안 고쳤으면: 한 번 못 적어도 다시 적고, 그 뒤 앱에서 고친 값이 들어감
  let n = 0; const w = mk({ face, misOpt: REAL }); w.srv.put("misKnown", { date: w.D, at: w.clk.now() - 6e5, q: { 900001: 5 } }); w.mis.hand("900001", 9); w.fault = (c) => (c.b && c.b.action === "merge" && /^input\./.test(c.b.key) && !n++ ? { drop: "before" } : null); w.send(); w.open(); const p = await w.end(120e3); await w.clk.run(3000); const c1 = w.cells().가, k1 = ((w.known() || {}).q || {})["900001"];
  w.type({ 가: "7" }); w.send(); w.open(); await w.end(); await w.clk.run(1500); ok(`${face}: 따라갈 칸을 한 번 못 적으면 끝내기 전에 다시 적음 → 앱 9 · 맞춰진 값 9 · 그 뒤 앱에서 고친 7이 들어감`, p.status === "done" && c1 === "9" && k1 === 9 && w.mis.q("900001") === 7, [p.status, c1, k1, all(w)]);
}
for (const face of ["next", "now"]) { // 넣는 동안 시트가 답이 없다가 결과를 적을 때 되살아남: 결과와 같이 적은 앱 칸이 정말 적혔는지 보고 나서 '맞춰진 값'에 더함 → 그 뒤 앱에서 고친 값이 들어감 (안 더하면 앱에서 고친 7을 MIS 값 9로 되돌림)
  let n = 0; const w = mk({ face, misOpt: REAL }); w.srv.put("misKnown", { date: w.D, at: w.clk.now() - 6e5, q: { 900001: 5 } }); w.mis.hand("900001", 9); w.fault = (c) => (c.b && c.b.action === "merge" && /^input\./.test(c.b.key) && n++ < 3 ? { hang: 9e8 } : null); w.send(); w.open(); const p = await w.end(120e3), k0 = ((w.known() || {}).q || {})["900001"]; await w.clk.run(3000); const k1 = ((w.known() || {}).q || {})["900001"];
  w.type({ 가: "7" }); w.send(); w.open(); await w.end(); await w.clk.run(1500); ok(`${face}: 결과를 적은 뒤에야 앱 칸이 적힘 → 본 다음에 맞춰진 값 9 · 그 뒤 앱에서 고친 7이 들어감`, n > 3 && p.status === "done" && k0 !== 9 && k1 === 9 && w.mis.q("900001") === 7, [n, p.status, k0, k1, all(w)]);
}
// PC가 갑자기 꺼짐(닫힌다는 말도 못 함) → 확장이 45초 뒤 '멈춤'을 적음 → 사람이 MIS에서 지우고 앱에서도 고친 뒤 다시 보냄: 꺼지기 전에 맞춰졌던 칸이면 사람이 MIS에서 고친 0을 안 덮음. 0.2초마다 꺼 봄
const off = async (w, pg, ms) => { await w.clk.run(ms); if (/^(done|error)$/.test(w.p().status)) return false; pg.close(false); await w.clk.run(46e3); const p = w.p(); if (p.status === "running") w.srv.post({ action: "merge", key: "misPush", patch: { status: "error", ext: 1, unsure: 1, by: p.by, code: "closed", doneAt: w.clk.now(), text: "넣는 중에 자동 창이 닫힘 · 어디까지 들어갔는지 몰라요" }, if: { id: p.id, status: "running", by: p.by } }); return true; };
for (const face of BOTH) for (const [t, cut] of [["그냥", 0], ["저장하는 사이 시트가 안 되기 시작한 채로", 1]]) {
  const over = { 따라간: [], 넣은: [] }, untold = []; let n = 0, m = 0;
  for (let ms = 0; ms < 14e3; ms += 200) {
    const w = mk({ face, misOpt: REAL }); w.mis.hand("900003", 8); if (cut) w.fault = (c) => (w.mis.saves.length && c.sheet && !w.back ? { http: 500 } : null); w.send(); const pg = w.open(); if (!(await off(w, pg, ms))) break; w.back = 1; const fol = w.cells().다 === "8", put = pg.log.some((x) => /^save 46492/.test(x)) && (w.mis.reads.filter((x) => "900001" in x.q && x.q["900001"] === 5 && x.at + 200 < pg.deadAt).length > 0);
    await w.clk.run(1000); w.mis.hand("900003", 0); if (put) w.mis.hand("900001", 0); w.type({ 다: "9", 가: "6" }); w.send(); w.open(); const p = await w.end(); await w.clk.run(1500);
    if (fol) { n++; if (w.mis.q("900003") !== 0) over.따라간.push(ms); else if (!has(res(p).adopt, /다 9→0/)) untold.push(ms); } if (put) { m++; if (w.mis.q("900001") !== 0) over.넣은.push(ms); else if (!has(res(p).adopt, /가 6→0/)) untold.push(ms); }
  }
  ok(`${face}: ${t} 꺼짐 → 따라가 맞췄던 칸(${n}번)·저장을 확인했던 칸(${m}번)을 사람이 MIS에서 지운 0을 안 덮고 알림`, (cut || n > 3) && m > 5 && !over.따라간.length && !over.넣은.length && !untold.length, [n, m, over, untold]);
}

// 따라간 것을 본 직후에 꺼짐: 앱에서만 고친 값은 들어감 (모르는 것으로 보고 MIS 값으로 되돌리지 않음)
for (const face of BOTH) {
  const back = []; let n = 0; for (let ms = 0; ms < 14e3; ms += 100) { const w = mk({ face, misOpt: REAL }); w.mis.hand("900001", 9); w.send(); const pg = w.open(); if (!(await off(w, pg, ms))) break; if (!w.sent((b, c) => c.ans && b.key === "input." + w.D).length) continue; n++; await w.clk.run(1000); w.type({ 가: "7" }); w.send(); w.open(); await w.end(); await w.clk.run(1500); if (w.mis.q("900001") !== 7 || w.cells().가 !== "7") back.push([ms, w.mis.q("900001"), w.cells().가]); }
  ok(`${face}: MIS를 따라간 것을 본 직후 꺼짐(${n}번) → 그 뒤 앱에서만 고친 7이 들어감`, n > 5 && !back.length, [n, back]);
}
// 두 칸을 따라감: 하나는 그새 앱에서도 고침, 하나는 시트가 답이 없다가 결과를 적기 직전에 적힘 → 결과를 다시 만들어도 같은 말이 두 번 안 나옴
for (const face of BOTH) {
  let n = 0; const w = mk({ face, misOpt: REAL }); w.mis.hand("900001", 9); w.mis.hand("900003", 8); w.fault = (c) => (c.b && c.b.key === "input." + w.D && "다" in (c.b.patch || {}) && n++ < 2 ? { http: 500 } : null); w.send(); w.open(); await w.clk.until(() => w.mis.reads.some((x) => "900001" in x.q), 60e3); w.type({ 가: "7" }); const p = await w.end(120e3);
  ok(`${face}: 결과를 다시 만들어도 같은 말을 두 번 안 함`, n > 2 && p.code === "mismatch" && (p.text.match(/가 앱 7 \/ MIS 9/g) || []).length === 1 && (p.text.match(/다 MIS 8/g) || []).length === 1 && eqs(res(p).miss, ["가 앱7/MIS9"]) && eqs(res(p).adopt, ["다 3→8"]), [n, p.code, p.text, res(p).miss, res(p).adopt]);
}
// 아침에 3을 넣고, 9로 바꿔 다시 보냄 → 저장은 확인했으나 그 품목의 일지부터 시트에 못 닿고 PC가 꺼짐 → 확장이 '멈춤'을 적을 때 시트에는 옛 3이 새 시각으로 남음
for (const face of BOTH) for (const [t, hand, app, want] of [["사람이 MIS를 3으로 되돌리고 앱은 8로 고침 → 되돌린 3을 안 덮음", 3, "8", 3], ["앱에서만 8로 고침 → 8이 들어감 (옛 3과 달라 보인다고 9로 되돌리지 않음)", null, "8", 8]]) {
  const w = mk({ face, misOpt: REAL }); w.send(); w.open(); await w.end(); await w.clk.run(2500); w.tabs.forEach((x) => x.close()); w.type({ 다: "9", 가: "6" }); let cut = false; w.fault = (c) => { if (w.tabs.length > 1 && c.b && c.b.action === "prog" && c.b.pend && "900003" in c.b.pend) cut = true; return cut && c.sheet ? { http: 500 } : null; }; w.send(); const pg = w.open(); await w.clk.until(() => w.mis.q("900003") === 9, 30e3); await w.clk.run(4000);
  const k0 = ((w.known() || {}).q || {})["900003"]; cut = false; w.fault = null; await off(w, pg, 0); await w.clk.run(1000); if (hand != null) w.mis.hand("900003", hand); w.type({ 다: app }); w.send(); w.open(); const p = await w.end(); await w.clk.run(1500);
  ok(`${face}: ${t}`, k0 === 3 && w.mis.q("900003") === want && w.cells().다 === String(want) && p.status === "done", [k0, all(w), w.cells(), p.status, res(p).adopt]);
}

// MIS를 따라간 칸(사람이 MIS에서 9)과 그 앞에 만든 목록: 폰이 아직 못 본 채 보낸 5 · 8 이 사람이 고친 9를 덮지 않음
for (const face of ["next", "now"]) for (const [t, q, mid] of [["넣는 중에 또 보냄(폰은 아직 5로 보임)", "5", 1], ["넣는 중에 8로 고쳐 또 보냄(저장보다 먼저 따라감)", "8", 1], ["다 끝난 뒤 새로 안 고친 다른 폰이 보냄", "5", 0]]) {
  const w = mk({ face, misOpt: REAL }); w.srv.put("misKnown", { date: w.D, at: w.clk.now() - 6e5, q: { 900001: 5 } }); w.mis.hand("900001", 9); w.send(); w.open(); await w.clk.until(() => w.cells().가 === "9", 60e3); if (!mid) { await w.end(); await w.clk.run(3000); }
  const v = w.send({ items: { 가: q, 나: "2", 다: "3" }, zero: [] }); if (!mid) w.open(); const p = await w.end(); await w.clk.run(2000); ok(`${face}: ${t} → 사람이 MIS에서 고친 9 그대로 · 따라간 것으로 알림`, p.id === v.id && p.status === "done" && w.mis.q("900001") === 9 && w.cells().가 === "9" && has((p.res || {}).adopt, new RegExp(`가 ${q}→9`)) && !p.res.late.length, [p.status, all(w), w.cells().가, p.res && p.res.adopt, p.res && p.res.late]);
}
for (const face of ["next", "now"]) for (const old of [0, 1]) { // MIS를 따라간 직후 창이 죽음(대조값도 결과도 못 남김) → 사람이 MIS에서 0으로 지움 → 다시 보냄
  const w = mk({ face, misOpt: REAL }); w.type({ 가: "" }); w.mis.hand("900001", 9); const v = w.send(), pg = w.open(); await w.clk.until(() => w.cells().가 === "9", 60e3); pg.close(false); await w.clk.run(3000); w.srv.post({ action: "merge", key: "misPush", patch: { status: "error", ext: 1, unsure: 1, code: "closed", doneAt: w.clk.now(), text: "넣는 중에 자동 창이 닫힘" }, if: { id: v.id, status: "running" } });
  w.mis.hand("900001", 0); w.ls.gwKnown = ""; w.send({ old }); w.open(); const p = await w.end(); await w.clk.run(2000); ok(`${face} · ${old ? "옛" : "새"} 폰: 따라가자마자 창이 죽음 → 사람이 MIS에서 지운 품목을 다시 안 넣음`, p.status === "done" && w.mis.q("900001") === 0 && !w.cells().가, [p.text, all(w), w.cells().가, w.known()]);
}
for (const face of ["next", "now"]) { // 새 폰이 '대조만'을 한 뒤 옛 폰이 보냄: 대조 표시가 남아 있음
  const w = mk({ face }); w.send({ mode: "check" }); w.open(); await w.end(); await w.clk.run(3000); w.type({ 가: "6" }); w.send({ old: 1 }); w.open(); const p = await w.end(); await w.clk.run(2000); if (p.code === "badreq") continue;
  ok(`${face}: 대조 뒤 옛 폰이 보냄 → 넣고, 대조값도 남김 (예전 표시에 속아 '대조만'으로 치지 않음)`, p.status === "done" && all(w) === "6,2,3,0" && w.known() && w.known().q["900001"] === 6 && JSON.parse(w.ls.gwFilled || "{}").id === p.id, [p.status, all(w), w.known()]);
}
for (const face of ["next", "now"]) { // 옛 폰은 지난 전송의 by · doneAt 을 남긴 채 보냄 → 맡기 전에 취소
  const w = mk({ face }); w.send(); w.open(); await w.end(); await w.clk.run(60e3); w.type({ 가: "6" }); w.tabs.forEach((t) => t.close()); const n = w.mis.saves.length; w.send({ old: 1 }); w.open(); await w.clk.run(100); w.cancel(); const p = await w.end(30e3); ok(`${face}: 옛 폰이 보내자마자 취소 → '취소하는 중'에 안 머물고 취소로 끝남`, p.status === "error" && p.code === "cancel" && w.mis.saves.length === n, [p.status, p.text]);
}
for (const face of ["next", "now"]) { // 넣는 중에 새 전송이 옴 → 앞 전송은 다음 그룹부터 안 넣음
  const w = mk({ face, misOpt: REAL }); w.send(); const pg = w.open(); await w.clk.until(() => pg.log.includes("save 46492"), 60e3); w.type({ 다: "6" }); const v = w.send(); const p = await w.end(); await w.clk.run(2000); ok(`${face}: 넣는 중에 새 전송이 옴 → 앞 전송의 옛 수량(다 3)을 더 넣지 않고 새 것(6)만`, p.id === v.id && p.status === "done" && all(w) === "5,2,6,0" && !w.mis.hist.some((h) => h.code === "900003" && h.q === 3), [p.status, all(w), w.mis.hist.filter((h) => h.code === "900003").map((h) => h.q)]);
}
for (const blind of [false, true]) { // 닫힌다고 적은 뒤 화면이 되살아남(뒤로 가기) → 이미 '멈춤'이라고 알렸으므로 더 넣지 않음. blind = 그때 시트 상태도 못 읽음
  const w = mk({ misOpt: REAL }); w.send(); const pg = w.open(); await w.clk.until(() => pg.log.includes("open 46492"), 60e3); if (blind) w.fault = (c) => (c.p.status ? { http: 500 } : null); pg.onhide.forEach((f) => f({ persisted: true })); await w.clk.run(30e3); ok(`닫힘을 적은 뒤 되살아난 화면은 더 넣지 않음${blind ? " (시트 상태를 못 읽어도)" : ""}`, w.mis.saves.length === 0 && w.p().status === "error" && w.p().code === "closed" && !/취소함/.test(w.p().text), [w.mis.saves.length, w.p().status, w.p().code, w.p().text]); }
for (const [when, re] of [["첫 그룹을 여는 중", /^open 46492/], ["저장을 누른 뒤", /^save 46492/]]) { // 새 확장이 연 창: 아직 한 번도 저장을 안 눌렀으면 놓아 줌 → 되살아나면 이 창이 다시 맡아 처음부터 (한 번씩만 넣음). 눌렀으면 멈춘 채로 둠
  const w = mk({ misOpt: REAL }), v = w.send(), pg = w.open({ mark: "o" + v.id }), press = /save/.test(re.source); await w.clk.until(() => pg.log.some((x) => re.test(x)), 60e3); pg.onhide.forEach((f) => f({ persisted: true })); await w.clk.run(60e3); const p = w.p();
  ok(`새 확장 창 · ${when} 닫히려다 되살아남 → ${press ? "저절로 다시 넣지 않음" : "다시 맡아 한 번씩만 넣음"}`, press ? p.status === "error" && w.mis.saves.length === 1 : p.status === "done" && w.mis.saves.length === 2 && all(w) === "5,2,3,0", [p.status, p.text, w.mis.saves.length, all(w)]); }
for (const face of ["next", "now"]) { // 옛 폰의 전송에는 앞 전송의 결과 칸이 남아 있음 → 안 넣고 끝날 때 지움
  const w = mk({ face }); w.send(); w.open(); await w.end(); await w.clk.run(60e3); w.type({ 가: "6" }); w.send({ old: 1 }); await w.clk.run(50); w.cancel(); const p = await w.end(60e3); ok(`${face}: 안 넣고 끝난 전송에 앞 전송의 '3개 저장'이 남지 않음`, p.status === "error" && ["saved", "total", "res", "tm", "adopt", "chk"].every((k) => p[k] == null), [p.status, p.saved, p.total, Object.keys(p.res || {}).length, p.tm]); }
done("자동 대기(mis-agent.js)");
