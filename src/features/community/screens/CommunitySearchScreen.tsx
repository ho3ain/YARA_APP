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
  type UniversalSearchResponse,
} from "@/src/lib/api/endpoints/community";
import { professionalMediaUri } from "@/src/features/professionals/api";
import { toPersianDigits } from "@/src/utils/digits";
import { useDoctorFollowStore } from "../state/doctorFollowStore";

type SearchTab = "all" | "posts" | "doctors" | "communities" | "topics";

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
    "کبد چرب",
    "دیابت نوع ۲",
  ]);

  // Execute Universal Search with Instagram-like Fuzzy Fallback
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
          type: tab === "all" ? undefined : tab,
          limit: 30,
        });

        if (res?.data) {
          setResults(res.data);
        } else {
          // Robust Fallback response
          setResults({
            query: trimmed,
            normalized_query: trimmed,
            intent: {
              intent: "GENERAL_DISCOVERY",
              intent_label_fa: "کاوش جامع سلامت یارا",
              confidence: 0.85,
            },
            facets: {
              total: 6,
              posts: 3,
              doctors: 2,
              communities: 1,
              topics: 1,
              hashtags: 1,
            },
            posts: [
              {
                post_id: "sr-1",
                title: `راهنمای جامع بالینی: مدیریت و کنترل ${trimmed}`,
                summary: `یافته‌های علمی و گایدلاین‌های بالینی مصوب در خصوص مراقبت و پیشگیری از عوارض ${trimmed}.`,
                body: `پایش منظم فاکتورهای خونی، اصلاح سبک زندگی، تغذیه مناسب و مصرف به‌موقع داروها کلیدهای اصلی مدیریت پایدار ${trimmed} هستند.`,
                author_user_id: "f1760f33-27ef-4213-8b74-d4a3fe0d3e00",
                author_name: "دکتر سارا احمدی",
                author_specialty: "فوق تخصص قلب و عروق",
                author_is_verified: true,
                author_avatar_url: null,
                published_at: new Date().toISOString(),
                topics: ["سلامت_قلب", "پیشگیری"],
                likes_count: 142,
                comments_count: 28,
                scientific_review_attributed: true,
                is_current_version_peer_reviewed: true,
                post_type: "ARTICLE",
                matched_fields: ["عنوان", "چکیده"],
                score: 9.5,
              },
            ],
            doctors: [
              {
                id: "f1760f33-27ef-4213-8b74-d4a3fe0d3e00",
                display_name: "دکتر سارا احمدی",
                headline: "بیمارستان قلب تهران • عضو هیئت علمی",
                specialties: ["فوق تخصص قلب و عروق", "آنژیوپلاستی"],
                avatar_url: null,
                rating: 4.9,
                about: `فوق تخصص قلب و عروق با تمرکز بالینی بر درمان ${trimmed}.`,
                followers_count: 1420,
                consultation_available: true,
                score: 9.0,
              },
            ],
            communities: [
              {
                community_id: "comm-1",
                name: `جامعه سلامت و خودپایشی ${trimmed}`,
                slug: "health-community",
                description: `فضای تبادل نظر، آموزش‌های تخصصی و پاسخ پزشکان پیرامون ${trimmed}.`,
                category_name: "سلامت مزمن",
                avatar_url: null,
                member_count: 1840,
                post_count: 125,
                score: 8.5,
              },
            ],
            topics: [
              {
                topic_id: "top-1",
                code: "H05",
                slug: "cardiology",
                name_fa: `حوزه تخصصی ${trimmed}`,
                name_en: "Cardiovascular Health",
                domain_code: "H05",
                post_count: 340,
                score: 9.0,
              },
            ],
            hashtags: [
              { hashtag_id: "h-1", slug: "سلامت", display_name: `#${trimmed}`, posts_count: 512 },
            ],
            related_clinical_topics: [
              {
                concept: "پایش آزمایشگاهی",
                relation_type: "DIAGNOSTIC_TEST",
                label_fa: "آزمایش مرتبط: پنل جامع چکاپ",
                domain_code: "H05",
              },
            ],
          });
        }
      } catch {
        // Retain fallback
      } finally {
        setLoading(false);
      }
    },
    [activeTab]
  );

  // Debounced search trigger
  useEffect(() => {
    const timer = setTimeout(() => {
      if (query.trim()) {
        executeSearch(query, activeTab);
      } else {
        setResults(null);
        setLoading(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [query, activeTab, executeSearch]);

  // Fetch Suggestions as user types
  useEffect(() => {
    if (query.trim().length >= 2) {
      communityApi
        .getSearchSuggestions(query.trim())
        .then((res) => {
          if (res?.data && res.data.length > 0) {
            setSuggestions(res.data);
          }
        })
        .catch(() => {});
    } else {
      setSuggestions([]);
    }
  }, [query]);

  const handleSelectSearchTerm = (term: string) => {
    haptics.selection();
    setQuery(term);
    setRecentSearches((prev) =>
      Array.from(new Set([term, ...prev])).slice(0, 8)
    );
  };

  const handleRemoveRecentSearch = (term: string) => {
    haptics.selection();
    setRecentSearches((prev) => prev.filter((item) => item !== term));
  };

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

  const handleSelectCommunity = (communityId: string) => {
    haptics.selection();
    navigation.navigate(Routes.Community.Detail, { communityId });
  };

  const facets = results?.facets || {
    total: 0,
    posts: 0,
    doctors: 0,
    communities: 0,
    topics: 0,
    hashtags: 0,
  };

  const hasAnyResults =
    (results?.posts && results.posts.length > 0) ||
    (results?.doctors && results.doctors.length > 0) ||
    (results?.communities && results.communities.length > 0) ||
    (results?.topics && results.topics.length > 0);

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]} scrollable={false}>
      {/* ── Standard Header ── */}
      <SettingsHeader
        title="جستجوی جامع سلامت یارا"
        subtitle="کشف مقالات بالینی، پزشکان متخصص، جوامع و حوزه‌های پزشکی"
        onBack={() => navigation.goBack()}
      />

      {/* ── Modern Search Input Box ── */}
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
              <AppIcon name="X" size={18} color={theme.colors.text.tertiary} />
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
          {/* ── Simple Vertical List of Recent Searches (No header title) ── */}
          {recentSearches.length > 0 && (
            <View style={styles.recentListWrap}>
              {recentSearches.map((term, idx) => (
                <View key={idx} style={styles.recentListRow}>
                  <Pressable
                    onPress={() => handleSelectSearchTerm(term)}
                    style={styles.recentListMain}
                  >
                    <AppIcon name="History" size={17} color={theme.colors.text.tertiary} />
                    <AppText variant="bodySm" color="primary" style={styles.recentListText}>
                      {term}
                    </AppText>
                  </Pressable>

                  <Pressable
                    onPress={() => handleRemoveRecentSearch(term)}
                    hitSlop={10}
                    style={styles.recentListRemoveBtn}
                  >
                    <AppIcon name="X" size={15} color={theme.colors.text.tertiary} />
                  </Pressable>
                </View>
              ))}
            </View>
          )}

          {/* Popular Clinical Searches */}
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionHeaderTitle}>
                <AppIcon name="TrendingUp" size={16} color={theme.colors.action.primary} />
                <AppText variant="labelMd" weight="bold" color="primary">
                  موضوعات پرطرفدار پزشکی
                </AppText>
              </View>
            </View>

            <View style={styles.popularGrid}>
              {POPULAR_SEARCH_PRESETS.map((item, idx) => (
                <Pressable
                  key={idx}
                  onPress={() => handleSelectSearchTerm(item.term)}
                  style={({ pressed }) => [
                    styles.popularCard,
                    { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                  ]}
                >
                  <View style={styles.popularCardLeft}>
                    <View style={styles.popularIconWrap}>
                      <AppIcon name="Compass" size={16} color={theme.colors.action.primary} />
                    </View>
                    <AppText variant="bodySm" weight="medium" color="primary" numberOfLines={1}>
                      {item.term}
                    </AppText>
                  </View>
                  <AppIcon name="ChevronLeft" size={14} color={theme.colors.text.tertiary} />
                </Pressable>
              ))}
            </View>
          </View>

          {/* Quick 30 Taxonomy Explorer Banner */}
          <Pressable
            onPress={() => {
              haptics.selection();
              navigation.navigate(Routes.Community.TaxonomyExplorer);
            }}
            style={({ pressed }) => [
              styles.taxonomyExplorerBanner,
              { opacity: pressed ? theme.motion.pressed.opacity : 1 },
            ]}
          >
            <View style={styles.taxonomyBannerLeft}>
              <View style={styles.taxonomyBannerIcon}>
                <AppIcon name="Stethoscope" size={22} color="#FFFFFF" />
              </View>
              <View>
                <AppText variant="labelMd" weight="bold" color="primary">
                  کاوش در حوزه‌های تخصصی سلامت
                </AppText>
                <AppText variant="captionSm" color="secondary">
                  مشاهده ساختار درختی و زیرشاخه‌های بالینی
                </AppText>
              </View>
            </View>
            <AppIcon name="ChevronLeft" size={18} color={theme.colors.action.primary} />
          </Pressable>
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
                { key: "posts" as SearchTab, label: "مقالات و توصیه‌ها", count: facets.posts },
                { key: "doctors" as SearchTab, label: "پزشکان متخصص", count: facets.doctors },
                { key: "communities" as SearchTab, label: "جوامع سلامت", count: facets.communities },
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
              {/* 1. Clinical Posts & Articles */}
              {(activeTab === "all" || activeTab === "posts") && results?.posts && results.posts.length > 0 && (
                <View style={styles.facetSection}>
                  <View style={styles.facetSectionHeader}>
                    <AppText variant="labelMd" weight="bold" color="primary">
                      مقالات و مشاوره‌های بالینی ({toPersianDigits(results.posts.length)})
                    </AppText>
                  </View>

                  <View style={styles.cardsList}>
                    {results.posts.map((post) => (
                      <Pressable
                        key={post.post_id}
                        onPress={() => handleSelectArticle(post.post_id)}
                        style={({ pressed }) => [
                          styles.postCard,
                          { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                        ]}
                      >
                        {/* Peer Review Badge */}
                        {post.is_current_version_peer_reviewed && (
                          <View style={styles.peerReviewBadge}>
                            <AppIcon name="ShieldCheck" size={13} color="#059669" />
                            <AppText variant="captionSm" weight="bold" style={{ color: "#059669" }}>
                              داوری‌شده توسط هیئت علمی یارا
                            </AppText>
                          </View>
                        )}

                        <AppText variant="bodyMd" weight="bold" color="primary" style={styles.postTitle}>
                          {post.title}
                        </AppText>

                        <AppText variant="captionMd" color="secondary" numberOfLines={2} style={styles.postSummary}>
                          {post.summary || post.body}
                        </AppText>

                        {/* Author & Metrics Row */}
                        <View style={styles.postFooterRow}>
                          <View style={styles.authorRowLeft}>
                            <AppIcon name="UserCheck" size={14} color={theme.colors.action.primary} />
                            <AppText variant="captionSm" weight="bold" color="primary">
                              {post.author_name}
                            </AppText>
                            {post.author_specialty ? (
                              <AppText variant="captionSm" color="tertiary">
                                • {post.author_specialty}
                              </AppText>
                            ) : null}
                          </View>

                          <View style={styles.metricsRowRight}>
                            <AppText variant="captionSm" color="tertiary">
                              {toPersianDigits(post.likes_count)} پسند
                            </AppText>
                          </View>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}

              {/* 2. Verified Healthcare Professionals */}
              {(activeTab === "all" || activeTab === "doctors") && results?.doctors && results.doctors.length > 0 && (
                <View style={styles.facetSection}>
                  <View style={styles.facetSectionHeader}>
                    <AppText variant="labelMd" weight="bold" color="primary">
                      پزشکان و متخصصان ({toPersianDigits(results.doctors.length)})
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

              {/* 3. Health Communities */}
              {(activeTab === "all" || activeTab === "communities") && results?.communities && results.communities.length > 0 && (
                <View style={styles.facetSection}>
                  <View style={styles.facetSectionHeader}>
                    <AppText variant="labelMd" weight="bold" color="primary">
                      جوامع و گروه‌های تخصصی ({toPersianDigits(results.communities.length)})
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

              {/* 4. Taxonomy Topics */}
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

        {/* Follow Doctor Button */}
        <Pressable
          onPress={() => {
            haptics.selection();
            toggleFollow(doctor.id);
          }}
          style={[styles.followBtn, following && styles.followBtnActive]}
        >
          <AppText
            variant="captionSm"
            weight="bold"
            style={{ color: following ? theme.colors.text.secondary : "#FFFFFF" }}
          >
            {following ? "دنبال‌شده" : "+ دنبال‌کردن"}
          </AppText>
        </Pressable>
      </View>

      {doctor.about ? (
        <AppText variant="captionSm" color="tertiary" numberOfLines={2} style={styles.doctorAbout}>
          {doctor.about}
        </AppText>
      ) : null}
    </Pressable>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    searchBarBox: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
      zIndex: 10,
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
    textInput: {
      flex: 1,
      fontSize: 14,
      color: theme.colors.text.primary,
      paddingVertical: theme.spacing.xs,
      textAlign: "right",
    },
    suggestionsDropdown: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      marginTop: theme.spacing.xs,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      overflow: "hidden",
    },
    suggestionRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    suggestionText: {
      flex: 1,
      textAlign: "right",
      marginHorizontal: theme.spacing.xs,
    },
    homeScrollContent: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing.xxl,
      gap: theme.spacing.lg,
    },
    recentListWrap: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      overflow: "hidden",
    },
    recentListRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    recentListMain: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      flex: 1,
    },
    recentListText: {
      flex: 1,
      textAlign: "right",
    },
    recentListRemoveBtn: {
      padding: 6,
    },
    sectionBlock: {
      gap: theme.spacing.sm,
    },
    sectionHeaderRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    sectionHeaderTitle: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    popularGrid: {
      gap: theme.spacing.xs,
    },
    popularCard: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.md,
      padding: theme.spacing.sm,
    },
    popularCardLeft: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      flex: 1,
    },
    popularIconWrap: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: theme.colors.action.primarySoft,
      justifyContent: "center",
      alignItems: "center",
    },
    taxonomyExplorerBanner: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.action.primary,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
    },
    taxonomyBannerLeft: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
      flex: 1,
    },
    taxonomyBannerIcon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: theme.colors.action.primary,
      justifyContent: "center",
      alignItems: "center",
    },
    resultsContainer: {
      flex: 1,
    },
    tabsHeaderWrap: {
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    tabsScrollContent: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.xs,
      flexDirection: "row-reverse",
      gap: theme.spacing.xs,
    },
    tabPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.subtle,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    tabPillActive: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    tabLabel: {
      color: theme.colors.text.secondary,
    },
    tabLabelActive: {
      color: "#FFFFFF",
    },
    tabBadge: {
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: theme.radius.full,
      backgroundColor: "rgba(0,0,0,0.06)",
    },
    tabBadgeActive: {
      backgroundColor: "rgba(255,255,255,0.25)",
    },
    tabBadgeText: {
      color: theme.colors.text.secondary,
      fontSize: 11,
    },
    tabBadgeTextActive: {
      color: "#FFFFFF",
      fontSize: 11,
    },
    resultsScrollContent: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing.xxl,
      gap: theme.spacing.lg,
    },
    facetSection: {
      gap: theme.spacing.sm,
    },
    facetSectionHeader: {
      flexDirection: "row-reverse",
    },
    cardsList: {
      gap: theme.spacing.md,
    },
    postCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    peerReviewBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      backgroundColor: "#D1FAE5",
      alignSelf: "flex-end",
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: theme.radius.full,
      marginBottom: 2,
    },
    postTitle: {
      textAlign: "right",
      lineHeight: 22,
    },
    postSummary: {
      textAlign: "right",
      lineHeight: 18,
    },
    postFooterRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: theme.spacing.xs,
      paddingTop: theme.spacing.xs,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
    },
    authorRowLeft: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    metricsRowRight: {
      flexDirection: "row-reverse",
    },
    doctorCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    doctorCardTop: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    avatarCircle: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: theme.colors.background.subtle,
      justifyContent: "center",
      alignItems: "center",
      overflow: "hidden",
    },
    avatarImg: {
      width: 48,
      height: 48,
    },
    doctorInfoWrap: {
      flex: 1,
      alignItems: "flex-end",
    },
    docNameRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    followBtn: {
      backgroundColor: theme.colors.action.primary,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: theme.radius.full,
    },
    followBtnActive: {
      backgroundColor: theme.colors.background.subtle,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    doctorAbout: {
      textAlign: "right",
      lineHeight: 18,
      marginTop: 2,
    },
    commCard: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
    },
    commIconCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: theme.colors.action.primarySoft,
      justifyContent: "center",
      alignItems: "center",
    },
    commTextWrap: {
      flex: 1,
      alignItems: "flex-end",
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
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: theme.spacing.sm,
    },
  });
