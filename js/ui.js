import { G, esc, fmtTime, clamp } from './util.js';
import {
  ITEMS, CROPS, CROP_HYBRIDS, FLOWER_SPECIES, FLOWER_COLORS, COOK_RECIPES, CRAFT_RECIPES, TAILOR_RECIPES,
  CLOTH_STYLES, CLOTH_COLORS, SLOT_NAMES, DUCK_COLORS, DUCK_ACCS, CHICKEN_COLORS, COOP_LEVELS, POND_LEVELS, PAINT, ROOF_PAINT,
  WILD_ANIMALS, BUGS, TIPS, VILLAGERS, QUESTS, FESTIVALS, SHOP_SEEDS, PIP_SEEDS, BRAMBLE_STOCK, SABLE_STOCK, SABLE_RECIPES, CAT_NAMES,
} from './data.js';
import { SKIN, HAIR_STYLES, EYE_SHAPES, HAIR_COLORS, EYE_COLORS } from './models.js';
import {
  count, addItem, removeItem, hasAll, takeAll, addGlimmer, itemName, itemIcon,
  gameNow, dayKey, seasonOf, weatherOf, festivalToday, isMarketDay, dayName,
  saveState, exportSave, importSave, wipeSave,
} from './state.js';
import { refreshStallGoods, setSeason } from './world.js';
import { rebuildPlayer } from './controls.js';

const $ = id => document.getElementById(id);

const WX_ICON = { sunny: '☀️', cloudy: '⛅', rain: '🌧️', fog: '🌫️', snow: '❄️' };
const SEAS_ICON = { spring: '🌸', summer: '☀️', autumn: '🍂', winter: '❄️' };

function renderModal(title, tabs, activeTab, bodyHtml, onTab, opts = {}) {
  const bd = $('modal-backdrop');
  bd.classList.remove('hidden');
  bd.classList.toggle('creator-mode', !!opts.creator);
  $('modal-title').textContent = title;
  $('modal-close').classList.toggle('hidden', !!opts.hideClose);

  const tabBar = $('modal-tabs');
  if (tabs && tabs.length) {
    tabBar.classList.remove('hidden');
    tabBar.innerHTML = tabs.map(t => `<button class="tab-btn ${t.id === activeTab ? 'active' : ''}" data-tab="${t.id}">${esc(t.label)}</button>`).join('');
    tabBar.querySelectorAll('.tab-btn').forEach(b => b.onclick = () => { G.audio?.sfx('click'); onTab(b.dataset.tab); });
  } else {
    tabBar.classList.add('hidden');
    tabBar.innerHTML = '';
  }
  const body = $('modal-body');
  body.innerHTML = bodyHtml;
  body.scrollTop = 0;
  return body;
}

function closeModal() {
  $('modal-backdrop').classList.add('hidden');
  $('modal-backdrop').classList.remove('creator-mode');
  if (G.creatorOpen) {
    G.creatorOpen = false;
    if (G.state && !G.state.started) {
      G.state.started = true;
      saveState();
    }
    ui.refreshHUDVisibility();
  }
}

function fmtCost(req) {
  return Object.entries(req).map(([k, n]) => {
    const ok = k === 'glimmer' ? G.state.glimmer >= n : count(k) >= n;
    const lbl = k === 'glimmer' ? `✨${n}` : `${n}x ${itemName(k)} (${count(k)})`;
    return `<span style="color:${ok ? '#3b8c66' : '#c04464'};font-weight:700;font-size:12px;margin-right:6px;">${esc(lbl)}</span>`;
  }).join('');
}

export const ui = {
  selectedTool: 'hand',

  modalOpen() {
    return !$('modal-backdrop').classList.contains('hidden');
  },

  closeModal,

  toast(msg) {
    const area = $('toast-area');
    if (!area) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    area.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity 0.3s'; setTimeout(() => el.remove(), 320); }, 2800);
  },

  showTip(key) {
    if (!G.state?.started || !G.state.settings?.showTips) return;
    G.state.tipsSeen ||= {};
    if (G.state.tipsSeen[key]) return;
    const tip = TIPS[key];
    if (!tip) return;
    G.state.tipsSeen[key] = true;
    const box = $('tip-box');
    if (!box) return;
    box.innerHTML = `
      <strong>💡 ${esc(tip.title)}</strong>
      <div>${esc(tip.text)}</div>
      <div class="tip-actions">
        <button class="btn sm" id="tip-guide">📘 Guide</button>
        <button class="btn sm primary" id="tip-ok">Got it</button>
      </div>
    `;
    box.classList.remove('hidden');
    box.querySelector('#tip-ok').onclick = () => box.classList.add('hidden');
    box.querySelector('#tip-guide').onclick = () => { box.classList.add('hidden'); this.openGuide('start'); };
  },

  selectTool(id) {
    this.selectedTool = id;
    this.refreshHotbar();
  },

  refreshHotbar() {
    if (!G.state) return;
    const bar = $('hotbar');
    if (!bar) return;
    const slots = [
      { id: 'hand', ico: '✋', title: 'Hand' },
      { id: 'water', ico: '💧', title: 'Water' },
      { id: 'hoe', ico: '⛏️', title: 'Hoe' },
      { id: 'net', ico: '🕸️', title: 'Bug Net' },
      { id: 'shovel', ico: '🥄', title: 'Clear' },
    ];
    const inv = G.state.inv;
    for (const [id, n] of Object.entries(inv)) {
      if (n <= 0) continue;
      const it = ITEMS[id];
      if (!it) continue;
      if (it.cat === 'seed' || id === 'duckfeed') slots.push({ id, ico: itemIcon(id), qty: n, title: it.name });
    }
    if (!slots.some(s => s.id === this.selectedTool)) this.selectedTool = 'hand';
    bar.innerHTML = slots.map(s => `
      <button class="slot ${s.id === this.selectedTool ? 'active' : ''}" data-tool="${s.id}" title="${esc(s.title)}">
        ${s.ico}${s.qty ? `<span class="qty">${s.qty}</span>` : ''}
      </button>`).join('');
    bar.querySelectorAll('.slot').forEach(b => b.onclick = () => { G.audio?.sfx('click'); this.selectTool(b.dataset.tool); });
  },

  refreshDecorBar() {
    const bar = $('decor-bar');
    if (!bar) return;
    const act = !!G.decor?.active;
    bar.classList.toggle('hidden', !act);
    if (act) {
      const nm = G.decor.itemId ? itemName(G.decor.itemId) : 'Pick up / Choose item';
      $('decor-name').textContent = `🪑 ${nm}`;
      $('decor-place').disabled = !G.decor.itemId;
      $('decor-rot').disabled = !G.decor.itemId;
    }
  },

  refreshHUDVisibility() {
    const started = !!G.state?.started;
    $('title-screen').classList.toggle('hidden', started || G.creatorOpen);
    $('hud').classList.toggle('hidden', !started || G.creatorOpen);
    const mode = G.state?.settings.controls || 'joystick';
    $('joystick').classList.toggle('hidden', mode !== 'joystick');
    $('tap-cam').classList.toggle('hidden', mode !== 'tap');
    this.refreshHotbar();
    this.refreshDecorBar();
  },

  init() {
    $('btn-start-game').onclick = () => {
      G.audio?.unlock();
      G.audio?.sfx('click');
      this.openCreator(true);
    };
    $('modal-close').onclick = () => { G.audio?.sfx('click'); closeModal(); };
    $('modal-backdrop').addEventListener('click', e => {
      if (e.target === $('modal-backdrop') && !G.creatorOpen) closeModal();
    });

    $('hud').querySelectorAll('.icon-btn').forEach(b => b.onclick = () => {
      G.audio?.unlock(); G.audio?.sfx('click');
      const a = b.dataset.act;
      if (a === 'bag') this.openBag();
      else if (a === 'craft') this.openCraft('craft');
      else if (a === 'journal') this.openJournal('active');
      else if (a === 'decor') G.decor.active ? G.decor.stop() : G.decor.start(null);
      else if (a === 'guide') this.openGuide('start');
      else if (a === 'settings') this.openSettings();
    });

    $('action-btn').onclick = () => G.controls?.triggerAction();
    $('quest-pin').onclick = () => { G.audio?.sfx('click'); this.openJournal('active'); };
    $('clock-pill').onclick = () => { G.audio?.sfx('click'); this.openSettings(); };

    $('decor-pick-item').onclick = () => { G.audio?.sfx('click'); this.openBag('furniture'); };
    $('decor-rot').onclick = () => G.decor.rotate();
    $('decor-place').onclick = () => G.decor.placeAt();
    $('decor-pickup').onclick = () => G.decor.pickupNearest();
    $('decor-done').onclick = () => { G.audio?.sfx('click'); G.decor.stop(); };

    $('hud').querySelectorAll('.cam-btn').forEach(b => b.onclick = () => {
      const c = b.dataset.cam;
      if (c === 'left') G.controls.rotateCam(0.45, 0, 0);
      else if (c === 'right') G.controls.rotateCam(-0.45, 0, 0);
      else if (c === 'up') G.controls.rotateCam(0, 0.14, 0);
      else if (c === 'down') G.controls.rotateCam(0, -0.14, 0);
      else if (c === 'in') G.controls.rotateCam(0, 0, -2.0);
      else if (c === 'out') G.controls.rotateCam(0, 0, 2.0);
    });

    $('import-file').onchange = e => {
      const f = e.target.files?.[0];
      if (!f) return;
      importSave(f, ok => {
        if (ok) { this.toast('✅ Save imported! Reloading...'); setTimeout(() => location.reload(), 600); }
        else this.toast('❌ Invalid save file.');
      });
    };

    G.on('inv', () => this.refreshHotbar());
    G.on('money', () => { if ($('hud-money')) $('hud-money').textContent = G.state.glimmer.toLocaleString(); });
    G.on('gotItem', ({ id, n }) => this.toast(`+${n} ${itemName(id)}`));

    this.refreshHUDVisibility();
  },

  update() {
    if (!G.state || !G.state.started) return;
    const d = gameNow();
    const s = seasonOf(d);
    const wx = weatherOf(dayKey(d), s);
    $('hud-time').textContent = fmtTime(d);
    $('hud-meta').textContent = `${SEAS_ICON[s]} ${s[0].toUpperCase() + s.slice(1)} · ${WX_ICON[wx]} · ${dayName(d).slice(0, 3)}`;
    $('hud-money').textContent = G.state.glimmer.toLocaleString();

    const fest = festivalToday(d);
    const mkt = isMarketDay(d);
    const evEl = $('event-pill');
    if (fest) { evEl.classList.remove('hidden'); evEl.textContent = `🎊 ${FESTIVALS[fest].name}`; }
    else if (mkt) { evEl.classList.remove('hidden'); evEl.textContent = '🎪 Market Day (8AM–6PM)'; }
    else evEl.classList.add('hidden');

    // Pinned quest
    const activeIds = Object.keys(G.state.quests.active || {});
    const qp = $('quest-pin');
    if (activeIds.length) {
      const qid = activeIds[0];
      const q = QUESTS[qid];
      const prog = G.state.quests.active[qid];
      let extra = '';
      if (q.obj.type === 'event' || q.obj.type === 'have') extra = ` (${prog.prog || 0}/${q.obj.n})`;
      if (q.obj.type === 'talkall') extra = ` (${Object.keys(prog.talked || {}).length}/${q.obj.vs.length})`;
      qp.classList.remove('hidden');
      qp.textContent = `📜 ${q.title}${extra}`;
    } else {
      qp.classList.add('hidden');
    }

    // Action button prompt
    const btn = $('action-btn');
    if (G.decor?.active) {
      btn.classList.remove('idle');
      $('action-ico').textContent = '🪑';
      $('action-lbl').textContent = G.decor.itemId ? 'Place' : 'Decorate';
    } else {
      const pr = G.controls?.currentPrompt();
      if (pr) {
        btn.classList.remove('idle');
        $('action-ico').textContent = pr.kind === 'farm' ? '🌱' : '✨';
        $('action-lbl').textContent = pr.label;
      } else {
        btn.classList.add('idle');
        $('action-ico').textContent = '✋';
        $('action-lbl').textContent = 'Interact';
      }
    }
  },

  // ============ Character Creator & Wardrobe (FREE anytime) ============
  openCreator(isInitial = false, tab = 'look') {
    G.creatorOpen = true;
    this.refreshHUDVisibility();
    const p = G.state.player;
    const tabs = [
      { id: 'look', label: '✨ Features' },
      { id: 'top', label: '👕 Tops' },
      { id: 'bottom', label: '👖 Bottoms' },
      { id: 'shoes', label: '👟 Shoes' },
      { id: 'hat', label: '👒 Hats' },
      { id: 'acc', label: '🦋 Accessories' },
    ];

    let html = '';
    if (tab === 'look') {
      html += `
        ${isInitial ? `<div class="section-title">Name</div><input id="cr-name" class="field-input" maxlength="16" value="${esc(p.name)}" placeholder="Your name">` : ''}
        <div class="section-title">Body Type</div>
        <div class="chips">${['Petite', 'Classic', 'Cozy'].map((nm, i) => `<button class="chip ${p.body === i ? 'active' : ''}" data-k="body" data-v="${i}">${nm}</button>`).join('')}</div>
        <div class="section-title">Skin Tone</div>
        <div class="swatches">${SKIN.map((c, i) => `<button class="swatch ${p.skin === i ? 'active' : ''}" data-k="skin" data-v="${i}" style="background:${c}"></button>`).join('')}</div>
        <div class="section-title">Hairstyle</div>
        <div class="chips">${HAIR_STYLES.map((nm, i) => `<button class="chip ${p.hair === i ? 'active' : ''}" data-k="hair" data-v="${i}">${nm}</button>`).join('')}</div>
        <div class="section-title">Hair Color</div>
        <div class="swatches">${HAIR_COLORS.map(c => `<button class="swatch ${p.hairColor === c ? 'active' : ''}" data-k="hairColor" data-v="${c}" style="background:${c}"></button>`).join('')}</div>
        <div class="section-title">Eye Shape</div>
        <div class="chips">${EYE_SHAPES.map((nm, i) => `<button class="chip ${p.eyes === i ? 'active' : ''}" data-k="eyes" data-v="${i}">${nm}</button>`).join('')}</div>
        <div class="section-title">Eye Color</div>
        <div class="swatches">${EYE_COLORS.map(c => `<button class="swatch ${p.eyeColor === c ? 'active' : ''}" data-k="eyeColor" data-v="${c}" style="background:${c}"></button>`).join('')}</div>
      `;
    } else {
      const owned = G.state.wardrobe.filter(id => ITEMS[id]?.slot === tab);
      const canClear = tab === 'hat' || tab === 'acc';
      html += `<div class="muted" style="margin-bottom:8px;">Free to restyle anytime! Drag the island view to spin your character.</div><div class="grid">`;
      if (canClear) {
        html += `<button class="card" data-wear="" style="text-align:center;cursor:pointer;${!p[tab] ? 'border-color:var(--accent);background:#f5effe;' : ''}"><div>∅ None</div></button>`;
      }
      for (const id of owned) {
        const it = ITEMS[id];
        const eq = p[tab] === id;
        html += `<button class="card" data-wear="${id}" style="cursor:pointer;${eq ? 'border-color:var(--accent);background:#f5effe;' : ''}">
          <div style="font-size:22px;">${itemIcon(id)}</div>
          <div style="font-weight:700;font-size:12px;">${esc(it.name)}</div>
        </button>`;
      }
      html += `</div>`;
    }

    html += `<div style="margin-top:14px;"><button id="cr-done" class="btn primary lg">${isInitial ? '🏝️ Begin Adventure' : '✓ Done Styling'}</button></div>`;
    const body = renderModal(isInitial ? '✨ Create Character' : '🪞 Wardrobe & Mirror', tabs, tab, html, nt => this.openCreator(isInitial, nt), { creator: true, hideClose: isInitial });

    const nameInput = body.querySelector('#cr-name');
    if (nameInput) nameInput.oninput = () => { p.name = nameInput.value.trim() || 'Wren'; };
    body.querySelectorAll('[data-k]').forEach(el => el.onclick = () => {
      const k = el.dataset.k;
      const v = ['body', 'skin', 'hair', 'eyes'].includes(k) ? Number(el.dataset.v) : el.dataset.v;
      p[k] = v;
      rebuildPlayer();
      G.audio?.sfx('click');
      this.openCreator(isInitial, tab);
    });
    body.querySelectorAll('[data-wear]').forEach(el => el.onclick = () => {
      p[tab] = el.dataset.wear;
      rebuildPlayer();
      G.audio?.sfx('click');
      this.openCreator(isInitial, tab);
    });
    body.querySelector('#cr-done').onclick = () => {
      G.audio?.sfx('quest');
      closeModal();
      saveState();
      if (isInitial) {
        this.toast(`✨ Welcome to Featherwing, ${p.name}!`);
        setTimeout(() => this.showTip('start'), 700);
      }
    };
  },

  // ============ Bag / Inventory ============
  openBag(filterCat = 'all') {
    const inv = G.state.inv;
    const items = Object.entries(inv).filter(([id, n]) => n > 0 && ITEMS[id]).map(([id, n]) => ({ id, n, it: ITEMS[id] }));
    const cats = ['all', 'seed', 'crop', 'flower', 'dish', 'forage', 'material', 'duck', 'furniture', 'wallpaper', 'floor'];
    const tabs = cats.filter(c => c === 'all' || c === filterCat || items.some(x => x.it.cat === c)).map(c => ({ id: c, label: c === 'all' ? 'All' : (CAT_NAMES[c] || c) }));
    const filtered = filterCat === 'all' ? items : items.filter(x => x.it.cat === filterCat);

    let html = filtered.length ? '<div class="grid">' : '<div class="muted">Nothing in this pocket yet.</div>';
    for (const { id, n, it } of filtered) {
      let actionLbl = '';
      if (it.cat === 'furniture') actionLbl = 'Place';
      else if (it.cat === 'wallpaper' || it.cat === 'floor') actionLbl = 'Apply';
      else if (it.cat === 'seed' || id === 'duckfeed') actionLbl = 'Equip';
      html += `<div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span style="font-size:22px;">${itemIcon(id)}</span>
          <span class="chip" style="padding:2px 8px;font-size:11px;">x${n}</span>
        </div>
        <div style="font-weight:800;font-size:13px;">${esc(it.name)}</div>
        <div class="muted" style="font-size:11px;">${it.nosell ? 'Quest item' : `Value: ✨${it.price}`}</div>
        ${actionLbl ? `<button class="btn sm primary" data-use="${id}">${actionLbl}</button>` : ''}
      </div>`;
    }
    if (filtered.length) html += '</div>';

    const body = renderModal('🎒 Bag', tabs, filterCat, html, nt => this.openBag(nt));
    body.querySelectorAll('[data-use]').forEach(b => b.onclick = () => {
      const id = b.dataset.use;
      const it = ITEMS[id];
      if (it.cat === 'furniture' || it.cat === 'wallpaper' || it.cat === 'floor') {
        closeModal();
        G.decor.start(id);
      } else {
        this.selectTool(id);
        closeModal();
        this.toast(`Equipped ${it.name}`);
      }
    });
  },

  // ============ Crafting & Cooking ============
  openCraft(mode = 'craft') {
    const tabs = [{ id: 'craft', label: '🔨 Crafting' }, { id: 'cook', label: '🍲 Cooking' }];
    const isCook = mode === 'cook';
    const list = isCook ? G.state.recipes.cook : G.state.recipes.craft;

    let html = `<div class="muted" style="margin-bottom:10px;">${isCook ? 'Cook dishes for gifts, quests, and high selling prices.' : 'Craft furniture, fencing, paths, and duck feed. Sell extras or decorate!'}</div>`;
    for (const rid of list) {
      const rec = isCook ? COOK_RECIPES[rid] : CRAFT_RECIPES[rid];
      if (!rec) continue;
      const outId = isCook ? rid : rec.out;
      const outN = rec.n || 1;
      const it = ITEMS[outId];
      const ok = hasAll(rec.in);
      html += `<div class="card-row">
        <div style="flex:1;">
          <div style="font-weight:800;font-size:14px;">${itemIcon(outId)} ${esc(it.name)}${outN > 1 ? ` x${outN}` : ''} <span class="muted">(✨${it.price})</span></div>
          <div>${fmtCost(rec.in)}</div>
        </div>
        <button class="btn sm ${ok ? 'primary' : ''}" data-mk="${rid}" ${ok ? '' : 'disabled'}>${isCook ? 'Cook' : 'Craft'}</button>
      </div>`;
    }

    const body = renderModal(isCook ? '🍲 Cooking' : '🔨 Crafting', tabs, mode, html, nt => this.openCraft(nt));
    body.querySelectorAll('[data-mk]').forEach(b => b.onclick = () => {
      const rid = b.dataset.mk;
      const rec = isCook ? COOK_RECIPES[rid] : CRAFT_RECIPES[rid];
      if (!rec || !hasAll(rec.in)) return;
      takeAll(rec.in);
      addItem(isCook ? rid : rec.out, rec.n || 1);
      G.audio?.sfx(isCook ? 'cook' : 'craft');
      G.quests?.event(isCook ? 'cook' : 'craft', 1);
      this.openCraft(mode);
    });
  },

  // ============ Quest Journal & Almanac ============
  openJournal(tab = 'active') {
    const tabs = [
      { id: 'active', label: '📜 Active' },
      { id: 'daily', label: '📌 Daily' },
      { id: 'done', label: '✅ Completed' },
      { id: 'almanac', label: '🌸 Almanac' },
    ];
    let html = '';

    if (tab === 'active') {
      const ids = Object.keys(G.state.quests.active || {});
      if (!ids.length) html = '<div class="muted">No active quests right now. Chat with islanders to grow friendships!</div>';
      for (const qid of ids) {
        const q = QUESTS[qid];
        const pr = G.state.quests.active[qid];
        let pct = 0, progTxt = '';
        if (q.obj.type === 'event' || q.obj.type === 'have') {
          const cur = q.obj.key === 'ducks' ? G.state.ducks.length : q.obj.item ? count(q.obj.item) : (pr.prog || 0);
          pct = clamp((cur / q.obj.n) * 100, 0, 100);
          progTxt = `${cur}/${q.obj.n}`;
        } else if (q.obj.type === 'talkall') {
          const cur = Object.keys(pr.talked || {}).length;
          pct = (cur / q.obj.vs.length) * 100;
          progTxt = `${cur}/${q.obj.vs.length}`;
        } else if (q.obj.type === 'eventor') {
          const entries = Object.entries(q.obj.names).map(([k, n]) => `${k} ${pr.alt?.[k] || 0}/${n}`);
          progTxt = entries.join(' or ');
        }
        html += `<div class="card" style="margin-bottom:9px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>${q.main ? '🌟 ' : ''}${esc(q.title)}</strong>
            <span class="muted">${esc(VILLAGERS[q.giver]?.name || '')}</span>
          </div>
          <div class="muted">${esc(q.desc)}</div>
          ${progTxt ? `<div style="font-size:12px;font-weight:700;">Progress: ${esc(progTxt)}</div><div class="prog-bar"><div style="width:${pct}%"></div></div>` : ''}
        </div>`;
      }
    } else if (tab === 'daily') {
      const list = G.state.requests.list || [];
      for (const r of list) {
        const have = count(r.item);
        html += `<div class="card" style="margin-bottom:9px;">
          <div style="display:flex;justify-content:space-between;"><strong>${esc(r.title)}</strong><span>${r.done ? '✅ Done' : `✨${r.reward}`}</span></div>
          <div class="muted">${esc(r.desc)} (You have: ${have}/${r.n})</div>
        </div>`;
      }
    } else if (tab === 'done') {
      const done = G.state.quests.done || [];
      if (!done.length) html = '<div class="muted">Completed quests and rewards will appear here so you can look back on them anytime.</div>';
      for (const d of done) {
        html += `<div class="card" style="margin-bottom:9px;">
          <div style="display:flex;justify-content:space-between;"><strong>✅ ${esc(d.title)}</strong><span class="muted">${esc(d.date || '')}</span></div>
          <div class="muted">${esc(d.desc)}</div>
          ${d.rewards?.length ? `<div style="font-size:12px;font-weight:700;color:#4a8a68;">Rewards: ${esc(d.rewards.join(', '))}</div>` : ''}
        </div>`;
      }
    } else {
      const flw = G.state.almanac.flowers || {};
      const crp = G.state.almanac.crops || {};
      html += `<div class="section-title">Flower Genetics Almanac</div>
        <div class="muted" style="margin-bottom:8px;">Plant two colors side-by-side and water them! Red+White=Pink, Red+Yellow=Orange, Blue+White=Lavender, Blue+Yellow=Green, Blue+Red=Purple, Orange+Purple=Starlit, Lavender+Pink=Aurora, Green+Purple=Midnight.</div>`;
      for (const [sp, info] of Object.entries(FLOWER_SPECIES)) {
        html += `<div style="font-weight:800;margin:8px 0 4px;">${info.icon} ${info.name}</div><div class="chips">`;
        for (const [col, hex] of Object.entries(FLOWER_COLORS)) {
          const found = !!flw[`${sp}_${col}`];
          html += `<span class="chip" style="opacity:${found ? 1 : 0.45};border-left:8px solid ${hex};">${found ? col : '???'}</span>`;
        }
        html += '</div>';
      }
      html += `<div class="section-title">Crops & Hybrids</div>
        <div class="muted" style="margin-bottom:6px;">Hybrid pairs: ${CROP_HYBRIDS.map(([a, b, o]) => `${CROPS[a].name}×${CROPS[b].name}→${CROPS[o].name}`).join(' · ')}</div>
        <div class="chips">`;
      for (const [id, c] of Object.entries(CROPS)) {
        const found = !!crp[id];
        html += `<span class="chip" style="opacity:${found ? 1 : 0.45};">${c.icon} ${found ? c.name : '???'}</span>`;
      }
      html += '</div>';
    }

    renderModal('📖 Journal & Almanac', tabs, tab, html, nt => this.openJournal(nt));
  },

  // ============ Villager Dialogue, Gifts & Specialty Shops ============
  openVillager(vid, subTab = 'talk') {
    const v = VILLAGERS[vid];
    const f = G.villagers.friendObj(vid);
    const hearts = G.villagers.hearts(vid);
    const shopLabel = { juniper: '🛒 Store & Sell', pip: '🌸 Flower Seeds', bramble: '🪵 Upgrades & Decor', sable: '🧪 Styles & Recipes' }[vid];
    const tabs = [
      { id: 'talk', label: '💬 Chat & Quests' },
      { id: 'gift', label: '🎁 Give Gift' },
      { id: 'shop', label: shopLabel },
    ];
    if (vid === 'juniper') tabs.push({ id: 'sell', label: '💰 Sell Items' });

    let html = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <div><strong>${esc(v.name)}</strong> <span class="muted">· ${esc(v.role)}</span></div>
        <div class="hearts">${'❤️'.repeat(hearts)}${'🤍'.repeat(10 - hearts)}</div>
      </div>`;

    if (subTab === 'talk') {
      html += `<div class="speech-box">${esc(G.villagers.dialogueLine(vid))}</div>`;
      // Festival turn-in
      const fest = festivalToday();
      if (fest && FESTIVALS[fest].host === vid && !G.state.festivalsDone[fest]) {
        const fd = FESTIVALS[fest];
        const ok = hasAll(fd.want);
        html += `<div class="card" style="margin-bottom:9px;background:#fff7e8;">
          <strong>🎊 ${esc(fd.name)}</strong>
          <div class="muted">${esc(fd.line)}</div>
          <div>${fmtCost(fd.want)}</div>
          <button class="btn sm warm" id="fest-go" ${ok ? '' : 'disabled'}>Complete Festival</button>
        </div>`;
      }
      // Ready quests
      for (const qid of Object.keys(G.state.quests.active || {})) {
        if (G.quests.canDeliver(qid, vid)) {
          const q = QUESTS[qid];
          html += `<div class="card" style="margin-bottom:9px;background:#effff6;">
            <strong>📜 Deliver: ${esc(q.title)}</strong>
            <div class="muted">${esc(q.desc)}</div>
            <button class="btn sm teal" data-deliv="${qid}">Turn In Quest</button>
          </div>`;
        }
      }
      // Daily requests
      const reqs = (G.state.requests.list || []).filter(r => r.giver === vid && !r.done);
      for (const r of reqs) {
        const ok = count(r.item) >= r.n;
        html += `<div class="card" style="margin-bottom:9px;">
          <strong>📌 ${esc(r.title)} (✨${r.reward})</strong>
          <div class="muted">${esc(r.desc)} (${count(r.item)}/${r.n})</div>
          <button class="btn sm primary" data-req="${r.id}" ${ok ? '' : 'disabled'}>Deliver Request</button>
        </div>`;
      }
      const known = Object.entries(f.known || {});
      if (known.length) {
        html += `<div class="section-title">Known Preferences</div><div class="chips">${known.map(([id, tier]) => `<span class="chip">${itemIcon(id)} ${esc(itemName(id))}: ${tier}</span>`).join('')}</div>`;
      }
    } else if (subTab === 'gift') {
      const dk = dayKey();
      if (f.giftDay === dk) {
        html += `<div class="muted">You already gave ${esc(v.name)} a gift today. Come back tomorrow!</div>`;
      } else {
        const giftables = Object.entries(G.state.inv).filter(([id, n]) => n > 0 && ITEMS[id] && !ITEMS[id].nosell);
        html += giftables.length ? '<div class="grid">' : '<div class="muted">No items to gift in your bag.</div>';
        for (const [id, n] of giftables) {
          html += `<button class="card" data-gift="${id}" style="cursor:pointer;text-align:left;">
            <div>${itemIcon(id)} <span class="muted">x${n}</span></div>
            <div style="font-weight:700;font-size:12px;">${esc(itemName(id))}</div>
          </button>`;
        }
        if (giftables.length) html += '</div>';
      }
    } else if (subTab === 'shop') {
      html += this.buildVillagerShopHTML(vid);
    } else if (subTab === 'sell') {
      html += this.buildSellHTML('shop');
    }

    const body = renderModal(`${v.name}`, tabs, subTab, html, nt => this.openVillager(vid, nt));
    body.querySelector('#fest-go')?.addEventListener('click', () => {
      if (G.quests.completeFestival(festivalToday())) this.openVillager(vid, 'talk');
    });
    body.querySelectorAll('[data-deliv]').forEach(b => b.onclick = () => {
      if (G.quests.deliver(b.dataset.deliv, vid)) this.openVillager(vid, 'talk');
    });
    body.querySelectorAll('[data-req]').forEach(b => b.onclick = () => {
      if (G.quests.completeDailyRequest(b.dataset.req)) this.openVillager(vid, 'talk');
    });
    body.querySelectorAll('[data-gift]').forEach(b => b.onclick = () => {
      const res = G.villagers.giveGift(vid, b.dataset.gift);
      this.toast(res.msg);
      this.openVillager(vid, 'talk');
    });
    this.bindVillagerShopEvents(body, vid, subTab);
  },

  buildVillagerShopHTML(vid) {
    let html = `<div class="muted" style="margin-bottom:10px;">Your Glimmer: <strong>✨ ${G.state.glimmer.toLocaleString()}</strong></div>`;
    if (vid === 'juniper') {
      const cap = COOP_LEVELS[G.state.coop.lvl].cap;
      const poultryCount = (G.state.ducks?.length || 0) + (G.state.chickens?.length || 0);
      html += `<div class="section-title">Adopt Ducks & Chickens (${poultryCount}/${cap} in coop)</div><div class="grid">`;
      for (const [col, dc] of Object.entries(DUCK_COLORS)) {
        const can = poultryCount < cap && G.state.glimmer >= dc.price;
        html += `<div class="card">
          <div>🦆 <strong>${esc(dc.name)}</strong></div>
          <div class="muted">✨ ${dc.price}</div>
          <button class="btn sm warm" data-buyduck="${col}" ${can ? '' : 'disabled'}>Adopt Duck</button>
        </div>`;
      }
      for (const [col, cc] of Object.entries(CHICKEN_COLORS)) {
        const can = poultryCount < cap && G.state.glimmer >= cc.price;
        html += `<div class="card">
          <div>🐔 <strong>${esc(cc.name)}</strong></div>
          <div class="muted">✨ ${cc.price}</div>
          <button class="btn sm warm" data-buychicken="${col}" ${can ? '' : 'disabled'}>Adopt Hen</button>
        </div>`;
      }
      html += `</div><div class="section-title">Duck Accessories & Feed</div><div class="grid">`;
      html += `<div class="card"><div>🌽 <strong>Duck Feed x5</strong></div><div class="muted">✨ 35</div><button class="btn sm primary" data-buyitem="duckfeed" data-qty="5" data-price="35" ${G.state.glimmer >= 35 ? '' : 'disabled'}>Buy</button></div>`;
      for (const [id, a] of Object.entries(DUCK_ACCS)) {
        if (id === 'none') continue;
        const owned = G.state.duckAccs.includes(id);
        html += `<div class="card"><div>${a.icon} <strong>${esc(a.name)}</strong></div><div class="muted">${owned ? 'Owned' : `✨ ${a.price}`}</div><button class="btn sm primary" data-buyitem="dacc_${id}" data-price="${a.price}" ${owned || G.state.glimmer < a.price ? 'disabled' : ''}>${owned ? 'Owned' : 'Buy'}</button></div>`;
      }
      html += `</div><div class="section-title">Seeds</div><div class="grid">`;
      for (const sid of SHOP_SEEDS) {
        const it = ITEMS[sid];
        const cr = CROPS[it.crop];
        html += `<div class="card"><div>${itemIcon(sid)} <strong>${esc(it.name)}</strong></div><div class="muted" style="font-size:11px;">${cr.seasons.join(', ')} · ✨${it.price}</div><button class="btn sm primary" data-buyitem="${sid}" data-price="${it.price}" ${G.state.glimmer < it.price ? 'disabled' : ''}>Buy</button></div>`;
      }
      html += `</div><div class="section-title">Daily Clothing</div><div class="grid">`;
      for (const cid of G.state.shopClothes || []) {
        const it = ITEMS[cid];
        if (!it) continue;
        const owned = G.state.wardrobe.includes(cid);
        html += `<div class="card"><div>${itemIcon(cid)} <strong>${esc(it.name)}</strong></div><div class="muted">${owned ? 'Owned' : `✨ ${it.price}`}</div><button class="btn sm primary" data-buyitem="${cid}" data-price="${it.price}" ${owned || G.state.glimmer < it.price ? 'disabled' : ''}>${owned ? 'Owned' : 'Buy'}</button></div>`;
      }
      html += '</div>';
    } else if (vid === 'pip') {
      html += `<div class="section-title">Flower Seeds</div><div class="grid">`;
      for (const sid of PIP_SEEDS) {
        const it = ITEMS[sid];
        html += `<div class="card"><div>${itemIcon(sid)} <strong>${esc(it.name)}</strong></div><div class="muted">✨ ${it.price}</div><button class="btn sm primary" data-buyitem="${sid}" data-price="${it.price}" ${G.state.glimmer < it.price ? 'disabled' : ''}>Buy</button></div>`;
      }
      html += '</div>';
    } else if (vid === 'bramble') {
      const cNext = COOP_LEVELS[G.state.coop.lvl + 1];
      const pNext = POND_LEVELS[G.state.pond.lvl + 1];
      html += `<div class="section-title">Duck Yard Upgrades</div>`;
      if (cNext) {
        const ok = hasAll(cNext.cost);
        html += `<div class="card-row"><div><strong>🏠 Coop Lv.${G.state.coop.lvl + 1}: ${esc(cNext.name)}</strong><div class="muted">Holds ${cNext.cap} ducks${cNext.feeder ? ' + Auto-Feeder' : ''}</div><div>${fmtCost(cNext.cost)}</div></div><button class="btn sm warm" id="up-coop" ${ok ? '' : 'disabled'}>Upgrade</button></div>`;
      } else html += `<div class="card-row"><strong>🏠 Coop is Max Level!</strong></div>`;
      if (pNext) {
        const ok = hasAll(pNext.cost);
        html += `<div class="card-row"><div><strong>💧 Pond Lv.${G.state.pond.lvl + 1}: ${esc(pNext.name)}</strong><div class="muted">+${pNext.happy}% duck happiness</div><div>${fmtCost(pNext.cost)}</div></div><button class="btn sm teal" id="up-pond" ${ok ? '' : 'disabled'}>Upgrade</button></div>`;
      } else html += `<div class="card-row"><strong>💧 Pond is Max Level!</strong></div>`;
      html += `<div class="section-title">Furniture Catalog</div><div class="grid">`;
      for (const fid of BRAMBLE_STOCK) {
        const it = ITEMS[fid];
        html += `<div class="card"><div>${itemIcon(fid)} <strong>${esc(it.name)}</strong></div><div class="muted">✨ ${it.price}</div><button class="btn sm primary" data-buyitem="${fid}" data-price="${it.price}" ${G.state.glimmer < it.price ? 'disabled' : ''}>Buy</button></div>`;
      }
      html += '</div>';
    } else if (vid === 'sable') {
      html += `<div class="section-title">Cooking Recipes</div>`;
      for (const [rid, price] of Object.entries(SABLE_RECIPES)) {
        const owned = G.state.recipes.cook.includes(rid);
        const cr = COOK_RECIPES[rid];
        html += `<div class="card-row"><div>${cr.icon} <strong>${esc(cr.name)}</strong> <span class="muted">(✨${price})</span></div><button class="btn sm primary" data-buyrec="${rid}" data-price="${price}" ${owned || G.state.glimmer < price ? 'disabled' : ''}>${owned ? 'Learned' : 'Learn'}</button></div>`;
      }
      html += `<div class="section-title">Wallpapers & Flooring</div><div class="grid">`;
      for (const sid of SABLE_STOCK) {
        const it = ITEMS[sid];
        html += `<div class="card"><div>${itemIcon(sid)} <strong>${esc(it.name)}</strong></div><div class="muted">✨ ${it.price}</div><button class="btn sm primary" data-buyitem="${sid}" data-price="${it.price}" ${G.state.glimmer < it.price ? 'disabled' : ''}>Buy</button></div>`;
      }
      html += '</div>';
    }
    return html;
  },

  buildSellHTML(mode) {
    const items = Object.entries(G.state.inv).filter(([id, n]) => n > 0 && ITEMS[id] && !ITEMS[id].nosell);
    if (!items.length) return '<div class="muted">Nothing sellable in your bag! Harvest crops, cook dishes, or craft furniture to sell.</div>';
    const mult = mode === 'ship' ? 1.1 : 1.0;
    let html = `<div class="muted" style="margin-bottom:8px;">${mode === 'ship' ? 'Shipping bin pays +10% overnight!' : 'Sell crops, flowers, duck goods, dishes, and crafted items instantly.'}</div>`;
    for (const [id, n] of items) {
      const it = ITEMS[id];
      const unit = Math.round(it.price * mult);
      html += `<div class="card-row">
        <div>${itemIcon(id)} <strong>${esc(it.name)}</strong> <span class="muted">x${n} · ✨${unit} each</span></div>
        <div style="display:flex;gap:4px;">
          <button class="btn sm" data-sell="${id}" data-q="1">1</button>
          ${n >= 5 ? `<button class="btn sm" data-sell="${id}" data-q="5">5</button>` : ''}
          <button class="btn sm warm" data-sell="${id}" data-q="${n}">All</button>
        </div>
      </div>`;
    }
    return html;
  },

  bindVillagerShopEvents(body, vid, subTab) {
    body.querySelectorAll('[data-buyitem]').forEach(b => b.onclick = () => {
      const id = b.dataset.buyitem;
      const price = Number(b.dataset.price);
      const qty = Number(b.dataset.qty || 1);
      if (G.state.glimmer < price) return;
      addGlimmer(-price);
      addItem(id, qty);
      G.audio?.sfx('coin');
      this.openVillager(vid, subTab);
    });
    body.querySelectorAll('[data-buyduck]').forEach(b => b.onclick = () => {
      const col = b.dataset.buyduck;
      const dc = DUCK_COLORS[col];
      const cap = COOP_LEVELS[G.state.coop.lvl].cap;
      const poultryCount = (G.state.ducks?.length || 0) + (G.state.chickens?.length || 0);
      if (poultryCount >= cap || G.state.glimmer < dc.price) return;
      const nm = prompt('Name your new duckling:', ['Puddle', 'Pippin', 'Mochi', 'Daisy', 'Clover', 'Sunny'][G.state.ducks.length % 6])?.trim() || 'Puddle';
      addGlimmer(-dc.price);
      G.state.ducks.push({ id: G.state.uid++, name: nm, color: col, acc: 'none', happy: 65, fedDay: '', petDay: '' });
      G.ducks.rebuildEntities();
      G.quests?.checkUnlocks();
      G.audio?.sfx('quack');
      this.toast(`🦆 Welcome ${nm} to the coop!`);
      this.openVillager(vid, subTab);
    });
    body.querySelectorAll('[data-buychicken]').forEach(b => b.onclick = () => {
      const col = b.dataset.buychicken;
      const cc = CHICKEN_COLORS[col];
      const cap = COOP_LEVELS[G.state.coop.lvl].cap;
      const poultryCount = (G.state.ducks?.length || 0) + (G.state.chickens?.length || 0);
      if (poultryCount >= cap || G.state.glimmer < cc.price) return;
      const nm = prompt('Name your new hen:', ['Nugget', 'Maple', 'Peep', 'Honey', 'Cinnamon', 'Buttercup'][G.state.chickens.length % 6])?.trim() || 'Nugget';
      addGlimmer(-cc.price);
      G.state.chickens.push({ id: G.state.uid++, name: nm, color: col, happy: 65, fedDay: '', petDay: '' });
      G.ducks.rebuildEntities();
      G.quests?.checkUnlocks();
      G.audio?.sfx('click');
      this.toast(`🐔 Welcome ${nm} to the coop!`);
      this.openVillager(vid, subTab);
    });
    body.querySelectorAll('[data-buyrec]').forEach(b => b.onclick = () => {
      const rid = b.dataset.buyrec, price = Number(b.dataset.price);
      if (G.state.glimmer < price || G.state.recipes.cook.includes(rid)) return;
      addGlimmer(-price);
      G.state.recipes.cook.push(rid);
      G.audio?.sfx('coin');
      this.openVillager(vid, subTab);
    });
    body.querySelector('#up-coop')?.addEventListener('click', () => {
      const next = COOP_LEVELS[G.state.coop.lvl + 1];
      if (!next || !hasAll(next.cost)) return;
      takeAll(next.cost);
      G.state.coop.lvl++;
      G.ducks.rebuildStructures();
      G.audio?.sfx('quest');
      this.toast(`🏠 Coop upgraded to ${next.name}!`);
      this.openVillager(vid, subTab);
    });
    body.querySelector('#up-pond')?.addEventListener('click', () => {
      const next = POND_LEVELS[G.state.pond.lvl + 1];
      if (!next || !hasAll(next.cost)) return;
      takeAll(next.cost);
      G.state.pond.lvl++;
      G.ducks.rebuildStructures();
      G.audio?.sfx('quest');
      this.toast(`💧 Pond upgraded to ${next.name}!`);
      this.openVillager(vid, subTab);
    });
    body.querySelectorAll('[data-sell]').forEach(b => b.onclick = () => {
      const id = b.dataset.sell, q = Math.min(count(id), Number(b.dataset.q));
      if (q <= 0) return;
      const earned = ITEMS[id].price * q;
      removeItem(id, q);
      addGlimmer(earned);
      G.quests?.event('sellvalue', earned);
      G.audio?.sfx('coin');
      this.openVillager(vid, 'sell');
    });
  },

  openShopCounter() {
    this.openVillager('juniper', 'shop');
  },

  // ============ Duck Coop, Chickens, Tamed Animals & Pond Manager ============
  openDucks(tab = 'coop') {
    const tabs = [
      { id: 'coop', label: '🦆 Ducks & Hens' },
      { id: 'tamed', label: '🦊 Tamed Animals' },
      { id: 'pond', label: '💧 Pond' },
    ];
    const dk = dayKey();
    const coop = G.state.coop;
    const pond = G.state.pond;
    let html = '';

    if (tab === 'coop') {
      const eggsN = Object.values(coop.eggs || {}).reduce((a, b) => a + b, 0);
      const poultryCount = (G.state.ducks?.length || 0) + (G.state.chickens?.length || 0);
      html += `<div class="card-row">
        <div><strong>${esc(COOP_LEVELS[coop.lvl].name)}</strong> <span class="muted">(${poultryCount}/${COOP_LEVELS[coop.lvl].cap} birds)</span></div>
        <div style="display:flex;gap:6px;">
          <button class="btn sm warm" id="dk-feedall">🌽 Feed All</button>
          <button class="btn sm teal" id="dk-collect" ${eggsN ? '' : 'disabled'}>🥚 Collect (${eggsN})</button>
        </div>
      </div>`;
      if (!poultryCount) {
        html += '<div class="muted" style="margin:10px 0;">No ducks or chickens yet! Visit Juniper at the shop in the town square to adopt some.</div>';
      }
      for (const d of G.state.ducks || []) {
        html += `<div class="card" style="margin-bottom:9px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>🦆 ${esc(d.name)} <span class="muted">(${DUCK_COLORS[d.color]?.name || d.color})</span></strong>
            <button class="btn sm" data-ren="${d.id}">✏️ Rename</button>
          </div>
          <div class="muted">Happiness: ${d.happy}% · ${d.fedDay === dk ? '🌽 Fed' : 'Hungry'} · ${d.petDay === dk ? '💛 Petted' : 'Needs pets'}</div>
          <div class="chips">${G.state.duckAccs.map(aid => `<button class="chip ${(d.acc || 'none') === aid ? 'active' : ''}" data-dacc="${d.id}:${aid}">${DUCK_ACCS[aid].icon} ${DUCK_ACCS[aid].name}</button>`).join('')}</div>
        </div>`;
      }
      for (const c of G.state.chickens || []) {
        html += `<div class="card" style="margin-bottom:9px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>🐔 ${esc(c.name)} <span class="muted">(${CHICKEN_COLORS[c.color]?.name || c.color})</span></strong>
            <button class="btn sm" data-ren-chk="${c.id}">✏️ Rename</button>
          </div>
          <div class="muted">Happiness: ${c.happy}% · ${c.fedDay === dk ? '🌽 Fed' : 'Hungry'} · ${c.petDay === dk ? '💛 Petted' : 'Needs pets'}</div>
        </div>`;
      }
      html += `<div class="section-title">Free Coop Wall Paint</div>
        <div class="swatches">${PAINT.map(c => `<button class="swatch ${coop.wall === c ? 'active' : ''}" data-cwall="${c}" style="background:${c}"></button>`).join('')}</div>
        <div class="section-title">Free Coop Roof Paint</div>
        <div class="swatches">${ROOF_PAINT.map(c => `<button class="swatch ${coop.roof === c ? 'active' : ''}" data-croof="${c}" style="background:${c}"></button>`).join('')}</div>`;
      const next = COOP_LEVELS[coop.lvl + 1];
      html += next
        ? `<div class="card-row" style="margin-top:10px;"><div><strong>Next Upgrade: ${esc(next.name)}</strong><div class="muted">Visit Old Bramble to build!</div><div>${fmtCost(next.cost)}</div></div></div>`
        : `<div class="muted" style="margin-top:8px;">✨ Coop is at maximum level!</div>`;
    } else if (tab === 'tamed') {
      const cap = G.wildlife.shelterCap();
      const tamed = G.state.tamed || [];
      const dropTotal = tamed.reduce((s, t) => s + Object.values(t.drops || {}).reduce((a, b) => a + b, 0), 0);
      html += `<div class="card-row">
        <div><strong>🏡 Tamed Companions (${tamed.length}/${cap})</strong><div class="muted">Craft Pasture Shelters, Dens, or Owl Perches for more capacity!</div></div>
        <button class="btn sm teal" id="tm-collect" ${dropTotal ? '' : 'disabled'}>🎁 Collect (${dropTotal})</button>
      </div>`;
      if (!tamed.length) {
        html += '<div class="muted" style="margin:10px 0;">No wild animals invited yet! Find Bunnies, Goats, Foxes, Fawns, Owls, and Hedgehogs around the island and feed/pet them to earn their trust.</div>';
      }
      for (const t of tamed) {
        const info = WILD_ANIMALS[t.species];
        const drops = Object.entries(t.drops || {}).filter(([, n]) => n > 0).map(([id, n]) => `${n}x ${itemName(id)}`).join(', ');
        html += `<div class="card" style="margin-bottom:9px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>${info.icon} ${esc(t.name)} <span class="muted">(${info.name})</span></strong>
            <button class="btn sm" data-ren-tm="${t.id}">✏️ Rename</button>
          </div>
          <div class="muted">Happiness: ${t.happy}% · ${t.fedDay === dk ? '💚 Fed' : 'Hungry'} · ${t.petDay === dk ? '💛 Petted' : 'Needs pets'}</div>
          ${drops ? `<div style="font-size:12px;font-weight:700;color:#3b8c66;">Ready gifts: ${esc(drops)}</div>` : ''}
        </div>`;
      }
    } else {
      const pInfo = POND_LEVELS[pond.lvl];
      html += `<div class="card" style="margin-bottom:10px;">
        <strong>💧 ${esc(pInfo.name)} (Lv.${pond.lvl})</strong>
        <div class="muted">Pond happiness bonus: +${pInfo.happy}%</div>
        ${pond.lvl >= 2 ? `<button class="btn sm" id="pond-lilies">${pond.lilies ? '🪷 Hide Lily Pads' : '🪷 Show Lily Pads'}</button>` : '<div class="muted">Upgrade to Lv.2 at Old Bramble to unlock lily pads!</div>'}
      </div>`;
      const next = POND_LEVELS[pond.lvl + 1];
      if (next) html += `<div class="card-row"><div><strong>Next Upgrade: ${esc(next.name)}</strong><div class="muted">Visit Old Bramble to build!</div><div>${fmtCost(next.cost)}</div></div></div>`;
    }

    const body = renderModal('🏡 Homestead Animals', tabs, tab, html, nt => this.openDucks(nt));
    body.querySelector('#dk-feedall')?.addEventListener('click', () => {
      const n = G.ducks.feedAll();
      this.toast(n ? `🌽 Fed ${n} bird${n > 1 ? 's' : ''}!` : 'All birds are fed (or out of Duck Feed / Fairy Wheat).');
      this.openDucks('coop');
    });
    body.querySelector('#dk-collect')?.addEventListener('click', () => {
      const n = G.ducks.collectEggs();
      this.toast(`🥚 Collected ${n} goods!`);
      this.openDucks('coop');
    });
    body.querySelector('#tm-collect')?.addEventListener('click', () => {
      const n = G.wildlife.collectAllTamedDrops();
      this.toast(`🎁 Collected ${n} companion gifts!`);
      this.openDucks('tamed');
    });
    body.querySelectorAll('[data-ren]').forEach(b => b.onclick = () => {
      const d = G.state.ducks.find(x => x.id === Number(b.dataset.ren));
      if (!d) return;
      const nn = prompt('New name:', d.name)?.trim();
      if (nn) { d.name = nn; this.openDucks('coop'); }
    });
    body.querySelectorAll('[data-ren-chk]').forEach(b => b.onclick = () => {
      const c = G.state.chickens.find(x => x.id === Number(b.dataset.renChk));
      if (!c) return;
      const nn = prompt('New name:', c.name)?.trim();
      if (nn) { c.name = nn; this.openDucks('coop'); }
    });
    body.querySelectorAll('[data-ren-tm]').forEach(b => b.onclick = () => {
      const t = G.state.tamed.find(x => x.id === Number(b.dataset.renTm));
      if (!t) return;
      const nn = prompt('New name:', t.name)?.trim();
      if (nn) { t.name = nn; this.openDucks('tamed'); }
    });
    body.querySelectorAll('[data-dacc]').forEach(b => b.onclick = () => {
      const [id, aid] = b.dataset.dacc.split(':');
      const d = G.state.ducks.find(x => x.id === Number(id));
      if (!d) return;
      d.acc = aid;
      G.ducks.rebuildEntities();
      G.audio?.sfx('click');
      this.openDucks('coop');
    });
    body.querySelectorAll('[data-cwall]').forEach(b => b.onclick = () => { coop.wall = b.dataset.cwall; G.ducks.rebuildStructures(); this.openDucks('coop'); });
    body.querySelectorAll('[data-croof]').forEach(b => b.onclick = () => { coop.roof = b.dataset.croof; G.ducks.rebuildStructures(); this.openDucks('coop'); });
    body.querySelector('#pond-lilies')?.addEventListener('click', () => { pond.lilies = !pond.lilies; G.ducks.rebuildStructures(); this.openDucks('pond'); });
  },

  // ============ Wild Animal Taming Modal ============
  openWildAnimal(wildEnt) {
    const info = WILD_ANIMALS[wildEnt.species];
    const tr = G.wildlife.trustOf(wildEnt.id);
    const dk = dayKey();
    const ready = tr.pts >= info.trustNeed;
    const cap = G.wildlife.shelterCap();
    const html = `
      <div class="speech-box">
        <strong>${info.icon} Wild ${esc(info.name)}</strong>
        <div>${esc(info.desc)}</div>
      </div>
      <div class="card" style="margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong>Trust Level</strong>
          <span>${tr.pts} / ${info.trustNeed} ❤️</span>
        </div>
        <div class="prog-bar"><div style="width:${clamp((tr.pts / info.trustNeed) * 100, 0, 100)}%"></div></div>
        <div class="muted" style="margin-top:6px;">Farm companion spots: ${G.state.tamed.length}/${cap} · Decor unlock on tame: <strong>${esc(ITEMS[info.decorUnlock]?.name || '')}</strong></div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        <button class="btn" id="wa-pet" ${tr.petDay === dk ? 'disabled' : ''}>💛 Pet Gently (+0.5 Trust${tr.petDay === dk ? ' · Done today' : ''})</button>
        <button class="btn warm" id="wa-treat1" ${tr.feedDay === dk || count(info.treat) <= 0 ? 'disabled' : ''}>
          ${itemIcon(info.treat)} Offer ${esc(itemName(info.treat))} (+1.5 Trust · You have ${count(info.treat)})
        </button>
        <button class="btn teal" id="wa-treat2" ${tr.feedDay === dk || count(info.altTreat) <= 0 ? 'disabled' : ''}>
          ${itemIcon(info.altTreat)} Offer ${esc(itemName(info.altTreat))} (+1.0 Trust · You have ${count(info.altTreat)})
        </button>
        <button class="btn primary" id="wa-invite" ${ready ? '' : 'disabled'}>🏡 Invite to Live on Farm</button>
      </div>
    `;
    const body = renderModal(`${info.icon} ${info.name}`, null, null, html);
    body.querySelector('#wa-pet').onclick = () => { const r = G.wildlife.petWild(wildEnt.id); this.toast(r.msg); this.openWildAnimal(wildEnt); };
    body.querySelector('#wa-treat1').onclick = () => { const r = G.wildlife.feedWild(wildEnt, info.treat); this.toast(r.msg); this.openWildAnimal(wildEnt); };
    body.querySelector('#wa-treat2').onclick = () => { const r = G.wildlife.feedWild(wildEnt, info.altTreat); this.toast(r.msg); this.openWildAnimal(wildEnt); };
    body.querySelector('#wa-invite').onclick = () => {
      const r = G.wildlife.inviteWild(wildEnt);
      this.toast(r.msg);
      if (r.ok) closeModal();
    };
  },

  // ============ Sewing Loom & Outfit Dyeing ============
  openTailor(tab = 'sew') {
    const tabs = [{ id: 'sew', label: '🧵 Craft Clothes' }, { id: 'dye', label: '🎨 Dye Outfits' }];
    let html = '';
    if (tab === 'sew') {
      html += `<div class="muted" style="margin-bottom:10px;">Craft outfits, hats, shoes, and fairy wings from Wool, Bunny Fluff, Cotton, and Feathers!</div>`;
      for (const [id, rec] of Object.entries(TAILOR_RECIPES)) {
        const it = ITEMS[rec.out];
        const owned = G.state.wardrobe.includes(rec.out);
        const ok = !owned && hasAll(rec.in);
        html += `<div class="card-row">
          <div style="flex:1;">
            <div style="font-weight:800;">${itemIcon(rec.out)} ${esc(it.name)}</div>
            <div>${owned ? '<span style="color:#3b8c66;font-weight:700;font-size:12px;">In Wardrobe ✓</span>' : fmtCost(rec.in)}</div>
          </div>
          <button class="btn sm ${ok ? 'primary' : ''}" data-sew="${id}" ${ok ? '' : 'disabled'}>${owned ? 'Owned' : 'Sew'}</button>
        </div>`;
      }
    } else {
      html += `<div class="muted" style="margin-bottom:8px;">Dye any owned clothing style into a new color using <strong>1 Flower</strong> (or <strong>2 Wildberries</strong>)!</div>`;
      const ownedStyles = new Set();
      for (const id of G.state.wardrobe) {
        const it = ITEMS[id];
        if (it) ownedStyles.add(`${it.slot}:${it.style}`);
      }
      const dyePick = count('anyflower') > 0 ? { id: 'anyflower', n: 1, label: '1x Any Flower' } : count('wildberry') >= 2 ? { id: 'wildberry', n: 2, label: '2x Wildberry' } : count('wildherb') >= 2 ? { id: 'wildherb', n: 2, label: '2x Wild Herb' } : null;
      html += `<div class="card" style="margin-bottom:10px;"><strong>Dye Supply:</strong> ${dyePick ? `Ready (${dyePick.label})` : '<span style="color:#c04464;">Need 1 Flower or 2 Wildberries / Herbs</span>'}</div>`;
      for (const key of ownedStyles) {
        const [slot, style] = key.split(':');
        const info = CLOTH_STYLES[slot]?.[style];
        if (!info) continue;
        html += `<div class="card" style="margin-bottom:9px;">
          <strong>${info[1]} ${esc(info[0])} <span class="muted">(${SLOT_NAMES[slot]})</span></strong>
          <div class="swatches">${Object.entries(CLOTH_COLORS).map(([cn, hex]) => {
            const targetId = `c_${slot}_${style}_${cn}`;
            const hasCol = G.state.wardrobe.includes(targetId);
            return `<button class="swatch ${hasCol ? 'active' : ''}" data-dye="${targetId}" title="${cn}${hasCol ? ' (Owned)' : ''}" style="background:${hex};opacity:${hasCol ? 1 : 0.72};"></button>`;
          }).join('')}</div>
        </div>`;
      }
    }

    const body = renderModal('🧵 Sewing Loom & Dyeing', tabs, tab, html, nt => this.openTailor(nt));
    body.querySelectorAll('[data-sew]').forEach(b => b.onclick = () => {
      const rec = TAILOR_RECIPES[b.dataset.sew];
      if (!rec || G.state.wardrobe.includes(rec.out) || !hasAll(rec.in)) return;
      takeAll(rec.in);
      addItem(rec.out, 1);
      G.audio?.sfx('craft');
      G.quests?.event('tailor', 1);
      this.openTailor('sew');
    });
    body.querySelectorAll('[data-dye]').forEach(b => b.onclick = () => {
      const targetId = b.dataset.dye;
      if (G.state.wardrobe.includes(targetId)) {
        this.toast('You already have that color in your wardrobe!');
        return;
      }
      if (count('anyflower') > 0) removeItem('anyflower', 1);
      else if (count('wildberry') >= 2) removeItem('wildberry', 2);
      else if (count('wildherb') >= 2) removeItem('wildherb', 2);
      else { this.toast('Need 1 Flower or 2 Wildberries/Herbs to dye!'); G.audio?.sfx('error'); return; }
      addItem(targetId, 1);
      G.audio?.sfx('craft');
      G.quests?.event('tailor', 1);
      this.openTailor('dye');
    });
  },

  // ============ Tabbed In-Game Field Guide ============
  openGuide(tab = 'start') {
    const tabs = [
      { id: 'start', label: '🧭 Basics' },
      { id: 'trees', label: '🌳 Flora' },
      { id: 'farming', label: '🌱 Hybrids' },
      { id: 'animals', label: '🐾 Animals' },
      { id: 'bugs', label: '🦋 Wildlife' },
      { id: 'tailor', label: '🧵 Craft & Sell' },
    ];
    let html = '';
    if (tab === 'start') {
      html = `
        <div class="card" style="margin-bottom:9px;">
          <strong>🎮 Controls</strong>
          <div class="muted">• <strong>Virtual Joystick mode:</strong> Move with left thumbstick (or WASD), drag anywhere to orbit camera, pinch/scroll to zoom, tap right Action button (or Space/E) to interact.<br>• <strong>Tap-to-Move mode:</strong> Switch in ⚙️ Settings to tap the ground, trees, crops, or animals directly!</div>
        </div>
        <div class="card" style="margin-bottom:9px;">
          <strong>🗺️ Island Landmarks</strong>
          <div class="muted">• <strong>Your Cottage & Farm:</strong> West side — bed (optional wake-up time), Wardrobe Mirror (free restyling), Stove, Workbench & Sewing Loom.<br>• <strong>Duck & Chicken Yard:</strong> East of your cottage.<br>• <strong>Town Square (East):</strong> Juniper's Store, Saturday Market Stall, Pip's Mushroom (NW), Old Bramble's Stump (NE), Sable's Cottage (Far East).</div>
        </div>`;
    } else if (tab === 'trees') {
      html = `
        <div class="card" style="margin-bottom:9px;">
          <strong>🌳 Differentiated Trees</strong>
          <div class="muted">Look at tree canopies before shaking — they show what they hold:<br>• <strong>Apple Tree:</strong> Red apples → Dew Apples & Wood<br>• <strong>Peach Tree:</strong> Coral peaches → Blush Peaches & Wood<br>• <strong>Nut Tree:</strong> Acorns on branches → Hazelnuts & Wood<br>• <strong>Pine Tree:</strong> Evergreen cones → Extra Wood<br>• <strong>Glow Tree:</strong> Glowing pods → Fairy Dust & Wood</div>
        </div>
        <div class="card">
          <strong>🌿 Differentiated Shrubs</strong>
          <div class="muted">• <strong>Wildberry Bush:</strong> Red berries → Wildberries<br>• <strong>Cotton Shrub:</strong> Fluffy white puffs → Cotton Bolls & Fiber<br>• <strong>Herb Bush:</strong> Golden blossoms → Wild Herbs</div>
        </div>`;
    } else if (tab === 'farming') {
      html = `
        <div class="card" style="margin-bottom:9px;">
          <strong>🌱 Farming & Bumblebee Boost</strong>
          <div class="muted">Till soil with ⛏️ Hoe, select seeds in your hotbar to plant, and water with 💧 Water for 2x growth. Having <strong>Bumblebees</strong> or a crafted <strong>Cozy Beehive</strong> near your field speeds up growth (+35%) and boosts hybrid chances (+40%)!</div>
        </div>
        <div class="card">
          <strong>🌸 Hybrids</strong>
          <div class="muted">Leave two different flower colors or compatible crops side-by-side in tilled soil and keep them watered:<br>• Red + White = Pink · Red + Yellow = Orange<br>• Blue + White = Lavender · Blue + Yellow = Green · Blue + Red = Purple<br>• Rare Tier: Orange+Purple = Starlit, Lavender+Pink = Aurora, Green+Purple = Midnight<br>• Crop Hybrids: Moonberry×Sunmelon→Duskmelon, Dewturnip×Starcarrot→Twinkle Radish, Frostleek×Moonberry→Crystal Leek, Emberpumpkin×Fairywheat→Ember Grain.</div>
        </div>`;
    } else if (tab === 'animals') {
      const seen = G.state.almanac.animals || {};
      html = `<div class="muted" style="margin-bottom:8px;">Pet and feed wild animals 2–3 times to invite them home! Taming a species unlocks its themed furniture recipe.</div>`;
      for (const [sp, a] of Object.entries(WILD_ANIMALS)) {
        const tamed = !!seen[sp];
        html += `<div class="card" style="margin-bottom:8px;">
          <div style="display:flex;justify-content:space-between;"><strong>${a.icon} ${esc(a.name)}</strong><span>${tamed ? '✅ Tamed' : '🌿 Wild'}</span></div>
          <div class="muted">${esc(a.desc)}<br>Shelter: ${esc(ITEMS['f_' + a.shelter]?.name || a.shelter)} · Unlocks: <strong>${esc(ITEMS[a.decorUnlock]?.name || '')}</strong></div>
        </div>`;
      }
    } else if (tab === 'bugs') {
      const seen = G.state.almanac.bugs || {};
      html = `<div class="muted" style="margin-bottom:8px;">Equip 🕸️ Bug Net (or use Hand) to catch butterflies and bumblebees! Every species caught unlocks a themed furniture recipe.</div>`;
      for (const [id, b] of Object.entries(BUGS)) {
        const caught = !!seen[id];
        html += `<div class="card-row">
          <div>${b.icon} <strong>${esc(b.name)}</strong> <span class="muted">(${b.area})</span><div class="muted">Unlocks: ${esc(ITEMS[b.decorUnlock]?.name || '')}</div></div>
          <span>${caught ? '✅ Logged' : '🔎 Uncaught'}</span>
        </div>`;
      }
    } else {
      html = `
        <div class="card" style="margin-bottom:9px;">
          <strong>🧵 Clothes Crafting & Dyeing</strong>
          <div class="muted">Use the Sewing Loom inside your cottage (or craft one) to sew outfits from Wool, Bunny Fluff, Cotton, and Feathers, and dye owned styles using flowers or berries.</div>
        </div>
        <div class="card">
          <strong>💰 3 Ways to Sell Anything</strong>
          <div class="muted">• <strong>Juniper's Store:</strong> Instant Glimmer for crops, dishes, furniture, animal goods & bugs.<br>• <strong>Shipping Bin (outside cottage):</strong> Pays +10% overnight!<br>• <strong>Market Stall (Town Square):</strong> Open Saturdays 8AM–6PM (or toggle Market Day in Settings) to set higher prices.</div>
        </div>`;
    }
    renderModal('📘 Featherwing Field Guide', tabs, tab, html, nt => this.openGuide(nt));
  },

  // ============ Shipping Bin ============
  openShipping() {
    const bin = G.state.ship.items || {};
    let total = 0;
    let binList = '';
    for (const [id, n] of Object.entries(bin)) {
      const val = Math.round((ITEMS[id]?.price || 10) * 1.1) * n;
      total += val;
      binList += `<span class="chip">${itemIcon(id)} ${esc(itemName(id))} x${n} (✨${val})</span>`;
    }
    const html = `
      <div class="card" style="margin-bottom:10px;">
        <strong>📦 Tonight's Shipment (✨${total} tomorrow morning)</strong>
        <div class="chips">${binList || '<span class="muted">Bin is empty.</span>'}</div>
      </div>
      ${this.buildSellHTML('ship')}
    `;
    const body = renderModal('📦 Shipping Bin', null, null, html);
    body.querySelectorAll('[data-sell]').forEach(b => b.onclick = () => {
      const id = b.dataset.sell, q = Math.min(count(id), Number(b.dataset.q));
      if (q <= 0) return;
      removeItem(id, q);
      bin[id] = (bin[id] || 0) + q;
      G.state.ship.items = bin;
      G.quests?.event('ship', q);
      G.audio?.sfx('pickup');
      this.openShipping();
    });
  },

  // ============ Weekly Market Stall ============
  openMarket() {
    const m = G.state.market;
    const isSat = isMarketDay();
    let html = `
      <div class="card-row">
        <div>
          <strong>🎪 Weekly Market Stall</strong>
          <div class="muted">${isSat ? 'Open today! Visitors are browsing.' : 'Open Saturdays 8AM–6PM (or toggle Market in Settings).'}</div>
        </div>
        <div style="display:flex;gap:6px;">
          ${isSat ? '<button class="btn sm teal" id="mkt-bell">🔔 Ring Bell</button>' : ''}
          <button class="btn sm warm" id="mkt-cash" ${m.cash > 0 ? '' : 'disabled'}>Collect ✨${m.cash || 0}</button>
        </div>
      </div>
      <div class="section-title">Current Listings (${m.listings.length}/6)</div>
    `;
    if (!m.listings.length) html += '<div class="muted" style="margin-bottom:8px;">No items on the stall yet. Stock items below!</div>';
    m.listings.forEach((l, idx) => {
      html += `<div class="card-row">
        <div>${itemIcon(l.item)} <strong>${esc(itemName(l.item))}</strong> x${l.count} @ ✨${l.price} each</div>
        <button class="btn sm danger" data-unstock="${idx}">Take Back</button>
      </div>`;
    });

    if (m.log?.length) {
      html += `<div class="section-title">Recent Sales</div><div class="card" style="margin-bottom:10px;font-size:12px;">${m.log.slice(0, 5).map(s => `<div>• ${esc(s)}</div>`).join('')}</div>`;
    }

    if (m.listings.length < 6) {
      html += `<div class="section-title">Stock from Bag</div>`;
      const items = Object.entries(G.state.inv).filter(([id, n]) => n > 0 && ITEMS[id] && !ITEMS[id].nosell);
      if (!items.length) html += '<div class="muted">No sellable items in your bag.</div>';
      for (const [id, n] of items) {
        const base = ITEMS[id].price;
        html += `<div class="card-row">
          <div>${itemIcon(id)} <strong>${esc(itemName(id))}</strong> x${n} <span class="muted">(Base ✨${base})</span></div>
          <div style="display:flex;gap:4px;">
            <button class="btn sm" data-stock="${id}" data-mult="1">1x Base</button>
            <button class="btn sm primary" data-stock="${id}" data-mult="1.3">1.3x</button>
          </div>
        </div>`;
      }
    }

    const body = renderModal('🎪 Market Stall', null, null, html);
    body.querySelector('#mkt-cash')?.addEventListener('click', () => {
      if (m.cash <= 0) return;
      const amt = m.cash;
      m.cash = 0;
      addGlimmer(amt);
      G.audio?.sfx('coin');
      this.toast(`💰 Collected ✨ ${amt} from your stall!`);
      this.openMarket();
    });
    body.querySelector('#mkt-bell')?.addEventListener('click', () => {
      const n = G.quests.simulateMarketWave(true);
      if (!n) this.toast('Stock some items on your stall first!');
      this.openMarket();
    });
    body.querySelectorAll('[data-unstock]').forEach(b => b.onclick = () => {
      const idx = Number(b.dataset.unstock);
      const [l] = m.listings.splice(idx, 1);
      if (l) addItem(l.item, l.count);
      refreshStallGoods();
      this.openMarket();
    });
    body.querySelectorAll('[data-stock]').forEach(b => b.onclick = () => {
      const id = b.dataset.stock;
      const mult = Number(b.dataset.mult);
      const qty = Math.min(count(id), 5);
      if (qty <= 0 || m.listings.length >= 6) return;
      removeItem(id, qty);
      m.listings.push({ item: id, count: qty, price: Math.max(1, Math.round(ITEMS[id].price * mult)) });
      refreshStallGoods();
      G.audio?.sfx('pickup');
      this.openMarket();
    });
  },

  // ============ Sleep (Optional + Wake-Up Time Picker) ============
  openSleep() {
    const html = `
      <div class="muted" style="margin-bottom:12px;">Sleeping is completely optional! Pick what time you want to wake up and the island clock will advance to it.</div>
      <div class="grid" style="margin-bottom:12px;">
        <button class="btn teal" data-wake="6">🌅 6:00 AM Dawn</button>
        <button class="btn primary" data-wake="8">☀️ 8:00 AM Morning</button>
        <button class="btn" data-wake="12">🌤️ 12:00 PM Noon</button>
        <button class="btn warm" data-wake="17.5">🌇 5:30 PM Golden</button>
        <button class="btn" data-wake="21">🌙 9:00 PM Starlight</button>
      </div>
      <div class="section-title">Or Custom Wake-Up Hour</div>
      <div style="display:flex;gap:8px;align-items:center;">
        <input id="wake-hr" type="range" min="0" max="23" value="7" style="flex:1;">
        <span id="wake-lbl" style="font-weight:800;min-width:64px;">7:00 AM</span>
        <button id="wake-go" class="btn primary sm">Sleep</button>
      </div>
    `;
    const body = renderModal('🛏️ Cozy Bed', null, null, html);
    const wakeAt = hr => {
      const now = gameNow();
      const target = new Date(now);
      const hh = Math.floor(hr), mm = Math.round((hr - hh) * 60);
      target.setHours(hh, mm, 0, 0);
      if (target.getTime() <= now.getTime() + 60000) target.setDate(target.getDate() + 1);
      G.state.settings.timeOffset += target.getTime() - now.getTime();
      G.quests.checkDayRollover(false);
      G.farm.tick(true);
      saveState();
      closeModal();
      G.audio?.sfx('quest');
      this.toast(`☀️ Woke up at ${fmtTime(gameNow())}!`);
    };
    body.querySelectorAll('[data-wake]').forEach(b => b.onclick = () => wakeAt(Number(b.dataset.wake)));
    const rngEl = body.querySelector('#wake-hr'), lblEl = body.querySelector('#wake-lbl');
    rngEl.oninput = () => {
      const h = Number(rngEl.value);
      const ap = h >= 12 ? 'PM' : 'AM';
      lblEl.textContent = `${h % 12 || 12}:00 ${ap}`;
    };
    body.querySelector('#wake-go').onclick = () => wakeAt(Number(rngEl.value));
  },

  // ============ Settings & Clock / Testing Controls ============
  openSettings() {
    const s = G.state.settings;
    const now = gameNow();
    const localISO = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

    const html = `
      <div class="section-title">Controls & Display</div>
      <div class="card" style="margin-bottom:10px;">
        <div style="font-weight:700;margin-bottom:4px;">Phone / Movement Mode</div>
        <div class="chips">
          <button class="chip ${s.controls === 'joystick' ? 'active' : ''}" data-ctrl="joystick">🕹️ Virtual Joystick</button>
          <button class="chip ${s.controls === 'tap' ? 'active' : ''}" data-ctrl="tap">👆 Tap-to-Move</button>
        </div>
        <div style="font-weight:700;margin:6px 0 4px;">Graphics Quality</div>
        <div class="chips">
          ${['auto', 'low', 'high'].map(q => `<button class="chip ${s.quality === q ? 'active' : ''}" data-qual="${q}">${q.toUpperCase()}</button>`).join('')}
        </div>
        <div style="display:flex;align-items:center;gap:8px;margin-top:6px;">
          <span style="min-width:78px;font-size:13px;font-weight:700;">🎵 Music</span>
          <input id="vol-m" type="range" min="0" max="1" step="0.05" value="${s.music}" style="flex:1;">
        </div>
        <div style="display:flex;align-items:center;gap:8px;margin-top:6px;">
          <span style="min-width:78px;font-size:13px;font-weight:700;">🔔 SFX</span>
          <input id="vol-s" type="range" min="0" max="1" step="0.05" value="${s.sfx}" style="flex:1;">
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
          <button class="btn sm ${s.showTips !== false ? 'teal' : ''}" id="tog-tips">${s.showTips !== false ? '💡 Tips: ON' : '💡 Tips: OFF'}</button>
          <button class="btn sm primary" id="open-guide-btn">📘 Field Guide</button>
        </div>
      </div>

      <div class="section-title">Clock, Seasons & Testing</div>
      <div class="card" style="margin-bottom:10px;">
        <div class="muted" style="margin-bottom:6px;">Current Game Time: <strong>${esc(now.toLocaleString())}</strong></div>
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          <input id="set-dt" type="datetime-local" class="field-input" value="${localISO}">
          <button id="apply-dt" class="btn sm primary">Set</button>
        </div>
        <div class="chips">
          <button class="chip" data-jmp="6">🌅 Dawn</button>
          <button class="chip" data-jmp="12">☀️ Noon</button>
          <button class="chip" data-jmp="18">🌇 Golden</button>
          <button class="chip" data-jmp="21">🌙 Night</button>
          <button class="chip" id="jmp-day">⏭️ +1 Day</button>
          <button class="chip" id="jmp-real">🕰️ Real Clock</button>
        </div>
        <div style="font-weight:700;margin:6px 0 4px;">Season</div>
        <div class="chips">
          ${['auto', 'spring', 'summer', 'autumn', 'winter'].map(se => `<button class="chip ${(s.seasonOverride || 'auto') === se ? 'active' : ''}" data-seas="${se}">${se}</button>`).join('')}
        </div>
        <div style="font-weight:700;margin:6px 0 4px;">Weather</div>
        <div class="chips">
          ${['auto', 'sunny', 'cloudy', 'rain', 'fog', 'snow'].map(wx => `<button class="chip ${(s.weatherOverride || 'auto') === wx ? 'active' : ''}" data-wx="${wx}">${wx}</button>`).join('')}
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
          <button class="btn sm ${s.forceFestival ? 'warm' : ''}" id="tog-fest">${s.forceFestival ? '🎊 Festival: ON' : '🎊 Trigger Festival'}</button>
          <button class="btn sm ${s.forceMarket ? 'teal' : ''}" id="tog-mkt">${s.forceMarket ? '🎪 Market: ON' : '🎪 Trigger Market'}</button>
        </div>
      </div>

      <div class="section-title">Save Data</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn sm primary" id="sv-now">💾 Save</button>
        <button class="btn sm" id="sv-exp">⬇️ Export .json</button>
        <button class="btn sm" id="sv-imp">⬆️ Import .json</button>
        <button class="btn sm danger" id="sv-wipe">🗑️ Reset Save</button>
      </div>
    `;

    const body = renderModal('⚙️ Settings', null, null, html);
    body.querySelectorAll('[data-ctrl]').forEach(b => b.onclick = () => { s.controls = b.dataset.ctrl; this.refreshHUDVisibility(); this.openSettings(); });
    body.querySelectorAll('[data-qual]').forEach(b => b.onclick = () => { s.quality = b.dataset.qual; G.applyQuality?.(); this.openSettings(); });
    body.querySelector('#vol-m').oninput = e => { s.music = Number(e.target.value); G.audio?.setVolumes(); };
    body.querySelector('#vol-s').oninput = e => { s.sfx = Number(e.target.value); G.audio?.setVolumes(); };
    body.querySelector('#tog-tips').onclick = () => { s.showTips = !(s.showTips !== false); this.openSettings(); };
    body.querySelector('#open-guide-btn').onclick = () => this.openGuide('start');

    body.querySelector('#apply-dt').onclick = () => {
      const val = body.querySelector('#set-dt').value;
      if (!val) return;
      const target = new Date(val);
      if (!isNaN(target.getTime())) {
        s.timeOffset = target.getTime() - Date.now();
        G.quests.checkDayRollover(false);
        G.farm.tick(true);
        this.openSettings();
      }
    };
    body.querySelectorAll('[data-jmp]').forEach(b => b.onclick = () => {
      const h = Number(b.dataset.jmp);
      const t = new Date(gameNow());
      t.setHours(h, 0, 0, 0);
      s.timeOffset += t.getTime() - gameNow().getTime();
      G.farm.tick(false);
      this.openSettings();
    });
    body.querySelector('#jmp-day').onclick = () => {
      s.timeOffset += 86400000;
      G.quests.checkDayRollover(false);
      G.farm.tick(true);
      this.openSettings();
    };
    body.querySelector('#jmp-real').onclick = () => {
      s.timeOffset = 0;
      G.quests.checkDayRollover(false);
      this.openSettings();
    };
    body.querySelectorAll('[data-seas]').forEach(b => b.onclick = () => { s.seasonOverride = b.dataset.seas; setSeason(seasonOf()); this.openSettings(); });
    body.querySelectorAll('[data-wx]').forEach(b => b.onclick = () => { s.weatherOverride = b.dataset.wx; this.openSettings(); });
    body.querySelector('#tog-fest').onclick = () => { s.forceFestival = !s.forceFestival; this.openSettings(); };
    body.querySelector('#tog-mkt').onclick = () => { s.forceMarket = !s.forceMarket; this.openSettings(); };

    body.querySelector('#sv-now').onclick = () => { saveState(); this.toast('💾 Game saved!'); };
    body.querySelector('#sv-exp').onclick = () => exportSave();
    body.querySelector('#sv-imp').onclick = () => $('import-file').click();
    body.querySelector('#sv-wipe').onclick = () => {
      if (confirm('Reset your island save?')) { wipeSave(); location.reload(); }
    };
  },
};

G.ui = ui;
