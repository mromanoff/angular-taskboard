/**
 * The browser can refuse storage, for example when cookies are blocked, and even reading
 * `localStorage` throws then. The app has to work without it.
 */
export function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    console.warn(`Could not save ${key}:`, error);
  }
}
