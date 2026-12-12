"use client";

import { useMemo } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePrivateSession } from "@/components/query-provider";
import { createNotificationInvalidator } from "@/lib/notification-cache";
import { fetchNotifications, fetchUnreadCount, markAllNotificationsRead, markNotificationRead, uniqueNotifications, type NotificationFilter } from "@/lib/notifications";
import { queryKeys } from "@/lib/query-keys";
import { sessionMutationOptions } from "@/lib/session-mutation";

export function useNotificationInvalidation() {
  const session = usePrivateSession(); const client = useQueryClient();
  const userId = session?.userId; const isActive = session?.isActive;
  return useMemo(() => userId && isActive ? createNotificationInvalidator(client, userId, { isActive }) : () => {}, [client, userId, isActive]);
}

export function useNotifications(filter: NotificationFilter) {
  const session = usePrivateSession(); const userId = session?.userId ?? "";
  const query = useInfiniteQuery({ queryKey: queryKeys.notificationList(userId, filter), enabled: !!session && session.isActive(), initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => { if (!session || !session.isActive()) throw new Error("Session unavailable"); return fetchNotifications(session.api, filter, pageParam, signal); },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  return { ...query, items: uniqueNotifications(query.data?.pages ?? []) };
}

export function useUnreadNotificationCount() {
  const session = usePrivateSession(); const userId = session?.userId ?? "";
  return useQuery({ queryKey: queryKeys.notificationCount(userId), enabled: !!session && session.isActive(),
    queryFn: ({ signal }) => { if (!session || !session.isActive()) throw new Error("Session unavailable"); return fetchUnreadCount(session.api, signal); },
  });
}

export function useMarkNotificationRead() {
  const session = usePrivateSession(); const invalidate = useNotificationInvalidation();
  const lease = session ?? { isActive: () => false };
  const mutation = useMutation(sessionMutationOptions<{ ok: true }, Error, string, unknown>(lease, {
    mutationFn: (id) => { if (!session || !session.isActive()) throw new Error("Session unavailable"); return markNotificationRead(session.api, id); },
  }, { onSettled: (effects) => { effects.commit(() => { invalidate(); return undefined; }); } }));
  return { markRead: (id: string) => mutation.mutate(id), isPending: mutation.isPending, isError: mutation.isError, error: mutation.error, reset: mutation.reset };
}

export function useMarkAllNotificationsRead() {
  const session = usePrivateSession(); const invalidate = useNotificationInvalidation();
  const lease = session ?? { isActive: () => false };
  const mutation = useMutation(sessionMutationOptions<{ ok: true }, Error, void, unknown>(lease, {
    mutationFn: () => { if (!session || !session.isActive()) throw new Error("Session unavailable"); return markAllNotificationsRead(session.api); },
  }, { onSettled: (effects) => { effects.commit(() => { invalidate(); return undefined; }); } }));
  return { markAllRead: () => mutation.mutate(), isPending: mutation.isPending, isError: mutation.isError, error: mutation.error, reset: mutation.reset };
}
