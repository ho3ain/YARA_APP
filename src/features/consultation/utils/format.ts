/**
 * Display-only formatters. Nothing here builds a request payload.
 *
 * All `*_minor` fields are IRR (rial). The owner froze `1 toman = 10 IRR`.
 * The app displays toman for readability but MUST send/compare IRR.
 */

import { formatPersianNumber, toPersianDigits } from "@/src/utils/digits";
import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";
import { IRR_PER_TOMAN } from "../constants";
import { CONSULTATION_COPY } from "../copy";

/** 500000 IRR → «۵۰٬۰۰۰ تومان». */
export function formatMinorAsToman(minor: number | null | undefined): string {
  if (minor === null || minor === undefined || !Number.isFinite(minor)) {
    return CONSULTATION_COPY.undecidedValue;
  }
  const toman = minor / IRR_PER_TOMAN;
  return `${formatPersianNumber(toman)} تومان`;
}

/** 500000 IRR → «۵۰۰٬۰۰۰ ریال». */
export function formatMinorAsRial(minor: number | null | undefined): string {
  if (minor === null || minor === undefined || !Number.isFinite(minor)) {
    return CONSULTATION_COPY.undecidedValue;
  }
  return `${formatPersianNumber(minor)} ریال`;
}

/** Counts (trial, quota, rating, page numbers) in Persian digits. */
export function formatCount(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return CONSULTATION_COPY.undecidedValue;
  }
  return toPersianDigits(String(Math.trunc(value)));
}

/** ISO instant → Jalali day, or «تعیین نشده» for a missing value. */
export function formatJalaliOrUndecided(iso: string | null | undefined): string {
  const formatted = formatJalaliDayFa(iso);
  return formatted ?? CONSULTATION_COPY.undecidedValue;
}

/** Never invent a plan name: the backend stores a `key`, not a brand name. */
export function planDisplayName(key: string | null | undefined): string {
  return key && key.trim() ? key : CONSULTATION_COPY.undecidedValue;
}
