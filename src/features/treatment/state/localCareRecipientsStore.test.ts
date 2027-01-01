import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  isLocalCareRecipientId,
  useLocalCareRecipientsStore,
} from "./localCareRecipientsStore";
import { STORAGE_KEYS } from "@/src/lib/storage/keys";

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
  },
}));

const mockGetItem = AsyncStorage.getItem as jest.Mock;
const mockSetItem = AsyncStorage.setItem as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  useLocalCareRecipientsStore.getState().resetForTests();
});

describe("localCareRecipientsStore (FEAT-002 R-03)", () => {
  it("persists a wizard-created person on this device only", async () => {
    const record = await useLocalCareRecipientsStore
      .getState()
      .addRecipient({
        id: "care-recipient-123",
        name: "مادر",
        subtitle: "فرد تحت مراقبت",
        avatarPersona: "woman",
        avatarColor: "mint",
      });

    expect(record.name).toBe("مادر");
    expect(mockSetItem).toHaveBeenCalledWith(
      STORAGE_KEYS.LOCAL_CARE_RECIPIENTS,
      expect.stringContaining("care-recipient-123"),
    );
    expect(mockSetItem).toHaveBeenCalledWith(
      STORAGE_KEYS.LOCAL_CARE_RECIPIENTS,
      expect.stringContaining("مادر"),
    );
  });

  it("deduplicates by id instead of stacking copies", async () => {
    const store = useLocalCareRecipientsStore.getState();
    await store.addRecipient({ id: "care-recipient-1", name: "پدر" });
    await store.addRecipient({ id: "care-recipient-1", name: "پدر" });

    expect(useLocalCareRecipientsStore.getState().recipients).toHaveLength(1);
  });

  it("hydrates previously saved people from AsyncStorage", async () => {
    mockGetItem.mockResolvedValueOnce(
      JSON.stringify([
        {
          id: "care-recipient-9",
          name: "مادربزرگ",
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ]),
    );

    await useLocalCareRecipientsStore.getState().hydrate();

    expect(
      useLocalCareRecipientsStore.getState().recipients.map((r) => r.name),
    ).toEqual(["مادربزرگ"]);
  });

  it("recognizes device-local ids and rejects server ids", () => {
    expect(isLocalCareRecipientId("care-recipient-1700000000000")).toBe(true);
    expect(isLocalCareRecipientId("8f14e45f-ea0c-4a03-9c2d-1234567890ab")).toBe(
      false,
    );
    expect(isLocalCareRecipientId(null)).toBe(false);
    expect(isLocalCareRecipientId(undefined)).toBe(false);
  });
});
