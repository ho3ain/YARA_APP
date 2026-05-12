import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authApi } from "../api/auth.api";

export function useLogout() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: authApi.logout,

    onSuccess: () => {
      qc.removeQueries({
        queryKey: ["auth", "me"],
      });
    },
  });
}
