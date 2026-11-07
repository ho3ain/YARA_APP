/**
 * Secure, case-bound medical file viewer.
 *
 * Contract truth (§8 of the owner freeze):
 *  - direct download is disabled; the file is viewer-only,
 *  - `viewer_ttl_seconds` is currently `null` ⇒ `VIEWER_TTL_NOT_CONFIGURED`,
 *  - the grant endpoint is `@Roles(PATIENT)` and `provider_user_id` is null,
 *  - terminal cases revoke every previously issued grant,
 *  - absolute screenshot prevention is explicitly NOT claimed.
 *
 * Therefore this screen never renders a fake image, a public URL or a
 * download button. It renders the real grant state or a truthful reason.
 */

import React from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { navigationRef } from "@/src/navigation/navigationRef";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { CONSULTATION_COPY } from "../copy";
import {
  useConsultationCaseDetail,
  useViewerGrantMutation,
} from "../hooks";
import { describeConsultationError } from "../utils/consultationErrors";
import { asString, asRecord } from "../utils/records";
import { isTerminalCaseStatus } from "../utils/guards";
import { KeyValueRow, SectionHeader, UnavailableState } from "../components/primitives";

type Props = {
  route: {
    params: {
      caseId: string;
      attachmentId?: string;
      mimeType?: string;
    };
  };
};

export function SecureFileViewerScreen({ route }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { caseId, attachmentId, mimeType } = route.params;

  const detail = useConsultationCaseDetail(caseId);
  const grant = useViewerGrantMutation();

  const status = asString(asRecord(detail.data)?.status);
  const terminal = isTerminalCaseStatus(status);
  const canRequestGrant =
    Boolean(attachmentId) && Boolean(mimeType) && !terminal && !grant.isPending;

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <Header
        title={CONSULTATION_COPY.fileViewerTitle}
        subtitle={CONSULTATION_COPY.fileViewerNote}
        showBack
        onBackPress={() => navigationRef.goBack()}
      />

      <View style={styles.content}>
        <Card variant="default" padding="lg" style={styles.card}>
          <View style={styles.iconRow}>
            <AppIcon name="FileLock2" size={theme.icons.xl} color={theme.colors.action.primary} />
            <AppText variant="headingSm" weight="semibold">
              {CONSULTATION_COPY.fileViewerTitle}
            </AppText>
          </View>
          <KeyValueRow label="شناسهٔ پرونده" value={caseId} />
          <KeyValueRow
            label="شناسهٔ فایل"
            value={attachmentId ?? CONSULTATION_COPY.undecidedValue}
          />
          <KeyValueRow
            label="نوع فایل"
            value={mimeType ?? CONSULTATION_COPY.undecidedValue}
          />
          <KeyValueRow
            label="وضعیت پرونده"
            value={status ?? CONSULTATION_COPY.undecidedValue}
          />
        </Card>

        <SectionHeader title="وضعیت دسترسی" />

        {terminal ? (
          <UnavailableState
            title={CONSULTATION_COPY.fileViewerRevoked}
            message="پس از پایان پرونده، لینکها و نشستهای پیشین باطل شدهاند."
            icon="Lock"
          />
        ) : !attachmentId || !mimeType ? (
          <UnavailableState
            title={CONSULTATION_COPY.undecidedValue}
            message="هیچ فایل مشخصی برای این پرونده اعلام نشده است؛ قرارداد فعلی فهرست فایلها را ارائه نمیدهد."
            icon="FileText"
          />
        ) : grant.isPending ? (
          <LoadingState message={CONSULTATION_COPY.loading} />
        ) : grant.isError ? (
          <UnavailableState
            title={CONSULTATION_COPY.fileViewerTtlMissing}
            message={describeConsultationError(grant.error)}
            icon="AlertCircle"
          />
        ) : grant.data ? (
          <Card variant="flat" padding="md" testID="viewer-grant-result">
            <AppText variant="bodyMd" weight="semibold">
              مجوز نمایش صادر شد
            </AppText>
            <KeyValueRow
              label="انقضا"
              value={asString(asRecord(grant.data)?.expires_at) ?? CONSULTATION_COPY.undecidedValue}
            />
          </Card>
        ) : (
          <UnavailableState
            title={CONSULTATION_COPY.fileViewerTtlMissing}
            message={`${CONSULTATION_COPY.fileViewerNoDownload} ${CONSULTATION_COPY.fileViewerNoScreenshotClaim}`}
            icon="Clock"
          />
        )}

        {canRequestGrant ? (
          <Button
            title="درخواست مجوز نمایش"
            variant="outline"
            fullWidth
            onPress={() =>
              grant.mutate({
                caseId,
                attachmentId: attachmentId as string,
                mimeType: mimeType as string,
              })
            }
            testID="viewer-request-grant"
          />
        ) : null}

        <AppText variant="captionMd" color="tertiary" style={styles.hint}>
          {CONSULTATION_COPY.fileViewerNoDownload}
        </AppText>

        <Button
          title={CONSULTATION_COPY.back}
          variant="ghost"
          onPress={() => navigationRef.goBack()}
          testID="viewer-back"
        />
      </View>
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    header: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.lg,
      paddingBottom: theme.spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    headerCaption: { marginTop: theme.spacing.xs },
    content: { padding: theme.spacing.lg, gap: theme.spacing.md },
    card: { gap: theme.spacing.xs },
    iconRow: { alignItems: "center", gap: theme.spacing.sm, marginBottom: theme.spacing.sm },
    hint: { textAlign: "right" },
  });
