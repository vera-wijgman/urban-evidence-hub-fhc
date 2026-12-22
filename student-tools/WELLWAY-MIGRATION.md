# WellWay source migration

## Current diagnosis

The website's short iframe clipped the prototype's fixed-size phone. The
website now reserves its full 457 × 916 canvas (393 × 852 phone plus stage
padding) and scales that complete canvas down on narrow screens. This change
does not alter the app's routing or scoring model.

The deployed app initializes Mapbox GL with `carto-fallback` as its access
token. That is a placeholder, not a valid token. Even though the map style uses
public CARTO tiles, the Mapbox SDK still requests Mapbox services; those
requests fail. Correct this in the original app source.

## Import the original app

Make `MSc2 - Future Healthy Cities/App` available offline in OneDrive first.
Copy `src/`, `public/`, `index.html`, `package.json`, `package-lock.json` and
the author's README into `student-tools/wellway/`. Exclude `.git`, `cache`,
`node_modules`, `dist`, prototype backups, submission ZIPs and credentials.

The original `src/components/HealthRouteMap.jsx` owns map rendering;
`src/services/` owns network routes and health scoring. Preserve these source
responsibilities and the local GeoJSON datasets when adapting the build.

## Fix the map without embedding a secret

The current raster style does not need Mapbox-hosted data. Prefer replacing
the renderer with MapLibre GL, checking its map, bounds, marker, layer and
event APIs against the original component. Keep CARTO/OpenStreetMap attribution
and avoid requests to Mapbox once it is removed.

If the author deliberately keeps Mapbox, use an authorized, URL-restricted
public browser token. A `VITE_` variable is bundled into public JavaScript;
it must never contain a secret token. Do not bypass SDK token checks.

## Integrate and verify

- Use a relative Vite base and base-aware data URLs. The current `/data/...`
  requests would point to the wrong folder under `/draft/tools/wellway/`.
- Build WellWay from its lockfile in `scripts/build.mjs`, copying only `dist`.
  Add its dependency installation to the GitHub workflow.
- Change only its runtime override in `js/tools.js` to
  `tools/wellway/index.html`; retain its evidence ID and original source link.
- Add a narrow tool policy in `_headers` for the actual tile, search and image
  providers. Same-site GeoJSON should not require external hosting.
- Test Walk/Bike, origin/destination map clicks, destination search, time and
  mood controls, calculated routes, scoring, all tabs, desktop and phone input.
  Confirm there are no failed local-data or Mapbox requests.
- Publish a review preview first. Retire the separate Worker only after the
  migrated source version has been verified and accepted.

The separate Worker remains in use until this source migration is complete.
