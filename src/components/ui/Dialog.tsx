import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { AppText } from "./AppText";

type DialogProps = {
  visible: boolean;
  /** Called on backdrop tap and on Android back button. */
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * Dialog — the canonical centered overlay (Phase 2 overlay taxonomy).
 *
 * Presentation contract:
 *  - centered card, `radius.lg`, `shadows.lg`, max width 420
 *  - dimming scrim = `theme.colors.overlay.backdrop`; tapping it closes
 *  - Android hardware back closes (`onRequestClose`)
 *  - `accessibilityViewIsModal`
 *
 * Use `Dialog` for decisions and pickers that read as a modal question
 * (option lists, date/time/dose pickers). Bottom-anchored surfaces belong to
 * `Sheet`; destructive/system confirmations may use the platform `Alert`.
 */
export function Dialog({ visible, onClose, title, children, style }: DialogProps) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="بستن">
        <View
          style={[styles.dialog, style]}
          accessibilityViewIsModal
          onStartShouldSetResponder={() => true}
        >
          {title ? (
            <AppText
              variant="headingSm"
              align="right"
              style={styles.title}
            >
              {title}
            </AppText>
          ) : null}
          {children}
        </View>
      </Pressable>
    </Modal>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: theme.spacing[24],
      backgroundColor: theme.colors.overlay.backdrop,
    },
    dialog: {
      width: "100%",
      maxWidth: 420,
      backgroundColor: theme.colors.background.elevated,
      borderRadius: theme.radius.lg,
      paddingVertical: theme.spacing[12],
      ...theme.shadows.lg,
    },
    title: {
      paddingHorizontal: theme.spacing[16],
      paddingBottom: theme.spacing[8],
    },
  });
