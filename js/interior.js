import * as THREE from 'three';
import { G, mat, basic, mesh, box, cyl, sph, patternTex, shadowAll, clamp, shoreDist, gradient } from './util.js';
import { ITEMS, FURN, WALLPAPERS, FLOORS } from './data.js';
import { buildFurniture } from './models.js';
import { LOC, addCollider, removeCollider, addInteract, blocked } from './world.js';
import { addItem, removeItem, count } from './state.js';

const BOUNDS = { x0: -5.5, x1: 5.5, z0: -4.5, z1: 4.5 };
G.interior = BOUNDS;

const I = {
  group: null,
  floorMesh: null,
  wallMeshes: [],
  placedObjs: { island: new Map(), house: new Map() },
  placedColliders: { island: new Map(), house: new Map() },
  ghost: null,
  ghostMat: null,
  ring: null,
};

function makeDecorCollider(zone, entry) {
  const f = FURN[entry.furn];
  if (!f || f.flat) return null;
  const sz = f.size || [1, 1];
  const odd = (entry.rot || 0) % 2 === 1;
  const hw = (odd ? sz[1] : sz[0]) * 0.42;
  const hd = (odd ? sz[0] : sz[1]) * 0.42;
  return addCollider(zone, { x: entry.x, z: entry.z, hw, hd });
}

function spawnPlacedEntry(zone, entry) {
  const f = FURN[entry.furn];
  if (!f) return;
  const obj = buildFurniture(entry.furn);
  obj.position.set(entry.x, 0, entry.z);
  obj.rotation.y = (entry.rot || 0) * (Math.PI / 2);
  obj.userData.uid = entry.uid;
  const parent = zone === 'house' ? I.group : G.world.root;
  parent.add(obj);
  I.placedObjs[zone].set(entry.uid, obj);
  const col = makeDecorCollider(zone, entry);
  if (col) I.placedColliders[zone].set(entry.uid, col);
}

function clearPlacedZone(zone) {
  const parent = zone === 'house' ? I.group : G.world.root;
  for (const [, obj] of I.placedObjs[zone]) parent.remove(obj);
  for (const [, col] of I.placedColliders[zone]) removeCollider(zone, col);
  I.placedObjs[zone].clear();
  I.placedColliders[zone].clear();
}

export function applyHouseStyle() {
  if (!G.state || !I.floorMesh) return;
  const wp = WALLPAPERS[G.state.house.wall] || WALLPAPERS.wp_cream;
  const fl = FLOORS[G.state.house.floor] || FLOORS.floor_wood;
  const wallTex = patternTex(wp.base, wp.alt, wp.pat, 3);
  const floorTex = patternTex(fl.base, fl.alt, fl.pat, 4);
  const wMat = new THREE.MeshToonMaterial({ color: '#ffffff', map: wallTex, gradientMap: gradient() });
  const fMat = new THREE.MeshToonMaterial({ color: '#ffffff', map: floorTex, gradientMap: gradient() });
  I.floorMesh.material = fMat;
  for (const wm of I.wallMeshes) wm.material = wMat;
}

export function initInterior(scene) {
  const grp = new THREE.Group();
  grp.visible = false;
  scene.add(grp);
  I.group = grp;

  // indoor lighting
  const hemi = new THREE.HemisphereLight('#fff6ec', '#a688b8', 1.15);
  const warm1 = new THREE.PointLight('#ffdca8', 22, 16, 1.4);
  warm1.position.set(-2, 3.1, -1.5);
  const warm2 = new THREE.PointLight('#e8d4ff', 14, 15, 1.5);
  warm2.position.set(2.5, 2.9, 1.2);
  grp.add(hemi, warm1, warm2);

  // room shell
  const W = BOUNDS.x1 - BOUNDS.x0;
  const D = BOUNDS.z1 - BOUNDS.z0;
  const H = 3.6;

  I.floorMesh = mesh(box(W + 0.4, 0.2, D + 0.4), mat('#d7a774'), 0, -0.1, 0, { cast: false, recv: true });
  grp.add(I.floorMesh);

  const backWall = mesh(box(W + 0.4, H, 0.24), mat('#f7eedf'), 0, H / 2, BOUNDS.z0 - 0.12, { cast: false, recv: true });
  const leftWall = mesh(box(0.24, H, D + 0.2), mat('#f7eedf'), BOUNDS.x0 - 0.12, H / 2, 0, { cast: false, recv: true });
  const rightWall = mesh(box(0.24, H, D + 0.2), mat('#f7eedf'), BOUNDS.x1 + 0.12, H / 2, 0, { cast: false, recv: true });
  grp.add(backWall, leftWall, rightWall);
  I.wallMeshes = [backWall, leftWall, rightWall];

  // trim & beams
  const trim = mat('#8a6a4a');
  grp.add(mesh(box(W + 0.4, 0.18, 0.28), trim, 0, 0.09, BOUNDS.z0 - 0.08, { cast: false }));
  grp.add(mesh(box(0.28, 0.18, D + 0.2), trim, BOUNDS.x0 - 0.08, 0.09, 0, { cast: false }));
  grp.add(mesh(box(0.28, 0.18, D + 0.2), trim, BOUNDS.x1 + 0.08, 0.09, 0, { cast: false }));
  for (const bx of [-3.5, 0, 3.5]) grp.add(mesh(box(0.22, 0.22, D), trim, bx, H - 0.1, 0, { cast: false }));

  // back wall cozy windows
  for (const wx of [-1.4, 1.4]) {
    const wg = new THREE.Group();
    wg.position.set(wx, 2.0, BOUNDS.z0 + 0.02);
    wg.add(mesh(box(1.3, 1.2, 0.06), mat('#ffe9b8', { glow: '#ffd68a', gi: 0.7, gn: 1.2 }), 0, 0, 0, { cast: false }));
    wg.add(mesh(box(1.45, 0.1, 0.12), mat('#fffaf2'), 0, -0.64, 0.03, { cast: false }));
    wg.add(mesh(box(0.08, 1.2, 0.08), mat('#fffaf2'), 0, 0, 0.02, { cast: false }));
    wg.add(mesh(box(1.3, 0.08, 0.08), mat('#fffaf2'), 0, 0, 0.02, { cast: false }));
    grp.add(wg);
  }

  // exit doormat (south edge)
  const doorMat = mesh(box(1.7, 0.04, 0.9), mat('#d98a7a'), 0, 0.02, 4.05, { cast: false, recv: true });
  grp.add(doorMat);
  grp.add(mesh(box(1.4, 0.06, 0.18), mat('#9a6b4a'), 0, 0.03, 4.45, { cast: false }));
  addInteract({
    zone: 'house', x: 0, z: 4.1, range: 1.7,
    label: () => 'Go outside',
    act: () => G.interiorExit(),
  });

  // Cozy Bed (-4.1, -3.1)
  const bed = buildFurniture('bed2');
  bed.position.set(-4.1, 0, -3.1);
  grp.add(bed);
  addCollider('house', { x: -4.1, z: -3.1, hw: 0.85, hd: 1.05 });
  addInteract({
    zone: 'house', x: -4.1, z: -2.4, range: 2.0,
    label: () => 'Rest / Sleep',
    act: () => G.ui.openSleep(),
  });

  // Wardrobe & Mirror (-4.6, 0.5)
  const ward = new THREE.Group();
  ward.position.set(-4.65, 0, 0.5);
  ward.rotation.y = Math.PI / 2;
  ward.add(mesh(box(1.4, 2.0, 0.65), mat('#b5865a'), 0, 1.0, 0));
  ward.add(mesh(box(1.5, 0.12, 0.72), mat('#9a6b4a'), 0, 2.04, 0));
  ward.add(mesh(box(0.55, 1.15, 0.05), mat('#cfefff', { glow: '#bff0ff', gi: 0.35, gn: 0.9 }), -0.32, 1.15, 0.34));
  ward.add(mesh(sph(0.05, 8, 6), mat('#ffd36b'), 0.2, 1.05, 0.35));
  shadowAll(ward);
  grp.add(ward);
  addCollider('house', { x: -4.65, z: 0.5, hw: 0.45, hd: 0.8 });
  addInteract({
    zone: 'house', x: -4.0, z: 0.5, range: 1.8,
    label: () => 'Wardrobe & Mirror',
    act: () => G.ui.openCreator(false),
  });

  // Kitchen Stove & Counter (3.8, -3.5)
  const stove = new THREE.Group();
  stove.position.set(3.8, 0, -3.55);
  stove.add(mesh(box(1.9, 0.9, 0.85), mat('#fffaf2'), 0, 0.45, 0));
  stove.add(mesh(box(1.96, 0.08, 0.9), mat('#d9c8e8'), 0, 0.92, 0));
  stove.add(mesh(cyl(0.24, 0.28, 0.36, 14), mat('#4a4a5a'), -0.45, 1.14, 0));
  stove.add(mesh(cyl(0.2, 0.2, 0.04, 12), mat('#ffb36b', { glow: '#ff9a3c', gi: 0.5, gn: 1.2 }), -0.45, 0.97, 0));
  stove.add(mesh(box(0.65, 0.42, 0.06), mat('#5a566a'), -0.45, 0.48, 0.43));
  stove.add(mesh(cyl(0.16, 0.12, 0.22, 10), mat('#ff8f7a'), 0.48, 1.07, 0));
  shadowAll(stove);
  grp.add(stove);
  addCollider('house', { x: 3.8, z: -3.55, hw: 1.05, hd: 0.5 });
  addInteract({
    zone: 'house', x: 3.8, z: -2.8, range: 1.9,
    label: () => 'Cook at Stove',
    act: () => G.ui.openCraft('cook'),
  });

  // Indoor Workbench (4.5, 0.8)
  const bench = new THREE.Group();
  bench.position.set(4.55, 0, 0.8);
  bench.rotation.y = -Math.PI / 2;
  bench.add(mesh(box(1.5, 0.1, 0.75), mat('#c89a6a'), 0, 0.85, 0));
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    bench.add(mesh(box(0.1, 0.85, 0.1), mat('#9a7254'), lx * 0.65, 0.42, lz * 0.28));
  }
  bench.add(mesh(box(0.45, 0.08, 0.18), mat('#b8b3c9'), -0.3, 0.94, 0));
  shadowAll(bench);
  grp.add(bench);
  addCollider('house', { x: 4.55, z: 0.8, hw: 0.45, hd: 0.8 });
  addInteract({
    zone: 'house', x: 3.9, z: 0.8, range: 1.8,
    label: () => 'Crafting Bench',
    act: () => G.ui.openCraft('craft'),
  });

  // Sewing Loom & Dyeing Table (-0.2, -3.65)
  const loom = buildFurniture('sewingtable');
  loom.position.set(-0.2, 0, -3.65);
  grp.add(loom);
  addCollider('house', { x: -0.2, z: -3.65, hw: 0.85, hd: 0.45 });
  addInteract({
    zone: 'house', x: -0.2, z: -2.9, range: 1.85,
    label: () => 'Sewing Loom & Dyeing',
    act: () => { G.ui?.showTip('tailor'); G.ui.openTailor('sew'); },
  });

  applyHouseStyle();
  G.decor.refreshAll();
}

G.interiorEnter = function () {
  if (G.decor.active) G.decor.stop();
  G.inside = true;
  G.state.pos.zone = 'house';
  G.state.pos.x = 0;
  G.state.pos.z = 3.3;
  G.state.pos.rot = Math.PI;
  if (G.playerMesh) {
    G.playerMesh.position.set(0, 0, 3.3);
    G.playerMesh.rotation.y = Math.PI;
  }
  I.group.visible = true;
  G.audio?.sfx('door');
};

G.interiorExit = function () {
  if (G.decor.active) G.decor.stop();
  G.inside = false;
  G.state.pos.zone = 'island';
  G.state.pos.x = LOC.door[0];
  G.state.pos.z = LOC.door[1] + 0.9;
  G.state.pos.rot = 0;
  if (G.playerMesh) {
    G.playerMesh.position.set(G.state.pos.x, 0, G.state.pos.z);
    G.playerMesh.rotation.y = 0;
  }
  I.group.visible = false;
  G.audio?.sfx('door');
};

// ============ Decorating & Placement System ============
export const decor = {
  active: false,
  itemId: null,
  rot: 0,
  targetX: 0,
  targetZ: 0,
  manualAim: false,
  valid: false,

  refreshAll() {
    if (!G.state || !G.world?.root || !I.group) return;
    clearPlacedZone('island');
    clearPlacedZone('house');
    for (const entry of G.state.placed.island || []) spawnPlacedEntry('island', entry);
    for (const entry of G.state.placed.house || []) spawnPlacedEntry('house', entry);
    G.wildlife?.syncFunctionalDecor();
  },

  start(itemId = null) {
    if (itemId) {
      const it = ITEMS[itemId];
      if (!it) return;
      if (it.cat === 'wallpaper' || it.cat === 'floor') {
        if (!G.inside) {
          G.ui?.toast('🏠 Go inside your house to apply wallpaper or flooring!');
          G.audio?.sfx('error');
          return;
        }
        if (count(itemId) <= 0) return;
        const prev = it.cat === 'wallpaper' ? G.state.house.wall : G.state.house.floor;
        if (prev === itemId) {
          G.ui?.toast('Already using that style!');
          return;
        }
        removeItem(itemId, 1);
        if (prev) addItem(prev, 1, true);
        if (it.cat === 'wallpaper') G.state.house.wall = itemId;
        else G.state.house.floor = itemId;
        applyHouseStyle();
        G.audio?.sfx('craft');
        G.ui?.toast(`🏠 Applied ${it.name}!`);
        return;
      }
      if (it.cat !== 'furniture') return;
    }

    this.active = true;
    this.itemId = itemId;
    this.rot = 0;
    this.manualAim = false;
    this.rebuildGhost();
    G.ui?.refreshDecorBar();
  },

  stop() {
    this.active = false;
    this.itemId = null;
    this.manualAim = false;
    if (I.ghost) { I.ghost.parent?.remove(I.ghost); I.ghost = null; }
    if (I.ring) I.ring.visible = false;
    G.ui?.refreshDecorBar();
  },

  rotate() {
    this.rot = (this.rot + 1) % 4;
    if (I.ghost) I.ghost.rotation.y = this.rot * (Math.PI / 2);
    G.audio?.sfx('click');
  },

  setAim(wx, wz) {
    if (!this.active) return;
    const zone = G.inside ? 'house' : 'island';
    const step = zone === 'house' ? 0.5 : 1.0;
    this.targetX = Math.round(wx / step) * step;
    this.targetZ = Math.round(wz / step) * step;
    this.manualAim = true;
  },

  rebuildGhost() {
    if (I.ghost) { I.ghost.parent?.remove(I.ghost); I.ghost = null; }
    if (!this.active || !this.itemId || !ITEMS[this.itemId]?.furn) return;
    const furn = ITEMS[this.itemId].furn;
    I.ghost = buildFurniture(furn);
    I.ghostMat = basic('#7ef0b0', { opacity: 0.55 });
    I.ghost.traverse(o => { if (o.isMesh) { o.material = I.ghostMat; o.castShadow = false; } });
    I.ghost.rotation.y = this.rot * (Math.PI / 2);
    G.scene.add(I.ghost);
    if (!I.ring) {
      I.ring = mesh(cyl(0.55, 0.55, 0.04, 24), basic('#7ef0b0', { opacity: 0.55 }), 0, 0.03, 0, { cast: false });
      G.scene.add(I.ring);
    }
  },

  canPlaceAt(zone, furn, x, z, rot) {
    const f = FURN[furn];
    if (!f) return false;
    const sz = f.size || [1, 1];
    const odd = rot % 2 === 1;
    const hw = (odd ? sz[1] : sz[0]) * 0.42;
    const hd = (odd ? sz[0] : sz[1]) * 0.42;
    if (zone === 'house') {
      if (x - hw < BOUNDS.x0 + 0.1 || x + hw > BOUNDS.x1 - 0.1 || z - hd < BOUNDS.z0 + 0.1 || z + hd > BOUNDS.z1 - 0.1) return false;
      if (Math.hypot(x, z - 4.0) < 1.3) return false; // keep doorway clear
    } else {
      if (shoreDist(x, z) > -2.2) return false;
      const F = LOC.field;
      if (x > F.x0 - 0.3 && x < F.x0 + F.w + 0.3 && z > F.z0 - 0.3 && z < F.z0 + F.h + 0.3) return false;
    }
    if (!f.flat && blocked(zone, x, z, Math.max(hw, hd) * 0.85)) return false;
    return true;
  },

  placeAt() {
    if (!this.active || !this.itemId) return false;
    if (count(this.itemId) <= 0) {
      G.ui?.toast('Out of that item!');
      this.stop();
      return false;
    }
    const furn = ITEMS[this.itemId].furn;
    const zone = G.inside ? 'house' : 'island';
    if (!this.valid) {
      G.ui?.toast('Cannot place there!');
      G.audio?.sfx('error');
      return false;
    }
    removeItem(this.itemId, 1);
    const entry = { uid: G.state.uid++, furn, x: Number(this.targetX.toFixed(2)), z: Number(this.targetZ.toFixed(2)), rot: this.rot };
    G.state.placed[zone].push(entry);
    spawnPlacedEntry(zone, entry);
    G.audio?.sfx('craft');
    G.ui?.showTip('decor');
    G.quests?.event('place', 1);
    G.wildlife?.syncFunctionalDecor();
    if (['barn', 'den', 'birdperch'].includes(furn)) G.wildlife?.rebuildTamed();
    if (count(this.itemId) <= 0) {
      this.itemId = null;
      this.rebuildGhost();
      G.ui?.refreshDecorBar();
    }
    return true;
  },

  pickupNearest() {
    const zone = G.inside ? 'house' : 'island';
    const list = G.state.placed[zone] || [];
    const px = G.state.pos.x, pz = G.state.pos.z;
    let bestIdx = -1, bestD = 3.0;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const d = Math.hypot(e.x - px, e.z - pz);
      if (d < bestD) { bestD = d; bestIdx = i; }
    }
    if (bestIdx < 0) {
      G.ui?.toast('Move closer to placed furniture to pick it up.');
      return false;
    }
    const [entry] = list.splice(bestIdx, 1);
    const obj = I.placedObjs[zone].get(entry.uid);
    if (obj) { obj.parent?.remove(obj); I.placedObjs[zone].delete(entry.uid); }
    const col = I.placedColliders[zone].get(entry.uid);
    if (col) { removeCollider(zone, col); I.placedColliders[zone].delete(entry.uid); }
    addItem('f_' + entry.furn, 1);
    G.audio?.sfx('pickup');
    G.wildlife?.syncFunctionalDecor();
    if (['barn', 'den', 'birdperch'].includes(entry.furn)) G.wildlife?.rebuildTamed();
    return true;
  },

  update() {
    if (!this.active || !I.ghost || !this.itemId) {
      if (I.ring) I.ring.visible = false;
      return;
    }
    const zone = G.inside ? 'house' : 'island';
    const step = zone === 'house' ? 0.5 : 1.0;
    if (!this.manualAim) {
      const px = G.state.pos.x + Math.sin(G.state.pos.rot) * 1.65;
      const pz = G.state.pos.z + Math.cos(G.state.pos.rot) * 1.65;
      this.targetX = Math.round(px / step) * step;
      this.targetZ = Math.round(pz / step) * step;
    }
    if (zone === 'house') {
      this.targetX = clamp(this.targetX, BOUNDS.x0 + 0.5, BOUNDS.x1 - 0.5);
      this.targetZ = clamp(this.targetZ, BOUNDS.z0 + 0.5, BOUNDS.z1 - 0.5);
    }
    const furn = ITEMS[this.itemId].furn;
    this.valid = this.canPlaceAt(zone, furn, this.targetX, this.targetZ, this.rot);
    I.ghost.position.set(this.targetX, 0.02, this.targetZ);
    I.ghostMat.color.set(this.valid ? '#7ef0b0' : '#ff7b8a');
    if (I.ring) {
      I.ring.visible = true;
      I.ring.position.set(this.targetX, 0.03, this.targetZ);
      I.ring.material = basic(this.valid ? '#7ef0b0' : '#ff7b8a', { opacity: 0.45 });
    }
  },
};

G.decor = decor;
