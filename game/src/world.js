// World generation: a seeded pass of nine connected regions (3x3).
// The seed picks exactly one quest, the gear that gates its danger, the
// true clue, and where beasts and terrain fall. Layout corridors are kept
// clear so every seed is solvable: gear always waits before the gate.

import { makeRng } from './random.js';

export const W = 36;
export const H = 17;

export const REGION_NAMES = [
  'Trailhead Pines', 'Goat Steps', 'Meltwater Bend',
  'Scree Shelf', 'The Saddle', 'Wind Gap',
  'Old Cairns', 'Icefall Teeth', 'The High Shrine',
];

export const QUESTS = {
  relic: {
    title: 'Recover the Sun Relic',
    gear: 'crampons', gearChar: 'c', gateChar: '=', gateName: 'ice sheet',
    objectiveChar: '*', objectiveName: 'Sun Relic',
    verb: 'take the Sun Relic (*)',
    trick: 'crampon kick — 2 dmg, shoves the beast back',
  },
  curse: {
    title: 'Break the Cinder Curse',
    gear: 'ember charm', gearChar: 'e', gateChar: '&', gateName: 'cinder wall',
    objectiveChar: 'X', objectiveName: 'curse shrine',
    verb: 'shatter the curse shrine (X) — bump it twice',
    trick: 'ember flare — 2 dmg to every adjacent foe',
  },
  beast: {
    title: 'Drive Out the Pass Beast',
    gear: 'storm horn', gearChar: 'h', gateChar: ':', gateName: 'scree chute',
    objectiveChar: 'B', objectiveName: 'Pass Beast',
    verb: 'drive out the Pass Beast (B) — wound it, then blow the horn (F) beside it',
    trick: 'horn blast — stuns adjacent foes; routs the wounded Beast',
  },
};

const ENEMY_KINDS = {
  w: { name: 'ridge wolf', hp: 4, dmg: 3, style: 'lunge' },
  g: { name: 'crag goat', hp: 5, dmg: 2, style: 'charge' },
  s: { name: 'snow sprite', hp: 3, dmg: 2, style: 'chill' },
  m: { name: 'bold marmot', hp: 2, dmg: 1, style: 'nip' },
};
export { ENEMY_KINDS };

export const regionCol = (n) => (n - 1) % 3;
export const regionRow = (n) => Math.floor((n - 1) / 3);
export const regionAt = (col, row) => row * 3 + col + 1;

// Exit tile for each compass side of a region (null at the pass edge).
// Regions 1-3 are the southern foothills, 7-9 the high north, so going
// north climbs to a higher-numbered region, as the clue promises.
export function exitTile(n, dir) {
  const col = regionCol(n), row = regionRow(n);
  if (dir === 'N' && row < 2) return { x: 17, y: 0, to: regionAt(col, row + 1) };
  if (dir === 'S' && row > 0) return { x: 17, y: H - 1, to: regionAt(col, row - 1) };
  if (dir === 'W' && col > 0) return { x: 0, y: 8, to: regionAt(col - 1, row) };
  if (dir === 'E' && col < 2) return { x: W - 1, y: 8, to: regionAt(col + 1, row) };
  return null;
}
export const DIRS = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] };
export const OPPOSITE = { N: 'S', S: 'N', W: 'E', E: 'W' };

function blankRegion(n) {
  const tiles = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      row.push(x === 0 || y === 0 || x === W - 1 || y === H - 1 ? '#' : '.');
    }
    tiles.push(row);
  }
  for (const dir of ['N', 'S', 'W', 'E']) {
    const ex = exitTile(n, dir);
    if (ex) tiles[ex.y][ex.x] = '+'; // pass opening
  }
  return { n, name: REGION_NAMES[n - 1], tiles, enemies: [], items: [], visited: false };
}

function scatter(rng, region, char, count, avoid) {
  let placed = 0, guard = 0;
  while (placed < count && guard++ < 400) {
    const x = rng.range(2, W - 3), y = rng.range(2, H - 3);
    if (x === 17 || y === 8) continue;              // keep the crossroads clear
    if (region.tiles[y][x] !== '.') continue;
    if (avoid.some((a) => Math.abs(a.x - x) + Math.abs(a.y - y) < 4)) continue;
    region.tiles[y][x] = char;
    placed++;
  }
}

function freeSpot(rng, region, avoid = []) {
  for (let guard = 0; guard < 500; guard++) {
    const x = rng.range(2, W - 3), y = rng.range(2, H - 3);
    if (region.tiles[y][x] !== '.') continue;
    if (region.enemies.some((e) => e.x === x && e.y === y)) continue;
    if (region.items.some((i) => i.x === x && i.y === y)) continue;
    if (avoid.some((a) => Math.abs(a.x - x) + Math.abs(a.y - y) < 5)) continue;
    return { x, y };
  }
  return { x: 17, y: 8 };
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const questKind = rng.pick(['relic', 'curse', 'beast']);
  const quest = { kind: questKind, ...QUESTS[questKind] };
  const questRegion = rng.pick([7, 8, 9]);
  const gearRegion = rng.pick([2, 4]);
  const regions = [];
  for (let n = 1; n <= 9; n++) regions.push(blankRegion(n));

  for (const region of regions) {
    const depth = regionRow(region.n) + regionCol(region.n);
    scatter(rng, region, '#', 18 + depth * 3, [{ x: 17, y: 8 }]);   // rock
    scatter(rng, region, 'T', region.n <= 3 ? 14 : 5, []);          // pines
    scatter(rng, region, '^', 7, []);                               // high rock
    scatter(rng, region, ',', 14, []);                              // scree
    if (region.n % 3 === 0) scatter(rng, region, '~', 14, []);      // melt stream
    // ordinary encounters, tougher deeper into the pass
    const kinds = depth < 2 ? ['m', 'g'] : depth < 4 ? ['g', 'w', 'm'] : ['w', 's', 'g'];
    const count = region.n === 1 ? 1 : 2 + (depth >= 3 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const kind = rng.pick(kinds);
      const spot = freeSpot(rng, region, region.n === 1 ? [{ x: 4, y: 8 }] : []);
      region.enemies.push({ kind, ...ENEMY_KINDS[kind], x: spot.x, y: spot.y,
                            home: region.n, intent: null, stunned: 0, slipped: false });
    }
    if (region.n % 2 === 0) {
      const s = freeSpot(rng, region);
      region.items.push({ ...s, kind: 'stones', label: 'throwing stones (+3)' });
    }
    if (region.n === 3 || region.n === 6) {
      const s = freeSpot(rng, region);
      region.items.push({ ...s, kind: 'food', label: 'trail food (+4 HP)' });
    }
  }

  // The gear waits before the gate; the gate seals every way into the
  // quest region, so the gear genuinely opens the way.
  const gearSpot = freeSpot(rng, regions[gearRegion - 1]);
  regions[gearRegion - 1].items.push({ ...gearSpot, kind: 'gear',
    label: `${quest.gear} — crosses the ${quest.gateName}, F = ${quest.trick}` });
  const qr = regions[questRegion - 1];
  for (const dir of ['N', 'S', 'W', 'E']) {
    const ex = exitTile(questRegion, dir);
    if (ex) qr.tiles[ex.y][ex.x] = quest.gateChar;
    if (ex) { // gate shows from the neighbouring side too
      const back = exitTile(ex.to, OPPOSITE[dir]);
      regions[ex.to - 1].tiles[back.y][back.x] = quest.gateChar;
    }
  }
  // Objective deep in the quest region, guarded.
  const objSpot = { x: 28, y: 4 };
  qr.tiles[objSpot.y][objSpot.x] = '.';
  qr.enemies = qr.enemies.filter((e) => Math.abs(e.x - objSpot.x) + Math.abs(e.y - objSpot.y) > 3);
  if (questKind === 'beast') {
    qr.enemies.push({ kind: 'B', name: 'Pass Beast', hp: 8, maxHp: 8, dmg: 3,
                      style: 'lunge', x: objSpot.x, y: objSpot.y, home: questRegion,
                      intent: null, stunned: 0, slipped: false, isBeast: true });
  } else {
    qr.items.push({ ...objSpot, kind: 'objective', label: quest.objectiveName, hits: 0 });
  }
  regions[0].tiles[8][0] = '>'; // trailhead home
  regions[0].enemies = regions[0].enemies.filter((e) => e.x > 10);

  const dirWord = questRegion === 7 ? 'north-west' : questRegion === 8 ? 'due north' : 'north-east';
  const clue = `True clue (cairn, region 1): “${quest.objectiveName} lies ${dirWord}, ` +
    `region ${questRegion}. No one crosses the ${quest.gateName} without the ${quest.gear} — ` +
    `seek it in region ${gearRegion}.”`;

  return {
    seed, rng, quest, questRegion, gearRegion, clue, regions,
    player: { x: 4, y: 8, region: 1, hp: 14, maxHp: 14, stones: 3, gear: null,
              braced: false, kills: 0 },
    turn: 0, phase: 'seek', // seek -> return -> won | dead
    log: [], changed: false, avalanche: null,
  };
}

// The pass changes behind you: an avalanche seals one way back, meltwater
// opens a shortcut, and the storm drives fresh beasts down.
export function changePass(state) {
  state.changed = true;
  state.phase = 'return';
  // Seal the quest region's south exit (or west) with avalanche debris 'A';
  // another exit always remains, so the run home is rerouted, not ended.
  const qr = state.regions[state.questRegion - 1];
  const sealDir = exitTile(state.questRegion, 'S') ? 'S' : 'W';
  const ex = exitTile(state.questRegion, sealDir);
  qr.tiles[ex.y][ex.x] = 'A';
  const back = exitTile(ex.to, OPPOSITE[sealDir]);
  state.regions[ex.to - 1].tiles[back.y][back.x] = 'A';
  state.avalanche = { from: state.questRegion, to: ex.to };
  // Meltwater shortcut: a stream lane opens across the Saddle (region 5).
  const saddle = state.regions[4];
  for (let x = 3; x < W - 3; x++) if (saddle.tiles[12][x] === '#') saddle.tiles[12][x] = '~';
  for (const region of state.regions) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (region.tiles[y][x] === '=') region.tiles[y][x] = '~'; // ice melts
    }
    if (region.n >= 4 && region.n !== state.questRegion) {
      const spot = { x: 17, y: 3 };
      if (!region.enemies.some((e) => e.x === spot.x && e.y === spot.y) &&
          region.tiles[spot.y][spot.x] === '.') {
        region.enemies.push({ kind: 'w', ...ENEMY_KINDS.w, name: 'storm wolf',
          x: spot.x, y: spot.y, home: region.n, intent: null, stunned: 0, slipped: false });
      }
    }
  }
}
