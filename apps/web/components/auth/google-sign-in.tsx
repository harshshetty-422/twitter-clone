"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";

export function GoogleSignIn({ onStart }: { onStart?: () => void }) {
  const [loading, setLoading] = useState(false);
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (onStart) { event.preventDefault(); onStart(); }
    setLoading(true);
  }
  return <form action="/api/auth/google" method="post" onSubmit={handleSubmit} aria-busy={loading}>
    <Button type="submit" variant="outline" loading={loading} className="w-full">{loading ? "Connecting..." : "Continue with Google"}</Button>
  </form>;
}
