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
- `feedback/`: Send feedback relay (`relay.gs`, a Google Apps Script web app in Colten's Google account; setup in `feedback/README.md`). Crew notes arrive as issues in the private repo `TheDude89/flight-planner-feedback` (labels: feedback + Something's wrong / Confusing / Idea / Field result). Review them there for Phase 2 fixes. The relay URL and APP_KEY are in `const FEEDBACK` in the source; the GitHub token lives only in the script's properties.
- `tests/`: Playwright scripts (`require('playwright')`), run from any folder.
- Live site: https://thedude89.github.io/Flight-Planner-Tool/ (path is case-sensitive).

## Roadmap (Colten, Dec 15)
- Phase 1 part 1: the planner (field tab), live. Phase 1 part 2: Pre-flight tab, rollout Tue Dec 15 on Colten's go.
- Phase 2: field polish from crew use of Phase 1 (fix what the crew runs into over the following weeks). Dec 17 rollout: Send feedback button and clearer Pre-flight day summary.
- Phase 3: app stores (branch `claude/generalize-profiles`: equipment profiles, generic edition, accounts, new icon). Work on it continues on the branch; no rollout date set.

## Standards the planner encodes (confirmed with Propeller unless noted)
- Minimum 12 min flight time per battery leg (PPK needs 10). A minimum, not a target. Short flights: widen margin (25 to 100 ft), then step overlap, then cross-hatch, then slow down. Default margin 5 ft.
- Photo overlap 75/75 square default; steps 80/80, 85/85; never under 70/70. Lidar 50% side, 80% forward, Linear scan; heavy brush about 15 mph.
- Photo size 6K (25 MP) default; 12K doesn't improve accuracy and eats the gigapixel limit. FlightHub 2 takes about 1 photo per second at either size (75% forward tops out near 30 mph at 200 ft, 80% near 24.5).
- Camera flies in S mode (shutter priority, AE unlocked), per Propeller: the crew sets only the shutter; the camera picks aperture and ISO and nothing caps ISO (no ISO max exists on the L3; ISO 3200 happened Dec 18 at 1/2000 under overcast). Baseline 1/1000; faster when ISO stays at or under 400: 1/1250 (same top speed, blur under 1 px), or 1/2000 only in clear sun with ISO 200 or less (Colten, Dec 18); stay at 1/1000 up to the ISO limit (800), then 1/800, then 1/500 with speed slowed for blur (Propeller's winter setting; Colten, Dec 18). The planner estimates ISO at f/2.8: Dec 17 photos show the L3 in S mode holds f/2.8 and opens to f/2.2 only once ISO tops out at 3200. ISO under 400 best, keep at or under 800.
- Light: the sun table was calibrated Dec 18 to NPA readings (winter midday sun about 10,000 lux, overcast about 2 stops under). High summer is a guess (1 stop under the old table) until summer lux readings come in.
- Height 200 ft (Maximum tier 150). ALT relative to takeoff by default with a best-guess "highest ground vs takeoff"; terrain follow only when needed (mountain, or relief over half the height). No surfaces are imported into FlightHub 2 (checkbox kept for later). Lidar stays within 300 ft of the ground (10 mph above 200 ft).
- Elevation Optimization off, Efficiency Mode off, mechanical shutter on, dewarping off, JPG, shooting angle aligned with route.
- AeroPoints: 1 per 100 acres plus 1 per additional 50; at least 2 (high and low points) with 30 ft or more of relief.
- Lidar still needs RGB (Propeller requires RGB coloring). Pre-flight grades low sun (under 10°) and civil twilight as marginal for lidar, never no-go, until Propeller confirms how much light RGB needs (Colten asking). Photos: low sun marginal, sun down no-go.
- Pre-flight method: Auto (default) grades each day both ways and picks photos when they grade Good or better, or at least as well as lidar (the field tab's rule); it says why when it picks lidar, and Plan carries the day's method to the field tab. Photogrammetry or LiDAR can still be forced (Colten, Dec 18).
- Pre-flight "Ground right now" (dry / frost / water or puddles / snow) applies to all 7 days with the field tab's rules: snow no-go; water Fair at best for photos, no-go for lidar; frost Fair at best while the forecast is 34 °F or colder. The field tab caps its grade at Fair too when Wet or Frost is ticked (Colten, Dec 14). Pre-flight grades with the field model, so only things it can't see (rain chance 30%+, fog, lidar RGB light) cap an hour at Fair. Not reset daily; shows the date set and asks if it's still true.
- Wind: METAR (x1.29 to 200 ft) is the baseline; Kestrel AVG/MAX (x1.65) overrides it; drone readings at flight height are final. Stop at 20 mph steady or 25 mph gusts at flight height (M400 rated 27). Weather boxes reset each new day.
- Airport cloud ceiling, visibility and fog (METAR or forecast) are recommendations, never stops: conditions on site can differ (Colten, Dec 14). Ceiling under flight height + 500 ft or visibility under 3 mi (Part 107) says check on site, wait, or fly lower. Field tab shows an amber note (keeps it out of Survey grade, Excellent at best); Pre-flight marks those hours marginal (Fair at best). Fog on site: tick "Rain, snow or fog falling", which stops.
