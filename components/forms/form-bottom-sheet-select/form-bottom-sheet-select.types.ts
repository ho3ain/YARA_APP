import { Control, FieldValues, Path } from "react-hook-form";

export interface BottomSheetSelectOption {
  label: string;
  value: string;
}

export interface FormBottomSheetSelectProps<T extends FieldValues> {
  name: Path<T>;
  control: Control<T>;
  label?: string;
  helperText?: string;
  required?: boolean;
  options: BottomSheetSelectOption[];
  placeholder?: string;
  disabled?: boolean;
  title?: string;
}
