import { api } from './api.js';

const key = 'trippilot.guest-preview';
let temporary;
let expiry;

export function rememberPreview(fields) {
  temporary = { fields, previewId: crypto.randomUUID(), expires: Date.now() + 3600000 };
  clearTimeout(expiry);
  expiry = setTimeout(forgetPreview, 3600000);
  try { sessionStorage.setItem(key, JSON.stringify(temporary)); } catch { /* Private browsing can disable storage. */ }
}

export function forgetPreview() {
  clearTimeout(expiry);
  temporary = null;
  try { sessionStorage.removeItem(key); } catch { /* Memory-only session. */ }
}

export function pendingPreview() {
  let value = temporary;
  try { value ??= JSON.parse(sessionStorage.getItem(key)); } catch { /* Ignore invalid entries. */ }
  if (value?.expires <= Date.now()) { forgetPreview(); return null; }
  return value?.expires > Date.now() && typeof value.fields?.destination === 'string' ? value : null;
}

export async function importPreview({ previewId, fields }) {
  const { tripId } = await api.post('/trips/import', { previewId, fields });
  forgetPreview();
  return '/trips/' + tripId;
}
