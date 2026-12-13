import * as THREE from 'three';
import { G, mat, basic, mesh, box, sph, clamp } from './util.js';
import { ITEMS, CROPS, CROP_HYBRIDS, FLOWER_BREED, breedKey } from './data.js';
import { buildCrop, buildFlower } from './models.js';
import { LOC, removeInteract } from './world.js';
import { addItem, removeItem, count, gameNow, seasonOf, weatherOf, dayKey } from './state.js';

const F = LOC.field;
const soilDryM = () => mat('#8a6848');
const soilWetM = () => mat('#593e28');

const tileMeshes = new Map();
let farmGroup = null;
let lastBreedCheck = 0;

function stageOf(tile) {
  if (!tile || !tile.kind) return -1;
  const p = clamp(tile.prog || 0, 0, 1);
  if (tile.kind === 'crop') return p >= 1 ? 3 : p >= 0.66 ? 2 : p >= 0.33 ? 1 : 0;
  return p >= 1 ? 2 : p >= 0.45 ? 1 : 0;
}

function rebuildTileMesh(key) {
  const existing = tileMeshes.get(key);
  if (existing) {
    farmGroup.remove(existing.grp);
    tileMeshes.delete(key);
  }
  const tile = G.state.farm[key];
  if (!tile || !tile.tilled) return;
  const [gx, gz] = key.split(',').map(Number);
  const cx = F.x0 + gx + 0.5;
  const cz = F.z0 + gz + 0.5;
  const grp = new THREE.Group();
  grp.position.set(cx, 0.02, cz);

  const soil = mesh(box(0.88, 0.05, 0.88), tile.watered ? soilWetM() : soilDryM(), 0, 0.025, 0, { cast: false, recv: true });
  grp.add(soil);

  const st = stageOf(tile);
  let plantObj = null;
  let ripeMark = null;
  if (tile.kind === 'crop') {
    plantObj = buildCrop(tile.id, st);
    plantObj.position.y = 0.05;
    grp.add(plantObj);
  } else if (tile.kind === 'flower') {
    plantObj = buildFlower(tile.species, tile.color, st);
    plantObj.position.y = 0.05;
    grp.add(plantObj);
  }

  if (tile.kind && tile.prog >= 1) {
    ripeMark = mesh(sph(0.08, 8, 6), basic('#fff5a8', { opacity: 0.9 }), 0, 0.85, 0, { cast: false });
    grp.add(ripeMark);
  }

  farmGroup.add(grp);
  tileMeshes.set(key, { grp, watered: !!tile.watered, st, ripe: !!(tile.kind && tile.prog >= 1), ripeMark });
}

export function initFarming(scene) {
  farmGroup = new THREE.Group();
  G.world.root.add(farmGroup);
  for (const key of Object.keys(G.state.farm)) rebuildTileMesh(key);
  if (!G.state.lastTick) G.state.lastTick = gameNow().getTime();
  farm.tick(true);
  void scene;
}

export const farm = {
  tileAt(x, z) {
    if (G.inside) return null;
    if (x < F.x0 || x >= F.x0 + F.w || z < F.z0 || z >= F.z0 + F.h) return null;
    const gx = Math.floor(x - F.x0);
    const gz = Math.floor(z - F.z0);
    return { gx, gz, key: `${gx},${gz}`, cx: F.x0 + gx + 0.5, cz: F.z0 + gz + 0.5 };
  },

  frontTile() {
    const p = G.state.pos;
    const tx = p.x + Math.sin(p.rot) * 0.95;
    const tz = p.z + Math.cos(p.rot) * 0.95;
    return this.tileAt(tx, tz) || this.tileAt(p.x, p.z);
  },

  promptForPlayer() {
    const t = this.frontTile();
    if (!t) return null;
    const tile = G.state.farm[t.key];
    const sel = G.ui?.selectedTool || 'hand';

    if (sel === 'shovel') return tile ? { label: 'Clear soil', tile: t } : null;
    if (sel === 'hoe') return !tile ? { label: 'Till soil', tile: t } : null;
    if (sel === 'water') return (tile && tile.kind && !tile.watered) ? { label: 'Water', tile: t } : null;
    if (ITEMS[sel]?.cat === 'seed') {
      if (!tile || !tile.kind) return { label: `Plant ${ITEMS[sel].name.replace(' Seeds', '')}`, tile: t };
    }
    if (tile?.kind && tile.prog >= 1) return { label: 'Harvest', tile: t };
    if (tile?.kind && !tile.watered) return { label: 'Water', tile: t };
    if (!tile) return { label: 'Till soil', tile: t };
    return { label: 'Check plant', tile: t };
  },

  actOnPlayerTile() {
    const t = this.frontTile();
    if (!t) return false;
    return this.actOnTile(t.gx, t.gz);
  },

  actOnTile(gx, gz) {
    if (gx < 0 || gx >= F.w || gz < 0 || gz >= F.h) return false;
    const key = `${gx},${gz}`;
    let tile = G.state.farm[key];
    const sel = G.ui?.selectedTool || 'hand';
    const rainNow = weatherOf() === 'rain';

    // Shovel clears tile
    if (sel === 'shovel') {
      if (!tile) return false;
      delete G.state.farm[key];
      rebuildTileMesh(key);
      G.audio?.sfx('till');
      return true;
    }

    // Harvest mature plant first if holding hand / hoe / water / non-shovel
    if (tile?.kind && tile.prog >= 1 && ITEMS[sel]?.cat !== 'seed') {
      this.harvestTile(key);
      return true;
    }

    // Plant seed if holding a seed and tile has no plant
    const selItem = ITEMS[sel];
    if (selItem?.cat === 'seed') {
      if (tile?.kind) {
        if (tile.prog >= 1) { this.harvestTile(key); return true; }
        G.ui?.toast('That plot already has a plant!');
        return false;
      }
      if (count(sel) <= 0) {
        G.ui?.toast('Out of those seeds!');
        G.ui?.selectTool('hand');
        return false;
      }
      if (selItem.crop) {
        const c = CROPS[selItem.crop];
        const s = seasonOf();
        if (!c.seasons.includes(s)) {
          G.ui?.toast(`🌸 ${c.name} grows in ${c.seasons.join(', ')}!`);
          G.audio?.sfx('error');
          return false;
        }
        G.state.farm[key] = { tilled: true, watered: tile?.watered || rainNow, kind: 'crop', id: selItem.crop, prog: 0, boosted: false };
      } else if (selItem.species) {
        G.state.farm[key] = { tilled: true, watered: tile?.watered || rainNow, kind: 'flower', species: selItem.species, color: selItem.color, prog: 0, boosted: false };
      }
      removeItem(sel, 1);
      rebuildTileMesh(key);
      G.audio?.sfx('plant');
      G.quests?.event('plant', 1);
      G.ui?.showTip('farming');
      if (count(sel) <= 0) G.ui?.selectTool('hand');
      return true;
    }

    // Watering
    if (sel === 'water' || (tile?.kind && !tile.watered && sel !== 'hoe')) {
      if (!tile) {
        G.ui?.toast('Till the soil first!');
        return false;
      }
      if (tile.watered) {
        G.ui?.toast('💧 Already watered!');
        return false;
      }
      tile.watered = true;
      if (tile.kind && !tile.boosted && tile.prog < 1) {
        tile.prog = Math.min(1, tile.prog + 0.18);
        tile.boosted = true;
      }
      rebuildTileMesh(key);
      G.audio?.sfx('water');
      return true;
    }

    // Tilling
    if (!tile) {
      G.state.farm[key] = { tilled: true, watered: rainNow };
      rebuildTileMesh(key);
      G.audio?.sfx('till');
      G.ui?.showTip('farming');
      return true;
    }

    if (tile.kind) {
      const pct = Math.min(100, Math.round((tile.prog || 0) * 100));
      const nm = tile.kind === 'crop' ? CROPS[tile.id].name : `${tile.color} ${tile.species}`;
      G.ui?.toast(`🌱 ${nm}: ${pct}% grown${tile.watered ? ' (watered)' : ''}`);
      return true;
    }
    G.ui?.toast('Select a seed from the hotbar below to plant here!');
    return false;
  },

  harvestTile(key) {
    const tile = G.state.farm[key];
    if (!tile || !tile.kind || tile.prog < 1) return;
    if (tile.kind === 'crop') {
      const c = CROPS[tile.id];
      const bonus = tile.watered && Math.random() < 0.25 ? 2 : 1;
      addItem(tile.id, bonus);
      G.state.almanac.crops[tile.id] = true;
      if (c.regrow) {
        tile.prog = 0.5;
        tile.watered = false;
        tile.boosted = false;
      } else {
        G.state.farm[key] = { tilled: true, watered: false };
      }
    } else if (tile.kind === 'flower') {
      const id = `flw_${tile.species}_${tile.color}`;
      addItem(id, 1);
      G.state.almanac.flowers[`${tile.species}_${tile.color}`] = true;
      G.state.farm[key] = { tilled: true, watered: false };
    }
    rebuildTileMesh(key);
    G.audio?.sfx('harvest');
    G.quests?.event('harvest', 1);
  },

  beeBoost() {
    const cx = F.x0 + F.w / 2, cz = F.z0 + F.h / 2;
    const hiveNear = (G.state?.placed?.island || []).some(e => e.furn === 'beehive' && Math.hypot(e.x - cx, e.z - cz) < 20);
    return hiveNear || !!G.wildlife?.hasBeesNearFarm();
  },

  tick(forceHybrids = false) {
    if (!G.state) return;
    const now = gameNow().getTime();
    const prev = G.state.lastTick || now;
    const elapsedMin = clamp((now - prev) / 60000, 0, 60 * 24 * 7);
    G.state.lastTick = now;

    const rain = weatherOf() === 'rain';
    const beeMult = this.beeBoost() ? 1.35 : 1.0;
    for (const [key, tile] of Object.entries(G.state.farm)) {
      if (!tile) continue;
      if (rain && tile.tilled && !tile.watered) tile.watered = true;
      if (tile.kind && tile.prog < 1) {
        const dur = tile.kind === 'crop' ? CROPS[tile.id].grow : 25;
        const rate = (tile.watered ? 2.0 : 1.0) * beeMult;
        tile.prog = Math.min(1, (tile.prog || 0) + (elapsedMin / dur) * rate);
      }
      const tm = tileMeshes.get(key);
      const st = stageOf(tile);
      const ripe = !!(tile.kind && tile.prog >= 1);
      if (!tm || tm.watered !== !!tile.watered || tm.st !== st || tm.ripe !== ripe) {
        rebuildTileMesh(key);
      }
    }

    if (forceHybrids || now - lastBreedCheck > 45000 || elapsedMin >= 5) {
      lastBreedCheck = now;
      if (elapsedMin >= 2 || forceHybrids) this.checkHybrids(elapsedMin >= 2 ? 1 : 0.35);
    }
  },

  checkHybrids(mult = 1) {
    const farmMap = G.state.farm;
    const beeMult = this.beeBoost() ? 1.4 : 1.0;
    let sprouted = 0;
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
    for (let gx = 0; gx < F.w; gx++) {
      for (let gz = 0; gz < F.h; gz++) {
        const key = `${gx},${gz}`;
        const tile = farmMap[key];
        if (!tile || !tile.tilled || tile.kind) continue;

        const flwNeighbors = [];
        const cropNeighbors = [];
        for (const [dx, dz] of dirs) {
          const nt = farmMap[`${gx + dx},${gz + dz}`];
          if (!nt || !nt.kind || (nt.prog || 0) < 0.5) continue;
          if (nt.kind === 'flower') flwNeighbors.push(nt);
          if (nt.kind === 'crop') cropNeighbors.push(nt);
        }

        // check flower pairs
        let did = false;
        for (let i = 0; i < flwNeighbors.length && !did; i++) {
          for (let j = i + 1; j < flwNeighbors.length && !did; j++) {
            const a = flwNeighbors[i], b = flwNeighbors[j];
            if (a.species !== b.species) continue;
            const outCol = FLOWER_BREED[breedKey(a.color, b.color)];
            if (!outCol) continue;
            const ch = 0.28 * mult * beeMult * ((a.watered && b.watered) ? 1.5 : 1);
            if (Math.random() < ch) {
              farmMap[key] = { tilled: true, watered: false, kind: 'flower', species: a.species, color: outCol, prog: 0.25, hybrid: true };
              G.state.almanac.flowers[`${a.species}_${outCol}`] = true;
              rebuildTileMesh(key);
              G.quests?.event('breed', 1);
              G.ui?.toast(`🌸 Hybrid sprouted: ${outCol} ${a.species}!`);
              sprouted++;
              did = true;
            }
          }
        }
        if (did) continue;

        // check crop pairs
        for (const [ca, cb, out] of CROP_HYBRIDS) {
          const ha = cropNeighbors.find(n => n.id === ca);
          const hb = cropNeighbors.find(n => n.id === cb);
          if (ha && hb) {
            const ch = 0.28 * mult * beeMult * ((ha.watered && hb.watered) ? 1.5 : 1);
            if (Math.random() < ch) {
              farmMap[key] = { tilled: true, watered: false, kind: 'crop', id: out, prog: 0.2, hybrid: true };
              G.state.almanac.crops[out] = true;
              rebuildTileMesh(key);
              G.quests?.event('breed', 1);
              G.ui?.toast(`✨ Hybrid crop sprouted: ${CROPS[out].name}!`);
              sprouted++;
              break;
            }
          }
        }
      }
    }
    return sprouted;
  },

  // ---------- foraging / trees / rocks / bushes ----------
  pickForage(spot, interact) {
    const dk = dayKey();
    if (G.state.forage.day !== dk) G.state.forage = { day: dk, taken: [] };
    if (G.state.forage.taken.includes(spot.id)) return;
    G.state.forage.taken.push(spot.id);
    if (spot.obj) spot.obj.parent?.remove(spot.obj);
    removeInteract(interact);
    addItem(spot.type, 1);
    G.audio?.sfx('pickup');
  },

  shakeTree(tree) {
    tree.shake = 0.55;
    G.audio?.sfx('shake');
    G.ui?.showTip('trees');
    const dk = dayKey();
    if (G.state.shaken.day !== dk) G.state.shaken = { day: dk, ids: [] };
    if (G.state.shaken.ids.includes(tree.id)) {
      G.ui?.toast('Nothing else fell from this tree today.');
      return;
    }
    G.state.shaken.ids.push(tree.id);
    if (tree.obj.userData.fruitGroup) tree.obj.userData.fruitGroup.visible = false;
    const winter = seasonOf() === 'winter';
    if (tree.kind === 'apple' && !winter) {
      addItem('apple', 1 + (Math.random() < 0.45 ? 1 : 0));
      addItem('wood', 1);
    } else if (tree.kind === 'peach' && !winter) {
      addItem('peach', 1 + (Math.random() < 0.45 ? 1 : 0));
      addItem('wood', 1);
    } else if (tree.kind === 'nut') {
      addItem('hazelnut', 2);
      addItem('wood', 1);
    } else if (tree.kind === 'glow') {
      addItem('fairydust', 1 + (Math.random() < 0.35 ? 1 : 0));
      addItem('wood', 1);
    } else {
      addItem('wood', 2 + Math.floor(Math.random() * 2));
    }
  },

  hitRock(rk) {
    G.audio?.sfx('rock');
    const dk = dayKey();
    if (G.state.rocks.day !== dk) G.state.rocks = { day: dk, hits: {} };
    const hits = G.state.rocks.hits[rk.id] || 0;
    if (hits >= 3) {
      G.ui?.toast('🪨 This rock is tapped out for today.');
      return;
    }
    G.state.rocks.hits[rk.id] = hits + 1;
    addItem('stone', 1 + (Math.random() < 0.35 ? 1 : 0));
    if (Math.random() < 0.32) addItem('clay', 1);
    if (Math.random() < 0.2) addItem('amethyst', 1);
    const h = gameNow().getHours();
    if ((h >= 20 || h < 5) && Math.random() < 0.16) addItem('moonstone', 1);
  },

  pickBush(b) {
    const dk = dayKey();
    if (G.state.shaken.day !== dk) G.state.shaken = { day: dk, ids: [] };
    if (G.state.shaken.ids.includes(b.id)) return;
    G.state.shaken.ids.push(b.id);
    b.full.visible = false;
    b.empty.visible = true;
    G.ui?.showTip('trees');
    if (b.kind === 'cotton') {
      addItem('cotton', 2);
      addItem('fiber', 1);
    } else if (b.kind === 'herb') {
      addItem('wildherb', 2);
    } else {
      addItem('wildberry', 1 + (Math.random() < 0.5 ? 1 : 0));
    }
    G.audio?.sfx('pickup');
  },

  update(dt, t) {
    for (const tr of G.world?.trees || []) {
      if (tr.shake > 0) {
        tr.shake = Math.max(0, tr.shake - dt);
        tr.obj.rotation.z = Math.sin(tr.shake * 42) * 0.08 * (tr.shake / 0.55);
      } else if (tr.obj.rotation.z !== 0) {
        tr.obj.rotation.z = 0;
      }
    }
    for (const [, tm] of tileMeshes) {
      if (tm.ripeMark) tm.ripeMark.position.y = 0.88 + Math.sin(t * 3.5) * 0.08;
    }
  },
};

G.farm = farm;
