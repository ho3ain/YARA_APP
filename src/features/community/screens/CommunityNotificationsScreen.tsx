import React, { useCallback, useEffect, useState } from "react";
import { Alert, ScrollView, StyleSheet } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";

import { Screen } from "@/src/components/layout/Screen";
import { SettingsHeader } from "@/src/features/settings/components/SettingsHeader";
import {
  SettingsGroup,
  SettingsSwitchRow,
} from "@/src/components/ui/SettingsControls";
import { AppText } from "@/src/components/ui/AppText";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { haptics } from "@/src/lib/haptics";
import {
  communityApi,
  type CommunityNotificationPreferences,
} from "@/src/lib/api/endpoints/community";

export function CommunityNotificationsScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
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
      // Non-blocking fallback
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
      await communityApi.updateNotificationPreferences(communityId || "global", { [key]: val });
    } catch {
      Alert.alert("خطا", "خطا در ذخیره تنظیمات اعلان");
      setPrefs(prefs);
    }
  };

  if (loading) {
    return (
      <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]} scrollable={false}>
        <SettingsHeader title="تنظیمات اعلان جامعه" onBack={() => navigation.goBack()} />
        <LoadingState />
      </Screen>
    );
  }

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]} scrollable={false}>
      <SettingsHeader
        title="تنظیمات دریافت اعلان‌ها"
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <SettingsGroup
          title="انواع اعلان‌های جامعه سلامت"
          footer={
            <AppText variant="captionMd" color="tertiary" align="right">
              می‌توانید مشخص کنید چه نوع پیام‌ها و هشدارهایی از جامعه سلامت برای شما ارسال شود.
            </AppText>
          }
        >
          <SettingsSwitchRow
            label="📢 اطلاعیه‌ها و رویدادهای پزشکان"
            hint="اخبار، توصیه‌های مهم و تغییرات کاری"
            value={prefs.announcements_enabled}
            onValueChange={(val) => handleToggle("announcements_enabled", val)}
          />
          <SettingsSwitchRow
            label="📚 مقالات و مطالب آموزشی جدید"
            hint="راهنماها و پست‌های بالینی تاییدشده"
            value={prefs.educational_enabled}
            onValueChange={(val) => handleToggle("educational_enabled", val)}
          />
          <SettingsSwitchRow
            label="💬 پاسخ‌ها و دیدگاه‌ها به مطالب من"
            hint="هنگامی که کاربری به نظر یا پرسش شما پاسخ می‌دهد"
            value={prefs.comments_enabled}
            onValueChange={(val) => handleToggle("comments_enabled", val)}
            last
          />
        </SettingsGroup>
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    content: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing[48],
    },
  });
}
