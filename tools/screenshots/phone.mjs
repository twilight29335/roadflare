// Phone landscape check (844x390, touch): saves phone_menu.png and phone_race.png.
// usage (with `npm run dev` running): node tools/screenshots/phone.mjs <outDir>
import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11'] });
const page = await browser.newPage();
await page.setViewport({ width: 844, height: 390, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle0' });
await page.waitForFunction(() => window.__ROADFLARE__?.stateMachine.getState() === 'MAIN_MENU', { timeout: 60000 });
await sleep(5000);
await page.screenshot({ path: process.argv[2] + '/phone_menu.png' });
await page.evaluate(() => window.__ROADFLARE__.launchRace('greenvale-circuit'));
await sleep(9000);
await page.screenshot({ path: process.argv[2] + '/phone_race.png' });
await browser.close();
console.log('ok');
