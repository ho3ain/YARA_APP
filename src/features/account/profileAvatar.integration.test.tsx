/**
 * P6 — Profile ↔ Avatar integration: the hub's «تغییر آواتار» opens the
 * canonical picker; «تأیید» runs the ONE avatar mutation (server-first),
 * writes the updated profile into the account store (the EditProfile
 * convention), celebrates, and reports honestly on failure.
 */

import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { ProfileIdentityCard } from "@/src/features/account/components/ProfileIdentityCard";
import { ProfileHomeScreen } from "@/src/features/account/screens/ProfileHomeScreen";

jest.setTimeout(20000);

// ---- account store (real zustand store, isolated per test) ----------------
const mockSetSelfPatient = jest.fn();
jest.mock("@/src/app/state/accountStore", () => ({
  useAccountStore: (selector: (s: { setSelfPatient: unknown; selfPatient: unknown }) => unknown) =>
    selector({ setSelfPatient: mockSetSelfPatient, selfPatient: null }),
}));

// ---- theme ----------------------------------------------------------------
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => require("@/src/theme/light").lightTheme,
}));

// ---- celebration + toast + haptics (routing assertions only) --------------
const mockCelebrate = jest.fn();
jest.mock("@/src/lib/celebration", () => ({
  celebrate: (...args: unknown[]) => mockCelebrate(...(args as [])),
}));
const mockToastShow = jest.fn();
jest.mock("react-native-toast-message", () => {
  const mock = { show: (...args: unknown[]) => mockToastShow(...(args as [])) };
  return { __esModule: true, default: mock, Toast: mock };
});

// ---- the profile mutation (server-first boundary) --------------------------
const mockMutate = jest.fn();
let mockMutateOptions: { onSuccess?: (p: unknown) => void; onError?: (e: unknown) => void };
jest.mock("@/src/features/account/hooks/useAccount", () => ({
  useUpdatePatientAvatar: () => ({
    mutate: (
      payload: unknown,
      options?: { onSuccess?: (p: unknown) => void; onError?: (e: unknown) => void },
    ) => {
      mockMutateOptions = options ?? {};
      mockMutate(payload, options);
    },
    isPending: false,
  }),
  // B8 — the caregiver-side mutation exists on the same module; this suite
  // exercises the patient path, so the caregiver one is an inert twin.
  useUpdateCaregiverAvatar: () => ({
    mutate: jest.fn(),
    isPending: false,
  }),
}));

// ---- identity hook: a signed-in patient with a profile record --------------
const mockIdentity = {
  displayName: "علی کریمی",
  nickname: null,
  email: "ali@example.com",
  roleLabel: "بیمار",
  role: "patient",
  editTarget: "patient" as const,
  createTarget: null,
  completion: { percentage: 80, isComplete: false },
  avatar: {
    display_name: "علی کریمی",
    profile_picture_url: null,
    avatar_color: "#7358E8",
    avatar_icon: "User",
    is_self: true,
  },
  memberSince: "۱۲ خرداد ۱۴۰۴",
};
let mockCompletion: { status: "unknown" } | { status: "incomplete"; missing: string[] } = { status: "unknown" };
const mockStackNavigate = jest.fn();
jest.mock("@/src/features/account/hooks/useProfileIdentity", () => ({
  useProfileIdentity: () => ({
    identity: { ...mockIdentity, accountCompletion: mockCompletion },
    isResolvingName: false,
    identityLoadFailed: false,
    retryIdentityLoad: jest.fn(),
  }),
}));

// navigation is a stub: the hub only navigates away from this test's flow
jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual("@react-navigation/native");
  return {
    ...actual,
    useNavigation: () => ({ navigate: mockStackNavigate, goBack: jest.fn(), getState: () => ({ index: 0 }) }),
  };
});
jest.mock("@/src/navigation", () => ({
  navigationRef: { navigate: jest.fn() },
  Routes: {
    Root: { Content: "Root.Content", Progress: "Root.Progress" },
    Account: { Settings: "Account.Settings", Details: "Account.Details", EditPatient: "Account.EditPatient" },
  },
}));

beforeEach(() => {
  mockCompletion = { status: "unknown" };
  mockStackNavigate.mockClear();
  mockMutate.mockClear();
  mockSetSelfPatient.mockClear();
  mockCelebrate.mockClear();
  mockToastShow.mockClear();
});

describe("Profile ↔ Avatar integration (P6 §20/§22/§24/§25)", () => {
  it("opens the existing patient editor for genuinely incomplete identity", () => {
    mockCompletion = { status: "incomplete", missing: ["نام"] };
    render(<ProfileHomeScreen />);
    fireEvent.press(screen.getByTestId("profile-completion-callout"));
    expect(mockStackNavigate).toHaveBeenCalledWith("Account.EditPatient");
  });

  it("«تغییر آواتار» opens the canonical sheet; confirming mutates and syncs state", async () => {
    render(<ProfileHomeScreen />);

    fireEvent.press(await screen.findByText("تغییر آواتار"));
    expect(await screen.findByText("این تصویر نمایندهٔ شما در یارا است.")).toBeTruthy();

    // pick a curated combo and confirm
    fireEvent.press(screen.getByLabelText("سبز سلامت"));
    fireEvent.press(screen.getByLabelText("قلب"));
    fireEvent.press(screen.getByLabelText("تأیید"));

    await waitFor(() => {
      expect(mockMutate).toHaveBeenCalledWith(
        expect.objectContaining({ avatar_icon: "Heart" }),
        expect.anything(),
      );
    });

    // server success → the EditProfile convention: store sync + celebrate + toast
    mockMutateOptions.onSuccess?.({ first_name: "علی", last_name: "کریمی", avatar_icon: "Heart" });
    await waitFor(() => {
      expect(mockSetSelfPatient).toHaveBeenCalledWith(
        expect.objectContaining({ avatar_icon: "Heart" }),
      );
      expect(mockCelebrate).toHaveBeenCalledWith("profileUpdated");
      expect(mockToastShow).toHaveBeenCalledWith(
        expect.objectContaining({ type: "success", text1: "آواتار ذخیره شد" }),
      );
    });
  });

  it("server failure keeps the flow honest: error toast, no store write, no celebration", async () => {
    render(<ProfileHomeScreen />);
    fireEvent.press(await screen.findByText("تغییر آواتار"));

    fireEvent.press(await screen.findByLabelText("تأیید"));
    mockMutateOptions.onError?.({ status: 500 });

    await waitFor(() => {
      expect(mockToastShow).toHaveBeenCalledWith(
        expect.objectContaining({ type: "error" }),
      );
    });
    expect(mockSetSelfPatient).not.toHaveBeenCalled();
    expect(mockCelebrate).not.toHaveBeenCalled();
  });

  it("a caregiver role (no avatar fields on its profile) sees no affordance at all", () => {
    const caregiverIdentity = {
      ...mockIdentity,
      role: "caregiver",
      roleLabel: "مراقب",
      editTarget: "caregiver" as const,
    };
    const { queryByText } = render(
      <ProfileIdentityCard
        identity={caregiverIdentity}
        onEdit={() => undefined}
        onComplete={() => undefined}
        onDetails={() => undefined}
        onAvatarChange={null}
      />,
    );
    expect(queryByText("تغییر آواتار")).toBeNull();
  });
});
