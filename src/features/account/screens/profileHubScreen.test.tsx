/**
 * The Profile hub, end to end.
 *
 * Only the transport is stubbed: the stores, the identity hook, the progress
 * summary hook, the layout query, the Pro slot and every card are the real ones.
 * That combination is what the section has to guarantee — a section that fails
 * must not take the hub down, and the hub must not ask for anything the app
 * already has.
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
  await waitFor(() => expect(screen.getByText("مشاهدهٔ وضعیت کامل درمان")).toBeTruthy());
  return tree;
}

async function renderReady(
  response = aggregateResponse(),
  anchor = "مشاهدهٔ وضعیت کامل درمان",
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
    expect(screen.getByText("بیمار · عضو از ۱۱ دی ۱۴۰۴")).toBeTruthy();
    // The store *is* the source of truth: `/auth/me` is not re-requested for a
    // name the bootstrap already put there.
    expect(mockAccountMe).not.toHaveBeenCalled();
  });

  it("pushes the completion notice and a single fixing action", async () => {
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
      expect(screen.getByText("پروفایل شما کامل نیست — ۶۰٪ پر شده است.")).toBeTruthy(),
    );
    fireEvent.press(screen.getByText("تکمیل پروفایل"));
    expect(mockStackNavigate).toHaveBeenCalledWith(Routes.Account.EditPatient);
    // While the profile is unfinished, «ویرایش پروفایل» is not offered next to it.
    expect(screen.queryByText("ویرایش پروفایل")).toBeNull();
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

    await waitFor(() => expect(screen.getByText("پروفایل شما کامل نیست.")).toBeTruthy());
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
  it("shows the summary the read model published, and nothing else", async () => {
    await renderReady();

    expect(screen.getByText("۶۷ ٪")).toBeTruthy();
    expect(screen.getByText("مصرف‌شده")).toBeTruthy();
    expect(screen.getByText("وضعیت پیشرفت سلامت")).toBeTruthy();
  });

  it("opens the real Progress flow, over the whole shell", async () => {
    await renderReady();

    fireEvent.press(screen.getByText("مشاهدهٔ وضعیت کامل درمان"));
    expect(mockRefNavigate).toHaveBeenCalledWith(Routes.Root.Progress, {
      screen: Routes.Progress.Home,
    });
  });

  it("keeps a skeleton in place while the first read is in flight", async () => {
    mockAggregate.mockReturnValue(new Promise<never>(() => {}));
    mockWithCompletion.mockResolvedValue(profileWithCompletion());
    renderHub();

    await waitFor(() =>
      expect(screen.getByLabelText("در حال بارگذاری وضعیت پیشرفت")).toBeTruthy(),
    );
    // No zeroes, no placeholders: nothing pretends to be a measurement.
    expect(screen.queryByText("۰ ٪")).toBeNull();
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
    expect(screen.queryByText("۰ ٪")).toBeNull();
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

    expect(screen.getByText("۶۷ ٪")).toBeTruthy();
    expect(mockAggregate).not.toHaveBeenCalled();
    expect(mockPersons).not.toHaveBeenCalled();
  });
});

describe("settings and Pro", () => {
  it("routes the settings row to the settings screen that already exists", async () => {
    await renderReady();

    fireEvent.press(screen.getByText("تنظیمات"));
    expect(mockStackNavigate).toHaveBeenCalledWith(Routes.Account.Settings);
    expect(screen.getByText("تم برنامه")).toBeTruthy();
  });

  it("offers the landing page, not a purchase, while no provider is wired", async () => {
    await renderReady();

    // The card says what is true *in this build* — and it is the model's own line,
    // not the landing page's notice.
    expect(screen.getByText("در این نسخه از اپ، خرید اشتراک فعال نیست.")).toBeTruthy();
    expect(screen.getByText("به‌زودی")).toBeTruthy();
    fireEvent.press(screen.getByText("مشاهده Salamat Pro"));
    expect(mockStackNavigate).toHaveBeenCalledWith(Routes.Pro.Landing);
    // Nothing may be claimed about a plan this build cannot know about.
    expect(screen.queryByText("اعتبار تا")).toBeNull();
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
    // An active plan is never offered «مشاهدهٔ Pro» again.
    expect(screen.queryByText("مشاهده Salamat Pro")).toBeNull();
    expect(screen.getByText("مشاهده جزئیات اشتراک")).toBeTruthy();
  });
});
