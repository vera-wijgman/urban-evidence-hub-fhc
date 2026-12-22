// 1. Mounted graph canvas; the shared Hub owns filters, routes and the drawer.
import graphModel from './graph-model.js';
import { layoutProjects } from './graph-layout.js';
import { buckets, relationshipTypes } from './content.js';
import { filterEvidence } from './evidence.js';
import { itemUnits, knowledgeLayer, layerHighlight } from './graph-layers.js';
import { layoutLayers } from './graph-layer-layout.js';

function svgElement(tag, attributes = {}, text) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
  if (text !== undefined) element.textContent = text;
  return element;
}

// Shared geometry keeps the homepage preview identical to the interactive graph.
const arrowheadSize = 18;
function bubbleElement(group, colors, interactive = false) {
  const name = graphModel.displayTitle(group.name);
  const element = svgElement('g', {
    class: 'cluster', 'data-group': group.key,
    ...(interactive ? { tabindex: 0, role: 'button', 'aria-label': `${name}, ${group.members.length} evidence entries` } : {})
  });
  const boundary = svgElement('circle', { r: group.radius, class: 'cluster-boundary' });
  boundary.style.fill = colors.get(group.bucket) || 'var(--muted)';
  element.append(boundary);
  const title = svgElement('text', { class: 'cluster-title', 'text-anchor': 'middle' });
  const lines = graphModel.wrapTitle(name);
  lines.forEach((line, index) => {
    title.append(svgElement('tspan', { x: 0, y: (index - (lines.length - 1) / 2) * 16 }, line));
  });
  element.append(title);
  element.append(svgElement('text', {
    class: 'cluster-count', y: lines.length * 8 + 16, 'text-anchor': 'middle'
  }, `${group.members.length} ${group.members.length === 1 ? 'entry' : 'entries'}`));
  return element;
}

function addArrowMarkers(defs, prefix) {
  for (const type of relationshipTypes) {
    const marker = svgElement('marker', {
      id: `${prefix}-${type.id}`, viewBox: '0 0 10 10', refX: 10, refY: 5,
      markerWidth: arrowheadSize, markerHeight: arrowheadSize, orient: 'auto', markerUnits: 'userSpaceOnUse'
    });
    marker.append(svgElement('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: type.color }));
    defs.append(marker);
  }
}

function arrowPath(arrow) {
  const sourceX = arrow.sourceGroup.x;
  const sourceY = arrow.sourceGroup.y;
  const targetX = arrow.targetGroup.x;
  const targetY = arrow.targetGroup.y;
  const distance = Math.max(1, Math.hypot(targetX - sourceX, targetY - sourceY));
  const unitX = (targetX - sourceX) / distance;
  const unitY = (targetY - sourceY) / distance;
  return `M ${sourceX + unitX * arrow.sourceGroup.radius} ${sourceY + unitY * arrow.sourceGroup.radius} L ${targetX - unitX * arrow.targetGroup.radius} ${targetY - unitY * arrow.targetGroup.radius}`;
}

function graphBoundsOf(extent) {
  const minimumX = Math.min(...extent.map(group => group.x - group.radius)) - 60;
  const minimumY = Math.min(...extent.map(group => group.y - group.radius)) - 60;
  return {
    x: minimumX, y: minimumY,
    width: Math.max(...extent.map(group => group.x + group.radius)) - minimumX + 60,
    height: Math.max(...extent.map(group => group.y + group.radius)) - minimumY + 60
  };
}

// Read-only homepage preview: only bubbles with recorded links and their member dots.
export function mountGraphPreview(container, { evidence, links }) {
  const layered = evidence.some(entry => Object.hasOwn(entry, 'knowledgeDomain'));
  const model = graphModel.buildGraph({ nodes: evidence, links, skipLayout: true, itemGroups: layered, buckets: buckets.map(name => ({ name })) });
  const connected = new Set(links.flatMap(link => [model.membership.get(link.source).key, model.membership.get(link.target).key]));
  if (layered) model.clusters.filter(group => group.members.some(entry => entry.knowledgeDomain)).forEach(group => connected.add(group.key));
  const groups = model.clusters.filter(group => connected.has(group.key));
  if (!groups.length) { container.textContent = 'Knowledge Graph'; return; }
  model.clusters.forEach(group => { group.visible = connected.has(group.key); });
  layoutProjects(model.clusters, model.arrows, Math.max(1, container.clientWidth / 420));
  const colors = new Map(buckets.map(name => [name, 'var(--' + name.toLowerCase() + ')']));
  colors.set('Knowledge domain', 'var(--knowledge-domain)');
  const units = groups.flatMap(group => (layered ? itemUnits(group) : group.members).map((entry, index, entries) => {
    const angle = -Math.PI / 2 + index / entries.length * Math.PI * 2;
    return { ...entry, cluster: group, x: group.x + Math.cos(angle) * group.orbit,
      y: group.y + Math.sin(angle) * group.orbit, radius: layered ? 12 : 7, visible: true };
  }));
  const { domains, edges } = layered ? knowledgeLayer(units) : { domains: [], edges: [] };
  domains.forEach(domain => { domain.visible = true; });
  if (layered) layoutLayers(groups, units, domains, model.arrows, { knowledge: true, decision: true }, Math.max(.4, container.clientWidth / 420));
  const bounds = graphBoundsOf([...groups, ...domains]);
  const svg = svgElement('svg', { viewBox: [bounds.x, bounds.y, bounds.width, bounds.height].join(' '), preserveAspectRatio: 'xMidYMid meet' });
  const defs = svgElement('defs');
  addArrowMarkers(defs, 'preview-arrow');
  svg.append(defs);
  edges.forEach(edge => svg.append(svgElement('path', { class: 'knowledge-link', d: arrowPath(edge), fill: 'none', stroke: 'var(--knowledge-domain)' })));
  groups.forEach(group => {
    const bubble = bubbleElement(group, colors);
    bubble.setAttribute('transform', `translate(${group.x} ${group.y})`);
    svg.append(bubble);
  });
  model.arrows.forEach(arrow => {
    const type = relationshipTypes.find(type => type.id === arrow.type);
    svg.append(svgElement('path', { class: 'relationship-arrow', d: arrowPath(arrow), fill: 'none', stroke: type.color,
      'stroke-dasharray': type.dash, 'marker-end': `url(#preview-arrow-${type.id})` }));
  });
  units.forEach(unit => svg.append(svgElement('circle', { class: 'preview-node', r: unit.radius,
    fill: colors.get(unit.bucket || unit.members?.[0].bucket), cx: unit.x, cy: unit.y })));
  domains.forEach(domain => {
    const bubble = bubbleElement(domain, colors);
    bubble.classList.add('domain-node', domain.kind);
    bubble.setAttribute('transform', `translate(${domain.x} ${domain.y})`);
    svg.append(bubble);
  });
  container.classList.add('graph-view');
  container.replaceChildren(svg);
}

const graphMarkup = `<section class="graph-view canvas-panel" aria-label="Evidence graph">
  <div class="graph-topbar" data-graph="topbar">
  <div class="graph-layer-controls" data-graph="layer-controls" role="group" aria-label="Graph layers" hidden>
    <button type="button" data-layer="knowledge" aria-pressed="true">Knowledge domains</button>
    <button type="button" data-layer="decision" aria-pressed="true">Decision chain</button>
  </div>
  <label class="connection-toggle graph-scope"><span>Direct links</span><input data-graph="connection-scope" type="checkbox" role="switch" aria-label="Entire decision chain" /><span class="switch-track" aria-hidden="true"></span><span>Entire decision chain</span></label>
  <div class="graph-search" data-graph="search-slot"></div>
  <button class="graph-fullscreen-button" type="button" data-graph="fullscreen" aria-pressed="false" aria-label="Open graph fullscreen"><svg class="expand-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/></svg><span class="close-icon" aria-hidden="true">×</span></button>
  </div>
  <p class="canvas-hint">Hover to see direct connections · Click to pin · Click blank canvas to clear</p>
  <svg data-graph="knowledge-graph" aria-label="Studio evidence graph"><defs data-graph="arrow-markers"></defs><g data-graph="world"><g data-graph="knowledge-links"></g><g data-graph="clusters"></g><g data-graph="links"></g><g data-graph="nodes"></g><g data-graph="domains"></g></g><g data-graph="floating-labels"></g></svg>
  <div data-graph="graph-tools" class="graph-tools">
    <div class="graph-navigation">
      <div class="controls" role="group" aria-label="Graph view controls"><button data-graph="fit" type="button">Fit all</button><button data-graph="minus" type="button" aria-label="Zoom out">−</button><output data-graph="zoom">100%</output><button data-graph="plus" type="button" aria-label="Zoom in">+</button></div>
      <p data-graph="edge-count" class="edge-count" aria-live="polite"></p>
    </div>
    <div class="graph-legend" role="group" aria-label="Relationship legend"><strong>Legend</strong><div data-graph="relationship-legend"></div></div>
  </div>
</section>`;

export function mountGraph(container, { evidence, links, filters, controls, drawer, chain = false, onSelect, onClear, onCount }) {
  // Evidence, shared settings and view state.
  const data = { nodes: evidence, links, skipLayout: true, itemGroups: evidence.some(entry => Object.hasOwn(entry, 'knowledgeDomain')),
    buckets: buckets.map(name => ({ name, color: 'var(--' + name.toLowerCase() + ')' })), relationshipTypes };
  const lifetime = new AbortController();
  const listen = (element, event, handler, options = {}) => element.addEventListener(event, handler, { ...options, signal: lifetime.signal });
  container.innerHTML = graphMarkup;
  const getElement = id => container.querySelector('[data-graph="' + id + '"]') || controls.querySelector('[data-graph="' + id + '"]');
  const svg = getElement('knowledge-graph');
  const world = getElement('world');
  const colors = new Map(data.buckets.map(bucket => [bucket.name, bucket.color]));
  const relationshipById = new Map(data.relationshipTypes.map(type => [type.id, type]));
  const nodes = [];
  const model = graphModel.buildGraph(data);
  const clusters = model.clusters;
  const groups = new Map(clusters.map(group => [group.key, group]));
  const arrows = model.arrows;
  const layered = evidence.some(entry => Object.hasOwn(entry, 'knowledgeDomain'));
  const layers = { knowledge: true, decision: true };
  const fileMap = new Map(evidence.map(entry => [entry.id, entry]));
  colors.set('Knowledge domain', 'var(--knowledge-domain)');
  container.classList.toggle('has-graph-layers', layered);
  getElement('layer-controls').hidden = !layered;
  const connectedGroups = new Set(data.links.flatMap(link => [model.membership.get(link.source).key, model.membership.get(link.target).key]));
  let visibleArrows = [];
  let scale = 1;
  let translateX = 0;
  let translateY = 0;
  let pointer = null;
  let selected = null;
  let hovered = null;
  let arrangementKey = '';
  let fullscreen = false;
  getElement('connection-scope').checked = chain;

  const wrapTitle = graphModel.wrapTitle;

  function registerHover(element, group) {
    element.addEventListener('pointerenter', () => {
      if (selected || pointer || !group.visible) return;
      hovered = group;
      updateArrows();
    });
    element.addEventListener('pointerleave', () => {
      if (selected || hovered !== group) return;
      hovered = null;
      updateArrows();
    });
  }

  // Each group is a bubble with its title in the centre and evidence on a ring.
  for (const cluster of clusters) {
    cluster.element = bubbleElement(cluster, colors, true);
    cluster.element.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        showSelection(cluster);
      }
    });
    getElement('clusters').append(cluster.element);
    registerHover(cluster.element, cluster);
    const members = layered ? itemUnits(cluster) : cluster.members;
    members.forEach((entry, index) => {
      const angle = -Math.PI / 2 + index / members.length * Math.PI * 2;
      const node = {
        ...entry, cluster,
        x: cluster.x + Math.cos(angle) * cluster.orbit,
        y: cluster.y + Math.sin(angle) * cluster.orbit,
        offsetX: Math.cos(angle) * cluster.orbit,
        offsetY: Math.sin(angle) * cluster.orbit
      };
      const title = graphModel.displayTitle(node.title);
      const buckets = node.buckets || [...new Set(node.members.flatMap(member => member.buckets))];
      node.bucket ||= node.members?.[0].bucket;
      node.element = svgElement('g', {
        class: 'node', tabindex: 0, role: 'button', 'data-id': node.id,
        ...(layered ? { 'data-topic': node.key } : {}),
        'aria-label': `${title}, ${buckets.join(', ')}${layered ? `, ${node.members.length} files` : ''}`
      });
      node.element.append(svgElement('title', {}, `${title}\n${buckets.join(', ')}`));
      const circle = svgElement('circle', { r: layered ? 12 : 7, fill: colors.get(node.bucket) || 'var(--muted)' });
      node.element.append(circle);
      if (layered && node.members.length > 1) node.element.append(svgElement('text', { class: 'item-file-count', y: 3 }, node.members.length));
      const label = svgElement('text', { y: 24, class: 'member-label' });
      wrapTitle(title).forEach((line, index) => {
        label.append(svgElement('tspan', { x: 0, dy: index ? 15 : 0 }, line));
      });
      node.element.append(label);
      node.element.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          showSelection(cluster, node);
        }
      });
      getElement('nodes').append(node.element);
      registerHover(node.element, layered ? node : cluster);
      nodes.push(node);
    });
  }
  const nodeMap = new Map(nodes.flatMap(node => (layered ? node.members : [node]).map(entry => [entry.id, node])));
  const unitMap = new Map(nodes.map(node => [node.key, node]));
  const { domains, edges: domainEdges } = layered ? knowledgeLayer(nodes) : { domains: [], edges: [] };
  for (const domain of domains) {
    domain.element = bubbleElement(domain, colors, true);
    domain.element.classList.add('domain-node');
    domain.element.classList.add(domain.kind);
    groups.set(domain.key, domain);
    getElement('domains').append(domain.element);
    registerHover(domain.element, domain);
    listen(domain.element, 'keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); showSelection(domain); }
    });
  }
  for (const edge of domainEdges) {
    edge.element = svgElement('path', { class: 'knowledge-link', fill: 'none', stroke: 'var(--knowledge-domain)',
      'data-source': edge.sourceGroup.key, 'data-target': edge.targetGroup.key });
    getElement('knowledge-links').append(edge.element);
  }

  function graphBounds() {
    const shown = [...clusters.filter(group => !layered || layers.decision), ...domains, ...(layered ? nodes : [])].filter(group => group.visible);
    return graphBoundsOf(shown.length ? shown : clusters);
  }

  function drawBubbles() {
    clusters.forEach(group => {
      group.element.setAttribute('transform', `translate(${group.x} ${group.y})`);
      group.element.querySelector('circle').setAttribute('r', group.radius);
    });
    domains.filter(group => group.visible).forEach(group => group.element.setAttribute('transform', `translate(${group.x} ${group.y})`));
    for (const node of nodes) {
      const anchor = layered ? node.layoutAnchor : node.cluster;
      if (anchor) {
        node.x = anchor.x + node.offsetX;
        node.y = anchor.y + node.offsetY;
      }
      node.element.setAttribute('transform', `translate(${node.x} ${node.y})`);
    }
    updateArrows();
    drawLabels();
  }

  // Directed arrows use the workbook's types and point from source to target.
  addArrowMarkers(getElement('arrow-markers'), 'arrow');
  for (const type of data.relationshipTypes) {
    const legend = document.createElement('div');
    legend.className = 'relationship-key';
    if (layered) legend.dataset.layer = 'decision';
    const line = document.createElement('span');
    line.style.borderTopColor = type.color;
    line.style.borderTopStyle = type.dash ? (type.id === 'evaluates' ? 'dotted' : 'dashed') : 'solid';
    const label = document.createElement('span');
    label.textContent = `${type.label} · ${type.meaning}`;
    legend.append(line, label);
    getElement('relationship-legend').append(legend);
  }
  if (layered) {
    const legend = document.createElement('div');
    legend.className = 'relationship-key';
    legend.dataset.layer = 'knowledge';
    const line = document.createElement('span');
    line.style.borderTopColor = 'var(--knowledge-domain)';
    line.style.borderTopStyle = 'solid';
    legend.append(line, document.createTextNode('Knowledge domain · Topic connection'));
    getElement('relationship-legend').append(legend);
  }
  for (const arrow of arrows) {
    const type = relationshipById.get(arrow.type);
    if (!type) throw new Error('Unknown relationship type.');
    arrow.element = svgElement('path', {
      class: 'relationship-arrow', fill: 'none', stroke: type.color,
      'stroke-dasharray': type.dash, 'marker-end': `url(#arrow-${type.id})`,
      'data-source': arrow.source, 'data-target': arrow.target, 'data-type': type.id
    });
    arrow.element.append(svgElement('title', {}, `${graphModel.displayTitle(arrow.sourceGroup.name)} → ${type.label.toLowerCase()} → ${graphModel.displayTitle(arrow.targetGroup.name)} (${arrow.evidenceLinks.length} evidence links)`));
    getElement('links').append(arrow.element);
  }

  function drawArrows() {
    for (const arrow of visibleArrows) {
      arrow.element.setAttribute('d', arrowPath(arrow));
    }
    domainEdges.filter(edge => edge.sourceGroup.visible && edge.targetGroup.visible).forEach(edge => edge.element.setAttribute('d', arrowPath(edge)));
  }

  function updateArrows() {
    const focus = selected || hovered;
    container.classList.toggle('has-graph-focus', Boolean(focus));
    const active = arrows.filter(arrow => arrow.sourceGroup.visible && arrow.targetGroup.visible);
    const wholeChain = getElement('connection-scope').checked;
    container.querySelector('.canvas-hint').textContent = layered && ['domain', 'subdomain'].includes(focus?.kind)
      ? 'Direct knowledge connections · Click to pin · Click blank canvas to clear'
      : `Hover to ${wholeChain ? 'trace the entire decision chain' : 'see direct connections'} · Click to pin · Click blank canvas to clear`;
    const trace = wholeChain ? graphModel.decisionChain : graphModel.directConnections;
    const connections = focus ? trace(active, focus.key) : null;
    const highlight = layered ? layerHighlight(focus, nodes, active, domainEdges, layers, wholeChain) : null;
    let highlighted = 0;
    visibleArrows = arrows.filter(arrow => {
      const visible = (!layered || layers.decision) && arrow.sourceGroup.visible && arrow.targetGroup.visible;
      arrow.element.style.display = visible ? '' : 'none';
      const related = layered ? !highlight || highlight.decisions.has(arrow) : !connections || connections.arrows.has(arrow);
      arrow.element.classList.toggle('unrelated', !related);
      if (visible && related) highlighted++;
      return visible;
    });
    clusters.forEach(group => {
      group.element.classList.toggle('unrelated', layered ? Boolean(highlight && !highlight.groups.has(group.key)) : Boolean(connections && !connections.groups.has(group.key)));
      group.element.classList.toggle('previewed', !selected && hovered === group);
    });
    nodes.forEach(node => node.element.classList.toggle('unrelated', layered ? Boolean(highlight && !highlight.items.has(node.key)) : Boolean(connections && !connections.groups.has(node.cluster.key))));
    domains.forEach(domain => {
      domain.element.classList.toggle('unrelated', Boolean(highlight && !highlight.domains.has(domain.key)));
      domain.element.classList.toggle('previewed', !selected && hovered === domain);
    });
    container.querySelectorAll('.domain-label').forEach(label => label.classList.toggle('unrelated', Boolean(highlight && !highlight.domains.has(label.dataset.group))));
    domainEdges.forEach(edge => {
      edge.element.style.display = edge.sourceGroup.visible && edge.targetGroup.visible ? '' : 'none';
      edge.element.classList.toggle('unrelated', Boolean(highlight && !highlight.knowledge.has(edge)));
    });
    if (layered) container.querySelectorAll('.relationship-key[data-layer]').forEach(key => { key.hidden = !layers[key.dataset.layer]; });
    const mode = focus ? (wholeChain ? 'entire decision chain' : 'direct connections') : 'all connections';
    getElement('edge-count').textContent = `${highlighted} of ${arrows.length} group arrows · ${mode}`;
    drawArrows();
  }

  // View navigation and metadata filters.
  function transform() {
    world.setAttribute('transform', `translate(${translateX} ${translateY}) scale(${scale})`);
    getElement('zoom').value = `${Math.round(scale * 100)}%`;
    drawLabels();
  }

  // Labels stay in screen coordinates so main domains and project clouds remain readable.
  function drawLabels() {
    const target = getElement('floating-labels');
    target.replaceChildren();
    const width = svg.clientWidth;
    const top = getElement('topbar').offsetHeight + 50;
    const bottom = svg.clientHeight - getElement('graph-tools').offsetHeight - 25;
    const size = parseFloat(getComputedStyle(svg).getPropertyValue('--graph-caption-size'));
    const projectGroups = new Map();
    clusters.filter(group => group.visible).forEach(group => {
      const name = group.members[0].projects[0];
      if (!projectGroups.has(name)) projectGroups.set(name, []);
      projectGroups.get(name).push(group);
    });
    const projectRegions = [...projectGroups].map(([name, groups]) => ({ name, ...graphBoundsOf(groups) }));
    const labels = layered && layers.knowledge ? domains.filter(domain => domain.kind === 'domain' && domain.visible)
      .map(domain => ({ text: domain.name, x: domain.x, y: domain.y, group: domain }))
      : layers.decision ? projectRegions.map(region => ({ text: region.name.replace(/ [–—] \d{4}$/, ''), x: region.x + region.width / 2, y: region.y + region.height / 2 })) : [];
    const placed = [];
    for (const label of labels) {
      const x = label.x * scale + translateX;
      const y = label.y * scale + translateY;
      const lines = wrapTitle(label.text, width < 600 ? 19 : 23);
      const boxWidth = Math.min(width - 16, Math.max(...lines.map(line => line.length)) * size * .54 + 14);
      const boxHeight = lines.length * (size + 2) + 10;
      let box;
      for (let step = 0; step < 180; step++) {
        const angle = step * 2.4;
        const radius = 30 + Math.sqrt(step) * 24;
        const candidate = { x: Math.max(8, Math.min(width - boxWidth - 8, x + Math.cos(angle) * radius - boxWidth / 2)),
          y: Math.max(top, Math.min(bottom - boxHeight, y + Math.sin(angle) * radius - boxHeight / 2)), width: boxWidth, height: boxHeight };
        box = candidate;
        if (!placed.some(other => candidate.x < other.x + other.width + 8 && candidate.x + candidate.width + 8 > other.x && candidate.y < other.y + other.height + 8 && candidate.y + candidate.height + 8 > other.y)) break;
      }
      placed.push(box);
      const group = svgElement('g', { class: `floating-label${label.group ? ' domain-label' : ' project-label'}`, ...(label.group ? { 'data-group': label.group.key } : {}) });
      group.append(svgElement('path', { d: `M ${x} ${y} L ${box.x + box.width / 2} ${box.y + box.height / 2}`, class: 'label-leader' }));
      const text = svgElement('text', { x: box.x + box.width / 2, y: box.y + size + 3, 'text-anchor': 'middle', 'font-size': size });
      lines.forEach((line, index) => text.append(svgElement('tspan', { x: box.x + box.width / 2, dy: index ? size + 2 : 0 }, line)));
      group.append(text);
      if (label.group) {
        group.classList.toggle('unrelated', label.group.element.classList.contains('unrelated'));
        registerHover(group, label.group);
      }
      target.append(group);
    }
  }

  function focusBox(box) {
    const rect = svg.getBoundingClientRect();
    const top = getElement('topbar').offsetHeight + 65;
    const height = rect.height - top - getElement('graph-tools').offsetHeight - 20;
    scale = Math.max(0.01, Math.min(1.15, (rect.width - 90) / box.width, height / box.height));
    translateX = (rect.width - box.width * scale) / 2 - box.x * scale;
    translateY = top + (height - box.height * scale) / 2 - box.y * scale;
    transform();
  }

  function fit() {
    focusBox(graphBounds());
  }

  function zoomBy(factor, centerX = svg.clientWidth / 2, centerY = svg.clientHeight / 2) {
    const next = Math.max(0.01, Math.min(2.5, scale * factor));
    translateX = centerX - (centerX - translateX) * next / scale;
    translateY = centerY - (centerY - translateY) * next / scale;
    scale = next;
    transform();
  }

  function filter() {
    const matching = new Set(filterEvidence(evidence, filters).map(node => node.id));
    let count = 0;
    nodes.forEach(node => {
      const hasDomain = layered && layers.knowledge && node.members.some(entry => entry.knowledgeDomain);
      const showGroup = hasDomain || connectedGroups.has(node.cluster.key) || (layered && !layers.knowledge && !layers.decision);
      node.visible = showGroup && (layered ? node.members.some(entry => matching.has(entry.id)) : matching.has(node.id));
      node.element.style.display = node.visible ? '' : 'none';
      node.element.classList.toggle('dim', !node.visible);
      node.element.setAttribute('tabindex', node.visible ? '0' : '-1');
      if (node.visible) count += layered ? node.members.filter(entry => matching.has(entry.id)).length : 1;
    });
    clusters.forEach(cluster => {
      cluster.visible = nodes.some(node => node.cluster === cluster && node.visible);
      cluster.element.style.display = cluster.visible && (!layered || layers.decision) ? '' : 'none';
      cluster.element.classList.toggle('dim', !cluster.visible);
      cluster.element.setAttribute('tabindex', cluster.visible ? '0' : '-1');
    });
    [...domains].reverse().forEach(domain => {
      domain.visible = layers.knowledge && domain.topics.some(node => node.visible);
      domain.element.style.display = domain.visible ? '' : 'none';
      domain.element.setAttribute('tabindex', domain.visible ? '0' : '-1');
    });
    onCount(count);
    if (hovered && !hovered.visible) hovered = null;
    if (selected && !selected.visible) clearSelection();
    arrange();
  }

  // Repack the visible projects when filters or the canvas dimensions change.
  function arrange() {
    const aspect = Math.max(.4, svg.clientWidth / Math.max(100, svg.clientHeight - 130));
    const preferredProjects = filters.include.filter(tag => / – \d{4}$/.test(tag));
    const key = `${Math.round(aspect * 100)}:${getElement('topbar').offsetHeight}:${layers.knowledge}:${layers.decision}:${preferredProjects.join('|')}:${nodes.filter(node => node.visible).map(node => node.key || node.id).join('|')}`;
    if (key === arrangementKey) { updateArrows(); return; }
    arrangementKey = key;
    if (layered) layoutLayers(clusters, nodes, domains, arrows, layers, aspect, preferredProjects);
    else layoutProjects(clusters, arrows, aspect, preferredProjects);
    container.querySelector('.canvas-hint').style.top = `${getElement('topbar').offsetHeight + 24}px`;
    drawBubbles();
    fit();
  }

  // Group details keep file identities available without drawing file-level arrows.
  function focusGroup(group) {
    const margin = group.radius + 60;
    focusBox({ x: group.x - margin, y: group.y - margin, width: margin * 2 + 360, height: margin * 2 });
  }

  function showSelection(group, node = null, entry = null) {
    selected?.element.classList.remove('selected');
    selected = layered && node ? node : group;
    hovered = null;
    selected.element.classList.add('selected');
    if (layered && node) {
      const exact = entry || (node.members.length === 1 ? node.members[0] : null);
      onSelect(exact ? group : { ...node, name: node.title }, exact, []);
    } else onSelect(group, node, arrows);
    // Linked files can be inspected even when they fall outside the active filters.
    updateArrows();
  }

  function clearSelection(notify = true) {
    selected?.element.classList.remove('selected');
    selected = null;
    hovered = null;
    updateArrows();
    if (notify) onClear();
  }

  listen(document, 'pointerdown', event => {
    if (!selected) return;
    const interactiveAreas = [svg, drawer, controls, getElement('graph-tools'), getElement('topbar')];
    if (!interactiveAreas.some(element => element.contains(event.target))) clearSelection();
  });
  getElement('connection-scope').onchange = updateArrows;
  function exitFullscreen() {
    fullscreen = false;
    document.body.classList.remove('graph-fullscreen');
    getElement('fullscreen').setAttribute('aria-pressed', 'false');
    getElement('fullscreen').setAttribute('aria-label', 'Open graph fullscreen');
    getElement('fullscreen').focus({ preventScroll: true });
  }
  listen(getElement('fullscreen'), 'click', () => {
    if (fullscreen) exitFullscreen();
    else {
      fullscreen = true;
      document.body.classList.add('graph-fullscreen');
      getElement('fullscreen').setAttribute('aria-pressed', 'true');
      getElement('fullscreen').setAttribute('aria-label', 'Close graph fullscreen');
    }
  });
  listen(getElement('layer-controls'), 'click', event => {
    const button = event.target.closest('[data-layer]');
    if (!button) return;
    layers[button.dataset.layer] = !layers[button.dataset.layer];
    button.setAttribute('aria-pressed', String(layers[button.dataset.layer]));
    if ((['domain', 'subdomain'].includes(selected?.kind) && !layers.knowledge)
      || (selected && !selected.kind && !layers.decision)) clearSelection();
    filter();
  });

  // Pointer navigation and movement keep arrow endpoints attached to their nodes.
  svg.addEventListener('wheel', event => {
    event.preventDefault();
    const rect = svg.getBoundingClientRect();
    zoomBy(Math.exp(-event.deltaY * 0.0015), event.clientX - rect.left, event.clientY - rect.top);
  }, { passive: false });
  svg.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    const target = event.target.closest('.node');
    const bubble = event.target.closest('.cluster, .domain-label');
    pointer = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      startX: event.clientX, startY: event.clientY,
      node: target ? nodeMap.get(target.dataset.id) : null,
      group: target ? (nodeMap.get(target.dataset.id).layoutAnchor || (layered ? nodeMap.get(target.dataset.id) : nodeMap.get(target.dataset.id).cluster)) : bubble ? groups.get(bubble.dataset.group) : null, moved: false
    };
    svg.setPointerCapture(event.pointerId);
    svg.classList.add('dragging');
  });
  svg.addEventListener('pointermove', event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    pointer.moved ||= Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > 4;
    if (pointer.group) {
      pointer.group.x += dx / scale;
      pointer.group.y += dy / scale;
      drawBubbles();
    } else {
      translateX += dx;
      translateY += dy;
      transform();
    }
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  });
  svg.addEventListener('pointerup', event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    if (!pointer.moved) {
      if (!pointer.group) clearSelection();
      else if (pointer.group.visible) showSelection(pointer.node?.cluster || pointer.group, pointer.node);
    }
    pointer = null;
    svg.classList.remove('dragging');
  });
  svg.addEventListener('pointercancel', () => {
    pointer = null;
    svg.classList.remove('dragging');
  });
  getElement('fit').onclick = fit;
  getElement('plus').onclick = () => zoomBy(1.3);
  getElement('minus').onclick = () => zoomBy(1 / 1.3);

  // Mount once; filters preserve positions, selection, pan and zoom.
  filter();
  drawBubbles();
  fit();
  let viewportKey = `${innerWidth}:${innerHeight}:${fullscreen}`;
  let barHeight = getElement('topbar').offsetHeight;
  const observer = new ResizeObserver(() => {
    if (pointer) return;
    const nextKey = `${innerWidth}:${innerHeight}:${fullscreen}`;
    const nextHeight = getElement('topbar').offsetHeight;
    container.querySelector('.canvas-hint').style.top = `${nextHeight + 24}px`;
    if (nextKey !== viewportKey) { viewportKey = nextKey; arrangementKey = ''; arrange(); }
    else {
      // Opening/closing the drawer must not consume the visitor's zoom. Escape/Fit
      // remains the explicit way back to the full graph after inspecting a file.
      drawLabels();
      if (nextHeight > barHeight && drawer.hidden) fit();
    }
    barHeight = nextHeight;
  });
  observer.observe(svg);
  observer.observe(getElement('topbar'));
  return {
    select(id, focus = false) {
      const node = nodeMap.get(id);
      const unit = node || unitMap.get(id);
      const group = unit?.cluster || groups.get(id);
      if (!group) return false;
      showSelection(group, unit || null, node ? fileMap.get(id) : null);
      if (focus && group.visible) focusGroup(layered && !layers.decision && unit ? unit : group);
      return true;
    },
    clear: clearSelection,
    fit,
    get fullscreen() { return fullscreen; },
    exitFullscreen,
    update(nextFilters) { filters = nextFilters; filter(); },
    destroy() {
      lifetime.abort();
      observer.disconnect();
      document.body.classList.remove('graph-fullscreen');
      getElement('connection-scope').onchange = null;
      container.replaceChildren();
    }
  };
}
