import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getBackendOrigin, isNonRoutableBackendHost, setBackendOrigin } from './backendConfig.js';

const PIN_LEN = 4;
const TOAST_MS = 4500;

const NUM_KEYS = ['7', '8', '9', '4', '5', '6', '1', '2', '3'];

function ErrorToast({ message, onDismiss }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="pointer-events-auto fixed top-4 right-4 z-[200] flex max-w-[min(90vw,320px)] items-start gap-3 rounded-xl border border-red-500/40 bg-[#2a1515] px-4 py-3 shadow-2xl animate-[kdsToastIn_0.25s_ease-out]"
    >
      <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-600 text-sm font-bold text-white">
        !
      </span>
      <p className="text-sm font-medium leading-snug text-red-100">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-red-200 hover:bg-white/10"
        aria-label="Dismiss"
      >
        ✕
      </button>
      <style>{`
        @keyframes kdsToastIn {
          from { opacity: 0; transform: translateX(12px); }
          to { opacity: 1; transform: translateX(0); }
        }
      `}</style>
    </div>
  );
}

const TITLE_TAP_RESET_MS = 2000;
const BACKEND_REACH_TIMEOUT_MS = 10000;

const ERR_NO_BACKEND = 'No backend response.';
const ERR_BAD_IP_PORT = 'Incorrect IP or PORT.';

function parseHostPortForForm(origin) {
  const o = String(origin || '').trim();
  if (!o) return { host: '', port: '5000' };
  try {
    if (o.includes('://')) {
      const u = new URL(o);
      return {
        host: u.hostname,
        port: u.port || (u.protocol === 'https:' ? '443' : '80')
      };
    }
  } catch {
    /* fall through */
  }
  const idx = o.lastIndexOf(':');
  if (idx > 0 && /^\d+$/.test(o.slice(idx + 1))) {
    return { host: o.slice(0, idx), port: o.slice(idx + 1) };
  }
  return { host: o, port: '5000' };
}

function buildOriginFromForm(hostRaw, portRaw) {
  const host = String(hostRaw || '').trim();
  const port = String(portRaw || '').trim();
  if (!host) return '';
  if (/^https?:\/\//i.test(host)) {
    const u = new URL(host);
    if (port) u.port = port;
    return `${u.protocol}//${u.host}`;
  }
  const p = port || '5000';
  return `http://${host}:${p}`;
}

function BackendUrlModal({ open, onClose, initialHost, initialPort }) {
  const [host, setHost] = useState(initialHost);
  const [port, setPort] = useState(initialPort);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!open) return;
    setHost(initialHost);
    setPort(initialPort);
    setError('');
    setChecking(false);
  }, [open, initialHost, initialPort]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const preview = (() => {
    try {
      const o = buildOriginFromForm(host, port);
      if (!o) return '';
      return new URL(o).origin;
    } catch {
      return '';
    }
  })();

  const handleSave = async () => {
    setError('');
    let origin = '';
    try {
      origin = buildOriginFromForm(host, port);
      if (!origin) {
        setError(ERR_BAD_IP_PORT);
        return;
      }
      const u = new URL(origin);
      if (!u.hostname) {
        setError(ERR_BAD_IP_PORT);
        return;
      }
      if (isNonRoutableBackendHost(u.hostname)) {
        setError(ERR_BAD_IP_PORT);
        return;
      }
    } catch {
      setError(ERR_BAD_IP_PORT);
      return;
    }

    setChecking(true);
    const ctrl = new AbortController();
    const t = window.setTimeout(() => ctrl.abort(), BACKEND_REACH_TIMEOUT_MS);
    try {
      let res = await fetch(`${origin}/api/health`, {
        method: 'GET',
        signal: ctrl.signal,
        cache: 'no-store'
      });
      if (res.status === 404) {
        res = await fetch(`${origin}/api/kitchens`, {
          method: 'GET',
          signal: ctrl.signal,
          cache: 'no-store'
        });
      }
      window.clearTimeout(t);
      if (!res.ok) {
        setError(ERR_NO_BACKEND);
        setChecking(false);
        return;
      }
      if (res.url.includes('/api/health')) {
        const body = await res.json().catch(() => null);
        if (!body || body.ok !== true) {
          setError(ERR_NO_BACKEND);
          setChecking(false);
          return;
        }
      }
    } catch {
      window.clearTimeout(t);
      setError(ERR_NO_BACKEND);
      setChecking(false);
      return;
    }

    setBackendOrigin(origin);
    window.location.reload();
  };

  return (
    <div
      className="fixed inset-0 z-[400] flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kds-backend-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#1e1e1e] p-6 shadow-2xl">
        <h2 id="kds-backend-modal-title" className="text-lg font-bold text-white">
          Backend server
        </h2>
        <p className="mt-1 text-sm text-white/55">
          Enter the <span className="text-white/85">server PC&apos;s LAN IPv4</span> from{' '}
          <span className="font-mono text-white/70">ipconfig</span> (not{' '}
          <span className="font-mono text-white/70">0.0.0.0</span>). Port is usually{' '}
          <span className="text-white/80">5000</span>. The Node backend must be running on that PC.
        </p>

        <label className="mt-5 block text-xs font-semibold uppercase tracking-wide text-white/50">
          Host / IP
        </label>
        <input
          type="text"
          value={host}
          onChange={(e) => setHost(e.target.value)}
          placeholder="192.168.1.20 or http://server.local"
          autoComplete="off"
          className="mt-2 w-full rounded-xl border border-white/15 bg-[#2d2d2d] px-4 py-3 text-white outline-none focus-visible:border-[#c0392b] focus-visible:ring-2 focus-visible:ring-[#c0392b]/40"
        />

        <label className="mt-4 block text-xs font-semibold uppercase tracking-wide text-white/50">
          Port
        </label>
        <input
          type="text"
          inputMode="numeric"
          value={port}
          onChange={(e) => setPort(e.target.value.replace(/[^\d]/g, ''))}
          placeholder="5000"
          className="mt-2 w-full rounded-xl border border-white/15 bg-[#2d2d2d] px-4 py-3 text-white outline-none focus-visible:border-[#c0392b] focus-visible:ring-2 focus-visible:ring-[#c0392b]/40"
        />

        {preview ? (
          <p className="mt-3 text-xs text-white/45">
            Connect to: <span className="font-mono text-white/75">{preview}</span>
          </p>
        ) : null}

        {error ? (
          <p className="mt-3 text-sm font-medium text-red-300" role="alert">
            {error}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={checking}
            className="rounded-xl bg-[#c0392b] px-5 py-3 text-sm font-bold text-white hover:bg-[#a93226] disabled:opacity-50"
          >
            {checking ? 'Checking…' : 'Save & reload'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/20 bg-transparent px-5 py-3 text-sm font-semibold text-white hover:bg-white/10"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export function KdsLoginPage({ apiPrefix = '/api', onLoggedIn }) {
  const KITCHENS_URL = useMemo(() => `${apiPrefix}/kitchens`, [apiPrefix]);
  const VERIFY_URL = useMemo(() => `${apiPrefix}/kitchens/verify-pin`, [apiPrefix]);

  const [kitchens, setKitchens] = useState([]);
  const [kitchenId, setKitchenId] = useState('');
  const [kitchenMenuOpen, setKitchenMenuOpen] = useState(false);
  const [pin, setPin] = useState('');
  const [loadingList, setLoadingList] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [backendModalOpen, setBackendModalOpen] = useState(false);
  const kitchenPickerRef = useRef(null);
  const verifySeq = useRef(0);
  const titleTapRef = useRef({ count: 0, timer: null });

  const { host: formHost, port: formPort } = useMemo(
    () => parseHostPortForForm(getBackendOrigin()),
    [backendModalOpen]
  );

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
  }, []);

  const dismissToast = useCallback(() => setToastMessage(''), []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(dismissToast, TOAST_MS);
    return () => clearTimeout(t);
  }, [toastMessage, dismissToast]);

  useEffect(() => {
    if (!kitchenMenuOpen) return;
    const onDoc = (e) => {
      if (!kitchenPickerRef.current?.contains(e.target)) setKitchenMenuOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [kitchenMenuOpen]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingList(true);
      try {
        const res = await fetch(KITCHENS_URL);
        const data = await res.json().catch(() => []);
        if (!res.ok || cancelled) return;
        const list = Array.isArray(data) ? data : [];
        const shown = list.filter((k) => k?.id);
        setKitchens(shown);
        if (shown.length) setKitchenId((prev) => prev || shown[0].id);
      } catch {
        if (!cancelled) setKitchens([]);
      } finally {
        if (!cancelled) setLoadingList(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [KITCHENS_URL]);

  const appendDigit = useCallback(
    (d) => {
      if (verifying) return;
      dismissToast();
      setPin((p) => (p.length >= PIN_LEN ? p : `${p}${d}`));
    },
    [verifying, dismissToast]
  );

  const backspace = useCallback(() => {
    if (verifying) return;
    dismissToast();
    setPin((p) => p.slice(0, -1));
  }, [verifying, dismissToast]);

  const clearPin = useCallback(() => {
    if (verifying) return;
    verifySeq.current += 1;
    setVerifying(false);
    dismissToast();
    setPin('');
  }, [verifying, dismissToast]);

  const selectKitchen = useCallback(
    (id) => {
      verifySeq.current += 1;
      setVerifying(false);
      setKitchenId(id);
      setKitchenMenuOpen(false);
      dismissToast();
      setPin('');
    },
    [dismissToast]
  );

  useEffect(() => {
    if (pin.length !== PIN_LEN) return;
    if (!kitchenId || loadingList || kitchens.length === 0) return;

    const seq = ++verifySeq.current;
    setVerifying(true);

    (async () => {
      try {
        const res = await fetch(VERIFY_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ kitchenId, pin: pin.trim() })
        });
        const data = await res.json().catch(() => ({}));
        if (seq !== verifySeq.current) return;

        if (!res.ok) {
          showToast(data?.error || 'Invalid PIN');
          setPin('');
          return;
        }
        onLoggedIn?.({
          kitchenId: data.id,
          name: data.name || data.id,
          productIds: data.productIds
        });
      } catch {
        if (seq !== verifySeq.current) return;
        showToast('Could not reach server');
        setPin('');
      } finally {
        if (seq === verifySeq.current) setVerifying(false);
      }
    })();
  }, [pin, kitchenId, loadingList, kitchens.length, onLoggedIn, showToast]);

  const onTitleTap = useCallback(() => {
    const r = titleTapRef.current;
    if (r.timer) clearTimeout(r.timer);
    r.count += 1;
    if (r.count >= 5) {
      r.count = 0;
      r.timer = null;
      setBackendModalOpen(true);
      return;
    }
    r.timer = setTimeout(() => {
      r.count = 0;
      r.timer = null;
    }, TITLE_TAP_RESET_MS);
  }, []);

  const selectedKitchen = kitchens.find((k) => k.id === kitchenId);
  const triggerLabel = loadingList
    ? 'Loading kitchens…'
    : kitchens.length === 0
      ? 'No kitchens available'
      : selectedKitchen?.name || selectedKitchen?.id || 'Select kitchen';

  return (
    <div className="relative flex min-h-full w-full flex-col items-center justify-center bg-[#121212] px-4 py-8 text-white">
      <ErrorToast message={toastMessage} onDismiss={dismissToast} />

      <BackendUrlModal
        open={backendModalOpen}
        onClose={() => setBackendModalOpen(false)}
        initialHost={formHost}
        initialPort={formPort}
      />

      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#1e1e1e] p-6 shadow-2xl">
        <h1 className="text-center text-3xl font-bold tracking-tight text-white">
          <button
            type="button"
            onClick={onTitleTap}
            className="rounded-lg px-2 py-1 outline-none focus-visible:ring-2 focus-visible:ring-[#c0392b]/60"
            aria-label="KDS — tap five times to set backend server"
          >
            KDS
          </button>
        </h1>
        <p className="mt-1 text-center text-sm text-white/60">Kitchen display — sign in</p>

        <label className="mt-8 block text-xs font-semibold uppercase tracking-wide text-white/50">
          Kitchen
        </label>
        <div ref={kitchenPickerRef} className="relative z-30 mt-2">
          <button
            type="button"
            disabled={loadingList || kitchens.length === 0}
            onClick={() => setKitchenMenuOpen((o) => !o)}
            className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/15 bg-[#2d2d2d] px-4 py-3.5 text-left text-lg font-medium text-white outline-none transition-colors hover:border-white/25 hover:bg-[#333] focus-visible:border-[#c0392b] focus-visible:ring-2 focus-visible:ring-[#c0392b]/50 disabled:cursor-not-allowed disabled:opacity-45"
            aria-expanded={kitchenMenuOpen}
            aria-haspopup="listbox"
          >
            <span className="truncate">{triggerLabel}</span>
            <svg
              className={`h-5 w-5 shrink-0 text-white/60 transition-transform ${kitchenMenuOpen ? 'rotate-180' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {kitchenMenuOpen && kitchens.length > 0 ? (
            <ul
              className="kds-dark-scrollbar absolute left-0 right-0 z-50 mt-2 max-h-52 overflow-y-auto rounded-xl border border-white/10 bg-[#262626] py-1 shadow-2xl"
              role="listbox"
            >
              {kitchens.map((k) => {
                const active = k.id === kitchenId;
                return (
                  <li key={k.id} role="option" aria-selected={active}>
                    <button
                      type="button"
                      onClick={() => selectKitchen(k.id)}
                      className={`flex w-full items-center px-4 py-3 text-left text-base transition-colors ${
                        active
                          ? 'bg-[#c0392b]/25 text-white border-l-[3px] border-[#c0392b] pl-[13px]'
                          : 'border-l-[3px] border-transparent text-white/90 hover:bg-white/8'
                      }`}
                    >
                      <span className="truncate font-medium">{k.name || k.id}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>

        <label className="mt-6 block text-xs font-semibold uppercase tracking-wide text-white/50">
          PIN ({PIN_LEN} digits)
        </label>
        <div
          className={`mt-2 flex min-h-[52px] w-full items-center justify-center rounded-xl border bg-[#2d2d2d] px-4 text-2xl font-semibold tracking-[0.45em] text-white ${
            verifying ? 'border-[#c0392b]/60' : 'border-white/15'
          }`}
          aria-live="polite"
        >
          {verifying ? (
            <span className="tracking-normal text-base text-white/70">Checking…</span>
          ) : pin ? (
            '•'.repeat(pin.length)
          ) : (
            <span className="text-white/30 tracking-normal">Enter {PIN_LEN}-digit PIN</span>
          )}
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3">
          {NUM_KEYS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => appendDigit(d)}
              disabled={verifying || loadingList || kitchens.length === 0}
              className="h-14 rounded-xl bg-[#2d2d2d] text-2xl font-semibold text-white shadow active:bg-[#c0392b] disabled:opacity-40"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={clearPin}
            disabled={verifying}
            className="h-14 rounded-xl bg-[#3d3d3d] text-sm font-bold uppercase tracking-wide text-white active:bg-[#c0392b] disabled:opacity-40"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => appendDigit('0')}
            disabled={verifying || loadingList || kitchens.length === 0}
            className="h-14 rounded-xl bg-[#2d2d2d] text-2xl font-semibold text-white active:bg-[#c0392b] disabled:opacity-40"
          >
            0
          </button>
          <button
            type="button"
            onClick={backspace}
            disabled={verifying}
            className="h-14 rounded-xl bg-[#3d3d3d] text-sm font-bold text-white active:bg-[#c0392b] disabled:opacity-40"
          >
            ⌫
          </button>
        </div>
      </div>
    </div>
  );
}
