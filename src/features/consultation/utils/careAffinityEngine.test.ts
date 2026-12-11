import {
  computeUserCareRecommendations,
  COLD_START_RECOMMENDATIONS,
} from "./careAffinityEngine";

describe("CareAffinityEngine - Scalable Collaborative Medical Recommendation", () => {
  it("returns cold-start recommendations when user has no prior history", () => {
    const res = computeUserCareRecommendations([]);
    expect(res).toEqual(COLD_START_RECOMMENDATIONS);
    expect(res.length).toBe(4);
    expect(res[0].basedOnHistory).toBe(false);
  });

  it("handles null or undefined past cases gracefully", () => {
    expect(computeUserCareRecommendations(null)).toEqual(COLD_START_RECOMMENDATIONS);
    expect(computeUserCareRecommendations(undefined)).toEqual(COLD_START_RECOMMENDATIONS);
  });

  it("recommends cardiovascular follow-ups when user had cardiology visit", () => {
    const pastCases = [
      {
        id: "case-1",
        topicId: "top-2",
        question: "درد قفسه سینه خفیف و تپش قلب و نوسان فشار خون داشتم",
        serviceTypeKey: "doctor_consultation",
        created_at: new Date().toISOString(),
      },
    ];

    const recs = computeUserCareRecommendations(pastCases);
    expect(recs.length).toBeGreaterThanOrEqual(2);
    expect(recs[0].basedOnHistory).toBe(true);
    // Should include vital signs monitoring or lab review or cardiac med safety
    const topicIds = recs.map((r) => r.topicId);
    expect(topicIds).toContain("top-6"); // Vital signs
    expect(recs.some((r) => r.rationale.includes("قلب"))).toBe(true);
  });

  it("recommends dermatology follow-ups when user had skin consultation", () => {
    const pastCases = [
      {
        id: "case-skin-1",
        topicId: "top-10",
        question: "جوش‌های مقاوم صورت و خارش پوست",
        serviceTypeKey: "dermatology_review",
        created_at: new Date().toISOString(),
      },
    ];

    const recs = computeUserCareRecommendations(pastCases);
    expect(recs[0].basedOnHistory).toBe(true);
    expect(recs[0].topicId).toBe("top-10");
    expect(recs[0].rationale).toContain("پوست");
  });

  it("deduplicates topics and ranks by recency and weight without nesting", () => {
    const pastCases = [
      {
        id: "c-recent",
        topicId: "top-1",
        question: "تداخل داروی متفورمین با مکمل آهن",
        created_at: new Date().toISOString(),
      },
      {
        id: "c-old",
        topicId: "top-2",
        question: "سردرد و تب",
        created_at: new Date(Date.now() - 100000000).toISOString(),
      },
    ];

    const recs = computeUserCareRecommendations(pastCases);
    const uniqueIds = new Set(recs.map((r) => r.topicId));
    expect(uniqueIds.size).toBe(recs.length);
    expect(recs[0].topicId).toBe("top-1");
  });
});
