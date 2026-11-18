/**
 * Clinical Record Screen (Workstream 5 & 6: Structured Record & Prescriptions).
 *
 * Patient-accessible read-only view with structured sections (Assessment, Findings,
 * Care Plans, Recommendations). Provider-accessible editor for authorized clinicians.
 */

import React, { useCallback, useEffect, useState } from "react";
import {
  Platform,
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
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { navigationRef } from "@/src/navigation/navigationRef";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import {
  consultationApi,
  type CarePlanItem,
  type ClinicalFinding,
  type ClinicalRecord,
} from "@/src/lib/api/endpoints/consultation";

interface RouteParams {
  recordId: string;
  isProvider?: boolean;
}

export function ClinicalRecordScreen() {
  const route = useRoute();
  const { recordId, isProvider } = (route.params as RouteParams) || {
    recordId: "",
    isProvider: false,
  };
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { isConnected } = useNetInfo();
  const isOnline = isConnected !== false;

  const [record, setRecord] = useState<ClinicalRecord | null>(null);
  const [findings, setFindings] = useState<ClinicalFinding[]>([]);
  const [carePlans, setCarePlans] = useState<CarePlanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);

  // Editable fields for clinicians
  const [reasonForVisit, setReasonForVisit] = useState("");
  const [providerAssessment, setProviderAssessment] = useState("");
  const [recommendations, setRecommendations] = useState("");
  const [newFindingDesc, setNewFindingDesc] = useState("");
  const [newCarePlanDesc, setNewCarePlanDesc] = useState("");

  const loadData = useCallback(async () => {
    if (!recordId) return;
    setLoading(true);
    setError(null);
    try {
      const rec = await consultationApi.getClinicalRecord(recordId);
      setRecord(rec);
      setReasonForVisit(rec.reason_for_visit || "");
      setProviderAssessment(rec.provider_assessment || "");
      setRecommendations(rec.recommendations || "");

      const [fList, cpList] = await Promise.all([
        consultationApi.listFindings(recordId).catch(() => []),
        consultationApi.listCarePlanItems(recordId).catch(() => []),
      ]);
      setFindings(Array.isArray(fList) ? fList : []);
      setCarePlans(Array.isArray(cpList) ? cpList : []);
    } catch (err: any) {
      setError(err?.message || "خطا در دریافت پرونده بالینی");
    } finally {
      setLoading(false);
    }
  }, [recordId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveDraft = async () => {
    if (!recordId || saving) return;
    setSaving(true);
    try {
      const updated = await consultationApi.updateClinicalRecord(recordId, {
        reason_for_visit: reasonForVisit,
        provider_assessment: providerAssessment,
        recommendations,
      });
      setRecord(updated);
      setEditMode(false);
    } catch (err: any) {
      setError(err?.message || "خطا در ذخیره پیش‌نویس");
    } finally {
      setSaving(false);
    }
  };

  const handleFinalize = async () => {
    if (!recordId || saving) return;
    setSaving(true);
    try {
      const finalized = await consultationApi.finalizeClinicalRecord(recordId);
      setRecord(finalized);
      setEditMode(false);
    } catch (err: any) {
      setError(err?.message || "خطا در نهایی‌سازی پرونده");
    } finally {
      setSaving(false);
    }
  };

  const handleAddFinding = async () => {
    if (!newFindingDesc.trim() || saving) return;
    try {
      const item = await consultationApi.createFinding(recordId, {
        finding_type: "OBSERVATION",
        description: newFindingDesc.trim(),
        source: "CLINICIAN",
      });
      setFindings((prev) => [...prev, item]);
      setNewFindingDesc("");
    } catch (err: any) {
      setError(err?.message || "خطا در افزودن یافته بالینی");
    }
  };

  const handleAddCarePlan = async () => {
    if (!newCarePlanDesc.trim() || saving) return;
    try {
      const cp = await consultationApi.createCarePlanItem(recordId, {
        item_type: "ACTION_ITEM",
        description: newCarePlanDesc.trim(),
      });
      setCarePlans((prev) => [...prev, cp]);
      setNewCarePlanDesc("");
    } catch (err: any) {
      setError(err?.message || "خطا در افزودن برنامه مراقبتی");
    }
  };

  const getStatusChip = (status?: string) => {
    switch (status) {
      case "FINALIZED":
        return <Chip label="نهایی شده" variant="success" size="sm" />;
      case "AMENDED":
        return <Chip label="اصلاح شده" variant="info" size="sm" />;
      case "DRAFT":
        return <Chip label="پیش‌نویس" variant="neutral" size="sm" />;
      default:
        return <Chip label={status || "نامشخص"} variant="neutral" size="sm" />;
    }
  };

  return (
    <Screen contentPadding={0} edges={["top", "bottom"]}>
      <Header
        title="پرونده بالینی مشاوره"
        subtitle={record ? `نسخه ${record.version} — ${record.status}` : undefined}
        showBack
        onBackPress={() => navigationRef.goBack()}
      />

      {loading ? (
        <LoadingState message="در حال دریافت پرونده بالینی..." />
      ) : error && !record ? (
        <View style={styles.errorContainer}>
          <ErrorState
            message="عدم دسترسی به پرونده"
            detail={error}
            onRetry={loadData}
            retryLabel="تلاش مجدد"
          />
        </View>
      ) : record ? (
        <ScrollView contentContainerStyle={styles.content}>
          {/* Header Card */}
          <Card variant="default" padding="lg" style={styles.headerCard}>
            <View style={styles.topRow}>
              <View style={styles.recordIdGroup}>
                <AppText variant="captionSm" color="tertiary">
                  شناسه پرونده
                </AppText>
                <AppText variant="captionMd" weight="medium" style={styles.monoText}>
                  {record.record_id.substring(0, 8)}...
                </AppText>
              </View>
              {getStatusChip(record.status)}
            </View>

            {isProvider && record.status === "DRAFT" && (
              <Button
                title={editMode ? "لغو ویرایش" : "ویرایش پرونده"}
                variant={editMode ? "ghost" : "outline"}
                size="sm"
                onPress={() => setEditMode((prev) => !prev)}
                style={styles.editToggleBtn}
              />
            )}
          </Card>

          {/* Reason For Visit */}
          <Card variant="default" padding="lg" style={styles.sectionCard}>
            <View style={styles.sectionTitleRow}>
              <AppIcon name="FileText" size={18} color={theme.colors.action.primary} />
              <AppText variant="bodyMd" weight="bold">
                علت مراجعه و شرح حال
              </AppText>
            </View>
            {editMode ? (
              <TextInput
                style={[
                  styles.input,
                  {
                    color: theme.colors.text.primary,
                    borderColor: theme.colors.border.secondary,
                    backgroundColor: theme.colors.background.elevated,
                  },
                ]}
                value={reasonForVisit}
                onChangeText={setReasonForVisit}
                placeholder="شرح علت مراجعه بیمار..."
                placeholderTextColor={theme.colors.text.tertiary}
                multiline
              />
            ) : (
              <AppText variant="bodyMd" color="secondary" style={styles.valueText}>
                {record.reason_for_visit || "شرح حالی ثبت نشده است."}
              </AppText>
            )}
          </Card>

          {/* Provider Assessment */}
          <Card variant="default" padding="lg" style={styles.sectionCard}>
            <View style={styles.sectionTitleRow}>
              <AppIcon name="Stethoscope" size={18} color={theme.colors.action.primary} />
              <AppText variant="bodyMd" weight="bold">
                ارزیابی و تشخیص پزشک
              </AppText>
            </View>
            {editMode ? (
              <TextInput
                style={[
                  styles.input,
                  {
                    color: theme.colors.text.primary,
                    borderColor: theme.colors.border.secondary,
                    backgroundColor: theme.colors.background.elevated,
                  },
                ]}
                value={providerAssessment}
                onChangeText={setProviderAssessment}
                placeholder="ارزیابی بالینی و تشخیص اولیه..."
                placeholderTextColor={theme.colors.text.tertiary}
                multiline
              />
            ) : (
              <AppText variant="bodyMd" color="secondary" style={styles.valueText}>
                {record.provider_assessment || "ارزیابی پزشکی هنوز تکمیل نشده است."}
              </AppText>
            )}
          </Card>

          {/* Findings */}
          <Card variant="default" padding="lg" style={styles.sectionCard}>
            <View style={styles.sectionTitleRow}>
              <AppIcon name="Activity" size={18} color={theme.colors.action.primary} />
              <AppText variant="bodyMd" weight="bold">
                یافته‌های بالینی (Findings)
              </AppText>
            </View>
            {findings.length === 0 ? (
              <AppText variant="captionMd" color="tertiary" style={styles.valueText}>
                یافته‌ای ثبت نشده است.
              </AppText>
            ) : (
              findings.map((f, i) => (
                <View key={f.finding_id || i} style={styles.bulletItem}>
                  <AppIcon name="CheckCircle" size={14} color={theme.colors.status.success} />
                  <AppText variant="bodySm" color="primary" style={styles.bulletText}>
                    {f.description}
                  </AppText>
                </View>
              ))
            )}
            {editMode && (
              <View style={styles.addItemRow}>
                <TextInput
                  style={[
                    styles.inputSmall,
                    {
                      color: theme.colors.text.primary,
                      borderColor: theme.colors.border.secondary,
                      backgroundColor: theme.colors.background.elevated,
                    },
                  ]}
                  value={newFindingDesc}
                  onChangeText={setNewFindingDesc}
                  placeholder="افزودن یافته جدید..."
                  placeholderTextColor={theme.colors.text.tertiary}
                />
                <Button
                  title="افزودن"
                  size="sm"
                  onPress={handleAddFinding}
                  disabled={!newFindingDesc.trim()}
                />
              </View>
            )}
          </Card>

          {/* Care Plans */}
          <Card variant="default" padding="lg" style={styles.sectionCard}>
            <View style={styles.sectionTitleRow}>
              <AppIcon name="ClipboardList" size={18} color={theme.colors.action.primary} />
              <AppText variant="bodyMd" weight="bold">
                برنامه مراقبتی (Care Plan)
              </AppText>
            </View>
            {carePlans.length === 0 ? (
              <AppText variant="captionMd" color="tertiary" style={styles.valueText}>
                برنامه مراقبتی ثبت نشده است.
              </AppText>
            ) : (
              carePlans.map((cp, i) => (
                <View key={cp.plan_id || i} style={styles.bulletItem}>
                  <AppIcon name="ArrowLeft" size={14} color={theme.colors.action.primary} />
                  <AppText variant="bodySm" color="primary" style={styles.bulletText}>
                    {cp.description}
                  </AppText>
                </View>
              ))
            )}
            {editMode && (
              <View style={styles.addItemRow}>
                <TextInput
                  style={[
                    styles.inputSmall,
                    {
                      color: theme.colors.text.primary,
                      borderColor: theme.colors.border.secondary,
                      backgroundColor: theme.colors.background.elevated,
                    },
                  ]}
                  value={newCarePlanDesc}
                  onChangeText={setNewCarePlanDesc}
                  placeholder="افزودن برنامه مراقبت..."
                  placeholderTextColor={theme.colors.text.tertiary}
                />
                <Button
                  title="افزودن"
                  size="sm"
                  onPress={handleAddCarePlan}
                  disabled={!newCarePlanDesc.trim()}
                />
              </View>
            )}
          </Card>

          {/* Recommendations */}
          <Card variant="default" padding="lg" style={styles.sectionCard}>
            <View style={styles.sectionTitleRow}>
              <AppIcon name="Shield" size={18} color={theme.colors.action.primary} />
              <AppText variant="bodyMd" weight="bold">
                توصیه‌ها و دستورات دارویی
              </AppText>
            </View>
            {editMode ? (
              <TextInput
                style={[
                  styles.input,
                  {
                    color: theme.colors.text.primary,
                    borderColor: theme.colors.border.secondary,
                    backgroundColor: theme.colors.background.elevated,
                  },
                ]}
                value={recommendations}
                onChangeText={setRecommendations}
                placeholder="توصیه‌های تکمیلی پزشک..."
                placeholderTextColor={theme.colors.text.tertiary}
                multiline
              />
            ) : (
              <AppText variant="bodyMd" color="secondary" style={styles.valueText}>
                {record.recommendations || "توصیه‌ای ثبت نشده است."}
              </AppText>
            )}
          </Card>

          {/* Actions for Clinicians */}
          {isProvider && editMode && (
            <View style={styles.actionButtons}>
              <Button
                title="ذخیره پیش‌نویس"
                variant="outline"
                fullWidth
                onPress={handleSaveDraft}
                loading={saving}
              />
              <Button
                title="تایید و نهایی‌سازی پرونده"
                variant="primary"
                fullWidth
                onPress={handleFinalize}
                loading={saving}
              />
            </View>
          )}
        </ScrollView>
      ) : null}
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    errorContainer: {
      flex: 1,
      padding: theme.spacing.lg,
      justifyContent: "center",
    },
    content: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["6xl"],
      gap: theme.spacing.md,
    },
    headerCard: {
      gap: theme.spacing.sm,
    },
    topRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    recordIdGroup: {
      alignItems: "flex-end",
    },
    monoText: {
      fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
    },
    editToggleBtn: {
      alignSelf: "flex-start",
      marginTop: theme.spacing.xs,
    },
    sectionCard: {
      gap: theme.spacing.sm,
    },
    sectionTitleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    valueText: {
      textAlign: "right",
      lineHeight: 22,
    },
    bulletItem: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing.xxs,
    },
    bulletText: {
      flex: 1,
      textAlign: "right",
    },
    input: {
      minHeight: 70,
      borderWidth: 1,
      borderRadius: theme.radius.md,
      padding: theme.spacing.sm,
      textAlign: "right",
      fontSize: 14,
    },
    inputSmall: {
      flex: 1,
      height: 38,
      borderWidth: 1,
      borderRadius: theme.radius.sm,
      paddingHorizontal: theme.spacing.sm,
      textAlign: "right",
      fontSize: 13,
    },
    addItemRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
      marginTop: theme.spacing.xs,
    },
    actionButtons: {
      gap: theme.spacing.sm,
      marginTop: theme.spacing.md,
    },
  });
