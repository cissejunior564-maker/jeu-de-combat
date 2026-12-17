import * as Snd from './audio.js';

const $ = id => document.getElementById(id);
const ui = $('ui');
let ctx = null, save = null, stack = [];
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
  ['Tomasz Nowak', 0], ['Kwame "Le Roi" Mensah', 1], ['El Toro Vargas', 3],
];
const GLOVES = [
  {id: 'rouge', n: 'Gants rouges', c: 0xcc1111, p: 0, b: 0}, {id: 'bleu', n: 'Gants bleus', c: 0x1b55d6, p: 300, b: 0},
  {id: 'noir', n: 'Gants noirs', c: 0x161616, p: 1200, b: 1}, {id: 'or', n: 'Gants dorés', c: 0xe0a800, p: 4000, b: 2},
  {id: 'diam', n: 'Gants diamant', c: 0x3fd8ff, p: 12000, b: 3},
];
const BANDS = [{id: 'none', n: 'Sans bandeau', c: 0, p: 0}, {id: 'rouge', n: 'Bandeau rouge', c: 0xd01010, p: 100}, {id: 'vert', n: 'Bandeau vert', c: 0x16a34a, p: 100}, {id: 'or', n: 'Bandeau doré', c: 0xe0a800, p: 800}];
const COACHES = [
  {id: 0, n: 'Aucun coach', x: 1, e: 0, p: 0}, {id: 1, n: 'Coach débutant', x: 1.25, e: 0, p: 500},
  {id: 2, n: 'Coach pro', x: 1.5, e: 1, p: 2500}, {id: 3, n: 'Coach légende', x: 2, e: 2, p: 9000},
];
const hex = c => '#' + c.toString(16).padStart(6, '0');

function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} }
const coach = () => COACHES[save.coach];
const maxEnergy = () => 3 + coach().e;
const glove = () => GLOVES.find(g => g.id === save.glove) || GLOVES[0];
const band = () => BANDS.find(b => b.id === save.band) || BANDS[0];

function foe(k) {
  const [name, av] = FOES[k], lv = 1.2 + k * .75;
  const st = {}; STATS.forEach(([s], i) => st[s] = Math.max(1, Math.round(lv + (i % 2 ? .4 : -.3))));
  return {name, avatarIdx: av, level: lv, stats: st, tier: TIERS[k / 3 | 0], purse: Math.round(150 * Math.pow(k + 1, 1.35)), belt: k % 3 === 2 ? BELTS[k / 3 | 0] : null, k};
}
function playerOpts() {
  const g = glove(), bn = band(), belt = save.belts.length ? BELTS[save.belts.length - 1][1] : 0;
  return {avatar: save.avatar, name: save.name, stats: save.stats, bonus: {force: g.b}, glove: g.c, band: bn.c || 0, belt};
}
function foeOpts(f, avList) {
  const mine = save ? save.avatar : null; const ids = avList.map(a => a.id).filter(i => i !== mine);
  return {avatar: ids[f.avatarIdx % ids.length], name: f.name, stats: f.stats, level: f.level, glove: [0x151515, 0x1b55d6, 0x16a34a, 0xe0a800, 0x7a1fd0][f.avatarIdx % 5], band: 0};
}
const bar = (v, max = 10) => `<div class="bar"><i style="width:${Math.min(100, v / max * 100)}%"></i></div>`;
function show(html, back) { ui.style.display = 'flex'; ui.innerHTML = `<div class="scr">${html}</div>`; if (back !== undefined) stack = back ? [back] : []; ui.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { Snd.click(); Snd.unlock(); ACTIONS[b.dataset.go](b.dataset); }); }
export function back() { const f = stack.pop(); if (f) f(); }

// ---------- écrans ----------
function menu() {
  show(`<h1>BOXE CHAMPIONSHIP</h1><div style="text-align:center;font-size:12px;opacity:.7;margin-bottom:8px">Boxeurs réalistes • 3D HD</div>
  <div class="row"><div class="col">
  ${save ? `<button class="btn red" data-go="hub">CONTINUER LA CARRIÈRE<br><small>${save.name} • ${TIERS[Math.min(3, save.fight / 3 | 0)]} • ${save.wins}V ${save.losses}D</small></button>` : ''}
  <button class="btn ${save ? '' : 'red'}" data-go="create">${save ? 'NOUVELLE CARRIÈRE' : 'COMMENCER MA CARRIÈRE'}</button>
  <button class="btn" data-go="quick">COMBAT RAPIDE</button>
  <button class="btn" data-go="hd">QUALITÉ : ${ctx.cfg.hd ? 'HD' : 'MOYENNE'}</button>
  </div></div>`, null);
}
let draft = null;
function create() {
  draft = draft || {name: '', avatar: ctx.AVATARS[0].id, glove: 'rouge'};
  show(`<h2>CRÉE TON BOXEUR</h2><div class="row"><div class="col">
  <input id="nm" maxlength="14" placeholder="Nom de ton boxeur" value="${draft.name}">
  <div style="margin:8px 0 2px;font-size:12px">Apparence</div>
  <div class="av">${ctx.AVATARS.map(a => `<div class="${a.id === draft.avatar ? 'sel' : ''}" data-go="pickav" data-id="${a.id}"><img src="av/${a.id}_thumb.jpg"><br>${a.name}</div>`).join('')}</div>
  </div><div class="col">
  <div class="card">Tu commences avec 2 en chaque stat. Entraîne-toi, combats, gagne de l'argent et vise la ceinture de champion du monde !</div>
  <button class="btn red" data-go="start">C'EST PARTI !</button><button class="btn" data-go="menu">Retour</button></div></div>`, menu);
  $('nm').oninput = e => draft.name = e.target.value;
}
function hub() {
  const f = foe(Math.min(save.fight, 11)), done = save.fight >= 12;
  show(`<div class="row"><div class="col">
  <h2>${save.name.toUpperCase()}</h2>
  <div class="card">${TIERS[Math.min(3, save.fight / 3 | 0)]} • ${save.wins} victoires, ${save.losses} défaites<br>
  <span class="money">${save.money} $</span> • Énergie : ${'⚡'.repeat(save.energy)}${'·'.repeat(Math.max(0, maxEnergy() - save.energy))}
  ${save.belts.map(i => `<span class="tag" style="background:${hex(BELTS[i][1])};color:#000">${BELTS[i][0].replace('Ceinture ', '')}</span>`).join('')}</div>
  ${STATS.map(([k, n]) => `<div class="stat"><b>${n}</b>${bar(save.stats[k])}<span>${save.stats[k]}/10</span></div>`).join('')}
  </div><div class="col">
  ${done ? `<div class="card" style="border-color:gold">🏆 <b>CHAMPION DU MONDE !</b> Tu as battu tous les adversaires.<br>Continue en mode légende : rematchs contre El Toro.</div>` : `
  <div class="card"><b>Prochain combat</b>${f.belt ? `<span class="tag">${f.belt[0]}</span>` : ''}<br>${f.name} — ${f.tier}<br>
  <span style="font-size:11px">Niveau ${f.level.toFixed(1)} • Bourse <span class="money">${f.purse} $</span></span></div>`}
  <button class="btn red" data-go="fight">COMBATTRE</button>
  <button class="btn" data-go="train">ENTRAÎNEMENT <small>(${save.energy}⚡)</small></button>
  <button class="btn" data-go="shop">BOUTIQUE</button>
  <button class="btn" data-go="menu">Menu principal</button></div></div>`, menu);
}
function train() {
  show(`<h2>ENTRAÎNEMENT</h2><div class="card">Énergie : ${'⚡'.repeat(save.energy)} • Coach : ${coach().n} (XP ×${coach().x}) — l'énergie revient après chaque combat.</div>
  <div class="row">${STATS.map(([k, n]) => `<div class="col"><div class="card"><b>${TRAIN[k][0]}</b> → ${n} ${save.stats[k]}/10<br><span style="font-size:11px">${TRAIN[k][1]}</span>
  ${bar(save.xp[k], 100)}<button class="btn sm" style="margin-top:6px" data-go="tr" data-k="${k}" ${save.energy < 1 || save.stats[k] >= 10 ? 'disabled' : ''}>${save.stats[k] >= 10 ? 'MAX' : 'S\'ENTRAÎNER (1⚡)'}</button></div></div>`).join('')}</div>
  <button class="btn" data-go="hub">Retour</button>`, hub);
}
function trainGame(k) {
  save.energy--; persist();
  let taps = 0, t = 8, run = true;
  show(`<h2>${TRAIN[k][0].toUpperCase()}</h2><div class="card" id="tt">Prêt ? Tape sur le bouton le plus vite possible pendant 8 secondes !</div>
  <button class="tap" id="tb">TAPE !</button><div style="text-align:center" id="tc">0</div>`, null);
  const tb = $('tb'), tc = $('tc'), tt = $('tt');
  tb.onpointerdown = () => { if (run) { taps++; tc.textContent = taps; Snd.click(); } };
  const iv = setInterval(() => {
    t--; tt.textContent = `Temps : ${t}s`;
    if (t <= 0) {
      clearInterval(iv); run = false;
      const gain = Math.round(Math.min(70, taps * 1.15) * coach().x); save.xp[k] += gain; let up = 0;
      while (save.xp[k] >= 100 && save.stats[k] < 10) { save.xp[k] -= 100; save.stats[k]++; up++; }
      if (save.stats[k] >= 10) save.xp[k] = 0; persist();
      show(`<h2>RÉSULTAT</h2><div class="card">${taps} frappes → <b>+${gain} XP</b> en ${TRAIN[k][0]}.<br>${up ? `<b style="color:#7CFF8A">NIVEAU SUPÉRIEUR ! ${STATS.find(s => s[0] === k)[1]} ${save.stats[k]}/10</b>` : `Progression : ${save.xp[k]}/100`}</div>
      <button class="btn red" data-go="train">Continuer</button>`, hub);
    }
  }, 1000);
}
function shop() {
  const owned = (arr, id) => arr.includes(id);
  const gl = GLOVES.map(g => {
    const own = owned(save.ownG, g.id), eq = save.glove === g.id;
    return `<div class="card"><span class="sw" style="background:${hex(g.c)};width:18px;height:18px;margin:0 6px 0 0;vertical-align:middle"></span><b>${g.n}</b> ${g.b ? `<span class="tag">+${g.b} force</span>` : ''}
    <button class="btn sm" style="float:right" data-go="buy" data-t="g" data-id="${g.id}" ${eq ? 'disabled' : ''}>${eq ? 'ÉQUIPÉ' : own ? 'ÉQUIPER' : g.p + ' $'}</button></div>`;
  }).join('');
  const bd = BANDS.map(g => {
    const own = owned(save.ownB, g.id), eq = save.band === g.id;
    return `<div class="card"><b>${g.n}</b><button class="btn sm" style="float:right" data-go="buy" data-t="b" data-id="${g.id}" ${eq ? 'disabled' : ''}>${eq ? 'ÉQUIPÉ' : own ? 'ÉQUIPER' : g.p + ' $'}</button></div>`;
  }).join('');
  const co = COACHES.map(c => `<div class="card"><b>${c.n}</b> <span class="tag">XP ×${c.x}${c.e ? ' • +' + c.e + '⚡' : ''}</span>
    <button class="btn sm" style="float:right" data-go="buy" data-t="c" data-id="${c.id}" ${save.coach === c.id ? 'disabled' : ''}>${save.coach === c.id ? 'ACTIF' : save.coachOwn.includes(c.id) ? 'CHOISIR' : c.p + ' $'}</button></div>`).join('');
  show(`<h2>BOUTIQUE <span class="money" style="float:right">${save.money} $</span></h2><div class="row"><div class="col"><b style="font-size:12px">GANTS</b>${gl}</div>
  <div class="col"><b style="font-size:12px">BANDEAUX</b>${bd}<b style="font-size:12px">COACHS</b>${co}</div></div><button class="btn" data-go="hub">Retour</button>`, hub);
}
function buy(d) {
  const arr = {g: [GLOVES, 'ownG', 'glove'], b: [BANDS, 'ownB', 'band']}[d.t];
  if (d.t === 'c') {
    const c = COACHES[+d.id];
    if (!save.coachOwn.includes(c.id)) { if (save.money < c.p) return toast('Pas assez d\'argent'); save.money -= c.p; save.coachOwn.push(c.id); }
    save.coach = c.id; save.energy = Math.min(maxEnergy(), save.energy);
  } else {
    const it = arr[0].find(x => String(x.id) === d.id);
    if (!save[arr[1]].includes(it.id)) { if (save.money < it.p) return toast('Pas assez d\'argent'); save.money -= it.p; save[arr[1]].push(it.id); }
    save[arr[2]] = it.id;
  }
  persist(); shop();
}
function toast(t) { const d = document.createElement('div'); d.textContent = t; d.style.cssText = 'position:fixed;bottom:14px;left:50%;transform:translateX(-50%);background:#c01d00;padding:8px 16px;border-radius:20px;z-index:20;font-weight:700'; document.body.append(d); setTimeout(() => d.remove(), 1600); }

function fightCareer() {
  const k = Math.min(save.fight, 11), f = foe(k);
  ui.style.display = 'none';
  ctx.startFight({p: playerOpts(), e: foeOpts(f, ctx.AVATARS), rounds: 3, roundTime: k < 3 ? 45 : 60}, (res, pp, ep) => {
    const win = res.startsWith('win'), draw = res === 'draw', quit = res === 'quit';
    let money = quit ? 0 : win ? f.purse : draw ? Math.round(f.purse * .5) : Math.round(f.purse * .25);
    save.money += money; save.energy = maxEnergy();
    let extra = '';
    if (win) { save.wins++; if (save.fight < 12 && save.fight === k) { save.fight++; if (f.belt && !save.belts.includes(k / 3 | 0)) { save.belts.push(k / 3 | 0); extra = `<div class="card" style="border-color:gold">🏆 Tu remportes la <b>${f.belt[0]}</b> ! Elle s'affiche à ta taille.</div>`; } } }
    else if (!draw && !quit) save.losses++;
    persist();
    show(`<h1>${win ? 'VICTOIRE !' : draw ? 'ÉGALITÉ' : quit ? 'ABANDON' : 'DÉFAITE'}</h1>
    <div class="card">${res.includes('ko') ? 'Par K.O.' : res === 'quit' ? '' : 'Aux points'} contre ${f.name}.<br>Gains : <span class="money">+${money} $</span> • Énergie rechargée</div>${extra}
    ${win ? '' : '<div class="card">Entraîne-toi et améliore ton équipement avant de revenir !</div>'}
    <button class="btn red" data-go="hub">Continuer</button>`, null);
  });
}
function quick() {
  const st = {force: 5, vitesse: 5, endurance: 5, defense: 5}, av = ctx.AVATARS.map(a => a.id), r = Math.random() * av.length | 0;
  ui.style.display = 'none';
  ctx.startFight({p: {avatar: av[0], name: 'TOI', stats: st, glove: 0xcc1111, band: 0xe0a800}, e: {avatar: av[(r % (av.length - 1)) + 1], name: 'ADVERSAIRE', stats: st, level: 5, glove: 0x1b55d6}, rounds: 3, roundTime: 45}, (res) => {
    show(`<h1>${res.startsWith('win') ? 'VICTOIRE !' : res === 'draw' ? 'ÉGALITÉ' : res === 'quit' ? 'ABANDON' : 'DÉFAITE'}</h1><button class="btn red" data-go="quick">REVANCHE</button><button class="btn" data-go="menu">Menu</button>`, null);
  });
}

const ACTIONS = {
  menu, hub, train, shop, create, quick, fight: fightCareer, buy, tr: d => trainGame(d.k),
  hd: () => { ctx.toggleHD(); menu(); },
  pickav: d => { draft.avatar = d.id; create(); },
  start: () => {
    const name = (draft.name || '').trim() || 'Rookie';
    save = {name, avatar: draft.avatar, glove: 'rouge', band: 'none', ownG: ['rouge'], ownB: ['none'], coach: 0, coachOwn: [0], money: 0, wins: 0, losses: 0, fight: 0, belts: [], energy: 3,
      stats: {force: 2, vitesse: 2, endurance: 2, defense: 2}, xp: {force: 0, vitesse: 0, endurance: 0, defense: 0}};
    draft = null; persist(); hub();
  },
};
export function init(c) { ctx = c; save = load(); if (save) { save.xp = save.xp || {}; } menu(); }
