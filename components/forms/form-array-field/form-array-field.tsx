import { FieldValues, useFieldArray } from "react-hook-form";
import { FormArrayFieldProps } from "./form-array-field.types";

export function FormArrayField<
  TFieldValues extends FieldValues,
  TName extends string,
>({ name, control, children }: FormArrayFieldProps<TFieldValues, TName>) {
  const { fields, append, remove } = useFieldArray({
    control,
    name,
  });

  return children({
    fields,
    append,
    remove,
  });
}
