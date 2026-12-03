import { describe, it, expect, vi, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { TRACK_DEFINITIONS } from '../src/track/TrackDefinitions.js';
import { buildSampledTrack } from '../src/track/TrackSampler.js';
import { buildTrackMeshes, disposeProceduralCaches as disposeTrackCaches } from '../src/track/TrackMeshBuilder.js';
import { disposeProceduralCaches as disposeCarCaches } from '../src/vehicle/CarBuilder.js';
import { populateTrackEnvironment } from '../src/world/WorldPopulator.js';

describe('Phase 4: Visual & UI Polish Pass', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses Unity-compliant [0, 1] asphaltMat.color tint on both greenvale and desert tracks (D-01)', () => {
    for (const trackId of ['greenvale-circuit', 'redrock-canyon-gp']) {
      const sampled = buildSampledTrack(TRACK_DEFINITIONS[trackId]);
      const built = buildTrackMeshes(sampled, null);
      const asphaltMesh = built.group.getObjectByName('TrackAsphaltMesh');
      expect(asphaltMesh).toBeTruthy();
      const col = asphaltMesh.material.color;
      expect(col.r).toBeGreaterThan(0);
      expect(col.r).toBeLessThanOrEqual(1.0);
      expect(col.g).toBeGreaterThan(0);
      expect(col.g).toBeLessThanOrEqual(1.0);
      expect(col.b).toBeGreaterThan(0);
      expect(col.b).toBeLessThanOrEqual(1.0);
    }
  });

  it('generates cylindrical UVs and binds sandstone diffuse/normal textures on Redrock sandstone arches (D-02)', () => {
    const redrockDef = TRACK_DEFINITIONS['redrock-canyon-gp'];
    const sampled = buildSampledTrack(redrockDef);
    const fakeDiff = new THREE.Texture();
    const fakeNor = new THREE.Texture();
    const assetManager = {
      getTexture: (key) => (key === 'sand-diff' ? fakeDiff : key === 'rock-nor' ? fakeNor : null),
      getModel: () => null
    };
    const pop = populateTrackEnvironment({
      sampledTrack: sampled,
      trackDef: redrockDef,
      terrain: { getHeightAt: () => 0 },
      assetManager
    });
    const archMesh = pop.group.getObjectByName('Inst_DesertStratifiedArch');
    expect(archMesh).toBeTruthy();
    const uvAttr = archMesh.geometry.getAttribute('uv');
    expect(uvAttr).toBeTruthy();
    expect(uvAttr.count).toBeGreaterThan(100);
    expect(archMesh.material.map).toBe(fakeDiff);
    expect(archMesh.material.normalMap).toBe(fakeNor);
  });

  it('exposes safe disposeProceduralCaches hooks on TrackMeshBuilder and CarBuilder (D-04)', () => {
    expect(() => {
      disposeTrackCaches();
      disposeCarCaches();
    }).not.toThrow();
  });

  it('avoids forced synchronous layout reflows and backdrop-filter in HUD/CSS (F-03)', () => {
    const hudSrc = fs.readFileSync(path.resolve('src/ui/HudController.js'), 'utf8');
    const cssSrc = fs.readFileSync(path.resolve('src/ui/styles/horizon.css'), 'utf8');
    expect(hudSrc).not.toContain('offsetWidth');
    expect(hudSrc).not.toContain('offsetHeight');
    expect(cssSrc).not.toContain('backdrop-filter');
  });

  it('routes pause Quit to Menu via onAbortRaceToMenu, owns Results shortcuts in MenuController, and shows directional proximity glyphs (F-04, F-05)', () => {
    const htmlSrc = fs.readFileSync(path.resolve('index.html'), 'utf8');
    const menuSrc = fs.readFileSync(path.resolve('src/ui/MenuController.js'), 'utf8');
    const mainSrc = fs.readFileSync(path.resolve('src/main.js'), 'utf8');

    expect(htmlSrc).toContain('&#9668; RIVAL');
    expect(htmlSrc).toContain('RIVAL &#9658;');
    expect(menuSrc).toContain('onAbortRaceToMenu()');
    expect(menuSrc).toContain("e.code === 'KeyR'");
    expect(mainSrc).not.toContain('btn-results-retry');
    expect(mainSrc).not.toContain('btn-results-next');
  });
});
