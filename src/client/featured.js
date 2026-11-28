import { formatDate, escapeHtml } from './ui.js';

export function initFeaturedCarousel(events, onOpenEvent) {
  const card = document.getElementById('heroTicket');
  const controls = [document.getElementById('heroPrev'), document.getElementById('heroNext')];
  let featured = [];
  let activeIndex = 0;
  let pointerInside = false;
  let focusInside = false;

  function render() {
    const openButton = document.getElementById('heroEventButton');
    if (!featured.length) {
      document.getElementById('heroLabel').textContent = 'GITO PICKS';
      document.getElementById('heroTitle').textContent = 'Acara baru segera hadir';
      document.getElementById('heroCity').textContent = 'KEMBALI LAGI NANTI';
      document.getElementById('heroDate').textContent = '';
      document.getElementById('heroIndex').textContent = '00 / 00';
      controls.forEach(button => { button.disabled = true; });
      openButton.disabled = true;
      return;
    }
    const event = featured[activeIndex];
    const [first, ...rest] = event.title.split(/\s+/);
    card.dataset.theme = event.theme;
    document.getElementById('heroLabel').textContent = event.label;
    document.getElementById('heroTitle').innerHTML = `${escapeHtml(first)}<br /><em>${escapeHtml(rest.join(' '))}</em>`;
    document.getElementById('heroCity').textContent = `${event.city.toUpperCase()} · ${event.category.toUpperCase()}`;
    document.getElementById('heroDate').textContent = formatDate(event.date).toUpperCase();
    document.getElementById('heroIndex').textContent = `${String(activeIndex + 1).padStart(2, '0')} / ${String(featured.length).padStart(2, '0')}`;
    controls.forEach(button => { button.disabled = featured.length < 2; });
    openButton.disabled = false;
  }

  function setEvents(nextEvents) {
    featured = nextEvents
      .filter(event => event.tickets.some(ticket => ticket.remaining > 0))
      .slice(0, 4);
    activeIndex = Math.min(activeIndex, Math.max(0, featured.length - 1));
    render();
  }

  controls[0].addEventListener('click', () => {
    if (featured.length < 2) return;
    activeIndex = (activeIndex - 1 + featured.length) % featured.length;
    render();
  });
  controls[1].addEventListener('click', () => {
    if (featured.length < 2) return;
    activeIndex = (activeIndex + 1) % featured.length;
    render();
  });
  document.getElementById('heroEventButton').addEventListener('click', () => {
    if (featured[activeIndex]) onOpenEvent(featured[activeIndex].id);
  });

  const carousel = card.closest('.hero-art');
  carousel.addEventListener('mouseenter', () => { pointerInside = true; });
  carousel.addEventListener('mouseleave', () => { pointerInside = false; });
  carousel.addEventListener('focusin', () => { focusInside = true; });
  carousel.addEventListener('focusout', event => {
    if (!carousel.contains(event.relatedTarget)) focusInside = false;
  });
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.setInterval(() => {
      if (pointerInside || focusInside || document.hidden || featured.length < 2) return;
      activeIndex = (activeIndex + 1) % featured.length;
      render();
    }, 6000);
  }

  setEvents(events);
  return { setEvents };
}
