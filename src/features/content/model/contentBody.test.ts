import {
  contentBodyShape,
  formatPersianDate,
  formatReadingMinutes,
  isSafeExternalContentHref,
  looksLikeHtml,
  scrollProgress,
  splitContentParagraphs,
  toContentBlocks,
} from "./contentBody";

/**
 * The body pipeline: plain text stays prose, markup is reduced to a block tree, and no
 * unsafe construct survives either path. These are the three claims the article screen
 * relies on, so they are tested without rendering anything.
 */
describe("a plain-text body", () => {
  it("splits on blank lines and drops the empty ones", () => {
    const paragraphs = splitContentParagraphs("اولین بند.\n\n\n\nبند دوم.\n\n   \nبند سوم.");
    expect(paragraphs.map((p) => p.text)).toEqual(["اولین بند.", "بند دوم.", "بند سوم."]);
  });

  it("keeps single newlines inside a paragraph, because a line break is not a paragraph", () => {
    const [only] = splitContentParagraphs("خط اول\nخط دوم");
    expect(only?.text).toBe("خط اول\nخط دوم");
  });

  it("treats a short trailing line without a full stop as a heading", () => {
    const paragraphs = splitContentParagraphs("مقدمه\n\nاین یک بند کامل است.");
    expect(paragraphs[0]?.isHeading).toBe(true);
    expect(paragraphs[1]?.isHeading).toBe(false);
  });

  it("returns nothing for a missing or blank body", () => {
    expect(splitContentParagraphs(null)).toEqual([]);
    expect(splitContentParagraphs("   \n  ")).toEqual([]);
    expect(toContentBlocks("")).toEqual([]);
  });

  it("does not report a plain body as HTML", () => {
    expect(looksLikeHtml("متن ساده با یک (پرانتز) و ۳.۵ عدد")).toBe(false);
    expect(contentBodyShape("متن ساده")).toBe("plain");
    expect(contentBodyShape(null)).toBe("empty");
  });
});

describe("an HTML-shaped body", () => {
  it("parses into blocks and never returns markup to be rendered", () => {
    const blocks = toContentBlocks("<h2>مقدمه</h2><p>متن <strong>مهم</strong> اینجا است.</p>");
    expect(blocks).toEqual([
      { type: "heading", level: 2, runs: [{ text: "مقدمه" }] },
      { type: "paragraph", runs: [{ text: "متن " }, { text: "مهم", bold: true }, { text: " اینجا است." }] },
    ]);
    const serialised = JSON.stringify(blocks);
    expect(serialised).not.toContain("<");
    expect(serialised).not.toContain("strong");
  });

  it("keeps a list and its items in order", () => {
    const blocks = toContentBlocks("<ul><li>یک</li><li>دو</li></ul>");
    expect(blocks).toEqual([{ type: "list", ordered: false, items: [[{ text: "یک" }], [{ text: "دو" }]] }]);

    const ordered = toContentBlocks("<ol><li>اول</li><li>دوم</li></ol>");
    expect(ordered[0]?.type).toBe("list");
    expect(ordered[0]?.type === "list" && ordered[0].ordered).toBe(true);
  });

  it("drops a script and its content, and keeps the sentence around it", () => {
    const blocks = toContentBlocks('<p>متن سالم<script>alert(1)</script>ادامهٔ متن</p>');
    const text = JSON.stringify(blocks);
    expect(text).not.toContain("alert");
    expect(text).not.toContain("script");
    expect(text).toContain("متن سالم");
    expect(text).toContain("ادامهٔ متن");
  });

  it("drops event handlers and every attribute except a safe link", () => {
    const blocks = toContentBlocks(
      '<p><a href="https://example.org/a" onclick="steal()">منبع</a><span style="color:red" onmouseover="steal()">سایر</span></p>',
    );
    const text = JSON.stringify(blocks);
    expect(text).not.toContain("onclick");
    expect(text).not.toContain("onmouseover");
    expect(text).not.toContain("style");
    expect(text).toContain("https://example.org/a");
  });

  it("refuses javascript:, data: and protocol-relative hrefs", () => {
    const blocks = toContentBlocks(
      '<p><a href="javascript:alert(1)">یک</a> <a href="data:text/html;base64,xx">دو</a> <a href="//evil">سه</a></p>',
    );
    const text = JSON.stringify(blocks);
    expect(text).not.toContain("javascript:");
    expect(text).not.toContain("data:text/html");
    expect(text).not.toContain("//evil");
    // The words survive as plain text, so the reader still sees the citation.
    expect(text).toContain("یک");
  });

  it("unwraps an unknown tag instead of eating its text", () => {
    const blocks = toContentBlocks("<p><mark>برجسته</mark></p>");
    expect(blocks).toEqual([{ type: "paragraph", runs: [{ text: "برجسته" }] }]);
  });

  it("survives unbalanced markup", () => {
    expect(() => toContentBlocks("<p>باز مانده<strong>نیمه‌کاره")).not.toThrow();
    const blocks = toContentBlocks("<div><p>یک");
    expect(blocks.length).toBeGreaterThan(0);
  });

  it("decodes the entities an editor paste leaves behind", () => {
    const blocks = toContentBlocks("<p>۳ &lt; ۵ و &amp; demikian</p>");
    expect(JSON.stringify(blocks)).toContain("۳ < ۵ و & demikian");
  });
});

describe("external links", () => {
  it("accepts only absolute http(s) URLs", () => {
    expect(isSafeExternalContentHref("https://example.org")).toBe(true);
    expect(isSafeExternalContentHref("http://example.org/path")).toBe(true);
    expect(isSafeExternalContentHref("https:/\\example.org")).toBe(false);
    expect(isSafeExternalContentHref("HTTPS://EXAMPLE.ORG")).toBe(true);
    expect(isSafeExternalContentHref("mailto:a@b.c")).toBe(false);
    expect(isSafeExternalContentHref("")).toBe(false);
    expect(isSafeExternalContentHref(undefined)).toBe(false);
  });
});

describe("reading measurement", () => {
  it("clamps progress to 0..1 and treats a short article as fully read", () => {
    expect(scrollProgress(1000, 0, 800)).toBe(0);
    expect(scrollProgress(1000, 100, 800)).toBeCloseTo(0.5);
    expect(scrollProgress(1000, 5000, 800)).toBe(1);
    expect(scrollProgress(600, 200, 800)).toBe(1);
    expect(scrollProgress(0, 100, 800)).toBe(0);
    expect(scrollProgress(Number.NaN, Number.NaN, 800)).toBe(0);
  });
});

describe("reader-facing formatting", () => {
  it("formats a publication date in the Jalali calendar with Persian digits", () => {
    expect(formatPersianDate("2026-09-06T00:00:00.000Z")).toMatch(/۱۵ شهریور ۱۴۰۵/);
  });

  it("says nothing about a date it does not have", () => {
    expect(formatPersianDate(null)).toBeNull();
    expect(formatPersianDate("not a date")).toBeNull();
  });

  it("rounds reading minutes up to at least one, and hides a missing figure", () => {
    expect(formatReadingMinutes(4)).toBe("۴ دقیقه خواندن");
    expect(formatReadingMinutes(0.2)).toBe("۱ دقیقه خواندن");
    expect(formatReadingMinutes(0)).toBeNull();
    expect(formatReadingMinutes(null)).toBeNull();
  });
});
