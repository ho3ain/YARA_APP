/**
 * ConnectionListItem — Care Network member card.
 *
 * RTL-first card on a soft tinted surface: the member's avatar (initials —
 * the DTO carries no photo) on the right, real name, a plain-Persian summary
 * of what they can do, and quiet status chips (access level, Jalali expiry,
 * mute). Technical permission slugs are never shown to users.
 */

import React from "react";
import { StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { getJalaliMonthLabel, toJalaali } from "@/src/shared/calendar/jalaliDate";
import { toPersianDigits } from "@/src/utils/digits";
import { hasPermission, permissionLabel } from "../constants/connectionTypes";
import type { Connection } from "../types/connection.types";

type Props = {
  connection: Connection;
  onPress: () => void;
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
      ? { bg: theme.colors.background.surface, fg: theme.colors.action.primaryDark }
      : tone === "error"
        ? { bg: theme.colors.status.errorSoft, fg: theme.colors.status.error }
        : { bg: theme.colors.background.surface, fg: theme.colors.text.secondary };
  return (
    <View style={[styles.chip, { backgroundColor: palette.bg }]}>
      <AppIcon name={icon} size={12} color={palette.fg} />
      <AppText variant="captionSm" style={{ color: palette.fg }}>
        {label}
      </AppText>
    </View>
  );
}

export function ConnectionListItem({ connection, onPress }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const isRevoked = connection.status === "revoked";
  const name = connection.counterparty_display_name?.trim() || "بدون نام";
  const initials = initialsOf(connection.counterparty_display_name);
  const fullAccess = hasPermission(connection.permissions, "MANAGE_CARE_TASKS");
  const grantedLabels = connection.permissions.map((p) => permissionLabel(p));
  const summary = grantedLabels.slice(0, 2).join("، ");
  const extraCount = grantedLabels.length - 2;

  return (
    <Card
      interactive
      onPress={onPress}
      padding="md"
      style={[styles.card, isRevoked && styles.revokedCard]}
      accessibilityLabel={`اتصال ${name}`}
    >
      <View style={styles.row}>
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
          {summary ? (
            <AppText variant="bodySm" color="secondary" numberOfLines={1} style={styles.summary}>
              {summary}
              {extraCount > 0 ? ` و ${toPersianDigits(String(extraCount))} دسترسی دیگر` : ""}
            </AppText>
          ) : (
            <AppText variant="bodySm" color="secondary" style={styles.summary}>
              بدون دسترسی
            </AppText>
          )}
          {!isRevoked ? (
            <View style={styles.chips}>
              {fullAccess ? (
                <MetaChip icon="ShieldCheck" label="دسترسی کامل" tone="brand" />
              ) : (
                <MetaChip icon="Eye" label="فقط مشاهده" tone="brand" />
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
      </View>
    </Card>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    card: { backgroundColor: theme.colors.action.primarySoft, borderWidth: 0 },
    revokedCard: { opacity: 0.65 },
    row: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing[12],
    },
    avatar: {
      width: 52,
      height: 52,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    textCol: { flex: 1, minWidth: 0 },
    nameRow: { flexDirection: "row", alignItems: "center", gap: theme.spacing.sm },
    name: { flexShrink: 1 },
    summary: { marginTop: theme.spacing.xxs },
    chips: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing.xs,
      marginTop: theme.spacing.sm,
    },
    chip: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xxs,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xxs,
      borderRadius: theme.radius.full,
    },
  });
