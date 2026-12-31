// ---- 쿠리 두뇌 · 시트의 품목표 · 레시피 목록 (앱 화면과 같은 규칙) ----

// 이름 끝의 꾸밈말: "냉동_달빛등심270g_10개단위 발주" → "달빛등심270g", "모카소스(가온)" → "모카소스" (괄호 안에 숫자가 있으면 남김). 앱 카드 이름(shortNm)과 같은 규칙
const k2Short0_ = (n) => String(n).replace(/^냉동[_\s]*/, "").replace(/\((?![^)]*\d)[^)]*\)/g, "").replace(/_.*$/, "").trim() || String(n);
// 업체 짧은 이름: "구름음료(주)" → "구름"
const k2Vn_ = (v) => String(v || "").replace(/\((주|유)\)\s*/g, "").replace(/\s*인터내셔날|음료|판매|종합/g, "").trim() || String(v || "");
// 규격 글에서 한 박스에 든 수: "270g*10ea/box" → 10 · "1kg*10pk/box" → 10 · 모르면 0
function k2PerBox_(spec) { const m = /[*x×]\s*(\d+)\s*(?:ea|pk|pac|btl|봉|개|팩|병)?\s*\/\s*(?:box|ct|박스)/i.exec(String(spec || "")); return m ? Number(m[1]) : 0; }

// 발주 품목 모두: [{ key, name(시트 이름), dn(화면 이름), code, codes[], vendor, vn(업체 짧은 이름), unit, spec, per(박스당 수), price, foh, hid, plain }]
//  앱(app.js 의 품목 목록)과 같게: off · 코드 없는 메모 줄 · hide 목록은 뺌, "업체:이름" 숨김은 hid 로 남김, 같은 통합그룹은 한 품목, FOH(master.foh)는 발주 시트에 없는 코드만 더함
//  hid = 발주 화면에서 숨긴 품목 · plain = 재고·발주 칸만 있는 FOH 업체 품목(계산 없음)
function k2Items_(E) {
  return k2Once_(E, "items", () => {
    E.kv.need(["master.order", "master.foh", "hide", "itemCfg"]);
    const hide = new Set(Array.isArray(E.kv.get("hide")) ? E.kv.get("hide") : []), cfg = k2Obj_(E, "itemCfg"), rows = [];
    k2Rows_(E, "master.order").forEach((r) => {
      if (!r.name || r.off || !/^\d{6,}$/.test(String(r.code || "")) || hide.has(r.name)) return;
      rows.push({ r: r, hid: hide.has("업체:" + r.vendor), foh: false });
    });
    const codes = new Set(rows.map((x) => String(x.r.code))), bohV = new Set(rows.map((x) => x.r.vendor));
    k2Rows_(E, "master.foh").forEach((r) => { if (r.code && r.name && !codes.has(String(r.code))) rows.push({ r: r, hid: false, foh: !r.boh, sheet: 1 }); });
    const by = new Map();
    rows.forEach((x) => {
      const r = x.r, key = r.group || r.name, p = by.get(key), all = [String(r.code)].concat(Array.isArray(r.old) ? r.old.map(String) : []);
      if (p && !(/사용중단/.test(p.name) && !/사용중단/.test(r.name))) { p.codes = p.codes.concat(all.filter((c) => p.codes.indexOf(c) < 0)); p.names.push(r.name); return; }
      const c = cfg[key] || cfg[r.name] || {}, on = r.swap && r.swap.at ? E.today < r.swap.at : Number(r.mult) > 0 && (!r.from || E.today >= r.from);
      by.set(key, { key: key, name: r.name, dn: on && r.nameNow ? String(r.nameNow).replace(/_+\d+\s*(?:pk|개|ea)?\s*단위\s*발주.*$/i, "") : "", code: String(r.code), codes: all.concat(p ? p.codes.filter((c2) => all.indexOf(c2) < 0) : []), names: [r.name].concat(p ? p.names : []),
        vendor: r.vendor || "", vn: k2Vn_(r.vendor), unit: r.unit || "", spec: r.spec || "", per: k2PerBox_(r.spec), price: Number(r.price) || 0,
        foh: c.side === "foh" ? true : c.side === "boh" ? false : x.foh, hid: !!c.hide || (x.hid && !c.show), plain: !!x.sheet && !bohV.has(r.vendor) });
    });
    const list = Array.from(by.values()), cnt = new Map(); list.forEach((i) => { const s = k2Short0_(i.name); cnt.set(s, (cnt.get(s) || 0) + 1); });
    list.forEach((i) => { if (!i.dn) { const s = k2Short0_(i.name); i.dn = cnt.get(s) > 1 ? i.name : s; } });
    return list;
  });
}
// 품목코드 → 품목 (옛 코드 · 묶인 코드도)
function k2ByCode_(E) { return k2Once_(E, "byCode", () => { const m = new Map(); k2Items_(E).forEach((i) => m.set(i.code, i)); k2Items_(E).forEach((i) => i.codes.forEach((c) => { if (!m.has(c)) m.set(c, i); })); return m; }); }

// 지금 쓰는 레시피 모두: [{ id:"prep:Mocha Oil", kind:"prep"|"line", name, short, code, ko(보여 줄 한글 이름 · 없으면 ""), kos:[한글 이름들], ing:[{n,w,v}], yield, shelf, store(매장 레시피면 true), file }]
//  앱 레시피 화면(recList)과 같게: 종류마다 레시피가 든 가장 늦은 달 + 매장 레시피(customRecipes 중 months · until 이 없는 것, 같은 이름이면 매장 것)
function k2Recs_(E) {
  return k2Once_(E, "recs", () => {
    const ms = E.kv.list("month.").filter((k) => /^month\.\d{4}-\d\d$/.test(k)).reverse(), out = [];
    E.kv.need(["customRecipes", "prepMap", "map"].concat(ms.slice(0, 2)));
    const ko = new Map(), add = (id, n) => { const t = String(n || "").trim(); if (!/[가-힣]/.test(t)) return; if (!ko.has(id)) ko.set(id, []); if (ko.get(id).indexOf(t) < 0) ko.get(id).push(t); };
    const pm = k2Obj_(E, "prepMap"); Object.keys(pm).forEach((n) => { if (typeof pm[n] === "string") add("prep:" + pm[n], n); });
    const mp = k2Obj_(E, "map"), mi = mp.ing || {}, mm = mp.menu || {};
    ["prep", "line"].forEach((kind) => {
      const by = new Map(); let file = "";
      for (let i = 0; i < ms.length; i++) { if (i >= 2) E.kv.need([ms[i]]); const f = k2Obj_(E, ms[i])[kind]; if (f && Array.isArray(f.recipes) && f.recipes.length) { file = f.file || ms[i]; f.recipes.forEach((r) => { if (r && r.name) by.set(r.name, r); }); break; } }
      ((k2Obj_(E, "customRecipes")[kind]) || []).forEach((r) => { if (r && r.name && !r.months && !r.until) by.set(r.name, Object.assign({}, r, { store: true })); });
      by.forEach((r) => out.push({ id: kind + ":" + r.name, kind: kind, name: r.name, short: String(r.short || "").trim(), code: String(r.code || ""), ko: "", kos: [], ing: (Array.isArray(r.ing) ? r.ing : []).filter((x) => x && x.n).map((x) => ({ n: String(x.n), w: String(x.w == null ? "" : x.w), v: String(x.v == null ? "" : x.v) })), yield: String(r.yield == null ? "" : r.yield), shelf: r.shelf == null || r.shelf === "" ? null : Number(r.shelf), store: !!r.store, file: r.store ? "매장 레시피" : file }));
    });
    Object.keys(mi).forEach((n) => { const t = String(mi[n] || ""); if (t.indexOf("prep:") === 0) add(t, n); });
    out.forEach((r) => { if (r.short) { const k = ko.get(r.id) || []; if (/[가-힣]/.test(r.short)) ko.set(r.id, [r.short].concat(k.filter((x) => x !== r.short))); } });
    Object.keys(mm).forEach((n) => { if (typeof mm[n] === "string") add("line:" + mm[n], n); });
    out.forEach((r) => { r.kos = ko.get(r.id) || []; r.ko = r.kos[0] || (/[가-힣]/.test(r.name) ? r.name : ""); });
    if (typeof k2KoFill_ === "function") k2KoFill_(E, out);
    return out;
  });
}
// 레시피 제목: "보라 어니언 절임 (Balsamic Purple Onion · Prep 2-14)"
function k2RecName_(r) { const t = r.ko || r.short || r.name, b = t !== r.name ? [r.name] : []; if (r.code) b.push(r.code === "매장" ? "매장 레시피" : (r.kind === "prep" ? "Prep " : "Line ") + r.code); return t + (b.length ? " (" + b.join(" · ") + ")" : ""); }
