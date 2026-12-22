# Studio-owned interactive tools

These are source snapshots and runnable exports for Studio 2026.
They are maintained and deployed with the Urban
Evidence Hub, without fetching code from a student's repository at build time.
Preserve the author credit and third-party licence notices when updating them.

## Source versions and adaptations

| Folder | Original repository | Imported commit |
| --- | --- | --- |
| `who-analysis/` | https://github.com/Raneemalrifaai/WHO-Kanalensiland-medterm | `08e16d517a456c0b97ea72db282b6a26daca15ff` |
| `pathfinder/` | https://github.com/Raneemalrifaai/kanaleneiland-pathfinder | `228c3eddc0d884a5237b891c37350a8314223b34` |

Imported on 2 December 2026. These copies do not automatically sync upstream.
These two tools were contributed by Raneem Alrifaai.

WHO Analysis retains its eight HTML pages. Its location simulator loads a
locally packaged copy of Leaflet instead of the author's external script CDN.
`embed.css` stacks the simulator columns in narrow workspaces.

Pathfinder retains the original route interface, map, controls, styling and
route datasets. Its single TanStack route already had `ssr: false` and does
not use server functions. `src/Pathfinder.tsx` is that interface with its route
registration removed. `src/main.tsx` mounts it directly with React. Unused
Lovable server scaffolding and unused UI components/dependencies were omitted.
Leaflet has an isolated stacking context, and the destination dialog uses a
shared layer token, so map controls stay beneath dialogs and the mobile panel.
The Vite configuration uses relative asset URLs to support both `/tools/` and
`/draft/tools/`. Neither imported tool requires a private database or API key.

### Health Islands exports

Imported on 22 December 2026 from the author's running deployments:

| Folder | Original deployment |
| --- | --- |
| `health-island-planner/` | https://health-island-planner.pages.dev/ |
| `daily-routine-simulator/` | https://daily-routine-routes.pages.dev/ |
| `intervention-prioritizer/` | https://intervention-prioritizer-map.pages.dev/ |

Each `index.html` is a complete exported application, including its original
spatial datasets and scoring logic. They are editable HTML/JavaScript, not the
Python generators. The original generators are in the author's OneDrive
`Phase 3/Codex dashboard` folder, whose online-only files were unavailable at
import time. Import those generators separately once they are available.
No build retrieves the old deployments; the checked-in exports can run these
versions if those deployments disappear.

The exports now use shared local Leaflet 1.9.4 (from Pathfinder's lockfile),
Bootstrap 5.2.2 styles and html2canvas 1.4.1 for the prioritizer's image export.
`shared/` retains the latter libraries and their MIT licences. Unused default
Folium imports (jQuery, Bootstrap JavaScript, icon fonts and AwesomeMarkers)
were removed. Application logic and embedded spatial data were preserved.
The prioritizer's startup waits for a real Leaflet map before adding its scale
and export handler; a DOM element sharing the map's name is not a ready map.
Its dense indicator layers use Leaflet's canvas renderer to avoid creating
thousands of SVG elements when multiple layers are enabled.
Layer ordering is batched once per animation frame instead of once for every
added feature. Hidden indicators are also excluded from canvas hit testing.
When re-exporting, retain the relative `../shared/` library paths.

WellWay is still at https://wellway.v-wijgman.workers.dev/. Its source lives in
the author's OneDrive `MSc2 - Future Healthy Cities/App` folder and has not yet
been copied into this repository. Do not treat its minified bundle as editable
source. See [the WellWay migration notes](WELLWAY-MIGRATION.md).

## Build and update

Requires Node.js 20.19+ or 22.12+ (Vite requirement). From the repository root:

```sh
npm ci --prefix student-tools/pathfinder
npm run check --prefix student-tools/pathfinder
npm test
npm run build:cloudflare
```

The first command is needed on a new checkout or after dependency changes.
The root build automatically builds Pathfinder and copies the runtime files
for all five repository-owned tools into the deployment. Build sources, this README and node_modules
are excluded from the deployment. Leaflet's distributed JavaScript, CSS, image
assets and licence notice are included with WHO Analysis.

Edit `js/content.js` → `projectTools` for the Responsive Neighbourhood tools,
and `js/tools.js` → `contributed` for the Health Islands tools and WellWay's
phone viewport. Runtime overrides keep the original evidence IDs and file URLs
intact. Edit `app.js` → `renderTools` and the labelled tool styles in
`styles.css` for the surrounding website workspace.

For upstream updates, compare the pinned commit with the new source, apply the
relevant changes to this copy and record the new commit here. Keep the static
entry adaptation; do not overwrite it with Lovable's server scaffold. Commit
`pathfinder/package-lock.json` whenever dependencies intentionally change.

Before publishing, test launch, replacement, close, opening separately, WHO page
navigation and sliders, Pathfinder route/destination controls, and a narrow
mobile viewport. Check both tools under `/draft/`, including their map tiles and
browser policies. The browser flow in `tests/browser/project-tools-flow.js`
exercises these behaviours against a built preview.

## External services and existing prototype behaviour

| Tool | Service | Purpose |
| --- | --- | --- |
| WHO Analysis | `*.basemaps.cartocdn.com` | CARTO basemap tiles with OpenStreetMap data |
| Pathfinder | `tile.openstreetmap.org` | OpenStreetMap basemap tiles |
| Pathfinder | `router.project-osrm.org` | Public OSRM demo routing endpoint |
| Pathfinder | `fonts.googleapis.com`, `fonts.gstatic.com` | Original DM Sans and Lora fonts; system fonts are fallbacks |
| Health Islands maps | `tile.openstreetmap.org` | Street basemap tiles |
| Planner and Prioritizer | `*.basemaps.cartocdn.com`, `service.pdok.nl` | Alternative street basemap and aerial imagery |
| Planner | `images.mapillary.com` | Existing place photographs in map popups |
| Daily Routine Simulator | `server.arcgisonline.com` | Alternative aerial basemap |

These services are independent of the student, but maps/routing still require
internet access and remain subject to the providers' availability and usage
limits. The tools are not fully offline. Leaflet and the application code ship
with the website; only the listed external resources are fetched at runtime.

Pathfinder preserves the original routing prototype: if its routing request
fails, it joins waypoints directly. Its use of the public demo endpoint is not
a guarantee of walking/cycling-specific directions. Sensor and wearable inputs
are simulated controls, not connected live devices. WHO intervention scores
and source claims are the student's original model; this integration does not
independently validate them.

The location button uses browser geolocation after explicit visitor action.
It needs a secure connection and permission. The website and tool policies
allow geolocation only for the same site, and disable camera/microphone access.

## Handover

Tutors should administer the studio's GitHub and hosting accounts and grant
successive students access. The source and dependency lockfile are sufficient
to rebuild these copies if the original repositories or Lovable projects are
removed. Document any future paid services, databases or credentials separately
in the studio's account-management records.
