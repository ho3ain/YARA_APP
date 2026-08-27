import React, { useState, useMemo } from 'react';
import { View, StyleSheet, ScrollView, Pressable, ActivityIndicator, Alert, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '@/src/components/ui/AppText';
import { useAppTheme } from '@/src/theme/useAppTheme';
import { Ionicons } from '@expo/vector-icons';
import { DateRange } from '@/src/lib/api/endpoints/progress';
import { useMeasurementTrend, useAdherenceSummary, useSymptomTrend, useActivityStats } from '../hooks/useProgress';
import { useNetInfo } from '@react-native-community/netinfo';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useAccountStore } from '@/src/app/state/accountStore';
import { LineChart, BarChart } from 'react-native-chart-kit';
import { connectionApi } from '@/src/lib/api/endpoints/connection';

const screenWidth = Dimensions.get("window").width;

export function ProgressScreen() {
  const theme = useAppTheme();
  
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
  const [isGeneratingCode, setIsGeneratingCode] = useState(false);

  // In a real flow, we map all active medication plans. For MVP, we query a specific one or rely on the backend summarizing for the patient.
  // Assuming useAdherenceSummary is modified to accept patientId and sum across all meds for the overview.
  // For demonstration, we assume a known ID or fetch it from a list hook.
  
  const { data: symptomData, isLoading: loadingSymptoms, isError: errSymptoms } = useSymptomTrend(dateRange);
  const { data: bpData, isLoading: loadingBp, isError: errBp } = useMeasurementTrend('systolic', dateRange); // systolic represents the BP trend array
  const { data: actData, isLoading: loadingAct, isError: errAct } = useActivityStats('dummy-plan-id', dateRange); // Plan ID should be dynamic

  const handleExportPDF = async () => {
    if (!isConnected) {
      Alert.alert("توجه", "شما آفلاین هستید. گزارش بر اساس آخرین داده‌های ذخیره‌شده تولید می‌شود.");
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
            <h2>فشار خون</h2>
            <p>تعداد ثبت‌ها: ${bpData?.length || 0}</p>
          </div>
          <div class="section">
            <h2>فعالیت‌ها</h2>
            <p>تعداد روزهای انجام شده: ${actData?.length || 0}</p>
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

  const handleShareWithDoctor = async () => {
    if (!isConnected) {
      Alert.alert("خطا", "برای ایجاد کد اشتراک‌گذاری به اینترنت نیاز دارید.");
      return;
    }
    
    setIsGeneratingCode(true);
    try {
      // Uses the architecture defined in Phase 2, but specifying target_type doctor and permissions natively.
      const res = await connectionApi.createRequest({
        connection_type: "doctor" as any, // Mapped to DOCTOR enum on backend
        target_type: "patient",
        requested_permissions: ["view_measurements", "view_symptoms", "view_adherence"]
      });
      
      Alert.alert(
        "کد اشتراک‌گذاری پزشک",
        `کد شما: ${res.code}\n\nاین کد را به پزشک خود بدهید. پزشک فقط دسترسی خواندن (Read-only) به نمودارهای شما خواهد داشت.`
      );
    } catch (error) {
      console.error(error);
      Alert.alert("خطا", "ایجاد کد با مشکل مواجه شد.");
    } finally {
      setIsGeneratingCode(false);
    }
  };

  const chartConfig = {
    backgroundGradientFrom: theme.colors.background.secondary,
    backgroundGradientTo: theme.colors.background.secondary,
    color: (opacity = 1) => `rgba(37, 99, 235, ${opacity})`,
    strokeWidth: 2, // optional, default 3
    barPercentage: 0.5,
    useShadowColorFromDataset: false
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background.primary }]} edges={['top']}>
      <View style={styles.header}>
        <AppText variant="headingMd" weight="bold">پیشرفت سلامت</AppText>
        <View style={{ flexDirection: 'row' }}>
          <Pressable onPress={handleExportPDF} style={styles.iconBtn}>
            <Ionicons name="download-outline" size={24} color={theme.colors.primary} />
          </Pressable>
          <Pressable onPress={handleShareWithDoctor} style={styles.iconBtn} disabled={isGeneratingCode}>
            {isGeneratingCode ? <ActivityIndicator size="small" color={theme.colors.primary} /> : <Ionicons name="share-social-outline" size={24} color={theme.colors.primary} />}
          </Pressable>
        </View>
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
          <AppText variant="bodyMd" color="tertiary" align="center">داده‌های دارویی در این بازه یافت نشد.</AppText>
        </View>

        {/* Measurements Overview (Compound Example: BP) */}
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
            <AppText variant="bodyMd" color="tertiary" align="center">داده‌ای برای نمایش در این بازه زمانی وجود ندارد.</AppText>
          ) : (
            <View style={{ alignItems: 'center' }}>
              <LineChart
                data={{
                  labels: bpData?.map(d => new Date(d.recorded_at).getDate().toString()) || [],
                  datasets: [
                    { data: bpData?.map(d => d.value) || [], color: () => 'red' }, // Systolic (mapped loosely for demo)
                  ]
                }}
                width={screenWidth - 64} // from react-native
                height={220}
                yAxisSuffix=""
                chartConfig={chartConfig}
                bezier
                style={{ marginVertical: 8, borderRadius: 16 }}
              />
            </View>
          )}
        </View>

        {/* Symptoms Overview */}
        <View style={[styles.card, { backgroundColor: theme.colors.background.secondary }]}>
          <View style={styles.cardHeader}>
            <Ionicons name="body-outline" size={20} color={theme.colors.primary} />
            <AppText variant="bodyLg" weight="bold" style={styles.cardTitle}>روند حال روحی</AppText>
          </View>
          {loadingSymptoms ? (
            <ActivityIndicator color={theme.colors.primary} />
          ) : errSymptoms ? (
             <AppText color="error">خطا در دریافت اطلاعات</AppText>
          ) : symptomData?.length === 0 ? (
            <AppText variant="bodyMd" color="tertiary" align="center">داده‌ای برای نمایش در این بازه زمانی وجود ندارد.</AppText>
          ) : (
            <View style={{ alignItems: 'center' }}>
              <LineChart
                data={{
                  labels: symptomData?.map(d => new Date(d.logged_at).getDate().toString()) || [],
                  datasets: [{ data: symptomData?.map(d => d.mood_score || 0) || [] }]
                }}
                width={screenWidth - 64}
                height={220}
                yAxisSuffix=""
                chartConfig={chartConfig}
                bezier
                style={{ marginVertical: 8, borderRadius: 16 }}
              />
            </View>
          )}
        </View>

        {/* Activity Overview */}
        <View style={[styles.card, { backgroundColor: theme.colors.background.secondary }]}>
          <View style={styles.cardHeader}>
            <Ionicons name="walk-outline" size={20} color={theme.colors.primary} />
            <AppText variant="bodyLg" weight="bold" style={styles.cardTitle}>فعالیت‌ها</AppText>
          </View>
          {loadingAct ? (
            <ActivityIndicator color={theme.colors.primary} />
          ) : errAct ? (
             <AppText color="error">خطا در دریافت اطلاعات</AppText>
          ) : actData?.length === 0 ? (
            <AppText variant="bodyMd" color="tertiary" align="center">داده‌ای برای نمایش در این بازه زمانی وجود ندارد.</AppText>
          ) : (
            <View style={{ alignItems: 'center' }}>
              <BarChart
                data={{
                  labels: actData?.map(d => new Date(d.date).getDate().toString()) || [],
                  datasets: [{ data: actData?.map(d => d.completed) || [] }]
                }}
                width={screenWidth - 64}
                height={220}
                yAxisSuffix=""
                chartConfig={chartConfig}
                style={{ marginVertical: 8, borderRadius: 16 }}
              />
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
  iconBtn: { padding: 4, marginLeft: 16 },
  offlineBanner: { paddingVertical: 8, paddingHorizontal: 16 },
  content: { padding: 16 },
  card: { padding: 16, borderRadius: 16, marginBottom: 16 },
  cardHeader: { flexDirection: 'row-reverse', alignItems: 'center', marginBottom: 16 },
  cardTitle: { marginRight: 8 }
});
