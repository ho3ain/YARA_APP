import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { bookingApi } from "@/src/lib/api/endpoints/booking";
import { getProfessional, getProfessionals } from "./api";
import type { DirectoryFilters } from "./types";

export function useProfessionalDirectory(filters: DirectoryFilters) {
  return useInfiniteQuery({
    queryKey: ["public-professionals", "directory", filters],
    queryFn: ({ pageParam, signal }) =>
      getProfessionals(filters, pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.limit < last.total ? last.page + 1 : undefined,
    staleTime: 30_000,
    refetchOnMount: "always",
    retry: false,
  });
}
/**
 * FEAT-003 B-01: bookable services for this provider from the real booking
 * endpoint. Query key matches BookingScreen so both surfaces share cache.
 */
export function useProviderServices(providerUserId: string | undefined) {
  return useQuery({
    queryKey: ["booking-services", providerUserId],
    queryFn: () => bookingApi.getProviderServices(providerUserId as string),
    enabled: Boolean(providerUserId),
    retry: false,
  });
}

/**
 * Availability for one returned service (used only to derive «اولین نوبت
 * آزاد» on the profile). Query key matches BookingScreen.
 */
export function useProviderAvailability(
  providerUserId: string | undefined,
  serviceTypeKey: string | undefined,
) {
  return useQuery({
    queryKey: ["booking-availability", providerUserId, serviceTypeKey ?? ""],
    queryFn: () =>
      bookingApi.listAvailability(providerUserId as string, {
        service_type_key: serviceTypeKey,
      }),
    enabled: Boolean(providerUserId && serviceTypeKey),
    retry: false,
  });
}

export function usePublicProfessional(profileId: string) {
  return useQuery({
    queryKey: ["public-professionals", "detail", profileId],
    queryFn: ({ signal }) => getProfessional(profileId, signal),
    staleTime: 0,
    refetchOnMount: "always",
    retry: false,
  });
}
