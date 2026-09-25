import React from "react";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { fontWeights } from "@/src/constants/typography";
import { Pressable, StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { Spacer } from "@/src/components/ui/Spacer";

type AuthFooterLinkProps = {
  prompt: string;
  actionLabel: string;
  onPress: () => void;
};

export function AuthFooterLink({
  prompt,
  actionLabel,
  onPress,
}: AuthFooterLinkProps) {
  const theme = useAppTheme();
  return (
    <View style={styles.row}>
      <AppText variant="bodyMd" color="secondary" align="center">
        {prompt}
      </AppText>
      <Spacer size={4} horizontal />
      <Pressable onPress={onPress} hitSlop={8}>
        {({ pressed }) => (
          <AppText
            variant="labelMd"
            color="primary"
            align="center"
            style={{
              opacity: pressed ? theme.motion.pressed.opacity : 1,
              fontWeight: fontWeights.semibold,
            }}
          >
            {actionLabel}
          </AppText>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
});
