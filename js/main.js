import * as THREE from 'three';
import { G } from './util.js';
import { newState, loadState, saveState } from './state.js';
import './audio.js';
import { initWorld, updateWorld } from './world.js';
import { initInterior } from './interior.js';
import { initFarming } from './farming.js';
import { initDucks } from './ducks.js';
import { initWildlife } from './wildlife.js';
import { initVillagers } from './villagers.js';
import { quests } from './quests.js';
import { controls } from './controls.js';
import { ui } from './ui.js';

function boot() {
  const canvas = document.getElementById('game');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.2, 700);

  G.renderer = renderer;
  G.scene = scene;
  G.camera = camera;

  G.state = loadState() || newState();
  G.inside = G.state.pos?.zone === 'house';

  G.applyQuality = () => {
    const q = G.state?.settings.quality || 'auto';
    const dpr = window.devicePixelRatio || 1;
    const isMob = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    const maxPR = q === 'low' ? 1 : q === 'high' ? Math.min(dpr, 2) : Math.min(dpr, isMob ? 1.5 : 2);
    renderer.setPixelRatio(maxPR);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    const sSize = q === 'low' ? 512 : q === 'high' ? 2048 : (isMob ? 1024 : 2048);
    if (G.world?.sun) {
      G.world.sun.castShadow = q !== 'low';
      if (G.world.sun.shadow.mapSize.width !== sSize) {
        G.world.sun.shadow.mapSize.set(sSize, sSize);
        if (G.world.sun.shadow.map) { G.world.sun.shadow.map.dispose(); G.world.sun.shadow.map = null; }
      }
    }
  };

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    G.applyQuality();
  });

  const world = initWorld(scene);
  initInterior(scene);
  if (G.inside && G.interiorEnter) {
    // restore inside visibility without overriding saved position
    const saved = { ...G.state.pos };
    G.interiorEnter();
    G.state.pos = saved;
    if (G.playerMesh) G.playerMesh.position.set(saved.x, 0, saved.z);
  }
  initFarming(scene);
  initDucks();
  initWildlife();
  initVillagers();
  quests.initQuests();
  controls.init(canvas);
  ui.init();
  G.applyQuality();

  // Periodic autosave + tab hide save
  setInterval(saveState, 20000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveState();
  });
  window.addEventListener('beforeunload', saveState);

  let last = performance.now();
  let farmAcc = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;

    controls.update(dt, t);
    G.decor?.update(dt, t);
    const focus = G.playerMesh ? G.playerMesh.position : camera.position;
    updateWorld(dt, t, focus);

    G.farm?.update(dt, t);
    G.ducks?.update(dt, t);
    G.wildlife?.update(dt, t);
    G.villagers?.update(dt, t);
    G.audio?.update();

    farmAcc += dt;
    if (farmAcc >= 1.5) {
      farmAcc = 0;
      G.farm?.tick(false);
      quests.tick();
    }

    ui.update();
    renderer.render(scene, camera);
    void world;
  }
  requestAnimationFrame(frame);
}

boot();
