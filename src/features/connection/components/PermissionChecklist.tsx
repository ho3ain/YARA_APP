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
  PERMISSION_CAPABILITY_DESCRIPTIONS,
  permissionCapability,
  type ConnectionPermission,
} from "../constants/connectionTypes";

type Props = {
  selected: ConnectionPermission[];
  /** Omit for the editing surfaces (creator / editor): all canonical
   * permissions render as interactive checkboxes. */
  onChange: (next: ConnectionPermission[]) => void;
  disabled?: boolean;
  /**
   * Read-only review — the accept-time surface. Renders ONLY the requested
   * permissions as static rows: the accept endpoint takes no body, so the
   * acceptor cannot trim accesses at confirmation time, and pretending
   * otherwise (editable checkboxes whose state is never sent) would be a
   * silent lie about what approval grants.
   */
  readOnly?: boolean;
};

export function PermissionChecklist({
  selected,
  onChange,
  disabled,
  readOnly = false,
}: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  const rows = readOnly
    ? CONNECTION_PERMISSIONS.filter((p) => selected.includes(p.id))
    : CONNECTION_PERMISSIONS;

  const toggle = useCallback(
    (id: ConnectionPermission) => {
      if (disabled || readOnly) return;
      if (selected.includes(id)) {
        onChange(selected.filter((p) => p !== id));
      } else {
        onChange([...selected, id]);
      }
    },
    [selected, onChange, disabled, readOnly],
  );

  return (
    <View>
      {rows.map((p, idx) => {
        const isSelected = selected.includes(p.id);
        if (readOnly) {
          return (
            <View
              key={p.id}
              style={[styles.row, idx > 0 && styles.borderTop]}
              accessibilityRole="text"
            >
              <View style={[styles.checkbox, styles.checkboxSelected]}>
                <AppIcon name="Check" size={16} color={theme.colors.text.inverse} />
              </View>
              <View style={{ flex: 1, marginStart: theme.spacing.md }}>
                <AppText variant="bodyMd" color="primary">
                  {p.label}
                </AppText>
                <AppText variant="captionSm" color="secondary" style={{ marginTop: 2 }}>
                  {PERMISSION_CAPABILITY_DESCRIPTIONS[permissionCapability(p.id)]}
                </AppText>
              </View>
            </View>
          );
        }
        return (
          <Pressable
            key={p.id}
            style={[
              styles.row,
              idx > 0 && styles.borderTop,
              isSelected && styles.rowSelected,
            ]}
            onPress={() => toggle(p.id)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: isSelected, disabled: !!disabled }}
            accessibilityLabel={p.label}
          >
            <View
              style={[styles.checkbox, isSelected && styles.checkboxSelected]}
            >
              {isSelected ? (
                <AppIcon name="Check" size={16} color={theme.colors.text.inverse} />
              ) : null}
            </View>
            <View style={{ flex: 1, marginStart: theme.spacing.md }}>
              <AppText variant="bodyMd" color="primary">
                {p.label}
              </AppText>
              <AppText variant="captionSm" color="secondary" style={{ marginTop: 2 }}>
                {PERMISSION_CAPABILITY_DESCRIPTIONS[permissionCapability(p.id)]}
              </AppText>
            </View>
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
      borderRadius: theme.radius.sm,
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
