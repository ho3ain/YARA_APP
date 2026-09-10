/**
 * The reader-facing content API.
 *
 * Every type here mirrors a backend response field for field — the feed envelope
 * from `ContentFeedService.forUser`, the reader article from
 * `ContentFeedService.detailForUser`, the resolved slot from
 * `ContentSlotService.resolveForReader`. Nothing is renamed and nothing is
 * invented: the app renders what the backend decided, including the order of the
 * feed, the reason codes, which slot was used and whether a product was eligible.
 *
 * The backend is `salamat_backend/src/modules/content`. If a field drifts there,
 * `content.contract.test.ts` fails here rather than the UI silently going blank.
 */

import { apiClient } from "../client";

// ---------------------------------------------------------------- vocabulary

/** `ContentArticleType` — what kind of piece this is. */
export type ContentArticleType =
  | "GUIDE"
  | "SHORT_TIP"
  | "SAFETY_NOTICE"
  | "JOURNEY_INTRO"
  | "TRACKER_PROMPT"
  | "PRODUCT_GUIDE";

/** `ContentReasonCode` — why the backend chose this article for this reader. */
export type ContentReasonCode =
  | "MEDICATION_RELEVANT"
  | "CONDITION_RELEVANT"
  | "SYMPTOM_RELEVANT"
  | "TREATMENT_STAGE_RELEVANT"
  | "HEALTH_GOAL_RELEVANT"
  | "ADHERENCE_SUPPORT"
  | "BEHAVIOR_RELEVANT"
  | "JOURNEY_RELEVANT"
  | "CAREGIVER_RELEVANT"
  | "PROFILE_COMPLETION"
  | "EDITORIAL"
  | "DISCOVERY"
  | "CAMPAIGN_RELEVANT";

/** `ContentActionKind` — the nine things a slot can offer. */
export type ContentSlotKind =
  | "PRODUCT"
  | "ACTION"
  | "JOURNEY"
  | "TREATMENT"
  | "REMINDER"
  | "HEALTH_RECORD"
  | "PROFILE"
  | "CUSTOM_CONTENT"
  | "NONE";

/** `ContentSlotPosition` — where in the article the slot belongs. */
export type ContentSlotPosition = "AFTER_INTRO" | "MID_ARTICLE" | "END";

/** `ContentInteractionKind` — what the reader did. */
export type ContentInteractionKind =
  | "IMPRESSION"
  | "OPEN"
  | "READ"
  | "SAVE"
  | "UNSAVE"
  | "HELPFUL"
  | "NOT_HELPFUL"
  | "LESS_LIKE_THIS"
  | "CTA_CLICK"
  | "HIDE"
  | "PRODUCT_CLICK"
  | "ACTION_CLICK"
  | "JOURNEY_START"
  | "JOURNEY_STEP_COMPLETE"
  | "CAMPAIGN_IMPRESSION"
  | "CAMPAIGN_CLICK"
  | "CAMPAIGN_DISMISS";

/** `ContentInteractionSurface` — where the signal came from. */
export type ContentInteractionSurface = "FEED" | "DETAIL" | "SEARCH" | "PREVIEW";

/** Where a source came from; drives the label next to the citation. */
export type ContentSourceKind =
  | "GUIDELINE"
  | "STUDY"
  | "REGULATORY"
  | "CLINICAL_PROTOCOL"
  | "EXPERT_CONSENSUS"
  | "OTHER";

// --------------------------------------------------------------------- slots

/**
 * `ResolvedSlot` — the backend has already decided what this slot offers this
 * reader, including whether the primary offer was replaced by its fallback.
 * The app does not re-check eligibility; it renders this.
 */
export interface ContentResolvedSlot {
  slot_id: string;
  position: ContentSlotPosition;
  kind: ContentSlotKind;
  /**
   * `content_action.code`, the catalogue key the app routes on. Two ACTION slots
   * share a `kind` and lead to different screens, so `kind` alone is not enough
   * to navigate — and `code` is null only when no action backs the slot.
   */
  code: string | null;
  title: string;
  description: string | null;
  /** Per-kind payload: `medication_id`, `journey_id`, `measurement_definition_id` … */
  target: Record<string, unknown> | null;
  fallback_used: boolean;
  fallback_reason: "DISPLAY_CONDITION" | "PRODUCT_UNAVAILABLE" | "ACTION_DISABLED" | null;
}

// ----------------------------------------------------------------- feed item

/** The card projection the feed sends for an article. */
export interface ContentFeedCard {
  id: string;
  slug: string;
  title: string;
  summary: string;
  cover_url: string | null;
  language: string;
  content_type: ContentArticleType;
  reading_minutes: number | null;
  published_at: string | null;
  topic: { id: string; name: string; slug: string } | null;
  tags: string[];
}

/** One row of `GET /content/articles` (published-content browse). */
export type ContentArticleListItem = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  cover_url: string | null;
  language: string;
  reading_minutes: number | null;
  published_at: string | null;
  topic: { id: string; name: string; slug: string } | null;
};

/** The browse envelope — `has_more` is the only pagination signal. */
export type ContentArticleBrowsePage = {
  items: ContentArticleListItem[];
  page: number;
  limit: number;
  total: number;
  has_more: boolean;
};

/** One ranked item of `GET /content/for-me`. */
export interface ContentFeedItem {
  content: ContentFeedCard;
  content_type: ContentArticleType;
  /** The single reason the backend considers primary, already picked by priority. */
  reason_code: ContentReasonCode;
  reason_codes: ContentReasonCode[];
  actions: {
    slot_id: string;
    kind: string;
    title: string;
    description: string | null;
    target: Record<string, unknown> | null;
    fallback_used: boolean;
    fallback_reason: string | null;
  }[];
  slots: ContentResolvedSlot[];
  product: { medication_id: string; eligible: boolean } | null;
  journey: { id: string; name: string; next_step_day: number | null } | null;
  campaign: { campaign_id: string; slug: string; placement: string } | null;
  /** Ranking internals, present so a support answer does not need code. Unused by the UI. */
  metadata: {
    enabled: boolean;
    score: number;
    factors: Record<string, number>;
    matched_rule_ids: string[];
    candidate_position: number;
    diversity_group: { topic_id: string | null; content_type: string };
  };
}

/** The feed envelope. `has_more` is the only pagination signal that exists. */
export interface ContentFeedPage {
  items: ContentFeedItem[];
  page: number;
  limit: number;
  has_more: boolean;
  generated_at: string;
  candidate_count: number;
  excluded_count: number;
  blocked_count: number;
  seen_held_back_count: number;
  policy: {
    diversity_max_per_topic: number;
    diversity_max_per_content_type: number;
    seen_cooldown_days: number;
    per_article_daily_cap: number;
    daily_impression_cap: number;
    max_active_slots: number;
  };
}

// --------------------------------------------------------------- article view

/** A source citation. The gate refuses publication without one, so this is never empty. */
export interface ContentArticleSourceRow {
  id: string;
  kind: ContentSourceKind;
  title: string;
  url: string | null;
  publisher: string | null;
  published_on: string | null;
}

export interface ContentArticleRecord {
  id: string;
  slug: string;
  title: string;
  summary: string;
  /** Editorial body. Plain text, paragraph breaks included — not HTML, not Markdown. */
  body: string;
  cover_url: string | null;
  reading_minutes: number | null;
  language: string;
  content_type: ContentArticleType;
  status: string;
  published_at: string | null;
  author_user_id: string | null;
}

/** The reader projection of an article. `audience_rules` is deliberately absent. */
/**
 * What an article is about, in the catalogue's own keys: `condition_id` on a
 * condition and `medication_id` on a medication, because those tables name their
 * primary keys after themselves rather than using `id`. The types say so exactly,
 * so a card that shows a medication name never reaches for a field that is not there.
 */
export interface ContentArticleAssembly {
  article: ContentArticleRecord;
  topics: { id: string; slug: string; name: string; description: string | null }[];
  tags: { id: string; slug: string; name: string }[];
  health_context: {
    conditions: { condition_id: string; name: string; category: string | null }[];
    medications: {
      medication_id: string;
      name: string;
      generic_name: string | null;
      description: string | null;
      brand_name: string | null;
      dosage_form: string | null;
      strength: string | null;
      image_url: string | null;
    }[];
    symptoms: { id: string; name: string }[];
  };
  health_goals: { id: string; code: string; name: string; description: string | null }[];
  treatment_stages: { id: string; code: string; name: string; sequence: number }[];
  sources: ContentArticleSourceRow[];
  journeys: { id: string; slug: string; name: string }[];
}

/** What `GET /content/articles/:id` answers. */
export interface ContentArticleView {
  content: ContentArticleAssembly;
  why_this: {
    reason_codes: ContentReasonCode[];
    matched_rule_ids: string[];
    score: number;
    factors: Record<string, number>;
    personalization_enabled: boolean;
  };
  slots: ContentResolvedSlot[];
  products: { medication_id: string; eligible: boolean }[];
  /** The interaction kinds the backend will accept from this reader right now. */
  allowed_interactions: { kind: ContentInteractionKind; enabled: boolean }[];
  reader_state: { saved: boolean; less_liked: boolean; hidden: boolean };
}

// ------------------------------------------------------------------- bodies

/** `RecordInteractionDto`. `read_seconds` is a string on the wire, not a number. */
export interface ContentInteractionInput {
  kind: ContentInteractionKind;
  article_id?: string;
  target_id?: string;
  reason?: string;
  slot_id?: string;
  surface?: ContentInteractionSurface;
  read_seconds?: string;
}

/** `ContentFeedbackDto` — five codes, no free text. */
export type ContentFeedbackChoice =
  | "HELPFUL"
  | "NOT_HELPFUL"
  | "TOO_LONG"
  | "TOO_SIMPLE"
  | "NOT_INTERESTED";

/** `UpdateContentSettingsDto`. */
export interface ContentSettings {
  personalization_enabled: boolean;
  per_article_daily_cap: number;
  daily_impression_cap: number;
}

/** `content_user_preference`, as the reader routes return it. */
export interface ContentPreferenceRow {
  id: string;
  user_id: string;
  kind: "SAVED" | "HIDDEN" | "LESS_LIKE" | "INTERESTED" | "DISMISSED";
  target_type: "ARTICLE" | "TOPIC" | "TAG";
  target_id: string;
  reason_code: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

/** `POST /content/articles/:id/unsave` answers with how many rows stopped applying. */
export interface ContentUnsaveResult {
  removed: number;
}

/** `POST /content/articles/:id/less-like-this` cools the article and its topics. */
export interface ContentLessLikeResult {
  article: ContentPreferenceRow;
  topics: number;
}

/** The card the backend hydrates onto each saved row. */
export interface ContentSavedArticleCard {
  id: string;
  slug: string;
  title: string;
  summary: string;
  cover_url: string | null;
  reading_minutes: number | null;
  content_type: ContentArticleType;
  published_at: string | null;
}

/**
 * A row of `GET /content/saved`. `article` is null when the content was archived or
 * deleted after the reader saved it: the entry stays, marked unavailable.
 */
export interface ContentSavedRow extends ContentPreferenceRow {
  article: ContentSavedArticleCard | null;
}

// ------------------------------------------------------------------ journeys

export type ContentJourneyStepKind =
  | "ARTICLE"
  | "ACTION"
  | "PRODUCT"
  | "TREATMENT"
  | "REMINDER"
  | "HEALTH_RECORD";

export interface ContentJourneyStep {
  id: string;
  day_offset: number;
  sort_order: number;
  title: string;
  kind: ContentJourneyStepKind;
  target: Record<string, unknown> | null;
  article: { id: string; slug: string; title: string } | null;
}

/** `ContentJourneyService.viewForUser`. */
export interface ContentJourneyView {
  journey: {
    id: string;
    slug: string;
    name: string;
    description: string | null;
    language: string;
  };
  steps: ContentJourneyStep[];
  enrollment: {
    id: string;
    status: "ACTIVE" | "COMPLETED" | "ABANDONED";
    anchor_date: string;
    completed_at: string | null;
  } | null;
  completed_step_ids: string[];
  due_step_id: string | null;
  total_steps: number;
}

/**
 * A step as `GET /content/journeys/active` returns it: the raw row, so the article is a
 * foreign key rather than a joined object. The journey view is the surface that joins the
 * article, which is why the two types are separate — a screen reading `article.title` off
 * this shape would find nothing, and finding nothing silently is worse than a compile error.
 */
export interface ContentJourneyStepRow {
  id: string;
  journey_id: string;
  day_offset: number;
  sort_order: number;
  title: string;
  kind: ContentJourneyStepKind;
  article_id: string | null;
  target: Record<string, unknown> | null;
  created_at: string;
}

/**
 * One entry of `GET /content/journeys` — the reader's journey shelf.
 *
 * `step_count` is the backend's count of the journey's steps; the app never counts
 * them itself, because the reader's list is one query and a per-journey count would
 * be N+1. `enrollment` is null when this reader has not started the journey, which
 * is the only state in which the app may offer "start".
 */
export interface ContentJourneyShelfRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  language: string;
  step_count: number;
  enrollment: {
    id: string;
    status: "ACTIVE" | "COMPLETED" | "ABANDONED";
    anchor_date: string;
    completed_steps: number;
    completed_at: string | null;
  } | null;
}

/** One entry of `GET /content/journeys/active`. */
export interface ContentActiveJourney {
  enrollment: {
    id: string;
    journey_id: string;
    status: "ACTIVE" | "COMPLETED" | "ABANDONED";
    anchor_date: string;
    completed_at: string | null;
  };
  /** Null when the journey row was removed after this reader enrolled. */
  journey: {
    id: string;
    slug: string;
    name: string;
    description: string | null;
    language: string;
    status: string;
  } | null;
  completed_steps: string[];
  due_step: ContentJourneyStepRow | null;
}

export interface ContentJourneyStartResult {
  enrollment: { id: string; journey_id: string; status: string; anchor_date: string };
  already_active: boolean;
}

export interface ContentJourneyProgressResult {
  progress: { id: string; enrollment_id: string; step_id: string; completed_at: string; on_schedule: boolean };
  completed_steps: number;
  total_steps: number;
  journey_completed: boolean;
}

// -------------------------------------------------------------------- client

const CONTENT_PREFIX = "/content";

// ---------------------------------------------------------------- campaigns

/**
 * `ContentCampaignPlacement`, as the backend names it. Each placement belongs to a
 * screen: Today draws HOME_TOP and HOME_CARD, an article draws READER_HEADER, the
 * journey screens draw JOURNEY_PROMPT. A placement this build does not draw is not a
 * problem — the campaign is simply not shown there, and never on a screen it was not
 * meant for.
 */
export type ContentCampaignPlacement =
  | "HOME_TOP"
  | "HOME_CARD"
  | "READER_HEADER"
  | "JOURNEY_PROMPT"
  | "MEDICATION_SCREEN";

/** `CampaignReaderView`: eligibility resolved, CTA resolved, caps reported. */
export interface ContentCampaignReaderView {
  campaign_id: string;
  slug: string;
  name: string;
  placement: ContentCampaignPlacement;
  reason_codes: ContentReasonCode[];
  content: {
    article_id: string;
    slug: string;
    title: string;
    summary: string;
    cover_url: string | null;
    content_type: ContentArticleType;
    reading_minutes: number | null;
  } | null;
  cta: ContentResolvedSlot | null;
  matched_rule_ids: string[];
  metadata: {
    activated_at: string | null;
    ends_at: string | null;
    impressions_today: number;
    impression_cap_per_user_daily: number;
  };
}

export interface ContentCampaignPage {
  items: ContentCampaignReaderView[];
  generated_at: string;
  candidate_count: number;
}

/** Only these two kinds are accepted on the campaign interaction route. */
export type ContentCampaignInteractionKind = "CAMPAIGN_CLICK" | "CAMPAIGN_DISMISS";

export const contentApi = {
  /**
   * The personalised feed. The backend chooses the order, the reasons and the
   * capping; `limit` is bounded to 3..7 by the DTO, which is why the Today
   * module asks for three and For You asks for seven.
   */
  feed: (params?: { page?: number; limit?: number }) =>
    apiClient
      .get<ContentFeedPage>(`${CONTENT_PREFIX}/for-me`, { params })
      .then((r) => r.data),

  /** The reader article view; a 404 also means "outside your audience". */
  article: (articleId: string) =>
    apiClient
      .get<ContentArticleView>(`${CONTENT_PREFIX}/articles/${articleId}`)
      .then((r) => r.data),

  /**
   * OPS-050 — the published-content browse (the ONE FAQ source; the old
   * bundled help corpus is gone). The title-search parameter is `q` —
   * verified against the backend ListArticlesDto (whitelist strips anything
   * else). Published articles only; the backend decides ordering.
   */
  listArticles: (params?: {
    q?: string;
    topic_id?: string;
    language?: string;
    page?: number;
    limit?: number;
  }) =>
    apiClient
      .get<ContentArticleBrowsePage>(`${CONTENT_PREFIX}/articles`, { params })
      .then((r) => r.data),

  /** `POST …/impression` takes no body: the article in the path is the payload. */
  recordImpression: (articleId: string, idempotencyKey?: string) =>
    apiClient
      .post(`${CONTENT_PREFIX}/articles/${articleId}/impression`, {}, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),

  recordInteraction: (
    articleId: string,
    body: ContentInteractionInput,
    idempotencyKey?: string
  ) =>
    apiClient
      .post(`${CONTENT_PREFIX}/articles/${articleId}/interaction`, body, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),

  save: (articleId: string, idempotencyKey?: string) =>
    apiClient
      .post<ContentPreferenceRow>(`${CONTENT_PREFIX}/articles/${articleId}/save`, {}, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),

  unsave: (articleId: string, idempotencyKey?: string) =>
    apiClient
      .post<ContentUnsaveResult>(`${CONTENT_PREFIX}/articles/${articleId}/unsave`, {}, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),

  hide: (articleId: string, idempotencyKey?: string) =>
    apiClient
      .post<ContentPreferenceRow>(`${CONTENT_PREFIX}/articles/${articleId}/hide`, {}, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),

  lessLike: (articleId: string, idempotencyKey?: string) =>
    apiClient
      .post<ContentLessLikeResult>(
        `${CONTENT_PREFIX}/articles/${articleId}/less-like-this`,
        {},
        { headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {} }
      )
      .then((r) => r.data),

  feedback: (articleId: string, feedback: ContentFeedbackChoice, idempotencyKey?: string) =>
    apiClient
      .post<ContentPreferenceRow>(`${CONTENT_PREFIX}/articles/${articleId}/feedback`, { feedback }, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),

  saved: () =>
    apiClient
      .get<ContentSavedRow[]>(`${CONTENT_PREFIX}/saved`)
      .then((r) => r.data),

  settings: () =>
    apiClient.get<ContentSettings>(`${CONTENT_PREFIX}/settings`).then((r) => r.data),

  updateSettings: (patch: Partial<ContentSettings>) =>
    apiClient
      .post<ContentSettings>(`${CONTENT_PREFIX}/settings`, patch)
      .then((r) => r.data),

  /**
   * Every published journey with this reader's place in it. `GET /content/journeys`
   * is what makes starting a journey possible from the app at all: before it, the
   * only reader-facing journey list was the reader's own enrolments.
   */
  journeyShelf: () =>
    apiClient
      .get<ContentJourneyShelfRow[]>(`${CONTENT_PREFIX}/journeys`)
      .then((r) => r.data),

  activeJourneys: () =>
    apiClient
      .get<ContentActiveJourney[]>(`${CONTENT_PREFIX}/journeys/active`)
      .then((r) => r.data),

  /** The published journey, its steps, and this reader's place in them. */
  journey: (journeyId: string) =>
    apiClient
      .get<ContentJourneyView>(`${CONTENT_PREFIX}/journeys/${journeyId}`)
      .then((r) => r.data),

  /** Idempotent server-side: a second call returns the existing enrolment. */
  startJourney: (journeyId: string, idempotencyKey?: string) =>
    apiClient
      .post<ContentJourneyStartResult>(`${CONTENT_PREFIX}/journeys/${journeyId}/start`, {}, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),

  completeJourneyStep: (
    params: { enrollment_id: string; step_id: string },
    idempotencyKey?: string
  ) =>
    apiClient
      .post<ContentJourneyProgressResult>(`${CONTENT_PREFIX}/journeys/progress`, params, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),

  /**
   * Campaigns live right now for this reader. The backend already applied the same
   * audience rules and the same daily caps it applies to the feed, so the app renders
   * what it is given; it has no business deciding whether a campaign is for this
   * person. `content` is null when a campaign has no article behind it, and then the
   * card shows the campaign itself and nothing more.
   */
  campaigns: (params?: { limit?: number }) =>
    apiClient
      .get<ContentCampaignPage>(`${CONTENT_PREFIX}/campaigns/for-me`, { params })
      .then((r) => r.data),

  /** `POST /content/campaigns/:id/impression` — the reader was really shown it. */
  recordCampaignImpression: (campaignId: string, idempotencyKey?: string) =>
    apiClient
      .post(`${CONTENT_PREFIX}/campaigns/${campaignId}/impression`, {}, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),

  /** CAMPAIGN_CLICK or CAMPAIGN_DISMISS — the only two kinds this route accepts. */
  campaignInteraction: (
    campaignId: string,
    kind: ContentCampaignInteractionKind,
    surface?: ContentInteractionSurface,
    idempotencyKey?: string,
  ) =>
    apiClient
      .post(`${CONTENT_PREFIX}/campaigns/${campaignId}/interaction`, { kind, surface }, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),
};

// ------------------------------------------------------------ error handling

/**
 * The backend error code, whether the transport wrapped it or not.
 *
 * `apiClient` normalises every failure into a `SalamatError` whose `code` is the response
 * body's own `code`, and Nest's exception filter nests the domain code under `details`
 * (`error_code`) for the failures that carry one — `ARTICLE_NOT_FOUND`, `JOURNEY_NOT_PUBLISHED`,
 * the `SLOT_*` gate blockers. Both places are read, in that order, because the specific code
 * is what a log line is useful for and the generic one is what a fallback has to work with.
 *
 * Nothing branches on this in the UI. Codes go to the console; the reader gets Persian
 * sentences from `contentUserMessage`, and a screen that changed its behaviour on a code
 * string would be duplicating the backend's decisions in the wrong place.
 */
export function contentErrorCode(error: unknown): string | null {
  const candidate = error as
    | { code?: unknown; details?: { error_code?: unknown } | null; response?: { data?: { code?: unknown } } }
    | null;
  const nested = candidate?.details?.error_code;
  const direct = (typeof nested === "string" && nested.length > 0 ? nested : null)
    ?? candidate?.code
    ?? candidate?.response?.data?.code;
  return typeof direct === "string" && direct.length > 0 ? direct : null;
}

/** A network failure rather than a server refusal — the offline UI branch. */
export function isContentOfflineError(error: unknown): boolean {
  return Boolean((error as { isNetworkError?: boolean } | null)?.isNetworkError);
}

/**
 * What the reader is told, in Persian, for each way this can fail.
 *
 * Technical codes stay in the logs (§ ERROR MESSAGES); a reader never sees
 * `CONTENT_FEED_FAILED` or an HTTP status. A 404 says "no longer available" and
 * never "you are not allowed" — the backend answers out-of-audience content with
 * 404 precisely so that the difference is not a signal in itself.
 */
export function contentUserMessage(error: unknown, fallback = "دریافت محتوا با مشکل مواجه شد."): string {
  const status = (error as { status?: number } | null)?.status;
  if (isContentOfflineError(error)) {
    return "برای دریافت محتوا به اینترنت متصل شوید.";
  }
  if (status === 404) {
    return "این محتوا دیگر در دسترس نیست.";
  }
  if (status === 403 || status === 401) {
    return "برای دیدن این محتوا دوباره وارد شوید.";
  }
  if (status === 429) {
    return "درخواست‌ها زیاد شد؛ کمی بعد دوباره امتحان کنید.";
  }
  return fallback;
}

/** Only for the debug console: never render this to a reader. */
export function contentDebugMessage(error: unknown): string {
  const message = (error as { message?: unknown } | null)?.message;
  return typeof message === "string" ? message : "unknown error";
}
