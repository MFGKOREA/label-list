// 자동 탭 로그인 흐름: GW 로그인 → GW 경영정보 → MIS (MIS에 바로 로그인하면 주문등록이 안 보여서 꼭 GW를 거침)
//  - MIS 로그인 화면이 뜨면(로그인 풀림) → GW로 보냄
//  - GW 로그인 화면이면 배경(bg.js)에 아이디·비밀번호를 물음. 횟수(30분에 2번, 하나는 발주 몫)·비밀번호 틀림은 배경이 가림 → 여기에는 저장된 것이 없음 (2.0.0)
//  - 로그인해 본 뒤 화면에 새로 나온 글·알림창을 배경에 알려 까닭을 가림 (비밀번호 틀림 · 바꾸라는 안내 · 다른 곳에서 로그인 · 점검)
//  - GW에 로그인된 화면이면 왼쪽 메뉴 "경영정보"를 눌러 MIS를 엶 (새 탭으로 열리면 배경이 그 탭을 자동 탭으로 넘겨받음)
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const visible = (el) => el && el.offsetParent !== null && !el.disabled;
  const ask = (m) => chrome.runtime.sendMessage(m).catch(() => null), say = (msg) => ask({ q: "log", msg });
  const pws = () => [...document.querySelectorAll('input[type="password"]')].filter(visible);
  const lines = () => String((document.body && document.body.innerText) || "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 80); // 화면에 보이는 글 (칸에 넣은 값은 안 들어감)
  const notes = () => { try { return JSON.parse(sessionStorage.gwNotes || "[]"); } catch (e) { return []; } }; // 이 탭에서 뜬 알림창 글 (bg.js hush 가 남김)
  const frames = () => { const out = []; const walk = (w) => { try { void w.document; out.push(w); } catch (e) { return; } for (let i = 0; i < w.frames.length; i++) walk(w.frames[i]); }; walk(window); return out; };
  // 메뉴가 접혀 있으면(아이콘만) 글자가 숨어 있음 → 숨은 것도 찾되 보이는 걸 먼저. title·툴팁 글자, MIS 주소 링크도 봄
  const find = () => {
    const hits = [];
    for (const w of frames()) {
      try {
        const d = w.document;
        d.querySelectorAll("a, span, li, div, button, p, em, strong, i").forEach((e) => {
          const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
          if (own === "경영정보" || (e.getAttribute("title") || "").trim() === "경영정보" || (e.getAttribute("aria-label") || "").trim() === "경영정보") hits.push(e);
        });
        d.querySelectorAll('a[href*="mis.madforgarlic"]').forEach((e) => hits.push(e));
      } catch (e) {}
    }
    return hits.sort((a, b) => visible(b) - visible(a))[0] || null;
  };
  const onGw = location.host.startsWith("gw."), top = window === window.top;
  let box = pws();
  for (let t = 0; t < 20 && !box.length && !(onGw && top && find()); t++) { await sleep(50); box = pws(); } // 로그인 칸이 1초 안에 그려지길 (메뉴가 먼저 보이면 로그인된 화면)
  const me = await ask({ q: "managed" });
  if (!me || !me.managed) return;
  window.__gwLogin = "on"; // 1.7.1: 배경(bg.js)이 이 화면에서 스크립트가 돌았는지·어디까지 갔는지 살펴봄 (on → login / find → clicked / nomenu)
  if (!onGw) { if (box.length) { say("MIS 로그인 화면 → GW로 다시 들어감"); ask({ q: "toGw" }); } return; }
  if (!box.length) { if (top) openMis(); return; }
  const text = lines(), many = box.length >= 2 && /새 ?(비밀번호|패스워드|암호)|(비밀번호|패스워드|암호) ?(변경|재입력|확인)|new password/i.test(text.join("\n") + [...document.querySelectorAll("input")].map((i) => i.placeholder || "").join("\n")); // 비밀번호를 바꾸는 화면이면 넣지 않음
  const cfg = await ask({ q: "cred", lines: text, notes: notes(), many }); if (!cfg || !cfg.pw) return;
  const pw = box[0], setV = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
  const ids = [...document.querySelectorAll("input")].filter((i) => visible(i) && /^(text|email|)$/i.test(i.getAttribute("type") || "") && (i.compareDocumentPosition(pw) & Node.DOCUMENT_POSITION_FOLLOWING));
  const idIn = ids.pop();
  if (idIn && cfg.id) setV(idIn, cfg.id);
  setV(pw, cfg.pw);
  await sleep(150);
  const btn = [...document.querySelectorAll('button, input[type="submit"], input[type="button"], input[type="image"], a')].find((b) => visible(b) && /log\s*in|로그인/i.test(b.textContent || b.value || b.alt || ""));
  if (btn) btn.click();
  else if (pw.form) (pw.form.requestSubmit ? pw.form.requestSubmit() : pw.form.submit());
  else ["keydown", "keypress", "keyup"].forEach((type) => pw.dispatchEvent(new KeyboardEvent(type, { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true })));
  window.__gwLogin = "login";
  say("GW 로그인 시도");
  for (let t = 0, last = text.join("\n") + notes().length; t < 40; t++) { // 화면이 안 넘어가고 그 자리에 까닭이 나오는 GW 도 있음 → 12초 동안 새 글을 봄
    await sleep(300); const l = lines(), n = notes(), k = l.join("\n") + n.length; if (k === last) continue; last = k;
    const r = await ask({ q: "loginSays", lines: l, notes: n }); if (r && r.code) return;
  }

  async function openMis() {
    let el = null;
    window.__gwLogin = "find";
    for (let t = 0; t < 150 && !el; t++) { el = find(); if (!el) await sleep(100); }
    if (!el) { window.__gwLogin = "nomenu"; const l = lines(); if (l.join("").length < 600) { const r = await ask({ q: "loginSays", lines: l, notes: notes(), nomenu: 1 }); if (r && r.code) return; } say("GW에서 '경영정보' 메뉴를 못 찾음"); return; } // 글이 몇 줄뿐인 화면(점검 안내 등)이면 까닭부터
    const target = el.closest("a, button, li, [onclick]") || el;
    target.click();
    window.__gwLogin = "clicked";
    say(`GW → 경영정보(MIS) 열기 (${visible(el) ? "보이는 메뉴" : "접힌 메뉴"} · ${target.tagName.toLowerCase()})`);
  }
})();
