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
import { doseString } from "@/src/features/reminder/engine/medicationPlanMapper";
import { nextLocalMedicationOccurrences } from "@/src/features/reminder/engine/localMedicationOccurrences";
import { localScheduleSummary } from "@/src/features/reminder/local/localMedicationReminderLabels";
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
 * status, linked condition, and registration date. The previous version
 * rendered one hardcoded story (a specific drug, a specific stock count, a
 * specific schedule, active reminders) for every item of every section —
 * fabricated clinical content. Those fabricated boxes are gone until real
 * read endpoints exist, and so are the pause/delete buttons: the backend has
 * no such endpoints yet, and a visible control that does nothing is a defect
 * (Target-State §6.5 TS-TREATMENT-TRUTH-001/002, UX-001/UX-003/UX-032).
 *
 * Local-first exception: a wizard-created reminder has a durable local
 * record on this device. When this route targets that record (directly or
 * through its reconciled server PatientMedication id), its real local
 * schedule, next doses and sync lifecycle are shown with working
 * edit/retry/cancel controls — including before any server sync.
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

type DetailBox = {
  icon: React.ComponentProps<typeof AppIcon>["name"];
  title: string;
  badgeText?: string;
  description?: string;
  /** When set, the box is one of the four management hub cards. */
  onPress?: () => void;
  disabled?: boolean;
  testID?: string;
};

function TreatmentDetailBox({
  icon,
  title,
  badgeText,
  description,
  onPress,
  disabled,
  testID,
}: DetailBox) {
  const theme = useAppTheme();

  return (
    <Card
      variant="default"
      padding="none"
      interactive={Boolean(onPress)}
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      accessibilityLabel={onPress ? title : undefined}
      style={{
        marginBottom: 10,
        overflow: "hidden",
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingVertical: theme.spacing.md,
          paddingHorizontal: theme.spacing.md,
          minHeight: 82,
        }}
      >
        <View
          style={{
            width: "15%",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: theme.radius.lg,
              backgroundColor: theme.colors.background.secondary,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <AppIcon
              name={icon}
              size={21}
              color={theme.colors.action.primary}
            />
          </View>
        </View>

        <View
          style={{
            width: "80%",
            alignItems: "flex-start",
            justifyContent: "center",
          }}
        >
          <AppText
            variant="headingMd"
            color="primary"
            style={{
              width: "100%",
              textAlign: "left",
              writingDirection: "rtl",
              paddingEnd: 9,
            }}
          >
            {title}
          </AppText>

          {badgeText ? (
            <View
              style={{
                alignSelf: "flex-start",
                paddingHorizontal: 9,
                paddingVertical: theme.spacing.xs,
                borderRadius: theme.radius.md,
                backgroundColor: theme.colors.background.secondary,
              }}
            >
              <AppText
                variant="captionMd"
                color="secondary"
                style={{
                  textAlign: "left",
                  writingDirection: "rtl",
                }}
              >
                {badgeText}
              </AppText>
            </View>
          ) : null}

          {description ? (
            <AppText
              variant="captionMd"
              color="secondary"
              style={{
                width: "100%",
                marginTop: 0,
                marginHorizontal: 9,
                textAlign: "left",
                writingDirection: "rtl",
                lineHeight: 20,
              }}
            >
              {description}
            </AppText>
          ) : null}
        </View>

        {onPress ? (
          <View
            style={{
              width: "5%",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <AppIcon
              name="ChevronLeft"
              size={18}
              color={theme.colors.text.secondary}
            />
          </View>
        ) : null}
      </View>
    </Card>
  );
}

/** Truthful condition label — only rendered when we actually have one. */
function conditionBadge(
  state: "CATALOG" | "PREFER_NOT_TO_SAY" | "OTHER",
  conditionName: string | null | undefined,
  conditionCustom: string | null | undefined,
): string | null {
  if (state === "CATALOG" && conditionName) return conditionName;
  if (state === "OTHER" && conditionCustom) return conditionCustom;
  if (state === "PREFER_NOT_TO_SAY") return "ترجیح داده نشده بیان شود";
  return null;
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
    // The server list is only a read model for a server medication route.
    // Non-medication sections have no such model, a `local:` route is fully
    // answered by the durable device record, and once a server id has been
    // matched to that record the local hub below is authoritative. The
    // returned refetch remains available for explicit post-sync refreshes.
    enabled:
      sectionId === "medication" &&
      !itemId.startsWith("local:") &&
      !localRecord,
  });

  const medication =
    sectionId === "medication"
      ? medications?.find((pm) => pm.patient_medication_id === itemId)
      : undefined;

  // A clean synced record re-reads server truth when its detail opens
  // (e.g. inventory consumption recorded on another path). Pending local
  // work is never overwritten — the refresh helper itself enforces that.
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

  // Sections without a read model never have list items anymore, so this
  // route is medication-only in practice — but if it is ever reached for
  // another section, say so honestly instead of rendering a generic story.
  if (sectionId !== "medication") {
        const inventoryCount = management.inventory?.remainingCount;
    const inventoryUnit = "واحد";
    const inventoryText = inventoryCount != null
      ? \`${toPersianDigits(inventoryCount)} ${inventoryUnit} باقی‌مانده\`
      : "موجودی مشخص نشده است";

    const timesText =
      localRecord.draft.times.length > 0
        ? [...localRecord.draft.times].sort().join("، ")
        : "بدون برنامه";

    const endDateText = localRecord.draft.endDate
      ? formatJalaliDayFa(localRecord.draft.endDate) ?? localRecord.draft.endDate
      : "بدون تاریخ پایان";

    const isCriticalReminderOn = management.criticalReminderEnabled;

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
                {localRecord.isSelfRecipient ? "برای خود شما" : \`برای ${localRecord.recipientName}\`}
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
      </DetailShell>
    );
  }    );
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
  const condition = conditionBadge(
    medication.condition_state,
    medication.condition?.name,
    medication.condition_custom,
  );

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
      // adopted / already_adopted: the durable local record now matches this
      // PatientMedication, so the management hub renders on the next pass.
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
      <TreatmentDetailBox
        icon="Pill"
        title={displayName}
        badgeText={medication.medication?.generic_name || undefined}
        description={medication.medication ? undefined : "داروی دلخواه شما"}
      />

      <TreatmentDetailBox
        icon={medication.is_active ? "CircleCheck" : "Info"}
        title="وضعیت"
        badgeText={medication.is_active ? "فعال" : "غیرفعال"}
        description={
          medication.is_active
            ? "این دارو در برنامه درمان شما فعال است."
            : "این دارو در فهرست شما غیرفعال است."
        }
      />

      {condition ? (
        <TreatmentDetailBox
          icon="Info"
          title="بیماری یا شرایط مرتبط"
          badgeText={condition}
        />
      ) : null}

      {registeredDate ? (
        <TreatmentDetailBox
          icon="Calendar"
          title="تاریخ ثبت"
          badgeText={registeredDate}
        />
      ) : null}

      {medication.intake_advice ? (
        <TreatmentDetailBox
          icon="Info"
          title="توصیهٔ مصرف"
          description={medication.intake_advice}
        />
      ) : null}

      <TreatmentDetailBox
        icon="CloudUpload"
        title="مدیریت دارو روی این دستگاه"
        badgeText={
          medication.critical_reminder_enabled
            ? "یادآوری حیاتی: روشن"
            : undefined
        }
        description="با فعال‌سازی، اطلاعات دارو، موجودی، برنامهٔ مصرف و تنظیمات یادآور این دارو روی همین دستگاه در دسترس و قابل ویرایش می‌شود و بدون اتصال هم کار می‌کند."
      />
      <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.sm }}>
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
