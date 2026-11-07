/**
 * Safe readers for the backend's open projections (`Record<string, unknown>`).
 *
 * The consultation response mappers intentionally return explicit shapes,
 * but several endpoints (catalog, policy snapshots, assignment, timeline)
 * are open objects. These helpers keep the UI strict without `any`,
 * `@ts-ignore` or optimistic field access.
 */

export type OpenRecord = Record<string, unknown>;

export function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

export function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

export function asBoolean(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

export function asRecord(value: unknown): OpenRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as OpenRecord)
    : null;
}

export function asRecords(value: unknown): OpenRecord[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is OpenRecord =>
      item !== null && typeof item === "object" && !Array.isArray(item),
  );
}

export function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

/** Read a nested path like `["policy_snapshot", "pricing", "amount_minor"]`. */
export function readPath(record: OpenRecord | null, path: readonly string[]): unknown {
  let current: unknown = record;
  for (const key of path) {
    const obj = asRecord(current);
    if (!obj) return null;
    current = obj[key];
  }
  return current ?? null;
}
