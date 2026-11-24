import { useEffect, useState } from "react";
import { useInfiniteQuery, useQueries, useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/src/app/state/authStore";
import { getProfessional } from "@/src/features/professionals/api";
import { useRecentDoctors } from "./recentDoctors";
import {
  directoryOptions,
  type DirectoryOptionKind,
  discoverDoctors,
  listPharmacies,
  medicationInteractions,
  medicationReference,
  searchMedicationReferences,
  type CatalogFilters,
} from "./api";
import type { DirectoryFilters } from "@/src/features/professionals/types";
export function useDebouncedText(value: string, delay = 350) {
  const [result, setResult] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setResult(value.trim()), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return result;
}
export function useHubIdentity() {
  const user = useAuthStore((s) => s.user);
  return {
    userId: user?.user_id ?? null,
    isPatient: user?.role === "patient",
    canReadCatalog: ["patient", "caregiver", "pharmacist"].includes(
      String(user?.role),
    ),
    canReadPharmacies: ["patient", "caregiver", "pharmacist", "admin"].includes(
      String(user?.role),
    ),
  };
}
export function useDoctorSearch(
  filters: Omit<DirectoryFilters, "role">,
  enabled: boolean,
) {
  return useInfiniteQuery({
    queryKey: ["health-hubs", "doctor-search", filters],
    queryFn: ({ pageParam, signal }) =>
      discoverDoctors(filters, pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    enabled,
    retry: false,
    staleTime: 0,
  });
}
export function useMedicationCatalog(
  filters: CatalogFilters,
  enabled: boolean,
) {
  const { userId, canReadCatalog } = useHubIdentity();
  return useInfiniteQuery({
    queryKey: ["health-hubs", userId, "catalog", filters],
    queryFn: ({ pageParam, signal }) =>
      searchMedicationReferences(filters, pageParam, signal),
    initialPageParam: 0,
    getNextPageParam: (last) =>
      last.offset + last.limit < last.total
        ? last.offset + last.limit
        : undefined,
    enabled: enabled && canReadCatalog,
    retry: false,
    staleTime: 30_000,
  });
}
export function useMedicationReference(id: string) {
  const { userId, canReadCatalog } = useHubIdentity();
  return useQuery({
    queryKey: ["health-hubs", userId, "medication", id],
    queryFn: ({ signal }) => medicationReference(id, signal),
    enabled: canReadCatalog,
    retry: false,
    staleTime: 0,
  });
}
export function useDrugInteractions(id: string, enabled: boolean) {
  const { userId, isPatient } = useHubIdentity();
  return useQuery({
    queryKey: ["health-hubs", userId, "interactions", id],
    queryFn: ({ signal }) => medicationInteractions(id, signal),
    enabled: enabled && isPatient,
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });
}
export function usePharmacyDirectory(search: string) {
  const { userId, canReadPharmacies } = useHubIdentity();
  return useInfiniteQuery({
    queryKey: ["health-hubs", userId, "pharmacies", search],
    queryFn: ({ pageParam, signal }) =>
      listPharmacies(search, pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.limit < last.total ? last.page + 1 : undefined,
    enabled: canReadPharmacies,
    retry: false,
    staleTime: 0,
  });
}
export function useRecentDoctorProfiles() {
  const { userId } = useHubIdentity();
  const state = useRecentDoctors();
  const ids = state?.owner === userId ? state?.ids || [] : [];
  const queries = useQueries({
    queries: ids.map((id) => ({
      queryKey: ["public-professionals", "detail", id],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        getProfessional(id, signal),
      staleTime: 0,
      retry: false,
    })),
  });
  const queryList = Array.isArray(queries) ? queries : [];
  return {
    items: queryList.flatMap((q) =>
      q?.data && !q.isError && q.data.role === "doctor" ? [q.data] : [],
    ),
    isLoading: queryList.some((q) => q?.isPending),
    isError: queryList.some(
      (q) =>
        q?.isError &&
        ![403, 404].includes(
          Number((q.error as { status?: number } | null)?.status),
        ),
    ),
    retry: () => queryList.forEach((q) => void q?.refetch?.()),
    clear: state?.clear || (() => {}),
  };
}

/** Lazy reference lookup: no request until the user opens a concrete picker. */
export function useDirectoryOptions(
  kind: DirectoryOptionKind,
  enabled: boolean,
) {
  return useInfiniteQuery({
    queryKey: ["health-hubs", "directory-options", kind],
    queryFn: ({ pageParam, signal }) =>
      directoryOptions(kind, pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    enabled,
    retry: false,
    staleTime: 0,
  });
}
