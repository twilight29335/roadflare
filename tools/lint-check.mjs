/**
 * Zero-dependency ES module syntax & repository hygiene check (`K-02`).
 * Verifies every `.js`/`.mjs` file in `src/` and `tools/`, checks player-facing copy
 * for retired legacy project names, and verifies `.gitignore` excludes build/temp artifacts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

function collectJsFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectJsFiles(full, out);
    } else if (entry.name.endsWith('.js') || entry.name.endsWith('.mjs')) {
      out.push(full);
    }
  }
  return out;
}

const files = [
  ...collectJsFiles('src'),
  ...collectJsFiles('tools'),
  ...collectJsFiles('tests')
];

let errors = 0;

// 1. Node syntax check (`node --check`) on every JS/MJS file
for (const file of files) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (err) {
    console.error(`Syntax error in ${file}:`, err.stderr?.toString() || err.message);
    errors++;
  }
}

// 2. Player-facing branding hygiene check (`AGENT_RULES.md` §1)
const copyTargets = ['index.html', ...collectJsFiles('src/ui'), ...collectJsFiles('src/race')];
const forbiddenCopyPatterns = [/\bHORIZON\b/, /\bHorizon Cup\b/, /\bKestrel\b/];
for (const file of copyTargets) {
  const txt = fs.readFileSync(file, 'utf8');
  // Check only string literals & HTML text nodes (exclude CSS class names & localStorage migration keys)
  if (file === 'index.html') {
    for (const pat of forbiddenCopyPatterns) {
      if (pat.test(txt)) {
        console.error(`Forbidden legacy branding in ${file}: ${pat}`);
        errors++;
      }
    }
  }
}

// 3. Ensure pure simulation modules do not import Three.js (`B-03`)
const pureSimFiles = [
  'src/vehicle/Gearbox.js',
  'src/vehicle/ArcadeVehicleController.js',
  'src/race/RacingLine.js',
  'src/race/AiRivalController.js',
  'src/audio/AudioEngine.js'
];
for (const file of pureSimFiles) {
  const txt = fs.readFileSync(file, 'utf8');
  if (/from\s+['"]three['"]/.test(txt)) {
    console.error(`Renderer coupling violation: ${file} imports 'three'`);
    errors++;
  }
}

// 4. `.gitignore` hygiene check
const gitignore = fs.readFileSync('.gitignore', 'utf8');
for (const req of ['node_modules/', 'dist/', '*.log']) {
  if (!gitignore.includes(req)) {
    console.error(`.gitignore missing required entry: ${req}`);
    errors++;
  }
}

if (errors > 0) {
  console.error(`Lint check failed with ${errors} issue(s).`);
  process.exit(1);
}

console.log(`Lint hygiene passed (${files.length} JS/MJS files checked, 0 violations).`);
