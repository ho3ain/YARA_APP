/**
 * CareTaskCatalogPickerSheet — Unified catalog search and selector sheet
 * for all 5 clinical Care Task categories:
 *   1. داروها (Medications) -> useMedicationCatalog
 *   2. اندازه‌گیری‌ها (Measurements) -> useMeasurementCatalog
 *   3. فعالیت‌ها (Activities) -> useActivityTemplates
 *   4. علائم و حال‌روحی (Symptoms & Mood) -> useSymptomCatalog
 *   5. قرارهای ملاقات و بالینی (Appointments) -> Clinical Appointment Templates
 *
 * Supports search, rich metadata/icons, and seamless custom entry fallback.
 */

import React, { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { SearchField } from "@/src/components/ui/SearchField";
import { Sheet } from "@/src/components/ui/Sheet";
import { Spinner } from "@/src/components/ui/Spinner";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import type { CareTaskCategory } from "./CareTaskAddSheet";
import { useMedicationCatalog } from "@/src/features/treatment/hooks/useMedications";
import { useMeasurementCatalog } from "@/src/features/treatment/hooks/useMeasurements";
import { useActivityTemplates } from "@/src/features/treatment/hooks/useActivities";
import { useSymptomCatalog } from "@/src/features/treatment/hooks/useSymptoms";
import {
  activityCategoryIcon,
  catalogMatches,
  measurementCategoryIcon,
} from "@/src/features/treatment/utils/catalogSearchPresentation";
import { unitForCatalogForm } from "@/src/features/treatment/utils/medicationCatalogPresentation";

export interface SelectedCatalogItem {
  id?: string;
  name: string;
  subtitle?: string | null;
  description?: string | null;
  category: CareTaskCategory;
  isCustom?: boolean;
}

export interface ClinicalAppointmentTemplate {
  id: string;
  name: string;
  subtitle: string;
  icon: IconName;
  defaultDescription?: string;
}

export const CLINICAL_APPOINTMENT_TEMPLATES: ClinicalAppointmentTemplate[] = [
  {
    id: "specialist_visit",
    name: "ویزیت پزشک متخصص",
    subtitle: "قلب، غدد، مغز و اعصاب، گوارش، ارتوپدی و...",
    icon: "Stethoscope",
    defaultDescription: "همراه داشتن مدارک پزشکی، دفترچه بیمه و آخرین آزمایش‌ها",
  },
  {
    id: "general_visit",
    name: "ویزیت پزشک عمومی و چکاپ",
    subtitle: "معاینه عمومی، تمدید نسخه و بررسی علائم",
    icon: "UserCheck",
    defaultDescription: "بررسی دوره‌ای وضعیت سلامت و کنترل شاخص‌های عمومی",
  },
  {
    id: "laboratory_test",
    name: "نوبت آزمایشگاه و نمونه‌گیری",
    subtitle: "آزمایش خون، ادرار، پاتولوژی و بیوشیمی",
    icon: "FlaskConical",
    defaultDescription: "رعایت شرایط ناشتایی در صورت نیاز و همراه داشتن برگه درخواست پزشک",
  },
  {
    id: "imaging_radiology",
    name: "تصویربرداری و رادیولوژی",
    subtitle: "سونوگرافی، ام‌آر‌آی (MRI)، سی‌تی‌اسکن، عکس رادیولوژی",
    icon: "Scan",
    defaultDescription: "همراه داشتن مدارک قبلی و انجام آمادگی‌های لازم پیش از تصویربرداری",
  },
  {
    id: "physiotherapy",
    name: "فیزیوتراپی و کاردرمانی",
    subtitle: "جلسات توانبخشی، فیزیوتراپی و تمرینات حرکتی",
    icon: "Activity",
    defaultDescription: "پوشیدن لباس راحت ورزشی و همراه داشتن کارت جلسات",
  },
  {
    id: "dental_care",
    name: "دندان‌پزشکی",
    subtitle: "معاینه، جرم‌گیری، ترمیم و درمان دندان",
    icon: "Smile",
    defaultDescription: "مسواک زدن قبل از مراجعه و یادداشت داروهای مصرفی فعلی",
  },
  {
    id: "psychotherapy",
    name: "مشاوره و روان‌درمانی",
    subtitle: "جلسه مشاوره روان‌شناسی، روان‌پزشکی و سلامت روان",
    icon: "Brain",
    defaultDescription: "یادداشت موضوعات و سوالات مد نظر برای طرح در جلسه",
  },
  {
    id: "injections_dressing",
    name: "تزریقات، سرم‌تراپی و پانسمان",
    subtitle: "تزریق آمپول، وصل سرم، تعویض پانسمان و مراقبت زخم",
    icon: "Syringe",
    defaultDescription: "همراه داشتن داروها و تجهیزات پانسمان تجویز شده توسط پزشک",
  },
  {
    id: "dialysis_chemo",
    name: "جلسه دیالیز یا شیمی‌درمانی",
    subtitle: "مراقبت‌های تخصصی دوره‌ای و جلسات درمانی",
    icon: "HeartPulse",
    defaultDescription: "همراهی یکی از اعضای خانواده یا مراقب و مصرف داروهای پیش از جلسه",
  },
  {
    id: "followup_review",
    name: "پیگیری درمانی و بازبینی نتایج",
    subtitle: "ارائه جواب آزمایش یا تصویربرداری به پزشک معالج",
    icon: "FileCheck",
    defaultDescription: "دریافت پاسخ‌ها از سامانه یا مرکز و بررسی با پزشک معالج",
  },
];

type Entry = {
  id: string;
  name: string;
  subtitle?: string | null;
  description?: string | null;
  icon?: IconName;
};

type Props = {
  visible: boolean;
  category: CareTaskCategory;
  onClose: () => void;
  onSelect: (item: SelectedCatalogItem) => void;
};

export function CareTaskCatalogPickerSheet({
  visible,
  category,
  onClose,
  onSelect,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [searchQuery, setSearchQuery] = useState("");
  const query = searchQuery.trim();

  // 1. Medication catalog query
  const medQuery = useMedicationCatalog(category === "medication" ? query : "");

  // 2. Measurement catalog query
  const measQuery = useMeasurementCatalog(category === "measurement" ? "" : "");

  // 3. Activity templates query
  const actQuery = useActivityTemplates();

  // 4. Symptom catalog query
  const sympQuery = useSymptomCatalog(
    category === "symptom" ? { q: query || undefined } : {},
  );

  const { entries, isLoading, isError, title, placeholder } = useMemo(() => {
    switch (category) {
      case "medication": {
        const items = medQuery.data?.items ?? [];
        const mapped: Entry[] = items.map((m) => ({
          id: m.medication_id,
          name: m.name,
          subtitle: m.generic_name
            ? `${m.generic_name} · ${unitForCatalogForm(m.dosage_form) || m.dosage_form || ""}`
            : unitForCatalogForm(m.dosage_form) || m.dosage_form || undefined,
          icon: "Pill",
        }));
        return {
          entries: mapped,
          isLoading: Boolean(query) && medQuery.isLoading,
          isError: medQuery.isError,
          title: "انتخاب دارو از فهرست",
          placeholder: "نام دارو یا نام ژنریک را جست‌وجو کنید…",
        };
      }

      case "measurement": {
        const allItems = measQuery.data ?? [];
        const filtered = allItems.filter((item) =>
          catalogMatches(
            query,
            item.display_name,
            item.description,
            item.slug,
            ...(item.search_keywords ?? []),
          ),
        );
        const mapped: Entry[] = filtered.map((m) => ({
          id: m.id,
          name: m.display_name,
          subtitle: m.description || m.category,
          icon: measurementCategoryIcon(m.category),
        }));
        return {
          entries: mapped,
          isLoading: measQuery.isLoading,
          isError: measQuery.isError,
          title: "انتخاب شاخص اندازه‌گیری",
          placeholder: "نام شاخص (مثلاً فشار خون، قند، وزن)…",
        };
      }

      case "activity": {
        const allItems = actQuery.data ?? [];
        const filtered = allItems.filter((item) =>
          catalogMatches(query, item.name, item.category, item.key),
        );
        const mapped: Entry[] = filtered.map((a) => ({
          id: a.id,
          name: a.name,
          subtitle: a.category,
          icon: activityCategoryIcon(a.category),
        }));
        return {
          entries: mapped,
          isLoading: actQuery.isLoading,
          isError: actQuery.isError,
          title: "انتخاب فعالیت و تمرین",
          placeholder: "نام فعالیت (مثلاً پیاده‌روی، نرمش، فیزیوتراپی)…",
        };
      }

      case "symptom": {
        const allItems = sympQuery.data ?? [];
        const mapped: Entry[] = allItems.map((s) => ({
          id: s.id,
          name: s.name,
          subtitle: s.description || s.category_name,
          icon: "HeartPulse",
        }));
        return {
          entries: mapped,
          isLoading: sympQuery.isLoading,
          isError: sympQuery.isError,
          title: "انتخاب علامت یا حال‌روحی",
          placeholder: "نام علامت (مثلاً سردرد، تهوع، بی‌خوابی)…",
        };
      }

      case "appointment": {
        const filtered = CLINICAL_APPOINTMENT_TEMPLATES.filter((tmpl) =>
          catalogMatches(query, tmpl.name, tmpl.subtitle, tmpl.defaultDescription),
        );
        const mapped: Entry[] = filtered.map((t) => ({
          id: t.id,
          name: t.name,
          subtitle: t.subtitle,
          description: t.defaultDescription,
          icon: t.icon,
        }));
        return {
          entries: mapped,
          isLoading: false,
          isError: false,
          title: "انتخاب نوبت و قرار بالینی",
          placeholder: "نوع قرار (مثلاً ویزیت، آزمایشگاه، تصویربرداری)…",
        };
      }
    }
  }, [category, query, medQuery, measQuery, actQuery, sympQuery]);

  const handleSelectEntry = (entry: Entry) => {
    onSelect({
      id: entry.id,
      name: entry.name,
      subtitle: entry.subtitle,
      description: entry.description,
      category,
      isCustom: false,
    });
    setSearchQuery("");
    onClose();
  };

  const handleCustomEntry = () => {
    const customName = query || "مورد دلخواه";
    onSelect({
      name: customName,
      category,
      isCustom: true,
    });
    setSearchQuery("");
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} showGrabber>
      <View style={styles.sheetHeader}>
        <AppText variant="headingSm" weight="bold" align="center">
          {title}
        </AppText>
        <AppText variant="captionSm" color="secondary" align="center" style={{ marginTop: 2 }}>
          مورد موردنظر را از فهرست جامع انتخاب کنید یا نام دلخواه بنویسید
        </AppText>
      </View>

      <View style={styles.searchContainer}>
        <SearchField
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={placeholder}
          inputSize="sm"
          maxLength={255}
          autoCorrect={false}
          returnKeyType="search"
        />
      </View>

      {/* Top Custom Entry Action */}
      <View style={styles.customActionSlot}>
        <Pressable
          onPress={handleCustomEntry}
          accessibilityRole="button"
          accessibilityLabel={query ? `ثبت «${query}» با نام دلخواه` : "ثبت با نام دلخواه"}
          style={({ pressed }) => [
            styles.customActionCard,
            pressed && { opacity: theme.motion.pressed.opacity },
          ]}
        >
          <View style={styles.customActionRight}>
            <View style={styles.customIconBadge}>
              <AppIcon name="Plus" size={18} color={theme.colors.action.primary} />
            </View>
            <View style={styles.customActionTexts}>
              <AppText variant="bodyMd" weight="bold" style={{ color: theme.colors.action.primary }}>
                {query ? `ثبت «${query}» با نام دلخواه` : "افزودن با نام دلخواه"}
              </AppText>
              <AppText variant="captionSm" color="secondary">
                مورد دلخواه خود را مستقیماً وارد کنید
              </AppText>
            </View>
          </View>
          <AppIcon name="ChevronLeft" size={16} color={theme.colors.action.primary} />
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.centerContainer}>
          <Spinner size="large" />
          <AppText variant="captionMd" color="secondary">
            در حال جست‌وجو در فهرست…
          </AppText>
        </View>
      ) : isError ? (
        <View style={styles.centerContainer}>
          <AppText color="error" align="center">
            دریافت فهرست ناموفق بود. اتصال اینترنت خود را بررسی کنید.
          </AppText>
        </View>
      ) : (
        <FlatList
          data={entries}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.listContent}
          style={styles.list}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <AppText variant="bodyMd" weight="medium" align="center">
                {query ? `«${query}» در فهرست پیدا نشد` : "موردی برای نمایش وجود ندارد"}
              </AppText>
              <Pressable
                onPress={handleCustomEntry}
                style={styles.emptyCustomButton}
              >
                <AppText variant="labelMd" weight="bold" style={{ color: theme.colors.action.primaryDark }}>
                  ثبت «{query || "مورد جدید"}» با نام دلخواه
                </AppText>
              </Pressable>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => handleSelectEntry(item)}
              accessibilityRole="button"
              accessibilityLabel={item.name}
              style={({ pressed }) => [
                styles.itemRow,
                pressed && { backgroundColor: theme.colors.action.primarySoft },
              ]}
            >
              <View style={styles.itemRight}>
                {item.icon ? (
                  <View style={styles.itemIconSlot}>
                    <AppIcon
                      name={item.icon}
                      size={20}
                      color={theme.colors.action.primaryDark}
                    />
                  </View>
                ) : null}
                <View style={styles.itemTexts}>
                  <AppText variant="bodyMd" weight="bold" align="right">
                    {item.name}
                  </AppText>
                  {item.subtitle ? (
                    <AppText variant="captionSm" color="secondary" align="right">
                      {item.subtitle}
                    </AppText>
                  ) : null}
                </View>
              </View>

              <AppIcon
                name="ChevronLeft"
                size={16}
                color={theme.colors.text.tertiary}
              />
            </Pressable>
          )}
        />
      )}
    </Sheet>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    sheetHeader: {
      paddingHorizontal: theme.spacing[16],
      paddingBottom: theme.spacing[12],
    },
    searchContainer: {
      paddingHorizontal: theme.spacing[16],
      paddingBottom: theme.spacing[8],
    },
    customActionSlot: {
      paddingHorizontal: theme.spacing[16],
      paddingBottom: theme.spacing[8],
    },
    customActionCard: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing[12],
      paddingVertical: theme.spacing[10],
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primarySoft,
    },
    customActionRight: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      flex: 1,
    },
    customIconBadge: {
      width: 32,
      height: 32,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    customActionTexts: {
      flex: 1,
      gap: 1,
    },
    list: {
      maxHeight: 380,
    },
    listContent: {
      paddingHorizontal: theme.spacing[16],
      paddingBottom: theme.spacing[24],
    },
    itemRow: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing[12],
      paddingVertical: theme.spacing[12],
      backgroundColor: theme.colors.background.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
      borderRadius: theme.radius.md,
      marginBottom: theme.spacing.xs,
    },
    itemRight: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      flex: 1,
    },
    itemIconSlot: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    itemTexts: {
      flex: 1,
      gap: 2,
    },
    centerContainer: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing[32],
      gap: theme.spacing.sm,
    },
    emptyContainer: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing[24],
      gap: theme.spacing.md,
    },
    emptyCustomButton: {
      paddingHorizontal: theme.spacing[16],
      paddingVertical: theme.spacing[8],
      backgroundColor: theme.colors.action.primarySoft,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.action.primary,
    },
  });
}
