import { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { KdsPage } from '@pos-kds/KdsPage.jsx';
import { KdsLoginPage } from './KdsLoginPage.jsx';

const API = '/api';
const SESSION_KEY = 'pos.kds.stationSession';

const socket = io(typeof window !== 'undefined' ? window.location.origin : undefined, {
  path: '/socket.io'
});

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

  const fetchOrders = useCallback(async () => {
    const res = await fetch(`${API}/orders`);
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
    return () => {
      socket.off('order:updated', onOrder);
      socket.off('orders:cleared', fetchOrders);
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
    return <KdsLoginPage onLoggedIn={handleLoggedIn} />;
  }

  return (
    <KdsPage
      standalone
      orders={orders}
      fetchOrders={fetchOrders}
      socket={socket}
      stationKitchenId={session.kitchenId}
      stationKitchenName={session.name}
      onStationLogout={handleLogout}
    />
  );
}
