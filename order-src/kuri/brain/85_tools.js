// ---- 쿠리 두뇌 · 도구 (꾸러미에 없는 것을 모델이 더 찾아볼 때) ----
// 목록과 차례는 늘 같아야 캐시가 맞는다. 계산은 모두 모듈 코드가 하고, 모델은 결과 글을 읽기만 한다.
const K2_TOOLS = (function () {
  const D = { type: "string", description: "YYYY-MM-DD" }, S = (d) => ({ type: "string", description: d }), N = (d) => ({ type: "number", description: d }), P = (o, d) => Object.assign({}, o, { description: o.description + " · " + d });
  const T = (name, description, props, req) => ({ name: name, description: description, input_schema: { type: "object", properties: props, required: req || Object.keys(props), additionalProperties: false } });
  return [
    T("arrivals", "하루의 입고를 전부 봅니다: 시킨 것 · 지난 날이면 실제로 온 것 · 업체별 개수. 지난 날, 오늘, 앞으로 올 날 모두 됩니다.", { date: D }),
    T("delivery_calendar", "그날 어느 업체가 오고 안 오는지, 언제까지 시켜야 오는지, 업체별 발주 요일과 휴무를 봅니다.", { date: D, vendor: S("업체 이름(하나만 볼 때)") }, ["date"]),
    T("item", "발주 품목 하나의 지금 재고 · 언제까지 가는지 · 올 것 · 추천 이유와, 지난 기록(센 재고 · 넣은 발주 · 입고 · 하루 사용)을 봅니다. 이름은 일부만 써도 됩니다.", { name: S("품목 이름"), days: N("지난 기록을 며칠 볼지(기본 14, 최대 45)") }, ["name"]),
    T("stock_report", "재고 전체를 훑습니다. short = 어느 날까지 모자랄 품목 · orders = 오늘 넣은 발주가 추천보다 적거나 많거나 빠진 것 · whatif = 매출이 바뀌면 모자랄 품목.", { kind: { type: "string", enum: ["short", "orders", "whatif"] }, until: P(D, "short · whatif 에서 이날까지"), sales_change_pct: N("whatif: 매출이 몇 % 바뀌나(20 = 20% 늘 때)") }, ["kind"]),
    T("recipe", "레시피 원문(재료와 양 · 완성량 · 유통기한 · 주의)과 배수 계산을 봅니다. 재료 하나를 기준으로 다시 계량하려면 ingredient·amount·unit, 배수면 factor, 메뉴 몇 개분에 프랩이 얼마나 드는지는 orders 를 줍니다.", { name: S("레시피 · 프랩 · 메뉴 이름이나 번호(2-14)"), ingredient: S("기준 재료"), amount: N("기준 재료의 양"), unit: S("g · kg · ml · L · ea"), factor: N("배수"), orders: N("메뉴 몇 개분") }, ["name"]),
    T("sales", "매출 기록: 날마다 Gross · 포캐스트 · 객수 · 순매출 · Total Sales 와 합계 · 평균 · 포캐스트 대비. compare 를 주면 두 기간을 견줍니다. 약 4달치.", { from: D, to: D, compare_from: P(D, "견줄 기간 첫날"), compare_to: P(D, "견줄 기간 끝날") }, ["from", "to"]),
    T("menu_sales", "메뉴 판매 수량과 매출 100만원당 판매. menu 를 주면 그 메뉴만(여러 개는 | 로), compare 를 주면 두 기간의 오르내림. 약 2달치, 오늘은 가장 늦게 받은 수집 기준.", { from: D, to: D, menu: S("메뉴 이름(일부)"), compare_from: P(D, "견줄 기간 첫날"), compare_to: P(D, "견줄 기간 끝날") }, ["from", "to"]),
    T("meat_count", "하루의 미트카운트: 스테이크 부위마다 몇 개 나갔는지와 어느 메뉴에서 나왔는지.", { date: D }),
    T("around", "날마다의 포캐스트 · 날씨 · 컨벤션 행사 · 판촉 · 근처 졸업식 · 품절 표시를 봅니다. 매출이나 사용량이 왜 달랐는지 까닭을 찾을 때 씁니다.", { from: D, to: D }),
    T("learned", "지난 기록에서 배운 버릇: 요일별 매출, 포캐스트가 어느 요일에 높고 낮은지, 메뉴 흐름, 객단가.", { topic: S("요일 · 포캐스트 · 메뉴 · 객단가 · 흐름") }),
    T("app_screen", "앱의 다른 화면 값을 봅니다(폰이 보낸 그대로).", { screen: S("화면 이름이나 낱말: 예) 프랩, 인벤토리, 정확도, 설정, Forecast, GW") }),
    T("knowledge_search", "매장 학습 자료(레시피 · 품목 규격 · 셀프라이프 · 운영 규칙 · 매뉴얼)와 앱 사용 안내에서 찾습니다. 못 찾으면 영어 이름이나 다른 낱말로 한 번 더 찾습니다.", { query: S("찾을 낱말 1~4개") }),
    T("calc", "계산기: + − × ÷ 괄호 ^ % 와 ceil · floor · round(값, 자릿수) · min · max · sum · avg. 천 단위 쉼표 없이 씁니다. 여러 줄이면 '이름: 식'으로 적고 다음 줄에서 그 이름을 쓸 수 있습니다.", { expr: S("예) 필요: 0.12*85\n박스: ceil(필요/10)") }),
    T("remember", "매장에서 가르쳐 준 것을 기억합니다. '기억해 · 앞으로 ~해'라고 했거나, 부르는 이름이나 계산 기준을 분명히 바로잡아 준 때만. 하루짜리 일 · 매출 · 비밀번호 · 사람 이름은 기억하지 않습니다.", { text: S("누가 언제 읽어도 뜻이 서는 한 문장. 부르는 이름이면 'A = B' 꼴") }),
    T("forget", "기억 하나를 지웁니다.", { id: S("<배운 말>에 적힌 번호, 예: m3") }),
    T("pickle_send", "폰의 피클(대장님 창구 AI)에게 글을 보냅니다. '피클에게 · 대장님께 전해 줘'라고 할 때만.", { text: S("결론 한 줄 → 근거(어디서 · 몇 시) → 확인할 것. 고객 이름 · 연락처는 뺌"), kind: { type: "string", enum: ["알림", "승인 요청", "질문", "전달"] } }),
    T("dev_request", "앱을 고치거나 기능을 더해 달라는 요청을 개발 담당 클로드에게 접수합니다. 앱을 바꿔 달라고 분명히 말했을 때만, 한 번에 한 가지씩.", { title: S("한 줄 제목 40자 안"), text: S("무엇을 · 어느 화면 어느 버튼에서 · 지금은 어떻고 · 어떻게 되면 끝인지. 모르는 것은 '모름'"), kind: { type: "string", enum: ["오류", "화면", "계산", "기능", "쿠리"] } }),
    T("claude_ask", "개발 담당 클로드에게 질문이나 전할 말을 보냅니다. '클로드한테 물어봐'라고 할 때, 또는 앱 코드나 계산 원리를 깊이 봐야 답할 수 있을 때. 답은 보통 1시간 안에 이 창으로 옵니다.", { text: S("질문과 이미 본 것(화면 · 숫자 · 시각)") }),
  ];
})();
// 지식 열쇠가 있는 폰에만 붙는 도구(본사 매뉴얼 전문). 목록 맨 뒤에 붙여 앞쪽 캐시를 살린다
const K2_KB_TOOLS = [
  { name: "kb_search", description: "본사 매뉴얼 전문(레시피북 · Shelf Life · 해동 · 온도 · 입고 검수 · POS · P&L)에서 찾습니다. knowledge_search 에 없을 때 씁니다.", input_schema: { type: "object", properties: { query: { type: "string" } }, required: ["query"], additionalProperties: false } },
  { name: "kb_read", description: "본사 매뉴얼의 한 섹션을 통째로 읽습니다(목록 전체가 필요할 때). 이름은 kb_search 결과의 대괄호 안 그대로.", input_schema: { type: "object", properties: { section: { type: "string" } }, required: ["section"], additionalProperties: false } },
];

// 도구 실행: 결과 글. S = 서버가 넘겨 주는 일 { act:{ pickle, dev, ask, remember, forget }, kb:{ search, read }, guide(말) }
function k2ToolRun_(E, name, inp, S) {
  const i = inp || {}, day = (x) => { const s = String(x || "").trim(); if (!k2IsDay_(s)) throw new Error("날짜는 YYYY-MM-DD 로 적음: " + s.slice(0, 20)); return s; };
  const one = (kinds) => { const r = k2Find_(E, String(i.name || ""), { kinds: kinds, max: 6 }); return r; };
  switch (name) {
    case "arrivals": { const d = day(i.date), a = k2Arr_(E, d); return a.ok ? k2ArrTxt_(E, a) : a.why; }
    case "delivery_calendar": { const d = day(i.date); return k2CalOut_(E, d, i.vendor); }
    case "item": {
      const r = one(["item"]), hs = r.hits.filter((h) => h.kind === "item").slice(0, 3); if (!hs.length) return "'" + String(i.name).slice(0, 40) + "' 품목을 못 찾음" + k2NearTxt_(r.near);
      return hs.map((h) => { const c = k2ItemCard_(E, h.obj.name), t = k2ItemHist_(E, h.obj.name, Math.min(45, Math.max(3, Number(i.days) || 14))); return (c && c.ok ? k2ItemCardTxt_(E, c) : h.name + " · 지금 재고: " + ((c && c.why) || "모름")) + "\n" + (t && t.ok ? k2ItemHistTxt_(E, t) : (t && t.why) || ""); }).join("\n\n") + (r.amb && r.hits.length > 3 ? "\n(이름이 여럿 맞음: " + r.hits.map((h) => h.name).join(", ") + ")" : "");
    }
    case "stock_report": {
      if (i.kind === "orders") { const r = k2OrderChk_(E); return r.ok ? k2OrderChkTxt_(E, r) : r.why; }
      const until = i.until ? day(i.until) : k2Add_(E.today, 3);
      if (i.kind === "whatif") { const r = k2WhatIf_(E, { pct: Number(i.sales_change_pct) || 0, until: until }); return r.ok ? k2WhatIfTxt_(E, r) : r.why; }
      const r = k2Short_(E, until); return r.ok ? k2ShortTxt_(E, r) : r.why;
    }
    case "recipe": {
      const r = one(["prep", "line", "menu"]), hs = r.hits.filter((h) => h.kind === "prep" || h.kind === "line").slice(0, i.ingredient || i.factor || i.orders ? 1 : 2);
      if (!hs.length) return "'" + String(i.name).slice(0, 40) + "' 레시피를 못 찾음" + k2NearTxt_(r.near);
      return hs.map((h) => {
        const rec = k2Rec_(E, h.id); if (!rec.ok) return rec.why; const out = [k2RecTxt_(E, rec)];
        if (i.orders > 0) { const n = k2Need_(E, h.id, Number(i.orders), i.ingredient ? { ing: String(i.ingredient) } : {}); out.push(n.ok ? k2NeedTxt_(E, n) : n.why); }
        else if (i.factor > 0 || (i.ingredient && i.amount > 0)) { const s = k2Scale_(E, rec, i.factor > 0 ? { factor: Number(i.factor) } : { ing: String(i.ingredient), amount: Number(i.amount), u: String(i.unit || "g") }); out.push(s.ok ? k2ScaleTxt_(E, s) : s.why); }
        return out.join("\n");
      }).join("\n\n") + (r.amb ? "\n(이름이 여럿 맞음: " + r.hits.map((h) => h.name).slice(0, 6).join(", ") + ")" : "");
    }
    case "sales": { const a = [day(i.from), day(i.to)]; if (i.compare_from) { const c = k2SalesCmp_(E, a, [day(i.compare_from), day(i.compare_to || i.compare_from)]); return c.ok ? k2SalesCmpTxt_(E, c) : c.why; } const s = k2Sales_(E, a[0], a[1]); return s.ok ? k2SalesTxt_(E, s) : s.why; }
    case "menu_sales": {
      const a = [day(i.from), day(i.to)], names = i.menu ? String(i.menu).split("|").map((x) => x.trim()).filter(Boolean) : null;
      if (i.compare_from) { const c = k2MenuCmp_(E, a, [day(i.compare_from), day(i.compare_to || i.compare_from)], { names: names }); return c.ok ? k2MenuCmpTxt_(E, c) : c.why; }
      const m = k2Menu_(E, a[0], a[1], { names: names, top: names ? 0 : 30 }); return m.ok ? k2MenuTxt_(E, m) : m.why;
    }
    case "meat_count": { const m = k2Meat_(E, day(i.date)); return m.ok ? k2MeatTxt_(E, m) : m.why; }
    case "around": { const a = day(i.from), b = day(i.to), r = k2Around_(E, a, b); return k2AroundTxt_(E, r) + "\n" + k2SoldTxt_(E, a, b); }
    case "learned": return k2LearnTxt_(E, String(i.topic || ""));
    case "app_screen": { const r = k2Sec_(E, String(i.screen || "")); return r.ok ? r.text : r.why; }
    case "knowledge_search": {
      const q = String(i.query || ""), ks = k2Know_(E, q, { max: 6, chars: 7000 }), g = S.guide ? S.guide(q) : "";
      return (ks.length ? ks.map((k) => "■ " + k.t + "\n" + k.x).join("\n\n") : "학습 자료에서 못 찾음") + (g ? "\n\n[앱 안내]\n" + g : "");
    }
    case "calc": return S.calc(i.expr);
    case "kb_search": return S.kb ? S.kb.search(i.query) : "이 폰은 지식 열쇠가 없어 매뉴얼 전문을 볼 수 없음";
    case "kb_read": return S.kb ? S.kb.read(i.section) : "이 폰은 지식 열쇠가 없어 매뉴얼 전문을 볼 수 없음";
    case "remember": case "forget": case "pickle_send": case "dev_request": case "claude_ask": return S.act(name, i);
  }
  return "그런 도구는 없음 · 쓸 수 있는 것: " + K2_TOOLS.map((t) => t.name).join(", ");
}
const k2NearTxt_ = (near) => (near && near.length ? " · 가까운 이름: " + near.slice(0, 5).map((h) => h.name).join(", ") : "");
// 그날 오는 업체 · 안 오는 업체 · 업체 달력을 한 글로
function k2CalOut_(E, d, vendor) {
  const L = [], s = k2Sched_(E, d), v = vendor ? (k2Find_(E, String(vendor), { kinds: ["vendor"], max: 1 }).hits[0] || {}).name || "" : "", hit = (x) => !v || x === v;
  L.push("[" + k2Md_(d) + " 업체별 입고 여부]");
  s.come.filter((x) => hit(x.v)).forEach((x) => L.push("- " + k2Vn_(x.v) + " 옴 · " + x.orders.map(k2Md_).join(" · ") + " 발주분"));
  s.none.filter((x) => hit(x.v)).forEach((x) => L.push("- " + k2Vn_(x.v) + " 안 옴 · " + x.why + (x.nextOrder ? " · 다음 발주 " + k2Md_(x.nextOrder) + (x.nextDeliv ? " → " + k2Md_(x.nextDeliv) + " 입고" : "") : "")));
  L.push("[업체별 발주 요일]");
  k2Cal_(E).filter((x) => hit(x.v)).forEach((x) => L.push("- " + x.vn + " " + (x.days ? x.days.map((n) => K2_W[n]).join("·") : "일요일 빼고 매일") + " 발주 · 영업일 " + x.lead + "일 뒤 입고" + ((x.off || []).filter((o) => o >= E.today).length ? " · 발주 안 되는 날 " + x.off.filter((o) => o >= E.today).map(k2Md_).join(", ") : "") + (x.note ? " · " + x.note : "")));
  return L.join("\n");
}
