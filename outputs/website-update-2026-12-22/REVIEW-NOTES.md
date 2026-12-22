# Website update

## Homepage introduction options

1. **Clear and direct.** The Urban Evidence Hub connects research, analysis and design from the Future Healthy Cities UrbanLab. Explore the projects, trace the evidence behind design decisions, and try the tools developed by students.

2. **Question-led.** What makes a healthier city, and how do we know? The Urban Evidence Hub brings together the research, spatial analyses and design ideas of the Future Healthy Cities UrbanLab. Follow their connections in the knowledge graph or discover individual files, projects and tools.

3. **Knowledge-sharing focus.** A shared place for urban knowledge. The Urban Evidence Hub makes the work of the Future Healthy Cities UrbanLab accessible across projects and studio years. Browse the evidence, explore how ideas develop, and build on the methods, insights and tools created by earlier students.

The current homepage text is unchanged pending a choice.

## Health simulation notebook

Reviewed the published `Health_simulation_tool_final.ipynb` (2,562,577 bytes,
55 cells, 1,852 code lines) without executing it. Its stable evidence ID is
`UEH-0419`. The Tools page links to this original notebook.

It is not a standalone web application. It begins with `google.colab.files.upload()`
and reads `data_health.xlsx` (Variables and Weights sheets) and
`data_spatial_domain.xlsx` (Variables sheet). It uses pandas, NumPy,
scikit-learn, statsmodels, SciPy, matplotlib, seaborn and ipywidgets. Model fitting,
PCA/standardization and the simulation UI share the notebook runtime. There are
repeated simulator definitions and exploratory plots that should be separated
from the final interaction before a port.

Recommended next implementation: run and validate the model offline with its
approved datasets, export the fitted coefficients/scalers/baselines as a small
versioned JSON bundle, then reproduce only the final sliders and predictions in
the website. Compare predictions against the notebook at baseline and several
changed inputs, including unit conversions and intervals. Keep the notebook and
datasets available as the reproducible source. This avoids shipping a complete
Python runtime and retraining models in each visitor's browser.

A JupyterLite experiment is possible, but it does not make the Colab upload calls
work unchanged. Package compatibility and widget extensions require separate
verification. See [JupyterLite package support](https://jupyterlite.readthedocs.io/en/stable/howto/pyodide/packages.html).

## Performance changes and remaining work

- The three original project covers total 10,146,619 bytes. Their WebP versions
  total 778,008 bytes: about 92% smaller. The publication cover drops from
  1,529,634 to 227,578 bytes. Source images stay untouched locally and the large
  versions are excluded from the public build.
- The generated evidence source is readable JSON. The published copy removes
  whitespace: 1,756,858 to 1,077,686 bytes in this revision (69,851 bytes with gzip).
  This changes serialization only, not the data.
- The mounted graph skips the initial whole-network layout because the visible
  project clouds are arranged immediately afterwards. Filters still reflow the
  visible graph; inspecting a file preserves the visitor's zoom.
- Hover cards initially preload metadata rather than full videos. Tool apps load
  only after their page is opened. Evidence images remain lazy loaded, and grids
  initially render 36 files.
- YouTube players load on project detail pages, where the visitor has explicitly
  chosen that project. Autoplay is muted. The three IDs were checked against
  YouTube's returned project titles.
- Historical outputs, local originals and `node_modules` use disk space locally
  but are excluded from the published build. Do not delete the originals merely
  to reduce download size. Future cleanup can archive older reviewed exports
  after choosing which versions the studio needs to retain.

Further useful work: profile graph interactions on a slow phone, then consider
moving the remaining layout solve into a worker if measurements justify it.
For remote evidence, create a small preview for every attachment rather than
loading an original full-resolution file when a thumbnail is missing.

The video loading choices follow [web.dev's video performance guidance](https://web.dev/learn/performance/video-performance)
and the [YouTube player parameters](https://developers.google.com/youtube/player_parameters).
