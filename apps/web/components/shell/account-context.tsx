"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { ShellAccount } from "@/lib/auth/shell-account";

const AccountContext = createContext<ShellAccount | null>(null);
export function ShellAccountProvider({ account, children }: { account: ShellAccount; children: ReactNode }) {
  return <AccountContext.Provider value={account}>{children}</AccountContext.Provider>;
}
export function useShellAccount() { return useContext(AccountContext); }
