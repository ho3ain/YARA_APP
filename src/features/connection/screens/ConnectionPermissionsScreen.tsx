/**
 * ConnectionPermissionsScreen — 4-Step Care Network Invitation Flow (Step 1 & Step 2).
 *
 * Refined and polished with:
 * 1. Centered step title with Left-to-Right (LTR) 3-step WizardProgressBar.
 * 2. Standard Input for "نام مستعار" with label positioned directly above the box.
 * 3. Horizontal single-row relationship selector with label on the right and selected value / "انتخاب کنید (اختیاری)" on the left (opposite the label, borderless, no background).
 * 4. YARA standard Bottom Sheet popup for role selection with meaningful icons, custom role typing, and confirm action.
 * 5. Shortened borderless transparency note placed at the bottom directly above the "ادامه" button.
 * 6. Pinned bottom "ادامه" action button with safe area insets.
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useRef, useState } from "react";
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import Toast from "react-native-toast-message";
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
import { toPersianDigits } from "@/src/utils/digits";
import { haptics } from "@/src/lib/haptics";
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

export interface RelationshipOption {
  id: string;
  label: string;
  icon: IconName;
  isCustom?: boolean;
}

export const RELATIONSHIP_OPTIONS: RelationshipOption[] = [
  { id: "spouse", label: "همسر", icon: "HeartHandshake" },
  { id: "parent", label: "والد (مادر / پدر)", icon: "UserCheck" },
  { id: "child", label: "فرزند", icon: "User" },
  { id: "sibling", label: "خواهر / برادر", icon: "Users" },
  { id: "nurse", label: "پرستار / مراقب", icon: "Activity" },
  { id: "doctor", label: "پزشک / درمانگر", icon: "Stethoscope" },
  { id: "custom", label: "سایر / نقش دلخواه", icon: "Edit3", isCustom: true },
];

export const DURATION_OPTIONS: { days: number; label: string; sublabel?: string }[] = [
  { days: 30, label: "۳۰ روز", sublabel: "یک ماه" },
  { days: 60, label: "۶۰ روز", sublabel: "دو ماه" },
  { days: 90, label: "۹۰ روز", sublabel: "پیش‌فرض" },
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

  // Step transition animation
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  const animateTransition = (nextStep: 1 | 2) => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 120,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: nextStep === 2 ? -20 : 20,
        duration: 120,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setStep(nextStep);
      slideAnim.setValue(nextStep === 2 ? 20 : -20);
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();
    });
  };

  // Step 1 state
  const [alias, setAlias] = useState("");
  const [selectedRole, setSelectedRole] = useState<{
    id: string;
    label: string;
    icon: IconName;
  } | null>(null);

  // Bottom Sheet Modal state
  const [isRoleSheetVisible, setIsRoleSheetVisible] = useState(false);
  const [tempRoleChoice, setTempRoleChoice] = useState<string | null>(null);
  const [customRoleInput, setCustomRoleInput] = useState("");

  // Open Sheet & sync temporary selection
  const handleOpenRoleSheet = () => {
    if (selectedRole) {
      setTempRoleChoice(selectedRole.id);
      if (selectedRole.id === "custom") {
        setCustomRoleInput(selectedRole.label);
      }
    } else {
      setTempRoleChoice(null);
      setCustomRoleInput("");
    }
    setIsRoleSheetVisible(true);
  };

  const handleConfirmRoleSheet = () => {
    if (!tempRoleChoice) {
      setSelectedRole(null);
      setIsRoleSheetVisible(false);
      return;
    }

    if (tempRoleChoice === "custom") {
      const trimmed = customRoleInput.trim();
      if (trimmed) {
        setSelectedRole({
          id: "custom",
          label: trimmed,
          icon: "UserCheck",
        });
      }
    } else {
      const match = RELATIONSHIP_OPTIONS.find((r) => r.id === tempRoleChoice);
      if (match) {
        setSelectedRole({
          id: match.id,
          label: match.label,
          icon: match.icon,
        });
      }
    }
    setIsRoleSheetVisible(false);
  };

  // Step 2 state
  const [permissions, setPermissions] = useState<ConnectionPermission[]>(
    DEFAULT_CONNECTION_PERMISSIONS,
  );
  const [durationDays, setDurationDays] = useState<number>(90);
  const [error, setError] = useState<string | null>(null);

  const effectiveDisplayName = alias.trim() || selectedRole?.label || "همراه";

  const handleProceedToStep2 = () => {
    setError(null);
    animateTransition(2);
  };

  const handleBackToStep1 = () => {
    setError(null);
    animateTransition(1);
  };

  const handleCreate = async () => {
    setError(null);
    if (permissions.length === 0) {
      const msg = "حداقل یک دسترسی باید انتخاب شود";
      setError(msg);
      Toast.show({
        type: "error",
        text1: msg,
        position: "top",
      });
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
        relationship: selectedRole?.label,
      });
    } catch (err: unknown) {
      const msg = connectionErrorToMessage(
        err,
        "خطا در ایجاد درخواست اتصال. لطفاً دوباره تلاش کنید.",
      );
      setError(msg);
      Toast.show({
        type: "error",
        text1: msg,
        position: "top",
      });
    }
  };

  const bottomPadding = Math.max(insets.bottom, 16);

  // Check if role sheet confirm button should be enabled
  const isSheetConfirmEnabled =
    Boolean(tempRoleChoice) &&
    (tempRoleChoice !== "custom" || customRoleInput.trim().length > 0);

  return (
    <Screen contentPadding={0}>
      <MedicationSelectionHeader
        title={step === 1 ? "دعوت از دیگران" : "دسترسی‌های همراه"}
        onBack={() => {
          if (step === 2) {
            handleBackToStep1();
          } else {
            navigation.goBack();
          }
        }}
      />

      <Animated.View
        style={[
          styles.mainFlexContainer,
          {
            opacity: fadeAnim,
            transform: [{ translateX: slideAnim }],
          },
        ]}
      >
        {step === 1 ? (
          // ================= STEP 1: چه کسی را دعوت می‌کنید؟ =================
          <View style={styles.stepContainer}>
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {error ? <ErrorBanner message={error} /> : null}

              {/* Centered Step Title & LTR 3-Step ProgressBar */}
              <View style={styles.stepHeaderCenter}>
                <AppText
                  variant="headingMd"
                  color="primary"
                  align="center"
                  style={styles.centerTitle}
                >
                  چه کسی را دعوت می‌کنید؟
                </AppText>
                <Spacer size={8} />
                <WizardProgressBar currentStep={1} />
              </View>

              <Spacer size={24} />

              {/* Alias input with label above the box */}
              <Input
                label="نام مستعار"
                placeholder="مثال: مادر، همسر، پرستار"
                value={alias}
                onChangeText={setAlias}
              />

              <Spacer size={8} />

              {/* Relationship / Role Row: Label on right, Selection directly opposite on left */}
              <View style={styles.roleRowContainer}>
                {/* Left Side: Value or Placeholder + ChevronDown */}
                <Pressable
                  style={({ pressed }) => [
                    styles.textOnlyTrigger,
                    pressed && { opacity: 0.7 },
                  ]}
                  onPress={handleOpenRoleSheet}
                  accessibilityRole="button"
                  accessibilityLabel="انتخاب نسبت یا نقش"
                >
                  <AppIcon
                    name="ChevronDown"
                    size={16}
                    color={selectedRole ? theme.colors.action.primary : theme.colors.text.tertiary}
                  />
                  {selectedRole ? (
                    <View style={styles.selectedRoleDisplay}>
                      <AppText variant="bodyMd" weight="bold" color="primary">
                        {selectedRole.label}
                      </AppText>
                      <AppIcon
                        name={selectedRole.icon}
                        size={18}
                        color={theme.colors.action.primary}
                      />
                    </View>
                  ) : (
                    <AppText variant="bodyMd" color="tertiary">
                      انتخاب کنید (اختیاری)
                    </AppText>
                  )}
                </Pressable>

                {/* Right Side: Label */}
                <AppText variant="labelLg" color="primary" style={styles.rightAlignText}>
                  نسبت یا نقش
                </AppText>
              </View>
            </ScrollView>

            {/* Pinned Bottom Footer with Shortened Notice + "ادامه" Button */}
            <View style={[styles.bottomFooter, { paddingBottom: bottomPadding + 8 }]}>
              {/* Shortened Borderless Notice directly above the button */}
              <View style={styles.singleLineNotice}>
                <AppIcon name="Shield" size={15} color={theme.colors.action.primary} />
                <AppText
                  variant="captionSm"
                  color="secondary"
                  numberOfLines={1}
                  style={styles.singleLineNoticeText}
                >
                  نسبت یا نام انتخابی دسترسی ایجاد نمی‌کند؛ دسترسی‌ها در مرحله بعد تعیین می‌شود.
                </AppText>
              </View>

              <Spacer size={12} />

              <Button
                title="ادامه"
                onPress={handleProceedToStep2}
                fullWidth
                size="lg"
              />
            </View>
          </View>
        ) : (
          // ================= STEP 2: چه دسترسی‌هایی می‌خواهید بدهید؟ =================
          <View style={styles.stepContainer}>
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              {error ? <ErrorBanner message={error} /> : null}

              {/* Centered Step Title & LTR 3-Step ProgressBar */}
              <View style={styles.stepHeaderCenter}>
                <AppText
                  variant="headingMd"
                  color="primary"
                  align="center"
                  style={styles.centerTitle}
                >
                  تعیین دسترسی‌ها
                </AppText>
                <Spacer size={8} />
                <WizardProgressBar currentStep={2} />
              </View>

              <Spacer size={20} />

              {/* Companion Summary Bar: Avatar on Right, Name and Role next to it */}
              <Card style={styles.companionSummaryCard}>
                <View style={styles.summaryRow}>
                  {/* Right Side (RTL Start): Avatar on Right, Name & Role to its left */}
                  <View style={styles.summaryIdentity}>
                    <View style={styles.summaryAvatar}>
                      <AppIcon
                        name={selectedRole?.icon || "User"}
                        size={22}
                        color={theme.colors.action.primary}
                      />
                    </View>
                    <View style={styles.summaryTextCol}>
                      <AppText variant="bodyMd" weight="bold" color="primary" style={styles.rightAlign}>
                        {alias.trim() || "همراه مراقبت"}
                      </AppText>
                      <AppText variant="captionSm" color="secondary" style={styles.rightAlign}>
                        {selectedRole?.label || "بدون نقش مشخص"}
                      </AppText>
                    </View>
                  </View>

                  {/* Left Side (RTL End): Change button */}
                  <Pressable
                    onPress={handleBackToStep1}
                    style={styles.editStepBtn}
                    accessibilityLabel="تغییر مشخصات همراه"
                  >
                    <AppIcon name="Edit" size={14} color={theme.colors.action.primary} />
                    <AppText variant="captionSm" color="primary" weight="bold">
                      تغییر
                    </AppText>
                  </Pressable>
                </View>
              </Card>

              <Spacer size={16} />

              {/* Borderless & Backgroundless Indented Guide with Distinctly Colored Icons & Faint Borders */}
              <View style={styles.guideContainer}>
                {/* 1. View / مشاهده */}
                <View style={styles.guideRow}>
                  <AppIcon name="Eye" size={20} color={theme.colors.action.primary} />
                  <View style={styles.guideTextCol}>
                    <AppText variant="bodySm" color="secondary" style={styles.rightAlign}>
                      <AppText variant="bodySm" weight="bold" color="primary">
                        مشاهده:{" "}
                      </AppText>
                      همراه فقط می‌تواند داده‌ها و گزارش‌ها را ببیند.
                    </AppText>
                  </View>
                </View>

                {/* 2. Log / ثبت */}
                <View style={styles.guideRow}>
                  <AppIcon
                    name="Plus"
                    size={20}
                    color={theme.colors.status.success}
                    strokeWidth={2.5}
                  />
                  <View style={styles.guideTextCol}>
                    <AppText variant="bodySm" color="secondary" style={styles.rightAlign}>
                      <AppText variant="bodySm" weight="bold" color="success">
                        ثبت:{" "}
                      </AppText>
                      همراه می‌تواند مصرف دارو، اندازه‌گیری یا علامت جدید ثبت کند.
                    </AppText>
                  </View>
                </View>

                {/* 3. Manage / مدیریت */}
                <View style={styles.guideRow}>
                  <AppIcon
                    name="Sliders"
                    size={20}
                    color={theme.colors.action.primaryDark}
                    strokeWidth={2.2}
                  />
                  <View style={styles.guideTextCol}>
                    <AppText variant="bodySm" color="secondary" style={styles.rightAlign}>
                      <AppText variant="bodySm" weight="bold" color="primary">
                        مدیریت:{" "}
                      </AppText>
                      همراه امکان تغییر برنامه درمانی و تنظیمات را دارد.
                    </AppText>
                  </View>
                </View>
              </View>

              <Spacer size={24} />

              {/* Centered Heading Title with Top Margin */}
              <AppText
                variant="headingSm"
                weight="bold"
                color="primary"
                align="center"
                style={styles.centerTitle}
              >
                انتخاب دسترسی‌های مجاز
              </AppText>

              <Spacer size={14} />

              <PermissionChecklist
                selected={permissions}
                onChange={setPermissions}
                disabled={createRequest.isPending}
              />

              <Spacer size={24} />

              {/* Modern Segmented Duration Card */}
              <View style={styles.durationSection}>
                <View style={styles.durationHeaderRow}>
                  <View style={styles.durationTitleGroup}>
                    <View style={styles.durationIconBox}>
                      <AppIcon name="Calendar" size={18} color={theme.colors.action.primary} />
                    </View>
                    <View style={styles.durationTitleTextGroup}>
                      <AppText variant="headingSm" color="primary" style={styles.rightAlign}>
                        مدت اعتبار این اتصال
                      </AppText>
                      <AppText variant="captionSm" color="secondary" style={styles.rightAlign}>
                        پس از پایان این بازه، دسترسی به‌طور خودکار قطع می‌شود.
                      </AppText>
                    </View>
                  </View>
                </View>

                <Spacer size={14} />

                {/* 3 Modern Equal-Width Segmented Cards */}
                <View style={styles.durationSegmentedRow}>
                  {DURATION_OPTIONS.map((o) => {
                    const isSelected = durationDays === o.days;
                    return (
                      <Pressable
                        key={o.days}
                        style={({ pressed }) => [
                          styles.durationCard,
                          isSelected && styles.durationCardActive,
                          pressed && { opacity: 0.85 },
                        ]}
                        onPress={() => {
                          haptics.selection();
                          setDurationDays(o.days);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`${o.label}${o.sublabel ? `، ${o.sublabel}` : ""}`}
                        accessibilityState={{ selected: isSelected }}
                      >
                        <AppText
                          variant="bodyMd"
                          weight="bold"
                          color={isSelected ? "primary" : "secondary"}
                          align="center"
                        >
                          {o.label}
                        </AppText>
                        {o.sublabel ? (
                          <AppText
                            variant="captionSm"
                            weight={isSelected ? "bold" : "regular"}
                            color={isSelected ? "primary" : "tertiary"}
                            align="center"
                            style={styles.durationSublabel}
                          >
                            {o.sublabel}
                          </AppText>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <Spacer size={24} />
            </ScrollView>

            {/* Pinned Bottom Footer with Revocation Notice + Action Button */}
            <View style={[styles.bottomFooter, { paddingBottom: bottomPadding + 8 }]}>
              {/* Revocation Guarantee Notice directly above the CTA button */}
              <View style={styles.singleLineNotice}>
                <AppIcon name="ShieldCheck" size={16} color={theme.colors.action.primary} />
                <AppText
                  variant="captionSm"
                  color="secondary"
                  numberOfLines={2}
                  style={styles.singleLineNoticeText}
                >
                  حق لغو همیشگی: شما در هر زمان می‌توانید این دسترسی‌ها را تغییر داده یا ارتباط را فوراً لغو کنید.
                </AppText>
              </View>

              <Spacer size={12} />

              <Button
                title={createRequest.isPending ? "در حال ایجاد دعوت‌نامه..." : "ایجاد کد و دعوت‌نامه"}
                onPress={handleCreate}
                loading={createRequest.isPending}
                disabled={createRequest.isPending || permissions.length === 0}
                fullWidth
                size="lg"
              />
            </View>
          </View>
        )}
      </Animated.View>

      {/* YARA Standard Sheet for Role / Relationship Selection */}
      <Sheet
        visible={isRoleSheetVisible}
        onClose={() => setIsRoleSheetVisible(false)}
        title="انتخاب نسبت یا نقش"
        titleAlign="center"
        showCloseButton={false}
        showGrabber
        scrollable
        maxHeight="expanded"
        footer={
          <View style={styles.sheetFooterContainer}>
            <Button
              title="تأیید نسبت"
              onPress={handleConfirmRoleSheet}
              disabled={!isSheetConfirmEnabled}
              fullWidth
              size="lg"
            />
          </View>
        }
      >
        <View style={styles.sheetContent}>
          {RELATIONSHIP_OPTIONS.map((opt) => {
            const isSelected = tempRoleChoice === opt.id;
            return (
              <View key={opt.id}>
                <Pressable
                  style={({ pressed }) => [
                    styles.sheetOptionRow,
                    isSelected && styles.sheetOptionRowSelected,
                    pressed && { opacity: 0.8 },
                  ]}
                  onPress={() => setTempRoleChoice(opt.id)}
                  accessibilityRole="radio"
                  accessibilityLabel={opt.label}
                  accessibilityState={{ selected: isSelected }}
                >
                  {/* Right Side: Icon & Title */}
                  <View style={styles.sheetOptionRight}>
                    <View
                      style={[
                        styles.sheetOptionIconBox,
                        isSelected && styles.sheetOptionIconBoxActive,
                      ]}
                    >
                      <AppIcon
                        name={opt.icon}
                        size={18}
                        color={
                          isSelected
                            ? theme.colors.action.primaryDark
                            : theme.colors.text.secondary
                        }
                      />
                    </View>
                    <AppText
                      variant="bodyMd"
                      weight={isSelected ? "bold" : "regular"}
                      color={isSelected ? "primary" : "secondary"}
                      style={styles.sheetOptionLabel}
                    >
                      {opt.label}
                    </AppText>
                  </View>

                  {/* Left Side: Selection Checkmark Indicator */}
                  {isSelected ? (
                    <View style={styles.sheetCheckmarkCircle}>
                      <AppIcon name="Check" size={14} color="#FFFFFF" />
                    </View>
                  ) : null}
                </Pressable>

                {/* If Custom Role selected, show text input smoothly with 40-character limit */}
                {opt.isCustom && isSelected ? (
                  <View style={styles.customInputContainer}>
                    <TextInput
                      value={customRoleInput}
                      onChangeText={(txt) => setCustomRoleInput(txt.slice(0, 40))}
                      maxLength={40}
                      placeholder="عنوان نقش مورد نظر را بنویسید (مثال: پرستار شب، همسایه)"
                      placeholderTextColor={theme.colors.text.tertiary}
                      autoFocus
                      textAlign="right"
                      style={[
                        styles.customTextInput,
                        {
                          color: theme.colors.text.primary,
                          borderColor: theme.colors.action.primary,
                          fontFamily: theme.typography.fontFamily.persian,
                        },
                      ]}
                    />
                    <View style={styles.charCounterRow}>
                      <AppText variant="captionSm" color="tertiary">
                        {toPersianDigits(String(customRoleInput.length))} / {toPersianDigits("40")}
                      </AppText>
                    </View>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      </Sheet>
    </Screen>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    mainFlexContainer: {
      flex: 1,
    },
    stepContainer: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.xl,
    },
    stepHeaderCenter: {
      alignItems: "center",
      justifyContent: "center",
      width: "100%",
    },
    centerTitle: {
      textAlign: "center",
      width: "100%",
    },
    rightAlign: {
      textAlign: "right",
      width: "100%",
    },
    rightAlignText: {
      textAlign: "right",
    },
    roleRowContainer: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: theme.spacing.sm,
      minHeight: 44,
    },
    textOnlyTrigger: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 4,
    },
    selectedRoleDisplay: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    singleLineNotice: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: 8,
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.md,
    },
    singleLineNoticeText: {
      flex: 1,
      textAlign: "right",
    },
    bottomFooter: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.sm,
      backgroundColor: theme.colors.background.primary,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
    },
    sheetContent: {
      paddingVertical: theme.spacing.xs,
      gap: theme.spacing.sm,
    },
    sheetOptionRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 14,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.secondary,
    },
    sheetOptionRowSelected: {
      backgroundColor: theme.colors.action.primarySoft,
      borderWidth: 1,
      borderColor: theme.colors.action.primary,
    },
    sheetOptionRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
      flex: 1,
    },
    sheetCheckmarkCircle: {
      width: 20,
      height: 20,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.action.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    sheetOptionIconBox: {
      width: 32,
      height: 32,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    sheetOptionIconBoxActive: {
      backgroundColor: "#FFFFFF",
    },
    sheetOptionLabel: {
      textAlign: "right",
      flex: 1,
    },
    customInputContainer: {
      marginTop: theme.spacing.xs,
      marginBottom: theme.spacing.sm,
    },
    customTextInput: {
      height: 48,
      borderWidth: 1.5,
      borderRadius: theme.radius.md,
      paddingHorizontal: 14,
      fontSize: 14,
      backgroundColor: theme.colors.background.surface,
    },
    charCounterRow: {
      flexDirection: "row-reverse",
      justifyContent: "flex-start",
      paddingTop: 4,
      paddingHorizontal: 4,
    },
    sheetFooterContainer: {
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.md,
    },
    companionSummaryCard: {
      padding: theme.spacing.md,
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    summaryRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    editStepBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 5,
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
      width: 44,
      height: 44,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    guideContainer: {
      gap: 12,
      paddingVertical: theme.spacing.md,
      marginVertical: theme.spacing.xs,
      paddingRight: theme.spacing.md,
      paddingLeft: theme.spacing.xs,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
      borderBottomColor: theme.colors.border.secondary,
    },
    guideRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
    },
    guideTextCol: {
      flex: 1,
    },
    durationSection: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    durationHeaderRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    durationTitleGroup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      flex: 1,
    },
    durationIconBox: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    durationTitleTextGroup: {
      flex: 1,
      alignItems: "flex-end",
    },
    durationSegmentedRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    durationCard: {
      flex: 1,
      paddingVertical: 12,
      paddingHorizontal: 4,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    durationCardActive: {
      backgroundColor: theme.colors.action.primarySoft,
      borderColor: theme.colors.action.primary,
      borderWidth: 1.5,
    },
    durationSublabel: {
      marginTop: 2,
    },
  });
