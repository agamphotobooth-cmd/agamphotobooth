const STORAGE_KEY = 'agam_bridge_url';
export const DEFAULT_BRIDGE_URL = (
  import.meta.env.VITE_BRIDGE_URL || 'http://127.0.0.1:4321'
).replace(/\/$/, '');

export function getBridgeUrl() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return (saved || DEFAULT_BRIDGE_URL).replace(/\/$/, '');
  } catch {
    return DEFAULT_BRIDGE_URL;
  }
}

export function setBridgeUrl(url) {
  const cleaned = (url || '').trim().replace(/\/$/, '') || DEFAULT_BRIDGE_URL;
  try {
    if (cleaned === DEFAULT_BRIDGE_URL) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, cleaned);
    }
  } catch {
    // Ignore storage errors
  }
  return cleaned;
}
