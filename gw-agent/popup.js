// 확장 창: 지금 상태 · 멈춘 까닭과 할 일 · 오늘 한 일 · 설정 (2.0.0)
//  건강·한 일은 서버(?api=1&gw=1)가 센 것을 그대로 보여 줌 → 폰 앱 카드와 같은 말. 옛 서버면 상태만
const $ = (id) => document.getElementById(id), hm = (t) => new Date(t).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
const ago = (ms) => (ms < 90e3 ? "방금" : ms < 60 * 60e3 ? `${Math.round(ms / 60e3)}분 전` : `${Math.round(ms / 3600e3)}시간 전`);
const show = (el, on) => { el.hidden = !on; };
const ask = async (q, ms) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { return await (await fetch(`${API}?api=1&${q}&t=${Date.now()}`, { signal: c.signal })).json(); } finally { clearTimeout(t); } };
const KEYS = ["id", "on", "logs", "auto", "autoSt", "per", "perSt", "hrId", "hron", "hrSt", "snapSt", "closeSt", "warmSt", "job", "man", "tries", "pwBad", "pair", "upd", "planCfg"];
const ver = chrome.runtime.getManifest().version;

// 이 PC에서만 아는 것 → 할 일 [{ t: 무슨 일, d: 할 일 }] (급한 것부터)
function localTodo(c, has, now) {
  const out = [], lim = GWC.extLimits({}, (c.planCfg || {}).limits).v, bad = c.pwBad && now - c.pwBad.at < 24 * 3600e3 ? c.pwBad : null, lg = GWC.extLogin(c.tries, "order", now, false, lim);
  if (!c.id || !has.gw) out.push({ t: "GW 아이디·비밀번호가 없어요", d: "아래 [설정]에 넣고 [저장]을 눌러 주세요", set: 1 });
  else if (!c.on) out.push({ t: "자동입력이 꺼져 있어요", d: "아래 [설정]에서 [자동입력 켜기]를 켜고 [저장]을 눌러 주세요", set: 1 });
  if (bad) out.push({ t: bad.code === "gwstop" ? "GW 계정이 잠긴 것 같아요" : "GW 비밀번호가 맞지 않아요", d: bad.code === "gwstop" ? "본사에 GW 계정 잠김을 풀어 달라고 한 뒤, 아래 [설정]에 새로 저장해 주세요" : "GW에 직접 로그인되는지 보고, 아래 [설정]에 새로 저장해 주세요", set: 1 });
  else if (!lg.ok) out.push({ t: `GW 로그인이 ${lg.n}번 안 돼서 ${lg.left}분 쉬는 중이에요`, d: "계정이 잠기지 않게 쉬어요. [MIS 직접 열어 보기]로 GW에 직접 로그인되는지 봐 주세요" });
  if (c.upd && c.upd.why && c.upd.n >= 2) out.push({ t: `새 판(${c.upd.v})이 폴더에 있는데 아직 옛 판이에요`, d: "주소창에 chrome://extensions 를 열고 GW Agent의 [새로고침]을 눌러 주세요" });
  return out;
}
// 상태 한 묶음: 지금 하는 일 → 발주 전송 → 자료
function stateText(c, d, now) {
  const a = d.misAgent || {}, p = d.misPush || {}, L = [], fresh = a.at && now - a.at < (a.mode === "ondemand" ? 20 * 60e3 : 180e3), today = GWC.kst(now).day;
  if (c.job) L.push(`${c.job.kind === "sales" ? "자료를 읽는 중" : c.job.warm ? "발주 입력을 기다리며 MIS를 열어 둠" : "발주를 넣는 중"} · ${c.job.step || ""}`);
  else L.push(!c.on ? "자동입력 꺼짐" : fresh ? `대기 중 · ${hm(a.at)} 확인 · 전송이 오면 창이 열려요` : `신호가 오래됐어요${a.at ? ` · 마지막 ${hm(a.at)}` : ""}`);
  if (c.man) L.push("직접 여는 MIS 창이 열려 있어요 (감시는 계속해요)");
  if (p.date) { const s = GWC.pushSay ? GWC.pushSay(p, { now }) : null; L.push(`${p.date === today ? "오늘" : p.date.slice(5).replace("-", "/")} 발주 전송: ${s && s.head ? s.head : p.status === "done" ? "저장 완료" : p.status === "error" ? "확인 필요" : p.status}`); }
  return L.join("\n");
}
const line = (name, x, off, none) => `${name}: ${off ? "꺼짐" : (x && (x.msg || x.why)) || none}${!off && x && x.okAt ? ` · 마지막 ${hm(x.okAt)}` : ""}${!off && x && x.next > Date.now() ? ` · 다음 ${hm(x.next)}` : ""}`;
const moreText = (c) => [line("빠진 자료", c.autoSt, c.auto === false || !c.on, "곧 첫 확인"), line("시간마다 받기", c.perSt, c.per === false || c.auto === false || !c.on, "곧 첫 확인"), line("마감 수집", c.closeSt, !c.on, "밤 21:10에 한 번"), line("하루 정리", c.snapSt, c.auto === false || !c.on, "저녁 21:20에 한 번"), line("플젝 HR", c.hrSt, c.hron === false, "곧 첫 확인"), ...(c.upd && c.upd.why ? [`새 판 ${c.upd.v}: ${c.upd.why}`] : [])].join("\n");
function drawTodo(list) { const el = $("todo"); el.textContent = ""; list.slice(0, 3).forEach((x) => { const b = document.createElement("b"); b.textContent = x.t; el.append(b, document.createTextNode(x.d + "\n")); }); show(el, list.length); }
function drawDay(list) { const ul = $("day"); ul.textContent = ""; list.slice(-8).reverse().forEach((x) => { const li = document.createElement("li"), t = document.createElement("time"); li.className = x.s; t.textContent = x.t; li.append(t, document.createTextNode(x.text)); ul.append(li); }); show($("dayBox"), list.length); }
function drawPair(p, mode) { // 보내기 잠금: 폰 앱에서 이 번호를 보고 승인
  const el = $("pairBox"), on = /^(log|on)$/.test(mode || ""); show(el, on && p && (p.st === "wait" || (p.st !== "on" && mode === "on"))); el.textContent = ""; if (el.hidden) return;
  if (!p.code || p.st !== "wait") { el.textContent = "이 PC를 등록하는 중이에요. 잠깐 뒤에 번호가 나와요"; return; }
  const b = document.createElement("b"); b.textContent = p.code; el.append("이 PC의 등록 번호예요. 발주앱 설정에서 같은 번호를 승인해 주세요", b);
}

let edited = false;
async function load() {
  const c = await chrome.storage.local.get(KEYS), now = Date.now(), has = { gw: await vaultHas("gw"), hr: await vaultHas("hr") };
  $("ver").textContent = ver;
  if (!edited) { $("id").value = c.id || ""; $("on").checked = !!c.on; $("auto").checked = c.auto !== false; $("per").checked = c.per !== false; $("hrid").value = c.hrId || ""; $("hron").checked = c.hron !== false; }
  for (const [el, k] of [["pw", "gw"], ["hrpw", "hr"]]) $(el).placeholder = has[k] ? "저장됨 (바꿀 때만 입력)" : "비밀번호";
  $("more").textContent = moreText(c); $("log").textContent = (c.logs || []).slice(0, 30).join("\n");
  const mine = localTodo(c, has, now); drawTodo(mine); if (mine.some((x) => x.set) && !load.once) $("setBox").open = true; load.once = 1;
  let v = null;
  try { v = await ask("status=1", 12e3); } catch (e) { /* 아래에서 알림 */ }
  const a = GWC.extAns(v);
  if (!a.ok) { $("st").textContent = `${c.job ? stateText(c, {}, now) + "\n" : ""}시트에 연결이 안 돼요 (${v ? a.say : "매장 인터넷을 확인해 주세요"}). 잠깐 뒤 스스로 다시 해요`; $("st").className = "box warn"; return; }
  $("st").textContent = stateText(c, a.d, now); $("st").className = "box"; drawPair(c.pair, a.lock);
  if (/^(log|on)$/.test(a.lock) && !(c.pair && c.pair.code)) chrome.runtime.sendMessage({ q: "pairNow" }).then((p) => drawPair(p, a.lock), () => {});
  const dg = a.d.gwDiag || {}; if (dg.diagMsg && !mine.length) drawTodo([{ t: "막힌 까닭", d: dg.diagMsg }]);
  if (!(a.build >= "2026-12-31e")) return; // 건강·한 일을 아는 새 서버만
  let g = null; try { g = await ask("gw=1", 15e3); } catch (e) { return; }
  if (!g || !g.health) return;
  const h = g.health; $("hs").textContent = `건강 ${h.score}점`; $("hs").className = h.s; show($("hs"), true);
  const rows = (h.rows || []).filter((r) => (r.s === "bad" || r.s === "warn") && r.do).sort((x, y) => (x.s === "bad" ? 0 : 1) - (y.s === "bad" ? 0 : 1)).map((r) => ({ t: `${r.t}: ${r.why || r.v}`, d: r.do }));
  drawTodo([...mine, ...rows]); drawDay((g.diary && g.diary.today) || []);
}
document.querySelectorAll("#setBox input").forEach((i) => i.addEventListener("input", () => { edited = true; }));
$("save").addEventListener("click", async () => {
  const v = { id: $("id").value.trim(), on: $("on").checked, auto: $("auto").checked, per: $("per").checked, hrId: $("hrid").value.trim(), hron: $("hron").checked, tries: [], hrTries: [] }, old = await chrome.storage.local.get(["autoSt", "id", "hrId"]);
  if (v.auto) v.autoSt = { ...(old.autoSt || {}), next: Date.now() + 20e3 }; // 켜면 20초 뒤 첫 확인
  await chrome.storage.local.set(v); await chrome.storage.local.remove(["appKey", "pwBad"]); // 새로 저장하면 로그인 횟수·'틀림' 표시를 지움
  for (const [el, k] of [["pw", "gw"], ["hrpw", "hr"]]) if ($(el).value) { try { await vaultPut(k, $(el).value); } catch (e) { await chrome.storage.local.set({ [VAULT_PLAIN[k]]: $(el).value }); } $(el).value = ""; } // 못 잠그면 예전처럼 저장 (못 쓰는 것보다 나음)
  edited = false; await chrome.runtime.sendMessage({ q: "ensure" }).catch(() => {});
  $("st").textContent = v.on ? "저장했어요. 폰에서 전송하면 이 PC가 넣어요" : "저장했어요. 자동입력은 꺼져 있어요"; if (v.on && v.id && (await vaultHas("gw"))) $("setBox").open = false;
  setTimeout(load, 1500);
});
$("hrnow").addEventListener("click", async () => { const r = await chrome.runtime.sendMessage({ q: "hrNow" }).catch(() => null); $("st").textContent = r && r.busy ? "발주나 자료 읽기가 도는 중이라 잠깐 뒤에 해요" : "플젝 HR을 지금 읽어요 (창 뒤에서 조용히)"; setTimeout(load, 2500); });
$("open").addEventListener("click", () => chrome.runtime.sendMessage({ q: "show" }));
// HR 근무표 입력 사이드패널 열기 (붙여넣기 → 미리보기 → 반영 후 저장)
$("hrpanel").addEventListener("click", async () => { try { const w = await chrome.windows.getCurrent(); await chrome.sidePanel.open({ windowId: w.id }); window.close(); } catch (e) { $("st").textContent = "옆 창을 못 열었어요: " + (e && e.message); } });
load();
