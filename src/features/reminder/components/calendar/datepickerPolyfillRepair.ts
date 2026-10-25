/**
 * Targeted repair for a `react-native-ui-datepicker@3.3.0` defect that would
 * otherwise shift every selected day by +1 in non-UTC timezones.
 *
 * The library's entry point installs a polyfill (`src/polyfill.ts` in the
 * package) that replaces `Date.prototype.toLocaleString` for the exact call
 * Dayjs' timezone plugin makes internally —
 * `toLocaleString("en-US", { timeZone })` — and rewrites the result to
 * `"YYYY-MM-DD HH:mm:ss"`. On ICU engines whose `hour12: false` cycle is
 * h24 (V8/Node, and ICU-backed Hermes/JSC builds), *local midnight* is
 * formatted with hour `24` on the *same* calendar day, so the polyfill hands
 * Dayjs `"2026-10-26 24:00:00"`. Dayjs constructs a date from those
 * components with hour 24, which rolls over to Oct 27 00:00. The library
 * normalizes every single-mode selection to local midnight before that
 * conversion, so without this repair the emitted `Date`, the highlighted
 * day and the visible-month anchor all land one day late — everywhere
 * except UTC, where the Dayjs plugin takes a different branch.
 *
 * The repair is deliberately narrow and evidence-based:
 *
 *  - A one-time probe formats a known local midnight through the (already
 *    installed) patched method. Only when the output is provably the
 *    corrupt same-day `24:` form does anything get wrapped. Engines that
 *    emit `00:` (h23), the native US string (polyfill absent), or a
 *    previous-day `24:` (which Dayjs' hour-24 rollover reads correctly)
 *    are left completely untouched.
 *  - The wrapper only rewrites the exact call signature the library
 *    polyfill itself intercepts (`"en-US"` with a lone `timeZone` option),
 *    changing the leading `24:` hour to `00:`; every other call, locale
 *    and string passes through byte-for-byte.
 *
 * This runs once, when the calendar wrapper module is first loaded (after
 * the library import, so the polyfill is in place). It can be deleted
 * wholesale when the upstream polyfill is fixed — nothing else in the app
 * depends on it. Covered by unit tests plus the real-library suite run
 * under several `TZ` values (UTC, Asia/Tehran, the Americas, Chatham).
 */

type LocaleStringFormatter = (
  locales?: string | string[],
  options?: Intl.DateTimeFormatOptions,
) => string;

const MIDNIGHT_24_PREFIX = /^(\d{4}-\d{2}-\d{2}) 24:/;

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * Rewrites the corrupt leading `"YYYY-MM-DD 24:"` hour to `00:`. Exported
 * for unit tests; strings in any other shape are returned unchanged.
 */
export function repairMidnight24Timestamp(value: string): string {
  return value.replace(MIDNIGHT_24_PREFIX, "$1 00:");
}

/**
 * True only when `formatted` is the same-day `24:` rendering of `date`'s
 * local calendar day — the one shape Dayjs misreads as the next day.
 * Exported for unit tests.
 */
export function isSameDayMidnight24(formatted: string, date: Date): boolean {
  const sameDayPrefix = `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} 24:`;
  return formatted.startsWith(sameDayPrefix);
}

function isLibraryTimezoneCall(
  locales?: string | string[],
  options?: Intl.DateTimeFormatOptions,
): boolean {
  return (
    locales === "en-US" &&
    options != null &&
    Object.keys(options).length === 1 &&
    "timeZone" in options
  );
}

let probed = false;

/**
 * Installs the midnight repair if (and only if) this runtime demonstrably
 * needs it. Idempotent: the probe runs at most once per JS runtime.
 */
export function ensureDatepickerMidnightRepair(): void {
  if (probed) return;
  probed = true;

  // A mid-June local midnight: no timezone on Earth has a DST transition
  // there, so the probe instant exists everywhere. If it were ever
  // skipped, bail out rather than guess.
  const probeDate = new Date(2026, 5, 15, 0, 0, 0, 0);
  if (probeDate.getHours() !== 0 || probeDate.getMinutes() !== 0) return;

  const probeOptions = { timeZone: undefined } as Intl.DateTimeFormatOptions;
  const formatted = probeDate.toLocaleString("en-US", probeOptions);
  if (!isSameDayMidnight24(formatted, probeDate)) return;

  const libraryPatched = Date.prototype
    .toLocaleString as LocaleStringFormatter;
  const repaired: LocaleStringFormatter = function (
    this: Date,
    locales?: string | string[],
    options?: Intl.DateTimeFormatOptions,
  ): string {
    const output = libraryPatched.call(this, locales, options);
    if (!isLibraryTimezoneCall(locales, options)) return output;
    return repairMidnight24Timestamp(output);
  };
  // The one intentional prototype write this module exists for: it wraps
  // the library's own patch, only after the probe proved the bug active.
  // eslint-disable-next-line no-extend-native
  Date.prototype.toLocaleString = repaired as Date["toLocaleString"];
}
