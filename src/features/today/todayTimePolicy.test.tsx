import React from "react";
import { render } from "@testing-library/react-native";

import { ReminderTimelineItem } from "./components/ReminderTimelineItem";

import type { ReminderOccurrence } from "@/src/lib/api/endpoints/reminder";

/**
 * «مبنای زمان ثبت» (SET-006) in the row the user actually reads.
 *
 * Each row carries two instants: the plan as it now stands (`override_time`,
 * else `due_at`) and the moment the patient recorded the dose (`actioned_at`,
 * set by the server when the dose is completed). A late-recorded dose is where
 * the two policies disagree, so both readings are pinned — and so is the fact
 * that an untouched row is identical either way, which keeps the setting from
 * becoming a randomiser.
 */
let mockSettings = {
  clock_format: "24h",
  recorded_time_policy: "scheduled",
} as { clock_format: "24h" | "12h" | "device"; recorded_time_policy: "scheduled" | "actual" };

// The store keeps these under `server`; the shape here is the real one so the
// component under test is exercised, not a stand-in.
jest.mock("@/src/app/state/settingsStore", () => ({
  useSettingsStore: (selector: (state: { server: unknown }) => unknown) =>
    selector({ server: mockSettings }),
}));

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () =>
    jest.requireActual("@/src/theme/light").lightTheme,
}));

const occurrence = (overrides: Partial<ReminderOccurrence>): ReminderOccurrence =>
  ({
    occurrence_id: "o1",
    reminder_id: "r1",
    patient_id: "p1",
    due_at: "2026-09-05T06:30:00.000Z",
    status: "COMPLETED",
    reminder: { entity_type: "medication", entity: { medication: { name: "متوپرولول" } } },
    ...overrides,
  }) as ReminderOccurrence;

function renderRow(item: ReminderOccurrence) {
  return render(
    <ReminderTimelineItem
      item={item}
      onPress={() => undefined}
      onComplete={() => undefined}
      onSkip={() => undefined}
    />,
  );
}

describe("recorded time policy in the Today row", () => {
  beforeEach(() => {
    mockSettings = { clock_format: "24h", recorded_time_policy: "scheduled" };
  });

  it("reads an untouched row by its plan, whatever the policy", () => {
    const scheduled = renderRow(occurrence({}));
    expect(scheduled.queryByText("۰۶:۳۰")).toBeTruthy();

    mockSettings.recorded_time_policy = "actual";
    const actual = renderRow(occurrence({}));
    expect(actual.queryByText("۰۶:۳۰")).toBeTruthy();
    expect(actual.queryByText("زمان ثبت")).toBeNull();
  });

  it("counts a moved dose at its new plan hour, with nothing to mark", () => {
    // The test runs with a UTC device clock, so the hours below are the ISO
    // hours read straight; the point is the pair of instants, not the zone.
    const moved = occurrence({ override_time: "2026-09-05T10:05:00.000Z" });
    const scheduled = renderRow(moved);
    expect(scheduled.getByText("۱۰:۰۵")).toBeTruthy();
    expect(scheduled.queryByText("۰۶:۳۰")).toBeNull();
    expect(scheduled.queryByText("زمان ثبت")).toBeNull();

    mockSettings.recorded_time_policy = "actual";
    const stillPlan = renderRow(moved);
    // Nothing has been recorded yet, so the plan is all the row has either way.
    expect(stillPlan.getByText("۱۰:۰۵")).toBeTruthy();
    expect(stillPlan.queryByText("زمان ثبت")).toBeNull();
  });

  it("shows the moment the dose was recorded, and says so", () => {
    const late = occurrence({
      override_time: "2026-09-05T10:05:00.000Z",
      actioned_at: "2026-09-05T11:20:00.000Z",
    });
    const scheduled = renderRow(late);
    expect(scheduled.getByText("۱۰:۰۵")).toBeTruthy();
    expect(scheduled.queryByText("۱۱:۲۰")).toBeNull();

    mockSettings.recorded_time_policy = "actual";
    const actual = renderRow(late);
    expect(actual.getByText("۱۱:۲۰")).toBeTruthy();
    expect(actual.getByText("زمان ثبت")).toBeTruthy();
    expect(actual.queryByText("۱۰:۰۵")).toBeNull();
  });

  it("follows the account clock format as well as the policy", () => {
    mockSettings = { clock_format: "12h", recorded_time_policy: "scheduled" };
    const { getByText } = renderRow(occurrence({}));
    // The device clock here is UTC, so 06:30 is morning.
    expect(getByText(/۰۶:۳۰/)).toBeTruthy();
    expect(getByText(/ب\.ظ|ظ\.ظ/)).toBeTruthy();
  });
});
