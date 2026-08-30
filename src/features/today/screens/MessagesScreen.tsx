import React, { useMemo } from "react";
import { View, StyleSheet, Pressable, FlatList, ActivityIndicator, Linking, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Routes } from "@/src/navigation/routes";
import type { TodayStackParamList } from "@/src/navigation/types";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Ionicons } from "@expo/vector-icons";
import { useNetInfo } from "@react-native-community/netinfo";
import { useNotifications, useMarkAsRead } from "../../notifications/hooks/useNotifications";
import { NotificationEntity } from "@/src/lib/api/endpoints/notification";
import { toJalaali } from "@/src/utils/jalaali";

export function MessagesScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<NativeStackNavigationProp<TodayStackParamList, "Today.Messages">>();
  const { isConnected } = useNetInfo();

  const {
    data,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch,
    isRefetching
  } = useNotifications();

  const markAsReadMutation = useMarkAsRead();

  const notifications = useMemo(() => {
    return data?.pages.flatMap(page => page.data) || [];
  }, [data]);

  const handlePressNotification = (item: NotificationEntity) => {
    // Determine read status mapped correctly from backend nullability or string enum safely
    const isUnread = !item.read_at && item.status !== 'READ';
    
    if (isUnread) {
      if (!isConnected) {
        Alert.alert("توجه", "برای این عملیات به اینترنت نیاز دارید.");
      } else {
        markAsReadMutation.mutate(item.notification_id);
      }
    }

    // Execute Deep Link safely if present
    const deepLink = item.metadata?.deep_link;
    if (deepLink && typeof deepLink === 'string') {
      // Security Validation: ONLY allow our internal verified scheme and strict UUID matching
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      if (deepLink.startsWith("salamat://")) {
        const urlParams = deepLink.replace("salamat://", "").split("/");
        
        // Pattern matches: salamat://today/reminder/:occurrenceId (strictly enforcing valid UUID)
        if (urlParams[0] === "today" && urlParams[1] === "reminder" && urlParams[2] && uuidRegex.test(urlParams[2])) {
           navigation.navigate(Routes.Today.ReminderDetail, { occurrenceId: urlParams[2] });
           return;
        }
      }
      
      // We explicitly ignore external malicious HTTP/HTTPS bindings or malformed UUIDs
      console.warn("Invalid or unsupported deep link ignored: ", deepLink);
    }
  };

  const getIconForType = (type: string) => {
    switch (type) {
      case "REMINDER": return "medical-outline";
      case "ESCALATION": return "warning-outline";
      default: return "notifications-outline";
    }
  };

  const renderItem = ({ item }: { item: NotificationEntity }) => {
    const isUnread = !item.read_at && item.status !== 'READ';
    const dateObj = new Date(item.created_at);
    const jalali = toJalaali(dateObj.getFullYear(), dateObj.getMonth() + 1, dateObj.getDate());
    const formattedDate = `${jalali.jy}/${jalali.jm}/${jalali.jd} - ${dateObj.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}`;

    return (
      <Pressable 
        style={[styles.notifCard, { backgroundColor: isUnread ? theme.colors.background.secondary : theme.colors.background.primary, borderBottomColor: theme.colors.border.secondary }]}
        onPress={() => handlePressNotification(item)}
      >
        <View style={styles.iconContainer}>
          <Ionicons name={getIconForType(item.type)} size={24} color={isUnread ? theme.colors.primary : theme.colors.text.tertiary} />
          {isUnread && <View style={[styles.unreadDot, { backgroundColor: theme.colors.primary }]} />}
        </View>
        <View style={styles.contentContainer}>
          <AppText variant="bodyMd" weight="bold" color={isUnread ? "primary" : "secondary"}>
            {item.custom_subject || "یادآور سیستم"}
          </AppText>
          <AppText variant="bodySm" color="secondary" style={{ marginTop: 4 }}>
            {item.custom_body || ""}
          </AppText>
          <AppText variant="captionSm" color="tertiary" style={{ marginTop: 8 }}>
            {formattedDate}
          </AppText>
        </View>
      </Pressable>
    );
  };

  const renderFooter = () => {
    if (!isFetchingNextPage) return null;
    return <ActivityIndicator style={{ padding: 16 }} color={theme.colors.primary} />;
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background.primary }]} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={theme.colors.text.primary} />
        </Pressable>
        <AppText variant="titleMd" weight="bold">پیام‌ها</AppText>
        <View style={{ width: 32 }} />
      </View>

      {!isConnected && (
        <View style={[styles.offlineBanner, { backgroundColor: theme.colors.status?.warning || '#F59E0B' }]}>
          <AppText variant="captionMd" color="inverse" align="center" weight="medium">
            شما آفلاین هستید. آخرین اطلاعات همگام‌سازی شده نمایش داده می‌شوند.
          </AppText>
        </View>
      )}

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : isError && !notifications.length ? (
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={48} color={theme.colors.text.tertiary} />
          <AppText variant="bodyMd" color="error" style={{ marginTop: 16 }}>اتصال اینترنت برقرار نیست. لطفاً اتصال خود را بررسی کنید.</AppText>
          <Pressable onPress={() => refetch()} style={{ marginTop: 16, padding: 8 }}>
            <AppText color="primary" weight="bold">تلاش مجدد</AppText>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.notification_id}
          renderItem={renderItem}
          contentContainerStyle={{ paddingBottom: 24 }}
          onEndReached={() => {
            if (hasNextPage) fetchNextPage();
          }}
          onEndReachedThreshold={0.5}
          ListFooterComponent={renderFooter}
          refreshing={isRefetching && !isFetchingNextPage}
          onRefresh={refetch}
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons name="notifications-off-outline" size={48} color={theme.colors.text.tertiary} />
              <AppText variant="bodyMd" color="secondary" style={{ marginTop: 16 }}>پیام جدیدی وجود ندارد.</AppText>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)'
  },
  offlineBanner: { paddingVertical: 8, paddingHorizontal: 16 },
  backBtn: { padding: 4 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  notifCard: {
    flexDirection: 'row-reverse',
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconContainer: {
    width: 40,
    alignItems: 'center',
    paddingTop: 4,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    position: 'absolute',
    top: 4,
    right: 4,
  },
  contentContainer: {
    flex: 1,
    paddingRight: 12,
  }
});
