import assert from 'node:assert/strict';
import test from 'node:test';
import model from '../js/graph-model.js';
import { layoutProjects } from '../js/graph-layout.js';
import { filterEvidence, readFilters } from '../js/evidence.js';
import { prepareEvidence, projectLabel } from '../js/studios.js';
import { configureStudios, projects, students } from '../js/content.js';

test('full chains follow both directions without adding sibling branches or looping', () => {
  const arrows = [{ source: 'A', target: 'B' }, { source: 'B', target: 'C' },
    { source: 'C', target: 'D' }, { source: 'A', target: 'Sibling' }, { source: 'D', target: 'C' }];
  assert.deepEqual([...model.directConnections(arrows, 'B').groups].sort(), ['A', 'B', 'C']);
  assert.deepEqual([...model.decisionChain(arrows, 'B').groups].sort(), ['A', 'B', 'C', 'D']);
  assert.equal(model.decisionChain(arrows, 'B').arrows.size, 4);
});

test('project regions stay separate and hidden projects take no layout space', () => {
  const nodes = [2026, 2027, 2028].flatMap(year => ['a', 'b'].map(name => ({
    id: `${year}-${name}`, title: name, group: name, projects: [`Same project — ${year}`], bucket: 'Design',
  })));
  const links = [2026, 2027, 2028].map(year => ({ source: `${year}-a`, target: `${year}-b`, type: 'informs' }));
  const graph = model.buildGraph({ nodes, links });
  graph.clusters.forEach(group => { group.visible = true; });
  const regions = layoutProjects(graph.clusters, graph.arrows, 2);
  assert.equal(regions.length, 3);
  for (let i = 0; i < regions.length; i++) for (const other of regions.slice(i + 1)) {
    const region = regions[i];
    assert.ok(region.x + region.width <= other.x || other.x + other.width <= region.x
      || region.y + region.height <= other.y || other.y + other.height <= region.y);
  }
  graph.clusters.forEach(group => { group.visible = group.members[0].projects[0].endsWith('2027'); });
  const single = layoutProjects(graph.clusters, graph.arrows, .8);
  assert.equal(single.length, 1);
  assert.equal(single[0].name, 'Same project — 2027');
});

test('studio and project filters combine across years, and legacy author links remain usable', () => {
  const items = ['First — 2026', 'Second — 2026', 'First — 2027'].map((project, index) => ({
    id: index, title: 'Evidence', bucket: 'Research', tags: [project, `Studio ${project.slice(-4)}`, 'Anonymous student 1'], files: [],
  }));
  assert.deepEqual(filterEvidence(items, readFilters(new URLSearchParams({ include: 'Studio 2026' }))).map(item => item.id), [0, 1]);
  const params = new URLSearchParams();
  params.append('include', 'Studio 2027');
  params.append('include', 'First — 2027');
  assert.deepEqual(filterEvidence(items, readFilters(params)).map(item => item.id), [2]);
  assert.equal(filterEvidence(items, readFilters(new URLSearchParams({ include: 'Lara' }))).length, 3);
});

test('legacy project labels use each file studio year and preserve the anonymous student name', () => {
  const items = [{ tags: ['Group 1: Responsive Neighbourhood', 'Lara'], files: [{ framework: {
    studioYear: 2027, projects: ['Group 1: Responsive Neighbourhood'], authors: ['Lara'], tags: ['Lara'],
  } }] }];
  const prepared = prepareEvidence(items)[0];
  assert.deepEqual(prepared.files[0].framework.projects, ['Responsive Neighbourhood – 2027']);
  assert.deepEqual(prepared.files[0].framework.authors, ['Anonymous student 1']);
  assert.ok(prepared.tags.includes('Studio 2027'));
});

test('new studio years create separate projects and retain exact author tags behind first names', () => {
  const items = [2026, 2027].map((year, index) => ({ tags: [], files: [{ fileName: `${year}.png`, framework: {
    studioYear: year, projects: [`New project — ${year}`], authors: [index ? 'Alex Jones' : 'Alex Smith'], tags: [],
  } }] }));
  configureStudios(prepareEvidence(items));
  assert.deepEqual(projects.map(project => project.tag), ['New project – 2026', 'New project – 2027']);
  assert.equal(new Set(projects.map(project => project.id)).size, 2);
  assert.deepEqual(students.map(student => student.title), ['Alex', 'Alex']);
  assert.deepEqual(students.map(student => student.evidenceTag), ['Alex Smith', 'Alex Jones']);
  assert.equal(new Set(students.map(student => student.id)).size, 2);
});

test('short project dashes keep existing filter URLs and snapshot labels compatible', () => {
  assert.equal(projectLabel('Health Islands — 2026', 2027), 'Health Islands – 2027');
  assert.equal(projectLabel('Health Islands – 2026', 2027), 'Health Islands – 2027');
  const filters = readFilters(new URLSearchParams({ include: 'Health Islands — 2026' }));
  assert.deepEqual(filters.include, ['Health Islands – 2026']);
  assert.equal(filterEvidence([{ title: 'Map', bucket: 'Design', tags: ['Health Islands — 2026'], files: [] }], filters).length, 1);
});
