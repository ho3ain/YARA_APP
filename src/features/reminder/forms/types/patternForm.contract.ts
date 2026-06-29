export type PatternFormErrors = Record<string, string | undefined>;

export type PatternFormProps<T> = {
  value: T;
  onChange: (value: T) => void;
  onValidationChange?: (isValid: boolean) => void;
  errors?: PatternFormErrors;
  disabled?: boolean;
};
