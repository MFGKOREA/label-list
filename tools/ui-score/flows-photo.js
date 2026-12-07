// 사진 한 번만 올리기 시험 (가짜 서버). node tools/ui-score/flows-photo.js
const { chromium } = require('playwright'); const path = require('path');
const OCR_TEXT = '수란\n소비기한 2026.12.20 까지';
async function run(name, cfg, body) {
  const b = await chromium.launch(); const p = await b.newPage();
  const log = [], errs = []; const t0 = Date.now();
  p.on('pageerror', e => errs.push(e.message));
  let linkN = 0;
  await p.route('**/script.google.com/**', async r => {
    if (/trace=/.test(r.request().url())) return r.fulfill({ contentType: 'application/json', body: '{"trace":[]}' });
    let q = {}; try { q = JSON.parse(r.request().postData() || '{}'); } catch {}
    const a = q.action || 'GET'; const at = Date.now() - t0;
    log.push({ a, at, keep: q.keep, id: q.id, file: q.file, size: (r.request().postData() || '').length });
    const wait = (ms) => new Promise(z => setTimeout(z, ms));
    const json = (o) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(o) });
    if (a === 'ocr') { await wait(cfg.ocrMs ?? 600); if (cfg.ocrFail) return json({ error: 'x' }); const o = { text: cfg.text ?? OCR_TEXT, ocrError: '', suggest: [], t: { ocr: 500 } }; if (q.keep && !cfg.noKeep) o.photo = 'F_' + q.id + '_' + at; return json(o); }
    if (a === 'photo_link') { await wait(cfg.linkMs ?? 600); log.push({ a: 'link-end', at: Date.now() - t0 }); linkN++; if (cfg.linkFail && (cfg.linkFail === 'all' || linkN === 1)) return json({ error: 'link fail' }); return json({ photo: q.file }); }
    if (a === 'photo') { await wait(cfg.saveMs ?? 600); log.push({ a: 'photo-end', at: Date.now() - t0 }); if (cfg.saveFail) return json({ error: 'save fail' }); return json({ photo: 'FILE_' + q.id }); }
    if (a === 'trace_lookup') return json({ ok: false, note: '미확정' });
    return json([]);
  });
  await p.addInitScript(() => { localStorage.setItem('label-list-store', 'yeouido'); localStorage.setItem('label-list-push-asked', '1'); localStorage.setItem('label-list-photo-ready', '1'); localStorage.setItem('label-list-alert-skip-yeouido', new Date().toISOString().slice(0, 10)); });
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1500);
  let ok, info;
  try { [ok, info] = await body(p, log, t0); } catch (e) { ok = false; info = 'EXC ' + e.message.split('\n')[0]; }
  if (errs.length) { ok = false; info += ' | pageerror: ' + errs.join('; '); }
  console.log((ok ? 'PASS ' : 'FAIL ') + name + ' — ' + info);
  await b.close(); return ok;
}
const openForm = (p) => p.evaluate(() => document.getElementById('addOpen').click());
const shoot = (p) => p.setInputFiles('#ocrFile', path.join(__dirname, 'fixtures/label.jpg'));
const val = (p, s) => p.$eval(s, e => e.value);
const cnt = (log, a) => log.filter(l => l.a === a).length;
(async () => {
  const res = [];
  res.push(await run('입력칸: 사진은 한 번만 (읽기 요청에만 사진, 연결은 작게)', { ocrMs: 600, linkMs: 3000 }, async (p, log) => {
    await openForm(p); const t = Date.now(); await shoot(p);
    await p.waitForFunction(() => document.getElementById('fExpiry').value, null, { timeout: 5000 });
    const ms = Date.now() - t; await p.waitForTimeout(3500);
    const ocr = log.find(l => l.a === 'ocr'), link = log.find(l => l.a === 'photo_link');
    const thumb = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /photos/.test(k))) || '{}')).length);
    return [ms < 2000 && ocr.keep && link && link.size < 300 && cnt(log, 'photo') === 0 && link.at > ocr.at, `날짜 ${ms}ms (연결 3초 안 기다림), 업로드 photo ${cnt(log, 'photo')}번, 연결 크기 ${link && link.size}B, 읽기 크기 ${ocr.size}B`];
  }));
  res.push(await run('연결 한 번 실패 → 다시 해서 저장됨', { linkFail: 1, linkMs: 200 }, async (p, log) => {
    await openForm(p); await shoot(p); await p.waitForTimeout(4000);
    const note = await p.$eval('#ocrE', e => e.textContent);
    return [cnt(log, 'photo_link') === 2 && !/저장하지 못했어요/.test(note), `연결 ${cnt(log, 'photo_link')}번, 문구: ${note.slice(0, 25)}`];
  }));
  res.push(await run('연결 계속 실패 → 실패 문구', { linkFail: 'all', linkMs: 200 }, async (p, log) => {
    await openForm(p); await shoot(p); await p.waitForTimeout(4500);
    const note = await p.$eval('#ocrE', e => e.textContent);
    return [/저장하지 못했어요/.test(note) && (await val(p, '#fExpiry')) === '2026-12-20', `문구: ${note.slice(0, 25)}`];
  }));
  res.push(await run('연결 전에 입력 닫음 → 연결 끝난 뒤 사진 지움', { ocrMs: 300, linkMs: 2500 }, async (p, log) => {
    await openForm(p); await shoot(p);
    await p.waitForFunction(() => document.getElementById('fExpiry').value, null, { timeout: 5000 });
    await p.evaluate(() => document.getElementById('cancel').click()); await p.waitForTimeout(3500);
    const un = log.filter(l => l.a === 'unphoto'), end = log.find(l => l.a === 'link-end');
    return [un.length === 1 && end && un[0].at >= end.at, `unphoto ${un.length}번 (연결 끝 ${end && end.at} → 지움 ${un[0] && un[0].at})`];
  }));
  res.push(await run('연결 전에 [추가] → 사진 유지', { ocrMs: 300, linkMs: 2500 }, async (p, log) => {
    await openForm(p); await shoot(p);
    await p.waitForFunction(() => document.getElementById('fExpiry').value, null, { timeout: 5000 });
    await p.fill('#fName', '수란 테스트'); await p.evaluate(() => document.getElementById('submit').click()); await p.waitForTimeout(3200);
    return [cnt(log, 'unphoto') === 0 && cnt(log, 'save') === 1, `save ${cnt(log, 'save')}, unphoto ${cnt(log, 'unphoto')}`];
  }));
  res.push(await run('다시 찍기 → 읽기 2번·연결 2번·지우기 없음', { ocrMs: 300, linkMs: 800 }, async (p, log) => {
    await openForm(p); await shoot(p);
    await p.waitForFunction(() => document.getElementById('fExpiry').value, null, { timeout: 5000 });
    await shoot(p); await p.waitForTimeout(3000);
    return [cnt(log, 'ocr') === 2 && cnt(log, 'photo_link') === 2 && cnt(log, 'unphoto') === 0, `ocr ${cnt(log, 'ocr')}, link ${cnt(log, 'photo_link')}, unphoto ${cnt(log, 'unphoto')}`];
  }));
  res.push(await run('예전 서버(사진 안 남김) → 예전처럼 따로 올림', { noKeep: true, ocrMs: 300, saveMs: 300 }, async (p, log) => {
    await openForm(p); await shoot(p); await p.waitForTimeout(2500);
    return [cnt(log, 'photo') === 1 && cnt(log, 'photo_link') === 0 && (await val(p, '#fExpiry')) === '2026-12-20', `photo ${cnt(log, 'photo')}, link ${cnt(log, 'photo_link')}`];
  }));
  res.push(await run('읽기·저장 둘 다 실패(오프라인)', { ocrFail: true, saveFail: true, ocrMs: 100, saveMs: 100 }, async (p) => {
    await openForm(p); await shoot(p); await p.waitForTimeout(1800);
    const t = await p.$eval('#ocrT', e => e.textContent), note = await p.$eval('#ocrE', e => e.textContent);
    return [!/저장했어요/.test(t + note), `제목 ${t} / ${note.slice(0, 25)}`];
  }));
  res.push(await run('이력제: 연결을 안 기다리고 번호 먼저', { text: '이력번호 002147460101', ocrMs: 600, linkMs: 4000 }, async (p, log) => {
    await p.click('#tabTrace'); await p.waitForTimeout(400); await p.click('#trNew'); await p.waitForTimeout(400);
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#trInvShot')]);
    const t = Date.now(); await fc.setFiles(path.join(__dirname, 'fixtures/label.jpg'));
    await p.waitForFunction(() => /번호 \d개/.test(document.body.innerText), null, { timeout: 8000 });
    const ms = Date.now() - t; const ended = !!log.find(l => l.a === 'link-end');
    return [!ended && cnt(log, 'photo') === 0 && log.find(l => l.a === 'ocr').keep, `번호까지 ${ms}ms, 그때 연결 끝남=${ended}`];
  }));
  res.push(await run('이력제: 찍고 바로 나가면 연결 뒤 사진 지움', { text: '이력번호 002147460101', ocrMs: 300, linkMs: 2500 }, async (p, log) => {
    await p.click('#tabTrace'); await p.waitForTimeout(400); await p.click('#trNew'); await p.waitForTimeout(400);
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#trInvShot')]);
    await fc.setFiles(path.join(__dirname, 'fixtures/label.jpg'));
    await p.waitForFunction(() => /번호 \d개/.test(document.body.innerText), null, { timeout: 8000 });
    await p.evaluate(() => { const b = [...document.querySelectorAll('button,a')].find(x => /이력제 기록/.test(x.textContent)); b && b.click(); });
    await p.waitForTimeout(600);
    await p.evaluate(() => { const b = [...document.querySelectorAll('.overlay:not([hidden]) button, [role=dialog]:not([hidden]) button')].find(x => /나가|버리|삭제|확인/.test(x.textContent)); b && b.click(); });
    await p.waitForTimeout(3000);
    const un = log.filter(l => l.a === 'unphoto'), end = log.find(l => l.a === 'link-end');
    return [un.length === 0 || (end && un.every(u => u.at >= end.at)), `unphoto ${un.length}번, 연결 끝 ${end && end.at}, 지움 ${un.map(u => u.at)}`];
  }));
  console.log(res.filter(Boolean).length + '/' + res.length + ' 통과');
})();
