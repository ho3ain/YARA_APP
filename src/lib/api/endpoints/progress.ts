/**
 * Progress API client — the read model behind the Health Progress dashboard.
 *
 * Contract source of truth: `salamat_backend/src/modules/progress`
 * (controllers/progress.controller.ts, controllers/progress-share-view.controller.ts,
 * utils/progress.types.ts). Types here mirror the backend payloads one-to-one;
 * the backend owns every timezone / Jalali / aggregation computation, so this
 * file deliberately contains no data derivation of its own.
 *
 * Rules the UI depends on:
 *  - `patient_id` is a *request*, never an authority (the server re-resolves the
 *    subject from the JWT);
 *  - day grouping arrives as `day_key` (subject-local `YYYY-MM-DD`) and is
 *    rendered through the Jalali layer — never via `Date.toISOString()`;
 *  - a share-code read re-presents the code on every request, so revocation
 *    takes effect on the next fetch;
 *  - the PDF export response is metadata-only, so `status`/`emailed` decide the
 *    success copy (never an optimistic "sent").
 */

import { apiClient } from "../client";

const PREFIX = "/progress";

// ------------------------------------------------------------------- enums

export type ProgressTab = "medications" | "measurements" | "activities" | "symptoms";

export const PROGRESS_TABS: readonly ProgressTab[] = [
  "medications",
  "measurements",
  "activities",
  "symptoms",
] as const;

export type ProgressTimeRange =
  | "last_7_days"
  | "last_30_days"
  | "last_3_months"
  | "last_6_months"
  | "last_12_months"
  | "month"
  | "custom";

export const PROGRESS_TIME_RANGES: readonly ProgressTimeRange[] = [
  "last_7_days",
  "last_30_days",
  "last_3_months",
  "last_6_months",
  "last_12_months",
  "month",
  "custom",
] as const;

/** Ranges selectable per chart card (`month`/`custom` at card level excepted below). */
export const CHART_CARD_RANGES: readonly ProgressTimeRange[] = [
  "last_7_days",
  "last_30_days",
  "last_3_months",
  "last_6_months",
  "last_12_months",
  "custom",
] as const;

export type ProgressViewMode = "list" | "charts";

export type ProgressFieldTone =
  | "neutral"
  | "positive"
  | "warning"
  | "danger"
  | "info";

export type ProgressChartType =
  | "line"
  | "stacked_bar"
  | "bar"
  | "distribution"
  | "progress";

export type ProgressColorKey =
  | "primary"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "info";

export type ProgressExportStatus = "pending" | "running" | "sent" | "failed";

export type ProgressShareCodeStatus = "active" | "consumed" | "revoked" | "expired";

// ------------------------------------------------------------------- read model

export interface ProgressField {
  key: string;
  label: string;
  value: string;
  tone?: ProgressFieldTone;
}

export interface ProgressEvent {
  id: string;
  tab: string;
  kind: string;
  title: string;
  /** UTC instant of the recorded action (not the scheduled time). */
  at: string;
  /** Subject-local `YYYY-MM-DD` of the recorded action. */
  day_key: string;
  /** Local "HH:mm" of the recorded action. */
  time: string;
  /** UTC instant of the recorded action; mirrors `at`. */
  recorded_at?: string | null;
  /** Local "HH:mm" of the recorded action; mirrors `time`. */
  recorded_time?: string | null;
  /** Primary displayed amount, e.g. «2 قرص» / «5 دقیقه» / «120 / 80 mmHg». */
  primary_value?: string | null;
  /** Present on medication dose events; never rendered as a user-facing field. */
  patient_medication_id?: string | null;
  /** User-chosen medication appearance (stable icon/color identifiers). */
  appearance_icon?: string | null;
  appearance_color?: string | null;
  dosage_form?: string | null;
  status?: { code: string; label: string; tone: ProgressFieldTone };
  fields: ProgressField[];
  note?: string | null;
}

export interface ProgressDayGroup {
  day_key: string;
  event_count: number;
  events: ProgressEvent[];
}

export interface ProgressSeriesPoint {
  day_key: string;
  value: number | null;
}

export interface ProgressLabeledValue {
  key: string;
  label: string;
  value: number;
  tone?: ProgressFieldTone;
}

export interface ProgressSeries {
  id: string;
  label: string;
  color_key: ProgressColorKey;
  points: ProgressSeriesPoint[];
}

export interface ProgressChartAxis {
  unit?: string | null;
  min?: number | null;
  max?: number | null;
  reference?: { label: string; min: number; max: number } | null;
}

export interface ProgressChart {
  id: string;
  section_id: string;
  title: string;
  subtitle?: string;
  type: ProgressChartType;
  summary: {
    label: string;
    value: number | null;
    unit?: string | null;
    tone?: ProgressFieldTone;
  };
  axis?: ProgressChartAxis;
  series?: ProgressSeries[];
  values?: ProgressLabeledValue[];
  empty: boolean;
}

export interface ProgressMonthInfo {
  /** Gregorian `YYYY-MM` — the key used by the export API. */
  month_key: string;
  event_count: number;
  by_tab: Record<string, number>;
  has_data: boolean;
}

export interface ProgressTabPayload {
  event_count: number;
  days: ProgressDayGroup[];
  charts: ProgressChart[];
}

export interface ProgressSectionDescriptor {
  id: string;
  tab: ProgressTab;
  title: string;
  chart_id?: string;
}

/** Per-card layout override, persisted in `progress.view_configs`. */
export interface ProgressSectionSetting {
  hidden: boolean;
  range: ProgressTimeRange;
  from?: string | null;
  to?: string | null;
}

/** `GET|PUT /progress/view-config` and the section patch response. */
export interface ProgressViewSnapshot {
  view_mode: ProgressViewMode;
  time_range: ProgressTimeRange;
  custom_from: string | null;
  custom_to: string | null;
  /** Ordered, visible section ids for the current subject. */
  visible_sections: string[];
  hidden_sections: string[];
  section_settings: Record<string, ProgressSectionSetting>;
  /** Section ids dropped because they no longer exist server-side. */
  ignored_saved_ids: string[];
}

export interface ProgressSubjectContext {
  patient_id: string;
  display_name: string;
  timezone: string;
  access_kind: "self" | "caregiver" | "share-code";
  permitted_tabs: ProgressTab[];
  recipient_email: string | null;
}

export interface ProgressAggregateResponse {
  subject: ProgressSubjectContext;
  range: {
    range: string;
    month_key?: string;
    from: string;
    to: string;
    from_day_key: string;
    to_day_key: string;
    days: number;
    timezone: string;
  };
  view: {
    view_mode: ProgressViewMode;
    sections: ProgressSectionDescriptor[];
    hidden_sections: string[];
    section_settings: Record<string, ProgressSectionSetting>;
  };
  tabs: Partial<Record<ProgressTab, ProgressTabPayload>>;
  months: ProgressMonthInfo[];
  notices: string[];
}

/** `GET /progress/persons` — server-driven person picker. */
export interface ProgressPerson {
  patient_id: string;
  display_name: string;
  relation: "self" | "caregiver-managed";
  is_self: boolean;
  timezone: string;
  avatar_color: string | null;
  avatar_icon: string | null;
  profile_picture_url: string | null;
  permitted_tabs: ProgressTab[];
}

// ------------------------------------------------------------------- export

export interface ExportPdfPayload {
  patient_id?: string;
  /** Gregorian `YYYY-MM`, taken from the available-months list. */
  month: string;
  email: string;
  tabs?: ProgressTab[];
  include_pdf?: boolean;
}

export interface ExportPdfResult {
  export_id: string;
  status: ProgressExportStatus;
  /** True only when a real SMTP transport accepted the message. */
  emailed: boolean;
  month_key: string;
  month_label: string;
  period_label: string;
  timezone: string;
  recipient_masked: string;
  subject_name: string;
  tabs: ProgressTab[];
  pdf_bytes: number;
  event_count: number;
  pages: number;
  font_embedded: boolean;
  font_family: string;
  pdf_base64?: string;
  /** Why delivery is not complete (e.g. `MAIL_TRANSPORT=logging`). */
  delivery_note: string | null;
}

export interface ExportMonthsResult {
  subject: { patient_id: string; display_name: string; timezone: string };
  months: ProgressMonthInfo[];
}

// ------------------------------------------------------------------- share code

export interface ShareCodeView {
  code_id: string;
  status?: ProgressShareCodeStatus;
  scopes: ProgressTab[];
  expires_at: string;
  uses_remaining: number | null;
  single_use: boolean;
  subject: { patient_id: string; display_name: string; timezone: string };
  recipient_label?: string | null;
  created_at?: string;
  max_uses?: number | null;
  max_attempts?: number | null;
  attempts_remaining?: number | null;
}

export interface GeneratedShareCode {
  /** Returned exactly once — the backend stores only its hash. */
  code: string;
  view: ShareCodeView;
}

export interface CreateShareCodePayload {
  patient_id?: string;
  scopes?: ProgressTab[];
  expires_in_minutes?: number;
  single_use?: boolean;
  recipient_label?: string;
  issued_to_user_id?: string;
}

export interface RedeemShareCodeResult {
  view: ShareCodeView;
  read_only: true;
  tabs: ProgressTab[];
  share_token: null;
  note: string;
}

export interface UpdateViewConfigPayload {
  patient_id?: string;
  view_mode?: ProgressViewMode;
  time_range?: ProgressTimeRange;
  custom_from?: string | null;
  custom_to?: string | null;
  hidden_sections?: string[];
  section_order?: string[];
  section_settings?: Record<
    string,
    { range?: ProgressTimeRange; hidden?: boolean; from?: string | null; to?: string | null }
  >;
}

export interface PatchSectionPayload {
  patient_id?: string;
  hidden?: boolean;
  range?: ProgressTimeRange;
  from?: string | null;
  to?: string | null;
}

export interface AggregateQuery {
  patient_id?: string;
  tab?: ProgressTab;
  range?: ProgressTimeRange;
  /** `YYYY-MM`, required for `range=month`. */
  month?: string;
  /** `YYYY-MM-DD`, required for `range=custom`. */
  from?: string;
  to?: string;
  limit?: number;
  /** Only used by the share-view routes. */
  share_code?: string;
}

/** Drops `undefined` so axios never serialises `key=undefined`. */
function cleanParams(query: Record<string, unknown>): Record<string, unknown> {
  const params: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) params[key] = value;
  }
  return params;
}

export const progressApi = {
  persons: (): Promise<ProgressPerson[]> =>
    apiClient.get<ProgressPerson[]>(`${PREFIX}/persons`).then((r) => r.data),

  aggregate: (query: AggregateQuery): Promise<ProgressAggregateResponse> =>
    apiClient
      .get<ProgressAggregateResponse>(`${PREFIX}/aggregate`, {
        params: cleanParams({ ...query }),
      })
      .then((r) => r.data),

  months: (patientId?: string): Promise<ExportMonthsResult> =>
    apiClient
      .get<ExportMonthsResult>(`${PREFIX}/months`, {
        params: cleanParams({ patient_id: patientId }),
      })
      .then((r) => r.data),

  viewConfig: (patientId?: string): Promise<ProgressViewSnapshot> =>
    apiClient
      .get<ProgressViewSnapshot>(`${PREFIX}/view-config`, {
        params: cleanParams({ patient_id: patientId }),
      })
      .then((r) => r.data),

  updateViewConfig: (payload: UpdateViewConfigPayload): Promise<ProgressViewSnapshot> =>
    apiClient
      .put<ProgressViewSnapshot>(`${PREFIX}/view-config`, payload)
      .then((r) => r.data),

  /** Three-dot menu on a chart card: hide / change its time range. */
  patchSection: (
    sectionId: string,
    payload: PatchSectionPayload,
  ): Promise<ProgressViewSnapshot> =>
    apiClient
      .put<ProgressViewSnapshot>(
        `${PREFIX}/view-config/sections/${encodeURIComponent(sectionId)}`,
        payload,
      )
      .then((r) => r.data),

  exportPdf: (payload: ExportPdfPayload): Promise<ExportPdfResult> =>
    apiClient.post<ExportPdfResult>(`${PREFIX}/export/pdf`, payload).then((r) => r.data),

  createShareCode: (payload: CreateShareCodePayload): Promise<GeneratedShareCode> =>
    apiClient
      .post<GeneratedShareCode>(`${PREFIX}/share-codes`, payload)
      .then((r) => r.data),

  listShareCodes: (patientId?: string): Promise<ShareCodeView[]> =>
    apiClient
      .get<ShareCodeView[]>(`${PREFIX}/share-codes`, {
        params: cleanParams({ patient_id: patientId }),
      })
      .then((r) => r.data),

  revokeShareCode: (codeId: string, patientId?: string): Promise<{ revoked: true }> =>
    apiClient
      .post<{ revoked: true }>(
        `${PREFIX}/share-codes/${encodeURIComponent(codeId)}/revoke`,
        null,
        { params: cleanParams({ patient_id: patientId }) },
      )
      .then((r) => r.data),

  redeemShareCode: (code: string): Promise<RedeemShareCodeResult> =>
    apiClient
      .post<RedeemShareCodeResult>(`${PREFIX}/share-codes/redeem`, { code })
      .then((r) => r.data),
};

/**
 * `GET /progress/share-view/granted` — inspecting a code without consuming it.
 *
 * This is NOT a `ShareCodeView`: the preview reports whether the code still
 * works (`valid` + `reason`) and what it exposes, and it never contains the code
 * or its hash. It is intentionally a 200 even for a revoked/expired code, so the
 * read-only screen can explain itself instead of showing a generic failure.
 */
export interface ShareCodePreview {
  valid: boolean;
  reason:
    | "unknown_code"
    | "expired"
    | "revoked"
    | "exhausted"
    | "locked"
    | "wrong_recipient"
    | "scope_denied"
    | null;
  subject_name: string | null;
  scopes: ProgressTab[];
  expires_at: string | null;
  uses_remaining: number | null;
  single_use: boolean;
  timezone: string | null;
}

/** Reading a dashboard that was granted through a 6-digit code. */
export const progressShareViewApi = {
  granted: (shareCode: string): Promise<ShareCodePreview> =>
    apiClient
      .get<ShareCodePreview>(`${PREFIX}/share-view/granted`, {
        params: { share_code: shareCode },
      })
      .then((r) => r.data),

  aggregate: (query: AggregateQuery): Promise<ProgressAggregateResponse> =>
    apiClient
      .get<ProgressAggregateResponse>(`${PREFIX}/share-view/aggregate`, {
        params: cleanParams({ ...query }),
      })
      .then((r) => r.data),
};

/**
 * The machine code of a progress error (`PROGRESS_MONTH_EMPTY`,
 * `PROGRESS_EXPORT_IN_FLIGHT`, `SHARE_CODE_LOCKED`, ...).
 *
 * `AllExceptionsFilter` derives the *top-level* `code` from the HTTP status and
 * moves the domain code the exception supplied into `details.code`
 * (`salamat_backend/src/common/filters/all-exceptions.filter.ts`
 * ·`extractDetails`), so reading only `error.code` would always return
 * `BAD_REQUEST`/`FORBIDDEN` and every domain-specific branch here would be dead
 * code. `details.code` therefore wins; `code` is the fallback for errors that
 * are not shaped by that filter (gateway, proxies, tests).
 */
export function progressErrorCode(error: unknown): string | null {
  const candidate = error as { code?: unknown; details?: { code?: unknown } } | null;
  const nested = candidate?.details?.code;
  if (typeof nested === "string" && nested.length > 0) return nested;
  return typeof candidate?.code === "string" ? candidate.code : null;
}

/** Human-readable Persian message for any thrown progress error. */
export function progressErrorMessage(
  error: unknown,
  fallback = "دریافت اطلاعات ناموفق بود",
): string {
  const message = (error as { message?: unknown } | null)?.message;
  return typeof message === "string" && message.trim().length > 0
    ? message
    : fallback;
}

export function isOfflineError(error: unknown): boolean {
  return Boolean((error as { isNetworkError?: boolean } | null)?.isNetworkError);
}
