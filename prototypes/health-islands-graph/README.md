# Health Islands evidence graph

This local prototype now reads the consolidated framework: 660 evidence entries in 296 compact, circular bubbles across the studio projects. Each named group has a wrapped central title and a ring of colored evidence dots. Project-scoped group keys prevent identically named groups from merging across projects. Ungrouped evidence retains its own bubble. Bubble fills use the majority primary bucket color at 16% opacity. The hovered or selected bubble has a gray outline; other bubbles in its chain do not.

The authoritative workbook is `outputs/health-islands-edge-test/Framework table - Studio 2026 and 2027.xlsx`. It extends the previous 239-row test with 421 missing rows, keeping the latest full table's group names and author flags. IDs for added entries come from their original source-row identity, not their new location. The earlier Health Islands test workbook and full source copy are retained as historical baselines. The graph's open HTML filename is unchanged so an existing tab can simply reload.

Bubble titles and member hover labels omit file extensions. Actual filenames remain intact in the workbook and evidence details. RIVM indicators affected is ungrouped (UEH-0556); its former single-entry R_RD_G3 group was removed. Evidence dots have no outline, including on hover or keyboard focus; all bucket tags remain available in the details.

## Current relationships

The current batch contains 48 bubble-level arrows backed by 1,874 individual source-to-target relationships in Excel (1,448 Informs, 298 Supports, 128 Evaluates). **Informs**, **Supports** and **Evaluates** remain the workbook's outgoing target-ID columns. All 660 IDs are fixed text values. Studio 2026 contains the evidence; Studio 2027 has the matching two header rows only. The 421 added entries begin with empty relationship columns.

The MCA public-space item informs the indicators wheel. All three individual design groups now inform **Integration.xlsx**, whose bubble title is Integration; Integration informs Design vision map. Their former direct arrows to Design vision map are removed. Master plan includes its three Street sections. WellWay Health Interface contains the interface and its four tabs. Atmospheres health island and Health island Pearsonhof plan mirror every incoming and outgoing master-plan relationship, including evaluations.

Timeline supports Wijkgedachte. Wijkgedachte informs the combined conclusions and opportunities bubbles, and opportunities inform Conclusion maps. Conclusion diagrams support Conclusion maps, replacing the former reverse Informs relation. Impact-effort matrices inform Prioritized intervention locations, which inform the three individual designs and Waterfront scenarios. Design vision map and WellWay Health Interface both inform Resident scenarios.

City, district and neighbourhood opportunities now share a group. Their three conclusion maps share another group. Simulation tool data flow belongs to Health simulation tool.

Bucket columns and their headings have been removed from the graph. Relationship-based springs and a position search shorten links while strongly penalizing bubble/path overlaps. Bubbles with one distinct neighbour have stronger attraction and a higher penalty for long arrows. A final pass relocates them to the nearest clear ring around their neighbour, checking slots around the whole circle so a bubble can escape a poor starting position. Where slots are equally close, it prefers the smaller connected footprint. Uniform contraction removes remaining spare space while keeping bubble sizes unchanged, with at least 60 units between connected bubble boundaries and 24 units from unrelated arrows. Only connected groups participate in this solve; unconnected groups are packed separately below it. All 48 initial arrows are checked against all 296 bubbles with at least 20 graph units of clearance. The shared wrapping calculation sizes evidence rings so dots clear the title and count.

On the current dataset, single-neighbour arrow length fell from 3,968 to 1,051 graph units in total (74% shorter on average); all arrow length fell by 37%, and the connected bounding-box area fell by 18%. These are comparisons with the previous layout, not a claim of a global mathematical optimum. Several relationship types or directions to the same bubble still count as one distinct neighbour.

## Explore and add connections

Open the standalone HTML in outputs, or serve the repository and visit `/prototypes/health-islands-graph/index.html`. The shell now reuses the main site's `assets/theme.css` and `styles.css`: the centered header, full-width Hub bar, white Graph Hub layout, filter styles and drawer are shared. Packaging inlines those exact styles into the local HTML. The main website and its `js/graph.js` integration point have not been replaced.

Drag the background to pan, scroll to zoom, or drag a bubble to move its entire group. Select a bubble for its member list. Hover or keyboard-focus a dot to read its title; select it for its preview, tags and metadata. IDs stay internal to the data and workbook rather than appearing in labels, tooltips or details. Search (including tags) and bucket filters dim unmatched entries.

The old item-group list is replaced by **Show tags in graph**, using the website's tag categories plus bucket tags. Each tag has a checkbox, unchecked by default; categories with no matching evidence remain visible with disabled checkboxes. Checking adds one neutral tag node and dotted membership lines to bubbles containing matching visible evidence. Multiple files with the same tag in one bubble produce one line. These lines are a visual metadata overlay, not Informs/Supports/Evaluates relationships, and do not change Excel. Tag nodes are placed clear of evidence bubbles and relationship arrows without moving the evidence layout. Unchecking removes them; Reset clears all tag displays and restores evidence filters.

Hovering a bubble or evidence dot previews its complete predecessor/successor decision chain without opening the drawer. Clicking pins that chain and opens details; pinned selection takes precedence over hover. Predecessors and successors are traversed separately, avoiding sibling branches reached by going backwards and then forwards. The hovered bubble gets the same gray outline as the clicked bubble. Clicking blank canvas or a faded bubble, clicking outside graph/details controls, closing the drawer, or pressing Escape restores the full graph. Panning and zooming do not dismiss selection.

The relationship legend is a lower-left popover beside the zoom buttons, including a separate key for tag membership. The former Show all group arrows control is removed. Background links use 16% opacity instead of 6%, and background bubbles use 18% instead of 8%. A switch in the filter header controls **Unconnected** evidence. Turning it off fully hides bubbles whose members have no recorded relationships, plus their member dots. It keeps all evidence inside a connected bubble together, including members without individual links. The switch defaults on and changes only the view; it never removes evidence or relationships from Excel.

Selecting an evidence dot opens that entry's own tags and preview. Images, PDFs/web documents and videos use matching local/published attachments. Excel files show an initial cell sample; Word, PowerPoint and notebook files show labelled text excerpts. Preview URLs are resolved from the site's published attachment metadata. Local evidence files are used when present; the standalone HTML's interface is bundled, but file previews still require the corresponding attachment. Media are unloaded when the drawer closes. No preview is fetched until an item is selected.

Evidence details reuse the website's Description, Metadata, Tags and linked-item styles. File metadata includes Bucket, Project, Evidence group, Content type and Source. Evidence ID, Framework row and the duplicate File field are omitted. Six possible relationship sections are named **Informs**, **Supports**, **Evaluates**, **Informed by**, **Supported by** and **Evaluated by**; only nonempty sections are rendered. File details resolve only that entry's actual links and open the specific linked file. Bubble details show their member files first, then aggregate relationships to other bubbles, with no tags, preview or file metadata. Member and relationship lists display names only, without IDs or secondary badges.

Record target IDs on the source row, separated by semicolons:

- **Informs** is direct input and the default type.
- **Supports** is indirect support.
- **Evaluates** points from an assessment to the assessed evidence.

The graph draws one arrow per directed group pair and relationship type, retaining all file relationships in Excel. All arrows use the lighter gray `#909090`; solid, dashed and dotted lines retain the type distinction. Arrowheads are 18 × 18 graph units and use `refX=10` matching the tip at `x=10`, so lines and tips touch the circle boundaries. Manually moving bubbles may introduce crossings. No continuous animation runs.

## Code map and refresh

| File | Responsibility |
| --- | --- |
| `index.html` | Main-site header/Hub shell, filter-header switch, tag categories, graph/metadata layers, lower-left legend and selected-file drawer |
| `../../assets/theme.css`, `../../styles.css` | Shared site tokens, header, Hub layout, filters and detail-drawer conventions |
| `styles.css` | Scoped graph-specific controls, compact bubbles, chain opacity settings, hover labels and preview layout |
| `graph-model.js` | Project-scoped groups, title/ring sizing, neighbour-aware springs, safe contraction and one-neighbour placement, detached packing, directed chains and tag-overlay placement |
| `app.js` | Evidence and tag rendering, arrow endpoints, hover/pinned chains, visibility controls, item-specific drawer links, previews and dragging |
| `../../GRAPH-INTEGRATION.md` | Complete handover to the website chat: source files, data mapping, final behavior and integration checks |
| `data.js` | Generated workbook snapshot and shared bucket/edge palette; do not edit manually |
| `tag-groups.js` | Generated snapshot of the main site's taxonomy from `js/content.js`; do not edit manually |
| `relationship-batch.json` | Current spoken rules, corrections and master-plan mirroring instructions |
| `../../tmp/health-islands-edge-test/connect-evidence.mjs` | Apply additions/removals to the consolidated workbook, preserve IDs/metadata and write outgoing target IDs; `--integrate` is a guarded one-time merge |
| `../../tmp/health-islands-edge-test/prepare-integration.py` | One-time read-only join of latest full-table metadata to original row identities |
| `../../tmp/health-islands-edge-test/verify-integration.py` | Verify the saved merge, fixed IDs, table extent, headers, panes and link integrity against original inputs |
| `../../tmp/health-islands-edge-test/reset-evidence.mjs` | One-off authorized reset and seven grouping changes; do not rerun after recording new links |
| `../../tmp/health-islands-edge-test/export_graph.py` | Read consolidated Studio 2026, derive project/author tags, read the shared theme, resolve attachments and extract lightweight Office/notebook previews |
| `../../tmp/health-islands-edge-test/package-preview.cjs` | Refresh the shared tag taxonomy and bundle graph source/website CSS into standalone HTML in outputs |
| `../../tests/health-islands-graph.test.mjs` | Rules, sizing, aggregation, clearance, endpoints, dragging, hover/pin state, tag toggles and exact file relationships |
| `../../tmp/health-islands-edge-test/layout-metrics.cjs` | Read-only comparison of arrow lengths, single-neighbour distances and connected footprint |

The consolidated workbook is authoritative. After editing it, run `export_graph.py` with the bundled Python runtime, then `package-preview.cjs` with Node, and reload the HTML. To apply recorded conversational rules, run `connect-evidence.mjs` without `--integrate`; its explicit removals are applied before additions. Historical reset and merge tools must not be rerun during relationship entry. The production catalogue has not been overwritten.

The complete website handover is [GRAPH-INTEGRATION.md](../../GRAPH-INTEGRATION.md). It identifies the adapter work for `mountGraph(container, { evidence, links, filters, onSelect })`, the stable file-ID mapping and the final drawer/graph behavior. Shared shell, theme, drawer classes and taxonomy already match. The main Graph route is not replaced by these prototype edits.
