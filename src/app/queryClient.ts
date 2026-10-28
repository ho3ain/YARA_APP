import { QueryClient } from "@tanstack/react-query";

import { SalamatError } from "@/src/lib/api/errors";

/**
 * Shared query retry policy.
 *
 * A deterministic client verdict (400/401/403/404/409/422, including
 * PATIENT_PROFILE_REQUIRED) cannot become true by immediately sending the
 * same request again; retrying it only multiplies misleading 4xx logs.
 * Request timeouts and rate limits stay retryable because time itself can
 * change their outcome. Network and 5xx failures keep the previous single
 * retry. Feature hooks may still opt into a narrower local policy.
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (error instanceof SalamatError) {
    const deterministicClientError =
      error.status >= 400 &&
      error.status < 500 &&
      error.status !== 408 &&
      error.status !== 429;
    if (deterministicClientError) return false;
  }

  return failureCount < 1;
}

/**
 * The single QueryClient, in its own module so it can be reached from outside the
 * component tree.
 *
 * `authStore.setUnauthenticated` needs it: a personalised content cache is health
 * data about a specific person, and a client that survives logout would be readable
 * by the next account on the device. Keeping the instance here rather than inside
 * `AppProviders` is what lets the session teardown clear it without an import cycle.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: shouldRetryQuery,
      refetchOnWindowFocus: false,
    },
  },
});

/** Drop every cached response. Called when the session ends. */
export function clearSessionCache(): void {
  queryClient.clear();
}
