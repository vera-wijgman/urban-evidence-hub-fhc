// 1. Shared state and safe rendering helpers.
import { site, projects, collections, buckets, tagGroups, relationshipTypes, peopleGroups, configureStudios } from './js/content.js';
import { prepareEvidence, projectLabel, studentName } from './js/studios.js';
import { displayTitle, titleOf, bucketStyle, extensionOf, isImage, previewFile, projectAttachments, filterEvidence, readFilters, tagGridUrl } from './js/evidence.js';
import { mountGraph, mountGraphPreview } from './js/graph.js';
import { frameworkEntries, relatedEntries } from './js/graph-data.js';
import { createViewingHistory } from './js/viewing-history.js';
import { toolCatalogue, youtubeEmbed } from './js/tools.js';

const main = document.querySelector('#main');
const detail = document.querySelector('#evidence-detail');
const mobileViewport = matchMedia('(max-width: 680px)');
const hubNav = document.querySelector('.hub-nav');
const hubLink = document.querySelector('[data-page="hub"]');
const escape = (value = '') => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const safeUrl = value => {
  if (!value) return '';
  try {
    const url = new URL(value, location.href);
    return ['http:', 'https:'].includes(url.protocol) ? escape(url.href) : '';
  } catch { return ''; }
};
const arrow = '<span aria-hidden="true">↗</span>';
// The blue square sits behind the arrowhead on shared navigation actions.
const actionArrow = (direction = 'right') => `<span class="action-arrow action-arrow--${direction}" aria-hidden="true"></span>`;
const hubUrl = (view, params = new URLSearchParams()) => `#/hub/${view}${params.size ? '?' + params : ''}`;
let evidence = [];
let links = [];
let route;
let graphView;
let fileEvidence = [];
let fileLinks = [];
let evidenceByFile = new Map();
let selectedId = null;
let returnFocus = null;
let visibleCount = 36;
let projectFiles = [];
let activeProject;
let tools = [];
let toolObserver;
let visibleProjectIndices = [];
let projectHistory;
let evidenceHistory = createViewingHistory();
const projectPreloads = new IntersectionObserver(entries => {
  for (const entry of entries) if (entry.isIntersecting) {
    loadProjectVideo(entry.target);
    projectPreloads.unobserve(entry.target);
  }
}, { rootMargin: '400px' });

function cleanupGraph() {
  graphView?.destroy();
  graphView = null;
}

// 2. Shared collection cards: homepage previews and year-grouped subpages.
function collectionCard(item, type) {
  const href = `#/${type}/${item.id}`;
  const avatar = type === 'people' && item.avatar;
  const date = item.date ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(item.date)) : '';
  const metadata = type === 'people' && item.role ? `<span class="person-role">${escape(item.role)}</span>` : type === 'projects' ? `<span class="card-year">Studio ${escape(item.year)}</span>`
    : type === 'publications' && date ? `<time class="card-year" datetime="${escape(item.date)}">${date}</time>` : '';
  // Frame padded logos in SVG so the visible artwork aligns with the card title.
  const artwork = item.imageFrame
    ? `<svg class="collection-artwork" viewBox="${escape(item.imageFrame.viewBox)}" preserveAspectRatio="xMinYMid meet" aria-hidden="true"><image href="${safeUrl(item.image)}" width="${item.imageFrame.width}" height="${item.imageFrame.height}" /></svg>`
    : `<img class="collection-artwork" src="${safeUrl(item.image)}" alt="" loading="lazy" width="640" height="360" />${type === 'projects' && item.video ? `<video class="project-card-video" data-src="${safeUrl(item.video)}" muted loop playsinline preload="metadata" aria-hidden="true"></video>` : ''}`;
  const copyClass = item.logoOnly && item.image ? 'sr-only' : 'collection-card-copy';
  const contents = `${avatar && !item.image ? `<span class="person-avatar" style="--avatar:var(--${escape(avatar)})" aria-hidden="true"></span>` : ''}${item.image ? `<div class="collection-image${item.imageFrame ? ' partner-logo' : ''}">${artwork}</div>` : ''}
    <div class="${copyClass}"><h3>${escape(type === 'projects' ? projectLabel(item.title, item.year) : item.title)}</h3>${metadata}</div>`;
  return `<a class="collection-card${avatar ? ' person-card' : ''}" href="${href}">${contents}</a>`;
}

function collectionPreview(type, items = collections[type].items) {
  const collection = collections[type];
  return `<section class="home-section" aria-labelledby="home-${type}">
    <div class="section-heading"><h2 id="home-${type}">${collection.title}</h2><a class="text-link arrow-action" href="#/${type}">View all ${type} ${actionArrow()}</a></div>
    ${items.length ? `<div class="collection-grid">${items.slice(0, 3).map(item => collectionCard(item, type)).join('')}</div>` : `<div class="collection-empty"><span class="empty-label">${type === 'publications' ? 'Work in progress' : 'Building connections'}</span><p>${collection.empty}</p></div>`}
  </section>`;
}

function renderHome() {
  main.innerHTML = `<section class="container home-hero" aria-labelledby="home-title">
      <div class="hero-copy"><p class="eyebrow">${site.homeLabel}</p><h1 id="home-title">${site.title}</h1><p class="hero-subtitle">${site.subtitle}</p>
        <p class="home-introduction" id="hub-introduction">${escape(site.introduction)}</p>
      </div>
      <a class="graph-preview" href="#/hub/graph" aria-label="View Knowledge graph">
        <div id="home-graph-preview" class="graph-preview-canvas" aria-hidden="true"></div>
        <span class="graph-preview-bottom arrow-action">View Knowledge graph ${actionArrow()}</span>
      </a>
    </section>
    <div class="container">
      ${collectionPreview('projects')}${collectionPreview('publications')}${collectionPreview('people')}
    </div>`;
  mountGraphPreview(document.querySelector('#home-graph-preview'), { evidence: fileEvidence, links: fileLinks });
}

function renderCollection(type) {
  if (type === 'people') return renderPeople();
  const collection = collections[type];
  const years = [...new Set(collection.items.map(item => item.year))].sort((a, b) => b - a);
  main.innerHTML = `<div class="container collection-page"><header class="page-heading"><h1>${collection.title}</h1><p>${collection.description}</p></header>
    ${years.length ? years.map(year => `<section class="year-section"><div class="section-heading"><h2>Studio ${escape(year)}</h2><span class="muted">${collection.items.filter(item => item.year === year).length} ${type}</span></div><div class="collection-grid">${collection.items.filter(item => item.year === year).map(item => collectionCard(item, type)).join('')}</div></section>`).join('') : `<div class="collection-empty large"><span class="empty-label">${type === 'publications' ? 'Work in progress' : 'Building connections'}</span><h2>${type === 'publications' ? 'More to share, soon.' : 'Better cities, together.'}</h2><p>${collection.empty}</p></div>`}
  </div>`;
}

// People sections reuse the same content cards and profile-page renderer.
function renderPeople() {
  main.innerHTML = `<div class="container collection-page"><header class="page-heading"><h1>People</h1><p>${collections.people.description}</p></header>
    ${peopleGroups.map(group => {
      const years = [...new Set(group.items.map(item => item.year).filter(Boolean))];
      const label = group.title.toLowerCase();
      return `<section id="people-${group.id}" class="year-section"><div class="section-heading"><h2>${group.title}</h2><span class="muted">${group.id === 'students' ? years.map(year => `Studio ${year}`).join(', ') + ' · ' : ''}${group.items.length} ${group.items.length === 1 ? label.slice(0, -1) : label}</span></div><div class="collection-grid">${group.items.map(item => collectionCard(item, 'people')).join('')}</div></section>`;
    }).join('')}</div>`;
}

// Profile and publication pages share a title, introduction and return link.
function renderCollectionItem(type, id) {
  const item = collections[type].items.find(item => item.id === id);
  if (!item) return renderNotFound();
  document.title = `${item.title} | ${site.title}`;
  const category = type === 'people' ? peopleGroups.find(group => group.items.includes(item)) : null;
  const back = category ? `#/people?category=${category.id}` : `#/${type}`;
  main.innerHTML = `<article class="container collection-page"><header class="page-heading"><h1>${escape(item.title)}</h1><p>${escape(item.description)}</p></header>${item.evidenceTag ? `<p><a class="text-link" href="${tagGridUrl(item.evidenceTag)}">Browse evidence by ${escape(item.title)} →</a></p>` : ''}<a class="text-link" href="${back}">← All ${type}</a></article>`;
}

// Dedicated tool pages launch one app, with copy beside portrait tools or above wide tools.
function toolCard(tool) {
  return `<a class="collection-card tool-card" href="#/tools/${tool.id}"><div class="collection-image"><img class="collection-artwork" src="${safeUrl(tool.image)}" alt="" loading="lazy" width="640" height="360" /></div><div class="collection-card-copy"><h3>${escape(tool.title)}</h3><div class="detail-tags">${tool.tags.map(tag => `<span class="tag">${escape(tag)}</span>`).join('')}</div>${tool.notebook ? '<p class="muted">Notebook version</p>' : ''}</div></a>`;
}
function renderTools(id) {
  if (!id) {
    main.innerHTML = `<section class="container collection-page"><header class="page-heading"><h1>Tools</h1><p>Explore the interactive tools developed in the UrbanLab.</p></header><div class="collection-grid">${tools.map(toolCard).join('')}</div></section>`;
    return;
  }
  const tool = tools.find(tool => tool.id === id);
  if (!tool) return renderNotFound();
  document.title = `${tool.title} | ${site.title}`;
  const sandbox = /^https?:/.test(tool.url) ? ' sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads"' : '';
  const frame = `<iframe class="tool-frame" title="${escape(tool.title)}" src="${safeUrl(tool.url)}" allow="geolocation 'self'; fullscreen"${sandbox} loading="lazy"></iframe>`;
  const workspace = tool.viewport
    ? `<div class="phone-preview" style="--phone-width:${tool.viewport.width}px;--phone-height:${tool.viewport.height}px;aspect-ratio:${tool.viewport.width}/${tool.viewport.height}">${frame}</div>` : frame;
  main.innerHTML = `<article class="container tool-page">
    <a class="text-link arrow-action" href="#/tools">${actionArrow('left')} All tools</a>
    <div class="tool-layout ${tool.orientation}">
      <header class="page-heading">
        <h1>${escape(tool.title)}</h1><p>${escape(tool.description)}</p>
        <div class="detail-tags">${tool.tags.map(tag => `<a class="tag" href="${tagGridUrl(tag)}">${escape(tag)}</a>`).join('')}</div>
        <p><a class="text-link" href="${safeUrl(tool.url)}" target="_blank" rel="noopener noreferrer">${tool.notebook ? 'Download the Python notebook' : 'Open tool separately'}</a></p>
        ${tool.evidenceId ? `<a class="text-link" href="${hubUrl('grid', new URLSearchParams({ evidence: tool.evidenceId }))}">View the evidence behind this tool</a>` : ''}
      </header>
      ${tool.notebook ? '<section class="notebook-status"><h2>Notebook version</h2><p>This simulation currently runs in Google Colab with the accompanying health and spatial-domain Excel datasets. Its interactive website version is being prepared.</p><p>The downloadable notebook retains the original methods and saved results.</p></section>' : workspace}
    </div>
  </article>`;
  // Scale the complete phone canvas on narrow screens without shortening its viewport.
  if (tool.viewport) {
    const preview = main.querySelector('.phone-preview');
    toolObserver = new ResizeObserver(() => preview.style.setProperty('--phone-scale', preview.clientWidth / tool.viewport.width));
    toolObserver.observe(preview);
  }
}

// Event pages reserve clear places for the poster and results without inventing uploads.
function renderEvent(id) {
  const item = collections.events.items.find(item => item.id === id);
  if (!item) return renderNotFound();
  main.innerHTML = `<article class="container collection-page"><header class="page-heading"><h1>${escape(item.title)}</h1><p>${escape(item.description)}</p></header><section class="year-section"><h2>Poster</h2>${item.poster ? `<a href="${safeUrl(item.poster.url)}"><img src="${safeUrl(item.poster.image || item.poster.url)}" alt="${escape(item.title)} poster" /></a>` : '<p class="muted">The event poster will appear here.</p>'}</section><section class="year-section"><h2>Hackathon results</h2>${item.results.length ? `<div class="collection-grid">${item.results.map(result => `<a class="collection-card" href="${safeUrl(result.url)}"><div class="collection-card-copy"><h3>${escape(result.title)}</h3></div></a>`).join('')}</div>` : '<p class="muted">The hackathon results will be collected here.</p>'}</section><a class="text-link arrow-action" href="#/events">${actionArrow('left')} All events</a></article>`;
}

// A living element dictionary renders the same components and tokens used on the site.
function renderDesignSystem() {
  main.innerHTML = `<article class="container collection-page element-dictionary"><header class="page-heading"><h1>Website elements</h1><p>The Urban Evidence Hub’s shared visual language.</p></header><section class="year-section"><h2>Colour palette</h2><div class="palette-samples">${['Accent', ...buckets].map(name => `<div><span style="background:var(--${name.toLowerCase()})"></span>${name}</div>`).join('')}</div></section><section class="year-section"><h2>Typography</h2><h1>Page title</h1><h2>Section title</h2><h3>Card title</h3><p>Body text uses the shared Segoe UI font family.</p><span class="tag">Tag text</span></section><section class="year-section"><h2>Navigation arrows</h2><div class="element-actions"><a class="text-link arrow-action" href="#/projects">View all projects ${actionArrow()}</a><a class="text-link arrow-action" href="#/projects">${actionArrow('left')} All projects</a><a class="text-link arrow-action" href="#/hub/grid">Show more evidence ${actionArrow('down')}</a></div></section><section class="year-section"><h2>Cards and tags</h2><div class="collection-grid">${collectionCard(projects[0], 'projects')}${toolCard(tools[0])}${collectionCard(collections.people.items[0], 'people')}</div></section></article>`;
}

// Project viewer: large selected file, project information on the right, all files below.
function renderProject(id) {
  const project = projects.find(item => item.id === id);
  if (!project) return renderNotFound();
  activeProject = project;
  document.title = `${projectLabel(project.title, project.year)} | ${site.title}`;
  projectFiles = projectAttachments(evidence, project.tag);
  const selected = projectFiles.findIndex(entry => (entry.item.id === route.params.get('evidence') && entry.fileIndex === Number(route.params.get('file') || 0)) || entry.file.framework?.id === route.params.get('evidence'));
  projectHistory = createViewingHistory(selected);
  main.innerHTML = `<article class="container project-viewer" aria-label="${escape(project.title)}">
    <div class="project-toolbar"><a href="#/projects" class="text-link arrow-action">${actionArrow('left')} All projects</a><div class="project-controls"><button type="button" data-project-cover>Project overview</button>${historyControls(projectHistory, 'project')}<span id="project-position" role="status" aria-live="polite"></span></div>
      <div class="project-sequence" role="group" aria-label="Browse project evidence" hidden>
        <button class="arrow-action" type="button" data-project-step="-1" aria-label="Previous evidence">${actionArrow('left')} Previous</button>
        <button class="arrow-action" type="button" data-project-step="1" aria-label="Next evidence">Next ${actionArrow()}</button>
      </div>
    </div>
    <div class="project-display">
      <div id="project-info" class="project-info" role="region" aria-label="Project information"></div>
      <div id="project-stage" class="project-stage" tabindex="-1"></div>
    </div>
    ${renderProjectTools(project)}
    <section class="project-files" aria-labelledby="project-files-title">
      <h2 id="project-files-title">Project evidence</h2>
      <div class="project-browser"><aside class="filters" aria-label="Project evidence filters"><details class="filter-container"${mobileViewport.matches ? '' : ' open'}><summary class="mobile-filter-summary">Filters</summary><div id="filter-controls"></div></details></aside><div class="project-evidence-content">${searchToolbar()}<div id="active-filters" class="active-filters"></div><p id="result-count" class="result-count" role="status"></p><div id="hub-results"></div></div></div>
    </section>
  </article>`;
  renderFilters();
  document.querySelector('#sort').value = route.filters.sort;
  renderResults();
  selectProjectFile(selected, false);
}

// A single workspace keeps app downloads out of the initial page and replaces the previous tool.
function renderProjectTools(project) {
  const matching = tools.filter(tool => tool.project?.id === project.id);
  if (!matching.length) return '';
  return `<section class="project-tools" aria-labelledby="project-tools-title">
    <h2 id="project-tools-title">Interactive tools</h2>
    <div class="collection-grid">${matching.map(toolCard).join('')}</div>
  </section>`;
}

function selectProjectFile(index, syncUrl = true) {
  const entry = projectFiles[index];
  projectHistory.visit(entry ? index : -1);
  const { item, file, fileIndex } = entry || {};
  const project = activeProject;
  const panel = document.querySelector('#project-info');
  panel.closest('.project-display').classList.toggle('is-file-open', Boolean(entry));
  const video = youtubeEmbed(project.youtubeId);
  document.querySelector('#project-stage').innerHTML = entry ? renderPreview(file, file === previewFile(item) ? item.thumbnail : '')
    : video ? `<iframe class="project-overview project-film" src="${safeUrl(video)}" title="${escape(project.title)} project film" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`
      : project.video ? `<video class="project-overview" src="${safeUrl(project.video)}" poster="${safeUrl(project.image)}" autoplay muted loop playsinline controls></video>` : `<img class="project-overview" src="${safeUrl(project.image)}" alt="${escape(project.title)} project overview" />`;
  selectedId = item?.id || null;
  panel.setAttribute('aria-label', entry ? 'Evidence details' : 'Project information');
  panel.innerHTML = entry ? evidenceDetails(item, file) : `<p class="eyebrow">Studio ${project.year}</p><h1 id="project-title">${escape(projectLabel(project.title, project.year))}</h1><p>${escape(project.description)}</p><h2>Project team</h2><p>${project.members.map(name => escape(studentName(name))).join(' · ')}</p>`;
  document.querySelector('.project-controls').hidden = !entry && !projectHistory.canBack && !projectHistory.canForward;
  document.querySelector('#project-position').textContent = entry ? `${index + 1} of ${projectFiles.length}` : `${projectFiles.length} files`;
  document.querySelector('.project-sequence').hidden = !entry;
  const visiblePosition = visibleProjectIndices.indexOf(index);
  document.querySelector('[data-project-step="-1"]').disabled = visiblePosition <= 0;
  document.querySelector('[data-project-step="1"]').disabled = visiblePosition < 0 || visiblePosition >= visibleProjectIndices.length - 1;
  document.querySelector('.project-controls [data-step="-1"]').disabled = !projectHistory.canBack;
  document.querySelector('.project-controls [data-step="1"]').disabled = !projectHistory.canForward;
  document.querySelectorAll('[data-project-file]').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.projectFile) === index)));
  route.params.delete('evidence'); route.params.delete('file');
  if (entry) { route.params.set('evidence', file.framework?.id || item.id); route.params.set('file', fileIndex); }
  if (syncUrl) history.replaceState(null, '', `#/projects/${activeProject.id}${route.params.size ? '?' + route.params : ''}`);
}

function stepProjectFile(step) {
  const index = visibleProjectIndices[visibleProjectIndices.indexOf(projectHistory.current) + step];
  if (projectHistory.current >= 0 && projectFiles[index]) selectProjectFile(index);
}

function closeProjectFile() {
  const card = document.querySelector('[data-project-file][aria-pressed="true"]');
  selectProjectFile(-1);
  card?.focus();
}

function searchToolbar() {
  return `<div class="hub-toolbar"><form id="evidence-search" class="search-field" role="search"><label class="sr-only" for="evidence-query">Search evidence</label><span aria-hidden="true">⌕</span><input id="evidence-query" type="search" placeholder="Search evidence…" value="${escape(route.filters.q)}" /><button type="submit" class="search-submit">Search</button></form><label class="sort-label">Sort <select id="sort"><option value="title">Title A–Z</option><option value="bucket">Bucket</option><option value="newest">Newest first</option></select></label></div>`;
}
function filterEntries() {
  return route.page === 'projects' ? projectFiles.map(({ item, file, fileIndex }) => ({ ...file.framework, id: file.framework?.id || `${item.id}-${fileIndex}`, item, file, files: [file] })) : fileEvidence;
}

// 3. Hub shell and collapsible include/exclude filters.
function renderHub() {
  main.innerHTML = `<section class="hub-page${route.view === 'graph' ? ' graph-hub' : ''}">
    <header class="hub-header"><h1 id="hub-title">Hub</h1><p id="hub-description">${site.hubDescription}</p></header>
    <div class="hub-layout"><aside class="filters" aria-label="Evidence filters"><details class="filter-container" open><summary class="mobile-filter-summary">Filters</summary><div id="filter-controls"></div></details></aside>
      <div class="hub-content">${searchToolbar()}
        <div id="active-filters" class="active-filters"></div><p id="result-count" class="result-count" role="status" aria-live="polite"></p>
        <div id="hub-results"></div>
      </div>
    </div>
  </section>`;
  document.querySelector('#sort').value = route.filters.sort;
  document.querySelector('.sort-label').hidden = route.view === 'graph';
  if (mobileViewport.matches) document.querySelector('.filter-container').open = false;
  renderFilters();
  renderResults();
  const id = route.params.get('evidence');
  if (id) openDetail(id, false);
  else if (route.params.has('group')) graphView?.select(route.params.get('group'), true);
}

function renderFilters() {
  const { filters } = route;
  const categories = ['Knowledge domains', 'Evidence buckets', 'Project group', 'Impact health domain', 'Content type', 'Scale', 'Source', 'Studio', 'Author']
    .map(name => [name, name === 'Evidence buckets' ? buckets : tagGroups[name]]);
  const expandProjects = filters.include.some(tag => /^Studio \d{4}$/.test(tag));
  const counts = new Map();
  filterEntries().forEach(item => item.tags.forEach(tag => counts.set(tag, (counts.get(tag) || 0) + 1)));
  document.querySelector('#filter-controls').innerHTML = `<div class="filter-heading"><h2>Filters</h2></div>
    <div class="tag-modes" role="group" aria-label="Tag filter mode">
      <button type="button" data-tag-mode="include" aria-pressed="${route.tagMode === 'include'}">Include</button>
      <button type="button" data-tag-mode="exclude" aria-pressed="${route.tagMode === 'exclude'}">Exclude</button>
    </div>
    ${categories.map(([group, tags]) => `<details class="filter-group"${group === 'Knowledge domains' || (group === 'Project group' && expandProjects) ? ' open' : ''}><summary>${group}<span class="group-indicator" aria-hidden="true"></span></summary><div class="tag-options">${tags.map(tag => `<button class="tag-option" type="button" data-tag="${escape(tag)}" aria-pressed="false">
      <span class="filter-square" aria-hidden="true"></span><span>${escape(tag)}</span><small class="tag-total" aria-hidden="true">${counts.get(tag) || 0}</small><span class="sr-only tag-state" hidden>Excluded</span>
    </button>`).join('')}</div></details>`).join('')}
    <button type="button" class="clear-filters" data-clear>Clear all filters <span aria-hidden="true">↺</span></button>`;
}

function renderResults() {
  const results = filterEvidence(filterEntries(), route.filters);
  const target = document.querySelector('#hub-results');
  const query = route.view === 'grid' ? route.filters.q : '';
  if (document.querySelector('#hub-title')) {
    document.querySelector('#hub-title').textContent = query ? `Results for “${query}”` : 'Hub';
    document.querySelector('#hub-description').hidden = Boolean(query);
  }
  document.querySelector('#result-count').textContent = `${results.length} ${results.length === 1 ? 'piece' : 'pieces'} of evidence`;
  const studios = route.filters.include.filter(value => /^Studio \d{4}$/.test(value));
  document.querySelectorAll('.tag-option[data-tag]').forEach(button => {
    const { tag } = button.dataset;
    const excluded = route.filters.exclude.includes(tag);
    const included = route.filters.include.includes(tag);
    button.dataset.selection = excluded ? 'exclude' : included ? 'include' : '';
    button.setAttribute('aria-pressed', String(excluded || included));
    button.querySelector('.tag-state').hidden = !excluded;
    if (/ – \d{4}$/.test(tag)) {
      button.hidden = studios.length > 0 && !studios.includes(`Studio ${tag.match(/\d{4}$/)[0]}`);
      if (studios.length) button.closest('details').open = true;
    }
  });
  document.querySelector('#active-filters').innerHTML = ['include', 'exclude'].flatMap(mode => route.filters[mode].map(tag => `<button class="filter-chip ${mode}" type="button" data-tag="${escape(tag)}" data-mode="${mode}" aria-label="Remove ${mode} filter: ${escape(tag)}">${mode === 'exclude' ? 'Exclude: ' : ''}${escape(tag)}</button>`)).join('');
    if (route.page === 'hub' && route.view === 'graph') {
    if (graphView) graphView.update(route.filters);
    else graphView = mountGraph(target, { evidence: fileEvidence, links: fileLinks, filters: route.filters,
      controls: document.querySelector('#filter-controls'), drawer: detail,
      onSelect: openGraphDetail, onClear: () => closeDetail(false),
      chain: route.params.get('chain') === 'all',
      onCount: count => { document.querySelector('#result-count').textContent = `${count} pieces of evidence`; } });
    const search = document.querySelector('#evidence-search');
    target.querySelector('[data-graph="search-slot"]').append(search);
    return;
  }
  if (route.page === 'projects') visibleProjectIndices = results.map(result => projectFiles.findIndex(entry => entry.file === result.file));
  if (!results.length) {
    target.innerHTML = `<div class="no-results"><h2>No matching evidence</h2><p>Try another search or remove a filter.</p><button class="button secondary" type="button" data-clear>Clear search and filters</button></div>`;
    return;
  }
  target.innerHTML = `<div class="evidence-grid">${results.slice(0, visibleCount).map(entry => {
    const index = route.page === 'projects' ? projectFiles.findIndex(file => file.file === entry.file) : undefined;
    return evidenceCard(entry.item, { file: entry.file, bucket: entry.bucket, index, evidenceId: entry.id, title: entry.title });
  }).join('')}</div>${results.length > visibleCount ? `<div class="load-more"><button type="button" class="arrow-action" data-more>Show more evidence ${actionArrow('down')}</button><span class="muted">Showing ${visibleCount} of ${results.length}</span></div>` : ''}`;
}

function evidenceCard(item, { file = previewFile(item), index, bucket = item.bucket, evidenceId = item.id, title: providedTitle } = {}) {
  const format = file ? extensionOf(file).toUpperCase() : 'FILE';
  const inProject = index !== undefined;
  const title = displayTitle(providedTitle || file.framework?.title || file.fileName || item.title);
  const preview = file?.framework?.preview;
  const image = file?.previewUrl || (file === previewFile(item) ? item.thumbnail : '') || (isImage(file) && file.available !== false ? file.fileUrl : '');
  const artwork = preview?.kind === 'table' && preview.rows?.length ? tableThumbnail(preview.rows)
    : image ? `<img src="${safeUrl(image)}" alt="" loading="lazy" width="400" height="260" />`
    : `<span class="file-placeholder"><span class="file-glyph" aria-hidden="true">▤</span>${escape(format)}</span>`;
  const action = inProject ? `data-project-file="${index}" aria-pressed="false"` : `data-evidence="${escape(evidenceId)}" aria-haspopup="dialog"`;
  return `<button type="button" class="evidence-card" style="${bucketStyle(bucket)}" ${action} aria-label="${inProject ? 'Preview' : 'View details:'} ${escape(title)}">
    <span class="evidence-thumbnail">${artwork}</span>
    <span class="evidence-card-copy"><span class="bucket-badge">${escape(bucket)}</span><span class="evidence-title">${escape(title)}</span></span>
  </button>`;
}

// Spreadsheet tiles show a small excerpt of the saved preview, as phrasing content inside the button.
function tableThumbnail(rows) {
  return `<span class="table-thumbnail" aria-hidden="true">${rows.slice(0, 6).map(row =>
    `<span>${row.slice(0, 5).map(cell => `<span>${escape(cell)}</span>`).join('')}</span>`).join('')}</span>`;
}

function updateFilters() {
  const params = new URLSearchParams();
  const filters = route.filters;
  if (filters.q !== (route.params.get('q') || '')) document.querySelector('#global-search').value = filters.q;
  if (filters.q) params.set('q', filters.q);
  if (filters.sort !== 'title') params.set('sort', filters.sort);
  for (const [key, values] of [['bucket', filters.buckets], ['include', filters.include], ['exclude', filters.exclude]]) values.forEach(value => params.append(key, value));
  if (selectedId) params.set('evidence', selectedId);
  if (route.params.has('group')) params.set('group', route.params.get('group'));
  const unconnected = document.querySelector('[data-graph="show-unconnected"]');
  if (unconnected?.checked || (!unconnected && route.params.get('unconnected') === '1')) params.set('unconnected', '1');
  const scope = document.querySelector('[data-graph="connection-scope"]');
  if (scope?.checked || (!scope && route.params.get('chain') === 'all')) params.set('chain', 'all');
  route.params = params;
  history.replaceState(null, '', route.page === 'projects' ? `#/projects/${activeProject.id}?${params}` : hubUrl(route.view, params));
  syncHubLinks();
  visibleCount = 36;
  renderResults();
}

// 4. Evidence drawer: file previews, metadata, tags and actual directed links.
function renderPreview(file, thumbnail = '') {
  if (file?.available === false) {
    const note = 'The original file is awaiting publication.';
    return file.previewUrl ? `<div class="file-preview"><img src="${safeUrl(file.previewUrl)}" alt="Preview of ${escape(displayTitle(file.fileName))}" /><span class="preview-caption">Preview only · ${note}</span></div>` : `<div class="file-unavailable">${note}</div>`;
  }
  if (!file?.fileUrl) return '<div class="file-unavailable">A published file has not been attached to this record yet.</div>';
  const url = safeUrl(file.fileUrl);
  const name = escape(displayTitle(file.framework?.title || file.fileName || file.title || 'Evidence file'));
  const preview = file.framework?.preview;
  if (preview?.kind === 'table') return `<div class="excerpt-preview"><table>${preview.rows.map(row => `<tr>${row.map(value => `<td>${escape(value)}</td>`).join('')}</tr>`).join('')}</table><p class="preview-caption">${escape(preview.caption || '')}</p></div>`;
  if (preview?.kind === 'text') return `<div class="excerpt-preview"><pre>${escape(preview.text)}</pre><p class="preview-caption">${escape(preview.caption || '')}</p></div>`;
  // Mobile PDF viewers vary: show the cached first page with a link to the original.
  const mobilePdf = extensionOf(file) === 'pdf' && mobileViewport.matches && thumbnail;
  if (isImage(file) || mobilePdf) return `<a class="file-preview" href="${url}" target="_blank" rel="noopener noreferrer" aria-label="Open ${name}"><img src="${mobilePdf ? safeUrl(thumbnail) : url}" alt="${name}" /><span class="preview-caption">${mobilePdf ? 'Open PDF' : 'Open full image'} ${arrow}</span></a>`;
  if (extensionOf(file) === 'pdf') return `<iframe class="pdf-preview" title="Preview: ${name}" src="${url}#toolbar=0" loading="lazy"></iframe>`;
  if (preview?.kind === 'document') return `<iframe class="pdf-preview" title="Preview: ${name}" src="${url}" loading="lazy" sandbox="allow-scripts"></iframe>`;
  if (['mp4', 'webm', 'mov'].includes(extensionOf(file))) return `<video class="video-preview" controls preload="metadata" src="${url}"></video>`;
  return `<div class="file-unavailable"><span class="file-glyph" aria-hidden="true">▤</span><strong>${name}</strong><p>Open the file to view its contents.</p></div>`;
}

// Simplified file/bubble link lists contain names and recorded relationships only.
function linkedItemsSection(label, entries, attribute = 'data-evidence') {
  if (!entries.length) return '';
  const ordered = entries.map(({ id, title }) => ({ id, title: displayTitle(title) }))
    .sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }));
  return `<section class="detail-section"><h3>${escape(label)} (${entries.length})</h3><div class="linked-items">${ordered.map(entry => `<button type="button" ${attribute}="${escape(entry.id)}"><strong>${escape(entry.title)}</strong></button>`).join('')}</div></section>`;
}

// History follows actual selections, with independent project and Hub sessions.
function historyControls(history, scope) {
  return `<div class="viewing-history" role="group" aria-label="Evidence viewing history"><button class="arrow-action" type="button" data-view-history="${scope}" data-step="-1" aria-label="Back to previously viewed evidence"${history.canBack ? '' : ' disabled'}>${actionArrow('left')} Back</button><button class="arrow-action" type="button" data-view-history="${scope}" data-step="1" aria-label="Forward to next viewed evidence"${history.canForward ? '' : ' disabled'}>Forward ${actionArrow()}</button></div>`;
}

// Shared file details; project pages already show the preview on their main stage.
function evidenceDetails(item, file = previewFile(item)) {
  const entry = file?.framework;
  const tags = entry?.tags || item.tags;
  const fileBuckets = entry?.buckets.length ? entry.buckets : item.buckets || [item.bucket];
  const description = (entry ? entry.description : item.description)?.trim();
  const related = relatedEntries(entry?.id || item.id, entry ? fileEvidence : evidence, entry ? fileLinks : links, relationshipTypes);
  const selectFiles = item.files.length > 1 && !(route.page === 'hub' && route.view === 'graph');
  return `<div class="detail-top"><span class="eyebrow">Evidence details</span><button type="button" class="close-detail" data-close aria-label="Close evidence details">×</button></div>
    ${route.page === 'hub' ? historyControls(evidenceHistory, 'evidence') : ''}
    <h2 id="detail-title" tabindex="-1">${escape(displayTitle(entry?.title || item.title))}</h2>${route.page === 'projects' ? '' : `<div id="file-preview">${renderPreview(file, file === previewFile(item) ? item.thumbnail : '')}</div>`}
    ${selectFiles ? `<label class="file-select-label">Attached files<select id="file-select">${item.files.map((attached, index) => `<option value="${index}"${attached === file ? ' selected' : ''}>${escape(displayTitle(attached.fileName || attached.title))}</option>`).join('')}</select></label>` : ''}
    <div id="file-action">${file?.fileUrl && file.available !== false ? `<a class="button secondary file-open" href="${safeUrl(file.fileUrl)}" target="_blank" rel="noopener noreferrer">Open file ${arrow}</a>` : ''}</div>
    ${description ? `<section class="detail-section"><h3>Description</h3><p>${escape(description)}</p></section>` : ''}
    <section class="detail-section"><h3>${fileBuckets.length === 1 ? 'Bucket' : 'Buckets'}</h3><p>${escape(fileBuckets.join(', '))}</p></section>
    <section class="detail-section"><h3>Tags</h3><div class="detail-tags">${tags.map(tag => `<a class="tag" href="${escape(tagGridUrl(tag))}">${escape(tag)}</a>`).join('') || '<p class="muted">No tags recorded.</p>'}</div></section>
    ${related.map(section => linkedItemsSection(section.label, section.entries)).join('')}`;
}

function showDetail(contents, focus = true) {
  if (detail.hidden) returnFocus = document.activeElement;
  detail.innerHTML = contents;
  detail.setAttribute('aria-labelledby', 'detail-title');
  detail.hidden = false;
  document.body.classList.add('detail-open');
  syncDrawerMode();
  detail.scrollTop = 0;
  if (focus || mobileViewport.matches) document.querySelector('#detail-title').focus({ preventScroll: true });
}

// Graph bubbles use this same drawer, with members/relationships instead of file metadata.
function openGraphDetail(group, node, arrows) {
  route.params.delete('evidence');
  route.params.delete('group');
  selectedId = node?.id || null;
  route.params.set(node ? 'evidence' : 'group', node?.id || group.key);
  history.replaceState(null, '', hubUrl('graph', route.params));
  syncHubLinks();
  if (node) {
    evidenceHistory.visit(node.id);
    return showDetail(evidenceDetails(node.item, node.file));
  }
  const relations = [false, true].flatMap(backward => relationshipTypes.map(type => {
    const entries = arrows.filter(arrow => arrow.type === type.id && (backward ? arrow.target : arrow.source) === group.key)
      .map(arrow => backward ? arrow.sourceGroup : arrow.targetGroup).map(other => ({ id: other.key, title: other.name }));
    return linkedItemsSection(backward ? type.incoming : type.label, entries, 'data-graph-group');
  })).join('');
  const isDomain = group.kind === 'domain' || group.kind === 'subdomain';
  const label = group.kind === 'domain' ? 'Knowledge domain' : group.kind === 'subdomain' ? 'Knowledge subdomain' : group.kind === 'item' ? 'Item group' : 'Evidence group';
  const members = isDomain
    ? (group.parent ? linkedItemsSection('Main domain', [{ id: group.parent.key, title: group.parent.name }], 'data-graph-group') : '')
      + linkedItemsSection(group.kind === 'domain' && group.topics.some(topic => topic.kind === 'subdomain') ? 'Subdomains' : 'Topics in this domain', group.topics.filter(topic => topic.visible).map(topic => ({ id: topic.key, title: topic.title || topic.name })), 'data-graph-group')
    : linkedItemsSection('Evidence in this bubble', group.members);
  showDetail(`<div class="detail-top"><span class="eyebrow">${label}</span><button type="button" class="close-detail" data-close aria-label="Close evidence details">×</button></div><h2 id="detail-title" tabindex="-1">${escape(displayTitle(group.name))}</h2>${members}${relations}`);
}

function openDetail(id, focus = true, fileIndex) {
  const exact = evidenceByFile.get(id);
  const item = exact?.item || evidence.find(entry => entry.id === id);
  if (!item) return;
  const file = exact?.file || item.files[fileIndex] || previewFile(item);
  if (route.page === 'projects') {
    const index = projectFiles.findIndex(entry => entry.item === item && entry.file === file);
    if (index >= 0) selectProjectFile(index);
    else location.hash = hubUrl('grid', new URLSearchParams({ evidence: file?.framework?.id || id }));
    return;
  }
  if (route.page === 'hub' && route.view === 'graph' && graphView?.select(file?.framework?.id || id, true)) return;
  selectedId = file?.framework?.id || id;
  evidenceHistory.visit(selectedId);
  route.params.set('evidence', selectedId);
  route.params.delete('group');
  history.replaceState(null, '', hubUrl(route.view, route.params));
  syncHubLinks();
  showDetail(evidenceDetails(item, file), focus);
}

function closeDetail(restoreFocus = true, syncUrl = true) {
  graphView?.clear(false);
  detail.hidden = true;
  detail.innerHTML = '';
  document.body.classList.remove('detail-open');
  syncDrawerMode();
  selectedId = null;
  if (syncUrl && route?.page === 'hub') {
    route.params.delete('evidence');
    route.params.delete('group');
    history.replaceState(null, '', hubUrl(route.view, route.params));
    syncHubLinks();
  }
  if (restoreFocus && returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
}

// The drawer is modal on small screens; keep background content out of keyboard focus.
function syncDrawerMode() {
  const modal = !detail.hidden && mobileViewport.matches;
  document.querySelectorAll('.site-header, #main, .site-footer, .skip-link').forEach(element => { element.inert = modal; });
  detail.setAttribute('aria-modal', String(modal));
}

// 5. Site pages and URL routing. Hash routes work on any static GitHub host.
function renderNotFound() {
  main.innerHTML = '<div class="container no-results"><h1>Page not found</h1><p>This page may have moved.</p><a class="button" href="#/home">Return home →</a></div>';
}

// The header submenu shares the current Hub filters and selected evidence.
function syncHubLinks() {
  document.querySelectorAll('#hub-subnav a').forEach(link => {
    link.href = hubUrl(link.dataset.view, route.page === 'hub' ? route.params : new URLSearchParams());
    if (route.page === 'hub' && link.dataset.view === route.view) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}

function setHubMenu(open) {
  open = open || route?.page === 'hub';
  hubNav.classList.toggle('is-open', open);
  hubLink.setAttribute('aria-expanded', String(open));
}

function renderRoute() {
  toolObserver?.disconnect();
  toolObserver = null;
  projectPreloads.disconnect();
  cleanupGraph();
  closeDetail(false, false);
  const [path, query = ''] = location.hash.slice(1).split('?');
  const parts = (path || '/home').split('/').filter(Boolean);
  const params = new URLSearchParams(query);
  // Saved search and List links open the same evidence grid.
  if (parts[0] === 'search' || (parts[0] === 'hub' && parts[1] === 'list')) {
    parts[0] = 'hub';
    parts[1] = 'grid';
    history.replaceState(null, '', hubUrl('grid', params));
  }
  if (parts[0] === 'partners') {
    parts[0] = 'people';
    if (!parts[1]) params.set('category', 'partners');
    history.replaceState(null, '', '#/people' + (parts[1] ? '/' + parts[1] : '') + (params.size ? '?' + params : ''));
  }
  if (route?.page !== 'hub' || parts[0] !== 'hub') evidenceHistory = createViewingHistory();
  route = { page: parts[0], view: parts[1] === 'grid' ? 'grid' : 'graph', params, filters: readFilters(params), tagMode: 'include' };
  visibleCount = 36;
  document.querySelectorAll('#main-nav [data-page]').forEach(link => {
    if (link.dataset.page === route.page) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  syncHubLinks();
  setHubMenu(hubNav.matches(':hover') && !mobileViewport.matches);
  document.querySelector('#main-nav').classList.remove('is-open');
  document.querySelector('.menu-button').setAttribute('aria-expanded', 'false');
  document.querySelector('#global-search').value = params.get('q') || '';
  const pageTitles = { home: site.subtitle, hub: 'Hub', tools: 'Tools', 'design-system': 'Website elements' };
  document.title = `${collections[route.page]?.title || pageTitles[route.page] || 'Page not found'} | ${site.title}`;
  if (route.page === 'home') renderHome();
  else if (route.page === 'hub') renderHub();
  else if (route.page === 'projects' && parts[1]) renderProject(parts[1]);
  else if (route.page === 'tools') renderTools(parts[1]);
  else if (route.page === 'events' && parts[1]) renderEvent(parts[1]);
  else if (route.page === 'design-system') renderDesignSystem();
  else if (collections[route.page] && parts[1]) renderCollectionItem(route.page, parts[1]);
  else if (collections[route.page]) renderCollection(route.page);
  else renderNotFound();
  main.querySelectorAll('.project-card-video').forEach(video => projectPreloads.observe(video));
  const peopleSection = route.page === 'people' && document.getElementById(`people-${params.get('category')}`);
  if (peopleSection) peopleSection.scrollIntoView({ block: 'start' });
  else window.scrollTo(0, 0);
}

// 6. Delegated interactions: one handler per event, with no per-card listeners.
document.addEventListener('click', event => {
  if (!event.target.closest('.hub-nav')) setHubMenu(false);
  if (event.target.closest('.skip-link')) {
    event.preventDefault();
    main.focus();
    return;
  }
  const button = event.target.closest('button');
  if (!button) return;
  if (button.hasAttribute('data-reload')) location.reload();
  else if (button.matches('.menu-button')) {
    const open = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(open));
    document.querySelector('#main-nav').classList.toggle('is-open', open);
  } else if (button.hasAttribute('data-project-file')) {
    selectProjectFile(Number(button.dataset.projectFile));
    document.querySelector('.project-viewer').scrollIntoView({ block: 'start' });
    document.querySelector('#project-stage').focus({ preventScroll: true });
  } else if (button.hasAttribute('data-project-step')) stepProjectFile(Number(button.dataset.projectStep));
  else if (button.hasAttribute('data-project-cover')) selectProjectFile(-1);
  else if (button.hasAttribute('data-view-history')) {
    const project = button.dataset.viewHistory === 'project';
    const value = (project ? projectHistory : evidenceHistory).move(Number(button.dataset.step));
    if (project) selectProjectFile(value);
    else openDetail(value);
  } else if (button.hasAttribute('data-graph-group')) graphView?.select(button.dataset.graphGroup, true);
  else if (button.hasAttribute('data-evidence')) openDetail(button.dataset.evidence);
  else if (button.hasAttribute('data-close')) {
    if (route.page === 'projects') closeProjectFile();
    else closeDetail();
  } else if (button.hasAttribute('data-more')) {
    visibleCount += 36;
    renderResults();
    document.querySelectorAll('.evidence-card')[visibleCount - 36]?.focus({ preventScroll: true });
  } else if (button.hasAttribute('data-clear')) {
    route.filters = readFilters(new URLSearchParams());
    route.params.delete('unconnected');
    route.params.delete('chain');
    route.tagMode = 'include';
    document.querySelector('#evidence-query').value = '';
    document.querySelector('#sort').value = 'title';
    const scope = document.querySelector('[data-graph="connection-scope"]');
    if (scope) scope.checked = false;
    closeDetail(false);
    renderFilters();
    updateFilters();
  } else if (button.hasAttribute('data-tag-mode')) {
    route.tagMode = button.dataset.tagMode;
    document.querySelectorAll('[data-tag-mode]').forEach(control => control.setAttribute('aria-pressed', String(control === button)));
  } else if (button.hasAttribute('data-tag')) {
    const { tag, mode = route.tagMode } = button.dataset;
    const other = mode === 'include' ? 'exclude' : 'include';
    const values = route.filters[mode];
    route.filters[mode] = values.includes(tag) ? values.filter(value => value !== tag) : [...values, tag];
    route.filters[other] = route.filters[other].filter(value => value !== tag);
    updateFilters();
  }
});

// Hover reveals the view links; Hub pages keep them open, including on touch screens.
// Keep the three links centred under Hub while their background spans the header.
const headerObserver = new ResizeObserver(() => {
  const header = document.querySelector('.site-header').getBoundingClientRect();
  const hub = hubLink.getBoundingClientRect();
  hubNav.style.setProperty('--hub-centre', `${hub.left - header.left + hub.width / 2}px`);
});
headerObserver.observe(document.querySelector('.site-header'));
headerObserver.observe(hubLink);
hubNav.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse' && !mobileViewport.matches) setHubMenu(true); });
hubNav.addEventListener('pointerleave', () => { if (!hubNav.querySelector(':focus-visible')) setHubMenu(false); });
hubNav.addEventListener('focusin', () => setHubMenu(true));
hubNav.addEventListener('focusout', event => { if (!hubNav.contains(event.relatedTarget)) setHubMenu(false); });
hubNav.addEventListener('keydown', event => {
  if (event.key === 'ArrowDown' && event.target === hubLink) {
    event.preventDefault();
    setHubMenu(true);
    document.querySelector('#hub-subnav a').focus();
  }
});

// Prepare nearby project videos before hover, keeping one observer and shared card listeners.
function loadProjectVideo(video) {
  if (video.src) return;
  video.src = video.dataset.src;
  video.load();
}

function previewProject(event, playing) {
  if (event.pointerType === 'touch') return;
  const card = event.target.closest('.collection-card');
  const video = card?.querySelector('.project-card-video');
  if (!video || card.contains(event.relatedTarget)) return;
  card.dataset.previewActive = playing ? 'true' : '';
  if (playing) {
    video.muted = true;
    video.preload = 'auto';
    loadProjectVideo(video);
    video.play().then(() => {
      if (card.dataset.previewActive) card.classList.add('is-previewing');
      else video.pause();
    }).catch(() => card.classList.remove('is-previewing'));
  } else {
    video.pause();
    card.classList.remove('is-previewing');
    if (video.readyState) video.currentTime = 0;
  }
}
document.addEventListener('pointerover', event => previewProject(event, true));
document.addEventListener('pointerout', event => previewProject(event, false));
document.addEventListener('focusin', event => previewProject(event, true));
document.addEventListener('focusout', event => previewProject(event, false));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) document.querySelectorAll('.project-card-video').forEach(video => video.pause());
});

document.addEventListener('submit', event => {
  if (event.target.id === 'site-search') {
    event.preventDefault();
    const query = document.querySelector('#global-search').value.trim();
    location.hash = hubUrl('grid', new URLSearchParams(query ? { q: query } : undefined));
  } else if (event.target.id === 'evidence-search') {
    event.preventDefault();
    route.filters.q = document.querySelector('#evidence-query').value.trim();
    updateFilters();
  }
});

document.addEventListener('change', event => {
  if (event.target.matches('[data-graph="show-unconnected"], [data-graph="connection-scope"]')) updateFilters();
  else if (event.target.hasAttribute('data-bucket')) {
    const checked = [...document.querySelectorAll('[data-bucket]:checked')].map(input => input.dataset.bucket);
    // A sentinel distinguishes "no buckets" from the default "all buckets".
    route.filters.buckets = checked.length === buckets.length ? [] : checked.length ? checked : ['none'];
    updateFilters();
  } else if (event.target.id === 'sort') {
    route.filters.sort = event.target.value;
    updateFilters();
  } else if (event.target.id === 'file-select') {
    if (route.page === 'projects') {
      selectProjectFile(projectFiles.findIndex(entry => entry.item.id === selectedId && entry.fileIndex === Number(event.target.value)));
      document.querySelector('#file-select')?.focus({ preventScroll: true });
      return;
    }
    const item = evidenceByFile.get(selectedId)?.item || evidence.find(item => item.id === selectedId);
    const scrollTop = detail.scrollTop;
    openDetail(item.id, false, Number(event.target.value));
    detail.scrollTop = scrollTop;
    document.querySelector('#file-select')?.focus({ preventScroll: true });
  }
});

// Failed external previews keep an explicit fallback and the original file link.
document.addEventListener('error', event => {
  const image = event.target;
  if (!(image instanceof HTMLImageElement)) return;
  image.hidden = true;
  const note = document.createElement('span');
  note.className = 'preview-fallback';
  note.textContent = 'Preview unavailable';
  image.parentElement.append(note);
}, true);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && route.page === 'hub' && route.view === 'graph') {
    event.preventDefault();
    if (!detail.hidden) closeDetail();
    else if (graphView?.fullscreen) graphView.exitFullscreen();
    else graphView?.fit();
    return;
  }
  if (event.key === 'Escape' && hubNav.classList.contains('is-open') && route.page !== 'hub') {
    hubLink.focus();
    setHubMenu(false);
    return;
  }
  if (route.page === 'projects' && selectedId) {
    if (event.key === 'Escape') closeProjectFile();
    else if (['ArrowLeft', 'ArrowRight'].includes(event.key)
      && !event.altKey && !event.ctrlKey && !event.metaKey && !event.target.closest('input, select, textarea, video')) {
      event.preventDefault();
      stepProjectFile(event.key === 'ArrowRight' ? 1 : -1);
    }
  }
  if (detail.hidden) return;
  if (event.key === 'Escape') closeDetail();
  if (event.key === 'Tab' && mobileViewport.matches) {
    const controls = [...detail.querySelectorAll('a[href], button, select, iframe, video[controls]')].filter(element => element.getClientRects().length);
    const first = controls[0];
    const last = controls.at(-1);
    if (event.shiftKey && (document.activeElement === first || !controls.includes(document.activeElement))) {
      event.preventDefault(); last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first?.focus();
    }
  }
});
mobileViewport.addEventListener('change', event => {
  const filters = document.querySelector('.filter-container');
  if (filters) filters.open = !event.matches;
  syncDrawerMode();
});
window.addEventListener('hashchange', renderRoute);

// 7. Load the generated evidence snapshot; the public site needs no build tools.
try {
  const response = await fetch(`data/evidence.json${new URL(import.meta.url).search}`);
  if (!response.ok) throw new Error(`Evidence request failed (${response.status})`);
  const data = await response.json();
  evidence = prepareEvidence(data.items);
  configureStudios(evidence);
  links = data.links;
  fileLinks = data.fileLinks;
  fileEvidence = frameworkEntries(evidence);
  tools = toolCatalogue(fileEvidence);
  evidenceByFile = new Map(fileEvidence.map(entry => [entry.id, entry]));
  renderRoute();
} catch (error) {
  main.innerHTML = '<div class="container no-results"><h1>The collection could not be loaded</h1><p>Please reload the page to try again.</p><button class="button" type="button" data-reload>Reload page</button></div>';
  console.error(error);
}
