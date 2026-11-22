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

  it('verifies index.html contains zero academic/dev jargon', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    expect(html).not.toMatch(/Handout\s*0?5/i);
    expect(html).not.toMatch(/0\.88x|1\.07x/i);
    expect(html).not.toMatch(/Unlock All Stages/i);
    expect(html).not.toMatch(/Quick Showcase/i);
  });
});
