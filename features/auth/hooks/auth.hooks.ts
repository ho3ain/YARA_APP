import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authApi } from "../api/auth.api";
import { authKeys } from "../keys/auth.keys";
import { LoginDto, RegisterDto } from "../types/auth.types";

export function useCurrentUser(enabled = true) {
  return useQuery({
    queryKey: authKeys.me,
    queryFn: authApi.me,
    enabled,
    retry: false,
  });
}

export function useLoginMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: LoginDto) => authApi.login(data),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: authKeys.me,
      });
    },
  });
}

export function useRegisterMutation() {
  return useMutation({
    mutationFn: (data: RegisterDto) => authApi.registerPatient(data),
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: authApi.logout,

    onSuccess: async () => {
      queryClient.removeQueries({
        queryKey: authKeys.me,
      });
    },
  });
}
