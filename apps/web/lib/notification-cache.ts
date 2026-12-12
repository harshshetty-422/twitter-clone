import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";

// A coordinator belongs to one provider lease. resetQueries cancels in-flight
// queries, discards old cursor pages and refetches active observers from page 1.
const coordinators = new WeakMap<QueryClient, WeakMap<() => boolean, () => void>>();
export function createNotificationInvalidator(client: QueryClient, userId: string, lease: { isActive: () => boolean }) {
  let byLease = coordinators.get(client);
  if (!byLease) { byLease = new WeakMap(); coordinators.set(client, byLease); }
  const existing = byLease.get(lease.isActive); if (existing) return existing;
  let queued = false;
  const invalidate = () => {
    if (queued || !lease.isActive()) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      if (!lease.isActive()) return;
      void client.resetQueries({ queryKey: queryKeys.notifications(userId) });
    });
  };
  byLease.set(lease.isActive, invalidate);
  return invalidate;
}
