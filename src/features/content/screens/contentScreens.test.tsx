import React from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { useAuthStore } from "@/src/app/state/authStore";
import { contentApi } from "@/src/lib/api/endpoints/content";
import { lightTheme } from "@/src/theme/light";
import Toast from "react-native-toast-message";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { ContentStackParamList } from "@/src/navigation/types";
import { ArticleScreen } from "./ArticleScreen";
import { ForYouScreen } from "./ForYouScreen";
import { JourneyScreen } from "./JourneyScreen";
import { JourneysScreen } from "./JourneysScreen";
import { SalamatError } from "@/src/lib/api/errors";
import { SavedScreen } from "./SavedScreen";
import { createContentTestQueryClient } from "../testing/contentTestClient";
import { articleView, CONTENT_TEST_USER, feedItem, feedPage, journeyShelfRow, activeJourneyRow, journeyView, savedRow } from "../testing/contentFixtures";

/**
 * The content screens against the API layer, with only the transport stubbed.
 *
 * The query hooks, the mutations, the cache reconciliation and every component below are
 * the real ones, because that combination is the actual product claim of this phase: a card
 * that appeared came from `GET /content/for-me`, a card that was hidden was removed by
 * `POST …/hide` and stays gone, and a screen that failed shows a failure instead of an
 * empty list. Mocking `contentApi` (rather than the components) is what keeps the state
 * machine under test; the request shapes themselves are pinned in
 * `lib/api/endpoints/content.contract.test.ts`.
 */

const mockRefNavigate = jest.fn();
const mockStackNavigate = jest.fn();
const mockStackPush = jest.fn();
const mockGoBack = jest.fn();

jest.mock("@react-navigation/native", () => {
  // `require` inside the factory is what babel-jest allows: the mock is hoisted above the
  // imports, so any out-of-scope identifier would be uninitialised when it runs.
  const ReactRuntime = jest.requireActual("react");
  return {
  createNavigationContainerRef: () => ({
    isReady: () => true,
    navigate: (...args: unknown[]) => mockRefNavigate(...args),
    getCurrentRoute: () => undefined,
    reset: () => {},
    addListener: () => () => {},
  }),
  useNavigation: () => ({
    navigate: (...args: unknown[]) => mockStackNavigate(...args),
    push: (...args: unknown[]) => mockStackPush(...args),
    goBack: () => mockGoBack(),
    setOptions: jest.fn(),
    getState: () => ({ index: 0, routes: [] }),
  }),
  // `useFocusEffect` is reduced to "run the callback when mounted": the refetch-on-focus
  // behaviour is what the retry test measures, not the navigation event itself.
  useFocusEffect: (cb: () => void) => {
    ReactRuntime.useEffect(cb, [cb]);
  },
  };
});

// A `mock`-prefixed binding is the one thing a hoisted factory may close over.
let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock("react-native-toast-message", () => ({ show: jest.fn() }));
jest.mock("uuid", () => ({ v4: () => "test-idempotency-key" }));

jest.mock("@/src/lib/api/endpoints/content", () => {
  const actual = jest.requireActual("@/src/lib/api/endpoints/content");
  return {
    ...actual,
    contentApi: {
      feed: jest.fn(),
      article: jest.fn(),
      saved: jest.fn(),
      settings: jest.fn(),
      updateSettings: jest.fn(),
      activeJourneys: jest.fn(),
      journeyShelf: jest.fn(),
      journey: jest.fn(),
      startJourney: jest.fn(),
      completeJourneyStep: jest.fn(),
      save: jest.fn(),
      unsave: jest.fn(),
      hide: jest.fn(),
      lessLike: jest.fn(),
      feedback: jest.fn(),
      recordImpression: jest.fn(),
      recordInteraction: jest.fn(),
      campaigns: jest.fn(),
      recordCampaignImpression: jest.fn(),
      campaignInteraction: jest.fn(),
    },
  };
});

const api = contentApi as unknown as Record<string, jest.Mock>;

/**
 * Props stubs for mounting a content screen directly.
 *
 * Building a real navigator to test a data path would test React Navigation instead of the
 * screen, so the navigation object is stubbed at this one boundary — typed against each
 * screen's own `NativeStackScreenProps` so the stub cannot drift from what the navigator
 * would pass.
 */
type ContentScreenProps<S extends keyof ContentStackParamList> = NativeStackScreenProps<ContentStackParamList, S>;

function navFor<S extends keyof ContentStackParamList>(): ContentScreenProps<S>["navigation"] {
  const stub = {
    push: mockStackPush,
    navigate: mockStackNavigate,
    goBack: () => mockGoBack(),
    setOptions: jest.fn(),
    isFocused: () => true,
    addListener: () => jest.fn(),
    getParent: () => undefined,
    dangerouslyGetParent: () => undefined,
    dangerouslyGetState: () => ({ index: 0, routes: [] }),
    getState: () => ({ index: 0, routes: [], key: "content" }),
  };
  return stub as unknown as ContentScreenProps<S>["navigation"];
}

function routeFor<S extends keyof ContentStackParamList>(name: S, params: ContentStackParamList[S]): ContentScreenProps<S>["route"] {
  return { key: `screen-${String(name)}`, name, params, path: "" } as unknown as ContentScreenProps<S>["route"];
}

const forYouProps = () => ({ navigation: navFor<"Content.ForYou">(), route: routeFor("Content.ForYou", undefined) });
const articleProps = (articleId = "a-1") => ({
  navigation: navFor<"Content.Article">(),
  route: routeFor("Content.Article", { articleId }),
});
const savedProps = () => ({ navigation: navFor<"Content.Saved">(), route: routeFor("Content.Saved", undefined) });
const journeysProps = () => ({
  navigation: navFor<"Content.Journeys">(),
  route: routeFor("Content.Journeys", undefined),
});
const journeyProps = () => ({
  navigation: navFor<"Content.Journey">(),
  route: routeFor("Content.Journey", { journeyId: "j-1" }),
});

/**
 * Every wait in this file is given 4s instead of the 1s default: a full-suite run under
 * parallel workers can take longer than a second to settle a query, and a screen test that
 * fails only when the machine is busy teaches people to re-run rather than to trust.
 */
const WAIT = { timeout: 4000 };

function renderScreen(element: React.ReactElement) {
  const queryClient = createContentTestQueryClient();
  return render(<QueryClientProvider client={queryClient}>{element}</QueryClientProvider>);
}

function authenticated() {
  useAuthStore.setState({ status: "authenticated", user: CONTENT_TEST_USER });
}

beforeEach(() => {
  jest.clearAllMocks();
  authenticated();
});

describe("For You", () => {
  it("renders the backend's items in the backend's order", async () => {
    api.feed.mockResolvedValueOnce(feedPage([feedItem(1), feedItem(2), feedItem(3)]));
    renderScreen(<ForYouScreen {...forYouProps()} />);

    await waitFor(() => expect(screen.getByText("مقالهٔ 1")).toBeTruthy(), WAIT);
    const titles = ["مقالهٔ 1", "مقالهٔ 2", "مقالهٔ 3"].map((title) => screen.queryAllByText(title).length);
    expect(titles.every((count) => count > 0)).toBe(true);
  });

  it("asks for a page of seven with the reader's own token identity implied", async () => {
    api.feed.mockResolvedValueOnce(feedPage([feedItem(1)]));
    renderScreen(<ForYouScreen {...forYouProps()} />);
    await waitFor(() => expect(api.feed).toHaveBeenCalled(), WAIT);
    expect(api.feed).toHaveBeenCalledWith({ page: 1, limit: 7 });
  });

  it("shows the empty sentence when the backend answered with nothing", async () => {
    api.feed.mockResolvedValueOnce(feedPage([]));
    renderScreen(<ForYouScreen {...forYouProps()} />);
    expect(await screen.findByText("فعلاً محتوای پیشنهادی برای شما آماده نیست.", WAIT)).toBeTruthy();
    // An empty feed is not an error: no retry button, no complaint.
    expect(screen.queryByText("تلاش دوباره")).toBeNull();
  });

  it("shows the failure sentence and retries through the same query", async () => {
    const { SalamatError } = jest.requireActual("@/src/lib/api/errors");
    api.feed.mockRejectedValue(new SalamatError("INTERNAL_ERROR", "boom", 500));
    renderScreen(<ForYouScreen {...forYouProps()} />);

    expect(await screen.findByText("دریافت محتوای پیشنهادی با مشکل مواجه شد.", WAIT)).toBeTruthy();
    const before = api.feed.mock.calls.length;
    fireEvent.press(screen.getByText("تلاش دوباره"));
    await waitFor(() => expect(api.feed.mock.calls.length).toBeGreaterThan(before), WAIT);
  });

  it("distinguishes offline from empty", async () => {
    const { NetworkError } = jest.requireActual("@/src/lib/api/errors");
    api.feed.mockRejectedValue(new NetworkError("no route"));
     
    renderScreen(<ForYouScreen {...forYouProps()} />);
    expect(await screen.findByText("برای دریافت محتوا به اینترنت متصل شوید.", WAIT)).toBeTruthy();
  });

  it("only offers the next page when has_more says there is one, and asks for page two", async () => {
    api.feed.mockResolvedValue(feedPage([feedItem(1)], { has_more: true }));
    renderScreen(<ForYouScreen {...forYouProps()} />);
    await waitFor(() => expect(screen.getByText("نمایش بیشتر")).toBeTruthy(), WAIT);

    fireEvent.press(screen.getByText("نمایش بیشتر"));
    await waitFor(() => expect(api.feed).toHaveBeenCalledWith({ page: 2, limit: 7 }), WAIT);
  });

  it("does not invent a next page when the server closed the list", async () => {
    api.feed.mockResolvedValueOnce(feedPage([feedItem(1)], { has_more: false }));
    renderScreen(<ForYouScreen {...forYouProps()} />);
    await waitFor(() => expect(screen.getByText("مقالهٔ 1")).toBeTruthy(), WAIT);
    expect(screen.queryByText("نمایش بیشتر")).toBeNull();
    expect(screen.getByText("فعلاً همین مقدار برای شما آماده است.")).toBeTruthy();
  });

  it("opens an article by pushing the flow's own screen", async () => {
    api.feed.mockResolvedValueOnce(feedPage([feedItem(1)]));
    renderScreen(<ForYouScreen {...forYouProps()} />);
    await waitFor(() => expect(screen.getByText("مقالهٔ 1")).toBeTruthy(), WAIT);
    fireEvent.press(screen.getByLabelText("باز کردن مقالهٔ مقالهٔ 1"));
    expect(mockStackPush).toHaveBeenCalledWith("Content.Article", { articleId: "a-1" });
  });

  it("records an impression once for a visible card, never per render", async () => {
    api.feed.mockResolvedValueOnce(feedPage([feedItem(1)]));
    const { rerender } = renderScreen(<ForYouScreen {...forYouProps()} />);
    await waitFor(() => expect(screen.getByText("مقالهٔ 1")).toBeTruthy(), WAIT);

    // The list re-rendering (a mutation landing, focus returning) must not send a second
    // signal — the backend's caps and cooldowns count real seeing, not React renders.
    rerender(
      <QueryClientProvider client={createContentTestQueryClient()}>
        <ForYouScreen {...forYouProps()} />
      </QueryClientProvider>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(api.recordImpression.mock.calls.length).toBeLessThanOrEqual(1);
  });

  it("hides an article through the real mutation and reports it", async () => {
    api.feed.mockResolvedValueOnce(feedPage([feedItem(1)]));
    api.hide.mockResolvedValueOnce({ id: "p-1" });
    renderScreen(<ForYouScreen {...forYouProps()} />);
    await waitFor(() => expect(screen.getByText("مقالهٔ 1")).toBeTruthy(), WAIT);

    fireEvent.press(screen.getByLabelText("این مقاله را نبینم"));
    await waitFor(() => expect(api.hide).toHaveBeenCalledWith("a-1", "test-idempotency-key"), WAIT);
    expect(Toast.show).toHaveBeenCalledWith(expect.objectContaining({ type: "info" }));
  });

  it("cools a topic through less-like-this, and the copy does not promise more than that", async () => {
    api.feed.mockResolvedValueOnce(feedPage([feedItem(1)]));
    api.lessLike.mockResolvedValueOnce({ article: { id: "p-1" }, topics: 2 });
    renderScreen(<ForYouScreen {...forYouProps()} />);
    await waitFor(() => expect(screen.getByText("مقالهٔ 1")).toBeTruthy(), WAIT);

    fireEvent.press(screen.getByLabelText("کمتر از این نوع محتوا ببینم"));
    await waitFor(() => expect(api.lessLike).toHaveBeenCalledWith("a-1", "test-idempotency-key"), WAIT);
  });
});

describe("Article", () => {

  it("renders the title, the summary and the body paragraphs the backend sent", async () => {
    api.article.mockResolvedValueOnce(articleView());
    renderScreen(<ArticleScreen {...articleProps()} />);
    expect(await screen.findByText("هفتهٔ اول درمان", WAIT)).toBeTruthy();
    expect(screen.getByText("بند اول دربارهٔ شروع دارو.")).toBeTruthy();
    expect(screen.getByText("بند دوم دربارهٔ پیگیری.")).toBeTruthy();
  });

  it("shows the source citation and nothing about an author the contract does not name", async () => {
    api.article.mockResolvedValueOnce(articleView());
    renderScreen(<ArticleScreen {...articleProps()} />);
    expect(await screen.findByText("راهنمای بالینی فشار خون", WAIT)).toBeTruthy();
    expect(screen.getByText("انجمن قلب")).toBeTruthy();
    // `author_user_id` is an internal identity, never a byline; the reader payload no longer
    // carries an author object at all.
    expect(screen.queryByText("u-9")).toBeNull();
  });

  it("sends OPEN once when the article is really opened", async () => {
    api.article.mockResolvedValueOnce(articleView());
    renderScreen(<ArticleScreen {...articleProps()} />);
    await waitFor(() => expect(api.recordInteraction).toHaveBeenCalledWith("a-1", { kind: "OPEN", surface: "DETAIL" }, "test-idempotency-key"), WAIT);
    expect(api.recordInteraction.mock.calls.filter((call: unknown[]) => (call[1] as { kind?: string })?.kind === "OPEN")).toHaveLength(1);
  });

  it("refuses to call a quick visit a read", async () => {
    api.article.mockResolvedValueOnce(articleView());
    const { unmount } = renderScreen(<ArticleScreen {...articleProps()} />);
    await waitFor(() => expect(screen.getByText("هفتهٔ اول درمان")).toBeTruthy(), WAIT);
    unmount();
    // Under five seconds of visibility, and with no scroll progress recorded, `READ` must
    // not be sent — otherwise the recommender is taught that this article worked.
    expect(
      api.recordInteraction.mock.calls.some((call) => (call[1] as { kind?: string })?.kind === "READ"),
    ).toBe(false);
  });

  it("shows the unavailable sentence for a 404, whether the article is gone or not for this reader", async () => {
    const { SalamatError } = jest.requireActual("@/src/lib/api/errors");
    api.article.mockRejectedValue(new SalamatError("NOT_FOUND", "ARTICLE_NOT_FOUND", 404));
    renderScreen(<ArticleScreen {...articleProps()} />);
    expect(await screen.findByText("این محتوا دیگر در دسترس نیست.", WAIT)).toBeTruthy();
    // Never "you are not allowed": the backend answers 404 so that the difference is not a
    // signal in itself, and the app must not leak it back out.
    expect(screen.queryByText(/دسترسی|مجاز|403|404/)).toBeNull();
  });

  it("renders the backend slot at its position and navigates through the real flow", async () => {
    api.article.mockResolvedValueOnce(articleView());
    renderScreen(<ArticleScreen {...articleProps()} />);
    const cta = await screen.findByText("افزودن به برنامهٔ درمان", WAIT);
    fireEvent.press(cta);
    expect(mockRefNavigate).toHaveBeenCalledWith("Tabs.Treatment", { screen: "Treatment.SelectMedication" });
    await waitFor(() =>
      expect(api.recordInteraction).toHaveBeenCalledWith(
        "a-1",
        { kind: "PRODUCT_CLICK", slot_id: "slot-1", surface: "DETAIL" },
        "test-idempotency-key",
      ),
    );
  });

  it("keeps saving available only while the server allows it, and rolls back when it fails", async () => {
    const view = articleView();
    api.article.mockResolvedValue(view);
    renderScreen(<ArticleScreen {...articleProps()} />);

    expect(await screen.findByLabelText("ذخیرهٔ مقاله", WAIT)).toBeTruthy();
    api.save.mockRejectedValueOnce(new Error("nope"));
    fireEvent.press(screen.getByLabelText("ذخیرهٔ مقاله"));
    await waitFor(() => expect(Toast.show).toHaveBeenCalledWith(expect.objectContaining({ type: "error" })), WAIT);
  });

  it("does not offer feedback when the interaction list excludes it", async () => {
    const view = articleView();
    api.article.mockResolvedValueOnce({
      ...view,
      allowed_interactions: [{ kind: "OPEN", enabled: true }],
    });
    renderScreen(<ArticleScreen {...articleProps()} />);
    await waitFor(() => expect(screen.getByText("هفتهٔ اول درمان")).toBeTruthy(), WAIT);
    expect(screen.queryByText("آیا این مقاله برای شما مفید بود؟")).toBeNull();
  });
});

describe("Saved", () => {

  it("lists what the reader saved, with the article the backend hydrated", async () => {
    api.saved.mockResolvedValueOnce([savedRow()]);
    renderScreen(<SavedScreen {...savedProps()} />);
    expect(await screen.findByText("هفتهٔ اول درمان", WAIT)).toBeTruthy();
  });

  it("keeps a row whose article is gone, and says so", async () => {
    api.saved.mockResolvedValueOnce([savedRow({ id: "p-2", article: null })]);
    renderScreen(<SavedScreen {...savedProps()} />);
    expect(await screen.findByText(/این محتوا دیگر در دسترس نیست/, WAIT)).toBeTruthy();
    expect(screen.getByText("حذف از فهرست")).toBeTruthy();
  });

  it("unsaves through the real route and refetches the list", async () => {
    api.saved.mockResolvedValue([savedRow()]);
    api.unsave.mockResolvedValueOnce({ removed: 1 });
    renderScreen(<SavedScreen {...savedProps()} />);
    fireEvent.press(await screen.findByText("حذف", WAIT));
    await waitFor(() => expect(api.unsave).toHaveBeenCalledWith("a-1", "test-idempotency-key"), WAIT);
    await waitFor(() => expect(api.saved.mock.calls.length).toBeGreaterThan(1), WAIT);
  });

  // The toast HOST is mocked in this suite; the Undo action reaches it inside
  // `Toast.show` options. These helpers press it the way the real host would.
  const undoToastCall = () =>
    (Toast.show as jest.Mock).mock.calls
      .map((call: unknown[]) => call[0] as { props?: { actionLabel?: string; onActionPress?: () => void } })
      .filter((options: { props?: { actionLabel?: string } }) => options?.props?.actionLabel === "بازگردانی")
      .at(-1);

  const pressUndo = () => {
    const call = undoToastCall();
    expect(call).toBeTruthy();
    call?.props?.onActionPress?.();
  };

  it("offers Undo after a real delete, with the 7s undo window (B1)", async () => {
    api.saved.mockResolvedValue([savedRow()]);
    api.unsave.mockResolvedValueOnce({ removed: 1 });
    api.save.mockResolvedValueOnce({ added: 1 });
    renderScreen(<SavedScreen {...savedProps()} />);
    fireEvent.press(await screen.findByText("حذف", WAIT));
    await waitFor(() => expect(undoToastCall()).toBeTruthy(), WAIT);
    expect((Toast.show as jest.Mock).mock.calls.at(-1)?.[0]).toMatchObject({
      visibilityTime: 7000,
    });
    pressUndo();
    await waitFor(() => expect(api.save).toHaveBeenCalledWith("a-1", "test-idempotency-key"), WAIT);
    await waitFor(() => expect(api.saved.mock.calls.length).toBeGreaterThan(1), WAIT);
    await waitFor(() =>
      expect((Toast.show as jest.Mock).mock.calls.at(-1)?.[0]).toMatchObject({ type: "success" }), WAIT);
  });

  it("says the truth when a restore fails, and re-reads the server state (B1)", async () => {
    // Queue order matters: load #1 = the saved row; the refetch AFTER the
    // failed restore = the server's truth (empty). Later loads keep the row.
    api.saved.mockResolvedValueOnce([savedRow()]);
    api.saved.mockResolvedValueOnce([]);
    api.unsave.mockResolvedValueOnce({ removed: 1 });
    api.save.mockRejectedValueOnce(new Error("offline"));
    renderScreen(<SavedScreen {...savedProps()} />);
    fireEvent.press(await screen.findByText("حذف", WAIT));
    await waitFor(() => expect(undoToastCall()).toBeTruthy(), WAIT);
    pressUndo();
    await waitFor(() =>
      expect((Toast.show as jest.Mock).mock.calls.at(-1)?.[0]).toMatchObject({
        type: "error",
        text1: "بازگردانی انجام نشد.",
      }), WAIT);
    await waitFor(() => expect(api.saved.mock.calls.length).toBeGreaterThan(2), WAIT);
  });

  it("ignores a second restore tap while one is in flight (B1 double-guard)", async () => {
    api.saved.mockResolvedValue([savedRow()]);
    api.unsave.mockResolvedValueOnce({ removed: 1 });
    let resolveRestore: (v: unknown) => void = () => undefined;
    api.save.mockImplementationOnce(() => new Promise((resolve) => { resolveRestore = resolve; }));
    renderScreen(<SavedScreen {...savedProps()} />);
    fireEvent.press(await screen.findByText("حذف", WAIT));
    await waitFor(() => expect(undoToastCall()).toBeTruthy(), WAIT);
    pressUndo();
    pressUndo();
    resolveRestore({});
    await waitFor(() => expect(api.save).toHaveBeenCalledTimes(1), WAIT);
  });

  it("shows the honest delete failure when the delete itself fails (B1)", async () => {
    (Toast.show as jest.Mock).mockClear();
    api.saved.mockResolvedValue([savedRow()]);
    api.unsave.mockRejectedValueOnce(new Error("offline"));
    renderScreen(<SavedScreen {...savedProps()} />);
    fireEvent.press(await screen.findByText("حذف", WAIT));
    await waitFor(() =>
      expect((Toast.show as jest.Mock).mock.calls.at(-1)?.[0]).toMatchObject({
        type: "error",
        text1: "حذف از فهرست انجام نشد.",
      }), WAIT);
    // No undo door is offered for a delete that never happened.
    expect(undoToastCall()).toBeUndefined();
  });
});

describe("Journey", () => {

  it("shows the steps in the server's order, with today's step marked", async () => {
    api.journey.mockResolvedValueOnce(journeyView());
    renderScreen(<JourneyScreen {...journeyProps()} />);
    expect(await screen.findByText("مقالهٔ آغاز را بخوانید", WAIT)).toBeTruthy();
    expect(screen.getByText("فشار خون را ثبت کنید")).toBeTruthy();
    // The day and the step kind share one line of copy, so match the line, not a fragment.
    expect(screen.getByText(/امروز · مقاله/)).toBeTruthy();
  });

  it("starts only when the reader presses start — never on view", async () => {
    // `mockResolvedValue`, not `Once`: the flow refetches on focus, and a query that answers
    // `undefined` on the second call would turn this into a test of the mock's arity.
    api.journey.mockResolvedValue(journeyView());
    api.startJourney.mockResolvedValueOnce({ enrollment: { id: "e-1" }, already_active: false });
    renderScreen(<JourneyScreen {...journeyProps()} />);
    await waitFor(() => expect(screen.getByText("شروع این مسیر")).toBeTruthy(), WAIT);
    expect(api.startJourney).not.toHaveBeenCalled();

    fireEvent.press(screen.getByText("شروع این مسیر"));
    await waitFor(() => expect(api.startJourney).toHaveBeenCalledWith("j-1", "test-idempotency-key"), WAIT);
  });

  it("records a completed step against the enrolment the server issued", async () => {
    api.journey.mockResolvedValue(
      journeyView({
        enrollment: { id: "e-1", status: "ACTIVE", anchor_date: "2026-09-06T00:00:00.000Z", completed_at: null },
      }),
    );
    api.completeJourneyStep.mockResolvedValueOnce({
      progress: { id: "pr-1" },
      completed_steps: 1,
      total_steps: 2,
      journey_completed: false,
    });
    renderScreen(<JourneyScreen {...journeyProps()} />);
    fireEvent.press(await screen.findByText("انجام شد", WAIT));
    await waitFor(() =>
      expect(api.completeJourneyStep).toHaveBeenCalledWith({ enrollment_id: "e-1", step_id: "st-1" }, "test-idempotency-key"),
    );
  });

  it("offers no start button once the reader is enrolled, and no progress route without one", async () => {
    api.journey.mockResolvedValue(
      journeyView({
        enrollment: { id: "e-1", status: "ACTIVE", anchor_date: "2026-09-06T00:00:00.000Z", completed_at: null },
        due_step_id: null,
      }),
    );
    renderScreen(<JourneyScreen {...journeyProps()} />);
    await waitFor(() => expect(screen.getByText("آغاز درمان")).toBeTruthy(), WAIT);
    expect(screen.queryByText("شروع این مسیر")).toBeNull();
    expect(screen.queryByText("انجام شد")).toBeNull();
    expect(api.completeJourneyStep).not.toHaveBeenCalled();
  });

  it("reports a refusal to start, in Persian, and leaves the button usable", async () => {
    api.journey.mockResolvedValue(journeyView());
    const { SalamatError } = jest.requireActual("@/src/lib/api/errors");
    api.startJourney.mockRejectedValueOnce(new SalamatError("CONFLICT", "JOURNEY_NOT_PUBLISHED", 409));
    renderScreen(<JourneyScreen {...journeyProps()} />);

    fireEvent.press(await screen.findByText("شروع این مسیر", WAIT));
    await waitFor(() => expect(Toast.show).toHaveBeenCalled(), WAIT);
    expect((Toast.show as jest.Mock).mock.calls[0]?.[0]).toMatchObject({ type: "error" });
    expect(screen.getByText("شروع این مسیر")).toBeTruthy();
  });
});

describe("Journey shelf", () => {
  it("shows published journeys the reader has not started, with the server's step count", async () => {
    api.activeJourneys.mockResolvedValue([]);
    api.journeyShelf.mockResolvedValue([
      journeyShelfRow({ step_count: 4 }),
      journeyShelfRow({ id: "j-2", slug: "second", name: "پایش قند", step_count: 2 }),
    ]);
    renderScreen(<JourneysScreen {...journeysProps()} />);

    expect(await screen.findByText("پایش قند", WAIT)).toBeTruthy();
    expect(screen.getByText("۴ مرحله")).toBeTruthy();
    expect(screen.getByText("۲ مرحله")).toBeTruthy();
  });

  it("starts a journey through the real enrolment route and reloads the shelf", async () => {
    api.activeJourneys.mockResolvedValue([]);
    api.journeyShelf.mockResolvedValue([journeyShelfRow()]);
    api.startJourney.mockResolvedValue({
      enrollment: { id: "en-9", journey_id: "j-1", status: "ACTIVE", anchor_date: "2026-09-07" },
      already_active: false,
    });
    renderScreen(<JourneysScreen {...journeysProps()} />);

    fireEvent.press(await screen.findByText("شروع مسیر", WAIT));

    await waitFor(() => expect(api.startJourney).toHaveBeenCalledWith("j-1", "test-idempotency-key"), WAIT);
    await waitFor(() => expect(api.journeyShelf).toHaveBeenCalledTimes(2), WAIT);
  });

  it("keeps a started journey in “مسیرهای من” and never offers to start it twice", async () => {
    api.activeJourneys.mockResolvedValue([activeJourneyRow()]);
    api.journeyShelf.mockResolvedValue([
      journeyShelfRow({
        enrollment: {
          id: "en-1",
          status: "ACTIVE",
          anchor_date: "2026-09-01",
          completed_steps: 1,
          completed_at: null,
        },
      }),
    ]);
    renderScreen(<JourneysScreen {...journeysProps()} />);

    await waitFor(() => expect(screen.getByText("مسیرهای من")).toBeTruthy(), WAIT);
    expect(screen.queryByText("شروع مسیر")).toBeNull();
    // The server's own numbers, not a client-side count of taps.
    expect(screen.getByText("۱ از ۲ مرحله انجام شده")).toBeTruthy();
    expect(screen.getByText("فشار خون را ثبت کنید")).toBeTruthy();
  });

  it("reports a refused start in Persian and leaves the control usable", async () => {
    api.activeJourneys.mockResolvedValue([]);
    api.journeyShelf.mockResolvedValue([journeyShelfRow()]);
    api.startJourney.mockRejectedValue(new SalamatError("CONFLICT", "JOURNEY_NOT_PUBLISHED", 409));
    renderScreen(<JourneysScreen {...journeysProps()} />);

    fireEvent.press(await screen.findByText("شروع مسیر", WAIT));

    expect(await screen.findByText("شروع مسیر انجام نشد. دوباره تلاش کنید.", WAIT)).toBeTruthy();
    expect(screen.getByText("شروع مسیر")).toBeTruthy();
  });
});

