import { useMutation } from "@tanstack/react-query";
import { authApi } from "@/src/lib/api";
import type { LoginResponse } from "../types/auth.types";

type UseDevLoginOptions = {
  onSuccess?: (data: LoginResponse) => void;
  onError?: (error: unknown) => void;
};

export function useDevLogin(options: UseDevLoginOptions = {}) {
  return useMutation<LoginResponse, unknown, void>({
    mutationFn: () => authApi.devLogin(),
    onSuccess: options.onSuccess,
    onError: options.onError,
  });
}
