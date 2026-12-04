import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { ErrorState } from "@/src/components/feedback/ErrorState";
import { Screen } from "@/src/components/layout/Screen";
import { FloatingAddButton } from "@/src/components/ui/FloatingAddButton";
import { Spinner } from "@/src/components/ui/Spinner";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAuthStore } from "@/src/app/state/authStore";
import { localScheduleSummary } from "@/src/features/reminder/local/localMedicationReminderLabels";
import { nextLocalOccurrence } from "@/src/features/reminder/local/localMedicationOccurrenceView";
import { getLocalMedicationManagement } from "@/src/features/reminder/local/localMedicationManagement";
import {
  selectLocalMedicationReminders,
  useLocalMedicationReminderStore,
} from "@/src/features/reminder/local/localMedicationReminderStore";
import { navigationRef } from "@/src/navigation";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

import {
  MedicationSummaryCard,
  TreatmentAccordionSection,
  TreatmentEmptyInvite,
  TreatmentItemSummaryCard,
} from "../components/TreatmentAccordionSection";
import { TreatmentAddSheet } from "../components/TreatmentAddSheet";
import { TreatmentHomeHeader } from "../components/TreatmentHomeHeader";
import { TreatmentProgressBanner } from "../components/TreatmentProgressBanner";
import { useTreatmentProgressSummary } from "../hooks/useTreatmentProgressSummary";
import {
  SECTION_ADD_ROUTES,
  SECTION_ICONS,
  treatmentSections,
} from "../constants/treatmentSections";
import {
  activityCategoryIcon,
  measurementCategoryIcon,
} from "../utils/catalogSearchPresentation";
import {
  useMedicationInventories,
  useMedicationPlans,
  usePatientMedications,
} from "../hooks/useMedications";
import { useCustomMeasurementStore } from "../state/customMeasurementStore";
import { useTreatmentPlanStore } from "../state/treatmentPlanStore";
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
  appearanceIcon?: string | null;
  appearanceColor?: string | null;
  scheduleLabel: string | null;
  createdAt: string;
  localStock?: { remaining: number; threshold: number } | null;
};

export function TreatmentHomeScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<TreatmentHomeNavigationProp>();

  // «وضعیت درمان» lives here, beside the plan it summarises: the account page
  // is about who you are, this page is about how the treatment is going. The
  // numbers come from the Progress read model the dashboard already caches —
  // nothing is fetched twice and nothing is recomputed in the app.
  const progress = useTreatmentProgressSummary();

  const activePerson = useAccountStore((s) => s.activePerson);
  const ownerUserId = useAuthStore((s) => s.user?.user_id);
  const localRecords = useLocalMedicationReminderStore((s) => s.records);
  const hydrateLocal = useLocalMedicationReminderStore((s) => s.hydrate);
  const treatmentPlans = useTreatmentPlanStore((s) => s.plans);
  const hydrateTreatmentPlans = useTreatmentPlanStore((s) => s.hydrate);
  const customMeasurements = useCustomMeasurementStore(
    (s) => s.customMeasurements,
  );
  const hydrateCustomMeasurements = useCustomMeasurementStore(
    (s) => s.hydrate,
  );

  useEffect(() => {
    void hydrateLocal();
    void hydrateTreatmentPlans();
    void hydrateCustomMeasurements();
  }, [hydrateLocal, hydrateTreatmentPlans, hydrateCustomMeasurements]);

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

  const cancelledServerIds = useMemo(() => {
    const ids = new Set<string>();
    for (const r of localRecords) {
      if (r.activeState === "cancelled" && r.server.patientMedicationId) {
        ids.add(r.server.patientMedicationId);
      }
    }
    return ids;
  }, [localRecords]);

  const serverRows: MedicationRow[] = useMemo(
    () =>
      (medicationsData ?? [])
        .filter(
          (pm) =>
            pm.is_active !== false &&
            !cancelledServerIds.has(pm.patient_medication_id),
        )
        .map((pm) => {
          const local = localRecords.find(
            (r) =>
              r.ownerUserId === ownerUserId &&
              r.server.patientMedicationId === pm.patient_medication_id,
          );
          const localManagement = local
            ? getLocalMedicationManagement(local)
            : undefined;
          const localRemaining =
            localManagement?.inventory?.remainingCount ??
            local?.draft?.inventory?.currentQuantity ??
            local?.submission?.inventory?.remaining_count;
          const localThreshold =
            localManagement?.inventory?.refillThreshold ??
            local?.draft?.inventory?.lowStockThreshold ??
            local?.submission?.inventory?.refill_threshold ??
            0;
          return {
            id: pm.patient_medication_id,
            patientMedicationId: pm.patient_medication_id,
            name:
              pm.custom_name ||
              pm.medication?.name ||
              local?.medicationName ||
              "داروی نامشخص",
            dosageForm:
              pm.medication?.dosage_form ??
              local?.draft?.medication?.dosageForm ??
              null,
            appearanceIcon:
              pm.appearance_icon ??
              localManagement?.appearanceIcon ??
              local?.submission?.patientMedication?.appearance_icon ??
              null,
            appearanceColor:
              pm.appearance_color ??
              localManagement?.appearanceColor ??
              local?.submission?.patientMedication?.appearance_color ??
              null,
            scheduleLabel: null,
            createdAt: pm.created_at,
            localStock:
              typeof localRemaining === "number"
                ? { remaining: localRemaining, threshold: localThreshold }
                : null,
          };
        }),
    [medicationsData, cancelledServerIds, localRecords, ownerUserId],
  );

  const localRows: MedicationRow[] = useMemo(() => {
    const serverIds = new Set(
      serverRows.map((row) => row.patientMedicationId).filter(Boolean),
    );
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
        const management = getLocalMedicationManagement(record);
        const next = nextLocalOccurrence(record);
        const nextLabel = next
          ? `دوز بعدی ${next.toLocaleTimeString("fa-IR", {
              hour: "2-digit",
              minute: "2-digit",
            })}`
          : null;
        const localRemaining =
          management.inventory?.remainingCount ??
          record.draft?.inventory?.currentQuantity ??
          record.submission?.inventory?.remaining_count;
        const localThreshold =
          management.inventory?.refillThreshold ??
          record.draft?.inventory?.lowStockThreshold ??
          record.submission?.inventory?.refill_threshold ??
          0;
        return {
          id: `local:${record.localId}`,
          localId: record.localId,
          patientMedicationId: record.server.patientMedicationId,
          name:
            record.medicationName ||
            record.draft?.medication?.medicationName ||
            record.submission?.patientMedication?.custom_name ||
            "داروی نامشخص",
          dosageForm: record.draft?.medication?.dosageForm ?? null,
          appearanceIcon:
            management.appearanceIcon ??
            record.submission?.patientMedication?.appearance_icon ??
            null,
          appearanceColor:
            management.appearanceColor ??
            record.submission?.patientMedication?.appearance_color ??
            null,
          scheduleLabel:
            [localScheduleSummary(record), nextLabel]
              .filter(Boolean)
              .join("، "),
          createdAt: record.createdAt,
          localStock:
            typeof localRemaining === "number"
              ? { remaining: localRemaining, threshold: localThreshold }
              : null,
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

  // Progress is a root-level flow (`Root.Progress`), not a tab, so it is pushed
  // over the whole shell; recording lives on the Today tab, which is switched to
  // rather than pushed. Both go through `navigationRef` because the target is
  // outside this stack.
  const openProgress = useCallback(
    () =>
      navigationRef.navigate(Routes.Root.Progress, {
        screen: Routes.Progress.Home,
      }),
    [],
  );
  const openToday = useCallback(
    () => navigationRef.navigate(Routes.Tabs.Today, { screen: Routes.Today.Home }),
    [],
  );

  const goToSectionAdd = useCallback(
    (sectionId: TreatmentSectionId) => {
      setAddSheetVisible(false);
      navigation.navigate(SECTION_ADD_ROUTES[sectionId] as never);
    },
    [navigation],
  );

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

  const openMeasurementDetail = useCallback(
    (id: string) => {
      navigation.navigate(Routes.Treatment.MeasurementDetail, {
        itemId: id,
      });
    },
    [navigation],
  );

  const openActivityDetail = useCallback(
    (id: string) => {
      navigation.navigate(Routes.Treatment.ActivityDetail, {
        itemId: id,
      });
    },
    [navigation],
  );

  const openSymptomDetail = useCallback(
    (id: string) => {
      navigation.navigate(Routes.Treatment.SymptomDetail, {
        itemId: id,
      });
    },
    [navigation],
  );

  const measurementRows = useMemo(() => {
    const plans = treatmentPlans.filter(
      (p) =>
        p.sectionId === "measurement" &&
        (!p.patientId || !activePerson?.id || p.patientId === activePerson.id || p.patientId === "me"),
    );
    const planTitles = new Set(plans.map((p) => p.title.trim().toLowerCase()));
    const unattachedCustom = customMeasurements
      .filter((cm) => !planTitles.has(cm.displayName.trim().toLowerCase()))
      .map((cm) => ({
        id: cm.id,
        sectionId: "measurement" as const,
        title: cm.displayName,
        unitCode: cm.unitCode,
        scheduleLabel: "در صورت نیاز",
        createdAt: cm.createdAt,
      }));
    return [...plans, ...unattachedCustom];
  }, [treatmentPlans, customMeasurements, activePerson?.id]);

  const activityRows = useMemo(() => {
    return treatmentPlans.filter(
      (p) =>
        p.sectionId === "activities" &&
        (!p.patientId || !activePerson?.id || p.patientId === activePerson.id || p.patientId === "me"),
    );
  }, [treatmentPlans, activePerson?.id]);

  const moodRows = useMemo(() => {
    return treatmentPlans.filter(
      (p) =>
        p.sectionId === "mood" &&
        (!p.patientId || !activePerson?.id || p.patientId === activePerson.id || p.patientId === "me"),
    );
  }, [treatmentPlans, activePerson?.id]);

  const countBySection: Record<TreatmentSectionId, number> = {
    medication: medicationRows.length,
    measurement: measurementRows.length,
    activities: activityRows.length,
    mood: moodRows.length,
  };

  return (
    <Screen
      contentPadding={0}
      keyboardAvoiding={false}
      edges={["top"]}
      // The band continues behind the status bar, so the notch area and the
      // gradient start in the same colour (no seam above the wave).
      topInsetColor={theme.colors.header.primary.from}
    >
      <View style={styles.root}>
        {/* Fixed, not scrolled: the wave edge stays the boundary of the page
            and the body slides under it instead of carrying it away. */}
        <TreatmentHomeHeader title="برنامه درمان" />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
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
                ) : section.id === "measurement" ? (
                  measurementRows.length === 0 ? (
                    <TreatmentEmptyInvite
                      title="هنوز چیزی اضافه نکرده‌اید!"
                      icon={SECTION_ICONS[section.id]}
                      onPress={() => goToSectionAdd(section.id)}
                      accessibilityLabel={`افزودن مورد به ${section.title}`}
                      testID={`treatment-empty-${section.id}`}
                    />
                  ) : (
                    <>
                      {measurementRows.map((row) => (
                        <TreatmentItemSummaryCard
                          key={row.id}
                          title={row.title}
                          scheduleLabel={row.scheduleLabel ?? "روزانه"}
                          detailLabel={row.unitCode ? `واحد: ${row.unitCode}` : null}
                          iconName={measurementCategoryIcon(row.title)}
                          onPress={() => openMeasurementDetail(row.id)}
                          onPressReminder={() => openMeasurementDetail(row.id)}
                          testID={`treatment-measurement-${row.id}`}
                        />
                      ))}
                    </>
                  )
                ) : section.id === "activities" ? (
                  activityRows.length === 0 ? (
                    <TreatmentEmptyInvite
                      title="هنوز چیزی اضافه نکرده‌اید!"
                      icon={SECTION_ICONS[section.id]}
                      onPress={() => goToSectionAdd(section.id)}
                      accessibilityLabel={`افزودن مورد به ${section.title}`}
                      testID={`treatment-empty-${section.id}`}
                    />
                  ) : (
                    <>
                      {activityRows.map((row) => (
                        <TreatmentItemSummaryCard
                          key={row.id}
                          title={row.title}
                          scheduleLabel={row.scheduleLabel ?? "روزانه"}
                          detailLabel={row.unitCode ? `واحد: ${row.unitCode}` : null}
                          iconName={activityCategoryIcon(row.title)}
                          onPress={() => openActivityDetail(row.id)}
                          onPressReminder={() => openActivityDetail(row.id)}
                          testID={`treatment-activity-${row.id}`}
                        />
                      ))}
                    </>
                  )
                ) : section.id === "mood" ? (
                  moodRows.length === 0 ? (
                    <TreatmentEmptyInvite
                      title="هنوز چیزی اضافه نکرده‌اید!"
                      icon={SECTION_ICONS[section.id]}
                      onPress={() => goToSectionAdd(section.id)}
                      accessibilityLabel={`افزودن مورد به ${section.title}`}
                      testID={`treatment-empty-${section.id}`}
                    />
                  ) : (
                    <>
                      {moodRows.map((row) => (
                        <TreatmentItemSummaryCard
                          key={row.id}
                          title={row.title}
                          scheduleLabel={row.scheduleLabel ?? "روزانه"}
                          iconName="Smile"
                          onPress={() => openSymptomDetail(row.id)}
                          onPressReminder={() => openSymptomDetail(row.id)}
                          testID={`treatment-mood-${row.id}`}
                        />
                      ))}
                    </>
                  )
                ) : null}
              </TreatmentAccordionSection>
            ))}

            <TreatmentProgressBanner
              state={progress.state}
              summary={progress.summary}
              subjectName={progress.subjectName}
              errorCopy={progress.errorCopy}
              unavailableReason={progress.unavailableReason}
              isRefreshing={progress.isRefreshing}
              onOpen={openProgress}
              onRetry={() => void progress.refetch()}
              onRecord={openToday}
            />
          </View>
        </ScrollView>

        <FloatingAddButton
          onPress={() => setAddSheetVisible(true)}
          label="افزودن"
          accessibilityLabel="افزودن مورد جدید به برنامهٔ درمان"
          testID="treatment-add-fab"
        />
      </View>

      <TreatmentAddSheet
        visible={addSheetVisible}
        onClose={() => setAddSheetVisible(false)}
        onSelectSection={goToSectionAdd}
      />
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
        const serverStock = row.patientMedicationId
          ? inventoryByPatientMedicationId.get(row.patientMedicationId) ?? null
          : null;
        const stock = serverStock ?? row.localStock ?? null;
        return (
          <MedicationSummaryCard
            key={row.id}
            name={row.name}
            appearanceIcon={row.appearanceIcon}
            appearanceColor={row.appearanceColor}
            dosageForm={row.dosageForm}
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
      // The capsule sits 20 from the bottom and is 48 tall (top edge at 68), so
      // 80 of clearance means the last row can always be scrolled clear of it.
      paddingBottom: theme.spacing["6xl"] + theme.spacing.lg,
    },
    body: {
      paddingHorizontal: theme.spacing.lg,
      // Gap from the wave's edge to the first section title — the header has
      // already given the band its own bottom room, this is the body's own.
      paddingTop: theme.spacing.lg,
    },
  });
