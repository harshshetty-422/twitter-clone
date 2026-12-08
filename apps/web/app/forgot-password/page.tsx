import { Suspense } from "react";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
async function RecoveryStatus({ searchParams }: { searchParams: PageProps<"/forgot-password">["searchParams"] }) {
  return (await searchParams).recovery === "error" ? <p role="alert" className="mb-5 text-sm text-destructive">This link could not be used. Request a new link and open it in the same browser.</p> : null;
}
export default function ForgotPasswordPage({ searchParams }: PageProps<"/forgot-password">) {
  return <main className="flex min-h-screen items-center justify-center bg-background px-page-gutter py-10 text-foreground"><section className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-card sm:p-8" aria-labelledby="forgot-title">
    <h1 id="forgot-title" className="text-3xl font-bold">Forgot password?</h1><p className="mb-6 mt-2 text-sm text-muted-foreground">Enter your email to request a recovery link.</p>
    <Suspense fallback={null}><RecoveryStatus searchParams={searchParams} /></Suspense><ForgotPasswordForm /><p className="mt-6 text-sm"><Link className="text-primary underline" href="/login">Back to sign in</Link></p>
  </section></main>;
}
