import type { QueryClient } from "@tanstack/react-query";

// Identity changes fail closed; the server must authorize the next identity.
export function createPrivateQuerySession(userId: string, client: QueryClient, onInactive: () => void) {
  let active = true;
  const deactivateCallbacks = new Set<() => void>();
  function deactivate() {
    if (!active) return;
    active = false;
    for (const callback of deactivateCallbacks) callback();
    deactivateCallbacks.clear();
    // Mutation removal does not cancel operations already submitted to the server.
    // Remove observers and callbacks so late completion cannot update another session.
    for (const mutation of client.getMutationCache().getAll()) {
      mutation.setOptions({ ...mutation.options, onMutate: undefined, onSuccess: undefined, onError: undefined, onSettled: undefined });
    }
    void client.cancelQueries();
    client.clear();
    onInactive();
  }
  return {
    isActive: () => active,
    deactivate,
    onDeactivate: (callback: () => void) => { if (!active) { callback(); return () => {}; } deactivateCallbacks.add(callback); return () => { deactivateCallbacks.delete(callback); }; },
    authChanged: (sessionUserId: string | null) => { if (sessionUserId !== userId) deactivate(); },
    guard: <T extends unknown[]>(callback: (...args: T) => void) => (...args: T) => { if (active) callback(...args); },
  };
}

export function observePrivateSession(
  auth: Pick<ReturnType<typeof import("./supabase/client").createClient>["auth"], "onAuthStateChange">,
  session: ReturnType<typeof createPrivateQuerySession>,
  refresh: () => void,
  onTokenRefresh?: () => void,
) {
  const { data: { subscription } } = auth.onAuthStateChange((event, current) => {
    const wasActive = session.isActive();
    session.authChanged(current?.user.id ?? null);
    if (wasActive && !session.isActive()) queueMicrotask(refresh);
    else if (event === "TOKEN_REFRESHED" && session.isActive()) queueMicrotask(() => { if (session.isActive()) onTokenRefresh?.(); });
  });
  return () => subscription.unsubscribe();
}
