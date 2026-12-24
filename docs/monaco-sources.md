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
the Mareterra reclamation, whose ground is laid by hand; see below.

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

### Facades

The 46 buildings round the port are read off a photograph from the Rock of 21 May 2017
(https://commons.wikimedia.org/wiki/File:Port_Hercules,_Monaco.jpg): its camera was solved from
the outlines of eight known blocks and the footprints laid over it. They have their kind of
facade and the colour of their walls from it, not their exact windows. Three measured far too low
in the IGN surface model take their roofs from the same picture, to 3 m or so: the block on Quai
Kennedy (40 m over the sea), the Thermes Marins (43 m) and the Yacht Club (30 m).

Larvotto and the towers over it (16 buildings) are read the same way off a view from the sea of
11 August 2022 (https://commons.wikimedia.org/wiki/File:Monaco_2022.jpg). Fontvieille's 21 are off two
from the Rock of 21 October 2023 (https://commons.wikimedia.org/wiki/File:Monaco_(54021098791).jpg,
https://commons.wikimedia.org/wiki/File:Monaco_(54021336363).jpg): arched loggias in ochre, pink and
red, by the block and not by the house. La Condamine was compared with
https://commons.wikimedia.org/wiki/File:Tele_view_of_apartment_buildings_of_La_Condamine_and_Les_Moneghetti_in_Monaco,_2012_July.jpg
and left to the guess, which gives the same mix.

Everywhere else the kind is a guess from the roof, the height and the OSM tag: a tiled house has
shutters, most blocks over 21 m have balconies, half of those over 11 m have shops. Storeys are the
height split into about 2.9 m. Churches, garages, car parks and stands have none.

### Hills and harbour

Compared with a view from Rue des Remparts, 21 August 2015
(https://commons.wikimedia.org/wiki/File:Port_Hercule_from_Rue_des_Ramparts_(30422184100).jpg).
The hills keep the colours of the Sentinel-2 picture up to the town's edge, and bare rock shows where
the relief is steeper than about 35 degrees, which puts it on the south face of Mont Agel and on the
Tête de Chien. Boats lie along the pontoons and quays where the two photographs have them: up to 15 m
at the narrow fingers, 18 to 46 m at the wide jetties and along the north quay. Which boat lies
where is not real, nor which has a mast: about one in six at the fingers and one in fourteen of the
yachts, by the look of the pictures. The crowns and boulders on the slopes are noise.

The boulders round the bulge at the pool entry, the lay-by and the walk inside them, and the boats along
the quay before it: Esri World Imagery. The size of the boulders is by eye.

### Trees

In the town they stand where IGN's LiDAR HD height over ground (the MNH layer the buildings are measured
on) has something 3 to 26 m tall that is not a house, a road or water. Where each stands and how
tall it is are measured; its species, its shape and its colour are not. A kiosk or a crane can pass
for one.

### Casino, Tour Odéon and Avenue d'Ostende

- Salle Garnier's dome (74 m over the sea), its two belfries and the Casino's two turrets: place and
  height off the same LiDAR, 4 m to a cell, so good to 2 m or so; the shapes and the green copper off
  views from the Rock (https://commons.wikimedia.org/wiki/File:Port_Hercules,_Monaco.jpg and the one
  above). The belfries' tops and the turrets' are by eye against the dome.
- Tour Odéon: the outline is OSM's `way/627772922` (glass, 49 levels, 170 m), split at its waist into
  the two wings, whose roofs LiDAR has at 222 and 208 m over the sea. Its blue is off
  https://commons.wikimedia.org/wiki/File:Tour_Od%C3%A9on_Monaco_2022_(cropped).jpg. The crown of
  beams on the roof is not there.
- The nine arches under Avenue d'Ostende and the low houses before them: counted and spaced on the
  2017 view of the port. The map has neither. Their depth is by eye.

### Mareterra

The quarter off Portier, on land made for it and opened in December 2024. No open height model has it,
so its ground is `terrain.made` in `overrides.json`, and its houses are landmarks.

- Outlines of the land and the houses, and the floors of Les Jardins d'Eau (8 to 12): OSM.
- The little harbour, its quays, the basins, the trees and the slabs of Le Renzo: Esri World Imagery.
- Le Renzo's 17 floors, about 70 m, on columns over the plaza:
  https://www.wallpaper.com/architecture/mareterra-new-neighbourhood-monaco,
  https://www.arcadata.com/en/exclu/mareterra-monaco-56. Its lower slabs' floors are counted on
  https://commons.wikimedia.org/wiki/File:Le_Renzo,_Mareterra,_Monaco_(cropped).jpg.
- The ribbed caissons, the wooded hill and the villas:
  https://commons.wikimedia.org/wiki/File:Mareterra_drone_shot_in_2024.png,
  https://www.dezeen.com/2024/12/05/mareterra-monaco-land-extension/,
  https://www.architecturalrecord.com/articles/17423-a-new-waterfront-enclave-expands-monacos-diminutive-footprint-by-3-percent.

By eye: the hill's height (17 m), the deck's (7.4 m, level with the old promenade), the quays', the
villas' floors, and every colour.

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
  source puts a team's stand on it. The guard rail, lamps, scaffolds with a covered camera, cable reels,
  cases, bin bags and people in high-visibility vests are in 2022's photographs, such as
  https://commons.wikimedia.org/wiki/File:Circuit_de_Monaco_-_Pit_Lane_(54799715330).jpg, taken before
  the race weekend; how many there are and where along the walk they stand is by eye. The parapet runs on
  beside the stand; where it ends, and the wall across the end of the pit building's island, are by eye.
- The start line, the way out of the pits, the stands and the trees along the straight: the plan
  in the Automobile Club de Monaco's 2026 media kit
  (https://www.fia.com/sites/default/files/media_kit_2026_gb_03.06_1.pdf). The line had been
  34 m too far on; what is left of the grid's paint on Esri World Imagery agrees with the plan.
- Roof colours and what is planted: Esri World Imagery.
- The footbridge past the start line, its lattice and columns (its stairs are left out):
  https://commons.wikimedia.org/wiki/File:Grid_de_largada_(3530968433).jpg (2009). It still stood
  there in 2025, hoardings in black, with the start lights on an arm from the town side before it:
  the onboard of that year's pole lap on formula1.com.
- The start lights stand about 16 m past the line and the footbridge about 34 m, scaled off the
  start of the 2024 broadcast to 4 m or so.
- The way out of the pits: the FIA's event notes above, and where cars drove in the 2025 practice
  sessions by OpenF1's positions (https://openf1.org, compared against and not shipped). They keep
  right of a solid yellow line and join past Sainte Dévote
  (https://en.wikipedia.org/wiki/Circuit_de_Monaco).
- The lap's centreline and road widths: Esri World Imagery and the plans above, every ten metres.
  Heights against the cars' own from OpenF1: within a metre but for Portier, where ours are up to
  1.5 m higher and agree with RGE ALTI.
- Sainte Dévote's wide kerb with bare concrete behind it, and the yellow line's sweep inside:
  https://commons.wikimedia.org/wiki/File:2013_Monaco_Grand_Prix_-_Sunday_(15272209777).jpg.
  The run-off is a shallow wedge of the tiled square: the same picture, laid over the imagery by the
  road's own markings, puts the wall one to five metres off the asphalt. The rail straight on across its
  end: pictures from May 2022, such as
  https://commons.wikimedia.org/wiki/File:Circuit_de_Monaco_-_Virage_de_Sainte-Dévote_(54763470773).jpg.
  The road's outer edge on the way in is a metre inside that rail, so to 2 m or so.
  Tiles right at the wall in 2025:
  https://www.formula1.com/en/latest/article/watch-piastri-brings-out-the-red-flags-during-fp2-in-monaco-after-finding.7netgSmvtvfQiR8P4F2S2G.
  The kerb along the wall on the way out, from before the hoarding on:
  https://www.formula1.com/en/latest/video.2023-monaco-gp-qualifying-sergio-perez-out-of-qualifying-in-q1-after-crash-at-sainte-devote.1767058620965450354.html.
- The chicane's long lane straight on, with the barrier along the house fronts, its big-block kerb
  that ends just past the second apex, and no kiosk on the lane (OSM way 432751363 is not there on
  a race weekend): pictures of 23 May 2022, such as
  https://commons.wikimedia.org/wiki/File:Circuit_de_Monaco_-_Chicane_du_port_(54783713474).jpg.
  The lane does not come back to the road: a barrier with a red and white nose parts them, and trees
  stand behind it (https://www.motor.es/formula-1/monaco-f1-moderna-obras-2027-2026117279.html,
  https://www.the-race.com/formula-1/f1-already-has-a-2026-monaco-passing-fix-it-could-deploy).
  How far its walls go down the avenue is a guess.
- Mirabeau's run-off is the open street straight on, with three white blocks across its mouth and a
  straight wall along the hotel
  (https://www.formula1.com/en/video/2025-monaco-gp-fp1-leclerc-takes-to-the-run-off-after-locking-up-at-mirabeau.1832912425271109904).
  The barrier's nose on the corner, and the one right behind the inside kerb:
  https://www.formula1.com/en/video/2023-monaco-gp-fp3-final-practice-red-flagged-after-hamilton-hits-the-wall-at-mirabeau.1767048836554779171.
- The yellow Pirelli hoarding past Sainte Dévote: the 2013 picture above and the May 2022 set. It is
  placed by eye, to 5 m or so.
- The swimming pool's exit: the road, the walls, and the stands are off the FIA's plan above. The
  first apex has a rail with its kerb, the second only a short kerb with a yellow hump behind it and
  open asphalt up to the wall, as in the pictures of
  https://commons.wikimedia.org/wiki/Category:Piscine_(Circuit_de_Monaco), such as
  https://commons.wikimedia.org/wiki/File:Circuit_de_Monaco_-_Vibreur_du_virage_de_la_piscine_(54782875642).jpg.
  The outside wall between the two apexes is by eye. The plan's kerb is a sketch that stands up to a metre
  into the road; ours keeps to the white line.
- Beau Rivage and Massenet: no kerb on the right, the rail along the edge of the road, the inside kerb only from
  the middle of the corner on, the row of shops behind that rail with the hotel's terrace on it, and the UBS
  hoarding at the top of the hill: a set of 23 May 2022 on Wikimedia Commons, such as
  https://commons.wikimedia.org/wiki/File:Circuit_de_Monaco_-_Virage_de_Massenet_(54762429812).jpg and
  https://commons.wikimedia.org/wiki/File:Circuit_de_Monaco_-_Beau_Rivage_(54763478059).jpg. The 2013 picture,
  https://commons.wikimedia.org/wiki/File:2013_Monaco_Grand_Prix_-_Sunday.jpg, has the shops and the hoarding too.
  The pavements and the shops' line are off Esri World Imagery; the shops stand up to 3.4 m further from
  the road than they do. Their height is off the laser survey of the terrace, and where the kerb starts and
  ends is by eye.
- The swimming pool: its water is OSM way 167625723, and the tower at its end is way 952067351, a diving tower ten
  metres tall that the map calls a building. The round column, the white floors, the blue slide winding down beside
  them, the blue strip round the water and the yellow sunshades:
  https://commons.wikimedia.org/wiki/File:Pileta_en_monaco_-_panoramio.jpg. By eye: the floors at 3 and 5 m, the
  slide's turns, the terrace's height and where each sunshade is.
- Before Massenet, the terrace on the houses below lies level with the pavement: brick with a well by the road,
  a garden and a pool behind. Its outline is OSM way 160004394, the rest off Esri World Imagery; that it is level,
  and the parapets' height, are read off the same picture.
- The quay under the chicane's exit: the road's retaining wall (OSM way 1342546034), the lane and the parking along
  the water (way 446542427), its paving and jetty off Esri World Imagery. The wall stands about 3 m further from the
  road than it does, and the heights and the kiosk's are by eye.
- Out of Portier the walk along the sea wall is level with the road, by eye: the maps have the two at one level.
- Portier has no run-off: the onboard of a car in the barrier there in 2025 shows the wall right at
  the road's edge
  (https://www.formula1.com/en/video/2025-monaco-grand-prix-bortoleto-crashes-on-lap-1-in-tussle-with-antonelli.1833100940504091288).
- The tunnel starts and ends where the buildings over it do (OSM relation 2093796 and way
  176722821). Its flat roof, tiled wall, lamps and the row of columns to the sea: pictures from
  May 2022 on Wikimedia Commons, such as
  https://commons.wikimedia.org/wiki/File:Tunnel_Monaco_IMG_1019.jpg.
- The heliport: its pads are placed off Esri World Imagery (2 parked helicopters stand on it there too), and
  the shuttle to Nice is the principality's own, every 15 minutes (visitmonaco.com, "Arriving in Monaco by
  helicopter"). Its way over the sea, the liveries, the television helicopter's circle and every boat under way
  or at anchor are made up.
- What stands on the tunnel: the Fairmont round its two courts, the Monte Carlo Star round a third, and the
  Auditorium Rainier III with Vasarely's Hexa Grace on its roof. Outlines and levels (22 m the terrace, 33 m
  the roofs, 36 m the restaurant) are off IGN's LiDAR HD surface model at half a metre, colours and paving off
  Esri World Imagery. The columns in the sea, the two floors on them, the four floors of rooms and the red
  blinds: https://commons.wikimedia.org/wiki/File:MONACO_HOTEL_LE_FAIRMONT_6_-_panoramio.jpg and
  https://commons.wikimedia.org/wiki/File:Fairmont_Hotel_-_Monaco_2014.jpg. The courts:
  https://commons.wikimedia.org/wiki/File:MONACO,_LE_FAIRMONT_MONTE-CARLO,_JULY_2013._-_panoramio_(3).jpg.
  By eye: the Star's lower floors, where the blinds are down, the sunshades, the bushes, the caissons' ribs.
  The mosaic has its bands and colours, not its shading, and the hotel's lettering is left out.
- The Digue Rainier III, the counter-jetty across the harbour's mouth, the way down from Fort Antoine and the
  bathing steps under it are slabs, not the houses the map's `building` tags would raise. The digue is 352 m by
  28 m, its deck 3 m over the sea, with the harbour light, a cruise terminal and the walks on top of that
  (http://iesf-lr.org/wp4/wp-content/uploads/2024/05/Digue-Monaco.pdf). Every edge and level is off the same
  LiDAR and Esri World Imagery; what stands where and its colour are off
  https://commons.wikimedia.org/wiki/File:Jetee_Lucciana_-_panoramio.jpg and
  https://commons.wikimedia.org/wiki/File:Seabourn_Spirit_in_Monaco_harbour.JPG. By eye: the fenders, the flags,
  the lookout's masts and windows, how many shops there are, and the red light on its roof.

Still approximation: where the run-offs' walls stand (Sainte Dévote, Mirabeau, the
chicane, Louis Chiron, the swimming pool), to 2 m or so, and the tunnel's height of 4.6 m; the
rake and height of the stands, the pit building's height of 10 m and its glass, the
footbridge's height and lettering, the pines' size, 24 grid boxes, the paving's tone, and every
facade colour. The barriers are not surveyed: the lap wears the plain ones.
