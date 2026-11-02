import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { Spinner } from "@/src/components/ui/Spinner";
import { useNavigation, useRoute } from "@react-navigation/native";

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

import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { useAccountStore } from "@/src/app/state/accountStore";
import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import type { TreatmentSectionId } from "../types/treatment.types";
import { usePatientMedications } from "../hooks/useMedications";
import { useAuthStore } from "@/src/app/state/authStore";
import { toPersianDigits } from "@/src/utils/digits";
import {
  adoptServerMedication,
  refreshLocalMedicationFromServer,
} from "@/src/features/reminder/local/localMedicationAdoption";
import {
  getLocalMedicationManagement,
  hasPendingManagementWork,
} from "@/src/features/reminder/local/localMedicationManagement";
import { reconcileLocalMedicationNotifications } from "@/src/features/reminder/local/localMedicationNotifications";
import { syncLocalMedicationReminder } from "@/src/features/reminder/local/localMedicationReminderSync";
import {
  hasPendingServerWork,
  type LocalMedicationReminderRecord,
} from "@/src/features/reminder/local/localMedicationReminder.types";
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

/**
 * DetailBox — 12-column grid.
 *   - Icon column: width 25% (3/12), centered vertically + horizontally.
 *   - Text column: width 75% (9/12), right-aligned, stacked vertically with gap.
 */
function DetailBox({
  icon,
  title,
  subtitle,
  badgeText,
  onPress,
  testID,
  box1Recipient,
  box1IntakeAdvice,
}: {
  icon: React.ComponentProps<typeof AppIcon>["name"];
  title: string;
  subtitle?: string;
  badgeText?: string;
  onPress?: () => void;
  testID?: string;
  /** Box 1 only: recipient line with distinct background. */
  box1Recipient?: string;
  /** Box 1 only: intake advice line. */
  box1IntakeAdvice?: string;
}) {
  const theme = useAppTheme();

  // Pre-compute which secondary line to show (avoid complex ternary in JSX)
  const showRecipient = !!box1Recipient;
  const showBadge = !!badgeText && !showRecipient;
  const showIntake = !!box1IntakeAdvice;
  const showSubtitle = !!subtitle && !showIntake;

  return (
    <Card
      variant="default"
      padding="md"
      interactive={Boolean(onPress)}
      onPress={onPress}
      testID={testID}
      style={{
        marginBottom: theme.spacing.sm,
        borderWidth: theme.borders.thin,
        borderColor: theme.colors.border.secondary,
      }}
      accessibilityLabel={onPress ? title : undefined}
    >
      {/* 12-column grid row */}
      <View
        style={{
          flexDirection: "row-reverse",
          alignItems: "center",
          gap: theme.spacing.md,
        }}
      >
        {/* Icon column — 3/12 width, centered */}
        <View
          style={{
            width: "25%",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <AppIcon
            name={icon}
            size={theme.icons.md}
            color={theme.colors.action.primary}
          />
        </View>

        {/* Text column — 9/12 width, right-aligned, stacked */}
        <View style={{ width: "75%", alignItems: "flex-start", gap: theme.spacing.xs }}>
          {/* Line 1: Title */}
          <AppText
            variant="bodyMd"
            weight="semibold"
            color="primary"
            style={{ textAlign: "right" }}
          >
            {title}
          </AppText>

          {showRecipient ? (
            <View
              style={{
                backgroundColor: theme.colors.action.primaryFaint,
                borderRadius: theme.radius.md,
                paddingHorizontal: theme.spacing.sm,
                paddingVertical: theme.spacing.xs,
                alignSelf: "flex-start",
              }}
            >
              <AppText
                variant="captionSm"
                color={theme.colors.action.primary}
                style={{ textAlign: "center" }}
              >
                {box1Recipient}
              </AppText>
            </View>
          ) : null}

          {showBadge ? (
            <View
              style={{
                backgroundColor: theme.colors.action.primaryFaint,
                borderRadius: theme.radius.md,
                paddingHorizontal: theme.spacing.sm,
                paddingVertical: theme.spacing.xs,
                alignSelf: "flex-start",
              }}
            >
              <AppText
                variant="captionSm"
                color={theme.colors.action.primary}
                style={{ textAlign: "center" }}
              >
                {badgeText}
              </AppText>
            </View>
          ) : null}

          {showIntake ? (
            <AppText
              variant="bodySm"
              color="secondary"
              style={{ textAlign: "right" }}
            >
              {box1IntakeAdvice}
            </AppText>
          ) : showSubtitle ? (
            <AppText
              variant="bodySm"
              color="secondary"
              style={{ textAlign: "right" }}
            >
              {subtitle}
            </AppText>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

export function MedicationDetailScreen() {
  const theme = useAppTheme();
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
    const parent = navigation.getParent();
    parent?.setOptions({
      tabBarStyle: { display: "none" },
    });
    return () => {
      parent?.setOptions({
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

    const cancelLocal = () => {
      Alert.alert(
        "لغو یادآور",
        "این یادآور روی این دستگاه متوقف می‌شود و اعلان‌های آیندهٔ آن حذف می‌شوند. ادامه می‌دهید؟",
        [
          { text: "انصراف", style: "cancel" },
          {
            text: "لغو یادآور",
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
                    await syncLocalMedicationReminder(
                      localRecord.localId,
                      undefined,
                      { force: true },
                    );
                  }
                  await refetch();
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
        <DetailBox
          icon="Pill"
          title={localRecord.medicationName || "داروی نامشخص"}
          box1Recipient={
            localRecord.isSelfRecipient
              ? "برای خود شما"
              : `برای ${localRecord.recipientName}`
          }
          box1IntakeAdvice={
            management.intakeAdvice ?? "توصیه مصرف اضافه کنید"
          }
          testID="medication-card-name"
        />

        {/* Box 2: Inventory */}
        <DetailBox
          icon="Package"
          title="موجودی"
          subtitle={inventoryText}
          testID="medication-card-inventory"
        />

        {/* Box 3: Medication schedule */}
        <DetailBox
          icon="Calendar"
          title="برنامهٔ مصرف"
          subtitle={timesText}
          badgeText={`پایان: ${endDateText}`}
          testID="medication-card-schedule"
        />

        {/* Box 4: Reminder settings */}
        <DetailBox
          icon="Bell"
          title="تنظیمات یادآور"
          subtitle={
            isCriticalReminderOn ? "یادآوری حیاتی: روشن" : "یادآوری حیاتی: خاموش"
          }
          testID="medication-card-reminder-settings"
        />

        {/* Bottom text buttons — stacked vertically, centered */}
        <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.md }}>
          {localRecord.activeState === "active" ? (
            <Button
              title="توقف یادآوری"
              variant="ghost"
              onPress={cancelLocal}
              disabled={localActionBusy}
              fullWidth={false}
            />
          ) : null}
          <View style={{ alignItems: "center", marginTop: theme.spacing.xs }}>
            <AppText
              variant="bodySm"
              color="error"
              style={{ textAlign: "center" }}
              onPress={cancelLocal}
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

  const adoptOnThisDevice = async () => {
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
      }
    } catch {
      setAdoptMessage(
        "دریافت برنامهٔ دارو از سرور انجام نشد؛ اتصال را بررسی و دوباره تلاش کنید. چیزی روی دستگاه ذخیره نشده است.",
      );
    } finally {
      setAdoptBusy(false);
    }
  };

  return (
    <DetailShell theme={theme}>
      {/* Box 1: Medicine name */}
      <DetailBox
        icon="Pill"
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
      />

      {/* Box 2: Status */}
      <DetailBox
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
        <DetailBox
          icon="Info"
          title="بیماری یا شرایط مرتبط"
          subtitle={condition}
          testID="medication-card-condition"
        />
      ) : null}

      {registeredDate ? (
        <DetailBox
          icon="Calendar"
          title="تاریخ ثبت"
          subtitle={registeredDate}
          testID="medication-card-registered"
        />
      ) : null}

      {medication.intake_advice ? (
        <DetailBox
          icon="Info"
          title="توصیٔ مصرف"
          subtitle={medication.intake_advice}
          testID="medication-card-intake-advice"
        />
      ) : null}

      {/* Box: Device management */}
      <DetailBox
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
    const parent = navigation.getParent();
    parent?.setOptions({
      tabBarStyle: { display: "none" },
    });
    return () => {
      parent?.setOptions({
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
