// 자동 창의 알림창·확인창: 사람이 없으니 떠서 멈추지 않게 글만 적고 넘김. 확인창에 '예'를 누를지는 글을 보고 정함 (GWC.dlg 와 같은 표를 bg.js 가 넘겨 줌)
//  MIS: '들어가면 안 되는 말'(마감·오류·권한·로그인 …)이면 '아니요'. 처음 보는 말은 예전처럼 '예' + 기록 (계획표 cfg.dlgBlock 1 이면 '아니요')
//  GW: '이미 로그인돼 있어요 · 끊고 들어갈까요' 같은 말은 '예' (매장 PC가 이어서 써야 함)
//  글은 이 화면(top.__gwNotes)과 이 탭(sessionStorage.gwNotes · 화면이 새로 떠도 남음)에 둠
//  배경이 자동 창에만 켜 줌(sessionStorage.gwAuto). 한 번 켠 탭은 화면이 새로 떠도 맨 처음부터 돎(document_start) → 화면이 그려지다 뜨는 알림창도 잡음. 사람이 쓰는 창에서는 아무것도 안 함
(() => {
  let rule = window.__gwRule; try { if (!rule && sessionStorage.gwAuto === "1") rule = JSON.parse(sessionStorage.gwRule || "null"); } catch (e) {}
  if (!rule || window.__gwQuiet) return; window.__gwQuiet = true;
  const [OK, BAD, NOTE, GWOK] = rule.re.map((x) => new RegExp(x)), gw = location.host.startsWith("gw.");
  const note = (m) => { try { (window.top.__gwNotes = window.top.__gwNotes || []).push(m); } catch (e) {} try { const a = JSON.parse(sessionStorage.gwNotes || "[]"); a.push(m.slice(0, 200)); sessionStorage.gwNotes = JSON.stringify(a.slice(-12)); } catch (e) {} };
  window.alert = (m) => note(String(m));
  window.confirm = (m) => {
    const t = String(m), ok = OK.test(t), bad = !ok && BAD.test(t), yes = gw ? GWOK.test(t) || !bad : ok || (!bad && !(rule.block && !NOTE.test(t)));
    note((yes ? "확인: " : "확인(아니요): ") + t); return yes;
  };
  window.prompt = (m) => { note("입력창: " + String(m)); return null; };
})();
