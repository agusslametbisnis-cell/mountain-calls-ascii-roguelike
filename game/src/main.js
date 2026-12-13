// Main loop and keyboard turns: move / bump-attack, brace, throw a stone,
// gear trick, wait. One keypress is one turn; foes then act on the
// intents they telegraphed. Death ends the run; settling the quest
// changes the pass, and only reaching the trailhead ends it in a win.

import { createWorld, changePass, exitTile, DIRS, OPPOSITE, W, H } from './world.js';
import { regionOf, tileAt, enemyAt, passable, computeIntents, enemyTurn, damageEnemy } from './combat.js';
import { render } from './render.js';
import { applyShot } from './shots.js';

const els = Object.fromEntries(
  ['seed', 'turn', 'regiontitle', 'map', 'legend', 'quest', 'tacticbody',
   'passmap', 'log', 'banner', 'bannertitle', 'bannerbody']
    .map((id) => [id, document.getElementById(id)]));

const params = new URLSearchParams(location.search);
let state;

function log(msg) { state.log.push(msg); }

function start(seed) {
  state = createWorld(seed);
  state.log = [
    'Region 1 — Trailhead Pines. One @, nine regions, one quest.',
    state.clue,
    'Follow the + openings. Bump foes to fight; read their ! lines first.',
  ];
  const shot = params.get('shot');
  if (shot) applyShot(state, shot);
  computeIntents(state);
  render(state, els);
}

function completeQuest(how) {
  log(how);
  changePass(state);
  state.justChanged = true;
  log('⚠ THE PASS HAS CHANGED: avalanche seals region ' + state.avalanche.from +
      ' ↔ ' + state.avalanche.to + '; meltwater opens the Saddle; storm wolves descend.');
  log('Now get home: trailhead (>) in region 1.');
}

function afterTurn() {
  state.turn++;
  enemyTurn(state, log);
  if (state.phase === 'dead' && !state.outcome) {
    state.outcome = 'You died in region ' + state.player.region + ' (' +
      regionOf(state).name + ') on turn ' + state.turn +
      '. The pass keeps its secret; the seed keeps its shape — retry it and choose differently.';
  }
  computeIntents(state);
  render(state, els);
}

function pickups() {
  const region = regionOf(state), p = state.player;
  const item = region.items.find((i) => i.x === p.x && i.y === p.y);
  if (!item) return;
  if (item.kind === 'gear') {
    p.gear = state.quest.gear;
    region.items = region.items.filter((i) => i !== item);
    log('You take the ' + item.label + '. The ' + state.quest.gateName + ' is open to you now.');
  } else if (item.kind === 'stones') {
    p.stones += 3;
    region.items = region.items.filter((i) => i !== item);
    log('You pocket ' + item.label + '. Stones: ' + p.stones + '.');
  } else if (item.kind === 'food') {
    p.hp = Math.min(p.maxHp, p.hp + 4);
    region.items = region.items.filter((i) => i !== item);
    log('Trail food: +4 HP (' + p.hp + '/' + p.maxHp + ').');
  } else if (item.kind === 'objective' && state.quest.kind === 'relic') {
    region.items = region.items.filter((i) => i !== item);
    completeQuest('You lift the Sun Relic (*). It is warm as a held coal.');
  }
}

function tryMove(dx, dy) {
  const p = state.player, region = regionOf(state);
  const x = p.x + dx, y = p.y + dy;
  const foe = enemyAt(region, x, y);
  if (foe) {
    const dmg = tileAt(region, p.x, p.y) === '^' ? 3 : 2;
    const killed = damageEnemy(state, log, foe, dmg,
      tileAt(region, p.x, p.y) === '^' ? 'from the high rock' : 'bump attack');
    if (killed && foe.isBeast && state.phase === 'seek') {
      completeQuest('The Pass Beast breaks and flees over the ridge. Driven out.');
    }
    return afterTurn();
  }
  const item = region.items.find((i) => i.x === x && i.y === y);
  if (item && item.kind === 'objective' && state.quest.kind === 'curse') {
    item.hits++;
    if (item.hits < 2) {
      log('You strike the curse shrine (X): it cracks, cinders sigh out. Once more!');
      return afterTurn();
    }
    region.items = region.items.filter((i) => i !== item);
    p.x = x; p.y = y;
    completeQuest('The curse shrine (X) shatters. The cinder wind dies.');
    return afterTurn();
  }
  const tile = tileAt(region, x, y);
  if (tile === state.quest.gateChar && p.gear !== state.quest.gear) {
    log('The ' + state.quest.gateName + ' (' + tile + ') turns you back. ' +
        'The clue was true: you need the ' + state.quest.gear +
        ' from region ' + state.gearRegion + ' first.');
    render(state, els);
    return;
  }
  if (tile === 'A') {
    log('Avalanche debris (A) seals this way. The pass has changed — reroute.');
    render(state, els);
    return;
  }
  if (!passable(state, region, x, y)) {
    log(tile === 'T' ? 'Pines (T) block you — but they are fine cover against chill.'
                     : 'Rock blocks the way.');
    render(state, els);
    return;
  }
  p.x = x; p.y = y;
  state.justChanged = false;
  if (tile === '>') {
    if (state.phase === 'return') {
      state.phase = 'won';
      state.outcome = 'Quest settled, changed pass crossed, home by the trailhead pines. ' +
        'The mountain called; you answered.';
      log('Home. Run won in ' + state.turn + ' turns.');
      computeIntents(state); render(state, els);
      return;
    }
    log('The trailhead (>). Not yet — the quest is unsettled: ' + state.quest.title + '.');
  }
  // Stepping onto a border opening crosses into the next region.
  for (const dir of ['N', 'S', 'W', 'E']) {
    const ex = exitTile(p.region, dir);
    if (ex && ex.x === x && ex.y === y) {
      const back = exitTile(ex.to, OPPOSITE[dir]);
      const [bx, by] = DIRS[OPPOSITE[dir]];
      p.region = ex.to;
      p.x = Math.min(W - 2, Math.max(1, back.x + bx));
      p.y = Math.min(H - 2, Math.max(1, back.y + by));
      log('Region ' + ex.to + ' of 9 — ' + regionOf(state).name + '.');
      break;
    }
  }
  pickups();
  afterTurn();
}

function brace() {
  state.player.braced = true;
  state.justChanged = false;
  log('You brace: −2 dmg taken this turn, and you counter an adjacent foe for 2.');
  afterTurn();
}

function throwStone() {
  const p = state.player, region = regionOf(state);
  if (p.stones <= 0) { log('No stones left. Scree country is generous — find more (o).'); render(state, els); return; }
  const foes = region.enemies.filter((e) => e.hp > 0 &&
    Math.abs(e.x - p.x) + Math.abs(e.y - p.y) <= 4)
    .sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y)) -
                    (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)));
  if (!foes.length) { log('No foe within stone range (4).'); render(state, els); return; }
  p.stones--;
  const foe = foes[0];
  foe.stunned = 1;
  state.justChanged = false;
  const killed = damageEnemy(state, log, foe, 1, 'thrown stone — stunned');
  if (killed && foe.isBeast && state.phase === 'seek') {
    completeQuest('A stone, of all things, drives the Pass Beast out.');
  }
  afterTurn();
}

function gearTrick() {
  const p = state.player, region = regionOf(state);
  if (!p.gear) {
    log('No gear yet — the trick comes with the ' + state.quest.gear +
        ' (region ' + state.gearRegion + ').');
    render(state, els); return;
  }
  const adjacent = region.enemies.filter((e) => e.hp > 0 &&
    Math.abs(e.x - p.x) + Math.abs(e.y - p.y) === 1);
  if (!adjacent.length) { log('Gear trick needs a foe beside you.'); render(state, els); return; }
  state.justChanged = false;
  if (state.quest.kind === 'relic') {
    const foe = adjacent[0];
    const dx = Math.sign(foe.x - p.x), dy = Math.sign(foe.y - p.y);
    const killed = damageEnemy(state, log, foe, 2, 'crampon kick');
    if (!killed && passable(state, region, foe.x + dx, foe.y + dy, true) &&
        !enemyAt(region, foe.x + dx, foe.y + dy)) {
      foe.x += dx; foe.y += dy;
      log('The kick shoves the ' + foe.name + ' back a step.');
    }
    if (killed && foe.isBeast && state.phase === 'seek') completeQuest('Driven out.');
  } else if (state.quest.kind === 'curse') {
    for (const foe of [...adjacent]) damageEnemy(state, log, foe, 2, 'ember flare');
    log('The ember charm flares — every adjacent foe burns.');
  } else {
    const beast = adjacent.find((e) => e.isBeast);
    if (beast && beast.hp <= 4 && state.phase === 'seek') {
      region.enemies = region.enemies.filter((e) => e !== beast);
      p.kills++;
      completeQuest('You blow the storm horn in the wounded Beast\'s face. ' +
        'It turns tail over the ridge — driven out!');
    } else {
      for (const foe of adjacent) foe.stunned = 1;
      log('The storm horn blasts: adjacent foes are stunned' +
        (beast ? ' — but the Beast must be wounded (≤4 HP) before it will rout.' : '.'));
    }
  }
  afterTurn();
}

const KEYS = {
  ArrowLeft: () => tryMove(-1, 0), ArrowRight: () => tryMove(1, 0),
  ArrowUp: () => tryMove(0, -1), ArrowDown: () => tryMove(0, 1),
  a: () => tryMove(-1, 0), d: () => tryMove(1, 0),
  w: () => tryMove(0, -1), s: () => tryMove(0, 1),
  b: brace, t: throwStone, f: gearTrick,
  '.': () => { log('You wait, listening to the mountain.'); state.justChanged = false; afterTurn(); },
};

document.addEventListener('keydown', (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (key === 'r') { params.delete('shot'); start(state.seed); return; }
  if (key === 'n') {
    params.delete('shot');
    start('MOUNTAIN-' + Math.floor(Math.random() * 90000 + 10000));
    return;
  }
  if (state.phase === 'won' || state.phase === 'dead') return;
  const action = KEYS[key];
  if (action) { event.preventDefault(); action(); }
});

start(params.get('seed') || 'MOUNTAIN-7');
