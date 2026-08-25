import { useMutation } from "@tanstack/react-query";
import { authApi } from "@/src/lib/api";
import type { RegisterRequest, RegisterResponse } from "../types/auth.types";

type UseRegisterOptions = {
  onSuccess?: (data: RegisterResponse) => void;
  onError?: (error: unknown) => void;
};

export function useRegister(options: UseRegisterOptions = {}) {
  return useMutation<RegisterResponse, unknown, RegisterRequest>({
    mutationFn: (payload) => authApi.registerPatient(payload),
    onSuccess: options.onSuccess,
    onError: options.onError,
  });
}
