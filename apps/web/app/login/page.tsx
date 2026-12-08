import Link from "next/link";
import { Suspense } from "react";
import { LogoutButton } from "@/components/auth/logout-button";
import { LoginForm } from "@/components/auth/login-form";
import { GoogleSignIn } from "@/components/auth/google-sign-in";

async function LogoutStatus({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const params = await searchParams;
  if (params.reset === "done" || params.reset === "revocation-unconfirmed") return <p role="status" className="mb-5 text-sm">{params.reset === "done" ? "Your password was updated. Sign in again." : "Your password was updated, but signing out other sessions could not be confirmed. Please secure your other sessions."}</p>;
  const status = params.logout;
  if (status !== "done" && status !== "failed") return null;
  return <div className="mb-5 grid gap-2"><p role="status" className="text-sm text-foreground">{status === "done" ? "You are signed out." : "Sign out could not be confirmed. Please try again."}</p>{status === "failed" && <LogoutButton />}</div>;
}
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return <main className="flex min-h-screen items-center justify-center bg-background px-page-gutter py-10 text-foreground">
    <section className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-card sm:p-8" aria-labelledby="login-title">
      <p className="mb-5 text-2xl font-bold text-primary" aria-hidden="true">?</p>
      <h1 id="login-title" className="text-3xl font-bold tracking-tight">Sign in</h1>
      <p className="mb-6 mt-2 text-sm text-muted-foreground">Sign in with your verified email address.</p>
      <Suspense fallback={null}><LogoutStatus searchParams={searchParams} /></Suspense>
      <LoginForm />
      <p className="mt-4 text-sm"><Link className="text-primary underline" href="/forgot-password">Forgot password?</Link></p>
      <div className="mt-5"><GoogleSignIn /></div>
      <p className="mt-6 text-sm text-muted-foreground">Need an account? <Link className="text-primary underline" href="/register">Register</Link></p>
    </section>
  </main>;
}
