/**
 * Consultation hub — reached ONLY from the Support tab gateway.
 *
 * Design: the canonical `Screen` shell + DS cards, RTL-first, no fifth tab,
 * no new design system. Every value is server-owned; every undecided value is
 * shown as «تعیین نشده». No button leads to a capability that does not exist.
 */

import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useNetInfo } from "@react-native-community/netinfo";
import { useQuery } from "@tanstack/react-query";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { intakeApi, type IntakeSessionSummary } from "@/src/lib/api/endpoints";

import { CONSULTATION_COPY } from "../copy";
import {
  useConsultationEntitlements,
  useEmergencyNotice,
  useServicePolicies,
} from "../hooks";
import { consultationKeys } from "../hooks/queryKeys";
import { describeConsultationError } from "../utils/consultationErrors";
import { asString } from "../utils/records";
import { EmergencyNoticeBanner } from "../components/EmergencyNoticeBanner";
import { EntitlementsSummary } from "../components/EntitlementsSummary";
import { OpenDecisionsNotice } from "../components/OpenDecisionsNotice";
import { BackendPreconditionsNotice } from "../components/BackendPreconditionsNotice";
import { ServiceCatalogSection } from "../components/ServiceCatalogSection";
import { SectionHeader, UnavailableState } from "../components/primitives";

export function ConsultationHomeScreen() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { isConnected } = useNetInfo();
  const isOnline = isConnected !== false;

  const entitlements = useConsultationEntitlements();
  const notice = useEmergencyNotice();
  const policies = useServicePolicies();
  const intakeSessions = useQuery({
    queryKey: consultationKeys.intakeSessions,
    queryFn: () => intakeApi.listSessions(),
    enabled: isOnline,
    retry: false,
  });
  const unfinishedSessions: IntakeSessionSummary[] = Array.isArray(intakeSessions.data)
    ? intakeSessions.data.filter(
        (s) => s.status === "IN_PROGRESS" || s.status === "PENDING_DOCUMENTS",
      )
    : [];
  const catalogNotice = asString(
    (policies.data as Record<string, unknown> | undefined)?.emergency_notice_fa,
  );

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <Header
        title={CONSULTATION_COPY.homeTitle}
        subtitle={CONSULTATION_COPY.homeSubtitle}
        showBack
        onBackPress={() => navigationRef.goBack()}
      />

      {!isOnline ? (
        <View style={[styles.offlineBanner, { backgroundColor: theme.colors.status.warning }]}>
          <AppText variant="captionMd" color="inverse" align="center">
            {CONSULTATION_COPY.homeOffline}
          </AppText>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={styles.content}>
        <EmergencyNoticeBanner notice={notice.data} catalogNotice={catalogNotice} />

        <SectionHeader
          title={CONSULTATION_COPY.homeEntitlementsHeading}
          caption={CONSULTATION_COPY.walletSubtitle}
        />
        <EntitlementsSummary
          entitlements={entitlements.data}
          isLoading={entitlements.isLoading}
          isError={entitlements.isError}
          message={describeConsultationError(entitlements.error)}
          onRetry={() => void entitlements.refetch()}
          compact
        />

        {unfinishedSessions.length > 0 ? (
          <View style={styles.actions} testID="home-unfinished-sessions">
            <SectionHeader
              title="ارزیابی‌های ناتمام"
              caption="می‌توانید پرسشنامه‌های نیمه‌تمام خود را از همان مرحله ادامه دهید."
            />
            {unfinishedSessions.map((session) => (
              <Card
                key={session.session_id}
                variant="default"
                padding="md"
                style={styles.actions}
                testID={`unfinished-session-${session.session_id}`}
              >
                <AppText variant="labelLg" weight="semibold" style={styles.offlineHint}>
                  {session.topic_name_fa ?? "ارزیابی بالینی نیمه‌تمام"}
                </AppText>
                <AppText variant="captionMd" color="secondary" style={styles.offlineHint}>
                  {`پیشرفت: ${session.answered_count ?? 0} از ${session.total_questions ?? "—"} سوال${
                    session.invalidated_count ? ` | ${session.invalidated_count} نیازمند بازبینی` : ""
                  }${session.physical_country_code ? ` | کشور: ${session.physical_country_code}` : ""}`}
                </AppText>
                <Button
                  title="ادامه ارزیابی ناتمام"
                  size="sm"
                  variant="secondary"
                  disabled={!isOnline}
                  onPress={() =>
                    navigationRef.navigate(Routes.Root.Consultation, {
                      screen: Routes.Consultation.IntakeSession,
                      params: { sessionId: session.session_id },
                    })
                  }
                  testID={`resume-session-${session.session_id}`}
                />
              </Card>
            ))}
          </View>
        ) : null}

        <SectionHeader title="دسترسی سریع" />
        <View style={styles.actions}>
          <Button
            title="ارزیابی هوشمند و تطبیق مراقبت (۶ مرحله‌ای)"
            variant="secondary"
            leftIcon="ClipboardCheck"
            fullWidth
            disabled={!isOnline}
            onPress={() =>
              navigationRef.navigate(Routes.Root.Consultation, {
                screen: Routes.Consultation.IntakeWizard,
              })
            }
            testID="consultation-intake-wizard-cta"
          />
          <Button
            title="تطبیق هوشمند و غربالگری ایمنی"
            leftIcon="ShieldCheck"
            variant="outline"
            fullWidth
            disabled={!isOnline}
            onPress={() =>
              navigationRef.navigate(Routes.Root.Consultation, {
                screen: Routes.Consultation.CareMatching,
              })
            }
            testID="consultation-care-matching-cta"
          />
          <Button
            title={CONSULTATION_COPY.homeNewCase}
            leftIcon="Plus"
            fullWidth
            disabled={!isOnline}
            onPress={() =>
              navigationRef.navigate(Routes.Root.Consultation, {
                screen: Routes.Consultation.NewCase,
              })
            }
            testID="consultation-new-case-cta"
          />
          {!isOnline ? (
            <AppText variant="captionMd" color="secondary" style={styles.offlineHint}>
              {CONSULTATION_COPY.errorOffline}
            </AppText>
          ) : null}
          <View style={styles.actionRow}>
            <Button
              title={CONSULTATION_COPY.homeMyCases}
              variant="outline"
              size="sm"
              leftIcon="ClipboardList"
              onPress={() =>
              navigationRef.navigate(Routes.Root.Consultation, {
                screen: Routes.Consultation.Cases,
              })
            }
              testID="consultation-cases-cta"
            />
            <Button
              title="مدیریت دسترسی داده‌ها"
              variant="outline"
              size="sm"
              leftIcon="ShieldCheck"
              onPress={() =>
              navigationRef.navigate(Routes.Root.Consultation, {
                screen: Routes.Consultation.DataSharingCenter,
              })
            }
              testID="consultation-data-sharing-cta"
            />
            <Button
              title={CONSULTATION_COPY.homeWallet}
              variant="outline"
              size="sm"
              leftIcon="Wallet"
              onPress={() =>
              navigationRef.navigate(Routes.Root.Consultation, {
                screen: Routes.Consultation.Wallet,
              })
            }
              testID="consultation-wallet-cta"
            />
            <Button
              title={CONSULTATION_COPY.homePlans}
              variant="outline"
              size="sm"
              leftIcon="Sparkles"
              onPress={() =>
              navigationRef.navigate(Routes.Root.Consultation, {
                screen: Routes.Consultation.Plans,
              })
            }
              testID="consultation-plans-cta"
            />
          </View>
        </View>

        <ServiceCatalogSection />

        <UnavailableState
          title={CONSULTATION_COPY.homeDoctorDisabled}
          message="خدمت پزشک تا تعیین حق الزحمه و مدل پرداخت مستقل غیرفعال است؛ هیچ صفحهای برای آن ساخته نشده است."
          icon="Ban"
        />

        {entitlements.data ? <OpenDecisionsNotice entitlements={entitlements.data} /> : null}

        <BackendPreconditionsNotice />

        <Card variant="flat" padding="sm" style={styles.footNote}>
          <View style={styles.footRow}>
            <AppIcon name="Lock" size={theme.icons.sm} color={theme.colors.text.tertiary} />
            <AppText variant="captionMd" color="tertiary" style={styles.footText}>
              {CONSULTATION_COPY.fileViewerNoDownload}
            </AppText>
          </View>
        </Card>
      </ScrollView>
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
    offlineBanner: { paddingVertical: theme.spacing.sm, paddingHorizontal: theme.spacing.lg },
    content: { padding: theme.spacing.lg, paddingBottom: theme.spacing["6xl"], gap: theme.spacing.md },
    actions: { gap: theme.spacing.sm },
    actionRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: theme.spacing.sm },
    offlineHint: { textAlign: "right" },
    footNote: { marginTop: theme.spacing.sm },
    footRow: { flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.sm },
    footText: { flex: 1, textAlign: "right" },
  });
