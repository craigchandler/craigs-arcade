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

From camp, choose **Pause → Choose a seed**. Try `42` for a waystone north of camp, `3321` for a tight first Leaf seal route or `811` for the late three-seal run used in the tests. The same seed and save reproduce the terrain, monsters and loot. After the tutorial, the four gems by camp become trail sparks that recharge a dash and sell for one coin. Leaving the page ends the current expedition.

Start with 45 seconds and 12 pack slots. Bank a partial haul while learning the trails. Berries restore one heart and four seconds. Each seal gives eight seconds, but you have to bring it home to record it. Seeded paths, cover, fords and pairs of guards change which shortcuts are worth taking.

Open **Upgrades** at camp. Boots, magnet and rucksack each have ten ranks. The canteen has twenty. Bank one seal to get past the halfway point, then a second distinct seal for the final fifth. The machete and climbing rope each unlock routes with one purchase.

Unlock skills through discoveries, then buy them with banked coins. Equip one each from Travel, Guard and Trade. Swap for free at camp. Bank at least four treasures in one trip to train your equipped skills. Trail sparks don’t count. Each skill reaches rank two after two qualifying trips and rank three after five. Your coins, purchases, equipped skills and journal stay in this browser. Waystone blessings last one trip.

- For a safer first seal, try Quickstep, Padded vest and Salvage crew. The vest takes three pack slots at first, then two and finally one.
- To hunt hidden relics, try Surveyor, Mirror shield and Relic dealer. Use the map to find treasure and the rucksack to check your safe return and rescue payouts.
- For precise dashes, try Double dash, Riposte and Bounty hunter. Perfect counters can earn shields and coins. The same enemy only pays once.

The prototype uses plain ES modules. Edit `data.mjs` for content and balance, `progress.mjs` for purchases and payouts, and `simulation.mjs` for real-time effects. Run `node --test` for regression checks. Run `node playtest/balance.mjs` to compare six-item retreats, full bags and seal hunts across 36 seeds. The scripted player knows the terrain and loot locations. It avoids hazards, dashes near enemies and detours for berries on seal hunts. The direct route walks the shortest path without dashing. Equipped skills in this comparison use their highest rank. These checks compare builds under repeatable conditions. They cannot predict human success rates or account for the value of revealing more of the map.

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
