export interface AuthTokens {
  access_token: string;
  refresh_token: string;
}

export interface ApiError {
  status?: number;
  message: string;
  code?: string;
  raw?: unknown;
}
