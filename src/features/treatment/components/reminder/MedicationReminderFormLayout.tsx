import { Ionicons } from "@expo/vector-icons";
import React, { ReactNode, useMemo } from "react";
import {
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
} from "react-native";

import { Button } from "@/src/components/ui/Button";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type MedicationReminderFormLayoutProps = {
  medicationName: string;
  title: string;
  onBack: () => void;
  onSubmit?: () => void;
  submitLabel?: string;
  submitDisabled?: boolean;
  children: ReactNode;
  footer?: ReactNode;
  scrollEnabled?: boolean;
};

// --- Smaller Motion Graphic ---
function MotionGraphicPlaceholder() {
  const theme = useAppTheme();
  const styles = useMemo(() => createMotionStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <View style={styles.circleOuter}>
        <View style={styles.circleMiddle}>
          <View style={styles.circleInner} />
        </View>
      </View>
    </View>
  );
}

export function MedicationReminderFormLayout({
  medicationName,
  title,
  onBack,
  onSubmit,
  submitLabel = "ادامه",
  submitDisabled = false,
  children,
  footer,
  scrollEnabled = true,
}: MedicationReminderFormLayoutProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        backgroundColor={theme.colors.background.primary}
        barStyle={theme.isDark ? "light-content" : "dark-content"}
      />

      {/* Smaller Header */}
      <View style={styles.topHeader}>
        <Pressable
          onPress={onBack}
          hitSlop={theme.accessibility.hitSlop}
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.backButtonPressed,
          ]}
        >
          <Ionicons
            name="arrow-back-outline"
            size={theme.icons.md}
            color={theme.colors.text.primary}
          />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        scrollEnabled={scrollEnabled}
        keyboardShouldPersistTaps="handled"
      >
        <MotionGraphicPlaceholder />

        {/* Title Block Removed */}

        {/* Body closer spacing */}
        <View style={styles.body}>{children}</View>
      </ScrollView>

      {/* Footer */}
      {footer ? (
        <View style={styles.footer}>{footer}</View>
      ) : onSubmit ? (
        <View style={styles.footer}>
          <Button
            title={submitLabel}
            onPress={onSubmit}
            disabled={submitDisabled}
            fullWidth
            size="md"
          />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.colors.background.primary,
      paddingTop:
        Platform.OS === "android" ? (StatusBar.currentHeight ?? 0) : 0,
    },

    topHeader: {
      height: 32,
      justifyContent: "flex-end",
      paddingHorizontal: theme.layout.screen.horizontalPadding,
    },

    backButton: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.full,
      alignItems: "center",
      justifyContent: "center",
    },

    backButtonPressed: {
      opacity: theme.motion.pressed.opacity,
    },

    scrollView: {
      flex: 1,
    },

    content: {
      paddingHorizontal: theme.layout.screen.horizontalPadding,
      paddingTop: theme.spacing.sm,
      paddingBottom: 120,
      gap: theme.spacing.md,
    },

    body: {
      gap: theme.spacing.sm, // closer elements
    },

    footer: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: theme.colors.background.primary,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
      paddingHorizontal: theme.layout.screen.horizontalPadding,
      paddingTop: theme.spacing.md,
      paddingBottom:
        Platform.OS === "ios" ? theme.spacing.xl : theme.spacing.lg,
    },
  });

const createMotionStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      alignItems: "center",
      justifyContent: "center",
      marginTop: theme.spacing.xs,
      marginBottom: theme.spacing.md,
    },

    circleOuter: {
      width: 82, // was 132
      height: 82,
      borderRadius: 41,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },

    circleMiddle: {
      width: 54,
      height: 54,
      borderRadius: 27,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
      ...theme.shadows.sm,
    },

    circleInner: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: theme.colors.action.primary,
      opacity: 0.12,
    },
  });
