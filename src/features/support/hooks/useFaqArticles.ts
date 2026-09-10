/**
 * OPS-050 — the FAQ read hook over `GET /content/articles`.
 *
 * Search is SERVER-backed (`q`, debounced per the app's 400ms convention);
 * the cache key is session-scoped like every other read, and the hook returns
 * react-query's own states so the screen can tell loading from empty from
 * error — a failed request is never collapsed into "no entries".
 */

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { useAuthStore } from "@/src/app/state/authStore";
import { contentApi } from "@/src/lib/api/endpoints/content";

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

const FAQ_PAGE_SIZE = 20;

export function useFaqArticles(query: string) {
  const userId = useAuthStore((state) => state.user?.user_id ?? null);
  const debouncedQuery = useDebounce(query.trim(), 400);

  return useQuery({
    queryKey: ["support", "faq", userId, debouncedQuery],
    queryFn: () =>
      contentApi.listArticles({
        q: debouncedQuery || undefined,
        page: 1,
        limit: FAQ_PAGE_SIZE,
      }),
    enabled: Boolean(userId),
    placeholderData: (previous) => previous,
  });
}
