/**
 * PermissionChecklist — Phase 2 v3.
 *
 * Checkbox list of canonical Connection permissions.
 */

import React, { useCallback } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import {
  CONNECTION_PERMISSIONS,
  type ConnectionPermission,
} from "../constants/connectionTypes";

type Props = {
  selected: ConnectionPermission[];
  onChange: (next: ConnectionPermission[]) => void;
  disabled?: boolean;
};

export function PermissionChecklist({ selected, onChange, disabled }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const toggle = useCallback(
    (id: ConnectionPermission) => {
      if (disabled) return;
      if (selected.includes(id)) {
        onChange(selected.filter((p) => p !== id));
      } else {
        onChange([...selected, id]);
      }
    },
    [selected, onChange, disabled],
  );

  return (
    <View>
      {CONNECTION_PERMISSIONS.map((p, idx) => {
        const isSelected = selected.includes(p.id);
        return (
          <Pressable
            key={p.id}
            style={[
              styles.row,
              idx > 0 && styles.borderTop,
              isSelected && styles.rowSelected,
            ]}
            onPress={() => toggle(p.id)}
          >
            <View
              style={[styles.checkbox, isSelected && styles.checkboxSelected]}
            >
              {isSelected ? (
                <AppIcon name="Check" size={16} color={theme.colors.text.inverse} />
              ) : null}
            </View>
            <AppText
              variant="bodyMd"
              style={{ flex: 1, marginLeft: theme.spacing.md }}
              color={isSelected ? "primary" : "primary"}
            >
              {p.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      padding: 14,
    },
    borderTop: {
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
    },
    rowSelected: {
      backgroundColor: theme.colors.action.primarySoft,
    },
    checkbox: {
      width: 24,
      height: 24,
      borderRadius: 6,
      borderWidth: 2,
      borderColor: theme.colors.border.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    checkboxSelected: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },
  });
