import { G, DAYS } from './util.js';
import { FESTIVALS, SEASONS, ITEMS, CLOTH_STYLES } from './data.js';

export const SAVE_KEY = 'featherwing_save_v1';

export function defaultPlayer() {
  return { name: 'Wren', body: 1, skin: 2, eyes: 0, eyeColor: '#5a4a8a', hair: 1, hairColor: '#7a4f3a', top: 'c_top_tee_mint', bottom: 'c_bottom_pants_denim', shoes: 'c_shoes_sneakers_cream', hat: '', acc: '' };
}

export function newState() {
  return {
    v: 1, created: Date.now(), started: false,
    player: defaultPlayer(),
    pos: { x: -18, z: 19, zone: 'island', rot: Math.PI },
    glimmer: 500,
    inv: { seed_dewturnip: 4, seed_fairywheat: 4, fsd_tulip_red: 2, fsd_tulip_yellow: 2, wood: 10, stone: 6, cotton: 2, duckfeed: 5, f_chair: 1, f_rug: 1 },
    wardrobe: ['c_top_tee_mint', 'c_top_sweater_lilac', 'c_top_overalls_denim', 'c_bottom_pants_denim', 'c_bottom_skirt_rose', 'c_bottom_shorts_brown', 'c_shoes_sneakers_cream', 'c_shoes_boots_brown', 'c_hat_beanie_butter', 'c_acc_satchel_brown'],
    duckAccs: ['none'],
    recipes: { craft: [], cook: [] },
    farm: {},
    lastTick: 0, lastDay: '',
    forage: { day: '', taken: [] }, shaken: { day: '', ids: [] }, rocks: { day: '', hits: {} },
    placed: { island: [], house: [] }, uid: 1,
    house: { wall: 'wp_cream', floor: 'floor_wood' },
    ducks: [], chickens: [], tamed: [], wildTrust: {}, beehives: {}, tipsSeen: {},
    coop: { lvl: 1, wall: '#f6efe3', roof: '#d9735f', eggs: {}, feeder: 0 }, pond: { lvl: 1, lilies: true },
    friends: {}, requests: { day: '', list: [] },
    quests: { active: {}, done: [] }, counters: {},
    almanac: { flowers: {}, crops: {}, bugs: {}, animals: {} },
    ship: { items: {}, value: 0 },
    market: { week: '', listings: [], cash: 0, log: [] },
    festivalsDone: {}, shards: 0, treeRestored: false,
    shopDay: '', shopClothes: [],
    settings: { controls: 'joystick', quality: 'auto', music: 0.5, sfx: 0.8, timeOffset: 0, seasonOverride: 'auto', forceFestival: false, forceMarket: false, camSens: 1, showTips: true },
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    return migrate(s);
  } catch (e) { console.warn('load failed', e); return null; }
}
function migrate(s) {
  const d = newState();
  for (const k of Object.keys(d)) if (s[k] === undefined) s[k] = d[k];
  s.settings = Object.assign(d.settings, s.settings);
  s.player = Object.assign(defaultPlayer(), s.player);
  s.almanac = Object.assign(d.almanac, s.almanac || {});
  return s;
}
export function saveState() {
  if (!G.state || !G.state.started) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.state)); } catch (e) { console.warn('save failed', e); }
}
export function exportSave() {
  saveState();
  const blob = new Blob([JSON.stringify(G.state)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `featherwing-save-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
export function importSave(file, done) {
  const r = new FileReader();
  r.onload = () => { try { const s = migrate(JSON.parse(r.result)); localStorage.setItem(SAVE_KEY, JSON.stringify(s)); done(true); } catch (e) { done(false); } };
  r.readAsText(file);
}
export function wipeSave() { localStorage.removeItem(SAVE_KEY); }

// ---------- inventory ----------
export function count(id) {
  const inv = G.state.inv;
  if (id === 'anyflower') return Object.keys(inv).filter(k => k.startsWith('flw_')).reduce((a, k) => a + inv[k], 0);
  if (id === 'anymoonlily') return Object.keys(inv).filter(k => k.startsWith('flw_moonlily')).reduce((a, k) => a + inv[k], 0);
  if (id === 'anydish') return Object.keys(inv).filter(k => ITEMS[k]?.cat === 'dish').reduce((a, k) => a + inv[k], 0);
  if (ITEMS[id]?.cat === 'clothing') return G.state.wardrobe.includes(id) ? 1 : 0;
  return inv[id] || 0;
}
export function addItem(id, n = 1, quiet = false) {
  const it = ITEMS[id]; if (!it) { console.warn('unknown item', id); return; }
  if (it.cat === 'clothing') { if (!G.state.wardrobe.includes(id)) G.state.wardrobe.push(id); }
  else if (it.cat === 'duckacc') { if (!G.state.duckAccs.includes(it.dacc)) G.state.duckAccs.push(it.dacc); }
  else G.state.inv[id] = (G.state.inv[id] || 0) + n;
  if (!quiet) G.emit('gotItem', { id, n });
  G.emit('inv');
}
// removes n of id; supports "any*" wildcards (removes cheapest first)
export function removeItem(id, n = 1) {
  const inv = G.state.inv;
  if (id.startsWith('any')) {
    const pred = id === 'anyflower' ? k => k.startsWith('flw_') : id === 'anymoonlily' ? k => k.startsWith('flw_moonlily') : k => ITEMS[k]?.cat === 'dish';
    const keys = Object.keys(inv).filter(pred).sort((a, b) => ITEMS[a].price - ITEMS[b].price);
    for (const k of keys) { while (n > 0 && inv[k] > 0) { inv[k]--; n--; } if (!inv[k]) delete inv[k]; }
  } else {
    inv[id] = (inv[id] || 0) - n; if (inv[id] <= 0) delete inv[id];
  }
  G.emit('inv');
}
export function hasAll(req) { return Object.entries(req).every(([k, n]) => k === 'glimmer' ? G.state.glimmer >= n : count(k) >= n); }
export function takeAll(req) { for (const [k, n] of Object.entries(req)) { if (k === 'glimmer') addGlimmer(-n); else removeItem(k, n); } }
export function addGlimmer(n) { G.state.glimmer = Math.max(0, Math.round(G.state.glimmer + n)); G.emit('money'); }
export function itemName(id) {
  if (id === 'anyflower') return 'Any Flower'; if (id === 'anymoonlily') return 'Any Moonlily'; if (id === 'anydish') return 'Any Dish';
  return ITEMS[id]?.name || id;
}
export function itemIcon(id, cls = '') {
  if (id === 'anyflower') return `<span class="ico ${cls}">💐</span>`;
  if (id === 'anymoonlily') return `<span class="ico ${cls}">🪷</span>`;
  if (id === 'anydish') return `<span class="ico ${cls}">🍽️</span>`;
  const it = ITEMS[id]; if (!it) return '';
  return `<span class="ico ${cls}">${it.icon}${it.dot ? `<i class="dot" style="background:${it.dot}"></i>` : ''}</span>`;
}
export function incCounter(k, n = 1) { G.state.counters[k] = (G.state.counters[k] || 0) + n; }

// ---------- time ----------
export function gameNow() { return new Date(Date.now() + (G.state?.settings.timeOffset || 0)); }
export function dayKey(d = gameNow()) { const s = new Date(d.getTime() - 5 * 3600e3); return `${s.getFullYear()}-${String(s.getMonth() + 1).padStart(2, '0')}-${String(s.getDate()).padStart(2, '0')}`; }
export function weekKey(d = gameNow()) { const s = new Date(d.getTime() - 5 * 3600e3); const sat = new Date(s); sat.setDate(s.getDate() + ((6 - s.getDay() + 7) % 7)); return dayKey(new Date(sat.getTime() + 6 * 3600e3)); }
export function seasonOf(d = gameNow()) {
  const o = G.state?.settings.seasonOverride; if (o && o !== 'auto') return o;
  const m = d.getMonth(); return m >= 2 && m <= 4 ? 'spring' : m >= 5 && m <= 7 ? 'summer' : m >= 8 && m <= 10 ? 'autumn' : 'winter';
}
export function hourF(d = gameNow()) { return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; }
import { rng } from './util.js';
export function weatherOf(dk = dayKey(), season = seasonOf()) {
  if (G.state?.settings.weatherOverride && G.state.settings.weatherOverride !== 'auto') return G.state.settings.weatherOverride;
  const r = rng('wx' + dk)();
  const rainP = season === 'summer' ? 0.14 : season === 'winter' ? 0.22 : 0.2;
  if (r < 0.52) return 'sunny';
  if (r < 0.7) return 'cloudy';
  if (r < 0.7 + rainP) return season === 'winter' ? 'snow' : 'rain';
  return 'fog';
}
export function festivalToday(d = gameNow()) {
  const s = new Date(d.getTime() - 5 * 3600e3);
  for (const [id, f] of Object.entries(FESTIVALS)) if (s.getMonth() + 1 === f.month && s.getDate() === f.day) return id;
  if (G.state?.settings.forceFestival) { const se = seasonOf(d); return Object.keys(FESTIVALS).find(k => FESTIVALS[k].season === se); }
  return null;
}
export function isMarketDay(d = gameNow()) { const s = new Date(d.getTime() - 5 * 3600e3); return s.getDay() === 6 || !!G.state?.settings.forceMarket; }
export function dayName(d = gameNow()) { return DAYS[d.getDay()]; }
export { SEASONS };
