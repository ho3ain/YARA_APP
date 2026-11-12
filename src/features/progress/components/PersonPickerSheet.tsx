import React, { useMemo } from "react";

import { useAppTheme } from "@/src/theme/useAppTheme";

import { PersonPicker } from "@/src/components/ui/PersonPicker";
import type { PersonOption } from "@/src/components/ui/PersonPicker";
import { AppText } from "@/src/components/ui/AppText";
import { View } from "react-native";
import type { ProgressPerson } from "@/src/lib/api/endpoints/progress";
import { PROGRESS_TAB_LABELS_FA } from "./progressTabLabels";
import { ProgressAvatar } from "./ProgressAvatar";

type Props = {
  visible: boolean;
  persons: ProgressPerson[] | undefined;
  selectedPatientId: string | null;
  isLoading: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  onClose: () => void;
  onSelect: (person: ProgressPerson) => void;
};

/**
 * Progress feature adapter over the canonical `PersonPicker` (Phase 2).
 *
 * Maps `ProgressPerson` rows to `PersonOption`s and keeps the feature-specific
 * extras — avatar + permitted-tab pills — via the picker's render slots, so the
 * presentation (Sheet, states, selection check, accessibility) lives in one place.
 */
export function PersonPickerSheet({
  visible,
  persons,
  selectedPatientId,
  isLoading,
  errorMessage,
  onRetry,
  onClose,
  onSelect,
}: Props) {
  const theme = useAppTheme();
  const list = useMemo(() => persons ?? [], [persons]);

  const options = useMemo<PersonOption[]>(
    () =>
      list.map((p) => ({
        id: p.patient_id,
        name: p.display_name,
        subtitle: `${p.is_self ? "خودم" : "زیرپوشش"} · ${p.timezone}`,
      })),
    [list],
  );

  return (
    <PersonPicker
      visible={visible}
      onClose={onClose}
      selectedId={selectedPatientId}
      persons={options}
      isLoading={isLoading}
      errorMessage={errorMessage}
      onRetry={onRetry}
      renderAvatar={(option) => {
        const person = list.find((p) => p.patient_id === option.id);
        return person ? <ProgressAvatar person={person} size={44} /> : null;
      }}
      renderItemDetail={(option) => {
        const person = list.find((p) => p.patient_id === option.id);
        if (!person) return null;
        return (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.xs, marginTop: theme.spacing.xxs }}>
            {person.permitted_tabs.length ? (
              person.permitted_tabs.map((tab) => (
                <AppText key={tab} variant="captionSm">
                  {PROGRESS_TAB_LABELS_FA[tab]}
                </AppText>
              ))
            ) : (
              <AppText variant="captionSm" color="warning">
                بدون دسترسی خواندن
              </AppText>
            )}
          </View>
        );
      }}
      onSelect={(option) => {
        const person = list.find((p) => p.patient_id === option.id);
        if (person) onSelect(person);
      }}
    />
  );
}
