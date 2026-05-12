import { ReactNode } from "react";

export interface FormFieldProps {
  label?: string;
  required?: boolean;
  error?: string;
  helperText?: string;
  touched?: boolean;
  dirty?: boolean;
  children: ReactNode;
}
