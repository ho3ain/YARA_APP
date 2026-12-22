import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";

import { AppText } from "@/src/components/ui/AppText";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Screen } from "@/src/components/layout/Screen";
import { SettingsHeader } from "@/src/features/settings/components/SettingsHeader";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import { haptics } from "@/src/lib/haptics";
import { toPersianDigits } from "@/src/utils/digits";
import {
  communityApi,
  type TopicItem,
} from "@/src/lib/api/endpoints/community";

// ── 30 Master Domain Visual Theme Map (H01 to H30) ────────────────────
export interface DomainThemeConfig {
  icon: IconName;
  color: string;
  bgLight: string;
  bgDark: string;
  groupKey: string;
}

export const DOMAIN_THEME_MAP: Record<string, DomainThemeConfig> = {
  H01: { icon: "Stethoscope", color: "#0D9488", bgLight: "#E6FFFA", bgDark: "#134E4A", groupKey: "DAILY_HEALTH" },
  H02: { icon: "Baby", color: "#D97706", bgLight: "#FFFBEB", bgDark: "#78350F", groupKey: "FAMILY_STAGES" },
  H03: { icon: "HeartHandshake", color: "#E11D48", bgLight: "#FFF1F2", bgDark: "#881337", groupKey: "FAMILY_STAGES" },
  H04: { icon: "User", color: "#2563EB", bgLight: "#EFF6FF", bgDark: "#1E3A8A", groupKey: "FAMILY_STAGES" },
  H05: { icon: "HeartPulse", color: "#DC2626", bgLight: "#FEF2F2", bgDark: "#7F1D1D", groupKey: "CLINICAL_SPECIALTIES" },
  H06: { icon: "Brain", color: "#7C3AED", bgLight: "#F5F3FF", bgDark: "#4C1D95", groupKey: "CLINICAL_SPECIALTIES" },
  H07: { icon: "Smile", color: "#9333EA", bgLight: "#FAF5FF", bgDark: "#581C87", groupKey: "MIND_AND_BODY" },
  H08: { icon: "Sparkles", color: "#DB2777", bgLight: "#FDF2F8", bgDark: "#831843", groupKey: "CLINICAL_SPECIALTIES" },
  H09: { icon: "Activity", color: "#EA580C", bgLight: "#FFF7ED", bgDark: "#7C2D12", groupKey: "CLINICAL_SPECIALTIES" },
  H10: { icon: "Utensils", color: "#CA8A04", bgLight: "#FEFCE8", bgDark: "#713F12", groupKey: "CLINICAL_SPECIALTIES" },
  H11: { icon: "Gauge", color: "#059669", bgLight: "#ECFDF5", bgDark: "#064E3B", groupKey: "CLINICAL_SPECIALTIES" },
  H12: { icon: "Wind", color: "#0284C7", bgLight: "#F0F9FF", bgDark: "#0C4A6E", groupKey: "CLINICAL_SPECIALTIES" },
  H13: { icon: "Droplet", color: "#0891B2", bgLight: "#ECFEFF", bgDark: "#164E63", groupKey: "CLINICAL_SPECIALTIES" },
  H14: { icon: "ShieldAlert", color: "#BE123C", bgLight: "#FFF1F2", bgDark: "#4C0519", groupKey: "CLINICAL_SPECIALTIES" },
  H15: { icon: "Shield", color: "#4F46E5", bgLight: "#EEF2FF", bgDark: "#312E81", groupKey: "CLINICAL_SPECIALTIES" },
  H16: { icon: "Eye", color: "#4338CA", bgLight: "#EEF2FF", bgDark: "#1E1B4B", groupKey: "CLINICAL_SPECIALTIES" },
  H17: { icon: "Smile", color: "#0D9488", bgLight: "#F0FDFA", bgDark: "#115E59", groupKey: "CLINICAL_SPECIALTIES" },
  H18: { icon: "Apple", color: "#16A34A", bgLight: "#F0FDF4", bgDark: "#14532D", groupKey: "DAILY_HEALTH" },
  H19: { icon: "Flame", color: "#D97706", bgLight: "#FFFBEB", bgDark: "#78350F", groupKey: "MIND_AND_BODY" },
  H20: { icon: "ShieldPlus", color: "#6366F1", bgLight: "#EEF2FF", bgDark: "#312E81", groupKey: "MIND_AND_BODY" },
  H21: { icon: "Users", color: "#475569", bgLight: "#F8FAFC", bgDark: "#0F172A", groupKey: "FAMILY_STAGES" },
  H22: { icon: "Lock", color: "#E11D48", bgLight: "#FFF1F2", bgDark: "#881337", groupKey: "FAMILY_STAGES" },
  H23: { icon: "Ambulance", color: "#DC2626", bgLight: "#FEF2F2", bgDark: "#7F1D1D", groupKey: "SERVICES_AND_TECH" },
  H24: { icon: "Pill", color: "#0284C7", bgLight: "#F0F9FF", bgDark: "#0C4A6E", groupKey: "SERVICES_AND_TECH" },
  H25: { icon: "FlaskConical", color: "#7C3AED", bgLight: "#F5F3FF", bgDark: "#4C1D95", groupKey: "SERVICES_AND_TECH" },
  H26: { icon: "Dna", color: "#9333EA", bgLight: "#FAF5FF", bgDark: "#581C87", groupKey: "SERVICES_AND_TECH" },
  H27: { icon: "Dumbbell", color: "#16A34A", bgLight: "#F0FDF4", bgDark: "#14532D", groupKey: "DAILY_HEALTH" },
  H28: { icon: "Building", color: "#475569", bgLight: "#F8FAFC", bgDark: "#0F172A", groupKey: "MIND_AND_BODY" },
  H29: { icon: "Cpu", color: "#0D9488", bgLight: "#F0FDFA", bgDark: "#134E4A", groupKey: "SERVICES_AND_TECH" },
  H30: { icon: "Sparkles", color: "#DB2777", bgLight: "#FDF2F8", bgDark: "#831843", groupKey: "SERVICES_AND_TECH" },
};

export function TaxonomyExplorerScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const styles = makeStyles(theme);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [topicsTree, setTopicsTree] = useState<TopicItem[]>([]);
  const [selectedCategoryDomain, setSelectedCategoryDomain] = useState<TopicItem | null>(null);

  // Fetch live taxonomy from Backend API
  const fetchTaxonomy = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const res = await communityApi.getTopicTree();
      const items = Array.isArray(res.data) ? res.data : [];
      if (items.length > 0) {
        setTopicsTree(items);
      } else {
        const flatRes = await communityApi.getTopics({ featured_only: false });
        const flatItems = Array.isArray(flatRes.data) ? flatRes.data : [];
        setTopicsTree(flatItems);
      }
    } catch (err: any) {
      setError(err?.message || "خطا در بارگذاری فهرست دسته‌بندی‌ها.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchTaxonomy();
  }, [fetchTaxonomy]);

  const handleSelectTopic = (slugOrCode: string, name: string) => {
    haptics.selection();
    navigation.navigate(Routes.Community.Feed, {
      selectedTag: slugOrCode,
      selectedTagName: name,
    });
  };

  // Pinterest Masonry 2-Column Split
  const { leftColumn, rightColumn } = useMemo(() => {
    const left: TopicItem[] = [];
    const right: TopicItem[] = [];

    topicsTree.forEach((item, index) => {
      if (index % 2 === 0) {
        left.push(item);
      } else {
        right.push(item);
      }
    });

    return { leftColumn: left, rightColumn: right };
  }, [topicsTree]);

  // If a Category is selected, render the Dedicated Subcategory Screen
  if (selectedCategoryDomain) {
    const themeConfig = selectedCategoryDomain.code
      ? DOMAIN_THEME_MAP[selectedCategoryDomain.code] || DOMAIN_THEME_MAP.H01
      : DOMAIN_THEME_MAP.H01;

    const subtopics = selectedCategoryDomain.children || [];

    return (
      <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]} scrollable={false}>
        {/* Dedicated Subcategory Header */}
        <SettingsHeader
          title={selectedCategoryDomain.name}
          subtitle="زیردسته‌ها و موضوعات تخصصی"
          onBack={() => setSelectedCategoryDomain(null)}
        />

        <ScrollView
          contentContainerStyle={styles.subDetailScroll}
          showsVerticalScrollIndicator={false}
        >
          {/* Category Hero Banner */}
          <View
            style={[
              styles.subDetailHeroCard,
              {
                backgroundColor: theme.isDark ? themeConfig.bgDark : themeConfig.bgLight,
                borderColor: themeConfig.color + "33",
              },
            ]}
          >
            <View style={[styles.subDetailHeroIcon, { backgroundColor: themeConfig.color }]}>
              <AppIcon name={themeConfig.icon} size={28} color="#FFFFFF" />
            </View>

            <View style={styles.subDetailHeroTextWrap}>
              <AppText variant="headingSm" weight="bold" color="primary">
                {selectedCategoryDomain.name}
              </AppText>
              {selectedCategoryDomain.name_en ? (
                <AppText variant="captionMd" color="tertiary" style={{ marginTop: 2 }}>
                  {selectedCategoryDomain.name_en}
                </AppText>
              ) : null}
              {selectedCategoryDomain.description ? (
                <AppText variant="bodySm" color="secondary" style={styles.subDetailHeroDesc}>
                  {selectedCategoryDomain.description}
                </AppText>
              ) : null}
            </View>
          </View>

          {/* Quick Action: View All Feed for this Domain */}
          <Pressable
            onPress={() =>
              handleSelectTopic(
                selectedCategoryDomain.slug || selectedCategoryDomain.code || selectedCategoryDomain.topic_id,
                selectedCategoryDomain.name
              )
            }
            style={({ pressed }) => [
              styles.viewAllDomainFeedBtn,
              {
                borderColor: themeConfig.color,
                opacity: pressed ? theme.motion.pressed.opacity : 1,
              },
            ]}
          >
            <AppIcon name="Compass" size={18} color={themeConfig.color} />
            <AppText variant="labelMd" weight="bold" style={{ color: themeConfig.color }}>
              مشاهده مطالب و گفتگوهای این دسته‌بندی
            </AppText>
            <AppIcon name="ChevronLeft" size={16} color={themeConfig.color} />
          </Pressable>

          {/* Subcategories List */}
          <View style={styles.subcategoriesBlock}>
            <View style={styles.subcategoriesHeader}>
              <AppIcon name="Layers" size={18} color={theme.colors.action.primary} />
              <AppText variant="labelLg" weight="bold" color="primary">
                زیردسته‌ها و موضوعات مرتبط
              </AppText>
            </View>

            {subtopics.length === 0 ? (
              <View style={styles.emptySubtopicsCard}>
                <AppIcon name="Inbox" size={24} color={theme.colors.text.tertiary} />
                <AppText variant="bodySm" color="secondary" style={{ marginTop: 6, textAlign: "center" }}>
                  زیردسته‌ای برای این بخش ثبت نشده است. برای مشاهده مطالب روی دکمه مشاهده مطالب بالا کلیک کنید.
                </AppText>
              </View>
            ) : (
              <View style={styles.subtopicsGrid}>
                {subtopics.map((sub) => {
                  const hasNested = sub.children && sub.children.length > 0;
                  return (
                    <View key={sub.topic_id} style={styles.subtopicItemCard}>
                      <Pressable
                        onPress={() => handleSelectTopic(sub.slug || sub.topic_id, sub.name)}
                        style={({ pressed }) => [
                          styles.subtopicItemHeader,
                          { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                        ]}
                      >
                        <View style={styles.subtopicTitleRow}>
                          <View style={[styles.subtopicBullet, { backgroundColor: themeConfig.color }]} />
                          <AppText variant="bodyMd" weight="bold" color="primary">
                            {sub.name}
                          </AppText>
                        </View>
                        <AppIcon name="ChevronLeft" size={16} color={theme.colors.text.tertiary} />
                      </Pressable>

                      {hasNested && (
                        <View style={styles.nestedChipsWrap}>
                          {sub.children?.map((nested) => (
                            <Pressable
                              key={nested.topic_id}
                              onPress={() =>
                                handleSelectTopic(nested.slug || nested.topic_id, nested.name)
                              }
                              style={({ pressed }) => [
                                styles.nestedChip,
                                { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                              ]}
                            >
                              <AppIcon name="Tag" size={12} color={themeConfig.color} />
                              <AppText variant="captionSm" weight="medium" color="primary">
                                {nested.name}
                              </AppText>
                            </Pressable>
                          ))}
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </ScrollView>
      </Screen>
    );
  }

  // Main Categories Screen (Pinterest-style Masonry Grid)
  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]} scrollable={false}>
      {/* ── Standard Header: Title changed to "دسته‌بندی‌ها" ── */}
      <SettingsHeader
        title="دسته‌بندی‌ها"
        subtitle="حوزه‌ها و تخصص‌های بالینی سلامت"
        onBack={() => navigation.goBack()}
      />

      {/* ── Modern Search Trigger Button (Replaces inline search box) ── */}
      <View style={styles.searchButtonContainer}>
        <Pressable
          onPress={() => {
            haptics.selection();
            navigation.navigate(Routes.Community.Search);
          }}
          style={({ pressed }) => [
            styles.searchButtonTrigger,
            { opacity: pressed ? theme.motion.pressed.opacity : 1 },
          ]}
        >
          <View style={styles.searchButtonLeft}>
            <AppIcon name="Search" size={19} color={theme.colors.action.primary} />
            <AppText variant="bodySm" color="secondary" style={styles.searchButtonPlaceholder}>
              جستجو در بیماری‌ها، داروها و متخصصان...
            </AppText>
          </View>
          <AppIcon name="ChevronLeft" size={16} color={theme.colors.text.tertiary} />
        </Pressable>
      </View>

      {/* ── Loading / Error State ── */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.colors.action.primary} />
          <AppText variant="bodySm" color="secondary" style={{ marginTop: 12 }}>
            در حال بارگذاری دسته‌بندی‌ها...
          </AppText>
        </View>
      ) : error ? (
        <View style={styles.centerContainer}>
          <AppIcon name="AlertCircle" size={36} color={theme.colors.status.error} />
          <AppText variant="bodyMd" weight="bold" color="primary" style={{ marginTop: 12 }}>
            {error}
          </AppText>
          <Button
            title="تلاش مجدد"
            variant="primary"
            size="sm"
            onPress={() => fetchTaxonomy()}
            style={{ marginTop: 16 }}
          />
        </View>
      ) : (
        /* ── Pinterest-style Staggered Masonry 2-Column Grid ── */
        <ScrollView
          contentContainerStyle={styles.masonryScrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchTaxonomy(true)}
              tintColor={theme.colors.action.primary}
            />
          }
        >
          <View style={styles.masonryRow}>
            {/* Right Column (RTL Primary) */}
            <View style={styles.masonryCol}>
              {leftColumn.map((item, idx) => (
                <PinterestCategoryCard
                  key={item.topic_id || idx}
                  item={item}
                  isStaggered={idx % 2 === 1}
                  onPress={() => {
                    haptics.selection();
                    setSelectedCategoryDomain(item);
                  }}
                />
              ))}
            </View>

            {/* Left Column (RTL Secondary) */}
            <View style={styles.masonryCol}>
              {rightColumn.map((item, idx) => (
                <PinterestCategoryCard
                  key={item.topic_id || idx}
                  item={item}
                  isStaggered={idx % 2 === 0}
                  onPress={() => {
                    haptics.selection();
                    setSelectedCategoryDomain(item);
                  }}
                />
              ))}
            </View>
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}

// ── Minimalist Pinterest Category Card (ONLY Icon + Title) ──────────────
function PinterestCategoryCard({
  item,
  isStaggered,
  onPress,
}: {
  item: TopicItem;
  isStaggered: boolean;
  onPress: () => void;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const themeConfig = item.code
    ? DOMAIN_THEME_MAP[item.code] || DOMAIN_THEME_MAP.H01
    : DOMAIN_THEME_MAP.H01;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.pinterestCard,
        {
          backgroundColor: theme.isDark ? themeConfig.bgDark : themeConfig.bgLight,
          borderColor: themeConfig.color + "25",
          minHeight: isStaggered ? 135 : 115,
          opacity: pressed ? theme.motion.pressed.opacity : 1,
        },
      ]}
    >
      {/* Icon Circle */}
      <View style={[styles.pinterestIconCircle, { backgroundColor: themeConfig.color }]}>
        <AppIcon name={themeConfig.icon} size={24} color="#FFFFFF" />
      </View>

      {/* Title Only */}
      <AppText
        variant="bodyMd"
        weight="bold"
        color="primary"
        style={styles.pinterestCardTitle}
        numberOfLines={2}
      >
        {item.name}
      </AppText>
    </Pressable>
  );
}

// ── Stylesheet ─────────────────────────────────────────────────────────
function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    searchButtonContainer: {
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 6,
      backgroundColor: "transparent",
      borderBottomWidth: 0,
    },
    searchButtonTrigger: {
      width: "100%",
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.colors.background.surface,
      borderRadius: 16,
      paddingHorizontal: 16,
      paddingVertical: 13,
      borderWidth: 1,
      borderColor: theme.isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.04)",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: theme.isDark ? 0.3 : 0.08,
      shadowRadius: 12,
      elevation: 4,
    },
    searchButtonLeft: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
    },
    searchButtonPlaceholder: {
      fontSize: 13,
    },
    centerContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
    },
    masonryScrollContent: {
      padding: 14,
      paddingBottom: 40,
    },
    masonryRow: {
      flexDirection: "row-reverse",
      gap: 12,
    },
    masonryCol: {
      flex: 1,
      gap: 12,
    },
    pinterestCard: {
      borderRadius: 20,
      padding: 16,
      justifyContent: "space-between",
      alignItems: "flex-end",
      borderWidth: 1,
    },
    pinterestIconCircle: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 12,
    },
    pinterestCardTitle: {
      textAlign: "right",
      lineHeight: 22,
      width: "100%",
    },
    subDetailScroll: {
      padding: 16,
      paddingBottom: 40,
      gap: 16,
    },
    subDetailHeroCard: {
      borderRadius: 20,
      padding: 18,
      borderWidth: 1,
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 14,
    },
    subDetailHeroIcon: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: "center",
      justifyContent: "center",
    },
    subDetailHeroTextWrap: {
      flex: 1,
      alignItems: "flex-end",
    },
    subDetailHeroDesc: {
      marginTop: 8,
      textAlign: "right",
      lineHeight: 20,
    },
    viewAllDomainFeedBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.colors.background.surface,
      borderRadius: 14,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderWidth: 1.5,
    },
    subcategoriesBlock: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: 18,
      padding: 16,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
      gap: 14,
    },
    subcategoriesHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    emptySubtopicsCard: {
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
      backgroundColor: theme.colors.background.sunken,
      borderRadius: 12,
    },
    subtopicsGrid: {
      gap: 10,
    },
    subtopicItemCard: {
      backgroundColor: theme.colors.background.sunken,
      borderRadius: 14,
      padding: 12,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
    },
    subtopicItemHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    subtopicTitleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      flex: 1,
    },
    subtopicBullet: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    nestedChipsWrap: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 6,
      marginTop: 10,
      paddingTop: 8,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.subtle,
    },
    nestedChip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.colors.background.surface,
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 5,
      gap: 4,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
    },
  });
}
