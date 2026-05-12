import { ReactNode } from "react";
import { FieldValues, UseFormReturn } from "react-hook-form";

export interface FormProviderWrapperProps<T extends FieldValues> {
  methods: UseFormReturn<T>;
  children: ReactNode;
}
