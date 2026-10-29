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
 * The one "what are you adding?" chooser — an iOS-style action sheet.
 *
 * The visual grammar is the one people already know from the platform: a small
 * muted question, one rounded group of options separated by hairlines, and a
 * separate, bolder Cancel group at the bottom. The canonical `Sheet` still owns
 * the presentation (slide-up, backdrop, drag-to-dismiss, Android back, dialog
 * semantics); this component only owns the content inside it.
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
      {/* iOS action sheets open with the question, not with a navigation bar. */}
      <AppText
        variant="labelMd"
        color="secondary"
        align="center"
        style={styles.title}
        accessibilityRole="header"
      >
        چه چیزی را اضافه می‌کنید؟
      </AppText>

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

      {/* The platform's own pattern: dismissal gets its own group and weight. */}
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="انصراف"
        style={({ pressed }) => [
          styles.cancel,
          {
            backgroundColor: theme.colors.background.surface,
            borderColor: theme.colors.border.secondary,
            opacity: pressed ? theme.motion.pressed.opacity : 1,
          },
        ]}
      >
        <AppText
          variant="bodyMd"
          weight="semibold"
          style={{ color: theme.colors.action.primary }}
        >
          انصراف
        </AppText>
      </Pressable>
    </Sheet>
  );
}

const createStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    title: {
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.md,
    },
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
