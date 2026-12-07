const { chromium, devices } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: devices['iPhone 13'].userAgent });
  const p = await ctx.newPage();
  const errs = [], log = []; p.on('pageerror', e => errs.push(e.message));
  const fs = require('fs'); const pics = [fs.readFileSync(path.join(__dirname, 'fixtures/label.jpg'))]; let k = 0;
  await p.route('**/drive.google.com/thumbnail**', r => r.fulfill({ contentType: 'image/jpeg', body: pics[k++ % pics.length] }));
  await p.route('**/script.google.com/**', async r => {
    if (r.request().method() === 'GET') return r.continue();
    let q = {}; try { q = JSON.parse(r.request().postData() || '{}'); } catch {}
    log.push(q.action + (q.id ? ':' + q.id : '') + (q.item ? ':' + q.item.id : ''));
    const json = (o) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(o) });
    if (q.action === 'ocr') return json({ text: '소비기한 2027.03.12 까지', suggest: [], t: {} });
    if (q.action === 'photo') return json({ photo: 'X' });
    return r.fulfill({ status: 500, body: 'no' }); // 저장·삭제는 실제 서버로 안 보냄
  });
  await p.addInitScript(() => { localStorage.setItem('label-list-store', 'cheongju'); localStorage.setItem('label-list-push-asked', '1'); localStorage.setItem('label-list-alert-skip-cheongju', new Date().toISOString().slice(0,10)); });
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(6000);
  await p.evaluate(() => { const a = document.getElementById('alert'); if (a && !a.hidden) document.getElementById('alertClose').click(); });
  await p.waitForTimeout(400); await p.screenshot({ path: path.join(__dirname, 'out-n1-home.png') });
  // 오늘 할 일 이름 누르기 → 창
  await p.click('.todo li:nth-child(2) .nm'); await p.waitForTimeout(500); await p.screenshot({ path: path.join(__dirname, 'out-n2-sheet.png') });
  const shName = await p.textContent('#shName');
  await p.click('#rowSheet', { position: { x: 200, y: 100 } }); await p.waitForTimeout(400);
  const closed = await p.evaluate(() => document.getElementById('rowSheet').hidden);
  // 목록 줄 누르기 → 창
  await p.evaluate(() => scrollTo(0, 700)); await p.waitForTimeout(800);
  const rowName = await p.evaluate(() => { const li = [...document.querySelectorAll('#list li[data-row]')].find(e => e.getBoundingClientRect().top > 200); li.querySelector('.name').click(); return li.querySelector('.name').textContent; });
  await p.waitForTimeout(500); const sh2 = await p.textContent('#shName');
  // 교체 → 수정칸 + 카메라
  const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 3000 }).catch(() => null), p.click('#shSwap')]);
  const capt = fc ? await fc.element().getAttribute('capture') : 'none';
  if (fc) await fc.setFiles(path.join(__dirname, 'fixtures/label.jpg'));
  await p.waitForTimeout(3500);
  const form = await p.evaluate(() => ({ title: document.getElementById('formTitle').textContent, name: document.getElementById('fName').value, exp: document.getElementById('fExpiry').value, submit: document.getElementById('submit').textContent }));
  await p.evaluate(() => document.getElementById('ocrRes').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300); await p.screenshot({ path: path.join(__dirname, 'out-n3-swap.png') });
  await p.evaluate(() => document.getElementById('formClose').click()); await p.waitForTimeout(400);
  // 폐기 → 되돌리기
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(400);
  const before = await p.$$eval('.todo li', l => l.length);
  const dropName = await p.evaluate(() => document.querySelector('.todo li .nm b').textContent);
  await p.click('.todo li .go.drop'); await p.waitForTimeout(700);
  const toast = await p.evaluate(() => !document.getElementById('toast').hidden && document.getElementById('toastT').textContent);
  await p.screenshot({ path: path.join(__dirname, 'out-n4-toast.png') });
  const after = await p.$$eval('.todo li', l => l.length);
  await p.click('#toastB'); await p.waitForTimeout(800);
  const back = await p.evaluate((n) => [...document.querySelectorAll('.todo li .nm b')].some(e => e.textContent === n), dropName);
  console.log(JSON.stringify({ shName, closed, rowName, sh2, capt, form, before, after, toast, back, log, errs }, null, 1));
  await b.close();
})();
