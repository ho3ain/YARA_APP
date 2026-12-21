import React, { useCallback, useEffect, useState } from "react";
import { Alert, FlatList, Pressable, View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";

import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { Card } from "@/src/components/ui/Card";
import { Button } from "@/src/components/ui/Button";
import { AppText } from "@/src/components/ui/AppText";
import { Spinner } from "@/src/components/ui/Spinner";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { haptics } from "@/src/lib/haptics";
import {
  communityApi,
  type CommunityMembership,
  type CommunityReport,
} from "@/src/lib/api/endpoints/community";

export function CommunityModerationScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const theme = useAppTheme();
  const { communityId } = (route.params as { communityId: string }) || {};

  const [tab, setTab] = useState<"MEMBERS" | "REPORTS" | "INVITES">("MEMBERS");
  const [members, setMembers] = useState<CommunityMembership[]>([]);
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [generatedInvite, setGeneratedInvite] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!communityId) return;
    try {
      setLoading(true);
      setError(null);
      if (tab === "MEMBERS") {
        const res = await communityApi.listMembers(communityId);
        setMembers(Array.isArray(res.data) ? res.data : ((res.data as any)?.items || []));
      } else if (tab === "REPORTS") {
        const res = await (communityApi as any).listCommunityReports?.(communityId) || { data: [] };
        setReports(Array.isArray(res.data) ? res.data : (res.data?.items || []));
      }
    } catch {
      setError("خطا در دریافت اطلاعات مدیریتی");
    } finally {
      setLoading(false);
    }
  }, [communityId, tab]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleReviewMember = async (targetUserId: string, decision: "APPROVE" | "REJECT") => {
    try {
      haptics.selection();
      await communityApi.reviewMembershipRequest(communityId, targetUserId, { decision });
      Alert.alert("انجام شد", decision === "APPROVE" ? "عضویت تأیید شد" : "درخواست رد شد");
      loadData();
    } catch {
      Alert.alert("خطا", "خطا در بررسی عضو");
    }
  };

  const handleResolveReport = async (reportId: string, status: "ACTIONED" | "REJECTED") => {
    try {
      haptics.selection();
      await (communityApi as any).resolveReport?.(reportId, { status });
      Alert.alert("انجام شد", "وضعیت گزارش ثبت گردید");
      loadData();
    } catch {
      Alert.alert("خطا", "خطا در ثبت نتیجه گزارش");
    }
  };

  const handleCreateInvite = async () => {
    try {
      haptics.selection();
      const res = await communityApi.createInvitation(communityId, { expires_in_days: 7 });
      setGeneratedInvite(res.data?.invitation_code || "کد دعوت ایجاد شد");
    } catch {
      Alert.alert("خطا", "خطا در ایجاد دعوت‌نامه");
    }
  };

  const renderMember = ({ item }: { item: CommunityMembership }) => (
    <Card variant="default" padding="md" style={{ marginBottom: theme.spacing.sm }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
        <View style={{ flex: 1 }}>
          <AppText variant="headingSm" color="primary">
            {item.first_name} {item.last_name || "کاربر"}
          </AppText>
          <AppText variant="captionMd" color="secondary" style={{ marginTop: theme.spacing[2] }}>
            وضعیت: {item.status}
          </AppText>
        </View>
        <View
          style={{
            backgroundColor: theme.colors.action.primarySoft,
            paddingHorizontal: theme.spacing.xs,
            paddingVertical: theme.spacing[2],
            borderRadius: theme.radius.sm,
          }}
        >
          <AppText variant="captionSm" weight="medium" style={{ color: theme.colors.action.primary }}>
            {item.role}
          </AppText>
        </View>
      </View>
      {item.status === "PENDING_APPROVAL" ? (
        <View
          style={{
            flexDirection: "row",
            gap: theme.spacing.sm,
            marginTop: theme.spacing.sm,
            paddingTop: theme.spacing.xs,
            borderTopWidth: 1,
            borderColor: theme.colors.border.secondary,
          }}
        >
          <Button
            title="تأیید"
            variant="primary"
            size="sm"
            onPress={() => handleReviewMember(item.user_id, "APPROVE")}
            style={{ flex: 1 }}
          />
          <Button
            title="رد"
            variant="destructive"
            size="sm"
            onPress={() => handleReviewMember(item.user_id, "REJECT")}
            style={{ flex: 1 }}
          />
        </View>
      ) : null}
    </Card>
  );

  const renderReport = ({ item }: { item: CommunityReport }) => (
    <Card variant="default" padding="md" style={{ marginBottom: theme.spacing.sm }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
        <View style={{ flex: 1 }}>
          <AppText variant="headingSm" color="primary">
            نوع تخلف: {item.violation_category}
          </AppText>
          <AppText variant="captionMd" color="secondary" style={{ marginTop: theme.spacing[2] }}>
            هدف: {item.target_type}
          </AppText>
        </View>
        <View
          style={{
            backgroundColor: theme.colors.status.errorSoft,
            paddingHorizontal: theme.spacing.xs,
            paddingVertical: theme.spacing[2],
            borderRadius: theme.radius.sm,
          }}
        >
          <AppText variant="captionSm" weight="medium" style={{ color: theme.colors.status.errorText }}>
            {item.status}
          </AppText>
        </View>
      </View>
      {item.description ? (
        <AppText variant="bodySm" color="secondary" style={{ marginTop: theme.spacing.xs }}>
          {item.description}
        </AppText>
      ) : null}
      {item.status === "SUBMITTED" ? (
        <View
          style={{
            flexDirection: "row",
            gap: theme.spacing.sm,
            marginTop: theme.spacing.sm,
            paddingTop: theme.spacing.xs,
            borderTopWidth: 1,
            borderColor: theme.colors.border.secondary,
          }}
        >
          <Button
            title="رسیدگی شد"
            variant="primary"
            size="sm"
            onPress={() => handleResolveReport(item.report_id, "ACTIONED")}
            style={{ flex: 1 }}
          />
          <Button
            title="رد گزارش"
            variant="outline"
            size="sm"
            onPress={() => handleResolveReport(item.report_id, "REJECTED")}
            style={{ flex: 1 }}
          />
        </View>
      ) : null}
    </Card>
  );

  return (
    <Screen contentPadding={0} edges={["top"]} scrollable={false}>
      <Header
        title="مدیریت و نظارت جامعه"
        showBack
        onBackPress={() => navigation.goBack()}
      />

      {/* Tabs */}
      <View
        style={{
          flexDirection: "row",
          backgroundColor: theme.colors.background.surface,
          borderBottomWidth: 1,
          borderColor: theme.colors.border.secondary,
        }}
      >
        <Pressable
          style={({ pressed }) => ({
            flex: 1,
            paddingVertical: theme.spacing.sm,
            alignItems: "center",
            borderBottomWidth: tab === "MEMBERS" ? 2 : 0,
            borderColor: theme.colors.action.primary,
            opacity: pressed ? theme.motion.pressed.opacity : 1,
          })}
          onPress={() => {
            haptics.selection();
            setTab("MEMBERS");
          }}
        >
          <AppText
            variant="labelMd"
            color={tab === "MEMBERS" ? "primary" : "secondary"}
            weight={tab === "MEMBERS" ? "bold" : "regular"}
          >
            اعضا و درخواست‌ها
          </AppText>
        </Pressable>

        <Pressable
          style={({ pressed }) => ({
            flex: 1,
            paddingVertical: theme.spacing.sm,
            alignItems: "center",
            borderBottomWidth: tab === "REPORTS" ? 2 : 0,
            borderColor: theme.colors.action.primary,
            opacity: pressed ? theme.motion.pressed.opacity : 1,
          })}
          onPress={() => {
            haptics.selection();
            setTab("REPORTS");
          }}
        >
          <AppText
            variant="labelMd"
            color={tab === "REPORTS" ? "primary" : "secondary"}
            weight={tab === "REPORTS" ? "bold" : "regular"}
          >
            گزارش‌های تخلف
          </AppText>
        </Pressable>

        <Pressable
          style={({ pressed }) => ({
            flex: 1,
            paddingVertical: theme.spacing.sm,
            alignItems: "center",
            borderBottomWidth: tab === "INVITES" ? 2 : 0,
            borderColor: theme.colors.action.primary,
            opacity: pressed ? theme.motion.pressed.opacity : 1,
          })}
          onPress={() => {
            haptics.selection();
            setTab("INVITES");
          }}
        >
          <AppText
            variant="labelMd"
            color={tab === "INVITES" ? "primary" : "secondary"}
            weight={tab === "INVITES" ? "bold" : "regular"}
          >
            کد دعوت
          </AppText>
        </Pressable>
      </View>

      <View style={{ flex: 1, paddingHorizontal: theme.spacing.lg }}>
        {error ? (
          <View style={{ marginVertical: theme.spacing.md }}>
            <ErrorBanner message={error} actionLabel="تلاش دوباره" onAction={loadData} />
          </View>
        ) : null}

        {loading ? (
          <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
            <Spinner size="large" />
          </View>
        ) : tab === "MEMBERS" ? (
          <FlatList
            data={members}
            keyExtractor={(item) => item.membership_id}
            renderItem={renderMember}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingVertical: theme.spacing.md }}
            ListEmptyComponent={
              <EmptyState
                title="عضوی برای نمایش وجود ندارد"
                message="هیچ درخواستی در صف بررسی قرار ندارد."
              />
            }
          />
        ) : tab === "REPORTS" ? (
          <FlatList
            data={reports}
            keyExtractor={(item) => item.report_id}
            renderItem={renderReport}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingVertical: theme.spacing.md }}
            ListEmptyComponent={
              <EmptyState
                title="گزارش تخلفی وجود ندارد"
                message="تمام گزارش‌های ارسالی کاربران بررسی شده‌اند."
              />
            }
          />
        ) : (
          <Card variant="default" padding="lg" style={{ marginTop: theme.spacing.md, alignItems: "center" }}>
            <AppText variant="headingSm" color="primary" align="center" style={{ marginBottom: theme.spacing.xs }}>
              ایجاد کد دعوت اختصاصی
            </AppText>
            <AppText variant="bodySm" color="secondary" align="center" style={{ marginBottom: theme.spacing.md }}>
              با ایجاد کد دعوت، کاربران می‌توانند حتی در صورت خصوصی بودن جامعه، به آن بپیوندند.
            </AppText>

            {generatedInvite ? (
              <View
                style={{
                  backgroundColor: theme.colors.background.tinted,
                  padding: theme.spacing.md,
                  borderRadius: theme.radius.md,
                  width: "100%",
                  alignItems: "center",
                  marginBottom: theme.spacing.md,
                }}
              >
                <AppText variant="captionSm" color="secondary" style={{ marginBottom: theme.spacing[2] }}>
                  کد دعوت جدید شما:
                </AppText>
                <AppText variant="headingMd" color="primary" weight="bold">
                  {generatedInvite}
                </AppText>
              </View>
            ) : null}

            <Button
              title="+ ایجاد کد دعوت ۷ روزه"
              variant="primary"
              size="md"
              onPress={handleCreateInvite}
              fullWidth
            />
          </Card>
        )}
      </View>
    </Screen>
  );
}
