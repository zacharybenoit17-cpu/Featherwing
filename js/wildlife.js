import * as THREE from 'three';
import { G, clamp, angleLerp, shoreDist, groundY } from './util.js';
import { WILD_ANIMALS, BUGS, ITEMS } from './data.js';
import { buildWildAnimal, animateWildAnimal, buildBug, animateBug } from './models.js';
import { LOC, addInteract, removeInteract, resolve } from './world.js';
import { addItem, removeItem, count, dayKey, itemName, hourF } from './state.js';

const WILD_SPAWNS = [
  { id: 'w_bunny1', species: 'bunny', hx: -26, hz: 22 },
  { id: 'w_bunny2', species: 'bunny', hx: -12, hz: -8 },
  { id: 'w_goat1', species: 'goat', hx: -30, hz: 2 },
  { id: 'w_fox1', species: 'fox', hx: -28, hz: -24 },
  { id: 'w_fox2', species: 'fox', hx: 14, hz: -27 },
  { id: 'w_deer1', species: 'deer', hx: -4, hz: -26 },
  { id: 'w_owl1', species: 'owl', hx: 29, hz: -18 },
  { id: 'w_hedge1', species: 'hedgehog', hx: 26, hz: 22 },
];

const W = {
  group: null,
  wild: [],
  tamed: [],
  bugs: [],
  decorInteracts: [],
  gardenBugs: [],
};

function shelterCap() {
  const placed = [...(G.state?.placed?.island || []), ...(G.state?.placed?.house || [])];
  const shelters = placed.filter(e => ['barn', 'den', 'birdperch'].includes(e.furn)).length;
  return 2 + shelters * 3;
}

function unlockDecorRecipe(itemId, sourceLabel) {
  if (!itemId || !ITEMS[itemId]) return;
  const list = G.state.recipes.craft;
  if (!list.includes(itemId)) {
    list.push(itemId);
    G.ui?.toast(`🎁 ${sourceLabel} unlocked decor: ${ITEMS[itemId].name}!`);
    G.audio?.sfx('quest');
  }
}

function spawnBugEntity(id, cx, cz, extraGarden = false) {
  const m = buildBug(id);
  const bx = cx + (Math.random() - 0.5) * 6;
  const bz = cz + (Math.random() - 0.5) * 6;
  m.position.set(bx, 0.9, bz);
  W.group.add(m);

  const ent = {
    id,
    mesh: m,
    cx,
    cz,
    x: bx,
    z: bz,
    phase: Math.random() * Math.PI * 2,
    speed: 0.6 + Math.random() * 0.5,
    rad: 1.5 + Math.random() * 3.0,
    respawn: 0,
    extraGarden,
    interact: null,
  };
  ent.interact = addInteract({
    x: bx,
    z: bz,
    range: 1.85,
    prio: 1,
    label: () => {
      if (ent.respawn > 0 || !ent.mesh.visible) return null;
      const b = BUGS[ent.id];
      return `Catch ${b.name} (${G.ui?.selectedTool === 'net' ? '🕸️' : b.icon})`;
    },
    act: () => wildlife.catchBug(ent),
  });
  return ent;
}

export function initWildlife() {
  W.group = new THREE.Group();
  G.world.root.add(W.group);

  // Wild roaming animals
  for (const sp of WILD_SPAWNS) {
    const info = WILD_ANIMALS[sp.species];
    const m = buildWildAnimal(sp.species, 0.92);
    m.position.set(sp.hx, 0, sp.hz);
    W.group.add(m);
    const ent = {
      id: sp.id,
      species: sp.species,
      hx: sp.hx,
      hz: sp.hz,
      x: sp.hx,
      z: sp.hz,
      tx: sp.hx,
      tz: sp.hz,
      rot: Math.random() * Math.PI * 2,
      wait: 1 + Math.random() * 2,
      mesh: m,
      interact: null,
    };
    ent.interact = addInteract({
      x: sp.hx,
      z: sp.hz,
      range: 2.0,
      prio: 1,
      label: () => m.visible ? `Wild ${info.name} (${info.icon})` : null,
      act: () => {
        G.ui?.showTip('wild');
        G.ui?.openWildAnimal(ent);
      },
    });
    W.wild.push(ent);
  }

  // Natural butterflies & bumblebees around island flora and farm
  const bugSpecs = [
    ['bumblebee', LOC.field[0] + 5, LOC.field[1] + 4],
    ['bumblebee', LOC.field[0] + 2, LOC.field[1] + 2],
    ['bumblebee', LOC.pip[0] + 2, LOC.pip[1] + 3],
    ['monarch', -20, 19],
    ['monarch', -25, -14],
    ['swallowtail', -14, 4],
    ['swallowtail', 10, 14],
    ['swallowtail', -22, -20],
    ['moonwing', -4, -18],
    ['moonwing', 12, -16],
    ['starlightmoth', 2, -6],
    ['starlightmoth', 30, -3],
    ['bumblebee', 16, 13],
    ['monarch', -8, 25],
  ];
  for (const [id, cx, cz] of bugSpecs) W.bugs.push(spawnBugEntity(id, cx, cz, false));

  wildlife.rebuildTamed();
  wildlife.syncFunctionalDecor();
}

export const wildlife = {
  shelterCap,

  trustOf(wildId) {
    return G.state.wildTrust?.[wildId] || { pts: 0, petDay: '', feedDay: '' };
  },

  petWild(wildId) {
    const dk = dayKey();
    const tr = (G.state.wildTrust[wildId] ||= { pts: 0, petDay: '', feedDay: '' });
    if (tr.petDay === dk) return { ok: false, msg: 'Already petted today!' };
    tr.petDay = dk;
    tr.pts = Number((tr.pts + 0.5).toFixed(1));
    G.audio?.sfx('heart');
    return { ok: true, msg: '💛 They lean softly into your hand! (+0.5 trust)' };
  },

  feedWild(wildEnt, itemId) {
    const info = WILD_ANIMALS[wildEnt.species];
    if (count(itemId) <= 0) return { ok: false, msg: 'You do not have that treat!' };
    const dk = dayKey();
    const tr = (G.state.wildTrust[wildEnt.id] ||= { pts: 0, petDay: '', feedDay: '' });
    if (tr.feedDay === dk) return { ok: false, msg: 'Already fed today — come back tomorrow or pet them!' };
    removeItem(itemId, 1);
    tr.feedDay = dk;
    const gain = itemId === info.treat ? 1.5 : 1.0;
    tr.pts = Number((tr.pts + gain).toFixed(1));
    G.audio?.sfx('heart');
    return { ok: true, msg: `💚 ${info.name} loved the ${itemName(itemId)}! (+${gain} trust)` };
  },

  inviteWild(wildEnt) {
    const info = WILD_ANIMALS[wildEnt.species];
    const tr = this.trustOf(wildEnt.id);
    if (tr.pts < info.trustNeed) return { ok: false, msg: `Build ${info.trustNeed} trust hearts first!` };
    const cap = shelterCap();
    if (G.state.tamed.length >= cap) {
      return { ok: false, msg: `Farm companion spots full (${G.state.tamed.length}/${cap})! Craft & place a ${ITEMS['f_' + info.shelter].name} first.` };
    }
    const defNames = { bunny: 'Clover', goat: 'Biscuit', fox: 'Rusty', deer: 'Star', owl: 'Hoot', hedgehog: 'Bramble' };
    const nm = prompt(`Name your new ${info.name}:`, defNames[wildEnt.species] || info.name)?.trim() || info.name;
    G.state.tamed.push({
      id: G.state.uid++,
      species: wildEnt.species,
      name: nm,
      happy: 70,
      fedDay: '',
      petDay: '',
      drops: { [info.drop]: 1 },
    });
    G.state.almanac.animals[wildEnt.species] = true;
    G.state.wildTrust[wildEnt.id] = { pts: 0, petDay: '', feedDay: '' };
    unlockDecorRecipe(info.decorUnlock, info.name);
    wildEnt.mesh.visible = false;
    G.quests?.event('tame', 1);
    G.audio?.sfx('quest');
    this.rebuildTamed();
    return { ok: true, msg: `🏡 ${nm} joined your homestead!` };
  },

  rebuildTamed() {
    if (!W.group) return;
    for (const e of W.tamed) {
      W.group.remove(e.mesh);
      removeInteract(e.interact);
    }
    W.tamed = [];

    const anchors = [[-14, 18], [-22, 16], [-12, 22], [-18, 22]];
    (G.state.placed.island || []).forEach(p => {
      if (['barn', 'den', 'birdperch'].includes(p.furn)) anchors.push([p.x, p.z + 1.4]);
    });

    (G.state.tamed || []).forEach((t, idx) => {
      const a = anchors[idx % anchors.length];
      const sx = a[0] + ((idx % 3) - 1) * 1.1;
      const sz = a[1] + Math.floor(idx / 3) * 0.9;
      const m = buildWildAnimal(t.species, 0.9);
      m.position.set(sx, 0, sz);
      W.group.add(m);
      const ent = {
        species: t.species,
        data: t,
        mesh: m,
        ax: a[0],
        az: a[1],
        x: sx,
        z: sz,
        tx: sx,
        tz: sz,
        rot: Math.random() * Math.PI * 2,
        wait: 1 + Math.random() * 2,
        interact: null,
      };
      ent.interact = addInteract({
        x: sx,
        z: sz,
        range: 1.75,
        label: () => {
          const hasDrop = Object.values(t.drops || {}).some(v => v > 0);
          if (hasDrop) return `Collect & Pet ${t.name}`;
          const info = WILD_ANIMALS[t.species];
          const dk = dayKey();
          if (t.fedDay !== dk && (count(info.treat) > 0 || count(info.altTreat) > 0 || count('duckfeed') > 0)) return `Feed & Pet ${t.name}`;
          return `Pet ${t.name}`;
        },
        act: () => this.interactTamed(ent),
      });
      W.tamed.push(ent);
    });
  },

  interactTamed(ent) {
    const t = ent.data;
    const info = WILD_ANIMALS[t.species];
    const dk = dayKey();
    let msg = [];

    const dropEntries = Object.entries(t.drops || {}).filter(([, n]) => n > 0);
    if (dropEntries.length) {
      for (const [id, n] of dropEntries) addItem(id, n);
      t.drops = {};
      G.audio?.sfx('pickup');
      msg.push('Collected gifts');
    }

    if (t.fedDay !== dk) {
      if (count(info.treat) > 0) { removeItem(info.treat, 1); t.fedDay = dk; t.happy = clamp((t.happy || 60) + 20, 0, 100); msg.push(`Fed ${itemName(info.treat)}`); }
      else if (count(info.altTreat) > 0) { removeItem(info.altTreat, 1); t.fedDay = dk; t.happy = clamp((t.happy || 60) + 15, 0, 100); msg.push(`Fed ${itemName(info.altTreat)}`); }
      else if (count('duckfeed') > 0) { removeItem('duckfeed', 1); t.fedDay = dk; t.happy = clamp((t.happy || 60) + 12, 0, 100); msg.push('Fed treats'); }
    }

    if (t.petDay !== dk) {
      t.petDay = dk;
      t.happy = clamp((t.happy || 60) + 10, 0, 100);
    }

    G.audio?.sfx('heart');
    ent.wait = 2.5;
    G.ui?.toast(`${info.icon} ${t.name} (${t.happy}% happy)${msg.length ? ' · ' + msg.join(' & ') : ''}`);
  },

  collectAllTamedDrops() {
    let total = 0;
    for (const t of G.state.tamed || []) {
      for (const [id, n] of Object.entries(t.drops || {})) {
        if (n > 0) { addItem(id, n); total += n; }
      }
      t.drops = {};
    }
    if (total > 0) G.audio?.sfx('pickup');
    return total;
  },

  catchBug(ent) {
    if (ent.respawn > 0) return;
    const b = BUGS[ent.id];
    ent.respawn = 15;
    ent.mesh.visible = false;
    addItem('bug_' + ent.id, 1);
    G.state.almanac.bugs[ent.id] = true;
    unlockDecorRecipe(b.decorUnlock, b.name);
    G.quests?.event('bug', 1);
    G.ui?.showTip('bugs');
    G.audio?.sfx('pickup');
  },

  hasBeesNearFarm() {
    const cx = LOC.field[0] + LOC.field.w / 2, cz = LOC.field[1] + LOC.field.h / 2;
    return W.bugs.some(b => b.id === 'bumblebee' && b.respawn <= 0 && Math.hypot(b.x - cx, b.z - cz) < 20);
  },

  syncFunctionalDecor() {
    for (const it of W.decorInteracts) removeInteract(it);
    W.decorInteracts = [];
    for (const gb of W.gardenBugs) {
      W.group.remove(gb.mesh);
      removeInteract(gb.interact);
    }
    W.gardenBugs = [];

    if (!G.state) return;
    const dk = dayKey();
    for (const e of G.state.placed.island || []) {
      if (e.furn === 'beehive') {
        if (G.state.beehives[e.uid] === undefined) G.state.beehives[e.uid] = ''; // ready for 1st harvest!
        W.decorInteracts.push(addInteract({
          zone: 'island',
          x: e.x,
          z: e.z,
          range: 1.9,
          label: () => G.state.beehives[e.uid] === dk ? 'Beehive (Making Honey)' : 'Collect Honey (🍯)',
          act: () => {
            if (G.state.beehives[e.uid] === dk) {
              G.ui?.toast('🐝 The bees are busy making more honey for tomorrow!');
              return;
            }
            G.state.beehives[e.uid] = dk;
            addItem('honey', 1 + (Math.random() < 0.35 ? 1 : 0));
            G.audio?.sfx('pickup');
          },
        }));
      } else if (e.furn === 'butterflygarden') {
        W.gardenBugs.push(spawnBugEntity('swallowtail', e.x, e.z, true));
        W.gardenBugs.push(spawnBugEntity('monarch', e.x, e.z, true));
      } else if (e.furn === 'sewingtable') {
        W.decorInteracts.push(addInteract({
          zone: 'island',
          x: e.x,
          z: e.z,
          range: 1.9,
          label: () => 'Sewing Loom & Dyeing',
          act: () => { G.ui?.showTip('tailor'); G.ui?.openTailor('sew'); },
        }));
      }
    }
    for (const e of G.state.placed.house || []) {
      if (e.furn === 'sewingtable') {
        W.decorInteracts.push(addInteract({
          zone: 'house',
          x: e.x,
          z: e.z,
          range: 1.9,
          label: () => 'Sewing Loom & Dyeing',
          act: () => { G.ui?.showTip('tailor'); G.ui?.openTailor('sew'); },
        }));
      }
    }
  },

  onNewDay(dk) {
    let gifts = 0;
    for (const t of G.state.tamed || []) {
      const info = WILD_ANIMALS[t.species];
      if (!info) continue;
      t.drops ||= {};
      if (t.fedDay || (t.happy || 60) >= 40) {
        t.drops[info.drop] = (t.drops[info.drop] || 0) + 1;
        gifts++;
        if (info.extraDrop && (t.happy || 60) >= 75 && Math.random() < 0.4) {
          t.drops[info.extraDrop] = (t.drops[info.extraDrop] || 0) + 1;
        }
      }
      if (t.petDay !== dk && t.fedDay !== dk) t.happy = clamp((t.happy || 60) - 5, 25, 100);
    }
    if (gifts > 0) G.ui?.toast(`🐾 Your tamed companions left ${gifts} gift${gifts > 1 ? 's' : ''}!`);
  },

  update(dt, t) {
    if (G.inside) return;

    const updateAnimalList = (list, anchorRadius) => {
      for (const ent of list) {
        if (!ent.mesh.visible) continue;
        const dx = ent.tx - ent.x, dz = ent.tz - ent.z;
        const dist = Math.hypot(dx, dz);
        let moving = false;
        if (dist > 0.14) {
          moving = true;
          const sp = ent.species === 'fox' ? 2.1 : ent.species === 'deer' ? 1.9 : 1.35;
          const step = Math.min(dist, sp * dt);
          const [rx, rz] = resolve('island', ent.x + (dx / dist) * step, ent.z + (dz / dist) * step, 0.3);
          ent.x = rx; ent.z = rz;
          ent.rot = angleLerp(ent.rot, Math.atan2(dx, dz), clamp(dt * 8, 0, 1));
        } else {
          ent.wait -= dt;
          if (ent.wait <= 0) {
            ent.wait = 1.8 + Math.random() * 3.5;
            const ax = ent.ax ?? ent.hx, az = ent.az ?? ent.hz;
            const a = Math.random() * Math.PI * 2;
            const r = 0.8 + Math.random() * anchorRadius;
            const nx = ax + Math.cos(a) * r, nz = az + Math.sin(a) * r;
            if (shoreDist(nx, nz) < -4) { ent.tx = nx; ent.tz = nz; }
          }
        }
        ent.mesh.position.set(ent.x, groundY(ent.x, ent.z), ent.z);
        ent.mesh.rotation.y = ent.rot;
        ent.interact.x = ent.x;
        ent.interact.z = ent.z;
        animateWildAnimal(ent.mesh, dt, moving);
      }
    };

    updateAnimalList(W.wild, 5.5);
    updateAnimalList(W.tamed, 4.0);

    const h = hourF();
    const isNight = h >= 19 || h < 5.5;
    const netOut = G.ui?.selectedTool === 'net';

    for (const b of [...W.bugs, ...W.gardenBugs]) {
      if (b.respawn > 0) {
        b.respawn -= dt;
        if (b.respawn <= 0) b.mesh.visible = true;
        else continue;
      }
      const nightOnly = b.id === 'starlightmoth';
      b.mesh.visible = !nightOnly || isNight;
      if (!b.mesh.visible) continue;

      const ang = t * b.speed + b.phase;
      b.x = b.cx + Math.cos(ang) * b.rad + Math.sin(ang * 2.1) * 0.8;
      b.z = b.cz + Math.sin(ang * 0.9) * b.rad;
      const by = 0.75 + Math.sin(t * 2.4 + b.phase) * 0.28;
      b.mesh.position.set(b.x, by, b.z);
      b.mesh.rotation.y = -ang;
      b.interact.x = b.x;
      b.interact.z = b.z;
      b.interact.range = netOut ? 2.6 : 1.7;
      animateBug(b.mesh, t);
    }
  },
};

G.wildlife = wildlife;
