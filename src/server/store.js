import { randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { categories, events as seedEvents } from '../data/events.js';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dataDirectory = path.join(projectRoot, 'data');
const storeFile = path.join(dataDirectory, 'store.json');
let writes = Promise.resolve();

export class StoreError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function freshStore() {
  return { events: structuredClone(seedEvents), orders: [] };
}

async function readStore() {
  try {
    const store = JSON.parse(await readFile(storeFile, 'utf8'));
    if (!Array.isArray(store.events) || !Array.isArray(store.orders)) {
      throw new Error('Store data is invalid.');
    }
    return store;
  } catch (error) {
    if (error.code === 'ENOENT') return freshStore();
    throw error;
  }
}

async function updateStore(update) {
  const transaction = writes.then(async () => {
    const store = await readStore();
    const result = update(store);
    await mkdir(dataDirectory, { recursive: true });
    const temporaryFile = `${storeFile}.${randomBytes(6).toString('hex')}.tmp`;
    await writeFile(temporaryFile, JSON.stringify(store, null, 2), { flag: 'wx' });
    await rename(temporaryFile, storeFile);
    return result;
  });
  writes = transaction.catch(() => {});
  return transaction;
}

export async function listEvents() {
  await writes;
  return (await readStore()).events;
}

function requiredText(value, label, minLength, maxLength) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text.length < minLength || text.length > maxLength) {
    throw new StoreError(400, `${label} harus berisi ${minLength}–${maxLength} karakter.`);
  }
  return text;
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validTime(value) {
  return typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function integerInRange(value, min, max) {
  if (!['number', 'string'].includes(typeof value) || String(value).trim() === '') return null;
  if (!/^\d+$/.test(String(value))) return null;
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min || number > max) return null;
  return number;
}

const themes = {
  Musik: 'night',
  Seni: 'art',
  Diskusi: 'talk',
  Komunitas: 'community',
  Kuliner: 'food',
};

export async function createEvent(input) {
  if (!input || typeof input !== 'object') throw new StoreError(400, 'Data acara tidak valid.');
  const title = requiredText(input.title, 'Nama acara', 3, 100);
  const category = requiredText(input.category, 'Kategori', 1, 30);
  const city = requiredText(input.city, 'Kota', 2, 60);
  const venue = requiredText(input.venue, 'Lokasi', 2, 100);
  const description = requiredText(input.description, 'Deskripsi', 20, 700);
  const ticketName = requiredText(input.ticketName, 'Nama tiket', 2, 60);
  const date = input.date;
  const time = input.time;
  const price = integerInRange(input.price, 0, 50_000_000);
  const capacity = integerInRange(input.capacity, 1, 10_000);

  if (!categories.includes(category)) throw new StoreError(400, 'Pilih kategori acara yang tersedia.');
  if (!validDate(date) || new Date(`${date}T23:59:59+07:00`).getTime() < Date.now()) {
    throw new StoreError(400, 'Tanggal acara harus hari ini atau setelahnya.');
  }
  if (!validTime(time)) throw new StoreError(400, 'Waktu acara tidak valid.');
  if (price === null) throw new StoreError(400, 'Harga harus angka bulat antara 0 dan 50.000.000.');
  if (capacity === null) throw new StoreError(400, 'Jumlah tiket harus antara 1 dan 10.000.');

  const event = {
    id: `event-${randomBytes(5).toString('hex')}`,
    title,
    category,
    city,
    venue,
    date,
    time: `${time} WIB`,
    price,
    theme: themes[category],
    label: `${category.toUpperCase()} · GITO`,
    format: category,
    description,
    tickets: [{
      name: ticketName,
      price,
      note: 'Tiket masuk acara',
      capacity,
      remaining: capacity,
    }],
    createdAt: new Date().toISOString(),
  };

  await updateStore(store => store.events.unshift(event));
  return event;
}

export async function createOrder(input) {
  if (!input || !Array.isArray(input.items) || input.items.length === 0) {
    throw new StoreError(400, 'Pilih minimal satu tiket.');
  }

  return updateStore(store => {
    const event = store.events.find(item => item.id === input.eventId);
    if (!event) throw new StoreError(404, 'Acara tidak ditemukan.');

    const names = new Set();
    const orderItems = [];
    for (const item of input.items) {
      if (!item || typeof item !== 'object') throw new StoreError(400, 'Pilihan tiket tidak valid.');
      if (names.has(item.name)) throw new StoreError(400, 'Pilihan tiket duplikat.');
      names.add(item.name);
      const ticket = event.tickets.find(option => option.name === item.name);
      const quantity = integerInRange(item.quantity, 1, 8);
      if (!ticket || quantity === null) throw new StoreError(400, 'Pilihan tiket tidak valid.');
      if (ticket.remaining < quantity) {
        throw new StoreError(409, `Stok ${ticket.name} tersisa ${ticket.remaining} tiket.`);
      }
      orderItems.push({ name: ticket.name, price: ticket.price, quantity });
    }

    const totalQuantity = orderItems.reduce((sum, item) => sum + item.quantity, 0);
    if (totalQuantity > 8) throw new StoreError(400, 'Maksimal 8 tiket per pesanan demo.');
    orderItems.forEach(item => {
      const ticket = event.tickets.find(option => option.name === item.name);
      ticket.remaining -= item.quantity;
    });

    const order = {
      id: `DEMO-${randomBytes(4).toString('hex').toUpperCase()}`,
      eventId: event.id,
      event: event.title,
      date: event.date,
      venue: event.venue,
      items: orderItems,
      total: orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
      status: 'demo_reserved',
      createdAt: new Date().toISOString(),
    };
    store.orders.unshift(order);
    return { order, event };
  });
}
