/**
 * Shared test harness for anything that mounts a Progress screen or hook.
 *
 * `gcTime: Infinity` is not cosmetic: react-query's default five-minute
 * garbage-collection timer can keep Jest alive after a suite finishes, while
 * `gcTime: 0` races assertions against a zero-delay removal timer for
 * inactive queries written with `setQueryData`. Infinity arms no GC timer;
 * suites using this client clear it explicitly in `afterEach`.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

export function createProgressTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity, staleTime: 0 },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
}

export function createProgressTestWrapper(queryClient: QueryClient) {
  return function ProgressTestWrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}
