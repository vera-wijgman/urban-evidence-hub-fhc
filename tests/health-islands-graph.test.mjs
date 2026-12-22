import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

// Test the local prototype without introducing browser or layout dependencies.
const directory = new URL('../prototypes/health-islands-graph/', import.meta.url);
function load(context, name) {
  vm.runInContext(fs.readFileSync(new URL(name, directory), 'utf8'), context);
}
function modelContext() {
  const context = vm.createContext({ window: {} });
  load(context, 'data.js');
  load(context, 'tag-groups.js');
  load(context, 'graph-model.js');
  return context;
}

test('current batch keeps evidence groups and applies the corrected relationships', () => {
  const context = modelContext();
  const data = context.window.HEALTH_ISLANDS_DATA;
  const model = context.HealthIslandsGraphModel.buildGraph(data);
  assert.equal(model.clusters.length, 296);
  assert.equal(model.arrows.length, 48);
  assert.equal(model.clusters.reduce((sum, group) => sum + group.members.length, 0), 660);
  assert.equal(model.arrows.reduce((sum, arrow) => sum + arrow.evidenceLinks.length, 0), data.links.length);
  assert.equal(model.clusters.find(group => group.name === 'Opportunities: city, district and neighbourhood').members.length, 3);
  assert.equal(model.clusters.find(group => group.name === 'Conclusions: city, district and neighbourhood').members.length, 3);
  assert(model.clusters.find(group => group.name === 'Health simulation tool').members.some(member => member.title === 'Simulation tool data flow.pdf'));
  assert(model.clusters.filter(group => !group.named).every(group => group.members.length === 1));
  const rivm = model.clusters.find(group => group.key === 'UEH-0556');
  assert.equal(rivm.name, 'RIVM indicators affected');
  assert.equal(rivm.named, false);
  assert.equal(rivm.members[0].title, 'RIVM indicators affected.jpg');
  const individualIds = new Set(data.nodes.filter(node => node.group.startsWith('Individual design')).map(node => node.id));
  const visionIds = new Set(data.nodes.filter(node => node.group === 'Design vision map').map(node => node.id));
  const designLinks = data.links.filter(link => individualIds.has(link.source));
  const integration = data.nodes.find(node => node.title === 'Integration.xlsx');
  assert.equal(designLinks.length, 70);
  assert(designLinks.every(link => link.type === 'informs' && link.target === integration.id));
  assert.equal(integration.informs.length, visionIds.size);
  assert(integration.informs.every(id => visionIds.has(id)));
  assert(data.nodes.slice(239).every(node => !node.informs.length && !node.supports.length && !node.evaluates.length));
  assert(data.nodes.some(node => node.authors.includes('Daniel') && node.projects.includes('Group 2: Living Superblocks')));
  assert(data.nodes.some(node => node.authors.includes('Niels') && node.projects.includes('Group 1: Responsive Neighbourhood')));
  assert.equal(model.clusters.find(group => group.name === 'Master plan').members.length, 4);
  assert.equal(model.clusters.find(group => group.name === 'WellWay Health Interface').members.length, 6);
  assert(data.relationshipTypes.every(type => type.color === '#909090'));
  assert(data.links.filter(link => link.source === 'UEH-0423').every(link => link.type === 'informs'));
  const master = model.clusters.find(group => group.name === 'Master plan');
  const neighbours = group => model.arrows.filter(arrow => arrow.target === group.key).map(arrow => `${arrow.source}|${arrow.type}`).sort();
  for (const name of ['Atmospheres health island', 'Health island Pearsonhof plan']) {
    assert.deepEqual(neighbours(model.clusters.find(group => group.name === name)), neighbours(master));
  }
});

test('bubble labels omit file extensions without removing ordinary dotted text', () => {
  const context = modelContext();
  const label = context.HealthIslandsGraphModel.displayTitle;
  for (const extension of ['pdf', 'png', 'jpg', 'xlsx', 'pptx', 'docx', 'SVG']) {
    assert.equal(label(`Example.${extension}`), 'Example');
  }
  assert.equal(label('Studio.2026'), 'Studio.2026');
});

test('new spoken connections replace the two superseded paths with their intended directions', () => {
  const context = modelContext();
  const model = context.HealthIslandsGraphModel.buildGraph(context.window.HEALTH_ISLANDS_DATA);
  const has = (source, target, type = 'informs') => model.arrows.some(arrow =>
    arrow.sourceGroup.name === source && arrow.targetGroup.name === target && arrow.type === type);
  for (const name of ['Individual design Vera - Promotion', 'Individual design Cas - Protection', 'Individual design Milana - Facilitation']) {
    assert(has(name, 'Integration'));
    assert(!has(name, 'Design vision map'));
    assert(has('Prioritized intervention locations', name));
  }
  assert(has('Integration', 'Design vision map'));
  assert(has('timeline', 'Wijkgedachte', 'supports'));
  assert(has('Wijkgedachte', 'Conclusions: city, district and neighbourhood'));
  assert(has('Wijkgedachte', 'Opportunities: city, district and neighbourhood'));
  assert(has('Opportunities: city, district and neighbourhood', 'Conclusion maps'));
  assert(has('Conclusion diagrams', 'Conclusion maps', 'supports'));
  assert(!has('Conclusion maps', 'Conclusion diagrams'));
  assert(has('Impact-effort matrices per health domain', 'Prioritized intervention locations'));
  assert(has('Prioritized intervention locations', 'Waterfront scenarios per health domain'));
  assert(has('Design vision map', 'Resident scenarios'));
  assert(has('WellWay Health Interface', 'Resident scenarios'));
  assert(!has('Resident scenarios', 'Design vision map', 'supports'));
});

test('different projects can reuse a bubble title without merging their evidence', () => {
  const context = modelContext();
  const model = context.HealthIslandsGraphModel.buildGraph({
    nodes: [
      { id: 'A', title: 'A', group: 'Master plan', projects: ['One'] },
      { id: 'B', title: 'B', group: 'Master plan', projects: ['Two'] }
    ], links: []
  });
  assert.equal(model.clusters.length, 2);
  assert.notEqual(model.membership.get('A'), model.membership.get('B'));
});

test('decision chains follow predecessors and successors without highlighting sibling branches', () => {
  const context = modelContext();
  const arrows = [
    { source: 'A', target: 'B' }, { source: 'B', target: 'C' },
    { source: 'A', target: 'Sibling' }, { source: 'Elsewhere', target: 'Other' }
  ];
  const chain = context.HealthIslandsGraphModel.decisionChain(arrows, 'B');
  assert.deepEqual([...chain.groups].sort(), ['A', 'B', 'C']);
  assert.equal(chain.arrows.size, 2);
  arrows.push({ source: 'C', target: 'B' });
  assert.equal(context.HealthIslandsGraphModel.decisionChain(arrows, 'B').groups.size, 3);
});

test('different relationship types and reverse directions do not disappear during grouping', () => {
  const context = modelContext();
  const data = {
    nodes: [{ id: 'A', title: 'A', group: 'One' }, { id: 'B', title: 'B', group: 'One' }, { id: 'C', title: 'C', group: 'Two' }],
    links: [
      { source: 'A', target: 'C', type: 'informs' },
      { source: 'B', target: 'C', type: 'informs' },
      { source: 'A', target: 'C', type: 'supports' },
      { source: 'C', target: 'A', type: 'evaluates' },
      { source: 'A', target: 'B', type: 'informs' }
    ]
  };
  const model = context.HealthIslandsGraphModel.buildGraph(data);
  assert.equal(model.arrows.length, 3);
  assert.equal(model.arrows.find(arrow => arrow.type === 'informs').evidenceLinks.length, 2);
  assert.equal(model.arrows.find(arrow => arrow.type === 'evaluates').sourceGroup.name, 'Two');
});

test('relationship layout is deterministic, keeps title clearance and avoids arrow/bubble intersections', () => {
  const context = modelContext();
  const data = context.window.HEALTH_ISLANDS_DATA;
  const model = context.HealthIslandsGraphModel.buildGraph(data);
  const second = context.HealthIslandsGraphModel.buildGraph(data);
  const neighbours = new Map(model.clusters.map(group => [group, new Set()]));
  assert.deepEqual(model.clusters.map(group => [group.key, group.x, group.y]), second.clusters.map(group => [group.key, group.x, group.y]));
  for (let left = 0; left < model.clusters.length; left++) {
    for (let right = left + 1; right < model.clusters.length; right++) {
      const a = model.clusters[left];
      const b = model.clusters[right];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      assert(distance >= a.radius + b.radius, `${a.name} overlaps ${b.name}`);
    }
  }
  for (const arrow of model.arrows) {
    const a = arrow.sourceGroup;
    const b = arrow.targetGroup;
    neighbours.get(a).add(b);
    neighbours.get(b).add(a);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    for (const group of model.clusters) {
      if (group === a || group === b) continue;
      const projection = ((group.x - a.x) * dx + (group.y - a.y) * dy) / (dx * dx + dy * dy);
      if (projection <= 0 || projection >= 1) continue;
      const clearance = Math.hypot(group.x - a.x - projection * dx, group.y - a.y - projection * dy) - group.radius;
      assert(clearance >= 20, `${arrow.source} → ${arrow.target} crosses ${group.name}`);
    }
  }
  const connected = model.clusters.filter(group => neighbours.get(group).size);
  const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) - a.radius - b.radius;
  const leafGaps = connected.filter(group => neighbours.get(group).size === 1).map(group => gap(group, [...neighbours.get(group)][0]));
  const width = Math.max(...connected.map(group => group.x + group.radius)) - Math.min(...connected.map(group => group.x - group.radius));
  const height = Math.max(...connected.map(group => group.y + group.radius)) - Math.min(...connected.map(group => group.y - group.radius));
  // The earlier layout had 3,968 units of leaf arrows and a 4.61M-unit footprint.
  // Guard the visible improvement without pinning particular bubble coordinates.
  assert(leafGaps.reduce((sum, value) => sum + value, 0) < 1200);
  assert(Math.max(...leafGaps) < 400);
  assert(model.arrows.reduce((sum, arrow) => sum + gap(arrow.sourceGroup, arrow.targetGroup), 0) < 16000);
  assert(width * height < 4000000);
  for (const group of connected) {
    for (const other of connected) {
      if (group !== other) assert(gap(group, other) >= 59.99);
    }
  }
  for (const group of model.clusters) {
    const titleHalfWidth = Math.max(...group.titleLines.map(line => line.length)) * 3.6;
    const titleBottom = group.titleLines.length * 8 + 18;
    assert(group.orbit - Math.hypot(titleHalfWidth, titleBottom) >= 13);
    if (group.members.length > 1) assert(2 * group.orbit * Math.sin(Math.PI / group.members.length) >= 17);
  }
});

test('bubble color follows the member majority, with palette order resolving ties', () => {
  const context = modelContext();
  const model = context.HealthIslandsGraphModel.buildGraph({
    buckets: [{ name: 'Analysis' }, { name: 'Design' }],
    nodes: [
      { id: 'A', group: 'Majority', bucket: 'Analysis' },
      { id: 'B', group: 'Majority', bucket: 'Design' },
      { id: 'C', group: 'Majority', bucket: 'Design' },
      { id: 'D', group: 'Tie', bucket: 'Design' },
      { id: 'E', group: 'Tie', bucket: 'Analysis' }
    ],
    links: []
  });
  assert.equal(model.clusters.find(group => group.name === 'Majority').bucket, 'Design');
  assert.equal(model.clusters.find(group => group.name === 'Tie').bucket, 'Analysis');
});

// Minimal DOM records the actual renderer's elements and event handlers.
class Element {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.attributes = {};
    this.events = {};
    this.style = {};
    this.dataset = {};
    this.value = '';
    this.checked = false;
    this.clientWidth = 1200;
    this.clientHeight = 800;
    this.classes = new Set();
    this.classList = {
      add: name => this.classes.add(name),
      remove: name => this.classes.delete(name),
      toggle: (name, force) => (force ?? !this.classes.has(name)) ? this.classes.add(name) : this.classes.delete(name)
    };
  }
  setAttribute(name, value) {
    this.attributes[name] = value;
    if (name === 'class') this.classes = new Set(value.split(' '));
    if (name.startsWith('data-')) this.dataset[name.slice(5)] = value;
  }
  append(...children) { this.children.push(...children); children.forEach(child => { child.parent = this; }); }
  replaceChildren(...children) { this.children = []; this.append(...children); }
  addEventListener(name, callback) { this.events[name] = callback; }
  getBoundingClientRect() { return { width: 1200, height: 800, left: 0, top: 0 }; }
  setPointerCapture() {}
  getAttribute(name) { return this.attributes[name]; }
  contains(target) { return this === target || this.children.some(child => child.contains(target)); }
  closest(selector) {
    if (this.classes.has(selector.slice(1))) return this;
    return this.parent?.closest(selector) || null;
  }
}

test('renderer draws only group arrows and moves an entire ring with its bubble', () => {
  const elements = new Map();
  const context = modelContext();
  const documentEvents = {};
  const document = {
    addEventListener: (name, listener) => { documentEvents[name] = listener; },
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, new Element(id));
      return elements.get(id);
    },
    createElement: tag => new Element(tag),
    createElementNS: (_, tag) => new Element(tag),
    querySelectorAll: selector => [...elements.values()].flatMap(element => element.children).filter(element => element.className === selector.slice(1))
  };
  Object.assign(context, { document, ResizeObserver: class { observe() {} } });
  load(context, 'app.js');
  const graph = context.window.healthIslandsGraph;
  const get = id => elements.get(id);
  assert.equal(get('links').children.length, 48);
  assert.equal(get('nodes').children.length, 660);
  assert.equal(get('clusters').children.length, 296);
  assert.equal(graph.arrows.filter(arrow => arrow.element.style.display === '').length, 48);
  for (const node of graph.nodes.filter(node => node.cluster.named)) {
    assert(Math.abs(Math.hypot(node.offsetX, node.offsetY) - node.cluster.orbit) < 0.001);
  }
  const group = graph.clusters.find(group => group.name === 'Atmospheres before and after');
  group.element.events.pointerenter();
  assert.equal(graph.arrows.filter(arrow => !arrow.element.classes.has('unrelated')).length, 3);
  assert.equal(graph.clusters.filter(cluster => cluster.element.classes.has('selected')).length, 0);
  assert.equal(graph.clusters.filter(cluster => cluster.element.classes.has('previewed')).length, 1);
  assert(group.element.classes.has('previewed'));
  group.element.events.pointerleave();
  assert.equal(graph.clusters.filter(cluster => cluster.element.classes.has('previewed')).length, 0);
  assert.equal(graph.arrows.filter(arrow => !arrow.element.classes.has('unrelated')).length, 48);
  group.element.events.keydown({ key: 'Enter', preventDefault() {} });
  assert.equal(get('detail-title').textContent, group.name);
  group.element.events.pointerleave();
  assert.equal(graph.arrows.filter(arrow => !arrow.element.classes.has('unrelated')).length, 3);
  assert.equal(graph.clusters.filter(cluster => cluster.element.classes.has('selected')).length, 1);
  assert.equal(get('detail-preview').hidden, true);
  assert.equal(get('tags-section').hidden, true);
  assert.equal(get('detail-tags').children.length, 0);
  assert.equal(get('metadata-section').hidden, true);
  const memberList = get('detail-links').children[0].children[1];
  assert.equal(memberList.children.length, group.members.length);
  assert(memberList.children.every(button => button.children.length === 1));
  assert.equal(memberList.children[0].children[0].textContent, context.HealthIslandsGraphModel.displayTitle(group.members[0].title));
  assert(get('detail-links').children.slice(1).every(section => !section.children[0].textContent.includes('(0)')));
  const member = graph.nodes.find(node => node.cluster === group);
  const oldX = group.x;
  const oldMemberX = member.x;
  const arrow = graph.arrows.find(arrow => arrow.source === group.key);
  const oldPath = arrow.element.attributes.d;
  assert(oldPath.includes(' L '));
  assert(!oldPath.includes(' Q '));
  const coordinates = oldPath.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/g).map(Number);
  assert(Math.abs(Math.hypot(coordinates[0] - arrow.sourceGroup.x, coordinates[1] - arrow.sourceGroup.y) - arrow.sourceGroup.radius) < 0.0001);
  assert(Math.abs(Math.hypot(coordinates[2] - arrow.targetGroup.x, coordinates[3] - arrow.targetGroup.y) - arrow.targetGroup.radius) < 0.0001);
  assert.equal(get('arrow-markers').children[0].attributes.refX, 10);
  assert.equal(get('arrow-markers').children[0].attributes.markerWidth, 18);
  assert.equal(get('arrow-markers').children[0].attributes.markerHeight, 18);
  assert.equal(arrow.element.attributes.stroke, '#909090');
  get('knowledge-graph').events.pointerdown({ button: 0, target: group.element, pointerId: 1, clientX: 0, clientY: 0 });
  get('knowledge-graph').events.pointermove({ pointerId: 1, clientX: 35, clientY: 20 });
  get('knowledge-graph').events.pointerup({ pointerId: 1 });
  assert(group.x > oldX);
  assert(Math.abs((member.x - oldMemberX) - (group.x - oldX)) < 0.001);
  assert.notEqual(arrow.element.attributes.d, oldPath);
  member.element.events.keydown({ key: 'Enter', preventDefault() {} });
  assert.equal(get('detail-context').textContent, 'Evidence details');
  assert.equal(get('detail-title').textContent, context.HealthIslandsGraphModel.displayTitle(member.title));
  assert.deepEqual(get('detail-metadata').children.map(row => row.children[0].textContent), ['Bucket', 'Project', 'Evidence group', 'Content type', 'Source']);
  assert.equal(get('tags-section').hidden, false);
  assert.equal(get('metadata-section').hidden, false);
  assert.equal(get('detail-preview').hidden, false);
  assert(get('detail-preview').children.some(element => element.tag === 'img'));
  assert.deepEqual(get('detail-tags').children.map(element => element.textContent), [...member.tags]);
  const sections = get('detail-links').children;
  const outgoing = context.window.HEALTH_ISLANDS_DATA.links.filter(link => link.source === member.id);
  const incoming = context.window.HEALTH_ISLANDS_DATA.links.filter(link => link.target === member.id);
  const expectedHeadings = [
    ['Informs', outgoing.filter(link => link.type === 'informs').length],
    ['Supports', outgoing.filter(link => link.type === 'supports').length],
    ['Evaluates', outgoing.filter(link => link.type === 'evaluates').length],
    ['Informed by', incoming.filter(link => link.type === 'informs').length],
    ['Supported by', incoming.filter(link => link.type === 'supports').length],
    ['Evaluated by', incoming.filter(link => link.type === 'evaluates').length]
  ].filter(([, count]) => count).map(([label, count]) => `${label} (${count})`);
  assert.deepEqual(sections.map(section => section.children[0].textContent), expectedHeadings);
  const evaluationSection = sections.find(section => section.children[0].textContent.startsWith('Evaluates'));
  const firstTarget = evaluationSection.children[1].children[0];
  const target = graph.nodes.find(node => node.id === outgoing.find(link => link.type === 'evaluates').target);
  assert.equal(firstTarget.children.length, 1);
  assert.equal(firstTarget.children[0].textContent, context.HealthIslandsGraphModel.displayTitle(target.title));
  firstTarget.onclick();
  assert.equal(get('detail-title').textContent, context.HealthIslandsGraphModel.displayTitle(target.title));
  member.element.events.keydown({ key: 'Enter', preventDefault() {} });
  const unconnected = graph.clusters.find(cluster => !graph.arrows.some(arrow => arrow.source === cluster.key || arrow.target === cluster.key));
  unconnected.element.events.pointerenter();
  assert.equal(get('detail-title').textContent, context.HealthIslandsGraphModel.displayTitle(member.title));
  get('knowledge-graph').events.pointerdown({ button: 0, target: unconnected.element, pointerId: 2, clientX: 0, clientY: 0 });
  get('knowledge-graph').events.pointerup({ pointerId: 2 });
  assert.equal(get('detail').hidden, true);
  assert.equal(graph.clusters.filter(cluster => cluster.element.classes.has('selected')).length, 0);
  group.element.events.keydown({ key: 'Enter', preventDefault() {} });
  get('knowledge-graph').events.pointerdown({ button: 0, target: get('knowledge-graph'), pointerId: 3, clientX: 0, clientY: 0 });
  get('knowledge-graph').events.pointerup({ pointerId: 3 });
  assert.equal(get('detail').hidden, true);
  group.element.events.keydown({ key: 'Enter', preventDefault() {} });
  documentEvents.pointerdown({ target: get('reset-filters') });
  assert.equal(get('detail').hidden, true);
  get('show-unconnected').checked = false;
  get('show-unconnected').onchange();
  assert.equal(unconnected.element.style.display, 'none');
  assert(graph.nodes.filter(node => node.cluster === unconnected).every(node => node.element.style.display === 'none'));
  assert.equal(group.element.style.display, '');
  assert.equal(graph.arrows.filter(arrow => arrow.element.style.display === '').length, 48);
  get('show-unconnected').checked = true;
  get('show-unconnected').onchange();
  assert.equal(unconnected.element.style.display, '');
  unconnected.element.events.keydown({ key: 'Enter', preventDefault() {} });
  assert.equal(get('tags-section').hidden, true);
  assert.equal(get('detail-tags').children.length, 0);
  assert.equal(get('detail-links').children.length, 1);
  const unlinkedMember = graph.nodes.find(node => node.cluster === unconnected);
  unlinkedMember.element.events.keydown({ key: 'Enter', preventDefault() {} });
  assert.equal(get('detail-links').children.length, 0);
  assert.equal(get('metadata-section').hidden, false);
  assert.equal(get('tags-section').hidden, false);
  get('close').onclick();
  const checkboxes = get('tag-controls').children.flatMap(section => section.children.slice(1).map(label => label.children[2]));
  assert(checkboxes.length > 40);
  assert(checkboxes.every(checkbox => !checkbox.checked));
  assert.equal(get('tag-nodes').children.length, 0);
  const morphology = checkboxes.find(checkbox => checkbox.dataset.tag === 'Morphology');
  morphology.checked = true;
  morphology.events.change();
  const relatedGroups = new Set(graph.nodes.filter(node => node.tags.includes('Morphology')).map(node => node.cluster.key));
  assert.equal(get('tag-nodes').children.length, 1);
  assert.equal(get('tag-nodes').children[0].dataset.tag, 'Morphology');
  assert.equal(get('tag-links').children.length, relatedGroups.size);
  assert(get('tag-links').children.every(line => relatedGroups.has(line.dataset.group)));
  assert.equal(get('count').textContent, '660 of 660 entries');
  assert.equal(get('links').children.length, 48);
  get('search').value = 'UEH-0400';
  get('search').oninput();
  assert.equal(get('tag-links').children.length, graph.nodes.find(node => node.id === 'UEH-0400').tags.includes('Morphology') ? 1 : 0);
  get('reset-filters').onclick();
  assert(checkboxes.every(checkbox => !checkbox.checked));
  assert.equal(get('tag-nodes').children.length, 0);
  assert.equal(get('tag-links').children.length, 0);
  get('search').value = 'UEH-0400';
  get('search').oninput();
  assert.equal(get('count').textContent, '1 of 660 entries');
  assert.equal(graph.arrows.filter(arrow => arrow.element.style.display === '').length, 0);
});

test('prototype shares the website theme, has a lower-left legend and no show-all-arrow control', () => {
  const html = fs.readFileSync(new URL('index.html', directory), 'utf8');
  assert(html.includes('href="../../assets/theme.css"'));
  assert(html.includes('href="../../styles.css"'));
  assert(html.includes('class="site-header"'));
  assert(html.includes('class="hub-header"'));
  assert(!html.includes('id="all-arrows"'));
  assert(!html.includes('id="groups"'));
  assert(html.includes('id="tag-controls"'));
  assert(html.indexOf('id="relationship-legend"') > html.indexOf('id="graph-tools"'));
  const css = fs.readFileSync(new URL('styles.css', directory), 'utf8');
  assert(css.includes('--graph-faded-arrow: .16'));
});

test('tag nodes connect only exact visible metadata and stay outside evidence bubbles', () => {
  const context = modelContext();
  const clusters = [
    { key: 'A', x: 0, y: 0, radius: 100 },
    { key: 'B', x: 250, y: 0, radius: 100 }
  ];
  const nodes = [
    { visible: true, cluster: clusters[0], tags: ['Morphology', 'Map'] },
    { visible: true, cluster: clusters[0], tags: ['Morphology'] },
    { visible: false, cluster: clusters[1], tags: ['Morphology'] },
    { visible: true, cluster: clusters[1], tags: ['Demographics'] }
  ];
  const arrows = [{ sourceGroup: clusters[0], targetGroup: clusters[1] }];
  const tags = context.HealthIslandsGraphModel.buildTagOverlay(clusters, nodes, new Set(['Morphology', 'Map', 'Unused']), arrows);
  assert.equal(tags.length, 2);
  assert.equal(tags[0].members.length, 2);
  assert.deepEqual([...tags[0].groups], [clusters[0]]);
  for (const tag of tags) {
    for (const other of [...clusters, ...tags]) {
      if (tag === other) continue;
      assert(Math.hypot(tag.x - other.x, tag.y - other.y) >= tag.radius + other.radius + 24);
    }
    if (tag.x > 0 && tag.x < 250) assert(Math.abs(tag.y) >= tag.radius + 20);
  }
  assert.equal(clusters[0].x, 0);
  assert.equal(clusters[1].x, 250);
});
