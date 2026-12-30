# Boxlane — Architecture

3D viewer and race simulation for Formula 1 circuits. Next.js, React Three Fiber,
Tailwind.

## Modes

`/` routes on the URL and on the store. No `track` param opens the globe
(`components/globe/`). A `track` opens the viewer (`components/track/f1-track-app`).
`race=1` opens race mode (`components/race/race-app`). Entering or leaving race mode
is a state change that writes the URL, so the store wins after hydration and the URL
wins before it.

## Data flow

```
public/circuits-index.json → useCircuits()        → circuit list, globe markers
        bacinger GeoJSON   → useTrackData()       → centerline coordinates
  public/elevations/<id>   → useTrackData()       → per-vertex elevation
  public/track-markers/<id>→ useTrackData()       → sectors, start/finish, lap length
  public/track-widths/<id> → useTrackData()       → real per-point width
  public/environments/<id> → environment-loader   → terrain, buildings, water, roads
                                    ↓
                              TrackMesh (three/)
```

`TrackMesh` is where the scene is assembled: it builds the centerline curve, the
ribbon, kerbs, apron, painted markings, the start-light gantry, the fleet of cars and
the environment layer, and it drives the race camera.

## The circuit, geometrically

Everything downstream of the centerline reads one curvature profile
(`lib/track/track-curvature`), so nothing can disagree about where a corner is:

- **`lib/track/track-corners`** turns curvature into corner runs, with hysteresis —
  entering a corner takes a 170 m radius, leaving it takes 420 m, because a complex
  like Becketts dips under any single threshold and chops one corner into several.
- **`lib/track/track-kerbs`** lays striped blocks along the inner edge of each run.
- **`lib/track/track-apron`** paves the strip the kerb is bolted to: full width
  through a corner, a verge down a straight, and nothing where a building footprint
  or a hillside says there is no room.
- **`lib/track/racing-line`** offsets the line the cars drive, smoothed forward and
  backward so it eases out and back instead of snapping.
- **`lib/race/speed-profile`** turns radius into a speed limit, then brakes into every
  corner and accelerates out of it.
- **`lib/track/track-reach-limit`** says how far anything may reach from the centreline
  on each side: inside a bend before its edge folds back, and toward another leg of the
  lap before it lands on that leg. The ribbon, apron, kerbs and barrier all stay inside
  it, and it eases in rather than stepping. `bun run race:kerbs` counts folds, barriers
  on another leg, and the steepest step of an edge.

## Hand corrections

`src/data/track-overrides/<circuitId>.json` holds corrections placed along the lap:
road width, barrier distance from the road edge, and kerb width, per side. A point holds
its values over a stretch and fades back to the automatic ones over 15 m
(`lib/track/track-overrides`). They ship in every build. With
`"kerbs": "surveyed"` the points name every kerb there is, and corners get none of their own.
`kerbPaint` gives them other colours than red and white: Silverstone's are white and near black, end in
long white wedges and are red only at some apexes. Its `bands` colour given stretches of a kerb, as Zandvoort's flags are,
and its `sill` lays stripes between the road and the blocks: Spielberg's broad white line with a blue one in it.

They are made with the track editor, a local tool: `/admin` → Track editor under
`bun run dev`, which opens race view with `edit=1`. Save writes the JSON and its
`index.ts` through `src/app/api/track-overrides/[id]/route.dev.ts`; `next.config`
only lists `dev.ts` as a page extension for the dev server, so no deployed build has an
endpoint that writes files.

The race ribbon's paving reaches at most ~1.6 m past the viewed edge on Monaco and its
one centreline smoothing moves decimetres; the bake burns 4 m of flat verge past its
own edge from the unsmoothed centreline, so the race paving still lands on flat ground
and the bake carries no overrides.

Where the dataset's centreline itself is wrong, `scripts/centreline-fixes/<circuitId>.json`
holds a better line, and `circuits:generate` lays it over the dataset's. Bahrain's runs midway
between the road's edges on the satellite imagery, Monaco's too, and its file carries the road's
width at each point: `track-widths` are written from it. The bake and the race audits read the result
from `public/circuits`, so a fix reaches all of them; after one the city is baked again, and
`elevations:generate <id>` run if the number of points changed. The hand corrections and the pit
lane are measured along and off this line, so they move with it. Hand corrections also reach
the map view where it draws a real road, on painted ground.

A banked corner is `scripts/lap-camber/<circuitId>.json`: the road's height across itself, a row every few metres of the
lap, read off a height model fine enough to see it. `lib/track/track-camber` answers it at a place of the lap. The bake
burns the banked road into its ground with it, writes it to the manifest, and everything the viewer lays on the road
(ribbon, kerbs, barriers, lines, cars) goes by the same rows. A circuit without the file is level across.

A pit lane is an entry in `src/data/pit-lanes.ts`: its edges, lines and garages in metres along
the lap and off the centreline, and the roads in and out of it where they run apart from the lap.
The way out is paved up to the corner's kerb. `buildPitLaneGeometry` turns it into three meshes, the paved
surface, what stands beside it and the teams' name boards, wherever the road is drawn paved.
Garages and pit wall stands go to `PIT_ORDER` in `lib/race/f1-teams`, last year's champions
nearest the entry; where the garages face away from the road the stands are a floor over them,
behind the windows `pit-upper-floors.ts` builds. A lane above the lap can have a walk past its rail,
with a parapet over the road below (`pit-terrace.ts`). Silverstone's lies in open grass (`grassIsland`):
its banks are meshes of the ground's own material, the building's face stands at an angle to the road
(`garages.offsetM` as a list), and the way in has no walls (`entry.open`). Austin's is on the left of the lap (`isLeft`):
its offsets are positive toward the pits all the same, and only the gantry's feet are counted to the right. The same entry holds the start zone: the chequered finish line, the gantry's
two feet and what its banner is on (`truss-gantry.ts`, `footbridge.ts`), the arm the start lights
hang from where they have one, and how many boxes the grid has and which side pole is on. `fall` lets
the lane down where the ground past the pit wall drops away, `boxes` paints a sponsor's boxes before the garages.
The barrier leaves the road's pit side alone along the lane, and the edge line opens where it joins. The race does
not use the lane yet.

## Barriers

A mapped wall that steps aside and goes on the same way is baked as two, with a way out between them (`scripts/env/barriers.ts`).

A street circuit with no survey wears a plain wall along the paving's edge (`track-barriers.ts`).
Where a run-off is wider than an offset from a tight bend can reach, `src/data/run-offs.ts` draws
its wall as a line of its own, in metres along and across the lap; the plain one gives way to it.
Where the run-off is the start of a street, the entry has the street's other side too, and the road's
barrier starts again there with a nose. The road is drawn over the ground, so the run-off gets a floor
on the road's level up to its walls (`buildRunOffFloor`), in the bank's mesh; what it is made of is
the ground survey's paint. White blocks on it are quads of their own, the paint's texels are too coarse for them,
and so is the yellow hump behind a kerb.
Hoardings over the road are in `src/data/hoardings.ts`, built as the start's gantry is (`frame-hoarding.ts`, or a closed portal with a tail on its banner, `portal-hoarding.ts`); `road` puts one over a
road of its own, as at Silverstone's pit entry. On painted ground the lap is drawn at its real width in every view, as the
ground is painted up to that edge.

What stands beside the lap is surveyed per circuit. The bake asks OSM for walls, guardrails,
tyres and fences near the lap (`fetchBarrierWays`), keeps the ones that face the road, adds
what `barriers.add` in `overrides.json` draws by hand, and sets the lines on its ground
(`scripts/env/barriers.ts`). They land in `city-manifest.json` as `barriers`, and
`lib/track/surveyed-barriers` builds them in both views, by kind, as four meshes at most. They are lit by a
neutral matcap, not the scene's lamps: the map's red and blue ones turned grey steel purple. Where the
lines cover less than half of the lap's two sides the map is too thin to trust, and the
manifest has none. Race view then stands a generic wall and fence beside the road only on
`src/data/walled-circuits.ts`, the circuits that do run between walls; the rest get nothing.
A road without a wall gets a bank of ground up to its edge (`buildBankGeometry`), or the raised
ribbon would show its side. On painted ground the bank and the strip next to the road read the
same paint as the terrain, so grass and run-off reach the white line. OSM's tags can be loose, so
`barriers.kinds` says what they stand for on one circuit: Bahrain's walls and fences are guardrail. Its
tyre walls are not mapped at all: they were read off satellite imagery unrolled along each rail, with
their depth in rows, and drawn into `barriers.add`. Silverstone's rails and tyre walls are painted red
and white; the same picture says where, and `color` in `barriers.add` carries it. A painted line
takes the place of the bare one mapped under it, fence and all: two walls on one line flicker. With `second`
too, a tyre wall is painted in blocks of the two, as Lusail's are, each `blockM` long.
Where `barriers.add` draws every line of a
circuit, `barriers.isWhole` keeps the mapped ones out: Silverstone's.

## Terrain

Where a city is baked, the ground is the bake's: the belts carry it as geometry and
`city-manifest.json` carries the track's own profile along it, which is what the
ribbon and the info panel both read. `lib/env/terrain-sampler` serves the older
path — the one `environment-layer` draws — and owns its rendered height field: the raw
elevation grid with water flattened, a trench carved along the track, and interpolation across the same
two triangles the terrain mesh builds per cell. The mesh reads its vertex heights back
from the sampler, and everything draped on the terrain — roads, buildings, the track
ribbon — samples through it, so nothing has to guess a clearance that keeps it above a
surface it cannot see.

The baked ground's light is one function of place, whichever belt draws it. Its
normal is the area-weighted normal of the drawn faces around a place, summed over every
belt so both sides of a seam agree, then averaged with its neighbours' three times
(`smoothLight`); faces steeper than about 72° (steps, skirts) and faces under the sea
plane do not count. Read off a filtered copy of the ground instead, the light disagreed
with the faces it fell on and a cliff came out a chequerboard. Its shade comes from one
lattice (`buildGroundShade`: sky, slope, blur in metres) that every belt reads by
position. Within a cell of a retaining wall the 15° crease stays (`TERRAIN_CREASE_DEG`),
which keeps a built step sharp; a cliff is the ground itself and shades as it does. A
plain cell splits across whichever diagonal joins its two closer corners
(`splitsOnMain`), so a ridge at forty-five degrees to the grid is drawn as a ridge and
not as a saw; `Ground.at` reads the same triangle. Water with land within two core cells on both sides is filled as land: narrower
than the grid can draw, it came out as a slot the height of the cliff around it.
`env:audit` holds each belt to 1% of gentle-ground edges — under 25° over 20 m — where
the light still breaks; on steeper ground a turn that sharp can be the relief.

Two belts meet at a hairline, and the skirt that hides the gap is lit as the ground it
hangs from; lit as a wall, it drew every seam as a line. The belts ship in separate
files, and `meshopt` quantises each mesh on its own box: two belts snapped one seam
vertex to lattices up to 0.23 m apart, and from above the sea showed through a skirt
seen edge-on. The terrain and the plinth are quantised on one shared box instead. Everything
else takes 16 bits, not 14: a step of 11 cm put glass set 5 cm off a wall into the wall. A coast raised to the core puts
a ring of city between itself and the far belt, so the cell never jumps more than twice.

The ground does not end at the sea: past the shoreline it carries on as a seabed falling
away by its distance from the shore, so there is no edge to fall through. Cut at the
shoreline instead, the ground had an edge, and every skirt that hung from it missed a jog
somewhere — the sea showed through slits under the cliffs, and a capped cliff stood as a
row of shards over its own hem. A cell the shoreline crosses is drawn as its land side,
a step down at the line — from at most a quay's lip (3 m) to under the plane — and its
seabed side, at vertices both neighbours share, so the waterline is the shore's line
rather than the grid's. Without the step the sea met a slope across the cell wherever it
happened to, half a metre to two off every quay wall. The step is the quay's wall too:
the separate walls `shore.ts` stood along OSM's line came out as slabs a few metres off
the ground's own edge, and are gone.
Left to the grid, the crossing followed whichever node stood taller: a staircase along
every cliff, and a saw along every quay when a single slope was tried instead. Ground
under the sea plane is the seabed to `env:audit`, as the missing ground was before, and
nothing is built or planted on it: a park by the water put its trees ten metres down.
Seabed that lies wholly two metres under the plane is not drawn: the sea is opaque.

`Ground` holds every pair of neighbouring nodes to `MAX_SLOPE_DEG` (55°) after its
smoothing: the excess is shared between the two and spreads over a few cells, and only
the road holds. The DTM drops a cliff in one cell where it can, and a face that sheer
and a cell wide drew as a shard however it was lit; at 70° the city belt's 8 m cells
still stood 22 m apart and the brow over Fontvieille kept its teeth. A built wall is let
through — one taller than the limit allows in a cell is a cliff's brow, not a street's.
The limit moves one pair of nodes at a time along the axes and leaves a crumple of its
own on a face, so the ground is smoothed and limited again `SETTLE_ROUNDS` times after.
Before that, the ground is held under the lip plus the same slope off the shoreline
(`shoreCeiling`), or a cliff a metre from the water drew a sliver from its brow down to
it. The distance is measured to where the mesh cuts the line, between two nodes either
side of it (`distanceToShore`), not read off the land scalar: that jumps where the line
hands over to the raster, and under Le Rocher a node it put 11 m inland stood 2 m from
the lip with a 16 m wall over it. The town's street levels stay under the ceiling too.
The ground and its mesh read the shoreline from one function (`buildLandAt`), and a
node the line calls land but the raster sea, which borrows its neighbours' height, is
held under the same ceiling (`Ground.ceilingAt`). A scrap of land the sea rings, smaller
than a filled hole, is drawn as sea: it is the line and the raster disagreeing off a quay.

Heights come from the best provider that covers the place (`scripts/env/raster.ts`): AHN over the Netherlands
(`ahn.ts`), IGN over France, the USGS over the United States (`usgs.ts`), Canada's HRDEM around Montreal (`hrdem.ts`,
one great GeoTIFF read square by square through `cog.ts`), the BEV's laser scan around Spielberg (`bev.ts`, the same way), Wallonia's around Spa (`spw.ts`, whose server gives a province
only whole: the first bake reads it once, for an hour, and keeps the square it needs), a 30 m raster elsewhere. `knowsWater` says how a survey
tells water. AHN has it `"as nodata"`: its sea has no height, its lakes lie level at their lowest shore, and nothing flat
has to be guessed wet. There the mapped coastline is left out, being another day's tide,
what was measured is held 0.3 m over the sea, and the country past the block takes its shore from the same model, or the
beach would step at the rim. HRDEM has it `"as ground"`: a river is one more slope, so the water is given by hand.

Water that is not the sea's. The scene has one sheet of open water, at zero. `terrain.waterLevelM` in a circuit's
overrides says how high it really lies, and every height is counted from it; `masks` of the kind `water` are where it
lies and the `quay` splines its shore. The map's own areas of water are then left out of the shore, which they would
cut a second time, and the ones the sheet covers out of the ponds (`greens.remove`).

A 30 m raster is metres off along a flat road, and the cars' own positions are not. Where
`scripts/lap-heights/<circuitId>.json` holds the lap's heights off race telemetry, `lap-heights.ts` smooths
the raster to what it really knows, brings the ground beside the road to the lap and lets go of it
over 250 m; the raster's level is kept, only its shape is not.

The road is burned into the field before anything is meshed: flat to its half width
and a verge of one terrain cell (`DEFAULT_VERGE_M`, 4 m), then eased back to the ground.
The verge stops at a surveyed line — a retaining wall beside the road keeps its step —
and where two legs of the lap run within reach of each other the lower road keeps the
verge between them, so the step is a wall past its kerb rather than a slope across it.
The ground keeps the burned road as it is (`roadLevel`): neither the belts' filter nor the
town's street levels (`streets.ts`, silent within 8 m of the centreline, and never carried
across water: the harbour's streets are not the level of the mole beyond it) move it. A park has no town:
`terrain.isPark` in `overrides.json` leaves the levels out, and its mounds stay. Under
the ribbon itself a node is held at the road's level even where the field was not burned
that wide; outside a tunnel only, or the hill over it would be cut down to it. A
cutting's bank left there came up through the tarmac by the tunnel's mouth. Where
a wall stands within a cell of the ribbon's edge the 4 m mesh still ramps over it; that
needs the wall drawn as a face, which the terrain does not do yet.

A town on a slope is built in benches: the street is level kerb to kerb and the bank or the wall
beside it takes the drop. The belts' filter averages a bench away, and the paint then lay askew:
half of Monaco's street samples tilted more than 12%. On painted ground `scripts/env/benches.ts`
puts them back. Along every street the paint shows, a bench's level is the flattest strip of the
survey within 4 m of OSM's line, settled along the street so that it climbs and does not jump; the
lap out to its verge is a bench too, and a street that ends there comes up to it. Only ground that
falls more than a metre beside the street gets one. The edges are constraints of the mesh, like the
ribbon's, and keep their crease. A bench stops 9 m short of the shore and before the far belt.
Two benches side by side at two levels keep a metre of bank between them, and the bank is lit by
its own faces smoothed along it, or each long triangle of it shows.

The viewer lays the lap's verge at the road's level and knows neither houses nor drops, so the bake
walks the lap and writes how far the verge may go on each side (`verge-room.ts`,
`manifest.track.verge`): up to a wall, or half a metre back from the brow. Over the sea it is the
quay and nothing holds it. Paving, bank and barrier all read it through `withVergeRoom`.

A height field cannot open, so a street that goes into the hill ends at a concrete mouth
(`street-mouths.ts`): a dark opening in a frame, dug down to the lowest ground under it.

The core belt is a grid, but not where the ribbon runs through it. The ribbon's edges,
built by the same code the viewer draws with (`ribbon.ts`), are edges of the mesh: the
cells they cross are triangulated together with them as constraints (`cdt2d`), and a
grid node within 1.2 m of an edge is left out. `env:audit` holds the ground under the
ribbon.

### Painted ground

A circuit listed in `CIRCUIT_PAINT` (`scripts/env/ground-map.ts`) gets its
ground painted from straight above, as maps of distances to each kind's edge, one kind to a
colour channel: `ground-broad.webp` holds car parks, the light ground beside the lap and lawns,
and `ground-fine.webp`, at twice the detail, painted run-off, streets and racing tarmac.
`lib/env/ground-paint` compares that distance with the size
of a screen pixel on the ground, so an edge is one pixel wide at any zoom; drawn as colour at
the same 2048 px, a 5 m road was three blurred texels. The distances are measured from the
shapes, not from a raster of them (`scripts/env/distance-field.ts`).

What lies between the lap's barriers is a survey, `scripts/ground-surveys/<circuitId>.json`:
rings of asphalt, light ground, paint and grass traced off satellite imagery. It replaces
whatever the map has there. A guess from the corner radius was tried first and matched nowhere.
Everything past the barriers is OSM's. Monaco's asphalt rings run from wall to wall as the scene
stands them, so a barrier or a centreline that moves there needs its ring moved too: asphalt drawn as
wide as OSM's line showed past the walls.

Where a whole property was traced, as Silverstone's airfield is, the survey's `grounds` holds what lies
past the barriers: OSM's sand, lawns, car parks and roads where the picture agrees with them, and between
them the picture with its edges straightened. Worn `tarmac` is told from fresh `asphalt`, which is the road's own.
Its `bays` are rows of car park bays; `scripts/env/bays.ts` lays each as a strip on the ground and
`lib/env/bay-paint` draws the lines by the share of a pixel they cover, so they pale with distance and never shimmer. Open country also keeps
its ponds: `water.json` laid on the ground as lids, since the sea level never reaches them.

The pictures and letters painted on the run-off have too many colours for a channel each. The
survey's `art` lists them as coloured rings, bottom first, and `ground-art.webp` holds them as
plain colour at 0.6 m a pixel, over their own rectangle only. The shader reads it as the colour of
the light and the painted ground, so grass, streets and tarmac still cut it with a sharp edge. Where paint ends
on bare ground, as Lusail's strips and mosaics do, 0.6 m is a blur from the road: with `isArtCut` the survey's
`paint` is the outline of all the art, a distance field cuts it, and the colours run past that edge. What is
woven finer, as the band along Lusail's straight, is quads in the pit lane's mesh (`band` in `pit-lanes.ts`).

A map of the whole scene has 1.8 m to a texel, and a place seen from beside it shows that: a thin wedge of
concrete melts and a long edge waves. Where the survey has an `outline`, one ring round a property traced whole, OSM
draws nothing inside it, no tree is guessed there past the survey's own `trees`, and the ground within 150 m of the lap is stored again as tiles of 32 m at 0.5 m a texel,
only where they hold an edge (`ground-near-lower.webp`, `ground-near-upper.webp`). The shader finds a tile through a
small index and reads it when a pixel covers less than 0.6 m, so from above the coarse maps are read alone. Silverstone
has it: 1.2 MB of pictures.

A mark has no width even there. The survey's `detail` names places, equal rectangles, with their coloured rings;
`ground-detail.webp` stacks them at 0.14 m a pixel, clear but for the marks, and lies over whatever the ground is.
Silverstone's two ends of the pit lane and its helipads are marked so. It costs a texture as large as its places, so it
is for a few of them. With `hasArt` the survey's `art` is drawn there too, as sharp: at five of Jeddah's corners.

The manifest's `ground` says which rectangle of the scene they cover and holds the
colours, and `city-layer` lays them over the terrain in its own material, which costs no draw
call. The same list swaps the kit's trees for palms and leaves out the park lids, which the
picture already has. Its `spruces` make every tree past a height one of those: `spruces.bin`, a mesh of their own. Paving OSM lacks goes in `overrides.json` as masks of kind `paved`,
and pale ground no garden may be guessed on as `bare`; within 7 m of a coastline nothing is green either. The
map view draws asphalt, kerbs, walls and the pit lane there instead of the red ribbon, lit as the
ground is and in the run-off's own colour, so the two read as one surface; the sectors' colours lie on the road alone.

Nobody maps a villa's garden, and the satellite calls it built-up, so it came out as paving. With
`hasGardens` in the paint (`scripts/env/gardens.ts`), ground less than 42 % under roofs and roads is
green, in the block only near green that is known and away from the sea, the lap and mapped paving.

Every paint carries a `daylight`: the colours of the sky's fill, of the bounce, the sun and the sea.
`look-sun` then lights the map view too, in either theme, and draws through three's neutral curve. The film curve greyed the pale walls, and turning the
exposure up only bleached them. Where `lake` is given, lids of still water inland take that colour. The knobs of the look panel multiply these values.

Its sea pales over the shoals: the spare channel of `outskirts.webp` says how shallow it is, from how
much more green than red the Sentinel-2 scene has off the beaches, and as a narrow strip along the
shore as the block draws it. Harbours have none. It costs one texture read on the water.

Such a circuit has no block edge either. `scripts/env/beyond.ts` bakes the country round it, 9 km
each way: `beyond.bin` is its relief at 100 m a cell, `beyond.webp` what covers it, with the
sea left out of the alpha. ESA WorldCover says what each pixel is and the paint's palette what
colour that kind is on the whole; a clear day's Sentinel-2 scene, named in the paint, adds how the
pixel differs from the rest of its kind. OSM's roads and airfields go over that, so a road that
leaves the block runs on. `city-layer` swaps the plinth for `buildHorizon`
(`src/lib/env/horizon.ts`): land grown outward from the wall's own top edge, so it meets the
terrain without a seam, and settling to the real relief over 400 m. The paint cuts the coast, being
five times as fine as the heights, which run on a little under the water for it. The sea is a flat
sheet under all of it, as glossy as the block's own, or the sun would whiten one and not the other.
Both dissolve into the haze of the sky, and the camera stops 5 km out, before the map does. It
costs two draw calls and the sky's. The land's normals are read off the relief, not off its own
long triangles, which streaked the hillsides, and at the rim they are the block's own: once every
belt is in, `meetLight` eases one into the other over 380 m, or the light changes on a line.

With `hasFields` in the paint the picture is drawn inside the block too, under all that is mapped:
open country is its fields, and a rim between painted and seen meadows would show. What is brighter
than its kind is held back there, or white roofs and tents come out as patches of fog.

The satellite's ten metres to a pixel are a smear beside the model, so for 2.3 km past the rim
`scripts/env/outskirts.ts` draws the ground as the block's is drawn: `outskirts.webp` holds the
distances to the edge of what is green and what is land, `outskirts-roads.webp` those of the roads,
four times as fine and one channel, and the shader (`src/lib/env/outskirts.ts`)
lays that over the picture and lets go of it over the last 500 m. Its green is the block's own at the
block's edge and turns into the picture's over 900 m, or the picture would start on a line. Roads are as wide as OSM's lanes
make them; drives and the lanes of car parks are left out. OSM's houses stand on it out to
2.5 km as boxes of their own area and turn, seven numbers each in `outskirts.bin`: two instanced
draw calls, ten triangles a house, 5,200 houses round Monaco. Few of them are tagged with a height;
the rest get one by their size, and their colours are the palette's, not a survey's.

Where the block has surveyed trees, `outskirts-trees.bin` goes on with scattered ones: as thick at the
rim as inside it, on what the satellite calls green, in clumps, thinning to none at 750 m. A wood
that ended with the block drew its outline. The file has their heights over the ground and the viewer
stands them on it. Monaco has 3,700, 20 triangles each in one draw call.

A place with `daylight` has a moving sea (`src/lib/env/water.ts`): one tile of waves, drawn once
and laid three times at angles of its own, so its mipmaps flatten the far water instead of letting
it glitter. A plain repeat is a comb drawn over the bay from high up, so each sheet is laid in
patches that take their waves from different places on the tile, and noise that never repeats
darkens the sea with depth and roughens it with gusts. None of it is drawn out along the wind:
from above that makes stripes, and what a satellite sees is an even blue with the waves for its
grain. The blue channel of the country's ground map says where it differs: over the middle the bed
is shallow, under it land shuts the water in on most sides, which makes a harbour dark and still.
A boat's wake is a strip along the whole of its way on which the shader finds how far ahead the
boat is, so it bends as the way did. `src/data/traffic.ts` is what is under way there, boats,
helicopters and gulls, on closed lines by one clock (`sea-traffic.tsx`), which also asks for the
frames, thirty a second. In the performance quality, which phones get by default, and where the
system asks for less motion, nobody asks and it moves only while the camera does. On an RX 6900 XT
at 1500 by 900 the sea takes about 0.4 ms of a frame and the rest under 0.1.

A circuit raced after sunset (`src/data/night-races.ts`) is lit by its floodlights instead, unless
the link says `light=day`. The bake writes where the lamps of the `light-masts` landmarks hang into
the manifest, and `night-lights` paints from them, once, a picture of where their light falls
(`src/lib/env/floodlight.ts`). Two far spotlights throw that picture over the scene: a lamp each
would be two hundred lights a pixel. They cast no shadows, and cost 0.1 to 0.2 ms a frame at Bahrain.

By day in the race view the afternoon sun stands in the south-west, north-west south of the equator
(`look-sun.tsx`). Its one shadow map covers a box round what the camera looks at, which grows as the
camera backs off, about a texel to a pixel, and shadows fade over the box's last quarter: a fixed box ended them on a line in the middle of the pits.
The city takes shadows there, and its buildings, stands and trees cast them (`setShadows` in `city-layer.tsx`), for 0.1 to 0.2 ms
a frame; phones take them and cast none of the city's. Fences cast none: a post is thinner than a texel and smears.
A car also carries its own dark patch under the floor (`car-fleet.tsx`), which is all that holds it to the road at night.

A road that dives under the lap is an entry in `overrides.json` → `underpasses`
(`scripts/env/underpass.ts`). Its two ramps are cut out of the core belt the way the ribbon's
edges are cut into it, as constraints of the mesh, and the walls, the floor and the bore are
built along the same edge. Bahrain's is the narrow service road alone: the drag strip
beside it crosses the lap on the level, though OSM has it in a tunnel. Imagery from 2017 shows the
strip's own barriers standing across the lap. The two mouths may lie at different depths, as Zandvoort's do. A ramp may bend
(`mouths` says which points of its line are the mouths), as Lusail's do, and the lap's verge stops at its edge.

The tunnel the lap itself drives through is `scripts/env/gallery.ts`: a flat-roofed gallery on the
lap's own line, a tiled wall with lamps and, on the side `tunnels.gallery` in `overrides.json`
calls open, columns with daylight between them. The mouths are surveyed there; without a survey
they are where the hill is high enough over the road. `galleryHollow` keeps the room clear: ground
that would come through the roof is not drawn, a house at a mouth is cut round it, and a wall over
the road stops at the roof. The gallery lights itself, so its normals all point up. The road's
ribbon, paint and rubber run on through it; paving, bank and catch fence do not.

Trees a survey saw are `trees.bin`: `scripts/env/canopy.ts` takes the surface model's height over
ground, leaves out roofs, roads, water, jetties, the pits and what is planted by hand, and stands a
tree on each crown that is left, the tallest first, a crown apart and thinner past 450 m from the lap (`farTreesM` in
`ground-map.ts` thins a circuit of woods further).
Five numbers a tree, the nearest to the lap first; `lib/env/trees.ts` draws them as three instanced
meshes, 80 triangles a crown for the first 700, 20 for the rest, trunks for the first 3000. Monaco's
cost 0.05 ms a frame at 1920 by 1014 on an RX 6900 XT. Where there is no surface model, `guessCanopy` makes one up: crowns on what WorldCover calls trees, and on
the map's woods, rows and single trees, 7 to 16 m tall, nothing on ground the survey traced as cleared. In the
desert each tree is a dark spot on the picture, so the ground survey's `trees` lists them and nothing is guessed.
Its `palms` are the same for palms.

Buildings a circuit is recognised by are entries in `landmarks`
(`scripts/env/landmarks.ts`), and the boxes they replace are listed in `buildings.remove`.
A plain hall, tent or washroom is a `shed` (`scripts/env/sheds.ts`): its ridges, rooflights, doors and
windows are counts in the entry.
Each is a kind — a stand under a tent, a stand on masts, a hall under tents, a round tower,
flats behind balconies, a sea wall, a flat deck, a lane over the lap — set on a front line that faces the track or
on an outline. They ship as one mesh with a colour at every vertex:
one draw call, about 40k triangles in Bahrain. After dark its pure white gives light and
`#fffffa` is a roof the lamps do not reach (`keepLights`, `paintLights`): the letters on Jeddah's main stand. A podium is one more kind, a style to a circuit
(`scripts/env/podiums.ts`, `docs/podium-sources.md`). Land newer than the height model is laid by
`terrain.made`, an outline with spot heights; where its edge has to be straight a deck covers it,
since the raster is 3.9 m to a cell. With `underLap` it is laid before the road is burned in, as at Jeddah, where the lap
itself runs over it. Positions are from satellite imagery, shapes
from photographs, and heights are estimates.

## Buildings

Where the map has few houses, `beyond.houses.tracedIn` of a circuit's paint names a country of Microsoft's traced
footprints, and those the map lacks join the town (`scripts/env/traced-houses.ts`): Jeddah's. Under 90 m² one is a hut 3.4 m high.

A circuit with a survey in `scripts/roof-surveys/<circuitId>.json` has a town in its own
colours (`scripts/env/city-colors.ts`): ten kinds of roof, read off satellite imagery by OSM
id, and walls that go with them. The roofs are what the picture shows; the walls are a palette,
since nothing seen from above says what colour a facade is. A survey may name that palette
(`walls`): Saint-Lambert is brick. Where a laser scan saw the roofs it gives `gables` too, the bearing of a house's ridge,
its eaves, its rise and whether its ends slope, and the house gets that roof (`scripts/env/gables.ts`): Spielberg's farms. The colour is baked into the
vertices over the occlusion, so it costs nothing to draw.

The same circuits have windows. `scripts/env/facades.ts` gives every wall a kind (shutters,
plain windows, separate or continuous balconies, piers, arches, with shops below or not), read off a
photograph where `scripts/facade-surveys/<circuitId>.json` has it, and writes where each corner of it is, in
bays along the wall and storeys up it, into its uv, which also carries the kind.
`lib/env/facade-paint` draws the rest in the building material's shader: no triangle, no
texture, no draw call. Each mark is the exact share of the pixel it covers, so a far facade
settles into its average tone instead of shimmering. On a Radeon RX 6900 XT at 1920 × 1014 the
windows add 0.05 to 0.07 ms to a frame of 0.25 to 0.35. The uv adds 1.2 MB to Monaco's bake.

A footprint extruded whole on Monaco's slopes is a blind plinth downhill and a burial
uphill, so a piece still spanning 8 m of ground is split along its fall line (up to
sixteen terraces), and each terrace stands on its own middle with its walls run down to
the ground under each vertex. Terraces of one building whose roofs come within a storey
of each other share the higher roof, and no rim runs along the edge between them: at 4 m
and a roof per terrace, a hillside block was a dozen rimmed steps and the city read as a
heap of them (9,694 pieces from 4,808 footprints; 5,947 now). Where the map lays a part over
its outline, two walls share a plane and flicker; the lower one stands back into its own
building (`stepBack`). A roof is a step darker
than its walls, by a tone picked per building, and takes one shade over its whole face —
read per corner, a corner by a taller neighbour drew a dark streak along every long
triangle of it. On a cliff — ground steeper than 40° along a footprint's walls (`onCliff`) —
the surface model reads the brow's roofs over the foot's ground: a 9 m house by Le
Rocher measured 59 m and stood as a tower down the face. There a measurement past one
and a half times the tag gives way to the tag. Cutting such footprints back to the brow
instead emptied the Sainte-Dévote ravine and left the towers standing. Walls are one tone; the
shop-front band read as a grey stripe along the foot of every building. A wall runs along a contour, so the same cut puts a
wall-crossing footprint's halves on their own sides of it. Heights are measured off the
MNH surface model where one exists — the
Millefiori at 111 against 111, the Mirabeau at 81 against 81 — and the OSM tags are the
fallback. A footprint with no ground under it at all is dropped, unless its centre sits
on a pontoon deck, whose height is its ground. `env:audit` holds every piece off the
air and counts footprints crossing a retaining wall.

## The race

`lib/race/race-sim` is pure and deterministic: a fixed `dt`, a seed per circuit, no
allocation per step. Cars follow the racing line at their own pace; a car that catches
another either finds room beside it or queues behind it. The line (`lib/track/racing-line`) is
the path that bends least within the road, pulled back to the middle over 40 m. That figure was
fitted to car positions from qualifying at Sakhir in 2024 (openf1.org): half of the lap lies
within 1.2 m of them. A lane is a distance off that line, not off the centreline, so two cars
keep theirs while the line swings across the road. Each car keeps a ring of
(distance, time) samples so gaps are timed — how long ago the car ahead stood where
this car stands now — rather than estimated from distance over speed.

`hooks/use-race-simulation` owns the state and hands out two channels: a ref the scene
reads every frame, and a snapshot the HUD re-renders from five times a second. The
stepper runs inside the Canvas, where the frame clock is. The step is the same in every
quality setting: a coarser one runs a different race.

## What a frame costs

`auto` takes the light path on anything with a coarse pointer or a narrow screen: a still sea
and fewer diorama buildings. `performance` takes it everywhere and drops the shadows and the
extra pixels too. `quality` takes nothing away.

`auto` also watches the frames while they follow one another: in a race, on a turning map and under
a finger that moves the camera. Where half of them take over 18 ms it draws fewer pixels, 1.25 and then 1 to a CSS pixel instead of 1.5,
and goes back for good if a step wins nothing, as on a phone held to 30 (`lib/pixel-ratio.ts`).

Measured in a Monaco race on a Redmi Note 12 Pro+ (Mali-G68), at a pixel ratio of 1.5:

- **The logarithmic depth buffer** halves the frame rate, 54 against 29, because a shader that
  writes depth cannot be skipped by a depth test. It is on only where the browser gives fewer
  than 24 bits of depth. Elsewhere the near plane backs off with the camera instead
  (`camera-near-plane.tsx`).
- **The cars** are the heaviest thing in the scene, 28 thousand triangles each and as many again
  in the shadow map. `car-fleet.tsx` draws only those the camera sees, which took the rest: 59.
- The painted façades, the sea, the ground and the anti-aliasing cost a race nothing that shows.
- **The map of Monaco** is the heavier view: all of the city and a screen of sea, 33 frames at 1.5
  pixels and 43 at 1. The sea's shader is ten of them. Reading its noise from a texture did not
  help, the far water misses the cache, and neither did drawing it last: Mali already skips what is
  covered.
- **A blurred panel** over the canvas is blurred again on every frame: 46 frames against 65 with a
  finger turning the map of Monaco at 1. `globals.css` takes the blur off touch screens, in every
  quality.

## Elevation smoothing

SRTM data spikes on tight street circuits. `lib/track/elevation`:

1. `normalizeElevationProfile()` — outlier removal plus a local median filter
2. `smoothByTrackDistance()` — weighted averaging along track distance
3. `limitTrackGrade()` — caps slope, four bidirectional passes

In terrain mode the curve's Y comes from the terrain sampler instead, smoothed over a
120 m window so the ribbon does not ripple with every DEM cell.

## Caching

1. Static JSON under `public/` — the normal path
2. localStorage, versioned (`f1tv:elevations:v2:`)
3. Open-Meteo / OpenTopoData at runtime, as a fallback only

## Globe

`bun run globe:generate` builds the Earth maps in `public/textures/earth/` from NASA
public-domain sources: `earth-day.jpg` is Blue Marble Next Generation (July 2004), and
`earth-relief.png` carries GEBCO land elevation in red and a land mask, cut from the
GEBCO bathymetry, in green. Both are 4096 px equirectangular; downloads cache in
`.cache/globe/`.

The Earth is one sphere — 768 segments around on a desktop, 384 on a phone — whose
vertex shader lifts land by a coastal step plus exaggerated elevation, read from a mip
of the relief so a vertex sees the average around it. The fragment shader shades the
slopes from the full-resolution relief, so hills too small for a vertex still catch
the light. Light comes from the camera's upper left, so the face in view is always lit.
Toward the limb the colour thickens into atmosphere; the sea has no highlight. `GlobeHalo`, one quad behind
the globe, adds the outer haze — narrow against space, wide on the light page — and on
the light page a soft shadow below, so the globe does not sit flat on white.

`ReliefSampler` reads the same mip on the CPU and repeats the shader's height formula:
markers and the country outline stand on the surface the GPU draws. Change one, change
both.

Markers are one instanced quad drawn by a fragment shader; the country outline of the
circuit in focus loads `data/country-borders.json` on first hover. The canvas draws on
demand: idle drift, camera moves and the active marker's pulse are the only frames.
