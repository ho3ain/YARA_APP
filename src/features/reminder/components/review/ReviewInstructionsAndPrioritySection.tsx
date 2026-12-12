/**
 * ReviewInstructionsAndPrioritySection — Comprehensive review additions:
 *   1. Presets / chips for quick medication and clinical instructions (پیش از غذا، با آب فراوان، و...)
 *   2. Custom notes input up to 200 characters with live character counter.
 *   3. Priority selector (معمولی / مهم / فوری).
 *   4. Patient confirmation toggle ("پس از انجام، بیمار باید آن را تایید کند")
 *      shown conditionally when creating care tasks for a care recipient / caregiver.
 */

import React, { useMemo } from "react";
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { AnimatedSwitch } from "@/src/components/motion/AnimatedSwitch";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { toPersianDigits } from "@/src/utils/digits";

export type TaskPriority = "normal" | "important" | "urgent";

const MEDICATION_INSTRUCTION_PRESETS = [
  "پیش از غذا",
  "همراه غذا",
  "پس از غذا",
  "با آب فراوان مصرف شود",
  "تا ۳۰ دقیقه پس از مصرف دراز نکشید",
  "با لبنیات مصرف نشود",
  "با معده خالی",
  "در زمان مشخص و منظم",
];

const MEASUREMENT_INSTRUCTION_PRESETS = [
  "در حالت ناشتا",
  "پیش از خواب",
  "پس از ۵ دقیقه استراحت",
  "در زمان آرامش کامل",
  "ثبت منظم و دقیق",
];

const ACTIVITY_INSTRUCTION_PRESETS = [
  "پیش از وعده غذایی",
  "همراه با گرم کردن بدن",
  "نوشیدن آب کافی",
  "در هوای آزاد یا فضای مناسب",
  "انجام منظم تمرینات",
];

const SYMPTOM_INSTRUCTION_PRESETS = [
  "ثبت در پایان روز",
  "ثبت هنگام بروز علامت",
  "در زمان آرامش",
  "یادداشت شدت علائم",
];

const PRIORITY_OPTIONS: { id: TaskPriority; label: string; icon: IconName; color: string }[] = [
  { id: "normal", label: "معمولی", icon: "Circle", color: "secondary" },
  { id: "important", label: "مهم", icon: "AlertCircle", color: "warning" },
  { id: "urgent", label: "فوری و ضروری", icon: "Flame", color: "error" },
];

type Props = {
  targetType?: "medication" | "measurement" | "activity" | "mood";
  selectedInstructions: string[];
  onToggleInstruction: (instruction: string) => void;
  notes: string;
  onChangeNotes: (notes: string) => void;
  priority: TaskPriority;
  onChangePriority: (priority: TaskPriority) => void;
  showPatientConfirmation?: boolean;
  patientConfirmationRequired?: boolean;
  onChangePatientConfirmation?: (required: boolean) => void;
};

export function ReviewInstructionsAndPrioritySection({
  targetType = "medication",
  selectedInstructions,
  onToggleInstruction,
  notes,
  onChangeNotes,
  priority,
  onChangePriority,
  showPatientConfirmation = false,
  patientConfirmationRequired = false,
  onChangePatientConfirmation,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const presets = useMemo(() => {
    switch (targetType) {
      case "measurement":
        return MEASUREMENT_INSTRUCTION_PRESETS;
      case "activity":
        return ACTIVITY_INSTRUCTION_PRESETS;
      case "mood":
        return SYMPTOM_INSTRUCTION_PRESETS;
      case "medication":
      default:
        return MEDICATION_INSTRUCTION_PRESETS;
    }
  }, [targetType]);

  return (
    <View style={styles.container}>
      {/* 1. Instruction & Notes Section */}
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <AppIcon name="FileText" size={18} color={theme.colors.action.primaryDark} />
          <AppText variant="headingSm" weight="bold" align="right" style={styles.sectionTitle}>
            توضیحات و راهنمای مصرف
          </AppText>
        </View>

        <AppText variant="captionSm" color="secondary" align="right">
          دستورالعمل‌های پیشنهادی را لمس کنید یا توضیحات دلخواه را بنویسید:
        </AppText>

        {/* Quick instruction chips */}
        <View style={styles.chipsContainer}>
          {presets.map((preset) => {
            const isSelected = selectedInstructions.includes(preset);
            return (
              <Pressable
                key={preset}
                onPress={() => onToggleInstruction(preset)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isSelected }}
                accessibilityLabel={preset}
                style={({ pressed }) => [
                  styles.chip,
                  isSelected && styles.chipSelected,
                  pressed && { opacity: 0.75 },
                ]}
              >
                {isSelected ? (
                  <AppIcon name="Check" size={14} color={theme.colors.text.inverse} />
                ) : null}
                <AppText
                  variant="captionMd"
                  weight={isSelected ? "bold" : "regular"}
                  style={{
                    color: isSelected
                      ? theme.colors.text.inverse
                      : theme.colors.text.primary,
                  }}
                >
                  {preset}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        {/* Custom notes input */}
        <View style={styles.inputWrapper}>
          <TextInput
            value={notes}
            onChangeText={onChangeNotes}
            maxLength={200}
            multiline
            numberOfLines={3}
            placeholder="یادداشت یا راهنمای اختصاصی (تا ۲۰۰ کاراکتر)..."
            placeholderTextColor={theme.colors.text.tertiary}
            style={styles.textInput}
            textAlign="right"
          />
          <View style={styles.counterRow}>
            <AppText variant="captionSm" color="tertiary">
              {toPersianDigits(String(notes.length))} / {toPersianDigits("200")} کاراکتر
            </AppText>
          </View>
        </View>
      </View>

      {/* 2. Priority Selection */}
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <AppIcon name="Zap" size={18} color={theme.colors.action.primaryDark} />
          <AppText variant="headingSm" weight="bold" align="right" style={styles.sectionTitle}>
            اولویت انجام وظیفه
          </AppText>
        </View>

        <View style={styles.priorityGroup} accessibilityRole="radiogroup">
          {PRIORITY_OPTIONS.map((opt) => {
            const isSelected = priority === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => onChangePriority(opt.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={opt.label}
                style={({ pressed }) => [
                  styles.priorityCard,
                  isSelected && styles.priorityCardSelected,
                  pressed && { opacity: 0.8 },
                ]}
              >
                <AppIcon
                  name={opt.icon}
                  size={18}
                  color={
                    isSelected
                      ? theme.colors.action.primaryDark
                      : theme.colors.text.tertiary
                  }
                />
                <AppText
                  variant="bodySm"
                  weight={isSelected ? "bold" : "medium"}
                  style={{
                    color: isSelected
                      ? theme.colors.action.primaryDark
                      : theme.colors.text.secondary,
                  }}
                >
                  {opt.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* 3. Patient Confirmation (Conditional) */}
      {showPatientConfirmation ? (
        <View style={styles.card}>
          <View style={styles.switchRow}>
            <View style={styles.switchTextCol}>
              <View style={styles.headerRow}>
                <AppIcon name="ShieldCheck" size={18} color={theme.colors.action.primaryDark} />
                <AppText variant="bodyMd" weight="bold" align="right">
                  پس از انجام، بیمار باید آن را تایید کند
                </AppText>
              </View>
              <AppText variant="captionSm" color="secondary" align="right" style={{ marginTop: 2 }}>
                پس از انجام این وظیفه توسط همراه، تکمیل نهایی منوط به تایید بیمار خواهد بود.
              </AppText>
            </View>
            <AnimatedSwitch
              label="نیاز به تأیید بیمار"
              value={patientConfirmationRequired}
              onValueChange={onChangePatientConfirmation ?? (() => {})}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: {
      gap: theme.spacing.md,
    },
    card: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      gap: theme.spacing.sm,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    headerRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.xs,
    },
    sectionTitle: {
      color: theme.colors.text.primary,
    },
    chipsContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.xs,
      marginTop: theme.spacing.xs,
    },
    chip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs + 2,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.background.secondary,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    chipSelected: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
    inputWrapper: {
      marginTop: theme.spacing.xs,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.primary,
      padding: theme.spacing.sm,
    },
    textInput: {
      minHeight: 64,
      textAlignVertical: "top",
      color: theme.colors.text.primary,
      fontSize: 14,
      padding: 0,
    },
    counterRow: {
      flexDirection: "row",
      justifyContent: "flex-start",
      marginTop: 4,
    },
    priorityGroup: {
      flexDirection: "row-reverse",
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xs,
    },
    priorityCard: {
      flex: 1,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing.sm + 2,
      paddingHorizontal: theme.spacing.xs,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background.secondary,
      borderWidth: 1.5,
      borderColor: theme.colors.border.secondary,
      minHeight: 48,
    },
    priorityCardSelected: {
      backgroundColor: theme.colors.action.primarySoft,
      borderColor: theme.colors.action.primary,
    },
    switchRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.md,
    },
    switchTextCol: {
      flex: 1,
    },
  });
}
