"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";

export function LogoutButton() {
  const [loading, setLoading] = useState(false);
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoading(true);
    let ok = false;
    try { ok = (await fetch("/api/auth/logout", { method: "POST" })).ok; } catch { /* Show the unconfirmed state after navigation. */ }
    // A full navigation discards in-memory app state. Clear any future QueryClient
    // and persisted query cache explicitly when they are introduced.
    window.location.replace(ok ? "/login?logout=done" : "/login?logout=failed");
  }
  return <form action="/api/auth/logout" method="post" onSubmit={handleSubmit}><Button variant="outline" type="submit" loading={loading}>{loading ? "Signing out?" : "Sign out"}</Button></form>;
}
