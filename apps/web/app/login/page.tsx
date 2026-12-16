import { Suspense } from "react";
import { LogoutButton } from "@/components/auth/logout-button";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginFlow } from "@/components/auth/auth-flows";

async function LoginStatus({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const params = await searchParams;
  if (params.reset === "done" || params.reset === "revocation-unconfirmed") return <p role="status" className="rounded-control bg-muted px-4 py-3 text-sm">{params.reset === "done" ? "Your password was updated. Sign in again." : "Your password was updated, but signing out other sessions could not be confirmed. Please secure your other sessions."}</p>;
  if (params.logout !== "done" && params.logout !== "failed") return null;
  return <div className="grid gap-3 rounded-control bg-muted px-4 py-3"><p role="status" className="text-sm">{params.logout === "done" ? "You are signed out." : "Sign out could not be confirmed. Please try again."}</p>{params.logout === "failed" && <LogoutButton />}</div>;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return <AuthShell title="Sign in to Twittr" description="Welcome back. Continue with your verified account."><Suspense fallback={null}><LoginStatus searchParams={searchParams} /></Suspense><LoginFlow /></AuthShell>;
}
