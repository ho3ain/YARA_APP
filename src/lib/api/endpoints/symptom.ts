import { apiClient } from "../client";

const SYMPTOM_PREFIX = "/symptoms";
const SYMPTOM_LOG_PREFIX = "/symptom-logs";

export interface SymptomCategoryRef {
  id: string;
  name: string;
}

export interface SymptomAliasRef {
  id: string;
  alias: string;
}

export interface Symptom {
  id: string;
  name: string;
  medical_code?: string | null;
  description?: string | null;
  is_custom: boolean;
  category?: SymptomCategoryRef | null;
  /** Search aliases shipped with the catalog row (may be omitted/empty). */
  aliases?: SymptomAliasRef[];
}

/**
 * Catalog category as returned by `GET /symptoms/categories`.
 *
 * The entry screen builds its category filter from this list so Persian
 * category names live in the seeded catalog, not in the UI code.
 */
export interface SymptomCategorySummary {
  id: string;
  name: string;
  symptom_count: number;
}

/** Narrowing accepted by `GET /symptoms/catalog`. */
export interface SymptomCatalogQuery {
  /** Persian name/alias fragment; the backend applies keyboard normalization. */
  q?: string;
  categoryId?: string | null;
  /** 1..200 on the backend; omit for the full catalog. */
  limit?: number | null;
  offset?: number | null;
}

function toCatalogParams(params: SymptomCatalogQuery) {
  return {
    ...(params.q ? { q: params.q } : {}),
    ...(params.categoryId ? { category_id: params.categoryId } : {}),
    ...(typeof params.limit === "number" ? { limit: params.limit } : {}),
    ...(typeof params.offset === "number" ? { offset: params.offset } : {}),
  };
}

export interface CreateSymptomPlanDto {
  patient_id?: string;
  profile_id?: string;
  frequency_type: "DAILY" | "EVERY_X_DAYS" | "WEEKLY_DAYS" | "AS_NEEDED";
  frequency_config?: Record<string, unknown>;
  default_baseline?: number;
  cycle_on_days?: number;
  cycle_off_days?: number;
  start_date: string;
  end_date?: string;
  /**
   * B-FIX — the backend's `CreateSymptomPlanDto.symptoms` is
   * `SymptomPlanItemInput[]` (`{ symptom_id, severity? }`), NOT bare uuid
   * strings. Sending strings was a guaranteed 400 on every symptom plan.
   */
  symptoms: SymptomPlanItemInput[];
}

export interface SymptomPlanItemInput {
  symptom_id: string;
  severity?: number;
}

/** Severity values the current 1–10 per-symptom progress bar can produce. */
export type SymptomLogSeverity =
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10;

export interface SymptomLogItemInput {
  symptom_id: string;
  /**
   * Optional severity selected under this symptom in the Mood & Symptoms
   * entry. Omit it (or send null) when the user did not record a severity;
   * “not recorded” is never encoded as zero by this client.
   */
  severity?: SymptomLogSeverity | null;
}

export interface CreateSymptomLogDto {
  /** Omit/null for a manual entry that is not tied to a reminder plan. */
  plan_id?: string | null;
  profile_id?: string;
  /** Sent by the symptom entry screen to disambiguate the care recipient. */
  patient_id?: string;
  /** ISO 8601 instant selected in the entry form, with an explicit offset. */
  logged_at: string;
  mood_score?: number | null;
  note?: string;
  items: SymptomLogItemInput[];
}

export const symptomApi = {
  /** Catalog categories with symptom counts (server-built, never hard-coded). */
  categories: () =>
    apiClient
      .get<SymptomCategorySummary[]>(`${SYMPTOM_PREFIX}/categories`)
      .then((r) => r.data),

  /**
   * Catalog listing. Without parameters this is the historical full catalog;
   * `q`, `categoryId`, `limit` and `offset` narrow and page it server-side so
   * a large catalog is not transferred and rendered on every keystroke.
   */
  catalog: (params: SymptomCatalogQuery = {}) =>
    apiClient
      .get<Symptom[]>(`${SYMPTOM_PREFIX}/catalog`, {
        params: toCatalogParams(params),
      })
      .then((r) => r.data),

  /** Legacy alias-search route kept for compatibility. */
  searchCatalog: (q: string, params: Omit<SymptomCatalogQuery, "q"> = {}) =>
    apiClient
      .get<Symptom[]>(`${SYMPTOM_PREFIX}/catalog/search`, {
        params: toCatalogParams({ ...params, q }),
      })
      .then((r) => r.data),

  createPlan: (payload: CreateSymptomPlanDto, idempotencyKey?: string) =>
    apiClient
      .post(`${SYMPTOM_PREFIX}/plans`, payload, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),

  listPlans: (patientId?: string) =>
    apiClient
      .get<any[]>(`${SYMPTOM_PREFIX}/plans`, {
        params: { patient_id: patientId },
      })
      .then((r) => r.data)
      .catch(() => []),

  logSymptom: (payload: CreateSymptomLogDto, idempotencyKey?: string) =>
    apiClient
      .post(`${SYMPTOM_LOG_PREFIX}`, payload, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),
};
