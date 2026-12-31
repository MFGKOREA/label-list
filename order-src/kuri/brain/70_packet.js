// ---- 쿠리 두뇌 · 자료 꾸러미 (뜻마다 필요한 자료를 코드가 먼저 다 찾고 계산해 둔다) ----
// P = { packs:[{ id, x: 글 }], lists:{ L1:{ n, head, text } }, direct: 바로 낼 답(없으면 ""), sure: 꾸러미가 남은 낱말의 뜻까지 찾았으면 1, errs:[못 만든 꾸러미] }
//  direct 는 정해진 답(그날 입고 전부 · 미트카운트 · 레시피 계량 …)만. 판단이나 까닭을 묻는 말이 조금이라도 섞이면 모델이 쓴다.
const k2Put_ = (P, id, x) => { const t = String(x || "").trim(); if (t && !P.packs.some((p) => p.id === id)) P.packs.push({ id: id, x: t }); };
const k2ListPut_ = (P, n, head, text) => { const k = "L" + (Object.keys(P.lists).length + 1); P.lists[k] = { n: n, head: head, text: text }; return "[[" + k + "]]"; };
// 되면 글, 안 되면 까닭 한 줄: k2Say_(r, 글로 만들기)
const k2Say_ = (r, f) => (r && r.ok ? f(r) : r && r.why ? "(" + r.why + ")" : "");
const k2Names_ = (U, kinds) => U.names.filter((h) => kinds.indexOf(h.kind) >= 0);
const k2DateOf_ = (U, dflt) => (U.dates[0] ? U.dates[0].d : U.range ? U.range.from : dflt);
const k2Span_ = (U, a, b) => (U.range ? [U.range.from, U.range.to] : U.dates.length > 1 ? [U.dates[0].d, U.dates[U.dates.length - 1].d].sort() : U.dates[0] ? [U.dates[0].d, U.dates[0].d] : [a, b]);
// 마지막으로 끝난 영업일: 밤 9시 뒤면 오늘, 아니면 어제
const k2LastDay_ = (E) => (E.hr >= 21 ? E.today : k2Add_(E.today, -1));
// 날짜를 안 말한 판매 질문: "지금까지 · 현재"면 오늘, 아니면 마지막으로 끝난 날
const K2_NOW_RE = /지금|현재|실시간|여태|오늘/, k2SoldDay_ = (E, U) => (K2_NOW_RE.test(U.text) ? E.today : k2LastDay_(E));
const k2Rel_ = (E, d) => { const n = k2Diff_(E.today, d); return n === 0 ? "오늘 " : n === 1 ? "내일 " : n === -1 ? "어제 " : n === 2 ? "모레 " : ""; };
const k2DayName_ = (E, d) => k2Rel_(E, d) + k2Md_(d);

const K2_PACK = {
  // ---- 입고 · 발주 ----
  arrive(E, U, P, main) {
    const ds = U.range ? k2Range_(U.range.from, U.range.to, 8) : U.dates.length ? U.dates.map((x) => x.d).slice(0, 4) : [E.today], out = [], cntOnly = !U.all && /몇\s?(?:개|가지|품목|종류|건)/.test(U.text) && !/뭐|무엇|목록|품목별|보여|정리|리스트/.test(U.text);
    const by = U.by || (U.loc ? "loc" : "vendor"), v = U.vendors[0] || "", it = k2Names_(U, ["item"]).map((h) => h.obj), pick = v || U.loc || it.length ? { vendor: v, loc: U.loc, names: it } : null;
    ds.forEach((d) => {
      const all = k2Arr_(E, d); if (!all.ok) { k2Put_(P, "arr." + d, "(" + all.why + ")"); return; }
      const a = pick ? k2ArrPick_(E, all, pick) : all, rows = a.rows, name = pick && a.pick ? a.pick + " " : "", head = k2DayName_(E, d) + " " + name + "입고 " + rows.length + "개", tok = rows.length ? k2ListPut_(P, rows.length, head, k2ArrTxt_(E, all, Object.assign({ by: by, part: "list" }, pick || {}))) : "";
      const cnt = k2SayV_(a.byV), more = a.notes.slice();
      // 오늘 들어온 것 가운데 아직 재고 칸에 안 넣은 것(폰 자료가 있을 때) · 새벽에 말한 '내일'은 해 뜬 뒤의 오늘이라 달력 내일도 한 줄
      if (d === E.today && E.app && !pick) { const u = k2Unset_(E, d); if (u.ok && u.n) more.push("재고에 아직 안 넣은 것 " + u.n + "개: " + u.rows.map(k2SayQ_).join(" · ")); }
      if (E.night && d === E.today && /내일|낼/.test((U.dates[0] || {}).w || "")) { const n = k2Arr_(E, k2Add_(d, 1)); if (n.ok) more.push("달력상 내일 " + k2Md_(k2Add_(d, 1)) + " 입고는 " + n.n + "개"); }
      if (!rows.length && pick && a.vc.length) { const s = k2Sched_(E, d), z = s.ok ? s.none.filter((x) => a.vc.some((c) => c.v === x.v || c.via === x.v))[0] : null; if (z) more.push(z.why + (z.up.length ? " · 이미 시킨 것은 " + k2ArrUpTxt_(E, z.up) : "") + (z.nextOrder ? " · 지금 시키면 " + k2SayTo_(E, z.nextOrder) + " → " + k2Md_(z.nextDeliv) : "")); }
      k2Put_(P, "arr." + d, "[" + head + (a.src ? " · " + a.src : "") + "]" + (cnt ? " " + cnt : "") + more.map((n) => "\n- " + n).join(""));
      out.push(rows.length ? "**" + k2J_(k2DayName_(E, d) + (name ? " " + name.trim() : "") + " 입고", "은는") + " " + rows.length + "개예요.**" + (a.byV.length > 1 ? " " + cnt : "") + (cntOnly ? "" : "\n" + tok) + more.map((n) => "\n- " + n).join("") + (a.src ? "\n(" + a.src + ")" : "") : "**" + k2DayName_(E, d) + "에 " + (name ? name.trim() + " " : "") + (a.when === "지난" ? "들어온" : "들어올") + " 품목이 없어요.**" + more.map((n) => "\n- " + n).join(""));
    });
    if (main && out.length === ds.length) P.direct = out.join("\n\n");
  },
  arrive_not(E, U, P, main) {
    const d = k2DateOf_(U, k2Add_(E.today, 1)), v = U.vendors[0] || "", r = k2NotArr_(E, d, v ? { vendor: v } : {}); k2Put_(P, "notarr", k2Say_(r, (x) => k2NotArrTxt_(E, x))); k2Put_(P, "cal", k2CalOut_(E, d, v));
    if (main && r.ok) P.direct = k2NotArrSay_(E, r, U.text);
  },
  arrive_item(E, U, P, main) {
    const its = k2Names_(U, ["item"]).slice(0, 5).map((h) => h.obj), v = U.vendors[0], d = U.dates[0] ? U.dates[0].d : "", r = its.length || v ? k2ItemArr_(E, its.length ? its : v, d ? { d: d } : {}) : null;
    if (r) { k2Put_(P, "itemarr", k2Say_(r, (x) => k2ItemArrTxt_(E, x))); if (main && r.ok) P.direct = k2ItemArrSay_(E, r, U.text); }
    its.slice(0, 2).forEach((it) => k2CardPut_(E, P, it.name));
  },
  arrive_unset(E, U, P, main) { const r = k2Unset_(E, k2DateOf_(U, E.today)); k2Put_(P, "unset", r.ok ? k2UnsetTxt_(E, r) : "(" + r.why + ")"); if (main && r.ok) P.direct = k2UnsetSay_(E, r); },
  arrive_diff(E, U, P, main) { const r = k2OrdDiff_(E, k2DateOf_(U, "")); k2Put_(P, "diff", k2Say_(r, (x) => k2OrdDiffTxt_(E, x))); if (main && r.ok) P.direct = k2OrdDiffSay_(E, r); },
  ordered(E, U, P, main) {
    const d = k2DateOf_(U, E.today), r = k2Ordered_(E, d); if (!r.ok) { k2Put_(P, "ord", "(" + r.why + ")"); return; }
    const head = k2DayName_(E, d) + "에 시킨 것 " + r.n + "개", tok = k2ListPut_(P, r.n, head, k2OrderedTxt_(E, r)); k2Put_(P, "ord", "[" + head + (r.src ? " · " + r.src : "") + "]" + (r.notes || []).map((n) => "\n- " + n).join(""));
    if (main) P.direct = "**" + k2DayName_(E, d) + "에 시킨 것은 " + r.n + "개예요.**\n" + tok + (r.notes || []).map((n) => "\n- " + n).join("") + (r.src ? "\n(" + r.src + ")" : "");
  },
  cal(E, U, P, main) { const v = U.vendors[0] || ""; k2Put_(P, "cal", k2CalOut_(E, k2DateOf_(U, k2Add_(E.today, 1)), v)); if (main && v && !U.dates.length && !U.range) P.direct = k2CalSay_(E, v); },

  // ---- 고기 · 메뉴 · 매출 ----
  meat_check(E, U, P, main) {
    const rep = k2MeatParse_(U.text, E), r = k2MeatCmp_(E, rep); if (!r.ok) { k2Put_(P, "meat", "(" + r.why + ")"); return; }
    k2Put_(P, "meat", k2MeatCmpTxt_(E, r)); if (main) P.direct = k2MeatCmpSay_(E, r);
  },
  meat_ask(E, U, P, main) {
    const sp = k2Span_(U, k2SoldDay_(E, U), k2SoldDay_(E, U)), ds = k2Range_(sp[0], sp[1], 14), rs = ds.map((d) => k2Meat_(E, d));
    rs.forEach((m, i) => k2Put_(P, "meat." + ds[i], k2Say_(m, (x) => k2MeatTxt_(E, x)))); const cut = k2Names_(U, ["meat"]).map((h) => h.name);
    if (main && rs.length === 1 && rs[0].ok) P.direct = k2MeatSay_(E, rs[0], cut);
  },
  sales(E, U, P, main) {
    const now = K2_NOW_RE.test(U.text) && !U.range, sp = now && !U.dates.length ? [E.today, E.today] : k2Span_(U, k2SalesDay_(E), k2SalesDay_(E));
    if (sp[0] === sp[1]) {
      const d = k2Day_(E, sp[0]); k2Put_(P, "day", k2DayTxt_(E, d)); if (main && d.gross > 0) P.direct = k2DaySay_(E, d, U.text);
      else if (main && sp[0] === E.today && !(d.gross > 0)) { const y = k2Day_(E, k2Add_(E.today, -1)); k2Put_(P, "yday", k2DayTxt_(E, y)); P.direct = k2NoSaleSay_(E, d, y, U.text); }
    }
    else { const r = k2Sales_(E, sp[0], sp[1]); k2Put_(P, "sales", k2Say_(r, (x) => k2SalesTxt_(E, x))); if (main) P.direct = k2SalesSay_(E, r, U.text); }
    if (!main || sp[1] > E.today) k2Put_(P, "around", k2AroundTxt_(E, k2Around_(E, sp[0], sp[1])));
  },
  sales_cmp(E, U, P, main) {
    const t = k2Pair_(E, U), fc = /포캐스트|포케스트|forecast|예상|목표/i.test(U.text), two = U.dates.length > 1 || /전주|지난\s?주보다|저번\s?주보다|전달|지난\s?달보다|작년|견주|비교/.test(U.text);
    const r = k2Sales_(E, t[0][0], t[0][1]), one = t[0][0] === t[0][1]; k2Put_(P, "sales", k2Say_(r, (x) => k2SalesTxt_(E, x))); if (main && fc && !two) P.direct = one ? k2DaySay_(E, k2Day_(E, t[0][0]), U.text) : k2SalesSay_(E, r, U.text);
    if (!fc || two) { const c = k2SalesCmp_(E, t[0], t[1]); k2Put_(P, "cmp", k2Say_(c, (x) => k2SalesCmpTxt_(E, x))); if (main && !fc && (U.dates.length || U.range)) P.direct = k2SalesCmpSay_(E, c); }
    if (fc) k2Put_(P, "learn", k2LearnTxt_(E, "포캐스트")); k2Put_(P, "around", k2AroundTxt_(E, k2Around_(E, t[0][0], t[0][1])));
  },
  menu(E, U, P, main) {
    const sp = k2Span_(U, k2SoldDay_(E, U), k2SoldDay_(E, U)), names = k2MenuWords_(U), grew = K2_CMP_RE.test(U.text);
    const r = k2Menu_(E, sp[0], sp[1], { names: names.length ? names : null, top: names.length ? 0 : 25 }); k2Put_(P, "menu", k2Say_(r, (x) => k2MenuTxt_(E, x)));
    if (main && r.ok && !grew && !/요일|평균/.test(U.text)) { P.direct = k2MenuSay_(E, r, U.text); if (!names.length && /(?:top|톱|상위|베스트)\s?\d|\d+\s?(?:위|개|가지)/i.test(U.text)) P.sure = 1; }
    if (grew) { const t = k2Pair_(E, U); k2Put_(P, "menucmp", k2Say_(k2MenuCmp_(E, t[0], t[1], { names: names.length ? names : null }), (x) => k2MenuCmpTxt_(E, x))); }
  },
  cust(E, U, P, main) {
    const sp = k2Span_(U, k2SalesDay_(E), k2SalesDay_(E)), r = k2Sales_(E, sp[0], sp[1]); k2Put_(P, "sales", k2Say_(r, (x) => k2SalesTxt_(E, x, { cust: 1 })));
    if (main) P.direct = sp[0] === sp[1] ? k2DaySay_(E, k2Day_(E, sp[0]), U.text) : k2SalesSay_(E, r, U.text);
  },
  event(E, U, P) { const sp = k2Span_(U, E.today, k2Add_(E.today, 6)); k2Put_(P, "around", k2AroundTxt_(E, k2Around_(E, sp[0], sp[1]))); k2Put_(P, "memo", k2MemoTxt_(E)); },

  // ---- 재고 · 발주 판단 ----
  short(E, U, P, main) {
    const last = U.dates.concat(U.range ? [{ d: U.range.to }] : []).map((x) => x.d).filter((d) => d >= E.today).sort().slice(-1)[0], r = k2Short_(E, last || k2Add_(E.today, 3), { vendor: U.vendors[0] || "" });
    k2Put_(P, "short", k2Say_(r, (x) => k2ShortTxt_(E, x))); if (main && r.ok && !U.names.length) { P.direct = k2ShortSay_(E, r, U.by); P.sure = U.by === "vendor"; } if (!E.app) k2CtxPut_(E, P); k2Put_(P, "memo", k2MemoTxt_(E));
    k2Names_(U, ["item"]).slice(0, 3).forEach((h) => k2CardPut_(E, P, h.obj.name));
  },
  item(E, U, P, main) {
    const its = k2Names_(U, ["item"]); if (main && its.length && its.length <= 3 && !U.dates.some((x) => x.d !== E.today) && !U.range) { const s = its.map((h) => k2ItemSay_(E, k2ItemCard_(E, h.obj.name), U.text)); if (s[0]) P.direct = s.filter(Boolean).join("\n\n"); } its.slice(0, 5).forEach((h, i) => k2CardPut_(E, P, h.obj.name, i < 2)); if (!E.app) k2CtxPut_(E, P);
    if (its.length > 5) k2Put_(P, "more", "(이름이 맞는 품목이 더 있음: " + its.slice(5, 20).map((h) => h.name).join(", ") + ")");
    k2Names_(U, ["prep"]).slice(0, 3).forEach((h) => k2Put_(P, "prep." + h.id, k2PrepLine_(E, h.obj.name)));
  },
  order_chk(E, U, P) { k2Put_(P, "chk", k2Say_(k2OrderChk_(E), (x) => k2OrderChkTxt_(E, x))); if (!E.app) k2CtxPut_(E, P); k2Put_(P, "memo", k2MemoTxt_(E)); k2Names_(U, ["item"]).slice(0, 3).forEach((h) => k2CardPut_(E, P, h.obj.name)); },
  why_rec(E, U, P) { const its = k2Names_(U, ["item"]).slice(0, 3); if (!its.length) K2_PACK.order_chk(E, U, P); its.forEach((h) => k2CardPut_(E, P, h.obj.name, true)); if (!E.app) k2CtxPut_(E, P); },
  whatif(E, U, P) {
    const pct = (U.nums.filter((x) => x.u === "%")[0] || {}).v, won = (U.nums.filter((x) => x.u === "만" || x.u === "원" || x.u === "천")[0] || null), g = won ? won.v * (won.u === "만" ? 1e4 : won.u === "천" ? 1e3 : 1) : 0, d = k2DateOf_(U, E.today), down = /줄|빠지|떨어|적|안\s?되|낮/.test(U.text);
    const r = k2WhatIf_(E, g > 0 ? { d: d, gross: g } : { pct: pct ? (down ? -Math.abs(pct) : pct) : 20, d: U.dates[0] ? d : "" }); k2Put_(P, "whatif", k2Say_(r, (x) => k2WhatIfTxt_(E, x))); if (!E.app) k2CtxPut_(E, P);
  },
  prep(E, U, P, main) {
    const ns = k2Names_(U, ["prep"]).map((h) => (h.obj ? h.obj.name : h.name)), s = k2PrepSay_(E, P, ns); if (ns.length) k2Put_(P, "prep", k2PrepTxt_(E, ns)); else { const deep = U.judge || K2_PRIO_RE.test(U.text); k2Put_(P, "prep", k2PrepTxt_(E, [], !deep) + (s.tok ? "\n전체 목록 표시: " + s.tok : "")); }
    if (main && s.text) P.direct = s.text; if (!E.app) k2CtxPut_(E, P); k2Names_(U, ["prep"]).slice(0, 2).forEach((h) => k2RecPut_(E, P, h.id));
  },

  // ---- 레시피 ----
  recipe(E, U, P, main) {
    const rs = k2RecHits_(E, U); if (rs.length === 1) { const r = k2Rec_(E, rs[0].id); if (r.ok && k2ScaleBy_(E, U, r)) { K2_PACK.recipe_scale(E, U, P, main); return; } } rs.slice(0, 3).forEach((h) => k2RecPut_(E, P, h.id)); if (!rs.length || rs.length > 3) K2_PACK.kb(E, U, P);
    if (main && rs.length === 1) { const r = k2Rec_(E, rs[0].id); if (r.ok) P.direct = k2RecSay_(E, r, U.text); }
  },
  recipe_scale(E, U, P, main) {
    const h = k2RecHits_(E, U)[0]; if (!h) { K2_PACK.kb(E, U, P); return; }
    const r = k2Rec_(E, h.id); k2RecPut_(E, P, h.id); if (!r.ok) return;
    const by = k2ScaleBy_(E, U, r), s = by ? k2Scale_(E, r, by) : null; k2Put_(P, "scale", s ? k2Say_(s, (x) => k2ScaleTxt_(E, x)) : "(얼마로 다시 계량할지 질문에서 못 찾음)");
    if (main && s && s.ok) { P.direct = k2ScaleSay_(E, r, s, by); P.sure = 1; } // 남은 낱말("2배합"의 2)까지 뜻을 찾은 것
  },
  prep_need(E, U, P, main) {
    const line = k2Names_(U, ["line"])[0] || k2MenuLine_(E, U), prep = k2Names_(U, ["prep"])[0], cnt = k2Orders_(U); if (!line && !prep) { K2_PACK.kb(E, U, P); return; }
    const raw = !prep && line ? k2Names_(U, ["item"])[0] : null, id = line ? line.id : prep.id, n = cnt > 0 ? k2Need_(E, id, cnt, line && prep ? { ing: prep.obj ? prep.obj.name : prep.name } : raw ? { ing: raw.id } : {}) : null;
    if (n) k2Put_(P, "need", k2Say_(n, (x) => k2NeedTxt_(E, x))); [line, prep].filter(Boolean).forEach((h) => k2RecPut_(E, P, h.id)); if (prep) k2Put_(P, "prepline", k2PrepLine_(E, prep.obj ? prep.obj.name : prep.name));
    if (raw && n && n.ok) P.sure = 1; if (main && n && n.ok) P.direct = k2NeedSay_(E, n, !!(U.follow && U.follow.on) && !/\d/.test(U.text));
  },
  recipe_info(E, U, P, main) {
    const rs = k2RecHits_(E, U); rs.slice(0, 3).forEach((h) => k2RecPut_(E, P, h.id)); if (main && rs.length === 1 && (K2_SAY_W.test(U.text) || K2_SAY_LIFE.test(U.text))) { const r = k2Rec_(E, rs[0].id); if (r.ok && r.kind === "prep") P.direct = k2RecSay_(E, r, U.text); }
    K2_PACK.kb(E, U, P); k2Names_(U, ["item"]).slice(0, 2).forEach((h) => k2CardPut_(E, P, h.obj.name));
  },
  kb(E, U, P) { const ks = k2Know_(E, U.text, { max: 5, chars: 6000, names: U.names }); if (ks.length) k2Put_(P, "know", "[매장 학습 자료에서 찾은 것]\n" + ks.map((k) => "■ " + k.t + "\n" + k.x).join("\n\n")); const c = k2CoreSec_(E, U.text); if (c) k2Put_(P, "core", "[매장 규칙]\n" + c); },

  // ---- 그 밖 ----
  memo(E, U, P, main) { if (main && /메모|공지|게시판/.test(U.text) && !/쿠폰|휴무|왜|어떻/.test(U.text)) P.direct = k2MemoSay_(E); k2Put_(P, "memo", k2MemoTxt_(E) || "(적어 둔 매장 메모 없음)"); k2Put_(P, "around", k2AroundTxt_(E, k2Around_(E, E.today, k2Add_(E.today, 2)))); },
  pl(E, U, P) {
    const ds = U.range ? k2Range_(U.range.from, U.range.to, 31) : U.dates.map((x) => x.d), r = k2Pl_(E); k2Put_(P, "pl", k2Say_(r, (x) => k2PlTxt_(E, x, { days: ds.length ? ds : null })));
    if (/인건|labor|레이버|스케줄|근무|시간|명/i.test(U.text)) k2Put_(P, "hr", k2HrTxt_(E, E.hr_, ds.length ? { days: ds } : {}) || "(HR 보드 자료 없음)");
  },
  gw(E, U, P) { k2Put_(P, "gw", k2GwTxt_(E, k2Gw_(E))); },
  howto(E, U, P) { if (E.guide) k2Put_(P, "guide", E.guide(U.text)); if (E.map) k2Put_(P, "map", "[앱 화면 지도]\n" + E.map); },
  mem(E, U, P) { // 기억하라는 말은 바로 앞 답에 대한 것일 때가 많다: 앞 질문의 자료를 다시 만들어 새 규칙대로 답까지 하게 한다
    const p = k2Prev_(E); if (!p) return; const V = k2PrevU_(E, p); if (!/^(mem|chat|howto|dev|relay|pickle|ask_claude)$/.test(V.k)) { K2_PACK[V.k](E, V, P, false); k2Put_(P, "prev", "[바로 앞 질문] " + p.q.t + "\n→ 기억할 말이 이 답에 대한 것이면, 한 줄로 알린 뒤 새 규칙대로 이 답을 다시 냄(목록은 표시로)"); }
  },
  ask_claude(E, U, P) { k2SubjPut_(E, U, P); },
  pickle(E, U, P) { k2SubjPut_(E, U, P); },
  dev(E, U, P) { k2Put_(P, "dev", k2DevTxt_(E)); K2_PACK.howto(E, U, P); },
  plan(E, U, P) {
    k2Put_(P, "brief", k2BriefOf_(E)); if (E.app) { k2Put_(P, "short", k2Say_(k2Short_(E, k2Add_(E.today, 2)), (x) => k2ShortTxt_(E, x))); k2Put_(P, "chk", k2Say_(k2OrderChk_(E), (x) => k2OrderChkTxt_(E, x))); k2Put_(P, "prep", k2PrepTxt_(E, [], true)); const u = k2Unset_(E, E.today); if (u.ok) k2Put_(P, "unset", k2UnsetTxt_(E, u)); } else k2CtxPut_(E, P);
    k2Put_(P, "memo", k2MemoTxt_(E)); k2Put_(P, "around", k2AroundTxt_(E, k2Around_(E, E.today, k2Add_(E.today, 2)))); k2Put_(P, "gw", k2GwTxt_(E, k2Gw_(E)));
  },
  why(E, U, P) { k2SubjPut_(E, U, P, true); },
  chat(E, U, P, main) {
    if (main && U.tone === "thanks") { P.direct = "네, 필요하면 또 불러 주세요."; return; }
    if (main && U.tone === "ack") { P.direct = "네, 알겠어요. 필요하면 또 불러 주세요."; return; }
    if (main && U.tone === "greet" && !U.dates.length && !U.rest.length) P.direct = k2HelloSay_(E);
    if (U.tone === "greet" || U.dates.some((x) => x.s >= 0) || /크리스마스|성탄|설날|추석|연휴|휴일|주말|불금|생일|새해|신정|졸업|방학|비\s?와|눈\s?와|춥|더워|바쁘|한가/.test(U.text)) { k2Put_(P, "brief", k2BriefOf_(E)); k2Put_(P, "memo", k2MemoTxt_(E)); k2Put_(P, "around", k2AroundTxt_(E, k2Around_(E, E.today, k2Add_(E.today, 1)))); }
  },
};

// 까닭을 물을 때: 무엇에 대한 까닭인지 보고 견줄 자료를 여러 쪽에서 모은다
function k2SubjPut_(E, U, P, deep) {
  const its = k2Names_(U, ["item"]).slice(0, 2), menus = k2Names_(U, ["menu", "line"]).slice(0, 3), d = k2DateOf_(U, "");
  its.forEach((h) => k2CardPut_(E, P, h.obj.name, true)); k2Names_(U, ["prep"]).slice(0, 2).forEach((h) => { k2RecPut_(E, P, h.id); k2Put_(P, "prep." + h.id, k2PrepLine_(E, h.obj.name)); });
  if (deep && menus.length) { const t = k2Pair_(E, U); k2Put_(P, "menucmp", k2Say_(k2MenuCmp_(E, t[0], t[1], { names: menus.map((h) => (h.kind === "menu" ? h.name : h.obj.ko || h.name)) }), (x) => k2MenuCmpTxt_(E, x))); }
  if (deep && (/매출|gross|손님|객수|장사|바빴|한가|포캐스트|예상/i.test(U.text) || (!its.length && !menus.length && d && d <= E.today))) {
    const day = d && d <= E.today ? d : k2LastDay_(E), same = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => k2Add_(day, -7 * i));
    k2Put_(P, "day", k2DayTxt_(E, k2Day_(E, day))); const rs = same.map((x) => k2Day_(E, x)).filter((x) => x.gross > 0);
    if (rs.length) k2Put_(P, "same", "[같은 요일 지난 " + rs.length + "번] 평균 Gross " + k2Man_(k2Avg_(rs.map((x) => x.gross))) + (rs.some((x) => x.cust > 0) ? " · 평균 객수 " + k2Num_(k2Avg_(rs.filter((x) => x.cust > 0).map((x) => x.cust))) + "명" : "") + "\n" + rs.map((x) => "- " + k2Md_(x.d) + " " + k2Man_(x.gross) + (x.cust > 0 ? " · " + x.cust + "명" : "") + (x.aov > 0 ? " · 객단가 " + k2Num_(x.aov) + "원" : "") + (x.fc > 0 ? " · 포캐스트 대비 " + k2Pct_(x.gross, x.fc, 0) : "")).join("\n"));
    k2Put_(P, "around", k2AroundTxt_(E, k2Around_(E, k2Add_(day, -1), day))); k2Put_(P, "sold", k2SoldTxt_(E, day, day));
    k2Put_(P, "menucmp", k2Say_(k2MenuCmp_(E, [day, day], [k2Add_(day, -28), k2Add_(day, -1)], {}), (x) => k2MenuCmpTxt_(E, x))); k2Put_(P, "learn", k2LearnTxt_(E, "요일"));
  }
  if (!P.packs.length) k2Put_(P, "brief", k2BriefOf_(E));
}
const k2BriefOf_ = (E) => { const b = k2Brief_(E); return typeof b === "string" ? b : b && b.ok ? b.text || k2BriefTxt_(E, b) : ""; };
// 품목 카드(지금) + 기록(지난 날)
function k2CardPut_(E, P, name, hist) {
  const c = k2ItemCard_(E, name); if (c.ok) k2Put_(P, "card." + name, k2ItemCardTxt_(E, c));
  if (hist || !c.ok) k2Put_(P, "hist." + name, k2Say_(k2ItemHist_(E, name, 21), (x) => k2ItemHistTxt_(E, x)));
}
const k2RecPut_ = (E, P, id) => k2Put_(P, "rec." + id, k2Say_(k2Rec_(E, id), (x) => k2RecTxt_(E, x)));
// 예전 폰(계산 값 JSON 을 안 보내는 판)은 화면 글을 그대로 붙인다
const k2CtxPut_ = (E, P) => { if (E.ctx) k2Put_(P, "ctx", "[폰 화면 자료]\n" + (E.ctx.length > 45000 ? E.ctx.slice(0, 45000) + "\n(길어서 여기까지)" : E.ctx)); };
// 늘었나 줄었나를 묻는 말("오늘"의 '늘'은 아님)
const K2_CMP_RE = /올랐|오른|늘었|늘어|줄었|줄어|빠졌|빠진|떨어졌|대비|비교|추세|요즘|인기/;
// 말한 메뉴 이름. 한 낱말이 여러 메뉴에 걸리면("파스타" · "그랑") 그 낱말 그대로 넘겨 갈래 전체를 센다
function k2MenuWords_(U) {
  const by = new Map(); k2Names_(U, ["menu", "line"]).forEach((h) => { const k = h.s >= 0 ? h.s + "-" + h.e : h.id; if (!by.has(k)) by.set(k, []); by.get(k).push(h); });
  return Array.from(by.values()).map((a) => { const h = a[0], w = h.s >= 0 ? U.text.slice(h.s, h.e).trim() : ""; return a.length > 1 && w ? w : h.kind === "menu" ? h.name : h.obj.ko || h.obj.short || h.name; }).filter((x, i, l) => l.indexOf(x) === i);
}
// 견줄 두 기간: 말한 두 날(기간)이 있으면 그것, 하나면 그 앞 같은 길이(하루면 4주 앞 같은 요일까지)
function k2Pair_(E, U) {
  if (U.range) { const n = k2Diff_(U.range.from, U.range.to) + 1, o = U.dates.map((x) => x.d).filter((d) => d < U.range.from || d > U.range.to)[0]; return [[U.range.from, U.range.to > E.today ? k2LastDay_(E) : U.range.to], o ? [o, o] : [k2Add_(U.range.from, -n), k2Add_(U.range.from, -1)]]; }
  if (U.dates.length > 1) return [[U.dates[0].d, U.dates[0].d], [U.dates[1].d, U.dates[1].d]];
  if (U.dates.length) return [[U.dates[0].d, U.dates[0].d], [k2Add_(U.dates[0].d, -28), k2Add_(U.dates[0].d, -1)]];
  const e = k2LastDay_(E); return [[k2Add_(e, -13), e], [k2Add_(e, -41), k2Add_(e, -14)]];
}
// 매출을 날짜 없이 물으면: 오늘 값이 있으면 오늘, 없으면 어제
const k2SalesDay_ = (E) => (k2Day_(E, E.today).gross > 0 ? E.today : k2Add_(E.today, -1));
const k2RecHits_ = (E, U) => k2Names_(U, ["prep", "line"]);
// 메뉴 이름 → 라인 레시피
function k2MenuLine_(E, U) { const h = k2Names_(U, ["menu"])[0]; if (!h) return null; E.kv.need(["map"]); const l = (k2Obj_(E, "map").menu || {})[h.name], r = l && k2Recs_(E).filter((x) => x.kind === "line" && x.name === l)[0]; return r ? { id: r.id, kind: "line", name: k2RecName_(r), obj: r } : null; }
const k2Orders_ = (U) => { const n = U.nums.filter((x) => /^(개|오더|인분|명|장|접시|그릇|판)$/.test(x.u) || !x.u)[0]; return n ? n.v : 0; };
// 계량 기준(배수 · 완성량 · 재료 하나의 양): 이번 글에서 찾고, 이어 묻기면 앞에서 한 말(같은 레시피 얘기)에서 찾는다
function k2ScaleBy_(E, U, r) {
  const own = U.names.filter((h) => h.id === r.id && h.s >= 0), by = k2ScaleAsk_(E, r, U.text, own), again = U.tone === "annoyed" || U.tone === "correct"; // "그 레시피 있잖아"처럼 되짚는 말도 앞의 기준을 잇는다
  if (by || !(again || (U.follow && U.follow.on && /^recipe/.test(U.follow.u.k)))) return by;
  const pk = E.src === "pickle", L = E.hist.filter((m) => m && m.r === "u" && m.t && (m.src === "pickle") === pk && E.now - k2At_(m.at) < 90 * 6e4).slice(-4).reverse();
  for (let i = 0; i < L.length; i++) { const f = k2Find_(E, String(L[i].t), { kinds: ["prep", "line"] }).hits; if (f.length && !f.some((h) => h.id === r.id)) continue; const b = k2ScaleAsk_(E, r, String(L[i].t), f.filter((h) => h.id === r.id)); if (b) return b; }
  return null;
}

// 프랩(폰의 프랩 화면): exp 예상 = 유통기한 안에 쓸 양 · need 목표 = 예상 + 여유(내일 아침 몫) · have 센 재고 · mk 만들 양 = 목표 − 재고(재고를 넣은 것만) · use 오늘 하루 쓸 양
const k2PrepAll_ = (E) => (E.app && Array.isArray(E.app.prep) ? E.app.prep : []).filter((p) => p.need > 0 || p.exp > 0 || p.have != null);
// 화면과 같은 자리수: g · cc 는 정수, 나머지는 소수 한 자리(만들 양 · 목표는 올림)
const k2PrepQ_ = (v, u, up) => { const n = Number(v) || 0; if (/^(g|cc)$/.test(u || "")) return k2Num_(n > 1e-9 ? Math.max(1, up ? Math.ceil(n - 1e-9) : Math.round(n)) : 0, 0) + (u || ""); return k2Num_(n > 1e-9 ? Math.max(0.1, (up ? Math.ceil(n * 10 - 1e-6) : Math.round(n * 10)) / 10) : 0, 1) + (u || ""); };
const k2PrepRow_ = (p) => (p.code ? p.code + " " : "") + p.name + " · 예상 " + k2PrepQ_(p.exp, p.unit) + (p.shelf ? "(" + p.shelf + "일치)" : "") + " · 오늘 하루 " + k2PrepQ_(p.use, p.unit) + " · 목표 " + k2PrepQ_(p.need, p.unit, true) + (p.have != null ? " · 센 재고 " + k2PrepQ_(p.have, p.unit) + (p.mk > 0 ? " → 만들 양 " + k2PrepQ_(p.mk, p.unit, true) : " → 충분") : "") + (p.hot ? " · " + p.hot : "");
function k2PrepTxt_(E, names, brief) {
  const a = k2PrepAll_(E); if (!a.length) return ""; const pick = names && names.length ? a.filter((p) => names.indexOf(p.id) >= 0 || names.indexOf(p.name) >= 0) : a, cnt = a.filter((p) => p.have != null), mk = cnt.filter((p) => p.mk > 0);
  if (names && names.length && !pick.length) return "";
  const head = "[프랩 · 앱 프랩 화면 " + (E.app.hm || "") + "] 오늘 쓰는 프랩 " + a.length + "개 · 재고를 넣은 것 " + cnt.length + "개" + (cnt.length ? " · 만들 것 " + mk.length + "개" : "(아직 안 세서 만들 양은 모름)");
  if (brief) return head + (mk.length ? "\n- 만들 것: " + mk.map((p) => p.name + " " + k2PrepQ_(p.mk, p.unit, true)).join(" · ") : "");
  return head + "\n(예상 = 유통기한 안에 쓸 양 · 목표 = 예상 + 내일 아침 여유 · 만들 양 = 목표 − 센 재고)\n" + pick.map((p) => "- " + k2PrepRow_(p)).join("\n");
}
const k2PrepLine_ = (E, name) => k2PrepTxt_(E, [name]);

// 남은 낱말이 뜻을 바꾸지 않는 말끝뿐인가("지난주 매출 어땠어" 의 어땠어)
const K2_SOFT = /^(?:해야|하면|어때|어떰|어땠|어떻|됐|되었|나왔|나오|했|한거|이야|인데|좀|그냥|지금|혹시|요즘|현재|다시|빨리|바로|제발|근데|그럼|아니|야|요|욤|염|줘|주세요|궁금|체크|확인)[가-힣]{0,4}$/;
// 바로 답해도 되는 질문인가: 낱말을 모두 이해했고, 판단을 묻는 말이 없고, 뜻이 하나일 때(물음이 여럿이면 물음마다 바로 답할 수 있을 때)
const K2_FAM = { arrive: "a", arrive_item: "a", arrive_not: "a", arrive_unset: "a", ordered: "a", cal: "a", meat_check: "m", meat_ask: "m", menu: "m", recipe: "r", recipe_scale: "r", prep_need: "r", recipe_info: "r", prep: "r", kb: "r", sales: "s", cust: "s", sales_cmp: "s" };
// 무엇을 먼저 할지 고르는 질문은 목록이 아니라 판단이 답이다
const K2_PRIO_RE = /(?:뭐|뭘|무엇|무얼|어디|어떤\s?(?:거|것)|어느\s?(?:거|것))\s?부터|먼저|우선\s?순위|우선으로|급한\s?(?:거|것|순|대로)|중요한\s?(?:거|것|순)|순서대로\s?(?:해|알려)/;
// "그 레시피 있잖아": 못 찾았다고 한 것을 짚어 주는 말. 레시피 이름 하나가 또렷하면 사과 대신 그 레시피를 바로 준다
const k2Have_ = (U) => U.tone === "annoyed" && K2_FAM[U.k] === "r" && U.names.length === 1 && U.names[0].score >= 95 && /(?:있|잇)\s?(?:잖|자나|는데|다고|다니까|어)/.test(U.text);
function k2DirectOk_(U, o, sure) {
  if ((o && o.imgs || []).length || U.act || (/^(correct|annoyed|praise)$/.test(U.tone) && !k2Have_(U))) return false;
  if (U.k === "meat_check") return true;
  const top = U.intents[0]; if (U.judge || K2_DEEP_RE.test(U.text) || K2_PRIO_RE.test(U.text) || !(U.cover >= (sure || (U.rest.length && U.rest.every((x) => K2_SOFT.test(x))) ? 0.55 : 0.8)) || !top || !(top.p >= 0.6)) return false;
  return !!U.parts || !U.intents.some((x) => x.k !== U.k && x.p >= 0.55 && top.p - x.p < 0.1 && (K2_FAM[x.k] || x.k) !== (K2_FAM[U.k] || U.k));
}
// 바로 앞 문답 { q, a }. 같은 쪽(앱끼리 · 피클끼리) · 30분 안. pk 를 주면 그쪽 것
function k2Prev_(E, pk) {
  const src = pk === undefined ? E.src === "pickle" : pk, L = E.hist.filter((m) => m && m.t); let a = null;
  for (let i = L.length - 1; i >= 0; i--) { if (L[i].r === "a") { a = L[i]; continue; } if ((L[i].src === "pickle") === src) return E.now - k2At_(L[i].at) < 30 * 6e4 ? { q: L[i], a: a } : null; a = null; }
  return null;
}
// 앞 질문을 그때의 대화로 다시 이해한 것(add: 덧붙일 말)
function k2PrevU_(E, p, add) { const F = Object.create(E); F.hist = E.hist.slice(0, E.hist.indexOf(p.q)); return k2Ask_(F, String(p.q.t) + (add || "")); }
// "ㅇㅇ" 가 쿠리의 물음 · 권유("다 보려면 말해 주세요")에 대한 대답이면 그 질문을 전부 다시 답한다
const K2_OFFER = /말(?:씀)?(?:만)?\s?(?:해|하)\s?(?:주세요|줘|면)|드릴까요|할까요|볼까요|줄까요|원하(?:시)?면|필요하(?:시)?면/;
function k2AckU_(E, U) {
  if (U.k !== "chat" || U.tone !== "ack") return U; const p = k2Prev_(E); if (!p || !p.a || !K2_OFFER.test(String(p.a.t).slice(-300))) return U;
  const V = k2PrevU_(E, p, " 전부 다 보여줘"); if (/^(chat|mem)$/.test(V.k)) return U; V.said = U.text; V.all = true; return V;
}
const k2SideOn_ = (U) => !!U.side && !((U.intents[0] || {}).p >= 0.6);
function k2Packets_(E, U, o) {
  const P = { packs: [], lists: {}, direct: "", errs: [] }, seen = {}, N = U.parts && U.parts.length > 1 ? U.parts.slice(0, 3) : null;
  const run = (k, main, V) => { if (!K2_PACK[k] || (!V && seen[k])) return; seen[k] = 1; try { K2_PACK[k](E, V || U, P, main); } catch (err) { P.errs.push(k + ": " + String((err && err.message) || err).slice(0, 160)); if (main) P.direct = ""; } };
  if (N) { // 물음이 여럿: 물음마다 그 이름 · 날짜로 따로 찾고, 모두 바로 답할 수 있을 때만 이어 붙인다
    const ds = N.map((p) => { P.direct = ""; run(p.k, true, Object.assign({}, U, p, { intents: [{ k: p.k, p: p.p, why: "" }], parts: null, follow: null })); return P.direct; }); P.direct = N.length === U.parts.length && ds.every(Boolean) ? ds.join("\n\n") : "";
  } else { // 불만 · 정정이면 앞 질문의 뜻으로 자료를 다시 만든다(U.follow 가 뜻 · 이름 · 날짜를 이어 준다)
    if (!k2SideOn_(U)) run(U.k, true); // 피클과 나눈 말에 덧붙인 한마디는 제 뜻이 흐리면 아래에서 피클의 질문으로 푼다
    U.intents.filter((x) => x.k !== U.k && x.p >= 0.45).slice(0, 2).forEach((x) => run(x.k, false));
  }
  // 이름은 잡혔는데 그 이름의 자료가 하나도 없으면 카드 · 레시피를 붙인다
  if (U.names.length && !P.packs.length) { try { k2SubjPut_(E, U, P); } catch (err) { P.errs.push("subj: " + err.message); } }
  if (U.act) { k2Put_(P, "act", "[쿠리가 직접 못 하는 일을 부탁함] 앱 칸 입력 · 설정 바꾸기 · MIS 전송은 사람이 앱에서 함. 어느 화면에서 하는지 알려 주기"); if (E.guide) k2Put_(P, "guide", E.guide(U.text)); }
  if (U.near && U.near.length) k2Put_(P, "near", "(꼭 맞는 이름을 못 찾음 · 가까운 이름: " + U.near.map((h) => h.name).join(", ") + ")");
  if (U.side) { // KM 이 피클과 나눈 말에 한마디 한 것: 피클의 질문을 지금 자료로 다시 계산해 같이 준다
    const p = k2Prev_(E, true); try { const V = p ? k2PrevU_(E, p) : k2Ask_(E, U.side.q); if (K2_PACK[V.k] && !/^(chat|mem)$/.test(V.k)) K2_PACK[V.k](E, V, P, false); if (V.k === "meat_check") V.dates.slice(0, 2).forEach((x) => k2Put_(P, "meat." + x.d, k2Say_(k2Meat_(E, x.d), (r) => k2MeatTxt_(E, r)))); } catch (err) { P.errs.push("side: " + err.message); }
    k2Put_(P, "side", "[바로 앞에 피클이 물은 말] " + U.side.q + (p && p.a ? "\n쿠리가 한 답: " + String(p.a.t).slice(0, 1200) : "") + "\n→ 지금 말은 이 답에 덧붙인 것. 위 자료로 다시 견준 결과를 첫 줄에");
  }
  if (!P.packs.length && !/^(chat|mem|howto)$/.test(U.k)) { run("kb", false); try { k2Put_(P, "brief", k2BriefOf_(E)); } catch (err) { P.errs.push("brief: " + err.message); } }
  if (P.direct && !k2DirectOk_(U, o, P.sure)) P.direct = ""; else if (P.direct && k2Have_(U)) P.direct = "맞아요, 있어요.\n" + P.direct;
  return P;
}
