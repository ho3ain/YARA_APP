import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";

import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Screen } from "@/src/components/layout/Screen";
import { SettingsHeader } from "@/src/features/settings/components/SettingsHeader";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import { haptics } from "@/src/lib/haptics";
import { communityApi, type CommunitySearchResult } from "@/src/lib/api/endpoints/community";
import { getProfessionals, professionalMediaUri } from "@/src/features/professionals/api";
import { toPersianDigits } from "@/src/utils/digits";

const POPULAR_SEARCHES = [
  "کنترل فشار خون و تغذیه",
  "دیابت و انسولین",
  "کبد چرب گرید ۲ و ۳",
  "میگرن و سردردهای عصبی",
  "تداخل داروی متفورمین",
  "کاهش اضطراب و استرس",
  "تقویت سیستم ایمنی",
  "بهداشت خواب و بی‌خوابی",
];

export function CommunitySearchScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const styles = makeStyles(theme);

  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<CommunitySearchResult | null>(null);
  const [doctorMatches, setDoctorMatches] = useState<any[]>([]);

  const handleSearch = useCallback(async (q: string) => {
    if (!q.trim()) {
      setResults(null);
      setDoctorMatches([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [res, profRes] = await Promise.all([
        communityApi.search(q.trim()),
        getProfessionals({ q: q.trim(), role: "doctor" }, 1).catch(() => null),
      ]);
      setResults(res.data);
      if (profRes?.items) {
        setDoctorMatches(profRes.items);
      } else {
        setDoctorMatches([]);
      }
    } catch {
      //
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      handleSearch(query);
    }, 300);
    return () => clearTimeout(timer);
  }, [query, handleSearch]);

  const handleSelectTopic = (slug: string, name: string) => {
    haptics.selection();
    navigation.navigate(Routes.Community.Feed, {
      selectedTag: slug,
      selectedTagName: name,
    });
  };

  const handleSelectDoctor = (doctorId: string) => {
    haptics.selection();
    try {
      navigation.navigate(Routes.Root.Professionals, {
        screen: Routes.Professionals.Profile,
        params: { profileId: doctorId },
      });
    } catch {
      try {
        navigation.navigate(Routes.Professionals.Profile, { profileId: doctorId });
      } catch {
        navigation.goBack();
      }
    }
  };

  const handleSelectArticle = (postId: string) => {
    haptics.selection();
    navigation.navigate(Routes.Community.PostDetail, { postId });
  };

  const hasResults =
    (results?.posts && results.posts.length > 0) ||
    (results?.communities && results.communities.length > 0) ||
    (results?.publishers && results.publishers.length > 0) ||
    doctorMatches.length > 0;

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]} scrollable={false}>
      {/* ── Standard Header ── */}
      <SettingsHeader
        title="جستجو در جامعه سلامت"
        onBack={() => navigation.goBack()}
      />

      {/* ── Search Input Field (Medication Wizard Style) ── */}
      <View style={styles.searchBarBox}>
        <View style={styles.searchInputRow}>
          <AppIcon name="Search" size={20} color={theme.colors.action.primary} />
          <TextInput
            autoFocus
            value={query}
            onChangeText={setQuery}
            placeholder="جستجوی بیماری، دارو، پزشک، مقاله یا تخصص..."
            placeholderTextColor={theme.colors.text.tertiary}
            style={styles.textInput}
            textAlign="right"
          />
          {query ? (
            <Pressable onPress={() => setQuery("")} hitSlop={8}>
              <AppIcon name="X" size={17} color={theme.colors.text.tertiary} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* ── Content ── */}
      {query.trim().length === 0 ? (
        <ScrollView
          contentContainerStyle={styles.popularSearchesContainer}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.sectionHeader}>
            <AppIcon name="TrendingUp" size={17} color={theme.colors.action.primary} />
            <AppText variant="labelLg" weight="bold" color="primary">
              جستجوهای پرطرفدار سلامت
            </AppText>
          </View>
          <View style={styles.popularChipsGrid}>
            {POPULAR_SEARCHES.map((term, idx) => (
              <Pressable
                key={idx}
                onPress={() => {
                  haptics.selection();
                  setQuery(term);
                }}
                style={({ pressed }) => [
                  styles.popularChip,
                  { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                ]}
              >
                <AppText variant="bodySm" color="primary">
                  {term}
                </AppText>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      ) : loading ? (
        <LoadingState />
      ) : !hasResults ? (
        <EmptyState
          title="نتیجه‌ای یافت نشد"
          message={`برای عبارت «${query}» موردی در جامعه سلامت پیدا نشد.`}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.resultsContainer}
          showsVerticalScrollIndicator={false}
        >
          {/* ۱. پزشکان و متخصصان مرتبط */}
          {doctorMatches.length > 0 ? (
            <View style={styles.resultGroup}>
              <View style={styles.groupTitleRow}>
                <AppIcon name="Stethoscope" size={18} color={theme.colors.action.primary} />
                <AppText variant="labelLg" weight="bold" color="primary">
                  پزشکان و متخصصان ({toPersianDigits(doctorMatches.length)})
                </AppText>
              </View>
              {doctorMatches.map((doc) => (
                <Pressable
                  key={doc.id}
                  onPress={() => handleSelectDoctor(doc.id)}
                  style={styles.doctorItemCard}
                >
                  <View style={styles.itemAvatarCircle}>
                    {doc.avatar_url ? (
                      <Image
                        source={{ uri: professionalMediaUri(doc.avatar_url) }}
                        style={styles.itemAvatarImg}
                      />
                    ) : (
                      <AppIcon name="User" size={20} color={theme.colors.action.primary} />
                    )}
                  </View>
                  <View style={styles.doctorItemInfo}>
                    <View style={styles.nameBadgeRow}>
                      <AppText variant="bodyMd" weight="bold" color="primary">
                        {doc.display_name}
                      </AppText>
                      <AppIcon name="BadgeCheck" size={15} color="#0284C7" />
                    </View>
                    <AppText variant="captionMd" color="secondary">
                      {doc.specialties?.[0] || doc.headline || "پزشک و متخصص سلامت"}
                    </AppText>
                  </View>
                  <AppIcon name="ChevronLeft" size={18} color={theme.colors.text.tertiary} />
                </Pressable>
              ))}
            </View>
          ) : null}

          {/* ۲. مقالات و پست‌های علمی سلامت */}
          {results?.posts && results.posts.length > 0 ? (
            <View style={styles.resultGroup}>
              <View style={styles.groupTitleRow}>
                <AppIcon name="BookOpen" size={18} color={theme.colors.action.primary} />
                <AppText variant="labelLg" weight="bold" color="primary">
                  مطالب و مقالات علمی ({toPersianDigits(results.posts.length)})
                </AppText>
              </View>
              {results.posts.map((p) => (
                <Pressable
                  key={p.post_id}
                  onPress={() => handleSelectArticle(p.post_id)}
                  style={styles.articleItemCard}
                >
                  <View style={{ flex: 1, alignItems: "flex-end", gap: 3 }}>
                    <AppText variant="bodyMd" weight="bold" color="primary" numberOfLines={1}>
                      {p.title || p.body.slice(0, 45)}
                    </AppText>
                    <AppText variant="captionSm" color="secondary" numberOfLines={2}>
                      {p.body}
                    </AppText>
                    <AppText variant="captionSm" color="primary" weight="medium">
                      نویسنده: {p.author_name}
                    </AppText>
                  </View>
                  <AppIcon name="ChevronLeft" size={18} color={theme.colors.text.tertiary} />
                </Pressable>
              ))}
            </View>
          ) : null}

          {/* ۳. جوامع سلامت */}
          {results?.communities && results.communities.length > 0 ? (
            <View style={styles.resultGroup}>
              <View style={styles.groupTitleRow}>
                <AppIcon name="Users" size={18} color={theme.colors.action.primary} />
                <AppText variant="labelLg" weight="bold" color="primary">
                  جوامع سلامت ({toPersianDigits(results.communities.length)})
                </AppText>
              </View>
              {results.communities.map((c) => (
                <Pressable
                  key={c.community_id}
                  onPress={() => {
                    haptics.selection();
                    navigation.navigate(Routes.Community.Detail, {
                      communityId: c.community_id,
                    });
                  }}
                  style={styles.communityItemCard}
                >
                  <View style={{ flex: 1, alignItems: "flex-end", gap: 2 }}>
                    <AppText variant="bodyMd" weight="bold" color="primary">
                      {c.name}
                    </AppText>
                    <AppText variant="captionSm" color="secondary">
                      {toPersianDigits(c.member_count)} عضو • {c.category_name}
                    </AppText>
                  </View>
                  <AppIcon name="ChevronLeft" size={18} color={theme.colors.text.tertiary} />
                </Pressable>
              ))}
            </View>
          ) : null}
        </ScrollView>
      )}
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    searchBarBox: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    searchInputRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      paddingHorizontal: 12,
      height: 44,
    },
    textInput: {
      flex: 1,
      fontSize: 14.5,
      color: theme.colors.text.primary,
      fontFamily: "Vazirmatn",
    },
    popularSearchesContainer: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.lg,
      paddingBottom: 40,
    },
    sectionHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      marginBottom: theme.spacing.md,
    },
    popularChipsGrid: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 8,
    },
    popularChip: {
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.secondary,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    resultsContainer: {
      paddingHorizontal: theme.spacing.md,
      paddingTop: theme.spacing.md,
      paddingBottom: 40,
      gap: 18,
    },
    resultGroup: {
      gap: 8,
    },
    groupTitleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      marginBottom: 4,
    },
    doctorItemCard: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      padding: 12,
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      gap: 12,
      ...theme.shadows.xs,
    },
    itemAvatarCircle: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: theme.colors.action.primaryFaint,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    itemAvatarImg: {
      width: 44,
      height: 44,
      borderRadius: 22,
    },
    doctorItemInfo: {
      flex: 1,
      alignItems: "flex-end",
      gap: 2,
    },
    nameBadgeRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    articleItemCard: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      padding: 12,
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      gap: 12,
      ...theme.shadows.xs,
    },
    communityItemCard: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      padding: 12,
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      gap: 12,
      ...theme.shadows.xs,
    },
  });
}
