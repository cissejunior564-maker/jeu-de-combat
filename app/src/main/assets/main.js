import * as THREE from './lib/three.module.js';
import {Fighter, MOVES, AVATARS, loadList, loadSource, freeTextures} from './fighter.js';
import * as Snd from './audio.js';
import * as UI from './career.js';

const $ = id => document.getElementById(id);
const R = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
document.body.prepend(R.domElement);
R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .95;
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
const S = new THREE.Scene(); S.background = new THREE.Color(0x04050a); S.fog = new THREE.Fog(0x04050a, 14, 36);
const C = new THREE.PerspectiveCamera(36, 1, .1, 80);
export const cfg = {hd: true};
function size() { R.setPixelRatio(cfg.hd ? Math.min(devicePixelRatio, 2.5) : 1); R.setSize(innerWidth, innerHeight); C.aspect = innerWidth / innerHeight; C.updateProjectionMatrix(); }
addEventListener('resize', size); size();
export function toggleHD() { cfg.hd = !cfg.hd; size(); return cfg.hd; }

// ---------- décor : ring ----------
function ringTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  g.fillStyle = '#1c3d8f'; g.fillRect(0, 0, 1024, 1024);
  const gr = g.createRadialGradient(512, 512, 60, 512, 512, 560); gr.addColorStop(0, '#ffffff22'); gr.addColorStop(1, '#00000066'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = '#ffffffcc'; g.lineWidth = 10; g.strokeRect(60, 60, 904, 904);
  g.fillStyle = '#ffffffd8'; g.font = '900 150px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.save(); g.translate(512, 512); g.fillText('BOXE', 0, -70); g.font = '900 90px system-ui,sans-serif'; g.fillText('CHAMPIONSHIP', 0, 50); g.restore();
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
}
const mat = (c, r = .6, m = 0) => new THREE.MeshStandardMaterial({color: c, roughness: r, metalness: m});
const apron = new THREE.Mesh(new THREE.BoxGeometry(7.6, .6, 7.6), [mat(0x111218), mat(0x111218), new THREE.MeshStandardMaterial({map: ringTexture(), roughness: .85}), mat(0x111218), mat(0x111218), mat(0x111218)]);
apron.position.y = -.3; apron.receiveShadow = true; S.add(apron);
const skirt = new THREE.Mesh(new THREE.BoxGeometry(7.7, 1.2, 7.7), mat(0xa01010, .8)); skirt.position.y = -1.2; S.add(skirt);
const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 48), mat(0x0a0b10, .95)); floor.rotation.x = -Math.PI / 2; floor.position.y = -1.8; S.add(floor);
const RING = 3.3;
for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, 1.45, 14), mat(0x222, .4, .6)); p.position.set(sx * RING, .72, sz * RING); p.castShadow = true; S.add(p);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(.24, .5, .24), mat(sx * sz > 0 ? 0xd01010 : 0x1040d0)); pad.position.set(sx * RING, .5, sz * RING); S.add(pad);
}
const ropeCols = [0xd01010, 0xf0f0f0, 0xd01010];
[.45, .85, 1.25].forEach((y, i) => {
  for (const sgn of [-1, 1]) {
    const rx = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, RING * 2, 8), mat(ropeCols[i], .4)); rx.rotation.z = Math.PI / 2; rx.position.set(0, y, sgn * RING); S.add(rx);
    const rz = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, RING * 2, 8), mat(ropeCols[i], .4)); rz.rotation.x = Math.PI / 2; rz.position.set(sgn * RING, y, 0); S.add(rz);
  }
});
// public (instances sombres + quelques écrans de téléphones)
{
  const N = 700, im = new THREE.InstancedMesh(new THREE.BoxGeometry(.5, .8, .4), new THREE.MeshBasicMaterial({color: 0xffffff}), N);
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const row = i % 7, a = (i / N) * Math.PI * 2 * 3.7 + row, r = 11 + row * 1.4;
    m4.makeTranslation(Math.cos(a) * r, -.4 + row * .55 + Math.random() * .1, Math.sin(a) * r); im.setMatrixAt(i, m4);
    col.setHSL(Math.random(), .2, .004 + Math.random() * .01); im.setColorAt(i, col);
  }
  S.add(im);
  const ph = new THREE.InstancedMesh(new THREE.PlaneGeometry(.12, .2), new THREE.MeshBasicMaterial({color: 0xbfd8ff}), 90);
  for (let i = 0; i < 90; i++) { const a = Math.random() * 6.28, r = 8.8 + Math.random() * 6; m4.makeRotationY(-a + Math.PI / 2); m4.setPosition(Math.cos(a) * r, .8 + Math.random() * 3, Math.sin(a) * r); ph.setMatrixAt(i, m4); }
  S.add(ph);
}
S.add(new THREE.HemisphereLight(0x8aa0d0, 0x20141a, .45));
const spot = new THREE.SpotLight(0xfff0dc, 3.8, 40, .62, .45, 1.2); spot.position.set(0, 11, 0); spot.castShadow = true;
spot.shadow.mapSize.set(2048, 2048); spot.shadow.bias = -.0004; spot.target.position.set(0, 0, 0); S.add(spot, spot.target);
const rim1 = new THREE.PointLight(0xff3a1a, 11, 14); rim1.position.set(-5, 3.2, -4); S.add(rim1);
const rim2 = new THREE.PointLight(0x2a6aff, 11, 14); rim2.position.set(5, 3.2, 4); S.add(rim2);

// ---------- combat ----------
const K = {};
let G = null; // combat en cours
const msg = $('msg');
function say(t, sub, ms) { msg.innerHTML = t ? t + (sub ? `<small>${sub}</small>` : '') : ''; clearTimeout(say.i); if (ms) say.i = setTimeout(() => msg.innerHTML = '', ms); }

document.querySelectorAll('[data-k]').forEach(b => {
  const k = b.dataset.k, off = () => { K[k] = false; b.classList.remove('on'); };
  b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); K[k] = true; b.classList.add('on'); if (MOVES[k] && G) attack(G.F[0], k); if (k === 'dodge' && G) dodge(G.F[0]); });
  b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off);
});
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
  f.dodge = .38; f.dodgeCd = .9; f.st -= 8; f.dodgeDir = f.ai ? (Math.random() < .5 ? -1 : 1) : (K.up ? -1 : 1); Snd.whoosh();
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
    dmg *= .12; o.blocked = .22; o.st = Math.max(0, o.st - m.dmg * .9); f.combo = 0; Snd.thud(.4);
    o.knock = {x: .1, z: .1};
  } else {
    if (o.a) dmg *= 1.25; // contre
    o.stun = .26 + m.dmg * .012; o.reactMv = f.a; o.a = null; o.lean = 1; f.pts += dmg; f.combo = (f.combo || 0) + 1;
    Snd.thud(Math.min(1, dmg / 10)); G.shake = Math.min(.12, dmg * .012); if (navigator.vibrate) navigator.vibrate(f === G.F[0] ? 25 : 45);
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
  }
  b.react -= dt;
  if (f.guardT > 0) { f.guardT -= dt; if (!f.a) f.guard = true; }
  if (f.a) return;
  if (b.think <= 0) {
    b.think = Math.max(.18, .75 - lv * .05) * (.7 + Math.random() * .6);
    if (gap > 1.25) b.mode = 'in'; else if (gap < .85) b.mode = 'out';
    else {
      const r = Math.random();
      if (r < .45 + lv * .03) { b.mode = 'hit'; } else if (r < .75) { b.mode = 'circle'; b.dir = Math.random() < .5 ? -1 : 1; } else { b.mode = 'wait'; if (Math.random() < .35 + lv * .02) f.guardT = .6; }
    }
    if (b.mode === 'hit') {
      const n = 1 + (Math.random() < .25 + lv * .05 ? 1 : 0) + (lv > 4 && Math.random() < .3 ? 1 : 0);
      const pool = ['jab', 'jab', 'cross', 'hook', 'upper'];
      b.queue = Array.from({length: n}, () => pool[Math.random() * pool.length | 0]);
    }
  }
  const sp = 1.5 * f.spd;
  if (b.mode === 'in') { f.mvx = sp; } else if (b.mode === 'out') { f.mvx = -sp * .8; } else if (b.mode === 'circle') { f.mvz = b.dir * sp * .7; }
  if (b.queue && b.queue.length && gap < 1.35 && f.st > 10) { attack(f, b.queue.shift()); }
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
  $('n0').textContent = opts.p.name; $('n1').textContent = opts.e.name;
  G = {F: [p, e], rounds: opts.rounds || 3, round: 1, roundTime: opts.roundTime || 60, t: opts.roundTime || 60, over: false, paused: false, shake: 0, camAng: 0, onEnd, sparks: [], downCount: 0, started: false, cam: new THREE.Vector3(0, 2, 6), camT: new THREE.Vector3()};
  G.flash = (o, mv) => spawnSparks(o, mv);
  e.o.name = opts.e.name;
  load.style.display = 'none'; $('hud').style.display = 'block'; size();
  say('PRÊTS ?', '', 1200); Snd.bell(1);
  setTimeout(() => { if (G) { G.started = true; say('COMBATTEZ !', '', 900); } }, 1300);
  $('rd').textContent = 'ROUND 1/' + G.rounds;
}
function spawnSparks(o, mv) {
  const h = mv === 'upper' ? 1.5 : 1.6; const pos = o.root.localToWorld(new THREE.Vector3(0, h, .25));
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
      p.mvx = 0; p.mvz = 0; const sp = 1.7 * speedOf(p) * (p.a ? .35 : p.guard ? .6 : 1);
      if (K.right) p.mvx = sp; if (K.left) p.mvx = -sp * .85; if (K.up) p.mvz = -sp * .8; if (K.down) p.mvz = sp * .8;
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
      if (f === p && (K.jab || K.cross || K.hook || K.upper)) { g.downCount += dt * 1.8; }
      if (g.ko || n > 10 && f.hp <= 0) { endFight(f === p ? 'lose_ko' : 'win_ko'); }
      else if (g.downCount > 3.2 - (f === p ? stat(p, 'endurance') * .05 : 0) || (f !== p && g.downCount > 2.6 + Math.random() * .01)) {
        f.down = 0; g.downF = null; f.hp = f.maxHp * (.25 + (f === p ? stat(p, 'endurance') * .02 : .1)); f.stun = .5; say('');
      }
    }
    if (p.hp <= 0 && !g.downF && !p.down) knockdown(p);
  }
  g.F.forEach((f, i) => {
    const o = g.F[1 - i];
    f.stun = Math.max(0, f.stun - dt); f.dodgeCd = Math.max(0, f.dodgeCd - dt); f.dodge = Math.max(0, f.dodge - dt); f.blocked = Math.max(0, f.blocked - dt);
    f.lean = Math.max(0, f.lean - dt * 3.5);
    if (f.down <= 0 && f.fall > 0) f.fall = Math.max(0, f.fall - dt * 2);
    if (!g.over || f.down) f.st = Math.min(f.maxSt, f.st + dt * (f.a ? 0 : 7 + stat(f, 'endurance') * .8) * (f.guard ? .5 : 1));
    // mouvement
    const v = vec(f, o), nx = v.dx / (v.d || 1), nz = v.dz / (v.d || 1);
    f.move = Math.abs(f.mvx || 0) + Math.abs(f.mvz || 0);
    if (f.down <= 0 && f.stun <= 0) {
      f.x += (nx * (f.mvx || 0) + -nz * (f.mvz || 0)) * dt; f.z += (nz * (f.mvx || 0) + nx * (f.mvz || 0)) * dt;
    }
    if (f.dodge > 0) { f.x += -nz * f.dodgeDir * 2.4 * dt; f.z += nx * f.dodgeDir * 2.4 * dt; }
    // attaque
    f.lunge = 0;
    if (f.a) {
      const m = MOVES[f.a]; f.t += dt * speedOf(f); const pr = f.t / m.dur;
      const am = pr < m.peak ? pr / m.peak : 1 - (pr - m.peak) / (1 - m.peak);
      f.lunge = m.lunge * Math.max(0, Math.sin(Math.min(1, am) * Math.PI / 2)) * (pr < m.peak ? 1 : am);
      f.reachZ = Math.max(.7, Math.min(1.0, v.d - .18));
      if (!f.hit && pr >= m.peak * .93) { f.hit = true; resolveHit(f, o); }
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
  const sd = new THREE.Vector3(-az / al, 0, ax / al), dist = 4.6 + al * .6;
  const want = mid.clone().addScaledVector(sd, dist); want.y = 1.9;
  g.cam.lerp(want, Math.min(1, dt * 4)); g.camT.lerp(mid, Math.min(1, dt * 6));
  C.position.copy(g.cam); if (g.shake > 0) { C.position.x += (Math.random() - .5) * g.shake; C.position.y += (Math.random() - .5) * g.shake; g.shake *= .85; }
  C.lookAt(g.camT);
  // HUD
  $('h0').style.width = (p.hp / p.maxHp * 100) + '%'; $('h1').style.width = (e.hp / e.maxHp * 100) + '%';
  $('s0').style.width = (p.st / p.maxSt * 100) + '%'; $('s1').style.width = (e.st / e.maxSt * 100) + '%';
  $('tm').textContent = Math.max(0, Math.ceil(g.t)); $('rd').textContent = `ROUND ${Math.min(g.round, g.rounds)}/${g.rounds}`;
}
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min((now - last) / 1000, .05); last = now;
  update(dt);
  if (!G) {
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
