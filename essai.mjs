import { chromium } from 'playwright-core'; import { existsSync, readFileSync } from 'node:fs'; import { homedir } from 'node:os'; import { join } from 'node:path';
const wait = ms => new Promise(r => setTimeout(r, ms)); let b;
for (let i = 0; i < 40 && !b; i++) { b = await chromium.connectOverCDP('http://127.0.0.1:9333').catch(() => null); if (!b) await wait(1000); }
const p = b.contexts()[0].pages()[0]; await p.waitForSelector('[data-vue=accueil]:not([hidden])'); await p.screenshot({ path: 'accueil.png' });
const title = re => p.waitForFunction(re => !document.querySelector('#fichier').hidden && new RegExp(re).test(document.querySelector('#f-titre').textContent), re, { timeout: 40_000 });
const must = (ok, what) => { if (!ok) throw new Error(what); console.log(what, ': ok'); };
if (process.env.CODE) {
  await p.fill('#code', process.env.CODE); await p.fill('#nom', 'Essai'); await p.click('#aider .fort');
  try { await p.waitForFunction(() => document.querySelector('#video').videoWidth > 0, null, { timeout: 75_000 }); } catch (e) { console.log('message :', await p.textContent('#avis')); await p.screenshot({ path: 'echec.png' }); throw e; }
  await wait(1500); await p.screenshot({ path: 'image.png' }); console.log('image reçue', await p.evaluate(() => { const v = document.querySelector('#video'); return `${v.videoWidth} × ${v.videoHeight}`; }));
  const r = await p.locator('#video').boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await p.keyboard.type('été'); await wait(800);
  if (await p.locator('#e-fichier').isVisible().catch(() => false)) {
    // Presse-papiers de Windows : coller là-bas, puis copier là-bas (l'ordinateur d'essai répond « copié sur le Mac »).
    await p.evaluate(() => window.remote.ecrirePresse('collé depuis Windows')); await wait(500); await p.evaluate(() => document.querySelector('#clavier').focus()); await p.keyboard.press('Control+v'); await wait(1500);
    await p.keyboard.press('Control+c'); let text = ''; for (let i = 0; i < 25 && text !== 'copié sur le Mac'; i++) { await wait(200); text = await p.evaluate(() => window.remote.lirePresse()); } must(text === 'copié sur le Mac', 'copier là-bas, coller ici');
    // L'ordinateur d'essai envoie un fichier, puis en reçoit un.
    await title('vous envoie|sending you'); await p.screenshot({ path: 'fichier.png' }); await p.click('#f-oui'); await title('enregistré|is saved'); const file = join(homedir(), 'Downloads', 'Essai du Mac.txt');
    must(existsSync(file) && readFileSync(file).length === 300_000, 'fichier dans Téléchargements'); must(readFileSync(`${file}:Zone.Identifier`, 'utf8').includes('ZoneId=3'), 'fichier marqué comme venu d’Internet'); await p.click('#f-fermer');
    await p.evaluate(() => { const d = new DataTransfer(); d.items.add(new File([new Uint8Array(500_000).fill(7)], 'Essai de Windows.bin')); window.dispatchEvent(new DragEvent('drop', { dataTransfer: d, cancelable: true })); }); await title('est arrivé|has arrived'); must(true, 'fichier envoyé'); await p.screenshot({ path: 'fichier-arrive.png' });
  }
  await p.click('#e-fin');
} else { await p.click('#obtenir'); await p.waitForFunction(() => /\d{3} \d{3} \d{3}/.test(document.querySelector('#moncode').textContent), null, { timeout: 20_000 }); console.log('code obtenu'); await p.click('#annuler'); }
await p.waitForSelector('[data-vue=accueil]:not([hidden])'); console.log('ok'); process.exit(0);
