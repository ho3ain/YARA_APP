import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Spacer } from "@/src/components/ui/Spacer";
import React from "react";

type TreatmentEmptyStateProps = {
  title: string;
  description: string;
  buttonLabel: string;
  onPressStart: () => void;
};

export function TreatmentEmptyState({
  title,
  description,
  buttonLabel,
  onPressStart,
}: TreatmentEmptyStateProps) {
  return (
    <Card variant="outlined" padding="lg" style={{ alignItems: "center" }}>
      <AppText variant="headingSm" color="primary" align="center">
        {title}
      </AppText>
      <Spacer size={8} />
      <AppText variant="bodyMd" color="secondary" align="center">
        {description}
      </AppText>
      <Spacer size={16} />
      <Button
        title={buttonLabel}
        variant="primary"
        fullWidth
        onPress={onPressStart}
      />
    </Card>
  );
}
