import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordFlow } from "@/components/auth/auth-flows";

async function RecoveryStatus({ searchParams }: { searchParams: PageProps<"/forgot-password">["searchParams"] }) {
  return (await searchParams).recovery === "error" ? <p role="alert" className="rounded-control bg-destructive/10 px-4 py-3 text-sm text-destructive">This link could not be used. Request a new link and open it in the same browser.</p> : null;
}

export default function ForgotPasswordPage({ searchParams }: PageProps<"/forgot-password">) {
  return <AuthShell backHref="/login" title="Reset your password" description="Enter your email and we’ll send a recovery link."><Suspense fallback={null}><RecoveryStatus searchParams={searchParams} /></Suspense><ForgotPasswordFlow /></AuthShell>;
}
