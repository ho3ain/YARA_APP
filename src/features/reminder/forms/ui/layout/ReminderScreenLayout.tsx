import { AppIcon } from "@/src/components/ui/AppIcon";
import React, { ReactNode, useMemo } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";

import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type Props = {
  onBack?: () => void;
  children: ReactNode;
  footer?: ReactNode;
  onSubmit?: () => void;
  submitLabel?: string;
  submitDisabled?: boolean;
  /**
   * P3-22 — pending submit. The canonical Button keeps its title mounted and
   * announces busy; `submitDisabled` should include this too (the P1 contract
   * makes loading disable presses either way).
   */
  submitLoading?: boolean;
};

export function ReminderScreenLayout({
  onBack,
  children,
  footer,
  onSubmit,
  submitLabel = "ادامه",
  submitDisabled,
  submitLoading = false,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
      <View style={styles.header}>
        {onBack && (
          <Pressable onPress={onBack} hitSlop={theme.accessibility.hitSlop} accessibilityRole="button" accessibilityLabel="بازگشت">
            <AppIcon
              name="ChevronLeft"
              size={theme.icons.lg}
              color={theme.colors.text.primary}
            />
          </Pressable>
        )}
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>

      {footer ? (
        <View style={styles.footer}>{footer}</View>
      ) : onSubmit ? (
        <View style={styles.footer}>
          <Button
            title={submitLabel}
            loading={submitLoading}
            onPress={onSubmit}
            disabled={submitDisabled}
            fullWidth
          />
        </View>
      ) : null}
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    header: {
      height: 48,
      justifyContent: "center",
      paddingHorizontal: theme.spacing.lg,
    },

    content: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.xl,
      gap: theme.spacing.md,
    },

    footer: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom:
        Platform.OS === "ios" ? theme.spacing.xl : theme.spacing.lg,
      backgroundColor: theme.colors.background.primary,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
    },
  });
