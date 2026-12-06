const GERAN5_UNLOCK_STORAGE_KEY = 'airdef_geran5_unlocked_v1';

export function isGeran5Unlocked(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    return window.localStorage.getItem(GERAN5_UNLOCK_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setGeran5Unlocked(unlocked: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (unlocked) {
      window.localStorage.setItem(GERAN5_UNLOCK_STORAGE_KEY, '1');
    } else {
      window.localStorage.removeItem(GERAN5_UNLOCK_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota / privacy mode errors
  }
}
