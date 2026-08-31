/**
 * Time-picker value model shared by the reminder and treatment forms.
 *
 * 24-hour, integer-only, and the single source of truth for the picker: the
 * app stores "HH:mm" strings on the wire (backend contract) and converts at the
 * edge (see `forms/utils/timeAdapter.ts`). There is deliberately no meridiem
 * here — a 12h field with a separate AM/PM control was the root cause of the
 * old picker's off-by-twelve bugs (tapping an hour never changed AM/PM, and
 * `normalizeHour` clamped 0 to 12).
 */

export type TimeValue = {
  /** 0..23 */
  hour: number;
  /** 0..59 */
  minute: number;
};

export type TimePickerMode = "clock" | "input";

export type TimePickerStep = "hour" | "minute";

/** `ring` exists because a 24-hour dial needs two concentric number rings. */
export type ClockPoint = {
  value: number;
  label: string;
  /** Degrees clockwise from 12 o'clock. */
  angle: number;
  ring: "outer" | "inner";
};
