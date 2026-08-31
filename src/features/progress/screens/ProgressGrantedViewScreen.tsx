import { useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import {
  progressErrorMessage,
  type ProgressChart,
  type ProgressTab,
} from "@/src/lib/api/endpoints/progress";
import type { ProgressStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { toPersianDigits } from "@/src/utils/digits";

import { useHideTabBar } from "../hooks/useHideTabBar";
import { ProgressChartGrid } from "../components/charts/ProgressChartGrid";
import { ProgressListView } from "../components/list/ProgressListView";
import { ProgressModeSwitch } from "../components/ProgressModeSwitch";
import { ProgressTabs } from "../components/ProgressTabs";
import { useChartDirection } from "../hooks/useChartDirection";
import { useProgressShareDashboard, useProgressShareGranted } from "../hooks/useProgress";
import { formatCountdownFa } from "../utils/progressFormat";

type Route = NativeStackScreenProps<ProgressStackParamList, "Progress.GrantedView">["route"];

/**
 * The read-only dashboard a 6-digit code unlocks.
 *
 * There is no session: the code rides on every request, so an expired or revoked
 * code fails on the next fetch rather than at the end of a client-side timer —
 * which is why this screen re-reads on focus and explains the state it is in.
 */
export function ProgressGrantedViewScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const navigation = useNavigation();
  const route = useRoute<Route>();
  const code = route.params?.code ?? "";
  const direction = useChartDirection();
  useHideTabBar();

  const [tab, setTab] = useState<ProgressTab>("medications");
  const [mode, setMode] = useState<"list" | "charts">("list");

  const granted = useProgressShareGranted(code || null);
  const view = useProgressShareDashboard({ code: code || null, tab });

  const subject = view.data?.subject;
  const permittedTabs: ProgressTab[] = subject?.permitted_tabs ?? granted.data?.scopes ?? [];
  const cards = useMemo(
    () =>
      (view.data?.tabs?.[tab]?.charts ?? []).map((chart: ProgressChart) => ({
        chart,
        sectionId: chart.section_id,
        range: view.data?.range?.range ?? "last_30_days",
        pending: false,
        failed: false,
      })),
    [tab, view.data],
  );

  if (!code) {
    return (
      <View style={[styles.screen, { backgroundColor: theme.colors.background.primary }]}>
        <EmptyState title="کدی در دست نیست" message="برای مشاهده، کد ۶ رقمی را وارد کنید." icon="KeyRound" />
      </View>
    );
  }

  if (view.isPending) {
    return (
      <View style={[styles.screen, { backgroundColor: theme.colors.background.primary }]}>
        <LoadingState message="در حال خواندن گزارش مشترک‌شده…" />
      </View>
    );
  }

  if (view.error && !view.data) {
    return (
      <View style={[styles.screen, { backgroundColor: theme.colors.background.primary }]}>
        <ErrorState
          message={progressErrorMessage(view.error, "این کد معتبر نیست، منقضی شده یا باطل شده است.")}
          onRetry={() => void view.refetch()}
          retryLabel="تلاش دوباره"
        />
        <View style={styles.errorAction}>
          <Button title="بازگشت" variant="outline" onPress={() => navigation.goBack()} />
        </View>
      </View>
    );
  }

  const days = view.data?.tabs?.[tab]?.days ?? [];
  const totalEvents = view.data?.tabs?.[tab]?.event_count ?? 0;

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background.primary }]}>
      <View style={[styles.banner, { backgroundColor: theme.colors.status.infoSoft }]}>
        <AppIcon name="ShieldCheck" size={theme.icons.md} color={theme.colors.status.info} />
        <View style={styles.bannerText}>
          <AppText variant="labelMd" numberOfLines={1}>
            {`مشاهدهٔ فقط‌خواندنیِ پیشرفت ${subject?.display_name ?? "—"}`}
          </AppText>
          <AppText variant="captionSm" color="secondary" numberOfLines={2}>
            {`این صفحه با کد ۶ رقمی باز شده و چیزی در آن تغییر نمی‌کند. ` +
              (granted.data?.expires_at
                ? `اعتبار کد: ${formatCountdownFa(granted.data.expires_at)}.`
                : "اعتبار کد به‌پایان رسیده است.")}
          </AppText>
        </View>
        <View style={styles.bannerSide}>
          {granted.data?.uses_remaining !== undefined && granted.data?.uses_remaining !== null ? (
            <AppText variant="captionSm" color="tertiary">
              {`${toPersianDigits(granted.data.uses_remaining)} بار`}
            </AppText>
          ) : null}
          <AppIcon name="Lock" size={14} color={theme.colors.status.info} />
        </View>
      </View>

      <ProgressTabs
        active={tab}
        permitted={permittedTabs.length ? permittedTabs : ["medications"]}
        counts={view.data ? { [tab]: totalEvents } : undefined}
        onChange={setTab}
      />

      <ProgressModeSwitch mode={mode} onChange={setMode} />

      <View style={{ flex: 1 }}>
        {view.isFetching ? (
          <View style={styles.refreshHint}>
            <AppText variant="captionSm" color="tertiary">
              به‌روزرسانی…
            </AppText>
          </View>
        ) : null}

        {mode === "charts" ? (
          <ProgressChartGrid
            cards={cards}
            tab={tab}
            direction={direction}
            hiddenCount={view.data?.view?.hidden_sections?.length ?? 0}
            patchPending={false}
            readOnly
            onOpenCustomize={() => undefined}
            onRequestHide={() => undefined}
            onRequestRangeChange={() => undefined}
            openMenuSection={null}
            setOpenMenuSection={() => undefined}
            onRetry={() => void view.refetch()}
          />
        ) : days.length ? (
          <ProgressListView days={days} totalEvents={totalEvents} />
        ) : (
          <EmptyState
            title="در این بازه داده‌ای ثبت نشده است"
            message="صاحب گزارش ممکن است کارت‌هایی را پنهان کرده باشد یا داده‌ای در این بازه وجود نداشته باشد."
            icon="Inbox"
          />
        )}
      </View>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    screen: { flex: 1 },
    banner: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      padding: theme.spacing.md,
      paddingBottom: theme.spacing.md,
    },
    bannerText: { flex: 1, gap: 2 },
    bannerSide: { alignItems: "flex-end", gap: 2 },
    refreshHint: { paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.xs },
    errorAction: { paddingHorizontal: theme.spacing.lg, paddingBottom: theme.spacing.lg },
  });
}
