import * as THREE from 'three';
import { G, mat, mesh, sph, clamp, angleLerp, rng } from './util.js';
import { NODES, EDGES, VILLAGERS, FRIEND_THRESH, ITEMS, FESTIVALS } from './data.js';
import { buildVillager, animateCharacter } from './models.js';
import { LOC, resolve, addInteract } from './world.js';
import { removeItem, itemName, hourF, dayKey, festivalToday } from './state.js';

const V = {
  list: [],
  byId: {},
  graph: null,
};

function buildGraph() {
  const g = {};
  for (const k of Object.keys(NODES)) g[k] = [];
  for (const [a, b] of EDGES) {
    const d = Math.hypot(NODES[a][0] - NODES[b][0], NODES[a][1] - NODES[b][1]);
    g[a].push({ to: b, d });
    g[b].push({ to: a, d });
  }
  return g;
}

function nearestNode(x, z) {
  let best = 'TREE', bd = 1e9;
  for (const [k, p] of Object.entries(NODES)) {
    const d = Math.hypot(p[0] - x, p[1] - z);
    if (d < bd) { bd = d; best = k; }
  }
  return best;
}

function findPath(startNode, endNode) {
  if (startNode === endNode) return [];
  const dist = {}, prev = {}, pq = [startNode];
  for (const k of Object.keys(NODES)) dist[k] = 1e9;
  dist[startNode] = 0;
  while (pq.length) {
    pq.sort((a, b) => dist[a] - dist[b]);
    const u = pq.shift();
    if (u === endNode) break;
    for (const e of V.graph[u] || []) {
      const alt = dist[u] + e.d;
      if (alt < dist[e.to]) { dist[e.to] = alt; prev[e.to] = u; pq.push(e.to); }
    }
  }
  const path = [];
  let cur = endNode;
  while (cur && cur !== startNode) { path.unshift(cur); cur = prev[cur]; }
  return path;
}

function targetFor(vid, h, fest) {
  if (fest && h >= 9 && h < 21) {
    const offsets = { juniper: [-2.8, -1.5], pip: [2.8, -1.5], bramble: [-2.6, 2.5], sable: [2.8, 2.5] };
    const off = offsets[vid] || [0, 0];
    return { node: 'SQ', x: LOC.plaza[0] + off[0], z: LOC.plaza[1] + off[1], show: true };
  }
  const v = VILLAGERS[vid];
  for (const [a, b, node, off] of v.sched) {
    const inWin = a < b ? (h >= a && h < b) : (h >= a || h < b);
    if (inWin) {
      if (!node) return { show: false };
      const p = NODES[node];
      return { node, x: p[0] + (off?.[0] || 0), z: p[1] + (off?.[1] || 0), show: true };
    }
  }
  return { show: false };
}

export function initVillagers() {
  V.graph = buildGraph();
  V.list = [];
  V.byId = {};

  const h = hourF();
  const fest = festivalToday();

  for (const [vid, info] of Object.entries(VILLAGERS)) {
    const m = buildVillager(vid);
    const tgt = targetFor(vid, h, fest);
    const startP = tgt.show ? [tgt.x, tgt.z] : NODES[info.sched[0][2] || 'SQ'];
    m.position.set(startP[0], 0, startP[1]);
    m.visible = !!tgt.show;
    G.world.root.add(m);

    // indicator orb above head
    const badge = mesh(sph(0.14, 10, 8), mat('#ffd36b', { glow: '#ffd36b', gi: 0.9, gn: 1.8 }), 0, vid === 'bramble' ? 2.85 : 2.15, 0, { cast: false });
    badge.visible = false;
    m.add(badge);

    const ent = {
      id: vid,
      info,
      mesh: m,
      badge,
      x: startP[0],
      z: startP[1],
      rot: 0,
      goalNode: tgt.node || 'SQ',
      path: [],
      talkCool: 0,
      interact: null,
    };

    ent.interact = addInteract({
      x: ent.x,
      z: ent.z,
      range: 2.1,
      prio: 2,
      label: () => m.visible ? `Talk to ${info.name}` : null,
      act: () => {
        ent.talkCool = 3.0;
        const dx = G.state.pos.x - ent.x, dz = G.state.pos.z - ent.z;
        ent.rot = Math.atan2(dx, dz);
        G.quests?.talk(vid);
        G.ui?.openVillager(vid);
      },
    });

    V.list.push(ent);
    V.byId[vid] = ent;
  }

  villagers.ensureDailyRequests(dayKey());
}

export const villagers = {
  get(vid) { return V.byId[vid]; },

  friendObj(vid) {
    return (G.state.friends[vid] ||= { pts: 0, giftDay: '', talkDay: '', known: {} });
  },

  pts(vid) { return this.friendObj(vid).pts || 0; },

  hearts(vid) {
    const p = this.pts(vid);
    let h = 0;
    for (let i = 1; i < FRIEND_THRESH.length; i++) if (p >= FRIEND_THRESH[i]) h = i;
    return h;
  },

  addFriend(vid, delta) {
    const f = this.friendObj(vid);
    const prevH = this.hearts(vid);
    f.pts = clamp((f.pts || 0) + delta, 0, 100);
    const newH = this.hearts(vid);
    if (newH > prevH) {
      G.audio?.sfx('heart');
      G.ui?.toast(`💖 ${VILLAGERS[vid].name} reached ${newH} ❤️!`);
      G.quests?.checkUnlocks();
    }
    return f.pts;
  },

  onTalk(vid) {
    const f = this.friendObj(vid);
    const dk = dayKey();
    if (f.talkDay !== dk) {
      f.talkDay = dk;
      this.addFriend(vid, 2);
    }
  },

  dialogueLine(vid) {
    const h = this.hearts(vid);
    const tier = h >= 6 ? 2 : h >= 3 ? 1 : 0;
    const pool = VILLAGERS[vid].lines[tier] || VILLAGERS[vid].lines[0];
    return pool[Math.floor(Math.random() * pool.length)];
  },

  evalGift(vid, itemId) {
    const v = VILLAGERS[vid];
    const it = ITEMS[itemId];
    const cat = it?.cat;
    if (v.loves.includes(itemId) || (cat && v.loves.includes(cat))) return { tier: 'love', pts: 12, msg: 'Oh! I absolutely adore this! Thank you!!' };
    if (v.likes.includes(itemId) || (cat && v.likes.includes(cat))) return { tier: 'like', pts: 7, msg: 'How thoughtful! I really like this.' };
    if (v.dislikes.includes(itemId) || (cat && v.dislikes.includes(cat))) return { tier: 'dislike', pts: -3, msg: 'Oh... uh, thank you anyway...' };
    return { tier: 'neutral', pts: 4, msg: 'Thank you for the gift!' };
  },

  giveGift(vid, itemId) {
    const f = this.friendObj(vid);
    const dk = dayKey();
    if (f.giftDay === dk) return { ok: false, msg: `${VILLAGERS[vid].name} already received a gift today.` };
    const ev = this.evalGift(vid, itemId);
    removeItem(itemId, 1);
    f.giftDay = dk;
    f.known[itemId] = ev.tier;
    this.addFriend(vid, ev.pts);
    G.audio?.sfx(ev.pts > 0 ? 'heart' : 'click');
    return { ok: true, ...ev };
  },

  ensureDailyRequests(dk) {
    if (!G.state) return;
    if (G.state.requests.day === dk && G.state.requests.list.length) return;
    const r = rng('req' + dk);
    const vids = Object.keys(VILLAGERS);
    // shuffle
    for (let i = vids.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [vids[i], vids[j]] = [vids[j], vids[i]];
    }
    const list = [];
    for (let i = 0; i < 2; i++) {
      const giver = vids[i];
      const pool = VILLAGERS[giver].requestPool;
      const item = pool[Math.floor(r() * pool.length)];
      const baseP = item === 'anyflower' ? 24 : (ITEMS[item]?.price || 20);
      const n = baseP >= 60 ? 1 : baseP >= 25 ? 2 : 3;
      const reward = Math.max(80, Math.round(baseP * n * 2.1));
      list.push({ id: `req_${dk}_${i}`, giver, item, n, reward, done: false, title: `${VILLAGERS[giver].name}'s Request`, desc: `Bring ${n}x ${itemName(item)} to ${VILLAGERS[giver].name}.` });
    }
    G.state.requests = { day: dk, list };
  },

  badgeState(vid) {
    const quests = G.quests;
    if (!quests) return null;
    for (const qid of Object.keys(G.state.quests.active || {})) {
      if (quests.canDeliver(qid, vid)) return 'ready';
    }
    const req = (G.state.requests.list || []).find(r => r.giver === vid && !r.done);
    if (req) return 'req';
    const fest = festivalToday();
    if (fest && FESTIVALS[fest].host === vid && !G.state.festivalsDone[fest]) return 'fest';
    return null;
  },

  update(dt, t) {
    if (G.inside) return;
    const h = hourF();
    const fest = festivalToday();

    for (const ent of V.list) {
      const tgt = targetFor(ent.id, h, fest);
      ent.mesh.visible = !!tgt.show;
      if (!tgt.show) continue;

      if (ent.talkCool > 0) {
        ent.talkCool -= dt;
        ent.mesh.position.set(ent.x, ent.mesh.userData.float ? ent.mesh.userData.float + Math.sin(t * 3) * 0.08 : 0, ent.z);
        ent.mesh.rotation.y = ent.rot;
        animateCharacter(ent.mesh, dt, 0, { nod: true });
        continue;
      }

      if (tgt.node && tgt.node !== ent.goalNode) {
        ent.goalNode = tgt.node;
        const cur = nearestNode(ent.x, ent.z);
        ent.path = findPath(cur, tgt.node);
      }

      let gx = tgt.x, gz = tgt.z;
      if (ent.path.length > 0) {
        const np = NODES[ent.path[0]];
        gx = np[0]; gz = np[1];
        if (Math.hypot(gx - ent.x, gz - ent.z) < 0.7) ent.path.shift();
      }

      const dx = gx - ent.x, dz = gz - ent.z;
      const dist = Math.hypot(dx, dz);
      let speed = 0;
      if (dist > 0.25) {
        speed = ent.id === 'bramble' ? 1.5 : 2.1;
        const step = Math.min(dist, speed * dt);
        const nx = ent.x + (dx / dist) * step;
        const nz = ent.z + (dz / dist) * step;
        const [rx, rz] = resolve('island', nx, nz, 0.35);
        ent.x = rx; ent.z = rz;
        ent.rot = angleLerp(ent.rot, Math.atan2(dx, dz), clamp(dt * 8, 0, 1));
      }

      const yOff = ent.mesh.userData.float ? ent.mesh.userData.float + Math.sin(t * 3.2) * 0.08 : 0;
      ent.mesh.position.set(ent.x, yOff, ent.z);
      ent.mesh.rotation.y = ent.rot;
      ent.interact.x = ent.x;
      ent.interact.z = ent.z;
      animateCharacter(ent.mesh, dt, speed);

      const bs = this.badgeState(ent.id);
      ent.badge.visible = !!bs;
      if (bs) {
        const col = bs === 'ready' ? '#7ef0b0' : bs === 'fest' ? '#ffb3d1' : '#ffd36b';
        ent.badge.material = mat(col, { glow: col, gi: 0.9, gn: 1.8 });
        ent.badge.position.y = (ent.id === 'bramble' ? 2.85 : 2.15) + Math.sin(t * 4) * 0.08;
      }
    }
  },
};

G.villagers = villagers;
