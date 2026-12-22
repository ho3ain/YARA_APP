import React, { useCallback, useEffect, useMemo, useState } from "react";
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
import { Button } from "@/src/components/ui/Button";
import { Screen } from "@/src/components/layout/Screen";
import { SettingsHeader } from "@/src/features/settings/components/SettingsHeader";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import { haptics } from "@/src/lib/haptics";
import {
  communityApi,
  type UnifiedEntityItem,
  type UniversalSearchResponse,
} from "@/src/lib/api/endpoints/community";
import { professionalMediaUri } from "@/src/features/professionals/api";
import { toPersianDigits } from "@/src/utils/digits";
import { useDoctorFollowStore } from "../state/doctorFollowStore";
import Toast from "react-native-toast-message";

export type SearchTab =
  | "all"
  | "articles"
  | "questions"
  | "experiences"
  | "doctors"
  | "allied_health"
  | "communities"
  | "topics"
  | "services";

// ── Curated Popular Search Presets ────────────────────────────────────
const POPULAR_SEARCH_PRESETS = [
  { term: "کنترل فشار خون و رژیم DASH", tag: "قلب_و_عروق" },
  { term: "پایش دیابت و مصرف متفورمین", tag: "دیابت" },
  { term: "درمان کبد چرب گرید ۲ و ۳", tag: "کبد_چرب" },
  { term: "میگرن و تکنیک‌های کاهش سردرد", tag: "مغز_و_اعصاب" },
  { term: "کاهش اضطراب و بهداشت خواب", tag: "سلامت_روان" },
  { term: "دیسک کمر و تمرینات فیزیوتراپی", tag: "استخوان_و_مفاصل" },
  { term: "علائم کم‌کاری و پرکاری تیروئید", tag: "غدد_و_متابولیسم" },
  { term: "سندرم روده تحریک‌پذیر (IBS)", tag: "گوارش" },
  { term: "پوکی استخوان و مصرف کلسیم", tag: "روماتولوژی" },
  { term: "تداخل دارویی و زمان مصرف قرص‌ها", tag: "دارودرمانی" },
];

export function CommunitySearchScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const styles = makeStyles(theme);

  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState<SearchTab>("all");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<UniversalSearchResponse | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([
    "فشار خون بالا",
    "کبد چرب گرید ۲",
    "دیابت نوع ۲",
  ]);
  const [popularSearches, setPopularSearches] = useState<Array<{ term: string; tag: string }>>([
    { term: "کنترل فشار خون و رژیم DASH", tag: "قلب_و_عروق" },
    { term: "پایش دیابت و مصرف متفورمین", tag: "دیابت" },
    { term: "درمان کبد چرب گرید ۲ و ۳", tag: "کبد_چرب" },
    { term: "میگرن و تکنیک‌های کاهش سردرد", tag: "مغز_و_اعصاب" },
    { term: "کاهش اضطراب و بهداشت خواب", tag: "سلامت_روان" },
    { term: "دیسک کمر و تمرینات فیزیوتراپی", tag: "استخوان_و_مفاصل" },
    { term: "علائم کم‌کاری و پرکاری تیروئید", tag: "غدد_و_متابولیسم" },
  ]);

  // Load Admin-Curated Popular Search Presets from Backend API
  useEffect(() => {
    communityApi
      .getPopularSearches()
      .then((res) => {
        if (res?.data?.trending && Array.isArray(res.data.trending) && res.data.trending.length > 0) {
          setPopularSearches(
            res.data.trending.map((t) => ({
              term: t.query,
              tag: t.tag || t.domain_code,
            }))
          );
        }
      })
      .catch(() => {
        // Fallback to initial presets
      });
  }, []);

  // Execute Universal Search
  const executeSearch = useCallback(
    async (q: string, tab: SearchTab = activeTab) => {
      const trimmed = q.trim();
      if (!trimmed) {
        setResults(null);
        setSuggestions([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const res = await communityApi.searchUniversal({
          q: trimmed,
          type: tab === "all" ? undefined : (tab as any),
          limit: 30,
        });

        if (res?.data) {
          setResults(res.data);
        }
      } catch (err) {
        console.warn("[CommunitySearchScreen] Search request failed:", err);
      } finally {
        setLoading(false);
      }
    },
    [activeTab]
  );

  // Debounced search trigger on query typing
  useEffect(() => {
    if (!query.trim()) {
      setResults(null);
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(() => {
      executeSearch(query, activeTab);
    }, 280);

    return () => clearTimeout(timer);
  }, [query, activeTab, executeSearch]);

  const handleSelectSearchTerm = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    haptics.selection();
    if (!recentSearches.includes(clean)) {
      setRecentSearches((prev) => [clean, ...prev.slice(0, 7)]);
    }
    setQuery("");
    setSuggestions([]);
    navigation.navigate(Routes.Community.SearchResults, { query: clean });
  };

  const handleRemoveRecentSearch = (term: string) => {
    haptics.selection();
    setRecentSearches((prev) => prev.filter((item) => item !== term));
  };

  const handleSelectTopic = (slug: string, name: string) => {
    haptics.selection();
    navigation.navigate(Routes.Community.SearchResults, {
      topicId: slug,
      topicTitle: name,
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

  const handleSelectCommunity = (communityId: string) => {
    haptics.selection();
    navigation.navigate(Routes.Community.Detail, { communityId });
  };

  const facets = results?.facets || {
    total: 0,
    posts: 0,
    articles: 0,
    questions: 0,
    experiences: 0,
    expert_answers: 0,
    polls: 0,
    doctors: 0,
    allied_health: 0,
    communities: 0,
    topics: 0,
    hashtags: 0,
    services: 0,
    medication_guides: 0,
  };

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]} scrollable={false}>
      {/* ── Standard Header: Strictly title="جستجو" ── */}
      <SettingsHeader
        title="جستجو"
        onBack={() => navigation.goBack()}
      />

      {/* ── Modern Sleek Search Input Box ── */}
      <View style={styles.searchBarBox}>
        <View style={styles.searchInputRow}>
          <AppIcon name="Search" size={18} color={theme.colors.action.primary} />
          <TextInput
            autoFocus
            value={query}
            onChangeText={setQuery}
            placeholder="جستجوی بیماری، علائم، دارو، پزشک یا خدمت..."
            placeholderTextColor={theme.colors.text.tertiary}
            style={styles.textInput}
            textAlign="right"
            returnKeyType="search"
            onSubmitEditing={() => {
              if (query.trim()) {
                handleSelectSearchTerm(query.trim());
              }
            }}
          />
          {query.length > 0 && (
            <Pressable
              onPress={() => {
                haptics.selection();
                setQuery("");
                setResults(null);
              }}
              hitSlop={8}
            >
              <AppIcon name="X" size={16} color={theme.colors.text.tertiary} />
            </Pressable>
          )}
        </View>

        {/* ── Live Autocomplete Dropdown ── */}
        {suggestions.length > 0 && !results && (
          <View style={styles.suggestionsDropdown}>
            {suggestions.map((item, idx) => (
              <Pressable
                key={idx}
                onPress={() => handleSelectSearchTerm(item)}
                style={({ pressed }) => [
                  styles.suggestionRow,
                  { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                ]}
              >
                <AppIcon name="Search" size={15} color={theme.colors.text.tertiary} />
                <AppText variant="bodySm" color="primary" style={styles.suggestionText}>
                  {item}
                </AppText>
                <AppIcon name="ChevronLeft" size={14} color={theme.colors.text.tertiary} />
              </Pressable>
            ))}
          </View>
        )}
      </View>

      {/* ── Search Home: Recent & Popular Searches when query is empty ── */}
      {!query.trim() && (
        <ScrollView
          contentContainerStyle={styles.homeScrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Simple Vertical List of Recent Searches */}
          {recentSearches.length > 0 && (
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionHeaderTitle}>
                  <AppIcon name="History" size={15} color={theme.colors.text.secondary} />
                  <AppText variant="labelMd" weight="bold" color="primary">
                    جستجوهای اخیر
                  </AppText>
                </View>
                <Pressable
                  hitSlop={8}
                  onPress={() => {
                    haptics.selection();
                    setRecentSearches([]);
                  }}
                >
                  <AppText variant="captionSm" color="tertiary">
                    پاک کردن همه
                  </AppText>
                </Pressable>
              </View>

              <View style={styles.recentListWrap}>
                {recentSearches.map((term, idx) => (
                  <View key={idx} style={styles.recentListRow}>
                    <Pressable
                      onPress={() => handleSelectSearchTerm(term)}
                      style={styles.recentListMain}
                    >
                      <AppIcon name="History" size={16} color={theme.colors.text.tertiary} />
                      <AppText variant="bodySm" color="primary" style={styles.recentListText}>
                        {term}
                      </AppText>
                    </Pressable>

                    <Pressable
                      onPress={() => handleRemoveRecentSearch(term)}
                      hitSlop={10}
                      style={styles.recentListRemoveBtn}
                    >
                      <AppIcon name="X" size={14} color={theme.colors.text.tertiary} />
                    </Pressable>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Admin-Curated Popular Topics List (100% Cohesive vertical list design with history) */}
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionHeaderTitle}>
                <AppIcon name="TrendingUp" size={15} color={theme.colors.action.primary} />
                <AppText variant="labelMd" weight="bold" color="primary">
                  موضوعات پرطرفدار
                </AppText>
              </View>
            </View>

            <View style={styles.recentListWrap}>
              {popularSearches.map((item, idx) => (
                <Pressable
                  key={idx}
                  onPress={() => handleSelectSearchTerm(item.term)}
                  style={({ pressed }) => [
                    styles.recentListRow,
                    { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                  ]}
                >
                  <View style={styles.recentListMain}>
                    <AppIcon name="TrendingUp" size={16} color={theme.colors.action.primary} />
                    <AppText variant="bodySm" color="primary" style={styles.recentListText}>
                      {item.term}
                    </AppText>
                  </View>
                  <AppIcon name="ChevronLeft" size={14} color={theme.colors.text.tertiary} />
                </Pressable>
              ))}
            </View>
          </View>

          {/* Categories Navigation Button (Standard Yara Button) */}
          <Button
            title="دسته‌بندی‌های محتوا"
            variant="secondary"
            size="md"
            fullWidth
            leftIcon="Grid"
            onPress={() => {
              haptics.selection();
              navigation.navigate(Routes.Community.Taxonomy);
            }}
            style={styles.categoriesNavButton}
          />
        </ScrollView>
      )}

      {/* ── Search Results Area ── */}
      {query.trim().length > 0 && (
        <View style={styles.resultsContainer}>
          {/* Multi-Entity Tabs Navigation */}
          <View style={styles.tabsHeaderWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabsScrollContent}
            >
              {[
                { key: "all" as SearchTab, label: "همه نتایج", count: facets.total },
                { key: "articles" as SearchTab, label: "مقالات بالینی", count: facets.articles || facets.posts },
                { key: "questions" as SearchTab, label: "پرسش و پاسخ", count: (facets.questions || 0) + (facets.expert_answers || 0) },
                { key: "experiences" as SearchTab, label: "تجربیات بیماران", count: facets.experiences || 0 },
                { key: "doctors" as SearchTab, label: "پزشکان", count: facets.doctors },
                { key: "allied_health" as SearchTab, label: "کارشناسان سلامت", count: facets.allied_health || 0 },
                { key: "communities" as SearchTab, label: "جوامع و کانون‌ها", count: facets.communities },
                { key: "services" as SearchTab, label: "خدمات و داروها", count: (facets.services || 0) + (facets.medication_guides || 0) },
                { key: "topics" as SearchTab, label: "موضوعات", count: facets.topics },
              ].map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <Pressable
                    key={tab.key}
                    onPress={() => {
                      haptics.selection();
                      setActiveTab(tab.key);
                    }}
                    style={({ pressed }) => [
                      styles.tabPill,
                      isActive && styles.tabPillActive,
                      { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                    ]}
                  >
                    <AppText
                      variant="labelSm"
                      weight={isActive ? "bold" : "medium"}
                      style={[styles.tabLabel, isActive && styles.tabLabelActive]}
                    >
                      {tab.label}
                    </AppText>
                    {tab.count > 0 && (
                      <View style={[styles.tabBadge, isActive && styles.tabBadgeActive]}>
                        <AppText
                          variant="captionSm"
                          weight="bold"
                          style={[styles.tabBadgeText, isActive && styles.tabBadgeTextActive]}
                        >
                          {toPersianDigits(tab.count)}
                        </AppText>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {/* Results Feed */}
          {loading ? (
            <LoadingState message="در حال جستجوی هوشمند در پایگاه سلامت یارا..." />
          ) : (
            <ScrollView
              contentContainerStyle={styles.resultsScrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* Medical Safety Disclaimer Alert */}
              {(results?.safety_disclaimer || results?.intent?.clinical_safety_notice) && (
                <View style={styles.safetyDisclaimerCard}>
                  <AppIcon name="AlertCircle" size={18} color="#D97706" />
                  <AppText variant="captionSm" weight="medium" style={styles.safetyDisclaimerText}>
                    {results.safety_disclaimer || results.intent?.clinical_safety_notice}
                  </AppText>
                </View>
              )}

              {/* Disambiguation Bar */}
              {results?.intent?.is_disambiguation_required && results.intent.alternative_intents && (
                <View style={styles.disambiguationCard}>
                  <AppText variant="captionMd" weight="bold" color="primary">
                    عبارت چندمعنایی؛ مایل به کاوش در کدام بخش هستید؟
                  </AppText>
                  <View style={styles.disambiguationChipsRow}>
                    {results.intent.alternative_intents.map((alt, idx) => (
                      <Pressable
                        key={idx}
                        onPress={() => handleSelectSearchTerm(`${query} ${alt.label_fa}`)}
                        style={styles.disambiguationChip}
                      >
                        <AppText variant="captionSm" weight="bold" color="action">
                          {alt.label_fa}
                        </AppText>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}

              {/* Semantic Concept Clusters */}
              {results?.semantic_clusters && results.semantic_clusters.length > 0 && (
                <View style={styles.semanticClustersBlock}>
                  <View style={styles.semanticClusterHeader}>
                    <AppIcon name="Sparkles" size={16} color={theme.colors.action.primary} />
                    <AppText variant="labelMd" weight="bold" color="primary">
                      ارزیابی تشخیصی و موضوعات آموزشی مرتبط
                    </AppText>
                  </View>

                  {results.semantic_clusters.map((cluster) => (
                    <View key={cluster.cluster_id} style={styles.semanticClusterCard}>
                      <AppText variant="bodySm" weight="bold" color="primary">
                        {cluster.title_fa}
                      </AppText>
                      <AppText variant="captionSm" color="secondary" style={{ marginTop: 2 }}>
                        {cluster.description_fa}
                      </AppText>

                      <View style={styles.differentialChipsRow}>
                        {cluster.differential_topics.map((dt, i) => (
                          <Pressable
                            key={i}
                            onPress={() => handleSelectSearchTerm(dt)}
                            style={styles.differentialChip}
                          >
                            <AppText variant="captionSm" color="primary">
                              {dt}
                            </AppText>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {/* Fallback Discovery Notice (When no direct exact matches) */}
              {results?.is_fallback_discovery && (
                <View style={styles.discoveryFallbackNotice}>
                  <AppIcon name="Info" size={18} color={theme.colors.action.primary} />
                  <AppText variant="bodySm" color="secondary" style={styles.discoveryFallbackText}>
                    نتیجه مستقیمی برای این عبارت یافت نشد. محتواهای پیشنهادی و موضوعات پربازدید مرتبط را در ادامه مشاهده کنید:
                  </AppText>
                </View>
              )}

              {/* 1. Clinical Posts & Articles */}
              {(activeTab === "all" || activeTab === "articles") && results?.articles && results.articles.length > 0 && (
                <View style={styles.facetSection}>
                  <View style={styles.facetSectionHeader}>
                    <AppText variant="labelMd" weight="bold" color="primary">
                      مقالات و پژوهش‌های بالینی ({toPersianDigits(results.articles.length)})
                    </AppText>
                  </View>

                  <View style={styles.cardsList}>
                    {results.articles.map((item) => (
                      <Pressable
                        key={item.id}
                        onPress={() => handleSelectArticle(item.id)}
                        style={({ pressed }) => [
                          styles.postCard,
                          { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                        ]}
                      >
                        <View style={styles.searchCardTopRow}>
                          <AppText variant="bodyMd" weight="bold" color="primary" style={styles.postTitle}>
                            {item.title}
                          </AppText>
                          {item.is_current_version_peer_reviewed && (
                            <Pressable
                              hitSlop={8}
                                onPress={() => {
                                  haptics.selection();
                                  Toast.show({
                                    type: "info",
                                    text1: "داوری‌شده توسط هیئت علمی سلامت",
                                    text2: "این محتوا توسط پزشکان متخصص و هیئت علمی یارا بازبینی و از نظر شواهد بالینی تأیید شده است.",
                                    visibilityTime: 4000,
                                  });
                                }}
                              style={styles.peerReviewSearchIcon}
                            >
                              <AppIcon name="ShieldCheck" size={17} color="#059669" />
                            </Pressable>
                          )}
                        </View>

                        <AppText variant="captionMd" color="secondary" numberOfLines={2} style={styles.postSummary}>
                          {item.snippet || item.body}
                        </AppText>

                        <View style={styles.postFooterRow}>
                          <View style={styles.authorRowLeft}>
                            <AppIcon name="UserCheck" size={14} color={theme.colors.action.primary} />
                            <AppText variant="captionSm" weight="bold" color="primary">
                              {item.author?.name}
                            </AppText>
                            {item.author?.specialty_title ? (
                              <AppText variant="captionSm" color="tertiary">
                                • {item.author.specialty_title}
                              </AppText>
                            ) : null}
                          </View>

                          <View style={styles.metricsRowRight}>
                            <AppText variant="captionSm" color="tertiary">
                              {toPersianDigits(item.metrics?.likes_count || 0)} پسند
                            </AppText>
                          </View>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}

              {/* 2. Questions & Expert Answers */}
              {(activeTab === "all" || activeTab === "questions") && results?.expert_answers && results.expert_answers.length > 0 && (
                <View style={styles.facetSection}>
                  <View style={styles.facetSectionHeader}>
                    <AppText variant="labelMd" weight="bold" color="primary">
                      پاسخ‌های تاییدشده پزشکان ({toPersianDigits(results.expert_answers.length)})
                    </AppText>
                  </View>

                  <View style={styles.cardsList}>
                    {results.expert_answers.map((item) => (
                      <View key={item.id} style={styles.expertAnswerCard}>
                        <View style={styles.expertBadge}>
                          <AppIcon name="Award" size={14} color="#D97706" />
                          <AppText variant="captionSm" weight="bold" style={{ color: "#D97706" }}>
                            پاسخ پزشک متخصص
                          </AppText>
                        </View>
                        <AppText variant="bodySm" weight="bold" color="primary" style={{ marginTop: 4 }}>
                          {item.title}
                        </AppText>
                        <AppText variant="captionMd" color="secondary" style={{ marginTop: 4 }}>
                          {item.snippet}
                        </AppText>
                        <View style={styles.postFooterRow}>
                          <AppText variant="captionSm" weight="bold" color="action">
                            {item.author?.name} ({item.author?.specialty_title})
                          </AppText>
                          <AppText variant="captionSm" color="tertiary">
                            شماره نظام: {toPersianDigits(item.author?.medical_license_number || "")}
                          </AppText>
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* 3. Patient Experiences */}
              {(activeTab === "all" || activeTab === "experiences") && results?.experiences && results.experiences.length > 0 && (
                <View style={styles.facetSection}>
                  <View style={styles.facetSectionHeader}>
                    <AppText variant="labelMd" weight="bold" color="primary">
                      تجربیات زیسته بیماران ({toPersianDigits(results.experiences.length)})
                    </AppText>
                  </View>

                  <View style={styles.cardsList}>
                    {results.experiences.map((item) => (
                      <View key={item.id} style={styles.experienceCard}>
                        <View style={styles.expBadge}>
                          <AppIcon name="Heart" size={13} color="#E11D48" />
                          <AppText variant="captionSm" weight="bold" style={{ color: "#E11D48" }}>
                            تجربه بیمار (غیرتشخیصی)
                          </AppText>
                        </View>
                        <AppText variant="bodySm" weight="bold" color="primary" style={{ marginTop: 4 }}>
                          {item.title}
                        </AppText>
                        <AppText variant="captionSm" color="secondary" numberOfLines={3} style={{ marginTop: 4 }}>
                          {item.snippet || item.body}
                        </AppText>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* 4. Doctors */}
              {(activeTab === "all" || activeTab === "doctors") && results?.doctors && results.doctors.length > 0 && (
                <View style={styles.facetSection}>
                  <View style={styles.facetSectionHeader}>
                    <AppText variant="labelMd" weight="bold" color="primary">
                      پزشکان متخصص ({toPersianDigits(results.doctors.length)})
                    </AppText>
                  </View>

                  <View style={styles.cardsList}>
                    {results.doctors.map((doctor) => (
                      <DoctorSearchCard
                        key={doctor.id}
                        doctor={doctor}
                        onPress={() => handleSelectDoctor(doctor.id)}
                      />
                    ))}
                  </View>
                </View>
              )}

              {/* 5. Allied Health Professionals */}
              {(activeTab === "all" || activeTab === "allied_health") && results?.allied_health && results.allied_health.length > 0 && (
                <View style={styles.facetSection}>
                  <View style={styles.facetSectionHeader}>
                    <AppText variant="labelMd" weight="bold" color="primary">
                      کارشناسان تغذیه و فیزیوتراپی ({toPersianDigits(results.allied_health.length)})
                    </AppText>
                  </View>

                  <View style={styles.cardsList}>
                    {results.allied_health.map((item) => (
                      <View key={item.id} style={styles.alliedHealthCard}>
                        <View style={styles.alliedHeaderRow}>
                          <AppIcon name="Activity" size={18} color={theme.colors.action.primary} />
                          <AppText variant="bodySm" weight="bold" color="primary">
                            {item.title}
                          </AppText>
                        </View>
                        <AppText variant="captionSm" color="secondary" style={{ marginTop: 4 }}>
                          {item.snippet}
                        </AppText>
                        <View style={styles.postFooterRow}>
                          <AppText variant="captionSm" color="tertiary">
                            شماره نظام: {toPersianDigits(item.author?.medical_license_number || "")}
                          </AppText>
                          <AppText variant="captionSm" color="action" weight="bold">
                            مشاوره آنلاین فعال
                          </AppText>
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* 6. Healthcare Services & Medication Guides */}
              {(activeTab === "all" || activeTab === "services") && (
                <View style={styles.facetSection}>
                  {results?.services && results.services.length > 0 && (
                    <>
                      <View style={styles.facetSectionHeader}>
                        <AppText variant="labelMd" weight="bold" color="primary">
                          خدمات بالینی و نمونه‌گیری ({toPersianDigits(results.services.length)})
                        </AppText>
                      </View>
                      <View style={styles.cardsList}>
                        {results.services.map((srv) => (
                          <View key={srv.id} style={styles.serviceCard}>
                            <View style={styles.serviceTopRow}>
                              <AppIcon name="CheckCircle" size={16} color={theme.colors.action.primary} />
                              <AppText variant="bodySm" weight="bold" color="primary">
                                {srv.title}
                              </AppText>
                            </View>
                            <AppText variant="captionSm" color="secondary" style={{ marginTop: 2 }}>
                              {srv.snippet}
                            </AppText>
                          </View>
                        ))}
                      </View>
                    </>
                  )}

                  {results?.medication_guides && results.medication_guides.length > 0 && (
                    <>
                      <View style={[styles.facetSectionHeader, { marginTop: 12 }]}>
                        <AppText variant="labelMd" weight="bold" color="primary">
                          راهنماهای دارویی و فارماکولوژی ({toPersianDigits(results.medication_guides.length)})
                        </AppText>
                      </View>
                      <View style={styles.cardsList}>
                        {results.medication_guides.map((med) => (
                          <View key={med.id} style={styles.medicationCard}>
                            <View style={styles.serviceTopRow}>
                              <AppIcon name="FileText" size={16} color="#059669" />
                              <AppText variant="bodySm" weight="bold" color="primary">
                                {med.title}
                              </AppText>
                            </View>
                            <AppText variant="captionSm" color="secondary" style={{ marginTop: 2 }}>
                              {med.snippet}
                            </AppText>
                          </View>
                        ))}
                      </View>
                    </>
                  )}
                </View>
              )}

              {/* 7. Communities */}
              {(activeTab === "all" || activeTab === "communities") && results?.communities && results.communities.length > 0 && (
                <View style={styles.facetSection}>
                  <View style={styles.facetSectionHeader}>
                    <AppText variant="labelMd" weight="bold" color="primary">
                      جوامع و کانون‌ها ({toPersianDigits(results.communities.length)})
                    </AppText>
                  </View>

                  <View style={styles.cardsList}>
                    {results.communities.map((comm) => (
                      <Pressable
                        key={comm.community_id}
                        onPress={() => handleSelectCommunity(comm.community_id)}
                        style={({ pressed }) => [
                          styles.commCard,
                          { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                        ]}
                      >
                        <View style={styles.commIconCircle}>
                          <AppIcon name="Users" size={20} color={theme.colors.action.primary} />
                        </View>
                        <View style={styles.commTextWrap}>
                          <AppText variant="bodyMd" weight="bold" color="primary">
                            {comm.name}
                          </AppText>
                          <AppText variant="captionSm" color="secondary" numberOfLines={1}>
                            {comm.description || comm.category_name}
                          </AppText>
                          <AppText variant="captionSm" color="tertiary" style={{ marginTop: 2 }}>
                            {toPersianDigits(comm.member_count)} عضو • {toPersianDigits(comm.post_count)} مطلب
                          </AppText>
                        </View>
                        <AppIcon name="ChevronLeft" size={16} color={theme.colors.text.tertiary} />
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}

              {/* 8. Taxonomy Topics */}
              {(activeTab === "all" || activeTab === "topics") && results?.topics && results.topics.length > 0 && (
                <View style={styles.facetSection}>
                  <View style={styles.facetSectionHeader}>
                    <AppText variant="labelMd" weight="bold" color="primary">
                      موضوعات سلامت ({toPersianDigits(results.topics.length)})
                    </AppText>
                  </View>

                  <View style={styles.topicsGrid}>
                    {results.topics.map((topic) => (
                      <Pressable
                        key={topic.topic_id}
                        onPress={() => handleSelectTopic(topic.slug || topic.code, topic.name_fa)}
                        style={({ pressed }) => [
                          styles.topicResultCard,
                          { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                        ]}
                      >
                        <AppText variant="bodySm" weight="bold" color="primary" numberOfLines={1}>
                          {topic.name_fa}
                        </AppText>

                        {topic.name_en ? (
                          <AppText variant="captionSm" color="tertiary" numberOfLines={1} style={{ marginTop: 2 }}>
                            {topic.name_en}
                          </AppText>
                        ) : null}

                        <AppText variant="captionSm" color="tertiary" style={{ marginTop: 6 }}>
                          {toPersianDigits(topic.post_count)} مطلب بالینی
                        </AppText>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}

              {/* 9. Discovery Recommendations when fallback */}
              {results?.is_fallback_discovery && results.discovery_recommendations && results.discovery_recommendations.length > 0 && (
                <View style={styles.facetSection}>
                  <View style={styles.facetSectionHeader}>
                    <AppText variant="labelMd" weight="bold" color="primary">
                      محتوای پیشنهادی و پربازدید جامعه سلامت
                    </AppText>
                  </View>
                  <View style={styles.cardsList}>
                    {results.discovery_recommendations.map((item) => (
                      <View key={item.id} style={styles.postCard}>
                        <AppText variant="bodyMd" weight="bold" color="primary">
                          {item.title}
                        </AppText>
                        <AppText variant="captionMd" color="secondary" numberOfLines={2} style={{ marginTop: 4 }}>
                          {item.snippet}
                        </AppText>
                        <View style={styles.postFooterRow}>
                          <AppText variant="captionSm" weight="bold" color="action">
                            {item.author?.name}
                          </AppText>
                          <AppText variant="captionSm" color="tertiary">
                            {toPersianDigits(item.metrics?.likes_count || 0)} پسند
                          </AppText>
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </ScrollView>
          )}
        </View>
      )}
    </Screen>
  );
}

// ── Doctor Search Result Card ──────────────────────────────────────────
function DoctorSearchCard({
  doctor,
  onPress,
}: {
  doctor: UniversalSearchResponse["doctors"][0];
  onPress: () => void;
}) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { isFollowing, toggleFollow } = useDoctorFollowStore();
  const following = isFollowing(doctor.id);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.doctorCard,
        { opacity: pressed ? theme.motion.pressed.opacity : 1 },
      ]}
    >
      <View style={styles.doctorCardTop}>
        <View style={styles.avatarCircle}>
          {doctor.avatar_url ? (
            <Image
              source={{ uri: professionalMediaUri(doctor.avatar_url) }}
              style={styles.avatarImg}
            />
          ) : (
            <AppIcon name="User" size={24} color={theme.colors.action.primary} />
          )}
        </View>

        <View style={styles.doctorInfoWrap}>
          <View style={styles.docNameRow}>
            <AppText variant="bodyMd" weight="bold" color="primary">
              {doctor.display_name}
            </AppText>
            <AppIcon name="CheckCircle2" size={16} color={theme.colors.action.primary} />
          </View>

          <AppText variant="captionMd" color="secondary" numberOfLines={1}>
            {doctor.headline || doctor.specialties.join(" • ")}
          </AppText>

          {doctor.license_number && (
            <AppText variant="captionSm" color="tertiary">
              شماره نظام پزشکی: {toPersianDigits(doctor.license_number)}
            </AppText>
          )}
        </View>
      </View>

      <View style={styles.doctorCardBottom}>
        <Button
          title={following ? "دنبال می‌کنید" : "دنبال کردن"}
          variant={following ? "secondary" : "primary"}
          size="sm"
          onPress={() => toggleFollow(doctor.id)}
          style={{ flex: 1, marginLeft: 8 }}
        />
        <Button
          title="مشاهده پروفایل و نوبت"
          variant="outline"
          size="sm"
          onPress={onPress}
          style={{ flex: 1.2 }}
        />
      </View>
    </Pressable>
  );
}

// ── Stylesheet ─────────────────────────────────────────────────────────
function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    searchBarBox: {
      paddingHorizontal: 16,
      paddingVertical: 4,
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.isDark ? "rgba(255, 255, 255, 0.05)" : "rgba(0, 0, 0, 0.04)",
    },
    searchInputRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.colors.background.sunken,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 4,
      minHeight: 38,
    },
    textInput: {
      flex: 1,
      marginRight: 8,
      marginLeft: 8,
      fontSize: 13.5,
      paddingVertical: 2,
      color: theme.colors.text.primary,
    },
    suggestionsDropdown: {
      marginTop: 8,
      backgroundColor: theme.colors.background.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
      overflow: "hidden",
    },
    suggestionRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.isDark ? "rgba(255, 255, 255, 0.04)" : "rgba(0, 0, 0, 0.035)",
    },
    suggestionText: {
      flex: 1,
      marginRight: 8,
    },
    homeScrollContent: {
      padding: 16,
      paddingBottom: 40,
    },
    recentListWrap: {
      marginBottom: 20,
    },
    recentListRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 9,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.isDark ? "rgba(255, 255, 255, 0.04)" : "rgba(0, 0, 0, 0.035)",
    },
    recentListMain: {
      flexDirection: "row-reverse",
      alignItems: "center",
      flex: 1,
    },
    recentListText: {
      marginRight: 10,
    },
    recentListRemoveBtn: {
      padding: 4,
    },
    sectionBlock: {
      marginBottom: 24,
    },
    sectionHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 12,
    },
    sectionHeaderTitle: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    categoriesNavButton: {
      marginTop: 8,
      marginBottom: 24,
    },
    resultsContainer: {
      flex: 1,
    },
    tabsHeaderWrap: {
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.subtle,
    },
    tabsScrollContent: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      gap: 8,
    },
    tabPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 20,
      backgroundColor: theme.colors.background.sunken,
      gap: 6,
    },
    tabPillActive: {
      backgroundColor: theme.colors.action.primary,
    },
    tabLabel: {
      color: theme.colors.text.secondary,
    },
    tabLabelActive: {
      color: "#FFFFFF",
    },
    tabBadge: {
      backgroundColor: theme.colors.background.surface,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 10,
    },
    tabBadgeActive: {
      backgroundColor: "rgba(255,255,255,0.25)",
    },
    tabBadgeText: {
      color: theme.colors.text.tertiary,
    },
    tabBadgeTextActive: {
      color: "#FFFFFF",
    },
    resultsScrollContent: {
      padding: 16,
      paddingBottom: 40,
      gap: 16,
    },
    safetyDisclaimerCard: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      backgroundColor: "#FEF3C7",
      borderRadius: 12,
      padding: 12,
      gap: 8,
      borderWidth: 1,
      borderColor: "#FCD34D",
    },
    safetyDisclaimerText: {
      flex: 1,
      color: "#92400E",
      lineHeight: 18,
    },
    disambiguationCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
      gap: 8,
    },
    disambiguationChipsRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 6,
    },
    disambiguationChip: {
      backgroundColor: theme.colors.background.sunken,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.colors.action.primary,
    },
    semanticClustersBlock: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
      gap: 8,
    },
    semanticClusterHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    semanticClusterCard: {
      backgroundColor: theme.colors.background.sunken,
      borderRadius: 8,
      padding: 10,
      marginTop: 4,
    },
    differentialChipsRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 6,
      marginTop: 8,
    },
    differentialChip: {
      backgroundColor: theme.colors.background.surface,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
    },
    discoveryFallbackNotice: {
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.colors.background.sunken,
      borderRadius: 10,
      padding: 12,
      gap: 8,
    },
    discoveryFallbackText: {
      flex: 1,
      lineHeight: 18,
    },
    facetSection: {
      gap: 8,
    },
    facetSectionHeader: {
      marginBottom: 4,
    },
    cardsList: {
      gap: 8,
    },
    postCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: 12,
      padding: 14,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
      gap: 6,
    },
    searchCardTopRow: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: 8,
    },
    peerReviewSearchIcon: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: "#ECFDF5",
      alignItems: "center",
      justifyContent: "center",
    },
    peerReviewBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      alignSelf: "flex-start",
      backgroundColor: "#ECFDF5",
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 6,
    },
    postTitle: {
      lineHeight: 22,
    },
    postSummary: {
      lineHeight: 18,
    },
    postFooterRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 6,
    },
    authorRowLeft: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    metricsRowRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
    },
    expertAnswerCard: {
      backgroundColor: "#FFFBEB",
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: "#FDE68A",
    },
    expertBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    experienceCard: {
      backgroundColor: "#FFF1F2",
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: "#FECDD3",
    },
    expBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    alliedHealthCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
    },
    alliedHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    serviceCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
    },
    serviceTopRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    medicationCard: {
      backgroundColor: "#F0FDF4",
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: "#BBF7D0",
    },
    doctorCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: 12,
      padding: 14,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
      gap: 12,
    },
    doctorCardTop: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
    },
    avatarCircle: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: theme.colors.background.sunken,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    avatarImg: {
      width: 48,
      height: 48,
    },
    doctorInfoWrap: {
      flex: 1,
      gap: 2,
    },
    docNameRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    doctorCardBottom: {
      flexDirection: "row-reverse",
      alignItems: "center",
    },
    commCard: {
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.colors.background.surface,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
      gap: 10,
    },
    commIconCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: theme.colors.background.sunken,
      alignItems: "center",
      justifyContent: "center",
    },
    commTextWrap: {
      flex: 1,
    },
    topicsGrid: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 8,
    },
    topicResultCard: {
      width: "48%",
      backgroundColor: theme.colors.background.surface,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
    },
  });
}
