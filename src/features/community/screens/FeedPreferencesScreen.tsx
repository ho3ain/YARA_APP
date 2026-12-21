import React, { useEffect, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Spacer } from "@/src/components/ui/Spacer";
import { Screen } from "@/src/components/layout/Screen";
import { SettingsHeader } from "@/src/features/settings/components/SettingsHeader";
import {
  SettingsGroup,
  SettingsRow,
  SettingsSwitchRow,
  SettingsSurface,
} from "@/src/components/ui/SettingsControls";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { haptics } from "@/src/lib/haptics";
import { communityApi } from "@/src/lib/api/endpoints/community";
import { Routes } from "@/src/navigation/routes";

export function FeedPreferencesScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const styles = makeStyles(theme);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [personalizationEnabled, setPersonalizationEnabled] = useState(true);
  const [notifyDoctors, setNotifyDoctors] = useState(true);
  const [notifyReplies, setNotifyReplies] = useState(true);
  const [followedTags, setFollowedTags] = useState<any[]>([]);
  const [allTags, setAllTags] = useState<any[]>([]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [prefsRes, tagsRes] = await Promise.all([
        communityApi.getFeedPreferences(),
        communityApi.listHashtags({ featured_only: false, limit: 30 }),
      ]);
      setPersonalizationEnabled(prefsRes.data?.personalization_enabled ?? true);
      setFollowedTags(prefsRes.data?.followed_hashtags || []);
      setAllTags(tagsRes.data || []);
    } catch {
      //
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleToggleTag = async (tag: any) => {
    haptics.selection();
    const isFollowed = followedTags.some((t) => t.hashtag_id === tag.hashtag_id);
    if (isFollowed) {
      setFollowedTags((prev) => prev.filter((t) => t.hashtag_id !== tag.hashtag_id));
      await communityApi.unfollowHashtag(tag.hashtag_id);
    } else {
      setFollowedTags((prev) => [...prev, tag]);
      await communityApi.followHashtag(tag.hashtag_id);
    }
  };

  const handleSavePreferences = async () => {
    try {
      haptics.success();
      setSaving(true);
      await communityApi.updateFeedPreferences({
        personalization_enabled: personalizationEnabled,
        ...({ followed_hashtag_ids: followedTags.map((t) => t.hashtag_id) } as any),
      });
      Alert.alert("ذخیره شد", "تنظیمات جامعه سلامت با موفقیت به‌روزرسانی شد.", [
        { text: "تأیید", onPress: () => navigation.goBack() },
      ]);
    } catch {
      Alert.alert("خطا", "ذخیره تنظیمات انجام نشد.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetPersonalization = () => {
    Alert.alert(
      "بازنشانی تاریخچه علایق",
      "آیا مطمئن هستید که می‌خواهید وزن‌ها و سوابق مطالعه و بازدیدهای فید خود را پاک کنید؟",
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "بازنشانی",
          style: "destructive",
          onPress: async () => {
            try {
              haptics.selection();
              await (communityApi as any).resetFeedPersonalization?.();
              Alert.alert("انجام شد", "تاریخچه علایق با موفقیت بازنشانی شد.");
              loadData();
            } catch {
              Alert.alert("خطا", "بازنشانی انجام نشد.");
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]} scrollable={false}>
        <SettingsHeader title="تنظیمات جامعه سلامت" onBack={() => navigation.goBack()} />
        <LoadingState />
      </Screen>
    );
  }

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]} scrollable={false}>
      <SettingsHeader
        title="تنظیمات جامعه سلامت"
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ۱. بخش اعلان‌های جامعه سلامت */}
        <SettingsGroup
          title="اعلان‌ها و رویدادها"
          footer={
            <AppText variant="captionMd" color="tertiary" align="right">
              تنظیم دریافت هشدار برای فعالیت پزشکان و بازخوردهای مطالب سلامت شما.
            </AppText>
          }
        >
          <SettingsRow
            icon="Bell"
            label="صندوق اعلان‌های جامعه سلامت"
            hint="مشاهده تاریخچه پیام‌ها، پاسخ‌ها و نظرات"
            onPress={() => {
              haptics.selection();
              navigation.navigate(Routes.Community.Notifications, {
                communityId: "global",
              });
            }}
          />
          <SettingsSwitchRow
            label="اعلان پست‌های جدید پزشکان دنبال‌شده"
            value={notifyDoctors}
            onValueChange={(val) => {
              haptics.toggle();
              setNotifyDoctors(val);
            }}
          />
          <SettingsSwitchRow
            label="اعلان پاسخ‌ها و بازخوردهای جامعه"
            value={notifyReplies}
            onValueChange={(val) => {
              haptics.toggle();
              setNotifyReplies(val);
            }}
            last
          />
        </SettingsGroup>

        {/* ۲. بخش فید و الگوریتم هوشمند */}
        <SettingsGroup
          title="فید و شخصی‌سازی هوشمند"
          footer={
            <AppText variant="captionMd" color="tertiary" align="right">
              شخصی‌سازی الگوریتمی با تحلیل سبک خواندن و موضوعات مورد علاقه شما در یارا عمل می‌کند.
            </AppText>
          }
        >
          <SettingsSwitchRow
            label="شخصی‌سازی هوشمند فید"
            hint="نمایش محتواهای متناسب با علایق و سوابق سلامت شما"
            value={personalizationEnabled}
            onValueChange={(val) => {
              haptics.toggle();
              setPersonalizationEnabled(val);
            }}
          />
          <SettingsRow
            label="بازنشانی تاریخچه علایق"
            hint="پاک‌سازی سوابق بازدیدها و شخصی‌سازی الگوریتمی"
            destructive
            onPress={handleResetPersonalization}
            last
          />
        </SettingsGroup>

        {/* ۳. بخش موضوعات و هشتگ‌های سلامت */}
        <SettingsGroup
          title="موضوعات و هشتگ‌های دنبال‌شده"
          footer={
            <AppText variant="captionMd" color="tertiary" align="right">
              برای دنبال کردن یا حذف هر موضوع، روی آن ضربه بزنید.
            </AppText>
          }
        >
          <SettingsSurface style={styles.tagsContainer}>
            <View style={styles.tagsGrid}>
              {allTags.map((tag) => {
                const isFollowed = followedTags.some(
                  (t) => t.hashtag_id === tag.hashtag_id
                );
                return (
                  <Pressable
                    key={tag.hashtag_id}
                    style={({ pressed }) => [
                      styles.tagChip,
                      isFollowed && styles.tagChipFollowed,
                      { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                    ]}
                    onPress={() => handleToggleTag(tag)}
                  >
                    <AppText
                      variant="bodySm"
                      style={{
                        color: isFollowed
                          ? theme.colors.action.primary
                          : theme.colors.text.secondary,
                        fontWeight: isFollowed ? "bold" : "normal",
                      }}
                    >
                      {isFollowed ? "✓ " : "# "}{tag.display_name.replace(/^#/, "")}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </SettingsSurface>
        </SettingsGroup>

        <Spacer size={16} />

        {/* دکمه ذخیره تغییرات */}
        <Button
          title={saving ? "در حال ذخیره..." : "ذخیره تغییرات"}
          variant="primary"
          size="lg"
          onPress={handleSavePreferences}
          fullWidth
        />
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
    tagsContainer: {
      padding: theme.spacing.md,
    },
    tagsGrid: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.xs,
    },
    tagChip: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.secondary,
    },
    tagChipFollowed: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primaryFaint,
    },
  });
}
