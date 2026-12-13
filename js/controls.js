import * as THREE from 'three';
import { G, basic, mesh, tor, clamp, lerp, angleLerp, groundY } from './util.js';
import { buildCharacter, animateCharacter } from './models.js';
import { resolve } from './world.js';

const C = {
  cam: { yaw: 0, pitch: 0.62, dist: 10.5 },
  focus: new THREE.Vector3(),
  keys: {},
  joy: { active: false, id: null, dx: 0, dy: 0, cx: 0, cy: 0 },
  tapTarget: null,
  tapAct: null,
  tapRing: null,
  targetRing: null,
  stepTimer: 0,
  pointers: new Map(),
  pinchDist: 0,
  raycaster: new THREE.Raycaster(),
  groundPlane: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
};

export function rebuildPlayer() {
  const pos = G.state.pos;
  if (G.playerMesh) G.scene.remove(G.playerMesh);
  G.playerMesh = buildCharacter(G.state.player);
  G.playerMesh.position.set(pos.x, G.inside ? 0 : groundY(pos.x, pos.z), pos.z);
  G.playerMesh.rotation.y = pos.rot || 0;
  G.scene.add(G.playerMesh);
}

function getGroundHit(clientX, clientY) {
  const rect = G.renderer.domElement.getBoundingClientRect();
  const ndc = new THREE.Vector2(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    -((clientY - rect.top) / rect.height) * 2 + 1
  );
  C.raycaster.setFromCamera(ndc, G.camera);
  const hit = new THREE.Vector3();
  if (C.raycaster.ray.intersectPlane(C.groundPlane, hit)) return hit;
  return null;
}

function bestInteract() {
  if (!G.state || G.decor?.active) return null;
  const zone = G.inside ? 'house' : 'island';
  const px = G.state.pos.x, pz = G.state.pos.z;
  let best = null, bestScore = -1e9;

  for (const it of G.world.interacts) {
    if ((it.zone || 'island') !== zone) continue;
    const lbl = typeof it.label === 'function' ? it.label() : it.label;
    if (!lbl) continue;
    const d = Math.hypot(it.x - px, it.z - pz);
    if (d <= (it.range || 1.8)) {
      const score = (it.prio || 0) * 10 - d;
      if (score > bestScore) { bestScore = score; best = { kind: 'interact', item: it, label: lbl, x: it.x, z: it.z }; }
    }
  }
  if (best) return best;

  if (!G.inside && G.farm) {
    const fp = G.farm.promptForPlayer();
    if (fp) return { kind: 'farm', label: fp.label, x: fp.tile.cx, z: fp.tile.cz, tile: fp.tile };
  }
  return null;
}

export const controls = {
  cam: C.cam,

  rotateCam(dyaw = 0, dpitch = 0, ddist = 0) {
    C.cam.yaw += dyaw;
    C.cam.pitch = clamp(C.cam.pitch + dpitch, 0.28, 1.24);
    C.cam.dist = clamp(C.cam.dist + ddist, 4.5, 19);
  },

  triggerAction() {
    G.audio?.unlock();
    if (G.decor?.active) {
      G.decor.placeAt();
      return;
    }
    const b = bestInteract();
    if (!b) return;
    if (b.kind === 'interact') b.item.act();
    else if (b.kind === 'farm') G.farm.actOnTile(b.tile.gx, b.tile.gz);
  },

  currentPrompt() {
    return bestInteract();
  },

  init(canvas) {
    rebuildPlayer();
    const p = G.state.pos;
    C.focus.set(p.x, 1.0, p.z);

    C.tapRing = mesh(tor(0.35, 0.04, 6, 20), basic('#bff7ff', { opacity: 0.75 }), 0, 0.04, 0, { r: [Math.PI / 2, 0, 0], cast: false });
    C.tapRing.visible = false;
    G.scene.add(C.tapRing);

    C.targetRing = mesh(tor(0.42, 0.04, 6, 22), basic('#fff2a8', { opacity: 0.7 }), 0, 0.04, 0, { r: [Math.PI / 2, 0, 0], cast: false });
    C.targetRing.visible = false;
    G.scene.add(C.targetRing);

    // Keyboard
    window.addEventListener('keydown', e => {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      C.keys[k] = true;
      if (k === ' ' || k === 'e' || k === 'f' || k === 'enter') {
        if (!G.ui?.modalOpen() && G.state?.started) {
          e.preventDefault();
          this.triggerAction();
        }
      }
      if (k === 'r' && G.decor?.active) G.decor.rotate();
      if (k === 'escape' && G.decor?.active) G.decor.stop();
    });
    window.addEventListener('keyup', e => { C.keys[e.key.toLowerCase()] = false; });

    // Virtual joystick binding
    const joyEl = document.getElementById('joystick');
    const knobEl = document.getElementById('joy-knob');
    const setKnob = (dx, dy) => {
      if (knobEl) knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    if (joyEl) {
      joyEl.addEventListener('pointerdown', e => {
        e.preventDefault();
        e.stopPropagation();
        G.audio?.unlock();
        joyEl.setPointerCapture(e.pointerId);
        const r = joyEl.getBoundingClientRect();
        C.joy.active = true;
        C.joy.id = e.pointerId;
        C.joy.cx = r.left + r.width / 2;
        C.joy.cy = r.top + r.height / 2;
        updateJoy(e.clientX, e.clientY);
      });
      const updateJoy = (cx, cy) => {
        const maxR = 42;
        let dx = cx - C.joy.cx, dy = cy - C.joy.cy;
        const d = Math.hypot(dx, dy);
        if (d > maxR) { dx = dx / d * maxR; dy = dy / d * maxR; }
        C.joy.dx = dx / maxR;
        C.joy.dy = dy / maxR;
        setKnob(dx, dy);
      };
      joyEl.addEventListener('pointermove', e => {
        if (C.joy.active && e.pointerId === C.joy.id) updateJoy(e.clientX, e.clientY);
      });
      const endJoy = e => {
        if (e.pointerId !== C.joy.id) return;
        C.joy.active = false; C.joy.id = null; C.joy.dx = 0; C.joy.dy = 0;
        setKnob(0, 0);
      };
      joyEl.addEventListener('pointerup', endJoy);
      joyEl.addEventListener('pointercancel', endJoy);
    }

    // Canvas pointer controls (orbit, pinch zoom, tap-to-move, decor aim)
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('pointerdown', e => {
      G.audio?.unlock();
      if (!G.state?.started) return;
      canvas.setPointerCapture(e.pointerId);
      C.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, button: e.button });
      if (C.pointers.size === 2) {
        const [a, b] = [...C.pointers.values()];
        C.pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      }
    });

    canvas.addEventListener('pointermove', e => {
      const p0 = C.pointers.get(e.pointerId);
      if (!p0) return;
      const dx = e.clientX - p0.x, dy = e.clientY - p0.y;
      p0.x = e.clientX; p0.y = e.clientY;
      if (Math.hypot(e.clientX - p0.sx, e.clientY - p0.sy) > 8) p0.moved = true;

      const sens = (G.state.settings.camSens || 1) * 0.0065;
      if (C.pointers.size === 2) {
        const [a, b] = [...C.pointers.values()];
        const nd = Math.hypot(a.x - b.x, a.y - b.y);
        if (C.pinchDist > 0) C.cam.dist = clamp(C.cam.dist - (nd - C.pinchDist) * 0.04, 4.5, 19);
        C.pinchDist = nd;
        C.cam.yaw -= dx * sens * 0.8;
        C.cam.pitch = clamp(C.cam.pitch + dy * sens * 0.8, 0.28, 1.24);
      } else if (C.pointers.size === 1) {
        const mode = G.state.settings.controls || 'joystick';
        const allowDragOrbit = p0.moved && (G.creatorOpen || mode === 'joystick' || p0.button !== 0 || e.pointerType === 'mouse');
        if (allowDragOrbit) {
          C.cam.yaw -= dx * sens;
          C.cam.pitch = clamp(C.cam.pitch + dy * sens, 0.28, 1.24);
        }
      }
    });

    const endPtr = e => {
      const p0 = C.pointers.get(e.pointerId);
      C.pointers.delete(e.pointerId);
      if (C.pointers.size < 2) C.pinchDist = 0;
      if (!p0 || p0.moved || p0.button !== 0 || G.creatorOpen || G.ui?.modalOpen()) return;

      const hit = getGroundHit(e.clientX, e.clientY);
      if (!hit) return;

      if (G.decor?.active) {
        G.decor.setAim(hit.x, hit.z);
        return;
      }

      const mode = G.state.settings.controls || 'joystick';
      if (mode === 'tap') {
        C.tapTarget = { x: hit.x, z: hit.z };
        C.tapAct = null;
        // check if tapped near an interactable or farm tile
        const zone = G.inside ? 'house' : 'island';
        for (const it of G.world.interacts) {
          if ((it.zone || 'island') !== zone) continue;
          const lbl = typeof it.label === 'function' ? it.label() : it.label;
          if (!lbl) continue;
          if (Math.hypot(it.x - hit.x, it.z - hit.z) < 1.55) {
            C.tapTarget = { x: it.x, z: it.z };
            C.tapAct = { kind: 'interact', it, range: Math.max(1.2, (it.range || 1.8) * 0.85) };
            break;
          }
        }
        if (!C.tapAct && !G.inside && G.farm) {
          const ft = G.farm.tileAt(hit.x, hit.z);
          if (ft) {
            C.tapTarget = { x: ft.cx, z: ft.cz };
            C.tapAct = { kind: 'farm', tile: ft, range: 1.15 };
          }
        }
      } else if (!G.inside && G.farm) {
        // In joystick mode, tapping directly on a close farm tile also acts on it!
        const ft = G.farm.tileAt(hit.x, hit.z);
        if (ft && Math.hypot(ft.cx - G.state.pos.x, ft.cz - G.state.pos.z) < 2.4) {
          G.farm.actOnTile(ft.gx, ft.gz);
        }
      }
    };
    canvas.addEventListener('pointerup', endPtr);
    canvas.addEventListener('pointercancel', endPtr);

    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      C.cam.dist = clamp(C.cam.dist + e.deltaY * 0.008, 4.5, 19);
    }, { passive: false });
  },

  update(dt, t) {
    if (!G.state || !G.playerMesh) return;
    const pos = G.state.pos;
    const zone = G.inside ? 'house' : 'island';

    if (G.creatorOpen) {
      C.focus.lerp(new THREE.Vector3(pos.x, (G.inside ? 0 : groundY(pos.x, pos.z)) + 0.95, pos.z), clamp(dt * 8, 0, 1));
      const d = 3.2;
      const py = 0.25;
      G.camera.position.set(
        C.focus.x + Math.sin(C.cam.yaw) * Math.cos(py) * d,
        C.focus.y + Math.sin(py) * d,
        C.focus.z + Math.cos(C.cam.yaw) * Math.cos(py) * d
      );
      G.camera.lookAt(C.focus);
      animateCharacter(G.playerMesh, dt, 0, { wave: true });
      return;
    }

    if (C.keys['q'] || C.keys['[']) C.cam.yaw += dt * 1.9;
    if (C.keys['e'] || C.keys[']']) C.cam.yaw -= dt * 1.9;

    // Movement input
    let mx = 0, mz = 0;
    if (!G.ui?.modalOpen() && G.state.started) {
      if (C.keys['w'] || C.keys['arrowup']) mz -= 1;
      if (C.keys['s'] || C.keys['arrowdown']) mz += 1;
      if (C.keys['a'] || C.keys['arrowleft']) mx -= 1;
      if (C.keys['d'] || C.keys['arrowright']) mx += 1;
      if (C.joy.active) { mx += C.joy.dx; mz += C.joy.dy; }
    }

    let vx = 0, vz = 0;
    const speed = 5.4;
    if (Math.hypot(mx, mz) > 0.08) {
      C.tapTarget = null;
      C.tapAct = null;
      const len = Math.min(1, Math.hypot(mx, mz));
      const ang = Math.atan2(mx, mz);
      const sy = Math.sin(C.cam.yaw), cy = Math.cos(C.cam.yaw);
      const nx = mx / Math.hypot(mx, mz);
      const nz = mz / Math.hypot(mx, mz);
      vx = (nx * cy + nz * sy) * speed * len;
      vz = (-nx * sy + nz * cy) * speed * len;
      void ang;
    } else if (C.tapTarget && !G.ui?.modalOpen()) {
      const dx = C.tapTarget.x - pos.x;
      const dz = C.tapTarget.z - pos.z;
      const d = Math.hypot(dx, dz);
      const stopR = C.tapAct ? C.tapAct.range : 0.25;
      if (d <= stopR) {
        const act = C.tapAct;
        C.tapTarget = null;
        C.tapAct = null;
        if (act?.kind === 'interact') act.it.act();
        else if (act?.kind === 'farm') G.farm.actOnTile(act.tile.gx, act.tile.gz);
      } else {
        vx = (dx / d) * speed;
        vz = (dz / d) * speed;
      }
    }

    const moveSp = Math.hypot(vx, vz);
    if (moveSp > 0.05) {
      const [rx, rz] = resolve(zone, pos.x + vx * dt, pos.z + vz * dt, 0.35);
      pos.x = rx; pos.z = rz;
      pos.rot = angleLerp(pos.rot || 0, Math.atan2(vx, vz), clamp(dt * 12, 0, 1));
      C.stepTimer -= dt;
      if (C.stepTimer <= 0) {
        C.stepTimer = 0.34;
        G.audio?.sfx('step');
      }
    }

    const py = G.inside ? 0 : groundY(pos.x, pos.z);
    G.playerMesh.position.set(pos.x, py, pos.z);
    G.playerMesh.rotation.y = pos.rot || 0;
    animateCharacter(G.playerMesh, dt, moveSp);

    // Camera follow
    const minD = G.inside ? 5.5 : 4.5;
    const maxD = G.inside ? 10.5 : 19;
    const minP = G.inside ? 0.52 : 0.28;
    const maxP = G.inside ? 1.15 : 1.24;
    const dist = clamp(C.cam.dist, minD, maxD);
    const pitch = clamp(C.cam.pitch, minP, maxP);
    C.focus.lerp(new THREE.Vector3(pos.x, py + 0.9, pos.z), clamp(dt * 10, 0, 1));
    G.camera.position.set(
      C.focus.x + Math.sin(C.cam.yaw) * Math.cos(pitch) * dist,
      C.focus.y + Math.sin(pitch) * dist,
      C.focus.z + Math.cos(C.cam.yaw) * Math.cos(pitch) * dist
    );
    G.camera.lookAt(C.focus);

    // Rings
    if (C.tapRing) {
      C.tapRing.visible = !!C.tapTarget && !G.inside;
      if (C.tapTarget) {
        C.tapRing.position.set(C.tapTarget.x, groundY(C.tapTarget.x, C.tapTarget.z) + 0.04, C.tapTarget.z);
        C.tapRing.scale.setScalar(0.9 + Math.sin(t * 6) * 0.12);
      }
    }
    const pr = bestInteract();
    if (C.targetRing) {
      C.targetRing.visible = !!pr && !G.decor?.active;
      if (pr) {
        C.targetRing.position.set(pr.x, (G.inside ? 0 : groundY(pr.x, pr.z)) + 0.04, pr.z);
        C.targetRing.scale.setScalar(0.92 + Math.sin(t * 4.5) * 0.08);
      }
    }
  },
};

G.controls = controls;
