import axios from "axios";

import { AppError } from "./AppError";

export function normalizeError(error: unknown): AppError {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;

    const message =
      error.response?.data?.message || error.message || "Network error";

    return new AppError(message, {
      status,
    });
  }

  if (error instanceof Error) {
    return new AppError(error.message);
  }

  return new AppError("Unknown error");
}
