import type { AuthUser } from "@/src/features/auth/types/auth.types";
import type {
  ContentArticleView,
  ContentFeedItem,
  ContentFeedPage,
  ContentJourneyView,
  ContentResolvedSlot,
  ContentSavedRow,
  ContentJourneyShelfRow,
  ContentActiveJourney,} from "@/src/lib/api/endpoints/content";

/**
 * Payloads shaped exactly like the reader contract, so a component can never pass a test by
 * reading a field the backend does not send. These are *fixtures*, not a fake API: every
 * screen in these suites still goes through the real query hooks and the mocked transport.
 */
export function feedSlot(overrides: Partial<ContentResolvedSlot> = {}): ContentResolvedSlot {
  return {
    slot_id: "slot-1",
    position: "END",
    kind: "PRODUCT",
    code: null,
    title: "داروی شما",
    description: "برنامهٔ مصرف را بررسی کنید",
    target: { medication_id: "m-1", eligible: true },
    fallback_used: false,
    fallback_reason: null,
    ...overrides,
  };
}

export function feedItem(index = 1, overrides: Partial<ContentFeedItem> = {}): ContentFeedItem {
  return {
    content: {
      id: `a-${index}`,
      slug: `article-${index}`,
      title: `مقالهٔ ${index}`,
      summary: `خلاصهٔ مقالهٔ ${index}`,
      cover_url: null,
      language: "fa",
      content_type: "GUIDE",
      reading_minutes: 4,
      published_at: "2026-09-01T00:00:00.000Z",
      topic: { id: "t-1", name: "فشار خون", slug: "blood-pressure" },
      tags: [],
    },
    content_type: "GUIDE",
    reason_code: "CONDITION_RELEVANT",
    reason_codes: ["CONDITION_RELEVANT"],
    actions: [],
    slots: [],
    product: null,
    journey: null,
    campaign: null,
    metadata: {
      enabled: true,
      score: 0.5,
      factors: {},
      matched_rule_ids: [],
      candidate_position: index,
      diversity_group: { topic_id: "t-1", content_type: "GUIDE" },
    },
    ...overrides,
  };
}

export function feedPage(items: ContentFeedItem[], overrides: Partial<ContentFeedPage> = {}): ContentFeedPage {
  return {
    items,
    page: 1,
    limit: 7,
    has_more: false,
    generated_at: "2026-09-06T09:00:00.000Z",
    candidate_count: items.length,
    excluded_count: 0,
    blocked_count: 0,
    seen_held_back_count: 0,
    policy: {
      diversity_max_per_topic: 2,
      diversity_max_per_content_type: 2,
      seen_cooldown_days: 3,
      per_article_daily_cap: 3,
      daily_impression_cap: 20,
      max_active_slots: 3,
    },
    ...overrides,
  };
}

export function articleView(overrides: Partial<ContentArticleView> = {}): ContentArticleView {
  return {
    content: {
      article: {
        id: "a-1",
        slug: "first-week",
        title: "هفتهٔ اول درمان",
        summary: "آنچه در روزهای اول انتظار می‌رود.",
        body: "بند اول دربارهٔ شروع دارو.\n\nبند دوم دربارهٔ پیگیری.",
        cover_url: null,
        reading_minutes: 5,
        language: "fa",
        content_type: "GUIDE",
        status: "PUBLISHED",
        published_at: "2026-09-01T00:00:00.000Z",
        author_user_id: "u-9",
      },
      topics: [{ id: "t-1", slug: "blood-pressure", name: "فشار خون", description: null }],
      tags: [],
      health_context: { conditions: [], medications: [], symptoms: [] },
      health_goals: [],
      treatment_stages: [],
      sources: [
        {
          id: "s-1",
          kind: "GUIDELINE",
          title: "راهنمای بالینی فشار خون",
          url: "https://example.org/guideline",
          publisher: "انجمن قلب",
          published_on: null,
        },
      ],
      journeys: [{ id: "j-1", slug: "start", name: "آغاز درمان" }],
    },
    why_this: {
      reason_codes: ["MEDICATION_RELEVANT"],
      matched_rule_ids: ["r-1"],
      score: 0.72,
      factors: { health: 0.4 },
      personalization_enabled: true,
    },
    slots: [feedSlot({ position: "AFTER_INTRO" })],
    products: [{ medication_id: "m-1", eligible: true }],
    allowed_interactions: [
      { kind: "OPEN", enabled: true },
      { kind: "READ", enabled: true },
      { kind: "SAVE", enabled: true },
      { kind: "HELPFUL", enabled: true },
      { kind: "LESS_LIKE_THIS", enabled: true },
      { kind: "HIDE", enabled: true },
    ],
    reader_state: { saved: false, less_liked: false, hidden: false },
    ...overrides,
  };
}

export function savedRow(overrides: Partial<ContentSavedRow> = {}): ContentSavedRow {
  return {
    id: "p-1",
    user_id: "u-1",
    kind: "SAVED",
    target_type: "ARTICLE",
    target_id: "a-1",
    reason_code: null,
    expires_at: null,
    created_at: "2026-09-02T10:00:00.000Z",
    updated_at: "2026-09-02T10:00:00.000Z",
    article: {
      id: "a-1",
      slug: "first-week",
      title: "هفتهٔ اول درمان",
      summary: "آنچه در روزهای اول انتظار می‌رود.",
      cover_url: null,
      reading_minutes: 5,
      content_type: "GUIDE",
      published_at: "2026-09-01T00:00:00.000Z",
    },
    ...overrides,
  };
}

export function journeyView(overrides: Partial<ContentJourneyView> = {}): ContentJourneyView {
  return {
    journey: { id: "j-1", slug: "start", name: "آغاز درمان", description: "شش هفته همراهی", language: "fa" },
    steps: [
      {
        id: "st-1",
        day_offset: 0,
        sort_order: 1,
        title: "مقالهٔ آغاز را بخوانید",
        kind: "ARTICLE",
        target: null,
        article: { id: "a-1", slug: "first-week", title: "هفتهٔ اول درمان" },
      },
      { id: "st-2", day_offset: 3, sort_order: 2, title: "فشار خون را ثبت کنید", kind: "HEALTH_RECORD", target: null, article: null },
    ],
    enrollment: null,
    completed_step_ids: [],
    due_step_id: "st-1",
    total_steps: 2,
    ...overrides,
  };
}

/** A session user shaped like `AuthUser`, because every content query is keyed by `user_id`. */
export const CONTENT_TEST_USER: AuthUser = {
  user_id: "u-1",
  email: "reader@example.org",
  role: "patient",
};

/** One row of `GET /content/journeys` — the reader's journey shelf. */
export function journeyShelfRow(
  overrides: Partial<ContentJourneyShelfRow> = {}
): ContentJourneyShelfRow {
  return {
    id: "j-1",
    slug: "first-month",
    name: "ماه اول درمان",
    description: "چهار مرحلهٔ کوتاه برای هفته‌های اول پس از شروع درمان.",
    language: "fa",
    step_count: 4,
    enrollment: null,
    ...overrides,
  };
}

/**
 * One entry of `GET /content/journeys/active`. `due_step` is the backend's row shape
 * (a foreign key to the article, not a joined object), which is exactly why the shelf
 * and the enrolment list have separate types.
 */
export function activeJourneyRow(overrides: Partial<ContentActiveJourney> = {}): ContentActiveJourney {
  return {
    enrollment: {
      id: "en-1",
      journey_id: "j-1",
      status: "ACTIVE",
      anchor_date: "2026-09-01",
      completed_at: null,
    },
    journey: {
      id: "j-1",
      slug: "first-month",
      name: "ماه اول درمان",
      description: "چهار مرحلهٔ کوتاه برای هفته‌های اول.",
      language: "fa",
      status: "PUBLISHED",
    },
    completed_steps: ["st-1"],
    due_step: {
      id: "st-2",
      journey_id: "j-1",
      day_offset: 3,
      sort_order: 2,
      title: "فشار خون را ثبت کنید",
      kind: "HEALTH_RECORD",
      article_id: null,
      target: null,
      created_at: "2026-09-01T00:00:00.000Z",
    },
    ...overrides,
  };
}
