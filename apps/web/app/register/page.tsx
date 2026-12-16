import { Suspense } from "react";
import { AuthShell, AuthStatusPanel } from "@/components/auth/auth-shell";
import { RegistrationFlow } from "@/components/auth/auth-flows";

async function ConfirmationError({ searchParams }: { searchParams: PageProps<"/register">["searchParams"] }) {
  if ((await searchParams).confirmation !== "error") return null;
  return <AuthStatusPanel title="We couldn’t confirm that link"><p>Try again in the same browser, or start over with a new account registration.</p></AuthStatusPanel>;
}

export default function RegisterPage({ searchParams }: PageProps<"/register">) {
  return <AuthShell title="Create your account" description="Join the conversation with your email or Google account."><Suspense fallback={null}><ConfirmationError searchParams={searchParams} /></Suspense><RegistrationFlow /></AuthShell>;
}
