import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { Routes } from "@/src/navigation/routes";
import { haptics } from "@/src/lib/haptics";
import {
  communityApi,
  type Community,
} from "@/src/lib/api/endpoints/community";
import { CommunityPostCard, type PostCardItem } from "../components/CommunityPostCard";

export function CommunityDetailScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const route = useRoute();
  const { communityId } = (route.params as { communityId: string }) || {};
  const styles = makeStyles(theme);

  const [community, setCommunity] = useState<Community | null>(null);
  const [posts, setPosts] = useState<PostCardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const loadDetails = useCallback(async () => {
    if (!communityId) return;
    try {
      setLoading(true);
      const [commRes, postsRes] = await Promise.all([
        communityApi.getCommunity(communityId),
        communityApi.listCommunityPosts(communityId, { limit: 20 }),
      ]);
      setCommunity(commRes.data || null);
      setPosts((postsRes.data?.items as any) || []);
    } catch {
      //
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
      haptics.selection();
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
      haptics.selection();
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
      <Screen contentPadding={0} edges={["top"]}>
        <Header title="جامعه سلامت" showBack onBackPress={() => navigation.goBack()} />
        <LoadingState />
      </Screen>
    );
  }

  if (!community) {
    return (
      <Screen contentPadding={0} edges={["top"]}>
        <Header title="جامعه سلامت" showBack onBackPress={() => navigation.goBack()} />
        <EmptyState title="جامعه یافت نشد" message="این صفحه در دسترس نیست یا حذف شده است." />
      </Screen>
    );
  }

  const isMember = community.my_membership?.status === "ACTIVE";
  const isPending = community.my_membership?.status === "PENDING_APPROVAL";
  const isStaff = community.my_membership?.role === "OWNER" || community.my_membership?.role === "MODERATOR";

  return (
    <Screen contentPadding={0} edges={["top"]} scrollable={false}>
      <Header
        title={community.name}
        showBack
        onBackPress={() => navigation.goBack()}
        trailing={
          isStaff ? (
            <Pressable
              onPress={() => {
                haptics.selection();
                navigation.navigate(Routes.Community.Moderation, {
                  communityId: community.community_id,
                });
              }}
              style={({ pressed }) => ({
                paddingHorizontal: theme.spacing.sm,
                paddingVertical: theme.spacing[4],
                borderRadius: theme.radius.pill,
                backgroundColor: theme.colors.action.primaryFaint,
                opacity: pressed ? theme.motion.pressed.opacity : 1,
              })}
            >
              <AppText variant="captionMd" style={{ color: theme.colors.action.primary, fontWeight: "600" }}>
                🛡️ مدیریت
              </AppText>
            </Pressable>
          ) : (
            <Pressable
              onPress={() => {
                haptics.selection();
                navigation.navigate(Routes.Community.Notifications, {
                  communityId: community.community_id,
                });
              }}
              style={({ pressed }) => ({
                paddingHorizontal: theme.spacing.sm,
                paddingVertical: theme.spacing[4],
                borderRadius: theme.radius.pill,
                backgroundColor: theme.colors.action.primaryFaint,
                opacity: pressed ? theme.motion.pressed.opacity : 1,
              })}
            >
              <AppText variant="captionMd" style={{ color: theme.colors.action.primary, fontWeight: "600" }}>
                🔔 اعلان‌ها
              </AppText>
            </Pressable>
          )
        }
      />

      <FlatList
        data={posts}
        keyExtractor={(item) => item.post_id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContainer}
        ListHeaderComponent={
          <Card variant="default" padding="lg" style={{ marginBottom: theme.spacing.md }}>
            <View style={styles.topInfoRow}>
              <View style={{ flex: 1 }}>
                <AppText variant="headingMd" color="primary" style={styles.communityName}>
                  {community.name}
                </AppText>
                <AppText variant="captionMd" color="secondary" style={styles.categoryBadge}>
                  دسته: {community.category} • دسترسی: {community.access_mode === "PUBLIC" ? "عمومی" : "خصوصی"}
                </AppText>
              </View>

              <View style={styles.headerButtonsCol}>
                <Button
                  title={community.is_following_provider ? "✓ دنبال می‌کنید" : "+ دنبال کردن پزشک"}
                  variant={community.is_following_provider ? "outline" : "secondary"}
                  size="sm"
                  loading={actionLoading}
                  onPress={handleToggleFollow}
                />
                <Button
                  title={isMember ? "عضو هستید (خروج)" : isPending ? "در انتظار تأیید" : "+ عضویت در جامعه"}
                  variant={isMember ? "outline" : "primary"}
                  size="sm"
                  loading={actionLoading}
                  onPress={handleJoinLeave}
                />
              </View>
            </View>

            {community.description ? (
              <AppText variant="bodySm" color="primary" style={styles.descriptionText}>
                {community.description}
              </AppText>
            ) : null}

            <View style={styles.staffRow}>
              <AppText variant="captionMd" color="secondary">
                پزشک مؤسس: {community.provider_title} {community.provider_first_name} {community.provider_last_name}
              </AppText>
              <AppText variant="captionMd" color="tertiary">
                {community.member_count} عضو • {community.post_count} مطلب منتشر شده
              </AppText>
            </View>
          </Card>
        }
        ListEmptyComponent={
          <EmptyState
            title="هنوز مطلبی در این جامعه منتشر نشده است"
            message="مطالب ارسالی توسط پزشک و اعضای تأییدشده در این بخش نمایش داده خواهند شد."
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
        <Pressable
          style={({ pressed }) => [
            styles.fabButton,
            { opacity: pressed ? theme.motion.pressed.opacity : 1 },
          ]}
          onPress={() => {
            haptics.selection();
            navigation.navigate(Routes.Community.CreatePost, {
              communityId: community.community_id,
            });
          }}
        >
          <AppText variant="labelLg" style={{ color: theme.colors.text.inverse }}>
            ✏️
          </AppText>
          <AppText variant="labelMd" style={styles.fabText}>
            ایجاد مطلب در جامعه
          </AppText>
        </Pressable>
      )}
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    listContainer: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.xs,
      paddingBottom: 90,
    },
    topInfoRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: theme.spacing.sm,
    },
    communityName: {
      fontWeight: "800",
      marginBottom: theme.spacing[4],
    },
    categoryBadge: {
      fontWeight: "500",
    },
    headerButtonsCol: {
      gap: theme.spacing.xs,
      alignItems: "flex-end",
    },
    descriptionText: {
      marginTop: theme.spacing.sm,
      lineHeight: 22,
    },
    staffRow: {
      marginTop: theme.spacing.md,
      paddingTop: theme.spacing.sm,
      borderTopWidth: 1,
      borderColor: theme.colors.border.secondary,
      gap: theme.spacing[2],
    },
    fabButton: {
      position: "absolute",
      bottom: 24,
      left: 20,
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.xs,
      backgroundColor: theme.colors.action.primary,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      borderRadius: theme.radius.pill,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 6,
      elevation: 5,
    },
    fabText: {
      color: theme.colors.text.inverse,
      fontWeight: "700",
    },
  });
}
