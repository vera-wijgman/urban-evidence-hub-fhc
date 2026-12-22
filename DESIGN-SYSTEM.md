# Urban Evidence Hub elements

The live dictionary is `#/design-system`. It renders the actual cards, tags,
colours and arrows used by the website, so it stays in sync with them.

| Element | Shared definition | Use |
| --- | --- | --- |
| Colour and typography | `assets/theme.css` | Logo blue `#518ebc`, bucket palette, Segoe UI, page title and navigation sizes |
| Navigation | Section 2 of `styles.css`, `index.html` | Stable label widths, bold hover/active states, mobile menu |
| Round arrows | `.action-arrow` in `styles.css` | Blue circle behind the arrowhead; right, left and down variants |
| Collection cards | `collectionCard()` and `.collection-card` | Thumbnail/title together, shadow on hover, no scaling |
| Evidence tiles | `evidenceCard()` and `.evidence-card` | Individual file preview with translucent title and bucket badge; no outer frame |
| Filters | `renderFilters()` and `.filter-group` | Include/Exclude, solid/hatched selections, foldable categories |
| Tags | `.tag` and `tagGridUrl()` | Links to the Hub grid filtered by that exact tag |
| Graph labels | `drawLabels()` in `js/graph.js` | Main domain/project captions remain readable while zooming; leaders identify the attached graph area |
| Graph layers | `assets/graph.css` | Rounded on/off buttons, one palette for all knowledge hubs |
| Drawer | `evidenceDetails()` and `.detail-panel` | Shared file metadata, descriptions, tags and typed relationships |
| Project film | `youtubeEmbed()` in `js/tools.js` | Muted autoplay, controls and fullscreen support |
| Tool workspace | `renderTools()` | Landscape: copy above; portrait: copy beside the app |

Edit tokens first when changing a shared colour, font or spacing. Add new
examples to `renderDesignSystem()` using the existing renderer rather than
copying its HTML or CSS into a separate demonstration component.
