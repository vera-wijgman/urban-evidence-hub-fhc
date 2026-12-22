# Integrated studio evidence graph

Hub → Graph now uses the completed compact prototype, the consolidated 660-entry
framework and the website's shared header, filters, theme and detail drawer.
The snapshot has 300 catalogue records, 660 exact file IDs, 123 decision groups,
4,222 file relationships and 137 aggregated decision arrows across the three projects.
The knowledge layer adds six main domains and 29 subdomains around 434 smaller
item nodes (87 combined collections and 347 standalone files).

## Runtime code map

| File | Responsibility |
| --- | --- |
| `js/graph.js` | Scoped mounted SVG, graph interactions, visibility/tag controls and lifecycle cleanup |
| `js/graph-model.js` | Compact rings, neighbour-aware placement, safe contraction, project-scoped bubbles, direct connections and optional tag positions |
| `js/graph-data.js` | Individual file identities/attachment references and nonempty typed relationship sections |
| `js/graph-layout.js` | Compact visible project clouds, using invisible bounds to fit the shared canvas |
| `js/studios.js` | Studio/year labels and legacy author/project aliases |
| `js/graph-layers.js` | Optional small-item rings, shared knowledge-domain nodes and layer-specific focus |
| `js/graph-layer-layout.js` | Layer-aware compact layouts and nearby domain/subdomain hubs |
| `app.js` | Hub shell/filter URLs, graph mounting and one shared drawer renderer for Graph, Grid and Projects |
| `assets/graph.css` | Graph-scoped visuals and controls; no duplicate header or drawer styling |
| `assets/theme.css`, `js/content.js` | Shared palette/fade tokens, tag categories and relationship labels/line types |
| `data/evidence.json` | Published catalogue/file snapshot, attachment URLs and directed edges |
| `scripts/import-framework.py` | Header-based workbook import, separate item/node groups and optional standalone file registry from the review table |

## Data and selection contract

The importer reads `Decision chain group` as the process group, `Item group name`
as the small topic and `Knowledge subdomain` as its knowledge assignment. The
**Knowledge domains** worksheet defines the parent domains in row 5 (from column
B) and their subdomains below, starting at row 6. Every import derives the parent
from this worksheet and validates assignments. The JSON carries the complete
`knowledgeDomains` overview plus per-file `knowledgeDomain`/`knowledgeSubdomain`.
Names are never maintained separately in website code. Older snapshots without
these fields retain their legacy behavior. Both layer buttons default to on.

The authoritative workbook is configured in `scripts/framework-source.json`, now
`outputs/website-update-2026-12-22/Framework table.xlsx`.
Its column D holds subdomains; the process grouping is preserved in BL after
removing the obsolete urban-category columns.
Studio 2026 contains all fixed IDs and outgoing Informs/Supports/Evaluates targets;
Studio 2027 retains the same two header rows. Do not rerun historical reset/merge
scripts or replace it with the older Health Islands-only workbooks.

The 300 existing catalogue records retain their IDs and published file URLs.
Each attachment has `framework` metadata: its fixed ID, original title, group,
`studioYear` and `studioSheet` read from its worksheet name,
buckets, own tags/authors/projects, description/source and optional lightweight
preview excerpt. Its current `row` controls display order only, never identity.
`frameworkEvidenceIds` maps catalogue records to these file identities.
`fileLinks` preserves all 4,222 exact file edges, including links inside the same
catalogue card. `links` is the separate 1,236-edge catalogue aggregation.

`frameworkEntries` derives graph nodes without maintaining a second metadata
snapshot. `mountGraph(container, { evidence, links, filters, controls, drawer,
onSelect, onClear, onCount })` receives the full file collection. Shared filters
apply to individual file metadata. The controller exposes `select(id, focus)`,
`clear(notify)`, `fit()`, `exitFullscreen()`, `fullscreen`, `update(filters)` and `destroy()`. The selection callback carries
the bubble, optional exact file and group arrows to the shared drawer.

The graph owns scoped canvas events, one abortable document listener and one
resize observer. Route teardown destroys them. Filters, layers and viewport changes
repack the visible evidence and fit it to the canvas. The Unconnected control has
been removed. Connected evidence is shown by default; both layers off reveals
all small items. Opening or closing the drawer preserves zoom, and a second
Escape fits the graph. Visible projects are laid out independently using the
existing bubble and arrow clearances, then packed to suit the canvas rectangle.
The Direct links / Entire decision chain switch defaults to Direct links and sits
beside the layer pills above the graph, with the search and fullscreen control.
Full chains follow both directed traversals separately and stop at visited groups.
The mode is saved with `chain=all` in the URL.

The homepage uses `mountGraphPreview` with the same dataset and SVG geometry.
It renders only connected bubbles, their member dots and real typed arrows. The
entire read-only preview links to Hub → Knowledge Graph and needs no observers
or event listeners. The Hub has Knowledge Graph and Grid views; saved List URLs
redirect to Grid. File tags link to a fresh Grid filter, and both the shared
drawer and project toolbar support viewing-order Back/Forward history. Project
sidebars omit the duplicate file preview shown on the main stage.

## Refresh workflow

1. Publish/register new attachments before importing. Keep fixed IDs when sorting.
2. Run `python scripts/import-framework.py "path/to/consolidated.xlsx" --output tmp/evidence-review.json`.
3. Review the snapshot and adjacent import report. Missing exact-file matches or
   invalid IDs fail before writing. Run the same command without `--output` only
   after review, then rebuild the local preview.
4. Existing excerpt previews survive imports. The optional `--previews` argument
   can read the local prototype's exported data.js when refreshing those excerpts.
   It is not a second maintained taxonomy or runtime dependency.

All runtime modules in `js/` and styles in `assets/` are already included by
the build allowlist. The active workbook alone is copied to `data/framework.xlsx`.
Historical workbooks, prototype pages, private originals and test tools
stay outside the public build. The original `prototypes/health-islands-graph/`
and standalone HTML in `outputs/` remain local historical references.

## Final visual and interaction behavior

- Round, compact group bubbles use the majority bucket color with translucent
  fill and no outline at rest. Evidence dots have no outline. Displayed titles
  omit file suffixes, while original filenames remain in the data.
- All relationship arrows use `#909090`, with solid Informs, dashed Supports and
  dotted Evaluates lines. Arrowheads are 18 × 18 graph units. `refX=10` matches the
  triangle tip at `x=10`, keeping that tip on the target circle boundary.
- By default, hover highlights the focused bubble and its direct incoming and outgoing
  arrows. Clicking a bubble pins its highlight while the rest fades. Click
  blank canvas, close the drawer, or press Escape to clear it.
  The scope switch optionally expands that highlight to the entire decision chain.
  Pan and zoom remain usable. Avoid traversing backwards and then forwards into
  unrelated sibling branches.
- Bubble drawers show the bubble title, its member files and its nonempty
  relationship categories. No tags, preview or file metadata appear for a bubble.
- Individual file drawers show the title, preview, buckets, description when
  provided, and the file's own tags and relationships. The project sidebar
  shares these details while its preview appears on the main stage.
- Member lists and linked-item lists display names in natural numeric order. Do not add ID numbers,
  bucket badges, secondary metadata or navigation icons to each list entry.
- Use Informs, Supports, Evaluates, Informed by, Supported by and Evaluated by.
  Omit empty relationship sections entirely, including their headings and any
  “No links recorded yet” placeholder. File links refer to the exact linked file;
  bubble links refer to the connected bubble.
- Keep the relationship legend visible at the lower right and Fit/zoom at the
  lower left. Use collapsible sections for evidence buckets and tag filters,
  using the same Include/Exclude controls as every other filter. Buckets start collapsed.
- Keep related bubbles close, place disconnected evidence separately, and verify
  initial straight arrows do not pass through unrelated bubbles. Preserve circle-boundary endpoints
  when dragging; the layout does not run a continuous animation.
- Preserve the final neighbour-aware placement logic: count distinct neighbours,
  give single-neighbour bubbles stronger attraction, penalize long gaps more than
  short ones, and search nearby clear slots around the neighbour. Contract only
  as permitted by circle and arrow clearances, retaining at least 60 graph units
  between connected bubbles and 24 from unrelated arrows. Do not replace this
  with a generic force layout that strands single-connection bubbles far away.

## Verification

`node --test tests/evidence.test.mjs tests/graph.test.mjs` checks fixed-ID coverage,
exact attachment mapping, per-file filter/link behavior, compact placement,
circle/arrow clearance, majority colors, typed aggregation and direct connections.
`python -m unittest discover -s tests -p test_framework_import.py` checks stable
IDs, legacy references, invalid targets and exact-file metadata after reordering.

With the local preview running, use Playwright CLI's `run-code` with
`--filename=tests/browser/graph-flow.js`. The mounted website flow checks hover,
pin/clear, exact member/linked-file selection, simplified panels, collapsible buckets,
filters, pan/zoom, mobile modal behavior and Graph/Grid/Projects. The current
`tests/browser/website-expansion-flow.js` additionally covers fullscreen, Escape,
fixed-size captions, tool/event pages, project filters and the revised navigation.
It also counts abortable listeners through repeated route teardown/remount.
Additional local verification checked dragging, circle-boundary arrow endpoints,
pinned-over-hover behavior, faded/outside clicks and empty searches.

See README for the holding-page and `/draft/` deployment workflow.
