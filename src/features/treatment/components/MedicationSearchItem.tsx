import type { AppTheme } from "@/src/theme/types";
import { AppIcon } from "@/src/components/ui/AppIcon";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";

import type { CatalogMedication } from "@/src/lib/api/endpoints/medication";
import { HighlightedText } from "./HighlightedText";

type MedicationSearchItemProps = {
  item: CatalogMedication;
  searchQuery: string;
  onPress: (item: CatalogMedication) => void;
};

/**
 * Memoized (P5-34): the catalog search can show long result lists; a memo
 * keeps unrelated parent state changes (menu open, fetch flags) from
 * re-rendering every visible row. Typing still updates rows by design —
 * `searchQuery` is a real prop (the highlight).
 */
export const MedicationSearchItem = React.memo(function MedicationSearchItem({
  item,
  searchQuery,
  onPress,
}: MedicationSearchItemProps) {
  const theme = useAppTheme();
  const styles = createStyles(theme);

  return (
    <Pressable
      onPress={() => onPress(item)}
      style={({ pressed }) => [
        styles.container,
        {
          backgroundColor: pressed
            ? theme.colors.background.secondary
            : theme.colors.background.primary,
          borderBottomColor: theme.colors.border.secondary,
        },
      ]}
    >
      <View
        style={[
          styles.iconContainer,
          {
            backgroundColor: theme.colors.background.secondary,
          },
        ]}
      >
        <AppIcon
          name="Stethoscope"
          size={22}
          color={theme.colors.action.primary}
        />
      </View>

      <View style={styles.textContainer}>
        <HighlightedText
          text={item.name}
          highlight={searchQuery}
          variant="bodyMd"
          weight="medium"
        />

        <AppText
          variant="bodySm"
          color="tertiary"
          style={styles.subtitle}
          numberOfLines={1}
        >
          {item.generic_name || item.brand_name || item.dosage_form || "دارو"}
        </AppText>
      </View>

      <AppIcon
        name="ChevronLeft"
        size={20}
        color={theme.colors.text.tertiary}
      />
    </Pressable>
  );
});

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      minHeight: 72,
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingHorizontal: theme.spacing.xl,
      paddingVertical: theme.spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    iconContainer: {
      width: 44,
      height: 44,
      borderRadius: theme.radius.lg,
      alignItems: "center",
      justifyContent: "center",
      marginStart: theme.spacing.md,
    },
    textContainer: {
      flex: 1,
      alignItems: "flex-end",
    },
    subtitle: {
      marginTop: theme.spacing.xs,
    },
  });

