import { useMutation } from "@tanstack/react-query";
import { authApi } from "@/src/lib/api";
import type { LoginRequest, LoginResponse } from "../types/auth.types";

type UseLoginOptions = {
  onSuccess?: (data: LoginResponse) => void;
  onError?: (error: unknown) => void;
};

export function useLogin(options: UseLoginOptions = {}) {
  return useMutation<LoginResponse, unknown, LoginRequest>({
    mutationFn: (payload) => authApi.login(payload),
    onSuccess: options.onSuccess,
    onError: options.onError,
  });
}
