/**
 * Deterministic Persian search over the help corpus.
 *
 * The corpus is small and local and no backend search contract exists — this
 * suite pins the honest behavior: real normalization, question-weighted
 * ranking, AND-token semantics, and no invented results.
 */

import { HELP_TOPICS } from "./helpTopics";
import { normalizePersian, searchHelpTopics } from "./searchHelp";

describe("normalizePersian", () => {
  it("folds Arabic variants onto Persian letters", () => {
    expect(normalizePersian("چگونه يک دارو کجا")).toBe("چگونه یک دارو کجا");
    expect(normalizePersian("كد اتصال")).toBe("کد اتصال");
  });

  it("folds Persian and Arabic digits onto Latin digits", () => {
    expect(normalizePersian("کد ۶ رقمی")).toBe("کد 6 رقمی");
    expect(normalizePersian("٠١٢")).toBe("012");
  });

  it("strips punctuation, diacritics and ZWNJ, and collapses spaces", () => {
    expect(normalizePersian("می‌توانم اضافه كنم؟")).toBe("میتوانم اضافه کنم");
    expect(normalizePersian("  سلام،   دنیا!  ")).toBe("سلام دنیا");
  });
});

describe("searchHelpTopics", () => {
  it("finds topics by words of the question", () => {
    const results = searchHelpTopics("دارو اضافه");
    expect(results[0]?.topic.id).toBe("add-medication");
  });

  it("matches a query written with Arabic chars and Persian digits", () => {
    const results = searchHelpTopics("كد ٦ رقمی");
    expect(results.map((r) => r.topic.id)).toContain("connection-code");
  });

  it("matches keywords, not only question/answer text", () => {
    // «csv» lives in the keywords of the data topic.
    const results = searchHelpTopics("خروجی csv");
    expect(results.map((r) => r.topic.id)).toContain("data-export-erase");
  });

  it("ranks a question match above an answer-only match", () => {
    // «اتصال» appears in many answers, but two topics have it in the question.
    const results = searchHelpTopics("اتصال");
    const first = results[0]?.topic.id;
    expect(["connection-code", "connection-accesses", "caregiver-add"]).toContain(first);
    const questionMatch = results.find((r) => r.topic.id === "connection-code");
    const answerOnly = results.find((r) => r.topic.id === "account-security");
    if (questionMatch && answerOnly) {
      expect(questionMatch.score).toBeGreaterThan(answerOnly.score);
    }
  });

  it("requires every token to match (AND), so noise filters results out", () => {
    expect(searchHelpTopics("دارو پزشک ناسا").map((r) => r.topic.id)).toEqual([]);
  });

  it("returns nothing for empty or too-short queries", () => {
    expect(searchHelpTopics("")).toEqual([]);
    expect(searchHelpTopics("ا")).toEqual([]);
  });

  it("never invents a topic: results are always corpus members", () => {
    const results = searchHelpTopics("همه چیز");
    results.forEach((r) => expect(HELP_TOPICS).toContain(r.topic));
  });
});
