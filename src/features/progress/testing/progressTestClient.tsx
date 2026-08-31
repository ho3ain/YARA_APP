/**
 * Shared test harness for anything that mounts a Progress screen or hook.
 *
 * `gcTime: 0` is not cosmetic: react-query's default five-minute garbage
 * collection timer is scheduled the moment a query resolves, which keeps the
 * Jest event loop alive for exactly 300s after every run ("Jest did not exit
 * one second after the test run has completed"). Zeroing it makes caches
 * collect synchronously, so the suite exits as soon as the assertions finish.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

export function createProgressTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0, staleTime: 0 },
      mutations: { retry: false, gcTime: 0 },
    },
  });
}

export function createProgressTestWrapper(queryClient: QueryClient) {
  return function ProgressTestWrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}
