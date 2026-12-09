"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

type NavigationItem = { label: string; icon: "home" | "notifications" | "profile"; available: boolean };
const items: NavigationItem[] = [
  { label: "Home", icon: "home", available: true },
  { label: "Notifications", icon: "notifications", available: false },
  { label: "Profile", icon: "profile", available: false },
];

function NavigationIcon({ icon }: { icon: NavigationItem["icon"] }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-6 shrink-0">
    {icon === "home" ? <path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z" /> : icon === "notifications" ? <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z" /><path d="M10 21h4" /></> : <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>}
  </svg>;
}

export function ShellNavigation({ placement, username }: { placement: "desktop" | "mobile"; username: string }) {
  const mobile = placement === "mobile";
  const pathname = usePathname();
  return <nav aria-label={mobile ? "Mobile navigation" : "Primary navigation"}>
    <ul className={cn(mobile ? "flex items-center justify-around gap-1" : "grid gap-1")}>
      {items.map((item) => <li key={item.label} className={mobile ? "flex-1" : undefined}>
        {item.available || item.icon === "profile" ? <Link href={item.icon === "profile" ? `/profile/${encodeURIComponent(username)}` : "/"} aria-current={pathname === (item.icon === "profile" ? `/profile/${encodeURIComponent(username)}` : "/") ? "page" : undefined} className={cn("flex w-fit items-center gap-5 rounded-pill text-foreground transition-colors hover:bg-interaction-hover active:bg-interaction-active focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus aria-[current=page]:font-bold", mobile ? "mx-auto min-h-14 justify-center px-4" : "min-h-12 px-4")}>
          <NavigationIcon icon={item.icon} /><span className={mobile ? "sr-only" : "sr-only text-xl xl:not-sr-only"}>{item.label}</span>
        </Link> : <button type="button" disabled aria-label={`${item.label} (coming soon)`} className={cn("flex w-full cursor-not-allowed items-center gap-5 rounded-pill text-muted-foreground opacity-60", mobile ? "min-h-14 justify-center px-2" : "min-h-12 px-4 text-left")}>
          <NavigationIcon icon={item.icon} /><span className={mobile ? "sr-only" : "sr-only text-xl xl:not-sr-only"}>{item.label}</span>
        </button>}
      </li>)}
    </ul>
  </nav>;
}
