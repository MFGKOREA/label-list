// 한글표시사항 앱 100점 채점 (실제로 돌려서 잰 것만). node tools/ui-score/score.js [--v]
// A 한글 타이포 15 · B 한글 문구 15 · C 화면 줄바꿈 10 · D 접근성(axe) 20 · E 터치 크기 10
// F 글자 크기 5 · G 넘침 5 · H 기능 시험·오류 10 · I 포커스·동작 줄이기 5 · J 성능 5
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const REPO = path.resolve(__dirname, '../..'), V = process.argv.includes('--v');
// 처음 한 번: 접근성 검사 도구(axe-core)를 이 폴더에 받음 · 앱은 http://localhost:8765 로 띄움
if (!fs.existsSync(__dirname + '/node_modules/axe-core/axe.min.js')) execSync('npm i --no-save --no-package-lock axe-core@4.10.2', { cwd: __dirname, stdio: 'ignore' });
try { execSync('curl -s -o /dev/null http://localhost:8765/index.html'); } catch (e) { require('child_process').spawn('python3', ['-m', 'http.server', '8765'], { cwd: REPO, detached: true, stdio: 'ignore' }).unref(); execSync('sleep 1'); }
const AXE = fs.readFileSync(__dirname + '/node_modules/axe-core/axe.min.js', 'utf8');
const sh = (c) => { try { return execSync(c, { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 600000 }); } catch (e) { return (e.stdout || '') + (e.stderr || ''); } };
const out = {}; const detail = {};
(async () => {
  // A·B: hangul 검사기 (index.html)
  const tA = sh('node .claude/skills/hangul/scripts/check.mjs index.html');
  const mA = tA.match(/(\d+) BLOCK · (\d+) WARN · (\d+) FYI/) || [0, 0, 0, 0];
  out.A = Math.max(0, 15 - 2 * mA[1] - 0.3 * mA[2]); detail.A = `BLOCK ${mA[1]} · WARN ${mA[2]} · FYI ${mA[3]}`;
  const tB = sh('node .claude/skills/hangul/scripts/copy-check.mjs --context=app index.html');
  const mB = tB.match(/(\d+) BLOCK · (\d+) WARN · (\d+) FYI/) || [0, 0, 0, 0];
  out.B = Math.max(0, 15 - 2 * mB[1] - 0.3 * mB[2] - 0.1 * mB[3]); detail.B = `BLOCK ${mB[1]} · WARN ${mB[2]} · FYI ${mB[3]}`;
  if (V) { console.log(tA.split('\n').filter((l) => /BLOCK|WARN/.test(l)).slice(0, 40).join('\n')); console.log(tB.split('\n').filter((l) => /BLOCK|WARN|FYI/.test(l)).slice(0, 40).join('\n')); }

  // 화면 상태별 점검
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_|favicon/.test(m.text())) errs.push('console: ' + m.text().slice(0, 120)); });
  const pics = [fs.readFileSync(path.join(__dirname, 'fixtures/label.jpg'))]; let k = 0;
  await p.route('**/drive.google.com/thumbnail**', (r) => r.fulfill({ contentType: 'image/jpeg', body: pics[k++ % pics.length] }));
  await p.route('**/script.google.com/**', async (r) => {
    if (r.request().method() === 'GET') return r.continue();
    let q = {}; try { q = JSON.parse(r.request().postData() || '{}'); } catch {}
    const j = (o) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(o) });
    if (q.action === 'ocr') return j({ text: '수란\n소비기한 2026.12.20 까지', suggest: [], t: {}, photo: q.keep ? 'F1' : undefined });
    if (q.action === 'photo_link' || q.action === 'photo') return j({ photo: 'F1' });
    return r.fulfill({ status: 500, body: 'no' }); // 저장·삭제는 실제로 안 보냄
  });
  await p.addInitScript(() => { localStorage.setItem('label-list-store', 'cheongju'); localStorage.setItem('label-list-push-asked', '1'); localStorage.setItem('label-list-photo-ready', '1'); localStorage.setItem('label-list-alert-skip-cheongju', new Date().toISOString().slice(0, 10)); });
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(6000);
  const axeIds = new Map(); const tgt = { ok: 0, all: 0, bad: new Set() }, fnt = { ok: 0, all: 0, bad: new Set() }; let overflow = []; const snaps = [];
  async function audit(name) {
    await p.evaluate(AXE);
    const r = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] })).violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, ex: v.nodes.slice(0, 2).map((x) => x.target.join(' ')) })));
    r.forEach((v) => { if (!axeIds.has(v.id)) axeIds.set(v.id, { ...v, where: name }); });
    const m = await p.evaluate(() => {
      const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && r.bottom > 0 && r.top < innerHeight && !e.closest('[hidden]') && (!e.closest('.dock') || true); };
      const lab = (e) => (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : '') + ' "' + (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 14) + '"';
      const T = [];
      document.querySelectorAll('button, a[href], input:not([type=hidden]):not([type=file]), select, textarea, [role=button], [role=tab]').forEach((e) => {
        if (!vis(e)) return; const r = e.getBoundingClientRect(); const s = getComputedStyle(e);
        if (s.display === 'inline' && e.tagName === 'A') return; // 문장 속 글자 링크는 제외
        T.push({ ok: r.height >= 44 - 0.5 && r.width >= 44 - 0.5, l: lab(e) + ` ${Math.round(r.width)}x${Math.round(r.height)}` });
      });
      const F = [];
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const n = w.currentNode; if (!n.textContent.trim()) continue; const e = n.parentElement; if (!e || !vis(e)) continue; const fs = parseFloat(getComputedStyle(e).fontSize); F.push({ ok: fs >= 12, l: lab(e) + ' ' + fs + 'px' }); }
      const O = [];
      if (document.documentElement.scrollWidth > innerWidth + 1) O.push('가로 스크롤 ' + document.documentElement.scrollWidth);
      document.querySelectorAll('body *').forEach((e) => { if (!vis(e)) return; const s = getComputedStyle(e); if (e.scrollWidth > e.clientWidth + 2 && s.overflowX === 'visible' && s.textOverflow !== 'ellipsis' && e.children.length === 0 && e.textContent.trim()) O.push(lab(e)); });
      return { T, F, O };
    });
    m.T.forEach((t) => { tgt.all++; if (t.ok) tgt.ok++; else tgt.bad.add(name + ': ' + t.l); });
    m.F.forEach((t) => { fnt.all++; if (t.ok) fnt.ok++; else fnt.bad.add(name + ': ' + t.l); });
    overflow = overflow.concat(m.O.map((o) => name + ': ' + o));
    const html = (await p.content()).replace(/<script[\s\S]*?<\/script>/g, '');
    const f = path.join(__dirname, 'out-snap-' + name + '.html'); fs.writeFileSync(f, html); snaps.push(f);
  }
  await audit('home');
  await p.evaluate(() => scrollTo(0, 900)); await p.waitForTimeout(900); await audit('list');
  await p.evaluate(() => { const li = [...document.querySelectorAll('#list li[data-row]')].find((e) => e.getBoundingClientRect().top > 200); li && li.querySelector('.name').click(); }); await p.waitForTimeout(600); await audit('sheet');
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  await p.evaluate(() => { scrollTo(0, 0); document.getElementById('addOpen').click(); }); await p.waitForTimeout(600);
  await p.setInputFiles('#ocrFile', path.join(__dirname, 'fixtures/label.jpg')); await p.waitForTimeout(3000);
  await p.evaluate(() => document.getElementById('form').scrollIntoView()); await p.waitForTimeout(300); await audit('form');
  await p.evaluate(() => document.getElementById('formClose').click()); await p.waitForTimeout(300);
  await p.evaluate(() => { document.getElementById('tabTrace').click(); scrollTo(0, 0); }); await p.waitForTimeout(2500); await audit('trace');
  await p.evaluate(() => document.getElementById('trNew').click()); await p.waitForTimeout(700); await audit('trace-new');
  await p.evaluate(() => scrollTo(0, 600)); await p.waitForTimeout(500); await audit('trace-new2');
  // 더 엄하게: 팝업·매장 선택·되돌리기·알림 안내·홈 화면 안내
  await p.evaluate(() => { document.getElementById('tabLabel').click(); scrollTo(0, 0); }); await p.waitForTimeout(500);
  await p.evaluate(() => { const b = document.querySelector('.todo .go.drop'); b && b.click(); }); await p.waitForTimeout(800); await audit('toast');
  await p.evaluate(() => { document.getElementById('storeBtn').click(); }); await p.waitForTimeout(600); await audit('picker');
  await p.keyboard.press('Escape'); await p.evaluate(() => { const c = [...document.querySelectorAll('#picker button')].find(x => /닫기/.test(x.textContent)); c && c.click(); }); await p.waitForTimeout(400);
  await p.evaluate(() => { const a = document.getElementById('alert'); if (a) { a.hidden = false; } }); await p.waitForTimeout(300); await audit('alert');
  await p.evaluate(() => { document.getElementById('alertClose').click(); document.getElementById('tipB').click(); }); await p.waitForTimeout(600); await audit('tip-popup');
  await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelectorAll('.overlay').forEach(o => o.hidden = true)); await p.waitForTimeout(300);
  await p.evaluate(() => { document.getElementById('howtoOpen').click(); }); await p.waitForTimeout(500); await audit('howto');
  await p.evaluate(() => document.querySelectorAll('.overlay').forEach(o => o.hidden = true));
  await p.setViewportSize({ width: 360, height: 740 }); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(500); await audit('home360');
  await p.evaluate(() => scrollTo(0, 800)); await p.waitForTimeout(800); await audit('list360');
  await p.setViewportSize({ width: 390, height: 844 });

  // I: 포커스 링 · 동작 줄이기
  await p.evaluate(() => { document.getElementById('tabLabel').click(); scrollTo(0, 0); }); await p.waitForTimeout(500);
  let focusOk = 0, focusAll = 0; const focusBad = [];
  for (let i = 0; i < 12; i++) {
    await p.keyboard.press('Tab');
    const f = await p.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const s = getComputedStyle(e); const ring = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || /rgb/.test(s.boxShadow); return { ring, l: (e.id || e.className || e.tagName) + ' ' + (e.textContent || '').trim().slice(0, 10) }; });
    if (!f) continue; focusAll++; if (f.ring) focusOk++; else focusBad.push(f.l);
  }
  const ctx2 = await b.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' }); const p2 = await ctx2.newPage();
  await p2.route('**/script.google.com/**', (r) => r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 500 }));
  await p2.addInitScript(() => { localStorage.setItem('label-list-store', 'cheongju'); localStorage.setItem('label-list-push-asked', '1'); localStorage.setItem('label-list-alert-skip-cheongju', new Date().toISOString().slice(0, 10)); });
  await p2.goto('http://localhost:8765/index.html'); await p2.waitForTimeout(300);
  const anim = await p2.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && !(a.effect && a.effect.getTiming && a.effect.getTiming().iterations === Infinity && /spin|ping|breathe/i.test(a.animationName || ''))).map((a) => a.animationName || a.constructor.name));
  await b.close();
  out.I = (focusAll ? 3 * focusOk / focusAll : 0) + (anim.length === 0 ? 2 : 0);
  detail.I = `포커스 링 ${focusOk}/${focusAll}${focusBad.length ? ' (없음: ' + focusBad.slice(0, 4).join(', ') + ')' : ''} · 동작 줄이기 때 움직임 ${anim.length}개${anim.length ? ' ' + anim.slice(0, 4).join(',') : ''}`;

  // C: 화면 줄바꿈 (hangul render-check, 상태별 스냅샷 · 360·390)
  const tC = sh('node .claude/skills/hangul/scripts/render-check.mjs ' + snaps.join(' ') + ' 360 390');
  const broken = [...tC.matchAll(/@(\d+)px: (\d+) broken/g)].reduce((s, m) => s + +m[2], 0);
  out.C = Math.max(0, 10 - broken); detail.C = `끊긴 한글 낱말 ${broken}개`; if (V && broken) console.log(tC.split('\n').filter((l) => /\//.test(l) && !/@/.test(l)).slice(0, 20).join('\n'));

  // D: 접근성
  const imp = { critical: 3, serious: 2, moderate: 0.75, minor: 0.25 };
  const ax = [...axeIds.values()]; out.D = Math.max(0, 20 - ax.reduce((s, v) => s + (imp[v.impact] || 1), 0));
  detail.D = ax.length ? ax.map((v) => `${v.id}(${v.impact},${v.where}:${v.ex[0]})`).join(' | ') : '위반 0';
  out.E = 10 * tgt.ok / Math.max(1, tgt.all); detail.E = `${tgt.ok}/${tgt.all}` + (V ? '\n   ' + [...tgt.bad].slice(0, 40).join('\n   ') : ` (작은 것 예: ${[...tgt.bad].slice(0, 6).join(' / ')})`);
  out.F = 5 * fnt.ok / Math.max(1, fnt.all); detail.F = `${fnt.ok}/${fnt.all}` + (fnt.bad.size ? ` (작은 것: ${[...fnt.bad].slice(0, V ? 30 : 5).join(' / ')})` : '');
  out.G = Math.max(0, 5 - overflow.length); detail.G = overflow.length ? overflow.slice(0, 8).join(' / ') : '넘침 0';

  // H: 기능 시험 + 오류
  const tests = [['flows-photo.js', /(\d+)\/(\d+) 통과/], ['flows-ui.js', null], ['flows-top.js', null]];
  let pass = 0, all = 0; const failed = [];
  for (const [f, re] of tests) {
    const o = execSync(`node ${f} 2>&1 || true`, { cwd: __dirname, encoding: 'utf8', timeout: 600000 });
    if (re) { const m = o.match(re); if (m) { pass += +m[1]; all += +m[2]; } else { all += 1; failed.push(f); } o.split('\n').filter((l) => /^FAIL/.test(l)).forEach((l) => failed.push(l.slice(0, 80))); }
    else { all++; if (/"errs":\s*\[\]/.test(o) && !/Error|"back": false|"closed": false/.test(o)) pass++; else failed.push(f); }
  }
  out.H = 8 * pass / Math.max(1, all) + (errs.length ? 0 : 2); detail.H = `시험 ${pass}/${all}${failed.length ? ' 실패: ' + failed.join(' | ') : ''} · 화면 오류 ${errs.length}${errs.length ? ' ' + errs.slice(0, 3).join(' | ') : ''}`;

  // J: 성능
  const htmlKB = fs.statSync(REPO + '/index.html').size / 1024;
  const big = fs.readdirSync(REPO + '/icons').map((f) => fs.statSync(REPO + '/icons/' + f).size).filter((s) => s > 500 * 1024).length;
  out.J = (htmlKB < 300 ? 3 : htmlKB < 400 ? 2 : 1) + (big ? 0 : 2); detail.J = `index.html ${htmlKB.toFixed(0)}KB · 500KB 넘는 그림 ${big}`;

  const W = { A: 15, B: 15, C: 10, D: 20, E: 10, F: 5, G: 5, H: 10, I: 5, J: 5 };
  const N = { A: '한글 타이포', B: '한글 문구', C: '화면 줄바꿈', D: '접근성', E: '터치 크기', F: '글자 크기', G: '넘침', H: '기능 시험', I: '포커스·동작 줄이기', J: '성능' };
  let total = 0;
  for (const k of Object.keys(W)) { total += out[k]; console.log(`${k} ${N[k]} ${out[k].toFixed(1)}/${W[k]} — ${detail[k]}`); }
  console.log('합계', total.toFixed(1));
})();
