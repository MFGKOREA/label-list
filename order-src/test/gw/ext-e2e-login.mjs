// GW 로그인: 발주 몫 따로 · 화면이 하는 말로 까닭 가리기 · 비밀번호 잠가 두기 (GA-32 ①⑦ · UP-26)
//  한도는 그대로 30분에 2번 (계정 잠김 방지). 로그인 화면의 말은 지어낸 것 — 진짜 GW 글은 본 적이 없음
import { world, sleep, until, tally, want } from "./ext-world.mjs";
const { ok, end } = tally("GW 로그인·비밀번호");
const W = await world(); console.log("# 확장 " + W.ver);
const brief = (x) => ({ status: x && x.status, code: x && x.code, text: String((x && x.text) || "").slice(0, 200) });
const clean = async (g = {}) => { await W.clean(); W.S.gw = { pw: "pw123", keep: false, say: "", page: "", tries: 0, ...g }; };

if (want("A")) { // 수집이 로그인에 실패한 뒤에도 발주는 로그인할 수 있음
  await clean({ pw: "새비번" }); for (let i = 0; i < 2; i++) { const s = await W.ask({}); await W.fin("salesPush", s, 90000); await W.calm(); } const used = W.S.gw.tries; ok(used === 1, `A 수집은 로그인을 1번만 써 봄 (${used}번)`);
  W.S.gw.pw = "pw123"; const id = await W.press(), r = await W.fin("misPush", id, 90000); ok(r && r.status === "done", "A 수집이 실패한 바로 뒤에도 발주는 로그인해서 넣음", brief(W.p())); await W.calm();
}
if (want("B")) { // 계속 틀림 → 30분에 모두 2번까지
  await clean({ pw: "새비번" }); const s = await W.ask({}); await W.fin("salesPush", s, 90000); await W.calm(); for (let i = 0; i < 2; i++) { const id = await W.press(); await W.fin("misPush", id, 90000); await W.calm(); }
  ok(W.S.gw.tries === 2, `B 모두 합쳐 2번에서 멈춤 (${W.S.gw.tries}번 · 계정 잠김 방지는 그대로)`); ok(W.p().status === "error" && /MIS에 직접 넣어 주세요/.test(W.p().text || "") && /분 쉬고 다시/.test(W.p().text || ""), "B 발주 글에 까닭과 할 일", brief(W.p()));
}
const SAYS = [["비밀번호가 일치하지 않습니다.", "gwbad", "맞지 않음"], ["alert:아이디 또는 비밀번호를 확인하세요.", "gwbad", "맞지 않음"], ["비밀번호 5회 이상 오류로 계정이 잠겼습니다. 관리자에게 문의하세요.", "gwstop", "잠김"], ["비밀번호를 변경한 지 90일이 경과했습니다. 변경 후 이용해 주세요.", "gwchg", "바꾸라고"]];
if (want("C")) for (const [say, code, re] of SAYS) { // 화면이 까닭을 말하면 더 두드리지 않고 그 까닭으로
  await clean({ pw: "새비번", say }); const s = await W.ask({}), r = await W.fin("salesPush", s, 90000); ok(r && r.status === "error" && r.code === code && r.text.includes(re), `C '${say.slice(0, 26)}…' → ${code}`, brief(W.sp())); const n = W.S.gw.tries; await W.calm();
  const s2 = await W.ask({}); await W.fin("salesPush", s2, 90000); ok(W.S.gw.tries === n, `C ${code}: 다음 수집은 더 두드리지 않음 (${n}번 그대로)`); await W.calm();
}
if (want("D")) { // 중복 로그인 안내 → 한 번 더 하면 됨
  await clean({ pw: "pw123", keep: true }); let first = true; W.S.gw.page = ""; W.S.gw.main = `<!doctype html><meta charset="utf-8"><body><div>HOME</div><iframe src="/menu.aspx" style="width:200px;height:300px"></iframe><script>if(!confirm("이미 다른 PC에서 로그인되어 있습니다. 접속을 끊고 로그인하시겠습니까?"))location.href="/";</script></body>`;
  const id = await W.press(), r = await W.fin("misPush", id, 90000); ok(r && r.status === "done", "D '다른 곳에서 로그인 중' 확인창에는 '예' 하고 들어감", brief(W.p())); await W.calm();
}
if (want("E")) { // 점검 화면
  const down = `<!doctype html><meta charset="utf-8"><body><h1>시스템 점검 안내</h1><p>더 나은 서비스를 위해 점검 중입니다. 23시까지</p></body>`; await clean({ keep: true, page: down, main: down }); const t0 = Date.now(), s = await W.ask({}), r = await W.fin("salesPush", s, 120000); ok(r && r.code === "gwfix" && /점검/.test(r.text), `E 점검 화면 → gwfix (${Math.round((Date.now() - t0) / 1000)}초)`, brief(W.sp())); ok(W.S.gw.tries === 0, "E 로그인은 안 해 봄"); await W.calm();
}
if (want("F")) { // 처음부터 화면에 있던 '비밀번호 변경' 글씨 때문에 멈추지 않음
  await clean({ keep: false }); const id = await W.press(), r = await W.fin("misPush", id, 90000); ok(r && r.status === "done", "F 로그인 화면에 늘 있는 '비밀번호 변경' 글씨는 까닭으로 안 봄", brief(W.p())); await W.calm();
}
if (want("G")) { // 비밀번호 잠가 두기
  await clean({ keep: false }); await W.del("vault"); await W.set({ pw: "pw123" }); await W.kill(); await sleep(500); const id = await W.press(), r = await W.fin("misPush", id, 90000), s = (await W.sw(() => chrome.storage.local.get(null))) || {}; ok(r && r.status === "done", "G 예전 판이 글자로 둔 비밀번호로도 로그인됨", brief(W.p()));
  ok(s.pw === undefined && s.vault && s.vault.gw, "G 한 번 쓰면 글자는 지우고 잠가 둠", Object.keys(s)); ok(!JSON.stringify(s).includes("pw123"), "G 저장소 어디에도 비밀번호 글자가 없음"); await W.calm();
  await W.kill(); await sleep(500); W.S.gw.tries = 0; const id2 = await W.press(), r2 = await W.fin("misPush", id2, 90000); ok(r2 && r2.status === "done" && W.S.gw.tries === 1, "G 배경이 죽었다 살아나도 잠근 비밀번호로 로그인", [W.S.gw.tries, brief(W.p()), await W.logs(16)]); await W.calm();
}
if (want("H")) { // 잠그지 못하는 크롬이면 예전 값을 그대로 씀 (못 쓰는 것보다 나음)
  await clean({ keep: false }); await W.del("vault"); await W.sw(async () => { indexedDB.deleteDatabase("gw-vault"); indexedDB.open = () => { throw new Error("막힘"); }; IDBFactory.prototype.open = () => { throw new Error("막힘"); }; }); await W.set({ pw: "pw123" }); const id = await W.press(), r = await W.fin("misPush", id, 90000), s = await W.get(["pw"]); ok(r && r.status === "done" && s.pw === "pw123", "H 잠그기에 실패하면 예전 값을 지우지 않고 그대로 씀", { ...brief(W.p()), pw: !!s.pw }); await W.calm();
}
await W.close(); process.exit(end());
