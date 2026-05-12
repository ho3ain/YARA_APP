import { Control, FieldValues, Path } from "react-hook-form";

export interface RadioOption {
  label: string;
  value: string;
}

export interface FormRadioGroupProps<T extends FieldValues> {
  name: Path<T>;
  control: Control<T>;
  label?: string;
  helperText?: string;
  required?: boolean;
  options: RadioOption[];
  direction?: "column" | "row";
}
