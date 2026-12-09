import type { QueryClient } from "@tanstack/react-query";

// Identity changes fail closed; the server must authorize the next identity.
export function createPrivateQuerySession(userId: string, client: QueryClient, onInactive: () => void) {
  let active = true;
  function deactivate() {
    if (!active) return;
    active = false;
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
    authChanged: (sessionUserId: string | null) => { if (sessionUserId !== userId) deactivate(); },
    guard: <T extends unknown[]>(callback: (...args: T) => void) => (...args: T) => { if (active) callback(...args); },
  };
}

export function observePrivateSession(
  auth: Pick<ReturnType<typeof import("./supabase/client").createClient>["auth"], "onAuthStateChange">,
  session: ReturnType<typeof createPrivateQuerySession>,
  refresh: () => void,
) {
  const { data: { subscription } } = auth.onAuthStateChange((_event, current) => {
    const wasActive = session.isActive();
    session.authChanged(current?.user.id ?? null);
    if (wasActive && !session.isActive()) queueMicrotask(refresh);
  });
  return () => subscription.unsubscribe();
}
