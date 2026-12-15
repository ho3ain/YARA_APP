/**
 * WizardProgressBar — 3-Step Wizard Progress Bar for Care Network Invitation Flow.
 *
 * Visual indicator advancing from Left to Right (LTR):
 * 1. Step 1: چه کسی را دعوت می‌کنید؟ (Who)
 * 2. Step 2: تعیین دسترسی‌ها (Permissions)
 * 3. Step 3: کد و دعوت‌نامه (Code & QR)
 */

import React from "react";
import { StyleSheet, View } from "react-native";
import { useAppTheme } from "@/src/theme/useAppTheme";

type Props = {
  currentStep: 1 | 2 | 3;
  totalSteps?: number;
};

export function WizardProgressBar({ currentStep, totalSteps = 3 }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  return (
    <View
      style={styles.container}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 1, max: totalSteps, now: currentStep }}
      accessibilityLabel={`مرحله ${currentStep} از ${totalSteps}`}
    >
      {Array.from({ length: totalSteps }).map((_, idx) => {
        const stepNum = idx + 1;
        const isActive = stepNum <= currentStep;
        return (
          <View
            key={stepNum}
            style={[styles.segment, isActive && styles.segmentActive]}
          />
        );
      })}
    </View>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    container: {
      flexDirection: "row", // Left-to-Right progression
      alignItems: "center",
      gap: theme.spacing.sm,
      width: "100%",
      paddingVertical: theme.spacing.xs,
    },
    segment: {
      flex: 1,
      height: 4,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.border.secondary,
    },
    segmentActive: {
      backgroundColor: theme.colors.action.primary,
    },
  });
