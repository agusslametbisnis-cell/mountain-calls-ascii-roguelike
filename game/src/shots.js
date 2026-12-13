// Screenshot staging (?shot=cover|quest|return|end): real game states,
// reached by setting up the same state a player could reach, then letting
// the normal render and intent code draw them. Used for the entry's
// screenshots; normal play never passes a shot parameter.

import { changePass, ENEMY_KINDS } from './world.js';

function place(state, region, x, y) {
  state.player.region = region;
  state.player.x = x;
  state.player.y = y;
  state.regions[region - 1].visited = true;
}

function addFoe(state, region, kind, x, y, name) {
  const foe = { kind, ...ENEMY_KINDS[kind], x, y, home: region,
                intent: null, stunned: 0, slipped: false };
  if (name) foe.name = name;
  state.regions[region - 1].enemies.push(foe);
  return foe;
}

export function applyShot(state, shot) {
  const p = state.player;
  const visited = { cover: [1, 2, 4], quest: [1, 2, 4, 5], return: [1, 2, 4, 7, 8], end: [1, 2, 4, 5, 7, 8] };
  for (const n of visited[shot] || []) state.regions[n - 1].visited = true;
  if (shot === 'cover') {
    // An ordinary encounter in the Saddle: a wolf's lunge line crosses
    // scree, a goat watches from the rocks, gear already in hand.
    p.gear = state.quest.gear;
    p.hp = 11; p.stones = 2; p.kills = 2; state.turn = 47;
    place(state, 5, 14, 8);
    const saddle = state.regions[4];
    saddle.enemies = saddle.enemies.filter((e) => Math.abs(e.x - 14) + Math.abs(e.y - 8) > 6);
    saddle.tiles[8][16] = ','; // scree on the wolf's line
    saddle.tiles[8][15] = '.';
    saddle.tiles[8][17] = '.';
    saddle.tiles[7][14] = '^';
    addFoe(state, 5, 'w', 18, 8);
    addFoe(state, 5, 'g', 11, 5);
    state.log = [
      'You picked up the ' + state.quest.gear + ' in region ' + state.gearRegion + '.',
      'Region 5 — The Saddle. The wind drops. Something is watching.',
      'The ridge wolf lowers its head. Its lunge line crosses scree (,).',
    ];
  } else if (shot === 'quest') {
    // Through the gate, gear in hand, clue proven true, objective in sight.
    p.gear = state.quest.gear;
    p.hp = 13; state.turn = 63;
    place(state, state.questRegion, 24, 4);
    const qr = state.regions[state.questRegion - 1];
    qr.enemies = qr.enemies.filter((e) => e.isBeast ||
      Math.abs(e.x - 24) + Math.abs(e.y - 4) > 7);
    for (let x = 25; x <= 27; x++) qr.tiles[4][x] = '.';
    state.log = [
      'The cairn clue was true: region ' + state.questRegion + ', as promised.',
      'The ' + state.quest.gateName + ' (' + state.quest.gateChar + ') was a wall without the ' +
        state.quest.gear + '. With it, a door.',
      'There it is: ' + state.quest.objectiveName + '. ' + state.quest.verb + '.',
    ];
  } else if (shot === 'return') {
    // Quest done; the pass has changed and the way home is rerouted.
    p.gear = state.quest.gear;
    p.hp = 8; p.stones = 1; p.kills = 5; state.turn = 118;
    changePass(state);
    state.justChanged = true;
    place(state, 5, 17, 11);
    const saddle = state.regions[4];
    saddle.enemies = saddle.enemies.filter((e) => Math.abs(e.x - 17) + Math.abs(e.y - 11) > 6);
    addFoe(state, 5, 'w', 20, 11, 'storm wolf');
    state.log = [
      'Quest complete. Then the mountain answered: a roar, white dust, silence.',
      'Avalanche seals region ' + state.avalanche.from + ' ↔ ' + state.avalanche.to +
        '. Meltwater has opened a lane across the Saddle.',
      'Get home to the trailhead (>) in region 1. The way back is not the way you came.',
    ];
  } else if (shot === 'end') {
    p.gear = state.quest.gear;
    p.hp = 6; p.kills = 6; state.turn = 141;
    changePass(state);
    state.phase = 'won';
    state.outcome = 'You came down through the changed pass with the quest settled, ' +
      'and the trailhead pines closed behind you. The mountain called; you answered.';
    place(state, 1, 3, 8);
    state.regions[0].enemies = [];
    state.log = [
      'The trailhead (>) — home ground.',
      'Run complete: quest settled, pass crossed twice, still breathing.',
    ];
  }
}
