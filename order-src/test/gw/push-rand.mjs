// 무작위 되돌리기 시험: 앱에서 고침 · 사람이 MIS를 고침 · 보냄 · 취소 · 창 닫힘(닫히려다 되살아남 · 확장이 먼저 적음) · 창이 죽음 · 시트 끊김 · 또 보냄 · 대조만 … 을 섞은 하루를 300가지 지어내 돌리고, 어기면 안 되는 것(CONTRACT §1의 1~4)을 하나씩 셈. 자료는 모두 지어낸 것
//  ① '저장 완료'라면 보낸 것이 그 전송 동안 정말 MIS에 그 값으로 있었음(또는 사람이 MIS에서 고친 값을 따라감)  ② 넣는 수량은 보낸 목록과 지울 목록뿐(옛 폰은 그때의 앱 칸)
//  ③ 마지막으로 맞춘 뒤 사람이 MIS에서 고친 칸은 안 덮음 · 대조값(misKnown)에 거짓이 없음  ④ 넣기를 시작한 전송은 저절로 다시 안 넣음  ⑤ 사람이 앱에서 고친 것을 PC가 못 본 채 지우지 않음  + 마지막에 한 번 더 보내면 앱과 MIS가 같아짐
// 사용: node order-src/test/gw/push-rand.mjs [몇 가지] [씨앗부터] · 한 가지만 자세히: node … 1 씨앗 -v (주고받은 것까지 -vv)
import { world, GWC, PHONE, ok, done } from "./push-lab.mjs";
const N = +process.argv[2] || 300, FROM = +process.argv[3] || 1, VV = process.argv.includes("-vv"), V = VV || process.argv.includes("-v"), J = JSON.stringify;
const CODE = { 가: "900001", 나: "900002", 다: "900003", 라: "900004" }, NAME = Object.fromEntries(Object.entries(CODE).map(([k, c]) => [c, k])), GRP = { 900001: "46492", 900002: "46492", 900003: "49212", 900004: "50000" }, KS = Object.keys(CODE);
const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const bad = { 완료: [], 보낸것: [], 덮음: [], 거짓기록: [], 앱고침: [], 다시넣음: [], 안끝남: [], 안맞음: [], 까닭: [] }, saw = {}, see = (k) => { saw[k] = (saw[k] || 0) + 1; }; let sends = 0, writes = 0;

for (let seed = FROM; seed < FROM + N; seed++) {
  const r = rng(seed * 7919), pick = (a) => a[(r() * a.length) | 0], chance = (x) => r() < x, face = chance(0.7) ? "next" : "now", ext2 = chance(0.5), say = (...a) => { if (V) console.log(((w.clk.now() - t0) / 1000).toFixed(1).padStart(6), ...a); }, no = (k, t) => { bad[k].push(`${seed}: ${t}`); say("✗", k, t); };
  const w = world({ face, misOpt: { searchMs: 200 + ((r() * 900) | 0), saveMs: 150 + ((r() * 700) | 0) } }), t0 = w.clk.now(), D = w.D, ids = {}, H = w.cellHist; w.app({});
  const type = (o) => { w.type(o); say("앱", J(o)); }, cellAt = (k, t) => String((H.filter((x) => x.at <= t).pop() || { cells: {} }).cells[k] || ""), txt = (v) => (v ? String(v) : ""), q = (k) => w.mis.q(CODE[k]), mis = () => KS.map((k) => q(k)).join(","), num = () => 1 + ((r() * 9) | 0);
  KS.forEach((k) => { if (chance(0.7)) type({ [k]: num() }); }); if (!Object.values(w.cells()).some(Boolean)) type({ 가: num() });
  const man = (k, v) => { const c = CODE[k], open = w.tabs.filter((t) => !t.dead).some((t) => { const x = t.log.filter((s) => /^(open|save)/.test(s)).pop(); return x && x.endsWith(GRP[c]) && t.busy && t.busy(); }); if (open || w.mis.q(c) === v) return; w.mis.hand(c, v); say("사람이 MIS에서", k, "→", v); };
  let net = null; w.fault = (c) => (net && c.sheet && w.clk.now() < net.till ? net.f : null);
  // 이 창이 지금 어느 주문그룹을 불러 놓고 저장하기 전인가 (그 사이 사람이 고치면 화면의 옛 표가 덮는 것은 MIS 화면의 성질이라 여기서 안 다룸)
  const track = (pg) => { pg.busy = () => /^(open|save)/.test(pg.log[pg.log.length - 1] || "") || !!pg.W.__misProg; return pg; };
  const open = (id, first) => { if (!ext2) return track(w.open()); const by = "x" + w.tabs.length + "z", x = first && chance(0.7) ? w.srv.post({ action: "claim", key: "misPush", id, date: D, by, startAt: w.clk.now() }) : {}; if (x.won) see("미리 맡음"); return track(w.open({ mark: "o" + id, ...(x.won ? { claim: { id, by, startAt: w.clk.now() } } : {}) })); };
  const watched = {}; // 대조값이 바뀔 때마다 그것이 참인지
  const truth = () => { // 거짓기록: 대조값 q 의 새 값은 MIS에 정말 있던 값이고, 앱도 그 값이거나(따라감) 그 값을 보냈어야 함
    const k = w.known(); if (!k || k.date !== D) return; Object.keys(k.q || {}).forEach((c) => { const v = k.q[c], key = c + ":" + v; if (watched[c] === v) return; watched[c] = v; const n = NAME[c]; if (!n) return no("거짓기록", `모르는 코드 ${c}`);
      const was = v === 0 || w.mis.hist.some((h) => h.code === c && h.q === v), app = H.some((x) => String(x.cells[n] || "") === txt(v)) || Object.values(ids).some((s) => (s.items[c] || 0) === v); if (!was || !app) no("거짓기록", `${n} ${v} (MIS에 있었나 ${was}, 앱에 있었나 ${app}) ${key}`); }); };
  const send = (o = {}) => { const old = !o.mode && chance(0.25), v = w.send({ old, ...o }), rq = v.req; sends++; see(o.mode ? "대조" : old ? "옛 폰" : "새 폰"); ids[v.id] = { id: v.id, at: v.id, old, mode: o.mode || "", items: rq ? { ...rq.items } : Object.fromEntries(Object.entries(w.cells()).filter(([, x]) => +x > 0).map(([k, x]) => [CODE[k], +x])), zero: rq ? rq.zero : null, known: w.known() }; say("보냄", old ? "옛" : "새", o.mode || "", J(ids[v.id].items), "지움", J(rq && rq.zero), "MIS", mis()); return v; };
  // 확장이 하는 일: 창이 닫히고 전송이 그대로면 다시 엶(2.0, 한 번) 또는 멈춤을 적음(1.19.2) · 창이 죽어 '넣는 중'에 걸려 있으면 45초 뒤 멈춤을 적음
  const extAfter = async (v, again) => { await w.clk.run(2500); let p = w.p(); if (p.id !== v.id) return; if (p.status === "pending") { if (ext2 && !again) { see("다시 엶"); say("확장이 다시 엶"); open(v.id, false); return 1; } w.srv.post({ action: "merge", key: "misPush", patch: { status: "error", ext: 1, code: "closed", doneAt: w.clk.now(), text: "PC 자동입력이 3초 만에 멈춤 · 멈춘 곳: 자동 창이 닫힘 → MIS에 직접 넣어 주세요" }, if: { id: v.id, status: "pending" } }); }
    else if (/^(running|cancel)$/.test(p.status)) { await w.clk.run(46e3); p = w.p(); if (p.id === v.id && /^(running|cancel)$/.test(p.status)) { see("걸린 것을 확장이 닫음"); w.srv.post({ action: "merge", key: "misPush", patch: { status: "error", ext: 1, unsure: 1, by: p.by, code: "closed", doneAt: w.clk.now(), text: "넣는 중에 자동 창이 닫힘 · 어디까지 들어갔는지 몰라요" }, if: { id: v.id, status: p.status, by: p.by } }); } } };
  // 전송 하나를 끝까지 (도중에 일이 생김)
  const run = async (v, calm) => {
    let pg = open(v.id, true), again = 0; const ev = calm ? "" : pick(["", "", "cancel", "close", "close", "kill", "net", "net", "man", "app", "resend", "revive"]); const at = 200 + r() * (chance(0.35) ? 2300 : 6500); see(ev || "조용함"); /* 셋에 하나는 일찍: 맡는 중·자료 받는 중 */
    if (ev === "net") { net = { till: w.clk.now() + at + 1000 + r() * 15e3, f: pick([{ http: 500 }, { html: 1 }, { drop: "before" }, { drop: "after" }, { hang: 9e8 }, { json: { ok: false, error: "저장 중 오류가 났어요" } }]) }; if (chance(0.5)) { const x = net; net = null; await w.clk.run(at); net = x; } say("시트가 안 됨", J(net.f)); }
    else if (ev) { await w.clk.until(() => /^(done|error)$/.test(w.p().status), at); if (!/^(done|error)$/.test(w.p().status)) { say("·", ev);
      if (ev === "cancel") w.cancel(); else if (ev === "man") man(pick(KS), (r() * 10) | 0); else if (ev === "app") type({ [pick(KS)]: chance(0.3) ? "" : num() });
      else if (ev === "resend") { if (chance(0.6)) type({ [pick(KS)]: num() }); const v2 = send(); await w.end(60e3); if (w.p().id === v2.id && w.p().status === "pending") open(v2.id, true); v = v2; }
      else if (ev === "revive") pg.onhide.forEach((f) => f({ persisted: true })); /* 닫히려다 되살아남: 닫힌다고 적은 뒤에도 스크립트가 이어서 돎 */
      else { const p = w.p(); pg.close(ev === "close"); /* 새 확장은 창이 닫힌 것을 보고 바로 적기도 함 → 창의 마지막 말보다 먼저 닿을 수 있음 */ if (ext2 && p.id === v.id && p.status === "running" && chance(0.5)) { see("확장이 먼저 적음"); say("확장이 먼저 적음"); w.srv.post({ action: "merge", key: "misPush", patch: { status: "error", ext: 1, unsure: 1, by: p.by, code: "closed", doneAt: w.clk.now(), text: "넣는 중에 자동 창이 닫힘 · 어디까지 들어갔는지 몰라요" }, if: { id: v.id, status: "running", by: p.by } }); }
        if (await extAfter(v, again)) again = 1; } } }
    await w.clk.until(() => /^(done|error)$/.test(w.p().status || ""), 120e3); const p = w.p(); net = null; if (again && p.status === "pending") await extAfter(v, 1);
    say("결과", w.p().status, w.p().code || "", String(w.p().text).split("\n")[0], "MIS", mis()); await w.clk.run(2500); truth(); return w.p();
  };
  const judge = (p) => {
    const s = ids[p.id]; if (!s) return no("안끝남", "모르는 전송 " + p.id); if (!/^(done|error)$/.test(p.status)) return no("안끝남", `${p.status} ${p.text}`); if (p.status === "error" && !(p.code || GWC.code(p.text) !== "unknown")) no("까닭", `${p.code} ${p.text}`);
    if (s.mode === "check") { if (w.tabs.some((t) => t.log.some((x) => /^save/.test(x)) && t.only === p.id)) no("보낸것", "대조만인데 저장을 누름"); return; }
    if (p.status !== "done") return; const from = p.startAt || s.at, till = p.doneAt, fol = Object.fromEntries((p.res ? p.res.adopt : []).map((t) => { const m = /^(\S+) \S*→(\S+)$/.exec(t); return m ? [m[1], +m[2]] : [t, null]; }));
    // 옛 폰은 목록을 안 보냄 → 그 결과를 적은 창이 시트에서 읽은 앱 칸이 '보낸 것'
    const wr = w.calls.filter((c) => c.b && c.b.patch && c.b.patch.doneAt === till && (c.b.if || {}).id === p.id).pop(), ld = s.old && wr && w.calls.filter((c) => c.page === wr.page && c.saw && c.got >= s.at && c.got <= till).pop(), items = ld ? Object.fromEntries(KS.map((k) => [CODE[k], +ld.saw[k] || 0]).filter((x) => x[1] > 0)) : s.items;
    Object.keys(items).forEach((c) => { // 그 전송 동안 MIS 값이 보낸 값이었던 때가 있거나, 사람이 고친 값을 따라감
      const h = w.mis.hist.filter((x) => x.code === c), vals = [(h.filter((x) => x.at <= from).pop() || { q: 0 }).q].concat(h.filter((x) => x.at > from && x.at <= till).map((x) => x.q)), n = NAME[c]; if (vals.includes(items[c])) return; if (n in fol && vals.includes(fol[n])) return; no("완료", `${n} ${items[c]} 보냄, 그동안 MIS ${vals} · 따라감 ${J(fol)}`); });
    if (p.saved !== p.total) no("완료", `저장 ${p.saved}/${p.total}인데 done`);
  };
  const steps = 2 + ((r() * 4) | 0);
  for (let i = 0; i < steps; i++) {
    for (let k = (r() * 3) | 0; k > 0; k--) { if (chance(0.5)) man(pick(KS), chance(0.2) ? 0 : num()); else type({ [pick(KS)]: chance(0.3) ? (chance(0.5) ? "" : null) : num() }); await w.clk.run(300 + r() * 3000); }
    if (!Object.values(w.cells()).some((x) => +x > 0)) type({ 가: num() }); judge(await run(send(chance(0.12) ? { mode: "check" } : {}), chance(0.25))); w.tabs.filter((t) => !t.dead).forEach((t) => t.close()); await w.clk.run(500);
  }
  if (VV) w.calls.map((c) => [c.at, `창${w.tabs.indexOf(c.page) + 1} ${c.post ? `${c.b.action} ${c.b.key || ""} ${J(c.b.patch || c.b.value || { ...(c.b.pend ? { pend: c.b.pend } : {}), ...(c.b.got ? { got: c.b.got } : {}), prog: c.b.prog }).slice(0, 170)} ${J(c.b.if || c.b.id || "")}${c.b.also ? " 같이 " + J(c.b.also).slice(0, 200) : ""}` : c.name || J(c.p).slice(0, 90)}`]).concat(w.mis.saves.map((x) => [x.at, `창${w.tabs.indexOf(x.pg) + 1} == 저장 ${J(x.rows)}`]), w.mis.reads.map((x) => [x.at, `창${w.tabs.indexOf(x.pg) + 1} == 읽음 ${J(x.q)}`])).sort((a, b) => a[0] - b[0]).forEach(([at, t]) => console.log("   ", ((at - t0) / 1000).toFixed(2), t));
  // '맞춘 값'을 대조값(misKnown)을 보지 않고 따로 셈: 창이 MIS에서 읽은 값이 보낸 값이거나, 그 창이 자료를 받은 때·읽은 때·그 뒤 결과를 적을 때까지의 앱 칸과 같았으면 맞춘 것
  const loads = w.calls.filter((c) => c.saw), agreed = [];
  w.mis.reads.forEach((y) => { const mine = w.calls.filter((c) => c.page === y.pg), L = loads.filter((c) => c.page === y.pg && c.got <= y.at).pop(), s = L && Object.values(ids).filter((z) => z.at <= L.got).pop(), E = (mine.filter((c) => c.b && c.b.patch && c.b.patch.doneAt && c.at >= y.at && c.b.if && c.b.if.id === (s || {}).id).pop() || { at: y.at + 2000 }).at + 800; if (!s || s.mode || (y.pg.deadAt || 9e15) - y.at < 200) return; /* 표가 뜨자마자(0.2초 안) 닫힌 창은 스크립트가 표를 들여다보기 전 → 본 적이 없으니 맞춘 것이 아님(그때까지의 기록은 '눌렀지만 확인 못 함'뿐) · 시트가 안 되면 결과를 여러 번 적음 → 마지막 것까지 */
    Object.keys(y.q).forEach((c) => { const v = y.q[c], k = NAME[c], ok1 = (s.items[c] || 0) === v || String(L.saw[k] || "") === txt(v) || cellAt(k, y.at) === txt(v), h = ok1 ? y : H.find((x) => x.at > y.at && x.at <= E && String(x.cells[k] || "") === txt(v)); if (h) agreed.push({ at: h.at, code: c, q: v }); }); });
  agreed.sort((x, y) => x.at - y.at);
  // ⑤ PC가 앱 칸을 바꿀 때: 지워지는 값은 PC가 받아 본 값이어야 함
  H.forEach((x, i) => { if (x.who !== "PC" || !i) return; KS.forEach((k) => { const was = String(H[i - 1].cells[k] || ""); if (was !== String(x.cells[k] || "") && !loads.some((c) => c.got <= x.at && String(c.saw[k] || "") === was)) no("앱고침", `${k} ${was} → ${x.cells[k]}`); }); });
  // 저장 하나하나: 어느 창이 · 어느 전송으로 · 무엇을 덮었나
  const who = {}, put = {}; w.mis.saves.forEach((x) => { // 어느 전송인지: 그 저장 바로 앞의 일지(pend). 일지가 없는 옛 스크립트는 그 창이 자료를 받기 직전의 전송
    const c = w.calls.filter((y) => y.page === x.pg && y.b && y.b.action === "prog" && y.b.pend && y.at <= x.at).pop(), g = c || w.calls.filter((y) => y.page === x.pg && /^misPush,/.test(y.p.keys || "") && y.at <= x.at).pop(), s = c ? ids[c.b.id] : g && Object.values(ids).filter((y) => y.at <= g.at).pop(); if (!s) return no("보낸것", "어느 전송인지 모르는 저장"); (who[s.id] = who[s.id] || new Set()).add(x.pg); x.rows.forEach((o) => { const k = s.id + o.code; if ((put[k] = (put[k] || 0) + 1) > 1) no("다시넣음", `전송 ${s.id} 의 ${NAME[o.code]} 를 ${put[k]}번 넣음`); });
    x.rows.forEach((o) => { writes++; const cells = H.filter((y) => y.at <= x.at).map((y) => y.cells[NAME[o.code]]).concat(""), good = s.old ? (o.q > 0 ? cells.some((t) => +t === o.q) : true) : o.q > 0 ? s.items[o.code] === o.q : s.zero.includes(o.code); if (!good) no("보낸것", `${NAME[o.code]} ${o.q} (보낸 ${J(s.items)} 지움 ${J(s.zero)})`);
      // ③: 사람이 고친 값을 덮으려면, 그 값이 (이 목록을 만들기 전에) 마지막으로 맞춘 값이거나(맞춘 적 없으면 0) 우리가 누른 값과 같아야 함. made = 목록을 만든 때: 새 폰은 보낸 때, 옛 폰은 창이 시트의 앱 칸을 읽은 때
      const last = w.mis.hist.filter((h) => h.code === o.code && h.at < x.at).pop(); if (!last || last.who !== "사람" || o.was !== last.q) return; const made = s.old ? (loads.filter((y) => y.page === x.pg && y.got <= x.at).pop() || { got: x.at }).got : s.at, a = agreed.filter((y) => y.code === o.code && y.at < x.at && y.at <= made).pop(), our = w.mis.hist.filter((h) => h.code === o.code && h.who === "우리" && h.at < last.at).pop();
      if (H.some((y, i) => y.at <= made && (H[i + 1] || { at: 9e15 }).at > last.at && String(y.cells[NAME[o.code]] || "") === txt(last.q))) return; /* 사람이 MIS를 고친 뒤, 목록을 만들기 전에 앱 칸이 그 값이었던 때가 있음 → 그 뒤에 앱에서 바꾼 것 */
      if (last.q !== (a ? a.q : 0) && !(our && our.q === last.q)) no("덮음", `${NAME[o.code]} 사람이 고친 ${last.q} → ${o.q} (맞춘 값 ${a ? a.q : "없음"})`); }); });
  Object.entries(who).forEach(([id, set]) => { if (set.size > 1) no("다시넣음", `전송 ${id} 를 창 ${set.size}개가 넣음`); });
  // 마지막: 아무 일 없이 두 번 보내면(첫 번째는 따라가기만 할 수 있음) 앱과 MIS가 같아짐
  let p; for (let i = 0; i < 2; i++) { if (!Object.values(w.cells()).some((x) => +x > 0)) type({ 가: num() }); p = await run(send(), true); judge(p); w.tabs.filter((t) => !t.dead).forEach((t) => t.close()); await w.clk.run(500); }
  const cells = w.cells(), diff = KS.filter((k) => +(cells[k] || 0) > 0 && +(cells[k] || 0) !== q(k)); if (p.status !== "done" || diff.length) no("안맞음", `${p.status} ${p.text} · 앱 ${J(cells)} · MIS ${mis()}`);
}
if (N >= 100) { ok(`${N}가지 하루 · 전송 ${sends}번 · MIS 칸 쓰기 ${writes}번: 겪은 일`, ["cancel", "close", "kill", "net", "man", "app", "resend", "대조", "옛 폰", "새 폰", "미리 맡음", "다시 엶", "걸린 것을 확장이 닫음", "확장이 먼저 적음", "revive"].every((k) => saw[k] >= 3), saw); if (process.env.GW_MORE) console.log(J(saw)); }
Object.entries({ 완료: "① '저장 완료'는 정말 다 들어갔을 때만", 보낸것: "② 넣은 수량은 보낸 목록과 지울 목록뿐", 덮음: "③ 사람이 MIS에서 고친 칸을 안 덮음", 거짓기록: "③ 대조값에 거짓이 없음", 다시넣음: "④ 넣기를 시작한 전송은 저절로 다시 안 넣음", 앱고침: "⑤ 사람이 앱에서 고친 것을 PC가 못 본 채 지우지 않음", 안끝남: "모든 전송이 끝을 봄", 까닭: "안 된 전송에는 까닭(code)이 있음", 안맞음: "마지막에 다시 보내면 앱과 MIS가 같음" }).forEach(([k, t]) => ok(`${t}: 어긴 것 ${bad[k].length}`, !bad[k].length, bad[k].slice(0, 6)));
done("무작위 " + N + "가지");
