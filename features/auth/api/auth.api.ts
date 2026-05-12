// features/auth/api/auth.api.ts
import { apiClient } from "@/services/api/client";
import { tokenStorage } from "@/services/api/token-storage";
import type { AuthResponse, LoginDto, RegisterDto } from "../types/auth.types";

export const authApi = {
  async login(data: LoginDto): Promise<AuthResponse> {
    const res = await apiClient.post<AuthResponse>("/auth/login", data);
    await tokenStorage.setTokens(res.data);
    return res.data;
  },

  async registerPatient(data: RegisterDto) {
    const res = await apiClient.post("/auth/register/patient", data);
    return res.data;
  },

  async registerPharmacist(data: RegisterDto) {
    const res = await apiClient.post("/auth/register/pharmacist", data);
    return res.data;
  },

  async me() {
    // اگر بک‌اند شما POST است، این را به post تغییر بده
    const res = await apiClient.get("/auth/me");
    return res.data;
  },

  async logout() {
    const refresh_token = await tokenStorage.getRefreshToken();

    try {
      if (refresh_token) {
        await apiClient.post("/auth/logout", { refresh_token });
      }
    } finally {
      // حتی اگر درخواست logout خطا داد، توکن‌ها باید پاک شوند
      await tokenStorage.clearTokens();
    }
  },
};
