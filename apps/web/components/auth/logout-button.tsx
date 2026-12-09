"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { usePrivateSession } from "@/components/query-provider";

export function useLogout() {
  const [loading, setLoading] = useState(false);
  const privateSession = usePrivateSession();
  async function logout() {
    setLoading(true); privateSession?.deactivate();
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
  return { loading, logout };
}

export function LogoutButton({ compact = false }: { compact?: boolean }) {
  const { loading, logout } = useLogout();
  function handleSubmit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); void logout(); }
  return <form action="/api/auth/logout" method="post" onSubmit={handleSubmit}><Button variant="outline" type="submit" loading={loading} size={compact ? "icon" : "default"} aria-label={compact ? "Sign out" : undefined}>{compact ? <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 17v3H4V4h6v3M14 8l4 4-4 4M8 12h10" /></svg> : loading ? "Signing out?" : "Sign out"}</Button></form>;
}
