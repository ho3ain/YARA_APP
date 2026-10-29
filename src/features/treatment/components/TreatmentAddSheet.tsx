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
 * The one "what are you adding?" chooser.
 *
 * Both entry points into creation — the floating add button and an empty
 * section's invite — funnel through this sheet or straight into a route from
 * the same map, so there is exactly one category-choice UI and one set of
 * destinations. Treatment and Today share it instead of each growing its own.
 */
export function TreatmentAddSheet({ visible, onClose, onSelectSection }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <Sheet visible={visible} onClose={onClose} title="چه چیزی را اضافه می‌کنید؟">
      <View style={styles.body}>
        {treatmentSections.map((section) => (
          <Pressable
            key={section.id}
            onPress={() => onSelectSection(section.id)}
            accessibilityRole="button"
            accessibilityLabel={`افزودن در ${section.title}`}
            style={({ pressed }) => [
              styles.row,
              {
                borderColor: theme.colors.border.secondary,
                opacity: pressed ? theme.motion.pressed.opacity : 1,
              },
            ]}
          >
            <View
              style={[
                styles.glyph,
                { backgroundColor: theme.colors.action.primaryFaint },
              ]}
            >
              <AppIcon
                name={SECTION_ICONS[section.id]}
                size={theme.icons.md}
                color={theme.colors.action.primary}
              />
            </View>
            <AppText variant="bodyMd" color="primary" style={styles.rowLabel}>
              {section.title}
            </AppText>
            <AppIcon
              name="ChevronLeft"
              size={theme.icons.sm}
              color={theme.colors.text.tertiary}
            />
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    body: {
      gap: theme.spacing.sm,
      paddingBottom: theme.spacing.md,
    },
    row: {
      minHeight: theme.accessibility.touchTarget,
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
      borderWidth: theme.borders.thin,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
    glyph: {
      width: theme.spacing.xxxl,
      height: theme.spacing.xxxl,
      borderRadius: theme.radius.sm,
      alignItems: "center",
      justifyContent: "center",
    },
    rowLabel: {
      flex: 1,
    },
  });
