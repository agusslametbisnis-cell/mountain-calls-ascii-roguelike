# mountain-calls-ascii-roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/agusslametbisnis-cell/mountain-calls-ascii-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/agusslametbisnis-cell/mountain-calls-ascii-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

**When the Mountain Calls** — an original desktop-browser ASCII roguelike for the [bounty page](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890). One `@` adventurer crosses a seeded mountain pass of nine connected regions, one keyboard turn at a time.

![An ordinary encounter: a wolf's telegraphed lunge crosses scree](screenshots/1-encounter.jpg)
![Through the gear gate, objective in sight](screenshots/2-quest.jpg)
![The pass changed behind you: avalanche and storm wolves](screenshots/3-return.jpg)
![Run won: home by the trailhead pines](screenshots/4-end.jpg)

## The run

- **One seed, one quest.** Each seed sets exactly one quest — recover the Sun Relic, break the Cinder Curse, or drive out the Pass Beast — in one of the high regions (7–9). A true cairn clue names the region, the gate, and where the gear waits.
- **Gear gates the danger.** Crampons cross the ice sheet, the ember charm crosses the cinder wall, the storm horn crosses the scree chute. Without the gear the gate is a wall; with it, a door — and each piece of gear is also a combat trick (`F`).
- **Ordinary encounters are the game.** Wolves telegraph their lunge line (`!`), goats paw before charging, snow sprites gather chill. Every answer costs something different: step off the line (free, loses ground), brace `B` (take less, counter 2), throw a stone `T` (stun, limited), spend the gear trick `F`, bump-attack, or lure the foe across scree `,` or melt stream `~` and let the terrain fight. High rock `^` gives +1 damage and −1 taken; pines `T` blunt chill.
- **The pass changes behind you.** Settle the quest and an avalanche seals your way back, ice melts to streams, a meltwater lane opens across the Saddle, and storm wolves descend. The run only ends when you reach the trailhead `>` in region 1 — or when you die. Death ends the run and reports its outcome.

## Controls

- Move: arrow keys / `WASD` · bump a foe to attack
- `B` brace · `T` throw stone · `F` gear trick · `.` wait
- `R` restart seed · `N` new seed · share a run with `?seed=MOUNTAIN-7`

## Run it

```sh
# play: serve game/ with any static server, then open it in a desktop browser
python3 -m http.server --directory game 8080
# hand in / verify the dossier:
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Credits: original ASCII art and code; no external asset packs used.

---

Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards
