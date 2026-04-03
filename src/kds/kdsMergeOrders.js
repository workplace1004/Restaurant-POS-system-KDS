import { getKitchenTimerStartAt } from './kdsUtils.js';

const MERGE_PREFIX = 'kds-merge:';

/** @param {string} tableId */
export function kdsMergedOrderId(tableId) {
  return `${MERGE_PREFIX}${String(tableId)}`;
}

export function isKdsMergedOrder(order) {
  return Boolean(order?._kdsMergedOrderIds?.length);
}

/**
 * Combine multiple open orders on the same table into one KDS ticket (same table = one bon).
 * Items keep `_kdsSourceOrderId` so line state PATCHes target the real backend order.
 */
export function mergeKdsOrdersByTable(orders) {
  if (!Array.isArray(orders) || orders.length === 0) return [];

  const withTable = [];
  const withoutTable = [];
  for (const o of orders) {
    const tid = o?.tableId != null && o.tableId !== '' ? String(o.tableId) : '';
    if (tid) withTable.push(o);
    else withoutTable.push(o);
  }

  const byTable = new Map();
  for (const o of withTable) {
    const tid = String(o.tableId);
    if (!byTable.has(tid)) byTable.set(tid, []);
    byTable.get(tid).push(o);
  }

  const merged = [];
  for (const [, group] of byTable) {
    if (group.length === 1) merged.push(group[0]);
    else merged.push(mergeTableGroup(group));
  }

  return [...merged, ...withoutTable];
}

function mergeTableGroup(group) {
  const sorted = [...group].sort(
    (a, b) => new Date(a?.createdAt || 0).getTime() - new Date(b?.createdAt || 0).getTime()
  );
  const primary = sorted[0];
  const tableId = String(primary.tableId);
  const sourceIds = sorted.map((o) => o.id).filter(Boolean);

  const items = [];
  for (const o of sorted) {
    const oid = o.id;
    for (const item of o.items || []) {
      items.push(
        item && typeof item === 'object'
          ? { ...item, _kdsSourceOrderId: oid }
          : item
      );
    }
  }

  return {
    ...primary,
    id: kdsMergedOrderId(tableId),
    items,
    _kdsMergedOrderIds: sourceIds,
    _kdsMergeTableId: tableId
  };
}

/** Earliest kitchen timer among merged source orders (one clock per ticket). */
export function getMergedKitchenTimerStartAt(order, savedKitchenStartByOrderId) {
  if (!isKdsMergedOrder(order)) {
    return getKitchenTimerStartAt(order, savedKitchenStartByOrderId);
  }
  let best = null;
  for (const oid of order._kdsMergedOrderIds) {
    const t = getKitchenTimerStartAt({ ...order, id: oid }, savedKitchenStartByOrderId);
    if (!best || new Date(t).getTime() < new Date(best).getTime()) best = t;
  }
  return best ?? getKitchenTimerStartAt(order, savedKitchenStartByOrderId);
}
