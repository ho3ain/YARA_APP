/**
 * ConnectionListItem — Care Network member row in the list view.
 *
 * RTL-first row on a surface background with avatar on the right, real name,
 * 3-tier access chip (دسترسی کامل / دسترسی محدود / فقط مشاهده), Jalali expiry,
 * and quiet status chips (mute, revoked).
 */

import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { getJalaliMonthLabel, toJalaali } from "@/src/shared/calendar/jalaliDate";
import { toPersianDigits } from "@/src/utils/digits";
import { getAccessTier } from "../constants/connectionTypes";
import type { Connection } from "../types/connection.types";

type Props = {
  connection: Connection;
  onPress: () => void;
  isLast?: boolean;
};

function initialsOf(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "";
  if (parts.length === 1) return parts[0].slice(0, 1);
  return `${parts[0].slice(0, 1)}${parts[parts.length - 1].slice(0, 1)}`;
}

/** Solar (Jalali) expiry label, e.g. «تا ۱۴ آذر ۱۴۰۵». */
function jalaliExpiryLabel(iso: string): string {
  const d = new Date(iso);
  const j = toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  return `تا ${toPersianDigits(String(j.jd))} ${getJalaliMonthLabel(j.jm)} ${toPersianDigits(String(j.jy))}`;
}

function MetaChip({
  icon,
  label,
  tone = "neutral",
}: {
  icon: "ShieldCheck" | "Eye" | "Clock3" | "Infinity" | "BellOff" | "Ban";
  label: string;
  tone?: "neutral" | "brand" | "error";
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const palette =
    tone === "brand"
      ? { bg: theme.colors.action.primarySoft, fg: theme.colors.action.primaryDark }
      : tone === "error"
        ? { bg: theme.colors.status.errorSoft, fg: theme.colors.status.error }
        : { bg: theme.colors.background.surfaceAlt ?? theme.colors.action.primaryFaint, fg: theme.colors.text.secondary };
  return (
    <View style={[styles.chip, { backgroundColor: palette.bg }]}>
      <AppIcon name={icon} size={12} color={palette.fg} />
      <AppText variant="captionSm" style={{ color: palette.fg }}>
        {label}
      </AppText>
    </View>
  );
}

export function ConnectionListItem({ connection, onPress, isLast = false }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const isRevoked = connection.status === "revoked";
  const name = connection.counterparty_display_name?.trim() || "بدون نام";
  const initials = initialsOf(connection.counterparty_display_name);
  const accessTier = getAccessTier(connection.permissions ?? []);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`اتصال ${name}`}
      style={({ pressed }) => [
        styles.row,
        pressed && styles.pressed,
        !isLast && styles.divider,
        isRevoked && styles.revokedRow,
      ]}
    >
      <View style={styles.avatar}>
        {initials ? (
          <AppText variant="headingSm" style={{ color: theme.colors.action.primaryDark }}>
            {initials}
          </AppText>
        ) : (
          <AppIcon name="User" size={24} color={theme.colors.action.primaryDark} />
        )}
      </View>

      <View style={styles.textCol}>
        <View style={styles.nameRow}>
          <AppText variant="headingSm" numberOfLines={1} style={styles.name}>
            {name}
          </AppText>
          {isRevoked ? <MetaChip icon="Ban" label="لغوشده" tone="error" /> : null}
        </View>

        {!isRevoked ? (
          <View style={styles.chips}>
            {accessTier === "full" ? (
              <MetaChip icon="ShieldCheck" label="دسترسی کامل" tone="brand" />
            ) : accessTier === "limited" ? (
              <MetaChip icon="ShieldCheck" label="دسترسی محدود" tone="brand" />
            ) : accessTier === "view_only" ? (
              <MetaChip icon="Eye" label="فقط مشاهده" tone="neutral" />
            ) : (
              <MetaChip icon="Ban" label="بدون دسترسی" tone="error" />
            )}

            {connection.expires_at ? (
              <MetaChip icon="Clock3" label={jalaliExpiryLabel(connection.expires_at)} />
            ) : (
              <MetaChip icon="Infinity" label="بدون انقضا" />
            )}

            {connection.notification_muted ? (
              <MetaChip icon="BellOff" label="بی‌صدا" />
            ) : null}
          </View>
        ) : null}
      </View>

      <AppIcon name="ChevronLeft" size={20} color={theme.colors.text.tertiary} />
    </Pressable>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingVertical: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
      backgroundColor: theme.colors.background.surface,
      gap: theme.spacing[12],
    },
    pressed: { backgroundColor: theme.colors.action.primaryFaint },
    divider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    revokedRow: { opacity: 0.65 },
    avatar: {
      width: 48,
      height: 48,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    textCol: { flex: 1, minWidth: 0 },
    nameRow: { flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.sm },
    name: { flexShrink: 1, textAlign: "right" },
    chips: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.xs,
      marginTop: theme.spacing.xs,
    },
    chip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xxs,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 2,
      borderRadius: theme.radius.full,
    },
  });
