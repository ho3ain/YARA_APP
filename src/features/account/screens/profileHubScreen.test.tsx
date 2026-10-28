/**
 * The Profile hub, end to end.
 *
 * Only the transport is stubbed: the stores, the identity hook, the progress
 * summary hook, the layout query, the Pro slot and every card are the real ones.
 * That combination is what the section has to guarantee — a section that fails
 * must not take the hub down, the hub must not ask for anything the app already
 * has, and it must not print a number the backend did not send.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { useAccountStore } from "@/src/app/state/accountStore";
import { useAuthStore } from "@/src/app/state/authStore";
import { aggregateResponse } from "@/src/features/progress/testing/progressFixtures";
import { progressKeys } from "@/src/features/progress/hooks/useProgress";
import { useProgressStore } from "@/src/features/progress/state/progressStore";
import { PERSONS, SELF } from "@/src/features/progress/testing/progressFixtures";
import { useProStore } from "@/src/features/pro";
import { lightTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation";
import type { PatientProfileWithCompletion } from "../types/account.types";

import { ProfileHomeScreen } from "./ProfileHomeScreen";

const mockPersons = jest.fn();
const mockAggregate = jest.fn();
const mockWithCompletion = jest.fn();
const mockCaregiverMe = jest.fn();
const mockPatientMe = jest.fn();
const mockAccountMe = jest.fn();
/** `navigation.navigate` — the hub's own stack. */
const mockStackNavigate = jest.fn();
/** `navigationRef.navigate` — for the routes outside this stack. */
const mockRefNavigate = jest.fn();

// The screens read the palette through the app's own hook; the hub's styles are
// not what these tests are about, and mounting the theme provider would only
// make every assertion wait for a font load.
let mockTheme = lightTheme;

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@react-navigation/native", () => ({
  // `src/navigation/navigationRef.ts` builds a container ref at import time.
  createNavigationContainerRef: () => ({
    isReady: () => true,
    navigate: (...args: unknown[]) => mockRefNavigate(...args),
    getCurrentRoute: () => undefined,
    reset: () => {},
    addListener: () => () => {},
  }),
  useNavigation: () => ({
    navigate: (...args: unknown[]) => mockStackNavigate(...args),
    goBack: jest.fn(),
    setOptions: jest.fn(),
    // The hub is the tab root, so it does not offer a back button.
    getState: () => ({ index: 0 }),
  }),
}));

jest.mock("@/src/lib/api/endpoints/progress", () => {
  const actual = jest.requireActual("@/src/lib/api/endpoints/progress");
  return {
    ...actual,
    progressApi: {
      persons: () => mockPersons(),
      aggregate: (query: unknown) => mockAggregate(query),
      months: jest.fn(),
      viewConfig: jest.fn(),
      updateViewConfig: jest.fn(),
      patchSection: jest.fn(),
      exportPdf: jest.fn(),
      createShareCode: jest.fn(),
      listShareCodes: jest.fn(),
      revokeShareCode: jest.fn(),
      redeemShareCode: jest.fn(),
    },
    progressShareViewApi: { granted: jest.fn(), aggregate: jest.fn() },
  };
});

jest.mock("@/src/lib/api/endpoints", () => ({
  accountApi: {
    me: () => mockAccountMe(),
    updateOnboardingStatus: jest.fn(),
    logout: jest.fn(),
  },
  patientApi: {
    me: () => mockPatientMe(),
    meWithCompletion: () => mockWithCompletion(),
    create: jest.fn(),
    update: jest.fn(),
  },
  caregiverApi: {
    me: () => mockCaregiverMe(),
    update: jest.fn(),
  },
}));

function profileWithCompletion(
  overrides: Partial<PatientProfileWithCompletion> = {},
): PatientProfileWithCompletion {
  // Exactly the backend envelope: `GET /patient/profile/me/with-completion` →
  // `{ patient, profile_completion }`.
  return {
    patient: {
      patient_id: "p-1",
      user_id: "u-1",
      first_name: "سارا",
      last_name: "محمدی",
      nickname: "سارا",
      date_of_birth: "1990-05-20",
      gender: "female",
      profile_picture_url: undefined,
      avatar_color: undefined,
      avatar_icon: undefined,
      timezone: "Asia/Tehran",
      preferred_language: "fa",
      created_at: "2026-01-01T00:00:00.000Z",
    },
    profile_completion: { percentage: 100, missingFields: [], isComplete: true },
    ...overrides,
  };
}

function signIn(patient = true) {
  useAuthStore.setState({
    status: "authenticated",
    user: patient
      ? { user_id: "u-1", email: "sara@example.com", role: "patient" }
      : { user_id: "u-2", email: "max@example.com", role: "caregiver" },
  });
  useAccountStore.getState().clearAccount();
  useAccountStore.setState({
    accountInfo: patient
      ? { userId: "u-1", email: "sara@example.com", role: "patient" }
      : { userId: "u-2", email: "max@example.com", role: "caregiver" },
    selfPatient: patient
      ? {
          patient_id: "p-1",
          user_id: "u-1",
          first_name: "سارا",
          last_name: "محمدی",
          nickname: "سارا",
          date_of_birth: "1990-05-20",
          gender: "female",
          timezone: "Asia/Tehran",
          preferred_language: "fa",
          created_at: "2026-01-01T00:00:00.000Z",
        }
      : null,
  });
}

function renderHub(queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 }, mutations: { retry: false } },
})) {
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <ProfileHomeScreen />
      </QueryClientProvider>,
    ),
  };
}

async function renderHubReady(queryClient: QueryClient) {
  mockWithCompletion.mockResolvedValue(profileWithCompletion());
  const tree = renderHub(queryClient);
  await waitFor(() =>
    expect(screen.getByText("مشاهده وضعیت کامل درمان")).toBeTruthy(),
  );
  return tree;
}

async function renderReady(
  response = aggregateResponse(),
  anchor = "مشاهده وضعیت کامل درمان",
) {
  mockAggregate.mockResolvedValue(response);
  mockWithCompletion.mockResolvedValue(profileWithCompletion());
  const tree = renderHub();
  await waitFor(() => expect(screen.getByText(anchor)).toBeTruthy());
  return tree;
}

function httpError(status: number, message = "خطای سرور") {
  return Object.assign(new Error(message), { status });
}

beforeEach(() => {
  jest.clearAllMocks();
  signIn();
  mockPersons.mockResolvedValue(PERSONS);
  useProgressStore.setState({ patientId: null, tab: "medications", mode: null, shareCode: null });
  useProStore.getState().clearEntitlement();
});

describe("the identity section", () => {
  it("shows who is signed in, from the stores the app already has", async () => {
    await renderReady();

    expect(screen.getByText("سارا محمدی")).toBeTruthy();
    expect(screen.getByText(/^بیمار · عضو از /)).toBeTruthy();
    // The fixture's nickname is «سارا» — the given name again — so it is not
    // printed a second time under the name.
    expect(screen.queryByText(/«.*»/)).toBeNull();
    // The store *is* the source of truth: `/auth/me` is not re-requested for a
    // name the bootstrap already put there.
    expect(mockAccountMe).not.toHaveBeenCalled();
  });

  it("prints a nickname that actually adds something", async () => {
    // `selfPatient` is the identity hook's source for a name, so the alternate
    // nickname has to come from the store the same way the API fills it.
    const self = useAccountStore.getState().selfPatient!;
    useAccountStore.setState({ selfPatient: { ...self, nickname: "ساراجان" } });
    await renderReady();

    expect(screen.getByText(/«ساراجان»/)).toBeTruthy();
  });

  it("offers one primary action to a finished profile, with the details path beside it", async () => {
    await renderReady();

    fireEvent.press(screen.getByText("ویرایش پروفایل"));
    expect(mockStackNavigate).toHaveBeenCalledWith(Routes.Account.EditPatient);

    fireEvent.press(screen.getByText("جزئیات حساب"));
    expect(mockStackNavigate).toHaveBeenCalledWith(Routes.Account.Details);

    // A complete profile gets no warning line and no meter.
    expect(screen.queryByText(/کامل شده است/)).toBeNull();
    expect(screen.queryByText("تکمیل پروفایل")).toBeNull();
  });

  it("shows the server's completion score as the only reason for «تکمیل پروفایل»", async () => {
    mockAggregate.mockResolvedValue(aggregateResponse());
    mockWithCompletion.mockResolvedValue(
      profileWithCompletion({
        profile_completion: { percentage: 60, missingFields: ["height_cm"], isComplete: false },
      }),
    );
    renderHub();
    // Wait for the score itself, not for the name (which is already in the store
    // and would let the assertion run before the request settles).
    await waitFor(() =>
      expect(screen.getByText("پروفایل شما ۶۰٪ کامل شده است")).toBeTruthy(),
    );
    fireEvent.press(screen.getByText("تکمیل پروفایل"));
    expect(mockStackNavigate).toHaveBeenCalledWith(Routes.Account.EditPatient);
    // While the profile is unfinished, «ویرایش پروفایل» is not offered next to it.
    expect(screen.queryByText("ویرایش پروفایل")).toBeNull();
    // The percentage is the backend's, not a client-side count of filled fields.
    expect(mockWithCompletion).toHaveBeenCalledTimes(1);
  });

  it("sends an account without a profile record into the existing create flow", async () => {
    signIn();
    useAccountStore.getState().clearAccount();
    useAccountStore.setState({
      accountInfo: { userId: "u-1", email: "sara@example.com", role: "patient" },
      selfPatient: null,
    });
    mockWithCompletion.mockRejectedValue(httpError(404, "Patient profile not found"));
    mockAggregate.mockRejectedValue(httpError(404, "No accessible patient profile"));
    renderHub();

    await waitFor(() => expect(screen.getByText("پروفایل شما هنوز کامل نشده است")).toBeTruthy());
    // No meter without a score to put in it — the line says it plainly instead.
    expect(screen.queryByText(/٪ کامل شده است/)).toBeNull();
    fireEvent.press(screen.getByText("تکمیل پروفایل"));
    expect(mockStackNavigate).toHaveBeenCalledWith(Routes.Account.CreatePatient);
  });

  it("labels a caregiver by the caregiver profile, not by a patient guess", async () => {
    signIn(false);
    mockCaregiverMe.mockResolvedValue({
      caregiver_id: "c-1",
      user_id: "u-2",
      first_name: "مریم",
      last_name: "رضایی",
      relationship_to_patient: "parent",
    });
    mockAggregate.mockRejectedValue(httpError(403, "Forbidden"));
    renderHub();

    await waitFor(() => expect(screen.getByText("مریم رضایی")).toBeTruthy());
    expect(screen.getByText("مراقب")).toBeTruthy();
    // A caregiver has no patient profile to score, so the endpoint is not called.
    expect(mockWithCompletion).not.toHaveBeenCalled();
    // ...and the hub still routes to the account page.
    fireEvent.press(screen.getByText("جزئیات حساب"));
    expect(mockStackNavigate).toHaveBeenCalledWith(Routes.Account.Details);
  });
});

describe("the treatment section", () => {
  it("draws the published adherence card with the app's own gauge, not a copy", async () => {
    await renderReady();

    // The ring's centre text is what `GaugeRenderer` itself renders from
    // `summary.value` — the hub never formats a percentage of its own.
    expect(screen.getByText("۶۷٪")).toBeTruthy();
    expect(screen.getByText("مصرف‌شده")).toBeTruthy();
    // The two counts beside the ring carry the read model's own labels, and the
    // record below them is the event's own title, time and status word.
    expect(screen.getByText("رویداد")).toBeTruthy();
    expect(screen.getByText(/^ثبت‌های /)).toBeTruthy();
    expect(screen.getByText("متفورمین ۵۰۰")).toBeTruthy();
    expect(screen.getByText("مصرف شد")).toBeTruthy();
    expect(screen.getByText(/آخرین ورودی · .* · ۰۹:۰۰/)).toBeTruthy();
    expect(screen.getByText("وضعیت درمان")).toBeTruthy();
    // The window is stated, not guessed: it is the range the aggregate answered for.
    expect(screen.getByText("۳۰ روز اخیر")).toBeTruthy();
  });

  it("opens the real Progress flow, over the whole shell", async () => {
    await renderReady();

    fireEvent.press(screen.getByText("مشاهده وضعیت کامل درمان"));
    expect(mockRefNavigate).toHaveBeenCalledWith(Routes.Root.Progress, {
      screen: Routes.Progress.Home,
    });
  });

  it("falls back to the summary number when the percentage cannot be drawn", async () => {
    // Same payload, but the adherence card loses its value: `resolveChartRenderer`
    // decides that no ring can be drawn, and the hub must degrade to text rather
    // than print a 0٪ ring. Every other published card is left alone.
    const base = aggregateResponse();
    const medications = base.tabs.medications!;
    const noGauge = aggregateResponse({
      tabs: {
        ...base.tabs,
        medications: {
          ...medications,
          charts: medications.charts.map((chart) =>
            chart.type === "progress"
              ? { ...chart, summary: { ...chart.summary, value: null }, empty: true }
              : chart,
          ),
        },
      },
    });
    await renderReady(noGauge);

    expect(screen.queryByText("۰٪")).toBeNull();
    expect(screen.queryByText("۰ ٪")).toBeNull();
    // The rest of the read model still shows: a missing gauge is not an empty card.
    expect(screen.getByText("رویداد")).toBeTruthy();
  });

  it("keeps a skeleton in place while the first read is in flight", async () => {
    mockAggregate.mockReturnValue(new Promise<never>(() => {}));
    mockWithCompletion.mockResolvedValue(profileWithCompletion());
    renderHub();

    await waitFor(() =>
      expect(screen.getByLabelText("در حال بارگذاری وضعیت درمان")).toBeTruthy(),
    );
    // No zeroes, no placeholders: nothing pretends to be a measurement.
    expect(screen.queryByText("۰٪")).toBeNull();
    expect(screen.queryByText(/٪/)).toBeNull();
  });

  it("degrades only itself when the read fails, and retries through the cache", async () => {
    mockAggregate.mockRejectedValue(httpError(500, "مشکلی پیش آمد."));
    mockWithCompletion.mockResolvedValue(profileWithCompletion());
    renderHub();

    await waitFor(() => expect(screen.getByText("تلاش دوباره")).toBeTruthy());
    // The rest of the hub is intact.
    expect(screen.getByText("سارا محمدی")).toBeTruthy();
    expect(screen.getByText("تنظیمات")).toBeTruthy();
    expect(screen.getByText("Salamat Pro")).toBeTruthy();

    const callsBefore = mockAggregate.mock.calls.length;
    fireEvent.press(screen.getByText("تلاش دوباره"));
    await waitFor(() => expect(mockAggregate.mock.calls.length).toBe(callsBefore + 1));
  });

  it("sends the first record to Today when there is nothing to summarize", async () => {
    const empty = aggregateResponse({
      tabs: {
        medications: { event_count: 0, days: [], charts: [] },
        measurements: { event_count: 0, days: [], charts: [] },
        activities: { event_count: 0, days: [], charts: [] },
        symptoms: { event_count: 0, days: [], charts: [] },
      },
      months: [],
    });
    await renderReady(empty, "هنوز داده‌ای برای نمایش نیست");

    fireEvent.press(screen.getByText("ثبت در امروز"));
    expect(mockRefNavigate).toHaveBeenCalledWith(Routes.Tabs.Today, {
      screen: Routes.Today.Home,
    });
    // An empty window is not an error: no retry control, no percentage.
    expect(screen.queryByText("تلاش دوباره")).toBeNull();
    expect(screen.queryByText(/٪/)).toBeNull();
  });

  it("names the reason instead of the retry, when there is no subject to read", async () => {
    mockAggregate.mockRejectedValue(httpError(404, "No accessible patient profile"));
    mockWithCompletion.mockResolvedValue(profileWithCompletion());
    renderHub();

    await waitFor(() =>
      expect(
        screen.getByText("برای دیدن وضعیت درمان، اول پروفایل سلامت را کامل کنید."),
      ).toBeTruthy(),
    );
    // A 404 is not an outage, so the card does not offer to retry it.
    expect(screen.queryByText("تلاش دوباره")).toBeNull();
  });

  it("does not duplicate a persons no-subject 404 with an aggregate request", async () => {
    mockPersons.mockRejectedValue(httpError(404, "No health subject profile"));
    mockAggregate.mockResolvedValue(aggregateResponse());
    mockWithCompletion.mockResolvedValue(profileWithCompletion());
    renderHub();

    await waitFor(() =>
      expect(
        screen.getByText("برای دیدن وضعیت درمان، اول پروفایل سلامت را کامل کنید."),
      ).toBeTruthy(),
    );
    expect(mockAggregate).not.toHaveBeenCalled();
  });

  it("reads the dashboard's cache instead of firing a second request", async () => {
    // The hub deliberately hangs off `useProgressLayout` — the key the dashboard
    // and Customize already use. Seed it the way a visit to Progress would, and
    // the hub must render from cache with zero requests of its own.
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 } },
    });
    queryClient.setQueryData(
      [...progressKeys.all, "layout", SELF.patient_id],
      aggregateResponse(),
    );
    queryClient.setQueryData(progressKeys.persons(), PERSONS);

    await renderHubReady(queryClient);

    expect(screen.getByText("۶۷٪")).toBeTruthy();
    expect(mockAggregate).not.toHaveBeenCalled();
    expect(mockPersons).not.toHaveBeenCalled();
  });
});

describe("settings and Pro", () => {
  it("routes the settings row to the settings screen that already exists", async () => {
    await renderReady();

    fireEvent.press(screen.getByText("تنظیمات"));
    expect(mockStackNavigate).toHaveBeenCalledWith(Routes.Account.Settings);
    expect(screen.getByText("تم و ظاهر برنامه")).toBeTruthy();
    // No invented settings: the hub mirrors what `AccountSettingsScreen` holds.
    expect(screen.queryByText("اعلان‌ها")).toBeNull();
  });

  it("offers the landing page, not a purchase, while no provider is wired", async () => {
    await renderReady();

    // The card says what is true *in this build* — and it is the model's own line,
    // not the landing page's notice.
    expect(screen.getByText("در این نسخه از اپ، خرید اشتراک فعال نیست.")).toBeTruthy();
    expect(screen.getByText("بینش بیشتر دربارهٔ روند درمان")).toBeTruthy();
    expect(screen.getByText("دسترسی زودتر به قابلیت‌های تازه")).toBeTruthy();
    // The card is a glance: the framing sentence belongs to the landing page.
    expect(screen.queryByText("Pro روی این سه محور طراحی می‌شود:")).toBeNull();
    fireEvent.press(screen.getByText("مشاهده Salamat Pro"));
    expect(mockStackNavigate).toHaveBeenCalledWith(Routes.Pro.Landing);
    // Nothing may be claimed about a plan this build cannot know about.
    expect(screen.queryByText("اعتبار تا")).toBeNull();
    expect(screen.queryByText(/تومان/)).toBeNull();
  });

  it("switches the card to the reported plan without touching the hub", async () => {
    useProStore.getState().setEntitlement({
      status: "active",
      plan: "پایهٔ سالانه",
      current_period_end: "2026-08-30",
      renews_at: "2027-08-30",
    });
    await renderReady();

    expect(screen.getByText("اشتراک Pro فعال است")).toBeTruthy();
    expect(screen.getByText("پایهٔ سالانه")).toBeTruthy();
    expect(screen.getByText("اعتبار تا")).toBeTruthy();
    // An account with a plan is shown its data, not the pitch.
    expect(screen.queryByText("بینش بیشتر دربارهٔ روند درمان")).toBeNull();
    expect(screen.queryByText("مشاهده Salamat Pro")).toBeNull();
    expect(screen.getByText("مشاهده وضعیت Pro")).toBeTruthy();
  });

  it("reports an expiry it was given and none it was not", async () => {
    useProStore.getState().setEntitlement({
      status: "active",
      plan: "پایهٔ ماهانه",
      current_period_end: null,
      renews_at: null,
    });
    await renderReady();

    // `تمدید بعدی` requires a real date; with none, the row must not appear.
    expect(screen.queryByText("تمدید بعدی")).toBeNull();
    expect(screen.queryByText("اعتبار تا")).toBeNull();
    expect(screen.getByText("اشتراک Pro فعال است")).toBeTruthy();
  });
});

describe("identity load failure (TS-ACCOUNT-STATE-001)", () => {
  it(
    "says the identity could not load and recovers on retry — never a silent email fallback",
    async () => {
      signIn(false);
      // A non-404 failure: the name source query died, not "no profile".
      mockCaregiverMe.mockRejectedValue(httpError(503, "upstream"));
      renderHub();

      // The hook retries a 5xx twice (1s + 2s) before surfacing the failure.
      await screen.findByText("بارگذاری اطلاعات حساب ناموفق بود. دوباره تلاش کنید.", {}, { timeout: 8000 });
      // The email must NOT stand in for the name while the load is broken.
      expect(screen.queryByText("max@example.com")).toBeNull();

      mockCaregiverMe.mockResolvedValue({
        caregiver_id: "c-1",
        user_id: "u-2",
        first_name: "مریم",
        last_name: "رضایی",
        relationship_to_patient: "parent",
      });
      fireEvent.press(screen.getByText("تلاش دوباره"));
      await waitFor(() => expect(screen.getByText("مریم رضایی")).toBeTruthy(), { timeout: 8000 });
      // The banner is gone once identity is real.
      expect(screen.queryByText(/بارگذاری اطلاعات حساب ناموفق بود/)).toBeNull();
    },
    20000,
  );

  it("a 404 is not an error: the no-record state keeps its تکمیل پروفایل surface", async () => {
    signIn(false);
    mockCaregiverMe.mockRejectedValue(httpError(404, "none"));
    renderHub();

    // Wait for the SETTLED state (the no-record card), not for the banner's
    // absence — which is trivially true before the query resolves at all.
    await waitFor(
      () => expect(screen.getByText("تکمیل پروفایل")).toBeTruthy(),
      { timeout: 8000 },
    );
    expect(screen.queryByText(/بارگذاری اطلاعات حساب ناموفق بود/)).toBeNull();
  });
});
