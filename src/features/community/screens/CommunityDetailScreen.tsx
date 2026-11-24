import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import {
  communityApi,
  type Community,
} from "@/src/lib/api/endpoints/community";
import { CommunityPostCard, type PostCardItem } from "../components/CommunityPostCard";

export function CommunityDetailScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const route = useRoute();
  const { communityId } = route.params as { communityId: string };
  const styles = makeStyles(theme);

  const [community, setCommunity] = useState<Community | null>(null);
  const [posts, setPosts] = useState<PostCardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDetails = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [commRes, postsRes] = await Promise.all([
        communityApi.getCommunity(communityId),
        communityApi.listCommunityPosts(communityId, { limit: 20 }),
      ]);
      setCommunity(commRes.data || null);
      setPosts((postsRes.data?.items as any) || []);
    } catch (err: any) {
      setError(err?.message || "خطا در بارگذاری اطلاعات جامعه");
    } finally {
      setLoading(false);
    }
  }, [communityId]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const handleJoinLeave = async () => {
    if (!community) return;
    try {
      setActionLoading(true);
      if (community.my_membership?.status === "ACTIVE") {
        await communityApi.leaveCommunity(community.community_id);
        Alert.alert("موفق", "شما از جامعه خارج شدید");
      } else {
        await communityApi.joinCommunity(community.community_id);
        Alert.alert("موفق", "درخواست یا عضویت شما با موفقیت ثبت شد");
      }
      loadDetails();
    } catch (err: any) {
      Alert.alert("خطا", err?.message || "عملیات با خطا مواجه شد");
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleFollow = async () => {
    if (!community) return;
    try {
      setActionLoading(true);
      if (community.is_following_provider) {
        await communityApi.unfollowProvider(community.provider_user_id);
      } else {
        await communityApi.followProvider(community.provider_user_id);
      }
      loadDetails();
    } catch (err: any) {
      Alert.alert("خطا", err?.message || "خطا در تغییر وضعیت دنبال‌کردن");
    } finally {
      setActionLoading(false);
    }
  };

  const handleUpdatePost = (updated: PostCardItem) => {
    setPosts((prev) => prev.map((p) => (p.post_id === updated.post_id ? updated : p)));
  };

  const handleHidePost = (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.post_id !== postId));
  };

  if (loading) {
    return (
      <Screen>
        <Header title="جامعه سلامت" />
        <LoadingState />
      </Screen>
    );
  }

  if (!community) {
    return (
      <Screen>
        <Header title="جامعه سلامت" />
        <EmptyState title="جامعه یافت نشد" message="این صفحه در دسترس نیست یا حذف شده است." />
      </Screen>
    );
  }

  const isStaff =
    community.my_membership?.role === "OWNER" ||
    community.my_membership?.role === "MODERATOR";

  return (
    <Screen>
      <Header title={community.name} />
      <FlatList
        data={posts}
        keyExtractor={(item) => item.post_id}
        contentContainerStyle={styles.listContainer}
        ListHeaderComponent={
          <View style={styles.headerCard}>
            <View style={styles.topInfoRow}>
              <View style={{ flex: 1 }}>
                <AppText variant="headingMd" style={styles.communityName}>
                  {community.name}
                </AppText>
                <AppText variant="captionMd" color="secondary" style={styles.categoryBadge}>
                  {community.category} • {community.member_count} عضو • {community.post_count} مطلب
                </AppText>
              </View>

              <View style={styles.headerButtonsCol}>
                <TouchableOpacity
                  style={[styles.followBtn, community.is_following_provider && styles.followingBtn]}
                  onPress={handleToggleFollow}
                  disabled={actionLoading}
                >
                  <AppText
                    variant="captionMd"
                    style={[styles.followBtnText, community.is_following_provider && styles.followingBtnText]}
                  >
                    {community.is_following_provider ? "✓ دنبال می‌کنید" : "+ دنبال کردن پزشک"}
                  </AppText>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.joinBtn, community.my_membership?.status === "ACTIVE" && styles.joinedBtn]}
                  onPress={handleJoinLeave}
                  disabled={actionLoading}
                >
                  <AppText
                    variant="captionMd"
                    style={[styles.joinBtnText, community.my_membership?.status === "ACTIVE" && styles.joinedBtnText]}
                  >
                    {community.my_membership?.status === "ACTIVE" ? "عضو جامعه هستید" : "عضویت در جامعه"}
                  </AppText>
                </TouchableOpacity>
              </View>
            </View>

            {community.description ? (
              <AppText variant="bodySm" color="secondary" style={styles.descriptionText}>
                {community.description}
              </AppText>
            ) : null}

            {isStaff && (
              <View style={styles.staffRow}>
                <Button
                  title="⚙ مدیریت و تریاژ گزارشات"
                  variant="outline"
                  size="sm"
                  onPress={() =>
                    navigation.navigate(Routes.Community.Moderation, {
                      communityId: community.community_id,
                    })
                  }
                />
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            title="هنوز مطلبی در این جامعه منتشر نشده است"
            message="به‌زودی جدیدترین توصیه‌ها و مطالب پزشک در این بخش قرار می‌گیرد."
          />
        }
        renderItem={({ item }) => (
          <CommunityPostCard
            post={{
              ...item,
              community_name: community.name,
              author_role_badge: "پزشک متخصص",
            }}
            onPostUpdated={handleUpdatePost}
            onHidePost={handleHidePost}
          />
        )}
      />

      {/* Floating Create Post Button */}
      {isStaff && (
        <TouchableOpacity
          style={styles.fabButton}
          onPress={() =>
            navigation.navigate(Routes.Community.CreatePost, {
              communityId: community.community_id,
            })
          }
        >
          <AppText variant="labelLg" style={{ color: "#ffffff" }}>
            ✏️
          </AppText>
          <AppText variant="labelMd" style={styles.fabText}>
            ایجاد مطلب در جامعه
          </AppText>
        </TouchableOpacity>
      )}
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    listContainer: {
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 80,
    },
    headerCard: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      padding: 16,
      marginBottom: 16,
    },
    topInfoRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: 12,
    },
    communityName: {
      fontWeight: "800",
      color: theme.colors.text.primary,
      marginBottom: 4,
    },
    categoryBadge: {
      fontWeight: "500",
    },
    headerButtonsCol: {
      gap: 6,
      alignItems: "flex-end",
    },
    followBtn: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 14,
      backgroundColor: theme.colors.background.secondary,
      borderWidth: 1,
      borderColor: theme.colors.action.primary,
    },
    followingBtn: {
      backgroundColor: theme.colors.action.primaryFaint,
    },
    followBtnText: {
      color: theme.colors.action.primary,
      fontWeight: "600",
    },
    followingBtnText: {
      color: theme.colors.action.primary,
      fontWeight: "700",
    },
    joinBtn: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 14,
      backgroundColor: theme.colors.action.primary,
    },
    joinedBtn: {
      backgroundColor: theme.colors.background.secondary,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
    },
    joinBtnText: {
      color: "#ffffff",
      fontWeight: "600",
    },
    joinedBtnText: {
      color: theme.colors.text.secondary,
      fontWeight: "600",
    },
    descriptionText: {
      marginTop: 10,
      lineHeight: 20,
    },
    staffRow: {
      marginTop: 12,
      paddingTop: 12,
      borderTopWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    fabButton: {
      position: "absolute",
      bottom: 24,
      right: 20,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: "#1c1917",
      paddingHorizontal: 18,
      paddingVertical: 12,
      borderRadius: 28,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 6,
      elevation: 6,
    },
    fabText: {
      color: "#ffffff",
      fontWeight: "700",
    },
  });
}
