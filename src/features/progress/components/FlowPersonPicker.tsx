import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import type { ProgressPerson } from "@/src/lib/api/endpoints/progress";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { ProgressAvatar } from "./ProgressAvatar";
import { PersonPickerSheet } from "./PersonPickerSheet";
import { PROGRESS_TAB_LABELS_FA } from "./progressTabLabels";

type Props = {
  label: string;
  helper?: string;
  persons: ProgressPerson[] | undefined;
  selected: ProgressPerson | null;
  isLoading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  onSelect: (person: ProgressPerson) => void;
  /** Flow pages show the subject's readable tabs, so the report scope is visible. */
  showTabs?: boolean;
};

/**
 * Person field for the export / share flows.
 *
 * Same server-driven list as the dashboard (`GET /progress/persons`), so a flow
 * can never offer a subject the actor may not read; the backend re-checks the
 * same thing on submit.
 */
export function FlowPersonPicker({
  label,
  helper,
  persons,
  selected,
  isLoading,
  errorMessage,
  onRetry,
  onSelect,
  showTabs,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.wrapper}>
      <AppText variant="labelLg">{label}</AppText>

      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={
          selected ? `${label}: ${selected.display_name}. تغییر` : `${label}: انتخاب فرد`
        }
        style={({ pressed }) => [styles.field, pressed && styles.fieldPressed, { borderColor: theme.colors.border.primary }]}
      >
        <ProgressAvatar person={selected} size={40} />
        <View style={styles.fieldText}>
          <AppText variant="bodyMd" numberOfLines={1}>
            {selected?.display_name ?? (isLoading ? "در حال دریافت…" : "انتخاب فرد")}
          </AppText>
          {selected ? (
            <AppText variant="captionSm" color="tertiary" numberOfLines={1}>
              {`${selected.is_self ? "خودم" : "زیرپوشش"} · ${selected.timezone}`}
            </AppText>
          ) : (
            <AppText variant="captionSm" color="tertiary">
              فقط افرادی که به آن‌ها دسترسی دارید نمایش داده می‌شوند.
            </AppText>
          )}
        </View>
        <AppIcon name="ChevronsUpDown" size={theme.icons.sm} color={theme.colors.text.secondary} />
      </Pressable>

      {showTabs && selected ? (
        <View style={styles.tabs}>
          {selected.permitted_tabs.length ? (
            selected.permitted_tabs.map((tab) => (
              <View key={tab} style={[styles.tabPill, { backgroundColor: theme.colors.background.secondary }]}>
                <AppText variant="captionSm">{PROGRESS_TAB_LABELS_FA[tab]}</AppText>
              </View>
            ))
          ) : (
            <AppText variant="captionSm" color="warning">
              برای این فرد تب قابل‌خواندنی ندارید.
            </AppText>
          )}
        </View>
      ) : null}

      {helper ? (
        <AppText variant="captionSm" color="tertiary">
          {helper}
        </AppText>
      ) : null}

      <PersonPickerSheet
        visible={open}
        persons={persons}
        selectedPatientId={selected?.patient_id ?? null}
        isLoading={Boolean(isLoading)}
        errorMessage={errorMessage ?? null}
        onRetry={onRetry}
        onClose={() => setOpen(false)}
        onSelect={(person) => {
          onSelect(person);
          setOpen(false);
        }}
      />
    </View>
  );
}

/** Small standalone picker for screens that already own the open state. */
export function FlowPersonRow({ person }: { person: ProgressPerson | null }) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  if (!person) return <EmptyState title="فردی انتخاب نشده است" icon="Users" />;
  return (
    <View style={[styles.field, { borderColor: theme.colors.border.primary }]}>
      <ProgressAvatar person={person} size={36} />
      <View style={styles.fieldText}>
        <AppText variant="bodyMd">{person.display_name}</AppText>
        <AppText variant="captionSm" color="tertiary">
          {person.timezone}
        </AppText>
      </View>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    wrapper: { gap: theme.spacing.sm },
    field: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      padding: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      backgroundColor: theme.colors.background.surface,
      minHeight: 64,
    },
    fieldPressed: { opacity: theme.motion.pressed.opacity },
    fieldText: { flex: 1, gap: 1 },
    tabs: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.xs },
    tabPill: {
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xxs,
      borderRadius: theme.radius.pill,
    },
  });
}
