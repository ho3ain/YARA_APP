/**
 * §44/A — the shared scroll-progress value (0..1) as motion infrastructure.
 *
 * Features never import Reanimated directly (P2 §6): this tiny hook is the
 * blessed way for a screen to own the scroll fraction a motion primitive
 * mirrors. Pair it with `components/motion/ReadingProgressBar` (the article
 * reader uses exactly that pair).
 */
import { useSharedValue, type SharedValue } from "react-native-reanimated";

export function useScrollProgressValue(initial = 0): SharedValue<number> {
  return useSharedValue(Math.min(1, Math.max(0, initial)));
}

/**
 * The single place a scroll event updates the fraction (JS-thread write —
 * officially supported by Reanimated). Centralized in lib/motion so screens
 * never assign `.value` themselves (the compiler lint's immutability rule
 * rightly keeps render-scope values read-only; motion values are the one
 * sanctioned exception, and that exception lives HERE, not in features).
 */
export function setScrollProgress(target: SharedValue<number>, fraction: number): void {
  target.value = Math.min(1, Math.max(0, fraction));
}
