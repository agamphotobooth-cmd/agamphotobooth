const REMEMBER_KEY = 'agam-remember-session';

export function getRememberSession() {
  return window.localStorage.getItem(REMEMBER_KEY) !== 'false';
}

export function setRememberSession(remember) {
  window.localStorage.setItem(REMEMBER_KEY, String(remember));
}

function selectedStorage() {
  return getRememberSession() ? window.localStorage : window.sessionStorage;
}

export const authStorage = {
  getItem(key) {
    return selectedStorage().getItem(key);
  },
  setItem(key, value) {
    const selected = selectedStorage();
    selected.setItem(key, value);
    (selected === window.localStorage ? window.sessionStorage : window.localStorage).removeItem(key);
  },
  removeItem(key) {
    window.localStorage.removeItem(key);
    window.sessionStorage.removeItem(key);
  },
};
