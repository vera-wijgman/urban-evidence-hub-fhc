import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { configureStudios, projects, students, tagGroups, tutors } from '../js/content.js';
import { prepareEvidence, studentName } from '../js/studios.js';
import { frameworkEntries } from '../js/graph-data.js';
import { toolCatalogue, youtubeEmbed } from '../js/tools.js';
const data = JSON.parse(fs.readFileSync(new URL('../data/evidence.json', import.meta.url)));
configureStudios(prepareEvidence(data.items));

test('tool catalogue retains actual evidence identities and separates the notebook from runnable apps', () => {
  const tools = toolCatalogue(frameworkEntries(data.items));
  assert.equal(tools.length, 7);
  assert.equal(new Set(tools.map(tool => tool.id)).size, 7);
  assert.equal(tools.filter(tool => tool.notebook).length, 1);
  const notebook = tools.find(tool => tool.notebook);
  assert.equal(notebook.evidenceId, 'UEH-0419');
  assert.match(notebook.url, /health-simulation-tool-final.ipynb$/);
  for (const tool of tools) assert.ok(tool.project && tool.image && tool.tags.length);
});

test('Health Islands maps launch the repository copies while keeping evidence identities', () => {
  const tools = toolCatalogue(frameworkEntries(data.items));
  for (const id of ['health-island-planner', 'daily-routine-simulator', 'intervention-prioritizer']) {
    const tool = tools.find(tool => tool.id === id);
    assert.equal(tool.url, `tools/${id}/index.html`);
    assert.ok(tool.evidenceId);
    const source = fs.readFileSync(new URL(`../student-tools/${id}/index.html`, import.meta.url), 'utf8');
    assert.match(source, /\.\.\/shared\/leaflet\/leaflet.js/);
    assert.doesNotMatch(source, /<(?:script|link)\b[^>]*(?:src|href)=["']https?:/);
  }
});

test('project films use validated YouTube IDs with muted autoplay', () => {
  for (const project of projects) {
    const url = new URL(youtubeEmbed(project.youtubeId));
    assert.equal(url.host, 'www.youtube-nocookie.com');
    assert.equal(url.searchParams.get('mute'), '1');
    assert.equal(url.searchParams.get('autoplay'), '1');
  }
  assert.equal(youtubeEmbed('https://example.org/anything'), '');
});

test('anonymous authors are last across filters, people and project teams', () => {
  assert.equal(tagGroups.Author.at(-1), 'Anonymous student 1');
  assert.equal(students.at(-1).title, 'Anonymous student 1');
  for (const project of projects) {
    const names = project.members.map(studentName);
    if (names.includes('Anonymous student 1')) assert.equal(names.at(-1), 'Anonymous student 1');
  }
  assert.deepEqual(tutors.map(person => person.title), ['Cem Ataman', 'Diana Carrillo Silva']);
});
