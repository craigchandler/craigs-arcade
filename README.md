# Craig’s Arcade

[**Play at play.craigchandler.xyz**](https://play.craigchandler.xyz/)

A little collection of mobile browser games I made for my kids and me. AI generated the game code and artwork. I tested the games and used that feedback to refine how they play.

| Game | Players | How to play |
| --- | --- | --- |
| [Pool](https://play.craigchandler.xyz/pool/) | 2 | Take turns on one device and finish with the black ball. |
| [Railshift](https://play.craigchandler.xyz/railshift/) | 1 | Clear the red engine’s path through 40 South Australian rail yards. |
| [Southbound](https://play.craigchandler.xyz/southbound/) | 1 | Dispatch trucks, balance cash and deliver orders across 20 freight jobs. |
| [Turbo Tide](https://play.craigchandler.xyz/turbo-tide/) | 1 | Steer a jet ski past rocks, jump ramps and collect six bolts for a turbo boost. |
| [Pocket Golf](https://play.craigchandler.xyz/pocket-golf/) | 1–4 | Drag back and release to putt through 18 island holes. Play solo or pass the device after each shot. |
| [Last Light](https://play.craigchandler.xyz/last-light/) | 1 | Build and upgrade towers to repel alien ships across twelve city districts through 12 waves each. |

Save the arcade to your home screen for quick access. Favourites, Railshift moves, Southbound plans, Turbo Tide high scores and Pocket Golf rounds and records stay in the current browser. Last Light saves wave checkpoints and best scores for each district. Leaving Pool ends the rack. Open the arcade online before playing offline so it can cache the games.

## Run locally

The static site lives in `docs/`. From the repository root, run this command and open [localhost](http://127.0.0.1:8080/).

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory docs
```

No build or dependency installation is needed. Opening a file directly can block the catalogue request.

## Add a game

Read [AGENTS.md](AGENTS.md) for the integration and testing checklist. For a self-contained game, use Node.js 18 or newer. The last argument is an optional cover image.

```sh
node add-game.mjs ~/Downloads/orbit.html "Orbit" "Puzzle" 1 ~/Downloads/orbit.webp
node add-game.mjs --check
node --test
```

The importer copies the supplied files to `docs/orbit/` and adds an entry to [games.json](docs/games.json). It preserves the HTML. Add a **Back to arcade** link in the game menu. For a game with separate assets, see the manual steps in the agent guide. To display a player range, use the maximum for `players` and add `minPlayers` to the catalogue entry.

## GitHub Pages

GitHub Pages publishes the contents of `docs/` on `main`. After setup, push or merge changes to that branch and check [Pages deployments](https://github.com/craigchandler/craigs-arcade/actions). The repository root holds the importer, instructions and tests. The empty `docs/.nojekyll` file keeps the site static.

### First deployment

1. In [Settings → Pages](https://github.com/craigchandler/craigs-arcade/settings/pages), choose **Deploy from a branch**, select **main** and **/docs**, then save.
2. Verify that **Custom domain** is `play.craigchandler.xyz`, as recorded in [docs/CNAME](docs/CNAME). Save it in Pages settings if the field is empty.
3. Once GitHub shows the domain, set the **play** CNAME in the `craigchandler.xyz` DNS zone to `craigchandler.github.io`. Leave the apex and www records alone.
4. Wait for GitHub’s DNS check and certificate, then enable **Enforce HTTPS**. Test the arcade and each game link above.

See [GitHub’s custom domain guide](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) for DNS and certificate troubleshooting.
