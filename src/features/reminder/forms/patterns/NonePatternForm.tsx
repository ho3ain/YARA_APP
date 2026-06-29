import { AppText } from "@/src/components/ui/AppText";
import React from "react";
import { NonePattern } from "../types/pattern.types";
import { PatternFormProps } from "../types/patternForm.contract";

export function NonePatternForm({
  onValidationChange,
}: PatternFormProps<NonePattern>) {
  React.useEffect(() => {
    onValidationChange?.(true);
  }, []);

  return (
    <AppText variant="bodyMd">
      برای این یادآور زمان‌بندی مشخصی تنظیم نشده است.
    </AppText>
  );
}
