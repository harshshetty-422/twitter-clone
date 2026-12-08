import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { OnboardingForm } from "@/components/auth/onboarding-form";
import { getOnboardingStatus } from "@/lib/auth/onboarding-status";
import { createClient } from "@/lib/supabase/server";

async function OnboardingContent() {
  // Keep authentication and its time-dependent session checks request-scoped.
  await connection();
  let status: Awaited<ReturnType<typeof getOnboardingStatus>>;
  try { status = await getOnboardingStatus(await createClient()); } catch { status = "unavailable"; }
  if (status === "unauthenticated") redirect("/login");
  if (status === "complete") redirect("/");
  if (status === "unavailable") return <p role="alert">Onboarding is temporarily unavailable. Please refresh and try again.</p>;
  return <OnboardingForm />;
}
export default function OnboardingPage() {
  return <main className="flex min-h-screen items-center justify-center bg-background px-page-gutter py-10 text-foreground">
    <section className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-card sm:p-8" aria-labelledby="onboarding-title">
      <h1 id="onboarding-title" className="text-3xl font-bold tracking-tight">Complete your profile</h1>
      <p className="mb-6 mt-2 text-sm text-muted-foreground">Choose how you appear to others.</p>
      <Suspense fallback={<p role="status">Checking your profile...</p>}><OnboardingContent /></Suspense>
    </section>
  </main>;
}
