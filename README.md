# Craig’s Arcade

[**Play at play.craigchandler.xyz**](https://play.craigchandler.xyz/)

A little collection of mobile browser games for my kids and me. AI generated the code and artwork for the locally hosted games. I tested them and used that feedback to refine how they play.

| Game | Players | How to play |
| --- | --- | --- |
| [Pool](https://play.craigchandler.xyz/pool/) | 2 | Play on one device or invite a friend online. Finish with the black ball. |
| [Railshift](https://play.craigchandler.xyz/railshift/) | 1 | Clear the red engine’s path through 40 South Australian rail yards. |
| [Southbound](https://play.craigchandler.xyz/southbound/) | 1 | Dispatch trucks, balance cash and deliver orders across 20 freight jobs. |
| [Turbo Tide](https://play.craigchandler.xyz/turbo-tide/) | 1 | Steer a jet ski past rocks, jump ramps and collect six bolts for a turbo boost. |
| [Pocket Golf](https://play.craigchandler.xyz/pocket-golf/) | 1–4 | Putt through 18 island holes solo, pass one device around or invite up to three friends online. |
| [Last Light](https://play.craigchandler.xyz/last-light/) | 1 | Build and upgrade towers to repel alien ships across twelve city districts through 12 waves each. |
| [Beyond the Map](https://play.craigchandler.xyz/beyond-the-map/) | 1 | Explore six shifting biomes, dash past monsters and bring lost seals back to camp before supplies run out. |
| [Block Bloom](https://play.craigchandler.xyz/block-bloom/) | 1–2 | Clear lines on an 8×8 board solo or invite a friend to Classic Duel or Battle Mode. |
| [NetHack Lantern](https://nethack.craigchandler.xyz/) | 1 | Explore the Dungeons of Doom with a loyal pet. Opens on a separate site and needs internet access. |
| [Cryptfall](https://play.craigchandler.xyz/cryptfall/) | 1 | Choose Original or Custom weapon rules and play three cards per room to survive a 44-card dungeon. |

Search by title or category, tap a heart to save a favourite, then use **Surprise me** to play a random game from the visible selection. When offline, external cards still show their covers and hearts. **Internet required** replaces **Play** and Surprise me skips those games.

Save the arcade to your home screen for quick access. Favourites, Railshift moves, Southbound plans, Turbo Tide high scores and local Pocket Golf rounds and records stay in the current browser. Last Light saves wave checkpoints and best scores for each district. Beyond the Map saves upgrades and discoveries between expeditions. Block Bloom remembers your best solo score. Cryptfall saves your current run and undo history. Leaving Pool ends the rack. Open the arcade online before playing offline so it can cache the local games and all covers.

The arcade and all game pages redirect old HTTP links on play.craigchandler.xyz to HTTPS, including bookmarks and invitations. Browsers store saves and favourites separately for HTTP and HTTPS. The redirect leaves existing browser data untouched.

## Online Block Bloom

Choose **Multiplayer**, select **Classic Duel** or **Battle Mode**, and optionally tick **Best of three**. Tap **Create room** and share the link or eight-character code. Your friend can open the link and tap **Join**, or paste the link or code under **Multiplayer**. Both players tap **Ready** for the countdown. Each gets the same trays in the same order and plays at their own pace.

- In **Classic Duel**, a player with no legal moves keeps their final score. The other player wins by beating it. If both get stuck, the higher score wins.
- In **Battle Mode**, the last player with a legal move wins. Clearing two, three or four or more lines sends one, three or five grey blocks respectively, as space allows. Clear them by completing lines. If one move knocks both players out, the higher score wins.

Both players can place the next piece immediately. The host checks moves in the background and confirms attacks and results. If a blocker lands on a square before the host receives your move, the board updates and you can place the piece again.

Tied scores when both boards are stuck give a draw. Best of three is first to two wins. Both players choose **Next round** or **Rematch** to keep playing. The match menu leaves play running. Keep the host tab open. Play stops during a disconnection and the guest can rejoin in the same tab. Leaving the room restores the solo board.

## Online Pocket Golf

Tap the gold globe, choose **Create game** and share the link or eight-character room code. Friends can tap **Join** from the link or enter the code under the globe. The host counts as P1. Once a second player connects, the host can start or wait for up to four players in total. Seats lock when the round starts.

Each player putts from their own device. The host keeps the score and starts each new hole once everyone has finished. Keep the host tab open. If someone disconnects, wait for the automatic retry or rejoin with the same code in the same tab. Online rounds are temporary and leave your saved local round, practice hole and records untouched.

## Online Pool

The default **House** rules apply online and on one device. The first red or yellow (solid or stripe) potted on a legal break sets both players’ groups, even if both colours drop. A foul or a break without a group ball leaves the table open. Choose **WPA** to keep the table open after every break.

Choose the table and rules, then open **Menu → Create game**. Wait for **Room ready**. Send the link or eight-character code to a friend. They can open the link and tap **Join**, or type the complete code under **Menu** to join automatically. Keep both tabs open. The connection panel shows progress and any retries. If joining fails, choose **Try again** or **Back to menu** to check the code. Once the rack has synced, both players see their seat number and can tap **View table**. P1 breaks, resolves shots and starts rematches. If the connection drops, P2 retries automatically. Reloading P1 ends the room.

## How online play connects

Pool, Pocket Golf and Block Bloom use PeerJS 1.5.5 for introductions and try direct WebRTC first. Only share invitations with people you trust. A direct connection may expose network addresses to the other player.

If the devices find each other but cannot connect directly within seven seconds, each game tries an encrypted WebSocket relay via [Eclipse Mosquitto](https://test.mosquitto.org/) using MQTT.js 5.18.1. If that relay fails, the next attempt switches both players to [EMQX](https://www.emqx.com/en/mqtt/public-mqtt5-broker). Both devices need the updated game.

Use HTTPS to load the games so the browser can verify the game files. If the browser lacks the Web Crypto API for hashing and encryption, the game loads a local copy of the same algorithms from Noble (ciphers 2.5.0 and hashes 2.5.1). Message encryption alone cannot protect the page from tampering over HTTP.

Each guest supplies a fresh random secret in the PeerJS offer. The relay gets a derived topic and AES-GCM encrypted messages with retention disabled. The room code stays off the broker. The public services can see connection metadata and may be unavailable. If the room service or relay is blocked, choose **Leave game** to play locally.

## Run locally

The static site lives in `docs/`. From the repository root, run this command and open [localhost](http://127.0.0.1:8080/).

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory docs
```

No build or dependency installation is needed. Opening a file directly can block the catalogue request.

### Playtest Beyond the Map

Open [the local game](http://127.0.0.1:8080/beyond-the-map/). Drag to move or use WASD or the arrow keys. Tap Dash or press Space to cross hazards or stun an enemy. The Home button estimates the walk back. Tap it or press H to follow the dots to camp. M opens the map, J opens the journal and Escape pauses play.

[Try the Fernwood route](http://127.0.0.1:8080/beyond-the-map/#seed=840). Go north past the amber, sidestep the Bristleback’s charge and watch for the jackal’s double lunge in the next clearing. A link ending in `#seed=840` selects the starting map and uses your current character. New expeditions still roll a new seed.

The illustrated panel at camp shows the forecast and the automatic contract for this seed. Tap it for the conditions, objective, reward and base buildings. Start walking to depart. Open the map to point the compass at a particular seal. After banking the Leaf seal, the map can also guide you to cursed instruments. Pause, the journal and other panels stop the clock.

Camp sits at the centre of a 493 × 493 tile square. Each seed mixes all six biomes, with a different biome on each of the four starting trails. The map shows the terrain colours before you leave. Zoom in to check nearby paths and the route back. The dashed rings mark increases in risk at 24, 56, 112 and 176 m. Farther out, enemies move and recover faster, give shorter warnings and are more likely to guard caches in pairs. A creature keeps its home difficulty when it chases you.

| Biome | Hazard | Native monster |
| --- | --- | --- |
| Fernwood | Briars catch you if you linger. | Trail jackal |
| Mirewater | Mud slows travel and doubles supply loss. | Bog urchin |
| Cinder Ridge | Vents glow before they erupt. | Glass skink |
| Frostpine | Deep snow slows walking. | Drumtoad |
| Sunfields | Hot sand triples supply loss. | Hookwing |
| Duskwood | Spore beds pulse in short bursts. | Blightcap |

Start with 45 seconds and 12 pack slots. A partial haul is worth banking. Berries restore one heart and four seconds. A seal restores eight seconds and opens blue return gates. Bring it home to record it. Near camp, look for amber and sky ore. Jade starts appearing at 24 m and becomes more common farther out. Look for deposits of sun gold and ghost lights from 40 m. The four starter gems by camp become one-coin dash sparks after the first trip. Leaving the page ends the current expedition.

The map and the camp briefing show gem values in three rings around camp, at 0–23 m, 24–39 m and 40–55 m. Each ring has separate north, east, south and west sectors. Every six ordinary gems banked from one sector lower its yield by 25 percentage points, down to 25%. Values round to whole coins. Smaller gems still count towards contracts. Returning with pressed gems counts the original gems. Discarded or rescued gems leave the sector unchanged.

Each new trip uses your character’s sector history across all seeds. Try another direction or push farther out for fresh deposits. Gems at 56 m or more, relics and event minerals retain full value. Safely bringing home one or more seals earns a 15-coin bonus once per expedition. After you finish a seed’s contract, replays of that seed offer an 18-coin relic hunt.

Wounds carry over between trips. Returning or being rescued restores one heart, up to your current maximum. A rescue at zero hearts leaves you with one. The camp infirmary in **Upgrades → Gear** increases healing to two, three and four hearts per stay for 78, 156 and 234 coins. The second and third ranks require one and two different banked seals respectively. Shopping, changing seeds and reloading do not count as stays. Collect berries to heal in the field.

At camp, choose **Pause → Reset character** to start again. Confirming erases this game’s progress in the current browser and keeps the sound setting. Other arcade saves are unaffected.

Choose **Pause → Choose a seed** at camp to repeat a route. The square map generator gives old seed numbers new layouts. Previously saved characters keep their progress and start with full health if their save predates camp healing. Terrain, weather, enemies and loot use the seed. Equipment, journal progress and the first-trip tutorial can affect what you see and what contracts are available.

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

Dash through an enemy when its warning turns into a gold diamond to stun it and refill your dash. A matching ward blocks one hit and its effect. Perfect counters against different foes can recharge the ward once at rank two or twice at rank three. Even after the block is spent, wards reduce chill duration, delayed damage from fire or venom, or damage from lightning. Check the field journal for the exact effect of your equipped ward.

Complete contracts, study creatures by stunning them on three trips and collect sets of rare artefacts to build up camp. Your equipment, skills, journal and base stay in the current browser. Waystone blessings last one trip. The game upgrades older saves under the same storage key.

### Seals and the Observatory

Each seal can turn up in any biome. The Leaf seal lies 62–74 m from camp, Tide 142–152 m and Sun 222–232 m. These are straight-line distances. The actual trip depends on the paths, your tools and the return gates. The directions to the seals are always at least 90° apart when viewed from camp. Bank them over separate trips or try to reach all three on a single late-game expedition. On seed `42`, Leaf is west of camp, Tide is south-east and Sun is north-east.

Steal seals from the three guardians or stay and fight for their trophies. Dash through gold armour to break a plate. When the armour turns silver, dodge the attack first and dash back during recovery. A cursed instrument wakes a wraith that can cross walls. You may leave the instrument behind.

Bank all three seals across any number of trips to open the Observatory. Defeat the Astronomer and return with the North Star to unlock four optional trials in the journal. Try seed `5` to practise the late fights with fully upgraded gear.

### Balance and regression checks

The game uses local ES modules. Edit `data.mjs` and `atlas.mjs` for definitions, `world.mjs` for routes, `progress.mjs` for saves and payouts, and `simulation.mjs` and `guardians.mjs` for real-time behaviour. The rendering modules own the original pixel artwork, lighting and animation.

- `node --test` checks connectivity, saves, movement, equipment gates, combat, techniques, trials and the finale.
- `node playtest/balance.mjs` compares 15 objectives and builds over 36 seeds. The pilot knows the terrain and loot locations. It avoids hazards, dashes near enemies and takes short detours for berries on seal hunts. On multi-objective trips it skirts camp between goals and looks for extra berries. The direct route walks without dashing. Equipped skills in this comparison use their highest rank.
- `node playtest/balance.mjs seals` compares the chance of banking each seal with two different equipment levels over the same 36 seeds.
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

The importer adds the HTTPS redirect to the published HTML and copies the game files to `docs/orbit/` and adds an entry to [games.json](docs/games.json). It preserves the HTML. Add a **Back to arcade** link in the game menu. For a game with separate assets, see the manual steps in the agent guide. To display a player range, use the maximum for `players` and add `minPlayers` to the catalogue entry.

### Link an external game

Keep the game in its own repository and deploy it independently. Open its HTTPS URL and start a game before publishing the card. This example uses a local cover file.

```sh
node add-game.mjs --external "https://games.example.org/orbit/" "Orbit" "Puzzle" 1 ~/Downloads/orbit.webp
node add-game.mjs --check
node --test
```

The importer copies only the cover to `docs/orbit/` and appends the catalogue entry. It never downloads the game. Add `--same-tab` at the end to open in the current tab. The default is a new tab.

For a manual entry, use [NetHack Lantern](docs/games.json) as a model. Set `url` to an absolute HTTPS address without embedded credentials. Set `openInNewTab` to `false` for the current tab or omit it for a new tab. Both modes use `rel="noopener noreferrer"`. Keep `cover` relative to `docs/<id>/` and omit `assets` and the local game page. The other site manages its own saves and updates. The arcade caches its card artwork only.

## GitHub Pages

GitHub Pages publishes the contents of `docs/` on `main`. After setup, push or merge changes to that branch and check [Pages deployments](https://github.com/craigchandler/craigs-arcade/actions). The repository root holds the importer, instructions and tests. The empty `docs/.nojekyll` file keeps the site static.

### First deployment

1. In [Settings → Pages](https://github.com/craigchandler/craigs-arcade/settings/pages), choose **Deploy from a branch**, select **main** and **/docs**, then save.
2. Verify that **Custom domain** is `play.craigchandler.xyz`, as recorded in [docs/CNAME](docs/CNAME). Save it in Pages settings if the field is empty.
3. Once GitHub shows the domain, set the **play** CNAME in the `craigchandler.xyz` DNS zone to `craigchandler.github.io`. Leave the apex and www records alone.
4. Wait for GitHub’s DNS check and certificate, then enable **Enforce HTTPS**. Test the arcade and each game link above.

See [GitHub’s custom domain guide](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) for DNS and certificate troubleshooting.
