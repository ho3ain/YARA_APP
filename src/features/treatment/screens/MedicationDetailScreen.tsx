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
 * Treatment item detail — TRUTHFUL rendering (PD-01/PD-02 resolution).
 *
 * Only medication has a read model (`GET /medication/my`), so this screen
 * shows exactly the fields the backend actually returns: identity, active
 * status, linked condition, and registration date.
 *
 * Local-first exception: a wizard-created reminder has a durable local
 * record on this device. When this route targets that record, its real local
 * schedule, next doses and sync lifecycle are shown with working controls.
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
  const canGoBack =
    typeof navigation.canGoBack === "function"
      ? navigation.canGoBack()
      : true;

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

  useLayoutEffect(() => {
    const parent = navigation.getParent();

    parent?.setOptions({
      tabBarStyle: {
        display: "none",
      },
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

    const editLocal = () => {
      loadDraftForLocalReminder(localRecord.localId, localRecord.draft);
      navigation.navigate(Routes.Reminder.Frequency);
    };

    const retryLocal = async () => {
      setLocalActionBusy(true);
      try {
        await syncLocalMedicationReminder(localRecord.localId, undefined, {
          force: true,
        });
        await refetch();
      } finally {
        setLocalActionBusy(false);
      }
    };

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

    const canEdit =
      localRecord.activeState === "active" &&
      localRecord.syncState !== "conflict";
    const showRetry =
      (hasPendingServerWork(localRecord) ||
        hasPendingManagementWork(localRecord)) &&
      localRecord.syncState !== "conflict";

    return (
      <DetailShell theme={theme}>
        {/* Box 1: Medicine name + recipient badge + add intake advice */}
        <Card
          variant="default"
          padding="md"
          style={{
            marginBottom: theme.spacing.sm,
            borderWidth: theme.borders.thin,
            borderColor: theme.colors.border.secondary,
          }}
        >
          <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md }}>
            <AppText variant="headingMd" weight="semibold" color="primary" style={{ flex: 1, textAlign: "right" }}>
              {localRecord.medicationName || "داروی نامشخص"}
            </AppText>
            <View
              style={{
                backgroundColor: theme.colors.action.primaryFaint,
                borderRadius: theme.radius.md,
                paddingHorizontal: theme.spacing.sm,
                paddingVertical: theme.spacing.xs,
              }}
            >
              <AppText variant="captionMd" color={theme.colors.action.primary} style={{ textAlign: "center" }}>
                {localRecord.isSelfRecipient ? "برای خود شما" : `برای ${localRecord.recipientName}`}
              </AppText>
            </View>
          </View>
          <View style={{ marginTop: theme.spacing.sm, flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.sm }}>
            <AppIcon name="Plus" size={theme.icons.sm} color={theme.colors.action.primary} />
            <AppText variant="bodySm" color={theme.colors.action.primary} style={{ textAlign: "right" }}>
              افزودن توصیٔ مصرف
            </AppText>
          </View>
        </Card>

        {/* Box 2: Inventory */}
        <Card
          variant="default"
          padding="md"
          style={{
            marginBottom: theme.spacing.sm,
            borderWidth: theme.borders.thin,
            borderColor: theme.colors.border.secondary,
          }}
        >
          <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md }}>
            <AppText variant="headingMd" weight="semibold" color="primary" style={{ flex: 1, textAlign: "right" }}>
              موجودی
            </AppText>
            <AppIcon name="Package" size={theme.icons.md} color={theme.colors.action.primary} />
          </View>
          <AppText variant="bodyMd" color="secondary" style={{ textAlign: "right", marginTop: theme.spacing.sm }}>
            {inventoryText}
          </AppText>
        </Card>

        {/* Box 3: Medication schedule */}
        <Card
          variant="default"
          padding="md"
          style={{
            marginBottom: theme.spacing.sm,
            borderWidth: theme.borders.thin,
            borderColor: theme.colors.border.secondary,
          }}
        >
          <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md }}>
            <AppText variant="headingMd" weight="semibold" color="primary" style={{ flex: 1, textAlign: "right" }}>
              برنامهٔ مصرف
            </AppText>
            <AppIcon name="Calendar" size={theme.icons.md} color={theme.colors.action.primary} />
          </View>
          <AppText variant="bodyMd" color="secondary" style={{ textAlign: "right", marginTop: theme.spacing.sm }}>
            {timesText}
          </AppText>
          <AppText variant="captionMd" color="tertiary" style={{ textAlign: "right", marginTop: theme.spacing.xs }}>
            پایان: {endDateText}
          </AppText>
        </Card>

        {/* Box 4: Reminder settings */}
        <Card
          variant="default"
          padding="md"
          style={{
            marginBottom: theme.spacing.sm,
            borderWidth: theme.borders.thin,
            borderColor: theme.colors.border.secondary,
          }}
        >
          <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md }}>
            <AppText variant="headingMd" weight="semibold" color="primary" style={{ flex: 1, textAlign: "right" }}>
              تنظیمات یادآور
            </AppText>
            <AppIcon name="Bell" size={theme.icons.md} color={theme.colors.action.primary} />
          </View>
          <AppText variant="bodyMd" color={isCriticalReminderOn ? "success" : "secondary"} style={{ textAlign: "right", marginTop: theme.spacing.sm }}>
            {isCriticalReminderOn ? "یادآوری حیاتی: روشن" : "یادآوری حیاتی: خاموش"}
          </AppText>
        </Card>

        <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.md }}>
          {localRecord.activeState === "active" ? (
            <Button
              title="توقف یادآور"
              variant="outline"
              onPress={cancelLocal}
              disabled={localActionBusy}
              fullWidth
            />
          ) : null}
          <Button
            title="حذف دارو"
            variant="destructive"
            onPress={cancelLocal}
            disabled={localActionBusy}
            fullWidth
          />
        </View>

        {showRetry ? (
          <Button
            title="تلاش دوباره برای همگام‌سازی"
            variant="outline"
            onPress={() => void retryLocal()}
            loading={localActionBusy}
            fullWidth
          />
        ) : null}
        {localRecord.syncState === "conflict" ? (
          <AppText variant="bodySm" color="error">
            برنامهٔ دارو روی سرور تغییر کرده است. برای جلوگیری از بازنویسی
            ناخواسته، همگام‌سازی این برنامه متوقف شده و نیازمند بررسی است.
          </AppText>
        ) : null}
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
      <Card
        variant="default"
        padding="md"
        style={{
          marginBottom: theme.spacing.sm,
          borderWidth: theme.borders.thin,
          borderColor: theme.colors.border.secondary,
        }}
      >
        <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md }}>
          <AppText variant="headingMd" weight="semibold" color="primary" style={{ flex: 1, textAlign: "right" }}>
            {displayName}
          </AppText>
          {medication.medication?.generic_name ? (
            <View
              style={{
                backgroundColor: theme.colors.action.primaryFaint,
                borderRadius: theme.radius.md,
                paddingHorizontal: theme.spacing.sm,
                paddingVertical: theme.spacing.xs,
              }}
            >
              <AppText variant="captionMd" color={theme.colors.action.primary} style={{ textAlign: "center" }}>
                {medication.medication.generic_name}
              </AppText>
            </View>
          ) : null}
        </View>
        {medication.medication ? null : (
          <View style={{ marginTop: theme.spacing.sm, flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.sm }}>
            <AppIcon name="Plus" size={theme.icons.sm} color={theme.colors.action.primary} />
            <AppText variant="bodySm" color={theme.colors.action.primary} style={{ textAlign: "right" }}>
              داروی دلخواه شما
            </AppText>
          </View>
        )}
      </Card>

      <Card
        variant="default"
        padding="md"
        style={{
          marginBottom: theme.spacing.sm,
          borderWidth: theme.borders.thin,
          borderColor: theme.colors.border.secondary,
        }}
      >
        <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md }}>
          <AppText variant="headingMd" weight="semibold" color="primary" style={{ flex: 1, textAlign: "right" }}>
            وضعیت
          </AppText>
        </View>
        <AppText variant="bodyMd" color={medication.is_active ? "success" : "secondary"} style={{ textAlign: "right", marginTop: theme.spacing.sm }}>
          {medication.is_active ? "فعال" : "غیرفعال"}
        </AppText>
        <AppText variant="captionMd" color="tertiary" style={{ textAlign: "right", marginTop: theme.spacing.xs }}>
          {medication.is_active ? "این دارو در برنامه درمان شما فعال است." : "این دارو در فهرست شما غیرفعال است."}
        </AppText>
      </Card>

      {condition ? (
        <Card
          variant="default"
          padding="md"
          style={{
            marginBottom: theme.spacing.sm,
            borderWidth: theme.borders.thin,
            borderColor: theme.colors.border.secondary,
          }}
        >
          <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md }}>
            <AppText variant="headingMd" weight="semibold" color="primary" style={{ flex: 1, textAlign: "right" }}>
              بیماری یا شرایط مرتبط
            </AppText>
          </View>
          <AppText variant="bodyMd" color="secondary" style={{ textAlign: "right", marginTop: theme.spacing.sm }}>
            {condition}
          </AppText>
        </Card>
      ) : null}

      {registeredDate ? (
        <Card
          variant="default"
          padding="md"
          style={{
            marginBottom: theme.spacing.sm,
            borderWidth: theme.borders.thin,
            borderColor: theme.colors.border.secondary,
          }}
        >
          <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md }}>
            <AppText variant="headingMd" weight="semibold" color="primary" style={{ flex: 1, textAlign: "right" }}>
              تاریخ ثبت
            </AppText>
          </View>
          <AppText variant="bodyMd" color="secondary" style={{ textAlign: "right", marginTop: theme.spacing.sm }}>
            {registeredDate}
          </AppText>
        </Card>
      ) : null}

      {medication.intake_advice ? (
        <Card
          variant="default"
          padding="md"
          style={{
            marginBottom: theme.spacing.sm,
            borderWidth: theme.borders.thin,
            borderColor: theme.colors.border.secondary,
          }}
        >
          <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md }}>
            <AppText variant="headingMd" weight="semibold" color="primary" style={{ flex: 1, textAlign: "right" }}>
              توصیهٔ مصرف
            </AppText>
          </View>
          <AppText variant="bodyMd" color="secondary" style={{ textAlign: "right", marginTop: theme.spacing.sm }}>
            {medication.intake_advice}
          </AppText>
        </Card>
      ) : null}

      <Card
        variant="default"
        padding="md"
        style={{
          marginBottom: theme.spacing.sm,
          borderWidth: theme.borders.thin,
          borderColor: theme.colors.border.secondary,
        }}
      >
        <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md }}>
          <AppText variant="headingMd" weight="semibold" color="primary" style={{ flex: 1, textAlign: "right" }}>
            مدیریت دارو روی این دستگاه
          </AppText>
        </View>
        <AppText variant="bodyMd" color="secondary" style={{ textAlign: "right", marginTop: theme.spacing.sm }}>
          با فعال‌سازی، اطلاعات دارو، موجودی، برنامهٔ مصرف و تنظیمات یادآور این دارو روی همین دستگاه در دسترس و قابل ویرایش می‌شود و بدون اتصال هم کار می‌کند.
        </AppText>
      </Card>

      <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.md }}>
        <Button
          title="فعال‌کردن مدیریت این دارو"
          onPress={() => void adoptOnThisDevice()}
          loading={adoptBusy}
          disabled={adoptBusy || !medication.is_active}
          fullWidth
        />
        {!medication.is_active ? (
          <AppText variant="bodySm" color="secondary">
            این دارو غیرفعال است و مدیریت آن روی دستگاه فعال نمی‌شود.
          </AppText>
        ) : null}
        {adoptMessage ? (
          <AppText variant="bodySm" color="error">
            {adoptMessage}
          </AppText>
        ) : null}
      </View>
    </DetailShell>
  );
}
