/**
 * Persian digit helpers.
 *
 * The app renders numbers as Persian (۰-۹) everywhere the user reads them, but
 * every value that crosses the wire stays latin (`HH:mm`, `YYYY-MM-DD`, …).
 * These helpers are therefore display-only and must never be used to build a
 * request payload.
 */

const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

/** Latin digits (and the ASCII minus) converted to their Persian forms. */
export function toPersianDigits(value: string | number): string {
  return String(value)
    .replace(/-/g, "−")
    .replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)]);
}

/** Persian (or Arabic-Indic) digits converted back to latin ASCII. */
export function toLatinDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
}

/**
 * Zero-padded, Persian-digit number for display: 7 → «۰۷».
 * Use for clock times, day-of-month and month numbers in headers.
 */
export function padPersian(value: number, length = 2): string {
  return toPersianDigits(String(Math.trunc(value)).padStart(length, "0"));
}

/** Persian digits with the thousands separator used in the UI (٬ → ASCII ,). */
export function formatPersianNumber(value: number, fractionDigits = 0): string {
  if (!Number.isFinite(value)) return "—";
  return toPersianDigits(
    value.toLocaleString("en-US", {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }),
  ).replace(/,/g, "٬");
}
