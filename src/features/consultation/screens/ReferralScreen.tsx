/**
 * Referral Screen (Workstream 5: Inter-specialty Referrals).
 *
 * Clinician-authorized referrals to specialist domains with consent boundaries.
 */

import React, { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useRoute } from "@react-navigation/native";
import { useNetInfo } from "@react-native-community/netinfo";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { navigationRef } from "@/src/navigation/navigationRef";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { consultationApi } from "@/src/lib/api/endpoints/consultation";

interface RouteParams {
  caseId: string;
  isProvider?: boolean;
}

const SPECIALTIES = [
  { value: "CARDIOLOGY", label: "قلب و عروق" },
  { value: "ENDOCRINOLOGY", label: "غدد و متابولیسم" },
  { value: "NEUROLOGY", label: "مغز و اعصاب" },
  { value: "GASTROENTEROLOGY", label: "گوارش و کبد" },
  { value: "PULMONOLOGY", label: "ریه و دستگاه تنفسی" },
  { value: "PHARMACOTHERAPY", label: "دارودرمانی تخصصی" },
];

const PRIORITIES = [
  { value: "routine", label: "عادی" },
  { value: "urgent", label: "فوری" },
];

export function ReferralScreen() {
  const route = useRoute();
  const { caseId, isProvider } = (route.params as RouteParams) || {
    caseId: "",
    isProvider: false,
  };
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { isConnected } = useNetInfo();
  const isOnline = isConnected !== false;

  const [targetDomain, setTargetDomain] = useState("CARDIOLOGY");
  const [priority, setPriority] = useState<"routine" | "urgent">("routine");
  const [summary, setSummary] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleCreate = async () => {
    if (!caseId || loading || !isOnline) return;
    if (!targetDomain) {
      setError("لطفاً تخصص مقصد را انتخاب کنید.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await consultationApi.createReferral({
        case_id: caseId,
        target_domain: targetDomain,
        priority,
        summary: summary.trim() || undefined,
      });
      setSuccess(true);
    } catch (err: any) {
      setError(err?.message || "خطا در ثبت ارجاع بالینی");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen contentPadding={0} edges={["top", "bottom"]}>
      <Header
        title="ارجاع به متخصص (Referral)"
        subtitle="ارجاع پرونده به حوزه تخصصی دیگر با رضایت بیمار"
        showBack
        onBackPress={() => navigationRef.goBack()}
      />

      <ScrollView contentContainerStyle={styles.content}>
        {success ? (
          <Card variant="default" padding="lg" style={styles.successCard}>
            <AppIcon name="CheckCircle" size={48} color={theme.colors.status.success} />
            <AppText variant="headingMd" weight="bold" style={styles.centerText}>
              ارجاع بالینی با موفقیت ثبت شد
            </AppText>
            <AppText variant="bodyMd" color="secondary" style={styles.centerText}>
              اطلاعات ارجاع و خلاصه پرونده به شبکه تخصصی ارسال شد.
            </AppText>
            <Button
              title="بازگشت به پرونده"
              variant="primary"
              fullWidth
              onPress={() => navigationRef.goBack()}
              style={styles.backBtn}
            />
          </Card>
        ) : (
          <>
            {error && (
              <Card variant="default" padding="md" style={styles.errorCard}>
                <AppText variant="bodySm" color="primary" style={styles.errorText}>
                  {error}
                </AppText>
              </Card>
            )}

            {/* Target Specialty */}
            <Card variant="default" padding="lg" style={styles.sectionCard}>
              <AppText variant="bodyMd" weight="bold" style={styles.sectionTitle}>
                تخصص مقصد
              </AppText>
              <View style={styles.chipRow}>
                {SPECIALTIES.map((s) => (
                  <Chip
                    key={s.value}
                    label={s.label}
                    variant={targetDomain === s.value ? "info" : "neutral"}
                    size="sm"
                    onPress={() => setTargetDomain(s.value)}
                  />
                ))}
              </View>
            </Card>

            {/* Priority */}
            <Card variant="default" padding="lg" style={styles.sectionCard}>
              <AppText variant="bodyMd" weight="bold" style={styles.sectionTitle}>
                اولویت ارجاع
              </AppText>
              <View style={styles.chipRow}>
                {PRIORITIES.map((p) => (
                  <Chip
                    key={p.value}
                    label={p.label}
                    variant={priority === p.value ? "info" : "neutral"}
                    size="sm"
                    onPress={() => setPriority(p.value as "routine" | "urgent")}
                  />
                ))}
              </View>
            </Card>

            {/* Clinical Summary */}
            <Card variant="default" padding="lg" style={styles.sectionCard}>
              <AppText variant="bodyMd" weight="bold" style={styles.sectionTitle}>
                خلاصه بالینی و علت ارجاع
              </AppText>
              <TextInput
                style={[
                  styles.input,
                  {
                    color: theme.colors.text.primary,
                    borderColor: theme.colors.border.secondary,
                    backgroundColor: theme.colors.background.elevated,
                  },
                ]}
                value={summary}
                onChangeText={setSummary}
                placeholder="توضیحات تشخیصی و راهنمای پزشک مقصد..."
                placeholderTextColor={theme.colors.text.tertiary}
                multiline
              />
            </Card>

            <Button
              title="ثبت و ارسال ارجاع"
              variant="primary"
              fullWidth
              onPress={handleCreate}
              loading={loading}
              disabled={!isOnline}
            />
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    content: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["6xl"],
      gap: theme.spacing.md,
    },
    successCard: {
      alignItems: "center",
      gap: theme.spacing.md,
    },
    centerText: {
      textAlign: "center",
    },
    backBtn: {
      marginTop: theme.spacing.md,
    },
    errorCard: {
      borderColor: theme.colors.status.error,
      backgroundColor: theme.colors.background.tinted,
    },
    errorText: {
      textAlign: "right",
    },
    sectionCard: {
      gap: theme.spacing.sm,
    },
    sectionTitle: {
      textAlign: "right",
    },
    chipRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.xs,
    },
    input: {
      minHeight: 90,
      borderWidth: 1,
      borderRadius: theme.radius.md,
      padding: theme.spacing.sm,
      textAlign: "right",
      fontSize: 14,
    },
  });
