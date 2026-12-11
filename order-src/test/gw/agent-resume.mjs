// mis-agent.js 시험 (12/11 검토에서 나온 것): 맡기 응답이 끊겼을 때 이어 하기 · 결과 쓰기가 계속 실패했을 때 다시 적기 · 서버가 바뀐 뒤 새 길(claim)로 · 남이 넣는 전송에 취소 글을 안 적기
//  포트·브라우저 없이 node 에서 mis-agent.js 를 그대로 돌림. fetch → 가짜 Apps Script(진짜 Code.gs) · mis.js 받기 → 가짜 넣기(__misFill). 자료는 모두 지어낸 것
// 사용: node order-src/test/gw/agent-resume.mjs
import fs from "fs";
import vm from "vm";
import path from "path";
import { fileURLToPath } from "url";
import { load } from "../gas/sim.mjs";
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const CODE = REPO + "/apps-script/order/Code.gs";
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const D = (() => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; })();

// 자동 대기 탭 하나. net.dropAfter(b) = 서버엔 닿았는데 응답을 못 받음 · net.failBefore(b) = 서버에 못 닿음
function agent({ backend, src = "https://x/mis-agent.js?quiet=1", fillMs = 200, net = {} }) {
  const calls = [], timers = [], log = [];
  const be = () => (typeof backend === "function" ? backend() : backend);
  const fetchFake = async (url, o) => {
    if (o && o.method === "POST") {
      const b = JSON.parse(o.body); calls.push("POST " + b.action + (b.key ? " " + b.key : "") + (b.if ? " if" : ""));
      if (net.failBefore && net.failBefore(b)) throw new TypeError("Failed to fetch (시험: 서버에 못 닿음)");
      const r = be().post(b);
      if (net.dropAfter && net.dropAfter(b)) throw new TypeError("Failed to fetch (시험: 응답을 못 받음)");
      return { json: async () => r };
    }
    const p = Object.fromEntries(new URL(url).searchParams); delete p.t;
    calls.push("GET " + (p.status ? "status" : p.keys ? "keys" : "all"));
    const r = await be().getAsync(p); return { json: async () => r };
  };
  const W = { jQuery: () => ({}), frames: { length: 0 }, location: { href: "https://mis/x", reload() { log.push("reload"); } } };
  W.document = { title: "MIS", getElementById: (id) => (id === "dataGrid1" ? {} : null), querySelector: () => ({}), documentElement: {}, currentScript: { src },
    createElement: () => ({ style: {}, remove() {}, src: "" }),
    body: { tagName: "BODY", appendChild(s) { if (s && /mis\.js/.test(s.src || "")) setTimeout(() => {
      W.__misFill = async () => { log.push("넣기"); await wait(fillMs); return { ok: true, text: "✓ 모두 저장됐어요 (시험)", saved: 2, total: 2, known: { 900001: 1 }, unsure: {}, adopt: {} }; };
      W.__misPreopen = () => true; if (s.onload) s.onload(); }, 5); } } };
  W.top = W; W.window = W;
  const ctx = { window: W, document: W.document, location: W.location, localStorage: { getItem: () => null, setItem() {} }, fetch: fetchFake, alert() {}, URL, encodeURIComponent, Date, Math, JSON, Promise, Object, String, Number, Array, Error, console,
    setTimeout, clearTimeout, setInterval: (fn) => { timers.push(fn); return timers.length; } };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(REPO + "/mis-agent.js", "utf8"), ctx);
  return { calls, log, tick: async () => { for (const f of timers) await f(); }, fills: () => log.filter((x) => x === "넣기").length, n: (re) => calls.filter((c) => re.test(c)).length };
}
// 거울·claim을 모르는 옛 서버처럼 답하는 겉옷 (같은 시트)
const oldFace = (g) => ({ post: (b) => (/^(claim|prog)$/.test(b.action) ? { ok: false, error: "알 수 없는 요청: " + b.action } : g.post(b)), getAsync: async (p) => { const q = { ...p }; delete q.wait; delete q.sig; const r = g.get(q); delete r.sig; delete r.build; return r; } });
const fresh = (mp) => { const g = load(CODE); g.post({ action: "set", key: "input." + D, value: { 가: { o: "1" } } }); if (mp) g.post({ action: "set", key: "misPush", value: { date: D, at: Date.now(), n: 1, ...mp } }); return g; };
const mpOf = (g) => g.get({ api: "1", status: "1" }).status.misPush || {};

let pass = 0, fail = 0;
const ok = (c, name, extra) => { if (c) pass++; else fail++; console.log(`${c ? "✓" : "✗"} ${name}${extra ? " — " + extra : ""}`); };

{ // 기준
  const g = fresh({ id: 5, status: "pending" }), a = agent({ backend: g }); await wait(1500);
  const m = mpOf(g);
  ok(m.status === "done" && m.saved === 2 && a.fills() === 1 && a.n(/POST claim/) === 1, "기준: 확장이 연 창 → 한 번 맡고 · 한 번 넣고 · 결과 done", a.calls.join(" · "));
  ok(g.get({ api: "1", keys: "misKnown" }).data.misKnown.q["900001"] === 1, "지난 대조값(misKnown)도 같은 요청으로 적힘");
  await a.tick(); await wait(200);
  ok(a.fills() === 1, "끝난 뒤 다음 확인에서 다시 넣지 않음");
}
{ // 맡기 응답을 못 받음 → 서버엔 내 이름으로 running
  const g = fresh({ id: 5, status: "pending" }); let dropped = 0;
  const a = agent({ backend: g, net: { dropAfter: (b) => b.action === "claim" && !dropped++ } }); await wait(800);
  ok(mpOf(g).status === "running" && a.fills() === 0, "맡기 응답이 끊김: 서버는 running, 탭은 아직 안 넣음");
  await a.tick(); await wait(800);
  const m = mpOf(g);
  ok(m.status === "done" && a.fills() === 1 && m.tm && m.tm.again === 1, "다음 확인에서 이어서 넣고 결과를 적음 (예전: 12분 동안 '입력중'에 걸림)", JSON.stringify({ status: m.status, fills: a.fills() }));
  await a.tick(); await wait(300);
  ok(a.fills() === 1, "한 번만 넣음");
}
{ // 결과 쓰기가 세 번 다 실패 → 다음 확인에서 다시 적음 (MIS에는 다시 안 넣음)
  const g = fresh({ id: 5, status: "pending" }); let blocked = true;
  const a = agent({ backend: g, net: { failBefore: (b) => blocked && b.action === "merge" && b.key === "misPush" && !!b.if } }); await wait(4500);
  ok(mpOf(g).status === "running" && a.fills() === 1 && a.n(/merge misPush if/) === 3, "결과 쓰기 3번 실패: MIS엔 넣었고 시트는 아직 running");
  blocked = false; await a.tick(); await wait(300);
  const m = mpOf(g);
  ok(m.status === "done" && m.saved === 2 && a.fills() === 1, "시트가 돌아오면 다음 확인에서 결과를 다시 적음 · 다시 넣지는 않음 (예전: 12분 뒤 '못 끝냄')", JSON.stringify({ status: m.status, fills: a.fills() }));
}
{ // 결과를 들고 있는 사이 새 전송이 들어옴 → 옛 결과는 버리고 새 전송을 함
  const g = fresh({ id: 5, status: "pending" }); let blocked = true;
  const a = agent({ backend: g, net: { failBefore: (b) => blocked && b.action === "merge" && b.key === "misPush" && !!b.if } }); await wait(4500);
  g.post({ action: "set", key: "misPush", value: { date: D, id: 6, at: Date.now(), status: "pending", n: 1 } }); blocked = false;
  await a.tick(); await wait(800);
  const m = mpOf(g);
  ok(m.id === 6 && m.status === "done" && a.fills() === 2, "새 전송(6)을 넣고 결과를 적음 · 옛 결과(5)를 새 전송 위에 얹지 않음", JSON.stringify({ id: m.id, status: m.status }));
}
{ // 북마크 탭: 켤 때는 옛 서버 → 몇 분 뒤 새 서버
  const g = fresh(), old = oldFace(g); let cur = old;
  const a = agent({ backend: () => cur, src: "https://x/mis-agent.js" }); await wait(300);
  cur = g; g.post({ action: "set", key: "misPush", value: { date: D, id: 7, at: Date.now(), status: "pending", n: 1 } });
  a.calls.length = 0; await a.tick(); await wait(800);
  ok(a.n(/POST claim/) === 1 && a.n(/POST set misPush/) === 0 && mpOf(g).status === "done", "서버가 새 판으로 바뀐 뒤에는 새 길(claim)로 맡음 — 예전 길(통째로 적기)에 굳지 않음", a.calls.join(" · "));
}
{ // 옛 서버에서는 예전 길 그대로
  const g = fresh({ id: 8, status: "pending" }), a = agent({ backend: oldFace(g) }); await wait(3500);
  const m = mpOf(g);
  ok(m.status === "done" && a.fills() === 1 && a.n(/POST set misPush/) === 1, "옛 서버(claim 모름): 예전 길로 맡아 넣고 done", a.calls.filter((c) => /POST/.test(c)).join(" · "));
}
{ // 다른 탭(aa)이 넣는 중인 전송에 폰이 취소를 적음 → 뒤늦게 온 탭은 아무 글도 안 적음
  const g = fresh({ id: 9, status: "pending" });
  g.post({ action: "claim", key: "misPush", id: 9, by: "aa" }); g.post({ action: "merge", key: "misPush", patch: { status: "cancel", cancelAt: Date.now() } });
  const a = agent({ backend: g }); await wait(800);
  const m = mpOf(g);
  ok(m.status === "cancel" && m.by === "aa" && !m.doneAt && a.fills() === 0 && a.n(/merge misPush/) === 0, "남이 넣는 중인 전송의 취소에 'MIS에 아무것도 안 넣었어요'를 적지 않음 (넣던 탭이 결과를 적음)", a.calls.join(" · "));
}
console.log(fail ? `실패 ${fail}개 / ${pass + fail}` : `모두 통과 (${pass}개)`);
process.exit(fail ? 1 : 0);
