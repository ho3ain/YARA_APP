import React, { useEffect, useState } from "react";
import {
  FlatList,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import type { RouteProp } from "@react-navigation/native";
import { useRoute } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { Spacer } from "@/src/components/ui/Spacer";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { communityApi } from "@/src/lib/api/endpoints/community";

export function HashtagDetailScreen() {
  const theme = useAppTheme();
  const route = useRoute<any>();
  const styles = makeStyles(theme);

  const slug = route.params?.slug || "سلامت";

  const [loading, setLoading] = useState(true);
  const [hashtag, setHashtag] = useState<any>(null);
  const [feedItems, setFeedItems] = useState<any[]>([]);
  const [isFollowing, setIsFollowing] = useState(false);

  const loadData = async () => {
    try {
      const [hRes, fRes] = await Promise.all([
        communityApi.getHashtagDetail(slug),
        communityApi.getHashtagFeed(slug),
      ]);
      setHashtag(hRes.data);
      setFeedItems(fRes.data?.items || []);
    } catch {
      //
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [slug]);

  const handleToggleFollow = async () => {
    if (!hashtag) return;
    if (isFollowing) {
      await communityApi.unfollowHashtag(hashtag.hashtag_id);
      setIsFollowing(false);
      setHashtag((prev: any) => ({ ...prev, follower_count: Math.max(0, prev.follower_count - 1) }));
    } else {
      await communityApi.followHashtag(hashtag.hashtag_id);
      setIsFollowing(true);
      setHashtag((prev: any) => ({ ...prev, follower_count: prev.follower_count + 1 }));
    }
  };

  if (loading) {
    return (
      <Screen>
        <Header title={`هشتگ ${slug}`} />
        <LoadingState />
      </Screen>
    );
  }

  return (
    <Screen>
      <Header title={hashtag?.display_name || `#${slug}`} />
      <FlatList
        data={feedItems}
        keyExtractor={(item) => item.post_id}
        contentContainerStyle={styles.container}
        ListHeaderComponent={
          <Card style={styles.headerCard}>
            <AppText variant="headingMd" style={styles.tagTitle}>
              {hashtag?.display_name || `#${slug}`}
            </AppText>
            {hashtag?.description ? (
              <AppText variant="bodySm" color="secondary" style={styles.desc}>
                {hashtag.description}
              </AppText>
            ) : null}
            <Spacer size={8} />
            <View style={styles.statsRow}>
              <AppText variant="captionMd" color="secondary">
                {hashtag?.usage_count || 0} مطلب منتشر شده
              </AppText>
              <AppText variant="captionMd" color="secondary">
                {hashtag?.follower_count || 0} دنبال‌کننده
              </AppText>
            </View>
            <Spacer size={12} />
            <Button
              title={isFollowing ? "✓ دنبال می‌کنید" : "+ دنبال کردن این موضوع"}
              variant={isFollowing ? "outline" : "primary"}
              onPress={handleToggleFollow}
            />
          </Card>
        }
        ListEmptyComponent={
          <EmptyState
            title="هنوز مطلبی با این هشتگ منتشر نشده است"
            message="به‌زودی جدیدترین مطالب متخصصین در این موضوع قرار خواهد گرفت."
          />
        }
        renderItem={({ item }) => (
          <Card style={styles.postCard}>
            <View style={styles.authorRow}>
              <View>
                <AppText variant="labelMd">{item.author_name}</AppText>
                <AppText variant="captionMd" color="secondary">
                  {item.author_specialty || "متخصص سلامت"}
                </AppText>
              </View>
              {item.scientific_review_attributed && (
                <Chip label="✓ بررسی علمی شده" />
              )}
            </View>
            {item.title ? (
              <AppText variant="headingSm" style={styles.postTitle}>
                {item.title}
              </AppText>
            ) : null}
            <AppText variant="bodySm" numberOfLines={4}>
              {item.body}
            </AppText>
          </Card>
        )}
      />
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      padding: 16,
      gap: 12,
    },
    headerCard: {
      padding: 16,
      marginBottom: 12,
    },
    tagTitle: {
      fontWeight: "700",
      color: theme.colors.action.primary,
    },
    desc: {
      marginTop: 4,
    },
    statsRow: {
      flexDirection: "row",
      gap: 16,
    },
    postCard: {
      padding: 14,
      marginBottom: 10,
    },
    authorRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 8,
    },
    postTitle: {
      marginBottom: 6,
      fontWeight: "700",
    },
  });
}
