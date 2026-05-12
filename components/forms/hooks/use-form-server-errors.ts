import { useState } from "react";
import { FieldValues, UseFormSetError } from "react-hook-form";
import { setFormServerErrors } from "../utils/set-form-server-errors";

export function useFormServerErrors<T extends FieldValues>(
  setError: UseFormSetError<T>,
) {
  const [formError, setFormError] = useState<string | undefined>();

  const applyServerErrors = (error: unknown) => {
    const topLevelError = setFormServerErrors<T>(error, setError);
    setFormError(topLevelError);
  };

  const clearFormError = () => setFormError(undefined);

  return {
    formError,
    setFormError,
    clearFormError,
    applyServerErrors,
  };
}
