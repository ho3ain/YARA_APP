import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { ErrorState } from "@/src/components/feedback/ErrorState";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Sheet } from "@/src/components/ui/Sheet";
import { Spinner } from "@/src/components/ui/Spinner";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAuthStore } from "@/src/app/state/authStore";
import {
  localScheduleSummary,
  localSyncStateLabel,
} from "@/src/features/reminder/local/localMedicationReminderLabels";
import { nextLocalOccurrence } from "@/src/features/reminder/local/localMedicationOccurrenceView";
import {
  selectLocalMedicationReminders,
  useLocalMedicationReminderStore,
} from "@/src/features/reminder/local/localMedicationReminderStore";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

import {
  MedicationSummaryCard,
  TreatmentAccordionSection,
  TreatmentEmptyInvite,
} from "../components/TreatmentAccordionSection";
import { TreatmentAddFab } from "../components/TreatmentAddFab";
import { TreatmentHomeHeader } from "../components/TreatmentHomeHeader";
import { treatmentSections } from "../constants/treatmentSections";
import {
  useMedicationInventories,
  useMedicationPlans,
  usePatientMedications,
} from "../hooks/useMedications";
import type {
  TreatmentExpandedSectionsState,
  TreatmentSectionId,
} from "../types/treatment.types";
import { formatMedicationPlanScheduleFa, formatRemainingCountFa } from "../utils/medicationScheduleLabel";

type TreatmentHomeNavigationProp =
  NativeStackNavigationProp<TreatmentStackParamList>;

const initialExpandedSections: TreatmentExpandedSectionsState = {
  medication: true,
  measurement: false,
  activities: false,
  mood: false,
};

const SECTION_ICONS: Record<TreatmentSectionId, IconName> = {
  medication: "Pill",
  measurement: "Gauge",
  activities: "Dumbbell",
  mood: "HeartPulse",
};

/** Where each section starts a new item. One map = no duplicated if-chains. */
const SECTION_ADD_ROUTES: Record<
  TreatmentSectionId,
  keyof TreatmentStackParamList
> = {
  medication: Routes.Treatment.SelectMedication,
  measurement: Routes.Treatment.SelectMeasurement,
  activities: Routes.Treatment.SelectActivity,
  mood: Routes.Treatment.SelectSymptom,
};

/**
 * How many medications ask the server for a stock count on this screen.
 *
 * Stock is one read per medication, so the fan-out is bounded; rows past the
 * cap simply say «موجودی نامشخص» and keep the card's third line honest instead
 * of turning the hub into a request storm.
 */
export const TREATMENT_INVENTORY_FANOUT_LIMIT = 12;

type MedicationRow = {
  /** Stable row identity: server id, or `local:<localId>` while unsynced. */
  id: string;
  patientMedicationId?: string;
  localId?: string;
  name: string;
  dosageForm?: string | null;
  scheduleLabel: string | null;
  createdAt: string;
};

export function TreatmentHomeScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<TreatmentHomeNavigationProp>();

  const activePerson = useAccountStore((s) => s.activePerson);
  const ownerUserId = useAuthStore((s) => s.user?.user_id);
  const localRecords = useLocalMedicationReminderStore((s) => s.records);
  const hydrateLocal = useLocalMedicationReminderStore((s) => s.hydrate);
  useEffect(() => {
    void hydrateLocal();
  }, [hydrateLocal]);

  const [expandedSections, setExpandedSections] =
    useState<TreatmentExpandedSectionsState>(initialExpandedSections);
  const [addSheetVisible, setAddSheetVisible] = useState(false);

  const {
    data: medicationsData,
    isLoading,
    isError,
    refetch,
    hasPatientContext,
  } = usePatientMedications(activePerson?.id);

  const medicationSectionOpen = expandedSections.medication;

  // The schedule line needs the plans; nothing is fetched while the section is
  // closed, and a failed read only removes the line (never blocks the hub).
  const plans = useMedicationPlans(activePerson?.id, {
    enabled: hasPatientContext && medicationSectionOpen,
  });

  const serverRows: MedicationRow[] = useMemo(
    () =>
      (medicationsData ?? []).map((pm) => ({
        id: pm.patient_medication_id,
        patientMedicationId: pm.patient_medication_id,
        name: pm.custom_name || pm.medication?.name || "داروی نامشخص",
        dosageForm: pm.medication?.dosage_form ?? null,
        scheduleLabel: null,
        createdAt: pm.created_at,
      })),
    [medicationsData],
  );

  const localRows: MedicationRow[] = useMemo(() => {
    const serverIds = new Set(serverRows.map((row) => row.patientMedicationId));
    return selectLocalMedicationReminders(
      localRecords,
      ownerUserId,
      activePerson?.id,
    )
      .filter(
        (record) =>
          record.activeState === "active" &&
          !(
            record.server.patientMedicationId &&
            serverIds.has(record.server.patientMedicationId)
          ),
      )
      .map((record) => {
        const next = nextLocalOccurrence(record);
        const nextLabel = next
          ? `دوز بعدی ${next.toLocaleTimeString("fa-IR", {
              hour: "2-digit",
              minute: "2-digit",
            })}`
          : null;
        return {
          id: `local:${record.localId}`,
          localId: record.localId,
          name: record.medicationName || "داروی نامشخص",
          dosageForm: null,
          scheduleLabel:
            [localScheduleSummary(record), nextLabel]
              .filter(Boolean)
              .join("، ") +
            ` — ${localSyncStateLabel(record)}`,
          createdAt: record.createdAt,
        };
      });
  }, [localRecords, ownerUserId, activePerson?.id, serverRows]);

  const planByPatientMedicationId = useMemo(() => {
    const map = new Map<string, ReturnType<typeof formatMedicationPlanScheduleFa>>();
    (plans.data ?? []).forEach((plan) => {
      if (!map.has(plan.patient_medication_id)) {
        map.set(
          plan.patient_medication_id,
          formatMedicationPlanScheduleFa(plan),
        );
      }
    });
    return map;
  }, [plans.data]);

  const medicationRows: MedicationRow[] = useMemo(() => {
    const rows = [...localRows, ...serverRows]
      .map((row) => ({
        ...row,
        scheduleLabel:
          row.scheduleLabel ??
          (row.patientMedicationId
            ? planByPatientMedicationId.get(row.patientMedicationId) ?? null
            : null),
      }))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return rows;
  }, [localRows, serverRows, planByPatientMedicationId]);

  const inventoryIds = useMemo(
    () =>
      medicationRows
        .map((row) => row.patientMedicationId)
        .filter((id): id is string => Boolean(id))
        .slice(0, TREATMENT_INVENTORY_FANOUT_LIMIT),
    [medicationRows],
  );

  const inventories = useMedicationInventories(activePerson?.id, inventoryIds, {
    enabled: hasPatientContext && medicationSectionOpen,
  });

  const inventoryByPatientMedicationId = useMemo(() => {
    const map = new Map<string, { remaining: number; threshold: number }>();
    inventoryIds.forEach((id, index) => {
      const result = inventories[index];
      if (result?.data) {
        map.set(id, {
          remaining: result.data.remaining_count,
          threshold: result.data.refill_threshold ?? 0,
        });
      }
    });
    return map;
  }, [inventoryIds, inventories]);

  const toggleSection = useCallback((sectionId: TreatmentSectionId) => {
    setExpandedSections((prev) => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  }, []);

  const goToSectionAdd = useCallback(
    (sectionId: TreatmentSectionId) => {
      setAddSheetVisible(false);
      navigation.navigate(SECTION_ADD_ROUTES[sectionId] as never);
    },
    [navigation],
  );

  const goToManualSymptomEntry = useCallback(() => {
    setAddSheetVisible(false);
    navigation.navigate(Routes.Treatment.SymptomEntry, {
      patientId: activePerson?.id,
    });
  }, [navigation, activePerson?.id]);

  const openMedicationDetail = useCallback(
    (row: MedicationRow) => {
      navigation.navigate(Routes.Treatment.ItemDetail, {
        sectionId: "medication",
        itemId: row.patientMedicationId ?? row.id,
      });
    },
    [navigation],
  );

  const openMedicationReminder = useCallback(
    (row: MedicationRow) => {
      // Reminder settings are addressed by the local record. A medication that
      // only exists on the server (created elsewhere, not adopted yet) opens
      // its detail, where the reminder is shown — no dead tap either way.
      if (row.localId) {
        navigation.navigate(Routes.Treatment.MedicationReminderSettings, {
          localId: row.localId,
        });
        return;
      }
      openMedicationDetail(row);
    },
    [navigation, openMedicationDetail],
  );

  const countBySection: Record<TreatmentSectionId, number> = {
    medication: medicationRows.length,
    measurement: 0,
    activities: 0,
    mood: 0,
  };

  return (
    <Screen contentPadding={0} keyboardAvoiding={false} edges={["top"]}>
      <View style={styles.root}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <TreatmentHomeHeader title="برنامه درمان" />

          <View style={styles.body}>
            {treatmentSections.map((section) => (
              <TreatmentAccordionSection
                key={section.id}
                title={section.title}
                count={countBySection[section.id]}
                expanded={expandedSections[section.id]}
                onToggle={() => toggleSection(section.id)}
                testID={`treatment-section-${section.id}`}
              >
                {section.id === "medication" ? (
                  <MedicationSectionBody
                    rows={medicationRows}
                    inventoryByPatientMedicationId={inventoryByPatientMedicationId}
                    isLoading={isLoading}
                    isError={isError && hasPatientContext !== false}
                    onRetry={() => void refetch()}
                    onPressEmpty={() => goToSectionAdd("medication")}
                    onPressRow={openMedicationDetail}
                    onPressReminder={openMedicationReminder}
                  />
                ) : (
                  <>
                    <TreatmentEmptyInvite
                      title="هنوز چیزی اضافه نکرده‌اید!"
                      caption={
                        section.id === "mood"
                          ? "برای شروع، یک علامت انتخاب کنید یا حال‌وهوای امروز را ثبت کنید."
                          : "نمایش فهرست این بخش هنوز فعال نشده است؛ برای ثبت، همین کادر را لمس کنید."
                      }
                      icon={SECTION_ICONS[section.id]}
                      onPress={() => goToSectionAdd(section.id)}
                      accessibilityLabel={`افزودن مورد به ${section.title}`}
                      testID={`treatment-empty-${section.id}`}
                    />
                    {section.id === "mood" ? (
                      <Pressable
                        onPress={goToManualSymptomEntry}
                        accessibilityRole="button"
                        accessibilityLabel="ثبت دستی حال و علائم"
                        style={({ pressed }) => [
                          styles.secondaryAction,
                          {
                            opacity: pressed
                              ? theme.motion.pressed.opacity
                              : 1,
                          },
                        ]}
                      >
                        <AppIcon
                          name="ClipboardPen"
                          size={16}
                          color={theme.colors.action.primary}
                        />
                        <AppText
                          variant="labelMd"
                          style={{ color: theme.colors.action.primary }}
                        >
                          ثبت دستی حال و علائم
                        </AppText>
                      </Pressable>
                    ) : null}
                  </>
                )}
              </TreatmentAccordionSection>
            ))}
          </View>
        </ScrollView>

        <TreatmentAddFab
          onPress={() => setAddSheetVisible(true)}
          accessibilityLabel="افزودن مورد جدید به برنامهٔ درمان"
        />
      </View>

      <Sheet
        visible={addSheetVisible}
        onClose={() => setAddSheetVisible(false)}
        title="چه چیزی را اضافه می‌کنید؟"
      >
        <View style={styles.sheetBody}>
          {treatmentSections.map((section) => (
            <Pressable
              key={section.id}
              onPress={() => goToSectionAdd(section.id)}
              accessibilityRole="button"
              accessibilityLabel={`افزودن در ${section.title}`}
              style={({ pressed }) => [
                styles.sheetRow,
                {
                  borderColor: theme.colors.border.secondary,
                  opacity: pressed ? theme.motion.pressed.opacity : 1,
                },
              ]}
            >
              <View
                style={[
                  styles.sheetGlyph,
                  { backgroundColor: theme.colors.action.primaryFaint },
                ]}
              >
                <AppIcon
                  name={SECTION_ICONS[section.id]}
                  size={18}
                  color={theme.colors.action.primary}
                />
              </View>
              <AppText
                variant="bodyMd"
                color="primary"
                style={styles.sheetRowLabel}
              >
                {section.title}
              </AppText>
              <AppIcon
                name="ChevronLeft"
                size={16}
                color={theme.colors.text.tertiary}
              />
            </Pressable>
          ))}
        </View>
      </Sheet>
    </Screen>
  );
}

function MedicationSectionBody({
  rows,
  inventoryByPatientMedicationId,
  isLoading,
  isError,
  onRetry,
  onPressEmpty,
  onPressRow,
  onPressReminder,
}: {
  rows: MedicationRow[];
  inventoryByPatientMedicationId: Map<
    string,
    { remaining: number; threshold: number }
  >;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onPressEmpty: () => void;
  onPressRow: (row: MedicationRow) => void;
  onPressReminder: (row: MedicationRow) => void;
}) {
  if (isError) {
    return (
      <ErrorState
        message="خطا در دریافت برنامه درمان"
        onRetry={onRetry}
        retryLabel="تلاش مجدد"
      />
    );
  }

  if (isLoading && rows.length === 0) {
    return <Spinner size="small" />;
  }

  if (rows.length === 0) {
    return (
      <TreatmentEmptyInvite
        title="هنوز چیزی اضافه نکرده‌اید!"
        caption="اولین دارو را با برنامهٔ مصرفش اضافه کنید."
        icon="Pill"
        onPress={onPressEmpty}
        accessibilityLabel="افزودن اولین دارو"
        testID="treatment-empty-medication"
      />
    );
  }

  return (
    <>
      {rows.map((row) => {
        const stock = row.patientMedicationId
          ? inventoryByPatientMedicationId.get(row.patientMedicationId) ?? null
          : null;
        return (
          <MedicationSummaryCard
            key={row.id}
            name={row.name}
            scheduleLabel={row.scheduleLabel}
            remainingLabel={
              stock ? formatRemainingCountFa(stock.remaining, row.dosageForm) : null
            }
            lowStock={stock ? stock.remaining <= stock.threshold : false}
            onPress={() => onPressRow(row)}
            onPressReminder={() => onPressReminder(row)}
            testID={`treatment-medication-${row.id}`}
          />
        );
      })}
    </>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.colors.background.primary,
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      // Bottom room for the floating action so it never covers the last row.
      paddingBottom: theme.spacing["6xl"],
    },
    body: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.xs,
    },
    secondaryAction: {
      minHeight: theme.accessibility.touchTarget,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "flex-end",
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.sm,
    },
    sheetBody: {
      paddingHorizontal: theme.spacing.lg,
      paddingBottom: theme.spacing.xl,
      gap: theme.spacing.xs,
    },
    sheetRow: {
      minHeight: theme.accessibility.touchTarget + theme.spacing.sm,
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
      borderBottomWidth: 1,
      paddingVertical: theme.spacing.sm,
    },
    sheetGlyph: {
      width: theme.spacing.xxl,
      height: theme.spacing.xxl,
      borderRadius: theme.radius.sm,
      alignItems: "center",
      justifyContent: "center",
    },
    sheetRowLabel: {
      flex: 1,
      textAlign: "right",
    },
  });
