import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
async function ResetContent() {
  await connection();
  let status: "ready" | "unauthorized" | "unavailable" = "unavailable";
  try {
    const { data: { user }, error } = await (await createClient()).auth.getUser();
    status = error ? (error.name === "AuthSessionMissingError" || (error.status !== undefined && [400, 401, 403].includes(error.status)) ? "unauthorized" : "unavailable") : user?.email_confirmed_at && !user.is_anonymous ? "ready" : "unauthorized";
  } catch { status = "unavailable"; }
  if (status === "unauthorized") redirect("/forgot-password?recovery=error");
  if (status === "unavailable") return <p role="alert">Recovery is temporarily unavailable. Please try again.</p>;
  return <ResetPasswordForm />;
}
export default function ResetPasswordPage() {
  return <main className="flex min-h-screen items-center justify-center bg-background px-page-gutter py-10 text-foreground"><section className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-card sm:p-8" aria-labelledby="reset-title">
    <h1 id="reset-title" className="text-3xl font-bold">Reset password</h1><p className="mb-6 mt-2 text-sm text-muted-foreground">Choose a new password.</p><Suspense fallback={<p role="status">Checking your session...</p>}><ResetContent /></Suspense>
  </section></main>;
}
