<div align="center">

[![Super Dario 67: a cartoon man with curly hair and glasses says "It's me, Dario!" in front of a castle](media/hero.png)](https://brettmboggs.github.io/super-dario-67/)

# SUPER DARIO 67

**A man. A castle. A paperclip with anger issues.**

### [▶ PLAY IT IN YOUR BROWSER](https://brettmboggs.github.io/super-dario-67/)

![price: free](https://img.shields.io/badge/price-free-7be07b) ![installs required: 0](https://img.shields.io/badge/installs_required-0-57c8ff) ![sparks: 6... 7](https://img.shields.io/badge/sparks-6..._7-ff6a4d) ![handrails: 0](https://img.shields.io/badge/handrails-0-ffd25e) ![license: MIT](https://img.shields.io/badge/license-MIT-b79bff)

</div>

## The story

The Sparks are missing. The castle is locked. Somewhere behind the big door, something is counting paperclips.

Only one man can run, jump and ground pound his way through three worlds to stop it. He has curly hair, round glasses, and the number 67 on his back for reasons nobody will explain.

![Dario jumping through grassy hills, a lava-filled server room, the clouds and a boss arena](media/gameplay.gif)

## The worlds

| | |
|---|---|
| ![Grassy hills with a tiered mountain](media/hills.png) | **Gradient Descent Hills**<br>The Spark is at the top, so this is technically gradient *ascent*. Please don't tell the hill. Watch out for local minimums. They're cozy. That's how they get you. Follow the dirt paths out to a foot race with Sam, the Local Maximum, a data lake and a random forest. |
| ![Server racks rising out of lava](media/foundry.png) | **The GPU Foundry**<br>Floor temperature: yes. Home to a whole country of geniuses, not one of whom built a handrail. |
| ![Floating islands and clouds](media/clouds.png) | **Cloud Compute**<br>It's just someone else's sky. Some platforms are preemptible and will be reclaimed shortly after you stand on them. |
| ![A giant angry paperclip in an arena](media/boss.png) | **The Paperclip Maximizer**<br>It had one goal. You are in the way of it. |

There's also a fourth painting. It's still training. Deal with the paperclip and it might finish.

## The other story

Somebody named Chip lives under this game. He's a graphics card with great hair, and he keeps a diary.

Each of the first three worlds has a **cracked heart tile**. Ground pound it and you fall into a secret map with one page of the diary at the end. Find all three and a painting on the front of the castle opens:

- **Attention Is All You Need.** A gala where the floor only exists while a spotlight is on it. Dario brought one flower. Sam brought all of them.
- **Mars.** Half the gravity, no guardrails, and a rocket with an uninvited guest at the wheel. Opens after the dance.

<details>
<summary><b>Where are the hearts? (spoilers)</b></summary>

| World | Heart | Leads to |
|---|---|---|
| Gradient Descent Hills | In the Local Minimum, the dip on the left side | The Local Minimum, a glowing cave |
| The GPU Foundry | On the far right island, past the moving platforms | The Cooling Tower, a ride up on the wind |
| Cloud Compute | On the island to the right of the start | Cold Storage, which is mostly ice |

Tokens you find down there count toward the world you came from.

</details>

## Controls

| | Keyboard | PS5 controller | Phone |
|---|---|---|---|
| Move / look | WASD / mouse | Sticks | Left thumb / drag on the right |
| Jump | Space | ✕ | Jump |
| Crouch, or ground pound in the air | Shift | R2 | Crouch |
| Punch, or dive in the air | F or click | □ | Punch |
| Pause | Esc | Options | Top corner |
| Mute (no judgment) | M | | |

Volume and camera speed are in the pause menu.

<details>
<summary><b>Fancy moves</b></summary>

| Move | How |
|---|---|
| Double and triple jump | Keep running and jump again each time you land |
| Long jump | Run, crouch, jump (on a phone, slide your thumb from Crouch to Jump) |
| Backflip | Stand still, crouch, jump |
| Side flip | Run one way, reverse, jump |
| Wall kick | Jump at a wall, then jump again |

</details>

## FAQ

**Why 67?**
6... 7.

**That isn't an answer.**
It started as 7 Sparks, and the door still takes 6: two from each world. Each world gives you a Spark for 67 tokens. It's load-bearing.

**Does it run on my phone?**
It does now. Turn it sideways. Dario insisted on a thumbstick.

**What happens when I run out of health?**
Context window exceeded. You get a fresh one.

**Are the ghosts dangerous?**
They're hallucinations. They look very confident. Jump on them anyway.

**Is this official?**
Extremely not. See the bottom of the page.

## Tinkering

The whole game builds into one HTML file. [Download it](super-dario-67.html), double-click, and it works offline.

```sh
npm install      # first time only
npm run build    # rebuilds the game from src/
npm test         # a bot speedruns the game and tattles if you broke something
npm run media    # re-films the pictures on this page (needs ffmpeg)
```

Edit `src/`, never `super-dario-67.html`, which gets overwritten on every build. The tests need a Chromium-based browser; set `CHROME=/path/to/browser` if they can't find yours.

| File | What lives there |
|---|---|
| `src/levels.js` | Platforms, enemies, tokens, signs. **Start here** |
| `src/main.js` | Movement, camera, enemies, the paperclip's feelings |
| `src/maps-chip.js` | The secret maps, the gala and Mars |
| `src/chip.js`, `src/cast.js` | Chip's story: cutscenes, the rocket fight, and how everyone looks |
| `src/touch.js` | Thumbstick and buttons for phones |
| `src/dario.js` | Dario, who is mostly spheres (70 of them are attempted hair) |
| `src/audio.js` | Music and sound effects, all made of math |
| `vo/` | Voice lines, performed by a real human with a real microphone |
| `src/tex.js` | Textures, also math |
| `src/index.html` | Title screen and on-screen text |

### Let a robot do it

`./local-ai.sh` points the Codex CLI at a model running on your own computer through LM Studio. Settings are explained at the top of the script. Agents get their instructions from [AGENTS.md](AGENTS.md). Yes, an AI works on the game about the AI guy. We noticed too.

Want to help? Read [CONTRIBUTING.md](CONTRIBUTING.md), then raid the [roadmap](ROADMAP.md).

## The serious bit

This is an unofficial fan-made parody. It is not affiliated with or endorsed by Dario Amodei, Anthropic, Sam Altman, OpenAI, Elon Musk, SpaceX or Nintendo, and nothing in it is a real quote or a real event. Chip is made up, and so is everything anyone does about him. The models, levels, music and art are original. The voice lines were recorded for this game by its author. They are not the voice of Dario Amodei, Sam Altman or Elon Musk, real or generated.

Code and original assets are [MIT licensed](LICENSE). That doesn't cover anyone's name or likeness. Built with [three.js](https://threejs.org) (MIT).
