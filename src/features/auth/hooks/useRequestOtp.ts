import { useMutation } from "@tanstack/react-query";
import { authApi } from "@/src/lib/api";

type RequestOtpPayload = { phone: string };

type UseRequestOtpOptions = {
  onSuccess?: (data: { message: string }) => void;
  onError?: (error: unknown) => void;
};

export function useRequestOtp(options: UseRequestOtpOptions = {}) {
  return useMutation<{ message: string }, unknown, RequestOtpPayload>({
    mutationFn: (payload) => authApi.requestOtp(payload),
    onSuccess: options.onSuccess,
    onError: options.onError,
  });
}
