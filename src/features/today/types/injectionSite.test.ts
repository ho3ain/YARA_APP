import {
  calculateSiteAgeCategory,
  getSiteCategoryColor,
  getSiteCategoryLabel,
  isInjectableMedication,
  INJECTION_SITE_DEFINITIONS,
  type InjectionSiteId,
} from "./injectionSite.types";

describe("Injection Site Tracking & Age Calculation", () => {
  const baseDate = new Date("2026-11-09T12:00:00Z");

  it("classifies sites with no prior injection as 'none' (gray)", () => {
    const res = calculateSiteAgeCategory(null, baseDate);
    expect(res.category).toBe("none");
    expect(res.daysAgo).toBeNull();
    expect(getSiteCategoryColor(res.category)).toBe("#9CA3AF");
    expect(getSiteCategoryLabel(res.category)).toContain("بدون سابقه");
  });

  it("classifies injections within the last 14 days as 'recent' (red / rest needed)", () => {
    // 5 days ago
    const injected5DaysAgo = new Date(
      baseDate.getTime() - 5 * 24 * 60 * 60 * 1000,
    ).toISOString();
    const res5 = calculateSiteAgeCategory(injected5DaysAgo, baseDate);
    expect(res5.category).toBe("recent");
    expect(res5.daysAgo).toBe(5);
    expect(getSiteCategoryColor(res5.category)).toBe("#EF4444");
    expect(getSiteCategoryLabel(res5.category)).toBe("کمتر از ۱۴ روز پیش");

    // 13 days ago (< 14 days)
    const injected13DaysAgo = new Date(
      baseDate.getTime() - 13 * 24 * 60 * 60 * 1000,
    ).toISOString();
    const res13 = calculateSiteAgeCategory(injected13DaysAgo, baseDate);
    expect(res13.category).toBe("recent");
    expect(res13.daysAgo).toBe(13);
  });

  it("classifies injections between 14 and 20 days as 'medium' (orange)", () => {
    // Exactly 14 days ago
    const injected14DaysAgo = new Date(
      baseDate.getTime() - 14 * 24 * 60 * 60 * 1000,
    ).toISOString();
    const res14 = calculateSiteAgeCategory(injected14DaysAgo, baseDate);
    expect(res14.category).toBe("medium");
    expect(res14.daysAgo).toBe(14);
    expect(getSiteCategoryColor(res14.category)).toBe("#F97316");

    // 20 days ago
    const injected20DaysAgo = new Date(
      baseDate.getTime() - 20 * 24 * 60 * 60 * 1000,
    ).toISOString();
    const res20 = calculateSiteAgeCategory(injected20DaysAgo, baseDate);
    expect(res20.category).toBe("medium");
    expect(res20.daysAgo).toBe(20);
  });

  it("classifies injections between 21 and 56 days as 'older' (yellow)", () => {
    // 21 days ago (3 weeks)
    const injected21DaysAgo = new Date(
      baseDate.getTime() - 21 * 24 * 60 * 60 * 1000,
    ).toISOString();
    const res21 = calculateSiteAgeCategory(injected21DaysAgo, baseDate);
    expect(res21.category).toBe("older");
    expect(res21.daysAgo).toBe(21);
    expect(getSiteCategoryColor(res21.category)).toBe("#EAB308");

    // 56 days ago (8 weeks)
    const injected56DaysAgo = new Date(
      baseDate.getTime() - 56 * 24 * 60 * 60 * 1000,
    ).toISOString();
    const res56 = calculateSiteAgeCategory(injected56DaysAgo, baseDate);
    expect(res56.category).toBe("older");
    expect(res56.daysAgo).toBe(56);
  });

  it("classifies injections older than 56 days as 'rested' (green / optimal)", () => {
    // 57 days ago (> 56 days)
    const injected57DaysAgo = new Date(
      baseDate.getTime() - 57 * 24 * 60 * 60 * 1000,
    ).toISOString();
    const res57 = calculateSiteAgeCategory(injected57DaysAgo, baseDate);
    expect(res57.category).toBe("rested");
    expect(res57.daysAgo).toBe(57);
    expect(getSiteCategoryColor(res57.category)).toBe("#22C55E");
    expect(getSiteCategoryLabel(res57.category)).toBe("بیش از ۸ هفته پیش");

    // 60 days ago (> 8 weeks)
    const injected60DaysAgo = new Date(
      baseDate.getTime() - 60 * 24 * 60 * 60 * 1000,
    ).toISOString();
    const res60 = calculateSiteAgeCategory(injected60DaysAgo, baseDate);
    expect(res60.category).toBe("rested");
    expect(res60.daysAgo).toBe(60);
    expect(getSiteCategoryColor(res60.category)).toBe("#22C55E");
    expect(getSiteCategoryLabel(res60.category)).toBe("بیش از ۸ هفته پیش");
  });

  it("verifies all front and back anatomical site definitions exist with valid coordinates", () => {
    const sites = Object.values(INJECTION_SITE_DEFINITIONS);
    expect(sites.length).toBeGreaterThanOrEqual(14);

    const frontSites = sites.filter((s) => s.view === "front");
    const backSites = sites.filter((s) => s.view === "back");

    expect(frontSites.length).toBe(8);
    expect(backSites.length).toBe(6);

    for (const site of sites) {
      expect(site.id).toBeTruthy();
      expect(site.label).toBeTruthy();
      expect(site.cx).toBeGreaterThan(0);
      expect(site.cy).toBeGreaterThan(0);
      expect(site.radius).toBeGreaterThan(0);
    }
  });
});

describe("isInjectableMedication helper", () => {
  it("detects injectable medications by Persian names and forms", () => {
    expect(isInjectableMedication({ name: "آمپول نوروبیون" })).toBe(true);
    expect(isInjectableMedication({ name: "انسولین لانتوس" })).toBe(true);
    expect(isInjectableMedication({ name: "پنی‌سیلین ۶.۳.۳" })).toBe(true);
    expect(isInjectableMedication({ dosageForm: "ویال" })).toBe(true);
    expect(isInjectableMedication({ route: "تزریقی" })).toBe(true);
  });

  it("detects injectable medications by Latin keywords and brands", () => {
    expect(isInjectableMedication({ name: "Ozempic 1mg" })).toBe(true);
    expect(isInjectableMedication({ name: "Mounjaro 5mg" })).toBe(true);
    expect(isInjectableMedication({ genericName: "Adalimumab" })).toBe(true);
    expect(isInjectableMedication({ dosageForm: "Subcutaneous" })).toBe(true);
    expect(isInjectableMedication({ route: "intramuscular" })).toBe(true);
  });

  it("respects explicit metadata override", () => {
    expect(
      isInjectableMedication({
        name: "داروی خاص",
        metadata: { requires_injection_site: true },
      }),
    ).toBe(true);
  });

  it("returns false for non-injectable formulations even if name contains keywords", () => {
    expect(
      isInjectableMedication({
        name: "قرص استامینوفن",
        dosageForm: "قرص",
        route: "خوراکی",
      }),
    ).toBe(false);
    expect(
      isInjectableMedication({
        name: "قرص انسولین خوراکی کارآزمایی",
        dosageForm: "tablet",
        route: "oral",
      }),
    ).toBe(false);
    expect(
      isInjectableMedication({
        name: "پماد موضعی متوترکسات",
        dosageForm: "cream",
        route: "topical",
      }),
    ).toBe(false);
    expect(
      isInjectableMedication({
        name: "شربت دیفن هیدرامین",
        dosageForm: "شربت",
      }),
    ).toBe(false);
    expect(
      isInjectableMedication({
        name: "قطره چشمی سیپروفلوکساسین",
        dosageForm: "قطره",
      }),
    ).toBe(false);
    expect(
      isInjectableMedication({
        name: "اسپری تنفسی سالبوتامول",
        dosageForm: "inhaler",
        route: "inhalation",
      }),
    ).toBe(false);
    expect(isInjectableMedication({})).toBe(false);
  });
});
