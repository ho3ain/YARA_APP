import { act, renderHook } from "@testing-library/react-native";

import { useAccountStore } from "@/src/app/state/accountStore";
import { useProgressStore } from "@/src/features/progress/state/progressStore";

import { useTreatmentProgressSummary } from "./useTreatmentProgressSummary";

const mockPersonsHook = jest.fn();
const mockPersonsRefetch = jest.fn();

jest.mock("@/src/features/progress/hooks/useProgress", () => ({
  useProgressPersons: (enabled = true) => mockPersonsHook(enabled),
  useProgressSubject: () => ({ person: null, patientId: null }),
  useProgressLayout: () => ({
    data: undefined,
    isLoading: false,
    isError: false,
    error: null,
    isFetching: false,
    refetch: jest.fn(),
  }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  useAccountStore.getState().clearAccount();
  useProgressStore.setState({
    patientId: null,
    tab: "medications",
    mode: null,
    shareCode: null,
  });
  mockPersonsHook.mockImplementation((enabled = true) => ({
    data: undefined,
    isPending: true,
    isLoading: false,
    isError: false,
    error: null,
    isFetching: false,
    refetch: mockPersonsRefetch,
    fetchStatus: enabled ? "fetching" : "idle",
  }));
});

describe("useTreatmentProgressSummary patient context", () => {
  it("does not rediscover a known-absent self profile from the Profile hub", async () => {
    const store = useAccountStore.getState();
    store.setAccountInfo({
      userId: "user-1",
      email: "patient@example.com",
      role: "patient",
    });
    store.setSelfPatientStatus("absent");

    const { result } = renderHook(() => useTreatmentProgressSummary());

    expect(mockPersonsHook).toHaveBeenCalledWith(false);
    expect(result.current.state).toBe("unavailable");
    expect(result.current.unavailableReason).toBe("no_profile");

    await act(async () => {
      await result.current.refetch();
    });
    expect(mockPersonsRefetch).not.toHaveBeenCalled();
  });
});
