import { useCallback, useEffect, useRef, useState } from 'react';

const API = '/api';
const KITCHENS_URL = `${API}/kitchens`;
const VERIFY_URL = `${API}/kitchens/verify-pin`;
const PIN_LEN = 4;
const TOAST_MS = 4500;

/** Same id as Control / KdsPage — not a physical station. */
const KDS_ADMIN_KITCHEN_ID = 'kitchen-kds-admin';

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

export function KdsLoginPage({ onLoggedIn }) {
  const [kitchens, setKitchens] = useState([]);
  const [kitchenId, setKitchenId] = useState('');
  const [kitchenMenuOpen, setKitchenMenuOpen] = useState(false);
  const [pin, setPin] = useState('');
  const [loadingList, setLoadingList] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const kitchenPickerRef = useRef(null);
  const verifySeq = useRef(0);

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
        const shown = list.filter((k) => k?.id && k.id !== KDS_ADMIN_KITCHEN_ID);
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
  }, []);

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
    dismissToast();
    setPin('');
  }, [verifying, dismissToast]);

  const selectKitchen = useCallback(
    (id) => {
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

  const selectedKitchen = kitchens.find((k) => k.id === kitchenId);
  const triggerLabel = loadingList
    ? 'Loading kitchens…'
    : kitchens.length === 0
      ? 'No kitchens available'
      : selectedKitchen?.name || selectedKitchen?.id || 'Select kitchen';

  return (
    <div className="relative flex min-h-full w-full flex-col items-center justify-center bg-[#121212] px-4 py-8 text-white">
      <ErrorToast message={toastMessage} onDismiss={dismissToast} />

      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#1e1e1e] p-6 shadow-2xl">
        <h1 className="text-center text-3xl font-bold tracking-tight text-white">KDS</h1>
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
              className="absolute left-0 right-0 z-50 mt-2 max-h-52 overflow-y-auto rounded-xl border border-white/10 bg-[#262626] py-1 shadow-2xl [scrollbar-width:thin]"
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
