import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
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
  H01: { icon: "Stethoscope", color: "#0D9488", bgLight: "#CCFBF1", bgDark: "#134E4A", groupKey: "DAILY_HEALTH" },
  H02: { icon: "Baby", color: "#D97706", bgLight: "#FEF3C7", bgDark: "#78350F", groupKey: "FAMILY_STAGES" },
  H03: { icon: "HeartHandshake", color: "#E11D48", bgLight: "#FFE4E6", bgDark: "#881337", groupKey: "FAMILY_STAGES" },
  H04: { icon: "User", color: "#2563EB", bgLight: "#DBEAFE", bgDark: "#1E3A8A", groupKey: "FAMILY_STAGES" },
  H05: { icon: "HeartPulse", color: "#DC2626", bgLight: "#FEE2E2", bgDark: "#7F1D1D", groupKey: "CLINICAL_SPECIALTIES" },
  H06: { icon: "Brain", color: "#7C3AED", bgLight: "#EDE9FE", bgDark: "#4C1D95", groupKey: "CLINICAL_SPECIALTIES" },
  H07: { icon: "Smile", color: "#9333EA", bgLight: "#F3E8FF", bgDark: "#581C87", groupKey: "MIND_AND_BODY" },
  H08: { icon: "Sparkles", color: "#DB2777", bgLight: "#FCE7F3", bgDark: "#831843", groupKey: "CLINICAL_SPECIALTIES" },
  H09: { icon: "Activity", color: "#EA580C", bgLight: "#FFEDD5", bgDark: "#7C2D12", groupKey: "CLINICAL_SPECIALTIES" },
  H10: { icon: "Utensils", color: "#CA8A04", bgLight: "#FEF08A", bgDark: "#713F12", groupKey: "CLINICAL_SPECIALTIES" },
  H11: { icon: "Gauge", color: "#059669", bgLight: "#D1FAE5", bgDark: "#064E3B", groupKey: "CLINICAL_SPECIALTIES" },
  H12: { icon: "Wind", color: "#0284C7", bgLight: "#E0F2FE", bgDark: "#0C4A6E", groupKey: "CLINICAL_SPECIALTIES" },
  H13: { icon: "Droplet", color: "#0891B2", bgLight: "#CFFAFE", bgDark: "#164E63", groupKey: "CLINICAL_SPECIALTIES" },
  H14: { icon: "ShieldAlert", color: "#BE123C", bgLight: "#FFE4E6", bgDark: "#4C0519", groupKey: "CLINICAL_SPECIALTIES" },
  H15: { icon: "Shield", color: "#4F46E5", bgLight: "#EEF2FF", bgDark: "#312E81", groupKey: "CLINICAL_SPECIALTIES" },
  H16: { icon: "Eye", color: "#4338CA", bgLight: "#E0E7FF", bgDark: "#1E1B4B", groupKey: "CLINICAL_SPECIALTIES" },
  H17: { icon: "Smile", color: "#0D9488", bgLight: "#CCFBF1", bgDark: "#115E59", groupKey: "CLINICAL_SPECIALTIES" },
  H18: { icon: "Apple", color: "#16A34A", bgLight: "#DCFCE7", bgDark: "#14532D", groupKey: "DAILY_HEALTH" },
  H19: { icon: "Flame", color: "#D97706", bgLight: "#FEF3C7", bgDark: "#78350F", groupKey: "MIND_AND_BODY" },
  H20: { icon: "ShieldPlus", color: "#6366F1", bgLight: "#EEF2FF", bgDark: "#312E81", groupKey: "MIND_AND_BODY" },
  H21: { icon: "Users", color: "#475569", bgLight: "#F1F5F9", bgDark: "#0F172A", groupKey: "FAMILY_STAGES" },
  H22: { icon: "Lock", color: "#E11D48", bgLight: "#FFE4E6", bgDark: "#881337", groupKey: "FAMILY_STAGES" },
  H23: { icon: "Ambulance", color: "#DC2626", bgLight: "#FEE2E2", bgDark: "#7F1D1D", groupKey: "SERVICES_AND_TECH" },
  H24: { icon: "Pill", color: "#0284C7", bgLight: "#E0F2FE", bgDark: "#0C4A6E", groupKey: "SERVICES_AND_TECH" },
  H25: { icon: "FlaskConical", color: "#7C3AED", bgLight: "#EDE9FE", bgDark: "#4C1D95", groupKey: "SERVICES_AND_TECH" },
  H26: { icon: "Dna", color: "#9333EA", bgLight: "#F3E8FF", bgDark: "#581C87", groupKey: "SERVICES_AND_TECH" },
  H27: { icon: "Dumbbell", color: "#16A34A", bgLight: "#DCFCE7", bgDark: "#14532D", groupKey: "DAILY_HEALTH" },
  H28: { icon: "Building", color: "#475569", bgLight: "#F1F5F9", bgDark: "#0F172A", groupKey: "MIND_AND_BODY" },
  H29: { icon: "Cpu", color: "#0D9488", bgLight: "#CCFBF1", bgDark: "#134E4A", groupKey: "SERVICES_AND_TECH" },
  H30: { icon: "Sparkles", color: "#DB2777", bgLight: "#FCE7F3", bgDark: "#831843", groupKey: "SERVICES_AND_TECH" },
};

// ── 5 UI Group Category Filter Keys ──────────────────────────────────
export const UI_GROUP_FILTERS = [
  { key: "ALL", label: "همه حوزه‌ها" },
  { key: "DAILY_HEALTH", label: "سلامت روزمره" },
  { key: "FAMILY_STAGES", label: "خانواده و سنین رشد" },
  { key: "CLINICAL_SPECIALTIES", label: "تخصص‌های بالینی" },
  { key: "MIND_AND_BODY", label: "جسم و روان" },
  { key: "SERVICES_AND_TECH", label: "فناوری و خدمات" },
];

export function TaxonomyExplorerScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const styles = makeStyles(theme);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [topicsTree, setTopicsTree] = useState<TopicItem[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedDomainCode, setExpandedDomainCode] = useState<string | null>(null);
  const [expandedSubtopicId, setExpandedSubtopicId] = useState<string | null>(null);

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
        // Try fallback to list topics
        const flatRes = await communityApi.getTopics({ featured_only: false });
        const flatItems = Array.isArray(flatRes.data) ? flatRes.data : [];
        setTopicsTree(flatItems);
      }
    } catch (err: any) {
      setError(err?.message || "خطا در برقراری ارتباط با سامانه تاکسونومی سلامت.");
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

  // Filter topics by Search Query & Selected UI Group
  const filteredTree = useMemo(() => {
    let list = topicsTree;

    // Filter by UI Group Key
    if (selectedGroup !== "ALL") {
      list = list.filter((item) => {
        const themeConfig = item.code ? DOMAIN_THEME_MAP[item.code] : null;
        const group = item.ui_group_key || themeConfig?.groupKey;
        return group === selectedGroup;
      });
    }

    // Filter by Search Query
    if (!searchQuery.trim()) {
      return list;
    }

    const q = searchQuery.trim().toLowerCase();

    return list
      .map((domain) => {
        const domainMatches =
          domain.name.toLowerCase().includes(q) ||
          (domain.code && domain.code.toLowerCase().includes(q)) ||
          (domain.name_en && domain.name_en.toLowerCase().includes(q)) ||
          (domain.english_name && domain.english_name.toLowerCase().includes(q)) ||
          (domain.aliases && domain.aliases.some((a) => a.toLowerCase().includes(q)));

        // Search recursively inside children
        const matchingChildren = (domain.children || []).filter((child) => {
          const childMatch =
            child.name.toLowerCase().includes(q) ||
            (child.code && child.code.toLowerCase().includes(q)) ||
            (child.aliases && child.aliases.some((a) => a.toLowerCase().includes(q)));

          const subChildMatch = (child.children || []).some(
            (sub) =>
              sub.name.toLowerCase().includes(q) ||
              (sub.code && sub.code.toLowerCase().includes(q))
          );

          return childMatch || subChildMatch;
        });

        if (domainMatches || matchingChildren.length > 0) {
          return {
            ...domain,
            children: domainMatches ? domain.children : matchingChildren,
          };
        }
        return null;
      })
      .filter(Boolean) as TopicItem[];
  }, [topicsTree, selectedGroup, searchQuery]);

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]} scrollable={false}>
      {/* ── Standard Header ── */}
      <SettingsHeader
        title="موضوعات و حوزه‌های تخصصی سلامت"
        subtitle="۳۰ حوزه اصلی بالینی و بیش از ۱,۵۰۰ مفهوم تخصصی سلامت"
        onBack={() => navigation.goBack()}
      />

      {/* ── Search Input Box ── */}
      <View style={styles.searchBoxContainer}>
        <View style={styles.searchInputRow}>
          <AppIcon name="Search" size={19} color={theme.colors.action.primary} />
          <TextInput
            value={searchQuery}
            onChangeText={(text) => {
              setSearchQuery(text);
              if (text.trim().length > 1 && !expandedDomainCode && filteredTree.length > 0) {
                setExpandedDomainCode(filteredTree[0].code || null);
              }
            }}
            placeholder="جستجوی حوزه بیماری، اندام، تخصص یا علامت..."
            placeholderTextColor={theme.colors.text.tertiary}
            style={styles.searchInput}
            textAlign="right"
          />
          {searchQuery ? (
            <Pressable
              onPress={() => {
                haptics.selection();
                setSearchQuery("");
              }}
              hitSlop={8}
            >
              <AppIcon name="X" size={16} color={theme.colors.text.tertiary} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* ── 5 UI Group Filter Pills ── */}
      <View style={styles.filterPillsContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterPillsScroll}
        >
          {UI_GROUP_FILTERS.map((f) => {
            const isSelected = selectedGroup === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => {
                  haptics.selection();
                  setSelectedGroup(f.key);
                }}
                style={({ pressed }) => [
                  styles.filterPill,
                  isSelected && styles.filterPillSelected,
                  { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                ]}
              >
                <AppText
                  variant="labelSm"
                  weight={isSelected ? "bold" : "medium"}
                  style={[
                    styles.filterPillText,
                    isSelected && styles.filterPillTextSelected,
                  ]}
                >
                  {f.label}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* ── Content View Area ── */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.action.primary} />
          <AppText variant="bodyMd" color="secondary" style={styles.loadingText}>
            در حال بارگذاری ساختار جامع تاکسونومی سلامت...
          </AppText>
        </View>
      ) : error ? (
        <View style={styles.errorContainer}>
          <AppIcon name="AlertCircle" size={42} color={theme.colors.feedback.error} />
          <AppText variant="bodyMd" weight="bold" color="primary" style={styles.errorTitle}>
            عدم برقراری ارتباط با سرور
          </AppText>
          <AppText variant="captionMd" color="secondary" style={styles.errorSubtitle}>
            {error}
          </AppText>
          <Button
            label="تلاش مجدد"
            variant="outline"
            size="sm"
            onPress={() => fetchTaxonomy()}
            style={{ marginTop: theme.spacing.md }}
          />
        </View>
      ) : filteredTree.length === 0 ? (
        <View style={styles.emptyContainer}>
          <AppIcon name="Search" size={48} color={theme.colors.text.tertiary} />
          <AppText variant="bodyMd" weight="bold" color="primary" style={{ marginTop: theme.spacing.md }}>
            موضوعی با این عبارت یافت نشد
          </AppText>
          <AppText variant="captionMd" color="secondary" style={{ marginTop: theme.spacing.xs, textAlign: "center" }}>
            عبارت دیگری جستجو کنید یا فیلتر دسته‌بندی را تغییر دهید.
          </AppText>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollGridContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchTaxonomy(true)}
              tintColor={theme.colors.action.primary}
            />
          }
        >
          <View style={styles.resultsHeaderRow}>
            <AppText variant="captionSm" weight="bold" color="secondary">
              نمایش {toPersianDigits(filteredTree.length)} حوزه اصلی سلامت
            </AppText>
          </View>

          <View style={styles.domainsList}>
            {filteredTree.map((domain) => {
              const code = domain.code || "H01";
              const themeConfig = DOMAIN_THEME_MAP[code] || DOMAIN_THEME_MAP.H01;
              const isExpanded = expandedDomainCode === code;
              const bg = theme.isDark ? themeConfig.bgDark : themeConfig.bgLight;
              const totalSubtopics = (domain.children || []).length;

              return (
                <View key={domain.topic_id || code} style={styles.domainCardWrapper}>
                  <Pressable
                    onPress={() => {
                      haptics.selection();
                      setExpandedDomainCode(isExpanded ? null : code);
                    }}
                    style={({ pressed }) => [
                      styles.domainCard,
                      { backgroundColor: bg, borderColor: themeConfig.color + "35" },
                      { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                    ]}
                  >
                    {/* Header Row: Code Badge, Subtopics Count, Chevron */}
                    <View style={styles.domainCardTopRow}>
                      <View style={styles.domainCardBadges}>
                        <View style={[styles.codeBadge, { backgroundColor: themeConfig.color }]}>
                          <AppText variant="captionSm" weight="bold" style={styles.codeText}>
                            {code}
                          </AppText>
                        </View>
                        <View style={styles.subCountBadge}>
                          <AppText variant="captionSm" color="secondary" weight="bold">
                            {toPersianDigits(totalSubtopics)} زیرشاخه بالینی
                          </AppText>
                        </View>
                      </View>

                      <AppIcon
                        name={isExpanded ? "ChevronUp" : "ChevronDown"}
                        size={20}
                        color={themeConfig.color}
                      />
                    </View>

                    {/* Icon & Title */}
                    <View style={styles.domainTitleRow}>
                      <View style={[styles.domainIconCircle, { backgroundColor: themeConfig.color + "20" }]}>
                        <AppIcon name={themeConfig.icon} size={24} color={themeConfig.color} />
                      </View>
                      <View style={styles.domainTitleTextWrap}>
                        <AppText variant="bodyMd" weight="bold" color="primary" numberOfLines={1}>
                          {domain.name}
                        </AppText>
                        {(domain.name_en || domain.english_name) ? (
                          <AppText variant="captionSm" color="tertiary" numberOfLines={1}>
                            {domain.name_en || domain.english_name}
                          </AppText>
                        ) : null}
                      </View>
                    </View>

                    {domain.description ? (
                      <AppText variant="captionSm" color="secondary" numberOfLines={2} style={styles.domainDesc}>
                        {domain.description}
                      </AppText>
                    ) : null}
                  </Pressable>

                  {/* ── Expandable Hierarchical Subtopics (L1 / L2 / L3) ── */}
                  {isExpanded && (
                    <View style={styles.subtopicsContainer}>
                      {/* View Complete Feed for this Domain */}
                      <Pressable
                        onPress={() => handleSelectTopic(domain.slug || code, domain.name)}
                        style={({ pressed }) => [
                          styles.viewDomainFeedBtn,
                          { borderColor: themeConfig.color },
                          { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                        ]}
                      >
                        <AppIcon name="Compass" size={16} color={themeConfig.color} />
                        <AppText
                          variant="captionMd"
                          weight="bold"
                          style={{ color: themeConfig.color, marginHorizontal: theme.spacing.xs }}
                        >
                          مشاهده فید و مقالات حوزه {domain.name}
                        </AppText>
                        <AppIcon name="ChevronLeft" size={14} color={themeConfig.color} />
                      </Pressable>

                      {totalSubtopics === 0 ? (
                        <AppText variant="captionMd" color="tertiary" style={styles.noSubtopicsText}>
                          مفاهیم این حوزه در دسته‌بندی مستقیم در دسترس هستند.
                        </AppText>
                      ) : (
                        <View style={styles.subtopicsTreeWrap}>
                          {domain.children?.map((l1) => {
                            const isL1Expanded = expandedSubtopicId === l1.topic_id;
                            const hasL2Children = (l1.children || []).length > 0;

                            return (
                              <View key={l1.topic_id} style={styles.l1NodeWrap}>
                                <Pressable
                                  onPress={() => {
                                    if (hasL2Children) {
                                      haptics.selection();
                                      setExpandedSubtopicId(isL1Expanded ? null : l1.topic_id);
                                    } else {
                                      handleSelectTopic(l1.slug || l1.topic_id, l1.name);
                                    }
                                  }}
                                  style={({ pressed }) => [
                                    styles.l1Row,
                                    { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                                  ]}
                                >
                                  <View style={styles.l1TitleLeft}>
                                    <View style={[styles.l1Bullet, { backgroundColor: themeConfig.color }]} />
                                    <AppText variant="bodySm" weight="bold" color="primary">
                                      {l1.name}
                                    </AppText>
                                    {hasL2Children && (
                                      <AppText variant="captionSm" color="tertiary" style={{ marginHorizontal: 4 }}>
                                        ({toPersianDigits(l1.children?.length || 0)})
                                      </AppText>
                                    )}
                                  </View>

                                  <View style={styles.l1ActionsRight}>
                                    {hasL2Children ? (
                                      <AppIcon
                                        name={isL1Expanded ? "ChevronUp" : "ChevronDown"}
                                        size={16}
                                        color={theme.colors.text.tertiary}
                                      />
                                    ) : (
                                      <AppIcon name="ChevronLeft" size={14} color={theme.colors.text.tertiary} />
                                    )}
                                  </View>
                                </Pressable>

                                {/* L2 & L3 Nested Children */}
                                {isL1Expanded && hasL2Children && (
                                  <View style={styles.l2Container}>
                                    {l1.children?.map((l2) => (
                                      <Pressable
                                        key={l2.topic_id}
                                        onPress={() => handleSelectTopic(l2.slug || l2.topic_id, l2.name)}
                                        style={({ pressed }) => [
                                          styles.l2Chip,
                                          { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                                        ]}
                                      >
                                        <AppIcon name="Tag" size={12} color={theme.colors.action.primary} />
                                        <AppText variant="captionMd" color="primary" style={styles.l2ChipText}>
                                          {l2.name}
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
                  )}
                </View>
              );
            })}
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    searchBoxContainer: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    searchInputRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.colors.background.subtle,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      gap: theme.spacing.xs,
    },
    searchInput: {
      flex: 1,
      fontSize: 14,
      fontFamily: theme.typography.fontFamilies.regular,
      color: theme.colors.text.primary,
      paddingVertical: theme.spacing.xs,
      textAlign: "right",
    },
    filterPillsContainer: {
      backgroundColor: theme.colors.background.surface,
      paddingVertical: theme.spacing.xs,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    filterPillsScroll: {
      paddingHorizontal: theme.spacing.lg,
      gap: theme.spacing.xs,
      flexDirection: "row-reverse",
    },
    filterPill: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.subtle,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    filterPillSelected: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    filterPillText: {
      color: theme.colors.text.secondary,
    },
    filterPillTextSelected: {
      color: "#FFFFFF",
    },
    loadingContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: theme.spacing.xl,
    },
    loadingText: {
      marginTop: theme.spacing.md,
      textAlign: "center",
    },
    errorContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: theme.spacing.xl,
    },
    errorTitle: {
      marginTop: theme.spacing.md,
      textAlign: "center",
    },
    errorSubtitle: {
      marginTop: theme.spacing.xs,
      textAlign: "center",
      paddingHorizontal: theme.spacing.lg,
    },
    emptyContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: theme.spacing.xl,
    },
    scrollGridContent: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.xxl,
    },
    resultsHeaderRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: theme.spacing.sm,
    },
    domainsList: {
      gap: theme.spacing.md,
    },
    domainCardWrapper: {
      borderRadius: theme.radius.lg,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
    },
    domainCard: {
      padding: theme.spacing.md,
      borderWidth: 1,
      borderRadius: theme.radius.lg,
    },
    domainCardTopRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: theme.spacing.xs,
    },
    domainCardBadges: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    codeBadge: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: theme.radius.full,
    },
    codeText: {
      color: "#FFFFFF",
      fontSize: 11,
    },
    subCountBadge: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: theme.radius.full,
      backgroundColor: "rgba(0,0,0,0.06)",
    },
    domainTitleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xs,
    },
    domainIconCircle: {
      width: 44,
      height: 44,
      borderRadius: 22,
      justifyContent: "center",
      alignItems: "center",
    },
    domainTitleTextWrap: {
      flex: 1,
      alignItems: "flex-end",
    },
    domainDesc: {
      marginTop: theme.spacing.xs,
      textAlign: "right",
      lineHeight: 18,
    },
    subtopicsContainer: {
      backgroundColor: theme.colors.background.surface,
      padding: theme.spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
    },
    viewDomainFeedBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      backgroundColor: theme.colors.background.subtle,
      marginBottom: theme.spacing.md,
    },
    noSubtopicsText: {
      textAlign: "center",
      paddingVertical: theme.spacing.sm,
    },
    subtopicsTreeWrap: {
      gap: theme.spacing.xs,
    },
    l1NodeWrap: {
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.subtle,
      overflow: "hidden",
      marginBottom: theme.spacing.xs,
    },
    l1Row: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
    l1TitleLeft: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      flex: 1,
    },
    l1Bullet: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    l1ActionsRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
    },
    l2Container: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.md,
      paddingBottom: theme.spacing.sm,
      paddingTop: 2,
    },
    l2Chip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.full,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: 4,
    },
    l2ChipText: {
      fontSize: 12,
    },
  });
