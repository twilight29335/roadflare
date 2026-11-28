// Headless Chrome runner for Roadflare browser checks (no npm deps; drives installed Chrome over the DevTools protocol).
// Usage (from repo root, dev server running):
//   BOOP_CHROME="C:/Program Files/Google/Chrome/Application/chrome.exe" node tools/browser-qa/run.mjs .claude/skills/game-qa/scripts/cdp.mjs http://localhost:5173/ 1366 768 <task> [args]
//   tasks: gpu | race <trackId> <secs> [uncapped] | late <trackId> <secs> | shot <trackId> <secs> <out.png>
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const [cdpPath, url, w, h, task, ...rest] = process.argv.slice(2);
const { chromium } = await import(pathToFileURL(cdpPath).href);
const uncapped = rest.includes('uncapped');
const args = ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-features=Vulkan'];
if (uncapped) args.push('--disable-gpu-vsync', '--disable-frame-rate-limit');
const browser = await chromium.launch({ args });
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
try {
  await page.goto(url);
  await page.evaluate(fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'page-helpers.js'), 'utf8'));
  await page.evaluate('window.__waitMenu()');
  let result;
  if (task === 'gpu') {
    result = await page.evaluate('window.__gpu()');
  } else if (task === 'race') {
    result = await page.evaluate(`window.__raceMeasure(${JSON.stringify(rest[0])}, ${Number(rest[1] || 20)})`);
    result.gpu = await page.evaluate('window.__gpu().renderer');
  } else if (task === 'late') {
    result = await page.evaluate(`window.__lateDiag(${JSON.stringify(rest[0])}, ${Number(rest[1] || 8)})`);
  } else if (task === 'shot') {
    await page.evaluate(`(async () => { const k = window.__ROADFLARE__; k.launchRace(${JSON.stringify(rest[0])}); const t0 = performance.now(); while (k.stateMachine.getState() !== 'RACE' && performance.now() - t0 < 15000) await new Promise(r => setTimeout(r, 20)); const rs = k.raceScene.getRaceSession(); await window.__attachBot(rs); const t1 = performance.now(); while (performance.now() - t1 < ${Number(rest[1] || 8)} * 1000) await new Promise(r => setTimeout(r, 50)); })()`);
    await page.screenshot({ path: rest[2] });
    result = { saved: rest[2] };
  }
  console.log(JSON.stringify({ ...result, consoleErrors: errors.slice(0, 5) }, null, 1));
} finally {
  await browser.close();
}
