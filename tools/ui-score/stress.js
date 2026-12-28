// 최악 자료(긴 이름·이모지·태그·300줄)·빈 매장·느린 폰·오프라인 시험. 가짜 자료만 씀. node tools/ui-score/stress.js (앱은 localhost:8765)
const { chromium, devices } = require('playwright');
const iso = (d) => { const t = new Date(Date.now() + d * 864e5 + 9 * 36e5); return t.toISOString().slice(0, 10); };
const mk = (i, name, memo, exp, extra) => ({ id: 'st' + i, name, memo, mode: 'date', expiry: exp, mfg: '', num: 0, unit: '', updatedAt: Date.now(), ...extra });
const ITEMS = [
  mk(1, '주식회사가나다라마바사아자차카타파하글로벌솔루션즈프리미엄슈레드치즈', '냉장 · 개봉식자재 · 개봉 후 3일 이내 사용 · 뚜껑 꼭 닫아 보관할 것', iso(-400)),
  mk(2, 'SuperLongEnglishProductNameWithoutAnySpacesAtAll_2026_EDITION_XXL', '실온', iso(-1)),
  mk(3, '가', '', iso(0)),
  mk(4, '😀🍕 이모지 피자 소스 (특대) [행사]', '냉동', iso(1)),
  mk(5, 'مرحبا بالعالم 你好世界 こんにちは', '냉장', iso(2)),
  mk(6, '<b>태그</b> & "따옴표" \'작은\' <script>alert(1)</script>', '<i>메모</i>', iso(3)),
  mk(7, '오에이치마이디자인Pro맥스울트라에디션2026', '냉장', iso(9999)),
  mk(8, '기간형 품목', '냉동', '', { mode: 'period', mfg: iso(-30), num: 999, unit: 'm' }),
  mk(9, '포장일만', '실온', '', { mode: 'pack', mfg: iso(-3) }),
  ...Array.from({ length: 300 }, (_, i) => mk(100 + i, '품목 ' + (i + 1) + ' 번째 테스트용 이름', i % 3 ? '냉장' : '냉동 · 개봉식자재', iso(i - 20))),
];
(async () => {
  const b = await chromium.launch(); const res = [];
  const open = async (opts = {}) => {
    const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: opts.w || 390, height: 844 } }); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { errs.push('dialog ' + d.message()); d.dismiss(); });
    await p.route('**/script.google.com/**', async r => {
      const u = r.request().url();
      if (r.request().method() !== 'GET') return r.fulfill({ status: 500 });
      if (/photos=/.test(u)) return r.fulfill({ contentType: 'application/json', body: '{}' });
      if (/store=all/.test(u) || /stats=|catalog=|trace=/.test(u)) return r.fulfill({ contentType: 'application/json', body: /trace=/.test(u) ? '{"trace":[]}' : '{}' });
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ items: opts.items || ITEMS, ver: 'v1', online: 1 }) });
    });
    await p.addInitScript(() => { localStorage.setItem('label-list-store', 'cheongju'); localStorage.setItem('label-list-push-asked', '1'); localStorage.setItem('label-list-alert-skip-cheongju', new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10)); });
    return { ctx, p, errs };
  };
  const overflow = (p) => p.evaluate(() => { const O = []; const lab = (e) => (e.id || e.className || e.tagName) + ":" + (e.textContent || "").trim().slice(0, 12) + "<" + (e.parentElement.id || e.parentElement.className); if (document.documentElement.scrollWidth > innerWidth + 1) O.push('가로 스크롤 ' + document.documentElement.scrollWidth + '>' + innerWidth); document.querySelectorAll('body *').forEach(e => { const r = e.getBoundingClientRect(); if (r.width > 0 && r.right > innerWidth + 1 && getComputedStyle(e).position !== 'fixed' && !e.closest('[hidden]')) O.push(lab(e) + ' →' + Math.round(r.right)); }); return [...new Set(O)].slice(0, 8); });
  // 1. 최악 자료 390 / 320
  for (const w of [390, 320]) {
    const { ctx, p, errs } = await open({ w }); const t = Date.now();
    await p.goto('http://localhost:8765/index.html'); await p.waitForFunction(() => document.querySelectorAll('#list li[data-row]').length > 50, null, { timeout: 15000 }).catch(() => {});
    const ms = Date.now() - t; await p.waitForTimeout(1800);
    const o1 = await overflow(p); const rows = await p.$$eval('#list li[data-row]', l => l.length);
    const xss = await p.evaluate(() => !!document.querySelector('#list b script, #list .name script, #needBox script') || !!window.__x);
    const todo = await p.$$eval('.todo li', l => l.length);
    await p.screenshot({ path: __dirname + `/out-stress-${w}.png` });
    await p.evaluate(() => scrollTo(0, 1200)); await p.waitForTimeout(700); const o2 = await overflow(p);
    await p.evaluate(() => { const li = document.querySelector('#list li[data-row]'); li.querySelector('.name').click(); }); await p.waitForTimeout(500);
    const o3 = await overflow(p); const sheetH = await p.evaluate(() => { const s = document.querySelector('.sheet'); return [Math.round(s.getBoundingClientRect().height), innerHeight]; });
    await p.screenshot({ path: __dirname + `/out-stress-sheet-${w}.png` });
    res.push([`최악 자료 ${w}px`, !errs.length && !o1.length && !o2.length && !o3.length && !xss && rows === 308 && sheetH[0] < sheetH[1], `줄 ${rows}, 할 일 ${todo}, 그리는 데 ${ms}ms, 넘침 ${JSON.stringify([o1, o2, o3])}, 창 높이 ${sheetH}, 오류 ${errs.slice(0, 2)}`]);
    await ctx.close();
  }
  // 2. 빈 매장
  { const { ctx, p, errs } = await open({ items: [] }); await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(2500);
    const txt = await p.evaluate(() => [document.getElementById('empty').textContent, document.getElementById('needBox').innerText.replace(/\n/g, ' ')]);
    res.push(['빈 매장', !errs.length && /없어요/.test(txt[0]), txt.join(' | ').slice(0, 120)]); await ctx.close(); }
  // 3. 스크롤 성능 (300줄, CPU 4배 느리게)
  { const { ctx, p, errs } = await open(); const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const t = Date.now(); await p.goto('http://localhost:8765/index.html'); await p.waitForFunction(() => document.querySelectorAll('#list li[data-row]').length > 50, null, { timeout: 20000 }).catch(() => {}); const load = Date.now() - t;
    await p.waitForTimeout(1500);
    const fr = await p.evaluate(() => new Promise(done => { const ts = []; let n = 0; const f = (t) => { ts.push(t); scrollBy(0, 60); if (++n < 90) requestAnimationFrame(f); else { const d = ts.slice(1).map((x, i) => x - ts[i]); d.sort((a, b) => a - b); done({ med: Math.round(d[d.length >> 1]), p95: Math.round(d[Math.floor(d.length * .95)]), max: Math.round(d[d.length - 1]) }); } }; requestAnimationFrame(f); }));
    const t2 = Date.now(); await p.fill('#q', '품목 15'); await p.waitForTimeout(50); const typed = await p.evaluate(() => new Promise(r => requestAnimationFrame(() => r(document.querySelectorAll('#list li[data-row]').length)))); const search = Date.now() - t2;
    res.push(['느린 폰(CPU 4배): 300줄', !errs.length && fr.p95 < 100 && load < 6000, `첫 목록 ${load}ms, 스크롤 한 장 중간 ${fr.med}ms · 95% ${fr.p95}ms · 최대 ${fr.max}ms, 검색 ${search}ms(${typed}줄)`]); await ctx.close(); }
  // 4. 오프라인: 한 번 연 뒤 인터넷 끊고 다시 열기
  { const { ctx, p, errs } = await open(); await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(4000);
    const sw = await p.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()));
    await ctx.setOffline(true); let ok = false, rows = 0, msg = '';
    try { await p.reload({ timeout: 8000 }); await p.waitForTimeout(2500); rows = await p.$$eval('#list li[data-row]', l => l.length); ok = rows > 0; msg = await p.evaluate(() => (document.getElementById('preview') || {}).textContent || ''); } catch (e) { msg = e.message.split('\n')[0]; }
    res.push(['오프라인에서 다시 열기', ok, `서비스워커 ${sw}, 저장된 목록 ${rows}줄 ${msg.slice(0, 60)} 오류 ${errs.slice(0, 2)}`]); await ctx.close(); }
  res.forEach(([n, ok, info]) => console.log((ok ? 'PASS ' : 'FAIL ') + n + ' — ' + info));
  await b.close();
})();
