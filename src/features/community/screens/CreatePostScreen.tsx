import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import {
  communityApi,
  type PostType,
} from '@/src/lib/api/endpoints/community';

export function CreatePostScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute();
  const { communityId } = route.params as { communityId: string };

  const [postType, setPostType] = useState<PostType>('MEMBER_DISCUSSION');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!body.trim()) {
      Alert.alert('خطا', 'متن مطلب نمی‌تواند خالی باشد');
      return;
    }

    try {
      setSubmitting(true);
      await communityApi.createPost(communityId, {
        post_type: postType,
        title: title.trim() || undefined,
        body: body.trim(),
      });
      Alert.alert('موفق', 'مطلب شما با موفقیت منتشر شد', [
        { text: 'تأیید', onPress: () => navigation.goBack() },
      ]);
    } catch (err: any) {
      Alert.alert('خطا', err?.message || 'خطا در ثبت مطلب');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.formCard}>
        <Text style={styles.headerTitle}>ایجاد مطلب جدید</Text>

        {/* Post Type Selector */}
        <Text style={styles.fieldLabel}>نوع مطلب:</Text>
        <View style={styles.typeGrid}>
          <TouchableOpacity
            style={[
              styles.typeOption,
              postType === 'MEMBER_DISCUSSION' && styles.typeOptionActive,
            ]}
            onPress={() => setPostType('MEMBER_DISCUSSION')}
          >
            <Text
              style={[
                styles.typeOptionText,
                postType === 'MEMBER_DISCUSSION' && styles.typeOptionTextActive,
              ]}
            >
              💬 گفت‌وگوی اعضا
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.typeOption,
              postType === 'COMMUNITY_QA' && styles.typeOptionActive,
            ]}
            onPress={() => setPostType('COMMUNITY_QA')}
          >
            <Text
              style={[
                styles.typeOptionText,
                postType === 'COMMUNITY_QA' && styles.typeOptionTextActive,
              ]}
            >
              ❓ پرسش و پاسخ
            </Text>
          </TouchableOpacity>
        </View>

        {/* Title */}
        <Text style={styles.fieldLabel}>عنوان مطلب (اختیاری):</Text>
        <TextInput
          style={styles.input}
          placeholder="عنوان کوتاه برای مطلب..."
          value={title}
          onChangeText={setTitle}
        />

        {/* Body */}
        <Text style={styles.fieldLabel}>متن مطلب:</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="تجربه، پرسش یا نظر خود را با اعضای جامعه در میان بگذارید..."
          value={body}
          onChangeText={setBody}
          multiline
        />

        {/* Notice */}
        <View style={styles.noticeBox}>
          <Text style={styles.noticeText}>
            💡 توجه: مطالب جامعه عمومی است و پرونده پزشکی محسوب نمی‌شود. از درج اطلاعات خصوصی و محرمانه خودداری نمایید.
          </Text>
        </View>

        {/* Submit Button */}
        <TouchableOpacity
          style={styles.submitButton}
          onPress={handleSubmit}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitButtonText}>انتشار مطلب</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  formCard: { backgroundColor: '#fff', margin: 16, padding: 20, borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#0f172a', textAlign: 'right', marginBottom: 16 },
  fieldLabel: { fontSize: 13, fontWeight: '500', color: '#475569', textAlign: 'right', marginBottom: 6, marginTop: 12 },
  typeGrid: { flexDirection: 'row-reverse', gap: 10, marginBottom: 8 },
  typeOption: { flex: 1, padding: 12, borderRadius: 8, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', alignItems: 'center' },
  typeOptionActive: { backgroundColor: '#e0f2fe', borderColor: '#38bdf8' },
  typeOptionText: { fontSize: 13, color: '#475569' },
  typeOptionTextActive: { color: '#0284c7', fontWeight: 'bold' },
  input: { backgroundColor: '#f1f5f9', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, textAlign: 'right' },
  textArea: { height: 140, textAlignVertical: 'top' },
  noticeBox: { backgroundColor: '#fffbeb', padding: 12, borderRadius: 8, marginTop: 16, borderWidth: 1, borderColor: '#fef3c7' },
  noticeText: { fontSize: 12, color: '#92400e', textAlign: 'right', lineHeight: 18 },
  submitButton: { backgroundColor: '#0284c7', paddingVertical: 14, borderRadius: 10, alignItems: 'center', marginTop: 20 },
  submitButtonText: { color: '#fff', fontSize: 15, fontWeight: 'bold' },
});
