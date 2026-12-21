import React, { useEffect, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Spacer } from "@/src/components/ui/Spacer";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { haptics } from "@/src/lib/haptics";
import { communityApi } from "@/src/lib/api/endpoints/community";

export function FeedPreferencesScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation();
  const styles = makeStyles(theme);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [personalizationEnabled, setPersonalizationEnabled] = useState(true);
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
        ...( { followed_hashtag_ids: followedTags.map((t) => t.hashtag_id) } as any),
      });
      Alert.alert("ذخیره شد", "تنظیمات فید با موفقیت به‌روزرسانی شد.", [
        { text: "تأیید", onPress: () => navigation.goBack() },
      ]);
    } catch {
      Alert.alert("خطا", "ذخیره تنظیمات فید انجام نشد.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetPersonalization = () => {
    Alert.alert(
      "بازنشانی تاریخچه علایق",
      "آیا مطمئن هستید که می‌خواهید وزن‌ها و تاریخچه شخصی‌سازی فید خود را پاک کنید؟",
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "بازنشانی",
          style: "destructive",
          onPress: async () => {
            try {
              haptics.selection();
              await (communityApi as any).resetFeedPersonalization?.();
              Alert.alert("انجام شد", "تاریخچه علایق بازنشانی شد.");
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
      <Screen contentPadding={0} edges={["top"]}>
        <Header title="تنظیمات فید و علایق" showBack onBackPress={() => navigation.goBack()} />
        <LoadingState />
      </Screen>
    );
  }

  return (
    <Screen contentPadding={0} edges={["top"]} scrollable={false}>
      <Header
        title="تنظیمات فید و علایق"
        showBack
        onBackPress={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Personalization Toggle */}
        <Card variant="default" padding="lg">
          <View style={styles.switchRow}>
            <View style={{ flex: 1, paddingEnd: theme.spacing.md }}>
              <AppText variant="labelLg" color="primary">شخصی‌سازی هوشمند فید</AppText>
              <AppText variant="captionMd" color="secondary" style={{ marginTop: theme.spacing[2] }}>
                نمایش محتواهای متناسب با علایق و سوابق مطالعه سلامت شما
              </AppText>
            </View>
            <Switch
              value={personalizationEnabled}
              onValueChange={(val) => {
                haptics.toggle();
                setPersonalizationEnabled(val);
              }}
              trackColor={{ false: theme.colors.border.primary, true: theme.colors.action.primarySoft }}
              thumbColor={personalizationEnabled ? theme.colors.action.primary : theme.colors.background.surface}
            />
          </View>
        </Card>

        <Spacer size={12} />

        {/* Followed Topics */}
        <Card variant="default" padding="lg">
          <AppText variant="labelLg" color="primary">موضوعات و هشتگ‌های سلامت</AppText>
          <AppText variant="captionMd" color="secondary" style={{ marginTop: theme.spacing[4], marginBottom: theme.spacing.md }}>
            برای دنبال کردن یا لغو دنبال کردن موضوعات روی آن‌ها ضربه بزنید:
          </AppText>

          <View style={styles.tagsGrid}>
            {allTags.map((tag) => {
              const isFollowed = followedTags.some((t) => t.hashtag_id === tag.hashtag_id);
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
                    color={isFollowed ? "primary" : "secondary"}
                    weight={isFollowed ? "bold" : "regular"}
                  >
                    {isFollowed ? "✓ " : "# "}{tag.display_name}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <Spacer size={12} />

        {/* Reset Actions */}
        <Card variant="default" padding="lg">
          <AppText variant="labelLg" color="primary">حریم خصوصی و بازنشانی</AppText>
          <AppText variant="captionMd" color="secondary" style={{ marginTop: theme.spacing[4], marginBottom: theme.spacing.md }}>
            اگر می‌خواهید فید شما بدون سابقه لایک‌ها و بازدیدهای قبلی دوباره از ابتدا مرتب شود:
          </AppText>

          <Button
            title="بازنشانی تاریخچه علایق"
            variant="outline"
            onPress={handleResetPersonalization}
          />
        </Card>

        <Spacer size={20} />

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
    container: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      paddingBottom: 40,
    },
    switchRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    tagsGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing.xs,
    },
    tagChip: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.secondary,
    },
    tagChipFollowed: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primaryFaint,
    },
  });
}
