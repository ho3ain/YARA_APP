import { Spinner } from "@/src/components/ui/Spinner";
import type { AppTheme } from "@/src/theme/types";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { OfflineBanner } from "@/src/components/feedback/OfflineBanner";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import React, { useMemo } from "react";
import { View, StyleSheet, Pressable, FlatList } from "react-native";
import { useNavigation, useScrollToTop } from "@react-navigation/native";
import { SwipeActionRow } from "@/src/components/motion/SwipeActionRow";
import Toast from "react-native-toast-message";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Routes } from "@/src/navigation/routes";
import { navigationRef } from "@/src/navigation/navigationRef";
import type { TodayStackParamList } from "@/src/navigation/types";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useNetInfo } from "@react-native-community/netinfo";
import { useNotifications, useMarkAsRead } from "../../notifications/hooks/useNotifications";
import { NotificationEntity } from "@/src/lib/api/endpoints/notification";
import { toJalaali } from "@/src/shared/calendar/jalaliDate";

export function MessagesScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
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
  // §23/A — re-tapping the tab scrolls the newest notification back into view.
  const listRef = React.useRef<FlatList>(null);
  useScrollToTop(listRef);

  const notifications = useMemo(() => {
    return data?.pages.flatMap(page => page.data) || [];
  }, [data]);

  const handlePressNotification = (item: NotificationEntity) => {
    // Care Circle lifecycle events (spec §5 page 11) deep-link to the care
    // network; the server metadata carries only category/event/entity_id.
    const meta = item.metadata as { category?: string } | null;
    if (meta?.category === "care_circle") {
      if (!item.read_at && item.status !== "READ" && isConnected) {
        markAsReadMutation.mutate(item.notification_id);
      }
      navigationRef.navigate(Routes.Root.CareNetwork, {
        screen: Routes.CareNetwork.Home,
      } as never);
      return;
    }
    // Determine read status mapped correctly from backend nullability or string enum safely
    const isUnread = !item.read_at && item.status !== 'READ';
    
    if (isUnread) {
      if (!isConnected) {
        Toast.show({
          type: "error",
          text1: "به اینترنت نیاز دارید",
          text2: "علامت‌گذاری به‌عنوان خوانده‌شده پس از اتصال انجام می‌شود.",
        });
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
      case "REMINDER": return "Stethoscope";
      case "ESCALATION": return "TriangleAlert";
      default: return "Bell";
    }
  };

  const renderItem = ({ item }: { item: NotificationEntity }) => {
    const isUnread = !item.read_at && item.status !== 'READ';
    const dateObj = new Date(item.created_at);
    const jalali = toJalaali(dateObj.getFullYear(), dateObj.getMonth() + 1, dateObj.getDate());
    const formattedDate = `${jalali.jy}/${jalali.jm}/${jalali.jd} - ${dateObj.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}`;

    const row = (
      <Pressable 
        style={[styles.notifCard, { backgroundColor: isUnread ? theme.colors.background.secondary : theme.colors.background.primary, borderBottomColor: theme.colors.border.secondary }]}
        onPress={() => handlePressNotification(item)}
      >
        <View style={styles.iconContainer}>
          <AppIcon name={getIconForType(item.type)} size={24} color={isUnread ? theme.colors.action.primary : theme.colors.text.tertiary} />
          {isUnread && <View style={[styles.unreadDot, { backgroundColor: theme.colors.action.primary }]} />}
        </View>
        <View style={styles.contentContainer}>
          <AppText variant="bodyMd" weight="bold" color={isUnread ? "primary" : "secondary"}>
            {item.custom_subject || "یادآور سیستم"}
          </AppText>
          <AppText variant="bodySm" color="secondary" style={{ marginTop: theme.spacing.xs }}>
            {item.custom_body || ""}
          </AppText>
          <AppText variant="captionSm" color="tertiary" style={{ marginTop: theme.spacing.sm }}>
            {formattedDate}
          </AppText>
        </View>
      </Pressable>
    );

    // B2 (§41) — swipe shortcut for the row's own «خواندم» action; the row
    // itself (tap) remains the non-gesture path. Only unread rows swipe:
    // a read message has no action left to shortcut, so it does not pretend.
    if (!isUnread) return row;
    return (
      <SwipeActionRow
        action={{
          key: `read-${item.notification_id}`,
          label: "خواندم",
          icon: "Check",
          disabled: markAsReadMutation.isPending,
          onPress: () => markAsReadMutation.mutate(item.notification_id),
        }}
      >
        {row}
      </SwipeActionRow>
    );
  };

  const renderFooter = () => {
    if (!isFetchingNextPage) return null;
    return <Spinner />;
  };

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="بازگشت">
          <AppIcon name="ChevronLeft" size={24} color={theme.colors.text.primary} />
        </Pressable>
        <AppText variant="headingMd" weight="bold">پیام‌ها</AppText>
        <View style={{ width: 32 }} />
      </View>

      <OfflineBanner visible={!isConnected} />

      {isLoading ? (
        <LoadingState />
      ) : isError && !notifications.length ? (
        <View style={styles.center}>
          <AppIcon name="WifiOff" size={48} color={theme.colors.text.tertiary} />
          <AppText variant="bodyMd" color="error" style={{ marginTop: theme.spacing.lg }}>اتصال اینترنت برقرار نیست. لطفاً اتصال خود را بررسی کنید.</AppText>
          <Pressable onPress={() => refetch()} style={{ marginTop: theme.spacing.lg, padding: theme.spacing.sm }}>
            <AppText color="primary" weight="bold">تلاش مجدد</AppText>
          </Pressable>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={notifications}
          keyExtractor={(item) => item.notification_id}
          renderItem={renderItem}
          contentContainerStyle={{ paddingBottom: theme.spacing.xxl }}
          onEndReached={() => {
            if (hasNextPage) fetchNextPage();
          }}
          onEndReachedThreshold={0.5}
          ListFooterComponent={renderFooter}
          refreshing={isRefetching && !isFetchingNextPage}
          onRefresh={refetch}
          ListEmptyComponent={
            <View style={styles.center}>
              <AppIcon name="BellOff" size={48} color={theme.colors.text.tertiary} />
              <AppText variant="bodyMd" color="secondary" style={{ marginTop: theme.spacing.lg }}>پیام جدیدی وجود ندارد.</AppText>
            </View>
          }
        />
      )}
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row-reverse',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: theme.spacing.lg,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border.secondary
    },
    offlineBanner: { paddingVertical: theme.spacing.sm, paddingHorizontal: theme.spacing.lg },
    backBtn: { padding: theme.spacing.xs },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    notifCard: {
      flexDirection: 'row-reverse',
      padding: theme.spacing.lg,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    iconContainer: {
      width: 40,
      alignItems: 'center',
      paddingTop: theme.spacing.xs,
    },
    unreadDot: {
      width: 8,
      height: 8,
      borderRadius: theme.radius.xs,
      position: 'absolute',
      top: 4,
      right: 4,
    },
    contentContainer: {
      flex: 1,
      paddingEnd: theme.spacing.md,
    }
  });
