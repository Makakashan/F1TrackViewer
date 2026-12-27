# Sakhir: sources checked for the bake

What the scene stands on, what was verified against reality, and what is still approximation.
Photographs and Esri's imagery were looked at and measured, never baked.

## The lap

- Centreline: OpenStreetMap's Grand Prix Circuit, laid midway between the white lines on Esri World Imagery
  (`scripts/centreline-fixes/bh-2002.json`).
- Pit lane and garages: the FIA's drawing for 2025
  (https://www.fia.com/system/files/decision-document/2025_bahrain_grand_prix_-_event_notes_-_pit_lane_drawing_v2.pdf).
- The start's gantry: https://commons.wikimedia.org/wiki/File:Bahrain_International_Circuit_before_the_F1_race_-_2024.jpg
  and https://commons.wikimedia.org/wiki/File:Sakhir_view.jpg.

## Ground

- Run-off, service ways, lawns and the inner tracks: Esri World Imagery at zoom 19, as served in December 2026. Between
  the walls the ground is sorted by colour, its edges and service ways drawn over it by hand; past them it is
  drawn by hand and off OSM's streets.
- Paint on the run-off: the mosaic, the crescents, both letterings of the name and the blue strip are traced off the same
  picture. Its colour is blurred there, so the reds and the yellow are set by hand.
- The strip of turf along the main straight is on the picture, and so is the gap in the wall by the first grandstand.
- Bays of the car parks: a row where the picture shows one.
- The country round: Sentinel-2, 2 February 2025.

## Buildings

- Outlines: OSM. Roofs have the picture's colours.
- Carports, tents, the two domes and the Al Dana Amphitheatre: place and size off the picture. Each dome is as tall
  as its shadow is long.
- The podium and the media centre: [podium-sources.md](podium-sources.md).

## Still approximation

- Daylight. The race is run at dusk under lamps; the scene has the day of winter testing, its colours by eye beside
  photographs.
- Heights of cabins, halls and carports, and the rake of the amphitheatre: by eye. OSM tags few of them.
- Colour of the walls, and where their windows are.
- The floodlight masts, which the picture shows round the lap, are not built.
