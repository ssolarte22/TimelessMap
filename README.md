# TimelessMap

**TimelessMap** is an interactive historical world map web application built with React, TypeScript, Vite, Tailwind CSS, and D3.js. It renders real historical political boundary snapshots on a rotatable orthographic globe (with a flat-map toggle) so you can explore how the world was divided in different years.

## Features

- **D3 globe / flat map**: Rotatable `geoOrthographic` globe with drag-to-rotate, scroll-to-zoom, graticule lines, and a toggle to `geoNaturalEarth1` flat projection.
- **Real historical border data**: Snapshots are downloaded from the [`aourednik/historical-basemaps`](https://github.com/aourednik/historical-basemaps) project (GeoJSON) and normalized locally.
- **Timeline controls**: Year slider, numeric year input, and landmark chips for available snapshots. Picking a year between snapshots shows the closest available snapshot with a clear status badge.
- **Territory inspection**: Click a polity to rotate/focus the map and open a details drawer (name, status, snapshot year, source metadata).
- **Search**: Filter polities in the currently loaded year and jump to a match.
- **Legend / methodology modal**: Notes on snapshot granularity, approximations, and data attribution.
- **Offline-friendly data**: After the fetch script runs, map data is served from local static files in `public/data/` (no API keys).

## Tech stack

- Vite + React + TypeScript
- Tailwind CSS (v4, via `@tailwindcss/vite`)
- D3 (`d3-geo`) for projection/rendering + Canvas for smooth interaction
- Local GeoJSON snapshots in `public/data/`

## Run locally

```bash
npm install
npm run dev
```

Then open the URL printed by Vite (usually `http://localhost:5173`).

## Build

```bash
npm run build
npm run preview   # optional: preview the production build
```

## Data: real historical basemaps

The app reads:

- `public/data/manifest.json` — list of available snapshot years/files
- `public/data/world_<year>.geojson` — normalized GeoJSON snapshots

### Populate / refresh the data

The fetch script downloads real snapshots from the `aourednik/historical-basemaps` GitHub repo and normalizes feature properties:

```bash
node scripts/fetch-basemaps.mjs
```

What it does:
- Downloads the configured snapshot years (by default: 1815, 1914, 1938, 1945, 2010) from  
  `https://raw.githubusercontent.com/aourednik/historical-basemaps/master/geojson/`
- Checks the repo's GeoJSON listing and tolerates small filename differences (e.g. falling back to a nearby available file when needed)
- Normalizes each feature to a consistent schema:
  - `id` (stable slug + year + index)
  - `name` (from `NAME`/`SUBJECTO`)
  - `start_year` / `end_year` (snapshot year)
  - `status` (`sovereign | empire | colony | vassal | disputed`, inferred conservatively)
  - `color` (deterministic hash from name)
  - `description` (when present in source)
- Writes normalized files to `public/data/` and regenerates `public/data/manifest.json`

### Add more historical years

1. Open `scripts/fetch-basemaps.mjs`.
2. Add an entry to the `SNAPSHOTS` array, for example:

   ```js
   { year: 1880, candidates: ['world_1880.geojson'] },
   { year: 1994, candidates: ['world_1994.geojson'] },
   ```

   Tip: the script prints the available `geojson/` filenames from the source repo when it runs, so you can pick valid names.

3. Run the script:

   ```bash
   node scripts/fetch-basemaps.mjs
   ```

4. Start the app (`npm run dev`). The new year will appear automatically as a landmark chip and in the slider range (based on `manifest.json`).

## Project structure

```text
public/
  data/                 # Generated GeoJSON snapshots + manifest.json
scripts/
  fetch-basemaps.mjs    # Downloads/normalizes real historical basemap data
src/
  components/
    GlobeMap.tsx        # D3 canvas globe/flat renderer (drag/zoom/focus)
    TimelineBar.tsx     # Year input, slider, landmark chips
    EntityDrawer.tsx    # Selected territory details panel
    SearchBar.tsx       # Polity search & quick jump
    LegendModal.tsx     # Methodology / attribution
  lib/
    dataLoader.ts       # Manifest/snapshot loading + caching + helpers
  types/
    map.ts              # Shared map/data types
  App.tsx               # App state & layout
```

## Notes & limitations

- Historical borders are **approximate** and simplified; many regions were contested or changed within a year.
- The app shows the **closest available snapshot** for years between downloaded basemaps (it does not interpolate borders).
- Source data attribution: [aourednik/historical-basemaps](https://github.com/aourednik/historical-basemaps) (GPL-3.0). Please retain attribution when redistributing data.

## License

This repository's application code is provided as-is for the TimelessMap project. Historical basemap data in `public/data/` is derived from `aourednik/historical-basemaps` and is subject to the upstream GPL-3.0 license/attribution requirements.
