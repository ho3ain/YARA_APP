import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Sheet } from "@/src/components/ui/Sheet";
import { useAppTheme } from "@/src/theme/useAppTheme";

import { SECTION_ICONS, treatmentSections } from "../constants/treatmentSections";
import type { TreatmentSectionId } from "../types/treatment.types";

type Props = {
  visible: boolean;
  onClose: () => void;
  /** The host decides where each section's real creation flow lives. */
  onSelectSection: (sectionId: TreatmentSectionId) => void;
};

/**
 * The one add-chooser: four rounded option rows, nothing else.
 *
 * No question line and no Cancel button by design — the rows say what they do,
 * and every dismissal path the `Sheet` already owns (backdrop tap, Android
 * back, drag down) stays available, plus the header close button once a title
 * is set. A dedicated Cancel row was redundant chrome on a four-row list.
 *
 * Both entry points into creation — the floating add button and an empty
 * section's invite — funnel through this sheet or straight into a route from the
 * same map, so there is exactly one category-choice UI and one set of
 * destinations. Treatment and Today share it instead of each growing its own.
 */
export function TreatmentAddSheet({ visible, onClose, onSelectSection }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <Sheet visible={visible} onClose={onClose}>
      <View
        style={[
          styles.group,
          {
            backgroundColor: theme.colors.background.surface,
            borderColor: theme.colors.border.secondary,
          },
        ]}
      >
        {treatmentSections.map((section, index) => (
          <View key={section.id}>
            {index > 0 ? (
              <View
                style={[
                  styles.separator,
                  { backgroundColor: theme.colors.border.secondary },
                ]}
              />
            ) : null}
            <Pressable
              onPress={() => onSelectSection(section.id)}
              accessibilityRole="button"
              accessibilityLabel={`افزودن در ${section.title}`}
              style={({ pressed }) => [
                styles.row,
                pressed && { backgroundColor: theme.colors.action.primarySoft },
              ]}
            >
              <AppText variant="bodyMd" color="primary" style={styles.rowLabel}>
                {section.title}
              </AppText>
              <AppIcon
                name={SECTION_ICONS[section.id]}
                size={theme.icons.md}
                color={theme.colors.action.primary}
              />
            </Pressable>
          </View>
        ))}
      </View>

    </Sheet>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    group: {
      borderWidth: theme.borders.thin,
      borderRadius: theme.radius.xl,
      overflow: "hidden",
    },
    row: {
      minHeight: theme.spacing["5xl"],
      flexDirection: "row",
      direction: "rtl",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
    },
    rowLabel: {
      flex: 1,
    },
    separator: {
      height: StyleSheet.hairlineWidth,
      marginStart: theme.spacing.lg,
    },
    cancel: {
      marginTop: theme.spacing.sm,
      minHeight: theme.spacing["5xl"],
      alignItems: "center",
      justifyContent: "center",
      borderWidth: theme.borders.thin,
      borderRadius: theme.radius.xl,
    },
  });
