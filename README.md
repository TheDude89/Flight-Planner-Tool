# Flight Settings Planner

Live at https://thedude89.github.io/Flight-Planner-Tool/

Installable web app for NPA's DJI Matrice 400 + Zenmuse L3 survey flights: height, speed, overlap, camera settings and the wind go/no-go for FlightHub 2 and Propeller.

Hosted on GitHub Pages. Every push to `main` updates all installed copies the next time they open (or within 15 minutes while open).

## Install
- **iPhone/iPad (Safari):** open the site, tap Share, then Add to Home Screen.
- **Android (Chrome):** open the site, tap the menu, then Install app.
- **Windows/Mac (Chrome or Edge):** open the site, click the install icon in the address bar (or menu > Install Flight Settings Planner).

## Updating
`python3 build.py <planner.html>` rebuilds `index.html` and stamps a new version into `sw.js`, then commit and push.

## Working on it
See `CLAUDE.md`. Source is `src/flight-planner.html`; tests are in `tests/`. Nothing goes live until `build.py` runs and `main` is pushed.
