// GW 공통 규칙 · 발주 전송: 보낸 것 그대로(지문) · 넣기 전 확인 · 전송 상태 지키기 · 확인창 · 마감 · 최종 대조
const DEADLINE = 14 * 60 + 30; /* 기본 주문 마감 14:30 (계획 파일 deadline 이 있으면 그것) */

// 전송 요청에 붙이는 '보낸 그대로': items = { 품목코드: 수량 } · 지문 h 로 도중에 깨지거나 바뀐 것을 앎
//  zero = 앱에서 분명히 0으로 지운 코드 → 이 코드만 MIS 를 0으로 만들어도 됨(그 밖의 MIS 줄은 그대로 둠)
const reqText = (day_, items, zero) => day_ + "|" + Object.keys(items).sort().map((c) => c + ":" + items[c]).join(",") + "|" + arr(zero).slice().sort().join(",");
function req(day_, lines, zero) {
  const items = {}, bad = [];
  arr(lines).forEach((l) => { const q = num(l.q), c = str(l.code).trim(); if (!q.ok || q.v == null || q.v === 0) return; if (!c) { bad.push(str(l.name)); return; } items[c] = (items[c] || 0) + q.v; });
  const z = [...new Set(arr(zero).map((c) => str(c).trim()).filter((c) => c && !(c in items)))];
  const n = Object.keys(items).length, sum = Object.keys(items).reduce((a, c) => a + items[c], 0);
  return { v: 1, day: day_, items: items, zero: z, n: n, sum: Math.round(sum * 1000) / 1000, h: hash(reqText(day_, items, z)), ...(bad.length ? { nocode: bad.slice(0, 20) } : {}) };
}
// 받은 요청이 그대로인지: "" = 괜찮음, 아니면 까닭. 폰이 칸마다 찍는 도장(items._at)은 품목이 아님 → 빼고 봄 (안 빼면 도장이 찍힌 멀쩡한 요청이 모두 '깨짐'이 됨)
function reqBad(r, today) {
  if (!isObj(r) || !isObj(r.items)) return "보낸 목록이 없음";
  if (r.v !== 1) return "모르는 꼴의 요청";
  if (r.day !== today) return `${mdw(r.day)} 발주라 오늘(${mdw(today)}) 넣지 않음`;
  const its = Object.assign({}, r.items); delete its._at;
  const ks = Object.keys(its), sum = Math.round(ks.reduce((a, c) => a + n0(its[c]), 0) * 1000) / 1000;
  if (ks.length !== r.n || sum !== r.sum || hash(reqText(r.day, its, r.zero)) !== r.h) return "보낸 수량이 깨짐 (합계·지문이 다름)";
  return "";
}

// ---------- 앱 ↔ MIS 칸 하나를 어떻게 할지 (이 표 하나로만 정함) ----------
//  지난 대조값 misKnown = { date, at, q: { 코드: 앱과 MIS가 맞았던 수량 }, p: { 코드: 넣으려 했으나 확인을 못 한 수량 }, u: { 코드: 1 }(옛 기록의 '확인 못 함') }
//  r = { app: 앱 품목이면 1, q: 보낸 수량(보낸 목록에 없으면 null), z: 앱에서 분명히 0으로 지웠으면 1, m: 지금 MIS 수량, k: 지난 q 값, p: 지난 p 값, u: 지난 u 값 } (모르면 undefined)
//  → { act, q } · same 이미 같음 · set 이 수량을 넣음 · follow 사람이 MIS에서 고친 값이라 앱을 그 값으로 · keep 앱 품목이 아니라 그대로 둠 · left 앱 칸이 비었는데 지운다는 말이 없어 그대로 두고 알림
//  11/28 KM "앱이 MIS를 따라가야지": MIS가 지난번에 맞춘 값(또는 우리가 넣으려던 값)이 아니면 사람이 고친 것 → 따라감. 그대로면 앱에서 바꾼 것 → 앱 값을 넣음
function cell(r) {
  const m = n0(r.m), has = (v) => v !== undefined && v !== null; if (!r.app) return m > 0 ? { act: "keep", q: m } : { act: "same", q: 0 };
  const want = r.q > 0 ? r.q : r.z ? 0 : null, ours = has(r.p) ? m === n0(r.p) || m === n0(r.k) : has(r.u) ? true : has(r.k) ? m === n0(r.k) : m === 0;
  if (want === null) return !(m > 0) ? { act: "same", q: 0 } : ours ? { act: "left", q: m } : { act: "follow", q: m };
  if (m === want) return { act: "same", q: m };
  return ours ? { act: "set", q: want } : { act: "follow", q: m };
}
// 이번 전송 뒤의 대조값: 오늘 것에 합침(이번에 안 연 주문그룹의 값을 잊지 않게). got = 다시 읽어 확인한 { 코드: MIS 수량 } · pend = 넣었으나 확인을 못 한 { 코드: 넣으려던 수량 }
function knownNext(prev, day_, got, pend, now) {
  const same = isObj(prev) && prev.date === day_, q = Object.assign({}, same && isObj(prev.q) ? prev.q : {}, got || {}), p = Object.assign({}, same && isObj(prev.p) ? prev.p : {}), u = Object.assign({}, same && isObj(prev.u) ? prev.u : {});
  Object.keys(got || {}).forEach((c) => { delete p[c]; delete u[c]; }); Object.keys(pend || {}).forEach((c) => { p[c] = n0(pend[c]); });
  return { date: day_, at: now, q: q, ...(Object.keys(p).length ? { p: p } : {}), ...(Object.keys(u).length ? { u: u } : {}) };
}
// 앱에서 0으로 지운 코드: 지난번에 MIS에 있었는데(또는 넣다 만 것) 지금 보낼 목록에 없는 앱 품목. isApp(코드) = 앱 품목인지 → 보내기 전 확인 창에 이름을 보이고 요청의 zero 로 보냄
function zeroOf(known, day_, items, isApp) {
  if (!isObj(known) || known.date !== day_) return []; const all = Object.assign({}, known.q || {}, known.p || {});
  return Object.keys(all).filter((c) => all[c] > 0 && !(n0((items || {})[c]) > 0) && (!isApp || isApp(c))).sort();
}

// 품목별 평소 수량 배우기: days = { "YYYY-MM-DD": [{ code, qty }] } (그날 앞의 기록만 넣기) → { code: [가장 큰 값, 가운데 값, 번 수] }
function ranges(days_, upTo) {
  const by = {}; Object.keys(days_ || {}).sort().forEach((d) => { if (upTo && d >= upTo) return; const one = {}; arr(days_[d]).forEach((r) => { const q = n0(r.qty), c = str(r.code); if (c && q > 0) one[c] = (one[c] || 0) + q; }); Object.keys(one).forEach((c) => { (by[c] = by[c] || []).push(one[c]); }); });
  const out = {}; Object.keys(by).forEach((c) => { const a = by[c]; out[c] = [Math.max.apply(null, a), med(a), a.length]; }); return out;
}
// 넣기 직전 확인. lines = [{ code, name, q, v(업체) }] · ctx = { ranges, last: 오늘 앞 전송 { code: q }, max: 한 줄 최대(기본 999), left: 마감까지 분 }
//  → { stop: [절대 넣으면 안 되는 줄], warn: [넣되 사람에게 보일 줄], n, sum }. stop 은 '맞을 수가 없는 값'만(깨진 수량). 많고 적음은 warn
function check(lines, ctx) {
  const x = ctx || {}, stop = [], warn = [], seen = {}, rg = x.ranges || {}, top = x.max || 999; let sum = 0, n = 0;
  arr(lines).forEach((l) => {
    const c = str(l.code), q = num(l.q), nm = str(l.name) || c, add = (to, k, why) => to.push({ code: c, name: nm, q: l.q, k: k, why: why });
    if (!q.ok || q.v == null) return add(stop, "nan", "수량을 읽을 수 없음");
    if (q.v < 0) return add(stop, "neg", "수량이 0보다 작음");
    if (q.v !== Math.round(q.v)) return add(stop, "dec", `수량이 소수(${q.v})`);
    if (q.v > top) return add(stop, "top", `한 줄 최대 ${top}개를 넘음`);
    if (!c) { if (q.v > 0) add(warn, "nocode", "품목코드가 없어 MIS에 못 넣음"); return; }
    if (c in seen) { add(stop, "dup", "같은 품목코드가 두 번 있음"); return; } seen[c] = 1;
    if (!q.v) return; n++; sum += q.v;
    const r = rg[c];
    if (r && r[2] >= 4) {
      const mx = r[0], md_ = r[1];
      if (q.v >= 10 && q.v === md_ * 10) add(warn, "typo", `평소 ${md_}개의 10배 · 0이 하나 더 붙었는지 확인`);
      else if (q.v >= 11 && q.v % 11 === 0 && q.v / 11 <= mx && q.v > mx * 2) add(warn, "typo", `평소 많아야 ${mx}개 · 숫자가 두 번 눌렸는지 확인`);
      else if (q.v > mx * 2 && q.v > md_ * 3 && q.v - mx >= 4) add(warn, "big", `지금까지 많아야 ${mx}개(보통 ${md_}개)`);
    } else if (q.v > 50) add(warn, "big", r ? `기록이 ${r[2]}번뿐인 품목인데 ${q.v}개` : `발주 기록이 없는 품목인데 ${q.v}개`);
  });
  const kinds = {}; warn.forEach((w) => { kinds[w.k] = (kinds[w.k] || 0) + 1; });
  return { stop: stop, warn: warn, n: n, sum: Math.round(sum * 1000) / 1000, kinds: kinds };
}

// 전송 상태 지키기 (서버 잠금 안에서 부름). cur = 지금 값 · next = 쓰려는 값(합친 뒤)
//  ctx = { now, alive: 도는 창이 마지막으로 소식 낸 때(ms), mine: 맡은 창이 쓴 것(이름·표가 맞음), fresh: 번호는 작지만 방금 누른 새 전송(폰 시계가 늦음) }
//  → { act: "write" | "keep", why, value? } · keep = 안 씀(지금 값을 돌려줌)
const LIVE = 45e3; /* 이 안에 소식이 있으면 '아직 넣는 중'으로 봄 */
function guardPush(cur, next, ctx) {
  const x = ctx || {}, now = x.now || Date.now(), W = (value, why) => ({ act: "write", why: why || "", ...(value ? { value: value } : {}) }), K = (why) => ({ act: "keep", why: why });
  if (!isObj(next)) return next == null ? K("비우기는 안 됨") : K("모양이 이상함");
  if (!isObj(cur) || cur.id == null) return next.id == null || next.status === "pending" ? W() : K("맡은 적 없는 전송의 결과");
  const st = str(cur.status), to = str(next.status);
  if (next.id !== cur.id) {
    if (to !== "pending") return K("지난 전송의 늦은 결과");
    if (typeof next.id === "number" && typeof cur.id === "number" && next.id < cur.id && !x.fresh) return K("더 새 전송이 이미 있음");
    if (next.date && next.date !== kst(now).day) return K("오늘 발주가 아님");
    return W();
  }
  /* 확장이 먼저 '멈춤'으로 적은 뒤에 온 맡은 창의 진짜 결과: 받고 '모름' 표시를 뗌 */
  if (st === "error" && cur.ext && x.mine && /^(done|error)$/.test(to)) { const v = { ...next }; delete v.ext; delete v.unsure; return W(v, "늦게 온 진짜 결과"); }
  if (to === st && st !== "running") return x.mine || st === "pending" || st === "cancel" ? W() : K("이미 끝난 전송");
  if (st === "pending") {
    if (to === "running") return next.by ? W() : K("맡은 창 이름이 없음");
    if (to === "error" || to === "cancel") return W();
    return K("맡지 않은 전송은 끝낼 수 없음");
  }
  if (st === "running" || st === "cancel") {
    if (to === "pending") return x.mine ? W() : K("이미 맡은 전송");
    if (x.mine) return W();
    if (to === "cancel") return st === "running" ? W() : K("이미 취소하는 중");
    if (to === "running") return next.by && next.by === cur.by ? W() : K("다른 창이 맡음");
    if (to === "error") { /* 확장이 '창이 닫힘·시간 넘김'으로 적는 길: 아직 소식이 오는 중이면 안 덮음. 소식이 끊겼으면 적되, 어디까지 넣었는지 모른다는 표시를 함 */
      if (x.alive && now - x.alive < LIVE) return K("아직 넣는 중");
      return W({ ...next, ext: 1, by: cur.by, startAt: cur.startAt, unsure: 1 }, "소식 끊김");
    }
    return K("맡은 창이 아님");
  }
  return K("이미 끝난 전송");
}

// MIS 확인창·알림창 글 나누기 → { k: ok 넘어가도 됨 · note 알릴 것 · bad 넣으면 안 됨/안 들어감 · new 처음 봄, key }
//  key = 숫자를 # 으로 바꾼 글(같은 창을 같은 것으로 셈). known = 지금까지 성공한 전송에서 본 key 목록
const DLG_OK = /저장\s*하시겠습니까|저장되었습니다|저장\s*(이\s*)?완료|정상(적으로)?\s*(처리|저장)|최근 ?\d+일|조회되었습니다|변경된 (내용|데이터)이 없/;
const DLG_BAD = /마감|시간이 (지|아)|주문 ?가능|실패|오류|에러|권한이|로그인|세션|중복|불가|할 수 없/;
const DLG_NOTE = /확인하세요|없습니다|아닙니다|초과|부족|단종|중지/;
function dlg(text, known) {
  const t = tidy(text, 200), key = tidy(t.replace(/\d+(,\d{3})*/g, "#"), 80); if (!t) return { k: "ok", key: "" };
  const k = DLG_BAD.test(t) && !DLG_OK.test(t) ? "bad" : DLG_OK.test(t) ? "ok" : DLG_NOTE.test(t) ? "note" : arr(known).indexOf(key) >= 0 ? "ok" : "new";
  return { k: k, key: key, t: t };
}

// 마감까지 남은 시간 (분, 지났으면 음수)
const leftMin = (now, end) => (end == null ? DEADLINE : end) - kst(now).hm;

// 최종 대조: 보낸 것(items) ↔ 마감 뒤 MIS 주문현황 줄 → { n 견준 품목, same, diff, miss, extra, pct }
//  diff = 둘 다 있는데 수량이 다름 · miss = 보냈는데 MIS에 없음 · extra = MIS에만 있음(다른 사람이 넣은 것일 수 있음)
//  alt = { 코드: [같은 품목의 다른 코드] } 이면 그 코드로 들어간 것도 같은 품목으로 봄
function match(items, rows, o) {
  const x = o || {}, name = x.names || {}, alt = x.alt || {}, mis = {}, used = {}, diff = [], miss = [], extra = [], nm = (c) => str(name[c]) || c; let same = 0;
  arr(rows).forEach((r) => { const c = str(r.code), q = n0(r.qty); if (!c) return; mis[c] = (mis[c] || 0) + q; if (!name[c] && r.name) name[c] = r.name; });
  Object.keys(items || {}).forEach((c) => {
    const q = n0(items[c]); if (!(q > 0)) return; const cs = [c].concat(arr(alt[c]).map(str)).filter((k) => mis[k] > 0); cs.forEach((k) => { used[k] = 1; });
    const got = cs.reduce((a, k) => a + mis[k], 0);
    if (!got) miss.push({ code: c, name: nm(c), app: q, mis: 0 }); else if (Math.abs(got - q) > 1e-9) diff.push({ code: c, name: nm(c), app: q, mis: got }); else same++;
  });
  Object.keys(mis).forEach((c) => { if (!used[c] && mis[c] > 0) extra.push({ code: c, name: nm(c), app: 0, mis: mis[c] }); });
  const n = same + diff.length + miss.length;
  return { n: n, same: same, diff: diff, miss: miss, extra: extra, pct: n ? same / n : null };
}
function matchSay(m, o) {
  const x = o || {}; if (!m || !m.n) return "";
  const li = (a, f) => a.slice(0, x.max || 6).map(f).join(", ") + (a.length > (x.max || 6) ? ` 외 ${a.length - (x.max || 6)}개` : "");
  if (!m.diff.length && !m.miss.length) return `MIS 최종 주문과 ${m.n}개 모두 같아요${m.extra.length ? ` · MIS에만 있는 ${m.extra.length}개(${li(m.extra, (r) => `${r.name} ${r.mis}`)})` : ""}`;
  return `MIS 최종 주문과 다른 품목 ${m.diff.length + m.miss.length}개` + (m.miss.length ? ` · MIS에 없음: ${li(m.miss, (r) => `${r.name} ${r.app}`)}` : "") + (m.diff.length ? ` · 수량 다름: ${li(m.diff, (r) => `${r.name} 앱 ${r.app}/MIS ${r.mis}`)}` : "");
}
// 끝난 전송 한 건을 쉬운 말로: { head, lines[], do, lv }. p = misPush(또는 이력 한 줄) — 숫자·품목은 res(구조)가 있으면 그것으로, 없으면 text 에서
function pushSay(p, o) {
  const x = o || {}, now = x.now || Date.now(), st = str(p && p.status), r = (p && p.res) || {}, lines = [], left = x.left == null ? leftMin(now) : x.left;
  const li = (a, n) => arr(a).slice(0, n || 8).join(", ") + (arr(a).length > (n || 8) ? ` 외 ${arr(a).length - (n || 8)}개` : "");
  const k = st === "done" ? "" : p && p.code ? p.code : code(p && p.text), took = p && p.doneAt && p.at ? dur(p.doneAt - p.at) : "";
  let head = "", lv = 0;
  if (st === "done") head = `${hhmm(p.doneAt)} MIS 저장 완료 · ${p.saved == null ? "" : `${p.total}개 중 ${p.saved}개`}${took ? ` · ${took}` : ""}`;
  else if (st === "error") { lv = codeOf(k).lv; head = k === "cancel" ? "전송을 취소했어요" : `${hhmm(p.doneAt || now)} ${codeOf(k).t}${p.total ? ` · ${p.total}개 중 ${p.saved || 0}개 저장` : ""}`; }
  else if (st === "cancel") head = "취소하는 중이에요"; else if (st === "running") head = `MIS에 넣는 중이에요 (${dur(now - (p.startAt || p.at || now))}째)`; else if (st === "pending") head = `매장 PC가 받기를 기다려요 (${dur(now - (p.at || now))}째)`;
  if (p && p.unsure) lines.push("어디까지 들어갔는지 확인하지 못했어요. 다시 보내면 MIS 값을 읽고 모자란 것만 넣어요");
  arr(r.miss).length && lines.push(`안 들어간 품목 ${r.miss.length}개: ${li(r.miss)}`);
  arr(r.adopt).length && lines.push(`MIS에서 직접 고친 값으로 앱을 맞춤 ${r.adopt.length}개: ${li(r.adopt)}`);
  arr(r.zero).length && lines.push(`앱에서 지워 MIS도 0으로 ${r.zero.length}개: ${li(r.zero)}`);
  arr(r.left).length && lines.push(`앱 칸은 비었는데 MIS에 남아 있는 품목 ${r.left.length}개: ${li(r.left)} · 지우려면 앱에서 0을 넣고 다시 보내기`);
  arr(r.keep).length && lines.push(`MIS에만 있어 그대로 둔 품목 ${r.keep.length}개: ${li(r.keep)}`);
  arr(r.nocode).length && lines.push(`품목코드가 없어 못 넣은 품목 ${r.nocode.length}개: ${li(r.nocode)}`);
  arr(r.warn).length && lines.push(`수량 확인 ${r.warn.length}개: ${li(r.warn, 5)}`);
  arr(r.dlg).length && lines.push(`MIS 안내: ${li(r.dlg, 3)}`);
  return { head: head.replace(/ · $/, ""), lines: lines, do: st === "error" ? advice(k, { kind: "order", left: left }) : "", lv: lv, code: k };
}
