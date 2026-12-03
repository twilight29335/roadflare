import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createSeededRng } from '../src/core/SeededRng.js';
import { PHYSICS_LAYERS } from '../src/config/GameConfig.js';

describe('Phase 6: Unity-Prep, SeededRng, Exporters & Documentation', () => {
  it('generates identical deterministic sequences from createSeededRng (A-08)', () => {
    const a = createSeededRng(0x51a9c3);
    const b = createSeededRng(0x51a9c3);
    for (let i = 0; i < 32; i++) {
      const va = a();
      const vb = b();
      expect(va).toBe(vb);
      expect(va).toBeGreaterThanOrEqual(0);
      expect(va).toBeLessThan(1);
    }
  });

  it('defines frozen Unity PhysX PHYSICS_LAYERS and interaction matrix (H-03)', () => {
    expect(Object.isFrozen(PHYSICS_LAYERS)).toBe(true);
    expect(Object.isFrozen(PHYSICS_LAYERS.matrix)).toBe(true);
    expect(PHYSICS_LAYERS.Player).toBe(6);
    expect(PHYSICS_LAYERS.Rival).toBe(7);
    expect(PHYSICS_LAYERS.Barrier).toBe(8);
    expect(PHYSICS_LAYERS.CheckpointTrigger).toBe(9);
    expect(PHYSICS_LAYERS.SpeedTrapTrigger).toBe(10);
    expect(PHYSICS_LAYERS.Terrain).toBe(11);
    expect(PHYSICS_LAYERS.ShadowProxy).toBe(12);
    expect(PHYSICS_LAYERS.matrix.SpeedTrapTrigger).toEqual(['Player']);
    expect(PHYSICS_LAYERS.matrix.ShadowProxy).toEqual([]);
  });

  it('exports valid Unity JSON datasets via tools/export-unity-data.mjs (I-03)', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'roadflare-unity-'));
    try {
      execFileSync(process.execPath, [path.resolve('tools/export-unity-data.mjs'), tmpDir], { stdio: 'pipe' });
      const tracks = JSON.parse(fs.readFileSync(path.join(tmpDir, 'tracks.json'), 'utf8'));
      const cars = JSON.parse(fs.readFileSync(path.join(tmpDir, 'cars.json'), 'utf8'));
      const paints = JSON.parse(fs.readFileSync(path.join(tmpDir, 'paints.json'), 'utf8'));
      const rivals = JSON.parse(fs.readFileSync(path.join(tmpDir, 'rivals.json'), 'utf8'));
      const config = JSON.parse(fs.readFileSync(path.join(tmpDir, 'config.json'), 'utf8'));

      expect(tracks.schemaVersion).toBe(1);
      expect(tracks.tracks.length).toBe(3);
      expect(tracks.tracks[0].controlPoints[0].unityPos[2]).toBe(-tracks.tracks[0].controlPoints[0].threePos[2]);
      expect(cars.cars.length).toBe(8);
      expect(paints.paints.length).toBe(16);
      expect(rivals.roster.length).toBe(5);
      expect(config.physicsLayers.Player).toBe(6);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('includes all required Unity-prep exporters and updated project docs (E-01, L-03, K-02, M-01..M-03)', () => {
    for (const relPath of [
      'UNITY_PORTING_GUIDE.md',
      'CHANGELOG.md',
      'docs/ARCHITECTURE.md',
      'ASSET_CREDITS.md',
      'README.md',
      'GAME_DESIGN_DOCUMENT.md',
      'tools/export-synth-audio.html',
      'tools/export-unity-assets.html',
      'tools/export-unity-data.mjs',
      'tools/lint-check.mjs'
    ]) {
      expect(fs.existsSync(path.resolve(relPath))).toBe(true);
    }
    const credits = fs.readFileSync(path.resolve('ASSET_CREDITS.md'), 'utf8');
    expect(credits).toContain('Public-Release Trademark & Asset Replacement Note');
  });
});
