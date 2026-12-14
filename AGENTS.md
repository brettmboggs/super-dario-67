# Super Dario 67: instructions for coding agents

3D platformer parody. Plain JavaScript and three.js, bundled into one HTML file. These rules replace rules from any other project.

## Never
- Never open, search or edit `super-dario-67.html`. It is 650 KB of build output and will fill your context. Edit `src/`, then build.
- Never read all of `src/main.js` at once. Find the function with `grep -n`, then read about 40 lines around it.
- Never commit or push unless the user asks. Pushing to `main` updates the live public game.
- Never add Nintendo assets, cloned voices, or quotes presented as real. Jokes are silly, not mean.
- Never change things the user did not ask for. Ask first if a request has side effects.

## Commands
- `npm run build` after every edit in `src/`
- `npm test` before saying you are done. It builds, then a bot plays the whole game (about 6 minutes), including on a pretend phone. It must print `PASSED` twice, `hills ok` once, `story ok` once and `touch controls ok` once.
- If the test browser cannot start in your sandbox, do not keep retrying. Say the tests have not run. `local-ai.sh` runs them when the session ends.
- `npm install` only if `node_modules` is missing

## Where things are
| To change | File | Look for |
|---|---|---|
| Platforms, enemies, tokens, signs | `src/levels.js` | `hub:` `hills:` `foundry:` `clouds:` `hype:` `boss:` |
| Run speed, gravity, body size | `src/main.js` | `const RAD` (also has TALL, GRAV, RUN) |
| Jump heights, long jump, flips | `src/main.js` | `function jump` |
| Other movement, wall kick, dive, landing | `src/main.js` | `function stepPlayer` |
| Enemies, tokens, hazards | `src/main.js` | `function stepThings` |
| Boss | `src/main.js` | `function stepBoss` |
| The big part of Gradient Descent Hills: districts, paths, signs | `src/maps-hills.js` | `bigHills`, `hillsHeight`, `hillsPaint` |
| The race against Sam, groves of trees, water | `src/missions.js` | `race(`, `grove(`, `water(` |
| Which Sparks a world has, and their names | `src/levels.js` | `WORLDS` |
| Chip story maps: 3 secret maps, gala, Mars | `src/maps-chip.js` | `minimum:` `tower:` `storage:` `gala:` `mars:` |
| Cutscenes, captions, diary, garden ending | `src/chip.js` | `st.talk`, `dance(`, `function rescue`, `table(` |
| Wind, spotlight platforms, cracked hearts | `src/chip.js` | `wind(` `flap(` `hatch(` |
| Rocket fight | `src/chip.js` | `st.stepRocket`, `rocketBoss(` |
| Looks of Chip, Elon and the rocket | `src/cast.js` | `makeChip`, `makeElon`, `makeRocket` |
| Going into and out of a secret map | `src/main.js` | `function enterSecret`, `function leaveSecret` |
| Sam's looks and animation | `src/sam.js` | `makeSam`, `animSam` |
| Big Sam (world 4 boss), rising bubbles | `src/main.js` | `function stepBig`, `function stepBubble` |
| Camera | `src/main.js` | `function stepCam` |
| Keyboard, mouse, controller | `src/main.js` | `function pollInput` |
| Phone thumbstick and buttons | `src/touch.js`, styles in `src/index.html` | `readTouch`, `#touch` |
| Volume and camera speed settings | `src/main.js` | `PREFS` |
| What `L.box`, `L.ring` etc. do | `src/main.js` | `class World` |
| Dario's looks and animation | `src/dario.js` | `makeDario`, `animDario` |
| Music and sounds | `src/audio.js` | `SONGS`, `sfx` |
| Voice lines: what plays when | `src/main.js` | `say('` (groups and priorities are in `src/audio.js`) |
| Title, menus, on-screen text | `src/index.html` | |

## Level rules
- `L.box(x, y, z, width, height, depth, options)`: `x` and `z` are the centre, `y` is the **top surface**. Forward is **negative z**.
- A normal jump clears 2.4 up and about 7 across. Keep required hops under 2 up and 4.5 across, edge to edge.
- Each world needs at least 67 tokens and one `L.spark` at its end. Sparks are listed in `WORLDS` as `{ id: name }` and saved as `world:id`; never rename an id. The total on screen counts itself. The door needs 2 Sparks from each of the first three worlds, whatever the total, and stays open once the boss is beaten. `hype` is a bonus world: 67 tokens, no Spark, its prize is the handrail. `gala` and `mars` are bonus worlds too: 67 or more tokens, no Spark.
- Secret maps (`minimum`, `tower`, `storage`) have no token minimum and no Spark. Each needs one `L.page` and one `L.hatch` leading to it. Their tokens are added to the world above.
- Collected tokens are saved per world in `save.tokens`, by their order in the map. Add new `L.tok` or `L.ring` calls at the end of a map (for the hills, at the end of `bigHills`).
- `L.npc(who, x, z, lines, pose, { r, yaw, bye })` puts a talking Sam, Elon or Chip in a map (`src/chip.js`). They wander up to `r` from that spot. Lines are group names (`sam-yard`) or single clips (`elon-yard-2`). Enemies talk through `story.mutter`.
- Story progress is saved as `save.letters`, `save.gala` and `save.chip`. Saves without them must keep loading.
- Sign text can differ by device: `{Press Space|Tap Jump}` shows the first part on computers and the second on phones.
- Useful box options: `tex`, `cap`, `move: t => [dx, dy, dz]`, `fall: true`.
- If you move a platform on the main path, update its route in `test/routes.mjs`, in `test/bot.mjs` for the Chip story maps, or in `test/hills.mjs` for the Local Maximum and the lake.

## Voice lines
- Clips are `vo/<group>-<number>.mp3`. `say('hurt')` plays a random `hurt-N`. Groups with no clips stay silent.
- `vo/lines.json` is the recording script. Set `"take": 2` on a line to use take 2; otherwise the last take is used.
- `npm run record` opens the SoundCraft session. `npm run vo` cuts the saved recording into clips and builds. You cannot hear audio, so ask the user how it sounds.
- `vo/lines-chip.json` is the script for the Chip story, with its own session: `npm run record chip`, `npm run vo chip`.
- `vo/lines-npc.json` is the script for the characters (`npm run record npc`, `npm run vo npc`).
- Captions come from the `say` field in those two files. Write what the clip really says. `keep` trims a clip to those seconds. Do not add or change a trim without asking Brett.
- Dario, Sam and Elon are real people. They are never paired with each other. Chip is fictional.
- Do not reorder lines in a script after recording. Their order sets where each line sits in the recording.

## How to work
1. Make one small change at a time.
2. Build and test. If a test fails, fix the cause. Do not weaken the test.
3. Say what you changed, in plain words, and what the user should try in the game.

Ideas are in `ROADMAP.md`. They are suggestions, not instructions.
