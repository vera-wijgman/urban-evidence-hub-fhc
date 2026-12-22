import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import graphModel from '../js/graph-model.js';
import { frameworkEntries } from '../js/graph-data.js';
import { itemUnits, knowledgeLayer, layerHighlight } from '../js/graph-layers.js';
import { layoutLayers } from '../js/graph-layer-layout.js';

const source = JSON.parse(fs.readFileSync(new URL('../outputs/domain-framework-2026-12-16/evidence.json', import.meta.url)));
function fixture() {
  const entries = frameworkEntries(source.items);
  const model = graphModel.buildGraph({ nodes: entries, links: source.fileLinks, itemGroups: true });
  model.clusters.forEach(group => { group.visible = true; });
  const nodes = model.clusters.flatMap(itemUnits);
  nodes.forEach(node => { node.visible = true; });
  const knowledge = knowledgeLayer(nodes);
  knowledge.domains.forEach(domain => { domain.visible = true; });
  return { ...model, nodes, ...knowledge };
}
function area(nodes) {
  return (Math.max(...nodes.map(node => node.x + node.radius)) - Math.min(...nodes.map(node => node.x - node.radius)))
    * (Math.max(...nodes.map(node => node.y + node.radius)) - Math.min(...nodes.map(node => node.y - node.radius)));
}

test('every assigned file follows the overview hierarchy without changing files or decision links', () => {
  const graph = fixture();
  const parents = new Map(source.knowledgeDomains.flatMap(domain => domain.subdomains.map(name => [name, domain.name])));
  assert.equal(parents.size, 29);
  assert.equal(graph.domains.filter(domain => domain.kind === 'domain').length, 6);
  assert.equal(graph.domains.filter(domain => domain.kind === 'subdomain').length, 29);
  for (const entry of frameworkEntries(source.items)) {
    if (entry.knowledgeSubdomain) assert.equal(parents.get(entry.knowledgeSubdomain), entry.knowledgeDomain);
    else assert.equal(entry.title, 'Topics research');
  }
  const before = JSON.parse(fs.readFileSync(new URL('../outputs/group-restructuring-proposal-2026-12-15/evidence.json', import.meta.url)));
  assert.deepEqual(source.fileLinks, before.fileLinks);
  assert.deepEqual(frameworkEntries(source.items).map(entry => [entry.id, entry.title, entry.group, entry.file.fileUrl]),
    frameworkEntries(before.items).map(entry => [entry.id, entry.title, entry.group, entry.file.fileUrl]));
});

test('main domains highlight direct subdomains; subdomains highlight their parent and direct items', () => {
  const graph = fixture();
  const main = graph.domains.find(domain => domain.kind === 'domain');
  const layers = { knowledge: true, decision: true };
  const highlight = focus => layerHighlight(focus, graph.nodes, graph.arrows, graph.edges, layers, true);
  const mainFocus = highlight(main);
  assert.equal(mainFocus.items.size, 0);
  assert.equal(mainFocus.decisions.size, 0);
  assert.deepEqual(mainFocus.domains, new Set([main.key, ...main.topics.map(topic => topic.key)]));
  const sub = main.topics[0];
  assert.deepEqual(highlight(sub).items, new Set(sub.topics.map(topic => topic.key)));
  const item = sub.topics[0];
  assert.ok(highlight(item).domains.has(main.key));
  assert.ok(highlight(item).domains.has(sub.key));
});

test('layer changes reflow and compact the canvas with nonoverlapping knowledge bubbles', () => {
  const graph = fixture();
  const run = layers => layoutLayers(graph.clusters, graph.nodes, graph.domains, graph.arrows, layers, 2);
  run({ knowledge: true, decision: true });
  const bothArea = area([...graph.clusters, ...graph.domains, ...graph.nodes]);
  const initial = graph.nodes.map(node => [node.x, node.y]);
  assert.ok(new Set(graph.domains.filter(domain => domain.kind === 'domain').map(domain => Math.round(domain.y))).size > 1);
  const obstacles = [...graph.clusters, ...graph.domains];
  for (const domain of graph.domains) for (const other of obstacles) {
    if (other !== domain) assert.ok(Math.hypot(domain.x - other.x, domain.y - other.y) >= domain.radius + other.radius,
      `${domain.name} overlaps ${other.name}`);
  }
  run({ knowledge: true, decision: false });
  assert.ok(area([...graph.nodes, ...graph.domains]) < bothArea);
  assert.notDeepEqual(graph.nodes.map(node => [node.x, node.y]), initial);
  for (let index = 0; index < graph.nodes.length; index++) for (const other of [...graph.nodes.slice(index + 1), ...graph.domains]) {
    const node = graph.nodes[index];
    assert.ok(Math.hypot(node.x - other.x, node.y - other.y) + .1 >= node.radius + other.radius, `${node.title} overlaps ${other.name || other.title}`);
  }
  run({ knowledge: false, decision: false });
  assert.ok(area(graph.nodes) < bothArea / 2);
  run({ knowledge: true, decision: true });
  assert.deepEqual(graph.nodes.map(node => [node.x, node.y]), initial);
});
