/**
 * Services Hub Top Header — Greeting, User Name, and Profile button with circular frame.
 * Rendered in white on YARA brand primary background.
 */
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";

type Props = {
  unreadCount?: number | null;
  onProfile: () => void;
  onWallet?: () => void;
  onNotifications?: () => void;
  userName?: string;
};

export function ServicesHeader({
  onProfile,
  userName,
}: Props) {
  const theme = useAppTheme();
  const styles = StyleSheet.create({
    container: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.sm,
      width: "100%",
    },
    greetingWrap: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      paddingRight: theme.spacing.xs, // Slightly more centered/balanced
    },
    greetingText: {
      color: "#FFFFFF",
      fontSize: 19,
      letterSpacing: -0.2,
    },
    handEmoji: {
      fontSize: 20,
    },
    profileButton: {
      width: 42,
      height: 42,
      borderRadius: 21,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1.5,
      borderColor: "rgba(255, 255, 255, 0.85)",
      backgroundColor: "rgba(255, 255, 255, 0.16)",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 2,
    },
    pressed: {
      opacity: theme.motion.pressed.opacity,
      backgroundColor: "rgba(255, 255, 255, 0.28)",
      transform: [{ scale: 0.96 }],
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

      {/* Opposite side (Left): Only Profile button with crisp white circular border */}
      <Pressable
        onPress={onProfile}
        testID="services-profile-button"
        accessibilityRole="button"
        accessibilityLabel="پروفایل کاربری"
        style={({ pressed }) => [styles.profileButton, pressed && styles.pressed]}
      >
        <AppIcon name="UserRound" size={20} color="#FFFFFF" strokeWidth={2.2} />
      </Pressable>
    </View>
  );
}
