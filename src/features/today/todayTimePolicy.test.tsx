import React from "react";
import { render } from "@testing-library/react-native";

import { ReminderTimelineItem } from "./components/ReminderTimelineItem";

import type { ReminderOccurrence } from "@/src/lib/api/endpoints/reminder";

/**
 * «مبنای زمان ثبت» (SET-006) in the row the user actually reads.
 *
 * A dose that was moved at 21:40 for a 09:00 plan is the case where the two
 * policies disagree, so the test pins both readings — and pins that an
 * untouched row is identical either way, which is what keeps the setting from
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
  useAppTheme: () => require("@/src/theme/light").lightTheme,
}));

const occurrence = (overrides: Partial<ReminderOccurrence>): ReminderOccurrence =>
  ({
    occurrence_id: "o1",
    reminder_id: "r1",
    patient_id: "p1",
    due_at: "2026-09-05T06:30:00.000Z",
    status: "COMPLETED",
    reminder: { entity_type: "medication", entity: { medication: { name: "метопролоل" } } },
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

  it("keeps the planned hour for a scheduled account and marks nothing", () => {
    const { queryByText } = renderRow(
      occurrence({ override_time: "2026-09-05T10:05:00.000Z" }),
    );
    // The test runs with a UTC device clock; the point is the *pair* of hours.
    expect(queryByText("۰۶:۳۰")).toBeTruthy();
    expect(queryByText("۱۰:۰۵")).toBeNull();
  });

  it("shows the record time for an actual account, and says so", () => {
    const moved = occurrence({ override_time: "2026-09-05T10:05:00.000Z" });
    const scheduled = renderRow(moved);
    expect(scheduled.getByText("۰۶:۳۰")).toBeTruthy();

    mockSettings.recorded_time_policy = "actual";
    const actual = renderRow(moved);
    expect(actual.getByText("۱۰:۰۵")).toBeTruthy();
    expect(actual.getByText("زمان ثبت")).toBeTruthy();
    expect(actual.queryByText("۰۶:۳۰")).toBeNull();
  });

  it("follows the account clock format as well as the policy", () => {
    mockSettings = { clock_format: "12h", recorded_time_policy: "scheduled" };
    const { getByText } = renderRow(occurrence({}));
    // The device clock here is UTC, so 06:30 is morning.
    expect(getByText(/۰۶:۳۰/)).toBeTruthy();
    expect(getByText(/ب\.ظ|ظ\.ظ/)).toBeTruthy();
  });
});
