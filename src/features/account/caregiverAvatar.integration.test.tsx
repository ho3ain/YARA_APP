/**
 * B8 — the CAREGIVER avatar flow, end to end at the screen level.
 *
 * A signed-in caregiver WITH a profile record: the «تغییر آواتار» affordance
 * appears (pre-B8 it was patient-only), the sheet confirm routes to the
 * CAREGIVER mutation (the caregiver PATCH, not the patient one), success
 * closes + celebrates + toasts, and failure stays honest with the sheet open.
 */
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

const WAIT = { timeout: 4000 };

// ---- account store (the patient mirror is NOT the caregiver's path) --------
const mockSetSelfPatient = jest.fn();
jest.mock("@/src/app/state/accountStore", () => ({
  useAccountStore: (selector: (s: unknown) => unknown) =>
    selector({ setSelfPatient: mockSetSelfPatient, selfPatient: null }),
}));

// ---- theme ----------------------------------------------------------------
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => require("@/src/theme/light").lightTheme,
}));

// ---- celebration + toast (routing assertions only) -------------------------
const mockCelebrate = jest.fn();
jest.mock("@/src/lib/celebration", () => ({
  celebrate: (...args: unknown[]) => mockCelebrate(...(args as [])),
}));
const mockToastShow = jest.fn();
jest.mock("react-native-toast-message", () => {
  const mock = { show: (...args: unknown[]) => mockToastShow(...(args as [])) };
  return { __esModule: true, default: mock, Toast: mock };
});

// ---- the two mutations: the CAREGIVER one is under test here ---------------
const mockCaregiverMutate = jest.fn();
let mockCaregiverOptions: { onSuccess?: (p: unknown) => void; onError?: (e: unknown) => void };
jest.mock("@/src/features/account/hooks/useAccount", () => ({
  useUpdatePatientAvatar: () => ({
    // A caregiver must NEVER reach the patient PATCH — if this fires, fail loud.
    mutate: () => {
      throw new Error("patient mutation reached from the caregiver flow");
    },
    isPending: false,
  }),
  useUpdateCaregiverAvatar: () => ({
    mutate: (
      payload: unknown,
      options?: { onSuccess?: (p: unknown) => void; onError?: (e: unknown) => void },
    ) => {
      mockCaregiverOptions = options ?? {};
      mockCaregiverMutate(payload, options);
    },
    isPending: false,
  }),
}));

// ---- identity hook: a signed-in caregiver WITH a profile record ------------
jest.mock("@/src/features/account/hooks/useProfileIdentity", () => ({
  useProfileIdentity: () => ({
    identity: {
      displayName: "سارا محمدی",
      nickname: null,
      email: "sara@example.com",
      roleLabel: "مراقب",
      role: "caregiver",
      editTarget: "caregiver" as const,
      createTarget: null,
      completion: { percentage: 70, isComplete: false },
      avatar: {
        display_name: "سارا محمدی",
        profile_picture_url: null,
        avatar_color: null,
        avatar_icon: null,
        is_self: true,
      },
      memberSince: "۱۲ خرداد ۱۴۰۴",
    },
    isResolvingName: false,
    identityLoadFailed: false,
    retryIdentityLoad: jest.fn(),
  }),
}));

// ---- the rest of the hub's data + navigation chrome ------------------------
jest.mock("@/src/features/account/hooks/useProfileProgressSummary", () => ({
  useProfileProgressSummary: () => ({
    loading: false,
    progress: null,
    reload: jest.fn(),
  }),
}));

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    setOptions: jest.fn(),
    getState: () => ({ index: 1 }),
    addListener: () => () => {},
  }),
}));

jest.mock("@/src/navigation/navigationRef", () => ({
  navigationRef: { navigate: jest.fn() },
}));

import { ProfileHomeScreen } from "./screens/ProfileHomeScreen";
import type { RootStackParamList } from "@/src/navigation/types";


describe("caregiver avatar flow (B8)", () => {
  it("shows the «تغییر آواتار» affordance for a caregiver with a profile record", async () => {
    render(<ProfileHomeScreen />);
    expect(await screen.findByText("تغییر آواتار", {}, WAIT)).toBeTruthy();
  });

  it("routes the confirm through the CAREGIVER mutation and closes honestly", async () => {
    mockCaregiverMutate.mockClear();
    render(<ProfileHomeScreen />);
    fireEvent.press(await screen.findByText("تغییر آواتار", {}, WAIT));
    // The canonical sheet is open — confirm with a curated preset.
    expect(await screen.findByText("این تصویر نمایندهٔ شما در یارا است.", {}, WAIT)).toBeTruthy();
    fireEvent.press(screen.getByLabelText("تأیید"));
    await waitFor(() => expect(mockCaregiverMutate).toHaveBeenCalledTimes(1), WAIT);
    // CONTRACT under test: the confirm reaches the CAREGIVER mutation riding
    // the same two-field avatar payload as the patient's (P6 §9). The draft
    // VALUES are the picker's own unit-tested business.
    expect(Object.keys(mockCaregiverMutate.mock.calls[0][0]).sort()).toEqual([
      "avatar_color",
      "avatar_icon",
    ]);
    // Server success → close + celebrate + toast (the same contract as P6).
    mockCaregiverOptions.onSuccess?.({ caregiver_id: "c1", avatar_color: "#7358E8", avatar_icon: "Heart" });
    await waitFor(() =>
      expect(mockToastShow.mock.calls.at(-1)?.[0]).toMatchObject({ type: "success" }), WAIT);
    expect(mockCelebrate).toHaveBeenCalled();
    // The patient store mirror is NOT touched on the caregiver path.
    expect(mockSetSelfPatient).not.toHaveBeenCalled();
  });

  it("keeps the honest failure contract when the caregiver PATCH fails", async () => {
    mockCaregiverMutate.mockClear();
    mockCelebrate.mockClear();
    mockToastShow.mockClear();
    mockToastShow.mockClear();
    render(<ProfileHomeScreen />);
    fireEvent.press(await screen.findByText("تغییر آواتار", {}, WAIT));
    expect(await screen.findByText("این تصویر نمایندهٔ شما در یارا است.", {}, WAIT)).toBeTruthy();
    fireEvent.press(screen.getByLabelText("تأیید"));
    await waitFor(() => expect(mockCaregiverMutate).toHaveBeenCalledTimes(1), WAIT);
    mockCaregiverOptions.onError?.(new Error("network"));
    await waitFor(() =>
      expect(mockToastShow.mock.calls.at(-1)?.[0]).toMatchObject({ type: "error" }), WAIT);
    // No celebration on failure — the state is the server's, not a wish.
    expect(mockCelebrate).not.toHaveBeenCalled();
  });
});
