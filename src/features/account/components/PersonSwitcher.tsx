/**
 * PersonSwitcher — Phase 2 v3.
 *
 * Generalized component for switching between Persons.
 * V1: shows only Self.
 * V1.1+: shows Self + assigned patients (for Caregiver).
 *
 * Architecture is generic; UI may show only Self in V1.
 */

import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useAccountStore } from "@/src/app/state/accountStore";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { PersonPickerSheet } from "./PersonPickerSheet";

export function PersonSwitcher() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const activePerson = useAccountStore((s) => s.activePerson);
  const [sheetOpen, setSheetOpen] = useState(false);

  if (!activePerson) {
    return null;
  }

  return (
    <>
      <Pressable
        style={styles.container}
        onPress={() => setSheetOpen(true)}
      >
        <View style={styles.avatar}>
          <AppIcon
            name="User"
            size={20}
            color={theme.colors.text.primary}
          />
        </View>
        <View style={styles.textCol}>
          <AppText variant="labelMd" numberOfLines={1}>
            {activePerson.displayName}
          </AppText>
          <AppText variant="captionSm" color="tertiary" numberOfLines={1}>
            {activePerson.type === "self" ? "من" : activePerson.relationship || "مرتبط"}
          </AppText>
        </View>
        <AppIcon
          name="ChevronDown"
          size={16}
          color={theme.colors.text.tertiary}
        />
      </Pressable>
      <PersonPickerSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onSelectPerson={() => {
          // Phase 2 v3: V1 only has Self, so this is a no-op in V1
          // V1.1+ will switch activePerson
          setSheetOpen(false);
        }}
      />
    </>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    container: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.background.surface,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
    avatar: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: theme.colors.background.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    textCol: {
      flex: 1,
      marginHorizontal: 8,
    },
  });
