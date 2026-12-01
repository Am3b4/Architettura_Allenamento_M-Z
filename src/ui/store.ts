// Single shared Store for the UI (IndexedDB, or memory if unavailable).
import { openStore, type Store } from '../storage';

let store: Promise<Store> | null = null;

export function getStore(): Promise<Store> {
  store ??= openStore(undefined, () => {
    store = null;
  });
  return store;
}

export function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}
