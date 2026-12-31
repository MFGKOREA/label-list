// MIS 첫 화면(자동 탭): 왼쪽 메뉴에서 주문정보관리 → 주문등록을 열고, 매장이 잡히면 자동 대기(mis-agent.js)를 켬. 자료 읽는 창이면 첫 화면에서 바로 mis-sales.js 에 맡김
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ask = () => chrome.runtime.sendMessage({ q: "managed" }).catch(() => null);
  const until = async (fn, ms) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(80)) if (fn()) return true; return !!fn(); };
  let info = await ask();
  if (!info || !info.managed) return;
  // 1.7.1: 배경이 "이 화면에서 시작 스크립트가 안 돌았다"고 보면 다시 넣음 → 두 번 돌지 않게 표시
  if (window.__gwStart) return; window.__gwStart = Date.now();
  // 로그인 화면은 login.js가. 1.7.1: 보이는 비밀번호 칸만 로그인 화면으로 봄 (숨은 비밀번호 변경 칸이 있으면 조용히 끝나 멈추던 것)
  if ([...document.querySelectorAll('input[type="password"]')].some((el) => el.offsetParent !== null && !el.disabled)) { window.__gwStart = 0; return; }
  const frames = () => { const out = []; const walk = (w) => { try { void w.document; out.push(w); } catch (e) { return; } for (let i = 0; i < w.frames.length; i++) walk(w.frames[i]); }; walk(window); return out; };
  const q = (sel) => { for (const w of frames()) { try { const el = w.document.querySelector(sel); if (el) return el; } catch (e) {} } return null; };
  const ready = () => !!q("#custBtn input.btn_basic");
  // 메뉴 글자(정확히 같은 글자)를 찾음. 같은 이름이 여럿이면(주문등록 폴더 > 주문등록 화면) 맨 뒤 = 가장 안쪽
  const byText = (txt) => {
    for (const sel of [".tree-title", "a, span, li, div, td"]) {
      const els = [];
      for (const w of frames()) { try { els.push(...[...w.document.querySelectorAll(sel)].filter((e) => e.children.length === 0 && e.textContent.trim() === txt)); } catch (e) {} }
      if (els.length) return els[els.length - 1];
    }
    return null;
  };
  const clickText = (txt) => { const el = byText(txt); if (!el) return false; el.scrollIntoView && el.scrollIntoView({ block: "center" }); el.click(); el.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })); return true; };
  await until(() => q(".tree-title") || ready(), 15e3); // 메뉴가 그려질 때까지
  info = (await ask()) || info; // 그새 할 일이 바뀌었을 수 있음 (자료 읽기 → 발주가 먼저)
  if (!info.managed) { window.__gwStart = 0; return; }
  // 매출 가져오기 창이면 주문등록 대신 매출 스크립트(mis-sales.js)에 맡김 — 메뉴 이동·조회·읽기는 그쪽이 함
  if (info.job === "sales") { await sleep(200); chrome.runtime.sendMessage({ q: "startSales" }); return; }
  for (let t = 0; t < 4 && !ready(); t++) {
    if (t === 0 || t === 2) clickText("주문정보관리");
    await until(() => { const e = byText("주문등록"); return ready() || (e && e.offsetParent !== null); }, 400); await sleep(60); // 폴더가 펴질 때까지 (예전엔 늘 0.4초)
    clickText("주문등록");
    await until(ready, 5e3);
  }
  if (!ready()) { chrome.runtime.sendMessage({ q: "log", msg: "주문등록 화면을 못 열었어요 (메뉴를 못 찾음)" }); return; }
  await sleep(300);
  // 확장 안에서 만든 script 태그는 확장 보안 규칙에 막힘 → 배경이 페이지 쪽(MAIN)에서 넣어 줌 (북마크를 누른 것과 같음)
  chrome.runtime.sendMessage({ q: "started" });
})();
