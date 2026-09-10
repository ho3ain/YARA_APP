/**
 * OPS-050 — the FAQ model over the CONTENT platform.
 *
 * The help corpus is NO LONGER bundled in the app: `GET /content/articles`
 * (published content, OPS-004 decision #10) is the single source. This module
 * only maps the REAL backend rows into the list's display shape — nothing is
 * invented, and a field the backend does not send is never fabricated.
 */

import type { ContentArticleListItem, ContentArticleBrowsePage } from "@/src/lib/api/endpoints/content";

/** One browsable FAQ row (title = question, summary = the real answer text). */
export type FaqEntry = {
  id: string;
  question: string;
  answer: string;
  topicName: string | null;
};

/**
 * Map a real browse page to entries. An article without a summary is still
 * rendered (its title is real content) with an empty answer — never dropped,
 * never padded with local text.
 */
export function faqEntriesFromPage(page: ContentArticleBrowsePage): FaqEntry[] {
  return (page?.items ?? []).map((article: ContentArticleListItem) => ({
    id: article.id,
    question: article.title,
    answer: article.summary ?? "",
    topicName: article.topic?.name ?? null,
  }));
}

/** The truthful empty reasons — a failed request is NEVER one of these. */
export type FaqEmptyReason = "no-query-results" | "no-published-articles";

export function faqEmptyMessage(reason: FaqEmptyReason, hasQuery: boolean): string {
  if (hasQuery) return "نتیجه‌ای پیدا نکردیم";
  return reason === "no-published-articles" ? "هنوز پرسشی ثبت نشده است" : "نتیجه‌ای پیدا نکردیم";
}
