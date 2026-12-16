import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AuthShell } from "@/components/auth/auth-shell";
import { OnboardingForm } from "@/components/auth/onboarding-form";
import { getOnboardingStatus } from "@/lib/auth/onboarding-status";
import { createClient } from "@/lib/supabase/server";

async function OnboardingContent() {
  await connection();
  let status: Awaited<ReturnType<typeof getOnboardingStatus>>;
  try { status = await getOnboardingStatus(await createClient()); } catch { status = "unavailable"; }
  if (status === "unauthenticated") redirect("/login");
  if (status === "complete") redirect("/");
  if (status === "unavailable") return <p role="alert" className="rounded-control bg-destructive/10 px-4 py-3 text-sm text-destructive">Onboarding is temporarily unavailable. Please refresh and try again.</p>;
  return <OnboardingForm />;
}

export default function OnboardingPage() {
  return <AuthShell title="Set up your profile" description="Choose how you appear to people on Twittr."><Suspense fallback={<p role="status" className="text-sm text-muted-foreground">Checking your profile…</p>}><OnboardingContent /></Suspense></AuthShell>;
}
