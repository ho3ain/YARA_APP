import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  communityApi,
  type Community,
} from '@/src/lib/api/endpoints/community';

const CATEGORIES = [
  { label: 'همه دسته‌ها', value: '' },
  { label: 'سلامت عمومی', value: 'GENERAL_HEALTH' },
  { label: 'قلب و عروق', value: 'CARDIOLOGY' },
  { label: 'غدد و دیابت', value: 'ENDOCRINOLOGY' },
  { label: 'تغذیه و رژیم', value: 'NUTRITION' },
  { label: 'روانشناسی', value: 'PSYCHOLOGY' },
  { label: 'دارودرمانی', value: 'PHARMACOTHERAPY' },
];

export function CommunityDiscoveryScreen() {
  const navigation = useNavigation<any>();
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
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
    } catch (err: any) {
      setError(err?.message || 'خطا در بارگذاری جامعه‌ها');
    } finally {
      setLoading(false);
    }
  }, [category, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleFollow = async (providerUserId: string) => {
    try {
      await communityApi.followProvider(providerUserId);
      loadData();
    } catch (err: any) {
      setError(err?.message || 'خطا در دنبال‌کردن');
    }
  };

  const renderCommunityItem = ({ item }: { item: Community }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => navigation.navigate('CommunityDetail', { communityId: item.community_id })}
    >
      <View style={styles.cardHeader}>
        <View style={styles.titleContainer}>
          <Text style={styles.communityName}>{item.name}</Text>
          <Text style={styles.providerName}>
            {item.provider_title} {item.provider_first_name} {item.provider_last_name}
          </Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{item.category}</Text>
        </View>
      </View>
      {item.description ? (
        <Text style={styles.description} numberOfLines={2}>
          {item.description}
        </Text>
      ) : null}
      <View style={styles.statsRow}>
        <Text style={styles.statText}>👥 {item.member_count} عضو</Text>
        <Text style={styles.statText}>📝 {item.post_count} مطلب</Text>
        <Text style={styles.statText}>
          {item.access_mode === 'PUBLIC'
            ? '🌐 عمومی'
            : item.access_mode === 'APPROVAL_REQUIRED'
            ? '🔒 نیازمند تأیید'
            : '✉️ با دعوتنامه'}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Search Header */}
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="جست‌وجوی جامعه سلامت..."
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={loadData}
        />
      </View>

      {/* Category Pills */}
      <View style={styles.categoryScroll}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={CATEGORIES}
          keyExtractor={(item) => item.value}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[
                styles.categoryPill,
                category === item.value && styles.categoryPillActive,
              ]}
              onPress={() => setCategory(item.value)}
            >
              <Text
                style={[
                  styles.categoryText,
                  category === item.value && styles.categoryTextActive,
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          )}
        />
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color="#0284c7" />
        </View>
      ) : (
        <FlatList
          data={communities}
          keyExtractor={(item) => item.community_id}
          renderItem={renderCommunityItem}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>جامعه‌ای با این مشخصات یافت نشد</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  searchContainer: { padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#e2e8f0' },
  searchInput: {
    height: 44,
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
    textAlign: 'right',
  },
  categoryScroll: { paddingVertical: 10, paddingHorizontal: 12, backgroundColor: '#fff' },
  categoryPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    marginRight: 8,
  },
  categoryPillActive: { backgroundColor: '#0284c7' },
  categoryText: { fontSize: 13, color: '#475569' },
  categoryTextActive: { color: '#fff', fontWeight: 'bold' },
  listContent: { padding: 16 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 2,
  },
  cardHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'flex-start' },
  titleContainer: { flex: 1, alignItems: 'flex-end' },
  communityName: { fontSize: 16, fontWeight: 'bold', color: '#0f172a' },
  providerName: { fontSize: 13, color: '#64748b', marginTop: 2 },
  badge: { backgroundColor: '#e0f2fe', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  badgeText: { fontSize: 11, color: '#0284c7', fontWeight: 'bold' },
  description: { fontSize: 13, color: '#334155', marginTop: 8, textAlign: 'right', lineHeight: 20 },
  statsRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: '#f1f5f9',
  },
  statText: { fontSize: 12, color: '#64748b' },
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyContainer: { alignItems: 'center', marginTop: 40 },
  emptyText: { color: '#94a3b8', fontSize: 14 },
  errorBox: { margin: 16, padding: 12, backgroundColor: '#fef2f2', borderRadius: 8 },
  errorText: { color: '#dc2626', fontSize: 13, textAlign: 'right' },
});
