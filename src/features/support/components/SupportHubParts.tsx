/**
 * SupportHubParts — the premium building blocks of the Support tab home.
 *
 * Design language is taken from the rest of the app (ProfileGroup /
 * ProfileEntryRow / SectionHeader): white surfaces, hairline borders, deep-teal
 * icon chips, semantic spacing/radius/shadow tokens, Persian RTL labels and a
 * full-row Pressable with an explicit accessibilityLabel. No raw colours,
 * no ad-hoc radii, no dead buttons: a disabled row says «به زودی» instead of
 * pretending to open a screen that does not exist.
 */
import React from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  View,
  type ImageSourcePropType,
} from "react-native";

import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Chip } from "@/src/components/ui/Chip";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

/** Same typography as the app's other section captions (headingSm / bold). */
export function HubSectionTitle({ title }: { title: string }) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  return (
    <AppText
      variant="headingSm"
      weight="bold"
      color="primary"
      align="right"
      accessibilityRole="header"
      style={styles.sectionTitle}
    >
      {title}
    </AppText>
  );
}

/**
 * Row 1 — two editorial cards: one image + one text. Purely informational;
 * the doctor card carries the honest «به زودی» badge because doctor
 * consultation is structure-ready but disabled by owner decision.
 */
export function RoleShowcaseCard({
  image,
  title,
  caption,
  badge,
  testID,
}: {
  image: ImageSourcePropType;
  title: string;
  caption?: string;
  badge?: string;
  testID: string;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  return (
    <View style={styles.roleCard} testID={testID} accessibilityLabel={title}>
      <Image
        source={image}
        resizeMode="cover"
        style={styles.roleImage}
        accessibilityIgnoresInvertColors
      />
      <View style={styles.roleBody}>
        <View style={styles.roleTitleRow}>
          <AppText
            variant="labelLg"
            weight="bold"
            align="right"
            style={styles.roleTitle}
          >
            {title}
          </AppText>
          {badge ? <Chip label={badge} variant="neutral" size="sm" /> : null}
        </View>
        {caption ? (
          <AppText
            variant="captionMd"
            color="secondary"
            align="right"
            numberOfLines={2}
          >
            {caption}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

/** Row 2 — four square activity buttons, each wired to a REAL route. */
export function ActivityTile({
  icon,
  label,
  onPress,
  testID,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  testID: string;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
      style={({ pressed }) => [
        styles.tile,
        pressed && { opacity: theme.motion.pressed.opacity },
      ]}
    >
      <View style={styles.tileIcon}>
        <AppIcon
          name={icon}
          size={theme.icons.lg}
          color={theme.colors.action.primary}
        />
      </View>
      <AppText
        variant="captionMd"
        weight="semibold"
        align="center"
        numberOfLines={2}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

/** Row 3 — the settings-page row shape: one white surface, hairline rows. */
export function HubServiceGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const rows = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={styles.group}>
      <HubSectionTitle title={title} />
      <View style={styles.groupSurface}>
        {rows.map((row, index) => (
          <View key={index}>
            {index > 0 ? <View style={styles.separator} /> : null}
            {row}
          </View>
        ))}
      </View>
    </View>
  );
}

export function HubServiceRow({
  icon,
  title,
  hint,
  badge,
  disabled = false,
  onPress,
  testID,
}: {
  icon: IconName;
  title: string;
  hint?: string;
  badge?: string;
  disabled?: boolean;
  onPress?: () => void;
  testID: string;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const label = [title, hint, badge].filter(Boolean).join(". ");
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={disabled ? { disabled: true } : undefined}
      testID={testID}
      style={({ pressed }) => [
        styles.serviceRow,
        pressed && !disabled && { opacity: theme.motion.pressed.opacity },
      ]}
    >
      <View
        style={[styles.serviceIcon, disabled && styles.serviceIconDisabled]}
      >
        <AppIcon
          name={icon}
          size={theme.icons.md}
          color={
            disabled ? theme.colors.text.disabled : theme.colors.action.primary
          }
        />
      </View>
      <View style={styles.serviceText}>
        <AppText
          variant="bodyMd"
          weight="semibold"
          align="right"
          numberOfLines={1}
        >
          {title}
        </AppText>
        {hint ? (
          <AppText
            variant="captionMd"
            color="tertiary"
            align="right"
            numberOfLines={1}
          >
            {hint}
          </AppText>
        ) : null}
      </View>
      {badge ? (
        <Chip label={badge} variant="neutral" size="sm" />
      ) : disabled ? null : (
        <AppIcon
          name="ChevronLeft"
          size={theme.icons.sm}
          color={theme.colors.text.tertiary}
        />
      )}
    </Pressable>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    sectionTitle: {
      marginBottom: theme.spacing.md,
    },
    roleCard: {
      flex: 1,
      borderRadius: theme.radius.lg,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
      overflow: "hidden",
      ...theme.shadows.xs,
    },
    roleImage: {
      width: "100%",
      aspectRatio: 1.25,
      backgroundColor: theme.colors.background.tinted,
    },
    roleBody: {
      padding: theme.spacing.md,
      gap: theme.spacing.xxs,
    },
    roleTitleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.xs,
    },
    roleTitle: {
      flexShrink: 1,
    },
    tile: {
      width: "48%",
      aspectRatio: 1,
      borderRadius: theme.radius.lg,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      minHeight: theme.accessibility.touchTarget,
      ...theme.shadows.xs,
    },
    tileIcon: {
      width: theme.icons.xl ?? theme.icons.lg,
      height: theme.icons.xl ?? theme.icons.lg,
      borderRadius: theme.radius.pill,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.action.primaryFaint,
    },
    group: {
      gap: theme.spacing.sm,
    },
    groupSurface: {
      borderRadius: theme.radius.lg,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
      overflow: "hidden",
      ...theme.shadows.xs,
    },
    separator: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.border.secondary,
      marginStart: theme.spacing["4xl"],
      marginEnd: theme.spacing.lg,
    },
    serviceRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      padding: theme.spacing.lg,
      gap: theme.spacing.md,
      minHeight: theme.accessibility.touchTarget,
    },
    serviceIcon: {
      width: theme.spacing.xxxl,
      height: theme.spacing.xxxl,
      borderRadius: theme.radius.pill,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.action.primaryFaint,
    },
    serviceIconDisabled: {
      backgroundColor: theme.colors.background.tinted,
    },
    serviceText: {
      flex: 1,
      gap: theme.spacing.xxs,
    },
  });
}
