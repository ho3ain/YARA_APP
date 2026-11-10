import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useAuthStore } from "@/src/app/state/authStore";
import { getProfessional } from "@/src/features/professionals/api";
import {
  directoryOptions,
  discoverDoctors,
  medicationInteractions,
  searchMedicationReferences,
} from "./api";
import {
  useDirectoryOptions,
  useDebouncedText,
  useDoctorSearch,
  useDrugInteractions,
  useMedicationCatalog,
  useRecentDoctorProfiles,
} from "./hooks";
import { useRecentDoctors } from "./recentDoctors";
jest.mock("./api", () => ({
  directoryOptions: jest.fn(),
  discoverDoctors: jest.fn(),
  medicationInteractions: jest.fn(),
  searchMedicationReferences: jest.fn(),
}));
jest.mock("@/src/features/professionals/api", () => ({
  getProfessional: jest.fn(),
}));
jest.mock("@/src/lib/api", () => ({
  accessTokenStore: { set: jest.fn(), clear: jest.fn() },
}));
const ID = "e05871f8-37db-4b50-a7e4-559ca799fd42";
const setUser = (
  role: "patient" | "caregiver" | "doctor" = "patient",
  id = "qa-owner",
) =>
  useAuthStore.setState({
    status: "authenticated",
    user: { user_id: id, email: "qa@example.invalid", role },
  });
function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}
beforeEach(() => {
  jest.clearAllMocks();
  setUser();
  useRecentDoctors.getState().clear();
});
afterEach(() => {
  jest.useRealTimers();
});
it("debounces network search for 350 ms and clears pending timers", () => {
  jest.useFakeTimers();
  const h = renderHook<string, { value: string }>(
    ({ value }) => useDebouncedText(value),
    {
      initialProps: { value: "" },
    },
  );
  h.rerender({ value: "نام" });
  act(() => jest.advanceTimersByTime(349));
  expect(h.result.current).toBe("");
  h.rerender({ value: "نام پزشک" });
  act(() => jest.advanceTimersByTime(350));
  expect(h.result.current).toBe("نام پزشک");
  h.unmount();
});
it("does not request a doctor search before the user searches or filters", () => {
  const { wrapper } = setup();
  renderHook(() => useDoctorSearch({}, false), { wrapper });
  expect(discoverDoctors).not.toHaveBeenCalled();
});
it("forwards doctor filters and pagination to real read adapters", async () => {
  jest
    .mocked(discoverDoctors)
    .mockResolvedValue({ items: [], page: 1, hasMore: false });
  const { wrapper } = setup();
  const h = renderHook(() => useDoctorSearch({ city: "شهر" }, true), {
    wrapper,
  });
  await waitFor(() => expect(h.result.current.isSuccess).toBe(true));
  expect(discoverDoctors).toHaveBeenCalledWith(
    { city: "شهر" },
    1,
    expect.any(AbortSignal),
  );
});
it("gates protected catalog reads for an unsupported role", () => {
  setUser("doctor");
  const { wrapper } = setup();
  renderHook(() => useMedicationCatalog({}, true), { wrapper });
  expect(searchMedicationReferences).not.toHaveBeenCalled();
});
it("does not check interactions without an explicit request", () => {
  const { wrapper } = setup();
  renderHook(() => useDrugInteractions(ID, false), { wrapper });
  expect(medicationInteractions).not.toHaveBeenCalled();
});
it("does not infer a caregiver patient context", () => {
  setUser("caregiver");
  const { wrapper } = setup();
  renderHook(() => useDrugInteractions(ID, true), { wrapper });
  expect(medicationInteractions).not.toHaveBeenCalled();
});
it("isolates private interaction results by user and does not retain them after unmount", async () => {
  jest.mocked(medicationInteractions).mockResolvedValue([]);
  const { wrapper, client } = setup();
  const h = renderHook(() => useDrugInteractions(ID, true), { wrapper });
  await waitFor(() => expect(h.result.current.isSuccess).toBe(true));
  const key = ["health-hubs", "qa-owner", "interactions", ID];
  expect(client.getQueryData(key)).toEqual([]);
  h.unmount();
  await waitFor(() => expect(client.getQueryData(key)).toBeUndefined());
});
it("keeps only real viewed UUIDs, bounded/deduplicated and session-scoped", () => {
  const store = useRecentDoctors.getState();
  store.record("qa-owner", "invalid");
  expect(useRecentDoctors.getState().ids).toEqual([]);
  for (let i = 0; i < 8; i++)
    store.record("qa-owner", `e05871f8-37db-4b50-a7e4-559ca799fd4${i}`);
  expect(useRecentDoctors.getState().ids).toHaveLength(6);
  store.record("qa-owner", ID);
  store.record("qa-owner", ID);
  expect(
    useRecentDoctors.getState().ids.filter((id) => id === ID),
  ).toHaveLength(1);
  useAuthStore.getState().setUnauthenticated();
  expect(useRecentDoctors.getState().ids).toEqual([]);
});
it("clears prior account history when the account changes", () => {
  useRecentDoctors.getState().record("qa-owner", ID);
  setUser("patient", "qa-other");
  expect(useRecentDoctors.getState().ids).toEqual([]);
});
it("does not expose a stale cached history profile after publication is withdrawn", async () => {
  useRecentDoctors.getState().record("qa-owner", ID);
  jest.mocked(getProfessional).mockRejectedValue({ status: 404 });
  const { wrapper, client } = setup();
  client.setQueryData(["public-professionals", "detail", ID], {
    id: ID,
    role: "doctor",
    display_name: "STALE",
  });
  const h = renderHook(() => useRecentDoctorProfiles(), { wrapper });
  await waitFor(() => expect(jest.mocked(getProfessional)).toHaveBeenCalled());
  await waitFor(() => expect(h.result.current.items).toEqual([]));
  expect(h.result.current.isError).toBe(false);
});

it("fetches curated options only on explicit picker opening", async () => {
  jest.mocked(directoryOptions).mockResolvedValue({
    items: [],
    total: 0,
    page: 1,
    limit: 100,
    hasMore: false,
  });
  const { wrapper } = setup();
  const root = renderHook(
    ({ enabled }: { enabled: boolean }) => useDirectoryOptions("city", enabled),
    { initialProps: { enabled: false }, wrapper },
  );
  expect(directoryOptions).not.toHaveBeenCalled();
  root.rerender({ enabled: true });
  await waitFor(() => expect(root.result.current.isSuccess).toBe(true));
  expect(directoryOptions).toHaveBeenCalledWith("city", 1, expect.anything());
});
