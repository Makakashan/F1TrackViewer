# Architecture

Next.js, React Three Fiber, Tailwind. The site is static: everything is drawn in the browser
from files in `public/`.

## Modes

`/` reads the URL: no `track` is the globe (`components/globe`), `track=<id>` a circuit
(`components/track`), `race=1` a race on it (`components/race`). `lib/url-state.ts` holds what a
link carries. Before hydration the URL decides, after it the store.

## The lap

`TrackMesh` (`components/three`) assembles the scene from the centreline up. One curvature
profile (`lib/track/track-curvature.ts`) feeds corners, kerbs, paving, the racing line and the
speed limits, so they agree on where a corner is. `track-reach-limit.ts` keeps all of them off
the inside of a tight bend and off another leg of the lap.

What the automatic version gets wrong is corrected in files, all in metres along the lap:

| File | Corrects |
|---|---|
| `scripts/centreline-fixes/<id>.json` | The centreline itself, and the road's width |
| `scripts/lap-heights/<id>.json` | Heights, off the cars' own positions |
| `scripts/lap-camber/<id>.json` | Banking |
| `src/data/track-overrides/<id>.json` | Width, barriers and kerbs; made in `/admin` under `bun run dev` |
| `src/data/pit-lanes.ts`, `run-offs.ts`, `hoardings.ts` | Pit lane and start, run-offs, gantries |

Everything is measured off the centreline, so a new one moves all the rest: run
`circuits:generate` and bake the city again.

## The baked city

`bun run env:bake <id>` writes `public/environments/<id>/`: ground, buildings, trees and what
stands beside the lap, in three belts from fine to coarse. `components/three/city-layer.tsx`
loads it. A circuit without a bake gets the older diorama (`environment-layer.tsx`).

- **Heights** come from the best survey for the country (`scripts/env/raster.ts`), 30 m
  satellite data elsewhere. The road is then burned flat into the ground, and the ground's mesh
  is cut along the road's edges.
- **Ground** is painted from distances to edges, not from a picture, so an edge stays one pixel
  wide at any zoom (`scripts/env/ground-map.ts`, `lib/env/ground-paint.ts`). A circuit joins with an
  entry in `CIRCUIT_PAINT` and a traced survey in `scripts/ground-surveys/`.
- **A town** (`town` in its palette; Jeddah so far) also gets pavements, lane dashes, street lamps with
  their light as a picture (`street-lamps.ts`), plot walls and roof clutter (`yards.ts`), and moving
  traffic: the bake joins streets into lanes (`traffic-lanes.ts`), the browser drives them
  (`lib/env/town-traffic.ts`). It goes on past the block in the same manner: plots from
  `ground-surveys/<id>-outskirts.json`, one picture of lamplight for both, and heights of `PAST_RIM`
  that the viewer fills in.
- **Buildings** are OpenStreetMap's outlines at measured heights. Roofs and fronts come from
  `scripts/roof-surveys/` and `scripts/facade-surveys/`; windows are drawn by the shader and cost
  no triangles.
- **Landmarks** are what a circuit is recognised by: entries in `overrides.json`, built by
  `scripts/env/landmarks.ts` and a file per circuit beside it.
- **`overrides.json`** also removes buildings that are not there, adds barriers, tunnels and new
  land. `scripts/env/overrides.ts` describes every field.
- **The country round** a painted circuit is `scripts/env/beyond.ts` and `outskirts.ts`.

`bun run env:audit <id>` checks a bake: seams, slopes, floating houses, walls on the road.

These were tried and look worse, so do not bring them back:

- Lighting the ground from a smoothed copy of itself: cliffs turn into a chequerboard.
- Ending the ground at the shoreline: the sea shows through slits. It carries on as a seabed.
- Giving each belt its own quantisation box: seams open by up to 0.23 m.
- A plain repeating wave texture: from above it is a comb across the bay.
- A town's ground traced by the picture's colours: shadows turn into asphalt and every edge melts.
  Plots are cut out of the blocks between streets instead.
- One light per floodlight. Their light is painted into a picture once and projected.

## The race

`lib/race/race-sim.ts` is deterministic: a fixed step, a seed per circuit, no allocation per
step. Gaps are timed, not divided out of distance: how long ago the car ahead was where this one is.
A car's speed is the lap's own limit less what fuel, tyres (`tyres.ts`), the air behind another car and
its 2025 form take off it. Passing is tuned livelier than 2025 was: some 55 a race against 31. `strategy.ts` plans the stops. `pit-route.ts` turns the pit lane's drawing into the
way a car drives, so what a stop costs comes out of the lane itself. A circuit with no entry in `pit-lanes.ts`
gets a plain strip (`lib/track/plain-pit-lane.ts`), in a race only.
`hooks/use-race-simulation.ts` steps it inside the canvas and hands out a ref the scene reads
every frame and a snapshot the HUD draws five times a second.

## Frame rate

The canvas draws on demand, except in a race and while the map turns. `auto` quality drops detail on
touch screens and lowers the pixel ratio when frames run long (`lib/pixel-ratio.ts`).

Measured on a mid-range phone (Redmi Note 12 Pro+) in Monaco:

- A logarithmic depth buffer halves the frame rate. It is on only where depth has under 24 bits.
- Cars are the heaviest thing in a race: 28 thousand triangles each. Only those in view are drawn.
- A blurred panel over the canvas costs a third of the frames. Touch screens get none.

## The globe

`bun run globe:generate` builds its textures. `ReliefSampler` repeats the vertex shader's height
formula on the CPU for whatever stands on the ground: change one, change both. A newly rebuilt
circuit joins `REBUILT_IDS` in `lib/circuit-meta.ts`, which makes its marker red.
