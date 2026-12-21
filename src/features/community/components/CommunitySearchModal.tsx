import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { SearchField } from "@/src/components/ui/SearchField";
import { Spinner } from "@/src/components/ui/Spinner";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import { haptics } from "@/src/lib/haptics";
import {
  communityApi,
  type CommunityPost,
  type CommunityItem,
} from "@/src/lib/api/endpoints/community";
import { getProfessionals } from "@/src/features/professionals/api";
import type { PublicProfessional } from "@/src/features/professionals/types";

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

const POPULAR_SEARCH_QUERIES = [
  "کنترل فشار خون و تغذیه",
  "دیابت و انسولین",
  "کبد چرب گرید ۲ و ۳",
  "میگرن و سردردهای عصبی",
  "تداخل داروی متفورمین",
  "آلرژی فصلی و سینوزیت",
  "آرتروز زانو و فیزیوتراپی",
  "سلامت پوست و آکنه",
];

interface Props {
  visible: boolean;
  onClose: () => void;
  onSelectTopic?: (slug: string, name: string) => void;
}

export function CommunitySearchModal({ visible, onClose, onSelectTopic }: Props) {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const [searchQuery, setSearchQuery] = useState("");
  const query = searchQuery.trim();
  const debouncedQuery = useDebounce(query, 350);

  const [isLoading, setIsLoading] = useState(false);
  const [postResults, setPostResults] = useState<CommunityPost[]>([]);
  const [doctorResults, setDoctorResults] = useState<PublicProfessional[]>([]);
  const [communityResults, setCommunityResults] = useState<CommunityItem[]>([]);

  const executeSearch = useCallback(async (q: string) => {
    if (!q) {
      setPostResults([]);
      setDoctorResults([]);
      setCommunityResults([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const [feedRes, docsRes, commRes] = await Promise.allSettled([
        communityApi.getDiscoveryFeed({ search: q, limit: 10 }),
        getProfessionals({ query: q, role: "doctor" }, 1),
        communityApi.listCommunities({ search: q, limit: 6 }),
      ]);

      if (feedRes.status === "fulfilled" && feedRes.value.data?.items) {
        setPostResults(feedRes.value.data.items);
      } else {
        setPostResults([]);
      }

      if (docsRes.status === "fulfilled" && docsRes.value?.items) {
        setDoctorResults(docsRes.value.items);
      } else {
        setDoctorResults([]);
      }

      if (commRes.status === "fulfilled" && commRes.value.data) {
        setCommunityResults(commRes.value.data);
      } else {
        setCommunityResults([]);
      }
    } catch {
      //
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debouncedQuery) {
      executeSearch(debouncedQuery);
    } else {
      setPostResults([]);
      setDoctorResults([]);
      setCommunityResults([]);
      setIsLoading(false);
    }
  }, [debouncedQuery, executeSearch]);

  const navigateToDoctor = (docId: string) => {
    haptics.selection();
    onClose();
    try {
      navigation.navigate(Routes.Root.Professionals, {
        screen: Routes.Professionals.Profile,
        params: { profileId: docId },
      });
    } catch {
      try {
        navigation.navigate(Routes.Professionals.Profile, { profileId: docId });
      } catch {
        //
      }
    }
  };

  const navigateToPost = (postId: string) => {
    haptics.selection();
    onClose();
    navigation.navigate(Routes.Community.PostDetail, { postId });
  };

  const navigateToCommunity = (communityId: string) => {
    haptics.selection();
    onClose();
    navigation.navigate(Routes.Community.Detail, { communityId });
  };

  const hasAnyResults =
    postResults.length > 0 || doctorResults.length > 0 || communityResults.length > 0;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.modalRoot}>
        {/* Medication-Selection-Style Header */}
        <View style={styles.headerBar}>
          <Pressable
            onPress={onClose}
            hitSlop={12}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel="بازگشت"
          >
            <AppIcon name="ChevronLeft" size={24} color={theme.colors.text.primary} />
          </Pressable>

          <AppText variant="headingSm" weight="bold" color="primary">
            جستجو در جامعه سلامت
          </AppText>

          <View style={{ width: 36 }} />
        </View>

        {/* Search Field */}
        <View style={styles.searchContainer}>
          <SearchField
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="نام بیماری، علائم، دارو، پزشک یا مقاله را جست‌وجو کنید..."
            inputSize="sm"
            autoFocus
            autoCorrect={false}
            returnKeyType="search"
          />
        </View>

        {/* Content Body */}
        {!query ? (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.emptyPromptScroll}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.emptyPromptCenter}>
              <View style={styles.searchIconRing}>
                <AppIcon name="Search" size={32} color={theme.colors.action.primary} />
              </View>
              <AppText variant="labelLg" weight="bold" color="primary" align="center">
                پایگاه دانش بالینی و جامعه تخصصی یارا
              </AppText>
              <AppText variant="bodySm" color="secondary" align="center" style={{ lineHeight: 22 }}>
                می‌توانید میان صدها مقاله داوری‌شده بالینی، نظرات متخصصان و جوامع سلامت جستجو کنید.
              </AppText>
            </View>

            {/* Popular Searches */}
            <View style={styles.popularSection}>
              <AppText variant="labelMd" weight="bold" color="primary" style={{ marginBottom: 12 }}>
                🔍 جستجوهای پرطرفدار سلامت:
              </AppText>
              <View style={styles.popularChipsWrap}>
                {POPULAR_SEARCH_QUERIES.map((item, idx) => (
                  <Pressable
                    key={idx}
                    onPress={() => {
                      haptics.selection();
                      setSearchQuery(item);
                    }}
                    style={({ pressed }) => [
                      styles.popularChip,
                      { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                    ]}
                  >
                    <AppIcon name="TrendingUp" size={14} color={theme.colors.action.primary} />
                    <AppText variant="captionMd" weight="medium" color="primary">
                      {item}
                    </AppText>
                  </Pressable>
                ))}
              </View>
            </View>
          </ScrollView>
        ) : isLoading ? (
          <View style={styles.centerStatus}>
            <Spinner size="large" />
            <AppText variant="bodySm" color="secondary" style={{ marginTop: 12 }}>
              در حال جستجو میان مقالات و متخصصان...
            </AppText>
          </View>
        ) : !hasAnyResults ? (
          <View style={styles.centerStatus}>
            <View style={styles.illustrationSlot}>
              <AppIcon name="SearchX" size={36} color={theme.colors.text.tertiary} />
            </View>
            <AppText variant="headingSm" weight="bold" color="primary" align="center">
              {`«${debouncedQuery}» پیدا نشد`}
            </AppText>
            <AppText variant="bodySm" color="secondary" align="center" style={{ marginTop: 4 }}>
              می‌توانید عبارت جستجو را کوتاه‌تر کرده یا از بخش موضوعات استفاده نمایید.
            </AppText>
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.resultsScroll}
            keyboardShouldPersistTaps="handled"
          >
            {/* 1. Doctors & Specialists Section */}
            {doctorResults.length > 0 ? (
              <View style={styles.resultSection}>
                <View style={styles.sectionHeaderRow}>
                  <AppIcon name="Stethoscope" size={18} color={theme.colors.action.primary} />
                  <AppText variant="labelLg" weight="bold" color="primary">
                    پزشکان و متخصصان ({doctorResults.length})
                  </AppText>
                </View>

                {doctorResults.map((doc) => (
                  <Pressable
                    key={doc.id}
                    onPress={() => navigateToDoctor(doc.id)}
                    style={({ pressed }) => [
                      styles.doctorResultCard,
                      { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                    ]}
                  >
                    <View style={styles.docAvatarCircle}>
                      <AppIcon name="User" size={20} color={theme.colors.action.primary} />
                    </View>
                    <View style={styles.docMetaCol}>
                      <View style={styles.docNameLine}>
                        <AppText variant="labelMd" weight="bold" color="primary">
                          {doc.display_name}
                        </AppText>
                        <AppIcon name="BadgeCheck" size={15} color="#0284C7" />
                      </View>
                      <AppText variant="captionSm" color="secondary" numberOfLines={1}>
                        {doc.specialties?.[0] || doc.headline || "پزشک و متخصص بالینی"}
                      </AppText>
                    </View>
                    <AppIcon name="ChevronLeft" size={18} color={theme.colors.text.tertiary} />
                  </Pressable>
                ))}
              </View>
            ) : null}

            {/* 2. Health Communities Section */}
            {communityResults.length > 0 ? (
              <View style={styles.resultSection}>
                <View style={styles.sectionHeaderRow}>
                  <AppIcon name="Compass" size={18} color={theme.colors.action.primary} />
                  <AppText variant="labelLg" weight="bold" color="primary">
                    جوامع سلامت ({communityResults.length})
                  </AppText>
                </View>

                {communityResults.map((comm) => (
                  <Pressable
                    key={comm.community_id}
                    onPress={() => navigateToCommunity(comm.community_id)}
                    style={({ pressed }) => [
                      styles.communityResultCard,
                      { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                    ]}
                  >
                    <View style={styles.communityIconBox}>
                      <AppIcon name="Users" size={18} color={theme.colors.action.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <AppText variant="labelMd" weight="bold" color="primary">
                        {comm.name}
                      </AppText>
                      <AppText variant="captionSm" color="secondary" numberOfLines={1}>
                        دسته: {comm.category} • {comm.member_count} عضو
                      </AppText>
                    </View>
                    <AppIcon name="ChevronLeft" size={18} color={theme.colors.text.tertiary} />
                  </Pressable>
                ))}
              </View>
            ) : null}

            {/* 3. Articles & Posts Section */}
            {postResults.length > 0 ? (
              <View style={styles.resultSection}>
                <View style={styles.sectionHeaderRow}>
                  <AppIcon name="FileText" size={18} color={theme.colors.action.primary} />
                  <AppText variant="labelLg" weight="bold" color="primary">
                    مطالب و مقالات علمی ({postResults.length})
                  </AppText>
                </View>

                {postResults.map((p) => (
                  <Pressable
                    key={p.post_id}
                    onPress={() => navigateToPost(p.post_id)}
                    style={({ pressed }) => [
                      styles.postResultCard,
                      { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                    ]}
                  >
                    <View style={styles.postCardHeader}>
                      <AppText variant="captionSm" weight="bold" color="secondary">
                        {p.author_name}
                      </AppText>
                      {p.post_type === "ARTICLE" ? (
                        <View style={styles.articleTypePill}>
                          <AppText variant="captionSm" style={{ color: "#16A34A", fontSize: 11 }}>
                            مقاله علمی
                          </AppText>
                        </View>
                      ) : null}
                    </View>

                    {p.title ? (
                      <AppText variant="labelMd" weight="bold" color="primary" style={{ marginBottom: 4 }}>
                        {p.title}
                      </AppText>
                    ) : null}

                    <AppText variant="bodySm" color="secondary" numberOfLines={2} style={{ lineHeight: 22 }}>
                      {p.body}
                    </AppText>
                  </Pressable>
                ))}
              </View>
            ) : null}

            <View style={{ height: 40 }} />
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    modalRoot: {
      flex: 1,
      backgroundColor: theme.colors.background.primary,
    },
    headerBar: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.sm,
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border.secondary,
    },
    backButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.colors.background.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    searchContainer: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      backgroundColor: theme.colors.background.surface,
    },
    emptyPromptScroll: {
      padding: theme.spacing.lg,
    },
    emptyPromptCenter: {
      alignItems: "center",
      paddingVertical: theme.spacing.xl,
      gap: theme.spacing.xs,
    },
    searchIconRing: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: theme.colors.action.primaryFaint,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 12,
    },
    popularSection: {
      marginTop: theme.spacing.lg,
    },
    popularChipsWrap: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 8,
    },
    popularChip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: theme.radius.pill,
    },
    centerStatus: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: theme.spacing.xl,
    },
    illustrationSlot: {
      width: 80,
      height: 80,
      borderRadius: 40,
      backgroundColor: theme.colors.background.secondary,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 16,
    },
    resultsScroll: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
    },
    resultSection: {
      marginBottom: theme.spacing.lg,
    },
    sectionHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      marginBottom: theme.spacing.sm,
    },
    doctorResultCard: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: 12,
      marginBottom: 8,
    },
    docAvatarCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: theme.colors.action.primaryFaint,
      alignItems: "center",
      justifyContent: "center",
    },
    docMetaCol: {
      flex: 1,
      gap: 2,
    },
    docNameLine: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    communityResultCard: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: 12,
      marginBottom: 8,
    },
    communityIconBox: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: theme.colors.action.primaryFaint,
      alignItems: "center",
      justifyContent: "center",
    },
    postResultCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: 14,
      marginBottom: 10,
    },
    postCardHeader: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 6,
    },
    articleTypePill: {
      backgroundColor: "#DCFCE7",
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 6,
    },
  });
}
