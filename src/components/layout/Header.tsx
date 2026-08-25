import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useMemo } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { StyleSheet, View } from "react-native";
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
  align = "left",
  style,
}: HeaderProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const hasTitle = !!title;
  const hasRightSlot = !!(rightIcon || rightLabel);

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
        {/* Left: back button */}
        <View style={styles.sideSlot}>
          {showBack ? (
            <AppIcon
              name="ChevronLeft"
              size={theme.icons.lg}
              color={theme.colors.text.primary}
              onPress={onBackPress}
              hitSlop={12}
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
