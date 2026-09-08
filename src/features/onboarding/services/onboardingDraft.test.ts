/**
 * Onboarding draft — §16 persistence lifecycle, at the layer where the
 * guarantees actually live (the storage adapter):
 *   - round-trip
 *   - account isolation: another user's draft is discarded, not shown
 *   - corrupt storage = no draft, never a crash
 *   - explicit clear (completion / skip / logout path)
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  clearOnboardingDraft,
  loadOnboardingDraft,
  saveOnboardingDraft,
} from "./onboardingDraft";

const mockedStorage = AsyncStorage as unknown as {
  getItem: jest.Mock;
  setItem: jest.Mock;
  removeItem: jest.Mock;
};

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
    removeItem: jest.fn(async () => undefined),
  },
}));

const DRAFT = {
  user_id: "user-A",
  nickname: "مامان",
  first_name: "مریم",
  last_name: "رضایی",
  date_of_birth: "1994-08-03",
};

describe("onboardingDraft", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("round-trips a draft for its owner", async () => {
    mockedStorage.getItem.mockResolvedValueOnce(JSON.stringify(DRAFT));
    const draft = await loadOnboardingDraft("user-A");
    expect(draft).toEqual(DRAFT);
  });

  it("discards another account's draft instead of showing it (no cross-account leak)", async () => {
    mockedStorage.getItem.mockResolvedValueOnce(JSON.stringify(DRAFT));
    const draft = await loadOnboardingDraft("user-B");
    expect(draft).toBeNull();
    expect(mockedStorage.removeItem).toHaveBeenCalledWith(
      "salamat.onboarding_draft",
    );
  });

  it("treats corrupt storage as no draft", async () => {
    mockedStorage.getItem.mockResolvedValueOnce("{not-json");
    const draft = await loadOnboardingDraft("user-A");
    expect(draft).toBeNull();
  });

  it("saves under the canonical key", async () => {
    await saveOnboardingDraft(DRAFT);
    expect(mockedStorage.setItem).toHaveBeenCalledWith(
      "salamat.onboarding_draft",
      JSON.stringify(DRAFT),
    );
  });

  it("clears explicitly (completion / skip / logout lifecycle)", async () => {
    await clearOnboardingDraft();
    expect(mockedStorage.removeItem).toHaveBeenCalledWith(
      "salamat.onboarding_draft",
    );
  });
});
