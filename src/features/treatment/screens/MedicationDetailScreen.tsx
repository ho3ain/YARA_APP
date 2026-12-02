import {
  medicationAppearanceColor,
  medicationAppearanceFallbackInk,
  medicationAppearanceFill,
  medicationAppearanceIcon,
  medicationAppearanceInk,
} from "@/src/features/treatment/utils/medicationAppearance";
import { MedicationAppearanceGlyph } from "@/src/features/treatment/components/MedicationAppearanceGlyph";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { Spinner } from "@/src/components/ui/Spinner";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useQueryClient } from "@tanstack/react-query";

import { navigationRef } from "@/src/navigation/navigationRef";
import type {
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from "@react-navigation/native-stack";
import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Alert, ScrollView, View } from "react-native";
import { Screen } from "@/src/components/layout/Screen";

import { MedicationDetailBox } from "@/src/features/treatment/components/MedicationDetailBox";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { useAccountStore } from "@/src/app/state/accountStore";
import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import type { TreatmentSectionId } from "../types/treatment.types";
import { medicationKeys, usePatientMedications } from "../hooks/useMedications";
import { reminderKeys } from "@/src/features/today/hooks/useReminders";
import { medicationApi } from "@/src/lib/api/endpoints/medication";
import { useAuthStore } from "@/src/app/state/authStore";
import { toPersianDigits } from "@/src/utils/digits";
import {
  adoptServerMedication,
  refreshLocalMedicationFromServer,
} from "@/src/features/reminder/local/localMedicationAdoption";
import { getLocalMedicationManagement } from "@/src/features/reminder/local/localMedicationManagement";
import { reconcileLocalMedicationNotifications } from "@/src/features/reminder/local/localMedicationNotifications";
import { syncLocalMedicationReminder } from "@/src/features/reminder/local/localMedicationReminderSync";
import type { LocalMedicationReminderRecord } from "@/src/features/reminder/local/localMedicationReminder.types";
import { useLocalMedicationReminderStore } from "@/src/features/reminder/local/localMedicationReminderStore";
import { useMedicationWizardStore } from "@/src/features/reminder/state/medicationWizardStore";
import { useNetInfo } from "@react-native-community/netinfo";

/**
 * Treatment item detail — 12-column grid RTL design.
 * Every box: 3 right columns = centered icon, 9 left columns = stacked right-aligned text.
 * Bottom tab navigation hidden.
 */

type TreatmentItemDetailRouteProp =
  NativeStackScreenProps<
    TreatmentStackParamList,
    typeof Routes.Treatment.ItemDetail
  >["route"];

const sectionIdOf = (params: {
  sectionId: TreatmentSectionId;
}): TreatmentSectionId => params.sectionId;

const DETAIL_TITLES: Record<TreatmentSectionId, string> = {
  medication: "جزئیات دارو",
  measurement: "جزئیات اندازه‌گیری",
  activities: "جزئیات فعالیت",
  mood: "جزئیات حال روحی",
};

export function MedicationDetailScreen() {
  const theme = useAppTheme();
  let queryClient: ReturnType<typeof useQueryClient> | null = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    queryClient = useQueryClient();
  } catch {
    queryClient = null;
  }
  const route = useRoute<TreatmentItemDetailRouteProp>();
  const navigation =
    useNavigation<NativeStackNavigationProp<TreatmentStackParamList>>();

  const sectionId = sectionIdOf(route.params);
  const itemId = route.params.itemId;
  const activePerson = useAccountStore((s) => s.activePerson);
  const ownerUserId = useAuthStore((s) => s.user?.user_id);
  const localRecords = useLocalMedicationReminderStore((s) => s.records);
  const localHydrated = useLocalMedicationReminderStore((s) => s.hydrated);
  const hydrateLocal = useLocalMedicationReminderStore((s) => s.hydrate);
  const cancelLocalRecord = useLocalMedicationReminderStore(
    (s) => s.cancelRecord,
  );
  const loadDraftForLocalReminder = useMedicationWizardStore(
    (s) => s.loadDraftForLocalReminder,
  );
  const netInfo = useNetInfo();
  const [localActionBusy, setLocalActionBusy] = useState(false);
  const [adoptBusy, setAdoptBusy] = useState(false);
  const [adoptMessage, setAdoptMessage] = useState<string | null>(null);
  const refreshedLocalId = useRef<string | null>(null);
  useEffect(() => {
    void hydrateLocal();
  }, [hydrateLocal]);

  const localRecord = useMemo<LocalMedicationReminderRecord | undefined>(() => {
    if (sectionId !== "medication" || !ownerUserId) return undefined;
    const localId = itemId.startsWith("local:") ? itemId.slice(6) : null;
    return localRecords.find(
      (record) =>
        record.ownerUserId === ownerUserId &&
        (localId
          ? record.localId === localId
          : record.server.patientMedicationId === itemId),
    );
  }, [localRecords, ownerUserId, sectionId, itemId]);

  const {
    data: medications,
    isLoading,
    isError,
    refetch,
  } = usePatientMedications(activePerson?.id, {
    enabled:
      sectionId === "medication" &&
      !itemId.startsWith("local:") &&
      !localRecord,
  });

  const medication =
    sectionId === "medication"
      ? medications?.find((pm) => pm.patient_medication_id === itemId)
      : undefined;

  const refreshableLocalId =
    localRecord && localRecord.syncState === "synced"
      ? localRecord.localId
      : null;
  useEffect(() => {
    if (!refreshableLocalId) return;
    if (refreshedLocalId.current === refreshableLocalId) return;
    if (netInfo.isConnected === false) return;
    refreshedLocalId.current = refreshableLocalId;
    void refreshLocalMedicationFromServer(refreshableLocalId)
      .then(() => refetch())
      .catch(() => undefined);
  }, [refreshableLocalId, netInfo.isConnected, refetch]);

  // Hide bottom tab navigation on detail page
  useLayoutEffect(() => {
    const parent = navigation.getParent?.();
    parent?.setOptions?.({
      tabBarStyle: { display: "none" },
    });
    return () => {
      parent?.setOptions?.({
        tabBarStyle: undefined,
      });
    };
  }, [navigation]);

  if (sectionId !== "medication") {
    return (
      <DetailShell theme={theme}>
        <EmptyState
          icon="Info"
          title="جزئیات این بخش هنوز قابل نمایش نیست"
          message="نمایش جزئیات این بخش پس از تکمیل زیرساخت آن اضافه می‌شود."
        />
      </DetailShell>
    );
  }

  if (itemId.startsWith("local:") && !localHydrated) {
    return (
      <DetailShell theme={theme}>
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            marginTop: theme.spacing["5xl"],
          }}
        >
          <Spinner size="large" />
        </View>
      </DetailShell>
    );
  }

  if (localRecord) {
    const management = getLocalMedicationManagement(localRecord);
    const inventoryCount = management.inventory?.remainingCount;
    const inventoryText = inventoryCount != null
      ? `${toPersianDigits(inventoryCount)} واحد باقی‌مانده`
      : "موجودی مشخص نشده است";

    const timesText =
      localRecord.draft.times.length > 0
        ? [...localRecord.draft.times].sort().join("، ")
        : "بدون برنامه";

    const endDateText = localRecord.draft.endDate
      ? formatJalaliDayFa(localRecord.draft.endDate) ?? localRecord.draft.endDate
      : "بدون تاریخ پایان";

    const isCriticalReminderOn = management.criticalReminderEnabled;
    const canEditSchedule =
      localRecord.activeState === "active" &&
      localRecord.syncState !== "conflict" &&
      !localActionBusy;

    const editLocalSchedule = () => {
      // The management editor may have changed the inventory after the
      // original wizard draft was stored. Start with the current settings;
      // the wizard only applies a threshold the user edits in this session.
      loadDraftForLocalReminder(localRecord.localId, management.inventory ? {
        ...localRecord.draft,
        inventory: {
          ...localRecord.draft.inventory,
          enabled: management.inventory.refillReminderEnabled,
          currentQuantity: management.inventory.baselineInitialCount,
          lowStockThreshold: management.inventory.refillThreshold,
          lowStockThresholdIsDefault: false,
        },
      } : localRecord.draft);
      navigation.navigate(Routes.Reminder.Frequency);
    };

    const deleteLocal = () => {
      Alert.alert(
        "حذف دارو",
        "این دارو، برنامهٔ مصرف و تمامی یادآورها و اعلان‌های آن حذف خواهند شد. آیا مطمئن هستید؟",
        [
          { text: "انصراف", style: "cancel" },
          {
            text: "حذف دارو",
            style: "destructive",
            onPress: () => {
              void (async () => {
                setLocalActionBusy(true);
                try {
                  await cancelLocalRecord(localRecord.localId);
                  const records =
                    useLocalMedicationReminderStore.getState().records;
                  await reconcileLocalMedicationNotifications(records);
                  if (netInfo.isConnected !== false) {
                    try {
                      await syncLocalMedicationReminder(
                        localRecord.localId,
                        undefined,
                        { force: true },
                      );
                    } catch {
                      // Handled by offline queue
                    }
                  }
                  await queryClient?.invalidateQueries({ queryKey: medicationKeys.all });
                  await queryClient?.invalidateQueries({ queryKey: reminderKeys.all });
                  await queryClient?.invalidateQueries({ queryKey: ["today-reminders"] });
                  await refetch();
                  navigation.goBack();
                } catch {
                  Alert.alert("خطا", "حذف دارو با خطا مواجه شد. لطفاً دوباره تلاش کنید.");
                } finally {
                  setLocalActionBusy(false);
                }
              })();
            },
          },
        ],
      );
    };

    return (
      <DetailShell theme={theme}>
        {/* Box 1: Medicine name + recipient badge + intake advice */}
        <MedicationDetailBox
          icon={medicationAppearanceIcon(management.appearanceIcon, localRecord.draft.medication?.dosageForm)}
          iconNode={
            <MedicationAppearanceGlyph
              icon={management.appearanceIcon}
              dosageForm={localRecord.draft.medication?.dosageForm}
              size={theme.icons.xl}
              color={medicationAppearanceInk(theme, management.appearanceColor)}
              fill={medicationAppearanceFill(theme, management.appearanceColor)}
              fallbackColor={medicationAppearanceFallbackInk(theme, management.appearanceColor)}
            />
          }
          iconBackgroundColor={medicationAppearanceColor(theme, management.appearanceColor)}
          title={localRecord.medicationName || "داروی نامشخص"}
          box1Recipient={
            localRecord.isSelfRecipient
              ? "برای خود شما"
              : `برای ${localRecord.recipientName}`
          }
          box1IntakeAdvice={
            management.intakeAdvice ?? "توصیه مصرف اضافه کنید"
          }
          testID="medication-card-information"
          titleTestID="medication-card-name"
          onPress={() =>
            navigation.navigate(Routes.Treatment.MedicationInformation, {
              localId: localRecord.localId,
            })
          }
        />

        {/* Box 2: Inventory */}
        <MedicationDetailBox
          icon="Package"
          title="موجودی"
          subtitle={inventoryText}
          testID="medication-card-inventory"
          onPress={() =>
            navigation.navigate(Routes.Treatment.MedicationInventoryManagement, {
              localId: localRecord.localId,
            })
          }
        />

        {/* Box 3: Medication schedule */}
        <MedicationDetailBox
          icon="Calendar"
          title="برنامهٔ مصرف"
          subtitle={timesText}
          badgeText={`پایان: ${endDateText}`}
          testID="medication-card-schedule"
          onPress={editLocalSchedule}
          disabled={!canEditSchedule}
        />

        {/* Box 4: Reminder settings */}
        <MedicationDetailBox
          icon="Bell"
          title="تنظیمات یادآور"
          subtitle={
            isCriticalReminderOn ? "یادآوری حیاتی: روشن" : "یادآوری حیاتی: خاموش"
          }
          testID="medication-card-reminder-settings"
          onPress={() =>
            navigation.navigate(Routes.Treatment.MedicationReminderSettings, {
              localId: localRecord.localId,
            })
          }
        />

        {/* Bottom text buttons — stacked vertically, centered */}
        <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.md }}>
          {localRecord.activeState === "active" ? (
            <Button
              title="توقف یادآوری"
              variant="ghost"
              onPress={deleteLocal}
              disabled={localActionBusy}
              fullWidth={false}
            />
          ) : null}
          <View style={{ alignItems: "center", marginTop: theme.spacing.xs }}>
            <AppText
              variant="bodySm"
              color="error"
              style={{ textAlign: "center" }}
              onPress={deleteLocal}
            >
              حذف دارو
            </AppText>
          </View>
        </View>
      </DetailShell>
    );
  }

  if (itemId.startsWith("local:")) {
    return (
      <DetailShell theme={theme}>
        <EmptyState
          icon="Pill"
          title="این داروی محلی پیدا نشد"
          message="ممکن است با حساب دیگری ساخته شده یا از این دستگاه حذف شده باشد."
          actionLabel="رفتن به فهرست درمان"
          onAction={() => navigationRef.navigate(Routes.Tabs.Treatment, { screen: Routes.Treatment.Home })}
        />
      </DetailShell>
    );
  }

  if (isLoading) {
    return (
      <DetailShell theme={theme}>
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            marginTop: theme.spacing["5xl"],
          }}
        >
          <Spinner size="large" />
        </View>
      </DetailShell>
    );
  }

  if (isError) {
    return (
      <DetailShell theme={theme}>
        <ErrorState
          message="خطا در دریافت اطلاعات دارو"
          onRetry={() => void refetch()}
          retryLabel="تلاش مجدد"
        />
      </DetailShell>
    );
  }

  if (!medication) {
    return (
      <DetailShell theme={theme}>
        <EmptyState
          icon="Pill"
          title="این دارو در فهرست شما پیدا نشد"
          message="ممکن است این دارو حذف شده باشد. فهرست داروها را از صفحه درمان بررسی کنید."
          actionLabel="رفتن به فهرست درمان"
          onAction={() => navigationRef.navigate(Routes.Tabs.Treatment, { screen: Routes.Treatment.Home })}
        />
      </DetailShell>
    );
  }

  const displayName =
    medication.custom_name || medication.medication?.name || "داروی نامشخص";
  const registeredDate = formatJalaliDayFa(medication.created_at);
  const condition =
    medication.condition_state === "CATALOG" && medication.condition?.name
      ? medication.condition.name
      : medication.condition_state === "OTHER" && medication.condition_custom
        ? medication.condition_custom
        : medication.condition_state === "PREFER_NOT_TO_SAY"
          ? "ترجیح داده نشده بیان شود"
          : null;

  const adoptOnThisDevice = async (open?: "information" | "inventory") => {
    if (!ownerUserId || adoptBusy) return;
    setAdoptBusy(true);
    setAdoptMessage(null);
    try {
      const outcome = await adoptServerMedication({
        pm: medication,
        patientId: activePerson?.id,
        ownerUserId,
        recipient: {
          name: activePerson?.displayName ?? "من",
          isSelf: !activePerson || activePerson.type === "self",
        },
      });
      if (outcome.status === "no_plan") {
        setAdoptMessage(
          "برای این دارو برنامهٔ مصرفی روی سرور ثبت نشده است؛ بدون برنامه، مدیریت آن روی این دستگاه قابل فعال‌سازی نیست.",
        );
      } else if (outcome.status === "multiple_plans") {
        setAdoptMessage(
          "برای این دارو چند برنامهٔ مصرف روی سرور وجود دارد و برنامه مشخص نکرده است کدام‌یک اصلی است؛ انتخاب خودکار برای ایمنی انجام نمی‌شود.",
        );
      } else if (outcome.status === "unsupported_plan") {
        setAdoptMessage(
          "برنامهٔ مصرف این دارو شکلی دارد که ویرایشگر فعلی نمی‌تواند بدون تغییر آن را بازسازی کند؛ مدیریت روی این دستگاه فعال نشد و چیزی تغییر نکرد.",
        );
      } else if (open && (outcome.status === "adopted" || outcome.status === "already_adopted")) {
        navigation.navigate(open === "information" ? Routes.Treatment.MedicationInformation : Routes.Treatment.MedicationInventoryManagement, { localId: outcome.record.localId });
      }
    } catch {
      setAdoptMessage(
        "دریافت برنامهٔ دارو از سرور انجام نشد؛ اتصال را بررسی و دوباره تلاش کنید. چیزی روی دستگاه ذخیره نشده است.",
      );
    } finally {
      setAdoptBusy(false);
    }
  };

  const deleteServer = () => {
    Alert.alert(
      "حذف دارو",
      "این دارو، برنامهٔ مصرف و تمامی یادآورهای آن حذف خواهند شد. آیا مطمئن هستید؟",
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "حذف دارو",
          style: "destructive",
          onPress: () => {
            void (async () => {
              setAdoptBusy(true);
              try {
                if (medication.patient_medication_id) {
                  try {
                    const serverPlans = await medicationApi.listMedicationPlans(
                      activePerson?.id,
                    );
                    const matchingPlans = serverPlans.filter(
                      (p) =>
                        p.patient_medication_id ===
                        medication.patient_medication_id,
                    );
                    for (const plan of matchingPlans) {
                      await medicationApi.deleteMedicationPlan(
                        activePerson?.id,
                        plan.plan_id,
                      );
                    }
                  } catch {
                    // Query invalidation will refresh state
                  }
                }
                await queryClient?.invalidateQueries({
                  queryKey: medicationKeys.all,
                });
                await queryClient?.invalidateQueries({
                  queryKey: reminderKeys.all,
                });
                await queryClient?.invalidateQueries({
                  queryKey: ["today-reminders"],
                });
                await refetch();
                navigation.goBack();
              } catch {
                Alert.alert(
                  "خطا",
                  "حذف دارو با خطا مواجه شد. لطفاً دوباره تلاش کنید.",
                );
              } finally {
                setAdoptBusy(false);
              }
            })();
          },
        },
      ],
    );
  };

  return (
    <DetailShell theme={theme}>
      {/* Box 1: Medicine name */}
      <MedicationDetailBox
        icon={medicationAppearanceIcon(medication.appearance_icon, medication.medication?.dosage_form)}
        iconNode={
          <MedicationAppearanceGlyph
            icon={medication.appearance_icon}
            dosageForm={medication.medication?.dosage_form}
            size={theme.icons.xl}
            color={medicationAppearanceInk(theme, medication.appearance_color)}
            fill={medicationAppearanceFill(theme, medication.appearance_color)}
            fallbackColor={medicationAppearanceFallbackInk(theme, medication.appearance_color)}
          />
        }
        iconBackgroundColor={medicationAppearanceColor(theme, medication.appearance_color)}
        title={displayName}
        box1Recipient={
          medication.medication?.generic_name
            ? medication.medication.generic_name
            : medication.medication
              ? "داروی دلخواه شما"
              : undefined
        }
        box1IntakeAdvice={
          medication.intake_advice ?? "توصیه مصرف اضافه کنید"
        }
        testID="medication-card-name"
        onPress={() => void adoptOnThisDevice("information")}
        disabled={adoptBusy || !medication.is_active}
      />

      <MedicationDetailBox
        icon="Package"
        title="موجودی"
        subtitle="برای مشاهدهٔ مخزن باز کنید"
        testID="medication-card-inventory"
        onPress={() => void adoptOnThisDevice("inventory")}
        disabled={adoptBusy || !medication.is_active}
      />

      {/* Box 2: Status */}
      <MedicationDetailBox
        icon={medication.is_active ? "CircleCheck" : "Info"}
        title="وضعیت"
        subtitle={
          medication.is_active
            ? "این دارو در برنامه درمان شما فعال است."
            : "این دارو در فهرست شما غیرفعال است."
        }
        badgeText={medication.is_active ? "فعال" : "غیرفعال"}
        testID="medication-card-status"
      />

      {condition ? (
        <MedicationDetailBox
          icon="Info"
          title="بیماری یا شرایط مرتبط"
          subtitle={condition}
          testID="medication-card-condition"
        />
      ) : null}

      {registeredDate ? (
        <MedicationDetailBox
          icon="Calendar"
          title="تاریخ ثبت"
          subtitle={registeredDate}
          testID="medication-card-registered"
        />
      ) : null}

      {medication.intake_advice ? (
        <MedicationDetailBox
          icon="Info"
          title="توصیٔ مصرف"
          subtitle={medication.intake_advice}
          testID="medication-card-intake-advice"
        />
      ) : null}

      {/* Box: Device management */}
      <MedicationDetailBox
        icon="CloudUpload"
        title="مدیریت دارو روی این دستگاه"
        subtitle={
          "با فعال‌سازی، اطلاعات دارو، موجودی، برنامهٔ مصرف و تنظیمات یادآور این دارو روی همین دستگاه در دسترس و قابل ویرایش می‌شود و بدون اتصال هم کار می‌کند."
        }
        badgeText={
          medication.critical_reminder_enabled
            ? "یادآوری حیاتی: روشن"
            : undefined
        }
        testID="medication-card-device-management"
      />

      {/* Bottom text buttons — stacked vertically, centered */}
      <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.md }}>
        <Button
          title="فعال‌کردن مدیریت این دارو"
          variant="ghost"
          onPress={() => void adoptOnThisDevice()}
          loading={adoptBusy}
          disabled={adoptBusy || !medication.is_active}
          fullWidth={false}
        />
        {!medication.is_active ? (
          <View style={{ alignItems: "center", marginTop: theme.spacing.xs }}>
            <AppText
              variant="bodySm"
              color="secondary"
              style={{ textAlign: "center" }}
            >
              این دارو غیرفعال است و مدیریت آن روی دستگاه فعال نمی‌شود.
            </AppText>
          </View>
        ) : null}
        {adoptMessage ? (
          <View style={{ alignItems: "center", marginTop: theme.spacing.xs }}>
            <AppText
              variant="bodySm"
              color="error"
              style={{ textAlign: "center" }}
            >
              {adoptMessage}
            </AppText>
          </View>
        ) : null}
        <View style={{ alignItems: "center", marginTop: theme.spacing.xs }}>
          <AppText
            variant="bodySm"
            color="error"
            style={{ textAlign: "center" }}
            onPress={deleteServer}
          >
            حذف دارو
          </AppText>
        </View>
      </View>
    </DetailShell>
  );
}

function DetailShell({
  theme,
  children,
}: {
  theme: AppTheme;
  children: React.ReactNode;
}) {
  const navigation =
    useNavigation<NativeStackNavigationProp<TreatmentStackParamList>>();
  const route = useRoute<TreatmentItemDetailRouteProp>();
  const sectionId = route.params?.sectionId;
  const title = sectionId ? DETAIL_TITLES[sectionId] : "جزئیات";

  // Hide bottom tab navigation on detail page
  useLayoutEffect(() => {
    const parent = navigation.getParent?.();
    parent?.setOptions?.({
      tabBarStyle: { display: "none" },
    });
    return () => {
      parent?.setOptions?.({
        tabBarStyle: undefined,
      });
    };
  }, [navigation]);

  return (
    <Screen contentPadding={0} keyboardAvoiding={false}>
      <ScrollView
        style={{
          flex: 1,
          backgroundColor: theme.colors.background.primary,
          direction: "rtl",
        }}
        contentContainerStyle={{
          paddingHorizontal: theme.spacing[16],
          paddingTop: theme.spacing.md,
          paddingBottom: theme.spacing[32],
        }}
        showsVerticalScrollIndicator={false}
      >
        <MedicationSelectionHeader
          title={title}
          onBack={() => navigation.goBack()}
        />
        {children}
      </ScrollView>
    </Screen>
  );
}
