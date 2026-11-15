import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  communityApi,
  type ProviderFollow,
} from '@/src/lib/api/endpoints/community';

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
  const [tab, setTab] = useState<'JOINED' | 'FOLLOWS'>('JOINED');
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
      setJoined(membershipsRes.data || []);
      setFollows(followsRes.data || []);
    } catch (err: any) {
      setError(err?.message || 'خطا در بارگذاری اطلاعات');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const renderJoined = ({ item }: { item: JoinedCommunityItem }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => navigation.navigate('CommunityDetail', { communityId: item.community_id })}
    >
      <View style={styles.cardHeader}>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>{item.name}</Text>
          <Text style={styles.sub}>
            {item.provider_title} {item.provider_first_name} {item.provider_last_name}
          </Text>
        </View>
        <Text style={styles.roleBadge}>
          {item.role === 'OWNER' ? '👑 مالک' : item.role === 'MODERATOR' ? '🛡️ مدیر' : 'عضو'}
        </Text>
      </View>
      <View style={styles.footerRow}>
        <Text style={styles.footerStat}>👥 {item.member_count} عضو</Text>
        <Text style={styles.footerStat}>📝 {item.post_count} مطلب</Text>
      </View>
    </TouchableOpacity>
  );

  const renderFollow = ({ item }: { item: ProviderFollow }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>
            {item.title} {item.first_name} {item.last_name}
          </Text>
          <Text style={styles.sub}>{item.specialty || 'متخصص سلامت'}</Text>
        </View>
      </View>
      {item.community_id ? (
        <TouchableOpacity
          style={styles.communityLink}
          onPress={() => navigation.navigate('CommunityDetail', { communityId: item.community_id })}
        >
          <Text style={styles.communityLinkText}>مشاهده جامعه سلامت ➔</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabItem, tab === 'JOINED' && styles.tabItemActive]}
          onPress={() => setTab('JOINED')}
        >
          <Text style={[styles.tabText, tab === 'JOINED' && styles.tabTextActive]}>
            جامعه‌های عضو شده ({joined.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabItem, tab === 'FOLLOWS' && styles.tabItemActive]}
          onPress={() => setTab('FOLLOWS')}
        >
          <Text style={[styles.tabText, tab === 'FOLLOWS' && styles.tabTextActive]}>
            پزشکان دنبال‌شده ({follows.length})
          </Text>
        </TouchableOpacity>
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#0284c7" />
        </View>
      ) : tab === 'JOINED' ? (
        <FlatList
          data={joined}
          keyExtractor={(item) => item.membership_id}
          renderItem={renderJoined}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyText}>هنوز عضو جامعه‌ای نشده‌اید</Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={follows}
          keyExtractor={(item) => item.follow_id}
          renderItem={renderFollow}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyText}>هنوز پزشکی را دنبال نکرده‌اید</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  tabBar: { flexDirection: 'row-reverse', backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#e2e8f0' },
  tabItem: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabItemActive: { borderBottomWidth: 2, borderColor: '#0284c7' },
  tabText: { fontSize: 13, color: '#64748b' },
  tabTextActive: { color: '#0284c7', fontWeight: 'bold' },
  list: { padding: 16 },
  card: { backgroundColor: '#fff', padding: 16, borderRadius: 12, marginBottom: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  cardHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'flex-start' },
  titleWrap: { flex: 1, alignItems: 'flex-end' },
  title: { fontSize: 15, fontWeight: 'bold', color: '#0f172a' },
  sub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  roleBadge: { fontSize: 11, color: '#0284c7', backgroundColor: '#e0f2fe', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  footerRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderColor: '#f1f5f9' },
  footerStat: { fontSize: 12, color: '#64748b' },
  communityLink: { marginTop: 10, alignSelf: 'flex-start' },
  communityLinkText: { fontSize: 12, color: '#0284c7', fontWeight: 'bold' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  empty: { alignItems: 'center', marginTop: 40 },
  emptyText: { color: '#94a3b8', fontSize: 14 },
  errorBox: { margin: 16, padding: 12, backgroundColor: '#fef2f2', borderRadius: 8 },
  errorText: { color: '#dc2626', fontSize: 13, textAlign: 'right' },
});
