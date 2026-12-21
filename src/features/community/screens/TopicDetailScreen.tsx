import React, { useEffect, useState, useCallback } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Spacer } from "@/src/components/ui/Spacer";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { haptics } from "@/src/lib/haptics";
import {
  communityApi,
  type TopicItem,
} from "@/src/lib/api/endpoints/community";
import {
  CommunityPostCard,
  type PostCardItem,
} from "../components/CommunityPostCard";

export function TopicDetailScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const styles = makeStyles(theme);

  const topicId = route.params?.topicId || "nutrition";

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [topic, setTopic] = useState<TopicItem | null>(null);
  const [posts, setPosts] = useState<PostCardItem[]>([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [tRes, fRes, myInterestsRes] = await Promise.all([
        communityApi.getTopicDetail(topicId),
        communityApi.getTopicFeed(topicId),
        communityApi.getMyInterests(),
      ]);

      setTopic(tRes.data);
      if (fRes.data?.items) {
        setPosts(fRes.data.items as any);
      }

      if (myInterestsRes.data) {
        const followedIds = myInterestsRes.data.followed_topics.map((t) => t.topic_id);
        const mutedIds = myInterestsRes.data.muted_topics.map((t) => t.topic_id);
        setIsFollowing(followedIds.includes(topicId));
        setIsMuted(mutedIds.includes(topicId));
      }
    } catch {
      // Fallback topic metadata
      setTopic({
        topic_id: topicId,
        name: "تغذیه و رژیم درمانی",
        slug: "nutrition",
        description: "اصول تغذیه سالم، رژیم‌های غذایی علمی، ویتامین‌ها و مکمل‌های غذایی",
        status: "ACTIVE",
        is_featured: true,
        show_in_onboarding: true,
        show_in_explore: true,
        display_order: 1,
        safety_level: "GENERAL",
        subtopics_count: 4,
        posts_count: 18,
        followers_count: 320,
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [topicId]);

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [loadData]);

  const handleToggleFollow = async () => {
    if (!topic) return;
    haptics.selection();
    const willFollow = !isFollowing;
    setIsFollowing(willFollow);
    setTopic((prev) =>
      prev
        ? {
            ...prev,
            followers_count: willFollow
              ? prev.followers_count + 1
              : Math.max(0, prev.followers_count - 1),
          }
        : prev
    );

    try {
      if (willFollow) {
        await communityApi.followTopic(topic.topic_id);
      } else {
        await communityApi.unfollowTopic(topic.topic_id);
      }
    } catch {
      // Rollback on network failure
      setIsFollowing(!willFollow);
    }
  };

  const handleToggleMute = async () => {
    if (!topic) return;
    haptics.selection();
    const willMute = !isMuted;
    setIsMuted(willMute);

    try {
      if (willMute) {
        await communityApi.muteTopic(topic.topic_id);
      } else {
        await communityApi.unmuteTopic(topic.topic_id);
      }
    } catch {
      setIsMuted(!willMute);
    }
  };

  if (loading) {
    return (
      <Screen contentPadding={0} edges={["top"]}>
        <Header title="موضوع سلامت" showBack onBackPress={() => navigation.goBack()} />
        <LoadingState />
      </Screen>
    );
  }

  return (
    <Screen contentPadding={0} edges={["top"]} scrollable={false}>
      <Header
        title={topic?.name || "موضوع سلامت"}
        showBack
        onBackPress={() => navigation.goBack()}
      />

      <FlatList
        data={posts}
        keyExtractor={(item) => item.post_id}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadData();
            }}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerBox}>
            {/* Topic Hero Card */}
            <Card variant="default" padding="lg">
              <View style={styles.heroRow}>
                <View style={styles.heroIconBox}>
                  <AppIcon
                    name={(topic?.icon as any) || "Bookmark"}
                    size={28}
                    color={theme.colors.action.primary}
                  />
                </View>

                <View style={styles.heroTextCol}>
                  <AppText variant="headingSm" weight="bold" color="primary">
                    {topic?.name}
                  </AppText>
                  <AppText variant="captionMd" color="secondary" style={{ marginTop: 2 }}>
                    {topic?.followers_count.toLocaleString("fa-IR")} دنبال‌کننده • {topic?.posts_count.toLocaleString("fa-IR")} مطلب
                  </AppText>
                </View>
              </View>

              {Boolean(topic?.description) && (
                <>
                  <Spacer size={8} />
                  <AppText variant="bodySm" color="secondary" style={styles.descText}>
                    {topic?.description}
                  </AppText>
                </>
              )}

              <Spacer size={16} />

              <View style={styles.actionsRow}>
                <Button
                  title={isFollowing ? "دنبال می‌کنید ✓" : "+ دنبال کردن این موضوع"}
                  variant={isFollowing ? "outline" : "primary"}
                  size="md"
                  onPress={handleToggleFollow}
                  style={{ flex: 2 }}
                />
                <Spacer size={8} horizontal />
                <Button
                  title={isMuted ? "بی‌صدا شده" : "بی‌صدا کردن (Mute)"}
                  variant={isMuted ? "destructive" : "outline"}
                  size="md"
                  onPress={handleToggleMute}
                  style={{ flex: 1 }}
                />
              </View>
            </Card>

            {/* Subtopics Section */}
            {Boolean(topic?.children && topic.children.length > 0) && (
              <View style={styles.subtopicsContainer}>
                <AppText variant="labelMd" weight="bold" color="primary">
                  زیرموضوعات مرتبط:
                </AppText>
                <Spacer size={8} />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.subtopicsRow}>
                  {topic?.children?.map((sub) => (
                    <Pressable
                      key={sub.topic_id}
                      style={({ pressed }: { pressed: boolean }) => [
                        styles.subtopicChip,
                        { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                      ]}
                      onPress={() => {
                        haptics.selection();
                        navigation.push("TopicDetail", { topicId: sub.topic_id });
                      }}
                    >
                      <AppText variant="captionMd" color="primary">
                        # {sub.name}
                      </AppText>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            )}

            <Spacer size={16} />

            <AppText variant="headingSm" weight="bold" color="primary" style={styles.sectionTitle}>
              برگزیده مطالب این موضوع
            </AppText>
            <Spacer size={8} />
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            title="هنوز مطلبی برای این موضوع ثبت نشده است"
            message="با انتشار اولین مقاله توسط متخصصان، مطالب در این بخش ظاهر می‌شوند."
          />
        }
        renderItem={({ item }) => <CommunityPostCard post={item} />}
      />
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    listContainer: {
      paddingHorizontal: theme.spacing.md,
      paddingBottom: 40,
    },
    headerBox: {
      paddingTop: theme.spacing.sm,
    },
    heroRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    heroIconBox: {
      width: 48,
      height: 48,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.action.primaryFaint,
      alignItems: "center",
      justifyContent: "center",
    },
    heroTextCol: {
      flex: 1,
    },
    descText: {
      lineHeight: 20,
    },
    actionsRow: {
      flexDirection: "row",
    },
    subtopicsContainer: {
      marginTop: theme.spacing.md,
    },
    subtopicsRow: {
      flexDirection: "row",
      gap: theme.spacing.xs,
    },
    subtopicChip: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
    },
    sectionTitle: {
      marginTop: theme.spacing.xs,
    },
  });
}
