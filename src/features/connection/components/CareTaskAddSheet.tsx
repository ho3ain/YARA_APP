/**
 * CareTaskAddSheet — Bottom sheet for choosing the category of a new care task,
 * styled identically to TreatmentAddSheet with 5 core clinical care categories:
 * 1. داروها (Medications)
 * 2. اندازه‌گیری‌ها (Measurements)
 * 3. فعالیت‌ها (Activities)
 * 4. علائم و حال‌روحی (Symptoms & Mood)
 * 5. قرارهای ملاقات (Appointments)
 */

import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Sheet } from "@/src/components/ui/Sheet";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

export type CareTaskCategory =
  | "medication"
  | "measurement"
  | "activity"
  | "symptom"
  | "appointment";

export interface CareTaskCategoryViewModel {
  id: CareTaskCategory;
  title: string;
  subtitle: string;
  icon: IconName;
}

export const CARE_TASK_CATEGORIES: CareTaskCategoryViewModel[] = [
  {
    id: "medication",
    title: "داروها و تزریقات",
    subtitle: "یادآور و پیگیری مصرف داروها و مکمل‌ها",
    icon: "Pill",
  },
  {
    id: "measurement",
    title: "اندازه‌گیری‌ها",
    subtitle: "ثبت قند، فشار خون، وزن و علائم حیاتی",
    icon: "Gauge",
  },
  {
    id: "activity",
    title: "فعالیت‌ها و تمرینات",
    subtitle: "پیاده‌روی، فیزیوتراپی، تمرینات تنفسی و حرکتی",
    icon: "Dumbbell",
  },
  {
    id: "symptom",
    title: "علائم و حال‌روحی",
    subtitle: "ثبت درد، خلق‌وخو، علائم بیماری و تغییرات بدنی",
    icon: "HeartPulse",
  },
  {
    id: "appointment",
    title: "قرارهای ملاقات و بالینی",
    subtitle: "ویزیت پزشک، آزمایشگاه، تصویربرداری و جلسات درمانی",
    icon: "CalendarClock",
  },
];

type Props = {
  visible: boolean;
  onClose: () => void;
  onSelectCategory: (category: CareTaskCategory) => void;
};

export function CareTaskAddSheet({ visible, onClose, onSelectCategory }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  return (
    <Sheet visible={visible} onClose={onClose} showGrabber>
      <View style={styles.header}>
        <AppText variant="headingSm" weight="bold" align="center">
          افزودن وظیفه مراقبتی جدید
        </AppText>
        <AppText variant="captionSm" color="secondary" align="center" style={{ marginTop: 4 }}>
          دسته‌بندی وظیفه مورد نظر را برای فرد تحت مراقبت انتخاب کنید
        </AppText>
      </View>

      <View style={styles.group}>
        {CARE_TASK_CATEGORIES.map((cat, index) => (
          <View key={cat.id}>
            {index > 0 ? <View style={styles.separator} /> : null}
            <Pressable
              onPress={() => onSelectCategory(cat.id)}
              accessibilityRole="button"
              accessibilityLabel={`افزودن وظیفه در دسته‌بندی ${cat.title}`}
              style={({ pressed }) => [
                styles.row,
                pressed && { backgroundColor: theme.colors.action.primarySoft },
              ]}
            >
              <View style={styles.iconChip}>
                <AppIcon
                  name={cat.icon}
                  size={22}
                  color={theme.colors.action.primaryDark}
                />
              </View>
              <View style={styles.textCol}>
                <AppText variant="bodyMd" weight="bold" align="right">
                  {cat.title}
                </AppText>
                <AppText variant="captionSm" color="secondary" align="right">
                  {cat.subtitle}
                </AppText>
              </View>
              <AppIcon
                name="ChevronLeft"
                size={18}
                color={theme.colors.text.tertiary}
              />
            </Pressable>
          </View>
        ))}
      </View>
    </Sheet>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    header: {
      paddingBottom: theme.spacing[16],
      paddingHorizontal: theme.spacing[16],
    },
    group: {
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.xl,
      overflow: "hidden",
      backgroundColor: theme.colors.background.surface,
      marginBottom: theme.spacing[16],
    },
    row: {
      minHeight: 64,
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing[16],
      paddingVertical: theme.spacing[12],
    },
    iconChip: {
      width: 42,
      height: 42,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    textCol: {
      flex: 1,
      gap: 2,
    },
    separator: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.border.secondary,
      marginHorizontal: theme.spacing[16],
    },
  });
}
