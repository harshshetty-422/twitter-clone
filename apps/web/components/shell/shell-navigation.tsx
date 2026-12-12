"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { useUnreadNotificationCount } from "@/components/notifications/use-notifications";

type NavigationItem = { label: string; icon: "home" | "notifications" | "profile" };
const items: NavigationItem[] = [
  { label: "Home", icon: "home" },
  { label: "Notifications", icon: "notifications" },
  { label: "Profile", icon: "profile" },
];

function NavigationIcon({ icon }: { icon: NavigationItem["icon"] }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-6 shrink-0">
    {icon === "home" ? <path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z" /> : icon === "notifications" ? <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z" /><path d="M10 21h4" /></> : <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>}
  </svg>;
}

export function ShellNavigation({ placement, username }: { placement: "desktop" | "mobile"; username: string }) {
  const count = useUnreadNotificationCount();
  return <ShellNavigationView placement={placement} username={username} unreadCount={count.isError ? undefined : count.data?.count} />;
}

export function ShellNavigationView({ placement, username, unreadCount }: { placement: "desktop" | "mobile"; username: string; unreadCount?: number }) {
  const mobile = placement === "mobile";
  const pathname = usePathname();
  return <nav aria-label={mobile ? "Mobile navigation" : "Primary navigation"}>
    <ul className={cn(mobile ? "flex items-center justify-around gap-1" : "grid gap-1")}>
      {items.map((item) => { const href = item.icon === "profile" ? `/profile/${encodeURIComponent(username)}` : item.icon === "notifications" ? "/notifications" : "/"; const count = item.icon === "notifications" ? unreadCount : undefined; return <li key={item.label} className={mobile ? "flex-1" : undefined}>
        <Link href={href} aria-label={count && count > 0 ? `Notifications, ${count} unread` : item.label} aria-current={pathname === href ? "page" : undefined} className={cn("flex w-fit items-center gap-5 rounded-pill text-foreground transition-colors hover:bg-interaction-hover active:bg-interaction-active focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus aria-[current=page]:font-bold", mobile ? "mx-auto min-h-14 justify-center px-4" : "min-h-12 px-4")}>
          <span className="relative"><NavigationIcon icon={item.icon} />{count !== undefined && count > 0 && <Badge aria-hidden="true" className="absolute -right-3 -top-2 min-h-5 px-1.5 py-0 text-xs">{count > 99 ? "99+" : count}</Badge>}</span><span className={mobile ? "sr-only" : "sr-only text-xl xl:not-sr-only"}>{item.label}</span>
        </Link>
      </li>; })}
    </ul>
  </nav>;
}
