import React from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Ionicons } from "@expo/vector-icons";

interface Props {
  streak: number;
  onPressCalendar: () => void;
  onPressMessages: () => void;
}

export function TodayHeader({ streak, onPressCalendar, onPressMessages }: Props) {
  const theme = useAppTheme();

  return (
    <View style={styles.container}>
      <Pressable onPress={onPressMessages} style={styles.iconBtn}>
        <Ionicons name="chatbubble-ellipses-outline" size={24} color={theme.colors.text.primary} />
      </Pressable>

      <View style={{ flex: 1 }} />

      <View style={[styles.streakBox, { backgroundColor: theme.colors.background.secondary }]}>
        <AppText variant="bodyMd" weight="bold" color="primary">{streak}</AppText>
        <AppText variant="bodyMd"> 🔥</AppText>
      </View>

      <View style={{ flex: 1 }} />

      <Pressable onPress={onPressCalendar} style={styles.iconBtn}>
        <Ionicons name="calendar-outline" size={24} color={theme.colors.text.primary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakBox: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  }
});
