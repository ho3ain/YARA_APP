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
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import { haptics } from "@/src/lib/haptics";
import {
  communityApi,
  type UniversalSearchResponse,
} from "@/src/lib/api/endpoints/community";
import { professionalMediaUri } from "@/src/features/professionals/api";
import { toPersianDigits } from "@/src/utils/digits";
import { useDoctorFollowStore } from "../state/doctorFollowStore";
import {
  CommunityPostCard,
  type PostCardItem,
} from "../components/CommunityPostCard";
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
  const [submittedQuery, setSubmittedQuery] = useState("");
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

  // Debounced search suggestions on query typing
  useEffect(() => {
    if (!query.trim()) {
      setResults(null);
      setSuggestions([]);
      setSubmittedQuery("");
      return;
    }

    const timer = setTimeout(() => {
      communityApi
        .getSearchSuggestions(query.trim())
        .then((res) => {
          if (res?.data?.suggestions && Array.isArray(res.data.suggestions)) {
            setSuggestions(res.data.suggestions);
          }
        })
        .catch(() => {});
    }, 240);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSelectSearchTerm = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    haptics.selection();
    if (!recentSearches.includes(clean)) {
      setRecentSearches((prev) => [clean, ...prev.slice(0, 7)]);
    }
    setQuery(clean);
    setSubmittedQuery(clean);
    setSuggestions([]);
    executeSearch(clean, activeTab);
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
        navigation.navigate(Routes.Community.Discovery);
      }
    }
  };

  const handleSelectCommunity = (communityId: string) => {
    haptics.selection();
    navigation.navigate(Routes.Community.Detail, { communityId });
  };

  // Facet count calculation
  const facets = useMemo(() => {
    if (!results) {
      return {
        total: 0,
        articles: 0,
        posts: 0,
        questions: 0,
        experiences: 0,
        doctors: 0,
        allied_health: 0,
        communities: 0,
        topics: 0,
        services: 0,
        medication_guides: 0,
        expert_answers: 0,
      };
    }

    const articles = results.articles?.length || 0;
    const questions = results.questions?.length || 0;
    const experiences = results.experiences?.length || 0;
    const expert_answers = results.expert_answers?.length || 0;
    const doctors = results.doctors?.length || 0;
    const allied_health = results.allied_health?.length || 0;
    const communities = results.communities?.length || 0;
    const topics = results.topics?.length || 0;
    const services = results.services?.length || 0;
    const medication_guides = results.medication_guides?.length || 0;

    const total =
      articles +
      questions +
      experiences +
      expert_answers +
      doctors +
      allied_health +
      communities +
      topics +
      services +
      medication_guides;

    return {
      total,
      articles,
      posts: articles,
      questions,
      experiences,
      doctors,
      allied_health,
      communities,
      topics,
      services,
      medication_guides,
      expert_answers,
    };
  }, [results]);

  // Dynamic header title replacement when user searches
  const headerTitle = submittedQuery
    ? `«${submittedQuery}»`
    : "جستجو در سلامت";

  const headerSubtitle = submittedQuery
    ? "نتایج جستجو در دانشنامه و جامعه سلامت"
    : undefined;

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]} scrollable={false}>
      {/* ── Screen Header: Replaced dynamically with searched query ── */}
      <SettingsHeader
        title={headerTitle}
        subtitle={headerSubtitle}
        onBack={() => navigation.goBack()}
      />

      {/* ── Modern Sleek Search Input Box ── */}
      <View style={styles.searchBarBox}>
        <View style={styles.searchInputRow}>
          <AppIcon name="Search" size={18} color={theme.colors.action.primary} />
          <TextInput
            autoFocus
            value={query}
            onChangeText={(text) => {
              setQuery(text);
              if (!text.trim()) {
                setSubmittedQuery("");
                setResults(null);
                setSuggestions([]);
              }
            }}
            placeholder="جستجوی بیماری، علائم، دارو، پزشک یا خدمت..."
            placeholderTextColor={theme.colors.text.tertiary}
            style={styles.textInput}
            textAlign="right"
            returnKeyType="search"
            onSubmitEditing={() => {
              const clean = query.trim();
              if (clean) {
                setSubmittedQuery(clean);
                handleSelectSearchTerm(clean);
              }
            }}
          />
          {query.length > 0 && (
            <Pressable
              onPress={() => {
                haptics.selection();
                setQuery("");
                setSubmittedQuery("");
                setResults(null);
                setSuggestions([]);
              }}
              hitSlop={8}
            >
              <AppIcon name="X" size={16} color={theme.colors.text.tertiary} />
            </Pressable>
          )}
        </View>

        {/* ── Live Autocomplete Dropdown with Guaranteed Unique Keys ── */}
        {suggestions.length > 0 && !results && (
          <View style={styles.suggestionsDropdown}>
            {suggestions.map((item, idx) => (
              <Pressable
                key={`sug-${idx}-${item}`}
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
      {!submittedQuery && !query.trim() && (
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
                  <View key={`recent-${idx}-${term}`} style={styles.recentListRow}>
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

          {/* Popular Clinical Searches */}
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
                  key={`pop-${idx}-${item.term}`}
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

          {/* Categories Navigation Button */}
          <Button
            title="دسته‌بندی‌های محتوا"
            variant="secondary"
            size="md"
            fullWidth
            leftIcon="LayoutGrid"
            onPress={() => {
              haptics.selection();
              navigation.navigate(Routes.Community.Taxonomy);
            }}
            style={styles.categoriesNavButton}
          />
        </ScrollView>
      )}

      {/* ── Search Results Area ── */}
      {(submittedQuery || query.trim().length > 0) && (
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

          {/* Loading Indicator */}
          {loading && <LoadingState message="در حال جستجو در پایگاه دانش بالینی یارا..." />}

          {/* Results Scrollable Feed */}
          {!loading && results && (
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
                        key={`alt-${idx}-${alt.intent_code || alt.label_fa}`}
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

                  {results.semantic_clusters.map((cluster, cIdx) => (
                    <View key={`cluster-${cluster.cluster_id || cIdx}`} style={styles.semanticClusterCard}>
                      <AppText variant="bodySm" weight="bold" color="primary">
                        {cluster.title_fa}
                      </AppText>
                      <AppText variant="captionSm" color="secondary" style={{ marginTop: 2 }}>
                        {cluster.description_fa}
                      </AppText>

                      <View style={styles.differentialChipsRow}>
                        {cluster.differential_topics.map((dt, i) => (
                          <Pressable
                            key={`dt-${cIdx}-${i}-${dt}`}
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

              {/* Fallback Discovery Notice */}
              {results?.is_fallback_discovery && (
                <View style={styles.discoveryFallbackNotice}>
                  <AppIcon name="Info" size={18} color={theme.colors.action.primary} />
                  <AppText variant="bodySm" color="secondary" style={styles.discoveryFallbackText}>
                    نتیجه مستقیمی برای این عبارت یافت نشد. محتواهای پیشنهادی و موضوعات پربازدید مرتبط را در ادامه مشاهده کنید:
                  </AppText>
                </View>
              )}

              {/* 1. Clinical Posts & Articles — Unified Yara Design System CommunityPostCard */}
              {(activeTab === "all" || activeTab === "articles") && results?.articles && results.articles.length > 0 && (
                <View style={styles.facetSection}>
                  <View style={styles.facetSectionHeader}>
                    <AppText variant="labelMd" weight="bold" color="primary">
                      مقالات و پژوهش‌های بالینی ({toPersianDigits(results.articles.length)})
                    </AppText>
                  </View>

                  <View style={styles.cardsList}>
                    {results.articles.map((item, idx) => {
                      const postCardItem: PostCardItem = {
                        post_id: item.id || `search_art_${idx}`,
                        author_user_id: item.author?.id || "doc_1",
                        author_name: item.author?.name || "متخصص بالینی سلامت یارا",
                        author_handle: item.author?.handle || "yara_expert",
                        author_avatar_url: item.author?.avatar_url || null,
                        author_specialty: item.specialty || item.author?.specialty_title || "پزشک متخصص بالینی",
                        author_is_verified: item.author?.is_verified_doctor ?? true,
                        community_name: item.specialty || "کانون سلامت یارا",
                        published_at: item.published_at || item.created_at || new Date().toISOString(),
                        post_type: "ARTICLE",
                        title: item.title,
                        body: item.body || item.snippet || "",
                        topics: item.topics || [item.specialty || "سلامت عمومی"],
                        scientific_review_attributed: item.is_current_version_peer_reviewed ?? true,
                        is_current_version_peer_reviewed: item.is_current_version_peer_reviewed ?? true,
                        likes_count: item.metrics?.likes_count ?? item.likes_count ?? 18,
                        comments_count: item.metrics?.comments_count ?? item.comments_count ?? 4,
                        shares_count: item.shares_count ?? 2,
                        views_count: item.views_count ?? 64,
                        is_liked_by_me: false,
                        is_bookmarked_by_me: false,
                      };
                      return (
                        <View key={`art-card-${postCardItem.post_id}`} style={styles.postCardWrap}>
                          <CommunityPostCard post={postCardItem} />
                        </View>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* 2. Expert Verified Q&A — Unified Yara Design System CommunityPostCard */}
              {(activeTab === "all" || activeTab === "questions") && results?.expert_answers && results.expert_answers.length > 0 && (
                <View style={styles.facetSection}>
                  <View style={styles.facetSectionHeader}>
                    <AppText variant="labelMd" weight="bold" color="primary">
                      پاسخ‌های تخصصی پزشکان ({toPersianDigits(results.expert_answers.length)})
                    </AppText>
                  </View>

                  <View style={styles.cardsList}>
                    {results.expert_answers.map((item, idx) => {
                      const postCardItem: PostCardItem = {
                        post_id: item.id || `search_qa_${idx}`,
                        author_user_id: item.doctor_id || "doc_qa",
                        author_name: item.doctor_name || "پزشک متخصص سلامت",
                        author_handle: "verified_doc",
                        author_avatar_url: null,
                        author_specialty: item.doctor_specialty || "پزشک متخصص بالینی",
                        author_is_verified: true,
                        community_name: "پرسش و پاسخ تخصصی سلامت",
                        published_at: item.published_at || new Date().toISOString(),
                        post_type: "COMMUNITY_QA",
                        title: item.question_title,
                        body: item.answer_snippet || item.body || "",
                        topics: item.topics || [item.doctor_specialty || "پرسش و پاسخ"],
                        scientific_review_attributed: true,
                        is_current_version_peer_reviewed: true,
                        likes_count: item.helpful_votes ?? 12,
                        comments_count: 2,
                        shares_count: 1,
                        views_count: 48,
                        is_liked_by_me: false,
                        is_bookmarked_by_me: false,
                      };
                      return (
                        <View key={`qa-card-${postCardItem.post_id}`} style={styles.postCardWrap}>
                          <CommunityPostCard post={postCardItem} />
                        </View>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* 3. Patient Experiences — Unified Yara Design System CommunityPostCard */}
              {(activeTab === "all" || activeTab === "experiences") && results?.experiences && results.experiences.length > 0 && (
                <View style={styles.facetSection}>
                  <View style={styles.facetSectionHeader}>
                    <AppText variant="labelMd" weight="bold" color="primary">
                      تجربیات تأییدشده بیماران ({toPersianDigits(results.experiences.length)})
                    </AppText>
                  </View>

                  <View style={styles.cardsList}>
                    {results.experiences.map((item, idx) => {
                      const postCardItem: PostCardItem = {
                        post_id: item.id || `search_exp_${idx}`,
                        author_user_id: "user_alias",
                        author_name: item.author_alias || "کاربر همراه یارا",
                        author_handle: "patient_voice",
                        author_avatar_url: null,
                        author_specialty: "تجربه بیماری و بهبود",
                        author_is_verified: false,
                        community_name: "تجربیات سلامت یارا",
                        published_at: item.created_at || new Date().toISOString(),
                        post_type: "PERSONAL_EXPERIENCE",
                        title: item.title,
                        body: item.body || item.snippet || "",
                        topics: item.topics || ["تجربه درمان"],
                        scientific_review_attributed: false,
                        is_current_version_peer_reviewed: false,
                        likes_count: item.helpful_count ?? 8,
                        comments_count: 3,
                        shares_count: 1,
                        views_count: 36,
                        is_liked_by_me: false,
                        is_bookmarked_by_me: false,
                      };
                      return (
                        <View key={`exp-card-${postCardItem.post_id}`} style={styles.postCardWrap}>
                          <CommunityPostCard post={postCardItem} />
                        </View>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* 4. Doctors & Specialists */}
              {(activeTab === "all" || activeTab === "doctors") && results?.doctors && results.doctors.length > 0 && (
                <View style={styles.facetSection}>
                  <View style={styles.facetSectionHeader}>
                    <AppText variant="labelMd" weight="bold" color="primary">
                      پزشکان و متخصصان مرتبط ({toPersianDigits(results.doctors.length)})
                    </AppText>
                  </View>

                  <View style={styles.cardsList}>
                    {results.doctors.map((doctor, idx) => (
                      <DoctorSearchCard
                        key={`doc-${doctor.id || idx}`}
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
                      کارشناسان و درمانگران سلامت ({toPersianDigits(results.allied_health.length)})
                    </AppText>
                  </View>

                  <View style={styles.cardsList}>
                    {results.allied_health.map((item, idx) => (
                      <View key={`allied-${item.id || idx}`} style={styles.alliedHealthCard}>
                        <View style={styles.alliedTopRow}>
                          <AppIcon name="Shield" size={16} color={theme.colors.action.primary} />
                          <AppText variant="bodyMd" weight="bold" color="primary">
                            {item.name}
                          </AppText>
                          <View style={styles.alliedBadge}>
                            <AppText variant="captionSm" color="action">
                              {item.role_title}
                            </AppText>
                          </View>
                        </View>

                        <AppText variant="captionSm" color="secondary" style={{ marginTop: 2 }}>
                          {item.organization || item.affiliation}
                        </AppText>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* 6. Clinical Services & Medication Guides */}
              {(activeTab === "all" || activeTab === "services") && (results?.services?.length > 0 || results?.medication_guides?.length > 0) && (
                <View style={styles.facetSection}>
                  {results?.services && results.services.length > 0 && (
                    <>
                      <View style={styles.facetSectionHeader}>
                        <AppText variant="labelMd" weight="bold" color="primary">
                          خدمات و آزمایش‌های مرتبط ({toPersianDigits(results.services.length)})
                        </AppText>
                      </View>
                      <View style={styles.cardsList}>
                        {results.services.map((srv, idx) => (
                          <View key={`srv-${srv.id || idx}`} style={styles.serviceCard}>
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
                      <View style={[styles.facetSectionHeader, { marginTop: theme.spacing.md }]}>
                        <AppText variant="labelMd" weight="bold" color="primary">
                          راهنماهای دارویی و فارماکولوژی ({toPersianDigits(results.medication_guides.length)})
                        </AppText>
                      </View>
                      <View style={styles.cardsList}>
                        {results.medication_guides.map((med, idx) => (
                          <View key={`med-${med.id || idx}`} style={styles.medicationCard}>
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
                    {results.communities.map((comm, idx) => (
                      <Pressable
                        key={`comm-${comm.community_id || comm.id || idx}`}
                        onPress={() => handleSelectCommunity(comm.community_id || comm.id)}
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
                    {results.topics.map((topic, idx) => (
                      <Pressable
                        key={`topic-${topic.topic_id || topic.id || topic.code || idx}`}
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
                    {results.discovery_recommendations.map((item, idx) => {
                      const postCardItem: PostCardItem = {
                        post_id: item.id || `disc_rec_${idx}`,
                        author_user_id: item.author?.id || "doc_disc",
                        author_name: item.author?.name || "متخصص بالینی سلامت یارا",
                        author_handle: "yara_expert",
                        author_avatar_url: null,
                        author_specialty: "پزشک متخصص بالینی",
                        author_is_verified: true,
                        community_name: "دانشنامه سلامت یارا",
                        published_at: item.published_at || new Date().toISOString(),
                        post_type: "ARTICLE",
                        title: item.title,
                        body: item.snippet || item.body || "",
                        topics: ["سلامت و تندرستی"],
                        scientific_review_attributed: true,
                        is_current_version_peer_reviewed: true,
                        likes_count: item.metrics?.likes_count ?? 15,
                        comments_count: 2,
                        shares_count: 1,
                        views_count: 45,
                        is_liked_by_me: false,
                        is_bookmarked_by_me: false,
                      };
                      return (
                        <View key={`disc-card-${postCardItem.post_id}`} style={styles.postCardWrap}>
                          <CommunityPostCard post={postCardItem} />
                        </View>
                      );
                    })}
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
          style={{ flex: 1, marginLeft: theme.spacing.sm }}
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

// ── Stylesheet (Strict RTL & Yara Design System Tokens) ────────────────
function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    searchBarBox: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.xs,
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.subtle,
    },
    searchInputRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.colors.background.sunken,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing.md,
      height: 44,
      gap: theme.spacing.sm,
    },
    textInput: {
      flex: 1,
      fontSize: 14,
      color: theme.colors.text.primary,
      fontFamily: "IRANYekanX-Regular",
      textAlign: "right",
      paddingVertical: 0,
    },
    suggestionsDropdown: {
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
      borderRadius: theme.radius.md,
      marginTop: theme.spacing.xs,
      overflow: "hidden",
    },
    suggestionRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm + 2,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.subtle,
      gap: theme.spacing.sm,
    },
    suggestionText: {
      flex: 1,
      textAlign: "right",
    },
    homeScrollContent: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["4xl"],
      gap: theme.spacing.xl,
    },
    sectionBlock: {
      gap: theme.spacing.sm,
    },
    sectionHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    sectionHeaderTitle: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs + 2,
    },
    recentListWrap: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
      overflow: "hidden",
    },
    recentListRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.subtle,
    },
    recentListMain: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      flex: 1,
    },
    recentListText: {
      textAlign: "right",
    },
    recentListRemoveBtn: {
      padding: theme.spacing.xs,
    },
    categoriesNavButton: {
      marginTop: theme.spacing.xs,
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
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      gap: theme.spacing.sm,
    },
    tabPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs + 2,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.sunken,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
      gap: theme.spacing.xs,
    },
    tabPillActive: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    tabLabel: {
      color: theme.colors.text.secondary,
    },
    tabLabelActive: {
      color: theme.colors.text.inverse,
    },
    tabBadge: {
      backgroundColor: theme.colors.background.surface,
      paddingHorizontal: theme.spacing.xs + 1,
      paddingVertical: 1,
      borderRadius: theme.radius.pill,
    },
    tabBadgeActive: {
      backgroundColor: "rgba(255, 255, 255, 0.25)",
    },
    tabBadgeText: {
      color: theme.colors.text.tertiary,
    },
    tabBadgeTextActive: {
      color: theme.colors.text.inverse,
    },
    resultsScrollContent: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["4xl"],
      gap: theme.spacing.lg,
    },
    safetyDisclaimerCard: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      backgroundColor: "#FEF3C7",
      borderRadius: theme.radius.md,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
      borderWidth: 1,
      borderColor: "#FCD34D",
    },
    safetyDisclaimerText: {
      flex: 1,
      color: "#92400E",
      lineHeight: 18,
      textAlign: "right",
    },
    disambiguationCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
      gap: theme.spacing.sm,
    },
    disambiguationChipsRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.xs + 2,
    },
    disambiguationChip: {
      backgroundColor: theme.colors.background.sunken,
      paddingHorizontal: theme.spacing.sm + 2,
      paddingVertical: theme.spacing.xs + 1,
      borderRadius: theme.radius.sm,
      borderWidth: 1,
      borderColor: theme.colors.action.primary,
    },
    semanticClustersBlock: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
      gap: theme.spacing.sm,
    },
    semanticClusterHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs + 2,
    },
    semanticClusterCard: {
      backgroundColor: theme.colors.background.sunken,
      borderRadius: theme.radius.sm,
      padding: theme.spacing.sm + 2,
      marginTop: theme.spacing.xs,
    },
    differentialChipsRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.xs + 2,
      marginTop: theme.spacing.sm,
    },
    differentialChip: {
      backgroundColor: theme.colors.background.surface,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.xs + 2,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
    },
    discoveryFallbackNotice: {
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
    },
    discoveryFallbackText: {
      flex: 1,
      textAlign: "right",
    },
    facetSection: {
      gap: theme.spacing.sm + 2,
    },
    facetSectionHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingHorizontal: theme.spacing.xs,
    },
    cardsList: {
      gap: theme.spacing.md,
    },
    postCardWrap: {
      marginBottom: 0,
    },
    alliedHealthCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
    },
    alliedTopRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs + 2,
    },
    alliedBadge: {
      backgroundColor: theme.colors.background.sunken,
      paddingHorizontal: theme.spacing.xs + 2,
      paddingVertical: 1,
      borderRadius: theme.radius.xs,
    },
    serviceCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
    },
    serviceTopRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs + 2,
    },
    medicationCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
    },
    doctorCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
      gap: theme.spacing.md,
    },
    doctorCardTop: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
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
      gap: theme.spacing.xxs,
    },
    docNameRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs + 2,
    },
    doctorCardBottom: {
      flexDirection: "row-reverse",
      alignItems: "center",
    },
    commCard: {
      flexDirection: "row-reverse",
      alignItems: "center",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
      gap: theme.spacing.sm + 2,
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
      gap: theme.spacing.sm,
    },
    topicResultCard: {
      width: "48%",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
    },
  });
}
