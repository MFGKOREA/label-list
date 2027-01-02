// GW 공통 규칙 · 14:20 자동 전송 (1/2 KM "일요일 제외 14:20에는 지금까지 입력된 거 특이사항 없으면 자동으로 전송 · 이상한 개수나 많거나 안 쓰는 품목")
//  서버가 매장 PC의 물음에 얹혀 이 판단을 부름(Code.gs gwAuto_). 하나라도 걸리면 아무것도 안 보내고 까닭만 남김 → 사람이 보고 [GW 전송]
//  설정은 시트 gwAutoCfg { off: 1 } 한 칸(앱에서 켜고 끔). 시각은 코드에: 마감 14:30 까지 PC가 넣을 틈이 있어야 해서 14:26 뒤에는 새로 안 보냄
const AUTO = { from: 14 * 60 + 20, to: 14 * 60 + 26, quiet: 45e3, days: 60 };
const autoOn = (D) => !(isObj(D && D.gwAutoCfg) && D.gwAutoCfg.off);
// 발주 배수: 구매팀 공지로 바뀐 값(swap·mult·from) → 없으면 이름의 'N개단위' (app.js 의 품목 만들기와 같은 순서)
function autoUnit(r, n, d) {
  const x = r || {}, w = x.swap && x.swap.at ? x.swap : null, k = w ? n0(d < w.at ? x.mult : w.mult) : n0(x.mult) > 0 && (!x.from || d >= x.from) ? n0(x.mult) : 0, m = /(\d+)\s*(?:개|pk|ea|병)?\s*단위/i.exec(str(n));
  return k > 0 ? k : m && +m[1] > 1 ? +m[1] : 1;
}
// 품목마다 지난 발주(앱 발주 칸) 최근 것이 뒤
function autoHist(D, d) {
  const h = {}, from = addDay(d, -AUTO.days);
  Object.keys(D || {}).filter((k) => /^input\.\d{4}-\d\d-\d\d$/.test(k) && k.slice(6) < d && k.slice(6) >= from).sort().forEach((k) => { const x = D[k]; if (isObj(x)) Object.keys(x).forEach((n) => { const q = isObj(x[n]) ? n0(x[n].o) : 0; if (q > 0) (h[n] = h[n] || []).push(q); }); });
  return h;
}
// 발주 칸 하나 → 걸린 까닭(없으면 ""). 많음·단위는 앱의 '수량 확인필요'(app.js qtyChk), 적음은 전송 전 확인 창(misOdds)과 같은 기준. 추천은 셀 때 적어 둔 값(r)
function autoWhy(m, q, rec, h) {
  const a = arr(h).slice(-8), s = a.slice().sort((x, y) => x - y), f = (x) => Math.round(x * 10) / 10;
  if (m > 1 && Math.abs(q / m - Math.round(q / m)) > 1e-9) return `${m}개 단위인데 ${q}`;
  if (a.length >= 3) {
    const mx = s[s.length - 1], md = s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
    if (q >= 1.5 * mx && q >= 2 * md && q - mx >= 2 && (rec == null || q >= 1.5 * rec)) return `지난 최대 ${f(mx)}보다 많음`;
    if (rec >= 3 && md >= 3 && q <= Math.min(rec, md) / 3 && Math.min(rec, md) - q >= 4) return `추천 ${f(rec)} · 평소 ${f(md)}보다 적음`;
    return "";
  }
  return rec > 0 && q >= 3 * rec && q - rec >= 4 ? `추천 ${f(rec)}의 ${f(q / rec)}배` : "";
}
// 쓰는 품목의 코드: 최근 석 달 수불부(ledgerMis)에서 쓴 양이 있는 것. 수불부를 하나도 못 받았으면 null (모르면 이것으로는 안 거름)
function autoUsed(D, d) {
  const u = {}, ks = Object.keys(D || {}).filter((k) => /^ledgerMis\.\d{4}-\d\d$/.test(k) && k.slice(10) <= d.slice(0, 7) && isObj(D[k]) && arr(D[k].rows).length).sort().slice(-3);
  ks.forEach((k) => D[k].rows.forEach((r) => { if (r && r.code && (n0(r.usage) > 0 || n0(r.theo) > 0)) u[str(r.code)] = 1; })); return ks.length ? u : null;
}
// 오늘 발주를 통째로 → { hold: [{ n, q, why }], pl, rg, last(마지막으로 발주 칸을 고친 때) }
function autoCheck(D, d) {
  const inp = D["input." + d] || {}, cfg = D.itemCfg || {}, T = appTable([].concat(arr((D["master.foh"] || {}).rows), arr((D["master.order"] || {}).rows)), d), rg = appRanges(D, T, d), pl = appPlan(T, inp, d, { known: D.misKnown, rg: rg }), h = autoHist(D, d), used = autoUsed(D, d), hid = arr(D.hide), seen = {}, hold = [], food = {}; let last = 0;
  if (used) Object.keys(T.by).forEach((n) => { if (appCodes(T.by[n]).some((c) => used[c])) food[str(T.by[n].vendor)] = 1; }); /* 수불부에 품목이 하나라도 있는 업체 = 식자재 업체 */
  const put = (n, q, why) => { if (why && !seen[n]) { seen[n] = 1; hold.push({ n: n, q: q, why: why }); } };
  pl.stop.forEach((x) => put(x.name, x.q, x.why)); pl.nocode.forEach((x) => put(x.name, x.q, T.by[x.name] ? "품목코드 없음" : "품목표에 없는 품목"));
  Object.keys(inp).forEach((n) => {
    const v = inp[n]; if (!isObj(v) || n === "_at") return; if (isObj(v._at)) last = Math.max(last, +v._at.o || 0, +v._at.qok || 0); /* 발주 칸만 봄: 재고·추천은 앱이 스스로 고쳐 적기도 함 */
    const q = n0(v.o), r = T.by[n] || {}, rec = num(v.r); if (!(q > 0)) return;
    if (r.off || hid.indexOf(n) >= 0 || (isObj(cfg[n]) && cfg[n].hide)) return put(n, q, "안 쓰는 품목"); if (v.qok != null && n0(v.qok) === q) return; /* [맞아요] 누른 수량 */
    put(n, q, autoWhy(autoUnit(r, n, d), q, rec.ok && rec.v != null ? rec.v : null, h[n]));
    if (h[n] || arr(rg[appCode(r, d)]).length) return; /* 시킨 적 없는 품목: 식자재는 수불부에 쓴 기록이 있어야 통과, 수불부에 없는 소모품·세제 업체는 적은 수(5개까지)만 통과 */
    if (!used || !food[str(r.vendor)] ? q > 5 : !appCodes(r).some((c) => used[c])) put(n, q, "최근에 시키거나 쓴 적 없는 품목");
  });
  pl.warn.filter((w) => w.k !== "nocode").forEach((w) => { const v = inp[w.name] || {}; if (!(v.qok != null && n0(v.qok) === n0(v.o))) put(w.name, w.q, w.why); });
  pl.zero.forEach((z) => put(z.name, 0, `MIS에 ${z.q || "있던 것"} → 0으로 지움`));
  return { hold: hold, pl: pl, rg: rg, last: last };
}
// 지금 할 일 → { do: "" 아직·안 함 | wait 잠깐 뒤 다시 | send | hold | skip, why, hold, req, n }. 자료 D = 시트 사본(설정·발주·품목표·지난 기록)
function autoPush(D, now) {
  const t = kst(now), d = t.day, p = D.misPush || {}, g = D.gwAuto || {}, st = str(p.status), R = (k, why, x) => Object.assign({ do: k, why: why }, x);
  if (!autoOn(D) || t.dow === 0 || t.hm < AUTO.from || t.hm > AUTO.to || (g.day === d && g.st !== "hold")) return R("", "");
  if (p.date === d && /^(pending|running|cancel)$/.test(st)) return R("wait", "보내는 중");
  const c = autoCheck(D, d); if (g.day === d && c.last <= (+g.at || 0)) return R("wait", "멈춘 뒤 고친 것이 없음"); /* 멈췄어도 14:26 안에 고치거나 [맞아요]를 누르면 다시 봄 */
  const n = c.pl.lines.length; if (!n && !c.hold.length) return R("wait", "넣은 발주가 없음");
  const q = appReq(c.pl, d, c.rg, c.pl.warn.filter((w) => w.k !== "nocode").map((w) => w.code)), df = appDiff(appLast(D, d), q, now); if (df && !df.n) return R("skip", "이미 보냄", { n: n });
  if (p.date === d && st === "error" && p.unsure) return R("hold", "앞 전송이 어디까지 들어갔는지 모름", { n: n, hold: [] });
  if (p.date === d && st === "error" && str(p.code) === "cancel" && c.last <= (+p.doneAt || 0)) return R("hold", "직접 취소한 전송", { n: n, hold: [] });
  if (now - c.last < AUTO.quiet) return t.hm < AUTO.to ? R("wait", "입력하는 중") : R("hold", "14:26까지 입력하는 중", { n: n, hold: [] });
  return c.hold.length ? R("hold", `확인할 품목 ${c.hold.length}개`, { n: n, hold: c.hold }) : R("send", "", { n: n, req: q, hold: [] });
}
// 시트에 남길 한 줄 (gwAuto): 앱 카드가 까닭을 보여 줌. 하루가 지나면 다음 날 것으로 바뀜
const autoNote = (r, d, now, id) => Object.assign({ day: d, at: now, st: r.do, why: r.why, n: r.n || 0, hold: arr(r.hold).slice(0, 20) }, id ? { id: id } : {});
// 카드에 보일 것: 오늘 멈춤이고 그 뒤 새로 보낸 전송이 없을 때만
const autoHeld = (D, d) => { const g = D.gwAuto || {}, p = D.misPush || {}; return g.day === d && g.st === "hold" && !(p.date === d && +p.at > g.at) ? g : null; };
