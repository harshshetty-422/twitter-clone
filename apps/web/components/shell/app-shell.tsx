import type { ReactNode } from "react";
import { ShellNavigation } from "./shell-navigation";
import type { ShellAccount as Account } from "@/lib/auth/shell-account";
import { ShellAccountProvider } from "./account-context";
import { AccountMenu } from "./account-menu";
import { PostComposerProvider } from "@/components/posts/post-composer";
import { ComposeTrigger } from "@/components/posts/compose-trigger";

export function AppShell({ children, account }: { children: ReactNode; account: Account }) {
  return <ShellAccountProvider account={account}><PostComposerProvider><div className="min-h-screen bg-background font-sans text-foreground">
    <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-background focus:p-3 focus:ring-2 focus:ring-interaction-focus">Skip to content</a>
    <div className="mx-auto flex min-h-screen max-w-[1265px]">
      <aside className="sticky top-0 hidden h-screen w-20 shrink-0 flex-col justify-between px-3 py-3 md:flex xl:w-[265px]" aria-label="Application sidebar">
        <div><p className="mb-4 flex h-12 items-center px-4 text-2xl font-bold text-primary" aria-label="Application">●</p><ShellNavigation placement="desktop" username={account.username} /><ComposeTrigger placement="sidebar" /></div>
        <AccountMenu account={account} />
      </aside>
      <div className="min-w-0 w-full shrink-0 border-x border-border pb-20 md:w-auto md:flex-1 md:pb-0 lg:w-full lg:flex-none lg:max-w-[600px]">
        {children}
      </div>
      <aside aria-label="Additional space" className="hidden min-w-0 flex-1 lg:block" />
    </div>
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] md:hidden"><ShellNavigation placement="mobile" username={account.username} /></div>
    <ComposeTrigger placement="mobile" />
  </div></PostComposerProvider></ShellAccountProvider>;
}
