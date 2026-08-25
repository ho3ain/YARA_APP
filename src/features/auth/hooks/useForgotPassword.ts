import { useMutation } from "@tanstack/react-query";
import { authApi } from "@/src/lib/api";
import type { ForgotPasswordRequest } from "../types/auth.types";

type UseForgotPasswordOptions = {
  onSuccess?: () => void;
  onError?: (error: unknown) => void;
};

export function useForgotPassword(options: UseForgotPasswordOptions = {}) {
  return useMutation<{ message: string }, unknown, ForgotPasswordRequest>({
    mutationFn: (payload) => authApi.forgotPassword(payload),
    onSuccess: options.onSuccess,
    onError: options.onError,
  });
}
