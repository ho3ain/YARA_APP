/**
 * Unified Notifications Center (Workstream 8).
 *
 * Consolidates all system notifications: Consultations, Care Community,
 * Medication Reminders, and System Announcements into a single clean surface.
 */

import React, { useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from "react-native";
import { useNetInfo } from "@react-native-community/netinfo";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { haptics } from "@/src/lib/haptics";
import {
  useNotifications,
  useUnreadCount,
  useMarkAsRead,
} from "../hooks/useNotifications";
import type { NotificationEntity } from "@/src/lib/api/endpoints/notification";

type CategoryFilter = "ALL" | "CONSULTATION" | "COMMUNITY" | "MEDICATION" | "SYSTEM";

const CATEGORY_TABS: { key: CategoryFilter; label: string }[] = [
  { key: "ALL", label: "همه" },
  { key: "CONSULTATION", label: "مشاوره‌ها" },
  { key: "COMMUNITY", label: "انجمن" },
  { key: "MEDICATION", label: "یادآورها" },
  { key: "SYSTEM", label: "سیستم" },
];

export function NotificationsCenterScreen() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { isConnected } = useNetInfo();
  const isOnline = isConnected !== false;

  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>("ALL");
  const [unreadOnly, setUnreadOnly] = useState(false);

  const notificationsQuery = useNotifications();
  const unreadCountQuery = useUnreadCount();
  const markAsReadMutation = useMarkAsRead();

  const allItems: NotificationEntity[] =
    notificationsQuery.data?.pages.flatMap((page) => page.data) ?? [];

  const filteredItems = allItems.filter((item) => {
    if (unreadOnly && item.status === "READ") return false;
    if (selectedCategory === "ALL") return true;
    const type = item.type?.toUpperCase() ?? "";
    if (selectedCategory === "CONSULTATION") {
      return type.includes("CONSULTATION") || type.includes("BOOKING") || type.includes("CASE");
    }
    if (selectedCategory === "COMMUNITY") {
      return type.includes("COMMUNITY") || type.includes("POST") || type.includes("COMMENT");
    }
    if (selectedCategory === "MEDICATION") {
      return type.includes("MEDICATION") || type.includes("REMINDER") || type.includes("REFILL");
    }
    if (selectedCategory === "SYSTEM") {
      return type.includes("SYSTEM") || type.includes("SECURITY") || type.includes("SUPPORT");
    }
    return true;
  });

  const handleNotificationPress = async (item: NotificationEntity) => {
    haptics.selection();
    if (item.status !== "READ" && item.notification_id && isOnline) {
      markAsReadMutation.mutate(item.notification_id);
    }

    const meta = item.metadata ?? {};
    if (meta.caseId || meta.service_case_id) {
      const caseId = (meta.caseId || meta.service_case_id) as string;
      navigationRef.navigate(Routes.Root.Consultation, {
        screen: Routes.Consultation.CaseDetail,
        params: { caseId },
      });
    } else if (meta.communityId || meta.postId) {
      navigationRef.navigate(Routes.Community.Discovery);
    }
  };

  const getCategoryIcon = (type?: string): { name: any; color: string } => {
    const t = type?.toUpperCase() ?? "";
    if (t.includes("CONSULTATION") || t.includes("BOOKING")) {
      return { name: "Calendar", color: theme.colors.status.info };
    }
    if (t.includes("COMMUNITY")) {
      return { name: "Users", color: theme.colors.action.primary };
    }
    if (t.includes("MEDICATION") || t.includes("REFILL")) {
      return { name: "Pill", color: theme.colors.status.success };
    }
    return { name: "Bell", color: theme.colors.text.secondary };
  };

  const unreadCount = typeof unreadCountQuery.data === "number" ? unreadCountQuery.data : 0;

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <Header
        title="مرکز اعلان‌ها"
        subtitle={unreadCount > 0 ? `${unreadCount} اعلان خوانده‌نشده` : "تمامی اعلان‌ها به‌روز هستند"}
        showBack
        onBackPress={() => navigationRef.goBack()}
      />

      {/* Categories & Filter Chips */}
      <View style={styles.filterBar}>
        <View style={styles.tabsRow}>
          {CATEGORY_TABS.map((tab) => (
            <Chip
              key={tab.key}
              label={tab.label}
              variant={selectedCategory === tab.key ? "info" : "neutral"}
              size="sm"
              onPress={() => {
                haptics.selection();
                setSelectedCategory(tab.key);
              }}
            />
          ))}
        </View>
        <Pressable
          style={({ pressed }) => [
            styles.unreadToggle,
            unreadOnly && { backgroundColor: theme.colors.background.tinted },
            { opacity: pressed ? theme.motion.pressed.opacity : 1 },
          ]}
          onPress={() => {
            haptics.toggle();
            setUnreadOnly((prev) => !prev);
          }}
          accessibilityRole="button"
          accessibilityLabel="فقط خوانده‌نشده‌ها"
        >
          <AppText
            variant="captionMd"
            weight={unreadOnly ? "bold" : "regular"}
            color={unreadOnly ? "primary" : "secondary"}
          >
            {unreadOnly ? "✓ فقط خوانده‌نشده" : "فقط خوانده‌نشده"}
          </AppText>
        </Pressable>
      </View>

      {/* Main List */}
      {notificationsQuery.isLoading && allItems.length === 0 ? (
        <LoadingState message="در حال دریافت اعلان‌ها..." />
      ) : notificationsQuery.isError && allItems.length === 0 ? (
        <ErrorState
          message="خطا در دریافت اعلان‌ها"
          onRetry={() => void notificationsQuery.refetch()}
          retryLabel="تلاش مجدد"
        />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon="BellOff"
          title="اعلانی یافت نشد"
          message={
            unreadOnly
              ? "هیچ اعلان خوانده‌نشده‌ای در این بخش وجود ندارد."
              : "هنوز اعلانی برای حساب کاربری شما ثبت نشده است."
          }
        />
      ) : (
        <FlatList
          data={filteredItems}
          keyExtractor={(item) => item.notification_id || Math.random().toString()}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={notificationsQuery.isRefetching}
              onRefresh={() => {
                void notificationsQuery.refetch();
                void unreadCountQuery.refetch();
              }}
            />
          }
          onEndReached={() => {
            if (notificationsQuery.hasNextPage && !notificationsQuery.isFetchingNextPage) {
              void notificationsQuery.fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.4}
          renderItem={({ item }) => {
            const isUnread = item.status !== "READ";
            const icon = getCategoryIcon(item.type);
            const formattedDate = item.created_at
              ? new Date(item.created_at).toLocaleDateString("fa-IR")
              : "";

            return (
              <Card
                variant="default"
                padding="md"
                interactive
                onPress={() => handleNotificationPress(item)}
                style={[
                  styles.notificationCard,
                  isUnread && {
                    backgroundColor: theme.colors.background.elevated,
                    borderColor: theme.colors.border.secondary,
                  },
                ]}
              >
                <View style={styles.cardHeader}>
                  <View style={styles.iconContainer}>
                    <AppIcon name={icon.name} size={18} color={icon.color} />
                  </View>
                  <View style={styles.headerText}>
                    <AppText
                      variant="bodyMd"
                      weight={isUnread ? "bold" : "medium"}
                      style={styles.title}
                      numberOfLines={1}
                    >
                      {item.custom_subject || "اعلان جدید"}
                    </AppText>
                    {formattedDate ? (
                      <AppText variant="captionSm" color="tertiary">
                        {formattedDate}
                      </AppText>
                    ) : null}
                  </View>
                  {isUnread && <View style={styles.unreadDot} />}
                </View>

                {item.custom_body ? (
                  <AppText
                    variant="bodySm"
                    color="secondary"
                    numberOfLines={2}
                    style={styles.bodyText}
                  >
                    {item.custom_body}
                  </AppText>
                ) : null}
              </Card>
            );
          }}
        />
      )}
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    filterBar: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
      gap: theme.spacing.xs,
    },
    tabsRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.xs,
    },
    unreadToggle: {
      alignSelf: "flex-start",
      paddingVertical: theme.spacing.xxs,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radius.sm,
    },
    listContent: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["6xl"],
      gap: theme.spacing.sm,
    },
    notificationCard: {
      gap: theme.spacing.xs,
    },
    cardHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    iconContainer: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.background.tinted,
    },
    headerText: {
      flex: 1,
      alignItems: "flex-end",
    },
    title: {
      textAlign: "right",
    },
    bodyText: {
      textAlign: "right",
      lineHeight: 20,
    },
    unreadDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.colors.status.info,
    },
  });
