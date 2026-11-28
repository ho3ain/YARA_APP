import React, { useCallback, useEffect, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { useNavigation } from "@react-navigation/native";

import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { Card } from "@/src/components/ui/Card";
import { Input } from "@/src/components/ui/Input";
import { AppText } from "@/src/components/ui/AppText";
import { Spinner } from "@/src/components/ui/Spinner";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { haptics } from "@/src/lib/haptics";
import {
  communityApi,
  type Community,
} from "@/src/lib/api/endpoints/community";

const CATEGORIES = [
  { label: "همه دسته‌ها", value: "" },
  { label: "سلامت عمومی", value: "GENERAL_HEALTH" },
  { label: "قلب و عروق", value: "CARDIOLOGY" },
  { label: "غدد و دیابت", value: "ENDOCRINOLOGY" },
  { label: "تغذیه و رژیم", value: "NUTRITION" },
  { label: "روانشناسی", value: "PSYCHOLOGY" },
  { label: "دارودرمانی", value: "PHARMACOTHERAPY" },
];

export function CommunityDiscoveryScreen() {
  const navigation = useNavigation<any>();
  const theme = useAppTheme();
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await communityApi.discoverCommunities({
        category: category || undefined,
        search: search || undefined,
      });
      setCommunities(res.data?.items || []);
    } catch {
      setError("خطا در بارگذاری جامعه‌های سلامت");
    } finally {
      setLoading(false);
    }
  }, [category, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const renderCommunityItem = ({ item }: { item: Community }) => (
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
            {item.category}
          </AppText>
        </View>
      </View>
      {item.description ? (
        <AppText
          variant="bodySm"
          color="secondary"
          numberOfLines={2}
          style={{ marginTop: theme.spacing.xs, lineHeight: 20 }}
        >
          {item.description}
        </AppText>
      ) : null}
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
        <AppText variant="captionMd" color="tertiary">
          {item.access_mode === "PUBLIC"
            ? "🌐 عمومی"
            : item.access_mode === "APPROVAL_REQUIRED"
            ? "🔒 نیازمند تأیید"
            : "✉️ با دعوتنامه"}
        </AppText>
      </View>
    </Card>
  );

  return (
    <Screen scrollable={false}>
      <Header
        title="کشف جامعه‌های سلامت"
        showBack
        onBackPress={() => navigation.goBack()}
      />

      {/* Search Header */}
      <View style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.xs }}>
        <Input
          placeholder="جست‌وجوی جامعه سلامت..."
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={loadData}
          leftIcon="Search"
          containerStyle={{ marginBottom: theme.spacing.xs }}
        />
      </View>

      {/* Category Pills */}
      <View style={{ paddingVertical: theme.spacing.xs, paddingHorizontal: theme.spacing.lg }}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={CATEGORIES}
          keyExtractor={(item) => item.value}
          renderItem={({ item }) => {
            const isActive = category === item.value;
            return (
              <Pressable
                onPress={() => {
                  haptics.selection();
                  setCategory(item.value);
                }}
                style={({ pressed }) => ({
                  paddingHorizontal: theme.spacing.md,
                  paddingVertical: theme.spacing.xs,
                  borderRadius: theme.radius.pill,
                  backgroundColor: isActive
                    ? theme.colors.action.primary
                    : theme.colors.background.tinted,
                  marginEnd: theme.spacing.xs,
                  opacity: pressed ? theme.motion.pressed.opacity : 1,
                })}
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
        ) : (
          <FlatList
            data={communities}
            keyExtractor={(item) => item.community_id}
            renderItem={renderCommunityItem}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingVertical: theme.spacing.md }}
            ListEmptyComponent={
              <EmptyState
                title="جامعه‌ای یافت نشد"
                message="هیچ جامعه سلامتی با مشخصات واردشده پیدا نشد."
              />
            }
          />
        )}
      </View>
    </Screen>
  );
}
