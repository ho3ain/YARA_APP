/**
 * Services Hub Top Header — Greeting, User Name, Profile, and quick notifications.
 * Rendered in white on YARA brand primary background.
 */
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";

type Props = {
  unreadCount: number | null;
  onProfile: () => void;
  onWallet: () => void;
  onNotifications: () => void;
  userName?: string;
};

export function ServicesHeader({
  unreadCount,
  onProfile,
  onWallet,
  onNotifications,
  userName,
}: Props) {
  const theme = useAppTheme();
  const styles = StyleSheet.create({
    container: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      width: "100%",
    },
    greetingWrap: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    greetingText: {
      color: "#FFFFFF",
      fontSize: 18,
    },
    handEmoji: {
      fontSize: 18,
    },
    actions: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    button: {
      width: theme.accessibility.touchTarget,
      height: theme.accessibility.touchTarget,
      justifyContent: "center",
      alignItems: "center",
      borderRadius: theme.radius.pill,
      backgroundColor: "rgba(255, 255, 255, 0.12)",
    },
    pressed: {
      opacity: theme.motion.pressed.opacity,
      backgroundColor: "rgba(255, 255, 255, 0.22)",
    },
    dot: {
      position: "absolute",
      top: 6,
      right: 6,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: "#EF4444",
    },
  });

  const displayName = (userName || "همراه عزیز").trim();

  return (
    <View style={styles.container} testID="service-hub-header">
      {/* Right side: Greeting with user name and waving hand icon */}
      <View style={styles.greetingWrap}>
        <AppText
          variant="headingSm"
          weight="bold"
          style={styles.greetingText}
          testID="service-hub-greeting"
        >
          {`سلام ${displayName}`}
        </AppText>
        <AppText style={styles.handEmoji}>👋</AppText>
      </View>

      {/* Opposite side (Left): Profile and utility icons in pure white */}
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
          <AppIcon name="Bell" size={theme.icons.sm} color="#FFFFFF" />
          {(unreadCount ?? 0) > 0 ? <View style={styles.dot} /> : null}
        </Pressable>

        <Pressable
          onPress={onWallet}
          testID="services-wallet-button"
          accessibilityRole="button"
          accessibilityLabel="کیف پول"
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <AppIcon name="Wallet" size={theme.icons.sm} color="#FFFFFF" />
        </Pressable>

        <Pressable
          onPress={onProfile}
          testID="services-profile-button"
          accessibilityRole="button"
          accessibilityLabel="پروفایل"
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <AppIcon name="UserRound" size={theme.icons.md} color="#FFFFFF" />
        </Pressable>
      </View>
    </View>
  );
}
