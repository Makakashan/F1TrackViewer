# Monaco: sources checked for the bake

What the terrain and heights stand on, what was verified against reality, and
what is still approximation. All open licences below allow baking; the photo
sources are look-only.

## Elevation

- IGN RGE ALTI 1 m (https://www.data.gouv.fr/datasets/rge-alti-r) — Licence
  Ouverte 2.0. Covers metropolitan France only: Beausoleil, Cap-d'Ail and the
  Tête de Chien slopes are in, Monaco proper is not. Updates stopped 2024
  pending LiDAR HD. Not adopted: nothing open covers the Principality itself.
- IGN LiDAR HD MNT 0.5 m (https://www.data.gouv.fr/datasets/mnt-lidar-hd) —
  Licence Ouverte 2.0, national programme due 2026. Same border problem: French
  communes yes, Monaco no. Candidate for the French slopes when a tile reaches
  the border; measure against the 3.9 m field first.
- Monaco DPUM / urbamonaco.gouv.mc — the Principality's own cadastre and a 3D
  "jumeau numérique" fed by mandatory project models (CCTP 3D since 2010).
  Consultable, not open: pro login only. No downloadable DTM found.
- Copernicus DEM GLO-30 — global fallback, 30 m: coarser than the 3.9 m field
  in use. Not adopted.

Still approximation: the field over Monaco is the 3.9 m DTM in use. It predates
the Mareterra reclamation (delivered 2024, Renzo Piano): 15 buildings of Le
Renzo I/II stand on what the raster calls sea and are dropped. Fixing that
takes either a Monaco source above or hand `terrainPoints` in
`public/environments/mc-1929/overrides.json`.

## Building heights

MNH (surface minus terrain, 75th percentile in the footprint) verified against
published heights:

- Tour Odéon 170 m / 49 floors (https://www.odeon.mc/en/la-tour-odeon.html,
  https://en.wikipedia.org/wiki/Tour_Odeon) — bakes at ~169 m.
- Le Millefiori 111 m / 37 floors, 1 rue des Genêts
  (https://fr.wikipedia.org/wiki/Tour_Le_Millefiori,
  https://mapcarta.com/W94399978) — bakes at 111 m.
- Le Mirabeau 81 m / 26 floors, 2 av. des Citronniers
  (https://en.wikipedia.org/wiki/Le_Mirabeau, https://mapcarta.com/W94399524)
  — bakes at 81 m.
- L'Annonciade 111 m, Parc Saint Roman 108 m, Périgord I/II 93 m, Roccabella
  and Simona 90 m (https://www.skyscrapercenter.com/city/monaco,
  https://www.miells.com/living-in-monaco/news/tallest-buildings-in-monaco/).

MNH reads above local ground, so on slopes it sits below the architectural
figure (measured from the lowest entrance); the three checks above show the
gap is a metre, not a storey. OSM tags remain the fallback (672 buildings).

### Buildings that are not there

OSM tags as `building` what is a deck, a court or a garden level with the ground, and the bake
extruded it. Every footprint over 150 m² with less than half of it above 2.5 m in the IGN surface
model (61 of them) was looked at on Esri World Imagery, since a house newer than the model reads the
same. The ones with no roof are in `buildings.remove`, with a few smaller ones found by their tags.
Among them are the garden with the open-air theatre east of the Oceanographic Museum
(`relation/11384697`, tagged both `building` and `leisure=garden`) and Fort Antoine
(`way/573030549`). The pines round the garden are placed by eye on the same imagery.

## Walls, coast, street truth

- OSM `barrier=retaining_wall`, `natural=cliff`, `man_made=quay`,
  `natural=coastline`, `natural=beach` (ODbL) — the lines the mesh is cut
  against. Larvotto's surveyed line and the raster sit up to 45 m apart where
  the beach moved; the bake follows the line and the raster keeps the beach,
  which is the remaining slit.
- Google Photorealistic 3D Tiles / Apple / Bing 3D: reference only, never
  baked (their terms forbid extraction). Used to look at Beau Rivage stacking,
  the Fairmont slab over the west portal, and the Basse Corniche walls.

### Light and colour

Set by eye beside one photograph of the 2024 race weekend from above La Rascasse. The town behind it
has a median of (169, 157, 148) at a saturation of 0.18; the scene from the harbour has
(182, 173, 162) at 0.18, and had (141, 139, 118) at 0.12. The sea is bluer than any one photograph.
The strip along the rocks, 45 m, is by eye on Esri World Imagery; off the beaches it is the satellite's.

## The race weekend

Confirmed by a plan or a picture:

- Garages, the building over them, the pit lane and its way in: the pit lane drawing in the
  FIA's 2024 event notes
  (https://www.fia.com/sites/default/files/decision-document/2024%20Monaco%20Grand%20Prix%20-%20Event%20Notes%20-%20Circuit%20Map,%20Pit%20Lane%20Drawing%20and%20Red%20Zone.pdf),
  laid over satellite imagery by the pool's corner and the road. Where cars ran in the pit lane in
  2025 (OpenF1) and the garden inside the last corner fall on it to about a metre. The garages
  back on to the road and the teams watch from the lane side of the building
  (https://redbullracing.com/int-en/bulls-guide-to-monaco). Pole is on the right.
- The 13 m between garages 09 and 10, with two blocks of team rooms and the toilets in it: the
  same drawing. It gives their outlines and names; the heights, two floors and one, and the
  colours are by eye.
- No stands on the pit wall: each team's is inside, a floor over its garages, and looks out on the
  lane and the pool's exit
  (https://www.williamsf1.com/posts/e7337645-01a7-4416-bf23-28005c89f6d6/five-things-to-know-ahead-of-the-monaco-grand-prix,
  https://www.redbullracing.com/int-en/bulls-guide-to-monaco).
- The building's face on the lane, with its open windows, bowed balconies, red canopies and leaning
  glass: https://commons.wikimedia.org/wiki/File:Circuit_de_Monaco_-_Pit_Lane_(54798540117).jpg and
  https://commons.wikimedia.org/wiki/File:Circuit_de_Monaco_-_Pit_Lane_(54799715330).jpg. The
  balconies' bow is off the FIA's drawing; the heights are scaled off the first photograph, and
  the stands themselves are the ones we have elsewhere: a stool, two monitors and an intercom panel
  to a place, as McLaren describes its own
  (https://www.mclaren.com/racing/formula-1/2026/who-sits-on-mclarens-pit-wall/). Six places is a
  middle figure, teams have from three to eight.
- The walk between the pit lane and the road out of the pool, level with the lane, with a parapet over
  the road: the second photograph above, and its width off the FIA's drawing. Autosport's Adam Cooper
  called it a "'secondary' pit wall" over the pool, four or five metres up
  (https://www.autosport.com/f1/news/postcard-from-monaco-5010859/5010859/); ours is about three. No
  source puts a team's stand on it. The guard rail, lamps and scaffolds are in the photographs, where
  along the walk they stand is by eye.
- The start line, the way out of the pits, the stands and the trees along the straight: the plan
  in the Automobile Club de Monaco's 2026 media kit
  (https://www.fia.com/sites/default/files/media_kit_2026_gb_03.06_1.pdf). The line had been
  34 m too far on; what is left of the grid's paint on Esri World Imagery agrees with the plan.
- Roof colours and what is planted: Esri World Imagery.

Still approximation: the rake and height of the stands, the pit building's height of 10 m and
its glass, the gantry's shape, the pines' size, 24 grid boxes, the paving's tone, and every
facade colour. The barriers are not surveyed: the lap wears the plain ones.
