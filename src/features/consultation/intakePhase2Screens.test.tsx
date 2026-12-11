import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation/routes";
import { evaluateVisibilityRule } from "./utils/intakeRuleEvaluator";
import { ConsultationHomeScreen } from "./screens/ConsultationHomeScreen";
import { IntakeWizardScreen } from "./screens/IntakeWizardScreen";
import { DynamicIntakeSessionScreen } from "./screens/DynamicIntakeSessionScreen";
import { CaseDataSharingSection } from "./components/CaseDataSharingSection";

const mockGetDocumentAsync = jest.fn();
jest.mock("expo-document-picker", () => ({
  getDocumentAsync: (...args: unknown[]) => mockGetDocumentAsync(...args),
}));

const mockTheme = lightTheme;
jest.mock("uuid", () => ({ v4: () => "app-p2-test-uuid" }));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
jest.mock("@react-native-community/netinfo", () => ({
  useNetInfo: () => ({ isConnected: true, isInternetReachable: true }),
}));

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
jest.mock("@/src/navigation/navigationRef", () => ({
  navigationRef: {
    navigate: (...args: unknown[]) => mockNavigate(...args),
    goBack: () => mockGoBack(),
  },
}));

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockPut = jest.fn();
jest.mock("@/src/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    put: (...args: unknown[]) => mockPut(...args),
    patch: jest.fn(async () => ({ data: {} })),
    delete: jest.fn(async () => ({ data: {} })),
    defaults: { baseURL: "http://test" },
  },
}));

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("Phase 2 Deterministic Visibility Rule Evaluator", () => {
  it("evaluates IS_STATUS, EQ, AND, NOT, and context.* without eval()", () => {
    const answers = {
      allergy_flag: { answer_status: "UNKNOWN" as const },
      severity: { answer_status: "ANSWERED" as const, value: "high" },
    };
    expect(
      evaluateVisibilityRule(
        {
          op: "AND",
          conditions: [
            { op: "IS_STATUS", field: "allergy_flag", value: "UNKNOWN" },
            { op: "EQ", field: "severity", value: "high" },
            { op: "EQ", field: "context.physical_country_code", value: "DE" },
          ],
        },
        answers,
        { physical_country_code: "DE" },
      ),
    ).toBe(true);
    expect(
      evaluateVisibilityRule(
        { op: "NOT", condition: { op: "IS_ANSWERED", field: "allergy_flag" } },
        answers,
      ),
    ).toBe(true);
    expect(
      evaluateVisibilityRule(
        {
          op: "AND",
          conditions: [
            { op: "IN", field: "severity", value: ["moderate", "high"] },
            { op: "NOT_IN", field: "severity", value: ["low"] },
            { op: "NEQ", field: "missing_field", value: "x" },
            {
              op: "CONTAINS",
              field: "symptoms",
              value: "fever",
            },
          ],
        },
        { ...answers, symptoms: { answer_status: "ANSWERED", value: ["cough", "fever"] } },
      ),
    ).toBe(true);
  });
});

describe("Phase 2 6-Step Care Matching Wizard", () => {
  it("supports dependent creation, blocks emergency red flags, and navigates to pinned session", async () => {
    mockGet.mockImplementation(async (url: string) => {
      if (url === "/intake/topics") {
        return {
          data: {
            topics: [
              {
                topic_id: "t-med",
                domain: "pharmacist_services",
                key: "med_safety",
                name_fa: "ایمنی دارو",
                topic_scope: "GENERAL",
                service_type_keys: ["pharmacist_services/text_consultation"],
                required_provider_types: ["pharmacist"],
                allowed_document_types: [],
                requires_clinical_intake: true,
                out_of_scope: false,
              },
            ],
            available_modalities: ["text_consultation", "unsure"],
          },
        };
      }
      if (url === "/intake/subjects") {
        return { data: { self_patient: null, represented_patients: [] } };
      }
      if (url === "/intake/providers/compatible") {
        return {
          data: [
            { user_id: "prov-user-1", provider_type: "pharmacist", display_name: "دکتر داروساز الف" },
          ],
        };
      }
      return { data: {} };
    });

    mockPost.mockImplementation(async (url: string, body: Record<string, unknown>) => {
      if (url === "/intake/dependents") {
        return { data: { patient_id: "dep-patient-1" } };
      }
      if (url === "/intake/compatibility/check") {
        if (
          Array.isArray(body.emergency_red_flags) &&
          body.emergency_red_flags.includes("chest_pain")
        ) {
          return {
            data: {
              compatible: false,
              blocked: true,
              safety_disposition: "EMERGENCY_REDIRECT",
              notice_fa: "علائم اورژانسی نیاز به ۱۱۵ دارد",
            },
          };
        }
        return { data: { compatible: true, blocked: false, safety_disposition: "CLEAR" } };
      }
      if (url === "/intake/wizard/start") {
        return { data: { session_id: "sess-123", status: "IN_PROGRESS" } };
      }
      return { data: {} };
    });

    renderWithQuery(<IntakeWizardScreen />);

    // Step 1: pick topic
    const topicButtons = await screen.findAllByText("ایمنی دارو");
    fireEvent.press(topicButtons[0]);
    fireEvent.press(screen.getByTestId("wizard-next-step-1"));

    // Step 2: pick representative & create dependent with canonical first_name + last_name DTO
    fireEvent.press(await screen.findByText("به نمایندگی برای شخص دیگر (بیمار واقعی)"));
    fireEvent.changeText(screen.getByTestId("dependent-first-name-input"), "پدر");
    fireEvent.changeText(screen.getByTestId("dependent-last-name-input"), "من");
    fireEvent.press(screen.getByTestId("create-dependent-btn"));
    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith(
        "/intake/dependents",
        expect.objectContaining({ first_name: "پدر", last_name: "من", relationship_type: "family_member" }),
      ),
    );
    fireEvent.press(screen.getByTestId("wizard-next-step-2"));

    // Step 3: emergency red flag triggers EMERGENCY_REDIRECT hard stop
    fireEvent.press(await screen.findByText("درد قفسه سینه"));
    fireEvent.press(screen.getByTestId("wizard-safety-check-btn"));
    expect(await screen.findByTestId("wizard-emergency-stop")).toBeTruthy();

    // Clear red flag and proceed through Steps 4 -> 5 -> 6 -> Start Session
    fireEvent.press(screen.getByText("ویرایش علائم / بازگشت"));
    fireEvent.press(screen.getByTestId("wizard-safety-check-btn"));
    expect(await screen.findByText("مشاوره متنی")).toBeTruthy();
    fireEvent.press(screen.getByText("مرحله بعد: موقعیت مکانی و زبان"));
    fireEvent.press(await screen.findByText("آلمان (DE)"));
    fireEvent.press(screen.getByText("مرحله بعد: مرور خلاصه و شروع شرح‌حال"));
    fireEvent.press(screen.getByTestId("wizard-start-session-btn"));
    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith(
        "/intake/wizard/start",
        expect.objectContaining({
          requester_type: "representative",
          actual_patient_id: "dep-patient-1",
          physical_country_code: "DE",
          urgency_level: "routine",
          emergency_red_flags: [],
        }),
        expect.objectContaining({ headers: expect.objectContaining({ "Idempotency-Key": expect.any(String) }) }),
      ),
    );
    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith(Routes.Consultation.IntakeSession, {
        sessionId: "sess-123",
      }),
    );
  });
});

describe("Phase 2 Dynamic Questionnaire Runtime & Case Data Sharing", () => {
  it("dynamically toggles conditional questions, distinguishes UNKNOWN, and submits with consent + idempotency", async () => {
    mockGet.mockImplementation(async (url: string) => {
      if (url === "/intake/sessions/sess-123") {
        return {
          data: {
            session_id: "sess-123",
            pinned_questionnaire_version: 2,
            pinned_schema: {
              title_fa: "فرم ایمنی",
              questionnaire_version: 2,
              items: [],
            },
            items: [
              {
                question_id: "q-1",
                question_key: "allergy_status",
                version: 1,
                label_fa: "آیا حساسیت دارویی دارید؟",
                question_type: "BOOLEAN",
                sort_order: 1,
                required: true,
                effective_required: true,
                special_options: { unknown: true, none_of_the_above: false, declined: false },
              },
              {
                question_id: "q-2",
                question_key: "allergy_followup",
                version: 1,
                label_fa: "توضیح بیشتر درباره عدم اطمینان",
                question_type: "SHORT_TEXT",
                sort_order: 2,
                required: false,
                effective_required: false,
                special_options: { unknown: false, none_of_the_above: false, declined: false },
                visibility_rule: { op: "IS_STATUS", field: "allergy_status", value: "UNKNOWN" },
              },
            ],
            answers: [],
          },
        };
      }
      return { data: {} };
    });
    mockPut.mockResolvedValue({ data: { ok: true } });
    mockPost.mockResolvedValue({ data: { case_id: "case-999", status: "SUBMITTED" } });

    renderWithQuery(<DynamicIntakeSessionScreen route={{ params: { sessionId: "sess-123" } }} />);
    expect(await screen.findByText("آیا حساسیت دارویی دارید؟ *")).toBeTruthy();
    expect(screen.queryByText("توضیح بیشتر درباره عدم اطمینان")).toBeNull();

    // Selecting «نمی‌دانم» triggers deterministic conditional follow-up question
    fireEvent.press(screen.getByText("نمی‌دانم"));
    expect(await screen.findByText("توضیح بیشتر درباره عدم اطمینان")).toBeTruthy();

    fireEvent.press(screen.getByText("تایید صحت اطلاعات پیش از ارسال (کلیک کنید)"));
    fireEvent.press(screen.getByText("ثبت رضایت آگاهانه ارسال به متخصص (کلیک کنید)"));
    fireEvent.press(screen.getByTestId("intake-submit-session-btn"));
    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith(
        "/intake/sessions/sess-123/submit",
        { confirm_accuracy: true, consent_granted: true },
        expect.objectContaining({ headers: expect.objectContaining({ "Idempotency-Key": expect.any(String) }) }),
      ),
    );
    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith(Routes.Consultation.CaseDetail, {
        caseId: "case-999",
      }),
    );
  });

  it("lets patient approve canonical data_types requests and immediately revoke active grants", async () => {
    mockGet.mockResolvedValue({
      data: {
        case_id: "case-999",
        requests: [
          {
            request_id: "req-1",
            status: "PENDING",
            requested_data_types: ["MEDICATION_ADHERENCE"],
            purpose_code: "MEDICATION_SAFETY_REVIEW",
            purpose_description: "بررسی پایبندی دارویی",
            requested_duration_hours: 24,
          },
        ],
        grants: [
          {
            grant_id: "grant-1",
            status: "ACTIVE",
            allowed_data_types: ["MEDICATION_ADHERENCE"],
          },
        ],
      },
    });
    mockPost.mockResolvedValue({ data: { ok: true } });

    renderWithQuery(<CaseDataSharingSection caseId="case-999" isOnline />);
    fireEvent.press(await screen.findByTestId("approve-request-req-1"));
    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith(
        "/service-cases/case-999/data-sharing/requests/req-1/decide",
        expect.objectContaining({
          decision: "APPROVE",
          approved_data_types: ["MEDICATION_ADHERENCE"],
        }),
      ),
    );
    fireEvent.press(await screen.findByTestId("revoke-grant-grant-1"));
    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith(
        "/data-sharing/grants/grant-1/revoke",
        expect.any(Object),
      ),
    );
  });
});

describe("Phase 2.1 APP Completion & Clinical Integrity", () => {
  it("lists and resumes unfinished intake sessions from ConsultationHomeScreen", async () => {
    mockGet.mockImplementation(async (url: string) => {
      if (url === "/intake/sessions") {
        return {
          data: [
            {
              session_id: "sess-unfinished-1",
              status: "IN_PROGRESS",
              topic_name_fa: "بررسی تداخل دارویی",
              answered_count: 2,
              total_questions: 5,
              physical_country_code: "DE",
            },
          ],
        };
      }
      return { data: {} };
    });

    renderWithQuery(<ConsultationHomeScreen />);
    expect(await screen.findByTestId("home-unfinished-sessions")).toBeTruthy();
    expect(screen.getByText("بررسی تداخل دارویی")).toBeTruthy();
    fireEvent.press(screen.getByTestId("resume-session-sess-unfinished-1"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.Root.Consultation, {
      screen: Routes.Consultation.IntakeSession,
      params: { sessionId: "sess-unfinished-1" },
    });
  });

  it("loads manageable /intake/countries catalog and sends age_band when DOB is absent", async () => {
    mockGet.mockImplementation(async (url: string) => {
      if (url === "/intake/topics") {
        return { data: { topics: [], available_modalities: ["text_consultation"] } };
      }
      if (url === "/intake/countries") {
        return {
          data: [
            {
              country_code: "CA",
              name_fa: "کانادا",
              name_en: "Canada",
              service_allowed: true,
              requires_additional_notice: true,
              notice_fa: "مشاوره غیراورژانسی محدود به راهنمایی داروسازی",
              sort_order: 10,
              active: true,
            },
          ],
        };
      }
      return { data: [] };
    });
    mockPost.mockImplementation(async (url: string) => {
      if (url === "/intake/compatibility/check") {
        return { data: { compatible: true, blocked: false, safety_disposition: "CLEAR" } };
      }
      if (url === "/intake/wizard/start") {
        return { data: { session_id: "sess-ca-1", status: "IN_PROGRESS" } };
      }
      return { data: {} };
    });

    renderWithQuery(<IntakeWizardScreen />);
    fireEvent.press(screen.getByTestId("wizard-next-step-1"));
    fireEvent.press(await screen.findByTestId("age-band-40_64"));
    fireEvent.press(await screen.findByTestId("wizard-next-step-2"));
    fireEvent.press(await screen.findByTestId("wizard-safety-check-btn"));
    fireEvent.press(await screen.findByText("مرحله بعد: موقعیت مکانی و زبان"));

    fireEvent.press(await screen.findByText("کانادا (CA)"));
    expect(
      await screen.findByText("مشاوره غیراورژانسی محدود به راهنمایی داروسازی"),
    ).toBeTruthy();

    fireEvent.press(screen.getByText("مرحله بعد: مرور خلاصه و شروع شرح‌حال"));
    fireEvent.press(screen.getByTestId("wizard-start-session-btn"));
    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith(
        "/intake/wizard/start",
        expect.objectContaining({
          physical_country_code: "CA",
          age_band: "40_64",
        }),
        expect.any(Object),
      ),
    );
  });

  it("handles INVALIDATED answers with reconfirmation and links guided document upload to question/session", async () => {
    mockGet.mockImplementation(async (url: string) => {
      if (url === "/intake/sessions/sess-inv-1") {
        return {
          data: {
            session_id: "sess-inv-1",
            case_id: "case-draft-1",
            items: [
              {
                question_id: "q-meds",
                question_key: "med_doc_q",
                version: 1,
                label_fa: "آپلود مدرک آزمایش",
                question_type: "SHORT_TEXT",
                sort_order: 1,
                required: false,
                validation_rules: { document_type: "lab_report" },
                special_options: {},
              },
            ],
            answers: [
              {
                question_id: "q-meds",
                answer_status: "INVALIDATED",
                prior_value: "CBC normal",
                invalidated_by_question_key: "has_lab",
              },
            ],
            evaluation: {
              document_requirements: [{ document_type: "lab_report", required: true }],
            },
          },
        };
      }
      if (url === "/intake/sessions/sess-inv-1/attachments") {
        return { data: [] };
      }
      return { data: {} };
    });
    mockPost.mockResolvedValue({ data: { attachment_id: "att-1" } });

    renderWithQuery(<DynamicIntakeSessionScreen route={{ params: { sessionId: "sess-inv-1" } }} />);
    expect(await screen.findByTestId("invalidated-banner-med_doc_q")).toBeTruthy();
    expect(screen.getByTestId("session-invalidated-warning")).toBeTruthy();

    // Guided document upload linked to questionId + sessionId
    expect(screen.getByTestId("guided-document-requirements")).toBeTruthy();
    fireEvent.press(screen.getByTestId("doc-requirement-chip-lab_report"));
    fireEvent.changeText(screen.getByTestId("attachment-filename-input"), "cbc.pdf");
    fireEvent.changeText(screen.getByTestId("attachment-base64-input"), "JVBERi0xLjQ=");
    fireEvent.press(screen.getByTestId("upload-attachment-submit-btn"));
    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith(
        "/intake/sessions/sess-inv-1/attachments",
        expect.objectContaining({
          fileName: "cbc.pdf",
          declaredMimeType: "application/pdf",
          questionId: "q-meds",
          documentType: "lab_report",
        }),
        expect.any(Object),
      ),
    );

    // Reconfirming prior value clears the invalidated block
    fireEvent.press(screen.getByTestId("reconfirm-btn-med_doc_q"));
    await waitFor(() => expect(screen.queryByTestId("session-invalidated-warning")).toBeNull());
  });

  it("displays exact requested data time range in CaseDataSharingSection", async () => {
    mockGet.mockResolvedValue({
      data: {
        case_id: "case-time-1",
        requests: [
          {
            request_id: "req-time-1",
            status: "PENDING",
            requested_data_types: ["LAB_RESULTS"],
            purpose_code: "CLINICAL_CONTEXT",
            requested_duration_hours: 48,
            time_range_from: "2026-01-01T00:00:00Z",
            time_range_to: "2026-11-01T00:00:00Z",
          },
        ],
        grants: [],
      },
    });

    renderWithQuery(<CaseDataSharingSection caseId="case-time-1" isOnline />);
    expect(await screen.findByText(/بازه زمانی داده‌ها: از/)).toBeTruthy();
  });
});

describe("Phase 2.2 New Question Types & Native expo-document-picker", () => {
  it("renders DATETIME, DURATION, and FILE_DOCUMENT_REFERENCE controls and uploads via expo-document-picker", async () => {
    mockGetDocumentAsync.mockResolvedValue({
      canceled: false,
      assets: [
        {
          name: "native-ecg.pdf",
          mimeType: "application/pdf",
          uri: "file:///tmp/native-ecg.pdf",
          base64: "JVBERi0xLjQK",
          lastModified: 1700000000000,
        },
      ],
    });
    mockGet.mockImplementation(async (url: string) => {
      if (url === "/intake/sessions/sess-p22") {
        return {
          data: {
            session_id: "sess-p22",
            case_id: "case-p22",
            items: [
              {
                question_id: "q-dt",
                question_key: "symptom_onset_dt",
                version: 1,
                label_fa: "زمان دقیق شروع علامت",
                question_type: "DATETIME",
                sort_order: 1,
                required: true,
                special_options: {},
              },
              {
                question_id: "q-dur",
                question_key: "symptom_duration",
                version: 1,
                label_fa: "مدت زمان تداوم",
                question_type: "DURATION",
                sort_order: 2,
                required: true,
                special_options: {},
              },
              {
                question_id: "q-file",
                question_key: "ecg_file_ref",
                version: 1,
                label_fa: "مدرک نوار قلب",
                question_type: "FILE_DOCUMENT_REFERENCE",
                sort_order: 3,
                required: false,
                validation_rules: { document_type: "lab_report" },
                special_options: {},
              },
            ],
            answers: [],
            attachments: [],
          },
        };
      }
      if (url === "/intake/sessions/sess-p22/attachments") {
        return { data: [] };
      }
      return { data: {} };
    });
    mockPost.mockResolvedValue({
      data: {
        attachment_id: "att-native-1",
        file_name: "native-ecg.pdf",
        scan_state: "clean",
      },
    });
    mockPut.mockResolvedValue({ data: { ok: true } });

    renderWithQuery(
      <DynamicIntakeSessionScreen route={{ params: { sessionId: "sess-p22" } }} />,
    );

    // 1. DATETIME quick-fill or input
    fireEvent.changeText(
      await screen.findByTestId("datetime-input-symptom_onset_dt"),
      "2026-11-09T10:15:00Z",
    );

    // 2. DURATION value + unit chip
    fireEvent.changeText(
      screen.getByTestId("duration-value-input-symptom_duration"),
      "3",
    );
    fireEvent.press(screen.getByTestId("duration-unit-symptom_duration-d"));

    // 3. FILE_DOCUMENT_REFERENCE focus upload & native DocumentPicker upload auto-binds question
    fireEvent.press(screen.getByTestId("file-ref-focus-upload-ecg_file_ref"));
    fireEvent.press(screen.getByTestId("pick-device-attachment-btn"));

    await waitFor(() =>
      expect(mockGetDocumentAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          multiple: false,
          copyToCacheDirectory: true,
        }),
      ),
    );
    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith(
        "/intake/sessions/sess-p22/attachments",
        expect.objectContaining({
          fileName: "native-ecg.pdf",
          declaredMimeType: "application/pdf",
          contentBase64: "JVBERi0xLjQK",
          questionId: "q-file",
          documentType: "lab_report",
        }),
        expect.any(Object),
      ),
    );

    fireEvent.press(screen.getByTestId("intake-save-answers-btn"));
    await waitFor(() =>
      expect(mockPut).toHaveBeenCalledWith(
        "/intake/sessions/sess-p22/answers",
        {
          answers: expect.arrayContaining([
            expect.objectContaining({
              question_id: "q-dt",
              answer_status: "ANSWERED",
              value: "2026-11-09T10:15:00Z",
            }),
            expect.objectContaining({
              question_id: "q-dur",
              answer_status: "ANSWERED",
              value: { value: 3, unit: "d" },
            }),
            expect.objectContaining({
              question_id: "q-file",
              answer_status: "ANSWERED",
              value: expect.objectContaining({
                attachment_id: "att-native-1",
                file_name: "native-ecg.pdf",
              }),
            }),
          ]),
        },
        expect.any(Object),
      ),
    );
  });
});
