import React, { useMemo } from "react";
import { View, StyleSheet, Modal, Pressable, ScrollView } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import {
  DailyHealthOverviewCard,
  type DailyHealthOverviewCardProps,
} from "./DailyHealthOverviewCard";

export interface DailyHealthOverviewModalProps extends DailyHealthOverviewCardProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * DailyHealthOverviewModal:
 * Displays the comprehensive daily health overview card inside an elegant modal popup,
 * triggered from the circular status indicator under the calendar.
 */
export function DailyHealthOverviewModal({
  visible,
  onClose,
  ...cardProps
}: DailyHealthOverviewModalProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      testID="daily-health-overview-modal"
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
          <View style={styles.header}>
            <AppText variant="headingSm" weight="bold" color="primary">
              خلاصه وضعیت سلامت
            </AppText>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="بستن"
              style={styles.closeBtn}
            >
              <AppIcon name="X" size={18} color={theme.colors.text.secondary} />
            </Pressable>
          </View>

          <ScrollView
            bounces={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            <DailyHealthOverviewCard {...cardProps} />
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.45)",
      justifyContent: "center",
      alignItems: "center",
      padding: theme.spacing.lg,
    },
    modalContent: {
      width: "100%",
      maxWidth: 420,
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius["2xl"],
      padding: theme.spacing.lg,
      gap: theme.spacing.md,
      ...theme.shadows.lg,
    },
    header: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingBottom: theme.spacing.xs,
    },
    closeBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: theme.colors.background.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    scrollContent: {
      flexGrow: 1,
    },
  });
