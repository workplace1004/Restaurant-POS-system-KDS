const STORAGE_KEY = 'pos.kds.backendOrigin';

/** Hostnames browsers cannot use as a connection target (0.0.0.0 = bind-all, not a destination). */
const INVALID_CLIENT_HOSTNAMES = new Set(['0.0.0.0', '::', '[::]']);

/** True for 0.0.0.0 / :: — never use these in the KDS URL field. */
export function isNonRoutableBackendHost(hostname) {
  const h = String(hostname || '').trim().toLowerCase();
  if (!h) return false;
  return INVALID_CLIENT_HOSTNAMES.has(h);
}

function trimTrailingSlash(s) {
  return s.replace(/\/+$/, '');
}

function hostnameOfOrigin(origin) {
  try {
    return new URL(origin).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/** @returns {string} e.g. `http://192.168.1.10:5000` or '' to use same origin */
export function getBackendOrigin() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw == null) return '';
    const t = trimTrailingSlash(String(raw).trim());
    if (!t) return '';
    const host = hostnameOfOrigin(t);
    if (host && isNonRoutableBackendHost(host)) return '';
    return t;
  } catch {
    return '';
  }
}

/** @param {string} origin — full origin without path, e.g. http://host:5000 */
export function setBackendOrigin(origin) {
  const t = trimTrailingSlash(String(origin || '').trim());
  try {
    if (!t) {
      localStorage.removeItem(STORAGE_KEY);
      return;
    }
    const host = hostnameOfOrigin(t);
    if (host && isNonRoutableBackendHost(host)) {
      localStorage.removeItem(STORAGE_KEY);
      return;
    }
    localStorage.setItem(STORAGE_KEY, t);
  } catch {
    /* ignore */
  }
}

/** @returns {string} `/api` or `http://host:5000/api` */
export function getApiPrefix() {
  const o = getBackendOrigin();
  return o ? `${o}/api` : '/api';
}
