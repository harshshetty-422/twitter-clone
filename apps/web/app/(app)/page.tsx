import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getProtectedPageAccess } from "@/lib/auth/guards";

export default function Home() {
  return <Suspense fallback={<main className="p-6"><p role="status">Checking your session...</p></main>}><ProtectedHome /></Suspense>;
}

async function ProtectedHome() {
  await connection();
  const access = await getProtectedPageAccess();
  if (access === "login") redirect("/login");
  if (access === "onboarding") redirect("/onboarding");
  if (access !== "authorized") return <main className="p-6"><p role="alert">Unable to verify your session. Please refresh and try again.</p></main>;
  return <main id="main-content" tabIndex={-1} className="min-h-screen border-x border-border outline-none">
    <header className="border-b border-border px-page-gutter py-5 sm:px-page-gutter-md"><h1 className="text-xl font-bold">Home</h1></header>
    <section className="px-page-gutter py-12 sm:px-page-gutter-md" aria-labelledby="welcome-title">
      <h2 id="welcome-title" className="text-2xl font-bold tracking-tight">Welcome home</h2>
      <p className="mt-2 max-w-md text-muted-foreground">Your feed will appear here when it is ready.</p>
    </section>
  </main>;
}
