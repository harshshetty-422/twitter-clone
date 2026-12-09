import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import type { ShellAccount as Account } from "@/lib/auth/shell-account";

export function ShellAccount({ account, compact = false }: { account: Account; compact?: boolean }) {
  return <div className={cn("flex min-w-0 items-center gap-3", compact && "gap-2")} aria-label="Signed-in account">
    <Avatar name={account.displayName} src={account.avatarUrl ?? undefined} size={compact ? "sm" : "default"} />
    <div className={cn("min-w-0", !compact && "hidden xl:block")}><p className="truncate font-bold">{account.displayName}</p><p className="truncate text-sm text-muted-foreground">@{account.username}</p></div>
  </div>;
}
