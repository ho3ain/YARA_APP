import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { ProgressAvatar } from "@/src/features/progress/components/ProgressAvatar";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import type { ProfileIdentity } from "../hooks/useProfileIdentity";

type Props = {
  identity: ProfileIdentity;
  onOpen?: () => void;
  onEdit?: () => void;
  onComplete?: () => void;
  onDetails?: () => void;
  onAvatarChange?: (() => void) | null;
  onCreate?: (() => void) | null;
  hasAttachedCallout?: boolean;
};

/** The identity hero has two independent actions: avatar and account details. */
export function ProfileIdentityCard({ identity, onOpen, onDetails, onAvatarChange }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const hasName = Boolean(identity.displayName) && identity.displayName !== "کاربر" && identity.displayName !== identity.email;
  return (
    <View style={styles.hero} testID="account-card">
      <Pressable onPress={onAvatarChange ?? undefined} disabled={!onAvatarChange}
        accessibilityRole={onAvatarChange ? "button" : undefined}
        accessibilityLabel={onAvatarChange ? "تغییر آواتار" : "آواتار حساب"}
        style={styles.avatarAction}>
        <View style={styles.avatarRing}>
          <ProgressAvatar person={identity.avatar} size={104} />
        </View>
        {onAvatarChange ? <AppText variant="labelSm" color="secondary" align="center">تغییر آواتار</AppText> : null}
      </Pressable>
      <View style={styles.identity}>
        <AppText variant="headingMd" align="center" numberOfLines={2}>
          {hasName ? identity.displayName : "نام خود را وارد کنید"}
        </AppText>
        {/* The auth API currently returns email, not phone; never invent a phone. */}
        {identity.email ? (
          <AppText variant="bodySm" color="secondary" align="center" family="english" numberOfLines={1} accessibilityLabel={`ایمیل ${identity.email}`}>
            {identity.email}
          </AppText>
        ) : null}
      </View>
      <Pressable
        onPress={onOpen ?? onDetails}
        accessibilityRole="button"
        accessibilityLabel="مشاهده اطلاعات حساب"
        style={({ pressed }) => [styles.details, pressed && styles.pressed]}
      >
        <AppText variant="labelMd" align="center" style={{ color: theme.colors.action.primary }}>
          مشاهده اطلاعات حساب
        </AppText>
      </Pressable>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    hero: { alignItems: "center", paddingTop: theme.spacing.xl, gap: theme.spacing.md },
    avatarAction: { alignItems: "center", gap: theme.spacing.xs },
    avatarRing: {
      padding: theme.spacing.xs,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.surface,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
    },
    identity: { alignItems: "center", gap: theme.spacing.xxs, width: "100%" },
    details: {
      minHeight: theme.accessibility.touchTarget,
      paddingHorizontal: theme.spacing.lg,
      justifyContent: "center",
      borderRadius: theme.radius.pill,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.surface,
    },
    pressed: { opacity: theme.motion.pressed.opacity },
  });
}
