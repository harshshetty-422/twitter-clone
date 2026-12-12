import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { NotificationFilter } from "@/lib/notifications";

export function NotificationsLoading() {
  return <div role="status" aria-label="Loading notifications" className="space-y-4 p-4"><span className="sr-only">Loading notifications</span>{[0, 1, 2].map((n) => <div key={n} aria-hidden="true" className="flex gap-3"><Skeleton className="size-10 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-1/3" /></div></div>)}</div>;
}
export function NotificationsEmpty({ filter }: { filter: NotificationFilter }) {
  return <p className="p-6 text-muted-foreground">{filter === "unread" ? "You have no unread notifications." : "You have no notifications yet."}</p>;
}
export function NotificationsError({ retry }: { retry: () => void }) {
  return <div role="alert" className="space-y-2 p-4"><p>Could not load notifications. Please try again.</p><Button variant="outline" onClick={retry}>Try again</Button></div>;
}
