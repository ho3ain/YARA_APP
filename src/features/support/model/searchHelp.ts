/**
 * Deterministic Persian search over the real help corpus.
 *
 * There is no backend search contract (the content API is a personalized
 * editorial feed with no search endpoint) and the help corpus is small and
 * local — so search here is honest deterministic ranking: Persian/Arabic
 * normalization, token AND-match, question-weighted scoring. No semantic
 * pretending, no fake "smart" results: what matches, ranks; what doesn't,
 * doesn't.
 */

import { HELP_TOPICS, type HelpTopic } from "./helpTopics";

/** Arabic variants → Persian, digits → Latin, punctuation/diacritics off. */
export function normalizePersian(input: string): string {
  return input
    .replace(/[يى]/g, "ی")
    .replace(/[ك]/g, "ک")
    .replace(/[ۀة]/g, "ه")
    .replace(/[أإآ]/g, "ا")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "") // harakat + tatweel
    .replace(/[\u200c\u200f\u200e]/g, "") // ZWNJ / directional marks
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[،؛؟!.,:;()«»"'\-_/\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export type HelpSearchResult = {
  topic: HelpTopic;
  /** Higher matches the question better — ordering is by this, descending. */
  score: number;
};

export const HELP_SEARCH_MIN_TOKEN_LENGTH = 2;

/**
 * Rank help topics for a query. Every token must appear in the question or
 * the answer or the keywords (AND); a topic matched in its question always
 * outranks one matched only in its body.
 */
export function searchHelpTopics(
  query: string,
  topics: HelpTopic[] = HELP_TOPICS,
): HelpSearchResult[] {
  const normalizedQuery = normalizePersian(query);
  if (!normalizedQuery) return [];

  const tokens = normalizedQuery
    .split(" ")
    .filter((t) => t.length >= HELP_SEARCH_MIN_TOKEN_LENGTH);
  if (tokens.length === 0) return [];

  const results: HelpSearchResult[] = [];
  for (const topic of topics) {
    const question = normalizePersian(topic.question);
    const answer = normalizePersian(topic.answer);
    const keywords = normalizePersian((topic.keywords ?? []).join(" "));

    let score = 0;
    let matchedAll = true;
    for (const token of tokens) {
      const inQuestion = question.includes(token);
      const inAnswer = answer.includes(token) || keywords.includes(token);
      if (!inQuestion && !inAnswer) {
        matchedAll = false;
        break;
      }
      if (inQuestion) {
        score += 3;
        if (question.startsWith(token)) score += 1;
      }
      if (inAnswer) score += 1;
    }
    if (matchedAll && score > 0) {
      results.push({ topic, score });
    }
  }

  return results.sort(
    (a, b) => b.score - a.score || topics.indexOf(a.topic) - topics.indexOf(b.topic),
  );
}
