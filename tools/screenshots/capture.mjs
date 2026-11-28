// Screenshots of the running dev build at 1366x768 in headless Chrome.
// Racing shots use a simple keyboard autopilot (steer toward a look-ahead point on the track),
// so positions, times and speeds in the shots come from real driving.
//
// usage (with `npm run dev` running):
//   node tools/screenshots/capture.mjs <outDir> [group ...]
// groups: menus (main menu, garage, events), screens (settings, how to play, credits, pause),
//         greenvale (countdown + racing), harbor (town + nitro), redrock (drift), results (real race to results)
// env: HUD=minimal captures with the Minimal HUD layout.
// needs: Google Chrome installed, and `npm i --no-save puppeteer-core@23.11.1`.
import puppeteer from 'puppeteer-core';
import path from 'node:path';

const OUT = process.argv[2];
const ONLY = new Set(process.argv.slice(3));
const URL = 'http://localhost:5173/';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const want = (name) => !ONLY.size || ONLY.has(name);

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  defaultViewport: { width: 1366, height: 768, deviceScaleFactor: 1 },
  args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required', '--window-size=1366,768']
});
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));

const state = () => page.evaluate(() => window.__ROADFLARE__?.stateMachine.getState());
async function waitState(target, timeoutMs = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if ((await state()) === target) return;
    await sleep(250);
  }
  console.log(await page.evaluate(() => (window.__log || []).join(String.fromCharCode(10))));
  throw new Error(`timed out waiting for ${target}, at ${await state()}`);
}
async function waitFor(fnSrc, timeoutMs, label) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (await page.evaluate(fnSrc)) return true;
    await sleep(100);
  }
  console.log('condition not met in time:', label);
  return false;
}
async function shot(name) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  console.log('saved', name);
}
async function fresh() {
  await page.goto(URL, { waitUntil: 'networkidle0' });
  await waitState('MAIN_MENU');
  await installAutopilot();
  await page.evaluate(() => {
    const sm = window.__ROADFLARE__.stateMachine;
    window.__log = [];
    const orig = sm.transition.bind(sm);
    sm.transition = (st) => {
      const where = (new Error().stack || '').split(String.fromCharCode(10)).slice(2, 5).map((l) => l.trim()).join(' < ');
      window.__log.push(`${sm.getState()} -> ${st} | ${where}`);
      return orig(st);
    };
  });
  if (process.env.HUD === 'minimal') await page.evaluate(() => document.body.classList.add('hud-minimal'));
  await sleep(2500);
}

async function installAutopilot() {
  await page.evaluate(() => {
    const ap = { on: false, nitro: false, drift: false };
    window.__autopilot = ap;
    const held = new Set();
    const set = (code, down) => {
      if (down === held.has(code)) return;
      if (down) held.add(code);
      else held.delete(code);
      window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true }));
    };
    const wrap = (a) => {
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      return a;
    };
    setInterval(() => {
      const rs = window.__ROADFLARE__?.raceScene;
      const pc = rs?.getPlayerController();
      const trk = rs?.getSampledTrack();
      if (!ap.on || !pc || !trk) {
        ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'ShiftLeft'].forEach((c) => set(c, false));
        return;
      }
      const st = pc.state;
      const pos = pc.carWrapper.carPhysicsRoot.position;
      const speed = Math.abs(st.speedMps || 0);
      const look = trk.getSampleAtDistance(st.routeDistanceMeters + 9 + speed * 0.4);
      const err = wrap(Math.atan2(-(look.position.x - pos.x), -(look.position.z - pos.z)) - st.headingYawRad);
      // How much the road turns over the next stretch, to brake/drift before corners
      const a = trk.getSampleAtDistance(st.routeDistanceMeters + 20);
      const b = trk.getSampleAtDistance(st.routeDistanceMeters + 55);
      const roadAhead = Math.atan2(-(b.position.x - a.position.x), -(b.position.z - a.position.z));
      const bend = Math.abs(wrap(roadAhead - st.headingYawRad));
      set('KeyD', -err > 0.03);
      set('KeyA', -err < -0.03);
      set('KeyW', !(bend > 0.75 && speed > 34));
      set('KeyS', bend > 0.9 && speed > 38);
      set('Space', ap.drift && Math.abs(err) > 0.22 && speed > 20);
      set('ShiftLeft', ap.nitro && bend < 0.15 && Math.abs(err) < 0.05);
    }, 16);
  });
}
const autopilot = (opts) => page.evaluate((o) => Object.assign(window.__autopilot, o), opts);
const launch = async (trackId) => {
  await page.evaluate((id) => window.__ROADFLARE__.launchRace(id), trackId);
  await waitState('RACE');
};
const progress = `(() => { const rs = window.__ROADFLARE__.raceScene; const pc = rs.getPlayerController(); const t = rs.getSampledTrack(); return pc.state.routeDistanceMeters / t.totalLengthMeters; })()`;

if (want('menus')) {
  await fresh();
  await shot('panel_01_main_menu');
  await page.click('#btn-menu-garage');
  await sleep(2500);
  await shot('panel_02_garage_customize');
  await page.keyboard.press('Escape');
  await sleep(1000);
  await page.click('#btn-menu-play');
  await sleep(2000);
  await shot('panel_03_event_track_select');
}

if (want('greenvale')) {
  await fresh();
  await launch('greenvale-circuit');
  await sleep(2200);
  await shot('panel_04_countdown_grid');
  await autopilot({ on: true, drift: false, nitro: false });
  await sleep(2800 + 5200);
  await shot('panel_05_greenvale_racing');
  await autopilot({ on: false });
}

if (want('harbor')) {
  await fresh();
  await launch('harbor-town-sprint');
  await autopilot({ on: true, drift: false, nitro: true });
  await waitFor(`${progress} > 0.62 && window.__ROADFLARE__.raceScene.getPlayerController().state.isBoosting`, 90000, 'harbor town + nitro');
  await shot('panel_06_harbor_town_nitro');
  await autopilot({ on: false });
}

if (want('redrock')) {
  await fresh();
  await launch('redrock-canyon-gp');
  await autopilot({ on: true, drift: true, nitro: true });
  await sleep(14000);
  await waitFor(`(() => { const s = window.__ROADFLARE__.raceScene.getPlayerController().state; return s.isDrifting && s.driftChargeTier >= 1; })()`, 60000, 'drift');
  await shot('panel_07_redrock_canyon_drift');
  await autopilot({ on: false });
}

if (want('screens')) {
  await fresh();
  for (const [btn, name] of [
    ['#btn-menu-settings', 'screen_settings'],
    ['#btn-menu-how-to-play', 'screen_how_to_play'],
    ['#btn-menu-credits', 'screen_credits']
  ]) {
    await page.click(btn);
    await sleep(1500);
    await shot(name);
    await page.keyboard.press('Escape');
    await sleep(1200);
  }
  await launch('greenvale-circuit');
  await sleep(6500);
  await page.keyboard.press('Escape');
  await sleep(1500);
  await shot('screen_pause');
}

if (want('results')) {
  // Fresh session on Rookie so the shot shows a podium and the unlock banner from a real drive
  await fresh();
  await page.evaluate(() => window.__ROADFLARE__.saveSystem.selectDifficulty('rookie'));
  await launch('harbor-town-sprint');
  await autopilot({ on: true, drift: false, nitro: true });
  await waitState('RESULTS', 240000);
  await autopilot({ on: false });
  await sleep(3500);
  await shot('panel_08_results_standings');
}

await browser.close();
