const { chromium, devices } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: devices['Pixel 7'].userAgent });
  const p = await ctx.newPage();
  const errs = [], log = []; p.on('pageerror', e => errs.push(e.message));
  const fs = require('fs'); const pics = [fs.readFileSync(path.join(__dirname, 'fixtures/label.jpg'))]; let k = 0;
  await p.route('**/drive.google.com/thumbnail**', r => r.fulfill({ contentType: 'image/jpeg', body: pics[k++ % pics.length] }));
  await p.route('**/script.google.com/**', async r => {
    if (r.request().method() === 'GET') return r.continue();
    let q = {}; try { q = JSON.parse(r.request().postData() || '{}'); } catch {}
    log.push(q.action + (q.item ? ':' + q.item.name + '=' + q.item.memo : ''));
    return r.fulfill({ status: 500, body: 'no' });
  });
  await p.addInitScript(() => { localStorage.setItem('label-list-store', 'cheongju'); localStorage.setItem('label-list-push-asked', '1'); localStorage.setItem('label-list-alert-skip-cheongju', new Date().toISOString().slice(0,10)); });
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(6000);
  await p.screenshot({ path: path.join(__dirname, 'out-t1-home.png') });
  const tip = await p.evaluate(() => ({ hidden: document.getElementById('tipBar').hidden, t: document.getElementById('tipT').textContent, b: document.getElementById('tipB').textContent }));
  // 전달사항 펼치기
  await p.click('#noticeView'); await p.waitForTimeout(300);
  const opened = await p.evaluate(() => !document.getElementById('notice').classList.contains('shut') && document.activeElement.id);
  await p.screenshot({ path: path.join(__dirname, 'out-t2-notice-open.png') });
  // 매장 이름 → 매장 고르기
  await p.click('#storeBtn'); await p.waitForTimeout(500);
  const picker = await p.evaluate(() => !document.getElementById('picker').hidden);
  // 이력제 탭
  await p.keyboard.press('Escape'); await p.evaluate(() => { const c = [...document.querySelectorAll('#picker button')].find(x => /닫기/.test(x.textContent)); c && c.click(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById('tabTrace').click()); await p.waitForTimeout(1500); await p.screenshot({ path: path.join(__dirname, 'out-t3-trace.png') });
  console.log(JSON.stringify({ tip, opened, picker, log, errs }));
  await b.close();
})();
