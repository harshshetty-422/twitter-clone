"use client";

import { TabsList, TabsTrigger } from "@/components/ui/tabs";

export function NotificationTabs() {
  return <TabsList variant="line" className="!grid !w-full !grid-cols-2 !gap-0 !p-0" aria-label="Notification filters">{(["all", "unread"] as const).map((value) => <TabsTrigger key={value} value={value} className="group/notification-tab !h-[52px] !w-full !min-w-0 !rounded-none !border-0 !bg-transparent !p-0 !text-muted-foreground !shadow-none hover:!bg-interaction-hover/40 data-[state=active]:!font-semibold data-[state=active]:!text-foreground"><span>{value === "all" ? "All" : "Unread"}</span><span data-slot="notification-tab-underline" aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px] rounded-none bg-transparent group-data-[state=active]/notification-tab:bg-primary" /></TabsTrigger>)}</TabsList>;
}
