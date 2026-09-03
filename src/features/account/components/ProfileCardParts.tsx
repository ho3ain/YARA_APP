import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon, IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

type FooterProps = {
  children: React.ReactNode;
  /**
   * `leading` packs the actions at the reading edge (right, in RTL) with a fixed
   * gap between them; `between` pushes them to the two edges, which only helps a
   * row that is meant to be split (a label here, a control there).
   */
  align?: "leading" | "between";
  /** The card's own content padding — the strip has to break out of it. */
  inset?: number;
};

/**
 * The strip that closes a hub card: a hairline, then the action row.
 *
 * Every hub card ends the same way on purpose — it is what makes three different
 * cards read as one screen. It is a divider, not a second card inside the card:
 * no extra surface, no extra radius, no extra border.
 */
export function ProfileCardFooter({
  children,
  align = "between",
  inset,
}: FooterProps) {
  const theme = useAppTheme();
  // `Card`'s own content padding is 16 (`spacing.md` in its scale, `spacing.lg`
  // in the shared one), so that is what the strip has to break out of.
  const pad = inset ?? theme.spacing.lg;
  const styles = StyleSheet.create({
    footer: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
      marginTop: theme.spacing.xs,
      // The row's own padding is what separates it from the card content, so the
      // hairline can run the full width of the card.
      marginHorizontal: -pad,
      marginBottom: -pad,
      paddingHorizontal: pad,
      paddingVertical: theme.spacing.xs,
    },
  });

  return (
    <View
      style={[
        styles.footer,
        {
          flexDirection: "row-reverse",
          alignItems: "center",
          justifyContent: align === "between" ? "space-between" : "flex-start",
          gap: theme.spacing.lg,
        },
      ]}
    >
      {children}
    </View>
  );
}

type ActionProps = {
  label: string;
  onPress: () => void;
  icon?: IconName;
  /**
   * `primary` is the one clear door of a card; `quiet` is a secondary path that
   * must not compete with it. Both stay a row, never a full-width slab.
   */
  emphasis?: "primary" | "quiet";
  /**
   * `true` (default) lets the label take the row's whole width, which pushes the
   * chevron to the trailing edge — right for a card's single door. An action that
   * shares a strip with another control sets it to `false`, so the pair stays
   * together at the leading edge instead of pulling apart.
   */
  fill?: boolean;
  accessibilityLabel?: string;
};

/**
 * A labelled row the user can tap anywhere on, with the app's own disclosure
 * chevron. This is what replaces "a big button that makes the card ugly" while
 * keeping the action obvious.
 */
export function ProfileCardAction({
  label,
  onPress,
  icon,
  emphasis = "primary",
  fill = true,
  accessibilityLabel,
}: ActionProps) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const primary = emphasis === "primary";

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}
    >
      {icon ? (
        <AppIcon
          name={icon}
          size={theme.icons.sm}
          color={
            primary
              ? theme.colors.action.primary
              : theme.colors.text.tertiary
          }
        />
      ) : null}

      <AppText
        variant={primary ? "labelLg" : "bodySm"}
        color={primary ? "info" : "secondary"}
        align="right"
        style={fill ? styles.flex : styles.shrink}
        numberOfLines={1}
      >
        {label}
      </AppText>

      <AppIcon
        name="ChevronLeft"
        size={theme.icons.sm}
        color={theme.colors.text.tertiary}
      />
    </Pressable>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    action: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      minHeight: theme.layout.touchTarget,
    },
    pressed: { opacity: theme.motion.pressed.opacity },
    flex: { flex: 1 },
    shrink: { flexShrink: 1 },
  });
}
