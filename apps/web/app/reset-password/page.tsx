import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { createClient } from "@/lib/supabase/server";

async function ResetContent() {
  await connection();
  let status: "ready" | "unauthorized" | "unavailable" = "unavailable";
  try { const { data: { user }, error } = await (await createClient()).auth.getUser(); status = error ? (error.name === "AuthSessionMissingError" || (error.status !== undefined && [400, 401, 403].includes(error.status)) ? "unauthorized" : "unavailable") : user?.email_confirmed_at && !user.is_anonymous ? "ready" : "unauthorized"; } catch { status = "unavailable"; }
  if (status === "unauthorized") redirect("/forgot-password?recovery=error");
  if (status === "unavailable") return <p role="alert" className="rounded-control bg-destructive/10 px-4 py-3 text-sm text-destructive">Recovery is temporarily unavailable. Please try again.</p>;
  return <ResetPasswordForm />;
}

export default function ResetPasswordPage() {
  return <AuthShell backHref="/forgot-password" title="Choose a new password" description="Use a strong password you don’t use elsewhere."><Suspense fallback={<p role="status" className="text-sm text-muted-foreground">Checking your session…</p>}><ResetContent /></Suspense></AuthShell>;
}
