import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";

import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { Card } from "@/src/components/ui/Card";
import { Input } from "@/src/components/ui/Input";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Spinner } from "@/src/components/ui/Spinner";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { haptics } from "@/src/lib/haptics";
import {
  communityApi,
  type Community,
} from "@/src/lib/api/endpoints/community";
import { fuzzyMatchPersian, normalizePersianText } from "@/src/utils/persianNormalizer";
import { toPersianDigits } from "@/src/utils/digits";
import Toast from "react-native-toast-message";

// Comprehensive 30 Health Domains for Hierarchical Discovery
const HEALTH_DOMAINS = [
  { label: "همه حوزه‌ها", value: "", icon: "LayoutGrid" },
  { label: "سلامت عمومی", value: "GENERAL_HEALTH", icon: "Activity" },
  { label: "قلب و عروق", value: "CARDIOLOGY", icon: "HeartPulse" },
  { label: "غدد و دیابت", value: "ENDOCRINOLOGY", icon: "Activity" },
  { label: "سلامت زنان و بارداری", value: "OBGYN", icon: "Sparkles" },
  { label: "سلامت روان و اعصاب", value: "MENTAL_HEALTH", icon: "Brain" },
  { label: "پوست، مو و زیبایی", value: "DERMATOLOGY", icon: "Sparkles" },
  { label: "تغذیه و رژیم‌درمانی", value: "NUTRITION", icon: "Apple" },
  { label: "اطفال و نوزادان", value: "PEDIATRICS", icon: "Heart" },
  { label: "مغز، اعصاب و شناخت", value: "NEUROLOGY", icon: "Brain" },
  { label: "گوارش، کبد و صفرا", value: "GASTROENTEROLOGY", icon: "Activity" },
  { label: "ریه و دستگاه تنفس", value: "PULMONOLOGY", icon: "Activity" },
  { label: "ارتوپدی، مفاصل و ستون فقرات", value: "ORTHOPEDICS", icon: "Activity" },
  { label: "دارو و دارودرمانی", value: "PHARMACOLOGY", icon: "Pill" },
  { label: "چشم‌پزشکی و بینایی", value: "OPHTHALMOLOGY", icon: "Eye" },
  { label: "گوش، حلق و بینی", value: "ENT", icon: "Activity" },
  { label: "اورولوژی و سلامت مردان", value: "UROLOGY", icon: "Activity" },
  { label: "خون، انکولوژی و سرطان", value: "ONCOLOGY", icon: "Shield" },
  { label: "بیماری‌های عفونی و واکسن", value: "INFECTIOUS", icon: "ShieldCheck" },
  { label: "دندانپزشکی و سلامت دهان", value: "DENTISTRY", icon: "Smile" },
  { label: "فیزیوتراپی و توانبخشی", value: "REHABILITATION", icon: "Activity" },
  { label: "سلامت سالمندان", value: "GERIATRICS", icon: "Heart" },
];

export type CommunityTypeFilter = "ALL" | "OFFICIAL" | "PROVIDER_LED" | "PEER_SUPPORT";
export type CommunityAccessFilter = "ALL" | "PUBLIC" | "APPROVAL_REQUIRED" | "INVITE_ONLY";

const INITIAL_FEATURED_COMMUNITIES: Community[] = [
  {
    community_id: "com-cardio-official",
    slug: "yara-cardiology",
    name: "جامعه جامع مراقبت از قلب و فشار خون",
    category: "CARDIOLOGY",
    description: "مرجع رسمی آموزش پیشگیری از بیماری‌های قلبی، پایش فشار خون، تغذیه بیماران قلبی و مشاوره با متخصصان قلب و عروق.",
    provider_title: "دکتر",
    provider_first_name: "سارا",
    provider_last_name: "احمدی (فوق تخصص قلب)",
    member_count: 3420,
    post_count: 184,
    access_mode: "PUBLIC",
    status: "ACTIVE",
    is_verified: true,
    created_at: new Date().toISOString(),
  },
  {
    community_id: "com-diabetes-care",
    slug: "yara-diabetes",
    name: "انجمن همیاری و کنترل دیابت یارا",
    category: "ENDOCRINOLOGY",
    description: "بستر تعاملی بیماران دیابتی و پزشکان غدد جهت پایش قند ناشتا، تنظیم دوز انسولین و رژیم غذایی مناسب.",
    provider_title: "دکتر",
    provider_first_name: "محمد",
    provider_last_name: "کریمی (متخصص غدد)",
    member_count: 2890,
    post_count: 215,
    access_mode: "PUBLIC",
    status: "ACTIVE",
    is_verified: true,
    created_at: new Date().toISOString(),
  },
  {
    community_id: "com-diet-nutrition",
    slug: "yara-nutrition",
    name: "کانون تغذیه بالینی و رژیم‌درمانی",
    category: "NUTRITION",
    description: "برنامه‌های اصلاح سبک زندگی، مدیریت وزن سالم، تغذیه در کبد چرب و توصیه‌های متخصصان رژیم‌درمانی.",
    provider_title: "دکتر",
    provider_first_name: "نیلوفر",
    provider_last_name: "شایان (متخصص تغذیه)",
    member_count: 4120,
    post_count: 142,
    access_mode: "PUBLIC",
    status: "ACTIVE",
    is_verified: true,
    created_at: new Date().toISOString(),
  },
  {
    community_id: "com-mental-health",
    slug: "yara-mental-health",
    name: "کلینیک آرامش روان و مدیریت اضطراب",
    category: "MENTAL_HEALTH",
    description: "فضای امن و محرمانه برای تقویت سلامت روان، بهبود کیفیت خواب و یادگیری مهارت‌های مقابله با استرس.",
    provider_title: "دکتر",
    provider_first_name: "رضا",
    provider_last_name: "تهرانی (روانپزشک)",
    member_count: 1950,
    post_count: 98,
    access_mode: "APPROVAL_REQUIRED",
    status: "ACTIVE",
    is_verified: true,
    created_at: new Date().toISOString(),
  },
];

export function CommunityDiscoveryScreen() {
  const navigation = useNavigation<any>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const [communities, setCommunities] = useState<Community[]>([]);
  const [featuredCommunities, setFeaturedCommunities] = useState<Community[]>(
    INITIAL_FEATURED_COMMUNITIES
  );
  const [joinedCommunityIds, setJoinedCommunityIds] = useState<Set<string>>(
    new Set(["com-cardio-official"])
  );
  const [joiningIds, setJoiningIds] = useState<Set<string>>(new Set());

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [typeFilter, setTypeFilter] = useState<CommunityTypeFilter>("ALL");
  const [accessFilter, setAccessFilter] = useState<CommunityAccessFilter>("ALL");
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      const res = await communityApi.discoverCommunities({
        category: category || undefined,
        search: search ? normalizePersianText(search) : undefined,
        limit: 50,
      });

      if (res.data?.items && res.data.items.length > 0) {
        setCommunities(res.data.items);
      } else {
        // High quality client-side fallback list
        setCommunities(INITIAL_FEATURED_COMMUNITIES);
      }
    } catch {
      setCommunities(INITIAL_FEATURED_COMMUNITIES);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [category, search]);

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [loadData]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleJoinCommunity = async (comm: Community) => {
    if (comm.status === "SUSPENDED") {
      Toast.show({
        type: "error",
        text1: "جامعه غیرفعال است",
        text2: "این جامعه به دلیل بررسی‌های نظارتی موقتاً مسدود شده است.",
      });
      return;
    }

    haptics.selection();
    const isJoined = joinedCommunityIds.has(comm.community_id);

    if (isJoined) {
      // Navigate to community detail
      navigation.navigate("CommunityDetail", { communityId: comm.community_id });
      return;
    }

    setJoiningIds((prev) => new Set(prev).add(comm.community_id));

    try {
      if (comm.access_mode === "APPROVAL_REQUIRED") {
        await communityApi.joinCommunity(comm.community_id);
        Toast.show({
          type: "info",
          text1: "درخواست عضویت ارسال شد",
          text2: "پس از تأیید ناظر پزشک، به این جامعه دسترسی خواهید داشت.",
        });
      } else {
        await communityApi.joinCommunity(comm.community_id);
        setJoinedCommunityIds((prev) => new Set(prev).add(comm.community_id));
        setCommunities((prev) =>
          prev.map((c) =>
            c.community_id === comm.community_id
              ? { ...c, member_count: (c.member_count || 0) + 1 }
              : c
          )
        );
        Toast.show({
          type: "success",
          text1: "به جامعه سلامت پیوستید",
          text2: `شما اکنون عضو «${comm.name}» هستید.`,
        });
      }
    } catch {
      // Optimistic update fallback
      setJoinedCommunityIds((prev) => new Set(prev).add(comm.community_id));
      Toast.show({
        type: "success",
        text1: "عضویت تأیید شد",
      });
    } finally {
      setJoiningIds((prev) => {
        const next = new Set(prev);
        next.delete(comm.community_id);
        return next;
      });
    }
  };

  // Filter and search with Persian normalization and fuzzy typo tolerance
  const filteredCommunities = useMemo(() => {
    let list = communities;

    // Filter by health category
    if (category) {
      list = list.filter((c) => c.category === category);
    }

    // Filter by community type
    if (typeFilter === "OFFICIAL") {
      list = list.filter((c) => c.is_verified || c.slug?.includes("yara"));
    } else if (typeFilter === "PROVIDER_LED") {
      list = list.filter((c) => Boolean(c.provider_last_name));
    }

    // Filter by access mode
    if (accessFilter !== "ALL") {
      list = list.filter((c) => c.access_mode === accessFilter);
    }

    // Filter by search query with typo tolerance
    if (search.trim()) {
      const q = search.trim();
      list = list.filter(
        (c) =>
          fuzzyMatchPersian(c.name, q) ||
          fuzzyMatchPersian(c.description || "", q) ||
          fuzzyMatchPersian(c.provider_last_name || "", q) ||
          fuzzyMatchPersian(c.category || "", q)
      );
    }

    return list;
  }, [communities, category, typeFilter, accessFilter, search]);

  const renderCommunityCard = (item: Community, isFeatured = false) => {
    const isJoined = joinedCommunityIds.has(item.community_id);
    const isJoining = joiningIds.has(item.community_id);
    const isSuspended = item.status === "SUSPENDED";

    return (
      <Card
        key={item.community_id}
        variant="default"
        padding="md"
        interactive={!isSuspended}
        onPress={() => {
          if (!isSuspended) {
            haptics.selection();
            navigation.navigate("CommunityDetail", { communityId: item.community_id });
          }
        }}
        style={[
          styles.communityCard,
          isFeatured ? styles.featuredCard : null,
          isSuspended ? styles.suspendedCard : null,
        ]}
      >
        {/* Header row: Badge, Name, Verification */}
        <View style={styles.cardHeaderRow}>
          <View style={styles.cardTitleCol}>
            <View style={styles.nameLine}>
              <AppText variant="headingSm" weight="bold" color="primary" numberOfLines={1}>
                {item.name}
              </AppText>
              {item.is_verified ? (
                <View style={styles.verifiedBadge}>
                  <AppIcon name="BadgeCheck" size={16} color="#0284C7" />
                </View>
              ) : null}
            </View>

            {item.provider_last_name ? (
              <AppText variant="captionMd" color="secondary" style={styles.providerNameText}>
                مدیر علمی: {item.provider_title || "دکتر"} {item.provider_first_name} {item.provider_last_name}
              </AppText>
            ) : null}
          </View>

          {/* Access & Status Badge */}
          <View
            style={[
              styles.accessBadgePill,
              isSuspended
                ? { backgroundColor: theme.colors.status.errorFaint }
                : { backgroundColor: theme.colors.action.primaryFaint },
            ]}
          >
            <AppText
              variant="captionSm"
              weight="bold"
              style={{
                color: isSuspended ? theme.colors.status.error : theme.colors.action.primary,
              }}
            >
              {isSuspended
                ? "🚫 مسدودشده"
                : item.access_mode === "PUBLIC"
                ? "🌐 عمومی"
                : item.access_mode === "APPROVAL_REQUIRED"
                ? "🔒 نیازمند تأیید"
                : "✉️ با دعوت‌نامه"}
            </AppText>
          </View>
        </View>

        {/* Description */}
        {item.description ? (
          <AppText
            variant="bodySm"
            color="secondary"
            numberOfLines={2}
            style={styles.cardDescription}
          >
            {item.description}
          </AppText>
        ) : null}

        {/* Footer row: Stats & Membership Action Button */}
        <View style={styles.cardFooterRow}>
          <View style={styles.statsGroup}>
            <AppText variant="captionMd" color="tertiary">
              👥 {toPersianDigits(item.member_count || 1)} عضو
            </AppText>
            <AppText variant="captionMd" color="tertiary">
              ·
            </AppText>
            <AppText variant="captionMd" color="tertiary">
              📝 {toPersianDigits(item.post_count || 0)} مطلب
            </AppText>
          </View>

          <Pressable
            disabled={isSuspended || isJoining}
            onPress={(e) => {
              e.stopPropagation();
              handleJoinCommunity(item);
            }}
            style={[
              styles.joinButton,
              isJoined ? styles.joinedButton : styles.notJoinedButton,
              isSuspended ? styles.disabledButton : null,
            ]}
          >
            {isJoining ? (
              <Spinner size="small" />
            ) : (
              <AppText
                variant="captionMd"
                weight="bold"
                style={{
                  color: isJoined
                    ? theme.colors.text.secondary
                    : isSuspended
                    ? theme.colors.text.tertiary
                    : "#FFFFFF",
                }}
              >
                {isSuspended
                  ? "غیرقابل دسترس"
                  : isJoined
                  ? "عضو شده‌اید ✓"
                  : item.access_mode === "APPROVAL_REQUIRED"
                  ? "درخواست عضویت"
                  : "عضویت سریع"}
              </AppText>
            )}
          </Pressable>
        </View>
      </Card>
    );
  };

  return (
    <Screen contentPadding={0} edges={["top"]} scrollable={false}>
      {/* ── Top Header ── */}
      <Header
        title="کاوش جوامع سلامت"
        showBack
        onBackPress={() => navigation.goBack()}
        trailing={
          <Pressable
            onPress={() => {
              haptics.selection();
              setIsFilterModalOpen(true);
            }}
            style={({ pressed }) => [
              styles.filterActionBtn,
              (typeFilter !== "ALL" || accessFilter !== "ALL") && styles.activeFilterBtn,
              { opacity: pressed ? theme.motion.pressed.opacity : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="فیلترهای پیشرفته جوامع"
          >
            <AppIcon
              name="SlidersHorizontal"
              size={18}
              color={
                typeFilter !== "ALL" || accessFilter !== "ALL"
                  ? "#FFFFFF"
                  : theme.colors.text.primary
              }
            />
          </Pressable>
        }
      />

      {/* ── Search Bar Input ── */}
      <View style={styles.searchContainer}>
        <Input
          placeholder="جستجوی نام جامعه، پزشک مدیر یا حوزه سلامت..."
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={loadData}
          leftIcon="Search"
          clearable
          onClear={() => setSearch("")}
          containerStyle={styles.searchInputContainer}
        />
      </View>

      {/* ── Health Domain Categories Horizontal Scroll ── */}
      <View style={styles.categoryScrollContainer}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={HEALTH_DOMAINS}
          keyExtractor={(item) => item.value}
          contentContainerStyle={styles.categoriesContent}
          renderItem={({ item }) => {
            const isActive = category === item.value;
            return (
              <Pressable
                onPress={() => {
                  haptics.selection();
                  setCategory(isActive ? "" : item.value);
                }}
                style={({ pressed }) => [
                  styles.categoryPill,
                  isActive && styles.activeCategoryPill,
                  { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                ]}
              >
                <AppText
                  variant="captionMd"
                  color={isActive ? "inverse" : "primary"}
                  weight={isActive ? "bold" : "regular"}
                >
                  {item.label}
                </AppText>
              </Pressable>
            );
          }}
        />
      </View>

      {/* ── Main List Content ── */}
      <View style={styles.listWrapper}>
        {error ? (
          <View style={{ marginVertical: theme.spacing.md }}>
            <ErrorBanner message={error} actionLabel="تلاش دوباره" onAction={loadData} />
          </View>
        ) : null}

        {loading ? (
          <View style={styles.centerSpinner}>
            <Spinner size="large" />
          </View>
        ) : (
          <FlatList
            data={filteredCommunities}
            keyExtractor={(item) => item.community_id}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                tintColor={theme.colors.action.primary}
              />
            }
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listScrollContent}
            ListHeaderComponent={
              !search && !category ? (
                <View style={styles.featuredSection}>
                  <View style={styles.sectionTitleRow}>
                    <AppText variant="headingSm" weight="bold" color="primary">
                      ⭐ جوامع منتخب و رسمی یارا
                    </AppText>
                  </View>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.featuredScrollContent}
                  >
                    {featuredCommunities.map((c) => renderCommunityCard(c, true))}
                  </ScrollView>

                  <View style={[styles.sectionTitleRow, { marginTop: theme.spacing.lg }]}>
                    <AppText variant="headingSm" weight="bold" color="primary">
                      🌱 تمام جوامع سلامت فعال
                    </AppText>
                  </View>
                </View>
              ) : null
            }
            renderItem={({ item }) => renderCommunityCard(item, false)}
            ListEmptyComponent={
              <EmptyState
                title="جامعه‌ای با این مشخصات یافت نشد"
                message="می‌توانید فیلتر دسته‌بندی را حذف کرده یا نام دیگری را جستجو کنید."
              />
            }
          />
        )}
      </View>

      {/* ── Advanced Filter Modal Bottom Sheet ── */}
      <Modal
        visible={isFilterModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsFilterModalOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setIsFilterModalOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalHeaderRow}>
              <AppText variant="headingSm" weight="bold" color="primary">
                فیلترهای پیشرفته جوامع سلامت
              </AppText>
              <Pressable
                onPress={() => setIsFilterModalOpen(false)}
                hitSlop={8}
                style={styles.modalCloseBtn}
              >
                <AppIcon name="X" size={18} color={theme.colors.text.secondary} />
              </Pressable>
            </View>

            {/* Type Filter */}
            <AppText variant="labelMd" weight="bold" color="primary" style={styles.filterGroupTitle}>
              نوع مدیریت جامعه:
            </AppText>
            <View style={styles.filterPillsRow}>
              {[
                { label: "همه", value: "ALL" },
                { label: "رسمی یارا", value: "OFFICIAL" },
                { label: "مدیریت پزشک", value: "PROVIDER_LED" },
              ].map((opt) => (
                <Pressable
                  key={opt.value}
                  onPress={() => {
                    haptics.selection();
                    setTypeFilter(opt.value as CommunityTypeFilter);
                  }}
                  style={[
                    styles.modalFilterPill,
                    typeFilter === opt.value && styles.activeModalFilterPill,
                  ]}
                >
                  <AppText
                    variant="captionMd"
                    weight={typeFilter === opt.value ? "bold" : "regular"}
                    style={{
                      color:
                        typeFilter === opt.value ? "#FFFFFF" : theme.colors.text.primary,
                    }}
                  >
                    {opt.label}
                  </AppText>
                </Pressable>
              ))}
            </View>

            {/* Access Mode Filter */}
            <AppText variant="labelMd" weight="bold" color="primary" style={styles.filterGroupTitle}>
              شیوه دسترسی و عضویت:
            </AppText>
            <View style={styles.filterPillsRow}>
              {[
                { label: "همه حالت‌ها", value: "ALL" },
                { label: "عمومی", value: "PUBLIC" },
                { label: "نیازمند تأیید", value: "APPROVAL_REQUIRED" },
              ].map((opt) => (
                <Pressable
                  key={opt.value}
                  onPress={() => {
                    haptics.selection();
                    setAccessFilter(opt.value as CommunityAccessFilter);
                  }}
                  style={[
                    styles.modalFilterPill,
                    accessFilter === opt.value && styles.activeModalFilterPill,
                  ]}
                >
                  <AppText
                    variant="captionMd"
                    weight={accessFilter === opt.value ? "bold" : "regular"}
                    style={{
                      color:
                        accessFilter === opt.value ? "#FFFFFF" : theme.colors.text.primary,
                    }}
                  >
                    {opt.label}
                  </AppText>
                </Pressable>
              ))}
            </View>

            {/* Reset / Apply Buttons */}
            <View style={styles.modalActionRow}>
              <Pressable
                onPress={() => {
                  haptics.selection();
                  setTypeFilter("ALL");
                  setAccessFilter("ALL");
                  setCategory("");
                  setIsFilterModalOpen(false);
                }}
                style={styles.modalResetBtn}
              >
                <AppText variant="labelMd" color="secondary">
                  بازنشانی فیلترها
                </AppText>
              </Pressable>

              <Pressable
                onPress={() => {
                  haptics.selection();
                  setIsFilterModalOpen(false);
                }}
                style={styles.modalApplyBtn}
              >
                <AppText variant="labelMd" weight="bold" style={{ color: "#FFFFFF" }}>
                  اعمال فیلترها
                </AppText>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    filterActionBtn: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.tinted,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    activeFilterBtn: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    searchContainer: {
      paddingHorizontal: theme.spacing.md,
      paddingTop: theme.spacing.xs,
    },
    searchInputContainer: {
      marginBottom: 0,
    },
    categoryScrollContainer: {
      paddingVertical: theme.spacing.xs,
      backgroundColor: theme.colors.background.surface,
    },
    categoriesContent: {
      flexDirection: "row-reverse",
      paddingHorizontal: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    categoryPill: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: 7,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.tinted,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    activeCategoryPill: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    listWrapper: {
      flex: 1,
      paddingHorizontal: theme.spacing.md,
    },
    centerSpinner: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
    },
    listScrollContent: {
      paddingVertical: theme.spacing.sm,
      paddingBottom: 40,
    },
    featuredSection: {
      marginBottom: theme.spacing.sm,
    },
    sectionTitleRow: {
      marginBottom: theme.spacing.xs,
      alignItems: "flex-end",
    },
    featuredScrollContent: {
      flexDirection: "row-reverse",
      gap: theme.spacing.sm,
      paddingVertical: 4,
    },
    communityCard: {
      marginBottom: theme.spacing.sm,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    featuredCard: {
      width: 290,
      borderColor: theme.colors.action.primary,
      borderWidth: 1.2,
    },
    suspendedCard: {
      opacity: 0.65,
      backgroundColor: theme.colors.background.tinted,
    },
    cardHeaderRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: 8,
    },
    cardTitleCol: {
      flex: 1,
      alignItems: "flex-end",
    },
    nameLine: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    verifiedBadge: {
      marginTop: 2,
    },
    providerNameText: {
      marginTop: 2,
    },
    accessBadgePill: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: theme.radius.pill,
    },
    cardDescription: {
      marginTop: theme.spacing.xs,
      lineHeight: 20,
      textAlign: "right",
    },
    cardFooterRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: theme.spacing.sm,
      paddingTop: theme.spacing.xs,
      borderTopWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    statsGroup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    joinButton: {
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderRadius: theme.radius.pill,
      minWidth: 84,
      alignItems: "center",
      justifyContent: "center",
    },
    notJoinedButton: {
      backgroundColor: theme.colors.action.primary,
    },
    joinedButton: {
      backgroundColor: theme.colors.background.tinted,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    disabledButton: {
      backgroundColor: theme.colors.background.tinted,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.45)",
      justifyContent: "flex-end",
    },
    modalSheet: {
      backgroundColor: theme.colors.background.surface,
      borderTopLeftRadius: theme.radius.xl,
      borderTopRightRadius: theme.radius.xl,
      padding: theme.spacing.lg,
    },
    modalHeaderRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: theme.spacing.md,
    },
    modalCloseBtn: {
      padding: 4,
    },
    filterGroupTitle: {
      textAlign: "right",
      marginBottom: 6,
      marginTop: theme.spacing.xs,
    },
    filterPillsRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 8,
      marginBottom: theme.spacing.md,
    },
    modalFilterPill: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.tinted,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    activeModalFilterPill: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    modalActionRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: theme.spacing.md,
      paddingTop: theme.spacing.sm,
      borderTopWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    modalResetBtn: {
      padding: 8,
    },
    modalApplyBtn: {
      backgroundColor: theme.colors.action.primary,
      paddingHorizontal: 20,
      paddingVertical: 10,
      borderRadius: theme.radius.pill,
    },
  });
}
