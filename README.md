<div align="center">

<img src="./public/favicon.svg" alt="" width="64" height="64">

<h1>Boxlane</h1>

<p align="center">
  <a href="https://boxlane.pages.dev">Live demo</a>
  ·
  <a href="./docs/architecture.md">Architecture</a>
</p>

[![License](https://img.shields.io/github/license/Makakashan/F1TrackViewer?style=flat-square&label=license)](./LICENSE)
\
![Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-000000?style=for-the-badge&logo=threedotjs&logoColor=white)
![Bun](https://img.shields.io/badge/Bun-000000?style=for-the-badge&logo=bun&logoColor=white)

### Formula 1 circuits in real-time 3D

Pick a circuit on the globe and look around it on its real ground — all in the **browser**.
</div>

<div align="center">
    <table>
      <tr>
        <td colspan="2">
          <img width="1600" height="1000" alt="Monaco in colour, around Port Hercule" src="./docs/screenshots/monaco.webp" />
        </td>
      </tr>
      <tr>
        <td width="50%">
          <img width="1600" height="1000" alt="The start screen" src="./docs/screenshots/start-screen.webp" />
        </td>
        <td width="50%">
          <img width="1600" height="1000" alt="Race mode with the timing tower" src="./docs/screenshots/race.webp" />
        </td>
      </tr>
      <tr>
        <td width="50%">
          <img width="1200" height="750" alt="Jeddah by night, its town lit round the lap" src="./public/whats-new/launch-jeddah-after.webp" />
        </td>
        <td width="50%">
          <img width="1200" height="750" alt="Spa in its woods" src="./public/whats-new/launch-spa-after.webp" />
        </td>
      </tr>
      <tr>
        <td width="50%">
          <img width="1200" height="750" alt="Zandvoort in its dunes by the North Sea" src="./public/whats-new/circuits-zandvoort-after.webp" />
        </td>
        <td width="50%">
          <img width="1200" height="750" alt="Silverstone and its Wing" src="./public/whats-new/circuits-silverstone-after.webp" />
        </td>
      </tr>
      <tr>
        <td width="50%">
          <img width="1200" height="750" alt="Sakhir, its tower and its painted run-off" src="./public/whats-new/circuits-bahrain-after.webp" />
        </td>
        <td width="50%">
          <img width="1200" height="750" alt="Lusail's pits and grandstand" src="./public/whats-new/circuits-lusail-after.webp" />
        </td>
      </tr>
    </table>
</div>
<div align="center">
    <sub>
      Built from height surveys, pictures from above and the FIA's own plans. Where the details
      come from is in <a href="./docs/sources.md">docs/sources.md</a>.
    </sub>
</div>

> [!IMPORTANT]
> **Unofficial, non-commercial project.**
>
> Not affiliated with, endorsed by, or sponsored by Formula 1, Formula One Licensing B.V., the
> FIA, or any data provider. F1, FORMULA ONE and related marks are trademarks of Formula One
> Licensing B.V., used here for identification purposes only.

## Features

- **31 circuits** on a relief globe, with a searchable grid of outlines and a preview card — no runtime map APIs
- **Real elevation**, sector splits from session telemetry, and real per-point width where it is measured
- **Ten circuits rebuilt as they really are** — Monaco, Bahrain, Silverstone, Lusail, Zandvoort, Austin, Jeddah,
  Montreal, Spielberg and Spa: the road's own edges, kerbs and run-offs, barriers, buildings, and the country round them out to the horizon
- **Pit lanes** with garages and pit wall stands in team colours, a painted grid, a start gantry and a podium
- **Race mode** (beta): kerbs, painted grid, start lights and twenty cars over a full distance: 2025 pace, fuel, tyre wear, pit stops, DRS and passing, on a deterministic simulation
- **A timing tower** with the running order, gaps, laps and fastest lap; 1x to 16x, or straight to the flag
- **Everything is a URL** — the same link shows the same circuit, the same camera and the same race
- Light and dark themes, English and Russian, and a quality setting that keeps phones at frame rate

## Status

Monaco, Bahrain, Silverstone, Lusail, Zandvoort, Austin, Jeddah, Montreal, Spielberg and Spa are rebuilt in full. The other circuits have real
elevation and a simpler environment, and are being brought up to the same level one by one. Race
mode works but is still in beta.

## Quick start

Requirements: [Bun](https://bun.sh/) 1.1+ (or Node.js 20+) and a browser with WebGL.

```sh
bun install
bun run dev     # http://localhost:4000
```

Everything the app reads is committed under `public/`, so running it never touches a generator.

## Everything is a URL

```txt
/?track=es-1991&width=7&elevation=1&sectors=0&realwidth=0&environment=1&terrain=1&quality=auto
/?track=mc-1929&camera=iso
/?track=mc-1929&race=1
```

`/` with no `track` opens the globe. `camera` is `iso`, `top` or `side`; `quality` is `auto`,
`performance` or `quality`. A circuit raced at night is lit by its lamps; `light=day` shows it by day.
`/admin` is a local tool for inspecting car models and the instanced fleet.

## Scripts

| Command | Purpose |
|---|---|
| `bun run dev` | Dev server on port 4000 |
| `bun run build` | Production build |
| `bun run build:static` | Static export for Cloudflare Pages |
| `bun run typecheck` | TypeScript, no emit |
| `bun run lint` | ESLint |
| `bun run test` | Invariant tests on synthetic ground — no network, milliseconds |
| `bun run circuits:generate` | Globe marker index |
| `bun run elevations:generate` | Static elevation profiles |
| `bun run globe:generate` | Globe Earth maps from NASA sources |
| `bun run widths:generate` | TUMFTM real-width profiles |
| `bun run environment:generate` | Diorama bundles (terrain, buildings, water, roads) |
| `bun run env:bake <circuitId>` | Bake a circuit's city into `far`, `city` and `core` GLBs |
| `bun run env:bake:all` | Bake every circuit the app lists, resumable with `--only` and `--skip-baked` |
| `bun run env:audit <circuitId>` | Check a baked city against its budgets and invariants |
| `bun run cars:teams` | Team liveries from the base car model |
| `bun run cars:lods` | Reduced-triangle car models |
| `bun run cars:generate` | Car manifest |
| `bun run race:laptimes` | Compare the speed model's ideal lap against real pole laps |
| `bun run race:audit` | Full race distances without the picture: finishers, stops, tyres, passes, cars inside each other |
| `bun run race:kerbs` | Corner detection coverage across the calendar |
| `bun run race:gaps` | Timing-tower gaps against a headless race |

The generators need Python with `fastf1` and `pandas` for the telemetry-derived sector splits.

## Layout

```txt
src/
  app/                       Next.js routes: / and /admin
  components/
    globe/                   start screen, Earth, markers, the capsule with every circuit, what's new
    track/                   viewer UI — the circuit's capsule of controls, its numbers and settings
    race/                    race HUD — timing tower, capsule and its menu, results, start lights
    three/                   every R3F component: track mesh, cars, camera rig,
                             baked city, environment layer, studio stage
    admin/                   model and fleet inspection tools
    ui/                      shadcn/ui primitives
  hooks/                     circuit index, track data, race simulation, lights
  lib/
    track/                   centerline geometry, curvature, corners, kerbs,
                             apron, width, markers, start/finish, elevation
    race/                    simulation, speed profile, grid, drivers, teams
    cars/                    car dimensions, mesh building, model stats
    env/                     diorama bundles, terrain sampling, palette
    (root)                   geo-utils, url-state, i18n, scene-config, prefs
scripts/
  env/                       the city bake: raster, terrain, coast, buildings, props
public/
  circuits-index.json        globe marker index
  elevations/                static elevation profiles
  environments/              per-circuit diorama bundles and baked cities
  track-markers/             sector splits, start/finish, lap length
  track-widths/              width profiles, TUMFTM's or measured with the centreline
  cars/                      car models per team, with LODs
  textures/earth/            Earth textures
  whats-new/                 screenshots for the what's-new panel
docs/
  architecture.md            how the app runs
  sources.md                 where each circuit's details come from
```

## AI policy

AI tools were used heavily while building Boxlane, and we have nothing against them. They are not
an excuse for code nobody understands, though: every change is read, tested and checked against
the audits before it lands. Issues and pull requests should be written by a person.

## Data sources

| Source | Used for | License |
|---|---|---|
| [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits) | Track geometry and metadata | MIT |
| [OpenF1](https://openf1.org/) | Heights along the lap where only a 30 m elevation raster exists, off the cars' positions | [CC BY-NC-SA 4.0](https://openf1.org/) |
| [FastF1](https://github.com/theOehrly/Fast-F1) | Sector splits from session telemetry | MIT |
| [IGN Géoplateforme](https://geoservices.ign.fr/) | Terrain and building heights for the baked cities | Licence Ouverte 2.0 |
| [AHN](https://www.ahn.nl/) | Ground, banking and building heights in the Netherlands | CC0 |
| [USGS 3D Elevation Program](https://www.usgs.gov/3d-elevation-program) | Ground and lap heights in the United States | Public domain |
| [HRDEM](https://open.canada.ca/data/en/dataset/0fe65119-e96e-4a57-8bfe-9d9245fba06b), Natural Resources Canada | Ground, lap and building heights in Montreal | [OGL Canada 2.0](https://open.canada.ca/en/open-government-licence-canada) |
| [Surfaces minérales et végétales](https://donnees.montreal.ca/dataset/surfaces-minerales-vegetales), Ville de Montréal | Montreal's lawns, paving and water | CC BY 4.0 |
| [ALS](https://data.bev.gv.at/), © BEV | Ground, lap, building and tree heights in Spielberg | CC BY 4.0 |
| [basemap.at](https://basemap.at/) | Spielberg's lap, ground and roof colours, traced off its orthophoto | CC BY 4.0 |
| [Relief de la Wallonie](https://geoportail.wallonie.be/), © Service public de Wallonie | Ground, lap, building and tree heights in Spa | CC BY 4.0 |
| [Orthophotos 2024 and 2025](https://geoportail.wallonie.be/), © Service public de Wallonie | Spa's lap, ground, paint and roof colours, traced off them | CC BY 4.0 |
| [Luchtfoto, Beeldmateriaal Nederland](https://www.pdok.nl/introductie/-/article/pdok-luchtfoto-rgb-open-) | Zandvoort's lap, ground and roof colours, traced off it | CC-BY 4.0 |
| [BGT](https://www.pdok.nl/introductie/-/article/basisregistratie-grootschalige-topografie-bgt-) | Zandvoort's roads and paths | CC0 |
| [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), Mapzen. Global SRTM and GMTED2010 and United States 3DEP terrain data courtesy of the U.S. Geological Survey; Europe terrain data produced using Copernicus data and information funded by the European Union - EU-DEM layers; Australia terrain data © Commonwealth of Australia (Geoscience Australia) 2017; Mexico terrain data source: INEGI, Continental relief, 2016 | The ground of the towns with no survey of their own, on a 30 m grid | [By source](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) |
| [Open-Meteo](https://open-meteo.com/en/docs#elevation-api) | Elevation data | CC-BY 4.0 |
| [OpenTopoData](https://opentopodata.org/) | Elevation fallback | CC-BY 4.0 |
| [TUMFTM/racetrack-database](https://github.com/TUMFTM/racetrack-database) | Real per-point track width | LGPL-3.0 |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Buildings, coast, roads and landuse | ODbL |
| [Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints) | Houses round Jeddah, where the map has few. © Microsoft | ODbL |
| [ESA WorldCover 2021](https://esa-worldcover.org/) | Woods, towns and coast round a painted circuit. © ESA WorldCover project / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium | CC-BY 4.0 |
| [Copernicus Sentinel-2](https://registry.opendata.aws/sentinel-2-l2a-cogs/) | Fields, roofs and bare ground round a painted circuit. Contains modified Copernicus Sentinel data (2023, 2025, 2026) | [Free, full and open](https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice) |
| [NASA Visible Earth](https://visibleearth.nasa.gov/collection/1484/blue) | Globe colour (Blue Marble), elevation, sea depth and land mask (GEBCO) | Public domain |
| [NASA Earth Observatory, Black Marble 2016](https://commons.wikimedia.org/wiki/File:BlackMarble20161km.jpg) | The lights of towns on the globe (Joshua Stevens, Suomi NPP VIIRS data from Miguel Román) | Public domain |
| [Jolpica](https://github.com/jolpica/jolpica-f1) | Driver and team data | AGPL-3.0 |

## License

MIT. See [LICENSE](./LICENSE).
