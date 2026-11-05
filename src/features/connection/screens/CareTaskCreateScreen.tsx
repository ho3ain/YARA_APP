/**
 * CareTaskCreateScreen (spec §5 page 6) — title, optional note, due date and
 * priority in plain language. A task is not a medication reminder and the
 * copy says so; nothing here can mark a dose as taken.
 */

import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { AppText } from "@/src/components/ui/AppText";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useIsOffline } from "@/src/lib/net/useIsOffline";
import { v4 as uuidv4 } from "uuid";
import { useOfflineQueue } from "@/src/app/offline/offlineQueue";
import { useAccountStore } from "@/src/app/state/accountStore";
import type { CareTaskPriority } from "@/src/lib/api/endpoints/careTasks";
import type { CareNetworkStackParamList } from "@/src/navigation/types";
import { useCreateCareTask } from "../hooks/useCareTasks";
import { connectionErrorToMessage } from "../utils/connectionErrors";

type AppTheme = ReturnType<typeof useAppTheme>;

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.TaskCreate">;
type Route = RouteProp<CareNetworkStackParamList, "CareNetwork.TaskCreate">;

const PRIORITIES: { id: CareTaskPriority; label: string }[] = [
  { id: "low", label: "کم" },
  { id: "normal", label: "معمولی" },
  { id: "high", label: "مهم" },
  { id: "urgent", label: "فوری" },
];

export function CareTaskCreateScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDays, setDueDays] = useState<number | null>(null);
  const [priority, setPriority] = useState<CareTaskPriority>("normal");
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = useCreateCareTask();
  const isOffline = useIsOffline();
  const myUserId = useAccountStore((s) => s.accountInfo?.userId);

  const submit = async () => {
    setError(null);
    if (title.trim().length < 2) {
      setError("عنوان وظیفه را بنویسید.");
      return;
    }
    const body = {
      patient_id: route.params.patientId,
      title: title.trim(),
      description: description.trim() || undefined,
      priority,
      due_at:
        dueDays === null
          ? undefined
          : new Date(Date.now() + dueDays * 86_400_000).toISOString(),
      patient_confirmation_required: needsConfirm,
    };
    // Offline: queue durably (server idempotency makes replay safe) and
    // tell the user it will sync — never pretend it already saved.
    if (isOffline) {
      useOfflineQueue.getState().addOperation({
        ownerUserId: myUserId,
        action: "CREATE_CARE_TASK",
        payload: { body },
        idempotencyKey: uuidv4(),
      });
      setError("آفلاین هستید؛ وظیفه در صف همگام‌سازی ذخیره شد و با اتصال اینترنت ساخته می‌شود.");
      return;
    }
    try {
      await create.mutateAsync(body);
      navigation.goBack();
    } catch (err) {
      setError(connectionErrorToMessage(err, "ساخت وظیفه انجام نشد."));
    }
  };

  return (
    <Screen contentPadding={0}>
      <MedicationSelectionHeader title="وظیفهٔ جدید" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {error ? <ErrorBanner message={error} /> : null}
        <Input label="عنوان وظیفه" value={title} onChangeText={setTitle} placeholder="مثلاً تهیهٔ داروی ماهانه" />
        <Input
          label="توضیح (اختیاری)"
          value={description}
          onChangeText={setDescription}
          multiline
        />
        <AppText variant="bodyMd" weight="medium">
          موعد انجام
        </AppText>
        <View style={styles.chips}>
          {[
            { days: null, label: "بدون موعد" },
            { days: 0, label: "امروز" },
            { days: 1, label: "فردا" },
            { days: 7, label: "هفتهٔ آینده" },
          ].map((o) => (
            <Pressable
              key={o.label}
              style={[styles.chip, dueDays === o.days && styles.chipActive]}
              onPress={() => setDueDays(o.days)}
            >
              <AppText variant="bodySm" color={dueDays === o.days ? "inverse" : "primary"}>
                {o.label}
              </AppText>
            </Pressable>
          ))}
        </View>
        <AppText variant="bodyMd" weight="medium">
          اولویت
        </AppText>
        <View style={styles.chips}>
          {PRIORITIES.map((p) => (
            <Pressable
              key={p.id}
              style={[styles.chip, priority === p.id && styles.chipActive]}
              onPress={() => setPriority(p.id)}
            >
              <AppText variant="bodySm" color={priority === p.id ? "inverse" : "primary"}>
                {p.label}
              </AppText>
            </Pressable>
          ))}
        </View>
        <Pressable style={styles.checkRow} onPress={() => setNeedsConfirm((v) => !v)}>
          <AppText variant="bodySm" style={styles.checkText}>
            {needsConfirm ? "☑" : "☐"} پس از انجام، بیمار باید آن را تأیید کند
          </AppText>
        </Pressable>
        <Button title="ساخت وظیفه" loading={create.isPending} onPress={() => void submit()} />
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    content: { padding: theme.spacing[16], gap: theme.spacing[12] },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing[8] },
    chip: {
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing[12],
      paddingVertical: theme.spacing[8],
    },
    chipActive: { backgroundColor: theme.colors.action.primary, borderColor: theme.colors.action.primary },
    checkRow: { paddingVertical: theme.spacing[4] },
    checkText: { flexShrink: 1 },
  });
}
