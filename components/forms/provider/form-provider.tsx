import { FieldValues, FormProvider } from "react-hook-form";
import { FormProviderWrapperProps } from "./form-provider.types";

export function FormProviderWrapper<T extends FieldValues>({
  methods,
  children,
}: FormProviderWrapperProps<T>) {
  return <FormProvider {...methods}>{children}</FormProvider>;
}
