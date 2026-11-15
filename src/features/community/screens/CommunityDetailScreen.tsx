import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import {
  communityApi,
  type Community,
} from '@/src/lib/api/endpoints/community';

export function CommunityDetailScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute();
  const { communityId } = route.params as { communityId: string };

  const [community, setCommunity] = useState<Community | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDetails = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await communityApi.getCommunity(communityId);
      setCommunity(res.data || null);
    } catch (err: any) {
      setError(err?.message || 'خطا در بارگذاری اطلاعات جامعه');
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
      if (community.my_membership?.status === 'ACTIVE') {
        await communityApi.leaveCommunity(community.community_id);
        Alert.alert('موفق', 'شما از جامعه خارج شدید');
      } else {
        await communityApi.joinCommunity(community.community_id);
        Alert.alert('موفق', 'درخواست یا عضویت شما با موفقیت ثبت شد');
      }
      loadDetails();
    } catch (err: any) {
      Alert.alert('خطا', err?.message || 'عملیات با خطا مواجه شد');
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
      Alert.alert('خطا', err?.message || 'خطا در تغییر وضعیت دنبال‌کردن');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#0284c7" />
      </View>
    );
  }

  if (!community) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>جامعه یافت نشد</Text>
      </View>
    );
  }

  const isStaff =
    community.my_membership?.role === 'OWNER' ||
    community.my_membership?.role === 'MODERATOR';

  return (
    <ScrollView style={styles.container}>
      {/* Community Header */}
      <View style={styles.headerCard}>
        <Text style={styles.communityName}>{community.name}</Text>
        <Text style={styles.categoryBadge}>{community.category}</Text>

        <View style={styles.providerRow}>
          <Text style={styles.providerName}>
            مالک: {community.provider_title} {community.provider_first_name} {community.provider_last_name}
          </Text>
          <TouchableOpacity
            style={[styles.followButton, community.is_following_provider && styles.followingButton]}
            onPress={handleToggleFollow}
            disabled={actionLoading}
          >
            <Text style={[styles.followText, community.is_following_provider && styles.followingText]}>
              {community.is_following_provider ? '✓ دنبال می‌کنید' : '+ دنبال کردن پزشک'}
            </Text>
          </TouchableOpacity>
        </View>

        {community.description ? (
          <Text style={styles.description}>{community.description}</Text>
        ) : null}

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{community.member_count}</Text>
            <Text style={styles.statLabel}>اعضا</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{community.post_count}</Text>
            <Text style={styles.statLabel}>مطالب</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>
              {community.access_mode === 'PUBLIC'
                ? 'عمومی'
                : community.access_mode === 'APPROVAL_REQUIRED'
                ? 'تأییدی'
                : 'دعوتی'}
            </Text>
            <Text style={styles.statLabel}>سطح دسترسی</Text>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[
              styles.joinButton,
              community.my_membership?.status === 'ACTIVE' && styles.leaveButton,
            ]}
            onPress={handleJoinLeave}
            disabled={actionLoading}
          >
            <Text
              style={[
                styles.joinText,
                community.my_membership?.status === 'ACTIVE' && styles.leaveText,
              ]}
            >
              {community.my_membership?.status === 'ACTIVE'
                ? 'خروج از جامعه'
                : community.my_membership?.status === 'PENDING_APPROVAL'
                ? '⏳ در انتظار تأیید'
                : '+ عضویت در جامعه'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.feedButton}
            onPress={() => navigation.navigate('CommunityFeed', { communityId: community.community_id })}
          >
            <Text style={styles.feedButtonText}>مشاهده مطالب و گفت‌وگوها ➔</Text>
          </TouchableOpacity>
        </View>

        {isStaff ? (
          <TouchableOpacity
            style={styles.modButton}
            onPress={() => navigation.navigate('CommunityModeration', { communityId: community.community_id })}
          >
            <Text style={styles.modButtonText}>🛡️ پنل مدیریت جامعه و گزارش‌ها</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Rules Section */}
      {community.rules && community.rules.length > 0 ? (
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>📜 قوانین و راهنمای جامعه</Text>
          {community.rules.map((rule, idx) => (
            <View key={rule.id || idx} style={styles.ruleItem}>
              <Text style={styles.ruleTitle}>
                {idx + 1}. {rule.title}
              </Text>
              <Text style={styles.ruleDesc}>{rule.description}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {/* Notification Preferences Link */}
      <TouchableOpacity
        style={styles.settingsRow}
        onPress={() => navigation.navigate('CommunityNotifications', { communityId: community.community_id })}
      >
        <Text style={styles.settingsText}>🔔 تنظیمات اعلان‌های این جامعه</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  headerCard: { backgroundColor: '#fff', padding: 20, margin: 16, borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  communityName: { fontSize: 20, fontWeight: 'bold', color: '#0f172a', textAlign: 'right' },
  categoryBadge: { fontSize: 12, color: '#0284c7', backgroundColor: '#e0f2fe', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, alignSelf: 'flex-end', marginTop: 6 },
  providerRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderColor: '#f1f5f9' },
  providerName: { fontSize: 14, color: '#334155', fontWeight: '500' },
  followButton: { backgroundColor: '#f1f5f9', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  followingButton: { backgroundColor: '#e0f2fe' },
  followText: { fontSize: 12, color: '#0f172a' },
  followingText: { color: '#0284c7', fontWeight: 'bold' },
  description: { fontSize: 14, color: '#475569', marginTop: 12, textAlign: 'right', lineHeight: 22 },
  statsRow: { flexDirection: 'row-reverse', justifyContent: 'space-around', marginTop: 16, backgroundColor: '#f8fafc', padding: 12, borderRadius: 12 },
  statBox: { alignItems: 'center' },
  statNum: { fontSize: 16, fontWeight: 'bold', color: '#0f172a' },
  statLabel: { fontSize: 11, color: '#64748b', marginTop: 2 },
  actionRow: { flexDirection: 'row-reverse', marginTop: 16, gap: 10 },
  joinButton: { flex: 1, backgroundColor: '#0284c7', paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  leaveButton: { backgroundColor: '#fee2e2' },
  joinText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  leaveText: { color: '#dc2626', fontWeight: 'bold', fontSize: 14 },
  feedButton: { flex: 1.5, backgroundColor: '#f1f5f9', paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  feedButtonText: { color: '#0f172a', fontWeight: '500', fontSize: 13 },
  modButton: { backgroundColor: '#f8fafc', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#cbd5e1', marginTop: 12, alignItems: 'center' },
  modButtonText: { color: '#334155', fontWeight: 'bold', fontSize: 13 },
  sectionCard: { backgroundColor: '#fff', padding: 20, marginHorizontal: 16, marginBottom: 16, borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#0f172a', textAlign: 'right', marginBottom: 12 },
  ruleItem: { marginBottom: 10 },
  ruleTitle: { fontSize: 14, fontWeight: 'bold', color: '#334155', textAlign: 'right' },
  ruleDesc: { fontSize: 13, color: '#64748b', textAlign: 'right', marginTop: 2, lineHeight: 18 },
  settingsRow: { backgroundColor: '#fff', padding: 16, marginHorizontal: 16, marginBottom: 30, borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', alignItems: 'center' },
  settingsText: { fontSize: 14, color: '#0284c7', fontWeight: '500' },
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { color: '#dc2626', fontSize: 14 },
});
