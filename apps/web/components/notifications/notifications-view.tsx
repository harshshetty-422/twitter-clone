"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import type { NotificationFilter } from "@/lib/notifications";
import { NotificationItem } from "./notification-item";
import { NotificationTabs } from "./notification-tabs";
import { NotificationsEmpty, NotificationsError, NotificationsLoading } from "./notification-states";
import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications } from "./use-notifications";

export function NotificationsView() {
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const query = useNotifications(filter); const one = useMarkNotificationRead(); const all = useMarkAllNotificationsRead();
  const busy = one.isPending || all.isPending;
  const content = query.isPending ? <NotificationsLoading /> : !query.data ? <NotificationsError retry={() => { void query.refetch(); }} /> : <>
    {query.items.length === 0 && !query.isError && <NotificationsEmpty filter={filter} />}
    {query.items.map((item) => <NotificationItem key={item.id} notification={item} disabled={busy} onMarkRead={one.markRead} />)}
    {query.isError && <NotificationsError retry={() => { if (query.isFetchNextPageError) void query.fetchNextPage(); else void query.refetch(); }} />}
    {query.isFetchingNextPage && <p role="status" className="p-4 text-muted-foreground">Loading more notifications...</p>}
    {query.hasNextPage && !query.isError && <div className="p-4"><Button variant="outline" disabled={query.isFetching || busy} onClick={() => { void query.fetchNextPage({ cancelRefetch: false }); }}>Load more</Button></div>}
  </>;
  return <main id="main-content" tabIndex={-1} className="min-h-screen outline-none">
    <header className="flex min-h-14 items-center justify-between gap-3 px-page-gutter"><h1 className="text-xl font-bold">Notifications</h1><Button variant="ghost" size="sm" disabled={busy || query.isPending} loading={all.isPending} onClick={all.markAllRead}>Mark all as read</Button></header>
    {(one.isError || all.isError) && <p role="alert" className="px-page-gutter py-2 text-sm text-destructive">Could not confirm the read action. Notifications are being refreshed; please try again.</p>}
    <Tabs value={filter} onValueChange={(value) => { if (value === "all" || value === "unread") setFilter(value); }}>
      <NotificationTabs />
      <TabsContent value="all">{filter === "all" && content}</TabsContent><TabsContent value="unread">{filter === "unread" && content}</TabsContent>
    </Tabs>
  </main>;
}
