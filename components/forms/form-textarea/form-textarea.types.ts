import { InputProps } from "@/components/ui/input/input.types";
import { Control, FieldValues, Path, RegisterOptions } from "react-hook-form";

export interface FormTextareaProps<T extends FieldValues> extends Omit<
  InputProps,
  "value" | "onChangeText" | "error" | "multiline"
> {
  name: Path<T>;
  control: Control<T>;
  rules?: RegisterOptions<T>;
  label?: string;
  helperText?: string;
  required?: boolean;
  numberOfLines?: number;
}
