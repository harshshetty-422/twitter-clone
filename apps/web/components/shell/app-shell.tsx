import type { ReactNode } from "react";
import { LogoutButton } from "@/components/auth/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { ShellNavigation } from "./shell-navigation";
import { ShellAccount } from "./shell-account";
import type { ShellAccount as Account } from "@/lib/auth/shell-account";
import { ShellAccountProvider } from "./account-context";
import { AccountMenu } from "./account-menu";

export function AppShell({ children, account }: { children: ReactNode; account: Account }) {
  return <div className="min-h-screen bg-background font-sans text-foreground">
    <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-background focus:p-3 focus:ring-2 focus:ring-interaction-focus">Skip to content</a>
    <div className="mx-auto flex min-h-screen max-w-[1265px]">
      <aside className="sticky top-0 hidden h-screen w-20 shrink-0 flex-col justify-between px-3 py-3 md:flex xl:w-[265px]" aria-label="Application sidebar">
        <div><p className="mb-4 flex h-12 items-center px-4 text-2xl font-bold text-primary" aria-label="Application">●</p><ShellNavigation placement="desktop" username={account.username} /></div>
        <AccountMenu account={account} />
      </aside>
      <div className="min-w-0 w-full max-w-[600px] shrink-0 border-x border-border pb-20 md:pb-0">
        <header className="flex items-center justify-between gap-2 border-b border-border px-page-gutter py-3 md:hidden"><ShellAccount account={account} compact /><div className="flex shrink-0 items-center gap-2"><ThemeToggle /><LogoutButton /></div></header>
        <ShellAccountProvider account={account}>{children}</ShellAccountProvider>
      </div>
      <aside aria-label="Additional space" className="hidden min-w-0 flex-1 lg:block" />
    </div>
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] md:hidden"><ShellNavigation placement="mobile" username={account.username} /></div>
  </div>;
}
