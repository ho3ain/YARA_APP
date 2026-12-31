/**
 * ConnectionPermissionsScreen — 4-Step Care Network Invitation Flow (Step 1 & Step 2).
 *
 * Refined and polished with:
 * 1. 60fps buttery-smooth carousel slide transition between Step 1 and Step 2 (zero reload/flicker).
 * 2. Strictly right-aligned label for "نام مستعار" in Step 1.
 * 3. Step 2: Validity duration box placed at the top of permissions with NO icon, NO subtitle, and centered title.
 * 4. Smooth accordion expand/collapse animations for permissions.
 * 5. Pinned bottom footers with safe area insets.
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useRef, useState } from "react";
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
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
  const { width: screenWidth } = useWindowDimensions();
  const styles = makeStyles(theme, screenWidth);

  const createRequest = useCreateConnectionRequest();
  const setCompanionCustomization = useCompanionCustomizationStore(
    (s) => s.setCustomization,
  );

  // Step 1: Who are you inviting | Step 2: Permissions
  const [step, setStep] = useState<1 | 2>(1);

  // Pure horizontal carousel slide translation (Zero unmount, 60fps hardware accelerated)
  const slideAnim = useRef(new Animated.Value(0)).current;

  const handleProceedToStep2 = () => {
    haptics.selection();
    setStep(2);
    Animated.timing(slideAnim, {
      toValue: -screenWidth,
      duration: 280,
      easing: Easing.bezier(0.2, 0, 0, 1),
      useNativeDriver: true,
    }).start();
  };

  const handleBackToStep1 = () => {
    haptics.selection();
    setStep(1);
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 280,
      easing: Easing.bezier(0.2, 0, 0, 1),
      useNativeDriver: true,
    }).start();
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

  const handleCreate = async () => {
    if (permissions.length === 0) {
      const msg = "حداقل یک دسترسی باید انتخاب شود";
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

      <View style={styles.viewport}>
        <Animated.View
          style={[
            styles.carouselTrack,
            {
              transform: [{ translateX: slideAnim }],
            },
          ]}
        >
          {/* ================= STEP 1: چه کسی را دعوت می‌کنید؟ ================= */}
          <View
            style={styles.stepPage}
            accessibilityElementsHidden={step !== 1}
            importantForAccessibility={step === 1 ? "auto" : "no-hide-descendants"}
          >
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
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

              {/* Alias input with label strictly on the right */}
              <Input
                label="نام مستعار"
                placeholder="مثال: مادر، همسر، پرستار"
                value={alias}
                onChangeText={setAlias}
                labelStyle={styles.rightAlignLabel}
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
              {/* Shortened 1-line transparent notice */}
              <AppText
                variant="captionSm"
                color="tertiary"
                align="center"
                style={styles.transparencyNotice}
              >
                شما در مرحله بعد دقیقاً مشخص می‌کنید این فرد به چه بخش‌هایی دسترسی داشته باشد.
              </AppText>

              <Spacer size={12} />

              <Button
                title="ادامه"
                onPress={handleProceedToStep2}
                fullWidth
                size="lg"
                accessibilityLabel="رفتن به مرحله تعیین دسترسی‌ها"
              />
            </View>
          </View>

          {/* ================= STEP 2: تعیین دسترسی‌ها ================= */}
          <View
            style={styles.stepPage}
            accessibilityElementsHidden={step !== 2}
            importantForAccessibility={step === 2 ? "auto" : "no-hide-descendants"}
          >
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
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

              {/* Guide section */}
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

              <Spacer size={20} />

              {/* Modern Segmented Duration Card — Placed ABOVE permissions */}
              <View style={styles.durationSection}>
                <AppText
                  variant="headingSm"
                  weight="bold"
                  color="primary"
                  align="center"
                  style={styles.centerTitle}
                >
                  مدت اعتبار این اتصال
                </AppText>

                <Spacer size={12} />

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

              {/* Centered Permissions Heading */}
              <AppText
                variant="headingSm"
                weight="bold"
                color="primary"
                align="center"
                style={styles.centerTitle}
              >
                انتخاب دسترسی‌های مجاز
              </AppText>

              <Spacer size={12} />

              <PermissionChecklist
                selected={permissions}
                onChange={setPermissions}
                disabled={createRequest.isPending}
              />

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
                accessibilityLabel="ایجاد کد و دعوت‌نامه"
              />
            </View>
          </View>
        </Animated.View>
      </View>

      {/* Role Selection Sheet */}
      {isRoleSheetVisible ? (
        <Sheet
          visible={isRoleSheetVisible}
        onClose={() => setIsRoleSheetVisible(false)}
        title="نسبت یا نقش همراه را انتخاب کنید"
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
      ) : null}
    </Screen>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>, screenWidth: number) =>
  StyleSheet.create({
    viewport: {
      flex: 1,
      overflow: "hidden",
      width: "100%",
    },
    carouselTrack: {
      flex: 1,
      flexDirection: "row",
      width: screenWidth * 2,
    },
    stepPage: {
      width: screenWidth,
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
    },
    rightAlignText: {
      textAlign: "right",
      flex: 1,
    },
    rightAlignLabel: {
      textAlign: "right",
      alignSelf: "flex-end",
      width: "100%",
    },
    roleRowContainer: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: 2,
    },
    textOnlyTrigger: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 4,
    },
    selectedRoleDisplay: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    transparencyNotice: {
      textAlign: "center",
      paddingHorizontal: theme.spacing.md,
      lineHeight: 20,
    },
    bottomFooter: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.sm,
      backgroundColor: theme.colors.background.primary,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
    },
    companionSummaryCard: {
      padding: theme.spacing.md,
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
    },
    summaryRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    summaryIdentity: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
      flex: 1,
    },
    summaryAvatar: {
      width: 44,
      height: 44,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    summaryTextCol: {
      alignItems: "flex-end",
    },
    editStepBtn: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      paddingVertical: 6,
      paddingHorizontal: 10,
      backgroundColor: theme.colors.action.primarySoft,
      borderRadius: theme.radius.md,
    },
    guideContainer: {
      paddingVertical: 18,
      paddingHorizontal: 12,
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderColor: theme.colors.border.secondary,
      gap: 14,
    },
    guideRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 14,
      paddingRight: 6,
    },
    guideTextCol: {
      flex: 1,
    },
    durationSection: {
      padding: theme.spacing.md,
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    durationSegmentedRow: {
      flexDirection: "row-reverse",
      gap: 10,
      width: "100%",
    },
    durationCard: {
      flex: 1,
      paddingVertical: 12,
      paddingHorizontal: 6,
      borderRadius: theme.radius.md,
      borderWidth: 1.5,
      borderColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
      minHeight: 52,
    },
    durationCardActive: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primarySoft,
    },
    durationSublabel: {
      marginTop: 2,
      fontSize: 11,
    },
    singleLineNotice: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingHorizontal: theme.spacing.sm,
    },
    singleLineNoticeText: {
      textAlign: "right",
      flex: 1,
      lineHeight: 18,
    },
    sheetContent: {
      paddingVertical: theme.spacing.sm,
      gap: 8,
    },
    sheetOptionRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 12,
      paddingHorizontal: 14,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.background.secondary,
    },
    sheetOptionRowSelected: {
      backgroundColor: theme.colors.action.primarySoft,
      borderWidth: 1.5,
      borderColor: theme.colors.action.primary,
    },
    sheetOptionRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
    },
    sheetOptionIconBox: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    sheetOptionIconBoxActive: {
      backgroundColor: theme.colors.action.primarySoft,
    },
    sheetOptionLabel: {
      textAlign: "right",
    },
    sheetCheckmarkCircle: {
      width: 22,
      height: 22,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.action.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    customInputContainer: {
      marginTop: 8,
      paddingHorizontal: 4,
    },
    customTextInput: {
      borderWidth: 1.5,
      borderRadius: theme.radius.md,
      paddingVertical: 10,
      paddingHorizontal: 12,
      fontSize: 14,
    },
    charCounterRow: {
      flexDirection: "row",
      justifyContent: "flex-start",
      marginTop: 4,
      paddingHorizontal: 4,
    },
    sheetFooterContainer: {
      paddingTop: theme.spacing.md,
    },
  });
