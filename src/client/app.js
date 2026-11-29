import { events as sampleEvents } from '../data/events.js';
import { state, favorites, saveFavorites } from './state.js';
import { $, $$, closeDialog, openDialog, renderAccountDialog, showToast } from './ui.js';
import { renderCategories, renderEvents } from './catalog.js';
import { renderAccountsDialog } from './accounts.js';
import { openEvent } from './checkout.js';
import { createOrganizerEvent, openOrganizerDialog } from './organizer.js';
import { initFeaturedCarousel } from './featured.js';
import { initWebglBackground } from './webgl-bg.js';

let featuredCarousel;

async function loadEvents() {
  try {
    const response = await fetch('/api/events');
    if (!response.ok) throw new Error('Event API unavailable');
    state.events = await response.json();
  } catch {
    state.events = sampleEvents;
  }
}

function renderCityOptions(selectedCity = state.city) {
  const cities = [...new Set(state.events.map(event => event.city))].sort();
  const select = $('#cityFilter');
  select.innerHTML = '<option value="all">Semua kota</option>'
    + cities.map(city => `<option value="${city}">${city}</option>`).join('');
  select.value = cities.includes(selectedCity) ? selectedCity : 'all';
  state.city = select.value;
}

function resetFilters() {
  state.category = 'Semua';
  state.city = 'all';
  state.date = 'all';
  state.search = '';
  state.sort = 'recommended';
  state.savedOnly = false;
  state.visible = 6;
  $('#searchInput').value = '';
  $('#cityFilter').value = 'all';
  $('#dateFilter').value = 'all';
  $('#sortFilter').value = 'recommended';
  $('#savedFilter').setAttribute('aria-pressed', 'false');
  renderCategories();
  renderEvents();
}

function bindInteractions() {
  $('.menu-toggle').addEventListener('click', () => {
    const button = $('.menu-toggle');
    const nav = $('#site-nav');
    const isOpen = nav.classList.toggle('is-open');
    button.setAttribute('aria-expanded', String(isOpen));
    button.setAttribute('aria-label', isOpen ? 'Tutup navigasi' : 'Buka navigasi');
  });

  document.addEventListener('click', event => {
    const target = event.target;
    const category = target.closest('[data-category]');
    const save = target.closest('[data-save]');
    const eventLink = target.closest('[data-event]');
    const quantity = target.closest('[data-qty]');
    const opener = target.closest('[data-open]');
    const closer = target.closest('[data-close]');

    if (category) {
      state.category = category.dataset.category;
      state.visible = 6;
      renderCategories();
      renderEvents();
    } else if (save) {
      const index = favorites.indexOf(save.dataset.save);
      if (index >= 0) favorites.splice(index, 1);
      else favorites.push(save.dataset.save);
      saveFavorites();
      renderEvents();
    } else if (eventLink) {
      openEvent(eventLink.dataset.event);
    } else if (quantity) {
      updateQuantity(Number(quantity.dataset.qty), Number(quantity.dataset.delta));
    } else if (opener?.dataset.open === 'accountDialog') {
      renderAccountDialog();
    } else if (opener?.dataset.open === 'ticketsDialog') {
      renderTickets();
    } else if (opener?.dataset.open === 'accountsDialog') {
      renderAccountsDialog();
    } else if (opener?.dataset.open === 'organizerDialog') {
      openOrganizerDialog();
      openDialog('organizerDialog');
    } else if (target.closest('#checkoutStart')) {
      beginCheckout();
    } else if (target.closest('#checkoutBack')) {
      returnToEventSelection();
    } else if (target.closest('#savedFilter')) {
      state.savedOnly = !state.savedOnly;
      $('#savedFilter').setAttribute('aria-pressed', String(state.savedOnly));
      state.visible = 6;
      renderEvents();
    } else if (target.closest('#showMore')) {
      state.visible = state.events.length;
      renderEvents();
    } else if (target.closest('#clearFilters')) {
      resetFilters();
    } else if (closer) {
      closeDialog(closer.closest('dialog'));
    } else if (target.closest('.site-nav a')) {
      $('#site-nav').classList.remove('is-open');
      $('.menu-toggle').setAttribute('aria-expanded', 'false');
    }
  });

  document.addEventListener('submit', async event => {
    const form = event.target;
    if (form.id === 'searchForm') {
      event.preventDefault();
      state.search = $('#searchInput').value.trim().toLowerCase();
      state.visible = 6;
      renderEvents();
      $('#events').scrollIntoView({ behavior: 'smooth' });
    } else if (form.id === 'checkoutForm') {
      event.preventDefault();
      await completeDemoOrder(form);
      featuredCarousel.setEvents(state.events);
    } else if (form.id === 'accountForm') {
      event.preventDefault();
      form.reset();
      showToast('Akun demo belum terhubung.');
    } else if (form.id === 'organizerForm') {
      event.preventDefault();
      await handleOrganizerSubmit(form);
    }
  });

  $('#searchInput').addEventListener('input', event => {
    state.search = event.target.value.trim().toLowerCase();
    state.visible = 6;
    renderEvents();
  });
  $('#cityFilter').addEventListener('change', event => { state.city = event.target.value; renderEvents(); });
  $('#dateFilter').addEventListener('change', event => { state.date = event.target.value; renderEvents(); });
  $('#sortFilter').addEventListener('change', event => { state.sort = event.target.value; renderEvents(); });

  $$('dialog').forEach(dialog => {
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  });
}

async function handleOrganizerSubmit(form) {
  const button = form.querySelector('[type="submit"]');
  const message = $('#organizerMessage');
  button.disabled = true;
  button.textContent = 'Menyimpan acara…';
  message.textContent = 'Menyimpan acara di server lokal.';
  try {
    const result = await createOrganizerEvent(form);
    state.events.unshift(result.event);
    state.category = 'Semua';
    state.city = 'all';
    state.date = 'all';
    state.search = '';
    state.sort = 'recommended';
    state.savedOnly = false;
    state.visible = 6;
    $('#searchInput').value = '';
    $('#dateFilter').value = 'all';
    $('#sortFilter').value = 'recommended';
    $('#savedFilter').setAttribute('aria-pressed', 'false');
    renderCityOptions('all');
    renderCategories();
    renderEvents();
    featuredCarousel.setEvents(state.events);
    closeDialog($('#organizerDialog'));
    showToast('Acara berhasil diterbitkan ke katalog demo.');
  } catch (error) {
    message.textContent = error instanceof TypeError
      ? 'Server lokal belum terhubung. Jalankan npm start lalu coba lagi.'
      : error.message || 'Acara belum dapat disimpan.';
  } finally {
    button.disabled = false;
    button.innerHTML = 'Terbitkan acara demo <span aria-hidden="true">↗</span>';
  }
}

async function init() {
  initWebglBackground();
  await loadEvents();
  $('#year').textContent = new Date().getFullYear();
  renderCityOptions();
  renderCategories();
  renderEvents();
  featuredCarousel = initFeaturedCarousel(state.events, openEvent);
  bindInteractions();
}

init();
