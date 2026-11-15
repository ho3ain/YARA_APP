import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import {
  communityApi,
  type CommunityPost,
  type PostType,
} from '@/src/lib/api/endpoints/community';

const POST_TYPES: Array<{ label: string; value: PostType | '' }> = [
  { label: 'همه مطالب', value: '' },
  { label: '📢 اطلاعیه‌ها', value: 'ANNOUNCEMENT' },
  { label: '📚 مطالب آموزشی', value: 'EDUCATIONAL_POST' },
  { label: '❓ پرسش و پاسخ', value: 'COMMUNITY_QA' },
  { label: '💬 گفت‌وگوی اعضا', value: 'MEMBER_DISCUSSION' },
];

export function CommunityFeedScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute();
  const { communityId } = (route.params as { communityId?: string }) || {};

  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedType, setSelectedType] = useState<PostType | ''>('');
  const [error, setError] = useState<string | null>(null);

  const loadFeed = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      if (communityId) {
        const res = await communityApi.listCommunityPosts(communityId, {
          post_type: selectedType || undefined,
        });
        setPosts(res.data?.items || []);
      } else {
        const res = await communityApi.getHomeFeed();
        setPosts(res.data?.items || []);
      }
    } catch (err: any) {
      setError(err?.message || 'خطا در بارگذاری فید');
    } finally {
      setLoading(false);
    }
  }, [communityId, selectedType]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  const renderPostItem = ({ item }: { item: CommunityPost }) => (
    <TouchableOpacity
      style={[styles.postCard, item.is_pinned && styles.pinnedCard]}
      onPress={() => navigation.navigate('PostDetail', { postId: item.post_id })}
    >
      {item.is_pinned ? (
        <View style={styles.pinnedBanner}>
          <Text style={styles.pinnedBannerText}>📌 سنجاق‌شده توسط مدیر</Text>
        </View>
      ) : null}

      <View style={styles.postHeader}>
        <View style={styles.authorInfo}>
          <Text style={styles.authorName}>
            {item.first_name} {item.last_name}
          </Text>
          <Text style={styles.roleTag}>
            {item.author_role === 'OWNER'
              ? '👑 مالک جامعه'
              : item.author_role === 'MODERATOR'
              ? '🛡️ مدیر'
              : 'عضو'}
          </Text>
        </View>
        <Text style={styles.typeBadge}>{item.post_type}</Text>
      </View>

      {item.title ? <Text style={styles.postTitle}>{item.title}</Text> : null}
      <Text style={styles.postSnippet} numberOfLines={3}>
        {item.body}
      </Text>

      <View style={styles.footerRow}>
        <Text style={styles.footerStat}>💬 {item.comments_count} نظر</Text>
        <Text style={styles.footerStat}>👁️ {item.views_count} بازدید</Text>
        <Text style={styles.footerDate}>
          {new Date(item.published_at || item.created_at).toLocaleDateString('fa-IR')}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Type filter pills */}
      <View style={styles.filterScroll}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={POST_TYPES}
          keyExtractor={(item) => item.value || 'ALL'}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[
                styles.filterPill,
                selectedType === item.value && styles.filterPillActive,
              ]}
              onPress={() => setSelectedType(item.value)}
            >
              <Text
                style={[
                  styles.filterText,
                  selectedType === item.value && styles.filterTextActive,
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
          data={posts}
          keyExtractor={(item) => item.post_id}
          renderItem={renderPostItem}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>مطلبی برای نمایش وجود ندارد</Text>
            </View>
          }
        />
      )}

      {/* Floating Action Button for Create Post */}
      {communityId ? (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => navigation.navigate('CreatePost', { communityId })}
        >
          <Text style={styles.fabText}>✏️ مطلب جدید</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  filterScroll: { paddingVertical: 10, paddingHorizontal: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#e2e8f0' },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    marginRight: 8,
  },
  filterPillActive: { backgroundColor: '#0284c7' },
  filterText: { fontSize: 13, color: '#475569' },
  filterTextActive: { color: '#fff', fontWeight: 'bold' },
  listContent: { padding: 16, paddingBottom: 80 },
  postCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  pinnedCard: { borderColor: '#38bdf8', borderWidth: 1.5 },
  pinnedBanner: {
    backgroundColor: '#f0f9ff',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 4,
    marginBottom: 8,
    alignSelf: 'flex-end',
  },
  pinnedBannerText: { fontSize: 11, color: '#0284c7', fontWeight: 'bold' },
  postHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  authorInfo: { alignItems: 'flex-end' },
  authorName: { fontSize: 14, fontWeight: 'bold', color: '#0f172a' },
  roleTag: { fontSize: 11, color: '#64748b' },
  typeBadge: { fontSize: 11, color: '#0284c7', backgroundColor: '#e0f2fe', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  postTitle: { fontSize: 15, fontWeight: 'bold', color: '#0f172a', marginTop: 10, textAlign: 'right' },
  postSnippet: { fontSize: 13, color: '#334155', marginTop: 6, textAlign: 'right', lineHeight: 20 },
  footerRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderColor: '#f1f5f9',
  },
  footerStat: { fontSize: 12, color: '#64748b' },
  footerDate: { fontSize: 11, color: '#94a3b8' },
  fab: {
    position: 'absolute',
    bottom: 24,
    left: 24,
    backgroundColor: '#0284c7',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 6,
    elevation: 4,
  },
  fabText: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyContainer: { alignItems: 'center', marginTop: 40 },
  emptyText: { color: '#94a3b8', fontSize: 14 },
  errorBox: { margin: 16, padding: 12, backgroundColor: '#fef2f2', borderRadius: 8 },
  errorText: { color: '#dc2626', fontSize: 13, textAlign: 'right' },
});
