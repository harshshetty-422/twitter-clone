import type { MutateOptions, MutationObserverOptions } from "@tanstack/react-query";
import { ApiClientError } from "./api-client";

// A lease is tied to one provider instance, not merely to a user ID. A new
// login, including to the same account, must create a new lease.
export type MutationLease = { isActive: () => boolean };
export type MutationEffects = {
  // Keep the effect synchronous. After every await, call commit again.
  commit: (effect: () => undefined) => boolean;
};

type ObserverOptions<D, E, V, C> = MutationObserverOptions<D, E, V, C>;
type CallOptions<D, E, V, C> = MutateOptions<D, E, V, C>;
type Callbacks<T> = {
  [K in keyof T]?: T[K] extends (...args: infer A) => infer R
    ? (effects: MutationEffects, ...args: A) => R
    : never;
};
type ObserverCallbacks<D, E, V, C> = Callbacks<Required<Pick<ObserverOptions<D, E, V, C>, "onMutate" | "onSuccess" | "onError" | "onSettled">>>;
type PerCallCallbacks<D, E, V, C> = Callbacks<Required<Pick<CallOptions<D, E, V, C>, "onSuccess" | "onError" | "onSettled">>>;

function effectsFor(lease: MutationLease): MutationEffects {
  return { commit: (effect) => {
    const active = lease.isActive();
    if (!active) return false;
    effect(); return true;
  } };
}

function callbackOutcome<T>(lease: MutationLease, run: () => T): T | undefined {
  const active = lease.isActive();
  return active ? run() : undefined;
}

// All private mutations must use these wrappers for mutation-level callbacks.
export function sessionMutationOptions<D, E, V, C>(
  lease: MutationLease,
  options: Omit<ObserverOptions<D, E, V, C>, "onMutate" | "onSuccess" | "onError" | "onSettled">,
  callbacks: ObserverCallbacks<D, E, V, C> = {},
): ObserverOptions<D, E, V, C> {
  const effects = effectsFor(lease);
  return {
    ...options,
    mutationFn: options.mutationFn && (async (...args) => {
      if (!lease.isActive()) throw new ApiClientError("CANCELLED", null, "Request cancelled.");
      const result = await options.mutationFn!(...args);
      if (!lease.isActive()) throw new ApiClientError("CANCELLED", null, "Request cancelled.");
      return result;
    }),
    onMutate: callbacks.onMutate ? (...args) => {
      if (!lease.isActive()) throw new ApiClientError("CANCELLED", null, "Request cancelled.");
      return callbacks.onMutate!(effects, ...args);
    } : undefined,
    onSuccess: (...args) => callbackOutcome(lease, () => callbacks.onSuccess?.(effects, ...args)),
    onError: (...args) => callbackOutcome(lease, () => callbacks.onError?.(effects, ...args)),
    onSettled: (...args) => callbackOutcome(lease, () => callbacks.onSettled?.(effects, ...args)),
  };
}

// Pass these wrapped options to every mutate call with per-call callbacks.
export function sessionMutationCallbacks<D, E, V, C>(
  lease: MutationLease,
  callbacks: PerCallCallbacks<D, E, V, C>,
): CallOptions<D, E, V, C> {
  const effects = effectsFor(lease);
  return {
    onSuccess: (...args) => { callbackOutcome(lease, () => callbacks.onSuccess?.(effects, ...args)); },
    onError: (...args) => { callbackOutcome(lease, () => callbacks.onError?.(effects, ...args)); },
    onSettled: (...args) => { callbackOutcome(lease, () => callbacks.onSettled?.(effects, ...args)); },
  };
}
