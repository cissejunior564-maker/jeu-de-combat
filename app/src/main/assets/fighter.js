import * as THREE from './lib/three.module.js';
import {FBXLoader} from './lib/FBXLoader.js';
import * as SU from './lib/SkeletonUtils.js';

const fbx = new FBXLoader();
const srcCache = {}, texCache = {};
const tl = new THREE.TextureLoader();
export let AVATARS = [];
export async function loadList() { AVATARS = await (await fetch('av/list.json')).json(); return AVATARS; }

function tex(url, srgb, aniso) {
  if (!texCache[url]) {
    const t = tl.load(url); t.anisotropy = aniso || 4; if (srgb) t.encoding = THREE.sRGBEncoding;
    texCache[url] = t;
  }
  return texCache[url];
}
export function freeTextures(keep) {
  for (const u in texCache) if (!keep.some(id => u.includes('av/' + id + '_'))) { texCache[u].dispose(); delete texCache[u]; }
}
const imgCache = {};
const img = url => imgCache[url] || (imgCache[url] = new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = url; }));
export function bodyTex(id, color, aniso) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 2048;
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = aniso || 8;
  Promise.all([img(`av/${id}_body.jpg`), img(`av/${id}_trunk.png`)]).then(([b, m]) => {
    const g = cv.getContext('2d'); g.drawImage(b, 0, 0, 2048, 2048);
    if (m) {
      const c2 = document.createElement('canvas'); c2.width = c2.height = 2048; const g2 = c2.getContext('2d');
      g2.fillStyle = color; g2.fillRect(0, 0, 2048, 2048); g2.globalCompositeOperation = 'destination-in'; g2.drawImage(m, 0, 0, 2048, 2048);
      g.globalCompositeOperation = 'multiply'; g.drawImage(c2, 0, 0);
    }
    t.needsUpdate = true;
  });
  return t;
}
// ---- musculature : déformation de la géométrie (espace du mesh : Z = hauteur en cm, X = latéral, -Y = devant) ----
const G2 = (x, z, cx, cz, rx, rz) => Math.exp(-(((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2));
function field(x, z, front) { // hauteur de relief (cm) vers l'extérieur
  const ax = Math.abs(x); let h = 0;
  if (front) {
    h += 1.7 * G2(ax, z, 10, 134, 7.5, 6.2) - .9 * G2(ax, z, 0, 132, 2.2, 9);        // pectoraux + sillon
    h += .8 * G2(ax, z, 10, 124.5, 8, 1.6) * 0;                                         
    for (const [zz, a] of [[120, .8], [111.5, .85], [103, .8]]) h += a * G2(ax, z, 4.2, zz, 3.3, 3.6);  // abdos
    h += .7 * G2(ax, z, 13.5, 108, 2.4, 13) * .7;                                        // obliques
  } else {
    h += 1.3 * G2(ax, z, 15, 128, 9, 9) - .8 * G2(ax, z, 0, 120, 2, 24);                // dorsaux + colonne
    h += .9 * G2(ax, z, 8, 150, 8, 4.5);                                                  // trapèzes
  }
  h += 1.5 * G2(ax, z, 19.5, 146, 5.5, 6.5);                                              // deltoïdes
  return h;
}
function sculpt(root) {
  root.traverse(c => {
    if (!c.isMesh || c.userData.sculpted) return; c.userData.sculpted = true;
    const g = c.geometry, P = g.attributes.position, N = g.attributes.normal, e = .6;
    for (let i = 0; i < P.count; i++) {
      let x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
      if (z < 20 || z > 160 || Math.abs(x) > 30 && z > 135 && z < 160 && false) continue;
      { // pantalons/manches trop amples : on affine les jambes et les bras
        const sx = x < 0 ? -1 : 1, ax0 = Math.abs(x);
        if (z > 6 && z < 96 && ax0 < 24) {
          const f = z < 30 ? .93 : z < 55 ? .9 : z < 84 ? .86 : .86 + (z - 84) / 12 * .14, cx = sx * 10.2, cy = -1;
          x = cx + (x - cx) * f; y = cy + (y - cy) * f; P.setXYZ(i, x, y, z);
        } else if (ax0 > 30 && ax0 < 66 && z > 134 && z < 160) { const f = ax0 < 38 ? .9 + (ax0 - 30) / 8 * 0 : .88; y = y * f; const cz = 146.5; z = cz + (z - cz) * f; P.setXYZ(i, x, y, z); }
      }
      const front = ny < 0, w = Math.min(1, Math.abs(ny) * 1.6); if (w < .05) continue;
      // bras (T-pose, axe X) : biceps / triceps / avant-bras
      let arm = 0; const ax = Math.abs(x);
      if (ax > 26 && ax < 66 && z > 132 && z < 160) arm = (ax < 42 ? 1.1 * Math.sin((ax - 26) / 16 * Math.PI) : .7 * Math.sin((ax - 44) / 20 * Math.PI)) * .9;
      const h = field(x, z, front) * w * 1.9;
      P.setXYZ(i, x + nx * h * .8, y + ny * h + (arm ? ny * arm * .6 : 0), z + nz * h * .8);
      const hx = (field(x + e, z, front) - field(x - e, z, front)) / (2 * e) * w * 1.9, hz = (field(x, z + e, front) - field(x, z - e, front)) / (2 * e) * w * 1.9;
      const k = 3.2; let mx = nx - hx * k, mz = nz - hz * k, my = ny;
      const l = Math.hypot(mx, my, mz) || 1; N.setXYZ(i, mx / l, my / l, mz / l);
    }
    P.needsUpdate = true; N.needsUpdate = true; g.computeBoundingSphere();
  });
}
export function loadSource(id) {
  if (!srcCache[id]) srcCache[id] = new Promise((res, rej) => fbx.load('av/' + id + '.fbx', o => { try { sculpt(o); } catch (e) { console.error(e); } res(o); }, undefined, rej));
  return srcCache[id];
}

const _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const _wq = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _dq = new THREE.Quaternion();

function setWorldQ(bone, wq) {
  bone.parent.getWorldQuaternion(_pq);
  bone.quaternion.copy(_pq.invert().multiply(wq));
}
function rotWorld(bone, axis, ang) {
  if (!ang) return;
  bone.updateWorldMatrix(true, false);
  bone.getWorldQuaternion(_wq);
  _dq.setFromAxisAngle(axis, ang);
  _wq.premultiply(_dq);
  setWorldQ(bone, _wq);
}
function aim(bone, child, target) {
  bone.updateWorldMatrix(true, false); child.updateWorldMatrix(true, false);
  bone.getWorldPosition(_p0); child.getWorldPosition(_p1);
  _a.subVectors(_p1, _p0).normalize(); _b.subVectors(target, _p0).normalize();
  _dq.setFromUnitVectors(_a, _b);
  bone.getWorldQuaternion(_wq); _wq.premultiply(_dq);
  setWorldQ(bone, _wq);
}
const _t2 = new THREE.Vector3(), _el = new THREE.Vector3(), _d = new THREE.Vector3(), _po = new THREE.Vector3(), _sp = new THREE.Vector3();
function ik2(upper, fore, hand, l1, l2, target, pole) {
  upper.updateWorldMatrix(true, false); upper.getWorldPosition(_sp);
  _d.subVectors(target, _sp); let dist = _d.length(); _d.normalize();
  dist = Math.min(Math.max(dist, 0.05), l1 + l2 - 0.005);
  const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(l1 * l1 - a * a, 0));
  _po.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
  _el.copy(_sp).addScaledVector(_d, a).addScaledVector(_po, h);
  aim(upper, fore, _el);
  _t2.copy(_sp).addScaledVector(_d, dist);
  aim(fore, hand, _t2);
}

export const MOVES = {
  jab:   {hand: 'L', dur: .36, peak: .36, reach: 1.12, dmg: 4,  stam: 5,  twist: -.14, lunge: .22, kind: 'punch', h: 1.6},
  cross: {hand: 'R', dur: .50, peak: .38, reach: 1.18, dmg: 7,  stam: 9,  twist: .55,  lunge: .26, kind: 'punch', h: 1.55},
  hook:  {hand: 'L', dur: .60, peak: .42, reach: 1.02, dmg: 9,  stam: 12, twist: -.65, lunge: .2,  kind: 'punch', h: 1.6},
  upper: {hand: 'R', dur: .66, peak: .45, reach: .96,  dmg: 11, stam: 14, twist: .5,   lunge: .16, kind: 'punch', h: 1.5},
  body:  {hand: 'R', dur: .56, peak: .40, reach: 1.0,  dmg: 8,  stam: 10, twist: .5,   lunge: .2,  kind: 'body',  h: 1.1, pen: .1},
  elbow: {hand: 'R', dur: .50, peak: .42, reach: .62,  dmg: 13, stam: 13, twist: .8,   lunge: .4,  kind: 'elbow', h: 1.55, pen: .15},
  lkick: {leg: 'L',  dur: .62, peak: .42, reach: 1.15, dmg: 8,  stam: 11, twist: -.25, lunge: .14, kind: 'kick',  h: 1.05, pen: .45, rz: [.6, .9], rzo: .2},
  rkick: {leg: 'R',  dur: .85, peak: .46, reach: 1.02, dmg: 15, stam: 18, twist: .9,   lunge: .2,  kind: 'kick',  h: 1.45, pen: .5,  rz: [.55, .78], rzo: .22},
};

const _ld = new THREE.Vector3(), _lc = new THREE.Vector3(), _lt = new THREE.Vector3();
function level(foot, toe, fu) { // redresse le roulis du pied : semelle à plat
  foot.updateWorldMatrix(true, false); toe.updateWorldMatrix(true, false);
  foot.getWorldPosition(_p0); toe.getWorldPosition(_p1); _ld.subVectors(_p1, _p0).normalize();
  foot.getWorldQuaternion(_wq); _lc.copy(fu).applyQuaternion(_wq); _lc.addScaledVector(_ld, -_lc.dot(_ld)).normalize();
  _lt.set(0, 1, 0).addScaledVector(_ld, -_ld.y).normalize();
  _a.crossVectors(_lc, _lt); const ang = Math.atan2(_a.dot(_ld), _lc.dot(_lt));
  rotWorld(foot, _ld.clone(), ang);
}
const ease = x => x * x * (3 - 2 * x);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export class Fighter {
  constructor(src, o) {
    this.o = o; // {avatar, glove, band, belt, name, stats}
    this.root = new THREE.Group(); this.root.rotation.order = 'YXZ';
    this.model = SU.clone(src); this.model.scale.setScalar(0.01);
    this.root.add(this.model);
    const id = o.avatar;
    this.model.traverse(c => {
      if (!c.isMesh) return;
      c.castShadow = true; c.frustumCulled = false;
      const mats = Array.isArray(c.material) ? c.material : [c.material];
      const out = mats.map(m => {
        if (m.name.endsWith('body')) return (this.bodyMat = new THREE.MeshPhysicalMaterial({map: bodyTex(id, '#' + (o.trunks === undefined ? 0xc01818 : o.trunks).toString(16).padStart(6, '0'), 8), normalMap: tex(`av/${id}_bodyn.jpg`), normalScale: new THREE.Vector2(1.6, 1.6), roughness: .5, clearcoat: .3, clearcoatRoughness: .32, emissive: 0x100302, envMapIntensity: .45}));
        if (m.name.endsWith('head')) return new THREE.MeshPhysicalMaterial({map: tex(`av/${id}_head.jpg`, true, 8), normalMap: tex(`av/${id}_headn.jpg`), roughness: .48, clearcoat: .25, clearcoatRoughness: .3, emissive: 0x100302, envMapIntensity: .45});
        const hasOp = AVATARS.find(a => a.id === id).op;
        return new THREE.MeshStandardMaterial(hasOp ? {map: tex(`av/${id}_op.png`, true, 4), transparent: true, alphaTest: .45, side: THREE.DoubleSide, roughness: .8} : {color: 0x1a1410, roughness: .9});
      });
      c.material = Array.isArray(c.material) ? out : out[0];
    });
    this.root.updateMatrixWorld(true);
    const B = {}; this.model.traverse(c => { if (c.isBone) B[c.name.replace('Bip01_', '')] = c; });
    this.B = B;
    this.rest = []; for (const k in B) this.rest.push([B[k], B[k].quaternion.clone()]);
    const wp = b => b.getWorldPosition(new THREE.Vector3());
    // le côté gauche du perso est-il en +X ?
    this.sL = wp(B.L_UpperArm).x > wp(B.R_UpperArm).x ? 1 : -1;
    this.len = {
      L: [wp(B.L_UpperArm).distanceTo(wp(B.L_Forearm)), wp(B.L_Forearm).distanceTo(wp(B.L_Hand))],
      R: [wp(B.R_UpperArm).distanceTo(wp(B.R_Forearm)), wp(B.R_Forearm).distanceTo(wp(B.R_Hand))],
      LL: [wp(B.L_Thigh).distanceTo(wp(B.L_Calf)), wp(B.L_Calf).distanceTo(wp(B.L_Foot))],
      RL: [wp(B.R_Thigh).distanceTo(wp(B.R_Calf)), wp(B.R_Calf).distanceTo(wp(B.R_Foot))],
    };
    this.ankleH = wp(B.L_Foot).y;
    this.fu = {};
    for (const s2 of ['L', 'R']) { B[s2 + '_Foot'].getWorldQuaternion(_wq); this.fu[s2] = V(0, 1, 0).applyQuaternion(_wq.clone().invert()); }
    this.restPelvisY = wp(B.Pelvis).y;
    this.addGloves(o.glove || 0xcc1111);
    this.addArms();
    if (o.band) this.addBand(o.band);
    if (o.belt) this.addBelt(o.belt);
    // état de combat
    Object.assign(this, {x: 0, z: 0, hp: 100, maxHp: 100, st: 100, maxSt: 100, a: null, t: 0, hit: false, next: null, stun: 0, guard: false, dodge: 0, dodgeCd: 0,
      down: 0, fall: 0, kd: 0, pts: 0, move: 0, phase: Math.random() * 6, lean: 0, shake: 0, face: 0, blocked: 0, dash: 0, dashCd: 0, dashDir: 1, fc: 0, fcT: -9});
  }
  setLook(o) {
    if (o.glove !== undefined && o.glove !== this.o.glove) for (const s of ['L', 'R']) this['glove' + s].material.color.set(o.glove);
    if (o.trunks !== undefined && o.trunks !== this.o.trunks && this.bodyMat) {
      const old = this.bodyMat.map; this.bodyMat.map = bodyTex(this.o.avatar, '#' + o.trunks.toString(16).padStart(6, '0'), 8); this.bodyMat.needsUpdate = true; if (old) old.dispose();
    }
    if (o.band !== undefined && o.band !== this.o.band) { if (this.bandMesh) { this.bandMesh.parent.remove(this.bandMesh); this.bandMesh = null; } if (o.band) this.addBand(o.band); }
    Object.assign(this.o, o);
  }
  dispose() { this.model.traverse(c => { if (c.isMesh) (Array.isArray(c.material) ? c.material : [c.material]).forEach(m => { if (m.map && m.map.isCanvasTexture) m.map.dispose(); }); }); }
  addGloves(color) {
    const B = this.B;
    for (const s of ['L', 'R']) {
      const hand = B[s + '_Hand'], fin = B[s + '_Finger2'] || B[s + '_Finger1'];
      const hp = hand.getWorldPosition(new THREE.Vector3()), fp = fin.getWorldPosition(new THREE.Vector3());
      const c = hp.clone().lerp(fp, .62);
      const g = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshStandardMaterial({color, roughness: .4, metalness: .1, envMapIntensity: .35}));
      g.scale.set(8.5, 9.5, 11); g.castShadow = true;
      hand.add(g); g.position.copy(hand.worldToLocal(c));
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 4, 16), new THREE.MeshStandardMaterial({color: 0xf2f2f2, roughness: .6}));
      hand.add(cuff); cuff.position.copy(hand.worldToLocal(hp.clone().lerp(fp, .1)));
      cuff.lookAt(hand.localToWorld(g.position.clone()));
      this['glove' + s] = g;
    }
  }
  addArms() {
    for (const s of ['L', 'R']) {
      const up = this.B[s + '_UpperArm'], fo = this.B[s + '_Forearm']; if (!up || !fo) continue;
      const m = new THREE.Mesh(new THREE.TorusGeometry(5.6, 1.3, 8, 24), new THREE.MeshStandardMaterial({color: 0xf0e2b8, roughness: .75}));
      m.position.copy(fo.position).multiplyScalar(.5); m.quaternion.setFromUnitVectors(V(0, 0, 1), fo.position.clone().normalize());
      up.add(m);
    }
  }
  addBand(color) {
    const h = this.B.Head, w = h.getWorldPosition(new THREE.Vector3());
    const m = new THREE.Mesh(new THREE.TorusGeometry(8.2, 1.1, 8, 28), new THREE.MeshStandardMaterial({color, roughness: .5}));
    this.bandMesh = m; h.add(m); const p = h.worldToLocal(w.clone().add(new THREE.Vector3(0, 0.095, 0.0))); m.position.copy(p);
    // orienter le tore à l'horizontale (monde)
    const q = new THREE.Quaternion(); h.getWorldQuaternion(q); m.quaternion.copy(q.invert().multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2)));
    m.scale.setScalar(1);
  }
  addBelt(color) {
    const p = this.B.Pelvis, w = p.getWorldPosition(new THREE.Vector3());
    const m = new THREE.Mesh(new THREE.CylinderGeometry(17, 17, 7, 28, 1, true), new THREE.MeshStandardMaterial({color, roughness: .3, metalness: .7, side: THREE.DoubleSide}));
    p.add(m); m.position.copy(p.worldToLocal(w.clone().add(V(0, .08, 0))));
    const q = new THREE.Quaternion(); p.getWorldQuaternion(q); m.quaternion.copy(q.invert());
  }
  // ---- pose ----
  W(x, y, z) { return this.root.localToWorld(V(x, y, z)); }
  guardPos(s) { return s === 'L' ? V(.17, 1.47, .38) : V(-.13, 1.44, .28); }
  pose(dt, foe) {
    const B = this.B, root = this.root, side = this.sL;
    for (const [b, q] of this.rest) b.quaternion.copy(q);
    this.clock = (this.clock || 0) + dt;
    const spdN = Math.min(1, (this.move || 0) / 1.6);
    this.gait = (this.gait || 0) + dt * (2 + spdN * 9);
    const T = this.clock, m = this.a ? MOVES[this.a] : null;
    const amt = p => p < m.peak ? ease(Math.max(0, p) / m.peak) : 1 - ease(Math.min(1, (p - m.peak) / (1 - m.peak)));
    let aAmt = 0, hipAmt = 0;
    if (m) { const p = this.t / m.dur; aAmt = amt(Math.min(1, p)); hipAmt = amt(Math.min(1, p + .14)); }
    // --- état lissé (inertie) ---
    const k = 1 - Math.exp(-dt * 10);
    this.sGuard = (this.sGuard || 0) + ((this.guard ? 1 : 0) - (this.sGuard || 0)) * k;
    const bounce = Math.sin(T * 7.5), sway = Math.sin(T * 2.6);
    let crouch = .075 + this.sGuard * .035 + bounce * (.010 + .008 * spdN) * (1 - this.sGuard * .5) + this.lean * .05;
    // esquive : on plonge et on penche sur le côté
    let weave = 0;
    if (this.dodge > 0) { const ph = 1 - this.dodge / .38; weave = Math.sin(ph * Math.PI); crouch += .2 * weave; }
    const kick = m && m.kind === 'kick', elb = m && m.kind === 'elbow', bod = m && m.kind === 'body';
    if (bod) crouch += .09 * aAmt;
    if (this.dash > 0) crouch += .03;
    this.model.position.y = -crouch;
    root.updateMatrixWorld(true);
    const rp = root.position, up = V(0, 1, 0).applyQuaternion(root.quaternion), right = V(1, 0, 0).applyQuaternion(root.quaternion), fwd = V(0, 0, 1).applyQuaternion(root.quaternion);
    // --- torse : la chaîne cinétique (hanche d'abord, épaules ensuite) ---
    let yawHip = -.5, yawSh = 0, lean = 0, roll = sway * .035;
    if (m) { yawHip += m.twist * hipAmt * .75; yawSh += m.twist * aAmt * (kick ? .25 : .55); lean += (kick ? -.3 : bod ? .32 : elb ? .14 : .09) * aAmt; }
    if (this.dash > 0) lean += .12;
    lean += this.sGuard * .12 + Math.sin(T * 2.2) * .012;           // dos arrondi en garde + respiration
    const lv = this.lean, rm = this.reactMv, fold = rm === 'body' || rm === 'lkick', snap = rm === 'upper' || rm === 'rkick';
    lean += fold ? lv * .55 : -lv * (snap ? .75 : .5);              // le buste plie ou part en arrière sous le coup
    if (rm === 'hook' || rm === 'jab' || rm === 'cross' || rm === 'elbow') yawSh += lv * (rm === 'hook' ? .55 : .3);
    if (this.blocked > 0) lean += .05;
    const sg = side;
    const Y = a => a * sg;
    rotWorld(B.Pelvis, up, Y(yawHip * .6 + yawSh * .1));
    rotWorld(B.Spine, up, Y(yawHip * .15 + yawSh * .3));
    rotWorld(B.Spine1, up, Y(yawSh * .3)); rotWorld(B.Spine2, up, Y(yawSh * .35));
    rotWorld(B.Spine, right, lean * .3); rotWorld(B.Spine1, right, lean * .35); rotWorld(B.Spine2, right, lean * .35);
    let kroll = 0;
    if (kick) kroll = (m.leg === 'L' ? 1 : -1) * sg * (m.h > 1.3 ? .5 : .3) * hipAmt;
    rotWorld(B.Pelvis, fwd, roll + (this.dodgeDir || 1) * weave * .12 + kroll);
    rotWorld(B.Spine1, fwd, (this.dodgeDir || 1) * weave * .5 - kroll * .8);
    // tête : garde le regard sur l'adversaire, menton rentré ; claque sous les coups
    rotWorld(B.Neck, up, -Y(yawHip * .45 + yawSh * .3));
    rotWorld(B.Head, up, -Y(yawHip * .25 + yawSh * .2) + (rm === 'hook' ? Y(lv * .45) : 0));
    rotWorld(B.Head, right, .10 - lv * (snap ? .8 : fold ? -.35 : .45));
    // --- jambes : pas glissés, appui sur l'avant du pied ---
    const ah = this.ankleH, g = this.gait, moving = this.move > .05;
    const stepL = moving ? Math.sin(g) : 0, stepR = moving ? -Math.sin(g) : 0;
    const liftL = Math.max(0, stepL) * .07 * spdN, liftR = Math.max(0, stepR) * .07 * spdN;
    const heel = (.5 + .5 * bounce) * (.025 + .015 * spdN);
    const lunge = m ? .13 * hipAmt : 0;
    const lfLocal = V(.15 * sg, ah + liftL + heel * .6, .24 + stepL * .13 * spdN + lunge);
    const rfLocal = V(-.17 * sg, ah + liftR + heel * 1.4 + (m ? .03 * hipAmt : 0), -.19 + stepR * .13 * spdN - (m ? .03 * hipAmt : 0));
    const lf = root.localToWorld(lfLocal.clone()), rf = root.localToWorld(rfLocal.clone());
    const polePt = V(0, .1, 1).applyQuaternion(root.quaternion);
    const leadL = sg > 0;
    let tL = leadL ? lf : rf, tR = leadL ? rf : lf, poleL = polePt, poleR = polePt, kickT = null;
    if (kick) {
      const isL = m.leg === 'L', rest = isL ? (leadL ? lfLocal : rfLocal) : (leadL ? rfLocal : lfLocal);
      const s = (isL ? 1 : -1) * sg, z = this.reachZ || .8, q = aAmt, arc = Math.sin(Math.min(1, q) * Math.PI);
      const kl = V(rest.x + (-s * .02 - rest.x) * q + s * .38 * arc, rest.y + (m.h - .06 - rest.y) * Math.min(1, q * 1.35), rest.z + (z - rest.z) * q);
      kickT = root.localToWorld(kl);
      const pole = V(s * .8, .35, .7).applyQuaternion(root.quaternion);
      if (isL) { tL = kickT; poleL = pole; } else { tR = kickT; poleR = pole; }
    }
    ik2(B.L_Thigh, B.L_Calf, B.L_Foot, ...this.len.LL, tL, poleL);
    ik2(B.R_Thigh, B.R_Calf, B.R_Foot, ...this.len.RL, tR, poleR);
    // pieds à plat dans la direction de la garde
    const toeOf = (foot, toe, ankleW, dirLocal) => {
      const t = ankleW.clone().add(dirLocal.applyQuaternion(root.quaternion).multiplyScalar(.2)); t.y = rp.y + .025; aim(foot, toe, t); level(foot, toe, foot === B.L_Foot ? this.fu.L : this.fu.R);
    };
    if (B.L_Toe0 && B.R_Toe0) {
      const kL = kick && m.leg === 'L', kR = kick && m.leg === 'R';
      if (kick) { const fb = kL ? B.L_Foot : B.R_Foot, tb = kL ? B.L_Toe0 : B.R_Toe0; aim(fb, tb, kickT.clone().addScaledVector(fwd, .2).add(V(0, .06, 0))); }
      if (!kL) toeOf(B.L_Foot, B.L_Toe0, leadL ? lf : rf, leadL ? V(-.35 * sg, 0, 1).normalize() : V(.85 * sg, 0, .5).normalize());
      if (!kR) toeOf(B.R_Foot, B.R_Toe0, leadL ? rf : lf, leadL ? V(.85 * sg, 0, .5).normalize() : V(-.35 * sg, 0, 1).normalize());
    }
    // --- bras : cibles lissées => trajectoires fluides, jamais de téléportation ---
    const tgt = {L: this.guardPos('L'), R: this.guardPos('R')};
    const gs = this.sGuard;
    tgt.L.lerp(V(.09, 1.55, .34), gs); tgt.R.lerp(V(-.09, 1.53, .32), gs);
    tgt.L.y += bounce * .012; tgt.R.y += bounce * .012 + .008; tgt.L.x += Math.sin(T * 2.6) * .01;
    if (this.stun > 0 || lv > .3) { tgt.L.y -= .12 * lv; tgt.R.y -= .15 * lv; tgt.L.z -= .08 * lv; tgt.R.z -= .08 * lv; } // les mains tombent quand on est touché
    if (m && m.hand) {
      const a = aAmt, z = Math.min(this.reachZ || .9, 1.0), s = m.hand, gp = tgt[s];
      if (this.a === 'jab') gp.lerp(V(.07, 1.54, z), a);
      else if (this.a === 'cross') gp.lerp(V(-.01, 1.51, z), a);
      else if (this.a === 'hook') { gp.lerp(V(-.07, 1.53, z * .78), a); gp.x += .52 * Math.sin(a * Math.PI) * (1 - a * .25); }
      else if (this.a === 'body') { gp.lerp(V(-.06, 1.12, z * .82), a); gp.x += .3 * Math.sin(a * Math.PI) * (1 - a * .3); }
      else if (this.a === 'elbow') { gp.lerp(V(-.03, 1.5, .3), a); gp.y -= .12 * Math.sin(a * Math.PI); }
      else if (this.a === 'upper') { gp.lerp(V(-.02, 1.64, z * .84), a); gp.y -= .5 * Math.sin(a * Math.PI) * (1 - a * .4); }
      // la main arrière se recolle au menton pendant que l'autre frappe
      const other = tgt[s === 'L' ? 'R' : 'L']; other.lerp(V(s === 'L' ? -.1 : .1, 1.55, .3), .5 * a);
    }
    this.hs = this.hs || {L: tgt.L.clone(), R: tgt.R.clone()};
    const ks = 1 - Math.exp(-dt * (m ? 38 : 16));
    this.hs.L.lerp(tgt.L, ks); this.hs.R.lerp(tgt.R, ks);
    const pL = V(.55 * sg, -1, -.15).applyQuaternion(root.quaternion), pR = V(-.55 * sg, -1, -.15).applyQuaternion(root.quaternion);
    const hL = root.localToWorld(V(this.hs.L.x * sg, this.hs.L.y - crouch * .0, this.hs.L.z));
    const hR = root.localToWorld(V(this.hs.R.x * sg, this.hs.R.y, this.hs.R.z));
    if (this.a === 'elbow') pR.lerp(V(-.15 * sg, .55, 1).applyQuaternion(root.quaternion).normalize(), aAmt);
    ik2(B.L_UpperArm, B.L_Forearm, B.L_Hand, ...this.len.L, hL, pL);
    ik2(B.R_UpperArm, B.R_Forearm, B.R_Hand, ...this.len.R, hR, pR);
  }
}
