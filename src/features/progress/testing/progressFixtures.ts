/**
 * Test-only fixtures for the Progress feature.
 *
 * Shapes are copied from the backend read model
 * (`salamat_backend/src/modules/progress/utils/progress.types.ts`) so a screen
 * or hook test that passes here is exercising the real contract. Nothing in the
 * app imports this file; it exists so the specs describe data, not mocks.
 */

import type {
  ProgressAggregateResponse,
  ProgressChart,
  ProgressDayGroup,
  ProgressEvent,
  ProgressMonthInfo,
  ProgressPerson,
  ProgressViewSnapshot,
  ExportPdfResult,
  GeneratedShareCode,
  ShareCodePreview,
  ShareCodeView,
} from "@/src/lib/api/endpoints/progress";

export const SELF: ProgressPerson = {
  patient_id: "11111111-1111-4111-8111-111111111111",
  display_name: "سارا محمدی",
  relation: "self",
  is_self: true,
  timezone: "Asia/Tehran",
  avatar_color: "#6C5CE7",
  avatar_icon: "pill",
  profile_picture_url: null,
  permitted_tabs: ["medications", "measurements", "activities", "symptoms"],
};

export const MOTHER: ProgressPerson = {
  patient_id: "22222222-2222-4222-8222-222222222222",
  display_name: "مریم رضایی",
  relation: "caregiver-managed",
  is_self: false,
  timezone: "Asia/Tehran",
  avatar_color: "#00B894",
  avatar_icon: "heart",
  profile_picture_url: null,
  permitted_tabs: ["medications", "measurements"],
};

function event(overrides: Partial<ProgressEvent>): ProgressEvent {
  return {
    id: "e-1",
    tab: "medications",
    kind: "medication_dose",
    title: "متفورمین",
    at: "2026-05-10T05:30:00.000Z",
    day_key: "2026-05-10",
    time: "09:00",
    fields: [],
    ...overrides,
  };
}

export const MEDICATION_EVENTS: ProgressEvent[] = [
  event({
    id: "e-taken",
    title: "متفورمین ۵۰۰",
    status: { code: "TAKEN", label: "مصرف شد", tone: "positive" },
    fields: [
      { key: "dose", label: "دوز", value: "۱ قرص" },
      { key: "scheduled", label: "ساعت مقرر", value: "۰۹:۰۰" },
      { key: "actual", label: "ساعت مصرف", value: "۰۹:۰۷" },
    ],
  }),
  event({
    id: "e-missed",
    title: "لوزارتان",
    time: "20:00",
    status: { code: "MISSED", label: "فراموش شد", tone: "danger" },
    fields: [{ key: "dose", label: "دوز", value: "۱ قرص" }],
  }),
  event({
    id: "e-pending",
    title: "ویتامین D",
    time: "22:00",
    status: { code: "PENDING", label: "در انتظار", tone: "info" },
    fields: [{ key: "dose", label: "دوز", value: "۱ کپسول" }],
  }),
];

export const MEDICATION_DAY: ProgressDayGroup = {
  day_key: "2026-05-10",
  event_count: MEDICATION_EVENTS.length,
  events: MEDICATION_EVENTS,
};

export const ADHERENCE_CHART: ProgressChart = {
  id: "medication_adherence_progress",
  section_id: "medication_adherence_progress",
  title: "درصد مصرف داروها",
  type: "progress",
  summary: { label: "مصرف‌شده", value: 67, unit: "٪", tone: "positive" },
  empty: false,
};

export const DAILY_STATUS_CHART: ProgressChart = {
  id: "medication_daily_status",
  section_id: "medication_daily_status",
  title: "وضعیت روزانهٔ داروها",
  type: "stacked_bar",
  summary: { label: "رویداد", value: 3, tone: "info" },
  axis: { unit: "دوز", min: 0, max: 3 },
  series: [
    {
      id: "taken",
      label: "مصرف‌شده",
      color_key: "success",
      points: [
        { day_key: "2026-05-09", value: 2 },
        { day_key: "2026-05-10", value: 1 },
        { day_key: "2026-05-11", value: null },
      ],
    },
    {
      id: "missed",
      label: "فراموش‌شده",
      color_key: "danger",
      points: [
        { day_key: "2026-05-09", value: 0 },
        { day_key: "2026-05-10", value: 1 },
        { day_key: "2026-05-11", value: 0 },
      ],
    },
  ],
  empty: false,
};

export const BP_CHART: ProgressChart = {
  id: "bp_trend",
  section_id: "bp_trend",
  title: "فشار خون",
  subtitle: "سیستولیک / دیاستولیک",
  type: "line",
  summary: { label: "میانگین", value: 122, unit: "mmHg", tone: "warning" },
  axis: { unit: "mmHg", min: 60, max: 180, reference: { label: "نرمال", min: 90, max: 120 } },
  series: [
    {
      id: "systolic",
      label: "سیستولیک",
      color_key: "primary",
      points: [
        { day_key: "2026-05-09", value: 128 },
        { day_key: "2026-05-10", value: 119 },
      ],
    },
    {
      id: "diastolic",
      label: "دیاستولیک",
      color_key: "accent",
      points: [
        { day_key: "2026-05-09", value: 84 },
        { day_key: "2026-05-10", value: 78 },
      ],
    },
  ],
  empty: false,
};

export const WEIGHT_SUMMARY_ONLY_CHART: ProgressChart = {
  id: "weight_note",
  section_id: "weight_note",
  title: "آخرین وزن ثبت‌شده",
  type: "progress",
  summary: { label: "وزن", value: 74.5, unit: "kg", tone: "info" },
  values: [{ key: "74.5", label: "هفتهٔ گذشته", value: 74.5 }],
  empty: false,
};

export const EMPTY_CHART: ProgressChart = {
  id: "empty_card",
  section_id: "empty_card",
  title: "فعالیت بدنی",
  type: "bar",
  summary: { label: "دقیقه", value: null },
  empty: true,
};

export function aggregateResponse(
  overrides: Partial<ProgressAggregateResponse> = {},
): ProgressAggregateResponse {
  return {
    subject: {
      patient_id: SELF.patient_id,
      display_name: SELF.display_name,
      timezone: "Asia/Tehran",
      access_kind: "self",
      permitted_tabs: SELF.permitted_tabs,
      recipient_email: "sara@example.com",
    },
    range: {
      range: "last_30_days",
      from: "2026-05-01",
      to: "2026-05-31",
      from_day_key: "2026-05-01",
      to_day_key: "2026-05-31",
      days: 31,
      timezone: "Asia/Tehran",
    },
    view: {
      view_mode: "list",
      sections: [
        { id: "medication_adherence_progress", tab: "medications", title: "درصد مصرف داروها" },
        { id: "medication_daily_status", tab: "medications", title: "وضعیت روزانهٔ داروها" },
      ],
      hidden_sections: [],
      section_settings: {},
    },
    tabs: {
      medications: {
        event_count: MEDICATION_EVENTS.length,
        days: [MEDICATION_DAY],
        charts: [ADHERENCE_CHART, DAILY_STATUS_CHART],
      },
      measurements: {
        event_count: 2,
        days: [
          {
            day_key: "2026-05-10",
            event_count: 2,
            events: [
              event({
                id: "bp-1",
                tab: "measurements",
                kind: "blood_pressure",
                title: "فشار خون",
                time: "08:15",
                status: { code: "ELEVATED", label: "کمی بالاتر از حد معمول", tone: "warning" },
                fields: [
                  { key: "systolic", label: "سیستولیک", value: "119 mmHg" },
                  { key: "diastolic", label: "دیاستولیک", value: "78 mmHg" },
                ],
              }),
              event({
                id: "w-1",
                tab: "measurements",
                kind: "weight",
                title: "وزن",
                time: "07:50",
                fields: [{ key: "value", label: "مقدار", value: "74.5 kg" }],
              }),
            ],
          },
        ],
        charts: [BP_CHART, WEIGHT_SUMMARY_ONLY_CHART],
      },
      activities: { event_count: 0, days: [], charts: [EMPTY_CHART] },
      symptoms: {
        event_count: 1,
        days: [
          {
            day_key: "2026-05-10",
            event_count: 1,
            events: [
              event({
                id: "mood-1",
                tab: "symptoms",
                kind: "mood",
                title: "خلق",
                time: "21:30",
                status: { code: "GOOD", label: "خوب", tone: "positive" },
                fields: [{ key: "severity", label: "شدت", value: "۲ از ۵" }],
              }),
            ],
          },
        ],
        charts: [
          {
            id: "symptom_mood_trend",
            section_id: "symptom_mood_trend",
            title: "روند خلق",
            type: "line",
            summary: { label: "میانگین", value: 3.5, tone: "info" },
            axis: { min: 0, max: 5 },
            series: [
              {
                id: "mood",
                label: "خلق",
                color_key: "info",
                points: [{ day_key: "2026-05-10", value: 4 }],
              },
            ],
            empty: false,
          },
          {
            id: "symptom_severity_distribution",
            section_id: "symptom_severity_distribution",
            title: "توزیع علائم",
            type: "distribution",
            summary: { label: "رکورد", value: 1 },
            values: [
              { key: "mild", label: "خفیف", value: 1 },
              { key: "severe", label: "شدید", value: 0 },
            ],
            empty: false,
          },
        ],
      },
    },
    months: [
      { month_key: "2026-05", event_count: 7, by_tab: { medications: 5, measurements: 2 }, has_data: true },
      { month_key: "2026-04", event_count: 0, by_tab: {}, has_data: false },
    ],
    notices: [],
    ...overrides,
  };
}

export const MONTHS: ProgressMonthInfo[] = [
  { month_key: "2026-05", event_count: 7, by_tab: { medications: 5, measurements: 2 }, has_data: true },
  { month_key: "2026-03", event_count: 3, by_tab: { activities: 3 }, has_data: true },
  { month_key: "2026-01", event_count: 0, by_tab: {}, has_data: false },
];

export const VIEW_SNAPSHOT: ProgressViewSnapshot = {
  view_mode: "list",
  time_range: "last_30_days",
  custom_from: null,
  custom_to: null,
  visible_sections: ["medication_adherence_progress", "medication_daily_status"],
  hidden_sections: [],
  section_settings: {
    medication_daily_status: { hidden: false, range: "last_7_days", from: null, to: null },
  },
  ignored_saved_ids: [],
};

export function exportResult(overrides: Partial<ExportPdfResult> = {}): ExportPdfResult {
  return {
    export_id: "job-1",
    status: "sent",
    emailed: true,
    month_key: "2026-05",
    month_label: "مرداد ۱۴۰۵",
    period_label: "2026-05-01 – 2026-05-31",
    timezone: "Asia/Tehran",
    recipient_masked: "s***@example.com",
    subject_name: "سارا محمدی",
    tabs: ["medications", "measurements", "activities", "symptoms"],
    pdf_bytes: 24_512,
    event_count: 7,
    pages: 2,
    font_embedded: false,
    font_family: "none",
    delivery_note: null,
    ...overrides,
  };
}

export const GENERATED_CODE: GeneratedShareCode = {
  code: "480213",
  view: {
    code_id: "33333333-3333-4333-8333-333333333333",
    scopes: ["medications", "measurements"],
    expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
    uses_remaining: 1,
    single_use: true,
    subject: {
      patient_id: SELF.patient_id,
      display_name: SELF.display_name,
      timezone: "Asia/Tehran",
    },
  } satisfies ShareCodeView,
};

export const SHARE_PREVIEW: ShareCodePreview = {
  valid: true,
  reason: null,
  subject_name: SELF.display_name,
  scopes: ["medications", "measurements"],
  expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
  uses_remaining: 1,
  single_use: true,
  timezone: "Asia/Tehran",
};

export const PERSONS: ProgressPerson[] = [SELF, MOTHER];
