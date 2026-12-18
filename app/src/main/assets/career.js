import * as Snd from './audio.js';

const ui = document.getElementById('ui');
let ctx = null, save = null, stack = [], draft = null, shopTab = 'g';
const KEY = 'jdc_save_v1';

const STATS = [['force', 'Force'], ['vitesse', 'Vitesse'], ['endurance', 'Endurance'], ['defense', 'Défense']];
const TRAIN = {
  force: ['Sac de frappe', 'Frappe le sac le plus vite possible'],
  vitesse: ['Corde à sauter', 'Saute sans t\'arrêter'],
  endurance: ['Course à pied', 'Garde le rythme'],
  defense: ['Sparring défensif', 'Esquive les coups'],
};
const TIERS = ['Amateur', 'Régional', 'National', 'Mondial'];
const BELTS = [['Ceinture Amateur', 0xb0713a], ['Ceinture Régionale', 0xc0c0c8], ['Ceinture Nationale', 0xffc933], ['Ceinture de Champion du Monde', 0x7ee8ff]];
const FOES = [
  ['Kevin "Le Rookie"', 0], ['Yao Koffi', 1], ['Moussa "Le Marteau"', 2],
  ['Diego Ruiz', 3], ['Lucas Martin', 4], ['Ibrahim Traoré', 1],
  ['Samuel Okoro', 2], ['Viktor Petrov', 3], ['Jamal "Tornade" Carter', 4],
  ['Tomasz Nowak', 5], ['Kwame "Le Roi" Mensah', 1], ['El Toro Vargas', 3],
];
const GLOVES = [
  {id: 'rouge', n: 'Rouge', c: 0xcc1111, p: 0, b: 0}, {id: 'bleu', n: 'Bleu', c: 0x1b55d6, p: 0, b: 0},
  {id: 'noir', n: 'Noir', c: 0x161616, p: 1200, b: 1}, {id: 'camo', n: 'Camo', c: 0x5b6b3a, p: 2000, b: 1},
  {id: 'or', n: 'Doré', c: 0xe0a800, p: 4000, b: 2}, {id: 'diam', n: 'Diamant', c: 0x3fd8ff, p: 12000, b: 3},
];
const SHORTS = [
  {id: 'rouge', n: 'Rouge', c: 0xc01818, p: 0}, {id: 'bleu', n: 'Bleu', c: 0x1b4bd6, p: 0},
  {id: 'noir', n: 'Noir', c: 0x15151a, p: 150}, {id: 'vert', n: 'Vert', c: 0x0f9d58, p: 150},
  {id: 'blanc', n: 'Blanc', c: 0xffffff, p: 150}, {id: 'violet', n: 'Violet', c: 0x7a2bd0, p: 400},
  {id: 'argent', n: 'Argent', c: 0xb9c2cf, p: 600}, {id: 'or', n: 'Or', c: 0xe0a800, p: 800},
];
const BANDS = [{id: 'none', n: 'Aucun', c: 0, p: 0}, {id: 'rouge', n: 'Rouge', c: 0xd01010, p: 100}, {id: 'vert', n: 'Vert', c: 0x16a34a, p: 100}, {id: 'noir', n: 'Noir', c: 0x151515, p: 100}, {id: 'or', n: 'Doré', c: 0xe0a800, p: 800}];
const COACHES = [
  {id: 0, n: 'Aucun', x: 1, e: 0, p: 0}, {id: 1, n: 'Débutant', x: 1.25, e: 0, p: 500},
  {id: 2, n: 'Pro', x: 1.5, e: 1, p: 2500}, {id: 3, n: 'Légende', x: 2, e: 2, p: 9000},
];
const hex = c => '#' + c.toString(16).padStart(6, '0');
const $ = id => document.getElementById(id);

function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} }
const find = (arr, id) => arr.find(x => x.id === id) || arr[0];
const coach = () => COACHES[save.coach];
const maxEnergy = () => 3 + coach().e;
const level = () => 1 + save.wins + Object.values(save.stats).reduce((a, b) => a + b, 0) - 8;

function foe(k) {
  const [name, av] = FOES[k], lv = 1.2 + k * .75;
  const st = {}; STATS.forEach(([s], i) => st[s] = Math.max(1, Math.round(lv + (i % 2 ? .4 : -.3))));
  return {name, avatarIdx: av, level: lv, stats: st, tier: TIERS[k / 3 | 0], purse: Math.round(150 * Math.pow(k + 1, 1.35)), belt: k % 3 === 2 ? BELTS[k / 3 | 0] : null, k};
}
function pOpts(s) {
  const g = find(GLOVES, s.glove), bn = find(BANDS, s.band), t = find(SHORTS, s.trunks);
  const belt = s.belts && s.belts.length ? BELTS[s.belts.length - 1][1] : 0;
  return {avatar: s.avatar, name: s.name || 'Rookie', stats: s.stats || {force: 2, vitesse: 2, endurance: 2, defense: 2}, bonus: {force: g.b}, glove: g.c, band: bn.c || 0, belt, trunks: t.c};
}
function foeOpts(f) {
  const mine = save ? save.avatar : null, ids = ctx.AVATARS.map(a => a.id).filter(i => i !== mine);
  return {avatar: ids[f.avatarIdx % ids.length], name: f.name, stats: f.stats, level: f.level,
    glove: [0x151515, 0x1b55d6, 0x16a34a, 0xe0a800, 0x7a1fd0][f.k % 5], band: 0, trunks: SHORTS[(f.k * 3 + 2) % SHORTS.length].c};
}
const bar = (v, max = 10) => `<div class="bar"><i style="width:${Math.min(100, v / max * 100)}%"></i></div>`;
function boxer(s) { ctx.setMenuBoxer(pOpts(s)); }

function show(html, back, cam = 'preview', extra = '') {
  ui.style.display = 'block'; ctx.setCamMode(cam);
  ui.innerHTML = `<div class="lay"><div class="left">${html}</div></div>${extra}`;
  if (back !== undefined) stack = back ? [back] : [];
  ui.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { Snd.click(); Snd.unlock(); ACTIONS[b.dataset.go](b.dataset); });
}
export function back() { const f = stack.pop(); if (f) f(); }
function prof() {
  if (!save) return `<div class="prof"><button class="gear" data-go="hd">⚙</button></div>`;
  return `<div class="prof"><div class="pic" style="background-image:url(av/${save.avatar}_thumb.jpg)"></div>
  <div><div class="t1">${save.name.toUpperCase()}</div><div class="t2">NIVEAU ${level()}</div><div class="xp"><i style="width:${Math.min(100, save.fight / 12 * 100)}%"></i></div></div>
  <div class="money">◉ ${save.money}</div><button class="gear" data-go="hd">⚙</button></div>`;
}
const mb = (go, ic, t, s, o = {}) => `<button class="mbtn ${o.hot ? 'hot' : ''} ${o.cls || ''}" data-go="${go}" ${Object.entries(o.data || {}).map(([k, v]) => `data-${k}="${v}"`).join(' ')} ${o.dis ? 'disabled' : ''}><span class="ic">${ic}</span><span><b>${t}</b><small>${s}</small></span></button>`;

// ---------- écrans ----------
function menu() {
  if (save) boxer(save); else boxer({avatar: ctx.AVATARS[0].id, glove: 'rouge', trunks: 'rouge', band: 'none'});
  show(`<div class="logo">BOXE<br>CHAMPIONSHIP</div><div class="logo2">BOXING</div>
  <div class="scroll">
  ${save ? mb('hub', '🏆', 'Carrière', `${save.name} • ${TIERS[Math.min(3, save.fight / 3 | 0)]} • ${save.wins}V ${save.losses}D`, {hot: 1}) : mb('create', '🏆', 'Carrière', 'Construisez votre légende', {hot: 1})}
  ${mb('quick', '🥊', 'Match rapide', 'Entrez directement dans le ring')}
  ${save ? mb('create', '➕', 'Nouvelle carrière', 'Créer un nouveau boxeur') : ''}
  ${mb('hd', '⚙', 'Paramètres', 'Qualité vidéo : ' + (ctx.cfg.hd ? 'HD' : 'Moyenne'))}
  </div><div class="foot">v0.3 • BOXE CHAMPIONSHIP</div>`, null, 'menu', prof());
}

function swatches(arr, sel, act, free) {
  return `<div class="grid">${arr.filter(x => !free || x.p === 0).map(x => `<button class="it ${x.id === sel ? 'sel' : ''}" data-go="${act}" data-id="${x.id}"><span class="sw" style="background:${hex(x.c || 0x333)}"></span>${x.n}</button>`).join('')}</div>`;
}
function create() {
  draft = draft || {name: '', avatar: ctx.AVATARS[0].id, glove: 'rouge', trunks: 'rouge', band: 'none'};
  boxer(draft);
  show(`<h2>Crée ton propre boxeur</h2><div class="scroll">
  <input class="input" id="nm" maxlength="14" placeholder="Nom de ton boxeur" value="${draft.name}">
  <div style="margin:8px 0 4px;font-size:10px;letter-spacing:2px;opacity:.7">APPARENCE</div>
  <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(70px,1fr))">${ctx.AVATARS.map(a => `<button class="it ${a.id === draft.avatar ? 'sel' : ''}" data-go="pickav" data-id="${a.id}"><img src="av/${a.id}_thumb.jpg">${a.name}</button>`).join('')}</div>
  <div style="margin:8px 0 4px;font-size:10px;letter-spacing:2px;opacity:.7">SHORT</div>${swatches(SHORTS, draft.trunks, 'dtrunk', true)}
  <div style="margin:8px 0 4px;font-size:10px;letter-spacing:2px;opacity:.7">GANTS</div>${swatches(GLOVES, draft.glove, 'dglove', true)}
  </div><div class="row"><button class="btn red" data-go="start">Commencer</button><button class="btn" data-go="menu">Retour</button></div>`, menu, 'preview', prof());
  $('nm').oninput = e => draft.name = e.target.value;
}
function hub() {
  boxer(save);
  const f = foe(Math.min(save.fight, 11)), done = save.fight >= 12;
  show(`<h2>${save.name}</h2><div class="scroll">
  <div class="card">${TIERS[Math.min(3, save.fight / 3 | 0)]} • ${save.wins} victoires, ${save.losses} défaites • Énergie ${'⚡'.repeat(save.energy)}${'·'.repeat(Math.max(0, maxEnergy() - save.energy))}
  ${save.belts.map(i => `<span class="tag" style="background:${hex(BELTS[i][1])}">${BELTS[i][0].replace('Ceinture ', '')}</span>`).join('')}</div>
  ${STATS.map(([k, n]) => `<div class="stat"><b>${n}</b>${bar(save.stats[k])}<span>${save.stats[k]}</span></div>`).join('')}
  ${done ? `<div class="card" style="border-left-color:gold">🏆 <b>CHAMPION DU MONDE !</b> Rematchs contre El Toro.</div>` :
    `<div class="card"><b>Prochain combat</b>${f.belt ? `<span class="tag">${f.belt[0]}</span>` : ''}<br>${f.name} — ${f.tier} • Niveau ${f.level.toFixed(1)} • Bourse <span class="money">${f.purse}</span></div>`}
  ${mb('fight', '🥊', 'Combattre', done ? 'Rematch' : f.name, {hot: 1})}
  ${mb('train', '💪', 'Entraînement', `${save.energy} énergie`)}
  ${mb('shop', '🛍', 'Boutique', 'Gants, shorts, bandeaux, coachs')}
  ${mb('menu', '☰', 'Menu principal', '')}
  </div>`, menu, 'hub', prof());
}
function train() {
  show(`<h2>Entraînement</h2><div class="scroll"><div class="card">Énergie ${'⚡'.repeat(save.energy)} • Coach : ${coach().n} (XP ×${coach().x}). L'énergie revient après chaque combat.</div>
  ${STATS.map(([k, n]) => `<div class="card"><b>${TRAIN[k][0]}</b> → ${n} ${save.stats[k]}/10 <span style="opacity:.6">${TRAIN[k][1]}</span>${bar(save.xp[k] || 0, 100)}
  <button class="btn sm" style="margin-top:5px" data-go="tr" data-k="${k}" ${save.energy < 1 || save.stats[k] >= 10 ? 'disabled' : ''}>${save.stats[k] >= 10 ? 'MAX' : 'S\'entraîner (1⚡)'}</button></div>`).join('')}
  <button class="btn" data-go="hub">Retour</button></div>`, hub, 'hub');
}
function trainGame(k) {
  save.energy--; persist();
  let taps = 0, t = 8, run = true;
  show(`<h2>${TRAIN[k][0]}</h2><div class="card" id="tt">Tape sur le bouton le plus vite possible pendant 8 secondes !</div>
  <button class="tap" id="tb">TAPE !</button><div style="text-align:center;font-size:22px" id="tc">0</div>`, null, 'hub');
  const tb = $('tb'), tc = $('tc'), tt = $('tt');
  tb.onpointerdown = () => { if (run) { taps++; tc.textContent = taps; Snd.click(); } };
  const iv = setInterval(() => {
    t--; tt.textContent = `Temps : ${t}s`;
    if (t <= 0) {
      clearInterval(iv); run = false;
      const gain = Math.round(Math.min(70, taps * 1.15) * coach().x); save.xp[k] = (save.xp[k] || 0) + gain; let up = 0;
      while (save.xp[k] >= 100 && save.stats[k] < 10) { save.xp[k] -= 100; save.stats[k]++; up++; }
      if (save.stats[k] >= 10) save.xp[k] = 0; persist();
      show(`<h2>Résultat</h2><div class="card">${taps} frappes → <b>+${gain} XP</b> en ${TRAIN[k][0]}.<br>${up ? `<b style="color:#7CFF8A">NIVEAU SUPÉRIEUR ! ${STATS.find(s => s[0] === k)[1]} ${save.stats[k]}/10</b>` : `Progression : ${save.xp[k]}/100`}</div>
      <button class="btn red" data-go="train">Continuer</button>`, hub, 'hub');
    }
  }, 1000);
}
function shop() {
  boxer(save);
  const tabs = [['g', 'Gants'], ['s', 'Shorts'], ['b', 'Bandeaux'], ['c', 'Coachs']];
  const own = {g: save.ownG, s: save.ownT, b: save.ownB, c: save.coachOwn}, eq = {g: save.glove, s: save.trunks, b: save.band, c: save.coach};
  const arr = {g: GLOVES, s: SHORTS, b: BANDS, c: COACHES}[shopTab];
  const cell = x => {
    const has = own[shopTab].includes(x.id), on = eq[shopTab] === x.id;
    const vis = shopTab === 'c' ? `<span class="sw" style="background:#222;font-size:18px;line-height:32px">👤</span>` : shopTab === 's' ? `<span class="sq" style="background:${hex(x.c)}"></span>` : `<span class="sw" style="background:${x.c ? hex(x.c) : '#222'}"></span>`;
    const sub = x.b ? `+${x.b} force` : x.x > 1 ? `XP ×${x.x}${x.e ? ' +' + x.e + '⚡' : ''}` : '';
    return `<button class="it ${on ? 'sel' : ''} ${has ? '' : 'lock'}" data-go="buy" data-id="${x.id}">${vis}${x.n}<span class="pr">${on ? 'ÉQUIPÉ' : has ? 'ÉQUIPER' : '◉ ' + x.p}</span>${sub ? `<span style="font-size:9px;opacity:.7">${sub}</span>` : ''}</button>`;
  };
  show(`<h2>Boutique</h2>
  <div class="tabs">${tabs.map(([k, n]) => `<button class="tab ${k === shopTab ? 'sel' : ''}" data-go="tab" data-k="${k}">${n}</button>`).join('')}</div>
  <div class="scroll"><div class="grid">${arr.map(cell).join('')}</div></div><button class="btn" data-go="hub">Retour</button>`, hub, 'preview', prof());
}
function buy(d) {
  const lists = {g: [GLOVES, 'ownG', 'glove'], s: [SHORTS, 'ownT', 'trunks'], b: [BANDS, 'ownB', 'band']};
  if (shopTab === 'c') {
    const c = COACHES[+d.id];
    if (!save.coachOwn.includes(c.id)) { if (save.money < c.p) return toast('Pas assez d\'argent'); save.money -= c.p; save.coachOwn.push(c.id); }
    save.coach = c.id; save.energy = Math.min(maxEnergy(), save.energy);
  } else {
    const [arr, own, key] = lists[shopTab], it = arr.find(x => String(x.id) === d.id);
    if (!save[own].includes(it.id)) { if (save.money < it.p) return toast('Pas assez d\'argent'); save.money -= it.p; save[own].push(it.id); }
    save[key] = it.id;
    const o = pOpts(save); ctx.lookBoxer({glove: o.glove, trunks: o.trunks, band: o.band});
  }
  persist(); shop();
}
function toast(t) { const d = document.createElement('div'); d.textContent = t; d.style.cssText = 'position:fixed;bottom:14px;left:50%;transform:translateX(-50%);background:#c01d00;padding:8px 16px;border-radius:20px;z-index:20;font-weight:700'; document.body.append(d); setTimeout(() => d.remove(), 1600); }

function resultScreen(title, lines, btns, cam = 'hub') {
  boxer(save || {avatar: ctx.AVATARS[0].id, glove: 'rouge', trunks: 'rouge', band: 'none'});
  show(`<div class="big">${title}</div><div class="scroll">${lines}</div>${btns}`, null, cam);
}
function fightCareer() {
  const k = Math.min(save.fight, 11), f = foe(k);
  ui.style.display = 'none';
  ctx.startFight({p: pOpts(save), e: foeOpts(f), rounds: 3, roundTime: k < 3 ? 45 : 60}, res => {
    const win = res.startsWith('win'), draw = res === 'draw', quit = res === 'quit';
    const money = quit ? 0 : win ? f.purse : draw ? Math.round(f.purse * .5) : Math.round(f.purse * .25);
    save.money += money; save.energy = maxEnergy();
    let extra = '';
    if (win) { save.wins++; if (save.fight < 12 && save.fight === k) { save.fight++; if (f.belt && !save.belts.includes(k / 3 | 0)) { save.belts.push(k / 3 | 0); extra = `<div class="card" style="border-left-color:gold">🏆 Tu remportes la <b>${f.belt[0]}</b> ! Elle s'affiche à ta taille.</div>`; } } }
    else if (!draw && !quit) save.losses++;
    persist();
    resultScreen(win ? 'VICTOIRE !' : draw ? 'ÉGALITÉ' : quit ? 'ABANDON' : 'DÉFAITE',
      `<div class="card">${res.includes('ko') ? 'Par K.O.' : quit ? '' : 'Aux points'} contre ${f.name}.<br>Gains : <span class="money">+${money} ◉</span> • Énergie rechargée</div>${extra}${win ? '' : '<div class="card">Entraîne-toi et améliore ton équipement avant de revenir !</div>'}`,
      `<button class="btn red" data-go="hub">Continuer</button>`);
  });
}
function quick() {
  const st = {force: 5, vitesse: 5, endurance: 5, defense: 5}, av = ctx.AVATARS.map(a => a.id), r = Math.random() * (av.length - 1) | 0;
  ui.style.display = 'none';
  ctx.startFight({p: {avatar: save ? save.avatar : av[0], name: save ? save.name : 'TOI', stats: st, glove: 0xcc1111, band: 0xe0a800, trunks: 0xc01818},
    e: {avatar: av[(av.indexOf(save ? save.avatar : av[0]) + 1 + r) % av.length], name: 'ADVERSAIRE', stats: st, level: 5, glove: 0x1b55d6, trunks: 0x1b4bd6}, rounds: 3, roundTime: 45}, res => {
    resultScreen(res.startsWith('win') ? 'VICTOIRE !' : res === 'draw' ? 'ÉGALITÉ' : res === 'quit' ? 'ABANDON' : 'DÉFAITE', '',
      `<button class="btn red" data-go="quick">Revanche</button><button class="btn" data-go="menu">Menu</button>`, 'menu');
  });
}

const ACTIONS = {
  menu, hub, train, shop, create, quick, fight: fightCareer, buy, tr: d => trainGame(d.k),
  tab: d => { shopTab = d.k; shop(); },
  hd: () => { const on = ctx.toggleHD(); if (ui.querySelector('.logo')) menu(); else toast('Qualité : ' + (on ? 'HD' : 'Moyenne')); },
  pickav: d => { draft.avatar = d.id; create(); },
  dtrunk: d => { draft.trunks = d.id; ctx.lookBoxer({trunks: find(SHORTS, d.id).c}); create(); },
  dglove: d => { draft.glove = d.id; ctx.lookBoxer({glove: find(GLOVES, d.id).c}); create(); },
  start: () => {
    const name = (draft.name || '').trim() || 'Rookie';
    save = {name, avatar: draft.avatar, glove: draft.glove, trunks: draft.trunks, band: 'none', ownG: ['rouge', 'bleu'], ownT: ['rouge', 'bleu'], ownB: ['none'], coach: 0, coachOwn: [0], money: 0, wins: 0, losses: 0, fight: 0, belts: [], energy: 3,
      stats: {force: 2, vitesse: 2, endurance: 2, defense: 2}, xp: {force: 0, vitesse: 0, endurance: 0, defense: 0}};
    save.ownG = [...new Set(['rouge', 'bleu', draft.glove])]; save.ownT = [...new Set(['rouge', 'bleu', draft.trunks])];
    draft = null; persist(); hub();
  },
};
export function init(c) {
  ctx = c; save = load();
  if (save) { // migration d'anciennes sauvegardes
    save.xp = save.xp || {}; save.trunks = save.trunks || 'rouge'; save.ownT = save.ownT || ['rouge', 'bleu']; if (!save.ownG.includes('bleu')) save.ownG.push('bleu');
    if (!ctx.AVATARS.some(a => a.id === save.avatar)) save.avatar = ctx.AVATARS[0].id;
  }
  menu();
}
