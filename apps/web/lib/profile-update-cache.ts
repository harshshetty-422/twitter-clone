import type { QueryClient } from "@tanstack/react-query";
import type { ProfileResponse } from "@twitter-clone/shared";
import { queryKeys } from "./query-keys";

// Call only inside the originating session's effects.commit.
export function applyProfileUpdate(cache: QueryClient, router: { replace: (path: string) => void; refresh: () => void }, original: ProfileResponse, updated: ProfileResponse) {
  const oldKey = queryKeys.profile(original.id, original.username);
  const newKey = queryKeys.profile(original.id, updated.username);
  cache.setQueryData(newKey, updated);
  if (original.username !== updated.username) cache.removeQueries({ queryKey: oldKey, exact: true });
  void cache.invalidateQueries({ queryKey: newKey, exact: true });
  if (original.username !== updated.username) router.replace(`/profile/${encodeURIComponent(updated.username)}`);
  router.refresh();
}
