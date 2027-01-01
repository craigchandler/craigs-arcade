# Adding games to Craig’s Arcade

Craig’s Arcade is a small family collection of mobile browser games. Keep the site fast, playable without accounts and usable offline for local games. Use Australian English. Match the existing launcher and let each game keep its own visual style.

## Find the files

- GitHub Pages serves `docs/` from `main`. Files outside that directory are development files. Keep `docs/CNAME` set to `play.craigchandler.xyz` and keep `docs/.nojekyll` in place.
- `docs/games.json` supplies the card order, favourites, random selection and offline game list. Add one entry per game. The launcher renders cards automatically.
- The landing page lives in `docs/index.html`, `docs/arcade.css` and `docs/arcade.js`. The launcher and importer share link and path checks in `docs/catalogue.mjs`. The root service worker is `docs/sw.js`. There is no build step or package installation.
- Read the current game, catalogue and nearest example before editing. Keep unrelated changes intact. Preserve the original standalone game file when importing a copy.

## Import a local game

1. Pick a short, unique, stable ID such as `orbit-run`. Use lowercase ASCII letters, digits and single hyphens. The folder, public URL and catalogue ID must agree. Keep existing IDs stable so saved favourites and shared links continue to work.
2. For a single HTML file, run the importer from the repository root. The title determines the ID. Inspect the resulting folder and catalogue diff. The optional last argument supplies the cover.

```sh
node add-game.mjs /path/to/game.html "Orbit Run" "Arcade" 1 /path/to/cover.webp
```

3. For a multi-file game, create `docs/orbit-run/index.html`, copy the game’s local files alongside it and append an object to the catalogue. Use the same process for manual imports. This example assumes the listed assets exist.

```json
{
  "id": "orbit-run",
  "title": "Orbit Run",
  "category": "Arcade",
  "players": 1,
  "cover": "cover.webp",
  "assets": ["game.js", "game.css", "sounds/jump.wav"]
}
```

4. Use the actual player count and a short genre. Keep the existing game order unless asked to change it. Omit `assets` for a self-contained game. The worker already loads the game directory and optional cover. List all additional runtime files, including sounds, fonts and sprites, relative to the game folder. Match filename case exactly.
5. Review the imported HTML. The helper inserts the launcher's `arcade-https` script in the published copy. For a manual import, copy that script after the character encoding declaration, before other scripts. Add the return link, icon and manifest yourself. For updates, edit the existing game in place, preserve its public path, refresh its asset list and check that existing saves still load.
6. Add a row to the game table in `README.md` and keep the About panel and page description in `docs/index.html` accurate.

## Link an externally hosted game

1. Verify the deployed game over HTTPS and start a round before publishing its card. Keep the engine, source, licences, saves and deployment in the game’s own project. Never mirror the game into this repository.
2. Use a unique, stable ID as for a local game. The importer derives it from the title and copies only the supplied cover. Use the optional final flag `--same-tab` for current-tab navigation.

```sh
node add-game.mjs --external "https://games.example.org/orbit/" "Orbit" "Puzzle" 1 /path/to/cover.webp
```

3. For a manual addition, put the artwork in `docs/<id>/` and append an entry like this one. The URL must be absolute HTTPS without credentials. Use a JSON boolean for `openInNewTab`. Omitting it defaults to a new tab. Omit both link fields on local games.

```json
{
  "id": "nethack-lantern",
  "title": "NetHack Lantern",
  "category": "Roguelike",
  "players": 1,
  "cover": "cover.webp",
  "url": "https://nethack.craigchandler.xyz/",
  "openInNewTab": true
}
```

4. Do not add `index.html`, a redirect page or `assets` for an external game. Keep the cover path relative to the ID folder. The worker must fetch only the local artwork for that entry. Keep `noopener noreferrer` on both link modes. Update the README table, page description and About panel.
5. Check search by title and category, the external icon, favourites and random play. Go offline and reload. Confirm the cover and heart remain available, **Internet required** replaces Play, and random selection skips unavailable games. Reconnect and check that the link works again.

## Match the arcade

- Create an original, full-bleed 2:1 pixel-art cover depicting the game. Use existing covers as style references. Aim for bold silhouettes, clear colour separation, stepped pixel edges and deep indigo shadows. Put the main subject near the centre and keep its important details clear of the heart button in the top right. Avoid titles, logos, borders and interface overlays.
- Prefer an optimised `cover.webp`. Check it as a small card. The launcher crops its edges differently on phones and desktops. Omit the cover field only when a placeholder is intended. Keep unused source artwork out of the published directory.
- For local games, use a relative link in the pause, settings or help menu and on end screens. It must work after someone opens the game directly or from the installed arcade. Avoid covering gameplay or relying on browser history.

```html
<!-- In the head -->
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" href="../assets/arcade.svg">
<link rel="manifest" href="../manifest.webmanifest">

<!-- In the game menu, styled to match the other controls -->
<a href="../">Back to arcade</a>
```

- Make controls usable by touch without hover. Aim for 44 CSS pixels per touch target. Account for screen cut-outs, changing browser toolbar height, orientation changes and keyboard focus. Start sound after a user gesture. Include a mute option for sound effects.
- Use relative URLs for local games and all arcade assets. The site may run at the domain root or under `/craigs-arcade/`. Keep required resources local and use the shared service worker. A catalogue addition normally requires no service worker edit.
- Local games share one origin. Prefix storage keys with the game ID and version. Handle unavailable storage and malformed saves gracefully. Never clear shared storage or other games’ caches. Keep secrets, personal data, analytics and third-party trackers out of the public files. Retain required asset and font licences.

## Verify and deliver

Run these from the repository root with Node.js 18 or newer. Use the local HTTP server for interactive checks.

```sh
node add-game.mjs --check
node --test
git diff --check
python3 -m http.server 8080 --bind 127.0.0.1 --directory docs
```

- Open [the local arcade](http://127.0.0.1:8080/). Check the new card at a narrow phone width, in landscape and on desktop. Test the full card, Play, search, favourites and random selection.
- Start a real round, perform a game action, return to the arcade and reopen the game. Check progress if supported. Confirm another game still opens and has retained its saves.
- After the first online load and service worker activation, test offline reload, local game launch, sound and return navigation. Check for missing assets, console errors and broken direct links.
- Review the final file list. Include the cover, game folder, catalogue and relevant documentation. Follow the requested branch or PR workflow. A push to main publishes the site. When publishing, verify the Pages deployment and test the live game URL. Report what passed and anything you could not verify.
