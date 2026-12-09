import { QueryClient } from "@tanstack/react-query";
import { ApiClientError } from "./api-client";

export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1 || !(error instanceof ApiClientError)) return false;
  return (error.code === "INTERNAL_ERROR" || error.code === "SERVICE_UNAVAILABLE") && error.status !== null && error.status >= 500 && error.status <= 599;
}

export function createQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: {
    queries: { staleTime: 30_000, gcTime: 300_000, refetchOnWindowFocus: true, refetchOnReconnect: true, retry: shouldRetryQuery },
    mutations: { retry: false },
  } });
}
