import { categories } from '../data/events.js';
import { $ } from './ui.js';

export function openOrganizerDialog() {
  const minDate = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000)
    .toISOString().slice(0, 10);
  $('#organizerContent').innerHTML = `
    <p class="eyebrow">GITO UNTUK PENYELENGGARA</p>
    <h2 class="dialog-title" id="organizerTitle">Bawa acaramu<br /><em>lebih dekat.</em></h2>
    <p class="dialog-lede">Buat acara demo. Data acara disimpan di server lokal dan langsung muncul di katalog.</p>
    <form class="dialog-form organizer-form" id="organizerForm">
      <label>Nama acara<input name="title" required minlength="3" maxlength="100" placeholder="Contoh: Pesta Musik Sore" /></label>
      <div class="form-row">
        <label>Kategori<select name="category" required>${categories.map(category => `<option>${category}</option>`).join('')}</select></label>
        <label>Kota<input name="city" required minlength="2" maxlength="60" placeholder="Jakarta" /></label>
      </div>
      <label>Lokasi<input name="venue" required minlength="2" maxlength="100" placeholder="Nama venue atau tempat" /></label>
      <div class="form-row">
        <label>Tanggal<input name="date" type="date" required min="${minDate}" /></label>
        <label>Waktu<input name="time" type="time" required /></label>
      </div>
      <label>Deskripsi<textarea name="description" required minlength="20" maxlength="700" placeholder="Ceritakan pengalaman yang akan didapat pengunjung."></textarea></label>
      <div class="form-row">
        <label>Nama tiket<input name="ticketName" required maxlength="60" value="Tiket Reguler" /></label>
        <label>Harga (Rp)<input name="price" type="number" min="0" max="50000000" step="1000" required value="75000" /></label>
      </div>
      <label>Jumlah tiket tersedia<input name="capacity" type="number" min="1" max="10000" step="1" required value="100" /></label>
      <button class="button button--navy" type="submit">Terbitkan acara demo <span aria-hidden="true">↗</span></button>
      <p class="form-note" id="organizerMessage">Acara demo ini hanya tersimpan di server lokal. Tidak ada akun atau pembayaran sungguhan.</p>
    </form>`;
  document.getElementById('organizerForm').elements.date.value = minDate;
}

export async function createOrganizerEvent(form) {
  const data = Object.fromEntries(new FormData(form));
  const response = await fetch('/api/events', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      ...data,
      price: Number(data.price),
      capacity: Number(data.capacity),
    }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Acara belum dapat disimpan.');
  return result;
}
