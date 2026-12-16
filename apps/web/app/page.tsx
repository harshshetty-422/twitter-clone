import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getProtectedPageAccess } from "@/lib/auth/guards";
import { getShellAccount } from "@/lib/auth/shell-account";
import { createClient } from "@/lib/supabase/server";
import { PublicAuthLanding } from "@/components/auth/public-auth-landing";
import { PostComposer } from "@/components/posts/post-composer";
import { HomeFeed } from "@/components/posts/home-feed";
import { QueryProvider } from "@/components/query-provider";
import { AppShell } from "@/components/shell/app-shell";
import { HomeLoading } from "@/components/shell/loading";
import { MobileAccountDrawer } from "@/components/shell/mobile-account-drawer";

function AuthenticatedHome() {
  return <main id="main-content" tabIndex={-1} className="min-h-screen pb-20 outline-none md:pb-0"><header className="flex min-h-14 items-center gap-4 px-page-gutter"><div className="md:hidden"><MobileAccountDrawer /></div><h1 className="text-xl font-bold">Home</h1></header><div className="hidden md:block"><PostComposer /></div><HomeFeed /></main>;
}

async function RootContent() {
  await connection();
  let client: Awaited<ReturnType<typeof createClient>>;
  try { client = await createClient(); } catch { return <main className="p-6"><p role="alert">Unable to verify your session. Please refresh and try again.</p></main>; }
  const access = await getProtectedPageAccess(async () => client);
  if (access === "login") return <PublicAuthLanding />;
  if (access === "onboarding") redirect("/onboarding");
  if (access !== "authorized") return <main className="p-6"><p role="alert">Unable to verify your session. Please refresh and try again.</p></main>;
  const account = await getShellAccount(client);
  if (!account) return <main className="p-6"><p role="alert">Unable to load your account. Please refresh and try again.</p></main>;
  return <QueryProvider key={account.id} userId={account.id}><AppShell account={account}><AuthenticatedHome /></AppShell></QueryProvider>;
}

export default function Home() {
  return <Suspense fallback={<HomeLoading />}><RootContent /></Suspense>;
}
