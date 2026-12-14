# Equipment profile sources

Every number in the planner's equipment profiles (`DRONES`, `CAMS` in `src/flight-planner.html`), where it came from,
and which ones are planning estimates. Specs were read from DJI's spec pages in December 2026.

| Item | Value in planner | Source |
| --- | --- | --- |
| Matrice 400 wind / temperature | 12 m/s (26.8 mph); -4 to 122 °F | enterprise.dji.com/matrice-400/specs |
| Zenmuse L3 photo swath | 2.70 × height (107° combined) | enterprise.dji.com/zenmuse-l3/specs |
| Zenmuse L3 along-track footprint | 0.9 × height | Matches FlightHub 2's observed photo spacing; DJI's 41.2° vertical FOV gives about 0.75 (open question) |
| Zenmuse L3 lidar | 80° Linear, 350 kHz to 300 m, 3 cm @ 120 m / 5 cm @ 300 m | enterprise.dji.com/zenmuse-l3/specs |
| Matrice 350 RTK wind / temperature | 12 m/s; -4 to 122 °F | enterprise.dji.com/matrice-350-rtk/specs |
| Zenmuse P1 | 35.9 × 24 mm, 45 MP, 4.4 µm, 24/35/50 mm lenses, 0.7 s, mech 1/2000, -4 to 122 °F, 3 cm H / 5 cm V at 3 cm GSD | enterprise.dji.com/zenmuse-p1/specs |
| Zenmuse L2 lidar | 70° (repetitive), 240 kHz single return, 4 cm V @ 150 m, -4 to 122 °F | enterprise.dji.com/zenmuse-l2/specs |
| Zenmuse L2 RGB | 4/3 CMOS 20 MP, 24 mm eq., 5280 px, 0.7 s, mech 1/2000 | enterprise.dji.com/zenmuse-l2/specs |
| Matrice 4E | 4/3 CMOS 20 MP, 24 mm eq., 0.5 s, mech 1/2000, 12 m/s, 14 to 104 °F | enterprise.dji.com/matrice-4-series/specs |
| Mavic 3 Enterprise | 4/3 CMOS 20 MP, 24 mm eq., 0.7 s, mech 1/2000, 12 m/s, 14 to 104 °F | enterprise.dji.com/mavic-3-enterprise/specs |
| Phantom 4 RTK | 1" 20 MP, 8.8 mm, 5472 px, GSD = H/36.5 cm, mech 1/2000, 32 to 104 °F | www.dji.com/phantom-4-rtk/info |

4/3-inch cameras use a 17.3 × 13.0 mm sensor at 12.29 mm (24 mm equivalent). Swath across track uses the long side.

## Planning estimates (not published; editable in the app)

| Item | Value | Why |
| --- | --- | --- |
| Phantom 4 RTK wind rating | 22 mph (10 m/s) | Not on DJI's page |
| Phantom 4 RTK fastest photo interval | 2 s | Not on DJI's page; "Fastest photo interval" overrides it |
| Battery minutes at 70 °F | M350 35, M4E 35, M3E 32, P4 RTK 20 | DJI publishes no-payload hover times only; "Battery min at 70 °F" overrides |
| Zenmuse L2 return mode | Triple bare ground, Penta in brush | Planner suggestion, not a DJI or processor rule |
| Zenmuse L2 height limit | 400 ft (Part 107) | No processor guidance like Propeller's 300 ft for the L3 |
| Ground control outside Propeller | at least 5 points | Common minimum; check DroneDeploy's or Pix4D's guidance |
| DroneDeploy / Pix4Dcapture setting names | General names | Not checked against their current screens |

## Rules that scale with the drone

Wind stops and slow-downs scale with the drone's rating and never exceed the M400 numbers:
steady stop min(20, 0.75 × rating), gust stop min(25, 0.93 × rating), caution at min(15, 0.56 × rating) steady
or min(20, 0.75 × rating) gusts. Temperature stops outside the narrower of the drone's and payload's ratings.
