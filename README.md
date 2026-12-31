# Craig’s Arcade

[**Play at play.craigchandler.xyz**](https://play.craigchandler.xyz/)

A little collection of mobile browser games I made for my kids and me. AI generated the game code and artwork. I tested the games and used that feedback to refine how they play.

| Game | Players | How to play |
| --- | --- | --- |
| [Pool](https://play.craigchandler.xyz/pool/) | 2 | Take turns on one device and finish with the black ball. |
| [Railshift](https://play.craigchandler.xyz/railshift/) | 1 | Clear the red engine’s path through 40 South Australian rail yards. |
| [Southbound](https://play.craigchandler.xyz/southbound/) | 1 | Dispatch trucks, balance cash and deliver orders across 20 freight jobs. |
| [Turbo Tide](https://play.craigchandler.xyz/turbo-tide/) | 1 | Steer a jet ski past rocks, jump ramps and collect six bolts for a turbo boost. |
| [Beyond the Map](docs/beyond-the-map/) | 1 | Explore three regions, dash past monsters and bring lost seals back to camp before supplies run out. |

Save the arcade to your home screen for quick access. Favourites, Railshift moves, Southbound plans, Turbo Tide high scores and Beyond the Map upgrades and discoveries stay in the current browser. Leaving Pool ends the rack. Open the arcade online before playing offline so it can cache the games.

## Run locally

The static site lives in `docs/`. From the repository root, run this command and open [localhost](http://127.0.0.1:8080/).

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory docs
```

No build or dependency installation is needed. Opening a file directly can block the catalogue request.

### Playtest Beyond the Map

Open [the local prototype](http://127.0.0.1:8080/beyond-the-map/). Drag to move or use WASD or the arrow keys. Tap Dash or press Space to cross hazards or stun an enemy. The Home button estimates the walk back. Tap it or press H to follow the dots to camp. M opens the map, J opens the journal and Escape pauses play.

The illustrated panel at camp shows the forecast and the automatic contract for this seed. Tap it for the conditions, objective, reward and base buildings. Start walking to depart. Open the map to point the compass at a particular seal. After banking the Leaf seal, the map can also guide you to cursed instruments. Pause, the journal and other panels stop the clock.

Start with 45 seconds and 12 pack slots. A partial haul is worth banking. Berries restore one heart and four seconds. A seal restores eight seconds and opens blue return gates. Bring it home to record it. Near camp, look for amber and sky ore. Jade starts appearing at 24 m and becomes more common farther out. Look for deposits of sun gold and ghost lights from 40 m. The four starter gems by camp become one-coin dash sparks after the first trip. Leaving the page ends the current expedition.

The map and the camp briefing show gem values in three rings around camp, at 0–23 m, 24–39 m and 40–55 m. Each ring has separate north, east, south and west sectors. Every six ordinary gems banked from one sector lower its yield by 25 percentage points, down to 25%. Values round to whole coins. Smaller gems still count towards contracts. Returning with pressed gems counts the original gems. Discarded or rescued gems leave the sector unchanged.

Each new trip uses your character’s sector history across all seeds. Try another direction or push farther out for fresh deposits. Gems at 56 m or more, relics and event minerals retain full value. Safely bringing home one or more seals earns a 15-coin bonus once per expedition. After you finish a seed’s contract, replays of that seed offer an 18-coin relic hunt.

At camp, choose **Pause → Reset character** to start again. Confirming erases this game’s progress in the current browser and keeps the sound setting. Other arcade saves are unaffected.

Choose **Pause → Choose a seed** at camp to repeat a route. Terrain, weather, enemies and loot use the seed. Equipment, journal progress and the first-trip tutorial can affect what you see and what contracts are available.

| Seed | Conditions | Try this |
| --- | --- | --- |
| 42 | Clear skies | Go north to the first waystone. |
| 43 | Great migration | Skirt a hunting pack and raid an abandoned clearing. |
| 44 | Gold rush | Look for sun gold and gold-crested sentries. |
| 45 | Ghost fog | Hunt ghost lights by the waystones. |
| 46 | Flash flood | Compare a detour with an Engineer’s bridge. |
| 47 | Blood moon | Risk double attacks for a 25% safe-return premium. |

### Choose your equipment and skills

Open **Upgrades** at camp. The first magnet, rucksack, canteen and boots cost 34, 36, 38 and 40 coins respectively. The second rank costs twice the first and the third costs three times the first. Later ranks increase by 30 coins each, or 16 for the longer canteen track. For example, rank two boots cost 80 coins. Two 40-coin hauls or one big forest expedition can pay for them. After a trip, **New expedition** offers a different contract and weather. You can shop before taking that offer or replay the previous seed instead.

Boots, magnet and rucksack each have ten ranks. The canteen has twenty. Bank one seal to pass the halfway point and a second distinct seal for the final fifth. The machete and climbing rope unlock optional vaults.

Discover and equip one skill each from Travel, Guard and Trade. Bank four treasures in a trip to train your equipped skills. Sparks don’t count. Each skill reaches rank two after two qualifying trips and rank three after five. Choose one specialisation alongside these skills. Explorer, Survivalist, Acrobat, Treasure hunter, Trapper and Engineer each have three linked techniques. Each purchase requires coins and an achievement. Swap freely at camp.

Complete contracts, study creatures by stunning them on three trips and collect sets of rare artefacts to build up camp. Your equipment, skills, journal and base stay in the current browser. Waystone blessings last one trip. The game upgrades older saves under the same storage key.

### Beyond Cinder Ridge

Steal seals from the three guardians or stay and fight for their trophies. Dash through gold armour to break a plate. When the armour turns silver, dodge the attack first and dash back during recovery. A cursed instrument wakes a wraith that can cross walls. You may leave the instrument behind.

Bank all three seals across any number of trips to open the Observatory. Defeat the Astronomer and return with the North Star to unlock four optional trials in the journal. Try seed `1928` to practise the late fights with fully upgraded gear.

### Balance and regression checks

The game uses local ES modules. Edit `data.mjs` and `atlas.mjs` for definitions, `world.mjs` for routes, `progress.mjs` for saves and payouts, and `simulation.mjs` and `guardians.mjs` for real-time behaviour. The rendering modules own the original pixel artwork, lighting and animation.

- `node --test` checks connectivity, saves, movement, equipment gates, combat, techniques, trials and the finale.
- `node playtest/balance.mjs` compares 15 objectives and builds over 36 seeds. The pilot knows the terrain and loot locations. It avoids hazards, dashes near enemies and takes short detours for berries on seal hunts. The direct route walks without dashing. Equipped skills in this comparison use their highest rank.
- `node playtest/pacing.mjs` compares three purchase plans over eight trips each, turning back with eight items. It reports the time to the first purchase, upgrades bought and the longest stretch without a purchase.
- `node playtest/profit.mjs starter` compares coins banked per minute on 72 matched seeds after the tutorial. It includes rescues, the walk out of camp and the journey back. The main rate assumes three seconds between trips. The other columns use zero and six seconds. Nearby routes target gems within 24 m. The farther route aims for a gem at least 32 m away, then collects towards the same six-treasure target. Both keep incidental loot and exclude trail sparks from their target.
- For the income comparison, replace `starter` with `basic`, `early` or `mid` to test gear. Append `extended` for 288 seeds, `sessions` for six ten-minute sessions per route or `replays` to repeat favourable seeds ten times. Sessions and replays carry progress forward without buying upgrades.
- `node playtest/campaign.mjs` plays 48 consecutive trips from an empty save, spends earned coins and reloads progression after each trip.

Scripted trials help compare balance changes. They cannot measure human enjoyment, navigation in unfamiliar terrain or touch comfort on physical devices.

## Add a game

Read [AGENTS.md](AGENTS.md) for the integration and testing checklist. For a self-contained game, use Node.js 18 or newer. The last argument is an optional cover image.

```sh
node add-game.mjs ~/Downloads/orbit.html "Orbit" "Puzzle" 1 ~/Downloads/orbit.webp
node add-game.mjs --check
node --test
```

The importer copies the supplied files to `docs/orbit/` and adds an entry to [games.json](docs/games.json). It preserves the HTML. Add a **Back to arcade** link in the game menu. For a game with separate assets, see the manual steps in the agent guide.

## GitHub Pages

GitHub Pages publishes the contents of `docs/` on `main`. After setup, push or merge changes to that branch and check [Pages deployments](https://github.com/craigchandler/craigs-arcade/actions). The repository root holds the importer, instructions and tests. The empty `docs/.nojekyll` file keeps the site static.

### First deployment

1. In [Settings → Pages](https://github.com/craigchandler/craigs-arcade/settings/pages), choose **Deploy from a branch**, select **main** and **/docs**, then save.
2. Verify that **Custom domain** is `play.craigchandler.xyz`, as recorded in [docs/CNAME](docs/CNAME). Save it in Pages settings if the field is empty.
3. Once GitHub shows the domain, set the **play** CNAME in the `craigchandler.xyz` DNS zone to `craigchandler.github.io`. Leave the apex and www records alone.
4. Wait for GitHub’s DNS check and certificate, then enable **Enforce HTTPS**. Test the arcade and each game link above.

See [GitHub’s custom domain guide](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) for DNS and certificate troubleshooting.
