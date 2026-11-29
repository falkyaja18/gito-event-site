export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
import { renderAccountsDialog } from './accounts.js';

export function formatCurrency(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(value) {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(`${value}T12:00:00`));
}

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

let toastTimer;

export function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2800);
}

export function openDialog(id) {
  const dialog = document.getElementById(id);
  if (!dialog.open) dialog.showModal();
}

export function closeDialog(dialog) {
  dialog?.close();
}

export function renderAccountDialog() {
  $('#accountContent').innerHTML = `
    <p class="eyebrow">SELAMAT DATANG DI GITO</p>
    <h2 class="dialog-title" id="accountTitle">Bertemu lagi.</h2>
    <p class="dialog-lede">Masuk untuk menyimpan acara dan mengelola tiket. Akun sungguhan belum tersedia di pratinjau ini.</p>
    <form class="dialog-form" id="accountForm">
      <label>Email<input name="email" type="email" autocomplete="email" required placeholder="nama@email.com" /></label>
      <label>Kata sandi<input name="password" type="password" autocomplete="current-password" required minlength="6" placeholder="Minimal 6 karakter" /></label>
      <button class="button button--navy" type="submit">Lanjutkan <span aria-hidden=\"true\">↗</span></button>
      <button class="button button--navy" type="button" onclick="renderAccountsDialog()">Daftar Akun</button>
      <p class="form-note">Formulir demo ini tidak membuat akun dan tidak menyimpan kata sandi.</p>
    </form>`;
  openDialog('accountDialog');
}
