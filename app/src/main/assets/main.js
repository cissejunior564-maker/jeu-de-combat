import * as THREE from './lib/three.module.js';
import {Fighter, MOVES, AVATARS, loadList, loadSource, freeTextures} from './fighter.js';
import * as Snd from './audio.js';
import * as UI from './career.js';

const $ = id => document.getElementById(id);
const R = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
document.body.prepend(R.domElement);
R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .8;
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
const S = new THREE.Scene(); S.background = new THREE.Color(0x0a0707); S.fog = new THREE.Fog(0x0a0707, 22, 62);
const C = new THREE.PerspectiveCamera(36, 1, .1, 120);
export const cfg = {hd: true};
function size() { R.setPixelRatio(cfg.hd ? Math.min(devicePixelRatio, 2.5) : 1); R.setSize(innerWidth, innerHeight); C.aspect = innerWidth / innerHeight; C.updateProjectionMatrix(); }
addEventListener('resize', size); size();
export function toggleHD() { cfg.hd = !cfg.hd; size(); return cfg.hd; }

// ---------- décor : ring de boxe thaï ----------
function lai(g, x, y, w, h, c1, c2) { // motif losange doré
  g.fillStyle = c1; g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w, y + h / 2); g.lineTo(x + w / 2, y + h); g.lineTo(x, y + h / 2); g.closePath(); g.fill();
  g.fillStyle = c2; const k = .3; g.beginPath(); g.moveTo(x + w / 2, y + h * k); g.lineTo(x + w * (1 - k), y + h / 2); g.lineTo(x + w / 2, y + h * (1 - k)); g.lineTo(x + w * k, y + h / 2); g.closePath(); g.fill();
}
function bannerTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 192; const g = c.getContext('2d');
  g.fillStyle = '#9c0f14'; g.fillRect(0, 0, 1024, 192);
  const gr = g.createLinearGradient(0, 0, 0, 192); gr.addColorStop(0, '#0000'); gr.addColorStop(1, '#00000066'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 192);
  for (let x = 0; x < 1024; x += 32) { lai(g, x, 6, 32, 32, '#e8b830', '#9c0f14'); lai(g, x, 154, 32, 32, '#e8b830', '#9c0f14'); }
  g.fillStyle = '#e8b830'; g.fillRect(0, 44, 1024, 4); g.fillRect(0, 144, 1024, 4);
  g.font = '900 78px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = '#4a0507';
  for (const [x, t] of [[256, 'MUAY THAI'], [768, 'MUAY THAI']]) { g.strokeText(t, x, 97); g.fillStyle = '#fff3d0'; g.fillText(t, x, 97); }
  g.fillStyle = '#e8b830'; for (const x of [512, 0, 1024]) lai(g, x - 18, 78, 36, 36, '#e8b830', '#9c0f14');
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; return t;
}
function ringTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  g.fillStyle = '#9a958a'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${90 + Math.random() * 60|0},${80 + Math.random() * 50|0},70,.05)`; g.fillRect(Math.random() * 1024, Math.random() * 1024, 2 + Math.random() * 6, 1 + Math.random() * 2); }
  const gr = g.createRadialGradient(512, 512, 80, 512, 512, 620); gr.addColorStop(0, '#ffffff30'); gr.addColorStop(1, '#00000055'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = '#a8141a'; g.lineWidth = 36; g.strokeRect(36, 36, 952, 952);
  g.strokeStyle = '#e8b830'; g.lineWidth = 6; g.strokeRect(62, 62, 900, 900);
  g.strokeStyle = '#b3151b'; g.lineWidth = 12; g.beginPath(); g.arc(512, 512, 330, 0, 7); g.stroke(); g.lineWidth = 5; g.beginPath(); g.arc(512, 512, 300, 0, 7); g.stroke();
  g.save(); g.translate(512, 512); g.rotate(-Math.PI / 2);
  g.fillStyle = '#1a1512'; g.font = '900 170px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.globalAlpha = .88; g.fillText('MUAY', 0, -85); g.fillText('THAI', 0, 85); g.restore();
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
}
const mat = (c, r = .6, m = 0) => new THREE.MeshStandardMaterial({color: c, roughness: r, metalness: m, envMapIntensity: .2});
const apron = new THREE.Mesh(new THREE.BoxGeometry(7.6, .6, 7.6), [mat(0x111218), mat(0x111218), new THREE.MeshStandardMaterial({map: ringTexture(), roughness: .85}), mat(0x111218), mat(0x111218), mat(0x111218)]);
apron.position.y = -.3; apron.receiveShadow = true; S.add(apron);
const bt = bannerTexture(); bt.repeat.set(2, 1);
const skirt = new THREE.Mesh(new THREE.BoxGeometry(7.7, 1.2, 7.7), new THREE.MeshStandardMaterial({map: bt, roughness: .7})); skirt.position.y = -1.2; S.add(skirt);
const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 48), mat(0x14100e, .95)); floor.rotation.x = -Math.PI / 2; floor.position.y = -1.8; S.add(floor);
{ // barrière de bord de ring avec panneaux
  const bt2 = bannerTexture(); bt2.repeat.set(5, 1);
  const hw = 5.7;
  for (const [x, z, ry] of [[0, -hw, 0], [0, hw, Math.PI], [-hw, 0, Math.PI / 2], [hw, 0, -Math.PI / 2]]) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, 1.3), new THREE.MeshBasicMaterial({map: bt2, color: 0xcccccc})); b.position.set(x, -1.15, z); b.rotation.y = ry; S.add(b);
  }
}
const RING = 3.3;
for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, 1.45, 14), mat(0x222, .4, .6)); p.position.set(sx * RING, .72, sz * RING); p.castShadow = true; S.add(p);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(.26, .62, .26), mat(sx * sz > 0 ? 0xc01018 : 0x1a40c0)); pad.position.set(sx * RING, .62, sz * RING); S.add(pad);
}
const ropeCols = [0x1a40c0, 0xf4f4f4, 0xd01018];
const ropeSides = [];
[.45, .85, 1.25].forEach((y, i) => {
  for (const sgn of [-1, 1]) {
    const rx = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, RING * 2, 8), mat(ropeCols[i], .4)); rx.rotation.z = Math.PI / 2; rx.position.set(0, y, sgn * RING); S.add(rx); ropeSides.push([rx, 0, sgn]);
    const rz = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, RING * 2, 8), mat(ropeCols[i], .4)); rz.rotation.x = Math.PI / 2; rz.position.set(sgn * RING, y, 0); S.add(rz); ropeSides.push([rz, sgn, 0]);
  }
});
// public : tribunes en gradins tout autour, ~2000 spectateurs
const crowdU = {t: {value: 0}};
{
  const rows = 12, pts = [];
  const shirts = ['#c0392b', '#1a1a1a', '#e8e8e8', '#2c5aa0', '#d4a017', '#2e8b57', '#8e44ad', '#e67e22', '#666', '#a52a2a', '#1e1e5a', '#f2f2f2'];
  const skins = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#5a3825', '#ffdbac', '#d9a066'];
  const stepM = new THREE.MeshLambertMaterial({color: 0x1b1614});
  for (let side = 0; side < 4; side++) for (let r = 0; r < rows; r++) {
    const off = 6.5 + r * .85, y = -1.8 + .42 + r * .52, ry = [0, Math.PI, Math.PI / 2, -Math.PI / 2][side];
    const half = side < 2 ? off : off - .5, n = Math.floor(half * 2 / .56);
    const step = new THREE.Mesh(new THREE.BoxGeometry(half * 2, y + 1.8, .85), stepM);
    const pos = (u, o) => side === 0 ? [u, -o] : side === 1 ? [u, o] : side === 2 ? [-o, u] : [o, u];
    const sp = pos(0, off + .1); step.position.set(sp[0], (y - 1.8) / 2 - .0, sp[1]); step.position.y = -1.8 + (y + 1.8) / 2 - .42; step.rotation.y = side < 2 ? 0 : Math.PI / 2; S.add(step);
    for (let i = 0; i < n; i++) {
      const u = -half + (i + .5 + (Math.random() - .5) * .3) * (half * 2 / n), pp = pos(u, off + (Math.random() - .5) * .15);
      pts.push({x: pp[0], z: pp[1], y: y + Math.random() * .04, ry: ry + (Math.random() - .5) * .5, s: .9 + Math.random() * .2, shirt: shirts[Math.random() * shirts.length | 0], skin: skins[Math.random() * skins.length | 0]});
    }
  }
  const N = pts.length, col = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const bodyG = new THREE.CapsuleGeometry(.2, .3, 3, 8), headG = new THREE.SphereGeometry(.125, 10, 8);
  const mk = (geo) => {
    const mt = new THREE.MeshLambertMaterial({color: 0xffffff});
    mt.onBeforeCompile = sh => {
      sh.uniforms.uT = crowdU.t;
      sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float ph = instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 1.7;
        float act = step(.55, fract(ph * 7.31));
        transformed.y += max(0., sin(uT * 4. + ph * 5.)) * .07 * act;`);
    };
    return new THREE.InstancedMesh(geo, mt, N);
  };
  const bi = mk(bodyG), hi = mk(headG);
  pts.forEach((p, i) => {
    q.setFromAxisAngle(up, p.ry); sc.setScalar(p.s);
    ps.set(p.x, p.y + .38 * p.s, p.z); m4.compose(ps, q, sc); bi.setMatrixAt(i, m4); col.set(p.shirt).offsetHSL(0, 0, (Math.random() - .5) * .1 - .04).convertSRGBToLinear().multiplyScalar(.45); bi.setColorAt(i, col);
    ps.set(p.x, p.y + .86 * p.s, p.z); m4.compose(ps, q, sc); hi.setMatrixAt(i, m4); col.set(p.skin).offsetHSL(0, 0, (Math.random() - .5) * .06).convertSRGBToLinear().multiplyScalar(.45); hi.setColorAt(i, col);
  });
  S.add(bi, hi);
  const NP = 140, ph = new THREE.InstancedMesh(new THREE.PlaneGeometry(.1, .17), new THREE.MeshBasicMaterial({color: 0xcfe2ff}), NP);
  for (let i = 0; i < NP; i++) { const p = pts[Math.random() * N | 0]; q.setFromAxisAngle(up, p.ry); ps.set(p.x, p.y + 1.16, p.z); m4.compose(ps, q, sc.setScalar(1)); ph.setMatrixAt(i, m4); }
  S.add(ph);
  // mur de fond + projecteurs
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 14, 32, 1, true), new THREE.MeshBasicMaterial({color: 0x1a0d0c, side: THREE.BackSide})); wall.position.y = 4; S.add(wall);
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, b = new THREE.Mesh(new THREE.SphereGeometry(.28, 10, 8), new THREE.MeshBasicMaterial({color: 0xfff1cc})); b.position.set(Math.cos(a) * 5.5, 9, Math.sin(a) * 5.5); S.add(b); }
  const trus = new THREE.Mesh(new THREE.TorusGeometry(5.5, .08, 6, 40), mat(0x333, .4, .6)); trus.rotation.x = Math.PI / 2; trus.position.y = 9.1; S.add(trus);
}
{ // environnement procédural (reflets doux sur la peau)
  const es = new THREE.Scene(), pm = new THREE.PMREMGenerator(R);
  es.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), new THREE.MeshBasicMaterial({color: 0x30201a, side: THREE.BackSide})));
  for (const [x, y, z, w, h, c] of [[0, 14, 0, 14, .5, 0xfff0dc], [-12, 5, 6, .5, 7, 0xffa070], [12, 5, -6, .5, 7, 0xffd8a0], [0, 3, 14, 12, 2, 0x806050]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w > 1 && h < 1 ? 14 : 3), new THREE.MeshBasicMaterial({color: new THREE.Color(c).multiplyScalar(6)})); m.position.set(x, y, z); es.add(m); }
  S.environment = pm.fromScene(es, .03).texture; pm.dispose();
}
S.add(new THREE.HemisphereLight(0xffe0c0, 0x2a1810, .32));
const dl = new THREE.DirectionalLight(0xffd9b0, .2); dl.position.set(3, 9, 6); S.add(dl);
const spot = new THREE.SpotLight(0xfff0dc, 1.7, 40, .62, .45, 1.2); spot.position.set(0, 11, 0); spot.castShadow = true;
spot.shadow.mapSize.set(2048, 2048); spot.shadow.bias = -.0004; spot.target.position.set(0, 0, 0); S.add(spot, spot.target);
const rim1 = new THREE.PointLight(0xff3a1a, 6, 14); rim1.position.set(-5, 3.2, -4); S.add(rim1);
const rim2 = new THREE.PointLight(0xffb040, 6, 14); rim2.position.set(5, 3.2, 4); S.add(rim2);

// ---------- combat ----------
const K = {};
let G = null; // combat en cours
const msg = $('msg');
function say(t, sub, ms) { msg.innerHTML = t ? t + (sub ? `<small>${sub}</small>` : '') : ''; clearTimeout(say.i); if (ms) say.i = setTimeout(() => msg.innerHTML = '', ms); }

const FACE = ['jab', 'cross', 'hook', 'cross', 'upper'], stick = {x: 0, y: 0};
function press(k) {
  K[k] = true; if (!G) return; const f = G.F[0];
  if (G.downF === f) { G.downCount += .3; return; }
  if (k === 'face') { f.fc = (G.t0 - f.fcT < 1.1 ? f.fc + 1 : 0); f.fcT = G.t0; attack(f, FACE[f.fc % FACE.length]); }
  else if (MOVES[k]) attack(f, k);
  else if (k === 'dodge') dodge(f);
  else if (k === 'dash') dash(f, stick.x < -.3 || K.left ? -1 : 1);
}
function release(k) { K[k] = false; }
document.querySelectorAll('[data-k]').forEach(b => {
  const k = b.dataset.k, off = () => { release(k); b.classList.remove('on'); };
  b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); b.classList.add('on'); press(k); });
  b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off);
});
{ // joystick
  const joy = $('joy'), knob = $('knob'); let sid = null;
  const mv = e => { const r = joy.getBoundingClientRect(); let dx = (e.clientX - r.left - r.width / 2) / (r.width / 2), dy = (e.clientY - r.top - r.height / 2) / (r.height / 2); const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } stick.x = dx; stick.y = dy; knob.style.transform = `translate(${dx * 36}px,${dy * 36}px)`; };
  const end = e => { if (e.pointerId !== sid) return; sid = null; stick.x = stick.y = 0; knob.style.transform = ''; };
  joy.addEventListener('pointerdown', e => { sid = e.pointerId; joy.setPointerCapture(e.pointerId); mv(e); });
  joy.addEventListener('pointermove', e => { if (e.pointerId === sid) mv(e); });
  joy.addEventListener('pointerup', end); joy.addEventListener('pointercancel', end);
}
const KEYMAP = {ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down', j: 'face', k: 'body', l: 'elbow', u: 'lkick', i: 'rkick', ' ': 'dash', e: 'dodge', q: 'guard', Shift: 'guard'};
addEventListener('keydown', e => { const k = KEYMAP[e.key]; if (k && !e.repeat) press(k); });
addEventListener('keyup', e => { const k = KEYMAP[e.key]; if (k) release(k); });
let camNear = false; $('cam').onclick = () => { camNear = !camNear; };
$('pause').onclick = () => { if (G) { G.paused = !G.paused; say(G.paused ? 'PAUSE' : '', G.paused ? '<span style="pointer-events:auto" id="quit">Abandonner le combat</span>' : ''); const q = $('quit'); if (q) q.onclick = () => endFight('quit'); } };

const stat = (f, k) => (f.o.stats[k] || 1) + (f.o.bonus && f.o.bonus[k] || 0);
function setupStats(f) {
  const e = stat(f, 'endurance');
  f.maxHp = 80 + e * 6 + stat(f, 'defense') * 2; f.hp = f.maxHp; f.maxSt = 70 + e * 6; f.st = f.maxSt;
  f.spd = .85 + stat(f, 'vitesse') * .035; f.pw = .78 + stat(f, 'force') * .075;
}
function speedOf(f) { return f.spd * (f.st < 20 ? .8 : 1); }
function attack(f, k) {
  if (!G || G.over || G.paused || G.downF || !G.started || f.stun > 0 || f.down > 0 || f.guard || f.dodge > 0) return;
  if (f.a) { if (f.t / MOVES[f.a].dur > .45) f.next = k; return; }
  f.a = k; f.t = 0; f.hit = false; f.next = null; f.st = Math.max(0, f.st - MOVES[k].stam);
}
function dodge(f) {
  if (!G || G.over || f.dodgeCd > 0 || f.stun > 0 || f.down > 0 || f.a || f.st < 8) return;
  f.dodge = .38; f.dodgeCd = .9; f.st -= 8; f.dodgeDir = f.ai ? (Math.random() < .5 ? -1 : 1) : (K.up || stick.y < -.3 ? -1 : 1); Snd.whoosh();
}
function dash(f, dir) {
  if (!G || G.over || !G.started || f.dashCd > 0 || f.stun > 0 || f.down > 0 || f.a || f.st < 6) return;
  f.dash = .22; f.dashCd = .75; f.dashDir = dir; f.st -= 6; Snd.whoosh();
}
function vec(f, o) { return {dx: o.x - f.x, dz: o.z - f.z, d: Math.hypot(o.x - f.x, o.z - f.z)}; }

function resolveHit(f, o) {
  const m = MOVES[f.a], {d} = vec(f, o);
  if (d > m.reach + f.lunge) { Snd.whoosh(); f.combo = 0; return; }
  if (o.down > 0) return;
  if (o.dodge > 0) { Snd.whoosh(); say(f === G.F[0] ? '' : 'ESQUIVE !', '', 500); f.st = Math.max(0, f.st - 4); return; }
  const stF = f.st < 15 ? .6 : f.st < 35 ? .85 : 1, defO = 1 - stat(o, 'defense') * .03;
  let dmg = m.dmg * f.pw * stF * defO * (.9 + Math.random() * .2);
  const blocked = o.guard && !o.a;
  if (blocked) {
    const pen = m.pen || 0; dmg *= .12 + pen; o.blocked = .22 + pen * .3; o.st = Math.max(0, o.st - m.dmg * (.9 + pen)); f.combo = 0; Snd.thud(.4 + pen * .5);
    o.knock = {x: .1, z: .1}; if (pen > .3) { o.x += (o.x - f.x) / (d || 1) * .1; o.z += (o.z - f.z) / (d || 1) * .1; }
  } else {
    if (o.a) dmg *= 1.25; // contre
    o.stun = .26 + m.dmg * .012 + (m.kind === 'kick' ? .08 : 0); o.reactMv = f.a; o.a = null; o.lean = 1; f.pts += dmg; f.combo = (f.combo || 0) + 1;
    Snd.thud(Math.min(1, dmg / 10)); G.shake = Math.min(.14, dmg * .013 * (m.kind === 'kick' ? 1.3 : 1)); if (navigator.vibrate) navigator.vibrate(f === G.F[0] ? 25 : 45);
    if (f.combo >= 3) say(f === G.F[0] ? `COMBO x${f.combo}` : '', '', 500);
    G.flash(o, f.a);
  }
  o.hp = Math.max(0, o.hp - dmg);
  const push = blocked ? .06 : .16; const nx = (o.x - f.x) / (d || 1), nz = (o.z - f.z) / (d || 1); o.x += nx * push; o.z += nz * push;
  if (o.hp <= 0 && o.down <= 0) knockdown(o);
}
function knockdown(o) {
  o.kd++; o.down = 1e-3; o.a = null; o.next = null; o.guard = false; G.downCount = 0; Snd.thud(1);
  if (o.kd >= 3 || o.forceKO) { G.ko = true; }
  G.downF = o;
}
function endRound() {
  G.round++; G.t = G.roundTime; G.breakT = 0;
  if (G.round > G.rounds) return decision();
  say(`ROUND ${G.round}`, '', 1400); Snd.bell(1);
  G.F.forEach(f => { f.hp = Math.min(f.maxHp, f.hp + f.maxHp * .12); f.st = f.maxSt; });
}
function decision() {
  const a = G.F[0].pts, b = G.F[1].pts;
  endFight(Math.abs(a - b) < 2 ? 'draw' : a > b ? 'win-pts' : 'lose-pts');
}
function endFight(res) {
  if (!G || G.over) return; G.over = true; G.res = res; Snd.bell(3);
  const win = res.startsWith('win'), t = {ko_w: 'K.O. !', 'win-pts': 'VICTOIRE', 'lose-pts': 'DÉFAITE', draw: 'ÉGALITÉ', quit: 'ABANDON', lose_ko: 'K.O.', win_ko: 'K.O. !'}[res] || (win ? 'VICTOIRE' : 'DÉFAITE');
  say(t, res === 'win-pts' || res === 'lose-pts' ? 'Décision des juges' : '');
  const cb = G.onEnd; G.onEnd = null;
  setTimeout(() => { $('hud').style.display = 'none'; say(''); const g = G; G = null; cleanup(g); cb && cb(res, g.F[0].pts, g.F[1].pts); }, 2600);
}
function cleanup(g) { g.F.forEach(f => { S.remove(f.root); f.dispose(); }); }

// ---------- IA ----------
function bot(f, o, dt) {
  const b = f.ai, lv = b.lv; vec(f, o);
  b.think -= dt; f.guard = false; f.mvx = 0; f.mvz = 0;
  if (f.stun > 0 || f.down > 0 || G.downF) return;
  const v = vec(f, o), gap = v.d;
  const threat = o.a && MOVES[o.a] && o.t / MOVES[o.a].dur < MOVES[o.a].peak + .1 && gap < MOVES[o.a].reach + .45;
  if (threat && !f.a && b.react <= 0) {
    b.react = .45; const r = Math.random();
    if (r < .22 + lv * .035) { f.guardT = .45 + Math.random() * .3; }
    else if (r < .3 + lv * .04) dodge(f);
    else if (r < .36 + lv * .04 && gap < 1) dash(f, -1);
  }
  b.react -= dt;
  if (f.guardT > 0) { f.guardT -= dt; if (!f.a) f.guard = true; }
  if (f.a) return;
  if (b.think <= 0) {
    b.think = Math.max(.18, .75 - lv * .05) * (.7 + Math.random() * .6);
    if (gap > 1.4) b.mode = 'in'; else if (gap < .74) b.mode = 'out';
    else {
      const r = Math.random();
      if (r < .45 + lv * .03) { b.mode = 'hit'; } else if (r < .75) { b.mode = 'circle'; b.dir = Math.random() < .5 ? -1 : 1; } else { b.mode = 'wait'; if (Math.random() < .35 + lv * .02) f.guardT = .6; }
    }
    if (b.mode === 'hit') {
      const near = ['elbow', 'body', 'hook', 'upper', 'jab', 'elbow'].filter(m => lv >= 3 || m !== 'elbow'),
        mid = ['jab', 'cross', 'hook', 'body', 'cross'].concat(lv >= 2 ? ['lkick', 'lkick'] : []),
        far = lv >= 2 ? ['lkick', 'rkick', 'jab', 'cross'].concat(lv >= 4 ? ['rkick'] : []) : ['jab', 'jab', 'cross'];
      const pick = g => g[Math.random() * g.length | 0];
      const n = 1 + (Math.random() < .25 + lv * .05 ? 1 : 0) + (lv > 4 && Math.random() < .3 ? 1 : 0);
      b.queue = [pick(gap < .88 ? near : gap < 1.12 ? mid : far)];
      for (let i = 1; i < n; i++) b.queue.push(pick(gap < 1 ? near : mid));
    }
  }
  const sp = 1.5 * f.spd;
  if (b.mode === 'in') { f.mvx = sp; if (gap > 1.9 && lv >= 3 && Math.random() < dt * .8) dash(f, 1); } else if (b.mode === 'out') { f.mvx = -sp * .8; } else if (b.mode === 'circle') { f.mvz = b.dir * sp * .7; }
  if (b.queue && b.queue.length && gap < MOVES[b.queue[0]].reach + .3 && f.st > 10) { attack(f, b.queue.shift()); }
}
function aiNext(f) { if (f.ai && f.ai.queue && f.ai.queue.length && f.a === null) attack(f, f.ai.queue.shift()); }

// ---------- boxeur de menu / aperçu ----------
let MF = null, camMode = 'menu', menuToken = 0;
const CAMS = {
  menu: {pos: [1.1, 1.5, 3.2], look: [-1.55, 1.25, -1.0], rot: Math.PI - .42},
  preview: {pos: [.2, 1.4, 3.5], look: [-.8, 1.12, 0], rot: .55},
  hub: {pos: [.2, 1.4, 3.5], look: [-.8, 1.12, 0], rot: .3},
};
const mcam = new THREE.Vector3(1.25, 1.55, 3.1), mlook = new THREE.Vector3(-.45, 1.3, -1.2);
export function setCamMode(m) { camMode = m; }
export async function setMenuBoxer(o) {
  if (MF && o && MF.o.avatar === o.avatar) { MF.setLook({glove: o.glove, trunks: o.trunks, band: o.band}); return; }
  const tk = ++menuToken;
  if (MF) { S.remove(MF.root); MF.dispose(); MF = null; }
  if (!o) return;
  const src = await loadSource(o.avatar); if (tk !== menuToken) return;
  freeTextures([o.avatar]);
  MF = new Fighter(src, o); MF.root.position.set(0, 0, 0); MF.guard = false; S.add(MF.root);
}
export function lookBoxer(o) { if (MF) MF.setLook(o); }

// ---------- boucle ----------
export async function startFight(opts, onEnd) {
  const load = $('load'); load.style.display = 'flex'; $('lt').textContent = 'Préparation du ring…'; $('lb').style.width = '10%';
  await setMenuBoxer(null); freeTextures([opts.p.avatar, opts.e.avatar]);
  const [sa, sb] = await Promise.all([loadSource(opts.p.avatar), loadSource(opts.e.avatar)]);
  $('lb').style.width = '70%';
  const p = new Fighter(sa, opts.p), e = new Fighter(sb, opts.e);
  [p, e].forEach(setupStats);
  p.x = -.7; p.z = 0; e.x = .7; e.z = 0; p.face = 0;
  e.ai = {lv: opts.e.level, think: 1, react: 0, mode: 'in', dir: 1, queue: []}; e.guardT = 0;
  S.add(p.root, e.root);
  $('n0').textContent = 'P1 // ' + opts.p.name; $('n1').textContent = 'CPU // ' + opts.e.name; $('pt0').style.backgroundImage = `url(av/${opts.p.avatar}_thumb.jpg)`; $('pt1').style.backgroundImage = `url(av/${opts.e.avatar}_thumb.jpg)`;
  G = {F: [p, e], rounds: opts.rounds || 3, round: 1, roundTime: opts.roundTime || 60, t: opts.roundTime || 60, over: false, paused: false, shake: 0, camAng: 0, onEnd, sparks: [], downCount: 0, t0: 0, started: false, cam: new THREE.Vector3(0, 2, 6), camT: new THREE.Vector3()};
  G.flash = (o, mv) => spawnSparks(o, mv);
  e.o.name = opts.e.name;
  load.style.display = 'none'; $('hud').style.display = 'block'; size();
  say('PRÊTS ?', '', 1200); Snd.bell(1);
  setTimeout(() => { if (G) { G.started = true; say('COMBATTEZ !', '', 900); } }, 1300);
  $('rd').textContent = 'ROUND 1 / ' + G.rounds;
}
function spawnSparks(o, mv) {
  const h = (MOVES[mv] && MOVES[mv].h) || 1.6; const pos = o.root.localToWorld(new THREE.Vector3(0, h, .25));
  for (let i = 0; i < 12; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(.025, 6, 4), new THREE.MeshBasicMaterial({color: 0xffc040}));
    s.position.copy(pos); s.v = new THREE.Vector3(Math.random() - .5, Math.random() * .8, Math.random() - .5).multiplyScalar(4.5); s.l = .35; S.add(s); G.sparks.push(s);
  }
}

const tmp = new THREE.Vector3();
let last = performance.now();
function update(dt) {
  if (!G) return;
  const g = G, [p, e] = g.F;
  if (g.paused) return;
  if (g.started && !g.over) {
    // contrôles joueur
    if (p.stun <= 0 && p.down <= 0) {
      p.guard = !!K.guard && !p.a && p.dodge <= 0;
      let ax = stick.x + (K.right ? 1 : 0) - (K.left ? 1 : 0), ay = stick.y + (K.down ? 1 : 0) - (K.up ? 1 : 0);
      ax = Math.max(-1, Math.min(1, Math.abs(ax) < .15 ? 0 : ax)); ay = Math.max(-1, Math.min(1, Math.abs(ay) < .2 ? 0 : ay));
      const sp = 1.7 * speedOf(p) * (p.a ? .35 : p.guard ? .6 : 1);
      p.mvx = ax > 0 ? ax * sp : ax * sp * .85; p.mvz = ay * sp * .8;
    }
    bot(e, p, dt);
    // chrono
    if (!g.downF) g.t -= dt;
    if (g.t <= 0) { if (g.round >= g.rounds) decision(); else { say('FIN DU ROUND', '', 1200); Snd.bell(2); endRound(); } }
    // décompte
    if (g.downF) {
      const f = g.downF; g.downCount += dt;
      if (f.down > 0) f.down += dt; f.fall = Math.min(1, f.fall + dt * 3);
      const n = Math.floor(g.downCount) + 1;
      if (n <= 10) say(String(n), f === p ? 'Relève-toi : tape sur les boutons' : '');
      if (g.ko || n > 10 && f.hp <= 0) { endFight(f === p ? 'lose_ko' : 'win_ko'); }
      else if (g.downCount > 3.2 - (f === p ? stat(p, 'endurance') * .05 : 0) || (f !== p && g.downCount > 2.6 + Math.random() * .01)) {
        f.down = 0; g.downF = null; f.hp = f.maxHp * (.25 + (f === p ? stat(p, 'endurance') * .02 : .1)); f.stun = .5; say('');
      }
    }
    if (p.hp <= 0 && !g.downF && !p.down) knockdown(p);
  }
  g.F.forEach((f, i) => {
    const o = g.F[1 - i];
    f.dash = Math.max(0, f.dash - dt); f.dashCd = Math.max(0, f.dashCd - dt); f.stun = Math.max(0, f.stun - dt); f.dodgeCd = Math.max(0, f.dodgeCd - dt); f.dodge = Math.max(0, f.dodge - dt); f.blocked = Math.max(0, f.blocked - dt);
    f.lean = Math.max(0, f.lean - dt * 3.5);
    if (f.down <= 0 && f.fall > 0) f.fall = Math.max(0, f.fall - dt * 2);
    if (!g.over || f.down) f.st = Math.min(f.maxSt, f.st + dt * (f.a ? 0 : 7 + stat(f, 'endurance') * .8) * (f.guard ? .5 : 1));
    // mouvement
    const v = vec(f, o), nx = v.dx / (v.d || 1), nz = v.dz / (v.d || 1);
    const mvx = f.dash > 0 ? f.dashDir * 4.6 : (f.mvx || 0), mvz = f.dash > 0 ? 0 : (f.mvz || 0);
    f.move = Math.abs(mvx) + Math.abs(mvz);
    if (f.down <= 0 && f.stun <= 0) {
      f.x += (nx * mvx + -nz * mvz) * dt; f.z += (nz * mvx + nx * mvz) * dt;
    }
    if (f.dodge > 0) { f.x += -nz * f.dodgeDir * 2.4 * dt; f.z += nx * f.dodgeDir * 2.4 * dt; }
    // attaque
    f.lunge = 0;
    if (f.a) {
      const m = MOVES[f.a]; f.t += dt * speedOf(f); const pr = f.t / m.dur;
      const am = pr < m.peak ? pr / m.peak : 1 - (pr - m.peak) / (1 - m.peak);
      f.lunge = m.lunge * Math.max(0, Math.sin(Math.min(1, am) * Math.PI / 2)) * (pr < m.peak ? 1 : am);
      const rz = m.rz || [.7, 1.0]; f.reachZ = Math.max(rz[0], Math.min(rz[1], v.d - (m.rzo || .18)));
      if (!f.hit && pr >= m.peak * (m.kind === 'kick' ? .97 : .93)) { f.hit = true; resolveHit(f, o); }
      if (pr >= 1) { f.a = null; if (f.next) { const n = f.next; f.next = null; attack(f, n); } else if (f.ai) aiNext(f); else f.combo = f.combo; }
    }
    // collisions
    const d2 = Math.hypot(o.x - f.x, o.z - f.z), minD = .72;
    if (d2 < minD && d2 > 0) { const k = (minD - d2) / 2; f.x -= (o.x - f.x) / d2 * k; f.z -= (o.z - f.z) / d2 * k; o.x += (o.x - f.x) / d2 * k; o.z += (o.z - f.z) / d2 * k; }
    f.x = Math.max(-RING + .45, Math.min(RING - .45, f.x)); f.z = Math.max(-RING + .45, Math.min(RING - .45, f.z));
  });
  // pose
  g.F.forEach((f, i) => {
    const o = g.F[1 - i], v = vec(f, o), ang = Math.atan2(v.dx, v.dz);
    const fx = Math.sin(ang) * f.lunge, fz = Math.cos(ang) * f.lunge;
    f.root.position.set(f.x + fx, 0, f.z + fz); f.root.rotation.y = ang;
    f.root.rotation.x = -f.fall * 1.45; f.root.position.y = f.fall * .22;
    if (f.shake > 0) f.shake -= dt;
    if (f.down <= 0) f.pose(dt, o); else { f.model.position.y = 0; }
  });
  // étincelles
  for (let i = g.sparks.length; i--;) { const s = g.sparks[i]; s.l -= dt; s.v.y -= 9 * dt; s.position.addScaledVector(s.v, dt); if (s.l <= 0) { S.remove(s); s.geometry.dispose(); s.material.dispose(); g.sparks.splice(i, 1); } }
  // caméra
  const mid = tmp.set((p.x + e.x) / 2, 1.05, (p.z + e.z) / 2).clone();
  const ax = e.x - p.x, az = e.z - p.z, al = Math.hypot(ax, az) || 1;
  const sd = new THREE.Vector3(-az / al, 0, ax / al), dist = (camNear ? 3.0 : 4.1) + al * (camNear ? .5 : .65);
  const want = mid.clone().addScaledVector(sd, dist); want.y = camNear ? 1.55 : 2.1;
  g.cam.lerp(want, Math.min(1, dt * 4)); g.camT.lerp(mid, Math.min(1, dt * 6)); g.t0 += dt; crowdU.t.value = g.t0;
  C.position.copy(g.cam); if (g.shake > 0) { C.position.x += (Math.random() - .5) * g.shake; C.position.y += (Math.random() - .5) * g.shake; g.shake *= .85; }
  C.lookAt(g.camT);
  for (const [m, nx, nz] of ropeSides) m.visible = C.position.x * nx + C.position.z * nz < RING * .8;
  // HUD
  $('h0').style.width = (p.hp / p.maxHp * 100) + '%'; $('h1').style.width = (e.hp / e.maxHp * 100) + '%'; $('h0').classList.toggle('lo', p.hp / p.maxHp < .3); $('h1').classList.toggle('lo', e.hp / e.maxHp < .3);
  $('s0').style.width = (p.st / p.maxSt * 100) + '%'; $('s1').style.width = (e.st / e.maxSt * 100) + '%';
  $('tm').textContent = Math.max(0, Math.ceil(g.t)); $('rd').textContent = `ROUND ${Math.min(g.round, g.rounds)} / ${g.rounds}`;
}
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min((now - last) / 1000, .05); last = now;
  update(dt);
  if (!G) {
    ropeSides.forEach(r => r[0].visible = true); crowdU.t.value = now / 1000;
    const cm = CAMS[camMode] || CAMS.menu, k = Math.min(1, dt * 3);
    mcam.lerp(tmp.set(...cm.pos), k); mlook.lerp(new THREE.Vector3(...cm.look), k);
    C.position.copy(mcam); C.position.x += Math.sin(now / 5000) * .08; C.lookAt(mlook);
    if (MF) { MF.root.rotation.y += (cm.rot - MF.root.rotation.y) * k; MF.stun = 0; MF.pose(dt, MF); }
  }
  R.render(S, C);
}
requestAnimationFrame(loop);

window.onBack = () => UI.back && UI.back();
window.__dbg = {get G() { return G; }, K, S, C, R, startFight};

(async () => {
  await loadList();
  UI.init({startFight, toggleHD, cfg, AVATARS, loadSource, setMenuBoxer, setCamMode, lookBoxer});
})();
