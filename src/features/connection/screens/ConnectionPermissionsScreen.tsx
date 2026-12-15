/**
 * ConnectionPermissionsScreen — 4-Step Care Network Invitation Flow (Step 1 & Step 2).
 *
 * Step 1: چه کسی را دعوت می‌کنید؟
 *   - Step title (no subtitle) with 3-step WizardProgressBar
 *   - Alias input with label "نام مستعار"
 *   - Optional Role/Relationship picker with standard YARA Sheet popup (no default selection)
 *   - Borderless single-line transparency notice
 *   - Plain "ادامه" button (no icons)
 *
 * Step 2: تعیین دسترسی‌ها
 *   - Step title with 3-step WizardProgressBar (step 2 active)
 *   - Categorized human-language permissions (View, Log, Manage distinctly separated)
 *   - Sensitive data badge for Symptoms & Mood
 *   - RTL right-aligned text & left-aligned checkboxes
 *   - Finite duration options only (30, 90, 180, 365 days)
 *   - Safe area padding for bottom button above Android navigation bar
 *   - Transparent revocation rights reminder
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { Spacer } from "@/src/components/ui/Spacer";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon, IconName } from "@/src/components/ui/AppIcon";
import { Sheet } from "@/src/components/ui/Sheet";
import { Card } from "@/src/components/ui/Card";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { PermissionChecklist } from "../components/PermissionChecklist";
import { WizardProgressBar } from "../components/WizardProgressBar";
import { useCreateConnectionRequest } from "../hooks/useConnections";
import { useCompanionCustomizationStore } from "../state/useCompanionCustomizationStore";
import { connectionErrorToMessage } from "../utils/connectionErrors";
import {
  DEFAULT_CONNECTION_PERMISSIONS,
  type ConnectionPermission,
} from "../constants/connectionTypes";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { Routes } from "@/src/navigation";
import type { CareNetworkStackParamList } from "@/src/navigation/types";

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.Permissions">;

function useSafeInsets() {
  try {
    return useSafeAreaInsets();
  } catch {
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }
}

export const RELATIONSHIP_OPTIONS: {
  id: string;
  label: string;
  icon: IconName;
}[] = [
  { id: "spouse", label: "همسر", icon: "Heart" },
  { id: "parent", label: "والد (مادر / پدر)", icon: "User" },
  { id: "child", label: "فرزند", icon: "User" },
  { id: "sibling", label: "خواهر / برادر", icon: "Users" },
  { id: "nurse", label: "پرستار / مراقب", icon: "Activity" },
  { id: "doctor", label: "پزشک / درمانگر", icon: "HeartPulse" },
  { id: "other", label: "دوست / سایر", icon: "UserCheck" },
];

export const DURATION_OPTIONS: { days: number; label: string }[] = [
  { days: 30, label: "۳۰ روز" },
  { days: 90, label: "۹۰ روز (پیش‌فرض)" },
  { days: 180, label: "۱۸۰ روز (۶ ماه)" },
  { days: 365, label: "یک سال" },
];

export function ConnectionPermissionsScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const insets = useSafeInsets();
  const styles = makeStyles(theme);

  const createRequest = useCreateConnectionRequest();
  const setCompanionCustomization = useCompanionCustomizationStore(
    (s) => s.setCustomization,
  );

  // Step 1: Who are you inviting | Step 2: Permissions
  const [step, setStep] = useState<1 | 2>(1);

  // Step 1 state
  const [alias, setAlias] = useState("");
  // Optional relationship — default is null/empty as requested
  const [relationshipId, setRelationshipId] = useState<string | null>(null);
  const [isRolePickerVisible, setIsRolePickerVisible] = useState(false);

  // Step 2 state
  const [permissions, setPermissions] = useState<ConnectionPermission[]>(
    DEFAULT_CONNECTION_PERMISSIONS,
  );
  // Default to 90 days. "بدون انقضا" removed from frontend.
  const [durationDays, setDurationDays] = useState<number>(90);
  const [error, setError] = useState<string | null>(null);

  const selectedRel = RELATIONSHIP_OPTIONS.find((r) => r.id === relationshipId);
  const effectiveDisplayName = alias.trim() || selectedRel?.label || "همراه";

  const handleProceedToStep2 = () => {
    setError(null);
    setStep(2);
  };

  const handleSelectRelationship = (id: string | null) => {
    setRelationshipId(id);
    setIsRolePickerVisible(false);
  };

  const handleCreate = async () => {
    setError(null);
    if (permissions.length === 0) {
      setError("حداقل یک دسترسی باید انتخاب شود");
      return;
    }
    try {
      const result = await createRequest.mutateAsync({
        connection_type: "caregiver",
        target_type: "patient",
        requested_permissions: permissions,
        duration_days: durationDays,
      });

      // Save customization alias if provided
      if (result.id && alias.trim()) {
        setCompanionCustomization(result.id, { alias: alias.trim() });
      }

      navigation.replace(Routes.CareNetwork.Code, {
        connectionRequestId: result.id,
        code: result.code,
        qrRef: result.qr_ref,
        expiresAt: result.expires_at,
        alias: alias.trim() || undefined,
        relationship: selectedRel?.label,
      });
    } catch (err: unknown) {
      setError(
        connectionErrorToMessage(err, "خطا در ایجاد درخواست اتصال. لطفاً دوباره تلاش کنید."),
      );
    }
  };

  // Safe bottom padding for Android gesture bar and iOS home bar
  const bottomPadding = Math.max(insets.bottom, 16);

  // ================= STEP 1: چه کسی را دعوت می‌کنید؟ =================
  if (step === 1) {
    return (
      <Screen scrollable contentPadding={0}>
        <MedicationSelectionHeader
          title="دعوت از دیگران"
          onBack={() => navigation.goBack()}
        />

        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: bottomPadding + 32 }]}
          showsVerticalScrollIndicator={false}
        >
          {error ? <ErrorBanner message={error} /> : null}

          {/* Top Step Title (without subtitle) & 3-Step ProgressBar */}
          <View style={styles.stepTitleContainer}>
            <AppText variant="headingMd" color="primary" style={styles.rightAlign}>
              چه کسی را دعوت می‌کنید؟
            </AppText>
            <Spacer size={8} />
            <WizardProgressBar currentStep={1} />
          </View>

          <Spacer size={24} />

          {/* Alias / Nickname Input with label "نام مستعار" */}
          <Input
            label="نام مستعار"
            placeholder="مثال: مادر، همسر، پرستار"
            value={alias}
            onChangeText={setAlias}
            leftIcon="User"
          />

          <Spacer size={8} />

          {/* Relationship / Role Picker Row (Optional) */}
          <View style={styles.pickerFieldContainer}>
            <AppText variant="labelLg" color="primary" style={styles.rightAlign}>
              نسبت یا نقش
            </AppText>
            <Spacer size={8} />

            <Pressable
              style={({ pressed }) => [
                styles.pickerRow,
                pressed && { opacity: 0.8 },
              ]}
              onPress={() => setIsRolePickerVisible(true)}
              accessibilityRole="combobox"
              accessibilityLabel="انتخاب نسبت یا نقش"
            >
              {/* Left Side: Value or Placeholder + Chevron */}
              <View style={styles.pickerValueSide}>
                <AppText
                  variant="bodyMd"
                  color={selectedRel ? "primary" : "tertiary"}
                  weight={selectedRel ? "medium" : "regular"}
                >
                  {selectedRel ? selectedRel.label : "انتخاب کنید (اختیاری)"}
                </AppText>
                <AppIcon
                  name="ChevronLeft"
                  size={18}
                  color={selectedRel ? theme.colors.action.primary : theme.colors.text.tertiary}
                />
              </View>

              {/* Right Side: Icon & Title */}
              <View style={styles.pickerLabelSide}>
                <AppIcon
                  name={selectedRel ? selectedRel.icon : "Users"}
                  size={18}
                  color={selectedRel ? theme.colors.action.primary : theme.colors.text.tertiary}
                />
              </View>
            </Pressable>
          </View>

          <Spacer size={24} />

          {/* Single-Line Transparency Notice (Borderless, Concise) */}
          <View style={styles.singleLineNotice}>
            <AppIcon name="Shield" size={16} color={theme.colors.action.primary} />
            <AppText
              variant="captionMd"
              color="secondary"
              numberOfLines={1}
              style={styles.singleLineNoticeText}
            >
              نسبت انتخابی دسترسی ایجاد نمی‌کند؛ سطح دسترسی‌ها در مرحله بعد تعیین می‌شود.
            </AppText>
          </View>

          <Spacer size={32} />

          {/* Step 1 CTA: Title is strictly "ادامه" without icon */}
          <Button
            title="ادامه"
            onPress={handleProceedToStep2}
            fullWidth
            size="lg"
          />
        </ScrollView>

        {/* YARA Standard Sheet for Role / Relationship Selection */}
        <Sheet
          visible={isRolePickerVisible}
          onClose={() => setIsRolePickerVisible(false)}
          title="انتخاب نسبت یا نقش"
          showGrabber
          scrollable
        >
          <View style={styles.sheetContent}>
            {RELATIONSHIP_OPTIONS.map((opt) => {
              const isSelected = relationshipId === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  style={[
                    styles.sheetOptionRow,
                    isSelected && styles.sheetOptionRowSelected,
                  ]}
                  onPress={() => handleSelectRelationship(opt.id)}
                  accessibilityRole="radio"
                  accessibilityLabel={opt.label}
                  accessibilityState={{ selected: isSelected }}
                >
                  {/* Left Side: Checkmark if selected */}
                  <View style={styles.sheetCheckmarkSide}>
                    {isSelected ? (
                      <AppIcon
                        name="Check"
                        size={18}
                        color={theme.colors.action.primary}
                      />
                    ) : null}
                  </View>

                  {/* Right Side: Icon and Persian Label */}
                  <View style={styles.sheetOptionRight}>
                    <AppText
                      variant="bodyMd"
                      weight={isSelected ? "bold" : "regular"}
                      color={isSelected ? "primary" : "secondary"}
                    >
                      {opt.label}
                    </AppText>
                    <View
                      style={[
                        styles.sheetOptionIcon,
                        isSelected && styles.sheetOptionIconActive,
                      ]}
                    >
                      <AppIcon
                        name={opt.icon}
                        size={16}
                        color={
                          isSelected
                            ? theme.colors.action.primaryDark
                            : theme.colors.text.secondary
                        }
                      />
                    </View>
                  </View>
                </Pressable>
              );
            })}

            {/* Option to clear / without relationship */}
            {relationshipId ? (
              <Pressable
                style={styles.sheetClearRow}
                onPress={() => handleSelectRelationship(null)}
                accessibilityRole="button"
                accessibilityLabel="حذف انتخاب نسبت"
              >
                <AppText variant="captionMd" color="error">
                  بدون نسبت (حذف انتخاب)
                </AppText>
              </Pressable>
            ) : null}
          </View>
        </Sheet>
      </Screen>
    );
  }

  // ================= STEP 2: چه دسترسی‌هایی می‌خواهید بدهید؟ =================
  return (
    <Screen scrollable contentPadding={0}>
      <MedicationSelectionHeader
        title="دسترسی‌های همراه"
        onBack={() => setStep(1)}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomPadding + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        {error ? <ErrorBanner message={error} /> : null}

        {/* Top Step Title (without subtitle) & 3-Step ProgressBar */}
        <View style={styles.stepTitleContainer}>
          <AppText variant="headingMd" color="primary" style={styles.rightAlign}>
            تعیین دسترسی‌ها
          </AppText>
          <Spacer size={8} />
          <WizardProgressBar currentStep={2} />
        </View>

        <Spacer size={20} />

        {/* Companion Summary Bar */}
        <Card style={styles.companionSummaryCard}>
          <View style={styles.summaryRow}>
            <Pressable
              onPress={() => setStep(1)}
              style={styles.editStepBtn}
              accessibilityLabel="تغییر مشخصات همراه"
            >
              <AppText variant="captionSm" color="primary" weight="bold">
                تغییر
              </AppText>
              <AppIcon name="Edit" size={14} color={theme.colors.action.primary} />
            </Pressable>

            <View style={styles.summaryIdentity}>
              <View style={styles.summaryTextCol}>
                <AppText variant="bodyMd" weight="bold" color="primary" style={styles.rightAlign}>
                  دعوت برای: {effectiveDisplayName}
                </AppText>
                {selectedRel ? (
                  <AppText variant="captionSm" color="secondary" style={styles.rightAlign}>
                    نسبت: {selectedRel.label}
                  </AppText>
                ) : null}
              </View>
              <View style={styles.summaryAvatar}>
                <AppIcon
                  name={selectedRel?.icon || "User"}
                  size={20}
                  color={theme.colors.action.primary}
                />
              </View>
            </View>
          </View>
        </Card>

        <Spacer size={16} />

        {/* 4 Clarity Principles Banner */}
        <View style={styles.clarityCard}>
          <AppText variant="labelMd" weight="bold" color="primary" style={styles.rightAlign}>
            راهنمای انتخاب دسترسی‌ها
          </AppText>
          <Spacer size={8} />
          <AppText variant="captionMd" color="secondary" style={styles.rightAlign}>
            • <AppText variant="captionMd" weight="bold">مشاهده:</AppText> همراه فقط می‌تواند داده‌ها را ببیند.
          </AppText>
          <AppText variant="captionMd" color="secondary" style={styles.rightAlign}>
            • <AppText variant="captionMd" weight="bold">ثبت:</AppText> همراه می‌تواند مصرف دارو، اندازه‌گیری یا علامت جدید ثبت کند.
          </AppText>
          <AppText variant="captionMd" color="secondary" style={styles.rightAlign}>
            • <AppText variant="captionMd" weight="bold">مدیریت:</AppText> همراه امکان تغییر برنامه درمانی و تنظیمات را دارد.
          </AppText>
        </View>

        <Spacer size={20} />

        {/* Categorized Human-Friendly Permission Checklist */}
        <AppText variant="headingSm" color="primary" style={styles.rightAlign}>
          انتخاب دسترسی‌های مجاز
        </AppText>
        <Spacer size={4} />
        <AppText variant="captionMd" color="secondary" style={styles.rightAlign}>
          موارد مورد نظر را علامت بزنید (عنوان و توضیحات در سمت راست، گزینه‌ها در سمت چپ).
        </AppText>
        <Spacer size={12} />

        <PermissionChecklist
          selected={permissions}
          onChange={setPermissions}
          disabled={createRequest.isPending}
        />

        <Spacer size={24} />

        {/* Validity Duration Selector (Without "بدون انقضا") */}
        <View style={styles.durationSection}>
          <AppText variant="headingSm" color="primary" style={styles.rightAlign}>
            مدت اعتبار این اتصال
          </AppText>
          <Spacer size={4} />
          <AppText variant="captionMd" color="secondary" style={styles.rightAlign}>
            پس از پایان این مدت، دسترسی به‌طور خودکار قطع می‌شود مگر آنکه تمدید کنید.
          </AppText>
          <Spacer size={12} />

          <View style={styles.durationRow}>
            {DURATION_OPTIONS.map((o) => {
              const isSelected = durationDays === o.days;
              return (
                <Pressable
                  key={o.days}
                  style={[
                    styles.durationChip,
                    isSelected && styles.durationChipActive,
                  ]}
                  onPress={() => setDurationDays(o.days)}
                  accessibilityRole="button"
                  accessibilityLabel={o.label}
                  accessibilityState={{ selected: isSelected }}
                >
                  <AppText
                    variant="bodySm"
                    weight={isSelected ? "bold" : "regular"}
                    color={isSelected ? "inverse" : "primary"}
                  >
                    {o.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Spacer size={20} />

        {/* Revocation Guarantee Box */}
        <View style={styles.revocationNotice}>
          <AppIcon name="Lock" size={16} color={theme.colors.action.primary} />
          <AppText variant="captionMd" color="secondary" style={{ flex: 1, textAlign: "right" }}>
            حق لغو همیشگی: شما در هر زمان می‌توانید از بخش مدیریت شبکه مراقبت، هر یک از این دسترسی‌ها را تغییر داده یا ارتباط را فوراً لغو کنید.
          </AppText>
        </View>

        <Spacer size={24} />

        {/* Step 2 CTA with Safe Area Bottom Inset */}
        <Button
          title={createRequest.isPending ? "در حال ایجاد دعوت‌نامه..." : "ایجاد کد و دعوت‌نامه"}
          onPress={handleCreate}
          loading={createRequest.isPending}
          disabled={createRequest.isPending}
          fullWidth
          size="lg"
        />
      </ScrollView>
    </Screen>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    content: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
    },
    stepTitleContainer: {
      alignItems: "flex-end",
      width: "100%",
    },
    rightAlign: {
      textAlign: "right",
      width: "100%",
    },
    pickerFieldContainer: {
      width: "100%",
    },
    pickerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      height: 52,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.surface,
    },
    pickerValueSide: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    pickerLabelSide: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    singleLineNotice: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: 10,
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.md,
    },
    singleLineNoticeText: {
      flex: 1,
      textAlign: "right",
    },
    sheetContent: {
      paddingBottom: theme.spacing.lg,
      gap: theme.spacing.xs,
    },
    sheetOptionRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 12,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.surface,
    },
    sheetOptionRowSelected: {
      backgroundColor: theme.colors.action.primarySoft,
    },
    sheetCheckmarkSide: {
      width: 24,
      alignItems: "center",
      justifyContent: "center",
    },
    sheetOptionRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
    },
    sheetOptionIcon: {
      width: 32,
      height: 32,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    sheetOptionIconActive: {
      backgroundColor: theme.colors.action.primarySoft,
    },
    sheetClearRow: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing.md,
      marginTop: theme.spacing.xs,
    },
    companionSummaryCard: {
      padding: theme.spacing.md,
    },
    summaryRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    editStepBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      padding: 6,
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.action.primarySoft,
    },
    summaryIdentity: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
    },
    summaryTextCol: {
      alignItems: "flex-end",
    },
    summaryAvatar: {
      width: 40,
      height: 40,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    clarityCard: {
      backgroundColor: theme.colors.action.primarySoft,
      borderRadius: theme.radius.md,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.action.primary,
    },
    durationSection: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    durationRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.sm,
    },
    durationChip: {
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      backgroundColor: theme.colors.background.surface,
    },
    durationChipActive: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    revocationNotice: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      padding: theme.spacing.md,
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.md,
    },
  });
