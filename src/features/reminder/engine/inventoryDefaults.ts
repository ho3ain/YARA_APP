/** Default warning level, bounded only when inventory is first configured.
 * A user-selected or previously saved threshold must not be silently changed. */
export function initialRefillThreshold(total: number): number {
  return Math.min(7, Math.max(0, total));
}
