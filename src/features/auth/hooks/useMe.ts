import { useQuery } from "@tanstack/react-query";
import { authApi } from "@/src/lib/api";
import type { MeResponse } from "../types/auth.types";

type UseMeOptions = {
  enabled?: boolean;
};

export function useMe(options: UseMeOptions = {}) {
  return useQuery<MeResponse>({
    queryKey: ["auth", "me"],
    queryFn: () => authApi.me(),
    enabled: options.enabled ?? true,
    retry: false,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
