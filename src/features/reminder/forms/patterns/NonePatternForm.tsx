import { AppText } from "@/src/components/ui/AppText";
import React from "react";
import { NonePattern } from "../types/pattern.types";
import { PatternFormProps } from "../types/patternForm.contract";

export function NonePatternForm({
  onValidationChange,
}: PatternFormProps<NonePattern>) {
  const onValidationChangeRef = React.useRef(onValidationChange);
  React.useEffect(() => {
    onValidationChangeRef.current = onValidationChange;
  });

  React.useEffect(() => {
    onValidationChangeRef.current?.(true);
  }, []);

  return (
    <AppText variant="bodyMd">
      برای این یادآور زمان‌بندی مشخصی تنظیم نشده است.
    </AppText>
  );
}
