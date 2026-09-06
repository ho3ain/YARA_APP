/**
 * Shared harness for anything that mounts a content screen, hook or component.
 *
 * `gcTime: 0` is copied from `progress/testing/progressTestClient.tsx` on purpose: the
 * default five-minute garbage-collection timer keeps the Jest event loop alive after the
 * last assertion, and a suite that hangs is a suite people learn to distrust. `retry: false`
 * is the other half — a failing fetch in a test must fail the test, not silently succeed on
 * the second attempt, which would hide exactly the error-state behaviour these screens have.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

export function createContentTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0, staleTime: 0 },
      mutations: { retry: false, gcTime: 0 },
    },
  });
}

export function createContentTestWrapper(queryClient: QueryClient) {
  return function ContentTestWrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}
