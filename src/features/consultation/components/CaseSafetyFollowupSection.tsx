import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Input } from "@/src/components/ui/Input";
import { careMatchingApi } from "@/src/lib/api/endpoints";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { describeConsultationError } from "../utils/consultationErrors";
import { SectionHeader } from "./primitives";

interface CaseSafetyFollowupSectionProps {
  caseId: string;
  isOnline: boolean;
}

export function CaseSafetyFollowupSection({
  caseId,
  isOnline,
}: CaseSafetyFollowupSectionProps) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const queryClient = useQueryClient();

  const [complaintText, setComplaintText] = useState("");
  const [notice, setNotice] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const followupsQuery = useQuery({
    queryKey: ["safety", "followups", caseId],
    queryFn: async () => {
      try {
        return await careMatchingApi.getSessionFollowups(caseId);
      } catch {
        return [];
      }
    },
    enabled: isOnline && Boolean(caseId),
  });

  const deteriorationMutation = useMutation({
    mutationFn: () =>
      careMatchingApi.reportInSessionDeterioration(caseId, {
        severity: "CRITICAL",
        deterioration_signals: ["patient_reported_worsening_in_session"],
        notes_non_phi: "گزارش تشدید علائم توسط بیمار حین جلسه",
      }),
    onSuccess: () => {
      setNotice({
        kind: "success",
        text: "هشدار تشدید علائم ثبت شد و ارجاع فوری بالینی فعال گردید. در صورت علائم اورژانسی با ۱۱۵ تماس بگیرید.",
      });
      void queryClient.invalidateQueries({
        queryKey: ["safety", "followups", caseId],
      });
    },
    onError: (err) => {
      setNotice({ kind: "error", text: describeConsultationError(err) });
    },
  });

  const respondMutation = useMutation({
    mutationFn: (vars: { followupId: string; worse: boolean }) =>
      careMatchingApi.respondFollowup(vars.followupId, {
        deterioration_reported: vars.worse,
        patient_response_notes: vars.worse
          ? "تشدید علائم پس از مشاوره"
          : "وضعیت پایدار",
      }),
    onSuccess: (_res, vars) => {
      setNotice({
        kind: "success",
        text: vars.worse
          ? "گزارش بدتر شدن وضعیت با اولویت فوری به تیم بالینی ارجاع شد. در صورت علائم خطر با ۱۱۵ تماس بگیرید."
          : "پاسخ پیگیری شما ثبت شد.",
      });
      void queryClient.invalidateQueries({
        queryKey: ["safety", "followups", caseId],
      });
    },
    onError: (err) => {
      setNotice({ kind: "error", text: describeConsultationError(err) });
    },
  });

  const complaintMutation = useMutation({
    mutationFn: () =>
      careMatchingApi.reportSafetyComplaint({
        service_case_id: caseId,
        severity: "HIGH",
        summary_non_phi: complaintText.trim(),
      }),
    onSuccess: () => {
      setComplaintText("");
      setNotice({
        kind: "success",
        text: "گزارش یا شکایت ایمنی شما در صف رسیدگی ایمنی ثبت شد.",
      });
    },
    onError: (err) => {
      setNotice({ kind: "error", text: describeConsultationError(err) });
    },
  });

  const followups = followupsQuery.data ?? [];

  return (
    <View style={styles.container}>
      <SectionHeader title="ایمنی حین جلسه و پیگیری پس از مشاوره" />

      {notice ? (
        <Card
          variant="flat"
          padding="sm"
          style={notice.kind === "error" ? styles.errorBox : undefined}
        >
          <AppText
            variant="bodySm"
            color={notice.kind === "error" ? "error" : "success"}
            align="right"
          >
            {notice.text}
          </AppText>
        </Card>
      ) : null}

      <Button
        title="گزارش تشدید علائم حین جلسه (اورژانس ۱۱۵)"
        variant="destructive"
        size="sm"
        disabled={!isOnline || deteriorationMutation.isPending}
        onPress={() => deteriorationMutation.mutate()}
        testID="case-report-deterioration-btn"
      />

      {followups.map((fu) => (
        <Card key={fu.followup_id} variant="outlined" padding="md">
          <AppText variant="labelMd" align="right">
            پیگیری پس از مشاوره ({fu.status})
          </AppText>
          <AppText variant="bodySm" color="secondary" align="right">
            علائم هشدار: {fu.warning_signs_fa}
          </AppText>
          <AppText variant="bodySm" color="secondary" align="right">
            برنامه اقدام: {fu.action_plan_fa}
          </AppText>
          {fu.status === "SCHEDULED" || fu.status === "SENT" ? (
            <View style={styles.row}>
              <Button
                title="وضعیتم پایدار است"
                size="sm"
                variant="outline"
                disabled={!isOnline || respondMutation.isPending}
                onPress={() =>
                  respondMutation.mutate({
                    followupId: fu.followup_id,
                    worse: false,
                  })
                }
              />
              <Button
                title="علائمم بدتر شده است"
                size="sm"
                variant="destructive"
                disabled={!isOnline || respondMutation.isPending}
                onPress={() =>
                  respondMutation.mutate({
                    followupId: fu.followup_id,
                    worse: true,
                  })
                }
              />
            </View>
          ) : null}
        </Card>
      ))}

      <Input
        label="ثبت گزارش یا شکایت ایمنی پرونده"
        value={complaintText}
        onChangeText={setComplaintText}
        placeholder="توضیح غیرشخصی مشکل ایمنی را بنویسید…"
        maxLength={500}
        editable={isOnline}
        testID="case-safety-complaint-input"
      />
      <Button
        title="ارسال گزارش ایمنی"
        variant="outline"
        size="sm"
        disabled={
          !isOnline ||
          complaintText.trim().length < 5 ||
          complaintMutation.isPending
        }
        onPress={() => complaintMutation.mutate()}
        testID="case-safety-complaint-btn"
      />
    </View>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: { gap: theme.spacing.sm },
    row: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xs,
    },
    errorBox: {
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.status.error,
    },
  });
