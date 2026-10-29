/**
 * The account page, end to end.
 *
 * Only the transport is stubbed: the stores, the identity hook, the Pro slot and
 * every card are the real ones. What this file guarantees:
 *
 *   • the page is an *account* page — one centred title, four doors and a Pro
 *     card, no second dashboard and no health analysis (that summary lives on
 *     the Treatment hub now, and its own test file pins it),
 *   • an identity that fails degrades the page without taking it down,
 *   • the page never asks the API for anything the app already has.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { useAccountStore } from "@/src/app/state/accountStore";
import { useAuthStore } from "@/src/app/state/authStore";
import { PERSONS } from "@/src/features/progress/testing/progressFixtures";
import { useProgressStore } from "@/src/features/progress/state/progressStore";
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

/**
 * Renders the page and waits for the identity card to be *real* (the name the
 * store holds), so an assertion never runs against a skeleton.
 */
async function renderReady(queryClient?: QueryClient) {
  mockWithCompletion.mockResolvedValue(profileWithCompletion());
  const tree = renderHub(queryClient);
  await waitFor(() => expect(screen.getByText("جزئیات حساب")).toBeTruthy());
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
  // Seeded so that a stray progress read would *succeed* rather than error: the
  // "nothing is requested" assertion below must fail on a request, not on a mock
  // that answers nothing.
  mockPersons.mockResolvedValue(PERSONS);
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

describe("the page itself", () => {
  it("is titled «حساب کاربری», and prints no second title", async () => {
    await renderReady();

    expect(screen.getByText("حساب کاربری")).toBeTruthy();
    // The old heading was the tab's own word, glued to the top of the page.
    expect(screen.queryByText("پروفایل")).toBeNull();
    // One header, and no hamburger/settings duplicate inside it.
    expect(screen.queryByLabelText("بازگشت")).toBeNull();
  });

  it("offers the four doors, in two labelled groups", async () => {
    await renderReady();

    expect(screen.getByText("مدیریت شخصی")).toBeTruthy();
    expect(screen.getByText("برنامه")).toBeTruthy();
    expect(screen.getByText("مراقبان من")).toBeTruthy();
    expect(screen.getByText("مسیرهای درمانی من")).toBeTruthy();
    expect(screen.getByText("مقالات ذخیره‌شده")).toBeTruthy();
    expect(screen.getByText("تنظیمات")).toBeTruthy();
  });

  it("sends «مراقبان من» to the care network that already exists", async () => {
    await renderReady();

    fireEvent.press(screen.getByText("مراقبان من"));
    expect(mockRefNavigate).toHaveBeenCalledWith(Routes.Root.CareNetwork, {
      screen: Routes.CareNetwork.Home,
    });
  });

  it("sends the two content rows to the journeys and saved screens", async () => {
    await renderReady();

    fireEvent.press(screen.getByText("مسیرهای درمانی من"));
    expect(mockRefNavigate).toHaveBeenCalledWith(Routes.Root.Content, {
      screen: Routes.Content.Journeys,
    });

    fireEvent.press(screen.getByText("مقالات ذخیره‌شده"));
    expect(mockRefNavigate).toHaveBeenCalledWith(Routes.Root.Content, {
      screen: Routes.Content.Saved,
    });
  });

  it("repeats no health analysis and asks the progress API for nothing", async () => {
    await renderReady();

    // «وضعیت درمان» lives on the Treatment hub; the account page must not print a
    // second copy of it, and must not fetch it either.
    expect(screen.queryByText("وضعیت درمان")).toBeNull();
    expect(screen.queryByText(/مشاهده وضعیت کامل درمان/)).toBeNull();
    expect(mockAggregate).not.toHaveBeenCalled();
    expect(mockPersons).not.toHaveBeenCalled();
  });

  it("draws the mist behind the title, not in a second band under it", async () => {
    await renderReady();

    // One atmospheric layer, part of the page and hidden from assistive tech —
    // it is decoration, so it may never be announced as content.
    const cloud = screen.getByTestId("cloud-background", {
      includeHiddenElements: true,
    });
    expect(cloud.props.accessibilityElementsHidden).toBe(true);
    expect(cloud.props.pointerEvents).toBe("none");
  });

  it("gives a long name two lines instead of an ellipsis", async () => {
    const self = useAccountStore.getState().selfPatient!;
    useAccountStore.setState({
      selfPatient: {
        ...self,
        first_name: "فاطمه‌زهرا",
        last_name: "میرزااحمدی‌خوشحال‌طبع",
        nickname: undefined,
      },
    });
    await renderReady();

    const name = screen.getByText("فاطمه‌زهرا میرزااحمدی‌خوشحال‌طبع");
    expect(name.props.numberOfLines).toBe(2);
  });

  it("shows a skeleton, never a name it does not have yet", async () => {
    signIn(false);
    mockCaregiverMe.mockReturnValue(new Promise<never>(() => {}));
    renderHub();

    // The identity is still resolving, so its card is a skeleton: no email is
    // standing in for the name and no identity action is offered yet. The page
    // itself does not wait — its doors are already there.
    expect(screen.queryByText("max@example.com")).toBeNull();
    expect(screen.queryByText("جزئیات حساب")).toBeNull();
    expect(screen.getByText("حساب کاربری")).toBeTruthy();
    expect(screen.getByText("مراقبان من")).toBeTruthy();
  });

  it("keeps the Pro card below every door, not between them", async () => {
    const { toJSON } = await renderReady();
    const tree = JSON.stringify(toJSON() ?? {});

    const settingsAt = tree.indexOf("تنظیمات");
    const proAt = tree.indexOf("یارا پرو");
    expect(settingsAt).toBeGreaterThan(-1);
    expect(proAt).toBeGreaterThan(settingsAt);
  });
});

describe("settings and Pro", () => {
  it("routes the settings row to the settings screen that already exists", async () => {
    await renderReady();

    fireEvent.press(screen.getByText("تنظیمات"));
    expect(mockStackNavigate).toHaveBeenCalledWith(Routes.Account.Settings);
    expect(screen.getByText("نمایش، یادآوری و امنیت حساب")).toBeTruthy();
    // No invented settings: the hub mirrors what `AccountSettingsScreen` holds.
    expect(screen.queryByText("اعلان‌ها")).toBeNull();
  });

  it("offers the landing page, not a purchase, while no provider is wired", async () => {
    await renderReady();

    // The card says what is true *in this build* — and it is the model's own line,
    // not the landing page's notice.
    expect(screen.getByText("در این نسخه از اپ، خرید اشتراک فعال نیست.")).toBeTruthy();
    expect(screen.getByText("تجربهٔ کامل‌تر با یارا پرو")).toBeTruthy();
    expect(screen.getByText("بینش بیشتر دربارهٔ روند درمان")).toBeTruthy();
    expect(screen.getByText("دسترسی زودتر به قابلیت‌های تازه")).toBeTruthy();
    // The card is a glance: the framing sentence belongs to the landing page.
    expect(screen.queryByText("Pro روی این سه محور طراحی می‌شود:")).toBeNull();
    fireEvent.press(screen.getByText("مشاهده امکانات Pro"));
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
    expect(screen.queryByText("مشاهده امکانات Pro")).toBeNull();
    expect(screen.getByText("مدیریت اشتراک")).toBeTruthy();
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
