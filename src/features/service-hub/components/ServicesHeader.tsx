/**
 * Services Hub Top Header — Greeting, User Name, and Profile button with circular frame.
 * Rendered in white on YARA brand primary background without any inner background tint.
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
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.xs,
      width: "100%",
    },
    greetingWrap: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      paddingRight: theme.spacing.xs,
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
      width: 44,
      height: 44,
      borderRadius: 22,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1.8,
      borderColor: "#FFFFFF",
      backgroundColor: "transparent", // No inner background tint
    },
    pressed: {
      opacity: theme.motion.pressed.opacity,
      backgroundColor: "rgba(255, 255, 255, 0.15)",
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

      {/* Opposite side (Left): Profile button with crisp white circular border & transparent body */}
      <Pressable
        onPress={onProfile}
        testID="services-profile-button"
        accessibilityRole="button"
        accessibilityLabel="پروفایل کاربری"
        style={({ pressed }) => [styles.profileButton, pressed && styles.pressed]}
      >
        <AppIcon name="UserRound" size={22} color="#FFFFFF" strokeWidth={2} />
      </Pressable>
    </View>
  );
}
