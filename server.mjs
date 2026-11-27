import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFile, mkdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { events } from './events.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(root, 'data');
const ordersFile = path.join(dataDir, 'orders.json');
const mime = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.jpeg':'image/jpeg','.json':'application/json; charset=utf-8'};
let writeQueue = Promise.resolve();

function json(res, status, data) {
  res.writeHead(status, {'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 10000) throw new Error('Request terlalu besar.');
  }
  return JSON.parse(body || '{}');
}

function saveOrder(order) {
  const write = writeQueue.then(async()=>{
    await mkdir(dataDir, {recursive:true});
    let orders = [];
    try { orders = JSON.parse(await readFile(ordersFile, 'utf8')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    const tempFile = `${ordersFile}.${randomBytes(6).toString('hex')}.tmp`;
    await writeFile(tempFile, JSON.stringify([order, ...orders], null, 2), {flag:'wx'});
    await rename(tempFile, ordersFile);
  });
  writeQueue = write.catch(()=>{});
  return write;
}

async function route(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/events' && req.method === 'GET') return json(res, 200, events);

  if (url.pathname === '/api/orders' && req.method === 'POST') {
    let body;
    try { body = await readBody(req); } catch (error) { return json(res, 400, {error:error.message.includes('besar') ? error.message : 'Format data tidak valid.'}); }
    const event = events.find(item => item.id === body.eventId);
    if (!event || !Array.isArray(body.items) || !body.items.length) return json(res, 400, {error:'Acara atau pilihan tiket tidak valid.'});
    const items = [];
    for (const item of body.items) {
      const ticket = event.tickets.find(option => option.name === item.name);
      const quantity = Number(item.quantity);
      if (!ticket || !Number.isInteger(quantity) || quantity < 1 || quantity > 8) return json(res, 400, {error:'Pilihan tiket tidak valid.'});
      items.push({name:ticket.name,price:ticket.price,quantity});
    }
    if (items.reduce((sum,item)=>sum+item.quantity,0) > 8) return json(res, 400, {error:'Maksimal 8 tiket per pesanan demo.'});
    const order = {id:`DEMO-${randomBytes(4).toString('hex').toUpperCase()}`,eventId:event.id,event:event.title,date:event.date,venue:event.venue,items,total:items.reduce((sum,item)=>sum+item.price*item.quantity,0),status:'demo_pending',createdAt:new Date().toISOString()};
    try { await saveOrder(order); } catch { return json(res, 500, {error:'Pesanan demo tidak dapat disimpan.'}); }
    return json(res, 201, order);
  }

  if (url.pathname.startsWith('/api/')) return json(res, 404, {error:'Endpoint tidak ditemukan.'});
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, {error:'Metode tidak didukung.'});
  let pathname;
  try { pathname = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname); } catch { return json(res, 400, {error:'Alamat tidak valid.'}); }
  if (pathname.startsWith('/data/')) return json(res, 404, {error:'File tidak ditemukan.'});
  const target = path.resolve(root, `.${pathname}`);
  if (!target.startsWith(`${root}${path.sep}`)) return json(res, 403, {error:'Akses ditolak.'});
  try {
    const file = await readFile(target);
    res.writeHead(200, {'content-type':mime[path.extname(target)] || 'application/octet-stream','x-content-type-options':'nosniff','cache-control':'no-cache'});
    res.end(req.method === 'HEAD' ? undefined : file);
  } catch { json(res, 404, {error:'File tidak ditemukan.'}); }
}

const server = createServer((req,res)=>route(req,res).catch(()=>json(res,500,{error:'Terjadi kesalahan server.'})));
server.listen(Number(process.env.PORT || 4173), '127.0.0.1', ()=>console.log(`GITO berjalan di http://127.0.0.1:${server.address().port}`));
