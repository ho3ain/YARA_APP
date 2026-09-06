import { QueryClient } from "@tanstack/react-query";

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
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

/** Drop every cached response. Called when the session ends. */
export function clearSessionCache(): void {
  queryClient.clear();
}
