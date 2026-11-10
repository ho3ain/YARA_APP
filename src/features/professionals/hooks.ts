import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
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
export function usePublicProfessional(profileId: string) {
  return useQuery({
    queryKey: ["public-professionals", "detail", profileId],
    queryFn: ({ signal }) => getProfessional(profileId, signal),
    staleTime: 0,
    refetchOnMount: "always",
    retry: false,
  });
}
