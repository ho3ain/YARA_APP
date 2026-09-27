import { useMutation } from "@tanstack/react-query";
import { authApi } from "@/src/lib/api";
import { refreshTokenStorage } from "@/src/lib/storage/secure";

type UseLogoutOptions = {
  onSuccess?: () => void;
  onError?: (error: unknown) => void;
};

export function useLogout(options: UseLogoutOptions = {}) {
  return useMutation<{ message: string }, unknown, void>({
    // B-FIX: the backend revokes BY refresh token — read the stored token
    // and send it; an empty body can only 400 (contract mismatch, fixed
    // on the backend with idempotent semantics as well).
    mutationFn: async () => {
      const stored = await refreshTokenStorage.get();
      return authApi.logout(stored ?? undefined);
    },
    onSuccess: options.onSuccess,
    onError: options.onError,
  });
}
