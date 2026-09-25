import { AppIcon } from "@/src/components/ui/AppIcon";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";

type Props = {
  searchQuery: string;
  onPress: () => void;
};

export function CreateCustomMedicationCard({ searchQuery, onPress }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const label =
    searchQuery.trim().length > 0
      ? `افزودن «${searchQuery}» به عنوان داروی جدید`
      : "افزودن داروی جدید";

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.container,
        {
          backgroundColor: theme.colors.background.secondary,
          opacity: pressed ? theme.motion.pressed.opacity : 1,
        },
      ]}
    >
      <View
        style={[
          styles.iconWrapper,
          {
            backgroundColor: theme.colors.action.primaryFaint,
          },
        ]}
      >
        <AppIcon name="Plus" size={22} color={theme.colors.action.primary} />
      </View>

      <View style={styles.textContainer}>
        <AppText variant="bodyMd" weight="medium" color="primary">
          {label}
        </AppText>

        <AppText variant="bodySm" color="secondary">
          نام دارو در لیست موجود نیست
        </AppText>
      </View>

      <AppIcon
        name="ChevronLeft"
        size={20}
        color={theme.colors.text.tertiary}
      />
    </Pressable>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    container: {
      flexDirection: "row-reverse",
      alignItems: "center",
      padding: theme.spacing.lg,
      marginHorizontal: theme.spacing.lg,
      marginTop: theme.spacing.md,
      borderRadius: theme.radius.md,
    },

    iconWrapper: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.sm,
      alignItems: "center",
      justifyContent: "center",
      marginStart: theme.spacing.md,
    },

    textContainer: {
      flex: 1,
      alignItems: "flex-end",
      gap: theme.spacing.xxs,
    },
  });
