// 기기 등록 · 보내기 잠금 화면 시험 (12/31 GW 에이전트 2.0): 이 폰 등록 · 매장 PC 승인 · 목록·지우기 · 단계 · 막혔을 때 등록 창 · 표가 새지 않는지. 자료는 모두 지어낸 것
//   node order-src/test/app-gw-lock.mjs
import { world, ok, eq, done, until, sleep, at, sha, inp, C, D0, PIN } from "./gw/_app-world.mjs";
const T = (w, sel) => w.pg.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, " ").trim() : null; }, sel), body = (w) => T(w, "#devBody");
const dlg = (w) => w.pg.evaluate(() => { const e = document.querySelector("#devDlg"); return e && e.open ? { t: e.textContent.replace(/\s+/g, " ").trim(), err: (e.querySelector("#dvErr") || {}).textContent, name: (e.querySelector("#dvName") || {}).value } : null; });
const reg = async (w, pin) => { await until(() => dlg(w), 3000); await w.pg.fill("#dvPin", pin); await w.click("#dvOk"); await sleep(400); };
const pcAsk = (w, code) => { const h = sha("pc-key-" + code); if (w.native) w.gas.post({ action: "pair", role: "pc", h, code, name: "카운터 PC" }); else w.S.wait.push({ h, code, role: "pc", name: "카운터 PC", at: Date.now() }); return h.slice(0, 8); };
const mode = (w) => (w.native ? w.gas.props.GW_LOCK : w.S.lock), devs = (w) => (w.native ? JSON.parse(w.gas.props.GW_DEV || "[]") : w.S.devs);
const go = (w, v) => w.pg.evaluate((x) => window.__go(x), v).then(() => sleep(500));

{ // ---------- 1. 설정 › 기기 등록: 등록 → 승인 → 단계 → 지우기 ----------
  const w = await world({}); await go(w, "set"); ok("설정에 줄이 있음", (await T(w, "#stDev")) === "이 폰은 등록 전 · 잠금 지켜보기", await T(w, "#stDev"));
  const h = await w.pg.evaluate(() => { const e = document.querySelector('#v-set .st-row[data-go="dev"]'); return e ? Math.round(e.getBoundingClientRect().height) : 0; }); ok("줄 높이 56px 이상", h >= 56, h); await w.click('#v-set .st-row[data-go="dev"]'); await sleep(500);
  ok("등록 전: 한 줄 설명과 [등록]만", /아직 등록 전/.test(await body(w)) && !/등록한 기기/.test(await body(w)), await body(w)); await w.press("등록", "#devBody"); await until(() => dlg(w), 2000); ok("등록 창: 왜 하는지 · 폰 이름", /등록한 폰만 발주를 보낼 수 있어요/.test((await dlg(w)).t) && (await dlg(w)).name.length > 0, await dlg(w));
  await reg(w, "0000"); ok("틀리면 그 자리에서 말하고 창은 그대로", (await dlg(w)) && /비밀번호가 달라요/.test((await dlg(w)).err), await dlg(w)); await reg(w, PIN); eq("맞으면 창이 닫힘", await dlg(w), null); const tk = await w.pg.evaluate(() => localStorage.getItem("gw-tk")); ok("표는 이 기기에만", tk && tk.length >= 16 && !JSON.stringify(w.gas.get({ api: "1" })).includes(tk), tk && tk.length); eq("서버에는 지문만", [devs(w).length, devs(w)[0].h === sha(tk)], [1, true]);
  let t = (await until(async () => { const x = await body(w); return /이 폰/.test(x) && /등록한 기기/.test(x) && /보내기 잠금/.test(x) ? x : null; }, 5000)) || (await body(w)); ok("등록 뒤: 기기 목록 · 이 폰 표시 · 단계 셋 · 막았을 것 수", /등록됨/.test(t) && /1대/.test(t) && /끔지켜보기켬/.test(t.replace(/\s/g, "")) && /등록 안 된 기기가 쓴 것/.test(t), t);
  /* 매장 PC가 없을 때 켜기 */ await w.press("켬", "#devBody"); await sleep(300); let a = await w.ask(); ok("켜기 전에 무엇이 바뀌는지 물음", /잠금을 켤까요/.test(a.title) && /폰 1대 · 매장 PC 0대/.test(a.lines.join()), a); await w.press("켜기", "#misGapDlg"); a = await until(async () => { const x = await w.ask(); return /매장 PC를 먼저/.test(x.title) ? x : null; }, 4000); ok("매장 PC가 등록 전이면 못 켬 · 까닭과 방법", a && /막혀요/.test(a.lines.join()) && mode(w) === "log", [a, mode(w)]); await w.press("알겠어요", "#misGapDlg");
  /* 매장 PC 승인 */ const id = pcAsk(w, "7315"); await w.tick(6e3); t = await until(async () => { const x = await body(w); return /7315/.test(x) ? x : null; }, 9000); ok("기다리는 매장 PC와 번호가 저절로 뜸", !!t && /카운터 PC/.test(t) && /번호와 같을 때만/.test(t), t); await go(w, "set"); ok("설정 줄에도 '승인 1'", !!(await until(async () => (await T(w, "#stDevB")) === "승인 1", 3000)), await T(w, "#stDevB")); await go(w, "dev"); await w.press("승인", "#devBody"); await until(() => devs(w).length === 2, 4000); eq("승인하면 등록됨", devs(w).map((x) => x.who).sort(), ["pc", "phone"]);
  await until(async () => /2대/.test(await body(w)), 4000); await w.press("켬", "#devBody"); await sleep(300); await w.press("켜기", "#misGapDlg"); ok("이제 켜짐", !!(await until(() => mode(w) === "on", 4000)) && !!(await until(async () => w.pg.evaluate(() => document.querySelector('#devBody [data-id="on"]').getAttribute("aria-pressed") === "true"), 4000)), mode(w));
  /* 켠 뒤에도 이 폰은 그대로 씀 */ await go(w, "order"); await w.go(); const p = await w.yes(); ok("등록한 폰은 켠 뒤에도 보냄", !!p, w.posts.slice(-3)); ok("모든 쓰기에 표가 실림", w.posts.filter((x) => x.action !== "pair" || x.list || x.okay || x.mode).slice(-6).every((x) => x.tk === tk));
  /* 매장 PC 지우기 */ await go(w, "dev"); await until(async () => /2대/.test(await body(w)), 5000); await w.pg.evaluate((i) => document.querySelector(`#devBody [data-dv="drop"][data-id="${i}"]`).click(), id); await sleep(300); ok("지우기 전에 물음", /이 기기를 지울까요/.test((await w.ask()).title), await w.ask()); await w.press("지우기", "#misGapDlg"); ok("지워짐", !!(await until(() => devs(w).length === 1, 4000)), devs(w).length); await w.close();
}
{ // ---------- 2. 잠금이 켜진 매장 + 등록 안 한 폰 ----------
  const w = await world({ lock: "on", pin: 0 }); await w.go(); ok("[GW 전송]을 누르면 등록 창", !!(await until(() => dlg(w), 4000))); await reg(w, PIN); ok("등록하면 이어서 목록 확인으로", !!(await until(async () => (await w.conf()).open, 5000)), await w.ask()); const p = await w.yes(); ok("보내짐", !!p); await w.close();
  /* 이미 비밀번호를 맞혀 둔 폰(표 없음)이 수량을 고침 → 저장이 막힘 → 등록 창 → 그 저장이 이어서 감 */
  const w2 = await world({ lock: "on" }); await w2.edit("시험감자", 6); ok("수량 저장이 막히면 등록 창이 뜸", !!(await until(() => dlg(w2), 7000)), w2.posts.slice(-2)); const before = JSON.stringify(w2.get("input." + D0)); await reg(w2, PIN); ok("등록하면 막혔던 수량이 이어서 저장됨", !!(await until(() => JSON.stringify(w2.get("input." + D0)) !== before && /"o":"6"/.test(JSON.stringify(w2.get("input." + D0))), 7000)), w2.get("input." + D0)); await w2.close();
  /* 나중에 */ const w3 = await world({ lock: "on" }); await w3.edit("시험감자", 6); await until(() => dlg(w3), 7000); await w3.click("#dvNo"); ok("[나중에]: 아직 못 보냈다고 말함", !!(await until(async () => /등록 전이라 시트에 못 보냈어요/.test(await w3.toast()), 5000)), await w3.toast()); await w3.edit("시험감자", 7); await sleep(3000); eq("저장할 때마다 다시 조르지 않음(5분)", await dlg(w3), null); ok("고친 수량은 이 폰에 남음", /7/.test(await w3.pg.evaluate(() => JSON.stringify(window.__orderCalc.db()["input." + window.__orderCalc.TODAY]))));
  await w3.click("#misGo"); ok("사람이 [GW 전송]을 누르면 바로 다시 물음", !!(await until(async () => (await dlg(w3)) || (await w3.conf()).open || (await w3.ask()).open, 4000))); await w3.close();
}
{ // ---------- 3. 등록이 지워진 폰 · 비밀번호를 여러 번 틀림 ----------
  const w = await world({ tk: "f".repeat(64), lock: "log" }); if (w.native) w.gas.props.GW_DEV = "[]"; else w.S.devs = []; await go(w, "dev"); const t = await until(async () => { const x = await body(w); return /등록이 지워졌어요/.test(x) ? x : null; }, 5000); ok("지워진 폰이라고 말하고 다시 등록하게", t && /아직 등록 전/.test(t), t || (await body(w))); eq("옛 표를 버림", await w.pg.evaluate(() => localStorage.getItem("gw-tk")), null);
  await w.press("등록", "#devBody"); for (let i = 0; i < 6; i++) await reg(w, "000" + i); ok("여러 번 틀리면 얼마나 쉬는지", /쉬어요/.test((await dlg(w)).err), await dlg(w)); await w.close();
}
{ // ---------- 4. 옛 서버: 이 화면은 없음 ----------
  const w = await world({ srv: "old" }); await go(w, "set"); eq("설정에 줄이 없음", await w.pg.evaluate(() => !!document.querySelector('#v-set .st-row[data-go="dev"]')), false); await w.pg.evaluate(() => 0); await go(w, "order"); await w.go(); ok("예전 비밀번호 그대로 보냄", !!(await w.yes())); ok("서버가 모르는 요청을 안 보냄", w.posts.every((x) => !/^(pair|gw)$/.test(x.action)), w.posts.map((x) => x.action)); await w.close();
}
{ // ---------- 5. 새 서버 + 버튼 비밀번호를 처음 넣는 폰: 맞히면 등록까지 한 번에 ----------
  const w = await world({ pin: 0, say: { prompt: PIN } }); await w.go(); await until(async () => (await w.conf()).open, 4000); ok("비밀번호를 한 번만 물음", w.dialogs.filter((d) => d.type === "prompt").length === 1, w.dialogs); ok("그대로 이 폰 등록까지", !!(await until(() => w.pg.evaluate(() => !!localStorage.getItem("gw-tk")), 4000)) && devs(w).length === 1); await w.close();
}
{ // ---------- 6. 매장 PC가 등록 전이라 못 넣은 전송: 결과 창에서 바로 등록 화면으로 ----------
  const w = await world({ now: "13:00" }); w.put("misPush", { date: D0, id: Date.now() - 6e4, at: Date.now() - 6e4, status: "error", doneAt: Date.now() - 2e3, code: "pair", saved: null, total: null, text: "매장 PC가 아직 등록되지 않아 못 넣었어요 · MIS에 아무것도 안 넣었어요" }); await w.open(); await w.click("#misBar .mis-s");
  const s = await w.sheet(); ok("창에 [기기 등록 보기]", s.open && s.btn.includes("기기 등록 보기"), s); await w.press("기기 등록 보기", "#gwDlg"); ok("누르면 기기 등록 화면", !!(await until(() => w.pg.evaluate(() => !document.querySelector("#v-dev").hidden && !document.querySelector("#gwDlg").open), 3000))); await w.close();
}
await done("기기 등록 · 보내기 잠금 화면");
