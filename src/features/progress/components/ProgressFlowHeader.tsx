import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

type Props = {
  title: string;
  subtitle?: string;
  /** Close (X). The flow screen decides whether to confirm a dirty draft first. */
  onClose?: () => void;
  closeLabel?: string;
  closeIcon?: IconName;
  /** Confirm (✓). Omitted on read-only flows. */
  onConfirm?: () => void;
  confirmLabel?: string;
  confirmDisabled?: boolean;
  confirming?: boolean;
  hint?: string;
};

/**
 * Header shared by the dedicated Progress flows (customize / export / share).
 *
 * One affordance pair everywhere: X leaves without committing, ✓ commits. Both
 * are ≥40pt targets with explicit accessibility state, and ✓ is disabled while
 * there is nothing to commit — so "save" never looks tappable when it would be a
 * no-op.
 */
export function ProgressFlowHeader({
  title,
  subtitle,
  onClose,
  closeLabel = "خروج بدون ذخیره",
  closeIcon = "X",
  onConfirm,
  confirmLabel = "ذخیره",
  confirmDisabled,
  confirming,
  hint,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  return (
    <SafeAreaView edges={["top"]} style={styles.container}>
      <View style={styles.row}>
        <View style={styles.side}>
          {onClose ? (
            <FlowActionButton icon={closeIcon} label={closeLabel} onPress={onClose} />
          ) : null}
        </View>

        <View style={styles.center}>
          <AppText variant="headingSm" align="center" numberOfLines={1}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="captionSm" color="secondary" align="center" numberOfLines={2}>
              {subtitle}
            </AppText>
          ) : null}
          {hint ? (
            <AppText variant="captionSm" color="tertiary" align="center">
              {hint}
            </AppText>
          ) : null}
        </View>

        <View style={styles.side}>
          {onConfirm ? (
            <FlowActionButton
              icon="Check"
              label={confirmLabel}
              onPress={onConfirm}
              disabled={confirmDisabled || confirming}
              emphasized
            />
          ) : (
            <View style={styles.placeholder} />
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

function FlowActionButton({
  icon,
  label,
  onPress,
  disabled,
  emphasized,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  emphasized?: boolean;
}) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  return (
    <View style={styles.actionStack}>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: Boolean(disabled) }}
        hitSlop={6}
        style={({ pressed }) => [
          styles.action,
          emphasized && styles.actionEmphasized,
          pressed && styles.actionPressed,
          disabled && styles.actionDisabled,
        ]}
      >
        <AppIcon
          name={icon}
          size={theme.icons.md}
          color={emphasized ? theme.colors.text.inverse : theme.colors.text.primary}
        />
      </Pressable>
      <AppText variant="captionSm" color="tertiary" numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      backgroundColor: theme.colors.background.primary,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.primary,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.md,
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.xs,
      gap: theme.spacing.sm,
    },
    side: { width: 92 },
    center: { flex: 1, alignItems: "center", gap: 1 },
    actionStack: { alignItems: "center", gap: 1, minHeight: 52, justifyContent: "center" },
    action: {
      width: 40,
      height: 40,
      borderRadius: theme.radius.full,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    actionEmphasized: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    actionPressed: { opacity: theme.motion.pressed.opacity },
    actionDisabled: { opacity: 0.4 },
    placeholder: { width: 40, height: 40 },
  });
}
