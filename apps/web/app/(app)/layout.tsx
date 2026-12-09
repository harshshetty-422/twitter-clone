import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getProtectedPageAccess } from "@/lib/auth/guards";
import { getShellAccount } from "@/lib/auth/shell-account";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/shell/app-shell";
import { QueryProvider } from "@/components/query-provider";
import { ShellLoading } from "@/components/shell/loading";

async function AuthorizedShell({ children }: { children: ReactNode }) {
  await connection();
  let client: Awaited<ReturnType<typeof createClient>>;
  try { client = await createClient(); } catch { return <main className="p-6"><p role="alert">Unable to verify your session. Please refresh and try again.</p></main>; }
  const access = await getProtectedPageAccess(async () => client);
  if (access === "login") redirect("/login");
  if (access === "onboarding") redirect("/onboarding");
  if (access !== "authorized") return <main className="p-6"><p role="alert">Unable to verify your session. Please refresh and try again.</p></main>;
  const account = await getShellAccount(client);
  if (!account) return <main className="p-6"><p role="alert">Unable to load your account. Please refresh and try again.</p></main>;
  return <QueryProvider key={account.id} userId={account.id}><AppShell account={account}>{children}</AppShell></QueryProvider>;
}

export default function AuthenticatedLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<ShellLoading />}><AuthorizedShell>{children}</AuthorizedShell></Suspense>;
}
