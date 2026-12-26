# Silverstone: sources checked for the bake

What the scene stands on, what was verified against reality, and what is still approximation.
Photographs and Esri's imagery were looked at and measured, never baked.

## The lap

- Centreline and width: midway between the white lines on Esri World Imagery, two pictures fitted to
  each other — 18 June 2025, partly under cloud, and a cloudless one of April 2025 (Wayback release
  27982). `scripts/centreline-fixes/gb-1948.json` starts at the start line.
- Length 5.891 km by the FIA; ours is 5.882 km down the middle of the road.
- Start line, finish line, pit entry and exit, garages: the FIA's circuit map for 2025
  (https://www.fia.com/system/files/decision-document/2025_british_grand_prix_-_event_notes_-_circuit_map_pit_lane_emergency_exits_quarantine_zone_and_red_zones_.pdf)
  and the race director's notes
  (https://www.fia.com/system/files/decision-document/2025_british_grand_prix_-_race_directors_event_notes_v2.pdf).
  The finish line is 131.5 m before the start line. Pole's box is 2.7 m behind the start line on the June picture.
- Kerbs: 38 of them, read off the same pictures metre by metre; blocks of 2.44 m, white and near black,
  as on https://commons.wikimedia.org/wiki/File:2024_British_Grand_Prix,_noria.jpg.

## Ground

- Heights: SRTM, 30 m, is metres off along the road. The lap's own come from the cars' positions in
  qualifying on 5 July 2025 (https://openf1.org, session 9943, median of 18 laps; CC BY-NC-SA 4.0). The
  Environment Agency's 1 m lidar would be better and refuses scripts.
- Past the barriers: OSM's lawns, car parks and roads, read December 2026, and the April picture between them. Bays
  lie either side of OSM's aisles, and by eye where a car park has none. Roofs are that picture's colours; the
  walls are a guess.
- Grass, gravel and tarmac inside the barriers: the April picture sorted by colour; round
  the lap the edges are drawn by hand, after June where that is clear of cloud and tarmac had gone
  back to gravel. Fields past it: Sentinel-2, 19 June 2025. Woods: ESA WorldCover 2021 and OSM.
  Trees have no survey, so their heights are guesses.
- Both ends of the pit lane: concrete, tarmac, red paint, white lines and the rail and tyre wall beside the way in
  are traced by hand off the April picture.
- Barriers: OSM's lines. Which stretches are red, which white and which are tyres is off the April
  picture: red wider than 1.75 m is a belted tyre wall, narrower a painted rail. The rail's shape:
  https://commons.wikimedia.org/wiki/File:BTCC_Cars_on_Wellington_Straight_at_Silverstone_(43104568610).jpg.
  The colours stand on OSM's lines, one offset to a run, not where each was read.

## Buildings

- The Wing: 390 m, 41 garages
  (https://specificationonline.co.uk/articles/2016-03-22/new-pit-paddock-building-named-silverstone-wing).
  The folds of its roof are off the architects' exploded drawing
  (https://www.e-architect.com/england/silverstone-pit-paddock,
  https://populous.com/project/silverstone-circuit), its raised end off
  https://commons.wikimedia.org/wiki/File:Silverstone_Wing_-_geograph.org.uk_-_4590068_-_Ian_S.jpg and
  The podium at its foot: [podium-sources.md](podium-sources.md).
  https://commons.wikimedia.org/wiki/File:McLaren_MP4-16A_2015_McLaren_MP4-16A_shakedown_(21219267118).jpg.
- Hilton Garden Inn: four floors and a roof bar
  (https://stories.hilton.com/releases/hilton-garden-inn-silverstone-debuts-on-the-famous-racetrack); its 80 m
  bridge to the Wing
  (https://silverstone.co.uk/news/silverstone-bridges-gap-connect-trackside-hotel-international-conference-and-exhibition-centre).
- BRDC clubhouse:
  https://commons.wikimedia.org/wiki/File:BRDC_Clubhouse_Silverstone_Circuit_2026.jpg.
- Stands: OSM's outlines and the June 2025 picture for those built that year; their saw-toothed roofs off
  https://commons.wikimedia.org/wiki/File:Silverstone,_England,_on_Grand_Prix_day_(38713135300).jpg and the 2024 picture above.
- Road bridges over the Wellington and Hangar straights: place and width off the imagery, girders, columns
  and banks off https://commons.wikimedia.org/wiki/File:Wellington_Straight,_Silverstone_-_geograph.org.uk_-_4595947.jpg
  and the touring car picture above.
- Escapade's lodges: OSM's outlines, shape off a drawing on the e-architect page.

## Still approximation

- Heights of the stands, sheds and lodges. OSM tags none; sheds are one floor by their size.
- What the hoardings said in 2025. The Wellington bridge was green in 2016 and has no words here; the green
  arms by the pit entry are on both pictures and wear ROLEX by their colour; the words on the bridge by
  the old pits are ours.
- The gantry over the grid is dark in the race pictures; its words are the event's name.
