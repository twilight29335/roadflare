// Renders the two paper diagrams from HTML to PNG with the local Chrome.
// usage: node render_figs.mjs <htmlDir> <outDir>
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [htmlDir, outDir] = process.argv.slice(2);
const figs = [
  ['fig_01_game_flow', 1920, 1030],
  ['fig_02_unity_architecture', 1920, 820]
];
const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new'
});
const page = await browser.newPage();
for (const [name, w, h] of figs) {
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(path.join(htmlDir, `${name}.html`)).href, { waitUntil: 'load' });
  const overflow = await page.evaluate(() => document.documentElement.scrollHeight);
  if (overflow > h) console.log(`${name}: content is ${overflow}px tall, taller than ${h}px`);
  await page.screenshot({ path: path.join(outDir, `${name}.png`) });
  console.log('saved', name);
}
await browser.close();
