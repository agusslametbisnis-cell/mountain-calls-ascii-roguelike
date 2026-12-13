// Rendering: the ASCII map, the quest/clue/gear panel, the tactical
// choice panel, and the 3x3 pass map. Everything the brief asks for is
// named on screen, readable at a glance and in a shrunk screenshot.

import { W, H, regionCol, regionRow } from './world.js';
import { regionOf, tileAt } from './combat.js';

const COLORS = {
  '@': '#ffd479', '#': '#5b7186', 'T': '#4fae62', '^': '#c9a86a', ',': '#a08b62',
  '~': '#4fb3d9', '+': '#8fd0ff', '>': '#9fe8a9', 'A': '#e8eef4',
  'w': '#ff7a6b', 'g': '#ffb36b', 's': '#bfe9ff', 'm': '#d9a0ff', 'B': '#ff4d6d',
  '*': '#ffe45e', 'X': '#ff4dd2', 'c': '#9fe8a9', 'e': '#ffb36b', 'h': '#9fe8a9',
  '!': '#ff9d7a', 'o': '#d7e3ee',
};
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function mapHtml(state) {
  const region = regionOf(state), p = state.player;
  const intentTiles = new Set();
  for (const e of region.enemies) {
    if (e.intent && e.intent.tiles) {
      for (const t of e.intent.tiles) intentTiles.add(`${t.x},${t.y}`);
    }
  }
  const itemAt = new Map(region.items.map((i) => [`${i.x},${i.y}`, i]));
  const enemyAtMap = new Map(region.enemies.filter((e) => e.hp > 0)
    .map((e) => [`${e.x},${e.y}`, e]));
  let html = '';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let ch = tileAt(region, x, y);
      const item = itemAt.get(`${x},${y}`);
      if (item) {
        ch = item.kind === 'gear' ? state.quest.gearChar
           : item.kind === 'objective' ? state.quest.objectiveChar
           : item.kind === 'food' ? 'f' : 'o';
      }
      const foe = enemyAtMap.get(`${x},${y}`);
      if (foe) ch = foe.kind;
      if (x === p.x && y === p.y) ch = '@';
      const marked = intentTiles.has(`${x},${y}`) && ch !== '@' && !foe;
      if (marked && ch === '.') ch = '!'; // scree/stream keep their glyph, highlighted
      const color = COLORS[ch] || (ch === state.quest.gateChar ? '#ff9d7a' : '#93a9bd');
      const style = `color:${color}` +
        (ch === '@' || ch === 'B' || ch === '*' ? ';font-weight:700' : '') +
        (marked ? ';background:#5a2318;border-radius:2px' : '');
      html += `<span style="${style}">${esc(ch)}</span>`;
    }
    html += '\n';
  }
  return html;
}

function passMap(state) {
  const cell = (n) => {
    let mark = ' ';
    if (n === state.player.region) mark = '@';
    else if (n === state.questRegion) mark = '*';
    else if (n === state.gearRegion && !state.player.gear) mark = 'g';
    else if (state.regions[n - 1].visited) mark = '·';
    return `[${n}${mark}]`;
  };
  const hLink = (a, b) => state.avalanche &&
    ((state.avalanche.from === a && state.avalanche.to === b) ||
     (state.avalanche.from === b && state.avalanche.to === a)) ? 'X' : '-';
  const vLink = (a, b) => state.avalanche &&
    ((state.avalanche.from === a && state.avalanche.to === b) ||
     (state.avalanche.from === b && state.avalanche.to === a)) ? 'X' : '|';
  const lines = [];
  for (const a of [7, 4, 1]) { // north (7-9) on top, trailhead (1) below
    lines.push(`${cell(a)}${hLink(a, a + 1)}${cell(a + 1)}${hLink(a + 1, a + 2)}${cell(a + 2)}` +
      (a === 7 ? '   @ you   * quest' : a === 4 ? '   g gear  · visited' : '   X avalanche'));
    if (a > 1) lines.push(` ${vLink(a, a - 3)}    ${vLink(a + 1, a - 2)}    ${vLink(a + 2, a - 1)}`);
  }
  return lines.join('\n');
}

function tacticsHtml(state) {
  const region = regionOf(state), p = state.player;
  const foes = region.enemies.filter((e) => e.hp > 0 && e.intent && e.intent.type !== 'stalk')
    .sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y)) -
                    (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)));
  const onHigh = tileAt(region, p.x, p.y) === '^';
  if (!foes.length) {
    return `<p>No foe has a line on you. Choose your ground before one does:</p>` +
      `<p>^ high rock: +1 dmg, −1 taken · , scree &amp; ~ stream: lunges slip/stall · ` +
      `T pines: cover vs chill.</p>` +
      `<p>Bump a foe to attack (2 dmg${onHigh ? ', 3 from up here' : ''}). ` +
      `<span class="key">B</span> brace · <span class="key">T</span> stone (${p.stones}) · ` +
      `<span class="key">F</span> ${p.gear ? state.quest.trick : 'gear trick (find the gear first)'}.</p>`;
  }
  const e = foes[0];
  const braceTaken = Math.max(0, e.intent.dmg - 2 - (onHigh ? 1 : 0));
  return `<p><b class="bad">${esc(e.intent.text)}</b></p>` +
    `<p>• <b>Step off the ! line</b> — free, costs your ground. ` +
    `<span class="key">B</span> <b>Brace</b> — take ${braceTaken}, counter 2.</p>` +
    `<p>• <span class="key">T</span> <b>Stone</b> — stun it (${p.stones} left). ` +
    (p.gear ? `<span class="key">F</span> <b>${esc(state.quest.trick)}</b>.</p>` : '</p>') +
    `<p>• <b>Bump it</b> — ${onHigh ? 3 : 2} dmg now, eat the reply if it lives (${e.hp} HP). ` +
    `Or lure it across , / ~ and let terrain fight.</p>`;
}

export function render(state, els) {
  const region = regionOf(state), p = state.player;
  region.visited = true;
  els.seed.textContent = state.seed;
  els.turn.textContent = state.turn;
  els.regiontitle.textContent =
    `Region ${region.n} of 9 — ${region.name}` +
    (state.phase === 'return' ? '  ·  THE PASS HAS CHANGED — get home to region 1 (>)' : '');
  els.map.innerHTML = mapHtml(state);
  els.legend.innerHTML =
    `@ you · w wolf · g goat · s sprite · m marmot · B Beast · # rock · T pine · ` +
    `^ high rock · , scree · ~ stream · + pass opening · ${esc(state.quest.gateChar)} ` +
    `${esc(state.quest.gateName)} (needs ${esc(state.quest.gear)}) · A avalanche · ! foe's marked line`;
  const hearts = '♥'.repeat(Math.max(0, p.hp)) + '·'.repeat(Math.max(0, p.maxHp - p.hp));
  els.quest.innerHTML =
    `<p>HP <span class="hp">${hearts}</span> ${Math.max(0, p.hp)}/${p.maxHp} · stones ${p.stones} · foes driven off ${p.kills}</p>` +
    `<p><b>Quest:</b> ${esc(state.quest.title)} — ${esc(state.quest.verb)}, then return to the trailhead (&gt;) in region 1.</p>` +
    `<p class="warn">${esc(state.clue)}</p>` +
    `<p><b>Gear:</b> ${p.gear ? `<span class="good">${esc(p.gear)}</span> — crosses the ${esc(state.quest.gateName)}; F = ${esc(state.quest.trick)}`
                              : `<span class="bad">none yet</span> — the ${esc(state.quest.gateName)} (${esc(state.quest.gateChar)}) will turn you back`}</p>`;
  els.tacticbody.innerHTML = tacticsHtml(state);
  els.passmap.textContent = passMap(state);
  els.log.innerHTML = state.log.slice(-3).map((l) => `<p>${esc(l)}</p>`).join('');
  if (state.phase === 'won' || state.phase === 'dead' || state.justChanged) {
    els.banner.style.display = 'block';
    if (state.phase === 'won') {
      els.bannertitle.textContent = '🏔 THE MOUNTAIN LETS YOU GO — RUN WON';
      els.bannerbody.innerHTML = `<p>${esc(state.outcome || '')}</p>` +
        `<p>Seed ${esc(state.seed)} · ${state.turn} turns · HP ${Math.max(0, p.hp)}/${p.maxHp} · ` +
        `${p.kills} foes driven off. <span class="key">R</span> replay seed · <span class="key">N</span> new seed.</p>`;
    } else if (state.phase === 'dead') {
      els.bannertitle.textContent = '✝ THE MOUNTAIN KEEPS YOU — RUN ENDED';
      els.bannerbody.innerHTML = `<p>${esc(state.outcome || 'Death ends the run.')}</p>` +
        `<p>Seed ${esc(state.seed)} · survived ${state.turn} turns · reached region ${p.region} of 9. ` +
        `<span class="key">R</span> retry this seed · <span class="key">N</span> new seed.</p>`;
    } else {
      els.bannertitle.textContent = '⚠ THE PASS HAS CHANGED BEHIND YOU';
      els.bannerbody.innerHTML = `<p>Avalanche seals region ${state.avalanche.from} ↔ ${state.avalanche.to} (A / X on the pass map). ` +
        `Ice has melted to streams, a meltwater lane opened across the Saddle (region 5), ` +
        `and storm wolves are down. The way home is not the way you came.</p>`;
    }
  } else {
    els.banner.style.display = 'none';
  }
}
