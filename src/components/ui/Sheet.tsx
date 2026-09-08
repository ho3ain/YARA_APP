import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { AppText } from "./AppText";

type SheetProps = {
  visible: boolean;
  /** Called on backdrop tap and on Android back button. */
  onClose: () => void;
  /** Optional heading block rendered above the content. */
  title?: string;
  description?: string;
  children: React.ReactNode;
  /** Extra content pinned below the body (e.g. a sticky action row). */
  footer?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * Sheet — the canonical bottom overlay (Phase 2 overlay taxonomy).
 *
 * Presentation contract:
 *  - bottom-anchored surface, `radius.2xl` top corners, `shadows.lg`
 *  - dimming scrim = `theme.colors.overlay.backdrop`; tapping it closes
 *  - Android hardware back closes (`onRequestClose`)
 *  - `accessibilityViewIsModal` so screen readers treat it as one surface
 *  - content is NOT drag-dismissable — dismissal is explicit (backdrop/back/
 *    buttons). The former per-feature sheets behaved the same way; the two
 *    `@gorhom/bottom-sheet` pickers lost swipe-dismiss in the unification
 *    (documented in PHASE-2-EXCEPTIONS).
 *
 * Use `Sheet` for options/pickers/confirmations that slide from the bottom.
 * Use `Dialog` for centered decisions. `Alert` is reserved for system-level
 * confirmations; `Toast` for transient feedback.
 */
export function Sheet({
  visible,
  onClose,
  title,
  description,
  children,
  footer,
  style,
}: SheetProps) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityLabel="بستن"
      >
        <View
          style={[styles.sheet, style]}
          accessibilityViewIsModal
          onStartShouldSetResponder={() => true}
        >
          {/* Decorative grabber: premium bottom-sheet cue. The sheet is still
              explicitly dismissed (backdrop / back / buttons) — never dragged. */}
          <View style={styles.grabber} />
          {title ? <AppText variant="headingSm">{title}</AppText> : null}
          {description ? (
            <AppText variant="captionMd" color="secondary">
              {description}
            </AppText>
          ) : null}

          {children}

          {footer}
        </View>
      </Pressable>
    </Modal>
  );
}

const makeStyles = (theme: ReturnType<typeof useAppTheme>) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: theme.colors.overlay.backdrop,
    },
    grabber: {
      alignSelf: "center",
      width: 36,
      height: 4,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.border.strong,
      marginBottom: theme.spacing.md,
    },
    sheet: {
      backgroundColor: theme.colors.background.elevated,
      borderTopStartRadius: theme.radius["2xl"],
      borderTopEndRadius: theme.radius["2xl"],
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["4xl"],
      gap: theme.spacing.xs,
      ...theme.shadows.lg,
    },
  });
