/**
 * Service catalog disclosure — read-only, server-owned values only.
 *
 * `GET /service-catalog/forms` returns schema IDs, never field definitions;
 * therefore this section explicitly says no form fields are defined instead
 * of rendering a fake form. SLA numbers and Persian notices are shown ONLY
 * when the server actually sent them.
 */

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import {
  useServiceForms,
  useServiceInfo,
  useServicePolicies,
  useServicePricing,
  useServiceTopics,
  useServiceTypes,
  useServiceIntents,
} from "../hooks";
import { CONSULTATION_COPY } from "../copy";
import { formatCount, formatMinorAsToman } from "../utils/format";
import { asNumber, asRecord, asRecords, asString } from "../utils/records";
import { KeyValueRow } from "./primitives";
import { consultationLifecycleApi } from "@/src/lib/api/endpoints";

export function ServiceCatalogSection() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const info = useServiceInfo();
  const pricing = useServicePricing();
  const lifecyclePolicy = useQuery({
    queryKey: ["consultation-lifecycle", "policy", "catalog-section"],
    queryFn: () => consultationLifecycleApi.policy(),
  });
  const policies = useServicePolicies();
  const forms = useServiceForms();
  const topics = useServiceTopics();
  const intents = useServiceIntents();
  const serviceTypes = useServiceTypes();
  const serviceTypeRows = asRecords(
    Array.isArray(serviceTypes.data) ? serviceTypes.data : serviceTypes.data ? [serviceTypes.data] : [],
  );

  const infoRecord = asRecord(info.data);
  const serviceType = asRecord(infoRecord?.service_type);
  const serviceTypeName = asString(serviceType?.name_fa);

  const pricingRecord = asRecord(pricing.data) ?? asRecord(infoRecord?.pricing);
  const amountMinor = asNumber(pricingRecord?.amount_minor);
  const currency = asString(pricingRecord?.currency) ?? "IRR";

  const slaNumbers: { label: string; value: number; unit: string }[] = [];
  const lp = lifecyclePolicy.data;
  for (const [key, label, unit] of [
    ["acceptance_due_minutes", "مهلت پذیرش", "دقیقه"],
    ["response_due_minutes", "مهلت پاسخ متخصص", "دقیقه"],
    ["chat_duration_hours", "مدت گفتگو", "ساعت"],
    ["chat_warning_minutes", "اعلان پیش از پایان", "دقیقه"],
    ["record_access_hours", "دسترسی به سوابق", "ساعت"],
    ["appeal_window_hours", "مهلت اعتراض", "ساعت"],
  ] as const) {
    const value = asNumber(lp?.[key]);
    if (value !== null) slaNumbers.push({ label, value, unit });
  }

  const policiesRecord = asRecord(policies.data) ?? asRecord(infoRecord?.safety);
  const scopeNotice = asString(policiesRecord?.scope_notice_fa);
  const consultationNotice = asString(policiesRecord?.consultation_notice_fa);

  const formsRecord = asRecord(forms.data);
  const topicForms = formsRecord?.topic_forms;
  const intentForms = formsRecord?.intent_forms;
  const formRefCount =
    (Array.isArray(topicForms) ? topicForms.length : 0) +
    (Array.isArray(intentForms) ? intentForms.length : 0);

  const topicNames = asRecords(topics.data ?? infoRecord?.topics)
    .map((row) => asString(row.name_fa))
    .filter((name): name is string => name !== null);
  const intentNames = asRecords(intents.data ?? infoRecord?.intents)
    .map((row) => asString(row.name_fa))
    .filter((name): name is string => name !== null);

  const isLoading = info.isLoading || pricing.isLoading;
  const isError = info.isError && !info.data;

  return (
    <Card variant="default" padding="lg" style={styles.card} testID="service-catalog-section">
      {isLoading ? (
        <AppText variant="bodySm" color="secondary">
          {CONSULTATION_COPY.loading}
        </AppText>
      ) : isError ? (
        <AppText variant="bodySm" color="error">
          {CONSULTATION_COPY.priceNotAvailable}
        </AppText>
      ) : (
        <>
          <View style={styles.headRow}>
            <AppText variant="headingSm" weight="semibold" style={styles.heading}>
              {CONSULTATION_COPY.homeServicesHeading}
            </AppText>
            <Chip label={currency} variant="neutral" size="sm" />
          </View>

          <KeyValueRow
            label={CONSULTATION_COPY.priceLabel}
            value={formatMinorAsToman(amountMinor)}
            testID="catalog-price-row"
          />
          <AppText variant="captionMd" color="tertiary" style={styles.hint}>
            {CONSULTATION_COPY.priceFromServer}
          </AppText>

          {serviceTypeName ? (
            <KeyValueRow label="نوع خدمت" value={serviceTypeName} testID="catalog-service-type-row" />
          ) : null}

          <KeyValueRow
            label="انواع خدمت فعال"
            value={formatCount(serviceTypeRows.length)}
            testID="catalog-service-types-row"
          />

          <View style={styles.counts}>
            <AppText variant="captionMd" color="secondary">
              {`موضوع‌ها: ${formatCount(topicNames.length)}`}
            </AppText>
            <AppText variant="captionMd" color="secondary">
              {`هدف‌ها: ${formatCount(intentNames.length)}`}
            </AppText>
          </View>

          {topicNames.length > 0 ? (
            <View style={styles.chips}>
              {topicNames.slice(0, 6).map((name) => (
                <Chip key={name} label={name} variant="neutral" size="sm" />
              ))}
            </View>
          ) : null}

          <View style={styles.divider} />

          <AppText variant="labelLg" weight="semibold" style={styles.subheading}>
            {CONSULTATION_COPY.slaHeading}
          </AppText>
          {slaNumbers.length > 0 ? (
            slaNumbers.map((item) => (
              <KeyValueRow
                key={item.label}
                label={item.label}
                value={`${formatCount(item.value)} ${item.unit} (اعلام سرور)`}
              />
            ))
          ) : (
            <AppText variant="bodySm" color="secondary">
              {CONSULTATION_COPY.slaNotConfigured}
            </AppText>
          )}

          <View style={styles.divider} />

          <AppText variant="labelLg" weight="semibold" style={styles.subheading}>
            {CONSULTATION_COPY.policiesHeading}
          </AppText>
          {scopeNotice ? (
            <AppText variant="bodySm" style={styles.notice}>
              {scopeNotice}
            </AppText>
          ) : null}
          {consultationNotice ? (
            <AppText variant="bodySm" style={styles.notice}>
              {consultationNotice}
            </AppText>
          ) : null}
          {!scopeNotice && !consultationNotice ? (
            <AppText variant="bodySm" color="secondary">
              {CONSULTATION_COPY.noticeLegalPending}
            </AppText>
          ) : null}

          <View style={styles.divider} />

          <AppText variant="labelLg" weight="semibold" style={styles.subheading}>
            {CONSULTATION_COPY.formsHeading}
          </AppText>
          <AppText variant="bodySm" color="secondary">
            {CONSULTATION_COPY.formsOnlyIds}
          </AppText>
          <AppText variant="captionMd" color="tertiary" style={styles.hint}>
            {`شناسهٔ طرحوارهٔ اعلام شده: ${formatCount(formRefCount)}`}
          </AppText>
        </>
      )}
    </Card>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    card: { gap: theme.spacing.sm },
    headRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
    },
    heading: { flexShrink: 1, textAlign: "right" },
    hint: { textAlign: "right" },
    counts: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      gap: theme.spacing.sm,
    },
    chips: { flexDirection: "row-reverse", flexWrap: "wrap", gap: theme.spacing.xs },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.border.secondary,
      marginVertical: theme.spacing.xs,
    },
    subheading: { textAlign: "right" },
    notice: { textAlign: "right" },
  });
