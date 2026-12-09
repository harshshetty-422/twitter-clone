import type { ReactNode } from "react";
import { LogoutButton } from "@/components/auth/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { ShellNavigation } from "./shell-navigation";
import { ShellAccount } from "./shell-account";
import type { ShellAccount as Account } from "@/lib/auth/shell-account";

export function AppShell({ children, account }: { children: ReactNode; account: Account }) {
  return <div className="min-h-screen bg-background font-sans text-foreground">
    <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-background focus:p-3 focus:ring-2 focus:ring-ring">Skip to content</a>
    <div className="mx-auto flex min-h-screen max-w-[var(--content-column)]">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col justify-between px-3 py-5 md:flex" aria-label="Application sidebar">
        <div><p className="mb-8 px-4 text-2xl font-bold text-primary" aria-label="Application">●</p><ShellNavigation placement="desktop" username={account.username} /></div>
        <div className="grid gap-4 px-2"><ShellAccount account={account} /><div className="flex items-center justify-between gap-2"><ThemeToggle /><LogoutButton /></div></div>
      </aside>
      <div className="min-w-0 flex-1 pb-20 md:pb-0">
        <header className="flex items-center justify-between gap-2 border-b border-border px-page-gutter py-3 md:hidden"><ShellAccount account={account} compact /><div className="flex shrink-0 items-center gap-2"><ThemeToggle /><LogoutButton /></div></header>
        {children}
      </div>
    </div>
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] md:hidden"><ShellNavigation placement="mobile" username={account.username} /></div>
  </div>;
}
