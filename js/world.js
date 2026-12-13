import * as THREE from 'three';
import { G, mat, basic, mesh, box, sph, cyl, rng, noise2, islandR, shoreDist, groundY, WATER_Y, lerp, clamp, smooth, glowMats, patternTex, geo, shadowAll, gradient } from './util.js';
import { NODES, EDGES, FESTIVALS } from './data.js';
import * as M from './models.js';
import { seasonOf, hourF, weatherOf, dayKey, festivalToday, isMarketDay, gameNow } from './state.js';

export const LOC = {
  house: [-18, 10], door: [-18, 13.6], bin: [-14, 14.2],
  field: { x0: -38, z0: 6, w: 10, h: 8 },
  coop: [-7.5, 9], pond: [-3.5, 16], yard: { x0: -11.5, x1: 0.5, z0: 5.5, z1: 20.5 },
  plaza: [16, 13], shop: [16, 3], stall: [23.2, 14],
  pip: [-24, -21], bramble: [18, -22], bench: [21.5, -19.5], sable: [36, -4], cauldron: [31.8, -1.5],
  tree: [0, -2], pedestal: [0, 1.2],
};

const W = { colliders: { island: [], house: [] }, interacts: [] };
G.world = W;

export function addCollider(zone, c) { W.colliders[zone].push(c); return c; }
export function removeCollider(zone, c) { const a = W.colliders[zone]; const i = a.indexOf(c); if (i >= 0) a.splice(i, 1); }
export function addInteract(o) { o.zone ||= 'island'; o.range ||= 1.8; W.interacts.push(o); return o; }
export function removeInteract(o) { const i = W.interacts.indexOf(o); if (i >= 0) W.interacts.splice(i, 1); }

export function resolve(zone, x, z, rad = 0.35) {
  for (let it = 0; it < 2; it++) {
    for (const c of W.colliders[zone]) {
      if (c.off) continue;
      if (c.r !== undefined) {
        const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), m = c.r + rad;
        if (d < m && d > 1e-5) { x = c.x + dx / d * m; z = c.z + dz / d * m; }
      } else {
        const cx = clamp(x, c.x - c.hw, c.x + c.hw), cz = clamp(z, c.z - c.hd, c.z + c.hd);
        const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
        if (d < rad) {
          if (d > 1e-5) { x = cx + dx / d * rad; z = cz + dz / d * rad; }
          else { // inside: push out along smallest axis
            const px = c.hw - Math.abs(x - c.x), pz = c.hd - Math.abs(z - c.z);
            if (px < pz) x = c.x + Math.sign(x - c.x || 1) * (c.hw + rad); else z = c.z + Math.sign(z - c.z || 1) * (c.hd + rad);
          }
        }
      }
    }
  }
  if (zone === 'island') {
    const d = shoreDist(x, z);
    if (d > -0.9) { const a = Math.atan2(z, x), R = islandR(a) - 0.9; x = Math.cos(a) * R; z = Math.sin(a) * R; }
  } else if (zone === 'house') {
    const I = G.interior; if (I) { x = clamp(x, I.x0 + rad, I.x1 - rad); z = clamp(z, I.z0 + rad, I.z1 - rad); }
  }
  return [x, z];
}
export function blocked(zone, x, z, rad) {
  for (const c of W.colliders[zone]) {
    if (c.off) continue;
    if (c.r !== undefined) { if (Math.hypot(x - c.x, z - c.z) < c.r + rad) return true; }
    else if (Math.abs(x - c.x) < c.hw + rad && Math.abs(z - c.z) < c.hd + rad) return true;
  }
  return false;
}

// ---------- path geometry ----------
function segDist(px, pz, ax, az, bx, bz) { const vx = bx - ax, vz = bz - az; const t = clamp(((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz), 0, 1); return Math.hypot(px - ax - vx * t, pz - az - vz * t); }
export function pathDist(x, z) { let m = 1e9; for (const [a, b] of EDGES) { const A = NODES[a], B = NODES[b]; m = Math.min(m, segDist(x, z, A[0], A[1], B[0], B[1])); } return m; }

// exclusion test for scatter
function excluded(x, z, pad = 0) {
  const d = shoreDist(x, z);
  if (d > -7) return true;
  if (pathDist(x, z) < 2.4 + pad) return true;
  const F = LOC.field; if (x > F.x0 - 2 && x < F.x0 + F.w + 2 && z > F.z0 - 2 && z < F.z0 + F.h + 2) return true;
  const Y = LOC.yard; if (x > Y.x0 - 1.5 && x < Y.x1 + 1.5 && z > Y.z0 - 1.5 && z < Y.z1 + 1.5) return true;
  const circles = [[LOC.house, 7], [LOC.plaza, 10], [LOC.shop, 6.5], [LOC.pip, 6], [LOC.bramble, 7.5], [LOC.sable, 8], [LOC.tree, 8.5], [LOC.bin, 2]];
  for (const [p, r] of circles) if (Math.hypot(x - p[0], z - p[1]) < r + pad) return true;
  return false;
}

// ---------- shaders ----------
const waterMat = new THREE.ShaderMaterial({
  transparent: true,
  uniforms: { uTime: { value: 0 }, uDeep: { value: new THREE.Color('#3f8fc4') }, uShallow: { value: new THREE.Color('#7fe0d8') }, uFoam: { value: new THREE.Color('#ffffff') }, uNight: { value: 0 }, uFogColor: { value: new THREE.Color() }, uFogNear: { value: 60 }, uFogFar: { value: 220 }, uSun: { value: new THREE.Color('#fff') } },
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `
    uniform float uTime, uNight, uFogNear, uFogFar; uniform vec3 uDeep, uShallow, uFoam, uFogColor, uSun; varying vec3 vW;
    float R(float t){ return 52.+4.*sin(3.*t+1.)+2.5*sin(5.*t+2.)+1.5*sin(7.*t+.5)+sin(11.*t); }
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    void main(){
      float a = atan(vW.z, vW.x);
      float d = length(vW.xz) - R(a);
      float sh = smoothstep(16., 0., d);
      vec3 col = mix(uDeep, uShallow, sh);
      float w = sin(vW.x*.35+uTime*.8)*sin(vW.z*.3+uTime*.6) + .35*sin((vW.x+vW.z)*.9+uTime*1.7);
      col += w*.035;
      float fb = d - .4 - .5*sin(uTime*1.1 + a*9.);
      float foam = smoothstep(1.3, .1, abs(fb)) * smoothstep(-1., .5, d);
      col = mix(col, uFoam, foam*.75);
      vec2 cell = floor(vW.xz*1.5); float g = h21(cell + floor(uTime*1.3));
      col += step(.985, g) * .35 * (1.-uNight*.5) * uSun;
      col *= mix(1., .45, uNight);
      col += uNight * vec3(.05,.08,.2);
      float dist = length(cameraPosition - vW);
      float f = smoothstep(uFogNear, uFogFar, dist);
      col = mix(col, uFogColor, f);
      gl_FragColor = vec4(col, mix(.93, .72, sh) );
      #include <colorspace_fragment>
    }`,
});
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uNight: { value: 0 }, uTime: { value: 0 }, uCloud: { value: 0 } },
  vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = p.xyww; }`,
  fragmentShader: `
    uniform vec3 uTop, uHor, uSunDir, uSunCol; uniform float uNight, uTime, uCloud; varying vec3 vDir;
    float h31(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
    float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); float a=h31(vec3(i,1.)), b=h31(vec3(i+vec2(1,0),1.)), c=h31(vec3(i+vec2(0,1),1.)), d=h31(vec3(i+vec2(1,1),1.)); return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
    void main(){
      vec3 d = normalize(vDir); float h = d.y;
      vec3 col = mix(uHor, uTop, smoothstep(-.02, .55, h));
      if (h < 0.) col = mix(uHor, uHor*.8, smoothstep(0., -.3, h));
      float s = max(dot(d, uSunDir), 0.);
      col += uSunCol * (pow(s, 300.)*1.5 + pow(s, 12.)*.25) * (1.-uNight);
      float m = max(dot(d, -uSunDir), 0.);
      col += vec3(.95,.95,1.) * smoothstep(.9985, .9992, m) * uNight;
      col += vec3(.4,.45,.8) * pow(m, 30.) * .25 * uNight;
      vec3 p = floor(d*220.); float st = step(.9978, h31(p)); float tw = .6+.4*sin(uTime*2.+h31(p+1.)*30.);
      col += st*tw*uNight*smoothstep(.02,.3,h)*(1.-uCloud);
      vec2 cp = d.xz/(h+.25)*2. + vec2(uTime*.01, 0.);
      float cl = smoothstep(.45, .85, n2(cp)*.6 + n2(cp*2.3)*.4);
      col = mix(col, mix(vec3(1.,.98,.97), uHor*.9+.1, .4) * mix(1., .35, uNight), cl*smoothstep(.0,.25,h)*(.45+uCloud*.5));
      gl_FragColor = vec4(col, 1.);
      #include <colorspace_fragment>
    }`,
});
function particleMat(mode, color, size) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: mode === 1 ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uSize: { value: size }, uColor: { value: new THREE.Color(color) }, uAlpha: { value: 1 }, uPR: { value: 1 } },
    vertexShader: `
      uniform float uTime, uSize, uPR; uniform vec3 uCenter; attribute float aSeed; varying float vA;
      void main(){
        vec3 p = position; float M = ${mode}.0;
        if (M < .5) { p += vec3(sin(uTime*.3+aSeed*6.)*1.5, sin(uTime*.7+aSeed*10.)*.5, cos(uTime*.25+aSeed*4.)*1.5); }
        else { float sp = M < 1.5 ? 22. : 1.8; p.y = mod(position.y - uTime*sp*(.8+aSeed*.4), 22.) - 4.; if (M > 1.5) { p.x += sin(uTime*.8+aSeed*20.)*.7; p.z += cos(uTime*.6+aSeed*13.)*.7; } }
        vec3 w = p; w.xz = mod(p.xz - uCenter.xz + 25., 50.) - 25. + uCenter.xz; w.y += uCenter.y;
        vec4 mv = viewMatrix * vec4(w, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * uPR * (60. / -mv.z);
        vA = M < .5 ? (.5+.5*sin(uTime*2.+aSeed*40.)) : 1.;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uAlpha; varying float vA;
      void main(){ vec2 c = gl_PointCoord - .5; float M = ${mode}.0;
        float a = M > .5 && M < 1.5 ? smoothstep(.08, .0, abs(c.x)) * smoothstep(.5, .1, abs(c.y)) : smoothstep(.5, .0, length(c));
        gl_FragColor = vec4(uColor, a*uAlpha*vA); }`,
  });
}
function makePoints(n, mode, color, size, h = 10) {
  const g = new THREE.BufferGeometry(); const pos = new Float32Array(n * 3), seed = new Float32Array(n); const r = rng(mode * 99 + 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = r() * 50 - 25; pos[i * 3 + 1] = mode ? r() * 22 : 0.4 + r() * h; pos[i * 3 + 2] = r() * 50 - 25; seed[i] = r(); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const p = new THREE.Points(g, particleMat(mode, color, size)); p.frustumCulled = false; return p;
}

// ---------- palettes ----------
const SKY_KEYS = [
  { h: 0, top: '#0b1033', hor: '#2a2c63', sun: '#8fa8ff', si: 0.35, hemi: '#5a5fb0', hg: '#1d1d3a', hi: 0.55, night: 1 },
  { h: 4.8, top: '#1c2058', hor: '#5a4a8a', sun: '#8fa8ff', si: 0.35, hemi: '#5a5fb0', hg: '#2a2440', hi: 0.6, night: 0.9 },
  { h: 6.2, top: '#7f9ee0', hor: '#ffc0a8', sun: '#ffc89a', si: 1.4, hemi: '#c9b8f0', hg: '#7a6a8a', hi: 0.9, night: 0.25 },
  { h: 8.5, top: '#6db6f0', hor: '#cfeaff', sun: '#fff2dc', si: 2.6, hemi: '#cfe6ff', hg: '#8fae7a', hi: 1.15, night: 0 },
  { h: 15.5, top: '#6db6f0', hor: '#d8ecff', sun: '#fff0d4', si: 2.5, hemi: '#cfe6ff', hg: '#8fae7a', hi: 1.1, night: 0 },
  { h: 18.0, top: '#8a96e0', hor: '#ffb98a', sun: '#ffb06b', si: 1.9, hemi: '#e8c8e0', hg: '#9a7a6a', hi: 1.0, night: 0.05 },
  { h: 19.3, top: '#3e3f8c', hor: '#f08fae', sun: '#ff8f8f', si: 0.7, hemi: '#a08ac8', hg: '#4a3a5a', hi: 0.75, night: 0.55 },
  { h: 20.8, top: '#121640', hor: '#3a3478', sun: '#8fa8ff', si: 0.35, hemi: '#5a5fb0', hg: '#1d1d3a', hi: 0.55, night: 1 },
  { h: 24, top: '#0b1033', hor: '#2a2c63', sun: '#8fa8ff', si: 0.35, hemi: '#5a5fb0', hg: '#1d1d3a', hi: 0.55, night: 1 },
];
const _c1 = new THREE.Color(), _c2 = new THREE.Color();
function lerpCol(a, b, t, out) { _c1.set(a); _c2.set(b); return out.copy(_c1).lerp(_c2, t); }
const GRASS = { spring: ['#a2d97e', '#8ccd6e'], summer: ['#7fcc60', '#68bc56'], autumn: ['#cdbf6a', '#d8a65a'], winter: ['#e8f0f2', '#d4e3e6'] };

// =============================================================
export function initWorld(scene) {
  W.scene = scene;
  W.root = new THREE.Group(); scene.add(W.root);
  const season = seasonOf(); W.season = season;

  // sky
  W.sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), skyMat); W.sky.frustumCulled = false; W.sky.renderOrder = -10; scene.add(W.sky);
  // lights
  W.hemi = new THREE.HemisphereLight('#cfe6ff', '#8fae7a', 1.1); scene.add(W.hemi);
  W.sun = new THREE.DirectionalLight('#fff2dc', 2.5); W.sun.castShadow = true;
  const sc = W.sun.shadow.camera; sc.left = -28; sc.right = 28; sc.top = 28; sc.bottom = -28; sc.near = 1; sc.far = 140;
  W.sun.shadow.bias = -0.0006; W.sun.shadow.normalBias = 0.04;
  scene.add(W.sun); scene.add(W.sun.target);
  scene.fog = new THREE.Fog('#cfeaff', 70, 230);

  // ground
  const gg = new THREE.PlaneGeometry(150, 150, 150, 150); gg.rotateX(-Math.PI / 2);
  const pos = gg.attributes.position; const n = pos.count;
  W.gInfo = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, groundY(x, z));
    W.gInfo[i * 3] = shoreDist(x, z); W.gInfo[i * 3 + 1] = pathDist(x, z); W.gInfo[i * 3 + 2] = noise2(x * 0.12, z * 0.12);
  }
  gg.computeVertexNormals();
  gg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  W.ground = new THREE.Mesh(gg, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradient() }));
  W.ground.receiveShadow = true; W.root.add(W.ground);
  // water
  W.water = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000, 1, 1).rotateX(-Math.PI / 2), waterMat); W.water.position.y = WATER_Y; W.water.renderOrder = 1; W.root.add(W.water);

  // plaza
  const plaza = mesh(cyl(7.5, 7.5, 0.08, 40), new THREE.MeshToonMaterial({ color: '#e9e2f2', map: patternTex('#efe9f5', '#cfc6de', 'stone', 4) }), LOC.plaza[0], 0.03, LOC.plaza[1], { cast: false, recv: true }); W.root.add(plaza);
  const fount = new THREE.Group(); fount.position.set(LOC.plaza[0], 0, LOC.plaza[1]); W.root.add(fount);
  fount.add(mesh(cyl(1.6, 1.8, 0.6, 20), mat('#d3cfe0'), 0, 0.3, 0)); fount.add(mesh(cyl(1.4, 1.4, 0.05, 20), mat('#8fdcf0', { opacity: 0.85 }), 0, 0.58, 0));
  fount.add(mesh(cyl(0.2, 0.3, 1.4, 10), mat('#d3cfe0'), 0, 1, 0));
  { const d = M.buildDuck('white', 'none', 0.9); d.position.y = 1.7; d.traverse(o => { if (o.isMesh) o.material = mat('#e9e4f5'); }); fount.add(d); }
  addCollider('island', { x: LOC.plaza[0], z: LOC.plaza[1], r: 1.9 });

  // buildings
  const place = (obj, p, ry = 0) => { obj.position.set(p[0], 0, p[1]); obj.rotation.y = ry; W.root.add(obj); return obj; };
  W.houseObj = place(M.buildHouse(), LOC.house); addCollider('island', { x: LOC.house[0], z: LOC.house[1], hw: 3.5, hd: 3.0 });
  place(M.buildShop(), LOC.shop); addCollider('island', { x: LOC.shop[0], z: LOC.shop[1], hw: 3.5, hd: 3.0 }); addCollider('island', { x: LOC.shop[0] - 1.7, z: LOC.shop[1] + 3.6, hw: 1.2, hd: 0.35 });
  place(M.buildMushroomHouse(), LOC.pip); addCollider('island', { x: LOC.pip[0], z: LOC.pip[1], r: 2.1 });
  place(M.buildStumpHouse(), LOC.bramble); addCollider('island', { x: LOC.bramble[0], z: LOC.bramble[1], r: 3.1 }); addCollider('island', { x: LOC.bench[0], z: LOC.bench[1], hw: 0.95, hd: 0.45 }); addCollider('island', { x: LOC.bramble[0] - 3.5, z: LOC.bramble[1] + 2.1, hw: 0.8, hd: 0.5 });
  place(M.buildCottage(), LOC.sable); addCollider('island', { x: LOC.sable[0], z: LOC.sable[1], hw: 3.5, hd: 3.0 }); addCollider('island', { x: LOC.cauldron[0], z: LOC.cauldron[1], r: 0.75 });
  W.stall = place(M.buildStall(), LOC.stall, -Math.PI / 2); addCollider('island', { x: LOC.stall[0], z: LOC.stall[1], hw: 0.6, hd: 1.4 });
  W.bin = place(M.buildShipBin(), LOC.bin); addCollider('island', { x: LOC.bin[0], z: LOC.bin[1], hw: 0.7, hd: 0.5 });
  W.tree = place(M.buildGlimmerTree(), LOC.tree); addCollider('island', { x: LOC.tree[0], z: LOC.tree[1], r: 3.0 }); addCollider('island', { x: LOC.pedestal[0], z: LOC.pedestal[1], r: 0.8 });
  W.treeLight = new THREE.PointLight('#ffb8e8', 0, 30, 1.5); W.treeLight.position.set(0, 8, -2); W.root.add(W.treeLight);

  // duck yard fence (with gate gap at south)
  const Y = LOC.yard; W.yardFence = new THREE.Group(); W.root.add(W.yardFence);
  const fenceLine = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), nseg = Math.round(len);
    for (let i = 0; i < nseg; i++) { const t = (i + 0.5) / nseg; const f = M.buildFurniture('fence'); f.position.set(lerp(x0, x1, t), 0, lerp(z0, z1, t)); f.rotation.y = -Math.atan2(z1 - z0, x1 - x0); W.yardFence.add(f); }
    addCollider('island', { x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: Math.abs(x1 - x0) / 2 + 0.08, hd: Math.abs(z1 - z0) / 2 + 0.08 });
  };
  fenceLine(Y.x0, Y.z0, Y.x1, Y.z0); fenceLine(Y.x0, Y.z0, Y.x0, Y.z1); fenceLine(Y.x1, Y.z0, Y.x1, Y.z1);
  fenceLine(Y.x0, Y.z1, -7, Y.z1); fenceLine(-4, Y.z1, Y.x1, Y.z1);

  // farm field border + sign
  const F = LOC.field;
  const fb = mesh(box(F.w + 0.4, 0.06, F.h + 0.4), mat('#a8875f'), F.x0 + F.w / 2, 0.01, F.z0 + F.h / 2, { cast: false, recv: true }); W.root.add(fb);
  const fb2 = mesh(box(F.w, 0.07, F.h), mat('#b89a70'), F.x0 + F.w / 2, 0.015, F.z0 + F.h / 2, { cast: false, recv: true }); W.root.add(fb2);
  for (let i = 0; i <= F.w; i += 2) for (const z of [F.z0 - 0.4, F.z0 + F.h + 0.4]) { if (z > F.z0 && i > 3 && i < 7) continue; const f = M.buildFurniture('fence'); f.position.set(F.x0 + i, 0, z); f.scale.setScalar(0.8); W.root.add(f); }
  { const s = M.buildFurniture('scarecrow'); s.position.set(F.x0 - 1.2, 0, F.z0 + 1); W.root.add(s); addCollider('island', { x: F.x0 - 1.2, z: F.z0 + 1, r: 0.4 }); }

  // dock
  const dock = new THREE.Group(); dock.position.set(4, 0, 0); W.root.add(dock);
  { const a = Math.PI / 2 - 0.08, R = islandR(a); const sx = Math.cos(a) * (R - 3), sz = Math.sin(a) * (R - 3);
    for (let i = 0; i < 12; i++) { const p = mesh(box(2.2, 0.15, 0.7), mat(i % 2 ? '#c89a6a' : '#b5865a'), sx - 4, -0.05, sz + i * 0.75, { recv: true }); dock.add(p); }
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) dock.add(mesh(cyl(0.12, 0.12, 1.6, 6), mat('#8a6a4a'), sx - 4 + s * 1.1, -0.4, sz + 1 + i * 2.6));
  }

  // lamp posts along paths
  const lampSpots = [[-8, 14], [8, 11], [-10, -8], [10, -9], [26, 6], [1, 22], [-28, 0], [28, -12], [-16, -26], [16, 25]];
  for (const [x, z] of lampSpots) { if (excluded(x, z, -10) && pathDist(x, z) > 3) {} const l = M.buildFurniture('lamppost'); l.position.set(x + 1.6, 0, z); W.root.add(l); addCollider('island', { x: x + 1.6, z, r: 0.25 }); }

  buildScatter();
  buildFestival();
  buildMarketDecor();
  recolorGround(season);

  // particles
  W.motes = makePoints(220, 0, '#fff2a8', 5, 5); scene.add(W.motes);
  W.rain = makePoints(1800, 1, '#cfe6ff', 6); scene.add(W.rain);
  W.snow = makePoints(1400, 2, '#ffffff', 4); scene.add(W.snow);
  W.stars = makePoints(90, 0, '#bff7ff', 9, 8); scene.add(W.stars); // starfall/festival sparkle

  initStaticInteracts();
  return W;
}

function buildScatter() {
  if (W.scatter) { W.root.remove(W.scatter); W.scatter.traverse(o => { if (o.isMesh && o.geometry && !o.geometry.userData?.shared) {} }); }
  const season = W.season;
  const S = new THREE.Group(); W.scatter = S; W.root.add(S);
  const r = rng(1234);
  // remove old tree/rock colliders and interacts
  (W.scatterColliders || []).forEach(c => removeCollider('island', c));
  (W.scatterInteracts || []).forEach(o => removeInteract(o));
  W.scatterColliders = []; W.scatterInteracts = [];
  W.trees = []; W.rocks = []; W.bushes = [];
  let tries = 0;
  const pts = [];
  const far = (x, z, m) => pts.every(p => Math.hypot(p[0] - x, p[1] - z) > m);
  while (W.trees.length < 90 && tries++ < 4000) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 50, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (excluded(x, z) || !far(x, z, 3.2)) continue;
    pts.push([x, z]);
    const north = z < -10; const k = r();
    const kind = k < (north ? 0.24 : 0.1) ? 'glow' : k < 0.42 ? 'pine' : k < 0.62 ? 'apple' : k < 0.8 ? 'peach' : 'nut';
    const t = M.buildTree(kind, r, season); t.position.set(x, 0, z); t.rotation.y = r() * 6; const s = 0.85 + r() * 0.45; t.scale.setScalar(s); S.add(t);
    const id = 'tree' + W.trees.length; const tree = { id, x, z, kind, obj: t, shake: 0 };
    W.trees.push(tree); W.scatterColliders.push(addCollider('island', { x, z, r: 0.45 * s }));
  }
  tries = 0;
  while (W.rocks.length < 16 && tries++ < 2000) {
    const a = r() * Math.PI * 2, d = 12 + Math.sqrt(r()) * 36, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (excluded(x, z) || !far(x, z, 3)) continue; pts.push([x, z]);
    const o = M.buildRock(r, 1 + r() * 0.3); o.position.set(x, 0, z); S.add(o);
    W.rocks.push({ id: 'rock' + W.rocks.length, x, z, obj: o }); W.scatterColliders.push(addCollider('island', { x, z, r: 0.8 }));
  }
  tries = 0;
  while (W.bushes.length < 18 && tries++ < 2000) {
    const a = r() * Math.PI * 2, d = 10 + Math.sqrt(r()) * 38, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (excluded(x, z) || !far(x, z, 2.5)) continue; pts.push([x, z]);
    const bk = r() < 0.45 ? 'berry' : r() < 0.78 ? 'cotton' : 'herb';
    const b = { id: 'bush' + W.bushes.length, x, z, kind: bk };
    b.full = M.buildBush(bk, rng(b.id), season, true); b.empty = M.buildBush(bk, rng(b.id), season, false);
    for (const o of [b.full, b.empty]) { o.position.set(x, 0, z); S.add(o); }
    W.bushes.push(b); W.scatterColliders.push(addCollider('island', { x, z, r: 0.6 }));
  }
  // grass tufts + wild flowers (instanced)
  const tuftG = geo('tuft', () => { const g = new THREE.ConeGeometry(0.07, 0.38, 4); g.translate(0, 0.19, 0); return g; });
  const gc = { spring: '#8fd070', summer: '#6cbf58', autumn: '#d4b45a', winter: '#cfe0dc' }[season];
  const tufts = new THREE.InstancedMesh(tuftG, mat(gc), 2400); tufts.castShadow = false; tufts.receiveShadow = true;
  const flw = new THREE.InstancedMesh(sph(0.07, 6, 4), new THREE.MeshToonMaterial({ color: '#ffffff' }), 450);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  let ti = 0, fi = 0; const fcols = season === 'winter' ? ['#ffffff', '#cfe6ff', '#e6dcf7'] : ['#ffffff', '#ffd84d', '#ff9fd0', '#c9b2ff', '#9fd8ff'];
  const col = new THREE.Color();
  for (let k = 0; k < 9000 && (ti < 2400 || fi < 450); k++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 50, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (shoreDist(x, z) > -5.5 || pathDist(x, z) < 1.2) continue;
    if (excludedSoft(x, z)) continue;
    const clump = noise2(x * 0.2, z * 0.2);
    if (ti < 2400 && clump > 0.35) {
      for (let j = 0; j < 3 && ti < 2400; j++) {
        e.set((r() - 0.5) * 0.6, r() * 6, (r() - 0.5) * 0.6); q.setFromEuler(e); const s = 0.7 + r() * 0.7;
        m4.compose(v.set(x + (r() - 0.5) * 0.4, 0, z + (r() - 0.5) * 0.4), q, sc.set(s, s, s)); tufts.setMatrixAt(ti++, m4);
      }
    }
    if (fi < 450 && clump > 0.55 && r() < 0.5) {
      m4.compose(v.set(x, 0.12, z), q.identity(), sc.set(1, 0.7, 1)); flw.setMatrixAt(fi, m4); flw.setColorAt(fi, col.set(fcols[Math.floor(r() * fcols.length)])); fi++;
    }
  }
  tufts.count = ti; flw.count = fi; S.add(tufts); S.add(flw);

  // forage candidate spots (stable)
  W.forageSpots = [];
  const fr = rng(777);
  for (let k = 0; k < 4000 && W.forageSpots.length < 110; k++) {
    const a = fr() * Math.PI * 2, d = Math.sqrt(fr()) * 52, x = Math.cos(a) * d, z = Math.sin(a) * d;
    const sd = shoreDist(x, z);
    let type = null;
    if (sd > -4.2 && sd < -1.6) type = fr() < 0.6 ? 'shell' : 'clam';
    else if (sd < -7 && !excluded(x, z, -1)) { const q2 = fr(); type = q2 < 0.22 ? 'glowshroom' : q2 < 0.45 ? 'wildherb' : q2 < 0.68 ? 'fiber' : q2 < 0.84 ? 'clay' : 'fairydust'; if (type === 'glowshroom' && z > 10 && fr() < 0.6) type = 'wildherb'; }
    if (!type) continue;
    if (W.forageSpots.some(s => Math.hypot(s.x - x, s.z - z) < 2.5)) continue;
    W.forageSpots.push({ id: 'fg' + W.forageSpots.length, x, z, type });
  }
  W.forageGroup = new THREE.Group(); S.add(W.forageGroup);
  initScatterInteracts();
  refreshDaily();
}
function excludedSoft(x, z) {
  const F = LOC.field; if (x > F.x0 - 0.8 && x < F.x0 + F.w + 0.8 && z > F.z0 - 0.8 && z < F.z0 + F.h + 0.8) return true;
  const Y = LOC.yard; if (x > Y.x0 && x < Y.x1 && z > Y.z0 && z < Y.z1 && Math.hypot(x - LOC.pond[0], z - LOC.pond[1]) < 4) return true;
  const circles = [[LOC.house, 4], [LOC.plaza, 8], [LOC.shop, 4], [LOC.pip, 3], [LOC.bramble, 3.5], [LOC.sable, 4], [LOC.tree, 3.5]];
  for (const [p, r] of circles) if (Math.hypot(x - p[0], z - p[1]) < r) return true;
  return false;
}

// daily refresh of forage visibility, bushes, shake/rock state
export function refreshDaily() {
  const st = G.state; if (!st) return;
  const dk = dayKey();
  if (st.forage.day !== dk) { st.forage = { day: dk, taken: [] }; }
  if (st.shaken.day !== dk) st.shaken = { day: dk, ids: [] };
  if (st.rocks.day !== dk) st.rocks = { day: dk, hits: {} };
  // choose today's forage
  const r = rng('forage' + dk);
  W.todayForage = W.forageSpots.filter(() => r() < 0.3);
  while (W.forageGroup.children.length) W.forageGroup.remove(W.forageGroup.children[0]);
  (W.forageInteracts || []).forEach(o => removeInteract(o)); W.forageInteracts = [];
  for (const s of W.todayForage) {
    if (st.forage.taken.includes(s.id)) continue;
    const o = M.buildForage(s.type); o.position.set(s.x, groundY(s.x, s.z), s.z); o.rotation.y = r() * 6; W.forageGroup.add(o); s.obj = o;
    const it = addInteract({ x: s.x, z: s.z, range: 1.5, label: () => 'Pick up', act: () => { G.farm.pickForage(s, it); } });
    W.forageInteracts.push(it);
  }
  for (const t of W.trees) { if (t.obj.userData.fruitGroup) t.obj.userData.fruitGroup.visible = !st.shaken.ids.includes(t.id); }
  for (const b of W.bushes) { const picked = st.shaken.ids.includes(b.id); b.full.visible = !picked; b.empty.visible = picked; }
}
const TREE_LBL = { apple: 'Shake Apple Tree (🍎)', peach: 'Shake Peach Tree (🍑)', nut: 'Shake Nut Tree (🌰)', pine: 'Shake Pine Tree (🪵)', glow: 'Shake Glow Tree (✨)' };
const BUSH_LBL = { berry: 'Pick Wildberries (🍒)', cotton: 'Pick Cotton Shrub (☁️)', herb: 'Pick Herb Bush (🌿)' };
function initScatterInteracts() {
  for (const t of W.trees) W.scatterInteracts.push(addInteract({ x: t.x, z: t.z, range: 2.0, label: () => (TREE_LBL[t.kind] || 'Shake Tree') + (G.state.shaken.ids.includes(t.id) ? ' · Empty' : ''), act: () => G.farm.shakeTree(t) }));
  for (const rk of W.rocks) W.scatterInteracts.push(addInteract({ x: rk.x, z: rk.z, range: 2.1, label: () => 'Tap rock (🪨)', act: () => G.farm.hitRock(rk) }));
  for (const b of W.bushes) W.scatterInteracts.push(addInteract({ x: b.x, z: b.z, range: 1.9, label: () => G.state.shaken.ids.includes(b.id) ? null : (BUSH_LBL[b.kind] || 'Pick Shrub'), act: () => G.farm.pickBush(b) }));
}

function initStaticInteracts() {
  addInteract({ x: LOC.door[0], z: LOC.door[1], range: 1.8, label: () => 'Enter home', act: () => G.interiorEnter() });
  addInteract({ x: LOC.bin[0], z: LOC.bin[1] + 0.2, range: 1.8, label: () => 'Shipping bin', act: () => G.ui.openShipping() });
  addInteract({ x: LOC.stall[0] - 1, z: LOC.stall[1], range: 2.0, label: () => 'Market stall', act: () => G.ui.openMarket() });
  addInteract({ x: LOC.shop[0], z: LOC.shop[1] + 3.8, range: 2.2, prio: -1, label: () => 'Shop counter', act: () => G.ui.openShopCounter() });
  addInteract({ x: LOC.bench[0], z: LOC.bench[1] + 0.6, range: 1.8, label: () => 'Workbench', act: () => G.ui.openCraft('craft') });
  addInteract({ x: LOC.cauldron[0], z: LOC.cauldron[1] + 0.8, range: 1.8, label: () => 'Cauldron (cook)', act: () => G.ui.openCraft('cook') });
  addInteract({ x: LOC.pedestal[0], z: LOC.pedestal[1] + 0.9, range: 2.0, label: () => G.state.treeRestored ? 'Glimmer Tree' : 'Glimmer Pedestal', act: () => G.quests.pedestal() });
  addInteract({ x: LOC.pip[0], z: LOC.pip[1] + 2.4, range: 1.5, prio: -2, label: () => "Pip's door", act: () => G.ui.toast('🍄 A tiny sign reads: "Gardening! Back soon."') });
  addInteract({ x: LOC.plaza[0], z: LOC.plaza[1] + 2.1, range: 1.5, prio: -2, label: () => 'Duck fountain', act: () => { G.audio.sfx('splash'); G.ui.toast('⛲ You toss a pebble in and make a wish.'); } });
}

function buildFestival() {
  W.festival = new THREE.Group(); W.root.add(W.festival); W.festival.visible = false;
  const [px, pz] = LOC.plaza;
  W.festLights = [];
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2, x = px + Math.cos(a) * 7, z = pz + Math.sin(a) * 7;
    W.festival.add(mesh(cyl(0.06, 0.08, 2.6, 6), mat('#8a6a4a'), x, 1.3, z));
    const b = mesh(sph(0.22, 10, 8), mat('#ffffff', { glow: '#ffffff', gi: 0.8, gn: 2 }), x, 2.7, z); W.festival.add(b); W.festLights.push(b);
    const a2 = (i + 0.5) / 10 * Math.PI * 2;
    for (let k = 1; k < 4; k++) { const t = k / 4; const xx = lerp(x, px + Math.cos(a + Math.PI / 5) * 7, t), zz = lerp(z, pz + Math.sin(a + Math.PI / 5) * 7, t); const s = mesh(sph(0.1, 6, 4), mat('#ffffff', { glow: '#ffffff', gi: 1, gn: 2 }), xx, 2.6 - Math.sin(t * Math.PI) * 0.4, zz); W.festival.add(s); W.festLights.push(s); }
    void a2;
  }
  // banner pole
  W.festival.add(mesh(cyl(0.08, 0.1, 5, 8), mat('#fffaf2'), px + 4, 2.5, pz - 4));
  W.festBanner = mesh(box(1.6, 1, 0.05), mat('#ffb3d1'), px + 4.85, 4.3, pz - 4); W.festival.add(W.festBanner);
}
function buildMarketDecor() {
  W.marketDecor = new THREE.Group(); W.root.add(W.marketDecor);
  const [sx, sz] = LOC.stall;
  W.wisps = [];
  for (let i = 0; i < 4; i++) { const w = mesh(sph(0.25, 12, 10), mat('#bff7ff', { glow: '#9ff0ff', gi: 1, gn: 2 }), sx - 3, 1.2, sz); w.userData.seed = i * 1.7; W.marketDecor.add(w); W.wisps.push(w); }
  W.stallGoods = W.stall.userData.goods;
}
export function refreshStallGoods() {
  const g = W.stallGoods; while (g.children.length) g.remove(g.children[0]);
  const L = G.state.market.listings.filter(l => l.count > 0);
  L.slice(0, 6).forEach((l, i) => { const c = ['#ff9fd0', '#ffd84d', '#9fd8ff', '#c9b2ff', '#8fe08a', '#ff9a3c'][i]; g.add(mesh(box(0.35, 0.3, 0.35), mat('#c89a6a'), -1 + (i % 3) * 0.95 - 0.0, 1.22, -0.25 + Math.floor(i / 3) * 0.5)); g.add(mesh(sph(0.16, 8, 6), mat(c), -1 + (i % 3) * 0.95, 1.45, -0.25 + Math.floor(i / 3) * 0.5)); });
}

export function recolorGround(season) {
  const col = W.ground.geometry.attributes.color; const n = col.count; const gi = W.gInfo;
  const gA = new THREE.Color(GRASS[season][0]), gB = new THREE.Color(GRASS[season][1]);
  const sand = new THREE.Color('#f5e6bf'), wet = new THREE.Color('#dcc89c'), under = new THREE.Color('#c8b48c'), path = new THREE.Color(season === 'winter' ? '#e0d6c8' : '#e3cfa3');
  const c = new THREE.Color(), t = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const d = gi[i * 3], pd = gi[i * 3 + 1], nz = gi[i * 3 + 2];
    c.copy(gA).lerp(gB, nz);
    if (pd < 1.4) c.lerp(path, smooth(1.4, 0.7, pd));
    if (d > -5) { t.copy(sand); if (d > -1.5) t.lerp(wet, smooth(-1.5, 0, d)); if (d > 0) t.copy(under); c.lerp(t, smooth(-5, -4, d)); }
    col.setXYZ(i, c.r, c.g, c.b);
  }
  col.needsUpdate = true;
}

export function setSeason(season) {
  if (season === W.season) return;
  W.season = season; recolorGround(season); buildScatter();
}

// ---------- tree restoration visuals ----------
export function updateTreeVisual() {
  const st = G.state; const lvl = st.treeRestored ? 4 : Math.min(st.shards, 4);
  const u = W.tree.userData;
  u.slots.forEach((s, i) => s.visible = i < (st.treeRestored ? 4 : st.shardsPlaced || 0));
  const placed = st.treeRestored ? 4 : (st.shardsPlaced || 0);
  const cols = M.TREE_LEAF_STAGES;
  u.leafMats.forEach((m, i) => {
    m.color.set(cols[placed]); if (placed > 0) { m.emissive = new THREE.Color(i === 1 ? '#ff9fd8' : '#c9a8ff'); m.emissiveIntensity = placed * 0.06; if (!glowMats.includes(m)) { m.userData.glowBase = 0; m.userData.glowNight = 0; glowMats.push(m); } m.userData.glowBase = placed * 0.05; m.userData.glowNight = placed * 0.15; }
  });
  W.treeLight.intensity = placed * 25;
  void lvl;
}

// ---------- per-frame ----------
const tmpV = new THREE.Vector3();
export function updateWorld(dt, t, focus) {
  const d = gameNow(); const h = hourF(d);
  const wx = weatherOf(); W.weather = wx;
  const s = seasonOf(d); if (s !== W.season) setSeason(s);
  // interpolate palettes
  let k = 0; while (k < SKY_KEYS.length - 2 && SKY_KEYS[k + 1].h <= h) k++;
  const A = SKY_KEYS[k], B = SKY_KEYS[k + 1]; const f = clamp((h - A.h) / (B.h - A.h), 0, 1);
  const U = skyMat.uniforms;
  lerpCol(A.top, B.top, f, U.uTop.value); lerpCol(A.hor, B.hor, f, U.uHor.value);
  let night = lerp(A.night, B.night, f); W.night = night;
  const cloudy = wx === 'cloudy' ? 0.5 : wx === 'rain' || wx === 'snow' ? 0.8 : wx === 'fog' ? 0.6 : 0;
  const grey = new THREE.Color('#9aa3b8').lerp(new THREE.Color('#2a2c4a'), night);
  U.uTop.value.lerp(grey, cloudy * 0.55); U.uHor.value.lerp(grey, cloudy * 0.45);
  U.uNight.value = night; U.uTime.value = t; U.uCloud.value = cloudy;
  // sun direction: rises east (+x), sets west
  const dayT = (h - 6) / 13; // 0 at 6am, 1 at 7pm
  const isDay = dayT >= -0.05 && dayT <= 1.05;
  const ang = isDay ? clamp(dayT, 0, 1) * Math.PI : ((h < 6 ? h + 24 : h) - 19) / 11 * Math.PI;
  const sunDir = tmpV.set(Math.cos(ang), Math.max(0.12, Math.sin(ang)) * 1.0, -0.45).normalize();
  U.uSunDir.value.copy(isDay ? sunDir : tmpV.clone().set(-sunDir.x, -sunDir.y, -sunDir.z).multiplyScalar(-1));
  if (!isDay) U.uSunDir.value.set(-Math.cos(ang), -Math.max(0.12, Math.sin(ang)), 0.45).normalize();
  lerpCol(A.sun, B.sun, f, U.uSunCol.value);
  W.sun.color.copy(U.uSunCol.value);
  W.sun.intensity = lerp(A.si, B.si, f) * (1 - cloudy * 0.5);
  const lightDir = isDay ? sunDir : tmpV.set(-Math.cos(ang) * -1, Math.max(0.3, Math.sin(ang)), -0.5).normalize();
  W.sun.position.set(focus.x + lightDir.x * 60, lightDir.y * 60, focus.z + lightDir.z * 60);
  W.sun.target.position.set(focus.x, 0, focus.z);
  lerpCol(A.hemi, B.hemi, f, W.hemi.color); lerpCol(A.hg, B.hg, f, W.hemi.groundColor);
  W.hemi.intensity = lerp(A.hi, B.hi, f) * (1 + cloudy * 0.15);
  // fog
  const fogC = U.uHor.value.clone().lerp(U.uTop.value, 0.25);
  W.scene.fog.color.copy(fogC);
  const fogN = wx === 'fog' ? 12 : wx === 'rain' || wx === 'snow' ? 40 : 70, fogF = wx === 'fog' ? 70 : wx === 'rain' || wx === 'snow' ? 150 : 230;
  W.scene.fog.near = lerp(W.scene.fog.near, fogN, dt); W.scene.fog.far = lerp(W.scene.fog.far, fogF, dt);
  if (G.inside) { W.scene.fog.near = 200; W.scene.fog.far = 400; }
  const wu = waterMat.uniforms; wu.uTime.value = t; wu.uNight.value = night; wu.uFogColor.value.copy(fogC); wu.uFogNear.value = W.scene.fog.near; wu.uFogFar.value = W.scene.fog.far; wu.uSun.value.copy(U.uSunCol.value);
  // glow materials
  for (const m of glowMats) m.emissiveIntensity = lerp(m.userData.glowBase, m.userData.glowNight, night);
  // sky follows camera
  W.sky.position.copy(G.camera.position);
  // particles
  const pr = G.renderer.getPixelRatio();
  for (const p of [W.motes, W.rain, W.snow, W.stars]) { p.material.uniforms.uTime.value = t; p.material.uniforms.uCenter.value.set(focus.x, p === W.motes || p === W.stars ? 0 : 0, focus.z); p.material.uniforms.uPR.value = pr; }
  W.motes.material.uniforms.uColor.value.set(night > 0.5 ? '#d8ff8a' : '#fff2c8');
  W.motes.material.uniforms.uAlpha.value = lerp(0.35, 1, night) * (wx === 'rain' ? 0.2 : 1);
  W.motes.material.uniforms.uSize.value = lerp(3, 6, night);
  W.motes.visible = !G.inside;
  W.rain.visible = wx === 'rain' && !G.inside; W.snow.visible = wx === 'snow' && !G.inside;
  W.rain.material.uniforms.uAlpha.value = 0.45;
  const fest = festivalToday(d);
  W.festival.visible = !!fest && !G.inside;
  W.stars.visible = (fest === 'starfall' || G.state.treeRestored) && !G.inside;
  W.stars.material.uniforms.uAlpha.value = 0.4 + night * 0.6;
  if (fest && W.festKey !== fest) { W.festKey = fest; const c = FESTIVALS[fest].color; W.festBanner.material = mat(c); W.festLights.forEach((b, i) => b.material = mat(i % 2 ? c : '#fffaf2', { glow: i % 2 ? c : '#fff2c8', gi: 0.8, gn: 2 })); }
  // market wisps
  const market = isMarketDay(d) && h >= 8 && h < 18;
  W.marketDecor.visible = market && !G.inside;
  if (market) W.wisps.forEach((w, i) => { const a = t * 0.4 + w.userData.seed; w.position.set(LOC.stall[0] - 3 + Math.cos(a) * 1.6, 1 + Math.sin(t * 2 + i) * 0.2, LOC.stall[1] + Math.sin(a) * 2.2); });
  // pond water shimmer
  W.water.visible = !G.inside; W.root.visible = !G.inside; W.sky.visible = !G.inside;
  return { h, night, wx, fest };
}
