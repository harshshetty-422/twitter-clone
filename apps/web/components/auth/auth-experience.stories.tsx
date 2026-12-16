import preview from "../../.storybook/preview";
import type { ReactNode } from "react";
import { AuthShell, AuthStatusPanel } from "./auth-shell";
import { ForgotPasswordFlow, LoginFlow, RegistrationFlow } from "./auth-flows";
import { OnboardingForm } from "./onboarding-form";
import { ResetPasswordForm } from "./reset-password-form";

const meta = preview.meta({ title: "Auth/Complete experience", component: AuthShell, parameters: { layout: "fullscreen", nextjs: { appDirectory: true } } });

function Shell({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <AuthShell title={title} description={description}>{children}</AuthShell>;
}

export const SignIn = meta.story({ render: () => <Shell title="Sign in to Twittr" description="Welcome back. Continue with your verified account."><LoginFlow /></Shell> });
export const Registration = meta.story({ render: () => <Shell title="Create your account" description="Join the conversation with your email or Google account."><RegistrationFlow /></Shell> });
export const ConfirmationPending = meta.story({ render: () => <Shell title="Create your account" description="Join the conversation with your email or Google account."><AuthStatusPanel title="Check your inbox"><p>We sent a confirmation link if this address is eligible. Open it in this same browser to finish setting up your account.</p></AuthStatusPanel></Shell> });
export const ForgotPassword = meta.story({ render: () => <Shell title="Reset your password" description="Enter your email and we’ll send a recovery link."><ForgotPasswordFlow /></Shell> });
export const ResetPassword = meta.story({ render: () => <Shell title="Choose a new password" description="Use a strong password you don’t use elsewhere."><ResetPasswordForm submit={async () => "error"} /></Shell> });
export const Onboarding = meta.story({ render: () => <Shell title="Set up your profile" description="Choose how you appear to people on Twittr."><OnboardingForm submit={async () => "error"} /></Shell> });
