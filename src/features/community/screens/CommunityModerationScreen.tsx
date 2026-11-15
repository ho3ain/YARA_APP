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
  type CommunityMembership,
  type CommunityReport,
} from '@/src/lib/api/endpoints/community';

export function CommunityModerationScreen() {
  const route = useRoute();
  const { communityId } = route.params as { communityId: string };

  const [tab, setTab] = useState<'MEMBERS' | 'REPORTS' | 'INVITES'>('MEMBERS');
  const [members, setMembers] = useState<CommunityMembership[]>([]);
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Invite creation modal
  const [inviteModalVisible, setInviteModalVisible] = useState(false);
  const [generatedInvite, setGeneratedInvite] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      if (tab === 'MEMBERS') {
        const res = await communityApi.listMembers(communityId);
        setMembers(res.data?.items || []);
      } else if (tab === 'REPORTS') {
        const res = await communityApi.listCommunityReports(communityId);
        setReports(res.data?.items || []);
      }
    } catch (err: any) {
      setError(err?.message || 'خطا در دریافت اطلاعات مدیریتی');
    } finally {
      setLoading(false);
    }
  }, [communityId, tab]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleReviewMember = async (targetUserId: string, decision: 'APPROVE' | 'REJECT') => {
    try {
      await communityApi.reviewMembershipRequest(communityId, targetUserId, { decision });
      Alert.alert('انجام شد', decision === 'APPROVE' ? 'عضویت تأیید شد' : 'درخواست رد شد');
      loadData();
    } catch (err: any) {
      Alert.alert('خطا', err?.message || 'خطا در بررسی عضو');
    }
  };

  const handleResolveReport = async (reportId: string, status: 'ACTIONED' | 'REJECTED') => {
    try {
      await communityApi.resolveReport(reportId, { status });
      Alert.alert('انجام شد', 'وضعیت گزارش ثبت گردید');
      loadData();
    } catch (err: any) {
      Alert.alert('خطا', err?.message || 'خطا در ثبت نتیجه گزارش');
    }
  };

  const handleCreateInvite = async () => {
    try {
      const res = await communityApi.createInvitation(communityId, { expires_in_days: 7 });
      setGeneratedInvite(res.data?.invite_code || 'کد دعوت ایجاد شد');
    } catch (err: any) {
      Alert.alert('خطا', err?.message || 'خطا در ایجاد دعوت‌نامه');
    }
  };

  const renderMember = ({ item }: { item: CommunityMembership }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.titleWrap}>
          <Text style={styles.name}>{item.first_name} {item.last_name || 'کاربر'}</Text>
          <Text style={styles.sub}>وضعیت: {item.status}</Text>
        </View>
        <Text style={styles.roleTag}>{item.role}</Text>
      </View>
      {item.status === 'PENDING_APPROVAL' ? (
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.approveBtn}
            onPress={() => handleReviewMember(item.user_id, 'APPROVE')}
          >
            <Text style={styles.btnTextWhite}>✓ تأیید</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.rejectBtn}
            onPress={() => handleReviewMember(item.user_id, 'REJECT')}
          >
            <Text style={styles.btnTextWhite}>✕ رد</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );

  const renderReport = ({ item }: { item: CommunityReport }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.titleWrap}>
          <Text style={styles.name}>نوع تخلف: {item.violation_category}</Text>
          <Text style={styles.sub}>هدف: {item.target_type}</Text>
        </View>
        <Text style={styles.badgeDanger}>{item.status}</Text>
      </View>
      {item.description ? (
        <Text style={styles.desc}>{item.description}</Text>
      ) : null}
      {item.status === 'SUBMITTED' ? (
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.approveBtn}
            onPress={() => handleResolveReport(item.report_id, 'ACTIONED')}
          >
            <Text style={styles.btnTextWhite}>رسیدگی شد</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.rejectBtn}
            onPress={() => handleResolveReport(item.report_id, 'REJECTED')}
          >
            <Text style={styles.btnTextWhite}>رد گزارش</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabItem, tab === 'MEMBERS' && styles.tabItemActive]}
          onPress={() => setTab('MEMBERS')}
        >
          <Text style={[styles.tabText, tab === 'MEMBERS' && styles.tabTextActive]}>
            اعضا و درخواست‌ها
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabItem, tab === 'REPORTS' && styles.tabItemActive]}
          onPress={() => setTab('REPORTS')}
        >
          <Text style={[styles.tabText, tab === 'REPORTS' && styles.tabTextActive]}>
            گزارش‌های تخلف
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabItem, tab === 'INVITES' && styles.tabItemActive]}
          onPress={() => setTab('INVITES')}
        >
          <Text style={[styles.tabText, tab === 'INVITES' && styles.tabTextActive]}>
            کد دعوت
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
      ) : tab === 'MEMBERS' ? (
        <FlatList
          data={members}
          keyExtractor={(item) => item.membership_id}
          renderItem={renderMember}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyText}>عضوی برای نمایش وجود ندارد</Text>
            </View>
          }
        />
      ) : tab === 'REPORTS' ? (
        <FlatList
          data={reports}
          keyExtractor={(item) => item.report_id}
          renderItem={renderReport}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyText}>گزارش بررسی‌نشده‌ای وجود ندارد</Text>
            </View>
          }
        />
      ) : (
        <View style={styles.inviteCard}>
          <Text style={styles.inviteTitle}>ایجاد کد دعوت اختصاصی</Text>
          <Text style={styles.inviteSub}>
            با ایجاد کد دعوت، کاربران می‌توانند حتی در صورت خصوصی بودن جامعه، به آن بپیوندند.
          </Text>

          {generatedInvite ? (
            <View style={styles.codeBox}>
              <Text style={styles.codeLabel}>کد دعوت جدید شما:</Text>
              <Text style={styles.codeText}>{generatedInvite}</Text>
            </View>
          ) : null}

          <TouchableOpacity style={styles.createInviteBtn} onPress={handleCreateInvite}>
            <Text style={styles.btnTextWhite}>+ ایجاد کد دعوت ۷ روزه</Text>
          </TouchableOpacity>
        </View>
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
  name: { fontSize: 14, fontWeight: 'bold', color: '#0f172a' },
  sub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  roleTag: { fontSize: 11, color: '#0284c7', backgroundColor: '#e0f2fe', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  badgeDanger: { fontSize: 11, color: '#dc2626', backgroundColor: '#fee2e2', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  desc: { fontSize: 13, color: '#334155', marginTop: 8, textAlign: 'right' },
  actionRow: { flexDirection: 'row-reverse', gap: 10, marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderColor: '#f1f5f9' },
  approveBtn: { backgroundColor: '#16a34a', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 6 },
  rejectBtn: { backgroundColor: '#dc2626', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 6 },
  btnTextWhite: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  inviteCard: { backgroundColor: '#fff', margin: 16, padding: 20, borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', alignItems: 'center' },
  inviteTitle: { fontSize: 16, fontWeight: 'bold', color: '#0f172a', marginBottom: 6 },
  inviteSub: { fontSize: 13, color: '#64748b', textAlign: 'center', lineHeight: 20, marginBottom: 16 },
  codeBox: { backgroundColor: '#f1f5f9', padding: 12, borderRadius: 8, width: '100%', alignItems: 'center', marginBottom: 16 },
  codeLabel: { fontSize: 11, color: '#64748b', marginBottom: 4 },
  codeText: { fontSize: 16, fontWeight: 'bold', color: '#0284c7' },
  createInviteBtn: { backgroundColor: '#0284c7', paddingVertical: 12, paddingHorizontal: 20, borderRadius: 8 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  empty: { alignItems: 'center', marginTop: 40 },
  emptyText: { color: '#94a3b8', fontSize: 14 },
  errorBox: { margin: 16, padding: 12, backgroundColor: '#fef2f2', borderRadius: 8 },
  errorText: { color: '#dc2626', fontSize: 13, textAlign: 'right' },
});
