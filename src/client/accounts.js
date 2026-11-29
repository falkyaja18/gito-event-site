// accounts.js – simple "Daftar Akun" dialog (demo only)
// This module provides a function to render a list of demo accounts.
// It does not perform real authentication; the UI matches the existing
// design language (glassmorphism) and uses the same helper utilities.

import { $, openDialog } from './ui.js';

// Sample demo accounts – in a real app this would be fetched from a server.
const demoAccounts = [
  { name: 'Demo User 1', email: 'demo1@example.com' },
  { name: 'Demo User 2', email: 'demo2@example.com' },
  { name: 'Demo User 3', email: 'demo3@example.com' },
];

export function renderAccountsDialog() {
  const container = $('#accountsContent');
  if (!container) return;
  container.innerHTML = `
    <div class="dialog-account-list">
      ${demoAccounts
        .map(
          (acc) => `
          <article class="account-item">
            <h3>${acc.name}</h3>
            <p>${acc.email}</p>
          </article>`
        )
        .join('')}
    </div>
    <button class="button button--navy" type="button" data-close>Akun lain</button>
  `;
  openDialog('accountsDialog');
}
