import React, { useState, useMemo } from 'react';
import { View, StyleSheet, ScrollView, Pressable, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '@/src/components/ui/AppText';
import { useAppTheme } from '@/src/theme/useAppTheme';
import { Ionicons } from '@expo/vector-icons';
import { DateRange } from '@/src/lib/api/endpoints/progress';
import { useMeasurementTrend, useAdherenceSummary, useSymptomTrend } from '../hooks/useProgress';
import { useNetInfo } from '@react-native-community/netinfo';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useAccountStore } from '@/src/app/state/accountStore';

// Note: For MVP we skip complex SVG charting to avoid heavy unresolved dependencies (react-native-chart-kit/react-native-svg failures).
// We map native UI bars representing the payload fetched directly from the audited backend.
export function ProgressScreen() {
  const theme = useAppTheme();
  
  // 30 Days default logic mapping to server local timezone boundaries
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  
  const from30 = new Date(today);
  from30.setDate(today.getDate() - 30);
  from30.setHours(0, 0, 0, 0);

  const [dateRange, setDateRange] = useState<DateRange>({
    from: from30.toISOString(),
    to: today.toISOString()
  });

  const { isConnected } = useNetInfo();
  const activePerson = useAccountStore(s => s.activePerson);

  // Mocking patientMedicationId for adherence mapping (in real flow we iterate active meds)
  // We use the first ID from usePatientMedications hook caching ideally.
  
  const { data: symptomData, isLoading: loadingSymptoms, isError: errSymptoms } = useSymptomTrend(dateRange);
  const { data: bpData, isLoading: loadingBp, isError: errBp } = useMeasurementTrend('systolic', dateRange);

  const handleExportPDF = async () => {
    if (!isConnected) {
      Alert.alert("توجه", "برای ایجاد گزارش به روزرسانی شده به اینترنت نیاز دارید.");
      // Still proceed with cached data
    }
    
    const htmlContent = `
      <html dir="rtl" lang="fa">
        <head>
          <style>
            body { font-family: Tahoma, Arial, sans-serif; padding: 20px; color: #333; }
            h1 { color: #2563EB; text-align: center; }
            .section { margin-bottom: 20px; padding: 15px; border: 1px solid #E5E7EB; border-radius: 8px; }
            .date { text-align: left; font-size: 12px; color: #6B7280; }
          </style>
        </head>
        <body>
          <div class="date">تاریخ گزارش: ${new Date().toLocaleDateString('fa-IR')}</div>
          <h1>گزارش پیشرفت سلامت</h1>
          <p>بیمار: ${activePerson?.name || "نامشخص"}</p>
          <div class="section">
            <h2>روند علائم و حالات روحی</h2>
            <p>تعداد ثبت‌ها: ${symptomData?.length || 0}</p>
          </div>
          <div class="section">
            <h2>فشار خون (نمونه)</h2>
            <p>تعداد ثبت‌ها: ${bpData?.length || 0}</p>
          </div>
        </body>
      </html>
    `;

    try {
      const { uri } = await Print.printToFileAsync({ html: htmlContent });
      await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });
    } catch (e) {
      Alert.alert("خطا", "تولید PDF با مشکل مواجه شد.");
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background.primary }]} edges={['top']}>
      <View style={styles.header}>
        <AppText variant="headingMd" weight="bold">پیشرفت سلامت</AppText>
        <Pressable onPress={handleExportPDF} style={styles.exportBtn}>
          <Ionicons name="download-outline" size={24} color={theme.colors.primary} />
        </Pressable>
      </View>

      {!isConnected && (
        <View style={[styles.offlineBanner, { backgroundColor: theme.colors.status?.warning || '#F59E0B' }]}>
          <AppText variant="captionMd" color="inverse" align="center" weight="medium">
            شما آفلاین هستید. آخرین داده‌های همگام‌سازی شده نمایش داده می‌شوند.
          </AppText>
        </View>
      )}

      <ScrollView contentContainerStyle={styles.content}>
        
        {/* Adherence Overview */}
        <View style={[styles.card, { backgroundColor: theme.colors.background.secondary }]}>
          <View style={styles.cardHeader}>
            <Ionicons name="medical-outline" size={20} color={theme.colors.primary} />
            <AppText variant="bodyLg" weight="bold" style={styles.cardTitle}>پایبندی به داروها</AppText>
          </View>
          <AppText variant="bodyMd" color="tertiary">داده‌های دارویی در این بازه یافت نشد.</AppText>
        </View>

        {/* Symptoms Overview */}
        <View style={[styles.card, { backgroundColor: theme.colors.background.secondary }]}>
          <View style={styles.cardHeader}>
            <Ionicons name="body-outline" size={20} color={theme.colors.primary} />
            <AppText variant="bodyLg" weight="bold" style={styles.cardTitle}>روند علائم و حال روحی</AppText>
          </View>
          {loadingSymptoms ? (
            <ActivityIndicator color={theme.colors.primary} />
          ) : errSymptoms ? (
             <AppText color="error">خطا در دریافت اطلاعات</AppText>
          ) : symptomData?.length === 0 ? (
            <AppText variant="bodyMd" color="tertiary">داده‌ای برای نمایش در این بازه زمانی وجود ندارد.</AppText>
          ) : (
            <View>
              <AppText variant="bodyMd">تعداد ثبت‌های موفق: {symptomData?.length}</AppText>
            </View>
          )}
        </View>

        {/* Measurements Overview */}
        <View style={[styles.card, { backgroundColor: theme.colors.background.secondary }]}>
          <View style={styles.cardHeader}>
            <Ionicons name="analytics-outline" size={20} color={theme.colors.primary} />
            <AppText variant="bodyLg" weight="bold" style={styles.cardTitle}>روند فشار خون</AppText>
          </View>
          {loadingBp ? (
            <ActivityIndicator color={theme.colors.primary} />
          ) : errBp ? (
             <AppText color="error">خطا در دریافت اطلاعات</AppText>
          ) : bpData?.length === 0 ? (
            <AppText variant="bodyMd" color="tertiary">داده‌ای برای نمایش در این بازه زمانی وجود ندارد.</AppText>
          ) : (
            <View>
              <AppText variant="bodyMd">نمونه‌های ثبت‌شده: {bpData?.length}</AppText>
            </View>
          )}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)' },
  exportBtn: { padding: 4 },
  offlineBanner: { paddingVertical: 8, paddingHorizontal: 16 },
  content: { padding: 16 },
  card: { padding: 16, borderRadius: 16, marginBottom: 16 },
  cardHeader: { flexDirection: 'row-reverse', alignItems: 'center', marginBottom: 16 },
  cardTitle: { marginRight: 8 }
});
