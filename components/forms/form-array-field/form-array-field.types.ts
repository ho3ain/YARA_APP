import { ReactNode } from "react";
import {
    Control,
    FieldArrayWithId,
    FieldValues,
    UseFieldArrayReturn,
} from "react-hook-form";

export interface FormArrayFieldRenderProps<
  TFieldValues extends FieldValues,
  TName extends string,
> {
  fields: FieldArrayWithId<TFieldValues, TName, "id">[];
  append: UseFieldArrayReturn<TFieldValues, TName>["append"];
  remove: UseFieldArrayReturn<TFieldValues, TName>["remove"];
}

export interface FormArrayFieldProps<
  TFieldValues extends FieldValues,
  TName extends string,
> {
  name: TName;
  control: Control<TFieldValues>;
  children: (
    props: FormArrayFieldRenderProps<TFieldValues, TName>,
  ) => ReactNode;
}
