/**
 * Follow-up Scheduling Screen (Workstream 5: Referrals & Follow-ups).
 *
 * Clinician-driven follow-up recommendation and reminder setup.
 */

import React, { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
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
  serviceCaseId: string;
}

const FOLLOW_UP_TYPES = [
  { value: "RECOMMENDATION", label: "توصیه عمومی" },
  { value: "REMINDER", label: "یادآور مصرف دارو" },
  { value: "STATUS_CHECK", label: "بررسی وضعیت بهبودی" },
  { value: "NEW_CONSULTATION_REQUEST", label: "درخواست مشاوره مجدد" },
];

export function FollowUpScreen() {
  const route = useRoute();
  const { serviceCaseId } = (route.params as RouteParams) || { serviceCaseId: "" };
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { isConnected } = useNetInfo();
  const isOnline = isConnected !== false;

  const [followUpType, setFollowUpType] = useState("RECOMMENDATION");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleCreate = async () => {
    if (!serviceCaseId || loading || !isOnline) return;
    setLoading(true);
    setError(null);
    try {
      await consultationApi.createFollowUp({
        service_case_id: serviceCaseId,
        follow_up_type: followUpType,
        notes: notes.trim() || undefined,
      });
      setSuccess(true);
    } catch (err: any) {
      setError(err?.message || "خطا در ثبت پیگیری بالینی");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen contentPadding={0} edges={["top", "bottom"]}>
      <Header
        title="برنامه‌ریزی پیگیری (Follow-up)"
        subtitle="تعیین زمان‌بندی و توصیه‌های بعدی بیمار"
        showBack
        onBackPress={() => navigationRef.goBack()}
      />

      <ScrollView contentContainerStyle={styles.content}>
        {success ? (
          <Card variant="default" padding="lg" style={styles.successCard}>
            <AppIcon name="CheckCircle" size={48} color={theme.colors.status.success} />
            <AppText variant="headingMd" weight="bold" style={styles.centerText}>
              پیگیری با موفقیت ثبت شد
            </AppText>
            <AppText variant="bodyMd" color="secondary" style={styles.centerText}>
              اطلاعیه و برنامه پیگیری به پرونده بیمار افزوده شد.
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

            {/* Type selector */}
            <Card variant="default" padding="lg" style={styles.sectionCard}>
              <AppText variant="bodyMd" weight="bold" style={styles.sectionTitle}>
                نوع پیگیری
              </AppText>
              <View style={styles.chipRow}>
                {FOLLOW_UP_TYPES.map((t) => (
                  <Chip
                    key={t.value}
                    label={t.label}
                    variant={followUpType === t.value ? "info" : "neutral"}
                    size="sm"
                    onPress={() => setFollowUpType(t.value)}
                  />
                ))}
              </View>
            </Card>

            {/* Notes */}
            <Card variant="default" padding="lg" style={styles.sectionCard}>
              <AppText variant="bodyMd" weight="bold" style={styles.sectionTitle}>
                یادداشت و دستورالعمل پیگیری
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
                value={notes}
                onChangeText={setNotes}
                placeholder="توضیحات تکمیلی برای بیمار..."
                placeholderTextColor={theme.colors.text.tertiary}
                multiline
              />
            </Card>

            <Button
              title="ثبت برنامه پیگیری"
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
      minHeight: 80,
      borderWidth: 1,
      borderRadius: theme.radius.md,
      padding: theme.spacing.sm,
      textAlign: "right",
      fontSize: 14,
    },
  });
