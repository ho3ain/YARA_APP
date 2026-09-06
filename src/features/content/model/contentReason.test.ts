import {
  CONTENT_REASON_LABELS,
  contentReasonLabel,
  contentSourceLabel,
  contentTypeLabel,
  isKnownContentReasonCode,
  noteUnknownContentReasonCode,
  resetContentReasonWarnings,
} from "./contentReason";

/**
 * The reason map is the only place a `reason_code` becomes Persian, so it is tested as a
 * mapping table rather than as UI: the codes are the backend's enum, the labels are this
 * app's, and an unmapped code must produce nothing rather than a guess.
 */
describe("reason codes", () => {
  const BACKEND_CODES = [
    "MEDICATION_RELEVANT",
    "CONDITION_RELEVANT",
    "SYMPTOM_RELEVANT",
    "TREATMENT_STAGE_RELEVANT",
    "HEALTH_GOAL_RELEVANT",
    "ADHERENCE_SUPPORT",
    "BEHAVIOR_RELEVANT",
    "JOURNEY_RELEVANT",
    "CAREGIVER_RELEVANT",
    "PROFILE_COMPLETION",
    "EDITORIAL",
    "DISCOVERY",
    "CAMPAIGN_RELEVANT",
  ];

  it("covers every code the backend can name", () => {
    // `ContentReasonCode` in the API client mirrors `content-reason-code.enum.ts`; if a
    // code is added there and not here, this list and the map disagree.
    expect(Object.keys(CONTENT_REASON_LABELS).sort()).toEqual([...BACKEND_CODES].sort());
  });

  it("gives every code a Persian label with no Latin fragment in it", () => {
    for (const code of BACKEND_CODES) {
      const label = contentReasonLabel(code);
      expect(typeof label).toBe("string");
      expect((label ?? "").length).toBeGreaterThan(0);
      expect(label).not.toMatch(/[A-Za-z]/);
      expect(label).not.toMatch(/https?:|_|-/);
    }
  });

  it("labels each code differently where the codes differ", () => {
    // Two identical labels would make the trust line meaningless — the reader could not
    // tell "about your medication" from "about your symptom".
    const labels = BACKEND_CODES.map((code) => contentReasonLabel(code));
    expect(new Set(labels).size).toBe(BACKEND_CODES.length);
  });

  it("returns null for an unknown code instead of inventing one", () => {
    expect(contentReasonLabel("SOMETHING_NEW")).toBeNull();
    expect(contentReasonLabel("")).toBeNull();
    expect(contentReasonLabel(null)).toBeNull();
    expect(contentReasonLabel(undefined)).toBeNull();
  });

  it("recognises only the codes it can explain", () => {
    expect(isKnownContentReasonCode("EDITORIAL")).toBe(true);
    expect(isKnownContentReasonCode("NOT_A_CODE")).toBe(false);
  });
});

describe("editorial taxonomy labels", () => {
  it("names the article types the feed can carry", () => {
    expect(contentTypeLabel("GUIDE")).toBe("راهنما");
    expect(contentTypeLabel("SAFETY_NOTICE")).toBe("هشدار ایمنی");
  });

  it("renders an unknown article type as no label at all", () => {
    // A wrong label on a health article is worse than none.
    expect(contentTypeLabel("NEWS_HEADLINE")).toBeNull();
    expect(contentTypeLabel(null)).toBeNull();
  });

  it("names every source kind the backend allows", () => {
    expect(contentSourceLabel("GUIDELINE")).toBe("دستور بالینی");
    expect(contentSourceLabel("OTHER")).toBe("منبع");
    // Unknown kinds still get the generic word, because «منابع» needs a line per source.
    expect(contentSourceLabel("SOMETHING_ELSE")).toBe("منبع");
    expect(contentSourceLabel(null)).toBeNull();
  });
});

describe("debug traces", () => {
  afterEach(() => resetContentReasonWarnings());

  it("warns once per unknown code, not once per render", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    noteUnknownContentReasonCode("SOMETHING_NEW");
    noteUnknownContentReasonCode("SOMETHING_NEW");
    noteUnknownContentReasonCode("SOMETHING_OTHER");
    expect(warn).toHaveBeenCalledTimes(2);
    // The trace carries the code and nothing else — no title, no summary, no user.
    expect(warn.mock.calls[0]?.[0]).toBe("[content] reason code without a label: SOMETHING_NEW");
    warn.mockRestore();
  });
});
