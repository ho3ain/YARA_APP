import type { AppTheme } from "./types";
import type { YaraTheme } from "@/src/lib/settings/types";

/**
 * Display presets applied to the theme object itself, not to one screen.
 *
 * This is the whole point of putting them here: a "senior" or "high contrast"
 * setting that only the settings screen obeys is a lie. Every component in the
 * app reads `useAppTheme()`, so scaling the ramp and the touch targets in this
 * one function changes the app — headers, lists, reminders, the works — without
 * any screen having to opt in.
 *
 * `senior` is a *preset*, not a parallel design: it raises the type ramp, the
 * icon sizes and the touch target together, because enlarging only the text is
 * how these modes usually end up unreadable (huge text inside tiny hit areas).
 */
export type DisplayPreferences = {
  yaraTheme: YaraTheme;
  reduceMotion: boolean;
  highContrast: boolean;
  largeTouchTargets: boolean;
};

const SENIOR_TYPE_SCALE = 1.14;
const SENIOR_ICON_SCALE = 1.2;
const SENIOR_TOUCH_TARGET = 56;
const LARGE_TOUCH_TARGET = 52;

function scaleTypeRamp(ramp: Record<string, unknown>, factor: number): unknown {
  return Object.fromEntries(
    Object.entries(ramp).map(([key, value]) => {
      if (value && typeof value === "object" && "fontSize" in value) {
        const style = value as { fontSize: number; lineHeight: number; fontWeight?: string };
        const fontSize = Math.round(style.fontSize * factor);
        return [
          key,
          {
            ...style,
            fontSize,
            // Line height keeps its ratio but never drops below the new size plus
            // a readable leading; Persian glyphs with descenders need the room.
            lineHeight: Math.max(Math.round(style.lineHeight * factor), fontSize + 12),
          },
        ];
      }
      if (value && typeof value === "object") {
        return [key, scaleTypeRamp(value as Record<string, unknown>, factor)];
      }
      return [key, value];
    }),
  );
}

/**
 * The DS constants are `as const`, so `AppTheme` carries literal types
 * (`touchTarget: 44`, `motion.fast: 150`) that describe the *default* theme.
 * A preset by definition produces different numbers, so the patch is built on a
 * widened structural copy and the single cast at the end is what says "same
 * shape, different literals". Nothing else in the app should need to know.
 */
type Widened<T> = T extends number
  ? number
  : T extends string
    ? string
    : T extends boolean
      ? boolean
      : T extends readonly (infer U)[]
        ? Widened<U>[]
        : T extends object
          ? { [K in keyof T]: Widened<T[K]> }
          : T;

export function applyDisplayPresets(theme: AppTheme, prefs: DisplayPreferences): AppTheme {
  const senior = prefs.yaraTheme === "senior";

  // `as unknown as` — the Motion v2 token shape (readonly tuples/objects)
  // trips TS's direct-cast overlap heuristic; the widening itself is safe.
  let next: Widened<AppTheme> = theme as unknown as Widened<AppTheme>;

  if (senior) {
    next = {
      ...next,
      typography: scaleTypeRamp(
        next.typography as unknown as Record<string, unknown>,
        SENIOR_TYPE_SCALE,
      ) as AppTheme["typography"],
      icons: Object.fromEntries(
        Object.entries(next.icons).map(([size, value]) => [
          size,
          Math.round(value * SENIOR_ICON_SCALE),
        ]),
      ) as AppTheme["icons"],
      accessibility: {
        ...next.accessibility,
        touchTarget: SENIOR_TOUCH_TARGET,
        minReadableFontSize: Math.max(next.accessibility.minReadableFontSize as number, 14),
      },
    };
  }

  if (prefs.largeTouchTargets && !senior) {
    next = {
      ...next,
      accessibility: { ...next.accessibility, touchTarget: LARGE_TOUCH_TARGET },
    };
  }

  if (prefs.highContrast) {
    // The grey ramp is what fails contrast on small text; promoting it to the
    // primary ink and the hairlines to the primary border is a real, predictable
    // gain rather than a colour swap that breaks the palette's meaning.
    next = {
      ...next,
      colors: {
        ...next.colors,
        text: {
          ...next.colors.text,
          secondary: next.colors.text.primary,
          tertiary: next.colors.text.primary,
        },
        border: {
          ...next.colors.border,
          secondary: next.colors.border.primary,
        },
      },
    };
  }

  if (prefs.reduceMotion) {
    // P2-12 — zero EVERY duration (the v2 scale added instant/emphasized/slow)
    // and the top-level P0 aliases; springs are NOT zeroed here because a
    // "zero spring" is meaningless — motion primitives collapse springs to
    // instant timing via useMotion() (lib/motion/accessibility.ts). Pressed
    // opacity is preserved: state feedback, not motion (P2 §12).
    const durations = Object.fromEntries(
      Object.keys(next.motion.duration).map((k) => [k, 0]),
    ) as unknown as typeof next.motion.duration;
    next = {
      ...next,
      motion: {
        ...next.motion,
        fast: 0,
        normal: 0,
        slow: 0,
        duration: durations,
        pressed: { ...next.motion.pressed, scale: 1 },
      },
    };
  }

  return next as unknown as AppTheme;
}
