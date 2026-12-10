import { parseNaturalCareIntent, normalizePersianText } from "./careIntentEngine";

describe("Intelligent Natural Care Intent Engine", () => {
  it("normalizes Persian and Arabic letters, digits, and diacritics", () => {
    const raw = "آزمایشگاهِ كودك  و  تفسير ۱۲۳";
    const normalized = normalizePersianText(raw);
    expect(normalized).toBe("ازمایشگاه کودک و تفسیر 123");
  });

  it("extracts recipient metadata (mother) and matches cardiology symptoms", () => {
    const res = parseNaturalCareIntent("برای مادرم دکتر قلب و تپش شدید میخوام");
    expect(res).not.toBeNull();
    expect(res?.extractedDetails.recipient).toBe("مادر (عضو خانواده)");
    expect(res?.primaryIntent.category).toContain("قلب");
    expect(res?.primaryIntent.confidence).toBe("high");
  });

  it("extracts lab test review queries accurately", () => {
    const res = parseNaturalCareIntent("تفسیر جواب آزمایش خون");
    expect(res).not.toBeNull();
    expect(res?.primaryIntent.title).toContain("تفسیر نتیجه آزمایش");
    expect(res?.primaryIntent.topicId).toBe("lab_review");
  });

  it("extracts home nursing & injection requests with home modality", () => {
    const res = parseNaturalCareIntent("وصل کردن سرم و تزریق آمپول در خانه");
    expect(res).not.toBeNull();
    expect(res?.primaryIntent.category).toBe("پرستاری در منزل");
    expect(res?.primaryIntent.modality).toBe("اعزام به منزل");
  });

  it("extracts pharmacy and drug interaction queries", () => {
    const res = parseNaturalCareIntent("تداخل دارویی قرص با داروساز");
    expect(res).not.toBeNull();
    expect(res?.primaryIntent.category).toBe("مشاوره داروسازی");
  });

  it("extracts mental health and depression counseling queries", () => {
    const res = parseNaturalCareIntent("مشاوره با روانشناس برای استرس و افسردگی شدید");
    expect(res).not.toBeNull();
    expect(res?.primaryIntent.category).toBe("سلامت روان");
    expect(res?.primaryIntent.confidence).toBe("high");
  });

  it("matches orthopedic symptoms (knee pain / disk)", () => {
    const res = parseNaturalCareIntent("زانودرد شدید و دیسک کمر دارم");
    expect(res).not.toBeNull();
    expect(res?.primaryIntent.category).toContain("ارتوپدی");
  });

  it("matches gastroenterology symptoms (stomach ache / reflux)", () => {
    const res = parseNaturalCareIntent("سوزش سر دل و رفلاکس شدید معده");
    expect(res).not.toBeNull();
    expect(res?.primaryIntent.category).toContain("گوارش");
  });

  it("matches pediatric symptoms (child fever / baby crying)", () => {
    const res = parseNaturalCareIntent("تب شدید بچم و گریه نوزاد");
    expect(res).not.toBeNull();
    expect(res?.extractedDetails.recipient).toBe("فرزند / کودک");
    expect(res?.primaryIntent.category).toContain("اطفال");
  });

  it("handles typos gracefully via fuzzy matching (e.g. ارتوپت or فزیوتراپی)", () => {
    const res = parseNaturalCareIntent("دکتر ارتوپت برای درد مفصل");
    expect(res).not.toBeNull();
    expect(res?.primaryIntent.category).toContain("ارتوپدی");
  });

  it("falls back to intelligent guided care for general queries", () => {
    const res = parseNaturalCareIntent("یه مشکلی دارم کمکم کنید");
    expect(res).not.toBeNull();
    expect(res?.primaryIntent.title).toContain("یه مشکلی دارم کمکم کنید");
    expect(res?.alternatives.length).toBeGreaterThan(0);
  });
});
