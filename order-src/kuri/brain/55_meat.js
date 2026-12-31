// ---- 쿠리 두뇌 · 미트카운트 (환산 규칙 읽기 · 하루 부위 수 · 붙여넣은 보고 읽기 · 대조와 까닭) ----
// 어느 메뉴가 어느 부위 몇 개인지(환산 규칙)는 매장 비밀이라 코드에 없다. 매장 규칙 글(E.core)과 가르친 말(E.mem)을 그때그때 읽는다.
// 하루 메뉴 줄과 이름 규칙은 62_menu.js 의 것(k2MenuDay_ · k2MenuLines_ · k2MenuKey_)을 쓴다.
const K2_MEAT_CUT = ["등심", "안심", "채끝", "우대갈비", "부채살"], K2_MEAT_NUM = "(?:\\d+\\s*\\/\\s*\\d+|\\d*\\.\\d+|\\d+|½|¼|반)";
const k2MeatX_ = (s) => { const t = String(s).replace(/\s/g, ""), p = t.split("/"); return t === "½" || t === "반" ? 0.5 : t === "¼" ? 0.25 : p.length === 2 ? Number(p[0]) / Number(p[1]) : Number(t); };
const k2MeatR_ = (v) => Math.round(v * 100) / 100; // 소수를 여러 번 더할 때 생기는 끝자리 지우기
const k2MeatEq_ = (a, b) => Math.abs(a - b) < 0.05;
const k2MeatUniq_ = (a) => a.filter((c, i) => a.indexOf(c) === i);
// 시트 키 부르기(이미 부른 것은 빼고). later = 다음 부르기에 얹기: 그날 자료와 규칙을 찾는 데 쓸 자료를 한 번에
function k2MeatNeed_(E, ks, later) {
  const S = k2Once_(E, "meatKeys", () => ({ got: new Set(), wait: [] })), n = k2MeatUniq_(S.wait.concat(ks)).filter((k) => !S.got.has(k)); S.wait = later ? n : [];
  if (!later && n.length) { n.forEach((k) => S.got.add(k)); E.kv.need(n); }
}

// ---------- 규칙 글 읽기 ----------
// 괄호 밖에서만 나누기: "달빛[+패밀리] × 1 + (별빛 + 구름) × 0.2" 을 "+" 로 → 두 조각
function k2MeatSplit_(s, re) {
  const out = []; let dep = 0, cur = "";
  for (const ch of String(s)) {
    if ("([{（［".indexOf(ch) >= 0) dep++; else if (")]}）］".indexOf(ch) >= 0) dep = Math.max(0, dep - 1);
    if (!dep && re.test(ch)) { out.push(cur); cur = ""; } else cur += ch;
  }
  return out.concat(cur).map((x) => x.trim()).filter(Boolean);
}
// 항 하나 → { m: 메뉴, x: 배수, ex: 배수가 적혀 있나 }: "솔숲 스테이크 × 0.4 (90g 사용)" · "0.4 × 솔숲 스테이크" · "솔숲 스테이크 2개" · "솔숲 스테이크"(= 1)
const K2_MEAT_T1 = new RegExp("^(.+?)\\s*[×xX*✕✖]\\s*(" + K2_MEAT_NUM + ")\\s*(?:개|ea|장|인분)?\\s*(?:[(（\\[].*)?$", "i"), K2_MEAT_T2 = new RegExp("^(" + K2_MEAT_NUM + ")\\s*(?:개|ea|장)?\\s*[×xX*✕✖]\\s*(.+)$", "i");
const K2_MEAT_T3 = new RegExp("^(.*[^\\d.\\s])\\s*(" + K2_MEAT_NUM + ")\\s*(?:개씩|개|ea|장|배)\\s*(?:[(（\\[].*)?$", "i");
function k2MeatTerm_(s) {
  const t = s.trim(), m = (x) => x.replace(/^["'“‘]+|["'”’]+$/g, "").trim(); let r;
  if ((r = K2_MEAT_T1.exec(t))) return { m: m(r[1]), x: k2MeatX_(r[2]), ex: true };
  if ((r = K2_MEAT_T2.exec(t))) return { m: m(r[2]), x: k2MeatX_(r[1]), ex: true };
  if ((r = K2_MEAT_T3.exec(t))) return { m: m(r[1]), x: k2MeatX_(r[2]), ex: true };
  return { m: m(t.replace(/\s*[(（][^)）]*(?:\d\s*(?:g|ea|개)|사용|나머지|제외|몫)[^)）]*[)）]\s*$/i, "")), x: 1, ex: false };
}
// "+" 로 나눈 조각 하나 → 항들. 묶음 "(별빛 · 구름 × 0.2 [40g])" 은 적힌 배수를 왼쪽이 물려받고, 묶음 밖 배수 "(별빛 · 구름) × 0.2" 도 된다
function k2MeatPiece_(s) {
  const g = /^[(（](.*)[)）]\s*(?:[×xX*✕✖]\s*([\d.\/½¼반]+)\s*(?:개|ea)?)?\s*(?:[,、].*)?$/i.exec(s.trim()), ts = k2MeatSplit_(g ? g[1] : s, /[·ㆍ・,、\/+]/).map(k2MeatTerm_);
  if (!g && (ts.length < 2 || !ts[ts.length - 1].ex)) return [k2MeatTerm_(k2MeatSplit_(s, /[,、]/)[0] || s)]; // 쉼표 뒤는 덧붙인 말
  let x = null; for (let i = ts.length - 1; i >= 0; i--) { if (ts[i].ex) x = ts[i].x; else if (x != null) { ts[i].x = x; ts[i].ex = true; } }
  const k = g && g[2] ? k2MeatX_(g[2]) : 1; ts.forEach((t) => { t.x *= k; if (g && g[2]) t.ex = true; });
  return ts;
}
// 글에서 환산 줄 모으기 → { rules:[{ cut, note, terms:[{ m, x }] }], round:[{ cut, from, to, x }], order:[부위 차례 · 적힌 보고 차례가 있으면 그대로], lock:[적힌 메뉴만 세라는 부위] }
//  '육류 … 환산' 같은 머리글이 있으면 그 문단만, 없으면 아는 부위 이름으로 시작하는 '부위 = …' 줄만 본다
function k2MeatRead_(text) {
  const src = String(text || "").replace(/\r/g, ""), out = { rules: [], round: [], order: [], lock: [] }; let body = src, said = [];
  const h = /(?:^|\n)[^\n\w가-힣]*(?:\[[^\]\n]*|#+[^\n]*|■[^\n]*)(?:육류|고기|피믹스|미트\s*카운트)[^\n]*(?:환산|규칙|기준|카운트)[^\n]*/.exec(src);
  if (h) { const s = h.index + h[0].length, e = src.slice(s).search(/\n\s*(?:\[[^\]\n]+\]|#+\s|■)/); body = (/\]/.test(h[0]) ? h[0].slice(h[0].indexOf("]") + 1) : "") + src.slice(s, e < 0 ? undefined : s + e); }
  body = body.replace(new RegExp("\\s*[-•*▪]?\\s*((?:" + K2_MEAT_CUT.join("|") + ")\\s*(?:[(（][^)）\\n]*[)）])?\\s*[=＝])", "g"), "\n$1"); // 줄바꿈이 사라진 글도 '부위 =' 앞에서 나눈다
  body.split("\n").forEach((ln) => {
    const m = /^[\s\-*•·▪]*(?:\d+[.)]\s*)?([가-힣A-Za-z][가-힣A-Za-z ]{0,11}?)\s*([(（][^)）]*[)）])?\s*[=＝]\s*(.+)$/.exec(ln);
    if (!m) { if (/보고|형식|순서|차례/.test(ln)) { const o = k2MeatUniq_(K2_MEAT_CUT.concat(out.rules.map((r) => r.cut))).filter((c) => ln.indexOf(c) >= 0).sort((a, b) => ln.indexOf(a) - ln.indexOf(b)); if (o.length > 2) said = o; } return; }
    const cut = m[1].trim(), known = K2_MEAT_CUT.indexOf(cut) >= 0; if (!h && !known) return; let rd = null;
    const rhs = m[3].replace(/[,;.]?\s*(\d*\.\d+)\s*(?:은|는|이면|→|->|=)\s*(\d+)\s*(?:로|으로|개로)?\s*(?:계산|침|친다|침다|셈|센다|올림|본다|봄|처리)?/, (x, a, b) => { rd = { from: Number(a), to: Number(b) }; return ""; }); // "0.8은 1로 계산"
    const ps = k2MeatSplit_(rhs, /[+＋]/).map(k2MeatPiece_), ts = ps.reduce((a, b) => a.concat(b), []).filter((t) => /[가-힣A-Za-z]{2}/.test(t.m) && t.x > 0 && t.x <= 5);
    if (!ts.length || (!known && !ts.some((t) => t.ex))) return; // '1팩 = 10오더' 같은 다른 셈은 규칙이 아님
    if (rd) out.round.push({ cut: cut, from: rd.from, to: rd.to, x: ps[ps.length - 1][0].x }); if (/제외|미포함|빼고|뺀|안\s*(?:세|셈|센)|만\s*(?:세|셈|센)/.test(m[3])) out.lock.push(cut);
    out.rules.push({ cut: cut, note: (m[2] || "").replace(/^[(（]|[)）]$/g, ""), terms: ts.map((t) => ({ m: t.m, x: k2MeatR_(t.x) })) });
  });
  const has = out.rules.map((r) => r.cut); out.order = k2MeatUniq_(said.filter((c) => has.indexOf(c) >= 0).concat(has));
  return out;
}

// ---------- 이름 견주기 ----------
// 이름 → 낱말들. 한글 · 영어로 섞어 부르는 흔한 주방 말은 같은 말로, 조사는 뗀다: "그믐휠렛은" → [그믐, filet]
const K2_MEAT_SYN = { 휠렛: "filet", 필렛: "filet", 필레: "filet", 휠레: "filet", fillet: "filet", 립: "ribs", 립스: "ribs", rib: "ribs", 슈림프: "shrimp", 쉬림프: "shrimp", 새우: "shrimp", 스테이크: "steak", 스텍: "steak", 스모키: "smoky", 갈릭: "garlic", 본: "bone", 치킨: "chicken", 크림: "cream", 스트립: "strip", 페퍼: "pepper", 샐러드: "salad", 파스타: "pasta", 라이스: "rice", 플래터: "platter" };
const K2_MEAT_CUTW = /(휠렛|필렛|필레|슈림프|쉬림프|스테이크|스모키|갈릭|치킨|크림|스트립|페퍼|샐러드|파스타|라이스|플래터)/, K2_MEAT_J = /(으로는|에서는|이랑은|에서|으로|에는|에도|이랑|하고|까지|부터|은|는|이|가|을|를|도|에|의|로|랑|과|와|만|씩)$/;
function k2MeatWs_(s, vocab) {
  const out = []; (String(s).toLowerCase().match(/[가-힣]+|[a-z]+|\d+/g) || []).forEach((x) => x.split(K2_MEAT_CUTW).forEach((w) => {
    const v = K2_MEAT_SYN[w] || w, z = w.replace(K2_MEAT_J, ""), y = K2_MEAT_SYN[z] || z; if (!v || /^(with|and|the)$/.test(v)) return;
    out.push(v !== w || !y || (vocab && vocab.has(v)) ? v : y !== z || z.length > 1 || (vocab && vocab.has(y)) ? y : v);
  }));
  return out;
}
const k2MeatIn_ = (a, b) => { let i = 0; b.forEach((w) => { if (i < a.length && w === a[i]) i++; }); return a.length > 0 && i === a.length; }; // a 의 낱말이 b 안에 차례대로 다 있나
const k2MeatName_ = (m) => ({ m: m, k: k2MenuKey_(m), p: k2MenuKey_(String(m).replace(/[(（][^)）]*[)）]?/g, " ")), ws: k2MeatWs_(k2MenuBase_(m).b) });
const K2_MEAT_VAR = /^(런치|디너|점심|저녁|단품|신규|평일|주말|리뉴얼|new)$/;
// 규칙 메뉴 t ↔ 판매 줄 w: 2 같은 이름 · 1 괄호말 · 낱말 표기 · 때(런치 등)만 다름 · 0 다름(한두 글자만 달라도 다른 메뉴일 수 있어 세지 않고 loose 로 알린다). 세트 · 이용권 · 펫 줄은 규칙에 그 이름 그대로 있을 때만
function k2MeatSame_(t, w) {
  if (t.k === w.k) return 2; if (w.kind !== "메뉴") return 0; const par = (x) => /[(（]/.test(x.m);
  return (t.p === w.p && !(par(t) && par(w))) || t.ws.join("") === w.ws.join("") || (k2MeatIn_(t.ws, w.ws) && w.ws.length > t.ws.length && w.ws.filter((x) => t.ws.indexOf(x) < 0).every((x) => K2_MEAT_VAR.test(x))) ? 1 : 0;
}
// 한 집안 메뉴인가: 앞 낱말이 같고 세 낱말 넘게 겹침("그믐 갈릭 본 스테이크 with Filet" ↔ "… with Ribs"). 같은 접시라 빠뜨리거나 함께 세기 쉽다
const k2MeatKin_ = (a, b) => { const x = k2MeatWs_(a), y = k2MeatWs_(b); return x[0] === y[0] && x.filter((w) => y.indexOf(w) >= 0).length > 2; };
const K2_MEAT_RE = /스테이크|steak|휠렛|필렛|filet|등심|안심|채끝|갈비|부채살|립아이|티본|토마호크|비프|한우/i, K2_MEAT_NO = /함박|햄버그|치킨\s*스테이크|chicken\s*steak|연어|두부/i; // 소 부위가 아닌 '스테이크'
const k2MeatIs_ = (w) => w.kind === "메뉴" && K2_MEAT_RE.test(w.m) && !K2_MEAT_NO.test(w.m);

// ---------- 가르친 말(기억) 얹기 ----------
//  "그믐 with Filet 1개 = 안심 1 + 우대갈비 1" · "우대갈비에 그믐 with Filet 도 넣어 세" · "우대갈비 = 그믐 with Filet + 그믐 with Ribs" · "바삭 립은 채끝 0.4로 센다" · "모두의 플래터는 미트카운트에서 빼"
//  센 말(세다 · 넣다 · = …)이 있으면 수가 없어도 1 로 보고, 약한 말(나가다 · 들어가다 · 둘 다 …)은 부위마다 수가 적혀 있을 때만. 재고 · 발주 이야기는 규칙이 아니다
const K2_MEAT_ACT = /[=＝]|[×✕✖*]\s*\d|\sx\s*\d|셈|셉|센|셀|세(?=[\s.,)]|$|고|요|야|면|줘|어|서|기|지|는)|카운트|환산|포함|넣|빼|뺀|뺌|제외|계산|(?:로|으로)\s*(?:친|침|쳐|봐|봄|본|잡)/i, K2_MEAT_ACT2 = /→|->|둘\s*다|모두|각각|나[가간감]|들어[가간감]|씩|\d\s*(?:개|ea)?\s*\+|\d\s*(?:개|ea)\s*(?:임|이다|이야|예요|입니다)?\s*$/i;
const K2_MEAT_NOT = /빼|뺀|뺌|제외|미포함|안\s*(?:세|셈|센|넣|들어)|(?:세|넣|포함하|들어가|계산하)지\s*(?:않|마|말)|아니(?:야|다|고|에요)|아님/, K2_MEAT_OFF = /재고|발주|주문|입고|해동|프랩|유통|보관|손질|포장|폐기|손실|품절|추천/;
const K2_MEAT_AS = /(?:으로|로|씩)\s*만?\s*(?:세|셈|센|셀|치|친|침|쳐|계산|보|본|봄|봐|잡|환산|카운트)/; // "0.4로 센다"
const K2_MEAT_STOP = /^(?:두|두종류|두가지|종류|가지|미트|카운트|미트카운트|환산식?|규칙|육류|피믹스|고기|부위|줄|둘|둘다|다|모두|전부|각각|각|같이|함께|한|개|개당|개씩|씩|당|접시|접시당|판매|메뉴|신메뉴|새|신규|때|항상|앞으로?|꼭|매장|우리|안|않|말|말고|지|이|그|저|및|도|로|만|줘|값|수|수량|기준|따로?|추가로?|더|또한?|역시|임|이제|km|kv|쿠리|피클|원래|실제로?|만큼|마다|오늘|내일|어제|그래서|그리고|그럼|pos|몫|것도?|걸로?|거|건|은|는|가|을|를|에|에도|에는|의|으로|과|와|랑|이랑|에서|이고|인데|이며|기존|누락|형식|보고)$/;
const K2_MEAT_VERB = /^(?:세|셈|센|셀|셉|넣|포함|계산|빼|뺀|뺄|뺌|제외|들어|나가|나간|나감|나온|나오|나올|팔|더하|더해|더한|더함|합|쓰|쓴|쓸|씀|써|사용|확인|정정|기억|환산|카운트|치|친|침|쳐|보|본|볼|봄|봐|하|해|한|함|할|있|없|되|된|될|됨|돼|맞|아니|아님|않)(?:다|어|아|고|기|면|는|은|서|야|요|줘|주|세|지|자|도|음|임|함|한|할|해|하|된|됨|되|돼|니|까|으|로|게|시|킴|켜|습|입|합|있|없|때|것|걸|간|감|가|갈|온|옴|오|리|린|릴|려|쳐|친|치|산|계|이|않|안|마|말|라|며|네|죠)*$/;
// 글 → 낱말 [{ t:"cut"|"num"|"eq"|"sep"|"w", v, s, e }]
function k2MeatLex_(s, cuts, vocab) {
  const out = [], re = /([가-힣]+|[a-z]+)|(\d+\s*\/\s*\d+|\d*\.\d+|\d+|½|¼)\s*(?:(kg|g|%|만|원|월|일|시|분)|개|ea|장|인분)?|([=＝→])|([+,·ㆍ:;"'“”‘’\[\]\/])/gi; let m;
  while ((m = re.exec(s))) {
    if (m[2]) { if (!m[3]) out.push({ t: "num", v: k2MeatX_(m[2]), s: m.index, e: re.lastIndex }); continue; }
    if (!m[1]) { out.push({ t: m[4] ? "eq" : "sep", v: m[0], s: m.index, e: re.lastIndex }); continue; }
    let at = m.index; m[1].split(K2_MEAT_CUTW).forEach((p) => {
      const c = cuts.find((x) => p.indexOf(x) === 0), j = p.replace(K2_MEAT_J, ""), one = /^(하나|한개)/.test(p);
      if (p) out.push({ t: c ? "cut" : one ? "num" : /^(과|와|랑|이랑|하고|및)$/.test(p) ? "sep" : "w", v: c || (one ? 1 : k2MeatWs_(p, vocab)[0] || ""), s: at, e: at + p.length });
      if (p !== j && /(과|와|랑|하고)$/.test(p) && !(vocab.has(p) || c)) out.push({ t: "sep", v: "", s: at + p.length, e: at + p.length }); at += p.length;
    });
  }
  out.forEach((x, i) => { if (x.t === "cut" && out[i + 1] && out[i + 1].v === "steak" && !s.slice(x.e, out[i + 1].s).trim() && s.slice(x.s, x.e) === x.v) x.t = "w"; }); // '안심 스테이크'의 안심은 메뉴 이름
  const stop = (v) => K2_MEAT_STOP.test(v) || K2_MEAT_VERB.test(v) || K2_MEAT_STOP.test(v.replace(K2_MEAT_J, "")); out.forEach((x) => { if (x.t === "w") x.stop = stop(x.v); });
  return out.filter((x) => x.t !== "w" || (x.v && (vocab.has(x.v) || !x.stop)));
}
// 낱말들 → 부위(C: 바로 뒤의 수 = 몇 개)와 메뉴(P: 이어진 낱말, 뒤의 수 = 몇 개 팔리면)의 차례
function k2MeatSeq_(t, L, menus, vocab) {
  const seq = [], all = (a, b) => a.every((w) => b.indexOf(w) >= 0), GAP = /^(?:으로|로|에도|에는|에|은|는|이|가|도|만|을|를|둘|다|모두|각각|전부|같이|함께|총|약)*$/; let ph = [];
  const num = (i, e) => { const n = L[i]; return !n || n.t !== "num" ? {} : GAP.test(t.slice(e, n.s).replace(/[\s:=＝×xX*]/g, "")) ? { c: n.v } : { odd: true }; };
  L.concat({ t: "end" }).forEach((x, i) => {
    if (x.t === "w") { ph.push(x); return; }
    if (ph.length) {
      const of = (v) => menus.filter((n) => all(v, n.ws) || (all(n.ws, v) && v.every((w) => n.ws.indexOf(w) >= 0 || K2_MEAT_VAR.test(w)))), core = ph.filter((y) => !y.stop).map((y) => y.v), e = ph[ph.length - 1].e; let ws = ph.map((y) => y.v), hit = of(ws);
      if (!hit.length && core.length < ws.length) { ws = core; hit = ws.length ? of(ws) : []; }
      const one = hit.length > 1 ? hit.filter((n) => all(n.ws, ws)) : hit; if (ws.length) seq.push({ t: "P", n: one.length === 1 ? one[0] : null, many: hit.length > 1 ? hit : null, ws: ws, known: ws.some((w) => vocab.has(w) && w !== "steak"), raw: t.slice(ph[0].s, e).replace(K2_MEAT_J, ""), c: x.t === "num" ? x.v : null, e: e, two: /^\s*(?:두|2)\s*(?:종류|가지)/.test(t.slice(e)) }); ph = [];
    }
    if (x.t === "cut") { const n = num(i + 1, x.e); seq.push({ t: "C", v: x.v, c: n.c == null ? null : n.c, odd: n.odd }); }
  });
  return seq;
}
// 규칙 줄들에 기억을 더한다(R.rules 를 고침). 메뉴가 하나로 또렷할 때만 쓰고(그 밖은 notes 에 남김), 늦게 배운 말이 이긴다
function k2MeatMem_(E, R) {
  const cuts = k2MeatUniq_(K2_MEAT_CUT.concat(R.rules.map((r) => r.cut))), menus = [], vocab = new Set();
  R.rules.forEach((r) => r.terms.forEach((t) => { const n = k2MeatName_(t.m); if (!menus.some((x) => x.k === n.k)) { menus.push(n); n.ws.forEach((w) => vocab.add(w)); } }));
  const set = (cut, n, x, t) => {
    let r = R.rules.find((y) => y.cut === cut); if (!r) R.rules.push((r = { cut: cut, note: "", terms: [] }));
    const o = r.terms.find((y) => k2MenuKey_(y.m) === n.k); if (!x) { r.terms = r.terms.filter((y) => y !== o); R.skip.push(n.ws); } else if (o) { o.x = x; o.from = "기억"; } else r.terms.push({ m: n.m, x: x, from: "기억", ws: n.like });
    R.mem.push({ t: t, cut: cut, m: n.m, x: x });
  };
  E.mem.filter((m) => m && m.t).sort((a, b) => k2At_(a.at) - k2At_(b.at)).forEach((m) => String(m.t).split(/[\n;]|\.\s+/).forEach((line) => {
    const t = line.replace(/미트\s*카운트[가-힣]*(?:\s*(?:때|시)(?:에|는|에는|마다)?(?=\s))?/g, " ").replace(/(\d+(?:\.\d+)?)\s*개?\s*(?:말고|이?\s*아니라)\s*(\d+(?:\.\d+)?)/g, "$2").trim(), no = K2_MEAT_NOT.exec(t), firm = K2_MEAT_ACT.test(t), half = /(?:^|[^\d.])0?\.\d/.test(t); if (!t || (!firm && !half && !K2_MEAT_ACT2.test(t)) || (K2_MEAT_OFF.test(t) && !/미트|카운트|환산/.test(line))) return;
    const L = k2MeatLex_(t, cuts, vocab), eq = L.some((x) => x.t === "eq"), say = (why, soft) => R.notes.push("기억 '" + (t.length > 60 ? t.slice(0, 60) + "…" : t) + "': " + why + (soft ? "" : " → 셈에 안 넣음"));
    const seq = k2MeatSeq_(t, L, menus, vocab), P = seq.filter((x) => x.t === "P"), C = seq.filter((x) => x.t === "C");
    if (!C.length && !no && P.length && P.every((x) => x.n && x.c > 0 && x.c <= 3 && (x.c < 1 || K2_MEAT_AS.test(t)))) { // 부위를 안 적은 배수 고치기: "구름 샐러드는 이제 0.4로 세" → 그 메뉴가 든 부위가 하나일 때만
      P.forEach((x) => { const at = R.rules.filter((r) => r.terms.some((y) => k2MenuKey_(y.m) === x.n.k)); if (at.length === 1) set(at[0].cut, x.n, x.c, t); else say("어느 부위의 셈인지 모름"); }); return;
    }
    if (!P.length || (!C.length && !no) || seq.some((x) => x.c > 3 || x.odd) || (!firm && C.some((x) => x.c == null))) return; // "그날 우대갈비 12개" 같은 지난 값 이야기는 규칙이 아니다
    if (no) { // 빼라는 말: 수 없이 메뉴만 나열했을 때만. 섞여 있으면 뜻을 알 수 없다
      if (eq || seq.some((x) => x.c != null) || P.some((x) => x.e > no.index + no[0].length)) { if (P.some((x) => x.known)) say("넣으라는 말과 빼라는 말이 섞여 있음"); return; }
      P.forEach((x) => { if (!x.n) { R.skip.push(x.ws); return; } (C.length ? C.map((c) => c.v) : R.rules.filter((r) => r.terms.some((y) => k2MenuKey_(y.m) === x.n.k)).map((r) => r.cut)).forEach((c) => set(c, x.n, 0, t)); }); return;
    }
    // "A 는 안심, B 는 등심" → (A, 안심) (B, 등심) · "우대갈비에 A 와 B" → (우대갈비, A B)
    const runs = []; seq.forEach((x) => { const l = runs[runs.length - 1]; if (l && l[0].t === x.t) l.push(x); else runs.push([x]); });
    for (let i = 0; i + 1 < runs.length; i += 2) {
      const first = runs[i][0].t, cs = first === "C" ? runs[i] : runs[i + 1], ps = first === "C" ? runs[i + 1] : runs[i]; for (let j = cs.length - 2; j >= 0; j--) if (cs[j].c == null) cs[j].c = cs[j + 1].c; // "안심 · 우대갈비 0.4개씩" → 둘 다 0.4
      const both = ps.length === 1 && cs.length === 1 && ps[0].many && ps[0].two ? ps[0] : null; if (both) { both.on = 1; both.many.forEach((n) => set(cs[0].v, n, 1, t)); continue; } // "우대갈비는 그믐 두 종류 다 센 합"
      const use = ps.filter((x) => x.n || (!x.many && (eq || (first === "P" && cs[0].c != null && x.ws.length > 1)) && x.raw.length > 2)); // 모르는 이름은 '메뉴 = 부위 수'로 또렷이 적었을 때만 새 메뉴로
      if (use.length && /만\s*(?:세|셈|센|넣|카운트|포함)/.test(t)) cs.forEach((c) => { const r = R.rules.find((y) => y.cut === c.v); R.lock.push(c.v); if (r) r.terms = []; });
      use.forEach((x) => { x.on = 1; if (!x.n && x.ws.filter((w) => vocab.has(w) && w !== "steak").length > 1) say("규칙에 없는 이름('" + x.raw + "')이라 새 메뉴로 봄", 1); cs.forEach((c) => set(c.v, x.n || Object.assign(k2MeatName_(x.raw), { like: x.ws }), k2MeatR_(c.c != null ? c.c / (x.c || 1) : x.c != null && (first === "C" || x.c < 1) ? x.c : 1), t)); });
    }
    const left = P.filter((x) => x.known && !x.on)[0]; if (left) say(left.many ? "메뉴가 여럿(" + left.many.map((n) => n.m).join(" / ") + ")이라 어느 것인지 모름" : "규칙에 없는 메뉴 이름");
  }));
}

// ---------- 오늘 쓸 규칙 ----------
// 이름 견주기에 쓸 모양(menus)과 이미 맞춰 본 이름(hit)을 붙인다
function k2MeatReady_(o) {
  const R = Object.assign({ ok: true, rec: [], past: [], menus: [], hit: new Map() }, o); R.order = k2MeatUniq_(o.order.concat(o.rules.map((r) => r.cut)));
  R.rules = o.rules.map((r) => Object.assign({}, r, { terms: r.terms.map((t) => { const k = k2MenuKey_(t.m); if (!R.menus.some((n) => n.k === k)) R.menus.push(Object.assign(k2MeatName_(t.m), { like: t.ws || null })); return Object.assign({ from: "" }, t, { k: k }); }) }));
  R.xs = k2MeatUniq_(R.rules.reduce((a, r) => a.concat(r.terms.map((t) => t.x)), [0.5, 1])); return R; // xs = 달리 세었을지 볼 배수: 규칙에 나온 것과 반 · 하나
}
const k2MeatPlus_ = (R, xs, from) => (xs.length ? k2MeatReady_(Object.assign({}, R, { menus: [], hit: new Map(), rules: R.rules.map((r) => Object.assign({}, r, { terms: r.terms.concat(xs.filter((x) => x.cut === r.cut).map((x) => ({ m: x.m, x: x.x, from: from }))) })) }, from === "보고" ? { past: xs } : { rec: xs })) : R);
// 규칙 글 → 가르친 말 → 레시피로 메운 빈틈 → 지난 보고에서 배운 것 차례로 얹는다. 앞의 것이 이긴다(단 지난 보고가 사흘 이상 안 센 레시피 몫은 뺀다)
// → { ok, rules:[{ cut, note, terms:[{ m, x, from: ""|"기억"|"레시피"|"보고" }] }], order:[부위 차례], round, mem:[쓴 기억 { t, cut, m, x }], rec:[레시피로 메운 것 { cut, m, x, ing }], past:[지난 보고에서 배운 것 { cut, m, x, n }], notes }
function k2MeatRule_(E) {
  return k2Once_(E, "meatRule", () => {
    let p = k2MeatRead_(E.core); if (!p.rules.length) E.chunks.some((c) => { if (c && c.x && /환산|미트\s*카운트|피믹스/.test(c.t + c.x)) p = k2MeatRead_("[" + (c.t || "") + "]\n" + c.x); return p.rules.length > 0; }); // 학습 조각은 크고 느려서 규칙 글에 없을 때만
    const o = { rules: p.rules, order: p.order, round: p.round, lock: p.lock, mem: [], skip: [], notes: [] }; k2MeatMem_(E, o);
    if (!o.rules.length) return { ok: false, why: "매장 환산 규칙을 찾지 못함(학습 자료의 육류 환산 문단)", rules: [], order: [], round: [], mem: [], rec: [], past: [], notes: o.notes };
    const id = (x) => x.cut + "|" + k2MenuKey_(x.m), R0 = k2MeatReady_(o), said = R0.mem.map(id), free = (x) => R0.lock.indexOf(x.cut) < 0 && said.indexOf(id(x)) < 0;
    const rec = k2MeatRec_(E, R0).filter(free), fit = k2MeatPast_(E, k2MeatPlus_(R0, rec, "레시피")).filter(free), no = fit.filter((x) => !x.x).map(id);
    return k2MeatPlus_(k2MeatPlus_(R0, rec.filter((x) => no.indexOf(id(x)) < 0), "레시피"), fit.filter((x) => x.x), "보고");
  });
}
const k2MeatSig_ = (R) => { const s = R.rules.map((r) => r.cut + r.terms.map((t) => t.m + t.x).join()).join(";"); let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 2147483647; return h; };
// 규칙 글의 빈틈을 레시피로 메우기 → [{ cut, m, x, ing }]. 규칙에 든 메뉴와 같은 고기 재료가 같은 양 들어가는데 그 부위에 빠진 메뉴를 같은 배수로 센다
//  예: 등심 줄에 '달빛 스테이크'만 있는데 '달빛 커리' 레시피에도 같은 등심 재료가 같은 양. 재료의 부위 = 재료 이름이나 그 재료가 이어진 품목 이름(map.ing)에 든 부위 이름
function k2MeatRec_(E, R) {
  const ms = E.kv.list("month.").filter((k) => /^month\.\d{4}-\d\d$/.test(k)).slice(-2);
  return k2Cached_(E, "k2meatR|" + k2MeatSig_(R) + "|" + ms.join(), 3600, () => {
    k2MeatNeed_(E, ["map", "customRecipes", "prepMap"].concat(ms)); const mp = k2Obj_(E, "map"), mm = mp.menu || {}, mi = mp.ing || {}, out = [], by = new Map(k2Recs_(E).filter((r) => r.kind === "line").map((r) => [r.name, r]));
    const cutOf = (n) => { const t = n + " " + (mi[n] || ""); return /닭|치킨|돼지|돈[가-힣]|포크|폭립/.test(t) ? "" : R.order.find((c) => t.indexOf(c) >= 0); };
    const L = Object.keys(mm).filter((m) => by.has(mm[m])).map((m) => { const w = Object.assign(k2MeatName_(m), { kind: "메뉴" }), n = R.menus.find((x) => x.k === w.k) || R.menus.find((x) => k2MeatSame_(x, w)) || w; return { m: n.m, k: n.k, ing: by.get(mm[m]).ing.map((i) => ({ n: i.n, id: i.n + "|" + i.w + "|" + i.v, cut: cutOf(i.n) })) }; });
    R.rules.forEach((r) => {
      const X = {}, term = (l) => r.terms.find((t) => t.k === l.k); L.forEach((l) => { const t = term(l); if (t) l.ing.forEach((i) => { if (i.cut === r.cut) X[i.id] = X[i.id] && X[i.id] !== t.x ? -1 : t.x; }); }); // 같은 재료 · 양인데 배수가 엇갈리면 안 씀
      L.forEach((l) => { const i = term(l) ? null : l.ing.find((y) => y.cut === r.cut && X[y.id] > 0); if (i && !out.some((y) => y.cut === r.cut && y.m === l.m)) out.push({ cut: r.cut, m: l.m, x: X[i.id], ing: i.n }); });
    });
    return out;
  });
}
// 부위 이름들(이름 찾기가 질문마다 부르므로 규칙 글만 본다)
const k2MeatNames_ = (E) => k2Once_(E, "meatNames", () => { const o = k2MeatRead_(E.core).order; return o.length ? o : K2_MEAT_CUT.slice(); });
// 글이 미트카운트 보고인가: 부위 셋 넘게 수가 있고, 재고 · 발주 이야기가 아님
const k2MeatIsRep_ = (h) => h && h.r === "u" && h.t && /등심|안심|채끝/.test(h.t) && (/미트|카운트/.test(h.t) || !/남[았은아]|재고|입고|발주|주문|시켰|시켜|들어[와오올]|오더/.test(h.t));
// 지난 보고들(오래된 것부터). 이 질문의 앞 대화에 모자라면(새 대화) 시트에 남은 채팅에서도 찾는다
const k2MeatReps_ = (E) => k2Once_(E, "meatReps", () => {
  let h = E.hist.filter(k2MeatIsRep_); if (h.length < 2) { k2MeatNeed_(E, ["boardChat"]); h = h.concat((k2Obj_(E, "boardChat").msgs || []).filter((m) => k2MeatIsRep_(m) && k2At_(m.at) <= E.now && !h.some((x) => x.t === m.t))); }
  return h.sort((a, b) => k2At_(a.at) - k2At_(b.at));
});
// 여러 날을 한꺼번에 설명하는 '메뉴 하나'. use = { 날짜: { rep:{ 부위: 보고 수 }, C: k2MeatOf_ 결과 } } → [{ cut, m, x0: 지금 배수, x: 보고 쪽 배수, n: 어긋난 날 수, kin }]
//  어긋난 날(이틀 넘게)을 모두 딱 맞추면서 맞던 날을 안 깨는 것이 하나뿐일 때만. 한 집안 메뉴가 있으면 그것 먼저
function k2MeatFit_(R, use) {
  const out = []; R.rules.forEach((r) => {
    const ds = Object.keys(use).filter((d) => use[d].rep[r.cut] != null), cut = (d) => use[d].C.cuts.find((y) => y.cut === r.cut), gap = (d) => { const v = use[d].rep[r.cut], c = cut(d); return k2MeatEq_(v, c.raw) ? 0 : k2MeatR_(v - c.v); };
    const off = ds.filter((d) => !k2MeatEq_(gap(d), 0)), names = new Map(), ok = []; if (off.length < 2) return;
    off.forEach((d) => use[d].C.all.forEach((w, k) => { if (k2MeatIs_(w)) names.set(k, w.m); }));
    names.forEach((m, k) => {
      const p = off.map((d) => cut(d).parts.find((y) => y.k === k)).filter(Boolean)[0], x0 = p ? p.x : 0, kin = !p && r.terms.some((t) => k2MeatKin_(t.m, m));
      k2MeatUniq_([0, 2].concat(R.xs)).forEach((x) => { if (x !== x0 && ds.every((d) => k2MeatEq_(gap(d), (use[d].C.all.get(k) || { q: 0 }).q * (x - x0)))) ok.push({ cut: r.cut, m: m, x0: x0, x: x, n: off.length, kin: kin && x === 1 }); });
    });
    const kin = ok.filter((y) => y.kin), pick = kin.length ? kin : ok; if (pick.length === 1) out.push(pick[0]);
  });
  return out;
}
const k2MeatFirm_ = (f) => f.kin || f.n > 2; // 우연이 아니라고 볼 만한가: 한 집안 메뉴면 이틀, 아니면 사흘
// 지난 보고에서 배우기: 규칙 글엔 없지만 매장이 늘 그렇게 세어 온 메뉴 → [{ cut, m, x, n: 맞은 날 수 }] (x 0 = 매장은 안 세는 것 → 레시피로 메운 몫이면 뺀다). 규칙 글과 배수만 다른 것은 배우지 않는다. 같은 수집본으로 견줄 수 있는 날만 본다
//  규칙 글이 바뀌거나 보고가 더 쌓이면 다시 셈하도록 캐시 이름에 둘 다 넣는다
function k2MeatPast_(E, R) {
  const reps = []; k2MeatReps_(E).forEach((h) => k2MeatParse_(h.t, E, k2At_(h.at)).forEach((x) => { if (x.d && !x.guess && x.d <= E.today && Object.keys(x.vals).length > 2) reps.push(Object.assign(x, { got: k2At_(h.at) })); }));
  if (reps.length < 2) return []; const list = reps.sort((a, b) => b.got - a.got).slice(0, 20);
  return k2Cached_(E, "k2meat|" + k2MeatSig_(R) + "|" + list[0].got + "|" + reps.length, 21600, () => {
    const use = {}; k2MeatNeed_(E, k2MenuKeys_(E, k2MeatUniq_(list.map((x) => x.d))));
    list.forEach((x) => { if (use[x.d]) return; const D = k2MenuDay_(E, x.d); if (D.ok && !D.part && !D.old && D.at && D.at <= (x.at ? x.at + 6e4 : x.got)) use[x.d] = { rep: x.vals, C: k2MeatOf_(E, R, D.rows) }; }); // 보고 뒤에 다시 받은 자료는 늦은 판매가 섞여 못 견줌. 같은 날은 늦게 온 보고(정정)가 이김
    return k2MeatFit_(R, use).filter((f) => (!f.x0 || !f.x) && k2MeatFirm_(f)).map((f) => ({ cut: f.cut, m: f.m, x: f.x, n: f.n }));
  });
}

// ---------- 하루 부위 수 ----------
// 하루 메뉴 줄 → 부위 수. 규칙의 메뉴 하나에만 또렷이 맞는 줄만 센다
//  → { cuts:[{ cut, note, v, raw(올림 전), parts:[{ m, k, c, q, x, v, from }] }], loose:[규칙에 없는 고기 메뉴 { m, q, near }], sets:[안 센 세트 · 이용권 줄 { m, q, s }], all: Map(이름 → { m, q, … }), notes }
function k2MeatOf_(E, R, rows) {
  const ws = new Map(), all = new Map(), hit = new Map(), left = [], notes = [];
  rows.forEach((r) => { const id = r.kind + "|" + r.k; let w = ws.get(id); if (!w) { ws.set(id, (w = { m: r.b, k: r.k, kind: r.kind, c: r.c, q: 0, s: new Set() })); if (!all.has(r.k) || r.kind === "메뉴") all.set(r.k, w); } w.q += r.q; if (r.s) w.s.add(r.s); });
  const name = (w) => k2Once_(E, "meatNm|" + w.kind + w.k, () => Object.assign(k2MeatName_(w.m), { k: w.k, kind: w.kind }));
  ws.forEach((w, id) => {
    if (!R.hit.has(id)) { let lv = 0, ks = []; R.menus.forEach((n) => { const s = n.like ? 0 : k2MeatSame_(n, name(w)); if (s > lv) { lv = s; ks = [n.k]; } else if (s && s === lv) ks.push(n.k); }); R.hit.set(id, ks.length === 1 ? ks[0] : ""); }
    const k = R.hit.get(id); if (k) hit.set(k, (hit.get(k) || []).concat(w)); else left.push(w);
  });
  // 가르친 말에만 나온 이름(줄여 부른 것): 낱말이 모두 든 메뉴가 그날 하나뿐일 때만
  R.menus.filter((n) => n.like && !hit.has(n.k)).forEach((n) => {
    const c = left.filter((w) => w.kind === "메뉴" && n.like.every((x) => name(w).ws.indexOf(x) >= 0));
    if (c.length === 1) { hit.set(n.k, c); left.splice(left.indexOf(c[0]), 1); } else if (c.length) notes.push("'" + n.m + "'에 맞는 메뉴가 여럿(" + c.map((w) => w.m).join(" / ") + ")이라 안 셈");
  });
  const cuts = R.order.map((cut) => {
    const r = R.rules.find((y) => y.cut === cut), parts = []; r.terms.forEach((t) => (hit.get(t.k) || []).forEach((w) => parts.push({ m: w.m, k: w.k, c: w.c, q: w.q, x: t.x, v: k2MeatR_(w.q * t.x), from: t.from, t: t.m })));
    const raw = k2MeatR_(k2Sum_(parts.map((y) => y.v))), rd = R.round.find((y) => y.cut === cut), few = rd ? k2MeatR_(k2Sum_(parts.filter((y) => y.x === rd.x).map((y) => y.v))) : 0; // '0.8은 1로' = 그 배수 묶음이 꼭 0.8 일 때
    return { cut: cut, note: r.note, v: rd && few === rd.from ? k2MeatR_(raw - few + rd.to) : raw, raw: raw, parts: parts.sort((x, y) => y.v - x.v) };
  });
  const near = (w) => { let b = "", s = 0.55; R.menus.forEach((n) => { const a = name(w).ws, c = n.ws.filter((x) => a.indexOf(x) >= 0).length / Math.max(n.ws.length, a.length); if (c > s) { s = c; b = n.m; } }); return b; };
  const skip = (w) => R.skip.some((x) => x.every((y) => name(w).ws.indexOf(y) >= 0)); // 세지 말라고 가르친 메뉴
  return { cuts: cuts, all: all, notes: notes, loose: left.filter((w) => k2MeatIs_(w) && !skip(w)).map((w) => ({ m: w.m, q: w.q, near: near(w) })), sets: left.filter((w) => w.kind === "세트" || w.kind === "쿠폰").map((w) => ({ m: w.m, q: w.q, s: w.s })) };
}
// 마감 수집 뒤 확정까지 늘어난 Gross(원). 모르면 null
function k2MeatGrow_(E, d) { const r = k2Rows_(E, "closeChk").concat([k2Obj_(E, "closeDay")]).filter((x) => x.day === d && k2V_(x.final) > 0)[0]; return r ? k2V_(r.final) - (k2V_(r.night) || k2V_(r.gross)) || 0 : null; }
// 하루 계산 (키를 먼저 불러온 뒤에 부른다)
function k2MeatDay_(E, d) {
  const R = k2MeatRule_(E), no = (why) => ({ ok: false, d: d, why: why }); if (!k2IsDay_(d)) return no("날짜를 모름"); if (!R.ok) return no(R.why); if (d > E.today) return no(k2Md_(d) + "은 아직 오지 않은 날");
  const D = k2MenuDay_(E, d); if (!D.ok) { const ks = E.kv.list("menuDay.").map((k) => k.slice(8)).filter((x) => x <= E.today); return no(k2Md_(d) + " 메뉴 판매 자료가 없음" + (d === E.today ? "(마감 수집은 21:11쯤)" : "") + (ks.length ? " · 가장 최근 자료 " + k2Md_(ks[ks.length - 1]) : "")); }
  const C = k2MeatOf_(E, R, D.rows), night = D.at > 0 && k2Ymd_(D.at) === d, grow = k2MeatGrow_(E, d), notes = C.notes.concat(R.notes);
  if (D.part) notes.unshift(D.src + "이라 영업이 끝나면 더 늘어남");
  if (night && !D.part && grow > 0) notes.push("마감 수집 뒤 확정까지 Gross 가 " + k2Num_(grow) + "원 늘었음 → 그만큼 늦은 판매가 빠져 있을 수 있음");
  if (D.old) notes.push("예전 POS 자료라 메뉴 이름이 규칙과 달라 빠진 것이 있을 수 있음");
  C.cuts.forEach((c) => { if (c.v !== c.raw) { const rd = R.round.find((y) => y.cut === c.cut); notes.push(k2J_(c.cut, "은는") + " 그대로 더하면 " + k2Q_(c.raw) + "인데 규칙대로 " + k2J_(rd.from, "을를") + " " + rd.to + "로 침"); } });
  return { ok: true, d: d, at: D.at, src: D.src, part: D.part, gross: D.gross, grow: grow, cuts: C.cuts, loose: C.loose, sets: C.sets, all: C.all, notes: notes.concat(k2MeatPlusTxt_(R, C.cuts)) };
}
// 규칙 글에 없는데 더한 메뉴와 그 근거 (그 메뉴가 팔린 때만)
const k2MeatBy_ = (x) => (x.n ? "지난 보고 " + x.n + "일이 모두 이렇게 셌음" : "레시피에 같은 고기 재료 '" + x.ing + "'" + k2J_(x.ing, "이가").slice(x.ing.length) + " 들어감");
const k2MeatPlusOf_ = (R, cuts) => R.rec.concat(R.past).filter((x) => cuts.some((y) => y.cut === x.cut && y.parts.some((z) => z.from && z.from !== "기억" && z.t === x.m)));
const k2MeatPlusTxt_ = (R, cuts) => k2MeatPlusOf_(R, cuts).map((x) => x.cut + "에 '" + x.m + "'도 " + (x.x === 1 ? "" : x.x + "로 ") + "셈: 규칙 글엔 없지만 " + k2MeatBy_(x));
const k2MeatPlusSay_ = (E, cuts) => k2MeatPlusOf_(k2MeatRule_(E), cuts).map((x) => x.cut + "에는 '" + x.m + "' " + k2Q_(k2Sum_(cuts.find((y) => y.cut === x.cut).parts.filter((z) => z.t === x.m).map((z) => z.q))) + "개도 넣었어요(규칙 글엔 없지만 " + k2MeatBy_(x) + ").");
// 그날 부위마다 몇 개 → { ok, d, at, src, part, gross, grow, cuts:[{ cut, v, raw, parts:[{ m, c, q, x, v }] }], loose, sets, notes }
function k2Meat_(E, d) { if (k2IsDay_(d) && d <= E.today) k2MeatLoad_(E, [d]); return k2MeatDay_(E, d); }
function k2MeatLoad_(E, ds) { k2MeatNeed_(E, k2MenuKeys_(E, ds).concat("closeChk", "boardChat"), 1); k2MeatRule_(E); k2MeatNeed_(E, []); }
// 여러 날 합 → { ok, from, to, days:[하루 결과], full(마감된 날 수 = 하루 평균을 낸 날), miss:[자료 없는 날], cuts:[{ cut, v, avg, raw, parts:[{ m, q, x, v, from }] }], loose, notes }
function k2MeatSum_(E, from, to) {
  if (!k2IsDay_(from) || !k2IsDay_(to)) return { ok: false, why: "날짜를 모름" }; let a = from < to ? from : to; const b = [from < to ? to : from, E.today].sort()[0], long = k2Diff_(a, b) >= K2_MENU_MAX;
  if (a > b) return { ok: false, why: k2Md_(a) + "은 아직 오지 않은 날" }; if (long) a = k2Add_(b, 1 - K2_MENU_MAX); const ds = k2Range_(a, b);
  k2MeatLoad_(E, ds); const all = ds.map((d) => k2MeatDay_(E, d)), got = all.filter((x) => x.ok); if (!got.length) return { ok: false, why: all[0].why };
  const done = got.filter((x) => !x.part), base = done.length ? done : got, old = got.filter((x) => k2MenuDay_(E, x.d).old), notes = got.filter((x) => x.part).map((x) => k2Md_(x.d) + "은 " + x.src), loose = new Map();
  const cuts = got[0].cuts.map((c, i) => {
    const P = new Map(), sum = (a, k) => k2MeatR_(k2Sum_(a.map((x) => x.cuts[i][k]))); got.forEach((x) => x.cuts[i].parts.forEach((y) => { const id = y.k + "|" + y.x, z = P.get(id); if (z) { z.q += y.q; z.v = k2MeatR_(z.v + y.v); } else P.set(id, Object.assign({}, y)); }));
    return { cut: c.cut, v: sum(got, "v"), avg: sum(base, "v") / base.length, raw: sum(got, "raw"), parts: Array.from(P.values()).sort((x, y) => y.v - x.v) };
  });
  got.forEach((x) => x.loose.forEach((y) => { const z = loose.get(y.m); if (z) z.q += y.q; else loose.set(y.m, Object.assign({}, y)); }));
  if (long) notes.unshift("기간이 길어 최근 " + K2_MENU_MAX + "일(" + k2Md_(a) + "부터)만 셈"); if (done.length && done.length < got.length) notes.push("하루 평균은 마감된 " + done.length + "일로 냄");
  if (old.length) notes.push(k2Md_(old[old.length - 1].d) + "까지 " + old.length + "일은 예전 POS 자료라 메뉴 이름이 규칙과 달라 적게 나올 수 있음");
  cuts.forEach((c) => { if (c.v !== c.raw) { const rd = k2MeatRule_(E).round.find((y) => y.cut === c.cut); notes.push(k2J_(c.cut, "은는") + " 그대로 더하면 " + k2Q_(c.raw) + "(하루마다 " + k2J_(rd.from, "을를") + " " + rd.to + "로 친 값의 합)"); } });
  return { ok: true, from: a, to: b, days: got, full: base.length, miss: all.filter((x) => !x.ok).map((x) => x.d), cuts: cuts, loose: Array.from(loose.values()), notes: notes.concat(k2MeatPlusTxt_(k2MeatRule_(E), cuts)) };
}

// ---------- 붙여넣은 보고 읽기 ----------
// 한 줄 속 날짜 → { days:[{ d, hm: 바로 뒤에 붙은 시각 }], range:{ from, to }|null, rest: 날짜를 지운 글 }
//  해가 없으면 base(글을 받은 날)에서 가장 가까운 지난 날. base 를 모르면 '3/9' · '어제' · 요일은 d = "". 새벽(night)의 '오늘'은 방금 마감한 날
function k2MeatDates_(s, base, night) {
  const out = [], p2 = (n) => String(n).padStart(2, "0"), W = "(?:\\s*\\([월화수목금토일]\\))?", T = "(?:[T\\s]+(\\d{1,2}:\\d\\d(?::\\d\\d)?))?", gone = (x) => "\u0001".repeat(x.length); let range = null, t = s;
  const mk = (y, m, d) => { const x = y + "-" + p2(m) + "-" + p2(d); return k2IsDay_(x) && k2Add_(x, 0) === x ? x : null; };
  const near = (m, d) => { if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null; if (!base) return ""; const y = Number(base.slice(0, 4)), x = mk(y, m, d); return x && x <= k2Add_(base, 1) ? x : mk(y - 1, m, d); };
  const eat = (re, f) => { t = t.replace(new RegExp(re, "g"), function (x) { const g = arguments, r = f(g); if (r == null) return x; out.push({ d: r.d == null ? r : r.d, hm: r.hm || "", s: g[g.length - 2] }); return gone(x); }); };
  t = t.replace(new RegExp("(?:(\\d{4})[-.\\/])?(\\d{1,2})[-.\\/월]\\s*(\\d{1,2})일?" + W + "\\s*[~∼–]\\s*(?:(\\d{4})[-.\\/])?(?:(\\d{1,2})[-.\\/월]\\s*)?(\\d{1,2})일?" + W + "(?![\\d.:])", "g"), (x, y, m, d, y2, m2, d2) => {
    const a = y ? mk(y, m, d) : near(Number(m), Number(d)), b = y || y2 ? mk(y2 || y, m2 || m, d2) : near(Number(m2 || m), Number(d2)); if (a == null || b == null || (a && b && a >= b)) return x; range = { from: a, to: b }; return gone(x); });
  eat("(\\d{4})\\s*[-.\\/년]\\s*(\\d{1,2})\\s*[-.\\/월]\\s*(\\d{1,2})(?:\\s*일)?" + W + T, (g) => { const d = mk(g[1], g[2], g[3]); return d && { d: d, hm: g[4] }; });
  eat("(^|[^\\d.\\/])(\\d{1,2})\\s*(?:\\/|월)\\s*(\\d{1,2})(?:\\s*일)?(?![\\d.]|\\s*\\/)" + W + T, (g) => { const d = near(Number(g[2]), Number(g[3])); return d == null ? null : { d: d, hm: g[4] }; });
  eat("(^\\s*[\\[(\\-*•]?\\s*)(\\d{1,2})[.-](\\d{1,2})(?=\\s*\\([월화수목금토일]\\)|\\s*(?:미트|마감|일일|\\]|$))", (g) => near(Number(g[2]), Number(g[3]))); // 점 날짜 "3.9" 는 줄머리에서만(수량 7.5 와 헷갈림)
  eat("(^|[^\\d])(\\d{1,2})일(?!\\s*(?:치|간|동안|째|전|뒤|후))" + W, (g) => { const n = Number(g[2]); if (!(n >= 1 && n <= 31)) return null; return base ? k2Range_(k2Add_(base, -61), base).filter((d) => Number(d.slice(8)) === n).pop() || null : ""; });
  eat("그저께|그제|어제|어젯밤|간밤|지난밤|오늘", (g) => (base ? k2Add_(base, /^그/.test(g[0]) ? -2 : g[0] === "오늘" && !night ? 0 : -1) : ""));
  eat("((?:지난|저번)\\s*주|전주)?\\s*([월화수목금토일])요일", (g) => { const w = K2_W.indexOf(g[2]); return !base ? "" : g[1] ? k2Add_(k2Mon_(base), ((w + 6) % 7) - 7) : k2Add_(base, -((k2Dow_(base) - w + 7) % 7)); });
  return { days: out.sort((x, y) => x.s - y.s), range: range, rest: t };
}
// 한 줄 속 부위 값 → { 부위: 수 }. 부위 바로 뒤의 수만 읽는다: 괄호 속 설명 · 메뉴 이름 속의 '안심' · 규격(330g · 330)은 값이 아님. order = 보고 차례
function k2MeatVals_(rest, order, cuts) {
  const W = {}, N = "(\\d+(?:\\.\\d+)?)", end = "(?!\\.?\\d|[:\\/]\\d|\\s*(?:g|kg|%|원|만|월|일|시|분|행|명|호|번))", out = {}, any = () => Object.keys(out).length > 0; let m;
  cuts.forEach((c) => { W[c] = c; }); cuts.forEach((c) => [c.slice(0, 2), c.length > 3 ? c.slice(-2) : ""].forEach((x) => { if (x && !W[x]) W[x] = c; })); // 줄여 부르기: 우대 · 갈비 · 부채
  const keys = Object.keys(W).sort((x, y) => y.length - x.length).join("|"), re = new RegExp("(" + keys + ")(\\s*(?:스테이크|스트립|스텍|steak|strip))?\\s*(?:은|는|이|가|도)?\\s*[:：=＝–—xX×-]?\\s*(?:총|합계|약)?\\s*(?:\\d+\\s*g\\s*|\\d{3}\\s+(?=\\d))?(?:" + N + end + "|(없음|없어|없었|안\\s*나감))", "gi");
  const take = (s) => { re.lastIndex = 0; while ((m = re.exec(s))) { const pre = s.slice(0, m.index).replace(/^[\s\-*•·▪\d.)]+/, ""); if (m[2] && /[가-힣A-Za-z]\s*$/.test(pre)) continue; if (out[W[m[1]]] == null) out[W[m[1]]] = m[4] ? 0 : Number(m[3]); } }; // "별빛 크림 안심 스테이크 2개"는 메뉴
  const flat = rest.replace(/[(（][^()（）]*[)）]/g, " "); take(flat); if (!any()) take(rest.replace(/[(（]\s*(\d+(?:\.\d+)?)\s*개?\s*[)）]/g, " $1 "));
  if (!any() && (m = new RegExp("^[\\s\\-*•·▪]*(" + cuts.join("|") + ").*[=→:]\\s*" + N + "\\s*개?\\s*$").exec(flat))) out[m[1]] = Number(m[2]); // "안심 = 메뉴 2 + 메뉴 1 = 3개"
  if (!any() && (m = new RegExp("(?:^|[^\\d.])(\\d+(?:\\.\\d+)?(?:\\s*[\\/,·|]\\s*\\d+(?:\\.\\d+)?){" + (order.length - 1) + "})(?![\\d\\/])").exec(flat))) m[1].split(/[\/,·|]/).forEach((x, i) => { out[order[i]] = Number(x); }); // "5/12/7.5/3/11.4"
  if (!any()) { const one = {}; order.forEach((c) => { const y = new RegExp("(?:^|[\\s,·\\/\\d])" + c[0] + "\\s*[:=]?\\s*" + N + end).exec(flat); if (y) one[c] = Number(y[1]); }); if (Object.keys(one).length >= order.length - 1) Object.assign(out, one); } // "등 5 안 12 채 7.5 우 3 부 11.4"
  return { vals: out, flat: flat, heads: any() ? [] : cuts.filter((c) => flat.indexOf(c) >= 0).sort((x, y) => flat.indexOf(x) - flat.indexOf(y)) };
}
// 붙여넣은 미트카운트(하루 · 여러 날) → [{ d, vals:{ 부위: 수 }, at: 보고에 적힌 수집 시각(ms · 없으면 0), gross, fix: '정정'이면 true, etc: 모르는 부위 줄, guess: 날짜가 없어 어림했으면 true, from · to: 기간 합이면 }]
//  E 를 주면 해 없는 날짜 · '어제' · 요일 · 규칙 글의 부위 이름까지 읽는다. at = 그 글을 받은 시각(지난 대화를 읽을 때)
function k2MeatParse_(text, E, at) {
  const now = at || (E ? E.now : 0), base = now ? k2Ymd_(now) : "", order = E && !at ? k2MeatNames_(E) : K2_MEAT_CUT, cuts = order.concat(K2_MEAT_CUT.filter((c) => order.indexOf(c) < 0)), out = []; let cur = null, title = null, cols = null;
  const block = (d) => { if (!cur || Object.keys(cur.vals).length || (cur.d && d && cur.d !== d)) { cur = { d: d || "", vals: {}, at: 0, gross: 0, fix: false, etc: [] }; out.push(cur); } else if (d) cur.d = d; };
  String(text || "").replace(/\r/g, "").split("\n").filter((x) => x.trim()).forEach((raw) => {
    const ln = raw.replace(/(\d+(?:\.\d+)?)\s*개?\s*(?:→|->|=>|(?:이|가)?\s*아니(?:라|고))\s*(\d+(?:\.\d+)?)/g, "$2"), bare = ln.replace(/(\d+(?:\.\d+)?\s*[\/,·|]\s*){4,}\d+(?:\.\d+)?/, (x) => x.replace(/[\/,·|]/g, "·")), D = k2MeatDates_(bare, base, now && k2Hr_(now) < 5), V = k2MeatVals_(D.rest, order, cuts); // "8이 아니라 11" · "8 → 11" 은 고친 값
    if (V.heads.length > 2) { cols = V.heads; return; } // 표를 붙여넣은 글: 머리 줄 다음은 줄마다 날짜와 수
    if (cols && !Object.keys(V.vals).length) { const ns = V.flat.match(/\d+(?:\.\d+)?/g) || []; if (ns.length === cols.length) cols.forEach((c, i) => { V.vals[c] = Number(ns[i]); }); }
    const ks = Object.keys(V.vals), got = D.days.filter((x) => x.hm)[0], day = D.days.filter((x) => !x.hm)[0] || got, hm = got ? null : /(?:^|[^\d:])([01]?\d|2[0-3]):([0-5]\d)(:[0-5]\d)?/.exec(D.rest), g = /(?:gross|그로스|매출)[^\d\n]{0,8}([\d,]+(?:\.\d+)?)\s*(만)?/i.exec(raw), fix = /정정|수정본/.test(raw);
    if (D.range && !ks.length) title = D.range;
    if (day && (ks.length || !D.range)) block(day === got && got.d && Number(got.hm.split(":")[0]) < 11 ? k2Add_(got.d, -1) : day.d); // 날짜가 '아침에 받은 시각' 하나뿐이면 그 전날 영업
    else if (ks.length > 1 && cur && ks.some((c) => cur.vals[c] != null && cur.vals[c] !== V.vals[c])) block(""); else if (!cur && (ks.length || g || hm || fix)) block("");
    if (!cur) return; if (ks.length && D.range) { cur.from = D.range.from; cur.to = D.range.to; }
    const un = !ks.length && Object.keys(cur.vals).length && /^[\s\-*•·▪]*([가-힣]{2,6}(?:살|심|갈비|갈빗살|양지|사태|목살|차돌|비프|고기))\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(?:개|ea)?\s*$/i.exec(ln); if (un) cur.etc.push(un[1] + " " + un[2]);
    ks.forEach((c) => { if (cur.vals[c] == null) cur.vals[c] = V.vals[c]; }); if (fix) cur.fix = true; if (g && !cur.gross) cur.gross = Number(g[1].replace(/,/g, "")) * (g[2] ? 1e4 : 1);
    if (got && got.d && !cur.at) cur.at = k2At_(got.d + " " + (got.hm.length % 3 === 1 ? "0" : "") + got.hm); if (hm && !cur.hm && /수집|기준|받|집계|현재|마감/.test(raw)) cur.hm = hm[1].padStart(2, "0") + ":" + hm[2] + (hm[3] || "");
  });
  const res = out.filter((x) => Object.keys(x.vals).length).map((x) => {
    if (!x.d && !x.from && title && out.length === 1) { x.from = title.from; x.to = title.to; }
    if (!x.d && !x.from && base) { x.d = k2Hr_(now) < 17 ? k2Add_(base, -1) : base; x.guess = true; } // 날짜가 없으면 마지막으로 마감한 날
    if (x.hm && x.d && !x.at) x.at = k2At_((Number(x.hm.slice(0, 2)) < 6 ? k2Add_(x.d, 1) : x.d) + " " + x.hm); delete x.hm; return x;
  });
  res.text = text; return res; // 글도 붙여 둔다: E 없이 읽은 날짜('어제' 등)는 k2MeatCmp_ 가 다시 읽는다
}

// ---------- 보고와 견주기 ----------
// 메뉴 하나를 달리 센 값의 말: x 0 = 빠짐 · x0 0 = 지금 규칙에 없음
const k2MeatFix_ = (w, x0, x) => "'" + w.m + "' " + k2Q_(w.q) + "개" + (!x ? "가 빠진 값" : x0 ? "를 " + x0 + " 대신 " + x + "로 센 값" : x === 1 ? "도 센 값" : "를 " + x + "로 센 값"), K2_MEAT_NEW = "지금 규칙에는 없는 셈";
// 다른 값의 까닭 → [{ k:"시각"|"규칙"|"두번"|"바뀜"|"날짜"|"모름", cuts, sure, text: '…값' 꼴, more: 근거, fix:{ m, x0: 지금 배수, x: 보고 쪽 배수, hit, n }|null }]. M 우리 계산 · S 20시 중간값 계산(없으면 null) · rep 보고 · rows 견준 줄
//  자료가 받쳐 주는 것만 낸다: 시각 = 두 자료를 받은 차례와 차이의 방향 · 크기가 모두 맞을 때 · 규칙 = 그 부위 메뉴 하나만 달리 세면 딱 맞고 그런 메뉴가 하나뿐일 때.
//  하루 한 부위만으로는 우연히 맞는 메뉴가 흔해서 '추정'이다. 한두 개 차이는 한 집안 메뉴일 때만 말한다
function k2MeatWhy_(R, M, S, rep, rows) {
  const out = [], say = (k, bs, sure, text, more, fix) => out.push({ k: k, cuts: bs.map((b) => b.cut), sure: sure, text: text, more: more || "", fix: fix || null }), snap = (cut) => { const c = S && S.cuts.find((x) => x.cut === cut); return c ? c.raw : null; };
  let rest = rows.filter((x) => !x.ok && x.v != null); const take = (f, k, sure, text, more) => { const x = rest.filter(f); if (x.length) { say(k, x, sure, text, more); rest = rest.filter((b) => x.indexOf(b) < 0); } };
  if (S && !M.part && rows.length > 2 && rows.every((x) => S.cuts.some((y) => y.cut === x.cut && (k2MeatEq_(y.raw, x.rep) || k2MeatEq_(y.v, x.rep))))) take(() => true, "시각", true, k2Hm_(S.at) + " 중간값으로 센 값", "그 뒤 판매가 빠짐 · 지금 자료 " + M.src);
  const night = k2Ymd_(M.at) === M.d, order = !M.at || !rep.at ? 0 : M.at > rep.at + 6e4 ? 1 : M.at < rep.at - 6e4 ? -1 : 9, newer = order === 1 || (!order && M.at > 0 && !night); // 1 우리 자료가 더 나중 · -1 더 이름 · 0 보고 시각을 모름 · 9 같은 자료
  const grow = M.grow != null ? M.grow : rep.gross > 0 && M.gross > 0 ? M.gross - rep.gross : null, won = grow > 0 ? "마감 뒤 Gross +" + k2Num_(grow) + "원" : "", early = rep.at && k2Ymd_(rep.at) === M.d && k2Hr_(rep.at) < 21;
  const lim = (v) => (early ? Infinity : grow > 0 && M.gross > 0 ? ((3 * grow) / M.gross) * v + 1 : 0); // 늦은 판매로 늘 수 있는 폭: 그날 Gross 가 늘어난 비율의 세 배까지. 늘었는지 모르면 말하지 않는다
  const late = (v, p, sv) => newer && v > p && v - p <= lim(v) && (sv == null || (early && rep.at < S.at) || p >= sv - 0.05); // 우리 자료가 나중이면 우리 값이 더 크고, 보고는 그 전 20시 값보다 작을 수 없다
  take((b) => late(b.v, b.rep, snap(b.cut)), "시각", order === 1, "늦은 판매가 들어오기 전 값", (rep.at ? "보고 " + k2Hm_(rep.at) + " 수집 · " : "") + "지금 자료 " + M.src + (won ? " · " + won : ""));
  if (M.part && order !== 9) take((b) => b.v < b.rep, "시각", true, "지금 자료보다 나중 값", "지금 자료 " + M.src);
  if (order === -1 && night && won) take((b) => b.v < b.rep && b.rep - b.v <= lim(b.rep), "시각", true, "지금 자료보다 나중 값", "지금 자료 " + M.src + " · " + won);
  while (rest.length) {
    const b = rest.shift(), gap = Math.abs(b.v - b.rep), c = M.cuts.find((x) => x.cut === b.cut), sv = snap(b.cut), one = (x) => "'" + x.m + "' " + k2Q_(x.q) + "개", sw = rest.find((y) => k2MeatEq_(y.v, b.rep) && k2MeatEq_(b.v, y.rep));
    if (sw) { say("바뀜", [b, sw], true, "서로 바뀐 값"); rest = rest.filter((x) => x !== sw); continue; }
    // 세트 이름 줄은 안의 스테이크가 따로 찍힌다(같은 POS 단추) → 같이 세면 두 번 셈
    const tw = M.sets.filter((t) => c.parts.some((y) => { const w = M.all.get(y.k); return Array.from(t.s).some((z) => w.s.has(z)) && k2MeatEq_(c.raw + t.q * y.x, b.rep); }));
    if (tw.length === 1 && gap >= 2) { say("두번", [b], false, "세트 이름 줄 " + one(tw[0]) + "까지 더한 값", "안의 스테이크가 따로 찍혀 두 번 셈"); continue; }
    const cand = [], terms = R.rules.find((x) => x.cut === b.cut).terms, q0 = (k) => (S && S.all.get(k) ? S.all.get(k).q : 0);
    const put = (rank, w, x0, x1, v, s, text, min) => { const hit = k2MeatEq_(v, b.rep); if (hit ? gap >= min : rank < 2 && late(v, b.rep, sv == null ? null : sv + s)) cand.push({ rank: rank + (hit ? 0 : 10), hit: hit, w: w, x0: x0, x: x1, text: text }); };
    M.all.forEach((w, k) => {
      if (!k2MeatIs_(w)) return; const p = c.parts.find((y) => y.k === k);
      if (p) { put(0, w, p.x, 0, c.raw - p.v, -q0(k) * p.x, k2MeatFix_(w, p.x, 0), 2); k2MeatUniq_(R.xs.concat(2 * p.x)).forEach((x1) => { if (x1 !== p.x) put(2, w, p.x, x1, c.raw + w.q * (x1 - p.x), 0, k2MeatFix_(w, p.x, x1), 3); }); return; }
      if (!terms.some((t) => k2MeatKin_(t.m, w.m))) return; put(0, w, 0, 1, c.raw + w.q, q0(k), k2MeatFix_(w, 0, 1), 0);
      c.parts.filter((y) => k2MeatKin_(y.m, w.m)).forEach((y) => put(1, w, 0, 1, c.raw - y.v + w.q, q0(k) - q0(y.k) * y.x, one(y) + " 대신 " + one(w) + "를 센 값", 2));
    });
    const top = Math.min.apply(null, cand.map((x) => x.rank)), best = cand.filter((x) => x.rank === top), z = best[0];
    if (best.length === 1) say("규칙", [b], false, z.text, [z.x0 ? "" : K2_MEAT_NEW, z.hit ? "" : "늦은 판매까지 치면 맞음"].filter(Boolean).join(" · "), { m: z.w.m, x0: z.x0, x: z.x, hit: z.hit });
    else if (!order && night && won && b.v < b.rep && gap <= lim(b.rep)) say("시각", [b], false, "지금 자료보다 나중 값", "지금 자료 " + M.src + " · " + won);
    else say("모름", [b], false, "");
  }
  return out;
}
// 가장 최근에 받은 보고(이틀 안). '아까 보낸 거 맞아?'처럼 값이 없는 질문에 쓴다
const k2MeatLast_ = (E) => k2MeatReps_(E).filter((h) => E.now - k2At_(h.at) < 1728e5 && k2MeatParse_(h.t, E, k2At_(h.at)).some((y) => Object.keys(y.vals).length > 2)).pop();
// 날짜를 잘못 적었거나 안 적은 보고: 값이 모두 맞는 옆 날을 찾는다
const k2MeatBeside_ = (r) => (r.guess ? [-1, 1, -2, -3, -4, -5, -6] : [-1, 1]).map((i) => k2Add_(r.d, i));
// 보고를 견주는 데 쓸 시트 키: 그날 · 옆 날 · 20시 사본
function k2MeatKeys_(E, reps) {
  const ds = k2MeatUniq_(reps.reduce((a, r) => a.concat(r.from ? k2Range_(r.from, r.to, 92) : k2IsDay_(r.d) ? [r.d].concat(k2MeatBeside_(r)) : []), [])).filter((d) => d <= E.today);
  return ds.length ? k2MenuKeys_(E, ds).concat(ds.map((d) => "daySnap." + d), "closeChk", "boardChat") : ["boardChat"];
}
// 보고 글(또는 k2MeatParse_ 결과) ↔ 우리 계산
//  → { ok, all: 모두 맞나, n: 견준 값 수, hit: 맞은 수, days:[{ ok, d, from, to, at, src, gross, rat: 보고에 적힌 수집 시각, all, hit, n, rows:[{ cut, rep, v, diff(계산 − 보고), ok, parts }], miss:[보고에 없는 부위 { cut, v }], reasons:[…k2MeatWhy_], loose, notes }], notes }. 못 견준 날은 days 에 { ok:false, d, why }
function k2MeatCmp_(E, reported) {
  const text = typeof reported === "string" ? reported : reported && reported.text, notes = [], past = (d) => k2IsDay_(d) && d <= E.today, has = (d) => past(d) && (d === E.today || E.kv.has("menuDay." + d));
  let reps = text != null ? k2MeatParse_(text, E) : [].concat(reported || []).filter((x) => x && x.vals); k2MeatNeed_(E, k2MeatKeys_(E, reps), 1);
  const R = k2MeatRule_(E); if (!R.ok) return { ok: false, why: R.why };
  if (!reps.length) { const h = k2MeatLast_(E); if (h) { reps = k2MeatParse_(h.t, E, k2At_(h.at)); notes.push("이 글에는 값이 없어 " + k2When_(E, h.at) + "에 받은 보고와 견줌"); } }
  if (!reps.length) return { ok: false, why: "글에서 부위별 수를 못 읽음(예: 등심 5 · 안심 2)" };
  reps = reps.map((r) => { if (r.from || !k2IsDay_(r.d) || has(r.d)) return r; const y = [-1, 1].map((i) => Number(r.d.slice(0, 4)) + i + r.d.slice(4)).filter(has)[0]; return y ? Object.assign({}, r, { d: y, at: r.at ? r.at + k2Diff_(r.d, y) * 864e5 : 0, year: r.d.slice(0, 4) }) : r; }); // 해를 잘못 적은 보고(연말 · 연초)
  k2MeatNeed_(E, k2MeatKeys_(E, reps));
  const list = reps.map((r) => {
    const ks = Object.keys(r.vals), nt = [], cutOf = (X, c) => X.cuts.find((z) => z.cut === c), fits = (y, v) => !!y && (k2MeatEq_(y.v, v) || (y.raw != null && k2MeatEq_(y.raw, v))), full = (X) => X.ok && ks.every((c) => fits(cutOf(X, c), r.vals[c]));
    let d = r.d, M = r.from ? k2MeatSum_(E, r.from, r.to) : k2MeatDay_(E, d); const near = r.from || full(M) || ks.length < 3 || !k2IsDay_(d) ? null : k2MeatBeside_(r).filter((x) => past(x) && full(k2MeatDay_(E, x)))[0];
    if (near && (r.guess || !M.ok)) { d = near; M = k2MeatDay_(E, d); } if (!M.ok) return { ok: false, d: d, why: M.why, all: false, n: 0, hit: 0, rows: [], miss: [], reasons: [], loose: [], notes: [] };
    if (r.year) nt.push("보고에 적힌 해(" + r.year + ")에는 자료가 없어 " + d.slice(0, 4) + "년으로 봄"); if (r.guess || d !== r.d) nt.push("보고에 " + (r.guess ? "날짜가 없어 " : "적힌 날은 자료가 없어 ") + k2Md_(d) + (near ? "(값이 모두 맞는 날)" : "") + "로 봄");
    const rows = ks.map((c) => { const y = cutOf(M, c), v = r.vals[c], same = fits(y, v), rnd = !!y && !same && v % 1 === 0 && y.v % 1 !== 0 && Math.round(y.v) === v, ok = same || rnd; if (rnd) nt.push("반올림한 값으로 봄: " + c + " " + v + "(계산 " + k2Q_(y.v) + ")"); return { cut: c, rep: v, v: !y ? null : same ? v : y.v, diff: !y ? null : ok ? 0 : k2MeatR_(y.v - v), ok: ok, parts: (y && y.parts) || [] }; }), known = rows.filter((x) => !x.ok && x.v != null), none = rows.filter((x) => x.v == null);
    const s0 = r.from ? {} : k2Obj_(E, "daySnap." + d).menu || {}, S = s0.day === d && Array.isArray(s0.rows) ? Object.assign(k2MeatOf_(E, R, k2MenuLines_(E, s0.rows)), { at: k2At_(s0.at) }) : null;
    const reasons = r.from || !known.length ? [] : near && d === r.d ? [{ k: "날짜", cuts: known.map((x) => x.cut), sure: true, text: k2Md_(near) + " 자료와 모두 같은 값", more: "날짜가 하루 어긋난 듯", fix: null }] : k2MeatWhy_(R, M, S, r, rows);
    if (none.length || (r.etc || []).length) nt.push("환산 규칙에 없는 부위라 못 견줌: " + none.map((x) => x.cut + " " + k2Q_(x.rep)).concat(r.etc || []).join(" · "));
    return { ok: true, d: d, from: r.from || "", to: r.to || "", at: M.at || 0, src: M.src || "", gross: M.gross || 0, rat: r.at || 0, all: rows.every((x) => x.ok), hit: rows.filter((x) => x.ok).length, n: rows.length, rows: rows, miss: ks.length > 2 ? M.cuts.filter((c) => ks.indexOf(c.cut) < 0).map((c) => ({ cut: c.cut, v: c.v })) : [], reasons: reasons, C: M, loose: M.loose || [], notes: nt.concat(M.notes) };
  });
  if (!list.some((x) => x.ok)) return { ok: false, why: list[0].why };
  // 까닭 굳히기: 여러 날을 메뉴 하나가 한꺼번에 설명하거나(늦은 판매로 풀린 날은 빼고), 같은 날 두 부위가 같은 메뉴로 풀리면 우연이 아니다
  const use = {}; list.forEach((x) => { if (!x.ok || x.from) return; const v = {}, gone = x.reasons.filter((w) => /시각|날짜|바뀜/.test(w.k)).reduce((o, w) => o.concat(w.cuts), []); x.rows.forEach((y) => { if (y.v != null && gone.indexOf(y.cut) < 0) v[y.cut] = y.rep; }); use[x.d] = { rep: v, C: x.C }; });
  k2MeatFit_(R, use).forEach((f) => list.forEach((x) => { const w = x.ok && !x.from && x.C.all.get(k2MenuKey_(f.m)); if (!w || !x.rows.some((y) => y.cut === f.cut && !y.ok) || use[x.d].rep[f.cut] == null) return; x.reasons = x.reasons.filter((y) => y.cuts.indexOf(f.cut) < 0).concat({ k: "규칙", cuts: [f.cut], sure: k2MeatFirm_(f), text: k2MeatFix_(w, f.x0, f.x), more: f.x0 ? "" : K2_MEAT_NEW, fix: { m: f.m, x0: f.x0, x: f.x, hit: true, n: f.n } }); }));
  list.forEach((x) => { delete x.C; if (x.ok) x.reasons = x.reasons.reduce((a, w) => { const o = w.fix && w.fix.hit && a.find((y) => y.fix && y.fix.hit && y.text === w.text); if (o) { o.cuts = o.cuts.concat(w.cuts); o.sure = true; } else a.push(w); return a; }, []); });
  return { ok: true, all: list.every((x) => x.all), n: k2Sum_(list.map((x) => x.n)), hit: k2Sum_(list.map((x) => x.hit)), days: list, notes: notes };
}

// ---------- 글 ----------
const k2MeatParts_ = (c) => (c.parts.length ? c.parts.map((p) => p.m + " " + k2Q_(p.q) + (p.x === 1 ? "" : "×" + p.x)).join(" + ") : "규칙에 든 메뉴가 안 팔림"), k2MeatLoose_ = (a) => a.map((x) => x.m + " " + k2Q_(x.q) + "개" + (x.near ? "(규칙의 '" + x.near + "'과 비슷)" : "")).join(", ");
const k2MeatSpan_ = (x) => (x.from ? k2Md_(x.from) + "~" + k2Md_(x.to) : k2Md_(x.d)), k2MeatSrc_ = (s) => "(메뉴 판매 " + s.replace("다시 받음", "다시 받은 자료") + " 기준)";
// 하루 값 자료 줄. opt.brief = 부위 줄만
function k2MeatTxt_(E, r, opt) {
  if (!r || !r.ok) return "미트카운트: " + ((r && r.why) || "자료 없음"); if (opt && opt.brief) return r.cuts.map((c) => c.cut + " " + k2Q_(c.v) + "개").join("\n");
  return ["미트카운트 " + k2Md_(r.d) + " · " + r.src + (r.gross ? " · Gross " + k2Man_(r.gross) : "") + " (메뉴 판매 수 × 매장 환산 규칙)"].concat(r.cuts.map((c) => "- " + c.cut + " **" + k2Q_(c.v) + "개** = " + k2MeatParts_(c)), r.loose.length ? ["규칙에 없어 안 센 고기 메뉴: " + k2MeatLoose_(r.loose)] : [], r.notes.map((n) => "참고: " + n)).join("\n");
}
function k2MeatSumTxt_(E, r) {
  if (!r || !r.ok) return "미트카운트: " + ((r && r.why) || "자료 없음");
  return ["미트카운트 " + k2MeatSpan_(r) + " · 자료 있는 " + r.days.length + "일 합계 (메뉴 판매 수 × 매장 환산 규칙)"].concat(r.cuts.map((c, i) => "- " + c.cut + " **" + k2Q_(c.v) + "개** · 하루 " + k2Num_(c.avg, 1) + "개 = " + k2MeatParts_(c) + (r.days.length > 1 ? " · " + k2MeatEach_(r, i) : "")),
    r.miss.length ? ["자료 없는 날: " + r.miss.map(k2Md_).join(", ")] : [], r.loose.length ? ["규칙에 없어 안 센 고기 메뉴: " + k2MeatLoose_(r.loose)] : [], r.notes.map((x) => "참고: " + x)).join("\n");
}
const k2MeatEach_ = (r, i) => { const by = {}; r.days.forEach((x) => { by[x.d] = x.cuts[i].v; }); return k2MenuBy_({ day: r.days }, by); }; // 날마다(14일까지) · 주마다
function k2MeatCmpTxt_(E, r) {
  if (!r || !r.ok) return "미트카운트 대조: " + ((r && r.why) || "자료 없음");
  const got = r.days.filter((x) => x.ok).length, out = ["미트카운트 대조 · " + (r.days.length > 1 ? got + "일치 " : "") + "보고 " + r.n + "개 가운데 **" + r.hit + "개 맞음**" + (r.hit < r.n ? " · " + (r.n - r.hit) + "개 다름" : "(모두)")];
  const seen = new Set(), note = (n) => { if (!seen.has(n)) { seen.add(n); out.push("참고: " + n); } };
  r.days.forEach((x) => {
    if (!x.ok) { out.push("- " + x.why + " → 못 견줌"); return; } const good = x.rows.filter((y) => y.ok), bad = x.rows.filter((y) => !y.ok);
    out.push("**" + k2MeatSpan_(x) + "** " + x.hit + "/" + x.n + " 맞음" + (x.src ? " · 계산 자료 " + x.src : "") + (x.gross ? " · Gross " + k2Man_(x.gross) : "") + (x.rat ? " · 보고에 적힌 수집 " + k2When_(E, x.rat) : ""));
    if (good.length) out.push("- 맞음: " + good.map((y) => y.cut + " " + k2Q_(y.rep)).join(" · "));
    bad.forEach((y) => out.push("- " + y.cut + " 다름: 보고 " + k2Q_(y.rep) + (y.v == null ? " · 계산 못 함" : " · 계산 **" + k2Q_(y.v) + "** (계산이 " + k2Q_(Math.abs(y.diff)) + (y.diff > 0 ? " 많음" : " 적음") + ")" + (y.parts.length || !x.from ? " = " + k2MeatParts_(y) : ""))));
    x.reasons.forEach((w) => out.push(w.k === "모름" ? "까닭 " + w.cuts.join(" · ") + ": 자료로는 가리지 못함" : "까닭" + (w.sure ? "" : "(추정)") + " " + w.cuts.join(" · ") + ": 보고는 " + w.text + (w.more ? " · " + w.more : "")));
    if (x.miss.length) out.push("보고에 없는 부위: " + x.miss.map((c) => c.cut + " " + k2Q_(c.v)).join(" · ")); if (x.loose.length && bad.length) out.push("규칙에 없어 안 센 고기 메뉴: " + k2MeatLoose_(x.loose));
    x.notes.filter((n) => bad.length || r.days.length === 1 || /규칙 글엔 없지만/.test(n)).forEach(note);
  });
  r.notes.forEach(note); return out.join("\n");
}

// ---------- 바로 답 (정해진 답이라 모델 없이 나간다. 여기 숫자는 모두 위 자료 글에도 있어야 검산을 지난다) ----------
// cuts = 물은 부위 이름들(비면 전부) · brief = 일일 보고 꼴(부위 줄만)
function k2MeatSay_(E, r, cuts, brief) {
  if (!r || !r.ok) return "**미트카운트를 낼 수 없어요.** " + ((r && r.why) || ""); if (brief) return k2MeatTxt_(E, r, { brief: 1 });
  const want = r.cuts.filter((c) => (cuts || []).indexOf(c.cut) >= 0), list = want.length ? want : r.cuts, till = r.part ? " " + k2Hm_(r.at) + "까지" : "", q = (c) => k2Q_(c.v) + "개", out = [];
  if (want.length === 1) out.push("**" + k2Md_(r.d) + till + " " + k2J_(want[0].cut, "은는") + " " + (want[0].v ? q(want[0]) + " 나갔어요" : "안 나갔어요") + ".**");
  else out.push("**" + k2Md_(r.d) + till + " " + (want.length ? want.map((c) => c.cut + " " + q(c)).join(" · ") + " 나갔어요" : "미트카운트예요") + ".**");
  if (!want.length) list.forEach((c) => out.push("- " + c.cut + " " + q(c))); else want.filter((c) => c.parts.length).forEach((c) => out.push("- " + (want.length > 1 ? c.cut + " = " : "") + k2MeatParts_(c)));
  k2MeatPlusSay_(E, list).forEach((x) => out.push(x));
  if (r.loose.length) out.push("규칙에 없어 안 센 고기 메뉴가 있어요: " + k2MeatLoose_(r.loose));
  const sold = k2Sum_(r.cuts.map((c) => c.v)); out.push(k2MeatSrc_(r.src) + (r.part ? " 영업이 끝나면 더 늘어요." : r.grow > 0 && r.gross && k2Ymd_(r.at) === r.d && (sold * r.grow) / r.gross >= 0.5 ? " 마감 뒤에 Gross 가 " + k2Num_(r.grow) + "원 더 들어와서 조금 적을 수 있어요." : ""));
  return out.join("\n");
}
// 여러 날 합계 답
function k2MeatSumSay_(E, r, cuts) {
  if (!r || !r.ok) return "**미트카운트를 낼 수 없어요.** " + ((r && r.why) || "");
  const want = r.cuts.filter((c) => (cuts || []).indexOf(c.cut) >= 0), list = want.length ? want : r.cuts, one = want.length === 1 ? want[0] : null, avg = (c) => "하루 " + k2Num_(c.avg, 1) + "개", out = [], part = r.days.filter((x) => x.part)[0];
  out.push("**" + k2MeatSpan_(r) + " " + (one ? k2J_(one.cut, "은는") + " " + (one.v ? "모두 " + k2Q_(one.v) + "개 나갔어요" : "안 나갔어요") : "미트카운트 합계예요") + ".**" + (one && one.v ? " " + avg(one) + "꼴이에요." : ""));
  if (!one) list.forEach((c) => out.push("- " + c.cut + " " + k2Q_(c.v) + "개 · " + avg(c))); else if (one.v) { out.push("- " + k2MeatParts_(one)); if (r.days.length > 1) out.push("- " + k2MeatEach_(r, r.cuts.indexOf(one))); }
  k2MeatPlusSay_(E, list).forEach((x) => out.push(x)); if (r.loose.length) out.push("규칙에 없어 안 센 고기 메뉴가 있어요: " + k2MeatLoose_(r.loose));
  if (r.miss.length) out.push("자료 없는 날은 빠졌어요: " + r.miss.map(k2Md_).join(", ")); if (part) out.push(k2J_(k2Md_(part.d), "은는") + " " + part.src + "이라 영업이 끝나면 더 늘어요."); if (r.days.length > 1 && r.full < r.days.length) out.push("(하루 평균은 마감된 " + r.full + "일로 냄)");
  out.push("(메뉴 판매 자료 있는 " + r.days.length + "일 기준)"); return out.join("\n");
}
// 지금 세는 규칙 자체를 묻는 말("환산 규칙 알려줘" · "안심은 어떻게 세?"). "미트카운트 어떻게 돼?"는 값을 묻는 말
const K2_MEAT_HOW = /규칙|환산|배수|어떻게\s*(?:세|셈|셀|센|계산|쳐|치)|몇\s*개로\s*(?:세|셈|쳐|치|계산|잡)/;
function k2MeatRuleTxt_(E, cuts) {
  const R = k2MeatRule_(E); if (!R.ok) return "미트카운트 규칙: " + R.why; const pick = R.rules.filter((r) => (cuts || []).indexOf(r.cut) >= 0), rs = pick.length ? pick : R.order.map((c) => R.rules.find((r) => r.cut === c)).filter(Boolean), of = (c) => rs.some((r) => r.cut === c);
  const why = { 기억: "가르친 말", 레시피: "규칙 글엔 없지만 레시피에 같은 고기 재료", 보고: "규칙 글엔 없지만 지난 보고가 그렇게 셈" };
  return ["미트카운트 규칙 (메뉴 판매 수 × 배수)"].concat(rs.map((r) => "- " + r.cut + " = " + (r.terms.length ? r.terms.map((t) => t.m + " × " + t.x + (t.from ? " [" + why[t.from] + "]" : "")).join(" + ") : "세는 메뉴 없음")), R.round.filter((x) => of(x.cut)).map((x) => "- " + x.cut + ": × " + x.x + " 짜리 합이 " + x.from + " 이면 " + x.to + " 로 셈")).join("\n");
}
const k2MeatRuleSay_ = (E, cuts) => { const t = k2MeatRuleTxt_(E, cuts).split("\n"); return t.length < 2 ? "**미트카운트 규칙을 못 찾았어요.** " + t[0] : ["**미트카운트는 메뉴 판매 수에 이렇게 곱해서 세요.**"].concat(t.slice(1)).join("\n"); };
// 묻는 날 · 부위 · 질문 글 → { ok, txt: 자료 글, say: 바로 답 }. 규칙을 물으면 규칙, 하루면 그날 값('일일 보고 형식'이면 다섯 줄만), 여러 날이면 합계
function k2MeatAns_(E, from, to, cuts, q) {
  if (K2_MEAT_HOW.test(String(q || ""))) { const R = k2MeatRule_(E); return { ok: R.ok, r: R, txt: k2MeatRuleTxt_(E, cuts), say: k2MeatRuleSay_(E, cuts) }; }
  const one = !to || from === to, r = one ? k2Meat_(E, from) : k2MeatSum_(E, from, to), brief = /보고\s*(?:형식|양식|꼴|용|글)|일일\s*보고/.test(String(q || ""));
  return { ok: r.ok, r: r, txt: one ? k2MeatTxt_(E, r) : k2MeatSumTxt_(E, r), say: one ? k2MeatSay_(E, r, cuts, brief) : k2MeatSumSay_(E, r, cuts) };
}
function k2MeatCmpSay_(E, r) {
  if (!r || !r.ok) return "**미트카운트를 견주지 못했어요.** " + ((r && r.why) || ""); const one = r.days.length === 1 ? r.days[0] : null, off = r.n - r.hit, out = [], bad = one ? one.rows.filter((y) => !y.ok) : [], two = (y) => "보고 " + k2Q_(y.rep) + (y.v == null ? " · 계산 못 함" : " · 계산 " + k2Q_(y.v) + "개");
  if (one && r.all) out.push("**" + k2MeatSpan_(one) + " " + (one.n === 1 ? one.rows[0].cut + " " + k2Q_(one.rows[0].rep) + "개 맞아요" : "미트카운트 " + one.n + "개 모두 맞아요") + ".**");
  else if (one && bad.length === 1) out.push("**" + k2MeatSpan_(one) + " " + (one.n === 1 ? k2J_(bad[0].cut, "이가") : one.n + "개 가운데 " + one.hit + "개 맞고 " + bad[0].cut + "만") + " 달라요: " + two(bad[0]) + ".**");
  else if (one) out.push("**" + k2MeatSpan_(one) + " " + (one.hit ? one.n + "개 가운데 " + one.hit + "개 맞고 " + off + "개가 달라요" : one.n + "개가 모두 달라요") + ".**");
  else out.push("**" + r.days.filter((x) => x.ok).length + "일치 " + r.n + "개 값" + (r.hit === r.n ? "이 모두 맞아요" : " 가운데 " + r.hit + "개 맞고 " + off + "개가 달라요") + ".**");
  if (one && one.n > 1 && one.hit) out.push((r.all ? "" : "맞는 것: ") + one.rows.filter((y) => y.ok).map((y) => y.cut + " " + k2Q_(y.rep)).join(" · "));
  const said = new Set(), key = (w) => (w.fix ? w.cuts.join() + "|" + w.fix.m + "|" + w.fix.x0 + "|" + w.fix.x : ""), same = (w) => r.days.filter((x) => x.ok && x.reasons.some((y) => y.fix && key(y) === key(w)));
  r.days.forEach((x) => {
    if (!x.ok) { out.push("- " + x.why + " → 못 견줬어요."); return; } const at = one ? "" : k2MeatSpan_(x) + " ", timed = x.reasons.filter((w) => w.k === "시각").reduce((o, w) => o.concat(w.cuts), []);
    x.rows.filter((y) => !y.ok).forEach((y) => { const p = x.from || y.v == null || timed.indexOf(y.cut) >= 0 ? "" : k2MeatParts_(y); if (bad.length !== 1) out.push("- " + at + y.cut + ": " + two(y) + (p ? " (" + p + ")" : "")); else if (p) out.push("- 계산: " + p); });
  });
  r.days.filter((x) => x.ok).forEach((x) => {
    const at = one ? "" : k2MeatSpan_(x) + " "; x.reasons.forEach((w) => {
      const ds = same(w), id = w.fix && ds.length > 1 ? key(w) : ""; if (id && said.has(id)) return; said.add(id); const text = id ? w.text.replace(/' [\d,.]+개/g, "'") : w.text;
      out.push((id ? ds.map(k2MeatSpan_).join(" · ") + " " : at) + (w.k === "모름" ? k2J_(w.cuts.join(" · "), "이가") + " 왜 다른지는 자료로 가리지 못했어요." : w.cuts.join(" · ") + " 보고는 " + (id ? "모두 " : "") + text + (w.sure ? "이에요" : "인 것 같아요") + (w.more ? "(" + w.more + ")" : "") + "."));
    });
    if (x.miss.length) out.push(at + "보고에 없는 부위: " + x.miss.map((c) => c.cut + " " + k2Q_(c.v) + "개").join(" · "));
    x.notes.filter((n) => /^보고에 |^반올림|^환산 규칙에 /.test(n)).forEach((n) => out.push("(" + at + n + ")"));
  });
  r.notes.forEach((n) => out.push("(" + n + ")")); if (one && one.src) out.push(k2MeatSrc_(one.src));
  return out.join("\n");
}
