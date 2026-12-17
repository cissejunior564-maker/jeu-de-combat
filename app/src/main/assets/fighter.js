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
export function loadSource(id) {
  if (!srcCache[id]) srcCache[id] = new Promise((res, rej) => fbx.load('av/' + id + '.fbx', res, undefined, rej));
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
  jab:   {hand: 'L', dur: .36, peak: .36, reach: 1.12, dmg: 4,  stam: 5,  twist: -.14, lunge: .22},
  cross: {hand: 'R', dur: .50, peak: .38, reach: 1.18, dmg: 7,  stam: 9,  twist: .55,  lunge: .26},
  hook:  {hand: 'L', dur: .60, peak: .42, reach: 1.02, dmg: 9,  stam: 12, twist: -.65, lunge: .2},
  upper: {hand: 'R', dur: .66, peak: .45, reach: .96,  dmg: 11, stam: 14, twist: .5,   lunge: .16},
};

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
        if (m.name.endsWith('body')) return new THREE.MeshStandardMaterial({map: tex(`av/${id}_body.jpg`, true, 8), normalMap: tex(`av/${id}_bodyn.jpg`), roughness: .7});
        if (m.name.endsWith('head')) return new THREE.MeshStandardMaterial({map: tex(`av/${id}_head.jpg`, true, 8), normalMap: tex(`av/${id}_headn.jpg`), roughness: .5});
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
    this.restPelvisY = wp(B.Pelvis).y;
    this.addGloves(o.glove || 0xcc1111);
    if (o.band) this.addBand(o.band);
    if (o.belt) this.addBelt(o.belt);
    // état de combat
    Object.assign(this, {x: 0, z: 0, hp: 100, maxHp: 100, st: 100, maxSt: 100, a: null, t: 0, hit: false, next: null, stun: 0, guard: false, dodge: 0, dodgeCd: 0,
      down: 0, fall: 0, kd: 0, pts: 0, move: 0, phase: Math.random() * 6, lean: 0, shake: 0, face: 0, blocked: 0});
  }
  addGloves(color) {
    const B = this.B;
    for (const s of ['L', 'R']) {
      const hand = B[s + '_Hand'], fin = B[s + '_Finger2'] || B[s + '_Finger1'];
      const hp = hand.getWorldPosition(new THREE.Vector3()), fp = fin.getWorldPosition(new THREE.Vector3());
      const c = hp.clone().lerp(fp, .62);
      const g = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshStandardMaterial({color, roughness: .35, metalness: .15}));
      g.scale.set(8.5, 9.5, 11); g.castShadow = true;
      hand.add(g); g.position.copy(hand.worldToLocal(c));
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 4, 16), new THREE.MeshStandardMaterial({color: 0xf2f2f2, roughness: .6}));
      hand.add(cuff); cuff.position.copy(hand.worldToLocal(hp.clone().lerp(fp, .1)));
      cuff.lookAt(hand.localToWorld(g.position.clone()));
      this['glove' + s] = g;
    }
  }
  addBand(color) {
    const h = this.B.Head, w = h.getWorldPosition(new THREE.Vector3());
    const m = new THREE.Mesh(new THREE.TorusGeometry(8.2, 1.1, 8, 28), new THREE.MeshStandardMaterial({color, roughness: .5}));
    h.add(m); const p = h.worldToLocal(w.clone().add(new THREE.Vector3(0, 0.095, 0.0))); m.position.copy(p);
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
  guardPos(s) { return s === 'L' ? V(.16, 1.50, .40) : V(-.14, 1.46, .30); }
  pose(dt, foe) {
    const B = this.B, root = this.root;
    for (const [b, q] of this.rest) b.quaternion.copy(q);
    this.phase += dt * (this.move ? 9 : 3);
    const bob = Math.sin(this.phase) * (this.move ? .018 : .01);
    const crouch = .07 + bob + (this.guard ? .03 : 0);
    this.model.position.y = -crouch;
    root.updateMatrixWorld(true);
    const up = root.localToWorld(V(0, 1, 0)).sub(root.position).normalize();
    const right = root.localToWorld(V(1, 0, 0)).sub(root.position).normalize();
    let yaw = -.5, lean = 0; const m = this.a ? MOVES[this.a] : null;
    let aAmt = 0;
    if (m) {
      const p = this.t / m.dur; aAmt = p < m.peak ? ease(p / m.peak) : 1 - ease((p - m.peak) / (1 - m.peak));
      yaw += m.twist * aAmt; lean += .05 * aAmt;
    }
    if (this.guard) yaw -= .1;
    lean += -this.lean; // en arrière = négatif sur l'axe X
    const side = this.sL;
    const yawW = side > 0 ? yaw : -yaw;
    rotWorld(B.Pelvis, up, yawW * .3);
    rotWorld(B.Spine, up, yawW * .25); rotWorld(B.Spine1, up, yawW * .25); rotWorld(B.Spine2, up, yawW * .2);
    rotWorld(B.Spine, right, lean * .35); rotWorld(B.Spine1, right, lean * .35); rotWorld(B.Spine2, right, lean * .3);
    rotWorld(B.Head, up, -yawW * .55);
    // jambes
    const sw = this.move ? Math.sin(this.phase) * .13 : 0, ah = this.ankleH;
    const lf = this.W(.16 * side, ah, .24 + sw + (m && m.hand === 'L' ? .1 * aAmt : 0));
    const rf = this.W(-.17 * side, ah, -.20 - sw);
    const pole = this.W(0, .15, 1).sub(root.position);
    ik2(B.L_Thigh, B.L_Calf, B.L_Foot, ...this.len.LL, side > 0 ? lf : rf, pole);
    ik2(B.R_Thigh, B.R_Calf, B.R_Foot, ...this.len.RL, side > 0 ? rf : lf, pole);
    // bras
    const tgt = {L: this.guardPos('L'), R: this.guardPos('R')};
    if (this.guard) { tgt.L.set(.10, 1.56, .36); tgt.R.set(-.10, 1.54, .34); }
    if (m) {
      const a = aAmt, z = Math.min(this.reachZ || .9, 1.0), s = m.hand;
      const g = tgt[s];
      if (this.a === 'jab') g.lerp(V(.06, 1.53, z), a);
      else if (this.a === 'cross') g.lerp(V(-.02, 1.50, z), a);
      else if (this.a === 'hook') { g.lerp(V(-.05, 1.52, z * .8), a); g.x += .5 * Math.sin(a * Math.PI); }
      else if (this.a === 'upper') { g.lerp(V(-.02, 1.62, z * .85), a); g.y -= .5 * Math.sin(a * Math.PI) * (1 - a * .4); }
    }
    const pL = this.W(.5 * side, -1, -.1).sub(root.position), pR = this.W(-.5 * side, -1, -.1).sub(root.position);
    const hL = this.W(tgt.L.x * side, tgt.L.y, tgt.L.z), hR = this.W(tgt.R.x * side, tgt.R.y, tgt.R.z);
    ik2(B.L_UpperArm, B.L_Forearm, B.L_Hand, ...this.len.L, hL, pL);
    ik2(B.R_UpperArm, B.R_Forearm, B.R_Hand, ...this.len.R, hR, pR);
  }
}
