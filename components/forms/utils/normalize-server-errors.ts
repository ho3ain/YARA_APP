export type ServerFieldErrors = Record<string, string | string[]>;

export interface NormalizedServerErrors {
  formError?: string;
  fieldErrors: Record<string, string>;
}

export function normalizeServerErrors(input: unknown): NormalizedServerErrors {
  if (!input || typeof input !== "object") {
    return { fieldErrors: {}, formError: "Something went wrong" };
  }

  const data = input as any;

  if (data.fieldErrors && typeof data.fieldErrors === "object") {
    const mapped: Record<string, string> = {};

    Object.entries(data.fieldErrors).forEach(([key, value]) => {
      if (Array.isArray(value)) {
        mapped[key] = String(value[0] ?? "");
      } else {
        mapped[key] = String(value ?? "");
      }
    });

    return {
      formError: data.formError,
      fieldErrors: mapped,
    };
  }

  if (data.errors && typeof data.errors === "object") {
    const mapped: Record<string, string> = {};

    Object.entries(data.errors).forEach(([key, value]) => {
      if (Array.isArray(value)) {
        mapped[key] = String(value[0] ?? "");
      } else if (
        typeof value === "object" &&
        value !== null &&
        "message" in value
      ) {
        mapped[key] = String((value as any).message ?? "");
      } else {
        mapped[key] = String(value ?? "");
      }
    });

    return {
      formError: data.message || data.formError,
      fieldErrors: mapped,
    };
  }

  return {
    formError: data.message || "Something went wrong",
    fieldErrors: {},
  };
}
