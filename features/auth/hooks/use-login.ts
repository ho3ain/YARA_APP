import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authApi } from "../api/auth.api";

export function useLogin() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: authApi.login,

    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["auth", "me"],
      });
    },
  });
}
