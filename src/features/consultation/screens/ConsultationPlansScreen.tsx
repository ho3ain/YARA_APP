/**
 * Pro plans — server-owned rows only.
 *
 * `price_minor === null || duration_days === null` means the owner has NOT
 * decided the price/duration, so the plan is NOT sellable
 * (`PRO_PLAN_NOT_SELLABLE`). The UI shows «تعیین نشده» and a disabled action;
 * it never invents a price, a duration, a brand name or a checkout verb.
 *
 * A purchase additionally requires a REAL server-created `orderId` from
 * `POST /consultation-lifecycle/patient/checkout-intents`; no order id is fabricated
 * here. Until both exist, purchase stays unavailable.
 */

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { ScrollView, StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { Screen } from "@/src/components/layout/Screen";
import { navigationRef } from "@/src/navigation/navigationRef";
import { Header } from "@/src/components/layout/Header";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import type { ProPlan } from "../types";

import { CONSULTATION_COPY } from "../copy";
import { useConsultationEntitlements, useSubscriptionDescriptorMutation, useSubscriptionPlans } from "../hooks";
import { describeConsultationError } from "../utils/consultationErrors";
import { isPlanSellable } from "../utils/guards";
import {
  formatCount,
  formatJalaliOrUndecided,
  formatMinorAsToman,
  planDisplayName,
} from "../utils/format";
import { KeyValueRow, SectionHeader, UnavailableState } from "../components/primitives";
import { consultationLifecycleApi } from "@/src/lib/api/endpoints";
import { Button } from "@/src/components/ui/Button";
import { asRecord, asBoolean } from "../utils/records";

function PlanCard({ plan }: { plan: ProPlan }) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const sellable = isPlanSellable(plan);
  const duration =
    typeof plan.duration_days === "number"
      ? `${formatCount(plan.duration_days)} روز`
      : CONSULTATION_COPY.undecidedValue;

  return (
    <Card variant="default" padding="lg" style={styles.card} testID={`plan-card-${plan.key}`}>
      <View style={styles.head}>
        <AppText variant="headingSm" weight="semibold" style={styles.name}>
          {planDisplayName(plan.key)}
        </AppText>
        <Chip
          label={sellable ? "فعال" : plan.active ? "در انتظار تصمیم" : "غیرفعال"}
          variant={sellable ? "success" : "neutral"}
          size="sm"
        />
      </View>
      <KeyValueRow label={CONSULTATION_COPY.plansQuota} value={formatCount(plan.quota_per_period)} />
      <KeyValueRow label={CONSULTATION_COPY.plansPrice} value={formatMinorAsToman(plan.price_minor)} />
      <KeyValueRow label={CONSULTATION_COPY.plansDuration} value={duration} />
      <KeyValueRow label={CONSULTATION_COPY.plansStatus} value={plan.approval_status} />
      <KeyValueRow label="نسخه" value={formatCount(plan.version)} />
      {!sellable ? (
        <AppText variant="captionMd" color="warning" style={styles.note} testID={`plan-undecided-${plan.key}`}>
          {CONSULTATION_COPY.plansUndecidedNote}
        </AppText>
      ) : null}
      <AppText
        variant="captionMd"
        color="tertiary"
        style={styles.note}
        testID={`plan-purchase-${plan.key}`}
      >
        {sellable
          ? "خرید نیازمند سفارش معتبر ساخته شده توسط سرور است."
          : CONSULTATION_COPY.plansPurchaseDisabled}
      </AppText>
    </Card>
  );
}

export function ConsultationPlansScreen() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const plans = useSubscriptionPlans();
  const entitlements = useConsultationEntitlements();
  const subscription = useQuery({
    queryKey: ["consultation-lifecycle", "current-subscription"],
    queryFn: () => consultationLifecycleApi.currentSubscription(),
  });
  const descriptor = useSubscriptionDescriptorMutation();
  const rows = plans.data ?? [];
  const descriptorRecord = asRecord(descriptor.data);
  const descriptorSupported = asBoolean(descriptorRecord?.supported);

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <Header
        title={CONSULTATION_COPY.plansTitle}
        subtitle={CONSULTATION_COPY.plansSubtitle}
        showBack
        onBackPress={() => navigationRef.goBack()}
      />

      <ScrollView contentContainerStyle={styles.content}>
        {entitlements.data ? (
          <Card variant="flat" padding="md" style={styles.balanceCard}>
            <AppText variant="bodySm" color="secondary">
              {`${CONSULTATION_COPY.entitlementProQuota}: ${formatCount(entitlements.data.pro_quota)}`}
            </AppText>
          </Card>
        ) : null}

        <Card variant="flat" padding="md" style={styles.notes} testID="current-subscription-card">
          <AppText variant="labelLg" weight="semibold">
            اشتراک فعلی
          </AppText>
          {subscription.isLoading ? (
            <AppText variant="bodySm" color="secondary">{CONSULTATION_COPY.loading}</AppText>
          ) : subscription.isError || !subscription.data?.subscription ? (
            <AppText variant="bodySm" color="secondary">
              اشتراک فعالی از سوی سرور اعلام نشده است.
            </AppText>
          ) : (
            <>
              <KeyValueRow label="پلن" value={subscription.data.subscription.plan_key ?? CONSULTATION_COPY.undecidedValue} />
              <KeyValueRow label="سهمیه باقیمانده" value={formatCount(subscription.data.subscription.quota_remaining)} />
              <KeyValueRow label="پایان دوره" value={formatJalaliOrUndecided(subscription.data.subscription.ends_at)} />
              <KeyValueRow label="قیمت" value={formatMinorAsToman(subscription.data.subscription.price_minor)} />
            </>
          )}
        </Card>

        <Card variant="flat" padding="md" style={styles.notes}>
          <Button
            title="بررسی پشتیبانی سرویس اشتراک"
            variant="outline"
            size="sm"
            disabled={descriptor.isPending}
            onPress={() => descriptor.mutate()}
            testID="plans-subscription-descriptor"
          />
          {descriptor.data ? (
            <AppText variant="bodySm" color="secondary" style={styles.note} testID="plans-descriptor-result">
              {`پشتیبانی: ${descriptorSupported === true ? "بله" : "خیر"} · فقط داروساز: ${asBoolean(descriptorRecord?.pharmacist_only) === true ? "بله" : "خیر"}`}
            </AppText>
          ) : null}
          {descriptor.isError ? (
            <AppText variant="bodySm" color="error" style={styles.note}>
              {describeConsultationError(descriptor.error)}
            </AppText>
          ) : null}
        </Card>

        <UnavailableState
          title={CONSULTATION_COPY.plansPurchaseDisabled}
          message="خرید پلن علاوه بر تعیین قیمت و مدت، به یک سفارش معتبر ساخته شده توسط سرور نیاز دارد. تا آن زمان هیچ پرداختی انجام نمیشود."
          icon="Lock"
        />

        {plans.isLoading && rows.length === 0 ? (
          <LoadingState message={CONSULTATION_COPY.loading} />
        ) : plans.isError && rows.length === 0 ? (
          <ErrorState
            message="دریافت پلنها ناموفق بود"
            detail={describeConsultationError(plans.error)}
            onRetry={() => void plans.refetch()}
            retryLabel={CONSULTATION_COPY.retry}
          />
        ) : rows.length === 0 ? (
          <EmptyState icon="Sparkles" title={CONSULTATION_COPY.plansEmpty} />
        ) : (
          <View style={styles.list} testID="consultation-plans-list">
            {rows.map((plan) => (
              <PlanCard key={`${plan.key}-${plan.version}`} plan={plan} />
            ))}
          </View>
        )}

        <SectionHeader title="قواعد سهمیه" />
        <Card variant="flat" padding="md" style={styles.notes}>
          <AppText variant="bodySm" color="secondary" style={styles.note}>
            {CONSULTATION_COPY.plansPriceIndependent}
          </AppText>
          <AppText variant="bodySm" color="secondary" style={styles.note}>
            {CONSULTATION_COPY.plansTrialWiped}
          </AppText>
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
    content: { padding: theme.spacing.lg, paddingBottom: theme.spacing["6xl"], gap: theme.spacing.md },
    list: { gap: theme.spacing.md },
    card: { gap: theme.spacing.xs },
    head: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.sm,
    },
    name: { flexShrink: 1, textAlign: "right" },
    note: { textAlign: "right" },
    balanceCard: { gap: theme.spacing.xs },
    notes: { gap: theme.spacing.sm },
  });
