import { Dialog } from "@/src/components/ui/Dialog";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";

import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { Screen } from "@/src/components/layout/Screen";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import {
  progressErrorMessage,
  type ProgressSectionSetting,
  type ProgressTab,
  type ProgressTimeRange,
  type ProgressViewSnapshot,
} from "@/src/lib/api/endpoints/progress";
import type { ProgressStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { RangePickerSheet } from "../components/RangePickerSheet";
import { ProgressFilterOptions } from "../components/ProgressFilterButton";
import { PROGRESS_TAB_LABELS_FA } from "../components/progressTabLabels";
import {
  useProgressLayout,
  useProgressPersons,
  useProgressSubject,
  useProgressViewConfig,
  useSaveProgressViewConfig,
} from "../hooks/useProgress";
import { useProgressStore } from "../state/progressStore";
import { progressRangeLabel } from "../utils/progressFormat";

type Nav = NativeStackNavigationProp<ProgressStackParamList, "Progress.Customize">;

type SectionInfo = { id: string; title: string; tab: ProgressTab };

type Draft = {
  order: string[];
  hidden: string[];
  settings: Record<string, ProgressSectionSetting>;
};

const TAB_ORDER: ProgressTab[] = ["medications", "measurements", "activities", "symptoms"];

function moveItem(list: string[], id: string, delta: number): string[] {
  const index = list.indexOf(id);
  if (index === -1) return list;
  const target = Math.min(list.length - 1, Math.max(0, index + delta));
  if (target === index) return list;
  const copy = [...list];
  const [removed] = copy.splice(index, 1);
  copy.splice(target, 0, removed);
  return copy;
}

/**
 * Customize — reorder and hide cards.
 *
 * The layout is *server* data (`GET|PUT /progress/view-config`): the emailed PDF
 * re-reads the same row, so a layout stored only inside the app would make the
 * report disagree with the screen. That is why this page has ✓ (commit) and X
 * (leave without committing) instead of auto-saving on every tap.
 *
 * Two reads, both existing endpoints: `view-config` for the saved order/hidden/
 * per-card windows, and the aggregate (with `limit: 1`) for the card descriptors
 * — titles and tab membership — because that is the only door the backend
 * exposes to them.
 */
export function ProgressCustomizeScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const navigation = useNavigation<Nav>();

  const persons = useProgressPersons();
  const storedPatientId = useProgressStore((state) => state.patientId);
  const { person, patientId } = useProgressSubject(persons.data, storedPatientId);

  // The category filter lives on this same page (one page, one entry
  // button from the report). It applies immediately through the store —
  // unlike the card layout below, it is not part of the save/discard draft.
  const filters = useProgressStore((state) => state.filters);
  const tab = useProgressStore((state) => state.tab);
  const toggleFilter = useProgressStore((state) => state.toggleFilter);
  const selectedFilters = useMemo(() => filters ?? [tab], [filters, tab]);

  // Do not turn one no-subject discovery answer into two more implicit-self
  // aggregate/config 404s.
  const config = useProgressViewConfig(patientId, Boolean(person));
  const layout = useProgressLayout(patientId, Boolean(person));
  const save = useSaveProgressViewConfig(patientId);

  const sections = useMemo<SectionInfo[]>(
    () => (layout.data?.view?.sections ?? []).map((section) => ({ id: section.id, title: section.title, tab: section.tab })),
    [layout.data?.view?.sections],
  );
  const byId = useMemo(() => new Map(sections.map((section) => [section.id, section])), [sections]);
  const saved: ProgressViewSnapshot | undefined = config.data ?? undefined;

  const [draft, setDraft] = useState<Draft | null>(null);
  const [rangeTarget, setRangeTarget] = useState<SectionInfo | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  // Seed exactly once per subject. `draft === null` is the guard on purpose: a
  // background refetch must not overwrite edits that are still unsaved.
  if (!draft && saved && sections.length) {
    const known = sections.map((section) => section.id);
    const hidden = (saved.hidden_sections ?? []).filter((id) => known.includes(id));
    const savedOrder = (saved.visible_sections ?? []).filter((id) => known.includes(id));
    const rest = known.filter((id) => !savedOrder.includes(id) && !hidden.includes(id));
    setDraft({
      order: [...savedOrder, ...rest, ...hidden],
      hidden,
      settings: { ...(saved.section_settings ?? {}) },
    });
  }

  const dirty = useMemo(() => {
    if (!draft || !saved) return false;
    const savedVisible = (saved.visible_sections ?? []).filter((id) => draft.order.includes(id));
    const draftVisible = draft.order.filter((id) => !draft.hidden.includes(id));
    if (savedVisible.join("|") !== draftVisible.join("|")) return true;
    if ([...saved.hidden_sections].sort().join("|") !== [...draft.hidden].sort().join("|")) return true;
    return !sameSettings(draft.settings, saved.section_settings ?? {});
  }, [draft, saved]);

  const toggleSection = useCallback((id: string, visible: boolean) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const hidden = visible
        ? prev.hidden.filter((item) => item !== id)
        : prev.hidden.includes(id)
          ? prev.hidden
          : [...prev.hidden, id];
      const order = prev.order.includes(id) ? prev.order : [...prev.order, id];
      return { ...prev, hidden, order, settings: withHidden(prev.settings, id, !visible) };
    });
  }, []);

  const reorder = useCallback((id: string, delta: number) => {
    setDraft((prev) => (prev ? { ...prev, order: moveItem(prev.order, id, delta) } : prev));
  }, []);

  const applyRange = useCallback(
    (range: ProgressTimeRange, window?: { from: string; to: string }) => {
      const target = rangeTarget;
      if (!target) return;
      setDraft((prev) =>
        prev
          ? {
              ...prev,
              settings: {
                ...prev.settings,
                [target.id]: {
                  hidden: prev.hidden.includes(target.id),
                  range,
                  from: window?.from ?? (range === "custom" ? (prev.settings[target.id]?.from ?? null) : null),
                  to: window?.to ?? (range === "custom" ? (prev.settings[target.id]?.to ?? null) : null),
                },
              },
            }
          : prev,
      );
      setRangeTarget(null);
    },
    [rangeTarget],
  );

  const hideFromSheet = useCallback(() => {
    const target = rangeTarget;
    if (!target) return;
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            hidden: prev.hidden.includes(target.id) ? prev.hidden : [...prev.hidden, target.id],
            settings: withHidden(prev.settings, target.id, true),
          }
        : prev,
    );
    setRangeTarget(null);
  }, [rangeTarget]);

  const handleSave = useCallback(() => {
    if (!draft) return;
    save.mutate(
      {
        section_order: draft.order,
        hidden_sections: draft.hidden,
        section_settings: Object.fromEntries(
          Object.entries(draft.settings).map(([id, setting]) => [
            id,
            { range: setting.range, hidden: setting.hidden, from: setting.from, to: setting.to },
          ]),
        ),
      },
      { onSuccess: () => navigation.goBack() },
    );
  }, [draft, navigation, save]);

  const handleClose = useCallback(() => {
    if (dirty) setConfirmDiscard(true);
    else navigation.goBack();
  }, [dirty, navigation]);

  const grouped = useMemo(() => {
    if (!draft) return [];
    const buckets = new Map<ProgressTab, string[]>(TAB_ORDER.map((tab) => [tab, []]));
    const push = (id: string) => {
      const section = byId.get(id);
      if (!section) return;
      const list = buckets.get(section.tab);
      if (list && !list.includes(id)) list.push(id);
    };
    draft.order.forEach(push);
    draft.hidden.forEach(push);
    return TAB_ORDER.map((tab) => ({ tab, items: buckets.get(tab) ?? [] })).filter(
      (group) => group.items.length > 0,
    );
  }, [byId, draft]);

  if (
    (persons.isPending || (person && (config.isPending || layout.isPending))) &&
    !draft
  ) {
    return (
      <Screen contentPadding={0}>
        <MedicationSelectionHeader
          title="شخصی‌سازی نمایش"
          showBack
          onBack={handleClose}
        />
        <LoadingState message="در حال خواندن چیدمان ذخیره‌شده…" />
      </Screen>
    );
  }

  if ((persons.error || config.error || layout.error || !person) && !draft) {
    return (
      <Screen contentPadding={0}>
        <MedicationSelectionHeader
          title="شخصی‌سازی نمایش"
          showBack
          onBack={() => navigation.goBack()}
        />
        <ErrorState
          message={progressErrorMessage(
            persons.error ?? config.error ?? layout.error,
            person
              ? "چیدمان ذخیره‌شده خوانده نشد؛ اتصال خود را بررسی کنید."
              : "برای این حساب هنوز فرد سلامت قابل مشاهده‌ای وجود ندارد.",
          )}
          onRetry={() => {
            void persons.refetch();
            void config.refetch();
            void layout.refetch();
          }}
          retryLabel="تلاش دوباره"
        />
      </Screen>
    );
  }

  return (
    <Screen contentPadding={0}>
      <MedicationSelectionHeader
        title="شخصی‌سازی نمایش"
        showBack
        onBack={handleClose}
        rightAction={
          <Pressable
            onPress={handleSave}
            disabled={!dirty || save.isPending}
            accessibilityRole="button"
            accessibilityLabel="ذخیره"
            accessibilityState={{ disabled: !dirty || save.isPending }}
            style={({ pressed }) => [
              styles.confirmAction,
              (!dirty || save.isPending) && styles.confirmDisabled,
              pressed && styles.pressed,
            ]}
          >
            <AppIcon
              name="Check"
              size={theme.icons.md}
              color={theme.colors.text.inverse}
            />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.group}>
          <AppText variant="labelLg" style={styles.groupTitle}>
            فیلتر گزارش
          </AppText>
          <ProgressFilterOptions
            selected={selectedFilters}
            permitted={person?.permitted_tabs ?? []}
            onToggle={toggleFilter}
          />
        </View>

        {layout.error || config.error ? (
          <View style={styles.warning}>
            <AppIcon name="TriangleAlert" size={theme.icons.sm} color={theme.colors.status.warning} />
            <AppText variant="captionMd" color="secondary" style={{ flex: 1 }}>
              تازه‌ترین چیدمان از سرور خوانده نشد؛ ذخیره روی آخرین نسخهٔ شناخته‌شده انجام می‌شود.
            </AppText>
          </View>
        ) : null}

        {saved?.ignored_saved_ids?.length ? (
          <AppText variant="captionSm" color="tertiary">
            {`${toFa(saved.ignored_saved_ids.length)} شناسهٔ کارت در چیدمان ذخیره‌شده دیگر وجود ندارد و نادیده گرفته شد.`}
          </AppText>
        ) : null}

        {grouped.map(({ tab, items }) => (
          <View key={tab} style={styles.group}>
            <AppText variant="labelLg" style={styles.groupTitle}>{PROGRESS_TAB_LABELS_FA[tab]}</AppText>
            {items.map((id, index) => {
              const section = byId.get(id);
              if (!section) return null;
              const visible = !draft?.hidden.includes(id);
              const setting = draft?.settings[id];
              return (
                <View
                  key={id}
                  style={[styles.row, !visible && styles.rowHidden, { borderColor: theme.colors.border.secondary }]}
                >
                  <View style={styles.order}>
                    <MiniButton
                      icon="ChevronUp"
                      label={`انتقال ${section.title} به بالا`}
                      disabled={index === 0}
                      onPress={() => reorder(id, -1)}
                    />
                    <MiniButton
                      icon="ChevronDown"
                      label={`انتقال ${section.title} به پایین`}
                      disabled={index === items.length - 1}
                      onPress={() => reorder(id, 1)}
                    />
                  </View>

                  <View style={styles.rowText}>
                    <AppText variant="bodyMd" numberOfLines={2} style={styles.sectionTitle}>
                      {section.title}
                    </AppText>
                    <Pressable
                      onPress={() => setRangeTarget(section)}
                      accessibilityRole="button"
                      accessibilityLabel={`تغییر بازهٔ زمانی ${section.title}`}
                      style={styles.rangeButton}
                    >
                      <AppIcon name="CalendarDays" size={12} color={theme.colors.text.tertiary} />
                      <AppText variant="captionSm" color="tertiary">
                        {progressRangeLabel(
                          (setting?.range ?? saved?.time_range ?? "last_30_days") as ProgressTimeRange,
                        )}
                      </AppText>
                    </Pressable>
                  </View>

                  <Switch
                    value={visible}
                    onValueChange={(next) => toggleSection(id, next)}
                    accessibilityRole="switch"
                    accessibilityLabel={`${visible ? "پنهان کردن" : "نمایش"} ${section.title}`}
                  />
                </View>
              );
            })}
          </View>
        ))}

        <Button
          title={dirty ? "ذخیرهٔ چیدمان" : "تغییری برای ذخیره نیست"}
          onPress={handleSave}
          disabled={!dirty || save.isPending}
          loading={save.isPending}
          leftIcon="Check"
          fullWidth
          style={{ marginTop: theme.spacing.lg }}
        />

        {save.isError ? (
          <AppText variant="captionMd" color="error" align="center" style={{ marginTop: theme.spacing.sm }}>
            {progressErrorMessage(save.error, "ذخیرهٔ چیدمان ناموفق بود.")}
          </AppText>
        ) : null}
      </ScrollView>

      <RangePickerSheet
        visible={Boolean(rangeTarget)}
        title={rangeTarget?.title ?? ""}
        range={(rangeTarget && draft?.settings[rangeTarget.id]?.range) || saved?.time_range || "last_30_days"}
        customFrom={rangeTarget ? draft?.settings[rangeTarget.id]?.from : null}
        customTo={rangeTarget ? draft?.settings[rangeTarget.id]?.to : null}
        hideLabel={rangeTarget && !draft?.hidden.includes(rangeTarget.id) ? "پنهان کردن این کارت" : undefined}
        onHide={hideFromSheet}
        onSelectRange={applyRange}
        onClose={() => setRangeTarget(null)}
      />

      <Dialog
        visible={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        title="خروج بدون ذخیره؟"
      >
        <AppText variant="bodySm" color="secondary">
          تغییراتی که داده‌اید ذخیره نشده است و با خروج از این صفحه از بین می‌رود.
        </AppText>
        <View style={styles.confirmActions}>
              <Button title="ماندن" variant="outline" size="sm" onPress={() => setConfirmDiscard(false)} />
              <Button
                title="خروج"
                variant="primary"
                size="sm"
                onPress={() => {
                  setConfirmDiscard(false);
                  navigation.goBack();
                }}
              />
            </View>
      </Dialog>
    </Screen>
  );
}

function sameSettings(
  draft: Record<string, ProgressSectionSetting>,
  saved: Record<string, ProgressSectionSetting>,
): boolean {
  const keys = new Set([...Object.keys(draft ?? {}), ...Object.keys(saved ?? {})]);
  for (const key of keys) {
    const a = draft?.[key];
    const b = saved?.[key];
    if (!a || !b) return false;
    if (a.hidden !== b.hidden || a.range !== b.range) return false;
    if ((a.from ?? null) !== (b.from ?? null) || (a.to ?? null) !== (b.to ?? null)) return false;
  }
  return true;
}

function withHidden(
  settings: Record<string, ProgressSectionSetting>,
  id: string,
  hidden: boolean,
): Record<string, ProgressSectionSetting> {
  const current = settings[id];
  return {
    ...settings,
    [id]: {
      hidden,
      range: current?.range ?? "last_30_days",
      from: current?.from ?? null,
      to: current?.to ?? null,
    },
  };
}

/**
 * Small reorder affordance. Local on purpose: the shared `IconButton` has a 40pt
 * minimum, which would double the height of every row in this list.
 */
function MiniButton({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const theme = useAppTheme();
  const mini = createMiniStyles(theme);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [
        mini.box,
        { borderColor: theme.colors.border.secondary },
        pressed && mini.pressed,
        disabled && mini.disabled,
      ]}
    >
      <AppIcon name={icon} size={14} color={disabled ? theme.colors.text.disabled : theme.colors.text.secondary} />
    </Pressable>
  );
}

const createMiniStyles = (theme: AppTheme) =>
  StyleSheet.create({
  box: { width: 28, height: 24, borderRadius: theme.radius.sm, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: theme.motion.pressed.opacity },
  disabled: { opacity: 0.35 },
});

function toFa(value: number): string {
  return String(value).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({

    content: { padding: theme.spacing.lg, paddingBottom: theme.spacing["6xl"], gap: theme.spacing.xl, direction: "rtl" },
    group: { gap: theme.spacing.sm },
    groupTitle: { textAlign: "right" },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      backgroundColor: theme.colors.background.surface,
      minHeight: 64,
    },
    rowHidden: { opacity: 0.55 },
    order: { gap: 3 },
    rowText: { flex: 1, gap: theme.spacing.xxs },
    sectionTitle: { textAlign: "right" },
    rangeButton: { flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.xs, alignSelf: "flex-start" },
    warning: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.status.warningSoft,
    },

    confirmActions: { flexDirection: "row-reverse", gap: theme.spacing.md, justifyContent: "flex-start" },
    confirmAction: {
      width: 40,
      height: 40,
      borderRadius: theme.radius.full,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.action.primary,
    },
    confirmDisabled: { opacity: 0.4 },
    pressed: { opacity: theme.motion.pressed.opacity },
  });
}
