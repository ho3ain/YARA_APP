import { parseNaturalCareIntent } from "./careIntentEngine";

describe("Intelligent Natural Language Care Intent Engine", () => {
  it("returns null for empty or single-character queries", () => {
    expect(parseNaturalCareIntent("")).toBeNull();
    expect(parseNaturalCareIntent("آ")).toBeNull();
  });

  it("extracts recipient (mother) and matches doctor consultation", () => {
    const result = parseNaturalCareIntent("برای مادرم پزشک می‌خوام");
    expect(result).not.toBeNull();
    expect(result?.primaryIntent.category).toBe("خدمات پزشک");
    expect(result?.extractedDetails.recipient).toContain("مادر");
    expect(result?.primaryIntent.confidence).toBe("high");
    expect(result?.alternatives.length).toBeGreaterThan(0);
  });

  it("extracts lab review intent and handles ambiguity with alternatives", () => {
    const result = parseNaturalCareIntent("می‌خوام آزمایش بدم و جوابش رو بررسی کنم");
    expect(result).not.toBeNull();
    expect(result?.primaryIntent.title).toContain("بررسی و تفسیر نتیجه آزمایش");
    expect(result?.alternatives).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ title: expect.stringContaining("آزمایش جدید") }),
        expect.objectContaining({ title: expect.stringContaining("نمونه‌گیری") }),
      ]),
    );
  });

  it("identifies home nursing and wound care requests with in-home modality", () => {
    const result = parseNaturalCareIntent("پرستار برای پانسمان در منزل نیاز دارم");
    expect(result).not.toBeNull();
    expect(result?.primaryIntent.category).toContain("پرستاری");
    expect(result?.extractedDetails.modality).toContain("منزل");
  });

  it("identifies pharmacist drug review requests", () => {
    const result = parseNaturalCareIntent("می‌خوام داروهام رو با داروساز بررسی کنم");
    expect(result).not.toBeNull();
    expect(result?.primaryIntent.category).toContain("داروسازی");
    expect(result?.primaryIntent.topicId).toBe("pharmacist_consultation");
  });

  it("identifies mental health consultation requests", () => {
    const result = parseNaturalCareIntent("برای استرس و اضطراب شدید مشاوره روانشناسی می‌خوام");
    expect(result).not.toBeNull();
    expect(result?.primaryIntent.category).toBe("سلامت روان");
    expect(result?.primaryIntent.topicId).toBe("mental_health");
  });

  it("falls back gracefully to general health intake for generic queries", () => {
    const result = parseNaturalCareIntent("احساس خستگی مفرط و ضعف");
    expect(result).not.toBeNull();
    expect(result?.primaryIntent.title).toContain("احساس خستگی مفرط و ضعف");
    expect(result?.primaryIntent.confidence).toBe("medium");
  });
});
