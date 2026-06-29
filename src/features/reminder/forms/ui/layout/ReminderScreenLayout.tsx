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

type Props = {
  onBack?: () => void;
  children: ReactNode;
  footer?: ReactNode;
  onSubmit?: () => void;
  submitLabel?: string;
  submitDisabled?: boolean;
};

export function ReminderScreenLayout({
  onBack,
  children,
  footer,
  onSubmit,
  submitLabel = "ادامه",
  submitDisabled,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        backgroundColor={theme.colors.background.primary}
        barStyle={theme.isDark ? "light-content" : "dark-content"}
      />

      <View style={styles.header}>
        {onBack && (
          <Pressable onPress={onBack} hitSlop={theme.accessibility.hitSlop}>
            <Ionicons
              name="chevron-back"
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
            onPress={onSubmit}
            disabled={submitDisabled}
            fullWidth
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

    header: {
      height: 48,
      justifyContent: "center",
      paddingHorizontal: theme.spacing.lg,
    },

    content: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom: 120,
      gap: theme.spacing.md,
    },

    footer: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom:
        Platform.OS === "ios" ? theme.spacing.xl : theme.spacing.lg,
      backgroundColor: theme.colors.background.primary,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
    },
  });
