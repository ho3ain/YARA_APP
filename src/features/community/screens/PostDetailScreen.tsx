import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRoute } from '@react-navigation/native';
import {
  communityApi,
  type CommunityPost,
  type CommunityComment,
  type ViolationCategory,
} from '@/src/lib/api/endpoints/community';

export function PostDetailScreen() {
  const route = useRoute();
  const { postId } = route.params as { postId: string };

  const [post, setPost] = useState<CommunityPost | null>(null);
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentBody, setCommentBody] = useState('');
  const [replyingTo, setReplyingTo] = useState<CommunityComment | null>(null);
  const [submittingComment, setSubmittingComment] = useState(false);

  // Report Modal
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [reportCategory, setReportCategory] = useState<ViolationCategory>('HEALTH_MISINFORMATION');
  const [reportDescription, setReportDescription] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const postRes = await communityApi.getPost(postId);
      const commentsRes = await communityApi.listComments(postId);
      setPost(postRes.data || null);
      setComments(commentsRes.data?.items || []);
    } catch (err: any) {
      Alert.alert('خطا', err?.message || 'خطا در بارگذاری مطلب');
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSendComment = async () => {
    if (!commentBody.trim()) return;
    try {
      setSubmittingComment(true);
      await communityApi.createComment(postId, {
        parent_comment_id: replyingTo ? replyingTo.comment_id : undefined,
        body: commentBody.trim(),
      });
      setCommentBody('');
      setReplyingTo(null);
      const res = await communityApi.listComments(postId);
      setComments(res.data?.items || []);
    } catch (err: any) {
      Alert.alert('خطا', err?.message || 'خطا در ثبت نظر');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleSubmitReport = async () => {
    if (!post) return;
    try {
      await communityApi.submitReport(post.community_id, {
        target_type: 'POST',
        target_id: post.post_id,
        violation_category: reportCategory,
        description: reportDescription,
      });
      setReportModalVisible(false);
      setReportDescription('');
      Alert.alert('ثبت شد', 'گزارش شما با موفقیت برای بازبینی ارسال شد');
    } catch (err: any) {
      Alert.alert('خطا', err?.message || 'خطا در ارسال گزارش');
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0284c7" />
      </View>
    );
  }

  if (!post) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>مطلب یافت نشد</Text>
      </View>
    );
  }

  const renderComment = ({ item }: { item: CommunityComment }) => (
    <View style={[styles.commentCard, { marginRight: item.depth * 16 }]}>
      <View style={styles.commentHeader}>
        <Text style={styles.commentAuthor}>
          {item.first_name} {item.last_name}
        </Text>
        <Text style={styles.commentTime}>
          {new Date(item.created_at).toLocaleDateString('fa-IR')}
        </Text>
      </View>
      <Text style={styles.commentBody}>{item.body}</Text>
      {!post.is_comments_locked && item.depth < 3 ? (
        <TouchableOpacity
          style={styles.replyButton}
          onPress={() => setReplyingTo(item)}
        >
          <Text style={styles.replyButtonText}>↩ پاسخ به این نظر</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={comments}
        keyExtractor={(item) => item.comment_id}
        renderItem={renderComment}
        ListHeaderComponent={
          <View style={styles.postSection}>
            <View style={styles.postMeta}>
              <View>
                <Text style={styles.authorTitle}>
                  {post.first_name} {post.last_name}
                </Text>
                <Text style={styles.dateSub}>
                  {new Date(post.published_at || post.created_at).toLocaleDateString('fa-IR')}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.reportBtn}
                onPress={() => setReportModalVisible(true)}
              >
                <Text style={styles.reportBtnText}>⚠️ گزارش تخلف</Text>
              </TouchableOpacity>
            </View>

            {post.title ? <Text style={styles.title}>{post.title}</Text> : null}
            <Text style={styles.body}>{post.body}</Text>

            <View style={styles.divider} />
            <Text style={styles.commentsHeading}>
              نظرات و گفت‌وگوها ({comments.length})
            </Text>
          </View>
        }
        contentContainerStyle={styles.listContent}
      />

      {/* Comment Input */}
      {post.is_comments_locked ? (
        <View style={styles.lockedBox}>
          <Text style={styles.lockedText}>🔒 ثبت نظر برای این مطلب بسته شده است</Text>
        </View>
      ) : (
        <View style={styles.inputBar}>
          {replyingTo ? (
            <View style={styles.replyingBar}>
              <Text style={styles.replyingText}>
                در حال پاسخ به {replyingTo.first_name} {replyingTo.last_name}
              </Text>
              <TouchableOpacity onPress={() => setReplyingTo(null)}>
                <Text style={styles.cancelReply}>✕ لغو</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          <View style={styles.inputRow}>
            <TouchableOpacity
              style={styles.sendButton}
              onPress={handleSendComment}
              disabled={submittingComment || !commentBody.trim()}
            >
              <Text style={styles.sendText}>ارسال</Text>
            </TouchableOpacity>
            <TextInput
              style={styles.input}
              placeholder="دیدگاه خود را بنویسید..."
              value={commentBody}
              onChangeText={setCommentBody}
              multiline
            />
          </View>
        </View>
      )}

      {/* Report Modal */}
      <Modal visible={reportModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>گزارش تخلف محتوا</Text>
            <Text style={styles.modalSub}>لطفاً دلیل گزارش را مشخص کنید:</Text>

            <TouchableOpacity
              style={[
                styles.modalOption,
                reportCategory === 'HEALTH_MISINFORMATION' && styles.modalOptionActive,
              ]}
              onPress={() => setReportCategory('HEALTH_MISINFORMATION')}
            >
              <Text style={styles.modalOptionText}>اطلاعات پزشکی گمراه‌کننده یا خطرناک</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.modalOption,
                reportCategory === 'HARASSMENT' && styles.modalOptionActive,
              ]}
              onPress={() => setReportCategory('HARASSMENT')}
            >
              <Text style={styles.modalOptionText}>آزار، توهین یا تهدید</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.modalOption,
                reportCategory === 'PRIVACY_VIOLATION' && styles.modalOptionActive,
              ]}
              onPress={() => setReportCategory('PRIVACY_VIOLATION')}
            >
              <Text style={styles.modalOptionText}>افشای اطلاعات خصوصی یا محرمانه</Text>
            </TouchableOpacity>

            <TextInput
              style={styles.modalInput}
              placeholder="توضیحات تکمیلی (اختیاری)..."
              value={reportDescription}
              onChangeText={setReportDescription}
              multiline
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalSubmit}
                onPress={handleSubmitReport}
              >
                <Text style={styles.modalSubmitText}>ارسال گزارش</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalCancel}
                onPress={() => setReportModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>انصراف</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { padding: 16, paddingBottom: 100 },
  postSection: { backgroundColor: '#fff', padding: 20, borderRadius: 16, marginBottom: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  postMeta: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  authorTitle: { fontSize: 15, fontWeight: 'bold', color: '#0f172a', textAlign: 'right' },
  dateSub: { fontSize: 12, color: '#94a3b8', textAlign: 'right' },
  reportBtn: { padding: 6, backgroundColor: '#fef2f2', borderRadius: 6 },
  reportBtnText: { color: '#dc2626', fontSize: 11, fontWeight: 'bold' },
  title: { fontSize: 18, fontWeight: 'bold', color: '#0f172a', marginBottom: 10, textAlign: 'right' },
  body: { fontSize: 14, color: '#334155', lineHeight: 24, textAlign: 'right' },
  divider: { height: 1, backgroundColor: '#f1f5f9', marginVertical: 16 },
  commentsHeading: { fontSize: 15, fontWeight: 'bold', color: '#0f172a', textAlign: 'right' },
  commentCard: { backgroundColor: '#fff', padding: 14, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  commentHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', marginBottom: 6 },
  commentAuthor: { fontSize: 13, fontWeight: 'bold', color: '#0f172a' },
  commentTime: { fontSize: 11, color: '#94a3b8' },
  commentBody: { fontSize: 13, color: '#334155', textAlign: 'right', lineHeight: 20 },
  replyButton: { alignSelf: 'flex-start', marginTop: 8 },
  replyButtonText: { fontSize: 12, color: '#0284c7', fontWeight: 'bold' },
  inputBar: { backgroundColor: '#fff', borderTopWidth: 1, borderColor: '#e2e8f0', padding: 12 },
  replyingBar: { flexDirection: 'row-reverse', justifyContent: 'space-between', marginBottom: 8, paddingHorizontal: 4 },
  replyingText: { fontSize: 12, color: '#64748b' },
  cancelReply: { fontSize: 12, color: '#dc2626', fontWeight: 'bold' },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: { flex: 1, backgroundColor: '#f1f5f9', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, textAlign: 'right', maxHeight: 80 },
  sendButton: { backgroundColor: '#0284c7', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
  sendText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  lockedBox: { backgroundColor: '#f8fafc', padding: 16, alignItems: 'center', borderTopWidth: 1, borderColor: '#e2e8f0' },
  lockedText: { color: '#64748b', fontSize: 13 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { backgroundColor: '#fff', borderRadius: 16, padding: 20, width: '100%', maxWidth: 400 },
  modalTitle: { fontSize: 16, fontWeight: 'bold', color: '#0f172a', textAlign: 'right', marginBottom: 4 },
  modalSub: { fontSize: 13, color: '#64748b', textAlign: 'right', marginBottom: 12 },
  modalOption: { padding: 12, borderRadius: 8, backgroundColor: '#f8fafc', marginBottom: 8, borderWidth: 1, borderColor: '#e2e8f0' },
  modalOptionActive: { backgroundColor: '#e0f2fe', borderColor: '#38bdf8' },
  modalOptionText: { fontSize: 13, color: '#0f172a', textAlign: 'right' },
  modalInput: { backgroundColor: '#f1f5f9', borderRadius: 8, padding: 10, fontSize: 13, textAlign: 'right', height: 70, marginTop: 6, marginBottom: 16 },
  modalActions: { flexDirection: 'row-reverse', gap: 10 },
  modalSubmit: { flex: 1, backgroundColor: '#dc2626', padding: 12, borderRadius: 8, alignItems: 'center' },
  modalSubmitText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  modalCancel: { flex: 1, backgroundColor: '#f1f5f9', padding: 12, borderRadius: 8, alignItems: 'center' },
  modalCancelText: { color: '#475569', fontWeight: 'bold', fontSize: 13 },
  errorText: { color: '#dc2626', fontSize: 14 },
});
