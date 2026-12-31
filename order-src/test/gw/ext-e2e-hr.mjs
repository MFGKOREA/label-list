// 플젝 HR 읽기: 건수만 시트에 (이름·사번·사유는 어디에도 안 남음) · 못 읽은 것을 0건으로 적지 않음 · 창이 없으면 까닭을 적음 (HR-02·05·09)
//  가짜 HR 화면은 확인된 표 모양(칸 차례)대로. 이름·사번은 지어낸 것
import { world, sleep, until, tally, want, T } from "./ext-world.mjs";
const { ok, end } = tally("플젝 HR 읽기");
const NAMES = ["가나다", "라마바", "사아자"], NOS = ["90000001", "90000002", "90000003"], WHY = "병원 진료";
const att = (o = {}) => NAMES.map((n, i) => { const c = Array(18).fill(""); c[3] = "수원컨벤션센터"; c[4] = "시험_" + (i === 2 ? "FOH" : "BOH"); c[5] = NOS[i]; c[6] = n; c[9] = o.shift ? "출근" : i === 1 && o.none ? "" : "09:0" + i; c[10] = o.shift ? "09:00" : "정상"; c[13] = ""; c[14] = ""; return c; });
const req = () => NAMES.map((n, i) => { const c = Array(24).fill("x"); c[1] = i === 1 ? "승인" : "신청"; c[2] = "수원컨벤션센터"; c[3] = "시험_BOH"; c[4] = NOS[i]; c[5] = n; c[7] = T; c[19] = WHY; return c; });
const grid = (id, rows) => `<div id="${id}"><table class="k-selectable"><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
let M = {}; const page = () => `<!doctype html><meta charset="utf-8"><title>HR</title><body><ul><li menu-desc="근태관리"><span class="menu-step1">근태관리</span><ul><li><a href="#" menu-app-id="HRT/W_HRT6300"><span>출퇴근상세조회</span></a></li><li><a href="#" menu-app-id="HRT/W_HRT2330"><span>스케줄 변경 승인</span></a></li></ul></li></ul><div id="app"></div>
<template id="a"><input id="hrt6300_yyyymmdd_input" value="${T}">${M.never ? '<div id="hrt6300_info_list_html"></div>' : grid("hrt6300_info_list_html", att(M))}</template><template id="b">${grid("hrt2330_master_list_html", req())}</template>
<script>document.querySelectorAll("a[menu-app-id]").forEach((a,i)=>a.addEventListener("click",(e)=>{e.preventDefault();var x=document.getElementById(i?"b":"a").innerHTML;if(!document.getElementById(i?"hrt2330_master_list_html":"hrt6300_info_list_html"))setTimeout(()=>{document.getElementById("app").innerHTML=x;},200);}));</script>`;
const W = await world({ hr: () => page() }); console.log("# 확장 " + W.ver); W.S.hr = () => page();
const now = async () => { const p = await W.ctx.newPage(); await p.goto(`chrome-extension://${W.id}/popup.html`); await p.evaluate(() => chrome.runtime.sendMessage({ q: "hrNow" })); return p; };
const leak = async () => { const s = JSON.stringify(W.posts) + JSON.stringify((await W.sw(() => chrome.storage.local.get(null))) || {}) + JSON.stringify(W.gas.g.get({ api: "1" })); return [...NAMES, ...NOS, WHY].filter((x) => s.includes(x)); };

if (want("A")) {
  await W.clean(); W.gas.put("hrStatus", { at: 1, date: "2026-01-01", rows: [{ name: "옛이름" }], pendingRequests: [{ name: "옛이름" }] }); const p = await now(), v = await until(() => { const h = W.gas.peek("hrStatus") || {}; return h.at > 1 ? h : null; }, 60000);
  ok(v && v.n === 2 && v.reqN === 2 && v.date === T, "A 건수만 시트에 (BOH 출근 2 · 남은 신청 2)", v); ok(v && !v.rows && !v.pendingRequests, "A 옛 판이 적어 둔 이름 칸은 지움", v); const l = await leak(); ok(!l.length, "A 이름·사번·사유가 보낸 글·저장소·시트 어디에도 없음", l); await until(() => !W.ctx.pages().some((x) => /pljec/.test(x.url())), 8000); ok(!W.ctx.pages().some((x) => /pljec/.test(x.url())), "A 읽고 나면 탭을 닫음"); await p.close();
}
if (want("B")) { await W.clean(); M = { shift: 1 }; const p = await now(), v = await until(() => { const h = W.gas.peek("hrStatus") || {}; return h.err ? h : null; }, 60000); ok(v && v.err.error === "bad_grid", "B 칸이 밀리면 짐작하지 않고 못 읽음", v); const l = await leak(); ok(!l.length, "B 못 읽은 까닭에도 이름이 없음", l); await p.close(); await sleep(1500); M = {}; }
if (want("C")) { await W.clean(); W.gas.put("hrStatus", { at: 5, date: "2026-01-01", n: 7, reqN: 1 }); M = { never: 1 }; const p = await now(), v = await until(() => { const h = W.gas.peek("hrStatus") || {}; return h.err ? h : null; }, 100000); ok(v && v.err.error === "no_rows" && v.n === 7, "C 표가 끝내 안 그려지면 '0건'이 아니라 못 읽음 (지난 값은 그대로)", v); await p.close(); M = {}; }
if (want("D")) { // 열린 창이 없음 → 까닭을 적고 건너뜀
  await W.clean(); await sleep(1500); await W.sw(async () => { const o = chrome.windows.getAll; chrome.windows.getAll = async () => []; chrome.windows.getLastFocused = async () => null; try { await hrStart("시험", Date.now()); } finally { chrome.windows.getAll = o; } }); const v = W.gas.peek("hrStatus") || {}; ok(v.skip && /창이 없음/.test(v.skip.why), "D 열린 크롬 창이 없으면 새 창을 띄우지 않고 까닭을 적음", v);
}
await W.close(); process.exit(end());
