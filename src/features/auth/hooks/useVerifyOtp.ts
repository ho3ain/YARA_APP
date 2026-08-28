import { useMutation } from "@tanstack/react-query";
import { authApi } from "@/src/lib/api";
import type { LoginResponse } from "../types/auth.types";

type VerifyOtpPayload = { phone: string; code: string };

type UseVerifyOtpOptions = {
  onSuccess?: (data: LoginResponse) => void;
  onError?: (error: unknown) => void;
};

export function useVerifyOtp(options: UseVerifyOtpOptions = {}) {
  return useMutation<LoginResponse, unknown, VerifyOtpPayload>({
    mutationFn: (payload) => authApi.verifyOtp(payload),
    onSuccess: options.onSuccess,
    onError: options.onError,
  });
}
