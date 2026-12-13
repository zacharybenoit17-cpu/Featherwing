import * as THREE from 'three';
import { mat, basic, box, sph, cyl, cone, tor, capsule, mesh, geo, shadowAll, rng } from './util.js';
import { ITEMS, FURN, CROPS, FLOWER_COLORS, DUCK_COLORS, CHICKEN_COLORS, WILD_ANIMALS, BUGS } from './data.js';

export const SKIN = ['#ffe3d3', '#f9d2b8', '#eebf9c', '#d9a07a', '#b97d58', '#8f5b3c', '#6b412a', '#4a2c1c'];
export const HAIR_STYLES = ['Short', 'Bob', 'Long', 'Ponytail', 'Buns', 'Curly', 'Spiky'];
export const EYE_SHAPES = ['Round', 'Sparkle', 'Sleepy', 'Happy', 'Almond'];
export const HAIR_COLORS = ['#2b2230', '#4a3328', '#7a4f3a', '#b5773f', '#e8c477', '#f4e6c8', '#e98fa8', '#a98ae0', '#6fb3e0', '#7fd1b0', '#d9534f', '#f0f0f5'];
export const EYE_COLORS = ['#5a4a8a', '#3b6fb0', '#4f8f5a', '#7a4f3a', '#2b2230', '#c0508a', '#d9a03a', '#3fa8a0'];

const BODY_SCALE = [[0.86, 1, 0.84], [1, 1, 1], [1.2, 0.98, 1.12]];

function g(...children) { const gr = new THREE.Group(); for (const c of children) if (c) gr.add(c); return gr; }

// ============ Player / human character ============
export function buildCharacter(p, opts = {}) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const skin = mat(SKIN[p.skin] ?? SKIN[2]);
  const top = ITEMS[p.top] || { style: 'tee', color: '#9de0c8' };
  const bot = ITEMS[p.bottom] || { style: 'pants', color: '#6c86b8' };
  const shoe = ITEMS[p.shoes] || { style: 'sneakers', color: '#fbf1e1' };
  const topM = mat(top.color), botM = mat(bot.color), shoeM = mat(shoe.color);
  const bs = BODY_SCALE[p.body ?? 1];
  const fullDress = top.style === 'dress' || top.style === 'robe';
  const parts = {};

  // legs (pivot at hip)
  const legs = [];
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(0.11 * sx * bs[0], 0.5, 0);
    const legMat = (bot.style === 'pants' || top.style === 'overalls') ? (top.style === 'overalls' ? topM : botM) : skin;
    leg.add(mesh(capsule(0.085 * bs[0], 0.26), legMat, 0, -0.22, 0));
    if (bot.style === 'shorts' && top.style !== 'overalls') leg.add(mesh(capsule(0.1 * bs[0], 0.08), botM, 0, -0.08, 0));
    const sh = shoe.style === 'boots' ? mesh(capsule(0.1, 0.12), shoeM, 0, -0.38, 0.02, { s: [1, 1, 1.25] }) : mesh(sph(0.11, 12, 8), shoeM, 0, -0.44, 0.04, { s: [0.95, 0.6, 1.4] });
    leg.add(sh); body.add(leg); legs.push(leg);
  }
  parts.legs = legs;
  // torso
  const torso = new THREE.Group(); torso.position.y = 0.78; torso.scale.set(...bs); body.add(torso);
  torso.add(mesh(capsule(0.22, 0.26), topM, 0, 0, 0, { s: [1, 1, 0.82] }));
  if (top.style === 'sweater') torso.add(mesh(tor(0.13, 0.05, 8, 16), topM, 0, 0.27, 0, { r: [Math.PI / 2, 0, 0] }));
  if (top.style === 'hoodie') torso.add(mesh(tor(0.2, 0.08, 8, 16), topM, 0, 0.28, -0.08, { r: [Math.PI / 2.4, 0, 0] }));
  if (top.style === 'overalls') { torso.add(mesh(box(0.3, 0.2, 0.05), topM, 0, 0.05, 0.18)); torso.add(mesh(capsule(0.225, 0.1), mat('#fbf1e1'), 0, 0.14, 0, { s: [1, 0.7, 0.8] })); }
  if (top.style === 'dress') torso.add(mesh(cone(0.36, 0.5, 18), topM, 0, -0.38, 0));
  if (top.style === 'robe') { torso.add(mesh(cyl(0.2, 0.38, 0.75, 18), topM, 0, -0.42, 0)); torso.add(mesh(tor(0.16, 0.05, 8, 16), mat('#ffe08a'), 0, -0.08, 0, { r: [Math.PI / 2, 0, 0] })); }
  if (!fullDress && bot.style === 'skirt') torso.add(mesh(cone(0.33, 0.32, 18), botM, 0, -0.27, 0));
  if (!fullDress && top.style !== 'overalls' && bot.style !== 'skirt') torso.add(mesh(cyl(0.22, 0.23, 0.12, 16), botM, 0, -0.2, 0, { s: [1, 1, 0.82] }));
  // arms
  const arms = [];
  const longSleeve = ['sweater', 'hoodie', 'robe'].includes(top.style);
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(0.27 * sx * bs[0], 0.98, 0);
    arm.add(mesh(capsule(0.07, 0.26), longSleeve ? topM : skin, 0, -0.18, 0));
    if (!longSleeve && top.style !== 'overalls') arm.add(mesh(sph(0.09, 10, 8), topM, 0, -0.03, 0));
    arm.add(mesh(sph(0.075, 10, 8), skin, 0, -0.36, 0));
    arm.rotation.z = 0.12 * sx;
    body.add(arm); arms.push(arm);
  }
  parts.arms = arms;
  // head
  const head = new THREE.Group(); head.position.y = 1.38; body.add(head); parts.head = head;
  head.add(mesh(sph(0.42, 24, 18), skin, 0, 0, 0, { s: [1.04, 0.96, 0.96] }));
  if (opts.ears) for (const sx of [-1, 1]) head.add(mesh(cone(0.08, 0.3, 8), skin, 0.42 * sx, 0.06, 0, { r: [0, 0, -1.2 * sx] }));
  buildFace(head, p);
  buildHair(head, p);
  if (p.hat) buildHat(head, ITEMS[p.hat]);
  if (p.acc) buildAcc(root, body, head, ITEMS[p.acc], parts);
  shadowAll(root, true, false);
  root.userData.parts = parts;
  root.userData.anim = { t: Math.random() * 10 };
  return root;
}

function buildFace(head, p) {
  const ec = p.eyeColor || '#5a4a8a';
  const shape = p.eyes ?? 0;
  const black = basic('#2b2230'), white = basic('#ffffff'), iris = basic(ec);
  for (const sx of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(0.15 * sx, -0.02, 0.37); e.rotation.y = 0.35 * sx; head.add(e);
    if (shape === 3) { // happy arcs
      e.add(mesh(tor(0.06, 0.016, 6, 14, Math.PI), black, 0, -0.01, 0.02, { cast: false }));
    } else if (shape === 2) { // sleepy
      e.add(mesh(sph(0.065, 12, 8), iris, 0, -0.02, 0, { s: [1, 0.55, 0.4], cast: false }));
      e.add(mesh(tor(0.065, 0.014, 6, 14, Math.PI), black, 0, -0.01, 0.03, { r: [0, 0, Math.PI], cast: false }));
    } else {
      const sy = shape === 4 ? 0.75 : 1, sc = shape === 1 ? 1.2 : 1;
      e.add(mesh(sph(0.07 * sc, 14, 10), black, 0, 0, 0, { s: [0.85, 1.15 * sy, 0.4], cast: false }));
      e.add(mesh(sph(0.05 * sc, 14, 10), iris, 0, -0.012, 0.02, { s: [0.85, 1.1 * sy, 0.4], cast: false }));
      e.add(mesh(sph(0.018 * sc, 8, 6), white, 0.02, 0.03, 0.04, { cast: false }));
      if (shape === 1) e.add(mesh(sph(0.012, 8, 6), white, -0.02, -0.03, 0.04, { cast: false }));
      if (shape === 4) e.add(mesh(box(0.13, 0.015, 0.02), black, 0, 0.06, 0.02, { r: [0, 0, -0.25 * sx], cast: false }));
    }
    head.add(mesh(sph(0.055, 10, 8), basic('#ff9fb4', { opacity: 0.55 }), 0.24 * sx, -0.13, 0.32, { s: [1, 0.6, 0.3], cast: false }));
  }
  head.add(mesh(tor(0.035, 0.011, 6, 12, Math.PI), basic('#8a3f4a'), 0, -0.14, 0.4, { r: [0, 0, Math.PI], cast: false }));
}

function buildHair(head, p) {
  const hm = mat(p.hairColor || '#7a4f3a');
  const st = p.hair ?? 0;
  const capG = geo('haircap', () => new THREE.SphereGeometry(0.455, 24, 16, 0, Math.PI * 2, 0, 1.85));
  const capM = mesh(capG, hm, 0, 0.03, -0.02, { r: [-0.45, 0, 0] }); head.add(capM);
  // bangs
  head.add(mesh(sph(0.3, 16, 10), hm, 0, 0.24, 0.2, { s: [1.25, 0.45, 0.7], r: [0.3, 0, 0] }));
  if (st === 1) { for (const sx of [-1, 1]) head.add(mesh(sph(0.2, 12, 10), hm, 0.33 * sx, -0.1, -0.04, { s: [0.6, 1.1, 1] })); }
  if (st === 2) { head.add(mesh(capsule(0.3, 0.45), hm, 0, -0.38, -0.2, { s: [1.2, 1, 0.6] })); for (const sx of [-1, 1]) head.add(mesh(capsule(0.1, 0.4), hm, 0.36 * sx, -0.3, 0)); }
  if (st === 3) { const t = mesh(capsule(0.11, 0.38), hm, 0, -0.05, -0.5, { r: [0.6, 0, 0] }); head.add(t); head.add(mesh(sph(0.08), mat('#ff8fb0'), 0, 0.12, -0.44)); }
  if (st === 4) { for (const sx of [-1, 1]) head.add(mesh(sph(0.16, 14, 10), hm, 0.26 * sx, 0.36, -0.08)); }
  if (st === 5) { const r = rng(5); for (let i = 0; i < 18; i++) { const a = r() * Math.PI * 2, b = r() * 1.3; head.add(mesh(sph(0.14, 10, 8), hm, Math.sin(a) * Math.sin(b) * 0.45, Math.cos(b) * 0.42 + 0.02, Math.cos(a) * Math.sin(b) * 0.42 - 0.08)); } }
  if (st === 6) { for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; head.add(mesh(cone(0.1, 0.32, 8), hm, Math.sin(a) * 0.25, 0.42, Math.cos(a) * 0.22 - 0.05, { r: [Math.cos(a) * 0.6, 0, -Math.sin(a) * 0.6] })); } }
}

function buildHat(head, it) {
  if (!it) return; const m = mat(it.color);
  const h = new THREE.Group(); h.position.y = 0.3; head.add(h);
  switch (it.style) {
    case 'beret': h.add(mesh(sph(0.42, 16, 10), m, 0.05, 0.08, -0.02, { s: [1.1, 0.35, 1.1], r: [0, 0, -0.2] })); h.add(mesh(cyl(0.02, 0.02, 0.08), m, 0.05, 0.25, 0)); break;
    case 'witch': h.add(mesh(cyl(0.62, 0.62, 0.04, 24), m, 0, 0.05, 0)); { const c = mesh(cone(0.3, 0.75, 18), m, 0, 0.42, -0.05, { r: [-0.25, 0, 0.1] }); h.add(c); } h.add(mesh(cyl(0.31, 0.31, 0.08, 18), mat('#ffe08a'), 0, 0.1, 0)); break;
    case 'flowercrown': h.add(mesh(tor(0.36, 0.04, 6, 24), mat('#7cc46a'), 0, 0.02, 0, { r: [Math.PI / 2, 0, 0] })); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; h.add(mesh(sph(0.075, 8, 6), mat(i % 2 ? it.color : '#fffaf2'), Math.cos(a) * 0.36, 0.04, Math.sin(a) * 0.36)); } break;
    case 'cap': h.add(mesh(sph(0.44, 16, 10, ), m, 0, 0.02, 0, { s: [1, 0.55, 1] })); h.add(mesh(box(0.42, 0.03, 0.3), m, 0, -0.04, 0.42)); break;
    case 'feather': h.add(mesh(cyl(0.3, 0.36, 0.22, 18), m, 0, 0.1, 0)); h.add(mesh(cyl(0.5, 0.5, 0.03, 20), m, 0, 0, 0)); h.add(mesh(sph(0.1, 8, 6), mat('#f5c96a'), 0.25, 0.32, -0.1, { s: [0.4, 2.4, 0.6], r: [0, 0, -0.5] })); break;
    case 'mushroom': h.add(mesh(sph(0.55, 18, 12, ), m, 0, 0.05, 0, { s: [1, 0.55, 1] })); for (let i = 0; i < 6; i++) { const a = i * 1.1; h.add(mesh(sph(0.07, 8, 6), mat('#fffaf2'), Math.cos(a) * 0.35, 0.2, Math.sin(a) * 0.35)); } break;
    case 'beanie': h.add(mesh(sph(0.46, 16, 10), m, 0, -0.05, -0.02, { s: [1, 0.7, 1] })); h.add(mesh(sph(0.11, 10, 8), mat('#fffaf2'), 0, 0.3, 0)); break;
  }
}

function buildAcc(root, body, head, it, parts) {
  if (!it) return; const m = mat(it.color);
  switch (it.style) {
    case 'glasses': for (const sx of [-1, 1]) head.add(mesh(tor(0.09, 0.015, 6, 16), basic('#3a3040'), 0.15 * sx, -0.02, 0.42)); head.add(mesh(box(0.08, 0.015, 0.015), basic('#3a3040'), 0, 0, 0.43)); break;
    case 'backpack': body.add(mesh(box(0.38, 0.4, 0.2), m, 0, 0.82, -0.26)); body.add(mesh(box(0.3, 0.14, 0.06), m, 0, 0.72, -0.38)); break;
    case 'satchel': body.add(mesh(box(0.22, 0.18, 0.1), m, 0.3, 0.6, 0.05)); body.add(mesh(tor(0.32, 0.02, 6, 20), m, 0.02, 0.85, 0, { r: [0, Math.PI / 2, 0.7] })); break;
    case 'scarf': body.add(mesh(tor(0.17, 0.07, 8, 18), m, 0, 1.04, 0, { r: [Math.PI / 2, 0, 0] })); body.add(mesh(box(0.1, 0.28, 0.05), m, 0.1, 0.9, 0.18, { r: [0.1, 0, 0.15] })); break;
    case 'wings': {
      const wm = mat(it.color, { opacity: 0.6, glow: it.color, gi: 0.35, gn: 1.1, side: THREE.DoubleSide });
      const wg = new THREE.Group(); wg.position.set(0, 0.92, -0.2); body.add(wg); parts.wings = [];
      for (const sx of [-1, 1]) {
        const w = new THREE.Group(); w.rotation.y = sx * 0.4; wg.add(w);
        w.add(mesh(geo('wingup', () => new THREE.CircleGeometry(0.3, 16)), wm, 0.3 * sx, 0.15, 0, { s: [1, 1.5, 1], r: [0, 0, sx * 0.5], cast: false }));
        w.add(mesh(geo('wingup', () => new THREE.CircleGeometry(0.3, 16)), wm, 0.22 * sx, -0.18, 0, { s: [0.7, 1, 1], r: [0, 0, -sx * 0.6], cast: false }));
        parts.wings.push(w);
      }
    } break;
  }
}

export function animateCharacter(ch, dt, speed, opts = {}) {
  const a = ch.userData.anim, p = ch.userData.parts; if (!p) return;
  a.t += dt * (speed > 0.1 ? 9 * Math.min(speed / 5, 1.4) : 2);
  const sw = speed > 0.1 ? Math.sin(a.t) * 0.7 : 0;
  a.sw = (a.sw ?? 0) + (sw - (a.sw ?? 0)) * Math.min(1, dt * 12);
  if (p.legs) { p.legs[0].rotation.x = a.sw; p.legs[1].rotation.x = -a.sw; }
  if (p.arms) { p.arms[0].rotation.x = -a.sw * 0.8; p.arms[1].rotation.x = a.sw * 0.8; if (opts.wave) { p.arms[1].rotation.z = -2.6 + Math.sin(a.t * 3) * 0.3; } else p.arms[1].rotation.z = 0.12; }
  const body = ch.children[0];
  if (body) body.position.y = speed > 0.1 ? Math.abs(Math.sin(a.t)) * 0.06 : Math.sin(a.t) * 0.012;
  if (p.wings) { const f = Math.sin(performance.now() * 0.02) * 0.35; p.wings[0].rotation.y = -0.4 - f; p.wings[1].rotation.y = 0.4 + f; }
  if (p.head && opts.nod) p.head.rotation.x = Math.sin(a.t * 2) * 0.08;
}

// ============ Villagers ============
export function buildVillager(id) {
  let ch;
  if (id === 'juniper') ch = buildCharacter({ body: 1, skin: 3, eyes: 1, eyeColor: '#4f8f5a', hair: 4, hairColor: '#b5773f', top: 'c_top_dress_rose', bottom: 'c_bottom_skirt_cream', shoes: 'c_shoes_slippers_brown', hat: '', acc: '' });
  else if (id === 'sable') ch = buildCharacter({ body: 0, skin: 5, eyes: 4, eyeColor: '#c0508a', hair: 2, hairColor: '#2b2230', top: 'c_top_robe_plum', bottom: 'c_bottom_pants_charcoal', shoes: 'c_shoes_boots_charcoal', hat: 'c_hat_witch_plum', acc: 'c_acc_glasses_charcoal' });
  else if (id === 'pip') { ch = buildCharacter({ body: 0, skin: 0, eyes: 1, eyeColor: '#3fa8a0', hair: 6, hairColor: '#7fd1b0', top: 'c_top_dress_mint', bottom: 'c_bottom_shorts_mint', shoes: 'c_shoes_slippers_forest', hat: 'c_hat_flowercrown_rose', acc: 'c_acc_wings_mint' }, { ears: true }); ch.scale.setScalar(0.62); ch.userData.float = 0.7; }
  else if (id === 'bramble') ch = buildBramble();
  if (id === 'juniper') { // apron
    const body = ch.children[0]; body.add(mesh(box(0.34, 0.5, 0.04), mat('#fffaf2'), 0, 0.62, 0.22));
  }
  ch.userData.vid = id;
  return ch;
}
function buildBramble() {
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const bark = mat('#8a6a4a'), moss = mat('#7fae5a'), dark = mat('#6a4f36');
  const parts = { legs: [], arms: [] };
  for (const sx of [-1, 1]) { const l = new THREE.Group(); l.position.set(0.22 * sx, 0.6, 0); l.add(mesh(cyl(0.14, 0.2, 0.6, 8), dark, 0, -0.3, 0)); l.add(mesh(sph(0.2, 8, 6), dark, 0, -0.58, 0.05, { s: [1, 0.5, 1.3] })); body.add(l); parts.legs.push(l); }
  body.add(mesh(cyl(0.42, 0.5, 1.3, 10), bark, 0, 1.2, 0));
  body.add(mesh(sph(0.55, 12, 10), moss, 0, 1.95, 0, { s: [1.15, 0.7, 1.1] }));
  for (let i = 0; i < 6; i++) { const a = i * 1.05; body.add(mesh(sph(0.22, 8, 6), moss, Math.cos(a) * 0.45, 1.75 + (i % 2) * 0.1, Math.sin(a) * 0.4)); }
  for (const sx of [-1, 1]) {
    const br = new THREE.Group(); br.position.set(0.28 * sx, 2.15, 0); br.rotation.z = -0.5 * sx; body.add(br);
    br.add(mesh(cyl(0.04, 0.07, 0.7, 6), dark, 0, 0.35, 0));
    br.add(mesh(cyl(0.03, 0.04, 0.35, 6), dark, 0.12 * sx, 0.55, 0, { r: [0, 0, -0.8 * sx] }));
    br.add(mesh(sph(0.1, 8, 6), mat('#ffb3d1'), 0.22 * sx, 0.7, 0));
  }
  const eyeM = mat('#e8ffb0', { emissive: '#d8ff8a', ei: 1.2 });
  for (const sx of [-1, 1]) body.add(mesh(sph(0.07, 10, 8), eyeM, 0.17 * sx, 1.55, 0.43, { s: [1, 1.3, 0.5] }));
  body.add(mesh(box(0.3, 0.05, 0.05), dark, 0, 1.36, 0.45));
  for (const sx of [-1, 1]) { const a = new THREE.Group(); a.position.set(0.48 * sx, 1.6, 0); a.add(mesh(cyl(0.06, 0.1, 0.8, 6), dark, 0, -0.4, 0)); a.add(mesh(sph(0.12, 8, 6), moss, 0, -0.82, 0)); a.rotation.z = 0.2 * sx; body.add(a); parts.arms.push(a); }
  body.add(mesh(cyl(0.05, 0.06, 0.12, 8), mat('#fffaf2'), 0.35, 1.55, 0.25)); body.add(mesh(sph(0.1, 10, 6), mat('#ff7f8f'), 0.35, 1.63, 0.25, { s: [1, 0.5, 1] }));
  shadowAll(root);
  root.userData.parts = parts; root.userData.anim = { t: 0 };
  root.scale.setScalar(0.95);
  return root;
}

// ============ Ducks ============
export function buildDuck(color = 'white', acc = 'none', scale = 1, glow = false) {
  const c = DUCK_COLORS[color] || DUCK_COLORS.white;
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const o = glow ? { glow: '#bff7ff', gi: 0.6, gn: 1.5 } : {};
  const bm = mat(glow ? '#e8fbff' : c.body, o), hm = mat(glow ? '#e8fbff' : c.head, o), wm = mat(glow ? '#bfe8ff' : c.wing, o);
  const orange = mat('#ffa64d');
  body.add(mesh(sph(0.32, 16, 12), bm, 0, 0.32, 0, { s: [0.95, 0.8, 1.25] }));
  body.add(mesh(cone(0.14, 0.25, 8), bm, 0, 0.42, -0.42, { r: [-2.2, 0, 0] }));
  const head = new THREE.Group(); head.position.set(0, 0.68, 0.26); body.add(head);
  head.add(mesh(sph(0.2, 14, 10), hm));
  if (color === 'mallard') body.add(mesh(tor(0.13, 0.03, 6, 14), mat('#fbf8f2'), 0, 0.53, 0.24, { r: [Math.PI / 2 - 0.4, 0, 0] }));
  if (color === 'golden') head.add(mesh(cone(0.06, 0.2, 6), mat('#ffb84d'), 0, 0.22, -0.02, { r: [-0.4, 0, 0] }));
  head.add(mesh(sph(0.1, 10, 8), orange, 0, -0.04, 0.2, { s: [1, 0.45, 1.3] }));
  for (const sx of [-1, 1]) { head.add(mesh(sph(0.035, 8, 6), basic('#2b2230'), 0.11 * sx, 0.05, 0.14)); head.add(mesh(sph(0.012, 6, 4), basic('#fff'), 0.115 * sx, 0.065, 0.165)); head.add(mesh(sph(0.03, 8, 6), basic('#ff9fb4', { opacity: 0.5 }), 0.15 * sx, -0.02, 0.1)); }
  const wings = [];
  for (const sx of [-1, 1]) { const w = mesh(sph(0.2, 10, 8), wm, 0.26 * sx, 0.36, -0.04, { s: [0.35, 0.65, 1.1] }); body.add(w); wings.push(w); }
  const feet = [];
  for (const sx of [-1, 1]) { const f = mesh(box(0.1, 0.03, 0.14), orange, 0.11 * sx, 0.02, 0.05); root.add(f); feet.push(f); }
  // accessories
  if (acc === 'bow') { head.add(mesh(sph(0.06, 8, 6), mat('#ff6f9f'), -0.07, 0.17, 0, { s: [1.4, 0.8, 0.6], r: [0, 0, 0.4] })); head.add(mesh(sph(0.06, 8, 6), mat('#ff6f9f'), 0.07, 0.17, 0, { s: [1.4, 0.8, 0.6], r: [0, 0, -0.4] })); }
  if (acc === 'flower') { for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; head.add(mesh(sph(0.035, 6, 4), mat('#fffaf2'), 0.12 + Math.cos(a) * 0.05, 0.15 + Math.sin(a) * 0.05, 0.02)); } head.add(mesh(sph(0.03, 6, 4), mat('#ffd84d'), 0.12, 0.15, 0.04)); }
  if (acc === 'tophat') { head.add(mesh(cyl(0.12, 0.12, 0.015, 14), mat('#2b2230'), 0, 0.18, 0)); head.add(mesh(cyl(0.075, 0.075, 0.16, 14), mat('#2b2230'), 0, 0.26, 0)); head.add(mesh(cyl(0.077, 0.077, 0.03, 14), mat('#ff6f9f'), 0, 0.2, 0)); }
  if (acc === 'scarf') { body.add(mesh(tor(0.14, 0.045, 6, 14), mat('#ff8f7a'), 0, 0.55, 0.2, { r: [Math.PI / 2 - 0.4, 0, 0] })); }
  if (acc === 'crown') { head.add(mesh(cyl(0.09, 0.08, 0.08, 6, ), mat('#ffd36b', { glow: '#ffd36b', gi: 0.3, gn: 1 }), 0, 0.22, 0)); }
  shadowAll(root);
  root.scale.setScalar(scale);
  root.userData.parts = { head, wings, feet, body }; root.userData.anim = { t: Math.random() * 10 };
  return root;
}
export function animateDuck(d, dt, moving, swimming) {
  const a = d.userData.anim, p = d.userData.parts;
  a.t += dt * (moving ? 12 : 3);
  p.body.rotation.z = moving ? Math.sin(a.t) * 0.12 : 0;
  p.body.position.y = swimming ? -0.18 + Math.sin(a.t * 0.5) * 0.02 : 0;
  p.feet.forEach((f, i) => { f.visible = !swimming; f.position.z = 0.05 + (moving ? Math.sin(a.t + i * Math.PI) * 0.06 : 0); });
  p.head.rotation.x = moving ? 0 : Math.max(0, Math.sin(a.t * 0.4)) * 0.6 * (a.peck || 0);
}

// ============ Crops & flowers ============
const leafM = () => mat('#7cc46a'), leafDark = () => mat('#5fa858');
export function buildCrop(id, stage) {
  const c = CROPS[id]; const gr = new THREE.Group();
  const pm = mat(c.color, c.glow ? { glow: c.color, gi: 0.25, gn: 1.4 } : {});
  if (stage === 0) { gr.add(mesh(sph(0.08, 8, 6), leafM(), -0.06, 0.06, 0, { s: [1, 0.4, 1.6], r: [0, 0, 0.5] })); gr.add(mesh(sph(0.08, 8, 6), leafM(), 0.06, 0.06, 0, { s: [1, 0.4, 1.6], r: [0, 0, -0.5] })); return shadowAll(gr); }
  const s = stage === 1 ? 0.55 : stage === 2 ? 0.8 : 1;
  if (c.shape === 'root') {
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; gr.add(mesh(sph(0.12, 8, 6), i % 2 ? leafM() : leafDark(), Math.cos(a) * 0.1 * s, 0.25 * s, Math.sin(a) * 0.1 * s, { s: [0.5 * s, 1.6 * s, 0.9 * s], r: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5] })); }
    if (stage === 3) gr.add(mesh(sph(0.17, 12, 10), pm, 0, 0.06, 0, { s: [1, 0.8, 1] }));
  } else if (c.shape === 'stalk') {
    for (let i = 0; i < 5; i++) { const x = (i % 3 - 1) * 0.12, z = (i < 3 ? -0.06 : 0.08); gr.add(mesh(cyl(0.02, 0.03, 0.7 * s, 5), leafM(), x, 0.35 * s, z)); if (stage >= 2) gr.add(mesh(capsule(0.045, 0.16 * s), stage === 3 ? pm : leafDark(), x, 0.72 * s, z)); }
  } else if (c.shape === 'bush') {
    gr.add(mesh(sph(0.3, 10, 8), leafDark(), 0, 0.28 * s, 0, { s: [s, s * 0.9, s] }));
    gr.add(mesh(sph(0.22, 10, 8), leafM(), 0.12 * s, 0.4 * s, 0.1 * s, { s }));
    if (stage === 3) { for (let i = 0; i < 7; i++) { const a = i * 0.9; gr.add(mesh(sph(0.065, 8, 6), pm, Math.cos(a) * 0.28, 0.3 + (i % 3) * 0.1, Math.sin(a) * 0.28)); } }
  } else { // melon
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4; gr.add(mesh(sph(0.16, 8, 6), leafM(), Math.cos(a) * 0.25 * s, 0.08, Math.sin(a) * 0.25 * s, { s: [1.2 * s, 0.35, 1.2 * s] })); }
    if (stage >= 2) gr.add(mesh(sph(stage === 3 ? 0.3 : 0.14, 14, 10), stage === 3 ? pm : leafDark(), 0, stage === 3 ? 0.24 : 0.12, 0, { s: [1.1, 0.9, 1] }));
  }
  return shadowAll(gr);
}
export function buildFlower(species, color, stage) {
  const gr = new THREE.Group(); const hex = FLOWER_COLORS[color] || '#fff';
  const rare = ['starlit', 'aurora', 'midnight'].includes(color);
  const pm = mat(hex, (species === 'moonlily' || rare) ? { glow: hex, gi: 0.3, gn: 1.5 } : {});
  if (stage === 0) { gr.add(mesh(sph(0.07, 8, 6), leafM(), 0, 0.06, 0, { s: [1, 0.5, 1.5] })); return shadowAll(gr); }
  const h = stage === 1 ? 0.3 : 0.45;
  for (let k = 0; k < 3; k++) {
    const st = new THREE.Group(); const a = k * 2.1; st.position.set(Math.cos(a) * 0.13, 0, Math.sin(a) * 0.13); gr.add(st);
    const hh = h * (0.85 + k * 0.1);
    st.add(mesh(cyl(0.015, 0.02, hh, 5), leafDark(), 0, hh / 2, 0));
    st.add(mesh(sph(0.06, 8, 6), leafM(), 0.05, hh * 0.4, 0, { s: [1.4, 0.4, 0.8], r: [0, a, 0.4] }));
    if (stage === 1) { st.add(mesh(sph(0.045, 8, 6), leafM(), 0, hh + 0.03, 0, { s: [1, 1.4, 1] })); continue; }
    if (species === 'rose') { st.add(mesh(sph(0.085, 10, 8), pm, 0, hh + 0.05, 0)); for (let i = 0; i < 5; i++) { const b = i / 5 * Math.PI * 2; st.add(mesh(sph(0.055, 8, 6), pm, Math.cos(b) * 0.07, hh + 0.03, Math.sin(b) * 0.07, { s: [1, 0.7, 1] })); } }
    else if (species === 'tulip') { st.add(mesh(cyl(0.08, 0.05, 0.13, 8, ), pm, 0, hh + 0.06, 0)); st.add(mesh(sph(0.05, 8, 6), pm, 0, hh + 0.01, 0)); }
    else { for (let i = 0; i < 6; i++) { const b = i / 6 * Math.PI * 2; st.add(mesh(sph(0.06, 8, 6), pm, Math.cos(b) * 0.08, hh + 0.02, Math.sin(b) * 0.08, { s: [1.5, 0.3, 0.7], r: [0, -b, 0.3] })); } st.add(mesh(sph(0.035, 8, 6), mat('#fff2a8', { glow: '#fff2a8', gi: 0.4, gn: 1.4 }), 0, hh + 0.05, 0)); }
  }
  return shadowAll(gr);
}

// ============ Trees, rocks, nature ============
export const LEAF_COLORS = {
  spring: ['#9fd88a', '#ffc4dc', '#8fd0a0'], summer: ['#6cc35a', '#58b06a', '#7fd070'],
  autumn: ['#f0a94f', '#e8794f', '#f5cf5a'], winter: ['#d8ece6', '#c8e0f0', '#b8d8c8'],
};
export function buildTree(kind, r, season) {
  const gr = new THREE.Group(); const lc = LEAF_COLORS[season]; const leaves = [];
  const trunkM = mat(kind === 'nut' ? '#7a5438' : kind === 'glow' ? '#9e8cb8' : '#9a7254');
  let fruitGroup = null;
  if (kind === 'pine') {
    gr.add(mesh(cyl(0.18, 0.28, 1.2, 8), trunkM, 0, 0.6, 0));
    const pm = mat(season === 'winter' ? '#5f9a86' : season === 'autumn' ? '#5a8f6a' : '#4f9a72');
    for (let i = 0; i < 3; i++) { const m = mesh(cone(1.4 - i * 0.35, 1.5, 9), pm, 0, 1.5 + i * 0.9, 0); gr.add(m); }
    if (season === 'winter') for (let i = 0; i < 3; i++) gr.add(mesh(cone(0.8 - i * 0.2, 0.5, 9), mat('#fbfdff'), 0, 2.1 + i * 0.9, 0));
  } else {
    const h = 1.4 + r() * 0.55;
    gr.add(mesh(cyl(0.2, 0.32, h, 8), trunkM, 0, h / 2, 0));
    const glow = kind === 'glow';
    const col = glow ? '#8ff0e0' : kind === 'apple' ? lc[0] : kind === 'peach' ? (season === 'winter' ? lc[0] : '#98d88a') : kind === 'nut' ? (season === 'autumn' ? '#d98a4a' : '#65b55e') : lc[Math.floor(r() * lc.length)];
    const lm = glow ? mat('#9ff3e6', { glow: '#6fe8d8', gi: 0.2, gn: 1.0 }) : mat(col);
    const n = kind === 'nut' ? 6 : 4 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = i === 0 ? 0 : 0.55 + r() * 0.4;
      const m = mesh(sph(0.75 + r() * 0.35, 12, 10), lm, Math.cos(a) * d, h + 0.5 + r() * 0.6, Math.sin(a) * d);
      gr.add(m); leaves.push(m);
    }
    if (season === 'winter' && !glow) gr.add(mesh(sph(0.8, 12, 8), mat('#fbfdff'), 0, h + 1.25, 0, { s: [1.2, 0.45, 1.2] }));

    if ((kind === 'apple' || kind === 'peach' || kind === 'fruit') && season !== 'winter') {
      fruitGroup = new THREE.Group();
      const fm = mat(kind === 'peach' ? '#ff9c82' : '#ff3b52');
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9;
        fruitGroup.add(mesh(sph(0.145, 8, 6), fm, Math.cos(a) * 1.05, h + 0.45 + (i % 2) * 0.5, Math.sin(a) * 1.05));
      }
      gr.add(fruitGroup);
    } else if (kind === 'nut') {
      fruitGroup = new THREE.Group();
      const nm = mat('#8f572e'), capM = mat('#5c381c');
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05;
        const px = Math.cos(a) * 0.98, py = h + 0.3 + (i % 2) * 0.4, pz = Math.sin(a) * 0.98;
        fruitGroup.add(mesh(sph(0.11, 8, 6), nm, px, py, pz, { s: [0.9, 1.2, 0.9] }));
        fruitGroup.add(mesh(sph(0.12, 8, 6), capM, px, py + 0.08, pz, { s: [1, 0.5, 1] }));
      }
      gr.add(fruitGroup);
    } else if (kind === 'glow') {
      fruitGroup = new THREE.Group();
      const gm = mat('#fff2a8', { glow: '#9ff8ee', gi: 0.7, gn: 1.8 });
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26;
        fruitGroup.add(mesh(geo('dust', () => new THREE.OctahedronGeometry(0.12, 0)), gm, Math.cos(a) * 0.95, h + 0.25 + (i % 2) * 0.35, Math.sin(a) * 0.95));
      }
      gr.add(fruitGroup);
    }
  }
  gr.userData.leaves = leaves;
  gr.userData.fruitGroup = fruitGroup;
  return shadowAll(gr);
}
export function buildRock(r, big = 1) {
  const gr = new THREE.Group();
  const m = mat(['#b8b3c9', '#c9c3d6', '#a9a6bd'][Math.floor(r() * 3)]);
  gr.add(mesh(geo('rock', () => new THREE.DodecahedronGeometry(0.6, 0)), m, 0, 0.35 * big, 0, { s: [1.2 * big, 0.8 * big, 1 * big], r: [r(), r() * 3, r()] }));
  gr.add(mesh(geo('rock', () => new THREE.DodecahedronGeometry(0.6, 0)), m, 0.5 * big, 0.2 * big, 0.2, { s: 0.5 * big, r: [r(), r() * 3, r()] }));
  if (r() > 0.6) gr.add(mesh(geo('crys', () => new THREE.OctahedronGeometry(0.15, 0)), mat('#c9a8ff', { glow: '#b28aff', gi: 0.3, gn: 1.2 }), -0.2, 0.75 * big, 0.1, { s: [0.7, 1.5, 0.7] }));
  return shadowAll(gr);
}
export function buildBush(kindOrR, rOrSeason, seasonOrFull, maybeFull) {
  let kind = 'berry', r = kindOrR, season = rOrSeason, full = seasonOrFull;
  if (typeof kindOrR === 'string') { kind = kindOrR; r = rOrSeason; season = seasonOrFull; full = maybeFull; }
  const gr = new THREE.Group(); const lc = LEAF_COLORS[season];
  const baseCol = season === 'winter' ? '#a8c8b8' : kind === 'cotton' ? '#95c98f' : kind === 'herb' ? '#63c46b' : (lc[0] === '#ffc4dc' ? '#8fd0a0' : lc[0]);
  const m = mat(baseCol);
  for (let i = 0; i < 3; i++) gr.add(mesh(sph(0.45 + r() * 0.15, 10, 8), m, (i - 1) * 0.35, 0.35, r() * 0.2, { s: [1, 0.8, 1] }));
  if (full) {
    if (kind === 'cotton') {
      const cm = mat('#fffdf8');
      for (let i = 0; i < 7; i++) gr.add(mesh(sph(0.105, 8, 6), cm, (r() - 0.5) * 0.95, 0.36 + r() * 0.32, 0.22 + r() * 0.22));
    } else if (kind === 'herb') {
      const hm = mat('#ffe26a');
      for (let i = 0; i < 7; i++) gr.add(mesh(sph(0.065, 6, 4), hm, (r() - 0.5) * 0.9, 0.4 + r() * 0.3, 0.25 + r() * 0.18));
    } else {
      const bm = mat('#ff3b5c');
      for (let i = 0; i < 7; i++) gr.add(mesh(sph(0.068, 6, 4), bm, (r() - 0.5) * 0.9, 0.35 + r() * 0.3, 0.28 + r() * 0.14));
    }
  }
  return shadowAll(gr);
}

// ============ Chickens, Wild Animals & Bugs ============
export function buildChicken(color = 'white', scale = 1) {
  const c = CHICKEN_COLORS[color] || CHICKEN_COLORS.white;
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const bm = mat(c.body), wm = mat(c.wing), cm = mat(c.comb), beak = mat('#ffb84d');
  body.add(mesh(sph(0.28, 14, 10), bm, 0, 0.32, 0, { s: [0.95, 0.9, 1.1] }));
  body.add(mesh(cone(0.13, 0.24, 7), wm, 0, 0.44, -0.32, { r: [-0.9, 0, 0] }));
  const head = new THREE.Group(); head.position.set(0, 0.56, 0.19); body.add(head);
  head.add(mesh(sph(0.16, 12, 10), bm));
  head.add(mesh(sph(0.06, 8, 6), cm, 0, 0.16, 0, { s: [0.6, 1.1, 1.4] }));
  head.add(mesh(sph(0.045, 6, 4), cm, 0, -0.1, 0.11));
  head.add(mesh(cone(0.05, 0.12, 6), beak, 0, -0.02, 0.18, { r: [Math.PI / 2, 0, 0] }));
  for (const sx of [-1, 1]) {
    head.add(mesh(sph(0.028, 6, 4), basic('#2b2230'), 0.1 * sx, 0.04, 0.1));
    body.add(mesh(sph(0.16, 8, 6), wm, 0.24 * sx, 0.34, -0.02, { s: [0.35, 0.7, 1.0] }));
  }
  const feet = [];
  for (const sx of [-1, 1]) { const f = mesh(box(0.08, 0.03, 0.12), beak, 0.09 * sx, 0.02, 0.03); root.add(f); feet.push(f); }
  shadowAll(root);
  root.scale.setScalar(scale);
  root.userData.parts = { head, body, feet }; root.userData.anim = { t: Math.random() * 10 };
  return root;
}
export function animateChicken(ch, dt, moving) {
  const a = ch.userData.anim, p = ch.userData.parts;
  a.t += dt * (moving ? 14 : 3.5);
  p.body.position.y = moving ? Math.abs(Math.sin(a.t)) * 0.04 : 0;
  p.head.rotation.x = moving ? Math.sin(a.t) * 0.15 : Math.max(0, Math.sin(a.t * 0.5)) * 0.45;
  p.feet.forEach((f, i) => f.position.z = 0.03 + (moving ? Math.sin(a.t + i * Math.PI) * 0.05 : 0));
}

export function buildWildAnimal(species, scale = 1) {
  const info = WILD_ANIMALS[species] || WILD_ANIMALS.bunny;
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const m = mat(info.color), dark = mat('#352b47'), pink = mat('#ffa8be'), white = mat('#fbf8f2');
  const legs = [];
  if (species === 'bunny') {
    body.add(mesh(sph(0.24, 14, 10), m, 0, 0.24, 0, { s: [0.9, 0.85, 1.15] }));
    body.add(mesh(sph(0.1, 8, 6), white, 0, 0.22, -0.26));
    const head = new THREE.Group(); head.position.set(0, 0.44, 0.18); body.add(head);
    head.add(mesh(sph(0.17, 12, 10), m));
    for (const sx of [-1, 1]) {
      head.add(mesh(capsule(0.045, 0.22), m, 0.08 * sx, 0.24, -0.02, { r: [-0.15, 0, 0.15 * sx] }));
      head.add(mesh(capsule(0.025, 0.16), pink, 0.08 * sx, 0.24, 0.01, { r: [-0.15, 0, 0.15 * sx] }));
      head.add(mesh(sph(0.028, 6, 4), basic('#2b2230'), 0.08 * sx, 0.03, 0.14));
    }
    head.add(mesh(sph(0.025, 6, 4), pink, 0, -0.02, 0.17));
  } else if (species === 'owl') {
    body.add(mesh(sph(0.24, 14, 10), m, 0, 0.34, 0, { s: [0.95, 1.2, 0.9] }));
    body.add(mesh(sph(0.17, 10, 8), mat('#efe6d8'), 0, 0.32, 0.1, { s: [0.85, 0.9, 0.7] }));
    for (const sx of [-1, 1]) {
      body.add(mesh(sph(0.075, 8, 6), white, 0.08 * sx, 0.52, 0.18));
      body.add(mesh(sph(0.035, 6, 4), basic('#2b2230'), 0.08 * sx, 0.52, 0.24));
      body.add(mesh(cone(0.04, 0.1, 5), m, 0.11 * sx, 0.62, 0.1, { r: [0, 0, -0.3 * sx] }));
      body.add(mesh(sph(0.16, 8, 6), mat('#7d614a'), 0.22 * sx, 0.35, -0.02, { s: [0.35, 0.85, 0.8] }));
    }
    body.add(mesh(cone(0.04, 0.09, 5), mat('#f2a649'), 0, 0.46, 0.24, { r: [Math.PI / 2, 0, 0] }));
  } else if (species === 'hedgehog') {
    body.add(mesh(sph(0.22, 12, 10), mat('#d9c2a8'), 0, 0.18, 0.06, { s: [0.95, 0.8, 1.15] }));
    body.add(mesh(sph(0.25, 12, 10), m, 0, 0.22, -0.06, { s: [1.05, 0.9, 1.05] }));
    for (let i = 0; i < 6; i++) body.add(mesh(cone(0.05, 0.14, 5), mat('#614835'), Math.cos(i) * 0.16, 0.38, -0.06 + Math.sin(i) * 0.14, { r: [-0.4, 0, 0] }));
    for (const sx of [-1, 1]) body.add(mesh(sph(0.025, 6, 4), basic('#2b2230'), 0.08 * sx, 0.22, 0.24));
    body.add(mesh(sph(0.03, 6, 4), dark, 0, 0.19, 0.31));
  } else {
    // four-legged cute quadruped: goat, fox, deer
    const isDeer = species === 'deer', isFox = species === 'fox';
    const bodyH = isDeer ? 0.46 : 0.34;
    body.add(mesh(sph(0.26, 14, 10), m, 0, bodyH, 0, { s: [0.85, 0.8, 1.35] }));
    for (const [lx, lz] of [[-0.14, 0.18], [0.14, 0.18], [-0.14, -0.18], [0.14, -0.18]]) {
      const leg = mesh(cyl(0.045, 0.04, bodyH, 6), isFox ? dark : m, lx, bodyH / 2, lz);
      body.add(leg); legs.push(leg);
    }
    const head = new THREE.Group(); head.position.set(0, bodyH + (isDeer ? 0.34 : 0.22), 0.28); body.add(head);
    if (isDeer) body.add(mesh(cyl(0.08, 0.11, 0.3, 8), m, 0, bodyH + 0.18, 0.22, { r: [0.35, 0, 0] }));
    head.add(mesh(sph(0.17, 12, 10), m, 0, 0, 0, { s: [0.95, 0.9, 1.15] }));
    if (isFox) {
      head.add(mesh(sph(0.11, 10, 8), white, 0, -0.05, 0.12));
      body.add(mesh(capsule(0.1, 0.28), m, 0, bodyH + 0.08, -0.38, { r: [-0.9, 0, 0] }));
      body.add(mesh(sph(0.1, 8, 6), white, 0, bodyH + 0.18, -0.5, { s: [0.9, 0.9, 1.1] }));
      for (const sx of [-1, 1]) head.add(mesh(cone(0.06, 0.16, 5), m, 0.1 * sx, 0.17, -0.02));
    } else if (species === 'goat') {
      for (const sx of [-1, 1]) {
        head.add(mesh(cone(0.035, 0.16, 6), mat('#cbb89e'), 0.08 * sx, 0.18, -0.04, { r: [-0.4, 0, -0.2 * sx] }));
        head.add(mesh(sph(0.06, 8, 6), m, 0.16 * sx, 0.04, 0, { s: [1.3, 0.5, 0.7] }));
      }
      head.add(mesh(cone(0.045, 0.12, 5), white, 0, -0.14, 0.08, { r: [Math.PI, 0, 0] }));
    } else if (isDeer) {
      for (const sx of [-1, 1]) {
        head.add(mesh(sph(0.06, 8, 6), m, 0.16 * sx, 0.05, -0.02, { s: [1.4, 0.55, 0.7] }));
        head.add(mesh(cyl(0.02, 0.025, 0.22, 6), mat('#e8d9be'), 0.07 * sx, 0.22, -0.02, { r: [0, 0, -0.25 * sx] }));
      }
      for (let i = 0; i < 4; i++) body.add(mesh(sph(0.04, 6, 4), white, (i % 2 ? 1 : -1) * 0.18, bodyH + 0.1, (i < 2 ? 0.08 : -0.1)));
    }
    for (const sx of [-1, 1]) head.add(mesh(sph(0.028, 6, 4), basic('#2b2230'), 0.09 * sx, 0.04, 0.14));
    head.add(mesh(sph(0.03, 6, 4), dark, 0, -0.02, 0.19));
  }
  shadowAll(root);
  root.scale.setScalar(scale);
  root.userData.parts = { body, legs }; root.userData.anim = { t: Math.random() * 10, species };
  return root;
}
export function animateWildAnimal(obj, dt, moving) {
  const a = obj.userData.anim, p = obj.userData.parts;
  a.t += dt * (moving ? 12 : 3);
  if (a.species === 'bunny') {
    p.body.position.y = moving ? Math.abs(Math.sin(a.t)) * 0.22 : Math.sin(a.t) * 0.015;
  } else if (a.species === 'owl') {
    p.body.position.y = moving ? Math.abs(Math.sin(a.t)) * 0.1 : Math.sin(a.t) * 0.02;
    p.body.rotation.z = moving ? Math.sin(a.t) * 0.08 : 0;
  } else {
    p.body.position.y = moving ? Math.abs(Math.sin(a.t)) * 0.05 : 0;
    p.legs?.forEach((l, i) => l.rotation.x = moving ? Math.sin(a.t + (i % 2 ? 0 : Math.PI)) * 0.45 : 0);
  }
}

export function buildBug(id) {
  const b = BUGS[id] || BUGS.monarch;
  const gr = new THREE.Group();
  const wings = [];
  if (b.kind === 'bee') {
    gr.add(mesh(sph(0.11, 10, 8), mat('#ffd84d'), 0, 0, 0, { s: [0.95, 0.9, 1.3] }));
    gr.add(mesh(tor(0.095, 0.022, 6, 12), mat('#2b2230'), 0, 0, 0.02));
    gr.add(mesh(tor(0.085, 0.02, 6, 12), mat('#2b2230'), 0, 0, -0.05));
    const wm = mat('#eef9ff', { opacity: 0.72, side: THREE.DoubleSide });
    for (const sx of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(0.05 * sx, 0.08, 0);
      w.add(mesh(geo('beewing', () => new THREE.CircleGeometry(0.09, 10)), wm, 0.06 * sx, 0, 0, { s: [1.3, 0.8, 1], r: [-Math.PI / 2, 0, 0], cast: false }));
      gr.add(w); wings.push(w);
    }
  } else {
    gr.add(mesh(capsule(0.022, 0.14), mat('#2b2230'), 0, 0, 0, { r: [Math.PI / 2, 0, 0], cast: false }));
    const wm = mat(b.color, Object.assign({ side: THREE.DoubleSide }, b.glow ? { glow: b.color, gi: 0.7, gn: 1.6 } : {}));
    for (const sx of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(0.02 * sx, 0.01, 0);
      w.add(mesh(geo('bfwing1', () => new THREE.CircleGeometry(0.12, 10)), wm, 0.1 * sx, 0, 0.04, { s: [1.2, 0.9, 1], r: [-Math.PI / 2, 0, 0], cast: false }));
      w.add(mesh(geo('bfwing2', () => new THREE.CircleGeometry(0.085, 10)), wm, 0.07 * sx, 0, -0.07, { s: [1, 0.9, 1], r: [-Math.PI / 2, 0, 0], cast: false }));
      gr.add(w); wings.push(w);
    }
  }
  gr.userData.wings = wings;
  gr.userData.kind = b.kind;
  return gr;
}
export function animateBug(obj, t) {
  const wings = obj.userData.wings;
  if (!wings) return;
  const spd = obj.userData.kind === 'bee' ? 38 : 13;
  const f = Math.sin(t * spd) * (obj.userData.kind === 'bee' ? 0.5 : 0.85);
  wings[0].rotation.z = -f;
  wings[1].rotation.z = f;
}
export function buildForage(type) {
  const gr = new THREE.Group();
  switch (type) {
    case 'shell': gr.add(mesh(cone(0.12, 0.22, 7), mat('#ffd9e6'), 0, 0.06, 0, { r: [Math.PI / 2, 0, 0.3] })); break;
    case 'clam': gr.add(mesh(sph(0.13, 10, 6), mat('#e8dccf'), 0, 0.04, 0, { s: [1, 0.4, 0.8] })); break;
    case 'glowshroom': for (let i = 0; i < 3; i++) { const x = (i - 1) * 0.14; gr.add(mesh(cyl(0.03, 0.04, 0.16, 6), mat('#fffaf2'), x, 0.08, i % 2 * 0.1)); gr.add(mesh(sph(0.09, 10, 6), mat('#7ff0e0', { glow: '#5fe8d8', gi: 0.5, gn: 1.8 }), x, 0.17, i % 2 * 0.1, { s: [1, 0.55, 1] })); } break;
    case 'wildherb': for (let i = 0; i < 5; i++) gr.add(mesh(sph(0.07, 6, 4), mat('#6fd08a'), Math.cos(i) * 0.08, 0.14, Math.sin(i) * 0.08, { s: [0.5, 2, 0.5], r: [Math.sin(i) * 0.5, 0, Math.cos(i) * 0.5] })); break;
    case 'fairydust': gr.add(mesh(geo('dust', () => new THREE.OctahedronGeometry(0.12, 0)), mat('#fff2a8', { glow: '#fff2a8', gi: 1, gn: 2 }), 0, 0.5, 0)); break;
    case 'fiber': for (let i = 0; i < 6; i++) gr.add(mesh(cone(0.04, 0.4, 4), mat('#b5d88a'), Math.cos(i) * 0.1, 0.2, Math.sin(i) * 0.1, { r: [Math.sin(i) * 0.3, 0, Math.cos(i) * 0.3] })); break;
    case 'clay': gr.add(mesh(sph(0.16, 8, 6), mat('#c98a6a'), 0, 0.05, 0, { s: [1.3, 0.5, 1] })); break;
  }
  return shadowAll(gr);
}

// ============ Furniture ============
export function buildFurniture(id, colorOverride) {
  const f = FURN[id]; const gr = new THREE.Group(); const c = colorOverride || f.color;
  const m = mat(c), wood = mat('#c89a6a'), dark = mat('#8a6a4a');
  const glowM = (col) => mat(col, { glow: col, gi: 0.6, gn: 1.6 });
  switch (f.model) {
    case 'chair': gr.add(mesh(box(0.6, 0.08, 0.6), m, 0, 0.45, 0)); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) gr.add(mesh(cyl(0.04, 0.04, 0.45, 6), m, x * 0.24, 0.22, z * 0.24)); gr.add(mesh(box(0.6, 0.55, 0.08), m, 0, 0.75, -0.26)); gr.add(mesh(box(0.5, 0.06, 0.5), mat('#f5b9c8'), 0, 0.5, 0)); break;
    case 'table': gr.add(mesh(cyl(0.55, 0.55, 0.08, 20), m, 0, 0.72, 0)); gr.add(mesh(cyl(0.08, 0.12, 0.7, 8), m, 0, 0.36, 0)); gr.add(mesh(cyl(0.3, 0.35, 0.05, 12), m, 0, 0.03, 0)); break;
    case 'shelf': gr.add(mesh(box(0.9, 1.7, 0.4), m, 0, 0.85, 0)); for (let i = 0; i < 3; i++) { gr.add(mesh(box(0.8, 0.04, 0.35), dark, 0, 0.35 + i * 0.5, 0.03)); for (let j = 0; j < 5; j++) gr.add(mesh(box(0.1, 0.32, 0.25), mat(['#c95f8f', '#5f9ac9', '#ffd36b', '#7fae5a', '#a35cff'][(i + j) % 5]), -0.3 + j * 0.15, 0.53 + i * 0.5, 0.06)); } break;
    case 'rug': gr.add(mesh(cyl(0.95, 0.95, 0.03, 28), m, 0, 0.015, 0, { cast: false, recv: true })); gr.add(mesh(tor(0.75, 0.04, 4, 28), mat('#fffaf2'), 0, 0.035, 0, { r: [Math.PI / 2, 0, 0], cast: false })); break;
    case 'quilt': for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) gr.add(mesh(box(0.45, 0.03, 0.45), mat(['#f5b9c8', '#c9e6f5', '#fff0a8', '#d8f0c8'][(i + j * 2) % 4]), -0.7 + i * 0.47, 0.015, -0.7 + j * 0.47, { cast: false, recv: true })); break;
    case 'shroomlamp': gr.add(mesh(cyl(0.06, 0.1, 0.9, 8), mat('#fffaf2'), 0, 0.45, 0)); gr.add(mesh(sph(0.32, 14, 10), glowM(c), 0, 0.95, 0, { s: [1, 0.55, 1] })); break;
    case 'pot': gr.add(mesh(cyl(0.22, 0.16, 0.35, 12), m, 0, 0.17, 0)); for (let i = 0; i < 7; i++) { const a = i * 0.9; gr.add(mesh(sph(0.1, 6, 4), mat('#5fa858'), Math.cos(a) * 0.12, 0.5, Math.sin(a) * 0.12, { s: [0.6, 2.2, 0.6], r: [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6] })); } break;
    case 'vase': gr.add(mesh(sph(0.2, 12, 10), m, 0, 0.2, 0, { s: [1, 1.2, 1] })); gr.add(mesh(cyl(0.08, 0.1, 0.18, 10), m, 0, 0.46, 0)); for (let i = 0; i < 4; i++) gr.add(mesh(sph(0.07, 8, 6), mat(['#ff9fd0', '#ffd84d', '#fffaf2', '#a35cff'][i]), Math.cos(i * 1.6) * 0.1, 0.65 + (i % 2) * 0.08, Math.sin(i * 1.6) * 0.1)); break;
    case 'lantern': gr.add(mesh(cyl(0.04, 0.05, 1.1, 6), dark, 0, 0.55, 0)); gr.add(mesh(box(0.3, 0.36, 0.3), glowM(c), 0, 1.25, 0)); gr.add(mesh(cone(0.26, 0.18, 4), dark, 0, 1.52, 0, { r: [0, Math.PI / 4, 0] })); break;
    case 'crystal': gr.add(mesh(cyl(0.18, 0.24, 0.18, 8), dark, 0, 0.09, 0)); gr.add(mesh(sph(0.26, 16, 12), mat(c, { opacity: 0.75, glow: c, gi: 0.6, gn: 1.4 }), 0, 0.42, 0)); break;
    case 'bench': gr.add(mesh(box(1.6, 0.14, 0.5), m, 0, 0.45, 0)); gr.add(mesh(box(0.3, 0.4, 0.4), m, -0.6, 0.2, 0)); gr.add(mesh(box(0.3, 0.4, 0.4), m, 0.6, 0.2, 0)); break;
    case 'fence': gr.add(mesh(box(1, 0.08, 0.06), m, 0, 0.5, 0)); gr.add(mesh(box(1, 0.08, 0.06), m, 0, 0.25, 0)); for (const x of [-0.45, 0.45]) { gr.add(mesh(box(0.12, 0.75, 0.12), m, x, 0.37, 0)); gr.add(mesh(cone(0.09, 0.12, 4), m, x, 0.8, 0, { r: [0, Math.PI / 4, 0] })); } break;
    case 'path': { const r = rng(id + Math.random()); for (let i = 0; i < 3; i++) gr.add(mesh(cyl(0.22 + r() * 0.06, 0.24, 0.05, 7), m, (i - 1) * 0.3 + r() * 0.05, 0.025, (r() - 0.5) * 0.4, { cast: false, recv: true })); } break;
    case 'arch': for (const x of [-0.85, 0.85]) gr.add(mesh(cyl(0.06, 0.06, 1.8, 6), wood, x, 0.9, 0)); gr.add(mesh(tor(0.85, 0.07, 6, 20, Math.PI), wood, 0, 1.8, 0)); for (let i = 0; i < 16; i++) { const a = i / 15 * Math.PI; gr.add(mesh(sph(0.11, 8, 6), mat(i % 3 ? c : '#9fd88a'), Math.cos(a) * 0.85, 1.8 + Math.sin(a) * 0.85, 0)); } break;
    case 'stool': gr.add(mesh(cyl(0.12, 0.16, 0.4, 8), mat('#fffaf2'), 0, 0.2, 0)); gr.add(mesh(sph(0.3, 14, 10), m, 0, 0.45, 0, { s: [1, 0.45, 1] })); for (let i = 0; i < 5; i++) gr.add(mesh(sph(0.04, 6, 4), mat('#fffaf2'), Math.cos(i * 1.3) * 0.2, 0.55, Math.sin(i * 1.3) * 0.2)); break;
    case 'chime': gr.add(mesh(cyl(0.03, 0.04, 1.6, 6), wood, 0, 0.8, 0)); gr.add(mesh(cyl(0.25, 0.25, 0.04, 12), wood, 0, 1.6, 0)); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; gr.add(mesh(cone(0.06, 0.18, 6), mat(c), Math.cos(a) * 0.2, 1.3, Math.sin(a) * 0.2, { r: [Math.PI, 0, 0] })); } break;
    case 'duckstatue': gr.add(mesh(cyl(0.4, 0.45, 0.3, 10), mat('#c8c3d6'), 0, 0.15, 0)); { const d = buildDuck('white', 'none', 1.4); d.traverse(o => { if (o.isMesh) o.material = m; }); d.position.y = 0.3; gr.add(d); } break;
    case 'cushion': gr.add(mesh(sph(0.35, 14, 10), m, 0, 0.15, 0, { s: [1, 0.4, 1] })); gr.add(mesh(sph(0.06, 8, 6), mat('#fffaf2'), 0, 0.29, 0)); break;
    case 'clock': gr.add(mesh(box(0.5, 1.9, 0.35), m, 0, 0.95, 0)); gr.add(mesh(cyl(0.18, 0.18, 0.04, 20), mat('#fffaf2'), 0, 1.55, 0.18, { r: [Math.PI / 2, 0, 0] })); gr.add(mesh(box(0.2, 0.6, 0.02), mat('#ffd36b'), 0, 0.8, 0.18)); break;
    case 'musicbox': gr.add(mesh(box(0.5, 0.3, 0.35), m, 0, 0.15, 0)); gr.add(mesh(box(0.5, 0.04, 0.35), mat('#ffd36b'), 0, 0.32, 0)); gr.add(mesh(cyl(0.05, 0.05, 0.08, 8), mat('#ffd36b'), 0, 0.38, 0)); gr.add(mesh(sph(0.06, 8, 6), mat('#ff9fd0'), 0, 0.45, 0)); break;
    case 'garland': for (const x of [-0.9, 0.9]) gr.add(mesh(cyl(0.04, 0.05, 1.8, 6), dark, x, 0.9, 0)); for (let i = 0; i < 9; i++) { const t = i / 8; gr.add(mesh(geo('star', () => new THREE.OctahedronGeometry(0.1, 0)), glowM(c), -0.8 + t * 1.6, 1.7 - Math.sin(t * Math.PI) * 0.35, 0)); } break;
    case 'sofa': gr.add(mesh(box(1.7, 0.35, 0.8), m, 0, 0.3, 0)); gr.add(mesh(box(1.7, 0.6, 0.25), m, 0, 0.65, -0.3)); for (const x of [-0.85, 0.85]) gr.add(mesh(sph(0.25, 12, 8), m, x, 0.55, 0, { s: [0.7, 0.9, 1.5] })); for (const x of [-0.4, 0.4]) gr.add(mesh(sph(0.3, 12, 8), m, x, 0.52, 0.05, { s: [1.2, 0.4, 1] })); break;
    case 'armchair': gr.add(mesh(box(0.9, 0.4, 0.8), m, 0, 0.3, 0)); gr.add(mesh(box(0.9, 0.7, 0.2), m, 0, 0.7, -0.32)); for (const x of [-0.42, 0.42]) gr.add(mesh(box(0.16, 0.55, 0.8), m, x, 0.45, 0)); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) gr.add(mesh(cyl(0.04, 0.03, 0.12, 6), dark, x * 0.38, 0.05, z * 0.33)); break;
    case 'planter': gr.add(mesh(box(0.9, 0.35, 0.5), m, 0, 0.17, 0)); for (let i = 0; i < 5; i++) gr.add(mesh(sph(0.1, 8, 6), mat(['#ff5a6e', '#ffd84d', '#fffaf2', '#c9b2ff', '#ff9fd0'][i]), -0.32 + i * 0.16, 0.45, (i % 2) * 0.1 - 0.05)); gr.add(mesh(box(0.8, 0.1, 0.4), mat('#7cc46a'), 0, 0.36, 0)); break;
    case 'lamppost': gr.add(mesh(cyl(0.07, 0.1, 2.2, 8), m, 0, 1.1, 0)); gr.add(mesh(sph(0.22, 14, 10), glowM(id === 'lanternpole' ? c : '#fff2c8'), 0, 2.35, 0)); gr.add(mesh(cone(0.25, 0.2, 8), m, 0, 2.6, 0)); gr.add(mesh(cyl(0.18, 0.22, 0.1, 8), m, 0, 0.05, 0)); break;
    case 'birdbath': gr.add(mesh(cyl(0.1, 0.18, 0.6, 8), m, 0, 0.3, 0)); gr.add(mesh(cyl(0.5, 0.35, 0.18, 16), m, 0, 0.65, 0)); gr.add(mesh(cyl(0.42, 0.42, 0.02, 16), mat('#8fd8f0', { opacity: 0.8 }), 0, 0.74, 0)); break;
    case 'scarecrow': gr.add(mesh(cyl(0.05, 0.05, 1.6, 6), wood, 0, 0.8, 0)); gr.add(mesh(cyl(0.04, 0.04, 1.2, 6), wood, 0, 1.2, 0, { r: [0, 0, Math.PI / 2] })); gr.add(mesh(box(0.5, 0.55, 0.3), m, 0, 1.05, 0)); gr.add(mesh(sph(0.22, 12, 10), mat('#f5deb3'), 0, 1.55, 0)); gr.add(mesh(cone(0.35, 0.35, 10), mat('#d9b25f'), 0, 1.78, 0)); break;
    case 'bed': gr.add(mesh(box(1.4, 0.35, 1.9), dark, 0, 0.2, 0)); gr.add(mesh(box(1.3, 0.15, 1.8), mat('#fffaf2'), 0, 0.42, 0)); gr.add(mesh(box(1.32, 0.12, 1.2), m, 0, 0.5, 0.3)); gr.add(mesh(box(1.4, 0.8, 0.12), dark, 0, 0.5, -0.92)); gr.add(mesh(sph(0.25, 10, 8), mat('#fffaf2'), 0, 0.55, -0.6, { s: [1.8, 0.5, 1] })); break;
    case 'beehive': gr.add(mesh(box(0.75, 0.18, 0.75), wood, 0, 0.09, 0)); gr.add(mesh(box(0.65, 0.65, 0.65), m, 0, 0.5, 0)); gr.add(mesh(cone(0.55, 0.35, 4), mat('#d98a5f'), 0, 0.98, 0, { r: [0, Math.PI / 4, 0] })); gr.add(mesh(box(0.2, 0.1, 0.06), dark, 0, 0.32, 0.34)); break;
    case 'butterflygarden': gr.add(mesh(box(1.6, 0.28, 0.8), wood, 0, 0.14, 0)); gr.add(mesh(box(1.45, 0.08, 0.68), mat('#6fbf6a'), 0, 0.28, 0)); for (let i = 0; i < 6; i++) gr.add(mesh(sph(0.11, 8, 6), mat(['#ff9fd0', '#ffd84d', '#9fd8ff', '#c9b2ff'][i % 4]), -0.55 + i * 0.22, 0.42, (i % 2 ? 0.14 : -0.14))); break;
    case 'barn': gr.add(mesh(box(1.8, 1.1, 1.6), m, 0, 0.55, 0)); gr.add(mesh(cone(1.45, 0.75, 4), mat('#b85d4a'), 0, 1.45, 0, { r: [0, Math.PI / 4, 0] })); gr.add(mesh(box(0.7, 0.8, 0.1), mat('#4a3328'), 0, 0.4, 0.78)); gr.add(mesh(box(1.2, 0.12, 0.5), mat('#f2d27a'), 0, 0.06, 1.05)); break;
    case 'den': gr.add(mesh(sph(0.75, 12, 10), m, 0, 0.3, 0, { s: [1.1, 0.75, 0.95] })); gr.add(mesh(sph(0.62, 10, 8), mat('#7fae5a'), 0, 0.55, -0.05, { s: [1.0, 0.5, 0.9] })); gr.add(mesh(cyl(0.32, 0.36, 0.2, 12), mat('#2b2230'), 0, 0.25, 0.58, { r: [Math.PI / 2, 0, 0] })); break;
    case 'birdperch': gr.add(mesh(cyl(0.12, 0.2, 0.15, 10), mat('#c8c3d6'), 0, 0.07, 0)); gr.add(mesh(cyl(0.07, 0.09, 1.5, 8), m, 0, 0.8, 0)); gr.add(mesh(cyl(0.05, 0.05, 0.8, 6), wood, 0, 1.4, 0, { r: [0, 0, Math.PI / 2] })); gr.add(mesh(box(0.45, 0.45, 0.45), mat('#e8c8a0'), 0, 1.7, 0)); break;
    case 'sewingtable': gr.add(mesh(box(1.5, 0.1, 0.75), m, 0, 0.82, 0)); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) gr.add(mesh(cyl(0.04, 0.04, 0.8, 6), dark, x * 0.65, 0.4, z * 0.3)); gr.add(mesh(box(0.55, 0.12, 0.4), mat('#f5a3b8'), -0.25, 0.9, 0)); gr.add(mesh(cyl(0.07, 0.07, 0.16, 8), mat('#9cc8f5'), 0.45, 0.95, 0.1)); gr.add(mesh(cyl(0.07, 0.07, 0.16, 8), mat('#ffd84d'), 0.28, 0.95, -0.1)); break;
    case 'bunnyplush': { const b = buildWildAnimal('bunny', 1.1); b.position.y = 0; gr.add(b); } break;
    case 'woolsofa': gr.add(mesh(box(1.7, 0.35, 0.8), wood, 0, 0.25, 0)); for (let i = 0; i < 6; i++) gr.add(mesh(sph(0.28, 10, 8), m, -0.6 + i * 0.24, 0.5, (i % 2 ? 0.05 : -0.1))); break;
    case 'foxcushion': gr.add(mesh(sph(0.4, 12, 10), m, 0, 0.14, 0, { s: [1, 0.38, 1] })); for (const sx of [-1, 1]) gr.add(mesh(cone(0.08, 0.18, 5), m, 0.2 * sx, 0.28, 0.2)); gr.add(mesh(sph(0.14, 8, 6), mat('#fffaf2'), 0, 0.18, 0.28)); break;
    case 'antlerarch': for (const x of [-0.85, 0.85]) gr.add(mesh(cyl(0.07, 0.08, 1.9, 6), m, x, 0.95, 0)); gr.add(mesh(tor(0.85, 0.08, 6, 18, Math.PI), m, 0, 1.8, 0)); for (let i = 0; i < 10; i++) gr.add(mesh(sph(0.1, 8, 6), mat(i % 2 ? '#9fd88a' : '#ff9fd0'), Math.cos(i / 9 * Math.PI) * 0.85, 1.85 + Math.sin(i / 9 * Math.PI) * 0.85, 0)); break;
    case 'owlclock': gr.add(mesh(box(0.55, 1.65, 0.35), m, 0, 0.82, 0)); gr.add(mesh(cyl(0.18, 0.18, 0.05, 16), mat('#fffaf2'), 0, 1.25, 0.18, { r: [Math.PI / 2, 0, 0] })); { const ow = buildWildAnimal('owl', 0.7); ow.position.set(0, 1.65, 0); gr.add(ow); } break;
    case 'acornstool': gr.add(mesh(cyl(0.15, 0.18, 0.35, 10), mat('#e8c8a0'), 0, 0.18, 0)); gr.add(mesh(sph(0.32, 12, 10), m, 0, 0.42, 0, { s: [1, 0.55, 1] })); break;
    case 'butterflyarch': for (const x of [-0.85, 0.85]) gr.add(mesh(cyl(0.05, 0.06, 1.8, 6), wood, x, 0.9, 0)); gr.add(mesh(tor(0.85, 0.06, 6, 18, Math.PI), wood, 0, 1.8, 0)); for (let i = 0; i < 5; i++) { const b = buildBug(i % 2 ? 'monarch' : 'swallowtail'); b.position.set(Math.cos(i / 4 * Math.PI) * 0.88, 1.85 + Math.sin(i / 4 * Math.PI) * 0.88, 0.08); gr.add(b); } break;
    case 'butterflylamp': gr.add(mesh(cyl(0.06, 0.1, 0.9, 8), dark, 0, 0.45, 0)); gr.add(mesh(sph(0.24, 12, 10), glowM(c), 0, 1.0, 0)); { const b = buildBug('moonwing'); b.position.set(0, 1.32, 0); gr.add(b); } break;
    case 'mothmobile': gr.add(mesh(cyl(0.04, 0.06, 1.7, 6), dark, 0, 0.85, 0)); gr.add(mesh(tor(0.32, 0.03, 6, 16), mat('#ffd36b'), 0, 1.65, 0, { r: [Math.PI / 2, 0, 0] })); for (let i = 0; i < 3; i++) { const b = buildBug('starlightmoth'); b.position.set(Math.cos(i * 2.1) * 0.32, 1.35, Math.sin(i * 2.1) * 0.32); gr.add(b); } break;
    case 'honeycomblamp': gr.add(mesh(cyl(0.18, 0.22, 0.12, 6), wood, 0, 0.06, 0)); gr.add(mesh(cyl(0.24, 0.24, 0.55, 6), glowM(c), 0, 0.4, 0)); break;
    default: gr.add(mesh(box(0.6, 0.6, 0.6), m, 0, 0.3, 0));
  }
  return shadowAll(gr, !f.flat, !!f.flat);
}

// ============ Buildings ============
function roof(w, d, h, color, over = 0.35) {
  const gr = new THREE.Group(); const m = mat(color);
  const half = w / 2 + over; const len = Math.hypot(half, h);
  const ang = Math.atan2(h, half);
  for (const sx of [-1, 1]) { const s = mesh(box(len, 0.16, d + over * 2), m, sx * half / 2, h / 2, 0, { r: [0, 0, -sx * ang] }); gr.add(s); }
  const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, h); sh.lineTo(-w / 2, 0);
  const tg = new THREE.ShapeGeometry(sh);
  for (const sz of [-1, 1]) { const t = mesh(tg, mat('#fbf1e1', { side: THREE.DoubleSide }), 0, 0, sz * d / 2); gr.add(t); }
  return gr;
}
const winGlow = () => mat('#ffe0a0', { glow: '#ffcf7a', gi: 0.15, gn: 1.4 });
function windowBox(x, y, z, ry = 0) { const gr = new THREE.Group(); gr.position.set(x, y, z); gr.rotation.y = ry; gr.add(mesh(box(0.9, 0.9, 0.08), winGlow())); gr.add(mesh(box(1.05, 0.1, 0.14), mat('#fffaf2'), 0, -0.5, 0.02)); gr.add(mesh(box(0.06, 0.9, 0.1), mat('#fffaf2'), 0, 0, 0.02)); gr.add(mesh(box(0.9, 0.06, 0.1), mat('#fffaf2'), 0, 0, 0.02)); return gr; }
function flowerBox(x, y, z) { const gr = new THREE.Group(); gr.position.set(x, y, z); gr.add(mesh(box(1, 0.22, 0.25), mat('#c89a6a'))); for (let i = 0; i < 5; i++) gr.add(mesh(sph(0.08, 6, 4), mat(['#ff9fd0', '#ffd84d', '#fffaf2', '#c9b2ff', '#ff7f8f'][i]), -0.4 + i * 0.2, 0.17, 0)); return gr; }

export function buildHouse(wallColor = '#fbf1e1', roofColor = '#8a6fd1') {
  const gr = new THREE.Group();
  const W = 6.5, D = 5.5, H = 3;
  gr.add(mesh(box(W + 0.4, 0.35, D + 0.4), mat('#c8c3d6'), 0, 0.17, 0));
  gr.add(mesh(box(W, H, D), mat(wallColor), 0, H / 2 + 0.3, 0));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) gr.add(mesh(box(0.3, H, 0.3), mat('#c89a6a'), x * W / 2, H / 2 + 0.3, z * D / 2));
  const r = roof(W, D, 2.2, roofColor); r.position.y = H + 0.3; gr.add(r);
  gr.add(mesh(box(0.7, 1.4, 0.7), mat('#b8b3c9'), 1.8, H + 1.8, -0.8));
  gr.add(mesh(box(1.2, 2, 0.15), mat('#9a6b4a'), 0, 1.3, D / 2 + 0.02)); gr.add(mesh(sph(0.07, 8, 6), mat('#ffd36b'), 0.4, 1.3, D / 2 + 0.12));
  gr.add(mesh(box(1.8, 0.12, 1.2), mat('#c89a6a'), 0, 0.36, D / 2 + 0.7));
  gr.add(windowBox(-2, 1.8, D / 2 + 0.03)); gr.add(windowBox(2, 1.8, D / 2 + 0.03));
  gr.add(flowerBox(-2, 1.2, D / 2 + 0.18)); gr.add(flowerBox(2, 1.2, D / 2 + 0.18));
  gr.add(windowBox(W / 2 + 0.03, 1.8, 0, Math.PI / 2)); gr.add(windowBox(-W / 2 - 0.03, 1.8, 0, -Math.PI / 2));
  // tiny lantern by door
  gr.add(mesh(box(0.25, 0.3, 0.25), mat('#fff2c8', { glow: '#ffd27a', gi: 0.3, gn: 2 }), 0.95, 2.3, D / 2 + 0.2));
  return shadowAll(gr, true, true);
}
export function buildShop() {
  const gr = buildHouse('#fde8ef', '#4fa3a5');
  const cols = ['#ff9fb4', '#fffaf2'];
  for (let i = 0; i < 8; i++) gr.add(mesh(box(0.82, 0.08, 1.4), mat(cols[i % 2]), -2.9 + i * 0.82, 2.9, 3.35, { r: [0.35, 0, 0] }));
  const sign = new THREE.Group(); sign.position.set(0, 3.9, 2.9); gr.add(sign);
  sign.add(mesh(box(2.4, 0.6, 0.1), mat('#fffaf2'))); sign.add(mesh(sph(0.18, 10, 8), mat('#ffb3d1'), -0.8, 0, 0.08)); sign.add(mesh(sph(0.18, 10, 8), mat('#9fd8c8'), 0.8, 0, 0.08));
  // crates
  for (let i = 0; i < 3; i++) { const c = mesh(box(0.6, 0.45, 0.6), mat('#c89a6a'), -2.4 + i * 0.7, 0.55, 3.6); gr.add(c); gr.add(mesh(sph(0.22, 8, 6), mat(['#ff9a4d', '#7b8cff', '#ffd34d'][i]), -2.4 + i * 0.7, 0.85, 3.6, { s: [1, 0.5, 1] })); }
  return shadowAll(gr, true, true);
}
export function buildMushroomHouse() {
  const gr = new THREE.Group();
  gr.add(mesh(cyl(1.5, 1.9, 3, 16), mat('#fbf1e1'), 0, 1.5, 0));
  gr.add(mesh(sph(3, 24, 16), mat('#ff8fb0'), 0, 3.2, 0, { s: [1, 0.6, 1] }));
  for (let i = 0; i < 9; i++) { const a = i * 0.7, b = 0.4 + (i % 3) * 0.3; gr.add(mesh(sph(0.3, 8, 6), mat('#fffaf2'), Math.cos(a) * Math.sin(b) * 3, 3.2 + Math.cos(b) * 1.8, Math.sin(a) * Math.sin(b) * 3, { s: [1, 0.4, 1] })); }
  gr.add(mesh(cyl(0.5, 0.5, 1.4, 12, ), mat('#9a6b4a'), 0, 0.7, 1.75, { s: [1, 1, 0.2] }));
  gr.add(mesh(sph(0.35, 10, 8), winGlow(), 1.2, 2, 1.2, { s: [1, 1, 0.3], r: [0, 0.8, 0] }));
  gr.add(mesh(sph(0.35, 10, 8), winGlow(), -1.2, 2, 1.2, { s: [1, 1, 0.3], r: [0, -0.8, 0] }));
  return shadowAll(gr, true, true);
}
export function buildStumpHouse() {
  const gr = new THREE.Group();
  gr.add(mesh(cyl(2.6, 3, 3.4, 14), mat('#9a7254'), 0, 1.7, 0));
  gr.add(mesh(cyl(2.62, 2.62, 0.1, 14), mat('#e8c8a0'), 0, 3.45, 0));
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; gr.add(mesh(cyl(0.35, 0.6, 1, 6), mat('#8a6a4a'), Math.cos(a) * 2.9, 0.3, Math.sin(a) * 2.9, { r: [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6] })); }
  for (let i = 0; i < 6; i++) gr.add(mesh(sph(0.6, 10, 8), mat('#7fae5a'), Math.cos(i) * 1.6, 3.6, Math.sin(i) * 1.6, { s: [1, 0.5, 1] }));
  gr.add(mesh(box(1.2, 2, 0.2), mat('#6a4f36'), 0, 1, 2.85));
  gr.add(windowBox(1.6, 2.2, 2.35, 0.6)); gr.add(windowBox(-1.6, 2.2, 2.35, -0.6));
  // workbench outside
  const wb = new THREE.Group(); wb.position.set(3.5, 0, 2.5); gr.add(wb);
  wb.add(mesh(box(1.8, 0.12, 0.8), mat('#c89a6a'), 0, 0.9, 0)); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) wb.add(mesh(box(0.1, 0.9, 0.1), mat('#9a7254'), x * 0.8, 0.45, z * 0.32));
  wb.add(mesh(box(0.5, 0.1, 0.2), mat('#b8b3c9'), -0.4, 1.0, 0)); wb.add(mesh(cyl(0.12, 0.12, 0.5, 8), mat('#9a7254'), 0.4, 1.05, 0, { r: [0, 0, Math.PI / 2] }));
  for (let i = 0; i < 3; i++) gr.add(mesh(cyl(0.2, 0.2, 1.4, 8), mat('#a8774f'), -3.5, 0.2 + i * 0.36, 2 + (i % 2) * 0.2, { r: [Math.PI / 2, 0, 0] }));
  return shadowAll(gr, true, true);
}
export function buildCottage() {
  const gr = buildHouse('#e3d4f5', '#5a4a8a');
  const c = new THREE.Group(); c.position.set(-4.2, 0, 2.5); gr.add(c);
  c.add(mesh(sph(0.7, 14, 10), mat('#3a3040'), 0, 0.6, 0, { s: [1, 0.8, 1] }));
  c.add(mesh(cyl(0.55, 0.55, 0.05, 14), mat('#8fffb0', { glow: '#6fff9f', gi: 0.8, gn: 1.8 }), 0, 1.0, 0));
  for (let i = 0; i < 3; i++) c.add(mesh(sph(0.1, 8, 6), mat('#bfffcf', { glow: '#8fffb0', gi: 0.8, gn: 1.8 }), (i - 1) * 0.2, 1.15 + i * 0.12, 0));
  c.add(mesh(cyl(0.05, 0.05, 1.2, 6), mat('#6a4f36'), -0.5, 0.6, 0, { r: [0, 0, 0.3] }));
  return shadowAll(gr, true, true);
}
export function buildStall() {
  const gr = new THREE.Group();
  gr.add(mesh(box(2.6, 1, 1.1), mat('#c89a6a'), 0, 0.5, 0));
  gr.add(mesh(box(2.8, 0.1, 1.3), mat('#e8c8a0'), 0, 1.02, 0));
  for (const x of [-1.3, 1.3]) gr.add(mesh(cyl(0.06, 0.06, 2.4, 6), mat('#9a7254'), x, 1.2, -0.45));
  for (let i = 0; i < 6; i++) gr.add(mesh(box(0.48, 0.06, 1.6), mat(i % 2 ? '#fffaf2' : '#a98ae0'), -1.2 + i * 0.48, 2.4, 0.05, { r: [-0.25, 0, 0] }));
  gr.userData.goods = new THREE.Group(); gr.add(gr.userData.goods);
  return shadowAll(gr, true, true);
}
export function buildShipBin() {
  const gr = new THREE.Group();
  gr.add(mesh(box(1.3, 0.8, 0.9), mat('#b5865a'), 0, 0.4, 0));
  gr.add(mesh(box(1.4, 0.15, 1.0), mat('#8a6a4a'), 0, 0.85, 0));
  for (const x of [-0.5, 0.5]) gr.add(mesh(box(0.08, 0.82, 0.94), mat('#8a6a4a'), x, 0.4, 0));
  gr.add(mesh(box(0.3, 0.3, 0.05), mat('#ffd36b'), 0, 0.5, 0.47));
  return shadowAll(gr, true, true);
}
export function buildCoop(lvl, wall, roofC) {
  const gr = new THREE.Group();
  const s = lvl === 1 ? 1 : lvl === 2 ? 1.35 : 1.7;
  const W = 2.6 * s, D = 2 * s, H = 1.5 * s;
  gr.add(mesh(box(W, 0.3, D), mat('#9a7254'), 0, 0.3, 0));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) gr.add(mesh(box(0.15, 0.3, 0.15), mat('#8a6a4a'), x * (W / 2 - 0.1), 0.1, z * (D / 2 - 0.1)));
  gr.add(mesh(box(W, H, D), mat(wall), 0, 0.45 + H / 2, 0));
  const r = roof(W, D, 1.0 * s, roofC, 0.25); r.position.y = 0.45 + H; gr.add(r);
  gr.add(mesh(cyl(0.38 * s, 0.38 * s, 0.1, 16), mat('#4a3328'), 0, 0.45 + H * 0.4, D / 2 + 0.02, { r: [Math.PI / 2, 0, 0], s: [1, 1, 1] }));
  gr.add(mesh(box(0.7 * s, 0.06, 1.0), mat('#c89a6a'), 0, 0.3, D / 2 + 0.45, { r: [0.35, 0, 0] }));
  if (lvl >= 2) { gr.add(windowBox(-W / 2 + 0.7, 0.45 + H * 0.6, D / 2 + 0.03)); gr.add(flowerBox(W / 2 - 0.7, 0.45 + H * 0.35, D / 2 + 0.15)); }
  if (lvl >= 3) {
    const wv = new THREE.Group(); wv.position.set(0, 0.45 + H + 1.1 * s, 0); gr.add(wv);
    wv.add(mesh(cyl(0.03, 0.03, 0.6, 6), mat('#4a4f7a'), 0, 0.3, 0)); const d = buildDuck('golden', 'none', 0.45); d.position.y = 0.55; d.traverse(o => { if (o.isMesh) o.material = mat('#ffd36b', { glow: '#ffd36b', gi: 0.2, gn: 1 }); }); wv.add(d);
    const fd = new THREE.Group(); fd.position.set(W / 2 + 0.6, 0, 0.4); gr.add(fd);
    fd.add(mesh(cyl(0.3, 0.2, 0.7, 10), mat('#c8c3d6'), 0, 0.6, 0)); fd.add(mesh(cyl(0.45, 0.45, 0.12, 12), mat('#9a7254'), 0, 0.15, 0)); fd.add(mesh(cone(0.36, 0.3, 10), mat(roofC), 0, 1.1, 0));
  }
  // sign
  gr.add(mesh(box(0.9, 0.35, 0.06), mat('#fffaf2'), 0, 0.45 + H + 0.15, D / 2 + 0.2));
  return shadowAll(gr, true, true);
}
export function buildPond(lvl, lilies = true) {
  const gr = new THREE.Group(); const R = [0, 1.8, 2.8, 3.6][lvl];
  gr.add(mesh(cyl(R, R * 0.8, 0.3, 32), mat('#5fb8d8'), 0, -0.12, 0, { cast: false, recv: true }));
  const water = mesh(cyl(R, R, 0.02, 32), mat('#8fdcf0', { opacity: 0.85, glow: lvl === 3 ? '#8ff0ff' : undefined, gi: 0.1, gn: 0.6 }), 0, 0.0, 0, { cast: false });
  gr.add(water); gr.userData.water = water;
  const n = Math.floor(R * 7);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; gr.add(mesh(sph(0.28, 8, 6), mat(i % 3 ? '#c9c3d6' : '#b8b3c9'), Math.cos(a) * (R + 0.1), 0.05, Math.sin(a) * (R + 0.1), { s: [1.2, 0.6, 1] })); }
  if (lvl >= 2 && lilies) for (let i = 0; i < 5 + lvl * 2; i++) { const a = i * 2.4, d = R * (0.35 + (i % 3) * 0.2); const pad = mesh(cyl(0.25, 0.25, 0.02, 10), mat('#6fbf6a'), Math.cos(a) * d, 0.03, Math.sin(a) * d, { cast: false }); gr.add(pad); if (i % 2 === 0) gr.add(mesh(sph(0.09, 8, 6), lvl === 3 ? mat('#ffc4ec', { glow: '#ffb3e6', gi: 0.5, gn: 1.8 }) : mat('#ffc4dc'), Math.cos(a) * d, 0.1, Math.sin(a) * d)); }
  if (lvl === 3) {
    gr.add(mesh(cyl(0.6, 0.8, 0.5, 12), mat('#e9e4f5'), 0, 0.2, 0)); gr.add(mesh(cyl(0.12, 0.15, 1.1, 8), mat('#e9e4f5'), 0, 0.8, 0)); gr.add(mesh(cyl(0.5, 0.25, 0.2, 12), mat('#e9e4f5'), 0, 1.35, 0));
    gr.add(mesh(geo('crys2', () => new THREE.OctahedronGeometry(0.25, 0)), mat('#bff7ff', { glow: '#8ff0ff', gi: 0.8, gn: 2 }), 0, 1.75, 0, { s: [1, 1.6, 1] }));
  }
  return gr;
}
export function buildGlimmerTree() {
  const gr = new THREE.Group();
  const trunk = mat('#8a6f8f');
  gr.add(mesh(cyl(1.0, 1.8, 6, 12), trunk, 0, 3, 0));
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; gr.add(mesh(cyl(0.3, 0.7, 2.2, 8), trunk, Math.cos(a) * 1.6, 0.5, Math.sin(a) * 1.6, { r: [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9] })); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4; gr.add(mesh(cyl(0.25, 0.45, 3.5, 8), trunk, Math.cos(a) * 1.4, 6.8, Math.sin(a) * 1.4, { r: [Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7] })); }
  const leafMats = [mat('#b9b0c9'), mat('#c4bcd2'), mat('#aaa2bd')];
  const leaves = [];
  const r = rng(42);
  for (let i = 0; i < 14; i++) { const a = r() * Math.PI * 2, d = i < 2 ? 0 : 1.5 + r() * 2.2; const m = mesh(sph(1.6 + r() * 0.9, 16, 12), leafMats[i % 3], Math.cos(a) * d, 8 + r() * 2.5 - d * 0.3, Math.sin(a) * d); gr.add(m); leaves.push(m); }
  const ped = new THREE.Group(); ped.position.set(0, 0, 3.2); gr.add(ped);
  ped.add(mesh(cyl(0.6, 0.8, 0.8, 8), mat('#e9e4f5'), 0, 0.4, 0));
  const slots = [];
  for (let i = 0; i < 4; i++) { const s = mesh(geo('shard', () => new THREE.OctahedronGeometry(0.16, 0)), mat('#c9a8ff', { glow: '#c9a8ff', gi: 1, gn: 2 }), -0.36 + i * 0.24, 1.0, 0, { s: [0.7, 1.4, 0.7] }); s.visible = false; ped.add(s); slots.push(s); }
  gr.userData = { leaves, slots, leafMats };
  return shadowAll(gr, true, true);
}
export const TREE_LEAF_STAGES = ['#b9b0c9', '#c9b8e0', '#e0b8e8', '#f0b8dc', '#ffb8e0'];
