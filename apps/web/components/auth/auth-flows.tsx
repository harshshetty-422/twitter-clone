"use client";

import Link from "next/link";
import { useState } from "react";
import { AuthDivider } from "./auth-divider";
import { AuthStatusPanel } from "./auth-shell";
import { ForgotPasswordForm } from "./forgot-password-form";
import { GoogleSignIn } from "./google-sign-in";
import { LoginForm } from "./login-form";
import { RegistrationForm } from "./registration-form";

export function LoginFlow() {
  return <div className="grid gap-5"><GoogleSignIn /><AuthDivider /><LoginForm /><Link className="w-fit text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus" href="/forgot-password">Forgot password?</Link><p className="text-sm text-muted-foreground">New to Twittr? <Link className="font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus" href="/register">Create an account</Link></p></div>;
}

export function RegistrationFlow() {
  const [sent, setSent] = useState(false);
  if (sent) return <AuthStatusPanel title="Check your inbox"><p>We sent a confirmation link if this address is eligible. Open it in this same browser to finish setting up your account.</p><Link className="mt-2 inline-block font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus" href="/login">Back to sign in</Link></AuthStatusPanel>;
  return <div className="grid gap-5"><GoogleSignIn /><AuthDivider /><RegistrationForm onSuccess={() => setSent(true)} /><p className="text-sm text-muted-foreground">Already have an account? <Link className="font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus" href="/login">Sign in</Link></p></div>;
}

export function ForgotPasswordFlow() {
  const [sent, setSent] = useState(false);
  if (sent) return <AuthStatusPanel title="Check your inbox"><p>If this address is eligible, we sent a recovery link. Open it in this same browser to reset your password.</p><Link className="mt-2 inline-block font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus" href="/login">Back to sign in</Link></AuthStatusPanel>;
  return <ForgotPasswordForm onSuccess={() => setSent(true)} />;
}
