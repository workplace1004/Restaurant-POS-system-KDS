import { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { KdsPage } from './kds/KdsPage.jsx';
import { KdsLoginPage } from './KdsLoginPage.jsx';
import { getApiPrefix, getBackendOrigin } from './backendConfig.js';

const SESSION_KEY = 'pos.kds.stationSession';
/** Seeded kitchen for overview login — full ALL + station tabs, not a single station lock. */
const KDS_ADMIN_KITCHEN_ID = 'kitchen-kds-admin';

function loadSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (s && typeof s.kitchenId === 'string' && s.kitchenId) {
      return { kitchenId: s.kitchenId, name: typeof s.name === 'string' ? s.name : '' };
    }
  } catch {
    /* ignore */
  }
  return null;
}

function saveSession(session) {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    /* ignore */
  }
}

function clearSession() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

export default function App() {
  const [session, setSession] = useState(() => loadSession());
  const [orders, setOrders] = useState([]);
  const [socket, setSocket] = useState(null);
  const apiPrefix = getApiPrefix();

  useEffect(() => {
    const origin =
      typeof window !== 'undefined' ? getBackendOrigin() || window.location.origin : undefined;
    const s = io(origin, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 12,
      reconnectionDelay: 2500,
      reconnectionDelayMax: 20000,
      timeout: 20000
    });
    setSocket(s);
    return () => {
      s.removeAllListeners();
      s.close();
    };
  }, []);

  const fetchOrders = useCallback(async () => {
    const prefix = getApiPrefix();
    const res = await fetch(`${prefix}/orders`, { cache: 'no-store' });
    const data = await res.json().catch(() => []);
    if (Array.isArray(data)) setOrders(data);
  }, []);

  useEffect(() => {
    if (!session) return;
    fetchOrders();
  }, [session, fetchOrders]);

  useEffect(() => {
    if (!socket?.on) return;
    const onOrder = () => fetchOrders();
    socket.on('order:updated', onOrder);
    socket.on('orders:cleared', fetchOrders);
    socket.on('table-saved-orders:updated', onOrder);
    return () => {
      socket.off('order:updated', onOrder);
      socket.off('orders:cleared', fetchOrders);
      socket.off('table-saved-orders:updated', onOrder);
    };
  }, [fetchOrders]);

  const handleLoggedIn = useCallback((payload) => {
    const next = { kitchenId: payload.kitchenId, name: payload.name || payload.kitchenId };
    saveSession(next);
    setSession(next);
  }, []);

  const handleLogout = useCallback(() => {
    clearSession();
    setSession(null);
  }, []);

  if (!session) {
    return <KdsLoginPage apiPrefix={apiPrefix} onLoggedIn={handleLoggedIn} />;
  }

  const adminSession = session.kitchenId === KDS_ADMIN_KITCHEN_ID;

  return (
    <KdsPage
      standalone
      apiPrefix={apiPrefix}
      orders={orders}
      fetchOrders={fetchOrders}
      socket={socket}
      stationKitchenId={adminSession ? null : session.kitchenId}
      stationKitchenName={adminSession ? null : session.name}
      standaloneAdminSession={adminSession}
      onStationLogout={handleLogout}
      loggedInKitchenId={session.kitchenId}
      loggedInKitchenName={session.name}
    />
  );
}
