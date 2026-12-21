import React, { useCallback, useEffect, useState } from "react";
import { Alert, Switch, View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";

import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { Card } from "@/src/components/ui/Card";
import { AppText } from "@/src/components/ui/AppText";
import { Spinner } from "@/src/components/ui/Spinner";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { haptics } from "@/src/lib/haptics";
import {
  communityApi,
  type CommunityNotificationPreferences,
} from "@/src/lib/api/endpoints/community";

export function CommunityNotificationsScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const theme = useAppTheme();
  const { communityId } = (route.params as { communityId: string }) || {};

  const [prefs, setPrefs] = useState<CommunityNotificationPreferences>({
    announcements_enabled: true,
    educational_enabled: true,
    comments_enabled: true,
    mentions_enabled: true,
  });
  const [loading, setLoading] = useState(true);

  const loadPrefs = useCallback(async () => {
    if (!communityId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await communityApi.getNotificationPreferences(communityId);
      setPrefs(res.data || {
        announcements_enabled: true,
        educational_enabled: true,
        comments_enabled: true,
        mentions_enabled: true,
      });
    } catch {
      Alert.alert("خطا", "خطا در بارگذاری تنظیمات اعلان");
    } finally {
      setLoading(false);
    }
  }, [communityId]);

  useEffect(() => {
    loadPrefs();
  }, [loadPrefs]);

  const handleToggle = async (key: keyof CommunityNotificationPreferences, val: boolean) => {
    haptics.toggle();
    const updated = { ...prefs, [key]: val };
    setPrefs(updated);
    try {
      await communityApi.updateNotificationPreferences(communityId, { [key]: val });
    } catch {
      Alert.alert("خطا", "خطا در ذخیره تنظیمات");
      setPrefs(prefs);
    }
  };

  if (loading) {
    return (
      <Screen contentPadding={0} edges={["top"]}>
        <Header title="تنظیمات اعلان جامعه" showBack onBackPress={() => navigation.goBack()} />
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <Spinner size="large" />
        </View>
      </Screen>
    );
  }

  return (
    <Screen contentPadding={0} edges={["top"]} scrollable={false}>
      <Header
        title="تنظیمات دریافت اعلان‌ها"
        showBack
        onBackPress={() => navigation.goBack()}
      />

      <View style={{ paddingHorizontal: theme.spacing.lg }}>
        <Card variant="default" padding="lg">
          <AppText variant="headingSm" color="primary" style={{ marginBottom: theme.spacing.xs }}>
            تنظیمات اعلان‌های جامعه
          </AppText>
          <AppText variant="bodySm" color="secondary" style={{ lineHeight: 22, marginBottom: theme.spacing.md }}>
            می‌توانید مشخص کنید چه نوع رویدادهایی از این جامعه برای شما اعلان پیامکی/پوش ارسال شود.
          </AppText>

          {/* Announcement toggle */}
          <View
            style={{
              flexDirection: "row-reverse",
              justifyContent: "space-between",
              alignItems: "center",
              paddingVertical: theme.spacing.md,
              borderBottomWidth: 1,
              borderColor: theme.colors.border.secondary,
            }}
          >
            <View style={{ flex: 1, marginEnd: theme.spacing.md }}>
              <AppText variant="labelLg" color="primary">
                📢 اطلاعیه‌های مهم پزشک
              </AppText>
              <AppText variant="captionMd" color="secondary" style={{ marginTop: theme.spacing[2] }}>
                اخبار، رویدادها و تغییرات برنامه کاری
              </AppText>
            </View>
            <Switch
              value={prefs.announcements_enabled}
              onValueChange={(val) => handleToggle("announcements_enabled", val)}
              trackColor={{ false: theme.colors.border.primary, true: theme.colors.action.primarySoft }}
              thumbColor={prefs.announcements_enabled ? theme.colors.action.primary : theme.colors.background.surface}
            />
          </View>

          {/* Educational toggle */}
          <View
            style={{
              flexDirection: "row-reverse",
              justifyContent: "space-between",
              alignItems: "center",
              paddingVertical: theme.spacing.md,
              borderBottomWidth: 1,
              borderColor: theme.colors.border.secondary,
            }}
          >
            <View style={{ flex: 1, marginEnd: theme.spacing.md }}>
              <AppText variant="labelLg" color="primary">
                📚 مطالب آموزشی و سلامت
              </AppText>
              <AppText variant="captionMd" color="secondary" style={{ marginTop: theme.spacing[2] }}>
                راهنماها و مقالات تاییدشده توسط متخصص
              </AppText>
            </View>
            <Switch
              value={prefs.educational_enabled}
              onValueChange={(val) => handleToggle("educational_enabled", val)}
              trackColor={{ false: theme.colors.border.primary, true: theme.colors.action.primarySoft }}
              thumbColor={prefs.educational_enabled ? theme.colors.action.primary : theme.colors.background.surface}
            />
          </View>

          {/* Comments toggle */}
          <View
            style={{
              flexDirection: "row-reverse",
              justifyContent: "space-between",
              alignItems: "center",
              paddingVertical: theme.spacing.md,
            }}
          >
            <View style={{ flex: 1, marginEnd: theme.spacing.md }}>
              <AppText variant="labelLg" color="primary">
                💬 پاسخ‌ها به دیدگاه من
              </AppText>
              <AppText variant="captionMd" color="secondary" style={{ marginTop: theme.spacing[2] }}>
                هنگامی که کاربری به نظر یا پرسش شما پاسخ می‌دهد
              </AppText>
            </View>
            <Switch
              value={prefs.comments_enabled}
              onValueChange={(val) => handleToggle("comments_enabled", val)}
              trackColor={{ false: theme.colors.border.primary, true: theme.colors.action.primarySoft }}
              thumbColor={prefs.comments_enabled ? theme.colors.action.primary : theme.colors.background.surface}
            />
          </View>
        </Card>
      </View>
    </Screen>
  );
}
