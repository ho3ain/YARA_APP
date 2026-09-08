/**
 * Intro store — device-scoped first-run flag.
 *
 * The guarantee under test: once seen, the intro never comes back, and
 * `markSeen` is idempotent (bootstrap and the intro CTA both call it).
 * A failed storage read must fail open to "first run", never wedge the
 * app on an unreadable flag.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

import { useIntroStore } from "./introStore";

const mockedStorage = AsyncStorage as unknown as {
  getItem: jest.Mock;
  setItem: jest.Mock;
};

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
  },
}));

describe("introStore", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useIntroStore.setState({ hydrated: false, seen: false });
  });

  it("hydrates to first-run (unseen) on a fresh install", async () => {
    mockedStorage.getItem.mockResolvedValueOnce(null);
    await useIntroStore.getState().hydrate();
    expect(useIntroStore.getState().seen).toBe(false);
    expect(useIntroStore.getState().hydrated).toBe(true);
  });

  it("hydrates to seen for a returning device", async () => {
    mockedStorage.getItem.mockResolvedValueOnce("true");
    await useIntroStore.getState().hydrate();
    expect(useIntroStore.getState().seen).toBe(true);
  });

  it("fails open to first-run when storage is unreadable", async () => {
    mockedStorage.getItem.mockRejectedValueOnce(new Error("disk"));
    await useIntroStore.getState().hydrate();
    expect(useIntroStore.getState().seen).toBe(false);
    expect(useIntroStore.getState().hydrated).toBe(true);
  });

  it("markSeen persists and is idempotent", async () => {
    await useIntroStore.getState().markSeen();
    expect(useIntroStore.getState().seen).toBe(true);
    expect(mockedStorage.setItem).toHaveBeenCalledTimes(1);

    await useIntroStore.getState().markSeen();
    expect(mockedStorage.setItem).toHaveBeenCalledTimes(1);
  });
});
