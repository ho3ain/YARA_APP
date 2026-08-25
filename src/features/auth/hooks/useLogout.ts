import { useMutation } from "@tanstack/react-query";
import { authApi } from "@/src/lib/api";

type UseLogoutOptions = {
  onSuccess?: () => void;
  onError?: (error: unknown) => void;
};

export function useLogout(options: UseLogoutOptions = {}) {
  return useMutation<{ message: string }, unknown, void>({
    mutationFn: () => authApi.logout(),
    onSuccess: options.onSuccess,
    onError: options.onError,
  });
}
