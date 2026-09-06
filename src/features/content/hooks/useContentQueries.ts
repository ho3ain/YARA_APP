import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useAuthStore } from "@/src/app/state/authStore";
import { contentApi } from "@/src/lib/api/endpoints/content";
import { CONTENT_FEED_PAGE_SIZE, CONTENT_TODAY_LIMIT, contentKeys } from "../state/contentKeys";

/**
 * Reads of the reader-facing content API.
 *
 * Nothing here filters, sorts, caps or decides: the backend already did that, and the
 * app's cache is only a transport concern. What each hook returns is the server's own
 * response plus react-query's state, so a screen can tell loading from empty from
 * error from offline (§69) instead of collapsing them into "no content".
 */

function useContentActor(): string | null {
  // `user_id` from the session, never a locally guessed subject (§58).
  return useAuthStore((state) => state.user?.user_id ?? null);
}

/**
 * The feed, one backend page per cache entry.
 *
 * `getNextPageParam` trusts `has_more` and nothing else — the app never infers that
 * there is more to show because a page looked short, and never loops asking for a
 * page the server did not offer.
 */
export function useContentFeed() {
  const userId = useContentActor();

  const query = useInfiniteQuery({
    queryKey: contentKeys.feed(userId, 1),
    queryFn: ({ pageParam }) => contentApi.feed({ page: pageParam, limit: CONTENT_FEED_PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.has_more ? lastPage.page + 1 : undefined),
    enabled: Boolean(userId),
    select: (data) => {
      const pages = data.pages;
      const items = pages.flatMap((page) => page.items);
      const first = pages[0];
      const last = pages[pages.length - 1] ?? first;
      return {
        items,
        hasMore: Boolean(last?.has_more),
        /** The newest page's counters — the policy is per response, not per page. */
        meta: last
          ? {
              page: last.page,
              candidate_count: last.candidate_count,
              excluded_count: last.excluded_count,
              blocked_count: last.blocked_count,
              seen_held_back_count: last.seen_held_back_count,
              policy: last.policy,
              generated_at: last.generated_at,
            }
          : null,
        /** `generated_at` of the first page, so "these were chosen at" stays stable. */
        generatedAt: first?.generated_at ?? null,
      };
    },
  });

  return {
    items: query.data?.items ?? [],
    meta: query.data?.meta ?? null,
    generatedAt: query.data?.generatedAt ?? null,
    hasNextPage: query.hasNextPage,
    fetchNextPage: query.fetchNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
    refetch: query.refetch,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
  };
}

/**
 * Today's «برای شما» module: a separate query with a smaller limit, so opening the
 * full For You flow never re-renders or re-fetches what Today is showing, and Today
 * never pays for seven articles it will not draw.
 */
export function useTodayContentModule() {
  const userId = useContentActor();

  const query = useQuery({
    queryKey: contentKeys.todayModule(userId),
    queryFn: () => contentApi.feed({ page: 1, limit: CONTENT_TODAY_LIMIT }),
    enabled: Boolean(userId),
  });

  return {
    items: query.data?.items ?? [],
    hasMore: Boolean(query.data?.has_more),
    meta: query.data
      ? {
          candidate_count: query.data.candidate_count,
          excluded_count: query.data.excluded_count,
          blocked_count: query.data.blocked_count,
          seen_held_back_count: query.data.seen_held_back_count,
          policy: query.data.policy,
        }
      : null,
    refetch: query.refetch,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
  };
}

export function useContentArticle(articleId: string | null) {
  const userId = useContentActor();

  const query = useQuery({
    queryKey: contentKeys.article(userId, articleId ?? "-"),
    queryFn: () => contentApi.article(articleId as string),
    enabled: Boolean(userId && articleId),
  });

  return {
    article: query.data ?? null,
    refetch: query.refetch,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
  };
}

export function useSavedContent() {
  const userId = useContentActor();

  const query = useQuery({
    queryKey: contentKeys.saved(userId),
    queryFn: () => contentApi.saved(),
    enabled: Boolean(userId),
  });

  return {
    rows: useMemo(() => query.data ?? [], [query.data]),
    refetch: query.refetch,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
  };
}

export function useActiveJourneys() {
  const userId = useContentActor();

  const query = useQuery({
    queryKey: contentKeys.journeys(userId),
    queryFn: () => contentApi.activeJourneys(),
    enabled: Boolean(userId),
  });

  return {
    journeys: query.data ?? [],
    refetch: query.refetch,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
  };
}

/**
 * The reader's journey shelf: everything published, plus the reader's own place in it.
 *
 * Kept as its own cache entry rather than merged into `useActiveJourneys`, because the
 * two answer different questions — "what am I in?" and "what could I start?" — and the
 * start mutation invalidates both. `enabled` follows the session, so an unauthenticated
 * device never issues either request.
 */
export function useJourneyShelf() {
  const userId = useContentActor();

  const query = useQuery({
    queryKey: contentKeys.journeyShelf(userId),
    queryFn: () => contentApi.journeyShelf(),
    enabled: Boolean(userId),
  });

  const rows = query.data ?? [];
  return {
    /** Published journeys this reader has not started yet, in the server's order. */
    available: rows.filter((row) => row.enrollment === null),
    started: rows.filter((row) => row.enrollment !== null),
    rows,
    refetch: query.refetch,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
  };
}

/** One journey, as the reader may see it: steps, enrolment, today's step. */
export function useContentJourney(journeyId: string | null) {
  const userId = useContentActor();

  const query = useQuery({
    queryKey: contentKeys.journey(userId, journeyId ?? "-"),
    queryFn: () => contentApi.journey(journeyId as string),
    enabled: Boolean(userId && journeyId),
  });

  return {
    view: query.data ?? null,
    refetch: query.refetch,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
  };
}

/** The reader's own content settings (personalisation on/off, caps). */
export function useContentSettings() {
  const userId = useContentActor();
  return useQuery({
    queryKey: contentKeys.settings(userId),
    queryFn: () => contentApi.settings(),
    enabled: Boolean(userId),
  });
}
