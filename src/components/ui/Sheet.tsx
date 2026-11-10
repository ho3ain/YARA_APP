/**
 * Sheet — the canonical bottom sheet (Phase 2 overlay taxonomy; P2-15).
 *
 * Presentation contract:
 *  - bottom-anchored surface, `radius.2xl` top corners, `shadows.lg`
 *  - entrance: slide-up + backdrop fade (Reanimated UI thread, `emphasized`
 *    duration, decelerate). Reduced motion → instant: the sheet is simply
 *    THERE, fully functional (P2 §12/§57).
 *  - dimming scrim = `theme.colors.overlay.backdrop` (semantic overlay token,
 *    P2 §32 — never a hardcoded rgba); tapping it closes
 *  - Android hardware back closes (`onRequestClose`); explicit close button
 *    is the accessible alternative to the drag (P2 §26/§31)
 *  - `accessibilityRole="dialog"` + `accessibilityViewIsModal` so screen
 *    readers announce the new modal surface (P2 §35)
 *  - drag-to-dismiss (gesture category): pan DOWN anywhere on a
 *    non-scrollable sheet, or on the handle/header zone of a scrollable one
 *    (P2 §34 — the inner scroll keeps its vertical gestures; no hijacking).
 *    Release past `motion.gesture.sheetDismissDistance` or with
 *    `sheetDismissVelocity` → dismiss (+ subtle `sheetSnap` haptic);
 *    otherwise the sheet settles back with the `gentle` spring (no bounce —
 *    P2 §11). Reduced motion keeps direct manipulation (the sheet follows
 *    the finger) but settles/dismisses instantly — P2 §12.
 *  - keyboard: KeyboardAvoidingView (padding) on iOS keeps the primary
 *    action visible; Android relies on the system resize — with
 *    `keyboardShouldPersistTaps="handled"` on the scroll body (P2 §33)
 *
 * Snap semantics (P2 §30): the sheet sizes to its content — the pattern every
 * existing consumer uses — with an optional semantic ceiling `maxHeight:
 * "medium" | "expanded"` (50% / 85% of screen) instead of arbitrary
 * per-screen snap points. Multiple visual snap points are NOT exposed: no
 * product flow has ever needed them (P2 §30 — expose only when interaction
 * benefits).
 *
 * Use `Sheet` for options/pickers/confirmations that slide from the bottom.
 * Use `Dialog` for centered decisions. `Alert` is reserved for system-level
 * confirmations; `Toast` for transient feedback.
 *
 * P2 note: swipe-dismiss — lost when the pre-P2 per-feature sheets were
 * unified (documented in PHASE-2-EXCEPTIONS) — is REINSTATED here on the
 * canonical component, so all seven consumers gain it without changes.
 */

import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import React, { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type ViewStyle,
} from "react-native";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { motion as tokens } from "@/src/constants/motion";
import { useMotion } from "@/src/lib/motion/accessibility";
import { easingFor } from "@/src/lib/motion/easing";
import { haptics } from "@/src/lib/haptics";
import { AppText } from "@/src/components/ui/AppText";
import { IconButton } from "@/src/components/ui/IconButton";
import { useAppTheme } from "@/src/theme/useAppTheme";

type SheetProps = {
  visible: boolean;
  /** Called on backdrop tap, Android back, close button, drag dismissal. */
  onClose: () => void;
  /** Optional heading block rendered above the content. */
  title?: string;
  showCloseButton?: boolean;
  titleAlign?: "left" | "center";
  onBack?: () => void;
  description?: string;
  children: React.ReactNode;
  /** Extra content pinned above the scroll body (e.g. a live preview). */
  header?: React.ReactNode;
  /** Extra content pinned below the body (e.g. a sticky action row). */
  footer?: React.ReactNode;
  /** Show the drag handle even when there is no text title. */
  showGrabber?: boolean;
  style?: ViewStyle;
  /**
   * Semantic ceiling for tall content (P2 §30). Content-height by default;
   * "medium" caps at 50%, "expanded" at 85%, and "full" fills 96% of the
   * screen. The body scrolls independently of any pinned header and footer.
   */
  maxHeight?: "medium" | "expanded" | "full";
  /**
   * The body is scrollable: whole-sheet drag is disabled so scrolling and
   * dismissal never compete (P2 §34) — dismissal happens from the
   * handle/header zone, the close button, the backdrop, or back button.
   */
  scrollable?: boolean;
};

export function Sheet({
  visible,
  onClose,
  title,
  showCloseButton = true,
  titleAlign,
  onBack,
  description,
  children,
  header,
  footer,
  showGrabber = false,
  style,
  maxHeight,
  scrollable = false,
}: SheetProps) {
  const theme = useAppTheme();
  const styles = React.useMemo(() => handleThemeStyles(theme), [theme]);
  const motion = useMotion();
  const { height: screenHeight } = useWindowDimensions();

  // Mount lifecycle (P2 §47): the parent's `visible` toggles; the exit
  // animation runs while the Modal stays mounted, then it unmounts. Nothing
  // is left animating after unmount — the shared values die with the node.
  const [rendering, setRendering] = useState(visible);
  const sheetY = useSharedValue(visible ? screenHeight : 0);
  const backdropOpacity = useSharedValue(visible ? 0 : 1);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const renderingRef = useRef(rendering);
  renderingRef.current = rendering;

  useEffect(() => {
    if (visible) {
      // Entrance (transition category).
      if (motion.reduced) {
        sheetY.value = 0;
        backdropOpacity.value = 1;
        setRendering(true);
        return;
      }
      sheetY.value = screenHeight;
      backdropOpacity.value = 0;
      setRendering(true);
      sheetY.value = withTiming(0, {
        duration: motion.duration("emphasized"),
        easing: easingFor("decelerate"),
      });
      backdropOpacity.value = withTiming(1, {
        duration: motion.duration("normal"),
        easing: easingFor("standard"),
      });
      return;
    }

    // Exit — only while still mounted (parent may flip visible during drag).
    if (!renderingRef.current) return;
    if (motion.reduced) {
      setRendering(false);
      return;
    }
    sheetY.value = withTiming(
      screenHeight + 60,
      {
        duration: motion.duration("emphasized"),
        easing: easingFor("accelerate"),
      },
      (finished) => {
        if (finished) runOnJS(setRendering)(false);
      },
    );
    backdropOpacity.value = withTiming(0, {
      duration: motion.duration("fast"),
      easing: easingFor("accelerate"),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, screenHeight]);

  /** JS-side completion of a drag dismissal (single semantic handoff §7). */
  const completeDragDismiss = () => {
    setRendering(false);
    closeRef.current();
  };

  // Gesture callbacks execute on the UI runtime. Resolve every JS-side motion
  // selector here and let the worklets capture only primitives, shared values,
  // a plain spring config, and Reanimated's easing value. Calling
  // motion.duration() or easingFor() inside onEnd is a synchronous remote JS
  // call and crashes under Reanimated 4 / Worklets.
  const reducedMotion = motion.reduced;
  const dismissedSheetY = screenHeight + 60;
  const dragDismissDuration = reducedMotion ? 0 : motion.duration("emphasized");
  const backdropDismissDuration = motion.duration("fast");
  const accelerateEasing = easingFor("accelerate");
  const sheetDismissDistance = tokens.gesture.sheetDismissDistance;
  const sheetDismissVelocity = tokens.gesture.sheetDismissVelocity;
  const gentleSpring = tokens.spring.gentle;

  const pan = Gesture.Pan()
    .activeOffsetY([
      -tokens.gesture.sheetPanActivation,
      tokens.gesture.sheetPanActivation,
    ])
    .failOffsetX([
      -tokens.gesture.sheetPanHorizontalFail,
      tokens.gesture.sheetPanHorizontalFail,
    ])
    .onUpdate((e) => {
      // Follow the finger downward; slight resistance travelling upward.
      sheetY.value = e.translationY > 0 ? e.translationY : e.translationY * 0.08;
    })
    .onEnd((e) => {
      const shouldDismiss =
        e.translationY > sheetDismissDistance ||
        e.velocityY > sheetDismissVelocity;
      if (shouldDismiss) {
        sheetY.value = withTiming(
          dismissedSheetY,
          {
            duration: dragDismissDuration,
            easing: accelerateEasing,
          },
          (finished) => {
            if (finished) runOnJS(completeDragDismiss)();
          },
        );
        backdropOpacity.value = withTiming(0, {
          duration: backdropDismissDuration,
          easing: accelerateEasing,
        });
        return;
      }
      if (reducedMotion) {
        sheetY.value = withTiming(0, { duration: 0 });
      } else {
        sheetY.value = withSpring(0, gentleSpring);
      }
    })
    .onFinalize((_e, success) => {
      if (!success) {
        sheetY.value = withSpring(0, gentleSpring);
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetY.value }],
  }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  if (!rendering) return null;

  const maxSheetHeight =
    maxHeight === "medium"
      ? screenHeight * 0.5
      : maxHeight === "expanded"
        ? screenHeight * 0.85
        : maxHeight === "full"
          ? screenHeight * 0.96
          : undefined;
  // P4-28 — a full-width phone sheet is absurd on a tablet: cap at the
  // semantic measure and center (no-op on phones).
  const sheetWidthStyle = {
    width: "100%" as const,
    maxWidth: theme.layout.sheetMaxWidth,
    alignSelf: "center" as const,
  };

  // Any ceiling (or explicit scrollable) means the body may overflow → the
  // body scrolls and whole-sheet drag is disabled (P2 §34).
  const bodyScrolls = scrollable || maxSheetHeight !== undefined;

  // A title-less sheet renders NO header strip at all: without this, the grabber
  // plus its bottom padding pushed the first row down and read as an empty bar.
  const handleZone = (
    <GestureDetector gesture={pan}>
      <View style={styles.handleZone}>
        {title || showGrabber ? (
          <View
            style={styles.grabber}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
        ) : null}
        {title ? (
          <View style={styles.titleRow}>
            {onBack ? <IconButton icon="ChevronLeft" variant="ghost" accessibilityLabel="بازگشت به فیلترها" testID="sheet-back" onPress={onBack} /> : null}
            <AppText variant={showCloseButton ? "headingSm" : "bodyMd"} weight={showCloseButton ? undefined : "semibold"} align={titleAlign} style={styles.flexTitle}>
              {title}
            </AppText>
            {showCloseButton ? <IconButton
              icon="X"
              variant="ghost"
              size={32}
              iconSize={20}
              accessibilityLabel="بستن"
              testID="sheet-close"
              onPress={onClose}
            /> : onBack ? <View style={{ width: theme.accessibility.touchTarget }} /> : null}
          </View>
        ) : null}
        {description ? (
          <AppText variant="captionMd" color="secondary">
            {description}
          </AppText>
        ) : null}
      </View>
    </GestureDetector>
  );

  const body = <View style={styles.body}>{children}</View>;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <GestureHandlerRootView style={styles.flex}>
        {/* Backdrop — semantic overlay token, fades with the surface (§32). */}
        <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]} pointerEvents="box-none">
          <Pressable
            style={styles.backdrop}
            accessibilityLabel="بستن"
            accessibilityRole="button"
            onPress={onClose}
          />
        </Animated.View>

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.flexEnd}
          pointerEvents="box-none"
        >
          <Animated.View style={[sheetStyle, styles.flexEnd]} pointerEvents="box-none">
            <View
              style={[
                styles.sheet,
                sheetWidthStyle,
                maxSheetHeight ? {
                  maxHeight: maxSheetHeight,
                  ...(maxHeight === "full" ? { height: maxSheetHeight } : {}),
                } : null,
                style,
              ]}
              accessibilityViewIsModal
            >
              {handleZone}
              {header}

              {bodyScrolls ? (
                <ScrollView
                  bounces={false}
                  keyboardShouldPersistTaps="handled"
                  style={[styles.flexBody, maxHeight === "full" ? { flex: 1, minHeight: 0 } : null]}
                  contentContainerStyle={styles.bodyContent}
                >
                  {body}
                </ScrollView>
              ) : (
                <GestureDetector gesture={pan}>
                  <View style={styles.flexBody}>{body}</View>
                </GestureDetector>
              )}

              {footer}
            </View>
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

type Theme = ReturnType<typeof useAppTheme>;

const handleThemeStyles = (theme: Theme) =>
  StyleSheet.create({
    flex: { flex: 1 },
    /**
     * The bottom anchor. `flex: 1` is the load-bearing half: without it the
     * container takes its content's height, `justifyContent: "flex-end"` has no
     * free space to distribute, and the sheet renders at the TOP of the modal.
     * (This was the "popup opens at the top of the screen" defect.)
     */
    flexEnd: { flex: 1, justifyContent: "flex-end" },
    flexBody: { flexGrow: 1 },
    flexTitle: { flex: 1 },
    body: { flexGrow: 1 },
    bodyContent: { paddingBottom: 0 },
    backdrop: {
      flex: 1,
      backgroundColor: theme.colors.overlay.backdrop,
    },
    handleZone: { paddingBottom: theme.spacing.xs },
    titleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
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

