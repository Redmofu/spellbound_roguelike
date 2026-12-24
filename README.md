# Spellbound

A phone roguelike where you draw your spells: move with the left thumb, draw glyphs with the right.

**Play:** https://redmofu.github.io/spellbound_roguelike/

On an iPhone, open the page in Safari and choose Share, then "Add to Home Screen". Opened from its icon, the game runs full screen, upright or sideways, and keeps your run.

## How this repository works

GitHub Pages serves the `main` branch as it is; there is no build step.

| Path | What it is |
|---|---|
| `index.html`, `game.js`, `glyphs.js`, `fx.js` | The game. Copied in by the tool below, so don't edit them here |
| `app/`, `manifest.webmanifest`, `sw.js` | Home screen app: icons, saved run, offline play, three.js and the font |
| `tools/update-game.mjs` | Copies a new version of the game in |

To bring in a new version:

```sh
node tools/update-game.mjs path/to/the/game/folder
```

To try it: `python3 -m http.server`, then open http://localhost:8000.

Credits: [CREDITS.md](CREDITS.md)
