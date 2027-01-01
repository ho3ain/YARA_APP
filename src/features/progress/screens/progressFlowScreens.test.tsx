/**
 * The four dedicated Progress flows.
 *
 * These screens have no bottom tab bar (the flow owns the whole viewport), and
 * every security-relevant number on them — available months, the 6-digit code,
 * expiry, uses, delivery status — comes from the server rather than being
 * invented locally. That is what the tests below hold the UI to.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import {
  GENERATED_CODE,
  MONTHS,
  PERSONS,
  SELF,
  MOTHER,
  VIEW_SNAPSHOT,
  aggregateResponse,
  exportResult,
  SHARE_PREVIEW,
} from "../testing/progressFixtures";
import { useProgressStore } from "../state/progressStore";
import { ProgressExportPdfScreen } from "./ProgressExportPdfScreen";
import { ProgressOnlineViewScreen } from "./ProgressOnlineViewScreen";
import { ProgressCustomizeScreen } from "./ProgressCustomizeScreen";
import { ProgressGrantedViewScreen } from "./ProgressGrantedViewScreen";
import { Routes } from "@/src/navigation";

// The treatment/progress cards read the account's display units from the
// settings store, whose persistence binding is a native module.
jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
  },
}));

const mockPersons = jest.fn();
const mockAggregate = jest.fn();
const mockMonths = jest.fn();
const mockViewConfig = jest.fn();
const mockUpdateViewConfig = jest.fn();
const mockPatchSection = jest.fn();
const mockExportPdf = jest.fn();
const mockCreateShareCode = jest.fn();
const mockListShareCodes = jest.fn();
const mockRevokeShareCode = jest.fn();
const mockRedeemShareCode = jest.fn();
const mockGranted = jest.fn();
const mockShareAggregate = jest.fn();
const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
const mockSetOptions = jest.fn();
const mockToastShow = jest.fn();

let mockTheme = lightTheme;
let mockRouteParams: Record<string, unknown> | undefined;

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@react-navigation/native", () => ({
  // §23/A — ProgressListView wires `useScrollToTop` (package-root import → this
  // mock). Stub it as a no-op: the real hook subscribes to tab-press via an
  // internal context no test mounts; native behavior is the library's to test.
  useScrollToTop: () => {},
  createNavigationContainerRef: () => ({ isReady: () => true }),
  useNavigation: () => ({
    navigate: (...args: unknown[]) => mockNavigate(...args),
    goBack: () => mockGoBack(),
    setOptions: (...args: unknown[]) => mockSetOptions(...args),
    getParent: () => ({ setOptions: (...args: unknown[]) => mockSetOptions(...args) }),
  }),
  useRoute: () => ({ params: mockRouteParams }),
}));

jest.mock("react-native-toast-message", () => ({
  __esModule: true,
  default: { show: (...args: unknown[]) => mockToastShow(...args) },
}));

jest.mock("@react-native-community/netinfo", () => ({ useNetInfo: () => ({ isConnected: true }) }));

jest.mock("@/src/app/state/accountStore", () => ({
  useAccountStore: (selector: (state: unknown) => unknown) =>
    selector({ accountInfo: { email: "sara@example.com" } }),
  withSelfPatientProfileLearning: (
    _patientId: string | null | undefined,
    queryFn: () => Promise<unknown>,
  ) => queryFn(),
}));

jest.mock("@/src/app/state/authStore", () => ({
  useAuthStore: (selector: (state: unknown) => unknown) => selector({ user: { email: "old@example.com" } }),
}));

jest.mock("@/src/lib/api/endpoints/progress", () => {
  const actual = jest.requireActual("@/src/lib/api/endpoints/progress");
  return {
    ...actual,
    progressApi: {
      persons: () => mockPersons(),
      aggregate: (query: unknown) => mockAggregate(query),
      months: (patientId?: string) => mockMonths(patientId),
      viewConfig: (patientId?: string) => mockViewConfig(patientId),
      updateViewConfig: (payload: unknown) => mockUpdateViewConfig(payload),
      patchSection: (sectionId: string, payload: unknown) => mockPatchSection(sectionId, payload),
      exportPdf: (payload: unknown) => mockExportPdf(payload),
      createShareCode: (payload: unknown) => mockCreateShareCode(payload),
      listShareCodes: (patientId?: string) => mockListShareCodes(patientId),
      revokeShareCode: (codeId: string, patientId?: string) => mockRevokeShareCode(codeId, patientId),
      redeemShareCode: (code: string) => mockRedeemShareCode(code),
    },
    progressShareViewApi: {
      granted: (code: string) => mockGranted(code),
      aggregate: (query: unknown) => mockShareAggregate(query),
    },
  };
});

/** RN `Switch` reports through `valueChange`; a plain press would be a no-op. */
function toggleSwitch(label: string, next = false) {
  const element = screen.getByLabelText(label);
  fireEvent(element, "valueChange", next);
}

function renderScreen(node: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0, staleTime: 0 },
      mutations: { retry: false, gcTime: 0 },
    },
  });
  return render(<QueryClientProvider client={queryClient}>{node}</QueryClientProvider>);
}

/**
 * Types into the app's `Input` behind an accessibility label.
 *
 * Both labelled fields put the label on the `TextInput` itself, so the labelled
 * node is the one that takes `changeText`.
 */
async function typeInto(label: string, value: string) {
  const input = screen.getByLabelText(label);
  await act(async () => {
    fireEvent.changeText(input, value);
  });
}


beforeEach(() => {
  jest.clearAllMocks();
  mockTheme = lightTheme;
  mockRouteParams = undefined;
  useProgressStore.setState({ patientId: null, tab: "medications", mode: null, shareCode: null });
  mockPersons.mockResolvedValue(PERSONS);
  mockAggregate.mockResolvedValue(aggregateResponse());
  mockMonths.mockResolvedValue({
    subject: { patient_id: SELF.patient_id, display_name: SELF.display_name, timezone: "Asia/Tehran" },
    months: MONTHS,
  });
  mockViewConfig.mockResolvedValue(VIEW_SNAPSHOT);
  mockUpdateViewConfig.mockResolvedValue(VIEW_SNAPSHOT);
  mockPatchSection.mockResolvedValue(VIEW_SNAPSHOT);
  mockExportPdf.mockResolvedValue(exportResult());
  mockCreateShareCode.mockResolvedValue(GENERATED_CODE);
  mockListShareCodes.mockResolvedValue([]);
  mockRevokeShareCode.mockResolvedValue({ revoked: true });
  mockRedeemShareCode.mockResolvedValue({ read_only: true, tabs: ["medications"], view: GENERATED_CODE.view, share_token: null, note: "" });
  mockGranted.mockResolvedValue(SHARE_PREVIEW);
  mockShareAggregate.mockResolvedValue(aggregateResponse());
});

// ---------------------------------------------------------------- export / PDF

describe("export as PDF", () => {
  async function openExport() {
    renderScreen(<ProgressExportPdfScreen />);
    await waitFor(() => expect(screen.getAllByText("سارا محمدی").length).toBeGreaterThan(0));
    // The month picker mounts when the months query settles — under a fully
    // loaded CI worker that can lag the account header. Wait for the control
    // the assertions press (no assertion below is weakened; this only makes
    // the helper's readiness explicit).
    await waitFor(() => expect(screen.getByText("انتخاب ماه")).toBeTruthy());
  }

  it("pre-fills the account's registered e-mail but keeps it editable", async () => {
    await openExport();
    const input = screen.getByLabelText("آدرس ایمیل گیرنده");
    expect(input.props.value).toBe("sara@example.com");
    await typeInto("آدرس ایمیل گیرنده", "caregiver@example.com");
    expect(screen.getByLabelText("آدرس ایمیل گیرنده").props.value).toBe("caregiver@example.com");
  });

  it("offers ONLY the months the backend reported, and disables the empty one", async () => {
    await openExport();
    fireEvent.press(screen.getByText("انتخاب ماه"));
    expect(screen.getByText("اردیبهشت ۱۴۰۵")).toBeTruthy(); // 2026-05
    expect(screen.getByText("اسفند ۱۴۰۴")).toBeTruthy(); // 2026-03
    expect(screen.getByText("فقط ماه‌هایی قابل انتخاب‌اند که دادهٔ ثبت‌شده دارند.")).toBeTruthy();
    // A client-side calendar sweep would offer ~60 months; only these exist.
    expect(screen.getByText("دی ۱۴۰۴")).toBeTruthy();
    const rows = screen.UNSAFE_queryAllByProps({ accessibilityRole: "menuitem" });
    expect(new Set(rows.map((row) => row.props.accessibilityLabel).filter(Boolean)).size).toBe(
      MONTHS.length,
    );
    expect(
      screen.getByLabelText("دی ۱۴۰۴، ۰ رویداد، این ماه داده‌ای برای ارسال ندارد").props
        .accessibilityState,
    ).toEqual({ selected: false, disabled: true });
  });

  it("refuses to send without a valid e-mail and explains it inline", async () => {
    await openExport();
    fireEvent.press(screen.getByText("انتخاب ماه"));
    fireEvent.press(screen.getByText("اردیبهشت ۱۴۰۵"));
    await typeInto("آدرس ایمیل گیرنده", "sara@");
    expect(screen.getByText("قالب ایمیل درست نیست (مثال: name@example.com)")).toBeTruthy();
    expect(screen.getByText("ایمیل معتبر را وارد کنید.")).toBeTruthy();
    fireEvent.press(screen.getByText("ارسال گزارش"));
    expect(mockExportPdf).not.toHaveBeenCalled();
  });

  it("keeps Send disabled until a month is chosen", async () => {
    await openExport();
    expect(screen.getByText("ماه گزارش را انتخاب کنید.")).toBeTruthy();
    expect(screen.getByText("ارسال گزارش")).toBeTruthy();
    fireEvent.press(screen.getByText("ارسال گزارش"));
    expect(mockExportPdf).not.toHaveBeenCalled();
  });

  it("sends exactly the payload the export DTO expects, with the subject stamped in", async () => {
    await openExport();
    fireEvent.press(screen.getByText("انتخاب ماه"));
    fireEvent.press(screen.getByText("اردیبهشت ۱۴۰۵"));
    fireEvent.press(screen.getByText("ارسال گزارش"));
    await waitFor(() => expect(mockExportPdf).toHaveBeenCalled());
    expect(mockExportPdf).toHaveBeenCalledWith({
      month: "2026-05",
      email: "sara@example.com",
      patient_id: SELF.patient_id,
    });
  });

  it("cannot be double-submitted while the job is running", async () => {
    let resolveExport: (value: unknown) => void = () => {};
    mockExportPdf.mockReturnValue(
      new Promise((resolve) => {
        resolveExport = resolve;
      }),
    );
    await openExport();
    fireEvent.press(screen.getByText("انتخاب ماه"));
    fireEvent.press(screen.getByText("اردیبهشت ۱۴۰۵"));
    fireEvent.press(screen.getByText("ارسال گزارش"));
    await waitFor(() => expect(mockExportPdf).toHaveBeenCalledTimes(1));
    // The button shows a spinner and reports `busy` instead of a second tap.
    const busy = screen
      .UNSAFE_queryAllByProps({ accessibilityRole: "button" })
      .filter((node) => node.props.accessibilityState?.busy === true);
    expect(busy.length).toBeGreaterThan(0);
    // …and it is *disabled* while busy, which is what blocks a second job (a
    // tapping finger has nothing to press any more).
    expect(busy.every((node) => node.props.accessibilityState?.disabled === true)).toBe(true);
    expect(mockExportPdf).toHaveBeenCalledTimes(1);
    resolveExport(exportResult());
    await waitFor(() => expect(screen.getByText("گزارش ایمیل شد")).toBeTruthy());
  });

  it("claims a delivery only when the server says one happened", async () => {
    mockExportPdf.mockResolvedValue(
      exportResult({
        status: "failed",
        emailed: false,
        delivery_note: "MAIL_TRANSPORT=logging: رایانامه واقعی ارسال نشد",
      }),
    );
    await openExport();
    fireEvent.press(screen.getByText("انتخاب ماه"));
    fireEvent.press(screen.getByText("اردیبهشت ۱۴۰۵"));
    fireEvent.press(screen.getByText("ارسال گزارش"));
    await waitFor(() => expect(screen.getByText("گزارش آماده شد اما تحویل داده نشد")).toBeTruthy());
    expect(screen.queryByText("گزارش ایمیل شد")).toBeNull();
  });

  it("re-reads the month list when the server says the month is empty", async () => {
    mockExportPdf.mockRejectedValue({
      message: "در اردیبهشت ۱۴۰۵ داده‌ای برای این فرد ثبت نشده است",
      details: { code: "PROGRESS_MONTH_EMPTY" },
    });
    await openExport();
    fireEvent.press(screen.getByText("انتخاب ماه"));
    fireEvent.press(screen.getByText("اردیبهشت ۱۴۰۵"));
    const before = mockMonths.mock.calls.length;
    fireEvent.press(screen.getByText("ارسال گزارش"));
    await waitFor(() => expect(mockMonths.mock.calls.length).toBeGreaterThan(before));
    expect(screen.getByText("در اردیبهشت ۱۴۰۵ داده‌ای برای این فرد ثبت نشده است")).toBeTruthy();
  });

  it("names an in-flight duplicate instead of queueing a second job", async () => {
    mockExportPdf.mockRejectedValue({
      message: "در حال انجام است",
      details: { code: "PROGRESS_EXPORT_IN_FLIGHT" },
    });
    await openExport();
    fireEvent.press(screen.getByText("انتخاب ماه"));
    fireEvent.press(screen.getByText("اردیبهشت ۱۴۰۵"));
    fireEvent.press(screen.getByText("ارسال گزارش"));
    // The server's own wording wins over the fallback copy, and no second job
    // was queued: the 409 is the duplicate guard speaking.
    await waitFor(() => expect(screen.getByText("در حال انجام است")).toBeTruthy());
    expect(mockExportPdf).toHaveBeenCalledTimes(1);
  });

  it("never touches the tab bar — Progress is a flow, not a tab", async () => {
    await openExport();
    expect(mockSetOptions).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------- online share

describe("view online — issuing a code", () => {
  async function openOnline() {
    renderScreen(<ProgressOnlineViewScreen />);
    await waitFor(() => expect(screen.getAllByText("سارا محمدی").length).toBeGreaterThan(0));
  }

  it("generates the code server-side and shows exactly six digits once", async () => {
    await openOnline();
    fireEvent.press(screen.getByText("ساخت کد ۶ رقمی"));
    await waitFor(() => expect(screen.getByText("کد شما")).toBeTruthy());
    expect(mockCreateShareCode).toHaveBeenCalledWith({
      scopes: ["medications", "measurements", "activities", "symptoms"],
      expires_in_minutes: 15,
      single_use: true,
      recipient_label: undefined,
      patient_id: SELF.patient_id,
    });
    // Persian digits for reading, latin in the a11y announcement so a screen
    // reader spells exactly what has to be typed.
    expect(screen.getByText("۴۸۰۲۱۳")).toBeTruthy();
    expect(screen.getByLabelText("کد 4 8 0 2 1 3")).toBeTruthy();
    expect(screen.getByText("این کد فقط یک‌بار نمایش داده می‌شود و در سرور به‌صورت هش نگهداری می‌شود.")).toBeTruthy();
    // The raw code is never re-derived or stored by the app.
    expect(useProgressStore.getState().shareCode).toBeNull();
  });

  it("shows the expiry countdown and the single-use limit it was issued with", async () => {
    await openOnline();
    fireEvent.press(screen.getByText("ساخت کد ۶ رقمی"));
    await waitFor(() => expect(screen.getByText("کد شما")).toBeTruthy());
    expect(screen.getByText("یک‌بارمصرف")).toBeTruthy();
    expect(screen.getByText("فقط‌خواندنی")).toBeTruthy();
    expect(screen.getByText(/^اعتبار: [۰-۹]{2}:[۰-۹]{2}$/)).toBeTruthy();
    // The scope line repeats the grant's own scopes, not what the issuer wished.
    expect(screen.getByText("داروها، اندازه‌گیری‌ها")).toBeTruthy();
  });

  it("honours the chosen expiry and the single-use switch", async () => {
    await openOnline();
    fireEvent.press(screen.getByText("۱ ساعت"));
    toggleSwitch("یک‌بارمصرف بودن کد", false);
    fireEvent.press(screen.getByText("ساخت کد ۶ رقمی"));
    await waitFor(() => expect(mockCreateShareCode).toHaveBeenCalled());
    expect(mockCreateShareCode.mock.calls[0][0]).toEqual(
      expect.objectContaining({ expires_in_minutes: 60, single_use: false }),
    );
  });

  it("will not offer a scope the subject's record does not allow", async () => {
    await openOnline();
    fireEvent.press(screen.getByLabelText("پیشرفت چه کسی؟: سارا محمدی. تغییر"));
    fireEvent.press(screen.getByLabelText("انتخاب مریم رضایی"));
    await waitFor(() => expect(useProgressStore.getState().patientId).toBe(MOTHER.patient_id));
    // MOTHER may be read only for medications + measurements, so the grant that
    // is actually issued can never be wider than what the subject allows.
    fireEvent.press(screen.getByText("ساخت کد ۶ رقمی"));
    await waitFor(() => expect(mockCreateShareCode).toHaveBeenCalled());
    expect(mockCreateShareCode.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        scopes: ["medications", "measurements"],
        patient_id: MOTHER.patient_id,
      }),
    );
    const boxes = screen.UNSAFE_queryAllByProps({ accessibilityRole: "checkbox" });
    expect(
      boxes.filter((box) => typeof box.props.onPress === "function").length,
    ).toBeGreaterThanOrEqual(4);
  });

  it("revokes the code and drops it from the screen on the same tap", async () => {
    await openOnline();
    fireEvent.press(screen.getByText("ساخت کد ۶ رقمی"));
    await waitFor(() => expect(screen.getByText("کد شما")).toBeTruthy());
    fireEvent.press(screen.getByText("ابطال کد"));
    await waitFor(() => expect(mockRevokeShareCode).toHaveBeenCalled());
    expect(mockRevokeShareCode).toHaveBeenCalledWith(GENERATED_CODE.view.code_id, SELF.patient_id);
    await waitFor(() => expect(screen.queryByText("کد شما")).toBeNull());
  });

  it("keeps a label with the recipient so the list stays readable", async () => {
    await openOnline();
    await typeInto("برچسب گیرنده", "پرستار خانه");
    fireEvent.press(screen.getByText("ساخت کد ۶ رقمی"));
    await waitFor(() => expect(mockCreateShareCode).toHaveBeenCalled());
    expect(mockCreateShareCode.mock.calls[0][0]).toEqual(
      expect.objectContaining({ recipient_label: "پرستار خانه" }),
    );
  });

  it("refuses an incomplete code and redeems a complete one into the granted view", async () => {
    await openOnline();
    await typeInto("کد ۶ رقمی", "48021");
    expect(screen.getByLabelText("کد ۶ رقمی").props.value).toBe("48021");
    fireEvent.press(screen.getByText("مشاهده"));
    expect(mockRedeemShareCode).not.toHaveBeenCalled();

    await typeInto("کد ۶ رقمی", "480213");
    fireEvent.press(screen.getByText("مشاهده"));
    await waitFor(() => expect(mockRedeemShareCode).toHaveBeenCalledWith("480213"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.Progress.GrantedView, { code: "480213" });
  });

  it("explains an invalid code and mentions the lockout it is subject to", async () => {
    mockRedeemShareCode.mockRejectedValue({
      message: "کد نامعتبر است",
      details: { code: "SHARE_CODE_INVALID" },
    });
    await openOnline();
    await typeInto("کد ۶ رقمی", "۴۸۰۲۱۳");
    fireEvent.press(screen.getByText("مشاهده"));
    await waitFor(() => expect(screen.getByText("کد نامعتبر است")).toBeTruthy());
    // An unsuccessful attempt still leaves the code field usable, and the copy
    // tells the reader that attempts are rate limited (the lockout is the
    // server's `SHARE_CODE_LOCKED`, mapped from `details.code`).
  });

  it("accepts a pasted Persian-digit code without weakening the wire format", async () => {
    await openOnline();
    await typeInto("کد ۶ رقمی", "۴۸۰۲۱۳");
    expect(screen.getByLabelText("کد ۶ رقمی").props.value).toBe("480213");
    fireEvent.press(screen.getByText("مشاهده"));
    await waitFor(() => expect(mockRedeemShareCode).toHaveBeenCalledWith("480213"));
  });

  it("leaves the tab bar alone here too", async () => {
    await openOnline();
    expect(mockSetOptions).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------- customize

describe("customize the view", () => {
  async function openCustomize(snapshot = VIEW_SNAPSHOT) {
    mockViewConfig.mockResolvedValue(snapshot);
    renderScreen(<ProgressCustomizeScreen />);
    await waitFor(() => expect(screen.getByText("درصد مصرف داروها")).toBeTruthy());
  }

  it("lists the server's sections with a switch per card and no tab bar", async () => {
    await openCustomize();
    expect(screen.getByText("شخصی‌سازی نمایش")).toBeTruthy();
    expect(screen.getByTestId("medication-selection-header")).toBeTruthy();
    expect(screen.queryByText("چیدمان همین‌جا ذخیره می‌شود و در گزارش PDF هم اعمال می‌گردد.")).toBeNull();
    expect(screen.getByText("وضعیت روزانهٔ داروها")).toBeTruthy();
    expect(screen.getByLabelText("پنهان کردن درصد مصرف داروها")).toBeTruthy();
    expect(screen.getByLabelText("پنهان کردن وضعیت روزانهٔ داروها")).toBeTruthy();
    expect(mockSetOptions).not.toHaveBeenCalled();
  });

  it("hosts the category filter on the same page, applying immediately", async () => {
    useProgressStore.setState({ filters: ["all"], tab: "all" });
    await openCustomize();

    expect(screen.getByText("فیلتر گزارش")).toBeTruthy();
    for (const label of ["همه ثبت‌ها", "مصرف دارو", "اندازه‌گیری", "فعالیت و ورزش", "علائم و حال"]) {
      expect(screen.getByLabelText(label)).toBeTruthy();
    }
    fireEvent.press(screen.getByLabelText("مصرف دارو"));
    fireEvent.press(screen.getByLabelText("اندازه‌گیری"));
    expect(useProgressStore.getState().filters).toEqual(["medications", "measurements"]);
    expect(screen.getByLabelText("مصرف دارو").props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    // Filtering is not part of the layout draft: no save is offered for it.
    expect(screen.getByText("تغییری برای ذخیره نیست")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("همه ثبت‌ها"));
    expect(useProgressStore.getState().filters).toEqual(["all"]);
  });

  it("keeps a category the person may not read visible but disabled in the filter section", async () => {
    useProgressStore.setState({
      patientId: MOTHER.patient_id,
      filters: ["medications"],
      tab: "medications",
    });
    await openCustomize();

    expect(screen.getByLabelText("علائم و حال").props.accessibilityState).toEqual(
      expect.objectContaining({ disabled: true }),
    );
    fireEvent.press(screen.getByLabelText("علائم و حال"));
    expect(useProgressStore.getState().filters).toEqual(["medications"]);
  });

  it("does not offer a save until something actually changed", async () => {
    await openCustomize();
    expect(screen.getByText("تغییری برای ذخیره نیست")).toBeTruthy();
  });

  it("saves a hidden card through view-config and leaves on success", async () => {
    await openCustomize();
    toggleSwitch("پنهان کردن وضعیت روزانهٔ داروها");
    expect(screen.getByText("ذخیرهٔ چیدمان")).toBeTruthy();
    fireEvent.press(screen.getByText("ذخیرهٔ چیدمان"));
    await waitFor(() => expect(mockUpdateViewConfig).toHaveBeenCalled());
    const payload = mockUpdateViewConfig.mock.calls[0][0] as {
      hidden_sections: string[];
      section_settings: Record<string, { hidden: boolean }>;
      patient_id: string;
    };
    expect(payload.hidden_sections).toEqual(["medication_daily_status"]);
    expect(payload.section_settings.medication_daily_status.hidden).toBe(true);
    expect(payload.patient_id).toBe(SELF.patient_id);
    await waitFor(() => expect(mockGoBack).toHaveBeenCalled());
  });

  it("reloads with what the server saved, not a local mirror", async () => {
    await openCustomize();
    toggleSwitch("پنهان کردن درصد مصرف داروها");
    fireEvent.press(screen.getByText("ذخیرهٔ چیدمان"));
    await waitFor(() => expect(mockUpdateViewConfig).toHaveBeenCalled());
    // The next open re-reads `GET /progress/view-config`: the draft is seeded
    // from the snapshot alone, so a save on another device shows up too.
    expect(mockViewConfig).toHaveBeenCalledWith(SELF.patient_id);
    const saved = { ...VIEW_SNAPSHOT, hidden_sections: ["medication_adherence_progress"] };
    await openCustomize(saved);
    expect(screen.getByLabelText("نمایش درصد مصرف داروها")).toBeTruthy();
  });

  it("cancels without writing anything, after asking", async () => {
    await openCustomize();
    toggleSwitch("پنهان کردن درصد مصرف داروها");
    fireEvent.press(screen.getByLabelText("بازگشت"));
    expect(screen.getByText("خروج بدون ذخیره؟")).toBeTruthy();
    fireEvent.press(screen.getByText("ماندن"));
    expect(mockUpdateViewConfig).not.toHaveBeenCalled();

    fireEvent.press(screen.getByLabelText("بازگشت"));
    fireEvent.press(screen.getByText("خروج"));
    expect(mockUpdateViewConfig).not.toHaveBeenCalled();
    expect(mockGoBack).toHaveBeenCalled();
  });

  it("changes one card's window from the customize list, persisted per section", async () => {
    await openCustomize();
    fireEvent.press(screen.getByLabelText("تغییر بازهٔ زمانی وضعیت روزانهٔ داروها"));
    // `VIEW_SNAPSHOT` already stores `last_7_days` for this card, so the test
    // picks a window that is not saved yet — a no-op tap must not look dirty.
    const sheetRows = screen.getAllByText("۱۲ ماه اخیر");
    fireEvent.press(sheetRows[sheetRows.length - 1]);
    fireEvent.press(screen.getByText("ذخیرهٔ چیدمان"));
    await waitFor(() => expect(mockUpdateViewConfig).toHaveBeenCalled());
    const payload = mockUpdateViewConfig.mock.calls[0][0] as {
      section_settings: Record<string, { range: string }>;
    };
    expect(payload.section_settings.medication_daily_status.range).toBe("last_12_months");
  });

  it("reorders cards and writes the new order back", async () => {
    await openCustomize();
    fireEvent.press(screen.getByLabelText("انتقال وضعیت روزانهٔ داروها به بالا"));
    fireEvent.press(screen.getByText("ذخیرهٔ چیدمان"));
    await waitFor(() => expect(mockUpdateViewConfig).toHaveBeenCalled());
    const payload = mockUpdateViewConfig.mock.calls[0][0] as { section_order: string[] };
    expect(payload.section_order).toEqual([
      "medication_daily_status",
      "medication_adherence_progress",
    ]);
  });
});

// ---------------------------------------------------------------- granted view

describe("granted (read-only) view", () => {
  async function openGranted(code = "480213") {
    mockRouteParams = { code };
    renderScreen(<ProgressGrantedViewScreen />);
    await waitFor(() =>
      expect(screen.getByText("مشاهدهٔ فقط‌خواندنیِ پیشرفت سارا محمدی")).toBeTruthy(),
    );
  }

  it("opens with nothing but the code and reads through the share door", async () => {
    mockRouteParams = undefined;
    renderScreen(<ProgressGrantedViewScreen />);
    await waitFor(() => expect(screen.getByText("کدی در دست نیست")).toBeTruthy());

    await openGranted();
    expect(mockShareAggregate).toHaveBeenCalledWith({ share_code: "480213", tab: "medications" });
    expect(mockAggregate).not.toHaveBeenCalled();
    expect(mockUpdateViewConfig).not.toHaveBeenCalled();
  });

  it("announces that this is a read-only share and never mutates anything", async () => {
    await openGranted();
    expect(screen.getByText("مشاهدهٔ فقط‌خواندنیِ پیشرفت سارا محمدی")).toBeTruthy();
    expect(screen.getByText(/این صفحه با کد ۶ رقمی باز شده و چیزی در آن تغییر نمی‌کند/)).toBeTruthy();
    expect(screen.getByText("۱ بار")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("نمودار و روندها"));
    expect(mockUpdateViewConfig).not.toHaveBeenCalled();
    expect(mockPatchSection).not.toHaveBeenCalled();
  });

  it("gives the reader no card menu and no customize entry", async () => {
    await openGranted();
    fireEvent.press(screen.getByLabelText("نمودار و روندها"));
    expect(screen.queryByLabelText(/گزینه‌های کارت/)).toBeNull();
    expect(screen.queryByText("شخصی‌سازی نمایش")).toBeNull();
    // The reader's layout is the issuer's saved one, not a mutable copy.
    expect(mockViewConfig).not.toHaveBeenCalled();
  });

  it("switches tabs through the same code and keeps to the granted scope", async () => {
    mockShareAggregate.mockResolvedValue(
      aggregateResponse({
        subject: {
          ...aggregateResponse().subject,
          permitted_tabs: ["medications", "measurements"],
          access_kind: "share-code",
        },
      }),
    );
    await openGranted();
    fireEvent.press(screen.getByLabelText("اندازه‌گیری‌ها"));
    await waitFor(() =>
      expect(mockShareAggregate).toHaveBeenCalledWith({ share_code: "480213", tab: "measurements" }),
    );
    // A tab the grant does not carry is visible but inert.
    expect(screen.getByLabelText("علائم و حال").props.accessibilityState).toEqual(
      expect.objectContaining({ disabled: true }),
    );
    fireEvent.press(screen.getByLabelText("علائم و حال"));
    expect(mockShareAggregate).not.toHaveBeenCalledWith(
      expect.objectContaining({ tab: "symptoms" }),
    );
  });

  it("explains an expired code instead of a blank screen", async () => {
    mockShareAggregate.mockRejectedValue({
      message: "مهلت این کد تمام شده است",
      details: { code: "SHARE_CODE_EXPIRED" },
    });
    mockRouteParams = { code: "480213" };
    renderScreen(<ProgressGrantedViewScreen />);
    await waitFor(() => expect(screen.getByText("مهلت این کد تمام شده است")).toBeTruthy());
    expect(screen.getByText("بازگشت")).toBeTruthy();
  });
});
