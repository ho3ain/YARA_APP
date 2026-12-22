import React, { useCallback, useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Spinner } from "@/src/components/ui/Spinner";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { haptics } from "@/src/lib/haptics";
import {
  communityApi,
  type ProviderFollow,
  type TopicItem,
} from "@/src/lib/api/endpoints/community";
import { navigationRef, Routes } from "@/src/navigation";
import { toPersianDigits } from "@/src/utils/digits";
import Toast from "react-native-toast-message";

type TabType = "doctors" | "communities" | "topics";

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

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function FollowedItemsSheet({ visible, onClose }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const [activeTab, setActiveTab] = useState<TabType>("doctors");
  const [loading, setLoading] = useState(true);

  const [followedDoctors, setFollowedDoctors] = useState<ProviderFollow[]>([]);
  const [joinedCommunities, setJoinedCommunities] = useState<JoinedCommunityItem[]>([]);
  const [followedTopics, setFollowedTopics] = useState<TopicItem[]>([]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [followsRes, membershipsRes, interestsRes] = await Promise.all([
        communityApi.getMyFollows().catch(() => ({ data: [] })),
        communityApi.getMyMemberships().catch(() => ({ data: [] })),
        communityApi.getMyInterests().catch(() => ({ data: { followed_topics: [] } })),
      ]);

      const followsList = (followsRes.data as any)?.items || followsRes.data || [];
      const membershipsList = (membershipsRes.data as any)?.items || membershipsRes.data || [];
      const topicsList = interestsRes.data?.followed_topics || [];

      setFollowedDoctors(Array.isArray(followsList) ? followsList : []);
      setJoinedCommunities(Array.isArray(membershipsList) ? membershipsList : []);
      setFollowedTopics(Array.isArray(topicsList) ? topicsList : []);
    } catch {
      //
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      loadData();
    }
  }, [visible, loadData]);

  // ── Unfollow Doctor ──
  const handleUnfollowDoctor = async (doctorId: string, name: string) => {
    haptics.selection();
    setFollowedDoctors((prev) =>
      prev.filter((d) => (d.provider_user_id || d.id) !== doctorId)
    );
    try {
      await communityApi.unfollowPublisher(doctorId).catch(() => {});
      await communityApi.unfollowProvider(doctorId).catch(() => {});
      Toast.show({
        type: "info",
        text1: "لغو دنبال‌کردن",
        text2: `پزشک ${name} از فهرست دنبال‌شده‌های شما خارج شد.`,
      });
    } catch {
      //
    }
  };

  // ── Leave Community ──
  const handleLeaveCommunity = async (communityId: string, name: string) => {
    haptics.selection();
    setJoinedCommunities((prev) => prev.filter((c) => c.community_id !== communityId));
    try {
      await communityApi.leaveCommunity(communityId).catch(() => {});
      Toast.show({
        type: "info",
        text1: "خروج از کانون",
        text2: `شما از کانون سلامت ${name} خارج شدید.`,
      });
    } catch {
      //
    }
  };

  // ── Unfollow Topic ──
  const handleUnfollowTopic = async (topicId: string, name: string) => {
    haptics.selection();
    setFollowedTopics((prev) => prev.filter((t) => t.topic_id !== topicId));
    try {
      await communityApi.unfollowTopic(topicId).catch(() => {});
      Toast.show({
        type: "info",
        text1: "لغو دنبال‌کردن حوزه",
        text2: `حوزه تخصصی ${name} از فهرست علایق شما حذف شد.`,
      });
    } catch {
      //
    }
  };

  const navigateToDoctor = (docId: string) => {
    haptics.selection();
    onClose();
    navigationRef.navigate(Routes.Root.Professionals, {
      screen: Routes.Professionals.Profile,
      params: { profileId: docId },
    });
  };

  const navigateToCommunity = (commId: string) => {
    haptics.selection();
    onClose();
    navigationRef.navigate(Routes.Root.Community, {
      screen: Routes.Community.Detail,
      params: { communityId: commId },
    });
  };

  const navigateToTopic = (topicId: string) => {
    haptics.selection();
    onClose();
    navigationRef.navigate(Routes.Root.Community, {
      screen: Routes.Community.TopicDetail,
      params: { topicId },
    });
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.modalRoot}>
        {/* Header Bar */}
        <View style={styles.headerBar}>
          <Pressable
            onPress={onClose}
            hitSlop={12}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="بستن"
          >
            <AppIcon name="X" size={20} color={theme.colors.text.primary} />
          </Pressable>

          <View style={styles.headerCenter}>
            <AppText variant="headingSm" weight="bold" color="primary">
              موارد دنبال‌شده
            </AppText>
            <AppText variant="captionSm" color="secondary">
              پزشکان، کانون‌ها و حوزه‌های سلامت شما
            </AppText>
          </View>

          <View style={{ width: 36 }} />
        </View>

        {/* Tab Pills */}
        <View style={styles.tabsRow}>
          {[
            {
              key: "doctors" as TabType,
              label: "پزشکان",
              count: followedDoctors.length,
              icon: "UserCheck",
            },
            {
              key: "communities" as TabType,
              label: "کانون‌ها",
              count: joinedCommunities.length,
              icon: "Users",
            },
            {
              key: "topics" as TabType,
              label: "حوزه‌های سلامت",
              count: followedTopics.length,
              icon: "Stethoscope",
            },
          ].map((t) => {
            const active = activeTab === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => {
                  haptics.selection();
                  setActiveTab(t.key);
                }}
                style={[styles.tabPill, active && styles.tabPillActive]}
              >
                <AppIcon
                  name={t.icon as any}
                  size={14}
                  color={active ? "#FFFFFF" : theme.colors.text.secondary}
                />
                <AppText
                  variant="captionMd"
                  weight={active ? "bold" : "medium"}
                  style={{
                    color: active ? "#FFFFFF" : theme.colors.text.secondary,
                  }}
                >
                  {t.label} ({toPersianDigits(t.count)})
                </AppText>
              </Pressable>
            );
          })}
        </View>

        {/* Content Body */}
        {loading ? (
          <View style={styles.loadingCenter}>
            <Spinner size="lg" />
            <AppText variant="bodySm" color="secondary" style={{ marginTop: 12 }}>
              در حال دریافت موارد دنبال‌شده...
            </AppText>
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Tab 1: Doctors */}
            {activeTab === "doctors" && (
              <View style={styles.itemsWrap}>
                {followedDoctors.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <AppIcon name="UserCheck" size={36} color={theme.colors.text.tertiary} />
                    <AppText variant="bodyMd" weight="bold" color="primary" style={{ marginTop: 8 }}>
                      پزشکی را دنبال نکرده‌اید
                    </AppText>
                    <AppText variant="captionSm" color="secondary" style={{ textAlign: "center", marginTop: 4 }}>
                      با دنبال‌کردن پزشکان، مقالات و پاسخ‌های تخصصی آن‌ها در فید اختصاصی شما نمایش داده می‌شود.
                    </AppText>
                    <Button
                      title="کاوش پزشکان پیشنهادی"
                      variant="outline"
                      size="sm"
                      leftIcon="Compass"
                      onPress={() => {
                        onClose();
                        navigationRef.navigate(Routes.Root.Community, {
                          screen: Routes.Community.SuggestedDoctors,
                        });
                      }}
                      style={{ marginTop: 14 }}
                    />
                  </View>
                ) : (
                  followedDoctors.map((doc: any, idx) => {
                    const docId = doc.provider_user_id || doc.id;
                    const docName =
                      doc.provider_full_name ||
                      `${doc.first_name || ""} ${doc.last_name || ""}`.trim() ||
                      "پزشک متخصص";
                    const docSpecialty = doc.specialty || doc.headline || "پزشک متخصص بالینی";

                    return (
                      <View key={docId || idx} style={styles.itemRow}>
                        <Pressable
                          onPress={() => navigateToDoctor(docId)}
                          style={styles.itemMain}
                        >
                          <View style={styles.avatarCircle}>
                            <AppIcon name="User" size={20} color={theme.colors.action.primary} />
                          </View>
                          <View style={{ flex: 1, marginRight: 10 }}>
                            <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: 4 }}>
                              <AppText variant="bodySm" weight="bold" color="primary">
                                {docName}
                              </AppText>
                              <AppIcon name="CheckCircle2" size={14} color={theme.colors.action.primary} />
                            </View>
                            <AppText variant="captionSm" color="secondary" numberOfLines={1}>
                              {docSpecialty}
                            </AppText>
                          </View>
                        </Pressable>

                        <Button
                          title="لغو دنبال‌کردن"
                          variant="ghost"
                          size="sm"
                          onPress={() => handleUnfollowDoctor(docId, docName)}
                        />
                      </View>
                    );
                  })
                )}
              </View>
            )}

            {/* Tab 2: Communities */}
            {activeTab === "communities" && (
              <View style={styles.itemsWrap}>
                {joinedCommunities.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <AppIcon name="Users" size={36} color={theme.colors.text.tertiary} />
                    <AppText variant="bodyMd" weight="bold" color="primary" style={{ marginTop: 8 }}>
                      در کانونی عضو نیستید
                    </AppText>
                    <AppText variant="captionSm" color="secondary" style={{ textAlign: "center", marginTop: 4 }}>
                      پیوستن به کانون‌ها به شما امکان تبادل نظر با همتایان و دریافت راهنمایی پزشکان ناظر را می‌دهد.
                    </AppText>
                    <Button
                      title="کاوش جوامع سلامت"
                      variant="outline"
                      size="sm"
                      leftIcon="Compass"
                      onPress={() => {
                        onClose();
                        navigationRef.navigate(Routes.Root.Community, {
                          screen: Routes.Community.Discovery,
                        });
                      }}
                      style={{ marginTop: 14 }}
                    />
                  </View>
                ) : (
                  joinedCommunities.map((comm, idx) => (
                    <View key={comm.community_id || idx} style={styles.itemRow}>
                      <Pressable
                        onPress={() => navigateToCommunity(comm.community_id)}
                        style={styles.itemMain}
                      >
                        <View style={styles.avatarCircle}>
                          <AppIcon name="Users" size={20} color={theme.colors.action.primary} />
                        </View>
                        <View style={{ flex: 1, marginRight: 10 }}>
                          <AppText variant="bodySm" weight="bold" color="primary">
                            {comm.name}
                          </AppText>
                          <AppText variant="captionSm" color="secondary">
                            👥 {toPersianDigits(comm.member_count || 0)} عضو • 📝 {toPersianDigits(comm.post_count || 0)} مطلب
                          </AppText>
                        </View>
                      </Pressable>

                      <Button
                        title="ترک کانون"
                        variant="ghost"
                        size="sm"
                        onPress={() => handleLeaveCommunity(comm.community_id, comm.name)}
                      />
                    </View>
                  ))
                )}
              </View>
            )}

            {/* Tab 3: Topics */}
            {activeTab === "topics" && (
              <View style={styles.itemsWrap}>
                {followedTopics.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <AppIcon name="Stethoscope" size={36} color={theme.colors.text.tertiary} />
                    <AppText variant="bodyMd" weight="bold" color="primary" style={{ marginTop: 8 }}>
                      حوزه‌ای دنبال نشده است
                    </AppText>
                    <AppText variant="captionSm" color="secondary" style={{ textAlign: "center", marginTop: 4 }}>
                      حوزه‌های تخصصی پزشکی را انتخاب کنید تا مقالات و پژوهش‌های علمی آن‌ها را دنبال کنید.
                    </AppText>
                    <Button
                      title="مشاهده ۳۰ حوزه تخصصی"
                      variant="outline"
                      size="sm"
                      leftIcon="Grid"
                      onPress={() => {
                        onClose();
                        navigationRef.navigate(Routes.Root.Community, {
                          screen: Routes.Community.Taxonomy,
                        });
                      }}
                      style={{ marginTop: 14 }}
                    />
                  </View>
                ) : (
                  followedTopics.map((topic, idx) => (
                    <View key={topic.topic_id || idx} style={styles.itemRow}>
                      <Pressable
                        onPress={() => navigateToTopic(topic.topic_id)}
                        style={styles.itemMain}
                      >
                        <View style={styles.avatarCircle}>
                          <AppIcon name="Stethoscope" size={20} color={theme.colors.action.primary} />
                        </View>
                        <View style={{ flex: 1, marginRight: 10 }}>
                          <AppText variant="bodySm" weight="bold" color="primary">
                            {topic.name}
                          </AppText>
                          <AppText variant="captionSm" color="secondary">
                            کد بالینی: {topic.code || "H01"}
                          </AppText>
                        </View>
                      </Pressable>

                      <Button
                        title="لغو دنبال‌کردن"
                        variant="ghost"
                        size="sm"
                        onPress={() => handleUnfollowTopic(topic.topic_id, topic.name)}
                      />
                    </View>
                  ))
                )}
              </View>
            )}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    modalRoot: {
      flex: 1,
      backgroundColor: theme.colors.background.surface,
    },
    headerBar: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.subtle,
    },
    closeBtn: {
      padding: 6,
    },
    headerCenter: {
      alignItems: "center",
    },
    tabsRow: {
      flexDirection: "row-reverse",
      paddingHorizontal: 16,
      paddingVertical: 10,
      gap: 8,
      backgroundColor: theme.colors.background.sunken,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.subtle,
    },
    tabPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 20,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.subtle,
      gap: 6,
    },
    tabPillActive: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    loadingCenter: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
    },
    scrollContent: {
      padding: 16,
      paddingBottom: 40,
    },
    itemsWrap: {
      gap: 10,
    },
    itemRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.colors.background.surface,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: theme.isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.06)",
    },
    itemMain: {
      flexDirection: "row-reverse",
      alignItems: "center",
      flex: 1,
    },
    avatarCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: theme.colors.background.sunken,
      alignItems: "center",
      justifyContent: "center",
    },
    emptyCard: {
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
      borderRadius: 16,
      backgroundColor: theme.colors.background.sunken,
      marginTop: 20,
    },
  });
