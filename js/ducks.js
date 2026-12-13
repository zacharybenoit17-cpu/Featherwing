import * as THREE from 'three';
import { G, mat, mesh, sph, clamp, angleLerp, shadowAll } from './util.js';
import { COOP_LEVELS, POND_LEVELS } from './data.js';
import { buildCoop, buildPond, buildDuck, buildChicken, animateDuck as importDuckAnim, animateChicken } from './models.js';
import { LOC, addCollider, removeCollider, addInteract, removeInteract } from './world.js';
import { addItem, removeItem, count, dayKey } from './state.js';

const D = {
  coopObj: null,
  pondObj: null,
  coopCol: null,
  pondCol: null,
  eggGroup: null,
  eggInteracts: [],
  duckGroup: null,
  entities: [],
  featherwing: null,
  fwInteract: null,
};

function clearStructColliders() {
  if (D.coopCol) { removeCollider('island', D.coopCol); D.coopCol = null; }
  if (D.pondCol) { removeCollider('island', D.pondCol); D.pondCol = null; }
}

function buildEggDrops() {
  if (!D.eggGroup) return;
  while (D.eggGroup.children.length) D.eggGroup.remove(D.eggGroup.children[0]);
  for (const it of D.eggInteracts) removeInteract(it);
  D.eggInteracts = [];

  const eggs = G.state.coop.eggs || {};
  const list = [];
  for (const [k, n] of Object.entries(eggs)) for (let i = 0; i < Math.min(n, 8); i++) list.push(k);
  if (!list.length) return;

  list.forEach((id, i) => {
    const x = LOC.coop[0] - 1.4 + (i % 4) * 0.85;
    const z = LOC.coop[1] + 2.3 + Math.floor(i / 4) * 0.65;
    let o;
    if (id === 'feather') {
      o = mesh(sph(0.1, 8, 6), mat('#fffaf2'), x, 0.08, z, { s: [0.5, 0.3, 1.8], r: [0, i * 0.8, 0] });
    } else {
      const isGold = id === 'goldegg' || id === 'goldchickenegg';
      const col = isGold ? '#ffd36b' : id === 'chickenegg' ? '#fae8d4' : '#fff8ec';
      const opts = isGold ? { glow: '#ffd36b', gi: 0.4, gn: 1.4 } : {};
      o = mesh(sph(0.14, 10, 8), mat(col, opts), x, 0.14, z, { s: [0.85, 1.15, 0.85] });
    }
    D.eggGroup.add(o);
  });

  D.eggInteracts.push(addInteract({
    x: LOC.coop[0] - 0.2,
    z: LOC.coop[1] + 2.5,
    range: 2.0,
    label: () => 'Collect eggs & feathers',
    act: () => ducks.collectEggs(),
  }));
}

export function initDucks() {
  D.eggGroup = new THREE.Group();
  D.duckGroup = new THREE.Group();
  G.world.root.add(D.eggGroup, D.duckGroup);

  addInteract({
    x: LOC.coop[0],
    z: LOC.coop[1] + 1.9,
    range: 2.2,
    prio: -1,
    label: () => 'Manage Coop & Ducks',
    act: () => G.ui.openDucks('coop'),
  });
  addInteract({
    x: LOC.pond[0],
    z: LOC.pond[1],
    range: 4.1,
    prio: -2,
    label: () => 'Duck Pond',
    act: () => G.ui.openDucks('pond'),
  });

  ducks.rebuildStructures();
  ducks.rebuildEntities();
}

export const ducks = {
  rebuildStructures() {
    if (!G.world?.root) return;
    clearStructColliders();
    if (D.coopObj) G.world.root.remove(D.coopObj);
    if (D.pondObj) G.world.root.remove(D.pondObj);

    const c = G.state.coop;
    const p = G.state.pond;
    D.coopObj = buildCoop(c.lvl, c.wall, c.roof);
    D.coopObj.position.set(LOC.coop[0], 0, LOC.coop[1]);
    G.world.root.add(D.coopObj);

    const sc = c.lvl === 1 ? 1 : c.lvl === 2 ? 1.35 : 1.7;
    D.coopCol = addCollider('island', { x: LOC.coop[0], z: LOC.coop[1], hw: 1.35 * sc, hd: 1.05 * sc });

    D.pondObj = buildPond(p.lvl, p.lilies);
    D.pondObj.position.set(LOC.pond[0], 0, LOC.pond[1]);
    G.world.root.add(D.pondObj);

    const pr = POND_LEVELS[p.lvl].r;
    D.pondCol = addCollider('island', { x: LOC.pond[0], z: LOC.pond[1], r: pr + 0.15 });

    buildEggDrops();
    this.syncFeatherwing();
  },

  rebuildEntities() {
    if (!D.duckGroup) return;
    for (const e of D.entities) {
      D.duckGroup.remove(e.mesh);
      removeInteract(e.interact);
    }
    D.entities = [];

    const Y = LOC.yard;
    const spawnBird = (bird, kind, idx) => {
      const m = kind === 'chicken' ? buildChicken(bird.color, 0.85) : buildDuck(bird.color, bird.acc || 'none', 0.85);
      const sx = clamp(LOC.coop[0] - 2 + (idx % 5) * 1.1, Y.x0 + 1, Y.x1 - 1);
      const sz = clamp(LOC.coop[1] + 2.4 + Math.floor(idx / 5) * 1.1, Y.z0 + 2, Y.z1 - 1);
      m.position.set(sx, 0, sz);
      m.rotation.y = Math.random() * Math.PI * 2;
      D.duckGroup.add(m);

      const ent = {
        kind,
        data: bird,
        mesh: m,
        x: sx,
        z: sz,
        tx: sx,
        tz: sz,
        wait: 0.5 + Math.random() * 2,
        rot: m.rotation.y,
        interact: null,
      };
      ent.interact = addInteract({
        x: sx,
        z: sz,
        range: 1.65,
        label: () => {
          const dk = dayKey();
          const hasFeed = count('duckfeed') > 0 || count('fairywheat') > 0;
          if (bird.fedDay !== dk && hasFeed) return `Feed ${bird.name}`;
          return `Pet ${bird.name}`;
        },
        act: () => this.interactDuck(ent),
      });
      D.entities.push(ent);
    };
    (G.state.ducks || []).forEach((d, idx) => spawnBird(d, 'duck', idx));
    (G.state.chickens || []).forEach((c, idx) => spawnBird(c, 'chicken', idx + (G.state.ducks?.length || 0)));
    this.syncFeatherwing();
  },

  syncFeatherwing() {
    if (!G.world?.root) return;
    if (G.state.treeRestored && !D.featherwing) {
      D.featherwing = buildDuck('golden', 'crown', 1.35, true);
      D.featherwing.position.set(0, 0.35, 3.2);
      G.world.root.add(D.featherwing);
      D.fwInteract = addInteract({
        x: 0,
        z: 3.2,
        range: 2.0,
        label: () => 'Featherwing Spirit',
        act: () => {
          const dk = dayKey();
          G.audio?.sfx('quack');
          if (G.state.fwGiftDay !== dk) {
            G.state.fwGiftDay = dk;
            addItem('fairydust', 2);
            addItem('feather', 1);
            G.ui?.toast('✨ Featherwing blesses you with Fairy Dust & a Soft Feather!');
          } else {
            G.ui?.toast('🦢✨ Featherwing trills happily over the glowing island.');
          }
        },
      });
    } else if (!G.state.treeRestored && D.featherwing) {
      G.world.root.remove(D.featherwing);
      D.featherwing = null;
      if (D.fwInteract) { removeInteract(D.fwInteract); D.fwInteract = null; }
    }
  },

  interactDuck(ent) {
    const d = ent.data;
    const dk = dayKey();
    let fedNow = false;

    if (d.fedDay !== dk) {
      if (count('duckfeed') > 0) { removeItem('duckfeed', 1); fedNow = true; }
      else if (count('fairywheat') > 0) { removeItem('fairywheat', 1); fedNow = true; }
      if (fedNow) {
        d.fedDay = dk;
        d.happy = clamp((d.happy || 50) + 18, 0, 100);
      }
    }

    if (d.petDay !== dk) {
      d.petDay = dk;
      d.happy = clamp((d.happy || 50) + 10, 0, 100);
    }

    G.audio?.sfx(ent.kind === 'chicken' ? 'click' : 'quack');
    G.ui?.showTip('poultry');
    ent.wait = 2.0;
    const msg = ent.kind === 'chicken'
      ? (fedNow ? `🌽💛 Fed & petted ${d.name}! (${d.happy}% happy)` : `🐔💛 ${d.name} clucks happily! (${d.happy}% happy)`)
      : (fedNow ? `🌽💛 Fed & petted ${d.name}! (${d.happy}% happy)` : `💛 ${d.name} quacks happily! (${d.happy}% happy)`);
    G.ui?.toast(msg);
  },

  feedAll() {
    const dk = dayKey();
    let fed = 0;
    for (const d of [...(G.state.ducks || []), ...(G.state.chickens || [])]) {
      if (d.fedDay === dk) continue;
      if (count('duckfeed') > 0) removeItem('duckfeed', 1);
      else if (count('fairywheat') > 0) removeItem('fairywheat', 1);
      else break;
      d.fedDay = dk;
      d.happy = clamp((d.happy || 50) + 18, 0, 100);
      fed++;
    }
    if (fed > 0) G.audio?.sfx('quack');
    return fed;
  },

  collectEggs() {
    const eggs = G.state.coop.eggs || {};
    let total = 0;
    for (const [id, n] of Object.entries(eggs)) {
      if (n > 0) {
        addItem(id, n);
        total += n;
      }
    }
    G.state.coop.eggs = {};
    buildEggDrops();
    if (total > 0) G.audio?.sfx('pickup');
    return total;
  },

  onNewDay(dk) {
    const st = G.state;
    const coop = st.coop;
    const pondBonus = POND_LEVELS[st.pond.lvl]?.happy || 0;
    const autoFeeder = !!COOP_LEVELS[coop.lvl]?.feeder;
    coop.eggs ||= {};

    let laid = 0;
    for (const d of st.ducks || []) {
      if (autoFeeder && d.fedDay !== dk && count('duckfeed') > 0) {
        removeItem('duckfeed', 1);
        d.fedDay = dk;
        d.happy = clamp((d.happy || 50) + 14, 0, 100);
      }
      const effHappy = clamp((d.happy || 50) + pondBonus, 0, 100);
      if (d.fedDay || effHappy >= 40) {
        const isGold = effHappy >= 85 && Math.random() < 0.25;
        const eggId = isGold ? 'goldegg' : 'duckegg';
        coop.eggs[eggId] = (coop.eggs[eggId] || 0) + 1;
        laid++;
        if (Math.random() < 0.45) coop.eggs.feather = (coop.eggs.feather || 0) + 1;
      }
      if (d.petDay !== dk && d.fedDay !== dk) d.happy = clamp((d.happy || 50) - 5, 20, 100);
    }
    for (const c of st.chickens || []) {
      if (autoFeeder && c.fedDay !== dk && count('duckfeed') > 0) {
        removeItem('duckfeed', 1);
        c.fedDay = dk;
        c.happy = clamp((c.happy || 50) + 14, 0, 100);
      }
      const effHappy = clamp((c.happy || 50), 0, 100);
      if (c.fedDay || effHappy >= 40) {
        const isGold = effHappy >= 85 && Math.random() < 0.22;
        const eggId = isGold ? 'goldchickenegg' : 'chickenegg';
        coop.eggs[eggId] = (coop.eggs[eggId] || 0) + 1;
        laid++;
        if (Math.random() < 0.35) coop.eggs.feather = (coop.eggs.feather || 0) + 1;
      }
      if (c.petDay !== dk && c.fedDay !== dk) c.happy = clamp((c.happy || 50) - 5, 20, 100);
    }
    buildEggDrops();
    if (laid > 0) G.ui?.toast(`🥚 Your birds laid ${laid} egg${laid > 1 ? 's' : ''}!`);
  },

  update(dt, t) {
    if (G.inside) return;
    const Y = LOC.yard;
    const pr = POND_LEVELS[G.state.pond.lvl].r;

    for (const ent of D.entities) {
      const dx = ent.tx - ent.x;
      const dz = ent.tz - ent.z;
      const dist = Math.hypot(dx, dz);
      let moving = false;

      if (dist > 0.12) {
        moving = true;
        const sp = 1.45;
        const step = Math.min(dist, sp * dt);
        ent.x += (dx / dist) * step;
        ent.z += (dz / dist) * step;
        ent.rot = angleLerp(ent.rot, Math.atan2(dx, dz), clamp(dt * 8, 0, 1));
      } else {
        ent.wait -= dt;
        if (ent.wait <= 0) {
          ent.wait = 1.5 + Math.random() * 3.5;
          if (ent.kind !== 'chicken' && Math.random() < 0.42) {
            const a = Math.random() * Math.PI * 2;
            const r = Math.random() * Math.max(0.6, pr * 0.68);
            ent.tx = LOC.pond[0] + Math.cos(a) * r;
            ent.tz = LOC.pond[1] + Math.sin(a) * r;
          } else {
            let tx = Y.x0 + 1 + Math.random() * (Y.x1 - Y.x0 - 2);
            let tz = LOC.coop[1] + 2.2 + Math.random() * (Y.z1 - LOC.coop[1] - 3);
            if (ent.kind === 'chicken' && Math.hypot(tx - LOC.pond[0], tz - LOC.pond[1]) < pr + 0.5) {
              tx = LOC.coop[0] + (Math.random() - 0.5) * 3;
              tz = LOC.coop[1] + 2.5 + Math.random() * 1.5;
            }
            ent.tx = tx;
            ent.tz = tz;
          }
          ent.mesh.userData.anim.peck = Math.random() < 0.5 ? 1 : 0;
        }
      }

      const inPond = ent.kind !== 'chicken' && Math.hypot(ent.x - LOC.pond[0], ent.z - LOC.pond[1]) < pr - 0.15;
      ent.mesh.position.set(ent.x, 0, ent.z);
      ent.mesh.rotation.y = ent.rot;
      ent.interact.x = ent.x;
      ent.interact.z = ent.z;
      shadowAll(ent.mesh, !inPond, false);
      if (ent.kind === 'chicken') animateChicken(ent.mesh, dt, moving);
      else importDuckAnim(ent.mesh, dt, moving, inPond);
    }

    if (D.featherwing) {
      const a = t * 0.45;
      const fx = Math.cos(a) * 4.2;
      const fz = -2 + Math.sin(a) * 4.2;
      D.featherwing.position.set(fx, 0.55 + Math.sin(t * 2.2) * 0.14, fz);
      D.featherwing.rotation.y = -a;
      if (D.fwInteract) { D.fwInteract.x = fx; D.fwInteract.z = fz; }
      importDuckAnim(D.featherwing, dt, true, false);
    }
  },
};

G.ducks = ducks;
