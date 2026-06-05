const APP_DATA_KEY = "tanay_agro_app_data";
const SESSION_KEY = "tanay_agro_session";
const THEME_KEY = "tanay_agro_theme";

export function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function getItem<T>(key: string): T | null {
  if (!isBrowser()) return null;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function setItem<T>(key: string, value: T): void {
  if (!isBrowser()) return;
  localStorage.setItem(key, JSON.stringify(value));
}

export function removeItem(key: string): void {
  if (!isBrowser()) return;
  localStorage.removeItem(key);
}

export function getSessionItem<T>(key: string): T | null {
  if (!isBrowser()) return null;
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function setSessionItem<T>(key: string, value: T): void {
  if (!isBrowser()) return;
  sessionStorage.setItem(key, JSON.stringify(value));
}

export function removeSessionItem(key: string): void {
  if (!isBrowser()) return;
  sessionStorage.removeItem(key);
}

export const STORAGE_KEYS = {
  APP_DATA: APP_DATA_KEY,
  SESSION: SESSION_KEY,
  THEME: THEME_KEY,
} as const;
