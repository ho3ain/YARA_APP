/**
 * CareHandoversPanel — shared handover UI (user spec §3.3) used by both the
 * patient stack and the companion stack.
 *
 * Truthfulness rules:
 *  - a `pending` handover is labelled «در انتظار تأیید گیرنده» and never
 *    shown as a completed transfer;
 *  - only the receiver sees respond actions; the server re-checks anyway;
 *  - the receiver picker is the patient's real active care team.
 */

import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { AppText } from "@/src/components/ui/AppText";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useIsOffline } from "@/src/lib/net/useIsOffline";
import { v4 as uuidv4 } from "uuid";
import { useOfflineQueue } from "@/src/app/offline/offlineQueue";
import {
  useCareHandovers,
  useCareTeam,
  useCreateCareHandover,
  useRespondCareHandover,
} from "../hooks/useCareTasks";
import { connectionErrorToMessage } from "../utils/connectionErrors";

type AppTheme = ReturnType<typeof useAppTheme>;

const STATUS_LABELS: Record<string, string> = {
  pending: "در انتظار تأیید گیرنده",
  acknowledged: "پذیرفته شد — مسئولیت منتقل شد",
  declined: "رد شد — مسئولیت با فرستنده ماند",
};

export function CareHandoversPanel({ patientId }: { patientId: string }) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const myUserId = useAccountStore((s) => s.accountInfo?.userId);

  const handovers = useCareHandovers(patientId);
  const team = useCareTeam(patientId);
  const create = useCreateCareHandover();
  const respond = useRespondCareHandover();

  const [toUserId, setToUserId] = useState<string | null>(null);
  const [summary, setSummary] = useState("");
  const [openItems, setOpenItems] = useState("");
  const [error, setError] = useState<string | null>(null);

  const receivers = (team.data ?? []).filter((m) => m.user_id !== myUserId);

  const isOffline = useIsOffline();

  const submit = async () => {
    setError(null);
    if (!toUserId) {
      setError("گیرندهٔ انتقال را انتخاب کنید.");
      return;
    }
    if (summary.trim().length < 2) {
      setError("خلاصهٔ وضعیت را بنویسید.");
      return;
    }
    if (isOffline) {
      useOfflineQueue.getState().addOperation({
        ownerUserId: myUserId,
        action: "CREATE_CARE_HANDOVER",
        payload: {
          body: {
            patient_id: patientId,
            to_user_id: toUserId,
            summary: summary.trim(),
            open_items: openItems.trim() || undefined,
          },
        },
        idempotencyKey: uuidv4(),
      });
      setSummary("");
      setOpenItems("");
      setToUserId(null);
      setError("آفلاین هستید؛ انتقال مسئولیت در صف همگام‌سازی ذخیره شد.");
      return;
    }
    try {
      await create.mutateAsync({
        patient_id: patientId,
        to_user_id: toUserId,
        summary: summary.trim(),
        open_items: openItems.trim() || undefined,
      });
      setSummary("");
      setOpenItems("");
      setToUserId(null);
    } catch (err) {
      setError(connectionErrorToMessage(err, "ثبت انتقال انجام نشد."));
    }
  };

  const handleRespond = async (id: string, accept: boolean) => {
    if (isOffline) {
      useOfflineQueue.getState().addOperation({
        ownerUserId: myUserId,
        action: "RESPOND_CARE_HANDOVER",
        payload: { handoverId: id, accept },
        idempotencyKey: uuidv4(),
      });
      setError("آفلاین هستید؛ پاسخ به انتقال در صف همگام‌سازی ذخیره شد.");
      return;
    }
    try {
      await respond.mutateAsync({ id, accept });
    } catch (err) {
      setError(connectionErrorToMessage(err, "پاسخ به انتقال انجام نشد."));
    }
  };

  return (
    <View>
      <AppText variant="headingSm" weight="bold">
        انتقال مسئولیت مراقبت
      </AppText>
      <AppText variant="bodySm" color="secondary" style={styles.body}>
        وقتی مدتی نمی‌توانید همراه باشید، مسئولیت را با خلاصهٔ وضعیت و کارهای
        باز به همراه دیگری بسپارید. انتقال فقط وقتی کامل است که گیرنده تأیید
        کند.
      </AppText>

      {error ? <ErrorBanner message={error} /> : null}

      <View style={styles.form}>
        <AppText variant="bodyMd" weight="medium">
          گیرنده
        </AppText>
        {team.isPending ? (
          <LoadingState message="در حال بارگذاری تیم مراقبت…" />
        ) : receivers.length === 0 ? (
          <AppText variant="bodySm" color="secondary">
            همراه فعال دیگری برای این بیمار نیست.
          </AppText>
        ) : (
          receivers.map((m) => (
            <Pressable
              key={m.user_id}
              style={[styles.pickRow, toUserId === m.user_id && styles.pickActive]}
              onPress={() => setToUserId(m.user_id)}
            >
              <AppText variant="bodySm">
                {m.display_name ?? "همراه تیم مراقبت"}
                {toUserId === m.user_id ? " • انتخاب‌شده" : ""}
              </AppText>
            </Pressable>
          ))
        )}
        <Input label="خلاصهٔ وضعیت بیمار" value={summary} onChangeText={setSummary} multiline />
        <Input label="کارهای باز (اختیاری)" value={openItems} onChangeText={setOpenItems} multiline />
        <Button title="ارسال برای تأیید گیرنده" loading={create.isPending} onPress={() => void submit()} />
      </View>

      <AppText variant="headingSm" weight="bold" style={styles.section}>
        انتقال‌های این بیمار
      </AppText>
      {handovers.isPending ? (
        <LoadingState message="در حال بارگذاری…" />
      ) : handovers.isError ? (
        <ErrorState message="بارگذاری انتقال‌ها انجام نشد." onRetry={() => void handovers.refetch()} />
      ) : (handovers.data ?? []).length === 0 ? (
        <EmptyState title="هنوز انتقالی ثبت نشده است" message="انتقال‌های مسئولیت اینجا دیده می‌شوند." />
      ) : (
        (handovers.data ?? []).map((h) => (
          <View key={h.id} style={styles.row}>
            <AppText variant="bodyMd" weight="medium">
              {h.summary}
            </AppText>
            {h.open_items ? (
              <AppText variant="bodySm" color="secondary">
                کارهای باز: {h.open_items}
              </AppText>
            ) : null}
            <AppText
              variant="captionSm"
              color={h.status === "acknowledged" ? "success" : h.status === "pending" ? "warning" : "error"}
            >
              {STATUS_LABELS[h.status]}
            </AppText>
            <AppText variant="captionSm" color="secondary">
              {new Date(h.created_at).toLocaleString("fa-IR")}
              {h.from_user_id === myUserId ? " • از شما" : ""}
              {h.to_user_id === myUserId ? " • برای شما" : ""}
            </AppText>
            {h.status === "pending" && h.to_user_id === myUserId ? (
              <View style={styles.respondRow}>
                <Button
                  title="تأیید و پذیرش مسئولیت"
                  loading={respond.isPending}
                  onPress={() => void handleRespond(h.id, true)}
                />
                <Button
                  title="رد انتقال"
                  variant="secondary"
                  loading={respond.isPending}
                  onPress={() => void handleRespond(h.id, false)}
                />
              </View>
            ) : null}
          </View>
        ))
      )}
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    body: { lineHeight: 22, marginTop: theme.spacing[4] },
    form: {
      gap: theme.spacing[8],
      marginTop: theme.spacing[12],
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.md,
      padding: theme.spacing[12],
    },
    pickRow: {
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.md,
      padding: theme.spacing[12],
    },
    pickActive: { borderColor: theme.colors.action.primary, backgroundColor: theme.colors.background.secondary },
    section: { marginTop: theme.spacing[20] },
    row: {
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.md,
      padding: theme.spacing[12],
      gap: theme.spacing[4],
      marginTop: theme.spacing[8],
    },
    respondRow: { gap: theme.spacing[8], marginTop: theme.spacing[8] },
  });
}
