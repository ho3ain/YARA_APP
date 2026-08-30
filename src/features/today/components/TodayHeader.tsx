import React from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Ionicons } from "@expo/vector-icons";
import { useUnreadCount } from "../../notifications/hooks/useNotifications";
import { useFocusEffect } from "@react-navigation/native";

interface Props {
  streak: number;
  onPressCalendar: () => void;
  onPressMessages: () => void;
  onPressProfile?: () => void;
}

export function TodayHeader({
  streak,
  onPressCalendar,
  onPressMessages,
  onPressProfile,
}: Props) {
  const theme = useAppTheme();
  
  const { data: unreadCount = 0, refetch } = useUnreadCount();

  // Refresh unread count strictly when the screen comes into focus.
  // This explicitly prevents socket polling overhead, executing safe V1 contract logic.
  useFocusEffect(
    React.useCallback(() => {
      refetch();
    }, [refetch])
  );

  return (
    <View style={styles.container}>
      {onPressProfile ? (
        <Pressable onPress={onPressProfile} style={styles.iconBtn} hitSlop={8}>
          <Ionicons name="person-circle-outline" size={24} color={theme.colors.text.primary} />
        </Pressable>
      ) : null}

      <Pressable onPress={onPressMessages} style={styles.iconBtn}>
        <Ionicons name="chatbubble-ellipses-outline" size={24} color={theme.colors.text.primary} />
        {unreadCount > 0 && (
          <View style={[styles.badge, { backgroundColor: theme.colors.status?.error || 'red' }]}>
            <AppText variant="captionSm" color="inverse" weight="bold" style={{ fontSize: 10 }}>
              {unreadCount > 99 ? '99+' : unreadCount}
            </AppText>
          </View>
        )}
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
  badge: {
    position: 'absolute',
    top: -2,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: 'white'
  },
  streakBox: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  }
});
