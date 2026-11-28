import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEvent, createOrder, listEvents, StoreError } from './store.js';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const port = Number(process.env.PORT || 4173);
const allowedHosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
const allowedOrigins = new Set([...allowedHosts].map(host => `http://${host}`));
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.jpeg': 'image/jpeg',
};

function sendJson(response, status, value) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  response.end(JSON.stringify(value));
}

async function readJson(request) {
  let body = '';
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > 10_000) throw new StoreError(413, 'Data formulir terlalu besar.');
    body += chunk;
  }
  try {
    const value = JSON.parse(body || '{}');
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value;
  } catch {
    throw new StoreError(400, 'Format data tidak valid.');
  }
}

async function handleApi(request, response, url) {
  if (url.pathname === '/api/events' && request.method === 'GET') {
    return sendJson(response, 200, await listEvents());
  }
  if (url.pathname === '/api/events' && request.method === 'POST') {
    assertLocalMutation(request);
    return sendJson(response, 201, { event: await createEvent(await readJson(request)) });
  }
  if (url.pathname === '/api/orders' && request.method === 'POST') {
    assertLocalMutation(request);
    return sendJson(response, 201, await createOrder(await readJson(request)));
  }
  return sendJson(response, 404, { error: 'Endpoint tidak ditemukan.' });
}

function assertLocalMutation(request) {
  if (!allowedHosts.has(request.headers.host) || (request.headers.origin && !allowedOrigins.has(request.headers.origin))) {
    throw new StoreError(403, 'Permintaan hanya diizinkan dari situs GITO lokal.');
  }
  if (!request.headers['content-type']?.startsWith('application/json')) {
    throw new StoreError(415, 'Gunakan format JSON untuk mengirim data.');
  }
}

function isPublicFile(relativePath) {
  return relativePath === 'index.html'
    || relativePath === 'logo.jpeg'
    || relativePath === 'src/data/events.js'
    || relativePath.startsWith('src/client/');
}

async function handleStatic(request, response, pathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
  } catch {
    return sendJson(response, 400, { error: 'Alamat tidak valid.' });
  }

  const target = path.resolve(projectRoot, `.${decodedPath}`);
  const relativePath = path.relative(projectRoot, target).replaceAll(path.sep, '/');
  if (!relativePath || relativePath.startsWith('../') || !isPublicFile(relativePath)) {
    return sendJson(response, 404, { error: 'File tidak ditemukan.' });
  }

  try {
    const file = await readFile(target);
    response.writeHead(200, {
      'content-type': contentTypes[path.extname(target)] || 'application/octet-stream',
      'cache-control': 'no-cache',
      'x-content-type-options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : file);
  } catch {
    sendJson(response, 404, { error: 'File tidak ditemukan.' });
  }
}

async function handleRequest(request, response) {
  const url = new URL(request.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) return handleApi(request, response, url);
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return sendJson(response, 405, { error: 'Metode tidak didukung.' });
  }
  return handleStatic(request, response, url.pathname);
}

const server = createServer((request, response) => {
  handleRequest(request, response).catch(error => {
    if (error instanceof StoreError) return sendJson(response, error.status, { error: error.message });
    console.error(error);
    return sendJson(response, 500, { error: 'Terjadi kesalahan server.' });
  });
});

server.listen(port, '127.0.0.1', () => {
  console.log(`GITO berjalan di http://127.0.0.1:${server.address().port}`);
});
