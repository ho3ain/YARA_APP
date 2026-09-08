import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import type { ProgressPerson } from "@/src/lib/api/endpoints/progress";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { ProgressAvatar } from "./ProgressAvatar";

type Props = {
  person: ProgressPerson | null;
  loading?: boolean;
  onPress: () => void;
};

/**
 * The floating person chip: avatar + name, always reachable above the content.
 * Tapping it opens the server-driven picker; the selection drives every query.
 */
export function PersonSelectorBar({ person, loading, onPress }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={
          person ? `فرد فعال: ${person.display_name}. تغییر فرد` : "انتخاب فرد"
        }
        style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}
      >
        <ProgressAvatar person={person} size={30} />
        <View style={styles.text}>
          <AppText variant="captionSm" color="tertiary">
            نمایش پیشرفت
          </AppText>
          <AppText variant="labelMd" numberOfLines={1}>
            {loading && !person ? "…" : (person?.display_name ?? "انتخاب فرد")}
          </AppText>
        </View>
        <AppIcon name="ChevronsUpDown" size={theme.icons.sm} color={theme.colors.text.secondary} />
      </Pressable>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    wrapper: {
      alignItems: "center",
      paddingHorizontal: theme.spacing.lg,
      marginBottom: theme.spacing.sm,
    },
    chip: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      paddingInline: theme.spacing.md,
      paddingVertical: theme.spacing.xs + 2,
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.surface,
      ...theme.shadows.md,
      minWidth: 180,
      maxWidth: 300,
    },
    chipPressed: { opacity: theme.motion.pressed.opacity },
    text: { flex: 1, marginVertical: theme.spacing.xxs },
  });
}
