/**
 * AddCareRecipientMethodSheet — Modal bottom sheet presenting the two paths
 * for adding a care recipient:
 *   1. Local entry on this device (name, color, avatar persona).
 *   2. Online connection to another user via Care Network (6-digit code / QR).
 */

import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Sheet } from "@/src/components/ui/Sheet";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

export interface RecipientMethodOption {
  id: "local" | "connect";
  title: string;
  icon: IconName;
}

const METHODS: RecipientMethodOption[] = [
  {
    id: "local",
    title: "افزودن فرد به صورت محلی",
    icon: "UserPlus",
  },
  {
    id: "connect",
    title: "اتصال به کاربر دیگر (شبکه مراقبت)",
    icon: "QrCode",
  },
];

type Props = {
  visible: boolean;
  onClose: () => void;
  onSelectLocal: () => void;
  onSelectConnect: () => void;
};

export function AddCareRecipientMethodSheet({
  visible,
  onClose,
  onSelectLocal,
  onSelectConnect,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const handleSelect = (id: "local" | "connect") => {
    onClose();
    if (id === "local") {
      onSelectLocal();
    } else {
      onSelectConnect();
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} showGrabber>
      <View style={styles.header}>
        <AppText variant="headingSm" weight="bold" align="center">
          افزودن فرد تحت مراقبت
        </AppText>
      </View>

      <View style={styles.group}>
        {METHODS.map((method, index) => (
          <View key={method.id}>
            {index > 0 ? <View style={styles.separator} /> : null}
            <Pressable
              onPress={() => handleSelect(method.id)}
              accessibilityRole="button"
              accessibilityLabel={method.title}
              style={({ pressed }) => [
                styles.row,
                pressed && { backgroundColor: theme.colors.action.primarySoft },
              ]}
            >
              <AppText variant="bodyMd" weight="bold" style={styles.optionTitle}>
                {method.title}
              </AppText>
              <AppIcon
                name={method.icon}
                size={22}
                color={theme.colors.action.primaryDark}
              />
            </Pressable>
          </View>
        ))}
      </View>
    </Sheet>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    header: {
      paddingBottom: theme.spacing[16],
      paddingHorizontal: theme.spacing[16],
    },
    group: {
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.xl,
      overflow: "hidden",
      backgroundColor: theme.colors.background.surface,
      marginBottom: theme.spacing[16],
    },
    row: {
      minHeight: 56,
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing[20],
      paddingVertical: theme.spacing[16],
      gap: theme.spacing.md,
    },
    optionTitle: {
      textAlign: "right",
      color: theme.colors.text.primary,
      flex: 1,
    },
    separator: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.colors.border.secondary,
      marginHorizontal: theme.spacing[16],
    },
  });
}
