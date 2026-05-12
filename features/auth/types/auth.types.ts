export interface LoginDto {
  email: string;
  password: string;
}

export interface RegisterDto {
  email: string;
  phone_number: string;
  password: string;
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
}
