"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";

export function GoogleSignIn({ onStart, className }: { onStart?: () => void; className?: string }) {
  const [loading, setLoading] = useState(false);
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (onStart) { event.preventDefault(); onStart(); }
    setLoading(true);
  }
  return <form action="/api/auth/google" method="post" onSubmit={handleSubmit} aria-busy={loading} className={className}>
    <button type="submit" disabled={loading} className="relative block h-12 w-full overflow-hidden rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-wait disabled:opacity-70" aria-label={loading ? "Connecting..." : "Continue with Google"}>
      <Image src="/prototype/google-sign-in-light.svg" alt="" width={216} height={48} unoptimized className="h-12 w-full dark:hidden" />
      <Image src="/prototype/google-sign-in-dark.svg" alt="" width={216} height={48} unoptimized className="hidden h-12 w-full dark:block" />
      {loading && <span className="absolute inset-0 grid place-items-center bg-background/80 text-sm font-medium text-foreground">Connecting…</span>}
    </button>
  </form>;
}
