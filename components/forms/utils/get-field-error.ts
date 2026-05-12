import { FieldErrors } from "react-hook-form";

export function getFieldError(
  errors: FieldErrors,
  name: string,
): string | undefined {
  const keys = name.split(".");
  let current: any = errors;

  for (const key of keys) {
    current = current?.[key];
  }

  return current?.message as string | undefined;
}
