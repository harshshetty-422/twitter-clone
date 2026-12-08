import { RegistrationForm } from "@/components/auth/registration-form";
import { GoogleSignIn } from "@/components/auth/google-sign-in";
import { Suspense } from "react";

async function ConfirmationStatus({ searchParams }: { searchParams: PageProps<"/register">["searchParams"] }) {
  const status = (await searchParams).confirmation;
  if (status !== "confirmed" && status !== "error") return null;
  return <p role="status" className="mb-5 text-sm text-foreground">{status === "confirmed" ? "Your confirmation link was processed. You can close this page." : "Sign-in or confirmation could not be completed. Try again in the same browser."}</p>;
}

export default function RegisterPage({ searchParams }: PageProps<"/register">) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-page-gutter py-10 text-foreground">
      <section className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-card sm:p-8" aria-labelledby="register-title">
        <p className="mb-5 text-2xl font-bold text-primary">●</p>
        <h1 id="register-title" className="text-3xl font-bold tracking-tight">Create your account</h1>
        <p className="mb-6 mt-2 text-sm text-muted-foreground">Join the conversation. Confirm your email to get started.</p>
        <Suspense fallback={null}><ConfirmationStatus searchParams={searchParams} /></Suspense>
        <RegistrationForm />
        <div className="mt-5"><GoogleSignIn /></div>
      </section>
    </main>
  );
}
