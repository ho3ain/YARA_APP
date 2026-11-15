import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRoute } from '@react-navigation/native';
import {
  communityApi,
  type CommunityNotificationPreferences,
} from '@/src/lib/api/endpoints/community';

export function CommunityNotificationsScreen() {
  const route = useRoute();
  const { communityId } = route.params as { communityId: string };

  const [prefs, setPrefs] = useState<CommunityNotificationPreferences>({
    announcements_enabled: true,
    educational_enabled: true,
    comments_enabled: true,
    mentions_enabled: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadPrefs = useCallback(async () => {
    try {
      setLoading(true);
      const res = await communityApi.getNotificationPreferences(communityId);
      setPrefs(res.data || {
        announcements_enabled: true,
        educational_enabled: true,
        comments_enabled: true,
        mentions_enabled: true,
      });
    } catch (err: any) {
      Alert.alert('خطا', err?.message || 'خطا در بارگذاری تنظیمات اعلان');
    } finally {
      setLoading(false);
    }
  }, [communityId]);

  useEffect(() => {
    loadPrefs();
  }, [loadPrefs]);

  const handleToggle = async (key: keyof CommunityNotificationPreferences, val: boolean) => {
    const updated = { ...prefs, [key]: val };
    setPrefs(updated);
    try {
      setSaving(true);
      await communityApi.updateNotificationPreferences(communityId, { [key]: val });
    } catch (err: any) {
      Alert.alert('خطا', err?.message || 'خطا در ذخیره تنظیمات');
      // Revert
      setPrefs(prefs);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0284c7" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>تنظیمات دریافت اعلان‌ها</Text>
        <Text style={styles.sub}>
          می‌توانید مشخص کنید چه نوع رویدادهایی از این جامعه برای شما اعلان پیامکی/پوش ارسال شود.
        </Text>

        <View style={styles.settingRow}>
          <Switch
            value={prefs.announcements_enabled}
            onValueChange={(val) => handleToggle('announcements_enabled', val)}
            trackColor={{ false: '#cbd5e1', true: '#38bdf8' }}
            thumbColor={prefs.announcements_enabled ? '#0284c7' : '#f1f5f9'}
          />
          <View style={styles.textWrap}>
            <Text style={styles.settingLabel}>📢 اطلاعیه‌های مهم پزشک</Text>
            <Text style={styles.settingDesc}>اخبار، رویدادها و تغییرات برنامه کاری</Text>
          </View>
        </View>

        <View style={styles.settingRow}>
          <Switch
            value={prefs.educational_enabled}
            onValueChange={(val) => handleToggle('educational_enabled', val)}
            trackColor={{ false: '#cbd5e1', true: '#38bdf8' }}
            thumbColor={prefs.educational_enabled ? '#0284c7' : '#f1f5f9'}
          />
          <View style={styles.textWrap}>
            <Text style={styles.settingLabel}>📚 مطالب آموزشی و سلامت</Text>
            <Text style={styles.settingDesc}>راهنماها و مقالات تاییدشده توسط متخصص</Text>
          </View>
        </View>

        <View style={styles.settingRow}>
          <Switch
            value={prefs.comments_enabled}
            onValueChange={(val) => handleToggle('comments_enabled', val)}
            trackColor={{ false: '#cbd5e1', true: '#38bdf8' }}
            thumbColor={prefs.comments_enabled ? '#0284c7' : '#f1f5f9'}
          />
          <View style={styles.textWrap}>
            <Text style={styles.settingLabel}>💬 پاسخ‌ها به دیدگاه من</Text>
            <Text style={styles.settingDesc}>هنگامی که کاربری به نظر یا پرسش شما پاسخ می‌دهد</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  card: { backgroundColor: '#fff', padding: 20, borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  title: { fontSize: 16, fontWeight: 'bold', color: '#0f172a', textAlign: 'right', marginBottom: 6 },
  sub: { fontSize: 13, color: '#64748b', textAlign: 'right', lineHeight: 20, marginBottom: 20 },
  settingRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderColor: '#f1f5f9' },
  textWrap: { flex: 1, marginRight: 12, alignItems: 'flex-end' },
  settingLabel: { fontSize: 14, fontWeight: 'bold', color: '#0f172a' },
  settingDesc: { fontSize: 12, color: '#64748b', marginTop: 2, textAlign: 'right' },
});
