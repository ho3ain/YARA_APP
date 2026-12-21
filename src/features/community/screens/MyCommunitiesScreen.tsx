import React, { useCallback, useEffect, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { useNavigation } from "@react-navigation/native";

import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { Card } from "@/src/components/ui/Card";
import { AppText } from "@/src/components/ui/AppText";
import { Spinner } from "@/src/components/ui/Spinner";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { haptics } from "@/src/lib/haptics";
import {
  communityApi,
  type ProviderFollow,
} from "@/src/lib/api/endpoints/community";

interface JoinedCommunityItem {
  membership_id: string;
  role: string;
  membership_status: string;
  community_id: string;
  name: string;
  slug: string;
  category: string;
  member_count: number;
  post_count: number;
  provider_first_name?: string;
  provider_last_name?: string;
  provider_title?: string;
}

export function MyCommunitiesScreen() {
  const navigation = useNavigation<any>();
  const theme = useAppTheme();
  const [tab, setTab] = useState<"JOINED" | "FOLLOWS">("JOINED");
  const [joined, setJoined] = useState<JoinedCommunityItem[]>([]);
  const [follows, setFollows] = useState<ProviderFollow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [membershipsRes, followsRes] = await Promise.all([
        communityApi.getMyMemberships(),
        communityApi.getMyFollows(),
      ]);
      setJoined((membershipsRes.data as any)?.items || membershipsRes.data || []);
      setFollows((followsRes.data as any)?.items || followsRes.data || []);
    } catch {
      setError("خطا در بارگذاری اطلاعات");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const renderJoined = ({ item }: { item: JoinedCommunityItem }) => (
    <Card
      variant="default"
      padding="md"
      interactive
      onPress={() => {
        haptics.selection();
        navigation.navigate("CommunityDetail", { communityId: item.community_id });
      }}
      style={{ marginBottom: theme.spacing.sm }}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
        <View style={{ flex: 1 }}>
          <AppText variant="headingSm" color="primary">
            {item.name}
          </AppText>
          <AppText variant="captionMd" color="secondary" style={{ marginTop: theme.spacing[2] }}>
            {item.provider_title} {item.provider_first_name} {item.provider_last_name}
          </AppText>
        </View>
        <View
          style={{
            backgroundColor: theme.colors.action.primarySoft,
            paddingHorizontal: theme.spacing.xs,
            paddingVertical: theme.spacing[2],
            borderRadius: theme.radius.sm,
          }}
        >
          <AppText variant="captionSm" weight="medium" style={{ color: theme.colors.action.primary }}>
            {item.role === "OWNER" ? "مالک" : item.role === "MODERATOR" ? "مدیر" : "عضو"}
          </AppText>
        </View>
      </View>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          marginTop: theme.spacing.sm,
          paddingTop: theme.spacing.xs,
          borderTopWidth: 1,
          borderColor: theme.colors.border.secondary,
        }}
      >
        <AppText variant="captionMd" color="tertiary">
          👥 {item.member_count} عضو
        </AppText>
        <AppText variant="captionMd" color="tertiary">
          📝 {item.post_count} مطلب
        </AppText>
      </View>
    </Card>
  );

  const renderFollow = ({ item }: { item: ProviderFollow }) => (
    <Card
      variant="default"
      padding="md"
      style={{ marginBottom: theme.spacing.sm }}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
        <View style={{ flex: 1 }}>
          <AppText variant="headingSm" color="primary">
            {item.title} {item.first_name} {item.last_name}
          </AppText>
          <AppText variant="captionMd" color="secondary" style={{ marginTop: theme.spacing[2] }}>
            {item.specialty || "متخصص سلامت"}
          </AppText>
        </View>
      </View>
      {item.community_id ? (
        <Pressable
          onPress={() => {
            haptics.selection();
            navigation.navigate("CommunityDetail", { communityId: item.community_id });
          }}
          style={({ pressed }) => ({
            marginTop: theme.spacing.sm,
            opacity: pressed ? theme.motion.pressed.opacity : 1,
          })}
        >
          <AppText variant="labelSm" color="primary" weight="semibold">
            مشاهده جامعه سلامت ➔
          </AppText>
        </Pressable>
      ) : null}
    </Card>
  );

  return (
    <Screen contentPadding={0} edges={["top"]} scrollable={false}>
      <Header
        title="جامعه‌های من"
        showBack
        onBackPress={() => navigation.goBack()}
      />

      {/* Tabs */}
      <View
        style={{
          flexDirection: "row",
          backgroundColor: theme.colors.background.surface,
          borderBottomWidth: 1,
          borderColor: theme.colors.border.secondary,
        }}
      >
        <Pressable
          style={({ pressed }) => ({
            flex: 1,
            paddingVertical: theme.spacing.sm,
            alignItems: "center",
            borderBottomWidth: tab === "JOINED" ? 2 : 0,
            borderColor: theme.colors.action.primary,
            opacity: pressed ? theme.motion.pressed.opacity : 1,
          })}
          onPress={() => {
            haptics.selection();
            setTab("JOINED");
          }}
        >
          <AppText
            variant="labelMd"
            color={tab === "JOINED" ? "primary" : "secondary"}
            weight={tab === "JOINED" ? "bold" : "regular"}
          >
            جامعه‌های عضو شده ({joined.length})
          </AppText>
        </Pressable>

        <Pressable
          style={({ pressed }) => ({
            flex: 1,
            paddingVertical: theme.spacing.sm,
            alignItems: "center",
            borderBottomWidth: tab === "FOLLOWS" ? 2 : 0,
            borderColor: theme.colors.action.primary,
            opacity: pressed ? theme.motion.pressed.opacity : 1,
          })}
          onPress={() => {
            haptics.selection();
            setTab("FOLLOWS");
          }}
        >
          <AppText
            variant="labelMd"
            color={tab === "FOLLOWS" ? "primary" : "secondary"}
            weight={tab === "FOLLOWS" ? "bold" : "regular"}
          >
            پزشکان دنبال‌شده ({follows.length})
          </AppText>
        </Pressable>
      </View>

      <View style={{ flex: 1, paddingHorizontal: theme.spacing.lg }}>
        {error ? (
          <View style={{ marginVertical: theme.spacing.md }}>
            <ErrorBanner message={error} actionLabel="تلاش دوباره" onAction={loadData} />
          </View>
        ) : null}

        {loading ? (
          <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
            <Spinner size="large" />
          </View>
        ) : tab === "JOINED" ? (
          <FlatList
            data={joined}
            keyExtractor={(item) => item.membership_id}
            renderItem={renderJoined}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingVertical: theme.spacing.md }}
            ListEmptyComponent={
              <EmptyState
                title="هنوز عضو جامعه‌ای نشده‌اید"
                message="از بخش کشف جامعه‌ها می‌توانید به جوامع تخصصی سلامت بپیوندید."
              />
            }
          />
        ) : (
          <FlatList
            data={follows}
            keyExtractor={(item) => item.follow_id}
            renderItem={renderFollow}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingVertical: theme.spacing.md }}
            ListEmptyComponent={
              <EmptyState
                title="هنوز پزشکی را دنبال نکرده‌اید"
                message="می‌توانید پزشکان و متخصصان مورد نظر خود را دنبال کنید."
              />
            }
          />
        )}
      </View>
    </Screen>
  );
}
