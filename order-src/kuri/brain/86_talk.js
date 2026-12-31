// ---- 쿠리 두뇌 · 이끌기 (이해 → 꾸러미 → 바로 답 또는 모델 → 검산) ----
// 구글 서비스는 쓰지 않는다: 모델 부르기 · 보내기 · 기억하기는 S(90_chat.js 가 넘겨 줌)로만.
//  S = { call(body) → { d } | { err, retry }, act(name, input) → 결과 글, calc(식), guide(말), kb, ms() → 지난 ms, room(1|-1) 하루 질문 수 }

// 모델 설정. 시험(dry)에서는 o.cfg 로 바꿔 견준다
const K2_BRAIN = {
  fast: { model: "claude-sonnet-5-5", effort: "low", thinking: { type: "between_tools" }, max: 6000, rounds: 3 },
  deep: { model: "claude-opus-5-5", effort: "medium", max: 12000, rounds: 5 },
};
// 자료를 여럿 견줘 까닭 · 판단을 내야 하는 질문만 깊은 두뇌로. 정해진 계산은 꾸러미가 이미 했으므로 '계산 · 레시피'라는 말만으로는 안 올린다
const K2_DEEP_RE = /왜|이유|원인|분석|전략|계획|개선|검토|따져|깊게|꼼꼼|근거|어떻게\s?하면|어쩌|괜찮(?:을|아|은|겠)|판단|추측|의심|이상(?:해|한|하)|말이\s?(?:돼|되)|맞(?:아|는\s?거|는지)|틀(?:렸|린|려)/;
function k2Deep_(U, o) {
  if (o && (o.brain === "fast" || o.brain === "deep")) return o.brain === "deep";
  if (o && o.imgs) return true;
  if (/^(why|plan|whatif)$/.test(U.k)) return true;
  return K2_DEEP_RE.test(U.text) && !/^(chat|howto|mem|relay|dev|pickle|ask_claude|meat_check)$/.test(U.k);
}

// 지난 대화 → 모델 메시지. 같은 곳(앱끼리 · 피클끼리)의 6시간 안 네 번까지, 피클은 이어 묻기일 때만
function k2HistMsgs_(E, U) {
  const pairs = []; let cur = null;
  E.hist.forEach((m) => { if (!m || !m.t) return; if (m.r === "u") { cur = { src: m.src === "pickle" ? "pickle" : "app", u: m, a: [] }; pairs.push(cur); } else if (cur) cur.a.push(m); });
  const on = !!(U.follow && U.follow.on), src = E.src === "pickle" ? "pickle" : "app";
  if (src === "pickle" && !on) return [];
  const use = pairs.filter((p) => p.src === src && p.a.length && E.now - k2At_(p.u.at) < 6 * 36e5).slice(-4), out = [];
  use.forEach((p, i) => {
    const near = i === use.length - 1, cut = (t, n) => (t.length > n ? t.slice(0, n) + "\n…(뒤 줄임)" : t);
    out.push({ role: "user", content: "(" + k2When_(E, p.u.at) + ") " + cut(String(p.u.t), 600) + (p.u.img ? "\n(사진 " + p.u.img + "장을 같이 보냈음 · 답은 그 사진을 보고 씀)" : "") });
    out.push({ role: "assistant", content: p.a.map((a) => (a.src === "claude" ? "(개발 담당 클로드가 쓴 답) " : "") + cut(String(a.t), near ? 2500 : 700)).join("\n\n") });
  });
  return out;
}
// 이해한 것을 모델에게 보이는 글
const K2_KNAME = { arrive: "그날 입고 목록", arrive_not: "그날 안 오는 것", arrive_item: "언제 들어오나", arrive_unset: "재고에 안 넣은 입고", arrive_diff: "시킨 것과 온 것의 차이", ordered: "시킨 목록", cal: "업체 발주 달력", meat_check: "미트카운트 대조", meat_ask: "미트카운트", recipe: "레시피", recipe_scale: "레시피 계량", prep_need: "필요한 프랩 양", recipe_info: "레시피 정보", sales: "매출", sales_cmp: "매출 비교", menu: "메뉴 판매", cust: "객수", short: "모자랄 품목", item: "품목 재고 · 사용", order_chk: "넣은 발주 점검", why_rec: "추천 이유", whatif: "매출이 바뀌면", prep: "프랩", memo: "메모 · 공지", event: "행사 · 날씨 · 판촉", pl: "손익 · 인건비", gw: "GW 전송", howto: "앱 쓰는 법", kb: "매뉴얼 · 규정", mem: "기억", ask_claude: "클로드에게 묻기", pickle: "피클에게 전하기", dev: "앱 고쳐 달라", plan: "오늘 할 일", why: "까닭 · 판단", chat: "짧은 말" };
function k2AskTxt_(E, U) {
  if (k2SideOn_(U)) return "뜻: 바로 앞 피클의 질문('" + U.side.q.replace(/\s+/g, " ").slice(0, 60) + "')과 쿠리 답에 KM이 덧붙인 말";
  const b = ["뜻: " + (K2_KNAME[U.k] || U.k) + U.intents.slice(1, 3).filter((x) => x.p >= 0.45).map((x) => " / " + (K2_KNAME[x.k] || x.k)).join("")];
  if (U.dates.length) b.push("날짜: " + U.dates.slice(0, 4).map((x) => (x.w ? x.w + " = " : "") + k2Md_(x.d)).join(", ")); if (U.range) b.push("기간: " + (U.range.w ? U.range.w + " = " : "") + k2Md_(U.range.from) + "~" + k2Md_(U.range.to));
  const nm = Array.from(new Set(U.names.map((h) => h.name))); if (nm.length) b.push("이름: " + nm.slice(0, 6).join(", "));
  if (U.follow && U.follow.on && U.follow.q) b.push("앞 질문에 이어 묻는 말: '" + String(U.follow.q).replace(/\s+/g, " ").slice(0, 80) + "'");
  if (U.all) b.push("줄이지 말고 전부");
  return b.join("\n");
}
function k2NowTxt_(E) { const h = E.hr; return k2Md_(E.today) + " " + E.hm + " · " + (E.night ? "새벽(방금 마감한 영업일은 " + k2Md_(k2Add_(E.today, -1)) + ")" : h < 11 ? "영업 전" : h < 14.5 ? "영업 중 · 발주 마감 14:30 전" : h < 21 ? "영업 중 · 발주 마감 지남" : "마감 뒤"); }

// 질문 하나를 끝까지 푼다 → { reply, path: "direct"|"fast"|"deep"|"data", model, usage, tl:[도구], acts:{ pk, dv, ck, mm }, bad:[…], U, P, err }
function k2Run_(E, text, o, S) {
  const U = k2AckU_(E, k2Ask_(E, text)), P = k2Packets_(E, U, o), acts = { pk: 0, dv: 0, ck: 0, mm: 0 }, tl = [];
  const base = { U: U, P: P, tl: tl, acts: acts, usage: null, bad: [], model: "" };
  if (P.direct && !o.noDirect && !(o.imgs || []).length) { const g = k2Ground_(P.direct, { q: text, data: k2PackTexts_(P), lists: P.lists }); return Object.assign(base, { reply: g.text, path: "direct", bad: g.bad }); }
  const deep = k2Deep_(U, { brain: o.brain, imgs: (o.imgs || []).length }), data = k2PackTexts_(P);
  const dataOnly = (why) => { const t = P.packs.map((p) => p.x).join("\n\n"), full = k2Ground_(t, { q: text, data: data, lists: P.lists }).text; return t ? Object.assign(base, { reply: why + "\n\n" + (full.length > 3000 ? full.slice(0, 3000) + "\n…" : full), path: "data" }) : Object.assign(base, { err: why }); };
  if (S.room && !S.room(1)) return dataOnly("오늘 쿠리 생각 횟수를 다 써서, 계산한 자료만 보여 드려요.");
  const mem = E.mem.map((m) => m.id + " " + m.t).join("\n"), body = k2Body_(E, U, P, o, deep, mem);
  const run = k2Loop_(E, body, deep, o, S, tl, acts, data);
  if (run.err) { if (S.room) S.room(-1); return dataOnly(run.err + " 계산한 자료만 먼저 보여 드려요."); }
  let g = k2Ground_(run.reply, { q: text + "\n" + mem, data: data, lists: P.lists });
  // 자료에 없는 숫자가 있으면 한 번만 고쳐 쓰게 한다. 고친 답이 더 나쁘면 앞 답을 쓴다
  if (!g.ok && S.ms() < 70000 && !o.noFix) {
    body.messages.push({ role: "assistant", content: run.d.content }, { role: "user", content: "[검산] 아래는 자료나 도구 결과에서 못 찾은 값이에요.\n" + g.bad.slice(0, 8).map((b) => "- " + b.num + " (" + String(b.line || "").slice(0, 80) + ") " + (b.why || "")).join("\n") + "\n자료에 있는 값으로 고치거나, 계산이 필요하면 calc 로 하고, 근거가 없으면 그 줄을 빼 주세요. 고친 답 전체만 다시 씁니다(고쳤다는 말은 쓰지 않습니다)." });
    const r2 = k2Loop_(E, body, deep, o, S, tl, acts, data);
    if (!r2.err) { const g2 = k2Ground_(r2.reply, { q: text + "\n" + mem, data: data, lists: P.lists }); base.fixed = [g.bad.length, g2.bad.length]; if (g2.bad.length < g.bad.length) { g = g2; run.d = r2.d; } }
  }
  return Object.assign(base, { reply: g.text, path: run.deep ? "deep" : "fast", model: run.d.model || body.model, usage: S.usage || null, bad: g.bad });
}
const k2PackTexts_ = (P) => P.packs.map((p) => p.x).concat(Object.keys(P.lists || {}).map((k) => P.lists[k].text));
function k2Body_(E, U, P, o, deep, mem) {
  const c = Object.assign({}, K2_BRAIN[deep ? "deep" : "fast"], (o.cfg || {})[deep ? "deep" : "fast"]), T = (tag, x) => (x ? "<" + tag + ">\n" + x + "\n</" + tag + ">\n\n" : "");
  const lists = Object.keys(P.lists || {}).map((k) => "[[" + k + "]] = " + (P.lists[k].head || P.lists[k].n + "개 목록") + " (답에 이 표시만 쓰면 앱이 아래 목록 전체로 바꿔 넣음)\n" + P.lists[k].text).join("\n\n");
  const facts = T("오늘", k2NowTxt_(E)) + T("배운 말", mem) + T("이해", k2AskTxt_(E, U)) + T("자료", P.packs.map((p) => p.x).concat(lists ? [lists] : []).join("\n\n") || "(이 질문에 맞게 미리 찾은 자료 없음 · 필요하면 도구로 찾음)");
  const ask = "질문: " + (U.said ? U.said + " (앞 질문 '" + U.text + "' 에 대한 대답)" : U.text) + ((o.imgs || []).length ? "\n(사진 " + o.imgs.length + "장" + (o.reimg ? " · 앞 질문 때 보낸 사진을 앱이 다시 붙인 것" : "") + ")" : "");
  const content = (o.imgs || []).map((m) => ({ type: "image", source: { type: "base64", media_type: m.t, data: m.d } })).concat([{ type: "text", text: facts, cache_control: { type: "ephemeral" } }, { type: "text", text: ask }]);
  const body = { model: c.model, max_tokens: c.max, system: [{ type: "text", text: K2_SYS, cache_control: { type: "ephemeral" } }, { type: "text", text: "[이번 질문에 맞는 안내]\n" + k2Play_(U, { imgs: (o.imgs || []).length }) + (E.src === "pickle" ? "\n" + K2_PICKLE : "") }],
    tools: K2_TOOLS.concat(o.kb ? K2_KB_TOOLS : []), messages: k2HistMsgs_(E, U).concat([{ role: "user", content: content }]), output_config: { effort: c.effort }, fallbacks: "default" };
  if (c.thinking) body.thinking = c.thinking;
  return body;
}
// 모델 부르기 + 도구 돌기. 깊은 두뇌가 안 되면 빠른 두뇌로, 빠른 두뇌는 한 번 더
function k2Loop_(E, body, deep, o, S, tl, acts, data) {
  const c = K2_BRAIN[deep ? "deep" : "fast"], limit = deep ? 100000 : 45000; let again = 0, isDeep = deep;
  delete body.tool_choice;
  for (let round = 0; ; round++) {
    let r = S.call(body);
    if (r.err && r.retry && !again) {
      again = 1;
      if (isDeep) { // 다른 모델은 앞 모델의 생각 블록을 못 읽으므로 뺀다
        isDeep = false; const f = Object.assign({}, K2_BRAIN.fast, (o.cfg || {}).fast); body.model = f.model; body.max_tokens = f.max; body.output_config = { effort: f.effort }; if (f.thinking) body.thinking = f.thinking; else delete body.thinking;
        body.messages = body.messages.map((m) => (m.role === "assistant" && Array.isArray(m.content) ? Object.assign({}, m, { content: m.content.filter((x) => x && x.type !== "thinking" && x.type !== "redacted_thinking") }) : m));
      }
      r = S.call(body);
    }
    if (r.err) return { err: r.err };
    const d = r.d, uses = (d.content || []).filter((x) => x && x.type === "tool_use");
    if (d.stop_reason === "refusal") return { err: "이 질문에는 답할 수 없다고 해요." };
    if (d.stop_reason !== "tool_use" || !uses.length) {
      const t = (d.content || []).filter((x) => x && x.type === "text").map((x) => x.text).join("").trim();
      if (!t) return { err: "답이 비어 있어요." };
      return { d: d, deep: isDeep, reply: d.stop_reason === "max_tokens" ? t.replace(/\n[^\n]*$/, "") + "\n(길어서 여기까지예요)" : t };
    }
    body.messages.push({ role: "assistant", content: d.content }, { role: "user", content: uses.map((u) => {
      let out = "", bad = false; tl.push(u.name);
      try { out = String(k2ToolRun_(E, u.name, u.input, Object.assign({}, S, { act: (n, i) => { const x = S.act(n, i); if (x.done) acts[x.done]++; return x.text; } })) || "결과 없음"); } catch (err) { bad = true; out = "못 함: " + String((err && err.message) || err).slice(0, 160); }
      if (out.length > 12000) out = out.slice(0, 12000) + "\n(길어서 여기까지 · 더 좁혀서 다시 찾기)";
      data.push(out); return Object.assign({ type: "tool_result", tool_use_id: u.id, content: out }, bad ? { is_error: true } : {});
    }) });
    if (round >= c.rounds - 1 || S.ms() > limit) body.tool_choice = { type: "none" };
    if (round > c.rounds) return { err: "도구만 부르다 답을 못 썼어요." };
  }
}
