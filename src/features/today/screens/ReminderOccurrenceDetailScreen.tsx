import React, { useState, useEffect } from "react";
import { View, StyleSheet, TextInput, Pressable, ActivityIndicator, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation, useRoute } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Ionicons } from "@expo/vector-icons";
import { useTodayReminders, useUpdateOccurrence } from "../hooks/useReminders";
import { ReminderOccurrence } from "@/src/lib/api/endpoints/reminder";

export function ReminderOccurrenceDetailScreen() {
  const theme = useAppTheme();
  const navigation = useNavigation();
  const route = useRoute<any>();
  const { occurrenceId } = route.params;

  const { data: reminders } = useTodayReminders(); // should probably fetch from cache
  const occurrence = reminders?.find(r => r.occurrence_id === occurrenceId);

  const [note, setNote] = useState(occurrence?.note || occurrence?.action_reason || "");
  const [dose, setDose] = useState(occurrence?.override_dose || "");
  // For time we would use a proper time picker, simplifying here with text for demonstration or standard UI
  const [time, setTime] = useState(occurrence ? new Date(occurrence.due_at).toLocaleTimeString('fa-IR', {hour: '2-digit', minute:'2-digit'}) : "");

  const updateMutation = useUpdateOccurrence();

  if (!occurrence) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background.primary }]}>
        <AppText align="center">در حال بارگذاری...</AppText>
      </SafeAreaView>
    );
  }

  const handleSave = () => {
    if (note.length > 150) {
      Alert.alert("خطا", "طول یادداشت نمی‌تواند بیشتر از 150 کاراکتر باشد");
      return;
    }

    let parsedTime = undefined;
    if (time.match(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)) {
      const [h, m] = time.split(':');
      const d = new Date(occurrence.due_at);
      d.setHours(parseInt(h, 10), parseInt(m, 10), 0, 0);
      parsedTime = d.toISOString();
    } else if (time) {
      Alert.alert("خطا", "فرمت زمان نامعتبر است (ساعت:دقیقه)");
      return;
    }

    updateMutation.mutate(
      {
        id: occurrenceId,
        payload: {
          note,
          override_dose: dose,
          override_time: parsedTime
        }
      },
      {
        onSuccess: () => navigation.goBack(),
        onError: () => Alert.alert("خطا", "ذخیره تغییرات با مشکل مواجه شد")
      }
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background.primary }]} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.iconBtn}>
          <Ionicons name="close" size={24} color={theme.colors.text.primary} />
        </Pressable>
        <AppText variant="titleMd" weight="bold">ویرایش یادآور</AppText>
        <Pressable onPress={handleSave} disabled={updateMutation.isPending}>
          {updateMutation.isPending ? (
            <ActivityIndicator size="small" color={theme.colors.primary} />
          ) : (
            <AppText variant="bodyMd" weight="bold" color="primary">ذخیره</AppText>
          )}
        </Pressable>
      </View>

      <View style={styles.content}>
        <AppText variant="bodyMd" weight="bold" style={styles.label}>زمان مصرف</AppText>
        <TextInput
          style={[styles.input, { backgroundColor: theme.colors.background.secondary, color: theme.colors.text.primary, height: 48, minHeight: 48, marginBottom: 24, textAlign: 'center' }]}
          placeholder="HH:mm"
          placeholderTextColor={theme.colors.text.tertiary}
          value={time}
          onChangeText={setTime}
          keyboardType="numbers-and-punctuation"
        />

        <AppText variant="bodyMd" weight="bold" style={styles.label}>مقدار مصرف (Dose)</AppText>
        <TextInput
          style={[styles.input, { backgroundColor: theme.colors.background.secondary, color: theme.colors.text.primary, height: 48, minHeight: 48, marginBottom: 24 }]}
          placeholder="مثلاً: 1 قرص"
          placeholderTextColor={theme.colors.text.tertiary}
          value={dose}
          onChangeText={setDose}
        />

        <AppText variant="bodyMd" weight="bold" style={styles.label}>یادداشت</AppText>
        <TextInput
          style={[
            styles.input, 
            { 
              backgroundColor: theme.colors.background.secondary,
              color: theme.colors.text.primary,
              borderColor: note.length > 150 ? theme.colors.status?.error : theme.colors.border.secondary
            }
          ]}
          multiline
          textAlignVertical="top"
          placeholder="یادداشت خود را بنویسید..."
          placeholderTextColor={theme.colors.text.tertiary}
          value={note}
          onChangeText={setNote}
        />
        <AppText 
          variant="captionSm" 
          color={note.length > 150 ? "error" : "tertiary"} 
          align="left"
          style={{ marginTop: 4 }}
        >
          {note.length} / 150
        </AppText>
      </View>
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
  iconBtn: { padding: 4 },
  content: { padding: 16 },
  label: { marginBottom: 8, textAlign: 'right' },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    textAlign: 'right',
    fontFamily: 'IRANSansX', // or proper theme font
    minHeight: 100,
  }
});
