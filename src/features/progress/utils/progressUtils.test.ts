/**
 * Progress presentation utilities.
 *
 * These are the only places the dashboard turns backend keys into Persian text,
 * and the only place a chart decides it can be drawn at all — so they carry the
 * two rules the feature must never break: a `day_key` is rendered as a Jalali
 * calendar date (never through a UTC `Date`), and a non-numeric/null value is
 * never plotted as `NaN`/`Infinity`.
 */

import {
  buildDayHeading,
  buildMonthOptions,
  buildWindowLabel,
  chartIsDrawable,
  formatCountdownFa,
  formatMonthLabelFa,
  formatPersianClock,
  formatPersianDoseFa,
  formatSummaryValue,
  progressRangeLabel,
  toneToStatusKey,
} from "./progressFormat";
import {
  buildChartViewModel,
  legendEntries,
  resolveChartRenderer,
} from "./progressChartModel";
import {
  isProgressCodeFormat,
  sanitizeCodeInput,
  validateExportEmail,
} from "./progressValidation";
import { dataVizColor, seriesColors, toneColor, toneSoftColor } from "./progressPalette";
import { lightTheme } from "@/src/theme/light";
import { darkTheme } from "@/src/theme/dark";
import {
  ADHERENCE_CHART,
  BP_CHART,
  DAILY_STATUS_CHART,
  EMPTY_CHART,
  MONTHS,
  WEIGHT_SUMMARY_ONLY_CHART,
} from "../testing/progressFixtures";

describe("jalali day headings", () => {
  it("converts a gregorian day_key to the Jalali date the backend grouped by", () => {
    // Nowruz 1405 = 2026-03-21, a Saturday.
    const nowruz = buildDayHeading("2026-03-21");
    expect(nowruz.weekday).toBe("شنبه");
    expect(nowruz.date).toBe("۱/۱/۱۴۰۵");
    expect(nowruz.fullLabel).toBe("شنبه ۱/۱/۱۴۰۵");
    expect(nowruz.accessible).toBe("شنبه ۱ فروردین ۱۴۰۵");
    expect(nowruz.isToday).toBe(false);
  });

  it("is one day ahead on the next gregorian day, not two (no UTC shift)", () => {
    const next = buildDayHeading("2026-03-22");
    expect(next.date).toBe("۲/۱/۱۴۰۵");
    expect(next.weekday).toBe("یکشنبه");
  });

  it("labels 2026-05-10 as Ordibehesht 20, 1405 (Sunday)", () => {
    expect(buildDayHeading("2026-05-10").date).toBe("۲۰/۲/۱۴۰۵");
    expect(buildDayHeading("2026-05-10").accessible).toBe("یکشنبه ۲۰ اردیبهشت ۱۴۰۵");
    expect(buildDayHeading("2026-05-10").weekday).toBe("یکشنبه");
  });

  it("marks today, yesterday and tomorrow relative to the device calendar day", () => {
    const today = new Date();
    const key = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, "0"),
      String(today.getDate()).padStart(2, "0"),
    ].join("-");
    expect(buildDayHeading(key).relative).toBe("امروز");
    expect(buildDayHeading(key).isToday).toBe(true);

    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    const yesterdayKey = [
      yesterday.getFullYear(),
      String(yesterday.getMonth() + 1).padStart(2, "0"),
      String(yesterday.getDate()).padStart(2, "0"),
    ].join("-");
    expect(buildDayHeading(yesterdayKey).relative).toBe("دیروز");
  });

  it("never renders a Latin digit or the word NaN", () => {
    const heading = buildDayHeading("2026-05-10");
    expect(heading.date).toMatch(/^[۰-۹/]+$/);
    expect(heading.accessible).not.toMatch(/\d|NaN|undefined/);
  });
});

describe("clock text", () => {
  it("pads and Persianises the backend's local HH:mm", () => {
    expect(formatPersianClock("09:00")).toBe("۰۹:۰۰");
    expect(formatPersianClock("23:59")).toBe("۲۳:۵۹");
    expect(formatPersianClock("8:05")).toBe("۰۸:۰۵");
  });

  it("passes a broken value through instead of inventing a time", () => {
    expect(formatPersianClock("")).toBe("");
    expect(formatPersianClock(undefined as unknown as string)).toBe("");
    expect(formatPersianClock("—")).toBe("—");
  });
});

describe("Persian dose and injection amounts", () => {
  it("uses Persian digits and the app's Persian unit words", () => {
    expect(formatPersianDoseFa("2 قرص")).toBe("۲ قرص");
    expect(formatPersianDoseFa("10", "قلم تزریقی")).toBe("۱۰ قلم تزریقی");
    expect(formatPersianDoseFa("20 IU")).toBe("۲۰ واحد بین‌المللی");
    expect(formatPersianDoseFa("5 ml")).toBe("۵ میلی‌لیتر");
    expect(formatPersianDoseFa("2", "TABLET")).toBe("۲ قرص");
    // Bare amount, no form anywhere: digits only — never an invented «واحد».
    expect(formatPersianDoseFa("2")).toBe("۲");
    expect(formatPersianDoseFa("2", null)).toBe("۲");
    // An amount already carrying its form is shown as-is, not duplicated.
    expect(formatPersianDoseFa("2 قرص", "TABLET")).toBe("۲ قرص");
    expect(formatPersianDoseFa("2 tablets", "TABLET")).toBe("۲ قرص");
    expect(formatPersianDoseFa(null)).toBeNull();
  });
});

describe("month labels and the export month list", () => {
  it("names a gregorian month key with the Jalali month the report covers", () => {
    expect(formatMonthLabelFa("2026-05")).toMatch(/فروردین|اردیبهشت|خرداد|تیر|مرداد/);
    expect(formatMonthLabelFa("2026-05")).toContain("۱۴۰۵");
  });

  it("offers ONLY the months the backend returned", () => {
    const options = buildMonthOptions(MONTHS);
    expect(options.map((o) => o.month_key)).toEqual(["2026-05", "2026-03", "2026-01"]);
  });

  it("disables a reported-but-empty month and explains why", () => {
    const options = buildMonthOptions(MONTHS);
    expect(options[0].selectable).toBe(true);
    expect(options[0].disabledReason).toBeUndefined();
    expect(options[2].selectable).toBe(false);
    expect(options[2].disabledReason).toBe("این ماه داده‌ای برای ارسال ندارد");
  });

  it("describes the per-tab counts in Persian digits, tab order first", () => {
    const options = buildMonthOptions(MONTHS);
    expect(options[0].byTabLine).toBe("داروها: ۵ · اندازه‌گیری‌ها: ۲");
  });
});

describe("range labels", () => {
  it("labels every range the picker offers", () => {
    expect(progressRangeLabel("last_7_days")).toBe("۷ روز اخیر");
    expect(progressRangeLabel("last_12_months")).toBe("۱۲ ماه اخیر");
    expect(progressRangeLabel("custom")).toBe("بازه دلخواه");
  });

  it("degrades an unknown range to its raw value instead of undefined", () => {
    expect(progressRangeLabel("weird")).toBe("weird");
    expect(progressRangeLabel(null as unknown as string)).toBe("—");
  });

  it("describes the window a chart really covers from its own points", () => {
    expect(buildWindowLabel(BP_CHART)).toBe("۱۹/۲/۱۴۰۵ تا ۲۰/۲/۱۴۰۵");
    expect(buildWindowLabel(DAILY_STATUS_CHART)).toBe("۱۹/۲/۱۴۰۵ تا ۲۱/۲/۱۴۰۵");
    expect(buildWindowLabel(EMPTY_CHART)).toBe("");
  });
});

describe("tones and summaries", () => {
  it("maps the read-model tones onto the app status tokens", () => {
    expect(toneToStatusKey("positive")).toBe("success");
    expect(toneToStatusKey("danger")).toBe("error");
    expect(toneToStatusKey("warning")).toBe("warning");
    expect(toneToStatusKey("info")).toBe("info");
    expect(toneToStatusKey(undefined)).toBe("neutral");
    expect(toneToStatusKey("neutral")).toBe("neutral");
  });

  it("formats a summary without faking a missing number", () => {
    expect(formatSummaryValue(67, "٪")).toBe("۶۷ ٪");
    expect(formatSummaryValue(74.5, "kg")).toBe("۷۴.۵۰ kg");
    expect(formatSummaryValue(74.5001)).toBe("۷۴.۵۰");
    expect(formatSummaryValue(null)).toBe("—");
    expect(formatSummaryValue(Number.NaN, "mmHg")).toBe("—");
    expect(formatSummaryValue(undefined)).toBe("—");
  });
});

describe("chart model", () => {
  it("pads the day axis so an absent day is a gap, not a shifted point", () => {
    const model = buildChartViewModel(DAILY_STATUS_CHART);
    expect(model.categories).toEqual(["2026-05-09", "2026-05-10", "2026-05-11"]);
    expect(model.series[0].values).toEqual([2, 1, null]);
    expect(model.pointCount).toBe(5);
  });

  it("mirrors the axis for RTL without touching the values", () => {
    const ltr = buildChartViewModel(DAILY_STATUS_CHART, { direction: "ltr" });
    const rtl = buildChartViewModel(DAILY_STATUS_CHART, { direction: "rtl" });
    expect(rtl.categories).toEqual([...ltr.categories].reverse());
    expect(rtl.series[0].values).toEqual([null, 1, 2]);
    expect(rtl.axisTicks[rtl.axisTicks.length - 1].index).toBe(rtl.categories.length - 1);
  });

  it("keeps a two-series blood-pressure chart as two series with its reference band", () => {
    const model = buildChartViewModel(BP_CHART);
    expect(model.series).toHaveLength(2);
    expect(model.unit).toBe("mmHg");
    expect(model.reference).toEqual({ label: "نرمال", min: 90, max: 120 });
    expect(model.drawMin).toBeLessThanOrEqual(78);
    expect(model.drawMax).toBeGreaterThanOrEqual(128);
    expect(legendEntries(model).map((entry) => entry.label)).toEqual(["سیستولیک", "دیاستولیک"]);
  });

  it("never lets a null/NaN point poison the domain", () => {
    const model = buildChartViewModel({
      ...BP_CHART,
      series: [
        {
          id: "systolic",
          label: "سیستولیک",
          color_key: "primary",
          points: [
            { day_key: "2026-05-09", value: null },
            { day_key: "2026-05-10", value: Number.NaN },
          ],
        },
      ],
    });
    expect(model.yMin).toBe(0);
    expect(model.yMax).toBe(1);
    expect(Number.isFinite(model.drawMin)).toBe(true);
    expect(Number.isFinite(model.drawMax)).toBe(true);
    expect(model.pointCount).toBe(0);
    expect(resolveChartRenderer(model)).toBe("summary");
  });

  it("turns a categorical chart into percentages that stay inside the payload", () => {
    const model = buildChartViewModel({
      id: "x",
      section_id: "x",
      title: "t",
      type: "distribution",
      summary: { label: "l", value: 1 },
      values: [
        { key: "mild", label: "خفیف", value: 1 },
        { key: "severe", label: "شدید", value: 3 },
      ],
      empty: false,
    });
    expect(model.totals).toBe(4);
    expect(model.values.map((v) => v.percent)).toEqual([25, 75]);
    expect(resolveChartRenderer(model)).toBe("distribution");
  });

  it("clamps a percentage gauge to the drawable domain", () => {
    expect(buildChartViewModel(ADHERENCE_CHART).percent).toBe(67);
    expect(
      buildChartViewModel({
        ...ADHERENCE_CHART,
        summary: { label: "l", value: 140 },
      }).percent,
    ).toBe(100);
    expect(
      buildChartViewModel({ ...ADHERENCE_CHART, summary: { label: "l", value: null } }).percent,
    ).toBeNull(); // no honest percentage → no gauge
  });

  it("picks a renderer per data type, and degrades to text when it cannot draw", () => {
    expect(resolveChartRenderer(buildChartViewModel(BP_CHART))).toBe("line");
    expect(resolveChartRenderer(buildChartViewModel(DAILY_STATUS_CHART))).toBe("stackedBar");
    expect(resolveChartRenderer(buildChartViewModel(ADHERENCE_CHART))).toBe("gauge");
    expect(
      resolveChartRenderer(buildChartViewModel({ ...ADHERENCE_CHART, summary: { label: "l", value: null } })),
    ).toBe("summary");
    expect(resolveChartRenderer(buildChartViewModel(EMPTY_CHART))).toBe("summary");
    expect(resolveChartRenderer(buildChartViewModel(WEIGHT_SUMMARY_ONLY_CHART))).toBe("gauge");
    // A `progress` card carries a summary-only read model; the backend chooses
    // that type, the app never reinterprets it.
    expect(
      resolveChartRenderer(
        buildChartViewModel({ ...BP_CHART, type: "bubble" as unknown as "line" }),
      ),
    ).toBe("summary"); // an unknown type is text, never an invented picture
  });

  it("treats an unsupported visual as 'not drawable'", () => {
    expect(chartIsDrawable(EMPTY_CHART)).toBe(false);
    expect(chartIsDrawable(DAILY_STATUS_CHART)).toBe(true);
    expect(chartIsDrawable({ ...EMPTY_CHART, empty: false, series: [] })).toBe(false);
    expect(chartIsDrawable({ ...ADHERENCE_CHART, summary: { label: "l", value: null } })).toBe(false);
    expect(chartIsDrawable(WEIGHT_SUMMARY_ONLY_CHART)).toBe(true);
  });

  it("caps a pathological window instead of building ten thousand cells", () => {
    const points = Array.from({ length: 900 }, (_, index) => {
      const date = new Date(Date.UTC(2020, 0, 1) + index * 86_400_000);
      return { day_key: date.toISOString().slice(0, 10), value: index };
    });
    const model = buildChartViewModel({
      ...BP_CHART,
      series: [{ id: "s", label: "l", color_key: "primary", points }],
    });
    expect(model.categories.length).toBeLessThanOrEqual(400);
    expect(model.axisTicks.length).toBeLessThanOrEqual(6);
  });
});

describe("share-code input", () => {
  it("accepts exactly six digits and nothing else", () => {
    expect(isProgressCodeFormat("480213")).toBe(true);
    expect(isProgressCodeFormat("۴۸۰۲۱۳")).toBe(true); // pasted from a Persian message
    expect(isProgressCodeFormat("48021")).toBe(false);
    expect(isProgressCodeFormat("4802130")).toBe(false);
    expect(isProgressCodeFormat("48 02-13")).toBe(true); // separators are ignored, length is not
    expect(isProgressCodeFormat("")).toBe(false);
  });

  it("keeps typing forgiving but bounded to the wire format", () => {
    expect(sanitizeCodeInput("48-02 13")).toBe("480213");
    expect(sanitizeCodeInput("۴۸۰۲۱۳")).toBe("480213");
    expect(sanitizeCodeInput("123456789")).toBe("123456");
    expect(sanitizeCodeInput(undefined as unknown as string)).toBe("");
  });
});

describe("export e-mail validation", () => {
  it("accepts a normal address and trims surrounding space", () => {
    expect(validateExportEmail(" sara@example.com ")).toEqual({ ok: true });
  });

  it("rejects empty, malformed and over-long addresses with Persian copy", () => {
    expect(validateExportEmail("")).toEqual({ ok: false, message: "آدرس ایمیل را وارد کنید" });
    expect(validateExportEmail("   ").ok).toBe(false);
    expect(validateExportEmail("sara@").ok).toBe(false);
    expect(validateExportEmail("sara@example").ok).toBe(false);
    const long = `${"a".repeat(250)}@example.com`;
    expect(validateExportEmail(long)).toEqual({
      ok: false,
      message: "آدرس ایمیل نباید بیشتر از ۲۵۴ کاراکتر باشد",
    });
  });
});

describe("share-code countdown", () => {
  it("counts down to the minute and admits it is over", () => {
    const now = Date.UTC(2026, 4, 10, 10, 0, 0);
    expect(formatCountdownFa(new Date(now + 5 * 60_000).toISOString(), now)).toBe("۰۵:۰۰");
    expect(formatCountdownFa(new Date(now + 90 * 60_000).toISOString(), now)).toBe(
      "۱ ساعت و ۳۰ دقیقه",
    );
    expect(formatCountdownFa(new Date(now - 1000).toISOString(), now)).toBe("منقضی شده");
    expect(formatCountdownFa("not-a-date", now)).toBe("نامشخص");
  });
});

describe("palette", () => {
  it("keeps a categorical scale that survives both appearances", () => {
    const light = seriesColors(lightTheme, 6);
    const dark = seriesColors(darkTheme, 6);
    expect(new Set(light).size).toBe(6);
    expect(new Set(dark).size).toBe(6);
    expect(light).not.toEqual(dark);
    expect(dark[0]).toBe(dataVizColor(darkTheme, "primary"));
  });

  it("wraps deterministically instead of repeating the same hue", () => {
    expect(seriesColors(lightTheme, 7)).toHaveLength(7);
    expect(seriesColors(lightTheme, 7)[6]).toBe(seriesColors(lightTheme, 1)[0]);
    expect(seriesColors(lightTheme, 0)).toEqual([]);
  });

  it("keeps status tones on the semantic tokens, not the chart scale", () => {
    expect(toneColor(lightTheme, "success")).toBe(lightTheme.colors.status.success);
    expect(toneColor(lightTheme, "error")).toBe(lightTheme.colors.status.error);
    expect(toneColor(lightTheme, "neutral")).toBe(lightTheme.colors.text.secondary);
    expect(toneSoftColor(lightTheme, "warning")).toBe(lightTheme.colors.status.warningSoft);
    expect(toneSoftColor(lightTheme, "neutral")).toBe(lightTheme.colors.background.secondary);
  });
});
