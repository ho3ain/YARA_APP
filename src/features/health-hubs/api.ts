/** Read-only adapters to audited existing routes. No store or workflow endpoint invented. */
import { apiClient } from "@/src/lib/api/client";
import { getProfessionals } from "@/src/features/professionals/api";
import type { DirectoryFilters } from "@/src/features/professionals/types";
export type CatalogFilters = { q?: string; brand?: string };
export type MedicationReference = {
  medication_id: string;
  name: string;
  generic_name: string | null;
  brand_name: string | null;
  dosage_form: string | null;
  manufacturer: string | null;
  strength: string | null;
  description: string | null;
  image_url: string | null;
  warnings: string[];
  category: string | null;
};
export type PharmacySummary = {
  id: string;
  name: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
};
export type DrugInteraction = {
  id: string;
  severity: string;
  description: string | null;
  medication_a_name: string | null;
  medication_b_name: string | null;
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const record = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
function invalid(): never {
  throw new Error("پاسخ سرویس قابل نمایش نیست.");
}
const text = (v: unknown) => (typeof v === "string" ? v : null);
export function parseMedication(v: unknown): MedicationReference {
  if (
    !record(v) ||
    typeof v.medication_id !== "string" ||
    !UUID.test(v.medication_id) ||
    typeof v.name !== "string" ||
    !v.name.trim()
  )
    return invalid();
  return {
    medication_id: v.medication_id,
    name: v.name,
    generic_name: text(v.generic_name),
    brand_name: text(v.brand_name),
    dosage_form: text(v.dosage_form),
    manufacturer: text(v.manufacturer),
    strength: text(v.strength),
    description: text(v.description),
    image_url: text(v.image_url),
    category: text(v.category),
    warnings: Array.isArray(v.warnings)
      ? v.warnings.filter((s): s is string => typeof s === "string")
      : [],
  };
}
export async function searchMedicationReferences(
  filters: CatalogFilters,
  offset: number,
  signal?: AbortSignal,
) {
  const { data: v } = await apiClient.get<unknown>("/medication/catalog", {
    params: {
      q: filters.q || undefined,
      brand: filters.brand || undefined,
      limit: 20,
      offset,
    },
    signal,
  });
  if (
    !record(v) ||
    !Array.isArray(v.items) ||
    !Number.isInteger(v.total) ||
    Number(v.total) < 0 ||
    v.limit !== 20 ||
    v.offset !== offset
  )
    return invalid();
  return {
    items: v.items.map(parseMedication),
    total: Number(v.total),
    offset,
    limit: 20,
  };
}
export async function medicationReference(id: string, signal?: AbortSignal) {
  if (!UUID.test(id)) return invalid();
  const { data } = await apiClient.get<unknown>(`/medication/catalog/${id}`, {
    signal,
  });
  const item = parseMedication(data);
  if (item.medication_id !== id) return invalid();
  return item;
}
export async function medicationInteractions(
  id: string,
  signal?: AbortSignal,
): Promise<DrugInteraction[]> {
  if (!UUID.test(id)) return invalid();
  const { data } = await apiClient.get<unknown>(
    `/medication/my/interactions/${id}`,
    { signal },
  );
  if (!Array.isArray(data)) return invalid();
  return data.map((row: unknown) => {
    if (
      !record(row) ||
      typeof row.id !== "string" ||
      typeof row.severity !== "string" ||
      !["LOW", "MODERATE", "HIGH"].includes(row.severity)
    )
      return invalid();
    return {
      id: row.id,
      severity: row.severity,
      description: text(row.description),
      medication_a_name: record(row.medication_a)
        ? text(row.medication_a.name)
        : null,
      medication_b_name: record(row.medication_b)
        ? text(row.medication_b.name)
        : null,
    };
  });
}
export async function listPharmacies(
  search: string,
  page: number,
  signal?: AbortSignal,
) {
  const { data: v } = await apiClient.get<unknown>("/pharmacy", {
    params: { search: search || undefined, is_active: true, page, limit: 20 },
    signal,
  });
  if (
    !record(v) ||
    !Array.isArray(v.data) ||
    !Number.isInteger(v.total) ||
    Number(v.total) < 0 ||
    v.page !== page ||
    v.limit !== 20
  )
    return invalid();
  const coordinate = (value: unknown, limit: number) => {
    const n =
      (typeof value === "string" && value.trim()) || typeof value === "number"
        ? Number(value)
        : NaN;
    return Number.isFinite(n) && Math.abs(n) <= limit ? n : null;
  };
  const items: PharmacySummary[] = v.data.map((row: unknown) => {
    if (
      !record(row) ||
      typeof row.pharmacy_id !== "string" ||
      !UUID.test(row.pharmacy_id) ||
      typeof row.name !== "string"
    )
      return invalid();
    // Owner identities, contacts and verification notes are deliberately discarded.
    return {
      id: row.pharmacy_id,
      name: row.name,
      address: text(row.address),
      latitude: coordinate(row.latitude, 90),
      longitude: coordinate(row.longitude, 180),
    };
  });
  return { items, total: Number(v.total), page, limit: 20 };
}
/** Existing q searches name/headline; exact specialty is a second real search, never a guessed taxonomy. */
export async function discoverDoctors(
  filters: Omit<DirectoryFilters, "role">,
  page: number,
  signal?: AbortSignal,
) {
  const primary = getProfessionals(
    { ...filters, role: "doctor" },
    page,
    signal,
  );
  const specialty =
    filters.q && !filters.specialty
      ? getProfessionals(
          { role: "doctor", city: filters.city, specialty: filters.q },
          page,
          signal,
        )
      : null;
  const [a, b] = await Promise.all([primary, specialty]);
  return {
    items: [
      ...new Map(
        [...a.items, ...(b?.items ?? [])].map((item) => [item.id, item]),
      ).values(),
    ],
    page,
    hasMore:
      a.page * a.limit < a.total || Boolean(b && b.page * b.limit < b.total),
  };
}

export type DirectoryOptionKind = "city" | "specialty";
export type DirectoryOption = { key: string; label: string; value: string };
/** Curated DB vocabulary only; never infer a taxonomy from public profile text. */
export async function directoryOptions(
  kind: DirectoryOptionKind,
  page: number,
  signal?: AbortSignal,
) {
  const { data: v } = await apiClient.get<unknown>(
    "/professionals/filter-options",
    { params: { kind, page, limit: 100 }, signal },
  );
  if (
    !record(v) ||
    !Array.isArray(v.items) ||
    !Number.isInteger(v.total) ||
    Number(v.total) < 0 ||
    v.page !== page ||
    v.limit !== 100 ||
    typeof v.hasMore !== "boolean" ||
    v.hasMore !== page * 100 < Number(v.total)
  )
    return invalid();
  const seen = new Set<string>();
  const items: DirectoryOption[] = v.items.map((row: unknown) => {
    if (
      !record(row) ||
      typeof row.key !== "string" ||
      !row.key.trim() ||
      row.key.length > 100 ||
      seen.has(row.key) ||
      typeof row.label !== "string" ||
      !row.label.trim() ||
      row.label.length > 120 ||
      typeof row.value !== "string" ||
      !row.value.trim() ||
      row.value.length > (kind === "specialty" ? 80 : 100)
    )
      return invalid();
    seen.add(row.key);
    return { key: row.key, label: row.label, value: row.value };
  });
  if (items.length > 100 || Number(v.total) < items.length) return invalid();
  return {
    items,
    total: Number(v.total),
    page,
    limit: 100,
    hasMore: v.hasMore,
  };
}
