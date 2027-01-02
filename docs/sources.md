# Sources

Where each rebuilt circuit's details come from. Licences are in the README's table.
Satellite pictures (Esri), race photographs and FIA drawings were looked at and measured, never
shipped.

The same for every circuit: garages, pit lane and start lines are off the FIA's event notes;
the country round it is Sentinel-2, ESA WorldCover and OpenStreetMap; the scene is as near the
race of 2025 as the pictures go.
Garages stand 4.5 m high everywhere, and words on a gantry are the event's own where no
photograph shows them.

| Circuit | Lap and heights | Ground and buildings | By eye |
|---|---|---|---|
| Austin | Aerial picture of November 2025; USGS lidar | The same picture; heights off the 2017 point cloud | Heights of halls and the hotel |
| Jeddah | Satellite pictures of 2025 and 2026; heights off the cars (OpenF1) | The same; Microsoft's footprints where the map has no houses | House heights in the town, terraces, tents; where its lamps, plot walls and roof plant stand, its traffic and boats |
| Lusail | Satellite picture of 24 September 2025; heights off the cars | The same; masts as tall as their shadows are long | Floor heights, how deep the underpasses go, the lamps' light |
| Monaco | Satellite pictures; IGN's height model | IGN surface model; fronts by the port, Larvotto and Fontvieille off photographs | Run-off walls to 2 m, stands, the other fronts, Mareterra's levels |
| Montreal | City's aerial and a satellite picture of May 2025; HRDEM lidar | HRDEM; the city's land cover | Stand heights; the river stands 3 m too high |
| Sakhir | OpenStreetMap laid between the white lines of a satellite picture; 30 m elevation data | The same picture; masts and domes by their shadows | House and hall heights, wall colours, the lamps' light |
| Silverstone | Satellite pictures of April and June 2025; heights off the cars | The same, traced by hand | Heights of stands and halls, hoardings |
| Spa | Wallonia's aerials of 2024 and 2025; its lidar | The same; race week off an aerial photograph of 2024 | The stands of 2022 and 2023, tents, four gantries |
| Spielberg | basemap.at's aerial; BEV's lidar | The same | The stands at turns 1, 3 and 9, the bull's height |
| Zandvoort | Dutch aerials of 2025 and 2026; AHN lidar, banking too | The same; race week off an aerial of August 2024 | Temporary stands and halls |

At Spa and Spielberg the lidar runs within 0.2 m of the heights the cars' own positions give, in the
middle. There a tree over 13 m is drawn as a spruce: the scans do not tell kinds apart.

## Buildings with a source of their own

- Austin: [the tower](https://www.mirorivera.com/observation-tower), 251 ft with a deck at 230.
- Jeddah: [the pit building](https://www.formula1.com/en/latest/article/revealed-new-images-of-state-of-the-art-saudi-arabian-pit-and-team-building.3XR9bIkbSNnUljmD176uzD), the [Headquarters](https://www.skyscrapercenter.com/building/rembrandt-tower/11874) and [Golden](https://www.skyscrapercenter.com/building/golden-tower/14867) towers.
- Lusail: [the pit building and main stand](https://tilke.de/portfolio/lusail-race-track-qatar/).
- Monaco: [Tour Odéon](https://www.odeon.mc/en/la-tour-odeon.html), [Mareterra](https://www.wallpaper.com/architecture/mareterra-new-neighbourhood-monaco), [the port from the Rock](https://commons.wikimedia.org/wiki/File:Port_Hercules,_Monaco.jpg), [the pit lane](https://commons.wikimedia.org/wiki/File:Circuit_de_Monaco_-_Pit_Lane_(54798540117).jpg).
- Montreal: [the paddock building](https://www.e-architect.com/montreal/canada-f1-grand-prix-montreal), [Canada's pavilion](https://imtl.org/montreal/building/Canada_Pavilion_Expo_1967.php).
- Silverstone: [the Wing](https://www.e-architect.com/england/silverstone-pit-paddock).
- Spa: [the Raidillon stand](https://speedcafe.com/spa-shows-off-eau-rouge-raidillon-upgrade-work/), [the Endurance stand](https://www.spa-francorchamps.be/en/news/325_de-endurance-tribunes-zijn-open-voor-het-publiek).
- Spielberg: [the Wing](https://voestalpine.com/group/static/sites/group/.downloads/de/presse/2014-04-10-infografik-voestalpine-wing.PDF), [the bull](https://steiermark.com/en/Murtal/Magazin/I-bin-a-Murtaler-Der-Bulle-am-Red-Bull-Ring_mad_31666803).
- Zandvoort: [the main stand](https://circuitzandvoort.nl/en/locations/main-grand-stand), [the banked corners](https://www.formula1.com/en/latest/article/first-look-images-of-zandvoorts-new-banked-corners-revealed.5BXXjRKQadkAX35ZOIWR2F.html).

Podiums (`scripts/env/podiums.ts`) are off photographs, with a standing person as the scale: good
to half a metre. Austin's shape is 2021's, Montreal's 2019's, Zandvoort's 2023's and Lusail's
2024's, because no wide picture of 2025 was found.
