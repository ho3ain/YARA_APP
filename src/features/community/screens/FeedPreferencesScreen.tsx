import React, { useEffect, useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View,
} from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Spacer } from "@/src/components/ui/Spacer";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { communityApi } from "@/src/lib/api/endpoints/community";

export function FeedPreferencesScreen() {
  const theme = useAppTheme();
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
      setSaving(true);
      await communityApi.updateFeedPreferences({
        personalization_enabled: personalizationEnabled,
        followed_hashtag_ids: followedTags.map((t) => t.hashtag_id),
      });
      Alert.alert("ذخیره شد", "تنظیمات فید با موفقیت به‌روزرسانی شد.");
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
              await communityApi.resetFeedPersonalization();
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
      <Screen>
        <Header title="تنظیمات فید و علایق" />
        <LoadingState />
      </Screen>
    );
  }

  return (
    <Screen>
      <Header title="تنظیمات فید و علایق" />
      <ScrollView contentContainerStyle={styles.container}>
        {/* Personalization Toggle */}
        <Card style={styles.card}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <AppText variant="labelLg">شخصی‌سازی هوشمند فید</AppText>
              <AppText variant="captionMd" color="secondary">
                نمایش محتواهای متناسب با علایق و سوابق مطالعه سلامت شما
              </AppText>
            </View>
            <Switch
              value={personalizationEnabled}
              onValueChange={setPersonalizationEnabled}
              trackColor={{ false: "#e0e0e0", true: theme.colors.action.primary }}
            />
          </View>
        </Card>

        {/* Followed Topics */}
        <Card style={styles.card}>
          <AppText variant="labelLg">موضوعات و هشتگ‌های سلامت</AppText>
          <AppText variant="captionMd" color="secondary" style={{ marginTop: 4 }}>
            برای دنبال کردن یا لغو دنبال کردن موضوعات روی آن‌ها ضربه بزنید:
          </AppText>

          <Spacer size={12} />

          <View style={styles.tagsGrid}>
            {allTags.map((tag) => {
              const isFollowed = followedTags.some((t) => t.hashtag_id === tag.hashtag_id);
              return (
                <TouchableOpacity
                  key={tag.hashtag_id}
                  style={[styles.tagChip, isFollowed && styles.tagChipFollowed]}
                  onPress={() => handleToggleTag(tag)}
                >
                  <AppText
                    variant="bodySm"
                    style={[styles.tagText, isFollowed && styles.tagTextFollowed]}
                  >
                    {isFollowed ? "✓ " : "# "}{tag.display_name}
                  </AppText>
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>

        {/* Reset Actions */}
        <Card style={styles.card}>
          <AppText variant="labelLg">حریم خصوصی و بازنشانی</AppText>
          <AppText variant="captionMd" color="secondary" style={{ marginTop: 4 }}>
            اگر می‌خواهید فید شما بدون سابقه لایک‌ها و بازدیدهای قبلی دوباره از ابتدا مرتب شود:
          </AppText>

          <Spacer size={12} />

          <Button
            title="بازنشانی تاریخچه علایق (Reset Feed)"
            variant="outline"
            onPress={handleResetPersonalization}
          />
        </Card>

        <Spacer size={16} />

        <Button
          title={saving ? "در حال ذخیره..." : "ذخیره تغییرات"}
          onPress={handleSavePreferences}
        />
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      padding: 16,
      gap: 16,
    },
    card: {
      padding: 16,
    },
    switchRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    tagsGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    tagChip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.secondary,
    },
    tagChipFollowed: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primaryFaint,
    },
    tagText: {
      color: theme.colors.text.primary,
    },
    tagTextFollowed: {
      color: theme.colors.action.primary,
      fontWeight: "700",
    },
  });
}
