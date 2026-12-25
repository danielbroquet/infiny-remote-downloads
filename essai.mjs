import { chromium } from 'playwright-core';
const wait = ms => new Promise(r => setTimeout(r, ms)); let b;
for (let i = 0; i < 40 && !b; i++) { b = await chromium.connectOverCDP('http://127.0.0.1:9333').catch(() => null); if (!b) await wait(1000); }
const p = b.contexts()[0].pages()[0]; await p.waitForSelector('[data-vue=accueil]:not([hidden])'); await p.screenshot({ path: 'accueil.png' });
if (process.env.CODE) {
  await p.fill('#code', process.env.CODE); await p.fill('#nom', 'Essai'); await p.click('#aider .fort');
  try { await p.waitForFunction(() => document.querySelector('#video').videoWidth > 0, null, { timeout: 75_000 }); } catch (e) { console.log('message :', await p.textContent('#avis')); await p.screenshot({ path: 'echec.png' }); throw e; }
  await wait(1500); await p.screenshot({ path: 'image.png' }); console.log('image reçue', await p.evaluate(() => { const v = document.querySelector('#video'); return `${v.videoWidth} × ${v.videoHeight}`; }));
  const r = await p.locator('#video').boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await p.keyboard.type('été'); await wait(800); await p.click('#e-fin');
} else { await p.click('#obtenir'); await p.waitForFunction(() => /\d{3} \d{3} \d{3}/.test(document.querySelector('#moncode').textContent), null, { timeout: 20_000 }); console.log('code obtenu'); await p.click('#annuler'); }
await p.waitForSelector('[data-vue=accueil]:not([hidden])'); console.log('ok'); process.exit(0);
