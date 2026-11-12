import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import Toast from "react-native-toast-message";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { StaleIndicator } from "@/src/components/feedback/StaleIndicator";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { useNetInfo } from "@react-native-community/netinfo";
import {
  progressErrorMessage,
  type ProgressTimeRange,
} from "@/src/lib/api/endpoints/progress";
import { Routes } from "@/src/navigation";
import type { ProgressStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { useChartDirection } from "../hooks/useChartDirection";
import {
  usePatchProgressSection,
  useProgressDashboard,
  useProgressPersons,
  useProgressSubject,
  useSetProgressViewMode,
} from "../hooks/useProgress";
import { PersonPickerSheet } from "../components/PersonPickerSheet";
import { PersonSelectorBar } from "../components/PersonSelectorBar";
import { ProgressChartGrid } from "../components/charts/ProgressChartGrid";
import { ProgressExportOptionsSheet } from "../components/ProgressExportOptionsSheet";
import { ProgressListView } from "../components/list/ProgressListView";
import { ProgressModeSwitch } from "../components/ProgressModeSwitch";
import { ProgressScreenHeader } from "../components/ProgressScreenHeader";
import { ProgressTabs } from "../components/ProgressTabs";
import { progressTabLabel } from "../components/progressTabLabels";
import { useProgressStore } from "../state/progressStore";

type Nav = NativeStackNavigationProp<ProgressStackParamList, "Progress.Home">;

/**
 * Progress — the health dashboard.
 *
 * One request per (person, tab) carries everything: day groups for the list,
 * described charts for the card grid, the saved layout (hidden cards, per-card
 * windows) and the months available for export. The screen owns no
 * interpretation of its own — it renders the read model, mirrors the axis in RTL
 * and pushes layout changes back through the same view-config API the PDF export
 * reads, so the emailed report always matches this screen.
 */
export function ProgressScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation<Nav>();
  const direction = useChartDirection();
  const { isConnected } = useNetInfo();

  const patientId = useProgressStore((state) => state.patientId);
  const tab = useProgressStore((state) => state.tab);
  const localMode = useProgressStore((state) => state.mode);
  const setPatient = useProgressStore((state) => state.setPatient);
  const setTab = useProgressStore((state) => state.setTab);
  const setMode = useProgressStore((state) => state.setMode);

  // Reached from the Profile hub, Progress is a full-screen flow, so the header
  // owes the user a way out. The parent is the root stack: its index says whether
  // something is underneath this flow (pushed from Profile) or not (Progress
  // mounted as a root of its own) — and only then is a back control rendered.
  const canReturnToCaller = (navigation.getParent()?.getState()?.index ?? 0) > 0;
  const handleBack = useCallback(() => {
    navigation.getParent()?.goBack();
  }, [navigation]);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [exportSheetOpen, setExportSheetOpen] = useState(false);
  const [openMenuSection, setOpenMenuSection] = useState<string | null>(null);

  const persons = useProgressPersons();
  const { person, patientId: resolvedPatientId } = useProgressSubject(
    persons.data,
    patientId,
  );

  // Persons is the discovery read. Until it has actually returned a
  // subject, `resolvedPatientId === null` would make the aggregate perform a
  // second implicit-self resolution and duplicate the same no-subject 404.
  const dashboard = useProgressDashboard({
    patientId: resolvedPatientId,
    tab,
    enabled: Boolean(person),
  });
  const patchSection = usePatchProgressSection(resolvedPatientId);
  const saveMode = useSetProgressViewMode(resolvedPatientId);

  // The aggregate subject is the permission authority for the dashboard.
  // Persons may describe a broader discovery scope, so do not let its tabs
  // become tappable during the short interval before the first aggregate
  // response arrives.
  const subjectPermissionsPending =
    !dashboard.data && (persons.isLoading || dashboard.isLoading);
  const permittedTabs = useMemo(
    () =>
      dashboard.data?.subject?.permitted_tabs ??
      (subjectPermissionsPending ? [] : person?.permitted_tabs ?? []),
    [
      dashboard.data?.subject?.permitted_tabs,
      person?.permitted_tabs,
      subjectPermissionsPending,
    ],
  );

  const mode = localMode ?? dashboard.data?.view?.view_mode ?? "list";
  const hiddenCount = dashboard.data?.view?.hidden_sections?.length ?? 0;

  const handleModeChange = useCallback(
    (next: "list" | "charts") => {
      if (next === mode) return;
      setMode(next);
      saveMode.mutate(next, {
        onError: (error) => {
          setMode(mode);
          Toast.show({
            type: "error",
            text1: "ذخیرهٔ نمایش ذخیره نشد",
            text2: progressErrorMessage(error, "اتصال خود را بررسی کنید."),
          });
        },
      });
    },
    [mode, saveMode, setMode],
  );

  const handleHideCard = useCallback(
    (sectionId: string) => {
      patchSection.mutate(
        { sectionId, hidden: true },
        {
          onSuccess: () =>
            Toast.show({
              type: "info",
              text1: "کارت پنهان شد",
              text2: "از «شخصی‌سازی نمایش» می‌توانید دوباره نمایشش دهید.",
            }),
          onError: (error) =>
            Toast.show({ type: "error", text1: "پنهان‌کردن ناموفق بود", text2: progressErrorMessage(error) }),
        },
      );
    },
    [patchSection],
  );

  const handleRangeChange = useCallback(
    (sectionId: string, range: ProgressTimeRange, window?: { from: string; to: string }) => {
      patchSection.mutate(
        { sectionId, range, from: window?.from ?? null, to: window?.to ?? null },
        {
          onError: (error) =>
            Toast.show({
              type: "error",
              text1: "تغییر بازهٔ زمانی ذخیره نشد",
              text2: progressErrorMessage(error),
            }),
        },
      );
    },
    [patchSection],
  );

  const content = useMemo(() => {
    if ((persons.isLoading || dashboard.isLoading) && !dashboard.data) {
      return (
        <View style={styles.flex}>
          <ProgressSkeletonList theme={theme} />
        </View>
      );
    }

    if (dashboard.error && !dashboard.data) {
      return (
        <ErrorState
          message={
            isConnected === false
              ? "برای دیدن پیشرفت سلامت به اتصال اینترنت نیاز است."
              : progressErrorMessage(dashboard.error, "دریافت اطلاعات پیشرفت ناموفق بود.")
          }
          onRetry={() => void dashboard.refetch()}
          retryLabel="تلاش دوباره"
        />
      );
    }

    if (mode === "charts") {
      return (
        <ProgressChartGrid
          cards={dashboard.cards}
          tab={tab}
          direction={direction}
          hiddenCount={hiddenCount}
          patchPending={patchSection.isPending}
          onOpenCustomize={() => navigation.navigate(Routes.Progress.Customize)}
          onRequestHide={handleHideCard}
          onRequestRangeChange={handleRangeChange}
          openMenuSection={openMenuSection}
          setOpenMenuSection={setOpenMenuSection}
          onRetry={() => void dashboard.refetch()}
        />
      );
    }

    const days = dashboard.data?.tabs?.[tab]?.days ?? [];
    if (!days.length) {
      return (
        <EmptyState
          title={`در ${progressTabLabel(tab)} داده‌ای ثبت نشده است`}
          message="با انتخاب بازهٔ زمانی بلندتر در کارت‌ها، یا ثبت داده‌های تازه، اینجا پر می‌شود."
          illustration="noData"
        />
      );
    }

    return (
      <ProgressListView days={days} totalEvents={dashboard.totalEvents} />
    );
  }, [
    dashboard,
    direction,
    handleHideCard,
    handleRangeChange,
    hiddenCount,
    isConnected,
    mode,
    navigation,
    openMenuSection,
    patchSection.isPending,
    persons.isLoading,
    styles.flex,
    tab,
    theme,
  ]);

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background.primary }]}>
      <ProgressScreenHeader
        person={person}
        range={dashboard.data?.range}
        onOpenPersons={() => setPickerOpen(true)}
        onExport={() => setExportSheetOpen(true)}
        onViewOnline={() => navigation.navigate(Routes.Progress.OnlineView)}
        onBack={canReturnToCaller ? handleBack : undefined}
      />

      <ProgressTabs
        active={tab}
        permitted={permittedTabs}
        counts={dashboard.data ? { [tab]: dashboard.totalEvents } : undefined}
        onChange={setTab}
      />

      <ProgressModeSwitch mode={mode} onChange={handleModeChange} saving={saveMode.isPending} />

      {/* §29/A — cached data being revalidated: keep the content, say it is refreshing. */}
      {dashboard.isFetching && !dashboard.isLoading ? <StaleIndicator /> : null}

      {isConnected === false ? (
        <View style={[styles.offline, { backgroundColor: theme.colors.status.warningSoft }]}>
          <AppIcon name="WifiOff" size={theme.icons.sm} color={theme.colors.status.warning} />
          <AppText variant="captionMd" color="secondary" style={{ flex: 1 }}>
            بدون اینترنت؛ آخرین دادهٔ دریافتی نمایش داده می‌شود.
          </AppText>
        </View>
      ) : null}

      <View style={styles.flex}>{content}</View>

      <View style={[styles.footer, { borderColor: theme.colors.border.primary }]}>
        <Button
          title="شخصی‌سازی نمایش"
          variant="outline"
          size="sm"
          leftIcon="SlidersHorizontal"
          fullWidth
          onPress={() => navigation.navigate(Routes.Progress.Customize)}
        />
        {/*
          Data-source transparency (Health Hub §29): every number here comes
          from the user's own entries in YARA — there is no external health
          integration in this build (the connectors screen states that
          honestly), so the source is named plainly and no sync state is
          ever implied. The connectors themselves live in
          Settings → «اتصال‌های سلامت».
        */}
        <AppText variant="captionSm" color="tertiary" align="center" style={styles.sourceNote}>
          منبع داده‌های این بخش، ثبت‌های خود شما در «سلامت» است.
        </AppText>
      </View>

      <ProgressExportOptionsSheet
        visible={exportSheetOpen}
        onClose={() => setExportSheetOpen(false)}
        onPickPdf={() => navigation.navigate(Routes.Progress.ExportPdf)}
        onPickOnline={() => navigation.navigate(Routes.Progress.OnlineView)}
      />

      <PersonPickerSheet
        visible={pickerOpen}
        persons={persons.data}
        selectedPatientId={resolvedPatientId}
        isLoading={persons.isPending}
        errorMessage={persons.error ? progressErrorMessage(persons.error, "دریافت لیست افراد ناموفق بود.") : null}
        onRetry={() => void persons.refetch()}
        onClose={() => setPickerOpen(false)}
        onSelect={(next) => {
          setPatient(next.patient_id);
          setPickerOpen(false);
        }}
      />
    </View>
  );
}

/** Placeholder rows with the real card rhythm, so loading does not shift layout. */
function ProgressSkeletonList({ theme }: { theme: AppTheme }) {
  const bar = {
    height: 12,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.background.secondary,
  } as const;
  return (
    <View style={{ padding: theme.spacing.md, gap: theme.spacing.md }} accessibilityLabel="در حال بارگذاری">
      {[0, 1, 2, 3].map((index) => (
        <View
          key={index}
          style={{
            padding: theme.spacing.md,
            borderRadius: theme.radius.lg,
            borderWidth: 1,
            borderColor: theme.colors.border.secondary,
            backgroundColor: theme.colors.background.surface,
            gap: theme.spacing.sm,
          }}
        >
          <View style={[bar, { width: "42%" }]} />
          <View style={[bar, { width: "70%", opacity: 0.65 }]} />
          <View style={[bar, { width: "28%", opacity: 0.45 }]} />
        </View>
      ))}
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    screen: { flex: 1 },
    flex: { flex: 1 },
    offline: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      marginHorizontal: theme.spacing.lg,
      marginBottom: theme.spacing.sm,
      padding: 10,
      borderRadius: theme.radius.md,
    },
    footer: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: 10,
      paddingBottom: 14,
      borderTopWidth: StyleSheet.hairlineWidth,
    },
    sourceNote: {
      marginTop: theme.spacing.xs,
    },
  });
