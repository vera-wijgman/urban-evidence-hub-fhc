// Publish only the public site. Working documents and evidence originals stay local.
import { cp, mkdir, rm, readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';

const root = fileURLToPath(new URL('../', import.meta.url));
const { values } = parseArgs({ options: { output: { type: 'string' }, evidence: { type: 'string' } } });
const output = path.resolve(root, values.output || 'dist');
if (path.dirname(output) !== path.resolve(root) || !path.basename(output).startsWith('dist')) throw new Error('Invalid build destination');
const framework = JSON.parse(await readFile(path.join(root, 'scripts/framework-source.json'), 'utf8'));
// Every normal release reads the current workbook, including its domain overview.
// Explicit evidence snapshots remain available for isolated historical reviews.
if (!values.evidence) execFileSync(process.env.PYTHON || 'python', [path.join(root, 'scripts/import-framework.py'), '--standalone'], { cwd: root, stdio: 'inherit' });
// This destination is a fixed child of the repository, never supplied by callers.
await rm(output, { recursive: true, force: true });
await mkdir(path.join(output, 'data'), { recursive: true });
const entries = ['index.html', '_headers', 'app.js', 'styles.css', 'assets', 'js',
  'data/evidence.json'];
for (const entry of entries) await cp(path.join(root, entry), path.join(output, entry), {
  recursive: true, filter: source => source !== path.join(root, 'assets/healthy-cities.jpg'),
});
if (values.evidence) await cp(path.resolve(root, values.evidence), path.join(output, 'data/evidence.json'));
// Whitespace is useful in the source snapshot but need not travel over the network.
const evidencePath = path.join(output, 'data/evidence.json');
await writeFile(evidencePath, JSON.stringify(JSON.parse(await readFile(evidencePath, 'utf8'))));
await cp(path.join(root, framework.workbook), path.join(output, framework.download));

// Publish only runnable tool files; their source, dependencies and import notes remain in Git.
const toolsRoot = path.join(root, 'student-tools');
const pathfinder = path.join(toolsRoot, 'pathfinder');
execFileSync(process.execPath, [path.join(pathfinder, 'node_modules/vite/bin/vite.js'), 'build'], {
  cwd: pathfinder, stdio: 'inherit',
});
await mkdir(path.join(output, 'tools/who-analysis'), { recursive: true });
for (const name of await readdir(path.join(toolsRoot, 'who-analysis'))) {
  if (/\.(html|css)$/.test(name)) await cp(path.join(toolsRoot, 'who-analysis', name), path.join(output, 'tools/who-analysis', name));
}
await cp(path.join(pathfinder, 'dist'), path.join(output, 'tools/pathfinder'), { recursive: true });
const leaflet = path.join(pathfinder, 'node_modules/leaflet');
const leafletOutput = path.join(output, 'tools/who-analysis/leaflet');
await mkdir(leafletOutput);
for (const name of ['leaflet.js', 'leaflet.css', 'images']) {
  await cp(path.join(leaflet, 'dist', name), path.join(leafletOutput, name), { recursive: true });
}
await cp(path.join(leaflet, 'LICENSE'), path.join(leafletOutput, 'LICENSE'));

// Health Islands' exported map applications keep their datasets and logic intact.
// Shared, pinned libraries are packaged locally rather than requested from CDNs.
for (const name of ['health-island-planner', 'daily-routine-simulator', 'intervention-prioritizer']) {
  await cp(path.join(toolsRoot, name), path.join(output, 'tools', name), { recursive: true });
}
await cp(path.join(toolsRoot, 'shared'), path.join(output, 'tools/shared'), { recursive: true });
await cp(leafletOutput, path.join(output, 'tools/shared/leaflet'), { recursive: true });

// One content version keeps styles, modules and the evidence snapshot in sync after a release.
const modules = ['app.js', ...(await readdir(path.join(output, 'js'))).filter(name => name.endsWith('.js')).sort().map(name => `js/${name}`)];
const sources = [...modules, 'index.html', 'styles.css', 'assets/theme.css', 'assets/graph.css', 'data/evidence.json'];
const hash = createHash('sha256');
for (const file of sources) hash.update(await readFile(path.join(output, file)));
const version = hash.digest('hex').slice(0, 12);
for (const file of modules) {
  const source = await readFile(path.join(output, file), 'utf8');
  await writeFile(path.join(output, file), source.replace(/(from\s+['"])(\.[^'"]+\.js)(?:\?[^'"]*)?(['"])/g, `$1$2?v=${version}$3`));
}
const html = await readFile(path.join(output, 'index.html'), 'utf8');
await writeFile(path.join(output, 'index.html'), html.replace(/((?:href|src)="(?:app\.js|styles\.css|assets\/[^"]+\.css))"/g, `$1?v=${version}"`));
console.log(`Built the website and studio-owned tools in ${path.basename(output)}/.`);
