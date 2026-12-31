// ---- 쿠리 두뇌 · 매장 지식 찾기 (질문에 맞는 자료 조각 고르기 · 규칙 글에서 관련 문단만) ----
// 조각 = { t 제목, k 찾는 말(| 로 이음), x 본문 }. 제목과 찾는 말로 먼저 고르고, 거기서 못 찾았을 때만 본문을 본다(본문은 100만 자가 넘을 수 있음).
// 이름 찾기(k2Find_)가 알아낸 이름을 함께 찾으므로 한글로 물어도 영어 제목의 레시피가 나온다. 이름 찾기가 없어도 낱말만으로 돌아간다.

const K2_KN_STOP = (function () { const o = Object.create(null); "오늘 내일 낼 어제 모레 지금 요즘 이번 지난 얼마 얼마나 얼마야 몇 몇개 몇개씩 몇개야 몇그람 몇그람씩 몇그람인데 몇시 몇타임 몇cc 몇온스 몇번 무엇 뭐 뭐야 뭐여 뭐지 뭔지 뭐뭐 뭐뭐들어가 뭐들어가 어떻게 어떻게해 어떡해 어디 언제 누가 왜 알려줘 알려 가르쳐줘 보여줘 보여 정리 정리해줘 찾아줘 설명 설명해줘 말해줘 해줘 해여해 해야해 있어 있나 있어요 있지 있는 없어 없나 필요 필요해 사용 사용량 레시피 레시피야 잇자나 있잖아 먼소리야 무슨소리야 그거 이거 저거 그럼 그리고 근데 다시 한번 전부 다 모두 항상 사진 자료 규칙 기준 기준으로 계량 정량 분량 좀 해 하면 하는 하는법 만드는 만드는법 만들어 방법 재료 들어가 들어가는 들어가요 들어오는 들어와 재고 입고 발주 품목 메뉴 개 되나 돼 되나요 하나 맞아 맞지 진짜 매출 이래 왜이래 몇도 몇시간 몇분 언제까지 혹시 제일 가장 급해 말고 반만 반배치 한배치 배치 배 한타임 타임 오더 쿠리 쿠리야 안녕 고마워".split(" ").forEach((w) => { o[k2N_(w)] = 1; }); return o; })();
// 무엇을 묻는지 알려 주는 말: 어느 것인지보다 훨씬 가볍게. 레시피 글에는 영어로 적혀 있어 같은 뜻 말도 함께 봄
const K2_KN_ASK = { "수율": "yield", "완성량": "yield", "유통기한": "shelf", "소비기한": "shelf", "셀프라이프": "shelf", "셸프라이프": "shelf", "보관": "보관", "온도": "온도", "시간": "시간", "순서": "순서", "프랩": "", "프렙": "", "소스": "", "매뉴얼": "매뉴얼", "해동": "thawing" };
const K2_KN_CODE = /(?:^|[^\d\/.~-])(시즌\s?-?\s?\d{1,2}|\d{1,2}\s?-\s?\d{1,2})(?![\d-]|\s?(?:개|명|시|일|월|주|분|번|팩|봉|박스|kg|g|ml|l|ea|pk|%))/gi;

const k2KnCode_ = (c) => String(c).replace(/\s/g, "").replace(/^시즌-?/, "시즌-");
// 제목 → { head: 갈래 말, code: 번호, names: [이름마다 고른 글] }. "프렙 2-14 Star Sauce (별소스)" → 번호 2-14, 이름 starsauce · 별소스
function k2KnTitle_(t) {
  const s = String(t || ""), c = /(?:^|\s)(시즌\s?-?\s?\d{1,2}|\d{1,2}-\d{1,2})(?=\s|$)/.exec(s), head = /^(?:프렙|프랩|라인 레시피|매장 레시피|품목|쿠리 매뉴얼 지식|[^\s]{2,8})/.exec(s), cut = c ? s.slice(c.index + c[0].length) : s.replace(/^(?:프렙|프랩|라인 레시피|매장 레시피|품목)(?:\s+\d{1,2}\/\d{1,2})?/, "");
  return { head: head ? head[0] : "", code: c ? k2KnCode_(c[1]) : "", names: cut.split(/[\/()\[\]·:]|\s-\s/).map(k2N_).filter((x, i, a) => x.length >= 2 && a.indexOf(x) === i) };
}
// 찾는 표: 조각마다 고른 제목·찾는 말, 낱말 → 조각 번호. 한 번 만들어 그 질문 동안 다시 씀
function k2KnIdx_(E) {
  const ch = Array.isArray(E.chunks) ? E.chunks : [], had = E.memo && E.memo.know; if (had && had.ch === ch) return had;
  const rows = [], word = new Map();
  ch.forEach((c) => { if (!c || typeof c !== "object" || !(c.x || c.t)) return; const T = k2KnTitle_(c.t), i = rows.length, k0 = String(c.k || ""), ks = (/[^0-9a-z가-힣|]/.test(k0) ? k0.split("|").map(k2N_) : k0.split("|")).filter(Boolean); ks.concat(T.names).forEach((w) => { const a = word.get(w); if (!a) word.set(w, [i]); else if (a[a.length - 1] !== i) a.push(i); }); rows.push({ c: c, T: T, t: k2N_(c.t), k: "|" + ks.join("|") + "|" }); });
  const I = { ch: ch, rows: rows, word: word, words: Array.from(word.keys()), jamo: new Map(), df: new Map() }; if (E.memo) E.memo.know = I; return I;
}
// 낱말이 제목 · 찾는 말에 든 조각 수 → 드문 낱말일수록 무겁게(0~1)
function k2KnW_(I, w) { let n = I.df.get(w); if (n === undefined) { n = 0; I.rows.forEach((r) => { if (r.t.indexOf(w) >= 0 || r.k.indexOf(w) >= 0) n++; }); I.df.set(w, n); } const N = I.rows.length; return { n: n, w: Math.log(1 + N / (1 + n)) / Math.log(1 + N) }; }
// 어디에도 없는 낱말 → 자모가 가장 가까운 찾는 말(세 글자부터, 길수록 조금 더 봐줌)
function k2KnJamo_(I, x) { let y = I.jamo.get(x); if (y === undefined) I.jamo.set(x, (y = k2Jamo_(x))); return y; }
const k2KnShare_ = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (b.indexOf(a[i]) >= 0) n++; return n * 3 >= a.length; }; // 글자가 삼분의 일도 안 겹치면 자모를 안 재 봄(빠르게)
function k2KnFix_(I, w) {
  if (w.length < 3 || /\d/.test(w)) return []; const j = k2Jamo_(w), lim = j.length >= 14 ? 3 : j.length >= 9 ? 2 : 1; let best = lim + 1, out = [];
  I.words.forEach((x) => { if (Math.abs(x.length - w.length) > 1 || x.length < 3 || !k2KnShare_(w, x)) return; const y = k2KnJamo_(I, x); if (Math.abs(y.length - j.length) > lim) return; const d = k2Ed_(j, y); if (d < best) { best = d; out = [x]; } else if (d === best && d <= lim) out.push(x); });
  return best <= lim ? out.slice(0, 3) : [];
}
// 이름 찾기 결과 → 찾을 이름들(한글 · 영어 · 짧은 이름 · 번호)
function k2KnNames_(E, q, names) {
  let hits = names && names.hits ? names.hits : Array.isArray(names) ? names : null; if (!hits) { try { hits = typeof k2Find_ === "function" ? k2Find_(E, q, { max: 4 }).hits : []; } catch (e) { hits = []; } }
  const out = [], top = Object.create(null); hits.forEach((h) => { if (h && h.kind) { const k = h.kind + "|" + h.s; top[k] = Math.max(top[k] || 0, Number(h.score) || 0); } });
  hits.forEach((h) => {
    if (!h || !h.kind || h.kind === "vendor" || h.kind === "meat" || (Number(h.score) || 0) < Math.max(40, top[h.kind + "|" + h.s] - 12)) return; const o = h.obj && typeof h.obj === "object" ? h.obj : {}, id = String(h.id || "").replace(/^[a-z]+:/, "");
    const ns = [id, h.name, o.name, o.ko, o.short].concat(o.names || []).map((x) => k2N_(String(x || "").replace(/\((?:[^)]*Prep|[^)]*Line|매장)[^)]*\)/g, " "))).filter((x, i, a) => x.length >= 2 && a.indexOf(x) === i);
    if (ns.length) out.push({ kind: h.kind, ns: ns, code: /-/.test(String(o.code || "")) ? String(o.code) : "", s: Math.min(1, (Number(h.score) || 60) / 100), show: String(h.name || id), at: h.s == null ? -1 : h.s });
  });
  // 이름이 여럿 나온 질문("모카소스에 새우 몇 그램")은 자리마다 돌아가며 뽑아 한 이름이 다 차지하지 않게
  const by = Object.create(null); out.forEach((n) => { (by[n.at] = by[n.at] || []).push(n); }); const g = Object.keys(by).map((k) => by[k]), r = []; for (let i = 0; i < 12 && r.length < 16; i++) g.forEach((a) => { if (a[i]) r.push(a[i]); }); return r;
}
// 앱에도 있는 레시피인가(자료가 옛 판일 수 있어 앱 레시피가 먼저)
function k2KnApp_(E) { return k2Once_(E, "knowApp", () => { const s = new Set(); try { if (typeof k2Recs_ === "function") k2Recs_(E).forEach((r) => [r.name, r.ko, r.short].forEach((x) => { const n = k2N_(x); if (n.length >= 3) s.add(n); })); } catch (e) {} return s; }); }

// 지식 찾기 → [{ t, x, score, why, dup }] (좋은 것부터). 못 찾으면 빈 목록이고 .near 에 가까운 제목(5개까지)
//  opt = { max 몇 개까지(6) · chars 본문 글자 합(6,000) · names 이름 찾기 결과(있으면 다시 안 찾음) }
function k2Know_(E, q, opt) {
  const o = opt || {}, max = o.max || 6, room = o.chars || 6000, I = k2KnIdx_(E), Q = String(q || "").slice(0, 400), none = (near) => { const a = []; a.near = near || []; return a; };
  if (!I.rows.length || !k2N_(Q)) return none();
  let N = k2KnNames_(E, Q, o.names); const codes = []; let m; K2_KN_CODE.lastIndex = 0; while ((m = K2_KN_CODE.exec(Q))) codes.push(k2KnCode_(m[1]));
  const toks = [], asks = [], seen = Object.create(null);
  k2Toks_(Q).forEach((w) => { const b = w.b; if (!b || seen[b] || /^\d+[a-z가-힣]{0,3}$/.test(b)) return; seen[b] = 1; if (b in K2_KN_ASK) { asks.push(b); return; } if (K2_KN_STOP[b] || K2_KN_STOP[w.n]) return; toks.push(b); });
  // 낱말: 그대로 → 없으면 오타 고침
  const T = []; toks.forEach((b) => { const d = k2KnW_(I, b); if (d.n) T.push({ w: b, f: 1, g: d.w }); else k2KnFix_(I, b).forEach((x) => T.push({ w: x, f: 0.8, g: k2KnW_(I, x).w, from: b })); });
  if (!N.length && T.some((t) => t.from)) N = k2KnNames_(E, T.filter((t) => t.from).map((t) => t.w).join(" / ")); // 오타를 고친 말로 이름을 한 번 더 찾음
  const A = asks.map((b) => [b, K2_KN_ASK[b]].filter(Boolean)), got = [];
  I.rows.forEach((r, i) => {
    let s = 0; const why = []; let named = 0, at = -1;
    codes.forEach((c) => { if (r.T.code === c) { s += 10; named = 1; why.push("번호 " + c); } });
    N.forEach((n) => { let v = 0; n.ns.forEach((x) => { if (r.T.names.indexOf(x) >= 0) v = Math.max(v, 10); else if (x.length >= 3 && r.t.indexOf(x) >= 0) v = Math.max(v, 7); else if (x.length >= 3 && r.k.indexOf("|" + x + "|") >= 0) v = Math.max(v, 3); }); if (v) { v *= n.s; if (v > named) { s += v - named; named = v; at = n.at; } if (why.length < 3) why.push("이름 " + n.show); } });
    let hit = 0, w = 0; T.forEach((t) => { const one = t.w.length < 2, inT = one ? r.T.names.some((x) => x.slice(-1) === t.w || x[0] === t.w) : r.t.indexOf(t.w) >= 0, inK = !one && r.k.indexOf(t.w) >= 0; if (!inT && !inK) return; hit++; w += (inT ? 4 : r.k.indexOf("|" + t.w + "|") >= 0 ? 2.5 : 1.6) * t.f * (one ? 0.5 : 1) * (0.25 + 0.75 * t.g); if (why.length < 4) why.push(t.from ? t.from + " → " + t.w : t.w); });
    if (hit > 1) w *= 1 + 0.25 * (hit - 1); s += named >= 6 ? Math.min(3, w) : w; if (!s) return; // 이름이 맞은 조각끼리는 낱말 수로 크게 벌어지지 않게
    if (named >= 6 && /^(?:프렙|라인 레시피|매장 레시피)$/.test(r.T.head)) s += 1.5;                // 같은 이름이면 구역 · 팬만 적힌 줄보다 레시피가 먼저
    A.forEach((a) => { if (a.some((w) => r.t.indexOf(w) >= 0 || r.k.indexOf(w) >= 0)) s += 0.3; });
    got.push({ i: i, s: s, why: why, hit: hit, named: named, at: at });
  });
  // 제목 · 찾는 말로 모자라면 본문에서(낱말이 모두 든 조각이 먼저)
  const top = got.reduce((a, g) => Math.max(a, g.s), 0), raw = k2Toks_(Q).filter((w) => w.b.length >= 2 && !K2_KN_STOP[w.b] && !K2_KN_STOP[w.n] && !(w.b in K2_KN_ASK && K2_KN_ASK[w.b] !== w.b) && !/^\d+[a-z가-힣]{0,3}$/.test(w.b)).map((w) => k2Josa_(w.t).toLowerCase()).filter((x, i, a) => a.indexOf(x) === i).slice(0, 6);
  if (raw.length && top < 5) { const at = new Map(got.map((g) => [g.i, g])), cnt = raw.map(() => 0), hits = [];
    I.rows.forEach((r, i) => { const x = String(r.c.x || "").toLowerCase(), on = raw.map((w) => x.indexOf(w) >= 0); on.forEach((v, j) => { if (v) cnt[j]++; }); if (on.some(Boolean)) hits.push([i, on]); });
    hits.forEach(([i, on]) => { let v = 0, n = 0; on.forEach((y, j) => { if (y) { n++; v += 1.5 * (0.2 + (0.8 * Math.log(1 + I.rows.length / (1 + cnt[j]))) / Math.log(1 + I.rows.length)); } }); if (n < raw.length && n < 2 && raw.length > 1) v *= 0.5; const g = at.get(i); if (g) g.s += v; else got.push({ i: i, s: v + (n === raw.length && n > 1 ? 1 : 0), why: ["본문 " + raw.filter((w, j) => on[j]).join(" · ")], hit: 0, named: 0 }); }); }
  got.sort((a, b) => b.s - a.s || a.i - b.i);
  const best = got.length ? got[0].s : 0; if (best < 1) return none(k2KnNear_(I, toks, got));
  // 이름이 뚜렷이 맞은 것이 있으면 그 이름이 재료로만 든 조각은 뒤로, 1등의 절반이 안 되면 버림
  const spots = Object.create(null); got.forEach((g) => { if (g.named >= 6) spots[g.at] = 0; }); const many = Object.keys(spots).length > 1, cap = Math.max(2, Math.floor(max / 2));
  const app = k2KnApp_(E), out = [], floor = best * (best >= 7 ? 0.55 : 0.5); let n = 0; const ver = Object.create(null);
  for (const g of got) {
    if (out.length >= max) break; if (g.s < floor && g.named < 6.5) continue; if (many && g.named >= 6) { if (spots[g.at] >= cap) continue; spots[g.at]++; } const r = I.rows[g.i], x = String(r.c.x || r.c.t); if (n + x.length > room) { if (!out.length) { out.push({ t: String(r.c.t || ""), x: x.slice(0, room) + "…", score: Math.round(g.s * 10) / 10, why: g.why.join(", ") }); n = room; } continue; }
    const key = r.T.names[0] || r.t, isR = /프렙|프랩|레시피/.test(r.T.head), dup = isR && r.T.names.some((y) => app.has(y)), again = isR && ver[key]; ver[key] = 1;
    out.push({ t: String(r.c.t || "") + (dup ? " — 앱 레시피에도 있음(양이 다르면 앱이 먼저)" : again ? " — 같은 이름의 다른 판" : ""), x: x, score: Math.round(g.s * 10) / 10, why: g.why.join(", ") }); n += x.length;
  }
  out.near = []; return out;
}
// 못 찾았을 때 가까운 제목
function k2KnNear_(I, toks, got) {
  const out = [], push = (i) => { const t = String(I.rows[i].c.t || ""); if (t && out.indexOf(t) < 0 && out.length < 5) out.push(t); }; got.filter((g) => g.hit || g.named).slice(0, 5).forEach((g) => push(g.i));
  toks.filter((w) => w.length >= 2).slice(0, 4).forEach((w) => { const j = k2Jamo_(w), c = []; I.words.forEach((x) => { if (x.length < 2 || x.length > w.length + 3 || !k2KnShare_(w, x)) return; const y = k2KnJamo_(I, x), d = k2Sub_(j, y), v = d && typeof d === "object" ? d.d : d; if (v <= Math.max(1, Math.floor(j.length * 0.3))) c.push([v, x]); }); c.sort((a, b) => a[0] - b[0]).slice(0, 3).forEach((y) => push(I.word.get(y[1])[0])); });
  return out;
}

// 규칙 글(E.core)에서 관련 문단만. words = 글이나 낱말 목록. 없으면 "" · opt.chars 까지(1,800)
//  문단: 빈 줄이나 "[제목]" · "■ 제목" · "# 제목" 줄에서 나눔. 제목에 든 낱말이 더 무겁고, 긴 문단은 맞는 줄과 제목만 남긴다
function k2CoreSec_(E, words, opt) {
  const core = String((E && E.core) || "").replace(/\r/g, ""); if (!core.trim()) return ""; const room = (opt && opt.chars) || 1800, txt = Array.isArray(words) ? words.join(" ") : String(words || "");
  const W = k2Toks_(txt).map((w) => w.b).filter((w, i, a) => w.length >= 2 && a.indexOf(w) === i && !K2_KN_STOP[w] && !/^\d+[a-z가-힣]{0,3}$/.test(w)).slice(0, 12); if (!W.length) return "";
  const isH = (l) => /^\s*(?:\[[^\]]{1,60}\]|■|◆|●|#{1,4}\s|\d{1,2}\.\s?[^.]{1,30}$|\*\*[^*]{1,50}\*\*\s*:?$)/.test(l), sec = [];
  core.split("\n").forEach((l) => { if (!l.trim()) { if (sec.length) sec[sec.length - 1].end = 1; return; } const last = sec[sec.length - 1]; if (!last || isH(l) || (last.end && !(last.L.length === 1 && isH(last.L[0])))) sec.push({ L: [l] }); else { last.L.push(l); last.end = 0; } });
  const n = sec.length, S = sec.map((s) => ({ s: s, h: k2N_(isH(s.L[0]) ? s.L[0].replace(/^(\s*\[[^\]]*\]).*$/, "$1") : ""), b: k2N_(s.L.join(" ")) })), df = W.map((w) => S.filter((x) => x.b.indexOf(w) >= 0).length);
  const R = S.map((x, i) => { let v = 0; W.forEach((w, j) => { if (!df[j]) return; const g = 0.3 + (0.7 * Math.log(1 + n / df[j])) / Math.log(1 + n); if (x.h.indexOf(w) >= 0) v += 3 * g; else if (x.b.indexOf(w) >= 0) v += 1.2 * g; }); return { i: i, v: v }; }).filter((x) => x.v > 0).sort((a, b) => b.v - a.v || a.i - b.i);
  if (!R.length) return ""; const keep = []; let left = room;
  R.forEach((r) => { if (r.v < R[0].v * 0.5 || left < 40 || keep.length >= 6) return; const L = sec[r.i].L; let t = L.join("\n"); if (t.length > Math.min(left, 900)) { const h = isH(L[0]) ? [L[0]] : [], on = L.slice(h.length).filter((l) => W.some((w) => k2N_(l).indexOf(w) >= 0)); t = h.concat(on.length ? on : L.slice(h.length)).join("\n"); if (t.length > left) { const c = t.slice(0, left); t = c.lastIndexOf("\n") > 40 ? c.slice(0, c.lastIndexOf("\n")) : c + "…"; } } keep.push([r.i, t]); left -= t.length + 1; });
  return keep.sort((a, b) => a[0] - b[0]).map((x) => x[1]).join("\n");
}
