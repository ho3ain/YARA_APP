/**
 * Auth-related types — matches Backend V1.0.0 contract.
 *
 * See: api context/phase-4c/AUTHENTICATION.md
 */

export type UserRole =
  | "patient"
  | "caregiver"
  | "pharmacist"
  | "doctor"
  | "admin"
  | "support";

export type AuthUser = {
  user_id: string;
  email: string;
  role: UserRole;
  onboarding_completed?: boolean;
  preferred_language?: string;
  created_at?: string;
};

export type LoginRequest = {
  email: string;
  password: string;
};

export type RegisterRequest = {
  email: string;
  phone_number: string;
  password: string;
};

export type RegisterResponse = {
  user_id: string;
  email: string;
  role: UserRole;
};

export type LoginResponse = {
  access_token: string;
  refresh_token: string;
  user: AuthUser;
};

export type RefreshRequest = {
  refresh_token: string;
};

export type RefreshResponse = {
  access_token: string;
  refresh_token: string;
  user?: AuthUser;
};

export type ForgotPasswordRequest = {
  email: string;
};

export type LogoutResponse = {
  message: string;
};

export type MeResponse = AuthUser;
