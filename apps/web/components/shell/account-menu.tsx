"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { useLogout } from "@/components/auth/logout-button";
import { Avatar } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { ShellAccount } from "@/lib/auth/shell-account";

const subscribe = () => () => {};
export function AccountMenu({ account }: { account: ShellAccount }) {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const { theme, setTheme } = useTheme();
  const { logout, loading } = useLogout();
  const selected = theme === "light" || theme === "dark" || theme === "system" ? theme : "system";

  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <button type="button" aria-label={`Account menu for @${account.username}`} className="flex min-w-0 w-fit max-w-full items-center gap-3 rounded-pill p-2 text-left transition-colors hover:bg-interaction-hover active:bg-interaction-active focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus xl:w-full xl:p-3">
        <Avatar name={account.displayName} src={account.avatarUrl ?? undefined} />
        <span className="hidden min-w-0 flex-1 xl:block"><span className="block truncate font-bold">{account.displayName}</span><span className="block truncate text-sm text-muted-foreground">@{account.username}</span></span>
        <svg aria-hidden="true" className="hidden size-5 shrink-0 xl:block" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" /></svg>
      </button>
    </DropdownMenuTrigger>
    <DropdownMenuContent side="top" align="start" sideOffset={8} className="w-72 max-w-[calc(100vw-2rem)] p-0">
      <DropdownMenuLabel className="flex min-w-0 items-center gap-3 px-4 py-4 text-foreground">
        <Avatar name={account.displayName} src={account.avatarUrl ?? undefined} />
        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{account.displayName}</span><span className="block truncate text-sm font-normal text-muted-foreground">@{account.username}</span></span>
        <span className="sr-only">Current account</span><svg aria-hidden="true" className="size-5 shrink-0 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6" /></svg>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuSub>
        <DropdownMenuSubTrigger className="px-4 py-3" disabled={!mounted}>Display settings</DropdownMenuSubTrigger>
        <DropdownMenuSubContent><DropdownMenuLabel>Theme</DropdownMenuLabel><DropdownMenuRadioGroup value={selected} onValueChange={(value) => { if (value === "light" || value === "dark" || value === "system") setTheme(value); }}><DropdownMenuRadioItem className="[&_[data-slot=dropdown-menu-radio-indicator]]:text-primary" value="light">Light</DropdownMenuRadioItem><DropdownMenuRadioItem className="[&_[data-slot=dropdown-menu-radio-indicator]]:text-primary" value="dark">Dark</DropdownMenuRadioItem><DropdownMenuRadioItem className="[&_[data-slot=dropdown-menu-radio-indicator]]:text-primary" value="system">System</DropdownMenuRadioItem></DropdownMenuRadioGroup></DropdownMenuSubContent>
      </DropdownMenuSub>
      <DropdownMenuItem className="break-all px-4 py-3" disabled={loading} onSelect={(event) => { event.preventDefault(); void logout(); }}>{loading ? "Logging out…" : `Log out @${account.username}`}</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>;
}
