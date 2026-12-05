const $ = (id) => document.getElementById(id);
const hm = (t) => new Date(t).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
async function load() {
  const c = await chrome.storage.local.get(["id", "pw", "on", "logs", "auto", "autoSt", "per", "perSt", "hrId", "hrPw", "hron", "hrSt", "snapSt", "closeSt", "warmSt", "gwDiagCache"]);
  $("id").value = c.id || ""; $("on").checked = !!c.on; $("auto").checked = c.auto !== false; $("per").checked = c.per !== false;
  $("hrid").value = c.hrId || ""; $("hron").checked = c.hron !== false; $("hrpw").placeholder = c.hrPw ? "저장됨 (바꿀 때만 입력)" : "비밀번호";
  const as = c.autoSt || {}, autoLine = c.auto === false ? "\n상시 수집 꺼짐" : !c.on ? "" : `\n상시 수집: ${as.msg || "곧 첫 확인"}${as.at ? ` · ${hm(as.at)} 확인` : ""}${as.next && as.next > Date.now() ? ` · 다음 ${hm(as.next)}` : ""}`; $("pw").placeholder = c.pw ? "저장됨 (바꿀 때만 입력)" : "비밀번호";
  const hs = c.hrSt || {}, hrLine = c.hron === false ? "\n플젝 HR 덤프 꺼짐" : `\n플젝 HR: ${hs.msg || "곧 첫 확인"}${hs.okAt ? ` · 마지막 ${hm(hs.okAt)}` : ""}`;
  const ps = c.perSt || {}, perLine = c.per === false ? "\n당일 되풀이 꺼짐" : !c.on ? "" : `\n당일 되풀이: ${ps.msg || "곧 첫 확인"}${ps.okAt ? ` · 마지막 ${hm(ps.okAt)}` : ""}`;
  const ss = c.snapSt || {}, snapLine = !c.on || c.auto === false ? "" : `\n마감 스냅샷: ${ss.msg || "저녁 21:20에 한 번"}${ss.okAt ? ` · 마지막 ${hm(ss.okAt)}` : ""}`; // 1.17.0: 그날 마지막 값 덤프 상태
  const ws = c.warmSt || {}, warmLine = !c.on || !ws.at ? "" : `\n미리 준비 창: ${ws.msg || ""} · ${hm(ws.at)}`; // 1.19.0: 폰에서 발주를 넣기 시작하면 MIS를 미리 엶
  const cs = c.closeSt || {}, closeLine = !c.on ? "" : `\n마감 수집: ${cs.okAt && Date.now() - cs.okAt < 20 * 3600e3 ? cs.msg || "받아 둠" : cs.msg || cs.why || "밤 21:10에 한 번"}${cs.okAt ? ` · 마지막 ${hm(cs.okAt)}` : ""}`; // 1.18.0: 문 닫은 뒤 그날 실적
  const dg = c.gwDiagCache || {}; let diagLine = dg.diagMsg && Date.now() - (dg.at || 0) < 3 * 3600e3 ? `\n진단: ${dg.diagMsg}` : dg.diagMsg ? `\n진단(지난 ${hm(dg.at)}): ${dg.diagMsg}` : ""; // 1.17.0 시즌2 13번: 스스로 진단한 원인·복구 한 줄
  $("log").textContent = (c.logs || []).slice(0, 12).join("\n");
  try {
    const v = await (await fetch(API + "?api=1&status=1&t=" + Date.now())).json(), d = (v && (v.status || v.data)) || {};
    const a = d.misAgent || {}, p = d.misPush || {}, gd = d.gwDiag || {};
    if (gd.diagMsg || gd.at) await chrome.storage.local.set({ gwDiagCache: { at: gd.at || 0, diagMsg: gd.diagMsg || "", fixedBy: gd.fixedBy || "", code: gd.code || "" } }); // 스스로 진단(시즌2 13번)
    if (gd.diagMsg) diagLine = `\n진단: ${gd.diagMsg}`;
    const fresh = a.at && Date.now() - a.at < (a.mode === "ondemand" ? 20 * 60e3 : 180000);
    $("st").textContent = (!fresh ? `대기 꺼짐${a.at ? ` · 마지막 ${hm(a.at)}` : ""} (자동입력 켜기 확인)` : a.mode === "ondemand" ? `✓ 대기 중 · ${hm(a.at)} 확인 · 폰 전송 때만 창이 열려요` : `✓ MIS 입력 창 열림 · ${hm(a.at)} 확인${a.grid ? "" : " · 주문등록 화면 아님"}`) +
      (p.date ? `\n마지막 전송 ${p.date.slice(5)} ${p.status === "done" ? "저장 완료" : p.status === "error" ? "확인 필요" : p.status}` : "") + autoLine + perLine + snapLine + closeLine + warmLine + diagLine + hrLine;
  } catch (e) { $("st").textContent = "시트에 연결 못 함 (인터넷 확인)" + autoLine + perLine + snapLine + closeLine + warmLine + diagLine + hrLine; }
}
$("save").addEventListener("click", async () => {
  const v = { id: $("id").value.trim(), on: $("on").checked, auto: $("auto").checked, per: $("per").checked, hrId: $("hrid").value.trim(), hron: $("hron").checked, tries: [] };
  if (v.auto) { const { autoSt = {} } = await chrome.storage.local.get("autoSt"); v.autoSt = { ...autoSt, next: Date.now() + 20e3 }; } // 켜면 20초 뒤 첫 확인
  if ($("pw").value) v.pw = $("pw").value;
  if ($("hrpw").value) v.hrPw = $("hrpw").value;
  // 가게 키는 안 씀 (10/31 KM) → 예전에 저장된 것도 지움 · HR 로그인 실패 횟수는 새 계정으로 다시 셈
  await chrome.storage.local.set(v); await chrome.storage.local.remove(["appKey", "hrTries"]); $("pw").value = ""; $("hrpw").value = "";
  await chrome.runtime.sendMessage({ q: "ensure" });
  $("st").textContent = v.on ? "저장했어요 · MIS 자동 탭을 열어요" : "저장했어요 · 자동입력 꺼짐";
  setTimeout(load, 1500);
});
$("hrnow").addEventListener("click", async () => { const r = await chrome.runtime.sendMessage({ q: "hrNow" }).catch(() => null); $("st").textContent = r && r.busy ? "발주·매출 자동 창이 도는 중이라 잠깐 뒤에 해요" : "플젝 HR을 지금 읽어요 (창 뒤에서 조용히)"; setTimeout(load, 2500); });
$("open").addEventListener("click", async () => { await chrome.storage.local.set({ on: true }); $("on").checked = true; await chrome.runtime.sendMessage({ q: "show" }); });
load();
// 1.15.0: HR 근무표 입력 사이드패널 열기 (붙여넣기 → 미리보기 → 반영 후 저장)
{ const b = document.getElementById("hrpanel"); if (b) b.onclick = async () => { try { const w = await chrome.windows.getCurrent(); await chrome.sidePanel.open({ windowId: w.id }); window.close(); } catch (e) { b.textContent = "사이드패널을 못 엶: " + (e && e.message); } }; }
