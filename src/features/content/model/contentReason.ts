import type { ContentReasonCode } from "@/src/lib/api/endpoints/content";

/**
 * What each `reason_code` is allowed to say on screen.
 *
 * The backend names *why* it chose an article; it never writes Persian, and the app
 * never invents a reason. This map is the whole of the presentation: one place,
 * type-checked against the code list, so adding a code in the backend shows up here
 * as a compile error rather than as an untranslated label in front of a patient.
 *
 * The wording is deliberately flat. «MEDICATION_RELEVANT» means the article is
 * about a medication this reader has; it does not mean the article is necessary,
 * safe for them, or a substitute for advice — so the label stops at relevance.
 */
export const CONTENT_REASON_LABELS: Record<ContentReasonCode, string> = {
  MEDICATION_RELEVANT: "مرتبط با داروی شما",
  CONDITION_RELEVANT: "مرتبط با وضعیت سلامت شما",
  SYMPTOM_RELEVANT: "بر پایهٔ نشانه‌هایی که ثبت کرده‌اید",
  TREATMENT_STAGE_RELEVANT: "مرتبط با مرحلهٔ فعلی درمان شما",
  HEALTH_GOAL_RELEVANT: "هم‌راستا با هدف سلامت شما",
  ADHERENCE_SUPPORT: "برای تداوم مصرف دارو",
  BEHAVIOR_RELEVANT: "بر پایهٔ فعالیت‌های اخیر شما",
  JOURNEY_RELEVANT: "بخشی از مسیر درمانی شما",
  CAREGIVER_RELEVANT: "برای مراقبت از کسی که به او اهمیت می‌دهید",
  PROFILE_COMPLETION: "برای کامل کردن پروفایل سلامت",
  EDITORIAL: "انتخاب تحریریهٔ یارا",
  DISCOVERY: "محتوای تازه برای شما",
  CAMPAIGN_RELEVANT: "بخشی از برنامهٔ حمایتی شما",
};

/** The short label used for the topic line when there is no reason to explain. */
export const CONTENT_TOPIC_FALLBACK_LABEL = "از مجموعهٔ محتوای یارا";

/**
 * The Persian line for a reason code, or null when the code is unknown.
 *
 * An unknown code is not an error worth showing: a newer backend may add reasons
 * this build does not know, and a made-up explanation would be worse than no
 * explanation. The caller hides the line; `contentTelemetry` records the code so
 * the gap is visible while debugging instead of being silent.
 */
export function contentReasonLabel(code: string | null | undefined): string | null {
  if (typeof code !== "string" || code.length === 0) return null;
  const label = (CONTENT_REASON_LABELS as Record<string, string | undefined>)[code];
  return typeof label === "string" && label.length > 0 ? label : null;
}

/** Reasons worth logging as "this build does not know that", for debugging only. */
export function isKnownContentReasonCode(code: string): code is ContentReasonCode {
  return Object.prototype.hasOwnProperty.call(CONTENT_REASON_LABELS, code);
}

/**
 * The article kinds, in the reader's language. `content_type` comes from the
 * editorial model, so a type the app has never seen renders as nothing at all —
 * a wrong label on a health article is worse than no label.
 */
export const CONTENT_TYPE_LABELS: Record<string, string> = {
  GUIDE: "راهنما",
  SHORT_TIP: "نکتهٔ کوتاه",
  SAFETY_NOTICE: "هشدار ایمنی",
  JOURNEY_INTRO: "آغاز مسیر درمان",
  TRACKER_PROMPT: "ثبت روزانه",
  PRODUCT_GUIDE: "راهنمای دارو",
};

export function contentTypeLabel(type: string | null | undefined): string | null {
  if (typeof type !== "string" || type.length === 0) return null;
  const label = CONTENT_TYPE_LABELS[type];
  return typeof label === "string" && label.length > 0 ? label : null;
}

/** `CONTENT_SOURCE_KINDS`, as a reader would read them under «منابع». */
export const CONTENT_SOURCE_LABELS: Record<string, string> = {
  GUIDELINE: "دستور بالینی",
  STUDY: "مطالعهٔ علمی",
  REGULATORY: "سند رسمی",
  CLINICAL_PROTOCOL: "پروتکل درمانگاهی",
  EXPERT_CONSENSUS: "نظر کارشناسان",
  OTHER: "منبع",
};

export function contentSourceLabel(kind: string | null | undefined): string | null {
  if (typeof kind !== "string" || kind.length === 0) return null;
  const label = CONTENT_SOURCE_LABELS[kind];
  return typeof label === "string" && label.length > 0 ? label : "منبع";
}

/**
 * Debug-only trace. The reader never sees this, and it carries no clinical value:
 * a code name and nothing else.
 */
const seenUnknownCodes = new Set<string>();

export function noteUnknownContentReasonCode(code: string): void {
  if (seenUnknownCodes.has(code)) return;
  seenUnknownCodes.add(code);
  if (process.env.NODE_ENV !== "production") {
    console.warn(`[content] reason code without a label: ${code}`);
  }
}

/** Test seam: the "already warned" set is module state, so a suite must reset it. */
export function resetContentReasonWarnings(): void {
  seenUnknownCodes.clear();
}
