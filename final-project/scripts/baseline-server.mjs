import http from 'node:http';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const port = 4329;
const outDir = path.join(root, 'baseline', 'styles');
await mkdir(outDir, { recursive: true });

http
  .createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'content-type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    if (req.method === 'OPTIONS') {
      res.writeHead(204).end();
      return;
    }
    if (req.url === '/capture-styles.js') {
      const src = await readFile(path.join(root, 'scripts', 'capture-styles.js'), 'utf8');
      res.setHeader('Content-Type', 'text/javascript');
      res.writeHead(200).end(src);
      return;
    }
    if (req.method === 'POST' && req.url?.startsWith('/save/')) {
      const name = path.basename(decodeURIComponent(req.url.slice(6)));
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = Buffer.concat(chunks).toString('utf8');
      await writeFile(path.join(outDir, name), body);
      res.setHeader('Content-Type', 'application/json');
      res.writeHead(200).end(JSON.stringify({ name, bytes: Buffer.byteLength(body) }));
      return;
    }
    res.writeHead(404).end('not found');
  })
  .listen(port, '127.0.0.1', () => console.log(`baseline server on http://127.0.0.1:${port}`));
