/**
 * The hub's treatment summary — every number it prints must be the backend's.
 *
 * These tests are written against the shared Progress fixtures (which mirror
 * `salamat_backend/src/modules/progress`), so a change in the read model shows
 * up here instead of being papered over in the UI. The important assertions are
 * the negative ones: a hidden card, an empty window or a month list with no
 * previous entry may never be answered with an invented figure.
 */

import {
  MEDICATION_DAY,
  aggregateResponse,
} from "@/src/features/progress/testing/progressFixtures";
import type { ProgressTabPayload } from "@/src/lib/api/endpoints/progress";

import {
  buildProfileProgressSummary,
  previousMonthKey,
} from "./profileProgressSummary";

const BASE = aggregateResponse();

describe("profile progress summary", () => {
  it("reads the adherence percentage and its label off the published chart", () => {
    const summary = buildProfileProgressSummary(BASE);

    expect(summary?.adherence).toEqual({
      // Straight from the fixture's chart summary: label «مصرف‌شده», value 67 ٪.
      label: "مصرف‌شده",
      value: expect.stringContaining("۶۷"),
    });
    expect(summary?.windowLabel).toBeTruthy();
  });

  it("prints the dose total with the label the server gave it", () => {
    const summary = buildProfileProgressSummary(BASE);

    // The daily-status card's own summary is `{label:"رویداد", value:3}` — the hub
    // repeats those words rather than hard-coding «دوز».
    expect(summary?.doses?.label).toBe("رویداد");
    expect(summary?.doses?.value).toContain("۳");
  });

  it("names the most recent entry, by instant rather than by list order", () => {
    const symptoms: ProgressTabPayload = {
      event_count: 1,
      charts: [],
      days: [
        {
          day_key: "2026-05-11",
          event_count: 1,
          events: [
            {
              id: "late-symptom",
              tab: "symptoms",
              kind: "symptom",
              title: "تهوع",
              // Later than every medication event, and the first row of its day.
              at: "2026-05-11T18:00:00.000Z",
              day_key: "2026-05-11",
              time: "20:30",
              fields: [],
            },
          ],
        },
      ],
    };

    const summary = buildProfileProgressSummary(
      aggregateResponse({ tabs: { ...BASE.tabs, symptoms } }),
    );

    expect(summary?.lastEntry).toEqual({
      title: "تهوع",
      when: expect.stringContaining("۲۰:۳۰"),
    });
  });

  it("falls back to the first event when every tab shares one instant", () => {
    // The fixture's events all carry the same `at`, so no tab "wins": the hub
    // shows the first one it was given instead of a coin flip it cannot explain.
    const summary = buildProfileProgressSummary(BASE);

    expect(summary?.lastEntry?.title).toBe(MEDICATION_DAY.events[0].title);
  });

  it("compares the current month with the month before it", () => {
    const response = aggregateResponse({
      months: [
        { month_key: "2026-05", event_count: 8, by_tab: {}, has_data: true },
        { month_key: "2026-04", event_count: 4, by_tab: {}, has_data: true },
      ],
    });
    const summary = buildProfileProgressSummary(response);

    expect(summary?.activity?.entries).toBe(8);
    expect(summary?.activity?.comparison).toBe("۱۰۰٪ بیشتر از ماه پیش");
    expect(summary?.activity?.tone).toBe("success");
  });

  it("calls a drop a drop, and never a failure of the app", () => {
    const response = aggregateResponse({
      months: [
        { month_key: "2026-05", event_count: 2, by_tab: {}, has_data: true },
        { month_key: "2026-04", event_count: 8, by_tab: {}, has_data: true },
      ],
    });
    const summary = buildProfileProgressSummary(response);

    expect(summary?.activity?.comparison).toBe("۷۵٪ کمتر از ماه پیش");
    expect(summary?.activity?.tone).toBe("warning");
  });

  it("says nothing was recorded last month instead of dividing by zero", () => {
    const response = aggregateResponse({
      months: [
        { month_key: "2026-05", event_count: 3, by_tab: {}, has_data: true },
        { month_key: "2026-04", event_count: 0, by_tab: {}, has_data: false },
      ],
    });
    const summary = buildProfileProgressSummary(response);

    expect(summary?.activity?.comparison).toBe("در ماه پیش داده‌ای ثبت نشده بود");
    expect(summary?.activity?.tone).toBe("neutral");
  });

  it("degrades to no metric when the adherence card is hidden", () => {
    // A reader who hides «درصد مصرف داروها» (or hides both medication cards)
    // removes them from the payload. The hub must then say nothing about
    // adherence — never compute it from the day list.
    const hidden = aggregateResponse({
      tabs: {
        ...BASE.tabs,
        medications: { event_count: 0, days: [], charts: [] },
      },
    });

    const summary = buildProfileProgressSummary(hidden);

    expect(summary?.adherence).toBeNull();
    expect(summary?.doses).toBeNull();
    expect(summary?.hasData).toBe(true);
    expect(summary?.lastEntry?.title).toBe("فشار خون");
  });

  it("reports an empty window as empty", () => {
    const empty = aggregateResponse({
      tabs: {
        medications: { event_count: 0, days: [], charts: [] },
        measurements: { event_count: 0, days: [], charts: [] },
        activities: { event_count: 0, days: [], charts: [] },
        symptoms: { event_count: 0, days: [], charts: [] },
      },
      months: [],
    });

    const summary = buildProfileProgressSummary(empty);

    expect(summary?.hasData).toBe(false);
    expect(summary?.lastEntry).toBeNull();
    expect(summary?.adherence).toBeNull();
    expect(summary?.doses).toBeNull();
  });

  it("says nothing when there is nothing to read", () => {
    expect(buildProfileProgressSummary(undefined)).toBeNull();
  });
});

describe("previousMonthKey", () => {
  it("walks back inside the year", () => {
    expect(previousMonthKey("2026-05")).toBe("2026-04");
  });

  it("crosses the year boundary", () => {
    expect(previousMonthKey("2026-01")).toBe("2025-12");
  });

  it("refuses a key it cannot read", () => {
    expect(previousMonthKey("2026")).toBeNull();
    expect(previousMonthKey("")).toBeNull();
  });
});
