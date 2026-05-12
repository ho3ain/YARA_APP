import { Button } from "@/components/ui";
import { FormSubmitProps } from "./form-submit.types";

export function FormSubmit({
  title,
  loading,
  disabled,
  onPress,
}: FormSubmitProps) {
  return (
    <Button
      title={title}
      loading={loading}
      disabled={disabled}
      onPress={onPress}
      fullWidth
    />
  );
}
