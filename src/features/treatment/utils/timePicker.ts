/**
 * Time-picker math, in one place.
 *
 * 24-hour integers end to end. The dial is dual-ring (0–11 outside, 12–23
 * inside, like Material's 24-hour clock) and minutes snap to the nearest single
 * minute while dragging, so every value 00:00–23:59 is reachable — the old
 * 5-minute-only minute dial made :37 unselectable except by keyboard.
 *
 * Everything here is pure (angles, snapping, clamping) so the picker's
 * behaviour is testable without rendering a clock.
 */

import type { ClockPoint, TimeValue } from "../types/timePicker";

import { toLatinDigits } from "@/src/utils/digits";

export const HOUR_MIN = 0;
export const HOUR_MAX = 23;
export const MINUTE_MIN = 0;
export const MINUTE_MAX = 59;

export function createDefaultTimeValue(): TimeValue {
  return { hour: 8, minute: 0 };
}

export function cloneTimeValue(value: TimeValue): TimeValue {
  return { hour: value.hour, minute: value.minute };
}

export function sameTimeValue(a: TimeValue | null | undefined, b: TimeValue | null | undefined): boolean {
  if (!a || !b) return a === b;
  return a.hour === b.hour && a.minute === b.minute;
}

/** Clamped into 0..23 (never wrapped: a typed "25" is a mistake, not 01:00). */
export function normalizeHour(value: number): number {
  if (!Number.isFinite(value)) return HOUR_MIN;
  const hour = Math.trunc(value);
  if (hour < HOUR_MIN) return HOUR_MIN;
  if (hour > HOUR_MAX) return HOUR_MAX;
  return hour;
}

/** Clamped into 0..59. */
export function normalizeMinute(value: number): number {
  if (!Number.isFinite(value)) return MINUTE_MIN;
  const minute = Math.trunc(value);
  if (minute < MINUTE_MIN) return MINUTE_MIN;
  if (minute > MINUTE_MAX) return MINUTE_MAX;
  return minute;
}

export function padTime(value: number): string {
  return String(Math.trunc(Math.abs(value))).padStart(2, "0");
}

/** Canonical "HH:mm" for display and for the wire. */
export function formatTimeValue(value?: TimeValue | null): string {
  if (!value) return "";
  return `${padTime(normalizeHour(value.hour))}:${padTime(normalizeMinute(value.minute))}`;
}

/** `HH:mm` → minutes since midnight, or null when unparseable. */
export function timeValueToMinutes(value: TimeValue): number {
  return normalizeHour(value.hour) * 60 + normalizeMinute(value.minute);
}

export function minutesToTimeValue(total: number): TimeValue {
  const clamped = Math.trunc(Number.isFinite(total) ? total : 0);
  // Wrap in one step: taking `minute` from the *unwrapped* value produced
  // `-0`/0 for negative input, so "5 minutes before 00:04" became 23:00
  // instead of 23:59.
  const wrapped = ((clamped % 1440) + 1440) % 1440;
  return {
    hour: Math.floor(wrapped / 60),
    minute: wrapped % 60,
  };
}

/** ±1 step buttons (also used for accessibility and keyboard-only users). */
export function stepTime(value: TimeValue, deltaMinutes: number): TimeValue {
  return minutesToTimeValue(timeValueToMinutes(value) + deltaMinutes);
}

/**
 * A 24-hour hour dial: outer ring 0–11, inner ring 12–23.
 *
 * Angles are degrees clockwise from 12 o'clock, so `angle = (value % 12) * 30`
 * for both rings — that is what makes the inner ring the "afternoon" half of the
 * same circle instead of a second, differently aligned dial.
 */
export function getHourClockPoints(): ClockPoint[] {
  const points: ClockPoint[] = [];
  for (let value = 0; value <= 11; value += 1) {
    points.push({ value, label: padTime(value), angle: (value % 12) * 30, ring: "outer" });
  }
  for (let value = 12; value <= 23; value += 1) {
    points.push({ value, label: padTime(value), angle: (value % 12) * 30, ring: "inner" });
  }
  return points;
}

/** The 12 labelled minute positions (00, 05 … 55). */
export function getMinuteClockPoints(): ClockPoint[] {
  return Array.from({ length: 12 }, (_, index) => {
    const value = index * 5;
    return {
      value,
      label: padTime(value),
      angle: value === 0 ? 0 : (value / 5) * 30,
      ring: "outer" as const,
    };
  });
}

/** Every minute, used for snapping while dragging (60 positions). */
export function minuteAngleToValue(angle: number): number {
  const normalized = ((angle % 360) + 360) % 360;
  return Math.round(normalized / 6) % 60;
}

/** Nearest labelled point on a dial, wrapping across 360°. */
export function nearestPoint(points: ClockPoint[], angle: number): ClockPoint {
  const normalized = ((angle % 360) + 360) % 360;
  let best = points[0];
  let bestDiff = Number.POSITIVE_INFINITY;
  for (const point of points) {
    const raw = Math.abs(point.angle - normalized);
    const diff = Math.min(raw, 360 - raw);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = point;
    }
  }
  return best;
}

/**
 * Hour from an angle on a dual-ring dial.
 *
 * The ring is decided by the touch radius: the inner circle is 12–23. That is
 * the whole point of a 24-hour dial, so it must not depend on the current value
 * (the old picker kept AM/PM separate and an hour tap never flipped it).
 */
export function angleToHour(angle: number, radiusRatio: number, innerThreshold = 0.62): number {
  const normalized = ((angle % 360) + 360) % 360;
  const base = Math.round(normalized / 30) % 12;
  return radiusRatio < innerThreshold ? base + 12 : base;
}

/** Degrees clockwise from 12 o'clock + normalized radius, from a touch point. */
export function polarFromTouch(input: {
  x: number;
  y: number;
  centerX: number;
  centerY: number;
  radius: number;
}): { angle: number; radiusRatio: number } {
  const dx = input.x - input.centerX;
  const dy = input.y - input.centerY;
  const raw = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  const angle = ((raw % 360) + 360) % 360;
  const radius = input.radius > 0 ? input.radius : 1;
  return { angle, radiusRatio: Math.min(1.4, Math.hypot(dx, dy) / radius) };
}

/** `angle`/`radius` in polar dial space, from the center of the face. */
export function polarOffset(angle: number, radius: number): { x: number; y: number } {
  const rad = ((angle - 90) * Math.PI) / 180;
  return { x: Math.cos(rad) * radius, y: Math.sin(rad) * radius };
}

export function sanitizeTimeText(text: string): string {
  // Convert Persian/Arabic digits *first*: stripping non-ASCII digits before
  // this ran deleted a pasted «۱۳».
  return toLatinDigits(String(text ?? "")).replace(/[^\d]/g, "").slice(0, 2);
}

/** Persian/Arabic digits accepted, so pasting "۱۳:۳۰" works like "13:30". */
export function parseHourText(text: string): number {
  const digits = toLatinDigits(text).replace(/[^\d]/g, "");
  if (!digits) return HOUR_MIN;
  return normalizeHour(Number(digits));
}

export function parseMinuteText(text: string): number {
  const digits = toLatinDigits(text).replace(/[^\d]/g, "");
  if (!digits) return MINUTE_MIN;
  return normalizeMinute(Number(digits));
}

/** "صبح/بعدازظهر/…" — a hint under a 24h value, never a control. */
export function dayPartLabelFa(hour: number): string {
  if (hour >= 5 && hour < 12) return "صبح";
  if (hour >= 12 && hour < 17) return "بعدازظهر";
  if (hour >= 17 && hour < 21) return "عصر";
  return "شب";
}
