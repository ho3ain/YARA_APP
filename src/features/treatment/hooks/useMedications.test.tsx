import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import React from "react";

import { useAccountStore } from "@/src/app/state/accountStore";
import { SalamatError } from "@/src/lib/api/errors";
import { medicationApi } from "@/src/lib/api/endpoints/medication";

import { usePatientMedications } from "./useMedications";

jest.mock("@/src/lib/api/endpoints/medication", () => ({
  medicationApi: {
    listPatientMedications: jest.fn(),
  },
}));

function wrapper({ children }: { children: React.ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
    },
  });
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  useAccountStore.getState().clearAccount();
  (medicationApi.listPatientMedications as jest.Mock).mockResolvedValue([]);
});

describe("usePatientMedications patient context", () => {
  it("gates the implicit-self list when the self profile is known absent", async () => {
    useAccountStore.getState().setSelfPatientStatus("absent");

    const { result } = renderHook(() => usePatientMedications(), { wrapper });
    await act(async () => {});

    expect(medicationApi.listPatientMedications).not.toHaveBeenCalled();
    expect(result.current.isLoading).toBe(false);
    expect(result.current.isError).toBe(false);
  });

  it("does not let a manual refetch bypass the known-absent self profile gate", async () => {
    useAccountStore.getState().setSelfPatientStatus("absent");

    const { result } = renderHook(() => usePatientMedications(), { wrapper });
    await act(async () => {
      await result.current.refetch();
    });

    expect(medicationApi.listPatientMedications).not.toHaveBeenCalled();
    expect(result.current.isError).toBe(false);
  });

  it("learns absent from an implicit PATIENT_PROFILE_REQUIRED and stops repeating it", async () => {
    (medicationApi.listPatientMedications as jest.Mock).mockRejectedValue(
      new SalamatError(
        "PATIENT_PROFILE_REQUIRED",
        "Self patient profile not found",
        404,
      ),
    );

    const { result } = renderHook(() => usePatientMedications(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(useAccountStore.getState().selfPatientStatus).toBe("absent");
    expect(medicationApi.listPatientMedications).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.refetch();
    });

    expect(medicationApi.listPatientMedications).toHaveBeenCalledTimes(1);
  });

  it("still resolves an explicitly selected patient", async () => {
    useAccountStore.getState().setSelfPatientStatus("absent");

    const { result } = renderHook(
      () => usePatientMedications("patient-42"),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(medicationApi.listPatientMedications).toHaveBeenCalledWith(
      "patient-42",
    );
  });

  it("honours a caller gate for routes answered by a local record", async () => {
    const { result } = renderHook(
      () => usePatientMedications(undefined, { enabled: false }),
      { wrapper },
    );
    await act(async () => {});

    expect(medicationApi.listPatientMedications).not.toHaveBeenCalled();
    expect(result.current.isLoading).toBe(false);
  });
});
