import React, { useState } from "react";
import { View, StyleSheet, ActivityIndicator, FlatList, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Ionicons } from "@expo/vector-icons";
import { useReminderPerformance } from "../hooks/useReminders";
import { toJalaali } from "@/src/utils/jalaali";
import { toPersianDigits } from "@/src/lib/settings/format";

export function CalendarPerformanceScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation();
  
  const from = new Date();
  from.setDate(from.getDate() - 30);
  const to = new Date();

  const { data: performanceData, isLoading } = useReminderPerformance(
    undefined, 
    from.toISOString().split('T')[0], 
    to.toISOString().split('T')[0]
  );

  const renderItem = ({ item }: { item: any }) => {
    const d = new Date(item.date);
    const jalali = toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
    const dateLabel = `${jalali.jy}/${jalali.jm}/${jalali.jd}`;

    return (
      <View style={[styles.card, { backgroundColor: theme.colors.background.secondary }]}>
        <AppText variant="bodyMd" weight="bold">{dateLabel}</AppText>
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <AppText variant="captionSm" color="secondary">کل</AppText>
            <AppText variant="bodyMd" weight="bold">{item.total}</AppText>
          </View>
          <View style={styles.stat}>
            <AppText variant="captionSm" color="success">انجام شد</AppText>
            <AppText variant="bodyMd" weight="bold" color="success">{item.completed}</AppText>
          </View>
          <View style={styles.stat}>
            <AppText variant="captionSm" color="error">فراموش شد</AppText>
            <AppText variant="bodyMd" weight="bold" color="error">{item.missed}</AppText>
          </View>
          <View style={styles.stat}>
            <AppText variant="captionSm" color="tertiary">رد شد</AppText>
            <AppText variant="bodyMd" weight="bold" color="tertiary">{item.skipped}</AppText>
          </View>
          <View style={styles.stat}>
            <AppText variant="captionSm" color="primary">درصد</AppText>
            <AppText variant="bodyMd" weight="bold" color="primary">{Math.round(item.completionRate)}%</AppText>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background.primary }]} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={theme.colors.text.primary} />
        </Pressable>
        <AppText variant="titleMd" weight="bold">عملکرد {toPersianDigits("30")} روز گذشته</AppText>
        <View style={{ width: 32 }} />
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : (
        <FlatList
          data={performanceData}
          keyExtractor={(item) => item.date}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 16 }}
          ListEmptyComponent={
            <View style={styles.center}>
              <AppText color="secondary">اطلاعاتی یافت نشد</AppText>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)'
  },
  backBtn: { padding: 4 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 64 },
  card: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  statsRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  stat: {
    alignItems: 'center',
  }
});
