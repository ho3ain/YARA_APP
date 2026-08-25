import { Ionicons } from "@expo/vector-icons";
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

export function MedicationSearchItem({
  item,
  searchQuery,
  onPress,
}: MedicationSearchItemProps) {
  const theme = useAppTheme();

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
        <Ionicons
          name="medical-outline"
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

      <Ionicons
        name="chevron-forward"
        size={20}
        color={theme.colors.text.tertiary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 72,
    flexDirection: "row-reverse",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 12,
  },
  textContainer: {
    flex: 1,
    alignItems: "flex-end",
  },
  subtitle: {
    marginTop: 4,
  },
});

