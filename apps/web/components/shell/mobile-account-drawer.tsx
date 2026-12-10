"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useTheme } from "next-themes";
import { useLogout } from "@/components/auth/logout-button";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogOverlay, DialogPortal, DialogTrigger } from "@/components/ui/dialog";
import { useShellAccount } from "./account-context";

const subscribe = () => () => {};
export function MobileAccountDrawer() {
  const account = useShellAccount();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const { theme, setTheme } = useTheme();
  const { logout, loading } = useLogout();
  if (!account) return null;
  const selected = theme === "light" || theme === "dark" || theme === "system" ? theme : "system";
  return <Dialog>
    <DialogTrigger asChild><button type="button" aria-label={`Open account drawer for @${account.username}`} className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus"><Avatar name={account.displayName} src={account.avatarUrl ?? undefined} size="sm" /></button></DialogTrigger>
    <DialogPortal><DialogOverlay /><DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 flex h-dvh w-[min(20rem,85vw)] flex-col gap-5 overflow-y-auto border-r border-border bg-background p-5 text-foreground shadow-lg outline-none motion-safe:data-[state=open]:animate-in motion-safe:data-[state=closed]:animate-out motion-safe:data-[state=open]:slide-in-from-left motion-safe:data-[state=closed]:slide-out-to-left">
      <div className="flex items-center justify-between"><DialogPrimitive.Title className="text-xl font-bold">Account</DialogPrimitive.Title><DialogClose asChild><Button variant="ghost" size="icon" aria-label="Close account drawer">×</Button></DialogClose></div>
      <DialogPrimitive.Description className="sr-only">Account navigation, display settings and sign out.</DialogPrimitive.Description>
      <div className="flex min-w-0 items-center gap-3"><Avatar name={account.displayName} src={account.avatarUrl ?? undefined} /><div className="min-w-0"><p className="truncate font-bold">{account.displayName}</p><p className="truncate text-sm text-muted-foreground">@{account.username}</p></div></div>
      <DialogClose asChild><Link href={`/profile/${encodeURIComponent(account.username)}`} className="rounded-control p-3 font-bold hover:bg-interaction-hover active:bg-interaction-active focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus">Profile</Link></DialogClose>
      <fieldset disabled={!mounted} className="grid gap-2 border-t border-border pt-4"><legend className="px-1 font-bold">Display settings</legend>{(["light", "dark", "system"] as const).map((value) => <label key={value} className="flex cursor-pointer items-center gap-3 rounded-control p-2 hover:bg-interaction-hover"><input type="radio" name="mobile-theme" value={value} checked={selected === value} onChange={() => setTheme(value)} className="accent-primary focus-visible:outline-2 focus-visible:outline-interaction-focus" /><span>{value === "light" ? "Light" : value === "dark" ? "Dark" : "System"}</span></label>)}</fieldset>
      <Button variant="outline" disabled={loading} onClick={() => { void logout(); }}>{loading ? "Signing out…" : "Sign out"}</Button>
    </DialogPrimitive.Content></DialogPortal>
  </Dialog>;
}
