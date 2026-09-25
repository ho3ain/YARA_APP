import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useMemo } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { I18nManager, StyleSheet, View } from "react-native";
import { AppIcon, IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";

type HeaderProps = {
  title?: string;
  subtitle?: string;

  /** Shows a back button on the left (RTL-aware). */
  showBack?: boolean;
  onBackPress?: () => void;

  /** Optional icon + label on the right. */
  rightIcon?: IconName;
  rightLabel?: string;
  onRightPress?: () => void;

  /**
   * Slot: arbitrary element rendered in the leading position (replaces the
   * default back chevron when provided). Phase 2 canonical slots.
   */
  leading?: React.ReactNode;
  /** Slot: arbitrary element(s) rendered in the trailing position. */
  trailing?: React.ReactNode;

  /** Optional center logo/title alignment. */
  align?: "center" | "left";

  style?: StyleProp<ViewStyle>;
};

export function Header({
  title,
  subtitle,
  showBack = false,
  onBackPress,
  rightIcon,
  rightLabel,
  onRightPress,
  leading,
  trailing,
  align = "left",
  style,
}: HeaderProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const hasTitle = !!title;
  const hasRightSlot = !!(rightIcon || rightLabel || trailing);

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: theme.spacing.sm,
          paddingBottom: theme.spacing.md,
          paddingHorizontal: theme.spacing.lg,
        },
        style,
      ]}
    >
      <View style={styles.row}>
        {/* Left: back button (or a custom leading element) */}
        <View style={styles.sideSlot}>
          {leading !== undefined ? (
            leading
          ) : showBack ? (
            <AppIcon
              // P4-27 — the back affordance mirrors with layout direction
              // (I18nManager-aware; app never force-flips, so this is a
              // no-op in the current LTR build and correct under RTL).
              name={I18nManager.isRTL ? "ChevronRight" : "ChevronLeft"}
              size={theme.icons.lg}
              color={theme.colors.text.primary}
              onPress={onBackPress}
              hitSlop={12}
              // P4-25 — icon-only control announces its action.
              accessibilityLabel="بازگشت"
            />
          ) : null}
        </View>

        {/* Center: title + subtitle */}
        <View
          style={[
            styles.centerSlot,
            align === "center" && styles.centerAlign,
          ]}
        >
          {hasTitle ? (
            <AppText
              variant="headingLg"
              color="primary"
              align={align === "center" ? "center" : "left"}
              numberOfLines={1}
            >
              {title}
            </AppText>
          ) : null}
          {subtitle ? (
            <>
              <Spacer size={4} />
              <AppText
                variant="bodySm"
                color="secondary"
                align={align === "center" ? "center" : "left"}
                numberOfLines={1}
              >
                {subtitle}
              </AppText>
            </>
          ) : null}
        </View>

        {/* Right: optional action */}
        <View style={[styles.sideSlot, styles.rightSlot]}>
          {hasRightSlot ? (
            <AppIcon
              name={rightIcon ?? "Ellipsis"}
              size={theme.icons.md}
              color={theme.colors.text.primary}
              onPress={onRightPress}
              hitSlop={12}
            />
          ) : null}
          {rightLabel ? (
            <AppText
              variant="labelMd"
              color="primary"
              onPress={onRightPress}
            >
              {rightLabel}
            </AppText>
          ) : null}
          {trailing}
        </View>
      </View>
    </View>
  );
}

function createStyles(_theme: ReturnType<typeof useAppTheme>) {
  return StyleSheet.create({
    container: {
      width: "100%",
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: 44,
    },
    sideSlot: {
      width: 44,
      alignItems: "flex-start",
      justifyContent: "center",
    },
    rightSlot: {
      alignItems: "flex-end",
    },
    centerSlot: {
      flex: 1,
      alignItems: "flex-start",
      justifyContent: "center",
    },
    centerAlign: {
      alignItems: "center",
    },
  });
}
