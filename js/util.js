import * as THREE from 'three';

export const G = {
  // filled in at runtime: scene, camera, renderer, state, player, world, ui ...
  listeners: {},
  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); },
  emit(ev, data) { for (const fn of this.listeners[ev] || []) { try { fn(data); } catch (e) { console.error(e); } } },
};

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function rng(seed) { let s = (typeof seed === 'string' ? hash(seed) : seed) || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const pick = (arr, r = Math.random) => arr[Math.floor(r() * arr.length)];
export const angleLerp = (a, b, t) => { let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return a + d * t; };

// value noise
function hn(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hn(xi, yi), hn(xi + 1, yi), u), lerp(hn(xi, yi + 1), hn(xi + 1, yi + 1), u), v);
}

// island shape (mirrored in water shader)
export function islandR(theta) {
  return 52 + 4 * Math.sin(3 * theta + 1) + 2.5 * Math.sin(5 * theta + 2) + 1.5 * Math.sin(7 * theta + 0.5) + 1 * Math.sin(11 * theta);
}
export function shoreDist(x, z) { return Math.hypot(x, z) - islandR(Math.atan2(z, x)); }
export const WATER_Y = -0.35;
export function groundY(x, z) {
  const d = shoreDist(x, z);
  if (d < -6) return 0;
  if (d < 0) { const t = (d + 6) / 6; return -0.35 * t * t; }
  return Math.max(-3, -0.35 - d * 0.35);
}

// ---------- toon materials ----------
let gradTex = null;
export function gradient() {
  if (gradTex) return gradTex;
  const data = new Uint8Array([105, 165, 215, 255]);
  gradTex = new THREE.DataTexture(data, 4, 1, THREE.RedFormat);
  gradTex.minFilter = gradTex.magFilter = THREE.NearestFilter;
  gradTex.needsUpdate = true;
  return gradTex;
}
const matCache = new Map();
export const glowMats = []; // materials whose emissive scales with night
export function mat(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshToonMaterial({ color, gradientMap: gradient() });
  if (o.emissive) { m.emissive = new THREE.Color(o.emissive); m.emissiveIntensity = o.ei ?? 1; }
  if (o.glow) { m.emissive = new THREE.Color(o.glow); m.userData.glowBase = o.gi ?? 0.25; m.userData.glowNight = o.gn ?? 1.2; m.emissiveIntensity = m.userData.glowBase; glowMats.push(m); }
  if (o.opacity !== undefined) { m.transparent = true; m.opacity = o.opacity; m.depthWrite = o.opacity > 0.8; }
  if (o.side) m.side = o.side;
  if (o.map) m.map = o.map;
  matCache.set(key, m);
  return m;
}
export function basic(color, o = {}) {
  const key = 'b' + color + JSON.stringify(o);
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshBasicMaterial({ color, transparent: o.opacity !== undefined, opacity: o.opacity ?? 1, depthWrite: o.opacity === undefined, side: o.side || THREE.FrontSide });
  if (o.blend) m.blending = THREE.AdditiveBlending;
  matCache.set(key, m);
  return m;
}

// geometry cache
const geoCache = new Map();
export function geo(key, make) { if (!geoCache.has(key)) geoCache.set(key, make()); return geoCache.get(key); }
export const box = (w, h, d) => geo(`box${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
export const sph = (r, ws = 16, hs = 12) => geo(`sph${r},${ws},${hs}`, () => new THREE.SphereGeometry(r, ws, hs));
export const cyl = (rt, rb, h, s = 16) => geo(`cyl${rt},${rb},${h},${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s));
export const cone = (r, h, s = 16) => geo(`cone${r},${h},${s}`, () => new THREE.ConeGeometry(r, h, s));
export const tor = (r, t, rs = 8, ts = 20, arc = Math.PI * 2) => geo(`tor${r},${t},${rs},${ts},${arc}`, () => new THREE.TorusGeometry(r, t, rs, ts, arc));
export const capsule = (r, l) => geo(`cap${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 6, 12));

export function mesh(g, m, x = 0, y = 0, z = 0, opts = {}) {
  const me = new THREE.Mesh(g, m);
  me.position.set(x, y, z);
  if (opts.s) { if (typeof opts.s === 'number') me.scale.setScalar(opts.s); else me.scale.set(...opts.s); }
  if (opts.r) me.rotation.set(...opts.r);
  me.castShadow = opts.cast !== false;
  me.receiveShadow = !!opts.recv;
  return me;
}
export function shadowAll(obj, cast = true, recv = false) { obj.traverse(o => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = recv; } }); return obj; }

// canvas textures
export function patternTex(base, alt, pat, rep = 1) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 128, 128); g.fillStyle = alt; g.strokeStyle = alt;
  if (pat === 'stripes') { for (let x = 0; x < 128; x += 32) g.fillRect(x, 0, 14, 128); }
  else if (pat === 'stars') { const r = rng(7); for (let i = 0; i < 22; i++) { const x = r() * 128, y = r() * 128, s = 1 + r() * 2.5; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); } }
  else if (pat === 'dots') { for (let y = 0; y < 128; y += 32) for (let x = 0; x < 128; x += 32) { g.beginPath(); g.arc(x + ((y / 32) % 2) * 16 + 8, y + 8, 5, 0, 7); g.fill(); } }
  else if (pat === 'planks') { g.lineWidth = 3; for (let y = 0; y <= 128; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); } for (let y = 0; y < 128; y += 32) { const x = (y * 1.7) % 128; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } }
  else if (pat === 'checker') { for (let y = 0; y < 128; y += 32) for (let x = 0; x < 128; x += 32) if (((x + y) / 32) % 2) g.fillRect(x, y, 32, 32); }
  else if (pat === 'diamond') { for (let y = 0; y < 128; y += 32) for (let x = 0; x < 128; x += 32) { g.beginPath(); g.moveTo(x + 16, y + 4); g.lineTo(x + 28, y + 16); g.lineTo(x + 16, y + 28); g.lineTo(x + 4, y + 16); g.fill(); } }
  else if (pat === 'stone') { const r = rng(3); for (let i = 0; i < 30; i++) { g.globalAlpha = 0.35; g.beginPath(); g.ellipse(r() * 128, r() * 128, 8 + r() * 10, 6 + r() * 8, r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function fmtTime(d) { let h = d.getHours(), m = d.getMinutes(); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')} ${ap}`; }
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
