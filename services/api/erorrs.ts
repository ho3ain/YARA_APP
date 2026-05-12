import { AxiosError } from "axios";
import { ApiError } from "./types";

export function normalizeApiError(error: unknown): ApiError {
  if (error instanceof AxiosError) {
    return {
      status: error.response?.status,
      message:
        (error.response?.data as any)?.message ||
        error.message ||
        "Unknown error",
      raw: error,
    };
  }

  return {
    message: "Unknown error",
    raw: error,
  };
}
