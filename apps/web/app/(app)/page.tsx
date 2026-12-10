import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getProtectedPageAccess } from "@/lib/auth/guards";
import { PostComposer } from "@/components/posts/post-composer";
import { HomeLoading } from "@/components/shell/loading";
import { MobileAccountDrawer } from "@/components/shell/mobile-account-drawer";

export default function Home() {
  return <Suspense fallback={<HomeLoading />}><ProtectedHome /></Suspense>;
}

async function ProtectedHome() {
  await connection();
  const access = await getProtectedPageAccess();
  if (access === "login") redirect("/login");
  if (access === "onboarding") redirect("/onboarding");
  if (access !== "authorized") return <main className="p-6"><p role="alert">Unable to verify your session. Please refresh and try again.</p></main>;
  return <main id="main-content" tabIndex={-1} className="min-h-screen pb-20 outline-none md:pb-0">
    <header className="flex min-h-14 items-center gap-4 px-page-gutter"><div className="md:hidden"><MobileAccountDrawer /></div><h1 className="text-xl font-bold">Home</h1></header>
    <div className="hidden md:block"><PostComposer /></div>
    <section className="px-page-gutter py-12 sm:px-page-gutter-md" aria-labelledby="welcome-title">
      <h2 id="welcome-title" className="text-2xl font-bold tracking-tight">Welcome home</h2>
      <p className="mt-2 max-w-md text-muted-foreground">Your feed will appear here when it is ready.</p>
    </section>
  </main>;
}
