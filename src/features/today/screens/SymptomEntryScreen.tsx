import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { v4 as uuidv4 } from "uuid";

import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorBanner } from "@/src/components/feedback/ErrorBanner";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Dialog } from "@/src/components/ui/Dialog";
import { Input } from "@/src/components/ui/Input";
import { Spacer } from "@/src/components/ui/Spacer";
import { CalendarPickerModal } from "@/src/features/reminder/components/calendar/CalendarPickerModal";
import { ReminderTimePickerModal } from "@/src/features/reminder/components/time-picker/ReminderTimePickerModal";
import type { TimeValue } from "@/src/features/treatment/types/timePicker";
import type {
  Symptom,
  SymptomLogSeverity,
} from "@/src/lib/api/endpoints/symptom";
import {
  useLogSymptom,
  useSymptomCatalog,
  useSymptomCategories,
} from "@/src/features/treatment/hooks/useSymptoms";
import type {
  SymptomEntryRouteParams,
  TodayStackParamList,
} from "@/src/navigation/types";
import { Routes } from "@/src/navigation/routes";
import type { CalendarDateValue } from "@/src/shared/calendar/calendar.types";
import {
  calendarDateToIsoDate,
  createJalaliDate,
  formatJalaliDisplayDate,
  getJalaliWeekdayLabel,
  toJalaali,
} from "@/src/shared/calendar/jalaliDate";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/utils/digits";

import { celebrate } from "@/src/lib/celebration";
import { entryLogError } from "@/src/features/treatment/utils/planSubmitErrors";

export const SYMPTOM_NOTE_MAX_CHARACTERS = 200;

/** Count user-visible Unicode scalar values (code points), not UTF-16 units. */
export function countUnicodeCharacters(value: string): number {
  return Array.from(value).length;
}

interface MoodOption {
  label: string;
  icon: IconName;
  /**
   * The persisted `mood_score` scale predates this screen and is 0–10. These
   * five anchors preserve that existing trend scale while the UI exposes
   * exactly five choices; no other score can be produced by this form.
   */
  score: number;
}

export const MOOD_OPTIONS: readonly MoodOption[] = [
  { label: "خیلی بد", icon: "Frown", score: 0 },
  { label: "بد", icon: "Frown", score: 3 },
  { label: "معمولی", icon: "Meh", score: 5 },
  { label: "خوب", icon: "Smile", score: 8 },
  { label: "خیلی خوب", icon: "Laugh", score: 10 },
];

/**
 * How many catalog rows the picker asks for per page. The reviewed catalog has
 * 502 symptoms, so the screen pages through it instead of rendering the whole
 * list on every keystroke; “نمایش بیشتر” raises the limit by one page.
 */
export const SYMPTOM_SUGGESTION_PAGE_SIZE = 50;

export const SYMPTOM_SEVERITY_MIN = 1;
export const SYMPTOM_SEVERITY_MAX = 10;
export const SYMPTOM_SEVERITY_VALUES: readonly SymptomLogSeverity[] = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
];

/** Only an explicit integer in the user-facing 1–10 range is a severity. */
export function normalizeSymptomSeverity(
  value: unknown,
): SymptomLogSeverity | null {
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value >= SYMPTOM_SEVERITY_MIN &&
    value <= SYMPTOM_SEVERITY_MAX
    ? (value as SymptomLogSeverity)
    : null;
}

interface SelectedSymptom {
  id: string;
  name: string;
  /** Null means the user has not chosen a severity; it is never sent as 0. */
  severity: SymptomLogSeverity | null;
}

function initialSelectedSymptoms(
  params: SymptomEntryRouteParams | undefined,
): SelectedSymptom[] {
  const symptoms = params?.metadata?.symptoms;
  if (!Array.isArray(symptoms)) return [];
  const unique = new Map<string, SelectedSymptom>();
  symptoms.forEach((symptom) => {
    if (symptom?.id && symptom?.name && !unique.has(symptom.id)) {
      unique.set(symptom.id, {
        id: symptom.id,
        name: symptom.name,
        // A reminder plan may pre-select which symptoms to ask about, but
        // any plan/baseline value is not today's recorded severity. The
        // progress bar therefore always starts unrecorded in this entry.
        severity: null,
      });
    }
  });
  return [...unique.values()];
}

function localDateTime(recordDate: CalendarDateValue, recordTime: TimeValue): Date {
  const [year, month, day] = calendarDateToIsoDate(recordDate)
    .split("-")
    .map(Number);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(recordTime.hour, recordTime.minute, 0, 0);
  return date;
}

export function SymptomEntryScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<any>();
  const route = useRoute<
    RouteProp<TodayStackParamList, typeof Routes.Today.SymptomEntry>
  >();
  const params = route.params;
  const occurrenceId = params?.occurrenceId;
  const patientId = params?.patientId;
  const planId = params?.planId ?? undefined;

  const logSymptom = useLogSymptom();
  const saveAttemptKeyRef = useRef(uuidv4());
  const saveInFlightRef = useRef(false);

  const [moodScore, setMoodScore] = useState<number | null>(null);
  const [selectedSymptoms, setSelectedSymptoms] = useState<SelectedSymptom[]>(
    () => initialSelectedSymptoms(params),
  );
  const [symptomSearch, setSymptomSearch] = useState("");
  const [debouncedSymptomSearch, setDebouncedSymptomSearch] = useState("");
  // Categories come from the seeded catalog; no Persian category name is
  // hard-coded in the UI.
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(
    null,
  );
  // Page window is derived from the active filter instead of being reset by an
  // effect: a new search term or category always starts at one page, and a
  // previous “show more” can never leak into an unrelated query.
  const [catalogPaging, setCatalogPaging] = useState<{
    filterKey: string;
    limit: number;
  }>({ filterKey: "", limit: SYMPTOM_SUGGESTION_PAGE_SIZE });
  const [note, setNote] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [warningVisible, setWarningVisible] = useState(false);
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [timePickerVisible, setTimePickerVisible] = useState(false);

  // The default is the moment this form first opened — not the later save
  // tap and not a retry — so preserving the form preserves this exact value.
  const [formOpenedAt] = useState(() => new Date());
  const [recordDate, setRecordDate] = useState<CalendarDateValue>(() => {
    const jalali = toJalaali(
      formOpenedAt.getFullYear(),
      formOpenedAt.getMonth() + 1,
      formOpenedAt.getDate(),
    );
    return createJalaliDate(jalali.jy, jalali.jm, jalali.jd);
  });
  const [recordTime, setRecordTime] = useState<TimeValue>(() => ({
    hour: formOpenedAt.getHours(),
    minute: formOpenedAt.getMinutes(),
  }));

  useEffect(() => {
    const timeout = setTimeout(
      () => setDebouncedSymptomSearch(symptomSearch.trim()),
      250,
    );
    return () => clearTimeout(timeout);
  }, [symptomSearch]);

  const catalogFilterKey = JSON.stringify([
    debouncedSymptomSearch,
    selectedCategoryId,
  ]);
  const catalogLimit =
    catalogPaging.filterKey === catalogFilterKey
      ? catalogPaging.limit
      : SYMPTOM_SUGGESTION_PAGE_SIZE;
  const showMoreCatalog = useCallback(() => {
    setCatalogPaging({
      filterKey: catalogFilterKey,
      limit: catalogLimit + SYMPTOM_SUGGESTION_PAGE_SIZE,
    });
  }, [catalogFilterKey, catalogLimit]);

  const categories = useSymptomCategories();
  const catalog = useSymptomCatalog({
    q: debouncedSymptomSearch || undefined,
    categoryId: selectedCategoryId,
    limit: catalogLimit,
  });
  const selectedIds = useMemo(
    () => new Set(selectedSymptoms.map((symptom) => symptom.id)),
    [selectedSymptoms],
  );
  const catalogData = catalog.data;
  const catalogSuggestions = useMemo(() => {
    const unique = new Map<string, Symptom>();
    (catalogData ?? []).forEach((symptom) => {
      // A symptom the user already picked stays in the selected list, never
      // duplicated in the suggestions — including after search changes.
      if (!unique.has(symptom.id) && !selectedIds.has(symptom.id)) {
        unique.set(symptom.id, symptom);
      }
    });
    return [...unique.values()];
  }, [catalogData, selectedIds]);
  const catalogHasMore = (catalogData?.length ?? 0) >= catalogLimit;
  const totalCategorySymptoms = useMemo(
    () =>
      (categories.data ?? []).reduce(
        (total, category) => total + category.symptom_count,
        0,
      ),
    [categories.data],
  );
  const allCategoriesLabel =
    totalCategorySymptoms > 0
      ? `همهٔ دسته‌ها، ${toPersianDigits(totalCategorySymptoms)} علامت`
      : "همهٔ دسته‌ها";

  const noteCharacterCount = countUnicodeCharacters(note);
  const noteTooLong = noteCharacterCount > SYMPTOM_NOTE_MAX_CHARACTERS;
  const loggedAt = useMemo(
    () => localDateTime(recordDate, recordTime),
    [recordDate, recordTime],
  );
  const recordDateLabel = `${getJalaliWeekdayLabel(
    recordDate.year,
    recordDate.month,
    recordDate.day,
  )} ${toPersianDigits(formatJalaliDisplayDate(recordDate))}`;
  const recordTimeLabel = toPersianDigits(
    `${String(recordTime.hour).padStart(2, "0")}:${String(
      recordTime.minute,
    ).padStart(2, "0")}`,
  );

  const addSymptom = useCallback(
    (symptom: Omit<SelectedSymptom, "severity">) => {
      setSelectedSymptoms((current) =>
        current.some((item) => item.id === symptom.id)
          ? current
          : [...current, { ...symptom, severity: null }],
      );
    },
    [],
  );

  const removeSymptom = useCallback((symptomId: string) => {
    setSelectedSymptoms((current) =>
      current.filter((item) => item.id !== symptomId),
    );
  }, []);

  const setSymptomSeverity = useCallback(
    (symptomId: string, severity: number | null) => {
      const normalized =
        severity === null ? null : normalizeSymptomSeverity(severity);
      setSelectedSymptoms((current) =>
        current.map((item) =>
          item.id === symptomId ? { ...item, severity: normalized } : item,
        ),
      );
    },
    [],
  );

  const performSave = useCallback(async () => {
    if (saveInFlightRef.current || logSymptom.isPending || noteTooLong) return;
    saveInFlightRef.current = true;
    setWarningVisible(false);
    setSaveError(null);
    try {
      await logSymptom.mutateAsync({
        occurrenceId,
        idempotencyKey: saveAttemptKeyRef.current,
        record: {
          ...(planId ? { plan_id: planId } : {}),
          patient_id: patientId,
          logged_at: loggedAt.toISOString(),
          mood_score: moodScore,
          // Omitted rather than sent as an empty string: “no note” stays
          // distinguishable from a note that was deliberately cleared.
          ...(note.trim() ? { note: note.trim() } : {}),
          items: selectedSymptoms.map((symptom) => ({
            symptom_id: symptom.id,
            ...(symptom.severity !== null
              ? { severity: symptom.severity }
              : {}),
          })),
        },
      });
      celebrate("symptomSaved");
      navigation.goBack();
    } catch (error) {
      // Every field deliberately stays mounted and untouched so the same
      // entry — including its chosen timestamp and idempotency key — can be
      // corrected or retried without recreation or a duplicate server log.
      setSaveError(entryLogError(error));
    } finally {
      saveInFlightRef.current = false;
    }
  }, [
    loggedAt,
    logSymptom,
    moodScore,
    navigation,
    note,
    noteTooLong,
    occurrenceId,
    patientId,
    planId,
    selectedSymptoms,
  ]);

  const handleSavePress = useCallback(() => {
    if (noteTooLong || saveInFlightRef.current || logSymptom.isPending) return;
    // Q18: a mood-only entry is a complete, independent record (the backend
    // stores it without symptoms), so it saves directly. The confirmation
    // dialog remains only for "nothing selected" and "symptoms without
    // mood" (mood stays optional there, as before).
    if (moodScore !== null && selectedSymptoms.length === 0) {
      void performSave();
      return;
    }
    if (moodScore === null || selectedSymptoms.length === 0) {
      setWarningVisible(true);
      return;
    }
    void performSave();
  }, [logSymptom.isPending, moodScore, noteTooLong, performSave, selectedSymptoms.length]);

  const warningMessage =
    moodScore === null && selectedSymptoms.length === 0
      ? "حال و علامتی انتخاب نشده است. اگر ادامه دهید، فقط زمان و یادداشت (در صورت وجود) ثبت می‌شود."
      : moodScore === null
        ? "حال‌وهوایی انتخاب نشده است. می‌توانید بدون انتخاب حال ذخیره کنید یا برای تکمیل فرم برگردید."
        : "علامتی انتخاب نشده است. می‌توانید بدون انتخاب علامت ذخیره کنید یا برای تکمیل فرم برگردید.";

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <View style={styles.header}>
        <AppText variant="headingMd" weight="bold" style={styles.headerTitle}>
          {params?.metadata?.title || "ثبت حال و علائم"}
        </AppText>
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="بستن"
          style={styles.iconBtn}
        >
          <AppIcon name="X" size={24} color={theme.colors.text.primary} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <AppText variant="bodySm" color="secondary">
          حال، علائم و یادداشت این ثبت را وارد کنید.
        </AppText>
        <Spacer size={16} />

        {saveError ? (
          <View style={styles.errorWrap}>
            <ErrorBanner
              message={saveError}
              actionLabel="تلاش دوباره"
              onAction={() => void performSave()}
              onDismiss={() => setSaveError(null)}
            />
          </View>
        ) : null}

      <View testID="symptom-entry-mood-section">
        <AppText variant="bodyMd" weight="medium" color="primary">
          حال‌وهوا
        </AppText>
        <Spacer size={12} />
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="انتخاب حال‌وهوا"
          style={styles.moodRow}
        >
          {MOOD_OPTIONS.map((option) => {
            const selected = moodScore === option.score;
            return (
              <Pressable
                key={option.label}
                accessibilityRole="radio"
                accessibilityLabel={`حال: ${option.label}`}
                accessibilityHint={
                  selected ? "برای پاک‌کردن انتخاب دوباره ضربه بزنید" : undefined
                }
                accessibilityState={{ selected, checked: selected }}
                onPress={() => setMoodScore(selected ? null : option.score)}
                style={({ pressed }) => [
                  styles.moodOption,
                  {
                    borderColor: selected
                      ? theme.colors.action.primary
                      : theme.colors.border.primary,
                    backgroundColor: selected
                      ? theme.colors.action.primaryFaint
                      : theme.colors.background.surface,
                    opacity: pressed ? theme.motion.pressed.opacity : 1,
                  },
                ]}
              >
                <AppIcon
                  name={option.icon}
                  size={24}
                  color={
                    selected
                      ? theme.colors.action.primary
                      : theme.colors.text.secondary
                  }
                />
                <Spacer size={8} />
                <AppText
                  variant="captionMd"
                  weight={selected ? "semibold" : "regular"}
                  color={selected ? "primary" : "secondary"}
                  align="center"
                >
                  {option.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
        {moodScore !== null ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="پاک‌کردن انتخاب حال"
            onPress={() => setMoodScore(null)}
            style={({ pressed }) => [
              styles.clearMoodButton,
              { opacity: pressed ? theme.motion.pressed.opacity : 1 },
            ]}
          >
            <AppText variant="labelMd" style={{ color: theme.colors.action.primary }}>
              پاک‌کردن انتخاب
            </AppText>
          </Pressable>
        ) : null}
      </View>

      <Spacer size={24} />

      <View testID="symptom-entry-symptoms-section">
        <AppText variant="bodyMd" weight="medium" color="primary">
          علائم
        </AppText>
        <Spacer size={12} />

        {selectedSymptoms.length > 0 ? (
          <View style={styles.selectedSymptoms}>
            {selectedSymptoms.map((symptom) => (
              <View
                key={symptom.id}
                testID={`selected-symptom-${symptom.id}`}
                style={[
                  styles.selectedSymptomCard,
                  {
                    borderColor: theme.colors.border.primary,
                    backgroundColor: theme.colors.background.surface,
                  },
                ]}
              >
                <View style={styles.selectedSymptomHeader}>
                  <AppText
                    variant="bodyMd"
                    weight="semibold"
                    color="primary"
                    style={styles.selectedSymptomName}
                  >
                    {symptom.name}
                  </AppText>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`حذف علامت ${symptom.name}`}
                    onPress={() => removeSymptom(symptom.id)}
                    style={({ pressed }) => [
                      styles.removeSymptomButton,
                      { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                    ]}
                  >
                    <AppIcon
                      name="X"
                      size={18}
                      color={theme.colors.text.secondary}
                    />
                  </Pressable>
                </View>

                <View style={styles.severityHeader}>
                  <AppText variant="labelMd" color="secondary">
                    شدت علامت (اختیاری)
                  </AppText>
                  <AppText
                    variant="labelMd"
                    weight={symptom.severity !== null ? "semibold" : "regular"}
                    color={symptom.severity !== null ? "primary" : "tertiary"}
                  >
                    {symptom.severity !== null
                      ? `${toPersianDigits(symptom.severity)} از ${toPersianDigits(SYMPTOM_SEVERITY_MAX)}`
                      : "ثبت نشده"}
                  </AppText>
                </View>

                <View
                  accessibilityRole="radiogroup"
                  accessibilityLabel={`شدت ${symptom.name} از ${toPersianDigits(SYMPTOM_SEVERITY_MIN)} تا ${toPersianDigits(SYMPTOM_SEVERITY_MAX)}`}
                  testID={`symptom-severity-progress-${symptom.id}`}
                  style={styles.severityProgress}
                >
                  {SYMPTOM_SEVERITY_VALUES.map((value) => {
                    const filled =
                      symptom.severity !== null && value <= symptom.severity;
                    const selected = symptom.severity === value;
                    return (
                      <Pressable
                        key={value}
                        accessibilityRole="radio"
                        accessibilityLabel={`شدت ${symptom.name}: ${toPersianDigits(value)} از ${toPersianDigits(SYMPTOM_SEVERITY_MAX)}`}
                        accessibilityHint={
                          selected
                            ? "برای پاک‌کردن شدت دوباره ضربه بزنید"
                            : undefined
                        }
                        accessibilityState={{ selected, checked: selected }}
                        onPress={() =>
                          setSymptomSeverity(
                            symptom.id,
                            selected ? null : value,
                          )
                        }
                        style={({ pressed }) => [
                          styles.severitySegmentButton,
                          {
                            opacity: pressed
                              ? theme.motion.pressed.opacity
                              : 1,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.severitySegment,
                            {
                              backgroundColor: filled
                                ? theme.colors.action.primary
                                : theme.colors.border.secondary,
                              borderColor: selected
                                ? theme.colors.action.primary
                                : "transparent",
                            },
                          ]}
                        />
                        <AppText
                          variant="captionSm"
                          weight={selected ? "bold" : "regular"}
                          color={filled ? "primary" : "tertiary"}
                          align="center"
                        >
                          {toPersianDigits(value)}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.severityScaleLabels}>
                  <AppText variant="captionSm" color="tertiary">
                    کمتر
                  </AppText>
                  <AppText variant="captionSm" color="tertiary">
                    بیشتر
                  </AppText>
                </View>

                {symptom.severity !== null ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`پاک‌کردن شدت ${symptom.name}`}
                    onPress={() => setSymptomSeverity(symptom.id, null)}
                    style={({ pressed }) => [
                      styles.clearSeverityButton,
                      {
                        opacity: pressed
                          ? theme.motion.pressed.opacity
                          : 1,
                      },
                    ]}
                  >
                    <AppText
                      variant="labelMd"
                      style={{ color: theme.colors.action.primary }}
                    >
                      پاک‌کردن شدت
                    </AppText>
                  </Pressable>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}

        <Input
          value={symptomSearch}
          onChangeText={setSymptomSearch}
          placeholder="جست‌وجوی علامت"
          leftIcon="Search"
          loading={catalog.isFetching}
          accessibilityLabel="جست‌وجوی علامت"
          containerStyle={{ marginBottom: 0 }}
        />

        {categories.isError && !categories.data ? (
          <View style={styles.categoryStatusRow}>
            <AppText variant="captionMd" color="secondary">
              دریافت دسته‌های علائم ممکن نشد.
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="تلاش مجدد برای دریافت دسته‌های علائم"
              onPress={() => void categories.refetch()}
              style={({ pressed }) => [
                styles.categoryRetry,
                { opacity: pressed ? theme.motion.pressed.opacity : 1 },
              ]}
            >
              <AppText
                variant="labelMd"
                style={{ color: theme.colors.action.primary }}
              >
                تلاش مجدد
              </AppText>
            </Pressable>
          </View>
        ) : categories.data?.length ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryRow}
            accessibilityRole="tablist"
            accessibilityLabel="دسته‌بندی علائم"
            testID="symptom-entry-categories"
          >
            <Pressable
              accessibilityRole="tab"
              accessibilityLabel={allCategoriesLabel}
              accessibilityState={{ selected: selectedCategoryId === null }}
              onPress={() => setSelectedCategoryId(null)}
              style={({ pressed }) => [
                styles.categoryChip,
                {
                  borderColor:
                    selectedCategoryId === null
                      ? theme.colors.action.primary
                      : theme.colors.border.primary,
                  backgroundColor:
                    selectedCategoryId === null
                      ? theme.colors.action.primaryFaint
                      : theme.colors.background.surface,
                  opacity: pressed ? theme.motion.pressed.opacity : 1,
                },
              ]}
            >
              <AppText
                variant="captionMd"
                weight={selectedCategoryId === null ? "semibold" : "regular"}
                color={selectedCategoryId === null ? "primary" : "secondary"}
              >
                همه
              </AppText>
            </Pressable>
            {categories.data.map((category) => {
              const selected = selectedCategoryId === category.id;
              return (
                <Pressable
                  key={category.id}
                  accessibilityRole="tab"
                  accessibilityLabel={`دسته: ${category.name}، ${toPersianDigits(
                    category.symptom_count,
                  )} علامت`}
                  accessibilityState={{ selected }}
                  onPress={() =>
                    setSelectedCategoryId(selected ? null : category.id)
                  }
                  style={({ pressed }) => [
                    styles.categoryChip,
                    {
                      borderColor: selected
                        ? theme.colors.action.primary
                        : theme.colors.border.primary,
                      backgroundColor: selected
                        ? theme.colors.action.primaryFaint
                        : theme.colors.background.surface,
                      opacity: pressed ? theme.motion.pressed.opacity : 1,
                    },
                  ]}
                >
                  <AppText
                    variant="captionMd"
                    weight={selected ? "semibold" : "regular"}
                    color={selected ? "primary" : "secondary"}
                  >
                    {category.name}
                  </AppText>
                  <AppText variant="captionSm" color="tertiary">
                    {toPersianDigits(category.symptom_count)}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {catalog.isLoading && !catalog.data ? (
          <>
            <Spacer size={12} />
            <LoadingState message="در حال دریافت فهرست علائم..." />
          </>
        ) : catalog.isError && !catalog.data ? (
          <>
            <Spacer size={12} />
            <ErrorState
              message="دریافت فهرست علائم ممکن نشد."
              onRetry={() => void catalog.refetch()}
              retryLabel="تلاش مجدد"
            />
          </>
        ) : catalogSuggestions.length > 0 ? (
          <View style={styles.suggestionList}>
            {catalogSuggestions.map((symptom) => (
              <Pressable
                key={symptom.id}
                accessibilityRole="button"
                accessibilityLabel={`افزودن علامت ${symptom.name}`}
                onPress={() => addSymptom({ id: symptom.id, name: symptom.name })}
                style={({ pressed }) => [
                  styles.suggestionRow,
                  {
                    borderBottomColor: theme.colors.border.secondary,
                    opacity: pressed ? theme.motion.pressed.opacity : 1,
                  },
                ]}
              >
                <View style={styles.suggestionText}>
                  <AppText variant="bodyMd" color="primary">
                    {symptom.name}
                  </AppText>
                  {symptom.category?.name ? (
                    <AppText variant="captionMd" color="tertiary">
                      {symptom.category.name}
                    </AppText>
                  ) : null}
                </View>
                <AppIcon
                  name="Plus"
                  size={20}
                  color={theme.colors.action.primary}
                />
              </Pressable>
            ))}
            {catalogHasMore ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="نمایش علائم بیشتر"
                onPress={showMoreCatalog}
                style={({ pressed }) => [
                  styles.moreResultsButton,
                  { opacity: pressed ? theme.motion.pressed.opacity : 1 },
                ]}
                testID="symptom-entry-show-more"
              >
                <AppText
                  variant="labelMd"
                  style={{ color: theme.colors.action.primary }}
                >
                  نمایش موارد بیشتر
                </AppText>
              </Pressable>
            ) : (
              <AppText
                variant="captionMd"
                color="tertiary"
                style={styles.moreResultsHint}
              >
                {debouncedSymptomSearch
                  ? "همهٔ نتایج این جست‌وجو نمایش داده شد."
                  : "برای یافتن سریع‌تر، نام علامت را جست‌وجو کنید."}
              </AppText>
            )}
          </View>
        ) : (
          <>
            <Spacer size={12} />
            <EmptyState
              title="علامتی پیدا نشد"
              message={
                debouncedSymptomSearch
                  ? "عبارت دیگری را جست‌وجو کنید."
                  : selectedCategoryId
                    ? "در این دسته علامتی ثبت نشده است."
                    : "در حال حاضر علامتی در فهرست موجود نیست."
              }
            />
          </>
        )}
      </View>

      <Spacer size={24} />

      <View testID="symptom-entry-note-section">
        <Input
          label="یادداشت (اختیاری)"
          value={note}
          onChangeText={setNote}
          placeholder="توضیح کوتاهی درباره وضعیتتان بنویسید"
          multiline
          error={
            noteTooLong
              ? `یادداشت ${toPersianDigits(noteCharacterCount)} کاراکتر است؛ حداکثر ${toPersianDigits(SYMPTOM_NOTE_MAX_CHARACTERS)} کاراکتر می‌توانید بنویسید. متن کوتاه نشده است.`
              : undefined
          }
          hint={`${toPersianDigits(noteCharacterCount)} / ${toPersianDigits(SYMPTOM_NOTE_MAX_CHARACTERS)}`}
          accessibilityLabel="یادداشت"
          containerStyle={{ marginBottom: 0 }}
        />
      </View>

      <Spacer size={24} />

      <View testID="symptom-entry-time-section">
        <AppText variant="bodyMd" weight="medium" color="primary">
          تاریخ و ساعت ثبت
        </AppText>
        <Spacer size={12} />
        <View style={styles.dateTimeRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`تاریخ ثبت: ${recordDateLabel}. تغییر تاریخ`}
            onPress={() => setDatePickerVisible(true)}
            style={({ pressed }) => [
              styles.dateTimeField,
              {
                borderColor: theme.colors.border.primary,
                backgroundColor: theme.colors.background.surface,
                opacity: pressed ? theme.motion.pressed.opacity : 1,
              },
            ]}
          >
            <AppIcon
              name="CalendarDays"
              size={20}
              color={theme.colors.action.primary}
            />
            <Spacer size={8} horizontal />
            <View style={styles.dateTimeText}>
              <AppText variant="captionMd" color="tertiary">
                تاریخ
              </AppText>
              <AppText variant="bodySm" weight="medium" color="primary">
                {recordDateLabel}
              </AppText>
            </View>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`ساعت ثبت: ${recordTimeLabel}. تغییر ساعت`}
            onPress={() => setTimePickerVisible(true)}
            style={({ pressed }) => [
              styles.dateTimeField,
              {
                borderColor: theme.colors.border.primary,
                backgroundColor: theme.colors.background.surface,
                opacity: pressed ? theme.motion.pressed.opacity : 1,
              },
            ]}
          >
            <AppIcon
              name="Clock3"
              size={20}
              color={theme.colors.action.primary}
            />
            <Spacer size={8} horizontal />
            <View style={styles.dateTimeText}>
              <AppText variant="captionMd" color="tertiary">
                ساعت
              </AppText>
              <AppText variant="bodySm" weight="medium" color="primary">
                {recordTimeLabel}
              </AppText>
            </View>
          </Pressable>
        </View>
        <Spacer size={8} />
        <AppText variant="captionMd" color="tertiary">
          این زمان برای همین ثبت ذخیره می‌شود و زمان‌بندی یادآور را تغییر نمی‌دهد.
        </AppText>
      </View>

      <CalendarPickerModal
        visible={datePickerVisible}
        value={recordDate}
        onCancel={() => setDatePickerVisible(false)}
        onConfirm={(date) => {
          setRecordDate(date);
          setDatePickerVisible(false);
        }}
      />
      <ReminderTimePickerModal
        visible={timePickerVisible}
        value={recordTime}
        title="ساعت ثبت"
        onCancel={() => setTimePickerVisible(false)}
        onConfirm={(time) => {
          setRecordTime(time);
          setTimePickerVisible(false);
        }}
      />

      <Dialog
        visible={warningVisible}
        onClose={() => setWarningVisible(false)}
        title="ثبت ناقص است"
      >
        <View style={styles.dialogContent}>
          <AppText variant="bodyMd" color="secondary" align="right">
            {warningMessage}
          </AppText>
          <Spacer size={16} />
          <View style={styles.dialogActions}>
            <View style={styles.dialogButton}>
              <Button
                title="بازگشت و تکمیل"
                variant="secondary"
                onPress={() => setWarningVisible(false)}
              />
            </View>
            <Spacer size={12} horizontal />
            <View style={styles.dialogButton}>
              <Button
                title="ذخیره"
                onPress={() => void performSave()}
                loading={logSymptom.isPending}
                accessibilityLabel="تأیید ذخیره ثبت ناقص"
              />
            </View>
          </View>
        </View>
      </Dialog>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title={logSymptom.isPending ? "در حال ثبت..." : "ثبت"}
          onPress={handleSavePress}
          disabled={noteTooLong}
          loading={logSymptom.isPending}
          accessibilityLabel="ذخیره ثبت حال و علائم"
          fullWidth
        />
      </View>
    </Screen>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    header: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      padding: theme.spacing.lg,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border.secondary,
    },
    headerTitle: {
      flex: 1,
      textAlign: "right",
      marginEnd: theme.spacing.sm,
    },
    iconBtn: {
      width: theme.accessibility.touchTarget,
      height: theme.accessibility.touchTarget,
      alignItems: "center",
      justifyContent: "center",
    },
    content: {
      padding: theme.spacing.lg,
      flexGrow: 1,
    },
    errorWrap: {
      marginBottom: theme.spacing.lg,
    },
    footer: {
      padding: theme.spacing.lg,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
      backgroundColor: theme.colors.background.primary,
    },
    moodRow: {
      flexDirection: "row-reverse",
      gap: theme.spacing[8],
    },
    moodOption: {
      flex: 1,
      minHeight: theme.accessibility.touchTarget + 20,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing[4],
      paddingVertical: theme.spacing.md,
    },
    clearMoodButton: {
      alignSelf: "flex-start",
      minHeight: theme.accessibility.touchTarget,
      justifyContent: "center",
      paddingHorizontal: theme.spacing[4],
    },
    selectedSymptoms: {
      gap: theme.spacing[12],
      marginBottom: theme.spacing[16],
    },
    selectedSymptomCard: {
      borderWidth: 1,
      borderRadius: theme.radius.md,
      padding: theme.spacing[12],
    },
    selectedSymptomHeader: {
      minHeight: theme.accessibility.touchTarget,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing[12],
    },
    selectedSymptomName: {
      flex: 1,
      textAlign: "right",
    },
    removeSymptomButton: {
      width: theme.accessibility.touchTarget,
      height: theme.accessibility.touchTarget,
      alignItems: "center",
      justifyContent: "center",
    },
    severityHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: theme.spacing[4],
    },
    severityProgress: {
      flexDirection: "row-reverse",
      gap: theme.spacing[4],
      marginTop: theme.spacing[8],
    },
    severitySegmentButton: {
      flex: 1,
      minHeight: theme.accessibility.touchTarget,
      alignItems: "stretch",
      justifyContent: "center",
      gap: theme.spacing[4],
    },
    severitySegment: {
      height: 10,
      borderWidth: 1,
      borderRadius: theme.radius.full,
    },
    severityScaleLabels: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    clearSeverityButton: {
      alignSelf: "flex-start",
      minHeight: theme.accessibility.touchTarget,
      justifyContent: "center",
      paddingHorizontal: theme.spacing[4],
    },
    categoryRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing[8],
      paddingVertical: theme.spacing[12],
    },
    categoryChip: {
      minHeight: theme.accessibility.touchTarget,
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing[4],
      borderWidth: 1,
      borderRadius: theme.radius.full,
      paddingHorizontal: theme.spacing[12],
      paddingVertical: theme.spacing[4],
    },
    categoryStatusRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing[8],
      paddingVertical: theme.spacing[8],
    },
    categoryRetry: {
      minHeight: theme.accessibility.touchTarget,
      justifyContent: "center",
      paddingHorizontal: theme.spacing[4],
    },
    suggestionList: {
      marginTop: theme.spacing[8],
    },
    moreResultsButton: {
      minHeight: theme.accessibility.touchTarget,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: theme.spacing.md,
    },
    suggestionRow: {
      minHeight: theme.accessibility.touchTarget + 8,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      borderBottomWidth: StyleSheet.hairlineWidth,
      paddingVertical: theme.spacing.md,
      paddingHorizontal: theme.spacing[4],
    },
    suggestionText: {
      flex: 1,
      alignItems: "flex-end",
      marginEnd: theme.spacing[12],
    },
    moreResultsHint: {
      paddingVertical: theme.spacing.md,
      textAlign: "center",
    },
    dateTimeRow: {
      flexDirection: "row-reverse",
      gap: theme.spacing.md,
    },
    dateTimeField: {
      flex: 1,
      minHeight: theme.accessibility.touchTarget + 16,
      flexDirection: "row-reverse",
      alignItems: "center",
      borderWidth: 1,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing[12],
      paddingVertical: theme.spacing[8],
    },
    dateTimeText: {
      flex: 1,
      alignItems: "flex-end",
    },
    dialogContent: {
      paddingHorizontal: theme.spacing[16],
      paddingBottom: theme.spacing[16],
      paddingTop: theme.spacing[4],
    },
    dialogActions: {
      flexDirection: "row-reverse",
    },
    dialogButton: {
      flex: 1,
    },
  });
