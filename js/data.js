// ===== Featherwing game data =====
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const ALL_SEASONS = SEASONS.slice();
export const SEASON_ICON = { spring: '🌸', summer: '☀️', autumn: '🍂', winter: '❄️' };

export const ITEMS = {};
function add(id, o) { ITEMS[id] = Object.assign({ id, price: 10, cat: 'misc', icon: '❔', name: id }, o); return ITEMS[id]; }

// ---------- Crops ----------
export const CROPS = {
  dewturnip:   { name: 'Dewdrop Turnip', icon: '🥔', seasons: ['spring', 'autumn', 'winter'], grow: 30, price: 35, seed: 12, color: '#f6e6f7', shape: 'root' },
  starcarrot:  { name: 'Star Carrot', icon: '🥕', seasons: ['spring', 'summer'], grow: 45, price: 48, seed: 18, color: '#ff9a4d', shape: 'root' },
  fairywheat:  { name: 'Fairy Wheat', icon: '🌾', seasons: ALL_SEASONS, grow: 25, price: 18, seed: 6, color: '#f2d27a', shape: 'stalk' },
  moonberry:   { name: 'Moonberry', icon: '🫐', seasons: ALL_SEASONS, grow: 60, price: 30, seed: 30, regrow: 30, color: '#7b8cff', glow: true, shape: 'bush' },
  sunmelon:    { name: 'Sunmelon', icon: '🍈', seasons: ['summer'], grow: 90, price: 140, seed: 45, color: '#ffd34d', shape: 'melon' },
  emberpumpkin:{ name: 'Ember Pumpkin', icon: '🎃', seasons: ['autumn'], grow: 100, price: 170, seed: 50, color: '#ff8a3d', shape: 'melon' },
  frostleek:   { name: 'Frost Leek', icon: '🥬', seasons: ['autumn', 'winter'], grow: 40, price: 52, seed: 20, color: '#d4f0ff', shape: 'stalk' },
  // hybrids (grow in any season)
  duskmelon:   { name: 'Duskmelon', icon: '🍉', seasons: ALL_SEASONS, hybrid: true, grow: 90, price: 360, color: '#a56bff', glow: true, shape: 'melon' },
  twinkleradish:{ name: 'Twinkle Radish', icon: '🍠', seasons: ALL_SEASONS, hybrid: true, grow: 40, price: 125, color: '#ff7fc8', shape: 'root' },
  crystalleek: { name: 'Crystal Leek', icon: '💠', seasons: ALL_SEASONS, hybrid: true, grow: 50, price: 150, color: '#9ff3ff', glow: true, shape: 'stalk' },
  embergrain:  { name: 'Ember Grain', icon: '🔥', seasons: ALL_SEASONS, hybrid: true, grow: 45, price: 140, color: '#ff6a3d', glow: true, shape: 'stalk' },
};
export const CROP_HYBRIDS = [
  ['moonberry', 'sunmelon', 'duskmelon'],
  ['dewturnip', 'starcarrot', 'twinkleradish'],
  ['frostleek', 'moonberry', 'crystalleek'],
  ['emberpumpkin', 'fairywheat', 'embergrain'],
];
for (const [id, c] of Object.entries(CROPS)) {
  add(id, { name: c.name, icon: c.icon, price: c.price, cat: 'crop', glow: c.glow });
  add('seed_' + id, { name: c.name + ' Seeds', icon: '🌱', price: c.seed || Math.round(c.price / 3), cat: 'seed', crop: id, dot: c.color });
}

// ---------- Flowers ----------
export const FLOWER_SPECIES = {
  rose:     { name: 'Rose', icon: '🌹', price: 22 },
  tulip:    { name: 'Tulip', icon: '🌷', price: 18 },
  moonlily: { name: 'Moonlily', icon: '🪷', price: 30, glow: true },
};
export const FLOWER_COLORS = {
  red: '#ff5a6e', yellow: '#ffd84d', white: '#fffaf2', blue: '#5f8dff',
  pink: '#ff9fd0', orange: '#ff9a3c', purple: '#a35cff', lavender: '#c9b2ff', green: '#8fe08a',
  starlit: '#c9fbff', aurora: '#7fffd4', midnight: '#4b3aa8',
};
export const FLOWER_TIER = { red: 1, yellow: 1, white: 1, blue: 1.4, pink: 2, orange: 2, purple: 2, lavender: 2, green: 2, starlit: 5, aurora: 5, midnight: 5 };
export const FLOWER_BREED = {
  'red+white': 'pink', 'red+yellow': 'orange', 'blue+white': 'lavender', 'blue+yellow': 'green', 'blue+red': 'purple',
  'orange+purple': 'starlit', 'lavender+pink': 'aurora', 'green+purple': 'midnight',
};
export function breedKey(a, b) { return [a, b].sort().join('+'); }
const cap = s => s[0].toUpperCase() + s.slice(1);
for (const [sp, s] of Object.entries(FLOWER_SPECIES)) {
  for (const [col, hex] of Object.entries(FLOWER_COLORS)) {
    add(`flw_${sp}_${col}`, { name: `${cap(col)} ${s.name}`, icon: s.icon, dot: hex, price: Math.round(s.price * FLOWER_TIER[col]), cat: 'flower', species: sp, color: col, glow: s.glow || FLOWER_TIER[col] >= 5 });
    add(`fsd_${sp}_${col}`, { name: `${cap(col)} ${s.name} Seeds`, icon: '🌱', dot: hex, price: Math.round(s.price * 0.6 * FLOWER_TIER[col]), cat: 'seed', species: sp, color: col });
  }
}

// ---------- Forage & materials ----------
add('shell', { name: 'Spiral Shell', icon: '🐚', price: 15, cat: 'forage' });
add('clam', { name: 'Sea Clam', icon: '🦪', price: 22, cat: 'forage' });
add('glowshroom', { name: 'Glowshroom', icon: '🍄', price: 25, cat: 'forage', glow: true });
add('wildherb', { name: 'Wild Herb', icon: '🌿', price: 12, cat: 'forage' });
add('wildberry', { name: 'Wildberry', icon: '🍒', price: 14, cat: 'forage' });
add('fairydust', { name: 'Fairy Dust', icon: '✨', price: 30, cat: 'forage', glow: true });
add('apple', { name: 'Dew Apple', icon: '🍎', price: 20, cat: 'forage' });
add('peach', { name: 'Blush Peach', icon: '🍑', price: 24, cat: 'forage' });
add('hazelnut', { name: 'Hazelnut', icon: '🌰', price: 18, cat: 'forage' });
add('cotton', { name: 'Cotton Boll', icon: '☁️', price: 14, cat: 'material' });
add('honey', { name: 'Wild Honey', icon: '🍯', price: 42, cat: 'forage' });
add('milk', { name: 'Fresh Milk', icon: '🥛', price: 38, cat: 'animal' });
add('wool', { name: 'Soft Wool', icon: '🧶', price: 46, cat: 'material' });
add('bunnyfluff', { name: 'Bunny Fluff', icon: '🐇', price: 52, cat: 'material' });
add('chickenegg', { name: 'Chicken Egg', icon: '🥚', price: 26, cat: 'animal' });
add('goldchickenegg', { name: 'Golden Hen Egg', icon: '🌟', price: 150, cat: 'animal' });
add('wood', { name: 'Wood', icon: '🪵', price: 5, cat: 'material' });
add('stone', { name: 'Stone', icon: '🪨', price: 4, cat: 'material' });
add('clay', { name: 'Clay', icon: '🟤', price: 6, cat: 'material' });
add('fiber', { name: 'Fiber', icon: '🧵', price: 3, cat: 'material' });
add('amethyst', { name: 'Amethyst', icon: '💎', price: 80, cat: 'material' });
add('moonstone', { name: 'Moonstone', icon: '🌙', price: 120, cat: 'material' });
add('feather', { name: 'Soft Feather', icon: '🪶', price: 18, cat: 'duck' });
add('duckegg', { name: 'Duck Egg', icon: '🥚', price: 28, cat: 'duck' });
add('goldegg', { name: 'Golden Egg', icon: '🌟', price: 160, cat: 'duck' });
add('duckfeed', { name: 'Duck Feed', icon: '🌽', price: 8, cat: 'duck' });
add('glimmershard', { name: 'Glimmer Shard', icon: '🔮', price: 0, cat: 'special', nosell: true });

// ---------- Dishes ----------
export const COOK_RECIPES = {
  turnipsoup: { name: 'Turnip Soup', icon: '🍲', price: 95, in: { dewturnip: 2 } },
  herbaltea: { name: 'Herbal Tea', icon: '🍵', price: 40, in: { wildherb: 2 } },
  fairybread: { name: 'Fairy Bread', icon: '🍞', price: 75, in: { fairywheat: 2, fairydust: 1 } },
  berrytart: { name: 'Moonberry Tart', icon: '🥧', price: 120, in: { moonberry: 2, fairywheat: 1 } },
  shroomstew: { name: 'Glowshroom Stew', icon: '🍛', price: 110, in: { glowshroom: 2, wildherb: 1 } },
  leekscramble: { name: 'Leek & Egg Scramble', icon: '🍳', price: 130, in: { frostleek: 1, duckegg: 1 } },
  carrotcake: { name: 'Star Carrot Cake', icon: '🍰', price: 190, in: { starcarrot: 2, fairywheat: 1, duckegg: 1 } },
  pumpkinpie: { name: 'Ember Pumpkin Pie', icon: '🥮', price: 320, in: { emberpumpkin: 1, fairywheat: 1, duckegg: 1 } },
  chowder: { name: 'Seaside Chowder', icon: '🥣', price: 140, in: { clam: 2, frostleek: 1 } },
  sorbet: { name: 'Sunmelon Sorbet', icon: '🍧', price: 260, in: { sunmelon: 1, wildberry: 2 } },
  fruitsalad: { name: 'Orchard Salad', icon: '🥗', price: 90, in: { apple: 1, peach: 1, wildberry: 1 } },
  dreamsundae: { name: 'Duskmelon Dream', icon: '🍨', price: 640, in: { duskmelon: 1, moonberry: 1, goldegg: 1 }, glow: true },
  honeytoast: { name: 'Honey Fairy Toast', icon: '🍯', price: 135, in: { fairywheat: 2, honey: 1 } },
  warmmilk: { name: 'Spiced Warm Milk', icon: '🥛', price: 110, in: { milk: 1, honey: 1 } },
  nutcookies: { name: 'Hazelnut Cookies', icon: '🍪', price: 145, in: { hazelnut: 2, fairywheat: 1, chickenegg: 1 } },
  applepie: { name: 'Warm Apple Pie', icon: '🥧', price: 185, in: { apple: 2, fairywheat: 1, honey: 1 } },
  omelette: { name: 'Fluffy Cheese Omelette', icon: '🍳', price: 165, in: { chickenegg: 2, milk: 1, wildherb: 1 } },
  berryparfait: { name: 'Honey Berry Parfait', icon: '🍨', price: 175, in: { milk: 1, honey: 1, wildberry: 2 } },
};
for (const [id, r] of Object.entries(COOK_RECIPES)) add(id, { name: r.name, icon: r.icon, price: r.price, cat: 'dish', glow: r.glow });

// ---------- Furniture (placeable) ----------
export const FURN = {
  chair:      { name: 'Wooden Chair', icon: '🪑', price: 70, model: 'chair', color: '#c89a6a' },
  table:      { name: 'Round Table', icon: '🟫', price: 110, model: 'table', color: '#c89a6a' },
  bookshelf:  { name: 'Bookshelf', icon: '📚', price: 160, model: 'shelf', color: '#a8774f' },
  rug:        { name: 'Lilac Rug', icon: '🟪', price: 90, model: 'rug', color: '#c9a8f0', flat: true, size: [2, 2] },
  quilt:      { name: 'Patchwork Rug', icon: '🧶', price: 150, model: 'quilt', color: '#f5b9c8', flat: true, size: [2, 2] },
  glowlamp:   { name: 'Glowshroom Lamp', icon: '🍄', price: 140, model: 'shroomlamp', color: '#7ff0e0', glow: true },
  pottedplant:{ name: 'Potted Fern', icon: '🪴', price: 60, model: 'pot', color: '#d98a5f' },
  vase:       { name: 'Flower Vase', icon: '🏺', price: 85, model: 'vase', color: '#9cc8f5' },
  lantern:    { name: 'Fairy Lantern', icon: '🏮', price: 130, model: 'lantern', color: '#ffd27a', glow: true },
  crystalball:{ name: 'Crystal Ball', icon: '🔮', price: 320, model: 'crystal', color: '#c9a8ff', glow: true },
  bench:      { name: 'Stone Bench', icon: '🪨', price: 120, model: 'bench', color: '#d3cfe0', size: [2, 1] },
  fence:      { name: 'Wooden Fence', icon: '🚧', price: 20, model: 'fence', color: '#e8d3b0' },
  stonepath:  { name: 'Stone Path', icon: '⬜', price: 10, model: 'path', color: '#d9d4e6', flat: true },
  arch:       { name: 'Flower Arch', icon: '🌸', price: 260, model: 'arch', color: '#f6c1d9', size: [2, 1] },
  stool:      { name: 'Mushroom Stool', icon: '🍄', price: 80, model: 'stool', color: '#ff7f8f' },
  chime:      { name: 'Shell Wind Chime', icon: '🎐', price: 95, model: 'chime', color: '#bfe8ff' },
  duckstatue: { name: 'Duck Statue', icon: '🦆', price: 240, model: 'duckstatue', color: '#e9e4f5' },
  cushion:    { name: 'Feather Cushion', icon: '🛋️', price: 90, model: 'cushion', color: '#ffd9a8' },
  clock:      { name: 'Grandfather Clock', icon: '🕰️', price: 280, model: 'clock', color: '#8f5f3f' },
  musicbox:   { name: 'Music Box', icon: '🎶', price: 300, model: 'musicbox', color: '#f2c0d0' },
  garland:    { name: 'Star Garland', icon: '⭐', price: 150, model: 'garland', color: '#fff2a8', glow: true, size: [2, 1] },
  sofa:       { name: 'Cloud Sofa', icon: '☁️', price: 380, model: 'sofa', color: '#bfe3ff', size: [2, 1] },
  armchair:   { name: 'Velvet Armchair', icon: '💺', price: 240, model: 'armchair', color: '#b58bd8' },
  planter:    { name: 'Flower Planter', icon: '🌼', price: 110, model: 'planter', color: '#c89a6a' },
  lamppost:   { name: 'Moon Lamp Post', icon: '🌙', price: 200, model: 'lamppost', color: '#4a4f7a', glow: true },
  duckbath:   { name: 'Duck Bath', icon: '⛲', price: 220, model: 'birdbath', color: '#d3cfe0' },
  starlantern:{ name: 'Starfall Lantern', icon: '🌠', price: 500, model: 'lantern', color: '#9fd8ff', glow: true },
  bloomarch:  { name: 'Bloom Fair Arch', icon: '💐', price: 500, model: 'arch', color: '#ffe08a', size: [2, 1] },
  lanternpole:{ name: 'Lantern Night Pole', icon: '🎑', price: 500, model: 'lamppost', color: '#ff9f7a', glow: true },
  harvestscare:{ name: 'Harvest Scarecrow', icon: '🌾', price: 500, model: 'scarecrow', color: '#e0a060' },
  scarecrow:  { name: 'Scarecrow', icon: '🧑‍🌾', price: 180, model: 'scarecrow', color: '#c9a06a' },
  bed2:       { name: 'Daydream Bed', icon: '🛏️', price: 420, model: 'bed', color: '#c9b2ff', size: [2, 2] },
  // Phase 1 functional homestead structures
  beehive:    { name: 'Cozy Beehive', icon: '🐝', price: 220, model: 'beehive', color: '#f2c15a' },
  butterflygarden: { name: 'Butterfly Garden', icon: '🦋', price: 260, model: 'butterflygarden', color: '#ff9fd0', size: [2, 1] },
  barn:       { name: 'Pasture Shelter', icon: '🛖', price: 320, model: 'barn', color: '#d98a6c', size: [2, 2] },
  den:        { name: 'Woodland Den', icon: '🪵', price: 260, model: 'den', color: '#8a6a4a', size: [2, 1] },
  birdperch:  { name: 'Owl Perch', icon: '🦉', price: 190, model: 'birdperch', color: '#a8774f' },
  sewingtable:{ name: 'Sewing Loom', icon: '🧵', price: 240, model: 'sewingtable', color: '#c89a6a', size: [2, 1] },
  // Creature-themed decor (unlocked by catching bugs / taming wild animals)
  bunnyplush: { name: 'Bunny Plush', icon: '🐇', price: 180, model: 'bunnyplush', color: '#fbf8f2' },
  woolsofa:   { name: 'Wool Cloud Sofa', icon: '🐑', price: 420, model: 'woolsofa', color: '#fff8ef', size: [2, 1] },
  foxcushion: { name: 'Fox Nap Cushion', icon: '🦊', price: 210, model: 'foxcushion', color: '#e67e3e' },
  antlerarch: { name: 'Fawn Flower Arch', icon: '🦌', price: 360, model: 'antlerarch', color: '#c4966c', size: [2, 1] },
  owlclock:   { name: 'Owl Cuckoo Clock', icon: '🦉', price: 320, model: 'owlclock', color: '#8f5f3f' },
  acornstool: { name: 'Acorn Cap Stool', icon: '🌰', price: 140, model: 'acornstool', color: '#8f572e' },
  butterflyarch: { name: 'Monarch Arch', icon: '🦋', price: 340, model: 'butterflyarch', color: '#ff8a3d', size: [2, 1] },
  butterflylamp: { name: 'Moonwing Lamp', icon: '💠', price: 280, model: 'butterflylamp', color: '#9fd8ff', glow: true },
  mothmobile: { name: 'Starlight Mobile', icon: '✨', price: 310, model: 'mothmobile', color: '#d7b8ff', glow: true },
  honeycomblamp: { name: 'Honeycomb Lamp', icon: '🍯', price: 240, model: 'honeycomblamp', color: '#ffd84d', glow: true },
};
for (const [id, f] of Object.entries(FURN)) add('f_' + id, { name: f.name, icon: f.icon, price: f.price, cat: 'furniture', furn: id, glow: f.glow });

export const WALLPAPERS = {
  wp_cream:   { name: 'Cream Plaster', base: '#f7eedf', pat: 'plain', alt: '#efe2cd' },
  wp_lilac:   { name: 'Lilac Stripes', base: '#e6dcf7', pat: 'stripes', alt: '#d3c3f0' },
  wp_stars:   { name: 'Starry Night', base: '#3a3f7a', pat: 'stars', alt: '#ffe9a8' },
  wp_leaves:  { name: 'Fern Leaves', base: '#dff0dc', pat: 'dots', alt: '#a8d8a0' },
  wp_wood:    { name: 'Cabin Wood', base: '#c99a6c', pat: 'planks', alt: '#b5865a' },
  wp_rose:    { name: 'Rosy Damask', base: '#fbe1e8', pat: 'diamond', alt: '#f3bccb' },
};
export const FLOORS = {
  floor_wood:   { name: 'Honey Planks', base: '#d7a774', pat: 'planks', alt: '#c49260' },
  floor_check:  { name: 'Cafe Checker', base: '#fff6ea', pat: 'checker', alt: '#c9b2e8' },
  floor_moss:   { name: 'Moss Carpet', base: '#9ccf8a', pat: 'dots', alt: '#86bd73' },
  floor_tile:   { name: 'Sea Tiles', base: '#bfe6ef', pat: 'checker', alt: '#9fd3e0' },
  floor_cloud:  { name: 'Cloud Carpet', base: '#f0f4ff', pat: 'dots', alt: '#dbe4ff' },
};
for (const [id, w] of Object.entries(WALLPAPERS)) add(id, { name: w.name + ' Wallpaper', icon: '🧻', dot: w.base, price: 120, cat: 'wallpaper' });
for (const [id, w] of Object.entries(FLOORS)) add(id, { name: w.name + ' Floor', icon: '🟫', dot: w.base, price: 120, cat: 'floor' });

// ---------- Clothing ----------
export const CLOTH_COLORS = {
  mint: '#9de0c8', lilac: '#c6a8ef', rose: '#f5a3b8', sky: '#9cc8f5', butter: '#f7e08b', cream: '#fbf1e1',
  denim: '#6c86b8', forest: '#5c9a6e', plum: '#7a4f8f', coral: '#ff8f7a', charcoal: '#4a4a5a', brown: '#9a6b4a',
};
export const CLOTH_STYLES = {
  top: { tee: ['T-Shirt', '👕', 80], sweater: ['Cozy Sweater', '🧶', 140], hoodie: ['Hoodie', '🧥', 160], dress: ['Sundress', '👗', 180], overalls: ['Overalls', '👖', 170], robe: ['Mage Robe', '🥻', 220] },
  bottom: { pants: ['Trousers', '👖', 100], shorts: ['Shorts', '🩳', 80], skirt: ['Skirt', '👗', 110] },
  shoes: { sneakers: ['Sneakers', '👟', 90], boots: ['Boots', '🥾', 120], slippers: ['Slippers', '🥿', 70] },
  hat: { beret: ['Beret', '🎨', 110], witch: ['Witch Hat', '🧙', 200], flowercrown: ['Flower Crown', '🌼', 180], cap: ['Cap', '🧢', 90], feather: ['Feather Hat', '🪶', 160], mushroom: ['Mushroom Cap', '🍄', 170], beanie: ['Beanie', '🧢', 90] },
  acc: { glasses: ['Round Glasses', '👓', 120], backpack: ['Backpack', '🎒', 150], wings: ['Fairy Wings', '🦋', 400], scarf: ['Scarf', '🧣', 100], satchel: ['Satchel', '👜', 130] },
};
export const SLOT_NAMES = { top: 'Tops', bottom: 'Bottoms', shoes: 'Shoes', hat: 'Hats', acc: 'Accessories' };
for (const [slot, styles] of Object.entries(CLOTH_STYLES)) {
  for (const [style, [nm, icon, pr]] of Object.entries(styles)) {
    for (const [cn, hex] of Object.entries(CLOTH_COLORS)) {
      add(`c_${slot}_${style}_${cn}`, { name: `${cap(cn)} ${nm}`, icon, dot: hex, price: pr, cat: 'clothing', slot, style, color: hex });
    }
  }
}

// ---------- Duck customization ----------
export const DUCK_COLORS = {
  white: { name: 'Snow White', body: '#fbf8f2', head: '#fbf8f2', wing: '#ece6dc', price: 300 },
  mallard: { name: 'Mallard', body: '#b9a58a', head: '#2f7d5a', wing: '#8a7560', price: 350 },
  chestnut: { name: 'Chestnut', body: '#a8724a', head: '#7d5034', wing: '#8a5a3a', price: 350 },
  golden: { name: 'Golden-Crest', body: '#ffe7a3', head: '#ffd36b', wing: '#f5c96a', price: 600 },
};
export const DUCK_ACCS = {
  none: { name: 'None', icon: '∅' },
  bow: { name: 'Ribbon Bow', icon: '🎀', price: 80 },
  flower: { name: 'Daisy Clip', icon: '🌼', price: 80 },
  tophat: { name: 'Tiny Top Hat', icon: '🎩', price: 150 },
  scarf: { name: 'Knit Scarf', icon: '🧣', price: 100 },
  crown: { name: 'Fairy Crown', icon: '👑', price: 400 },
};
for (const [id, a] of Object.entries(DUCK_ACCS)) if (id !== 'none') add('dacc_' + id, { name: 'Duck ' + a.name, icon: a.icon, price: a.price, cat: 'duckacc', dacc: id });
export const COOP_LEVELS = [
  null,
  { name: 'Cozy Coop', cap: 4 },
  { name: 'Cottage Coop', cap: 8, cost: { glimmer: 1200, wood: 20, stone: 10 } },
  { name: 'Grand Roost', cap: 12, cost: { glimmer: 3500, wood: 40, stone: 25, amethyst: 2 }, feeder: true },
];
export const CHICKEN_COLORS = {
  white: { name: 'Snow Hen', body: '#fbf8f2', comb: '#e84d5f', wing: '#ebe4d8', price: 260 },
  speckled: { name: 'Speckled Hen', body: '#c99b72', comb: '#e84d5f', wing: '#9c7252', price: 300 },
  golden: { name: 'Golden Hen', body: '#ffd97a', comb: '#ff6b5a', wing: '#f0b84d', price: 520 },
};
export const WILD_ANIMALS = {
  bunny: { name: 'Meadow Bunny', icon: '🐇', biome: 'meadow', treat: 'starcarrot', altTreat: 'dewturnip', trustNeed: 2, shelter: 'barn', drop: 'bunnyfluff', decorUnlock: 'f_bunnyplush', color: '#f7f2eb', desc: 'Loves Star Carrots & Turnips. Shares soft Bunny Fluff for clothes crafting.' },
  goat: { name: 'Mini Goat', icon: '🐐', biome: 'meadow', treat: 'fairywheat', altTreat: 'apple', trustNeed: 3, shelter: 'barn', drop: 'milk', extraDrop: 'wool', decorUnlock: 'f_woolsofa', color: '#e9dfd0', desc: 'Loves Fairy Wheat & Apples. Gives Fresh Milk and Soft Wool.' },
  fox: { name: 'Woodland Fox', icon: '🦊', biome: 'forest', treat: 'wildberry', altTreat: 'duckegg', trustNeed: 3, shelter: 'den', drop: 'glowshroom', extraDrop: 'amethyst', decorUnlock: 'f_foxcushion', color: '#e67e3e', desc: 'Loves Wildberries & Eggs. Forages mushrooms and shiny gems daily.' },
  deer: { name: 'Starlight Fawn', icon: '🦌', biome: 'glade', treat: 'apple', altTreat: 'moonberry', trustNeed: 3, shelter: 'barn', drop: 'fairydust', extraDrop: 'wildherb', decorUnlock: 'f_antlerarch', color: '#c4966c', desc: 'Loves Apples & Moonberries. Leaves sparkling Fairy Dust each morning.' },
  owl: { name: 'Meadow Owl', icon: '🦉', biome: 'forest', treat: 'hazelnut', altTreat: 'wildberry', trustNeed: 2, shelter: 'birdperch', drop: 'feather', extraDrop: 'moonstone', decorUnlock: 'f_owlclock', color: '#a88a70', desc: 'Loves Hazelnuts & Berries. Brings soft feathers and rare moonstones.' },
  hedgehog: { name: 'Cozy Hedgehog', icon: '🦔', biome: 'woods', treat: 'hazelnut', altTreat: 'apple', trustNeed: 2, shelter: 'den', drop: 'hazelnut', extraDrop: 'seed_fairywheat', decorUnlock: 'f_acornstool', color: '#8f725a', desc: 'Loves Hazelnuts & Apples. Finds extra nuts and seeds around the farm.' },
};
export const BUGS = {
  monarch: { name: 'Monarch Butterfly', icon: '🦋', kind: 'butterfly', color: '#ff8a3d', price: 32, decorUnlock: 'f_butterflyarch', area: 'meadow' },
  moonwing: { name: 'Moonwing Butterfly', icon: '🦋', kind: 'butterfly', color: '#9fd8ff', glow: true, price: 65, decorUnlock: 'f_butterflylamp', area: 'glade' },
  swallowtail: { name: 'Pastel Swallowtail', icon: '🦋', kind: 'butterfly', color: '#ffb3df', price: 40, decorUnlock: 'f_butterflygarden', area: 'meadow' },
  starlightmoth: { name: 'Starlight Moth', icon: '✨', kind: 'butterfly', color: '#d7b8ff', glow: true, price: 75, decorUnlock: 'f_mothmobile', area: 'night' },
  bumblebee: { name: 'Fluffy Bumblebee', icon: '🐝', kind: 'bee', color: '#ffd84d', price: 28, decorUnlock: 'f_honeycomblamp', area: 'flowers' },
};
for (const [id, b] of Object.entries(BUGS)) add('bug_' + id, { name: b.name, icon: b.icon, dot: b.color, price: b.price, cat: 'bug', bug: id, glow: b.glow });
export const POND_LEVELS = [
  null,
  { name: 'Puddle Pond', r: 1.8, happy: 0 },
  { name: 'Lily Pond', r: 2.8, happy: 5, cost: { glimmer: 900, stone: 15, clay: 6 } },
  { name: 'Crystal Fountain', r: 3.6, happy: 10, cost: { glimmer: 3000, stone: 30, moonstone: 1, fairydust: 5 } },
];
export const PAINT = ['#f6efe3', '#f5c6d6', '#c9e6f5', '#d8f0c8', '#e3d4f5', '#fff0a8', '#e9b08a', '#b9c3d9'];
export const ROOF_PAINT = ['#d9735f', '#8a6fd1', '#4fa3a5', '#e6a14f', '#6a8f5a', '#5a6a9a', '#c95f8f', '#7a5a4a'];

// ---------- Crafting recipes ----------
export const CRAFT_RECIPES = {
  duckfeed: { out: 'duckfeed', n: 5, in: { fairywheat: 2 } },
  f_chair: { out: 'f_chair', in: { wood: 4 } },
  f_table: { out: 'f_table', in: { wood: 6 } },
  f_fence: { out: 'f_fence', n: 4, in: { wood: 2 } },
  f_stonepath: { out: 'f_stonepath', n: 4, in: { stone: 2 } },
  f_lantern: { out: 'f_lantern', in: { wood: 2, fairydust: 2 } },
  f_pottedplant: { out: 'f_pottedplant', in: { clay: 2, wildherb: 1 } },
  f_vase: { out: 'f_vase', in: { clay: 2, anyflower: 1 } },
  f_bookshelf: { out: 'f_bookshelf', in: { wood: 8 } },
  f_rug: { out: 'f_rug', in: { fiber: 6 } },
  f_quilt: { out: 'f_quilt', in: { fiber: 6, feather: 2 } },
  f_glowlamp: { out: 'f_glowlamp', in: { glowshroom: 2, stone: 2 } },
  f_stool: { out: 'f_stool', in: { glowshroom: 3 } },
  f_bench: { out: 'f_bench', in: { stone: 6 } },
  f_chime: { out: 'f_chime', in: { shell: 3, wood: 1 } },
  f_cushion: { out: 'f_cushion', in: { feather: 3, fiber: 2 } },
  f_planter: { out: 'f_planter', in: { wood: 4, anyflower: 2 } },
  f_arch: { out: 'f_arch', in: { wood: 6, anyflower: 3 } },
  f_crystalball: { out: 'f_crystalball', in: { amethyst: 1, stone: 3 } },
  f_duckstatue: { out: 'f_duckstatue', in: { stone: 5, feather: 2 } },
  f_clock: { out: 'f_clock', in: { wood: 8, stone: 2 } },
  f_musicbox: { out: 'f_musicbox', in: { wood: 3, amethyst: 1 } },
  f_garland: { out: 'f_garland', in: { fairydust: 3, fiber: 2 } },
  f_lamppost: { out: 'f_lamppost', in: { stone: 4, moonstone: 1 } },
  f_duckbath: { out: 'f_duckbath', in: { stone: 8, clay: 2 } },
  f_scarecrow: { out: 'f_scarecrow', in: { wood: 3, fiber: 4 } },
  c_hat_feather_cream: { out: 'c_hat_feather_cream', in: { feather: 4, fiber: 2 } },
  dacc_bow: { out: 'dacc_bow', in: { fiber: 3 } },
  f_beehive: { out: 'f_beehive', in: { wood: 6, anyflower: 2 } },
  f_butterflygarden: { out: 'f_butterflygarden', in: { wood: 4, anyflower: 4 } },
  f_barn: { out: 'f_barn', in: { wood: 10, stone: 4, cotton: 2 } },
  f_den: { out: 'f_den', in: { wood: 8, stone: 4 } },
  f_birdperch: { out: 'f_birdperch', in: { wood: 6, feather: 1 } },
  f_sewingtable: { out: 'f_sewingtable', in: { wood: 6, cotton: 3 } },
  f_bunnyplush: { out: 'f_bunnyplush', in: { bunnyfluff: 3, cotton: 2 } },
  f_woolsofa: { out: 'f_woolsofa', in: { wool: 4, wood: 6 } },
  f_foxcushion: { out: 'f_foxcushion', in: { wool: 2, feather: 2, wildberry: 1 } },
  f_antlerarch: { out: 'f_antlerarch', in: { wood: 6, fairydust: 2, anyflower: 2 } },
  f_owlclock: { out: 'f_owlclock', in: { wood: 6, feather: 2, stone: 2 } },
  f_acornstool: { out: 'f_acornstool', in: { wood: 4, hazelnut: 3 } },
  f_butterflyarch: { out: 'f_butterflyarch', in: { wood: 6, anyflower: 4 } },
  f_butterflylamp: { out: 'f_butterflylamp', in: { fairydust: 3, stone: 2 } },
  f_mothmobile: { out: 'f_mothmobile', in: { fairydust: 3, feather: 2, fiber: 2 } },
  f_honeycomblamp: { out: 'f_honeycomblamp', in: { honey: 2, stone: 2 } },
};
export const TAILOR_RECIPES = {
  c_top_sweater_cream: { out: 'c_top_sweater_cream', in: { wool: 2, cotton: 2 } },
  c_top_hoodie_mint: { out: 'c_top_hoodie_mint', in: { cotton: 3, fiber: 2 } },
  c_top_dress_rose: { out: 'c_top_dress_rose', in: { cotton: 3, anyflower: 2 } },
  c_top_overalls_sky: { out: 'c_top_overalls_sky', in: { cotton: 4, wool: 1 } },
  c_top_robe_lilac: { out: 'c_top_robe_lilac', in: { wool: 2, bunnyfluff: 2, fairydust: 1 } },
  c_bottom_skirt_butter: { out: 'c_bottom_skirt_butter', in: { cotton: 2, fiber: 2 } },
  c_bottom_pants_forest: { out: 'c_bottom_pants_forest', in: { cotton: 3, wildherb: 1 } },
  c_shoes_boots_plum: { out: 'c_shoes_boots_plum', in: { wool: 2, bunnyfluff: 1 } },
  c_hat_beanie_rose: { out: 'c_hat_beanie_rose', in: { wool: 2 } },
  c_hat_beret_butter: { out: 'c_hat_beret_butter', in: { bunnyfluff: 2 } },
  c_hat_flowercrown_pink: { out: 'c_hat_flowercrown_pink', in: { anyflower: 3, fiber: 2 } },
  c_hat_mushroom_coral: { out: 'c_hat_mushroom_coral', in: { glowshroom: 2, cotton: 2 } },
  c_acc_scarf_coral: { out: 'c_acc_scarf_coral', in: { wool: 2, bunnyfluff: 1 } },
  c_acc_backpack_brown: { out: 'c_acc_backpack_brown', in: { cotton: 3, wood: 2 } },
  c_acc_wings_sky: { out: 'c_acc_wings_sky', in: { fairydust: 3, feather: 4, bunnyfluff: 2 } },
};
export const DYE_ITEMS = ['anyflower', 'wildberry', 'wildherb'];
export const START_CRAFT = ['duckfeed', 'f_chair', 'f_table', 'f_fence', 'f_stonepath', 'f_pottedplant', 'f_rug', 'f_lantern', 'dacc_bow', 'f_beehive', 'f_butterflygarden', 'f_barn', 'f_den', 'f_birdperch', 'f_sewingtable'];
export const START_COOK = ['turnipsoup', 'herbaltea', 'fairybread', 'fruitsalad', 'honeytoast', 'warmmilk', 'nutcookies'];

// ---------- Villagers ----------
// nodes on the island path graph
export const NODES = {
  TREE: [0, 9], HOUSE: [-18, 17], FIELD: [-26, 15], DUCK: [-5, 23], SQ: [16, 13], SHOP: [16, 7.2], STALL: [21.5, 15.5],
  PIP: [-21, -17], BR: [19, -17], SB: [33, 1], BEACH: [2, 38], WEST: [-34, -4], EAST: [36, 14], NORTH: [0, -28],
};
export const EDGES = [['TREE', 'HOUSE'], ['HOUSE', 'FIELD'], ['HOUSE', 'DUCK'], ['TREE', 'SQ'], ['SQ', 'SHOP'], ['SQ', 'STALL'], ['TREE', 'PIP'], ['TREE', 'BR'],
  ['SQ', 'SB'], ['TREE', 'BEACH'], ['DUCK', 'BEACH'], ['PIP', 'WEST'], ['WEST', 'FIELD'], ['SB', 'EAST'], ['EAST', 'STALL'], ['PIP', 'NORTH'], ['NORTH', 'BR'], ['BR', 'SB']];

export const VILLAGERS = {
  juniper: {
    name: 'Juniper', role: 'Shopkeeper', kind: 'human', color: '#f5a3b8',
    sched: [[7, 20, 'SHOP', [0, 0.6]], [20, 23, 'SQ', [-2, 2]], [23, 7, null]],
    loves: ['carrotcake', 'berrytart', 'flw_tulip_pink', 'f_vase', 'goldegg'], likes: ['flower', 'dish', 'peach', 'apple'], dislikes: ['stone', 'fiber', 'clay'],
    lines: [
      ['Welcome to the shop, neighbor! Everything here is fresh from the island.', 'Business is steady today. The ferry folk love anything handmade.', 'If you ever have extra crafts, the shipping bin pays a little bonus overnight!'],
      ['You know, you\'re becoming my favorite customer. Don\'t tell the others.', 'I keep a tiny ledger of everyone\'s favorite things. It helps me stock up!', 'Saturday market day is my favorite. The whole square comes alive.'],
      ['I\'m so glad you washed up on Featherwing. It feels more like home with you here.', 'I saved you the prettiest seeds this week. Wink!', 'Sometimes at night I hear the Glimmer Tree humming. Do you hear it too?'],
    ],
    requestPool: ['dewturnip', 'moonberry', 'fairywheat', 'duckegg', 'shell', 'wildberry', 'f_chair', 'turnipsoup', 'apple', 'frostleek'],
  },
  pip: {
    name: 'Pip', role: 'Fairy Gardener', kind: 'fairy', color: '#8fe0c8',
    sched: [[6, 12, 'PIP', [1, 1]], [12, 15, 'FIELD', [2, -3]], [15, 19, 'PIP', [-1, 2]], [19, 23, 'TREE', [2.5, -1]], [23, 6, null]],
    loves: ['flower', 'fairydust', 'moonberry', 'herbaltea'], likes: ['crop', 'glowshroom', 'wildherb'], dislikes: ['stone', 'clam', 'wood'],
    lines: [
      ['Bzzt! Oh, hello! Mind your step. The tulips are napping.', 'Flowers planted side by side sometimes share their colors. It\'s pollen magic!', 'Water your flowers and they\'ll be much more likely to cross-pollinate!'],
      ['Red and white make pink. Blue and yellow make green. And the rare ones... I\'ll tell you later!', 'Your garden is starting to sparkle. I can feel it from here!', 'Crops can hybridize too! Moonberries are very... friendly with other plants.'],
      ['Psst. Purple and orange next to each other might give you something starlit...', 'Lavender and pink make aurora. Green and purple make midnight. Our secret!', 'You\'re a true friend of the flowers. That makes you a friend of mine.'],
    ],
    requestPool: ['anyflower', 'fairydust', 'moonberry', 'wildherb', 'glowshroom', 'herbaltea', 'fairywheat'],
  },
  bramble: {
    name: 'Old Bramble', role: 'Carpenter', kind: 'spirit', color: '#7d9a5a',
    sched: [[7, 12, 'BR', [0, 1.2]], [12, 14, 'SQ', [3, -2]], [14, 19, 'BR', [1.5, 1]], [19, 22, 'BEACH', [-3, -2]], [22, 7, null]],
    loves: ['wood', 'f_duckstatue', 'shroomstew', 'amethyst', 'moonstone'], likes: ['material', 'dish', 'furniture'], dislikes: ['shell', 'fairydust'],
    lines: [
      ['Hmmmm... a new sapling. Welcome... to Featherwing.', 'Wood remembers... every season. Shake a tree gently. It will share.', 'I build... coops, ponds, furniture. Bring materials... and patience.'],
      ['Your house... it grows warmer. Good roots.', 'Ducks like... a big pond. Very big. Hmmm.', 'Stone from rocks... a good tap, three times a day.'],
      ['I have stood here... four hundred winters. You are... a rare friend.', 'When the Glimmer Tree bloomed... the Featherwing danced over the sea.', 'Rest well... young sprout.'],
    ],
    requestPool: ['wood', 'stone', 'clay', 'fiber', 'f_fence', 'f_chair', 'glowshroom', 'shroomstew'],
  },
  sable: {
    name: 'Sable', role: 'Alchemist & Cook', kind: 'human', color: '#7a4f8f',
    sched: [[9, 13, 'SB', [0, 1.5]], [13, 17, 'PIP', [4, -2]], [17, 24, 'SB', [1, 1.5]], [0, 2, 'TREE', [-3, -1]], [2, 9, null]],
    loves: ['glowshroom', 'dreamsundae', 'pumpkinpie', 'moonstone', 'crystalleek'], likes: ['dish', 'forage', 'crop'], dislikes: ['fiber', 'wood'],
    lines: [
      ['Mm? Oh, the newcomer. Careful, that cauldron bites.', 'Cooking is just alchemy you can eat. Try it at your stove.', 'Glowshrooms bloom in the forest shade. Bring me some, would you?'],
      ['You have a good nose for ingredients. That\'s rare.', 'Duck eggs make everything fluffier. Science. Well, magic.', 'At night the moonberries glow. I harvest mine at midnight.'],
      ['I\'ve been studying the Glimmer Tree for years. You\'ve done more for it in weeks.', 'Here\'s a secret: frost leek and moonberry make the loveliest crystal leek.', 'You\'re welcome in my kitchen anytime. Just... don\'t touch the blue jar.'],
    ],
    requestPool: ['glowshroom', 'wildherb', 'duckegg', 'clam', 'frostleek', 'moonberry', 'fairybread', 'herbaltea', 'wildberry'],
  },
};
export const FRIEND_THRESH = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

// ---------- Quests ----------
// objective types: talk(v), deliver(item,n,v), event(name,n[,filter]), have(key,n)
export const QUESTS = {
  welcome: { title: 'Welcome to Featherwing', giver: 'juniper', desc: 'Say hello to Juniper at the shop in the town square.', obj: { type: 'talk', v: 'juniper' }, reward: { glimmer: 300, items: { seed_dewturnip: 6, seed_fairywheat: 6 } }, next: ['firstseeds', 'meet'] },
  firstseeds: { title: 'Seeds of Something', giver: 'juniper', desc: 'Till soil in your farm field and plant 4 seeds. Select seeds in your hotbar first.', obj: { type: 'event', name: 'plant', n: 4 }, reward: { glimmer: 150, items: { seed_moonberry: 3 } }, next: ['firstharvest'] },
  firstharvest: { title: 'First Harvest', giver: 'juniper', desc: 'Harvest 4 crops. Watered crops grow twice as fast!', obj: { type: 'event', name: 'harvest', n: 4 }, reward: { glimmer: 200, items: { f_pottedplant: 1 } }, next: ['firstsale'] },
  firstsale: { title: 'Island Economy', giver: 'juniper', desc: 'Sell or ship items worth 300 Glimmer in total.', obj: { type: 'event', name: 'sellvalue', n: 300 }, reward: { glimmer: 100, items: { 'c_hat_beret_rose': 1 } } },
  meet: { title: 'Meet the Islanders', giver: 'juniper', desc: 'Introduce yourself to Pip, Old Bramble and Sable.', obj: { type: 'talkall', vs: ['pip', 'bramble', 'sable'] }, reward: { glimmer: 200, items: { fsd_rose_red: 2, fsd_rose_white: 2 } }, next: ['tree'] },
  tree: { title: 'The Fading Glimmer Tree', giver: 'bramble', main: true, desc: 'The great tree at the island\'s heart has lost its glow. Befriend the islanders and help them to collect 4 Glimmer Shards, then bring them to the tree.', obj: { type: 'have', item: 'glimmershard', n: 4 }, reward: { glimmer: 2000, items: { f_crystalball: 1, c_acc_wings_lilac: 1 } }, onComplete: 'restoreTree' },
  // Pip
  pip1: { title: 'Petals for Pip', giver: 'pip', hearts: 1, story: true, desc: 'Pip would love 3 flowers of any kind.', obj: { type: 'deliver', item: 'anyflower', n: 3, v: 'pip' }, reward: { glimmer: 200, items: { fsd_rose_blue: 2, fsd_tulip_blue: 2 } }, next: ['pip2'] },
  pip2: { title: 'A New Bloom', giver: 'pip', hearts: 2, story: true, desc: 'Grow a hybrid flower by planting two different colors side by side (water them!).', obj: { type: 'event', name: 'breed', n: 1 }, reward: { glimmer: 300, items: { c_acc_wings_mint: 1, c_hat_flowercrown_butter: 1 } }, next: ['pip3'] },
  pip3: { title: 'Moonlily Lullaby', giver: 'pip', hearts: 4, story: true, desc: 'Bring Pip 2 Moonlilies and 3 Fairy Dust to sing the Glimmer Tree a lullaby.', obj: { type: 'deliver', multi: { anymoonlily: 2, fairydust: 3 }, v: 'pip' }, reward: { glimmer: 500, items: { glimmershard: 1 } } },
  // Bramble
  br1: { title: 'Timber for the Workshop', giver: 'bramble', hearts: 1, story: true, desc: 'Bramble needs 10 Wood. Shake trees to collect it.', obj: { type: 'deliver', item: 'wood', n: 10, v: 'bramble' }, reward: { glimmer: 250, recipes: ['f_bench', 'f_planter', 'f_scarecrow'] }, next: ['br2'] },
  br2: { title: 'Home Sweet Home', giver: 'bramble', hearts: 2, story: true, desc: 'Place 5 pieces of furniture or decor in your house or around the island.', obj: { type: 'event', name: 'place', n: 5 }, reward: { glimmer: 300, recipes: ['f_duckstatue', 'f_clock', 'f_arch'] }, next: ['br3'] },
  br3: { title: 'Heartwood', giver: 'bramble', hearts: 4, story: true, desc: 'Craft a Duck Statue and bring it to Bramble with 10 Stone.', obj: { type: 'deliver', multi: { f_duckstatue: 1, stone: 10 }, v: 'bramble' }, reward: { glimmer: 500, items: { glimmershard: 1 }, recipes: ['f_lamppost'] } },
  // Sable
  sb1: { title: 'Ingredients, Please', giver: 'sable', hearts: 1, story: true, desc: 'Bring Sable 3 Glowshrooms and 2 Wild Herbs from the forest.', obj: { type: 'deliver', multi: { glowshroom: 3, wildherb: 2 }, v: 'sable' }, reward: { glimmer: 250, recipes: ['shroomstew', 'leekscramble', 'chowder'] }, next: ['sb2'] },
  sb2: { title: 'A Taste of Home', giver: 'sable', hearts: 2, story: true, desc: 'Cook 3 dishes at any stove or cauldron.', obj: { type: 'event', name: 'cook', n: 3 }, reward: { glimmer: 300, items: { c_hat_witch_plum: 1, c_top_robe_plum: 1 }, recipes: ['berrytart', 'carrotcake'] }, next: ['sb3'] },
  sb3: { title: 'Moonlight Elixir', giver: 'sable', hearts: 4, story: true, desc: 'Bring Sable 5 Moonberries and 1 Amethyst (found by tapping rocks).', obj: { type: 'deliver', multi: { moonberry: 5, amethyst: 1 }, v: 'sable' }, reward: { glimmer: 500, items: { glimmershard: 1 }, recipes: ['pumpkinpie', 'sorbet', 'dreamsundae'] } },
  // Juniper
  jn1: { title: 'Feathered Friends', giver: 'juniper', hearts: 1, story: true, desc: 'Adopt 2 ducks. Juniper sells ducklings at the shop.', obj: { type: 'have', key: 'ducks', n: 2 }, reward: { glimmer: 300, items: { dacc_flower: 1, dacc_tophat: 1 } }, next: ['jn2'] },
  jn2: { title: 'Handmade with Love', giver: 'juniper', hearts: 2, story: true, desc: 'Craft 5 items at a workbench.', obj: { type: 'event', name: 'craft', n: 5 }, reward: { glimmer: 300, items: { f_sofa: 1 }, recipes: ['f_garland', 'f_musicbox', 'f_cushion', 'f_quilt'] }, next: ['jn3'] },
  jn3: { title: 'Market Day Star', giver: 'juniper', hearts: 4, story: true, desc: 'Ship 10 items in the shipping bin or sell 5 at the Saturday market stall.', obj: { type: 'eventor', names: { ship: 10, market: 5 } }, reward: { glimmer: 500, items: { glimmershard: 1 } } },
  // Phase 1 optional homesteading quests
  homestead_poultry: { title: 'Feathered Homestead', giver: 'juniper', desc: 'Adopt 2 ducks or chickens from Juniper at the shop to start your cozy flock.', obj: { type: 'have', key: 'poultry', n: 2 }, reward: { glimmer: 250, items: { duckfeed: 8, dacc_scarf: 1 } } },
  wild_friend: { title: 'Wilderness Kin', giver: 'pip', desc: 'Feed and pet a wild animal until it trusts you, then invite it to live on your farm!', obj: { type: 'event', name: 'tame', n: 1 }, reward: { glimmer: 300, items: { f_barn: 1, carrotcake: 1 } } },
  bug_watcher: { title: 'Flutter & Buzz', giver: 'pip', desc: 'Use your Bug Net (or Hand) to catch 3 butterflies or bumblebees and unlock themed decor!', obj: { type: 'event', name: 'bug', n: 3 }, reward: { glimmer: 220, items: { f_beehive: 1 } } },
  tailor_first: { title: 'Cozy Threads', giver: 'sable', desc: 'Craft or dye an outfit at the Sewing Loom inside your cottage.', obj: { type: 'event', name: 'tailor', n: 1 }, reward: { glimmer: 240, items: { wool: 3, bunnyfluff: 2 } } },
};
export const TIPS = {
  start: { title: 'Welcome to Featherwing!', text: 'Walk around to meet islanders, shake visibly fruiting trees, catch butterflies & bees, and befriend wild animals. Open 📘 Field Guide anytime!' },
  farming: { title: 'Farming & Pollination', text: 'Equip seeds in your hotbar to plant! Watered plants grow 2x faster. Place a Beehive or let Bumblebees buzz nearby to boost growth and hybrids!' },
  trees: { title: 'Trees & Shrubs', text: 'Look at the branches & berries before shaking: Apple, Peach, Nut, Pine, and Glow trees each drop different goods, and Cotton/Berry/Herb shrubs show what they hold.' },
  poultry: { title: 'Ducks & Chickens', text: 'Adopt ducks or chickens from Juniper! Pet and feed them daily so they lay eggs and feathers every morning.' },
  wild: { title: 'Taming Wild Animals', text: 'Bunnies, Mini Goats, Foxes, Fawns, Owls, and Hedgehogs roam the island. Pet and feed them favorite treats 2–3 times to invite them to your farm—and unlock themed decor!' },
  bugs: { title: 'Butterflies & Bumblebees', text: 'Catching a butterfly or bumblebee logs it in your Field Guide and unlocks its themed furniture recipe! Craft Beehives for Honey and Butterfly Gardens for more visitors.' },
  tailor: { title: 'Sewing Loom & Dyeing', text: 'Use Wool, Bunny Fluff, Cotton, and Feathers to craft clothes! You can also dye owned styles into any color using flowers, wildberries, or herbs.' },
  decor: { title: 'Decorating Indoors & Outdoors', text: 'Choose furniture from your Bag or Decorate bar, rotate it, and place it inside your house or around your farm yard!' },
};
export const STORY_START = { pip: 'pip1', bramble: 'br1', sable: 'sb1', juniper: 'jn1' };

// ---------- Festivals ----------
export const FESTIVALS = {
  bloomfair: { name: 'Spring Bloom Fair', month: 4, day: 15, season: 'spring', host: 'pip', color: '#ffb3d1', want: { anyflower: 5 }, reward: { f_bloomarch: 1, c_hat_flowercrown_rose: 1 }, line: 'Happy Bloom Fair! Bring me 5 flowers for the great bouquet!' },
  lanternnight: { name: 'Midsummer Lantern Night', month: 6, day: 21, season: 'summer', host: 'juniper', color: '#ffb36b', want: { moonberry: 3, fairydust: 2 }, reward: { f_lanternpole: 1, c_top_dress_butter: 1 }, line: 'Lantern Night! Moonberries and fairy dust make the brightest lanterns.' },
  harvestfeast: { name: 'Harvest Moon Feast', month: 10, day: 15, season: 'autumn', host: 'sable', color: '#ff9a4d', want: { anydish: 3 }, reward: { f_harvestscare: 1, c_hat_mushroom_coral: 1 }, line: 'The Harvest Feast! Bring three dishes for the communal table.' },
  starfall: { name: 'Winter Starfall', month: 12, day: 21, season: 'winter', host: 'bramble', color: '#9fd8ff', want: { fairydust: 3, wood: 5 }, reward: { f_starlantern: 1, c_acc_scarf_sky: 1 }, line: 'Hmmm... Starfall. Stars fall... into the sea. Bring dust and wood... for the bonfire.' },
};

// ---------- Shop stock ----------
export const SHOP_SEEDS = ['seed_dewturnip', 'seed_starcarrot', 'seed_fairywheat', 'seed_moonberry', 'seed_sunmelon', 'seed_emberpumpkin', 'seed_frostleek'];
export const PIP_SEEDS = ['fsd_rose_red', 'fsd_rose_white', 'fsd_rose_yellow', 'fsd_tulip_red', 'fsd_tulip_yellow', 'fsd_tulip_white', 'fsd_moonlily_white', 'fsd_moonlily_blue'];
export const BRAMBLE_STOCK = ['f_chair', 'f_table', 'f_bookshelf', 'f_armchair', 'f_bed2', 'f_fence', 'f_stonepath', 'f_lamppost', 'f_duckbath', 'f_planter', 'f_bench', 'f_sofa', 'f_clock'];
export const SABLE_STOCK = ['wp_cream', 'wp_lilac', 'wp_stars', 'wp_leaves', 'wp_wood', 'wp_rose', 'floor_wood', 'floor_check', 'floor_moss', 'floor_tile', 'floor_cloud'];
export const SABLE_RECIPES = { shroomstew: 300, leekscramble: 300, chowder: 350, berrytart: 400, carrotcake: 500, sorbet: 700, pumpkinpie: 800 };
export const CAT_NAMES = { crop: 'Crops', seed: 'Seeds', flower: 'Flowers', forage: 'Forage', material: 'Materials', duck: 'Duck Goods', animal: 'Animal Goods', bug: 'Wildlife', dish: 'Dishes', furniture: 'Furniture', clothing: 'Clothing', wallpaper: 'Wallpaper', floor: 'Flooring', duckacc: 'Duck Accessories', special: 'Special', misc: 'Misc' };
