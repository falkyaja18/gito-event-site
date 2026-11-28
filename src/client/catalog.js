import { categories } from '../data/events.js';
import { favorites, state } from './state.js';
import { $, escapeHtml, formatCurrency, formatDate } from './ui.js';

export function renderCategories() {
  $('#categoryList').innerHTML = ['Semua', ...categories].map(category => `
    <button class="chip" type="button" data-category="${category}"
      aria-pressed="${state.category === category}">${category}</button>`).join('');
}

export function getFilteredEvents() {
  const now = Date.now();
  const today = new Date();
  const month = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const search = state.search.toLowerCase();
  const filtered = state.events.filter(event => {
    const matchesSearch = !search || [event.title, event.category, event.city, event.venue, event.format]
      .some(value => value.toLowerCase().includes(search));
    const matchesDate = state.date === 'all'
      || (state.date === 'upcoming' && new Date(`${event.date}T23:59:59+07:00`).getTime() >= now)
      || (state.date === 'this-month' && event.date.startsWith(month));
    return matchesSearch
      && (state.category === 'Semua' || event.category === state.category)
      && (state.city === 'all' || event.city === state.city)
      && matchesDate
      && (!state.savedOnly || favorites.includes(event.id));
  });

  if (state.sort === 'date') filtered.sort((a, b) => a.date.localeCompare(b.date));
  if (state.sort === 'price-low') filtered.sort((a, b) => a.price - b.price);
  if (state.sort === 'price-high') filtered.sort((a, b) => b.price - a.price);
  return filtered;
}

export function posterMarkup(event, index = state.events.indexOf(event)) {
  const [firstWord, ...remainingWords] = event.title.split(/\s+/);
  const title = `${escapeHtml(firstWord)}<br /><em>${escapeHtml(remainingWords.join(' '))}</em>`;
  return `
    <div class="event-poster poster--${event.theme}" role="img" aria-label="Poster ilustrasi acara ${escapeHtml(event.title)}">
      <span class="poster-label">${escapeHtml(event.label)}</span>
      <span class="poster-index">GITO · ${String(index + 1).padStart(2, '0')}</span>
      <span class="poster-title">${title}</span>
      <span class="poster-bottom"><span>${escapeHtml(event.city.toUpperCase())}</span><span>${formatDate(event.date).toUpperCase()}</span></span>
    </div>`;
}

export function renderEvents() {
  const events = getFilteredEvents();
  const visible = events.slice(0, state.visible);

  $('#eventCount').textContent = `${events.length} acara`;
  $('#savedCount').textContent = favorites.length;
  $('#eventGrid').innerHTML = visible.map(event => eventCardMarkup(event)).join('');
  $('#emptyState').hidden = events.length !== 0;
  $('#eventGrid').hidden = events.length === 0;
  $('#showMore').hidden = events.length <= state.visible;
}

function eventCardMarkup(event) {
  const available = event.tickets.reduce((sum, ticket) => sum + ticket.remaining, 0);
  const isSaved = favorites.includes(event.id);
  return `
    <article class="event-card">
      ${posterMarkup(event)}
      <button class="save-button" type="button" data-save="${event.id}"
        aria-label="${isSaved ? 'Hapus dari' : 'Simpan'} ${escapeHtml(event.title)}" aria-pressed="${isSaved}">
        ${isSaved ? '♥' : '♡'}
      </button>
      <div class="event-info">
        <div class="event-meta"><span>${escapeHtml(event.category)}</span><span>${formatDate(event.date)}</span></div>
        <h3 class="event-name">${escapeHtml(event.title)}</h3>
        <p class="event-location">${escapeHtml(event.venue)} · ${escapeHtml(event.city)}</p>
        <div class="event-availability ${available ? '' : 'is-soldout'}">
          <span class="availability-dot" aria-hidden="true"></span>
          ${available ? `${available} tiket tersedia` : 'Tiket habis'}
        </div>
        <div class="event-card-foot">
          <div><span class="price-label">Mulai dari</span><span class="price-value">${formatCurrency(event.price)}</span></div>
          <button class="card-link" type="button" data-event="${event.id}">Detail acara <span aria-hidden="true">↗</span></button>
        </div>
      </div>
    </article>`;
}
