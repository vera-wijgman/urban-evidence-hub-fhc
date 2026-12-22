// Small development server for the built public site. Run npm run dev.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { parseArgs } from 'node:util';

const workspace = fileURLToPath(new URL('../', import.meta.url));
// A local graph draft can supply its own snapshot without replacing published data.
const { values } = parseArgs({ options: { evidence: { type: 'string' }, port: { type: 'string' }, root: { type: 'string' } } });
const root = path.resolve(workspace, values.root || 'dist');
const evidence = values.evidence ? path.resolve(values.evidence) : path.join(root, 'data/evidence.json');
const port = Number(values.port || process.env.PORT || 4174);
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '.mp4': 'video/mp4' };
createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = path.resolve(root, '.' + (pathname.endsWith('/') ? pathname + 'index.html' : pathname));
    if (!file.startsWith(root + path.sep)) { response.writeHead(403).end(); return; }
    const body = await readFile(pathname === '/data/evidence.json' ? evidence : file);
    response.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    response.end(body);
  } catch { response.writeHead(404).end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`Urban Evidence Hub: http://127.0.0.1:${port}`));
