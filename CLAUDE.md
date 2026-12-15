# Flight Settings Planner: instructions for Claude

Owner: Colten Wilson, Nampa Paving & Asphalt (NPA). Crew flies a DJI Matrice 400 + Zenmuse L3, plans in DJI FlightHub 2, processes in Propeller.

## Rules
- **Never roll out without Colten's explicit approval.** Rolling out = publishing the Claude artifact or pushing a new `index.html`/`sw.js` to `main`. Work on a branch until he says go.
- When he approves, update **both**: the Claude artifact (https://claude.ai/artifact/MtCC4KkYwFiK4ct5Yu7ZRM) and this repo (`python3 build.py src/flight-planner.html`, commit, push `main`). Keep the artifact link live; don't retire it.
- Keep the Operator Manual (Claude Doc https://claude.ai/artifact/DXuqFRtFmW3khSqJDn5zCv) in step with planner changes.
- Ask decisions in chat with multiple-choice questions, not in audit documents.
- Don't send files unless asked. US units: ft, mph, °F.
- Run `node tests/scenarios.js` (13 scenarios) plus the other tests before proposing any change; report failures.

## Files
- `src/flight-planner.html`: the planner source (single file, artifact-style, no doctype). Edit this.
- `build.py`: wraps the source into `index.html` (manifest, service worker, version stamp) and stamps `sw.js`. Every build creates a new version that every installed copy downloads, so build only to roll out.
- `installer/`: Windows installer also copied to `G:\GPS Division\Model Files\Tools\Flight Planner` (shortcut opens the GitHub Pages site in an Edge/Chrome app window).
- `tests/`: Playwright scripts (`require('playwright')`), run from any folder.
- Live site: https://thedude89.github.io/Flight-Planner-Tool/ (path is case-sensitive).

## Roadmap (Colten, Dec 15)
- Phase 1 part 1: the planner (field tab), live. Phase 1 part 2: Pre-flight tab, rollout Tue Dec 15 on Colten's go.
- Phase 2: field polish from crew use of Phase 1 (fix what the crew runs into over the following weeks).
- Phase 3: app stores (branch `claude/generalize-profiles`: equipment profiles, generic edition, accounts, new icon). Work on it continues on the branch; no rollout date set.

## Standards the planner encodes (confirmed with Propeller unless noted)
- Minimum 12 min flight time per battery leg (PPK needs 10). A minimum, not a target. Short flights: widen margin (25 to 100 ft), then step overlap, then cross-hatch, then slow down. Default margin 5 ft.
- Photo overlap 75/75 square default; steps 80/80, 85/85; never under 70/70. Lidar 50% side, 80% forward, Linear scan; heavy brush about 15 mph.
- Photo size 6K (25 MP) default; 12K doesn't improve accuracy and eats the gigapixel limit. FlightHub 2 takes about 1 photo per second at either size (75% forward tops out near 30 mph at 200 ft, 80% near 24.5).
- Camera baseline f/4 at 1/1000; faster shutter (up to 1/2000) when ISO stays at or under 400; 1/800 or f/2.8 in low light. ISO under 400 best, keep at or under 800.
- Height 200 ft (Maximum tier 150). ALT relative to takeoff by default with a best-guess "highest ground vs takeoff"; terrain follow only when needed (mountain, or relief over half the height). No surfaces are imported into FlightHub 2 (checkbox kept for later). Lidar stays within 300 ft of the ground (10 mph above 200 ft).
- Elevation Optimization off, Efficiency Mode off, mechanical shutter on, dewarping off, JPG, shooting angle aligned with route.
- AeroPoints: 1 per 100 acres plus 1 per additional 50; at least 2 (high and low points) with 30 ft or more of relief.
- Lidar still needs RGB (Propeller requires RGB coloring). Pre-flight grades low sun (under 10°) and civil twilight as marginal for lidar, never no-go, until Propeller confirms how much light RGB needs (Colten asking). Photos: low sun marginal, sun down no-go.
- Pre-flight "Ground right now" (dry / frost / water or puddles / snow) applies to all 7 days with the field tab's rules: snow no-go; water Fair at best for photos, no-go for lidar; frost Fair at best while the forecast is 34 °F or colder. The field tab caps its grade at Fair too when Wet or Frost is ticked (Colten, Dec 14). Pre-flight grades with the field model, so only things it can't see (rain chance 30%+, fog, lidar RGB light) cap an hour at Fair. Not reset daily; shows the date set and asks if it's still true.
- Wind: METAR (x1.29 to 200 ft) is the baseline; Kestrel AVG/MAX (x1.65) overrides it; drone readings at flight height are final. Stop at 20 mph steady or 25 mph gusts at flight height (M400 rated 27). Weather boxes reset each new day.
- Airport cloud ceiling, visibility and fog (METAR or forecast) are recommendations, never stops: conditions on site can differ (Colten, Dec 14). Ceiling under flight height + 500 ft or visibility under 3 mi (Part 107) says check on site, wait, or fly lower. Field tab shows an amber note (keeps it out of Survey grade, Excellent at best); Pre-flight marks those hours marginal (Fair at best). Fog on site: tick "Rain, snow or fog falling", which stops.

## Equipment profiles (branch `claude/generalize-profiles`, not rolled out)
- Drone (M400, M350 RTK, M4E, M3E, P4 RTK), payload (L3, L2, P1 24/35/50 mm), mission app (FlightHub 2, Pilot 2, DroneDeploy, Pix4Dcapture) and processing app (Propeller, DroneDeploy, Pix4D, Other) are settings. M400 + L3 + FlightHub 2 + Propeller must keep giving NPA's results; Propeller-only rules apply only with Propeller.
- Sources and estimates: `docs/profile-sources.md`. Tests: `node tests/profiles.js` (every combination, brand-leak check) and `node tests/places.js`.
- Places: company preset `ORG` seeds NPA's towns; others added from "Find a town" (offline list of about 30,000 US towns in `data/us-towns.txt`, built by `tools/make-towns.py`, MIT sources in `data/LICENSE-us-towns.txt`; ranked by distance, exact name and city size) or by GPS (NWS, US only). No coordinate entry (Colten, Dec 15). Saved places sort by how often they're picked. Test: `node tests/towns.js`.
- Editions: `EDITION` 'npa' (default build, live site) or 'generic' (app-store copy: no places, equipment asked on first run). `python3 build.py src/flight-planner.html --generic` writes `app/` only (git-ignored); test with `?edition=generic` and `node tests/generic.js` (no NPA words on screen).
- Accounts (app-store edition only; NPA crews need no login for now, revisit later): Supabase sign-in (email + password, Google, Apple); equipment saved to the account and loaded on every device; works offline after the first sign-in, syncing when signal returns. Setup and SQL: `docs/accounts.md`; config `supabase.json` (anon key only) read by `build.py --generic`. Test: `node tests/accounts.js` (mocked). Not rolled out; no public version yet.
