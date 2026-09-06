import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";

import type { ContentActiveJourney, ContentSavedRow } from "@/src/lib/api/endpoints/content";
import { contentApi } from "@/src/lib/api/endpoints/content";
import { queryClient } from "./queryClient";
import { useAuthStore } from "./state/authStore";
import { contentKeys } from "@/src/features/content/state/contentKeys";
import { useActiveJourneys, useSavedContent } from "@/src/features/content/hooks/useContentQueries";
import type { AuthUser } from "@/src/features/auth/types/auth.types";

/**
 * Scenario H from the acceptance list, at the layer where the leak would actually
 * happen: the query cache.
 *
 * Reader A signs in, reads a feed, saves an article and is inside a journey. A logs
 * out. B signs in on the same device. B must see nothing of A — not the saved titles,
 * not the journey enrolment, not a feed page that would render before the network
 * answered. The cache is the only place where that could go wrong on a cold start,
 * which is why this file exercises the real `authStore.setUnauthenticated`, the real
 * `QueryClient` the app mounts, the real query keys and the real hooks; only the
 * transport (`contentApi`) is stubbed, so the two "accounts" can be served from
 * different data without a server.
 *
 * It also asserts the second half of the guarantee: the keys are scoped by `user_id`,
 * so even a cache entry that somehow outlived a logout could not be *read* by the next
 * account. Removing the user scoping from `contentKeys` breaks this file.
 */

jest.mock("@/src/lib/api/endpoints/content", () => {
  const actual = jest.requireActual("@/src/lib/api/endpoints/content");
  return {
    ...actual,
    contentApi: { saved: jest.fn(), activeJourneys: jest.fn() },
  };
});

const api = contentApi as unknown as Record<string, jest.Mock>;

const A: AuthUser = { user_id: "user-A", email: "a@example.org", role: "patient" };
const B: AuthUser = { user_id: "user-B", email: "b@example.org", role: "patient" };

const A_SAVED: ContentSavedRow[] = [
  {
    id: "p-1",
    kind: "SAVE",
    target_type: "ARTICLE",
    target_id: "article-of-A",
    created_at: "2026-09-01T00:00:00.000Z",
    article: {
      id: "article-of-A",
      slug: "solar-eclipse-and-migraine",
      title: "عنوان خصوصی کاربر A",
      summary: null,
      cover_url: null,
      reading_minutes: 4,
      content_type: "ARTICLE",
      published_at: "2026-09-01T00:00:00.000Z",
    },
  } as unknown as ContentSavedRow,
];

const A_JOURNEYS: ContentActiveJourney[] = [
  {
    enrollment: {
      id: "en-A",
      journey_id: "j-A",
      status: "ACTIVE",
      anchor_date: "2026-09-01",
      completed_at: null,
    },
    journey: { id: "j-A", slug: "s", name: "مسیر کاربر A", description: null, language: "fa", status: "PUBLISHED" },
    completed_steps: [],
    due_step: null,
  },
];

function wrapper({ children }: { children: React.ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

async function signInAs(user: AuthUser) {
  useAuthStore.setState({ status: "authenticated", user });
}

afterAll(() => {
  // Clearing the caches disposes react-query's garbage-collection timers, which would
  // otherwise hold the test process open for five minutes after the assertions end.
  queryClient.getQueryCache().clear();
  queryClient.getMutationCache().clear();
});

beforeEach(() => {
  jest.clearAllMocks();
  queryClient.clear();
  useAuthStore.setState({ status: "unauthenticated", user: null });
});

describe("session isolation of the personalised cache", () => {
  it("serves A’s data to A", async () => {
    await signInAs(A);
    api.saved.mockResolvedValue(A_SAVED);
    api.activeJourneys.mockResolvedValue(A_JOURNEYS);

    const { result } = renderHook(() => ({ saved: useSavedContent(), journeys: useActiveJourneys() }), { wrapper });

    await waitFor(() => expect(result.current.saved.rows.length).toBe(1));
    expect(result.current.saved.rows[0]!.target_id).toBe("article-of-A");
    expect(result.current.journeys.journeys[0]!.journey?.name).toBe("مسیر کاربر A");

    // Cached under A's key only.
    expect(queryClient.getQueryData(contentKeys.saved("user-A"))).toBeTruthy();
    expect(queryClient.getQueryData(contentKeys.saved("user-B"))).toBeUndefined();
  });

  it("leaves nothing in the cache when A signs out — and B’s first render asks the server", async () => {
    await signInAs(A);
    api.saved.mockResolvedValue(A_SAVED);
    api.activeJourneys.mockResolvedValue(A_JOURNEYS);

    const first = renderHook(() => ({ saved: useSavedContent(), journeys: useActiveJourneys() }), { wrapper });
    await waitFor(() => expect(first.result.current.saved.rows.length).toBe(1));

    // Logout unmounts the authenticated tree, so the cache is asserted empty rather
    // than merely unreadable — the app's own teardown is what makes that true, and a
    // still-mounted observer would re-create an `anonymous` entry the moment the cache
    // was cleared (also harmless: `enabled: false`, and never keyed to a real user).
    first.unmount();

    act(() => {
      useAuthStore.getState().setUnauthenticated();
    });

    // The session teardown dropped every entry, queries and mutations both.
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0);
    expect(queryClient.getQueryData(contentKeys.saved("user-A"))).toBeUndefined();
    expect(queryClient.getQueryData(contentKeys.journeys("user-A"))).toBeUndefined();

    // B signs in. The saved list and the journey list are fetched again, and A's rows
    // never reach B's screen — the transport answers for B with nothing.
    api.saved.mockResolvedValue([]);
    api.activeJourneys.mockResolvedValue([]);
    await signInAs(B);
    const second = renderHook(() => ({ saved: useSavedContent(), journeys: useActiveJourneys() }), { wrapper });

    await waitFor(() => expect(second.result.current.saved.isPending).toBe(false));
    expect(second.result.current.saved.rows).toEqual([]);
    expect(second.result.current.journeys.journeys).toEqual([]);
    // one call per query for A, one per query for B — no cache hit pretending to be fresh
    expect(api.saved).toHaveBeenCalledTimes(2);
    expect(api.activeJourneys).toHaveBeenCalledTimes(2);
    // and B's entries are keyed to B
    expect(queryClient.getQueryData(contentKeys.saved("user-B"))).toEqual([]);
  });

  it("drops every kind of content entry a session can leave behind", async () => {
    // Enumerated on purpose: a teardown that clears "the feed" but not the article,
    // the saved list or the journey enrolment still leaks health-shaped data.
    queryClient.setQueryData(contentKeys.feed("user-A", 1), { items: [], page: 1 });
    queryClient.setQueryData(contentKeys.todayModule("user-A"), { items: [] });
    queryClient.setQueryData(contentKeys.article("user-A", "art-1"), { content: {} });
    queryClient.setQueryData(contentKeys.saved("user-A"), A_SAVED);
    queryClient.setQueryData(contentKeys.journeys("user-A"), A_JOURNEYS);
    queryClient.setQueryData(contentKeys.journey("user-A", "j-A"), { steps: [] });
    queryClient.setQueryData(contentKeys.settings("user-A"), { personalization_enabled: false });
    queryClient.setQueryData(["reminders", "user-A"], { items: [] });

    expect(queryClient.getQueryCache().getAll()).toHaveLength(8);

    act(() => {
      useAuthStore.getState().setUnauthenticated();
    });

    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0);
    for (const key of [
      contentKeys.feed("user-A", 1),
      contentKeys.todayModule("user-A"),
      contentKeys.article("user-A", "art-1"),
      contentKeys.saved("user-A"),
      contentKeys.journeys("user-A"),
      contentKeys.journey("user-A", "j-A"),
      contentKeys.settings("user-A"),
    ]) {
      expect(queryClient.getQueryData(key)).toBeUndefined();
    }
  });
});
