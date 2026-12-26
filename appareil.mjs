// Ordinateur enregistré, sur un vrai Windows : deux fois l'application publiée, avec deux profils, à travers le service en ligne.
import { chromium } from 'playwright-core'; import { execFileSync, spawn } from 'node:child_process'; import { join } from 'node:path';
const exe = join(process.env.LOCALAPPDATA, 'Programs', 'Infiny Remote', 'Infiny Remote.exe'), wait = ms => new Promise(r => setTimeout(r, ms)), must = (ok, what) => { if (!ok) throw new Error(what); console.log(what, ': ok'); };
const open = async (port, args) => { const c = spawn(exe, [`--remote-debugging-port=${port}`, ...args], { detached: true, stdio: 'ignore' }); let b; for (let i = 0; i < 40 && !b; i++) { b = await chromium.connectOverCDP(`http://127.0.0.1:${port}`).catch(() => null); if (!b) await wait(1000); } const p = b.contexts()[0].pages()[0]; await p.waitForSelector('[data-vue=accueil]:not([hidden])', { state: 'attached' }); return { c, p }; };
const see = (x, v) => x.p.waitForSelector(`[data-vue=${v}]:not([hidden])`, { timeout: 40_000 }), devices = x => x.p.evaluate(() => window.remote.ask('appareils'));
const image = x => x.p.waitForFunction(() => document.querySelector('#video').videoWidth > 0, null, { timeout: 40_000 });
const kill = x => { try { execFileSync('taskkill', ['/PID', String(x.c.pid), '/T', '/F'], { stdio: 'ignore' }); } catch {} };
let host, guest, bad = 0;
try {
  host = await open(9341, []); guest = await open(9342, [`--user-data-dir=${join(process.env.RUNNER_TEMP, 'aidant')}`]);
  await host.p.click('#obtenir'); await host.p.waitForFunction(() => /\d{3} \d{3} \d{3}/.test(document.querySelector('#moncode').textContent), null, { timeout: 20_000 });
  await guest.p.fill('#code', (await host.p.textContent('#moncode')).replace(/ /g, '')); await guest.p.fill('#nom', 'Essai'); await guest.p.click('#aider .fort');
  await see(host, 'demande'); await host.p.click('#garder-ligne'); await host.p.screenshot({ path: 'enregistrer-1-demande.png' }); await host.p.click('#oui'); await see(host, 'barre'); await image(guest);
  for (let i = 0; i < 50 && !(await devices(host)).entrants.length; i++) await wait(200); must((await devices(host)).entrants.length === 1 && (await devices(guest)).sortants.length === 1, 'ordinateur enregistré des deux côtés');
  await guest.p.click('#e-fin'); await see(host, 'accueil'); await guest.p.waitForSelector('#mes .pret', { timeout: 20_000 }); await guest.p.screenshot({ path: 'enregistrer-2-liste.png' });
  await host.p.evaluate(() => { window.demandes = 0; new MutationObserver(() => { if (!document.querySelector('[data-vue=demande]').hidden) window.demandes++; }).observe(document.querySelector('[data-vue=demande]'), { attributes: true }); });
  let from = Date.now(); await guest.p.click('#mes-liste button'); await see(guest, 'ecran'); await see(host, 'barre'); await image(guest); console.log('entrée sans code ni accord : ok', Date.now() - from, 'ms'); must(await host.p.evaluate(() => window.demandes) === 0, 'aucune question posée');
  await wait(1500); await guest.p.screenshot({ path: 'enregistrer-3-entree.png' }); await guest.p.click('#e-fin'); await see(host, 'accueil');
  // S'ouvrir avec Windows, puis relancer exactement la commande que Windows a retenue.
  await host.p.click('#entrants-lien'); await host.p.waitForSelector('#g-entrants:not([hidden])'); await host.p.click('#g-demarrage-bouton'); await wait(1000); const run = execFileSync('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'], { encoding: 'utf8' }); console.log(run.trim()); must(/Infiny Remote/.test(run) && /--discret/.test(run), 'ouverture avec Windows retenue');
  kill(host); await guest.p.waitForFunction(() => !document.querySelector('#mes .pret'), null, { timeout: 30_000 }); must(true, 'absence vue par l’autre');
  host = await open(9341, ['--discret']); const shown = () => execFileSync('powershell', ['-NoProfile', '-Command', "@(Get-Process 'Infiny Remote' | Where-Object { $_.MainWindowHandle -ne 0 }).Count"], { encoding: 'utf8' }).trim(); must(await shown() === '1', 'démarrage discret, seule la fenêtre de l’aidant se voit');
  await guest.p.waitForSelector('#mes .pret', { timeout: 30_000 }); from = Date.now(); await guest.p.click('#mes-liste button'); await see(guest, 'ecran'); await image(guest); console.log('entrée après un démarrage discret : ok', Date.now() - from, 'ms'); await wait(1500); must(await shown() === '2', 'la barre rouge se montre'); await guest.p.screenshot({ path: 'enregistrer-4-discret.png' }); await guest.p.click('#e-fin'); await wait(2500); must(await shown() === '1', 'la fenêtre se cache de nouveau');
  await host.p.evaluate(async () => { const { entrants } = await window.remote.ask('appareils'); await window.remote.ask('appareil-oter', entrants[0].salon); }); must((await devices(host)).entrants.length === 0, 'retrait');
} catch (e) { bad = 1; console.log('ÉCHEC', e.stack); for (const [n, x] of [['aide', host], ['aidant', guest]]) try { console.log(n, 'message :', await x.p.textContent('#avis')); await x.p.screenshot({ path: `echec-${n}.png` }); } catch {} } finally { if (host) kill(host); if (guest) kill(guest); }
process.exit(bad);
