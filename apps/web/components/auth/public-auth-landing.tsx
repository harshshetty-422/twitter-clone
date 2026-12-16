"use client";

import { AuthLandingPrototype } from "./auth-landing-prototype";
import { GoogleSignIn } from "./google-sign-in";

export function PublicAuthLanding() {
  return <AuthLandingPrototype signUpHref="/register" signInHref="/login" renderGoogleControl={() => <GoogleSignIn />} />;
}
