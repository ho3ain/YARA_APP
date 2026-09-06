/**
 * Query keys for personalised content.
 *
 * Every key is scoped by the signed-in `user_id`, and the whole cache is dropped when
 * the session ends (`clearSessionCache`). Personalised content is health data about a
 * specific person: neither the feed, nor a saved list, nor a journey enrolment may
 * survive into the next account on the same device.
 *
 * `page` is part of the feed key because the backend paginates: each page is its own
 * cached response, appended at render time, so "load more" never refetches what is
 * already on screen and never pretends to have loaded more than the server returned.
 */
export const contentKeys = {
  all: (userId: string | null) => ["content", userId ?? "anonymous"] as const,

  feed: (userId: string | null, page: number) =>
    [...contentKeys.all(userId), "feed", page] as const,

  /** Today's module is its own query: it must not re-render or refetch For You. */
  todayModule: (userId: string | null) => [...contentKeys.all(userId), "today"] as const,

  article: (userId: string | null, articleId: string) =>
    [...contentKeys.all(userId), "article", articleId] as const,

  saved: (userId: string | null) => [...contentKeys.all(userId), "saved"] as const,

  journeys: (userId: string | null) => [...contentKeys.all(userId), "journeys"] as const,

  /** The published-journey shelf, kept apart from the reader’s own enrolments. */
  journeyShelf: (userId: string | null) =>
    [...contentKeys.all(userId), "journey-shelf"] as const,

  journey: (userId: string | null, journeyId: string) =>
    [...contentKeys.all(userId), "journey", journeyId] as const,

  settings: (userId: string | null) => [...contentKeys.all(userId), "settings"] as const,
};

/**
 * Limits are the app's own layout decision, never a filter of the recommendation:
 * Today shows three because a module that long is what fits above the reader's day,
 * and For You pages by seven because that is one scroll. Which articles arrive, and
 * in what order, is entirely the backend's.
 */
export const CONTENT_TODAY_LIMIT = 3;
export const CONTENT_FEED_PAGE_SIZE = 7;
