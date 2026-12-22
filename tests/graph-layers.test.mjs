import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import graphModel from '../js/graph-model.js';
import { frameworkEntries } from '../js/graph-data.js';
import { itemUnits, knowledgeLayer, layerHighlight } from '../js/graph-layers.js';

const source = JSON.parse(fs.readFileSync(new URL('../outputs/group-restructuring-proposal-2026-12-15/evidence.json', import.meta.url)));
const entries = frameworkEntries(source.items);
const model = graphModel.buildGraph({ nodes: entries, links: source.fileLinks, itemGroups: true });
const nodes = model.clusters.flatMap(itemUnits);
nodes.forEach(node => { node.visible = true; });
const { domains, edges } = knowledgeLayer(nodes);
domains.forEach(domain => { domain.visible = true; });

test('proposal preserves exact files and relationships while adding only the workbook groupings', () => {
  assert.equal(entries.length, 660);
  assert.equal(new Set(nodes.flatMap(node => node.members.map(entry => entry.id))).size, 660);
  assert.equal(model.clusters.length, 123);
  assert.equal(nodes.length, 434);
  assert.equal(nodes.filter(node => node.members.length > 1).length, 87);
  assert.equal(source.fileLinks.length, 4222);
  assert.equal(domains.length, 6);
  assert.equal(edges.length, 433);
  assert.equal(domains.reduce((sum, domain) => sum + domain.members.length, 0), 659);
  assert.ok(entries.find(entry => entry.title === 'Topics research' && !entry.knowledgeDomain));
});

test('domain highlighting is limited to directly assigned topics and never follows decision arrows', () => {
  const domain = domains.find(domain => domain.name === 'Governance and Participation');
  const highlighted = layerHighlight(domain, nodes, model.arrows, edges, { knowledge: true, decision: true }, true);
  assert.deepEqual(highlighted.items, new Set(domain.topics.map(node => node.key)));
  assert.equal(highlighted.decisions.size, 0);
  assert.equal(highlighted.domains.size, 1);
  assert.ok([...highlighted.knowledge].every(edge => edge.sourceGroup === domain));
});

test('item focus defaults to direct decision connections and its own knowledge domain', () => {
  const node = nodes.find(node => node.cluster.name === 'Final design');
  const direct = layerHighlight(node, nodes, model.arrows, edges, { knowledge: true, decision: true }, false);
  assert.deepEqual(direct.decisions, graphModel.directConnections(model.arrows, node.cluster.key).arrows);
  assert.ok([...direct.knowledge].every(edge => edge.targetGroup === node));
  const knowledgeOnly = layerHighlight(node, nodes, model.arrows, edges, { knowledge: true, decision: false }, false);
  assert.equal(knowledgeOnly.decisions.size, 0);
  const decisionOnly = layerHighlight(node, nodes, model.arrows, edges, { knowledge: false, decision: true }, false);
  assert.equal(decisionOnly.knowledge.size, 0);
});

test('small item circles have enough ring clearance in the layered geometry', () => {
  for (const cluster of model.clusters) {
    const count = itemUnits(cluster).length;
    if (count > 1) assert.ok(2 * cluster.orbit * Math.sin(Math.PI / count) >= 24);
  }
});
