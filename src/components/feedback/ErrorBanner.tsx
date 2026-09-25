import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { fontWeights } from "@/src/constants/typography";
import { Spacer } from "@/src/components/ui/Spacer";

type ErrorBannerProps = {
  /** Error message to display. If null/undefined, banner is not rendered. */
  message?: string | null;

  /** Optional detailed description (e.g. validation errors). */
  detail?: string;

  /** Optional callback when the close icon is pressed. */
  onDismiss?: () => void;

  /**
   * Optional recovery action (e.g. «تلاش دوباره»), rendered as an inline
   * pressable label under the message. Added Phase 7: an error the user can
   * act on must carry its action in the same surface.
   */
  actionLabel?: string;
  onAction?: () => void;
};

export function ErrorBanner({ message, detail, onDismiss, actionLabel, onAction }: ErrorBannerProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  if (!message) {
    return null;
  }

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.status.errorSoft,
          borderColor: theme.colors.status.error,
          padding: theme.spacing.md,
          borderRadius: theme.radius.md,
        },
      ]}
      accessibilityRole="alert"
      accessibilityLabel={message}
    >
      <View style={styles.row}>
        <AppIcon
          name="AlertCircle"
          size={theme.icons.md}
          color={theme.colors.status.error}
        />
        <Spacer size={8} horizontal />
        <View style={styles.content}>
          <AppText
            variant="labelMd"
            color="error"
            style={styles.title}
          >
            {message}
          </AppText>
          {detail ? (
            <>
              <Spacer size={4} />
              <AppText variant="bodySm" color="error">
                {detail}
              </AppText>
            </>
          ) : null}
        </View>
        {onDismiss ? (
          <>
            <Spacer size={8} horizontal />
            <AppIcon
              name="X"
              size={theme.icons.sm}
              color={theme.colors.status.error}
              onPress={onDismiss}
              hitSlop={8}
            />
          </>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          hitSlop={8}
          style={({ pressed }) => ({ opacity: pressed ? theme.motion.pressed.opacity : 1, alignSelf: "flex-start", marginTop: theme.spacing.sm })}
        >
          <AppText variant="labelMd" color="error" weight="semibold">
            {actionLabel}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

function createStyles(_theme: ReturnType<typeof useAppTheme>) {
  return StyleSheet.create({
    container: {
      width: "100%",
      borderWidth: 1,
    },
    row: {
      flexDirection: "row",
      alignItems: "flex-start",
    },
    content: {
      flex: 1,
    },
    title: {
      fontWeight: fontWeights.semibold,
    },
  });
}
