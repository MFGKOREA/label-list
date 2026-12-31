// ---- 쿠리 두뇌 · 둘레 사정 (앞날 포캐스트 · 날씨 · 행사 · 판촉 · 품절 · 메모 · GW 전송 · 손익 · 인건비 · 수정 요청) ----

// 애플 날씨의 영어 하늘 상태 → 한국어. 없는 말은 그대로 둔다
const K2_SKY = { clear: "맑음", sunny: "맑음", "mostly clear": "대체로 맑음", "mostly sunny": "대체로 맑음", "partly cloudy": "구름 조금", "mostly cloudy": "구름 많음", cloudy: "흐림", rain: "비", "heavy rain": "많은 비", "light rain": "약한 비", drizzle: "이슬비", showers: "소나기", "scattered showers": "소나기", thunderstorms: "뇌우", snow: "눈", "heavy snow": "많은 눈", "light snow": "약한 눈", flurries: "눈발", sleet: "진눈깨비", "wintry mix": "비와 눈", "freezing rain": "어는 비", fog: "안개", foggy: "안개", haze: "연무", windy: "바람", breezy: "바람", blustery: "강한 바람" };
const k2Sky_ = (c) => K2_SKY[String(c || "").toLowerCase().trim()] || String(c || "");
const k2Plain_ = (s) => String(s == null ? "" : s).replace(/&#0?38;|&amp;/g, "&").replace(/&#0?39;|&#8217;/g, "'").replace(/&quot;|&#8220;|&#8221;/g, '"').replace(/&#\d+;|&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();

// 날마다의 사정: { ok, from, to, days:[{ d, fc(포캐스트 원), wx:{sky,lo,hi,pop}|null, ev:[행사], cap(예상 인원), promo:[판촉], school(졸업식 수) }], wxAt, notes }
function k2Around_(E, from, to) {
  E.kv.need(["forecast", "weather", "events", "promoEv", "schoolEv"]);
  const F = k2Obj_(E, "forecast"), W = k2Obj_(E, "weather"), wx = W.days || {}, ev = k2Obj_(E, "events").days || {}, sc = k2Obj_(E, "schoolEv").days || {}, pr = (k2Obj_(E, "promoEv").items || []).filter((x) => x && k2IsDay_(x.from) && k2IsDay_(x.to));
  const days = k2Range_(from, to, 62).map((d) => {
    const f = F[d] || {}, w = wx[d], e = ev[d] || {};
    return { d: d, fc: k2V_(f.fc), wx: w ? { sky: k2Sky_(w.cond), lo: w.lo, hi: w.hi, pop: Number(w.pop) || 0 } : null, ev: (e.names || []).map(k2Plain_).filter(Boolean), cap: Number(e.cap) || 0,
      promo: pr.filter((x) => x.from <= d && d <= x.to).map((x) => k2Plain_(x.n) + (x.who ? " (" + k2Plain_(x.who) + ")" : "")), school: Array.isArray(sc[d]) ? sc[d].length : 0 };
  });
  const at = k2At_(W.at), notes = [], noWx = days.filter((x) => x.d >= E.today && !x.wx).length;
  if (noWx && at) notes.push("날씨 자료는 " + k2When_(E, at) + "에 받은 것이 마지막이라 " + (noWx === days.length ? "이 기간 날씨는" : "뒤쪽 날씨는") + " 없음");
  return { ok: days.length > 0, from: from, to: to, days: days, wxAt: at, notes: notes };
}
const k2WxTxt_ = (w) => w.sky + " " + w.lo + "~" + w.hi + "℃" + (w.pop >= 30 ? " · 비 올 확률 " + w.pop + "%" : "");
function k2AroundTxt_(E, a, opt) {
  const o = opt || {}, L = ["[" + (a.from === a.to ? k2Md_(a.from) : k2Md_(a.from) + "~" + k2Md_(a.to)) + " 포캐스트 · 날씨 · 행사 · 판촉]"];
  a.days.forEach((x) => {
    const b = [];
    if (!o.noFc) b.push(x.fc > 0 ? "포캐스트 " + k2Man_(x.fc) : "포캐스트 없음");
    if (x.wx) b.push(k2WxTxt_(x.wx));
    if (x.ev.length) b.push("컨벤션 행사 " + x.ev.slice(0, 3).join(" / ") + (x.ev.length > 3 ? " 외 " + (x.ev.length - 3) : "") + (x.cap ? " (약 " + k2Num_(x.cap) + "명)" : ""));
    if (x.school) b.push("근처 졸업식 " + x.school + "곳");
    L.push("- " + k2Md_(x.d) + " " + (b.join(" · ") || "자료 없음"));
  });
  // 판촉은 여러 날이 같으므로 기간으로 한 번만 적음
  const seen = new Map(); a.days.forEach((x) => x.promo.forEach((p) => { if (!seen.has(p)) seen.set(p, [x.d, x.d]); else seen.get(p)[1] = x.d; }));
  if (seen.size) L.push("- 판촉: " + Array.from(seen).map(([p, r]) => p + (a.from === a.to ? "" : " " + (r[0] === a.from && r[1] === a.to ? "내내" : k2Md_(r[0]) + "~" + k2Md_(r[1])))).join(" · "));
  return L.concat(a.notes.map((n) => "- " + n)).join("\n");
}

// GW 전송과 매장 PC 상태: { ok, date, st, saved, total, n, at, doneAt, lines:[결과 글], pc:{at, ver, live}, today:{ at, n, fin }(오늘 주문을 MIS에서 다시 읽은 것) }
const K2_GWST = { pending: "보내는 중(매장 PC가 받기를 기다림)", running: "보내는 중", cancel: "취소하는 중", canceled: "취소됨", done: "끝남", error: "실패", fail: "실패" };
function k2Gw_(E) {
  E.kv.need(["misPush", "misAgent", "gwDiag", "misOrderToday"]);
  const p = k2Obj_(E, "misPush"), a = k2Obj_(E, "misAgent"), g = k2Obj_(E, "gwDiag"), t = k2Obj_(E, "misOrderToday"), at = k2At_(a.at);
  return { ok: !!(p.date || at), date: p.date || "", st: String(p.status || ""), saved: k2V_(p.saved), total: k2V_(p.total), n: k2V_(p.n), at: k2At_(p.at), doneAt: k2At_(p.doneAt),
    lines: String(p.text || "").split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 12), pc: { at: at, ver: String(a.ver || ""), live: at > 0 && E.now - at < 20 * 6e4 }, diag: String(g.diagMsg || "").slice(0, 160), today: t.day === E.today ? { at: k2At_(t.at), n: k2V_(t.n), fin: !!t.fin } : null };
}
function k2GwTxt_(E, g) {
  const L = [], day = g.date === E.today ? "오늘" : g.date ? k2Md_(g.date) : "";
  if (!g.date) L.push("[GW 발주 전송] 기록 없음");
  else L.push("[GW 발주 전송 · " + day + "] " + (K2_GWST[g.st] || g.st || "모름") + (g.total > 0 ? " · " + k2Num_(g.saved >= 0 ? g.saved : 0) + "/" + k2Num_(g.total) + "개 저장" : g.n > 0 ? " · " + k2Num_(g.n) + "개" : "") + (g.doneAt ? " · " + k2When_(E, g.doneAt) : g.at ? " · " + k2When_(E, g.at) + " 요청" : ""));
  if (g.date && g.date !== E.today) L.push("- 오늘(" + k2Md_(E.today) + ")은 아직 전송 기록이 없음");
  g.lines.slice(0, 8).forEach((s) => L.push("- " + s));
  if (g.today) L.push("- 오늘 주문을 MIS에서 다시 읽음: " + (g.today.n >= 0 ? k2Num_(g.today.n) + "개" : "있음") + (g.today.at ? " · " + k2When_(E, g.today.at) : ""));
  L.push("- 매장 PC 마지막 신호 " + (g.pc.at ? k2When_(E, g.pc.at) + (g.pc.live ? " (연결됨)" : " (20분 넘게 소식 없음: PC나 크롬이 꺼졌을 수 있음)") : "없음"));
  if (g.diag) L.push("- 진단: " + g.diag);
  return L.join("\n");
}

// 손익(PL 보드가 하루 두 번 넣어 주는 이번 달 예상)
function k2Pl_(E) { E.kv.need(["plSuwon"]); const p = k2Obj_(E, "plSuwon"); return p.S > 0 ? { ok: true, p: p } : { ok: false, why: "PL 보드 자료 없음" }; }
function k2PlTxt_(E, r, opt) {
  const p = r.p, o = opt || {}, ym = String(p.today || "").slice(0, 8), pc = (x) => (x == null || x === "" ? "-" : x + "%"), at = k2At_(p.at);
  const L = ["[손익 · PL 보드 " + (p.month || "") + (at ? " · " + k2When_(E, at) + " 계산" : "") + "]"];
  if (p.day) L.push("- " + p.day + "일까지 누적 Total Sales " + k2Man_(p.mtdTS));
  L.push("- 이번 달 예상 Total Sales " + k2Man_(p.S) + " · 예상 영업이익 " + k2Man_(p.op) + " · 예상 EBITDA " + k2Man_(p.ebitda));
  L.push("- 손익분기 Total Sales " + k2Man_(p.bep) + (p.bep > 0 ? " (예상이 손익분기의 " + Math.round(p.S / p.bep * 100) + "%)" : "") + (p.prob ? " · " + p.prob : "") + (p.range ? " · 영업이익 범위 " + p.range : ""));
  L.push("- 예상 인건비 " + k2Man_(p.labor) + " (Total Sales의 " + pc(p.laborPct) + ")" + (p.goalOp > 0 ? " · 목표 영업이익 " + k2Man_(p.goalOp) + "에 필요한 Total Sales " + k2Man_(p.goalTS) : ""));
  const ds = (Array.isArray(p.days) ? p.days : []).filter((x) => x && x.d && ym), want = o.days ? ds.filter((x) => o.days.indexOf(ym + String(x.d).padStart(2, "0")) >= 0) : o.all ? ds : [];
  want.forEach((x) => { const real = x.kind === "실적"; L.push("- " + k2Md_(ym + String(x.d).padStart(2, "0")) + " 목표 " + k2Man_(x.plan) + " · " + (x.kind || "예상") + " " + k2Man_(real ? x.act : x.exp) + (real && x.plan > 0 ? " (목표의 " + Math.round(x.act / x.plan * 100) + "%)" : "")); });
  return L.join("\n");
}
// 인건비 · 스케줄: HR 보드가 준 합계(이름 없음). h 는 90_chat.js 가 받아 온 것 { labor, week, next }
function k2HrTxt_(E, h, opt) {
  if (!h || h.kind !== "kuri") return "";
  const o = opt || {}, lb = h.labor || {}, m = lb.mtd || {}, B = { actual: "실적", mixed: "실적+스케줄 예상", scheduled: "스케줄 예상" }, S = { actual: "실적", sched: "예상", none: "없음" }, hh = (x) => (x == null ? "-" : k2Q_(x) + "시간"), pc = (x) => (x == null ? "-" : x + "%");
  const L = ["[인건비 · HR 보드 " + (lb.month || "") + "]"];
  if (m.day) L.push("- " + m.day + "일까지 누적 " + k2Man_(m.amt) + " (BOH " + k2Man_(m.BOH) + " · FOH " + k2Man_(m.FOH) + ", " + (B[m.basis] || m.basis || "기준 모름") + ")" + (lb.total && lb.total.amt ? " · 이번 달 스케줄까지 합계 " + k2Man_(lb.total.amt) : "") + ((m.missing || []).length ? " · 자료 없는 날 " + m.missing.length + "일" : ""));
  (Array.isArray(lb.days) ? lb.days : []).filter((d) => d && d.amt > 0 && (!o.days || o.days.indexOf(d.date) >= 0)).slice(-(o.days ? 31 : 7)).forEach((d) => L.push("- " + k2Md_(d.date) + " BOH " + k2Man_((d.BOH || {}).amt) + " " + hh((d.BOH || {}).h) + "(" + (S[(d.BOH || {}).src] || "-") + ") · FOH " + k2Man_((d.FOH || {}).amt) + " " + hh((d.FOH || {}).h) + "(" + (S[(d.FOH || {}).src] || "-") + ")"));
  [["이번 주", h.week], ["다음 주", h.next]].forEach(([nm, w]) => {
    if (!w || !Array.isArray(w.days)) return;
    L.push("[스케줄 · HR 보드 " + nm + "] 주 합계 BOH " + hh((w.BOH || {}).hoursTotal) + " Labor " + pc((w.BOH || {}).pctTotal) + " · FOH " + hh((w.FOH || {}).hoursTotal) + " Labor " + pc((w.FOH || {}).pctTotal) + " · 관리직 Labor " + pc(w.mgrPct) + " (Labor % 는 Gross × 78% 기준)");
    w.days.forEach((d, i) => { if (!d || (o.days && o.days.indexOf(d.date) < 0)) return; const dep = (k) => { const x = w[k] || {}, g = (a) => (Array.isArray(x[a]) ? x[a][i] : null); return k + " " + g("people") + "명(런치 " + g("lunch") + " · 마감 " + g("close") + ") " + hh(g("hours")) + "/본사 기준 " + hh(g("theory")) + " Labor " + pc(g("pct")); }; L.push("- " + k2Md_(d.date) + " 예상 Gross " + k2Man_(d.gross) + " · " + dep("BOH") + " · " + dep("FOH")); });
  });
  return L.join("\n");
}

// 매장 메모 · 품절 표시 · 앱 수정 요청
function k2MemoTxt_(E) { E.kv.need(["boardMemo"]); const m = k2Obj_(E, "boardMemo"), t = String(m.text || "").trim(), at = k2At_(m.at); return t ? "[매장 메모 · " + (at ? k2When_(E, at) + " 고침" : "시각 모름") + "]\n" + t.slice(0, 1200) : ""; }
function k2Sold_(E, from, to) {
  const ds = k2Range_(from, to, 62); E.kv.need(ds.map((d) => "soldout." + d));
  return ds.map((d) => ({ d: d, names: Object.keys(k2Obj_(E, "soldout." + d)._at || {}) })).filter((x) => x.names.length);
}
const k2SoldTxt_ = (E, from, to) => { const r = k2Sold_(E, from, to); return "[품절 표시 기록 · " + k2Md_(from) + "~" + k2Md_(to) + "] " + (r.length ? r.map((x) => k2Md_(x.d) + " " + x.names.join(", ")).join(" / ") : "표시한 품목 없음"); };
const K2_DEVST = { "new": "보냄(개발 담당이 아직 안 봄)", ans: "클로드가 답함", wait: "클로드가 봄 · KM 승인 기다림", doing: "KM 승인 · 고치는 중", ready: "고침 · 배포 확인 기다림", done: "앱에 반영됨", no: "안 하기로 함" };
function k2DevTxt_(E) {
  E.kv.need(["devBox"]); const ms = (k2Obj_(E, "devBox").msgs || []).slice(-8);
  return ms.length ? "[앱 수정 요청 · 최근 " + ms.length + "건]\n" + ms.map((m) => "- " + String(m.id || "").slice(1) + "번 " + m.title + " · " + (K2_DEVST[m.st] || m.st) + (m.note ? " (" + String(m.note).slice(0, 160) + ")" : "") + " · " + k2When_(E, m.upAt || m.at)).join("\n") : "[앱 수정 요청] 접수한 것 없음";
}
