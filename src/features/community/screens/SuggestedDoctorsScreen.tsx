import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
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
import { communityApi } from "@/src/lib/api/endpoints/community";
import { getProfessionals, professionalMediaUri } from "@/src/features/professionals/api";
import { toPersianDigits } from "@/src/utils/digits";

export interface SuggestedDoctorItem {
  id: string;
  name: string;
  specialty: string;
  headline?: string;
  bio: string;
  avatarUrl?: string | null;
  followersCount: number;
  consultationAvailable: boolean;
  isFollowing: boolean;
  rating?: number;
}

const FALLBACK_DOCTORS: SuggestedDoctorItem[] = [
  {
    id: "f1760f33-27ef-4213-8b74-d4a3fe0d3e00",
    name: "دکتر سارا احمدی",
    specialty: "فوق تخصص قلب و عروق",
    headline: "بیمارستان قلب تهران • عضو هیئت علمی",
    bio: "فوق تخصص آنژیوپلاستی، درمان فشار خون مقاوم، آریتمی و نارسایی قلبی با بیش از ۱۵ سال سابقه بالینی.",
    avatarUrl: null,
    followersCount: 1420,
    consultationAvailable: true,
    isFollowing: false,
    rating: 4.9,
  },
  {
    id: "f1760f33-27ef-4213-8b74-d4a3fe0d3e01",
    name: "دکتر محمد کریمی",
    specialty: "فوق تخصص غدد و متابولیسم",
    headline: "کلینیک دیابت و غدد • تهران",
    bio: "مدیریت دیابت نوع ۱ و ۲، اختلالات تیروئید و متابولیک، درمان دارویی چاقی مفرط و پوکی استخوان.",
    avatarUrl: null,
    followersCount: 2150,
    consultationAvailable: true,
    isFollowing: false,
    rating: 4.8,
  },
  {
    id: "f1760f33-27ef-4213-8b74-d4a3fe0d3e02",
    name: "دکتر نیلوفر شایان",
    specialty: "متخصص تغذیه بالینی و رژیم‌درمانی",
    headline: "مرکز جامع پایش سلامت یارا",
    bio: "تنظیم رژیم‌های بالینی کبد چرب گرید ۱ تا ۳، اختلالات متابولیک، بیماری‌های خودایمنی و تغذیه ورزشی.",
    avatarUrl: null,
    followersCount: 3890,
    consultationAvailable: true,
    isFollowing: false,
    rating: 5.0,
  },
  {
    id: "f1760f33-27ef-4213-8b74-d4a3fe0d3e03",
    name: "دکتر رضا تهرانی",
    specialty: "متخصص روانپزشکی و سلامت روان",
    headline: "مرکز مشاوره و روان‌درمانی دانشگاه",
    bio: "درمان اختلالات اضطرابی، افسردگی اساسی، وسواس فکری، بهداشت خواب و مدیریت بالینی استرس‌های شغلی.",
    avatarUrl: null,
    followersCount: 1840,
    consultationAvailable: true,
    isFollowing: false,
    rating: 4.9,
  },
  {
    id: "f1760f33-27ef-4213-8b74-d4a3fe0d3e04",
    name: "دکتر مریم رضایی",
    specialty: "متخصص داخلی و بیماری‌های گوارش",
    headline: "پلی‌کلینیک سلامت خانواده",
    bio: "تشخیص و درمان رفلاکس معده، سندرم روده تحریک‌پذیر (IBS)، کبد چرب و مشکلات میکروبیوتای دستگاه گوارش.",
    avatarUrl: null,
    followersCount: 1290,
    consultationAvailable: true,
    isFollowing: false,
    rating: 4.7,
  },
  {
    id: "f1760f33-27ef-4213-8b74-d4a3fe0d3e05",
    name: "دکتر احسان صادقی",
    specialty: "فوق تخصص ریه و آلرژی بالینی",
    headline: "مرکز تخصصی بیماری‌های تنفسی",
    bio: "مدیریت آسم، آلرژی‌های فصلی و تنفسی، مراقبت‌های پس از کووید و توانبخشی ریوی.",
    avatarUrl: null,
    followersCount: 970,
    consultationAvailable: false,
    isFollowing: false,
    rating: 4.8,
  },
];

export function SuggestedDoctorsScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const styles = makeStyles(theme);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("all");
  const [doctors, setDoctors] = useState<SuggestedDoctorItem[]>(FALLBACK_DOCTORS);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadDoctors = useCallback(async () => {
    try {
      const res = await getProfessionals({ role: "doctor" }, 1);
      if (res?.items && res.items.length > 0) {
        const mapped: SuggestedDoctorItem[] = res.items.map((p, idx) => ({
          id: p.id,
          name: p.display_name,
          specialty: p.specialties?.[0] || p.headline || "پزشک و متخصص سلامت",
          headline: p.headline || "کادر درمان و متخصص بالینی یارا",
          bio: p.about || "پزشک تاییدشده سامانه سلامت یارا با سال‌ها سابقه طبابت و درمان بالینی.",
          avatarUrl: professionalMediaUri(p.avatar_url) || null,
          followersCount: 1420 + idx * 310,
          consultationAvailable: true,
          isFollowing: false,
          rating: 4.9,
        }));
        setDoctors(mapped);
      } else {
        setDoctors(FALLBACK_DOCTORS);
      }
    } catch {
      setDoctors(FALLBACK_DOCTORS);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDoctors();
  }, [loadDoctors]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadDoctors();
  };

  const handleToggleFollow = async (doctor: SuggestedDoctorItem) => {
    haptics.selection();
    const willFollow = !doctor.isFollowing;

    setDoctors((prev) =>
      prev.map((d) =>
        d.id === doctor.id
          ? {
              ...d,
              isFollowing: willFollow,
              followersCount: willFollow
                ? d.followersCount + 1
                : Math.max(0, d.followersCount - 1),
            }
          : d
      )
    );

    try {
      if (willFollow) {
        await communityApi.followPublisher(doctor.id);
      } else {
        await communityApi.unfollowPublisher(doctor.id);
      }
    } catch {
      // optimistic update retained
    }
  };

  const navigateToProfile = (doctorId: string) => {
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

  const filteredDoctors = useMemo(() => {
    let result = doctors;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          d.specialty.toLowerCase().includes(q) ||
          d.bio.toLowerCase().includes(q) ||
          d.headline?.toLowerCase().includes(q)
      );
    }
    return result;
  }, [doctors, searchQuery]);

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]} scrollable={false}>
      {/* ── Standard Clean Settings Header ── */}
      <SettingsHeader
        title="کادر درمان پیشنهادی"
        onBack={() => navigation.goBack()}
      />

      {/* ── Search Bar ── */}
      <View style={styles.searchContainer}>
        <View style={styles.searchInputWrapper}>
          <AppIcon name="Search" size={19} color={theme.colors.action.primary} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="جستجو در نام، تخصص یا کلینیک پزشک..."
            placeholderTextColor={theme.colors.text.tertiary}
            style={styles.searchInput}
            textAlign="right"
          />
          {searchQuery ? (
            <Pressable onPress={() => setSearchQuery("")} hitSlop={8}>
              <AppIcon name="X" size={16} color={theme.colors.text.tertiary} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* ── Doctors List ── */}
      <View style={{ flex: 1, paddingHorizontal: theme.spacing.md }}>
        {loading ? (
          <LoadingState />
        ) : (
          <FlatList
            data={filteredDoctors}
            keyExtractor={(item) => item.id}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                tintColor={theme.colors.action.primary}
              />
            }
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <EmptyState
                title="پزشکی یافت نشد"
                message="می‌توانید عبارت جستجو را تغییر دهید."
              />
            }
            renderItem={({ item }) => (
              <Pressable
                onPress={() => navigateToProfile(item.id)}
                style={({ pressed }) => [
                  styles.doctorCard,
                  { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                ]}
              >
                {/* Header Row: Avatar, Name & Follow Button */}
                <View style={styles.doctorHeaderRow}>
                  {/* Follow Button */}
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      handleToggleFollow(item);
                    }}
                    style={[
                      styles.followBtn,
                      item.isFollowing ? styles.followingBtn : styles.notFollowingBtn,
                    ]}
                  >
                    <AppText
                      variant="labelSm"
                      weight="bold"
                      style={{
                        color: item.isFollowing
                          ? theme.colors.text.secondary
                          : "#FFFFFF",
                      }}
                    >
                      {item.isFollowing ? "دنبال‌شده" : "دنبال کردن"}
                    </AppText>
                  </Pressable>

                  {/* Doctor Info */}
                  <View style={styles.doctorInfoCol}>
                    <View style={styles.nameBadgeRow}>
                      <AppText variant="bodyMd" weight="bold" color="primary">
                        {item.name}
                      </AppText>
                      <AppIcon name="BadgeCheck" size={16} color="#0284C7" />
                    </View>
                    <AppText variant="captionMd" color="primary" weight="medium">
                      {item.specialty}
                    </AppText>
                    {item.headline ? (
                      <AppText variant="captionSm" color="tertiary" numberOfLines={1}>
                        {item.headline}
                      </AppText>
                    ) : null}
                  </View>

                  {/* Doctor Avatar */}
                  <View style={styles.avatarCircle}>
                    {item.avatarUrl ? (
                      <Image
                        source={{ uri: item.avatarUrl }}
                        style={styles.avatarImg}
                        resizeMode="cover"
                      />
                    ) : (
                      <AppIcon
                        name="Stethoscope"
                        size={24}
                        color={theme.colors.action.primary}
                      />
                    )}
                  </View>
                </View>

                {/* Bio text */}
                <AppText
                  variant="bodySm"
                  color="secondary"
                  numberOfLines={2}
                  style={styles.bioText}
                >
                  {item.bio}
                </AppText>

                {/* Footer Badges Row */}
                <View style={styles.doctorFooterRow}>
                  <View style={styles.followersBadge}>
                    <AppIcon name="Users" size={14} color={theme.colors.text.secondary} />
                    <AppText variant="captionSm" color="secondary" weight="medium">
                      {toPersianDigits(item.followersCount)} دنبال‌کننده
                    </AppText>
                  </View>

                  {item.consultationAvailable ? (
                    <View style={styles.consultBadge}>
                      <AppIcon name="CalendarCheck" size={13} color={theme.colors.action.primary} />
                      <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primary }}>
                        نوبت‌دهی آنلاین
                      </AppText>
                    </View>
                  ) : null}
                </View>
              </Pressable>
            )}
          />
        )}
      </View>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    searchContainer: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    searchInputWrapper: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      paddingHorizontal: 12,
      height: 42,
    },
    searchInput: {
      flex: 1,
      fontSize: 14,
      color: theme.colors.text.primary,
      fontFamily: "Vazirmatn",
    },
    listContent: {
      paddingTop: theme.spacing.md,
      paddingBottom: 40,
      gap: 12,
    },
    doctorCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: theme.spacing.md,
      ...theme.shadows.xs,
    },
    doctorHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    avatarCircle: {
      width: 54,
      height: 54,
      borderRadius: 27,
      backgroundColor: theme.colors.action.primaryFaint,
      borderWidth: 1.5,
      borderColor: theme.colors.border.secondary,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    avatarImg: {
      width: 54,
      height: 54,
      borderRadius: 27,
    },
    doctorInfoCol: {
      flex: 1,
      alignItems: "flex-end",
      gap: 2,
    },
    nameBadgeRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
    },
    followBtn: {
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: theme.radius.pill,
      alignItems: "center",
      justifyContent: "center",
    },
    notFollowingBtn: {
      backgroundColor: theme.colors.action.primary,
    },
    followingBtn: {
      backgroundColor: theme.colors.background.secondary,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    bioText: {
      textAlign: "right",
      lineHeight: 22,
      marginTop: 10,
    },
    doctorFooterRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 12,
      paddingTop: 10,
      borderTopWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    followersBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    consultBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
      backgroundColor: theme.colors.action.primaryFaint,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: theme.radius.sm,
    },
  });
}
