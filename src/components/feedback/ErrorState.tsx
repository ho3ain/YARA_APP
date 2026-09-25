/**
 * ErrorState — Phase 1.
 *
 * Display an error message with a retry button.
 */

import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Spacer } from "@/src/components/ui/Spacer";

type Props = {
  message: string;
  detail?: string;
  onRetry?: () => void;
  retryLabel?: string;
};

export function ErrorState({
  message,
  detail,
  onRetry,
  retryLabel = "تلاش مجدد",
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.iconBox,
          { backgroundColor: theme.colors.status.errorSoft },
        ]}
      >
        <AppIcon
          name="AlertCircle"
          size={48}
          color={theme.colors.status.error}
        />
      </View>
      <Spacer size={16} />
      <AppText variant="headingSm" align="center" color="error">
        {message}
      </AppText>
      {detail ? (
        <>
          <Spacer size={8} />
          <AppText
            variant="bodySm"
            color="secondary"
            align="center"
            style={{ maxWidth: 280 }}
          >
            {detail}
          </AppText>
        </>
      ) : null}
      {onRetry ? (
        <>
          <Spacer size={16} />
          <Button
            title={retryLabel}
            onPress={onRetry}
            variant="outline"
          />
        </>
      ) : null}
    </View>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    container: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing["5xl"],
      paddingHorizontal: theme.spacing.xxl,
    },
    iconBox: {
      width: 80,
      height: 80,
      borderRadius: theme.radius.pill, // perfect circle (was raw 40 = width/2)
      alignItems: "center",
      justifyContent: "center",
    },
  });
