import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

type Props = { searchQuery: string; onPress: () => void; standalone?: boolean };
export function CreateCustomMedicationCard({ searchQuery, onPress, standalone = false }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  if (!searchQuery.trim()) return null;
  return (
    <View style={styles.container}>
      {!standalone ? <AppText variant="captionMd" color="secondary" align="center">دارو را پیدا نکردید؟</AppText> : null}
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="ثبت با نام دلخواه" style={styles.action}>
        <AppText variant="labelLg" weight="bold" align="center" style={{ color: theme.colors.health.strong }}>ثبت با نام دلخواه</AppText>
      </Pressable>
    </View>
  );
}
function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: { flexDirection: "row-reverse", flexWrap: "wrap", alignItems: "center", justifyContent: "center", columnGap: theme.spacing.xs },
    action: { minHeight: theme.accessibility.touchTarget, justifyContent: "center", paddingHorizontal: theme.spacing.md, backgroundColor: theme.colors.action.primarySoft, borderRadius: theme.radius.md, borderWidth: theme.borders.thin, borderColor: theme.colors.border.primary },
  });
}
