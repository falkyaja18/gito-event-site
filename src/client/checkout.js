import { state, purchased, savePurchased } from './state.js';
import { posterMarkup, renderEvents } from './catalog.js';
import { $, escapeHtml, formatCurrency, formatDate, openDialog, showToast } from './ui.js';

export function openEvent(eventId) {
  const event = state.events.find(item => item.id === eventId);
  if (!event) return;

  state.selectedEvent = event;
  state.quantities = {};
  $('#eventDialogContent').innerHTML = `
    <div class="dialog-event">
      ${posterMarkup(event)}
      <div>
        <p class="eyebrow">${escapeHtml(event.category.toUpperCase())} · ${escapeHtml(event.format.toUpperCase())}</p>
        <h2 id="eventDialogTitle">${escapeHtml(event.title)}</h2>
        <div class="event-meta"><span>${formatDate(event.date)}</span><span>${escapeHtml(event.time)}</span></div>
        <p>${escapeHtml(event.venue)}<br />${escapeHtml(event.city)}</p>
        <p class="form-note">Acara dan transaksi ini adalah pratinjau demo.</p>
      </div>
    </div>
    <p class="dialog-description">${escapeHtml(event.description)}</p>
    <h3 class="dialog-title dialog-subtitle">Pilih tiket</h3>
    <div class="ticket-options">${event.tickets.map((ticket, index) => ticketOptionMarkup(ticket, index)).join('')}</div>
    <div class="ticket-total"><span>Total pilihan</span><span id="ticketTotal">${formatCurrency(0)}</span></div>
    <button class="button button--navy" id="checkoutStart" type="button" disabled>Lanjut ke checkout <span aria-hidden="true">↗</span></button>`;
  openDialog('eventDialog');
}

function ticketOptionMarkup(ticket, index) {
  const soldOut = ticket.remaining === 0;
  return `
    <div class="ticket-option ${soldOut ? 'is-unavailable' : ''}">
      <strong>${escapeHtml(ticket.name)}</strong>
      <span>${escapeHtml(ticket.note)}</span>
      <span class="ticket-price">${formatCurrency(ticket.price)}</span>
      <span class="ticket-stock">${soldOut ? 'Habis' : `Tersisa ${ticket.remaining}`}</span>
      <div class="quantity-control">
        <button type="button" data-qty="${index}" data-delta="-1" aria-label="Kurangi ${escapeHtml(ticket.name)}" ${soldOut ? 'disabled' : ''}>−</button>
        <output id="qty-${index}">0</output>
        <button type="button" data-qty="${index}" data-delta="1" aria-label="Tambah ${escapeHtml(ticket.name)}" ${soldOut ? 'disabled' : ''}>+</button>
      </div>
    </div>`;
}

export function updateQuantity(index, delta) {
  const ticket = state.selectedEvent?.tickets[index];
  if (!ticket || ticket.remaining === 0) return;
  const limit = Math.min(8, ticket.remaining);
  state.quantities[index] = Math.max(0, Math.min(limit, (state.quantities[index] || 0) + delta));
  $(`#qty-${index}`).textContent = state.quantities[index];

  const total = state.selectedEvent.tickets.reduce((sum, item, ticketIndex) =>
    sum + item.price * (state.quantities[ticketIndex] || 0), 0);
  $('#ticketTotal').textContent = formatCurrency(total);
  $('#checkoutStart').disabled = total === 0;
}

export function beginCheckout() {
  const event = state.selectedEvent;
  if (!event) return;
  const items = event.tickets.map((ticket, index) => ({
    ...ticket,
    quantity: state.quantities[index] || 0,
  })).filter(ticket => ticket.quantity);
  if (!items.length) return;

  $('#checkoutContent').innerHTML = `
    <p class="eyebrow">LANGKAH TERAKHIR · DEMO</p>
    <h2 class="dialog-title" id="checkoutTitle">Satu langkah lagi<br /><em>menuju momenmu.</em></h2>
    <p class="dialog-lede">${escapeHtml(event.title)} · ${formatDate(event.date)} · ${escapeHtml(event.venue)}</p>
    <form class="dialog-form" id="checkoutForm">
      <label>Nama lengkap<input name="name" autocomplete="name" required maxlength="90" placeholder="Nama sesuai identitas" /></label>
      <label>Email<input name="email" type="email" autocomplete="email" required maxlength="120" placeholder="nama@email.com" /></label>
      <label>Nomor WhatsApp<input name="phone" type="tel" autocomplete="tel" required maxlength="24" placeholder="08xx xxxx xxxx" /></label>
      <div class="ticket-total"><span>${items.map(ticket => `${escapeHtml(ticket.name)} × ${ticket.quantity}`).join('<br />')}</span><span>${formatCurrency(items.reduce((sum, ticket) => sum + ticket.price * ticket.quantity, 0))}</span></div>
      <button class="button button--navy" type="submit">Buat pesanan demo <span aria-hidden="true">↗</span></button>
      <p class="form-note">Tidak ada pembayaran yang diproses. Data kontak hanya disimpan di browser ini.</p>
    </form>`;
  document.getElementById('eventDialog').close();
  openDialog('checkoutDialog');
}

export async function completeDemoOrder(form) {
  const event = state.selectedEvent;
  if (!event) return;
  const name = form.get('name').trim();
  const email = form.get('email').trim();
  const items = event.tickets.map((ticket, index) => ({
    ...ticket,
    quantity: state.quantities[index] || 0,
  })).filter(ticket => ticket.quantity);
  if (!name || !email || !items.length) return;

  let order = null;
  try {
    const response = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        eventId: event.id,
        items: items.map(({ name: ticketName, quantity }) => ({ name: ticketName, quantity })),
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      showToast(result.error || 'Pesanan belum dapat dibuat.');
      return;
    }
    order = result.order;
    state.events = state.events.map(item => item.id === result.event.id ? result.event : item);
    renderEvents();
  } catch (error) {
    if (!(error instanceof TypeError)) {
      showToast('Server belum dapat menyimpan pesanan.');
      return;
    }
  }

  const id = order?.id || `GITO-LOCAL-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const ticket = {
    id,
    name,
    email,
    event: event.title,
    date: event.date,
    venue: event.venue,
    items: items.map(({ name: ticketName, price, quantity }) => ({ name: ticketName, price, quantity })),
    total: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    createdAt: new Date().toISOString(),
  };
  purchased.unshift(ticket);
  savePurchased();

  const savedOnServer = Boolean(order);
  $('#checkoutContent').innerHTML = `
    <p class="eyebrow">PESANAN DEMO DIBUAT</p>
    <h2 class="dialog-title" id="checkoutTitle">Sampai jumpa<br /><em>di sana, ${escapeHtml(name.split(/\s+/)[0])}.</em></h2>
    <p class="dialog-lede">${savedOnServer ? 'Pesanan tercatat di server lokal.' : 'Tanda terima disimpan di browser ini.'} Kode ini bukan tiket masuk acara.</p>
    <div class="receipt">
      <span class="ticket-tag">GITO · PRATINJAU</span>
      <h3>${escapeHtml(ticket.event)}</h3>
      <p>${formatDate(ticket.date)} · ${escapeHtml(ticket.venue)}</p>
      <p>${ticket.items.map(item => `${escapeHtml(item.name)} × ${item.quantity}`).join('<br />')}</p>
      <div class="receipt-code">${escapeHtml(id)}</div>
    </div>
    <p class="receipt-note">Tidak ada pembayaran yang diproses dan kode ini tidak berlaku di venue.</p>
    <button class="button button--navy" type="button" data-close>Selesai <span aria-hidden="true">✓</span></button>`;
  state.selectedEvent = null;
  state.quantities = {};
}

export function renderTickets() {
  $('#ticketsContent').innerHTML = `
    <p class="eyebrow">MOMEN YANG DISIMPAN</p>
    <h2 class="dialog-title" id="ticketsTitle">Tiket saya.</h2>
    <p class="dialog-lede">Pesanan demo tersimpan di browser ini.</p>
    ${purchased.length ? `<div class="ticket-list">${purchased.map(ticket => `
      <article class="ticket-item">
        <h3>${escapeHtml(ticket.event)}</h3>
        <p>${formatDate(ticket.date)} · ${escapeHtml(ticket.venue)}</p>
        <p>${ticket.items.map(item => `${escapeHtml(item.name)} × ${item.quantity}`).join(' · ')} · ${formatCurrency(ticket.total)}</p>
        <div class="receipt-code">${escapeHtml(ticket.id)} · DEMO</div>
      </article>`).join('')}</div>` : '<p class="dialog-empty">Belum ada pesanan. Temukan acara dan coba alur demo.</p>'}
    <p class="form-note dialog-footnote">Kode contoh ini tidak dapat digunakan untuk masuk ke acara.</p>`;
  openDialog('ticketsDialog');
}
