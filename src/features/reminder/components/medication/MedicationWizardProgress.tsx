import React from "react";
import { View } from "react-native";
import { useAppTheme } from "@/src/theme/useAppTheme";

/** Progress follows the wizard's seven logical stages, including the optional advanced stage. */
export function MedicationWizardProgress({ step, total = 7, label = "پیشرفت ثبت برنامه دارویی" }: { step: number; total?: number; label?: string }) {
  const theme = useAppTheme();
  const current = Math.max(1, Math.min(total, step));
  return <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: total, now: current }} style={{ height: theme.spacing.xs, backgroundColor: theme.colors.border.secondary, borderRadius: theme.radius.pill, overflow: "hidden", direction: "ltr", marginTop: theme.spacing.sm }}>
    <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${current / total * 100}%`, backgroundColor: theme.colors.action.primary, borderRadius: theme.radius.pill }} />
  </View>;
}
