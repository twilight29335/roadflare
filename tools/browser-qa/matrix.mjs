// Runs run.mjs race measurements over builds x tracks x viewports and writes one JSON file.
// Usage: BOOP_CHROME=<chrome.exe> node tools/browser-qa/matrix.mjs .claude/skills/game-qa/scripts/cdp.mjs out.json 15 "before=http://localhost:5181/" "after=http://localhost:5180/"
// Optional env: TRACKS=greenvale-circuit,harbor-town-sprint  SIZES=1366x768,1920x1080
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [cdp, out, secs, ...builds] = process.argv.slice(2);
const here = path.dirname(fileURLToPath(import.meta.url));
const tracks = (process.env.TRACKS || 'greenvale-circuit,harbor-town-sprint,redrock-canyon-gp').split(',');
const sizes = (process.env.SIZES || '1366x768,1920x1080').split(',');
const rows = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : [];
for (const b of builds) {
  const [label, url] = b.split('=');
  for (const size of sizes) {
    const [w, h] = size.split('x');
    for (const t of tracks) {
      try {
        const txt = execFileSync(process.execPath, [path.join(here, 'run.mjs'), cdp, url, w, h, 'race', t, secs, 'uncapped'], { encoding: 'utf8', timeout: 180000 });
        const r = JSON.parse(txt.slice(txt.indexOf('{')));
        rows.push({ build: label, size, ...r });
        console.log(label, size, t, `fps ${r.fps} p99 ${r.p99Ms} max ${r.maxMs} calls ${r.callsAvg}/${r.callsMax} late ${r.lateCompiles} stall ${r.maxRenderInRaceMs} frozen ${r.frozenFramesAtSpeedPct}% err ${r.consoleErrors.length}`);
      } catch (e) {
        console.log(label, size, t, 'FAILED', String(e.message).slice(0, 200));
      }
      fs.writeFileSync(out, JSON.stringify(rows, null, 1));
    }
  }
}
