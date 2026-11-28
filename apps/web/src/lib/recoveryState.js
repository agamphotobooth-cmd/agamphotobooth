const RECOVERY_KEY = 'agam-recovery-session';
const RECOVERY_WINDOW_MS = 30 * 60 * 1000;

export function getRecoveryUserId() {
  try {
    const state = JSON.parse(window.sessionStorage.getItem(RECOVERY_KEY) || 'null');
    if (typeof state?.userId === 'string' && state.expiresAt > Date.now()) {
      return state.userId;
    }
  } catch {
    // Ignore stale or malformed tab state.
  }
  window.sessionStorage.removeItem(RECOVERY_KEY);
  return null;
}

export function markRecoveryPending(userId) {
  if (!userId) return;
  window.sessionStorage.setItem(
    RECOVERY_KEY,
    JSON.stringify({ userId, expiresAt: Date.now() + RECOVERY_WINDOW_MS })
  );
}

export function clearRecoveryPending() {
  window.sessionStorage.removeItem(RECOVERY_KEY);
}
