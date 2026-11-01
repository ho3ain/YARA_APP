import React from "react";
import { View } from "react-native";
import { useAppTheme } from "@/src/theme/useAppTheme";

/** Progress follows the wizard's seven logical stages, including the optional advanced stage. */
export function MedicationWizardProgress({ step }: { step: number }) {
  const theme = useAppTheme();
  const current = Math.max(1, Math.min(7, step));
  return <View accessibilityRole="progressbar" accessibilityLabel="پیشرفت ثبت برنامه دارویی" accessibilityValue={{ min: 0, max: 7, now: current }} style={{ height: theme.spacing.xs, backgroundColor: theme.colors.border.secondary, borderRadius: theme.radius.pill, overflow: "hidden", marginTop: theme.spacing.md, flexDirection: "row-reverse" }}>
    <View style={{ width: `${current / 7 * 100}%`, height: "100%", backgroundColor: theme.colors.action.primary, borderRadius: theme.radius.pill }} />
  </View>;
}
