// Combat: telegraphed intents make every ordinary encounter a choice.
// A wolf shows its lunge line before it springs; a goat paws the ground
// before it charges; a sprite gathers chill. You can step off the line,
// brace and counter, throw a stone to stun, lure it onto scree or into
// the melt stream, take the high rock, or spend your gear trick — each
// answer costs something different (position, HP, stones, a turn).

import { W, H } from './world.js';

export const regionOf = (state) => state.regions[state.player.region - 1];
export const tileAt = (region, x, y) =>
  x < 0 || y < 0 || x >= W || y >= H ? '#' : region.tiles[y][x];
export const enemyAt = (region, x, y) =>
  region.enemies.find((e) => e.x === x && e.y === y && e.hp > 0);

export function passable(state, region, x, y, forEnemy = false) {
  const t = tileAt(region, x, y);
  if (t === '#' || t === 'T' || t === 'A') return false;
  if (t === state.quest.gateChar) return !forEnemy && state.player.gear === state.quest.gear;
  return true;
}

const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

function lineClear(state, region, e, p) {
  const dx = Math.sign(p.x - e.x), dy = Math.sign(p.y - e.y);
  let x = e.x + dx, y = e.y + dy;
  const tiles = [];
  while (x !== p.x || y !== p.y) {
    if (!passable(state, region, x, y, true)) return null;
    tiles.push({ x, y });
    x += dx; y += dy;
  }
  tiles.push({ x: p.x, y: p.y });
  return tiles;
}

// Work out what each nearby foe will do next turn, and say it plainly.
export function computeIntents(state) {
  const region = regionOf(state), p = state.player;
  for (const e of region.enemies) {
    e.intent = null;
    if (e.hp <= 0 || e.stunned > 0) continue;
    const dist = manhattan(e, p);
    const aligned = e.x === p.x || e.y === p.y;
    if ((e.style === 'lunge' || e.style === 'charge') && aligned && dist >= 2 && dist <= 4) {
      const tiles = lineClear(state, region, e, p);
      if (tiles) {
        const scree = tiles.some((t) => tileAt(region, t.x, t.y) === ',');
        const stream = tiles.some((t) => tileAt(region, t.x, t.y) === '~');
        e.intent = { type: e.style, tiles, dmg: e.dmg, scree, stream,
          text: `${e.name} will ${e.style === 'lunge' ? 'LUNGE' : 'CHARGE'} along the ` +
                `marked line for ${e.dmg} dmg` +
                (scree ? ' — but scree (,) crosses its line: it will slip!' :
                 stream ? ' — the melt stream (~) will break its run.' : '.') };
        continue;
      }
    }
    if (e.style === 'chill' && dist >= 2 && dist <= 4) {
      e.intent = { type: 'chill', tiles: [{ x: p.x, y: p.y }], dmg: e.dmg,
        text: `${e.name} gathers chill: ${e.dmg} dmg at range unless you break ` +
              `away, brace, or hug a pine/high rock for cover.` };
    } else if (dist === 1) {
      e.intent = { type: 'bite', tiles: [{ x: p.x, y: p.y }], dmg: e.dmg,
        text: `${e.name} is on you: ${e.dmg} dmg next turn if you stay in reach.` };
    } else if (dist <= 6) {
      e.intent = { type: 'stalk', tiles: [], dmg: 0,
        text: `${e.name} stalks closer (${dist} away).` };
    }
  }
}

function hurtPlayer(state, log, dmg, source) {
  const p = state.player, region = regionOf(state);
  let taken = dmg;
  const notes = [];
  if (p.braced) { taken = Math.max(0, taken - 2); notes.push('braced'); }
  if (tileAt(region, p.x, p.y) === '^') { taken = Math.max(0, taken - 1); notes.push('high rock'); }
  p.hp -= taken;
  log(`The ${source} hits you for ${taken}${notes.length ? ` (${notes.join(', ')})` : ''}. HP ${Math.max(0, p.hp)}/${p.maxHp}.`);
  if (p.braced && taken >= 0) {
    const foe = region.enemies.find((e) => e.hp > 0 && manhattan(e, p) <= 1);
    if (foe) { foe.hp -= 2; log(`Your brace counters the ${foe.name} for 2.`); }
  }
  if (p.hp <= 0) state.phase = 'dead';
  return taken;
}

function stepToward(state, region, e, log) {
  const p = state.player;
  const options = [[Math.sign(p.x - e.x), 0], [0, Math.sign(p.y - e.y)],
                   [Math.sign(p.x - e.x), Math.sign(p.y - e.y)]]
    .filter(([dx, dy]) => dx || dy)
    .sort(() => state.rng.next() - 0.5);
  for (const [dx, dy] of options) {
    const x = e.x + dx, y = e.y + dy;
    if (x === p.x && y === p.y) continue;
    if (!passable(state, region, x, y, true) || enemyAt(region, x, y)) continue;
    e.x = x; e.y = y;
    const t = tileAt(region, x, y);
    if (t === ',') { e.stunned = 1; log(`The ${e.name} skids on scree (,) and loses its footing!`); }
    if (t === '~') { e.stunned = 1; log(`The ${e.name} flounders in the melt stream (~) and stalls.`); }
    return;
  }
}

// Enemies act on the intents they showed you. Moving off the marked line
// really does dodge; standing on it really does hurt.
export function enemyTurn(state, log) {
  const region = regionOf(state), p = state.player;
  for (const e of [...region.enemies]) {
    if (state.phase === 'dead') return;
    if (e.hp <= 0) continue;
    if (e.stunned > 0) { e.stunned--; log(`The ${e.name} is stunned and misses its turn.`); continue; }
    const intent = e.intent;
    const dist = manhattan(e, p);
    if (intent && (intent.type === 'lunge' || intent.type === 'charge')) {
      const onLine = intent.tiles.some((t) => t.x === p.x && t.y === p.y) &&
                     (e.x === p.x || e.y === p.y);
      if (intent.scree || intent.stream) {
        const stop = intent.tiles.find((t) =>
          tileAt(region, t.x, t.y) === ',' || tileAt(region, t.x, t.y) === '~');
        if (stop && !(stop.x === p.x && stop.y === p.y)) { e.x = stop.x; e.y = stop.y; }
        e.stunned = 1;
        log(`The ${e.name} ${intent.scree ? 'slips on the scree' : 'breaks up in the stream'} — your terrain did the fighting!`);
      } else if (onLine) {
        const dx = Math.sign(p.x - e.x), dy = Math.sign(p.y - e.y);
        e.x = p.x - dx; e.y = p.y - dy;
        hurtPlayer(state, log, intent.dmg, e.name);
      } else {
        const last = intent.tiles[intent.tiles.length - 1];
        if (!enemyAt(region, last.x, last.y) && !(last.x === p.x && last.y === p.y)) {
          e.x = last.x; e.y = last.y;
        }
        log(`The ${e.name} ${intent.type === 'lunge' ? 'lunges' : 'charges'} past where you stood — dodged!`);
      }
    } else if (intent && intent.type === 'chill' && dist >= 2 && dist <= 4) {
      const cover = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) =>
        ['T', '^'].includes(tileAt(region, p.x + dx, p.y + dy)));
      hurtPlayer(state, log, cover ? Math.max(0, intent.dmg - 1) : intent.dmg,
                 `${e.name}'s chill${cover ? ' (cover blunts it)' : ''}`);
    } else if (dist === 1) {
      hurtPlayer(state, log, e.dmg, e.name);
    } else if (dist <= 7) {
      stepToward(state, region, e, log);
    }
  }
  region.enemies = region.enemies.filter((e) => e.hp > 0);
  p.braced = false;
}

export function damageEnemy(state, log, e, dmg, how) {
  e.hp -= dmg;
  if (e.hp <= 0) {
    state.player.kills++;
    log(`The ${e.name} is driven off${how ? ` (${how})` : ''}.`);
    const region = state.regions[e.home - 1];
    region.enemies = region.enemies.filter((x) => x !== e);
    return true;
  }
  log(`You hit the ${e.name} for ${dmg} (${how}). It has ${e.hp} HP left.`);
  return false;
}
