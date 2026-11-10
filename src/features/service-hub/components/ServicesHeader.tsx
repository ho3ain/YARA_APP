/** Same centred band / edge slots / touch geometry as TodayHeader. */
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { WaveHeader } from "@/src/components/ui/WaveHeader";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";

type Props = {
  unreadCount: number | null;
  onProfile: () => void;
  onWallet: () => void;
  onNotifications: () => void;
};

export function ServicesHeader({
  unreadCount,
  onProfile,
  onWallet,
  onNotifications,
}: Props) {
  const theme = useAppTheme();
  const ink = theme.colors.header.secondary.foreground;
  const styles = StyleSheet.create({
    actions: { flexDirection: "row-reverse", gap: theme.spacing.xs },
    button: {
      width: theme.accessibility.touchTarget,
      height: theme.accessibility.touchTarget,
      justifyContent: "center",
      alignItems: "center",
    },
    pressed: { opacity: theme.motion.pressed.opacity },
    dot: {
      position: "absolute",
      top: theme.spacing.sm,
      right: theme.spacing.sm,
      width: theme.spacing.sm,
      height: theme.spacing.sm,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.status.error,
    },
  });
  return (
    <WaveHeader
      tone="secondary"
      variant="flat"
      corners="flare"
      testID="service-hub-header"
      titleLabel="خدمات"
      titleNode={
        <AppText
          variant="headingMd"
          weight="bold"
          align="center"
          style={{ color: ink }}
          testID="service-hub-title"
        >
          خدمات
        </AppText>
      }
      right={
        <Pressable
          onPress={onProfile}
          testID="services-profile-button"
          accessibilityRole="button"
          accessibilityLabel="پروفایل"
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <AppIcon name="UserRound" size={theme.icons.md} color={ink} />
        </Pressable>
      }
      left={
        <View style={styles.actions}>
          <Pressable
            onPress={onNotifications}
            accessibilityRole="button"
            accessibilityLabel={
              (unreadCount ?? 0) > 0
                ? `اعلان‌های خدمات، ${unreadCount} پیام خوانده‌نشده`
                : "اعلان‌های خدمات"
            }
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          >
            <AppIcon name="Bell" size={theme.icons.md} color={ink} />
            {(unreadCount ?? 0) > 0 ? <View style={styles.dot} /> : null}
          </Pressable>
          <Pressable
            onPress={onWallet}
            testID="services-wallet-button"
            accessibilityRole="button"
            accessibilityLabel="کیف پول"
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          >
            <AppIcon name="Wallet" size={theme.icons.md} color={ink} />
          </Pressable>
        </View>
      }
    />
  );
}
