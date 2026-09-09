/**
 * The help corpus is product content — it must stay TRUE.
 *
 * This suite pins the corpus-level invariants: unique ids, real actions only,
 * non-empty answers, and a regression guard against the fabrication this
 * phase removed (the old FAQ documented a «توقف یادآوری‌ها» button that does
 * not exist anywhere in the app).
 */

import { HELP_TOPICS, findHelpTopic } from "./helpTopics";

describe("help corpus", () => {
  it("has unique, non-empty topics", () => {
    const ids = HELP_TOPICS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    HELP_TOPICS.forEach((topic) => {
      expect(topic.question.trim().length).toBeGreaterThan(5);
      expect(topic.answer.trim().length).toBeGreaterThan(20);
    });
  });

  it("never documents a control that does not exist (removed fabrication)", () => {
    const corpus = HELP_TOPICS.map((t) => `${t.question} ${t.answer}`).join("\n");
    // «توقف یادآوری‌ها» was never a real control in any build — a help center
    // that invents product behavior fails the user twice.
    expect(corpus).not.toContain("توقف یادآوری‌ها");
    expect(corpus).not.toContain("🔥");
  });

  it("grounds connection copy in the real contract (10-minute TTL)", () => {
    const codeTopic = findHelpTopic("connection-code");
    expect(codeTopic?.answer).toContain("۱۰ دقیقه");
  });

  it("only promises biometric behavior the build actually has (none)", () => {
    const security = findHelpTopic("account-security");
    expect(security?.answer).toContain("بیومتریک در دسترس نیست");
  });
});
