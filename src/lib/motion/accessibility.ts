/**
 * Motion × accessibility (P2 §12) — reduced motion is a FIRST-CLASS system.
 *
 * The reduce-motion setting already lives at the token layer: when the user
 * enables it, `applyDisplayPresets` (theme/displayPresets.ts) zeroes every
 * duration and suppresses `pressed.scale` on the theme object. This module is
 * the single READ door for primitives:
 *
 *   const motion = useMotion();
 *   motion.reduced            → true when reduce-motion is on
 *   motion.duration("normal") → 0 under reduced motion (token unchanged)
 *   motion.spring("gentle")   → { duration: 0, easing } under reduced motion
 *                                 (springs collapse to instant timing —
 *                                  P2 §12: spring → timing/instant)
 *
 * Reduced motion does NOT mean "broken" (P2 §12/§57):
 *   - opacity feedback is preserved (it is state clarity, not motion)
 *   - direct manipulation (sheet drag) still follows the finger; only the
 *     decorative settling is instant
 *   - content is never hidden behind an unfinished animation
 */

import { useAppTheme } from "@/src/theme/useAppTheme";
import {
  motion as tokens,
  type DurationName,
  type SpringName,
} from "@/src/constants/motion";
import { Easing } from "react-native-reanimated";

export type SpringConfig = {
  damping?: number;
  stiffness?: number;
  mass?: number;
  /** Present when reduced motion collapses the spring to an instant timing. */
  duration?: number;
  easing?: (t: number) => number;
};

export function useMotion() {
  const theme = useAppTheme();

  // displayPresets sets duration values to 0 under reduce-motion; the token
  // literal type is `number`, but the const object types them as literals —
  // read through `as number` (same rationale as the P1 skeleton).
  const reduced = (theme.motion.normal as number) === 0;

  return {
    reduced,

    /** Resolved duration in ms — 0 when reduce-motion is active. */
    duration(name: DurationName): number {
      const fromTheme = (theme.motion as { duration?: Record<string, number> })
        .duration?.[name];
      return fromTheme ?? tokens.duration[name];
    },

    /** Spring personality — collapses to an instant timing when reduced. */
    spring(name: SpringName): SpringConfig {
      if (reduced) {
        return { duration: 0, easing: Easing.linear };
      }
      return { ...tokens.spring[name] };
    },

    /** Raw pressed tokens (opacity stays under reduced motion — §12). */
    pressed: {
      opacity: (theme.motion.pressed as { opacity: number }).opacity,
      scale: (theme.motion.pressed as { scale: number }).scale,
    },
  };
}
