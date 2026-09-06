import { useMutation, useQueryClient } from "@tanstack/react-query";
import { v4 as uuidv4 } from "uuid";
import { useAuthStore } from "@/src/app/state/authStore";
import {
  contentApi,
  contentUserMessage,
  type ContentFeedbackChoice,
  type ContentFeedPage,
} from "@/src/lib/api/endpoints/content";
import { contentKeys } from "../state/contentKeys";

/**
 * The mutations that change what this reader is shown — and what the app does to its
 * own cache when they run.
 *
 * The three rules below are the whole of the reconciliation contract, and they come
 * from what the backend already guarantees rather than from a preference:
 *
 * 1. **A hidden or «کمتر ببینم» article must not come back.** Both write a preference
 *    row the feed excludes on the next request, so a client that only faded the card out
 *    would show it again on the next refetch. The removal therefore happens in the cached
 *    pages as well, and is undone if the request fails — the reader sees the card return
 *    with the error, which is the honest sequence.
 * 2. **A save changes the saved list, not the feed.** Nothing is filtered out, so the
 *    feed cache is only invalidated (not rewritten), and the article's own
 *    `reader_state` is updated so the button reflects the server without a refetch.
 * 3. **Nothing is optimistic that the server has not agreed to.** `allowed_interactions`
 *    decides whether a control is enabled at all; a mutation never invents a state the
 *    backend would reject, and never retries a non-idempotent call blindly (the routes
 *    carry an `Idempotency-Key` per call and are deduped server-side, so a *resend of the
 *    same key* is safe and a fresh retry is not — which is why these are retry-free).
 */
type FeedCache = { pages: ContentFeedPage[] };

export function useContentActorId(): string | null {
  return useAuthStore((state) => state.user?.user_id ?? null);
}

function removeArticleFromFeed(cache: FeedCache | undefined, articleId: string): FeedCache | undefined {
  if (!cache) return cache;
  return {
    ...cache,
    pages: cache.pages.map((page) => ({
      ...page,
      items: page.items.filter((item) => item.content.id !== articleId),
    })),
  };
}

/**
 * Hide / less-like-this both remove an article from this reader's feed, so both need the
 * same optimistic removal and the same restore-on-failure. They stay as separate hooks
 * because the *backend* treats them as different facts (one is a hard block, one cools
 * the article and its topics) and the UI must not blur them.
 */
function useFeedRemovingMutation<TBody>(
  run: (articleId: string, key: string) => Promise<TBody>,
) {
  const userId = useContentActorId();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (articleId: string) => {
      const key = uuidv4();
      const cacheKey = contentKeys.feed(userId, 1);
      const previousFeed = queryClient.getQueryData<FeedCache>(cacheKey);
      const todayKey = contentKeys.todayModule(userId);
      const previousToday = queryClient.getQueryData<ContentFeedPage>(todayKey);

      queryClient.setQueryData<FeedCache | undefined>(cacheKey, (cache) =>
        removeArticleFromFeed(cache, articleId),
      );
      queryClient.setQueryData<ContentFeedPage | undefined>(todayKey, (page) =>
        page
          ? { ...page, items: page.items.filter((item) => item.content.id !== articleId) }
          : page,
      );

      try {
        return await run(articleId, key);
      } catch (error) {
        // Put back exactly what was there. Not a refetch: a refetch could succeed and
        // still leave the reader staring at a list that changed under their finger.
        if (previousFeed) queryClient.setQueryData(cacheKey, previousFeed);
        if (previousToday) queryClient.setQueryData(todayKey, previousToday);
        throw error;
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: contentKeys.all(userId) });
    },
  });
}

/** `POST /content/articles/:id/hide` — «این را نبینم». */
export function useHideContent() {
  return useFeedRemovingMutation((articleId, key) => contentApi.hide(articleId, key));
}

/** `POST /content/articles/:id/less-like-this` — «کمتر از این ببینم». */
export function useLessLikeContent() {
  return useFeedRemovingMutation((articleId, key) => contentApi.lessLike(articleId, key));
}

/** `POST /content/articles/:id/save` and `/unsave`, kept together so the pair cannot drift. */
export function useToggleSaveContent(articleId: string | null, currentlySaved: boolean) {
  const userId = useContentActorId();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (!articleId) throw new Error("no article");
      const key = uuidv4();
      return currentlySaved
        ? contentApi.unsave(articleId, key)
        : contentApi.save(articleId, key);
    },
    onMutate: async () => {
      if (!articleId) return { previous: null as null | { saved: boolean } };
      const cacheKey = contentKeys.article(userId, articleId);
      const previous = queryClient.getQueryData<Awaited<ReturnType<typeof contentApi.article>>>(cacheKey);
      const nextSaved = !currentlySaved;
      if (previous) {
        queryClient.setQueryData(cacheKey, {
          ...previous,
          reader_state: { ...previous.reader_state, saved: nextSaved },
        });
      }
      return { previous: previous ? { saved: previous.reader_state.saved } : null };
    },
    onError: (_error, _variables, context) => {
      if (!articleId || !context?.previous) return;
      const cacheKey = contentKeys.article(userId, articleId);
      queryClient.setQueryData<Awaited<ReturnType<typeof contentApi.article>>>(cacheKey, (current) =>
        current ? { ...current, reader_state: { ...current.reader_state, saved: context.previous!.saved } } : current,
      );
    },
    onSettled: () => {
      // The saved list is a separate query, and it is the one place that must be
      // refetched rather than written: the row order and the `article: null` markers are
      // the server's decision.
      void queryClient.invalidateQueries({ queryKey: contentKeys.saved(userId) });
      void queryClient.invalidateQueries({ queryKey: contentKeys.all(userId) });
    },
  });
}

/** `POST /content/articles/:id/feedback` — the five answers the backend accepts. */
export function useContentFeedback(articleId: string | null) {
  const userId = useContentActorId();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (feedback: ContentFeedbackChoice) => {
      if (!articleId) throw new Error("no article");
      return contentApi.feedback(articleId, feedback, uuidv4());
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: contentKeys.all(userId) });
    },
  });
}

/** `POST /content/settings` — personalisation on/off and the reader's own caps. */
export function useContentSettingsUpdate() {
  const userId = useContentActorId();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (patch: { personalization_enabled?: boolean; per_article_daily_cap?: number; daily_impression_cap?: number }) =>
      contentApi.updateSettings(patch),
    onSuccess: () => {
      // Turning personalisation off changes which articles qualify at all, so every
      // cached page of this reader's content is stale the moment the write lands.
      void queryClient.invalidateQueries({ queryKey: contentKeys.all(userId) });
    },
  });
}

/** `POST /content/journeys/:id/start` — one controlled enrolment, no auto-start. */
export function useStartJourney(journeyId: string | null) {
  const userId = useContentActorId();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (!journeyId) throw new Error("no journey");
      return contentApi.startJourney(journeyId, uuidv4());
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: contentKeys.journeys(userId) });
      if (journeyId) void queryClient.invalidateQueries({ queryKey: contentKeys.journey(userId, journeyId) });
      void queryClient.invalidateQueries({ queryKey: contentKeys.all(userId) });
    },
  });
}

/** `POST /content/journeys/progress` — completing one step, and the day it happened on. */
export function useCompleteJourneyStep(params: { enrollmentId: string | null; journeyId: string | null }) {
  const userId = useContentActorId();
  const queryClient = useQueryClient();
  const { enrollmentId, journeyId } = params;

  return useMutation({
    mutationFn: async (stepId: string) => {
      if (!enrollmentId) throw new Error("no enrolment");
      return contentApi.completeJourneyStep({ enrollment_id: enrollmentId, step_id: stepId }, uuidv4());
    },
    onSettled: () => {
      if (journeyId) void queryClient.invalidateQueries({ queryKey: contentKeys.journey(userId, journeyId) });
      void queryClient.invalidateQueries({ queryKey: contentKeys.journeys(userId) });
    },
  });
}

/** Re-exported so screens show the same Persian failure copy as every other request. */
export { contentUserMessage };
