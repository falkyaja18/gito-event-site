function readLocal(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export const state = {
  events: [],
  category: 'Semua',
  city: 'all',
  date: 'all',
  search: '',
  sort: 'recommended',
  savedOnly: false,
  visible: 6,
  selectedEvent: null,
  quantities: {},
  featuredIndex: 0,
};

export const favorites = readLocal('gito-favorites', []);
export const purchased = readLocal('gito-tickets', []);

export function saveFavorites() {
  saveLocal('gito-favorites', favorites);
}

export function savePurchased() {
  saveLocal('gito-tickets', purchased);
}

function saveLocal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
