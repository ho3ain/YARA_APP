import { FieldPath, FieldValues, UseFormSetError } from "react-hook-form";
import { normalizeServerErrors } from "./normalize-server-errors";

export function setFormServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
): string | undefined {
  const normalized = normalizeServerErrors(error);

  Object.entries(normalized.fieldErrors).forEach(([field, message]) => {
    setError(field as FieldPath<T>, {
      type: "server",
      message,
    });
  });

  return normalized.formError;
}
