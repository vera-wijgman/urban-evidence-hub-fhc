(() => {
  'use strict';

  // Evidence, shared settings and view state.
  const data = window.HEALTH_ISLANDS_DATA;
  const getElement = id => document.getElementById(id);
  const svg = getElement('knowledge-graph');
  const world = getElement('world');
  const colors = new Map(data.buckets.map(bucket => [bucket.name, bucket.color]));
  const relationshipTypes = new Map(data.relationshipTypes.map(type => [type.id, type]));
  const arrowheadSize = 18;
  const activeBuckets = new Set(colors.keys());
  const activeTags = new Set();
  const tagCheckboxes = [];
  const nodes = [];
  const model = HealthIslandsGraphModel.buildGraph(data);
  const clusters = model.clusters;
  const groups = new Map(clusters.map(group => [group.key, group]));
  const arrows = model.arrows;
  const connectedGroups = new Set(data.links.flatMap(link => [model.membership.get(link.source).key, model.membership.get(link.target).key]));
  let visibleArrows = [];
  let scale = 1;
  let translateX = 0;
  let translateY = 0;
  let query = '';
  let pointer = null;
  let selected = null;
  let hovered = null;
  let tagNodes = [];

  function svgElement(tag, attributes = {}, text) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
    if (text !== undefined) element.textContent = text;
    return element;
  }

  const wrapTitle = HealthIslandsGraphModel.wrapTitle;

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
    cluster.element = svgElement('g', {
      class: 'cluster', 'data-group': cluster.key, tabindex: 0, role: 'button',
      'aria-label': `${cluster.name}, ${cluster.members.length} evidence entries`
    });
    const boundary = svgElement('circle', { r: cluster.radius, class: 'cluster-boundary' });
    boundary.style.fill = colors.get(cluster.bucket) || '#9aa39c';
    cluster.element.append(boundary);
    const title = svgElement('text', { class: 'cluster-title', 'text-anchor': 'middle' });
    const lines = cluster.titleLines;
    lines.forEach((line, index) => {
      title.append(svgElement('tspan', { x: 0, y: (index - (lines.length - 1) / 2) * 16 }, line));
    });
    cluster.element.append(title);
    cluster.element.append(svgElement('text', {
      class: 'cluster-count', y: lines.length * 8 + 16, 'text-anchor': 'middle'
    }, `${cluster.members.length} ${cluster.members.length === 1 ? 'entry' : 'entries'}`));
    cluster.element.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        showSelection(cluster);
      }
    });
    getElement('clusters').append(cluster.element);
    registerHover(cluster.element, cluster);
    cluster.members.forEach((entry, index) => {
      const angle = -Math.PI / 2 + index / cluster.members.length * Math.PI * 2;
      const node = {
        ...entry, cluster,
        offsetX: Math.cos(angle) * cluster.orbit,
        offsetY: Math.sin(angle) * cluster.orbit
      };
      node.element = svgElement('g', {
        class: 'node', tabindex: 0, role: 'button', 'data-id': node.id,
        'aria-label': `${node.title}, ${node.buckets.join(', ')}`
      });
      node.element.append(svgElement('title', {}, `${node.title}\n${node.buckets.join(', ')}`));
      const circle = svgElement('circle', { r: 7, fill: colors.get(node.bucket) || '#9aa39c' });
      node.element.append(circle);
      const label = svgElement('text', { y: 24, class: 'member-label' });
      wrapTitle(HealthIslandsGraphModel.displayTitle(node.title)).forEach((line, index) => {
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
      registerHover(node.element, cluster);
      nodes.push(node);
    });
  }
  const nodeMap = new Map(nodes.map(node => [node.id, node]));

  function graphBounds() {
    const shown = clusters.filter(group => group.visible);
    const extent = [...(shown.length ? shown : clusters), ...tagNodes];
    const minimumX = Math.min(...extent.map(group => group.x - group.radius)) - 60;
    const minimumY = Math.min(...extent.map(group => group.y - group.radius)) - 60;
    return {
      x: minimumX, y: minimumY,
      width: Math.max(...extent.map(group => group.x + group.radius)) - minimumX + 60,
      height: Math.max(...extent.map(group => group.y + group.radius)) - minimumY + 60
    };
  }

  function drawBubbles() {
    clusters.forEach(group => group.element.setAttribute('transform', `translate(${group.x} ${group.y})`));
    for (const node of nodes) {
      node.x = node.cluster.x + node.offsetX;
      node.y = node.cluster.y + node.offsetY;
      node.element.setAttribute('transform', `translate(${node.x} ${node.y})`);
    }
    renderTags();
    updateArrows();
  }

  // Directed arrows use the workbook's types and point from source to target.
  for (const type of data.relationshipTypes) {
    const marker = svgElement('marker', {
      id: `arrow-${type.id}`, viewBox: '0 0 10 10', refX: 10, refY: 5,
      markerWidth: arrowheadSize, markerHeight: arrowheadSize, orient: 'auto', markerUnits: 'userSpaceOnUse'
    });
    marker.append(svgElement('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: type.color }));
    getElement('arrow-markers').append(marker);
    const legend = document.createElement('div');
    legend.className = 'relationship-key';
    const line = document.createElement('span');
    line.style.borderTopColor = type.color;
    line.style.borderTopStyle = type.dash ? (type.id === 'evaluates' ? 'dotted' : 'dashed') : 'solid';
    const label = document.createElement('span');
    label.textContent = `${type.label} · ${type.meaning}`;
    legend.append(line, label);
    getElement('relationship-legend').append(legend);
  }
  const tagLegend = document.createElement('div');
  tagLegend.className = 'relationship-key';
  const tagLine = document.createElement('span');
  tagLine.style.borderTopStyle = 'dotted';
  tagLine.style.borderTopColor = 'var(--muted)';
  const tagLabel = document.createElement('span');
  tagLabel.textContent = 'Tag membership · no relationship type';
  tagLegend.append(tagLine, tagLabel);
  getElement('relationship-legend').append(tagLegend);
  for (const arrow of arrows) {
    const type = relationshipTypes.get(arrow.type);
    if (!type) throw new Error('Unknown relationship type.');
    arrow.element = svgElement('path', {
      class: 'relationship-arrow', fill: 'none', stroke: type.color,
      'stroke-dasharray': type.dash, 'marker-end': `url(#arrow-${type.id})`,
      'data-source': arrow.source, 'data-target': arrow.target, 'data-type': type.id
    });
    arrow.element.append(svgElement('title', {}, `${arrow.sourceGroup.name} → ${type.label.toLowerCase()} → ${arrow.targetGroup.name} (${arrow.evidenceLinks.length} evidence links)`));
    getElement('links').append(arrow.element);
  }

  function drawArrows() {
    for (const arrow of visibleArrows) {
      const sourceX = arrow.sourceGroup.x;
      const sourceY = arrow.sourceGroup.y;
      const targetX = arrow.targetGroup.x;
      const targetY = arrow.targetGroup.y;
      const distance = Math.max(1, Math.hypot(targetX - sourceX, targetY - sourceY));
      const unitX = (targetX - sourceX) / distance;
      const unitY = (targetY - sourceY) / distance;
      arrow.element.setAttribute('d', `M ${sourceX + unitX * arrow.sourceGroup.radius} ${sourceY + unitY * arrow.sourceGroup.radius} L ${targetX - unitX * arrow.targetGroup.radius} ${targetY - unitY * arrow.targetGroup.radius}`);
    }
  }

  function updateArrows() {
    const focus = selected || hovered;
    const chain = focus ? HealthIslandsGraphModel.decisionChain(arrows, focus.key) : null;
    let highlighted = 0;
    visibleArrows = arrows.filter(arrow => {
      const visible = arrow.sourceGroup.visible && arrow.targetGroup.visible;
      arrow.element.style.display = visible ? '' : 'none';
      arrow.element.classList.toggle('unrelated', Boolean(chain && !chain.arrows.has(arrow)));
      if (visible && (!chain || chain.arrows.has(arrow))) highlighted++;
      return visible;
    });
    clusters.forEach(group => {
      group.element.classList.toggle('unrelated', Boolean(chain && !chain.groups.has(group.key)));
      group.element.classList.toggle('previewed', !selected && hovered === group);
    });
    nodes.forEach(node => node.element.classList.toggle('unrelated', Boolean(chain && !chain.groups.has(node.cluster.key))));
    tagNodes.forEach(tag => {
      tag.element.classList.toggle('unrelated', Boolean(chain && !tag.groups.some(group => chain.groups.has(group.key))));
      tag.lines.forEach(({ element, group }) => element.classList.toggle('unrelated', Boolean(chain && !chain.groups.has(group.key))));
    });
    const mode = selected ? 'pinned chain' : hovered ? 'chain preview' : 'all connections';
    getElement('edge-count').textContent = `${highlighted} of ${arrows.length} group arrows · ${mode}`;
    drawArrows();
  }

  // View navigation and metadata filters.
  function transform() {
    world.setAttribute('transform', `translate(${translateX} ${translateY}) scale(${scale})`);
    getElement('zoom').value = `${Math.round(scale * 100)}%`;
  }

  function focusBox(box) {
    const rect = svg.getBoundingClientRect();
    scale = Math.max(0.08, Math.min(1.15, (rect.width - 90) / box.width, (rect.height - 145) / box.height));
    translateX = (rect.width - box.width * scale) / 2 - box.x * scale;
    translateY = (rect.height - box.height * scale) / 2 - box.y * scale + 15;
    transform();
  }

  function fit() {
    focusBox(graphBounds());
    getElement('view-title').textContent = 'Evidence groups';
  }

  function zoomBy(factor, centerX = svg.clientWidth / 2, centerY = svg.clientHeight / 2) {
    const next = Math.max(0.07, Math.min(2.5, scale * factor));
    translateX = centerX - (centerX - translateX) * next / scale;
    translateY = centerY - (centerY - translateY) * next / scale;
    scale = next;
    transform();
  }

  function matchesFilters(node) {
    const searchable = [node.title, node.group, node.id, ...node.authors, ...(node.tags || [])].join(' ').toLowerCase();
    return node.buckets.some(bucket => activeBuckets.has(bucket)) && (!query || searchable.includes(query));
  }

  function filter() {
    let count = 0;
    nodes.forEach(node => {
      const showGroup = getElement('show-unconnected').checked || connectedGroups.has(node.cluster.key);
      node.visible = showGroup && matchesFilters(node);
      node.element.style.display = showGroup ? '' : 'none';
      node.element.classList.toggle('dim', !node.visible);
      node.element.setAttribute('tabindex', node.visible ? '0' : '-1');
      if (node.visible) count++;
    });
    clusters.forEach(cluster => {
      const showGroup = getElement('show-unconnected').checked || connectedGroups.has(cluster.key);
      cluster.visible = nodes.some(node => node.cluster === cluster && node.visible);
      cluster.element.style.display = showGroup ? '' : 'none';
      cluster.element.classList.toggle('dim', !cluster.visible);
      cluster.element.setAttribute('tabindex', cluster.visible ? '0' : '-1');
    });
    getElement('count').textContent = `${count} of ${nodes.length} entries`;
    renderTags();
    if (hovered && !hovered.visible) hovered = null;
    if (selected && !selected.visible) clearSelection();
    updateArrows();
  }

  for (const bucket of data.buckets) {
    const label = document.createElement('label');
    label.className = 'bucket';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = true;
    checkbox.setAttribute('aria-label', bucket.name);
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) activeBuckets.add(bucket.name);
      else activeBuckets.delete(bucket.name);
      filter();
    });
    const dot = document.createElement('i');
    dot.className = 'swatch';
    dot.style.background = bucket.color;
    const name = document.createElement('span');
    name.textContent = bucket.name;
    const count = document.createElement('span');
    count.className = 'number';
    count.textContent = data.nodes.filter(node => node.buckets.includes(bucket.name)).length;
    label.append(dot, name, count, checkbox);
    getElement('buckets').append(label);
  }

  // Reuse the site's categories; keep all tag checkboxes off until requested.
  const tagGroups = window.HEALTH_ISLANDS_TAG_GROUPS;
  const knownTags = new Set(Object.values(tagGroups).flat());
  const extraTags = [...new Set(nodes.flatMap(node => node.tags || []))].filter(tag => !knownTags.has(tag) && !colors.has(tag));
  const categories = [['Bucket tags', [...colors.keys()]], ...Object.entries(tagGroups), ...(extraTags.length ? [['Other tags', extraTags]] : [])];
  for (const [category, tags] of categories) {
    const section = document.createElement('details');
    section.className = 'filter-group';
    section.open = category === 'Urban categories';
    const summary = document.createElement('summary');
    summary.textContent = category;
    const indicator = document.createElement('span');
    indicator.className = 'group-indicator';
    indicator.textContent = '+';
    summary.append(indicator);
    section.append(summary);
    for (const tag of tags) {
      const count = nodes.filter(node => (node.tags || []).includes(tag)).length;
      const label = document.createElement('label');
      label.className = 'tag-checkbox';
      const name = document.createElement('span');
      name.textContent = tag.replace(/^Group \d: /, '');
      const total = document.createElement('small');
      total.textContent = count;
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = false;
      checkbox.disabled = count === 0;
      checkbox.setAttribute('aria-label', `Show ${tag} in graph`);
      checkbox.dataset.tag = tag;
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) activeTags.add(tag);
        else activeTags.delete(tag);
        renderTags();
        updateArrows();
        fit();
      });
      label.append(name, total, checkbox);
      section.append(label);
      tagCheckboxes.push(checkbox);
    }
    getElement('tag-controls').append(section);
  }

  function renderTags() {
    getElement('tag-links').replaceChildren();
    getElement('tag-nodes').replaceChildren();
    tagNodes = HealthIslandsGraphModel.buildTagOverlay(clusters, nodes, activeTags,
      arrows.filter(arrow => arrow.sourceGroup.visible && arrow.targetGroup.visible));
    for (const tag of tagNodes) {
      tag.element = svgElement('g', { class: 'tag-node', transform: `translate(${tag.x} ${tag.y})`, 'data-tag': tag.name });
      tag.element.append(svgElement('circle', { r: tag.radius }));
      const text = svgElement('text');
      tag.titleLines.forEach((line, index) => text.append(svgElement('tspan', { x: 0, y: (index - (tag.titleLines.length - 1) / 2) * 16 + 4 }, line)));
      tag.element.append(text);
      tag.element.append(svgElement('title', {}, `${tag.name} · ${tag.members.length} evidence entries`));
      tag.lines = tag.groups.map(group => {
        const dx = group.x - tag.x;
        const dy = group.y - tag.y;
        const distance = Math.max(1, Math.hypot(dx, dy));
        const element = svgElement('path', {
          class: 'tag-membership', fill: 'none', 'data-group': group.key, 'data-tag': tag.name,
          d: `M ${tag.x + dx / distance * tag.radius} ${tag.y + dy / distance * tag.radius} L ${group.x - dx / distance * group.radius} ${group.y - dy / distance * group.radius}`
        });
        getElement('tag-links').append(element);
        return { element, group };
      });
      getElement('tag-nodes').append(tag.element);
    }
  }

  // Preview the selected file only; group selection never shows a member's tags as its own.
  function renderPreview(node) {
    const container = getElement('detail-preview');
    container.replaceChildren();
    container.hidden = !node;
    if (!node) return;
    const preview = node.preview || { kind: 'unavailable', message: 'No preview file is available.' };
    const notice = message => {
      const paragraph = document.createElement('p');
      paragraph.textContent = message;
      container.append(paragraph);
    };
    if (preview.kind === 'image') {
      const image = document.createElement('img');
      image.className = 'file-preview';
      image.src = preview.url;
      image.alt = node.title;
      image.addEventListener('error', () => {
        image.hidden = true;
        notice('This image could not be loaded. Use Open file to view the source.');
      });
      container.append(image);
    } else if (preview.kind === 'video') {
      const video = document.createElement('video');
      video.className = 'video-preview';
      video.src = preview.url;
      video.controls = true;
      video.preload = 'metadata';
      container.append(video);
    } else if (preview.kind === 'document') {
      const frame = document.createElement('iframe');
      frame.className = 'pdf-preview';
      frame.src = preview.url;
      frame.title = node.title;
      frame.loading = 'lazy';
      if (/\.html?(?:[?#]|$)/i.test(preview.filename || '')) frame.setAttribute('sandbox', 'allow-scripts');
      container.append(frame);
    } else if (preview.kind === 'table') {
      const table = document.createElement('table');
      for (const row of preview.rows) {
        const line = document.createElement('tr');
        for (const value of row) {
          const cell = document.createElement('td');
          cell.textContent = value;
          line.append(cell);
        }
        table.append(line);
      }
      container.append(table);
    } else if (preview.kind === 'text') {
      const text = document.createElement('pre');
      text.textContent = preview.text;
      container.append(text);
    } else notice(preview.message);
    if (preview.caption) notice(preview.caption);
    if (preview.fileUrl) {
      const link = document.createElement('a');
      link.href = preview.fileUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'button secondary file-open';
      link.textContent = 'Open file ↗';
      container.append(link);
    }
  }

  // Group details keep file identities available without drawing file-level arrows.
  function focusGroup(group) {
    const margin = group.radius + 60;
    focusBox({ x: group.x - margin, y: group.y - margin, width: margin * 2 + 360, height: margin * 2 });
  }

  function showSelection(group, node = null) {
    query = '';
    getElement('search').value = '';
    getElement('global-search').value = '';
    selected?.element.classList.remove('selected');
    selected = group;
    hovered = null;
    group.element.classList.add('selected');
    getElement('detail').hidden = false;
    getElement('detail-context').textContent = node ? 'Evidence details' : 'Evidence group';
    getElement('detail-title').textContent = node ? HealthIslandsGraphModel.displayTitle(node.title) : group.name;
    getElement('detail-group').textContent = node ? group.name : `${group.members.length} evidence entries`;
    getElement('detail-description').textContent = node ? node.description || 'No description has been added yet.' : '';
    getElement('description-section').hidden = !node;
    getElement('metadata-section').hidden = !node;
    const metadata = getElement('detail-metadata');
    metadata.replaceChildren();
    if (node) {
      const fields = [
        ['Bucket', node.buckets.join(', ')],
        ['Project', (node.projects || []).map(project => project.replace(/^Group \d: /, '')).join(', ') || 'Not recorded'], ['Evidence group', group.name],
        ['Content type', (node.tags || []).filter(tag => tagGroups['Content type'].includes(tag)).join(', ') || '—'],
        ['Source', node.source || 'Not recorded']
      ];
      for (const [label, value] of fields) {
        const row = document.createElement('div');
        const term = document.createElement('dt');
        const definition = document.createElement('dd');
        term.textContent = label;
        definition.textContent = value;
        row.append(term, definition);
        metadata.append(row);
      }
    }
    renderPreview(node);
    getElement('tags-section').hidden = !node;
    getElement('detail-tags').replaceChildren();
    const tags = node ? (node.tags || [...node.buckets, ...node.authors]) : [];
    tags.forEach(tag => {
      const element = document.createElement('span');
      element.className = 'tag';
      element.textContent = tag;
      getElement('detail-tags').append(element);
    });
    const list = getElement('detail-links');
    list.replaceChildren();
    if (!node) {
      const section = detailSection(list, `Evidence in this bubble (${group.members.length})`);
      for (const member of group.members) {
        addLinkedItem(section, HealthIslandsGraphModel.displayTitle(member.title), () => showSelection(group, nodeMap.get(member.id)));
      }
    }
    const incomingLabels = { informs: 'Informed by', supports: 'Supported by', evaluates: 'Evaluated by' };
    for (const backward of [false, true]) {
      for (const type of data.relationshipTypes) {
        // Item details use that exact file's links; bubble details aggregate them.
        const matches = node
          ? data.links.filter(link => link.type === type.id && (backward ? link.target : link.source) === node.id)
            .map(link => nodeMap.get(backward ? link.source : link.target))
          : arrows.filter(arrow => arrow.type === type.id && (backward ? arrow.target : arrow.source) === group.key)
            .map(arrow => backward ? arrow.sourceGroup : arrow.targetGroup);
        if (!matches.length) continue;
        const section = detailSection(list, `${backward ? incomingLabels[type.id] : type.label} (${matches.length})`);
        for (const other of matches) {
          const otherGroup = node ? other.cluster : other;
          addLinkedItem(section, node ? HealthIslandsGraphModel.displayTitle(other.title) : other.name, () => {
            showSelection(otherGroup, node ? other : null);
            focusGroup(otherGroup);
          });
        }
      }
    }
    filter();
  }

  function detailSection(parent, title) {
    const section = document.createElement('section');
    section.className = 'detail-section';
    const heading = document.createElement('h3');
    heading.textContent = title;
    section.append(heading);
    parent.append(section);
    return section;
  }

  function addLinkedItem(section, title, onClick) {
    let items = section.items;
    if (!items) {
      items = document.createElement('div');
      items.className = 'linked-items';
      section.items = items;
      section.append(items);
    }
    const button = document.createElement('button');
    button.type = 'button';
    const name = document.createElement('strong');
    name.textContent = title;
    button.append(name);
    button.onclick = onClick;
    items.append(button);
  }

  function clearSelection() {
    getElement('detail').hidden = true;
    renderPreview(null);
    selected?.element.classList.remove('selected');
    selected = null;
    hovered = null;
    updateArrows();
  }
  getElement('close').onclick = clearSelection;
  document.addEventListener('pointerdown', event => {
    if (!selected) return;
    const interactiveAreas = [svg, getElement('detail'), getElement('tag-controls'), getElement('graph-tools')];
    if (!interactiveAreas.some(element => element.contains(event.target))) clearSelection();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') clearSelection();
  });

  function applySearch() {
    query = getElement('search').value.trim().toLowerCase();
    getElement('global-search').value = getElement('search').value;
    filter();
    if (!query) return fit();
    const matches = nodes.filter(node => node.visible);
    if (matches.length) {
      const xs = matches.map(node => node.x);
      const ys = matches.map(node => node.y);
      focusBox({
        x: Math.min(...xs) - 140, y: Math.min(...ys) - 60,
        width: Math.max(...xs) - Math.min(...xs) + 280,
        height: Math.max(...ys) - Math.min(...ys) + 180
      });
      getElement('view-title').textContent = 'Search results';
    }
  }
  getElement('search').oninput = applySearch;
  getElement('global-search').oninput = () => {
    getElement('search').value = getElement('global-search').value;
    applySearch();
  };
  for (const id of ['site-search', 'evidence-search']) {
    getElement(id).onsubmit = event => { event.preventDefault(); applySearch(); };
  }
  getElement('show-unconnected').onchange = () => { filter(); fit(); };
  getElement('reset-filters').onclick = () => {
    activeBuckets.clear();
    data.buckets.forEach(bucket => activeBuckets.add(bucket.name));
    for (const label of getElement('buckets').children) label.children[3].checked = true;
    activeTags.clear();
    tagCheckboxes.forEach(checkbox => { checkbox.checked = false; });
    getElement('show-unconnected').checked = true;
    getElement('search').value = '';
    getElement('global-search').value = '';
    query = '';
    clearSelection();
    filter();
    fit();
  };

  // Pointer navigation and movement keep arrow endpoints attached to their nodes.
  svg.addEventListener('wheel', event => {
    event.preventDefault();
    const rect = svg.getBoundingClientRect();
    zoomBy(Math.exp(-event.deltaY * 0.0015), event.clientX - rect.left, event.clientY - rect.top);
  }, { passive: false });
  svg.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    const target = event.target.closest('.node');
    const bubble = event.target.closest('.cluster');
    pointer = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      startX: event.clientX, startY: event.clientY,
      node: target ? nodeMap.get(target.dataset.id) : null,
      group: target ? nodeMap.get(target.dataset.id).cluster : bubble ? groups.get(bubble.dataset.group) : null, moved: false
    };
    pointer.dismiss = Boolean(selected && (!pointer.group || !HealthIslandsGraphModel.decisionChain(arrows, selected.key).groups.has(pointer.group.key)));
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
      if (pointer.dismiss || !pointer.group) clearSelection();
      else if (pointer.group.visible) showSelection(pointer.group, pointer.node);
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

  // Render once; only user interaction changes positions or arrow geometry.
  getElement('show-unconnected').checked = true;
  filter();
  drawBubbles();
  fit();
  function alignHubBar() {
    const link = getElement('hub-link').getBoundingClientRect();
    getElement('hub-bar').style.setProperty?.('--hub-centre', `${link.left + link.width / 2}px`);
  }
  getElement('menu-button').onclick = () => {
    const button = getElement('menu-button');
    const open = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(open));
    getElement('main-nav').classList.toggle('is-open', open);
    alignHubBar();
  };
  alignHubBar();
  new ResizeObserver(() => { if (!pointer) fit(); alignHubBar(); }).observe(svg);
  window.healthIslandsGraph = { nodes, clusters, arrows, fit };
})();
