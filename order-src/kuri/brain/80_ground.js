// ---- 쿠리 두뇌 · 답 검산 (답의 숫자가 자료에 있는지 · 목록 펼치기 · 속사정 말과 꾸밈 지우기) ----
// 맞는 답을 거는 것이 가장 나쁘다. 그래서 확실히 어긋난 것만 건다:
//  ① 자료 어디에도 없고 셈으로도 안 나오는 값 ② 답이 말한 이름의 자료 줄에 다른 값이 있는데 그 값이 아닌 것 ③ 날짜와 요일이 안 맞는 것 ④ 'N개'와 목록 줄 수가 다른 것 · 목록에서 빠진 줄
// 봐주는 셈(한 단계만): 같은 줄에 적힌 두 수, 또는 말한 이름의 자료 줄에 있는 두 수의 합 · 차 · 곱 · 몫 · 퍼센트, 답 목록의 합과 줄 수, 반올림 · 버림 · 올림, 단위 바꿈(g↔kg · 원↔만원).

// 단위 → [묶음, 배]. 묶음이 같아야 같은 값으로 본다
const K2_GR_UNIT = (function () {
  const o = Object.create(null), add = (dim, k, s) => s.split(" ").forEach((w) => { o[w] = [dim, k]; });
  add("%", 1, "% %p 퍼센트 프로"); add("g", 1000, "kg ㎏ 킬로 킬로그램 킬로그람 키로 키로그램 키로그람"); add("g", 1, "g 그램 그람"); add("ml", 1000, "l ℓ 리터"); add("ml", 1, "ml ㎖ cc 시시 씨씨");
  add("EA", 1, "ea pcs"); add("PK", 1, "pk pac 팩 봉 봉지"); add("BOX", 1, "box 박스 상자"); add("CAN", 1, "can 캔"); add("BTL", 1, "btl 병"); add("통", 1, "통"); add("판", 1, "판"); add("장", 1, "장 매"); add("단", 1, "단 묶음");
  add("PT", 1, "포션 portion portions"); add("PT", 1, "오더 order orders 인분"); add("X", 1, "x 타임 배치 배합 batch 배"); add("컵", 1, "컵 cup"); add("TB", 1, "tb tbsp 큰술"); add("TS", 1, "tsp 작은술"); add("팬", 1, "팬 pan"); add("스쿱", 1, "스쿱 scoop");
  add("명", 1, "명 인"); add("분", 1, "분"); add("시간", 1, "시간"); add("초", 1, "초"); add("일", 1, "일 일치 일째 일간 일분"); add("일", 7, "주 주일 주간"); add("달", 1, "달 개월"); add("년", 1, "년"); add("번", 1, "번 회 차례 차"); add("째", 1, "번째 위 등"); add("도", 1, "℃ °c 도"); add("mm", 10, "cm"); add("mm", 1, "mm");
  add("개", 1, "개 가지 품목 종류 종 곳 군데 줄 건 접시 그릇 메뉴 업체"); return o;
})();
const K2_GR_UN = new RegExp("^\\s?(" + Object.keys(K2_GR_UNIT).sort((a, b) => b.length - a.length).map((w) => (/^[a-z]+$/.test(w) ? w + "(?![a-z])" : w)).join("|") + ")", "i");
// 우리말 한 글자 단위는 뒤에 다른 말이 이어지면 단위가 아님("5분의 1" · "3일요일" · "2주문")
const K2_GR_NOTU = /^\s?(?:분의|분량|일요일|주문|주말|주류|주방|인건비|인원|장갑|병원|판매|판촉|판정|단계|단가|단체|단위|통신|통째|위험|등심|등급|차이|차그릴|건강|매출|매장|매드|매주|매일|종일|종이|초과|초반|도착|도시락|도우|배송|봉사|회식|메뉴판|업체별)/;
const K2_GR_MON = /^\s?(억|천만|백만|십만|만|천(?=\s?원))(?:\s?(\d[\d,]*(?:\.\d+)?)(?=\s?(?:만|원)))?\s?(만)?\s?원?/, K2_GR_MUL = { "억": 1e8, "천만": 1e7, "백만": 1e6, "십만": 1e5, "만": 1e4, "천": 1e3 };
const K2_GR_CNT = { "개": 1, EA: 1, PK: 1, BOX: 1, CAN: 1, BTL: 1, "통": 1, "판": 1, "장": 1, "단": 1, PT: 1, X: 1, "팬": 1, "스쿱": 1 };
const K2_GR_PACK = { EA: 1, PK: 1, BOX: 1, CAN: 1, BTL: 1 }; // 한 품목에 단위는 하나 — 다른 묶음 단위로 말하면 다른 품목 값을 옮긴 것
const k2GrSame_ = (a, b) => a === b || !a || !b || (a === "개" && !!K2_GR_CNT[b]) || (b === "개" && !!K2_GR_CNT[a]);
const k2GrFlat_ = (s) => k2N_(String(s).replace(/\([^)]*\)/g, " "));

const K2_GR_PRE = /(?:총|약|합|합계|전체|모두|각|하루|평균|최대|최소|최소한|오전|오후|저녁|새벽|재고|입고|발주|주문|추천|넣음|보고|계산|예상|실제|목표|사용|객수|매출|포캐스트|등|은|는|이|가|을|를|도|로|에|와|과|면|요)$/;
// 글 → 숫자들 [{ k:"n"|"d"|"t"|"s"|"c", v, u, st(끝자리 크기), s, e, raw, … }]  n 수 · d 날짜(v = 월×100+일, w 요일) · t 시각(분) · s "1/2" 꼴 · c "2-14" 꼴 번호
function k2GrNums_(text) {
  const out = [], re = /(\d{4})[-.](\d{1,2})[-.](\d{1,2})(?!\d)|(\d{1,2})월\s?(\d{1,2})일|(\d{1,2}):(\d\d)(?::\d\d)?|(\d{1,3})\/(\d{1,3})(?![\d,])|(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?|½/g; let m;
  const day = /^\s?(?:\(\s?([월화수목금토일])(?![가-힣])[^)]*\)|([월화수목금토일])요일)/;
  while ((m = re.exec(text))) {
    const s = m.index; let e = s + m[0].length, rest = text.slice(e, e + 24), x = null; const wd = () => { const w = day.exec(rest); if (w) e += w[0].length; return w ? w[1] || w[2] : ""; };
    const pre = text.slice(Math.max(0, s - 12), s);
    if (m[0] === "½") x = { k: "s", v: 0.5, raw: "1/2", a: 1, b: 2 };
    else if (m[1]) x = { k: "d", v: Number(m[2]) * 100 + Number(m[3]), y: Number(m[1]), w: wd() };
    else if (m[4]) x = { k: "d", v: Number(m[4]) * 100 + Number(m[5]), w: wd() };
    else if (m[6]) x = Number(m[6]) < 25 && Number(m[7]) < 60 ? { k: "t", v: (Number(m[6]) % 24) * 60 + Number(m[7]) } : null;
    else if (m[8]) { const w = wd(), a = Number(m[8]), b = Number(m[9]); x = w ? { k: "d", v: a * 100 + b, w: w } : { k: "s", v: b ? a / b : 0, a: a, b: b, raw: m[8] + "/" + m[9] }; if (!w) { const u = K2_GR_UN.exec(rest); if (u && !K2_GR_NOTU.test(rest)) { e += u[0].length; x.u = K2_GR_UNIT[u[1].toLowerCase()][0]; } } }
    else {
      const num = Number(m[10].replace(/,/g, "") + (m[11] || "")), dec = m[11] ? m[11].length - 1 : 0, w = m[11] && num < 13 ? day.exec(rest) : null;
      const code = !m[11] && num < 30 && !/[\d\-~–]$/.test(pre) ? /^-(\d{1,2})(?![\d:\/,.%~]|\s?(?:개|일|명|시|배|만|번|월))/.exec(rest) : null;
      const hr = !m[11] && num <= 24 ? /^\s?시(?=$|[^가-힣]|쯤|경|까지|부터|에|이|엔|면|반|로|가|는|은|정도|기준|수집|마감|전|넘)(?:\s?(\d{1,2})분|\s?(반)(?![가-힣]))?/.exec(rest) : null;
      const mon = !code && !hr ? K2_GR_MON.exec(rest) : null, won = !mon && /^\s?원(?!천|산|조|래|형|하)/.exec(rest);
      if (w) { e += w[0].length; x = { k: "d", v: Math.floor(num) * 100 + Number(m[11].slice(1)), w: w[1] || w[2] }; }
      else if (code) { e += code[0].length; re.lastIndex = e; x = { k: "c", v: num, raw: m[10] + code[0] }; }
      else if (hr) { e += hr[0].length; const ap = /(오전|오후|저녁|밤|새벽|낮|아침|점심)\s?$/.exec(pre), pm = ap && /오후|저녁|밤|낮|점심/.test(ap[1]); let h = num % 24; if (pm && h < 12 && !(ap[1] !== "오후" && num === 11)) h += 12; if (ap && ap[1] === "밤" && num === 12) h = 0; x = { k: "t", v: h * 60 + (hr[1] ? Number(hr[1]) : hr[2] ? 30 : 0), h12: !ap && num <= 12 ? 1 : 0, hr: hr[1] || hr[2] ? 0 : 1 }; }
      else if (mon) { const k = K2_GR_MUL[mon[1]], sub = mon[2] ? Number(mon[2].replace(/,/g, "")) * (mon[3] ? 1e4 : 1) : 0; e += mon[0].length; x = { k: "n", v: num * k + sub, u: "원", st: mon[2] ? (mon[3] ? 1e4 : 1) : k / Math.pow(10, dec) }; }
      else if (won) { e += won[0].length; x = { k: "n", v: num, u: "원", st: 1 }; }
      else {
        const u = K2_GR_NOTU.test(rest) ? null : K2_GR_UN.exec(rest), U = u ? K2_GR_UNIT[u[1].toLowerCase()] : ["", 1]; if (u) e += u[0].length;
        x = { k: "n", v: num * U[1], u: U[0], uw: u ? u[1].toLowerCase() : "", f: U[1], st: U[1] / Math.pow(10, dec) };
      }
      re.lastIndex = Math.max(re.lastIndex, e);
    }
    if (!x) continue;
    x.s = s; x.e = e; x.raw = x.raw || text.slice(s, e).trim(); const run = /[A-Za-z가-힣]+$/.exec(pre), aft = text.slice(e, e + 8);
    x.att = !!(run && !K2_GR_PRE.test(run[0]));
    x.ab = /(?:약|대략|거의|한|얼추|~)\s?$/.test(pre) || /^\s?(?:쯤|정도|가량|남짓|안팎|안쪽|여\s|대(?![가-힣]))/.test(aft); x.up = /^[가-힣]{0,2}\s?(?:넘|이상|초과)/.test(aft); x.dn = /^[가-힣]{0,2}\s?(?:가까이|이하|미만|못\s?미)/.test(aft);
    out.push(x);
  }
  // "2~3개" · "12·16·20시": 앞 숫자는 뒤 숫자의 단위를 따라간다
  for (let i = out.length - 2; i >= 0; i--) { const a = out[i], b = out[i + 1]; if (a.k !== "n" || a.u || !/^\s?[~\-–·]\s?$/.test(text.slice(a.e, b.s))) continue; if (b.k === "n" && b.u) { const f = b.uw ? K2_GR_UNIT[b.uw.toLowerCase()][1] : b.st >= 1e4 ? b.st : 1; a.u = b.u; a.uw = b.uw; a.f = f; a.v *= f; a.st *= f; a.rg = b.rg = 1; } else if (b.k === "t" && a.v <= 24) { a.k = "t"; a.v *= 60; a.h12 = b.h12; a.hr = 1; } }
  return out;
}

// 자료 → 찾기 쉬운 모양: 줄마다 { t, n(고른 글자), hn(윗머리의 고른 글자), nums }. "가 1EA · 나 2PK · 다 3EA" 처럼 한 줄에 이름과 양이 이어진 것은 칸마다 한 줄로 나눈다
const K2_GR_LABEL = /^(?:재고|입고|발주|주문|추천|넣은?|예상|목표|오늘|내일|어제|모레|지난|최근|합계?|총|평균|하루|실제|포캐스트|객수|객단가|매출|순매출|보고|계산|개수|그날|다음|마지막|그 밖|나머지|여유|사용|남|안 넣|월|화|수|목|금|토|일|\d)/;
// 자료 줄이 무엇에 대한 줄인가: 첫 칸의 이름("- 가나소스(구름) 재고 3EA" → "가나소스"). 재고 · 합계 같은 딱지로 시작하면 이름이 아님
function k2GrName_(t, nums) {
  const h = t.replace(/^\s*(?:[-•*■✓]\s*|\d{1,2}[.)]\s+)?\[?\s*/, ""), off = t.length - h.length, x = nums.filter((y) => y.s >= off)[0], c = h.slice(0, x ? x.s - off : h.length).split(/ · | → | = |[(:\[\]]/)[0].trim();
  return c.length <= 40 && !K2_GR_LABEL.test(c) && !/[다요음함임]$|추천|재고|까닭|이유|안내|참고|기준/.test(c) && k2N_(c).length >= 2 ? k2N_(c) : "";
}
function k2GrData_(texts) {
  const lines = []; let head = "";
  const names = [], push = (t, hn) => { const all0 = k2GrNums_(t).filter((x) => !(x.k === "n" && !x.u && x.v < 30 && /^\.\s/.test(t.slice(x.e)) && (x.s === 0 || /\s$/.test(t.slice(0, x.s))))), nums = all0.filter((x) => !x.att), nm = k2GrName_(t, nums); if (nm) names.push(nm); lines.push({ t: t, n: k2N_(t), hn: hn, nums: nums, att: all0.filter((x) => x.att) }); };
  texts.forEach((x) => {
    head = "";
    String(x || "").split("\n").forEach((raw) => {
      const t = raw.replace(/\*\*/g, ""); if (!t.trim()) { head = ""; return; } const bul = /^\s*(?:[-•·*]\s|\d{1,2}[.)]\s|\s{2,})/.test(t);
      const cut = t.split(/ · |, |; |(?:개|것|품목|:)[:：]\s/), pure = cut.map((c) => { const c1 = c.replace(/^\s*[-•]\s*/, "").trim(), m = /^(.*?[가-힣A-Za-z)%].*?)\s*[×x]?\s?(\d[\d,.]*)\s?([A-Za-z가-힣]{0,4})(?:\s?\([^)]*\))?$/.exec(c1); return m && !K2_GR_LABEL.test(c1) && k2N_(m[1]).length >= 2 ? c1 : ""; });
      if (pure.filter(Boolean).length >= 3) { push(cut.filter((c, i) => !pure[i]).join(" · ") || "-", head); pure.forEach((c) => { if (c) push(c, head); }); if (!bul) head = k2N_(cut[0]); }
      else { push(t, bul ? head : ""); if (!bul) head = k2N_(t); }
    });
  });
  const sum = []; { let g = []; const end = () => { if (g.length >= 2) { const by = Object.create(null); g.forEach((l) => { const x = l.nums.filter((y) => y.k === "n")[0]; if (x && x.u && x.u !== "%") (by[x.u] = by[x.u] || []).push(x); }); Object.keys(by).forEach((u) => { if (by[u].length >= 2) sum.push({ u: u, v: k2Sum_(by[u].map((x) => x.v)), st: by[u][0].st }); }); } g = []; }; lines.forEach((l) => { if (/^\s*[-•]\s/.test(l.t)) g.push(l); else end(); }); end(); }
  const nset = Array.from(new Set(names)), nw = new Map(), wl = new Map(), all = [], days = new Map(), times = [], slash = new Set(), span = [];
  lines.forEach((l) => {
    l.att.forEach((x) => { if (x.k === "n") all.push(x); });
    l.nums.forEach((x, i) => {
      if (x.k === "n") { all.push(x); } else if (x.k === "d") { if (!days.get(x.v)) days.set(x.v, x.w); const p = l.nums[i - 1]; if (p && (p.k === "d" || p.k === "s") && /^\s?~\s?$/.test(l.t.slice(p.e, x.s))) span.push([p.k === "d" ? p.v : p.a * 100 + p.b, x.v]); }
      else if (x.k === "t") times.push(x); else if (x.k === "s") { slash.add(x.raw); all.push({ k: "n", v: x.a, u: x.u || "", st: 1 }, { k: "n", v: x.b, u: x.u || "", st: 1 }); if (x.a >= 1 && x.a <= 12 && x.b >= 1 && x.b <= 31 && !days.has(x.a * 100 + x.b)) days.set(x.a * 100 + x.b, ""); }
    });
  });
  return { sum: sum, lines: lines, all: all, days: days, span: span, times: times, slash: slash, txt: lines.map((l) => l.n).join("\n"), raw: texts.join("\n"),
    named: (w) => { if (!nw.has(w)) nw.set(w, nset.some((n) => { const i = n.indexOf(w); return i >= 0 && (w.length >= 3 || i === 0 || i + w.length === n.length); })); return nw.get(w); },
    of: (w) => { if (!wl.has(w)) { const a = [], b = []; lines.forEach((l, i) => { if (l.n.indexOf(w) >= 0) a.push(i); else if (l.hn && l.hn.indexOf(w) >= 0) b.push(i); }); wl.set(w, { on: a, under: b }); } return wl.get(w); } };
}

// 답의 수 a 가 자료의 수 x 와 같은 값인가. near = 말한 이름의 줄에서 볼 때(반올림 · 올림을 넉넉히)
function k2GrEq_(a, x, near) {
  if (!k2GrSame_(a.u, x.u)) return false;
  const X = x, av = a.u === "" && x.f > 1 ? a.v * x.f : a.v; if (a.u && !x.u && a.f > 1) x = { v: X.v * a.f, st: X.st * a.f, u: a.u }; else if (av !== a.v) a = Object.assign({}, a, { v: av, st: a.st * x.f });
  const d = Math.abs(a.v - x.v), eps = 1e-6 * Math.max(1, Math.abs(x.v)); if (d <= eps) return true;
  if (a.ab) { let s = a.st; while (s < a.v && a.v % (s * 10) === 0) s *= 10; if (d <= Math.max(s / 2, a.st / 2, Math.abs(x.v) * 0.03)) return true; }
  if (a.up && x.v >= a.v && x.v <= a.v * 1.25) return true; if (a.dn && x.v <= a.v && x.v >= a.v * 0.8) return true;
  if (x.st < a.st - 1e-12 && (near || a.v >= 10 * a.st)) { if (d <= a.st / 2 + eps) return true; if (a.u === "원" && x.v > a.v && d < a.st) return true; if (near && a.v > x.v && d < a.st && a.u !== "원" && a.u !== "%") return true; }
  return false;
}
// 두 수로 한 번 셈해서 나오는가. pool = 재료로 쓸 수 있는 수
// 어떤 셈을 말하고 있나: 1 합 · 2 차 · 4 곱 · 8 몫 · 16 퍼센트. 말이 없으면 0(셈으로 봐주지 않음)
function k2GrOps_(w) {
  return (/합|모두|총|더하|더해|까지|전체|\+|=|이면|면\s|되고|돼요/.test(w) ? 1 : 0) | (/더|적|많|높|낮|차이|남|모자|부족|넘|빼|늘|줄|덜|초과|대비|보다|−|=|못\s?미|뒤|전/.test(w) ? 2 : 0) | (/배|×|x\s?\d|씩|곱|타임|배합|\d\s?X|=|동안|치|이면|면\s|필요|나와|계량|분량|합|모두|총/i.test(w) ? 4 : 0) | (/평균|하루|씩|꼴|당|÷|=|배|타임|치|번|나눠|나누/.test(w) ? 8 : 0);
}
function k2GrCalc_(a, pool, ops) {
  const P = [], seen = Object.create(null); pool.forEach((x0) => { let x = x0; if (x.k !== "n" || x.v < 0) return; if (!x.u && a.f > 1) P.push({ k: "n", u: a.u, v: x.v * a.f, st: x.st * a.f }); const k = x.u + "|" + x.v; if (!seen[k] && P.length < 40) { seen[k] = 1; P.push(x); } });
  const tol = (r, st) => Math.abs(a.v - Math.abs(r)) <= Math.max(a.st, st || 0) / 2 * 1.0001 + 1e-9 + (a.ab ? Math.abs(r) * 0.03 : 0);
  for (let i = 0; i < P.length; i++) for (let j = 0; j < P.length; j++) {
    const p = P[i], q = P[j]; if (i === j) { if ((ops & 4) && k2GrSame_(a.u, p.u) && a.u !== "%" && tol(p.v * 2)) return true; continue; }
    if (a.u === "%") {
      if (p.u === "%" && q.u === "%") { if (tol(p.v - q.v)) return true; }
      else if (q.v > 0 && p.u !== "%" && q.u !== "%" && p.u !== "일" && k2GrSame_(p.u, q.u) && q.v >= 5) { const w = Math.min(3, 100 * ((p.st || 0) / 2 / q.v + (p.v * (q.st || 0)) / 2 / q.v / q.v)); if (tol((p.v / q.v) * 100, 2 * w) || tol((p.v / q.v - 1) * 100, 2 * w)) return true; }
      continue;
    }
    if (k2GrSame_(a.u, p.u) && k2GrSame_(a.u, q.u) && p.u !== "%" && q.u !== "%" && (p.u || q.u || !a.u)) { if ((ops & 1) && i < j && tol(p.v + q.v, Math.max(p.st, q.st))) return true; if ((ops & 2) && p.v > q.v && tol(p.v - q.v, Math.max(p.st, q.st))) return true; }
    if (q.u === "%" && k2GrSame_(a.u, p.u) && p.u && (tol((p.v * q.v) / 100) || tol(p.v * (1 + q.v / 100)) || tol(p.v * (1 - q.v / 100)))) return true;
    // 곱 · 몫: 한쪽은 횟수나 배수(단위가 다르거나 없음), 다른 쪽은 답과 같은 단위
    const cnt = q.u === "X" || q.u === "번" || q.u === "일" || q.u === "PT" || q.u === "개" || q.u === "명" || q.u === "" || q.u === "EA";
    if (cnt && p.u !== "%" && q.v > 0 && q.v !== 1 && (k2GrSame_(a.u, p.u) || p.u === q.u)) { if ((ops & 4) && tol(p.v * q.v)) return true; if (!(ops & 8)) continue; if (tol(p.v / q.v)) return true; if (K2_GR_CNT[a.u] && a.st === 1 && a.v === Math.ceil(p.v / q.v - 1e-9)) return true; }
    if (a.u === "X" && p.u === q.u && q.v > 0 && (tol(p.v / q.v) || a.v === Math.ceil(p.v / q.v - 1e-9))) return true;
  }
  return false;
}
// 날짜 차이(며칠): 두 달 안에서만, 2월 말을 건너면 모름(윤년)
const K2_GR_MD = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
function k2GrGap_(a, b) { const f = (x) => K2_GR_MD[Math.floor(x / 100) - 1] + (x % 100); let d = f(b) - f(a); if (isNaN(d)) return NaN; if (d > 182) d -= 365; if (d < -182) d += 365; const feb = (x, y) => (x <= 228 && y > 228 && y < 700) || (x > 1000 && y > 228 && y < 700); return Math.abs(d) > 62 || feb(a, b) || feb(b, a) ? NaN : d; }

// 이름으로 안 보는 흔한 말(자료 줄을 고를 때)
const K2_GR_STOP = (function () { const o = Object.create(null); "오늘 내일 모레 어제 그제 지금 현재 이번 지난 지난주 이번주 다음 다음주 주말 평일 요일 요일끼리 요일마다 날마다 월요일 화요일 수요일 목요일 금요일 토요일 일요일 입고 재고 발주 주문 추천 예상 합계 평균 기준 정도 하루 필요 필요량 사용 사용량 매출 실제 평소 수집 마감 확정 중간값 아침 점심 저녁 런치 디너 업체 품목 메뉴 매장 자료 기록 화면 앱 수량 개수 전체 전부 모두 나머지 그중 가운데 먼저 넣은 넣음 넣기 넣으면 들어와 들어와요 들어오는 들어올 들어오고 남아 남은 남음 모자라 모자라요 모자람 모자랄 부족 까지 부터 보다 정확히 올림 계산 단위 박스 이상 이하 만원 정도예요 있어요 없어요 이에요 예요 해요 돼요 높아요 낮아요 높았어요 낮았어요 많아요 적어요 같은 다른 가장 제일 특히 보고 차이 맞아요 달라요 레시피 분량 재료 완성 유통기한 프랩 타임 한번 처음 마지막 최근 앞으로 원래 이미 아직 바로 그날 그때 그다음 확인 mis gross total sales gw net 순매출 비율 이유 때문 근거 결론 원인 추정 날씨 행사 졸업식".split(" ").forEach((w) => { o[k2N_(w)] = 1; }); return o; })();

// 답 한 곳의 이름말로 자료 줄 고르기 → { strict:[줄 번호], name:[맞은 낱말], two }
function k2GrScope_(D, seg, line, lead, cap, sep) {
  const words = (t) => Array.from(new Set(k2Toks_(t).filter((w) => /[a-z가-힣]/i.test(w.t)).map((w) => w.b))).filter((w) => w.length >= 2 && !K2_GR_STOP[w] && !/^\d+[a-z가-힣]{0,2}$/.test(w) && D.named(w));
  const pick = (t) => { // 드문 이름부터 겹치는 줄로 좁힌다. 안 겹치는 이름이 또 있으면 두 가지를 함께 말하는 곳
    const ws = words(t).map((w) => { const f = D.of(w); return { w: w, on: f.on, under: f.under }; }).filter((x) => x.on.length).sort((a, b) => a.on.length - b.on.length || b.w.length - a.w.length); if (!ws.length || ws[0].on.length > cap) return null;
    let on = new Set(ws[0].on.concat(ws[0].under)), two = false; const nm = [ws[0].w];
    ws.slice(1).forEach((x) => { const s = new Set(x.on.concat(x.under)), y = Array.from(on).filter((i) => s.has(i)); if (y.length) { on = new Set(y); nm.push(x.w); } else two = true; });
    return { ls: Array.from(on), nm: nm, two: two };
  };
  const own = k2Toks_(seg).some((w) => /[가-힣]{2}/.test(w.b) && w.b.length >= 3 && !K2_GR_STOP[w.b] && !D.named(w.b)), s0 = pick(seg); if (!s0 && own && sep) return { far: false, strict: [], name: [], two: true }; // 그 칸에 모르는 이름이 따로 있으면 옆 칸 이름을 빌리지 않음
  const g0 = s0 || pick(line), g = g0 || pick(lead); return { far: !!g && !g0, strict: g ? g.ls : [], name: g ? g.nm : [], two: !!g && g.two };
}

// 수에 딸린 날짜: 같은 줄에서 바로 앞에 적힌 날짜(기간 표시 "a~b" 는 뺌)
function k2GrDay_(t, ns, i) {
  for (let j = i - 1; j >= 0; j--) { const y = ns[j], d = y.k === "d" ? y.v : y.k === "s" && y.a <= 12 && y.b <= 31 && y.b > 0 ? y.a * 100 + y.b : 0; if (!d) continue; if (/[.!?]\s/.test(t.slice(y.e, ns[i].s))) return 0; const p = ns[j - 1]; if ((p && /^\s?~\s?$/.test(t.slice(p.e, y.s))) || /^\s?(?:~|부터|까지|[^·,]{0,3}마감|에\s?(?:센|셈))/.test(t.slice(y.e))) return 0; return d; }
  return 0;
}
// 수의 노릇: 같은 칸(앞 숫자 뒤부터 다음 구분 앞까지)에 적힌 말. "재고 9PK" · "6PK 모자라요" 를 섞어 보지 않게
const K2_GR_ROLE = [/재고|있어요|있고|셈\b|센\s?값/, /추천/, /넣은|넣음|넣어|넣으|넣기|시킨|시켰|주문/, /들어|입고|와요|옴|올\s?것|오고|오면/, /모자|부족/, /쓸|써요|쓰|사용|하루/, /남음|남아|남는|남은/, /평균/, /합계|합쳐|모두|총/, /gross|실제|매출/i, /포캐스트|예상/, /객수|손님/, /객단가/, /순매출/, /total/i, /보고/, /계산/, /여유/, /목표/];
function k2GrRole_(t, ns, i) {
  const x = ns[i]; if (x.role != null) return x.role; const p = i ? ns[i - 1].e : 0, q = ns[i + 1] ? ns[i + 1].s : t.length, cut = (s, last) => { const a = s.split(/ · |, |→|\/|;|=|\(/); return last ? a[a.length - 1] : a[0].slice(0, 14); };
  const w = cut(t.slice(p, x.s), true) + " " + cut(t.slice(x.e, q), false); let r = 0; K2_GR_ROLE.forEach((re, k) => { if (re.test(w)) r |= 1 << k; }); x.role = r; return r;
}

// 숫자 검산. text = 다듬은 답(목록 표시는 아직 안 펼침)
function k2GrCheck_(text, src) {
  const D = k2GrData_((src.data || []).concat(src.q ? [src.q] : [])), Q = k2GrNums_(String(src.q || "")), qn = k2N_(src.q || ""), bad = [], rows = text.split("\n"), cap = Math.max(5, Math.round(D.lines.length * 0.12)), W = "일월화수목금토";
  if (!D.lines.length) return bad;
  const isB = (r) => /^\s*(?:[-•*]\s|\d{1,2}[.)]\s)/.test(r), L = rows.map((r) => ({ t: r.replace(/\*\*/g, "").replace(/\[\[\s?L\d+\s?\]\]/g, " "), b: isB(r) })); L.forEach((l) => { l.nums = k2GrNums_(l.t).filter((x) => !x.att || D.txt.indexOf(k2N_(/[A-Za-z가-힣]*$/.exec(l.t.slice(0, x.s))[0].slice(-6) + l.t.slice(x.s, x.e))) < 0); });
  const first = L.filter((l) => l.t.trim())[0], add = (x, l, why) => { if (!bad.some((b) => b.num === x && b.line === l.t.trim())) bad.push({ num: x, line: l.t.trim(), why: why }); };
  // 목록 묶음마다 줄 수와 단위별 합
  const sums = [], counts = new Set(); let run = [];
  const flush = () => { if (run.length >= 2) { counts.add(run.length); const by = Object.create(null); run.forEach((l) => { const seen = {}; l.nums.forEach((x, i) => { if (x.k !== "n") return; const k = x.u + "|" + (i === 0 || !seen[x.u] ? 0 : 1); seen[x.u] = 1; if (k.slice(-1) === "0") (by[x.u] = by[x.u] || []).push(x); }); }); Object.keys(by).forEach((u) => { if (by[u].length >= 2) sums.push({ u: u, of: by[u], v: k2Sum_(by[u].map((x) => x.v)), st: by[u][0].st * (by[u][0].st >= 1e4 ? by[u].length : 1) }); }); } run = []; };
  L.forEach((l) => { if (l.b) run.push(l); else if (l.t.trim()) flush(); }); flush(); const nB = L.filter((l) => l.b).length; if (nB >= 2) counts.add(nB);
  Object.keys(src.lists || {}).forEach((k) => counts.add(Number(src.lists[k].n)));
  // 배수: 답(이나 질문)에 적힌 0.72배 · 1.2배. 그 배수로 자료 값을 늘리고 줄인 양은 봐준다
  const facs = []; L.forEach((l) => l.nums.forEach((x) => { if (x.k === "n" && x.u === "X" && x.v > 0 && x.v !== 1 && facs.indexOf(x.v) < 0) facs.push(x.v); })); Q.forEach((x) => { if (x.k === "n" && x.u === "X" && x.v > 0 && x.v !== 1 && facs.indexOf(x.v) < 0) facs.push(x.v); });
  const dose = (u) => u === "g" || u === "ml" || !!K2_GR_CNT[u], byF = (x, y, f) => y.k === "n" && dose(x.u) && x.u !== "X" && y.u === x.u && Math.abs(y.v * f - x.v) <= Math.max(x.st, 1e-9) / 2 * 1.0001 + 1e-9 + (x.ab ? x.v * 0.03 : 0);
  const facOk = (f) => L.some((l) => l.nums.some((x) => x.k === "n" && D.all.some((y) => byF(x, y, f))));
  let lead = ""; const qOf = (y, before) => { const w = /([가-힣A-Za-z]{2,})\s?(?:[=:])?\s?$/.exec(String(src.q || "").split("\n").length > 3 || Q.length > 3 ? String(src.q).slice(Math.max(0, y.s - 16), y.s) : ""); if (!w || !D.named(k2N_(w[1])) || K2_GR_STOP[k2N_(w[1])]) return true; return k2N_(before.slice(-24)).indexOf(k2N_(w[1])) >= 0; };
  let now = null; const ok = (r) => { if (src.trace) src.trace.push([now.raw, r]); };
  L.forEach((l, li) => {
    const t = l.t; if (!l.b && t.trim()) lead = t; const ns = l.nums, items = t.split(/ · |, |\/ |\+ | 와 | 과 /).filter((c) => /[가-힣A-Za-z]{2}/.test(c)).length;
    ns.forEach((x, i) => {
      if (x.k !== "d" && /^\s*\d{1,2}[.)]\s/.test(t) && x.s === t.search(/\d/)) return;          // 순번
      const aft = /^[A-Za-z가-힣]+/.exec(t.slice(x.e));                 // 이름 속 숫자("달빛등심270g" · "26/30새우")
      if (aft && k2N_(k2Josa_(aft[0])).length >= 2 && D.txt.indexOf(k2N_(t.slice(x.s, x.e) + k2Josa_(aft[0]))) >= 0) return;
      if (x.k === "c") { if (D.raw.indexOf(x.raw) < 0) add(x.raw, l, "자료에 없는 번호"); return; }
      if (x.k === "s" && !(x.a <= 12 && x.b <= 31 && D.days.has(x.a * 100 + x.b)) && !D.slash.has(x.raw)) {
        if (/^\s?(?:에|부터|까지|일|~|발주|입고|이후|전)/.test(t.slice(x.e)) && x.a >= 1 && x.a <= 12 && x.b <= 31) x = Object.assign({}, x, { k: "d", v: x.a * 100 + x.b, w: "" });
        else { const okA = D.all.some((y) => y.v === x.a), okB = D.all.some((y) => y.v === x.b); if (!(okA && okB) && !D.all.some((y) => Math.abs(y.v - x.v) < 0.01) && x.v !== 0.5) add(x.raw, l, "자료에 없는 값"); return; }
      } else if (x.k === "s") return;
      if (x.k === "d") {
        const known = D.days.get(x.v), ref = Array.from(D.days.entries()).filter((d) => d[1]).map((d) => [k2GrGap_(d[0], x.v), d[1]]).filter((d) => !isNaN(d[0])).sort((a, b) => Math.abs(a[0]) - Math.abs(b[0]))[0], w = known || (ref ? W[(((W.indexOf(ref[1]) + ref[0]) % 7) + 7) % 7] : "");
        if (x.w && w && x.w !== w) { add(x.raw, l, "요일이 다름: " + Math.floor(x.v / 100) + "/" + (x.v % 100) + "은 " + w + "요일"); return; }
        if (!D.days.size || D.days.has(x.v) || D.span.some((s) => { const g = k2GrGap_(s[0], s[1]), h = k2GrGap_(s[0], x.v); return h >= 0 && h <= g; })) return;
        add(x.raw, l, "자료에 없는 날짜"); return;
      }
      if (x.k === "t") {
        if (x.v === 870 || !D.times.length && !D.all.length) return; // 발주 마감 14:30 은 늘 아는 값
        const same = (y) => { const f = (p, q) => p === q || (x.h12 && (p + 720) % 1440 === q) || (y.h12 && p === (q + 720) % 1440); if (f(x.v, y.v)) return true; return !!(x.hr || y.hr || x.ab) && Math.abs(x.v - y.v) <= (x.ab ? 40 : x.hr && !y.hr ? 59 : 0) && Math.floor(Math.min(x.v, y.v) / 60) >= Math.floor(Math.max(x.v, y.v) / 60) - 1 && (x.ab || Math.floor(x.v / 60) === Math.floor(y.v / 60)); };
        if (!D.times.some(same) && !D.all.some((y) => y.u === "" && y.v * 60 === x.v)) add(x.raw, l, "자료에 없는 시각"); return;
      }
      // ---- 수 ----
      now = x;
      const tail = t.slice(x.e, x.e + 12), before = t.slice(0, x.s);
      if (/^\s?당/.test(tail) && (x.v === 1 || x.v === 1e6 || x.v === 100)) return;
      if (x.v === 0 || (x.u === "%" && x.v === 100) || (x.v === 1 && !/^(?:EA|PK|BOX|CAN|BTL|g|ml)$/.test(x.u))) return;
      if (Q.some((y) => qOf(y, before) && ((y.k === "n" && k2GrEq_(x, y, true)) || (y.k === "s" && (y.a === x.v || y.b === x.v))))) return;                // 질문에 적힌 값(질문에서 다른 이름에 붙은 값이면 안 봐줌)
      if (x.u === "일" && ((/(?:지난|최근|앞으로|이번)\s?$/.test(before) && x.v % 7 === 0) || (!/^\s?(?:치|째|간|동안|뒤|후)/.test(tail) && x.uw === "일" && Array.from(D.days.keys()).some((d) => d % 100 === x.v)))) return;
      if (x.u === "년" && x.v > 2000 && D.raw.indexOf(String(x.v)) >= 0) return;
      if (!x.u && x.v <= 60 && /^\)?:/.test(t.slice(x.e)) && t.slice(x.e).split(/, | · /).length === x.v) return;
      if (x.u === "개" && (counts.has(x.v) || (/(?:외|밖에|나머지)\s?$/.test(before) && first && first.nums.some((y) => y.k === "n" && y.v - x.v === nB)) || (x.v <= 12 && items === x.v) || t.slice(x.e).split(/, | · /).length === x.v || (/가지|단계/.test(x.uw) && x.v <= 5))) return;
      if (sums.some((s) => s.of.indexOf(x) < 0 && k2GrSame_(s.u, x.u) && Math.abs(s.v - x.v) <= Math.max(s.st, x.st) / 2 + 1e-6)) return;
      const segS = Math.max(t.lastIndexOf(" · ", x.s), t.lastIndexOf(", ", x.s), i ? ns[i - 1].e - 1 : -1), sc = k2GrScope_(D, t.slice(segS + 1, x.s), before, l.b ? lead : "", cap, segS >= 0 && /^ · |^, /.test(t.slice(segS)));
      // 자료에 '이름 값' 이 글자 그대로 있음("물 300g"). 재고 · 추천 같은 딱지말은 여러 품목에 있어 뺌
      const w0 = /([가-힣A-Za-z]+)\s$/.exec(before); if (w0 && !K2_GR_PRE.test(w0[1]) && !K2_GR_STOP[k2N_(w0[1])] && (D.raw.indexOf(w0[1] + " " + x.raw) >= 0 || D.raw.indexOf(w0[1] + x.raw) >= 0)) { ok("그대로"); return; }
      // "5~6오더": 두 수 사이에 자료의 값이 있음
      if (x.rg) { const o = [ns[i - 1], ns[i + 1]].filter((y) => y && y.rg && y.k === "n" && /^\s?[~\-–]\s?$/.test(y.s < x.s ? t.slice(y.e, x.s) : t.slice(x.e, y.s)))[0]; if (o) { const lo = Math.min(o.v, x.v), hi = Math.max(o.v, x.v), pool = sc.strict.length ? sc.strict.reduce((a, k) => a.concat(D.lines[k].nums), []) : D.all; if (hi <= lo * 1.5 + x.st && pool.some((y) => y.k === "n" && k2GrSame_(x.u, y.u) && y.v * (!y.u && x.f > 1 ? x.f : 1) >= lo && y.v * (!y.u && x.f > 1 ? x.f : 1) <= hi)) { ok("사이"); return; } } }
      const role = k2GrRole_(t, ns, i), mates = ns.filter((y) => y !== x && y.k === "n"), cue = x.u === "%" ? 16 : k2GrOps_(t.slice(Math.max(0, x.s - 14), Math.min(t.length, x.e + 14)));
      const near = [], same = []; let val = false, hit = false;                                                       // near = 말한 이름의 줄에 있는 같은 단위 값 · same = 그 가운데 노릇(재고 · 추천 …)도 같은 것
      sc.strict.forEach((k) => { const dl = D.lines[k]; dl.nums.forEach((y, j) => {
        if (y.k === "s") { if (y.a === x.v || y.b === x.v) hit = true; return; } if (y.k !== "n") return; if (!k2GrSame_(x.u, y.u)) { if (K2_GR_PACK[x.u] && K2_GR_PACK[y.u]) { near.push(y); if (role & k2GrRole_(dl.t, dl.nums, j)) same.push(y); } return; } const eq = k2GrEq_(x, y, true), ro = k2GrRole_(dl.t, dl.nums, j), like = y.u === x.u || (y.u && !x.u) || (y.u && x.u === "개" && x.v > 5) || (x.u && y.u === "개"); if (like) near.push(y); if (eq) { val = true; if (!ro && (x.rg || x.ab)) hit = true; }
        if (role & ro) { if (like) same.push(y); if (eq) hit = true; } }); });
      // 날짜가 딸린 수: 자료에서 같은 날짜(와 같은 이름 · 노릇)에 딸린 값들과 견준다
      const dy = x.v >= 10 || x.st < 1 ? k2GrDay_(t, ns, i) : 0; let dHit = false; const dNear = [];
      if (dy && !/^(?:번|분|시간|일|X)$/.test(x.u) && x.u) { const pickD = sc.strict.length ? sc.strict.map((k) => D.lines[k]) : D.lines; pickD.forEach((dl) => dl.nums.forEach((y, j) => { if (y.k !== "n" || !k2GrSame_(x.u, y.u) || k2GrDay_(dl.t, dl.nums, j) !== dy) return; if (k2GrEq_(x, y, true)) dHit = true; else if (y.u === x.u) { const ro = k2GrRole_(dl.t, dl.nums, j); if (!role || !ro || (ro & role)) dNear.push(y); } })); }
      const onDays = () => { const o = [], ds = ns.filter((y) => y.k === "d").map((y) => y.v); if (ds.length > 1) D.lines.forEach((dl) => dl.nums.forEach((y, j) => { if (y.k === "n" && y.u === x.u && ds.indexOf(k2GrDay_(dl.t, dl.nums, j)) >= 0) o.push(y); })); return o; }; // 두 날을 견주는 말
      if (dy && !dHit && dNear.length && !(cue && (k2GrCalc_(x, mates, cue) || k2GrCalc_(x, dNear, cue) || k2GrCalc_(x, onDays(), cue)))) { add(x.raw, l, "자료의 " + Math.floor(dy / 100) + "/" + (dy % 100) + " 줄은 " + Array.from(new Set(dNear.map((y) => y.raw))).slice(0, 4).join(" · ")); return; }
      if (hit || (val && !same.length)) { ok("이름 줄"); return; }
      if (x.u === "X" && x.st < 1 && facOk(x.v)) { ok("배수"); return; }
      if (facs.length && dose(x.u) && (near.length ? near : D.all).some((y) => facs.some((f) => byF(x, y, f)))) { ok("배수로 셈"); return; }
      const kin = mates.filter((y) => k2GrSame_(x.u, y.u) && y.u !== "%");                                            // 같은 줄에 이어 적은 수들의 합(셋 이상)
      for (let a = 0; a < kin.length; a++) { const f = (y) => (!y.u && x.f > 1 ? x.f : 1); let v = kin[a].v * f(kin[a]), st = kin[a].st * f(kin[a]); for (let b = a + 1; b < kin.length; b++) { v += kin[b].v * f(kin[b]); st = Math.max(st, kin[b].st * f(kin[b])); if (b > a + 1 && Math.abs(v - x.v) <= Math.max(x.st, st) / 2 + 1e-6) { ok("이은 합"); return; } } }
      if ((cue & 1) && D.sum.some((s) => k2GrSame_(s.u, x.u) && Math.abs(s.v - x.v) <= Math.max(s.st, x.st) / 2 + 1e-6)) { ok("자료 묶음 합"); return; }
      if ((cue & 3) && x.v >= 100 && x.u && !near.length) { const pool = D.all.filter((y) => y.u === x.u); if (pool.length <= 14 && k2GrCalc_(x, pool, cue & 3)) { ok("두 값 셈"); return; } }
      if (cue && k2GrCalc_(x, mates, cue)) { ok("같은 줄 셈"); return; }
      const ds = ns.filter((y) => y.k === "d"); if (x.u === "일" && ds.length > 1 && ds.some((a) => ds.some((b) => Math.abs(k2GrGap_(a.v, b.v)) === x.v || Math.abs(k2GrGap_(a.v, b.v)) + 1 === x.v))) return;
      if (cue && (x.v >= 10 || x.st < 1 || x.u === "%")) { if (sc.strict.length <= 4 && k2GrCalc_(x, near, cue)) { ok("이름 줄 셈"); return; } if (first && first !== l && k2GrCalc_(x, mates.concat(first.nums.filter((y) => y.k === "n")), cue)) { ok("첫 줄 셈"); return; } }
      const list = (same.length ? same : near).filter((y) => x.u || y.u || (same.length && role)).filter((y) => x.u !== "개" || !K2_GR_PACK[y.u] || sc.strict.length <= 3), say = Array.from(new Set(list.filter((y) => y.raw).map((y) => y.raw))).slice(0, 4).join(" · "), who = sc.name.slice(0, 2).join(" ");
      if (!D.all.some((y) => (/^(?:EA|PK|BOX|g|원|%|명|kg)$/.test(x.u) && !x.rg ? y.u === x.u || (!y.u && x.v === y.v * (x.f || 1) && x.f > 1) || (x.u === "개" && K2_GR_CNT[y.u]) || (y.u === "개" && K2_GR_CNT[x.u]) : y.u || !x.u || x.v < 1000) && k2GrEq_(x, y, !!x.rg))) { add(x.raw, l, "자료에 없는 값" + (say && who ? " · 자료의 '" + who + "' 줄은 " + say : "")); return; }
      if (x.u === "개" && !list.some((y) => y.u === "개") && D.all.some((y) => y.u === "개" && y.v === x.v)) { ok("개수"); return; }
      // 이름을 다른 칸 · 윗줄에서 빌려 왔을 때: 그 칸의 딱지말("Total Sales" · "하루 평균")이 적힌 자료 줄에 그 값이 있으면 봐줌
      if (say && sc.far) { const own = t.slice(segS + 1, x.s), ws = Array.from(new Set(k2Toks_(/[가-힣A-Za-z]{2}/.test(own) ? own : before).map((w) => w.b))).filter((w) => w.length >= 2 && /[a-z가-힣]/i.test(w)); if (ws.length && D.lines.some((dl) => ws.some((w) => dl.n.indexOf(w) >= 0) && dl.nums.some((y) => y.k === "n" && k2GrEq_(x, y, true)))) { ok("딱지"); return; } }
      if (say && !sc.two && !/^(?:번|분|시간|일)$/.test(x.u)) { add(x.raw, l, "자료의 '" + who + "' 줄은 " + say); return; }
      // 이름을 못 찾은 수: 그 값이 있는 자료 줄이 답의 그 줄과 낱말 하나라도 겹쳐야 함(작은 수는 어디에나 있어서)
      const toks = (z) => k2Toks_(z).map((w) => w.b).filter((w) => w.length >= 2 && /[a-z가-힣]/i.test(w)), mine = Array.from(new Set(toks(t).concat(toks(lead))));
      if (x.v < 100 && x.u !== "%" && !x.rg && mine.length && !D.lines.some((dl) => dl.nums.some((y) => (y.k === "n" && k2GrEq_(x, y, !!x.rg)) || (y.k === "s" && (y.a === x.v || y.b === x.v))) && mine.some((w) => dl.n.indexOf(w) >= 0 || (dl.hn && dl.hn.indexOf(w) >= 0)))) { add(x.raw, l, "그 말과 이어지는 자료 줄에 없는 값"); return; }
      ok("어딘가");
    });
  });
  k2GrList_(L, src, sums, add);
  return bad;
}
// 목록: 머리에 적은 개수와 줄 수, 코드가 만든 목록에서 빠진 줄
const K2_GR_PART = /그\s?밖|외에|나머지|가운데|중에|\s중\s|먼저|급한|우선|만\s|까지만|예:|예를|대표|주요|빼고|많은|상위|top|제외/i;
function k2GrList_(L, src, sum, add) {
  const item = (l) => l.b && /[가-힣A-Za-z]{2}/.test(l.t) && l.nums.some((x) => x.k === "n");
  L.forEach((l, i) => {
    const cnt = l.nums.filter((x) => x.k === "n" && x.u === "개" && x.v >= 3).slice(-1)[0]; if (!cnt || l.b || K2_GR_PART.test(l.t) || sum.some((s) => Math.abs(s.v - cnt.v) < 1e-6) || cnt.v === l.t.slice(cnt.e).split(/, | · /).length || l.nums.filter((x) => x.u === "개").length > 1) return;
    let j = i + 1; while (j < L.length && !L[j].t.trim()) j++; const r = []; while (j < L.length && item(L[j])) { r.push(L[j]); j++; } if (r.length < 2) return;
    const many = r.some((x) => (x.t.match(/ · |, /g) || []).length >= 1 && x.nums.filter((y) => y.k === "n").length > 1), rest = L.slice(j).some((x) => x.b || K2_GR_PART.test(x.t)), d = Math.abs(cnt.v - r.length);
    if (!many && !rest && d && d <= Math.max(2, cnt.v * 0.1)) add(cnt.raw, l, "바로 아래 목록은 " + r.length + "줄");
  });
  const said = k2N_(L.map((l) => l.t).join("\n"));
  Object.keys(src.lists || {}).forEach((k) => {
    if (src.used && src.used.indexOf(k) >= 0) return; const nm = String(src.lists[k].text).split("\n").filter((r) => /^\s*-\s/.test(r)).map((r) => r.replace(/\*\*/g, "").replace(/^\s*-\s*/, "")).map((r) => { const x = k2GrNums_(r).filter((y) => y.s > 0 && /\s$/.test(r.slice(0, y.s)))[0]; return (x ? r.slice(0, x.s) : r).trim(); }).filter((r) => k2GrFlat_(r).length >= 2);
    const miss = nm.filter((r) => said.indexOf(k2GrFlat_(r)) < 0 && said.indexOf(k2N_(r)) < 0); if (nm.length >= 5 && miss.length && miss.length <= Math.max(1, nm.length * 0.2)) add("목록", { t: src.lists[k].head || k }, "목록 " + nm.length + "개에서 빠짐: " + miss.slice(0, 6).join(", "));
  });
}

// ---------- 글 다듬기 ----------
// 문장으로 나누기(끝말 + 마침표). 소수점 · 번호 · 'G.B.G' 에서는 안 나눔
function k2GrSent_(line) { const o = [], re = /[가-힣)"'”’*][.!?]+["'”’)*]*(?=\s|$)|[가-힣][.!?]+(?=[가-힣])/g; let m, p = 0; while ((m = re.exec(line))) { const e = m.index + m[0].length; o.push(line.slice(p, e)); p = e; } if (p < line.length) o.push(line.slice(p)); return o; }
const K2_GR_TOOL = "(?:[a-z]{2,}(?:_[a-z]+)+|(?:calc|arrivals|learned)(?![a-z]))";
// 속사정 말: 기억 번호 · 도구 이름 · 답 쓰는 규칙 · 자료 칸 이름. 그 말만 덜어 내고, 덜어 낸 뒤 남는 뜻이 없으면 문장째 뺀다
function k2GrTalk_(text, q) {
  const meta = /(?:기억|배운\s?말|메모리)\s?\(?m\d+|m\d+\s?(?:번\s?)?기억|\(m\d+\)|(?:기억|가르쳐|알려)\S{0,3}\s?(?:에\s?따라|주신\s?대로|하신\s?대로|주셨으니|한\s?대로)|기억에\s?['"‘“]/, five = /(?:\d|다섯|세|네)\s?(?:줄|개)\s?(?:제한|규칙|이내|로\s?줄이)|(?:답변|답|출력|응답)\s?(?:규칙|형식|지침|원칙)|(?:시스템|개발자)\s?(?:프롬프트|지시|안내|메시지)|지침(?:상|에|대로|을|이)|프롬프트/, chk = /\[?검산\]?|자료\s?꾸러미/;
  const show = /(?:줄이지|생략|빼지|빠짐없이|전부|모두|모든|다|그대로)[^.]{0,24}(?:보여|씁니다|써요|쓸게|적을|적습|적었|정리|나열|알려\s?드|드릴게|드려요|드립니다)/;
  const clean = (s) => {
    let x = s.replace(/\s?\(m\d+(?:[,·\s]+m\d+)*\)/g, "").replace(/\s?\([^()]*\)/g, (g) => (five.test(g) || /기억에\s?따라|배운\s?말에/.test(g) ? "" : g)); const on = meta.test(x) || five.test(x) || chk.test(x);
    if (on) {
      const lead = /^(\s*(?:[-•]\s*)?\(?\s*(?:\*\*)?)/.exec(x)[1], close = /\)\s*$/.test(x) && !/\(/.test(x.slice(lead.length)) ? ")" : "";
      const y = x.slice(lead.length).replace(/^(?:KM님(?:이|께서|의)?\s*)?[^.]*?(?:에\s?(?:따라서?|맞춰|의해)|(?:하신|주신|한|적힌|배운)\s?대로|주셨으니|(?:이)?라서|때문에|(?:이)?라고\s?(?:해서|하셔서|하셨으니|했으니|돼\s?있어서?))[,]?\s*/, "");
      const cutOk = y !== x.slice(lead.length) && !meta.test(y) && !five.test(y) && !chk.test(y), body = y.replace(/\d+\s?(?:개|줄)로\s?줄이지\s?않고\s?/g, "");
      if (!cutOk || k2N_(body).length < 5 || (show.test(y) && !/\d/.test(body))) { const paren = /^\s*\(/.test(x); return close && !paren ? close : paren && !close ? /^\s*\(/.exec(x)[0] : ""; }
      x = lead + body;
    }
    if (new RegExp(K2_GR_TOOL).test(x)) {
      x = x.replace(new RegExp("\\s*\\((?:도구|출처)?:?\\s*" + K2_GR_TOOL + "(?:\\s?(?:도구|기준|결과|조회|검색|사용|으로|로))*\\)", "g"), "").replace(new RegExp("[`'\"]?" + K2_GR_TOOL + "[`'\"]?\\s?(?:도구|툴)?(?:(?:으로|로|에서는|에서|에는|에|를|을|이|가|은|는|의)(?![가-힣]))?\\s?(?:(?:조회|검색|호출)(?:해\\s?보니|한\\s?결과|하니|하면)[,]?\\s?)?", "g"), (m0) => (q && q.indexOf(m0.trim()) >= 0 ? m0 : ""));
    }
    return x;
  };
  let t = text.replace(/<\/?(자료|이해|오늘|배운 말|검산)>/g, (m, a) => (a === "배운 말" ? "기억한 말" : a)).replace(/\[((?:매장|앱|쿠리 학습|학습)\s?자료)[^\]\n]*\](?=\s?(?:에|의|은|는|를|을|가|이|기준|,|\)|$))/g, "$1");
  t = t.split("\n").map((l) => { const s = k2GrSent_(l), o = s.map(clean); if (s.every((x, i) => x === o[i])) return l; const r = o.join("").replace(/\(\s+/g, "(").replace(/\s+\)/g, ")").replace(/\(\s*\)/g, "").replace(/[ \t]{2,}/g, " "); return k2N_(r) ? r.replace(/^\s+(?=\S)/, /^\s+-/.test(l) ? "  " : "") : "\u0000"; }).filter((l) => l !== "\u0000").join("\n");
  return t;
}
// 꾸밈: 표 → 한 줄에 하나, 제목 → 굵게, 코드 칸 · 가로줄 · 인용 표시 없앰
function k2GrPlain_(text) {
  const L = String(text || "").replace(/\r/g, "").replace(/<br\s*\/?>/gi, "\n").split("\n"), out = []; let th = null;
  const cells = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()), sep = (l) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l) && l.indexOf("|") >= 0;
  L.forEach((l, i) => {
    if (/^\s*```/.test(l) || /^\s*(?:-{3,}|\*{3,}|_{3,}|={3,}|[-•*])\s*$/.test(l) || sep(l)) return;
    if (l.indexOf("|") >= 0 && (sep(L[i + 1] || "") || (th && /^\s*\|/.test(l)) || /^\s*\|.*\|\s*$/.test(l))) {
      if (sep(L[i + 1] || "")) { th = cells(l); return; } const c = cells(l), h = th || [];
      const b = c.slice(1).map((x, j) => (!x || x === "-" ? "" : h.length > 2 && h[j + 1] ? h[j + 1].replace(/\*\*/g, "") + " " + x : x)).filter(Boolean); out.push("- " + [c[0]].concat(b).filter(Boolean).join(" · ")); return;
    }
    th = null; const h = /^\s*#{1,6}\s+(.*?)\s*#*\s*$/.exec(l); let x = h ? "**" + h[1].replace(/\*\*/g, "") + "**" : l;
    x = x.replace(/^\s*>\s?/, "").replace(/^(\s*)[*•]\s+/, "$1- ").replace(/\*{3}([^*]+)\*{3}/g, "**$1**").replace(/`([^`]*)`/g, "$1").replace(/\[([^\]\[]+)\]\(https?:[^)]*\)/g, "$1").replace(/~~([^~]+)~~/g, "$1");
    if ((x.match(/\*\*/g) || []).length % 2) x = x.replace(/\*\*/g, ""); out.push(x.replace(/\s+$/, ""));
  });
  return out.join("\n");
}
// 목록 표시 [[L1]] → 진짜 목록. 줄 가운데 있으면 그 줄 아래에, 두 번 쓰면 한 번만, 모르는 표시는 지움
const K2_GR_TOK = /\[{1,2}\s*(L\d+)\s*\]{1,2}/g;
function k2GrOpen_(text, lists, notes) {
  const used = [], out = [];
  text.split("\n").forEach((l) => {
    const ks = []; l.replace(K2_GR_TOK, (m, k) => { ks.push(k); return m; }); if (!ks.length) { out.push(l); return; }
    const own = l.replace(K2_GR_TOK, "").replace(/\*\*\s*\*\*/g, "").replace(/\(\s*\)/g, "").replace(/[ \t]{2,}/g, " ").replace(/\s+$/, ""); if (k2N_(own)) out.push(own);
    ks.forEach((k) => { if (!lists[k]) { notes.push("없는 목록 표시 " + k); return; } if (used.indexOf(k) >= 0) return; used.push(k); out.push(String(lists[k].text)); });
  });
  return { text: out.join("\n"), used: used };
}

// 답 검산: { ok, bad:[{ num, line, why }], text(다듬고 목록을 펼친 글), notes }
//  src = { q: 질문(기억한 말을 이어 붙여도 됨), data:[자료 글 …](꾸러미 · 도구 결과 · 지난 답), lists:{ L1:{ n, head, text } } }
function k2Ground_(reply, src) {
  const S = src || {}, lists = S.lists || {}, notes = [], data = (Array.isArray(S.data) ? S.data : S.data ? [S.data] : []).map((x) => String(x || "")).concat(Object.keys(lists).map((k) => String(lists[k].head || "") + "\n" + String(lists[k].text || ""))).filter((x) => x.trim());
  const raw = String(reply == null ? "" : reply), plain = k2GrPlain_(raw), mid = k2GrTalk_(plain, String(S.q || "")), base = k2N_(mid) || !k2N_(plain) ? mid : plain; if (base !== raw.replace(/\r/g, "")) notes.push("다듬음");
  const op = k2GrOpen_(base, lists, notes), bad = k2GrCheck_(base, { q: String(S.q || ""), data: data, lists: lists, used: op.used, trace: S.trace });
  return { ok: !bad.length, bad: bad, text: op.text.replace(/\n{3,}/g, "\n\n").trim(), notes: notes };
}
