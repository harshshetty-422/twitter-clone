"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { usePrivateSession } from "@/components/query-provider";

export function LogoutButton() {
  const [loading, setLoading] = useState(false);
  const privateSession = usePrivateSession();
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoading(true); privateSession?.deactivate();
    let ok = false;
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      ok = response.ok;
    } catch { /* Continue to sign-in even if the logout request cannot be confirmed. */ }
    try {
      if (typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel("twitter-clone-session-changes");
        channel.postMessage("logout"); channel.close();
      }
    } catch { /* Logout still proceeds when cross-tab notification is unavailable. */ }
    // A full navigation also discards the remaining in-memory app state.
    window.location.replace(ok ? "/login?logout=done" : "/login?logout=failed");
  }
  return <form action="/api/auth/logout" method="post" onSubmit={handleSubmit}><Button variant="outline" type="submit" loading={loading}>{loading ? "Signing out?" : "Sign out"}</Button></form>;
}
