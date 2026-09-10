/**
 * Contract tests for the mobile ↔ content-backend seam.
 *
 * The backend is the only authority for these routes
 * (`salamat_backend/src/modules/content/controllers/content.controller.ts` and
 * `content-campaign.controller.ts`). Every URL, query name, body field and header here is
 * pinned because a drift in this one file does not throw — it shows a reader an empty feed,
 * or records a "read" that the recommendation engine then believes. Two directions matter:
 *
 *  - **the app must send what the DTO accepts** (`limit` 3..7, `page` ≥ 1, `read_seconds` as a
 *    *string*, `Idempotency-Key` per mutation, no invented fields);
 *  - **the app must not assume anything the contract does not promise** (a saved row's
 *    hydrated `article`, `reader_state`, `has_more` as the only pagination signal).
 *
 * The endpoint module is mocked at its `apiClient` boundary, the same way
 * `progress.contract.test.ts` does, so these tests run with no server and no network.
 */

import { NetworkError, SalamatError, TimeoutError } from "@/src/lib/api/errors";
import { faqEntriesFromPage } from "@/src/features/support/model/faq";
import {
  contentApi,
  contentDebugMessage,
  contentErrorCode,
  contentUserMessage,
  isContentOfflineError,
} from "@/src/lib/api/endpoints/content";

const mockGet = jest.fn();
const mockPost = jest.fn();

jest.mock("@/src/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

const get = mockGet as jest.Mock;
const post = mockPost as jest.Mock;

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  get.mockResolvedValue({ data: undefined });
  post.mockResolvedValue({ data: undefined });
});

describe("the feed", () => {
  it("asks /content/for-me with page and limit, and nothing else", async () => {
    await contentApi.feed({ page: 2, limit: 7 });
    expect(get).toHaveBeenCalledWith("/content/for-me", { params: { page: 2, limit: 7 } });
  });

  it("sends no filter, sort or subject parameter — the reader's identity is the token", async () => {
    await contentApi.feed();
    const options = get.mock.calls[0]?.[1] as { params?: Record<string, unknown> };
    expect(options?.params ?? {}).toEqual({});
  });
});

describe("the published-content browse (OPS-050 FAQ)", () => {
  it("asks GET /content/articles with the DTO's exact `q` name and pagination", async () => {
    await contentApi.listArticles({ q: "رمز", page: 1, limit: 20 });
    expect(get).toHaveBeenCalledWith("/content/articles", {
      params: { q: "رمز", page: 1, limit: 20 },
    });
  });

  it("browses with no params beyond pagination when there is no query", async () => {
    await contentApi.listArticles({ page: 1, limit: 20 });
    const options = get.mock.calls[0]?.[1] as { params?: Record<string, unknown> };
    // No topic/language filter is invented when the caller did not ask for one.
    expect(options?.params).toEqual({ page: 1, limit: 20 });
  });

  it("does not send a `status` filter — the endpoint serves PUBLISHED only", async () => {
    // The backend whitelist on ListArticlesDto is [q, topic_id, language, page, limit];
    // a `status` key would be stripped server-side and must never be sent.
    await contentApi.listArticles({ q: "رمز", page: 1, limit: 20 });
    const options = get.mock.calls[0]?.[1] as { params?: Record<string, unknown> };
    expect(Object.keys(options?.params ?? {})).not.toContain("status");
  });

  it("maps a real page: title→question, summary→answer, topic name only when present", async () => {
    const entries = faqEntriesFromPage({
      items: [
        {
          id: "a-1",
          slug: "reset-password",
          title: "بازیابی رمز عبور",
          summary: "از صفحهٔ ورود شروع کنید.",
          cover_url: null,
          language: "fa",
          reading_minutes: 2,
          published_at: "2026-08-01T00:00:00Z",
          topic: { id: "t-1", name: "حساب کاربری", slug: "account" },
        },
        {
          id: "a-2",
          slug: "code",
          title: "کد اتصال",
          summary: null,
          cover_url: null,
          language: "fa",
          reading_minutes: null,
          published_at: null,
          topic: null,
        },
      ],
      page: 1,
      limit: 20,
      total: 2,
      has_more: false,
    });
    expect(entries).toEqual([
      {
        id: "a-1",
        question: "بازیابی رمز عبور",
        answer: "از صفحهٔ ورود شروع کنید.",
        topicName: "حساب کاربری",
      },
      { id: "a-2", question: "کد اتصال", answer: "", topicName: null },
    ]);
  });
});

describe("the article", () => {
  it("reads one article by id", async () => {
    await contentApi.article("a-1");
    expect(get).toHaveBeenCalledWith("/content/articles/a-1");
  });

  it("does not ask for the audience rules the admin surface uses", async () => {
    // The reader projection on the backend omits `audience_rules`; the client must not try
    // to buy it back with a query flag.
    await contentApi.article("a-1");
    expect(get).toHaveBeenCalledWith("/content/articles/a-1");
    expect(get.mock.calls[0]).toHaveLength(1);
    expect(get.mock.calls[0]?.[1]).toBeUndefined();
  });
});

describe("recording what happened", () => {
  it("posts an impression with an empty body — the path id is the payload", async () => {
    await contentApi.recordImpression("a-1", "key-1");
    expect(post).toHaveBeenCalledWith("/content/articles/a-1/impression", {}, {
      headers: { "Idempotency-Key": "key-1" },
    });
  });

  it("passes the interaction surface and the read seconds through as the DTO names them", async () => {
    await contentApi.recordInteraction(
      "a-1",
      { kind: "READ", surface: "DETAIL", read_seconds: "42" },
      "key-2",
    );
    expect(post).toHaveBeenCalledWith("/content/articles/a-1/interaction", {
      kind: "READ",
      surface: "DETAIL",
      read_seconds: "42",
    }, { headers: { "Idempotency-Key": "key-2" } });
  });

  it("never rewrites OPEN into READ, or a click into a save", async () => {
    await contentApi.recordInteraction("a-1", { kind: "OPEN" });
    expect(post).toHaveBeenCalledWith("/content/articles/a-1/interaction", { kind: "OPEN" }, { headers: {} });

    await contentApi.recordInteraction("a-1", { kind: "PRODUCT_CLICK", slot_id: "s-1" });
    expect(post).toHaveBeenLastCalledWith(
      "/content/articles/a-1/interaction",
      { kind: "PRODUCT_CLICK", slot_id: "s-1" },
      { headers: {} },
    );
  });

  it("sends the five feedback values the DTO allows, and no free text", async () => {
    await contentApi.feedback("a-1", "TOO_LONG", "key-3");
    expect(post).toHaveBeenCalledWith("/content/articles/a-1/feedback", { feedback: "TOO_LONG" }, {
      headers: { "Idempotency-Key": "key-3" },
    });
  });
});

describe("preferences are mutations, not local state", () => {
  it("saves, unsaves, hides and less-likes against the article id", async () => {
    await contentApi.save("a-1", "k");
    await contentApi.unsave("a-1", "k");
    await contentApi.hide("a-1", "k");
    await contentApi.lessLike("a-1", "k");

    expect(post.mock.calls.map((call) => call[0])).toEqual([
      "/content/articles/a-1/save",
      "/content/articles/a-1/unsave",
      "/content/articles/a-1/hide",
      "/content/articles/a-1/less-like-this",
    ]);
  });

  it("returns unsave's `removed` count without inventing an `active` flag", async () => {
    post.mockResolvedValueOnce({ data: { removed: 1 } });
    await expect(contentApi.unsave("a-1")).resolves.toEqual({ removed: 1 });
  });

  it("reads the saved list from /content/saved", async () => {
    await contentApi.saved();
    expect(get).toHaveBeenCalledWith("/content/saved");
  });

  it("reads and writes the reader's own settings", async () => {
    await contentApi.settings();
    expect(get).toHaveBeenLastCalledWith("/content/settings");

    await contentApi.updateSettings({ personalization_enabled: false });
    expect(post).toHaveBeenLastCalledWith("/content/settings", { personalization_enabled: false });
  });
});

describe("journeys", () => {
  it("lists active enrolments and reads one published journey", async () => {
    await contentApi.activeJourneys();
    await contentApi.journey("j-1");
    expect(get).toHaveBeenNthCalledWith(1, "/content/journeys/active");
    expect(get).toHaveBeenNthCalledWith(2, "/content/journeys/j-1");
  });

  it("reads the journey shelf from its own route, with no query string of its own", async () => {
    // The shelf is the backend's list; the app sends no limit, no sort, no filter —
    // there is nothing for a device to decide about which journeys exist.
    await contentApi.journeyShelf();
    expect(get).toHaveBeenCalledWith("/content/journeys");
  });

  it("starts a journey with one POST and no body", async () => {
    await contentApi.startJourney("j-1", "k-1");
    expect(post).toHaveBeenCalledWith("/content/journeys/j-1/start", {}, {
      headers: { "Idempotency-Key": "k-1" },
    });
  });

  it("reports progress with the enrolment and step the server issued", async () => {
    await contentApi.completeJourneyStep({ enrollment_id: "e-1", step_id: "s-1" }, "k-2");
    expect(post).toHaveBeenCalledWith("/content/journeys/progress", { enrollment_id: "e-1", step_id: "s-1" }, {
      headers: { "Idempotency-Key": "k-2" },
    });
  });
});

describe("campaigns", () => {
  it("asks what is live for this reader", async () => {
    await contentApi.campaigns({ limit: 3 });
    expect(get).toHaveBeenCalledWith("/content/campaigns/for-me", { params: { limit: 3 } });
  });

  it("records shown, clicked and dismissed — and nothing that claims delivery", async () => {
    await contentApi.recordCampaignImpression("c-1", "k");
    await contentApi.campaignInteraction("c-1", "CAMPAIGN_CLICK", "FEED", "k");
    await contentApi.campaignInteraction("c-1", "CAMPAIGN_DISMISS", "FEED", "k");

    expect(post.mock.calls.map((call) => [call[0], call[1]])).toEqual([
      ["/content/campaigns/c-1/impression", {}],
      ["/content/campaigns/c-1/interaction", { kind: "CAMPAIGN_CLICK", surface: "FEED" }],
      ["/content/campaigns/c-1/interaction", { kind: "CAMPAIGN_DISMISS", surface: "FEED" }],
    ]);
  });
});

describe("failure handling", () => {
  it("separates a network failure from a server refusal", () => {
    expect(isContentOfflineError(new NetworkError("no route"))).toBe(true);
    expect(isContentOfflineError(new TimeoutError(5000))).toBe(true);
    expect(isContentOfflineError(new SalamatError("NOT_FOUND", "gone", 404))).toBe(false);
  });

  it("prefers the nested domain code over the transport's generic one", () => {
    const error = new SalamatError("CONFLICT", "nope", 409, undefined, undefined, {
      error_code: "JOURNEY_NOT_PUBLISHED",
    });
    expect(contentErrorCode(error)).toBe("JOURNEY_NOT_PUBLISHED");
  });

  it("falls back to the transport code, and to null when there is no code", () => {
    expect(contentErrorCode(new SalamatError("NOT_FOUND", "gone", 404))).toBe("NOT_FOUND");
    expect(contentErrorCode(new Error("unrelated"))).toBeNull();
  });

  it("says the four-oh-four as unavailable, in Persian, and keeps the code for the console", () => {
    const missing = new SalamatError("NOT_FOUND", "ARTICLE_NOT_FOUND", 404, undefined, undefined, {
      error_code: "ARTICLE_NOT_FOUND",
    });
    expect(contentUserMessage(missing)).toBe("این محتوا دیگر در دسترس نیست.");
    // No code, no status, no path in reader-facing copy.
    expect(contentUserMessage(missing)).not.toMatch(/ARTICLE_NOT_FOUND|404|content\//);
    expect(contentDebugMessage(missing)).toContain("ARTICLE_NOT_FOUND");
  });

  it("gives one retry sentence for a server failure, and the feed its own wording", () => {
    const boom = new SalamatError("INTERNAL_ERROR", "boom", 500);
    expect(contentUserMessage(boom)).toBe("دریافت محتوا با مشکل مواجه شد.");
    expect(contentUserMessage(boom, "دریافت محتوای پیشنهادی با مشکل مواجه شد.")).toBe(
      "دریافت محتوای پیشنهادی با مشکل مواجه شد.",
    );
  });

  it("asks for a re-login on an auth failure and slows down on a throttle", () => {
    expect(contentUserMessage(new SalamatError("UNAUTHORIZED", "gone", 401))).toBe(
      "برای دیدن این محتوا دوباره وارد شوید.",
    );
    expect(contentUserMessage(new SalamatError("RATE_LIMITED", "slow down", 429))).toBe(
      "درخواست‌ها زیاد شد؛ کمی بعد دوباره امتحان کنید.",
    );
  });
});
