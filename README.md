# Super Dario 67

A 3D platformer parody that runs from one HTML file. Open `super-dario-67.html` in Brave, Chrome or Edge on a computer.

Unofficial fan-made parody. Not affiliated with or endorsed by Dario Amodei, Anthropic or Nintendo. All models, levels, music and art are original; keep it that way.

## Changing the game

    npm install      # first time only
    npm run build    # rebuilds super-dario-67.html from src/
    npm test         # builds, then a bot plays the whole game

Edit files in `src/`, never `super-dario-67.html` (the build overwrites it).

| File | What lives there |
|---|---|
| `src/levels.js` | Platforms, enemies, tokens, signs. Start here for level tweaks |
| `src/main.js` | Movement, camera, enemies, boss, menus |
| `src/dario.js` | Dario's model and animation |
| `src/audio.js` | Music and sound effects |
| `src/tex.js` | Textures |
| `src/index.html` | Title screen, on-screen text, styling |

Ideas and bugs go in [ROADMAP.md](ROADMAP.md). Built with [three.js](https://threejs.org) (MIT).

## License

[MIT](LICENSE). The license covers the code and original assets here, not anyone's name or likeness.
