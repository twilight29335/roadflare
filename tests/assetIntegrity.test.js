import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ASSET_MANIFEST } from '../src/core/AssetManager.js';

const ROOT = path.resolve(process.cwd());
const PUBLIC = path.join(ROOT, 'public');

describe('CC0 Asset Manifest & UI Hygiene Verification', () => {
  it('verifies every model, texture, HDRI, and audio URL in ASSET_MANIFEST exists on disk', () => {
    const allUrls = [
      ...Object.values(ASSET_MANIFEST.models),
      ...Object.values(ASSET_MANIFEST.textures).map((t) => t.url),
      ...Object.values(ASSET_MANIFEST.hdris),
      ...Object.values(ASSET_MANIFEST.audio)
    ];

    expect(allUrls.length).toBeGreaterThan(50);

    for (const url of allUrls) {
      const fullPath = path.join(PUBLIC, url);
      expect(fs.existsSync(fullPath), `Missing asset: ${url}`).toBe(true);
      const stat = fs.statSync(fullPath);
      expect(stat.size, `Empty asset: ${url}`).toBeGreaterThan(200);
    }
  });

  it('verifies local DRACO decoder files, fonts, and Kenney kit colormaps exist', () => {
    const requiredFiles = [
      'draco/draco_decoder.js',
      'draco/draco_decoder.wasm',
      'draco/draco_wasm_wrapper.js',
      'assets/fonts/russo-one.woff2',
      'assets/fonts/barlow-500.woff2',
      'assets/fonts/barlow-600.woff2',
      'assets/fonts/barlow-700.woff2',
      'assets/fonts/barlow-800.woff2',
      'assets/models/kit-racing/Textures/colormap.png',
      'assets/models/kit-city/Textures/colormap.png',
      'assets/models/kit-platformer/Textures/colormap.png'
    ];

    for (const rel of requiredFiles) {
      const full = path.join(PUBLIC, rel);
      expect(fs.existsSync(full), `Missing runtime file: public/${rel}`).toBe(true);
    }
  });

  it('verifies no unreferenced .gltf, .glb, or .hdr model files linger in public/assets/', () => {
    const amSrc = fs.readFileSync(path.join(ROOT, 'src/core/AssetManager.js'), 'utf8');
    const envSrc = fs.readFileSync(path.join(ROOT, 'src/render/Environment.js'), 'utf8');
    const referenced = new Set();
    for (const src of [amSrc, envSrc]) {
      for (const m of src.matchAll(/\/assets\/[^'"`]+/g)) {
        referenced.add(path.join(PUBLIC, m[0].replace(/^\/assets\//, 'assets/')));
      }
    }
    const walk = (dir) =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((ent) => {
        const p = path.join(dir, ent.name);
        return ent.isDirectory() ? walk(p) : [p];
      });
    const lingering = walk(path.join(PUBLIC, 'assets'))
      .filter((f) => /\.(glb|gltf|hdr)$/i.test(f))
      .filter((f) => !referenced.has(f));
    expect(lingering, `Unused assets left on disk: ${lingering.join(', ')}`).toEqual([]);
  });

  it('verifies index.html and runtime UI modules contain zero emojis or dev jargon', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    expect(html).not.toMatch(/Handout\s*0?5/i);
    expect(html).not.toMatch(/0\.88x|1\.07x/i);
    expect(html).not.toMatch(/Unlock All Stages/i);
    expect(html).not.toMatch(/Quick Showcase/i);

    const emojiRe = /[\u{1F300}-\u{1FAFF}\u2600-\u26FF\u2700-\u27BF]/gu;
    for (const rel of ['index.html', 'src/ui/MenuController.js', 'src/ui/HudController.js', 'src/race/RaceScene.js']) {
      const text = fs
        .readFileSync(path.join(ROOT, rel), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      expect(text.match(emojiRe), `Unexpected emoji/dingbat in ${rel}`).toBeNull();
    }
  });
});
