import { G, clamp, rng } from './util.js';
import { QUESTS, STORY_START, START_CRAFT, START_COOK, ITEMS, SHOP_SEEDS, CLOTH_STYLES, CLOTH_COLORS, FESTIVALS } from './data.js';
import { count, hasAll, takeAll, addGlimmer, addItem, itemName, dayKey, weekKey, isMarketDay, hourF, gameNow } from './state.js';
import { refreshDaily, updateTreeVisual, refreshStallGoods } from './world.js';

function refreshShopClothes(dk) {
  const r = rng('clothes' + dk);
  const pool = [];
  for (const [slot, styles] of Object.entries(CLOTH_STYLES)) {
    for (const style of Object.keys(styles)) {
      for (const col of Object.keys(CLOTH_COLORS)) {
        const id = `c_${slot}_${style}_${col}`;
        if (!G.state.wardrobe.includes(id)) pool.push(id);
      }
    }
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  G.state.shopDay = dk;
  G.state.shopClothes = pool.slice(0, 6);
}

let lastMarketTick = 0;

export const quests = {
  initQuests() {
    const st = G.state;
    if (!st.recipes.craft.length) st.recipes.craft = START_CRAFT.slice();
    if (!st.recipes.cook.length) st.recipes.cook = START_COOK.slice();
    if (!Object.keys(st.quests.active).length && !st.quests.done.length) {
      this.activate('welcome');
    }
    for (const hq of ['homestead_poultry', 'wild_friend', 'bug_watcher', 'tailor_first']) {
      if (st.quests.done.some(d => d.id === 'welcome')) this.activate(hq);
    }
    this.checkUnlocks();
    updateTreeVisual();
    refreshStallGoods();
    this.checkDayRollover(true);
  },

  activate(qid) {
    const q = QUESTS[qid];
    if (!q) return;
    const st = G.state.quests;
    if (st.active[qid] || st.done.some(d => d.id === qid)) return;
    st.active[qid] = { prog: 0, talked: {}, alt: {} };
    G.ui?.toast(`📜 New Quest: ${q.title}`);
  },

  checkUnlocks() {
    const st = G.state;
    // Story quests unlocked by friendship hearts
    for (const [vid, firstQ] of Object.entries(STORY_START)) {
      const hearts = G.villagers?.hearts(vid) || 0;
      let cur = firstQ;
      while (cur && QUESTS[cur]) {
        const q = QUESTS[cur];
        const done = st.quests.done.some(d => d.id === cur);
        if (!done && !st.quests.active[cur]) {
          if (hearts >= (q.hearts || 0)) this.activate(cur);
          break;
        }
        cur = done ? q.next?.[0] : null;
      }
    }
    // Check `have` quests
    for (const [qid, prog] of Object.entries(st.quests.active)) {
      const q = QUESTS[qid];
      if (!q || q.obj.type !== 'have') continue;
      const haveN = q.obj.key === 'ducks'
        ? (st.ducks?.length || 0)
        : q.obj.key === 'poultry'
          ? ((st.ducks?.length || 0) + (st.chickens?.length || 0))
          : count(q.obj.item);
      prog.prog = haveN;
      if ((q.obj.key === 'ducks' || q.obj.key === 'poultry') && haveN >= q.obj.n) {
        this.complete(qid);
      }
    }
    // Check `glimmershard` auto count
    st.shards = count('glimmershard') + (st.shardsPlaced || 0);
  },

  event(name, val = 1) {
    const st = G.state.quests;
    for (const qid of Object.keys(st.active)) {
      const q = QUESTS[qid];
      const prog = st.active[qid];
      if (!q || !prog) continue;
      if (q.obj.type === 'event' && q.obj.name === name) {
        prog.prog = (prog.prog || 0) + val;
        if (prog.prog >= q.obj.n) this.complete(qid);
      } else if (q.obj.type === 'eventor' && q.obj.names[name]) {
        prog.alt[name] = (prog.alt[name] || 0) + val;
        if (prog.alt[name] >= q.obj.names[name]) this.complete(qid);
      }
    }
  },

  talk(vid) {
    G.villagers?.onTalk(vid);
    const st = G.state.quests;
    for (const qid of Object.keys(st.active)) {
      const q = QUESTS[qid];
      const prog = st.active[qid];
      if (!q || !prog) continue;
      if (q.obj.type === 'talk' && q.obj.v === vid) {
        this.complete(qid);
      } else if (q.obj.type === 'talkall' && q.obj.vs.includes(vid)) {
        prog.talked[vid] = true;
        prog.prog = Object.keys(prog.talked).length;
        if (q.obj.vs.every(v => prog.talked[v])) this.complete(qid);
      }
    }
  },

  canDeliver(qid, vid) {
    const q = QUESTS[qid];
    if (!q || !G.state.quests.active[qid]) return false;
    if (q.obj.type === 'deliver' && q.obj.v === vid) {
      if (q.obj.multi) return hasAll(q.obj.multi);
      return count(q.obj.item) >= q.obj.n;
    }
    return false;
  },

  deliver(qid, vid) {
    if (!this.canDeliver(qid, vid)) return false;
    const q = QUESTS[qid];
    if (q.obj.multi) takeAll(q.obj.multi);
    else takeAll({ [q.obj.item]: q.obj.n });
    this.complete(qid);
    return true;
  },

  complete(qid) {
    const q = QUESTS[qid];
    if (!q || !G.state.quests.active[qid]) return;
    delete G.state.quests.active[qid];

    const rewardSummary = [];
    if (q.reward?.glimmer) {
      addGlimmer(q.reward.glimmer);
      rewardSummary.push(`✨ ${q.reward.glimmer} Glimmer`);
    }
    if (q.reward?.items) {
      for (const [id, n] of Object.entries(q.reward.items)) {
        addItem(id, n);
        rewardSummary.push(`${n}x ${itemName(id)}`);
      }
    }
    if (q.reward?.recipes) {
      for (const r of q.reward.recipes) {
        const list = ITEMS[r]?.cat === 'dish' ? G.state.recipes.cook : G.state.recipes.craft;
        if (!list.includes(r)) list.push(r);
        rewardSummary.push(`Recipe: ${itemName(r)}`);
      }
    }

    G.state.quests.done.unshift({
      id: qid,
      title: q.title,
      giver: q.giver,
      desc: q.desc,
      rewards: rewardSummary,
      date: dayKey(),
    });

    if (q.giver) G.villagers?.addFriend(q.giver, 8);
    if (q.onComplete === 'restoreTree') {
      G.state.treeRestored = true;
      G.state.shardsPlaced = 4;
      updateTreeVisual();
      G.ducks?.syncFeatherwing();
      G.ui?.toast('🌳✨ The Glimmer Tree blooms! The mythical Featherwing has returned!');
    } else {
      G.ui?.toast(`🎉 Quest Complete: ${q.title}!`);
    }
    G.audio?.sfx('quest');

    if (qid === 'welcome') {
      for (const hq of ['homestead_poultry', 'wild_friend', 'bug_watcher', 'tailor_first']) this.activate(hq);
    }
    for (const nx of q.next || []) {
      const nq = QUESTS[nx];
      if (!nq) continue;
      if (!nq.hearts || (G.villagers?.hearts(nq.giver) || 0) >= nq.hearts) {
        this.activate(nx);
      }
    }
    this.checkUnlocks();
  },

  completeDailyRequest(reqId) {
    const req = (G.state.requests.list || []).find(r => r.id === reqId && !r.done);
    if (!req) return false;
    if (count(req.item) < req.n) return false;
    takeAll({ [req.item]: req.n });
    req.done = true;
    addGlimmer(req.reward);
    G.villagers?.addFriend(req.giver, 10);
    G.state.quests.done.unshift({
      id: req.id,
      title: req.title,
      giver: req.giver,
      desc: req.desc,
      rewards: [`✨ ${req.reward} Glimmer`, '❤️ Friendship'],
      date: dayKey(),
    });
    G.audio?.sfx('quest');
    G.ui?.toast(`🎉 Completed ${req.title}! +✨${req.reward}`);
    return true;
  },

  completeFestival(festId) {
    const f = FESTIVALS[festId];
    if (!f || G.state.festivalsDone[festId]) return false;
    if (!hasAll(f.want)) return false;
    takeAll(f.want);
    G.state.festivalsDone[festId] = true;
    const rewardSummary = [];
    for (const [id, n] of Object.entries(f.reward)) {
      addItem(id, n);
      rewardSummary.push(`${n}x ${itemName(id)}`);
    }
    addGlimmer(350);
    rewardSummary.push('✨ 350 Glimmer');
    G.state.quests.done.unshift({
      id: `fest_${festId}_${dayKey()}`,
      title: f.name,
      giver: f.host,
      desc: f.line,
      rewards: rewardSummary,
      date: dayKey(),
    });
    G.audio?.sfx('quest');
    G.ui?.toast(`🎊 Happy ${f.name}!`);
    return true;
  },

  pedestal() {
    const st = G.state;
    if (st.treeRestored) {
      G.ui?.toast('🌳✨ The Glimmer Tree hums softly with restored magic.');
      return;
    }
    const held = count('glimmershard');
    if (held > 0) {
      takeAll({ glimmershard: held });
      st.shardsPlaced = Math.min(4, (st.shardsPlaced || 0) + held);
      updateTreeVisual();
      G.audio?.sfx('quest');
      if (st.shardsPlaced >= 4) {
        if (st.quests.active.tree) this.complete('tree');
        else {
          st.treeRestored = true;
          updateTreeVisual();
          G.ducks?.syncFeatherwing();
          G.ui?.toast('🌳✨ All 4 Glimmer Shards placed! Featherwing returns!');
        }
      } else {
        G.ui?.toast(`🔮 Placed Glimmer Shard (${st.shardsPlaced}/4)!`);
      }
    } else {
      G.ui?.toast(`🌳 Glimmer Pedestal (${st.shardsPlaced || 0}/4 shards). Befriend islanders to find shards!`);
    }
  },

  // ---------- Day rollover & Shipping bin ----------
  checkDayRollover(initial = false) {
    if (!G.state) return;
    const dk = dayKey();
    if (!G.state.lastDay) {
      G.state.lastDay = dk;
      refreshDaily();
      G.villagers?.ensureDailyRequests(dk);
      refreshShopClothes(dk);
      return;
    }
    if (G.state.lastDay === dk && G.state.shopDay === dk) return;

    if (G.state.lastDay !== dk) {
      G.state.lastDay = dk;
      // Shipping bin payout (1.1x overnight bonus)
      const bin = G.state.ship.items || {};
      let payout = 0;
      for (const [id, qty] of Object.entries(bin)) {
        const base = ITEMS[id]?.price || 10;
        payout += Math.round(base * 1.1) * qty;
      }
      if (payout > 0) {
        addGlimmer(payout);
        G.state.ship.items = {};
        G.state.ship.value = 0;
        this.event('sellvalue', payout);
        if (!initial) G.audio?.sfx('coin');
        G.ui?.toast(`📦 Shipping bin paid out ✨ ${payout} Glimmer!`);
      }
      refreshDaily();
      G.ducks?.onNewDay(dk);
      G.wildlife?.onNewDay(dk);
      G.villagers?.ensureDailyRequests(dk);
      G.farm?.tick(true);
    }
    if (G.state.shopDay !== dk) refreshShopClothes(dk);
  },

  // ---------- Weekly Market Stall ----------
  simulateMarketWave(force = false) {
    const st = G.state;
    const d = gameNow();
    const h = hourF(d);
    if (!force && (!isMarketDay(d) || h < 8 || h >= 18)) return 0;
    const listings = st.market.listings.filter(l => l.count > 0);
    if (!listings.length) return 0;

    let soldCount = 0;
    for (const l of listings) {
      if (l.count <= 0) continue;
      const it = ITEMS[l.item];
      if (!it) continue;
      const base = Math.max(5, it.price);
      const markup = l.price / base;
      let demand = clamp(1.15 - (markup - 0.8) * 0.65, 0.15, 0.95);
      if (['furniture', 'dish', 'duck'].includes(it.cat) || it.glow) demand = Math.min(0.98, demand + 0.22);
      if (force || Math.random() < demand) {
        const qty = Math.min(l.count, 1 + (Math.random() < 0.35 ? 1 : 0));
        l.count -= qty;
        const earned = qty * l.price;
        st.market.cash = (st.market.cash || 0) + earned;
        st.market.log.unshift(`Sold ${qty}x ${it.name} for ✨${earned}`);
        if (st.market.log.length > 15) st.market.log.length = 15;
        soldCount += qty;
        this.event('market', qty);
        this.event('sellvalue', earned);
      }
    }
    st.market.listings = st.market.listings.filter(l => l.count > 0);
    if (soldCount > 0) {
      refreshStallGoods();
      G.audio?.sfx('coin');
      G.ui?.toast(`🎪 Market visitors bought ${soldCount} item${soldCount > 1 ? 's' : ''}!`);
    }
    return soldCount;
  },

  tick() {
    this.checkDayRollover(false);
    const now = Date.now();
    if (now - lastMarketTick > 25000) {
      lastMarketTick = now;
      this.simulateMarketWave(false);
    }
  },
};

G.quests = quests;
export { SHOP_SEEDS, weekKey };
