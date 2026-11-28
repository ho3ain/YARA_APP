/**
 * My Consultations Screen (Workstream 1).
 *
 * Real list, categorized tabs (Upcoming, Active, Action Required, Completed, Cancelled),
 * search, live refresh, and one-tap access to consultation rooms.
 */

import React, { useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useNetInfo } from "@react-native-community/netinfo";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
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

import { CONSULTATION_COPY } from "../copy";
import { CASE_STATUS_LABELS } from "../constants";
import { useConsultationCases } from "../hooks";
import { describeConsultationError } from "../utils/consultationErrors";
import { asString } from "../utils/records";
import { formatJalaliOrUndecided } from "../utils/format";
import { casePriorityLabel } from "../utils/guards";
import { CaseStatusChip } from "../components/CaseStatusChip";

type CategoryTab = "ALL" | "UPCOMING" | "ACTIVE" | "ACTION_REQUIRED" | "COMPLETED" | "CANCELLED";

const TABS: { key: CategoryTab; label: string }[] = [
  { key: "ALL", label: "همه" },
  { key: "UPCOMING", label: "پیش‌رو" },
  { key: "ACTIVE", label: "در حال انجام" },
  { key: "ACTION_REQUIRED", label: "نیازمند اقدام" },
  { key: "COMPLETED", label: "پایان‌یافته" },
  { key: "CANCELLED", label: "لغو شده" },
];

export function ConsultationCasesScreen() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { isConnected } = useNetInfo();
  const isOnline = isConnected !== false;

  const [activeTab, setActiveTab] = useState<CategoryTab>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const query = useConsultationCases({ page: 1, limit: 100 }, true);
  const items = query.data?.items ?? [];

  const filteredItems = useMemo(() => {
    return items.filter((row) => {
      const status = (asString(row.status) ?? "").toLowerCase();
      const caseNumber = (asString(row.case_number) ?? "").toLowerCase();
      const caseId = (asString(row.case_id) ?? "").toLowerCase();

      // Search match
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        if (!caseNumber.includes(q) && !caseId.includes(q)) return false;
      }

      // Tab match
      if (activeTab === "ALL") return true;
      if (activeTab === "UPCOMING") {
        return status === "confirmed" || status === "booked" || status === "scheduled";
      }
      if (activeTab === "ACTIVE") {
        return status === "in_consultation" || status === "in_progress" || status === "active";
      }
      if (activeTab === "ACTION_REQUIRED") {
        return (
          status === "draft" ||
          status === "awaiting_payment" ||
          status === "pending_intake" ||
          status === "held"
        );
      }
      if (activeTab === "COMPLETED") {
        return status === "completed" || status === "closed" || status === "finalized";
      }
      if (activeTab === "CANCELLED") {
        return status === "cancelled" || status === "expired" || status === "rejected";
      }
      return true;
    });
  }, [items, activeTab, searchQuery]);

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <Header
        title="مشاوره‌های من"
        subtitle="مدیریت جلسات بالینی، نوبت‌ها و سوابق"
        showBack
        onBackPress={() => navigationRef.goBack()}
      />

      {!isOnline ? (
        <View style={[styles.offlineBanner, { backgroundColor: theme.colors.status.warning }]}>
          <AppText variant="captionMd" color="inverse" align="center">
            {CONSULTATION_COPY.casesOffline}
          </AppText>
        </View>
      ) : null}

      {/* Search Input */}
      <View style={styles.searchBar}>
        <View style={styles.searchBox}>
          <AppIcon name="Search" size={18} color={theme.colors.text.tertiary} />
          <TextInput
            style={[styles.searchInput, { color: theme.colors.text.primary }]}
            placeholder="جستجوی شماره پرونده یا پزشک..."
            placeholderTextColor={theme.colors.text.tertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery ? (
            <Pressable
              onPress={() => {
                haptics.selection();
                setSearchQuery("");
              }}
              style={({ pressed }) => ({ opacity: pressed ? theme.motion.pressed.opacity : 1 })}
              accessibilityRole="button"
              accessibilityLabel="پاک کردن جستجو"
            >
              <AppIcon name="X" size={16} color={theme.colors.text.tertiary} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Tabs Row */}
      <View style={styles.tabsContainer}>
        {TABS.map((tab) => (
          <Chip
            key={tab.key}
            label={tab.label}
            variant={activeTab === tab.key ? "info" : "neutral"}
            size="sm"
            onPress={() => {
              haptics.selection();
              setActiveTab(tab.key);
            }}
          />
        ))}
      </View>

      {/* Main List */}
      {query.isLoading && items.length === 0 ? (
        <LoadingState message="در حال بارگذاری مشاوره‌ها..." />
      ) : query.isError && items.length === 0 ? (
        <ErrorState
          message="خطا در دریافت لیست مشاوره‌ها"
          detail={describeConsultationError(query.error)}
          onRetry={() => void query.refetch()}
          retryLabel={CONSULTATION_COPY.retry}
        />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon="ClipboardList"
          title="مشاوره‌ای یافت نشد"
          message={
            searchQuery || activeTab !== "ALL"
              ? "هیچ مشاوره‌ای با این فیلتر یا عبارت جستجو مطابقت ندارد."
              : CONSULTATION_COPY.casesEmpty
          }
          actionLabel="ثبت درخواست مشاوره جدید"
          onAction={() => navigationRef.navigate(Routes.Consultation.NewCase)}
        />
      ) : (
        <FlatList
          data={filteredItems}
          keyExtractor={(row, index) => asString(row.case_id) ?? `row-${index}`}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching}
              onRefresh={() => void query.refetch()}
            />
          }
          renderItem={({ item: row }) => {
            const caseId = asString(row.case_id) ?? "";
            const caseNumber = asString(row.case_number) ?? caseId;
            const status = asString(row.status);
            const priority = asString(row.priority);
            const createdAt = asString(row.created_at);
            const isActive =
              status === "in_consultation" || status === "in_progress" || status === "active";
            const needsPayment = status === "awaiting_payment" || status === "held";

            return (
              <Card
                testID={`case-card-${caseId}`}
                variant="default"
                padding="md"
                interactive
                onPress={() => {
                  haptics.selection();
                  navigationRef.navigate(Routes.Consultation.CaseDetail, { caseId });
                }}
                style={styles.caseCard}
              >
                <View style={styles.cardTop}>
                  <View style={styles.caseInfo}>
                    <AppText variant="bodyMd" weight="bold" numberOfLines={1}>
                      {`پرونده ${caseNumber}`}
                    </AppText>
                    <AppText variant="captionSm" color="secondary">
                      {`اولویت: ${casePriorityLabel(priority)}`}
                    </AppText>
                  </View>
                  <CaseStatusChip status={status} />
                </View>

                <View style={styles.cardBottom}>
                  <View style={styles.dateRow}>
                    <AppIcon
                      name="Clock"
                      size={theme.icons.xs ?? 12}
                      color={theme.colors.text.tertiary}
                    />
                    <AppText variant="captionSm" color="tertiary">
                      {formatJalaliOrUndecided(createdAt)}
                    </AppText>
                  </View>

                  <View style={styles.actionButtonsRow}>
                    {isActive ? (
                      <Button
                        title="ورود به اتاق گفتگو"
                        size="sm"
                        variant="primary"
                        leftIcon="MessageSquare"
                        onPress={() =>
                          navigationRef.navigate(Routes.Consultation.Chat, {
                            conversationId: caseId,
                            caseId,
                          })
                        }
                      />
                    ) : needsPayment ? (
                      <Button
                        title="تکمیل پرداخت"
                        size="sm"
                        variant="outline"
                        leftIcon="CreditCard"
                        onPress={() =>
                          navigationRef.navigate(Routes.Consultation.CaseDetail, { caseId })
                        }
                      />
                    ) : (
                      <Button
                        title="مشاهده جزئیات"
                        size="sm"
                        variant="ghost"
                        rightIcon="ChevronLeft"
                        onPress={() =>
                          navigationRef.navigate(Routes.Consultation.CaseDetail, { caseId })
                        }
                      />
                    )}
                  </View>
                </View>
              </Card>
            );
          }}
        />
      )}

      {/* Floating CTA */}
      <View style={styles.floatingBottom}>
        <Button
          title="درخواست مشاوره جدید"
          variant="primary"
          leftIcon="Plus"
          fullWidth
          disabled={!isOnline}
          onPress={() => navigationRef.navigate(Routes.Consultation.NewCase)}
        />
      </View>
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    offlineBanner: {
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.lg,
    },
    searchBar: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.sm,
    },
    searchBox: {
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.colors.background.elevated,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing.sm,
      height: 42,
      gap: theme.spacing.xs,
    },
    searchInput: {
      flex: 1,
      textAlign: "right",
      fontSize: 14,
    },
    tabsContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      gap: theme.spacing.xs,
    },
    listContent: {
      padding: theme.spacing.lg,
      paddingBottom: 100,
      gap: theme.spacing.sm,
    },
    caseCard: {
      gap: theme.spacing.sm,
    },
    cardTop: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: theme.spacing.sm,
    },
    caseInfo: {
      flex: 1,
      alignItems: "flex-end",
      gap: 2,
    },
    cardBottom: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
      paddingTop: theme.spacing.xs,
    },
    dateRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    actionButtonsRow: {
      flexDirection: "row-reverse",
      gap: theme.spacing.xs,
    },
    floatingBottom: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      padding: theme.spacing.lg,
      backgroundColor: theme.colors.background.surface,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
    },
  });
