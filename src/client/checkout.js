import { state, purchased, savePurchased } from './state.js';
import { posterMarkup, renderEvents } from './catalog.js';
import { $, $$, closeDialog, escapeHtml, formatCurrency, formatDate, openDialog, showToast } from './ui.js';

const MAX_ORDER_TICKETS = 8;

export function openEvent(eventId, { preserveQuantities = false } = {}) {
  const event = state.events.find(item => item.id === eventId);
  if (!event) return;

  state.selectedEvent = event;
  if (!preserveQuantities) {
    state.quantities = {};
  } else {
    clampQuantitiesToEvent(event);
  }

  const allSoldOut = event.tickets.every(ticket => ticket.remaining === 0);
  $('#eventDialogContent').innerHTML = `
    <div class="dialog-event">
      ${posterMarkup(event)}
      <div>
        <p class="eyebrow">${escapeHtml(event.category.toUpperCase())} · ${escapeHtml(event.format.toUpperCase())}</p>
        <h2 id="eventDialogTitle">${escapeHtml(event.title)}</h2>
        <div class="event-meta"><span>${formatDate(event.date)}</span><span>${escapeHtml(event.time)}</span></div>
        <p>${escapeHtml(event.venue)}<br />${escapeHtml(event.city)}</p>
        <p class="form-note">Acara dan transaksi ini adalah pratinjau demo. Maksimal ${MAX_ORDER_TICKETS} tiket per pesanan.</p>
      </div>
    </div>
    <p class="dialog-description">${escapeHtml(event.description)}</p>
    <h3 class="dialog-title dialog-subtitle">Pilih tiket</h3>
    <div class="ticket-options">${event.tickets.map((ticket, index) => ticketOptionMarkup(ticket, index)).join('')}</div>
    <div class="ticket-total"><span>Total pilihan</span><span id="ticketTotal">${formatCurrency(0)}</span></div>
    <button class="button button--navy" id="checkoutStart" type="button" disabled>${allSoldOut ? 'Tiket habis' : 'Lanjut ke checkout <span aria-hidden="true">↗</span>'}</button>`;
  syncTicketSummary();
  openDialog('eventDialog');
}

function clampQuantitiesToEvent(event) {
  let remainingBudget = MAX_ORDER_TICKETS;
  const next = {};
  event.tickets.forEach((ticket, index) => {
    const requested = Math.max(0, Number(state.quantities[index]) || 0);
    const allowed = Math.min(requested, ticket.remaining, remainingBudget);
    if (allowed > 0) next[index] = allowed;
    remainingBudget -= allowed;
  });
  state.quantities = next;
}

function getTotalSelectedQuantity() {
  if (!state.selectedEvent) return 0;
  return state.selectedEvent.tickets.reduce((sum, _, index) => sum + (state.quantities[index] || 0), 0);
}

function ticketOptionMarkup(ticket, index) {
  const soldOut = ticket.remaining === 0;
  const qty = state.quantities[index] || 0;
  return `
    <div class="ticket-option ${soldOut ? 'is-unavailable' : ''}">
      <strong>${escapeHtml(ticket.name)}</strong>
      <span>${escapeHtml(ticket.note)}</span>
      <span class="ticket-price">${formatCurrency(ticket.price)}</span>
      <span class="ticket-stock">${soldOut ? 'Habis' : `Tersisa ${ticket.remaining}`}</span>
      <div class="quantity-control">
        <button type="button" data-qty="${index}" data-delta="-1" aria-label="Kurangi ${escapeHtml(ticket.name)}" ${soldOut || qty === 0 ? 'disabled' : ''}>−</button>
        <output id="qty-${index}">${qty}</output>
        <button type="button" data-qty="${index}" data-delta="1" aria-label="Tambah ${escapeHtml(ticket.name)}" ${soldOut ? 'disabled' : ''}>+</button>
      </div>
    </div>`;
}

function syncTicketSummary() {
  const event = state.selectedEvent;
  if (!event) return;
  const totalQty = getTotalSelectedQuantity();
  let totalAmount = 0;

  event.tickets.forEach((ticket, index) => {
    const qty = state.quantities[index] || 0;
    totalAmount += ticket.price * qty;
    const output = $(`#qty-${index}`);
    if (output) output.textContent = qty;

    const minusBtn = $(`[data-qty="${index}"][data-delta="-1"]`);
    const plusBtn = $(`[data-qty="${index}"][data-delta="1"]`);
    if (minusBtn) minusBtn.disabled = ticket.remaining === 0 || qty === 0;
    if (plusBtn) plusBtn.disabled = ticket.remaining === 0 || qty >= ticket.remaining || totalQty >= MAX_ORDER_TICKETS;
  });

  const totalEl = $('#ticketTotal');
  if (totalEl) totalEl.textContent = formatCurrency(totalAmount);
  const startBtn = $('#checkoutStart');
  if (startBtn) startBtn.disabled = totalQty === 0;
}

export function updateQuantity(index, delta) {
  const ticket = state.selectedEvent?.tickets[index];
  if (!ticket || ticket.remaining === 0) return;

  const currentQty = state.quantities[index] || 0;
  const otherTotal = getTotalSelectedQuantity() - currentQty;
  const limit = Math.max(0, Math.min(ticket.remaining, MAX_ORDER_TICKETS - otherTotal));
  const nextQty = Math.max(0, Math.min(limit, currentQty + delta));

  if (delta > 0 && currentQty === nextQty && otherTotal + currentQty >= MAX_ORDER_TICKETS) {
    showToast(`Maksimal ${MAX_ORDER_TICKETS} tiket per pesanan.`);
    return;
  }

  state.quantities[index] = nextQty;
  syncTicketSummary();
}

export function beginCheckout() {
  const event = state.selectedEvent;
  if (!event) return;
  const items = event.tickets.map((ticket, index) => ({
    ...ticket,
    quantity: state.quantities[index] || 0,
  })).filter(ticket => ticket.quantity);
  if (!items.length) return;

  const totalAmount = items.reduce((sum, ticket) => sum + ticket.price * ticket.quantity, 0);
  $('#checkoutContent').innerHTML = `
    <p class="eyebrow">LANGKAH TERAKHIR · DEMO</p>
    <h2 class="dialog-title" id="checkoutTitle">Satu langkah lagi<br /><em>menuju momenmu.</em></h2>
    <p class="dialog-lede">${escapeHtml(event.title)} · ${formatDate(event.date)} · ${escapeHtml(event.venue)}</p>
    <form class="dialog-form" id="checkoutForm">
      <label>Nama lengkap<input name="name" autocomplete="name" required minlength="2" maxlength="90" placeholder="Nama sesuai identitas" /></label>
      <label>Email<input name="email" type="email" autocomplete="email" required maxlength="120" placeholder="nama@email.com" /></label>
      <label>Nomor WhatsApp<input name="phone" type="tel" autocomplete="tel" required maxlength="24" placeholder="08xx xxxx xxxx" /></label>
      <div class="ticket-total"><span>${items.map(ticket => `${escapeHtml(ticket.name)} × ${ticket.quantity}`).join('<br />')}</span><span>${formatCurrency(totalAmount)}</span></div>
      <div class="checkout-actions">
        <button class="button button--outline" id="checkoutBack" type="button">← Ubah tiket</button>
        <button class="button button--navy" type="submit">Buat pesanan demo <span aria-hidden="true">↗</span></button>
      </div>
      <p class="form-note">Tidak ada pembayaran yang diproses. Data kontak hanya disimpan di browser ini.</p>
    </form>`;
  closeDialog(document.getElementById('eventDialog'));
  openDialog('checkoutDialog');
}

export function returnToEventSelection() {
  const event = state.selectedEvent;
  closeDialog(document.getElementById('checkoutDialog'));
  if (event) {
    openEvent(event.id, { preserveQuantities: true });
  }
}

async function refreshEventsFromServer() {
  try {
    const response = await fetch('/api/events');
    if (!response.ok) return;
    state.events = await response.json();
    renderEvents();
    if (state.selectedEvent) {
      const updated = state.events.find(item => item.id === state.selectedEvent.id);
      if (updated) {
        state.selectedEvent = updated;
        clampQuantitiesToEvent(updated);
      }
    }
  } catch {
    // Ignore refresh errors when offline.
  }
}

export async function completeDemoOrder(formElement) {
  const event = state.selectedEvent;
  if (!event) return;

  const form = formElement instanceof FormData ? formElement : new FormData(formElement);
  const name = String(form.get('name') || '').trim();
  const email = String(form.get('email') || '').trim();
  const phone = String(form.get('phone') || '').trim();
  const items = event.tickets.map((ticket, index) => ({
    ...ticket,
    quantity: state.quantities[index] || 0,
  })).filter(ticket => ticket.quantity);

  if (name.length < 2) {
    showToast('Masukkan nama lengkap minimal 2 karakter.');
    formElement.querySelector?.('[name="name"]')?.focus();
    return;
  }
  if (!email) {
    showToast('Masukkan alamat email yang valid.');
    formElement.querySelector?.('[name="email"]')?.focus();
    return;
  }
  if (phone.replace(/\D/g, '').length < 8) {
    showToast('Masukkan nomor WhatsApp yang valid.');
    formElement.querySelector?.('[name="phone"]')?.focus();
    return;
  }
  if (!items.length) {
    showToast('Pilih minimal satu tiket.');
    return;
  }

  const submitButton = formElement.querySelector?.('[type="submit"]');
  const backButton = $('#checkoutBack');
  const originalSubmitHtml = submitButton?.innerHTML;
  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = 'Memproses pesanan…';
  }
  if (backButton) backButton.disabled = true;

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
      if (response.status === 409 || response.status === 404) {
        await refreshEventsFromServer();
      }
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.innerHTML = originalSubmitHtml;
      }
      if (backButton) backButton.disabled = false;
      return;
    }
    order = result.order;
    state.events = state.events.map(item => item.id === result.event.id ? result.event : item);
    renderEvents();
  } catch (error) {
    if (!(error instanceof TypeError)) {
      showToast('Server belum dapat menyimpan pesanan.');
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.innerHTML = originalSubmitHtml;
      }
      if (backButton) backButton.disabled = false;
      return;
    }
    // Offline/static fallback: update local in-memory stock so session UI stays consistent.
    items.forEach(selected => {
      const target = event.tickets.find(option => option.name === selected.name);
      if (target) target.remaining = Math.max(0, target.remaining - selected.quantity);
    });
    renderEvents();
  }

  const id = order?.id || `GITO-LOCAL-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const ticket = {
    id,
    name,
    email,
    phone,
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
      <p>${escapeHtml(ticket.name)} · ${escapeHtml(ticket.phone)}</p>
      <p>${ticket.items.map(item => `${escapeHtml(item.name)} × ${ticket.quantity ?? item.quantity}`).join('<br />')}</p>
      <div class="receipt-code">${escapeHtml(id)}</div>
    </div>
    <p class="receipt-note">Tidak ada pembayaran yang diproses dan kode ini tidak berlaku di venue.</p>
    <div class="checkout-actions">
      <button class="button button--outline" type="button" data-open="ticketsDialog">Lihat tiket saya</button>
      <button class="button button--navy" type="button" data-close>Selesai <span aria-hidden="true">✓</span></button>
    </div>`;
  state.selectedEvent = null;
  state.quantities = {};
}

export function renderTickets() {
  $$('dialog[open]').forEach(dialog => {
    if (dialog.id !== 'ticketsDialog') dialog.close();
  });
  $('#ticketsContent').innerHTML = `
    <p class="eyebrow">MOMEN YANG DISIMPAN</p>
    <h2 class="dialog-title" id="ticketsTitle">Tiket saya.</h2>
    <p class="dialog-lede">Pesanan demo tersimpan di browser ini.</p>
    ${purchased.length ? `<div class="ticket-list">${purchased.map(ticket => `
      <article class="ticket-item">
        <h3>${escapeHtml(ticket.event)}</h3>
        <p>${formatDate(ticket.date)} · ${escapeHtml(ticket.venue)}</p>
        ${ticket.name ? `<p>Pemesan: ${escapeHtml(ticket.name)}</p>` : ''}
        <p>${ticket.items.map(item => `${escapeHtml(item.name)} × ${item.quantity}`).join(' · ')} · ${formatCurrency(ticket.total)}</p>
        <div class="receipt-code">${escapeHtml(ticket.id)} · DEMO</div>
      </article>`).join('')}</div>` : '<p class="dialog-empty">Belum ada pesanan. Temukan acara dan coba alur demo.</p>'}
    <p class="form-note dialog-footnote">Kode contoh ini tidak dapat digunakan untuk masuk ke acara.</p>`;
  openDialog('ticketsDialog');
}
